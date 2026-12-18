import { err, hasEntitlement, ok, ownedProducts, reconcileEntitlements, sha256, toHex, type Command, type ContentLookup, type Result, type Store, type StoreTx } from "@minik/core";
import type { SaveRoot } from "@minik/schema";
import { checkSpendLimit } from "./parent-gate-spend";
import { isGateTokenValid, type GateToken } from "./parent-gate";

/**
 * Store interface (K12, docs/42 §3.4, docs/25 §3.7): two stores, one interface. Implementations:
 * `NativeIap` (thin native plugin `MinikIap`: iOS StoreKit 2, Android Play Billing) and `FakeIap`
 * (web/development/test). 1.0 has non-consumable products only; no consumables and no subscriptions.
 * Methods never throw; they return a `Result`. Signature verification happens in native code; only
 * the transaction summary crosses into JS.
 */

export type IapStore = "appstore" | "play" | "fake";
export type IapErrorCode = "unsupported" | "offline" | "timeout" | "denied" | "busy" | "not_found" | "unverified" | "limit" | "invalid" | "internal";
export interface IapError {
  code: IapErrorCode;
  detail?: string;
}
export type IapResult<T> = Promise<Result<T, IapError>>;

export interface StoreProduct {
  id: string;
  /** The store's localized price string; this is always what the screen shows (docs/25 §3.3). */
  displayPrice: string;
  /** Price as an integer in the minor unit (1/100 TL); only for the monthly limit ledger. */
  priceMinor: number;
  currencyCode: string;
  title: string;
  familyShareable: boolean;
}

export interface OwnedTransaction {
  productId: string;
  txId: string;
  originalTxId: string;
  /** Wall clock (ms). */
  purchasedAt: number;
  state: "purchased" | "pending" | "revoked";
  ownership: "purchased" | "family_shared";
  /** Whether native code verified the store signature (iOS VerificationResult; Android state + package check). */
  verified: boolean;
  /** iOS `finish()` / Android `acknowledgePurchase` not done yet. */
  needsFinish: boolean;
  /** iOS: signed transaction (JWS); Android: purchase token. In 1.0 it is only passed along, never stored. */
  proof: string;
}

export type PurchaseOutcome = { kind: "purchased"; tx: OwnedTransaction } | { kind: "pending"; productId: string } | { kind: "cancelled" };

export interface Iap {
  readonly store: IapStore;
  isAvailable(): Promise<boolean>;
  getProducts(ids: readonly string[]): IapResult<StoreProduct[]>;
  /** Only with a `purchase` token that has passed the parent gate (single-use; docs/25 §5). */
  purchase(id: string, gate: GateToken): IapResult<PurchaseOutcome>;
  /** The store's "currently owned" response (iOS currentEntitlements, Android queryPurchasesAsync). */
  ownedTransactions(): IapResult<OwnedTransaction[]>;
  /** User-initiated restore (iOS AppStore.sync; Android re-query). */
  restore(): IapResult<OwnedTransaction[]>;
  /** AFTER delivery: iOS finish, Android acknowledge (3-day rule). */
  finish(txId: string): IapResult<void>;
  /** Background transaction updates (Ask to Buy approval, refund, another device). Subscribed to first thing at launch. */
  onUpdate(listener: (tx: OwnedTransaction) => void): () => void;
}

// ---------------------------------------------------------------------------------------------
// Entitlement reconciler (docs/42 §3.4 `LocalEntitlementService`): the bridge between `Iap` and the
// core `wallet.*` entitlement commands. The cache is the save itself (`Wallet.entitlements`, atomic
// write); if the store is unreachable, the cache stays valid as is.

export interface EntitlementHost {
  getRoot(): SaveRoot;
  dispatch(cmd: Command): { ok: boolean };
  readonly content: ContentLookup;
}

/** Adapts the store to the host; entitlement commands have "system" origin (they are not player actions). */
export function storeHost(store: Store): EntitlementHost {
  return { getRoot: () => store.getRoot(), dispatch: (c) => store.dispatch(c, "system"), content: store.content };
}

/**
 * Server verification (docs/42 §3.5.4; wired only in the `VITE_ONLINE` build). Verdict names match
 * `@minik/schema` `PurchaseVerdict`: `confirmed` the server delivered; `retry` the server was unreachable or
 * the transaction is pending -> the local result is kept, the transaction is NOT finished and is offered
 * again later; `denied` the server rejected it -> the entitlement is not granted / is revoked.
 */
export type VerifyVerdict = "confirmed" | "retry" | "denied";

/**
 * Transaction offered for verification. `proof` (iOS JWS / Android token) lives in memory ONLY for the
 * duration of this call: it is never written to the save, the cache, logs or analytics (docs/42 §4).
 */
export interface TxVerification {
  store: IapStore;
  productId: string;
  txId: string;
  proof: string;
}
export type TxVerifier = (tx: TxVerification) => Promise<VerifyVerdict>;

export interface StoreEntitlementsOptions {
  /** Persist the save (SaveManager.flush); finish/acknowledge is called after this. */
  persist?: () => Promise<void>;
  /** Wall clock (ms). */
  now: () => number;
  /** Local time zone for the monthly limit (minutes from UTC). */
  tzOffsetMin?: () => number;
}

export interface RefreshOutcome {
  changed: boolean;
  source: "store" | "cache";
}

interface MappedTx extends StoreTx {
  raw: OwnedTransaction;
}

/** The raw transaction ID never enters the save; the first 128 bits of its digest are kept (docs/47 PurchaseRecord). */
export function hashTxId(txId: string): string {
  return toHex(sha256(new TextEncoder().encode(txId))).slice(0, 32);
}

export class StoreEntitlements {
  private busy = false;
  private verifier: TxVerifier | null = null;
  /** Transactions the server denied in this session (in memory): re-reconciliation does not grant them again. */
  private readonly denied = new Set<string>();
  private unsubscribe: (() => void) | null = null;
  private readonly prices = new Map<string, StoreProduct>();

  constructor(
    private readonly iap: Iap,
    private readonly host: EntitlementHost,
    private readonly opts: StoreEntitlementsOptions,
  ) {}

  /** Launch: listener first, then silent reconciliation (does not block launch). */
  start(): Promise<RefreshOutcome> {
    this.unsubscribe ??= this.iap.onUpdate((tx) => void this.onTx(tx));
    return this.refresh();
  }

  /** Attaches/detaches the server verifier (online layer). While detached, behavior is unchanged (local verification suffices). */
  setVerifier(v: TxVerifier | null): void {
    this.verifier = v;
  }

  stop(): void {
    this.unsubscribe?.();
    this.unsubscribe = null;
  }

  has(productId: string): boolean {
    return hasEntitlement(this.host.getRoot(), productId);
  }

  list(): string[] {
    return ownedProducts(this.host.getRoot());
  }

  /** Launch, return to foreground, after a purchase: reconcile the cache with the store's response. */
  async refresh(): Promise<RefreshOutcome> {
    return this.reconcile(await this.iap.ownedTransactions());
  }

  async restore(gate: GateToken): Promise<Result<RefreshOutcome, IapError>> {
    if (!isGateTokenValid(gate, "purchase", "settings")) return err({ code: "denied" });
    const r = await this.iap.restore();
    if (!r.ok) return r;
    const out = await this.reconcile(r);
    // Returning on a new device: also offer the owned transactions to the server (user-initiated; rare).
    for (const tx of r.value) if (tx.verified && tx.state === "purchased" && this.host.content.get(tx.productId)) await this.verifyWithServer(tx);
    return ok(out);
  }

  async getProducts(ids: readonly string[]): IapResult<StoreProduct[]> {
    const r = await this.iap.getProducts(ids);
    if (r.ok) for (const p of r.value) this.prices.set(p.id, p);
    return r;
  }

  /** State machine (docs/25 §3.7): GATE -> STORE_SHEET -> cancel | pending | VERIFIED -> DELIVERY -> ACK. */
  async purchase(productId: string, gate: GateToken, limit: number | undefined): IapResult<PurchaseOutcome> {
    if (this.busy) return err({ code: "busy" });
    if (!isGateTokenValid(gate, "purchase")) return err({ code: "denied" });
    if (!this.host.content.get(productId)) return err({ code: "not_found" });
    this.busy = true;
    try {
      let product = this.prices.get(productId);
      if (!product) {
        const r = await this.getProducts([productId]);
        if (!r.ok) return r;
        product = r.value.find((p) => p.id === productId);
        if (!product) return err({ code: "not_found" });
      }
      const spend = checkSpendLimit({ limit, records: this.host.getRoot().purchases, priceMinor: product.priceMinor, currency: product.currencyCode, nowMs: this.opts.now(), tzOffsetMin: this.opts.tzOffsetMin?.() ?? 0 });
      if (!spend.ok) return err({ code: "limit" });
      const r = await this.iap.purchase(productId, gate);
      if (!r.ok) return r;
      const out = r.value;
      if (out.kind === "pending") this.host.dispatch({ type: "wallet.markPending", payload: { id: productId, pending: true, store: this.iap.store, at: this.opts.now() } });
      if (out.kind === "purchased") {
        if (!out.tx.verified || out.tx.state !== "purchased" || out.tx.productId !== productId) return err({ code: "unverified" });
        await this.deliver(out.tx, { price: product.priceMinor, currency: product.currencyCode });
      }
      return r;
    } finally {
      this.busy = false;
    }
  }

  private async onTx(tx: OwnedTransaction): Promise<void> {
    if (!tx.verified || !this.host.content.get(tx.productId)) return;
    if (tx.state === "purchased") await this.deliver(tx, null);
    else if (tx.state === "pending") this.host.dispatch({ type: "wallet.markPending", payload: { id: tx.productId, pending: true, store: this.iap.store, at: this.opts.now() } });
    else this.host.dispatch({ type: "wallet.revokeEntitlement", payload: { id: tx.productId, reason: "revoked", at: this.opts.now() } });
  }

  /** Local delivery + persistent save first, then finish/acknowledge (docs/25 §3.7-2). Idempotent. */
  private async deliver(tx: OwnedTransaction, price: { price: number; currency: string } | null): Promise<void> {
    const payload = { id: tx.productId, source: "store", store: this.iap.store, txIdHash: hashTxId(tx.txId), at: tx.purchasedAt, via: price ? "purchase" : "sync", ...(price ?? {}) };
    const r = this.host.dispatch({ type: "wallet.grantEntitlement", payload });
    if (!r.ok) return;
    await this.opts.persist?.();
    // Server verdict: `denied` revokes, `retry` leaves the transaction unfinished (offered again at launch).
    if ((await this.verifyWithServer(tx)) !== "confirmed") return;
    if (tx.needsFinish) await this.iap.finish(tx.txId);
  }

  /**
   * Offers the transaction to the server. `confirmed` when there is no verifier (1.0 / offline build) or on the
   * fake store. `retry` when there is no proof or the verifier errors: the local result is kept, and the
   * entitlement is NEVER dropped for that reason.
   */
  private async verifyWithServer(tx: OwnedTransaction): Promise<VerifyVerdict> {
    if (!this.verifier || this.iap.store === "fake") return "confirmed";
    if (!tx.proof) return "retry";
    let verdict: VerifyVerdict;
    try {
      verdict = await this.verifier({ store: this.iap.store, productId: tx.productId, txId: tx.txId, proof: tx.proof });
    } catch {
      return "retry";
    }
    if (verdict === "denied") {
      this.denied.add(tx.txId);
      this.host.dispatch({ type: "wallet.revokeEntitlement", payload: { id: tx.productId, reason: "revoked", at: this.opts.now() } });
      await this.opts.persist?.();
    }
    return verdict;
  }

  private async reconcile(r: Result<OwnedTransaction[], IapError>): Promise<RefreshOutcome> {
    const snap = r.ok ? { ok: true as const, txs: r.value.filter((raw) => !this.denied.has(raw.txId)).map((raw): MappedTx => ({ productId: raw.productId, state: raw.state, verified: raw.verified, txIdHash: hashTxId(raw.txId), purchasedAt: raw.purchasedAt, needsFinish: raw.needsFinish, raw })) } : { ok: false as const };
    const res = reconcileEntitlements(this.host.getRoot(), snap, { store: this.iap.store, content: this.host.content, now: this.opts.now(), absentRevokes: this.iap.store !== "appstore" });
    let changed = false;
    for (const c of res.commands) changed = this.host.dispatch(c).ok || changed;
    if (changed || res.finish.length) await this.opts.persist?.();
    // If acknowledge fails, it is retried on the next launch/return to foreground (Android 3-day rule).
    for (const t of res.finish) {
      if ((await this.verifyWithServer(t.raw)) === "confirmed") await this.iap.finish(t.raw.txId);
    }
    return { changed, source: r.ok ? "store" : "cache" };
  }
}
