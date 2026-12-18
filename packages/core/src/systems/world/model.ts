import type { SaveRoot } from "@minik/schema";
import type { ContentLookup } from "../../ports";
import { hash32 } from "../../shared/rng";

/**
 * World time (docs/08 §3.12, K16): the 40-minute cycle advances only during play time (game clock, ms);
 * it is not tied to wall-clock time. Weather is picked deterministically from each game day's (seed, day count) pair.
 * The season comes from the device date; date parts are passed in (core does not use `Date`, docs/28 §3.3).
 *
 * Phase names are the ones in the condition language (`day_phase`: sunrise/day/sunset/night, docs/47 §3.4);
 * docs/08 and docs/35 call the same phases dawn/dusk, and the light keys use those names.
 */

export type Phase = "sunrise" | "day" | "sunset" | "night";
export type Weather = "clear" | "rain" | "snow" | "fog";
export type Season = "spring" | "summer" | "autumn" | "winter";

export const PHASES: readonly Phase[] = ["sunrise", "day", "sunset", "night"];
/** Preset order: the Observatory `weather.presets` capacity unlocks this many from the start (snow last). */
export const WEATHERS: readonly Weather[] = ["clear", "rain", "fog", "snow"];
export const SEASONS: readonly Season[] = ["spring", "summer", "autumn", "winter"];

const MIN = 60_000;
export const CYCLE_MS = 40 * MIN;
/** Phase starts (min): sunrise 5, day 18, sunset 5, night 12 (docs/08 §3.12). */
const PHASE_START_MS = [0, 5 * MIN, 23 * MIN, 28 * MIN, CYCLE_MS] as const;
/** docs/35 §4.2 `lut` keys. */
const LIGHT_KEYS: Record<Phase, string> = { sunrise: "lut.dawn_01", day: "lut.day_01", sunset: "lut.dusk_01", night: "lut.night_01" };
/** Natural weather weights; snow only with the winter look (docs/08 §3.12). */
const WEATHER_WEIGHT: Record<Weather, number> = { clear: 12, rain: 4, fog: 2, snow: 4 };
const WEATHER_SALT = 0x5ea7_4e12;
/** Light position in the phase picked with the Sky Dial: the middle of the phase (the transition takes 2 s in render, docs/35 §3.4). */
const OVERRIDE_T = 512;

export interface ClockPos {
  /** Game day ordinal (from 0). */
  day: number;
  /** Position within the day, 0..CYCLE_MS-1. */
  cycleMs: number;
}

interface WorldBranch {
  anchorMs?: number;
}

/**
 * Clock position: `meta.clock` is the snapshot at the last sync (`world.anchorMs`); the game time elapsed
 * since then is added on top. If no sync has ever happened the anchor is 0 and the position is the game clock itself.
 */
export function clockAt(root: SaveRoot, gameMs: number): ClockPos {
  const anchor = (root.world as WorldBranch).anchorMs ?? 0;
  const c = root.meta.clock;
  const total = c.dayCount * CYCLE_MS + c.cycleMs + Math.max(0, gameMs - anchor);
  return { day: Math.floor(total / CYCLE_MS), cycleMs: total % CYCLE_MS };
}

export function phaseAtMs(cycleMs: number): Phase {
  for (let i = 0; i < PHASES.length; i++) if (cycleMs < PHASE_START_MS[i + 1]!) return PHASES[i]!;
  return "night";
}

const isPhase = (s: string | undefined): s is Phase => !!s && (PHASES as readonly string[]).includes(s);
const isWeather = (s: string | undefined): s is Weather => !!s && (WEATHERS as readonly string[]).includes(s);

/** Natural weather: (seed, day) -> weighted pick. No snow unless `look` is winter. */
export function naturalWeather(seed: number, day: number, look: Season | null = null): Weather {
  const pool = WEATHERS.filter((w) => w !== "snow" || look === "winter");
  const sum = pool.reduce((a, w) => a + WEATHER_WEIGHT[w], 0);
  let x = hash32((seed ^ WEATHER_SALT) >>> 0, day) % sum;
  for (const w of pool) {
    if (x < WEATHER_WEIGHT[w]) return w;
    x -= WEATHER_WEIGHT[w];
  }
  return "clear";
}

/** Time-of-day phase (a Sky Dial selection overrides the natural flow). */
export function dayPhase(root: SaveRoot, gameMs: number): Phase {
  const o = root.meta.clock.phaseOverride;
  return isPhase(o) ? o : phaseAtMs(clockAt(root, gameMs).cycleMs);
}

export interface SkyState {
  phase: Phase;
  weather: Weather;
  /** Phase light/LUT key (docs/35 §4.2). */
  lightKey: string;
  /** Position within the phase, 0..1023 (for light direction and LUT blending). */
  t: number;
  day: number;
  cycleMs: number;
  phaseOverride: boolean;
  weatherOverride: boolean;
}

export function skyState(root: SaveRoot, gameMs: number, look: Season | null = null): SkyState {
  const pos = clockAt(root, gameMs);
  const po = root.meta.clock.phaseOverride;
  const wo = root.meta.clock.weatherOverride;
  const natural = phaseAtMs(pos.cycleMs);
  const phase = isPhase(po) ? po : natural;
  let t = OVERRIDE_T;
  if (!isPhase(po)) {
    const i = PHASES.indexOf(phase);
    const start = PHASE_START_MS[i]!;
    const len = PHASE_START_MS[i + 1]! - start;
    t = Math.min(1023, Math.floor(((pos.cycleMs - start) * 1024) / len));
  }
  const weather = isWeather(wo) ? wo : naturalWeather(root.meta.rng.seed, pos.day, look);
  return { phase, weather, lightKey: LIGHT_KEYS[phase], t, day: pos.day, cycleMs: pos.cycleMs, phaseOverride: isPhase(po), weatherOverride: isWeather(wo) };
}

export interface DateParts {
  year: number;
  /** 1..12 */
  month: number;
  /** 1..31 */
  day: number;
  /** Hemisphere known to the platform (region setting); used in `auto` mode, otherwise north. */
  hemisphere?: "north" | "south";
}

export interface SeasonInfo {
  /** Calendar season (condition language `season`). */
  season: Season;
  /** Island season look; off in `fixed` mode (docs/28 §3.3 "Mevsim görünümü: Kapalı" ("Season look: Off")). */
  look: Season | null;
  hemisphere: "north" | "south";
}

/** Meteorological season: in the north March-May is spring ... December-February winter; in the south shifted by half a year. */
export function season(root: SaveRoot, date: DateParts): SeasonInfo {
  const mode = root.player.settings.seasonMode;
  const hemisphere = mode === "south" ? "south" : mode === "north" ? "north" : (date.hemisphere ?? "north");
  const m = (((Math.trunc(date.month) - 1) % 12) + 12) % 12;
  const northIx = Math.floor(((m + 10) % 12) / 3); // Mar=0 ilkbahar, Haz=1, Eyl=2, Ara=3
  const ix = hemisphere === "south" ? (northIx + 2) % 4 : northIx;
  const s = SEASONS[ix]!;
  return { season: s, look: mode === "fixed" ? null : s, hemisphere };
}

interface LevelLike {
  unlocks?: { kind: string; key?: string }[];
  capacity?: Record<string, number>;
}

/**
 * What built buildings unlock (loose read without depending on the building system). A key prefixed with one
 * of the building's specializations (`uzmanlık.eylem`, specialization.action) counts only if the building has that specialization (Observatory L4, docs/11).
 */
function builtLevels(root: SaveRoot, content: ContentLookup): LevelLike[] {
  const out: LevelLike[] = [];
  for (const b of root.buildings) {
    const id = root.idTable[b.defIx];
    const def = id ? content.get<{ levels?: LevelLike[]; specializations?: { key: string }[] }>(id) : undefined;
    const specs = new Set((def?.specializations ?? []).map((s) => s.key));
    for (const lv of def?.levels?.slice(0, b.level) ?? []) {
      const unlocks = lv.unlocks?.filter((u) => {
        const key = u.key ?? "";
        const prefix = key.slice(0, Math.max(0, key.indexOf(".")));
        return !specs.has(prefix) || prefix === b.spec;
      });
      out.push({ ...lv, ...(unlocks ? { unlocks } : {}) });
    }
  }
  return out;
}

export interface SkyDialAccess {
  phase: boolean;
  /** Selectable weather presets (in WEATHERS order). */
  weathers: Weather[];
}

/**
 * Sky Dial access (docs/08 §3.12): Observatory L1 unlocks phase selection (`sky_dial_phase`), L2 weather
 * presets (`sky_dial_weather`, `weather.presets` count); L4 Weather Station "weather event"
 * (`weather_station.weather_event`, docs/11: snow included) unlocks all weather (docs/63: every condition is reachable).
 * Read from content; the building ID is not hard-coded.
 */
export function skyDialAccess(root: SaveRoot, content: ContentLookup): SkyDialAccess {
  let phase = false;
  let weatherOn = false;
  let allWeather = false;
  let presets = 0;
  for (const lv of builtLevels(root, content)) {
    for (const u of lv.unlocks ?? []) {
      if (u.kind === "action" && u.key === "sky_dial_phase") phase = true;
      if (u.kind === "action" && u.key === "sky_dial_weather") weatherOn = true;
      if (u.kind === "action" && u.key === "weather_station.weather_event") allWeather = true;
    }
    presets = Math.max(presets, lv.capacity?.["weather.presets"] ?? 0);
  }
  if (!weatherOn) return { phase, weathers: [] };
  return { phase, weathers: allWeather ? [...WEATHERS] : WEATHERS.slice(0, presets > 0 ? presets : WEATHERS.length) };
}
