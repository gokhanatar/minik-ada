import { CELL_U, type IslandObjectTuple, type SaveRoot, type Spatial } from "@minik/schema";
import type { ContentLookup } from "../../ports";
import { rotY } from "../../shared/fixed";

/**
 * Cell -> objects on top of it (docs/17 §3.8–3.9). The terrain system cannot import the placement
 * system; the footprint rule is recomputed here with the same integer arithmetic and
 * compared one-to-one in testkit against placement's `footprintCells` output.
 */

export interface Occupant {
  uid: number;
  layer: number;
  building: boolean;
}

const OFFSET = 1 << 15;
export const cellKey = (cx: number, cz: number) => (cx + OFFSET) * 65536 + (cz + OFFSET);

function spatialFor(content: ContentLookup, ref: string): Spatial | undefined {
  const def = content.get<{ spatial?: Spatial; levels?: { spatial: Spatial }[] }>(ref);
  return def?.spatial ?? def?.levels?.[0]?.spatial;
}

/** Footprint cells; conservative for yaw that is not a multiple of 90 (same rule as placement/geometry). */
export function objectFootprint(sp: Spatial, pos: readonly [number, number, number], yaw: number): Array<[number, number]> {
  const fp = sp.footprint;
  const ox = fp.origin ? fp.origin[0] : -(fp.w * CELL_U) / 2;
  const oz = fp.origin ? fp.origin[1] : -(fp.d * CELL_U) / 2;
  const seen = new Set<number>();
  const out: Array<[number, number]> = [];
  for (let z = 0; z < fp.d; z++) {
    const row = fp.mask?.[z];
    for (let x = 0; x < fp.w; x++) {
      if (row !== undefined && row[x] !== "1") continue;
      const lx0 = ox + x * CELL_U;
      const lz0 = oz + z * CELL_U;
      let minX = Infinity;
      let maxX = -Infinity;
      let minZ = Infinity;
      let maxZ = -Infinity;
      for (const [lx, lz] of [
        [lx0, lz0],
        [lx0 + CELL_U, lz0],
        [lx0 + CELL_U, lz0 + CELL_U],
        [lx0, lz0 + CELL_U],
      ] as const) {
        const [rx, rz] = rotY(lx, lz, yaw);
        minX = Math.min(minX, rx + pos[0]);
        maxX = Math.max(maxX, rx + pos[0]);
        minZ = Math.min(minZ, rz + pos[2]);
        maxZ = Math.max(maxZ, rz + pos[2]);
      }
      for (let cx = Math.floor(minX / CELL_U); cx < Math.ceil(maxX / CELL_U); cx++) {
        for (let cz = Math.floor(minZ / CELL_U); cz < Math.ceil(maxZ / CELL_U); cz++) {
          const k = cellKey(cx, cz);
          if (seen.has(k)) continue;
          seen.add(k);
          out.push([cx, cz]);
        }
      }
    }
  }
  return out;
}

const cache = new WeakMap<readonly IslandObjectTuple[], Map<number, Occupant[]>>();

/**
 * Cells occupied by island objects (cached by object array identity). An object whose spatial definition
 * cannot be found (e.g. a ref missing from content) at least protects its pivot cell.
 */
export function occupancy(root: SaveRoot, content: ContentLookup, islandIx: number): Map<number, Occupant[]> {
  const objects = root.islands[islandIx]!.objects;
  const hit = cache.get(objects);
  if (hit) return hit;
  const map = new Map<number, Occupant[]>();
  const add = (cx: number, cz: number, o: Occupant) => {
    const k = cellKey(cx, cz);
    const list = map.get(k);
    if (list) list.push(o);
    else map.set(k, [o]);
  };
  for (const o of objects) {
    const ref = o[1] >= 0 ? root.idTable[o[1]] : undefined;
    const sp = ref ? spatialFor(content, ref) : undefined;
    if (!sp) {
      add(Math.floor(o[2] / CELL_U), Math.floor(o[4] / CELL_U), { uid: o[0], layer: 2, building: false });
      continue;
    }
    const occ: Occupant = { uid: o[0], layer: sp.layer, building: sp.overlapClass === "building" };
    for (const [cx, cz] of objectFootprint(sp, [o[2], o[3], o[4]], o[5])) add(cx, cz, occ);
  }
  cache.set(objects, map);
  return map;
}
