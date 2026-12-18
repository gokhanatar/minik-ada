import { Capacitor, registerPlugin, type PluginListenerHandle } from "@capacitor/core";
import { err, ok } from "@minik/core";
import type { Iap, IapError, IapResult, IapStore, OwnedTransaction, PurchaseOutcome, StoreProduct } from "../iap";
import { isGateTokenValid, redeemGateToken, type GateToken } from "../parent-gate";

/**
 * Native `Iap` (K12, docs/42 §3.5): the thin custom plugin `MinikIap`. Source: packages/platform/native/
 * {ios/MinikIapPlugin.swift (StoreKit 2), android/MinikIapPlugin.kt (Play Billing)}.
 * Verification happens in native code; only the transaction summary crosses the bridge. No consumables
 * and no subscriptions.
 */

interface NativeTx {
  productId: string;
  txId: string;
  originalTxId: string;
  purchasedAt: number;
  state: "purchased" | "pending" | "revoked";
  ownership: "purchased" | "family_shared";
  verified: boolean;
  needsFinish: boolean;
  proof: string;
}

interface MinikIapPlugin {
  isAvailable(): Promise<{ available: boolean }>;
  getProducts(o: { ids: string[] }): Promise<{ products: StoreProduct[] }>;
  purchase(o: { id: string }): Promise<{ result: "purchased" | "pending" | "cancelled"; transaction?: NativeTx }>;
  ownedTransactions(): Promise<{ transactions: NativeTx[] }>;
  restore(): Promise<{ transactions: NativeTx[] }>;
  finish(o: { txId: string }): Promise<void>;
  addListener(event: "transactionUpdated", fn: (tx: NativeTx) => void): Promise<PluginListenerHandle>;
}

const plugin = registerPlugin<MinikIapPlugin>("MinikIap");

/** Native error codes: the plugins return these via `call.reject(message, code)`. */
function mapError(e: unknown): IapError {
  const code = String((e as { code?: unknown })?.code ?? "");
  const detail = String((e as { message?: unknown })?.message ?? e).slice(0, 120);
  switch (code) {
    case "OFFLINE":
      return { code: "offline", detail };
    case "UNAVAILABLE":
      return { code: "unsupported", detail };
    case "BUSY":
      return { code: "busy", detail };
    case "NOT_FOUND":
      return { code: "not_found", detail };
    case "UNVERIFIED":
      return { code: "unverified", detail };
    case "CANCELLED":
      return { code: "denied", detail };
    case "TIMEOUT":
      return { code: "timeout", detail };
    case "INVALID":
      return { code: "invalid", detail };
    default:
      return { code: "internal", detail };
  }
}

async function wrap<T>(fn: () => Promise<T>): IapResult<T> {
  try {
    return ok(await fn());
  } catch (e) {
    return err(mapError(e));
  }
}

function toTx(t: NativeTx): OwnedTransaction {
  return {
    productId: t.productId,
    txId: t.txId,
    originalTxId: t.originalTxId,
    purchasedAt: Math.trunc(t.purchasedAt),
    state: t.state,
    ownership: t.ownership,
    verified: t.verified === true,
    needsFinish: t.needsFinish === true,
    proof: t.proof,
  };
}

export class NativeIap implements Iap {
  readonly store: IapStore = Capacitor.getPlatform() === "ios" ? "appstore" : "play";
  private inFlight = false;

  async isAvailable(): Promise<boolean> {
    if (!Capacitor.isPluginAvailable("MinikIap")) return false;
    const r = await wrap(() => plugin.isAvailable());
    return r.ok && r.value.available;
  }

  getProducts(ids: readonly string[]): IapResult<StoreProduct[]> {
    return wrap(async () => (await plugin.getProducts({ ids: [...ids] })).products.map((p) => ({ ...p, priceMinor: Math.trunc(p.priceMinor) })));
  }

  async purchase(id: string, gate: GateToken): IapResult<PurchaseOutcome> {
    // Token burn order (docs/25 §5): the busy and unavailable checks do NOT burn the token; the token
    // is consumed right before the store call. The store's own NOT_FOUND response counts as burning it
    // (product info lives in native code; JS cannot know it before the call).
    if (this.inFlight) return err({ code: "busy" });
    if (!Capacitor.isPluginAvailable("MinikIap")) return err({ code: "unsupported" });
    if (!isGateTokenValid(gate, "purchase")) return err({ code: "denied" });
    this.inFlight = true;
    try {
      return await wrap(async (): Promise<PurchaseOutcome> => {
        if (!redeemGateToken(gate, "purchase")) throw Object.assign(new Error("kapı"), { code: "CANCELLED" });
        const r = await plugin.purchase({ id });
        if (r.result === "cancelled") return { kind: "cancelled" };
        if (r.result === "pending") return { kind: "pending", productId: id };
        if (!r.transaction) throw Object.assign(new Error("işlem yok"), { code: "INVALID" });
        return { kind: "purchased", tx: toTx(r.transaction) };
      });
    } finally {
      this.inFlight = false;
    }
  }

  ownedTransactions(): IapResult<OwnedTransaction[]> {
    return wrap(async () => (await plugin.ownedTransactions()).transactions.map(toTx));
  }

  restore(): IapResult<OwnedTransaction[]> {
    return wrap(async () => (await plugin.restore()).transactions.map(toTx));
  }

  finish(txId: string): IapResult<void> {
    return wrap(() => plugin.finish({ txId }));
  }

  onUpdate(listener: (tx: OwnedTransaction) => void): () => void {
    const handle = plugin.addListener("transactionUpdated", (t) => listener(toTx(t)));
    return () => void handle.then((h) => h.remove());
  }
}
