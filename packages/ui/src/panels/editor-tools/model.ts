/**
 * Free and Master tools contract (docs/66 İP-11, docs/14 §3.3-3.10). The UI knows no content IDs or core
 * rules: the game feature (`apps/game/src/features/editor-tools`) plugs a `ToolsPort` into the
 * `EditorPort.tools` field; the panel only draws buttons, pages and thumbnails. No tool requires text:
 * every button's label is an `aria-label`, the meaning is in the pictogram.
 */

export type Tier = "easy" | "free" | "master";
export type Axis = "x" | "y" | "z";
export type ScaleAxis = "all" | Axis;
export type MotionKind = "spin" | "sway" | "bounce" | "blink" | "toggle";

/** Toolbar buttons; `advanced` lives in the Master drawer (visible only at the Master tier). */
export type ToolId = "move" | "rotate" | "scale" | "copy" | "mirror" | "group" | "color" | "pattern" | "shape" | "animate" | "image" | "plans" | "mine" | "sym" | "cut" | "modules";

export const FREE_TOOLS: readonly ToolId[] = ["move", "rotate", "scale", "copy", "mirror", "group", "color", "pattern", "shape", "animate", "image", "plans", "mine"];
export const MASTER_TOOLS: readonly ToolId[] = ["sym", "cut", "modules"];

/** Tools visible at a tier: Easy shows none of them (the 6-button bar is kept). */
export function toolsOfTier(tier: Tier): readonly ToolId[] {
  return tier === "easy" ? [] : tier === "free" ? FREE_TOOLS : [...FREE_TOOLS, ...MASTER_TOOLS];
}

/** Tools that stay open open a page; these tools are instant actions (they open no page). */
export const INSTANT_TOOLS: readonly ToolId[] = ["copy"];

/** Position steps (U): Free 4 and 16, Master also a fine 1. */
export const STEPS: Readonly<Record<Tier, readonly number[]>> = { easy: [16], free: [4, 16], master: [1, 4, 16] };
/** Rotation steps (degrees): Free 90/45/15, Master also 1 degree. */
export const YAW_STEPS: Readonly<Record<Tier, readonly number[]>> = { easy: [90], free: [90, 45, 15], master: [90, 45, 15, 1] };

export interface HandleView {
  id: string;
  /** Pictogram: length, width, height, round, taper, pitch, span, steps, bend, bulge, radius, arc, thick, count. */
  kind: string;
  /** Fill level in the 0..1 range. */
  fill: number;
  canDown: boolean;
  canUp: boolean;
}

export interface ListItem {
  id: number;
  /** Creation ref for the thumbnail (`-<id>`); pictogram if missing. */
  thumbRef: string;
  /** Emblem pictograms (at most 3). */
  emblem: readonly string[];
}

/** Part pattern (docs/14 §3.7): kind 1 stripes, 2 dots, 3 checks, 4 waves; size 1..4; angle x 45 degrees. */
export interface PatternView {
  kind: number;
  ch: number;
  color: number;
  size: number;
  angle: number;
}

export const PATTERN_KINDS: readonly number[] = [1, 2, 3, 4];

export interface ToolsView {
  tier: Tier;
  /** Number of parts in the active target (multi-selection, group or single part). */
  targets: number;
  single: boolean;
  multiMode: boolean;
  multiCount: number;
  canGroup: boolean;
  canUngroup: boolean;
  step: number;
  yawStep: number;
  scaleAxis: ScaleAxis;
  /** Scale class: FREE per axis, LIMITED uniform, FIXED off (preset size). */
  scaleClass: "FREE" | "LIMITED" | "FIXED" | null;
  channels: number;
  channel: number;
  /** Color of the selected part (per channel). */
  colors: readonly number[];
  dropper: boolean;
  /** Working palette (at most 8 colors) and saved palettes. */
  mine: readonly number[];
  saved: readonly (readonly number[])[];
  handles: readonly HandleView[];
  /** Which motions are attached. */
  motions: readonly MotionKind[];
  /** Speed and amplitude of the attached motion (1..3); 0 if no motion. */
  motionSpeed: number;
  motionAmp: number;
  movingCount: number;
  movingMax: number;
  /** Whether a pattern can be applied to the selected part, and its current pattern. */
  canPattern: boolean;
  pattern: PatternView | null;
  canPrint: boolean;
  /** Whether the selected part has a print (the thumbnail is drawn in the UI from the `print` pixel array). */
  print: Int16Array | null;
  sym: "off" | "x" | "z";
  /** Floor cutaway 0..100; 100 = no cutaway. */
  cut: number;
  plans: readonly ListItem[];
  creations: readonly ListItem[];
  /** Blueprint shelf fill level. */
  planSlots: number;
  planMax: number;
  canSavePlan: boolean;
}

export interface ToolsPort {
  subscribe(fn: (v: ToolsView) => void): () => void;
  setTier(t: Tier): void;
  // Position, rotation, scale
  setStep(n: number): void;
  nudge(axis: Axis, dir: 1 | -1): void;
  setYawStep(n: number): void;
  rotate(dir: 1 | -1): void;
  setScaleAxis(a: ScaleAxis): void;
  scale(dir: 1 | -1): void;
  // Duplicate, mirror, group
  duplicate(): void;
  mirror(axis: "x" | "z", copy: boolean): void;
  setMulti(on: boolean): void;
  clearMulti(): void;
  group(): void;
  ungroup(): void;
  // Color
  paint(color: number): void;
  setChannel(ch: number): void;
  setDropper(on: boolean): void;
  mineAdd(color: number): void;
  mineRemove(i: number): void;
  savePalette(): void;
  loadPalette(i: number): void;
  deletePalette(i: number): void;
  // Shape
  handle(id: string, dir: 1 | -1): void;
  // Animate
  toggleMotion(kind: MotionKind): void;
  setMotionParam(which: "speed" | "amp", dir: 1 | -1): void;
  // Pattern
  setPattern(patch: Partial<PatternView> | null): void;
  patternStep(which: "size" | "angle" | "ch", dir: 1 | -1): void;
  // Picture
  openBoard(): void;
  removePrint(): void;
  // Master
  setSym(m: "off" | "x" | "z"): void;
  setCut(pct: number): void;
  // Shelves
  savePlan(): void;
  buildPlan(id: number): void;
  deletePlan(id: number): void;
  openCreation(id: number): void;
  addModule(id: number): void;
}

export function toolsPortOf(x: unknown): ToolsPort | null {
  const p = x as { subscribe?: unknown; setTier?: unknown } | null | undefined;
  return typeof p === "object" && p !== null && typeof p.subscribe === "function" && typeof p.setTier === "function" ? (x as ToolsPort) : null;
}

// --- Drawing Board -------------------------------------------------------------------

export const BOARD_PANEL_ID = "editor.board";
export const BOARD_SIZE = 64;
export type BoardTool = "brush" | "eraser" | "fill" | "stamp";

export interface BoardView {
  /** 64x64, -1 transparent, otherwise a palette color (ColorIx). */
  pixels: Int16Array;
  color: number;
  tool: BoardTool;
  /** Brush/eraser/stamp size 0..2. */
  size: number;
  stamp: number;
  stampCount: number;
  sym: 0 | 1 | 2 | 3;
  canUndo: boolean;
  usedColors: number;
  maxColors: number;
  /** Pixels-changed counter (the canvas is redrawn). */
  rev: number;
}

export interface BoardPort {
  subscribe(fn: (v: BoardView) => void): () => void;
  setTool(t: BoardTool): void;
  setColor(c: number): void;
  setSize(n: number): void;
  setStamp(n: number): void;
  setSym(s: 0 | 1 | 2 | 3): void;
  /** Stroke: canvas points (0..63); `end` finishes the stroke. */
  stroke(points: ReadonlyArray<readonly [number, number]>, end: boolean): void;
  undo(): void;
  clear(): void;
  /** OK: the drawing is saved and printed onto the part. */
  confirm(): void;
  /** Cancel: nothing is saved. */
  cancel(): void;
}

export function boardPortOf(args: Readonly<Record<string, unknown>>): BoardPort | null {
  const p = args["port"] as { subscribe?: unknown; confirm?: unknown } | null | undefined;
  return typeof p === "object" && p !== null && typeof p.subscribe === "function" && typeof p.confirm === "function" ? (p as unknown as BoardPort) : null;
}

/** Hue order/value for a palette color (ColorIx = hue * 4 + value - 1); the CSS color comes from `TONES` on the UI side. */
export const toneOf = (ix: number): number => Math.floor(ix / 4) % 12;
export const valueOf = (ix: number): number => ix % 4;

/** Fill ratio (handle bar). */
export const fillOf = (value: number, min: number, max: number): number => (max <= min ? 1 : Math.max(0, Math.min(1, (value - min) / (max - min))));

/** Pictogram name from the handle type (an unknown type falls back to "length"). */
export const HANDLE_KINDS: readonly string[] = ["length", "width", "height", "round", "taper", "pitch", "span", "steps", "bend", "bulge", "radius", "arc", "thick", "count"];
export const handleGlyph = (kind: string): string => (HANDLE_KINDS.includes(kind) ? kind : "length");

/** Animate tiles (order). */
export const MOTIONS_ALL: readonly MotionKind[] = ["spin", "sway", "bounce", "blink", "toggle"];
