/**
 * "Nereden bulunur" sözleşmesi (kaynak/Sikke/İlham yardımı). UI içerik kimliği bilmez: yolları oyun
 * özelliği (`apps/game/src/features/economy-help`) içerikten türetip `registerEconomyHelp` ile verir.
 * Anlatım resimlidir (yol türü piktogramı + küçük resim + ok); yazı yardımcıdır.
 */

export type WayKind = "gather" | "craft" | "npc" | "market" | "quest" | "daily" | "collection" | "explore" | "event" | "activity" | "social";

export interface HelpWay {
  kind: WayKind;
  /** Küçük resmi olan tanım kimliği (bina, dekor, kaynak); yoksa yalnızca piktogram. */
  ref?: string;
  /** Zanaat girdileri: malzeme kimlikleri (katalogdaki ikonla çizilir). */
  inputs?: readonly string[];
  /** Ada üstünde hazır mı (bina kurulu / nokta var); false ise soluk çizilir. */
  here?: boolean;
}

export interface EconomyHelpSource {
  /** Kaynağın (ya da para biriminin) kazanılma yolları; sıralı, en çok birkaç tane. */
  ways(id: string): readonly HelpWay[];
}

let source: EconomyHelpSource | null = null;

/** Oyun özelliği kurulumda verir (panel kaydı gibi; bootstrap'e dokunmadan). */
export function registerEconomyHelp(s: EconomyHelpSource | null): void {
  source = s;
}

export function economyWays(id: string): readonly HelpWay[] {
  return source?.ways(id) ?? [];
}

export const MAX_WAYS = 8;

/** Yinelenenleri atar, en çok `MAX_WAYS` yol tutar. */
export function trimWays(ways: readonly HelpWay[]): HelpWay[] {
  const seen = new Set<string>();
  const out: HelpWay[] = [];
  for (const w of ways) {
    const key = `${w.kind}|${w.ref ?? ""}|${(w.inputs ?? []).join(",")}`;
    if (seen.has(key)) continue;
    seen.add(key);
    out.push(w);
    if (out.length >= MAX_WAYS) break;
  }
  return out;
}

export interface Box {
  x: number;
  y: number;
  w: number;
  h: number;
}

/**
 * Balonun yeri: çapanın altına (sığmazsa üstüne) ortalanır, görünür alana kıstırılır.
 * Dönen `below` okun yönünü belirler.
 */
export function bubblePlace(anchor: Box, size: { w: number; h: number }, view: { w: number; h: number }, gap = 8, edge = 8): { left: number; top: number; below: boolean; arrow: number } {
  const cx = anchor.x + anchor.w / 2;
  let left = cx - size.w / 2;
  left = Math.max(edge, Math.min(view.w - size.w - edge, left));
  const spaceBelow = view.h - (anchor.y + anchor.h) - gap - edge;
  const below = spaceBelow >= size.h || spaceBelow >= anchor.y - gap - edge;
  let top = below ? anchor.y + anchor.h + gap : anchor.y - gap - size.h;
  top = Math.max(edge, Math.min(view.h - size.h - edge, top));
  const arrow = Math.max(14, Math.min(size.w - 14, cx - left));
  return { left, top, below, arrow };
}
