import type { UiCommand } from "../../types";

/**
 * Notebook panel contract (docs/66 İP-12, docs/26, docs/27). The UI knows no content IDs: the game
 * feature (`apps/game/src/features/book`) computes the view from the save and provides it via `BookSource`;
 * the panel only draws the data and sends actions through the general command gate (`controller.dispatch`).
 * Every goal is told with a picture: `ref` (content ID, thumbnail / catalog icon) or
 * `action` (goal type, action icon).
 */

export interface PicView {
  /** Content ID; for the thumbnail or catalog icon. */
  ref: string | null;
  /** Goal type (`place`, `craft`...); the action icon if `ref` cannot be drawn. */
  action: string;
}

export interface RewardView {
  ref: string;
  /** 0 = a single item (recipe, cosmetic); otherwise an amount. */
  n: number;
  kind: string;
}

export interface QuestRowView extends PicView {
  n: number;
  of: number;
}

export type QuestStatus = "active" | "claimable";

export interface QuestCardView {
  id: string;
  nameKey: string;
  kind: string;
  status: QuestStatus;
  step: number;
  steps: number;
  n: number;
  of: number;
  rows: readonly QuestRowView[];
  pinned: boolean;
  hidden: boolean;
  /** Only the creative suggestion and the daily ones can be hidden (docs/27 §3.1). */
  canHide: boolean;
  target: PicView;
  rewards: readonly RewardView[];
}

export interface DailyOfferView {
  id: string;
  nameKey: string;
  taken: boolean;
  target: PicView;
  rewards: readonly RewardView[];
}

export interface PageSlotView {
  ref: string;
  found: boolean;
}

export interface PageView {
  id: string;
  nameKey: string;
  found: number;
  total: number;
  complete: boolean;
  claimed: boolean;
  claimable: boolean;
  slots: readonly PageSlotView[];
  rewards: readonly RewardView[];
}

export interface CategoryView {
  kind: string;
  found: number;
  total: number;
  pages: readonly PageView[];
}

export interface AchievementView {
  id: string;
  nameKey: string;
  type: string;
  count: number;
  claimed: number;
  reached: number;
  next: number | null;
  tiers: readonly { at: number; inci: number }[];
}

export interface PortfolioView {
  finished: number;
  count: number;
  /** Stamps reached (no reward). */
  stamps: readonly number[];
  /** All stamp thresholds (dim ones are shown too). */
  marks: readonly number[];
}

export interface BookView {
  /** The single dot on the Notebook button: a claimable page or achievement tier. */
  dot: boolean;
  quests: readonly QuestCardView[];
  /** The daily "what should I do today?" shelf; null before AS 6. */
  daily: readonly DailyOfferView[] | null;
  doneCount: number;
  categories: readonly CategoryView[];
  achievements: readonly AchievementView[];
  portfolio: PortfolioView;
}

export const EMPTY_BOOK: BookView = {
  dot: false,
  quests: [],
  daily: null,
  doneCount: 0,
  categories: [],
  achievements: [],
  portfolio: { finished: 0, count: 0, stamps: [], marks: [] },
};

export interface BookSource {
  view(): BookView;
  /** Called when the view changes; the returned function unsubscribes. */
  subscribe(fn: () => void): () => void;
}

export function isBookSource(x: unknown): x is BookSource {
  return typeof x === "object" && x !== null && typeof (x as BookSource).view === "function" && typeof (x as BookSource).subscribe === "function";
}

export type BookTab = "quests" | "collection" | "achievements";
export const BOOK_TABS: readonly BookTab[] = ["quests", "collection", "achievements"];

// --- Commands (panel actions) ---
export const claimQuestCmd = (quest: string): UiCommand => ({ type: "quest.claim", payload: { quest } });
export const pinQuestCmd = (quest: string | null): UiCommand => ({ type: "quest.pin", payload: { quest } });
export const hideQuestCmd = (quest: string, hidden: boolean): UiCommand => ({ type: "quest.hide", payload: { quest, hidden } });
export const takeDailyCmd = (quest: string): UiCommand => ({ type: "quest.takeDaily", payload: { quest } });
export const claimPageCmd = (page: string): UiCommand => ({ type: "collection.claimPage", payload: { page } });
export const claimAchievementCmd = (id: string): UiCommand => ({ type: "collection.claimAchievement", payload: { id } });

/** Non-integer ratio for the progress ring (drawing only; not state). */
export function ratio(n: number, of: number): number {
  return of <= 0 ? 0 : Math.min(1, Math.max(0, n / of));
}

/** Count dots if the goal is 1-5, null if larger (ring + number only; plan §5.4). */
export function dots(of: number): number | null {
  return of >= 1 && of <= 5 ? of : null;
}

/** Sticker grid columns on the page: 4 columns on a narrow screen for up to 24 slots. */
export function gridCols(total: number): number {
  return total <= 8 ? 4 : total <= 12 ? 4 : 6;
}

/** Category tab order: fixed to the order on the cover page (docs/26 §3.1). */
export const CATEGORY_ORDER = ["furniture", "decor", "clothing", "hair", "pet", "building", "material", "theme", "music", "discovery", "sea", "seed", "recipe", "card", "creation", "pack"] as const;

export function sortCategories<T extends { kind: string }>(list: readonly T[]): T[] {
  const ix = (k: string) => {
    const i = (CATEGORY_ORDER as readonly string[]).indexOf(k);
    return i < 0 ? CATEGORY_ORDER.length : i;
  };
  return [...list].sort((a, b) => ix(a.kind) - ix(b.kind));
}
