/**
 * View motion (pure): the sim provides a 4 Hz target position and the view walks toward it every frame
 * (docs/20 §3.2 "animation blending on the render side"). Position/heading never enter the save. Units:
 * meters, seconds.
 */

export interface Mover {
  x: number;
  z: number;
  /** Target. */
  tx: number;
  tz: number;
  /** Babylon yaw (rad). */
  yaw: number;
  moving: boolean;
}

export function mover(x: number, z: number, yaw = 0): Mover {
  return { x, z, tx: x, tz: z, yaw, moving: false };
}

/**
 * The character proxy faces +z and z is mirrored in the left-handed scene (CharacterView); so the model's
 * local -z direction must be `(dx, dz)` in the world: with Babylon's left-handed `RotationY`, yaw = atan2(-dx, -dz).
 */
export function yawToward(dx: number, dz: number): number {
  return Math.atan2(-dx, -dz);
}

/** Approaches the angle along the shortest path. */
export function approachAngle(a: number, b: number, maxStep: number): number {
  let d = (b - a) % (Math.PI * 2);
  if (d > Math.PI) d -= Math.PI * 2;
  if (d < -Math.PI) d += Math.PI * 2;
  return a + Math.max(-maxStep, Math.min(maxStep, d));
}

/**
 * Walks toward the target at constant speed; teleports if the target is more than `snap` meters away
 * (an NPC that just entered the view or skipped time: its position was computed from the schedule, so
 * walking makes no sense).
 */
export function stepMover(m: Mover, dt: number, speed: number, snap = 6, turnRate = 10): void {
  const dx = m.tx - m.x;
  const dz = m.tz - m.z;
  const d = Math.hypot(dx, dz);
  if (d > snap) {
    m.x = m.tx;
    m.z = m.tz;
    m.moving = false;
    return;
  }
  if (d < 0.02) {
    m.x = m.tx;
    m.z = m.tz;
    m.moving = false;
    return;
  }
  const step = Math.min(d, speed * dt);
  m.x += (dx / d) * step;
  m.z += (dz / d) * step;
  m.moving = true;
  m.yaw = approachAngle(m.yaw, yawToward(dx, dz), turnRate * dt);
}

/** Turns to face a point (a tapped NPC looks at the player/camera). */
export function faceToward(m: Mover, x: number, z: number, dt: number, turnRate = 8): void {
  const dx = x - m.x;
  const dz = z - m.z;
  if (dx * dx + dz * dz < 1e-6) return;
  m.yaw = approachAngle(m.yaw, yawToward(dx, dz), turnRate * dt);
}

/** Phases of the visitor boat (seconds): docking, waiting (disembark), departing. */
export const BOAT_IN_S = 3.5;
export const BOAT_DOCK_S = 2;
export const BOAT_OUT_S = 3.5;

export type BoatPhase = "in" | "dock" | "out" | "done";

/** Boat timeline: t (s) -> phase and fraction along the route (0 open sea, 1 shore). */
export function boatAt(t: number): { phase: BoatPhase; u: number } {
  if (t < 0) return { phase: "in", u: 0 };
  if (t < BOAT_IN_S) {
    const k = t / BOAT_IN_S;
    return { phase: "in", u: 1 - (1 - k) * (1 - k) };
  }
  if (t < BOAT_IN_S + BOAT_DOCK_S) return { phase: "dock", u: 1 };
  const o = t - BOAT_IN_S - BOAT_DOCK_S;
  if (o < BOAT_OUT_S) {
    const k = o / BOAT_OUT_S;
    return { phase: "out", u: 1 - k * k };
  }
  return { phase: "done", u: 0 };
}
