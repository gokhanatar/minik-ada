import type { Subscribable } from "../terrain/port";

/**
 * Minigame panel gate (docs/66 İP-19). The UI knows no content IDs: the game feature opens the panel with
 * `open("minigame", { port })`; the port only emits views and receives taps.
 * No view has a time limit, countdown, score or penalty (K15): every tap moves things forward.
 */

export type GamePhase = "sunrise" | "day" | "sunset" | "night";
export type GameWeather = "clear" | "rain" | "snow" | "fog";

/** The found entry: icon ID and localized name (secondary label). */
export interface FoundView {
  icon: string;
  name: string;
  isNew: boolean;
}

export interface FishingView {
  kind: "fish" | "shell";
  /** Tap step: 0 cast, 1 reel, 2 lift. `result` is filled when the outcome arrives. */
  stage: 0 | 1 | 2;
  steps: number;
  phase: GamePhase;
  weather: GameWeather;
  found: number;
  total: number;
  result: FoundView | null;
}

export interface RhythmView {
  kind: "rhythm" | "pads";
  /** Target pad sequence (empty in pads mode). */
  pattern: readonly number[];
  /** Index of the next target; pattern.length when the pattern is done. */
  step: number;
  /** Last tapped pad (-1 none): the pad glows briefly (animation class, not a timer). */
  lastPad: number;
  tapCount: number;
  record: FoundView | null;
  recordsFound: number;
  recordsTotal: number;
}

export interface StudioChoice {
  ix: number;
  icon: string;
  open: boolean;
  labelKey: string;
}

export interface StudioView {
  kind: "studio";
  base: number;
  zone: number;
  phase: boolean;
  event: boolean;
  bases: readonly StudioChoice[];
  zones: readonly StudioChoice[];
  recordsFound: number;
  recordsTotal: number;
}

export type MinigameView = FishingView | RhythmView | StudioView;

export interface MinigamePort extends Subscribable<MinigameView> {
  /** Fishing/shell: the next calm tap. */
  tap(): void;
  /** Rhythm: pad (0..4) is played. */
  pad(i: number): void;
  drum(): void;
  /** A new round after the result. */
  again(): void;
  pickBase(ix: number): void;
  pickZone(ix: number): void;
  setLayer(which: "phase" | "event", on: boolean): void;
  /** Opens the Notebook collection tab. */
  openCollection(): void;
}

export function isMinigamePort(p: unknown): p is MinigamePort {
  return typeof p === "object" && p !== null && typeof (p as { subscribe?: unknown }).subscribe === "function" && typeof (p as { again?: unknown }).again === "function";
}
