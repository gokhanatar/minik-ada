/**
 * Deriving space definitions from building recipes (docs/48 §3.4) and silhouette measurement (docs/35 S20,
 * docs/48 V-B03). Shared by `gen-buildings.ts` and the building tests.
 */
import { readdirSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import {
  bounds,
  buildRecipe,
  createCtx,
  deriveCollision,
  resolveParams,
  translate,
  voxelize,
  U_PER_M,
  type BoxU,
  type Mesh,
  type MarkU,
  type Recipe,
} from "@minik/geo";
import { LOTS, type BuildingId, type LotInfo } from "../../../assets/src/bld._parts";

const here = dirname(fileURLToPath(import.meta.url));
export const ASSETS_DIR = join(here, "..", "..", "..", "assets", "src");

/** The 16 buildings of 1.0 (docs/10 §3.1); IDs are shared with the content definitions. */
export const BUILDING_IDS = Object.keys(LOTS) as BuildingId[];

export { LOTS, type BuildingId, type LotInfo };

/** docs/11 §3.1: 7 silhouettes per building. */
export const SILHOUETTES = [
  { key: "L1", stage: 1, spec: 0 },
  { key: "L2", stage: 2, spec: 0 },
  { key: "L3", stage: 3, spec: 0 },
  { key: "L4-A", stage: 4, spec: 1 },
  { key: "L4-B", stage: 4, spec: 2 },
  { key: "L5-A", stage: 5, spec: 1 },
  { key: "L5-B", stage: 5, spec: 2 },
] as const;

/** Consecutive pairs whose silhouette difference is checked (both specialization branches for L4/L5). */
export const SILHOUETTE_PAIRS = [
  ["L1", "L2"],
  ["L2", "L3"],
  ["L3", "L4-A"],
  ["L3", "L4-B"],
  ["L4-A", "L5-A"],
  ["L4-B", "L5-B"],
] as const;

export async function loadBuildingRecipes(): Promise<Map<string, Recipe>> {
  const out = new Map<string, Recipe>();
  const files = readdirSync(ASSETS_DIR)
    .filter((n) => n.startsWith("bld.") && n.endsWith(".geo.ts"))
    .sort();
  for (const f of files) {
    const mod = (await import(pathToFileURL(join(ASSETS_DIR, f)).href)) as { default: Recipe };
    out.set(mod.default.id, mod.default);
  }
  return out;
}

/** Runs the recipe without pivot correction (lot frame). */
function rawBuild(recipe: Recipe, params: Readonly<Record<string, number>>): Mesh {
  const p = resolveParams(recipe, params);
  return recipe.build(createCtx(recipe, 0), p);
}

/**
 * Collision without the courtyard paving (the paving is walked on). The pivot comes from the mesh with the courtyard; since the
 * paving is centered on the lot, both structures are in the same frame.
 */
export function collisionWithoutYard(recipe: Recipe, params: Readonly<Record<string, number>>): BoxU[] {
  const bare = bareMesh(recipe, params);
  if (bare.positions.length === 0) return [];
  return deriveCollision(bare).boxes;
}

/** Mesh without courtyard paving, in the pivot frame of the mesh with the courtyard. */
export function bareMesh(recipe: Recipe, params: Readonly<Record<string, number>>): Mesh {
  const withYard = bounds(rawBuild(recipe, { ...params, yard: 1 }));
  const t = [-(withYard.min[0] + withYard.max[0]) / 2, -withYard.min[1], -(withYard.min[2] + withYard.max[2]) / 2] as const;
  return translate(rawBuild(recipe, { ...params, yard: 0 }), t);
}

/**
 * The building's (courtyard-less) footprint: lot cells where a solid voxel column in the ground layer
 * (0.5 m above the courtyard) covers at least a quarter of the cell (docs/48 FOOTPRINT_CELL_FILL).
 */
export function groundCells(recipe: Recipe, params: Readonly<Record<string, number>>): number {
  const lot = LOTS[recipe.id as BuildingId];
  const bare = bareMesh(recipe, params);
  if (!lot || bare.positions.length === 0) return 0;
  const g = voxelize(bare);
  const col = (x: number, z: number) => {
    const ix = Math.floor((x - g.origin[0]) / g.size), iz = Math.floor((z - g.origin[2]) / g.size);
    if (ix < 0 || iz < 0 || ix >= g.n[0] || iz >= g.n[2]) return false;
    for (let iy = 0; iy < g.n[1]; iy++) {
      const y = g.origin[1] + (iy + 0.5) * g.size;
      if (y > 10) break;
      if (g.occ[ix + g.n[0] * (iy + g.n[1] * iz)]) return true;
    }
    return false;
  };
  let cells = 0;
  for (let cz = 0; cz < lot.d; cz++) {
    for (let cx = 0; cx < lot.w; cx++) {
      let n = 0, tot = 0;
      for (let z = 1; z < 16; z += 2) for (let x = 1; x < 16; x += 2) {
        tot++;
        if (col(-lot.w * 8 + cx * 16 + x, -lot.d * 8 + cz * 16 + z)) n++;
      }
      if (n / tot >= 0.25) cells++;
    }
  }
  return cells;
}

type InteractionKind = "sit" | "use" | "sleep" | "read" | "eat" | "play" | "look" | "stand";
type Actor = "player" | "npc" | "pet";

/** docs/10 §3.5 point type -> schema type, user, animation key. */
export const ROLE_MAP: Readonly<Record<string, { kind: InteractionKind; for: Actor[] }>> = {
  work: { kind: "use", for: ["player", "npc"] },
  sit: { kind: "sit", for: ["player", "npc"] },
  look: { kind: "look", for: ["player", "npc"] },
  gather: { kind: "use", for: ["player"] },
  queue: { kind: "stand", for: ["npc"] },
  resident: { kind: "stand", for: ["npc"] },
  pet: { kind: "sleep", for: ["pet"] },
};

export const MAX_INTERACTION_POINTS = 8;
/** docs/48 §8 COST_TRI_UNIT. */
export const COST_TRI_UNIT = 150;

export interface Aabb {
  min: [number, number, number];
  size: [number, number, number];
}

export interface DerivedLevel {
  readonly stage: number;
  readonly tris: number;
  readonly spatial: {
    footprint: { w: number; d: number; origin: [number, number] };
    collision: Aabb[];
    visualBounds: Aabb;
    height: number;
    interactionPoints: Array<{ id: string; kind: InteractionKind; pos: [number, number, number]; yaw: number; animKey: string; for: Actor[] }>;
    door: { pos: [number, number, number]; yaw: number };
    cost: number;
  };
  /** Number of interaction points dropped because of the schema limit. */
  readonly droppedPoints: number;
}

const aabb = (b: BoxU): Aabb => ({
  min: [b.min[0], b.min[1], b.min[2]],
  size: [Math.max(1, b.max[0] - b.min[0]), Math.max(1, b.max[1] - b.min[1]), Math.max(1, b.max[2] - b.min[2])],
});

const yawOf = (k: MarkU) => {
  const y = Math.round(Number(k.data?.["yaw"] ?? 0)) % 360;
  return y < 0 ? y + 360 : y;
};

/**
 * The space definition of one level. The level `geo.params` in the definition carries only `stage`; for L4+ this
 * draws specialization A. Visual bounds and height are the union of both specializations (so the reserved height
 * covers both); markers and collision come from the default (A) silhouette.
 */
export function deriveLevel(recipe: Recipe, stage: number): DerivedLevel {
  const main = buildRecipe(recipe, { stage }, 0);
  const meta = main.meta;
  let vb = meta.visualBounds;
  if (stage >= 4) {
    const alt = buildRecipe(recipe, { stage, spec: 2 }, 0).meta.visualBounds;
    vb = {
      min: [Math.min(vb.min[0], alt.min[0]), Math.min(vb.min[1], alt.min[1]), Math.min(vb.min[2], alt.min[2])],
      max: [Math.max(vb.max[0], alt.max[0]), Math.max(vb.max[1], alt.max[1]), Math.max(vb.max[2], alt.max[2])],
    };
  }
  const fp = meta.footprint;
  const coll = collisionWithoutYard(recipe, { stage });
  const doorMark = meta.marks.find((k) => k.kind === "interaction" && k.id === "door");
  if (!doorMark) throw new Error(`${recipe.id} L${stage}: kapı işareti yok`);
  const points = meta.marks
    .filter((k) => k.kind === "interaction" && k.id !== "door")
    .map((k) => {
      const role = String(k.data?.["kind"] ?? "work");
      const m = ROLE_MAP[role] ?? ROLE_MAP["work"]!;
      return { id: k.id, kind: m.kind, pos: [k.pos[0], k.pos[1], k.pos[2]] as [number, number, number], yaw: yawOf(k), animKey: `bld_${role}`, for: [...m.for] };
    });
  return {
    stage,
    tris: main.tris,
    droppedPoints: Math.max(0, points.length - MAX_INTERACTION_POINTS),
    spatial: {
      footprint: { w: fp.w, d: fp.d, origin: [fp.origin[0], fp.origin[1]] },
      collision: (coll.length ? coll : meta.collision).slice(0, 4).map(aabb),
      visualBounds: aabb(vb),
      height: Math.max(1, vb.max[1] - vb.min[1]),
      interactionPoints: points.slice(0, MAX_INTERACTION_POINTS),
      door: { pos: [doorMark.pos[0], doorMark.pos[1], doorMark.pos[2]], yaw: yawOf(doorMark) },
      cost: Math.min(200, Math.ceil(main.tris / COST_TRI_UNIT) + 1),
    },
  };
}

/** Placement areas: kept if present in the definition, otherwise the building default (docs/10 §3.4). */
export function placementDefaults(lot: LotInfo): Record<string, unknown> {
  return {
    placementRule: lot.shore ? "water" : "ground",
    layer: 2,
    rotation: { step: 90, axes: "yaw" },
    scaleClass: "FIXED",
    overlapClass: "building",
  };
}

interface AuthoredPoint {
  id: string;
  kind: string;
  pos: [number, number, number];
  yaw: number;
  animKey: string;
  for: string[];
}

/**
 * The meaning of interaction points written in the definition (ID, type, animation, user) belongs to the content
 * author; position and facing come from geometry. Each definition point gets the nearest free recipe point of the
 * same schema type, otherwise any free point; if the recipe has no points left, the position is kept.
 */
export function placeAuthoredPoints(
  authored: readonly AuthoredPoint[],
  derived: DerivedLevel["spatial"]["interactionPoints"],
): { points: AuthoredPoint[]; unplaced: number } {
  const free = [...derived];
  let unplaced = 0;
  const dist = (a: readonly number[], b: readonly number[]) => Math.hypot(a[0]! - b[0]!, a[2]! - b[2]!);
  const points = authored.map((q) => {
    const same = free.filter((f) => f.kind === q.kind);
    const pool = same.length ? same : free;
    if (pool.length === 0) {
      unplaced++;
      return { ...q };
    }
    const best = pool.reduce((m, f) => (dist(f.pos, q.pos) < dist(m.pos, q.pos) ? f : m));
    free.splice(free.indexOf(best), 1);
    return { ...q, pos: [...best.pos] as [number, number, number], yaw: best.yaw };
  });
  return { points, unplaced };
}

const KEEP_SPATIAL = ["placementRule", "layer", "rotation", "scaleClass", "overlapClass", "selfSupported", "surfaces", "light", "sockets"] as const;

/**
 * Regenerates the `geo` and `spatial` fields in the definition's levels from the recipe; other fields (cost,
 * unlocks, capacity ...) stay as they are. Pure function: returns a new object.
 */
export function applyBuildingGeo(def: Record<string, unknown>, recipe: Recipe, derive: (stage: number) => DerivedLevel = (s) => deriveLevel(recipe, s)): {
  def: Record<string, unknown>;
  updated: number[];
  warnings: string[];
} {
  const warnings: string[] = [];
  const levels = def["levels"];
  if (!Array.isArray(levels)) return { def, updated: [], warnings: [`${recipe.id}: levels yok`] };
  const lot = LOTS[recipe.id as BuildingId];
  if (!lot) return { def, updated: [], warnings: [`${recipe.id}: arsa bilgisi yok`] };
  const updated: number[] = [];
  const out = levels.map((raw: unknown) => {
    const lvRec = (raw ?? {}) as Record<string, unknown>;
    const stage = Number(lvRec["level"]);
    if (!Number.isInteger(stage) || stage < 1 || stage > 5) {
      warnings.push(`${recipe.id}: seviye ${String(lvRec["level"])} reçetede yok (1..5), dokunulmadı`);
      return raw;
    }
    const d = derive(stage);
    if (d.droppedPoints > 0) warnings.push(`${recipe.id} L${stage}: ${d.droppedPoints} etkileşim noktası şema sınırı (${MAX_INTERACTION_POINTS}) yüzünden atıldı`);
    const prev = (lvRec["spatial"] ?? {}) as Record<string, unknown>;
    const kept: Record<string, unknown> = {};
    for (const k of KEEP_SPATIAL) if (prev[k] !== undefined) kept[k] = prev[k];
    updated.push(stage);
    const spatial: Record<string, unknown> = { ...placementDefaults(lot), ...kept, ...d.spatial };
    const authored = prev["interactionPoints"];
    if (Array.isArray(authored) && authored.length > 0) {
      const r = placeAuthoredPoints(authored as AuthoredPoint[], d.spatial.interactionPoints);
      if (r.unplaced > 0) warnings.push(`${recipe.id} L${stage}: ${r.unplaced} tanım noktasına reçetede karşılık yok, konumu korundu`);
      spatial["interactionPoints"] = r.points;
    }
    return {
      ...lvRec,
      geo: { recipe: recipe.id, params: { stage } },
      spatial,
    };
  });
  return { def: { ...def, levels: out }, updated, warnings };
}

// --- silhouette measurement ---------------------------------------------------------------------------

export type View = "front" | "side" | "top";

/** Orthographic binary mask (fixed grid; all levels are compared in the same frame). */
export interface Mask {
  readonly n: number;
  readonly bits: Uint8Array;
}

const MASK_EXTENT = 8; // m; the largest lot (6 m) + a height of 7 m fit

/** Projects triangles onto the view plane and rasterizes them (front: xy, side: zy, top: xz). */
export function silhouette(mesh: Mesh, view: View, n = 160): Mask {
  const bits = new Uint8Array(n * n);
  const P = mesh.positions, I = mesh.indices;
  const scale = n / MASK_EXTENT;
  const proj = (k: number): [number, number] => {
    const x = P[k * 3]!, y = P[k * 3 + 1]!, z = P[k * 3 + 2]!;
    const [u, v] = view === "front" ? [x, y] : view === "side" ? [z, y] : [x, z];
    // u centered, v (height) from the bottom; z centered in the top view
    return [(u + MASK_EXTENT / 2) * scale, (view === "top" ? v + MASK_EXTENT / 2 : v + 0.5) * scale];
  };
  for (let t = 0; t < I.length; t += 3) {
    const a = proj(I[t]!), b = proj(I[t + 1]!), c = proj(I[t + 2]!);
    const x0 = Math.max(0, Math.floor(Math.min(a[0], b[0], c[0])));
    const x1 = Math.min(n - 1, Math.ceil(Math.max(a[0], b[0], c[0])));
    const y0 = Math.max(0, Math.floor(Math.min(a[1], b[1], c[1])));
    const y1 = Math.min(n - 1, Math.ceil(Math.max(a[1], b[1], c[1])));
    const area = (b[0] - a[0]) * (c[1] - a[1]) - (c[0] - a[0]) * (b[1] - a[1]);
    if (Math.abs(area) < 1e-12) continue;
    for (let y = y0; y <= y1; y++) {
      for (let x = x0; x <= x1; x++) {
        const px = x + 0.5, py = y + 0.5;
        const w0 = ((b[0] - px) * (c[1] - py) - (c[0] - px) * (b[1] - py)) / area;
        const w1 = ((c[0] - px) * (a[1] - py) - (a[0] - px) * (c[1] - py)) / area;
        const w2 = 1 - w0 - w1;
        if (w0 >= -1e-9 && w1 >= -1e-9 && w2 >= -1e-9) bits[y * n + x] = 1;
      }
    }
  }
  return { n, bits };
}

export function maskArea(m: Mask): number {
  let s = 0;
  for (let i = 0; i < m.bits.length; i++) s += m.bits[i]!;
  return s;
}

export function iou(a: Mask, b: Mask): number {
  let inter = 0, union = 0;
  for (let i = 0; i < a.bits.length; i++) {
    const x = a.bits[i]!, y = b.bits[i]!;
    inter += x & y;
    union += x | y;
  }
  return union === 0 ? 1 : inter / union;
}

/** Bounding box size (m) and height (U). */
export function meshExtent(mesh: Mesh): { size: [number, number, number]; heightU: number } {
  const b = bounds(mesh);
  const size: [number, number, number] = [b.max[0] - b.min[0], b.max[1] - b.min[1], b.max[2] - b.min[2]];
  return { size, heightU: Math.round(size[1] * U_PER_M) };
}
