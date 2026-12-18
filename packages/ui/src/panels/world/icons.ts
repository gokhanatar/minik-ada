import { blk, icon, land, sparkle, type IconDef } from "../book/icons";

/**
 * Icon fallbacks for World tabs, visits and the event shop (docs/35 §3.9 grammar, docs/29,
 * docs/28, docs/30). Labels are in `locales/tr/ui/world.json`: the entry label is empty.
 */
export const WORLD_ICONS: readonly IconDef[] = [
  icon("icon.world.sample", "bob", [
    ...land(30),
    { k: "rbox", x: 14, y: 16, w: 20, h: 14, r: 3, tone: "clay", v: 1 },
    { k: "wedge", x: 24, y: 8, w: 26, h: 11, tone: "coral" },
  ]),
  icon("icon.world.plan", "pop", [
    { k: "rbox", x: 6, y: 6, w: 36, h: 36, r: 6, tone: "sky", v: 1 },
    { k: "rbox", x: 12, y: 24, w: 14, h: 12, r: 2, tone: "paper", flat: true },
    { k: "wedge", x: 19, y: 14, w: 18, h: 9, tone: "paper", flat: true },
    { k: "capsule", x1: 30, y1: 14, x2: 38, y2: 14, t: 3, tone: "paper", flat: true },
    { k: "capsule", x1: 30, y1: 24, x2: 38, y2: 24, t: 3, tone: "paper", flat: true },
  ]),
  icon("icon.world.theme", "wave", [
    { k: "disc", x: 24, y: 26, d: 34, tone: "paper", v: 3 },
    { k: "disc", x: 16, y: 20, d: 9, tone: "coral" },
    { k: "disc", x: 28, y: 16, d: 9, tone: "honey" },
    { k: "disc", x: 33, y: 28, d: 9, tone: "sky" },
    { k: "disc", x: 20, y: 34, d: 9, tone: "grass" },
  ]),
  icon("icon.world.event", "bob", [
    { k: "rbox", x: 8, y: 22, w: 32, h: 20, r: 6, tone: "clay" },
    { k: "capsule", x1: 14, y1: 22, x2: 24, y2: 8, t: 4, tone: "clay", v: 3 },
    { k: "capsule", x1: 34, y1: 22, x2: 24, y2: 8, t: 4, tone: "clay", v: 3 },
    blk(24, 32, 8, "honey", { flat: true }),
    sparkle(38, 8, 9, "coral"),
  ]),
  icon("icon.world.memory", "pop", [
    { k: "rbox", x: 10, y: 14, w: 28, h: 28, r: 8, tone: "lavender" },
    { k: "rbox", x: 14, y: 8, w: 20, h: 8, r: 3, tone: "lavender", v: 3 },
    { k: "disc", x: 24, y: 28, d: 12, tone: "honey" },
  ]),
  icon("icon.world.friends", "wave", [
    { k: "disc", x: 16, y: 14, d: 12, tone: "clay", v: 1 },
    { k: "dome", x: 16, y: 40, d: 22, cut: 0.5, tone: "coral" },
    { k: "disc", x: 33, y: 16, d: 12, tone: "clay", v: 1 },
    { k: "dome", x: 33, y: 40, d: 22, cut: 0.5, tone: "sky" },
  ]),
  icon("icon.world.map", "pop", [
    { k: "rbox", x: 4, y: 8, w: 40, h: 32, r: 5, tone: "paper", v: 3 },
    { k: "disc", x: 17, y: 22, d: 14, tone: "grass" },
    { k: "disc", x: 31, y: 28, d: 10, tone: "sprout" },
    { k: "wave", x: 6, y: 36, len: 36, amp: 2, periods: 2, t: 3, tone: "lagoon", flat: true },
  ]),
  icon("icon.world.discover", "nod", [
    { k: "ring", x: 20, y: 20, d: 26, t: 5, tone: "clay", v: 3 },
    { k: "disc", x: 20, y: 20, d: 18, tone: "sky", v: 1, op: 0.6 },
    { k: "capsule", x1: 30, y1: 30, x2: 42, y2: 42, t: 6, tone: "clay", v: 3 },
  ]),
  icon("icon.world.home", "slideL", [
    { k: "rbox", x: 12, y: 22, w: 24, h: 20, r: 4, tone: "clay", v: 1 },
    { k: "wedge", x: 24, y: 12, w: 34, h: 14, tone: "coral" },
    { k: "rbox", x: 20, y: 30, w: 8, h: 12, r: 2, tone: "clay", v: 3 },
    { k: "arrow", x1: 44, y1: 8, x2: 32, y2: 8, head: 8, tone: "accent", flat: true },
  ], true),
  icon("icon.world.copy", "pop", [
    { k: "rbox", x: 6, y: 10, w: 24, h: 30, r: 5, tone: "pebble", v: 1 },
    { k: "rbox", x: 18, y: 6, w: 24, h: 30, r: 5, tone: "paper", v: 3 },
    { k: "capsule", x1: 24, y1: 16, x2: 36, y2: 16, t: 3, tone: "inkSoft", flat: true },
    { k: "capsule", x1: 24, y1: 24, x2: 36, y2: 24, t: 3, tone: "inkSoft", flat: true },
  ]),
  icon("icon.world.paste", "drop", [
    { k: "rbox", x: 8, y: 10, w: 32, h: 32, r: 6, tone: "clay", v: 3 },
    { k: "rbox", x: 16, y: 6, w: 16, h: 9, r: 3, tone: "pebble" },
    { k: "rbox", x: 13, y: 18, w: 22, h: 20, r: 3, tone: "paper", flat: true },
    { k: "arrow", x1: 24, y1: 20, x2: 24, y2: 34, head: 8, tone: "accent", flat: true },
  ]),
  icon("icon.world.levelup", "pop", [
    { k: "burst", x: 24, y: 24, n: 8, od: 44, id: 26, tone: "honey", flat: true },
    { k: "disc", x: 24, y: 24, d: 26, tone: "honey" },
    { k: "arrow", x1: 24, y1: 32, x2: 24, y2: 14, head: 9, tone: "paper", flat: true },
  ]),
  icon("icon.world.buy", "drop", [
    { k: "rbox", x: 8, y: 20, w: 32, h: 22, r: 6, tone: "coral" },
    { k: "dome", x: 24, y: 22, d: 24, cut: 0.3, tone: "coral", v: 3 },
    { k: "disc", x: 24, y: 31, d: 8, tone: "paper", flat: true },
  ]),
  // "Yakında" ("Coming soon") placeholders (docs/66): sprout = not out yet; badge and balloon icon.
  icon("icon.world.soon", "bob", [
    { k: "rbox", x: 12, y: 36, w: 24, h: 6, r: 3, tone: "clay" },
    { k: "capsule", x1: 24, y1: 36, x2: 24, y2: 22, t: 4, tone: "grass", v: 3 },
    { k: "leaf", x: 16, y: 18, w: 16, h: 9, rot: -25, tone: "grass", cls: "p-a" },
    { k: "leaf", x: 32, y: 14, w: 16, h: 9, rot: 25, tone: "sprout", cls: "p-a" },
  ]),
  icon("icon.world.cloud", "bob", [
    { k: "disc", x: 17, y: 28, d: 16, tone: "sky" },
    { k: "disc", x: 28, y: 22, d: 20, tone: "sky", v: 1 },
    { k: "disc", x: 34, y: 30, d: 14, tone: "sky" },
    { k: "rbox", x: 12, y: 28, w: 28, h: 10, r: 5, tone: "sky" },
  ]),
  icon("icon.world.guestbook", "pop", [
    { k: "rbox", x: 8, y: 6, w: 32, h: 36, r: 5, tone: "lilac", v: 1 },
    { k: "rbox", x: 8, y: 6, w: 6, h: 36, r: 3, tone: "lilac", v: 3 },
    { k: "disc", x: 27, y: 20, d: 12, tone: "honey" },
    { k: "capsule", x1: 20, y1: 33, x2: 34, y2: 33, t: 3, tone: "paper", flat: true },
  ]),
  icon("icon.world.share", "pop", [
    { k: "disc", x: 12, y: 24, d: 11, tone: "coral" },
    { k: "disc", x: 35, y: 12, d: 11, tone: "sky" },
    { k: "disc", x: 35, y: 36, d: 11, tone: "grass" },
    { k: "capsule", x1: 12, y1: 24, x2: 35, y2: 12, t: 3, tone: "pebble", flat: true },
    { k: "capsule", x1: 12, y1: 24, x2: 35, y2: 36, t: 3, tone: "pebble", flat: true },
  ]),
];
