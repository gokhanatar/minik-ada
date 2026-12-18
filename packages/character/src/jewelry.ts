import { BODY } from "./body-table";
import { ellipsoid, MeshAcc, tube } from "./builder";
import { clamp, vec, type V3 } from "./math";
import type { OffsetField } from "./offset-field";
import { seg, SEG_INDEX, surface, torsoUAtY } from "./segments";
import { WRIST_FRAME_A } from "./shell";
import { B, rigid, type Weight2 } from "./skeleton";
import { channelsOf, num, type PartDef } from "./types";

/**
 * Necklace (neck-base ring + drape on the chest; laid on the effective surface, follows it) and watch
 * (in the wrist frame, inner radius is the effective radius at the wrist; rigid to the forearm). docs/13 §3.5.
 */

const TAU = Math.PI * 2;

export function buildNecklace(part: PartDef, colors: readonly number[] | undefined, f: OffsetField, detail: 0 | 1, acc: MeshAcc): void {
  const p = part.fit.kind === "anchor" ? (part.fit.params ?? {}) : {};
  const ch = channelsOf(part, colors);
  const drop = clamp(num(p, "drop", 18), 10, 40);
  // scarf: thick tube (thick in tenths of an ab), unadorned; ends hang in front (tails)
  const r = clamp(num(p, "thick", 8), 6, 40) / 10;
  const pendant = num(p, "pendant", 1);
  const tails = num(p, "tails", 0) === 1;
  const s = seg("torso");
  const N = detail ? 16 : 32;
  const pts: V3[] = [];
  const ws: Weight2[] = [];
  for (let k = 0; k <= N; k++) {
    const v = k / N;
    const fr = Math.pow(Math.max(0, -Math.cos(TAU * v)), 1.5);
    const y = BODY.y.neckBase + 1.5 - drop * fr;
    const u = torsoUAtY(y);
    const { p: base, n } = surface(s, u, v);
    const d = f.top("torso", u, v) + r + 0.1;
    pts.push(vec.madd(base, n, d));
    ws.push(s.weight(u, v, base));
    acc.samples.push({ seg: SEG_INDEX.torso, u, v, d: d - r, below: f.top("torso", u, v), tag: part.id });
  }
  tube(acc, pts, () => r, () => (tails ? ch.A : ch.B), (i) => ws[i]!, { segs: detail ? 4 : 6, caps: false });
  const u = torsoUAtY(BODY.y.neckBase + 1.5 - drop);
  const { p: base, n } = surface(s, u, 0.5);
  if (tails) {
    // knot + two hanging ends: short ribbons following the effective chest surface
    for (const dx of [-0.035, 0.03]) {
      const tp: V3[] = [];
      const tw: Weight2[] = [];
      for (let k = 0; k <= 4; k++) {
        const y = BODY.y.neckBase + 1.5 - drop - 2 - k * 5;
        const uu = torsoUAtY(y);
        const vv = 0.5 + dx * (1 + k * 0.15);
        const q = surface(s, uu, vv);
        const d = f.top("torso", uu, vv) + r * 0.7 + 0.2;
        tp.push(vec.madd(q.p, q.n, d));
        tw.push(s.weight(uu, vv, q.p));
        acc.samples.push({ seg: SEG_INDEX.torso, u: uu, v: vv, d: d - r * 0.7, below: f.top("torso", uu, vv), tag: part.id });
      }
      tube(acc, tp, (i) => r * (0.9 - i * 0.08), () => ch.B, (i) => tw[i]!, { segs: detail ? 4 : 6, caps: true, aspect: 0.45 });
    }
    return;
  }
  if (pendant === 0) return;
  const c = vec.madd(base, n, f.top("torso", u, 0.5) + 2.2);
  const big = pendant === 2 ? 1.35 : 1;
  ellipsoid(acc, vec.add(c, [0, -3 * big, 0]), [[1, 0, 0], [0, 1, 0], n], [3.6 * big, 4.2 * big, 1.6], ch.A, s.weight(u, 0.5, base), 4, 8);
}

export function buildWatch(part: PartDef, colors: readonly number[] | undefined, f: OffsetField, detail: 0 | 1, acc: MeshAcc): { p: V3; surface: V3; bone: number }[] {
  const ch = channelsOf(part, colors);
  const sides = part.fit.kind === "anchor" ? num(part.fit.params, "side", 0) : 0;
  // bracelet: no dial; a beaded bracelet has small beads around the ring
  const face = part.fit.kind === "anchor" ? num(part.fit.params, "face", 1) === 1 : true;
  const beads = part.fit.kind === "anchor" ? num(part.fit.params, "beads", 0) === 1 : false;
  const bandR = part.fit.kind === "anchor" ? clamp(num(part.fit.params, "band", 11), 8, 18) / 10 : 1.1;
  const out: { p: V3; surface: V3; bone: number }[] = [];
  for (const side of sides === 2 ? ([1, -1] as const) : sides === 1 ? ([-1] as const) : ([1] as const)) {
    const sg = seg(side === 1 ? "foreArm_S" : "foreArm_D");
    const bone = side === 1 ? B.foreArm_S : B.foreArm_D;
    const dir = sg.dir!;
    const a = WRIST_FRAME_A;
    // u corresponding to a: segment row parameter
    let lo = 0, hi = 1;
    for (let i = 0; i < 30; i++) {
      const m = (lo + hi) / 2;
      if (sg.axial(m) < a) lo = m;
      else hi = m;
    }
    const u = (lo + hi) / 2;
    const center = vec.madd(sg.joint!, dir, a);
    const N = detail ? 10 : 18;
    let rMax = 0;
    for (let k = 0; k < N; k++) {
      const v = k / N;
      const { p, n } = surface(sg, u, v);
      rMax = Math.max(rMax, vec.dist(vec.madd(p, n, f.top(sg.id, u, v)), center));
    }
    const R = rMax + 0.6 + bandR;
    const path: V3[] = [];
    const back: V3 = [0, 0, -1];
    const lat = vec.norm(vec.cross(dir, back));
    for (let k = 0; k <= N + 1; k++) {
      const ang = (TAU * k) / N;
      path.push(vec.add(center, vec.add(vec.scale(back, Math.cos(ang) * R), vec.scale(lat, Math.sin(ang) * R))));
    }
    tube(acc, path, () => bandR, () => ch.B, () => rigid(bone), { segs: detail ? 4 : 6, caps: false, up: dir, aspect: face ? 2.1 : 1.6 });
    if (face) {
      const top = vec.madd(center, lat, R + 1);
      ellipsoid(acc, top, [back, vec.norm(lat), vec.norm(dir)], [4, 1.6, 4], ch.A, rigid(bone), 3, 10);
    }
    if (beads) {
      const M = detail ? 6 : 8;
      for (let k = 0; k < M; k++) {
        const ang = (TAU * (k + 0.5)) / M;
        const q = vec.add(center, vec.add(vec.scale(back, Math.cos(ang) * (R + bandR * 0.6)), vec.scale(lat, Math.sin(ang) * (R + bandR * 0.6))));
        ellipsoid(acc, q, [back, vec.norm(lat), vec.norm(dir)], [1.5, 1.5, 1.5], k % 2 ? ch.A : ch.B, rigid(bone), 2, 4);
      }
    }
    // contact samples: point on the effective wrist surface and the point in the same direction on the ring's inner surface
    for (let k = 0; k < 4; k++) {
      const { p, n } = surface(sg, u, k / 4);
      const sp = vec.madd(p, n, f.top(sg.id, u, k / 4));
      const dirk = vec.norm(vec.sub(sp, center));
      out.push({ p: vec.madd(center, dirk, R - bandR), surface: sp, bone });
    }
  }
  return out;
}
