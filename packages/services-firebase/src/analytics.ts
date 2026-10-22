import {
  validEvent,
  type Analytics,
  type AnalyticsEvent,
  type ContextFields,
  type EventFields,
  type LocalSummary,
  type ServiceResult,
} from "@minik/services";
import { guarded } from "./errors";
import type { Runtime } from "./ports";

/**
 * Birinci taraf analitik (docs/43 §3.9): `LocalRingAnalytics` + gönderim kuyruğu. Üçüncü taraf
 * analitik SDK'si YOKTUR (K12); Firebase Analytics kullanılmaz, yalnızca `analyticsIngest` Function'ı.
 * Gönderim yalnızca ebeveyn onayıyla (`uploadAllowed`); çocuk profillerinden yalnızca toplulaştırılmış
 * sayaçlar (olay adı -> sayı) gider, olay akışı yalnızca doğrulanmış yetişkin profilden. Kişisel veri
 * yok: `sid`/`ses` gönderilmez, serbest metin zaten `validEvent` ile engellidir, kimlik `iid` (sıfırlanabilir).
 */

export interface FirebaseAnalyticsDeps {
  runtime: Runtime;
  inner: Analytics;
  /** Ebeveyn anahtarı açık ve çevrim içi onay verilmiş mi (her çağrıda okunur: geri alma anında durur). */
  uploadAllowed: () => boolean;
  /** Doğrulanmış ebeveyn kapısı profili = "adult"; aksi halde "child". */
  band: () => "child" | "adult";
  /** Rastgele, sıfırlanabilir anonim kimlik. */
  iid: () => string;
}

export const BATCH_MAX = 200;
export const QUEUE_MAX = 1_000;

/** Gönderilmeyen bağlam alanları (yerel oturum kimlikleri). */
const LOCAL_ONLY = new Set<keyof ContextFields>(["sid", "ses"]);

export class FirstPartyAnalytics implements Analytics {
  private ctx: Partial<ContextFields> = {};
  private events: { e: string; n: number; f: EventFields }[] = [];
  private counters = new Map<string, number>();
  private n = 0;
  dropped = 0;

  constructor(private readonly d: FirebaseAnalyticsDeps) {}

  capabilities() {
    const up = this.d.uploadAllowed();
    return { local: true, upload: up, eventStream: up && this.d.band() === "adult" };
  }

  /** Eşzamanlı, O(1), asla fırlatmaz. */
  track(name: string, fields: EventFields = {}): void {
    try {
      this.d.inner.track(name, fields);
      if (!this.d.uploadAllowed()) {
        this.reset();
        return;
      }
      if (!validEvent(name, fields)) return;
      this.counters.set(name, (this.counters.get(name) ?? 0) + 1);
      if (this.d.band() === "adult") {
        this.events.push({ e: name, n: ++this.n, f: fields });
        while (this.events.length > QUEUE_MAX) {
          this.events.shift();
          this.dropped++;
        }
      }
    } catch {
      // Analitik oyunu asla bozmaz.
    }
  }

  setContext(ctx: Partial<ContextFields>): void {
    this.d.inner.setContext(ctx);
    this.ctx = { ...this.ctx, ...ctx };
  }

  private reset(): void {
    this.events = [];
    this.counters.clear();
  }

  private sendableContext(): Record<string, unknown> {
    return Object.fromEntries(Object.entries(this.ctx).filter(([k]) => !LOCAL_ONLY.has(k as keyof ContextFields)));
  }

  /** Yerel tamponu yazar; izin varsa kuyruğu toplu gönderir. Başarısızlıkta kuyruk korunur. */
  async flush(): Promise<void> {
    await this.d.inner.flush();
    if (!this.d.uploadAllowed()) {
      this.reset();
      return;
    }
    const rt = this.d.runtime;
    if (rt.auth.uid() === null) return;
    const band = this.d.band();
    const base = { iid: this.d.iid(), band, ctx: this.sendableContext() };
    if (band === "child") {
      if (this.counters.size === 0) return;
      const counters = Object.fromEntries(this.counters);
      const r = await guarded(() => rt.calls.call("analyticsIngest", { ...base, counters }));
      if (r.ok) this.counters.clear();
      return;
    }
    while (this.events.length > 0 && this.d.uploadAllowed()) {
      const batch = this.events.slice(0, BATCH_MAX);
      const r = await guarded(() => rt.calls.call("analyticsIngest", { ...base, events: batch }));
      if (!r.ok) return;
      this.events.splice(0, batch.length);
    }
    if (this.events.length === 0) this.counters.clear();
  }

  readLocal(q?: { names?: string[]; sinceSeq?: number; limit?: number }): Promise<ServiceResult<AnalyticsEvent[]>> {
    return this.d.inner.readLocal(q);
  }
  localSummary(): Promise<ServiceResult<LocalSummary>> {
    return this.d.inner.localSummary();
  }
  exportLocal(gate: string): Promise<ServiceResult<{ path: string }>> {
    return this.d.inner.exportLocal(gate);
  }
  clearLocal(): Promise<ServiceResult<void>> {
    this.reset();
    return this.d.inner.clearLocal();
  }
}
