import { Bone, Matrix, Mesh, Skeleton, Space, Vector3, VertexBuffer, VertexData, type Material, type Scene } from "@babylonjs/core";
import { partData, type Part } from "./geometry";

/**
 * İskeletli karakter taklidi (docs/12, docs/36): 7 kemik, parçalar tek mesh'e
 * birleştirilmiş, her köşe tek kemiğe bağlı. Prosedürel yürüyüş döngüsü.
 */
const BONES = ["hips", "spine", "head", "armL", "armR", "legL", "legR"] as const;
type BoneName = (typeof BONES)[number];

const PARENT: Record<BoneName, BoneName | null> = {
  hips: null,
  spine: "hips",
  head: "spine",
  armL: "spine",
  armR: "spine",
  legL: "hips",
  legR: "hips",
};

/** Kemik pivotları (dünya/rest uzayı, m). Karakter 1.2 m (2.5 kafa). */
const PIVOT: Record<BoneName, [number, number, number]> = {
  hips: [0, 0.5, 0],
  spine: [0, 0.55, 0],
  head: [0, 0.85, 0],
  armL: [-0.2, 0.8, 0],
  armR: [0.2, 0.8, 0],
  legL: [-0.09, 0.48, 0],
  legR: [0.09, 0.48, 0],
};

function bodyParts(skin: number, shirt: number, pants: number): Array<{ bone: BoneName; part: Part }> {
  const skinC = { col: skin, row: 0 };
  return [
    { bone: "spine", part: { shape: { kind: "capsule", h: 0.42, r: 0.17, tess: 10 }, color: { col: shirt, row: 1 }, pos: [0, 0.68, 0] } },
    { bone: "head", part: { shape: { kind: "sphere", d: 0.46, seg: 8 }, color: skinC, pos: [0, 1.0, 0] } },
    { bone: "armL", part: { shape: { kind: "capsule", h: 0.34, r: 0.055, tess: 8 }, color: { col: shirt, row: 1 }, pos: [-0.24, 0.66, 0] } },
    { bone: "armR", part: { shape: { kind: "capsule", h: 0.34, r: 0.055, tess: 8 }, color: { col: shirt, row: 1 }, pos: [0.24, 0.66, 0] } },
    { bone: "legL", part: { shape: { kind: "capsule", h: 0.46, r: 0.07, tess: 8 }, color: { col: pants, row: 2 }, pos: [-0.09, 0.24, 0] } },
    { bone: "legR", part: { shape: { kind: "capsule", h: 0.46, r: 0.07, tess: 8 }, color: { col: pants, row: 2 }, pos: [0.09, 0.24, 0] } },
  ];
}

export class Character {
  readonly mesh: Mesh;
  private readonly bones = new Map<BoneName, Bone>();
  private readonly rot = new Vector3();
  private phase: number;

  constructor(
    scene: Scene,
    material: Material,
    index: number,
    private readonly pathRadius: number,
    private readonly pathCenter: [number, number],
    private readonly speed: number,
  ) {
    this.phase = index * 1.37;
    const skeleton = new Skeleton(`skel_${index}`, `skel_${index}`, scene);
    for (const name of BONES) {
      const parentName = PARENT[name];
      const parent = parentName ? this.bones.get(parentName)! : null;
      const p = PIVOT[name];
      const pp: [number, number, number] = parentName ? PIVOT[parentName] : [0, 0, 0];
      const local = Matrix.Translation(p[0] - pp[0], p[1] - pp[1], p[2] - pp[2]);
      this.bones.set(name, new Bone(name, skeleton, parent, local));
    }

    const parts = bodyParts(1 + (index % 3), (index * 5) % 12, (index * 7 + 3) % 12);
    const datas: VertexData[] = [];
    const boneIdx: number[] = [];
    for (const { bone, part } of parts) {
      const vd = partData(part);
      datas.push(vd);
      const n = (vd.positions?.length ?? 0) / 3;
      const bi = BONES.indexOf(bone);
      for (let i = 0; i < n; i++) boneIdx.push(bi);
    }
    const merged = datas[0]!;
    merged.merge(datas.slice(1), true);
    this.mesh = new Mesh(`char_${index}`, scene);
    merged.applyToMesh(this.mesh, true);

    const n = boneIdx.length;
    const mi = new Float32Array(n * 4);
    const mw = new Float32Array(n * 4);
    for (let i = 0; i < n; i++) {
      mi[i * 4] = boneIdx[i]!;
      mw[i * 4] = 1;
    }
    this.mesh.setVerticesData(VertexBuffer.MatricesIndicesKind, mi, false);
    this.mesh.setVerticesData(VertexBuffer.MatricesWeightsKind, mw, false);
    this.mesh.skeleton = skeleton;
    this.mesh.numBoneInfluencers = 1;
    this.mesh.material = material;
    this.mesh.isPickable = false;
  }

  update(t: number): void {
    const a = this.phase + t * this.speed;
    const x = this.pathCenter[0] + Math.cos(a) * this.pathRadius;
    const z = this.pathCenter[1] + Math.sin(a) * this.pathRadius;
    this.mesh.position.set(x, 0, z);
    this.mesh.rotation.y = -a;
    const swing = Math.sin(t * 7 + this.phase) * 0.6;
    this.setX("legL", swing);
    this.setX("legR", -swing);
    this.setX("armL", -swing * 0.8);
    this.setX("armR", swing * 0.8);
    this.setX("head", Math.sin(t * 2 + this.phase) * 0.08);
  }

  private setX(name: BoneName, x: number): void {
    this.rot.set(x, 0, 0);
    this.bones.get(name)!.setRotation(this.rot, Space.LOCAL);
  }
}
