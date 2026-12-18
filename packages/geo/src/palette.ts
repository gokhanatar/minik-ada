/**
 * Palette atlas (docs/35 §3.2): 256x256 texture, 16x16 cells, 16 px per cell.
 * Recipes do not write colors; they write a hue ID + value (1..4), and the kit converts it to UV.
 */
export const ATLAS_PX = 256;
export const ATLAS_CELLS = 16;
export const CELL_PX = ATLAS_PX / ATLAS_CELLS;

export const TONES = [
  "coral",
  "apricot",
  "honey",
  "sprout",
  "grass",
  "mint",
  "lagoon",
  "sky",
  "lavender",
  "lilac",
  "clay",
  "pebble",
] as const;
export type ToneId = (typeof TONES)[number];
export type ToneValue = 1 | 2 | 3 | 4;

/** D1 light, D2 main, D3 shadow, D4 deep. */
export const TONE_HEX: Readonly<Record<ToneId, readonly [string, string, string, string]>> = {
  coral: ["#FFD9D0", "#FF9E8A", "#E2705F", "#A84A42"],
  apricot: ["#FFE3C7", "#FFBE85", "#E8975A", "#A66A40"],
  honey: ["#FFF1C2", "#FFD978", "#E0B354", "#9A7A3A"],
  sprout: ["#EAF4C4", "#C7E07E", "#9BBF4F", "#688536"],
  grass: ["#D3F0CC", "#95D68F", "#5FB066", "#3B7A47"],
  mint: ["#CFF3E4", "#8CDDBF", "#55B797", "#337E69"],
  lagoon: ["#CDEFF2", "#84D5DE", "#4BAEBB", "#347985"],
  sky: ["#D3E6FB", "#93C2F2", "#5B95D6", "#3B659C"],
  lavender: ["#E1DCFA", "#B3A8EE", "#8678CF", "#574C96"],
  lilac: ["#F6D9EF", "#E6A3D6", "#C071AF", "#84477A"],
  clay: ["#F3E2D3", "#D9B79A", "#B0886A", "#755641"],
  pebble: ["#F1EDE6", "#CFC8BD", "#9A938A", "#5E5952"],
};

export const SKIN_HEX = ["#FCE3D1", "#F6CFB4", "#EAB894", "#D9A078", "#C0835C", "#9F6845", "#7C4F34", "#5A3826"] as const;
export const HAIR_HEX = ["#2F2A2A", "#5B4034", "#8A5A3C", "#B9804C", "#E2B872", "#F3E1B5", "#C8553D", "#B9B4AE"] as const;
export const UI_HEX = ["#FBF5EA", "#FFFDF8", "#E9DFCF", "#4A3F3A", "#8C7F77", "#E2705F", "#FFD9D0"] as const;
export const SIGNAL_HEX = ["#4FB86A", "#F2B632", "#D9483F", "#8E63D9"] as const;
export const EMITS = ["warm", "cool", "pink", "green"] as const;
export type EmitId = (typeof EMITS)[number];
export const EMIT_HEX: Readonly<Record<EmitId, string>> = { warm: "#FFE9A8", cool: "#CFEBFF", pink: "#FFCCE3", green: "#CFF7C9" };

export const INTERACTIVE_SAT_BOOST = 0.08;
export const MAX_SAT_INTERACTIVE = 0.73;

/** Atlas band: A flat, B interactive (saturated), D theme override. */
export type Band = "A" | "B" | "D";
const BAND_ROW: Readonly<Record<Band, number>> = { A: 0, B: 4, D: 12 };

/** Atlas cell. Written to the mesh only as UV. */
export interface PaletteColor {
  readonly cx: number;
  readonly cy: number;
}

export function toneColor(tone: ToneId, value: ToneValue, band: Band = "A"): PaletteColor {
  const cx = TONES.indexOf(tone);
  if (cx < 0) throw new Error(`palet: bilinmeyen ton ${String(tone)}`);
  if (value < 1 || value > 4 || !Number.isInteger(value)) throw new Error(`palet: değer 1..4 olmalı (${value})`);
  return { cx, cy: BAND_ROW[band] + value - 1 };
}

export function emitColor(id: EmitId): PaletteColor {
  const i = EMITS.indexOf(id);
  if (i < 0) throw new Error(`palet: bilinmeyen ışıklı renk ${String(id)}`);
  return { cx: 12 + i, cy: 7 };
}

export function paletteUv(c: PaletteColor): readonly [number, number] {
  return [(c.cx + 0.5) / ATLAS_CELLS, (c.cy + 0.5) / ATLAS_CELLS];
}

/** UV value of unpainted vertices; the validator counts it as off-palette. */
export const UNPAINTED_UV = -1;

export type CellRegion = "A" | "B" | "C" | "D" | "E" | "F" | "G" | "H" | "I";

export function cellRegion(cx: number, cy: number): CellRegion | null {
  if (cx < 0 || cy < 0 || cx >= ATLAS_CELLS || cy >= ATLAS_CELLS) return null;
  if (cx < 12) return cy < 4 ? "A" : cy < 8 ? "B" : cy < 12 ? "C" : "D";
  if (cy < 4) return "E";
  if (cy < 6) return "F";
  if (cy === 6) return "G";
  if (cy === 7) return "H";
  return "I";
}

/** Converts a UV to a cell; null if it is not at the cell center (bleed margin violation). */
export function uvToCell(u: number, v: number, tol = 1e-4): { cx: number; cy: number } | null {
  const x = u * ATLAS_CELLS - 0.5;
  const y = v * ATLAS_CELLS - 0.5;
  const cx = Math.round(x);
  const cy = Math.round(y);
  if (Math.abs(x - cx) > tol * ATLAS_CELLS || Math.abs(y - cy) > tol * ATLAS_CELLS) return null;
  if (cellRegion(cx, cy) === null) return null;
  return { cx, cy };
}

function hexToRgb(hex: string): [number, number, number] {
  const n = parseInt(hex.slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

function rgbToHsv(r: number, g: number, b: number): [number, number, number] {
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  const d = max - min;
  let h = 0;
  if (d > 0) {
    if (max === r) h = ((g - b) / d) % 6;
    else if (max === g) h = (b - r) / d + 2;
    else h = (r - g) / d + 4;
    h *= 60;
    if (h < 0) h += 360;
  }
  return [h, max === 0 ? 0 : d / max, max];
}

function hsvToRgb(h: number, s: number, v: number): [number, number, number] {
  const c = v * s;
  const x = c * (1 - Math.abs(((h / 60) % 2) - 1));
  const m = v - c;
  const [r, g, b] =
    h < 60 ? [c, x, 0] : h < 120 ? [x, c, 0] : h < 180 ? [0, c, x] : h < 240 ? [0, x, c] : h < 300 ? [x, 0, c] : [c, 0, x];
  return [r + m, g + m, b + m];
}

/** Interactive band color: saturation +0.08 (capped at 0.73), same lightness. */
export function interactiveRgb(hex: string): [number, number, number] {
  const [r, g, b] = hexToRgb(hex);
  const [h, s, v] = rgbToHsv(r / 255, g / 255, b / 255);
  const [r2, g2, b2] = hsvToRgb(h, Math.min(MAX_SAT_INTERACTIVE, s + INTERACTIVE_SAT_BOOST), v);
  return [Math.round(r2 * 255), Math.round(g2 * 255), Math.round(b2 * 255)];
}

/** Representative color of the cell (for previews and average color). */
export function cellRgb(cx: number, cy: number): [number, number, number] {
  const region = cellRegion(cx, cy);
  const tone = TONES[cx];
  switch (region) {
    case "A":
    case "D":
      return tone ? hexToRgb(TONE_HEX[tone][cy % 4]!) : [0, 0, 0];
    case "B":
      return tone ? interactiveRgb(TONE_HEX[tone][cy % 4]!) : [0, 0, 0];
    case "C":
      return tone ? hexToRgb(TONE_HEX[tone][cy % 4]!) : [0, 0, 0];
    case "E": {
      const i = (cx - 12) + (cy % 2) * 4;
      return hexToRgb((cy < 2 ? SKIN_HEX[i] : HAIR_HEX[i]) ?? "#808080");
    }
    case "F": {
      const i = (cx - 12) + (cy - 4) * 4;
      return hexToRgb(UI_HEX[i] ?? "#FBF5EA");
    }
    case "G":
      return hexToRgb(SIGNAL_HEX[cx - 12] ?? "#808080");
    case "H":
      return hexToRgb(EMIT_HEX[EMITS[cx - 12] ?? "warm"]);
    default:
      return [128, 128, 128];
  }
}

/**
 * Atlas pixels (RGBA, row 0 = top; UV v grows downward, glTF layout).
 * Zone C is a continuous vertical D1 -> D4 ramp for each hue.
 */
export function buildPaletteAtlas(): Uint8Array {
  const out = new Uint8Array(ATLAS_PX * ATLAS_PX * 4);
  const put = (x: number, y: number, rgb: readonly [number, number, number]) => {
    const i = (y * ATLAS_PX + x) * 4;
    out[i] = rgb[0];
    out[i + 1] = rgb[1];
    out[i + 2] = rgb[2];
    out[i + 3] = 255;
  };
  for (let cy = 0; cy < ATLAS_CELLS; cy++) {
    for (let cx = 0; cx < ATLAS_CELLS; cx++) {
      const region = cellRegion(cx, cy);
      for (let py = 0; py < CELL_PX; py++) {
        for (let px = 0; px < CELL_PX; px++) {
          const x = cx * CELL_PX + px;
          const y = cy * CELL_PX + py;
          if (region === "C") {
            const tone = TONES[cx]!;
            const t = ((cy - 8) * CELL_PX + py + 0.5) / (4 * CELL_PX);
            const f = t * 3;
            const i0 = Math.min(2, Math.floor(f));
            const a = hexToRgb(TONE_HEX[tone][i0]!);
            const b = hexToRgb(TONE_HEX[tone][i0 + 1]!);
            const k = f - i0;
            put(x, y, [
              Math.round(a[0] + (b[0] - a[0]) * k),
              Math.round(a[1] + (b[1] - a[1]) * k),
              Math.round(a[2] + (b[2] - a[2]) * k),
            ]);
          } else {
            put(x, y, cellRgb(cx, cy));
          }
        }
      }
    }
  }
  return out;
}

/** Only the lit (H) row is filled, the rest black: the emissive texture. */
export function buildEmissiveAtlas(): Uint8Array {
  const out = new Uint8Array(ATLAS_PX * ATLAS_PX * 4);
  for (let y = 0; y < ATLAS_PX; y++) {
    for (let x = 0; x < ATLAS_PX; x++) {
      const i = (y * ATLAS_PX + x) * 4;
      out[i + 3] = 255;
      const cx = Math.floor(x / CELL_PX);
      const cy = Math.floor(y / CELL_PX);
      if (cellRegion(cx, cy) === "H") {
        const rgb = cellRgb(cx, cy);
        out[i] = rgb[0];
        out[i + 1] = rgb[1];
        out[i + 2] = rgb[2];
      }
    }
  }
  return out;
}
