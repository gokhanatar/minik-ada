import type { IconSprite } from "../types";
import { ICONS, resolveIconId } from "./lexicon";
import { renderShapes, type Shape } from "./shapes";

/** ID not in the lexicon: a neutral Block (visible in diagnostics, no text). */
const UNKNOWN: Shape[] = [{ k: "rbox", x: 14, y: 14, w: 20, h: 20, r: 4, tone: "pebble", dash: true }];

export interface IconRender {
  markup: string;
  /** Whether it is a sprite drawing (animation classes come from the sprite style). */
  sprite: boolean;
  mirror: boolean;
}

/**
 * SVG markup of the icon: the procedural icon if it is in the sprite, otherwise the geometric fallback.
 * Status pictograms carry the cycle class (CSS animation; no per-frame JS).
 */
export function renderIcon(id: string, sprite: IconSprite | null | undefined, instance = 0): IconRender {
  const full = resolveIconId(id);
  const entry = ICONS.get(full);
  const fromSprite = sprite?.svg(full, instance) ?? null;
  if (fromSprite) return { markup: fromSprite, sprite: true, mirror: sprite?.mirrorInRtl(full) ?? entry?.mirrorInRtl ?? false };
  const loop = entry?.loop ? `mi-loop mi-loop-${entry.loop}` : "";
  return { markup: renderShapes(entry?.shapes ?? UNKNOWN, loop), sprite: false, mirror: entry?.mirrorInRtl ?? false };
}

export function iconSvg(id: string, sprite: IconSprite | null | undefined, instance = 0): string {
  return renderIcon(id, sprite, instance).markup;
}

export function hasIcon(id: string): boolean {
  return ICONS.has(resolveIconId(id));
}

/**
 * `IconSprite` from sprite text (used by the app and tools). IDs inside a symbol get a suffix per
 * instance: even if the same icon is drawn several times on screen, the IDs never collide.
 */
export function parseSprite(spriteText: string, mirror: ReadonlyMap<string, boolean> = new Map()): IconSprite | null {
  const symbols = new Map<string, { cls: string; viewBox: string; inner: string; ids: string[] }>();
  const re = /<symbol id="([^"]+)" viewBox="([^"]+)" class="([^"]+)">([\s\S]*?)<\/symbol>/g;
  for (let m = re.exec(spriteText); m; m = re.exec(spriteText)) {
    const inner = m[4]!;
    const ids = [...inner.matchAll(/ id="([^"]+)"/g)].map((x) => x[1]!);
    symbols.set(m[1]!, { viewBox: m[2]!, cls: m[3]!, inner, ids });
  }
  if (symbols.size === 0) return null;
  const css = /<style>([\s\S]*?)<\/style>/.exec(spriteText)?.[1] ?? "";
  const escRe = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  return {
    css,
    mirrorInRtl: (id) => (symbols.has(id) ? (mirror.get(id) ?? false) : null),
    svg(id, instance) {
      const s = symbols.get(id);
      if (!s) return null;
      let inner = s.inner;
      for (const iid of s.ids) {
        const to = `${iid}-i${instance}`;
        inner = inner.replace(new RegExp(`(id="|#)${escRe(iid)}(?=["')])`, "g"), `$1${to}`);
      }
      return `<svg class="mi-svg ${s.cls}" viewBox="${s.viewBox}" aria-hidden="true" focusable="false">${inner}</svg>`;
    },
  };
}
