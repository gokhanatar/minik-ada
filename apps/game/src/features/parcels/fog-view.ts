import { Color3 } from "@babylonjs/core/Maths/math.color.js";
import { Constants } from "@babylonjs/core/Engines/constants.js";
import { MeshBuilder } from "@babylonjs/core/Meshes/meshBuilder.js";
import { StandardMaterial } from "@babylonjs/core/Materials/standardMaterial.js";
import { Vector3 } from "@babylonjs/core/Maths/math.vector.js";
import type { LinesMesh } from "@babylonjs/core/Meshes/linesMesh.js";
import type { Mesh } from "@babylonjs/core/Meshes/mesh.js";
import type { Scene } from "@babylonjs/core/scene.js";
import { PARCEL_CELLS } from "@minik/schema";
import type { FrontierParcel, OpenDiscovery } from "./model";

/**
 * Fog curtain (docs/09 §3.2, docs/61 D7): a semi-transparent fog mass over locked border parcels
 * + a pulsing outline; a silhouette under the fog on a parcel with a discovery marker. When unlocked, the fog lifts
 * and land rises from the sea. A discovery marker on an open parcel is a tappable cluster.
 */

const S = PARCEL_CELLS;
const KIND_COLOR: Record<string, Color3> = {
  wreck: new Color3(0.69, 0.53, 0.42),
  rocks: new Color3(0.6, 0.58, 0.54),
  ancient: new Color3(0.85, 0.83, 0.74),
};

interface FogEntry {
  key: string;
  fog: Mesh;
  line: LinesMesh;
  mark: Mesh | null;
  ready: boolean;
}

interface Opening {
  px: number;
  pz: number;
  fog: Mesh | null;
  t: number;
  dur: number;
  land: Mesh | null;
}

interface MarkerEntry {
  key: string;
  mesh: Mesh;
  spark: Mesh;
  shake: number;
}

export class FogView {
  private readonly fogMat: StandardMaterial;
  private readonly markMat: StandardMaterial;
  private readonly sparkMat: StandardMaterial;
  private fogs = new Map<string, FogEntry>();
  private markers = new Map<string, MarkerEntry>();
  private openings: Opening[] = [];
  private time = 0;
  reducedMotion = false;

  constructor(private readonly scene: Scene) {
    this.fogMat = new StandardMaterial("parcel-fog", scene);
    this.fogMat.disableLighting = true;
    this.fogMat.emissiveColor = new Color3(0.96, 0.97, 1);
    this.fogMat.alpha = 0.62;
    this.fogMat.alphaMode = Constants.ALPHA_COMBINE;
    this.fogMat.fogEnabled = false;
    this.markMat = new StandardMaterial("parcel-mark", scene);
    this.markMat.specularColor = Color3.Black();
    this.sparkMat = new StandardMaterial("parcel-spark", scene);
    this.sparkMat.disableLighting = true;
    this.sparkMat.emissiveColor = new Color3(1, 0.85, 0.47);
    this.sparkMat.fogEnabled = false;
  }

  /** Syncs the border parcels (except those in the unlock animation). */
  setFrontier(list: readonly FrontierParcel[]): void {
    const want = new Map(list.map((p) => [`${p.px},${p.pz}`, p]));
    for (const [k, e] of this.fogs) {
      if (!want.has(k)) {
        this.disposeFog(e);
        this.fogs.delete(k);
      }
    }
    for (const [k, p] of want) {
      const cur = this.fogs.get(k);
      if (cur) {
        cur.ready = p.ready;
        continue;
      }
      this.fogs.set(k, this.makeFog(p));
    }
  }

  setDiscoveries(list: readonly OpenDiscovery[]): void {
    const want = new Map(list.map((d) => [`${d.px},${d.pz}`, d]));
    for (const [k, m] of this.markers) {
      if (!want.has(k)) {
        m.mesh.dispose();
        m.spark.dispose();
        this.markers.delete(k);
      }
    }
    for (const [k, d] of want) {
      if (this.markers.has(k)) continue;
      const mesh = MeshBuilder.CreateCylinder(`disc-mark:${k}`, { height: 0.6, diameterTop: 0.5, diameterBottom: 1.1, tessellation: 7 }, this.scene);
      const mat = this.markMat.clone(`disc-mark-mat:${k}`);
      mat.diffuseColor = KIND_COLOR[d.kind] ?? new Color3(0.7, 0.6, 0.5);
      mesh.material = mat;
      mesh.position.set((d.px + 0.5) * S, 0.3, (d.pz + 0.5) * S);
      mesh.isPickable = false;
      const spark = MeshBuilder.CreateTorus(`disc-spark:${k}`, { diameter: 1.6, thickness: 0.08, tessellation: 20 }, this.scene);
      spark.material = this.sparkMat;
      spark.position.set(mesh.position.x, 0.08, mesh.position.z);
      spark.isPickable = false;
      this.markers.set(k, { key: k, mesh, spark, shake: 0 });
    }
  }

  /** Discovery tap: the marker shakes. */
  poke(px: number, pz: number): void {
    const m = this.markers.get(`${px},${pz}`);
    if (m) m.shake = 0.35;
  }

  /** Whether a world point is near a discovery marker. */
  markerAt(x: number, z: number): [number, number] | null {
    for (const m of this.markers.values()) {
      if (Math.hypot(m.mesh.position.x - x, m.mesh.position.z - z) < 1.3) {
        const [px, pz] = m.key.split(",").map(Number) as [number, number];
        return [px, pz];
      }
    }
    return null;
  }

  /** Unlock: the fog lifts, land rises (2.5 s; a short fade with reduced motion). */
  open(px: number, pz: number): void {
    const k = `${px},${pz}`;
    const e = this.fogs.get(k);
    if (e) {
      this.fogs.delete(k);
      e.line.dispose();
      e.mark?.dispose();
    }
    this.openings.push({ px, pz, fog: e?.fog ?? null, t: 0, dur: this.reducedMotion ? 0.6 : 2.5, land: null });
  }

  /** Command succeeded: the new chunk mesh (built by TerrainView) rises from the sea. */
  rise(px: number, pz: number): void {
    const o = this.openings.find((x) => x.px === px && x.pz === pz);
    const land = this.scene.getMeshByName(`terrain:${px},${pz}`) as Mesh | null;
    if (!o || !land) return;
    land.unfreezeWorldMatrix();
    o.land = land;
  }

  /** Command rejected: the unlock is reverted (the fog is rebuilt on the next sync). */
  abort(px: number, pz: number): void {
    this.openings = this.openings.filter((o) => {
      if (o.px !== px || o.pz !== pz) return true;
      o.fog?.dispose();
      return false;
    });
  }

  /** Skips the unlock animation. */
  skip(): void {
    for (const o of this.openings) o.t = o.dur;
  }

  get opening(): boolean {
    return this.openings.length > 0;
  }

  update(dt: number): void {
    this.time += dt;
    const pulse = this.reducedMotion ? 0.8 : 0.55 + 0.45 * Math.sin(this.time * 3);
    for (const e of this.fogs.values()) {
      e.line.alpha = e.ready ? pulse : 0.35;
      e.line.color = e.ready ? new Color3(1, 0.85, 0.47) : new Color3(1, 1, 1);
    }
    for (const m of this.markers.values()) {
      const bob = this.reducedMotion ? 0 : Math.sin(this.time * 2) * 0.04;
      m.spark.scaling.setAll(1 + (this.reducedMotion ? 0 : 0.1 * Math.sin(this.time * 4)));
      if (m.shake > 0) {
        m.shake = Math.max(0, m.shake - dt);
        m.mesh.rotation.z = this.reducedMotion ? 0 : Math.sin(m.shake * 60) * 0.15;
      } else m.mesh.rotation.z = 0;
      m.mesh.position.y = 0.3 + bob;
    }
    this.openings = this.openings.filter((o) => {
      o.t = Math.min(o.dur, o.t + dt);
      const k = o.t / o.dur;
      const ease = 1 - (1 - k) * (1 - k);
      if (o.fog) {
        o.fog.position.y = 0.8 + ease * 6;
        o.fog.visibility = 1 - ease;
      }
      if (o.land && !this.reducedMotion) o.land.position.y = -1.2 * (1 - ease);
      if (o.t >= o.dur) {
        o.fog?.dispose();
        if (o.land) {
          o.land.position.y = 0;
          o.land.freezeWorldMatrix();
        }
        return false;
      }
      return true;
    });
  }

  dispose(): void {
    for (const e of this.fogs.values()) this.disposeFog(e);
    for (const m of this.markers.values()) {
      m.mesh.dispose();
      m.spark.dispose();
    }
    for (const o of this.openings) o.fog?.dispose();
    this.fogs.clear();
    this.markers.clear();
    this.fogMat.dispose();
    this.markMat.dispose();
    this.sparkMat.dispose();
  }

  private makeFog(p: FrontierParcel): FogEntry {
    const k = `${p.px},${p.pz}`;
    const cx = (p.px + 0.5) * S;
    const cz = (p.pz + 0.5) * S;
    const fog = MeshBuilder.CreateBox(`parcel-fog:${k}`, { width: S - 0.3, depth: S - 0.3, height: 1.6 }, this.scene);
    fog.position.set(cx, 0.8 - 0.5, cz);
    fog.material = this.fogMat;
    fog.isPickable = false;
    const y = 0.35;
    const x0 = p.px * S + 0.15;
    const z0 = p.pz * S + 0.15;
    const x1 = x0 + S - 0.3;
    const z1 = z0 + S - 0.3;
    const line = MeshBuilder.CreateLines(`parcel-line:${k}`, { points: [new Vector3(x0, y + 0.85, z0), new Vector3(x1, y + 0.85, z0), new Vector3(x1, y + 0.85, z1), new Vector3(x0, y + 0.85, z1), new Vector3(x0, y + 0.85, z0)] }, this.scene);
    line.isPickable = false;
    let mark: Mesh | null = null;
    if (p.discovery) {
      // Silhouette under the fog: a small dark cluster.
      mark = MeshBuilder.CreateCylinder(`parcel-mark:${k}`, { height: 0.9, diameterTop: 0.6, diameterBottom: 1.4, tessellation: 7 }, this.scene);
      const mat = this.markMat.clone(`parcel-mark-mat:${k}`);
      mat.diffuseColor = new Color3(0.42, 0.45, 0.55);
      mark.material = mat;
      mark.position.set(cx, 0.2, cz);
      mark.isPickable = false;
    }
    return { key: k, fog, line, mark, ready: p.ready };
  }

  private disposeFog(e: FogEntry): void {
    e.fog.dispose();
    e.line.dispose();
    e.mark?.dispose();
  }
}
