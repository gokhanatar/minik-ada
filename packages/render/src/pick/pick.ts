import type { islandIndex, worldShape } from "@minik/core";
import type { IslandObjectTuple, Spatial } from "@minik/schema";
import type { Ray } from "../camera/rig";
import { tupleTransform, xformOf, type TransformU } from "../objects/coords";
import type { PoseProjector } from "./projector";

/**
 * Screen point -> uid (docs/19 §3.5), pure. Order: collision boxes (yaw-OBB) -> visual bounding box
 * -> the nearest object within `PICK_TOLERANCE` on screen. An object that appears smaller than
 * `MIN_PICK_SIZE` on screen gets its pick area grown to that size. Units are meters and CSS pixels (= dp).
 */

export const PICK_TOLERANCE = 12;
export const PICK_TOLERANCE_EASY = 20;
export const MIN_PICK_SIZE = 44;
export const MIN_PICK_SIZE_EASY = 56;

/** Box with Y as its vertical axis, rotated only by yaw (m). `u` is the local +x direction (unit), `v` local +z. */
export interface Obb {
  cx: number;
  cz: number;
  ux: number;
  uz: number;
  vx: number;
  vz: number;
  hu: number;
  hv: number;
  y0: number;
  y1: number;
}

export interface PickTarget {
  uid: number;
  boxes: Obb[];
  visual: Obb;
  /** Bounding sphere (m): cheap rejection and screen size. */
  cx: number;
  cy: number;
  cz: number;
  radius: number;
}

type WorldShape = ReturnType<typeof worldShape>;
type IslandIndex = ReturnType<typeof islandIndex>;

const D2_M = 1 / 32; // core D2 unit = 2 U = 1/32 m

/** Core world box (D2, corners: [-x,-z], [+x,-z], [+x,+z], [-x,+z]) -> OBB (m). */
export function obbFromWorldBox(b: WorldShape["boxes"][number]): Obb {
  const x0 = b.xs[0] * D2_M;
  const z0 = b.zs[0] * D2_M;
  const x1 = b.xs[1] * D2_M;
  const z1 = b.zs[1] * D2_M;
  const x2 = b.xs[2] * D2_M;
  const z2 = b.zs[2] * D2_M;
  const lu = Math.hypot(x1 - x0, z1 - z0) || 1e-6;
  const lv = Math.hypot(x2 - x1, z2 - z1) || 1e-6;
  return {
    cx: (x0 + x2) / 2,
    cz: (z0 + z2) / 2,
    ux: (x1 - x0) / lu,
    uz: (z1 - z0) / lu,
    vx: (x2 - x1) / lv,
    vz: (z2 - z1) / lv,
    hu: lu / 2,
    hv: lv / 2,
    y0: b.y0 * D2_M,
    y1: b.y1 * D2_M,
  };
}

/** Local AABB (U) + transform -> OBB (m). */
export function obbFromLocalAabb(min: readonly number[], size: readonly number[], t: TransformU): Obb {
  const xf = xformOf(t);
  const lcx = (min[0]! + size[0]! / 2) / 16;
  const lcz = (min[2]! + size[2]! / 2) / 16;
  const sx = lcx * xf.sx;
  const sz = lcz * xf.sz;
  return {
    cx: xf.x + sx * xf.cos + sz * xf.sin,
    cz: xf.z + sz * xf.cos - sx * xf.sin,
    // local +x = (1, 0) -> (cos, -sin); local +z = (0, 1) -> (sin, cos)
    ux: xf.cos,
    uz: -xf.sin,
    vx: xf.sin,
    vz: xf.cos,
    hu: Math.max(0.01, (size[0]! / 32) * xf.sx),
    hv: Math.max(0.01, (size[2]! / 32) * xf.sz),
    y0: xf.y + (min[1]! / 16) * xf.sy,
    y1: xf.y + ((min[1]! + size[1]!) / 16) * xf.sy,
  };
}

export function targetFrom(uid: number, shape: WorldShape, sp: Spatial, t: TransformU): PickTarget {
  const boxes = shape.boxes.map(obbFromWorldBox);
  const visual = obbFromLocalAabb(sp.visualBounds.min, sp.visualBounds.size, t);
  let radius = Math.hypot(visual.hu, visual.hv, (visual.y1 - visual.y0) / 2);
  for (const b of boxes) {
    const r = Math.hypot(b.cx - visual.cx, b.cz - visual.cz) + Math.hypot(b.hu, b.hv);
    if (r > radius) radius = r;
  }
  return { uid, boxes, visual, cx: visual.cx, cy: (visual.y0 + visual.y1) / 2, cz: visual.cz, radius: radius + 0.05 };
}

const targetCache = new WeakMap<IslandIndex, PickTarget[]>();

/** Pick targets from the core island index; cached by index identity. */
export function targetsFromIndex(idx: IslandIndex): PickTarget[] {
  const hit = targetCache.get(idx);
  if (hit) return hit;
  const out: PickTarget[] = [];
  for (const [uid, e] of idx.shapes) out.push(targetFrom(uid, e.shape, e.sp, tupleTransform(e.tuple as IslandObjectTuple)));
  targetCache.set(idx, out);
  return out;
}

/** Ray vs yaw-OBB intersection: entry t (m) or null. 0 if the ray starts inside the box. */
export function rayObb(ray: Ray, b: Obb): number | null {
  const rx = ray.o.x - b.cx;
  const rz = ray.o.z - b.cz;
  const o = [rx * b.ux + rz * b.uz, ray.o.y - (b.y0 + b.y1) / 2, rx * b.vx + rz * b.vz];
  const d = [ray.d.x * b.ux + ray.d.z * b.uz, ray.d.y, ray.d.x * b.vx + ray.d.z * b.vz];
  const h = [b.hu, (b.y1 - b.y0) / 2, b.hv];
  let t0 = -Infinity;
  let t1 = Infinity;
  for (let i = 0; i < 3; i++) {
    const oi = o[i]!;
    const di = d[i]!;
    const hi = h[i]!;
    if (Math.abs(di) < 1e-12) {
      if (oi < -hi || oi > hi) return null;
      continue;
    }
    let a = (-hi - oi) / di;
    let c = (hi - oi) / di;
    if (a > c) [a, c] = [c, a];
    if (a > t0) t0 = a;
    if (c < t1) t1 = c;
    if (t0 > t1) return null;
  }
  if (t1 < 0) return null;
  return Math.max(0, t0);
}

function sphereMiss(ray: Ray, t: PickTarget): boolean {
  const vx = t.cx - ray.o.x;
  const vy = t.cy - ray.o.y;
  const vz = t.cz - ray.o.z;
  const along = vx * ray.d.x + vy * ray.d.y + vz * ray.d.z;
  const d2 = vx * vx + vy * vy + vz * vz - along * along;
  return d2 > t.radius * t.radius || (along < -t.radius);
}

export interface PickOptions {
  tolerancePx: number;
  minSizePx: number;
  /** Unpickable ones (e.g. a faded occluder, docs/18 §3.9). */
  skip?: (uid: number) => boolean;
}

export interface PickHit {
  uid: number;
  kind: "collision" | "visual" | "near";
  /** collision/visual: ray length (m); near: screen distance (px). */
  score: number;
}

function obbCorners(b: Obb): Array<[number, number, number]> {
  const out: Array<[number, number, number]> = [];
  for (const su of [-1, 1]) for (const sv of [-1, 1]) for (const y of [b.y0, b.y1]) out.push([b.cx + su * b.hu * b.ux + sv * b.hv * b.vx, y, b.cz + su * b.hu * b.uz + sv * b.hv * b.vz]);
  return out;
}

/** Screen rectangle of the target (projection of the visual box's 8 corners); grown to the minimum size if small. */
export function screenRect(t: PickTarget, proj: PoseProjector, minSizePx: number): { x0: number; y0: number; x1: number; y1: number; depth: number } | null {
  let x0 = Infinity;
  let y0 = Infinity;
  let x1 = -Infinity;
  let y1 = -Infinity;
  let depth = Infinity;
  for (const [x, y, z] of obbCorners(t.visual)) {
    const p = proj.project(x, y, z);
    if (!p) return null;
    if (p.x < x0) x0 = p.x;
    if (p.x > x1) x1 = p.x;
    if (p.y < y0) y0 = p.y;
    if (p.y > y1) y1 = p.y;
    if (p.depth < depth) depth = p.depth;
  }
  const grow = (a: number, b: number): [number, number] => {
    if (b - a >= minSizePx) return [a, b];
    const m = (a + b) / 2;
    return [m - minSizePx / 2, m + minSizePx / 2];
  };
  [x0, x1] = grow(x0, x1);
  [y0, y1] = grow(y0, y1);
  return { x0, y0, x1, y1, depth };
}

export function pickObject(ray: Ray, targets: readonly PickTarget[], opts: PickOptions, proj?: PoseProjector, at?: { x: number; y: number }): PickHit | null {
  let best: PickHit | null = null;
  // 1) collision boxes
  for (const t of targets) {
    if (opts.skip?.(t.uid) || sphereMiss(ray, t)) continue;
    for (const b of t.boxes) {
      const d = rayObb(ray, b);
      if (d !== null && (!best || d < best.score)) best = { uid: t.uid, kind: "collision", score: d };
    }
  }
  if (best) return best;
  // 2) visual bounding box
  for (const t of targets) {
    if (opts.skip?.(t.uid) || sphereMiss(ray, t)) continue;
    const d = rayObb(ray, t.visual);
    if (d !== null && (!best || d < best.score)) best = { uid: t.uid, kind: "visual", score: d };
  }
  if (best || !proj || !at) return best;
  // 3) screen proximity: 0 inside the grown area of a small object; outside it, distance to the edge <= tolerance.
  let bestDepth = Infinity;
  for (const t of targets) {
    if (opts.skip?.(t.uid)) continue;
    const c = proj.project(t.cx, t.cy, t.cz);
    if (!c) continue;
    const rPx = t.radius * proj.pxPerM(c.depth);
    const reach = Math.max(rPx, opts.minSizePx / 2) + opts.tolerancePx;
    if (Math.hypot(c.x - at.x, c.y - at.y) > reach) continue;
    const r = screenRect(t, proj, opts.minSizePx);
    if (!r) continue;
    const dx = Math.max(r.x0 - at.x, 0, at.x - r.x1);
    const dy = Math.max(r.y0 - at.y, 0, at.y - r.y1);
    const dist = Math.hypot(dx, dy);
    if (dist > opts.tolerancePx) continue;
    if (!best || dist < best.score || (dist === best.score && r.depth < bestDepth)) {
      best = { uid: t.uid, kind: "near", score: dist };
      bestDepth = r.depth;
    }
  }
  return best;
}
