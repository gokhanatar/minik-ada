import { RIG_VERSION } from "./body-table";
import type { BoneEuler, Clip, PoseKey } from "./anim";
import type { BoneName } from "./skeleton";

/**
 * 1.0 clip data (docs/36 §3.1 format) and the 20 key poses of the fit test (docs/13 §6.3).
 * Angles are [twist, forward tilt, side tilt] in degrees. For arms: negative tilt raises forward; on the left
 * arm positive, on the right arm negative side tilt raises upward. On the thigh negative tilt is forward; on the knee positive bends.
 */

type Bones = Partial<Record<BoneName, BoneEuler>>;

/** Right (D) mirror of a pose defined for the left (S) side: twist and side tilt flip sign. */
export function mirrorBones(b: Bones): Bones {
  const out: Bones = {};
  for (const [k, e] of Object.entries(b) as [BoneName, BoneEuler][]) {
    const m = k.endsWith("_S") ? (k.replace(/_S$/, "_D") as BoneName) : k.endsWith("_D") ? (k.replace(/_D$/, "_S") as BoneName) : k;
    out[m] = [-e[0], e[1], -e[2]];
  }
  return out;
}

export interface FitPose {
  readonly id: string;
  readonly bones: Bones;
  readonly root?: PoseKey["root"];
}

const walkL: Bones = {
  thigh_S: [0, -28, 0],
  shin_S: [0, 12, 0],
  foot_S: [0, 8, 0],
  thigh_D: [0, 24, 0],
  shin_D: [0, 38, 0],
  foot_D: [0, -10, 0],
  upperArm_S: [0, 22, -3],
  upperArm_D: [0, -22, 3],
  foreArm_S: [0, -10, 0],
  foreArm_D: [0, -18, 0],
  spine: [5, 3, 0],
  head: [-3, 0, 0],
};

export const FIT_POSES: readonly FitPose[] = [
  { id: "pose.fit.rest", bones: {} },
  { id: "pose.fit.walk_l", bones: walkL, root: { pos: [0, -2, 0] } },
  { id: "pose.fit.walk_r", bones: mirrorBones(walkL), root: { pos: [0, -2, 0] } },
  {
    id: "pose.fit.run",
    bones: {
      thigh_S: [0, -45, 0],
      shin_S: [0, 30, 0],
      thigh_D: [0, 35, 0],
      shin_D: [0, 85, 0],
      upperArm_S: [0, 38, -8],
      foreArm_S: [0, -70, 0],
      upperArm_D: [0, -38, 8],
      foreArm_D: [0, -70, 0],
      spine: [8, 10, 0],
      head: [-5, -6, 0],
    },
    root: { pos: [0, -4, 0] },
  },
  {
    id: "pose.fit.sit_chair",
    bones: {
      thigh_S: [0, -90, 4],
      shin_S: [0, 90, 0],
      thigh_D: [0, -90, -4],
      shin_D: [0, 90, 0],
      upperArm_S: [0, -30, -8],
      foreArm_S: [0, -38, 0],
      upperArm_D: [0, -30, 8],
      foreArm_D: [0, -38, 0],
    },
    root: { pos: [0, -34, 0] },
  },
  {
    id: "pose.fit.sit_ground",
    bones: {
      thigh_S: [0, -88, 14],
      shin_S: [0, 14, 0],
      thigh_D: [0, -88, -14],
      shin_D: [0, 14, 0],
      spine: [0, -6, 0],
      upperArm_S: [0, 28, -4],
      upperArm_D: [0, 28, 4],
      foreArm_S: [0, 0, 0],
      foreArm_D: [0, 0, 0],
    },
    root: { pos: [0, -62, 0] },
  },
  {
    id: "pose.fit.wave",
    bones: {
      upperArm_D: [0, -8, -55],
      foreArm_D: [0, -14, -72],
      hand_D: [0, 0, -12],
      upperArm_S: [0, 0, 0],
      head: [-8, 0, 6],
      spine: [0, 0, 3],
    },
  },
  { id: "pose.fit.cheer", bones: { upperArm_S: [0, -8, 92], upperArm_D: [0, -8, -92], foreArm_S: [0, -16, 0], foreArm_D: [0, -16, 0], head: [0, -10, 0] } },
  { id: "pose.fit.bend", bones: { spine: [0, 34, 0], chest: [0, 26, 0], head: [0, -18, 0], upperArm_S: [0, -40, -2], upperArm_D: [0, -40, 2] } },
  {
    id: "pose.fit.squat",
    bones: {
      thigh_S: [0, -94, 14],
      shin_S: [0, 96, 0],
      thigh_D: [0, -94, -14],
      shin_D: [0, 96, 0],
      foot_S: [0, -10, 0],
      foot_D: [0, -10, 0],
      spine: [0, 24, 0],
      upperArm_S: [0, -62, -10],
      upperArm_D: [0, -62, 10],
      head: [0, -16, 0],
    },
    root: { pos: [0, -38, 0] },
  },
  {
    id: "pose.fit.sleep_side",
    bones: {
      root: [0, 0, 88],
      thigh_S: [0, -42, 0],
      shin_S: [0, 48, 0],
      thigh_D: [0, -36, 0],
      shin_D: [0, 44, 0],
      upperArm_S: [0, -58, -4],
      upperArm_D: [0, -50, 6],
      foreArm_S: [0, -40, 0],
      foreArm_D: [0, -50, 0],
      head: [0, 8, 10],
    },
    root: { pos: [0, 40, 0] },
  },
  {
    id: "pose.fit.read",
    bones: {
      spine: [0, 6, 0],
      chest: [0, 8, 0],
      neck: [0, 10, 0],
      head: [0, 15, 0],
      upperArm_S: [20, -35, 0],
      foreArm_S: [0, -85, 0],
      upperArm_D: [-20, -35, 0],
      foreArm_D: [0, -85, 0],
    },
  },
  { id: "pose.fit.look_up", bones: { neck: [0, -8, 0], head: [0, -35, 0] } },
  { id: "pose.fit.look_side", bones: { neck: [12, 0, 0], head: [48, 0, 0] } },
  { id: "pose.fit.reach", bones: { upperArm_S: [0, -82, -30], upperArm_D: [0, -82, 30], foreArm_S: [0, -6, 0], foreArm_D: [0, -6, 0], spine: [0, 6, 0] } },
  {
    id: "pose.fit.arms_crossed",
    bones: {
      upperArm_S: [0, -36, -4],
      foreArm_S: [0, -70, -60],
      upperArm_D: [0, -46, 4],
      foreArm_D: [0, -76, 60],
    },
  },
  { id: "pose.fit.twist", bones: { spine: [24, 0, 0], chest: [16, 0, 0], upperArm_S: [0, 0, 30], upperArm_D: [0, 0, -30] } },
  {
    id: "pose.fit.jump",
    bones: {
      thigh_S: [0, -40, 6],
      shin_S: [0, 62, 0],
      thigh_D: [0, -40, -6],
      shin_D: [0, 62, 0],
      upperArm_S: [0, -10, 62],
      upperArm_D: [0, -10, -62],
      foreArm_S: [0, -20, 0],
      foreArm_D: [0, -20, 0],
    },
    root: { pos: [0, 30, 0] },
  },
  {
    id: "pose.fit.hands_hips",
    bones: { upperArm_S: [0, 14, 4], foreArm_S: [0, 18, -66], hand_S: [0, 0, -20], upperArm_D: [0, 14, -4], foreArm_D: [0, 18, 66], hand_D: [0, 0, 20] },
  },
  {
    id: "pose.fit.hands_face",
    bones: { upperArm_S: [0, -54, -6], foreArm_S: [0, -112, -8], upperArm_D: [0, -54, 6], foreArm_D: [0, -112, 8], head: [0, 4, 0] },
  },
];

/** Contact sheet poses: 1 rest, 5 sitting, 7 waving, 9 leaning forward (docs/13 §6.2). */
export const CONTACT_POSES = ["pose.fit.rest", "pose.fit.sit_chair", "pose.fit.wave", "pose.fit.bend"] as const;

const k = (t: number, bones: Bones, extra: Omit<PoseKey, "t" | "bones"> = {}): PoseKey => ({ t, bones, ...extra });

/** Waving (upper layer, right arm). */
export const CLIP_WAVE: Clip = {
  id: "anim.emote.wave_01",
  rigVersion: RIG_VERSION,
  kind: "clip",
  loop: "cycle",
  durationMs: 1200,
  layer: "upper",
  mask: "arm_D",
  fitPose: "pose.fit.wave",
  keys: [
    k(0, { upperArm_D: [0, -8, -55], foreArm_D: [0, -14, -72], hand_D: [0, 0, -12] }),
    k(300, { foreArm_D: [0, -14, -50], hand_D: [0, 0, 8] }, { ease: "inOut" }),
    k(600, { foreArm_D: [0, -14, -72], hand_D: [0, 0, -12] }, { ease: "inOut" }),
    k(900, { foreArm_D: [0, -14, -50], hand_D: [0, 0, 8] }, { ease: "inOut" }),
    k(1200, { foreArm_D: [0, -14, -72], hand_D: [0, 0, -12] }, { ease: "inOut" }),
  ],
};

const sitPose = FIT_POSES.find((p) => p.id === "pose.fit.sit_chair")!;

/** Sitting loop (light breathing and leg swinging). */
export const CLIP_SIT: Clip = {
  id: "anim.activity.sit_01",
  rigVersion: RIG_VERSION,
  kind: "clip",
  loop: "cycle",
  durationMs: 2400,
  layer: "base",
  mask: "full",
  fitPose: "pose.fit.sit_chair",
  keys: [
    k(0, { ...sitPose.bones, chest: [0, 0, 0] }, { root: { pos: [0, -34, 0] } }),
    k(1200, { shin_S: [0, 78, 0], shin_D: [0, 96, 0], chest: [0, -2, 0], head: [6, 2, 0] }, { ease: "inOut" }),
    k(2400, { shin_S: [0, 90, 0], shin_D: [0, 90, 0], chest: [0, 0, 0], head: [0, 0, 0] }, { ease: "inOut" }),
  ],
};

/** Jump: crouch anticipation (backIn), takeoff stretch, apex, landing squash (backOut). */
export const CLIP_JUMP: Clip = {
  id: "anim.move.jump_01",
  rigVersion: RIG_VERSION,
  kind: "clip",
  loop: "cycle",
  durationMs: 1100,
  layer: "base",
  mask: "full",
  fitPose: "pose.fit.jump",
  keys: [
    k(0, { thigh_S: [0, 0, 0], shin_S: [0, 0, 0], thigh_D: [0, 0, 0], shin_D: [0, 0, 0], upperArm_S: [0, 0, -20], upperArm_D: [0, 0, 20] }, { root: { pos: [0, 0, 0], scale: [100, 100, 100] } }),
    k(220, { thigh_S: [0, -38, 0], shin_S: [0, 64, 0], thigh_D: [0, -38, 0], shin_D: [0, 64, 0], spine: [0, 14, 0], upperArm_S: [0, 30, -30], upperArm_D: [0, 30, 30] }, { ease: "backIn", root: { pos: [0, -14, 0], scale: [108, 86, 108] } }),
    k(360, { thigh_S: [0, -6, 0], shin_S: [0, 6, 0], thigh_D: [0, -6, 0], shin_D: [0, 6, 0], spine: [0, -4, 0], upperArm_S: [0, -10, 60], upperArm_D: [0, -10, -60] }, { ease: "out", root: { pos: [0, 18, 0], scale: [93, 115, 93] } }),
    k(560, { thigh_S: [0, -40, 6], shin_S: [0, 62, 0], thigh_D: [0, -40, -6], shin_D: [0, 62, 0] }, { ease: "out", root: { pos: [0, 34, 0], scale: [100, 100, 100] } }),
    k(780, { thigh_S: [0, -10, 0], shin_S: [0, 12, 0], thigh_D: [0, -10, 0], shin_D: [0, 12, 0], spine: [0, 0, 0] }, { ease: "in", root: { pos: [0, 0, 0], scale: [100, 112, 100] } }),
    k(900, { thigh_S: [0, -30, 0], shin_S: [0, 48, 0], thigh_D: [0, -30, 0], shin_D: [0, 48, 0], spine: [0, 10, 0], upperArm_S: [0, 0, 10], upperArm_D: [0, 0, -10] }, { ease: "backOut", root: { pos: [0, -10, 0], scale: [108, 88, 108] } }),
    k(1100, { thigh_S: [0, 0, 0], shin_S: [0, 0, 0], thigh_D: [0, 0, 0], shin_D: [0, 0, 0], spine: [0, 0, 0], upperArm_S: [0, 0, -20], upperArm_D: [0, 0, 20] }, { ease: "backOut", root: { pos: [0, 0, 0], scale: [100, 100, 100] } }),
  ],
};

export const CLIPS: readonly Clip[] = [CLIP_WAVE, CLIP_SIT, CLIP_JUMP];
