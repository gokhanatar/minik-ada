import type { Shape, Tone } from "../../icons/shapes";
import { icon, sparkle, type IconDef } from "../book/icons";

/**
 * Minigame icon fallbacks (docs/35 §3.9 grammar, docs/66 İP-19): fish, shell, record, rhythm pads,
 * drum and fishing-rod steps. No letters; color + shape carry the distinction. Labels are `ui.minigame.*` in the panel.
 */

export const FISH_TONES: readonly Tone[] = ["lagoon", "apricot", "honey", "lavender", "sky", "coral", "sprout", "lilac"];
export const SHELL_TONES: readonly Tone[] = ["coral", "apricot", "lilac", "lagoon"];
export const RECORD_TONES: readonly Tone[] = ["coral", "honey", "sprout", "mint", "sky", "apricot", "lavender", "lilac", "sky", "lagoon", "lavender", "mint"];
export const PAD_TONES: readonly Tone[] = ["coral", "honey", "grass", "lagoon", "lavender"];

const fish = (i: number): IconDef => {
  const t = FISH_TONES[i]!;
  return icon(`icon.mg.fish.${i}`, "bob", [
    { k: "wedge", x: 38, y: 24, w: 14, h: 14, rot: -90, tone: t, v: 3, cls: "p-a" },
    { k: "leaf", x: 21, y: 24, w: 32, h: 22, tone: t },
    ...(i % 2 === 0 ? [{ k: "capsule", x1: 18, y1: 24, x2: 28, y2: 24, t: 3, tone: t, v: 3, flat: true } as Shape] : [{ k: "disc", x: 22, y: 26, d: 5, tone: t, v: 4, flat: true } as Shape]),
    { k: "disc", x: 11, y: 22, d: 4, tone: "ink", flat: true },
  ]);
};

const shell = (i: number): IconDef => {
  const t = SHELL_TONES[i]!;
  return icon(`icon.mg.shell.${i}`, "pop", [
    { k: "dome", x: 24, y: 35, d: 36, cut: 0.5, tone: t },
    { k: "rbox", x: 10, y: 33, w: 28, h: 6, r: 3, tone: t, v: 3 },
    ...(i < 2 ? [{ k: "capsule", x1: 24, y1: 33, x2: 24, y2: 20, t: 2.5, tone: t, v: 4, flat: true } as Shape, { k: "capsule", x1: 24, y1: 33, x2: 16, y2: 23, t: 2.5, tone: t, v: 4, flat: true } as Shape, { k: "capsule", x1: 24, y1: 33, x2: 32, y2: 23, t: 2.5, tone: t, v: 4, flat: true } as Shape] : [{ k: "arc", x: 24, y: 33, r: 9, a0: 200, a1: 340, t: 2.5, tone: t, v: 4, flat: true } as Shape, { k: "arc", x: 24, y: 33, r: 15, a0: 200, a1: 340, t: 2.5, tone: t, v: 4, flat: true } as Shape]),
  ]);
};

const record = (i: number): IconDef => {
  const t = RECORD_TONES[i]!;
  return icon(`icon.mg.record.${i}`, "spin", [
    { k: "disc", x: 24, y: 24, d: 40, tone: "ink" },
    { k: "ring", x: 24, y: 24, d: 30, t: 1.5, tone: "inkSoft", flat: true },
    { k: "disc", x: 24, y: 24, d: 16, tone: t, cls: "p-a" },
    { k: "disc", x: 24, y: 24, d: 4, tone: "paper", flat: true },
    ...(i >= 6 ? [sparkle(38, 9, 8, "honey")] : []),
  ]);
};

/** Pads differ by color + inner shape (color-blind friendly): circle, square, triangle, leaf, star. */
const padInner = (i: number): Shape =>
  [
    { k: "disc", x: 24, y: 24, d: 16, tone: "paper", flat: true },
    { k: "rbox", x: 16, y: 16, w: 16, h: 16, r: 3, tone: "paper", flat: true },
    { k: "wedge", x: 24, y: 24, w: 18, h: 16, tone: "paper", flat: true },
    { k: "leaf", x: 24, y: 24, w: 22, h: 12, rot: -30, tone: "paper", flat: true },
    { k: "burst", x: 24, y: 24, n: 5, od: 20, id: 8, tone: "paper", flat: true },
  ][i] as Shape;

const pad = (i: number): IconDef => icon(`icon.mg.pad.${i}`, "pop", [{ k: "rbox", x: 4, y: 4, w: 40, h: 40, r: 12, tone: PAD_TONES[i]! }, padInner(i)]);

export const MINIGAME_ICONS: readonly IconDef[] = [
  ...Array.from({ length: 8 }, (_, i) => fish(i)),
  ...Array.from({ length: 4 }, (_, i) => shell(i)),
  ...Array.from({ length: 12 }, (_, i) => record(i)),
  ...Array.from({ length: 5 }, (_, i) => pad(i)),
  icon("icon.mg.drum", "shake", [
    { k: "rbox", x: 8, y: 22, w: 32, h: 18, r: 6, tone: "clay" },
    { k: "rbox", x: 8, y: 16, w: 32, h: 10, r: 5, tone: "paper" },
    { k: "capsule", x1: 14, y1: 6, x2: 22, y2: 16, t: 4, tone: "apricot", v: 3, cls: "p-a" },
    { k: "capsule", x1: 34, y1: 6, x2: 26, y2: 16, t: 4, tone: "apricot", v: 3, cls: "p-a" },
  ]),
  // Fishing-rod steps: cast, reel, lift (pictured; no waiting)
  icon("icon.mg.cast", "lift", [
    { k: "wave", x: 4, y: 36, len: 40, amp: 2.5, periods: 3, t: 3, tone: "lagoon", flat: true },
    { k: "capsule", x1: 8, y1: 30, x2: 30, y2: 6, t: 4, tone: "clay", v: 3, cls: "p-a" },
    { k: "arc", x: 34, y: 8, r: 8, a0: 20, a1: 120, t: 2, tone: "inkSoft", flat: true },
    { k: "disc", x: 40, y: 30, d: 8, tone: "coral" },
  ]),
  icon("icon.mg.tug", "shake", [
    { k: "wave", x: 4, y: 28, len: 40, amp: 2.5, periods: 3, t: 3, tone: "lagoon", flat: true },
    { k: "capsule", x1: 24, y1: 4, x2: 24, y2: 26, t: 2, tone: "inkSoft", flat: true },
    { k: "disc", x: 24, y: 29, d: 9, tone: "coral", cls: "p-a" },
    { k: "ring", x: 24, y: 36, d: 22, t: 2, tone: "lagoon", flat: true, op: 0.7 },
    sparkle(38, 12, 9, "honey"),
  ]),
  icon("icon.mg.lift", "lift", [
    { k: "wave", x: 4, y: 36, len: 40, amp: 2.5, periods: 3, t: 3, tone: "lagoon", flat: true },
    { k: "leaf", x: 24, y: 14, w: 24, h: 13, tone: "honey", cls: "p-a" },
    { k: "capsule", x1: 24, y1: 4, x2: 24, y2: 12, t: 2, tone: "inkSoft", flat: true },
    { k: "arrow", x1: 24, y1: 42, x2: 24, y2: 28, head: 8, tone: "accent", flat: true },
  ]),
  icon("icon.mg.sparkle", "pop", [sparkle(24, 24, 36, "honey"), sparkle(10, 10, 12, "coral"), sparkle(38, 38, 12, "sky")]),
  icon("icon.mg.again", "spin", [
    { k: "arc", x: 24, y: 24, r: 14, a0: 30, a1: 320, t: 5, tone: "accent", flat: true },
    { k: "wedge", x: 38, y: 12, w: 12, h: 11, rot: 140, tone: "accent", flat: true },
  ]),
  icon("icon.mg.studio", "pop", [
    { k: "disc", x: 24, y: 24, d: 36, tone: "ink" },
    { k: "disc", x: 24, y: 24, d: 14, tone: "lavender" },
    { k: "disc", x: 24, y: 24, d: 4, tone: "paper", flat: true },
    sparkle(38, 9, 9, "honey"),
  ]),
];
