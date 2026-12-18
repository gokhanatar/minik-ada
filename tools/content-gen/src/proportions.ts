/**
 * Proportion checker (docs/35 §3.5, plan §6): measures the LOD0 bounding box of every decor / build part /
 * building recipe in meters and compares it with the expected range per category.
 *
 * 1 cell = 1 m = 16 U; character 1.20 m (2.5 heads), door 1.6 m, seat 0.35 m, table 0.55 m,
 * workbench 0.65 m, fence 0.55 m. The source of a range is written in the rule's `source` field:
 *  - "docs35": the docs/35 §3.5 table (locked; violation = error),
 *  - "urun": an extra range from the product owner (may be narrower than the docs range; violation = error),
 *  - "karakter": a reasonable subtype range relative to character height (1.20 m) (no number in the docs; violation = warning).
 * The measurement can be the bbox height, a sitting/surface marker or a fixed opening; every subtype
 * (bar stool, low coffee table, low lamp ...) is written out explicitly in the table, so no exception is silent.
 */
import { bounds, runRecipe, type Mesh, type Recipe } from "@minik/geo";

export const CHARACTER = { height: 1.2, head: 0.48, shoulder: 0.46 } as const;

export type Level = "error" | "warn";
export type Measure = "height" | "sit" | "surface" | "thickness" | "maxDim" | "span" | "opening";

export interface Rule {
  /** Rule name (report line). */
  name: string;
  match: (id: string) => boolean;
  measure: Measure;
  min: number;
  max: number;
  level: Level;
  source: "docs35" | "urun" | "karakter";
}

export interface Measured {
  /** Bounding box (m): width, height, depth. */
  w: number;
  h: number;
  d: number;
  sit?: number;
  surface?: number;
}

export interface Finding {
  id: string;
  rule: string;
  measure: Measure;
  value: number;
  min: number;
  max: number;
  level: Level;
  source: Rule["source"];
  /** Ratio to character height (value / 1.20 m). */
  rel: number;
  ok: boolean;
}

const part = (id: string, i: 1 | 2): string => id.split(".")[i] ?? "";
const nameOf = (id: string): string => part(id, 2).replace(/_\d+$/, "");
const cat = (id: string): string => part(id, 1);
const isDeco = (id: string): boolean => id.startsWith("deco.");
const inCat = (c: string, pred: (name: string) => boolean = () => true) => (id: string): boolean => isDeco(id) && cat(id) === c && pred(nameOf(id));
const not = (...names: string[]) => (n: string): boolean => !names.includes(n);

const TABLES = ["table", "cafe_round_table", "picnic_long_table", "log_table", "dining_table", "writing_desk", "work_bench"];
const COUNTERS = ["kitchen_counter", "lemonade_stand"];
const LOW_TABLES = ["low_coffee_table", "round_side_table", "barrel_side_table"];
const SHELVES = ["garden_shelf", "open_bookshelf"];
const STREET_LAMPS = ["street_lamp", "twin_street_lamp"];
const TALL_LAMPS = ["bamboo_torch", "hanging_lantern_post", "hook_paper_lantern", "string_lights"];
const BIG_TREES = ["oak_tree", "willow_tree"];
const HEDGES = ["box_hedge", "flower_hedge"];
const POTS = ["pot", "clay_planter", "wood_planter", "cactus_pot", "herb_crate"];
const FRAMES = ["garden_swing_seat", "tropical_hammock"];

/**
 * Rule table. An ID can match several rules (e.g. every seat matches both the sitting height and the
 * upper limit). Lower bound for all decor: the smallest holdable object is 0.25 m (docs/35 §3.5).
 */
export const RULES: readonly Rule[] = [
  // Seats
  { name: "oturma yüksekliği", match: inCat("seat", not("bar_stool")), measure: "sit", min: 0.3, max: 0.4, level: "error", source: "docs35" },
  { name: "bar taburesi oturma", match: inCat("seat", (n) => n === "bar_stool"), measure: "sit", min: 0.55, max: 0.8, level: "warn", source: "karakter" },
  { name: "oturak üst sınırı", match: inCat("seat", not(...FRAMES)), measure: "height", min: 0.25, max: 1.0, level: "warn", source: "karakter" },
  // Tables
  { name: "masa yüksekliği", match: inCat("table", (n) => TABLES.includes(n)), measure: "surface", min: 0.5, max: 0.6, level: "error", source: "docs35" },
  { name: "tezgah yüksekliği", match: inCat("table", (n) => COUNTERS.includes(n)), measure: "surface", min: 0.6, max: 0.7, level: "error", source: "docs35" },
  { name: "alçak sehpa", match: inCat("table", (n) => LOW_TABLES.includes(n)), measure: "surface", min: 0.3, max: 0.65, level: "warn", source: "karakter" },
  { name: "raf yüksekliği", match: inCat("table", (n) => SHELVES.includes(n)), measure: "height", min: 0.9, max: 1.3, level: "warn", source: "karakter" },
  // Fences, walls, hedges
  { name: "çit yüksekliği", match: inCat("fence", not(...HEDGES)), measure: "height", min: 0.45, max: 0.7, level: "error", source: "docs35" },
  { name: "çalı çit yüksekliği", match: inCat("fence", (n) => HEDGES.includes(n)), measure: "height", min: 0.4, max: 0.9, level: "error", source: "docs35" },
  // Lighting
  { name: "sokak lambası", match: inCat("light", (n) => STREET_LAMPS.includes(n)), measure: "height", min: 1.6, max: 2.2, level: "error", source: "docs35" },
  { name: "yüksek lamba / meşale", match: inCat("light", (n) => TALL_LAMPS.includes(n)), measure: "height", min: 1.6, max: 2.6, level: "error", source: "urun" },
  { name: "alçak lamba", match: inCat("light", (n) => !STREET_LAMPS.includes(n) && !TALL_LAMPS.includes(n)), measure: "height", min: 0.15, max: 1.0, level: "warn", source: "karakter" },
  // Plants
  { name: "küçük ağaç", match: (id) => isDeco(id) && /_tree$/.test(nameOf(id)) && !BIG_TREES.includes(nameOf(id)), measure: "height", min: 1.8, max: 2.4, level: "error", source: "urun" },
  { name: "büyük ağaç", match: (id) => isDeco(id) && BIG_TREES.includes(nameOf(id)), measure: "height", min: 3.0, max: 4.0, level: "error", source: "urun" },
  { name: "çalı", match: (id) => isDeco(id) && cat(id) === "plant" && (nameOf(id) === "bush" || /_bush$/.test(nameOf(id))), measure: "height", min: 0.4, max: 0.9, level: "error", source: "docs35" },
  { name: "çiçek", match: (id) => isDeco(id) && cat(id) === "plant" && (nameOf(id) === "flower" || /_bed$/.test(nameOf(id))), measure: "height", min: 0.2, max: 0.6, level: "error", source: "urun" },
  { name: "saksı / jardinyer", match: inCat("plant", (n) => POTS.includes(n)), measure: "height", min: 0.3, max: 1.0, level: "warn", source: "karakter" },
  // Nature, floor tiles, rugs
  { name: "yol karosu", match: inCat("path"), measure: "height", min: 0.02, max: 0.12, level: "warn", source: "karakter" },
  { name: "halı kalınlığı", match: inCat("rug"), measure: "height", min: 0.01, max: 0.1, level: "warn", source: "karakter" },
  { name: "doğa nesnesi", match: inCat("nature"), measure: "height", min: 0.1, max: 1.0, level: "warn", source: "karakter" },
  // Items, signs, play, statues, water
  { name: "tabela / direk", match: inCat("sign"), measure: "height", min: 0.6, max: 2.4, level: "warn", source: "karakter" },
  { name: "posta kutusu", match: inCat("play", (n) => n === "mailbox"), measure: "height", min: 0.8, max: 1.05, level: "warn", source: "karakter" },
  { name: "heykel", match: inCat("statue"), measure: "height", min: 0.4, max: 1.1, level: "warn", source: "karakter" },
  { name: "köprü", match: inCat("bridge"), measure: "height", min: 0.4, max: 1.0, level: "warn", source: "karakter" },
  { name: "şemsiye", match: inCat("prop", (n) => n === "umbrella"), measure: "height", min: 1.6, max: 2.2, level: "warn", source: "karakter" },
  { name: "küçük eşya", match: inCat("prop", not("umbrella", "lifebuoy_post", "flower_cart")), measure: "height", min: 0.1, max: 1.0, level: "warn", source: "karakter" },
  { name: "kuyu / çeşme", match: inCat("water", (n) => n === "well"), measure: "height", min: 1.2, max: 2.2, level: "warn", source: "karakter" },
  // Every decor item: the smallest holdable object (coverings are cell-sized).
  { name: "en küçük nesne", match: (id) => isDeco(id) && !["path", "rug"].includes(cat(id)), measure: "maxDim", min: 0.25, max: 4.0, level: "error", source: "docs35" },
  // Build parts
  { name: "kapı yüksekliği", match: (id) => /^part.open.door/.test(id), measure: "height", min: 1.5, max: 1.7, level: "error", source: "docs35" },
  { name: "kapı açıklığı", match: (id) => id.startsWith("part.wall.door"), measure: "opening", min: 1.5, max: 1.7, level: "error", source: "docs35" },
  { name: "pencere alt kotu", match: (id) => id.startsWith("part.wall.window"), measure: "opening", min: 0.6, max: 0.8, level: "error", source: "docs35" },
  { name: "kat yüksekliği", match: (id) => /^part\.wall\.(plain|corner|door|window)_/.test(id), measure: "height", min: 1.8, max: 2.2, level: "error", source: "docs35" },
  { name: "duvar kalınlığı", match: (id) => /^part\.wall\.(plain|door|window)_/.test(id), measure: "thickness", min: 0.2, max: 0.3, level: "error", source: "docs35" },
  { name: "yapı çiti", match: (id) => /^part\.fence\.(panel|gate)_/.test(id), measure: "height", min: 0.45, max: 0.7, level: "error", source: "docs35" },
];

/**
 * Fixed openings: door/window wall parts do not expose the opening (it cannot be measured from the mesh); the values
 * mirror the constants in the recipe (part.wall.door_01: min(24 U, hgt - 8 U); window_01: sill level 12 U).
 */
function openingOf(id: string, p: Readonly<Record<string, number>>): number | undefined {
  if (id.startsWith("part.wall.door")) return Math.min(24, (p["hgt"] ?? 32) - 8) / 16;
  if (id.startsWith("part.wall.window")) return 12 / 16;
  return undefined;
}

/** Measurement from a built mesh (meters): bounding box + sitting / surface markers. */
export function measureMesh(recipeId: string, mesh: Mesh): Measured {
  const b = bounds(mesh);
  const sit = mesh.marks.find((k) => k.kind === "interaction" && k.data?.["kind"] === "sit");
  const surf = mesh.marks.find((k) => k.kind === "surface");
  const out: Measured = { w: b.max[0] - b.min[0], h: b.max[1] - b.min[1], d: b.max[2] - b.min[2] };
  if (sit) out.sit = sit.pos[1];
  // For a table/workbench without a surface marker, top surface = box top.
  if (surf) out.surface = surf.pos[1];
  else if (cat(recipeId) === "table") out.surface = out.h;
  return out;
}

/** Builds the recipe at LOD0 and measures it. */
export function measure(recipe: Recipe, params: Readonly<Record<string, number>> = {}): Measured {
  return measureMesh(recipe.id, runRecipe(recipe, params, 0).mesh);
}

const EPS = 1e-6;

function valueOf(rule: Rule, id: string, m: Measured, params: Readonly<Record<string, number>>): number | undefined {
  switch (rule.measure) {
    case "height":
      return m.h;
    case "sit":
      return m.sit;
    case "surface":
      return m.surface;
    case "thickness":
      return Math.min(m.w, m.d);
    case "maxDim":
      return Math.max(m.w, m.h, m.d);
    case "span":
      return Math.max(m.w, m.d);
    case "opening":
      return openingOf(id, params);
  }
}

/** A single recipe + parameters: the finding of every matching rule (in-range ones are `ok: true`). */
export function auditRecipe(recipe: Recipe, params: Readonly<Record<string, number>> = {}, measured?: Measured): Finding[] {
  const id = recipe.id;
  const rules = RULES.filter((r) => r.match(id));
  if (rules.length === 0) return [];
  const m = measured ?? measure(recipe, params);
  const out: Finding[] = [];
  for (const r of rules) {
    const v = valueOf(r, id, m, params);
    if (v === undefined) {
      out.push({ id, rule: r.name, measure: r.measure, value: Number.NaN, min: r.min, max: r.max, level: r.level, source: r.source, rel: Number.NaN, ok: false });
      continue;
    }
    out.push({ id, rule: r.name, measure: r.measure, value: v, min: r.min, max: r.max, level: r.level, source: r.source, rel: v / CHARACTER.height, ok: v >= r.min - EPS && v <= r.max + EPS });
  }
  return out;
}

/** Variant filter: a parameter set that is out of range at error level is not generated. */
export function violatesError(recipe: Recipe, params: Readonly<Record<string, number>>): boolean {
  return auditRecipe(recipe, params).some((f) => !f.ok && f.level === "error");
}

/** Building: level 1 bbox <= 3.0 m, level 5 bbox <= 7.0 m (docs/35 §3.5 cap; the bbox includes the roof). */
export function auditBuilding(recipe: Recipe): Finding[] {
  const out: Finding[] = [];
  for (const [stage, max, name] of [[1, 3.0, "L1 tavan"], [5, 7.0, "L5 tavan"]] as const) {
    const m = measure(recipe, { stage });
    out.push({ id: recipe.id, rule: name, measure: "height", value: m.h, min: 0.5, max, level: "error", source: "docs35", rel: m.h / CHARACTER.height, ok: m.h <= max + EPS && m.h >= 0.5 });
  }
  return out;
}

export function auditAll(recipes: readonly Recipe[]): Finding[] {
  const out: Finding[] = [];
  for (const r of recipes) {
    if (r.id.startsWith("bld.")) out.push(...auditBuilding(r));
    else if (r.id.startsWith("deco.") || r.id.startsWith("part.")) out.push(...auditRecipe(r));
  }
  return out;
}

const f2 = (n: number): string => (Number.isFinite(n) ? n.toFixed(2) : "yok");

/** Readable report: violations first (errors, warnings), then a summary. With `all`, passing ones are listed too. */
export function formatReport(findings: readonly Finding[], all = false): string {
  const bad = findings.filter((f) => !f.ok);
  const lines: string[] = [];
  const rows = all ? findings : bad;
  for (const f of rows) {
    const tag = f.ok ? "ok   " : f.level === "error" ? "HATA " : "UYARI";
    lines.push(`${tag} ${f.id.padEnd(44)} ${f.rule.padEnd(24)} ${f2(f.value)} m  [${f2(f.min)}..${f2(f.max)}]  karakter x${f2(f.rel)}  (${f.source})`);
  }
  const errors = bad.filter((f) => f.level === "error").length;
  const warns = bad.length - errors;
  lines.push(`oran denetimi: ${findings.length} ölçüm, ${errors} hata, ${warns} uyarı`);
  return lines.join("\n");
}
