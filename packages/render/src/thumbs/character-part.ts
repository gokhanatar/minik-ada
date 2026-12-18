import { AB_PER_M, compileOutfit, SLOTS, type PartDef as CharPartDef, type Slot } from "@minik/character";
import type { Mesh as GeoMesh } from "@minik/geo";

/**
 * Mesh for a character part thumbnail: the part is dressed and compiled on its own, and only that slot's
 * parts are kept (skin and underwear are dropped). Character data is in ab units and right-handed; since
 * geo winding is right-handed too, it is only scaled to meters. A part that fails to compile gives null.
 */
export function characterPartMesh(def: CharPartDef): GeoMesh | null {
  if (!(SLOTS as readonly string[]).includes(def.slot)) return null;
  let cm;
  try {
    cm = compileOutfit({ parts: { [def.slot]: def } as Partial<Record<Slot, CharPartDef>>, detail: 0 });
  } catch {
    return null;
  }
  const pieces = cm.pieces.filter((p) => p.slot === def.slot);
  if (pieces.length === 0) return null;
  const used = new Map<number, number>();
  const idx: number[] = [];
  for (const p of pieces) {
    for (let t = p.triStart; t < p.triEnd; t++) {
      for (let k = 0; k < 3; k++) {
        const v = cm.indices[t * 3 + k]!;
        let nv = used.get(v);
        if (nv === undefined) {
          nv = used.size;
          used.set(v, nv);
        }
        idx.push(nv);
      }
    }
  }
  if (idx.length === 0) return null;
  const n = used.size;
  const positions = new Float32Array(n * 3);
  const normals = new Float32Array(n * 3);
  const uvs = new Float32Array(n * 2);
  const s = 1 / AB_PER_M;
  for (const [v, nv] of used) {
    for (let k = 0; k < 3; k++) {
      positions[nv * 3 + k] = cm.positions[v * 3 + k]! * s;
      normals[nv * 3 + k] = cm.normals[v * 3 + k]!;
    }
    uvs[nv * 2] = cm.uvs[v * 2]!;
    uvs[nv * 2 + 1] = cm.uvs[v * 2 + 1]!;
  }
  return { positions, normals, uvs, indices: new Uint32Array(idx), marks: [], bevelMin: Infinity };
}
