import { BakeWorkerClient, CreationLibrary, ThumbnailService, ThumbRenderer, ThumbResolver, VisualLibrary } from "@minik/render";
import { registerFeature, type GameContext } from "../../app/context";
import { recipeSource } from "../../scene/recipes";

/**
 * Yaratım render hattı + küçük resim fırını (docs/66 İP-09): adadaki `-<id>` yaratımlar pişmiş,
 * instanced mesh olarak çizilir (pişirme Web Worker'da, olmazsa ana iş parçacığında); UI'nın
 * `thumbnails` alanına ekran dışı 256 px küçük resim sağlayıcısı bağlanır. Diğer özellikler
 * (görev/istek balonları) sağlayıcıya `thumbnails()` ile ulaşır.
 */

let service: ThumbnailService | null = null;
let library: CreationLibrary | null = null;
let off: Array<() => void> = [];

/** Küçük resim sağlayıcısı (özellik kurulmadıysa null). */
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

    // Küçük resim mesh'leri ada görünümünden bağımsız kütüphaneden (önbellekler karışmasın).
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
