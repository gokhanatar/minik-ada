// resvg ile rasterleştirme ve maske yardımcıları.
import { createRequire } from "node:module";
import type { Recipe } from "../recipe.ts";
import { renderSvg, type RenderOpts } from "../render/svg.ts";

const require = createRequire(import.meta.url);
interface ResvgImage {
  width: number;
  height: number;
  pixels: Uint8Array;
  asPng(): Uint8Array;
}
interface ResvgCtor {
  new (svg: string, opts?: Record<string, unknown>): { render(): ResvgImage };
}
const { Resvg } = require("@resvg/resvg-js") as { Resvg: ResvgCtor };

export interface Raster {
  w: number;
  h: number;
  /** RGBA, 0..255, ön çarpımsız */
  px: Uint8Array;
}

export function rasterSvg(svg: string, size: number, background?: string): Raster {
  const opts: Record<string, unknown> = { fitTo: { mode: "width", value: size }, font: { loadSystemFonts: false } };
  if (background) opts["background"] = background;
  const img = new Resvg(svg, opts).render();
  return { w: img.width, h: img.height, px: img.pixels };
}

export function pngSvg(svg: string, size: number, background?: string): Uint8Array {
  const opts: Record<string, unknown> = { fitTo: { mode: "width", value: size }, font: { loadSystemFonts: false } };
  if (background) opts["background"] = background;
  return new Resvg(svg, opts).render().asPng();
}

/** Reçeteyi verilen boyda rasterleştirir (statik kare, animasyonsuz). */
export function rasterIcon(r: Recipe, size: number, o: Omit<RenderOpts, "size" | "anim"> = {}, background?: string): Raster {
  return rasterSvg(renderSvg(r, { ...o, size }), size, background);
}

/** Alfa maskesi 0..1. */
export function alpha(r: Raster): Float32Array {
  const a = new Float32Array(r.w * r.h);
  for (let i = 0; i < a.length; i++) a[i] = (r.px[i * 4 + 3] ?? 0) / 255;
  return a;
}

/** Tek renk siluet: ikon pikselinin kapsamı (0..1), `size` boyunda; minSize kuralları `detail` boyuna göre. */
export function silhouette(r: Recipe, size: number, detail = size): Float32Array {
  const svg = renderSvg(r, { size: detail, mode: "silhouette" }).replace(`width="${detail}" height="${detail}"`, `width="${size}" height="${size}"`);
  return alpha(rasterSvg(svg, size));
}
