import { Mesh } from "@babylonjs/core/Meshes/mesh.js";
import { VertexBuffer } from "@babylonjs/core/Buffers/buffer.js";
import type { Material } from "@babylonjs/core/Materials/material.js";
import type { Scene } from "@babylonjs/core/scene.js";
import { concatBuffers, type Buffers } from "./decimate";
import { maskRanges } from "./merge";
import { pickRegionSize, regionOfChunk, MAX_REGIONS } from "./regions";

/**
 * Uzak katman (docs/00 §7.7 "uzak/genel bakış = pişmiş düşük detay, tüm ada <= 36 çizim"):
 * ada nesneleri ve arazi parselleri sadeleştirilmiş parçalar (`setPiece`) olarak bölgelere
 * birleştirilir; bölge sayısı ada büyüklüğünden bağımsız `maxRegions` ile sınırlıdır. Yakında
 * ayrıntılı çizilen parçalar (`setNear`) bölge mesh'inde indeks aralığı dejenere edilerek
 * gizlenir (bölge yeniden kurulmaz, yalnızca indeks tamponu güncellenir).
 * Bölge kurma kare bütçesine yayılır (`update(budgetMs)`).
 */

/** Bir güncellemede en çok kaç bölgenin indeks maskesi yenilenir. */
const MASKS_PER_UPDATE = 6;

interface Piece {
  chunk: number;
  buf: Buffers;
}

interface Region {
  key: number;
  mesh: Mesh | null;
  indices: Uint32Array;
  ranges: Map<number, [number, number]>;
  tris: number;
  dirty: boolean;
  maskDirty: boolean;
  members: Set<number>;
}

export interface FarStats {
  regions: number;
  pieces: number;
  tris: number;
  dirty: number;
}

export class FarLayer {
  private readonly pieces = new Map<number, Piece>();
  private readonly regions = new Map<number, Region>();
  private readonly near = new Set<number>();
  private size = 1;
  private chunkSetRev = 0;
  private sizeRev = -1;
  private enabled = true;

  constructor(
    private readonly scene: Scene,
    private readonly material: Material,
    private readonly maxRegions = MAX_REGIONS,
  ) {}

  /** Parça ekle/değiştir (`null` siler). `id`: çağıranın benzersiz kimliği; `chunk`: chunk anahtarı. */
  setPiece(id: number, chunk: number, buf: Buffers | null): void {
    const old = this.pieces.get(id);
    if (!buf || buf.indices.length === 0) {
      if (!old) return;
      this.pieces.delete(id);
      this.touch(old.chunk, id, false);
      return;
    }
    this.pieces.set(id, { chunk, buf });
    this.touch(chunk, id, !old);
  }

  /**
   * Ayrıntılı çizilen (gizlenecek) parçalar. `kind` = kimliğin düşük biti (0 nesne, 1 arazi):
   * her sahip yalnızca kendi türünün kimliklerini yönetir.
   */
  setNear(next: ReadonlySet<number>, kind: number): void {
    for (const id of next) {
      if (this.near.has(id)) continue;
      this.near.add(id);
      this.markMask(id);
    }
    for (const id of [...this.near]) {
      if ((id & 1) !== kind || next.has(id)) continue;
      this.near.delete(id);
      this.markMask(id);
    }
  }

  setEnabled(on: boolean): void {
    this.enabled = on;
    for (const r of this.regions.values()) this.refreshEnabled(r);
  }

  /** `kind` verilirse yalnızca o türün parçalarını siler; yoksa hepsini. */
  clear(kind?: number): void {
    if (kind === undefined) {
      for (const r of this.regions.values()) r.mesh?.dispose();
      this.regions.clear();
      this.pieces.clear();
      this.near.clear();
      this.chunkSetRev++;
      return;
    }
    for (const id of [...this.pieces.keys()]) if ((id & 1) === kind) this.setPiece(id, 0, null);
    for (const id of [...this.near]) if ((id & 1) === kind) this.near.delete(id);
  }

  /** Bölge kurulumunu ve maske güncellemelerini bütçeye yayarak yürütür. */
  update(budgetMs: number): void {
    if (this.chunkSetRev !== this.sizeRev) this.resize();
    const t0 = performance.now();
    // Maskeler önce: yakın chunk'ın üst üste çizilmesi (çift çizim) en kötü görsel hata.
    let masks = 0;
    for (const r of this.regions.values()) {
      if (!r.maskDirty || r.dirty) continue;
      this.applyMask(r);
      if (++masks >= MASKS_PER_UPDATE) break;
    }
    let built = 0;
    for (const r of this.regions.values()) {
      if (!r.dirty) continue;
      if (built > 0 && performance.now() - t0 >= budgetMs) return;
      this.build(r);
      built++;
    }
  }

  /** Bekleyen (kurulmamış) bölge sayısı. */
  get dirtyCount(): number {
    let n = 0;
    for (const r of this.regions.values()) if (r.dirty) n++;
    return n;
  }

  stats(): FarStats {
    let regions = 0;
    let tris = 0;
    let dirty = 0;
    for (const r of this.regions.values()) {
      if (r.mesh) {
        regions++;
        tris += r.tris;
      }
      if (r.dirty) dirty++;
    }
    return { regions, pieces: this.pieces.size, tris, dirty };
  }

  dispose(): void {
    this.clear();
  }

  // ---- iç ----

  private touch(chunk: number, id: number, chunkSetChanged: boolean): void {
    if (chunkSetChanged) this.chunkSetRev++;
    const r = this.regions.get(regionOfChunk(chunk, this.size));
    if (r) {
      r.dirty = true;
      r.members.add(id);
    }
  }

  private markMask(id: number): void {
    const p = this.pieces.get(id);
    if (!p) return;
    const r = this.regions.get(regionOfChunk(p.chunk, this.size));
    if (r) r.maskDirty = true;
  }

  /** Dolu chunk kümesine göre bölge boyutunu yeniden seç; boyut değiştiyse tüm bölgeleri baştan kur. */
  private resize(): void {
    this.sizeRev = this.chunkSetRev;
    const size = pickRegionSize(new Set([...this.pieces.values()].map((p) => p.chunk)), this.maxRegions);
    const same = size === this.size && this.regions.size > 0;
    this.size = size;
    if (same) {
      // Boyut aynı: yalnızca yeni/eksik bölgeler.
      for (const [id, p] of this.pieces) {
        const r = this.ensureRegion(regionOfChunk(p.chunk, size));
        if (!r.members.has(id)) {
          r.members.add(id);
          r.dirty = true;
        }
      }
      this.pruneEmpty();
      return;
    }
    for (const r of this.regions.values()) r.mesh?.dispose();
    this.regions.clear();
    for (const [id, p] of this.pieces) {
      const r = this.ensureRegion(regionOfChunk(p.chunk, size));
      r.members.add(id);
    }
  }

  private ensureRegion(key: number): Region {
    let r = this.regions.get(key);
    if (!r) {
      r = { key, mesh: null, indices: new Uint32Array(0), ranges: new Map(), tris: 0, dirty: true, maskDirty: false, members: new Set() };
      this.regions.set(key, r);
    }
    return r;
  }

  private pruneEmpty(): void {
    for (const [k, r] of this.regions) {
      for (const id of r.members) if (!this.pieces.has(id)) r.members.delete(id);
      if (r.members.size === 0) {
        r.mesh?.dispose();
        this.regions.delete(k);
      }
    }
  }

  private build(r: Region): void {
    r.dirty = false;
    for (const id of r.members) if (!this.pieces.has(id)) r.members.delete(id);
    r.mesh?.dispose();
    r.mesh = null;
    if (r.members.size === 0) {
      this.regions.delete(r.key);
      return;
    }
    const parts = [...r.members].sort((a, b) => a - b).map((id) => ({ id, buf: this.pieces.get(id)!.buf }));
    const { buf, ranges } = concatBuffers(parts);
    r.ranges = ranges;
    r.indices = buf.indices;
    r.tris = buf.indices.length / 3;
    const mesh = new Mesh(`far_${r.key}`, this.scene);
    mesh.setVerticesData(VertexBuffer.PositionKind, buf.positions, false);
    mesh.setVerticesData(VertexBuffer.NormalKind, buf.normals, false);
    mesh.setVerticesData(VertexBuffer.UVKind, buf.uvs, false);
    mesh.setIndices(this.maskedIndices(r), null, true);
    mesh.material = this.material;
    mesh.receiveShadows = false;
    mesh.isPickable = false;
    mesh.freezeWorldMatrix();
    mesh.doNotSyncBoundingInfo = true;
    r.mesh = mesh;
    r.maskDirty = false;
    this.refreshEnabled(r);
  }

  /** Bölgenin tüm parçaları ayrıntılı çiziliyorsa bölge hiç çizilmez (boş çizim çağrısı yok). */
  private refreshEnabled(r: Region): void {
    if (!r.mesh) return;
    let all = r.members.size > 0;
    if (all) {
      for (const id of r.members) {
        if (!this.near.has(id)) {
          all = false;
          break;
        }
      }
    }
    r.mesh.setEnabled(this.enabled && !all);
  }

  private maskedIndices(r: Region): Uint32Array {
    const hide: number[] = [];
    for (const id of this.near) if (r.ranges.has(id)) hide.push(id);
    return hide.length ? maskRanges(r.indices, r.ranges, hide) : r.indices;
  }

  private applyMask(r: Region): void {
    r.maskDirty = false;
    r.mesh?.updateIndices(this.maskedIndices(r));
    this.refreshEnabled(r);
  }
}
