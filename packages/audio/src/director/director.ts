import type { DomainEvent, PlacementStatus } from "@minik/core";
import type { DuckKind } from "../buses";
import type { CueId, CueParams } from "../synth/cues";
import { asMaterial, asSize, type SizeClass, type SoundMaterial } from "../synth/materials";
import type { Emotion, VoiceKind } from "../voice/murmur";

/**
 * AudioDirector (docs/34 §3.1): holds no game rules; it maps core events to audio events.
 * Pure logic: playback is delegated to an `AudioSink` (a recording fake sink in tests).
 * Events that originate from replay or import are silent (docs/46 §3.5).
 */

export interface PlayRequest {
  delay?: number;
  pan?: number;
}

export interface AudioSink {
  play(id: CueId, params: CueParams, opts?: PlayRequest): void;
  duck?(kind: DuckKind, hold: number): void;
}

export interface RefInfo {
  material?: unknown;
  sizeClass?: unknown;
  kind?: unknown;
}

export interface DirectorLookup {
  /** Content definition (material, size). */
  ref(ref: string): RefInfo | undefined;
  /** Content ID of an object on the island (move events carry only the uid). */
  refOfUid?(uid: number, island: number): string | undefined;
}

export type HistoryDir = "undo" | "redo" | null;

export const SILENT_ORIGINS: ReadonlySet<string> = new Set(["replay", "import"]);

/** Each of the 10 validator states has its own sound (docs/34 §3.7, docs/19 §3.10). */
export const STATUS_CUE: Readonly<Record<PlacementStatus, CueId>> = {
  VALID: "state.valid",
  WARNING: "state.warning",
  OVERLAPPING: "state.overlapping",
  INTERSECTING: "state.intersecting",
  OCCUPIED: "state.occupied",
  RESERVED: "state.reserved",
  BLOCKED: "state.blocked",
  OUTSIDE_ISLAND: "state.outside_island",
  FLOATING: "state.floating",
  UNSUPPORTED: "state.unsupported",
};

export function isPlacementStatus(x: string): x is PlacementStatus {
  return Object.prototype.hasOwnProperty.call(STATUS_CUE, x);
}

/** Climbing sequence (docs/34 §3.5): steps 1..8 for consecutive placements within 1.5 s. */
export class PlacementLadder {
  private step = 0;
  private last = Number.NEGATIVE_INFINITY;

  constructor(
    readonly window = 1.5,
    readonly max = 8,
  ) {}

  next(now: number): number {
    this.step = now - this.last <= this.window ? Math.min(this.max, this.step + 1) : 1;
    this.last = now;
    return this.step;
  }

  reset(): void {
    this.step = 0;
    this.last = Number.NEGATIVE_INFINITY;
  }
}

/** Each (event, material) pair cycles through 4 variants in order; the same variant never repeats back to back. */
export class VariantCycler {
  private readonly next = new Map<string, number>();

  constructor(readonly count = 4) {}

  take(key: string): number {
    const v = this.next.get(key) ?? 0;
    this.next.set(key, (v + 1) % this.count);
    return v;
  }
}

/**
 * Status sound gate (docs/34 §3.7): plays once when the ghost state changes; the same state
 * does not repeat more often than every 1.2 s; plays again on a confirm attempt.
 */
export class StatusGate {
  private current: PlacementStatus | null = null;
  private readonly lastPlayed = new Map<PlacementStatus, number>();

  constructor(readonly repeatSec = 1.2) {}

  pass(status: PlacementStatus, now: number, confirmAttempt = false): boolean {
    const changed = status !== this.current;
    this.current = status;
    if (!changed && !confirmAttempt) return false;
    const last = this.lastPlayed.get(status);
    if (last !== undefined && now - last < this.repeatSec) return false;
    this.lastPlayed.set(status, now);
    return true;
  }

  reset(): void {
    this.current = null;
  }
}

/** Bulk action burst (docs/34 §3.5): at most 6 sounds, 40 ms apart, plus a closing sound. */
export const BURST_MAX = 6;
export const BURST_GAP = 0.04;

const num = (x: unknown): number | undefined => (typeof x === "number" && Number.isFinite(x) ? x : undefined);
const str = (x: unknown): string | undefined => (typeof x === "string" ? x : undefined);
const rec = (x: unknown): Record<string, unknown> => (x && typeof x === "object" ? (x as Record<string, unknown>) : {});

/** Pickup sound material from the resource ID (res.raw.wood_01 -> wood). */
export function resourceMaterial(id: string): SoundMaterial | "wood_gather" | "stone_gather" {
  if (/\.(wood|plank)_/.test(id)) return "wood_gather";
  if (/\.(stone|brick)_/.test(id)) return "stone_gather";
  if (/\.(metal)_/.test(id)) return "metal";
  if (/\.(glass|crystal)_/.test(id)) return "glass";
  if (/\.(clay)_/.test(id)) return "clay";
  if (/\.(cloth)_/.test(id)) return "fabric";
  if (/\.(fiber)_/.test(id)) return "plant";
  return "toy";
}

export class AudioDirector {
  readonly ladder = new PlacementLadder();
  readonly variants = new VariantCycler();
  readonly gate = new StatusGate();

  constructor(
    private readonly sink: AudioSink,
    private readonly lookup: DirectorLookup,
    private readonly clock: () => number,
  ) {}

  private info(ref: string | undefined): { material: SoundMaterial; size: SizeClass } {
    const d = ref ? this.lookup.ref(ref) : undefined;
    const size: SizeClass = d?.kind === "building" ? "building" : asSize(d?.sizeClass);
    return { material: asMaterial(d?.material), size };
  }

  /** Material-specific build sound: variants cycle in order. */
  private material(id: CueId, ref: string | undefined, extra: CueParams = {}, opts?: PlayRequest): void {
    const { material, size } = this.info(ref);
    this.sink.play(id, { material, size, variant: this.variants.take(`${id}:${material}`), ...extra }, opts);
  }

  /** Events of one action (a single gesture). `history` marks an undo/redo action. */
  handleTx(events: readonly DomainEvent[], origin: string, history: HistoryDir = null): void {
    if (SILENT_ORIGINS.has(origin) || events.length === 0) return;
    if (history) {
      // Undo/redo: a single "whoop" replaces the object and economy sounds (docs/34 §3.5).
      this.sink.play(history === "undo" ? "build.undo" : "build.redo", {});
      this.ladder.reset();
      return;
    }
    const drops: Array<string | undefined> = [];
    let removal = false;
    let levelUp = false;
    let pearls = false;
    const grants: Array<{ id: string; n: number }> = [];
    for (const e of events) {
      const d = rec(e.data);
      switch (e.type) {
        case "island.objectPlaced":
          drops.push(str(d["ref"]));
          break;
        case "island.objectsMoved": {
          const uids = Array.isArray(d["uids"]) ? (d["uids"] as unknown[]) : [];
          const island = num(d["island"]) ?? 0;
          for (const u of uids) drops.push(typeof u === "number" ? this.lookup.refOfUid?.(u, island) : undefined);
          break;
        }
        case "island.objectsRemoved": {
          const mode = str(d["mode"]);
          if (mode === "undo") break;
          removal = true;
          this.sink.play(mode === "trash" ? "build.trash" : "build.store", { variant: this.variants.take(`remove:${mode}`) });
          break;
        }
        case "economy.granted": {
          const id = str(d["id"]);
          const n = num(d["n"]);
          if (id && n) grants.push({ id, n });
          break;
        }
        case "progression.levelUp":
          levelUp = true;
          break;
        case "wallet.pearlsEarned":
          pearls = true;
          break;
        default:
          break;
      }
    }

    if (drops.length === 1) {
      this.material("build.place", drops[0], { ladderStep: this.ladder.next(this.clock()) });
    } else if (drops.length > 1) {
      const n = Math.min(BURST_MAX, drops.length);
      for (let i = 0; i < n; i++) this.material("build.place", drops[i], {}, { delay: i * BURST_GAP });
      this.sink.play("ui.confirm", {}, { delay: n * BURST_GAP + 0.03 });
    }

    // Spending and refunds inside a place/remove action do not play a separate reward sound.
    if (drops.length === 0 && !removal && grants.length > 0) {
      const res = grants.find((g) => g.id.startsWith("res."));
      if (res) {
        const m = resourceMaterial(res.id);
        if (m === "wood_gather") this.sink.play("env.gather_wood", { variant: this.variants.take("gather:wood") });
        else if (m === "stone_gather") this.sink.play("env.gather_stone", { variant: this.variants.take("gather:stone") });
        else this.sink.play("env.gather", { material: m, variant: this.variants.take(`gather:${m}`) });
      }
      const cur = grants.filter((g) => g.id.startsWith("cur."));
      if (cur.length > 0) this.sink.play("ui.reward", { amount: cur.reduce((a, g) => a + g.n, 0) }, { delay: res ? 0.12 : 0 });
    }

    if (levelUp) {
      this.sink.duck?.("celebration", 2.6);
      this.sink.play("event.level_up", {});
      this.sink.play("event.confetti", {}, { delay: 0.6 });
    }
    if (pearls) this.sink.play("event.pearl", {});
  }

  /** Ghost state (placement mode calls this on every validation; the gate decides when to play). */
  ghostStatus(status: PlacementStatus, confirmAttempt = false): boolean {
    if (!this.gate.pass(status, this.clock(), confirmAttempt)) return false;
    this.sink.play(STATUS_CUE[status], {});
    return true;
  }

  /** Rejected command: the sound of that state if the code is a status code, otherwise a soft "nope". */
  rejected(code: string): void {
    if (isPlacementStatus(code)) this.ghostStatus(code, true);
    else this.sink.play("ui.denied", {});
  }

  pickup(ref: string): void {
    this.material("build.pickup", ref);
  }

  snap(ref: string): void {
    this.material("build.snap", ref);
  }

  /** Audio event without a material (UI, rotate, celebration...). */
  cue(id: CueId, params: CueParams = {}, opts?: PlayRequest): void {
    this.sink.play(id, params, opts);
  }

  murmur(voiceSeed: number, emotion: Emotion, syllables: number, lineSeed: number, kind: VoiceKind = "adult"): void {
    this.sink.duck?.("murmur", 0.4 + syllables * 0.15);
    this.sink.play("char.murmur", { voiceSeed, emotion, syllables, lineSeed, voiceKind: kind });
  }
}
