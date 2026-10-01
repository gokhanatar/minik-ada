import { Mesh, VertexData, type Material, type Scene } from "@babylonjs/core";
import { terrainOf } from "@minik/core";
import { PARCEL_CELLS, type Island } from "@minik/schema";
import type { Bounds } from "../camera/rig";
import { buildChunkGeometry, quad, SEA_BOTTOM, SEA_FLOOR_UV, STEP_M, WATER_UV, WATER_Y, type Buf, type UV } from "./terrain-mesh";

/**
 * Arazi görünümü (docs/17 §3.10): parsel (chunk) başına bir mesh + ortak su düzlemi; eski
 * düz `IslandView`in yerine geçer (dış kenar duvarları ve su dahil). Durum değişince yalnızca
 * chunk nesnesi değişen parseller ve sınır komşuları yeniden kurulur. Birim: metre.
 */

const S = PARCEL_CELLS;

function toVertexData(b: Buf): VertexData {
  const vd = new VertexData();
  vd.positions = b.pos;
  vd.normals = b.nrm;
  vd.uvs = b.uv;
  vd.indices = Array.from({ length: b.pos.length / 3 }, (_, i) => i);
  return vd;
}

export class TerrainView {
  private readonly chunks = new Map<string, Mesh>();
  /** Parsel -> mesh'i kurarken kullanılan chunk nesnesi (kimlik karşılaştırması). */
  private readonly built = new Map<string, unknown>();
  private lastTerrain: Island["terrain"] | null = null;
  private lastParcels: Island["parcels"] | null = null;
  private lastIsland: Island | null = null;
  private water: Mesh | null = null;
  private seaFloor: Mesh | null = null;
  private readonly waterMaterial: Material;
  bounds: Bounds = { minX: -8, maxX: 8, minZ: -8, maxZ: 8, radius: 12 };
  /** Son güncellemede yeniden kurulan chunk sayısı (geliştirici menüsü). */
  lastRebuilt = 0;

  constructor(
    private readonly scene: Scene,
    private readonly material: Material,
  ) {
    // Sığ su saydamlığı: taban boyası suyun altından görünür (docs/17 §3.5).
    const wm = material.clone("terrain-water") ?? material;
    wm.alpha = 0.72;
    this.waterMaterial = wm;
  }

  /** Tam kurulum (ilk açılış). */
  build(island: Island): void {
    this.lastParcels = null;
    this.update(island);
  }

  /** Değişen chunk'ları (ve sınır komşularını) yeniden kurar; değişiklik yoksa iş yapmaz. */
  update(island: Island): void {
    if (island.terrain === this.lastTerrain && island.parcels === this.lastParcels) {
      this.lastIsland = island;
      return;
    }
    const t = terrainOf(island);
    const open = island.parcels.map((p) => [p.px, p.pz] as const);
    const openKeys = new Set(open.map(([x, z]) => `${x},${z}`));
    const chunkOf = new Map<string, unknown>(island.terrain.map((c) => [`${c.px},${c.pz}`, c]));
    const dirty = new Set<string>();
    if (island.parcels !== this.lastParcels) {
      for (const m of this.chunks.values()) m.dispose();
      this.chunks.clear();
      this.built.clear();
      for (const k of openKeys) dirty.add(k);
      this.computeBounds(island);
    } else {
      for (const [px, pz] of open) {
        if (this.built.get(`${px},${pz}`) === chunkOf.get(`${px},${pz}`)) continue;
        // Kenar duvarı ve pah komşuya bakar: sınırdaki 8 komşu da kirlenir.
        for (let dx = -1; dx <= 1; dx++) {
          for (let dz = -1; dz <= 1; dz++) if (openKeys.has(`${px + dx},${pz + dz}`)) dirty.add(`${px + dx},${pz + dz}`);
        }
      }
    }
    for (const k of dirty) {
      const [px, pz] = k.split(",").map(Number) as [number, number];
      this.chunks.get(k)?.dispose();
      this.chunks.set(k, this.makeMesh(`terrain:${k}`, buildChunkGeometry(t, px, pz)));
    }
    for (const [px, pz] of open) this.built.set(`${px},${pz}`, chunkOf.get(`${px},${pz}`));
    this.lastRebuilt = dirty.size;
    this.lastTerrain = island.terrain;
    this.lastParcels = island.parcels;
    this.lastIsland = island;
    this.ensureWater();
  }

  /** Hücre üst yüzey yüksekliği (m); kamera odak yüksekliği için. */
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

  /** Tek su düzlemi (ada içi gölet ve deniz aynı düzlemde, docs/17 §3.5) + koyu deniz tabanı. */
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
