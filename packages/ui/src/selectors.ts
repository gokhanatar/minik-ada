import { AS_MAX, AS_THRESHOLDS, economyBalance, type State, type UndoStack } from "@minik/core";
import type { SaveRoot } from "@minik/schema";
import type { CatalogItem, CurrencyEntry, UiCatalog } from "./types";

/**
 * Saf seçiciler (docs/46 §3.6): UI ham durum ağacında gezinmez, yalnızca bunları okur.
 * Hepsi deterministik ve küçük düz nesne döndürür (bileşen yalnızca kendi dilimi değişince çizilir).
 */

/** Dünya düğmesi AS 8'de belirir (plan §5.3, docs/61 §3.3). */
export const WORLD_UNLOCK_LEVEL = 8;

export interface CurrencyView {
  entry: CurrencyEntry;
  amount: number;
  visible: boolean;
}

export interface HudView {
  level: number;
  cp: number;
  /** Sonraki Ada Seviyesine ilerleme, 0..1 (tavanda 1). */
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
  // İnci HUD'da yok (yalnızca mağaza, ebeveyn kapısı ardında; plan §5.3).
  const currencies = catalog.currencies
    .filter((c) => c.role !== "premium")
    .map((entry) => {
      const amount = economyBalance(root, entry.id);
      // Kademeli belirme: ilk kazançtan önce gösterge yok (docs/61 §3.3).
      return { entry, amount, visible: amount > 0 || (earned[entry.id] ?? 0) > 0 };
    });
  return { level, cp: island.cp, progress, showLevel: island.cp > 0 || level > 1, currencies };
}

export interface NavView {
  build: boolean;
  me: boolean;
  book: boolean;
  world: boolean;
}

/** Yeni oyuncuda yalnızca Kur ve Ben; Defter öğretici bayrağıyla, Dünya AS 8'de (docs/61 §3.3). */
export function selectNav(root: SaveRoot, islandIx = 0): NavView {
  const level = root.islands[islandIx]?.level ?? 1;
  return { build: true, me: true, book: root.player.flags["hud.book"] === true, world: level >= WORLD_UNLOCK_LEVEL };
}

export interface HistoryView {
  undoKey: string | null;
  redoKey: string | null;
  undoCount: number;
  redoCount: number;
  /** İlk yerleştirmeden sonra belirir (docs/61 §3.3 B2). */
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
    visible: undo.length > 0 || redo.length > 0 || state.root.player.flags["hud.undo"] === true,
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

/** Katalogdaki her para birimi ve malzeme için eldeki miktar. */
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

/** Resimli maliyet (plan §5.4): eldeki dolu ve parlak, eksik soluk kontur. */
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

/** Dizi kipinin bedel toplamı (docs/16 §3.5 adım 5): birim bedel x konacak parça sayısı. */
export function lineCostView(item: CatalogItem, count: number, balances: Readonly<Record<string, number>>, catalog: UiCatalog): CostView {
  const n = Math.max(0, Math.floor(count));
  return costView({ ...item, cost: item.cost.map((c) => ({ id: c.id, n: c.n * n })) }, balances, catalog);
}

export interface ShelvesView {
  favorites: string[];
  recent: string[];
}

/** Favori ve son kullanılan rafları (envanterde idTable indeksi; katalogda olanlar). */
export function selectShelves(root: SaveRoot, catalog: UiCatalog): ShelvesView {
  const known = new Set(catalog.items.map((i) => i.ref));
  const refs = (ixs: readonly number[]) => ixs.map((ix) => root.idTable[ix]).filter((r): r is string => r !== undefined && known.has(r));
  return { favorites: refs(root.inventory.favorites), recent: refs(root.inventory.recent).slice(0, 12) };
}

const JAR_STEPS = [10, 25, 50, 100, 250, 500, 1000, 2500, 5000, 10000, 25000, 50000, 100000, 250000, 500000, 1000000];

/** Sayı okumadan miktar (plan §5.4): 6+ için kavanoz dolumu 0..1 (bir sonraki basamağa göre). */
export function jarFill(n: number): number {
  if (n <= 0) return 0;
  const step = JAR_STEPS.find((s) => n <= s) ?? n;
  return Math.min(1, n / step);
}

/** 1–5 arası miktar nokta dizisiyle gösterilir; daha büyükse null (kavanoz). */
export function dotCount(n: number): number | null {
  return n >= 1 && n <= 5 ? n : null;
}
