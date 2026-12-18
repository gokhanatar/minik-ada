import { BODY } from "./body-table";
import { ellipsoid, MeshAcc, tube } from "./builder";
import { clamp, vec, type V3 } from "./math";
import { B, rigid } from "./skeleton";
import { channelsOf, num, paramsOf, type PartDef } from "./types";

/**
 * Effect (docs/13 §3.5): contact-free visual element outside the body bounding box. `kind`: 0 sparkle
 * (small stars above the head), 1 footprint dust (behind the heels), 2 halo. Above-head
 * elements rise 6 ab above the top of the hat (SP x EF "Y").
 */

export function buildEffect(part: PartDef, colors: readonly number[] | undefined, detail: 0 | 1, acc: MeshAcc, hatTop: number): void {
  const p = paramsOf(part.fit);
  const ch = channelsOf(part, colors);
  const kind = clamp(num(p, "kind", 0), 0, 2);
  const top = Math.max(BODY.y.top, hatTop) + 6;
  const head = rigid(B.head);
  if (kind === 0) {
    const spots: [number, number, number, number][] = [[-22, 10, 4, 2.6], [18, 16, -2, 2.1], [2, 24, -8, 1.7], [30, 4, -12, 1.5], [-10, 18, 12, 1.4]];
    for (const [x, y, z, r] of spots) {
      const c: V3 = [x, top + y, z];
      // four-pointed star: two perpendicular flattened ellipsoids
      ellipsoid(acc, c, [[1, 0, 0], [0, 1, 0], [0, 0, 1]], [r * 0.45, r * 1.6, r * 0.45], ch.A, head, 2, 4);
      ellipsoid(acc, c, [[1, 0, 0], [0, 1, 0], [0, 0, 1]], [r * 1.6, r * 0.45, r * 0.45], ch.A, head, 2, 4);
    }
  } else if (kind === 1) {
    for (const side of [1, -1] as const) {
      const w = rigid(side === 1 ? B.foot_S : B.foot_D);
      const x = side * BODY.hip.jointX;
      const puffs: [number, number, number][] = [[0, -27, 3.6], [side * 4, -34, 2.8], [-side * 3, -39, 2.1]];
      for (const [dx, z, r] of puffs) ellipsoid(acc, [x + dx, r * 0.6 + 0.4, z], [[1, 0, 0], [0, 1, 0], [0, 0, 1]], [r, r * 0.7, r], k(ch, r), w, 3, detail ? 5 : 7);
    }
  } else {
    const N = detail ? 14 : 24;
    const c: V3 = [0, top + 2, -4];
    const ring: V3[] = [];
    for (let i = 0; i <= N + 1; i++) {
      const a = (2 * Math.PI * i) / N;
      ring.push(vec.add(c, [Math.cos(a) * 21, Math.sin(a) * 2.5, Math.sin(a) * 19]));
    }
    tube(acc, ring, () => 1.7, () => ch.A, () => head, { segs: detail ? 4 : 6, caps: false });
  }
}

const k = (ch: { A: number; B: number }, r: number): number => (r > 3 ? ch.A : ch.B);
