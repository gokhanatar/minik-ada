import { ContentId, count, WallMs, type PurchaseRecord, type SaveRoot } from "@minik/schema";
import { z } from "zod";
import type { Command, CommandHandler } from "../../commands/types";
import { reject } from "../../commands/types";
import type { ContentLookup } from "../../ports";
import { idIndex, internId } from "../../shared/id-table";

/**
 * Mağaza yetkileri (docs/25 §3.7-3.8, docs/42 §3.5): 1.0'da cihazdaki süresiz önbellek
 * `Wallet.entitlements` (etkin olanlar) + ürün başına tek `PurchaseRecord`. Teslim ikilidir:
 * aynı ürünü ikinci kez teslim etmek durumu değiştirmez (çift dokunma, gecikmiş yanıt, yeniden
 * açılış). İade/iptalde yalnızca yetki düşer; adaya yerleştirilmiş ve giyilmiş olan hiçbir şeye
 * dokunulmaz (nazik davranış), hediye kopya bayrağı korunur (yeniden teslimde ikinci hediye yok).
 * Komutlar geri al yığınına girmez: mağaza gerçeğinin yansımasıdır, oyuncu eylemi değildir.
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
  /** Duvar saati (ms): mağaza işlem zamanı; yalnızca bilgi ve aylık defter için. */
  at: WallMs,
  /** Yeni satın almada mağaza fiyatı (kuruş) ve para birimi; geri yükleme/uzlaştırmada yok. */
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

/** Ürün etkin yetki mi (önbellekten, eşzamanlı; docs/42 §3.4 `has`). */
export function hasEntitlement(root: SaveRoot, id: string): boolean {
  const ix = idIndex(root, id);
  return ix >= 0 && root.wallet.entitlements.some((e) => e.id === ix);
}

/** Etkin yetkilerin ürün kimlikleri (sıralı). */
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

/** Hediye anahtarları: grant başına bir kez (docs/25 §3.7-1 `grantedGifts`). */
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
    // İdempotent: zaten etkinse hiçbir şey değişmez.
    if (hasEntitlement(root, p.id)) return { root, events: [], inverse: [] };
    const { root: r0, ix } = internId(root, p.id);
    const prev = purchaseRecord(r0, p.id);
    const def = productDef(ctx.content, p.id)!;
    const granted = new Set(prev?.grantedKeys ?? []);
    const fresh = giftKeys(def).filter((k) => !granted.has(k));
    // Fiyat yalnızca yeni satın almada yazılır; geri yüklemede eski fiyat korunur (aylık defter).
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

/** Ask to Buy / Play PENDING: yetki verilmez, yalnızca "onay bekleniyor" kaydı (docs/25 §3.7). */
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
    // Reddedildi / süresi doldu: önceden sahip olunmuş bir ürünse (iade sonrası) kayıt "refunded" kalır.
    const purchases = prev.grantedKeys.length || prev.txIdHash ? upsertRecord(root.purchases, { ...prev, state: "revoked" }) : root.purchases.filter((x) => x.productId !== p.id);
    return { root: { ...root, purchases }, events: [{ type: "wallet.purchaseDeclined", data: { id: p.id } }], inverse: [] };
  },
};

export const entitlementHandlers = [walletGrantEntitlement, walletRevokeEntitlement, walletMarkPending];

// ---------------------------------------------------------------------------------------------
// Açılış uzlaştırması (docs/42 §3.5.3): mağazanın "şu an sahip olunanlar" yanıtı ile yerel önbellek
// farkını komutlara çeviren saf fonksiyon. Sonuç komutları uygulandıktan sonra aynı girdiyle yeniden
// çağrılırsa boş döner (idempotent).

export interface StoreTx {
  productId: string;
  state: "purchased" | "pending" | "revoked";
  /** Mağaza imzası yerelde doğrulandı mı; doğrulanmamış işlem yok sayılır. */
  verified: boolean;
  /** Ham işlem kimliğinin özeti (onaltılık); ham kimlik çekirdeğe girmez. */
  txIdHash: string;
  /** İşlem zamanı (duvar saati, ms). */
  purchasedAt: number;
  /** iOS finish / Android acknowledge henüz yapılmadı mı. */
  needsFinish: boolean;
}

/** `ok: false` = mağazaya ulaşılamadı: hiçbir yetki düşürülmez, önbellek aynen geçerli. */
export type StoreSnapshot<T extends StoreTx = StoreTx> = { ok: true; txs: readonly T[] } | { ok: false };

export interface ReconcileOptions {
  store: "appstore" | "play" | "fake";
  /** Ürün kataloğu (içerik); katalogda olmayan ürün yok sayılır. */
  content: ContentLookup;
  /** Uzlaştırma anı (duvar saati, ms); geri alma/bekleme kayıtlarının zamanı. */
  now: number;
  /**
   * Mağaza başarıyla yanıt verdi ama ürün listede yok: yetki geri alınsın mı? Varsayılan evet
   * (Android `queryPurchasesAsync`, sahte mağaza). iOS'ta `currentEntitlements` iade/iptal edilmiş
   * işlemi hiç listelemez ve yerel önbellekten de yanıt verebilir; orada yalnızca açık `revoked`
   * işlemi (revocationDate) geri alma sayılır, bu yüzden `false` verilir (docs/25 §3.8).
   */
  absentRevokes?: boolean;
}

export interface ReconcileResult<T extends StoreTx = StoreTx> {
  commands: Command[];
  /** Komutlar uygulanıp kayıt kalıcı yazıldıktan SONRA bitirilecek/onaylanacak işlemler. */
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
    // Doğrulanamayan işlem yetki vermez ama mevcut yetkiyi de düşürmez (ör. Android'de anahtar eksik).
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
    // Geri alınan ürün aynı yanıtta bekleyen olarak da görünebilir (iade sonrası yeniden Ask to Buy).
    if (have && unverified.has(id) && !revoked.has(id)) continue;
    if (have && !revoked.has(id) && opts.absentRevokes === false) continue;
    if (have) commands.push({ type: "wallet.revokeEntitlement", payload: { id, reason: revoked.has(id) ? "revoked" : "refund", at: opts.now } });
    const isPending = !have && purchaseRecord(root, id)?.state === "pending";
    if (pending.has(id) && !isPending) commands.push({ type: "wallet.markPending", payload: { id, pending: true, store: opts.store, at: opts.now } });
    else if (!pending.has(id) && isPending) commands.push({ type: "wallet.markPending", payload: { id, pending: false, store: opts.store, at: opts.now } });
  }
  return { commands, finish: finish.sort((a, b) => (a.productId < b.productId ? -1 : a.productId > b.productId ? 1 : 0)) };
}

