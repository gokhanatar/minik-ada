import { cameraPosition, type Pose, type Ray, type Vec3, type Viewport } from "../camera/rig";

/**
 * Screen ray and projection from a pose (pure). Same math as `CameraRig.screenRay`; picking uses
 * it for both the ray and the screen distance (tolerance, minimum pick area).
 */
export class PoseProjector {
  readonly pos: Vec3 = { x: 0, y: 0, z: 0 };
  private readonly f: Vec3 = { x: 0, y: 0, z: 1 };
  private readonly r: Vec3 = { x: 1, y: 0, z: 0 };
  private readonly u: Vec3 = { x: 0, y: 1, z: 0 };
  private tanV = 1;
  private aspect = 1;
  readonly viewport: Viewport = { width: 1, height: 1 };

  constructor(pose?: Pose, viewport?: Viewport, fovVDeg = 25) {
    if (pose && viewport) this.set(pose, viewport, fovVDeg);
  }

  set(pose: Pose, viewport: Viewport, fovVDeg = 25): this {
    cameraPosition(pose, this.pos);
    const fx = pose.tx - this.pos.x;
    const fy = pose.ty - this.pos.y;
    const fz = pose.tz - this.pos.z;
    const fl = Math.hypot(fx, fy, fz) || 1;
    const f = this.f;
    f.x = fx / fl;
    f.y = fy / fl;
    f.z = fz / fl;
    let rx = f.z;
    let rz = -f.x;
    const rl = Math.hypot(rx, rz) || 1;
    rx /= rl;
    rz /= rl;
    this.r.x = rx;
    this.r.y = 0;
    this.r.z = rz;
    this.u.x = f.y * rz;
    this.u.y = f.z * rx - f.x * rz;
    this.u.z = -f.y * rx;
    this.viewport.width = viewport.width;
    this.viewport.height = viewport.height;
    this.tanV = Math.tan((fovVDeg * Math.PI) / 360);
    this.aspect = viewport.width / Math.max(1, viewport.height);
    return this;
  }

  ray(px: number, py: number): Ray {
    const nx = (2 * px) / this.viewport.width - 1;
    const ny = (2 * py) / this.viewport.height - 1;
    const { f, r, u, tanV, aspect } = this;
    const dx = f.x + r.x * nx * tanV * aspect - u.x * ny * tanV;
    const dy = f.y - u.y * ny * tanV;
    const dz = f.z + r.z * nx * tanV * aspect - u.z * ny * tanV;
    const l = Math.hypot(dx, dy, dz);
    return { o: { ...this.pos }, d: { x: dx / l, y: dy / l, z: dz / l } };
  }

  /** World point -> screen pixel + depth (m); null if behind the camera. */
  project(x: number, y: number, z: number): { x: number; y: number; depth: number } | null {
    const vx = x - this.pos.x;
    const vy = y - this.pos.y;
    const vz = z - this.pos.z;
    const { f, r, u, tanV, aspect } = this;
    const depth = vx * f.x + vy * f.y + vz * f.z;
    if (depth <= 1e-4) return null;
    const cx = vx * r.x + vz * r.z;
    const cy = vx * u.x + vy * u.y + vz * u.z;
    const nx = cx / (depth * tanV * aspect);
    const ny = -cy / (depth * tanV);
    return { x: ((nx + 1) * this.viewport.width) / 2, y: ((ny + 1) * this.viewport.height) / 2, depth };
  }

  /** How many pixels 1 m spans at this depth. */
  pxPerM(depth: number): number {
    return this.viewport.height / 2 / (Math.max(1e-4, depth) * this.tanV);
  }
}
