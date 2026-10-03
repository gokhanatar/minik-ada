import { Mesh, type Material, type Scene } from "@babylonjs/core";
import type { Detail, Mesh as GeoMesh } from "@minik/geo";
import type { IslandObjectTuple, SaveRoot } from "@minik/schema";
import { setGeo } from "../objects/babylon-mesh";
import { chooseLod, DEFAULT_LOD, type LodOptions } from "../objects/lod";
import type { ShadowCasters } from "../objects/shadow-casters";
import type { BakedCreation } from "./bake";
import { drawPlan, groupCreations, mulMatrix, trsMatrix, tupleMatrix, type DrawPlan } from "./instances";
import type { CreationLibrary } from "./library";

/**
 * Adadaki yaratımlar (plan §4.9): yaratım türü başına tek pişmiş mesh, kopyalar thin instance
 * (1 çizim çağrısı) + hareketli düğüm başına 1. Mesafe LOD'u grup başına (en yakın kopyaya göre):
 * uzakta LOD1 (hareketliler gömülü). Gölgeyi gölge vekili düşürür: vekil ana kameranın katman
 * maskesi dışındadır, gölge haritası listesine `ShadowCasters.setProxy` ile girer.
 */

/** Ana kamera varsayılan maskesi 0x0FFFFFFF; vekil yalnızca gölge haritasında çizilir. */
const SHADOW_ONLY_MASK = 0x10000000;

interface Entry {
  key: string;
  lod0: Mesh | null;
  lod1: Mesh | null;
  shadow: Mesh | null;
  moving: Mesh[];
  baked: BakedCreation;
  tuples: IslandObjectTuple[];
  shown: Detail | null;
}

export class CreationLayer {
  private readonly entries = new Map<number, Entry>();
  private lastObjects: readonly IslandObjectTuple[] | null = null;
  private lastCreations: unknown = null;
  private lastHiddenRev = -1;
  private lastLibRev = -1;
  private groups = new Map<number, IslandObjectTuple[]>();
  private readonly lod: LodOptions;

  constructor(
    private readonly scene: Scene,
    private readonly material: Material,
    readonly lib: CreationLibrary,
    private readonly casters: ShadowCasters | null = null,
    lod?: LodOptions,
  ) {
    this.lod = lod ?? DEFAULT_LOD;
  }

  get source(): CreationLibrary {
    return this.lib;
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

  private disposeEntry(e: Entry): void {
    if (e.lod0) this.casters?.setProxy(e.lod0, null);
    for (const m of [e.lod0, e.lod1, e.shadow, ...e.moving]) m?.dispose();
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
    const moving = b.moving.map((n, i) => this.mesh(`creation_${id}_mv${i}`, n.mesh)).filter((m): m is Mesh => m !== null);
    if (lod0 && this.casters) {
      this.casters.add(lod0);
      if (shadow) this.casters.setProxy(lod0, shadow);
    }
    return { key: b.key, lod0, lod1, shadow, moving, baked: b, tuples: [], shown: null };
  }

  private setInstances(e: Entry): void {
    const n = e.tuples.length;
    const mats = new Float32Array(16 * n);
    for (let i = 0; i < n; i++) tupleMatrix(mats, i * 16, e.tuples[i]!);
    for (const m of [e.lod0, e.lod1, e.shadow]) {
      if (!m) continue;
      m.thinInstanceSetBuffer("matrix", n > 0 ? mats.slice() : null, 16, true);
      if (n > 0) m.thinInstanceRefreshBoundingInfo(false);
    }
    const node = new Float32Array(16);
    e.baked.moving.forEach((mv, k) => {
      const m = e.moving[k];
      if (!m) return;
      trsMatrix(node, 0, mv.pos, mv.yaw);
      const buf = new Float32Array(16 * n);
      for (let i = 0; i < n; i++) mulMatrix(buf, i * 16, node, 0, mats, i * 16);
      m.thinInstanceSetBuffer("matrix", n > 0 ? buf : null, 16, true);
      if (n > 0) m.thinInstanceRefreshBoundingInfo(false);
    });
    if (e.shown === 0) this.casters?.invalidate();
  }

  /** Kare başı: kayıt/gizli/pişirme değiştiyse grupları yeniden kur, sonra LOD seç. */
  update(root: SaveRoot | null, objects: readonly IslandObjectTuple[], hidden: ReadonlySet<number>, hiddenRev: number, cam: readonly [number, number, number], overview: boolean): void {
    const creations = root?.creations ?? null;
    if (objects !== this.lastObjects || hiddenRev !== this.lastHiddenRev || this.lib.rev !== this.lastLibRev || creations !== this.lastCreations) {
      this.lastObjects = objects;
      this.lastHiddenRev = hiddenRev;
      this.lastCreations = creations;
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
          // Worker'da pişiyor: eski sürüm (varsa) ekranda kalır.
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
      for (const m of e.moving) m.setEnabled(near);
      if (lod !== e.shown) this.casters?.invalidate();
      e.shown = lod;
    }
  }

  /** Görünür yaratımlar için ana geçiş çizim planı (istatistik / kabul testi). */
  plan(): DrawPlan {
    return drawPlan(this.groups, (id) => this.entries.get(id)?.moving.length);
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
  }

  dispose(): void {
    this.reset();
  }
}
