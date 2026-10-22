import type { Mesh as GeoMesh } from "@minik/geo";
import type { ObjectXform } from "./coords";
import { decimateToTarget } from "./decimate";
import { mergeItems, type MergeItem } from "./merge";

/**
 * Birleştirme işi (saf, Babylon'suz): Web Worker ile eşzamanlı yedek aynı işlevi çalıştırır.
 * Mesh'ler bir kez kayıt edilir (`MeshRegistry`), iş yalnızca (uid, mesh kimliği, dönüşüm) taşır:
 * kare başına ana iş parçacığı kopyası küçük kalır (docs/00 §7.7 "yeniden birleştirme worker'da").
 */

export interface MeshData {
  positions: Float32Array;
  normals: Float32Array;
  uvs: Float32Array;
  indices: Uint32Array;
}

export class MeshRegistry {
  private readonly meshes = new Map<number, MeshData>();

  set(id: number, m: MeshData): void {
    this.meshes.set(id, m);
  }

  has(id: number): boolean {
    return this.meshes.has(id);
  }

  get(id: number): MeshData | undefined {
    return this.meshes.get(id);
  }

  get size(): number {
    return this.meshes.size;
  }
}

/** Düz taşınan öğeler: uid, mesh kimliği, dönüşüm (9 sayı: x y z cos sin sx sy sz yaw). */
export interface MergeJob {
  id: number;
  /** İşi veren tarafın etiketi (chunk anahtarı, sürüm, ayrıntı); olduğu gibi geri döner. */
  tag: { key: number; version: number; lod: number };
  uids: Int32Array;
  meshIds: Int32Array;
  xf: Float64Array;
  /** > 0: köşe kümeleme hücresi (m); uzak katman parçası. */
  decimate: number;
  /** > 0: sadeleştirilmiş parçanın üçgen üst sınırı (hücre gerekirse büyür). */
  maxTris: number;
}

export interface MergeResult {
  id: number;
  tag: MergeJob["tag"];
  positions: Float32Array;
  normals: Float32Array;
  uvs: Float32Array;
  indices: Uint32Array;
  /** Düz aralıklar: [uid, ilk indeks, sayı, ...] (sadeleştirilmiş parçada boş). */
  ranges: Int32Array;
  tris: number;
  /** En yüksek nokta (m); chunk görüş kutusu için. */
  maxY: number;
  /** Eksik mesh kimlikleri yüzünden atlanan öğe sayısı. */
  missing: number;
}

export function packJob(id: number, tag: MergeJob["tag"], items: ReadonlyArray<{ uid: number; meshId: number; xf: ObjectXform }>, decimate: number, maxTris = 0): MergeJob {
  const n = items.length;
  const uids = new Int32Array(n);
  const meshIds = new Int32Array(n);
  const xf = new Float64Array(n * 9);
  for (let i = 0; i < n; i++) {
    const it = items[i]!;
    uids[i] = it.uid;
    meshIds[i] = it.meshId;
    const x = it.xf;
    const o = i * 9;
    xf[o] = x.x;
    xf[o + 1] = x.y;
    xf[o + 2] = x.z;
    xf[o + 3] = x.cos;
    xf[o + 4] = x.sin;
    xf[o + 5] = x.sx;
    xf[o + 6] = x.sy;
    xf[o + 7] = x.sz;
    xf[o + 8] = x.yawRad;
  }
  return { id, tag, uids, meshIds, xf, decimate, maxTris };
}

export function runMergeJob(reg: MeshRegistry, job: MergeJob): MergeResult {
  const items: MergeItem[] = [];
  let missing = 0;
  for (let i = 0; i < job.uids.length; i++) {
    const m = reg.get(job.meshIds[i]!);
    if (!m) {
      missing++;
      continue;
    }
    const o = i * 9;
    const xf: ObjectXform = { x: job.xf[o]!, y: job.xf[o + 1]!, z: job.xf[o + 2]!, cos: job.xf[o + 3]!, sin: job.xf[o + 4]!, sx: job.xf[o + 5]!, sy: job.xf[o + 6]!, sz: job.xf[o + 7]!, yawRad: job.xf[o + 8]! };
    items.push({ uid: job.uids[i]!, mesh: m as unknown as GeoMesh, xf });
  }
  const merged = mergeItems(items);
  let maxY = 0;
  for (let i = 1; i < merged.positions.length; i += 3) if (merged.positions[i]! > maxY) maxY = merged.positions[i]!;
  if (job.decimate > 0) {
    const d = decimateToTarget(merged, job.decimate, job.maxTris);
    return { id: job.id, tag: job.tag, positions: d.positions, normals: d.normals, uvs: d.uvs, indices: d.indices, ranges: new Int32Array(0), tris: d.indices.length / 3, maxY, missing };
  }
  const ranges = new Int32Array(merged.ranges.size * 3);
  let k = 0;
  for (const [uid, [start, len]] of merged.ranges) {
    ranges[k++] = uid;
    ranges[k++] = start;
    ranges[k++] = len;
  }
  return { id: job.id, tag: job.tag, positions: merged.positions, normals: merged.normals, uvs: merged.uvs, indices: merged.indices, ranges, tris: merged.tris, maxY, missing };
}

export function rangesToMap(flat: Int32Array): Map<number, [number, number]> {
  const out = new Map<number, [number, number]>();
  for (let i = 0; i + 2 < flat.length; i += 3) out.set(flat[i]!, [flat[i + 1]!, flat[i + 2]!]);
  return out;
}

/** Worker ileti protokolü. */
export type MergeMessage = { type: "mesh"; id: number; data: MeshData } | { type: "job"; job: MergeJob };
export type MergeReply = { type: "result"; result: MergeResult } | { type: "error"; id: number; error: string };

/** Worker tarafı işleyici: ileti -> (yanıt, devredilecek tamponlar) ya da null. */
export function createMergeHandler(): (msg: MergeMessage) => { reply: MergeReply; transfer: ArrayBuffer[] } | null {
  const reg = new MeshRegistry();
  return (msg) => {
    if (msg.type === "mesh") {
      reg.set(msg.id, msg.data);
      return null;
    }
    try {
      const result = runMergeJob(reg, msg.job);
      const transfer = [result.positions.buffer, result.normals.buffer, result.uvs.buffer, result.indices.buffer, result.ranges.buffer] as ArrayBuffer[];
      return { reply: { type: "result", result }, transfer };
    } catch (e) {
      return { reply: { type: "error", id: msg.job.id, error: String((e as Error)?.message ?? e) }, transfer: [] };
    }
  };
}
