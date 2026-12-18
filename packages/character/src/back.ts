import { roundedBox } from "@minik/geo";
import { BODY } from "./body-table";
import { addGeo, chaikin, geodesic, resample, ribbon, uAtRingA, type UV } from "./bag";
import { ellipsoid, MeshAcc, tube, type FitSample } from "./builder";
import { clamp, lerp, smoothstep, vec, type V3 } from "./math";
import type { OffsetField } from "./offset-field";
import { seg, surface, torsoRing, torsoUAtY } from "./segments";
import { B, blend, rigid } from "./skeleton";
import { channelsOf, num, paramsOf, type PartDef } from "./types";

/**
 * Back (docs/13 §3.5): backpack (rigid body resting on the effective surface + two geodesic straps
 * running over the shoulders down the front), cape (free drape hanging from the shoulder line) and
 * wings (rigid). Rigid bodies are bound to the chest bone; the body sits behind the outermost row
 * surface of the clothing.
 */

export interface BackResult {
  /** Vertex range of the rigid body (null if none). */
  readonly body: { start: number; end: number; triStart: number; bone: number } | null;
  /** Vertex range of the free part (strap, cape). */
  readonly free: { start: number; end: number; triStart: number } | null;
  readonly contacts: { p: V3; surface: V3 }[];
}

/** Outermost back point (z) of the body row at y, and that row's outer offset including clothing. */
function backZ(f: OffsetField, y: number): number {
  const u = torsoUAtY(y);
  const ring = torsoRing(u);
  const { cols } = f.grid("torso");
  let outer = 0;
  for (let c = 0; c < cols; c++) outer = Math.max(outer, f.top("torso", u, c / cols));
  return ring.zc - (ring.b + outer);
}

export function buildBack(part: PartDef, colors: readonly number[] | undefined, f: OffsetField, detail: 0 | 1, acc: MeshAcc): BackResult {
  const p = paramsOf(part.fit);
  const ch = channelsOf(part, colors);
  const kind = clamp(num(p, "kind", 0), 0, 2);
  if (kind === 1) return cape(part, ch, f, detail, acc, clamp(num(p, "len", 80), 60, 100));
  const y0 = 134, y1 = 164;
  // outermost back point the body rests against (contact sample taken here)
  let zb = 0, yb = y0;
  for (let y = y0; y <= y1; y += 3) {
    const z = backZ(f, y);
    if (z < zb) {
      zb = z;
      yb = y;
    }
  }
  if (kind === 2) return wings(ch, zb, detail, acc);

  // backpack: straps first (free), then body (rigid)
  const freeStart = acc.count, freeTri = acc.tris;
  const samples: FitSample[] = [];
  const shoulderU = uAtRingA(23);
  for (const side of [1, -1] as const) {
    const vb = side === 1 ? 0.1 : 0.9;
    const vm = side === 1 ? 0.25 : 0.75;
    const vf = side === 1 ? 0.37 : 0.63;
    const A: UV = { u: torsoUAtY(150), v: vb };
    const M: UV = { u: shoulderU, v: vm };
    const F: UV = { u: torsoUAtY(132), v: vf };
    const g1 = geodesic(f, A, M, () => true);
    const g2 = geodesic(f, M, F, () => true);
    const path = [...g1, ...g2.slice(1).map((q) => {
      let v = q.v;
      const last = g1[g1.length - 1]!.v;
      while (v - last > 0.5) v -= 1;
      while (v - last < -0.5) v += 1;
      return { u: q.u, v };
    })];
    ribbon(f, resample(f, chaikin(path, 2), detail ? 10 : 18), 5, ch.B, acc, samples, part.id);
  }
  acc.samples.push(...samples);
  const free = { start: freeStart, end: acc.count, triStart: freeTri };

  const start = acc.count, triStart = acc.tris;
  const w = rigid(B.chest);
  const size: V3 = [clamp(num(p, "w", 26), 20, 30), y1 - y0, clamp(num(p, "d", 10), 7, 12)];
  const c: V3 = [0, (y0 + y1) / 2, zb - 0.9 - size[2] / 2];
  const axes: [V3, V3, V3] = [[1, 0, 0], [0, 1, 0], [0, 0, -1]];
  addGeo(acc, roundedBox(size, 3, { detail: 1 }), c, axes, ch.A, w);
  // front pocket and flap
  addGeo(acc, roundedBox([size[0] * 0.7, size[1] * 0.42, 3], 1.2, { detail: 1 }), vec.add(c, [0, -size[1] * 0.18, -size[2] / 2 - 1.2]), axes, ch.C, w);
  addGeo(acc, roundedBox([size[0] + 0.6, size[1] * 0.3, 1.6], 0.7, { detail: 1 }), vec.add(c, [0, size[1] * 0.36, -size[2] / 2 - 0.4]), axes, ch.B, w);
  acc.smoothNormals(start);
  return { body: { start, end: acc.count, triStart, bone: B.chest }, free, contacts: [{ p: [0, yb, zb - 0.9], surface: [0, yb, zb] }] };
}

function wings(ch: { A: number; B: number }, zb: number, detail: 0 | 1, acc: MeshAcc): BackResult {
  const start = acc.count, triStart = acc.tris;
  const w = rigid(B.chest);
  // root plug: small cushion joining both wings to the back
  ellipsoid(acc, [0, 150, zb - 2.6], [[1, 0, 0], [0, 1, 0], [0, 0, 1]], [5, 6, 2.4], ch.B, w, 4, detail ? 6 : 8);
  for (const side of [1, -1] as const) {
    // opens sideways and slightly upward; kept low so it does not clash with the nape when the head tilts back (looking up)
    const dir = vec.norm([side * 0.82, 0.42, -0.38]);
    const flat = vec.norm(vec.cross(dir, [0, 0, 1]));
    const nrm = vec.norm(vec.cross(dir, flat));
    for (const [k, len, wid] of [[0, 15, 7.5], [1, 11, 5.5]] as const) {
      const c = vec.add([side * 4, 150 - k * 7, zb - 5 - k * 1.2], vec.scale(dir, len * (k ? 0.85 : 1)));
      const d2 = k ? vec.norm(vec.add(dir, [0, -0.45, 0])) : dir;
      ellipsoid(acc, c, [d2, vec.norm(vec.cross(nrm, d2)), nrm], [len, wid, 1.3], k ? ch.B : ch.A, w, detail ? 4 : 5, detail ? 8 : 12);
    }
  }
  acc.smoothNormals(start);
  return { body: { start, end: acc.count, triStart, bone: B.chest }, free: null, contacts: [{ p: [0, 150, zb - 0.2], surface: [0, 150, zb] }] };
}

/** Cape: double-sided drape starting at the back's effective surface on the shoulder line and widening downward. */
function cape(part: PartDef, ch: { A: number; B: number }, f: OffsetField, detail: 0 | 1, acc: MeshAcc, len: number): BackResult {
  const start = acc.count, triStart = acc.tris;
  const torso = seg("torso");
  const cols = detail ? 8 : 14;
  const rowsN = detail ? 5 : 9;
  const yTop = BODY.y.shoulder + 2;
  const yBot = yTop - len;
  const span = 0.2;
  const thick = 1.2;
  const outer: number[][] = [];
  const inner: number[][] = [];
  for (let k = 0; k <= cols; k++) {
    const t0 = k / cols;
    const v = (((-span + 2 * span * t0) % 1) + 1) % 1;
    const ro: number[] = [];
    const ri: number[] = [];
    for (let r = 0; r <= rowsN; r++) {
      const t = r / rowsN;
      const y = lerp(yTop, yBot, t);
      const yy = Math.max(66, Math.min(178, y));
      const u = torsoUAtY(yy);
      const s = surface(torso, u, v);
      const gap = 1.2 + f.top("torso", u, v) + 9 * smoothstep(0.1, 1, t);
      const flare = 1 + 0.45 * t;
      const n = vec.norm([s.n[0], 0, s.n[2]]);
      const base: V3 = [s.p[0] * flare, y, s.p[2]];
      const po = vec.madd(base, n, gap + thick);
      const pi = vec.madd(base, n, gap);
      const wt = blend(B.chest, B.spine, smoothstep(0.2, 0.9, t));
      ro.push(acc.add(po, n, ch.A, wt));
      ri.push(acc.add(pi, vec.scale(n, -1), ch.B, wt));
    }
    outer.push(ro);
    inner.push(ri);
  }
  for (let k = 0; k < cols; k++) {
    for (let r = 0; r < rowsN; r++) {
      acc.quad(outer[k]![r]!, outer[k + 1]![r]!, outer[k + 1]![r + 1]!, outer[k]![r + 1]!);
      acc.quad(inner[k]![r]!, inner[k + 1]![r]!, inner[k + 1]![r + 1]!, inner[k]![r + 1]!);
    }
    acc.quad(outer[k]![rowsN]!, outer[k + 1]![rowsN]!, inner[k + 1]![rowsN]!, inner[k]![rowsN]!);
    acc.quad(outer[k]![0]!, outer[k + 1]![0]!, inner[k + 1]![0]!, inner[k]![0]!);
  }
  for (const k of [0, cols]) for (let r = 0; r < rowsN; r++) acc.quad(outer[k]![r]!, outer[k]![r + 1]!, inner[k]![r + 1]!, inner[k]![r]!);
  acc.smoothNormals(start);
  // tie at the front of the neck: short cord running from both shoulders down to the chest
  const tie: V3[] = [];
  for (let i = 0; i <= 6; i++) {
    const v = 0.36 + (0.28 * i) / 6;
    const u = torsoUAtY(170 - 6 * Math.sin((Math.PI * i) / 6));
    const s = surface(torso, u, v);
    tie.push(vec.madd(s.p, s.n, f.top("torso", u, v) + 1.4));
  }
  tube(acc, tie, () => 0.9, () => ch.B, (i) => torso.weight(torsoUAtY(170), 0.36 + (0.28 * i) / 6, tie[i]!), { segs: detail ? 4 : 5, caps: true });
  void part;
  return { body: null, free: { start, end: acc.count, triStart }, contacts: [] };
}
