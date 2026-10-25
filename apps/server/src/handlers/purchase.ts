import { parsePlayProof, PurchaseVerifyRequest, type PurchaseVerifyResponse } from "@minik/schema";
import { fail, ok, type Caller, type Res } from "../ports";
import { txKey, type Store, type VerifiedPurchase } from "../pure/purchase";
import type { EntitlementsDoc, PearlBalanceDoc, PearlLedgerEntry, PurchaseRecordDoc } from "../types";
import { idempotent, paths, rateLimit, requireProfile, walletMirror, type Env } from "./common";

/** Yanit ve istek bicimi `@minik/schema` `purchase-wire` ile ortaktir (istemci, sunucu, sahte sunucu). */
export type PurchaseResult = PurchaseVerifyResponse;
export type PurchaseStatus = PurchaseVerifyResponse["status"];

/**
 * `purchaseVerify` (docs/42 s3.5.4). Magaza dogrulamasi arayuz arkasinda; teslim IDEMPOTENT:
 * `purchases/{magaza_ozet}` belgesi islem icinde tek kez yaratilir, Inci defter kaydi ayni anahtari kullanir.
 * Ayni islem baska oyuncuya ikinci kez teslim edilmez.
 */
export async function purchaseVerify(env: Env, caller: Caller, raw: unknown): Promise<Res<PurchaseResult>> {
  const me = await requireProfile(env.deps, caller);
  if (!me.ok) return me;
  const parsed = PurchaseVerifyRequest.safeParse(raw);
  if (!parsed.success) return fail(requestIdOk(raw) ? "bad_request" : "bad_request_id");
  const input = parsed.data;
  const rl = await rateLimit(env.deps, "purchaseVerify", me.value.id);
  if (!rl.ok) return rl;
  return idempotent(env.deps, caller.uid, input.requestId, async () => {
    let verified: Res<VerifiedPurchase>;
    if (input.platform === "appstore") {
      verified = await env.verifiers.appstore.verifySignedTransaction(input.proof);
    } else if (input.platform === "play") {
      const p = parsePlayProof(input.proof);
      if (!p) return fail("bad_proof");
      verified = await env.verifiers.play.verifyProduct(p.productId, p.token);
    } else {
      return fail("bad_platform");
    }
    if (!verified.ok) return verified;
    return deliver(env, me.value.id, verified.value, input.proof);
  }, (r) => r.status !== "pending");
}

/** `requestId` gecersizse ayri kod (idempotency anahtari; docs/40 s3.10). */
const requestIdOk = (raw: unknown): boolean => typeof raw === "object" && raw !== null && /^[A-Za-z0-9_-]{8,64}$/.test(String((raw as { requestId?: unknown }).requestId));

async function deliver(env: Env, pid: string, v: VerifiedPurchase, proof: string): Promise<Res<PurchaseResult>> {
  const { db, clock, log } = env.deps;
  const entry = env.catalog.lookup(v.productId);
  if (!entry) return fail("unknown_product");
  if (v.state === "pending") return ok({ status: "pending", productId: v.productId, pearls: null, balance: null });
  if (v.state === "refunded" || v.state === "revoked") {
    await applyRefund(env, { store: v.store, txId: v.txId });
    return ok({ status: "refunded", productId: v.productId, pearls: null, balance: null });
  }
  const key = txKey(v.store, v.txId);
  const now = clock.nowMs();
  let ackRetry = false;
  const out = await db.runTransaction<Res<PurchaseResult>>(async (tx) => {
    const prior = await tx.get<PurchaseRecordDoc & { ackPending?: boolean }>(paths.purchase(key));
    if (prior) {
      if (prior.playerId !== pid) return fail("tx_owned_by_other");
      ackRetry = prior.ackPending === true;
      const bal = await tx.get<PearlBalanceDoc>(paths.pearlBalance(pid));
      return ok({ status: "already_delivered", productId: v.productId, pearls: null, balance: bal?.balance ?? null });
    }
    const bal = await tx.get<PearlBalanceDoc>(paths.pearlBalance(pid));
    const ent = (await tx.get<EntitlementsDoc>(paths.entitlements(pid))) ?? { products: {}, giftGranted: {} };
    const rec: PurchaseRecordDoc & { ackPending: boolean } = { txId: key, playerId: pid, productId: v.productId, store: v.store, deliveredAt: now, kind: entry.kind, ackPending: v.needsAck };
    tx.set(paths.purchase(key), rec);
    if (entry.kind === "pearls") {
      const next = (bal?.balance ?? 0) + entry.amount;
      tx.set(paths.pearlBalance(pid), { balance: next, updatedAt: now } satisfies PearlBalanceDoc);
      tx.set(paths.pearlEntry(pid, key), { kind: "purchase", amount: entry.amount, txId: key, productId: v.productId, at: now } satisfies PearlLedgerEntry);
      tx.set(paths.wallet(pid), walletMirror(next, ent, now));
      return ok({ status: "delivered", productId: v.productId, pearls: entry.amount, balance: next });
    }
    ent.products[v.productId] = { source: "server", store: v.store, txId: key, at: now, state: "owned" };
    // Hediye kopyalar bayrakla bir kez verilir; yeniden teslimde ikinci hediye yok (docs/25 s3.7).
    if (entry.giftCopies > 0 && ent.giftGranted[v.productId] !== true) ent.giftGranted[v.productId] = true;
    tx.set(paths.entitlements(pid), ent);
    tx.set(paths.wallet(pid), walletMirror(bal?.balance ?? 0, ent, now));
    return ok({ status: "delivered", productId: v.productId, pearls: null, balance: null });
  });
  if (!out.ok || (out.value.status !== "delivered" && !(out.value.status === "already_delivered" && ackRetry))) return out;
  // Acknowledge teslimden SONRA (docs/42 s3.5.2); basarisizsa `ackPending` kalir, istemci yeniden cagirinca tekrar denenir.
  if (v.store === "play" && v.needsAck) {
    const p = parsePlayProof(proof);
    if (p) {
      const ack = await env.verifiers.play.acknowledge(p.productId, p.token, entry.kind === "pearls");
      if (ack.ok) await db.update(paths.purchase(key), { ackPending: false });
      else log.warn("ack_failed", { key, code: ack.code });
    }
  }
  return out;
}

/** Iade/iptal: yetki duser; adaya yerlestirilen hicbir sey geri alinmaz. Inci iadesi bakiyeyi 0 altina indirmez. */
export async function applyRefund(env: Env, input: { store: Store; txId: string }): Promise<Res<{ applied: boolean }>> {
  const { db, clock } = env.deps;
  const key = txKey(input.store, input.txId);
  return db.runTransaction<Res<{ applied: boolean }>>(async (tx) => {
    const rec = await tx.get<PurchaseRecordDoc & { refunded?: boolean }>(paths.purchase(key));
    if (!rec) return ok({ applied: false });
    if (rec.refunded === true) return ok({ applied: false });
    const bal = await tx.get<PearlBalanceDoc>(paths.pearlBalance(rec.playerId));
    const ent = await tx.get<EntitlementsDoc>(paths.entitlements(rec.playerId));
    tx.update(paths.purchase(key), { refunded: true });
    const now = clock.nowMs();
    if (rec.kind === "pearls") {
      const pack = env.catalog.lookup(rec.productId);
      if (pack?.kind === "pearls") {
        const next = Math.max(0, (bal?.balance ?? 0) - pack.amount);
        tx.set(paths.pearlBalance(rec.playerId), { balance: next, updatedAt: now } satisfies PearlBalanceDoc);
        tx.set(paths.pearlEntry(rec.playerId, `refund_${key}`), { kind: "refund", amount: -pack.amount, txId: key, productId: rec.productId, at: now } satisfies PearlLedgerEntry);
        tx.set(paths.wallet(rec.playerId), walletMirror(next, ent ?? undefined, now));
      }
    } else {
      const cur = ent?.products[rec.productId];
      if (ent && cur) {
        ent.products[rec.productId] = { ...cur, state: "refunded" };
        tx.set(paths.entitlements(rec.playerId), ent);
        tx.set(paths.wallet(rec.playerId), walletMirror(bal?.balance ?? 0, ent, now));
      }
    }
    return ok({ applied: true });
  });
}
