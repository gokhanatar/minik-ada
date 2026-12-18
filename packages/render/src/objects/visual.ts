import type { ContentLookup } from "@minik/core";
import { bounds, paint, resolveParams, roundedBox, runRecipe, stand, toneColor, translate, type Detail, type Mesh as GeoMesh, type Recipe } from "@minik/geo";
import { JOIN_PARAM, JOIN_SINGLE, joinOffset, type JoinShape } from "./autojoin";
import { M_PER_U } from "./coords";
import { genericJoin } from "./join-generic";
import { meshCacheKey, MeshCache } from "./mesh-cache";

/**
 * Definition -> visible mesh. Render does not know the asset path: recipes are injected via
 * `RecipeSource` (in the game, `assets/src/*.geo.ts` are collected at build time). A definition
 * without a recipe is drawn with a soft box placeholder (docs/00 §7.7 "placeholder = box silhouette").
 */

export interface RecipeSource {
  recipe(id: string): Recipe | undefined;
  /** Extension: creation refs (`-<id>`) resolve to baked meshes (render/creation). */
  creations?: CreationSource | null;
}

/** Creation ref: `ref = -creationId` in the island object record, `-<id>` as a string. */
export const CREATION_REF_RE = /^-\d+$/;
export const isCreationRef = (ref: string): boolean => CREATION_REF_RE.test(ref);

/** Baked creation source (relative to the creation pivot, m). undefined if baking has not finished. */
export interface CreationSource {
  creationMesh(ref: string, detail: Detail): GeoMesh | undefined;
}

/** Ref string of an island object record: a content ID or `-<id>` (creation). */
export function tupleRef(root: { idTable: readonly string[] }, t: readonly number[]): string | undefined {
  const ix = t[1]!;
  return ix < 0 ? String(ix) : root.idTable[ix];
}

interface GeoRef {
  recipe: string;
  params?: Record<string, number>;
}
interface VisualDef {
  geo?: GeoRef;
  spatial?: { visualBounds?: { min: number[]; size: number[] } };
  levels?: { geo?: GeoRef; spatial?: { visualBounds?: { min: number[]; size: number[] } } }[];
  specializations?: { key: string; geoParams?: Record<string, number> }[];
}

/** The building's actual look: level (1..) and specialty key; comes from `BuildingState` in the save. */
export interface BuildingLook {
  level: number;
  spec?: string | undefined;
}

export interface Visual {
  recipeId: string | null;
  params: Record<string, number>;
  /** Placeholder box (U): when there is no recipe. */
  bounds: { min: number[]; size: number[] } | null;
}

export function resolveVisual(content: ContentLookup, ref: string, look?: BuildingLook): Visual | null {
  const def = content.get<VisualDef>(ref);
  if (!def) return null;
  const levels = def.levels;
  // Building: the geo of the built level (+ the specialty's geo parameters); if the level has no geo, level 1's.
  const lv = levels && levels.length > 0 ? levels[Math.min(Math.max(look?.level ?? 1, 1), levels.length) - 1] : undefined;
  const geo = def.geo ?? lv?.geo ?? levels?.[0]?.geo;
  const vb = def.spatial?.visualBounds ?? lv?.spatial?.visualBounds ?? levels?.[0]?.spatial?.visualBounds ?? null;
  const specParams = look?.spec ? def.specializations?.find((s) => s.key === look.spec)?.geoParams : undefined;
  return { recipeId: geo?.recipe ?? null, params: specParams ? { ...(geo?.params ?? {}), ...specParams } : (geo?.params ?? {}), bounds: vb };
}

export function placeholderMesh(bounds: { min: number[]; size: number[] } | null): GeoMesh {
  const w = Math.max(0.1, (bounds?.size[0] ?? 16) * M_PER_U);
  const h = Math.max(0.1, (bounds?.size[1] ?? 16) * M_PER_U);
  const d = Math.max(0.1, (bounds?.size[2] ?? 16) * M_PER_U);
  const cx = bounds ? (bounds.min[0]! + bounds.size[0]! / 2) * M_PER_U : 0;
  const cz = bounds ? (bounds.min[2]! + bounds.size[2]! / 2) * M_PER_U : 0;
  return stand(paint(roundedBox([w, h, d], Math.min(w, h, d) * 0.2, { detail: 2 }), toneColor("pebble", 2)), [cx, 0, cz]);
}

/** Definition + detail -> cached mesh. Parameters resolve to the recipe defaults (stable key). */
export class VisualLibrary {
  readonly cache = new MeshCache<GeoMesh>(1024);
  private readonly visuals = new Map<string, Visual | null>();
  private creations: CreationSource | null;

  constructor(
    private readonly content: ContentLookup,
    private readonly recipes: RecipeSource,
  ) {
    this.creations = recipes.creations ?? null;
  }

  setCreations(src: CreationSource | null): void {
    this.creations = src;
  }

  visual(ref: string, look?: BuildingLook): Visual | null {
    const key = look ? `${ref}@${look.level}:${look.spec ?? ""}` : ref;
    let v = this.visuals.get(key);
    if (v === undefined) {
      v = resolveVisual(this.content, ref, look);
      this.visuals.set(key, v);
    }
    return v;
  }

  /** Whether the recipe knows this parameter (e.g. `join` for automatic corner joining). */
  hasParam(ref: string, name: string): boolean {
    const v = this.visual(ref);
    const recipe = v?.recipeId ? this.recipes.recipe(v.recipeId) : undefined;
    return !!recipe && name in recipe.params;
  }

  /** `extra`: derived view parameters (join shape); keys unknown to the recipe are ignored. */
  mesh(ref: string, detail: Detail, extra?: Readonly<Record<string, number>>, look?: BuildingLook): GeoMesh {
    if (isCreationRef(ref)) return this.creations?.creationMesh(ref, detail) ?? this.cache.get(meshCacheKey("placeholder:creation", undefined, 2), () => placeholderMesh(null));
    const v = this.visual(ref, look);
    const recipe = v?.recipeId ? this.recipes.recipe(v.recipeId) : undefined;
    if (!v || !recipe) return this.cache.get(meshCacheKey(`placeholder:${ref}`, undefined, 2), () => placeholderMesh(v?.bounds ?? null));
    let given = v.params;
    if (extra) {
      given = { ...v.params };
      for (const [k, n] of Object.entries(extra)) if (k in recipe.params) given[k] = n;
    }
    const params = resolveParams(recipe, given);
    return this.cache.get(meshCacheKey(recipe.id, params, detail), () => {
      try {
        return runRecipe(recipe, params, detail).mesh;
      } catch {
        return placeholderMesh(v.bounds);
      }
    });
  }

  /** Automatic join shape (docs/16 §3.6): the recipe's `join` parameter, with arms set at the cell center. */
  joinMesh(ref: string, detail: Detail, shape: JoinShape, halfLenM: number): GeoMesh {
    if (shape === JOIN_SINGLE) return this.mesh(ref, detail);
    if (!this.hasParam(ref, JOIN_PARAM)) {
      // Family whose recipe does not know `join`: the shape is derived from the straight piece.
      return this.cache.get(meshCacheKey(`gjoin:${ref}`, { shape, half: Math.round(halfLenM * 1000) }, detail), () => {
        const m = genericJoin(this.mesh(ref, detail), shape);
        const [dx, dz] = joinOffset(shape, bounds(m), halfLenM);
        return dx === 0 && dz === 0 ? m : translate(m, [dx, 0, dz]);
      });
    }
    return this.cache.get(meshCacheKey(`join:${ref}`, { shape, half: Math.round(halfLenM * 1000) }, detail), () => {
      const m = this.mesh(ref, detail, { [JOIN_PARAM]: shape });
      const [dx, dz] = joinOffset(shape, bounds(m), halfLenM);
      return dx === 0 && dz === 0 ? m : translate(m, [dx, 0, dz]);
    });
  }
}
