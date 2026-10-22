/**
 * Araç piktogramları (24x24, çizgi tabanlı; prosedürel, yazı/emoji/ok sembolü yok, K14). Her kimlik
 * SVG iç işaretlemesidir; renk `currentColor`dan gelir. Yalnızca bu dosyadaki sabit dizeler
 * `{@html}` ile basılır (kullanıcı verisi karışmaz).
 */

const L = (d: string, extra = "") => `<path d="${d}" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" ${extra}/>`;
const F = (d: string, extra = "") => `<path d="${d}" fill="currentColor" stroke="currentColor" stroke-width="1.4" stroke-linejoin="round" ${extra}/>`;
const R = (x: number, y: number, w: number, h: number, rx: number, extra = "") => `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${rx}" fill="none" stroke="currentColor" stroke-width="2.2" ${extra}/>`;
const C = (x: number, y: number, r: number, filled = true) => `<circle cx="${x}" cy="${y}" r="${r}" fill="${filled ? "currentColor" : "none"}" stroke="currentColor" stroke-width="2"/>`;
const DASH = 'stroke-dasharray="3 3"';

export const GLYPHS: Readonly<Record<string, string>> = {
  // Araç çubuğu
  move: L("M12 3v18M3 12h18M12 3l-3 3M12 3l3 3M12 21l-3-3M12 21l3-3M3 12l3-3M3 12l3 3M21 12l-3-3M21 12l-3 3"),
  rotate: L("M20 12a8 8 0 1 1-3-6.2M20 4v5h-5"),
  "rotate-l": L("M4 12a8 8 0 1 0 3-6.2M4 4v5h5"),
  scale: L("M5 19L19 5M13 5h6v6M11 19H5v-6"),
  copy: R(4, 8, 11, 12, 2.5) + R(9, 4, 11, 12, 2.5),
  mirror: L("M12 3v18", DASH) + L("M9 7l-6 5 6 5z") + F("M15 7l6 5-6 5z"),
  group: R(3, 3, 18, 18, 4, DASH) + R(7, 7, 5, 5, 1.5) + R(12, 12, 5, 5, 1.5),
  ungroup: R(3, 3, 8, 8, 2) + R(13, 13, 8, 8, 2) + L("M14 4l6 6M20 4l-6 6"),
  multi: R(3, 3, 8, 8, 2) + F("M14 4h5a2 2 0 0 1 2 2v3a2 2 0 0 1-2 2h-5z") + R(3, 13, 8, 8, 2) + L("M14 17l3 3 4-5"),
  color: F("M12 3c4 5 6 8 6 11a6 6 0 0 1-12 0c0-3 2-6 6-11z"),
  dropper: L("M15 4l5 5-2.2 2.2-5-5zM13 7l4 4-8 8-5 1 1-5z"),
  pattern: R(4, 4, 16, 16, 3) + L("M9 4v16M15 4v16"),
  "pat-0": R(5, 5, 14, 14, 3) + L("M7 17L17 7"),
  "pat-1": R(4, 4, 16, 16, 3) + L("M9 4v16M15 4v16"),
  "pat-2": R(4, 4, 16, 16, 3) + C(9, 9, 1.8) + C(15, 9, 1.8) + C(9, 15, 1.8) + C(15, 15, 1.8),
  "pat-3": R(4, 4, 16, 16, 3) + F("M4 4h8v8H4zM12 12h8v8h-8z"),
  "pat-4": R(4, 4, 16, 16, 3) + L("M4 9c3-3 5-3 8 0s5 3 8 0M4 15c3-3 5-3 8 0s5 3 8 0"),
  tempo: L("M5 19v-4M10 19v-8M15 19V7M20 19V4"),
  amp: L("M12 4v16M8 8l4-4 4 4M8 16l4 4 4-4"),
  shape: L("M12 3l9 9-9 9-9-9z") + L("M9 12h6"),
  animate: L("M3 15c3-9 6-9 9 0s6 9 9 0") + C(12, 6, 2),
  image: L("M4 20c0-3 2-4 4-4l-1 4zM8 16L17 5l3 3-9 11") ,
  plans: R(4, 3, 16, 18, 2.5) + L("M8 8h8M8 12h8M8 16h5"),
  mine: L("M3 7h7l2 2h9v11H3z"),
  sym: L("M12 3v18", DASH) + C(6, 12, 2.5) + C(18, 12, 2.5) + L("M6 7l-3 5M18 7l3 5"),
  cut: L("M4 10l8-4 8 4-8 4z") + L("M4 10v8l8 4 8-4v-8"),
  modules: R(3, 3, 18, 18, 4) + R(8, 8, 8, 8, 2),
  // Genel
  plus: L("M12 5v14M5 12h14"),
  minus: L("M5 12h14"),
  check: L("M5 13l4 4 10-10"),
  close: L("M6 6l12 12M18 6L6 18"),
  trash: L("M5 7h14M9 7V4h6v3M7 7l1 13h8l1-13"),
  undo: L("M8 5L3 10l5 5M3 10h10a6 6 0 0 1 0 12h-3"),
  "chev-down": L("M6 9l6 6 6-6"),
  "chev-up": L("M6 15l6-6 6 6"),
  "arrow-up": L("M12 19V5M6 11l6-6 6 6"),
  "arrow-down": L("M12 5v14M6 13l6 6 6-6"),
  "arrow-left": L("M19 12H5M11 6l-6 6 6 6"),
  "arrow-right": L("M5 12h14M13 6l6 6-6 6"),
  "flip-x": L("M12 3v18") + L("M3 12h6M6 9l-3 3 3 3M21 12h-6M18 9l3 3-3 3"),
  "flip-z": L("M3 12h18") + L("M12 3v6M9 6l3-3 3 3M12 21v-6M9 18l3 3 3-3"),
  "mirror-z": L("M3 12h18", DASH) + L("M7 9l5-6 5 6z") + F("M7 15l5 6 5-6z"),
  brush: L("M4 20c0-3 2-4 4-4l-1 4zM8 16L17 5l3 3-9 11"),
  eraser: L("M5 15l9-9 6 6-8 8H8zM9 11l6 6"),
  fill: L("M5 13l7-8 7 8-6 6zM19 17c1 2 1 3 0 4"),
  stamp: L("M9 3h6v6a3 3 0 0 0 3 3v3H6v-3a3 3 0 0 0 3-3zM5 19h14v2H5z"),
  // Kademe anahtarı
  "tier-easy": F("M8 8h8v8H8z", 'stroke-linejoin="round"'),
  "tier-free": F("M4 13h7v7H4zM13 13h7v7h-7zM8.5 4h7v7h-7z"),
  "tier-master": L("M12 8a4 4 0 1 0 0 8 4 4 0 0 0 0-8zM12 2v3M12 19v3M2 12h3M19 12h3M5 5l2 2M17 17l2 2M19 5l-2 2M7 17l-2 2"),
  // Simetri (Resim Tahtası)
  "sym-0": R(5, 5, 14, 14, 3),
  "sym-1": R(5, 5, 14, 14, 3) + L("M12 3v18", DASH),
  "sym-2": R(5, 5, 14, 14, 3) + L("M3 12h18", DASH),
  "sym-3": R(5, 5, 14, 14, 3) + L("M12 3v18M3 12h18", DASH),
  // Tutamaç türleri
  length: L("M3 12h18M7 8l-4 4 4 4M17 8l4 4-4 4"),
  width: L("M12 3v18M8 7l4-4 4 4M8 17l4 4 4-4"),
  height: R(8, 10, 8, 11, 2) + L("M12 3v4M9 5l3-3 3 3"),
  round: L("M4 20V10a6 6 0 0 1 6-6h10v16z"),
  taper: L("M8 4h8l5 16H3z"),
  pitch: L("M3 18l9-12 9 12z"),
  span: L("M4 20v-6a8 8 0 0 1 16 0v6"),
  steps: L("M3 20h6v-5h6v-5h6"),
  bend: L("M4 20c0-10 6-14 16-14"),
  bulge: L("M8 4c-4 5-4 11 0 16h8c4-5 4-11 0-16z"),
  radius: C(12, 12, 8, false) + L("M12 12l6-4"),
  arc: L("M4 18a10 10 0 0 1 16 0") + C(4, 18, 1.6) + C(20, 18, 1.6),
  thick: L("M4 9h16M4 15h16"),
  count: C(6, 12, 2.4) + C(12, 12, 2.4) + C(18, 12, 2.4),
  // Ölçek eksenleri
  "axis-all": R(5, 5, 14, 14, 3),
  "axis-x": R(3, 9, 18, 6, 2),
  "axis-y": R(9, 3, 6, 18, 2),
  "axis-z": L("M7 17l10-10M7 17h8M17 7v8"),
  "axis-ox": L("M4 12h16M16 8l4 4-4 4"),
  // Damga şekilleri
  "st-0": C(12, 12, 8, false),
  "st-1": R(5, 5, 14, 14, 1),
  "st-2": L("M12 3l9 9-9 9-9-9z"),
  "st-3": L("M12 4l9 16H3z"),
  "st-4": L("M12 3l2.6 6 6.4.6-4.8 4.2 1.4 6.2L12 16.8 6.4 20l1.4-6.2L3 9.6 9.4 9z"),
  "st-5": L("M12 20C4 14 3 9 6 6.5c2-1.6 5-1 6 2 1-3 4-3.6 6-2 3 2.5 2 7.5-6 13.5z"),
  "st-6": C(12, 12, 8, false) + C(12, 12, 3.5, false),
  "st-7": L("M12 3c5 4 6 12 0 18C6 15 7 7 12 3z"),
};

export const GLYPH_IDS: readonly string[] = Object.keys(GLYPHS);

/** Açı pastası: `deg` derecelik dilim (yaw adımını yazısız gösterir). */
export function piePath(deg: number): string {
  const a = Math.max(1, Math.min(359, deg));
  const rad = (a * Math.PI) / 180;
  const x = 12 + 9 * Math.sin(rad);
  const y = 12 - 9 * Math.cos(rad);
  const large = a > 180 ? 1 : 0;
  return `M12 12 L12 3 A9 9 0 ${large} 1 ${x.toFixed(2)} ${y.toFixed(2)} Z`;
}
