import { PARCEL_CELLS, type Island, type SaveRoot } from "@minik/schema";

/**
 * Arazi okuma modeli (docs/17 §4, docs/47 §4.2.6): chunk kodlaması ve hücre sorguları.
 * Hem arazi sistemi (yazma) hem yerleştirme doğrulayıcı (okuma) kullanır; sistemler
 * birbirini içe aktaramadığı için ortak katmanda durur (shared/progression ile aynı desen).
 *
 * Kayıt biçimi parsel başına bir `TerrainChunk`: 64 hücre, `i = lz * 8 + lx`.
 * - `height`: hücre başına 3 bit (seviye + 1, 0..4), LSB önce paketli, 24 bayt base64.
 * - `paint`: hücre başına 1 bayt (taban | üst << 4), (sayı, değer) çiftleriyle RLE + base64.
 * - `ramps`: `(hücre << 2) | yön` (0 K, 1 D, 2 G, 3 B), artan sıralı; rampa yoksa alan yok.
 * Chunk'ı olmayan açık parsel varsayılandır (seviye 0, çim). Kapalı parsel ve alan dışı denizdir.
 */

export type TerrainChunk = Island["terrain"][number];

/** 1 seviye = 8 U = 0.5 m (docs/17 K8). */
export const TERRAIN_STEP_U = 8;
export const WATER_SURFACE_U = -4;
export const WATER_FLOOR_U = -8;
export const LEVEL_WATER = -1;
export const LEVEL_MAX = 3;
export const CHUNK_CELLS = PARCEL_CELLS * PARCEL_CELLS;

/** Rampa çıkış yönü kodları (docs/17 §4: 0 yok, 1 K, 2 D, 3 G, 4 B). x = doğu, z = güney (docs/47 §3.1). */
export const RAMP_NONE = 0;
export const RAMP_N = 1;
export const RAMP_E = 2;
export const RAMP_S = 3;
export const RAMP_W = 4;
export const RAMP_STEP: readonly (readonly [number, number])[] = [
  [0, 0],
  [0, -1],
  [1, 0],
  [0, 1],
  [-1, 0],
];

/** Boya tabloları: indeks kayda yazılır, kimlik sabit kalır (yalnızca sona eklenir). */
export const PAINT_BASE_IDS = [
  "paint.base.grass",
  "paint.base.drygrass",
  "paint.base.sand",
  "paint.base.soil",
  "paint.base.rock",
  "paint.base.gravel",
  "paint.base.moss",
  "paint.base.snow",
] as const;
export const PAINT_OVER_IDS = [null, "paint.over.path", "paint.over.flowers", "paint.over.leaves", "paint.over.pebbles"] as const;
/** Taban boya taşma önceliği, indeks sırasıyla (yüksek baskın): kar > yosun > çim > kuru çim > toprak > çakıl > kum > kaya. */
export const PAINT_BASE_PRIORITY: readonly number[] = [5, 4, 1, 3, 0, 2, 6, 7];

export const paintByte = (base: number, over: number) => (base & 15) | ((over & 15) << 4);
export const paintBase = (b: number) => b & 15;
export const paintOver = (b: number) => (b >> 4) & 15;

const B64 = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/";
const B64_INV = (() => {
  const t = new Int16Array(128).fill(-1);
  for (let i = 0; i < 64; i++) t[B64.charCodeAt(i)] = i;
  return t;
})();

export function toBase64(bytes: ArrayLike<number>): string {
  let out = "";
  for (let i = 0; i < bytes.length; i += 3) {
    const a = bytes[i]!;
    const b = i + 1 < bytes.length ? bytes[i + 1]! : 0;
    const c = i + 2 < bytes.length ? bytes[i + 2]! : 0;
    const n = (a << 16) | (b << 8) | c;
    out += B64[(n >> 18) & 63]! + B64[(n >> 12) & 63]!;
    out += i + 1 < bytes.length ? B64[(n >> 6) & 63]! : "=";
    out += i + 2 < bytes.length ? B64[n & 63]! : "=";
  }
  return out;
}

/** Kanonik olmayan girdi (yanlış dolgu, artık bit) null döner: gidiş-dönüş bayt-eşit kalsın. */
export function fromBase64(s: string): Uint8Array | null {
  if (s.length % 4 !== 0) return null;
  const pad = s.endsWith("==") ? 2 : s.endsWith("=") ? 1 : 0;
  const out = new Uint8Array((s.length / 4) * 3 - pad);
  let o = 0;
  for (let i = 0; i < s.length; i += 4) {
    const v: number[] = [];
    for (let k = 0; k < 4; k++) {
      const ch = s.charCodeAt(i + k);
      if (ch === 61 && i + 4 === s.length && k >= 4 - pad) {
        v.push(0);
        continue;
      }
      const d = ch < 128 ? B64_INV[ch]! : -1;
      if (d < 0) return null;
      v.push(d);
    }
    const n = (v[0]! << 18) | (v[1]! << 12) | (v[2]! << 6) | v[3]!;
    out[o++] = (n >> 16) & 255;
    if (o < out.length) out[o++] = (n >> 8) & 255;
    if (o < out.length) out[o++] = n & 255;
  }
  return toBase64(out) === s ? out : null;
}

/** Çözülmüş chunk: seviye -1..3, boya baytı, rampa kodu. `repaired`: bozuk değer varsayılana çekildi. */
export interface ChunkCells {
  readonly h: Int8Array;
  readonly paint: Uint8Array;
  readonly ramp: Uint8Array;
  readonly repaired: boolean;
}

export function emptyCells(): { h: Int8Array; paint: Uint8Array; ramp: Uint8Array } {
  return { h: new Int8Array(CHUNK_CELLS), paint: new Uint8Array(CHUNK_CELLS), ramp: new Uint8Array(CHUNK_CELLS) };
}

export function encodeHeights(h: ArrayLike<number>): string {
  const bytes = new Uint8Array((CHUNK_CELLS * 3) / 8);
  for (let i = 0; i < CHUNK_CELLS; i++) {
    const v = (h[i]! + 1) & 7;
    for (let b = 0; b < 3; b++) if (v & (1 << b)) bytes[(i * 3 + b) >> 3]! |= 1 << ((i * 3 + b) & 7);
  }
  return toBase64(bytes);
}

/** Aralık dışı değer (5..7) seviye 0'a çekilir (docs/17 §5). */
export function decodeHeights(s: string): { h: Int8Array; repaired: boolean } | null {
  const bytes = fromBase64(s);
  if (!bytes || bytes.length !== (CHUNK_CELLS * 3) / 8) return null;
  const h = new Int8Array(CHUNK_CELLS);
  let repaired = false;
  for (let i = 0; i < CHUNK_CELLS; i++) {
    let v = 0;
    for (let b = 0; b < 3; b++) if (bytes[(i * 3 + b) >> 3]! & (1 << ((i * 3 + b) & 7))) v |= 1 << b;
    if (v > LEVEL_MAX + 1) {
      repaired = true;
      v = 1;
    }
    h[i] = v - 1;
  }
  return { h, repaired };
}

export function encodePaint(p: ArrayLike<number>): string {
  const out: number[] = [];
  let i = 0;
  while (i < CHUNK_CELLS) {
    const v = p[i]! & 255;
    let n = 1;
    while (i + n < CHUNK_CELLS && (p[i + n]! & 255) === v) n++;
    out.push(n, v);
    i += n;
  }
  return toBase64(out);
}

/** Bilinmeyen boya indeksi ve bozuk RLE çime çekilir (docs/17 §5). */
export function decodePaint(s: string): { paint: Uint8Array; repaired: boolean } {
  const paint = new Uint8Array(CHUNK_CELLS);
  const bytes = fromBase64(s);
  if (!bytes || bytes.length % 2 !== 0) return { paint, repaired: true };
  let i = 0;
  let repaired = false;
  let prev = -1;
  for (let k = 0; k < bytes.length; k += 2) {
    const n = bytes[k]!;
    let v = bytes[k + 1]!;
    if (n === 0 || i + n > CHUNK_CELLS || v === prev) repaired = true;
    prev = v;
    if (paintBase(v) >= PAINT_BASE_IDS.length || paintOver(v) >= PAINT_OVER_IDS.length) {
      repaired = true;
      v = 0;
    }
    for (let j = 0; j < n && i < CHUNK_CELLS; j++) paint[i++] = v;
  }
  if (i !== CHUNK_CELLS) repaired = true;
  return { paint, repaired };
}

export function encodeRamps(ramp: ArrayLike<number>): number[] {
  const out: number[] = [];
  for (let i = 0; i < CHUNK_CELLS; i++) if (ramp[i]! > 0) out.push((i << 2) | (ramp[i]! - 1));
  return out;
}

export function decodeRamps(list: readonly number[] | undefined): { ramp: Uint8Array; repaired: boolean } {
  const ramp = new Uint8Array(CHUNK_CELLS);
  let repaired = false;
  let last = -1;
  for (const e of list ?? []) {
    if (!Number.isInteger(e) || e < 0 || e > 255 || e <= last) {
      repaired = true;
      continue;
    }
    last = e;
    ramp[e >> 2] = (e & 3) + 1;
  }
  return { ramp, repaired };
}

/** Alan sırası şemayla aynı (px, pz, height, paint, ramps): MessagePack yazımı bayt-eşit kalır. */
export function encodeChunk(px: number, pz: number, cells: { h: ArrayLike<number>; paint: ArrayLike<number>; ramp: ArrayLike<number> }): TerrainChunk {
  const ramps = encodeRamps(cells.ramp);
  const c: TerrainChunk = { px, pz, height: encodeHeights(cells.h), paint: encodePaint(cells.paint) };
  if (ramps.length) c.ramps = ramps;
  return c;
}

const decodeCache = new WeakMap<TerrainChunk, ChunkCells>();

export function decodeChunk(c: TerrainChunk): ChunkCells {
  const hit = decodeCache.get(c);
  if (hit) return hit;
  const hd = decodeHeights(c.height);
  const pd = decodePaint(c.paint);
  const rd = decodeRamps(c.ramps);
  const h = hd?.h ?? new Int8Array(CHUNK_CELLS);
  const ramp = rd.ramp;
  let repaired = !hd || hd.repaired || pd.repaired || rd.repaired;
  // Su hücresinde rampa ve üst boya olmaz; kayıtta varsa düşürülür.
  for (let i = 0; i < CHUNK_CELLS; i++) {
    if (h[i]! < 0 && (ramp[i] || paintOver(pd.paint[i]!))) {
      ramp[i] = 0;
      pd.paint[i] = paintBase(pd.paint[i]!);
      repaired = true;
    }
  }
  const out: ChunkCells = { h, paint: pd.paint, ramp, repaired };
  decodeCache.set(c, out);
  return out;
}

export function isDefaultCells(cells: { h: ArrayLike<number>; paint: ArrayLike<number>; ramp: ArrayLike<number> }): boolean {
  for (let i = 0; i < CHUNK_CELLS; i++) if (cells.h[i] !== 0 || cells.paint[i] !== 0 || cells.ramp[i] !== 0) return false;
  return true;
}

export const parcelOf = (c: number) => Math.floor(c / PARCEL_CELLS);
export const localOf = (c: number) => c - parcelOf(c) * PARCEL_CELLS;
export const chunkKey = (px: number, pz: number) => `${px},${pz}`;

/** Hücre okuma arayüzü. Yerleştirme doğrulayıcı düzleştirme önizlemesi için üstüne katman koyar. */
export interface TerrainRead {
  /** Açık parsel hücresi mi (değilse deniz). */
  open(cx: number, cz: number): boolean;
  /** -1 su .. 3; kapalı/alan dışı -1. */
  level(cx: number, cz: number): number;
  /** Rampa kodu (0 yok). */
  ramp(cx: number, cz: number): number;
  /** Boya baytı (taban | üst << 4). */
  paint(cx: number, cz: number): number;
}

class Grid implements TerrainRead {
  private readonly openSet: Set<string>;
  private readonly chunks = new Map<string, TerrainChunk>();
  constructor(island: Island) {
    this.openSet = new Set(island.parcels.map((p) => chunkKey(p.px, p.pz)));
    for (const c of island.terrain) {
      const k = chunkKey(c.px, c.pz);
      if (!this.chunks.has(k)) this.chunks.set(k, c);
    }
  }
  private at(cx: number, cz: number): { cells: ChunkCells | null; i: number } | null {
    const k = chunkKey(parcelOf(cx), parcelOf(cz));
    if (!this.openSet.has(k)) return null;
    const c = this.chunks.get(k);
    return { cells: c ? decodeChunk(c) : null, i: localOf(cz) * PARCEL_CELLS + localOf(cx) };
  }
  open(cx: number, cz: number): boolean {
    return this.openSet.has(chunkKey(parcelOf(cx), parcelOf(cz)));
  }
  level(cx: number, cz: number): number {
    const a = this.at(cx, cz);
    if (!a) return LEVEL_WATER;
    return a.cells ? a.cells.h[a.i]! : 0;
  }
  ramp(cx: number, cz: number): number {
    const a = this.at(cx, cz);
    return a?.cells ? a.cells.ramp[a.i]! : 0;
  }
  paint(cx: number, cz: number): number {
    const a = this.at(cx, cz);
    if (!a) return paintByte(2, 0); // deniz tabanı: kum
    return a.cells ? a.cells.paint[a.i]! : 0;
  }
}

const gridCache = new WeakMap<Island, TerrainRead>();

/** Adanın arazi okuyucusu (ada nesnesi kimliğiyle önbellekli; durum değişmez olduğundan güvenli). */
export function terrainOf(island: Island): TerrainRead {
  let g = gridCache.get(island);
  if (!g) {
    g = new Grid(island);
    gridCache.set(island, g);
  }
  return g;
}

/** Hücrenin arazi seviyesi (-1 su .. 3). Kapalı parsel ve alan dışı -1 (deniz). */
export function terrainLevelAt(root: SaveRoot, cellX: number, cellZ: number, islandIx = 0): number {
  const island = root.islands[islandIx];
  return island ? terrainOf(island).level(cellX, cellZ) : LEVEL_WATER;
}

/** Zemin kurallı nesnenin oturduğu yükseklik (U): kara seviyesi x adım; su hücresinde su yüzeyi. */
export const groundYU = (level: number) => (level < 0 ? WATER_SURFACE_U : level * TERRAIN_STEP_U);

/** Düzle hedefi (docs/17 §3.9): çoğunluk seviyesi, eşitlikte alçak olan; en az 0 (düzle su açmaz). */
export function majorityLevel(levels: readonly number[]): number {
  const count = new Map<number, number>();
  for (const h of levels) count.set(h, (count.get(h) ?? 0) + 1);
  let best = 0;
  let bestN = -1;
  for (const [h, n] of [...count.entries()].sort((a, b) => a[0] - b[0])) {
    if (n > bestN) {
      best = h;
      bestN = n;
    }
  }
  return Math.max(0, best);
}

/**
 * Rampa geçerliliği (docs/17 §3.3): rampa hücresi alt seviye h (kara), çıkış komşusu h + 1 ve
 * rampa/su değil; giriş komşusu h, su değil, aynı yöne çıkan rampa değil.
 */
export function rampValid(t: TerrainRead, cx: number, cz: number, dir: number): boolean {
  if (dir < RAMP_N || dir > RAMP_W || !t.open(cx, cz)) return false;
  const h = t.level(cx, cz);
  if (h < 0 || h >= LEVEL_MAX) return false;
  const [dx, dz] = RAMP_STEP[dir]!;
  const ex = cx + dx;
  const ez = cz + dz;
  if (!t.open(ex, ez) || t.level(ex, ez) !== h + 1 || t.ramp(ex, ez) !== 0) return false;
  const bx = cx - dx;
  const bz = cz - dz;
  if (!t.open(bx, bz) || t.level(bx, bz) !== h || t.ramp(bx, bz) === dir) return false;
  return true;
}
