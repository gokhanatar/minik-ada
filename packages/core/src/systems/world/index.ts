import type { SaveRoot } from "@minik/schema";
import { z } from "zod";
import type { CommandHandler, DomainEvent } from "../../commands/types";
import { reject } from "../../commands/types";
import { clockAt, PHASES, phaseAtMs, SEASONS, skyDialAccess, skyState, WEATHERS, type Phase, type Weather } from "./model";

/**
 * Dünya (docs/08 §3.12): Gök Kadranı seçimi ve saat eşitlemesi. Seçim `meta.clock.phaseOverride` /
 * `weatherOverride` olarak tutulur; "auto" seçimi kaldırır (doğal akış). Ayar niteliğinde olduğundan
 * geri al yığınına girmez (docs/46 §3.3 "ayarlar").
 */

const SetSkyDial = z.object({
  phase: z.enum(["auto", ...PHASES] as [string, ...string[]]),
  weather: z.enum(["auto", ...WEATHERS] as [string, ...string[]]),
});
type SetSkyDial = z.infer<typeof SetSkyDial>;

const Sync = z.object({
  /** Mevsim görünümü (kar yalnızca kışta); uygulama `season()` ile hesaplayıp verir. */
  look: z.enum(SEASONS as unknown as [string, ...string[]]).nullable().default(null),
});
type Sync = z.infer<typeof Sync>;

function withClock(root: SaveRoot, clock: Partial<SaveRoot["meta"]["clock"]>, drop: ("phaseOverride" | "weatherOverride")[]): SaveRoot {
  const next: SaveRoot["meta"]["clock"] = { ...root.meta.clock, ...clock };
  for (const k of drop) delete next[k];
  return { ...root, meta: { ...root.meta, clock: next } };
}

export const setSkyDial: CommandHandler<SetSkyDial> = {
  type: "world.setSkyDial",
  schema: SetSkyDial,
  undoable: false,
  important: false,
  validate(root, p, ctx) {
    const access = skyDialAccess(root, ctx.content);
    if (p.phase !== "auto" && !access.phase) return reject("locked", "sky_dial_phase");
    if (p.weather !== "auto" && !access.weathers.includes(p.weather as Weather)) return reject("locked", `weather.${p.weather}`);
    return null;
  },
  apply(root, p) {
    const drop: ("phaseOverride" | "weatherOverride")[] = [];
    const set: Partial<SaveRoot["meta"]["clock"]> = {};
    if (p.phase === "auto") drop.push("phaseOverride");
    else set.phaseOverride = p.phase;
    if (p.weather === "auto") drop.push("weatherOverride");
    else set.weatherOverride = p.weather;
    return {
      root: withClock(root, set, drop),
      events: [{ type: "world.skyDialSet", data: { phase: p.phase, weather: p.weather } }],
      inverse: [],
    };
  },
};

/**
 * Saat eşitlemesi: oyun saatindeki konumu `meta.clock`'a yazar, anlık evre/havayı `world`'e (docs/47 WorldState).
 * Bekleme değildir: durum yalnızca geçen oyun süresini kaydeder. Yeniden oynatmada `gameMs` günlükten gelir.
 */
export const sync: CommandHandler<Sync> = {
  type: "world.sync",
  schema: Sync,
  undoable: false,
  important: false,
  validate() {
    return null;
  },
  apply(root, p, ctx) {
    const anchor = (root.world as { anchorMs?: number }).anchorMs ?? 0;
    const pos = clockAt(root, ctx.now);
    const sky = skyState(root, ctx.now, (p.look as (typeof SEASONS)[number] | null) ?? null);
    const w = root.world as { dayPhase?: Phase; weather?: Weather };
    const events: DomainEvent[] = [];
    if (pos.day > root.meta.clock.dayCount) events.push({ type: "world.dayStarted", data: { day: pos.day } });
    const natural = phaseAtMs(pos.cycleMs);
    if (w.dayPhase !== sky.phase) events.push({ type: "world.phaseChanged", data: { phase: sky.phase, natural } });
    const r = withClock(root, { cycleMs: pos.cycleMs, dayCount: pos.day }, []);
    return { root: { ...r, world: { ...r.world, anchorMs: Math.max(anchor, ctx.now), dayPhase: sky.phase, weather: sky.weather } }, events, inverse: [] };
  },
};

export const worldHandlers = [setSkyDial, sync];

export {
  clockAt,
  CYCLE_MS,
  dayPhase,
  naturalWeather,
  PHASES,
  phaseAtMs,
  season,
  SEASONS,
  skyDialAccess,
  skyState,
  WEATHERS,
  type ClockPos,
  type DateParts,
  type Phase,
  type Season,
  type SeasonInfo,
  type SkyDialAccess,
  type SkyState,
  type Weather,
} from "./model";
