import type { HelpWay } from "@minik/ui";

/**
 * "Nereden bulunur" (kaynak -> yol listesi): saf mantık, içerik tanımlarından türer (docs/23, docs/24).
 * Ham malzeme -> toplama noktası olan dekor/bina; işlenmiş malzeme -> tarifi yapan istasyon;
 * Sikke ve İlham -> NPC isteği, Pazar, görev/koleksiyon ödülü, etkinlik, aktivite. UI paketi
 * içerik kimliği bilmez: yalnızca bu çıktı (`HelpWay[]`) ona gider.
 */

export interface ContentLike {
  get<T = Record<string, unknown>>(id: string): T | undefined;
  withPrefix(prefix: string): string[];
}

/** `has(defId)`: tanım adada (nesne ya da kurulu bina) var mı. */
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

/** Bir para biriminin ödül olarak geldiği görev türleri (günlük / keşif / etkinlik / diğer). */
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
    // Sikke isteklerin standart ödülüdür; diğer paralar yalnızca öykü ödülünde geçerse sayılır.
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

/** Oyuncuya açık etkinlik noktası (gather dışı) olan bina/dekorlar: İlham verir. */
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

/** Para birimi mi (kaynak değil). */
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
    // İlham: etkinlik noktalarında etkinlik yapmak, günlük görevler, öykü/etkinlik ödülleri.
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
    // Toplayıp işleyerek de Sikke: toplama noktası ve zanaat (ürünler Pazar'da satılır).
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
