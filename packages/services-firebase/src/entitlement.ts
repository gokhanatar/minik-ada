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
 * Yetkiler ve İnci (docs/40 §3.6, docs/42 §3.5): sunucu-otoriter. Bakiye ve yetkiler
 * `players/{p}/private/wallet` belgesinden OKUNUR; istemci yazmaz. Mağaza işlemi (StoreKit 2 /
 * Play Billing) enjekte edilen `store` ile yapılır, sonuç `purchaseVerify` Function'ına sunulur.
 * Önbellek süresizdir: çevrimdışı oyuncu satın aldığını kaybetmez.
 *
 * Sunucu doğrulaması (`purchaseVerify`, docs/42 §3.5.4): mağaza işlemi platform katmanındaki `StoreEntitlements`
 * ile yürür; o, teslimden SONRA `verifyTransaction`'ı çağırır (kanıt yalnızca o çağrı boyunca bellekte). İstek ve
 * yanıt ortak tel sözleşmesindedir (`@minik/schema` purchase-wire). Karar `purchaseVerdict` ile verilir.
 */

/** Doğrulamaya sunulan mağaza işlemi (platform katmanı `TxVerification` ile aynı alanlar). */
export interface VerifiableTransaction {
  store: "appstore" | "play" | "fake";
  productId: string;
  txId: string;
  /** iOS: StoreKit 2 JWS (`jwsRepresentation`). Android: Play `purchaseToken`. Saklanmaz. */
  proof: string;
}

/**
 * Aynı işlem (aynı kanıt) her yeniden sunuşta aynı `requestId`'yi taşır: sunucu sonucu 24 saat önbelleğe alır, çift
 * dokunma ve açılış yeniden sunuşu tek teslim olur. Kanıt özete girer: işlem sonradan iade/iptal edilmişse (iOS'ta
 * imzalı işlem değişir) yeni `requestId` çıkar ve eski "teslim edildi" yanıtı iadeyi gizlemez. Ham işlem kimliği ve
 * kanıt tel üzerinde bu özetten okunamaz.
 */
export function purchaseRequestId(store: PurchasePlatform, txId: string, proof: string): string {
  return `pv-${toHex(sha256(new TextEncoder().encode(`${store}\n${txId}\n${proof}`))).slice(0, 40)}`;
}

/** İşlemi tel biçimine çevirir; sunucuya gidemeyen işlem (sahte mağaza, kanıtsız) için `null`. */
export function buildPurchaseVerify(tx: VerifiableTransaction): PurchaseVerifyRequest | null {
  if (tx.store === "fake" || tx.proof.length === 0) return null;
  const proof = tx.store === "play" ? encodePlayProof({ productId: tx.productId, token: tx.proof }) : tx.proof;
  return { requestId: purchaseRequestId(tx.store, tx.txId, tx.proof), platform: tx.store, proof };
}

/**
 * Sunucu yanıtı -> istemci kararı. Kural: yalnızca SATIN ALMA düzeyinde kesin ret yetkiyi geri alır
 * (`tx_owned_by_other`, geçersiz kanıt/ürün, iade). Hesap durumu hataları (`no_active_profile`, `not_owner`,
 * `app_check_required`, `consent_required`) ve her geçici hata (ağ, zaman aşımı, hız sınırı, mağaza erişilemez)
 * `retry`: yerel doğrulama sonucu korunur, işlem bitirilmez, sonra yeniden sunulur. İstek biçim hatası
 * (`bad_request*`) da `retry`: istemci hatası oyuncunun hakkını düşürmemeli.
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
  /** Mağaza işlemini yürüten `EntitlementService` (isteğe bağlı); yoksa `purchase` `unavailable`. Doğrulama bundan bağımsızdır. */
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

  /** Yerel önbelleği yükler (açılışı bloklamaz) ve cüzdan belgesini dinler. */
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

  /** Sunucudaki İnci bakiyesi (son bilinen); istemci bunu yazmaz. */
  pearls(): number {
    return this.pearlsBalance;
  }

  async load(): Promise<ServiceResult<Entitlement[]>> {
    if (this.d.runtime.auth.uid() === null) return sOk([...this.list]);
    const r = await guarded(() => this.d.runtime.docs.get(paths.wallet(this.d.playerId())));
    if (!r.ok) return sOk([...this.list]); // çevrimdışı: son bilinen değer, ceza yok
    if (r.value) this.apply(r.value);
    return sOk([...this.list]);
  }

  async purchase(productId: string): Promise<ServiceResult<PurchaseResult>> {
    const store = this.d.store;
    if (!store) return UNAVAILABLE;
    // Doğrulama gelene kadar yerel mağaza sonucuyla çalışılır (docs/40 §3.6 "Yetkiler"); sunucuya sunma
    // platform katmanında teslimden sonra `verifyTransaction` ile yapılır (kanıt burada yoktur).
    return store.purchase(productId);
  }

  /**
   * `purchaseVerify` (docs/42 §3.5.4). Sunucu mağazadan yeniden doğrular ve idempotent teslim eder. Asla fırlatmaz.
   * Oturum yoksa `unavailable`: doğrulama çevrim içi oturum ister, yerel hak buna bağlı değildir.
   */
  async verifyTransaction(tx: VerifiableTransaction): Promise<ServiceResult<PurchaseVerifyResponse>> {
    if (this.d.runtime.auth.uid() === null) return sErr("unavailable", "no_session");
    const request = buildPurchaseVerify(tx);
    if (!request) return sErr("unavailable", "no_proof");
    // Mağaza gecikmesi (Apple/Google çağrısı) için çağrı süresi uzun tutulur; oyun yine bloklanmaz.
    const r = await callWire(this.d.runtime, "purchaseVerify", request, PurchaseVerifyResponse, 20_000);
    if (r.ok) await this.load();
    return r;
  }

  async restore(): Promise<ServiceResult<Entitlement[]>> {
    // Geri yükleme mağaza tarafında yapılır; her işlem teslimde `verifyTransaction` ile sunucuya sunulur.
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
