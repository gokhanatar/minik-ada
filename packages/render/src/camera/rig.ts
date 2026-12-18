/**
 * Camera rig (docs/18): pure math, knows nothing of Babylon. The desired pose changes with input,
 * limits are applied here; the current pose approaches the desired one with a critically damped spring.
 * No per-frame allocation (pooled vectors).
 */

export interface Pose {
  tx: number;
  ty: number;
  tz: number;
  /** degrees; wraps 0..360 */
  yaw: number;
  /** degrees; angle from horizontal */
  tilt: number;
  /** meters */
  dist: number;
}

export interface Bounds {
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
  /** Radius of the island's bounding sphere (including the tallest object), m. */
  radius: number;
}

export interface Viewport {
  width: number;
  height: number;
}

export type CameraMode = "island" | "build" | "overview";

export interface RigOptions {
  fovV?: number; // degrees
  dMin?: number;
  tiltMin?: number;
  tiltMax?: number;
  terrainHeight?: (x: number, z: number) => number;
}

export const DEFAULT_POSE: Pose = { tx: 0, ty: 0, tz: 0, yaw: 45, tilt: 40, dist: 18 };

const DEG = Math.PI / 180;
const T_POS = 0.12;
const T_ZOOM = 0.1;
const T_ANG = 0.1;
const TA = 0.3;
const DT_MAX = 1 / 20;
const BOUND_PAD = 2;
const RUBBER = 1.5;
const RUBBER_K = 0.3;

export interface Vec3 {
  x: number;
  y: number;
  z: number;
}

export interface Ray {
  o: Vec3;
  d: Vec3;
}

/** Critically damped spring, closed form (docs/18 §3.4). */
export function smooth(x: number, v: number, target: number, T: number, dt: number): [number, number] {
  const w = 2 / T;
  const e = Math.exp(-w * dt);
  const diff = x - target;
  const g = (v + w * diff) * dt;
  return [target + (diff + g) * e, (v - w * g) * e];
}

const wrapDeg = (a: number) => ((a % 360) + 360) % 360;
const shortestDelta = (from: number, to: number) => ((((to - from) % 360) + 540) % 360) - 180;
const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));
const ease = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);

export function cameraPosition(p: Pose, out: Vec3): Vec3 {
  const ct = Math.cos(p.tilt * DEG);
  out.x = p.tx + p.dist * ct * Math.sin(p.yaw * DEG);
  out.y = p.ty + p.dist * Math.sin(p.tilt * DEG);
  out.z = p.tz + p.dist * ct * Math.cos(p.yaw * DEG);
  return out;
}

export class CameraRig {
  readonly desired: Pose = { ...DEFAULT_POSE };
  readonly current: Pose = { ...DEFAULT_POSE };
  private readonly vel = { tx: 0, ty: 0, tz: 0, yaw: 0, tilt: 0, lnDist: 0 };
  private readonly inertia = { x: 0, z: 0, yaw: 0, active: false };
  private readonly samples: Array<{ t: number; x: number; z: number; yaw: number }> = [];
  private flight: { from: Pose; to: Pose; t: number; dur: number } | null = null;
  private savedForOverview: Pose | null = null;
  private fingerDown = false;
  private clock = 0;
  private tiltPresetIx = 0;
  bounds: Bounds = { minX: -8, maxX: 8, minZ: -8, maxZ: 8, radius: 12 };
  viewport: Viewport = { width: 390, height: 844 };
  mode: CameraMode = "island";
  reducedMotion = false;
  yawSnap = false;
  /** Camera follow: stops when the user moves the camera manually, resumes with a new subject or `resumeFollow`. */
  followPaused = false;
  /** Whether it is at rest (docs/18 §3.10): rendering can skip recomputing matrices. */
  still = false;

  private readonly fovV: number;
  private readonly dMin: number;
  private readonly tiltMinBase: number;
  private readonly tiltMax: number;
  private readonly terrain: (x: number, z: number) => number;
  private readonly tmpPos: Vec3 = { x: 0, y: 0, z: 0 };
  private readonly tmpA: Vec3 = { x: 0, y: 0, z: 0 };
  private readonly tmpB: Vec3 = { x: 0, y: 0, z: 0 };
  private readonly ray: Ray = { o: { x: 0, y: 0, z: 0 }, d: { x: 0, y: 0, z: 0 } };

  constructor(o: RigOptions = {}) {
    this.fovV = o.fovV ?? 25;
    this.dMin = o.dMin ?? 3;
    this.tiltMinBase = o.tiltMin ?? 15;
    this.tiltMax = o.tiltMax ?? 80;
    this.terrain = o.terrainHeight ?? (() => 0);
  }

  // ---- limits ----

  dMax(): number {
    const aspect = this.viewport.width / Math.max(1, this.viewport.height);
    const fovH = 2 * Math.atan(Math.tan((this.fovV * DEG) / 2) * aspect);
    const half = Math.min(this.fovV * DEG, fovH) / 2;
    return Math.max(12, (1.15 * this.bounds.radius) / Math.sin(half));
  }

  private tiltMinFor(dist: number): number {
    const dm = this.dMax();
    const base = this.mode === "build" ? 25 : this.tiltMinBase;
    if (dist <= 0.6 * dm) return base;
    return base + (Math.max(base, 25) - base) * clamp((dist - 0.6 * dm) / (0.4 * dm), 0, 1);
  }

  private clampDesired(): void {
    const d = this.desired;
    d.dist = clamp(d.dist, this.dMin, this.dMax());
    d.tilt = clamp(d.tilt, this.tiltMinFor(d.dist), this.tiltMax);
    d.yaw = wrapDeg(d.yaw);
    const b = this.bounds;
    const lo = { x: b.minX - BOUND_PAD, z: b.minZ - BOUND_PAD };
    const hi = { x: b.maxX + BOUND_PAD, z: b.maxZ + BOUND_PAD };
    const band = (v: number, l: number, h: number) => {
      if (!this.fingerDown || this.reducedMotion) return clamp(v, l, h);
      if (v < l) return l - Math.min(RUBBER, (l - v) * RUBBER_K);
      if (v > h) return h + Math.min(RUBBER, (v - h) * RUBBER_K);
      return v;
    };
    const nx = band(d.tx, lo.x, hi.x);
    const nz = band(d.tz, lo.z, hi.z);
    if (nx !== d.tx) this.inertia.x = 0;
    if (nz !== d.tz) this.inertia.z = 0;
    d.tx = nx;
    d.tz = nz;
    d.ty = this.terrain(d.tx, d.tz);
  }

  // ---- screen ray ----

  /** Ray from a screen point into the world (left-handed, y up; same as Babylon). */
  screenRay(px: number, py: number, pose: Pose = this.desired): Ray {
    const pos = cameraPosition(pose, this.ray.o);
    const fx = pose.tx - pos.x;
    const fy = pose.ty - pos.y;
    const fz = pose.tz - pos.z;
    const fl = Math.hypot(fx, fy, fz) || 1;
    const f = this.tmpA;
    f.x = fx / fl;
    f.y = fy / fl;
    f.z = fz / fl;
    // right = up x forward (left-handed)
    let rx = f.z;
    let rz = -f.x;
    const rl = Math.hypot(rx, rz) || 1;
    rx /= rl;
    rz /= rl;
    // camera up = forward x right (right = (rx, 0, rz))
    const u = this.tmpB;
    u.x = f.y * rz;
    u.y = f.z * rx - f.x * rz;
    u.z = -f.y * rx;
    const aspect = this.viewport.width / Math.max(1, this.viewport.height);
    const tanV = Math.tan((this.fovV * DEG) / 2);
    const nx = (2 * px) / this.viewport.width - 1;
    const ny = (2 * py) / this.viewport.height - 1;
    const d = this.ray.d;
    d.x = f.x + rx * nx * tanV * aspect - u.x * ny * tanV;
    d.y = f.y - u.y * ny * tanV;
    d.z = f.z + rz * nx * tanV * aspect - u.z * ny * tanV;
    const dl = Math.hypot(d.x, d.y, d.z);
    d.x /= dl;
    d.y /= dl;
    d.z /= dl;
    return this.ray;
  }

  /** Intersection of the ray with the plane y = h; null if above the horizon. */
  groundPoint(px: number, py: number, h = this.desired.ty, pose: Pose = this.desired): { x: number; z: number } | null {
    const r = this.screenRay(px, py, pose);
    if (r.d.y > -1e-4) return null;
    const t = (h - r.o.y) / r.d.y;
    return { x: r.o.x + r.d.x * t, z: r.o.z + r.d.z * t };
  }

  // ---- intents ----

  beginGesture(): void {
    this.fingerDown = true;
    this.followPaused = true;
    this.inertia.active = false;
    this.flight = null;
    this.samples.length = 0;
    if (this.mode === "overview") this.mode = "island";
  }

  endGesture(): void {
    this.fingerDown = false;
    const s = this.samples;
    if (!this.reducedMotion && s.length >= 2) {
      const a = s[0]!;
      const b = s[s.length - 1]!;
      const dt = Math.max(1e-3, b.t - a.t);
      const vx = (b.x - a.x) / dt;
      const vz = (b.z - a.z) / dt;
      const vy = shortestDelta(a.yaw, b.yaw) / dt;
      if (Math.hypot(vx, vz) >= 0.15 || Math.abs(vy) >= 8) {
        this.inertia.x = Math.hypot(vx, vz) >= 0.15 ? vx : 0;
        this.inertia.z = Math.hypot(vx, vz) >= 0.15 ? vz : 0;
        this.inertia.yaw = Math.abs(vy) >= 8 ? vy : 0;
        this.inertia.active = true;
      }
    }
    if (this.yawSnap) {
      const snapped = Math.round(this.desired.yaw / 15) * 15;
      if (Math.abs(shortestDelta(this.desired.yaw, snapped)) < 5) this.desired.yaw = wrapDeg(snapped);
    }
    this.clampDesired();
  }

  private sample(): void {
    const s = this.samples;
    s.push({ t: this.clock, x: this.desired.tx, z: this.desired.tz, yaw: this.desired.yaw });
    while (s.length > 2 && this.clock - s[0]!.t > 0.08) s.shift();
  }

  /** The ground point under the finger stays with the finger (docs/18 §3.5). */
  pan(fromPx: number, fromPy: number, toPx: number, toPy: number): void {
    const a = this.groundPoint(fromPx, fromPy);
    const b = this.groundPoint(toPx, toPy);
    const nominal = this.worldPerPixel();
    let dx: number;
    let dz: number;
    if (a && b) {
      dx = a.x - b.x;
      dz = a.z - b.z;
    } else {
      // Above the horizon: nominal speed.
      const yaw = this.desired.yaw * DEG;
      const sx = (toPx - fromPx) * nominal;
      const sy = (toPy - fromPy) * nominal;
      dx = -sx * Math.cos(yaw) - sy * Math.sin(yaw);
      dz = sx * Math.sin(yaw) - sy * Math.cos(yaw);
    }
    const maxStep = 3 * nominal * Math.hypot(toPx - fromPx, toPy - fromPy);
    const len = Math.hypot(dx, dz);
    if (len > maxStep && len > 0) {
      dx *= maxStep / len;
      dz *= maxStep / len;
    }
    this.desired.tx += dx;
    this.desired.tz += dz;
    this.clampDesired();
    this.sample();
  }

  resumeFollow(): void {
    this.followPaused = false;
  }

  /** Screen position of a world point (CSS px, inverse of `screenRay`); null if behind the camera. */
  project(x: number, y: number, z: number, pose: Pose = this.desired): { x: number; y: number } | null {
    const pos = cameraPosition(pose, this.tmpPos);
    const fx = pose.tx - pos.x;
    const fy = pose.ty - pos.y;
    const fz = pose.tz - pos.z;
    const fl = Math.hypot(fx, fy, fz) || 1;
    const f = { x: fx / fl, y: fy / fl, z: fz / fl };
    let rx = f.z;
    let rz = -f.x;
    const rl = Math.hypot(rx, rz) || 1;
    rx /= rl;
    rz /= rl;
    const u = { x: f.y * rz, y: f.z * rx - f.x * rz, z: -f.y * rx };
    const vx = x - pos.x;
    const vy = y - pos.y;
    const vz = z - pos.z;
    const depth = vx * f.x + vy * f.y + vz * f.z;
    if (depth <= 0.01) return null;
    const aspect = this.viewport.width / Math.max(1, this.viewport.height);
    const tanV = Math.tan((this.fovV * DEG) / 2);
    const nx = (vx * rx + vz * rz) / (depth * tanV * aspect);
    const ny = -(vx * u.x + vy * u.y + vz * u.z) / (depth * tanV);
    return { x: ((nx + 1) / 2) * this.viewport.width, y: ((ny + 1) / 2) * this.viewport.height };
  }

  /**
   * Keeps the subject comfortably framed (docs/18 §3.8 pattern): if it leaves the central ~60% x 36%
   * box of the screen, the target slides gently (T ~ 0.3 s); distance, yaw and pitch stay unchanged.
   * Called once per frame.
   */
  follow(x: number, y: number, z: number, dt: number): void {
    if (this.followPaused || this.fingerDown || this.flight || this.mode === "overview") return;
    const s = this.project(x, y, z);
    if (!s) return;
    const { width: w, height: h } = this.viewport;
    const tx = clamp(s.x, 0.2 * w, 0.8 * w);
    const ty = clamp(s.y, 0.22 * h, 0.58 * h);
    if (Math.abs(tx - s.x) < 1 && Math.abs(ty - s.y) < 1) return;
    const k = 1 - Math.exp(-Math.min(dt, DT_MAX) / 0.3);
    this.pan(s.x, s.y, s.x + (tx - s.x) * k, s.y + (ty - s.y) * k);
  }

  /** World meters per pixel at the center of the screen. */
  worldPerPixel(): number {
    return (2 * this.desired.dist * Math.tan((this.fovV * DEG) / 2)) / this.viewport.height;
  }

  /** Pinch: the ground point under the midpoint stays fixed on screen. */
  zoom(scale: number, atPx: number, atPy: number): void {
    if (!(scale > 0) || !Number.isFinite(scale)) return;
    const before = this.groundPoint(atPx, atPy);
    this.desired.dist /= scale;
    this.clampDesired();
    const after = this.groundPoint(atPx, atPy);
    if (before && after) {
      this.desired.tx += before.x - after.x;
      this.desired.tz += before.z - after.z;
      this.clampDesired();
    }
  }

  /** Twist: the pivot is the ground point under the midpoint. */
  yaw(radians: number, atPx: number, atPy: number): void {
    const pivot = this.groundPoint(atPx, atPy) ?? { x: this.desired.tx, z: this.desired.tz };
    const deg = -radians / DEG;
    const a = deg * DEG;
    const ox = this.desired.tx - pivot.x;
    const oz = this.desired.tz - pivot.z;
    // as yaw increases the camera turns clockwise; the target rotates around the pivot by the same angle
    this.desired.tx = pivot.x + ox * Math.cos(a) + oz * Math.sin(a);
    this.desired.tz = pivot.z - ox * Math.sin(a) + oz * Math.cos(a);
    this.desired.yaw += deg;
    this.clampDesired();
    this.sample();
  }

  /** Two-finger vertical: dragging up raises the camera toward overhead (0.25 degrees / dp). */
  tilt(dyPx: number): void {
    this.desired.tilt -= 0.25 * dyPx;
    this.clampDesired();
  }

  private fly(to: Pose, dur: number): void {
    const target = { ...to };
    if (this.reducedMotion) {
      Object.assign(this.desired, target);
      Object.assign(this.current, target);
      this.clampDesired();
      return;
    }
    this.flight = { from: { ...this.desired }, to: target, t: 0, dur };
  }

  reset(focusX: number, focusZ: number): void {
    this.mode = "island";
    this.fly({ tx: focusX, ty: this.terrain(focusX, focusZ), tz: focusZ, yaw: 45, tilt: 40, dist: 18 }, 0.45);
  }

  /** Focus: the object's bounding sphere fills 60% of the visible window's short edge; never zooms out. */
  focus(x: number, y: number, z: number, radius: number | null): void {
    let dist = this.desired.dist * 0.6;
    if (radius !== null) {
      const tanV = Math.tan((this.fovV * DEG) / 2);
      const aspect = this.viewport.width / Math.max(1, this.viewport.height);
      const short = Math.min(tanV, tanV * aspect);
      dist = Math.min(this.desired.dist, radius / (0.6 * short));
    }
    this.followPaused = false;
    this.fly({ ...this.desired, tx: x, ty: y, tz: z, dist: Math.max(this.dMin, dist) }, 0.35);
  }

  toggleOverview(): void {
    if (this.mode === "overview" && this.savedForOverview) {
      this.mode = "island";
      this.fly(this.savedForOverview, 0.6);
      this.savedForOverview = null;
      return;
    }
    this.savedForOverview = { ...this.desired };
    this.mode = "overview";
    const b = this.bounds;
    const cx = (b.minX + b.maxX) / 2;
    const cz = (b.minZ + b.maxZ) / 2;
    this.fly({ tx: cx, ty: this.terrain(cx, cz), tz: cz, yaw: this.desired.yaw, tilt: 55, dist: this.dMax() }, 0.6);
  }

  zoomStep(dir: 1 | -1): void {
    this.desired.dist *= dir > 0 ? 0.8 : 1.25;
    this.clampDesired();
  }

  yawStep(dir: 1 | -1): void {
    this.desired.yaw += 45 * dir;
    this.clampDesired();
  }

  tiltPreset(): void {
    const presets = [25, 40, 65];
    this.tiltPresetIx = (this.tiltPresetIx + 1) % presets.length;
    this.desired.tilt = presets[this.tiltPresetIx]!;
    this.clampDesired();
  }

  // ---- frame update ----

  update(dtIn: number): Pose {
    const dt = Math.min(DT_MAX, Math.max(0, dtIn));
    this.clock += dt;

    if (this.flight) {
      const f = this.flight;
      f.t += dt;
      const k = ease(clamp(f.t / f.dur, 0, 1));
      const d = this.desired;
      d.tx = f.from.tx + (f.to.tx - f.from.tx) * k;
      d.ty = f.from.ty + (f.to.ty - f.from.ty) * k;
      d.tz = f.from.tz + (f.to.tz - f.from.tz) * k;
      d.yaw = wrapDeg(f.from.yaw + shortestDelta(f.from.yaw, f.to.yaw) * k);
      d.tilt = f.from.tilt + (f.to.tilt - f.from.tilt) * k;
      d.dist = Math.exp(Math.log(f.from.dist) + (Math.log(f.to.dist) - Math.log(f.from.dist)) * k);
      if (f.t >= f.dur) this.flight = null;
      this.clampDesired();
    } else if (this.inertia.active && !this.fingerDown) {
      const i = this.inertia;
      this.desired.tx += i.x * dt;
      this.desired.tz += i.z * dt;
      this.desired.yaw += i.yaw * dt;
      const decay = Math.exp(-dt / TA);
      i.x *= decay;
      i.z *= decay;
      i.yaw *= decay;
      if (Math.hypot(i.x, i.z) < 0.05 && Math.abs(i.yaw) < 1) i.active = false;
      this.clampDesired();
    }

    const k = this.fingerDown ? 0.5 : 1;
    const c = this.current;
    const d = this.desired;
    const v = this.vel;
    [c.tx, v.tx] = smooth(c.tx, v.tx, d.tx, T_POS * k, dt);
    [c.ty, v.ty] = smooth(c.ty, v.ty, d.ty, T_POS * k, dt);
    [c.tz, v.tz] = smooth(c.tz, v.tz, d.tz, T_POS * k, dt);
    const yawTarget = c.yaw + shortestDelta(c.yaw, d.yaw);
    [c.yaw, v.yaw] = smooth(c.yaw, v.yaw, yawTarget, T_ANG * k, dt);
    c.yaw = wrapDeg(c.yaw);
    [c.tilt, v.tilt] = smooth(c.tilt, v.tilt, d.tilt, T_ANG * k, dt);
    let ln = Math.log(c.dist);
    [ln, v.lnDist] = smooth(ln, v.lnDist, Math.log(d.dist), T_ZOOM * k, dt);
    c.dist = Math.exp(ln);

    // Rest threshold: 1 mm / 0.01 degrees.
    const near =
      Math.abs(c.tx - d.tx) < 1e-3 &&
      Math.abs(c.tz - d.tz) < 1e-3 &&
      Math.abs(shortestDelta(c.yaw, d.yaw)) < 0.01 &&
      Math.abs(c.tilt - d.tilt) < 0.01 &&
      Math.abs(c.dist - d.dist) < 1e-3;
    if (near && !this.flight && !this.inertia.active) {
      Object.assign(c, d);
      v.tx = v.ty = v.tz = v.yaw = v.tilt = v.lnDist = 0;
      this.still = true;
    } else {
      this.still = false;
    }

    // Ground guard: the camera cannot go below 0.5 m under the terrain; pitch is raised (on the current value).
    for (let i = 0; i < 16; i++) {
      const p = cameraPosition(c, this.tmpPos);
      if (p.y >= this.terrain(p.x, p.z) + 0.5 || c.tilt >= 89) break;
      c.tilt = Math.min(89, c.tilt + 2);
    }

    // Guard against infinite values.
    if (![c.tx, c.ty, c.tz, c.yaw, c.tilt, c.dist].every(Number.isFinite)) {
      Object.assign(c, DEFAULT_POSE);
      Object.assign(d, DEFAULT_POSE);
      v.tx = v.ty = v.tz = v.yaw = v.tilt = v.lnDist = 0;
    }
    return c;
  }
}
