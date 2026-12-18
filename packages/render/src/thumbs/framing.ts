/**
 * Thumbnail framing (docs/35 §3.8 family 1): orthographic camera, pitch 35°, yaw 35° (above the object's
 * front-left), the object fills 82% of the square. Pure: tested independently of Babylon.
 */

export const THUMB_PX = 256;
export const THUMB_PITCH_DEG = 35;
export const THUMB_YAW_DEG = 35;
export const THUMB_FILL = 0.82;

type V3 = [number, number, number];

export interface ThumbFrame {
  /** The point the camera looks at (m). */
  target: V3;
  /** Camera position (m). */
  position: V3;
  /** Unit direction from the camera to the target. */
  forward: V3;
  right: V3;
  up: V3;
  /** Orthographic half width = half height (square). */
  half: number;
}

const cross = (a: V3, b: V3): V3 => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const dot = (a: V3, b: V3) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const norm = (a: V3): V3 => {
  const l = Math.hypot(a[0], a[1], a[2]) || 1;
  return [a[0] / l, a[1] / l, a[2] / l];
};

/** Bounding box (m) -> camera framing (left-handed scene: +Z north; the camera is above the southwest). */
export function frameBounds(min: readonly number[], max: readonly number[], fill = THUMB_FILL): ThumbFrame {
  const p = (THUMB_PITCH_DEG * Math.PI) / 180;
  const y = (THUMB_YAW_DEG * Math.PI) / 180;
  // From the target to the camera: toward west (-x) and south (-z), and up.
  const back: V3 = [-Math.sin(y) * Math.cos(p), Math.sin(p), -Math.cos(y) * Math.cos(p)];
  const forward = norm([-back[0], -back[1], -back[2]]);
  // In the left-handed scene, right = up x forward.
  const right = norm(cross([0, 1, 0], forward));
  const up = norm(cross(forward, right));
  const c: V3 = [((min[0] ?? 0) + (max[0] ?? 0)) / 2, ((min[1] ?? 0) + (max[1] ?? 0)) / 2, ((min[2] ?? 0) + (max[2] ?? 0)) / 2];
  let r0 = Infinity;
  let r1 = -Infinity;
  let u0 = Infinity;
  let u1 = -Infinity;
  let depth = 0;
  for (let i = 0; i < 8; i++) {
    const q: V3 = [i & 1 ? (max[0] ?? 0) : (min[0] ?? 0), i & 2 ? (max[1] ?? 0) : (min[1] ?? 0), i & 4 ? (max[2] ?? 0) : (min[2] ?? 0)];
    const d: V3 = [q[0] - c[0], q[1] - c[1], q[2] - c[2]];
    const rx = dot(d, right);
    const uy = dot(d, up);
    r0 = Math.min(r0, rx);
    r1 = Math.max(r1, rx);
    u0 = Math.min(u0, uy);
    u1 = Math.max(u1, uy);
    depth = Math.max(depth, Math.hypot(d[0], d[1], d[2]));
  }
  // The target is shifted to the projection center to center it on screen.
  const cr = (r0 + r1) / 2;
  const cu = (u0 + u1) / 2;
  const target: V3 = [c[0] + right[0] * cr + up[0] * cu, c[1] + right[1] * cr + up[1] * cu, c[2] + right[2] * cr + up[2] * cu];
  const half = Math.max(1e-3, Math.max(r1 - r0, u1 - u0) / 2 / fill);
  const dist = depth * 2 + 1;
  const position: V3 = [target[0] + back[0] * dist, target[1] + back[1] * dist, target[2] + back[2] * dist];
  return { target, position, forward, right, up, half };
}
