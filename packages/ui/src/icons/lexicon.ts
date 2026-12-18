import type { Shape, Tone } from "./shapes";
import { BOOK_ICONS } from "../panels/book/icons";
import { TUTORIAL_ICONS } from "../panels/hint/icons";
import { WORLD_ICONS } from "../panels/world/icons";
import { MINIGAME_ICONS } from "../panels/minigame/icons";
import { WORLD_TOOL_ICONS } from "../panels/terrain/icons";
import { CATALOG_ICONS } from "../components/catalog-icons";
import { CAMERA_ICONS } from "../components/camera-icons";

/**
 * The slice of the icon lexicon used in the UI (docs/35 §3.14): concept -> lexicon ID, secondary label key,
 * RTL mirroring flag, `act` animation and geometric fallback recipe.
 * The fallback recipes are simplified versions of the §3.9 motifs; the real drawing is `tools/icon-forge`.
 */

export type ActAnim = "pop" | "nod" | "shake" | "spin" | "drop" | "lift" | "slideL" | "slideR" | "wave" | "scatter" | "bob" | "slideOut" | "none";

export interface IconEntry {
  id: string;
  labelKey: string | null;
  /** A directional icon is mirrored in RTL (docs/45 §3.9). */
  mirrorInRtl: boolean;
  act: ActAnim;
  /** Status pictogram cycle (docs/35 §3.12); null = static. */
  loop: string | null;
  shapes: readonly Shape[];
}

// --- Motifs (docs/35 §3.9) ---
const blk = (x: number, y: number, s = 20, tone: Tone = "clay", extra: Partial<Shape> = {}): Shape =>
  ({ k: "rbox", x: x - s / 2, y: y - s / 2, w: s, h: s, r: s <= 12 ? 2 : 4, tone, ...extra }) as Shape;
const island = (cx: number, top: number, w = 36, extra: Partial<Shape> = {}): Shape[] => [
  { k: "dome", x: cx, y: top + 6 - w * 0.15, d: w, cut: 0.35, flip: true, tone: "clay", ...extra } as Shape,
  { k: "rbox", x: cx - w / 2, y: top, w, h: Math.max(4, w * 0.22), r: 4, tone: "grass", ...extra } as Shape,
];
const figure = (cx: number, top: number, s = 1, extra: Partial<Shape> = {}): Shape[] => [
  { k: "dome", x: cx, y: top + 23 * s, d: 18 * s, cut: 0.55, tone: "coral", ...extra } as Shape,
  { k: "disc", x: cx, y: top + 6 * s, d: 12 * s, tone: "clay", v: 1, ...extra } as Shape,
];
const house = (cx: number, bottom: number, s = 1, extra: Partial<Shape> = {}): Shape[] => [
  { k: "rbox", x: cx - 12 * s, y: bottom - 18 * s, w: 24 * s, h: 18 * s, r: 4 * s, tone: "clay", v: 1, ...extra } as Shape,
  { k: "wedge", x: cx, y: bottom - 25 * s, w: 30 * s, h: 14 * s, tone: "coral", ...extra } as Shape,
  { k: "rbox", x: cx - 3 * s, y: bottom - 9 * s, w: 6 * s, h: 9 * s, r: 2, tone: "clay", v: 3, ...extra } as Shape,
];
const sparkle = (x: number, y: number, od = 10, extra: Partial<Shape> = {}): Shape => ({ k: "burst", x, y, n: 4, od, id: od * 0.3, tone: "honey", ...extra }) as Shape;
const accentArrow = (x1: number, y1: number, x2: number, y2: number, extra: Partial<Shape> = {}): Shape => ({ k: "arrow", x1, y1, x2, y2, head: 9, tone: "accent", flat: true, ...extra }) as Shape;
const ground = (y = 40, x = 9, w = 30): Shape => ({ k: "rbox", x, y, w, h: 4, r: 2, tone: "pebble" });

function e(id: string, act: ActAnim, shapes: Shape[], opts: { mirror?: boolean; label?: string | null; loop?: string } = {}): IconEntry {
  return { id, labelKey: opts.label === undefined ? `ui.${id}` : opts.label, mirrorInRtl: opts.mirror ?? false, act, loop: opts.loop ?? null, shapes };
}

const material = (name: string, shapes: Shape[]) => e(`icon.res.${name}`, "pop", shapes);

const ENTRIES: IconEntry[] = [
  // A. Main navigation and HUD
  e("icon.nav.build", "drop", [...island(24, 31, 36), blk(24, 22, 16), blk(24, 7, 10, "coral", { cls: "p-a" })]),
  e("icon.nav.me", "wave", [
    ...figure(24, 6, 1.45),
    { k: "dome", x: 24, y: 13, d: 19, cut: 0.42, tone: "clay", v: 4 },
    { k: "capsule", x1: 36, y1: 34, x2: 42, y2: 25, t: 5, tone: "coral", cls: "p-a" },
  ]),
  e("icon.nav.book", "pop", [
    { k: "rbox", x: 4, y: 8, w: 40, h: 33, r: 6, tone: "clay", v: 3 },
    { k: "rbox", x: 6.5, y: 9.5, w: 17, h: 28, r: 3, tone: "paper", flat: true },
    { k: "rbox", x: 24.5, y: 9.5, w: 17, h: 28, r: 3, tone: "paper", flat: true, cls: "p-a" },
    sparkle(15, 22, 11),
    { k: "leaf", x: 33, y: 22, w: 11, h: 6, rot: -40, tone: "grass" },
  ]),
  e("icon.nav.world", "bob", [
    { k: "wave", x: 5, y: 30, len: 38, amp: 2.5, periods: 3, t: 3, tone: "lagoon", flat: true },
    ...island(13, 17, 16, { cls: "p-a" }),
    ...island(35, 17, 16, { cls: "p-b" }),
    ...island(24, 33, 18, { cls: "p-c" }),
  ]),
  e("icon.nav.close", "drop", [{ k: "rbox", x: 8, y: 24, w: 32, h: 18, r: 8, tone: "pebble", v: 1, cls: "p-a" }, accentArrow(24, 4, 24, 21)], { label: "ui.icon.nav.close" }),
  e("icon.hud.level", "pop", [
    ...island(24, 31, 36),
    { k: "capsule", x1: 22, y1: 8, x2: 22, y2: 31, t: 3, tone: "inkSoft", flat: true },
    { k: "wedge", x: 29, y: 12, w: 10, h: 13, rot: 90, tone: "coral", cls: "p-a" },
  ]),
  e("icon.cur.sikke", "spin", [
    { k: "disc", x: 24, y: 24, d: 36, tone: "honey", cls: "p-a" },
    { k: "ring", x: 24, y: 24, d: 27, t: 2.5, tone: "honey", v: 3, flat: true, cls: "p-a" },
    { k: "dome", x: 24, y: 27, d: 14, cut: 0.4, tone: "honey", v: 3, flat: true, cls: "p-a" },
  ]),
  e("icon.cur.ilham", "pop", [
    { k: "drop", x: 24, y: 24, w: 28, h: 38, tone: "lavender" },
    { k: "disc", x: 24, y: 30, d: 11, tone: "lavender", v: 1, flat: true, cls: "p-a" },
  ]),
  e("icon.cur.inci", "pop", [
    { k: "leaf", x: 24, y: 16, w: 32, h: 11, rot: -12, tone: "lilac", v: 3 },
    { k: "dome", x: 24, y: 22, d: 36, cut: 0.45, flip: true, tone: "lilac" },
    { k: "disc", x: 24, y: 27, d: 13, tone: "paper", v: 1, cls: "p-a" },
  ]),

  // B. Basic actions
  e("icon.act.confirm", "nod", [
    { k: "disc", x: 24, y: 24, d: 40, tone: "valid" },
    { k: "capsule", x1: 15, y1: 25, x2: 21, y2: 31, t: 5, tone: "paper", flat: true },
    { k: "capsule", x1: 21, y1: 31, x2: 33, y2: 17, t: 5, tone: "paper", flat: true },
  ]),
  e("icon.act.cancel", "shake", [
    { k: "rbox", x: 6, y: 6, w: 36, h: 36, r: 12, tone: "line" },
    { k: "capsule", x1: 17, y1: 17, x2: 31, y2: 31, t: 5, tone: "block", flat: true },
    { k: "capsule", x1: 31, y1: 17, x2: 17, y2: 31, t: 5, tone: "block", flat: true },
  ]),
  e("icon.act.undo", "slideL", [
    { k: "arc", x: 24, y: 24, r: 15, a0: -70, a1: 200, t: 4, tone: "accent", flat: true },
    { k: "wedge", x: 9.5, y: 21, w: 10, h: 9, rot: 200, tone: "accent", flat: true },
    blk(24, 24, 12, "clay", { cls: "p-a" }),
  ], { mirror: true }),
  e("icon.act.redo", "slideR", [
    { k: "arc", x: 24, y: 24, r: 15, a0: -20, a1: 250, t: 4, tone: "accent", flat: true },
    { k: "wedge", x: 38.5, y: 21, w: 10, h: 9, rot: 160, tone: "accent", flat: true },
    blk(24, 24, 12, "clay", { cls: "p-a" }),
  ], { mirror: true }),
  e("icon.act.delete", "scatter", [
    blk(13, 21, 11, "clay", { cls: "p-a" }),
    blk(24, 15, 11, "clay", { cls: "p-b" }),
    blk(35, 22, 11, "clay", { cls: "p-c" }),
    { k: "wave", x: 8, y: 37, len: 32, amp: 3, periods: 2, t: 4, tone: "pebble", flat: true },
  ]),
  e("icon.act.stash", "drop", [
    { k: "rbox", x: 10, y: 26, w: 28, h: 18, r: 4, tone: "apricot" },
    { k: "rbox", x: 7, y: 19, w: 32, h: 6, r: 2, rot: -14, tone: "apricot", v: 3 },
    blk(24, 12, 13, "clay", { cls: "p-a" }),
  ]),
  e("icon.act.favorite", "pop", [{ k: "burst", x: 24, y: 25, n: 5, od: 38, id: 19, tone: "honey" }]),
  e("icon.act.recent", "pop", [blk(14, 27, 16, "clay", { op: 0.4 }), blk(21, 24, 16, "clay", { op: 0.7 }), blk(29, 21, 18, "clay", { cls: "p-a" }), { k: "arc", x: 38, y: 36, r: 6, a0: 0, a1: 200, t: 3, tone: "accent", flat: true }]),

  // C. Placement and editing
  e("icon.edit.rotate", "spin", [
    blk(24, 24, 18, "clay", { cls: "p-a" }),
    { k: "arc", x: 24, y: 24, r: 18, a0: -60, a1: 190, t: 4, tone: "accent", flat: true },
    { k: "wedge", x: 32.5, y: 9, w: 10, h: 9, rot: 120, tone: "accent", flat: true },
  ]),
  e("icon.edit.duplicate", "slideOut", [blk(29, 19, 20, "clay", { v: 1, cls: "p-a" }), blk(20, 28, 20, "clay")]),
  e("icon.edit.height", "lift", [ground(40, 15, 28), blk(29, 27, 16, "clay", { cls: "p-a" }), accentArrow(9, 27, 9, 7), accentArrow(9, 23, 9, 42)]),
  e("icon.edit.height_up", "lift", [ground(40, 15, 28), blk(29, 27, 16, "clay", { cls: "p-a" }), accentArrow(10, 38, 10, 9)]),
  e("icon.edit.height_down", "drop", [ground(40, 15, 28), blk(29, 22, 16, "clay", { cls: "p-a" }), accentArrow(10, 9, 10, 38)]),
  e("icon.edit.color", "drop", [
    { k: "drop", x: 24, y: 17, w: 20, h: 28, tone: "coral", cls: "p-a" },
    { k: "disc", x: 13, y: 40, d: 8, tone: "mint" },
    { k: "disc", x: 24, y: 41, d: 8, tone: "honey" },
    { k: "disc", x: 35, y: 40, d: 8, tone: "sky" },
  ]),
  e("icon.edit.move", "slideR", [
    blk(24, 24, 16, "clay", { cls: "p-a" }),
    { k: "wedge", x: 24, y: 7, w: 10, h: 7, tone: "accent", flat: true },
    { k: "wedge", x: 24, y: 41, w: 10, h: 7, rot: 180, tone: "accent", flat: true },
    { k: "wedge", x: 7, y: 24, w: 10, h: 7, rot: -90, tone: "accent", flat: true },
    { k: "wedge", x: 41, y: 24, w: 10, h: 7, rot: 90, tone: "accent", flat: true },
  ]),
  // Quick build (docs/16 §3.5–3.7): line mode, place repeatedly, face direction.
  e("icon.edit.line", "slideR", [
    blk(10, 21, 11, "clay"),
    blk(24, 21, 11, "clay", { v: 1 }),
    blk(38, 21, 11, "clay", { cls: "p-a" }),
    accentArrow(5, 37, 43, 37),
  ]),
  e("icon.edit.repeat", "pop", [
    blk(14, 31, 15, "clay"),
    blk(34, 31, 15, "clay", { dash: true, cls: "p-a" }),
    { k: "arc", x: 24, y: 22, r: 11, a0: 200, a1: 340, t: 4, tone: "accent", flat: true },
    { k: "wedge", x: 34, y: 18, w: 9, h: 8, rot: 150, tone: "accent", flat: true },
  ], { mirror: true }),
  e("icon.edit.face_dir", "slideR", [
    blk(19, 22, 18, "clay", { cls: "p-a" }),
    { k: "wedge", x: 34, y: 22, w: 11, h: 9, rot: 90, tone: "clay", v: 3, cls: "p-a" },
    accentArrow(6, 40, 42, 40),
  ], { mirror: true }),
  e("icon.fix.drop", "drop", [blk(24, 12, 16, "clay", { cls: "p-a" }), accentArrow(24, 24, 24, 37), ground(41, 9, 30)]),
  e("icon.fix.nearest", "pop", [
    blk(12, 31, 14, "clay", { dash: true }),
    { k: "rbox", x: 29, y: 35, w: 15, h: 6, r: 2, tone: "valid" },
    { k: "arc", x: 24, y: 30, r: 12, a0: 200, a1: 330, t: 4, tone: "accent", flat: true },
    { k: "wedge", x: 35, y: 25, w: 9, h: 8, rot: 150, tone: "accent", flat: true },
    blk(36, 28, 10, "clay", { cls: "p-a" }),
  ], { mirror: true }),

  // H. Catalog categories
  e("icon.cat.plants", "pop", [
    { k: "capsule", x1: 24, y1: 28, x2: 24, y2: 42, t: 6, tone: "clay" },
    { k: "disc", x: 16, y: 23, d: 17, tone: "grass", cls: "p-a" },
    { k: "disc", x: 32, y: 23, d: 17, tone: "grass", cls: "p-a" },
    { k: "disc", x: 24, y: 14, d: 18, tone: "grass", cls: "p-a" },
  ]),
  e("icon.cat.decor", "pop", [
    { k: "leaf", x: 19, y: 19, w: 16, h: 8, rot: -55, tone: "grass", cls: "p-a" },
    { k: "leaf", x: 29, y: 19, w: 16, h: 8, rot: 55, tone: "grass", cls: "p-a" },
    { k: "dome", x: 24, y: 24, d: 26, cut: 0.6, flip: true, tone: "clay" },
    sparkle(39, 11, 10),
  ]),
  e("icon.cat.lights", "pop", [
    { k: "dome", x: 24, y: 42, d: 26, cut: 0.25, tone: "honey", v: 1, op: 0.8, flat: true },
    { k: "capsule", x1: 24, y1: 18, x2: 24, y2: 41, t: 4, tone: "inkSoft", flat: true },
    { k: "disc", x: 24, y: 19, d: 11, tone: "honey", cls: "p-a" },
    { k: "dome", x: 24, y: 17, d: 18, cut: 0.45, tone: "pebble", v: 3 },
  ]),
  e("icon.cat.paths_fences", "pop", [
    { k: "capsule", x1: 10, y1: 7, x2: 10, y2: 25, t: 4, tone: "clay" },
    { k: "capsule", x1: 24, y1: 7, x2: 24, y2: 25, t: 4, tone: "clay" },
    { k: "capsule", x1: 38, y1: 7, x2: 38, y2: 25, t: 4, tone: "clay" },
    { k: "capsule", x1: 8, y1: 15, x2: 40, y2: 15, t: 4, tone: "clay", v: 3 },
    { k: "rbox", x: 5, y: 32, w: 11, h: 8, r: 2, tone: "pebble", cls: "p-a" },
    { k: "rbox", x: 18.5, y: 34, w: 11, h: 8, r: 2, tone: "pebble", cls: "p-a" },
    { k: "rbox", x: 32, y: 32, w: 11, h: 8, r: 2, tone: "pebble", cls: "p-a" },
  ]),
  e("icon.cat.furniture", "pop", [
    { k: "rbox", x: 9, y: 9, w: 30, h: 14, r: 4, tone: "clay", v: 3 },
    { k: "rbox", x: 7, y: 24, w: 34, h: 8, r: 4, tone: "clay", cls: "p-a" },
    { k: "capsule", x1: 12, y1: 33, x2: 12, y2: 42, t: 4, tone: "clay", v: 3 },
    { k: "capsule", x1: 36, y1: 33, x2: 36, y2: 42, t: 4, tone: "clay", v: 3 },
  ]),

  // I. Materials (geometric markers standing in for family 1)
  material("wood", [
    { k: "capsule", x1: 10, y1: 32, x2: 38, y2: 32, t: 11, tone: "clay" },
    { k: "capsule", x1: 14, y1: 20, x2: 34, y2: 20, t: 11, tone: "clay", v: 3 },
    { k: "disc", x: 38, y: 32, d: 9, tone: "clay", v: 1, flat: true },
  ]),
  material("stone", [{ k: "wedge", x: 21, y: 29, w: 30, h: 22, tone: "pebble" }, { k: "wedge", x: 35, y: 33, w: 14, h: 12, tone: "pebble", v: 3 }]),
  material("fiber", [
    { k: "leaf", x: 17, y: 22, w: 24, h: 9, rot: -65, tone: "sprout" },
    { k: "leaf", x: 24, y: 20, w: 26, h: 9, rot: -90, tone: "sprout", v: 3 },
    { k: "leaf", x: 31, y: 22, w: 24, h: 9, rot: -115, tone: "sprout" },
    { k: "capsule", x1: 17, y1: 37, x2: 31, y2: 37, t: 4, tone: "clay" },
  ]),
  material("metal", [{ k: "rbox", x: 8, y: 22, w: 32, h: 15, r: 4, tone: "pebble" }, { k: "rbox", x: 13, y: 14, w: 22, h: 9, r: 3, tone: "pebble", v: 1 }]),
  material("crystal", [
    { k: "wedge", x: 24, y: 22, w: 14, h: 30, tone: "lavender" },
    { k: "wedge", x: 14, y: 30, w: 10, h: 18, tone: "lavender", v: 3 },
    { k: "wedge", x: 34, y: 30, w: 10, h: 18, tone: "lavender", v: 1 },
  ]),
  material("clay", [{ k: "dome", x: 24, y: 32, d: 34, cut: 0.62, tone: "apricot", v: 3 }]),
  material("plank", [
    { k: "rbox", x: 6, y: 13, w: 36, h: 9, r: 2, rot: -8, tone: "clay", v: 1 },
    { k: "rbox", x: 6, y: 26, w: 36, h: 9, r: 2, rot: -8, tone: "clay" },
  ]),
  material("brick", [
    { k: "rbox", x: 6, y: 13, w: 17, h: 9, r: 2, tone: "apricot", v: 3 },
    { k: "rbox", x: 25, y: 13, w: 17, h: 9, r: 2, tone: "apricot", v: 3 },
    { k: "rbox", x: 14, y: 24, w: 20, h: 9, r: 2, tone: "apricot", v: 3 },
  ]),
  material("cloth", [{ k: "disc", x: 18, y: 27, d: 20, tone: "lilac" }, { k: "wave", x: 26, y: 27, len: 16, amp: 4, periods: 1, t: 8, tone: "lilac", v: 3 }]),
  material("glass", [{ k: "rbox", x: 12, y: 8, w: 24, h: 32, r: 3, tone: "lagoon", v: 1 }, { k: "capsule", x1: 18, y1: 15, x2: 24, y2: 21, t: 3, tone: "paper", flat: true }]),
  material("paint", [{ k: "rbox", x: 11, y: 16, w: 26, h: 24, r: 6, tone: "lagoon", v: 1 }, { k: "rbox", x: 11, y: 14, w: 26, h: 6, r: 3, tone: "paper", flat: true }, { k: "disc", x: 24, y: 29, d: 11, tone: "coral" }]),
  material("pattern", [{ k: "rbox", x: 9, y: 11, w: 30, h: 26, r: 5, tone: "lilac" }, { k: "capsule", x1: 15, y1: 17, x2: 33, y2: 17, t: 3, tone: "paper", flat: true }, { k: "capsule", x1: 15, y1: 24, x2: 33, y2: 24, t: 3, tone: "paper", flat: true }, { k: "capsule", x1: 15, y1: 31, x2: 33, y2: 31, t: 3, tone: "paper", flat: true }]),
  material("seedpack", [{ k: "rbox", x: 12, y: 10, w: 24, h: 30, r: 4, tone: "paper" }, { k: "leaf", x: 24, y: 24, w: 12, h: 7, rot: -35, tone: "grass" }, { k: "disc", x: 20, y: 32, d: 4, tone: "clay", flat: true }, { k: "disc", x: 28, y: 33, d: 4, tone: "clay", flat: true }]),
  material("petal", [sparkle(24, 24, 22, { tone: "coral" }), { k: "disc", x: 24, y: 24, d: 8, tone: "honey" }]),

  // M. General status
  e("icon.st.missing", "none", [{ k: "disc", x: 24, y: 22, d: 26, tone: "inkSoft", dash: true }, { k: "ring", x: 24, y: 40, d: 9, t: 2.5, tone: "inkSoft", flat: true }]),

  // The 10 states of the placement validator (docs/35 §3.12)
  e("icon.place.valid", "none", [{ k: "ring", x: 24, y: 38, d: 30, t: 3, tone: "valid", flat: true, cls: "p-b" }, blk(24, 26, 18, "clay", { cls: "p-a" })], { label: "ui.icon.place.valid", loop: "valid" }),
  e("icon.place.warning", "none", [blk(10, 26, 14, "clay", { cls: "p-a" }), blk(38, 26, 14, "clay", { cls: "p-c" }), ...figure(24, 12, 0.85, { cls: "p-b" })], { label: "ui.icon.place.warning", loop: "warning" }),
  e("icon.place.overlapping", "none", [{ k: "disc", x: 18, y: 24, d: 22, tone: "mint", cls: "p-a" }, { k: "rbox", x: 21, y: 14, w: 20, h: 20, r: 4, tone: "honey", op: 0.9, cls: "p-b" }], { label: "ui.icon.place.overlapping", loop: "overlapping" }),
  e("icon.place.unsupported", "none", [ground(40, 4, 40), blk(13, 31, 16, "clay"), blk(36, 22, 14, "float", { cls: "p-b" }), { k: "disc", x: 25, y: 28, d: 5, tone: "float", cls: "p-a" }], { label: "ui.icon.place.unsupported", loop: "unsupported" }),
  e("icon.place.floating", "none", [
    blk(24, 14, 16, "float", { cls: "p-a" }),
    { k: "capsule", x1: 24, y1: 26, x2: 24, y2: 38, t: 3, tone: "float", dash: true },
    { k: "capsule", x1: 10, y1: 41, x2: 38, y2: 41, t: 4, tone: "pebble" },
  ], { label: "ui.icon.place.floating", loop: "floating" }),
  e("icon.place.blocked", "none", [...house(34, 40, 0.75), blk(21, 34, 10, "clay"), ...figure(9, 18, 0.7, { cls: "p-a" })], { label: "ui.icon.place.blocked", loop: "blocked" }),
  e("icon.place.intersecting", "none", [
    blk(12, 24, 16, "block", { cls: "p-a" }),
    blk(36, 24, 16, "block", { cls: "p-b" }),
    { k: "capsule", x1: 24, y1: 8, x2: 24, y2: 13, t: 3, tone: "accent", cls: "p-c", flat: true },
    { k: "capsule", x1: 17, y1: 10, x2: 19, y2: 14, t: 3, tone: "accent", cls: "p-c", flat: true },
    { k: "capsule", x1: 31, y1: 10, x2: 29, y2: 14, t: 3, tone: "accent", cls: "p-c", flat: true },
  ], { label: "ui.icon.place.intersecting", loop: "intersecting" }),
  e("icon.place.occupied", "none", [{ k: "rbox", x: 10, y: 38, w: 28, h: 7, r: 3, tone: "pebble" }, blk(24, 30, 16, "clay"), blk(24, 10, 14, "block", { cls: "p-a" })], { label: "ui.icon.place.occupied", loop: "occupied" }),
  e("icon.place.reserved", "none", [
    { k: "rbox", x: 6, y: 36, w: 36, h: 6, r: 2, tone: "pebble", dash: true },
    { k: "capsule", x1: 12, y1: 12, x2: 12, y2: 36, t: 4, tone: "block", cls: "p-a" },
    { k: "capsule", x1: 24, y1: 12, x2: 24, y2: 36, t: 4, tone: "block", cls: "p-a" },
    { k: "capsule", x1: 36, y1: 12, x2: 36, y2: 36, t: 4, tone: "block", cls: "p-a" },
    { k: "capsule", x1: 9, y1: 20, x2: 39, y2: 20, t: 4, tone: "clay", cls: "p-a" },
    { k: "capsule", x1: 9, y1: 29, x2: 39, y2: 29, t: 4, tone: "clay", cls: "p-a" },
  ], { label: "ui.icon.place.reserved", loop: "reserved" }),
  e("icon.place.outside", "none", [
    ...island(14, 26, 26),
    { k: "wave", x: 28, y: 38, len: 16, amp: 2.5, periods: 2, t: 3, tone: "sky", cls: "p-b", flat: true },
    blk(36, 22, 14, "block", { cls: "p-a" }),
  ], { label: "ui.icon.place.outside", loop: "outside" }),
];

export const ICONS: ReadonlyMap<string, IconEntry> = new Map([...ENTRIES, ...WORLD_TOOL_ICONS, ...CATALOG_ICONS, ...CAMERA_ICONS, ...BOOK_ICONS, ...WORLD_ICONS, ...TUTORIAL_ICONS, ...MINIGAME_ICONS].map((x) => [x.id, x]));

/** Short concept names used in tasks -> lexicon ID. A full ID (`icon.*`) passes through unchanged. */
const ALIASES: Record<string, string> = {
  confirm: "icon.act.confirm",
  cancel: "icon.act.cancel",
  undo: "icon.act.undo",
  redo: "icon.act.redo",
  delete: "icon.act.delete",
  store: "icon.act.stash",
  favorite: "icon.act.favorite",
  recent: "icon.act.recent",
  rotate: "icon.edit.rotate",
  rotate_handle: "icon.edit.rotate",
  line: "icon.edit.line",
  repeat: "icon.edit.repeat",
  face_dir: "icon.edit.face_dir",
  duplicate: "icon.edit.duplicate",
  move: "icon.edit.move",
  raise: "icon.edit.height",
  raise_up: "icon.edit.height_up",
  raise_down: "icon.edit.height_down",
  color: "icon.edit.color",
  build: "icon.nav.build",
  me: "icon.nav.me",
  book: "icon.nav.book",
  world: "icon.nav.world",
  close: "icon.nav.close",
  level: "icon.hud.level",
  sikke: "icon.cur.sikke",
  ilham: "icon.cur.ilham",
  inci: "icon.cur.inci",
  drop: "icon.fix.drop",
  nearest: "icon.fix.nearest",
  missing: "icon.st.missing",
};

const STATUS = ["VALID", "WARNING", "OVERLAPPING", "UNSUPPORTED", "FLOATING", "BLOCKED", "INTERSECTING", "OCCUPIED", "RESERVED", "OUTSIDE_ISLAND"];
/** Validator state -> lexicon ID (icon-forge uses the name `outside` for `OUTSIDE_ISLAND`). */
const statusSlug = (s: string) => (s === "OUTSIDE_ISLAND" ? "outside" : s.toLowerCase());
for (const s of STATUS) {
  ALIASES[s] = `icon.place.${statusSlug(s)}`;
  ALIASES[s.toLowerCase()] = `icon.place.${statusSlug(s)}`;
}

export function resolveIconId(id: string): string {
  if (id.startsWith("icon.")) return id;
  return ALIASES[id] ?? `icon.${id}`;
}

export function iconEntry(id: string): IconEntry | undefined {
  return ICONS.get(resolveIconId(id));
}

/** Lexicon ID and label key of a placement state. */
export function statusIcon(status: string): string {
  return `icon.place.${statusSlug(status)}`;
}
export function statusLabelKey(status: string): string {
  return `ui.status.${status.toLowerCase()}`;
}
