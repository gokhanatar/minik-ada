import { BODY } from "./body-table";
import { headFront } from "./body";
import { MeshAcc, slab, tube } from "./builder";
import { clamp, vec, type RV3, type V3 } from "./math";
import type { Corridor } from "./hair";
import { HEAD_CENTER, headRadius } from "./segments";
import { B, rigid } from "./skeleton";
import { channelsOf, num, type PartDef } from "./types";

/**
 * Glasses (docs/13 §3.5): three-point fit. The bridge rests on the nose-bridge frame, the temples
 * pass 1 ab outside the effective surface at the temple and reach the top of the ear; lens centers
 * are aligned with the eye centers, lens plane 6 ab in front of the surface. Rigidly bound to the head.
 */

export const LENS_GAP = 6;
export const ARM_R = 0.9;

export interface GlassesPlan {
  readonly lensR: number;
  readonly shape: number;
  readonly rim: number;
  readonly centers: V3[];
  readonly bridge: V3[];
  readonly arms: V3[][];
  /** Contact samples: bridge and two ear points (point, target surface point). */
  readonly contacts: { p: V3; surface: V3 }[];
}

function outline(shape: number, R: number, k: number, N: number): [number, number] {
  const a = (2 * Math.PI * k) / N;
  const c = Math.cos(a), s = Math.sin(a);
  if (shape === 1) {
    const e = 0.42;
    return [R * 1.08 * Math.sign(c) * Math.pow(Math.abs(c), e), R * 0.86 * Math.sign(s) * Math.pow(Math.abs(s), e)];
  }
  if (shape === 2) {
    // sun (teardrop): wide top, round bottom
    const y = s > 0 ? R * 0.84 * s : R * 1.02 * s;
    return [R * 1.12 * Math.sign(c) * Math.pow(Math.abs(c), 0.7), y];
  }
  if (shape === 3) {
    // heart: classic heart curve scaled to the radius; notch on top
    const t = a + Math.PI / 2;
    const x = 16 * Math.pow(Math.sin(t), 3);
    const y = 13 * Math.cos(t) - 5 * Math.cos(2 * t) - 2 * Math.cos(3 * t) - Math.cos(4 * t);
    return [(R * x) / 15, (R * (y + 2)) / 15];
  }
  return [R * c, R * s];
}

/**
 * `push`: when a front-of-face part such as a mask is present, the lens plane and bridge move forward by this much (GZ x MA "Y").
 * Shape 4 is a single-lens monocle: right (D) eye only, no bridge, single temple.
 */
export function planGlasses(part: PartDef, push = 0): GlassesPlan {
  const p = part.fit.kind === "anchor" ? (part.fit.params ?? {}) : {};
  const H = BODY.head;
  const lensR = clamp(num(p, "lensR", 10), 8, 12);
  const shape = clamp(num(p, "shape", 0), 0, 4);
  const rim = clamp(num(p, "rim", 12), 8, 22) / 10;
  const centers: V3[] = [];
  for (const side of [1, -1]) {
    const e = headFront(side * H.eyeX, H.eyeY);
    centers.push([side * H.eyeX, H.eyeY, e.p[2] + LENS_GAP + push]);
  }
  // bridge: arc dropping from the inner edges of both lenses to the nose-bridge point
  const nb = headFront(0, H.eyeY + 1);
  const bridgeLow: V3 = [0, H.eyeY + 1.5, nb.p[2] + ARM_R + 0.4 + push];
  const inS: V3 = vec.add(centers[0]!, [-lensR * (shape === 1 ? 1.08 : 1) - rim * 0.3, 1.5, 0]);
  const inD: V3 = vec.add(centers[1]!, [lensR * (shape === 1 ? 1.08 : 1) + rim * 0.3, 1.5, 0]);
  const bridge: V3[] = [];
  for (let i = 0; i <= 6; i++) {
    const t = i / 6;
    const x = inS[0] + (inD[0] - inS[0]) * t;
    const lift = 2.5 * Math.sin(Math.PI * t);
    const z = inS[2] + (bridgeLow[2] - inS[2]) * Math.sin(Math.PI * t);
    bridge.push([x, inS[1] + lift, z]);
  }
  // temples: from the hinge to the top of the ear, ARM_R + 1 outside the head surface
  const arms: V3[][] = [];
  const contacts: { p: V3; surface: V3 }[] = [];
  for (const [i, side] of [
    [0, 1],
    [1, -1],
  ] as const) {
    const hinge: V3 = vec.add(centers[i]!, [side * (lensR * (shape === 2 ? 1.12 : shape === 1 ? 1.08 : 1) + rim * 0.4), 1.5, -0.8]);
    const earTop: V3 = [side * H.ax, H.earY + H.earR + ARM_R + 1.3, H.earZ - 2];
    const dirOf = (q: RV3) => vec.norm(vec.sub(q, HEAD_CENTER));
    const d0 = dirOf(hinge), d1 = dirOf(earTop);
    const pts: V3[] = [hinge];
    const M = 6;
    for (let k = 1; k <= M; k++) {
      const t = k / M;
      const d = vec.norm(vec.lerp(d0, d1, t));
      const y = hinge[1] + (earTop[1] - hinge[1]) * t;
      // project onto the head surface horizontally, then 1 + ARM_R outward
      const horiz = vec.norm([d[0], 0, d[2]]);
      const dirH = vec.norm([horiz[0], (y - HEAD_CENTER[1]) / 60, horiz[2]]);
      void dirH;
      const pr = surfaceAtHeight(horiz, y);
      const q = vec.madd(pr.p, pr.n, 1 + ARM_R);
      // away from the surface near the hinge (lens in front), resting on the surface toward the end
      pts.push(t < 0.35 ? vec.lerp(vec.lerp(hinge, q, t / 0.35), q, t / 0.35) : q);
    }
    // hook behind the ear
    const last = pts[pts.length - 1]!;
    const hook1: V3 = [last[0] - side * 0.6, last[1] - 3.5, last[2] - 4.5];
    const h1 = surfaceAtHeight(vec.norm([hook1[0], 0, hook1[2]]), hook1[1]);
    pts.push(vec.madd(h1.p, h1.n, 1 + ARM_R));
    const hook2: V3 = [last[0] - side * 1.4, last[1] - 9, last[2] - 6];
    const h2 = surfaceAtHeight(vec.norm([hook2[0], 0, hook2[2]]), hook2[1]);
    pts.push(vec.madd(h2.p, h2.n, 1 + ARM_R));
    arms.push(pts);
    const ear = pts[M]!;
    contacts.push({ p: ear, surface: surfaceAtHeight(vec.norm([ear[0], 0, ear[2]]), ear[1]).p });
  }
  // bridge contact: effective surface (front face of the mask if present, push further forward)
  const nbS = headFront(0, bridge[3]![1]).p;
  contacts.push({ p: bridge[3]!, surface: [nbS[0], nbS[1], nbS[2] + push] });
  if (shape === 4) {
    // monocle: right lens + the temple on that side; no bridge or left side (temple contact instead of bridge contact)
    return { lensR, shape, rim, centers: [centers[1]!], bridge: [], arms: [arms[1]!], contacts: [contacts[1]!] };
  }
  return { lensR, shape, rim, centers: [centers[0]!, centers[1]!], bridge, arms: [arms[0]!, arms[1]!], contacts };
}

/** Head surface at a horizontal direction + height (superellipse in the constant-y plane). */
export function surfaceAtHeight(horiz: RV3, y: number): { p: V3; n: V3 } {
  let lo = 0, hi = 80;
  for (let i = 0; i < 40; i++) {
    const m = (lo + hi) / 2;
    const q: V3 = [horiz[0] * m, y - HEAD_CENTER[1], horiz[2] * m];
    if (vec.len(q) < headRadius(vec.norm(q))) lo = m;
    else hi = m;
  }
  const r = (lo + hi) / 2;
  const p: V3 = [horiz[0] * r, y, horiz[2] * r];
  const H = BODY.head;
  const n = 2.4;
  const yy = y - HEAD_CENTER[1];
  const g: V3 = [
    (Math.sign(p[0]) * Math.pow(Math.abs(p[0]) / H.ax, n - 1)) / H.ax,
    (Math.sign(yy) * Math.pow(Math.abs(yy) / H.ay, n - 1)) / H.ay,
    (Math.sign(p[2]) * Math.pow(Math.abs(p[2]) / H.az, n - 1)) / H.az,
  ];
  return { p, n: vec.norm(g) };
}

/** Temple corridors (hair push; docs/13 §3.6 SA x GZ "I"). */
export function glassesCorridors(plan: GlassesPlan): Corridor[] {
  return plan.arms.map((path) => ({ path: path.slice(2), clear: 1 + 2 * ARM_R + 1.2, half: 3 }));
}

export function buildGlasses(part: PartDef, colors: readonly number[] | undefined, plan: GlassesPlan, detail: 0 | 1, acc: MeshAcc): void {
  const ch = channelsOf(part, colors);
  const w = rigid(B.head);
  const start = acc.count;
  const N = detail ? 10 : 14;
  const segs = 4;
  plan.centers.forEach((c) => {
    const side = c[0] >= 0 ? 1 : -1;
    // the lens plane wraps slightly (outer edge back)
    const nrm = vec.norm([side * 0.12, 0, 1]);
    const ex = vec.norm(vec.cross([0, 1, 0], nrm));
    const ring: V3[] = [];
    for (let k = 0; k < N; k++) {
      const [x, y] = outline(plan.shape, plan.lensR, k, N);
      ring.push(vec.add(vec.add(c, vec.scale(ex, x)), [0, y, 0]));
    }
    tube(acc, [...ring, ring[0]!, ring[1]!], () => plan.rim / 2, () => ch.A, () => w, { segs, caps: false });
    if (plan.shape === 2) {
      const inner = ring.map((p) => vec.lerp(p, c, 0.06));
      slab(acc, inner, nrm, 0.6, ch.B, w);
    }
  });
  if (plan.bridge.length) tube(acc, plan.bridge, () => plan.rim / 2, () => ch.A, () => w, { segs, caps: false });
  for (const arm of plan.arms) tube(acc, arm, (i) => (i === 0 ? plan.rim / 2 : ARM_R), () => ch.A, () => w, { segs, caps: true });
  acc.smoothNormals(start);
}
