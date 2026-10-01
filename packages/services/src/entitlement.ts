import { Listeners, now, sOk, UNAVAILABLE, type ServiceResult, type Unsubscribe } from "./result";

/**
 * Yetkiler (docs/46 §3.8, docs/42 §3.5, plan §7.5). Gerçek mağaza uygulaması
 * (`StoreEntitlements`: StoreKit 2 / Play Billing `Iap` arayüzünü sarar) ayrı işte yazılır;
 * burada yalnızca sözleşme, yerel önbellek arayüzü ve test/web için boş uygulama vardır.
 * Önbellek süresizdir (çevrimdışı oyuncu cezalandırılmaz); sonuç oyuna `wallet.syncEntitlements`
 * komutuyla girer, servis durumu doğrudan yazmaz.
 */

export interface Entitlement {
  /** İçerik tanımındaki `Purchase` kaydı (iki mağazada aynı ürün kimliği). */
  productId: string;
  source: "store" | "server" | "club";
  state: "owned" | "pending" | "revoked";
  /** Mağaza işlem kimliğinin özeti; ham kimlik tutulmaz (docs/47 PurchaseRecord). */
  txIdHash: string;
  at: number;
}

export type PurchaseResult = { status: "purchased"; entitlement: Entitlement } | { status: "pending" } | { status: "cancelled" };

export interface EntitlementService {
  capabilities(): { store: boolean; restore: boolean };
  /** Mağazadan yeniden okur; açılışı bloklamaz (docs/41 §3.1 kural 7). */
  load(): Promise<ServiceResult<Entitlement[]>>;
  purchase(productId: string): Promise<ServiceResult<PurchaseResult>>;
  restore(): Promise<ServiceResult<Entitlement[]>>;
  /** Eşzamanlı: son bilinen yetkiler (yerel önbellek). */
  cached(): readonly Entitlement[];
  onUpdate(listener: (list: readonly Entitlement[]) => void): Unsubscribe;
}

/** Yetki önbelleği (`minik/device/`, OS yedeğine girmez; MAC'li). Uygulaması platform tarafında. */
export interface EntitlementCache {
  read(): Promise<ServiceResult<Entitlement[]>>;
  write(list: readonly Entitlement[]): Promise<ServiceResult<void>>;
  clear(): Promise<ServiceResult<void>>;
}

/** Mağazası olmayan ortam (test, başsız bot): ücretsiz içerik tam, satın alma yok. */
export class NullEntitlementService implements EntitlementService {
  private readonly listeners = new Listeners<readonly Entitlement[]>();

  capabilities() {
    return { store: false, restore: false };
  }
  load(): Promise<ServiceResult<Entitlement[]>> {
    return now(sOk([]));
  }
  purchase(_productId: string): Promise<ServiceResult<PurchaseResult>> {
    return now(UNAVAILABLE);
  }
  restore(): Promise<ServiceResult<Entitlement[]>> {
    return now(sOk([]));
  }
  cached(): readonly Entitlement[] {
    return [];
  }
  onUpdate(listener: (list: readonly Entitlement[]) => void): Unsubscribe {
    return this.listeners.add(listener);
  }
}

/** Bellek içi önbellek (testler ve web geliştirme). */
export class MemoryEntitlementCache implements EntitlementCache {
  private list: Entitlement[] = [];

  read(): Promise<ServiceResult<Entitlement[]>> {
    return now(sOk([...this.list]));
  }
  write(list: readonly Entitlement[]): Promise<ServiceResult<void>> {
    this.list = [...list];
    return now(sOk(undefined));
  }
  clear(): Promise<ServiceResult<void>> {
    this.list = [];
    return now(sOk(undefined));
  }
}
