import type { GameContext } from "../../app/context";

/**
 * `.minik` header thumbnail (docs/41 §4.2: WebP, <= 24 KB): a centered square crop from the canvas right after
 * the next frame is drawn. If frames are not flowing (tab hidden), WebP is not supported
 * or the limit is exceeded, there is no thumbnail; the card is shown with an illustration.
 */
const SIZE = 128;
const MAX_BYTES = 24 * 1024;

export function captureThumb(ctx: Pick<GameContext, "scene" | "canvas">): Promise<Uint8Array | null> {
  if (document.hidden) return Promise.resolve(null);
  return new Promise((resolve) => {
    ctx.scene.onAfterRenderObservable.addOnce(() => {
      try {
        const src = ctx.canvas;
        const side = Math.min(src.width, src.height);
        if (side <= 0) return resolve(null);
        const c = document.createElement("canvas");
        c.width = SIZE;
        c.height = SIZE;
        const g = c.getContext("2d");
        if (!g) return resolve(null);
        g.drawImage(src, (src.width - side) / 2, (src.height - side) / 2, side, side, 0, 0, SIZE, SIZE);
        c.toBlob(
          (b) => {
            if (!b || b.type !== "image/webp" || b.size > MAX_BYTES) return resolve(null);
            b.arrayBuffer().then(
              (buf) => resolve(new Uint8Array(buf)),
              () => resolve(null),
            );
          },
          "image/webp",
          0.7,
        );
      } catch {
        resolve(null);
      }
    });
  });
}
