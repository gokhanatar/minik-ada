import { bakedHashOf, flattenCreation, type ContentLookup } from "@minik/core";
import type { Detail, Mesh as GeoMesh } from "@minik/geo";
import type { Creation, SaveRoot } from "@minik/schema";
import type { CreationSource } from "../objects/visual";
import { LruCache } from "../thumbs/lru";
import { BAKER_VERSION, CreationBaker, restMesh, type BakedCreation, type PartRecipes } from "./bake";
import type { BakeWorkerClient } from "./worker";

/**
 * Baked creation library: resolves a `-<id>` ref to the creation in the save, the creation to a bake
 * key (`bakedHash` + baker version; docs/14 §3.17.2 step 1), and the key to the baked mesh in the LRU
 * cache. If a worker exists, baking happens there (undefined until the result arrives); with no worker,
 * or if it crashes, baking runs synchronously on the main thread.
 */

export interface CreationLibraryOptions {
  content: ContentLookup;
  recipes: PartRecipes;
  getRoot: () => SaveRoot | null;
  worker?: BakeWorkerClient | null;
  /** Max baked creations in the cache. */
  max?: number;
  log?: (ev: string, data: Record<string, string | number | boolean>) => void;
}

/** Short signature of the print data: when a drawing pixel changes, the bake key changes (a finished creation's bakedHash is fixed). */
export function printStamp(c: Creation, root: SaveRoot): string {
  let h = 5381;
  let n = 0;
  for (const e of Object.values(c.partExtra)) {
    if (e.drawingId === undefined) continue;
    const data = root.drawings.find((d) => d.id === e.drawingId)?.data ?? "";
    for (let i = 0; i < data.length; i++) h = (Math.imul(h, 33) + data.charCodeAt(i)) | 0;
    h = (Math.imul(h, 33) + e.drawingId) | 0;
    n++;
  }
  return n === 0 ? "" : `+p${n}.${(h >>> 0).toString(16)}`;
}

export const creationIdOfRef = (ref: string): number | null => (/^-\d+$/.test(ref) ? -Number(ref) : null);

export class CreationLibrary implements CreationSource {
  readonly cache: LruCache<string, BakedCreation>;
  readonly baker: CreationBaker;
  private readonly inflight = new Set<string>();
  private readonly rests = new WeakMap<BakedCreation, GeoMesh>();
  private readonly keyMemo = new WeakMap<Creation, { drawings: unknown; key: string }>();
  private readonly listeners = new Set<() => void>();
  /** Increments as new baked results arrive (views refresh themselves). */
  rev = 0;
  bakes = 0;

  constructor(private readonly opts: CreationLibraryOptions) {
    this.cache = new LruCache(Math.max(1, opts.max ?? 64));
    this.baker = new CreationBaker(opts.recipes);
  }

  private root(root?: SaveRoot | null): SaveRoot | null {
    return root ?? this.opts.getRoot();
  }

  creation(id: number, root?: SaveRoot | null): Creation | undefined {
    return this.root(root)?.creations.find((c) => c.id === id);
  }

  /** Bake key; recomputed whenever the source changes (a new save object). */
  keyOf(c: Creation, root: SaveRoot): string {
    const m = this.keyMemo.get(c);
    if (m && m.drawings === root.drawings) return m.key;
    const key = `${c.bakedHash ?? bakedHashOf(root, this.opts.content, c)}${printStamp(c, root)}~${BAKER_VERSION}`;
    this.keyMemo.set(c, { drawings: root.drawings, key });
    return key;
  }

  keyOfRef(ref: string, root?: SaveRoot | null): string | null {
    const r = this.root(root);
    const id = creationIdOfRef(ref);
    const c = id === null || !r ? undefined : this.creation(id, r);
    return c && r ? this.keyOf(c, r) : null;
  }

  private defaults(recipeIds: Iterable<string>): Record<string, number[]> {
    const out: Record<string, number[]> = {};
    for (const id of recipeIds) {
      const d = this.opts.content.get<{ defaultColors?: number[] }>(id)?.defaultColors;
      if (d) out[id] = d;
    }
    return out;
  }

  /** Baked creation; undefined while baking in the worker (`onChange` when done). */
  bakedOf(id: number, root?: SaveRoot | null): BakedCreation | undefined {
    const r = this.root(root);
    const c = r ? this.creation(id, r) : undefined;
    if (!r || !c || c.parts.length === 0) return undefined;
    const key = this.keyOf(c, r);
    const hit = this.cache.get(key);
    if (hit) return hit;
    if (this.inflight.has(key)) return undefined;
    const flat = flattenCreation(r, this.opts.content, c);
    const defaults = this.defaults(new Set(flat.parts.map((p) => p.recipeId)));
    const w = this.opts.worker;
    if (w && !w.broken) {
      this.inflight.add(key);
      w.bake(key, flat, defaults).then(
        (b) => {
          this.inflight.delete(key);
          this.put(key, b);
        },
        (e: unknown) => {
          this.inflight.delete(key);
          this.opts.log?.("worker_bake_failed", { key, err: String(e) });
          this.put(key, this.baker.bake(flat, key, { defaults: (rid) => defaults[rid] }));
        },
      );
      return undefined;
    }
    const b = this.baker.bake(flat, key, { defaults: (rid) => defaults[rid] });
    this.bakes++;
    this.cache.set(key, b);
    this.rev++;
    return b;
  }

  private put(key: string, b: BakedCreation): void {
    this.bakes++;
    this.cache.set(key, b);
    this.rev++;
    for (const f of this.listeners) f();
  }

  bakedOfRef(ref: string, root?: SaveRoot | null): BakedCreation | undefined {
    const id = creationIdOfRef(ref);
    return id === null ? undefined : this.bakedOf(id, root);
  }

  /** CreationSource: LOD0 = static + moving at rest; far detail is LOD1. */
  creationMesh(ref: string, detail: Detail): GeoMesh | undefined {
    const b = this.bakedOfRef(ref);
    if (!b) return undefined;
    if (detail > 0) return b.lod1;
    let m = this.rests.get(b);
    if (!m) {
      m = restMesh(b);
      this.rests.set(b, m);
    }
    return m;
  }

  onChange(cb: () => void): () => void {
    this.listeners.add(cb);
    return () => this.listeners.delete(cb);
  }

  dispose(): void {
    this.listeners.clear();
    this.cache.clear();
    this.opts.worker?.dispose();
  }
}
