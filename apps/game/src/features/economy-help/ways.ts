import type { HelpWay } from "@minik/ui";

/**
 * "Where to find it" (resource -> list of ways): pure logic, derived from content definitions (docs/23, docs/24).
 * Raw material -> decor/building with a gather point; processed material -> station that makes the recipe;
 * Coins and Inspiration -> NPC request, Market, quest/collection reward, event, activity. The UI package
 * knows no content IDs: only this output (`HelpWay[]`) reaches it.
 */

export interface ContentLike {
  get<T = Record<string, unknown>>(id: string): T | undefined;
  withPrefix(prefix: string): string[];
}

/** `has(defId)`: whether the definition is on the island (an object or a built building). */
export interface WaysEnv {
  content: ContentLike;
  has(defId: string): boolean;
}

interface GatherEntry {
  res: string;
}
interface Spatial {
  interactionPoints?: Array<{ animKey?: string; for?: string[] }>;
}
interface Def {
  role?: string;
  gather?: GatherEntry;
  spatial?: Spatial;
  levels?: Array<{ gather?: GatherEntry[]; spatial?: Spatial }>;
  requests?: unknown[];
  story?: Array<{ rewards?: Reward[] }>;
  rewards?: Reward[];
  kind?: string;
  picture?: { target?: string };
  station?: string;
  inputs?: Array<{ id: string }>;
  output?: { id: string };
}
interface Reward {
  kind?: string;
  id?: string;
}

const MAX_PER_KIND = 3;

const grantsCurrency = (rewards: readonly Reward[] | undefined, cur: string) => !!rewards?.some((r) => r.kind === "currency" && r.id === cur);

function sortHere(ways: HelpWay[]): HelpWay[] {
  return [...ways].sort((a, b) => Number(b.here === true) - Number(a.here === true));
}

function gatherSources(env: WaysEnv, res: string): HelpWay[] {
  const out: HelpWay[] = [];
  for (const prefix of ["deco", "bld"]) {
    for (const id of env.content.withPrefix(prefix)) {
      const d = env.content.get<Def>(id);
      if (!d) continue;
      const direct = d.gather?.res === res;
      const viaLevel = !!d.levels?.some((l) => l.gather?.some((g) => g.res === res));
      if (direct || viaLevel) out.push({ kind: "gather", ref: id, here: env.has(id) });
    }
  }
  return sortHere(out).slice(0, MAX_PER_KIND);
}

function craftSources(env: WaysEnv, res: string): HelpWay[] {
  const out: HelpWay[] = [];
  for (const id of env.content.withPrefix("rcp")) {
    const r = env.content.get<Def>(id);
    if (!r || r.output?.id !== res) continue;
    const inputs = (r.inputs ?? []).map((i) => i.id);
    const way: HelpWay = { kind: "craft", inputs };
    if (r.station) {
      way.ref = r.station;
      way.here = env.has(r.station);
    }
    out.push(way);
  }
  return sortHere(out).slice(0, MAX_PER_KIND);
}

/** Quest types where a currency comes as a reward (daily / discovery / event / other). */
function questWays(env: WaysEnv, cur: string): HelpWay[] {
  const groups = new Map<string, HelpWay>();
  for (const id of env.content.withPrefix("qst")) {
    const q = env.content.get<Def>(id);
    if (!q || !grantsCurrency(q.rewards, cur)) continue;
    const kind: HelpWay["kind"] = q.kind === "daily" ? "daily" : id.startsWith("qst.explore.") ? "explore" : id.startsWith("qst.season.") ? "event" : "quest";
    if (groups.has(kind)) continue;
    const way: HelpWay = { kind };
    if (q.picture?.target) way.ref = q.picture.target;
    groups.set(kind, way);
  }
  return [...groups.values()];
}

function npcWay(env: WaysEnv, cur: string): HelpWay | null {
  let paying = false;
  for (const id of env.content.withPrefix("npc")) {
    const n = env.content.get<Def>(id);
    if (!n) continue;
    // Coins are the standard reward for requests; other currencies count only if they appear in a story reward.
    if (n.requests?.length && cur.startsWith("cur.soft.")) paying = true;
    if (n.story?.some((s) => grantsCurrency(s.rewards, cur))) paying = true;
  }
  return paying ? { kind: "npc" } : null;
}

function marketWay(env: WaysEnv): HelpWay | null {
  for (const id of env.content.withPrefix("bld")) {
    if (env.content.get<Def>(id)?.role === "market") return { kind: "market", ref: id, here: env.has(id) };
  }
  return null;
}

function collectionWay(env: WaysEnv, cur: string): HelpWay | null {
  for (const id of env.content.withPrefix("col")) {
    if (grantsCurrency(env.content.get<Def>(id)?.rewards, cur)) return { kind: "collection" };
  }
  return null;
}

function eventWay(env: WaysEnv): HelpWay | null {
  return env.content.withPrefix("evt").length ? { kind: "event" } : null;
}

/** Buildings/decor with an activity point open to the player (other than gather): they give Inspiration. */
function activityWays(env: WaysEnv): HelpWay[] {
  const out: HelpWay[] = [];
  for (const id of env.content.withPrefix("bld")) {
    const d = env.content.get<Def>(id);
    if (!d) continue;
    const pts = [...(d.spatial?.interactionPoints ?? []), ...(d.levels ?? []).flatMap((l) => l.spatial?.interactionPoints ?? [])];
    if (pts.some((p) => p.for?.includes("player") && p.animKey && p.animKey !== "gather")) out.push({ kind: "activity", ref: id, here: env.has(id) });
  }
  return sortHere(out).slice(0, MAX_PER_KIND);
}

function anyGather(env: WaysEnv): HelpWay | null {
  const all: HelpWay[] = [];
  for (const prefix of ["deco", "bld"]) {
    for (const id of env.content.withPrefix(prefix)) {
      const d = env.content.get<Def>(id);
      if (d?.gather || d?.levels?.some((l) => l.gather?.length)) all.push({ kind: "gather", ref: id, here: env.has(id) });
    }
  }
  return sortHere(all)[0] ?? null;
}

function anyCraft(env: WaysEnv): HelpWay | null {
  const all: HelpWay[] = [];
  for (const id of env.content.withPrefix("rcp")) {
    const r = env.content.get<Def>(id);
    if (r?.station) all.push({ kind: "craft", ref: r.station, here: env.has(r.station) });
  }
  return sortHere(all)[0] ?? null;
}

/** Whether it is a currency (not a resource). */
export const isCurrency = (id: string): boolean => id.startsWith("cur.");

export function waysFor(env: WaysEnv, id: string): HelpWay[] {
  if (id.startsWith("res.raw.")) return gatherSources(env, id);
  if (id.startsWith("res.")) return [...craftSources(env, id), ...gatherSources(env, id)];
  if (!isCurrency(id)) return [];
  const def = env.content.get<{ role?: string }>(id);
  const quests = questWays(env, id);
  const out: HelpWay[] = [];
  const add = (w: HelpWay | null | undefined) => w && out.push(w);
  if (def?.role === "unlock") {
    // Inspiration: doing activities at activity points, daily quests, story/event rewards.
    out.push(...activityWays(env));
    out.push(...quests.filter((w) => w.kind === "daily"));
    add(npcWay(env, id));
    out.push(...quests.filter((w) => w.kind !== "daily"));
    add(eventWay(env));
    return out;
  }
  if (def?.role === "soft") {
    add(npcWay(env, id));
    add(marketWay(env));
    out.push(...quests.filter((w) => w.kind === "daily"));
    out.push(...quests.filter((w) => w.kind === "quest"));
    add(collectionWay(env, id));
    out.push(...quests.filter((w) => w.kind === "explore"));
    out.push(...quests.filter((w) => w.kind === "event"));
    add(eventWay(env));
    // Coins also by gathering and processing: gather point and crafting (products sell at the Market).
    add(anyGather(env));
    add(anyCraft(env));
    return dedupe(out);
  }
  return [];
}

function dedupe(ways: HelpWay[]): HelpWay[] {
  const seen = new Set<string>();
  return ways.filter((w) => {
    const k = `${w.kind}|${w.ref ?? ""}`;
    if (seen.has(k)) return false;
    seen.add(k);
    return true;
  });
}
