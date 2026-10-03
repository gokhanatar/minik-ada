import type { IslandObjectTuple } from "@minik/schema";

/**
 * Yaratım örnekleme (saf): adadaki yaratım kopyaları yaratım kimliğine göre gruplanır; her grup
 * tek pişmiş mesh'in örnekleridir (thin instance). Çizim çağrısı = grup başına 1 (statik küme)
 * + hareketli düğüm başına 1; kopya sayısı çizim çağrısını artırmaz (plan §4.9).
 */

const M_PER_U = 1 / 16;
const DEG = Math.PI / 180;

/** Görünür yaratım kopyaları: kimlik -> kayıtlar (gizli/seçili olanlar hariç), kimlik sırasıyla. */
export function groupCreations(objects: readonly IslandObjectTuple[], hidden: ReadonlySet<number> = new Set()): Map<number, IslandObjectTuple[]> {
  const out = new Map<number, IslandObjectTuple[]>();
  for (const t of objects) {
    if (t[1] >= 0 || hidden.has(t[0])) continue;
    const id = -t[1];
    let g = out.get(id);
    if (!g) {
      g = [];
      out.set(id, g);
    }
    g.push(t);
  }
  return new Map([...out].sort((a, b) => a[0] - b[0]));
}

/**
 * Babylon satır vektörü düzeninde 4x4 (m[12..14] öteleme): ölçek -> yaw -> öteleme.
 * Babylon sol el `RotationY` core yaw formülüyle aynıdır (x' = x cos + z sin).
 */
export function trsMatrix(out: Float32Array, o: number, pos: readonly number[], yawDeg: number, scale: readonly number[] = [1, 1, 1]): void {
  const c = Math.cos(yawDeg * DEG);
  const s = Math.sin(yawDeg * DEG);
  const [sx, sy, sz] = [scale[0] ?? 1, scale[1] ?? 1, scale[2] ?? 1];
  out[o] = sx * c;
  out[o + 1] = 0;
  out[o + 2] = -sx * s;
  out[o + 3] = 0;
  out[o + 4] = 0;
  out[o + 5] = sy;
  out[o + 6] = 0;
  out[o + 7] = 0;
  out[o + 8] = sz * s;
  out[o + 9] = 0;
  out[o + 10] = sz * c;
  out[o + 11] = 0;
  out[o + 12] = pos[0] ?? 0;
  out[o + 13] = pos[1] ?? 0;
  out[o + 14] = pos[2] ?? 0;
  out[o + 15] = 1;
}

/** Ada kaydı -> örnek matrisi (U -> m, çeyrek ölçek). */
export function tupleMatrix(out: Float32Array, o: number, t: IslandObjectTuple): void {
  trsMatrix(out, o, [t[2] * M_PER_U, t[3] * M_PER_U, t[4] * M_PER_U], t[5], [t[7] / 4, t[8] / 4, t[9] / 4]);
}

/** out = a * b (satır vektörü: önce a, sonra b uygulanır). */
export function mulMatrix(out: Float32Array, o: number, a: ArrayLike<number>, ao: number, b: ArrayLike<number>, bo: number): void {
  for (let r = 0; r < 4; r++) {
    for (let c = 0; c < 4; c++) {
      let v = 0;
      for (let k = 0; k < 4; k++) v += a[ao + r * 4 + k]! * b[bo + k * 4 + c]!;
      out[o + r * 4 + c] = v;
    }
  }
}

/** Satır vektörüyle nokta dönüşümü (test ve sınır hesabı). */
export function applyMatrix(m: ArrayLike<number>, o: number, p: readonly number[]): [number, number, number] {
  const [x, y, z] = [p[0]!, p[1]!, p[2]!];
  return [x * m[o]! + y * m[o + 4]! + z * m[o + 8]! + m[o + 12]!, x * m[o + 1]! + y * m[o + 5]! + z * m[o + 9]! + m[o + 13]!, x * m[o + 2]! + y * m[o + 6]! + z * m[o + 10]! + m[o + 14]!];
}

export interface DrawPlan {
  /** Görünür yaratım türü (grup) sayısı. */
  groups: number;
  instances: number;
  /** Statik küme çizimleri (grup başına 1). */
  staticDraws: number;
  /** Hareketli düğüm çizimleri (grup başına düğüm sayısı kadar). */
  movingDraws: number;
  drawCalls: number;
}

/** Ana geçiş çizim çağrısı planı (LOD0). Pişmemiş grup çizilmez. */
export function drawPlan(groups: ReadonlyMap<number, readonly IslandObjectTuple[]>, movingOf: (id: number) => number | undefined): DrawPlan {
  let g = 0;
  let inst = 0;
  let moving = 0;
  for (const [id, list] of groups) {
    const m = movingOf(id);
    if (m === undefined || list.length === 0) continue;
    g++;
    inst += list.length;
    moving += m;
  }
  return { groups: g, instances: inst, staticDraws: g, movingDraws: moving, drawCalls: g + moving };
}
