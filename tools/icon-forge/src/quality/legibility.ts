// Q1 legibility + silhouette test: 24 px mass, fill, edge sharpness, thin strokes, optical center.
import type { Recipe } from "../recipe.ts";
import { silhouette } from "./raster.ts";

export const Q1 = {
  /** At 24 px: main mass (convex hull) area / canvas */
  minHull: 0.3,
  /** At 24 px: actual ink fill / canvas */
  minCoverage: 0.12,
  /** At 24 px: upper limit on the ratio of semi-transparent (anti-aliased) pixels */
  maxAa: 0.62,
  /** Ratio of fine detail lost after an opening with a disc of ~3 units diameter: strokes under 1.5 px at 24 px */
  maxThinLoss: 0.03,
  /** deviation of the mass centroid from the canvas center (units). docs/35: 1.5; 2.5 for scenes with a ground line */
  maxCentroidOff: 2.5,
};

export interface Legibility {
  id: string;
  hull24: number;
  coverage24: number;
  aa24: number;
  thinLoss: number;
  centroidOff: number;
  centroidDx: number;
  centroidDy: number;
  pass: boolean;
  fails: string[];
}

function hullArea(points: [number, number][]): number {
  const pts = points.slice().sort((a, b) => a[0] - b[0] || a[1] - b[1]);
  if (pts.length < 3) return 0;
  const cross = (o: [number, number], a: [number, number], b: [number, number]): number => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]);
  const lower: [number, number][] = [];
  for (const p of pts) {
    while (lower.length >= 2 && cross(lower[lower.length - 2] as [number, number], lower[lower.length - 1] as [number, number], p) <= 0) lower.pop();
    lower.push(p);
  }
  const upper: [number, number][] = [];
  for (let i = pts.length - 1; i >= 0; i--) {
    const p = pts[i] as [number, number];
    while (upper.length >= 2 && cross(upper[upper.length - 2] as [number, number], upper[upper.length - 1] as [number, number], p) <= 0) upper.pop();
    upper.push(p);
  }
  const h = lower.slice(0, -1).concat(upper.slice(0, -1));
  let a = 0;
  for (let i = 0; i < h.length; i++) {
    const p = h[i] as [number, number];
    const q = h[(i + 1) % h.length] as [number, number];
    a += p[0] * q[1] - q[0] * p[1];
  }
  return Math.abs(a) / 2;
}

function binary(a: Float32Array, t = 0.5): Uint8Array {
  const b = new Uint8Array(a.length);
  for (let i = 0; i < a.length; i++) b[i] = (a[i] ?? 0) > t ? 1 : 0;
  return b;
}

// Structural elements (96 px): erosion radius ~2.8 px (a stroke 2.9 units wide is erased),
// regrowth radius 3.5 px (so anti-aliasing jaggies do not count as fine detail)
function disk(r2: number): [number, number][] {
  const out: [number, number][] = [];
  const R = Math.ceil(Math.sqrt(r2));
  for (let dy = -R; dy <= R; dy++) for (let dx = -R; dx <= R; dx++) if (dx * dx + dy * dy <= r2) out.push([dx, dy]);
  return out;
}
const SE_ERODE = disk(8);
const SE_DILATE = disk(12.25);

function morph(b: Uint8Array, n: number, erode: boolean): Uint8Array {
  const SE = erode ? SE_ERODE : SE_DILATE;
  const out = new Uint8Array(b.length);
  for (let y = 0; y < n; y++) {
    for (let x = 0; x < n; x++) {
      let v = erode ? 1 : 0;
      {
        for (const [dx, dy] of SE) {
          const xx = x + dx;
          const yy = y + dy;
          const s = xx < 0 || yy < 0 || xx >= n || yy >= n ? 0 : (b[yy * n + xx] ?? 0);
          if (erode && !s) v = 0;
          if (!erode && s) v = 1;
        }
      }
      out[y * n + x] = v;
    }
  }
  return out;
}

export function legibility(r: Recipe): Legibility {
  const s24 = silhouette(r, 24, 24);
  let cov = 0;
  let aa = 0;
  let on = 0;
  for (const v of s24) {
    cov += v;
    if (v > 0.1) on++;
    if (v > 0.1 && v < 0.9) aa++;
  }
  const coverage24 = cov / s24.length;
  const aa24 = on ? aa / on : 1;

  // Silhouette drawn with the 24 px detail rule: hull (48 px) and thin strokes (96 px)
  const s48d = binary(silhouette(r, 48, 24));
  const s96d = binary(silhouette(r, 96, 24));
  const corners: [number, number][] = [];
  for (let y = 0; y < 48; y++) {
    for (let x = 0; x < 48; x++) {
      if (s48d[y * 48 + x]) {
        corners.push([x, y], [x + 1, y], [x, y + 1], [x + 1, y + 1]);
      }
    }
  }
  const hull24 = hullArea(corners) / (48 * 48);
  const opened = morph(morph(s96d, 96, true), 96, false);
  let lost = 0;
  let total96 = 0;
  for (let i = 0; i < s96d.length; i++) {
    if (s96d[i]) total96++;
    if (s96d[i] && !opened[i]) lost++;
  }
  const thinLoss = total96 ? lost / total96 : 1;

  const s48 = silhouette(r, 48, 48);
  let sx = 0;
  let sy = 0;
  let sw = 0;
  for (let y = 0; y < 48; y++) {
    for (let x = 0; x < 48; x++) {
      const v = s48[y * 48 + x] ?? 0;
      sx += v * (x + 0.5);
      sy += v * (y + 0.5);
      sw += v;
    }
  }
  const centroidDx = sw ? sx / sw - 24 : 99;
  const centroidDy = sw ? sy / sw - 24 : 99;
  const centroidOff = Math.hypot(centroidDx, centroidDy);

  const fails: string[] = [];
  if (hull24 < Q1.minHull) fails.push(`ana kütle ${hull24.toFixed(2)} < ${Q1.minHull}`);
  if (coverage24 < Q1.minCoverage) fails.push(`doluluk ${coverage24.toFixed(2)} < ${Q1.minCoverage}`);
  if (aa24 > Q1.maxAa) fails.push(`kenar netliği: yumuşak piksel oranı ${aa24.toFixed(2)} > ${Q1.maxAa}`);
  if (thinLoss > Q1.maxThinLoss) fails.push(`ince ayrıntı kaybı ${thinLoss.toFixed(3)} > ${Q1.maxThinLoss}`);
  if (centroidOff > Q1.maxCentroidOff) fails.push(`optik merkez sapması ${centroidOff.toFixed(2)} > ${Q1.maxCentroidOff} (dx ${centroidDx.toFixed(1)}, dy ${centroidDy.toFixed(1)})`);
  return { id: r.id, hull24, coverage24, aa24, thinLoss, centroidOff, centroidDx, centroidDy, pass: fails.length === 0, fails };
}
