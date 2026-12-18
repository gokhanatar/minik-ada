import type { IslandObjectTuple, SaveRoot, Spatial } from "@minik/schema";
import type { ContentLookup } from "../../ports";
import { groundYU, LEVEL_WATER, majorityLevel, terrainOf, WATER_SURFACE_U, type TerrainRead } from "../../shared/terrain";
import { boxesIntersect, cellKey, cellOf, footprintCells, intersectionVolume, occupiesCells, parcelOfCell, worldShape, type Transform, type WorldShape } from "./geometry";

/**
 * Placement validator (docs/15 §3.4–3.6): pure function. No short-circuiting; each step
 * adds its reason, `status` is the most severe reason. A rejected candidate is never written to state.
 */

export type PlacementStatus =
  | "VALID"
  | "WARNING"
  | "OVERLAPPING"
  | "UNSUPPORTED"
  | "FLOATING"
  | "BLOCKED"
  | "INTERSECTING"
  | "OCCUPIED"
  | "RESERVED"
  | "OUTSIDE_ISLAND";

/** From most to least severe (docs/15 §3.4.1). */
const WEIGHT: Record<PlacementStatus, number> = {
  OUTSIDE_ISLAND: 9,
  RESERVED: 8,
  OCCUPIED: 7,
  INTERSECTING: 6,
  BLOCKED: 5,
  FLOATING: 4,
  UNSUPPORTED: 3,
  OVERLAPPING: 2,
  WARNING: 1,
  VALID: 0,
};

export const CONFIRMABLE: ReadonlySet<PlacementStatus> = new Set(["VALID", "WARNING", "OVERLAPPING"]);

export interface Reason {
  code: string;
  status: PlacementStatus;
  otherUid?: number;
  cells?: number[];
  ratio?: number;
}

export interface Fix {
  kind: "nudgeToValid" | "dropToGround" | "rotate90" | "flatten";
  transform: Transform;
  /** `flatten`: the `terrain.flatten` payload to apply first (footprint cells + target level). */
  terrain?: { level: number; cells: Array<[number, number]> };
}

export interface Candidate {
  ref: string;
  transform: Transform;
  /** Existing objects being moved; collisions with themselves do not count. */
  movingUids?: readonly number[];
}

export interface ValidationResult {
  status: PlacementStatus;
  reasons: Reason[];
  fixes: Fix[];
}

type MatrixCell = "DENY" | "FREE" | "JOIN" | "LAYER" | number;
interface OverlapRule {
  matrix: Record<string, Record<string, MatrixCell>>;
}

/** Creation reference (`-<id>`; `ref < 0` on an island object). */
export const CREATION_REF = /^-[1-9][0-9]*$/;

/**
 * Spatial block of a definition: decor/part `spatial`, building `levels[level-1].spatial`; for a creation the
 * finished record's `space`. If `level` is not given and there is a root, the building is read at its actual level.
 */
export function spatialOf(content: ContentLookup, ref: string, level?: number, root?: SaveRoot): Spatial | undefined {
  if (CREATION_REF.test(ref)) return root?.creations.find((c) => c.id === -Number(ref))?.space;
  const def = content.get<{ spatial?: Spatial; levels?: { spatial: Spatial }[] }>(ref);
  if (!def) return undefined;
  if (def.spatial) return def.spatial;
  const lv = level ?? (root ? buildingLevel(root, ref) : 1);
  return def.levels?.[lv - 1]?.spatial ?? def.levels?.[0]?.spatial;
}

/** The building's saved level (one state per building definition); 1 if not built. */
export function buildingLevel(root: SaveRoot, ref: string): number {
  const ix = root.idTable.indexOf(ref);
  if (ix < 0) return 1;
  return root.buildings.find((b) => b.defIx === ix)?.level ?? 1;
}

export interface IslandIndex {
  shapes: Map<number, { tuple: IslandObjectTuple; sp: Spatial; shape: WorldShape; ref: string }>;
  byCell: Map<number, number[]>;
}

const indexCache = new WeakMap<readonly IslandObjectTuple[], { idx: IslandIndex; buildings: SaveRoot["buildings"]; creations: SaveRoot["creations"] }>();

/**
 * Derived index (never saved, docs/46 §3.6): cell -> objects. Cached by object array identity;
 * rebuilt when a building level (its spatial data may change) or a creation's spatial data changes.
 */
export function islandIndex(root: SaveRoot, content: ContentLookup, islandIx = 0): IslandIndex {
  const objects = root.islands[islandIx]!.objects;
  const cached = indexCache.get(objects);
  if (cached && cached.buildings === root.buildings && cached.creations === root.creations) return cached.idx;
  const levels = new Map(root.buildings.map((b) => [b.objectUid, b.level]));
  const idx: IslandIndex = { shapes: new Map(), byCell: new Map() };
  for (const o of objects) {
    const ref = o[1] >= 0 ? root.idTable[o[1]] : String(o[1]);
    if (!ref) continue;
    const sp = spatialOf(content, ref, levels.get(o[0]) ?? 1, root);
    if (!sp) continue;
    const shape = worldShape(sp, { pos: [o[2], o[3], o[4]], yaw: o[5], scale: [o[7], o[8], o[9]] });
    idx.shapes.set(o[0], { tuple: o, sp, shape, ref });
    for (const c of broadCells(shape)) {
      const list = idx.byCell.get(c);
      if (list) list.push(o[0]);
      else idx.byCell.set(c, [o[0]]);
    }
  }
  indexCache.set(objects, { idx, buildings: root.buildings, creations: root.creations });
  return idx;
}

/** Cells covered by the boxes' AABB (broad phase keys). */
function broadCells(s: WorldShape): number[] {
  const out: number[] = [...s.cells];
  if (Number.isFinite(s.minX)) {
    const x0 = Math.floor(s.minX / 32);
    const x1 = Math.floor(s.maxX / 32);
    const z0 = Math.floor(s.minZ / 32);
    const z1 = Math.floor(s.maxZ / 32);
    for (let x = x0; x <= x1; x++) for (let z = z0; z <= z1; z++) out.push((x + 32768) * 65536 + (z + 32768));
  }
  return [...new Set(out)];
}

function numericOk(sp: Spatial, t: Transform): string | null {
  const ints = [...t.pos, t.yaw, ...t.scale].every(Number.isSafeInteger);
  if (!ints) return "not_integer";
  if (t.yaw < 0 || t.yaw > 359 || t.yaw % sp.rotation.step !== 0) return "bad_yaw";
  if (t.scale.some((q) => q < 1 || q > 12)) return "bad_scale";
  if (sp.scaleClass === "FIXED" && t.scale.some((q) => q !== 4)) return "scale_fixed";
  if (sp.scaleClass === "LIMITED" && (t.scale[0] !== t.scale[1] || t.scale[1] !== t.scale[2] || t.scale[0] < 3 || t.scale[0] > 6)) return "scale_limited";
  return null;
}

export interface ValidateOptions {
  islandIx?: number;
  /** Expensive steps (fix generation) are skipped while dragging (docs/15 §3.4.3). */
  fast?: boolean;
}

export function validatePlacement(root: SaveRoot, content: ContentLookup, cand: Candidate, opts: ValidateOptions = {}): ValidationResult {
  const run = (t: Transform, ter?: TerrainRead) => evaluate(root, content, { ...cand, transform: t }, opts, ter);
  const res = run(cand.transform);
  if (!opts.fast && !CONFIRMABLE.has(res.status)) res.fixes = findFixes(cand.transform, res, run, terrainFixEnv(root, content, cand, opts.islandIx ?? 0));
  return res;
}

function evaluate(root: SaveRoot, content: ContentLookup, cand: Candidate, opts: ValidateOptions, ter?: TerrainRead): ValidationResult {
  const reasons: Reason[] = [];
  const sp = spatialOf(content, cand.ref, undefined, root);
  if (!sp) return { status: "INTERSECTING", reasons: [{ code: "UNKNOWN_REF", status: "INTERSECTING" }], fixes: [] };
  const t = cand.transform;

  // 0) Numeric check (cannot come from the UI; import/corrupt input).
  const bad = numericOk(sp, t);
  if (bad) return { status: "INTERSECTING", reasons: [{ code: `INVALID_INPUT:${bad}`, status: "INTERSECTING" }], fixes: [] };

  const islandIx = opts.islandIx ?? 0;
  const island = root.islands[islandIx]!;
  const shape = worldShape(sp, t);
  const moving = new Set(cand.movingUids ?? []);

  // 2) Bounds: are the footprint cells on open parcels.
  const open = new Set(island.parcels.map((p) => `${p.px},${p.pz}`));
  const outside = shape.cells.filter((c) => {
    const [cx, cz] = cellOf(c);
    return !open.has(`${parcelOfCell(cx)},${parcelOfCell(cz)}`);
  });
  if (outside.length) reasons.push({ code: "OUT_OF_PARCEL", status: "OUTSIDE_ISLAND", cells: outside });

  // 3) Reserved area: Arrival Point, milestone area, discovery marker (data in Phase 7/9; the hook is ready).

  // 4) Surface suitability (docs/15 §3.3, docs/17 §3.8): the actual terrain under the footprint.
  if (!sp.selfSupported) reasons.push(...surfaceReasons(sp, t, shape.cells, ter ?? terrainOf(island)));

  // 5–6) Cell occupancy + volume collision.
  const idx = islandIndex(root, content, islandIx);
  const rule = content.rule<OverlapRule>("overlap-matrix");
  const neighbors = new Set<number>();
  for (const c of broadCells(shape)) for (const uid of idx.byCell.get(c) ?? []) if (!moving.has(uid)) neighbors.add(uid);
  const myOcc = occupiesCells(sp);
  const myCells = new Set(shape.cells);
  let totalRatio = 0;
  for (const uid of [...neighbors].sort((a, b) => a - b)) {
    const other = idx.shapes.get(uid)!;
    if (myOcc && occupiesCells(other.sp) && other.sp.layer === sp.layer) {
      const shared = other.shape.cells.filter((c) => myCells.has(c));
      if (shared.length) reasons.push({ code: "CELL_TAKEN", status: "OCCUPIED", otherUid: uid, cells: shared });
    }
    const cell: MatrixCell = rule?.matrix[sp.overlapClass]?.[other.sp.overlapClass] ?? "DENY";
    if (cell === "FREE" || cell === "LAYER") continue;
    let inter = 0;
    let hit = false;
    for (const a of shape.boxes) {
      for (const b of other.shape.boxes) {
        if (!boxesIntersect(a, b, 2)) continue;
        hit = true;
        inter += intersectionVolume(a, b);
      }
    }
    if (!hit) continue;
    const volA = shape.boxes.reduce((s, b) => s + b.vol, 0);
    const volB = other.shape.boxes.reduce((s, b) => s + b.vol, 0);
    const ratio = Math.floor((100 * inter) / Math.max(1, Math.min(volA, volB)));
    if (cell === "DENY" || cell === "JOIN") {
      reasons.push({ code: "HARD_OVERLAP", status: "INTERSECTING", otherUid: uid, ratio });
    } else if (ratio > cell) {
      reasons.push({ code: "OVER_LIMIT", status: "INTERSECTING", otherUid: uid, ratio });
    } else if (ratio > 0) {
      totalRatio += ratio;
      reasons.push({ code: "SOFT_OVERLAP", status: "OVERLAPPING", otherUid: uid, ratio });
    }
  }
  if (totalRatio > 80) reasons.push({ code: "OVER_LIMIT_TOTAL", status: "INTERSECTING", ratio: totalRatio });

  // 7) Access (approach to a building door / interaction point): buildings come in Phase 7; the hook is ready.

  // 9) Warnings: budget and an exact duplicate in place.
  const cost = sp.cost;
  if ((island.detail.used + cost) * 10 >= island.detail.cap * 9) reasons.push({ code: "BUDGET_90", status: "WARNING" });
  for (const uid of neighbors) {
    const o = idx.shapes.get(uid)!;
    const tu = o.tuple;
    if (o.ref === cand.ref && tu[2] === t.pos[0] && tu[3] === t.pos[1] && tu[4] === t.pos[2] && tu[5] === t.yaw) {
      reasons.push({ code: "DUPLICATE_IN_PLACE", status: "WARNING", otherUid: uid });
    }
  }

  let status: PlacementStatus = "VALID";
  for (const r of reasons) if (WEIGHT[r.status] > WEIGHT[status]) status = r.status;
  return { status, reasons, fixes: [] };
}

/**
 * Ground/water rule (docs/15 §3.3): `ground` footprint cells are on the same level, not water or ramp,
 * with the base at that level's height; `water` cells are all water, with the base at the water surface.
 */
function surfaceReasons(sp: Spatial, t: Transform, cells: readonly number[], ter: TerrainRead): Reason[] {
  if (sp.placementRule !== "ground" && sp.placementRule !== "water") return [];
  const water: number[] = [];
  const land: number[] = [];
  const slope: number[] = [];
  const levels = new Set<number>();
  for (const c of cells) {
    const [cx, cz] = cellOf(c);
    const h = ter.level(cx, cz);
    if (h === LEVEL_WATER) water.push(c);
    else {
      land.push(c);
      levels.add(h);
    }
    // On a slope only layer 0 ground cover stays (docs/17 T10).
    if (sp.layer > 0 && ter.ramp(cx, cz)) slope.push(c);
  }
  const out: Reason[] = [];
  let y: number;
  if (sp.placementRule === "water") {
    if (land.length) return [{ code: "WRONG_SURFACE", status: "FLOATING", cells: land }];
    y = WATER_SURFACE_U;
  } else {
    if (water.length) out.push({ code: "WRONG_SURFACE", status: "FLOATING", cells: water });
    if (levels.size + (water.length ? 1 : 0) > 1) out.push({ code: "GROUND_UNEVEN", status: "FLOATING", cells: [...cells] });
    if (slope.length) out.push({ code: "TERRAIN_SLOPE", status: "FLOATING", cells: slope });
    if (out.length) return out;
    y = levels.size ? groundYU([...levels][0]!) : 0;
  }
  if (t.pos[1] > y) out.push({ code: "NO_CONTACT", status: "FLOATING" });
  else if (t.pos[1] < y) out.push({ code: "IN_TERRAIN", status: "INTERSECTING" });
  return out;
}

interface TerrainFixEnv {
  rule: Spatial["placementRule"] | undefined;
  ter: TerrainRead;
  cellsAt(t: Transform): Array<[number, number]>;
  /** Whether any of the cells is in an object's footprint (terrain commands do not change them). */
  occupied(cells: Array<[number, number]>): boolean;
}

function terrainFixEnv(root: SaveRoot, content: ContentLookup, cand: Candidate, islandIx: number): TerrainFixEnv {
  const sp = spatialOf(content, cand.ref, undefined, root);
  return {
    rule: sp?.placementRule,
    ter: terrainOf(root.islands[islandIx]!),
    cellsAt: (t) => (sp ? footprintCells(sp, t).map(cellOf) : []),
    occupied(cells) {
      const idx = islandIndex(root, content, islandIx);
      return cells.some(([x, z]) => {
        const k = cellKey(x, z);
        return (idx.byCell.get(k) ?? []).some((uid) => idx.shapes.get(uid)!.shape.cells.includes(k));
      });
    },
  };
}

/** Flatten preview: the cells that will change are read at the target level and without ramps. */
function flattened(ter: TerrainRead, cells: Array<[number, number]>, level: number): TerrainRead {
  const set = new Set(cells.map(([x, z]) => cellKey(x, z)));
  return {
    open: (x, z) => ter.open(x, z),
    level: (x, z) => (set.has(cellKey(x, z)) ? level : ter.level(x, z)),
    ramp: (x, z) => (set.has(cellKey(x, z)) ? 0 : ter.ramp(x, z)),
    paint: (x, z) => ter.paint(x, z),
  };
}

/** One-tap fixes (docs/15 §3.5): each is a transform that has passed its own validation. */
function findFixes(t: Transform, res: ValidationResult, run: (t: Transform, ter?: TerrainRead) => ValidationResult, env: TerrainFixEnv): Fix[] {
  const fixes: Fix[] = [];
  const has = (...codes: PlacementStatus[]) => res.reasons.some((r) => codes.includes(r.status));
  if (has("FLOATING", "UNSUPPORTED") || res.reasons.some((r) => r.code === "IN_TERRAIN")) {
    // Drops to the highest terrain under the footprint (to the water surface under the water rule).
    const levels = env.cellsAt(t).map(([x, z]) => env.ter.level(x, z));
    const y = env.rule === "water" ? WATER_SURFACE_U : levels.length ? groundYU(Math.max(...levels)) : 0;
    const down: Transform = { ...t, pos: [t.pos[0], y, t.pos[2]] };
    if (y !== t.pos[1] && CONFIRMABLE.has(run(down).status)) fixes.push({ kind: "dropToGround", transform: down });
  }
  if (env.rule === "ground" && res.reasons.some((r) => r.code === "GROUND_UNEVEN")) {
    // Flatten (docs/17 §3.9): the majority level, the lower on ties; not offered if it fails terrain validation.
    const cells = env.cellsAt(t);
    if (cells.every(([x, z]) => env.ter.open(x, z))) {
      const level = majorityLevel(cells.map(([x, z]) => env.ter.level(x, z)));
      const change = cells.filter(([x, z]) => env.ter.level(x, z) !== level);
      const flat: Transform = { ...t, pos: [t.pos[0], groundYU(level), t.pos[2]] };
      if (change.length && !env.occupied(change) && CONFIRMABLE.has(run(flat, flattened(env.ter, change, level)).status)) {
        fixes.push({ kind: "flatten", transform: flat, terrain: { level, cells } });
      }
    }
  }
  if (has("INTERSECTING", "OCCUPIED", "RESERVED", "BLOCKED", "OUTSIDE_ISLAND")) {
    // Spiral: half-cell (8 U) step, radius <= 10 steps (5 m), <= 440 candidates (so a large building finds room even when starting in a collision).
    let tried = 0;
    outer: for (let ring = 1; ring <= 10; ring++) {
      for (let dx = -ring; dx <= ring; dx++) {
        for (let dz = -ring; dz <= ring; dz++) {
          if (Math.max(Math.abs(dx), Math.abs(dz)) !== ring) continue;
          if (++tried > 440) break outer;
          const n: Transform = { ...t, pos: [t.pos[0] + dx * 8, t.pos[1], t.pos[2] + dz * 8] };
          if (CONFIRMABLE.has(run(n).status)) {
            fixes.push({ kind: "nudgeToValid", transform: n });
            break outer;
          }
        }
      }
    }
  }
  if (has("OCCUPIED", "BLOCKED", "INTERSECTING")) {
    for (const add of [90, 180, 270]) {
      const r: Transform = { ...t, yaw: (t.yaw + add) % 360 };
      if (CONFIRMABLE.has(run(r).status)) {
        fixes.push({ kind: "rotate90", transform: r });
        break;
      }
    }
  }
  return fixes.slice(0, 3);
}
