import { Mesh } from "@babylonjs/core/Meshes/mesh.js";
import { VertexData } from "@babylonjs/core/Meshes/mesh.vertexData.js";
import type { Material } from "@babylonjs/core/Materials/material.js";
import type { Scene } from "@babylonjs/core/scene.js";
import { terrainOf } from "@minik/core";
import { PARCEL_CELLS, type Island } from "@minik/schema";
import type { Bounds } from "../camera/rig";
import { chunkKey } from "../objects/coords";
import { decimateToTarget } from "../objects/decimate";
import type { FarLayer } from "../objects/far-layer";
import type { TerrainLod } from "../objects/objects-view";
import { buildChunkGeometry, quad, SEA_BOTTOM, SEA_FLOOR_UV, STEP_M, WATER_UV, WATER_Y, type Buf, type UV } from "./terrain-mesh";

/**
 * Terrain view (docs/17 §3.10): one mesh per parcel (chunk) + a shared water plane; replaces the old
 * flat `IslandView` (outer edge walls and water included). When state changes, only parcels whose chunk
 * object changed, and their border neighbors, are rebuilt. Units: meters.
 *
 * Large island (docs/00 §7.7): a simplified far piece of each parcel is given to `FarLayer` (at most 36
 * region meshes). The objects view decides which parcels are drawn in detail (`TerrainLod`): a near
 * parcel is drawn with its own mesh, a far parcel with the region mesh.
 */

/** Far terrain piece simplification cell (m); gets coarser as the island grows (total triangles capped). */
const FAR_TERRAIN_CELL_M = 2;
const FAR_TERRAIN_MAX_CELL_M = 6;
/** Triangle cap of a parcel's far piece and the island-wide target. */
const FAR_TERRAIN_TOTAL_TRIS = 36_000;

const S = PARCEL_CELLS;

function toVertexData(b: Buf): VertexData {
  const vd = new VertexData();
  vd.positions = b.pos;
  vd.normals = b.nrm;
  vd.uvs = b.uv;
  vd.indices = Array.from({ length: b.pos.length / 3 }, (_, i) => i);
  return vd;
}

export class TerrainView implements TerrainLod {
  private readonly chunks = new Map<string, Mesh>();
  private readonly byKey = new Map<number, Mesh>();
  private readonly trisByKey = new Map<number, number>();
  private keyList: number[] = [];
  /** Whether the objects view has taken over LOD selection; before that, all parcels are detailed. */
  private lodActive = false;
  private nearKeys = new Set<number>();
  private openCount = 1;
  /** Parcel -> the chunk object used to build its mesh (identity comparison). */
  private readonly built = new Map<string, unknown>();
  private lastTerrain: Island["terrain"] | null = null;
  private lastParcels: Island["parcels"] | null = null;
  private lastIsland: Island | null = null;
  private water: Mesh | null = null;
  private seaFloor: Mesh | null = null;
  private readonly waterMaterial: Material;
  bounds: Bounds = { minX: -8, maxX: 8, minZ: -8, maxZ: 8, radius: 12 };
  /** Number of chunks rebuilt in the last update (developer menu). */
  lastRebuilt = 0;

  constructor(
    private readonly scene: Scene,
    private readonly material: Material,
    private readonly far: FarLayer | null = null,
  ) {
    // Shallow water transparency: the floor paint shows through the water (docs/17 §3.5).
    const wm = material.clone("terrain-water") ?? material;
    wm.alpha = 0.72;
    this.waterMaterial = wm;
  }

  /** Full build (first launch). */
  build(island: Island): void {
    this.lastParcels = null;
    this.update(island);
  }

  /** Rebuilds changed chunks (and their border neighbors); does nothing if nothing changed. */
  update(island: Island): void {
    if (island.terrain === this.lastTerrain && island.parcels === this.lastParcels) {
      this.lastIsland = island;
      return;
    }
    const t = terrainOf(island);
    const open = island.parcels.map((p) => [p.px, p.pz] as const);
    const openKeys = new Set(open.map(([x, z]) => `${x},${z}`));
    this.openCount = open.length;
    const chunkOf = new Map<string, unknown>(island.terrain.map((c) => [`${c.px},${c.pz}`, c]));
    const dirty = new Set<string>();
    if (island.parcels !== this.lastParcels) {
      for (const m of this.chunks.values()) m.dispose();
      this.chunks.clear();
      this.byKey.clear();
      this.trisByKey.clear();
      this.far?.clear(1);
      this.built.clear();
      for (const k of openKeys) dirty.add(k);
      this.computeBounds(island);
    } else {
      for (const [px, pz] of open) {
        if (this.built.get(`${px},${pz}`) === chunkOf.get(`${px},${pz}`)) continue;
        // Edge walls and bevels face the neighbor: the 8 neighbors at the border get dirtied too.
        for (let dx = -1; dx <= 1; dx++) {
          for (let dz = -1; dz <= 1; dz++) if (openKeys.has(`${px + dx},${pz + dz}`)) dirty.add(`${px + dx},${pz + dz}`);
        }
      }
    }
    for (const k of dirty) {
      const [px, pz] = k.split(",").map(Number) as [number, number];
      this.chunks.get(k)?.dispose();
      const buf = buildChunkGeometry(t, px, pz);
      const mesh = this.makeMesh(`terrain:${k}`, buf);
      this.chunks.set(k, mesh);
      const ck = chunkKey(px, pz);
      this.byKey.set(ck, mesh);
      this.trisByKey.set(ck, buf.pos.length / 9);
      mesh.setEnabled(!this.lodActive || this.nearKeys.has(ck));
      this.setFarPiece(ck, buf);
    }
    this.keyList = [...this.byKey.keys()];
    this.pushFarNear();
    for (const [px, pz] of open) this.built.set(`${px},${pz}`, chunkOf.get(`${px},${pz}`));
    this.lastRebuilt = dirty.size;
    this.lastTerrain = island.terrain;
    this.lastParcels = island.parcels;
    this.lastIsland = island;
    this.ensureWater();
  }

  // ---- TerrainLod: the objects view applies its near/far parcel selection through here ----

  keys(): readonly number[] {
    return this.keyList;
  }

  trisOf(key: number): number {
    return this.trisByKey.get(key) ?? 0;
  }

  setNear(near: ReadonlySet<number>): void {
    this.lodActive = true;
    this.nearKeys = new Set(near);
    for (const [k, m] of this.byKey) m.setEnabled(near.has(k));
    this.pushFarNear();
  }

  private setFarPiece(ck: number, buf: Buf): void {
    if (!this.far) return;
    const src = {
      positions: Float32Array.from(buf.pos),
      normals: Float32Array.from(buf.nrm),
      uvs: Float32Array.from(buf.uv),
      indices: new Uint32Array(0),
    };
    const open = Math.max(1, this.openCount);
    const cap = Math.max(40, Math.floor(FAR_TERRAIN_TOTAL_TRIS / open));
    const cell = Math.min(FAR_TERRAIN_MAX_CELL_M, FAR_TERRAIN_CELL_M * Math.max(1, Math.sqrt(open / 36)));
    this.far.setPiece(ck * 2 + 1, ck, buf.pos.length ? decimateToTarget(src, cell, cap) : null);
  }

  /** The far piece of parcels drawn in detail is hidden in the region mesh (no overdraw). */
  private pushFarNear(): void {
    if (!this.far) return;
    const ids = new Set<number>();
    for (const k of this.byKey.keys()) if (!this.lodActive || this.nearKeys.has(k)) ids.add(k * 2 + 1);
    this.far.setNear(ids, 1);
  }

  /** Cell top surface height (m); for the camera focus height. */
  heightAt(x: number, z: number): number {
    if (!this.lastIsland) return 0;
    const t = terrainOf(this.lastIsland);
    const cx = Math.floor(x);
    const cz = Math.floor(z);
    if (!t.open(cx, cz)) return WATER_Y;
    const h = t.level(cx, cz);
    return h < 0 ? WATER_Y : h * STEP_M;
  }

  get chunkMeshes(): Mesh[] {
    return [...this.chunks.values()];
  }

  get triangles(): number {
    let n = 0;
    for (const m of this.chunks.values()) n += m.getTotalVertices() / 3;
    return n;
  }

  dispose(): void {
    for (const m of this.chunks.values()) m.dispose();
    this.chunks.clear();
    this.byKey.clear();
    this.far?.clear(1);
    this.water?.dispose();
    this.seaFloor?.dispose();
  }

  private makeMesh(name: string, buf: Buf): Mesh {
    const mesh = new Mesh(name, this.scene);
    if (buf.pos.length) toVertexData(buf).applyToMesh(mesh, false);
    mesh.material = this.material;
    mesh.receiveShadows = true;
    mesh.isPickable = true;
    mesh.freezeWorldMatrix();
    return mesh;
  }

  private computeBounds(island: Island): void {
    let minX = Infinity;
    let maxX = -Infinity;
    let minZ = Infinity;
    let maxZ = -Infinity;
    for (const p of island.parcels) {
      minX = Math.min(minX, p.px * S);
      maxX = Math.max(maxX, p.px * S + S);
      minZ = Math.min(minZ, p.pz * S);
      maxZ = Math.max(maxZ, p.pz * S + S);
    }
    if (!Number.isFinite(minX)) return;
    this.bounds = { minX, maxX, minZ, maxZ, radius: Math.hypot((maxX - minX) / 2, (maxZ - minZ) / 2, 2) };
  }

  /** A single water plane (island ponds and the sea share one plane, docs/17 §3.5) + a dark seabed. */
  private ensureWater(): void {
    if (this.water) return;
    const R = 600;
    const plane = (name: string, y: number, uv: UV, mat: Material): Mesh => {
      const b: Buf = { pos: [], nrm: [], uv: [] };
      quad(b, [-R, y, -R], [R, y, -R], [R, y, R], [-R, y, R], [0, 1, 0], uv);
      const m = new Mesh(name, this.scene);
      toVertexData(b).applyToMesh(m, false);
      m.material = mat;
      m.isPickable = false;
      m.freezeWorldMatrix();
      return m;
    };
    this.seaFloor = plane("sea-floor", SEA_BOTTOM - 0.01, SEA_FLOOR_UV, this.material);
    this.water = plane("water", WATER_Y, WATER_UV, this.waterMaterial);
  }
}
