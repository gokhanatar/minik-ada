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
import { guarded, isObj, num, str } from "./errors";
import type { Runtime } from "./ports";
import { paths } from "./wire";

/**
 * Yetkiler ve İnci (docs/40 §3.6, docs/42 §3.5): sunucu-otoriter. Bakiye ve yetkiler
 * `players/{p}/private/wallet` belgesinden OKUNUR; istemci yazmaz. Mağaza işlemi (StoreKit 2 /
 * Play Billing) enjekte edilen `store` ile yapılır, sonuç `purchaseVerify` Function'ına sunulur.
 * Önbellek süresizdir: çevrimdışı oyuncu satın aldığını kaybetmez.
 */

export interface FirebaseEntitlementDeps {
  runtime: Runtime;
  playerId: () => string;
  cache: EntitlementCache;
  /** Gerçek mağaza uygulaması (başka işte); yoksa satın alma `unavailable`. */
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
    const bought = await store.purchase(productId);
    if (!bought.ok || bought.value.status !== "purchased") return bought;
    const e = bought.value.entitlement;
    // Doğrulama gelene kadar yerel mağaza sonucuyla çalışılır (docs/40 §3.6 "Yetkiler").
    const v = await guarded(() => this.d.runtime.calls.call("purchaseVerify", { playerId: this.d.playerId(), productId: e.productId, txIdHash: e.txIdHash }));
    if (!v.ok && v.error.code === "denied") return sErr("denied", "purchase_verify");
    return bought;
  }

  async restore(): Promise<ServiceResult<Entitlement[]>> {
    const store = this.d.store;
    if (store) {
      const r = await store.restore();
      if (r.ok) {
        for (const e of r.value) await guarded(() => this.d.runtime.calls.call("purchaseVerify", { playerId: this.d.playerId(), productId: e.productId, txIdHash: e.txIdHash }));
      }
    }
    return this.load();
  }

  cached(): readonly Entitlement[] {
    return this.list;
  }
  onUpdate(listener: (list: readonly Entitlement[]) => void): Unsubscribe {
    return this.listeners.add(listener);
  }
}
