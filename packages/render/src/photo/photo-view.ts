import { Camera } from "@babylonjs/core/Cameras/camera.js";
import { CreateScreenshotUsingRenderTargetAsync } from "@babylonjs/core/Misc/screenshotTools.js";
import { Effect } from "@babylonjs/core/Materials/effect.js";
import { PostProcess } from "@babylonjs/core/PostProcesses/postProcess.js";
import { TargetCamera } from "@babylonjs/core/Cameras/targetCamera.js";
import { Texture } from "@babylonjs/core/Materials/Textures/texture.js";
import { Vector3 } from "@babylonjs/core/Maths/math.vector.js";
import type { AbstractEngine } from "@babylonjs/core/Engines/abstractEngine.js";
import type { Scene } from "@babylonjs/core/scene.js";
import { cameraPosition, type Vec3 } from "../camera/rig";
import type { PhotoPose, PhotoRig } from "./photo-rig";
import { filterMatrix, tiltMaxRadius, type PostSettings } from "./post";
import { frameFov, type Rect, type Size } from "./ratio";

/**
 * Photo mode view (docs/31 §3.2, §3.7, §3.12): a separate Babylon camera, preview post-processing
 * (two-pass tilt-shift + color/vignette) and offscreen output capture. Does not touch the game camera;
 * the previously active camera returns on exit.
 */

const DEG = Math.PI / 180;

Effect.ShadersStore["photoBlurFragmentShader"] = `
precision highp float;
varying vec2 vUV;
uniform sampler2D textureSampler;
uniform vec2 dir;
uniform vec2 texel;
uniform vec4 frame;
uniform vec3 tilt;
void main(void) {
  float v = ((1.0 - vUV.y) - frame.y) / frame.w;
  float hw = tilt.y;
  float wgt = smoothstep(0.0, max(0.05, hw), abs(v - tilt.x) - hw);
  float r = tilt.z * wgt;
  if (r < 0.5) { gl_FragColor = texture2D(textureSampler, vUV); return; }
  vec4 acc = vec4(0.0);
  for (int i = 0; i < 13; i++) {
    float o = (float(i) / 12.0 * 2.0 - 1.0) * r;
    acc += texture2D(textureSampler, vUV + dir * texel * o);
  }
  gl_FragColor = acc / 13.0;
}`;

Effect.ShadersStore["photoColorFragmentShader"] = `
precision highp float;
varying vec2 vUV;
uniform sampler2D textureSampler;
uniform vec4 m0;
uniform vec4 m1;
uniform vec4 m2;
uniform vec4 frame;
uniform vec2 vig;
void main(void) {
  vec4 c = texture2D(textureSampler, vUV);
  vec3 o = vec3(dot(m0.xyz, c.rgb) + m0.w, dot(m1.xyz, c.rgb) + m1.w, dot(m2.xyz, c.rgb) + m2.w);
  float u = (vUV.x - frame.x) / frame.z;
  float v = ((1.0 - vUV.y) - frame.y) / frame.w;
  float a = vig.y;
  vec2 k = vec2(max(1.0, a), max(1.0, 1.0 / a));
  float r = length(vec2(u - 0.5, v - 0.5) * k) / length(0.5 * k);
  float f = 1.0 - 0.6 * vig.x * smoothstep(0.45, 1.0, r);
  gl_FragColor = vec4(clamp(o * f, 0.0, 1.0), c.a);
}`;

/** Photo camera: applies the pose to the Babylon camera; horizon tilt is the camera's z rotation. */
export class PhotoCamera {
  readonly camera: TargetCamera;
  private readonly tmp: Vec3 = { x: 0, y: 0, z: 0 };
  private readonly target = new Vector3();
  private prev: Camera | null = null;

  constructor(
    private readonly scene: Scene,
    private readonly rig: PhotoRig,
  ) {
    this.camera = new TargetCamera("photo", new Vector3(0, 10, -10), scene, false);
    this.camera.minZ = 0.1;
  }

  activate(): void {
    this.prev = this.scene.activeCamera;
    this.scene.activeCamera = this.camera;
  }

  deactivate(): void {
    if (this.prev) this.scene.activeCamera = this.prev;
    this.prev = null;
  }

  /** Preview: the camera draws the full screen; the framing mask lives in the DOM. */
  update(dt: number, viewW: number, viewH: number): PhotoPose {
    this.rig.viewH = viewH;
    const p = this.rig.update(dt);
    this.apply(p, p.fov);
    return p;
  }

  apply(p: PhotoPose, fovDeg: number): void {
    const pos = cameraPosition(p, this.tmp);
    this.camera.position.set(pos.x, pos.y, pos.z);
    this.target.set(p.tx, p.ty, p.tz);
    this.camera.setTarget(this.target);
    this.camera.rotation.z = p.roll * DEG;
    this.camera.fov = fovDeg * DEG;
    // Near clip 0.1 m (reduces blank views when getting close into an object, docs/31 §3.2).
    this.camera.minZ = Math.max(0.1, Math.min(0.3, p.dist * 0.02));
    this.camera.maxZ = p.dist + 2 * this.rig.bounds.radius + 600;
  }

  dispose(): void {
    this.deactivate();
    this.camera.dispose();
  }
}

/** Preview post-processing; settings are updated every frame via `set`. */
export class PhotoPostFx {
  private readonly blurH: PostProcess;
  private readonly blurV: PostProcess;
  private readonly color: PostProcess;
  private settings: PostSettings | null = null;
  /** Framing, in screen ratio (0..1, y from the top). */
  private frame = { x: 0, y: 0, w: 1, h: 1 };
  private viewW = 1;
  private viewH = 1;

  constructor(
    private readonly camera: Camera,
    engine: AbstractEngine,
  ) {
    const blurParams = ["dir", "texel", "frame", "tilt"];
    this.blurH = new PostProcess("photoBlurH", "photoBlur", blurParams, null, 1, camera, Texture.BILINEAR_SAMPLINGMODE, engine);
    this.blurV = new PostProcess("photoBlurV", "photoBlur", blurParams, null, 1, camera, Texture.BILINEAR_SAMPLINGMODE, engine);
    this.color = new PostProcess("photoColor", "photoColor", ["m0", "m1", "m2", "frame", "vig"], null, 1, camera, Texture.BILINEAR_SAMPLINGMODE, engine);
    const bindBlur = (pp: PostProcess, dx: number, dy: number) => {
      pp.onApply = (e) => {
        const s = this.settings;
        const f = this.frame;
        const fw = f.w * this.viewW;
        const fh = f.h * this.viewH;
        const on = !!s && !s.reducedEffects && s.tilt.on;
        e.setFloat2("dir", dx, dy);
        e.setFloat2("texel", 1 / Math.max(1, pp.width), 1 / Math.max(1, pp.height));
        e.setFloat4("frame", f.x, f.y, f.w, f.h);
        // The radius is proportional to the framing's short edge: converted to screen pixels (preview = output).
        const r = on && s ? tiltMaxRadius(s.tilt, fw, fh, 1e9) * (pp.width / Math.max(1, this.viewW)) : 0;
        e.setFloat3("tilt", s ? s.tilt.center / 100 : 0.5, s ? s.tilt.width / 200 : 0.15, r);
      };
    };
    bindBlur(this.blurH, 1, 0);
    bindBlur(this.blurV, 0, 1);
    this.color.onApply = (e) => {
      const s = this.settings;
      const m = s ? filterMatrix(s.filter, s.filterStrength) : new Float32Array([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0]);
      e.setFloat4("m0", m[0]!, m[1]!, m[2]!, m[3]!);
      e.setFloat4("m1", m[4]!, m[5]!, m[6]!, m[7]!);
      e.setFloat4("m2", m[8]!, m[9]!, m[10]!, m[11]!);
      const f = this.frame;
      e.setFloat4("frame", f.x, f.y, f.w, f.h);
      e.setFloat2("vig", (s?.vignette ?? 0) / 100, (f.w * this.viewW) / Math.max(1, f.h * this.viewH));
    };
  }

  set(settings: PostSettings, frame: Rect, viewW: number, viewH: number): void {
    this.settings = settings;
    this.viewW = Math.max(1, viewW);
    this.viewH = Math.max(1, viewH);
    this.frame = { x: frame.x / this.viewW, y: frame.y / this.viewH, w: frame.w / this.viewW, h: frame.h / this.viewH };
  }

  /** At capture the CPU path is applied; preview passes are temporarily detached from the camera. */
  detach(): void {
    for (const pp of [this.blurH, this.blurV, this.color]) this.camera.detachPostProcess(pp);
  }

  attach(): void {
    for (const pp of [this.blurH, this.blurV, this.color]) this.camera.attachPostProcess(pp);
  }

  dispose(): void {
    for (const pp of [this.blurH, this.blurV, this.color]) pp.dispose(this.camera);
  }
}

export interface RawImage {
  w: number;
  h: number;
  /** RGBA8, top row first. */
  data: Uint8ClampedArray;
}

/**
 * Offscreen capture (docs/31 §3.12): a render target at the chosen output size, 4x sampling; the
 * framing's vertical angle gives the same view volume as the preview mask. Drawn with post-processing
 * off (the CPU path applies `applyPost`). Camera settings are restored inside `finally` (PHO-C04).
 */
export async function capturePhoto(engine: AbstractEngine, photo: PhotoCamera, fx: PhotoPostFx | null, pose: PhotoPose, size: Size, viewH: number, frameH: number, samples = 4): Promise<RawImage> {
  let out: RawImage | null = null;
  fx?.detach();
  try {
    photo.apply(pose, frameFov(pose.fov, viewH, frameH));
    await CreateScreenshotUsingRenderTargetAsync(engine, photo.camera, { width: size.w, height: size.h }, "image/png", samples, false, undefined, false, false, true, undefined, undefined, (w, h, data, ok, _mime, _file, invertY) => {
      const src = data instanceof Uint8Array || data instanceof Uint8ClampedArray ? data : new Uint8Array(data.buffer, data.byteOffset, data.byteLength);
      const dst = new Uint8ClampedArray(w * h * 4);
      const row = w * 4;
      for (let y = 0; y < h; y++) {
        const sy = invertY ? h - 1 - y : y;
        dst.set(src.subarray(sy * row, sy * row + row), y * row);
      }
      // No alpha channel (JPEG): fully opaque.
      for (let i = 3; i < dst.length; i += 4) dst[i] = 255;
      out = { w, h, data: dst };
      ok?.("");
    });
  } finally {
    photo.apply(pose, pose.fov);
    fx?.attach();
  }
  if (!out) throw new Error("photo_capture_empty");
  return out;
}
