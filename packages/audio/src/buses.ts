/**
 * 7 buses + master volume (docs/34 §3.2). Pure math: slider curve, ducking, settings mapping.
 */

export const BUSES = ["music", "ambience", "ui", "build", "character", "environment", "event"] as const;
export type BusId = (typeof BUSES)[number];

export const DEFAULT_LEVELS: Readonly<Record<BusId, number>> = {
  music: 70,
  ambience: 60,
  ui: 80,
  build: 90,
  character: 80,
  environment: 75,
  event: 90,
};

/** Per-bus concurrent voice limit on the minimum-spec device (docs/34 §3.2). */
export const BUS_VOICE_LIMIT: Readonly<Record<BusId, number>> = {
  music: 12,
  ambience: 5,
  ui: 3,
  build: 4,
  character: 3,
  environment: 3,
  event: 2,
};

/** Effect buses go through a shared filter that cuts above 9 kHz (docs/34 §3.10 treble limit). */
export const SFX_BUSES: ReadonlySet<BusId> = new Set(["ui", "build", "character", "environment", "event"]);

export interface VolumeSettings {
  master: number;
  levels: Record<BusId, number>;
  mono: boolean;
}

export const DEFAULT_VOLUME: VolumeSettings = { master: 100, levels: { ...DEFAULT_LEVELS }, mono: false };

const clamp01 = (v: number): number => (v < 0 ? 0 : v > 1 ? 1 : v);

/** Perceptual slider curve: gain = (value/100)^2. */
export function levelToGain(level: number): number {
  if (!Number.isFinite(level)) return 0;
  const x = clamp01(level / 100);
  return x * x;
}

export function dbToGain(db: number): number {
  return Math.pow(10, db / 20);
}

export function gainToDb(g: number): number {
  return g <= 0 ? -Infinity : 20 * Math.log10(g);
}

/** Final bus gain: master * bus * duck. */
export function busGain(v: VolumeSettings, bus: BusId, duckDb = 0): number {
  return levelToGain(v.master) * levelToGain(v.levels[bus]) * dbToGain(Math.min(0, duckDb));
}

/** The `player.settings.volume` shape in the save (docs/47); `master` and `mono` are not in the schema yet. */
export interface SaveVolume {
  music: number;
  ambient: number;
  ui: number;
  build: number;
  character: number;
  env: number;
  event: number;
  master?: unknown;
  mono?: unknown;
}

export function fromSaveVolume(vol: SaveVolume): VolumeSettings {
  const n = (x: unknown, d: number): number => (typeof x === "number" && Number.isFinite(x) ? Math.max(0, Math.min(100, x)) : d);
  return {
    master: n(vol.master, 100),
    mono: vol.mono === true,
    levels: {
      music: n(vol.music, DEFAULT_LEVELS.music),
      ambience: n(vol.ambient, DEFAULT_LEVELS.ambience),
      ui: n(vol.ui, DEFAULT_LEVELS.ui),
      build: n(vol.build, DEFAULT_LEVELS.build),
      character: n(vol.character, DEFAULT_LEVELS.character),
      environment: n(vol.env, DEFAULT_LEVELS.environment),
      event: n(vol.event, DEFAULT_LEVELS.event),
    },
  };
}

export function sameVolume(a: VolumeSettings, b: VolumeSettings): boolean {
  if (a.master !== b.master || a.mono !== b.mono) return false;
  for (const k of BUSES) if (a.levels[k] !== b.levels[k]) return false;
  return true;
}

/** Duck kinds (docs/34 §3.2 table). */
export type DuckKind = "voiceGuide" | "murmur" | "celebration" | "editor";

export interface DuckSpec {
  buses: readonly BusId[];
  db: number;
  attack: number;
  release: number;
}

export const DUCKS: Readonly<Record<DuckKind, DuckSpec>> = {
  voiceGuide: { buses: ["music", "ambience"], db: -9, attack: 0.08, release: 0.4 },
  murmur: { buses: ["music"], db: -4, attack: 0.08, release: 0.3 },
  celebration: { buses: ["music"], db: -6, attack: 0.05, release: 0.6 },
  editor: { buses: ["music"], db: -5, attack: 0.5, release: 0.5 },
};

/**
 * Combines the active ducks: when several ducks hit the same bus, the deepest one wins
 * (they do not stack, so the music never drops out abruptly).
 */
export function duckDbFor(bus: BusId, active: Iterable<DuckKind>): number {
  let db = 0;
  for (const k of active) {
    const s = DUCKS[k];
    if (s.buses.includes(bus) && s.db < db) db = s.db;
  }
  return db;
}
