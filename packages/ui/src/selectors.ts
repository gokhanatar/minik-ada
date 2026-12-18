import { AS_MAX, AS_THRESHOLDS, economyBalance, type State, type UndoStack } from "@minik/core";
import type { SaveRoot } from "@minik/schema";
import type { CatalogItem, CurrencyEntry, ItemGate, ItemSize, ItemStatus, UiCatalog } from "./types";

/**
 * Pure selectors (docs/46 §3.6): the UI does not walk the raw state tree, it only reads these.
 * All are deterministic and return small plain objects (a component redraws only when its own slice changes).
 */

/** The World button appears at AS 8 (plan §5.3, docs/61 §3.3). */
export const WORLD_UNLOCK_LEVEL = 8;

/**
 * While the tutorial is on, the HUD appears step by step (docs/61 §3.3): `tut.on` is set, `hud.all` is not. Old saves
 * have no `tut.on`: the HUD stays full as before. Items unlock with `hud.*` flags; the unlock order
 * (at most 1 at a time, >= 20 s apart) is driven by the game feature (features/tutorial).
 */
export const tutorialOn = (root: SaveRoot): boolean => root.player.flags["tut.on"] === true && root.player.flags["hud.all"] !== true;
const hudOpen = (root: SaveRoot, key: string): boolean => !tutorialOn(root) || root.player.flags[key] === true;

/** HUD unlock flag for the currency role. */
const CURRENCY_FLAG: Record<string, string> = { soft: "hud.coins", unlock: "hud.ilham" };

export interface GateView {
  on: boolean;
  /** Unlocked `hud.*` flags (sorted). */
  open: readonly string[];
}

export function selectGate(root: SaveRoot): GateView {
  return { on: tutorialOn(root), open: Object.keys(root.player.flags).filter((k) => k.startsWith("hud.") && root.player.flags[k] === true).sort() };
}

export interface CurrencyView {
  entry: CurrencyEntry;
  amount: number;
  visible: boolean;
}

export interface HudView {
  level: number;
  cp: number;
  /** Progress to the next Island Level, 0..1 (1 at the cap). */
  progress: number;
  showLevel: boolean;
  currencies: CurrencyView[];
}

export function selectHud(root: SaveRoot, catalog: UiCatalog, islandIx = 0): HudView {
  const island = root.islands[islandIx]!;
  const level = island.level;
  const floor = AS_THRESHOLDS[level] ?? 0;
  const next = level < AS_MAX ? AS_THRESHOLDS[level + 1] : undefined;
  const progress = next === undefined || next <= floor ? 1 : Math.min(1, Math.max(0, (island.cp - floor) / (next - floor)));
  const earned = root.meta.integrity.earned;
  // Pearls are not in the HUD (only in the store, behind the parent gate; plan §5.3).
  const currencies = catalog.currencies
    .filter((c) => c.role !== "premium")
    .map((entry) => {
      const amount = economyBalance(root, entry.id);
      // Step-by-step appearance: no indicator before the first earning (docs/61 §3.3).
      return { entry, amount, visible: (amount > 0 || (earned[entry.id] ?? 0) > 0) && hudOpen(root, CURRENCY_FLAG[entry.role] ?? "hud.coins") };
    });
  return { level, cp: island.cp, progress, showLevel: (island.cp > 0 || level > 1) && hudOpen(root, "hud.as"), currencies };
}

export interface NavView {
  build: boolean;
  me: boolean;
  book: boolean;
  world: boolean;
}

/** A new player has only Build and Me; Notebook with the tutorial flag, World at AS 8 (docs/61 §3.3). */
export function selectNav(root: SaveRoot, islandIx = 0): NavView {
  const level = root.islands[islandIx]?.level ?? 1;
  return { build: hudOpen(root, "hud.build"), me: hudOpen(root, "hud.me"), book: root.player.flags["hud.book"] === true, world: level >= WORLD_UNLOCK_LEVEL };
}

export interface HistoryView {
  undoKey: string | null;
  redoKey: string | null;
  undoCount: number;
  redoCount: number;
  /** Appears after the first placement (docs/61 §3.3 B2). */
  visible: boolean;
}

export function selectHistory(state: State, stack: UndoStack = "island"): HistoryView {
  const undo = state.root.undo.filter((e) => e.stack === stack);
  const redo = state.session.redo[stack];
  const top = undo[undo.length - 1];
  const rtop = redo[redo.length - 1];
  return {
    undoKey: top?.labelKey ?? null,
    redoKey: rtop?.labelKey ?? null,
    undoCount: undo.length,
    redoCount: redo.length,
    visible: tutorialOn(state.root) ? state.root.player.flags["hud.undo"] === true : undo.length > 0 || redo.length > 0 || state.root.player.flags["hud.undo"] === true,
  };
}

export interface SettingsView {
  labels: boolean;
  handed: "left" | "right";
  textScale: number;
  reducedMotion: boolean;
  reducedEffects: boolean;
  highContrast: boolean;
  tier: "easy" | "free" | "master";
}

export function selectSettings(root: SaveRoot): SettingsView {
  const s = root.player.settings;
  return {
    labels: s.labels,
    handed: s.handed,
    textScale: Math.min(150, Math.max(85, s.textScale)),
    reducedMotion: s.reducedMotion,
    reducedEffects: s.reducedEffects,
    highContrast: s.highContrast,
    tier: root.player.tier,
  };
}

/** Amount on hand for each currency and material in the catalog. */
export function selectBalances(root: SaveRoot, catalog: UiCatalog): Record<string, number> {
  const out: Record<string, number> = {};
  for (const c of catalog.currencies) out[c.id] = economyBalance(root, c.id);
  for (const m of catalog.materials) out[m.id] = economyBalance(root, m.id);
  return out;
}

export interface CostLineView {
  id: string;
  need: number;
  have: number;
  enough: boolean;
  icon: string;
  nameKey: string;
  tint: string;
}

export interface CostView {
  lines: CostLineView[];
  affordable: boolean;
}

/** Pictured cost (plan §5.4): what is on hand is filled and bright, what is missing is a faded outline. */
export function costView(item: CatalogItem, balances: Readonly<Record<string, number>>, catalog: UiCatalog): CostView {
  const lines = item.cost.map((c): CostLineView => {
    const mat = catalog.materials.find((m) => m.id === c.id);
    const cur = catalog.currencies.find((m) => m.id === c.id);
    const have = balances[c.id] ?? 0;
    return {
      id: c.id,
      need: c.n,
      have,
      enough: have >= c.n,
      icon: mat?.icon ?? cur?.icon ?? "missing",
      nameKey: mat?.nameKey ?? cur?.labelKey ?? "",
      tint: mat?.tint ?? "",
    };
  });
  return { lines, affordable: lines.every((l) => l.enough) };
}

/** Total cost of array mode (docs/16 §3.5 step 5): unit cost x number of parts to place. */
export function lineCostView(item: CatalogItem, count: number, balances: Readonly<Record<string, number>>, catalog: UiCatalog): CostView {
  const n = Math.max(0, Math.floor(count));
  return costView({ ...item, cost: item.cost.map((c) => ({ id: c.id, n: c.n * n })) }, balances, catalog);
}

export interface ShelvesView {
  favorites: string[];
  recent: string[];
}

/** Favorite and recently used shelves (idTable index in the inventory; those in the catalog). */
export function selectShelves(root: SaveRoot, catalog: UiCatalog): ShelvesView {
  const known = new Set(catalog.items.map((i) => i.ref));
  const refs = (ixs: readonly number[]) => ixs.map((ix) => root.idTable[ix]).filter((r): r is string => r !== undefined && known.has(r));
  return { favorites: refs(root.inventory.favorites), recent: refs(root.inventory.recent).slice(0, 12) };
}

const JAR_STEPS = [10, 25, 50, 100, 250, 500, 1000, 2500, 5000, 10000, 25000, 50000, 100000, 250000, 500000, 1000000];

/** Amount without reading numbers (plan §5.4): for 6+, jar fill 0..1 (relative to the next digit). */
export function jarFill(n: number): number {
  if (n <= 0) return 0;
  const step = JAR_STEPS.find((s) => n <= s) ?? n;
  return Math.min(1, n / step);
}

/** Amounts 1–5 are shown as a row of dots; null if larger (jar). */
export function dotCount(n: number): number | null {
  return n >= 1 && n <= 5 ? n : null;
}

/** Build filters (docs/16, plan §5.3): color circle, size silhouette, new, favorite, owned. */
export interface CatalogFilters {
  color: number | null;
  size: ItemSize | null;
  onlyNew: boolean;
  onlyFav: boolean;
  onlyOwned: boolean;
}

export const NO_FILTERS: CatalogFilters = { color: null, size: null, onlyNew: false, onlyFav: false, onlyOwned: false };

export const filtersActive = (f: CatalogFilters): boolean => f.color !== null || f.size !== null || f.onlyNew || f.onlyFav || f.onlyOwned;

/** Stage of the building boxes in the catalog (only those that carry `status`). */
export function selectStatuses(root: SaveRoot, catalog: UiCatalog): Record<string, ItemStatus> {
  const out: Record<string, ItemStatus> = {};
  for (const i of catalog.items) if (i.status) out[i.ref] = i.status(root);
  return out;
}

export interface CatalogFlags {
  statuses: Readonly<Record<string, ItemStatus>>;
  favorites: ReadonlySet<string>;
  /** Decor with a ready copy, or a built building (on the island/stored). */
  owned: ReadonlySet<string>;
  /** Unlocked boxes not yet chosen and placed. */
  fresh: ReadonlySet<string>;
}

export const NO_FLAGS: CatalogFlags = { statuses: {}, favorites: new Set(), owned: new Set(), fresh: new Set() };

export function selectFlags(root: SaveRoot, catalog: UiCatalog): CatalogFlags {
  const statuses = selectStatuses(root, catalog);
  const favorites = new Set<string>();
  for (const ix of root.inventory.favorites) {
    const r = root.idTable[ix];
    if (r) favorites.add(r);
  }
  const seen = new Set(root.inventory.seenNew);
  const owned = new Set<string>();
  const fresh = new Set<string>();
  for (const i of catalog.items) {
    const ix = root.idTable.indexOf(i.ref);
    const st = statuses[i.ref];
    if ((ix >= 0 && (root.inventory.copies?.[String(ix)] ?? 0) > 0) || st?.phase === "built" || st?.phase === "stored") owned.add(i.ref);
    if ((ix < 0 || !seen.has(ix)) && st?.phase !== "locked" && st?.phase !== "built") fresh.add(i.ref);
  }
  return { statuses, favorites, owned, fresh };
}

/** Progress ratio of a locked variant, integer percent (0..99): never shows 100 while locked. Showing the number is optional, a bar is enough. */
export function lockPercent(gate: ItemGate | null | undefined): number {
  if (!gate || gate.kind !== "progress" || gate.need <= 0) return 0;
  return Math.max(0, Math.min(99, Math.floor((gate.have * 100) / gate.need)));
}

/** Whether this is a locked variant that opens an "az kaldı" ("almost there") bubble when pressed (so there is no dead button). */
export const isProgressLocked = (st: ItemStatus | null | undefined): boolean => st?.phase === "locked" && st.gate?.kind === "progress";

/** "New" dot on a family tile: one of the options was just unlocked and has not been seen. */
export const familyHasNew = (options: readonly CatalogItem[], flags: CatalogFlags): boolean => options.some((o) => flags.statuses[o.ref]?.isNew === true);

/** Applies the filter; an item without a color or size is filtered out by the color/size filter. */
export function filterItems(items: readonly CatalogItem[], f: CatalogFilters, flags: CatalogFlags): CatalogItem[] {
  return items.filter(
    (i) =>
      (f.color === null || i.tone === f.color) &&
      (f.size === null || i.size === f.size) &&
      (!f.onlyNew || flags.fresh.has(i.ref)) &&
      (!f.onlyFav || flags.favorites.has(i.ref)) &&
      (!f.onlyOwned || flags.owned.has(i.ref)),
  );
}

/** Family tile: the root item + its options (root first). An item without options is a one-item family. */
export interface FamilyView {
  head: CatalogItem;
  options: CatalogItem[];
}

/**
 * Groups options (`variantOf`) under their roots; only roots appear in the main grid, and tapping
 * opens the option strip. An option whose root is not in the catalog (another category / filtered out) forms its own family.
 * The order is the input order; the output is deterministic.
 */
export function groupVariants(items: readonly CatalogItem[]): FamilyView[] {
  const byRef = new Map(items.map((i) => [i.ref, i]));
  const families = new Map<string, FamilyView>();
  const out: FamilyView[] = [];
  for (const i of items) {
    if (i.variantOf && byRef.has(i.variantOf)) continue;
    const fam = { head: i, options: [i] };
    families.set(i.ref, fam);
    out.push(fam);
  }
  for (const i of items) if (i.variantOf) families.get(i.variantOf)?.options.push(i);
  return out;
}

/**
 * The filter is applied per family: a family is visible if at least one of its options passes; only the
 * passing options remain in the strip. If the root does not pass, the first passing option is shown as the tile.
 */
export function filterFamilies(families: readonly FamilyView[], f: CatalogFilters, flags: CatalogFlags): FamilyView[] {
  if (!filtersActive(f)) return [...families];
  const out: FamilyView[] = [];
  for (const fam of families) {
    const options = filterItems(fam.options, f, flags);
    const head = options[0];
    if (head) out.push({ head: options.includes(fam.head) ? fam.head : head, options });
  }
  return out;
}

export interface CreationEntry {
  ref: string;
  id: number;
  name: string | null;
  /** Emblem: idTable indexes of three pictograms (stands in for the name). */
  emblem: readonly number[] | null;
}

/** Finished creations that can be placed on the island (newest first). */
export function selectCreations(root: SaveRoot): CreationEntry[] {
  return root.creations
    .filter((c) => c.state === "finished" && c.space !== undefined)
    .map((c) => ({ ref: String(-c.id), id: c.id, name: c.name ?? null, emblem: c.emblem ?? null }))
    .sort((a, b) => b.id - a.id);
}

export interface PlanEntry {
  id: number;
  name: string | null;
  emblem: readonly number[] | null;
  /** Contains unsupported parts: cannot be placed on the island, opens only in the Workshop. */
  draft: boolean;
  favorite: boolean;
  /** Thumbnail ref: the creation the blueprint was derived from (`-<id>`); null for an imported/built-in blueprint. */
  thumbRef: string | null;
}

/** Saved blueprints (favorites first, then newest to oldest). */
export function selectPlans(root: SaveRoot): PlanEntry[] {
  const byId = new Map(root.creations.map((c) => [c.id, c]));
  return root.blueprints
    .map((b): PlanEntry => {
      const src = b.origin.kind === "self" ? byId.get(b.origin.creation) : undefined;
      return { id: b.id, name: src?.name ?? null, emblem: src?.emblem ?? null, draft: b.draft === true, favorite: b.favorite === true, thumbRef: src ? String(-src.id) : null };
    })
    .sort((a, b) => Number(b.favorite) - Number(a.favorite) || b.id - a.id);
}
