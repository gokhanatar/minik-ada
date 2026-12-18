// Outputs: individual SVGs, sprite, PNG, lexicon (lexicon.json).
import { mkdirSync, rmSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { pngSvg } from "../quality/raster.ts";
import { slugOf, type Recipe } from "../recipe.ts";
import { animCss } from "../render/anim.ts";
import { frameRecipe } from "../render/frames.ts";
import { renderSvg } from "../render/svg.ts";

export const PNG_SIZES = [24, 48] as const;
/** Animation strip frames (fraction of the loop/act duration) */
export const STRIP_T = [0, 0.2, 0.4, 0.6, 0.8] as const;
const STRIP_CELL = 56;
const STRIP_ICON = 48;

/** Animation strip: 5 moments of the same icon side by side (static PNG, for the preview and the contact sheet). */
export function stripSvg(r: Recipe): string {
  const slug = slugOf(r.id);
  const items = STRIP_T.map((t, i) =>
    renderSvg(frameRecipe(r, t), { size: STRIP_ICON, prefix: `st${i}-${slug}` }).replace("<svg ", `<svg x="${i * STRIP_CELL + (STRIP_CELL - STRIP_ICON) / 2}" y="${(STRIP_CELL - STRIP_ICON) / 2}" `),
  ).join("");
  const W = STRIP_T.length * STRIP_CELL;
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${STRIP_CELL}" viewBox="0 0 ${W} ${STRIP_CELL}">${items}</svg>`;
}

/** Sprite: each icon is a <symbol>; animation styles are collected in a single <style>. */
export function spriteSvg(icons: readonly Recipe[]): string {
  const styles: string[] = [];
  const symbols: string[] = [];
  for (const r of icons) {
    const slug = slugOf(r.id);
    styles.push(animCss(r, slug));
    const inner = renderSvg(r, { prefix: slug, bare: true })
      .replace(/^<svg[^>]*>/, "")
      .replace(/<\/svg>$/, "");
    symbols.push(`<symbol id="${r.id}" viewBox="0 0 48 48" class="mi mi-${slug}">${inner}</symbol>`);
  }
  return `<svg xmlns="http://www.w3.org/2000/svg" style="display:none"><defs><style>${styles.join("")}</style></defs>${symbols.join("")}</svg>\n`;
}

export interface LexiconEntry {
  id: string;
  family: number;
  concept: string;
  core: boolean;
  tier: "easy";
  mirrorInRtl: boolean;
  coOccurs: string[];
  shapes: { part: string; k: string; params: Record<string, number> }[];
  anim: Recipe["anim"];
  childTest: { round: number; result: null; class: null };
  status: "auto_pass" | "draft";
  voiceKey: string;
  labelKey: string;
  source: string;
  deviation?: string;
}

export function lexiconOf(icons: readonly Recipe[], pass: (id: string) => boolean): LexiconEntry[] {
  return icons.map((r) => {
    const e: LexiconEntry = {
      id: r.id,
      family: r.family,
      concept: r.concept,
      core: r.core,
      tier: "easy",
      mirrorInRtl: r.id === "icon.act.undo" || r.id === "icon.act.redo",
      coOccurs: r.coOccurs,
      shapes: r.parts.flatMap((p) => p.shapes.map((s) => ({ part: p.id, k: s.kind, params: { ...s.params } }))),
      anim: r.anim,
      childTest: { round: 0, result: null, class: null },
      status: pass(r.id) ? "auto_pass" : "draft",
      voiceKey: `voice.${r.id}`,
      labelKey: `ui.${r.id}`,
      source: r.source,
    };
    if (r.deviation) e.deviation = r.deviation;
    return e;
  });
}

export function writeIconFiles(outDir: string, icons: readonly Recipe[]): void {
  rmSync(join(outDir, "svg"), { recursive: true, force: true });
  rmSync(join(outDir, "png"), { recursive: true, force: true });
  rmSync(join(outDir, "frames"), { recursive: true, force: true });
  mkdirSync(join(outDir, "frames"), { recursive: true });
  mkdirSync(join(outDir, "svg"), { recursive: true });
  for (const s of PNG_SIZES) mkdirSync(join(outDir, "png", String(s)), { recursive: true });
  for (const r of icons) {
    const slug = slugOf(r.id);
    writeFileSync(join(outDir, "svg", `${slug}.svg`), renderSvg(r, { anim: true }) + "\n");
    for (const s of PNG_SIZES) writeFileSync(join(outDir, "png", String(s), `${slug}.png`), pngSvg(renderSvg(r, { size: s }), s));
    writeFileSync(join(outDir, "frames", `${slug}.png`), pngSvg(stripSvg(r), STRIP_T.length * STRIP_CELL * 2));
  }
  writeFileSync(join(outDir, "sprite.svg"), spriteSvg(icons));
}
