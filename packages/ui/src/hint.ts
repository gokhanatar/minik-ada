/**
 * Tutorial hint contract (docs/61 §3.1-3.2, docs/66 İP-14). The layer only draws this view: the target's
 * screen point and which stage is shown come from the game feature.
 * There is no text (K18): the finger ghost, the ring and the pictograms are shapes.
 */

export interface HintPoint {
  /** CSS pixels, relative to the viewport. */
  x: number;
  y: number;
}

export type HintFinger = "tap" | "drag" | "pinch";

export interface HintView {
  /** Screen point of the target; without it, the finger and ring are not drawn. */
  at: HintPoint | null;
  /** Drag target (`finger: "drag"`). */
  to: HintPoint | null;
  /** Stage 1: the finger ghost shows the gesture in a loop. */
  finger: HintFinger | null;
  /** Stage 0: a soft ring at the base of the target. */
  ring: boolean;
  /** Stage 4: the "do it for me" pictogram (the character's hand + the object). */
  doIt: boolean;
  /** Stage 3: the skip icon bounces once. */
  skipBounce: boolean;
  /** Whether the skip button is visible (there is an active step). */
  skip: boolean;
  /** Increments when the step or stage changes; animations restart. */
  key: number;
}

export const NO_HINT: HintView = { at: null, to: null, finger: null, ring: false, doIt: false, skipBounce: false, skip: false, key: 0 };

/** Panel argument `source` (the source pattern of the world/book features). */
export interface HintSource {
  view(): HintView;
  subscribe(fn: () => void): () => void;
  /** `all: false` skips the active step; `true` is a 1 s press-and-hold: all tutorial hints go silent. */
  skip(all: boolean): void;
  /** "Do it for me" was tapped. */
  doIt(): void;
}

/** "Skip all" press-and-hold duration (`tut.skip_all.hold_ms`, docs/61 §8). */
export const SKIP_ALL_HOLD_MS = 1000;
