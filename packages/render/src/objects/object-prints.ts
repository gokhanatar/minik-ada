import { Mesh } from "@babylonjs/core/Meshes/mesh.js";
import type { Scene } from "@babylonjs/core/scene.js";
import type { ContentLookup } from "@minik/core";
import type { IslandObjectTuple, SaveRoot } from "@minik/schema";
import { buildPrintAtlas, printFace } from "../creation/overlay";
import { OverlayMaterials, overlayMesh } from "../creation/overlay-view";
import { M_PER_U } from "./coords";

/**
 * Island object print (`island.setPrint`, docs/14 §3.8): a 64x64 drawing printed on the front face (-Z)
 * of an object such as a flag, sign or rug. Since objects go into the chunk merge, the print is drawn
 * separately as one thin plate per object; built only for printed objects. When a drawing pixel changes
 * (save text differs) the material is refreshed. In creation copies, part prints are in the baked
 * cluster; this class draws only object-level prints.
 */

interface VisualBounds {
  min: readonly [number, number, number];
  size: readonly [number, number, number];
}

interface Slot {
  uid: number;
  sig: string;
  mesh: Mesh;
  mat: import("@babylonjs/core").Material;
}

export class ObjectPrints {
  private readonly mats: OverlayMaterials;
  private readonly slots = new Map<number, Slot>();
  private lastExtra: unknown = null;
  private lastObjects: unknown = null;
  private lastDrawings: unknown = null;
  private lastCreations: unknown = null;
  private lastHiddenRev = -1;

  constructor(
    private readonly scene: Scene,
    private readonly content: ContentLookup,
    private readonly islandIx: number,
  ) {
    this.mats = new OverlayMaterials(scene);
  }

  private boundsOf(root: SaveRoot, t: IslandObjectTuple): VisualBounds | null {
    if (t[1] < 0) return root.creations.find((c) => c.id === -t[1])?.space?.visualBounds ?? null;
    const ref = root.idTable[t[1]];
    return ref ? (this.content.get<{ spatial?: { visualBounds?: VisualBounds } }>(ref)?.spatial?.visualBounds ?? null) : null;
  }

  private clear(): void {
    for (const s of this.slots.values()) this.drop(s);
    this.slots.clear();
  }

  private drop(s: Slot): void {
    s.mesh.dispose();
    this.mats.disposePrint(s.mat);
  }

  /** Start of frame: syncs the plates if the save, objects, drawings or hidden set changed. */
  update(root: SaveRoot | null, objects: readonly IslandObjectTuple[], hidden: ReadonlySet<number>, hiddenRev: number): void {
    const isl = root?.islands[this.islandIx];
    if (!root || !isl) {
      if (this.slots.size > 0) this.clear();
      return;
    }
    if (isl.objectExtra === this.lastExtra && objects === this.lastObjects && root.drawings === this.lastDrawings && root.creations === this.lastCreations && hiddenRev === this.lastHiddenRev) return;
    this.lastExtra = isl.objectExtra;
    this.lastObjects = objects;
    this.lastDrawings = root.drawings;
    this.lastCreations = root.creations;
    this.lastHiddenRev = hiddenRev;

    const want = new Map<number, { t: IslandObjectTuple; data: string }>();
    for (const [k, ex] of Object.entries(isl.objectExtra)) {
      const id = (ex as { print?: unknown }).print;
      if (typeof id !== "number") continue;
      const uid = Number(k);
      if (hidden.has(uid)) continue;
      const data = root.drawings.find((d) => d.id === id)?.data;
      const t = objects.find((o) => o[0] === uid);
      if (data !== undefined && t) want.set(uid, { t, data });
    }
    for (const [uid, s] of this.slots) {
      if (want.has(uid)) continue;
      this.drop(s);
      this.slots.delete(uid);
    }
    for (const [uid, w] of want) {
      const b = this.boundsOf(root, w.t);
      if (!b) continue;
      const sig = `${w.data}|${b.min.join(",")}|${b.size.join(",")}`;
      const have = this.slots.get(uid);
      if (have?.sig === sig) {
        this.place(have.mesh, w.t);
        continue;
      }
      if (have) this.drop(have);
      const atlas = buildPrintAtlas([w.data]);
      const geo = atlas
        ? printFace(
            { min: [b.min[0] * M_PER_U, b.min[1] * M_PER_U, b.min[2] * M_PER_U], max: [(b.min[0] + b.size[0]) * M_PER_U, (b.min[1] + b.size[1]) * M_PER_U, (b.min[2] + b.size[2]) * M_PER_U] },
            0,
          )
        : null;
      if (!atlas || !geo) {
        this.slots.delete(uid);
        continue;
      }
      const mat = this.mats.print(`object_print_${uid}`, atlas.rgba);
      const mesh = overlayMesh(this.scene, `object_print_${uid}`, geo, mat);
      this.place(mesh, w.t);
      this.slots.set(uid, { uid, sig, mesh, mat });
    }
  }

  /** The object transform (U, degrees, quarter-unit scale) is applied to the plate. */
  private place(m: Mesh, t: IslandObjectTuple): void {
    m.position.set(t[2] * M_PER_U, t[3] * M_PER_U, t[4] * M_PER_U);
    m.rotation.set(0, (t[5] * Math.PI) / 180, 0);
    m.scaling.set(t[7] / 4, t[8] / 4, t[9] / 4);
  }

  dispose(): void {
    this.clear();
    this.mats.dispose();
  }
}
