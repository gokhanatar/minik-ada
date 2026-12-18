/**
 * Creation editor (Easy Build) contract (docs/66 İP-10, docs/14 §3.3, §3.13–3.15). The UI knows no content
 * IDs or core rules: the game feature (`apps/game/src/features/editor`) opens the panel with
 * `open("editor", { port })`; the port only emits views and receives actions. The scene and commands live
 * on the game side; the panel only draws the buttons, the shelf, the jar and the emblem picker.
 */

import type { CameraOp } from "../../types";

export const EDITOR_PANEL_ID = "editor";

export interface Subscribable<S> {
  /** The subscriber immediately receives the current view; the returned function unsubscribes. */
  subscribe(fn: (s: S) => void): () => void;
}

/** Part shelf tile (Easy Build: large preset sizes). `ref` is only for the thumbnail. */
export interface ShelfItem {
  key: string;
  ref: string;
  nameKey: string;
}

/** Inspiration card: color x part x theme (docs/14 §3.13); no score, no validation. */
export interface IdeaCard {
  /** Palette hue 0..11. */
  tone: number;
  /** Shelf key. */
  part: string;
  /** Theme pictogram (a `PICTOGRAMS` name). */
  topic: string;
}

export type FinishBlock = "empty" | "orphan";
export type DragKind = "none" | "new" | "move";
export type SnapHint = "none" | "socket" | "grid";

export interface EditorView {
  shelf: readonly ShelfItem[];
  parts: number;
  max: number;
  selected: boolean;
  /** Color index of the selected part (palette hue * 4 + value - 1). */
  color: number | null;
  canUndo: boolean;
  canRedo: boolean;
  /** Number of unsupported (purple) parts. */
  orphans: number;
  canFinish: boolean;
  /** Free Workshop session (docs/24 §3.2 rule 7): the panel draws a visual marker; Finish gives no reward. */
  free?: boolean;
  blocked: FinishBlock | null;
  drag: DragKind;
  snap: SnapHint;
  /** Increments on every rejection/"does not fit" event (the panel plays a short shake). */
  nudge: number;
  idea: IdeaCard | null;
  /** Emblem suggestion (3 pictogram IDs). */
  suggest: readonly [string, string, string];
}

export type DragPhase = "start" | "move" | "end" | "cancel";

export interface EditorPort extends Subscribable<EditorView> {
  /** Tapping a shelf tile: the part attaches to a suitable socket. */
  tapShelf(key: string): void;
  /** Dragging a shelf tile (screen point, CSS px). */
  dragShelf(key: string, phase: DragPhase, x: number, y: number): void;
  rotate(): void;
  remove(): void;
  paint(color: number): void;
  undo(): void;
  redo(): void;
  idea(): void;
  /** Drops unsupported parts straight down to the ground. */
  dropToGround(): void;
  /** Adds a support under the lowest unsupported part. */
  addSupport(): void;
  /** Finish: emblem (null = automatic suggestion) -> naming -> baking -> ghost on the island. */
  finish(emblem: readonly [string, string, string] | null): void;
  /** Back: asks nothing, deletes nothing (the draft is kept). */
  leave(): void;
  /** Free/Master tool bridge (`panels/editor-tools`, `ToolsPort`); plugged in by the game feature, passed through by the UI. */
  tools?: unknown;
  /** Camera buttons (rotate, zoom, tilt, focus on part); a fallback for gestures. */
  camera?(op: CameraOp): void;
}

export function editorPortOf(args: Readonly<Record<string, unknown>>): EditorPort | null {
  const p = args["port"];
  const f = p as { subscribe?: unknown; tapShelf?: unknown } | null;
  return typeof p === "object" && p !== null && typeof f?.subscribe === "function" && typeof f?.tapShelf === "function" ? (p as EditorPort) : null;
}

// --- Palette -------------------------------------------------------------------------

/** Easy Build palette strip: 12 hues, main value (ColorIx = hue * 4 + value - 1, value 2). */
export const TONE_COUNT = 12;
export const toneColorIx = (tone: number): number => tone * 4 + 1;
export const toneOfColorIx = (ix: number): number => Math.floor(ix / 4);

// --- Budget jar ----------------------------------------------------------------

export type JarState = "calm" | "warn" | "full";

/** Jar fill level 0..1 and state: yellow at 90%, full at 100% (docs/14 §3.15). */
export function jarOf(parts: number, max: number): { fill: number; state: JarState } {
  const m = Math.max(1, max);
  const fill = Math.max(0, Math.min(1, parts / m));
  return { fill, state: parts >= m ? "full" : parts * 10 >= m * 9 ? "warn" : "calm" };
}

// --- Emblem pictograms (3 slots + category strip, docs/14 §3.14) ------------------

export interface PictCategory {
  id: string;
  items: readonly string[];
}

/** 1.0 core lexicon: 8 categories x 3 pictograms (grows to 96 in a content wave). */
export const PICT_CATEGORIES: readonly PictCategory[] = [
  { id: "nature", items: ["sun", "tree", "flower"] },
  { id: "water", items: ["wave", "fish", "boat"] },
  { id: "sky", items: ["cloud", "star", "moon"] },
  { id: "build", items: ["house", "tower", "bridge"] },
  { id: "animal", items: ["bird", "cat", "butterfly"] },
  { id: "food", items: ["apple", "cake", "carrot"] },
  { id: "play", items: ["ball", "kite", "drum"] },
  { id: "feel", items: ["heart", "smile", "spark"] },
];

export const PICTOGRAMS: readonly string[] = PICT_CATEGORIES.flatMap((c) => c.items);

/** Emblem ID (core only expects the `emb.` prefix; the IDs are UI data, not content). */
export const emblemId = (name: string): string => {
  const cat = PICT_CATEGORIES.find((c) => c.items.includes(name));
  return `emb.${cat?.id ?? "nature"}.${name}_01`;
};

export const pictOfEmblem = (id: string): string | null => {
  const m = /^emb\.[a-z]+\.([a-z]+)_01$/.exec(id);
  return m && PICTOGRAMS.includes(m[1]!) ? m[1]! : null;
};

export const NO_EMBLEM: readonly [string, string, string] = ["sun", "tree", "flower"];
