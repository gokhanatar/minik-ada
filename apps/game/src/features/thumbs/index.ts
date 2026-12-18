import { BakeWorkerClient, CreationLibrary, ThumbnailService, ThumbRenderer, ThumbResolver, VisualLibrary } from "@minik/render";
import { registerFeature, type GameContext } from "../../app/context";
import { recipeSource } from "../../scene/recipes";

/**
 * Creation render pipeline + thumbnail baker (docs/66 İP-09): `-<id>` creations on the island are drawn as baked,
 * instanced meshes (baking in a Web Worker, otherwise on the main thread); an offscreen 256 px thumbnail provider
 * is wired to the UI's `thumbnails` field. Other features
 * (quest/request bubbles) reach the provider via `thumbnails()`.
 */

let service: ThumbnailService | null = null;
let library: CreationLibrary | null = null;
let off: Array<() => void> = [];

/** Thumbnail provider (null if the feature is not set up). */
export function thumbnails(): ThumbnailService | null {
  return service;
}

function createWorker(ctx: GameContext): BakeWorkerClient | null {
  if (typeof Worker === "undefined" || ctx.params.get("bakeWorker") === "0") return null;
  try {
    const w = new Worker(new URL("./bake.worker.ts", import.meta.url), { type: "module", name: "creation-bake" });
    return new BakeWorkerClient(w as unknown as ConstructorParameters<typeof BakeWorkerClient>[0]);
  } catch (e) {
    ctx.log.event("thumbs", "worker_unavailable", { err: String(e) });
    return null;
  }
}

registerFeature({
  id: "thumbs",
  mount(ctx) {
    library = new CreationLibrary({
      content: ctx.content,
      recipes: recipeSource,
      getRoot: () => ctx.objects.root() ?? ctx.store.getRoot(),
      worker: createWorker(ctx),
      log: (ev, data) => ctx.log.event("thumbs", ev, data),
    });
    const lib = library;
    ctx.objects.setCreations(lib);
    off.push(() => ctx.objects.setCreations(null));

    // Thumbnail meshes come from a library independent of the island view (so caches do not mix).
    const visuals = new VisualLibrary(ctx.content, { recipe: recipeSource.recipe, creations: lib });
    const resolver = new ThumbResolver({ content: ctx.content, lib: visuals, creationKey: (ref) => lib.keyOfRef(ref, ctx.store.getRoot()), creationMesh: (ref) => lib.creationMesh(ref, 0) });
    service = new ThumbnailService({ resolver, renderer: () => ThumbRenderer.tryCreate(), perPump: 2 });
    const svc = service;

    const model = ctx.uiHandle.model;
    model.deps.thumbnails = svc;
    const bump = () => model.thumbRev++;
    off.push(svc.onChange(bump), lib.onChange(bump), ctx.loop.onFrame(() => svc.pump()));
    bump();
  },
  dispose() {
    for (const f of off) f();
    off = [];
    service?.dispose();
    service = null;
    library?.dispose();
    library = null;
  },
});
