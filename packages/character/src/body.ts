import { BODY, HEAD_EXP } from "./body-table";
import { buildPatch, ellipsoid, MeshAcc, tube } from "./builder";
import { clamp, vec, type RV3, type V3 } from "./math";
import { FIXED, skinOrder } from "./palette";
import { HEAD_CENTER, headUV, SEGMENTS, segGrid, surface, seg, type SegDef } from "./segments";
import { B, JOINTS, rigid } from "./skeleton";

/**
 * Skin (L0): all segments + ears + face (dot eyes, sparkle, smile, blush). Small raised geometry
 * is used instead of a face texture (single material, no textures; docs/35 §3.1 "dot eyes").
 */

/** Surface position and outward normal of the (x, y) point on the front of the head (implicit superellipsoid). */
export function headFront(x: number, y: number, back = false): { p: V3; n: V3 } {
  const H = BODY.head;
  const n = HEAD_EXP;
  const yy = y - HEAD_CENTER[1];
  const s = 1 - Math.pow(Math.abs(x) / H.ax, n) - Math.pow(Math.abs(yy) / H.ay, n);
  const z = H.az * Math.pow(Math.max(0, s), 1 / n) * (back ? -1 : 1);
  const g: V3 = [
    (Math.sign(x) * Math.pow(Math.abs(x) / H.ax, n - 1)) / H.ax,
    (Math.sign(yy) * Math.pow(Math.abs(yy) / H.ay, n - 1)) / H.ay,
    (Math.sign(z) * Math.pow(Math.abs(z) / H.az, n - 1)) / H.az,
  ];
  return { p: [x, y, z], n: vec.norm(g) };
}

/** Local frame on the surface: normal, up (tangent closest to y), side. */
function frameAt(n: RV3): { n: V3; up: V3; side: V3 } {
  const nn = vec.norm(n);
  const up = vec.norm(vec.sub([0, 1, 0], vec.scale(nn, nn[1])));
  const side = vec.norm(vec.cross(up, nn));
  return { n: nn, up, side };
}

export interface SkinOptions {
  readonly skin: number;
  readonly detail: 0 | 1;
  /** Whether a segment cell is fully covered (masking). */
  readonly covered?: (s: SegDef, r: number, c: number) => boolean;
  /** Whether the ear is hidden (hair covers EAR). */
  readonly hideEars?: boolean;
  /** Shape of the eye-slot part (dot eyes if none). */
  readonly eyes?: EyeStyle;
}

/** Eye shape (docs/13 §3.14 eye family): radii in ab, tilt in degrees. */
export interface EyeStyle {
  readonly rx: number;
  readonly ry: number;
  readonly tilt: number;
  readonly shine: boolean;
  /** Two lashes at the outer upper corner. */
  readonly lash: boolean;
  /** Sleepy: skin-colored eyelid covering the upper half. */
  readonly lid: boolean;
  /** Crescent: an upward-curving arc instead of an oval. */
  readonly arc: boolean;
  readonly color: number;
}

const DOT_EYE: EyeStyle = { rx: 4.9, ry: 6.3, tilt: 0, shine: true, lash: false, lid: false, arc: false, color: FIXED.eye };

export function buildSkin(opt: SkinOptions, acc: MeshAcc): void {
  for (const s of SEGMENTS) {
    const g = segGrid(s, opt.detail);
    const skipCell = opt.covered ? (r: number, c: number) => opt.covered!(s, r, c) : undefined;
    buildPatch(
      {
        seg: s,
        rows: g.rows,
        cols: g.cols,
        field: () => 1,
        offset: () => 0,
        color: () => opt.skin,
        ...(skipCell ? { skipCell } : {}),
        tag: `skin.${s.id}`,
      },
      acc,
    );
  }
  buildThumbs(opt, acc);
  if (!opt.hideEars) buildEars(opt, acc);
  buildFace(opt, acc);
}

function buildThumbs(opt: SkinOptions, acc: MeshAcc): void {
  for (const side of [1, -1] as const) {
    const s = seg(side === 1 ? "hand_S" : "hand_D");
    const d = s.dir!;
    const j = s.joint!;
    const front: V3 = [0, 0, 1];
    const c = vec.add(vec.madd(j, d, 7.5), vec.scale(front, 9.2));
    const ax = vec.norm(vec.add(vec.scale(d, 0.85), vec.scale(front, 0.5)));
    const side2 = vec.norm(vec.cross(ax, front));
    const up = vec.norm(vec.cross(side2, ax));
    ellipsoid(acc, c, [up, ax, side2], [4.6, 6.6, 4.2], opt.skin, rigid(side === 1 ? B.hand_S : B.hand_D), opt.detail ? 3 : 4, opt.detail ? 5 : 6);
  }
}

function buildEars(opt: SkinOptions, acc: MeshAcc): void {
  const H = BODY.head;
  for (const side of [1, -1] as const) {
    const target: V3 = [side * H.ax, H.earY, H.earZ];
    const [u, v] = headUV(target);
    const { p, n } = surface(seg("head"), u, v);
    const f = frameAt(n);
    const c = vec.madd(p, f.n, 1.6);
    const back = vec.norm(vec.cross(f.n, f.up));
    // half disc tilted slightly back
    const up = vec.norm(vec.add(f.up, vec.scale(back, side * 0.18)));
    ellipsoid(acc, c, [f.n, up, vec.norm(vec.cross(f.n, up))], [H.earT * 0.8, H.earR * 0.95, H.earR * 0.68], opt.skin, rigid(B.head), opt.detail ? 3 : 4, opt.detail ? 5 : 7);
  }
}

function buildFace(opt: SkinOptions, acc: MeshAcc): void {
  const H = BODY.head;
  const w = rigid(B.head);
  const lo = opt.detail === 1;
  const es = opt.eyes ?? DOT_EYE;
  for (const side of [1, -1] as const) {
    // eye: dark vertical oval; small sparkle on top
    const e = headFront(side * H.eyeX, H.eyeY);
    const f0 = frameAt(e.n);
    const ta = (side * es.tilt * Math.PI) / 180;
    const f = { n: f0.n, side: vec.norm(vec.add(vec.scale(f0.side, Math.cos(ta)), vec.scale(f0.up, Math.sin(ta)))), up: vec.norm(vec.add(vec.scale(f0.up, Math.cos(ta)), vec.scale(f0.side, -Math.sin(ta)))) };
    if (es.arc) {
      const pts: V3[] = [];
      const M = lo ? 4 : 6;
      for (let i = 0; i <= M; i++) {
        const t = i / M;
        const x = side * H.eyeX + (t - 0.5) * 2 * es.rx;
        const q = headFront(x, H.eyeY - es.ry * 0.3 + es.ry * 0.6 * Math.sin(Math.PI * t));
        pts.push(vec.madd(q.p, q.n, 0.35));
      }
      tube(acc, pts, (i) => (i === 0 || i === M ? 0.9 : 1.25), () => es.color, () => w, { segs: lo ? 4 : 5, caps: true });
    } else {
      ellipsoid(acc, vec.madd(e.p, f.n, 0.15), [f.side, f.up, f.n], [es.rx, es.ry, 1.7], es.color, w, lo ? 3 : 4, lo ? 6 : 8);
      if (!lo && es.shine && !es.lid) {
        const hp = vec.add(vec.add(vec.madd(e.p, f.n, 1.75), vec.scale(f.up, es.ry * 0.37)), vec.scale(f.side, side * es.rx * 0.3));
        ellipsoid(acc, hp, [f.side, f.up, f.n], [1.5, 1.6, 0.5], FIXED.eyeShine, w, 3, 5);
      }
      if (es.lid) {
        // eyelid covering the upper half: skin-colored half disc, dark line on the lower edge
        const lc = vec.add(vec.madd(e.p, f.n, 0.9), vec.scale(f.up, es.ry * 0.5));
        ellipsoid(acc, lc, [f.side, f.up, f.n], [es.rx + 0.6, es.ry * 0.62, 1.3], opt.skin, w, 3, lo ? 6 : 8);
      }
      if (es.lash) {
        for (const k of [0, 1]) {
          const a0 = vec.add(vec.add(vec.madd(e.p, f.n, 1), vec.scale(f.up, es.ry * (0.55 - 0.3 * k))), vec.scale(f.side, side * es.rx * (0.62 + 0.28 * k)));
          const a1 = vec.add(vec.add(a0, vec.scale(f.up, 2.2 - 0.6 * k)), vec.scale(f.side, side * (2.2 + 0.4 * k)));
          tube(acc, [a0, a1], () => 0.55, () => es.color, () => w, { segs: 4, caps: true });
        }
      }
    }
    // blush
    const ck = headFront(side * 35, 225);
    const fc = frameAt(ck.n);
    const blush = skinOrder(opt.skin) >= 4 ? FIXED.blushDark : FIXED.blushLight;
    ellipsoid(acc, vec.madd(ck.p, fc.n, -0.35), [fc.side, fc.up, fc.n], [5.6, 3.6, 0.9], blush, w, 2, lo ? 6 : 9);
  }
  // smile: thin arc sitting on the front of the head
  const pts: V3[] = [];
  const N = lo ? 4 : 6;
  for (let i = 0; i <= N; i++) {
    const t = i / N;
    const x = -5.5 + 11 * t;
    const y = 222 - 2.6 * (1 - Math.pow((x / 5.5), 2));
    const q = headFront(x, y);
    pts.push(vec.madd(q.p, q.n, 0.35));
  }
  tube(acc, pts, (i) => (i === 0 || i === N ? 0.9 : 1.15), () => FIXED.mouth, () => w, { segs: lo ? 4 : 5, caps: true });
}

/** Normal-offset point addressed by (u, v) on the head surface. */
export function headAt(u: number, v: number, d: number): V3 {
  const { p, n } = surface(seg("head"), clamp(u, 0, 1), ((v % 1) + 1) % 1);
  return vec.madd(p, n, d);
}

export { JOINTS };
