import { DECOR as GARDEN } from "./garden";
import { DECOR as LINES } from "./lines";
import { DECOR as FURNITURE } from "./furniture";
import { DECOR as ORNAMENT } from "./ornament";
import type { DecorSpec } from "./types";

export type { DecorSpec } from "./types";

/** Kategori dosyalarının birleşimi; aynı kimlik iki dosyada olamaz. */
export const WAVE_DECOR: Readonly<Record<string, DecorSpec>> = (() => {
  const out: Record<string, DecorSpec> = {};
  for (const part of [GARDEN, LINES, FURNITURE, ORNAMENT]) {
    for (const [id, spec] of Object.entries(part)) {
      if (out[id]) throw new Error(`dekor iki kez tanımlı: ${id}`);
      out[id] = spec;
    }
  }
  return out;
})();
