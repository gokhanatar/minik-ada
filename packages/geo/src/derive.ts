import { v3, type Vec3 } from "./math";
import { bounds, type Mesh } from "./mesh";
import {
  COLL_EMPTY_MAX,
  COLL_INSET_U,
  COLL_MAX_BOXES,
  COLL_VOXEL_U,
  FOOTPRINT_CELL_FILL,
  SOCKET_FACE_MIN_U2,
  SOCKET_MERGE_U,
  SOCKETS_MAX,
  U_PER_M,
} from "./quality";

/** Integer U box (K8). */
export interface BoxU {
  readonly min: readonly [number, number, number];
  readonly max: readonly [number, number, number];
}

export interface Footprint {
  /** Cell count (x). */
  readonly w: number;
  /** Cell count (z). */
  readonly d: number;
  /** Row-major (z row, x column), 1 = filled. */
  readonly mask: readonly number[];
  readonly full: boolean;
  /** Smallest corner of the grid relative to the pivot (U). */
  readonly origin: readonly [number, number];
  /** Whether the pivot parity holds (odd size at a cell center, even size at a cell edge). */
  readonly parityOk: boolean;
}

export type AxisDir = "+x" | "-x" | "+y" | "-y" | "+z" | "-z";

export interface SocketU {
  readonly id: string;
  readonly type: string;
  readonly pos: readonly [number, number, number];
  readonly normal: AxisDir;
  readonly auto: boolean;
}

const toU = (m: number) => m * U_PER_M;
/** Only boxes whose base starts below this height (0.5 m) go into the footprint. */
export const FOOTPRINT_SLAB_U = 8;

export function visualBoundsU(mesh: Mesh): BoxU {
  const b = bounds(mesh);
  const r = (x: number, f: (v: number) => number) => {
    const v = f(Math.round(toU(x) * 1e4) / 1e4);
    return v === 0 ? 0 : v;
  };
  return {
    min: [r(b.min[0], Math.floor), r(b.min[1], Math.floor), r(b.min[2], Math.floor)],
    max: [r(b.max[0], Math.ceil), r(b.max[1], Math.ceil), r(b.max[2], Math.ceil)],
  };
}

export interface VoxelGrid {
  readonly origin: readonly [number, number, number];
  readonly size: number;
  readonly n: readonly [number, number, number];
  readonly occ: Uint8Array;
}

/**
 * Solid voxelization (in U space, cells of `size` U). Surface sampling + winding number with vertical rays
 * (correct fill for interpenetrating closed parts too).
 */
export function voxelize(mesh: Mesh, size = COLL_VOXEL_U): VoxelGrid {
  const vb = visualBoundsU(mesh);
  const o: [number, number, number] = [0, 0, 0];
  const n: [number, number, number] = [1, 1, 1];
  for (let a = 0; a < 3; a++) {
    o[a] = Math.floor(vb.min[a]! / size) * size;
    n[a] = Math.max(1, Math.ceil((vb.max[a]! - o[a]!) / size));
  }
  const occ = new Uint8Array(n[0] * n[1] * n[2]);
  const P = mesh.positions;
  const I = mesh.indices;
  const idx = (x: number, y: number, z: number) => x + n[0] * (y + n[1] * z);
  const cell = (u: number, a: number) => Math.min(n[a]! - 1, Math.max(0, Math.floor((u - o[a]!) / size)));
  const tri = (t: number): [Vec3, Vec3, Vec3] => {
    const g = (k: number): Vec3 => [toU(P[k * 3]!), toU(P[k * 3 + 1]!), toU(P[k * 3 + 2]!)];
    return [g(I[t]!), g(I[t + 1]!), g(I[t + 2]!)];
  };
  // 1) surface: samples inside triangles, pushed slightly inward against the normal
  for (let t = 0; t < I.length; t += 3) {
    const [a, b, c] = tri(t);
    const fn = v3.cross(v3.sub(b, a), v3.sub(c, a));
    const fl = v3.len(fn);
    if (fl < 1e-12) continue;
    const inward = v3.scale(fn, -0.02 / fl);
    const maxEdge = Math.max(v3.len(v3.sub(b, a)), v3.len(v3.sub(c, b)), v3.len(v3.sub(a, c)));
    const k = Math.max(1, Math.ceil(maxEdge / (size * 0.4)));
    for (let i = 0; i <= k; i++) {
      for (let j = 0; j <= k - i; j++) {
        const u = i / k, w = j / k;
        const p = v3.add(v3.add(a, v3.add(v3.scale(v3.sub(b, a), u), v3.scale(v3.sub(c, a), w))), inward);
        occ[idx(cell(p[0], 0), cell(p[1], 1), cell(p[2], 2))] = 1;
      }
    }
  }
  // 2) interior: an upward ray from each column center, intervals with winding number > 0
  const tris: { a: Vec3; b: Vec3; c: Vec3; ny: number; x0: number; x1: number; z0: number; z1: number }[] = [];
  for (let t = 0; t < I.length; t += 3) {
    const [a, b, c] = tri(t);
    const ny = (b[2] - a[2]) * (c[0] - a[0]) - (b[0] - a[0]) * (c[2] - a[2]);
    if (Math.abs(ny) < 1e-12) continue;
    tris.push({ a, b, c, ny, x0: Math.min(a[0], b[0], c[0]), x1: Math.max(a[0], b[0], c[0]), z0: Math.min(a[2], b[2], c[2]), z1: Math.max(a[2], b[2], c[2]) });
  }
  const hits: [number, number][] = [];
  for (let iz = 0; iz < n[2]; iz++) {
    for (let ix = 0; ix < n[0]; ix++) {
      const x = o[0] + (ix + 0.5) * size + 1.37e-4;
      const z = o[2] + (iz + 0.5) * size + 2.71e-4;
      hits.length = 0;
      for (const T of tris) {
        if (x < T.x0 || x > T.x1 || z < T.z0 || z > T.z1) continue;
        const { a, b, c } = T;
        const d = (b[0] - a[0]) * (c[2] - a[2]) - (c[0] - a[0]) * (b[2] - a[2]);
        const l1 = ((x - a[0]) * (c[2] - a[2]) - (c[0] - a[0]) * (z - a[2])) / d;
        const l2 = ((b[0] - a[0]) * (z - a[2]) - (x - a[0]) * (b[2] - a[2])) / d;
        if (l1 < 0 || l2 < 0 || l1 + l2 > 1) continue;
        const y = a[1] + l1 * (b[1] - a[1]) + l2 * (c[1] - a[1]);
        hits.push([y, T.ny > 0 ? -1 : 1]);
      }
      if (hits.length < 2) continue;
      hits.sort((p, q) => p[0] - q[0] || p[1] - q[1]);
      let wind = 0;
      for (let h = 0; h < hits.length - 1; h++) {
        wind += hits[h]![1];
        if (wind <= 0) continue;
        const y0 = hits[h]![0], y1 = hits[h + 1]![0];
        for (let iy = 0; iy < n[1]; iy++) {
          const yc = o[1] + (iy + 0.5) * size;
          if (yc >= y0 && yc <= y1) occ[idx(ix, iy, iz)] = 1;
        }
      }
    }
  }
  return { origin: o, size, n, occ };
}

type VBox = [number, number, number, number, number, number]; // x0 y0 z0 x1 y1 z1 (upper bound exclusive)

export interface CollisionResult {
  readonly boxes: BoxU[];
  /** true if the empty-space ratio did not hold even with 4 boxes (informational; not an error). */
  readonly coarse: boolean;
}

/** docs/48 §3.4: 1..4 AABBs, empty-space ratio <= 25%, 1 U inside the visual bounds. */
export function deriveCollision(mesh: Mesh, grid: VoxelGrid = voxelize(mesh)): CollisionResult {
  const { n, occ } = grid;
  const [nx, ny, nz] = n;
  // 3D prefix sum
  const S = new Int32Array((nx + 1) * (ny + 1) * (nz + 1));
  const si = (x: number, y: number, z: number) => x + (nx + 1) * (y + (ny + 1) * z);
  for (let z = 1; z <= nz; z++) {
    for (let y = 1; y <= ny; y++) {
      for (let x = 1; x <= nx; x++) {
        S[si(x, y, z)] =
          occ[x - 1 + nx * (y - 1 + ny * (z - 1))]! +
          S[si(x - 1, y, z)]! + S[si(x, y - 1, z)]! + S[si(x, y, z - 1)]! -
          S[si(x - 1, y - 1, z)]! - S[si(x - 1, y, z - 1)]! - S[si(x, y - 1, z - 1)]! +
          S[si(x - 1, y - 1, z - 1)]!;
      }
    }
  }
  const count = (b: VBox) =>
    S[si(b[3], b[4], b[5])]! - S[si(b[0], b[4], b[5])]! - S[si(b[3], b[1], b[5])]! - S[si(b[3], b[4], b[2])]! +
    S[si(b[0], b[1], b[5])]! + S[si(b[0], b[4], b[2])]! + S[si(b[3], b[1], b[2])]! - S[si(b[0], b[1], b[2])]!;
  const vol = (b: VBox) => (b[3] - b[0]) * (b[4] - b[1]) * (b[5] - b[2]);
  const tight = (b: VBox): VBox | null => {
    if (count(b) === 0) return null;
    const t: VBox = [...b];
    for (let a = 0; a < 3; a++) {
      while (t[a + 3]! - t[a]! > 1) {
        const slab: VBox = [...t];
        slab[a + 3] = t[a]! + 1;
        if (count(slab) > 0) break;
        t[a] = t[a]! + 1;
      }
      while (t[a + 3]! - t[a]! > 1) {
        const slab: VBox = [...t];
        slab[a] = t[a + 3]! - 1;
        if (count(slab) > 0) break;
        t[a + 3] = t[a + 3]! - 1;
      }
    }
    return t;
  };
  const empty = (b: VBox) => vol(b) - count(b);
  const ratio = (b: VBox) => empty(b) / vol(b);

  const all = tight([0, 0, 0, nx, ny, nz]);
  if (!all) return { boxes: [], coarse: false };
  let boxes: VBox[] = [all];
  while (boxes.length < COLL_MAX_BOXES) {
    let pick = -1;
    for (let i = 0; i < boxes.length; i++) {
      const b = boxes[i]!;
      if (ratio(b) > COLL_EMPTY_MAX && (pick < 0 || empty(b) > empty(boxes[pick]!))) pick = i;
    }
    if (pick < 0) break;
    const b = boxes[pick]!;
    let best: [VBox, VBox] | null = null;
    let bestCost = Infinity;
    let bestGood = -1;
    for (let a = 0; a < 3; a++) {
      // each piece is at least 2 voxels thick to avoid producing thin slice boxes
      for (let c = b[a]! + 2; c <= b[a + 3]! - 2; c++) {
        const L: VBox = [...b];
        L[a + 3] = c;
        const R: VBox = [...b];
        R[a] = c;
        const tl = tight(L), tr = tight(R);
        if (!tl || !tr) continue;
        const cost = vol(tl) + vol(tr);
        const good = Number(ratio(tl) <= COLL_EMPTY_MAX) + Number(ratio(tr) <= COLL_EMPTY_MAX);
        if (cost < bestCost || (cost === bestCost && good > bestGood)) {
          bestCost = cost;
          bestGood = good;
          best = [tl, tr];
        }
      }
    }
    // if the volume does not shrink, only allow a split that makes at least one piece "good" (table: top + legs)
    if (!best || bestCost > vol(b) || (bestCost === vol(b) && bestGood < 1)) break;
    boxes = [...boxes.slice(0, pick), best[0], best[1], ...boxes.slice(pick + 1)];
  }
  const coarse = boxes.some((b) => ratio(b) > COLL_EMPTY_MAX);
  const vb = visualBoundsU(mesh);
  const { origin: o, size } = grid;
  const out: BoxU[] = boxes.map((b) => {
    const min: number[] = [], max: number[] = [];
    for (let a = 0; a < 3; a++) {
      let lo = Math.max(vb.min[a]!, o[a]! + b[a]! * size);
      let hi = Math.min(vb.max[a]!, o[a]! + b[a + 3]! * size);
      const groundContact = a === 1 && lo <= vb.min[1];
      if (hi - lo > 2 * COLL_INSET_U) {
        if (!groundContact) lo += COLL_INSET_U;
        hi -= COLL_INSET_U;
      }
      min.push(lo);
      max.push(hi);
    }
    return { min: [min[0]!, min[1]!, min[2]!], max: [max[0]!, max[1]!, max[2]!] };
  });
  return { boxes: out, coarse };
}

/**
 * Footprint (docs/48 §3.4): the xz projection of the collision boxes onto 16 U cells; a cell is filled
 * if >= 25% of it is covered. The alignment that matches the pivot parity is chosen.
 */
export function deriveFootprint(all: readonly BoxU[]): Footprint {
  // boxes in the ground layer (a canopy, umbrella dome or mailbox body does not occupy the ground)
  const floor = all.reduce((m, q) => Math.min(m, q.min[1]), Infinity);
  const grounded = all.filter((b) => b.min[1] < floor + FOOTPRINT_SLAB_U);
  const boxes = grounded.length > 0 ? grounded : all;
  if (boxes.length === 0) return { w: 1, d: 1, mask: [1], full: true, origin: [-8, -8], parityOk: true };
  let x0 = Infinity, x1 = -Infinity, z0 = Infinity, z1 = -Infinity;
  for (const b of boxes) {
    x0 = Math.min(x0, b.min[0]);
    x1 = Math.max(x1, b.max[0]);
    z0 = Math.min(z0, b.min[2]);
    z1 = Math.max(z1, b.max[2]);
  }
  // xz coverage map at 1 U resolution
  const W = x1 - x0, D = z1 - z0;
  const cov = new Uint8Array(Math.max(1, W * D));
  for (const b of boxes) {
    for (let z = b.min[2]; z < b.max[2]; z++) for (let x = b.min[0]; x < b.max[0]; x++) cov[(x - x0) + (z - z0) * W] = 1;
  }
  const covered = (x: number, z: number) => (x >= x0 && x < x1 && z >= z0 && z < z1 ? cov[(x - x0) + (z - z0) * W]! : 0);
  let totalCov = 0;
  for (let i = 0; i < cov.length; i++) totalCov += cov[i]!;
  type Cand = { w: number; d: number; mask: number[]; origin: [number, number]; parityOk: boolean; area: number; spill: number };
  const cands: Cand[] = [];
  for (const ox of [8, 0]) {
    for (const oz of [8, 0]) {
      // cell cx = [ox + 16cx, ox + 16cx + 16); if ox = 8 the pivot is at a cell center
      const cx0 = Math.floor((x0 - ox) / 16), cx1 = Math.ceil((x1 - ox) / 16);
      const cz0 = Math.floor((z0 - oz) / 16), cz1 = Math.ceil((z1 - oz) / 16);
      const filled: [number, number][] = [];
      let fill = 0;
      for (let cz = cz0; cz < cz1; cz++) {
        for (let cx = cx0; cx < cx1; cx++) {
          let c = 0;
          const bx = ox + cx * 16;
          const bz = oz + cz * 16;
          for (let z = bz; z < bz + 16; z++) for (let x = bx; x < bx + 16; x++) c += covered(x, z);
          if (c / 256 >= FOOTPRINT_CELL_FILL) {
            filled.push([cx, cz]);
            fill += c;
          }
        }
      }
      if (filled.length === 0) continue;
      const fx0 = Math.min(...filled.map((f) => f[0])), fx1 = Math.max(...filled.map((f) => f[0]));
      const fz0 = Math.min(...filled.map((f) => f[1])), fz1 = Math.max(...filled.map((f) => f[1]));
      const w = fx1 - fx0 + 1, d = fz1 - fz0 + 1;
      const mask = new Array<number>(w * d).fill(0);
      for (const [cx, cz] of filled) mask[(cx - fx0) + (cz - fz0) * w] = 1;
      const originX = ox + fx0 * 16;
      const originZ = oz + fz0 * 16;
      const parityOk = (w % 2 === 1) === (ox === 8) && (d % 2 === 1) === (oz === 8) && originX === -(w * 8) && originZ === -(d * 8);
      cands.push({ w, d, mask, origin: [originX, originZ], parityOk, area: w * d, spill: totalCov - fill });
    }
  }
  if (cands.length === 0) return { w: 1, d: 1, mask: [1], full: true, origin: [-8, -8], parityOk: true };
  // the footprint rounds up (plan §4.6): the alignment with the least coverage left outside
  cands.sort((a, b) => Number(b.parityOk) - Number(a.parityOk) || a.spill - b.spill || a.area - b.area);
  const c = cands[0]!;
  return { w: c.w, d: c.d, mask: c.mask, full: c.mask.every((m) => m === 1), origin: c.origin, parityOk: c.parityOk };
}

/**
 * Flat face sockets: connected face clusters facing up (within 1 degree) with area >= 64 U^2;
 * a `flat` socket at the cluster center. Those blocked within 4 U above are dropped.
 */
export function deriveFlatSockets(mesh: Mesh): SocketU[] {
  const P = mesh.positions, I = mesh.indices;
  const cos1 = Math.cos(Math.PI / 180);
  const up: number[] = [];
  for (let t = 0; t < I.length; t += 3) {
    const a = I[t]! * 3, b = I[t + 1]! * 3, c = I[t + 2]! * 3;
    const fn = v3.cross([P[b]! - P[a]!, P[b + 1]! - P[a + 1]!, P[b + 2]! - P[a + 2]!], [P[c]! - P[a]!, P[c + 1]! - P[a + 1]!, P[c + 2]! - P[a + 2]!]);
    const l = v3.len(fn);
    if (l > 0 && fn[1] / l >= cos1) up.push(t);
  }
  // connected components (via vertices at the same position)
  const key = (k: number) => `${Math.round(P[k * 3]! * 1e4)},${Math.round(P[k * 3 + 1]! * 1e4)},${Math.round(P[k * 3 + 2]! * 1e4)}`;
  const parent = up.map((_, i) => i);
  const find = (i: number): number => {
    while (parent[i] !== i) {
      parent[i] = parent[parent[i]!]!;
      i = parent[i]!;
    }
    return i;
  };
  const owner = new Map<string, number>();
  up.forEach((t, i) => {
    for (let k = 0; k < 3; k++) {
      const kk = key(I[t + k]!);
      const o = owner.get(kk);
      if (o === undefined) owner.set(kk, i);
      else parent[find(i)] = find(o);
    }
  });
  const groups = new Map<number, { area: number; cx: number; cy: number; cz: number }>();
  up.forEach((t, i) => {
    const r = find(i);
    const a = I[t]! * 3, b = I[t + 1]! * 3, c = I[t + 2]! * 3;
    const fn = v3.cross([P[b]! - P[a]!, P[b + 1]! - P[a + 1]!, P[b + 2]! - P[a + 2]!], [P[c]! - P[a]!, P[c + 1]! - P[a + 1]!, P[c + 2]! - P[a + 2]!]);
    const area = (v3.len(fn) / 2) * U_PER_M * U_PER_M;
    const g = groups.get(r) ?? { area: 0, cx: 0, cy: 0, cz: 0 };
    g.area += area;
    g.cx += (area * (P[a]! + P[b]! + P[c]!)) / 3;
    g.cy += (area * (P[a + 1]! + P[b + 1]! + P[c + 1]!)) / 3;
    g.cz += (area * (P[a + 2]! + P[b + 2]! + P[c + 2]!)) / 3;
    groups.set(r, g);
  });
  const out: SocketU[] = [];
  for (const g of groups.values()) {
    if (g.area < SOCKET_FACE_MIN_U2) continue;
    const pos: Vec3 = [g.cx / g.area, g.cy / g.area, g.cz / g.area];
    if (occludedAbove(mesh, pos, 4 / U_PER_M)) continue;
    out.push({ id: "", type: "flat", pos: [Math.round(toU(pos[0])), Math.round(toU(pos[1])), Math.round(toU(pos[2]))], normal: "+y", auto: true });
  }
  return mergeSockets(out).map((s, i) => ({ ...s, id: s.id || `top${i}` }));
}

function occludedAbove(mesh: Mesh, p: Vec3, dist: number): boolean {
  const P = mesh.positions, I = mesh.indices;
  const x = p[0] + 1.3e-5, z = p[2] + 2.1e-5;
  for (let t = 0; t < I.length; t += 3) {
    const a = I[t]! * 3, b = I[t + 1]! * 3, c = I[t + 2]! * 3;
    const d = (P[b]! - P[a]!) * (P[c + 2]! - P[a + 2]!) - (P[c]! - P[a]!) * (P[b + 2]! - P[a + 2]!);
    if (Math.abs(d) < 1e-14) continue;
    const l1 = ((x - P[a]!) * (P[c + 2]! - P[a + 2]!) - (P[c]! - P[a]!) * (z - P[a + 2]!)) / d;
    const l2 = ((P[b]! - P[a]!) * (z - P[a + 2]!) - (x - P[a]!) * (P[b + 2]! - P[a + 2]!)) / d;
    if (l1 < 0 || l2 < 0 || l1 + l2 > 1) continue;
    const y = P[a + 1]! + l1 * (P[b + 1]! - P[a + 1]!) + l2 * (P[c + 1]! - P[a + 1]!);
    if (y > p[1] + 1e-3 && y < p[1] + dist) return true;
  }
  return false;
}

export function mergeSockets(list: readonly SocketU[]): SocketU[] {
  const out: SocketU[] = [];
  for (const s of list) {
    const near = out.find(
      (o) => o.type === s.type && o.normal === s.normal && Math.max(Math.abs(o.pos[0] - s.pos[0]), Math.abs(o.pos[1] - s.pos[1]), Math.abs(o.pos[2] - s.pos[2])) <= SOCKET_MERGE_U,
    );
    if (!near) out.push(s);
  }
  return out.slice(0, SOCKETS_MAX);
}
