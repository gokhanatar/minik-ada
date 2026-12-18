import { BODY } from "./body-table";
import { ellipsoid, MeshAcc, slab, tube } from "./builder";
import { clamp, vec, type V3 } from "./math";
import { headUV, seg, surface } from "./segments";
import { B, rigid } from "./skeleton";
import { channelsOf, num, paramsOf, type PartDef } from "./types";

/**
 * Earring (docs/13 §3.5): attached to the earlobe point frame (8 ab below the ear origin);
 * the body is rigid to the head. `kind`: 0 hoop, 1 stud ball, 2 drop (chain + teardrop), 3 star.
 * Contact sample: attachment point and the outer surface of the earlobe (M2).
 */

const H = BODY.head;

export interface EarFrame {
  /** Outer surface point of the earlobe. */
  readonly lobe: V3;
  /** Outward normal, up, forward (ear tangent). */
  readonly n: V3;
  readonly up: V3;
  readonly fwd: V3;
}

/** Ear frame: same setup as buildEars in body.ts (lower end of the ear ellipsoid). */
export function earFrame(side: 1 | -1): EarFrame {
  const target: V3 = [side * H.ax, H.earY, H.earZ];
  const [u, v] = headUV(target);
  const { p, n } = surface(seg("head"), u, v);
  const nn = vec.norm(n);
  const up = vec.norm(vec.sub([0, 1, 0], vec.scale(nn, nn[1])));
  const fwd = vec.norm(vec.cross(nn, up));
  const c = vec.madd(p, nn, 1.6);
  const dy = 8;
  const half = H.earT * 0.8 * Math.sqrt(Math.max(0, 1 - (dy / (H.earR * 0.95)) ** 2));
  return { lobe: vec.madd(vec.madd(c, up, -dy), nn, half), n: nn, up, fwd: side === 1 ? fwd : vec.scale(fwd, -1) };
}

export function buildEarrings(part: PartDef, colors: readonly number[] | undefined, detail: 0 | 1, acc: MeshAcc): { p: V3; surface: V3; bone: number }[] {
  const p = paramsOf(part.fit);
  const ch = channelsOf(part, colors);
  const kind = clamp(num(p, "kind", 0), 0, 3);
  const size = clamp(num(p, "size", 10), 6, 14) / 10;
  const w = rigid(B.head);
  const out: { p: V3; surface: V3; bone: number }[] = [];
  const segs = detail ? 3 : 4;
  for (const side of [1, -1] as const) {
    const f = earFrame(side);
    const at = vec.madd(f.lobe, f.n, 0.6);
    if (kind === 0) {
      const R = 3.6 * size;
      const c = vec.madd(at, f.up, -R + 0.4);
      const ring: V3[] = [];
      const N = detail ? 8 : 10;
      for (let k = 0; k <= N + 1; k++) {
        const a = (2 * Math.PI * k) / N;
        ring.push(vec.add(c, vec.add(vec.scale(f.up, Math.cos(a) * R), vec.scale(f.fwd, Math.sin(a) * R))));
      }
      tube(acc, ring, () => 0.65, () => ch.A, () => w, { segs, caps: false });
    } else if (kind === 1) {
      // flattened ball: does not stick out much sideways (so it does not collide when the hand reaches the cheek)
      ellipsoid(acc, vec.madd(at, f.n, 0.5 * size), [f.n, f.up, f.fwd], [0.9 * size, 1.8 * size, 1.8 * size], ch.A, w, 4, detail ? 6 : 8);
    } else if (kind === 2) {
      const drop = 5 * size;
      const a1 = vec.madd(at, f.up, -drop);
      tube(acc, [vec.madd(at, f.n, 0.4), vec.madd(a1, f.n, 0.8)], () => 0.45, () => ch.B, () => w, { segs: 4, caps: true });
      ellipsoid(acc, vec.madd(vec.madd(a1, f.up, -2.2 * size), f.n, 1.2), [f.n, f.up, f.fwd], [1.2 * size, 2.6 * size, 1.9 * size], ch.A, w, 4, detail ? 6 : 8);
    } else {
      const c = vec.madd(at, f.n, 0.9);
      const pts: V3[] = [];
      for (let k = 0; k < 10; k++) {
        const a = (Math.PI * k) / 5 + Math.PI / 2;
        const r = (k % 2 === 0 ? 3 : 1.3) * size;
        pts.push(vec.add(c, vec.add(vec.scale(f.up, Math.sin(a) * r), vec.scale(f.fwd, Math.cos(a) * r))));
      }
      // the star is concave: five triangle plates fanned out from the center
      for (let k = 0; k < 10; k += 2) slab(acc, [c, pts[(k + 9) % 10]!, pts[k]!, pts[(k + 1) % 10]!], f.n, 0.9, ch.A, w);
    }
    out.push({ p: at, surface: f.lobe, bone: B.head });
  }
  return out;
}
