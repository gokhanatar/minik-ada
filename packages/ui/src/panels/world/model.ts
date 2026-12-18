/**
 * World panel contract (docs/66 İP-12, docs/29 §3.1, docs/28, docs/30). The UI knows no content IDs
 * and no services/platform: the game feature (`apps/game/src/features/world`) computes the view
 * and handles the actions (visit, parent-gated blueprint code, sending commands) through `WorldActions`.
 * Sub-tabs behind disabled flags are not in the view at all (docs/29: not in the DOM).
 */

export type WorldTab = "islands" | "plans" | "theme" | "event" | "friends" | "map" | "discover";

export interface SampleCard {
  id: string;
  nameKey: string;
  /** Island Level of the sample island. */
  as: number;
  objects: number;
  /** Emblem parts (shape, color, symbol); ID resolution is in the app. */
  emblem: readonly string[] | null;
}

export interface PlanCard {
  id: number;
  /** Name given by the player (secondary label); null if none. */
  name: string | null;
  parts: number;
  /** Contains unsupported parts: cannot be exported. */
  draft: boolean;
  imported: boolean;
  /** SOURCE emblem (3 symbols) of a blueprint added via add to shelf; null for code paste and your own blueprint. */
  from: readonly number[] | null;
}

export type PlanPreview =
  | { ok: true; parts: number; missing: number; duplicate: boolean; name: string | null; legacy: number }
  | { ok: false; code: string };

export interface ThemeCard {
  key: string;
  /** Theme picture key (asset); drawing is in the app's picture provider. */
  picture: string;
  done: boolean;
  current: boolean;
}

export interface ShopItemView {
  event: string;
  /** Product (decor) ID: thumbnail key. */
  id: string;
  nameKey: string;
  price: number;
  owned: boolean;
  affordable: boolean;
}

export interface EventShopView {
  event: string;
  nameKey: string;
  /** Token currency ID (catalog icon). */
  token: string;
  balance: number;
  stall: string | null;
  items: readonly ShopItemView[];
}

export interface ShopView {
  /** Token shops of ACTIVE events. */
  events: readonly EventShopView[];
  /** Memory Shop: unbought products from past events (Coin price). */
  memory: readonly ShopItemView[];
  sikke: number;
}

export const EMPTY_SHOP: ShopView = { events: [], memory: [], sikke: 0 };

export interface WorldView {
  tabs: readonly WorldTab[];
  /** You are touring a sample island (go home button). */
  visiting: boolean;
  samples: readonly SampleCard[];
  plans: readonly PlanCard[];
  /** This week's theme (null if none) and past weeks. */
  theme: readonly ThemeCard[];
  shop: ShopView;
  /** Friends sub-tab (if the flag is on). */
  friends: number;
}

export const EMPTY_WORLD: WorldView = { tabs: ["islands", "plans", "theme", "event"], visiting: false, samples: [], plans: [], theme: [], shop: EMPTY_SHOP, friends: 0 };

export type ActionResult = { ok: true } | { ok: false; code: string };

/** The only face through which the panel touches the world (commands included). */
export interface WorldActions {
  visit(id: string): ActionResult;
  leave(): void;
  /** Blueprint code after the parent gate; null if the gate is not passed. */
  exportPlan(id: number): Promise<string | null>;
  previewPlan(code: string): PlanPreview;
  /** Import after the parent gate. */
  importPlan(code: string): Promise<ActionResult>;
  markTheme(key: string): ActionResult;
  buy(event: string, item: string): ActionResult;
  buyMemory(event: string, item: string): ActionResult;
  /** Online panels (provided only when the flag + build variable are on; docs/29). */
  openOnline?: ((panel: WorldOnlinePanel) => void) | undefined;
  /** Whether this online entry is offered in this build and with these flags (if not, the button never appears). Provided together with `openOnline`. */
  onlineAvailable?: ((panel: WorldOnlinePanel) => boolean) | undefined;
}

/** Online panels opened from World: account, add friend, friend islands, blueprint publishing (Blueprints), guestbook (bottom row). */
export type WorldOnlinePanel = "account" | "friends" | "visits" | "publish" | "guestbook" | "showcase" | "discover";

export interface WorldSource extends WorldActions {
  view(): WorldView;
  subscribe(fn: () => void): () => void;
}

export function isWorldSource(x: unknown): x is WorldSource {
  const s = x as WorldSource | null;
  return typeof s === "object" && s !== null && typeof s.view === "function" && typeof s.subscribe === "function" && typeof s.visit === "function";
}

export const WORLD_TABS: readonly WorldTab[] = ["islands", "plans", "theme", "event", "friends", "map", "discover"];

const TAB_ICON: Readonly<Record<WorldTab, string>> = {
  islands: "icon.world.sample",
  plans: "icon.world.plan",
  theme: "icon.world.theme",
  event: "icon.world.event",
  friends: "icon.world.friends",
  map: "icon.world.map",
  discover: "icon.world.discover",
};
export const tabIcon = (t: WorldTab): string => TAB_ICON[t];

/** Blueprint code field: strips spaces and line breaks (paste tolerance). */
export function cleanCode(raw: string): string {
  return raw.replace(/\s+/g, "");
}

/** Reward flight: the most unlocks to show in the celebration. */
export const LEVELUP_MAX_PICS = 6;

export interface LevelUpUnlock {
  ref: string;
  /** Icon concept for an unlock without a thumbnail (button/feature). */
  icon: string | null;
}

export interface LevelUpArgs {
  level: number;
  unlocks: readonly LevelUpUnlock[];
}

export function readLevelUp(args: Readonly<Record<string, unknown>>): LevelUpArgs {
  const level = typeof args["level"] === "number" ? args["level"] : 1;
  const raw = Array.isArray(args["unlocks"]) ? (args["unlocks"] as unknown[]) : [];
  const unlocks: LevelUpUnlock[] = [];
  for (const u of raw) {
    const r = u as { ref?: unknown; icon?: unknown } | null;
    if (r && typeof r.ref === "string") unlocks.push({ ref: r.ref, icon: typeof r.icon === "string" ? r.icon : null });
    if (unlocks.length >= LEVELUP_MAX_PICS) break;
  }
  return { level, unlocks };
}
