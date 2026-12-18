import { decodePayload, encodePayload, type Storage } from "@minik/core";
import { now, sErr, sOk, UNAVAILABLE, type ServiceResult } from "./result";

/**
 * Analytics (docs/43 §3.6–3.7, plan §7.9). 1.0: no data leaves the device; events are written to a local ring
 * buffer via `LocalRingAnalytics` (5 shards x 1,000 events). No free text: field values are only integers,
 * booleans, or short enum/ID/bucket strings.
 */

export type FieldValue = number | boolean | string;
export type EventFields = Readonly<Record<string, FieldValue>>;

export interface ContextFields {
  v: number;
  sid: string;
  app: string;
  cv: string;
  plat: "ios" | "android" | "web";
  tier: "min" | "mid" | "high" | "tablet";
  q: "low" | "mid" | "high";
  as: number;
  ses: number;
  day: string;
  lang: string;
  guard: "default" | "relaxed";
  text: "off" | "on";
}

export interface AnalyticsEvent {
  seq: number;
  e: string;
  /** Order within the session. */
  n: number;
  f: EventFields;
}

export interface LocalSummary {
  total: number;
  dropped: number;
  byName: Record<string, number>;
}

export interface Analytics {
  capabilities(): { local: boolean; upload: boolean; eventStream: boolean };
  /** Synchronous, O(1), never throws. */
  track(name: string, fields?: EventFields): void;
  setContext(ctx: Partial<ContextFields>): void;
  flush(): Promise<void>;
  readLocal(q?: { names?: string[]; sinceSeq?: number; limit?: number }): Promise<ServiceResult<AnalyticsEvent[]>>;
  localSummary(): Promise<ServiceResult<LocalSummary>>;
  /** A parent gate token is required (docs/43 §3.8). */
  exportLocal(gate: string): Promise<ServiceResult<{ path: string }>>;
  clearLocal(): Promise<ServiceResult<void>>;
}

/** `area_object_action` (snake_case, at least three parts). */
export const EVENT_NAME_RE = /^[a-z][a-z0-9]*(_[a-z0-9]+){2,}$/;
const FIELD_KEY_RE = /^[a-z][a-z0-9_]{0,31}$/;
const FIELD_STR_RE = /^[a-z0-9][a-z0-9_.-]{0,47}$/;
const FIELDS_MAX = 16;

export const RING = { parts: 5, perPart: 1_000, flushEvery: 200, dir: "diag/analytics" } as const;

export function validEvent(name: string, fields: EventFields): boolean {
  if (!EVENT_NAME_RE.test(name)) return false;
  const entries = Object.entries(fields);
  if (entries.length > FIELDS_MAX) return false;
  for (const [k, v] of entries) {
    if (!FIELD_KEY_RE.test(k)) return false;
    if (typeof v === "number" ? !Number.isSafeInteger(v) : typeof v === "string" ? !FIELD_STR_RE.test(v) : typeof v !== "boolean") return false;
  }
  return true;
}

export class NullAnalytics implements Analytics {
  capabilities() {
    return { local: false, upload: false, eventStream: false };
  }
  track(_name: string, _fields?: EventFields): void {}
  setContext(_ctx: Partial<ContextFields>): void {}
  flush(): Promise<void> {
    return Promise.resolve();
  }
  readLocal(_q?: { names?: string[]; sinceSeq?: number; limit?: number }): Promise<ServiceResult<AnalyticsEvent[]>> {
    return now(sOk([]));
  }
  localSummary(): Promise<ServiceResult<LocalSummary>> {
    return now(sOk({ total: 0, dropped: 0, byName: {} }));
  }
  exportLocal(_gate: string): Promise<ServiceResult<{ path: string }>> {
    return now(UNAVAILABLE);
  }
  clearLocal(): Promise<ServiceResult<void>> {
    return now(sOk(undefined));
  }
}

const partPath = (ix: number) => `${RING.dir}/part-${ix}.mpk`;

/**
 * Ring buffer: at most 5,000 events in memory; `flush` writes changed shards under `diag/analytics/`
 * (excluded from the OS backup and the `.minik` file). Scheduling (30 s, background) lives in the app.
 */
export class LocalRingAnalytics implements Analytics {
  private events: AnalyticsEvent[] = [];
  private seq = 0;
  private sessionN = 0;
  private dropped = 0;
  private sinceFlush = 0;
  private dirty = new Set<number>();
  private context: Partial<ContextFields> = {};

  constructor(private readonly storage: Storage | null = null) {}

  capabilities() {
    return { local: true, upload: false, eventStream: false };
  }

  get contextFields(): Readonly<Partial<ContextFields>> {
    return this.context;
  }

  track(name: string, fields: EventFields = {}): void {
    try {
      if (!validEvent(name, fields)) {
        this.dropped++;
        return;
      }
      const ev: AnalyticsEvent = { seq: ++this.seq, e: name, n: ++this.sessionN, f: { ...fields } };
      this.events.push(ev);
      const cap = RING.parts * RING.perPart;
      if (this.events.length > cap) this.events.splice(0, this.events.length - cap);
      this.dirty.add(Math.floor(ev.seq / RING.perPart) % RING.parts);
      if (++this.sinceFlush >= RING.flushEvery) void this.flush();
    } catch {
      this.dropped++;
    }
  }

  setContext(ctx: Partial<ContextFields>): void {
    this.context = { ...this.context, ...ctx };
  }

  /** Loads the persisted shards into memory (once at launch). */
  async restore(): Promise<void> {
    if (!this.storage) return;
    const all: AnalyticsEvent[] = [];
    for (let i = 0; i < RING.parts; i++) {
      const r = await this.storage.read(partPath(i));
      if (!r.ok) continue;
      try {
        const list = decodePayload(r.value);
        if (Array.isArray(list)) all.push(...(list as AnalyticsEvent[]));
      } catch {
        // A corrupt shard is ignored; diagnostics data never affects the game.
      }
    }
    all.sort((a, b) => a.seq - b.seq);
    this.events = all.slice(-RING.parts * RING.perPart);
    this.seq = this.events[this.events.length - 1]?.seq ?? 0;
  }

  async flush(): Promise<void> {
    this.sinceFlush = 0;
    if (!this.storage || this.dirty.size === 0) return;
    const parts = [...this.dirty];
    this.dirty = new Set();
    for (const ix of parts) {
      const list = this.events.filter((e) => Math.floor(e.seq / RING.perPart) % RING.parts === ix);
      try {
        await this.storage.write(partPath(ix), encodePayload(list), false);
      } catch {
        this.dirty.add(ix);
      }
    }
  }

  readLocal(q: { names?: string[]; sinceSeq?: number; limit?: number } = {}): Promise<ServiceResult<AnalyticsEvent[]>> {
    let list = this.events.filter((e) => (q.sinceSeq === undefined || e.seq > q.sinceSeq) && (!q.names || q.names.includes(e.e)));
    if (q.limit !== undefined) list = list.slice(-q.limit);
    return now(sOk(list));
  }

  localSummary(): Promise<ServiceResult<LocalSummary>> {
    const byName: Record<string, number> = {};
    for (const e of this.events) byName[e.e] = (byName[e.e] ?? 0) + 1;
    return now(sOk({ total: this.events.length, dropped: this.dropped, byName }));
  }

  async exportLocal(gate: string): Promise<ServiceResult<{ path: string }>> {
    if (!gate) return sErr("denied", "gate");
    if (!this.storage) return UNAVAILABLE;
    const path = "diag/analytics-export.mpk";
    const w = await this.storage.write(path, encodePayload({ context: this.context, events: this.events }), true);
    return w.ok ? sOk({ path }) : sErr("internal", w.error.code);
  }

  async clearLocal(): Promise<ServiceResult<void>> {
    this.events = [];
    this.dirty = new Set();
    if (this.storage) for (let i = 0; i < RING.parts; i++) await this.storage.remove(partPath(i));
    return sOk(undefined);
  }
}
