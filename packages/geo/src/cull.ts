import { v3, type Vec3 } from "./math";
import type { Mesh } from "./mesh";
import { compact } from "./deform";

export interface CullOpts {
  /** Distance (m) by which sample points are pushed along the face normal. Must be much smaller than the part thickness. */
  readonly eps?: number;
}

interface TriData {
  readonly a: Vec3;
  readonly b: Vec3;
  readonly c: Vec3;
  /** Sign of the face normal's y (vertical faces do not go into the grid). */
  readonly sy: number;
}

/** xz bucket grid for vertical ray queries. */
class RayGrid {
  private readonly cells: number[][];
  private readonly x0: number;
  private readonly z0: number;
  private readonly cs: number;
  private readonly g: number;
  private readonly tris: readonly TriData[];

  constructor(tris: readonly TriData[], x0: number, x1: number, z0: number, z1: number) {
    this.tris = tris;
    this.g = Math.max(1, Math.min(64, Math.ceil(Math.sqrt(tris.length / 4))));
    this.x0 = x0;
    this.z0 = z0;
    this.cs = Math.max(x1 - x0, z1 - z0, 1e-6) / this.g;
    this.cells = Array.from({ length: this.g * this.g }, () => []);
    tris.forEach((t, i) => {
      if (t.sy === 0) return;
      const ix0 = this.cell(Math.min(t.a[0], t.b[0], t.c[0]) - this.x0), ix1 = this.cell(Math.max(t.a[0], t.b[0], t.c[0]) - this.x0);
      const iz0 = this.cell(Math.min(t.a[2], t.b[2], t.c[2]) - this.z0), iz1 = this.cell(Math.max(t.a[2], t.b[2], t.c[2]) - this.z0);
      for (let z = iz0; z <= iz1; z++) for (let x = ix0; x <= ix1; x++) this.cells[x + z * this.g]!.push(i);
    });
  }

  private cell(d: number): number {
    return Math.min(this.g - 1, Math.max(0, Math.floor(d / this.cs)));
  }

  /** Winding number of a ray from the point upward (dir = 1) or downward (dir = -1). */
  winding(p: Vec3, dir: 1 | -1): number {
    const x = p[0] + 3.1e-6, z = p[2] + 1.7e-6;
    const list = this.cells[this.cell(x - this.x0) + this.cell(z - this.z0) * this.g]!;
    let w = 0;
    for (const i of list) {
      const { a, b, c, sy } = this.tris[i]!;
      const d = (b[0] - a[0]) * (c[2] - a[2]) - (c[0] - a[0]) * (b[2] - a[2]);
      if (Math.abs(d) < 1e-18) continue;
      const l1 = ((x - a[0]) * (c[2] - a[2]) - (c[0] - a[0]) * (z - a[2])) / d;
      const l2 = ((b[0] - a[0]) * (z - a[2]) - (x - a[0]) * (b[2] - a[2])) / d;
      if (l1 < 0 || l2 < 0 || l1 + l2 > 1) continue;
      const y = a[1] + l1 * (b[1] - a[1]) + l2 * (c[1] - a[1]);
      if (dir === 1 && y > p[1]) w += sy;
      else if (dir === -1 && y < p[1]) w -= sy;
    }
    return w;
  }
}

/** Generalized winding number (total solid angle / 4 pi); the robust fallback when the rays disagree. */
function solidWinding(tris: readonly TriData[], p: Vec3): number {
  let sum = 0;
  for (const t of tris) {
    const a = v3.sub(t.a, p), b = v3.sub(t.b, p), c = v3.sub(t.c, p);
    const la = v3.len(a), lb = v3.len(b), lc = v3.len(c);
    const num = v3.dot(a, v3.cross(b, c));
    const den = la * lb * lc + v3.dot(a, b) * lc + v3.dot(a, c) * lb + v3.dot(b, c) * la;
    sum += 2 * Math.atan2(num, den);
  }
  return sum / (4 * Math.PI);
}

/**
 * Interior face culling (docs/48 §3.2, docs/14 §3.17.2 step 6): in merged closed parts, discards triangles
 * that lie inside another part or touch face to face (invisible). Each triangle's centroid and
 * three points near its corners are pushed `eps` outward along the face normal; if all four are inside
 * a solid, the triangle is hidden. Conservative: a partly visible triangle stays. Deterministic.
 */
export function cullInterior(m: Mesh, opts: CullOpts = {}): Mesh {
  const eps = opts.eps ?? 1e-3;
  const P = m.positions, I = m.indices;
  const nt = I.length / 3;
  if (nt === 0) return m;
  const vtx = (k: number): Vec3 => [P[k * 3]!, P[k * 3 + 1]!, P[k * 3 + 2]!];
  const tris: TriData[] = [];
  const fns: (Vec3 | null)[] = [];
  let x0 = Infinity, x1 = -Infinity, z0 = Infinity, z1 = -Infinity;
  for (let t = 0; t < nt; t++) {
    const a = vtx(I[t * 3]!), b = vtx(I[t * 3 + 1]!), c = vtx(I[t * 3 + 2]!);
    const fn = v3.cross(v3.sub(b, a), v3.sub(c, a));
    const l = v3.len(fn);
    fns.push(l > 1e-14 ? v3.scale(fn, 1 / l) : null);
    const ny = l > 0 ? fn[1] / l : 0;
    tris.push({ a, b, c, sy: Math.abs(ny) < 1e-9 ? 0 : Math.sign(ny) });
    x0 = Math.min(x0, a[0], b[0], c[0]);
    x1 = Math.max(x1, a[0], b[0], c[0]);
    z0 = Math.min(z0, a[2], b[2], c[2]);
    z1 = Math.max(z1, a[2], b[2], c[2]);
  }
  const grid = new RayGrid(tris, x0, x1, z0, z1);
  const inside = (p: Vec3): boolean => {
    const up = grid.winding(p, 1);
    const down = grid.winding(p, -1);
    if (up === down) return up > 0;
    return solidWinding(tris, p) > 0.5;
  };
  const keep: number[] = [];
  for (let t = 0; t < nt; t++) {
    const fn = fns[t];
    const { a, b, c } = tris[t]!;
    let hidden = !!fn;
    if (fn) {
      const cen = v3.scale(v3.add(v3.add(a, b), c), 1 / 3);
      const push = v3.scale(fn, eps);
      const samples = [cen, v3.lerp(a, cen, 0.2), v3.lerp(b, cen, 0.2), v3.lerp(c, cen, 0.2)];
      for (const s of samples) {
        if (!inside(v3.add(s, push))) {
          hidden = false;
          break;
        }
      }
    }
    if (!hidden) keep.push(I[t * 3]!, I[t * 3 + 1]!, I[t * 3 + 2]!);
  }
  if (keep.length === I.length) return m;
  return compact({ ...m, indices: new Uint32Array(keep) });
}
