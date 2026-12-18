import { BODY } from "./body-table";
import { affCompose, affIdentity, affMul, affPoint, affVector, QID, type Aff, type Quat, type RV3, type V3 } from "./math";

/**
 * Shared skeleton (docs/12 §3.1, `rigVersion: 1`): 24 bones. Head positions are derived from the
 * measurement table; rest orientations are aligned with the world axes (bone local rotation = identity).
 */

export const BONES = [
  "root",
  "hips",
  "spine",
  "chest",
  "neck",
  "head",
  "clav_S",
  "upperArm_S",
  "foreArm_S",
  "hand_S",
  "clav_D",
  "upperArm_D",
  "foreArm_D",
  "hand_D",
  "thigh_S",
  "shin_S",
  "foot_S",
  "thigh_D",
  "shin_D",
  "foot_D",
  "hair_a",
  "hair_b",
  "hem",
  "dangle",
] as const;
export type BoneName = (typeof BONES)[number];
export const BONE_COUNT = BONES.length;

export const B: Readonly<Record<BoneName, number>> = Object.fromEntries(BONES.map((n, i) => [n, i])) as Record<BoneName, number>;

const PARENT_NAME: Readonly<Record<BoneName, BoneName | null>> = {
  root: null,
  hips: "root",
  spine: "hips",
  chest: "spine",
  neck: "chest",
  head: "neck",
  clav_S: "chest",
  upperArm_S: "clav_S",
  foreArm_S: "upperArm_S",
  hand_S: "foreArm_S",
  clav_D: "chest",
  upperArm_D: "clav_D",
  foreArm_D: "upperArm_D",
  hand_D: "foreArm_D",
  thigh_S: "hips",
  shin_S: "thigh_S",
  foot_S: "shin_S",
  thigh_D: "hips",
  shin_D: "thigh_D",
  foot_D: "shin_D",
  hair_a: "head",
  hair_b: "hair_a",
  hem: "hips",
  dangle: "chest",
};

export const PARENT: readonly number[] = BONES.map((n) => {
  const p = PARENT_NAME[n];
  return p === null ? -1 : B[p];
});

/** Springy secondary bones (not keyed; docs/36 §3.6). */
export const SECONDARY: readonly BoneName[] = ["hair_a", "hair_b", "hem", "dangle"];

const ARM_C = Math.cos((BODY.restArmDeg * Math.PI) / 180);
const ARM_S = Math.sin((BODY.restArmDeg * Math.PI) / 180);

/** Left arm (S) A-pose direction; the right arm is the x mirror. */
export const ARM_DIR_S: RV3 = [ARM_C, -ARM_S, 0];

function armJoints(side: 1 | -1): { shoulder: V3; elbow: V3; wrist: V3 } {
  const sx = side * BODY.shoulder.jointX;
  const shoulder: V3 = [sx, BODY.y.shoulder, 0];
  const d: V3 = [side * ARM_C, -ARM_S, 0];
  const elbow: V3 = [shoulder[0] + d[0] * BODY.arm.upperLen, shoulder[1] + d[1] * BODY.arm.upperLen, 0];
  const wrist: V3 = [elbow[0] + d[0] * BODY.arm.foreLen, elbow[1] + d[1] * BODY.arm.foreLen, 0];
  return { shoulder, elbow, wrist };
}

export const JOINTS = {
  arm_S: armJoints(1),
  arm_D: armJoints(-1),
};

/** Bone head positions (ab, rest). */
export const BONE_HEAD: readonly RV3[] = (() => {
  const h: Record<BoneName, RV3> = {
    root: [0, 0, 0],
    hips: [0, BODY.y.hip, 0],
    spine: [0, BODY.y.waist, 0],
    chest: [0, BODY.y.chest, 0],
    neck: [0, BODY.y.neckBase, 0],
    head: [0, BODY.y.headBase, 0],
    clav_S: [BODY.neck.r, BODY.y.shoulder + 2, 0],
    upperArm_S: JOINTS.arm_S.shoulder,
    foreArm_S: JOINTS.arm_S.elbow,
    hand_S: JOINTS.arm_S.wrist,
    clav_D: [-BODY.neck.r, BODY.y.shoulder + 2, 0],
    upperArm_D: JOINTS.arm_D.shoulder,
    foreArm_D: JOINTS.arm_D.elbow,
    hand_D: JOINTS.arm_D.wrist,
    thigh_S: [BODY.hip.jointX, BODY.y.hip, 0],
    shin_S: [BODY.hip.jointX, BODY.y.knee, 0],
    foot_S: [BODY.hip.jointX, BODY.y.ankle, 0],
    thigh_D: [-BODY.hip.jointX, BODY.y.hip, 0],
    shin_D: [-BODY.hip.jointX, BODY.y.knee, 0],
    foot_D: [-BODY.hip.jointX, BODY.y.ankle, 0],
    hair_a: [0, 262, -40],
    hair_b: [0, 222, -46],
    hem: [0, BODY.y.hip, 0],
    dangle: [0, BODY.y.chest, 28],
  };
  return BONES.map((n) => h[n]);
})();

/** Rest translation relative to the parent (ab). */
export const BONE_OFFSET: readonly RV3[] = BONES.map((_, i) => {
  const p = PARENT[i]!;
  const h = BONE_HEAD[i]!;
  if (p < 0) return h;
  const q = BONE_HEAD[p]!;
  return [h[0] - q[0], h[1] - q[1], h[2] - q[2]] as const;
});

/** Pose: local rotations (delta from rest) + root translation/yaw/scale. Render-side state. */
export interface Pose {
  /** BONE_COUNT x 4 (x, y, z, w). */
  readonly rot: Float64Array;
  /** Root position (ab). */
  readonly rootPos: V3;
  /** Root scale (squash-stretch; 1 = unchanged). */
  readonly rootScale: V3;
}

export function restPose(): Pose {
  const rot = new Float64Array(BONE_COUNT * 4);
  for (let i = 0; i < BONE_COUNT; i++) rot[i * 4 + 3] = 1;
  return { rot, rootPos: [0, 0, 0], rootScale: [1, 1, 1] };
}

export function poseRot(p: Pose, i: number): Quat {
  return [p.rot[i * 4]!, p.rot[i * 4 + 1]!, p.rot[i * 4 + 2]!, p.rot[i * 4 + 3]!];
}

export function setPoseRot(p: Pose, i: number, q: Readonly<Quat>): void {
  p.rot[i * 4] = q[0];
  p.rot[i * 4 + 1] = q[1];
  p.rot[i * 4 + 2] = q[2];
  p.rot[i * 4 + 3] = q[3];
}

/** Forward kinematics: global transform and skin matrix per bone (global * inverse bind). */
export interface Skinning {
  readonly global: Aff[];
  readonly skin: Aff[];
}

export function forwardKinematics(pose: Pose): Skinning {
  const global: Aff[] = [];
  const skin: Aff[] = [];
  for (let i = 0; i < BONE_COUNT; i++) {
    const p = PARENT[i]!;
    const q = poseRot(pose, i);
    const local = p < 0 ? affCompose(q, pose.rootPos, pose.rootScale) : affCompose(q, BONE_OFFSET[i]!);
    const g = p < 0 ? local : affMul(global[p]!, local);
    global.push(g);
    const h = BONE_HEAD[i]!;
    const inv = affIdentity();
    inv[3] = -h[0];
    inv[7] = -h[1];
    inv[11] = -h[2];
    skin.push(affMul(g, inv));
  }
  return { global, skin };
}

export const REST_SKINNING: Skinning = forwardKinematics(restPose());

/** At most 2 bone influences per vertex (docs/12, docs/13 §3.8). */
export interface Weight2 {
  readonly b0: number;
  readonly w0: number;
  readonly b1: number;
  readonly w1: number;
}

export const rigid = (bone: number): Weight2 => ({ b0: bone, w0: 1, b1: bone, w1: 0 });

/** Blend between two bones; t = share of the second bone. If the share is 0 or 1, a single influence remains. */
export function blend(a: number, b: number, t: number): Weight2 {
  if (t <= 1e-6 || a === b) return rigid(a);
  if (t >= 1 - 1e-6) return rigid(b);
  return { b0: a, w0: 1 - t, b1: b, w1: t };
}

/** Linear blend skinning (LBS): point. */
export function skinPoint(sk: Skinning, w: Weight2, p: RV3): V3 {
  const a = affPoint(sk.skin[w.b0]!, p);
  if (w.w1 === 0) return a;
  const b = affPoint(sk.skin[w.b1]!, p);
  return [a[0] * w.w0 + b[0] * w.w1, a[1] * w.w0 + b[1] * w.w1, a[2] * w.w0 + b[2] * w.w1];
}

/** LBS direction (normal) transform; not normalized. */
export function skinVector(sk: Skinning, w: Weight2, v: RV3): V3 {
  const a = affVector(sk.skin[w.b0]!, v);
  if (w.w1 === 0) return a;
  const b = affVector(sk.skin[w.b1]!, v);
  return [a[0] * w.w0 + b[0] * w.w1, a[1] * w.w0 + b[1] * w.w1, a[2] * w.w0 + b[2] * w.w1];
}

export { QID };
