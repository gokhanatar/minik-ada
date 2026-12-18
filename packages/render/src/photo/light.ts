import type { Vec3 } from "../camera/rig";

/**
 * Photo mode lighting (docs/31 §3.3, K16): time of day and weather are chosen freely and never
 * written to game state. Time of day 0..1439 (1,440 steps); sun direction and colors are interpolated
 * between keyframes. Pure; knows nothing of Babylon (the app copies the result to the lights).
 */

export type LightPhase = "sunrise" | "day" | "sunset" | "night";
export type PhotoWeather = "clear" | "partly" | "fog" | "rain" | "snow";

export const DAY_POS_MAX = 1439;
/** Time-of-day positions of the four big buttons. */
export const PHASE_DAY_POS: Readonly<Record<LightPhase, number>> = { sunrise: 390, day: 720, sunset: 1110, night: 1380 };

type RGB = [number, number, number];

interface Key {
  m: number;
  /** Sun (moon at night) elevation angle, degrees. */
  elev: number;
  sun: RGB;
  sunI: number;
  hemiI: number;
  sky: RGB;
  ground: RGB;
  clear: RGB;
}

const hex = (h: string): RGB => [parseInt(h.slice(1, 3), 16) / 255, parseInt(h.slice(3, 5), 16) / 255, parseInt(h.slice(5, 7), 16) / 255];

// Keys close to the palette tones (docs/35); midday matches the game's default lighting.
const KEYS: readonly Key[] = [
  { m: 0, elev: 40, sun: hex("#8FA6D9"), sunI: 0.25, hemiI: 0.35, sky: hex("#6F7FB8"), ground: hex("#2E2C45"), clear: hex("#27304F") },
  { m: 330, elev: 4, sun: hex("#F2A877"), sunI: 0.35, hemiI: 0.45, sky: hex("#E9B9B0"), ground: hex("#5A4E66"), clear: hex("#E7B7A8") },
  { m: 420, elev: 20, sun: hex("#FFD3A1"), sunI: 0.6, hemiI: 0.6, sky: hex("#F6D9C4"), ground: hex("#8C7F86"), clear: hex("#F4D8C6") },
  { m: 720, elev: 62, sun: hex("#FFFFFF"), sunI: 0.7, hemiI: 0.7, sky: hex("#FFFFFF"), ground: hex("#998FA8"), clear: hex("#D3E6FB") },
  { m: 1020, elev: 22, sun: hex("#FFE2B8"), sunI: 0.65, hemiI: 0.62, sky: hex("#FBE6D0"), ground: hex("#93838A"), clear: hex("#F6DCC3") },
  { m: 1110, elev: 5, sun: hex("#F59A6B"), sunI: 0.45, hemiI: 0.5, sky: hex("#F0A99A"), ground: hex("#5E4A62"), clear: hex("#F2A88E") },
  { m: 1230, elev: 30, sun: hex("#9AAEE0"), sunI: 0.28, hemiI: 0.38, sky: hex("#7383BD"), ground: hex("#302E48"), clear: hex("#2D3658") },
  { m: 1440, elev: 40, sun: hex("#8FA6D9"), sunI: 0.25, hemiI: 0.35, sky: hex("#6F7FB8"), ground: hex("#2E2C45"), clear: hex("#27304F") },
];

export interface PhotoLight {
  /** Light direction (from the sun toward the scene), unit vector. */
  sunDir: Vec3;
  sunColor: RGB;
  sunIntensity: number;
  hemiIntensity: number;
  hemiSky: RGB;
  hemiGround: RGB;
  clearColor: RGB;
  /** 0 = no fog. */
  fogDensity: number;
  fogColor: RGB;
  /** Whether the lanterns are lit (automatic: at night and at the end of sunset). */
  lampsOn: boolean;
}

export function phaseOfDayPos(m: number): LightPhase {
  const x = ((Math.round(m) % 1440) + 1440) % 1440;
  if (x >= 330 && x < 480) return "sunrise";
  if (x >= 480 && x < 1050) return "day";
  if (x >= 1050 && x < 1200) return "sunset";
  return "night";
}

const lerp = (a: number, b: number, k: number) => a + (b - a) * k;
const lerp3 = (a: RGB, b: RGB, k: number): RGB => [lerp(a[0], b[0], k), lerp(a[1], b[1], k), lerp(a[2], b[2], k)];

/**
 * Lighting: `dayPos` time of day, `sunYaw` the sun's compass angle (0..359, 15° steps; for turning the
 * shadows to suit the framing). The weather preset changes intensities and fog.
 */
export function photoLight(dayPos: number, sunYaw: number, weather: PhotoWeather = "clear", lamps: "auto" | "on" | "off" = "auto"): PhotoLight {
  const m = Math.min(DAY_POS_MAX, Math.max(0, Math.round(dayPos)));
  let i = 0;
  while (i < KEYS.length - 2 && KEYS[i + 1]!.m <= m) i++;
  const a = KEYS[i]!;
  const b = KEYS[i + 1]!;
  const k = (m - a.m) / Math.max(1, b.m - a.m);
  const elev = lerp(a.elev, b.elev, k) * (Math.PI / 180);
  const yaw = ((((Math.round(sunYaw / 15) * 15) % 360) + 360) % 360) * (Math.PI / 180);
  const ce = Math.cos(elev);
  const sunDir: Vec3 = { x: -ce * Math.sin(yaw), y: -Math.sin(elev), z: -ce * Math.cos(yaw) };
  let sunI = lerp(a.sunI, b.sunI, k);
  let hemiI = lerp(a.hemiI, b.hemiI, k);
  let fog = 0;
  const clear = lerp3(a.clear, b.clear, k);
  let fogColor = clear;
  switch (weather) {
    case "partly":
      sunI *= 0.8;
      break;
    case "fog":
      sunI *= 0.5;
      hemiI *= 1.1;
      fog = 0.02;
      fogColor = lerp3(clear, [0.92, 0.92, 0.94], 0.6);
      break;
    case "rain":
      sunI *= 0.45;
      hemiI *= 0.9;
      fog = 0.008;
      fogColor = lerp3(clear, [0.6, 0.64, 0.7], 0.6);
      break;
    case "snow":
      sunI *= 0.7;
      hemiI *= 1.15;
      fog = 0.006;
      fogColor = lerp3(clear, [0.95, 0.96, 0.98], 0.6);
      break;
    default:
      break;
  }
  const phase = phaseOfDayPos(m);
  return {
    sunDir,
    sunColor: lerp3(a.sun, b.sun, k),
    sunIntensity: sunI,
    hemiIntensity: hemiI,
    hemiSky: lerp3(a.sky, b.sky, k),
    hemiGround: lerp3(a.ground, b.ground, k),
    clearColor: fog > 0 ? fogColor : clear,
    fogDensity: fog,
    fogColor,
    lampsOn: lamps === "on" || (lamps === "auto" && (phase === "night" || m >= 1140)),
  };
}
