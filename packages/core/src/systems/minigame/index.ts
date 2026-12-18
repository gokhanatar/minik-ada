import { int, Uid, type SaveRoot } from "@minik/schema";
import { z } from "zod";
import type { Command, CommandHandler } from "../../commands/types";
import { reject } from "../../commands/types";
import { buildingLevel } from "../../conditions";
import type { ContentLookup } from "../../ports";
import { candidates, FISH, NIGHT_ZONES, PHASE_BIT, RECORD_COUNT, recordId, SHELLS, WEATHER_BIT } from "./catches";

/**
 * Minigames (docs/66 İP-19, docs/52 §3.1): untimed, penalty-free tap activities.
 * - Fish/shell (Pier): the player asks for the result after a few calm taps; the time of day, weather and
 *   season build the candidate set, the core Rng picks. An undiscovered candidate comes first if there is one (no misses
 *   or empty catches; repeats only after all are found). A round carries no time or score.
 * - Rhythm (Music Studio): completing a pattern finds that pattern's record (`record.found`).
 * - Studio: island music layer preference (`Island.audio`); an option unlocks only with a record already found.
 *
 * The entry mark is a derived `collection.mark`; Coins only on the first discovery (no farming by repeating);
 * Inspiration charge, Affinity XP and Effort Points come from the building's interaction point via a derived `life.doActivity`
 * (docs/24 §3.6). A round is not undoable (an entry found is not lost by undo).
 */

const SIKKE = "cur.soft.sikke_01";
const PIER = "bld.nature.pier_01";
const STUDIO = "bld.art.music_studio_01";
const PHASES = Object.keys(PHASE_BIT) as (keyof typeof PHASE_BIT)[];
const WEATHERS = Object.keys(WEATHER_BIT) as (keyof typeof WEATHER_BIT)[];

/** `r5(k * g(AS))`, g(AS) = 1.2^(AS-1) (docs/24 §3.5); same numbers as event/calendar `r5g`, systems do not import each other. */
function r5g(as: number, k: number): number {
  let g = 65536;
  for (let i = 1; i < Math.max(1, as); i++) g = Math.floor((g * 6) / 5);
  return Math.max(5, Math.floor((2 * k * g + 5 * 65536) / (2 * 5 * 65536)) * 5);
}

const Reel = z.object({ kind: z.enum(["fish", "shell"]), uid: Uid, island: int().min(0).max(7).default(0), season: int().min(0).max(3).default(0) });
type Reel = z.infer<typeof Reel>;
const Rhythm = z.object({ pattern: int().min(0).max(RECORD_COUNT - 1), uid: Uid, island: int().min(0).max(7).default(0) });
type Rhythm = z.infer<typeof Rhythm>;
const SetAudio = z.object({ island: int().min(0).max(7).default(0), base: int().min(-1).max(5), zone: int().min(-1).max(7), phase: int().min(0).max(1), event: int().min(0).max(1) });
type SetAudio = z.infer<typeof SetAudio>;

export const DEFAULT_AUDIO = { base: -1, zone: -1, phase: 1, event: 1 } as const;

const isFound = (root: SaveRoot, id: string): boolean => {
  const ix = root.idTable.indexOf(id);
  return ix >= 0 && (root.collections.found ?? []).includes(ix);
};

interface SpatialLike {
  interactionPoints?: { id: string; animKey: string; for: string[] }[];
}

/** The building's player interaction point for this game (null if none: no activity is derived). */
function pointOf(root: SaveRoot, content: ContentLookup, island: number, uid: number, anim: string): string | null {
  const o = root.islands[island]?.objects.find((x) => x[0] === uid);
  if (!o) return null;
  const ref = root.idTable[o[1]] ?? "";
  const def = content.get<{ spatial?: SpatialLike; levels?: { spatial: SpatialLike }[] }>(ref);
  const st = root.buildings.find((b) => b.objectUid === uid);
  const sp = def?.spatial ?? (st ? def?.levels?.[st.level - 1]?.spatial : undefined);
  return sp?.interactionPoints?.find((p) => p.animKey === anim && p.for.includes("player"))?.id ?? null;
}

function followUps(root: SaveRoot, content: ContentLookup, island: number, uid: number, anim: string, item: string, isNew: boolean): Command[] {
  const out: Command[] = [];
  if (isNew) {
    out.push({ type: "collection.mark", payload: { ids: [item] } });
    out.push({ type: "economy.grant", payload: { id: SIKKE, n: r5g(root.islands[island]?.level ?? 1, 3), reason: "minigame" } });
  }
  const point = pointOf(root, content, island, uid, anim);
  if (point) out.push({ type: "life.doActivity", payload: { uid, point, island } });
  return out;
}

export const minigameReel: CommandHandler<Reel> = {
  type: "minigame.reel",
  schema: Reel,
  undoable: false,
  important: false,
  validate(root, p) {
    if (!root.islands[p.island]) return reject("no_island");
    if (buildingLevel(root, PIER).level < 1) return reject("no_pier");
    return null;
  },
  apply(root, p, ctx) {
    const w = root.world as { dayPhase?: string; weather?: string };
    const phase = PHASES.find((x) => x === w.dayPhase) ?? "day";
    const weather = WEATHERS.find((x) => x === w.weather) ?? "clear";
    const cand = candidates(p.kind === "fish" ? FISH : SHELLS, phase, weather, p.season);
    const fresh = cand.filter((d) => !isFound(root, d.id));
    const pool = fresh.length > 0 ? fresh : cand;
    const pick = pool[ctx.rng.int(pool.length)]!;
    const isNew = !isFound(root, pick.id);
    return {
      root,
      events: [
        { type: "minigame.finished", data: { game: "fishing", kind: p.kind, uid: p.uid } },
        { type: "minigame.caught", data: { kind: p.kind, item: pick.id, isNew } },
      ],
      inverse: [],
      derived: followUps(root, ctx.content, p.island, p.uid, "fish", pick.id, isNew),
    };
  },
};

export const minigameRhythm: CommandHandler<Rhythm> = {
  type: "minigame.rhythm",
  schema: Rhythm,
  undoable: false,
  important: false,
  validate(root, p) {
    if (!root.islands[p.island]) return reject("no_island");
    if (buildingLevel(root, STUDIO).level < 1) return reject("no_studio");
    return null;
  },
  apply(root, p, ctx) {
    const rec = recordId(p.pattern);
    const isNew = !isFound(root, rec);
    const events = [{ type: "minigame.finished", data: { game: "rhythm", kind: "pattern", uid: p.uid } }, ...(isNew ? [{ type: "record.found", data: { record: rec, pattern: p.pattern } }] : [])];
    return { root, events, inverse: [], derived: followUps(root, ctx.content, p.island, p.uid, "rhythm", rec, isNew) };
  },
};

/** Option and the record that unlocks it: base pattern k -> record k; region timbre -> night record 6 + order. */
export function audioChoiceOpen(root: SaveRoot, kind: "base" | "zone", ix: number): boolean {
  if (kind === "base") return ix >= 0 && ix <= 5 && isFound(root, recordId(ix));
  const n = NIGHT_ZONES.indexOf(ix);
  return n >= 0 && isFound(root, recordId(6 + n));
}

export function islandAudio(root: SaveRoot, island = 0): { base: number; zone: number; phase: number; event: number } {
  return { ...DEFAULT_AUDIO, ...(root.islands[island]?.audio ?? {}) };
}

export const minigameSetAudio: CommandHandler<SetAudio> = {
  type: "minigame.setAudio",
  schema: SetAudio,
  undoable: true,
  important: false,
  validate(root, p) {
    if (!root.islands[p.island]) return reject("no_island");
    if (buildingLevel(root, STUDIO).level < 1) return reject("no_studio");
    if (p.base >= 0 && !audioChoiceOpen(root, "base", p.base)) return reject("record_missing", String(p.base));
    if (p.zone >= 0 && !audioChoiceOpen(root, "zone", p.zone)) return reject("record_missing", String(p.zone));
    return null;
  },
  apply(root, p) {
    const was = islandAudio(root, p.island);
    const next = { base: p.base, zone: p.zone, phase: p.phase, event: p.event };
    const islands = root.islands.map((isl, i) => (i === p.island ? { ...isl, audio: next } : isl));
    return {
      root: { ...root, islands },
      events: [{ type: "minigame.audioSet", data: { island: p.island, ...next } }],
      inverse: [{ type: "minigame.setAudio", payload: { island: p.island, ...was } }],
    };
  },
};

export const minigameHandlers = [minigameReel, minigameRhythm, minigameSetAudio];
export { candidates, FISH, NIGHT_ZONES, RECORD_COUNT, recordId, SHELLS } from "./catches";
