import { Mesh } from "@babylonjs/core/Meshes/mesh.js";
import type { Material } from "@babylonjs/core/Materials/material.js";
import type { Scene } from "@babylonjs/core/scene.js";
import type { Detail, Mesh as GeoMesh } from "@minik/geo";
import type { IslandObjectTuple, SaveRoot } from "@minik/schema";
import { setGeo } from "../objects/babylon-mesh";
import { chooseLod, DEFAULT_LOD, type LodOptions } from "../objects/lod";
import type { ShadowCasters } from "../objects/shadow-casters";
import type { BakedCreation, MovingNode } from "./bake";
import { drawPlan, groupCreations, mulMatrix, trsMatrix, tupleMatrix, type DrawPlan } from "./instances";
import type { CreationLibrary } from "./library";
import { easeOpen, nodeMatrix, phaseOf } from "./motion-math";
import type { OverlaySet } from "./overlay";
import { OverlayMaterials, overlayMesh } from "./overlay-view";

/**
 * Creations on the island (plan §4.9): one baked mesh per creation type, copies as thin instances
 * (1 draw call) + 1 per moving node. Distance LOD per group (by the nearest copy): LOD1 at a
 * distance (moving parts folded in). Shadows are cast by the shadow proxy: the proxy is outside the
 * main camera's layer mask and enters the shadow map list via `ShadowCasters.setProxy`.
 *
 * Overlays (print atlas, one mesh per pattern type) use the static cluster's instance matrices in
 * LOD0; a moving node's overlays are drawn with the node. Animate: on nearby (LOD0) copies, node
 * matrices are rewritten from the game clock every frame; animation stops at a distance.
 */

/** The main camera's default mask is 0x0FFFFFFF; the proxy is drawn only into the shadow map. */
const SHADOW_ONLY_MASK = 0x10000000;
/** Max copies of one creation type animating at the same time (the rest stay in the rest pose). */
const ANIMATED_COPIES_MAX = 96;

interface NodeView {
  node: MovingNode;
  /** [node mesh, ...overlay meshes]: share the same instance buffer. */
  meshes: Mesh[];
  buf: Float32Array | null;
}

interface Entry {
  key: string;
  lod0: Mesh | null;
  lod1: Mesh | null;
  shadow: Mesh | null;
  overlays: Mesh[];
  printMat: Material | null;
  nodes: NodeView[];
  baked: BakedCreation;
  tuples: IslandObjectTuple[];
  mats: Float32Array;
  shown: Detail | null;
  animated: boolean;
}

const scratch = new Float32Array(32);

export class CreationLayer {
  private readonly entries = new Map<number, Entry>();
  private lastObjects: readonly IslandObjectTuple[] | null = null;
  private lastCreations: unknown = null;
  private lastDrawings: unknown = null;
  private lastHiddenRev = -1;
  private lastLibRev = -1;
  private groups = new Map<number, IslandObjectTuple[]>();
  private readonly lod: LodOptions;
  private readonly overlayMats: OverlayMaterials;
  /** Game clock (s), reduced motion and the state of tap behaviors (never enter the save). */
  private clock = 0;
  private reduced = false;
  private readonly taps = new Map<number, { target: 0 | 1; v: number }>();

  constructor(
    private readonly scene: Scene,
    private readonly material: Material,
    readonly lib: CreationLibrary,
    private readonly casters: ShadowCasters | null = null,
    lod?: LodOptions,
  ) {
    this.lod = lod ?? DEFAULT_LOD;
    this.overlayMats = new OverlayMaterials(scene);
  }

  get source(): CreationLibrary {
    return this.lib;
  }

  /** Frame clock: the game loop calls this every frame (`dt` in seconds). */
  tick(dt: number, reducedMotion: boolean): void {
    this.clock += dt;
    this.reduced = reducedMotion;
    // Tap transitions advance once per frame (independent of node and copy counts).
    for (const st of this.taps.values()) st.v = easeOpen(st.v, st.target, dt, reducedMotion);
  }

  /** Whether this creation type has a node that opens/closes on tap. */
  hasTap(creationId: number): boolean {
    const e = this.entries.get(creationId);
    return !!e && e.baked.moving.some((n) => n.motion.some((m) => m.trigger === "tap"));
  }

  /** Toggles the tap behaviors of one copy on the island (open <-> close); the state never enters the save. */
  toggleAt(uid: number): void {
    const cur = this.taps.get(uid);
    this.taps.set(uid, { target: cur && cur.target === 1 ? 0 : 1, v: cur?.v ?? 0 });
  }

  private mesh(name: string, geo: GeoMesh): Mesh | null {
    if (geo.indices.length === 0) return null;
    const m = new Mesh(name, this.scene);
    setGeo(m, geo);
    m.material = this.material;
    m.isPickable = false;
    m.receiveShadows = true;
    m.alwaysSelectAsActiveMesh = false;
    m.setEnabled(false);
    return m;
  }

  /** Meshes of the overlay set (print + pattern types); the print material belongs to the caller. */
  private overlayMeshes(prefix: string, set: OverlaySet, printMat: Material | null): Mesh[] {
    const out: Mesh[] = [];
    if (set.print && printMat) out.push(overlayMesh(this.scene, `${prefix}_print`, set.print, printMat));
    for (const p of set.patterns) out.push(overlayMesh(this.scene, `${prefix}_pat${p.kind}`, p.geo, this.overlayMats.pattern(p.kind)));
    for (const m of out) m.setEnabled(false);
    return out;
  }

  private disposeEntry(e: Entry): void {
    if (e.lod0) this.casters?.setProxy(e.lod0, null);
    for (const m of [e.lod0, e.lod1, e.shadow, ...e.overlays, ...e.nodes.flatMap((n) => n.meshes)]) m?.dispose();
    this.overlayMats.disposePrint(e.printMat);
  }

  private build(id: number, b: BakedCreation): Entry {
    const lod0 = this.mesh(`creation_${id}_l0`, b.lod0);
    const lod1 = this.mesh(`creation_${id}_l1`, b.lod1);
    const shadow = this.mesh(`creation_${id}_shadow`, b.shadow);
    if (shadow) {
      shadow.material = null;
      shadow.receiveShadows = false;
      shadow.layerMask = SHADOW_ONLY_MASK;
    }
    const printMat = b.atlas ? this.overlayMats.print(`creation_${id}_print`, b.atlas) : null;
    const nodes: NodeView[] = [];
    b.moving.forEach((n, i) => {
      const m = this.mesh(`creation_${id}_mv${i}`, n.mesh);
      if (!m) return;
      // Motion can exceed the box: do not trust the culling box.
      m.alwaysSelectAsActiveMesh = true;
      const ov = this.overlayMeshes(`creation_${id}_mv${i}`, n.overlay, printMat);
      for (const o of ov) o.alwaysSelectAsActiveMesh = true;
      nodes.push({ node: n, meshes: [m, ...ov], buf: null });
    });
    if (lod0 && this.casters) {
      this.casters.add(lod0);
      if (shadow) this.casters.setProxy(lod0, shadow);
    }
    const overlays = this.overlayMeshes(`creation_${id}`, b.overlay, printMat);
    return { key: b.key, lod0, lod1, shadow, overlays, printMat, nodes, baked: b, tuples: [], mats: new Float32Array(0), shown: null, animated: nodes.some((n) => n.node.motion.length > 0) };
  }

  private setInstances(e: Entry): void {
    const n = e.tuples.length;
    const mats = new Float32Array(16 * n);
    for (let i = 0; i < n; i++) tupleMatrix(mats, i * 16, e.tuples[i]!);
    e.mats = mats;
    for (const m of [e.lod0, e.lod1, e.shadow, ...e.overlays]) {
      if (!m) continue;
      m.thinInstanceSetBuffer("matrix", n > 0 ? mats.slice() : null, 16, true);
      if (n > 0) m.thinInstanceRefreshBoundingInfo(false);
    }
    const node = new Float32Array(16);
    for (const nv of e.nodes) {
      trsMatrix(node, 0, nv.node.pos, nv.node.yaw);
      const buf = new Float32Array(16 * n);
      for (let i = 0; i < n; i++) mulMatrix(buf, i * 16, node, 0, mats, i * 16);
      nv.buf = n > 0 ? buf : null;
      // Dynamic buffer: rewritten every frame for nearby copies.
      for (const m of nv.meshes) {
        m.thinInstanceSetBuffer("matrix", nv.buf, 16, false);
        if (n > 0) m.thinInstanceRefreshBoundingInfo(false);
      }
    }
    if (e.shown === 0) this.casters?.invalidate();
  }

  /** Rewrites node matrices of nearby copies from the game clock. */
  private animate(e: Entry): void {
    const n = Math.min(e.tuples.length, ANIMATED_COPIES_MAX);
    for (const nv of e.nodes) {
      if (nv.node.motion.length === 0 || !nv.buf) continue;
      const hasTap = nv.node.motion.some((m) => m.trigger === "tap");
      for (let i = 0; i < n; i++) {
        const uid = e.tuples[i]![0];
        let open = 0;
        if (hasTap) {
          open = this.taps.get(uid)?.v ?? 0;
        }
        nodeMatrix(scratch, 0, nv.node.motion, { pos: nv.node.pos, yaw: nv.node.yaw, pivot: nv.node.pivot, hinge: nv.node.hinge }, this.clock + phaseOf(uid), open, this.reduced);
        mulMatrix(nv.buf, i * 16, scratch, 0, e.mats, i * 16);
      }
      for (const m of nv.meshes) m.thinInstanceBufferUpdated("matrix");
    }
  }

  /** Start of frame: rebuild groups if the save/hidden set/baking changed, then pick LODs. */
  update(root: SaveRoot | null, objects: readonly IslandObjectTuple[], hidden: ReadonlySet<number>, hiddenRev: number, cam: readonly [number, number, number], overview: boolean): void {
    const creations = root?.creations ?? null;
    const drawings = root?.drawings ?? null;
    if (objects !== this.lastObjects || hiddenRev !== this.lastHiddenRev || this.lib.rev !== this.lastLibRev || creations !== this.lastCreations || drawings !== this.lastDrawings) {
      this.lastObjects = objects;
      this.lastHiddenRev = hiddenRev;
      this.lastCreations = creations;
      this.lastDrawings = drawings;
      this.groups = root ? groupCreations(objects, hidden) : new Map();
      for (const [id, e] of this.entries) {
        if (!this.groups.has(id)) {
          this.disposeEntry(e);
          this.entries.delete(id);
        }
      }
      for (const [id, tuples] of this.groups) {
        const b = this.lib.bakedOf(id, root);
        let e = this.entries.get(id);
        if (!b) {
          // Baking in the worker: the old version (if any) stays on screen.
          if (e) {
            e.tuples = tuples;
            this.setInstances(e);
          }
          continue;
        }
        if (e && e.key !== b.key) {
          this.disposeEntry(e);
          e = undefined;
        }
        if (!e) {
          e = this.build(id, b);
          this.entries.set(id, e);
        }
        e.tuples = tuples;
        this.setInstances(e);
      }
      this.lastLibRev = this.lib.rev;
    }
    for (const e of this.entries.values()) {
      let d = Infinity;
      for (const t of e.tuples) d = Math.min(d, Math.hypot(t[2] / 16 - cam[0], t[3] / 16 - cam[1], t[4] / 16 - cam[2]));
      const lod = e.tuples.length === 0 ? null : chooseLod(d, e.shown, overview, false, this.lod);
      const near = lod === 0;
      e.lod0?.setEnabled(near);
      e.lod1?.setEnabled(lod !== null && !near);
      e.shadow?.setEnabled(near);
      for (const m of e.overlays) m.setEnabled(near);
      for (const nv of e.nodes) for (const m of nv.meshes) m.setEnabled(near);
      if (near && e.animated) this.animate(e);
      if (lod !== e.shown) this.casters?.invalidate();
      e.shown = lod;
    }
  }

  /** Main pass draw plan for visible creations (stats / acceptance test). */
  plan(): DrawPlan {
    return drawPlan(this.groups, (id) => {
      const e = this.entries.get(id);
      return e ? e.nodes.reduce((n, nv) => n + nv.meshes.length, 0) + e.overlays.length : undefined;
    });
  }

  stats(): { groups: number; instances: number; drawCalls: number; bakes: number } {
    const p = this.plan();
    return { groups: p.groups, instances: p.instances, drawCalls: p.drawCalls, bakes: this.lib.bakes };
  }

  reset(): void {
    for (const e of this.entries.values()) this.disposeEntry(e);
    this.entries.clear();
    this.lastObjects = null;
    this.lastLibRev = -1;
    this.lastDrawings = null;
  }

  dispose(): void {
    this.reset();
    this.overlayMats.dispose();
  }
}
