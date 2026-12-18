import { sha256, toHex } from "@minik/core";
import { encodePlayProof, PurchaseVerifyResponse, type PurchasePlatform, type PurchaseVerdict, type PurchaseVerifyRequest } from "@minik/schema";
import {
  Listeners,
  sErr,
  sOk,
  UNAVAILABLE,
  type Entitlement,
  type EntitlementCache,
  type EntitlementService,
  type PurchaseResult,
  type ServiceResult,
  type Unsubscribe,
} from "@minik/services";
import { callWire } from "./call-wire";
import { guarded, isObj, num, str } from "./errors";
import type { Runtime } from "./ports";
import { paths } from "./wire";

/**
 * Entitlements and Pearls (docs/40 §3.6, docs/42 §3.5): server-authoritative. Balance and entitlements are READ from
 * the `players/{p}/private/wallet` document; the client never writes them. The store transaction (StoreKit 2 /
 * Play Billing) goes through the injected `store`, and the result is submitted to the `purchaseVerify` Function.
 * The cache never expires: an offline player never loses what they bought.
 *
 * Server verification (`purchaseVerify`, docs/42 §3.5.4): the store transaction runs through `StoreEntitlements` in
 * the platform layer, which calls `verifyTransaction` AFTER delivery (the proof lives in memory only for that call).
 * Request and response are in the shared wire contract (`@minik/schema` purchase-wire). The verdict comes from
 * `purchaseVerdict`.
 */

/** Store transaction submitted for verification (same fields as the platform layer's `TxVerification`). */
export interface VerifiableTransaction {
  store: "appstore" | "play" | "fake";
  productId: string;
  txId: string;
  /** iOS: StoreKit 2 JWS (`jwsRepresentation`). Android: Play `purchaseToken`. Never stored. */
  proof: string;
}

/**
 * The same transaction (same proof) carries the same `requestId` on every resubmission: the server caches the result
 * for 24 hours, so a double tap and a launch resubmission yield a single delivery. The proof is part of the digest: if
 * the transaction is later refunded/revoked (on iOS the signed transaction changes), a new `requestId` results and the
 * old "delivered" response does not mask the refund. The raw transaction ID and proof cannot be read from this digest
 * on the wire.
 */
export function purchaseRequestId(store: PurchasePlatform, txId: string, proof: string): string {
  return `pv-${toHex(sha256(new TextEncoder().encode(`${store}\n${txId}\n${proof}`))).slice(0, 40)}`;
}

/** Converts the transaction to wire format; `null` for a transaction that cannot go to the server (fake store, no proof). */
export function buildPurchaseVerify(tx: VerifiableTransaction): PurchaseVerifyRequest | null {
  if (tx.store === "fake" || tx.proof.length === 0) return null;
  const proof = tx.store === "play" ? encodePlayProof({ productId: tx.productId, token: tx.proof }) : tx.proof;
  return { requestId: purchaseRequestId(tx.store, tx.txId, tx.proof), platform: tx.store, proof };
}

/**
 * Server response -> client verdict. Rule: only a definite rejection at the PURCHASE level revokes the entitlement
 * (`tx_owned_by_other`, invalid proof/product, refund). Account state errors (`no_active_profile`, `not_owner`,
 * `app_check_required`, `consent_required`) and every transient error (network, timeout, rate limit, store unreachable)
 * give `retry`: the local verification result is kept, the transaction is not finished and is resubmitted later. A
 * malformed request (`bad_request*`) is also `retry`: a client bug must not cost the player their entitlement.
 */
export function purchaseVerdict(r: ServiceResult<PurchaseVerifyResponse>): PurchaseVerdict {
  if (r.ok) {
    switch (r.value.status) {
      case "delivered":
      case "already_delivered":
        return "confirmed";
      case "pending":
        return "retry";
      case "refunded":
        return "denied";
    }
  }
  if (r.ok) return "retry";
  const reason = r.error.detail ?? "";
  if (r.error.code === "denied") return reason === "tx_owned_by_other" ? "denied" : "retry";
  if (r.error.code === "invalid") return reason.startsWith("bad_request") ? "retry" : "denied";
  return "retry";
}

export interface FirebaseEntitlementDeps {
  runtime: Runtime;
  playerId: () => string;
  cache: EntitlementCache;
  /** `EntitlementService` that runs store transactions (optional); without it `purchase` is `unavailable`. Verification is independent of it. */
  store?: EntitlementService;
}

function parseList(x: unknown): Entitlement[] {
  if (!Array.isArray(x)) return [];
  return x.flatMap((e) => {
    if (!isObj(e)) return [];
    const productId = str(e["productId"]);
    const txIdHash = str(e["txIdHash"]);
    const at = num(e["at"]);
    const source = e["source"] === "club" ? "club" : e["source"] === "store" ? "store" : "server";
    const state = e["state"] === "pending" || e["state"] === "revoked" ? e["state"] : "owned";
    return productId && txIdHash !== undefined && at !== undefined ? [{ productId, source, state, txIdHash, at } as Entitlement] : [];
  });
}

export class FirebaseEntitlementService implements EntitlementService {
  private readonly listeners = new Listeners<readonly Entitlement[]>();
  private list: readonly Entitlement[] = [];
  private pearlsBalance = 0;
  private off: Unsubscribe | null = null;

  constructor(private readonly d: FirebaseEntitlementDeps) {}

  /** Loads the local cache (does not block launch) and listens to the wallet document. */
  async start(): Promise<void> {
    const cached = await this.d.cache.read();
    if (cached.ok) this.list = cached.value;
    if (this.d.runtime.auth.uid() === null || this.off) return;
    this.off = this.d.runtime.docs.watch(paths.wallet(this.d.playerId()), (doc) => {
      if (doc) this.apply(doc);
    });
  }
  dispose(): void {
    this.off?.();
    this.off = null;
  }

  private apply(doc: Readonly<Record<string, unknown>>): void {
    this.pearlsBalance = num(doc["pearls"]) ?? this.pearlsBalance;
    this.list = parseList(doc["entitlements"]);
    void this.d.cache.write(this.list);
    this.listeners.emit(this.list);
  }

  capabilities() {
    return { store: this.d.store?.capabilities().store ?? false, restore: this.d.store?.capabilities().restore ?? false };
  }

  /** Pearls balance on the server (last known); the client never writes it. */
  pearls(): number {
    return this.pearlsBalance;
  }

  async load(): Promise<ServiceResult<Entitlement[]>> {
    if (this.d.runtime.auth.uid() === null) return sOk([...this.list]);
    const r = await guarded(() => this.d.runtime.docs.get(paths.wallet(this.d.playerId())));
    if (!r.ok) return sOk([...this.list]); // offline: last known value, no penalty
    if (r.value) this.apply(r.value);
    return sOk([...this.list]);
  }

  async purchase(productId: string): Promise<ServiceResult<PurchaseResult>> {
    const store = this.d.store;
    if (!store) return UNAVAILABLE;
    // Until verification arrives, the local store result is used (docs/40 §3.6 "Entitlements"); submission to the server
    // happens in the platform layer after delivery via `verifyTransaction` (the proof is not available here).
    return store.purchase(productId);
  }

  /**
   * `purchaseVerify` (docs/42 §3.5.4). The server re-verifies with the store and delivers idempotently. Never throws.
   * Without a session, `unavailable`: verification needs an online session; the local entitlement does not depend on it.
   */
  async verifyTransaction(tx: VerifiableTransaction): Promise<ServiceResult<PurchaseVerifyResponse>> {
    if (this.d.runtime.auth.uid() === null) return sErr("unavailable", "no_session");
    const request = buildPurchaseVerify(tx);
    if (!request) return sErr("unavailable", "no_proof");
    // The call timeout is kept long to cover store latency (the Apple/Google call); the game is still not blocked.
    const r = await callWire(this.d.runtime, "purchaseVerify", request, PurchaseVerifyResponse, 20_000);
    if (r.ok) await this.load();
    return r;
  }

  async restore(): Promise<ServiceResult<Entitlement[]>> {
    // Restore happens on the store side; each transaction is submitted to the server on delivery via `verifyTransaction`.
    await this.d.store?.restore();
    return this.load();
  }

  cached(): readonly Entitlement[] {
    return this.list;
  }
  onUpdate(listener: (list: readonly Entitlement[]) => void): Unsubscribe {
    return this.listeners.add(listener);
  }
}
