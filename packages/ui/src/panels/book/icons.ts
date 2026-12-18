import type { Shape, Tone } from "../../icons/shapes";

/**
 * Geometric fallbacks for the Notebook, quest bubble and celebration icons (docs/35 §3.9 grammar,
 * docs/26, docs/27). Added to the lexicon (`lexicon.ts`); once the sprite arrives, the same IDs are
 * drawn from the sprite. Labels live in the section files (`locales/tr/ui/{book,world}.json`): the entry label is empty.
 */

export interface IconDef {
  id: string;
  labelKey: null;
  mirrorInRtl: boolean;
  act: "pop" | "nod" | "shake" | "spin" | "drop" | "lift" | "slideL" | "slideR" | "wave" | "scatter" | "bob" | "slideOut" | "none";
  loop: null;
  shapes: readonly Shape[];
}

export const icon = (id: string, act: IconDef["act"], shapes: Shape[], mirror = false): IconDef => ({ id, labelKey: null, mirrorInRtl: mirror, act, loop: null, shapes });

export const blk = (x: number, y: number, s: number, tone: Tone = "clay", extra: Partial<Shape> = {}): Shape => ({ k: "rbox", x: x - s / 2, y: y - s / 2, w: s, h: s, r: s <= 12 ? 2 : 4, tone, ...extra }) as Shape;
export const sparkle = (x: number, y: number, od = 10, tone: Tone = "honey"): Shape => ({ k: "burst", x, y, n: 4, od, id: od * 0.3, tone });
export const land = (y = 31, tone: Tone = "grass"): Shape[] => [
  { k: "dome", x: 24, y: y + 1, d: 38, cut: 0.4, flip: true, tone: "clay" },
  { k: "rbox", x: 5, y, w: 38, h: 8, r: 4, tone },
];

export const BOOK_ICONS: readonly IconDef[] = [
  // Action pictures (quest goal type)
  icon("icon.obj.place", "drop", [...land(32), blk(24, 20, 14, "coral", { cls: "p-a" })]),
  icon("icon.obj.craft", "nod", [
    { k: "rbox", x: 6, y: 28, w: 36, h: 12, r: 4, tone: "clay", v: 3 },
    { k: "capsule", x1: 30, y1: 8, x2: 18, y2: 26, t: 5, tone: "clay", v: 2, cls: "p-a" },
    { k: "rbox", x: 24, y: 6, w: 14, h: 8, r: 3, rot: 40, tone: "pebble", cls: "p-a" },
  ]),
  icon("icon.obj.gather", "lift", [
    { k: "capsule", x1: 24, y1: 40, x2: 24, y2: 20, t: 4, tone: "grass", v: 3 },
    { k: "leaf", x: 14, y: 12, w: 16, h: 9, rot: -25, tone: "grass", cls: "p-a" },
    { k: "leaf", x: 28, y: 8, w: 16, h: 9, rot: 25, tone: "sprout", cls: "p-a" },
  ]),
  icon("icon.obj.build", "drop", [
    { k: "rbox", x: 10, y: 22, w: 28, h: 20, r: 4, tone: "clay", v: 1 },
    { k: "wedge", x: 24, y: 8, w: 36, h: 16, tone: "coral" },
    { k: "rbox", x: 20, y: 30, w: 8, h: 12, r: 2, tone: "clay", v: 3 },
  ]),
  icon("icon.obj.upgrade", "lift", [
    { k: "rbox", x: 12, y: 24, w: 24, h: 18, r: 4, tone: "clay", v: 1 },
    { k: "wedge", x: 24, y: 14, w: 30, h: 12, tone: "coral" },
    { k: "arrow", x1: 24, y1: 22, x2: 24, y2: 3, head: 9, tone: "accent", flat: true, cls: "p-a" },
  ]),
  icon("icon.obj.parcel", "pop", [
    { k: "rbox", x: 6, y: 6, w: 36, h: 36, r: 6, tone: "grass", v: 1 },
    { k: "rbox", x: 6, y: 6, w: 18, h: 18, r: 4, tone: "grass" },
    { k: "rbox", x: 24, y: 24, w: 18, h: 18, r: 4, tone: "sprout", dash: true },
  ]),
  icon("icon.obj.create", "wave", [
    { k: "capsule", x1: 34, y1: 6, x2: 16, y2: 30, t: 6, tone: "clay", v: 3, cls: "p-a" },
    { k: "drop", x: 14, y: 28, w: 14, h: 18, rot: 200, tone: "coral", cls: "p-a" },
    { k: "rbox", x: 28, y: 28, w: 14, h: 14, r: 3, tone: "sky", v: 1 },
  ]),
  icon("icon.obj.photo", "pop", [
    { k: "rbox", x: 4, y: 14, w: 40, h: 26, r: 6, tone: "pebble", v: 1 },
    { k: "rbox", x: 15, y: 8, w: 16, h: 8, r: 3, tone: "pebble", v: 3 },
    { k: "disc", x: 24, y: 27, d: 18, tone: "lagoon" },
    { k: "disc", x: 24, y: 27, d: 8, tone: "paper" },
  ]),
  icon("icon.obj.outfit", "wave", [
    { k: "disc", x: 24, y: 10, d: 12, tone: "clay", v: 1 },
    { k: "dome", x: 24, y: 40, d: 26, cut: 0.5, tone: "coral" },
    { k: "capsule", x1: 38, y1: 30, x2: 42, y2: 22, t: 4, tone: "coral", cls: "p-a" },
  ]),
  icon("icon.obj.activity", "bob", [
    { k: "disc", x: 20, y: 12, d: 12, tone: "clay", v: 1, cls: "p-a" },
    { k: "dome", x: 20, y: 40, d: 24, cut: 0.5, tone: "sky", cls: "p-a" },
    sparkle(38, 14, 12),
  ]),
  icon("icon.obj.discover", "nod", [
    { k: "ring", x: 20, y: 20, d: 26, t: 5, tone: "clay", v: 3 },
    { k: "disc", x: 20, y: 20, d: 18, tone: "lagoon", v: 1, op: 0.6 },
    { k: "capsule", x1: 30, y1: 30, x2: 42, y2: 42, t: 6, tone: "clay", v: 3, cls: "p-a" },
  ]),
  icon("icon.obj.visit", "slideR", [...land(32), { k: "arrow", x1: 8, y1: 14, x2: 38, y2: 14, head: 10, tone: "accent", flat: true, cls: "p-a" }], true),
  icon(
    "icon.obj.trade",
    "spin",
    [
      { k: "disc", x: 18, y: 24, d: 24, tone: "honey", cls: "p-a" },
      { k: "arrow", x1: 24, y1: 40, x2: 42, y2: 40, head: 8, tone: "accent", flat: true },
      { k: "arrow", x1: 42, y1: 8, x2: 26, y2: 8, head: 8, tone: "accent", flat: true },
    ],
    true,
  ),
  icon("icon.obj.terrain", "drop", [...land(28, "sprout"), { k: "wave", x: 6, y: 18, len: 36, amp: 3, periods: 2, t: 4, tone: "lagoon", flat: true, cls: "p-a" }]),
  icon("icon.obj.thing", "pop", [blk(24, 24, 28, "clay", { v: 1 }), blk(24, 24, 14, "coral")]),
  icon("icon.obj.npc", "wave", [
    { k: "disc", x: 24, y: 14, d: 16, tone: "clay", v: 1 },
    { k: "dome", x: 24, y: 42, d: 32, cut: 0.5, tone: "lavender" },
    { k: "burst", x: 38, y: 10, n: 4, od: 9, id: 3, tone: "honey" },
  ]),
  icon("icon.obj.pet", "bob", [
    { k: "disc", x: 24, y: 28, d: 26, tone: "apricot" },
    { k: "wedge", x: 14, y: 10, w: 10, h: 12, tone: "apricot", v: 3 },
    { k: "wedge", x: 34, y: 10, w: 10, h: 12, tone: "apricot", v: 3 },
    { k: "disc", x: 19, y: 26, d: 4, tone: "ink", flat: true },
    { k: "disc", x: 29, y: 26, d: 4, tone: "ink", flat: true },
  ]),

  // Notebook and quest card
  icon("icon.book.pin", "drop", [
    { k: "capsule", x1: 24, y1: 20, x2: 24, y2: 42, t: 4, tone: "inkSoft" },
    { k: "disc", x: 24, y: 14, d: 22, tone: "coral", cls: "p-a" },
    { k: "disc", x: 20, y: 10, d: 6, tone: "paper", flat: true },
  ]),
  icon("icon.book.hide", "pop", [
    { k: "dome", x: 24, y: 30, d: 38, cut: 0.5, tone: "pebble" },
    { k: "disc", x: 24, y: 26, d: 12, tone: "ink", flat: true },
    { k: "capsule", x1: 8, y1: 40, x2: 40, y2: 8, t: 4, tone: "block", flat: true },
  ]),
  icon("icon.book.show", "pop", [
    { k: "dome", x: 24, y: 30, d: 38, cut: 0.5, tone: "sky", v: 1 },
    { k: "disc", x: 24, y: 26, d: 14, tone: "lagoon" },
    { k: "disc", x: 24, y: 26, d: 6, tone: "ink", flat: true },
  ]),
  icon("icon.book.gift", "lift", [
    { k: "rbox", x: 8, y: 20, w: 32, h: 22, r: 4, tone: "coral" },
    { k: "rbox", x: 6, y: 14, w: 36, h: 9, r: 3, tone: "coral", v: 3, cls: "p-a" },
    { k: "rbox", x: 21, y: 14, w: 6, h: 28, r: 2, tone: "honey", flat: true },
    sparkle(38, 8, 10),
  ]),
  icon("icon.book.done", "pop", [
    { k: "disc", x: 24, y: 24, d: 38, tone: "valid" },
    { k: "capsule", x1: 14, y1: 25, x2: 21, y2: 32, t: 5, tone: "paper", flat: true },
    { k: "capsule", x1: 21, y1: 32, x2: 34, y2: 16, t: 5, tone: "paper", flat: true },
  ]),
  icon("icon.book.quests", "pop", [
    { k: "rbox", x: 8, y: 6, w: 32, h: 36, r: 5, tone: "paper", v: 3 },
    { k: "capsule", x1: 14, y1: 16, x2: 34, y2: 16, t: 4, tone: "coral", flat: true },
    { k: "capsule", x1: 14, y1: 25, x2: 34, y2: 25, t: 4, tone: "sky", flat: true },
    { k: "capsule", x1: 14, y1: 34, x2: 26, y2: 34, t: 4, tone: "grass", flat: true },
  ]),
  icon("icon.book.today", "bob", [
    { k: "burst", x: 24, y: 24, n: 8, od: 40, id: 24, tone: "honey", flat: true },
    { k: "disc", x: 24, y: 24, d: 22, tone: "honey" },
  ]),
  icon("icon.book.sticker", "pop", [
    { k: "rbox", x: 6, y: 6, w: 36, h: 36, r: 10, tone: "paper", v: 3 },
    { k: "disc", x: 24, y: 24, d: 20, tone: "honey", v: 1 },
    sparkle(24, 24, 16, "coral"),
  ]),
  icon("icon.book.achievements", "lift", [
    { k: "dome", x: 24, y: 24, d: 28, cut: 0.2, tone: "honey" },
    { k: "capsule", x1: 24, y1: 30, x2: 24, y2: 40, t: 5, tone: "honey", v: 3 },
    { k: "rbox", x: 14, y: 40, w: 20, h: 5, r: 2, tone: "clay" },
    sparkle(38, 10, 9, "coral"),
  ]),
  icon("icon.book.portfolio", "pop", [
    { k: "rbox", x: 5, y: 8, w: 38, h: 32, r: 5, tone: "clay", v: 3 },
    { k: "rbox", x: 9, y: 12, w: 30, h: 24, r: 3, tone: "paper", flat: true },
    { k: "dome", x: 24, y: 34, d: 24, cut: 0.5, tone: "grass", flat: true },
    { k: "disc", x: 31, y: 20, d: 7, tone: "honey", flat: true },
  ]),
  icon("icon.book.stamp", "drop", [
    { k: "rbox", x: 10, y: 6, w: 28, h: 16, r: 6, tone: "coral" },
    { k: "rbox", x: 20, y: 20, w: 8, h: 10, r: 2, tone: "clay", v: 3 },
    { k: "rbox", x: 6, y: 30, w: 36, h: 8, r: 3, tone: "clay" },
  ]),
  icon("icon.book.empty", "none", [{ k: "disc", x: 24, y: 24, d: 34, tone: "line", dash: true }, sparkle(24, 24, 14, "pebble")]),
];

/** Goal type -> action icon (when `ref` cannot be drawn in the quest row). */
const ACTION_ICON: Readonly<Record<string, string>> = {
  place: "icon.obj.place",
  remove_to_storage: "icon.obj.place",
  craft: "icon.obj.craft",
  gather: "icon.obj.gather",
  build: "icon.obj.build",
  upgrade: "icon.obj.upgrade",
  unlock_parcel: "icon.obj.parcel",
  research: "icon.obj.discover",
  creation_finish: "icon.obj.create",
  creation_place: "icon.obj.create",
  blueprint_save: "icon.obj.create",
  blueprint_build: "icon.obj.create",
  drawing_make: "icon.obj.create",
  behavior_attach: "icon.obj.create",
  zone_label: "icon.obj.create",
  photo_take: "icon.obj.photo",
  share_card: "icon.obj.photo",
  outfit_change: "icon.obj.outfit",
  activity_do: "icon.obj.activity",
  npc_request_done: "icon.obj.npc",
  pet_interact: "icon.obj.pet",
  discovery_find: "icon.obj.discover",
  paint_terrain: "icon.obj.terrain",
  visit_island: "icon.obj.visit",
  sell: "icon.obj.trade",
  spend: "icon.obj.trade",
  earn: "icon.obj.trade",
};

export function actionIcon(type: string): string {
  return ACTION_ICON[type] ?? "icon.obj.thing";
}

/** Fallback icon by ID prefix (content without a thumbnail). */
export function refIcon(ref: string): string {
  const p = ref.split(".")[0] ?? "";
  if (p === "npc") return "icon.obj.npc";
  if (p === "pet") return "icon.obj.pet";
  return "icon.obj.thing";
}
