import type { Mesh as GeoMesh } from "@minik/geo";
import type { ObjectXform } from "./coords";

/**
 * Chunk birleştirme (saf): her nesnenin reçete mesh'i dönüşümüyle tek tampona kopyalanır.
 *
 * Sarım: geo kiti sağ el kuralıyla "dıştan bakışta saat yönü tersi" üretir (geo-studio sağ el
 * sahnesidir). Oyun sahnesi sol eldir; aynı sayılar sol elde aynalanmış sarım verir. Koordinatlar
 * DEĞİŞTİRİLMEZ (çarpışma kutuları ve ayak izi core'da bu sayılarla türetildi), yalnızca üçgenin
 * ikinci ve üçüncü indeksi takas edilir.
 *
 * Her nesnenin indeks aralığı tutulur: seçili/taşınan nesne yeniden birleştirme beklemeden
 * aralığı dejenere edilerek gizlenir (docs/37 §3.3 "canlı nesne").
 */

export interface MergeItem {
  uid: number;
  mesh: GeoMesh;
  xf: ObjectXform;
}

export interface Merged {
  positions: Float32Array;
  normals: Float32Array;
  uvs: Float32Array;
  indices: Uint32Array;
  /** uid -> [ilk indeks, indeks sayısı] */
  ranges: Map<number, [number, number]>;
  tris: number;
}

export function mergeItems(items: readonly MergeItem[]): Merged {
  let nv = 0;
  let ni = 0;
  for (const it of items) {
    nv += it.mesh.positions.length / 3;
    ni += it.mesh.indices.length;
  }
  const positions = new Float32Array(nv * 3);
  const normals = new Float32Array(nv * 3);
  const uvs = new Float32Array(nv * 2);
  const indices = new Uint32Array(ni);
  const ranges = new Map<number, [number, number]>();
  let ov = 0;
  let oi = 0;
  for (const { uid, mesh, xf } of items) {
    const p = mesh.positions;
    const n = mesh.normals;
    const uniform = xf.sx === xf.sy && xf.sy === xf.sz;
    const count = p.length / 3;
    for (let i = 0; i < count; i++) {
      const s = i * 3;
      const d = (ov + i) * 3;
      const x = p[s]! * xf.sx;
      const z = p[s + 2]! * xf.sz;
      positions[d] = xf.x + x * xf.cos + z * xf.sin;
      positions[d + 1] = xf.y + p[s + 1]! * xf.sy;
      positions[d + 2] = xf.z + z * xf.cos - x * xf.sin;
      // Normal: ters-devrik ölçek (1/s), sonra yaw; tekdüze ölçekte boy korunur.
      let nx = n[s]!;
      let ny = n[s + 1]!;
      let nz = n[s + 2]!;
      if (!uniform) {
        nx /= xf.sx;
        ny /= xf.sy;
        nz /= xf.sz;
        const l = Math.hypot(nx, ny, nz) || 1;
        nx /= l;
        ny /= l;
        nz /= l;
      }
      normals[d] = nx * xf.cos + nz * xf.sin;
      normals[d + 1] = ny;
      normals[d + 2] = nz * xf.cos - nx * xf.sin;
    }
    uvs.set(mesh.uvs, ov * 2);
    const src = mesh.indices;
    for (let t = 0; t < src.length; t += 3) {
      indices[oi + t] = src[t]! + ov;
      indices[oi + t + 1] = src[t + 2]! + ov;
      indices[oi + t + 2] = src[t + 1]! + ov;
    }
    ranges.set(uid, [oi, src.length]);
    ov += count;
    oi += src.length;
  }
  return { positions, normals, uvs, indices, ranges, tris: ni / 3 };
}

/** Tekil mesh için sol el sarımı (indeks kopyası); mesh başına önbellekli. */
const flipped = new WeakMap<GeoMesh, Uint32Array>();
export function flippedIndices(mesh: GeoMesh): Uint32Array {
  const hit = flipped.get(mesh);
  if (hit) return hit;
  const src = mesh.indices;
  const out = new Uint32Array(src.length);
  for (let t = 0; t < src.length; t += 3) {
    out[t] = src[t]!;
    out[t + 1] = src[t + 2]!;
    out[t + 2] = src[t + 1]!;
  }
  flipped.set(mesh, out);
  return out;
}

/** Gizli nesnelerin aralıklarını dejenere eder (kopya döner; özgün dizi korunur). */
export function maskRanges(indices: Uint32Array, ranges: ReadonlyMap<number, [number, number]>, hidden: Iterable<number>): Uint32Array {
  const out = indices.slice();
  for (const uid of hidden) {
    const r = ranges.get(uid);
    if (!r) continue;
    out.fill(out[r[0]] ?? 0, r[0], r[0] + r[1]);
  }
  return out;
}
