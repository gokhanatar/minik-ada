import { TONES, type ToneId } from "@minik/geo";

/**
 * Karakter renk dizini (ColorIx, docs/47 §3.1): palet atlası hücresi `cy * 16 + cx`.
 * Boyanabilir aralık 0..63 = A bölgesi (12 ton x 4 değer) + E bölgesi (8 ten + 8 saç)
 * (docs/13 §3.9: "palet dizini 0..63").
 */

export const PAINTABLE_MAX = 63;

export const toneIx = (tone: ToneId, value: 1 | 2 | 3 | 4): number => (value - 1) * 16 + TONES.indexOf(tone);
export const skinIx = (i: number): number => (i >> 2) * 16 + 12 + (i & 3);
export const hairIx = (i: number): number => (2 + (i >> 2)) * 16 + 12 + (i & 3);

/** geo/palette SKIN_HEX ve HAIR_HEX (atlasın E bölgesi): 8 ten, 8 saç tonu. */
export const SKIN_TONES = 8;
export const HAIR_COLORS = 8;
export const SKIN_IXS: readonly number[] = Array.from({ length: SKIN_TONES }, (_, i) => skinIx(i));
export const HAIR_IXS: readonly number[] = Array.from({ length: HAIR_COLORS }, (_, i) => hairIx(i));

export const isPaintable = (ix: number): boolean => Number.isInteger(ix) && ix >= 0 && ix <= PAINTABLE_MAX;

/** Atlas hücre merkezinin UV'si (geo/palette ile aynı düzen). */
export function ixUv(ix: number): [number, number] {
  const cx = ix & 15, cy = ix >> 4;
  return [(cx + 0.5) / 16, (cy + 0.5) / 16];
}

/** Ten dizinine göre ten tonunun sırası (0 açık .. 7 koyu); ten değilse -1. */
export function skinOrder(ix: number): number {
  return SKIN_IXS.indexOf(ix);
}

/** Sabit (kanalsız) karakter renkleri. */
export const FIXED = {
  eye: hairIx(0),
  eyeShine: toneIx("pebble", 1),
  mouth: toneIx("coral", 4),
  blushLight: toneIx("coral", 2),
  blushDark: toneIx("coral", 3),
  underwear: toneIx("pebble", 1),
  lens: toneIx("sky", 4),
  metal: toneIx("pebble", 3),
} as const;

export const DEFAULT_SKIN = skinIx(1);
export const DEFAULT_HAIR = hairIx(2);
