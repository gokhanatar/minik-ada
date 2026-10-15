import { TONES, type Tone } from "../../icons/shapes";

/**
 * Amblem piktogramları (docs/14 §3.14): 48x48 görünüm kutusunda küçük prosedürel şekiller; yazı ve emoji
 * yok (K14). Renkler arayüz belirteçlerinden (`TONES`). Bilinmeyen ad yalın daire çizer.
 */

export type PictShape =
  | { k: "c"; x: number; y: number; r: number; f: string }
  | { k: "e"; x: number; y: number; rx: number; ry: number; f: string }
  | { k: "r"; x: number; y: number; w: number; h: number; rx: number; f: string }
  | { k: "p"; d: string; f?: string; s?: string; w?: number }
  | { k: "l"; x1: number; y1: number; x2: number; y2: number; s: string; w: number };

const col = (t: Tone, v: 0 | 1 | 2 | 3 = 1): string => TONES[t][v];
const c = (x: number, y: number, r: number, f: string): PictShape => ({ k: "c", x, y, r, f });
const e = (x: number, y: number, rx: number, ry: number, f: string): PictShape => ({ k: "e", x, y, rx, ry, f });
const r = (x: number, y: number, w: number, h: number, f: string, rx = 3): PictShape => ({ k: "r", x, y, w, h, rx, f });
const p = (d: string, f?: string, s?: string, w?: number): PictShape => ({ k: "p", d, ...(f ? { f } : {}), ...(s ? { s } : {}), ...(w ? { w } : {}) });
const l = (x1: number, y1: number, x2: number, y2: number, s: string, w = 3): PictShape => ({ k: "l", x1, y1, x2, y2, s, w });

const rays = (): PictShape[] => {
  const out: PictShape[] = [];
  for (let i = 0; i < 8; i++) {
    const a = (i * Math.PI) / 4;
    out.push(l(24 + Math.cos(a) * 13, 24 + Math.sin(a) * 13, 24 + Math.cos(a) * 19, 24 + Math.sin(a) * 19, col("honey", 2), 3));
  }
  return out;
};

const star = (cx: number, cy: number, ro: number, ri: number, n: number): string => {
  const pts: string[] = [];
  for (let i = 0; i < n * 2; i++) {
    const a = -Math.PI / 2 + (i * Math.PI) / n;
    const rad = i % 2 === 0 ? ro : ri;
    pts.push(`${(cx + Math.cos(a) * rad).toFixed(1)} ${(cy + Math.sin(a) * rad).toFixed(1)}`);
  }
  return `M${pts.join(" L")} Z`;
};

const petals = (): PictShape[] =>
  [0, 1, 2, 3, 4].map((i) => c(24 + Math.cos((i * 2 * Math.PI) / 5 - Math.PI / 2) * 8, 20 + Math.sin((i * 2 * Math.PI) / 5 - Math.PI / 2) * 8, 6, col("coral", 1)));

export const PICT_SHAPES: Readonly<Record<string, readonly PictShape[]>> = {
  sun: [...rays(), c(24, 24, 9, col("honey", 1))],
  tree: [r(21, 26, 6, 16, col("clay", 2), 2), c(24, 20, 13, col("grass", 1)), c(18, 24, 7, col("grass", 2)), c(31, 17, 6, col("grass", 0))],
  flower: [l(24, 26, 24, 43, col("grass", 2), 3), ...petals(), c(24, 20, 5, col("honey", 1))],
  wave: [p("M4 18 Q10 10 16 18 T28 18 T40 18 T46 18", undefined, col("lagoon", 2), 4), p("M2 30 Q8 22 14 30 T26 30 T38 30 T46 30", undefined, col("sky", 2), 4), p("M4 42 Q10 34 16 42 T28 42 T40 42", undefined, col("lagoon", 1), 4)],
  fish: [p("M32 24 L44 14 L44 34 Z", col("apricot", 2)), e(21, 24, 15, 10, col("apricot", 1)), c(14, 22, 2.5, col("ink", 2)), p("M22 16 Q26 24 22 32", undefined, col("apricot", 3), 2.5)],
  boat: [l(24, 6, 24, 30, col("clay", 3), 3), p("M26 8 L42 26 L26 26 Z", col("coral", 1)), p("M22 14 L8 26 L22 26 Z", col("paper", 1)), p("M6 30 H42 L36 42 H12 Z", col("clay", 2))],
  cloud: [c(16, 28, 9, col("sky", 0)), c(27, 22, 12, col("sky", 0)), c(36, 29, 8, col("sky", 0)), r(10, 28, 32, 10, col("sky", 0), 5), p("M10 38 H42", undefined, col("sky", 1), 2)],
  star: [p(star(24, 25, 20, 9, 5), col("honey", 1), col("honey", 2), 2)],
  moon: [p("M30 6 A19 19 0 1 0 42 32 A15 15 0 1 1 30 6 Z", col("lavender", 1))],
  house: [r(9, 22, 30, 20, col("apricot", 1), 3), p("M5 24 L24 6 L43 24 Z", col("coral", 2)), r(20, 30, 8, 12, col("clay", 2), 2), r(11, 27, 6, 6, col("sky", 0), 1)],
  tower: [r(14, 14, 20, 28, col("pebble", 1), 2), r(12, 8, 6, 8, col("pebble", 1), 1), r(21, 8, 6, 8, col("pebble", 1), 1), r(30, 8, 6, 8, col("pebble", 1), 1), r(21, 20, 6, 9, col("sky", 1), 3), r(20, 34, 8, 8, col("clay", 2), 2)],
  bridge: [r(2, 18, 44, 6, col("clay", 2), 2), p("M6 24 Q24 46 42 24", undefined, col("clay", 3), 5), l(10, 24, 10, 12, col("clay", 3), 3), l(38, 24, 38, 12, col("clay", 3), 3), p("M0 42 Q6 38 12 42 T24 42 T36 42 T48 42", undefined, col("lagoon", 1), 3)],
  bird: [e(22, 26, 14, 10, col("sky", 2)), c(34, 18, 7, col("sky", 2)), p("M40 18 L47 20 L40 22 Z", col("honey", 2)), c(36, 16, 1.8, col("ink", 2)), p("M12 24 Q6 14 16 16 Q22 22 22 28 Z", col("sky", 3)), p("M8 30 L2 34 L10 34 Z", col("sky", 3))],
  cat: [p("M10 18 L12 4 L22 12 Z", col("apricot", 2)), p("M38 18 L36 4 L26 12 Z", col("apricot", 2)), c(24, 26, 15, col("apricot", 1)), c(18, 24, 2.2, col("ink", 2)), c(30, 24, 2.2, col("ink", 2)), p("M22 30 L26 30 L24 33 Z", col("coral", 2)), l(24, 33, 24, 36, col("ink", 2), 1.5), l(9, 30, 18, 31, col("ink", 2), 1.5), l(39, 30, 30, 31, col("ink", 2), 1.5)],
  butterfly: [e(14, 17, 10, 11, col("lilac", 1)), e(34, 17, 10, 11, col("lilac", 1)), e(16, 32, 8, 9, col("coral", 1)), e(32, 32, 8, 9, col("coral", 1)), r(22, 10, 4, 30, col("ink", 2), 2), l(23, 10, 17, 3, col("ink", 2), 1.5), l(25, 10, 31, 3, col("ink", 2), 1.5)],
  apple: [p("M24 14 Q10 8 8 24 Q8 42 24 40 Q40 42 40 24 Q38 8 24 14 Z", col("coral", 2)), l(24, 14, 26, 5, col("clay", 3), 3), p("M26 9 Q34 4 38 10 Q30 14 26 9 Z", col("grass", 1))],
  cake: [r(8, 28, 32, 14, col("apricot", 1), 3), r(12, 20, 24, 10, col("lilac", 0), 3), p("M12 24 Q16 29 20 24 Q24 29 28 24 Q32 29 36 24", undefined, col("coral", 1), 2.5), r(22, 10, 4, 10, col("sky", 1), 1), p("M24 3 Q28 8 24 10 Q20 8 24 3 Z", col("honey", 1))],
  carrot: [p("M24 44 L14 16 Q24 8 34 16 Z", col("apricot", 2)), l(18, 22, 24, 24, col("apricot", 3), 2), l(22, 30, 28, 31, col("apricot", 3), 2), l(24, 12, 16, 3, col("grass", 2), 3), l(24, 12, 24, 2, col("grass", 2), 3), l(24, 12, 32, 3, col("grass", 2), 3)],
  ball: [c(24, 24, 18, col("sky", 1)), p("M6 24 Q24 34 42 24", undefined, col("paper", 1), 3), p("M13 9 Q24 22 35 9", undefined, col("paper", 1), 3)],
  kite: [p("M24 4 L40 20 L24 40 L8 20 Z", col("coral", 1)), p("M24 4 L24 40 M8 20 H40", undefined, col("coral", 3), 2), p("M24 40 Q30 44 26 47 Q32 46 34 44", undefined, col("sky", 2), 2.5)],
  drum: [e(24, 18, 17, 7, col("honey", 1)), p("M7 18 V34 Q24 44 41 34 V18 Q24 28 7 18 Z", col("coral", 1)), l(10, 8, 22, 17, col("clay", 2), 3), l(38, 8, 26, 17, col("clay", 2), 3)],
  heart: [p("M24 42 Q4 28 6 16 Q8 6 18 8 Q22 9 24 14 Q26 9 30 8 Q40 6 42 16 Q44 28 24 42 Z", col("coral", 1))],
  smile: [c(24, 24, 19, col("honey", 1)), c(17, 20, 2.6, col("ink", 2)), c(31, 20, 2.6, col("ink", 2)), p("M15 28 Q24 38 33 28", undefined, col("ink", 2), 3)],
  spark: [p(star(24, 24, 20, 5, 4), col("honey", 1)), c(38, 10, 3, col("lilac", 1)), c(9, 38, 2.5, col("sky", 1))],
};

export const pictShapes = (kind: string): readonly PictShape[] => PICT_SHAPES[kind] ?? [c(24, 24, 14, col("pebble", 1))];
