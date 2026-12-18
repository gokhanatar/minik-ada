import { BODY } from "./body-table";
import { headFront } from "./body";
import { ellipsoid, MeshAcc, tube } from "./builder";
import { surfaceAtHeight } from "./glasses";
import { clamp, vec, type RV3, type V3 } from "./math";
import { B, rigid } from "./skeleton";
import { channelsOf, num, paramsOf, type PartDef } from "./types";

/**
 * Mask (docs/13 §3.5): rigid shell sitting in front of the face region + elastic band running from under
 * the ears around the back of the neck. `shape`: 0 animal snout, 1 eye mask (with holes; does not cover EYES), 2 beak.
 * Together with glasses (GZ x MA "Y") the eye mask pushes the glasses forward by its own thickness.
 */

const H = BODY.head;

function frameAt(n: RV3): { n: V3; up: V3; side: V3 } {
  const nn = vec.norm(n);
  const up = vec.norm(vec.sub([0, 1, 0], vec.scale(nn, nn[1])));
  const side = vec.norm(vec.cross(up, nn));
  return { n: nn, up, side };
}

export const maskShape = (part: PartDef): number => clamp(num(paramsOf(part.fit), "shape", 0), 0, 2);

/** How far the glasses are pushed forward (ab). */
export function maskLensPush(part: PartDef | undefined): number {
  return part && maskShape(part) === 1 ? 3.5 : 0;
}

/** Elastic at a fixed height around the head: from both sides of the mask at the front to the back of the neck. */
function strap(y: number, from: number, color: number, detail: 0 | 1, acc: MeshAcc): void {
  const w = rigid(B.head);
  const N = detail ? 12 : 20;
  const pts: V3[] = [];
  for (let i = 0; i <= N; i++) {
    // v: 0.5 + from (front, left side) -> 1 (nape) -> 1.5 - from (front, right side); head grid layout
    const v = 0.5 + from + (1 - 2 * from) * (i / N);
    const s = surfaceAtHeight([Math.sin(2 * Math.PI * v), 0, -Math.cos(2 * Math.PI * v)], y);
    pts.push(vec.madd(s.p, s.n, 0.9));
  }
  tube(acc, pts, () => 0.7, () => color, () => w, { segs: detail ? 4 : 5, caps: true, aspect: 0.6 });
}

export function buildMask(part: PartDef, colors: readonly number[] | undefined, detail: 0 | 1, acc: MeshAcc): void {
  const ch = channelsOf(part, colors);
  const shape = maskShape(part);
  const w = rigid(B.head);
  const lo = detail === 1;
  if (shape === 0) {
    const q = headFront(0, 218);
    const f = frameAt(q.n);
    ellipsoid(acc, vec.madd(q.p, f.n, 3.5), [f.side, f.up, f.n], [12, 7.5, 6.5], ch.A, w, lo ? 5 : 7, lo ? 10 : 14);
    const nose = headFront(0, 221);
    ellipsoid(acc, vec.madd(nose.p, f.n, 9.6), [f.side, f.up, f.n], [3.6, 2.6, 2.2], ch.B, w, 4, lo ? 6 : 8);
    strap(212, 0.06, ch.C, detail, acc);
  } else if (shape === 1) {
    for (const side of [1, -1] as const) {
      const ring: V3[] = [];
      const M = lo ? 8 : 12;
      for (let k = 0; k <= M + 1; k++) {
        const a = (2 * Math.PI * k) / M;
        const x = side * H.eyeX + Math.cos(a) * 9.5;
        const y = H.eyeY + 1 + Math.sin(a) * 7.5;
        const s = headFront(x, y);
        ring.push(vec.madd(s.p, s.n, 1.6));
      }
      tube(acc, ring, () => 1.9, () => ch.A, () => w, { segs: lo ? 4 : 6, caps: false, aspect: 0.55 });
    }
    const br: V3[] = [];
    for (let i = 0; i <= 4; i++) {
      const x = -(H.eyeX - 9.5) + (2 * (H.eyeX - 9.5) * i) / 4;
      const s = headFront(x, H.eyeY + 1);
      br.push(vec.madd(s.p, s.n, 1.6));
    }
    tube(acc, br, () => 1.9, () => ch.A, () => w, { segs: lo ? 4 : 6, caps: false, aspect: 0.55 });
  } else {
    // beak: cone extending forward in front of the nose
    const q = headFront(0, 222);
    const f = frameAt(q.n);
    const base = vec.madd(q.p, f.n, -1);
    const tip = vec.add(vec.madd(q.p, f.n, 15), vec.scale(f.up, -3));
    const pts: V3[] = [];
    const N = lo ? 4 : 6;
    for (let i = 0; i <= N; i++) pts.push(vec.lerp(base, tip, i / N));
    tube(acc, pts, (i) => 8.5 * (1 - i / N) + 0.8, () => ch.A, () => w, { segs: lo ? 6 : 10, caps: true, aspect: 0.7, up: f.up });
    strap(212, 0.06, ch.B, detail, acc);
  }
}
