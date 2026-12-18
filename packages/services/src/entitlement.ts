import { Listeners, now, sOk, UNAVAILABLE, type ServiceResult, type Unsubscribe } from "./result";

/**
 * Entitlements (docs/46 §3.8, docs/42 §3.5, plan §7.5). The real store implementation
 * (`StoreEntitlements`: wraps the StoreKit 2 / Play Billing `Iap` interface) is written as separate work;
 * here there is only the contract, the local cache interface, and an empty implementation for tests/web.
 * The cache never expires (offline players are not penalized); the result enters the game via the
 * `wallet.syncEntitlements` command, and the service never writes state directly.
 */

export interface Entitlement {
  /** The `Purchase` record in the content definition (the same product ID on both stores). */
  productId: string;
  source: "store" | "server" | "club";
  state: "owned" | "pending" | "revoked";
  /** Digest of the store transaction ID; the raw ID is not kept (docs/47 PurchaseRecord). */
  txIdHash: string;
  at: number;
}

export type PurchaseResult = { status: "purchased"; entitlement: Entitlement } | { status: "pending" } | { status: "cancelled" };

export interface EntitlementService {
  capabilities(): { store: boolean; restore: boolean };
  /** Re-reads from the store; does not block launch (docs/41 §3.1 rule 7). */
  load(): Promise<ServiceResult<Entitlement[]>>;
  purchase(productId: string): Promise<ServiceResult<PurchaseResult>>;
  restore(): Promise<ServiceResult<Entitlement[]>>;
  /** Synchronous: last known entitlements (local cache). */
  cached(): readonly Entitlement[];
  onUpdate(listener: (list: readonly Entitlement[]) => void): Unsubscribe;
}

/** Entitlement cache (`minik/device/`, excluded from the OS backup; MAC-protected). Implemented on the platform side. */
export interface EntitlementCache {
  read(): Promise<ServiceResult<Entitlement[]>>;
  write(list: readonly Entitlement[]): Promise<ServiceResult<void>>;
  clear(): Promise<ServiceResult<void>>;
}

/** Environment without a store (tests, headless bot): free content in full, no purchases. */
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

/** In-memory cache (tests and web development). */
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
