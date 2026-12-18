/**
 * Store panel contract (docs/66 İP-03, docs/25 §3.7-3.10). The panel only sees data: the game feature
 * (`apps/game/src/features/store`) computes the product cards, the price string (as localized by the store),
 * the gate question and the result notice, and emits them with the `store.view` custom event;
 * panel actions go back with the `store.action` custom event. The UI package knows no store/platform.
 *
 * Dark pattern bans (docs/25 §3.10) are structural in the contract: there is no countdown, stock, discount,
 * or strikethrough/anchor price field; a card carries only a single price string.
 */

export const STORE_PANEL_ID = "store";
export const STORE_VIEW_EVENT = "store.view";
export const STORE_ACTION_EVENT = "store.action";

/** buy: purchasable · owned: owned · pending: awaiting parental consent · limit: monthly limit reached (the button sleeps). */
export type StoreCardState = "buy" | "owned" | "pending" | "limit";

/** One line of the pack contents (pictured list): `ref` for the catalog/thumbnail, `kind` for the fallback icon. */
export interface StoreContentEntry {
  ref: string;
  nameKey: string;
  kind: string;
}

export interface StoreCard {
  id: string;
  nameKey: string;
  descKey: string | null;
  /** Card picture: icon concept ID (by section). */
  picture: string;
  /** The store's localized price string; shown as is. */
  price: string;
  state: StoreCardState;
  contents: readonly StoreContentEntry[];
}

/** loading: products are being queried · ready · offline: no connection · unavailable: no store on this device. */
export type StoreStatus = "loading" | "ready" | "offline" | "unavailable";

/** Where to find it (post-purchase screen, docs/25 §3.9-4). */
export type StoreWhere = "build" | "wardrobe";

export interface StoreProductRef {
  id: string;
  nameKey: string;
  picture: string;
}

export type StoreNotice =
  | { kind: "success"; product: StoreProductRef; where: StoreWhere }
  | { kind: "pending"; product: StoreProductRef }
  | { kind: "failed" }
  | { kind: "limit" }
  | { kind: "offline" }
  | { kind: "gate_locked" }
  | { kind: "restored"; products: readonly StoreProductRef[] }
  | { kind: "restore_failed" };

/** Parent gate question: the numbers are written in the panel with the language pack's words (no digits shown). */
export interface StoreGateView {
  purpose: "purchase" | "restore";
  a: number;
  b: number;
  wrong: number;
}

/** Developer error injection (only with FakeIap, in a developer build). */
export type StoreDevScenario = "success" | "cancel" | "pending" | "fail" | "unverified";

export interface StoreDevView {
  online: boolean;
  queue: readonly StoreDevScenario[];
  pending: readonly string[];
  owned: readonly string[];
  hidden: readonly string[];
}

export type StoreDevOp =
  | { op: "script"; scenario: StoreDevScenario }
  | { op: "online"; on: boolean }
  | { op: "approve"; id: string }
  | { op: "decline"; id: string }
  | { op: "refund"; id: string }
  | { op: "hide"; id: string }
  | { op: "unhide" }
  | { op: "failFinish" };

export interface StoreView {
  status: StoreStatus;
  cards: readonly StoreCard[];
  /** Purchase/restore in progress: all buy buttons sleep (double tap, T-09). */
  busy: boolean;
  gate: StoreGateView | null;
  notice: StoreNotice | null;
  dev: StoreDevView | null;
}

export type StoreAction =
  | { kind: "sync" }
  | { kind: "retry" }
  | { kind: "buy"; id: string }
  | { kind: "gate_answer"; input: string }
  | { kind: "gate_cancel" }
  | { kind: "restore" }
  | { kind: "dismiss" }
  | { kind: "open_parent" }
  | { kind: "dev"; dev: StoreDevOp };

export const EMPTY_STORE_VIEW: StoreView = { status: "loading", cards: [], busy: false, gate: null, notice: null, dev: null };

const STATUSES: ReadonlySet<string> = new Set(["loading", "ready", "offline", "unavailable"]);
const isRec = (v: unknown): v is Record<string, unknown> => typeof v === "object" && v !== null;

/** Reads the event data defensively; null if the shape does not match (the panel stays in the loading view). */
export function readStoreView(data: unknown): StoreView | null {
  if (!isRec(data) || typeof data["status"] !== "string" || !STATUSES.has(data["status"]) || !Array.isArray(data["cards"])) return null;
  return data as unknown as StoreView;
}

export interface CardButton {
  /** The button sleeps (tappable but does not start a purchase; the limit card shows an explanation). */
  sleep: boolean;
  /** Whether the buy button is visible (owned/pending cards show a status label instead of a button). */
  visible: boolean;
  labelKey: string;
}

export function cardButton(card: StoreCard, view: Pick<StoreView, "busy" | "status">): CardButton {
  switch (card.state) {
    case "owned":
      return { sleep: true, visible: false, labelKey: "ui.store.card.owned" };
    case "pending":
      return { sleep: true, visible: false, labelKey: "ui.store.card.pending" };
    case "limit":
      return { sleep: true, visible: true, labelKey: "ui.store.card.buy" };
    case "buy":
      return { sleep: view.busy || view.status !== "ready", visible: true, labelKey: "ui.store.card.buy" };
  }
}

/** Post-purchase "where to find it" text. */
export function whereKey(where: StoreWhere): string {
  return where === "wardrobe" ? "ui.store.done.where_wardrobe" : "ui.store.done.where_build";
}
