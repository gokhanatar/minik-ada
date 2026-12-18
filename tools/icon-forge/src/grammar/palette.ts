// Palette (docs/35 §3.2). HEX values live only in this file; recipes write IDs.
import { shiftL } from "./color.ts";

export const TONES = {
  coral: ["#FFD9D0", "#FF9E8A", "#E2705F", "#A84A42"],
  apricot: ["#FFE3C7", "#FFBE85", "#E8975A", "#A66A40"],
  honey: ["#FFF1C2", "#FFD978", "#E0B354", "#9A7A3A"],
  sprout: ["#EAF4C4", "#C7E07E", "#9BBF4F", "#688536"],
  grass: ["#D3F0CC", "#95D68F", "#5FB066", "#3B7A47"],
  mint: ["#CFF3E4", "#8CDDBF", "#55B797", "#337E69"],
  lagoon: ["#CDEFF2", "#84D5DE", "#4BAEBB", "#347985"],
  sky: ["#D3E6FB", "#93C2F2", "#5B95D6", "#3B659C"],
  lavender: ["#E1DCFA", "#B3A8EE", "#8678CF", "#574C96"],
  lilac: ["#F6D9EF", "#E6A3D6", "#C071AF", "#84477A"],
  clay: ["#F3E2D3", "#D9B79A", "#B0886A", "#755641"],
  pebble: ["#F1EDE6", "#CFC8BD", "#9A938A", "#5E5952"],
} as const;

export type ToneId = keyof typeof TONES;
export const TONE_IDS = Object.keys(TONES) as ToneId[];

export const UI = {
  cream: "#FBF5EA",
  paper: "#FFFDF8",
  line: "#E9DFCF",
  ink: "#4A3F3A",
  ink_soft: "#8C7F77",
  accent: "#E2705F",
  accent_soft: "#FFD9D0",
} as const;

export const SIGNAL = {
  valid: "#4FB86A",
  warn: "#F2B632",
  block: "#D9483F",
  float: "#8E63D9",
} as const;

export const EMIT = { warm: "#FFE9A8", cool: "#CFEBFF", pink: "#FFCCE3", green: "#CFF7C9" } as const;

export const DARK = { bg: "#2E2A33", surface: "#3A3540", text: "#F3ECE2", accent: "#FF9E8A" } as const;

/**
 * Q5 backgrounds (docs/35 §3.13): cream, paper, dark theme background and dark surface (button plate).
 * Over the day/night world, icons and pictograms always sit on a ui.paper plate (§3.12, §3.15);
 * so world backgrounds are measured against the paper plate.
 */
export const BACKGROUNDS = {
  cream: UI.cream,
  paper: UI.paper,
  dark: DARK.bg,
  darkSurface: DARK.surface,
} as const;
export const WORLD = { day: "#DCE8D2", night: "#4B4F73" } as const;
export type BackgroundId = keyof typeof BACKGROUNDS;

export type UiId = `ui.${keyof typeof UI}`;
export type SignalId = `signal.${keyof typeof SIGNAL}`;
export type ToneRef = `${ToneId}.${1 | 2 | 3 | 4}`;
export type EmitId = `emit.${keyof typeof EMIT}`;
export type ColorRef = UiId | SignalId | ToneRef | EmitId;

/** Color family: for counting hue families (ui.* and emit.* are not counted). */
export function familyOf(ref: ColorRef): string | null {
  if (ref.startsWith("ui.") || ref.startsWith("emit.")) return null;
  if (ref.startsWith("signal.")) return ref;
  return ref.split(".")[0] ?? null;
}

export function resolve(ref: ColorRef): string {
  const [g, k] = ref.split(".") as [string, string];
  if (g === "ui") return UI[k as keyof typeof UI];
  if (g === "signal") return SIGNAL[k as keyof typeof SIGNAL];
  if (g === "emit") return EMIT[k as keyof typeof EMIT];
  const tone = TONES[g as ToneId];
  const v = tone[Number(k) - 1];
  if (!tone || v === undefined) throw new Error(`bilinmeyen renk: ${ref}`);
  return v;
}

/** Two-tone fill triple: base, shadow, rim light. */
export interface Ramp {
  main: string;
  shade: string;
  rim: string;
  family: string | null;
  refs: ColorRef[];
}

export type RampRef =
  | { tone: ToneId; v?: 1 | 2 | 3 }
  | { signal: keyof typeof SIGNAL }
  | { ui: "paper" | "line" | "ink" | "ink_soft" | "accent" | "cream" }
  | { emit: keyof typeof EMIT };

export function ramp(r: RampRef): Ramp {
  if ("tone" in r) {
    const v = r.v ?? 2;
    const t = TONES[r.tone];
    const main = t[v - 1] as string;
    const shade = t[v] as string;
    const rim = v === 1 ? UI.paper : (t[v - 2] as string);
    return { main, shade, rim, family: r.tone, refs: [`${r.tone}.${v}` as ToneRef] };
  }
  if ("signal" in r) {
    const c = SIGNAL[r.signal];
    return { main: c, shade: shiftL(c, -9), rim: shiftL(c, 14), family: `signal.${r.signal}`, refs: [`signal.${r.signal}`] };
  }
  if ("emit" in r) {
    const e = EMIT[r.emit];
    return { main: e, shade: shiftL(e, -8), rim: UI.paper, family: null, refs: [`emit.${r.emit}`] };
  }
  const c = UI[r.ui];
  if (r.ui === "paper" || r.ui === "cream") {
    return { main: c, shade: TONES.pebble[0], rim: UI.paper, family: null, refs: [`ui.${r.ui}`] };
  }
  if (r.ui === "accent") {
    return { main: c, shade: TONES.coral[3], rim: TONES.coral[1], family: null, refs: ["ui.accent"] };
  }
  return { main: c, shade: shiftL(c, -7), rim: shiftL(c, 10), family: null, refs: [`ui.${r.ui}`] };
}
