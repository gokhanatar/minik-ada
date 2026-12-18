/**
 * App port for the island/world tool panels (docs/66 İP-13). The UI knows no content IDs:
 * the game feature opens the panel with `open(id, { port })`; the port only emits data (views) and
 * receives actions. The same shape is built structurally on the `apps/game/src/features/*` side.
 */

export interface Subscribable<S> {
  /** The subscriber immediately receives the current view; the returned function unsubscribes. */
  subscribe(fn: (s: S) => void): () => void;
}

// --- Terrain brushes (docs/17 §3.6) ---

export type TerrainToolId = "paint" | "path" | "erase" | "raise" | "lower" | "flatten" | "water" | "land";

export interface TerrainToolView {
  id: TerrainToolId;
  icon: string;
  /** The Island Level that unlocks it, if locked. */
  locked: boolean;
  need: number;
}

export interface TerrainPaintView {
  ix: number;
  /** CSS color (palette). */
  color: string;
  labelKey: string;
}

export interface TerrainView {
  tool: TerrainToolId;
  size: number;
  sizes: readonly number[];
  paint: number;
  tools: readonly TerrainToolView[];
  paints: readonly TerrainPaintView[];
  /** Main reason for the cells skipped in the last stroke (pictogram), null if none. */
  skipped: string | null;
  /** Whether a stroke is in progress (indicator). */
  stroking: boolean;
}

export interface TerrainPort extends Subscribable<TerrainView> {
  setTool(id: TerrainToolId): void;
  setSize(n: number): void;
  setPaint(ix: number): void;
  exit(): void;
}

// --- Parcel unlock card (docs/09 §3.5) ---

export interface ParcelCostLine {
  id: string;
  need: number;
  have: number;
}

export interface ParcelCardView {
  px: number;
  pz: number;
  cost: readonly ParcelCostLine[];
  /** Required Island Level and the player's level. */
  as: number;
  level: number;
  /** Pending milestone (if any). */
  milestone: string | null;
  discovery: string | null;
  /** Whether all requirements are met. */
  ready: boolean;
  /** Unlock result: error code (pictogram) or null. */
  error: string | null;
}

export interface ParcelPort extends Subscribable<ParcelCardView> {
  confirm(): void;
  cancel(): void;
}

// --- Exploration reward (docs/09 §3.8) ---

export interface RewardView {
  kind: string;
  items: readonly ParcelCostLine[];
}

// --- Sky Dial (docs/08 §3.12) ---

export type SkyPhaseChoice = "auto" | "sunrise" | "day" | "sunset" | "night";
export type SkyWeatherChoice = "auto" | "clear" | "rain" | "fog" | "snow";

export interface SkyDialView {
  phase: SkyPhaseChoice;
  weather: SkyWeatherChoice;
  /** Current (natural or selected) phase and weather. */
  nowPhase: string;
  nowWeather: string;
  phaseOpen: boolean;
  weathers: readonly string[];
}

export interface SkyPort extends Subscribable<SkyDialView> {
  setPhase(p: SkyPhaseChoice): void;
  setWeather(w: SkyWeatherChoice): void;
}

/** Port from the panel argument (defensive: with a wrong argument the panel is drawn empty). */
export function portOf<P>(args: Readonly<Record<string, unknown>>): P | null {
  const p = args["port"];
  return typeof p === "object" && p !== null && typeof (p as { subscribe?: unknown }).subscribe === "function" ? (p as P) : null;
}
