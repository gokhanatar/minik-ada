import type { ContentLookup } from "@minik/core";
import { paint, resolveParams, roundedBox, runRecipe, stand, toneColor, type Detail, type Mesh as GeoMesh, type Recipe } from "@minik/geo";
import { M_PER_U } from "./coords";
import { meshCacheKey, MeshCache } from "./mesh-cache";

/**
 * Tanım -> görünür mesh. Render varlık yolunu bilmez: reçeteler `RecipeSource` ile enjekte
 * edilir (oyunda `assets/src/*.geo.ts` derleme zamanında toplanır). Reçetesi olmayan tanım
 * yumuşak kutu yer tutucusuyla çizilir (docs/00 §7.7 "yer tutucu = kutu silüeti").
 */

export interface RecipeSource {
  recipe(id: string): Recipe | undefined;
}

interface GeoRef {
  recipe: string;
  params?: Record<string, number>;
}
interface VisualDef {
  geo?: GeoRef;
  spatial?: { visualBounds?: { min: number[]; size: number[] } };
  levels?: { geo?: GeoRef; spatial?: { visualBounds?: { min: number[]; size: number[] } } }[];
}

export interface Visual {
  recipeId: string | null;
  params: Record<string, number>;
  /** Yer tutucu kutu (U): reçete yoksa. */
  bounds: { min: number[]; size: number[] } | null;
}

export function resolveVisual(content: ContentLookup, ref: string): Visual | null {
  const def = content.get<VisualDef>(ref);
  if (!def) return null;
  const geo = def.geo ?? def.levels?.[0]?.geo;
  const vb = def.spatial?.visualBounds ?? def.levels?.[0]?.spatial?.visualBounds ?? null;
  return { recipeId: geo?.recipe ?? null, params: geo?.params ?? {}, bounds: vb };
}

export function placeholderMesh(bounds: { min: number[]; size: number[] } | null): GeoMesh {
  const w = Math.max(0.1, (bounds?.size[0] ?? 16) * M_PER_U);
  const h = Math.max(0.1, (bounds?.size[1] ?? 16) * M_PER_U);
  const d = Math.max(0.1, (bounds?.size[2] ?? 16) * M_PER_U);
  const cx = bounds ? (bounds.min[0]! + bounds.size[0]! / 2) * M_PER_U : 0;
  const cz = bounds ? (bounds.min[2]! + bounds.size[2]! / 2) * M_PER_U : 0;
  return stand(paint(roundedBox([w, h, d], Math.min(w, h, d) * 0.2, { detail: 2 }), toneColor("pebble", 2)), [cx, 0, cz]);
}

/** Tanım + ayrıntı -> önbellekli mesh. Parametreler reçete varsayılanlarına çözülür (anahtar kararlı). */
export class VisualLibrary {
  readonly cache = new MeshCache<GeoMesh>(1024);
  private readonly visuals = new Map<string, Visual | null>();

  constructor(
    private readonly content: ContentLookup,
    private readonly recipes: RecipeSource,
  ) {}

  visual(ref: string): Visual | null {
    let v = this.visuals.get(ref);
    if (v === undefined) {
      v = resolveVisual(this.content, ref);
      this.visuals.set(ref, v);
    }
    return v;
  }

  mesh(ref: string, detail: Detail): GeoMesh {
    const v = this.visual(ref);
    const recipe = v?.recipeId ? this.recipes.recipe(v.recipeId) : undefined;
    if (!v || !recipe) return this.cache.get(meshCacheKey(`placeholder:${ref}`, undefined, 2), () => placeholderMesh(v?.bounds ?? null));
    const params = resolveParams(recipe, v.params);
    return this.cache.get(meshCacheKey(recipe.id, params, detail), () => {
      try {
        return runRecipe(recipe, params, detail).mesh;
      } catch {
        return placeholderMesh(v.bounds);
      }
    });
  }
}
