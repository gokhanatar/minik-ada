import type { StandardMaterial } from "@babylonjs/core/Materials/standardMaterial.js";
import { resolveParams, runRecipe, type Mesh as GeoMesh } from "@minik/geo";
import { GhostView, M_PER_U, type TransformU } from "@minik/render";
import type { SaveRoot } from "@minik/schema";
import type { GameContext } from "../../app/context";
import { recipeSource } from "../../scene/recipes";

/**
 * Upgrade preview (docs/11 §3.5 PREVIEW): the silhouette of the next level stands above the building as a ghost
 * and alternates with the current building at 1.5 s intervals (static with reduced motion,
 * building in place). Driven by the frame hook; no timers. The camera frames the building.
 */

const PHASE_S = 1.5;

interface GeoRef {
  recipe: string;
  params?: Record<string, number>;
}
interface LevelLike {
  geo?: GeoRef;
  spatial?: { visualBounds?: { size: number[] } };
}
interface DefLike {
  levels?: LevelLike[];
  specializations?: { key: string; geoParams?: Record<string, number> }[];
}

const cache = new Map<string, GeoMesh>();

/** Silhouette mesh of the level (and specialization); null if there is no recipe. */
export function levelMesh(ctx: GameContext, id: string, level: number, spec: string | null): GeoMesh | null {
  const def = ctx.content.get<DefLike>(id);
  const geo = def?.levels?.[level - 1]?.geo;
  const recipe = geo ? recipeSource.recipe(geo.recipe) : undefined;
  if (!geo || !recipe) return null;
  const given = { ...(geo.params ?? {}), ...(spec ? (def?.specializations?.find((s) => s.key === spec)?.geoParams ?? {}) : {}) };
  const params = resolveParams(recipe, given);
  const key = `${recipe.id}:${JSON.stringify(params)}`;
  let m = cache.get(key);
  if (!m) {
    try {
      m = runRecipe(recipe, params, 1).mesh;
    } catch {
      return null;
    }
    cache.set(key, m);
  }
  return m;
}

export class UpgradePreview {
  private readonly ghost: GhostView;
  private uid: number | null = null;
  private clock = 0;
  private hidden = false;

  constructor(private readonly ctx: GameContext) {
    const palette = (ctx.scene.getMaterialByName("palette") as StandardMaterial | null)?.diffuseTexture ?? null;
    this.ghost = new GhostView(ctx.scene, palette, null);
  }

  private tuple(root: SaveRoot, uid: number) {
    for (const isl of root.islands) {
      const o = isl.objects.find((x) => x[0] === uid);
      if (o) return o;
    }
    return undefined;
  }

  /** Frames the building and shows the next level's ghost; if the ghost cannot be built, only the framing. */
  show(uid: number, id: string, nextLevel: number, spec: string | null): void {
    const root = this.ctx.store.getRoot();
    const o = this.tuple(root, uid);
    if (!o) return;
    this.hide();
    const radius = Math.max(3, ((this.ctx.content.get<DefLike>(id)?.levels?.[nextLevel - 1]?.spatial?.visualBounds?.size ?? [48, 32, 48]).slice(0, 3).reduce((a, b) => Math.max(a, b), 0) * M_PER_U) / 1.6);
    this.ctx.rig.focus(o[2] * M_PER_U, (o[3] + 8) * M_PER_U, o[4] * M_PER_U, radius);
    const mesh = levelMesh(this.ctx, id, nextLevel, spec);
    if (!mesh) return;
    const t: TransformU = { pos: [o[2], o[3], o[4]], yaw: o[5], scale: [o[7], o[8], o[9]] };
    this.ghost.reducedMotion = this.ctx.store.getRoot().player.settings.reducedMotion;
    this.ghost.show(mesh, t);
    this.uid = uid;
    this.clock = 0;
    this.hidden = false;
  }

  /** Frame hook: the ghost and the building alternate. */
  tick(dt: number): void {
    if (this.uid === null) return;
    this.ghost.update(dt);
    if (this.ghost.reducedMotion) return;
    this.clock += dt;
    const ghostPhase = Math.floor(this.clock / PHASE_S) % 2 === 0;
    if (ghostPhase === this.hidden) return;
    this.hidden = ghostPhase;
    this.ctx.objects.setHidden(this.uid, ghostPhase);
  }

  hide(): void {
    if (this.uid !== null) this.ctx.objects.setHidden(this.uid, false);
    this.uid = null;
    this.hidden = false;
    this.ghost.hide();
  }

  dispose(): void {
    this.hide();
    this.ghost.dispose();
  }
}
