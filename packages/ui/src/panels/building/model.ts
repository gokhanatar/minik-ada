import type { UiCommand } from "../../types";

/**
 * Building panel contract (docs/66 İP-07, docs/10 §3.7, docs/11 §3.5-3.6, docs/22 §3.4, docs/65 §3.7).
 * The UI knows no content IDs or rules: the game feature (`apps/game/src/features/buildings`) computes the
 * view from the save and passes it to the panel as `source`. Panel actions are the `building.*`, `craft.make`,
 * `research.unlock` and `market.*` commands (controller `dispatch`); world actions (ghost preview, camera,
 * placement) are methods of the source. Dots/jars are shown instead of numbers.
 */

export const BUILDING_PANEL_ID = "building";

/** Cost row: the ID comes from the catalog (resource/currency icon), `have` is what you have. */
export interface NeedLine {
  id: string;
  kind: "coin" | "inspire" | "material";
  need: number;
  have: number;
}

/** Building action: a lexicon entry unlocked by a level key (`unlocks[kind=action]`). */
export interface ActionEntry {
  key: string;
  /** Unlocking level (if locked, a faded silhouette + this level's dot). */
  level: number;
  open: boolean;
}

/** Missing requirement (docs/11 §3.5 MISSING): AS badge + remaining Liveliness bar, research, building level. */
export type Gate =
  | { kind: "as"; need: number; have: number; fill: number }
  /** `library`: definition ID of the research building (tapping opens its panel); null if missing. */
  | { kind: "research"; done: boolean; library: string | null }
  | { kind: "building"; id: string; nameKey: string; level: number; have: number }
  | { kind: "library"; need: number; have: number }
  | { kind: "node"; id: string; nameKey: string }
  | { kind: "other" };

export interface SpecOption {
  key: string;
  nameKey: string;
  /** Actions specific to this specialty (the action part of the `<specialty>.<action>` prefix). */
  actions: string[];
  /** Switch cost (Coins only, no materials). */
  switchCost: NeedLine[];
  current: boolean;
}

export interface CapacityChange {
  key: string;
  from: number;
  to: number;
}

export interface UpgradeView {
  to: number;
  /** All requirements are met and (if L4) a specialty is either not required or selectable. */
  ready: boolean;
  cost: NeedLine[];
  gates: Gate[];
  newActions: string[];
  capacity: CapacityChange[];
  needsSpec: boolean;
  specs: SpecOption[];
}

export interface SkinOption {
  /** null = default skin. */
  id: string | null;
  nameKey: string;
  current: boolean;
}

export type CraftState = "ok" | "poor" | "locked";

export interface CraftRecipe {
  id: string;
  nameKey: string;
  /** Output ID (for the thumbnail and placement). */
  out: string;
  outKind: "placeable" | "cpart" | "resource";
  outN: number;
  state: CraftState;
  /** Learned after the first production (the Inspiration cost is paid once). */
  known: boolean;
  inputs: NeedLine[];
  coin: NeedLine | null;
  inspire: NeedLine | null;
  /** Max amount that can be made (for the 1 / 5 / max selector). */
  maxQty: number;
  /** Ready copies (items ready to place). */
  copies: number;
  storageFull: boolean;
  /** If locked, the unlocking station level (0: no level lock). */
  needLevel: number;
}

export interface CraftView {
  stationLevel: number;
  recipes: CraftRecipe[];
}

export type NodeState = "done" | "open" | "poor" | "locked";

export interface ResearchNode {
  id: string;
  nameKey: string;
  branch: string;
  tier: number;
  state: NodeState;
  cost: number;
  /** Types of things unlocked (for the pictured preview). */
  unlocks: { kind: string; key: string }[];
  /** Missing requirements if locked. */
  gates: Gate[];
  requires: string[];
}

export interface ResearchView {
  inspire: { have: number; cap: number };
  libraryTier: number;
  branches: { id: string; nodes: ResearchNode[] }[];
}

export interface SellRow {
  id: string;
  have: number;
  unit: number;
  processed: boolean;
}

export interface ShelfRow {
  id: string;
  left: number;
  unit: number;
  have: number;
  affordable: boolean;
}

export interface TraderRow {
  id: string;
  out: string;
  nameKey: string;
  price: number;
  sold: boolean;
  affordable: boolean;
}

export interface MarketView {
  coin: number;
  sell: SellRow[] | null;
  order: ShelfRow[] | null;
  trader: TraderRow[] | null;
}

export interface BuildingView {
  uid: number;
  id: string;
  nameKey: string;
  level: number;
  maxLevel: number;
  spec: { key: string; nameKey: string } | null;
  /** The building is not on the island (stored): cannot be upgraded. */
  stored: boolean;
  actions: ActionEntry[];
  upgrade: UpgradeView | null;
  /** Specialty switch options after L4. */
  specs: SpecOption[];
  skins: SkinOption[];
  craft: CraftView | null;
  research: ResearchView | null;
  market: MarketView | null;
}

export type SubView = "home" | "upgrade" | "craft" | "research" | "market" | "skin";

/** Result of an action button (docs/66 İP-18): open a sub-screen, done (panel closed / world action started) or failed. */
export type ActionOutcome = { kind: "view"; view: SubView | "specialize" } | { kind: "done" } | { kind: "fail" };

/** Panel -> world bridge; implemented by the game feature. */
export interface BuildingSource {
  view(): BuildingView | null;
  subscribe(fn: (v: BuildingView | null) => void): () => void;
  /** Ghost silhouette of the new level over the building (`spec`: L4 specialty candidate). */
  previewUpgrade(spec: string | null): void;
  endPreview(): void;
  /** The camera goes to where the missing resource can be found; false if not found. */
  focusSource(resId: string): boolean;
  /** Closes the panel and puts the ghost in hand (craft product, ready copy). */
  place(ref: string): void;
  /** Opens another building's panel (such as Library research). ID: the building definition. */
  openBuilding(id: string, view?: SubView): void;
  /** Action strip button: the game feature binds the key to a panel/activity (apps/game buildings/actions.ts). */
  runAction(key: string): ActionOutcome;
  /** Workshop: opens the Creation editor (docs/66 İP-10); the button is hidden if missing. */
  openEditor?(): void;
}

export function isBuildingSource(v: unknown): v is BuildingSource {
  const s = v as Partial<BuildingSource> | null | undefined;
  return !!s && typeof s.view === "function" && typeof s.subscribe === "function" && typeof s.previewUpgrade === "function" && typeof s.place === "function";
}

// --- commands ----------------------------------------------------------------------

export const upgradeCmd = (id: string, expectedLevel: number, spec?: string | null): UiCommand => ({
  type: "building.upgrade",
  payload: spec ? { id, expectedLevel, spec } : { id, expectedLevel },
});
export const specializeCmd = (id: string, spec: string): UiCommand => ({ type: "building.specialize", payload: { id, spec } });
export const skinCmd = (id: string, skin: string | null): UiCommand => ({ type: "building.setSkin", payload: { id, skin } });
export const craftCmd = (recipe: string, qty: number): UiCommand => ({ type: "craft.make", payload: { recipe, qty } });
export const researchCmd = (id: string): UiCommand => ({ type: "research.unlock", payload: { id } });
export const sellCmd = (id: string, n: number): UiCommand => ({ type: "market.sell", payload: { id, n } });
export const buyCmd = (id: string, n: number): UiCommand => ({ type: "market.buy", payload: { id, n } });

// --- pure helpers ---------------------------------------------------------------

/** Dots instead of numbers: at most `cap` dots, more is scaled proportionally (at least 1 filled dot; all filled if complete). */
export function pips(have: number, need: number, cap = 8): { total: number; filled: number } {
  const total = Math.max(1, Math.min(cap, need));
  if (need <= 0) return { total, filled: total };
  if (have >= need) return { total, filled: total };
  if (have <= 0) return { total, filled: 0 };
  return { total, filled: Math.max(1, Math.min(total - 1, Math.floor((have * total) / need))) };
}

/** Whether the cost row is satisfied. */
export const covered = (c: NeedLine): boolean => c.have >= c.need;

/** The sub-screen an action key opens (info icon only if none). */
export function actionTarget(key: string): "specialize" | "skin" | null {
  if (key === "specialize") return "specialize" as const;
  if (key === "skin_apply") return "skin" as const;
  return null;
}

/** Pictogram of the action key (its family only; the name is in the `ui.building.action.<key>` label). */
export function actionGlyph(key: string): string {
  if (key === "craft" || key === "make_glass") return "craft";
  if (key === "research" || key === "read" || key === "story_listen" || key === "idea_card" || key === "own_book" || key === "map_view" || key === "read_together") return "research";
  if (key === "sell_surplus" || key === "buy_from_trader" || key === "place_order" || key === "trade" || key === "buy_antiques" || key === "market_day") return "market";
  if (key === "skin_apply") return "skin";
  if (key === "specialize") return "specialize";
  return "sparkle";
}

/** A specialty-prefixed action (`carpenter.carve_parts`) is split; spec is null if unprefixed. */
export function splitAction(key: string): { spec: string | null; action: string } {
  const i = key.indexOf(".");
  return i < 0 ? { spec: null, action: key } : { spec: key.slice(0, i), action: key.slice(i + 1) };
}

/** Even if the upgrade is not ready, the confirm button stays tappable; sleep state: not enough. */
export function upgradeBlocked(u: UpgradeView, chosenSpec: string | null): "gates" | "cost" | "spec" | null {
  if (u.gates.length) return "gates";
  if (u.cost.some((c) => !covered(c))) return "cost";
  if (u.needsSpec && !chosenSpec) return "spec";
  return null;
}

/** The first missing material/currency (for the camera); null if none. */
export function firstMissing(lines: readonly NeedLine[]): NeedLine | null {
  return lines.find((c) => !covered(c)) ?? null;
}
