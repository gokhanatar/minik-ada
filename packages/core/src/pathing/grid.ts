/**
 * Yol bulma ızgarası (docs/20 §3.4). Saf veri: yalnızca tamsayılar ve tipli diziler; DOM,
 * durum ağacı ve içerik bilmez. Bu yüzden `path.worker`'a aktarılabilir (docs/46 §3.6).
 *
 * Izgara türetilmiş bir indekstir (kaydedilmez). Hücre maliyeti 0 = yürünemez. Parsel başına
 * `parcelVer` tutulur: hücre değişince yalnızca o parselin sürümü artar; yol önbelleği bu
 * sürümlerle geçersizleşir (kirli bölge yenileme).
 */

export const PARCEL_CELLS = 8;

/** Hücre maliyetleri (docs/20 §3.4, §8). */
export const COST = {
  BLOCKED: 0,
  PATH: 12,
  GRASS: 16,
  SAND: 20,
  PLANT: 24,
  RAMP: 8,
} as const;

/** En ucuz yürünebilir hücre: sezgisel bununla ölçeklenir (kabul edilebilirlik). */
export const MIN_COST = COST.PATH;

/** Adım uzunluğu (U): düz 16, çapraz ~16 x 1,414. */
export const STEP_U = 16;
export const DIAG_U = 23;

export interface GridBounds {
  /** Parsel aralığı (dahil). 1.0: -3..2 (48 x 48 hücre). */
  px0: number;
  px1: number;
  pz0: number;
  pz1: number;
}

export const BOUNDS_1_0: GridBounds = { px0: -3, px1: 2, pz0: -3, pz1: 2 };

export interface NavGrid {
  /** En küçük hücre koordinatı. */
  readonly x0: number;
  readonly z0: number;
  readonly w: number;
  readonly h: number;
  readonly cost: Uint8Array;
  readonly px0: number;
  readonly pz0: number;
  readonly pw: number;
  readonly ph: number;
  readonly parcelVer: Uint32Array;
  /** Arazi seviyesi (-1..3) ve rampa kodu (0 yok, 1 K, 2 D, 3 G, 4 B; docs/17 §3.3, §3.7). */
  readonly level: Int8Array;
  readonly ramp: Uint8Array;
  /** Herhangi bir hücre değişince artar (ulaşılamaz önbellek kayıtları için). */
  version: number;
}

export type Cell = readonly [cx: number, cz: number];

export function createGrid(bounds: GridBounds = BOUNDS_1_0): NavGrid {
  const pw = bounds.px1 - bounds.px0 + 1;
  const ph = bounds.pz1 - bounds.pz0 + 1;
  const w = pw * PARCEL_CELLS;
  const h = ph * PARCEL_CELLS;
  return {
    x0: bounds.px0 * PARCEL_CELLS,
    z0: bounds.pz0 * PARCEL_CELLS,
    w,
    h,
    cost: new Uint8Array(w * h),
    px0: bounds.px0,
    pz0: bounds.pz0,
    pw,
    ph,
    parcelVer: new Uint32Array(pw * ph),
    level: new Int8Array(w * h),
    ramp: new Uint8Array(w * h),
    version: 0,
  };
}

/** Dünya hücresi -> ızgara indeksi; ızgara dışıysa -1. */
export function cellIx(g: NavGrid, cx: number, cz: number): number {
  const x = cx - g.x0;
  const z = cz - g.z0;
  if (x < 0 || z < 0 || x >= g.w || z >= g.h) return -1;
  return z * g.w + x;
}

export function cellXZ(g: NavGrid, ix: number): [number, number] {
  return [(ix % g.w) + g.x0, Math.floor(ix / g.w) + g.z0];
}

export function walkable(g: NavGrid, ix: number): boolean {
  return ix >= 0 && g.cost[ix]! > 0;
}

export function walkableAt(g: NavGrid, cx: number, cz: number): boolean {
  return walkable(g, cellIx(g, cx, cz));
}

/** Indeksin bulunduğu parselin `parcelVer` indeksi. */
export function parcelSlot(g: NavGrid, ix: number): number {
  const x = ix % g.w;
  const z = Math.floor(ix / g.w);
  return Math.floor(z / PARCEL_CELLS) * g.pw + Math.floor(x / PARCEL_CELLS);
}

/** Maliyeti yazar; değiştiyse parsel ve ızgara sürümü artar. Değişip değişmediğini döndürür. */
export function setCost(g: NavGrid, ix: number, cost: number): boolean {
  const c = Math.max(0, Math.min(255, cost | 0));
  if (g.cost[ix] === c) return false;
  g.cost[ix] = c;
  const p = parcelSlot(g, ix);
  g.parcelVer[p] = (g.parcelVer[p]! + 1) >>> 0;
  g.version++;
  return true;
}

/** Arazi seviyesi/rampa yazar (arazi kancası); değiştiyse sürümler artar. */
export function setTerrainCell(g: NavGrid, ix: number, level: number, ramp: number): boolean {
  if (g.level[ix] === level && g.ramp[ix] === ramp) return false;
  g.level[ix] = level;
  g.ramp[ix] = ramp;
  const p = parcelSlot(g, ix);
  g.parcelVer[p] = (g.parcelVer[p]! + 1) >>> 0;
  g.version++;
  return true;
}

const RAMP_D: ReadonlyArray<readonly [number, number]> = [
  [0, 0],
  [0, -1],
  [1, 0],
  [0, 1],
  [-1, 0],
];

/**
 * Yükseklik geçişi (docs/17 §3.7): aynı seviye serbest; fark 1 yalnızca rampanın ekseni boyunca
 * (alt hücre o yöne çıkan rampa); rampaya yandan giriş yok; çapraz adımda dört hücre aynı seviye ve rampasız.
 */
export function heightStep(g: NavGrid, a: number, b: number, dx: number, dz: number): boolean {
  const la = g.level[a]!;
  const lb = g.level[b]!;
  const ra = g.ramp[a]!;
  const rb = g.ramp[b]!;
  if (dx !== 0 && dz !== 0) {
    if (ra || rb || la !== lb) return false;
    const ax = a % g.w;
    const az = (a / g.w) | 0;
    const s1 = az * g.w + ax + dx;
    const s2 = (az + dz) * g.w + ax;
    return !g.ramp[s1] && !g.ramp[s2] && g.level[s1] === la && g.level[s2] === la;
  }
  if (!ra && !rb) return la === lb;
  if (ra) {
    const [rx, rz] = RAMP_D[ra]!;
    if (dx === rx && dz === rz) return rb ? false : lb === la + 1;
    if (dx === -rx && dz === -rz) return rb ? rb === ra && lb === la - 1 : lb === la;
    return false;
  }
  const [rx, rz] = RAMP_D[rb]!;
  if (dx === rx && dz === rz) return la === lb;
  if (dx === -rx && dz === -rz) return la === lb + 1;
  return false;
}

/** Çapraz adım maliyeti: x 1,414 (16 -> 23, 12 -> 17, 24 -> 34). */
export const diagCost = (c: number) => (c * 181 + 64) >> 7;

/** Oktil uzaklık x en ucuz hücre maliyeti (docs/20 §3.4 sezgisel). */
export function octile(ax: number, az: number, bx: number, bz: number): number {
  const dx = Math.abs(ax - bx);
  const dz = Math.abs(az - bz);
  const lo = Math.min(dx, dz);
  return MIN_COST * (Math.max(dx, dz) - lo) + diagCost(MIN_COST) * lo;
}

/** 8 komşu: önce düz, sonra çapraz (sıra sabit -> belirleyici sonuç). */
export const DIRS: ReadonlyArray<readonly [number, number]> = [
  [1, 0],
  [-1, 0],
  [0, 1],
  [0, -1],
  [1, 1],
  [1, -1],
  [-1, 1],
  [-1, -1],
];

/** `a` -> `a + d` adımına izin var mı: hedef yürünebilir, çaprazda iki dik komşu da (köşe kesme yok). */
export function canStep(g: NavGrid, ax: number, az: number, dx: number, dz: number): boolean {
  if (!walkableAt(g, ax + dx, az + dz)) return false;
  if (dx !== 0 && dz !== 0 && !(walkableAt(g, ax + dx, az) && walkableAt(g, ax, az + dz))) return false;
  const a = cellIx(g, ax, az);
  return a < 0 || heightStep(g, a, cellIx(g, ax + dx, az + dz), dx, dz);
}
