import { seeded, type Rand } from "../rng";
import { bp, env, lp, noise, tone } from "../synth/dsl";
import type { Layer, Recipe } from "../synth/recipe";

/**
 * Murmur language (docs/34 §3.8): characters "speak" in syllable sequences, not words. Syllables
 * are short synthesized sounds shaped by formant filters; no human recordings, no translation
 * needed. Voice identity derives from `voiceSeed`: the same character always speaks in the same voice.
 */

export const CONSONANTS = ["b", "d", "m", "n", "l", "p", "t", "y"] as const;
export const VOWELS = ["a", "e", "i", "o", "u"] as const;
type Vowel = (typeof VOWELS)[number];

/** 40-syllable bank: 8 consonants x 5 vowels. */
export const SYLLABLES: readonly string[] = CONSONANTS.flatMap((c) => VOWELS.map((v) => c + v));

export const EMOTIONS = ["greet", "question", "joy", "thanks", "surprise", "think", "bye"] as const;
export type Emotion = (typeof EMOTIONS)[number];

export type VoiceKind = "child" | "adult" | "elder" | "player";

export interface VoiceIdentity {
  /** Base pitch (Hz). */
  base: number;
  /** Formant shift (multiplier). */
  formant: number;
  /** Speech rate x0.9-1.2. */
  speed: number;
  /** Breathiness 0..1. */
  breath: number;
}

const KIND_RANGE: Record<VoiceKind, { base: [number, number]; formant: [number, number] }> = {
  child: { base: [270, 340], formant: [1.15, 1.3] },
  adult: { base: [175, 240], formant: [0.95, 1.1] },
  elder: { base: [125, 170], formant: [0.88, 0.98] },
  player: { base: [235, 290], formant: [1.1, 1.2] },
};

export function voiceFromSeed(seed: number, kind: VoiceKind = "adult"): VoiceIdentity {
  const r = seeded(seed ^ 0x5eed);
  const k = KIND_RANGE[kind];
  return { base: r.range(...k.base), formant: r.range(...k.formant), speed: r.range(0.9, 1.2), breath: r.range(0.05, 0.35) };
}

/**
 * Banned sequences: fragments that could be meaningful or inappropriate in shipped languages
 * (shared data; grows as languages are added). Repeating the same syllable back to back is also
 * banned ("baba", "mama"... are real words in many languages).
 */
export const FORBIDDEN_SEQUENCES: readonly string[] = [
  "bok", "sik", "got", "pic", "kak", "amk", "ami", "pip", "meme", "popo", "dede", "nine", "pis", "piss", "titi",
  "tit", "dik", "dick", "pup", "puta", "pute", "mal", "lan", "aptal", "salak", "nig", "neg", "poop", "pee", "dum",
  "dumb", "bitch", "bit", "tat", "tet", "yarak", "yalan", "olum", "olu", "ana", "ata", "dad", "mom", "nana",
];

export function isForbidden(seq: string): boolean {
  return FORBIDDEN_SEQUENCES.some((w) => seq.includes(w));
}

export interface MurmurSyllable {
  syl: string;
  start: number;
  dur: number;
  pitch: number;
  to: number;
  gain: number;
}

/** Sentence melody by emotion: position p 0..1 -> pitch multiplier. */
function contour(e: Emotion, p: number, i: number): number {
  switch (e) {
    case "greet":
      return 1 + 0.25 * Math.sin(Math.PI * p);
    case "question":
      return 1 + 0.4 * p * p * p;
    case "joy":
      return 1.05 + (i % 2 === 0 ? 0 : 0.22) + 0.1 * p;
    case "thanks":
      return 1.12 - 0.22 * p;
    case "surprise":
      return 1.45;
    case "think":
      return 1;
    case "bye":
      return 1.15 - 0.27 * p;
  }
}

/** Syllable count by emotion (docs/34 §3.8: 3-9; surprise one, farewell two syllables). */
export function syllableCount(e: Emotion, wanted: number): number {
  if (e === "surprise") return 1;
  if (e === "bye") return 2;
  return Math.max(3, Math.min(9, Math.round(wanted)));
}

function pickSyllables(r: Rand, n: number): string[] {
  const out: string[] = [];
  const ok = (s: string): boolean => s !== out[out.length - 1] && !isForbidden(out.slice(-2).join("") + s);
  for (let i = 0; i < n; i++) {
    let s = r.pick(SYLLABLES);
    for (let tries = 0; tries < 24 && !ok(s); tries++) s = r.pick(SYLLABLES);
    // If chances run out, the first suitable syllable in the bank, in order (deterministic).
    if (!ok(s)) s = SYLLABLES.find(ok) ?? s;
    out.push(s);
  }
  return out;
}

export function planMurmur(voice: VoiceIdentity, emotion: Emotion, wanted: number, lineSeed: number): MurmurSyllable[] {
  const r = seeded(lineSeed ^ 0x6d75);
  const n = syllableCount(emotion, wanted);
  const syls = pickSyllables(r, n);
  const out: MurmurSyllable[] = [];
  let t = 0;
  syls.forEach((syl, i) => {
    const p = n === 1 ? 1 : i / (n - 1);
    const base = emotion === "think" ? r.range(0.125, 0.14) : r.range(0.09, 0.14);
    const dur = Math.max(0.09, Math.min(0.14, base / voice.speed));
    const pitch = voice.base * contour(emotion, p, i) * (1 + r.signed() * 0.03);
    const slope = emotion === "question" && i === n - 1 ? 0.12 : emotion === "bye" || emotion === "thanks" ? -0.05 : r.signed() * 0.04;
    out.push({ syl, start: t, dur, pitch, to: pitch * (1 + slope), gain: i === 0 ? 1 : 0.85 + r.next() * 0.15 });
    t += dur + r.range(0.015, 0.035) / voice.speed;
  });
  return out;
}

const FORMANTS: Record<Vowel, [number, number]> = {
  a: [800, 1250],
  e: [480, 1900],
  i: [320, 2300],
  o: [520, 900],
  u: [340, 780],
};

function consonantLayers(c: string, s: MurmurSyllable): Layer[] {
  const t = s.start;
  switch (c) {
    case "b":
    case "d":
    case "p":
    case "t": {
      const f = c === "b" ? 900 : c === "d" ? 1800 : c === "p" ? 1200 : 3200;
      const unvoiced = c === "p" || c === "t";
      return [noise("white", t, env(0.003, 0.018, (unvoiced ? 0.2 : 0.12) * s.gain), bp(f, 2))];
    }
    case "m":
    case "n":
      return [tone("sine", s.pitch, t, env(0.006, 0.04, 0.2 * s.gain), { filter: lp(c === "m" ? 500 : 700) })];
    default:
      return [tone("triangle", s.pitch, t, env(0.006, 0.03, 0.12 * s.gain), { filter: bp(c === "l" ? 1200 : 2200, 2) })];
  }
}

function syllableLayers(s: MurmurSyllable, v: VoiceIdentity): Layer[] {
  const c = s.syl[0]!;
  const vowel = s.syl[1] as Vowel;
  const [f1, f2] = FORMANTS[vowel];
  const vs = s.start + 0.02;
  const vd = Math.max(0.05, s.dur - 0.02);
  const vib = { rate: 5.5, cents: 16 };
  const layers: Layer[] = [
    ...consonantLayers(c, s),
    tone("sawtooth", s.pitch, vs, env(0.015, vd * 0.6, 0.26 * s.gain, vd * 0.4), { to: s.to, glide: vd, filter: bp(f1 * v.formant, 4), vibrato: vib }),
    tone("sawtooth", s.pitch, vs, env(0.015, vd * 0.6, 0.15 * s.gain, vd * 0.4), { to: s.to, glide: vd, filter: bp(f2 * v.formant, 6), vibrato: vib }),
  ];
  if (v.breath > 0.15) layers.push(noise("pink", vs, env(0.02, vd, v.breath * 0.12 * s.gain), bp(f2 * v.formant, 2)));
  return layers;
}

export function murmurRecipe(plan: readonly MurmurSyllable[], voice: VoiceIdentity): Recipe {
  return { layers: plan.flatMap((s) => syllableLayers(s, voice)), gain: 1 };
}
