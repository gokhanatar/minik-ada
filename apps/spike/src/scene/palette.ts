import { Constants, RawTexture, type Scene } from "@babylonjs/core";

/** 12 hues x 4 values palette atlas (docs/35). Each object looks up color via UV only. */
export const PALETTE_COLS = 12;
export const PALETTE_ROWS = 4;
const LIGHTNESS = [0.86, 0.76, 0.64, 0.5];
const SATURATION = 0.5;

export interface PaletteColor {
  col: number;
  row: number;
}

function hslToRgb(h: number, s: number, l: number): [number, number, number] {
  const k = (n: number) => (n + h / 30) % 12;
  const a = s * Math.min(l, 1 - l);
  const f = (n: number) => l - a * Math.max(-1, Math.min(k(n) - 3, Math.min(9 - k(n), 1)));
  return [f(0), f(8), f(4)];
}

export function createPaletteTexture(scene: Scene): RawTexture {
  const data = new Uint8Array(PALETTE_COLS * PALETTE_ROWS * 4);
  for (let row = 0; row < PALETTE_ROWS; row++) {
    for (let col = 0; col < PALETTE_COLS; col++) {
      const [r, g, b] = hslToRgb(col * 30, SATURATION, LIGHTNESS[row] ?? 0.7);
      const i = (row * PALETTE_COLS + col) * 4;
      data[i] = Math.round(r * 255);
      data[i + 1] = Math.round(g * 255);
      data[i + 2] = Math.round(b * 255);
      data[i + 3] = 255;
    }
  }
  return RawTexture.CreateRGBATexture(
    data,
    PALETTE_COLS,
    PALETTE_ROWS,
    scene,
    false,
    false,
    Constants.TEXTURE_NEAREST_SAMPLINGMODE,
  );
}

export function paletteUv(c: PaletteColor): [number, number] {
  return [(c.col + 0.5) / PALETTE_COLS, (c.row + 0.5) / PALETTE_ROWS];
}
