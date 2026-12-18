import { Mesh } from "@babylonjs/core/Meshes/mesh.js";
import { VertexData } from "@babylonjs/core/Meshes/mesh.vertexData.js";
import type { Material } from "@babylonjs/core/Materials/material.js";
import type { Scene } from "@babylonjs/core/scene.js";
import { paletteUv, toneColor, type ToneId, type ToneValue } from "@minik/geo";
import { PARCEL_CELLS, type Island } from "@minik/schema";
import type { Bounds } from "../camera/rig";

/**
 * Island body view (docs/08, docs/17): unlocked parcels get a grass top surface + clay side walls,
 * with water around them. Fully built from state; rebuilt when a parcel unlocks (event subscription).
 * Units: meters (1 cell = 1 m).
 */

const ISLAND_DEPTH = 1.2;
const LIP = 0.12; // top edge bevel: toy-like feel

interface Builder {
  pos: number[];
  nrm: number[];
  uv: number[];
  idx: number[];
}

function quad(b: Builder, p: number[][], n: [number, number, number], uv: readonly [number, number]): void {
  const base = b.pos.length / 3;
  for (const v of p) {
    b.pos.push(v[0]!, v[1]!, v[2]!);
    b.nrm.push(...n);
    b.uv.push(uv[0], uv[1]);
  }
  b.idx.push(base, base + 2, base + 1, base, base + 3, base + 2);
}

const tone = (t: ToneId, v: ToneValue) => paletteUv(toneColor(t, v));

export class IslandView {
  private mesh: Mesh | null = null;
  private water: Mesh | null = null;
  bounds: Bounds = { minX: -8, maxX: 8, minZ: -8, maxZ: 8, radius: 12 };

  constructor(
    private readonly scene: Scene,
    private readonly material: Material,
  ) {}

  build(island: Island): void {
    this.mesh?.dispose();
    const open = new Set(island.parcels.map((p) => `${p.px},${p.pz}`));
    const b: Builder = { pos: [], nrm: [], uv: [], idx: [] };
    const grass = tone("grass", 2);
    const grassEdge = tone("grass", 3);
    const cliff = tone("clay", 2);
    const cliffDeep = tone("clay", 3);
    let minX = Infinity;
    let maxX = -Infinity;
    let minZ = Infinity;
    let maxZ = -Infinity;
    const S = PARCEL_CELLS;

    for (const p of island.parcels) {
      const x0 = p.px * S;
      const z0 = p.pz * S;
      const x1 = x0 + S;
      const z1 = z0 + S;
      minX = Math.min(minX, x0);
      maxX = Math.max(maxX, x1);
      minZ = Math.min(minZ, z0);
      maxZ = Math.max(maxZ, z1);
      // Top surface.
      quad(b, [[x0, 0, z0], [x0, 0, z1], [x1, 0, z1], [x1, 0, z0]], [0, 1, 0], grass);
      // Side wall + bevel on outer edges; no wall on an edge shared with a neighboring unlocked parcel.
      const sides: Array<[string, number[][], [number, number, number]]> = [
        [`${p.px},${p.pz - 1}`, [[x1, 0, z0], [x1, -ISLAND_DEPTH, z0], [x0, -ISLAND_DEPTH, z0], [x0, 0, z0]], [0, 0, -1]],
        [`${p.px},${p.pz + 1}`, [[x0, 0, z1], [x0, -ISLAND_DEPTH, z1], [x1, -ISLAND_DEPTH, z1], [x1, 0, z1]], [0, 0, 1]],
        [`${p.px - 1},${p.pz}`, [[x0, 0, z0], [x0, -ISLAND_DEPTH, z0], [x0, -ISLAND_DEPTH, z1], [x0, 0, z1]], [-1, 0, 0]],
        [`${p.px + 1},${p.pz}`, [[x1, 0, z1], [x1, -ISLAND_DEPTH, z1], [x1, -ISLAND_DEPTH, z0], [x1, 0, z0]], [1, 0, 0]],
      ];
      for (const [nb, verts, n] of sides) {
        if (open.has(nb)) continue;
        const lip = verts.map((v) => [v[0]!, v[1] === 0 ? 0 : -LIP, v[2]!]);
        quad(b, lip, n, grassEdge);
        const wall = verts.map((v) => [v[0]!, v[1] === 0 ? -LIP : -ISLAND_DEPTH, v[2]!]);
        quad(b, wall, n, n[0] !== 0 ? cliffDeep : cliff);
      }
    }

    const vd = new VertexData();
    vd.positions = b.pos;
    vd.normals = b.nrm;
    vd.uvs = b.uv;
    vd.indices = b.idx;
    const mesh = new Mesh("island", this.scene);
    vd.applyToMesh(mesh, false);
    mesh.material = this.material;
    mesh.receiveShadows = true;
    mesh.isPickable = true;
    mesh.freezeWorldMatrix();
    this.mesh = mesh;

    const cx = (minX + maxX) / 2;
    const cz = (minZ + maxZ) / 2;
    this.bounds = { minX, maxX, minZ, maxZ, radius: Math.hypot((maxX - minX) / 2, (maxZ - minZ) / 2, 2) };

    if (!this.water) {
      const wd = new VertexData();
      const R = 600;
      const uv = tone("lagoon", 2);
      wd.positions = [-R, -0.45, -R, -R, -0.45, R, R, -0.45, R, R, -0.45, -R];
      wd.normals = [0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0];
      wd.uvs = [uv[0], uv[1], uv[0], uv[1], uv[0], uv[1], uv[0], uv[1]];
      wd.indices = [0, 2, 1, 0, 3, 2];
      this.water = new Mesh("water", this.scene);
      wd.applyToMesh(this.water, false);
      this.water.material = this.material;
      this.water.isPickable = false;
      this.water.position.set(cx, 0, cz);
    }
  }

  get islandMesh(): Mesh | null {
    return this.mesh;
  }
}
