import { deflateSync, inflateSync } from "fflate";
import { fromBase64, toBase64 } from "../../shared/terrain";

/**
 * Drawing Board rasterization (docs/14 §3.8): pure, integer. Canvas 64x64; pixel value -1
 * (transparent) or a palette color (ColorIx 0..255). At most 15 distinct colors per drawing.
 *
 * Save format (base64): [format][inner]. format 1 = plain, 2 = deflated inner. Inner: [n, pal[0..n),
 * mode, body]; local index 0 is transparent, i = pal[i-1] (pal ascending, only colors in use:
 * same image -> same bytes). mode 0 RLE: byte b, upper 4 bits local index, lower 4 bits L; if L < 15
 * run L+1, if L = 15 run 16 + next byte (16..271). mode 1: 4 bits per pixel, upper nibble first.
 */

export const SIZE = 64;
export const PIXELS = SIZE * SIZE;
export const MAX_COLORS = 15;
export const BRUSH_SIZES = [3, 5, 9] as const;
/** Stamp radii (3 sizes). */
export const STAMP_RADII = [4, 7, 11] as const;

export type Pixels = Int16Array;
export type Sym = 0 | 1 | 2 | 3;

const FORMAT_PLAIN = 1;
const FORMAT_DEFLATE = 2;
const INNER_MAX = 2 + MAX_COLORS + PIXELS * 2;

export const blankPixels = (): Pixels => new Int16Array(PIXELS).fill(-1);

/** Colors in use (ascending). */
export function colorsOf(px: Pixels): number[] {
  const seen = new Set<number>();
  for (let i = 0; i < PIXELS; i++) if (px[i]! >= 0) seen.add(px[i]!);
  return [...seen].sort((a, b) => a - b);
}

function encodeInner(px: Pixels, pal: number[]): number[] {
  const local = new Map(pal.map((c, i) => [c, i + 1]));
  const ix = (i: number) => (px[i]! < 0 ? 0 : local.get(px[i]!)!);
  const rle: number[] = [];
  let i = 0;
  while (i < PIXELS) {
    const v = ix(i);
    let n = 1;
    while (i + n < PIXELS && n < 271 && ix(i + n) === v) n++;
    if (n < 16) rle.push((v << 4) | (n - 1));
    else rle.push((v << 4) | 15, n - 16);
    i += n;
  }
  const head = [pal.length, ...pal];
  if (rle.length <= PIXELS / 2) return [...head, 0, ...rle];
  const nib: number[] = [];
  for (let k = 0; k < PIXELS; k += 2) nib.push((ix(k) << 4) | ix(k + 1));
  return [...head, 1, ...nib];
}

/** Converts pixels to save text; null if more than 15 colors. */
export function encodeDrawing(px: Pixels): string | null {
  const pal = colorsOf(px);
  if (pal.length > MAX_COLORS) return null;
  const inner = Uint8Array.from(encodeInner(px, pal));
  const packed = deflateSync(inner, { level: 9 });
  const out = packed.length < inner.length ? [FORMAT_DEFLATE, ...packed] : [FORMAT_PLAIN, ...inner];
  return toBase64(out);
}

/** Pixels from save text; null for corrupt/non-canonical input. */
export function decodeDrawing(data: string): Pixels | null {
  const bytes = fromBase64(data);
  if (!bytes || bytes.length < 2) return null;
  let inner: Uint8Array;
  if (bytes[0] === FORMAT_PLAIN) inner = bytes.subarray(1);
  else if (bytes[0] === FORMAT_DEFLATE) {
    try {
      inner = inflateSync(bytes.subarray(1));
    } catch {
      return null;
    }
    if (inner.length > INNER_MAX) return null;
  } else return null;
  const n = inner[0]!;
  if (n > MAX_COLORS || inner.length < n + 2) return null;
  const pal = Array.from(inner.subarray(1, 1 + n));
  const mode = inner[1 + n];
  const body = inner.subarray(2 + n);
  const px = blankPixels();
  const put = (i: number, v: number): boolean => {
    if (v > n) return false;
    px[i] = v === 0 ? -1 : pal[v - 1]!;
    return true;
  };
  if (mode === 0) {
    let i = 0;
    for (let k = 0; k < body.length; k++) {
      const b = body[k]!;
      const v = b >> 4;
      let run = (b & 15) + 1;
      if ((b & 15) === 15) {
        if (k + 1 >= body.length) return null;
        run = 16 + body[++k]!;
      }
      if (i + run > PIXELS) return null;
      for (let e = i + run; i < e; i++) if (!put(i, v)) return null;
    }
    if (i !== PIXELS) return null;
  } else if (mode === 1) {
    if (body.length !== PIXELS / 2) return null;
    for (let k = 0; k < body.length; k++) if (!put(2 * k, body[k]! >> 4) || !put(2 * k + 1, body[k]! & 15)) return null;
  } else return null;
  return px;
}

/** Symmetry (docs/14 §3.8): 0 none, 1 vertical mirror (x), 2 horizontal mirror (y), 3 four-way. */
export function mirrorPoints(points: ReadonlyArray<readonly [number, number]>, sym: Sym): Array<Array<[number, number]>> {
  const base = points.map(([x, y]) => [x, y] as [number, number]);
  const out = [base];
  const mx = (p: [number, number]): [number, number] => [SIZE - 1 - p[0], p[1]];
  const my = (p: [number, number]): [number, number] => [p[0], SIZE - 1 - p[1]];
  if (sym === 1 || sym === 3) out.push(base.map(mx));
  if (sym === 2 || sym === 3) out.push(base.map(my));
  if (sym === 3) out.push(base.map((p) => my(mx(p))));
  return out;
}

/** Thick round brush: a disc of diameter `size`, centered on the pixel (4(dx²+dy²) <= size²). */
function disc(px: Pixels, cx: number, cy: number, size: number, value: number): void {
  const r = size >> 1;
  const lim = size * size;
  for (let dy = -r; dy <= r; dy++) {
    const y = cy + dy;
    if (y < 0 || y >= SIZE) continue;
    for (let dx = -r; dx <= r; dx++) {
      const x = cx + dx;
      if (x < 0 || x >= SIZE || 4 * (dx * dx + dy * dy) > lim) continue;
      px[y * SIZE + x] = value;
    }
  }
}

/** Bresenham: no gaps between consecutive samples. */
function line(x0: number, y0: number, x1: number, y1: number, plot: (x: number, y: number) => void): void {
  const dx = Math.abs(x1 - x0);
  const dy = -Math.abs(y1 - y0);
  const sx = x0 < x1 ? 1 : -1;
  const sy = y0 < y1 ? 1 : -1;
  let err = dx + dy;
  for (;;) {
    plot(x0, y0);
    if (x0 === x1 && y0 === y1) return;
    const e2 = 2 * err;
    if (e2 >= dy) {
      err += dy;
      x0 += sx;
    }
    if (e2 <= dx) {
      err += dx;
      y0 += sy;
    }
  }
}

/** Stamp shapes: (dx, dy, r) -> inside or not. y grows downward. */
export const STAMPS: ReadonlyArray<(dx: number, dy: number, r: number) => boolean> = [
  // 0 daire
  (dx, dy, r) => dx * dx + dy * dy <= r * r,
  // 1 kare
  (dx, dy, r) => Math.abs(dx) <= r && Math.abs(dy) <= r,
  // 2 karo
  (dx, dy, r) => Math.abs(dx) + Math.abs(dy) <= r,
  // 3 triangle (point up)
  (dx, dy, r) => dy <= r && 2 * Math.abs(dx) <= dy + r,
  // 4 star (four-armed)
  (dx, dy, r) => 3 * Math.abs(dx) + Math.abs(dy) <= r + 1 || Math.abs(dx) + 3 * Math.abs(dy) <= r + 1,
  // 5 heart: two circles + downward triangle
  (dx, dy, r) => {
    const c = Math.max(1, r >> 1);
    const top = (dx + c) * (dx + c) + (dy + (c >> 1)) * (dy + (c >> 1)) <= c * c || (dx - c) * (dx - c) + (dy + (c >> 1)) * (dy + (c >> 1)) <= c * c;
    return top || (dy >= -(c >> 1) && Math.abs(dx) + dy <= r);
  },
  // 6 halka
  (dx, dy, r) => {
    const d = dx * dx + dy * dy;
    const inner = Math.max(0, r - 2);
    return d <= r * r && d > inner * inner;
  },
  // 7 yaprak (dikey elips)
  (dx, dy, r) => 4 * dx * dx + dy * dy <= r * r,
];

function stamp(px: Pixels, cx: number, cy: number, shape: number, r: number, value: number): void {
  const f = STAMPS[shape]!;
  for (let dy = -r; dy <= r; dy++) {
    const y = cy + dy;
    if (y < 0 || y >= SIZE) continue;
    for (let dx = -r; dx <= r; dx++) {
      const x = cx + dx;
      if (x < 0 || x >= SIZE || !f(dx, dy, r)) continue;
      px[y * SIZE + x] = value;
    }
  }
}

export interface StrokeSpec {
  /** null = silgi (saydam). */
  color: number | null;
  size: number;
  points: ReadonlyArray<readonly [number, number]>;
  sym: Sym;
  /** If given, a stamp is placed at each point instead of the brush. */
  stamp?: { shape: number; size: number };
}

/** Batch point array -> new pixel array (the input is not modified). */
export function rasterStroke(src: Pixels, s: StrokeSpec): Pixels {
  const px = src.slice();
  const v = s.color ?? -1;
  for (const pts of mirrorPoints(s.points, s.sym)) {
    if (s.stamp) {
      const r = STAMP_RADII[s.stamp.size] ?? STAMP_RADII[0];
      for (const [x, y] of pts) stamp(px, x, y, s.stamp.shape, r, v);
      continue;
    }
    const plot = (x: number, y: number) => disc(px, x, y, s.size, v);
    if (pts.length === 1) plot(pts[0]![0], pts[0]![1]);
    for (let i = 1; i < pts.length; i++) line(pts[i - 1]![0], pts[i - 1]![1], pts[i]![0], pts[i]![1], plot);
  }
  return px;
}

/** Bucket: 4-connected flood fill (docs/14 §3.8). */
export function floodFill(src: Pixels, x: number, y: number, color: number | null): Pixels {
  const px = src.slice();
  const v = color ?? -1;
  const from = px[y * SIZE + x]!;
  if (from === v) return px;
  const stack = [y * SIZE + x];
  while (stack.length) {
    const i = stack.pop()!;
    if (px[i] !== from) continue;
    px[i] = v;
    const cx = i % SIZE;
    if (cx > 0) stack.push(i - 1);
    if (cx < SIZE - 1) stack.push(i + 1);
    if (i >= SIZE) stack.push(i - SIZE);
    if (i < PIXELS - SIZE) stack.push(i + SIZE);
  }
  return px;
}
