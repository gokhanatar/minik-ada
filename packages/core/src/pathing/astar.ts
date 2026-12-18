import { cellIx, cellXZ, diagCost, DIAG_U, DIRS, heightStep, MIN_COST, STEP_U, type Cell, type NavGrid } from "./grid";

/**
 * A* (docs/20 §3.4): 8 directions, diagonal step x 1.414, no corner cutting, octile distance heuristic x 12.
 * Integer cost; fixed tie order (f, then h, then index) -> same input, same path.
 * Scratch buffers are allocated once per grid and reset with a stamp counter (no allocation per query).
 */

export interface Path {
  /** World cells, start and goal included. */
  cells: Array<[number, number]>;
  /** Grid indices (same order as `cells`). */
  ix: number[];
  /** Toplam A* maliyeti. */
  cost: number;
  /** Walk length (U): straight step 16, diagonal 23. */
  lengthU: number;
  /** Waypoints smoothed by line of sight (start and goal included). */
  waypoints: Array<[number, number]>;
}

interface Scratch {
  stamp: Uint32Array;
  closed: Uint32Array;
  g: Int32Array;
  parent: Int32Array;
  heapF: Int32Array;
  heapH: Int32Array;
  heapN: Int32Array;
  run: number;
}

const scratchByGrid = new WeakMap<NavGrid, Scratch>();

function scratch(grid: NavGrid): Scratch {
  const n = grid.w * grid.h;
  let s = scratchByGrid.get(grid);
  if (!s) {
    s = {
      stamp: new Uint32Array(n),
      closed: new Uint32Array(n),
      g: new Int32Array(n),
      parent: new Int32Array(n),
      heapF: new Int32Array(n * 2),
      heapH: new Int32Array(n * 2),
      heapN: new Int32Array(n * 2),
      run: 0,
    };
    scratchByGrid.set(grid, s);
  }
  return s;
}

function grow(s: Scratch): void {
  const len = s.heapF.length * 2;
  const f = new Int32Array(len);
  const h = new Int32Array(len);
  const nn = new Int32Array(len);
  f.set(s.heapF);
  h.set(s.heapH);
  nn.set(s.heapN);
  s.heapF = f;
  s.heapH = h;
  s.heapN = nn;
}

const less = (s: Scratch, a: number, b: number) =>
  s.heapF[a]! < s.heapF[b]! || (s.heapF[a] === s.heapF[b] && (s.heapH[a]! < s.heapH[b]! || (s.heapH[a] === s.heapH[b] && s.heapN[a]! < s.heapN[b]!)));

function swap(s: Scratch, a: number, b: number): void {
  const f = s.heapF[a]!;
  const h = s.heapH[a]!;
  const n = s.heapN[a]!;
  s.heapF[a] = s.heapF[b]!;
  s.heapH[a] = s.heapH[b]!;
  s.heapN[a] = s.heapN[b]!;
  s.heapF[b] = f;
  s.heapH[b] = h;
  s.heapN[b] = n;
}

function push(s: Scratch, size: number, f: number, h: number, node: number): number {
  if (size >= s.heapF.length) grow(s);
  let i = size;
  s.heapF[i] = f;
  s.heapH[i] = h;
  s.heapN[i] = node;
  while (i > 0) {
    const p = (i - 1) >> 1;
    if (!less(s, i, p)) break;
    swap(s, i, p);
    i = p;
  }
  return size + 1;
}

function pop(s: Scratch, size: number): number {
  const last = size - 1;
  swap(s, 0, last);
  let i = 0;
  for (;;) {
    const l = 2 * i + 1;
    const r = l + 1;
    let m = i;
    if (l < last && less(s, l, m)) m = l;
    if (r < last && less(s, r, m)) m = r;
    if (m === i) break;
    swap(s, i, m);
    i = m;
  }
  return last;
}

function heuristic(dx: number, dz: number): number {
  const ax = dx < 0 ? -dx : dx;
  const az = dz < 0 ? -dz : dz;
  const lo = ax < az ? ax : az;
  const hi = ax < az ? az : ax;
  return MIN_COST * (hi - lo) + diagCost(MIN_COST) * lo;
}

/**
 * Shortest path. The start cell may be unwalkable (so an NPC stuck in a closed cell can get out);
 * `null` if the goal is unwalkable or unreachable.
 */
export function findPath(grid: NavGrid, from: Cell, to: Cell): Path | null {
  const start = cellIx(grid, from[0], from[1]);
  const goal = cellIx(grid, to[0], to[1]);
  if (start < 0 || goal < 0 || grid.cost[goal] === 0) return null;
  if (start === goal) return build(grid, [start], 0);

  const s = scratch(grid);
  s.run = (s.run + 1) >>> 0;
  if (s.run === 0) {
    s.stamp.fill(0);
    s.closed.fill(0);
    s.run = 1;
  }
  const run = s.run;
  const W = grid.w;
  const H = grid.h;
  const cost = grid.cost;
  const gx = goal % W;
  const gz = (goal / W) | 0;

  s.stamp[start] = run;
  s.g[start] = 0;
  s.parent[start] = -1;
  let size = push(s, 0, heuristic((start % W) - gx, ((start / W) | 0) - gz), 0, start);

  while (size > 0) {
    const cur = s.heapN[0]!;
    size = pop(s, size);
    if (s.closed[cur] === run) continue;
    s.closed[cur] = run;
    if (cur === goal) return reconstruct(grid, s, goal);
    const cx = cur % W;
    const cz = (cur / W) | 0;
    const gCur = s.g[cur]!;
    for (let d = 0; d < 8; d++) {
      const dir = DIRS[d]!;
      const nx = cx + dir[0];
      const nz = cz + dir[1];
      if (nx < 0 || nz < 0 || nx >= W || nz >= H) continue;
      const n = nz * W + nx;
      const c = cost[n]!;
      if (c === 0 || s.closed[n] === run) continue;
      let step = c;
      if (d >= 4) {
        // No corner cutting: both orthogonal neighbors must be walkable.
        if (cost[cz * W + nx] === 0 || cost[nz * W + cx] === 0) continue;
        step = diagCost(c);
      }
      if (!heightStep(grid, cur, n, dir[0], dir[1])) continue;
      const gN = gCur + step;
      if (s.stamp[n] === run && s.g[n]! <= gN) continue;
      s.stamp[n] = run;
      s.g[n] = gN;
      s.parent[n] = cur;
      const h = heuristic(nx - gx, nz - gz);
      size = push(s, size, gN + h, h, n);
    }
  }
  return null;
}

function reconstruct(grid: NavGrid, s: Scratch, goal: number): Path {
  const out: number[] = [];
  for (let n = goal; n !== -1; n = s.parent[n]!) out.push(n);
  out.reverse();
  return build(grid, out, s.g[goal]!);
}

function build(grid: NavGrid, ix: number[], cost: number): Path {
  const cells = ix.map((i) => cellXZ(grid, i));
  let lengthU = 0;
  for (let i = 1; i < cells.length; i++) {
    const a = cells[i - 1]!;
    const b = cells[i]!;
    lengthU += a[0] !== b[0] && a[1] !== b[1] ? DIAG_U : STEP_U;
  }
  return { cells, ix, cost, lengthU, waypoints: smooth(grid, cells) };
}

/**
 * Line of sight: is every cell touched by the line between two cell centers walkable
 * (integer supercover walk; when passing through a corner both side cells are checked).
 */
export function lineOfSight(grid: NavGrid, a: Cell, b: Cell): boolean {
  let x = a[0];
  let z = a[1];
  const dx = b[0] - a[0];
  const dz = b[1] - a[1];
  const nx = Math.abs(dx);
  const nz = Math.abs(dz);
  const sx = dx > 0 ? 1 : -1;
  const sz = dz > 0 ? 1 : -1;
  const ok = (cx: number, cz: number) => {
    const i = cellIx(grid, cx, cz);
    return i >= 0 && grid.cost[i]! > 0;
  };
  if (!ok(x, z)) return false;
  for (let ix = 0, iz = 0; ix < nx || iz < nz; ) {
    const decision = (1 + 2 * ix) * nz - (1 + 2 * iz) * nx;
    const px = x;
    const pz = z;
    if (decision === 0) {
      if (!ok(x + sx, z) || !ok(x, z + sz)) return false;
      x += sx;
      z += sz;
      ix++;
      iz++;
    } else if (decision < 0) {
      x += sx;
      ix++;
    } else {
      z += sz;
      iz++;
    }
    if (!ok(x, z)) return false;
    // Terrain: a line crossing a cliff does not count as line of sight (height hook).
    if (!heightStep(grid, cellIx(grid, px, pz), cellIx(grid, x, z), x - px, z - pz)) return false;
  }
  return true;
}

/** Forward smoothing: advance until line of sight breaks, then the previous cell becomes a waypoint (O(n x line)). */
function smooth(grid: NavGrid, cells: Array<[number, number]>): Array<[number, number]> {
  const last = cells.length - 1;
  if (last <= 1) return cells.map((c) => [c[0], c[1]]);
  const out: Array<[number, number]> = [[cells[0]![0], cells[0]![1]]];
  let anchor = 0;
  for (let j = 2; j <= last; j++) {
    if (!lineOfSight(grid, cells[anchor]!, cells[j]!)) {
      anchor = j - 1;
      out.push([cells[anchor]![0], cells[anchor]![1]]);
    }
  }
  out.push([cells[last]![0], cells[last]![1]]);
  return out;
}
