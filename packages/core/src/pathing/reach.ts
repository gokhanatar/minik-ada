import { cellIx, DIRS, heightStep, type Cell, type NavGrid } from "./grid";

/**
 * Reachability queries (docs/20 §3.4 "unreachable target", docs/15 BLOCKED rule).
 * Connectivity is the same as A*: 8 directions, no corner cutting. Component labels are cached by grid version.
 */

interface Labels {
  version: number;
  label: Int32Array;
}

const labelsByGrid = new WeakMap<NavGrid, Labels>();

function flood(grid: NavGrid, seed: number, label: Int32Array, id: number, extraBlocked?: ReadonlySet<number>): void {
  const W = grid.w;
  const H = grid.h;
  const cost = grid.cost;
  const open = (i: number) => cost[i]! > 0 && !(extraBlocked && extraBlocked.has(i));
  const stack = [seed];
  label[seed] = id;
  while (stack.length) {
    const cur = stack.pop()!;
    const cx = cur % W;
    const cz = (cur / W) | 0;
    for (let d = 0; d < 8; d++) {
      const dir = DIRS[d]!;
      const nx = cx + dir[0];
      const nz = cz + dir[1];
      if (nx < 0 || nz < 0 || nx >= W || nz >= H) continue;
      const n = nz * W + nx;
      if (label[n] !== -1 || !open(n)) continue;
      if (d >= 4 && (!open(cz * W + nx) || !open(nz * W + cx))) continue;
      if (!heightStep(grid, cur, n, dir[0], dir[1])) continue;
      label[n] = id;
      stack.push(n);
    }
  }
}

/** Component labels: unwalkable cell -1, others 0.. component number. */
export function components(grid: NavGrid): Int32Array {
  const cached = labelsByGrid.get(grid);
  if (cached && cached.version === grid.version) return cached.label;
  const label = new Int32Array(grid.w * grid.h).fill(-1);
  let id = 0;
  for (let i = 0; i < label.length; i++) if (label[i] === -1 && grid.cost[i]! > 0) flood(grid, i, label, id++);
  labelsByGrid.set(grid, { version: grid.version, label });
  return label;
}

/** Component of the cell; -1 if unwalkable or outside the grid. */
export function componentOf(grid: NavGrid, c: Cell): number {
  const i = cellIx(grid, c[0], c[1]);
  return i < 0 ? -1 : components(grid)[i]!;
}

/** Whether there is a walkable path from cell `from` to cell `to`. */
export function reachable(grid: NavGrid, from: Cell, to: Cell): boolean {
  const a = componentOf(grid, from);
  return a >= 0 && a === componentOf(grid, to);
}

/**
 * Hypothetical blocking: if the `blocked` cells (grid indices) were blocked, could all pairs
 * still reach each other. For placement's BLOCKED rule (door -> Arrival Point).
 */
export function stillConnected(grid: NavGrid, blocked: ReadonlySet<number>, pairs: ReadonlyArray<readonly [Cell, Cell]>): boolean {
  for (const [a, b] of pairs) {
    const ia = cellIx(grid, a[0], a[1]);
    const ib = cellIx(grid, b[0], b[1]);
    if (ia < 0 || ib < 0 || blocked.has(ia) || blocked.has(ib) || grid.cost[ia] === 0 || grid.cost[ib] === 0) return false;
    const label = new Int32Array(grid.w * grid.h).fill(-1);
    flood(grid, ia, label, 0, blocked);
    if (label[ib] !== 0) return false;
  }
  return true;
}
