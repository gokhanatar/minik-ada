import { err, ok } from "@minik/core";
import type { Iap, IapResult, OwnedTransaction, PurchaseOutcome, StoreProduct } from "../iap";
import { redeemGateToken, type GateToken } from "../parent-gate";

/**
 * Sahte mağaza (web/geliştirme/test; docs/42 §3.4 `FakeIap`). Mağaza tarafının durumunu bellekte
 * tutar ve betiklenebilir: iptal, bekleyen (Ask to Buy) -> onay/ret, iade, çift dokunma (askıda
 * satın alma), çift bildirim, aile paylaşımı, doğrulanmamış işlem, ağ yok, onay (acknowledge)
 * hatası. Zamanlayıcı kullanmaz: gecikme `hold()` / `release()` ile elle sürülür.
 * Üretimde kullanılmaz.
 */

export type FakeScenario = "success" | "cancel" | "pending" | "fail" | "unverified";

export interface FakeIapOptions {
  /** Duvar saati (ms); işlem zamanı için. */
  now?: () => number;
  /**
   * Mağaza tarafı durumunun kalıcılığı (yalnızca geliştirme `?iapdev=1`): gerçek mağaza uygulama
   * yeniden açılınca sahipliği hatırlar; bellekteki sahte mağaza hatırlamazsa açılış uzlaştırması
   * yetkiyi "iade" sayıp düşürür. Testlerde verilmez.
   */
  persist?: { load(): OwnedTransaction[]; save(txs: OwnedTransaction[]): void };
}

export class FakeIap implements Iap {
  readonly store = "fake" as const;
  online = true;
  available = true;
  private readonly products: Map<string, StoreProduct>;
  private readonly txs = new Map<string, OwnedTransaction>();
  private readonly listeners = new Set<(tx: OwnedTransaction) => void>();
  private queue: FakeScenario[] = [];
  private inFlight = false;
  private held: { promise: Promise<void>; release: () => void } | null = null;
  private seq = 0;
  private finishFailures = 0;
  readonly finished: string[] = [];
  readonly now: () => number;

  constructor(products: readonly StoreProduct[], opts: FakeIapOptions = {}) {
    this.products = new Map(products.map((p) => [p.id, p]));
    this.now = opts.now ?? (() => 1_790_000_000_000);
    this.persist = opts.persist ?? null;
    for (const tx of this.persist?.load() ?? []) {
      this.txs.set(tx.productId, tx);
      this.seq = Math.max(this.seq, Number(/(\d+)$/.exec(tx.txId)?.[1] ?? 0));
    }
  }

  private readonly persist: FakeIapOptions["persist"] | null;

  private commit(): void {
    this.persist?.save([...this.txs.values()]);
  }

  // --- Senaryo enjeksiyonu ------------------------------------------------------------------

  /** Sonraki satın almaların sonucu (sırayla); kuyruk boşsa başarılı. */
  script(...s: FakeScenario[]): this {
    this.queue.push(...s);
    return this;
  }

  setOnline(on: boolean): this {
    this.online = on;
    return this;
  }

  /** Sonraki satın alma `release()` çağrılana dek askıda kalır (gecikmiş yanıt, çift dokunma). */
  hold(): this {
    let release!: () => void;
    const promise = new Promise<void>((r) => (release = r));
    this.held = { promise, release };
    return this;
  }

  release(): void {
    const h = this.held;
    this.held = null;
    h?.release();
  }

  /** Sonraki `n` finish/acknowledge çağrısı başarısız olur. */
  failFinish(n = 1): this {
    this.finishFailures = n;
    return this;
  }

  /** Ebeveyn onayı geldi: bekleyen işlem tamamlanır ve dinleyiciye bildirilir. */
  approvePending(productId: string): void {
    const tx = this.txs.get(productId);
    if (tx?.state !== "pending") return;
    const done: OwnedTransaction = { ...tx, state: "purchased", purchasedAt: this.now(), needsFinish: true };
    this.txs.set(productId, done);
    this.commit();
    this.emit(done);
  }

  /** Ebeveyn reddetti / süresi doldu: işlem kaybolur (bildirim yok; açılış uzlaştırması görür). */
  declinePending(productId: string): void {
    if (this.txs.get(productId)?.state === "pending") {
      this.txs.delete(productId);
      this.commit();
    }
  }

  /** İade/iptal: işlem sahiplik listesinden düşer; dinleyiciye iptal edilmiş olarak gelir. */
  refund(productId: string): void {
    const tx = this.txs.get(productId);
    if (!tx || tx.state !== "purchased") return;
    this.txs.delete(productId);
    this.commit();
    this.emit({ ...tx, state: "revoked", needsFinish: false });
  }

  /** Başka cihazda satın alma veya aile paylaşımı: mağazada sahiplik oluşur, bildirim gelir. */
  grantExternally(productId: string, ownership: OwnedTransaction["ownership"] = "purchased", notify = true): OwnedTransaction {
    const tx = this.newTx(productId, "purchased", ownership, true);
    this.txs.set(productId, tx);
    this.commit();
    if (notify) this.emit(tx);
    return tx;
  }

  /** Aynı işlem ikinci kez bildirilir (StoreKit `updates` / Play dinleyicisi tekrarı). */
  emitDuplicate(productId: string): void {
    const tx = this.txs.get(productId);
    if (tx) this.emit(tx);
  }

  /** Mağaza tarafının ham durumu (test gözlemi). */
  storeSide(productId: string): OwnedTransaction | undefined {
    return this.txs.get(productId);
  }

  // --- Iap ----------------------------------------------------------------------------------

  async isAvailable(): Promise<boolean> {
    return this.available;
  }

  async getProducts(ids: readonly string[]): IapResult<StoreProduct[]> {
    if (!this.online) return err({ code: "offline" });
    return ok(ids.flatMap((id) => this.products.get(id) ?? []));
  }

  async purchase(id: string, gate: GateToken): IapResult<PurchaseOutcome> {
    // Belirteç yanma sırası (docs/25 §5): busy / kullanılamaz / çevrimdışı / not_found belirteci YAKMAZ;
    // belirteç mağaza çağrısından hemen önce tüketilir.
    if (this.inFlight) return err({ code: "busy" });
    if (!this.available) return err({ code: "unsupported" });
    if (!this.online) return err({ code: "offline" });
    if (!this.products.has(id)) return err({ code: "not_found" });
    if (!redeemGateToken(gate, "purchase")) return err({ code: "denied" });
    this.inFlight = true;
    try {
      if (this.held) await this.held.promise;
      const scenario = this.queue.shift() ?? "success";
      const have = this.txs.get(id);
      switch (scenario) {
        case "cancel":
          return ok({ kind: "cancelled" });
        case "fail":
          return err({ code: "internal", detail: "fake_fail" });
        case "pending": {
          if (have?.state !== "purchased") {
            this.txs.set(id, this.newTx(id, "pending", "purchased", true));
            this.commit();
          }
          return ok({ kind: "pending", productId: id });
        }
        case "unverified":
          return ok({ kind: "purchased", tx: this.newTx(id, "purchased", "purchased", false) });
        case "success": {
          // Tüketilmeyen ürün: zaten sahipse mağaza mevcut işlemi döndürür (ikinci ödeme yok).
          if (have?.state === "purchased") return ok({ kind: "purchased", tx: have });
          const tx = this.newTx(id, "purchased", "purchased", true);
          this.txs.set(id, tx);
          this.commit();
          return ok({ kind: "purchased", tx });
        }
      }
    } finally {
      this.inFlight = false;
    }
  }

  async ownedTransactions(): IapResult<OwnedTransaction[]> {
    if (!this.online) return err({ code: "offline" });
    return ok([...this.txs.values()].sort((a, b) => (a.productId < b.productId ? -1 : 1)));
  }

  async restore(): IapResult<OwnedTransaction[]> {
    return this.ownedTransactions();
  }

  async finish(txId: string): IapResult<void> {
    if (!this.online) return err({ code: "offline" });
    if (this.finishFailures > 0) {
      this.finishFailures--;
      return err({ code: "internal", detail: "fake_finish_fail" });
    }
    for (const [k, tx] of this.txs) if (tx.txId === txId) this.txs.set(k, { ...tx, needsFinish: false });
    this.commit();
    this.finished.push(txId);
    return ok(undefined);
  }

  onUpdate(listener: (tx: OwnedTransaction) => void): () => void {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  }

  private emit(tx: OwnedTransaction): void {
    for (const l of this.listeners) l(tx);
  }

  private newTx(productId: string, state: OwnedTransaction["state"], ownership: OwnedTransaction["ownership"], verified: boolean): OwnedTransaction {
    const n = ++this.seq;
    const txId = `fake-${n}`;
    return { productId, txId, originalTxId: txId, purchasedAt: this.now(), state, ownership, verified, needsFinish: state === "purchased", proof: `fake-proof-${n}` };
  }
}

/** Geliştirme vitrini: 1.0 kataloğunun kimlikleri, TRY kademe fiyatlarıyla (docs/25 §3.4). */
export function fakeCatalog(entries: readonly { id: string; tier: string }[]): StoreProduct[] {
  const TIER: Record<string, number> = { K1: 2999, K2: 4999, K3: 5999, K4: 7999, K5: 9999, K6: 14999, K7: 19999 };
  return entries.map(({ id, tier }) => {
    const minor = TIER[tier] ?? 0;
    return { id, displayPrice: `${Math.floor(minor / 100)},${String(minor % 100).padStart(2, "0")} TL`, priceMinor: minor, currencyCode: "TRY", title: id, familyShareable: true };
  });
}
