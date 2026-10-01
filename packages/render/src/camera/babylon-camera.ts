import { TargetCamera, Vector3, type Scene } from "@babylonjs/core";
import { cameraPosition, type CameraRig, type Vec3 } from "./rig";

/** Kamera düzeneğinin pozunu Babylon kamerasına uygular (docs/18 §3.10). */
export class RigCamera {
  readonly camera: TargetCamera;
  private readonly tmp: Vec3 = { x: 0, y: 0, z: 0 };
  private readonly target = new Vector3();

  constructor(
    scene: Scene,
    private readonly rig: CameraRig,
  ) {
    this.camera = new TargetCamera("main", new Vector3(0, 10, -10), scene);
    this.camera.fov = (25 * Math.PI) / 180;
    this.camera.minZ = 0.3;
    scene.activeCamera = this.camera;
  }

  update(dt: number, viewportW: number, viewportH: number): void {
    this.rig.viewport.width = viewportW;
    this.rig.viewport.height = viewportH;
    const p = this.rig.update(dt);
    const pos = cameraPosition(p, this.tmp);
    this.camera.position.set(pos.x, pos.y, pos.z);
    this.target.set(p.tx, p.ty, p.tz);
    this.camera.setTarget(this.target);
    this.camera.minZ = Math.max(0.3, p.dist * 0.05);
    this.camera.maxZ = p.dist + 2 * this.rig.bounds.radius + 600;
  }
}
