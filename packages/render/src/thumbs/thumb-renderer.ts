import { Camera } from "@babylonjs/core/Cameras/camera.js";
import { Color3, Color4 } from "@babylonjs/core/Maths/math.color.js";
import { DirectionalLight } from "@babylonjs/core/Lights/directionalLight.js";
import { Engine } from "@babylonjs/core/Engines/engine.js";
import { FreeCamera } from "@babylonjs/core/Cameras/freeCamera.js";
import { HemisphericLight } from "@babylonjs/core/Lights/hemisphericLight.js";
import { Vector3 } from "@babylonjs/core/Maths/math.vector.js";
import { Scene } from "@babylonjs/core/scene.js";
import type { Mesh } from "@babylonjs/core/Meshes/mesh.js";
import type { StandardMaterial } from "@babylonjs/core/Materials/standardMaterial.js";
import { bounds, type Mesh as GeoMesh } from "@minik/geo";
import { createPaletteMaterial } from "../materials";
import { geoToBabylon } from "../objects/babylon-mesh";
import { frameBounds, THUMB_PX } from "./framing";
import type { ThumbRendererLike } from "./thumbnail-service";

/**
 * Offscreen thumbnail generator (docs/35 §3.8 family 1, docs/14 §3.17.2 step 13): a separate small WebGL
 * context (256 px, transparent background), fixed daylight and angle. Until the mesh is ready (shader
 * compilation) `capture` returns null; once ready, a single frame is drawn and a PNG data URL is taken.
 */
export class ThumbRenderer implements ThumbRendererLike {
  private readonly engine: Engine;
  private readonly scene: Scene;
  private readonly camera: FreeCamera;
  private readonly canvas: HTMLCanvasElement;
  private current: { key: string; mesh: Mesh } | null = null;
  private readonly material: StandardMaterial;

  /** null if there is no WebGL. */
  static tryCreate(px = THUMB_PX): ThumbRenderer | null {
    try {
      return new ThumbRenderer(px);
    } catch {
      return null;
    }
  }

  private constructor(px: number) {
    this.canvas = document.createElement("canvas");
    this.canvas.width = px;
    this.canvas.height = px;
    this.engine = new Engine(this.canvas, true, { preserveDrawingBuffer: true, premultipliedAlpha: false, alpha: true, stencil: false }, false);
    this.scene = new Scene(this.engine);
    this.scene.clearColor = new Color4(0, 0, 0, 0);
    this.scene.ambientColor = new Color3(1, 1, 1);
    const hemi = new HemisphericLight("thumb_sky", new Vector3(0, 1, 0), this.scene);
    hemi.intensity = 0.75;
    hemi.groundColor = new Color3(0.55, 0.5, 0.6);
    const sun = new DirectionalLight("thumb_sun", new Vector3(0.5, -1, 0.8), this.scene);
    sun.intensity = 0.65;
    this.camera = new FreeCamera("thumb_cam", new Vector3(0, 0, -10), this.scene);
    this.camera.mode = Camera.ORTHOGRAPHIC_CAMERA;
    this.camera.minZ = 0.01;
    this.camera.maxZ = 1000;
    this.material = createPaletteMaterial(this.scene);
  }

  capture(key: string, geo: GeoMesh): string | null | false {
    try {
      if (this.current?.key !== key) {
        this.current?.mesh.dispose();
        const mesh = geoToBabylon(`thumb_${key}`, geo, this.scene, this.material);
        const b = bounds(geo);
        const f = frameBounds(b.min, b.max);
        this.camera.position.set(f.position[0], f.position[1], f.position[2]);
        this.camera.setTarget(new Vector3(f.target[0], f.target[1], f.target[2]));
        this.camera.orthoLeft = -f.half;
        this.camera.orthoRight = f.half;
        this.camera.orthoTop = f.half;
        this.camera.orthoBottom = -f.half;
        this.current = { key, mesh };
      }
      const cur = this.current!;
      if (!this.scene.isReady() || !cur.mesh.isReady(true)) return null;
      this.scene.render();
      const url = this.canvas.toDataURL("image/png");
      cur.mesh.dispose();
      this.current = null;
      return url;
    } catch {
      this.current?.mesh.dispose();
      this.current = null;
      return false;
    }
  }

  dispose(): void {
    this.current?.mesh.dispose();
    this.current = null;
    this.scene.dispose();
    this.engine.dispose();
  }
}
