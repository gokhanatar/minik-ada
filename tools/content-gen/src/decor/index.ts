import { DECOR as GARDEN } from "./garden";
import { DECOR as LINES } from "./lines";
import { DECOR as FURNITURE } from "./furniture";
import { DECOR as ORNAMENT } from "./ornament";
import { DECOR as EXTRA } from "./extra";
import type { DecorSpec } from "./types";

export type { DecorSpec } from "./types";

/** The union of the category files; the same ID cannot appear in two files. */
export const WAVE_DECOR: Readonly<Record<string, DecorSpec>> = (() => {
  const out: Record<string, DecorSpec> = {};
  for (const part of [GARDEN, LINES, FURNITURE, ORNAMENT, EXTRA]) {
    for (const [id, spec] of Object.entries(part)) {
      if (out[id]) throw new Error(`dekor iki kez tanımlı: ${id}`);
      out[id] = spec;
    }
  }
  return out;
})();
