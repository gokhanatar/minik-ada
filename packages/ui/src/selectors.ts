import { AS_MAX, AS_THRESHOLDS, economyBalance, type State, type UndoStack } from "@minik/core";
import type { SaveRoot } from "@minik/schema";
import type { CatalogItem, CurrencyEntry, ItemGate, ItemSize, ItemStatus, UiCatalog } from "./types";

/**
 * Saf seçiciler (docs/46 §3.6): UI ham durum ağacında gezinmez, yalnızca bunları okur.
 * Hepsi deterministik ve küçük düz nesne döndürür (bileşen yalnızca kendi dilimi değişince çizilir).
 */

/** Dünya düğmesi AS 8'de belirir (plan §5.3, docs/61 §3.3). */
export const WORLD_UNLOCK_LEVEL = 8;

/**
 * Öğretici açıkken HUD kademeli belirir (docs/61 §3.3): `tut.on` var, `hud.all` yok. Eski kayıtlarda
 * `tut.on` bulunmaz: HUD eskisi gibi tam kalır. Öğeler `hud.*` bayraklarıyla açılır; açma sırasını
 * (aynı anda en çok 1, >= 20 sn arayla) oyun özelliği (features/tutorial) yürütür.
 */
export const tutorialOn = (root: SaveRoot): boolean => root.player.flags["tut.on"] === true && root.player.flags["hud.all"] !== true;
const hudOpen = (root: SaveRoot, key: string): boolean => !tutorialOn(root) || root.player.flags[key] === true;

/** Para birimi rolünün HUD açılış bayrağı. */
const CURRENCY_FLAG: Record<string, string> = { soft: "hud.coins", unlock: "hud.ilham" };

export interface GateView {
  on: boolean;
  /** Açılmış `hud.*` bayrakları (sıralı). */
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

/** Yeni oyuncuda yalnızca Kur ve Ben; Defter öğretici bayrağıyla, Dünya AS 8'de (docs/61 §3.3). */
export function selectNav(root: SaveRoot, islandIx = 0): NavView {
  const level = root.islands[islandIx]?.level ?? 1;
  return { build: hudOpen(root, "hud.build"), me: hudOpen(root, "hud.me"), book: root.player.flags["hud.book"] === true, world: level >= WORLD_UNLOCK_LEVEL };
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

/** Kur filtreleri (docs/16, plan §5.3): renk dairesi, boyut silüeti, yeni, favori, sahip olunan. */
export interface CatalogFilters {
  color: number | null;
  size: ItemSize | null;
  onlyNew: boolean;
  onlyFav: boolean;
  onlyOwned: boolean;
}

export const NO_FILTERS: CatalogFilters = { color: null, size: null, onlyNew: false, onlyFav: false, onlyOwned: false };

export const filtersActive = (f: CatalogFilters): boolean => f.color !== null || f.size !== null || f.onlyNew || f.onlyFav || f.onlyOwned;

/** Katalogdaki bina kutularının aşaması (yalnızca `status` taşıyanlar). */
export function selectStatuses(root: SaveRoot, catalog: UiCatalog): Record<string, ItemStatus> {
  const out: Record<string, ItemStatus> = {};
  for (const i of catalog.items) if (i.status) out[i.ref] = i.status(root);
  return out;
}

export interface CatalogFlags {
  statuses: Readonly<Record<string, ItemStatus>>;
  favorites: ReadonlySet<string>;
  /** Hazır kopyası olan dekor ya da kurulu (adada/saklıda) bina. */
  owned: ReadonlySet<string>;
  /** Henüz seçilip yerleştirilmemiş, kilidi açık kutular. */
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

/** Kilitli varyantın ilerleme oranı, tam sayı yüzde (0..99): kilitliyken hiçbir zaman 100 görünmez. Sayı göstermek zorunlu değil, çubuk yeter. */
export function lockPercent(gate: ItemGate | null | undefined): number {
  if (!gate || gate.kind !== "progress" || gate.need <= 0) return 0;
  return Math.max(0, Math.min(99, Math.floor((gate.have * 100) / gate.need)));
}

/** Basınca "az kaldı" balonu açan kilitli varyant mı (ölü düğme olmasın). */
export const isProgressLocked = (st: ItemStatus | null | undefined): boolean => st?.phase === "locked" && st.gate?.kind === "progress";

/** Aile karosunda "yeni" noktası: seçeneklerden biri yeni açıldı ve görülmedi. */
export const familyHasNew = (options: readonly CatalogItem[], flags: CatalogFlags): boolean => options.some((o) => flags.statuses[o.ref]?.isNew === true);

/** Filtre uygular; renk ve boyutu tanımsız öğe renk/boyut süzgecinde elenir. */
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

/** Aile karosu: kök öğe + seçenekleri (kök ilk). Seçeneksiz öğe tek elemanlı ailedir. */
export interface FamilyView {
  head: CatalogItem;
  options: CatalogItem[];
}

/**
 * Seçenekleri (`variantOf`) köklerinin altında toplar; ana ızgarada yalnız kökler görünür, dokununca
 * seçenek şeridi açılır. Kökü katalogda olmayan (başka kategori / süzülmüş) seçenek kendi ailesini kurar.
 * Sıra girdi sırasıdır; çıktı deterministiktir.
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
 * Süzgeç aile bazında uygulanır: bir aile, seçeneklerinden en az biri geçerse görünür; şeritte yalnız
 * geçen seçenekler kalır. Kök geçmiyorsa karo olarak ilk geçen seçenek gösterilir.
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
  /** Amblem: üç piktogramın idTable indeksi (adın yerine geçer). */
  emblem: readonly number[] | null;
}

/** Bitmiş ve adaya konabilir yaratımlar (yeni olan başta). */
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
  /** Desteksiz parça içeriyor: adaya konamaz, yalnızca Atölye'de açılır. */
  draft: boolean;
  favorite: boolean;
  /** Küçük resim ref'i: planın türetildiği yaratım (`-<id>`); içe aktarılan/yerleşik planda null. */
  thumbRef: string | null;
}

/** Kayıtlı planlar (favoriler başta, sonra yeniden eskiye). */
export function selectPlans(root: SaveRoot): PlanEntry[] {
  const byId = new Map(root.creations.map((c) => [c.id, c]));
  return root.blueprints
    .map((b): PlanEntry => {
      const src = b.origin.kind === "self" ? byId.get(b.origin.creation) : undefined;
      return { id: b.id, name: src?.name ?? null, emblem: src?.emblem ?? null, draft: b.draft === true, favorite: b.favorite === true, thumbRef: src ? String(-src.id) : null };
    })
    .sort((a, b) => Number(b.favorite) - Number(a.favorite) || b.id - a.id);
}
