/**
 * Simplification by vertex clustering (pure): the "baked low detail" representation of the far layer.
 * Vertices are clustered by a grid of size `cell` (m) and by the dominant axis of the normal (6 buckets);
 * the cluster's position/normal is the average, its UV (palette cell = color) comes from the first vertex.
 * Triangles that collapse into the same cluster are dropped. Winding and buffer layout are preserved;
 * input may be indexed or not.
 */

export interface Buffers {
  positions: Float32Array;
  normals: Float32Array;
  uvs: Float32Array;
  indices: Uint32Array;
}

const AXES = 1 << 14;

/** Dominant normal axis: 0..5 (+x, -x, +y, -y, +z, -z). */
function bucketOf(nx: number, ny: number, nz: number): number {
  const ax = Math.abs(nx);
  const ay = Math.abs(ny);
  const az = Math.abs(nz);
  if (ax >= ay && ax >= az) return nx >= 0 ? 0 : 1;
  if (ay >= az) return ny >= 0 ? 2 : 3;
  return nz >= 0 ? 4 : 5;
}

export function decimateCluster(src: Buffers, cell: number): Buffers {
  const nv = src.positions.length / 3;
  if (nv === 0 || !(cell > 0)) return src;
  const p = src.positions;
  const n = src.normals;
  let minX = Infinity;
  let minY = Infinity;
  let minZ = Infinity;
  for (let i = 0; i < nv; i++) {
    if (p[i * 3]! < minX) minX = p[i * 3]!;
    if (p[i * 3 + 1]! < minY) minY = p[i * 3 + 1]!;
    if (p[i * 3 + 2]! < minZ) minZ = p[i * 3 + 2]!;
  }
  const inv = 1 / cell;
  const clusterOf = new Map<number, number>();
  const remap = new Int32Array(nv);
  // Cluster accumulators (at most nv clusters).
  const sx: number[] = [];
  const sy: number[] = [];
  const sz: number[] = [];
  const nxs: number[] = [];
  const nys: number[] = [];
  const nzs: number[] = [];
  const cnt: number[] = [];
  const first: number[] = [];
  for (let i = 0; i < nv; i++) {
    const cx = Math.min(AXES - 1, Math.floor((p[i * 3]! - minX) * inv));
    const cy = Math.min(AXES - 1, Math.floor((p[i * 3 + 1]! - minY) * inv));
    const cz = Math.min(AXES - 1, Math.floor((p[i * 3 + 2]! - minZ) * inv));
    const b = bucketOf(n[i * 3]!, n[i * 3 + 1]!, n[i * 3 + 2]!);
    const key = ((cx * AXES + cy) * AXES + cz) * 8 + b;
    let k = clusterOf.get(key);
    if (k === undefined) {
      k = cnt.length;
      clusterOf.set(key, k);
      sx.push(0);
      sy.push(0);
      sz.push(0);
      nxs.push(0);
      nys.push(0);
      nzs.push(0);
      cnt.push(0);
      first.push(i);
    }
    sx[k]! += p[i * 3]!;
    sy[k]! += p[i * 3 + 1]!;
    sz[k]! += p[i * 3 + 2]!;
    nxs[k]! += n[i * 3]!;
    nys[k]! += n[i * 3 + 1]!;
    nzs[k]! += n[i * 3 + 2]!;
    cnt[k]!++;
    remap[i] = k;
  }
  const m = cnt.length;
  const positions = new Float32Array(m * 3);
  const normals = new Float32Array(m * 3);
  const uvs = new Float32Array(m * 2);
  for (let k = 0; k < m; k++) {
    const c = cnt[k]!;
    positions[k * 3] = sx[k]! / c;
    positions[k * 3 + 1] = sy[k]! / c;
    positions[k * 3 + 2] = sz[k]! / c;
    const l = Math.hypot(nxs[k]!, nys[k]!, nzs[k]!) || 1;
    normals[k * 3] = nxs[k]! / l;
    normals[k * 3 + 1] = nys[k]! / l;
    normals[k * 3 + 2] = nzs[k]! / l;
    uvs[k * 2] = src.uvs[first[k]! * 2]!;
    uvs[k * 2 + 1] = src.uvs[first[k]! * 2 + 1]!;
  }
  const idx = src.indices;
  const tris = idx.length > 0 ? idx.length : nv;
  const out: number[] = [];
  for (let t = 0; t + 2 < tris; t += 3) {
    const a = remap[idx.length > 0 ? idx[t]! : t]!;
    const b = remap[idx.length > 0 ? idx[t + 1]! : t + 1]!;
    const c = remap[idx.length > 0 ? idx[t + 2]! : t + 2]!;
    if (a === b || b === c || a === c) continue;
    out.push(a, b, c);
  }
  return { positions, normals, uvs, indices: Uint32Array.from(out) };
}

/**
 * Simplifies by growing the cell until the triangle count drops below `maxTris` (a triangle budget for
 * the far layer that is independent of island size). `maxTris` <= 0: the `cell` size only.
 */
export function decimateToTarget(src: Buffers, cell: number, maxTris: number, growth = 1.5, maxIter = 10): Buffers {
  let out = decimateCluster(src, cell);
  if (!(maxTris > 0)) return out;
  let c = cell;
  for (let i = 0; i < maxIter && out.indices.length / 3 > maxTris; i++) {
    c *= growth;
    out = decimateCluster(src, c);
  }
  return out;
}

/** Concatenates several buffer pairs (indices are offset); ranges are [first index, count]. */
export function concatBuffers(parts: ReadonlyArray<{ id: number; buf: Buffers }>): { buf: Buffers; ranges: Map<number, [number, number]> } {
  let nv = 0;
  let ni = 0;
  for (const p of parts) {
    nv += p.buf.positions.length / 3;
    ni += p.buf.indices.length;
  }
  const positions = new Float32Array(nv * 3);
  const normals = new Float32Array(nv * 3);
  const uvs = new Float32Array(nv * 2);
  const indices = new Uint32Array(ni);
  const ranges = new Map<number, [number, number]>();
  let ov = 0;
  let oi = 0;
  for (const { id, buf } of parts) {
    positions.set(buf.positions, ov * 3);
    normals.set(buf.normals, ov * 3);
    uvs.set(buf.uvs, ov * 2);
    for (let i = 0; i < buf.indices.length; i++) indices[oi + i] = buf.indices[i]! + ov;
    ranges.set(id, [oi, buf.indices.length]);
    ov += buf.positions.length / 3;
    oi += buf.indices.length;
  }
  return { buf: { positions, normals, uvs, indices }, ranges };
}
