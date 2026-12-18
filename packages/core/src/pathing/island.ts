import { CELL_U, type IslandObjectTuple, type SaveRoot, type Spatial } from "@minik/schema";
import type { ContentLookup } from "../ports";
import { rotY } from "../shared/fixed";
import { cellOf } from "../systems/placement/geometry";
import { islandIndex } from "../systems/placement/validate";
import { terrainOf } from "../shared/terrain";
import { BOUNDS_1_0, cellIx, cellXZ, COST, createGrid, PARCEL_CELLS, setCost, setTerrainCell, type Cell, type GridBounds, type NavGrid } from "./grid";

/**
 * Island -> pathfinding grid (docs/20 §3.4 table). Produced from placement's derived index
 * (`islandIndex`: world shapes, footprint cells); never saved.
 *
 * - unopened parcel, water: unwalkable
 * - layer 0-1 (ground cover), flat/hanging/effect class: the ground beneath
 * - small plant: walkable, cost 24
 * - other solid footprints and building footprints (except the door cell): unwalkable
 *
 * Refresh is incremental: only the old + new cells of changed objects are recomputed,
 * and only those parcels' `parcelVer` values increment ("build from scratch = incremental" test).
 */

interface Effect {
  tuple: IslandObjectTuple;
  cells: number[];
  /** 0 = blocks, > 0 = base cost (the highest wins). */
  cost: number;
  /** Grid index of the building door; -1 if none. */
  door: number;
}

export interface IslandNav {
  readonly grid: NavGrid;
  readonly islandIx: number;
  objects: readonly IslandObjectTuple[] | null;
  parcels: readonly unknown[] | null;
  /** 1 = open parcel. */
  readonly open: Uint8Array;
  readonly water: Set<number>;
  /** Terrain hook (docs/17 §3.7): level -1 cells; level/ramp are written to the grid by `refresh`. */
  terrain: readonly unknown[] | null;
  readonly terrainWater: Set<number>;
  readonly occ: Map<number, number[]>;
  readonly effects: Map<number, Effect>;
}

export interface IslandNavOptions {
  islandIx?: number;
  bounds?: GridBounds;
  /** Water cells (height -1). Fed from the terrain system (docs/17) once it lands. */
  water?: Iterable<Cell>;
}

const PASS_THROUGH = new Set(["flat", "fx", "ghost", "hanging"]);

/** Effect of an object on its footprint cells; `null` = no effect. */
export function objectCellCost(sp: Spatial, sizeClass?: string): number | null {
  if (sp.overlapClass === "building") return COST.BLOCKED;
  if (sp.layer <= 1 || PASS_THROUGH.has(sp.overlapClass)) return null;
  if (sp.overlapClass === "plant" && sizeClass === "small") return COST.PLANT;
  return COST.BLOCKED;
}

function doorIx(grid: NavGrid, sp: Spatial, t: IslandObjectTuple): number {
  if (!sp.door) return -1;
  const [rx, rz] = rotY(sp.door.pos[0], sp.door.pos[2], t[5]);
  return cellIx(grid, Math.floor((t[2] + rx) / CELL_U), Math.floor((t[4] + rz) / CELL_U));
}

export function buildIslandNav(root: SaveRoot, content: ContentLookup, opts: IslandNavOptions = {}): IslandNav {
  const grid = createGrid(opts.bounds ?? BOUNDS_1_0);
  const nav: IslandNav = {
    grid,
    islandIx: opts.islandIx ?? 0,
    objects: null,
    parcels: null,
    open: new Uint8Array(grid.w * grid.h),
    water: new Set(),
    terrain: null,
    terrainWater: new Set(),
    occ: new Map(),
    effects: new Map(),
  };
  for (const c of opts.water ?? []) {
    const i = cellIx(grid, c[0], c[1]);
    if (i >= 0) nav.water.add(i);
  }
  refreshIslandNav(nav, root, content);
  return nav;
}

function recomputeCell(nav: IslandNav, ix: number): void {
  let cost: number = nav.open[ix] && !nav.water.has(ix) && !nav.terrainWater.has(ix) ? COST.GRASS : COST.BLOCKED;
  if (cost > 0) {
    for (const uid of nav.occ.get(ix) ?? []) {
      const e = nav.effects.get(uid)!;
      if (e.door === ix) continue;
      if (e.cost === 0) {
        cost = 0;
        break;
      }
      if (e.cost > cost) cost = e.cost;
    }
  }
  setCost(nav.grid, ix, cost);
}

function detach(nav: IslandNav, uid: number, dirty: Set<number>): void {
  const e = nav.effects.get(uid);
  if (!e) return;
  for (const c of e.cells) {
    const list = nav.occ.get(c);
    if (list) {
      const rest = list.filter((u) => u !== uid);
      if (rest.length) nav.occ.set(c, rest);
      else nav.occ.delete(c);
    }
    dirty.add(c);
  }
  nav.effects.delete(uid);
}

/**
 * Reflects state onto the grid; returns the indices of changed cells. Does nothing if the identity
 * of the object array or the parcel array is unchanged (structural sharing: an unchanged object is the same tuple).
 */
export function refreshIslandNav(nav: IslandNav, root: SaveRoot, content: ContentLookup): number[] {
  const island = root.islands[nav.islandIx];
  if (!island) return [];
  const grid = nav.grid;
  const dirty = new Set<number>();

  if (island.parcels !== nav.parcels) {
    const next = new Uint8Array(nav.open.length);
    for (const p of island.parcels) {
      for (let dz = 0; dz < PARCEL_CELLS; dz++) {
        for (let dx = 0; dx < PARCEL_CELLS; dx++) {
          const i = cellIx(grid, p.px * PARCEL_CELLS + dx, p.pz * PARCEL_CELLS + dz);
          if (i >= 0) next[i] = 1;
        }
      }
    }
    for (let i = 0; i < next.length; i++) {
      if (next[i] !== nav.open[i]) {
        nav.open[i] = next[i]!;
        dirty.add(i);
      }
    }
    nav.parcels = island.parcels;
  }

  if (island.terrain !== nav.terrain || dirty.size) {
    const t = terrainOf(island);
    for (let i = 0; i < grid.cost.length; i++) {
      const [cx, cz] = cellXZ(grid, i);
      const open = nav.open[i] === 1;
      const level = open ? t.level(cx, cz) : -1;
      setTerrainCell(grid, i, level, open ? t.ramp(cx, cz) : 0);
      const wet = open && level < 0;
      if (wet !== nav.terrainWater.has(i)) {
        if (wet) nav.terrainWater.add(i);
        else nav.terrainWater.delete(i);
        dirty.add(i);
      }
    }
    nav.terrain = island.terrain;
  }

  if (island.objects !== nav.objects) {
    const idx = islandIndex(root, content, nav.islandIx);
    for (const [uid, e] of nav.effects) {
      const now = idx.shapes.get(uid);
      if (!now || now.tuple !== e.tuple) detach(nav, uid, dirty);
    }
    for (const [uid, s] of idx.shapes) {
      if (nav.effects.has(uid)) continue;
      const def = content.get<{ sizeClass?: string }>(s.ref);
      const cost = objectCellCost(s.sp, def?.sizeClass);
      if (cost === null) continue;
      const cells: number[] = [];
      for (const key of s.shape.cells) {
        const [cx, cz] = cellOf(key);
        const i = cellIx(grid, cx, cz);
        if (i < 0) continue;
        cells.push(i);
        const list = nav.occ.get(i);
        if (list) list.push(uid);
        else nav.occ.set(i, [uid]);
        dirty.add(i);
      }
      nav.effects.set(uid, { tuple: s.tuple, cells, cost, door: doorIx(grid, s.sp, s.tuple) });
    }
    nav.objects = island.objects;
  }

  const out = [...dirty].sort((a, b) => a - b);
  for (const i of out) recomputeCell(nav, i);
  return out;
}

/** Changes water cells (terrain command); returns the changed cells. */
export function setIslandWater(nav: IslandNav, cells: Iterable<Cell>): number[] {
  const next = new Set<number>();
  for (const c of cells) {
    const i = cellIx(nav.grid, c[0], c[1]);
    if (i >= 0) next.add(i);
  }
  const dirty = new Set<number>();
  for (const i of nav.water) if (!next.has(i)) dirty.add(i);
  for (const i of next) if (!nav.water.has(i)) dirty.add(i);
  nav.water.clear();
  for (const i of next) nav.water.add(i);
  const out = [...dirty].sort((a, b) => a - b);
  for (const i of out) recomputeCell(nav, i);
  return out;
}

export interface Footprint {
  uid: number;
  ref: string;
  tuple: IslandObjectTuple;
  sp: Spatial;
  /** Footprint world cells. */
  cells: Array<[number, number]>;
}

const footprintCache = new WeakMap<readonly IslandObjectTuple[], Footprint[]>();

/**
 * Footprints of the objects on the island (in uid order). A read-only view of the derived index is
 * exposed here so systems do not import the placement module directly.
 */
export function islandFootprints(root: SaveRoot, content: ContentLookup, islandIx = 0): Footprint[] {
  const island = root.islands[islandIx];
  if (!island) return [];
  const cached = footprintCache.get(island.objects);
  if (cached) return cached;
  const idx = islandIndex(root, content, islandIx);
  const out: Footprint[] = [];
  for (const [uid, s] of idx.shapes) out.push({ uid, ref: s.ref, tuple: s.tuple, sp: s.sp, cells: s.shape.cells.map((k) => cellOf(k)) });
  out.sort((a, b) => a.uid - b.uid);
  footprintCache.set(island.objects, out);
  return out;
}

const N4: ReadonlyArray<readonly [number, number]> = [
  [1, 0],
  [-1, 0],
  [0, 1],
  [0, -1],
];

/** Shore cell: walkable and one of its 4 neighbors is sea (unopened area) or water. */
export function isShore(nav: IslandNav, ix: number): boolean {
  const g = nav.grid;
  if (g.cost[ix] === 0) return false;
  const [cx, cz] = cellXZ(g, ix);
  for (const [dx, dz] of N4) {
    const n = cellIx(g, cx + dx, cz + dz);
    if (n < 0 || !nav.open[n] || nav.water.has(n) || nav.terrainWater.has(n)) return true;
  }
  return false;
}

/** All shore cells (in index order). */
export function shoreCells(nav: IslandNav): number[] {
  const out: number[] = [];
  for (let i = 0; i < nav.grid.cost.length; i++) if (isShore(nav, i)) out.push(i);
  return out;
}

/** Walkable cell nearest to a cell (ring search, at most `maxR`); -1 if none. */
export function nearestWalkable(grid: NavGrid, c: Cell, maxR = 8): number {
  const i0 = cellIx(grid, c[0], c[1]);
  if (i0 >= 0 && grid.cost[i0]! > 0) return i0;
  for (let r = 1; r <= maxR; r++) {
    for (let dz = -r; dz <= r; dz++) {
      for (let dx = -r; dx <= r; dx++) {
        if (Math.max(Math.abs(dx), Math.abs(dz)) !== r) continue;
        const i = cellIx(grid, c[0] + dx, c[1] + dz);
        if (i >= 0 && grid.cost[i]! > 0) return i;
      }
    }
  }
  return -1;
}
