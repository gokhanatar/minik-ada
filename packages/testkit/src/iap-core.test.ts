import { createProfile, createRegistry, encodePayload, hasEntitlement, ownedProducts, purchaseRecord, reconcileEntitlements, Store, toPersisted, type Command, type StoreTx, type TxRecord } from "@minik/core";
import type { ContentDb } from "@minik/content";
import { SaveRoot } from "@minik/schema";
import fc from "fast-check";
import { beforeAll, describe, expect, it } from "vitest";
import { loadRepoContent, newGameStore, TEST_DEVICE, TEST_PLAYER } from "./content-fixture";

/** Core entitlement commands (docs/25 §3.7-3.8, docs/42 §3.5.3): idempotent delivery, graceful refund, reconciliation, replay. */

let content: ContentDb;
beforeAll(() => {
  content = loadRepoContent();
});

const FOUNDER = "iap.pack.founder_01";
const SEASIDE = "iap.deco.seaside_01";
const T0 = 1_790_000_000_000;

const grant = (id: string, extra: Record<string, unknown> = {}): Command => ({ type: "wallet.grantEntitlement", payload: { id, source: "store", store: "fake", txIdHash: "ab12", at: T0, via: "purchase", price: 14999, currency: "TRY", ...extra } });
const revoke = (id: string, reason = "refund"): Command => ({ type: "wallet.revokeEntitlement", payload: { id, reason, at: T0 + 5 } });
const pending = (id: string, on: boolean): Command => ({ type: "wallet.markPending", payload: { id, pending: on, store: "fake", at: T0 } });
const bytes = (root: SaveRoot) => Array.from(encodePayload({ ...toPersisted(root), undo: [] }), (b) => b.toString(16).padStart(2, "0")).join("");

const tx = (productId: string, state: StoreTx["state"] = "purchased", over: Partial<StoreTx> = {}): StoreTx => ({ productId, state, verified: true, txIdHash: "cd34", purchasedAt: T0, needsFinish: false, ...over });

describe("wallet yetki komutları", () => {
  it("teslim idempotenttir: ikinci teslim durumu değiştirmez", () => {
    const s = newGameStore(content);
    expect(s.dispatch(grant(FOUNDER), "system").ok).toBe(true);
    const after = s.getRoot();
    expect(hasEntitlement(after, FOUNDER)).toBe(true);
    expect(after.wallet.entitlements).toHaveLength(1);
    const again = s.dispatch(grant(FOUNDER, { txIdHash: "ffff" }), "system");
    expect(again.ok).toBe(true);
    expect(s.getRoot().wallet).toBe(after.wallet);
    expect(s.getRoot().purchases).toBe(after.purchases);
    expect(SaveRoot.safeParse(after).success).toBe(true);
    const rec = purchaseRecord(after, FOUNDER)!;
    expect(rec).toMatchObject({ state: "owned", store: "fake", txIdHash: "ab12", price: 14999, currency: "TRY" });
  });

  it("katalogda olmayan ürün, İnci ve tüketilen ürün teslim edilemez", () => {
    const s = newGameStore(content);
    expect(s.dispatch(grant("iap.inci.small_01"), "system")).toMatchObject({ ok: false, code: "unknown_product" });
    expect(s.dispatch(grant("cur.premium.inci_01"), "system")).toMatchObject({ ok: false, code: "bad_payload" });
    expect(s.dispatch(grant(SEASIDE, { price: 100, currency: undefined }), "system")).toMatchObject({ ok: false, code: "bad_price" });
  });

  it("iade yetkiyi düşürür; adadaki nesnelere ve hediye bayraklarına dokunmaz; yeniden teslim mümkündür", () => {
    const s = newGameStore(content);
    s.dispatch(grant(SEASIDE), "system");
    const before = s.getRoot();
    expect(s.dispatch(revoke(SEASIDE), "system").ok).toBe(true);
    const r = s.getRoot();
    expect(hasEntitlement(r, SEASIDE)).toBe(false);
    expect(r.islands).toBe(before.islands);
    expect(r.inventory).toBe(before.inventory);
    expect(purchaseRecord(r, SEASIDE)).toMatchObject({ state: "refunded", grantedKeys: purchaseRecord(before, SEASIDE)!.grantedKeys });
    // Revoking has no effect for a product that was not refunded.
    const same = s.getRoot();
    expect(s.dispatch(revoke(FOUNDER), "system").ok).toBe(true);
    expect(s.getRoot().wallet).toBe(same.wallet);
    expect(s.getRoot().purchases).toBe(same.purchases);
    // Restore/repurchase: the entitlement comes back, the old price stays in the ledger.
    s.dispatch(grant(SEASIDE, { via: "restore", price: undefined, currency: undefined }), "system");
    expect(hasEntitlement(s.getRoot(), SEASIDE)).toBe(true);
    expect(purchaseRecord(s.getRoot(), SEASIDE)).toMatchObject({ state: "owned", price: 14999 });
  });

  it("bekleyen satın alma yetki vermez; onay gelince verilir, ret kaydı kaldırır", () => {
    const s = newGameStore(content);
    s.dispatch(pending(FOUNDER, true), "system");
    expect(hasEntitlement(s.getRoot(), FOUNDER)).toBe(false);
    expect(purchaseRecord(s.getRoot(), FOUNDER)?.state).toBe("pending");
    s.dispatch(grant(FOUNDER), "system");
    expect(hasEntitlement(s.getRoot(), FOUNDER)).toBe(true);
    s.dispatch(pending(SEASIDE, true), "system");
    s.dispatch(pending(SEASIDE, false), "system");
    expect(purchaseRecord(s.getRoot(), SEASIDE)).toBeUndefined();
  });

  it("yetki komutları geri al yığınına girmez", () => {
    const s = newGameStore(content);
    s.dispatch(grant(FOUNDER));
    expect(s.dispatch({ type: "history.undo", payload: { stack: "island" } }).ok).toBe(false);
    expect(hasEntitlement(s.getRoot(), FOUNDER)).toBe(true);
  });

  it("yeniden oynatma bayt-eşit durumu üretir", () => {
    const profile = () => createProfile({ playerId: TEST_PLAYER, deviceId: TEST_DEVICE, createdAt: T0, seed: 7, contentVersion: "1.0.0", appBuild: 1, manifestHash: "iap" });
    const a = new Store(createRegistry(), profile(), { dev: true, content });
    const records: TxRecord[] = [];
    a.onCommit((r) => records.push(r));
    for (const c of [pending(FOUNDER, true), grant(FOUNDER), grant(SEASIDE), revoke(SEASIDE), grant(FOUNDER), grant(SEASIDE, { via: "sync" }), pending("iap.outfit.starry_01", true), pending("iap.outfit.starry_01", false)]) a.dispatch(c, "system");
    const b = new Store(createRegistry(), profile(), { dev: true, content });
    for (const rec of records) expect(b.replay(rec).ok, `seq ${rec.seq}`).toBe(true);
    expect(bytes(b.getRoot())).toBe(bytes(a.getRoot()));
    expect(ownedProducts(b.getRoot())).toEqual([SEASIDE, FOUNDER].sort());
  });
});

describe("reconcileEntitlements", () => {
  const opts = () => ({ store: "fake" as const, content, now: T0 + 100 });
  const apply = (s: Store, cmds: Command[]) => {
    for (const c of cmds) expect(s.dispatch(c, "system").ok, c.type).toBe(true);
  };

  it("eksik olan teslim edilir, mağazada olmayan geri alınır, bekleyen işaretlenir; ikinci koşu boştur", () => {
    const s = newGameStore(content);
    apply(s, [grant(SEASIDE)]);
    const snap = { ok: true as const, txs: [tx(FOUNDER, "purchased", { needsFinish: true }), tx("iap.outfit.explorer_01", "pending"), tx("iap.unknown.thing_01")] };
    const r1 = reconcileEntitlements(s.getRoot(), snap, opts());
    expect(r1.commands.map((c) => `${c.type}:${(c.payload as { id: string }).id}`)).toEqual([
      `wallet.revokeEntitlement:${SEASIDE}`,
      "wallet.markPending:iap.outfit.explorer_01",
      `wallet.grantEntitlement:${FOUNDER}`,
    ]);
    expect(r1.finish.map((t) => t.productId)).toEqual([FOUNDER]);
    apply(s, r1.commands);
    expect(reconcileEntitlements(s.getRoot(), snap, opts()).commands).toEqual([]);
  });

  it("mağazaya ulaşılamazsa hiçbir yetki düşmez", () => {
    const s = newGameStore(content);
    apply(s, [grant(FOUNDER)]);
    expect(reconcileEntitlements(s.getRoot(), { ok: false }, opts())).toEqual({ commands: [], finish: [] });
  });

  it("doğrulanamayan işlem mevcut yetkiyi düşürmez (ör. Android'de anahtar eksik)", () => {
    const s = newGameStore(content);
    apply(s, [grant(FOUNDER)]);
    const r = reconcileEntitlements(s.getRoot(), { ok: true, txs: [tx(FOUNDER, "purchased", { verified: false })] }, opts());
    expect(r.commands).toEqual([]);
    expect(r.finish).toEqual([]);
  });

  it("iOS (absentRevokes: false): listede olmamak geri alma değildir, açık revoked geri alır", () => {
    const s = newGameStore(content);
    apply(s, [grant(FOUNDER), grant(SEASIDE)]);
    const o = { ...opts(), store: "appstore" as const, absentRevokes: false };
    expect(reconcileEntitlements(s.getRoot(), { ok: true, txs: [] }, o).commands).toEqual([]);
    const r = reconcileEntitlements(s.getRoot(), { ok: true, txs: [tx(SEASIDE, "revoked")] }, o);
    expect(r.commands).toEqual([{ type: "wallet.revokeEntitlement", payload: { id: SEASIDE, reason: "revoked", at: T0 + 100 } }]);
  });

  it("Android/sahte (varsayılan): mağaza başarıyla yanıt verip ürün yoksa geri alınır", () => {
    const s = newGameStore(content);
    apply(s, [grant(FOUNDER)]);
    const r = reconcileEntitlements(s.getRoot(), { ok: true, txs: [] }, opts());
    expect(r.commands).toEqual([{ type: "wallet.revokeEntitlement", payload: { id: FOUNDER, reason: "refund", at: T0 + 100 } }]);
  });

  it("doğrulanmamış işlem yok sayılır; aile paylaşımlı yetki verilir; reddedilen bekleyen temizlenir", () => {
    const s = newGameStore(content);
    apply(s, [pending(SEASIDE, true)]);
    const r = reconcileEntitlements(s.getRoot(), { ok: true, txs: [tx(FOUNDER, "purchased", { verified: false })] }, opts());
    expect(r.commands).toEqual([{ type: "wallet.markPending", payload: { id: SEASIDE, pending: false, store: "fake", at: T0 + 100 } }]);
  });

  it("özellik: rastgele mağaza yanıtları dizisinde uzlaştırma her adımda idempotent ve sonuç yanıtla birebir", () => {
    const ids = [FOUNDER, SEASIDE, "iap.outfit.explorer_01", "iap.skin.wood_cabin_01"];
    const txArb = fc.record({ productId: fc.constantFrom(...ids), state: fc.constantFrom("purchased" as const, "pending" as const, "revoked" as const), verified: fc.boolean() });
    fc.assert(
      fc.property(fc.array(fc.option(fc.array(txArb, { maxLength: 6 }), { nil: null }), { minLength: 1, maxLength: 6 }), (steps) => {
        const s = newGameStore(content);
        let lastOwned: string[] = [];
        for (const step of steps) {
          const snap = step === null ? ({ ok: false } as const) : { ok: true as const, txs: step.map((t) => tx(t.productId, t.state, { verified: t.verified })) };
          const res = reconcileEntitlements(s.getRoot(), snap, opts());
          for (const c of res.commands) if (!s.dispatch(c, "system").ok) return false;
          if (reconcileEntitlements(s.getRoot(), snap, opts()).commands.length !== 0) return false;
          const owned = ownedProducts(s.getRoot());
          if (step === null) {
            if (owned.join() !== lastOwned.join()) return false;
          } else {
            const buys = step.filter((t) => t.verified && t.state === "purchased").map((t) => t.productId);
            const revokedNow = new Set(step.filter((t) => t.verified && t.state === "revoked").map((t) => t.productId));
            // An unverifiable transaction grants no entitlement but does not drop an existing one either (except an explicit verified revoked).
            const kept = lastOwned.filter((id) => step.some((t) => !t.verified && t.productId === id) && !revokedNow.has(id));
            const want = [...new Set([...buys, ...kept])].sort();
            if (owned.join() !== want.join()) return false;
          }
          lastOwned = owned;
        }
        return SaveRoot.safeParse(s.getRoot()).success;
      }),
      { numRuns: 150 },
    );
  });
});
