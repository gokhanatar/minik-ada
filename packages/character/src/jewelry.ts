import { BODY } from "./body-table";
import { ellipsoid, MeshAcc, tube } from "./builder";
import { clamp, vec, type V3 } from "./math";
import type { OffsetField } from "./offset-field";
import { seg, SEG_INDEX, surface, torsoUAtY } from "./segments";
import { WRIST_FRAME_A } from "./shell";
import { B, rigid, type Weight2 } from "./skeleton";
import { channelsOf, num, type PartDef } from "./types";

/**
 * Kolye (boyun tabanı halkası + göğüste sarkma; etkin yüzeye serilir, yüzeyi izler) ve saat
 * (bilek çerçevesinde, iç yarıçap bilekteki etkin yarıçap; ön kola rijit). docs/13 §3.5.
 */

const TAU = Math.PI * 2;

export function buildNecklace(part: PartDef, colors: readonly number[] | undefined, f: OffsetField, detail: 0 | 1, acc: MeshAcc): void {
  const p = part.fit.kind === "anchor" ? (part.fit.params ?? {}) : {};
  const ch = channelsOf(part, colors);
  const drop = clamp(num(p, "drop", 18), 10, 40);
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
    const d = f.top("torso", u, v) + 0.9;
    pts.push(vec.madd(base, n, d));
    ws.push(s.weight(u, v, base));
    acc.samples.push({ seg: SEG_INDEX.torso, u, v, d: d - 0.8, below: f.top("torso", u, v), tag: part.id });
  }
  tube(acc, pts, () => 0.8, () => ch.B, (i) => ws[i]!, { segs: detail ? 4 : 6, caps: false });
  const u = torsoUAtY(BODY.y.neckBase + 1.5 - drop);
  const { p: base, n } = surface(s, u, 0.5);
  const c = vec.madd(base, n, f.top("torso", u, 0.5) + 2.2);
  ellipsoid(acc, vec.add(c, [0, -3, 0]), [[1, 0, 0], [0, 1, 0], n], [3.6, 4.2, 1.6], ch.A, s.weight(u, 0.5, base), 4, 8);
}

export function buildWatch(part: PartDef, colors: readonly number[] | undefined, f: OffsetField, detail: 0 | 1, acc: MeshAcc): { p: V3; surface: V3; bone: number }[] {
  const ch = channelsOf(part, colors);
  const sides = part.fit.kind === "anchor" ? num(part.fit.params, "side", 0) : 0;
  const out: { p: V3; surface: V3; bone: number }[] = [];
  for (const side of sides === 2 ? ([1, -1] as const) : sides === 1 ? ([-1] as const) : ([1] as const)) {
    const sg = seg(side === 1 ? "foreArm_S" : "foreArm_D");
    const bone = side === 1 ? B.foreArm_S : B.foreArm_D;
    const dir = sg.dir!;
    const a = WRIST_FRAME_A;
    // a'ya karşılık gelen u: bölüt satır parametresi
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
    const R = rMax + 0.6 + 1.1;
    const path: V3[] = [];
    const back: V3 = [0, 0, -1];
    const lat = vec.norm(vec.cross(dir, back));
    for (let k = 0; k <= N + 1; k++) {
      const ang = (TAU * k) / N;
      path.push(vec.add(center, vec.add(vec.scale(back, Math.cos(ang) * R), vec.scale(lat, Math.sin(ang) * R))));
    }
    tube(acc, path, () => 1.1, () => ch.B, () => rigid(bone), { segs: detail ? 4 : 6, caps: false, up: dir, aspect: 2.1 });
    const top = vec.madd(center, lat, side === 1 ? R + 1 : R + 1);
    ellipsoid(acc, top, [back, vec.norm(lat), vec.norm(dir)], [4, 1.6, 4], ch.A, rigid(bone), 3, 10);
    for (let k = 0; k < 4; k++) {
      const ang = (TAU * k) / 4;
      const pt = vec.add(center, vec.add(vec.scale(back, Math.cos(ang) * (R - 1.1)), vec.scale(lat, Math.sin(ang) * (R - 1.1))));
      const { p, n } = surface(sg, u, k / 4);
      out.push({ p: pt, surface: vec.madd(p, n, f.top(sg.id, u, k / 4)), bone });
    }
  }
  return out;
}
