import { RenderTargetTexture } from "@babylonjs/core/Materials/Textures/renderTargetTexture.js";
import type { AbstractMesh } from "@babylonjs/core/Meshes/abstractMesh.js";
import type { Observer } from "@babylonjs/core/Misc/observable.js";
import type { Scene } from "@babylonjs/core/scene.js";
import type { ShadowGenerator } from "@babylonjs/core/Lights/Shadows/shadowGenerator.js";

/**
 * Shadow casters (ADR 0001, docs/37 §3.7): each frame only the eligible meshes in view (near
 * chunks = LOD0, live objects) enter the shadow map; the light frustum tightens.
 * The map is refreshed on demand: when the list changes or while a live (moving) mesh is visible.
 * Large island: at most `limit` meshes (nearest to the camera) cast shadows; can be turned off when quality drops.
 */
export class ShadowCasters {
  private readonly eligible = new Set<AbstractMesh>();
  private readonly live = new Set<AbstractMesh>();
  private readonly observed = new WeakSet<AbstractMesh>();
  private readonly proxies = new Map<AbstractMesh, AbstractMesh>();
  private sig = -1;
  private on = true;
  /** Max meshes casting shadows at once (nearest to the camera). */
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

  /** Turn shadows on/off (adaptive quality). While off, the map is cleared once. */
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
   * Shadow proxy: while the visible mesh is active, the proxy enters the shadow list in its place
   * (creation shadow proxy, docs/14 §3.17.2 step 11). The proxy is kept outside the main camera's layer mask.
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

  /** Called on geometry changes such as a re-merge. */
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
