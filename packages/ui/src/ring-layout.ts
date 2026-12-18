/**
 * Contextual ring layout (docs/19 §3.9, docs/35 §3.15): buttons on an arc; at least 8 dp between
 * neighboring buttons. The left-hand layout is a physical mirror (independent of text direction, docs/44).
 */

export interface RingSlot {
  /** Button center relative to the box's top-left corner (CSS px). */
  x: number;
  y: number;
}

export interface RingLayout {
  slots: RingSlot[];
  width: number;
  height: number;
  /** Position of the arc center inside the box. */
  cx: number;
  cy: number;
}

export const RING = {
  easy: { radius: 104, button: 64 },
  free: { radius: 88, button: 56 },
  gap: 8,
  /** With few buttons, the arc is never narrower than this angle (degrees). */
  minSpan: 100,
} as const;

/**
 * `n` buttons, radius `r`, button diameter `size`. The arc is centered at the top; the first button is on the
 * thumb side (the right end for the right hand). The result box covers all buttons.
 */
export function ringLayout(n: number, r: number, size: number, handed: "left" | "right", gap: number = RING.gap): RingLayout {
  if (n <= 0) return { slots: [], width: 0, height: 0, cx: 0, cy: 0 };
  const stepDeg = n > 1 ? (2 * Math.asin(Math.min(1, (size + gap) / (2 * r))) * 180) / Math.PI : 0;
  const span = n > 1 ? Math.max(RING.minSpan, stepDeg * (n - 1)) : 0;
  const step = n > 1 ? span / (n - 1) : 0;
  const raw: { x: number; y: number }[] = [];
  for (let i = 0; i < n; i++) {
    // Screen coordinates (y down): -90 degrees is the top. For the right hand, starts at the right end and moves left.
    const deg = -90 + span / 2 - i * step;
    const rad = (deg * Math.PI) / 180;
    const x = r * Math.cos(rad);
    raw.push({ x: handed === "left" ? -x : x, y: r * Math.sin(rad) });
  }
  const half = size / 2;
  const minX = Math.min(...raw.map((p) => p.x)) - half;
  const maxX = Math.max(...raw.map((p) => p.x)) + half;
  const minY = Math.min(...raw.map((p) => p.y)) - half;
  const maxY = Math.max(...raw.map((p) => p.y)) + half;
  return {
    slots: raw.map((p) => ({ x: Math.round(p.x - minX), y: Math.round(p.y - minY) })),
    width: Math.round(maxX - minX),
    height: Math.round(maxY - minY),
    cx: Math.round(-minX),
    cy: Math.round(-minY),
  };
}

/** Clamps the ring box inside the visible area; if it does not fit, aligns it to the edge (docs/14 §3.5). */
export function clampBox(x: number, y: number, w: number, h: number, vw: number, vh: number, margin: number): { x: number; y: number } {
  const cx = Math.min(Math.max(x, margin), Math.max(margin, vw - margin - w));
  const cy = Math.min(Math.max(y, margin), Math.max(margin, vh - margin - h));
  return { x: cx, y: cy };
}

/** Rotation ring (plan §4.5): screen angle (degrees; y down, clockwise positive = yaw direction). */
export function dialAngle(cx: number, cy: number, x: number, y: number): number {
  return (Math.atan2(y - cy, x - cx) * 180) / Math.PI;
}

/** Shortest difference between two screen angles (-180..180]: turning the ring a full turn does not wrap, it accumulates. */
export function dialStep(from: number, to: number): number {
  let d = (to - from) % 360;
  if (d <= -180) d += 360;
  if (d > 180) d -= 360;
  return d;
}

/** Resting angle of the ring handle: the top corner according to the hand layout (top right for the right hand). */
export const dialRest = (handed: "left" | "right"): number => (handed === "left" ? -135 : -45);
