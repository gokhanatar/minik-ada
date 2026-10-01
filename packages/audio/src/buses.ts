/**
 * 7 veri yolu + ana ses (docs/34 §3.2). Saf hesap: kaydırıcı eğrisi, kısma, ayar eşlemesi.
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

/** Min cihazda veri yolu başına eşzamanlı ses sınırı (docs/34 §3.2). */
export const BUS_VOICE_LIMIT: Readonly<Record<BusId, number>> = {
  music: 12,
  ambience: 5,
  ui: 3,
  build: 4,
  character: 3,
  environment: 3,
  event: 2,
};

/** Efekt veri yolları 9 kHz üstü kısılmış ortak süzgeçten geçer (docs/34 §3.10 tiz sınırı). */
export const SFX_BUSES: ReadonlySet<BusId> = new Set(["ui", "build", "character", "environment", "event"]);

export interface VolumeSettings {
  master: number;
  levels: Record<BusId, number>;
  mono: boolean;
}

export const DEFAULT_VOLUME: VolumeSettings = { master: 100, levels: { ...DEFAULT_LEVELS }, mono: false };

const clamp01 = (v: number): number => (v < 0 ? 0 : v > 1 ? 1 : v);

/** Algısal kaydırıcı eğrisi: kazanç = (değer/100)^2. */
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

/** Veri yolunun son kazancı: ana * yol * kısma. */
export function busGain(v: VolumeSettings, bus: BusId, duckDb = 0): number {
  return levelToGain(v.master) * levelToGain(v.levels[bus]) * dbToGain(Math.min(0, duckDb));
}

/** Kayıttaki `player.settings.volume` biçimi (docs/47); `master` ve `mono` henüz şemada yok. */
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

/** Kısma türleri (docs/34 §3.2 tablo). */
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
 * Etkin kısmaların birleşimi: aynı yolda birden çok kısma varsa en derini geçerlidir
 * (toplanmaz; müzik aniden yok olmasın).
 */
export function duckDbFor(bus: BusId, active: Iterable<DuckKind>): number {
  let db = 0;
  for (const k of active) {
    const s = DUCKS[k];
    if (s.buses.includes(bus) && s.db < db) db = s.db;
  }
  return db;
}
