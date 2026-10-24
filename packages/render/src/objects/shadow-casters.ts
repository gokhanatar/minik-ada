import { RenderTargetTexture } from "@babylonjs/core/Materials/Textures/renderTargetTexture.js";
import type { AbstractMesh } from "@babylonjs/core/Meshes/abstractMesh.js";
import type { Observer } from "@babylonjs/core/Misc/observable.js";
import type { Scene } from "@babylonjs/core/scene.js";
import type { ShadowGenerator } from "@babylonjs/core/Lights/Shadows/shadowGenerator.js";

/**
 * Gölge düşürenler (ADR 0001, docs/37 §3.7): her kare yalnızca görüş alanındaki uygun mesh'ler
 * (yakın chunk'lar = LOD0, canlı nesneler) gölge haritasına girer; ışık frustumu daralır.
 * Harita istek üzerine yenilenir: liste değişince veya canlı (hareketli) mesh görünürken.
 * Büyük ada: en çok `limit` mesh (kameraya en yakınlar) gölge düşürür; kalite düşünce kapatılabilir.
 */
export class ShadowCasters {
  private readonly eligible = new Set<AbstractMesh>();
  private readonly live = new Set<AbstractMesh>();
  private readonly observed = new WeakSet<AbstractMesh>();
  private readonly proxies = new Map<AbstractMesh, AbstractMesh>();
  private sig = -1;
  private on = true;
  /** Aynı anda gölge düşüren mesh üst sınırı (kameraya en yakınlar). */
  limit = 14;
  private readonly ranked: Array<{ m: AbstractMesh; d: number }> = [];
  private force = true;
  private readonly obs: Observer<Scene> | null = null;

  constructor(
    private readonly scene: Scene,
    readonly generator: ShadowGenerator | null,
  ) {
    const map = generator?.getShadowMap();
    if (!generator || !map) return;
    map.refreshRate = RenderTargetTexture.REFRESHRATE_RENDER_ONCE;
    this.obs = scene.onAfterActiveMeshesEvaluationObservable.add(() => this.collect());
  }

  /** Gölgeyi aç/kapat (uyarlamalı kalite). Kapalıyken harita bir kez boşaltılır. */
  setEnabled(on: boolean): void {
    if (on === this.on) return;
    this.on = on;
    this.force = true;
  }

  get enabled(): boolean {
    return this.on;
  }

  add(m: AbstractMesh, live = false): void {
    if (!this.generator) return;
    if (live) this.live.add(m);
    this.force = true;
    this.eligible.add(m);
    if (this.observed.has(m)) return;
    this.observed.add(m);
    m.onDisposeObservable.addOnce(() => this.remove(m));
  }

  /**
   * Gölge vekili: görünür mesh etkinken gölge listesine onun yerine vekil girer (yaratım gölge
   * vekili, docs/14 §3.17.2 adım 11). Vekil ana kameranın katman maskesi dışında tutulur.
   */
  setProxy(m: AbstractMesh, proxy: AbstractMesh | null): void {
    if (proxy) this.proxies.set(m, proxy);
    else this.proxies.delete(m);
    this.force = true;
  }

  remove(m: AbstractMesh): void {
    this.proxies.delete(m);
    const a = this.eligible.delete(m);
    const b = this.live.delete(m);
    if (a || b) this.force = true;
  }

  /** Yeniden birleştirme gibi geometri değişimlerinde çağrılır. */
  invalidate(): void {
    this.force = true;
  }

  private collect(): void {
    const map = this.generator?.getShadowMap();
    const list = map?.renderList;
    if (!map || !list) return;
    list.length = 0;
    const active = this.scene.getActiveMeshes();
    let sig = this.on ? 0 : 1;
    let anyLive = false;
    if (this.on) {
      const ranked = this.ranked;
      let n = 0;
      const cam = this.scene.activeCamera?.globalPosition;
      for (let i = 0; i < active.length; i++) {
        const m = active.data[i]!;
        if (!this.eligible.has(m)) continue;
        let d = 0;
        if (cam) {
          const c = m.getBoundingInfo().boundingSphere.centerWorld;
          d = (c.x - cam.x) * (c.x - cam.x) + (c.y - cam.y) * (c.y - cam.y) + (c.z - cam.z) * (c.z - cam.z);
        }
        const slot = ranked[n] ?? (ranked[n] = { m, d: 0 });
        slot.m = m;
        slot.d = this.live.has(m) ? -1 : d;
        n++;
      }
      if (n > this.limit) {
        ranked.length = n;
        ranked.sort((a, b) => a.d - b.d);
      }
      const take = Math.min(n, this.limit);
      for (let k = 0; k < take; k++) {
        const r = ranked[k]!;
        list.push(this.proxies.get(r.m) ?? r.m);
        sig = (sig + Math.imul(r.m.uniqueId, 2654435761)) | 0;
        if (this.live.has(r.m)) anyLive = true;
      }
    }
    if (this.force || anyLive || sig !== this.sig) {
      map.resetRefreshCounter();
      this.force = false;
      this.sig = sig;
    }
  }

  dispose(): void {
    if (this.obs) this.scene.onAfterActiveMeshesEvaluationObservable.remove(this.obs);
    this.eligible.clear();
    this.live.clear();
  }
}
