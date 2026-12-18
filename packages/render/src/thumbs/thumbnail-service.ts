import type { ContentLookup } from "@minik/core";
import type { PartDef as CharPartDef } from "@minik/character";
import { colorSwaps, recolorMesh, type Mesh as GeoMesh } from "@minik/geo";
import { isCreationRef, type VisualLibrary } from "../objects/visual";
import { characterPartMesh } from "./character-part";
import { LruCache } from "./lru";

/**
 * Thumbnail provider (docs/35 §3.8 family 1, packages/ui `ThumbnailProvider`): ref -> mesh (decor,
 * building, build part, character part, creation) -> offscreen 256 px image -> LRU.
 * No timers: requests are queued and the game loop processes a few per frame via `pump()`; if any
 * finish, `onChange` listeners are called once.
 */

export interface ThumbMesh {
  /** Cache key: ref + everything that changes the look (the bake key for creations). */
  key: string;
  mesh: GeoMesh;
}

/** Endpoint that turns a mesh into an image (`ThumbRenderer` in Babylon, a fake in tests). */
export interface ThumbRendererLike {
  /** Image URL; null if the material/shader is not ready yet (retried next frame), false on a permanent error. */
  capture(key: string, mesh: GeoMesh): string | null | false;
  dispose?(): void;
}

export interface ThumbResolverOptions {
  content: ContentLookup;
  lib: VisualLibrary;
  /** Bake key of a creation ref (render/creation `CreationLibrary.keyOfRef`). */
  creationKey?: (ref: string) => string | null;
  /** The creation's baked mesh; undefined if not baked (placeholders never go into a thumbnail). */
  creationMesh?: (ref: string) => GeoMesh | undefined;
}

interface CharLike {
  slot?: unknown;
  fit?: unknown;
}

/** Ref -> thumbnail mesh. An unknown ref gives null (the UI falls back to the palette tile). */
export class ThumbResolver {
  private readonly chars = new Map<string, GeoMesh | null>();

  constructor(private readonly o: ThumbResolverOptions) {}

  keyOf(ref: string): string | null {
    if (isCreationRef(ref)) {
      const k = this.o.creationKey?.(ref);
      return k ? `${ref}#${k}` : null;
    }
    return this.o.content.get(ref) ? ref : null;
  }

  resolve(ref: string): ThumbMesh | null {
    const key = this.keyOf(ref);
    if (!key) return null;
    if (isCreationRef(ref)) {
      const m = this.o.creationMesh?.(ref);
      return m && m.indices.length > 0 ? { key, mesh: m } : null;
    }
    const def = this.o.content.get<CharLike>(ref);
    if (def && typeof def.slot === "string" && def.fit) {
      let m = this.chars.get(ref);
      if (m === undefined) {
        m = characterPartMesh(def as unknown as CharPartDef);
        this.chars.set(ref, m);
      }
      return m ? { key, mesh: m } : null;
    }
    const v = this.o.lib.visual(ref);
    if (!v || !v.recipeId) return null;
    let m = this.o.lib.mesh(ref, 0);
    // Colored variant: the mesh is baked in the `bakedColors` hues; the thumbnail is shown with `defaultColors`.
    const tone = this.o.content.get<{ bakedColors?: number[]; defaultColors?: number[] }>(ref);
    const sw = tone?.bakedColors && tone.defaultColors ? colorSwaps(tone.bakedColors, tone.defaultColors) : null;
    if (sw) m = recolorMesh(m, sw);
    return m.indices.length > 0 ? { key, mesh: m } : null;
  }

  /** Whether the creation mesh is still unbaked (worker). The pending request is not dropped; it is retried later. */
  pending(ref: string): boolean {
    return isCreationRef(ref) && this.keyOf(ref) !== null && this.resolve(ref) === null;
  }
}

export interface ThumbnailServiceOptions {
  resolver: ThumbResolver;
  /** Built lazily (on the first request); returns null without WebGL -> the provider always gives null. */
  renderer: () => ThumbRendererLike | null;
  max?: number;
  perPump?: number;
}

export class ThumbnailService {
  readonly cache: LruCache<string, string>;
  private readonly queue: string[] = [];
  private readonly queued = new Set<string>();
  private readonly failed = new Set<string>();
  private readonly listeners = new Set<() => void>();
  private renderer: ThumbRendererLike | null | undefined;
  rendered = 0;

  constructor(private readonly o: ThumbnailServiceOptions) {
    this.cache = new LruCache(Math.max(1, o.max ?? 256));
  }

  /** ThumbnailProvider: the URL if ready, otherwise null + enqueue. Size is scaled with CSS (256 px is generated). */
  url(ref: string, _sizePx: number): string | null {
    const key = this.o.resolver.keyOf(ref);
    if (!key) return null;
    const hit = this.cache.get(key);
    if (hit) return hit;
    if (!this.failed.has(key) && !this.queued.has(key)) {
      this.queued.add(key);
      this.queue.push(ref);
    }
    return null;
  }

  onChange(cb: () => void): () => void {
    this.listeners.add(cb);
    return () => this.listeners.delete(cb);
  }

  get pendingCount(): number {
    return this.queue.length;
  }

  /** Per-frame work: at most `perPump` thumbnails. If any finish, listeners are called once. */
  pump(): number {
    if (this.queue.length === 0) return 0;
    if (this.renderer === undefined) this.renderer = this.o.renderer();
    const r = this.renderer;
    if (!r) {
      for (const ref of this.queue) {
        const k = this.o.resolver.keyOf(ref);
        if (k) this.failed.add(k);
      }
      this.queue.length = 0;
      this.queued.clear();
      return 0;
    }
    let done = 0;
    const budget = Math.max(1, this.o.perPump ?? 2);
    let guard = this.queue.length;
    while (this.queue.length > 0 && done < budget && guard-- > 0) {
      const ref = this.queue[0]!;
      const tm = this.o.resolver.resolve(ref);
      const qkey = this.o.resolver.keyOf(ref);
      if (!tm || !qkey) {
        this.queue.shift();
        if (qkey) this.queued.delete(qkey);
        // A creation waiting to bake moves to the back; an unresolvable ref fails permanently.
        if (qkey && this.o.resolver.pending(ref)) {
          this.queue.push(ref);
          this.queued.add(qkey);
          continue;
        }
        if (qkey) this.failed.add(qkey);
        continue;
      }
      const out = r.capture(tm.key, tm.mesh);
      if (out === null) break;
      this.queue.shift();
      this.queued.delete(qkey);
      if (out === false) {
        this.failed.add(tm.key);
        continue;
      }
      this.cache.set(tm.key, out);
      this.rendered++;
      done++;
    }
    if (done > 0) for (const f of this.listeners) f();
    return done;
  }

  /** Forget refs whose look changed (e.g. content reloaded). Without arguments: all of them. */
  invalidate(): void {
    this.cache.clear();
    this.failed.clear();
    for (const f of this.listeners) f();
  }

  dispose(): void {
    this.listeners.clear();
    this.cache.clear();
    this.renderer?.dispose?.();
    this.renderer = null;
  }
}
