import { pathing, type ContentLookup } from "@minik/core";
import type { SaveRoot } from "@minik/schema";

/**
 * The character's pathfinding view (docs/12 §3.4, docs/20 §3.4): the core grid (unopened parcels,
 * water and solid footprints are not walkable) + path cache. World meters <-> cells (1 cell = 1 m, corners
 * at integers). Pure; when state changes `refresh` updates incrementally.
 */

export type Pt = { x: number; z: number };
type Cell = readonly [number, number];

export const cellOfM = (x: number, z: number): [number, number] => [Math.floor(x), Math.floor(z)];
export const centerOf = (c: Cell): Pt => ({ x: c[0] + 0.5, z: c[1] + 0.5 });

export interface Route {
  /** Waypoints (m), excluding the start and including the target. */
  points: Pt[];
  /** Heading to the nearest reachable cell because the target is unreachable. */
  partial: boolean;
  /** Total length (m). */
  length: number;
}

export class AvatarNav {
  readonly nav: pathing.IslandNav;
  private readonly cache: pathing.PathCache;

  constructor(root: SaveRoot, private readonly content: ContentLookup) {
    this.nav = pathing.buildIslandNav(root, content);
    this.cache = new pathing.PathCache(this.nav.grid);
  }

  /** Number of changed cells. */
  refresh(root: SaveRoot): number {
    return pathing.refreshIslandNav(this.nav, root, this.content).length;
  }

  walkable(c: Cell): boolean {
    const g = this.nav.grid;
    const i = pathing.cellIx(g, c[0], c[1]);
    return i >= 0 && g.cost[i]! > 0;
  }

  private comp(c: Cell): number {
    return pathing.componentOf(this.nav.grid, c);
  }

  /** Nearest walkable cell; otherwise null. */
  nearest(c: Cell, maxR = 8): [number, number] | null {
    const i = pathing.nearestWalkable(this.nav.grid, c, maxR);
    return i < 0 ? null : pathing.cellXZ(this.nav.grid, i);
  }

  /**
   * The cell in `from`'s component closest to `to` (ring search, at most `maxR`). If the target is unreachable
   * the character walks here (docs/12 §3.4 rule 7).
   */
  nearestReachable(from: Cell, to: Cell, maxR = 12): [number, number] | null {
    const k = this.comp(from);
    if (k < 0) return null;
    if (this.comp(to) === k) return [to[0], to[1]];
    let best: [number, number] | null = null;
    let bestD = Infinity;
    for (let r = 1; r <= maxR; r++) {
      for (let dz = -r; dz <= r; dz++) {
        for (let dx = -r; dx <= r; dx++) {
          if (Math.max(Math.abs(dx), Math.abs(dz)) !== r) continue;
          const c: Cell = [to[0] + dx, to[1] + dz];
          if (this.comp(c) !== k) continue;
          const d = dx * dx + dz * dz;
          if (d < bestD) {
            bestD = d;
            best = [c[0], c[1]];
          }
        }
      }
      if (best) return best;
    }
    if (maxR === 0) return null;
    // Far sea tap: the nearest among all cells of the component (48 x 48 grid, cheap).
    const g = this.nav.grid;
    const label = pathing.components(g);
    for (let i = 0; i < label.length; i++) {
      if (label[i] !== k) continue;
      const [cx, cz] = pathing.cellXZ(g, i);
      const d = (cx - to[0]) ** 2 + (cz - to[1]) ** 2;
      if (d < bestD) {
        bestD = d;
        best = [cx, cz];
      }
    }
    return best;
  }

  /**
   * Route from point `from` to point `to`. If the target cell is walkable and reachable it ends exactly
   * at the tapped point; otherwise at the center of the nearest reachable cell (`partial`).
   */
  route(from: Pt, to: Pt): Route | null {
    const fc = cellOfM(from.x, from.z);
    const tc = cellOfM(to.x, to.z);
    const goal = this.nearestReachable(fc, tc);
    if (!goal) return null;
    const exact = goal[0] === tc[0] && goal[1] === tc[1];
    const p = this.cache.find(fc, goal);
    if (!p) return null;
    const points: Pt[] = p.waypoints.slice(1).map(centerOf);
    const end = exact ? { x: to.x, z: to.z } : centerOf(goal);
    if (points.length) points[points.length - 1] = end;
    else points.push(end);
    let length = 0;
    let prev = from;
    for (const q of points) {
      length += Math.hypot(q.x - prev.x, q.z - prev.z);
      prev = q;
    }
    return { points, partial: !exact, length };
  }

  /** Cells surrounding the object's footprint that are reachable from `from` (near to far). */
  approachCells(from: Pt, cells: readonly Cell[]): Array<[number, number]> {
    const fc = cellOfM(from.x, from.z);
    const k = this.comp(fc);
    const own = new Set(cells.map((c) => `${c[0]},${c[1]}`));
    const seen = new Set<string>();
    const out: Array<[number, number]> = [];
    for (const c of cells) {
      for (let dz = -1; dz <= 1; dz++) {
        for (let dx = -1; dx <= 1; dx++) {
          const n: [number, number] = [c[0] + dx, c[1] + dz];
          const key = `${n[0]},${n[1]}`;
          if (own.has(key) || seen.has(key)) continue;
          seen.add(key);
          if (k >= 0 && this.comp(n) === k) out.push(n);
        }
      }
    }
    const d = (c: Cell) => (c[0] + 0.5 - from.x) ** 2 + (c[1] + 0.5 - from.z) ** 2;
    // An orthogonal neighbor is slightly preferred over a diagonal one (facing the object is more natural).
    const diag = (c: Cell) => (cells.some((o) => Math.abs(o[0] - c[0]) + Math.abs(o[1] - c[1]) === 1) ? 0 : 1);
    return out.sort((a, b) => d(a) + diag(a) * 0.6 - d(b) - diag(b) * 0.6);
  }
}
