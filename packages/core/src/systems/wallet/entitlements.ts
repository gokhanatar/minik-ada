import { ContentId, count, WallMs, type PurchaseRecord, type SaveRoot } from "@minik/schema";
import { z } from "zod";
import type { Command, CommandHandler } from "../../commands/types";
import { reject } from "../../commands/types";
import type { ContentLookup } from "../../ports";
import { idIndex, internId } from "../../shared/id-table";

/**
 * Store entitlements (docs/25 §3.7-3.8, docs/42 §3.5): in 1.0 a permanent on-device cache
 * `Wallet.entitlements` (active ones) + one `PurchaseRecord` per product. Delivery is binary:
 * delivering the same product a second time does not change state (double tap, late response,
 * relaunch). On refund/cancellation only the entitlement drops; nothing placed on the island or worn is
 * touched (graceful behavior), and the gift copy flag is kept (no second gift on redelivery).
 * Commands do not go on the undo stack: they reflect the store's reality, not a player action.
 */

const PRODUCT = /^iap\.[a-z0-9]+\.[a-z0-9_]+_[0-9]{2}$/;
const ProductId = ContentId.regex(PRODUCT);
const StoreKind = z.enum(["appstore", "play", "fake"]);
const TxHash = z.string().regex(/^[0-9a-f]{0,64}$/);

const Grant = z.object({
  id: ProductId,
  source: z.enum(["store", "server", "club"]),
  store: StoreKind,
  txIdHash: TxHash,
  /** Wall clock (ms): store transaction time; informational and for the monthly ledger only. */
  at: WallMs,
  /** Store price (minor units) and currency on a new purchase; absent on restore/reconciliation. */
  price: count().optional(),
  currency: z.string().regex(/^[A-Z]{3}$/).optional(),
  via: z.enum(["purchase", "restore", "sync"]),
});
type Grant = z.infer<typeof Grant>;

const Revoke = z.object({ id: ProductId, reason: z.enum(["refund", "revoked"]), at: WallMs });
type Revoke = z.infer<typeof Revoke>;

const Pending = z.object({ id: ProductId, pending: z.boolean(), store: StoreKind, at: WallMs });
type Pending = z.infer<typeof Pending>;

interface PurchaseDef {
  type?: string;
  giftCopies?: number;
  grants?: { kind: string; id: string }[];
}

function productDef(content: ContentLookup, id: string): PurchaseDef | undefined {
  const d = content.get<PurchaseDef>(id);
  return d && d.type === "non_consumable" ? d : undefined;
}

/** Whether the product is an active entitlement (from the cache, synchronous; docs/42 §3.4 `has`). */
export function hasEntitlement(root: SaveRoot, id: string): boolean {
  const ix = idIndex(root, id);
  return ix >= 0 && root.wallet.entitlements.some((e) => e.id === ix);
}

/** Product IDs of active entitlements (sorted). */
export function ownedProducts(root: SaveRoot): string[] {
  return root.wallet.entitlements.map((e) => root.idTable[e.id]!).sort();
}

export function purchaseRecord(root: SaveRoot, id: string): PurchaseRecord | undefined {
  return root.purchases.find((p) => p.productId === id);
}

function upsertRecord(list: readonly PurchaseRecord[], rec: PurchaseRecord): PurchaseRecord[] {
  const i = list.findIndex((p) => p.productId === rec.productId);
  if (i < 0) return [...list, rec];
  const out = [...list];
  out[i] = rec;
  return out;
}

/** Gift keys: once per grant (docs/25 §3.7-1 `grantedGifts`). */
function giftKeys(def: PurchaseDef): string[] {
  if (!def.giftCopies) return [];
  return (def.grants ?? []).filter((g) => g.kind === "recipe" || g.kind === "item").map((g) => `gift:${g.id}`);
}

export const walletGrantEntitlement: CommandHandler<Grant> = {
  type: "wallet.grantEntitlement",
  schema: Grant,
  undoable: false,
  important: true,
  validate(root, p, ctx) {
    if (root.wallet.authority !== "local") return reject("authority_server");
    if (!productDef(ctx.content, p.id)) return reject("unknown_product", p.id);
    if ((p.price === undefined) !== (p.currency === undefined)) return reject("bad_price");
    return null;
  },
  apply(root, p, ctx) {
    // Idempotent: nothing changes if it is already active.
    if (hasEntitlement(root, p.id)) return { root, events: [], inverse: [] };
    const { root: r0, ix } = internId(root, p.id);
    const prev = purchaseRecord(r0, p.id);
    const def = productDef(ctx.content, p.id)!;
    const granted = new Set(prev?.grantedKeys ?? []);
    const fresh = giftKeys(def).filter((k) => !granted.has(k));
    // The price is written only on a new purchase; on restore the old price is kept (monthly ledger).
    const price = p.price ?? prev?.price;
    const currency = p.currency ?? prev?.currency;
    const rec: PurchaseRecord = {
      defIx: ix,
      productId: p.id,
      store: p.store,
      state: "owned",
      txIdHash: p.txIdHash || prev?.txIdHash || "",
      at: p.at,
      grantedKeys: [...(prev?.grantedKeys ?? []), ...fresh],
      ...(price !== undefined && currency !== undefined ? { price, currency } : {}),
    };
    const r: SaveRoot = {
      ...r0,
      wallet: { ...r0.wallet, entitlements: [...r0.wallet.entitlements, { id: ix, source: p.source, at: p.at }] },
      purchases: upsertRecord(r0.purchases, rec),
    };
    return {
      root: r,
      events: [{ type: "wallet.entitlementGranted", data: { id: p.id, via: p.via, restored: prev?.state === "refunded" || prev?.state === "revoked", gifts: fresh.length } }],
      inverse: [],
    };
  },
};

export const walletRevokeEntitlement: CommandHandler<Revoke> = {
  type: "wallet.revokeEntitlement",
  schema: Revoke,
  undoable: false,
  important: true,
  validate(root) {
    if (root.wallet.authority !== "local") return reject("authority_server");
    return null;
  },
  apply(root, p) {
    if (!hasEntitlement(root, p.id)) return { root, events: [], inverse: [] };
    const ix = idIndex(root, p.id);
    const prev = purchaseRecord(root, p.id);
    const state = p.reason === "refund" ? ("refunded" as const) : ("revoked" as const);
    const rec: PurchaseRecord = prev
      ? { ...prev, state }
      : { defIx: ix, productId: p.id, store: "fake", state, txIdHash: "", at: p.at, grantedKeys: [] };
    const r: SaveRoot = {
      ...root,
      wallet: { ...root.wallet, entitlements: root.wallet.entitlements.filter((e) => e.id !== ix) },
      purchases: upsertRecord(root.purchases, rec),
    };
    return { root: r, events: [{ type: "wallet.entitlementRevoked", data: { id: p.id, reason: p.reason } }], inverse: [] };
  },
};

/** Ask to Buy / Play PENDING: no entitlement is granted, only an "awaiting approval" record (docs/25 §3.7). */
export const walletMarkPending: CommandHandler<Pending> = {
  type: "wallet.markPending",
  schema: Pending,
  undoable: false,
  important: false,
  validate(root, p, ctx) {
    if (root.wallet.authority !== "local") return reject("authority_server");
    if (p.pending && !productDef(ctx.content, p.id)) return reject("unknown_product", p.id);
    return null;
  },
  apply(root, p) {
    const prev = purchaseRecord(root, p.id);
    if (hasEntitlement(root, p.id)) return { root, events: [], inverse: [] };
    if (p.pending) {
      if (prev?.state === "pending") return { root, events: [], inverse: [] };
      const { root: r0, ix } = internId(root, p.id);
      const rec: PurchaseRecord = prev ? { ...prev, state: "pending", store: p.store, at: p.at } : { defIx: ix, productId: p.id, store: p.store, state: "pending", txIdHash: "", at: p.at, grantedKeys: [] };
      return { root: { ...r0, purchases: upsertRecord(r0.purchases, rec) }, events: [{ type: "wallet.purchasePending", data: { id: p.id } }], inverse: [] };
    }
    if (prev?.state !== "pending") return { root, events: [], inverse: [] };
    // Declined / expired: if it is a product that was owned before (after a refund), the record stays "refunded".
    const purchases = prev.grantedKeys.length || prev.txIdHash ? upsertRecord(root.purchases, { ...prev, state: "revoked" }) : root.purchases.filter((x) => x.productId !== p.id);
    return { root: { ...root, purchases }, events: [{ type: "wallet.purchaseDeclined", data: { id: p.id } }], inverse: [] };
  },
};

export const entitlementHandlers = [walletGrantEntitlement, walletRevokeEntitlement, walletMarkPending];

// ---------------------------------------------------------------------------------------------
// Startup reconciliation (docs/42 §3.5.3): a pure function that turns the difference between the store's
// "currently owned" response and the local cache into commands. Called again with the same input after
// the resulting commands are applied, it returns empty (idempotent).

export interface StoreTx {
  productId: string;
  state: "purchased" | "pending" | "revoked";
  /** Whether the store signature was verified locally; an unverified transaction is ignored. */
  verified: boolean;
  /** Hash of the raw transaction ID (hex); the raw ID never enters core. */
  txIdHash: string;
  /** Transaction time (wall clock, ms). */
  purchasedAt: number;
  /** Whether the iOS finish / Android acknowledge has not been done yet. */
  needsFinish: boolean;
}

/** `ok: false` = the store could not be reached: no entitlement is dropped, the cache stays valid as is. */
export type StoreSnapshot<T extends StoreTx = StoreTx> = { ok: true; txs: readonly T[] } | { ok: false };

export interface ReconcileOptions {
  store: "appstore" | "play" | "fake";
  /** Product catalog (content); a product not in the catalog is ignored. */
  content: ContentLookup;
  /** Reconciliation time (wall clock, ms); the time for revoke/pending records. */
  now: number;
  /**
   * The store responded successfully but the product is not in the list: should the entitlement be revoked? Default yes
   * (Android `queryPurchasesAsync`, fake store). On iOS `currentEntitlements` never lists refunded/cancelled
   * transactions and may answer from the local cache too; there only an explicit `revoked`
   * transaction (revocationDate) counts as a revocation, so `false` is passed (docs/25 §3.8).
   */
  absentRevokes?: boolean;
}

export interface ReconcileResult<T extends StoreTx = StoreTx> {
  commands: Command[];
  /** Transactions to finish/acknowledge AFTER the commands are applied and the save is written durably. */
  finish: T[];
}

export function reconcileEntitlements<T extends StoreTx>(root: SaveRoot, snap: StoreSnapshot<T>, opts: ReconcileOptions): ReconcileResult<T> {
  if (!snap.ok) return { commands: [], finish: [] };
  const owned = new Map<string, T>();
  const pending = new Set<string>();
  const revoked = new Set<string>();
  const unverified = new Set<string>();
  const finish: T[] = [];
  for (const tx of snap.txs) {
    if (!PRODUCT.test(tx.productId) || !productDef(opts.content, tx.productId)) continue;
    // An unverifiable transaction grants no entitlement but does not drop an existing one either (e.g. missing key on Android).
    if (!tx.verified) {
      unverified.add(tx.productId);
      continue;
    }
    if (tx.state === "purchased") {
      const cur = owned.get(tx.productId);
      if (!cur || tx.purchasedAt < cur.purchasedAt) owned.set(tx.productId, tx);
      if (tx.needsFinish) finish.push(tx);
    } else if (tx.state === "pending") pending.add(tx.productId);
    else revoked.add(tx.productId);
  }
  const commands: Command[] = [];
  const ids = new Set<string>([...owned.keys(), ...pending, ...revoked, ...ownedProducts(root), ...root.purchases.filter((p) => p.state === "pending").map((p) => p.productId)]);
  for (const id of [...ids].sort()) {
    const have = hasEntitlement(root, id);
    const tx = owned.get(id);
    if (tx) {
      if (!have) commands.push({ type: "wallet.grantEntitlement", payload: { id, source: "store", store: opts.store, txIdHash: tx.txIdHash, at: tx.purchasedAt, via: "sync" } });
      continue;
    }
    // A revoked product may also appear as pending in the same response (Ask to Buy again after a refund).
    if (have && unverified.has(id) && !revoked.has(id)) continue;
    if (have && !revoked.has(id) && opts.absentRevokes === false) continue;
    if (have) commands.push({ type: "wallet.revokeEntitlement", payload: { id, reason: revoked.has(id) ? "revoked" : "refund", at: opts.now } });
    const isPending = !have && purchaseRecord(root, id)?.state === "pending";
    if (pending.has(id) && !isPending) commands.push({ type: "wallet.markPending", payload: { id, pending: true, store: opts.store, at: opts.now } });
    else if (!pending.has(id) && isPending) commands.push({ type: "wallet.markPending", payload: { id, pending: false, store: opts.store, at: opts.now } });
  }
  return { commands, finish: finish.sort((a, b) => (a.productId < b.productId ? -1 : a.productId > b.productId ? 1 : 0)) };
}

