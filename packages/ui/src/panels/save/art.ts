import { renderShapes, type Shape, type Tone } from "../../icons/shapes";

/**
 * Pictures for the save screens (docs/66 İP-01, K18): text-free, understandable motifs, with icon shapes on a
 * 48-unit grid (docs/35 §3.9). The screens form sentences by placing motifs side by side:
 * island -> arrow -> file (export), file -> arrow -> island (import), cracked file (corrupt) ...
 */

export type SaveArtId =
  | "island"
  | "file"
  | "fileBroken"
  | "fileOld"
  | "fileNewer"
  | "fileView"
  | "arrow"
  | "box"
  | "lock"
  | "wipe"
  | "fresh"
  | "clock"
  | "blocks"
  | "update"
  | "retry"
  | "failed";

const island = (cx: number, top: number, w: number): Shape[] => [
  { k: "dome", x: cx, y: top + 6 - w * 0.15, d: w, cut: 0.35, flip: true, tone: "clay" },
  { k: "rbox", x: cx - w / 2, y: top, w, h: Math.max(4, w * 0.22), r: 4, tone: "grass" },
];
const tree = (x: number, bottom: number, s = 1): Shape[] => [
  { k: "capsule", x1: x, y1: bottom, x2: x, y2: bottom - 8 * s, t: 3, tone: "clay", v: 3, flat: true },
  { k: "disc", x, y: bottom - 12 * s, d: 12 * s, tone: "grass", v: 3 },
];
const hut = (cx: number, bottom: number): Shape[] => [
  { k: "rbox", x: cx - 7, y: bottom - 10, w: 14, h: 10, r: 2, tone: "clay", v: 1 },
  { k: "wedge", x: cx, y: bottom - 14, w: 18, h: 8, tone: "coral" },
];
/** Card with a folded corner (file). */
const card = (tone: Tone = "paper", extra: Partial<Shape> = {}): Shape[] => [
  { k: "rbox", x: 11, y: 5, w: 26, h: 38, r: 5, tone, v: tone === "paper" ? 3 : 2, ...extra } as Shape,
  { k: "rbox", x: 13, y: 7, w: 22, h: 34, r: 4, tone: "paper", v: 1, flat: true, ...extra } as Shape,
  { k: "wedge", x: 32, y: 10, w: 9, h: 9, rot: 45, tone: "line", v: 3, flat: true, ...extra } as Shape,
];
const miniIsland = (op?: number): Shape[] => island(24, 26, 16).map((s) => (op === undefined ? s : ({ ...s, op } as Shape)));

const MOTIFS: Record<SaveArtId, Shape[]> = {
  island: [...island(24, 30, 40), ...tree(14, 30, 1.1), ...hut(29, 30), { k: "burst", x: 39, y: 12, n: 4, od: 9, id: 3, tone: "honey" }],
  file: [...card(), ...miniIsland()],
  fileBroken: [
    ...card(),
    ...miniIsland(0.45),
    { k: "capsule", x1: 21, y1: 6, x2: 27, y2: 16, t: 2.5, tone: "block", flat: true },
    { k: "capsule", x1: 27, y1: 16, x2: 19, y2: 26, t: 2.5, tone: "block", flat: true },
    { k: "capsule", x1: 19, y1: 26, x2: 26, y2: 42, t: 2.5, tone: "block", flat: true },
  ],
  fileOld: [
    ...card("pebble", { op: 0.8 }),
    ...miniIsland(0.4),
    { k: "arc", x: 13, y: 7, r: 8, a0: 0, a1: 90, t: 1.5, tone: "inkSoft", flat: true },
    { k: "arc", x: 13, y: 7, r: 4, a0: 0, a1: 90, t: 1.5, tone: "inkSoft", flat: true },
    { k: "capsule", x1: 13, y1: 7, x2: 21, y2: 15, t: 1.5, tone: "inkSoft", flat: true },
  ],
  fileNewer: [...card(), ...miniIsland(0.45), { k: "disc", x: 34, y: 34, d: 18, tone: "sky" }, { k: "arrow", x1: 34, y1: 41, x2: 34, y2: 27, head: 8, t: 3, tone: "paper", flat: true }],
  fileView: [
    ...card(),
    ...miniIsland(0.45),
    { k: "leaf", x: 24, y: 17, w: 20, h: 10, tone: "lagoon", v: 1 },
    { k: "disc", x: 24, y: 17, d: 7, tone: "lagoon", v: 3, flat: true },
  ],
  arrow: [{ k: "arrow", x1: 8, y1: 24, x2: 40, y2: 24, head: 12, t: 5, tone: "accent", flat: true }],
  box: [
    { k: "rbox", x: 8, y: 22, w: 32, h: 20, r: 4, tone: "apricot" },
    { k: "rbox", x: 5, y: 16, w: 38, h: 7, r: 3, tone: "apricot", v: 3 },
    ...island(24, 13, 18),
    { k: "rbox", x: 20, y: 27, w: 8, h: 4, r: 2, tone: "apricot", v: 4, flat: true },
  ],
  lock: [
    { k: "arc", x: 24, y: 20, r: 9, a0: 180, a1: 360, t: 5, tone: "pebble", v: 3, flat: true },
    { k: "capsule", x1: 15, y1: 20, x2: 15, y2: 24, t: 5, tone: "pebble", v: 3, flat: true },
    { k: "capsule", x1: 33, y1: 20, x2: 33, y2: 24, t: 5, tone: "pebble", v: 3, flat: true },
    { k: "rbox", x: 10, y: 23, w: 28, h: 20, r: 5, tone: "honey" },
    { k: "disc", x: 24, y: 31, d: 6, tone: "honey", v: 4, flat: true },
    { k: "capsule", x1: 24, y1: 32, x2: 24, y2: 37, t: 3, tone: "honey", v: 4, flat: true },
  ],
  wipe: [
    { k: "dome", x: 24, y: 37, d: 34, cut: 0.35, flip: true, tone: "clay", dash: true },
    { k: "rbox", x: 7, y: 31, w: 34, h: 6, r: 3, tone: "grass", dash: true },
    { k: "rbox", x: 9, y: 18, w: 8, h: 8, r: 2, tone: "clay", rot: -20, op: 0.8 },
    { k: "rbox", x: 21, y: 9, w: 8, h: 8, r: 2, tone: "coral", rot: 15, op: 0.6 },
    { k: "rbox", x: 33, y: 16, w: 8, h: 8, r: 2, tone: "grass", rot: 30, op: 0.7 },
  ],
  fresh: [
    ...island(24, 31, 34),
    { k: "capsule", x1: 24, y1: 31, x2: 24, y2: 20, t: 3, tone: "grass", v: 3, flat: true },
    { k: "leaf", x: 18, y: 20, w: 12, h: 6, rot: 20, tone: "sprout" },
    { k: "leaf", x: 30, y: 18, w: 12, h: 6, rot: -20, tone: "sprout" },
    { k: "burst", x: 38, y: 10, n: 4, od: 10, id: 3, tone: "honey" },
    { k: "burst", x: 10, y: 14, n: 4, od: 7, id: 2, tone: "honey" },
  ],
  clock: [
    { k: "disc", x: 24, y: 24, d: 36, tone: "sky", v: 1 },
    { k: "ring", x: 24, y: 24, d: 36, t: 4, tone: "sky", v: 3, flat: true },
    { k: "capsule", x1: 24, y1: 24, x2: 24, y2: 13, t: 3.5, tone: "ink", flat: true },
    { k: "capsule", x1: 24, y1: 24, x2: 32, y2: 28, t: 3.5, tone: "ink", flat: true },
    { k: "disc", x: 24, y: 24, d: 5, tone: "accent", flat: true },
  ],
  blocks: [
    { k: "rbox", x: 7, y: 25, w: 16, h: 16, r: 3, tone: "clay" },
    { k: "rbox", x: 25, y: 25, w: 16, h: 16, r: 3, tone: "coral" },
    { k: "rbox", x: 16, y: 8, w: 16, h: 16, r: 3, tone: "grass" },
  ],
  update: [
    { k: "rbox", x: 8, y: 14, w: 32, h: 28, r: 6, tone: "sky" },
    { k: "rbox", x: 12, y: 18, w: 24, h: 20, r: 4, tone: "sky", v: 1, flat: true },
    ...island(24, 31, 16),
    { k: "disc", x: 36, y: 12, d: 16, tone: "valid" },
    { k: "arrow", x1: 36, y1: 18, x2: 36, y2: 6, head: 7, t: 3, tone: "paper", flat: true },
  ],
  retry: [
    { k: "arc", x: 24, y: 24, r: 14, a0: -60, a1: 230, t: 5, tone: "accent", flat: true },
    { k: "wedge", x: 31, y: 11.5, w: 11, h: 10, rot: 120, tone: "accent", flat: true },
  ],
  failed: [
    { k: "disc", x: 24, y: 24, d: 38, tone: "block", v: 1 },
    { k: "capsule", x1: 17, y1: 17, x2: 31, y2: 31, t: 5, tone: "block", flat: true },
    { k: "capsule", x1: 31, y1: 17, x2: 17, y2: 31, t: 5, tone: "block", flat: true },
  ],
};

/** SVG markup of the motif (`aria-hidden`; the meaning comes from the label of the surrounding button/region). */
export function saveArt(id: SaveArtId): string {
  return renderShapes(MOTIFS[id]);
}

export function hasSaveArt(id: string): id is SaveArtId {
  return id in MOTIFS;
}
