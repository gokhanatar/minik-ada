import type { Creation, SaveRoot } from "@minik/schema";
import type { ContentLookup } from "../../ports";
import { creationIndex, defOfRef } from "./defs";
import type { PartGeom, WBox } from "./geom";
import { graphFor } from "./model";
import { statusOf } from "./support";

/**
 * Creation Health (docs/14 §3.16, plan §4.8): informational only; no score or penalty, no red.
 * Yellow conditions: part count >= 90% of the budget, unsupported parts, duplicates in the same spot,
 * coplanar faces (z-fight risk), excessive interpenetration, complexity. Proximity to the box edge
 * is informational only. The yellow badge does not block Finish (only unsupported parts do).
 */

export interface CreationHealth {
  level: "green" | "yellow";
  parts: { count: number; budget: number; warn: boolean };
  unsupported: { pids: number[]; warn: boolean };
  duplicates: { pairs: Array<[number, number]>; warn: boolean };
  coplanar: { pairs: Array<[number, number]>; warn: boolean };
  buried: { pids: number[]; warn: boolean };
  complexity: { tris: number; budget: number; warn: boolean };
  nearBox: { pids: number[] };
}

/** Baked LOD0 triangle cap: part budget x 80 (docs/14 §3.15). */
export const TRIS_PER_PART_BUDGET = 80;

const boxAabb = (b: WBox): [number, number, number, number, number, number] => [b.minX, 2 * b.y0, b.minZ, b.maxX, 2 * b.y1, b.maxZ];

function neighbors(geoms: ReadonlyMap<number, PartGeom>, grid: ReadonlyMap<number, readonly number[]>, cellsOfPid: (pid: number) => number[], pid: number): number[] {
  const out = new Set<number>();
  for (const cell of cellsOfPid(pid)) for (const q of grid.get(cell) ?? []) if (q > pid && geoms.has(q)) out.add(q);
  return [...out].sort((a, b) => a - b);
}

export function creationHealth(root: SaveRoot, content: ContentLookup, c: Creation): CreationHealth {
  const byId = creationIndex(root);
  const g = graphFor(root, content, c, byId);
  const tuples = new Map(c.parts.map((t) => [t[0], t]));
  const cellIndex = new Map<number, number[]>();
  for (const [cell, list] of g.grid) for (const p of list) (cellIndex.get(p) ?? cellIndex.set(p, []).get(p)!).push(cell);
  const cellsOfPid = (pid: number) => cellIndex.get(pid) ?? [];

  const unsupported = [...g.geoms.keys()].filter((p) => statusOf(g, p) !== "OK").sort((a, b) => a - b);
  const duplicates: Array<[number, number]> = [];
  const coplanar: Array<[number, number]> = [];
  const inside = new Map<number, number>();
  for (const [pid, pg] of [...g.geoms.entries()].sort((a, b) => a[0] - b[0])) {
    const ta = tuples.get(pid)!;
    for (const q of neighbors(g.geoms, g.grid, cellsOfPid, pid)) {
      const tb = tuples.get(q)!;
      const qg = g.geoms.get(q)!;
      if (ta[1] === tb[1] && ta.slice(2, 10).every((v, i) => v === tb[i + 2])) duplicates.push([pid, q]);
      if (!pg.exact || !qg.exact) continue;
      let cop = false;
      for (const a of pg.boxes) {
        for (const b of qg.boxes) {
          const A = boxAabb(a);
          const B = boxAabb(b);
          const ov = [0, 1, 2].map((k) => Math.min(A[k + 3]!, B[k + 3]!) - Math.max(A[k]!, B[k]!));
          if (ov.every((o) => o > 0)) {
            const v = ov[0]! * ov[1]! * ov[2]!;
            inside.set(pid, (inside.get(pid) ?? 0) + v);
            inside.set(q, (inside.get(q) ?? 0) + v);
          }
          // Faces pointing the same way on the same plane with overlapping areas -> z-fight risk.
          for (let k = 0; k < 3 && !cop; k++) {
            const o1 = ov[(k + 1) % 3]!;
            const o2 = ov[(k + 2) % 3]!;
            // Bottom faces sitting on the ground are invisible; not counted.
            const sameMin = A[k] === B[k] && !(k === 1 && A[1] === 0);
            if (o1 > 0 && o2 > 0 && (sameMin || A[k + 3] === B[k + 3]) && ta[10] !== tb[10]) cop = true;
          }
        }
      }
      if (cop) coplanar.push([pid, q]);
    }
  }
  const buried: number[] = [];
  for (const [pid, pg] of g.geoms) {
    if (!pg.exact) continue;
    const own = pg.boxes.reduce((s, b) => {
      const A = boxAabb(b);
      return s + (A[3] - A[0]) * (A[4] - A[1]) * (A[5] - A[2]);
    }, 0);
    if (own > 0 && (inside.get(pid) ?? 0) * 10 >= own * 9) buried.push(pid);
  }
  buried.sort((a, b) => a - b);

  let tris = 0;
  for (const t of c.parts) {
    const def = defOfRef(root, content, t[1], t[14], byId);
    tris += def ? (def.module !== undefined ? (def.moduleCost ?? 1) * 400 : def.tris) : 0;
  }
  const triBudget = c.maxParts * TRIS_PER_PART_BUDGET;
  const nearBox: number[] = [];
  for (const [pid, pg] of g.geoms) {
    const [x0, , z0, x1, y1, z1] = pg.aabb;
    if (x0 < 16 || z0 < 16 || x1 > c.box[0] - 16 || z1 > c.box[2] - 16 || y1 > c.box[1] - 16) nearBox.push(pid);
  }
  nearBox.sort((a, b) => a - b);

  const parts = { count: c.parts.length, budget: c.maxParts, warn: c.parts.length * 10 >= c.maxParts * 9 };
  const res: CreationHealth = {
    level: "green",
    parts,
    unsupported: { pids: unsupported, warn: unsupported.length > 0 },
    duplicates: { pairs: duplicates, warn: duplicates.length > 0 },
    coplanar: { pairs: coplanar, warn: coplanar.length > 0 },
    buried: { pids: buried, warn: buried.length > 0 },
    complexity: { tris, budget: triBudget, warn: tris * 10 >= triBudget * 9 },
    nearBox: { pids: nearBox },
  };
  if (parts.warn || res.unsupported.warn || res.duplicates.warn || res.coplanar.warn || res.buried.warn || res.complexity.warn) res.level = "yellow";
  return res;
}
