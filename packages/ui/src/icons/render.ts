import type { IconSprite } from "../types";
import { ICONS, resolveIconId } from "./lexicon";
import { renderShapes, type Shape } from "./shapes";

/** Sözlükte olmayan kimlik: nötr Blok (tanılamada görünür, metin yok). */
const UNKNOWN: Shape[] = [{ k: "rbox", x: 14, y: 14, w: 20, h: 20, r: 4, tone: "pebble", dash: true }];

const esc = (s: string) => s.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);

/**
 * İkonun SVG işaretlemesi: sprite'ta varsa `<use>`, yoksa geometrik yedek.
 * Durum piktogramları döngü sınıfını taşır (CSS animasyonu; kare başına JS yok).
 */
export function iconSvg(id: string, sprite: IconSprite | null | undefined): string {
  const full = resolveIconId(id);
  const entry = ICONS.get(full);
  const loop = entry?.loop ? `mi-loop mi-loop-${entry.loop}` : "";
  const sym = sprite?.symbol(full) ?? null;
  if (sprite && sym) {
    return `<svg class="mi-svg${loop ? ` ${loop}` : ""}" viewBox="0 0 48 48" aria-hidden="true" focusable="false"><use href="${esc(sprite.url)}#${esc(sym)}"/></svg>`;
  }
  return renderShapes(entry?.shapes ?? UNKNOWN, loop);
}

export function hasIcon(id: string): boolean {
  return ICONS.has(resolveIconId(id));
}
