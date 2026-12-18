/**
 * Output aspect ratios, resolution tiers, preview mask and tile plan (docs/31 §3.10, §3.12).
 * Pure math; knows nothing of Babylon.
 */

export type PhotoRatio = "9:16" | "1:1" | "4:5" | "16:9";
export const PHOTO_RATIO_LIST: readonly PhotoRatio[] = ["9:16", "1:1", "4:5", "16:9"];

export type PhotoTier = "standard" | "high";
/** Device tier (docs/37): the short edge of the High tier depends on it. */
export type DeviceTier = "min" | "mid" | "flagship";

export interface Size {
  w: number;
  h: number;
}

export interface Rect {
  x: number;
  y: number;
  w: number;
  h: number;
}

/** Width/height pair of the ratio. */
export function ratioParts(r: PhotoRatio): [number, number] {
  const [a, b] = r.split(":").map(Number) as [number, number];
  return [a, b];
}

export function ratioValue(r: PhotoRatio): number {
  const [a, b] = ratioParts(r);
  return a / b;
}

/** Short edge: Standard 1080; High 1440 on the minimum-spec device, 2160 elsewhere (docs/31 §3.10 table). */
export function shortEdge(tier: PhotoTier, device: DeviceTier = "mid"): number {
  if (tier === "standard") return 1080;
  return device === "min" ? 1440 : 2160;
}

/** Output pixel size: exactly the values in the table (PHO-C03). */
export function outputSize(r: PhotoRatio, tier: PhotoTier = "standard", device: DeviceTier = "mid"): Size {
  const [a, b] = ratioParts(r);
  const s = shortEdge(tier, device);
  return a <= b ? { w: s, h: Math.round((s * b) / a) } : { w: Math.round((s * a) / b), h: s };
}

/** Largest framing of the ratio that fits the screen (centered); the outside is darkened by 60%. */
export function frameRect(viewW: number, viewH: number, r: PhotoRatio, margin = 0): Rect {
  const aw = Math.max(1, viewW - 2 * margin);
  const ah = Math.max(1, viewH - 2 * margin);
  const k = ratioValue(r);
  let w = aw;
  let h = w / k;
  if (h > ah) {
    h = ah;
    w = h * k;
  }
  return { x: (viewW - w) / 2, y: (viewH - h) / 2, w, h };
}

/** "Cover" crop: the largest centered rectangle of the target ratio within the source. */
export function coverCrop(srcW: number, srcH: number, dstW: number, dstH: number): Rect {
  const k = dstW / dstH;
  let w = srcW;
  let h = w / k;
  if (h > srcH) {
    h = srcH;
    w = h * k;
  }
  return { x: (srcW - w) / 2, y: (srcH - h) / 2, w, h };
}

/**
 * Vertical FOV that gives the preview framing the same view volume as the output: if the framing is
 * shorter than the screen height, the camera FOV is narrowed to the angle the framing covers
 * (preview = output, docs/31 §1.2).
 */
export function frameFov(fovDeg: number, viewH: number, frameH: number): number {
  const t = Math.tan((fovDeg * Math.PI) / 360) * (frameH / Math.max(1, viewH));
  return (Math.atan(t) * 360) / Math.PI;
}

export interface Tile extends Rect {
  /** Padded render rectangle (may extend beyond the target). */
  pad: number;
}

/**
 * Tile plan (docs/31 §3.12 step 4): `ceil(W/T) x ceil(H/T)` tiles; tiles cover the target exactly and
 * do not overlap. Each tile is drawn with `pad` padding (so the blur kernel leaves no seams).
 */
export function tilePlan(W: number, H: number, T: number, P = 32): Tile[] {
  const out: Tile[] = [];
  const nx = Math.ceil(W / T);
  const ny = Math.ceil(H / T);
  for (let j = 0; j < ny; j++) {
    for (let i = 0; i < nx; i++) {
      const x = i * T;
      const y = j * T;
      out.push({ x, y, w: Math.min(T, W - x), h: Math.min(T, H - y), pad: P });
    }
  }
  return out;
}

/** Tile edge by device tier (min 1024, others 2048). */
export function tileEdge(device: DeviceTier): number {
  return device === "min" ? 1024 : 2048;
}

/**
 * Fallback ladder (docs/31 §3.12): a tier that does not fit drops silently. `maxTex` is the render
 * target's max edge; if it does not fit in a single tile, the next tier down is tried. If the result is
 * null, the capture cannot be taken.
 */
export function pickCaptureSize(r: PhotoRatio, tier: PhotoTier, device: DeviceTier, maxTex: number): Size | null {
  const order: PhotoTier[] = tier === "high" ? ["high", "standard"] : ["standard"];
  for (const t of order) {
    const s = outputSize(r, t, device);
    if (s.w <= maxTex && s.h <= maxTex) return s;
  }
  // Last step: shrink to the screen buffer's scale, keeping the aspect ratio.
  const s = outputSize(r, "standard", device);
  const k = maxTex / Math.max(s.w, s.h);
  return k > 0 ? { w: Math.max(1, Math.floor(s.w * k)), h: Math.max(1, Math.floor(s.h * k)) } : null;
}
