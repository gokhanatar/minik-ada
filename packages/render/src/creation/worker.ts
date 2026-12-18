import type { FlatCreation } from "@minik/core";
import { bakedTransfer, CreationBaker, type BakedCreation, type PartRecipes } from "./bake";

/**
 * Baking Web Worker protocol (docs/14 §3.17.2 "In the worker"). Recipes are functions and cannot be
 * transferred: the worker imports its own recipe source (`scene/recipes` in the game), and the main
 * thread sends the flat part list and the parts' default colors. Does not touch Babylon.
 */

export interface BakeRequest {
  id: number;
  key: string;
  flat: FlatCreation;
  /** recipeId -> default color indices (the worker has no content). */
  defaults: Record<string, number[]>;
}

export type BakeReply = { id: number; ok: true; baked: BakedCreation } | { id: number; ok: false; error: string };

/** Worker side: request -> response + buffers to transfer. */
export function createBakeHandler(recipes: PartRecipes): (req: BakeRequest) => { reply: BakeReply; transfer: ArrayBuffer[] } {
  const baker = new CreationBaker(recipes);
  return (req) => {
    try {
      const baked = baker.bake(req.flat, req.key, { defaults: (id) => req.defaults[id] });
      return { reply: { id: req.id, ok: true, baked }, transfer: bakedTransfer(baked) };
    } catch (e) {
      return { reply: { id: req.id, ok: false, error: String((e as Error)?.message ?? e) }, transfer: [] };
    }
  };
}

/** Worker-like endpoint (a real `Worker` or a fake in tests). */
export interface WorkerPort {
  postMessage(msg: unknown): void;
  onmessage: ((e: { data: unknown }) => void) | null;
  onerror?: ((e: unknown) => void) | null;
  terminate?(): void;
}

/** Main thread side: numbers requests and matches responses. If the worker crashes, pending requests are rejected. */
export class BakeWorkerClient {
  private seq = 0;
  private readonly pending = new Map<number, { resolve: (b: BakedCreation) => void; reject: (e: Error) => void }>();
  broken = false;

  constructor(private readonly port: WorkerPort) {
    port.onmessage = (e) => {
      const r = e.data as BakeReply;
      const p = this.pending.get(r.id);
      if (!p) return;
      this.pending.delete(r.id);
      if (r.ok) p.resolve(r.baked);
      else p.reject(new Error(r.error));
    };
    port.onerror = () => this.fail("worker_error");
  }

  bake(key: string, flat: FlatCreation, defaults: Record<string, number[]>): Promise<BakedCreation> {
    if (this.broken) return Promise.reject(new Error("worker_broken"));
    const id = ++this.seq;
    return new Promise((resolve, reject) => {
      this.pending.set(id, { resolve, reject });
      try {
        this.port.postMessage({ id, key, flat, defaults } satisfies BakeRequest);
      } catch (e) {
        this.pending.delete(id);
        reject(e instanceof Error ? e : new Error(String(e)));
      }
    });
  }

  private fail(reason: string): void {
    this.broken = true;
    for (const p of this.pending.values()) p.reject(new Error(reason));
    this.pending.clear();
  }

  dispose(): void {
    this.fail("disposed");
    this.port.terminate?.();
  }
}
