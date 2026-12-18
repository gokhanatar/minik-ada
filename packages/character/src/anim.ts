import { clamp, quatEuler, quatSlerp, type Quat, type RV3, type V3 } from "./math";
import { B, BONE_COUNT, BONES, poseRot, restPose, setPoseRot, type BoneName, type Pose } from "./skeleton";

/**
 * Procedural animation (docs/36): pose-key data format (joint angles + named easing),
 * runtime sampler, phase-based walk/run generator, idle breathing, squash-stretch
 * and a layered blender. Animation is not game state: it lives on the render side and is never saved.
 */

export type Ease = "linear" | "in" | "out" | "inOut" | "backOut" | "backIn" | "bounce" | "spring" | "step";

export function ease(kind: Ease, t: number): number {
  const x = clamp(t, 0, 1);
  switch (kind) {
    case "linear":
      return x;
    case "in":
      return x * x * x;
    case "out":
      return 1 - Math.pow(1 - x, 3);
    case "inOut":
      return x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2;
    case "backOut": {
      const c1 = 1.1, c3 = c1 + 1;
      return 1 + c3 * Math.pow(x - 1, 3) + c1 * Math.pow(x - 1, 2);
    }
    case "backIn": {
      const c1 = 1.1, c3 = c1 + 1;
      return c3 * x * x * x - c1 * x * x;
    }
    case "bounce": {
      const n = 7.5625, d = 2.75;
      let y = x;
      if (y < 1 / d) return n * y * y;
      if (y < 2 / d) return n * (y -= 1.5 / d) * y + 0.75;
      if (y < 2.5 / d) return n * (y -= 2.25 / d) * y + 0.9375;
      return n * (y -= 2.625 / d) * y + 0.984375;
    }
    case "spring":
      return x >= 1 ? 1 : 1 - Math.exp(-6 * x) * Math.cos(4 * Math.PI * x);
    case "step":
      return x < 1 ? 0 : 1;
  }
}

/** [twist (Y), forward tilt (X), side tilt (Z)] in degrees; delta from the rest pose. */
export type BoneEuler = readonly [number, number, number];

export interface PoseKey {
  readonly t: number;
  readonly ease?: Ease;
  readonly bones?: Partial<Record<BoneName, BoneEuler>>;
  /** Root: position in ab, yaw in degrees, scale in percent. */
  readonly root?: { readonly pos?: RV3; readonly yaw?: number; readonly scale?: RV3 };
  readonly face?: string;
}

export type Loop = "once" | "cycle" | "pingpong" | "hold";
export type AnimLayer = "base" | "upper" | "additive" | "face";
export type Mask = "full" | "upper" | "arms" | "arm_S" | "arm_D" | "head" | "legs";

export interface Clip {
  readonly id: string;
  readonly rigVersion: number;
  readonly kind: "clip" | "pose";
  readonly loop: Loop;
  readonly durationMs: number;
  readonly layer: AnimLayer;
  readonly mask: Mask;
  readonly keys: readonly PoseKey[];
  /** Fit-test pose corresponding to the most extreme key (docs/13 §6.3). */
  readonly fitPose?: string;
}

const MASK_BONES: Readonly<Record<Mask, readonly BoneName[] | null>> = {
  full: null,
  upper: ["spine", "chest", "neck", "head", "clav_S", "upperArm_S", "foreArm_S", "hand_S", "clav_D", "upperArm_D", "foreArm_D", "hand_D"],
  arms: ["clav_S", "upperArm_S", "foreArm_S", "hand_S", "clav_D", "upperArm_D", "foreArm_D", "hand_D"],
  arm_S: ["clav_S", "upperArm_S", "foreArm_S", "hand_S"],
  arm_D: ["clav_D", "upperArm_D", "foreArm_D", "hand_D"],
  head: ["neck", "head"],
  legs: ["thigh_S", "shin_S", "foot_S", "thigh_D", "shin_D", "foot_D"],
};

export function maskWeight(mask: Mask, bone: number): number {
  const list = MASK_BONES[mask];
  if (!list) return 1;
  const name = BONES[bone]!;
  if (list.includes(name)) return 1;
  // upper-body overlay is soft along the spine (docs/36 §3.2)
  if (mask === "upper" && name === "spine") return 0.5;
  return 0;
}

interface Track {
  readonly t: number[];
  readonly q: Quat[];
  readonly ease: Ease[];
}

/** Clip converted to quaternion tracks at load time (an unspecified bone keeps its previous value). */
export interface CompiledClip {
  readonly clip: Clip;
  readonly tracks: (Track | null)[];
  readonly rootPos: { t: number[]; v: V3[]; ease: Ease[] };
  readonly rootScale: { t: number[]; v: V3[]; ease: Ease[] };
  readonly rootYaw: { t: number[]; v: number[]; ease: Ease[] };
}

export function compileClip(clip: Clip): CompiledClip {
  const tracks: (Track | null)[] = [];
  for (let b = 0; b < BONE_COUNT; b++) {
    const name = BONES[b]!;
    if (!clip.keys.some((k) => k.bones?.[name])) {
      tracks.push(null);
      continue;
    }
    const tr: Track = { t: [], q: [], ease: [] };
    let cur: BoneEuler = [0, 0, 0];
    for (const k of clip.keys) {
      const e = k.bones?.[name];
      if (e) cur = e;
      tr.t.push(k.t);
      tr.q.push(quatEuler(cur));
      tr.ease.push(k.ease ?? "inOut");
    }
    tracks.push(tr);
  }
  const rp = { t: [] as number[], v: [] as V3[], ease: [] as Ease[] };
  const rs = { t: [] as number[], v: [] as V3[], ease: [] as Ease[] };
  const ry = { t: [] as number[], v: [] as number[], ease: [] as Ease[] };
  let pos: V3 = [0, 0, 0], scl: V3 = [100, 100, 100], yaw = 0;
  for (const k of clip.keys) {
    if (k.root?.pos) pos = [k.root.pos[0], k.root.pos[1], k.root.pos[2]];
    if (k.root?.scale) scl = [k.root.scale[0], k.root.scale[1], k.root.scale[2]];
    if (k.root?.yaw !== undefined) yaw = k.root.yaw;
    rp.t.push(k.t);
    rp.v.push(pos);
    rp.ease.push(k.ease ?? "inOut");
    rs.t.push(k.t);
    rs.v.push(scl);
    rs.ease.push(k.ease ?? "inOut");
    ry.t.push(k.t);
    ry.v.push(yaw);
    ry.ease.push(k.ease ?? "inOut");
  }
  return { clip, tracks, rootPos: rp, rootScale: rs, rootYaw: ry };
}

function localTime(clip: Clip, tMs: number): number {
  const d = Math.max(1, clip.durationMs);
  switch (clip.loop) {
    case "cycle":
      return ((tMs % d) + d) % d;
    case "pingpong": {
      const m = ((tMs % (2 * d)) + 2 * d) % (2 * d);
      return m <= d ? m : 2 * d - m;
    }
    default:
      return clamp(tMs, 0, d);
  }
}

function seek(ts: readonly number[], t: number): [number, number, number] {
  if (ts.length === 1 || t <= ts[0]!) return [0, 0, 0];
  for (let i = 0; i < ts.length - 1; i++) {
    if (t <= ts[i + 1]!) return [i, i + 1, (t - ts[i]!) / Math.max(1e-9, ts[i + 1]! - ts[i]!)];
  }
  const n = ts.length - 1;
  return [n, n, 0];
}

/** Samples the clip at the given time; overwrites the `out` pose. */
export function sampleClip(cc: CompiledClip, tMs: number, out: Pose = restPose()): Pose {
  const t = localTime(cc.clip, tMs);
  for (let b = 0; b < BONE_COUNT; b++) {
    const tr = cc.tracks[b];
    if (!tr) continue;
    const [i, j, f] = seek(tr.t, t);
    setPoseRot(out, b, i === j ? tr.q[i]! : quatSlerp(tr.q[i]!, tr.q[j]!, ease(tr.ease[j]!, f)));
  }
  const [i, j, f] = seek(cc.rootPos.t, t);
  const e = ease(cc.rootPos.ease[j]!, f);
  const lerp3 = (a: V3, b2: V3, k: number): V3 => [a[0] + (b2[0] - a[0]) * k, a[1] + (b2[1] - a[1]) * k, a[2] + (b2[2] - a[2]) * k];
  const p = lerp3(cc.rootPos.v[i]!, cc.rootPos.v[j]!, e);
  out.rootPos[0] = p[0];
  out.rootPos[1] = p[1];
  out.rootPos[2] = p[2];
  const s = lerp3(cc.rootScale.v[i]!, cc.rootScale.v[j]!, e);
  out.rootScale[0] = s[0] / 100;
  out.rootScale[1] = s[1] / 100;
  out.rootScale[2] = s[2] / 100;
  const yaw = cc.rootYaw.v[i]! + (cc.rootYaw.v[j]! - cc.rootYaw.v[i]!) * e;
  if (yaw !== 0) setPoseRot(out, B.root, quatEuler([yaw, 0, 0]));
  return out;
}

/** Single-key pose (fit-test poses use this form). */
export function poseFromKey(k: { readonly bones?: PoseKey["bones"] | undefined; readonly root?: PoseKey["root"] | undefined }): Pose {
  const p = restPose();
  for (const [name, e] of Object.entries(k.bones ?? {}) as [BoneName, BoneEuler][]) setPoseRot(p, B[name], quatEuler(e));
  if (k.root?.pos) {
    p.rootPos[0] = k.root.pos[0];
    p.rootPos[1] = k.root.pos[1];
    p.rootPos[2] = k.root.pos[2];
  }
  if (k.root?.scale) {
    p.rootScale[0] = k.root.scale[0] / 100;
    p.rootScale[1] = k.root.scale[1] / 100;
    p.rootScale[2] = k.root.scale[2] / 100;
  }
  if (k.root?.yaw) setPoseRot(p, B.root, quatEuler([k.root.yaw, 0, 0]));
  return p;
}

/** Volume-preserving squash-stretch: if scaleY = s then X = Z = 1/sqrt(s); clamped to 0.75..1.25. */
export function squash(s: number): V3 {
  const y = clamp(s, 0.75, 1.25);
  const xz = 1 / Math.sqrt(y);
  return [xz, y, xz];
}

/** a <- blend(a, b, w) (mask-weighted). */
export function blendPose(a: Pose, b: Pose, w: number, mask: Mask = "full"): Pose {
  for (let i = 0; i < BONE_COUNT; i++) {
    const k = w * maskWeight(mask, i);
    if (k <= 0) continue;
    setPoseRot(a, i, quatSlerp(poseRot(a, i), poseRot(b, i), k));
  }
  if (mask === "full") {
    for (let i = 0; i < 3; i++) {
      a.rootPos[i] = a.rootPos[i]! + (b.rootPos[i]! - a.rootPos[i]!) * w;
      a.rootScale[i] = a.rootScale[i]! + (b.rootScale[i]! - a.rootScale[i]!) * w;
    }
  }
  return a;
}

// ---------------------------------------------------------------- walk / run generator

export interface LocoParams {
  readonly speed: number;
  readonly cycleDist: number;
  readonly thigh: number;
  readonly knee: number;
  readonly ankleComp: number;
  readonly arm: number;
  readonly elbow: number;
  readonly bob: number;
  readonly lean: number;
  readonly hipSway: number;
  readonly twist: number;
  readonly headComp: number;
  readonly squash: number;
}

/** Table from docs/36 §3.3; speed/cycle distance in ab (24 units/s = 384 ab/s). */
export const WALK: LocoParams = { speed: 384, cycleDist: 192, thigh: 30, knee: 50, ankleComp: 0.5, arm: 25, elbow: 10, bob: 4, lean: 3, hipSway: 3, twist: 5, headComp: -0.6, squash: 0.02 };
export const RUN: LocoParams = { speed: 768, cycleDist: 288, thigh: 45, knee: 85, ankleComp: 0.4, arm: 40, elbow: 70, bob: 8, lean: 10, hipSway: 4, twist: 8, headComp: -0.6, squash: 0.05 };

/** Walk pose for phase (0..1) (left (S) leg p, right (D) leg p + pi). */
export function locomotion(phase: number, P: LocoParams, out: Pose = restPose()): Pose {
  const p = 2 * Math.PI * phase;
  const leg = (ph: number) => {
    const thigh = P.thigh * Math.sin(ph);
    const knee = P.knee * Math.pow(Math.max(0, Math.sin(ph - Math.PI / 2)), 1.5);
    const ankle = -thigh * P.ankleComp + 8 * Math.max(0, Math.sin(ph + Math.PI / 3));
    return { thigh, knee, ankle };
  };
  const L = leg(p), R = leg(p + Math.PI);
  // thigh forward = negative tilt
  setPoseRot(out, B.thigh_S, quatEuler([0, -L.thigh, 0]));
  setPoseRot(out, B.shin_S, quatEuler([0, L.knee, 0]));
  setPoseRot(out, B.foot_S, quatEuler([0, -L.ankle * 0.5, 0]));
  setPoseRot(out, B.thigh_D, quatEuler([0, -R.thigh, 0]));
  setPoseRot(out, B.shin_D, quatEuler([0, R.knee, 0]));
  setPoseRot(out, B.foot_D, quatEuler([0, -R.ankle * 0.5, 0]));
  const arm = P.arm * Math.sin(p);
  // arms opposite to the legs; a bit lower than the A-pose (25 degrees so they do not stick to the sides)
  setPoseRot(out, B.upperArm_S, quatEuler([0, arm, -8]));
  setPoseRot(out, B.upperArm_D, quatEuler([0, -arm, 8]));
  setPoseRot(out, B.foreArm_S, quatEuler([0, -P.elbow, 0]));
  setPoseRot(out, B.foreArm_D, quatEuler([0, -P.elbow, 0]));
  const twist = P.twist * Math.sin(p);
  setPoseRot(out, B.spine, quatEuler([twist, P.lean, 0]));
  setPoseRot(out, B.hips, quatEuler([0, 0, P.hipSway * Math.sin(p)]));
  setPoseRot(out, B.head, quatEuler([P.headComp * twist, 0, 0]));
  out.rootPos[1] = -P.bob * Math.abs(Math.sin(p)) + P.bob / 2;
  const s = squash(1 + P.squash * Math.cos(2 * p));
  out.rootScale[0] = s[0];
  out.rootScale[1] = s[1];
  out.rootScale[2] = s[2];
  return out;
}

/** Idle: breathing (chest) + slight weight shift; seeded, render side. */
export function idle(tMs: number, seed = 0, out: Pose = restPose()): Pose {
  const t = tMs / 1000;
  const breath = Math.sin((2 * Math.PI * t) / 3.2);
  setPoseRot(out, B.chest, quatEuler([0, -1.2 * breath, 0]));
  setPoseRot(out, B.upperArm_S, quatEuler([0, 1.5 * breath, -8]));
  setPoseRot(out, B.upperArm_D, quatEuler([0, 1.5 * breath, 8]));
  setPoseRot(out, B.foreArm_S, quatEuler([0, -8, 0]));
  setPoseRot(out, B.foreArm_D, quatEuler([0, -8, 0]));
  const sway = Math.sin((2 * Math.PI * t) / (5.3 + (seed % 7) * 0.2));
  setPoseRot(out, B.hips, quatEuler([0, 0, 1.8 * sway]));
  setPoseRot(out, B.spine, quatEuler([0, 0, -1.2 * sway]));
  const look = Math.sin((2 * Math.PI * t) / 6.7 + seed);
  setPoseRot(out, B.head, quatEuler([8 * look, 2 * breath, -2 * sway]));
  const s = squash(1 + 0.012 * breath);
  out.rootScale[0] = s[0];
  out.rootScale[1] = s[1];
  out.rootScale[2] = s[2];
  return out;
}
