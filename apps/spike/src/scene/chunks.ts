import { Matrix, Mesh, VertexData, type Material, type Scene } from "@babylonjs/core";
import type { ObjectType } from "./catalog";
import { transformedCopy } from "./geometry";

export const ISLAND_SIZE = 48;
export const CHUNK_SIZE = 8;
export const CHUNKS_PER_SIDE = ISLAND_SIZE / CHUNK_SIZE;
const HALF = ISLAND_SIZE / 2;

export interface IslandObject {
  uid: number;
  type: number;
  x: number;
  z: number;
  rotY: number;
}

export interface ChunkOptions {
  /** If a region has this many copies or more, instancing (thin instance); otherwise merging into the chunk. */
  instanceThreshold: number;
  /** Edge of the instancing region, in chunks (1 = each chunk separate). */
  regionChunks: number;
  shadowCasters?: (mesh: Mesh) => void;
}

type Lod = 0 | 1;

interface ChunkState {
  meshes: [Mesh | null, Mesh | null];
  objects: Set<IslandObject>;
  lod: Lod;
  cx: number;
  cz: number;
}

interface GroupState {
  meshes: [Mesh, Mesh];
}

export function chunkIndexOf(x: number, z: number): number {
  const cx = Math.min(CHUNKS_PER_SIDE - 1, Math.max(0, Math.floor((x + HALF) / CHUNK_SIZE)));
  const cz = Math.min(CHUNKS_PER_SIDE - 1, Math.max(0, Math.floor((z + HALF) / CHUNK_SIZE)));
  return cz * CHUNKS_PER_SIDE + cx;
}

/**
 * Chunk manager (docs/37): types with few copies go into a single merged mesh per chunk,
 * types with many copies go into a thin-instance group per region. Each has two LODs;
 * the coarse LOD activates when the camera is far. An edit dirties only the affected chunk/group;
 * rebuilds are done with a per-frame budget.
 */
export class ChunkManager {
  private readonly chunks: ChunkState[] = [];
  private readonly regionTypeCount = new Map<string, number>();
  private readonly groups = new Map<string, GroupState>();
  private readonly dirtyChunks = new Set<number>();
  private readonly dirtyGroups = new Set<string>();
  private readonly tmpM = new Matrix();
  private lod: Lod = 0;
  readonly all = new Set<IslandObject>();
  rebuildTimesMs: number[] = [];

  constructor(
    private readonly scene: Scene,
    private readonly material: Material,
    private readonly catalog: readonly ObjectType[],
    private readonly opts: ChunkOptions,
  ) {
    for (let i = 0; i < CHUNKS_PER_SIDE * CHUNKS_PER_SIDE; i++) {
      const cx = (i % CHUNKS_PER_SIDE) * CHUNK_SIZE - HALF + CHUNK_SIZE / 2;
      const cz = Math.floor(i / CHUNKS_PER_SIDE) * CHUNK_SIZE - HALF + CHUNK_SIZE / 2;
      this.chunks.push({ meshes: [null, null], objects: new Set(), lod: 0, cx, cz });
    }
  }

  private regionKey(o: IslandObject): string {
    const ci = chunkIndexOf(o.x, o.z);
    const cx = ci % CHUNKS_PER_SIDE;
    const cz = Math.floor(ci / CHUNKS_PER_SIDE);
    const r = this.opts.regionChunks;
    return `${Math.floor(cx / r)}_${Math.floor(cz / r)}_${o.type}`;
  }

  private isInstanced(key: string): boolean {
    return (this.regionTypeCount.get(key) ?? 0) >= this.opts.instanceThreshold;
  }

  add(o: IslandObject): void {
    this.all.add(o);
    const key = this.regionKey(o);
    const before = this.isInstanced(key);
    this.regionTypeCount.set(key, (this.regionTypeCount.get(key) ?? 0) + 1);
    this.chunks[chunkIndexOf(o.x, o.z)]!.objects.add(o);
    this.markDirty(o, key, before !== this.isInstanced(key));
  }

  remove(o: IslandObject): void {
    if (!this.all.delete(o)) return;
    const key = this.regionKey(o);
    const before = this.isInstanced(key);
    this.regionTypeCount.set(key, (this.regionTypeCount.get(key) ?? 1) - 1);
    this.chunks[chunkIndexOf(o.x, o.z)]!.objects.delete(o);
    this.markDirty(o, key, before !== this.isInstanced(key));
  }

  private markDirty(o: IslandObject, key: string, modeFlipped: boolean): void {
    this.dirtyGroups.add(key);
    if (modeFlipped) {
      // The type changed mode in this region: all chunks in the region are affected.
      for (const other of this.all) if (this.regionKey(other) === key) this.dirtyChunks.add(chunkIndexOf(other.x, other.z));
    }
    if (!this.isInstanced(key)) this.dirtyChunks.add(chunkIndexOf(o.x, o.z));
  }

  /**
   * Per-chunk distance-based LOD: chunks closer to the camera than `nearDist` are detailed,
   * farther ones coarse. Groups (region-wide) follow the general rule: camera radius.
   */
  updateLod(camX: number, camY: number, camZ: number, nearDist: number): void {
    for (const c of this.chunks) {
      const d = Math.hypot(c.cx - camX, camY, c.cz - camZ);
      const lod: Lod = d < nearDist ? 0 : 1;
      if (lod !== c.lod) {
        c.lod = lod;
        this.applyLodTo(c.meshes, lod);
      }
    }
    const groupLod: Lod = Math.hypot(camX, camY, camZ) < nearDist * 1.5 ? 0 : 1;
    if (groupLod !== this.lod) {
      this.lod = groupLod;
      for (const g of this.groups.values()) this.applyLodTo(g.meshes, groupLod);
    }
  }

  private applyLodTo(meshes: [Mesh | null, Mesh | null], lod: Lod): void {
    meshes[0]?.setEnabled(lod === 0);
    meshes[1]?.setEnabled(lod === 1);
  }

  private applyLod(meshes: [Mesh | null, Mesh | null], lod: Lod = this.lod): void {
    this.applyLodTo(meshes, lod);
  }

  /** Rebuilds dirty chunks/groups; `maxChunks` is the per-frame upper limit. */
  flush(maxChunks = Number.POSITIVE_INFINITY): void {
    let done = 0;
    for (const ci of this.dirtyChunks) {
      if (done >= maxChunks) break;
      const t0 = performance.now();
      this.rebuildChunk(ci);
      this.rebuildTimesMs.push(performance.now() - t0);
      this.dirtyChunks.delete(ci);
      done++;
    }
    for (const key of this.dirtyGroups) {
      this.rebuildGroup(key);
      this.dirtyGroups.delete(key);
    }
  }

  private objectMatrix(o: IslandObject): Matrix {
    return Matrix.RotationYToRef(o.rotY, this.tmpM).setTranslationFromFloats(o.x, 0, o.z);
  }

  private buildChunkMesh(ci: number, lod: Lod): Mesh | null {
    const chunk = this.chunks[ci]!;
    const parts: VertexData[] = [];
    for (const o of chunk.objects) {
      if (this.isInstanced(this.regionKey(o))) continue;
      const t = this.catalog[o.type]!;
      parts.push(transformedCopy(lod === 0 ? t.data : t.lod1, this.objectMatrix(o)));
    }
    const first = parts[0];
    if (!first) return null;
    if (parts.length > 1) first.merge(parts.slice(1), true);
    const mesh = new Mesh(`chunk_${ci}_l${lod}`, this.scene);
    first.applyToMesh(mesh, false);
    mesh.material = this.material;
    mesh.isPickable = false;
    mesh.receiveShadows = true;
    mesh.freezeWorldMatrix();
    mesh.doNotSyncBoundingInfo = true;
    // Far (coarse) chunks do not cast shadows: the shadow map draws only near detail (docs/37 budget).
    if (lod === 0) this.opts.shadowCasters?.(mesh);
    return mesh;
  }

  private rebuildChunk(ci: number): void {
    const chunk = this.chunks[ci]!;
    chunk.meshes[0]?.dispose(false, false);
    chunk.meshes[1]?.dispose(false, false);
    chunk.meshes = [this.buildChunkMesh(ci, 0), this.buildChunkMesh(ci, 1)];
    this.applyLod(chunk.meshes, chunk.lod);
  }

  private rebuildGroup(key: string): void {
    const objs: IslandObject[] = [];
    if (this.isInstanced(key)) for (const o of this.all) if (this.regionKey(o) === key) objs.push(o);
    let group = this.groups.get(key);
    if (objs.length === 0) {
      if (group) {
        group.meshes[0].dispose(false, false);
        group.meshes[1].dispose(false, false);
        this.groups.delete(key);
      }
      return;
    }
    if (!group) {
      // Each group must have its own geometry: thin-instance buffers are bound to the geometry,
      // shared geometry (clone) causes buffer size conflicts between groups (seen on WebGPU).
      const t = this.catalog[objs[0]!.type]!;
      const make = (vd: VertexData, lod: Lod) => {
        const mesh = new Mesh(`grp_${key}_l${lod}`, this.scene);
        vd.applyToMesh(mesh, false);
        mesh.material = this.material;
        mesh.receiveShadows = true;
        mesh.isPickable = false;
        if (lod === 0) this.opts.shadowCasters?.(mesh);
        return mesh;
      };
      group = { meshes: [make(t.data, 0), make(t.lod1, 1)] };
      this.groups.set(key, group);
      this.applyLod(group.meshes);
    }
    const buf = new Float32Array(objs.length * 16);
    objs.forEach((o, i) => this.objectMatrix(o).copyToArray(buf, i * 16));
    for (const m of group.meshes) {
      m.thinInstanceSetBuffer("matrix", buf, 16, false);
      m.thinInstanceRefreshBoundingInfo(false);
    }
  }

  stats(): { chunkMeshes: number; groups: number; objects: number; nearChunks: number } {
    return {
      chunkMeshes: this.chunks.filter((c) => c.meshes[0]).length,
      groups: this.groups.size,
      objects: this.all.size,
      nearChunks: this.chunks.filter((c) => c.lod === 0).length,
    };
  }

  pendingWork(): number {
    return this.dirtyChunks.size + this.dirtyGroups.size;
  }
}
