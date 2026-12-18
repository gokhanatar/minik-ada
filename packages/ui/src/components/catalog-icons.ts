import type { Shape } from "../icons/shapes";

/**
 * Geometric fallbacks for the Build catalog icons (docs/35 §3.9 grammar): building/Creation/Blueprint
 * categories, size silhouettes, the "new" filter. Added to the lexicon (`icons/lexicon.ts`); once the
 * sprite arrives, the same IDs are drawn from the sprite. Labels live in `locales/tr/ui/catalog.json`.
 */

interface Entry {
  id: string;
  labelKey: null;
  mirrorInRtl: boolean;
  act: "pop" | "none";
  loop: null;
  shapes: readonly Shape[];
}

const e = (id: string, shapes: Shape[]): Entry => ({ id, labelKey: null, mirrorInRtl: false, act: "pop", loop: null, shapes });

export const CATALOG_ICONS: readonly Entry[] = [
  e("icon.cat.buildings", [
    { k: "rbox", x: 10, y: 22, w: 28, h: 20, r: 4, tone: "clay", v: 1 },
    { k: "wedge", x: 24, y: 15, w: 36, h: 16, tone: "coral", cls: "p-a" },
    { k: "rbox", x: 20, y: 30, w: 8, h: 12, r: 2, tone: "clay", v: 3 },
  ]),
  e("icon.cat.creations", [
    { k: "rbox", x: 8, y: 28, w: 16, h: 14, r: 3, tone: "sky" },
    { k: "rbox", x: 24, y: 28, w: 16, h: 14, r: 3, tone: "honey" },
    { k: "rbox", x: 16, y: 13, w: 16, h: 14, r: 3, tone: "coral", cls: "p-a" },
  ]),
  e("icon.cat.plans", [
    { k: "rbox", x: 9, y: 6, w: 30, h: 36, r: 5, tone: "paper", v: 3 },
    { k: "capsule", x1: 15, y1: 17, x2: 33, y2: 17, t: 3, tone: "sky", flat: true },
    { k: "capsule", x1: 15, y1: 25, x2: 33, y2: 25, t: 3, tone: "sky", flat: true },
    { k: "capsule", x1: 15, y1: 33, x2: 26, y2: 33, t: 3, tone: "coral", flat: true, cls: "p-a" },
  ]),
  e("icon.filter.size_small", [{ k: "rbox", x: 17, y: 25, w: 14, h: 14, r: 4, tone: "clay" }]),
  e("icon.filter.size_medium", [{ k: "rbox", x: 12, y: 18, w: 24, h: 21, r: 5, tone: "clay" }]),
  e("icon.filter.size_large", [{ k: "rbox", x: 5, y: 9, w: 38, h: 30, r: 7, tone: "clay" }]),
  e("icon.filter.new", [
    { k: "burst", x: 24, y: 24, n: 8, od: 36, id: 17, tone: "honey" },
    { k: "disc", x: 24, y: 24, d: 12, tone: "coral", cls: "p-a" },
  ]),
  e("icon.filter.owned", [
    { k: "rbox", x: 8, y: 20, w: 32, h: 22, r: 5, tone: "clay" },
    { k: "rbox", x: 6, y: 12, w: 36, h: 10, r: 4, tone: "clay", v: 3 },
    { k: "disc", x: 24, y: 31, d: 8, tone: "grass", cls: "p-a" },
  ]),
];
