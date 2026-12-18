import { TONES, type ToneId } from "@minik/geo";

/**
 * Character color index (ColorIx, docs/47 §3.1): palette atlas cell `cy * 16 + cx`.
 * Paintable range 0..63 = zone A (12 hues x 4 values) + zone E (8 skin + 8 hair)
 * (docs/13 §3.9: "palette index 0..63").
 */

export const PAINTABLE_MAX = 63;

export const toneIx = (tone: ToneId, value: 1 | 2 | 3 | 4): number => (value - 1) * 16 + TONES.indexOf(tone);
export const skinIx = (i: number): number => (i >> 2) * 16 + 12 + (i & 3);
export const hairIx = (i: number): number => (2 + (i >> 2)) * 16 + 12 + (i & 3);

/** geo/palette SKIN_HEX and HAIR_HEX (zone E of the atlas): 8 skin and 8 hair tones. */
export const SKIN_TONES = 8;
export const HAIR_COLORS = 8;
export const SKIN_IXS: readonly number[] = Array.from({ length: SKIN_TONES }, (_, i) => skinIx(i));
export const HAIR_IXS: readonly number[] = Array.from({ length: HAIR_COLORS }, (_, i) => hairIx(i));

export const isPaintable = (ix: number): boolean => Number.isInteger(ix) && ix >= 0 && ix <= PAINTABLE_MAX;

/** UV of an atlas cell center (same layout as geo/palette). */
export function ixUv(ix: number): [number, number] {
  const cx = ix & 15, cy = ix >> 4;
  return [(cx + 0.5) / 16, (cy + 0.5) / 16];
}

/** Rank of a skin tone by skin index (0 light .. 7 dark); -1 if not skin. */
export function skinOrder(ix: number): number {
  return SKIN_IXS.indexOf(ix);
}

/** Fixed (channel-less) character colors. */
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
