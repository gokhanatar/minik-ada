// Drawing grammar constants (docs/35 §3.9). Unit = 1/48 of the canvas.
export const GRID = 48;
export const SAFE_MIN = 4;
export const SAFE_MAX = 44;
export const STROKE = 4;
export const GAP = 2;
export const MIN_DETAIL = 3;
export const MAX_SHAPES = 7;
export const MIN_SHAPES = 2;
export const RIM_WIDTH = 1.5;
export const SHADE_RATIO = 0.35;
export const SHADE_TILT_DEG = 12;
export const RADIUS_FAMILY = [2, 4, 8, 12] as const;
export const WEDGE_RADII = [2, 4] as const;

export type Radius = (typeof RADIUS_FAMILY)[number] | "full";

/** rbox corner radius relative to the short side (docs/35 §3.9). */
export function radiusFor(shortSide: number): number {
  if (shortSide <= 8) return 2;
  if (shortSide <= 16) return 4;
  if (shortSide <= 28) return 8;
  return 12;
}

/** Grid alignment: whether the value is a multiple of 0.5 units. */
export function onHalfGrid(v: number): boolean {
  return Math.abs(v * 2 - Math.round(v * 2)) < 1e-6;
}
