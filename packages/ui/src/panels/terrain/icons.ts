import type { Shape, Tone } from "../../icons/shapes";

/**
 * Icon fallbacks for island and world tools (docs/35 §3.9 grammar, docs/17, docs/09, docs/08 §3.12):
 * terrain brushes, overview, parcel/exploration, Sky Dial phases and weather. Added to the lexicon
 * (`lexicon.ts`); when the sprite arrives, the same IDs are drawn from the sprite. Labels are in the section files
 * (`locales/tr/ui/{terrain,parcels,sky}.json`), so the entry label is empty.
 */

interface Entry {
  id: string;
  labelKey: null;
  mirrorInRtl: boolean;
  act: "pop" | "nod" | "shake" | "spin" | "drop" | "lift" | "slideL" | "slideR" | "wave" | "scatter" | "bob" | "slideOut" | "none";
  loop: null;
  shapes: readonly Shape[];
}

const e = (id: string, act: Entry["act"], shapes: Shape[]): Entry => ({ id, labelKey: null, mirrorInRtl: false, act, loop: null, shapes });

const land = (y = 30, tone: Tone = "grass"): Shape[] => [
  { k: "dome", x: 24, y: y + 1, d: 38, cut: 0.4, flip: true, tone: "clay" },
  { k: "rbox", x: 5, y, w: 38, h: 8, r: 4, tone },
];
const arrow = (x1: number, y1: number, x2: number, y2: number): Shape => ({ k: "arrow", x1, y1, x2, y2, head: 9, tone: "accent", flat: true });
const sun = (x: number, y: number, d: number, tone: Tone = "honey"): Shape[] => [
  { k: "burst", x, y, n: 8, od: d, id: d * 0.62, tone, flat: true },
  { k: "disc", x, y, d: d * 0.62, tone },
];
const cloud = (x: number, y: number, s = 1, tone: Tone = "pebble", extra: Partial<Shape> = {}): Shape[] => [
  { k: "disc", x: x - 7 * s, y: y + 2 * s, d: 13 * s, tone, v: 1, ...extra } as Shape,
  { k: "disc", x: x + 2 * s, y: y - 2 * s, d: 16 * s, tone, v: 1, ...extra } as Shape,
  { k: "rbox", x: x - 13 * s, y: y + 2 * s, w: 25 * s, h: 7 * s, r: 3.5 * s, tone, v: 1, ...extra } as Shape,
];

export const WORLD_TOOL_ICONS: readonly Entry[] = [
  // Terrain tools (docs/17 §3.6)
  e("icon.terrain.tool", "nod", [...land(30), { k: "capsule", x1: 30, y1: 6, x2: 22, y2: 26, t: 4, tone: "clay", v: 3, cls: "p-a" }, { k: "drop", x: 20, y: 25, w: 10, h: 13, rot: 200, tone: "coral", cls: "p-a" }]),
  e("icon.terrain.paint", "drop", [...land(32, "sprout"), { k: "capsule", x1: 34, y1: 6, x2: 26, y2: 22, t: 5, tone: "clay", v: 3, cls: "p-a" }, { k: "drop", x: 24, y: 22, w: 12, h: 16, rot: 200, tone: "grass", cls: "p-a" }]),
  e("icon.terrain.path", "slideR", [...land(26), { k: "wave", x: 8, y: 30, len: 32, amp: 2, periods: 1.5, t: 5, tone: "clay", v: 3, flat: true, cls: "p-a" }]),
  e("icon.terrain.erase", "shake", [...land(30), { k: "rbox", x: 15, y: 10, w: 18, h: 14, r: 4, rot: -20, tone: "coral", v: 1, cls: "p-a" }, { k: "rbox", x: 15, y: 17, w: 18, h: 7, r: 3, rot: -20, tone: "pebble", cls: "p-a" }]),
  e("icon.terrain.flatten", "drop", [{ k: "rbox", x: 6, y: 30, w: 36, h: 10, r: 3, tone: "clay" }, { k: "rbox", x: 6, y: 24, w: 36, h: 6, r: 3, tone: "grass" }, arrow(24, 4, 24, 20)]),
  e("icon.terrain.water", "wave", [{ k: "drop", x: 24, y: 6, w: 16, h: 22, tone: "lagoon", cls: "p-a" }, { k: "wave", x: 6, y: 36, len: 36, amp: 3, periods: 2.5, t: 4, tone: "lagoon", v: 3, flat: true }]),
  e("icon.terrain.land", "lift", [...land(30, "sprout"), arrow(24, 26, 24, 6)]),
  e("icon.terrain.size_1", "pop", [{ k: "rbox", x: 19, y: 19, w: 10, h: 10, r: 2, tone: "clay" }]),
  e("icon.terrain.size_3", "pop", [{ k: "rbox", x: 13, y: 13, w: 22, h: 22, r: 5, tone: "clay" }]),
  e("icon.terrain.size_5", "pop", [{ k: "rbox", x: 6, y: 6, w: 36, h: 36, r: 9, tone: "clay" }]),

  // Expansion (docs/09)
  e("icon.world.overview", "bob", [
    { k: "rbox", x: 6, y: 9, w: 36, h: 30, r: 6, tone: "lagoon", v: 1 },
    { k: "rbox", x: 13, y: 15, w: 13, h: 10, r: 3, tone: "grass" },
    { k: "rbox", x: 26, y: 20, w: 10, h: 12, r: 3, tone: "grass", cls: "p-a" },
    { k: "rbox", x: 12, y: 25, w: 12, h: 8, r: 3, tone: "pebble", v: 1, dash: true },
  ]),
  e("icon.parcel.fog", "bob", [...land(32), ...cloud(24, 18, 1.1, "pebble", { cls: "p-a" })]),
  e("icon.parcel.discovery", "pop", [...land(32, "sprout"), { k: "dome", x: 24, y: 32, d: 16, cut: 0.5, tone: "clay", v: 3 }, { k: "burst", x: 24, y: 14, n: 4, od: 14, id: 4, tone: "honey", cls: "p-a" }]),
  e("icon.st.locked", "shake", [
    { k: "arc", x: 24, y: 20, r: 8, a0: 180, a1: 360, t: 4, tone: "pebble", v: 3, flat: true },
    { k: "capsule", x1: 16, y1: 20, x2: 16, y2: 24, t: 4, tone: "pebble", v: 3, flat: true },
    { k: "capsule", x1: 32, y1: 20, x2: 32, y2: 24, t: 4, tone: "pebble", v: 3, flat: true },
    { k: "rbox", x: 12, y: 23, w: 24, h: 18, r: 4, tone: "honey", cls: "p-a" },
    { k: "disc", x: 24, y: 31, d: 5, tone: "honey", v: 4, flat: true },
  ]),

  // Sky Dial (docs/08 §3.12)
  e("icon.sky.dial", "spin", [
    { k: "ring", x: 24, y: 24, d: 38, t: 4, tone: "lavender", flat: true },
    ...sun(17, 19, 14),
    { k: "disc", x: 31, y: 30, d: 13, tone: "lavender", v: 3 },
    { k: "disc", x: 34, y: 27, d: 10, tone: "lavender", v: 1, flat: true },
  ]),
  e("icon.sky.auto", "spin", [
    { k: "arc", x: 24, y: 24, r: 15, a0: 20, a1: 320, t: 4, tone: "accent", flat: true },
    { k: "wedge", x: 37, y: 15, w: 10, h: 9, rot: 160, tone: "accent", flat: true },
    ...sun(24, 24, 15),
  ]),
  e("icon.sky.sunrise", "lift", [{ k: "dome", x: 24, y: 32, d: 22, cut: 0.5, tone: "apricot" }, { k: "rbox", x: 4, y: 31, w: 40, h: 5, r: 2.5, tone: "lagoon" }, arrow(24, 20, 24, 4)]),
  e("icon.sky.day", "spin", sun(24, 24, 34)),
  e("icon.sky.sunset", "drop", [{ k: "dome", x: 24, y: 32, d: 22, cut: 0.5, tone: "coral" }, { k: "rbox", x: 4, y: 31, w: 40, h: 5, r: 2.5, tone: "lavender" }, arrow(24, 4, 24, 20)]),
  e("icon.sky.night", "bob", [
    { k: "disc", x: 22, y: 24, d: 28, tone: "lavender" },
    { k: "disc", x: 31, y: 18, d: 22, tone: "paper", flat: true },
    { k: "burst", x: 38, y: 34, n: 4, od: 8, id: 2.5, tone: "honey" },
  ]),
  e("icon.weather.clear", "spin", sun(24, 24, 30)),
  e("icon.weather.rain", "drop", [
    ...cloud(24, 16, 1.2, "sky"),
    { k: "capsule", x1: 15, y1: 31, x2: 13, y2: 38, t: 3, tone: "lagoon", cls: "p-a" },
    { k: "capsule", x1: 25, y1: 31, x2: 23, y2: 40, t: 3, tone: "lagoon", cls: "p-a" },
    { k: "capsule", x1: 35, y1: 31, x2: 33, y2: 38, t: 3, tone: "lagoon", cls: "p-a" },
  ]),
  e("icon.weather.snow", "drop", [
    ...cloud(24, 16, 1.2, "sky"),
    { k: "burst", x: 15, y: 35, n: 6, od: 8, id: 2, tone: "lavender", v: 1, cls: "p-a" },
    { k: "burst", x: 25, y: 39, n: 6, od: 8, id: 2, tone: "lavender", v: 1, cls: "p-a" },
    { k: "burst", x: 35, y: 35, n: 6, od: 8, id: 2, tone: "lavender", v: 1, cls: "p-a" },
  ]),
  e("icon.weather.fog", "slideR", [
    { k: "capsule", x1: 8, y1: 16, x2: 34, y2: 16, t: 5, tone: "pebble", cls: "p-a" },
    { k: "capsule", x1: 14, y1: 25, x2: 40, y2: 25, t: 5, tone: "pebble", v: 1 },
    { k: "capsule", x1: 8, y1: 34, x2: 32, y2: 34, t: 5, tone: "pebble", cls: "p-a" },
  ]),
];
