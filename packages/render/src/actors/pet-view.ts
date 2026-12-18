import { Bone } from "@babylonjs/core/Bones/bone.js";
import { Matrix, Quaternion, Vector3 } from "@babylonjs/core/Maths/math.vector.js";
import { Mesh } from "@babylonjs/core/Meshes/mesh.js";
import { Skeleton } from "@babylonjs/core/Bones/skeleton.js";
import { Space } from "@babylonjs/core/Maths/math.axis.js";
import { TransformNode } from "@babylonjs/core/Meshes/transformNode.js";
import { VertexData } from "@babylonjs/core/Meshes/mesh.vertexData.js";
import type { Material } from "@babylonjs/core/Materials/material.js";
import type { Scene } from "@babylonjs/core/scene.js";
import { AB_PER_M, petPose, petRestPose, type PetClip, type PetMesh, type PetPose } from "@minik/character";

/**
 * Animal view (docs/21 §3.6): proxy mesh + the species' small skeleton, same palette material as
 * the character (1 draw call). Same axis convention as CharacterView: data in ab units and
 * right-handed, the root scales down to meters by 1/256, z is mirrored in the left-handed scene.
 */
export class PetView {
  readonly root: TransformNode;
  readonly mesh: Mesh;
  private readonly skeleton: Skeleton;
  private readonly bones: Bone[] = [];
  private readonly pose: PetPose;
  private readonly q = new Quaternion();
  private readonly v = new Vector3();

  constructor(
    scene: Scene,
    material: Material,
    readonly body: PetMesh,
    name: string,
  ) {
    const rig = body.rig;
    this.root = new TransformNode(`${name}_root`, scene);
    const s = 1 / AB_PER_M;
    this.root.scaling.set(s, s, scene.useRightHandedSystem ? s : -s);
    this.skeleton = new Skeleton(`${name}_skel`, `${name}_skel`, scene);
    for (let i = 0; i < rig.bones.length; i++) {
      const o = rig.offset[i]!;
      const p = rig.parent[i]!;
      this.bones.push(new Bone(rig.bones[i]!, this.skeleton, p >= 0 ? this.bones[p]! : null, Matrix.Translation(o[0], o[1], o[2])));
    }
    const m = new Mesh(`${name}_mesh`, scene);
    const vd = new VertexData();
    vd.positions = body.positions;
    vd.normals = body.normals;
    vd.uvs = body.uvs;
    vd.indices = body.indices;
    const n = body.verts;
    const mi = new Float32Array(n * 4);
    const mw = new Float32Array(n * 4);
    for (let i = 0; i < n; i++) {
      mi[i * 4] = body.boneIndices[i * 2]!;
      mi[i * 4 + 1] = body.boneIndices[i * 2 + 1]!;
      mw[i * 4] = body.boneWeights[i * 2]!;
      mw[i * 4 + 1] = body.boneWeights[i * 2 + 1]!;
    }
    vd.matricesIndices = mi;
    vd.matricesWeights = mw;
    vd.applyToMesh(m, false);
    m.numBoneInfluencers = 2;
    m.skeleton = this.skeleton;
    m.material = material;
    m.parent = this.root;
    m.isPickable = false;
    this.mesh = m;
    this.pose = petRestPose(rig);
  }

  /** Samples the clip and writes it to the bones. */
  animate(clip: PetClip, tMs: number, phase: number, amp: number): void {
    const rig = this.body.rig;
    petPose(rig, clip, tMs, phase, amp, this.pose);
    for (let i = 0; i < rig.bones.length; i++) {
      const r = this.pose.rot;
      this.q.set(r[i * 4]!, r[i * 4 + 1]!, r[i * 4 + 2]!, r[i * 4 + 3]!);
      this.bones[i]!.setRotationQuaternion(this.q, Space.LOCAL);
    }
    const o = rig.offset[0]!;
    this.v.set(o[0] + this.pose.rootPos[0], o[1] + this.pose.rootPos[1], o[2] + this.pose.rootPos[2]);
    this.bones[0]!.position = this.v;
  }

  get triangles(): number {
    return this.body.tris;
  }

  dispose(): void {
    this.mesh.dispose();
    this.skeleton.dispose();
    this.root.dispose();
  }
}
