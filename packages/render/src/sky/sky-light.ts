import type { Vec3 } from "../camera/rig";

/**
 * Game sky lighting (docs/35 §3.4, docs/08 §3.12, K16): `world.skyState` phase + position within the
 * phase + weather -> sun direction/color, hemisphere light, sky and fog color, lantern level. Pure;
 * knows nothing of Babylon. The phase transition (45 s natural, 2 s Sky Dial) is a blend between two
 * looks in `SkyView`.
 */

export type SkyPhase = "sunrise" | "day" | "sunset" | "night";
export type SkyWeather = "clear" | "rain" | "snow" | "fog";
export type SkyRgb = [number, number, number];

export interface SkyLook {
  /** Light direction (from the sun toward the scene), unit vector. */
  sunDir: Vec3;
  sunColor: SkyRgb;
  sunIntensity: number;
  hemiSky: SkyRgb;
  hemiGround: SkyRgb;
  hemiIntensity: number;
  /** Background (horizon-weighted sky). */
  clearColor: SkyRgb;
  fogColor: SkyRgb;
  /** EXP2 density. */
  fogDensity: number;
  /** Lanterns, 0..1 (those below the threshold are off: they light "one by one"). */
  lamps: number;
}

const hex = (h: string): SkyRgb => [parseInt(h.slice(1, 3), 16) / 255, parseInt(h.slice(3, 5), 16) / 255, parseInt(h.slice(5, 7), 16) / 255];

interface PhaseKey {
  elev: number;
  azim: number;
  sun: SkyRgb;
  skyTop: SkyRgb;
  horizon: SkyRgb;
  ground: SkyRgb;
  fog: SkyRgb;
  power: number;
}

/** docs/35 §3.4 table (moon at night). */
export const PHASE_KEYS: Readonly<Record<SkyPhase, PhaseKey>> = {
  sunrise: { elev: 18, azim: 100, sun: hex("#FFD7B0"), skyTop: hex("#BFD9F2"), horizon: hex("#FFE2CF"), ground: hex("#E8D9C8"), fog: hex("#FFE9DA"), power: 0.85 },
  day: { elev: 50, azim: 315, sun: hex("#FFF6E6"), skyTop: hex("#9CCBF5"), horizon: hex("#E3F2FB"), ground: hex("#DCE8D2"), fog: hex("#EAF4FB"), power: 1 },
  sunset: { elev: 14, azim: 250, sun: hex("#FFB78F"), skyTop: hex("#8FA6E0"), horizon: hex("#FFC9A8"), ground: hex("#E3C9BE"), fog: hex("#FFD6C2"), power: 0.8 },
  night: { elev: 38, azim: 320, sun: hex("#BFD0FF"), skyTop: hex("#2E3A6B"), horizon: hex("#5A5C99"), ground: hex("#4B4F73"), fog: hex("#4A4F80"), power: 0.45 },
};

/** The game's daytime default (bootstrap 0.7/0.7) corresponds to intensity 1.0. */
const SUN_I = 0.72;
const HEMI_I: Readonly<Record<SkyPhase, number>> = { sunrise: 0.66, day: 0.7, sunset: 0.62, night: 0.55 };
const CLEAR_FOG = 0.0035;
const WEATHER_FOG: Readonly<Record<SkyWeather, number>> = { clear: 1, rain: 2, snow: 2, fog: 5 };

const lerp = (a: number, b: number, k: number) => a + (b - a) * k;
const mixRgb = (a: SkyRgb, b: SkyRgb, k: number): SkyRgb => [lerp(a[0], b[0], k), lerp(a[1], b[1], k), lerp(a[2], b[2], k)];
const gray = (c: SkyRgb): number => 0.299 * c[0] + 0.587 * c[1] + 0.114 * c[2];
/** Saturation multiplier (weather: x0.85). */
const saturate = (c: SkyRgb, s: number): SkyRgb => {
  const g = gray(c);
  return [g + (c[0] - g) * s, g + (c[1] - g) * s, g + (c[2] - g) * s];
};

/** Position within the phase (0..1023) -> lantern level: off at sunrise, on at sunset. */
export function lampLevel(phase: SkyPhase, t: number): number {
  const k = Math.min(1, Math.max(0, t / 1023));
  if (phase === "night") return 1;
  if (phase === "day") return 0;
  return phase === "sunset" ? k : 1 - k;
}

function dirOf(elevDeg: number, azimDeg: number): Vec3 {
  const e = (elevDeg * Math.PI) / 180;
  const a = (azimDeg * Math.PI) / 180;
  const ce = Math.cos(e);
  return { x: -ce * Math.sin(a), y: -Math.sin(e), z: -ce * Math.cos(a) };
}

/**
 * Phase + position within the phase + weather -> look. The sun drifts slightly across the phase
 * (±10° azimuth); weather sets sun intensity x0.7, saturation x0.85, fog x2 (foggy weather is denser).
 */
export function skyLook(phase: SkyPhase, t: number, weather: SkyWeather = "clear"): SkyLook {
  const p = PHASE_KEYS[phase];
  const k = Math.min(1, Math.max(0, t / 1023));
  const wet = weather !== "clear";
  const sat = wet ? 0.85 : 1;
  const fog = saturate(wet ? mixRgb(p.fog, [0.8, 0.82, 0.86], phase === "night" ? 0.15 : 0.35) : p.fog, sat);
  const density = CLEAR_FOG * WEATHER_FOG[weather];
  const clear = saturate(mixRgb(p.horizon, p.skyTop, 0.3), sat);
  return {
    sunDir: dirOf(p.elev, p.azim + (k - 0.5) * 20),
    sunColor: saturate(p.sun, sat),
    sunIntensity: SUN_I * p.power * (wet ? 0.7 : 1),
    // The hemisphere top color is kept near white so the object palette is not drowned out (darkest-pixel rule at night).
    hemiSky: saturate(mixRgb([1, 1, 1], p.skyTop, phase === "night" ? 0.45 : 0.25), sat),
    hemiGround: saturate(p.ground, sat),
    hemiIntensity: HEMI_I[phase] * (wet ? 0.92 : 1),
    clearColor: wet ? mixRgb(clear, fog, 0.6) : clear,
    fogColor: fog,
    fogDensity: density,
    lamps: Math.min(1, lampLevel(phase, t) + (wet && phase !== "day" ? 0.2 : 0)),
  };
}

const nlerpDir = (a: Vec3, b: Vec3, k: number): Vec3 => {
  const x = lerp(a.x, b.x, k);
  const y = lerp(a.y, b.y, k);
  const z = lerp(a.z, b.z, k);
  const l = Math.hypot(x, y, z) || 1;
  return { x: x / l, y: y / l, z: z / l };
};

/** Linear blend between two looks (k 0..1). */
export function mixLook(a: SkyLook, b: SkyLook, k: number): SkyLook {
  const t = Math.min(1, Math.max(0, k));
  return {
    sunDir: nlerpDir(a.sunDir, b.sunDir, t),
    sunColor: mixRgb(a.sunColor, b.sunColor, t),
    sunIntensity: lerp(a.sunIntensity, b.sunIntensity, t),
    hemiSky: mixRgb(a.hemiSky, b.hemiSky, t),
    hemiGround: mixRgb(a.hemiGround, b.hemiGround, t),
    hemiIntensity: lerp(a.hemiIntensity, b.hemiIntensity, t),
    clearColor: mixRgb(a.clearColor, b.clearColor, t),
    fogColor: mixRgb(a.fogColor, b.fogColor, t),
    fogDensity: lerp(a.fogDensity, b.fogDensity, t),
    lamps: lerp(a.lamps, b.lamps, t),
  };
}

/** Phase transition duration (s): 45 natural, 2 when chosen on the Sky Dial (docs/08 §3.12). */
export const PHASE_BLEND_SEC = 45;
export const DIAL_BLEND_SEC = 2;

/**
 * Weather particle ratio (docs/44 §3.7): reduced effects 20%, reduced motion 50%; with both, the
 * lower one. Foggy weather uses no particles.
 */
export function particleRate(weather: SkyWeather, reducedEffects: boolean, reducedMotion: boolean): number {
  if (weather === "clear" || weather === "fog") return 0;
  let r = 1;
  if (reducedMotion) r = Math.min(r, 0.5);
  if (reducedEffects) r = Math.min(r, 0.2);
  return r;
}

/** Lantern threshold (0..1): the same lantern always lights in the same order (stable hash of its position). */
export function lampThreshold(x: number, z: number): number {
  let h = (Math.imul(Math.round(x * 16) | 0, 0x27d4eb2d) ^ Math.imul(Math.round(z * 16) | 0, 0x165667b1)) >>> 0;
  h = Math.imul(h ^ (h >>> 15), 0x85ebca6b) >>> 0;
  h ^= h >>> 13;
  return 0.05 + ((h >>> 0) % 1000) / 1000 * 0.9;
}
