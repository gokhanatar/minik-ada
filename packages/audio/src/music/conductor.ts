import { seeded, type Rand } from "../rng";
import { bpmFor, PATTERN_COUNT, type ActivityKind, type DayPhase, type MusicLayer, type ZoneKind } from "./patterns";

/**
 * Katmanlı müzik yönetmeni (docs/34 §3.3 çalma kuralları). Saf: zaman (sn) dışarıdan gelir.
 * - Kalıp seçimi tohumlu; aynı kalıp art arda gelmez; her kalıbın süsleme varyantı var.
 * - Nefes: 3-5 kalıptan sonra 20-40 sn yalnız ambiyans (editörde 10 dk sonra 40-80 sn).
 * - Temel + en çok 2 katman; öncelik etkinlik > evre geçişi (ilk 60 sn) > bölge > evre.
 * - Bölge katmanı kamera hedefi bölgede 4 sn kaldıktan sonra değişir.
 * - Editörde yalnız temel katman.
 */

export interface MusicContext {
  zone: ZoneKind;
  phase: DayPhase;
  activity: ActivityKind | null;
  editor: boolean;
}

/**
 * Ada müziği tercihi (Müzik Stüdyosu, `Island.audio`): null = doğal seçim. `base` seçilirse temel
 * kalıp hep o olur; `zone` seçilirse bölge katmanı kameradan bağımsız o tınıdır; kapalı katman
 * (`phase`, `event`) hiç istenmez. Tercih hiçbir şeyi zorlamaz: temel ve en çok 2 katman kuralı sürer.
 */
export interface MusicPrefs {
  base: number | null;
  zone: ZoneKind | null;
  phase: boolean;
  event: boolean;
}

export const DEFAULT_PREFS: MusicPrefs = { base: null, zone: null, phase: true, event: true };

export interface LayerPick {
  slot: Exclude<MusicLayer, "base">;
  key: string;
  ix: number;
  variant: number;
}

export type Phrase =
  | { kind: "music"; bpm: number; base: { ix: number; variant: number }; cue: DayPhase | null }
  | { kind: "breath"; seconds: number };

export const ZONE_SETTLE_SEC = 4;
export const PHASE_PRIORITY_SEC = 60;
export const EDITOR_LONG_SEC = 600;
export const MAX_EXTRA_LAYERS = 2;

export class MusicConductor {
  private ctx: MusicContext;
  private pendingZone: { zone: ZoneKind; since: number } | null = null;
  private phaseChangedAt = Number.NEGATIVE_INFINITY;
  private cuePending: DayPhase | null = null;
  private editorSince: number | null = null;
  private readonly last = new Map<string, number>();
  private readonly picks = new Map<string, LayerPick>();
  private runLeft: number;
  private prefs: MusicPrefs = DEFAULT_PREFS;
  private readonly r: Rand;

  constructor(seed: number, initial: MusicContext, now = 0) {
    this.r = seeded(seed ^ 0x3a5c);
    this.ctx = { ...initial };
    if (initial.editor) this.editorSince = now;
    this.runLeft = 3 + this.r.int(3);
  }

  get context(): Readonly<MusicContext> {
    return this.ctx;
  }

  setPrefs(p: MusicPrefs): void {
    this.prefs = p;
  }

  setContext(c: Partial<MusicContext>, now: number): void {
    if (c.zone !== undefined) {
      if (c.zone === this.ctx.zone) this.pendingZone = null;
      else if (this.pendingZone?.zone !== c.zone) this.pendingZone = { zone: c.zone, since: now };
    }
    if (c.phase !== undefined && c.phase !== this.ctx.phase) {
      this.ctx = { ...this.ctx, phase: c.phase };
      this.phaseChangedAt = now;
      this.cuePending = c.phase === "sunset" || c.phase === "night" ? c.phase : null;
    }
    if (c.activity !== undefined) this.ctx = { ...this.ctx, activity: c.activity };
    if (c.editor !== undefined && c.editor !== this.ctx.editor) {
      this.ctx = { ...this.ctx, editor: c.editor };
      this.editorSince = c.editor ? now : null;
    }
  }

  /** Bekleyen bölge değişimi 4 sn sabit kaldıysa uygulanır. */
  zoneAt(now: number): ZoneKind {
    if (this.pendingZone && now - this.pendingZone.since >= ZONE_SETTLE_SEC) {
      this.ctx = { ...this.ctx, zone: this.pendingZone.zone };
      this.pendingZone = null;
    }
    return this.ctx.zone;
  }

  private pickIx(key: string, count: number): number {
    let ix = this.r.int(count);
    const prev = this.last.get(key);
    if (count > 1 && ix === prev) ix = (ix + 1 + this.r.int(count - 1)) % count;
    this.last.set(key, ix);
    return ix;
  }

  /** Kalıp sınırında çağrılır: yeni kalıp mı, nefes mi. */
  startPhrase(now: number): Phrase {
    this.picks.clear();
    if (this.runLeft <= 0) {
      this.runLeft = 3 + this.r.int(3);
      const long = this.ctx.editor && this.editorSince !== null && now - this.editorSince > EDITOR_LONG_SEC;
      return { kind: "breath", seconds: long ? this.r.range(40, 80) : this.r.range(20, 40) };
    }
    this.runLeft--;
    const ix = this.prefs.base !== null ? Math.max(0, Math.min(PATTERN_COUNT.base - 1, this.prefs.base)) : this.pickIx("base", PATTERN_COUNT.base);
    const cue = this.cuePending;
    this.cuePending = null;
    return { kind: "music", bpm: bpmFor(this.ctx.phase), base: { ix, variant: this.r.int(3) }, cue };
  }

  /** Ölçü sınırında istenen ek katmanlar (en çok 2), kalıp içinde kararlı seçimle. */
  layersAt(now: number): LayerPick[] {
    if (this.ctx.editor) return [];
    const zone = this.prefs.zone ?? this.zoneAt(now);
    const want: Array<{ slot: LayerPick["slot"]; key: string }> = [];
    if (this.ctx.activity && this.prefs.event) want.push({ slot: "event", key: this.ctx.activity });
    const recent = now - this.phaseChangedAt < PHASE_PRIORITY_SEC;
    if (recent && this.prefs.phase) want.push({ slot: "phase", key: this.ctx.phase });
    want.push({ slot: "zone", key: zone });
    if (!recent && this.prefs.phase) want.push({ slot: "phase", key: this.ctx.phase });
    return want.slice(0, MAX_EXTRA_LAYERS).map(({ slot, key }) => {
      const id = `${slot}:${key}`;
      const hit = this.picks.get(id);
      if (hit) return hit;
      const p: LayerPick = { slot, key, ix: this.pickIx(id, PATTERN_COUNT[slot]), variant: this.r.int(3) };
      this.picks.set(id, p);
      return p;
    });
  }
}
