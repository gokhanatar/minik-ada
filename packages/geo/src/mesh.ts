import { hashBytes, mat4, valueNoise3, v3, type Mat4, type Vec3 } from "./math";
import { paletteUv, UNPAINTED_UV, type PaletteColor } from "./palette";

export type MarkKind = "socket" | "interaction" | "surface" | "light" | "anchor";

export interface Mark {
  readonly kind: MarkKind;
  readonly id: string;
  readonly pos: Vec3;
  readonly normal?: Vec3;
  readonly data?: Readonly<Record<string, number | string>>;
}

/**
 * The kit's single output format: flat buffers. Counterclockwise winding (seen from outside), outward normals.
 * Meshes are immutable; every operation returns a new mesh (buffers may be shared).
 */
export interface Mesh {
  readonly positions: Float32Array;
  readonly normals: Float32Array;
  readonly uvs: Float32Array;
  readonly indices: Uint32Array;
  readonly marks: readonly Mark[];
  /** Smallest bevel radius used (m). Fully rounded edges count as Infinity. */
  readonly bevelMin: number;
}

export interface Bounds {
  readonly min: Vec3;
  readonly max: Vec3;
}

/** No triangle is produced if the square of twice its area is below this. */
const DEGENERATE_EPS = 1e-18;

export class MeshBuilder {
  private readonly p: number[] = [];
  private readonly n: number[] = [];
  private readonly t: number[] = [];
  private readonly i: number[] = [];
  bevelMin = Infinity;

  get vertexCount(): number {
    return this.p.length / 3;
  }

  vertex(p: Vec3, n: Vec3, c?: PaletteColor): number {
    const idx = this.p.length / 3;
    this.p.push(p[0], p[1], p[2]);
    this.n.push(n[0], n[1], n[2]);
    if (c) {
      const uv = paletteUv(c);
      this.t.push(uv[0], uv[1]);
    } else {
      this.t.push(UNPAINTED_UV, UNPAINTED_UV);
    }
    return idx;
  }

  private pos(k: number): Vec3 {
    return [this.p[k * 3]!, this.p[k * 3 + 1]!, this.p[k * 3 + 2]!];
  }

  private nrm(k: number): Vec3 {
    return [this.n[k * 3]!, this.n[k * 3 + 1]!, this.n[k * 3 + 2]!];
  }

  /** Picks the winding itself from the vertex normals; skips degenerate triangles. */
  tri(a: number, b: number, c: number): void {
    const pa = this.pos(a);
    const fn = v3.cross(v3.sub(this.pos(b), pa), v3.sub(this.pos(c), pa));
    if (v3.dot(fn, fn) < DEGENERATE_EPS) return;
    const ns = v3.add(v3.add(this.nrm(a), this.nrm(b)), this.nrm(c));
    if (v3.dot(fn, ns) < 0) this.i.push(a, c, b);
    else this.i.push(a, b, c);
  }

  quad(a: number, b: number, c: number, d: number): void {
    this.tri(a, b, c);
    this.tri(a, c, d);
  }

  build(marks: readonly Mark[] = []): Mesh {
    return {
      positions: new Float32Array(this.p),
      normals: new Float32Array(this.n),
      uvs: new Float32Array(this.t),
      indices: new Uint32Array(this.i),
      marks,
      bevelMin: this.bevelMin,
    };
  }
}

export interface GridVertex {
  readonly p: Vec3;
  readonly n: Vec3;
}

/**
 * Row x column grid surface. If `cellColor` is given, each cell gets its own vertices
 * (so UVs do not blend at a color boundary); otherwise vertices are shared.
 */
export function gridSurface(
  b: MeshBuilder,
  rows: number,
  cols: number,
  at: (r: number, c: number) => GridVertex,
  opts: { wrapCols?: boolean; cellColor?: (r: number, c: number) => PaletteColor | undefined } = {},
): void {
  const wrap = opts.wrapCols ?? false;
  const cellCols = wrap ? cols : cols - 1;
  const colAt = (c: number) => (wrap ? c % cols : c);
  if (opts.cellColor) {
    for (let r = 0; r < rows - 1; r++) {
      for (let c = 0; c < cellCols; c++) {
        const col = opts.cellColor(r, c);
        const v = (rr: number, cc: number) => {
          const g = at(rr, colAt(cc));
          return b.vertex(g.p, g.n, col);
        };
        b.quad(v(r, c), v(r, c + 1), v(r + 1, c + 1), v(r + 1, c));
      }
    }
    return;
  }
  const idx: number[] = [];
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const g = at(r, c);
      idx.push(b.vertex(g.p, g.n));
    }
  }
  for (let r = 0; r < rows - 1; r++) {
    for (let c = 0; c < cellCols; c++) {
      const c1 = colAt(c + 1);
      b.quad(idx[r * cols + c]!, idx[r * cols + c1]!, idx[(r + 1) * cols + c1]!, idx[(r + 1) * cols + c]!);
    }
  }
}

export function triCount(m: Mesh): number {
  return m.indices.length / 3;
}

export function vertexCount(m: Mesh): number {
  return m.positions.length / 3;
}

export function bounds(m: Mesh): Bounds {
  const p = m.positions;
  if (p.length === 0) return { min: [0, 0, 0], max: [0, 0, 0] };
  let x0 = Infinity, y0 = Infinity, z0 = Infinity, x1 = -Infinity, y1 = -Infinity, z1 = -Infinity;
  for (let i = 0; i < p.length; i += 3) {
    const x = p[i]!, y = p[i + 1]!, z = p[i + 2]!;
    if (x < x0) x0 = x;
    if (y < y0) y0 = y;
    if (z < z0) z0 = z;
    if (x > x1) x1 = x;
    if (y > y1) y1 = y;
    if (z > z1) z1 = z;
  }
  return { min: [x0, y0, z0], max: [x1, y1, z1] };
}

function transformMarks(marks: readonly Mark[], m: Mat4, nm: number[]): Mark[] {
  return marks.map((k) => {
    const out: Mark = { ...k, pos: mat4.point(m, k.pos) };
    if (k.normal) {
      const n = k.normal;
      return {
        ...out,
        normal: v3.normalize([
          nm[0]! * n[0] + nm[1]! * n[1] + nm[2]! * n[2],
          nm[3]! * n[0] + nm[4]! * n[1] + nm[5]! * n[2],
          nm[6]! * n[0] + nm[7]! * n[1] + nm[8]! * n[2],
        ]),
      };
    }
    return out;
  });
}

/** General affine transform; winding is flipped for mirroring (det < 0). */
export function transform(mesh: Mesh, m: Mat4): Mesh {
  const src = mesh.positions;
  const sn = mesh.normals;
  const pos = new Float32Array(src.length);
  const nor = new Float32Array(sn.length);
  const nm = mat4.normalMatrix(m);
  for (let i = 0; i < src.length; i += 3) {
    const q = mat4.point(m, [src[i]!, src[i + 1]!, src[i + 2]!]);
    pos[i] = q[0];
    pos[i + 1] = q[1];
    pos[i + 2] = q[2];
    const x = sn[i]!, y = sn[i + 1]!, z = sn[i + 2]!;
    const n = v3.normalize([nm[0]! * x + nm[1]! * y + nm[2]! * z, nm[3]! * x + nm[4]! * y + nm[5]! * z, nm[6]! * x + nm[7]! * y + nm[8]! * z]);
    nor[i] = n[0];
    nor[i + 1] = n[1];
    nor[i + 2] = n[2];
  }
  let indices = mesh.indices;
  if (mat4.det3(m) < 0) {
    indices = new Uint32Array(mesh.indices.length);
    for (let i = 0; i < indices.length; i += 3) {
      indices[i] = mesh.indices[i]!;
      indices[i + 1] = mesh.indices[i + 2]!;
      indices[i + 2] = mesh.indices[i + 1]!;
    }
  }
  return { positions: pos, normals: nor, uvs: mesh.uvs, indices, marks: transformMarks(mesh.marks, m, nm), bevelMin: mesh.bevelMin };
}

export const translate = (m: Mesh, t: Vec3): Mesh => transform(m, mat4.translation(t));
export const rotate = (m: Mesh, deg: Vec3): Mesh => transform(m, mat4.euler(deg));
export const scale = (m: Mesh, s: number | Vec3): Mesh => transform(m, mat4.scaling(typeof s === "number" ? [s, s, s] : s));

/** Rotate (Euler degrees, first) and translate. */
export function at(m: Mesh, pos: Vec3, rotDeg?: Vec3): Mesh {
  const r = rotDeg ? mat4.euler(rotDeg) : mat4.identity();
  return transform(m, mat4.mul(mat4.translation(pos), r));
}

/** Seats the bottom of the bounding box at `pos.y` and translates by `pos` in x/z. */
export function stand(m: Mesh, pos: Vec3, rotDeg?: Vec3): Mesh {
  const r = rotDeg ? rotate(m, rotDeg) : m;
  const b = bounds(r);
  return translate(r, [pos[0], pos[1] - b.min[1], pos[2]]);
}

export function mirror(m: Mesh, axis: "x" | "y" | "z"): Mesh {
  return scale(m, axis === "x" ? [-1, 1, 1] : axis === "y" ? [1, -1, 1] : [1, 1, -1]);
}

/** Merge (no boolean; parts overlap). Empty/null inputs are skipped. */
export function merge(...parts: ReadonlyArray<Mesh | null | undefined | false>): Mesh {
  const list = parts.filter((p): p is Mesh => !!p);
  let nv = 0, ni = 0;
  for (const m of list) {
    nv += m.positions.length;
    ni += m.indices.length;
  }
  const positions = new Float32Array(nv);
  const normals = new Float32Array(nv);
  const uvs = new Float32Array((nv / 3) * 2);
  const indices = new Uint32Array(ni);
  const marks: Mark[] = [];
  let ov = 0, oi = 0, bevelMin = Infinity;
  for (const m of list) {
    positions.set(m.positions, ov * 3);
    normals.set(m.normals, ov * 3);
    uvs.set(m.uvs, ov * 2);
    for (let i = 0; i < m.indices.length; i++) indices[oi + i] = m.indices[i]! + ov;
    ov += m.positions.length / 3;
    oi += m.indices.length;
    marks.push(...m.marks);
    bevelMin = Math.min(bevelMin, m.bevelMin);
  }
  return { positions, normals, uvs, indices, marks, bevelMin };
}

/** n copies around the Y axis. */
export function radial(m: Mesh, n: number, startDeg = 0): Mesh {
  const parts: Mesh[] = [];
  for (let i = 0; i < n; i++) parts.push(rotate(m, [0, startDeg + (360 * i) / n, 0]));
  return merge(...parts);
}

/** Centered array: copies at positions (i - (n-1)/2) * step. */
export function array(m: Mesh, n: number, step: Vec3): Mesh {
  const parts: Mesh[] = [];
  for (let i = 0; i < n; i++) parts.push(translate(m, v3.scale(step, i - (n - 1) / 2)));
  return merge(...parts);
}

/** Paints all vertices with a single palette cell. */
export function paint(m: Mesh, c: PaletteColor): Mesh {
  const [u, v] = paletteUv(c);
  const uvs = new Float32Array((m.positions.length / 3) * 2);
  for (let i = 0; i < uvs.length; i += 2) {
    uvs[i] = u;
    uvs[i + 1] = v;
  }
  return { ...m, uvs };
}

export function addMark(m: Mesh, mark: Mark): Mesh {
  return { ...m, marks: [...m.marks, mark] };
}

function weldKey(p: Float32Array, i: number): string {
  return `${Math.round(p[i]! * 1e5)},${Math.round(p[i + 1]! * 1e5)},${Math.round(p[i + 2]! * 1e5)}`;
}

/** Groups vertices at the same position (deterministic: first-appearance order). */
function weldGroups(p: Float32Array): { group: Int32Array; count: number } {
  const map = new Map<string, number>();
  const group = new Int32Array(p.length / 3);
  for (let i = 0; i < group.length; i++) {
    const k = weldKey(p, i * 3);
    let g = map.get(k);
    if (g === undefined) {
      g = map.size;
      map.set(k, g);
    }
    group[i] = g;
  }
  return { group, count: map.size };
}

/** Area-weighted smooth normals, merged at vertices sharing a position. */
export function recomputeNormals(m: Mesh): Mesh {
  const p = m.positions;
  const { group, count } = weldGroups(p);
  const acc = new Float64Array(count * 3);
  const idx = m.indices;
  for (let t = 0; t < idx.length; t += 3) {
    const a = idx[t]! * 3, b = idx[t + 1]! * 3, c = idx[t + 2]! * 3;
    const fn = v3.cross(
      [p[b]! - p[a]!, p[b + 1]! - p[a + 1]!, p[b + 2]! - p[a + 2]!],
      [p[c]! - p[a]!, p[c + 1]! - p[a + 1]!, p[c + 2]! - p[a + 2]!],
    );
    for (const k of [idx[t]!, idx[t + 1]!, idx[t + 2]!]) {
      const g = group[k]! * 3;
      acc[g] = acc[g]! + fn[0];
      acc[g + 1] = acc[g + 1]! + fn[1];
      acc[g + 2] = acc[g + 2]! + fn[2];
    }
  }
  const normals = new Float32Array(p.length);
  for (let i = 0; i < group.length; i++) {
    const g = group[i]! * 3;
    const fallback: Vec3 = [m.normals[i * 3]!, m.normals[i * 3 + 1]!, m.normals[i * 3 + 2]!];
    const v: Vec3 = [acc[g]!, acc[g + 1]!, acc[g + 2]!];
    const n = v3.dot(v, v) > 0 ? v3.normalize(v) : fallback;
    normals[i * 3] = n[0];
    normals[i * 3 + 1] = n[1];
    normals[i * 3 + 2] = n[2];
  }
  return { ...m, normals };
}

/** Normals averaged at coincident vertices (offset direction). */
function averagedNormals(m: Mesh): Float32Array {
  const { group, count } = weldGroups(m.positions);
  const acc = new Float64Array(count * 3);
  for (let i = 0; i < group.length; i++) {
    const g = group[i]! * 3;
    acc[g] = acc[g]! + m.normals[i * 3]!;
    acc[g + 1] = acc[g + 1]! + m.normals[i * 3 + 1]!;
    acc[g + 2] = acc[g + 2]! + m.normals[i * 3 + 2]!;
  }
  const out = new Float32Array(m.positions.length);
  for (let i = 0; i < group.length; i++) {
    const g = group[i]! * 3;
    const n = v3.normalize([acc[g]!, acc[g + 1]!, acc[g + 2]!]);
    out[i * 3] = n[0];
    out[i * 3 + 1] = n[1];
    out[i * 3 + 2] = n[2];
  }
  return out;
}

/**
 * Offset shell: moves a closed surface along its normals (averaged at coincident vertices).
 * The basis for dressing: a surface sitting outside the body proxy by the thickness. Seams do not open.
 */
export function offsetShell(m: Mesh, thickness: number): Mesh {
  const dir = averagedNormals(m);
  const positions = new Float32Array(m.positions.length);
  for (let i = 0; i < positions.length; i++) positions[i] = m.positions[i]! + dir[i]! * thickness;
  return { ...m, positions };
}

/** Position mapping; normals are recomputed (smooth). */
export function warp(m: Mesh, fn: (p: Vec3) => Vec3): Mesh {
  const positions = new Float32Array(m.positions.length);
  for (let i = 0; i < positions.length; i += 3) {
    const q = fn([m.positions[i]!, m.positions[i + 1]!, m.positions[i + 2]!]);
    positions[i] = q[0];
    positions[i + 1] = q[1];
    positions[i + 2] = q[2];
  }
  return dropDegenerate(recomputeNormals({ ...m, positions }));
}

/** Removes triangles whose area collapses to zero. */
export function dropDegenerate(m: Mesh): Mesh {
  const p = m.positions;
  const keep: number[] = [];
  for (let t = 0; t < m.indices.length; t += 3) {
    const a = m.indices[t]! * 3, b = m.indices[t + 1]! * 3, c = m.indices[t + 2]! * 3;
    const fn = v3.cross(
      [p[b]! - p[a]!, p[b + 1]! - p[a + 1]!, p[b + 2]! - p[a + 2]!],
      [p[c]! - p[a]!, p[c + 1]! - p[a + 1]!, p[c + 2]! - p[a + 2]!],
    );
    if (v3.dot(fn, fn) >= 1e-14) keep.push(m.indices[t]!, m.indices[t + 1]!, m.indices[t + 2]!);
  }
  return keep.length === m.indices.length ? m : { ...m, indices: new Uint32Array(keep) };
}

/** Organic "clay" bumps: low-frequency, seeded offset (along the normal). */
export function lumpy(m: Mesh, amp: number, seed: number, freq = 3): Mesh {
  const dir = averagedNormals(m);
  const positions = new Float32Array(m.positions.length);
  for (let i = 0; i < positions.length; i += 3) {
    const x = m.positions[i]!, y = m.positions[i + 1]!, z = m.positions[i + 2]!;
    const d = amp * valueNoise3(x * freq + 11.3, y * freq + 5.7, z * freq + 2.9, seed);
    positions[i] = x + dir[i]! * d;
    positions[i + 1] = y + dir[i + 1]! * d;
    positions[i + 2] = z + dir[i + 2]! * d;
  }
  return dropDegenerate(recomputeNormals({ ...m, positions }));
}

/** docs/35 §3.1: organic deviation at most 4% in size, at most 3 degrees in tilt. */
export const ASYM_SIZE_MAX = 0.04;
export const ASYM_TILT_MAX_DEG = 3;

/** Slight asymmetry: seeded axis scale and tilt (around the local origin). */
export function asym(m: Mesh, amount: number, rng: () => number): Mesh {
  const a = Math.min(Math.abs(amount), ASYM_SIZE_MAX);
  const r = () => rng() * 2 - 1;
  const s: Vec3 = [1 + a * r(), 1 + a * r(), 1 + a * r()];
  const tilt = (ASYM_TILT_MAX_DEG * a) / ASYM_SIZE_MAX;
  const rx = tilt * r();
  const rz = tilt * r();
  return transform(m, mat4.mul(mat4.euler([rx, 0, rz]), mat4.scaling(s)));
}

/** Presses vertices below the given height onto a plane (flat base sitting on the ground). */
export function flattenBase(m: Mesh, y0 = 0): Mesh {
  const positions = new Float32Array(m.positions);
  for (let i = 1; i < positions.length; i += 3) if (positions[i]! < y0) positions[i] = y0;
  return dropDegenerate({ ...m, positions });
}

/** Determinism digest: FNV-1a of the buffers (8 hex). */
export function hashMesh(m: Mesh): string {
  let h = hashBytes(new Uint8Array(m.positions.buffer, m.positions.byteOffset, m.positions.byteLength));
  h = hashBytes(new Uint8Array(m.normals.buffer, m.normals.byteOffset, m.normals.byteLength), h);
  h = hashBytes(new Uint8Array(m.uvs.buffer, m.uvs.byteOffset, m.uvs.byteLength), h);
  h = hashBytes(new Uint8Array(m.indices.buffer, m.indices.byteOffset, m.indices.byteLength), h);
  return h.toString(16).padStart(8, "0");
}

export const EMPTY_MESH: Mesh = {
  positions: new Float32Array(0),
  normals: new Float32Array(0),
  uvs: new Float32Array(0),
  indices: new Uint32Array(0),
  marks: [],
  bevelMin: Infinity,
};

