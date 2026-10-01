import { hashParts, seeded, type Rand } from "../rng";
import type { InstrumentId } from "../synth/instruments";
import { isPentatonic, pentaMidi } from "../theory";

/**
 * Üretken müzik kalıpları (docs/34 §3.3). Kalıplar elle yazılmış dosya değil, tohumdan
 * deterministik üretilen nota verisidir: 4/4, 8 ölçü, yalnız Do majör pentatonik sesler.
 * Biçim docs/34 §4 ile aynıdır: nota = [başlangıç vuruşu, perde, süre (vuruş), hız].
 */

export type MusicLayer = "base" | "zone" | "phase" | "event";
export const ZONES = ["island", "home", "nature", "knowledge", "art", "movement", "community", "shore"] as const;
export type ZoneKind = (typeof ZONES)[number];
export const PHASES = ["sunrise", "day", "sunset", "night"] as const;
export type DayPhase = (typeof PHASES)[number];
export const ACTIVITIES = ["sport", "reading", "craft", "music", "garden"] as const;
export type ActivityKind = (typeof ACTIVITIES)[number];

export interface Note {
  beat: number;
  midi: number;
  dur: number;
  vel: number;
}

export interface Track {
  instrument: InstrumentId;
  notes: Note[];
}

export interface Pattern {
  id: string;
  layer: MusicLayer;
  bars: number;
  tracks: Track[];
}

export const BARS = 8;
export const BEATS = BARS * 4;
/** Kalıp sayıları (docs/34 §8): temel 6, bölge türü başına 3, evre başına 3, etkinlik türü başına 2. */
export const PATTERN_COUNT: Readonly<Record<MusicLayer, number>> = { base: 6, zone: 3, phase: 3, event: 2 };
/** Kalıp başına iz başına azami nota (yoğunluk sınırı: 8'lik nota ızgarası). */
export const MAX_NOTES_PER_TRACK = 64;

export function bpmFor(phase: DayPhase): number {
  return phase === "night" ? 72 : 84;
}

// Pentatonik akorlar: [bas, ses dizilişi]. Fa ve Si hiç yok.
const CHORDS = {
  I: { bass: 36, voicing: [60, 64, 67] },
  vi: { bass: 45, voicing: [57, 60, 64] },
  ii: { bass: 38, voicing: [62, 67, 69] },
  V: { bass: 43, voicing: [62, 64, 67] },
  iii: { bass: 40, voicing: [60, 64, 67] },
} as const;
type ChordName = keyof typeof CHORDS;

const PROGRESSIONS: ReadonlyArray<readonly ChordName[]> = [
  ["I", "vi", "ii", "V"],
  ["I", "V", "vi", "I"],
  ["vi", "I", "V", "ii"],
  ["I", "ii", "vi", "V"],
  ["vi", "V", "I", "I"],
  ["I", "iii", "vi", "V"],
];

const n = (beat: number, midi: number, dur: number, vel: number): Note => ({ beat, midi, dur, vel });

function melodyWalk(r: Rand, from: number, count: number, lo: number, hi: number): number[] {
  let s = from;
  const out: number[] = [];
  for (let i = 0; i < count; i++) {
    s += r.pick([-2, -1, -1, 1, 1, 2, 0]);
    s = Math.max(lo, Math.min(hi, s));
    out.push(s);
  }
  return out;
}

function composeBase(ix: number): Track[] {
  const r = seeded(hashParts("base", ix));
  const prog = PROGRESSIONS[ix % PROGRESSIONS.length]!;
  const piano: Note[] = [];
  const bass: Note[] = [];
  prog.forEach((name, ci) => {
    const c = CHORDS[name];
    const t0 = ci * 8;
    // Yumuşak arpejli akor + seyrek ezgi.
    c.voicing.forEach((m, k) => piano.push(n(t0 + k * 0.5, m, 4, 0.32 - k * 0.03)));
    const mel = melodyWalk(r, 7 + r.int(3), 1 + r.int(3), 5, 11);
    const beats = [2, 3, 4.5, 5, 6].filter(() => r.next() < 0.6).slice(0, mel.length);
    beats.forEach((b, k) => piano.push(n(t0 + b, pentaMidi(mel[k]!, 60), 1.5, 0.42 + r.next() * 0.12)));
    bass.push(n(t0, c.bass, 4, 0.5));
    const fifth = isPentatonic(c.bass + 7) ? c.bass + 7 : c.bass + 12;
    bass.push(n(t0 + 4, r.next() < 0.5 ? c.bass : fifth, 4, 0.42));
  });
  return [
    { instrument: "felt_piano", notes: piano },
    { instrument: "soft_bass", notes: bass },
  ];
}

const ZONE_INSTR: Record<ZoneKind, InstrumentId[]> = {
  island: ["kalimba"],
  home: ["ukulele"],
  nature: ["kalimba", "glocken"],
  knowledge: ["glocken"],
  art: ["pizzicato"],
  movement: ["wood_perc", "shaker"],
  community: ["marimba", "ukulele"],
  shore: ["wind_chime"],
};

function figure(r: Rand, inst: InstrumentId, density: number, lo: number, hi: number, base: number, dur: number, vel: number): Note[] {
  const out: Note[] = [];
  let s = lo + r.int(hi - lo + 1);
  for (let bar = 0; bar < BARS; bar++) {
    for (let c = 0; c < 8; c++) {
      if (r.next() >= density) continue;
      s = Math.max(lo, Math.min(hi, s + r.pick([-2, -1, 1, 2, 0])));
      const midi = inst === "shaker" ? 84 : inst === "wood_perc" ? pentaMidi(r.pick([5, 7, 9]), 60) : pentaMidi(s, base);
      out.push(n(bar * 4 + c * 0.5, midi, dur, vel * (c % 2 === 0 ? 1 : 0.8)));
    }
  }
  return out;
}

function composeZone(zone: ZoneKind, ix: number): Track[] {
  const r = seeded(hashParts("zone", zone, ix));
  return ZONE_INSTR[zone].map((inst) => {
    switch (inst) {
      case "ukulele":
        return { instrument: inst, notes: figure(r, inst, 0.3, 0, 7, 60, 1, 0.4) };
      case "kalimba":
        return { instrument: inst, notes: figure(r, inst, zone === "nature" ? 0.22 : 0.18, 3, 10, 60, 1, 0.45) };
      case "glocken":
        return { instrument: inst, notes: figure(r, inst, zone === "knowledge" ? 0.1 : 0.05, 5, 12, 72, 1, 0.35) };
      case "pizzicato":
        return { instrument: inst, notes: figure(r, inst, 0.28, 2, 9, 60, 0.5, 0.45) };
      case "wood_perc":
        return { instrument: inst, notes: figure(r, inst, 0.3, 0, 4, 60, 0.25, 0.35) };
      case "shaker":
        return { instrument: inst, notes: figure(r, inst, 0.45, 0, 1, 60, 0.25, 0.3) };
      case "marimba":
        return { instrument: inst, notes: figure(r, inst, 0.2, 3, 9, 60, 0.5, 0.4) };
      case "wind_chime":
        return { instrument: inst, notes: figure(r, inst, 0.06, 7, 13, 72, 2, 0.3) };
      default:
        return { instrument: inst, notes: [] };
    }
  });
}

const PHASE_INSTR: Record<DayPhase, InstrumentId> = { sunrise: "wind_chime", day: "marimba", sunset: "pizzicato", night: "glocken" };

function composePhase(phase: DayPhase, ix: number): Track[] {
  const r = seeded(hashParts("phase", phase, ix));
  const inst = PHASE_INSTR[phase];
  if (phase === "day") {
    // Gündüz: 4 notalık marimba hücresi, ölçüden ölçüye küçük değişimle.
    const cell = melodyWalk(r, 5, 4, 3, 9);
    const notes: Note[] = [];
    for (let bar = 0; bar < BARS; bar++) {
      cell.forEach((s, k) => {
        if (bar % 2 === 1 && k === 3 && r.next() < 0.5) return;
        notes.push(n(bar * 4 + k * 0.5 + 2, pentaMidi(s + (bar === BARS - 1 && k === 3 ? 1 : 0), 60), 0.5, 0.3));
      });
    }
    return [{ instrument: inst, notes }];
  }
  if (phase === "sunset") {
    const notes: Note[] = [];
    for (let bar = 0; bar < BARS; bar += 2) {
      const top = 9 + r.int(3);
      for (let k = 0; k < 4; k++) notes.push(n(bar * 4 + 1 + k, pentaMidi(top - k, 60), 0.5, 0.35));
    }
    return [{ instrument: inst, notes }];
  }
  return [{ instrument: inst, notes: figure(r, inst, phase === "night" ? 0.05 : 0.08, 5, 12, 72, 2, 0.3) }];
}

const EVENT_INSTR: Record<ActivityKind, InstrumentId[]> = {
  sport: ["wood_perc", "shaker"],
  reading: ["glocken"],
  craft: ["wood_perc", "marimba"],
  music: ["ukulele", "kalimba"],
  garden: ["kalimba", "shaker"],
};

function composeEvent(kind: ActivityKind, ix: number): Track[] {
  const r = seeded(hashParts("event", kind, ix));
  return EVENT_INSTR[kind].map((inst) => {
    const dense = kind === "sport" ? 0.5 : 0.3;
    if (inst === "shaker") return { instrument: inst, notes: figure(r, inst, dense, 0, 1, 60, 0.25, 0.3) };
    if (inst === "wood_perc") return { instrument: inst, notes: figure(r, inst, dense * 0.8, 0, 4, 60, 0.25, 0.35) };
    if (inst === "glocken") return { instrument: inst, notes: figure(r, inst, 0.1, 5, 12, 72, 1, 0.3) };
    return { instrument: inst, notes: figure(r, inst, 0.2, 3, 10, 60, 0.5, 0.4) };
  });
}

const cache = new Map<string, Pattern>();

/** Katman + anahtar (bölge türü / evre / etkinlik türü) + kalıp sırası -> kalıp. */
export function getPattern(layer: MusicLayer, key: string, ix: number): Pattern {
  const count = PATTERN_COUNT[layer];
  const i = ((ix % count) + count) % count;
  const id = `music.${layer}.${key}_${String(i + 1).padStart(2, "0")}`;
  const hit = cache.get(id);
  if (hit) return hit;
  let tracks: Track[];
  if (layer === "base") tracks = composeBase(i);
  else if (layer === "zone") tracks = composeZone(key as ZoneKind, i);
  else if (layer === "phase") tracks = composePhase(key as DayPhase, i);
  else tracks = composeEvent(key as ActivityKind, i);
  const p: Pattern = { id, layer, bars: BARS, tracks };
  cache.set(id, p);
  return p;
}

/**
 * Süsleme varyantı (docs/34 §3.3 kural 3): 0 düz, 1 çift sıradaki notaları atla, 2 son notayı
 * oktav yukarı taşı. Saf: yeni nota dizisi döner.
 */
export function applyVariant(notes: readonly Note[], variant: number): Note[] {
  if (variant === 1) return notes.filter((_x, i) => i % 2 === 0 || notes.length < 4);
  if (variant === 2 && notes.length > 0) {
    const last = notes.reduce((a, b) => (b.beat > a.beat ? b : a));
    return notes.map((x) => (x === last && x.midi + 12 <= 96 ? { ...x, midi: x.midi + 12 } : x));
  }
  return [...notes];
}

/** İşaret ezgisi (docs/34 §3.3 kural 6): gün batımı ve gece başlangıcında 4 ölçü, bir kez. */
export function cueMelody(phase: DayPhase): Track | null {
  if (phase === "sunset") return { instrument: "pizzicato", notes: [9, 8, 7, 5, 4].map((s, k) => n(k * 1.5, pentaMidi(s, 60), 1, 0.45)) };
  if (phase === "night") return { instrument: "glocken", notes: [10, 9, 8, 7].map((s, k) => n(k * 3, pentaMidi(s, 60), 2, 0.4)) };
  return null;
}

export function patternIsValid(p: Pattern): boolean {
  return p.tracks.every((t) => t.notes.length <= MAX_NOTES_PER_TRACK && t.notes.every((x) => isPentatonic(x.midi) && x.beat >= 0 && x.beat < p.bars * 4));
}
