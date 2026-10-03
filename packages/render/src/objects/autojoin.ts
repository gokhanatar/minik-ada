import { CELL_U } from "@minik/schema";

/**
 * Otomatik köşe birleşimi (docs/16 §3.6, plan §13 madde 13). Birleşim **türetilir**: kayıtta yalnızca
 * parça durur; görünüm komşuluk maskesinden her çizimde aynı hesaplanır ve reçeteye `join`
 * parametresi + görsel yaw olarak verilir. Çarpışma ve kayıt değişmez.
 *
 * Maske bitleri (dünya, hücre komşusu): 1 = doğu (+x), 2 = kuzey (+z), 4 = batı (-x), 8 = güney (-z).
 * Reçete şekilleri kanonik yönde kurulur: uç {D}, düz {D, B}, köşe {D, K}, T {D, B, K}, artı hepsi.
 */

export const JOIN_PARAM = "join";
export const JOIN_E = 1;
export const JOIN_N = 2;
export const JOIN_W = 4;
export const JOIN_S = 8;

export type JoinShape = 0 | 1 | 2 | 3 | 4 | 5;
export const JOIN_SINGLE: JoinShape = 0;
export const JOIN_END: JoinShape = 1;
export const JOIN_STRAIGHT: JoinShape = 2;
export const JOIN_CORNER: JoinShape = 3;
export const JOIN_TEE: JoinShape = 4;
export const JOIN_CROSS: JoinShape = 5;

const CANON: Record<JoinShape, number> = {
  0: 0,
  1: JOIN_E,
  2: JOIN_E | JOIN_W,
  3: JOIN_E | JOIN_N,
  4: JOIN_E | JOIN_W | JOIN_N,
  5: JOIN_E | JOIN_N | JOIN_W | JOIN_S,
};

/**
 * Maskeyi yaw kadar (saat yönü, yukarıdan) döndür. Core/Babylon formülünde (x' = x cos + z sin,
 * z' = z cos - x sin) 90 derece: doğu -> güney -> batı -> kuzey -> doğu.
 */
export function rotateMask(mask: number, yaw: number): number {
  let m = mask & 15;
  for (let k = ((Math.round(yaw / 90) % 4) + 4) % 4; k > 0; k--) {
    const e = m & JOIN_E ? JOIN_S : 0;
    const s = m & JOIN_S ? JOIN_W : 0;
    const w = m & JOIN_W ? JOIN_N : 0;
    const n = m & JOIN_N ? JOIN_E : 0;
    m = e | s | w | n;
  }
  return m;
}

/** Komşuluk maskesi -> şekil + görsel yaw (16 durum 6 şekle iner). Tekilde yaw null: kayıttaki yaw kalır. */
export function joinShape(mask: number): { shape: JoinShape; yaw: number | null } {
  const m = mask & 15;
  if (m === 0) return { shape: JOIN_SINGLE, yaw: null };
  const bits = (m & 1) + ((m >> 1) & 1) + ((m >> 2) & 1) + ((m >> 3) & 1);
  const opposite = m === (JOIN_E | JOIN_W) || m === (JOIN_N | JOIN_S);
  const shape: JoinShape = bits === 1 ? JOIN_END : bits === 2 ? (opposite ? JOIN_STRAIGHT : JOIN_CORNER) : bits === 3 ? JOIN_TEE : JOIN_CROSS;
  if (shape === JOIN_CROSS) return { shape, yaw: 0 };
  for (const yaw of [0, 90, 180, 270]) if (rotateMask(CANON[shape], yaw) === m) return { shape, yaw };
  return { shape: JOIN_SINGLE, yaw: null };
}

/**
 * Reçete çıktısı pivotu sınır kutusu merkezine alır (geo `normalizePivot`); kollu şekillerde
 * (uç hariç kutu simetrik değil) parça hücre merkezinden kayar. Kanonik kolların ucu yarım parça
 * boyunda (`halfLen`, m) olmalı: kol yönündeki sınır oraya oturtulur. Dönüş: yerel [dx, dz] (m).
 */
export function joinOffset(shape: JoinShape, b: { min: readonly number[]; max: readonly number[] }, halfLen: number): [number, number] {
  if (shape === JOIN_SINGLE) return [0, 0];
  const m = CANON[shape];
  const axis = (pos: boolean, neg: boolean, lo: number, hi: number) => (pos && !neg ? halfLen - hi : neg && !pos ? -halfLen - lo : 0);
  return [axis(!!(m & JOIN_E), !!(m & JOIN_W), b.min[0]!, b.max[0]!), axis(!!(m & JOIN_N), !!(m & JOIN_S), b.min[2]!, b.max[2]!)];
}

/** Birleşebilen parça: kimlik (aile), konum (U), yaw. */
export interface JoinPiece {
  family: string;
  x: number;
  y: number;
  z: number;
  yaw: number;
}

const cellOf = (u: number) => Math.floor(u / CELL_U);
const key = (cx: number, cz: number, y: number) => `${cx},${cz},${y}`;
/** Parça hücre merkezinde ve dik açıdaysa birleşir; serbest konumlu/eğik parça tekil kalır. */
const aligned = (p: JoinPiece) => p.yaw % 90 === 0 && ((p.x % CELL_U) + CELL_U) % CELL_U === CELL_U / 2 && ((p.z % CELL_U) + CELL_U) % CELL_U === CELL_U / 2;

/**
 * Komşuluk ızgarası: hücre + yükseklik -> aile kümesi. Aynı aile (ör. `fence`) ve aynı yükseklik
 * birleşir; farklı aileler yan yana durur.
 */
export class JoinGrid {
  private readonly cells = new Map<string, Set<string>>();

  constructor(pieces: Iterable<JoinPiece> = []) {
    for (const p of pieces) this.add(p);
  }

  add(p: JoinPiece): void {
    if (!aligned(p)) return;
    const k = key(cellOf(p.x), cellOf(p.z), p.y);
    let s = this.cells.get(k);
    if (!s) this.cells.set(k, (s = new Set()));
    s.add(p.family);
  }

  has(family: string, cx: number, cz: number, y: number): boolean {
    return this.cells.get(key(cx, cz, y))?.has(family) ?? false;
  }

  mask(p: JoinPiece): number {
    if (!aligned(p)) return 0;
    const cx = cellOf(p.x);
    const cz = cellOf(p.z);
    let m = 0;
    if (this.has(p.family, cx + 1, cz, p.y)) m |= JOIN_E;
    if (this.has(p.family, cx, cz + 1, p.y)) m |= JOIN_N;
    if (this.has(p.family, cx - 1, cz, p.y)) m |= JOIN_W;
    if (this.has(p.family, cx, cz - 1, p.y)) m |= JOIN_S;
    return m;
  }

  /** Parçanın şekli ve görsel yaw'ı (tekilde kayıttaki yaw). */
  resolve(p: JoinPiece): { shape: JoinShape; yaw: number } {
    const j = joinShape(this.mask(p));
    return { shape: j.shape, yaw: j.yaw ?? p.yaw };
  }
}
