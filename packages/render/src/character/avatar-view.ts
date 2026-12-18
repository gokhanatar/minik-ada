import type { Material } from "@babylonjs/core/Materials/material.js";
import type { Mesh } from "@babylonjs/core/Meshes/mesh.js";
import type { Scene } from "@babylonjs/core/scene.js";
import { blendPose, compileClip, restPose, sampleClip, type CharacterMesh } from "@minik/character";
import { CharacterAnimator, CharacterView, type BaseState } from "./character-view";
import { CLIP_CHOP } from "./avatar-clips";

/**
 * The player character in the world (docs/12 §3.4): CharacterView + CharacterAnimator + upper-body
 * action overlay (gather strike) + position/heading. Character data is right-handed with +z forward;
 * CharacterView mirrors z in the left-handed scene, so local forward becomes -z in the world. `faceDir`
 * accounts for this.
 */
export class AvatarView {
  readonly view: CharacterView;
  readonly anim: CharacterAnimator;
  private readonly chop = compileClip(CLIP_CHOP);
  private actionT = 0;
  private actionDur = 0;
  private actionW = 0;
  private actionSpeed = 1;
  private yaw = 0;
  private yawTarget = 0;
  /** World z sign of the local forward axis (-1 in the left-handed scene). */
  private readonly fwdSign: number;

  constructor(scene: Scene, material: Material, seed = 0) {
    this.view = new CharacterView(scene, material, "avatar");
    this.anim = new CharacterAnimator(seed);
    this.fwdSign = scene.useRightHandedSystem ? 1 : -1;
  }

  get mesh(): Mesh | null {
    return this.view.mesh;
  }

  set reducedMotion(on: boolean) {
    this.anim.reducedMotion = on;
  }

  setMesh(cm: CharacterMesh): void {
    this.view.setMesh(cm);
  }

  setVisible(on: boolean): void {
    this.view.root.setEnabled(on);
  }

  setPosition(x: number, y: number, z: number): void {
    this.view.root.position.set(x, y, z);
  }

  /** Root rotation: world direction (dx, dz) -> Babylon Y rotation (mirroring included). */
  yawFor(dx: number, dz: number): number {
    return Math.atan2(this.fwdSign * dx, this.fwdSign * dz);
  }

  /** Turns the face toward (dx, dz); instantly with `snap`, smoothly otherwise. */
  faceDir(dx: number, dz: number, snap = false): void {
    if (dx === 0 && dz === 0) return;
    this.yawTarget = this.yawFor(dx, dz);
    if (snap) this.yaw = this.yawTarget;
  }

  /** Upper-body action: `repeats` strikes; returns the total duration (ms). */
  playChop(repeats: number, speed = 1): number {
    this.actionSpeed = speed;
    this.actionDur = (CLIP_CHOP.durationMs * repeats) / speed;
    this.actionT = 0;
    return this.actionDur;
  }

  get acting(): boolean {
    return this.actionT < this.actionDur;
  }

  setState(s: BaseState): void {
    this.anim.setState(s);
  }

  update(dtMs: number): void {
    let d = this.yawTarget - this.yaw;
    d = Math.atan2(Math.sin(d), Math.cos(d));
    const k = Math.min(1, dtMs / 90);
    this.yaw += d * k;
    this.view.root.rotation.y = this.yaw;
    const pose = this.anim.update(dtMs);
    const on = this.actionT < this.actionDur;
    this.actionW = Math.max(0, Math.min(1, this.actionW + (on ? 1 : -1) * (dtMs / 80)));
    if (this.actionW > 0) {
      blendPose(pose, sampleClip(this.chop, Math.min(this.actionT, this.actionDur) * this.actionSpeed, restPose()), this.actionW, "upper");
    }
    if (on) this.actionT += dtMs;
    this.view.applyPose(pose);
  }

  dispose(): void {
    this.view.dispose();
  }
}
