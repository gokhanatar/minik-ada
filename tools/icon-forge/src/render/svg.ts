// Recipe -> SVG compiler: two-tone fill, rim light, gap cutting, clipping, animation style.
import { simulate, hexToRgb, rgbToHex, type Vision } from "../grammar/color.ts";
import { bbox, flatten, fmt, toD, unionBox, type BBox, type Path } from "../grammar/geom.ts";
import { GRID, RIM_WIDTH, SHADE_RATIO, SHADE_TILT_DEG, STROKE } from "../grammar/grid.ts";
import { ramp, resolve, UI } from "../grammar/palette.ts";
import { slugOf, type Part, type Recipe } from "../recipe.ts";
import { animCss } from "./anim.ts";

export interface RenderOpts {
  /** Target pixel size: minSize and rim light hiding follow it. */
  size?: number;
  mode?: "color" | "silhouette";
  /** Embed the animation style. */
  anim?: boolean;
  vision?: Vision;
  /** ID prefix (for multiple copies on the same page). */
  prefix?: string;
  /** Extra class on the root svg element. */
  className?: string;
  /** No width/height attribute is written (for sprite/symbol). */
  bare?: boolean;
  /** Do not draw the button background parts (for distinguishability silhouettes). */
  noPlate?: boolean;
}

const RIM_A = 0.6;
const RIM_B = RIM_A + RIM_WIDTH / Math.SQRT2 + 0.05;
const RIM_K = 0.34;

export function partPath(p: Part): Path {
  const holes = (p.cut ?? []).flatMap((s) => s.path.map((c) => ({ ...c, hole: !c.hole })));
  return [...p.shapes.flatMap((s) => s.path), ...holes];
}

export function partBox(p: Part): BBox {
  return p.shapes.map((s) => s.box).reduce(unionBox);
}

function pathLength(path: Path): number {
  let L = 0;
  for (const poly of flatten(path)) {
    for (let i = 0; i < poly.length; i++) {
      const a = poly[i];
      const b = poly[(i + 1) % poly.length];
      if (a && b) L += Math.hypot(b[0] - a[0], b[1] - a[1]);
    }
  }
  return L;
}

function shadePoly(b: BBox): string {
  const t = Math.tan((SHADE_TILT_DEG * Math.PI) / 180);
  const ymid = b.y1 - SHADE_RATIO * (b.y1 - b.y0);
  const xc = (b.x0 + b.x1) / 2;
  const xa = b.x0 - 12;
  const xb = b.x1 + 12;
  const ya = ymid - t * (xa - xc);
  const yb = ymid - t * (xb - xc);
  return `M${fmt(xa)} ${fmt(ya)}L${fmt(xb)} ${fmt(yb)}L${fmt(xb)} ${fmt(b.y1 + 12)}L${fmt(xa)} ${fmt(b.y1 + 12)}Z`;
}

function rimExclusion(b: BBox): string {
  const c = b.x0 + b.y0 + RIM_K * (b.x1 - b.x0 + (b.y1 - b.y0));
  return `M${fmt(c + 80)} -80L200 -80L200 200L-80 200L-80 ${fmt(c + 80)}Z`;
}

export function renderSvg(r: Recipe, o: RenderOpts = {}): string {
  const size = o.size ?? 48;
  const mode = o.mode ?? "color";
  const vision = o.vision ?? "normal";
  const slug = slugOf(r.id);
  const pre = o.prefix ?? slug;
  const col = (hex: string): string => (vision === "normal" ? hex : rgbToHex(simulate(hexToRgb(hex), vision)));
  const ink = col(UI.ink);
  const showRim = size >= 32 && mode === "color";
  const animated = new Set(r.anim.parts.map((a) => a.part));
  const defs: string[] = [];
  let body = "";
  const parts = r.parts.filter((p) => (p.minSize ?? 0) <= size && (o.anim || !p.hidden) && !(o.noPlate && p.plate));
  for (const p of parts) {
    const id = `${pre}-${p.id}`;
    const path = partPath(p);
    const d = toD(path);
    defs.push(`<path id="${id}-g" d="${d}"/>`);
    const aCls = animated.has(p.id) ? ` class="a-${pre}-${p.id}"` : "";
    if (p.gap && p.gap > 0) {
      const sw = fmt(p.gap * 2);
      const knock =
        p.paint.style === "line"
          ? `<use href="#${id}-g"${aCls} fill="none" stroke="#000" stroke-width="${fmt(STROKE + p.gap * 2)}" stroke-linejoin="round" stroke-linecap="round"/>`
          : `<use href="#${id}-g"${aCls} fill="#000" stroke="#000" stroke-width="${sw}" stroke-linejoin="round"/>`;
      defs.push(
        `<mask id="${id}-gap" maskUnits="userSpaceOnUse" x="-24" y="-24" width="96" height="96"><rect x="-24" y="-24" width="96" height="96" fill="#fff"/>${knock}</mask>`,
      );
      body = `<g mask="url(#${id}-gap)">${body}</g>`;
    }
    let inner: string;
    if (p.paint.style === "line") {
      const c = mode === "silhouette" ? ink : col(resolve(p.paint.color));
      let dash = "";
      if (p.paint.dash) {
        const L = pathLength(path);
        const unit = p.paint.dash[0] + p.paint.dash[1];
        const n = Math.max(1, Math.round(L / unit));
        const k = L / (n * unit);
        // Visible dash length: round caps add half a stroke width on each side
        const vis = Math.max(0.01, p.paint.dash[0] * k - STROKE);
        dash = ` stroke-dasharray="${fmt(vis)} ${fmt(unit * k - vis)}"`;
      }
      inner = `<use href="#${id}-g" fill="none" stroke="${c}" stroke-width="${STROKE}" stroke-linecap="round" stroke-linejoin="round"${dash}/>`;
    } else if (mode === "silhouette") {
      inner = `<use href="#${id}-g" fill="${ink}"/>`;
    } else if (p.paint.style === "flat") {
      inner = `<use href="#${id}-g" fill="${col(resolve(p.paint.color))}"/>`;
    } else {
      const rp = ramp(p.paint.ramp);
      const b = bbox(path);
      defs.push(`<clipPath id="${id}-sh"><path d="${shadePoly(b)}"/></clipPath>`);
      inner = `<use href="#${id}-g" fill="${col(rp.main)}"/><use href="#${id}-g" fill="${col(rp.shade)}" clip-path="url(#${id}-sh)"/>`;
      if (showRim) {
        defs.push(
          `<mask id="${id}-rim" maskUnits="userSpaceOnUse" x="-24" y="-24" width="96" height="96"><use href="#${id}-g" fill="#fff" transform="translate(${fmt(RIM_A)} ${fmt(RIM_A)})"/><use href="#${id}-g" fill="#000" transform="translate(${fmt(RIM_B)} ${fmt(RIM_B)})"/><path d="${rimExclusion(b)}" fill="#000"/></mask>`,
        );
        inner += `<use href="#${id}-g" fill="${col(rp.rim)}" mask="url(#${id}-rim)"/>`;
      }
    }
    let g = `<g${aCls}${p.hidden ? ' opacity="0"' : ""}>${inner}</g>`;
    if (p.clip && p.clip.length > 0) {
      const cf = p.clipFollows && animated.has(p.clipFollows) ? ` class="a-${pre}-${p.clipFollows}"` : "";
      defs.push(`<clipPath id="${id}-clip"><path${cf} d="${toD(p.clip.flatMap((s) => s.path))}"/></clipPath>`);
      g = `<g clip-path="url(#${id}-clip)">${g}</g>`;
    }
    body += g;
  }
  const style = o.anim ? `<style>${animCss(r, pre)}</style>` : "";
  const cls = `mi mi-${pre}${r.family === 3 ? " mi-loop" : ""}${o.className ? " " + o.className : ""}`;
  const dim = o.bare ? "" : ` width="${size}" height="${size}"`;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${GRID} ${GRID}"${dim} class="${cls}" aria-hidden="true">${style}<defs>${defs.join("")}</defs>${body}</svg>`;
}
