import { Bone } from "@babylonjs/core/Bones/bone.js";
import { Matrix, Quaternion, Vector3 } from "@babylonjs/core/Maths/math.vector.js";
import { Mesh } from "@babylonjs/core/Meshes/mesh.js";
import { Skeleton } from "@babylonjs/core/Bones/skeleton.js";
import { Space } from "@babylonjs/core/Maths/math.axis.js";
import { TransformNode } from "@babylonjs/core/Meshes/transformNode.js";
import { VertexData } from "@babylonjs/core/Meshes/mesh.vertexData.js";
import type { Material } from "@babylonjs/core/Materials/material.js";
import type { Scene } from "@babylonjs/core/scene.js";
import {
  AB_PER_M,
  B,
  BONE_COUNT,
  BONE_OFFSET,
  BONES,
  blendPose,
  CLIP_JUMP,
  CLIP_SIT,
  CLIP_WAVE,
  compileClip,
  idle,
  locomotion,
  PARENT,
  poseRot,
  restPose,
  RUN,
  sampleClip,
  setPoseRot,
  WALK,
  type CharacterMesh,
  type Pose,
} from "@minik/character";

/**
 * Character view (docs/13 §3.10 step 9, docs/36): the compiled outfit as a single skinned mesh + shared
 * 24-bone skeleton + palette material (1 draw call). Character data is in ab units and right-handed
 * coordinates; the root node scales down to meters by 1/256, z is mirrored in the left-handed scene.
 */
export class CharacterView {
  readonly root: TransformNode;
  readonly skeleton: Skeleton;
  readonly bones: Bone[] = [];
  mesh: Mesh | null = null;
  private rootLift = 0;
  private readonly q = new Quaternion();
  private readonly v = new Vector3();

  constructor(
    private readonly scene: Scene,
    private readonly material: Material,
    name = "character",
  ) {
    this.root = new TransformNode(`${name}_root`, scene);
    const s = 1 / AB_PER_M;
    this.root.scaling.set(s, s, scene.useRightHandedSystem ? s : -s);
    this.skeleton = new Skeleton(`${name}_skel`, `${name}_skel`, scene);
    for (let i = 0; i < BONE_COUNT; i++) {
      const o = BONE_OFFSET[i]!;
      const parent = PARENT[i]! >= 0 ? this.bones[PARENT[i]!]! : null;
      this.bones.push(new Bone(BONES[i]!, this.skeleton, parent, Matrix.Translation(o[0], o[1], o[2])));
    }
  }

  /** Swaps in a new compile result in a single frame (the old mesh stays until the new one is ready). */
  setMesh(cm: CharacterMesh): void {
    const m = new Mesh(`${this.root.name}_mesh`, this.scene);
    const vd = new VertexData();
    vd.positions = cm.positions;
    vd.normals = cm.normals;
    vd.uvs = cm.uvs;
    vd.indices = cm.indices;
    const n = cm.verts;
    const mi = new Float32Array(n * 4);
    const mw = new Float32Array(n * 4);
    for (let i = 0; i < n; i++) {
      mi[i * 4] = cm.boneIndices[i * 2]!;
      mi[i * 4 + 1] = cm.boneIndices[i * 2 + 1]!;
      mw[i * 4] = cm.boneWeights[i * 2]!;
      mw[i * 4 + 1] = cm.boneWeights[i * 2 + 1]!;
    }
    vd.matricesIndices = mi;
    vd.matricesWeights = mw;
    vd.applyToMesh(m, false);
    m.numBoneInfluencers = 2;
    m.skeleton = this.skeleton;
    m.material = this.material;
    m.parent = this.root;
    m.isPickable = false;
    this.mesh?.dispose();
    this.mesh = m;
    this.rootLift = cm.rootLift;
  }

  /** Writes the render-side pose to the bones. */
  applyPose(pose: Pose): void {
    for (let i = 0; i < BONE_COUNT; i++) {
      const r = poseRot(pose, i);
      this.q.set(r[0], r[1], r[2], r[3]);
      this.bones[i]!.setRotationQuaternion(this.q, Space.LOCAL);
    }
    const rb = this.bones[B.root]!;
    this.v.set(pose.rootPos[0], pose.rootPos[1] + this.rootLift, pose.rootPos[2]);
    rb.position = this.v;
    rb.scaling = new Vector3(pose.rootScale[0], pose.rootScale[1], pose.rootScale[2]);
  }

  dispose(): void {
    this.mesh?.dispose();
    this.skeleton.dispose();
    this.root.dispose();
  }
}

export type BaseState = "idle" | "walk" | "run" | "sit" | "jump";

const BLEND_MS: Readonly<Record<BaseState, number>> = { idle: 250, walk: 150, run: 200, sit: 200, jump: 100 };

interface Spring {
  angle: number;
  vel: number;
}

/**
 * Animation player (docs/36 §3.2): `base` layer (idle / walk / run / sit / jump, cross-faded),
 * `upper` overlay (wave), springy secondary bones. Phase advances with the distance walked;
 * time is the render clock and never enters the save.
 */
export class CharacterAnimator {
  private state: BaseState = "idle";
  private prev: BaseState | null = null;
  private blendT = 1;
  private t = 0;
  private phase = 0;
  private wave = 0;
  private waving = false;
  private readonly sit = compileClip(CLIP_SIT);
  private readonly jump = compileClip(CLIP_JUMP);
  private readonly waveClip = compileClip(CLIP_WAVE);
  private readonly springs: Spring[] = [0, 0, 0, 0].map(() => ({ angle: 0, vel: 0 }));
  private lastRootY = 0;
  reducedMotion = false;

  constructor(private readonly seed = 0) {}

  setState(s: BaseState): void {
    if (s === this.state) return;
    this.prev = this.state;
    this.state = s;
    this.blendT = 0;
  }

  get current(): BaseState {
    return this.state;
  }

  setWaving(on: boolean): void {
    this.waving = on;
  }

  private sampleBase(s: BaseState, out: Pose): Pose {
    switch (s) {
      case "walk":
        return locomotion(this.phase, WALK, out);
      case "run":
        return locomotion(this.phase, RUN, out);
      case "sit":
        return sampleClip(this.sit, this.t, out);
      case "jump":
        return sampleClip(this.jump, this.t, out);
      default:
        return idle(this.t, this.seed, out);
    }
  }

  update(dtMs: number): Pose {
    this.t += dtMs;
    const speed = this.state === "run" ? RUN.speed : WALK.speed;
    const dist = this.state === "run" ? RUN.cycleDist : WALK.cycleDist;
    if (this.state === "walk" || this.state === "run") this.phase = (this.phase + (speed * dtMs) / 1000 / dist) % 1;
    const pose = this.sampleBase(this.state, restPose());
    if (this.prev && this.blendT < 1) {
      this.blendT = Math.min(1, this.blendT + dtMs / (this.reducedMotion ? 60 : BLEND_MS[this.state]));
      const from = this.sampleBase(this.prev, restPose());
      blendPose(from, pose, this.blendT);
      copy(pose, from);
    }
    this.wave = Math.max(0, Math.min(1, this.wave + (this.waving ? 1 : -1) * (dtMs / 200)));
    if (this.wave > 0) blendPose(pose, sampleClip(this.waveClip, this.t, restPose()), this.wave, "arm_D");
    this.secondary(pose, dtMs);
    return pose;
  }

  /** Damped pendulum: reacts to the root's vertical velocity (semi-implicit Euler, 30 Hz substeps). */
  private secondary(pose: Pose, dtMs: number): void {
    const vy = (pose.rootPos[1] - this.lastRootY) / Math.max(1, dtMs);
    this.lastRootY = pose.rootPos[1];
    const params: [number, number, number, number][] = [
      [B.hair_a, 3.0, 0.55, 20],
      [B.hair_b, 2.2, 0.45, 30],
      [B.hem, 2.5, 0.6, 18],
      [B.dangle, 1.8, 0.4, 25],
    ];
    const steps = Math.max(1, Math.round(dtMs / 33));
    const h = dtMs / 1000 / steps;
    params.forEach(([bone, hz, damp, lim], i) => {
      const s = this.springs[i]!;
      const k = (2 * Math.PI * hz) ** 2;
      const c = 2 * damp * 2 * Math.PI * hz;
      for (let n = 0; n < steps; n++) {
        const force = -k * s.angle - c * s.vel + vy * 400;
        s.vel += force * h;
        s.angle += s.vel * h;
      }
      const amp = this.reducedMotion ? 0.3 : 1;
      s.angle = Math.max(-lim, Math.min(lim, s.angle));
      const a = (s.angle * amp * Math.PI) / 360;
      const cur = poseRot(pose, bone);
      const qx = Math.sin(a), qw = Math.cos(a);
      setPoseRot(pose, bone, [cur[3] * qx + cur[0] * qw, cur[1] * qw + cur[2] * qx, cur[2] * qw - cur[1] * qx, cur[3] * qw - cur[0] * qx]);
    });
  }
}

function copy(dst: Pose, src: Pose): void {
  dst.rot.set(src.rot);
  for (let i = 0; i < 3; i++) {
    dst.rootPos[i] = src.rootPos[i]!;
    dst.rootScale[i] = src.rootScale[i]!;
  }
}
