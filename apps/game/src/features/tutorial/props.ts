import { Color3 } from "@babylonjs/core/Maths/math.color.js";
import { MeshBuilder } from "@babylonjs/core/Meshes/meshBuilder.js";
import { StandardMaterial } from "@babylonjs/core/Materials/standardMaterial.js";
import { TransformNode } from "@babylonjs/core/Meshes/transformNode.js";
import { Vector3 } from "@babylonjs/core/Maths/math.vector.js";
import type { Mesh } from "@babylonjs/core/Meshes/mesh.js";
import type { Scene } from "@babylonjs/core/scene.js";

/**
 * Tutorial world objects (docs/61 §3.4): bottle, walk ring, chest, gift boxes, invitation
 * bottle. Simple procedural geometry (box, cylinder, torus); no text or textures. The lifecycle
 * advances with the frame hook (no timers). Positions are fixed anchors on the island cell grid
 * (`ANCHORS`); the island is 16 m, starting parcels x,z in [-8, 8].
 */

export type PropKind = "bottle" | "ring" | "chest" | "gift_box" | "invite_bottle";

/**
 * Anchors are given in the screen plane: for the default camera (yaw 45), `u` to the right, `v` up (m).
 * On a narrow portrait screen (~4 m wide) all stay visible; rotated into world position.
 */
const at = (u: number, v: number): { x: number; z: number } => ({ x: -(u + v) * Math.SQRT1_2, z: (u - v) * Math.SQRT1_2 });
export const ANCHORS: Readonly<Record<string, { x: number; z: number }>> = {
  shore_a: at(-1.2, -2.0),
  shore_b: at(1.0, -0.2),
  far_a: at(-1.3, 2.8),
  shore_c: at(1.2, -1.6),
  shore_d: at(-1.2, 0.6),
  dock_a: at(1.2, 1.8),
};

export interface PropSpec {
  /** Requests with the same ID share a single object (e.g. the camera and chest steps use the same chest). */
  key: string;
  kind: PropKind;
  at: string;
  /** The gift box's building definition (color and the asset to place on tap). */
  asset?: string | undefined;
}

const mat = (scene: Scene, hex: string, alpha = 1, glow = 0): StandardMaterial => {
  const m = new StandardMaterial(`tut:${hex}`, scene);
  const c = Color3.FromHexString(hex);
  m.diffuseColor = c;
  m.emissiveColor = c.scale(0.2 + glow);
  m.specularColor = Color3.Black();
  m.alpha = alpha;
  return m;
};

export class Prop {
  readonly node: TransformNode;
  /** Height above ground (m): hint and touch point. */
  readonly lift: number;
  private lid: TransformNode | null = null;
  private body: TransformNode | null = null;
  private cork: Mesh | null = null;
  private t = 0;
  private base = 0;
  /** 0 closed .. 1 open (chest lid, bottle cork). */
  opened = 0;
  private opening = false;
  /** 0..1 shrink while disappearing; deleted at 1. */
  private fade = 0;
  leaving = false;
  gone = false;

  constructor(
    private readonly scene: Scene,
    readonly spec: PropSpec,
    readonly x: number,
    readonly z: number,
    ground: number,
  ) {
    this.node = new TransformNode(`tut:${spec.key}`, scene);
    this.node.position.set(x, ground, z);
    this.lift = spec.kind === "ring" ? 0.1 : 0.6;
    this.build();
  }

  private build(): void {
    const { kind, asset } = this.spec;
    const s = this.scene;
    const part = (m: Mesh, y: number, parent: TransformNode = this.node) => {
      m.parent = parent;
      m.position.y = y;
      m.isPickable = false;
      return m;
    };
    if (kind === "bottle" || kind === "invite_bottle") {
      const body = new TransformNode("tut:bottle", s);
      body.parent = this.node;
      body.position.y = 0.32;
      body.rotation.z = Math.PI / 2 - 0.15;
      this.body = body;
      const glass = mat(s, "#8fd8e6", 0.78, 0.25);
      part(MeshBuilder.CreateCylinder("tut:b1", { diameter: 0.62, height: 1.0, tessellation: 14 }, s), 0, body).material = glass;
      part(MeshBuilder.CreateCylinder("tut:b2", { diameterTop: 0.2, diameterBottom: 0.5, height: 0.35, tessellation: 12 }, s), 0.66, body).material = glass;
      part(MeshBuilder.CreateCylinder("tut:b3", { diameter: 0.2, height: 0.25, tessellation: 10 }, s), 0.92, body).material = glass;
      const cork = part(MeshBuilder.CreateCylinder("tut:cork", { diameterTop: 0.2, diameterBottom: 0.16, height: 0.2, tessellation: 10 }, s), 1.12, body);
      cork.material = mat(s, "#c9904f");
      this.cork = cork;
      // The scroll inside (bottle) or a tiny island (invitation bottle).
      if (kind === "bottle") part(MeshBuilder.CreateCylinder("tut:roll", { diameter: 0.2, height: 0.7, tessellation: 8 }, s), 0, body).material = mat(s, "#fff3d6", 1, 0.3);
      else {
        part(MeshBuilder.CreateSphere("tut:isl", { diameter: 0.36, segments: 8 }, s), -0.05, body).material = mat(s, "#6fbf73", 1, 0.2);
        part(MeshBuilder.CreateSphere("tut:isw", { diameter: 0.44, segments: 8 }, s), -0.12, body).material = mat(s, "#5b95d6", 0.9, 0.1);
      }
    } else if (kind === "ring") {
      const t = MeshBuilder.CreateTorus("tut:ring", { diameter: 2.2, thickness: 0.18, tessellation: 32 }, s);
      t.parent = this.node;
      t.position.y = 0.06;
      t.isPickable = false;
      t.material = mat(s, "#e2705f", 0.9, 0.35);
      const t2 = MeshBuilder.CreateTorus("tut:ring2", { diameter: 1.2, thickness: 0.14, tessellation: 24 }, s);
      t2.parent = this.node;
      t2.position.y = 0.05;
      t2.isPickable = false;
      t2.material = mat(s, "#ffd978", 0.9, 0.35);
    } else if (kind === "chest") {
      const wood = mat(s, "#a87142");
      const gold = mat(s, "#e0b354", 1, 0.2);
      part(MeshBuilder.CreateBox("tut:cb", { width: 1.3, height: 0.65, depth: 0.85 }, s), 0.33).material = wood;
      part(MeshBuilder.CreateBox("tut:cbd", { width: 1.36, height: 0.12, depth: 0.9 }, s), 0.16).material = gold;
      const lid = new TransformNode("tut:lid", s);
      lid.parent = this.node;
      lid.position.set(0, 0.66, -0.42);
      this.lid = lid;
      const top = MeshBuilder.CreateCylinder("tut:ct", { diameter: 0.85, height: 1.3, tessellation: 14, arc: 0.5 }, s);
      top.parent = lid;
      top.rotation.z = Math.PI / 2;
      top.rotation.y = Math.PI / 2;
      top.position.set(0, 0.05, 0.42);
      top.scaling.set(0.55, 1, 1);
      top.isPickable = false;
      top.material = wood;
      part(MeshBuilder.CreateBox("tut:clock", { width: 0.18, height: 0.22, depth: 0.1 }, s), 0.1, lid).position.z = 0.88;
      this.node.rotation.y = 0.6;
    } else {
      // Gift box: color by building ID; ribbon.
      const hex = asset?.includes("garden") ? "#7ec27e" : asset?.includes("workshop") ? "#e8975a" : asset?.includes("cafe") ? "#b3a8ee" : asset?.includes("library") ? "#84d5de" : "#e2705f";
      part(MeshBuilder.CreateBox("tut:gb", { size: 1.0 }, s), 0.5).material = mat(s, hex);
      part(MeshBuilder.CreateBox("tut:gl", { width: 1.1, height: 0.22, depth: 1.1 }, s), 1.06).material = mat(s, hex, 1, 0.1);
      const rib = mat(s, "#ffd978", 1, 0.3);
      part(MeshBuilder.CreateBox("tut:gr1", { width: 0.2, height: 1.12, depth: 1.04 }, s), 0.58).material = rib;
      part(MeshBuilder.CreateBox("tut:gr2", { width: 1.04, height: 1.12, depth: 0.2 }, s), 0.58).material = rib;
      part(MeshBuilder.CreateSphere("tut:bow", { diameter: 0.38, segments: 6 }, s), 1.32).material = rib;
    }
  }

  /** Starts the opening animation (chest lid, bottle cork). */
  open(): void {
    this.opening = true;
  }

  /** Starts disappearing (shrinks via the frame hook). */
  leave(): void {
    this.leaving = true;
  }

  update(dt: number, wiggle: boolean, reduced: boolean): void {
    this.t += dt;
    if (this.opening && this.opened < 1) this.opened = Math.min(1, this.opened + dt * (reduced ? 6 : 2.2));
    if (this.lid) this.lid.rotation.x = -this.opened * 1.9;
    if (this.cork) {
      this.cork.position.y = 1.12 + this.opened * 0.9;
      this.cork.rotation.z = this.opened * 3;
      this.cork.visibility = 1 - this.opened * 0.6;
    }
    let sc = 1;
    if (this.leaving) {
      // Once the opening animation finishes (at most ~1 s), it shrinks away.
      if (!this.opening || this.opened >= 1) this.fade = Math.min(1, this.fade + dt * (reduced ? 6 : 1.8));
      sc = 1 - this.fade;
      if (this.fade >= 1) this.gone = true;
    } else if (this.spec.kind === "ring") {
      sc = 1 + Math.sin(this.t * 3.2) * 0.07;
    } else if (this.spec.kind === "bottle" || this.spec.kind === "invite_bottle") {
      // Sway on the wave: always.
      this.node.rotation.z = Math.sin(this.t * 1.6) * 0.06;
      this.node.position.y = this.base + Math.sin(this.t * 1.1) * 0.03;
    }
    if (wiggle && !reduced && !this.leaving && this.spec.kind !== "ring") {
      // Hint animation: gentle sway + breathing.
      this.node.rotation.z = Math.sin(this.t * 7) * 0.09;
      sc *= 1 + Math.sin(this.t * 4) * 0.05;
    } else if (this.spec.kind !== "bottle" && this.spec.kind !== "invite_bottle") {
      this.node.rotation.z = 0;
    }
    this.node.scaling.setAll(Math.max(0.001, sc));
  }

  setGround(y: number): void {
    this.base = y;
    this.node.position.y = y;
  }

  center(out: Vector3): Vector3 {
    return out.set(this.x, this.node.position.y + this.lift, this.z);
  }

  dispose(): void {
    this.node.dispose(false, true);
  }
}

/** Tutorial object manager: builds according to the requested set, fades out leftovers. */
export class Props {
  private readonly map = new Map<string, Prop>();
  private readonly tmp = new Vector3();

  constructor(
    private readonly scene: Scene,
    private readonly heightAt: (x: number, z: number) => number,
  ) {}

  /** Objects not in `want` disappear; new ones are built. */
  sync(want: readonly PropSpec[]): void {
    const keys = new Set(want.map((w) => w.key));
    for (const w of want) {
      if (this.map.has(w.key)) continue;
      const a = ANCHORS[w.at];
      if (!a) continue;
      const p = new Prop(this.scene, w, a.x, a.z, Math.max(0, this.heightAt(a.x, a.z)));
      p.setGround(Math.max(0, this.heightAt(a.x, a.z)));
      this.map.set(w.key, p);
    }
    for (const [k, p] of this.map) if (!keys.has(k)) p.leave();
  }

  get(key: string): Prop | undefined {
    return this.map.get(key);
  }

  all(): Prop[] {
    return [...this.map.values()];
  }

  update(dt: number, wiggleKeys: ReadonlySet<string>, reduced: boolean): void {
    for (const [k, p] of this.map) {
      p.update(dt, wiggleKeys.has(k), reduced);
      if (p.gone) {
        p.dispose();
        this.map.delete(k);
      }
    }
  }

  /** World point (for hints and screen projection). */
  centerOf(key: string): { x: number; y: number; z: number } | null {
    const p = this.map.get(key);
    if (!p || p.leaving) return null;
    p.center(this.tmp);
    return { x: this.tmp.x, y: this.tmp.y, z: this.tmp.z };
  }

  dispose(): void {
    for (const p of this.map.values()) p.dispose();
    this.map.clear();
  }
}
