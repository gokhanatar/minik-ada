import { err, hasEntitlement, ok, ownedProducts, reconcileEntitlements, sha256, toHex, type Command, type ContentLookup, type Result, type Store, type StoreTx } from "@minik/core";
import type { SaveRoot } from "@minik/schema";
import { checkSpendLimit } from "./parent-gate-spend";
import { isGateTokenValid, type GateToken } from "./parent-gate";

/**
 * Mağaza arayüzü (K12, docs/42 §3.4, docs/25 §3.7): iki mağaza, tek arayüz. Uygulamalar:
 * `NativeIap` (ince yerel eklenti `MinikIap`: iOS StoreKit 2, Android Play Billing) ve `FakeIap`
 * (web/geliştirme/test). 1.0'da yalnızca tüketilmeyen ürün; tüketme ve abonelik yok.
 * Yöntemler istisna fırlatmaz, `Result` döner. İmza doğrulaması yerel kodda yapılır; JS'e yalnızca
 * işlem özeti geçer.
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
  /** Mağazanın yerelleştirilmiş fiyat dizgisi; ekranda her zaman bu gösterilir (docs/25 §3.3). */
  displayPrice: string;
  /** Fiyatın alt birim (kuruş) tamsayısı; yalnızca aylık sınır defteri için. */
  priceMinor: number;
  currencyCode: string;
  title: string;
  familyShareable: boolean;
}

export interface OwnedTransaction {
  productId: string;
  txId: string;
  originalTxId: string;
  /** Duvar saati (ms). */
  purchasedAt: number;
  state: "purchased" | "pending" | "revoked";
  ownership: "purchased" | "family_shared";
  /** Mağaza imzası yerel kodda doğrulandı mı (iOS VerificationResult; Android durum + paket denetimi). */
  verified: boolean;
  /** iOS `finish()` / Android `acknowledgePurchase` henüz yapılmadı. */
  needsFinish: boolean;
  /** iOS: imzalı işlem (JWS); Android: satın alma belirteci. 1.0'da yalnızca taşınır, saklanmaz. */
  proof: string;
}

export type PurchaseOutcome = { kind: "purchased"; tx: OwnedTransaction } | { kind: "pending"; productId: string } | { kind: "cancelled" };

export interface Iap {
  readonly store: IapStore;
  isAvailable(): Promise<boolean>;
  getProducts(ids: readonly string[]): IapResult<StoreProduct[]>;
  /** Yalnızca ebeveyn kapısından geçmiş `purchase` belirteciyle (tek kullanımlık; docs/25 §5). */
  purchase(id: string, gate: GateToken): IapResult<PurchaseOutcome>;
  /** Mağazanın "şu an sahip olunanlar" yanıtı (iOS currentEntitlements, Android queryPurchasesAsync). */
  ownedTransactions(): IapResult<OwnedTransaction[]>;
  /** Kullanıcının başlattığı geri yükleme (iOS AppStore.sync; Android yeniden sorgu). */
  restore(): IapResult<OwnedTransaction[]>;
  /** Teslimden SONRA: iOS finish, Android acknowledge (3 gün kuralı). */
  finish(txId: string): IapResult<void>;
  /** Arka plan işlem güncellemeleri (Ask to Buy onayı, iade, başka cihaz). Açılışta ilk iş abone olunur. */
  onUpdate(listener: (tx: OwnedTransaction) => void): () => void;
}

// ---------------------------------------------------------------------------------------------
// Yetki eşitleyici (docs/42 §3.4 `LocalEntitlementService`): `Iap` ile çekirdek `wallet.*` yetki
// komutları arasındaki köprü. Önbellek kaydın kendisidir (`Wallet.entitlements`, atomik yazma);
// mağazaya ulaşılamazsa önbellek aynen geçerlidir.

export interface EntitlementHost {
  getRoot(): SaveRoot;
  dispatch(cmd: Command): { ok: boolean };
  readonly content: ContentLookup;
}

/** Depoyu ev sahibine çevirir; yetki komutları "system" kökenlidir (oyuncu eylemi değildir). */
export function storeHost(store: Store): EntitlementHost {
  return { getRoot: () => store.getRoot(), dispatch: (c) => store.dispatch(c, "system"), content: store.content };
}

/**
 * Sunucu doğrulaması (docs/42 §3.5.4; yalnızca `VITE_ONLINE` derlemesinde bağlanır). Karar adları `@minik/schema`
 * `PurchaseVerdict` ile aynıdır: `confirmed` sunucu teslim etti; `retry` sunucuya ulaşılamadı/işlem beklemede ->
 * yerel sonuç korunur, işlem BİTİRİLMEZ, sonra yeniden sunulur; `denied` sunucu reddetti -> yetki verilmez/geri alınır.
 */
export type VerifyVerdict = "confirmed" | "retry" | "denied";

/**
 * Doğrulamaya sunulan işlem. `proof` (iOS JWS / Android belirteci) YALNIZCA bu çağrı boyunca bellekte yaşar:
 * kayda, önbelleğe, günlüğe ve analitiğe yazılmaz (docs/42 §4).
 */
export interface TxVerification {
  store: IapStore;
  productId: string;
  txId: string;
  proof: string;
}
export type TxVerifier = (tx: TxVerification) => Promise<VerifyVerdict>;

export interface StoreEntitlementsOptions {
  /** Kayıt kalıcı yazılsın (SaveManager.flush); finish/acknowledge bundan sonra çağrılır. */
  persist?: () => Promise<void>;
  /** Duvar saati (ms). */
  now: () => number;
  /** Aylık sınır için yerel saat dilimi (UTC'den dakika). */
  tzOffsetMin?: () => number;
}

export interface RefreshOutcome {
  changed: boolean;
  source: "store" | "cache";
}

interface MappedTx extends StoreTx {
  raw: OwnedTransaction;
}

/** Ham işlem kimliği kayda girmez; özetinin ilk 128 biti tutulur (docs/47 PurchaseRecord). */
export function hashTxId(txId: string): string {
  return toHex(sha256(new TextEncoder().encode(txId))).slice(0, 32);
}

export class StoreEntitlements {
  private busy = false;
  private verifier: TxVerifier | null = null;
  /** Bu oturumda sunucunun reddettiği işlemler (bellek içi): tekrar uzlaştırmada yeniden yetki verilmez. */
  private readonly denied = new Set<string>();
  private unsubscribe: (() => void) | null = null;
  private readonly prices = new Map<string, StoreProduct>();

  constructor(
    private readonly iap: Iap,
    private readonly host: EntitlementHost,
    private readonly opts: StoreEntitlementsOptions,
  ) {}

  /** Açılış: önce dinleyici, sonra sessiz uzlaştırma (açılışı bloklamaz). */
  start(): Promise<RefreshOutcome> {
    this.unsubscribe ??= this.iap.onUpdate((tx) => void this.onTx(tx));
    return this.refresh();
  }

  /** Sunucu doğrulayıcısını bağlar/söker (çevrim içi katman). Bağlı değilken davranış değişmez (yerel doğrulama yeter). */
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

  /** Açılış, ön plana dönüş, satın alma sonrası: mağaza yanıtı ile önbelleği uzlaştır. */
  async refresh(): Promise<RefreshOutcome> {
    return this.reconcile(await this.iap.ownedTransactions());
  }

  async restore(gate: GateToken): Promise<Result<RefreshOutcome, IapError>> {
    if (!isGateTokenValid(gate, "purchase", "settings")) return err({ code: "denied" });
    const r = await this.iap.restore();
    if (!r.ok) return r;
    const out = await this.reconcile(r);
    // Yeni cihaza dönüş: sahip olunan işlemleri sunucuya da sun (kullanıcı başlattı; nadir).
    for (const tx of r.value) if (tx.verified && tx.state === "purchased" && this.host.content.get(tx.productId)) await this.verifyWithServer(tx);
    return ok(out);
  }

  async getProducts(ids: readonly string[]): IapResult<StoreProduct[]> {
    const r = await this.iap.getProducts(ids);
    if (r.ok) for (const p of r.value) this.prices.set(p.id, p);
    return r;
  }

  /** Durum makinesi (docs/25 §3.7): KAPI -> MAĞAZA_SAYFASI -> iptal | bekliyor | DOĞRULANDI -> TESLİM -> ONAY. */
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

  /** Önce yerel teslim + kalıcı kayıt, sonra finish/acknowledge (docs/25 §3.7-2). İdempotent. */
  private async deliver(tx: OwnedTransaction, price: { price: number; currency: string } | null): Promise<void> {
    const payload = { id: tx.productId, source: "store", store: this.iap.store, txIdHash: hashTxId(tx.txId), at: tx.purchasedAt, via: price ? "purchase" : "sync", ...(price ?? {}) };
    const r = this.host.dispatch({ type: "wallet.grantEntitlement", payload });
    if (!r.ok) return;
    await this.opts.persist?.();
    // Sunucu kararı: `denied` geri alır, `retry` işlemi bitirmeden bırakır (açılışta yeniden sunulur).
    if ((await this.verifyWithServer(tx)) !== "confirmed") return;
    if (tx.needsFinish) await this.iap.finish(tx.txId);
  }

  /**
   * İşlemi sunucuya sunar. Doğrulayıcı yoksa (1.0 / çevrimdışı derleme) ya da sahte mağazada `confirmed`. Kanıt
   * yoksa veya doğrulayıcı hata verirse `retry`: yerel sonuç korunur, hak ASLA bu yüzden düşürülmez.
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
    // Onay başarısızsa bir sonraki açılış/ön plana dönüşte yeniden denenir (Android 3 gün kuralı).
    for (const t of res.finish) {
      if ((await this.verifyWithServer(t.raw)) === "confirmed") await this.iap.finish(t.raw.txId);
    }
    return { changed, source: r.ok ? "store" : "cache" };
  }
}
