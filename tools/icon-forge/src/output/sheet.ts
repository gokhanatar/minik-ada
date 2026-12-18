// Contact sheet: collects the icons in a grid in a single SVG (for rasterizing to PNG).
import type { Vision } from "../grammar/color.ts";
import { slugOf, type Recipe } from "../recipe.ts";
import { renderSvg } from "../render/svg.ts";

export interface SheetOpts {
  cols: number;
  cell: number;
  /** pixel size of the icon inside its cell (minSize/rim light follow it) */
  size: number;
  bg: string;
  mode?: "color" | "silhouette";
  vision?: Vision;
}

export function sheetSvg(icons: readonly Recipe[], o: SheetOpts): string {
  const rows = Math.ceil(icons.length / o.cols);
  const W = o.cols * o.cell;
  const H = rows * o.cell;
  const pad = (o.cell - o.size) / 2;
  const items = icons.map((r, i) => {
    const x = (i % o.cols) * o.cell + pad;
    const y = Math.floor(i / o.cols) * o.cell + pad;
    const svg = renderSvg(r, {
      size: o.size,
      mode: o.mode ?? "color",
      vision: o.vision ?? "normal",
      prefix: `s${i}-${slugOf(r.id)}`,
    }).replace("<svg ", `<svg x="${x}" y="${y}" `);
    return svg;
  });
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}"><rect width="${W}" height="${H}" fill="${o.bg}"/>${items.join("")}</svg>`;
}
