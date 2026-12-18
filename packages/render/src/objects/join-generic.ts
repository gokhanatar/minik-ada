import { bounds, merge, rotate, type Mesh as GeoMesh } from "@minik/geo";
import { JOIN_CORNER, JOIN_CROSS, JOIN_TEE, type JoinShape } from "./autojoin";

/**
 * Generic corner joining: linear pieces whose recipe has no `join` parameter (fence, wall, path)
 * are derived from the straight piece. The straight piece is cut in two at the x = 0 plane; the half
 * arms are rotated and added into the canonical shapes (end/straight = full piece, corner, T, cross).
 * The arms meet at the cell center.
 */

/** Keeps the mesh in the x >= 0 (keepPositive) or x <= 0 half-space; triangles crossing the cut are split. */
export function clipHalfX(m: GeoMesh, keepPositive: boolean): GeoMesh {
  const pos: number[] = [];
  const nor: number[] = [];
  const uv: number[] = [];
  const idx: number[] = [];
  const sgn = keepPositive ? 1 : -1;
  type V = { p: [number, number, number]; n: [number, number, number]; t: [number, number] };
  const get = (i: number): V => ({
    p: [m.positions[i * 3]!, m.positions[i * 3 + 1]!, m.positions[i * 3 + 2]!],
    n: [m.normals[i * 3]!, m.normals[i * 3 + 1]!, m.normals[i * 3 + 2]!],
    t: [m.uvs[i * 2]!, m.uvs[i * 2 + 1]!],
  });
  const lerp = (a: V, b: V, k: number): V => ({
    p: [a.p[0] + (b.p[0] - a.p[0]) * k, a.p[1] + (b.p[1] - a.p[1]) * k, a.p[2] + (b.p[2] - a.p[2]) * k],
    n: [a.n[0] + (b.n[0] - a.n[0]) * k, a.n[1] + (b.n[1] - a.n[1]) * k, a.n[2] + (b.n[2] - a.n[2]) * k],
    t: [a.t[0] + (b.t[0] - a.t[0]) * k, a.t[1] + (b.t[1] - a.t[1]) * k],
  });
  const push = (v: V): number => {
    const k = pos.length / 3;
    pos.push(...v.p);
    nor.push(...v.n);
    uv.push(...v.t);
    return k;
  };
  for (let i = 0; i < m.indices.length; i += 3) {
    const tri = [get(m.indices[i]!), get(m.indices[i + 1]!), get(m.indices[i + 2]!)];
    // Sutherland-Hodgman: a single plane.
    const out: V[] = [];
    for (let a = 0; a < 3; a++) {
      const cur = tri[a]!;
      const nxt = tri[(a + 1) % 3]!;
      const dc = cur.p[0] * sgn;
      const dn = nxt.p[0] * sgn;
      if (dc >= 0) out.push(cur);
      if ((dc >= 0) !== (dn >= 0)) out.push(lerp(cur, nxt, dc / (dc - dn)));
    }
    if (out.length < 3) continue;
    const base = push(out[0]!);
    let prev = push(out[1]!);
    for (let k = 2; k < out.length; k++) {
      const cur = push(out[k]!);
      idx.push(base, prev, cur);
      prev = cur;
    }
  }
  return { positions: new Float32Array(pos), normals: new Float32Array(nor), uvs: new Float32Array(uv), indices: new Uint32Array(idx), marks: [], bevelMin: m.bevelMin };
}

const toZ = (m: GeoMesh): GeoMesh => rotate(m, [0, -90, 0]);

/** Shape from the straight piece: corner (+x, +z), T (+x, -x, +z), cross. Other shapes use the piece itself. */
export function genericJoin(straight: GeoMesh, shape: JoinShape): GeoMesh {
  if (shape !== JOIN_CORNER && shape !== JOIN_TEE && shape !== JOIN_CROSS) return straight;
  const arm = clipHalfX(straight, true);
  if (shape === JOIN_CORNER) return merge(arm, toZ(arm));
  if (shape === JOIN_TEE) return merge(straight, toZ(arm));
  return merge(straight, toZ(straight));
}

export const armLength = (m: GeoMesh): number => bounds(m).max[0];
