/**
 * Pure math of the placement gestures (docs/16 §3.5, docs/19 §3.3, plan §4.5): line mode
 * (drag-a-line) sampling and axis lock, rotation soft snap and haptic ticks.
 * Input ground points are floats in U; output position and yaw are integers (K8).
 */

export interface GroundPoint {
  x: number;
  z: number;
}

export interface LinePiece {
  x: number;
  z: number;
  /** Yaw facing the leg direction (degrees, multiple of 45); null if the direction is not known yet. */
  yaw: number | null;
}

export interface LineOptions {
  /** Spacing between two consecutive pieces (U; on a diagonal leg, this much on each axis). */
  spacing: number;
  /** Allows 45-degree diagonal legs (a piece with a 90 step, e.g. a fence, is orthogonal only). */
  diagonal: boolean;
  /** Max pieces (including the start); the command batch limit is `batchMax`. */
  max: number;
}

interface Leg {
  ox: number;
  oz: number;
  dx: number;
  dz: number;
  n: number;
}

/** One-dimensional alignment on a tile/cell grid: odd widths to the cell center, even widths to the edge. */
export function snapToGrid(u: number, cells: number, cell = 16): number {
  return cells % 2 === 1 ? Math.floor(u / cell) * cell + cell / 2 : Math.round(u / cell) * cell;
}

/** Direction vector -> 45/90-degree unit direction (each component -1, 0, 1). */
export function snapDirection(vx: number, vz: number, diagonal: boolean): [number, number] {
  const step = diagonal ? 45 : 90;
  const k = Math.round((Math.atan2(vz, vx) * 180) / Math.PI / step) * step;
  const r = (k * Math.PI) / 180;
  return [Math.round(Math.cos(r)) || 0, Math.round(Math.sin(r)) || 0];
}

/**
 * Direction -> the yaw that turns the piece's local +x toward it. Core `rotY` (x' = x cos + z sin, z' = z cos - x sin):
 * local +x -> (cos, -sin); east 0, south 90, west 180, north 270.
 */
export function directionYaw(dx: number, dz: number): number {
  const a = Math.round((Math.atan2(-dz, dx) * 180) / Math.PI);
  return ((a % 360) + 360) % 360;
}

/**
 * Line mode path. As the finger drags from the start point, pieces appear at footprint steps;
 * the direction is softly locked to a 90/45-degree axis (small drift along the leg is ignored). When
 * the finger clearly leaves the axis, a new leg starts from the last piece (L shape); moving back
 * shortens the leg, and returning to the previous axis undoes the leg (no eraser needed). No second
 * piece is placed on the same point.
 */
export class LineBuilder {
  private readonly legs: Leg[];
  private readonly turn: number;

  constructor(
    readonly start: GroundPoint,
    readonly opts: LineOptions,
  ) {
    this.legs = [{ ox: start.x, oz: start.z, dx: 0, dz: 0, n: 0 }];
    // Leg-leave threshold: 3/4 of the spacing, clamped to 0.75..1.5 cells (so turning stays easy with long spacing).
    this.turn = Math.max(12, Math.min(opts.spacing * 0.75, 24));
  }

  /** Number of legs (turns + 1). */
  get legCount(): number {
    return this.legs.length;
  }

  update(p: GroundPoint): LinePiece[] {
    const s = this.opts.spacing;
    for (let guard = 0; guard < 12; guard++) {
      const leg = this.legs[this.legs.length - 1]!;
      const prev = this.legs.length > 1 ? this.legs[this.legs.length - 2]! : null;
      const vx = p.x - leg.ox;
      const vz = p.z - leg.oz;
      if (leg.dx === 0 && leg.dz === 0) {
        if (Math.hypot(vx, vz) < s * 0.5) {
          leg.n = 0;
          // If the new leg has no direction yet and the finger returned to the previous leg's axis, the leg is removed.
          if (prev && this.perp(prev, p) < this.turn) {
            this.legs.pop();
            continue;
          }
          break;
        }
        const [dx, dz] = snapDirection(vx, vz, this.opts.diagonal);
        if (prev && ((dx === prev.dx && dz === prev.dz) || (dx === -prev.dx && dz === -prev.dz))) {
          // Same axis: the previous leg grows or shrinks.
          this.legs.pop();
          continue;
        }
        leg.dx = dx;
        leg.dz = dz;
      }
      const len = Math.hypot(leg.dx, leg.dz);
      const along = (vx * leg.dx + vz * leg.dz) / len;
      const off = this.perp(leg, p);
      const room = this.opts.max - 1 - this.legs.slice(0, -1).reduce((a, l) => a + l.n, 0);
      const n = Math.max(0, Math.min(room, Math.round(along / (s * len))));
      if (off > this.turn) {
        if (n === 0) {
          // Empty leg: pick the direction again (no corner is formed).
          leg.dx = 0;
          leg.dz = 0;
          continue;
        }
        if (room - n > 0 && this.legs.length < 16) {
          leg.n = n;
          this.legs.push({ ox: leg.ox + leg.dx * n * s, oz: leg.oz + leg.dz * n * s, dx: 0, dz: 0, n: 0 });
          continue;
        }
      }
      if (n === 0 && prev && along < s * len * 0.5) {
        this.legs.pop();
        continue;
      }
      leg.n = n;
      break;
    }
    return this.pieces();
  }

  private perp(leg: Leg, p: GroundPoint): number {
    const len = Math.hypot(leg.dx, leg.dz) || 1;
    return Math.abs((p.x - leg.ox) * leg.dz - (p.z - leg.oz) * leg.dx) / len;
  }

  pieces(): LinePiece[] {
    const s = this.opts.spacing;
    const first = this.legs[0]!;
    const out: LinePiece[] = [{ x: this.start.x, z: this.start.z, yaw: first.dx || first.dz ? directionYaw(first.dx, first.dz) : null }];
    const seen = new Set<string>([`${this.start.x},${this.start.z}`]);
    for (const leg of this.legs) {
      const yaw = leg.dx || leg.dz ? directionYaw(leg.dx, leg.dz) : null;
      for (let i = 1; i <= leg.n && out.length < this.opts.max; i++) {
        const x = leg.ox + leg.dx * i * s;
        const z = leg.oz + leg.dz * i * s;
        const k = `${x},${z}`;
        if (seen.has(k)) continue;
        seen.add(k);
        out.push({ x, z, yaw });
      }
    }
    return out;
  }
}

/** Wrap into the 0..359 range. */
export const wrapDeg = (d: number): number => ((Math.round(d) % 360) + 360) % 360;

/** Magnet radius (degrees) to multiples of 15 for the free (1-degree) step. */
export const YAW_MAGNET = 4;

/**
 * Raw angle -> soft snap to the definition's rotation step (docs/15 §3.4, plan §4.5: 90 / 45 / 15 / 1).
 * With a step of 15 or more, it settles on the nearest multiple; at 1 degree it sticks to multiples
 * of 15 within `YAW_MAGNET`. The result is always a multiple of the step (the validator never gives `bad_yaw`).
 */
export function snapYaw(raw: number, step: number): number {
  if (step <= 1) {
    const m = Math.round(raw / 15) * 15;
    return wrapDeg(Math.abs(raw - m) <= YAW_MAGNET ? m : Math.round(raw));
  }
  return wrapDeg(Math.round(raw / step) * step) % 360;
}

/** Number of 15-degree boundaries crossed between two raw angles (haptic ticks, docs/19 §3.2). */
export function yawTicks(prevRaw: number, nextRaw: number, every = 15): number {
  return Math.abs(Math.floor(nextRaw / every) - Math.floor(prevRaw / every));
}

/** Difference between two angles (degrees, -180..180]: prevents wrap-around on the ring handle. */
export function angleDelta(from: number, to: number): number {
  let d = (to - from) % 360;
  if (d <= -180) d += 360;
  if (d > 180) d -= 360;
  return d;
}

/** Angle of a screen point around the center (degrees; since y points down, clockwise is positive = yaw direction). */
export function screenAngle(cx: number, cy: number, x: number, y: number): number {
  return (Math.atan2(y - cy, x - cx) * 180) / Math.PI;
}
