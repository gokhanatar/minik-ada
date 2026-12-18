import { poseFromKey } from "./anim";
import { BODY, HAIR_CLIP } from "./body-table";
import { FIT_POSES, type FitPose } from "./clips";
import { compileOutfit, type CharacterMesh, type OutfitInput } from "./compile";
import { affInvert, affPoint, quatEuler, vec, type RV3, type V3 } from "./math";
import { conflictAction, SLOT_INFO, type Slot } from "./regions";
import { HEAD_CENTER, headRadius, seg, SEGMENTS, surface, torsoRing, torsoUAtY, type SegDef, type SegId } from "./segments";
import { B, forwardKinematics, poseRot, setPoseRot, skinPoint, skinVector, type Pose, type Skinning, type Weight2 } from "./skeleton";
import type { PartDef } from "./types";

/**
 * Automatic fit test (docs/13 §6.1; CI gate). Measurements:
 *  M1 signed distance between layers (same address, skinned) < -0.1 ab -> error
 *  M2 accessory contact point > 2 ab from the effective surface -> error (floating)
 *  M4 compression between shells of different segments > 3 ab -> error
 *  M5 penetration between a rigid accessory and another segment > 2 ab -> error
 *  M6 hair-hat: above the seating line |R + H' - I| > 0.5 -> error
 *  M7 M1/M4/M5 at secondary bone extremes (+/-15 degrees)
 *  M8 budget (triangles, vertices, influences)   M9 determinism   M10 unresolved `ister`
 */

export const THRESH = { M1: -0.1, M2: 2, M4: 3, M5: 2, M6: 0.5, tris: 6000, influences: 2 } as const;

export interface FitFailure {
  readonly combo: string;
  readonly pose: string;
  readonly measure: string;
  readonly value: number;
  readonly where: string;
}

export interface FitStats {
  /** Worst value per measurement (smallest for M1, largest for the others). */
  readonly worst: Record<string, number>;
  readonly checks: number;
}

// ---------------------------------------------------------------- approximate SDF of the body (posed)

interface BodyVolume {
  readonly id: SegId;
  /** Signed distance from a posed point to this segment (negative = inside), including clothing. */
  sdf(q: RV3): number;
}

/** Pose-independent outer offset cap; cached per mesh so it is not rescanned for every pose. */
const OUTER_CACHE = new WeakMap<CharacterMesh, Map<string, number>>();

function maxOuter(m: CharacterMesh, id: SegId, toward?: RV3): number {
  let cache = OUTER_CACHE.get(m);
  if (!cache) OUTER_CACHE.set(m, (cache = new Map()));
  const key = toward ? `${id}|${toward.join(",")}` : id;
  const hit = cache.get(key);
  if (hit !== undefined) return hit;
  const v = maxOuterScan(m, id, toward);
  cache.set(key, v);
  return v;
}

function maxOuterScan(m: CharacterMesh, id: SegId, toward?: RV3): number {
  const g = m.field.grid(id);
  const s = seg(id);
  let mx = 0;
  for (const u of g.rows) {
    for (let c = 0; c < g.cols; c++) {
      if (toward) {
        const { n } = surface(s, u, c / g.cols);
        if (vec.dot(n, toward) < 0.8) continue;
      }
      mx = Math.max(mx, m.field.top(id, u, c / g.cols));
    }
  }
  return mx;
}

const isLeg = (id: SegId) => id.startsWith("thigh") || id.startsWith("shin") || id.startsWith("foot");
const inward = (id: SegId): RV3 => [id.endsWith("_S") ? -1 : 1, 0, 0];

function segDistance(p: RV3, a: RV3, b: RV3): { d: number; t: number } {
  const ab = vec.sub(b, a);
  const t = Math.max(0, Math.min(1, vec.dot(vec.sub(p, a), ab) / Math.max(1e-9, vec.dot(ab, ab))));
  return { d: vec.dist(p, vec.madd(a, ab, t)), t };
}

const BONE_OF: Readonly<Record<SegId, number>> = {
  head: B.head,
  neck: B.neck,
  torso: B.spine,
  upperArm_S: B.upperArm_S,
  upperArm_D: B.upperArm_D,
  foreArm_S: B.foreArm_S,
  foreArm_D: B.foreArm_D,
  hand_S: B.hand_S,
  hand_D: B.hand_D,
  thigh_S: B.thigh_S,
  thigh_D: B.thigh_D,
  shin_S: B.shin_S,
  shin_D: B.shin_D,
  foot_S: B.foot_S,
  foot_D: B.foot_D,
};

function volumes(m: CharacterMesh, sk: Skinning): Map<SegId, BodyVolume> {
  const out = new Map<SegId, BodyVolume>();
  const inv = (bone: number) => affInvert(sk.skin[bone]!);
  for (const s of SEGMENTS) {
    const outer = isLeg(s.id) ? maxOuter(m, s.id, inward(s.id)) : maxOuter(m, s.id);
    if (s.kind === "limb" || s.kind === "hand") {
      const bone = BONE_OF[s.id];
      const a0 = s.joint!, a1 = vec.madd(s.joint!, s.dir!, s.kind === "hand" ? 18 : s.length);
      const p0 = affPoint(sk.skin[bone]!, a0), p1 = affPoint(sk.skin[bone]!, a1);
      const r0 = s.kind === "hand" ? 9 : (s.point(0.5, 0) ? radiusOf(s, 0) : 10);
      const r1 = s.kind === "hand" ? 9 : radiusOf(s, 1);
      out.set(s.id, { id: s.id, sdf: (q) => {
        const { d, t } = segDistance(q, p0, p1);
        return d - (r0 + (r1 - r0) * t + outer);
      } });
    } else if (s.kind === "foot") {
      const bone = BONE_OF[s.id];
      const x = s.side * BODY.hip.jointX;
      const p0 = affPoint(sk.skin[bone]!, [x, 7, -8]), p1 = affPoint(sk.skin[bone]!, [x, 6, 22]);
      out.set(s.id, { id: s.id, sdf: (q) => segDistance(q, p0, p1).d - (8 + outer) });
    } else if (s.kind === "head") {
      const mi = inv(B.head);
      out.set(s.id, { id: s.id, sdf: (q) => {
        const r = affPoint(mi, q);
        const d = vec.sub(r, HEAD_CENTER);
        return vec.len(d) - headRadius(vec.norm(d));
      } });
    } else if (s.kind === "torso") {
      const mats = [B.hips, B.spine, B.chest].map((b) => ({ b, mi: inv(b) }));
      const g = m.field.grid("torso");
      const rowOuter = g.rows.map((u) => {
        let mx = 0;
        for (let c = 0; c < g.cols; c++) mx = Math.max(mx, m.field.top("torso", u, c / g.cols));
        return { y: torsoRing(u).y, mx };
      });
      const outerAt = (y: number) => {
        let mx = 0;
        for (const r of rowOuter) if (Math.abs(r.y - y) < 10) mx = Math.max(mx, r.mx);
        return mx;
      };
      out.set(s.id, { id: s.id, sdf: (q) => {
        let best = Infinity;
        for (const { b, mi } of mats) {
          const r = affPoint(mi, q);
          const y = r[1];
          const band = b === B.hips ? [56, 108] : b === B.spine ? [100, 148] : [132, 184];
          if (y < band[0]! || y > band[1]!) continue;
          const ring = torsoRing(torsoUAtY(Math.max(62.5, Math.min(180.5, y))));
          const o = outerAt(y);
          const a = ring.a + o, bb = ring.b + o;
          if (a < 1 || bb < 1) continue;
          const rho = Math.hypot(r[0] / a, (r[2] - ring.zc) / bb);
          best = Math.min(best, (rho - 1) * Math.min(a, bb));
        }
        return best;
      } });
    }
  }
  return out;
}

function radiusOf(s: SegDef, end: 0 | 1): number {
  // radius of the end ring on the axis
  const u = end === 0 ? s.rows[3]! : s.rows[s.rows.length - 4]!;
  return vec.dist(s.point(u, 0), s.axisPoint(u));
}

/** Sample points along the limb axis (posed) and their radii. */
function probes(s: SegDef, sk: Skinning, outer: number, from = 0): { q: V3; r: number }[] {
  const bone = BONE_OF[s.id];
  const out: { q: V3; r: number }[] = [];
  if (s.kind === "foot") {
    const x = s.side * BODY.hip.jointX;
    for (const z of [-6, 4, 14, 22]) out.push({ q: affPoint(sk.skin[bone]!, [x, 6, z]), r: 8 + outer });
    return out;
  }
  const L = s.kind === "hand" ? 18 : s.length;
  for (let i = 0; i <= 6; i++) {
    const t = from + ((1 - from) * i) / 6;
    const a = L * t;
    const p = vec.madd(s.joint!, s.dir!, a);
    const u = uAtAxial(s, a);
    out.push({ q: affPoint(sk.skin[bone]!, p), r: vec.dist(s.point(u, 0), s.axisPoint(u)) * (s.kind === "hand" ? 0.8 : 1) + outer });
  }
  return out;
}

function uAtAxial(s: SegDef, a: number): number {
  let lo = 0, hi = 1;
  for (let i = 0; i < 30; i++) {
    const m = (lo + hi) / 2;
    if (s.axial(m) < a) lo = m;
    else hi = m;
  }
  return (lo + hi) / 2;
}

/** M4 pairs (non-adjacent segments). */
const M4_PAIRS: readonly [SegId, SegId, number][] = [
  ["hand_S", "torso", 0],
  ["hand_D", "torso", 0],
  ["foreArm_S", "torso", 0],
  ["foreArm_D", "torso", 0],
  ["upperArm_S", "torso", 1],
  ["upperArm_D", "torso", 1],
  ["hand_S", "head", 0],
  ["hand_D", "head", 0],
  ["foreArm_S", "head", 0],
  ["foreArm_D", "head", 0],
  ["hand_S", "thigh_S", 0],
  ["hand_D", "thigh_D", 0],
  ["foreArm_S", "foreArm_D", 0],
  ["hand_S", "hand_D", 0],
  ["hand_S", "foreArm_D", 0],
  ["hand_D", "foreArm_S", 0],
  ["thigh_S", "thigh_D", 0.3],
  ["shin_S", "shin_D", 0],
  ["shin_S", "thigh_D", 0],
  ["shin_D", "thigh_S", 0],
  ["foot_S", "foot_D", 0],
];

// ---------------------------------------------------------------- single outfit x single pose

export interface MeasureCtx {
  readonly combo: string;
  readonly pose: string;
  readonly fail: (f: FitFailure) => void;
  readonly worst: Record<string, number>;
}

function note(ctx: MeasureCtx, key: string, v: number, min = false): void {
  const w = ctx.worst[key];
  if (w === undefined || (min ? v < w : v > w)) ctx.worst[key] = v;
}

export function measure(m: CharacterMesh, pose: Pose, ctx: MeasureCtx, part: Partial<Record<Slot, PartDef>> = {}): void {
  const sk = forwardKinematics(pose);
  // M1
  for (const s of m.samples) {
    const sg = SEGMENTS[s.seg]!;
    const { p, n } = surface(sg, s.u, s.v);
    const w = sg.weight(s.u, s.v, p);
    const xk = skinPoint(sk, w, vec.madd(p, n, s.d));
    const xb = skinPoint(sk, w, vec.madd(p, n, s.below));
    const nn = vec.norm(skinVector(sk, w, n));
    const d = vec.dot(vec.sub(xk, xb), nn);
    note(ctx, "M1", d, true);
    if (d < THRESH.M1) ctx.fail({ combo: ctx.combo, pose: ctx.pose, measure: "M1", value: d, where: `${s.tag} ${sg.id} (${s.u.toFixed(2)}, ${s.v.toFixed(2)})` });
  }
  // M4 compression between segments
  const vols = volumes(m, sk);
  const legVols = vols;
  for (const [a, b, from] of M4_PAIRS) {
    const sa = seg(a);
    const va = vols.get(b)!;
    const legPair = isLeg(a) && isLeg(b);
    const vb = legPair ? legVols.get(b)! : va;
    for (const pr of probes(sa, sk, legPair ? maxOuter(m, a, inward(a)) : maxOuter(m, a), from)) {
      const pen = pr.r - vb.sdf(pr.q);
      note(ctx, "M4", pen);
      if (pen > THRESH.M4) ctx.fail({ combo: ctx.combo, pose: ctx.pose, measure: "M4", value: pen, where: `${a} x ${b}` });
    }
  }
  // M4 skirt (merged shell) x legs
  for (const pc of m.pieces) {
    if (pc.kind !== "free" || !(pc.slot === "top" || pc.slot === "bottom")) continue;
    for (let i = pc.start; i < pc.end; i++) {
      const p: V3 = [m.positions[i * 3]!, m.positions[i * 3 + 1]!, m.positions[i * 3 + 2]!];
      if (p[1] > BODY.y.hip) continue;
      const w = weightOf(m, i);
      const q = skinPoint(sk, w, p);
      for (const leg of ["thigh_S", "thigh_D", "shin_S", "shin_D"] as const) {
        const pen = -vols.get(leg)!.sdf(q);
        note(ctx, "M4", pen);
        if (pen > THRESH.M4) ctx.fail({ combo: ctx.combo, pose: ctx.pose, measure: "M4", value: pen, where: `${pc.tag} x ${leg}` });
      }
    }
  }
  // M5 rigid accessory x another segment
  for (const pc of m.pieces) {
    if (pc.kind !== "rigid" || pc.bone === undefined) continue;
    const exclude = pc.bone === B.head ? ["head", "neck"] : pc.bone === B.hips ? ["torso", "thigh_S", "thigh_D"] : pc.bone === B.foreArm_S ? ["foreArm_S", "hand_S", "upperArm_S"] : pc.bone === B.foreArm_D ? ["foreArm_D", "hand_D", "upperArm_D"] : [];
    const targets = [...vols.values()].filter((v) => !exclude.includes(v.id));
    const step = Math.max(1, Math.floor((pc.end - pc.start) / 160));
    for (let i = pc.start; i < pc.end; i += step) {
      const q = affPoint(sk.skin[pc.bone]!, [m.positions[i * 3]!, m.positions[i * 3 + 1]!, m.positions[i * 3 + 2]!]);
      for (const v of targets) {
        const pen = -v.sdf(q);
        note(ctx, "M5", pen);
        if (pen > THRESH.M5) ctx.fail({ combo: ctx.combo, pose: ctx.pose, measure: "M5", value: pen, where: `${pc.tag} x ${v.id}` });
      }
    }
  }
  void part;
}

function weightOf(m: CharacterMesh, i: number): Weight2 {
  return { b0: m.boneIndices[i * 2]!, w0: m.boneWeights[i * 2]!, b1: m.boneIndices[i * 2 + 1]!, w1: m.boneWeights[i * 2 + 1]! };
}

/** Pose-independent checks measured at rest: M2, M6, M8, M10 and rigid-rigid. */
export function measureStatic(m: CharacterMesh, ctx: MeasureCtx): void {
  for (const c of m.contacts) {
    const d = vec.dist(c.p, c.surface);
    note(ctx, "M2", d);
    if (d > THRESH.M2) ctx.fail({ combo: ctx.combo, pose: "rest", measure: "M2", value: d, where: c.tag });
  }
  // M6: on hat shell samples, inner surface = compressed hair
  const hat = m.pieces.find((p) => p.slot === "hat" && p.kind === "rigid");
  if (hat) {
    for (const s of m.samples) {
      if (!s.tag.startsWith("cpart.hat.")) continue;
      const hasHair = m.resolution.parts.hair !== undefined;
      const expect = hasHair ? HAIR_CLIP.c : 0;
      if (s.below <= 0.01 && !hasHair) continue;
      const dev = Math.abs(s.below - expect);
      if (s.below > 0) {
        note(ctx, "M6", dev);
        if (dev > THRESH.M6 && s.d > s.below) ctx.fail({ combo: ctx.combo, pose: "rest", measure: "M6", value: dev, where: s.tag });
      }
    }
  }
  // M8 budget and influence count
  note(ctx, "M8.tris", m.tris);
  if (m.tris > THRESH.tris) ctx.fail({ combo: ctx.combo, pose: "rest", measure: "M8", value: m.tris, where: "tris" });
  for (let i = 0; i < m.verts; i++) {
    const s = m.boneWeights[i * 2]! + m.boneWeights[i * 2 + 1]!;
    if (Math.abs(s - 1) > 1e-4) {
      ctx.fail({ combo: ctx.combo, pose: "rest", measure: "M8", value: s, where: `ağırlık toplamı ${i}` });
      break;
    }
  }
  // M10: "ister" left unresolved because of a hidden part
  const parts = m.resolution.parts;
  for (const [slot, p] of Object.entries(parts) as [Slot, PartDef][]) {
    if (!p.needs) continue;
    for (const [s2, q] of Object.entries(parts) as [Slot, PartDef][]) {
      if (s2 === slot) continue;
      const act = conflictAction(slot, s2);
      const handled = act === "Y" || act === "R" || act === "V" || act === "I" || act === "K" || act === "Y/K" || act === "K/I";
      if ((q.covers & p.needs) !== 0 && SLOT_INFO[s2].layer > SLOT_INFO[slot].layer && !handled) ctx.fail({ combo: ctx.combo, pose: "rest", measure: "M10", value: q.covers & p.needs, where: `${p.id} x ${q.id}` });
    }
  }
  // rigid-rigid (same bone): hat x glasses vertex range
  const rig = m.pieces.filter((p) => p.kind === "rigid" && p.bone === B.head);
  for (let a = 0; a < rig.length; a++) {
    for (let b = a + 1; b < rig.length; b++) {
      const d = minVertexDist(m, rig[a]!, rig[b]!);
      note(ctx, "M5.static", -d);
      if (d < 0.3) ctx.fail({ combo: ctx.combo, pose: "rest", measure: "M5", value: -d, where: `${rig[a]!.tag} x ${rig[b]!.tag}` });
    }
  }
}

function minVertexDist(m: CharacterMesh, a: { start: number; end: number }, b: { start: number; end: number }): number {
  let best = Infinity;
  const P = m.positions;
  for (let i = a.start; i < a.end; i++) {
    for (let j = b.start; j < b.end; j++) {
      const dx = P[i * 3]! - P[j * 3]!, dy = P[i * 3 + 1]! - P[j * 3 + 1]!, dz = P[i * 3 + 2]! - P[j * 3 + 2]!;
      const d = dx * dx + dy * dy + dz * dz;
      if (d < best) best = d;
    }
  }
  return Math.sqrt(best);
}

// ---------------------------------------------------------------- kombinasyonlar

export interface SlotValues {
  readonly slot: Slot;
  readonly values: readonly (PartDef | null)[];
}

/** Pairwise combination coverage (IPOG-like greedy; deterministic). */
export function pairwise(slots: readonly SlotValues[]): Partial<Record<Slot, PartDef>>[] {
  const key = (i: number, a: number, j: number, b: number) => `${i}:${a}|${j}:${b}`;
  const uncovered = new Set<string>();
  for (let i = 0; i < slots.length; i++)
    for (let j = i + 1; j < slots.length; j++)
      for (let a = 0; a < slots[i]!.values.length; a++) for (let b = 0; b < slots[j]!.values.length; b++) uncovered.add(key(i, a, j, b));
  const out: number[][] = [];
  while (uncovered.size) {
    const first = uncovered.values().next().value as string;
    const [l, r] = first.split("|");
    const [i0, a0] = l!.split(":").map(Number) as [number, number];
    const [j0, b0] = r!.split(":").map(Number) as [number, number];
    const row: number[] = slots.map(() => -1);
    row[i0] = a0;
    row[j0] = b0;
    for (let s = 0; s < slots.length; s++) {
      if (row[s]! >= 0) continue;
      let best = 0, bestGain = -1;
      for (let v = 0; v < slots[s]!.values.length; v++) {
        let gain = 0;
        for (let t = 0; t < slots.length; t++) {
          if (row[t]! < 0 || t === s) continue;
          const k2 = s < t ? key(s, v, t, row[t]!) : key(t, row[t]!, s, v);
          if (uncovered.has(k2)) gain++;
        }
        if (gain > bestGain) {
          bestGain = gain;
          best = v;
        }
      }
      row[s] = best;
    }
    for (let i = 0; i < slots.length; i++) for (let j = i + 1; j < slots.length; j++) uncovered.delete(key(i, row[i]!, j, row[j]!));
    out.push(row);
  }
  return out.map((row) => {
    const rec: Partial<Record<Slot, PartDef>> = {};
    row.forEach((v, s) => {
      const p = slots[s]!.values[v];
      if (p) rec[slots[s]!.slot] = p;
    });
    return rec;
  });
}

export function slotValues(parts: readonly PartDef[], slots: readonly Slot[]): SlotValues[] {
  return slots.map((slot) => {
    const vals: (PartDef | null)[] = parts.filter((p) => p.slot === slot);
    if (!SLOT_INFO[slot].required) vals.push(null);
    return { slot, values: vals };
  });
}

/** Secondary bone extreme: rotate the bone by `deg` around the x axis (M7). */
export function withSecondary(pose: Pose, deg: number): Pose {
  const p: Pose = { rot: new Float64Array(pose.rot), rootPos: [...pose.rootPos] as V3, rootScale: [...pose.rootScale] as V3 };
  for (const b of [B.hair_a, B.hair_b, B.hem, B.dangle]) {
    const q = quatEuler([0, deg, 0]);
    const cur = poseRot(p, b);
    setPoseRot(p, b, [cur[0] + q[0], cur[1] + q[1], cur[2] + q[2], q[3]]);
  }
  return p;
}

export interface FitRunOptions {
  readonly poses?: readonly FitPose[];
  readonly secondary?: boolean;
  readonly detail?: 0 | 1;
}

export interface FitRunResult {
  readonly combos: number;
  readonly failures: FitFailure[];
  readonly worst: Record<string, number>;
  readonly maxTris: number;
}

/** Combination set x poses; each combination is compiled once. */
export function runFit(combos: readonly Partial<Record<Slot, PartDef>>[], opts: FitRunOptions = {}): FitRunResult {
  const poses = opts.poses ?? FIT_POSES;
  const failures: FitFailure[] = [];
  const worst: Record<string, number> = {};
  let maxTris = 0;
  combos.forEach((parts, ci) => {
    const name = Object.values(parts)
      .filter((p): p is PartDef => !!p)
      .map((p) => p.id.split(".").slice(1).join("."))
      .join("+");
    const input: OutfitInput = { parts, detail: opts.detail ?? 0 };
    const m = compileOutfit(input);
    maxTris = Math.max(maxTris, m.tris);
    const ctx: MeasureCtx = { combo: `#${ci} ${name}`, pose: "", fail: (f) => failures.push(f), worst };
    measureStatic(m, ctx);
    for (const fp of poses) {
      const pose = poseFromKey(fp);
      measure(m, pose, { ...ctx, pose: fp.id });
      if (opts.secondary) for (const d of [15, -15]) measure(m, withSecondary(pose, d), { ...ctx, pose: `${fp.id} M7 ${d}` });
    }
  });
  return { combos: combos.length, failures, worst, maxTris };
}
