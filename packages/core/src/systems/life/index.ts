import { AffinityId, count, int, Uid, type SaveRoot, type Spatial } from "@minik/schema";
import { z } from "zod";
import type { Command, CommandHandler } from "../../commands/types";
import { reject } from "../../commands/types";
import type { ContentLookup } from "../../ports";
import { idIndex } from "../../shared/id-table";

/**
 * Life (docs/12 §3.4–3.7, docs/24 §3.6): an activity the player starts at an interaction point grants
 * Inspiration and Affinity XP. The Inspiration cap depends on the Library level (100 -> 300) and does not fill
 * over time (K15). The rate limiter is Inspiration freshness: a shared 6 charges; a charge refills every 5 non-activity EP.
 * With no charge, or with Inspiration at the cap, the activity still gives XP but no Inspiration (no penalty).
 */

type Affinity = z.infer<typeof AffinityId>;

const ILHAM = "cur.unlock.ilham_01";
const CHARGES = 6;
const CHARGE_EP = 10;
const ACTIVITY_EP = 2;
const XP_MAIN = 10;
const XP_SIDE = 4;

/** Affinity level thresholds, total XP (docs/12 §3.7: 20 x (n-1)^1.7, rounded to 5). */
export const AFFINITY_THRESHOLDS: readonly number[] = [0, 20, 65, 130, 210, 310, 420, 545, 685, 840];

/**
 * Activity table (docs/12 §3.5; completed with the docs/10 §3.6 mapping). Key = the interaction point's
 * `animKey` value. Values are finalized with the economy simulator; this is the single source.
 */
const ACTIVITIES: Readonly<Record<string, { main?: Affinity; side?: Affinity }>> = {
  read: { main: "curious", side: "scientist" },
  inspect: { main: "curious", side: "explorer" },
  host: { main: "curious" },
  pet_play: { main: "curious" },
  sketch: { main: "creative", side: "artist" },
  exercise: { main: "sporty" },
  ball: { main: "sporty" },
  play_music: { main: "musical", side: "artist" },
  rhythm: { main: "musical" },
  dance: { main: "musical", side: "sporty" },
  stargaze: { main: "explorer", side: "scientist" },
  fish: { main: "collector", side: "foodie" },
  shelve: { main: "collector" },
  // Browsing the shelves in the storehouse building (storage_view action, "bld_look" point).
  bld_look: { main: "collector", side: "curious" },
  trade: { main: "collector" },
  craft: { main: "builder", side: "creative" },
  build: { main: "builder" },
  gather: { main: "builder", side: "explorer" },
  cook: { main: "foodie" },
  eat: { main: "foodie" },
  garden: { main: "foodie", side: "scientist" },
  experiment: { main: "scientist", side: "curious" },
  dress: { main: "artist" },
  sit: {},
  rest: {},
  sleep: {},
};

export function affinityLevel(xp: number): number {
  let level = 1;
  for (let n = 2; n <= AFFINITY_THRESHOLDS.length; n++) if (xp >= AFFINITY_THRESHOLDS[n - 1]!) level = n;
  return level;
}

/** Inspiration cap: the larger of the currency base (100) and `capacity["ilham.cap"]` of built buildings. */
export function ilhamCap(root: SaveRoot, content: ContentLookup): number {
  let cap = content.get<{ cap?: { base?: number } }>(ILHAM)?.cap?.base ?? 100;
  for (const b of root.buildings) {
    const c = content.get<{ levels?: { capacity?: Record<string, number> }[] }>(root.idTable[b.defIx] ?? "")?.levels?.[b.level - 1]?.capacity;
    cap = Math.max(cap, c?.["ilham.cap"] ?? 0);
  }
  return cap;
}

const Inspire = z.object({ charges: int().min(0).max(CHARGES), at: count(), last: z.string().max(64) });
type Inspire = z.infer<typeof Inspire>;

const DoActivity = z.object({ uid: Uid, point: z.string().min(1).max(32), island: int().min(0).max(7).default(0) });
type DoActivity = z.infer<typeof DoActivity>;

/** Inverse command only: XP delta and the previous freshness state. */
const Adjust = z.object({ xp: z.array(z.tuple([AffinityId, int()])).max(10), inspire: Inspire.nullable() });
type Adjust = z.infer<typeof Adjust>;

function spatialOf(root: SaveRoot, content: ContentLookup, uid: number, ref: string): Spatial | undefined {
  const def = content.get<{ spatial?: Spatial; levels?: { spatial: Spatial }[] }>(ref);
  if (!def) return undefined;
  if (def.spatial) return def.spatial;
  const st = root.buildings.find((b) => b.objectUid === uid);
  return st ? def.levels?.[st.level - 1]?.spatial : undefined;
}

function activityAt(root: SaveRoot, content: ContentLookup, p: DoActivity) {
  const o = root.islands[p.island]?.objects.find((x) => x[0] === p.uid);
  if (!o) return { err: "unknown_uid" } as const;
  const ref = root.idTable[o[1]] ?? "";
  const ip = spatialOf(root, content, p.uid, ref)?.interactionPoints?.find((x) => x.id === p.point);
  if (!ip) return { err: "no_point" } as const;
  if (!ip.for.includes("player")) return { err: "not_for_player" } as const;
  const act = ACTIVITIES[ip.animKey];
  if (!act) return { err: "unknown_activity" } as const;
  return { act, key: ip.animKey } as const;
}

/** Syncs freshness charges to non-activity EP (lazy computation; equivalent to 1 charge per 5 EP, no accumulation at the cap). */
function syncInspire(s: Inspire, work: number): Inspire {
  const gained = Math.floor(Math.max(0, work - s.at) / CHARGE_EP);
  const c = s.charges + gained;
  return c >= CHARGES ? { ...s, charges: CHARGES, at: work } : { ...s, charges: c, at: s.at + gained * CHARGE_EP };
}

type Affinities = Partial<Record<Affinity, { level: number; xp: number }>>;

function addXp(aff: Affinities, a: Affinity, d: number): Affinities {
  const cur = aff[a] ?? { level: 1, xp: 0 };
  const xp = Math.max(0, cur.xp + d);
  if (xp === 0) {
    const { [a]: _gone, ...rest } = aff;
    return rest;
  }
  return { ...aff, [a]: { level: affinityLevel(xp), xp } };
}

export const lifeDoActivity: CommandHandler<DoActivity> = {
  type: "life.doActivity",
  schema: DoActivity,
  undoable: true,
  important: false,
  labelKey: "undo.activity",
  validate(root, p, ctx) {
    if (!root.islands[p.island]) return reject("no_island");
    const r = activityAt(root, ctx.content, p);
    return "err" in r ? reject(r.err!) : null;
  },
  apply(root, p, ctx) {
    const { act, key } = activityAt(root, ctx.content, p) as { act: { main?: Affinity; side?: Affinity }; key: string };
    const before = root.inventory.inspire;
    const s0 = syncInspire(before ?? { charges: CHARGES, at: 0, last: "" }, root.inventory.effort?.work ?? 0);
    const pointKey = `${p.uid}:${p.point}`;
    const same = s0.last === pointKey;
    const aff0: Affinities = root.character.affinities ?? {};
    const mainLevel = act.main ? aff0[act.main]?.level ?? 1 : 1;

    const ix = idIndex(root, ILHAM);
    const cur = ix < 0 ? 0 : root.wallet.currencies[String(ix)] ?? 0;
    const cap = ilhamCap(root, ctx.content);
    let grant = 0;
    let charges = s0.charges;
    // At the cap no charge is spent; the same point repeatedly halves Inspiration and gives no EP (docs/24 §3.6).
    if (cur < cap && charges > 0) {
      const base = 4 + Math.floor(mainLevel / 3);
      grant = Math.min(same ? Math.floor(base / 2) : base, cap - cur);
      charges -= 1;
    }
    const spent = charges !== s0.charges;

    let aff = aff0;
    const xp: [Affinity, number][] = [];
    if (act.main) xp.push([act.main, XP_MAIN]);
    if (act.side) xp.push([act.side, XP_SIDE]);
    const events: { type: string; data: unknown }[] = [];
    for (const [a, d] of xp) {
      const was = aff[a]?.level ?? 1;
      aff = addXp(aff, a, d);
      if ((aff[a]?.level ?? 1) > was) events.push({ type: "life.affinityLevelUp", data: { affinity: a, level: aff[a]!.level } });
    }
    events.unshift({ type: "life.activityDone", data: { uid: p.uid, point: p.point, activity: key, ilham: grant } });

    const r: SaveRoot = {
      ...root,
      character: { ...root.character, affinities: aff },
      inventory: { ...root.inventory, inspire: { charges, at: s0.at, last: pointKey } },
    };
    const derived: Command[] = [];
    if (grant > 0) derived.push({ type: "economy.grant", payload: { id: ILHAM, n: grant, reason: "activity" } });
    if (spent && !same) derived.push({ type: "gather.effort", payload: { n: ACTIVITY_EP, cat: "activity", island: p.island } });
    return {
      root: r,
      events,
      inverse: [{ type: "life.adjust", payload: { xp: xp.map(([a, d]) => [a, -d]), inspire: before ?? null } }],
      derived,
    };
  },
};

export const lifeAdjust: CommandHandler<Adjust> = {
  type: "life.adjust",
  schema: Adjust,
  undoable: true,
  important: false,
  validate() {
    return null;
  },
  apply(root, p) {
    let aff: Affinities = root.character.affinities ?? {};
    const back: [Affinity, number][] = [];
    for (const [a, d] of p.xp) {
      const was = aff[a]?.xp ?? 0;
      aff = addXp(aff, a, d);
      back.push([a, was - (aff[a]?.xp ?? 0)]);
    }
    const prev = root.inventory.inspire ?? null;
    const { inspire: _drop, ...rest } = root.inventory;
    const inventory = p.inspire ? { ...rest, inspire: p.inspire } : rest;
    return {
      root: { ...root, character: { ...root.character, affinities: aff }, inventory },
      events: [],
      inverse: [{ type: "life.adjust", payload: { xp: back, inspire: prev } }],
    };
  },
};

export const lifeHandlers = [lifeDoActivity, lifeAdjust];
