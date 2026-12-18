import { renderShapes, type Shape } from "../../icons/shapes";

/**
 * Pictures for the error screens (docs/66 İP-22, K18): text-free motifs on a 48-unit grid.
 * `oops`: a cloudy, puzzled island (something went wrong) · `device`: a phone + cross (device not supported) ·
 * `sleep`: a sleeping island, moon and cloud (the game was gently paused) · `backup`: file -> island (restore from backup).
 */

export type HealthArtId = "oops" | "device" | "sleep" | "backup";

const island = (cx: number, top: number, w: number, op?: number): Shape[] =>
  (
    [
      { k: "dome", x: cx, y: top + 6 - w * 0.15, d: w, cut: 0.35, flip: true, tone: "clay" },
      { k: "rbox", x: cx - w / 2, y: top, w, h: Math.max(4, w * 0.22), r: 4, tone: "grass" },
    ] as Shape[]
  ).map((s) => (op === undefined ? s : ({ ...s, op } as Shape)));

const cloud = (cx: number, cy: number, s: number): Shape[] => [
  { k: "disc", x: cx - 7 * s, y: cy + 2 * s, d: 12 * s, tone: "sky", v: 1 },
  { k: "disc", x: cx + 7 * s, y: cy + 2 * s, d: 12 * s, tone: "sky", v: 1 },
  { k: "disc", x: cx, y: cy - 2 * s, d: 16 * s, tone: "sky", v: 1 },
  { k: "rbox", x: cx - 13 * s, y: cy + 2 * s, w: 26 * s, h: 6 * s, r: 3 * s, tone: "sky", v: 1 },
];

const MOTIFS: Record<HealthArtId, Shape[]> = {
  oops: [
    ...island(24, 32, 38),
    ...cloud(24, 15, 1.2),
    { k: "capsule", x1: 20, y1: 24, x2: 18, y2: 28, t: 2.5, tone: "sky", v: 3, flat: true },
    { k: "capsule", x1: 28, y1: 24, x2: 26, y2: 28, t: 2.5, tone: "sky", v: 3, flat: true },
    { k: "arc", x: 24, y: 40, r: 5, a0: 200, a1: 340, t: 2.5, tone: "ink", flat: true },
    { k: "disc", x: 19, y: 36, d: 3, tone: "ink", flat: true },
    { k: "disc", x: 29, y: 36, d: 3, tone: "ink", flat: true },
  ],
  device: [
    { k: "rbox", x: 13, y: 4, w: 22, h: 40, r: 5, tone: "pebble", v: 3 },
    { k: "rbox", x: 15.5, y: 8, w: 17, h: 30, r: 3, tone: "paper", v: 1, flat: true },
    { k: "disc", x: 24, y: 41, d: 3, tone: "pebble", v: 4, flat: true },
    { k: "disc", x: 24, y: 23, d: 20, tone: "block", v: 1 },
    { k: "capsule", x1: 19, y1: 18, x2: 29, y2: 28, t: 3.5, tone: "block", flat: true },
    { k: "capsule", x1: 29, y1: 18, x2: 19, y2: 28, t: 3.5, tone: "block", flat: true },
  ],
  sleep: [
    ...island(24, 32, 38),
    { k: "disc", x: 38, y: 12, d: 12, tone: "honey" },
    { k: "burst", x: 30, y: 8, n: 4, od: 4, id: 1.5, tone: "honey" },
    ...cloud(15, 17, 0.9),
    { k: "arc", x: 24, y: 40, r: 4, a0: 20, a1: 160, t: 2.5, tone: "ink", flat: true },
    { k: "capsule", x1: 17, y1: 35, x2: 21, y2: 35, t: 2, tone: "ink", flat: true },
    { k: "capsule", x1: 27, y1: 35, x2: 31, y2: 35, t: 2, tone: "ink", flat: true },
  ],
  backup: [
    { k: "rbox", x: 4, y: 8, w: 16, h: 24, r: 4, tone: "paper", v: 3 },
    { k: "rbox", x: 6, y: 10, w: 12, h: 20, r: 3, tone: "paper", v: 1, flat: true },
    ...island(12, 22, 8),
    { k: "arrow", x1: 21, y1: 24, x2: 29, y2: 24, head: 6, t: 3, tone: "accent", flat: true },
    ...island(38, 24, 16),
    { k: "burst", x: 40, y: 12, n: 4, od: 6, id: 2, tone: "honey" },
  ],
};

/** SVG markup of the motif (`aria-hidden`; the meaning comes from the label of the surrounding button/region). */
export function healthArt(id: HealthArtId): string {
  return renderShapes(MOTIFS[id]);
}
