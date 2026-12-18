import { Color3, Color4 } from "@babylonjs/core/Maths/math.color.js";
import { Constants } from "@babylonjs/core/Engines/constants.js";
import { DynamicTexture } from "@babylonjs/core/Materials/Textures/dynamicTexture.js";
import { MeshBuilder } from "@babylonjs/core/Meshes/meshBuilder.js";
import { ParticleSystem } from "@babylonjs/core/Particles/particleSystem.js";
import { Scene } from "@babylonjs/core/scene.js";
import { StandardMaterial } from "@babylonjs/core/Materials/standardMaterial.js";
import { Vector3 } from "@babylonjs/core/Maths/math.vector.js";
import type { DirectionalLight } from "@babylonjs/core/Lights/directionalLight.js";
import type { HemisphericLight } from "@babylonjs/core/Lights/hemisphericLight.js";
// `createInstance` (lantern halo) needs the InstancedMesh side effect; a type-only import would let tree shaking drop it.
import "@babylonjs/core/Meshes/instancedMesh.js";
import type { InstancedMesh } from "@babylonjs/core/Meshes/instancedMesh.js";
import type { Mesh } from "@babylonjs/core/Meshes/mesh.js";
import type { Vec3 } from "../camera/rig";
import { lampThreshold, mixLook, type SkyLook, type SkyWeather } from "./sky-light";

/**
 * Sky view (docs/35 §3.4): applies `SkyLook` to the sun/hemisphere light, background and fog; blends
 * the phase transition over time; night lanterns (halos of light-emitting objects) and weather
 * particles (rain/snow). Photo mode manages the lighting itself, so this does nothing while `suspended`.
 */

export interface LampPoint {
  /** World position (m): the halo center. */
  x: number;
  y: number;
  z: number;
  /** Ground height (m): ground glow. */
  ground: number;
}

const MAX_LAMPS = 64;
const RAIN_CAP = 1600;
const SNOW_CAP = 900;

function dotTexture(scene: Scene, name: string, draw: (c: CanvasRenderingContext2D, s: number) => void): DynamicTexture {
  const s = 32;
  const tex = new DynamicTexture(name, { width: s, height: s }, scene, false);
  const ctx = tex.getContext() as unknown as CanvasRenderingContext2D;
  ctx.clearRect(0, 0, s, s);
  draw(ctx, s);
  tex.hasAlpha = true;
  tex.update();
  return tex;
}

export class SkyView {
  private from: SkyLook | null = null;
  private to: SkyLook | null = null;
  private cur: SkyLook | null = null;
  private elapsed = 0;
  private dur = 0;
  private suspendedFlag = false;
  private readonly haloMat: StandardMaterial;
  private readonly glowMat: StandardMaterial;
  private readonly haloBase: Mesh;
  private readonly glowBase: Mesh;
  private halos: InstancedMesh[] = [];
  private glows: InstancedMesh[] = [];
  private lampPts: LampPoint[] = [];
  private lampShown = -1;
  private rain: ParticleSystem | null = null;
  private snow: ParticleSystem | null = null;
  private weather: SkyWeather = "clear";
  private rate = 0;
  private readonly emitter = new Vector3(0, 0, 0);

  constructor(
    private readonly scene: Scene,
    private readonly sun: DirectionalLight,
    private readonly hemi: HemisphericLight,
  ) {
    const mk = (name: string, color: Color3, alpha: number): StandardMaterial => {
      const m = new StandardMaterial(name, scene);
      m.disableLighting = true;
      m.emissiveColor = color;
      m.diffuseColor = Color3.Black();
      m.specularColor = Color3.Black();
      m.alpha = alpha;
      m.alphaMode = Constants.ALPHA_ADD;
      m.backFaceCulling = false;
      m.fogEnabled = false;
      return m;
    };
    this.haloMat = mk("sky-lamp-halo", new Color3(1, 0.82, 0.5), 0);
    this.glowMat = mk("sky-lamp-glow", new Color3(1, 0.7, 0.38), 0);
    this.haloBase = MeshBuilder.CreateSphere("sky-lamp-halo", { diameter: 0.7, segments: 6 }, scene);
    this.haloBase.material = this.haloMat;
    this.glowBase = MeshBuilder.CreateDisc("sky-lamp-glow", { radius: 1.6, tessellation: 20 }, scene);
    this.glowBase.rotation.x = Math.PI / 2;
    this.glowBase.bakeCurrentTransformIntoVertices();
    this.glowBase.material = this.glowMat;
    for (const b of [this.haloBase, this.glowBase]) {
      b.isPickable = false;
      b.setEnabled(false);
    }
  }

  get suspended(): boolean {
    return this.suspendedFlag;
  }

  /** Stops applying while photo mode manages the lighting; the current look is reapplied on exit. */
  set suspended(on: boolean) {
    this.suspendedFlag = on;
    this.rain?.stop();
    this.snow?.stop();
    if (!on) this.applyWeather();
  }

  /** New target look; instant if `blendSec` is 0. The blend starts from the current look. */
  setTarget(look: SkyLook, blendSec: number): void {
    this.from = this.cur ?? look;
    this.to = look;
    this.elapsed = 0;
    this.dur = Math.max(0, blendSec);
    if (this.dur === 0) this.cur = look;
  }

  /** Changes the target without resetting the blend progress (drift within the phase, lantern level). */
  retarget(look: SkyLook): void {
    if (!this.to) this.setTarget(look, 0);
    else this.to = look;
  }

  get look(): SkyLook | null {
    return this.cur;
  }

  /** Weather and particle ratio (0 = no particles). */
  setWeather(w: SkyWeather, rate: number): void {
    if (w === this.weather && rate === this.rate) return;
    this.weather = w;
    this.rate = rate;
    this.applyWeather();
  }

  /** Light-emitting objects. At most 64 lanterns are drawn (proximity culling is the app's job). */
  setLamps(points: readonly LampPoint[]): void {
    this.lampPts = points.slice(0, MAX_LAMPS);
    for (const m of [...this.halos, ...this.glows]) m.dispose();
    this.halos = [];
    this.glows = [];
    this.lampPts.forEach((p, i) => {
      const h = this.haloBase.createInstance(`sky-halo-${i}`);
      h.position.set(p.x, p.y, p.z);
      h.isPickable = false;
      const g = this.glowBase.createInstance(`sky-glow-${i}`);
      g.position.set(p.x, p.ground + 0.03, p.z);
      g.isPickable = false;
      this.halos.push(h);
      this.glows.push(g);
    });
    this.lampShown = -1;
  }

  /** Frame: advances the blend and applies it to the lights; the particle emitter follows the camera focus. */
  update(dt: number, focus: Vec3): void {
    if (this.to && this.from) {
      if (this.dur > 0 && this.elapsed < this.dur) {
        this.elapsed = Math.min(this.dur, this.elapsed + dt);
        this.cur = mixLook(this.from, this.to, this.elapsed / this.dur);
      } else this.cur = this.to;
    }
    this.emitter.set(focus.x, focus.y + 14, focus.z);
    if (!this.cur || this.suspendedFlag) return;
    const l = this.cur;
    this.sun.direction.set(l.sunDir.x, l.sunDir.y, l.sunDir.z);
    this.sun.position.set(focus.x - l.sunDir.x * 50, focus.y - l.sunDir.y * 50, focus.z - l.sunDir.z * 50);
    setColor(this.sun.diffuse, l.sunColor);
    this.sun.intensity = l.sunIntensity;
    setColor(this.hemi.diffuse, l.hemiSky);
    setColor(this.hemi.groundColor, l.hemiGround);
    this.hemi.intensity = l.hemiIntensity;
    const c = this.scene.clearColor;
    this.scene.clearColor = new Color4(l.clearColor[0], l.clearColor[1], l.clearColor[2], c.a);
    this.scene.fogMode = l.fogDensity > 0 ? Scene.FOGMODE_EXP2 : Scene.FOGMODE_NONE;
    this.scene.fogDensity = l.fogDensity;
    setColor(this.scene.fogColor, l.fogColor);
    this.applyLamps(l.lamps);
  }

  dispose(): void {
    for (const m of [...this.halos, ...this.glows]) m.dispose();
    this.haloBase.dispose();
    this.glowBase.dispose();
    this.haloMat.dispose();
    this.glowMat.dispose();
    this.rain?.dispose();
    this.snow?.dispose();
  }

  // The lantern count rises one by one with the level (threshold stable per position); material alpha follows the level.
  private applyLamps(level: number): void {
    const q = Math.round(level * 50);
    if (q === this.lampShown) return;
    this.lampShown = q;
    const on = q / 50;
    this.haloMat.alpha = 0.55 * Math.min(1, on * 1.5);
    this.glowMat.alpha = 0.3 * Math.min(1, on * 1.5);
    this.lampPts.forEach((p, i) => {
      const lit = on > 0 && on >= lampThreshold(p.x, p.z);
      const s = lit ? 1 : 0;
      this.halos[i]?.scaling.setAll(s);
      this.glows[i]?.scaling.setAll(s);
    });
  }

  private applyWeather(): void {
    const want = this.suspendedFlag ? "clear" : this.weather;
    const rainOn = want === "rain" && this.rate > 0;
    const snowOn = want === "snow" && this.rate > 0;
    if (rainOn) {
      const r = (this.rain ??= this.makeRain());
      r.emitRate = 900 * this.rate;
      if (!r.isStarted()) r.start();
    } else this.rain?.stop();
    if (snowOn) {
      const s = (this.snow ??= this.makeSnow());
      s.emitRate = 160 * this.rate;
      if (!s.isStarted()) s.start();
    } else this.snow?.stop();
  }

  private makeRain(): ParticleSystem {
    const ps = new ParticleSystem("sky-rain", RAIN_CAP, this.scene);
    ps.particleTexture = dotTexture(this.scene, "sky-rain-tex", (c, s) => {
      const g = c.createLinearGradient(0, 0, 0, s);
      g.addColorStop(0, "rgba(255,255,255,0)");
      g.addColorStop(1, "rgba(235,242,255,0.9)");
      c.fillStyle = g;
      c.fillRect(s / 2 - 2, 0, 4, s);
    });
    ps.emitter = this.emitter;
    ps.minEmitBox = new Vector3(-18, 0, -18);
    ps.maxEmitBox = new Vector3(18, 2, 18);
    ps.direction1 = new Vector3(-0.6, -14, -0.3);
    ps.direction2 = new Vector3(-0.3, -16, 0);
    ps.minSize = 0.05;
    ps.maxSize = 0.08;
    ps.minScaleY = 6;
    ps.maxScaleY = 9;
    ps.minLifeTime = 0.9;
    ps.maxLifeTime = 1.1;
    ps.minEmitPower = 1;
    ps.maxEmitPower = 1;
    ps.color1 = new Color4(0.85, 0.9, 1, 0.55);
    ps.color2 = new Color4(0.8, 0.86, 0.98, 0.4);
    ps.colorDead = new Color4(0.8, 0.86, 0.98, 0);
    ps.billboardMode = ParticleSystem.BILLBOARDMODE_STRETCHED;
    ps.blendMode = ParticleSystem.BLENDMODE_STANDARD;
    ps.isLocal = false;
    return ps;
  }

  private makeSnow(): ParticleSystem {
    const ps = new ParticleSystem("sky-snow", SNOW_CAP, this.scene);
    ps.particleTexture = dotTexture(this.scene, "sky-snow-tex", (c, s) => {
      const g = c.createRadialGradient(s / 2, s / 2, 0, s / 2, s / 2, s / 2);
      g.addColorStop(0, "rgba(255,255,255,1)");
      g.addColorStop(0.6, "rgba(255,255,255,0.8)");
      g.addColorStop(1, "rgba(255,255,255,0)");
      c.fillStyle = g;
      c.fillRect(0, 0, s, s);
    });
    ps.emitter = this.emitter;
    ps.minEmitBox = new Vector3(-18, 0, -18);
    ps.maxEmitBox = new Vector3(18, 2, 18);
    ps.direction1 = new Vector3(-0.4, -1.4, -0.3);
    ps.direction2 = new Vector3(0.4, -1.8, 0.3);
    ps.minSize = 0.12;
    ps.maxSize = 0.22;
    ps.minLifeTime = 7;
    ps.maxLifeTime = 9;
    ps.minEmitPower = 1;
    ps.maxEmitPower = 1;
    ps.minAngularSpeed = -1;
    ps.maxAngularSpeed = 1;
    ps.color1 = new Color4(1, 1, 1, 0.95);
    ps.color2 = new Color4(0.94, 0.96, 1, 0.85);
    ps.colorDead = new Color4(1, 1, 1, 0);
    ps.blendMode = ParticleSystem.BLENDMODE_STANDARD;
    return ps;
  }
}

function setColor(target: Color3, c: readonly [number, number, number]): void {
  target.r = c[0];
  target.g = c[1];
  target.b = c[2];
}
