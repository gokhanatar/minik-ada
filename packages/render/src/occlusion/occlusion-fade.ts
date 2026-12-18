import { Mesh } from "@babylonjs/core/Meshes/mesh.js";
import type { Material } from "@babylonjs/core/Materials/material.js";
import type { Scene } from "@babylonjs/core/scene.js";
import type { ContentLookup } from "@minik/core";
import type { IslandObjectTuple, SaveRoot } from "@minik/schema";
import { applyNodeTransform, setGeo } from "../objects/babylon-mesh";
import { M_PER_U } from "../objects/coords";
import type { ObjectsView } from "../objects/objects-view";
import type { ShadowCasters } from "../objects/shadow-casters";
import { pickOccluders, type Box, type Candidate, type V3 } from "./pick-occluders";

/**
 * Occluder fading (docs/18 §3.9). Since objects are merged into the chunk mesh, an occluding object
 * is hidden in the chunk and drawn as a single semi-transparent mesh (the same live-object pattern as
 * SelectionView). Computed every 100 ms; an occluder that clears fills back in after a 200 ms delay
 * (no flicker). Creation copies (instanced) do not fade.
 */

const ALPHA = 0.28;
const IN_S = 0.15;
const OUT_S = 0.25;
const TICK_S = 0.1;
const LINGER_S = 0.2;

export interface FadeSubject {
  /** World position (m), the center of the object. */
  x: number;
  y: number;
  z: number;
  /** The subject's own object ID (carried/selected); never counted as an occluder. */
  uid: number | null;
  /** Half size (m): spread of the sample points. */
  radius?: number;
}

interface Entry {
  uid: number;
  tuple: IslandObjectTuple;
  mesh: Mesh;
  alpha: number;
  wanted: boolean;
  lastSeen: number;
}

interface Bounds {
  min: V3;
  max: V3;
}

export class OcclusionFade {
  private readonly entries = new Map<number, Entry>();
  private readonly boxes = new WeakMap<object, Box | null>();
  private readonly refBounds = new Map<string, Bounds | null>();
  private clock = 0;
  private acc = TICK_S;
  reducedMotion = false;
  enabled = true;

  constructor(
    private readonly scene: Scene,
    private readonly material: Material,
    private readonly objects: ObjectsView,
    private readonly content: ContentLookup,
    private readonly casters: ShadowCasters | null = null,
  ) {}

  private boundsOf(ref: string): Bounds | null {
    let b = this.refBounds.get(ref);
    if (b === undefined) {
      const sp = this.content.get<{ spatial?: { visualBounds?: { min: number[]; size: number[] }; layer?: number } }>(ref)?.spatial;
      const vb = sp?.visualBounds;
      // Ground coverings (layers 0-1) are never occluders.
      b = !vb || (sp?.layer ?? 2) <= 1 ? null : { min: [vb.min[0]!, vb.min[1]!, vb.min[2]!], max: [vb.min[0]! + vb.size[0]!, vb.min[1]! + vb.size[1]!, vb.min[2]! + vb.size[2]!] };
      this.refBounds.set(ref, b);
    }
    return b;
  }

  /** World box of the object (m): the corners of the local box rotate with scale and yaw. */
  private boxOf(t: IslandObjectTuple, root: SaveRoot): Box | null {
    let box = this.boxes.get(t);
    if (box !== undefined) return box;
    box = null;
    const ref = t[1] >= 0 ? root.idTable[t[1]] : undefined;
    const b = ref ? this.boundsOf(ref) : null;
    if (b) {
      const yaw = (t[5]! * Math.PI) / 180;
      const c = Math.cos(yaw);
      const s = Math.sin(yaw);
      const sx = t[7]! / 4;
      const sy = t[8]! / 4;
      const sz = t[9]! / 4;
      let lx = Infinity;
      let hx = -Infinity;
      let lz = Infinity;
      let hz = -Infinity;
      for (const x of [b.min[0], b.max[0]]) {
        for (const z of [b.min[2], b.max[2]]) {
          const px = x * sx * c + z * sz * s;
          const pz = z * sz * c - x * sx * s;
          lx = Math.min(lx, px);
          hx = Math.max(hx, px);
          lz = Math.min(lz, pz);
          hz = Math.max(hz, pz);
        }
      }
      const ox = t[2]! * M_PER_U;
      const oy = t[3]! * M_PER_U;
      const oz = t[4]! * M_PER_U;
      box = { min: [ox + lx * M_PER_U, oy + b.min[1] * sy * M_PER_U, oz + lz * M_PER_U], max: [ox + hx * M_PER_U, oy + b.max[1] * sy * M_PER_U, oz + hz * M_PER_U] };
    }
    this.boxes.set(t, box);
    return box;
  }

  /** Called once per frame; without a `subject`, everything fills back in. */
  update(dt: number, cam: V3, subject: FadeSubject | null): void {
    if (!this.enabled) subject = null;
    this.clock += dt;
    this.acc += dt;
    const root = this.objects.root();
    if (this.acc >= TICK_S) {
      this.acc = 0;
      this.retarget(root, cam, subject);
    }
    this.animate(dt);
  }

  private retarget(root: SaveRoot | null, cam: V3, subject: FadeSubject | null): void {
    const want = new Set<number>();
    if (root && subject) {
      const r = subject.radius ?? 0.5;
      const samples: V3[] = [
        [subject.x, subject.y, subject.z],
        [subject.x + r, subject.y, subject.z],
        [subject.x - r, subject.y, subject.z],
        [subject.x, subject.y, subject.z + r],
        [subject.x, subject.y, subject.z - r],
      ];
      const objs = root.islands[0]?.objects ?? [];
      const cands: Candidate[] = [];
      for (const t of objs) {
        if (t[0] === subject.uid) continue;
        const box = this.boxOf(t, root);
        if (box) cands.push({ uid: t[0]!, box });
      }
      for (const uid of pickOccluders(cam, samples, cands)) want.add(uid);
      const byUid = new Map<number, IslandObjectTuple>();
      for (const t of objs) if (want.has(t[0]!)) byUid.set(t[0]!, t);
      for (const uid of want) {
        const tuple = byUid.get(uid);
        if (!tuple) continue;
        const e = this.entries.get(uid);
        if (e && e.tuple !== tuple) this.drop(e);
        const cur = this.entries.get(uid) ?? this.create(uid, tuple);
        cur.wanted = true;
        cur.lastSeen = this.clock;
        this.objects.setHidden(uid, true);
      }
    }
    for (const e of [...this.entries.values()]) {
      if (want.has(e.uid)) continue;
      // No longer occluding: wait 200 ms, then fill back in.
      e.wanted = this.clock - e.lastSeen < LINGER_S;
      const gone = !root || !(root.islands[0]?.objects ?? []).includes(e.tuple);
      if (gone && !e.wanted) this.drop(e);
    }
  }

  private create(uid: number, tuple: IslandObjectTuple): Entry {
    const { geo, t } = this.objects.visualOf(tuple);
    const mesh = new Mesh(`fade_${uid}`, this.scene);
    setGeo(mesh, geo);
    mesh.material = this.material;
    mesh.isPickable = false;
    mesh.receiveShadows = true;
    applyNodeTransform(mesh, t);
    mesh.visibility = this.reducedMotion ? ALPHA : 1;
    this.casters?.add(mesh);
    const e: Entry = { uid, tuple, mesh, alpha: this.reducedMotion ? ALPHA : 1, wanted: true, lastSeen: this.clock };
    this.entries.set(uid, e);
    return e;
  }

  private drop(e: Entry): void {
    this.entries.delete(e.uid);
    this.casters?.remove(e.mesh);
    e.mesh.dispose();
    this.objects.setHidden(e.uid, false);
  }

  private animate(dt: number): void {
    for (const e of [...this.entries.values()]) {
      const target = e.wanted ? ALPHA : 1;
      const rate = (1 - ALPHA) / (e.wanted ? IN_S : OUT_S);
      const step = this.reducedMotion ? 1 : rate * dt;
      e.alpha = e.alpha < target ? Math.min(target, e.alpha + step) : Math.max(target, e.alpha - step);
      e.mesh.visibility = e.alpha;
      if (!e.wanted && e.alpha >= 1) this.drop(e);
    }
  }

  dispose(): void {
    for (const e of [...this.entries.values()]) this.drop(e);
  }
}
