import { RenderTargetTexture, type AbstractMesh, type Observer, type Scene, type ShadowGenerator } from "@babylonjs/core";

/**
 * Gölge düşürenler (ADR 0001, docs/37 §3.7): her kare yalnızca görüş alanındaki uygun mesh'ler
 * (yakın chunk'lar = LOD0, canlı nesneler) gölge haritasına girer; ışık frustumu daralır.
 * Harita istek üzerine yenilenir: liste değişince veya canlı (hareketli) mesh görünürken.
 */
export class ShadowCasters {
  private readonly eligible = new Set<AbstractMesh>();
  private readonly live = new Set<AbstractMesh>();
  private readonly observed = new WeakSet<AbstractMesh>();
  private readonly proxies = new Map<AbstractMesh, AbstractMesh>();
  private sig = -1;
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
    let sig = 0;
    let anyLive = false;
    for (let i = 0; i < active.length; i++) {
      const m = active.data[i]!;
      if (!this.eligible.has(m)) continue;
      list.push(this.proxies.get(m) ?? m);
      sig = (Math.imul(sig, 31) + m.uniqueId) | 0;
      if (this.live.has(m)) anyLive = true;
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
