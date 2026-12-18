import type { ContentDb } from "@minik/content";
import { conditions } from "@minik/core";
import type { Condition, SaveRoot } from "@minik/schema";
import { TONES, type CatalogCategory, type CatalogItem, type CurrencyEntry, type ItemSize, type ItemStatus, type MaterialEntry, type UiCatalog } from "@minik/ui";

/**
 * UI catalog from content (docs/46 §3.1: the UI knows no content IDs; the app carries the data).
 * The category strip maps to the illustrated categories in group H of docs/35 §3.14.
 */

interface DecoDef {
  nameKey: string;
  category: string;
  recipe?: string;
  free?: boolean;
  material?: string;
  sizeClass?: "small" | "medium" | "large";
  defaultColors?: number[];
  variantOf?: string;
  /** Variant lock (progress_gte only; V-U01). */
  unlock?: Condition;
  /** Source blueprint built from structure parts (open and modify). */
  sourcePlan?: unknown[];
}
interface BuildingDef {
  nameKey: string;
  unlock?: Condition;
  levels: { cost?: { currencies?: { id: string; n: number }[]; materials?: { id: string; n: number }[] }; requires?: Condition; spatial?: { footprint?: { w: number; d: number } } }[];
}
interface RecipeDef {
  inputs: { id: string; n: number }[];
  coin?: number;
}
interface CurrencyDef {
  role: "soft" | "unlock" | "premium";
  nameKey: string;
}
interface ResourceDef {
  nameKey: string;
}

/** Content category -> catalog strip (docs/16 §3.1 categories). */
const CATEGORY_OF: Record<string, string> = {
  plant: "plants",
  nature: "decor",
  path: "paths_fences",
  fence: "paths_fences",
  light: "lights",
  seat: "furniture",
  table: "furniture",
  rug: "furniture",
  water: "decor",
  bridge: "decor",
  statue: "decor",
  sign: "decor",
  prop: "decor",
  play: "decor",
  season: "decor",
};

const STRIP: CatalogCategory[] = ["buildings", "plants", "decor", "furniture", "lights", "paths_fences"].map((id) => ({ id, icon: `cat.${id}`, labelKey: `ui.icon.cat.${id}` }));

/** Palette tone of the tile when there is no thumbnail: the material's natural color (D2). */
const TINT_OF: Record<string, string> = {
  wood: TONES.clay[1],
  plant: TONES.grass[1],
  stone: TONES.pebble[1],
  metal: TONES.sky[1],
  cloth: TONES.lilac[1],
  glass: TONES.lagoon[1],
  clay: TONES.apricot[1],
  crystal: TONES.lavender[1],
  fiber: TONES.sprout[1],
  plank: TONES.clay[0],
  brick: TONES.apricot[2],
};

const CURRENCY_ICON: Record<CurrencyDef["role"], string> = { soft: "sikke", unlock: "ilham", premium: "inci" };

/** `res.raw.wood_01` -> `wood` (material icon name). */
const shortName = (id: string) => (id.split(".")[2] ?? id).replace(/_\d+$/, "");

/** The first Island Level threshold in the condition tree (hint for the locked silhouette); otherwise a generic "other requirement". */
function asGate(c: Condition | undefined): number | null {
  if (!c) return null;
  if (c.type === "as_gte") return c.value;
  if (c.type === "all" || c.type === "any") for (const x of c.of) {
    const n = asGate(x);
    if (n !== null) return n;
  }
  return null;
}

/** Building box stage: locked silhouette -> open box; if built, on the island or in storage. */
function buildingStatus(content: ContentDb, ref: string, def: BuildingDef, root: SaveRoot): ItemStatus {
  const ix = root.idTable.indexOf(ref);
  const st = ix < 0 ? undefined : root.buildings.find((b) => b.defIx === ix);
  if (st) {
    const placed = root.islands.some((i) => i.objects.some((o) => o[0] === st.objectUid));
    return { phase: placed ? "built" : "stored", gate: null };
  }
  const gates = [def.unlock, def.levels[0]?.requires].filter((c): c is Condition => c !== undefined);
  const failed = gates.find((c) => !conditions.evalCondition(root, c, content));
  if (!failed) return { phase: "ready", gate: null };
  const n = asGate(failed);
  return { phase: "locked", gate: n !== null ? { kind: "as", n } : { kind: "other" } };
}

/** Locked variant: progress ratio while locked (visual bar); if unlocked, whether it is "new" (unseen). The root and unlocked options carry no state. */
function variantStatus(content: ContentDb, ref: string, unlock: Condition, root: SaveRoot): ItemStatus {
  if (!conditions.evalCondition(root, unlock, content)) {
    const need = unlock.type === "progress_gte" ? unlock.value : 0;
    return { phase: "locked", gate: { kind: "progress", have: conditions.progressOf(root, 0), need } };
  }
  const ix = root.idTable.indexOf(ref);
  return { phase: "ready", gate: null, isNew: ix < 0 || !root.inventory.seenNew.includes(ix) };
}

const buildingSize = (def: BuildingDef): ItemSize => {
  const f = def.levels[0]?.spatial?.footprint;
  const area = f ? f.w * f.d : 9;
  return area <= 6 ? "small" : area <= 12 ? "medium" : "large";
};

export function buildCatalog(content: ContentDb): UiCatalog {
  const currencies: CurrencyEntry[] = [];
  for (const id of content.withPrefix("cur")) {
    const d = content.get<CurrencyDef>(id);
    if (!d) continue;
    const icon = CURRENCY_ICON[d.role];
    currencies.push({ id, role: d.role, icon, labelKey: `ui.icon.cur.${icon}`, a11yKey: `a11y.hud.${icon}` });
  }
  const order = { soft: 0, unlock: 1, premium: 2 };
  currencies.sort((a, b) => order[a.role] - order[b.role]);
  const soft = currencies.find((c) => c.role === "soft")?.id;

  const materials: MaterialEntry[] = content.withPrefix("res").flatMap((id) => {
    const d = content.get<ResourceDef>(id);
    if (!d) return [];
    const name = shortName(id);
    return [{ id, icon: `res.${name}`, nameKey: d.nameKey, tint: TINT_OF[name] ?? TONES.pebble[1] }];
  });

  const items: CatalogItem[] = content.withPrefix("deco").flatMap((ref) => {
    const d = content.get<DecoDef>(ref);
    if (!d) return [];
    const rcp = d.recipe && !d.free ? content.get<RecipeDef>(d.recipe) : undefined;
    const cost = [...(rcp?.inputs ?? []).map((i) => ({ id: i.id, n: i.n })), ...(rcp?.coin && soft ? [{ id: soft, n: rcp.coin }] : [])];
    return [{ ref, nameKey: d.nameKey, category: CATEGORY_OF[d.category] ?? "decor", tint: TINT_OF[d.material ?? ""] ?? TONES.clay[1], cost, kind: "deco" as const, ...(d.sizeClass ? { size: d.sizeClass } : {}), tone: (d.defaultColors?.[0] ?? 0) % 12, ...(d.variantOf ? { variantOf: d.variantOf } : {}), ...(d.variantOf && d.unlock ? { status: (root: SaveRoot) => variantStatus(content, ref, d.unlock!, root) } : {}), ...(Array.isArray(d.sourcePlan) ? { editable: true } : {}) }];
  });

  const buildings: CatalogItem[] = content.withPrefix("bld").flatMap((ref) => {
    const d = content.get<BuildingDef>(ref);
    if (!d || !Array.isArray(d.levels) || d.levels.length === 0) return [];
    const c0 = d.levels[0]!.cost;
    const cost = [...(c0?.materials ?? []).map((i) => ({ id: i.id, n: i.n })), ...(c0?.currencies ?? []).map((i) => ({ id: i.id, n: i.n }))];
    return [{ ref, nameKey: d.nameKey, category: "buildings", tint: TONES.apricot[1], cost, kind: "building" as const, size: buildingSize(d), status: (root: SaveRoot) => buildingStatus(content, ref, d, root) }];
  });

  return { categories: STRIP, items: [...buildings, ...items], currencies, materials };
}
