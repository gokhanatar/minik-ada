import { AS_THRESHOLDS, conditions, idIndex, ilhamCap, market, researchTier, storageCap, type ContentLookup } from "@minik/core";
import { isDeferredAction } from "@minik/content";
import type { Condition, SaveRoot } from "@minik/schema";
import type { buildingPanel as P } from "@minik/ui";

/**
 * Building panel view (docs/66 İP-07): save + content -> the panel's `BuildingView`. Pure (no Babylon,
 * writes no state). The panel sees only this; rules stay in commands (`building.*`, `craft.make`,
 * `research.unlock`, `market.*`); here we only compute "what can be done now and what is missing".
 */

export type ContentLike = ContentLookup & { withPrefix(prefix: string): string[] };

const SIKKE = "cur.soft.sikke_01";
const ILHAM = "cur.unlock.ilham_01";
const BRANCH_ORDER = ["yapi", "editor", "renk", "arazi", "doga", "yasam"];

interface LevelDef {
  level: number;
  cost?: { currencies?: { id: string; n: number }[]; materials?: { id: string; n: number }[] };
  requires?: Condition;
  unlocks?: { kind: string; key?: string; id?: string }[];
  capacity?: Record<string, number>;
  needsSpec?: boolean;
}
interface SpecDef {
  key: string;
  nameKey: string;
  switchCost?: { currencies?: { id: string; n: number }[] };
}
interface BuildingDefLike {
  nameKey: string;
  levels: LevelDef[];
  specializations?: SpecDef[];
  skins?: string[];
}
interface RecipeLike {
  nameKey: string;
  station: string;
  stationLevel?: number;
  spec?: string;
  inputs: { id: string; n: number }[];
  coin?: number;
  inspire?: number;
  output: { kind: "placeable" | "cpart" | "resource"; id: string; n: number };
  unlock?: Condition;
}
interface ResearchLike {
  nameKey: string;
  branch: string;
  tier: number;
  requires: string[];
  minAs: number;
  cost: { inspire: number };
  unlocks: { kind: string; key?: string; id?: string }[];
}

export function stock(root: SaveRoot, id: string): number {
  const ix = idIndex(root, id);
  if (ix < 0) return 0;
  return (id.startsWith("cur.") ? root.wallet.currencies : root.inventory.materials)[String(ix)] ?? 0;
}

const needLine = (root: SaveRoot, id: string, need: number): P.NeedLine => ({ id, kind: id === ILHAM ? "inspire" : id.startsWith("cur.") ? "coin" : "material", need, have: stock(root, id) });

function levelCost(root: SaveRoot, lv: LevelDef | undefined): P.NeedLine[] {
  const out: P.NeedLine[] = [];
  for (const c of lv?.cost?.currencies ?? []) out.push(needLine(root, c.id, c.n));
  for (const m of lv?.cost?.materials ?? []) out.push(needLine(root, m.id, m.n));
  return out;
}

const asOf = (root: SaveRoot, island = 0) => root.islands[island]?.level ?? 1;

/** Unmet requirements (docs/11 §3.5 MISSING). If the `any` combinator is all research, it is a single research gate. */
export function unmetGates(root: SaveRoot, content: ContentLike, cond: Condition | undefined, island = 0): P.Gate[] {
  if (!cond || conditions.evalCondition(root, cond, content, { island })) return [];
  switch (cond.type) {
    case "all":
      return cond.of.flatMap((c) => unmetGates(root, content, c, island));
    case "any":
      if (cond.of.every((c) => c.type === "research")) return [{ kind: "research", done: false, library: libraryId(content) }];
      return unmetGates(root, content, cond.of[0], island);
    case "as_gte": {
      const have = asOf(root, island);
      const floor = AS_THRESHOLDS[have] ?? 0;
      const target = AS_THRESHOLDS[cond.value] ?? floor + 1;
      const cp = root.islands[island]?.cp ?? 0;
      const fill = Math.max(0, Math.min(1000, Math.round((1000 * (cp - floor)) / Math.max(1, target - floor))));
      return [{ kind: "as", need: cond.value, have, fill }];
    }
    case "research":
      return [{ kind: "research", done: false, library: libraryId(content) }];
    case "building": {
      const b = conditions.buildingLevel(root, cond.id);
      return [{ kind: "building", id: cond.id, nameKey: content.get<{ nameKey?: string }>(cond.id)?.nameKey ?? cond.id, level: cond.level ?? 1, have: b.level }];
    }
    default:
      return [{ kind: "other" }];
  }
}

const libs = new WeakMap<object, string | null>();
/** The building that unlocks the research action (Library); tapping the research gate opens its panel. */
export function libraryId(content: ContentLike): string | null {
  let v = libs.get(content);
  if (v === undefined) {
    v = content.withPrefix("bld").find((id) => content.get<BuildingDefLike>(id)?.levels?.some((l) => actionKeys(l).includes("research"))) ?? null;
    libs.set(content, v);
  }
  return v;
}

function actionKeys(lv: LevelDef | undefined): string[] {
  return (lv?.unlocks ?? []).filter((u) => u.kind === "action" && u.key).map((u) => u.key as string);
}

function specOptions(root: SaveRoot, def: BuildingDefLike, cur: string | undefined): P.SpecOption[] {
  const lvs = def.levels;
  return (def.specializations ?? []).map((s) => {
    const prefix = `${s.key}.`;
    const actions = lvs.flatMap((l) => actionKeys(l)).filter((k) => k.startsWith(prefix)).map((k) => k.slice(prefix.length));
    return {
      key: s.key,
      nameKey: s.nameKey,
      actions,
      switchCost: (s.switchCost?.currencies ?? []).map((c) => needLine(root, c.id, c.n)),
      current: cur === s.key,
    };
  });
}

function upgradeView(root: SaveRoot, content: ContentLike, def: BuildingDefLike, level: number, island: number): P.UpgradeView | null {
  const lv = def.levels[level];
  if (!lv) return null;
  const prev = def.levels[level - 1];
  const cost = levelCost(root, lv);
  const gates = unmetGates(root, content, lv.requires, island);
  // Actions: prefixed ones (specialization-specific) are shown on the choice cards.
  const newActions = actionKeys(lv).filter((k) => !k.includes("."));
  const capacity: P.CapacityChange[] = [];
  for (const [key, to] of Object.entries(lv.capacity ?? {})) {
    const from = prev?.capacity?.[key] ?? 0;
    if (to !== from) capacity.push({ key, from, to });
  }
  const needsSpec = lv.needsSpec === true;
  return { to: level + 1, ready: gates.length === 0 && cost.every((c) => c.have >= c.need), cost, gates, newActions, capacity, needsSpec, specs: needsSpec ? specOptions(root, def, undefined) : [] };
}

/** Whether any building has unlocked the skin_apply action (Master Hut L2; docs/10 §3.8). */
function skinUnlocked(root: SaveRoot, content: ContentLookup): boolean {
  for (const b of root.buildings) {
    const d = content.get<BuildingDefLike>(root.idTable[b.defIx] ?? "");
    for (let l = 0; l < b.level; l++) if (actionKeys(d?.levels?.[l]).includes("skin_apply")) return true;
  }
  return false;
}

// --- crafting ----------------------------------------------------------------------------

function recipeOf(content: ContentLookup, id: string): RecipeLike | undefined {
  const r = content.get<RecipeLike>(id);
  return r && typeof r.station === "string" && r.output ? r : undefined;
}

export function craftView(root: SaveRoot, content: ContentLike, stationId: string, st: { level: number; spec?: string | undefined }): P.CraftView | null {
  const recipes: P.CraftRecipe[] = [];
  const learned = new Set(root.inventory.recipes);
  for (const id of content.withPrefix("rcp")) {
    const r = recipeOf(content, id);
    if (!r || r.station !== stationId) continue;
    const ix = idIndex(root, id);
    const known = ix >= 0 && learned.has(ix);
    const needLevel = r.stationLevel ?? 1;
    const locked = st.level < needLevel || (r.spec !== undefined && st.spec !== r.spec) || (!known && !!r.unlock && !conditions.evalCondition(root, r.unlock, content));
    const inputs = r.inputs.map((i) => needLine(root, i.id, i.n));
    const coin = r.coin ? needLine(root, SIKKE, r.coin) : null;
    const inspire = r.inspire && !known ? needLine(root, ILHAM, r.inspire) : null;
    const per = [...inputs, ...(coin ? [coin] : [])];
    let maxQty = per.length ? Math.min(...per.map((c) => Math.floor(c.have / c.need))) : 100;
    let storageFull = false;
    if (inspire && inspire.have < inspire.need) maxQty = 0;
    if (r.output.kind === "resource") {
      const room = Math.floor((storageCap(root, content, r.output.id) - stock(root, r.output.id)) / r.output.n);
      storageFull = room < 1;
      maxQty = Math.max(0, Math.min(maxQty, room, 100));
    } else maxQty = Math.min(maxQty, 1);
    const oix = idIndex(root, r.output.id);
    recipes.push({
      id,
      nameKey: r.nameKey,
      out: r.output.id,
      outKind: r.output.kind,
      outN: r.output.n,
      state: locked ? "locked" : maxQty >= 1 ? "ok" : "poor",
      known,
      inputs,
      coin,
      inspire,
      maxQty,
      copies: oix >= 0 ? (root.inventory.copies?.[String(oix)] ?? 0) : 0,
      storageFull,
      needLevel: st.level < needLevel ? needLevel : 0,
    });
  }
  if (recipes.length === 0) return null;
  // Order: makeable, those missing something, locked (docs/22 §3.4).
  const rank = { ok: 0, poor: 1, locked: 2 } as const;
  recipes.sort((a, b) => rank[a.state] - rank[b.state]);
  return { stationLevel: st.level, recipes };
}

// --- research ----------------------------------------------------------------------------

export function researchView(root: SaveRoot, content: ContentLike): P.ResearchView {
  const done = new Set(root.research.done);
  const isDone = (id: string) => {
    const ix = idIndex(root, id);
    return ix >= 0 && done.has(ix);
  };
  const as = asOf(root);
  const tier = researchTier(root, content);
  const have = stock(root, ILHAM);
  const by = new Map<string, P.ResearchNode[]>();
  for (const id of content.withPrefix("research")) {
    const d = content.get<ResearchLike>(id);
    if (!d || typeof d.tier !== "number" || typeof d.branch !== "string") continue;
    const gates: P.Gate[] = [];
    if (!isDone(id)) {
      if (as < d.minAs) {
        const floor = AS_THRESHOLDS[as] ?? 0;
        const target = AS_THRESHOLDS[d.minAs] ?? floor + 1;
        const cp = root.islands[0]?.cp ?? 0;
        gates.push({ kind: "as", need: d.minAs, have: as, fill: Math.max(0, Math.min(1000, Math.round((1000 * (cp - floor)) / Math.max(1, target - floor)))) });
      }
      if (tier < d.tier) gates.push({ kind: "library", need: d.tier, have: tier });
      for (const r of d.requires) if (!isDone(r)) gates.push({ kind: "node", id: r, nameKey: content.get<{ nameKey?: string }>(r)?.nameKey ?? r });
    }
    const state: P.NodeState = isDone(id) ? "done" : gates.length ? "locked" : have >= d.cost.inspire ? "open" : "poor";
    const node: P.ResearchNode = {
      id,
      nameKey: d.nameKey,
      branch: d.branch,
      tier: d.tier,
      state,
      cost: d.cost.inspire,
      unlocks: d.unlocks.map((u) => ({ kind: u.kind, key: u.key ?? u.id ?? "" })),
      gates,
      requires: [...d.requires],
    };
    const list = by.get(d.branch) ?? [];
    list.push(node);
    by.set(d.branch, list);
  }
  const rank = (b: string) => (BRANCH_ORDER.includes(b) ? BRANCH_ORDER.indexOf(b) : BRANCH_ORDER.length);
  const ids = [...by.keys()].sort((a, b) => rank(a) - rank(b) || a.localeCompare(b));
  return {
    inspire: { have, cap: ilhamCap(root, content) },
    libraryTier: tier,
    branches: ids.map((id) => ({ id, nodes: by.get(id)!.sort((a, b) => a.tier - b.tier || a.id.localeCompare(b.id)) })),
  };
}

// --- market -----------------------------------------------------------------------------

export function marketView(root: SaveRoot, content: ContentLike): P.MarketView | null {
  const rules = market.marketRules(content);
  const acc = market.marketAccess(root, content, rules);
  if (acc.level <= 0) return null;
  const coin = stock(root, SIKKE);
  const shelf = market.marketShelf(root, content, rules);
  const sell: P.SellRow[] | null = acc.sellRaw
    ? shelf.filter((r) => r.sell > 0 && (r.cls !== "processed" || acc.sellProcessed)).map((r) => ({ id: r.id, have: stock(root, r.id), unit: r.sell, processed: r.cls === "processed" }))
    : null;
  const order: P.ShelfRow[] | null = acc.order
    ? shelf.filter((r) => r.buy > 0).map((r) => ({ id: r.id, left: r.left, unit: r.buy, have: stock(root, r.id), affordable: coin >= r.buy && r.left > 0 && stock(root, r.id) + 1 <= storageCap(root, content, r.id) }))
    : null;
  const trader: P.TraderRow[] | null = acc.trader
    ? market.traderOffer(root, content, rules).flatMap((t) => {
        const r = recipeOf(content, t.id);
        return r ? [{ id: t.id, out: r.output.id, nameKey: r.nameKey, price: t.price, sold: t.sold, affordable: coin >= t.price }] : [];
      })
    : null;
  return { coin, sell, order, trader };
}

// --- building ------------------------------------------------------------------------------

/** The building entry for an object uid; null otherwise (a non-building object or not in the save). */
export function buildingOfUid(root: SaveRoot, uid: number): { id: string; level: number; spec?: string | undefined } | null {
  const b = root.buildings.find((x) => x.objectUid === uid);
  const id = b ? root.idTable[b.defIx] : undefined;
  return b && id ? { id, level: b.level, spec: b.spec } : null;
}

export function buildingView(root: SaveRoot, content: ContentLike, uid: number): P.BuildingView | null {
  const b = root.buildings.find((x) => x.objectUid === uid);
  const id = b ? root.idTable[b.defIx] : undefined;
  const def = id ? content.get<BuildingDefLike>(id) : undefined;
  if (!b || !id || !def || !Array.isArray(def.levels)) return null;
  const island = root.islands.findIndex((i) => i.objects.some((o) => o[0] === uid));
  const stored = island < 0;
  const spec = b.spec !== undefined ? (def.specializations?.find((s) => s.key === b.spec) ?? null) : null;
  const specAt = def.levels.findIndex((l) => l.needsSpec) + 1;

  const actions: P.ActionEntry[] = [];
  def.levels.forEach((l, i) => {
    for (const key of actionKeys(l)) {
      const dot = key.indexOf(".");
      // A specialization-specific action appears only for the selected specialization.
      if (dot >= 0 && key.slice(0, dot) !== b.spec) continue;
      // An action deferred to 1.1 is never drawn (docs/adr/0007).
      if (isDeferredAction(key)) continue;
      actions.push({ key, level: i + 1, open: i + 1 <= b.level });
    }
  });

  const hasAction = (k: string) => actions.some((a) => a.open && a.key === k);
  const craft = craftView(root, content, id, { level: b.level, spec: b.spec });
  const mk = market.marketRules(content);
  const skins: P.SkinOption[] =
    def.skins?.length && skinUnlocked(root, content)
      ? [
          { id: null, nameKey: "ui.building.skin.default", current: b.skin === undefined },
          ...def.skins.map((s) => ({ id: s, nameKey: content.get<{ nameKey?: string }>(s)?.nameKey ?? s, current: b.skin !== undefined && root.idTable[b.skin] === s })),
        ]
      : [];

  return {
    uid,
    id,
    nameKey: def.nameKey,
    level: b.level,
    maxLevel: def.levels.length,
    spec: spec ? { key: spec.key, nameKey: spec.nameKey } : null,
    stored,
    actions,
    upgrade: stored ? null : upgradeView(root, content, def, b.level, island),
    specs: specAt > 0 && b.level >= specAt ? specOptions(root, def, b.spec) : [],
    skins,
    craft,
    research: hasAction("research") ? researchView(root, content) : null,
    market: id === mk.building ? marketView(root, content) : null,
  };
}
