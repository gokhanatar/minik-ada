/**
 * Variant plan: from a base recipe's parameter grid + color channel axis, generates the list of candidates to
 * try in order (docs/16 family / option). Pure and deterministic: the same recipe gives the same order.
 *
 * Axes: (1) shape parameters (height, length, form, count, accessory), (2) the recipe's own `tone`
 * parameter (pattern / accent color), (3) recoloring the dominant tone channel. Single moves come first,
 * alternating between axes, then shape x color combinations. A candidate with no visual effect
 * (same mesh digest), a proportion error or over the triangle budget is never generated.
 */
import { dominantTones, resolveParams, runRecipe, TRI_BUDGET, type Mesh, type Recipe } from "@minik/geo";
import { auditRecipe, measureMesh } from "../proportions";
import { axisFor, TONE_TR } from "./labels";

export interface Planned {
  /** Parameters that differ from the base default (deviations only). */
  params: Record<string, number>;
  /** Recolored channel tone (palette column); the mesh's own tone if absent. */
  color?: number;
  /** Name parts (adjectives), in order. */
  labels: string[];
  /** Mesh digest of the shape / tone move (colorless); the same digest + color is not repeated. */
  hash: string;
  /** The dominant tone column the mesh was baked with. */
  baked: number;
}

/** Recolor tones by material (palette column, TONES order). The player can already paint any object; these are ready-made options. */
const RECOLOR: Record<string, readonly number[]> = {
  wood: [1, 2, 0, 7, 5, 8, 11, 9],
  stone: [10, 1, 7, 5, 8, 3, 9, 2],
  metal: [7, 5, 0, 2, 8, 11, 6, 9],
  fabric: [0, 7, 5, 2, 9, 8, 6, 1],
  plant: [3, 5, 2, 0, 9, 1, 6, 8],
  clay: [1, 0, 7, 5, 2, 8, 11, 9],
  glass: [7, 6, 5, 9, 2, 0, 8, 1],
  paper: [0, 2, 7, 5, 9, 1, 6, 8],
};

const MAX_CANDIDATES = 48;

export interface Plan {
  /** Number of single shape + tone moves (family richness). */
  singles: number;
  /** Candidates to try in order (lazy). */
  candidates(): Generator<Planned>;
}

interface Single {
  params: Record<string, number>;
  labels: string[];
  hash: string;
  /** The dominant tone column of the move's mesh. */
  dom: number;
}

const rangeOf = (s: { min: number; max: number; step: number }): number[] => {
  const out: number[] = [];
  for (let v = s.min; v <= s.max; v += s.step) out.push(v);
  return out;
};

/** Move order: the value farthest from the default first (the most distinguishable). */
const byDistance = (values: number[], dflt: number): number[] => [...values].sort((a, b) => Math.abs(b - dflt) - Math.abs(a - dflt) || a - b);

function ok(recipe: Recipe, params: Record<string, number>, mesh: Mesh, tris: number): boolean {
  if (tris === 0 || tris > TRI_BUDGET[recipe.sizeClass]) return false;
  return !auditRecipe(recipe, params, measureMesh(recipe.id, mesh)).some((f) => !f.ok && f.level === "error");
}

export function planVariants(recipe: Recipe, material: string, category: string): Plan {
  const [, , rawName] = recipe.id.split(".");
  const name = (rawName ?? "").replace(/_\d+$/, "");
  const base = resolveParams(recipe, {});
  const baseRun = runRecipe(recipe, {}, 0);
  const baseDom = dominantTones(baseRun.mesh, 3);
  const seen = new Set<string>([baseRun.hash]);

  const shapeLists: Single[][] = [];
  const toneList: Single[] = [];
  const usedTone = new Set<number>(baseDom.slice(0, 1));

  for (const [param, spec] of Object.entries(recipe.params)) {
    const values = rangeOf(spec);
    const dflt = base[param]!;
    if (param === "tone") {
      for (const v of byDistance(values, dflt)) {
        if (v === dflt) continue;
        const params = { [param]: v };
        const run = runRecipe(recipe, params, 0);
        if (seen.has(run.hash) || !ok(recipe, params, run.mesh, run.tris)) continue;
        const dom = dominantTones(run.mesh, 3);
        const fresh = dom.find((x) => !baseDom.includes(x)) ?? (dom[0] !== baseDom[0] ? dom[0] : undefined);
        if (fresh === undefined || usedTone.has(fresh)) continue;
        seen.add(run.hash);
        usedTone.add(fresh);
        toneList.push({ params, labels: [TONE_TR[fresh]!], hash: run.hash, dom: dom[0]! });
      }
      continue;
    }
    const axis = axisFor(name, category, param, values);
    if (!axis) continue;
    const list: Single[] = [];
    for (const v of byDistance(values, dflt)) {
      if (v === dflt) continue;
      const label = axis.labelOf(v);
      if (!label) continue;
      const params = { [param]: v };
      const run = runRecipe(recipe, params, 0);
      if (seen.has(run.hash) || !ok(recipe, params, run.mesh, run.tris)) continue;
      seen.add(run.hash);
      list.push({ params, labels: [label], hash: run.hash, dom: dominantTones(run.mesh, 1)[0]! });
    }
    if (list.length) shapeLists.push(list);
  }

  // Shape moves alternate between parameters.
  const shapes: Single[] = [];
  for (let i = 0; shapes.length < shapeLists.reduce((n, l) => n + l.length, 0); i++) for (const l of shapeLists) if (l[i]) shapes.push(l[i]!);

  const palette = (RECOLOR[material] ?? RECOLOR["plant"]!).filter((c) => !usedTone.has(c));

  return {
    singles: shapes.length + toneList.length,
    *candidates() {
      let n = 0;
      // 1) single moves: shape, tone, color in rotation
      const colorSingles: Planned[] = palette.map((c) => ({ params: {}, color: c, labels: [TONE_TR[c]!], hash: baseRun.hash, baked: baseDom[0]! }));
      const shapeSingles: Planned[] = shapes.map((s) => ({ params: s.params, labels: s.labels, hash: s.hash, baked: s.dom }));
      const toneSingles: Planned[] = toneList.map((s) => ({ params: s.params, labels: s.labels, hash: s.hash, baked: s.dom }));
      const lists = [shapeSingles, toneSingles, colorSingles];
      for (let i = 0; lists.some((l) => i < l.length); i++) {
        for (const l of lists) {
          const p = l[i];
          if (p && n++ < MAX_CANDIDATES) yield p;
        }
      }
      // 2) combinations: shape / tone move x color (the color must differ from the move's own dominant tone)
      for (const c of palette) {
        for (const s of [...shapeSingles, ...toneSingles]) {
          if (s.baked === c || n >= MAX_CANDIDATES) continue;
          n++;
          yield { params: s.params, color: c, labels: [...s.labels, TONE_TR[c]!], hash: s.hash, baked: s.baked };
        }
      }
    },
  };
}

/** Grapheme count (same measure as i18n `graphemeLength`). */
export function graphemes(s: string): number {
  return [...new Intl.Segmenter("tr", { granularity: "grapheme" }).segment(s)].length;
}

const lowerTr = (s: string): string => s.toLocaleLowerCase("tr");
const upperFirst = (s: string): string => s.charAt(0).toLocaleUpperCase("tr") + s.slice(1);

/** "<Adjective> <adjective> <family name>" at most `max` graphemes; if it does not fit, drops the family name's leading words in turn. */
export function composeName(labels: readonly string[], baseName: string, max = 20): string | null {
  const adj = labels.map((l, i) => (i === 0 ? l : lowerTr(l))).join(" ");
  const words = lowerTr(baseName).split(" ");
  for (let i = 0; i < words.length; i++) {
    const full = `${adj} ${words.slice(i).join(" ")}`;
    if (graphemes(full) <= max) return upperFirst(full);
  }
  return null;
}
