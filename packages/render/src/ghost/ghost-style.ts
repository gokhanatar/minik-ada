import type { PlacementStatus } from "@minik/core";

/**
 * Ghost visual language (docs/35 §3.12, plan §4.3), pure. Color is never the only carrier of
 * information: each tone group has its own ground pattern and its own motion (distinct in grayscale too).
 *   valid: green, plain soft glow, a single "settle" (squash to 0.94 and back)
 *   warn : yellow, dotted ground, moving in and out (breathing)
 *   block: red, cross-hatched ground, bumping sideways and bouncing back
 *   float: purple, dashed ground + dashed vertical line to the ground, vertical hover
 */

export type GhostTone = "valid" | "warn" | "block" | "float";

export function toneOf(status: PlacementStatus): GhostTone {
  switch (status) {
    case "VALID":
      return "valid";
    case "WARNING":
    case "OVERLAPPING":
      return "warn";
    case "FLOATING":
    case "UNSUPPORTED":
      return "float";
    default:
      return "block";
  }
}

/** docs/35 §3.2 signal colors (only for ghosts/pictograms/confirm-cancel; never on world objects). */
export const TONE_HEX: Readonly<Record<GhostTone, string>> = {
  valid: "#4FB86A",
  warn: "#F2B632",
  block: "#D9483F",
  float: "#8E63D9",
};

export function hexRgb01(hex: string): [number, number, number] {
  const n = parseInt(hex.slice(1), 16);
  return [((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255];
}

export const PATTERN_PX = 64;

/**
 * Ground cell pattern: white RGB + alpha (the color comes from the material). One tile per cell.
 * valid: fill that softens toward the edge; warn: dot grid; block: cross-hatching;
 * float: dashed frame.
 */
export function patternPixels(tone: GhostTone, px = PATTERN_PX): Uint8Array {
  const out = new Uint8Array(px * px * 4);
  for (let y = 0; y < px; y++) {
    for (let x = 0; x < px; x++) {
      const u = (x + 0.5) / px;
      const v = (y + 0.5) / px;
      const edge = Math.min(u, v, 1 - u, 1 - v); // 0 edge, 0.5 center
      let a = 0;
      switch (tone) {
        case "valid":
          a = 0.35 + 0.5 * Math.max(0, 1 - edge / 0.18);
          break;
        case "warn": {
          const gx = (u * 4) % 1 - 0.5;
          const gy = (v * 4) % 1 - 0.5;
          a = Math.hypot(gx, gy) < 0.22 ? 0.95 : edge < 0.04 ? 0.7 : 0.08;
          break;
        }
        case "block": {
          const d1 = ((u + v) * 5) % 1;
          const d2 = ((u - v + 1) * 5) % 1;
          a = d1 < 0.28 || d2 < 0.28 ? 0.9 : edge < 0.05 ? 0.9 : 0.12;
          break;
        }
        case "float": {
          const along = edge === u || edge === 1 - u ? v : u;
          a = edge < 0.07 && (along * 6) % 1 < 0.55 ? 0.95 : 0.1;
          break;
        }
      }
      const i = (y * px + x) * 4;
      out[i] = 255;
      out[i + 1] = 255;
      out[i + 2] = 255;
      out[i + 3] = Math.round(Math.min(1, a) * 255);
    }
  }
  return out;
}

/** Texture of the dashed vertical line (FLOATING: from the object to the ground): spaced along v. */
export function dashPixels(px = 16, dashes = 8): Uint8Array {
  const out = new Uint8Array(px * px * 4);
  for (let y = 0; y < px; y++) {
    const on = ((y + 0.5) / px) * dashes % 1 < 0.55;
    for (let x = 0; x < px; x++) {
      const i = (y * px + x) * 4;
      out[i] = out[i + 1] = out[i + 2] = 255;
      out[i + 3] = on ? 240 : 0;
    }
  }
  return out;
}

export interface GhostMotion {
  /** local offsets (m) */
  dx: number;
  dy: number;
  /** vertical scale (settle) and overall scale (breathing) */
  sy: number;
  s: number;
}

const REST: GhostMotion = { dx: 0, dy: 0, sy: 1, s: 1 };

/**
 * `t`: time since entering the tone group (s). No motion under reduced motion (the pattern stays).
 * Durations match the docs/35 §3.12 pictogram cycles: yellow 1.8, red 1.4, purple 1.6 s.
 */
export function ghostMotion(tone: GhostTone, t: number, reduced = false): GhostMotion {
  if (reduced) return REST;
  switch (tone) {
    case "valid": {
      // Settle once: squash to 0.94 in 0.25 s, back in 0.25 s.
      if (t >= 0.5) return REST;
      const k = t < 0.25 ? t / 0.25 : 1 - (t - 0.25) / 0.25;
      return { dx: 0, dy: 0, sy: 1 - 0.06 * k, s: 1 };
    }
    case "warn":
      return { dx: 0, dy: 0, sy: 1, s: 1 + 0.025 * Math.sin((t / 1.8) * 2 * Math.PI) };
    case "block": {
      // Bump sideways, bounce back; 1.4 s cycle, damped shake in the first 0.5 s.
      const c = t % 1.4;
      const dx = c < 0.5 ? 0.05 * Math.sin(c * 2 * Math.PI * 4) * (1 - c / 0.5) : 0;
      return { dx, dy: 0, sy: 1, s: 1 };
    }
    case "float":
      return { dx: 0, dy: 0.06 * (0.5 + 0.5 * Math.sin((t / 1.6) * 2 * Math.PI)), sy: 1, s: 1 };
  }
}

/** Selection rim light pulse (0..1), 1.2 s cycle; constant under reduced motion. */
export function selectionPulse(t: number, reduced = false): number {
  return reduced ? 0.7 : 0.55 + 0.45 * (0.5 + 0.5 * Math.sin((t / 1.2) * 2 * Math.PI));
}

/** Core cell key (`cellKey`: (cx + 32768) * 65536 + (cz + 32768)) -> [cx, cz]. The test matches it against core. */
export function decodeCellKey(key: number): [number, number] {
  return [Math.floor(key / 65536) - 32768, (key % 65536) - 32768];
}
