import type { Shape } from "../icons/shapes";

/**
 * Geometric fallback icons for the camera buttons (docs/35 §3.9 grammar): rotate, zoom in/out,
 * tilt, focus. Labels live in `locales/tr/ui/ux.json` (accessible name; no visible text).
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
const isle: Shape[] = [
  { k: "dome", x: 24, y: 34, d: 24, cut: 0.35, flip: true, tone: "clay" },
  { k: "rbox", x: 12, y: 28, w: 24, h: 6, r: 3, tone: "grass" },
];
const lens = (): Shape[] => [
  { k: "capsule", x1: 31, y1: 31, x2: 41, y2: 41, t: 6, tone: "ink" },
  { k: "ring", x: 21, y: 21, d: 26, t: 4, tone: "sky", v: 3 },
];

export const CAMERA_ICONS: readonly Entry[] = [
  e("icon.cam.main", [...isle, { k: "arc", x: 24, y: 24, r: 18, a0: 200, a1: 340, t: 4, tone: "accent", flat: true }, { k: "wedge", x: 41, y: 20, w: 10, h: 9, rot: 100, tone: "accent", flat: true }]),
  e("icon.cam.orbit_l", [...isle, { k: "arrow", x1: 40, y1: 14, x2: 8, y2: 14, head: 9, t: 4, tone: "accent", flat: true }]),
  e("icon.cam.orbit_r", [...isle, { k: "arrow", x1: 8, y1: 14, x2: 40, y2: 14, head: 9, t: 4, tone: "accent", flat: true }]),
  e("icon.cam.zoom_in", [...lens(), { k: "capsule", x1: 15, y1: 21, x2: 27, y2: 21, t: 4, tone: "accent", flat: true }, { k: "capsule", x1: 21, y1: 15, x2: 21, y2: 27, t: 4, tone: "accent", flat: true }]),
  e("icon.cam.zoom_out", [...lens(), { k: "capsule", x1: 15, y1: 21, x2: 27, y2: 21, t: 4, tone: "accent", flat: true }]),
  e("icon.cam.tilt", [...isle, { k: "arrow", x1: 8, y1: 34, x2: 8, y2: 6, head: 8, t: 4, tone: "accent", flat: true }, { k: "arrow", x1: 40, y1: 6, x2: 40, y2: 34, head: 8, t: 4, tone: "accent", flat: true }]),
  e("icon.cam.focus", [{ k: "ring", x: 24, y: 24, d: 34, t: 4, tone: "sky", v: 3 }, { k: "disc", x: 24, y: 24, d: 12, tone: "coral" }, { k: "capsule", x1: 24, y1: 3, x2: 24, y2: 9, t: 4, tone: "ink" }, { k: "capsule", x1: 24, y1: 39, x2: 24, y2: 45, t: 4, tone: "ink" }]),
  e("icon.menu.more", [
    { k: "rbox", x: 6, y: 6, w: 36, h: 36, r: 10, tone: "paper", v: 3 },
    { k: "disc", x: 14, y: 24, d: 8, tone: "coral" },
    { k: "disc", x: 24, y: 24, d: 8, tone: "honey" },
    { k: "disc", x: 34, y: 24, d: 8, tone: "sky" },
  ]),
];
