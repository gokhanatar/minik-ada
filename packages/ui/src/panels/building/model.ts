import type { UiCommand } from "../../types";

/**
 * Bina paneli sözleşmesi (docs/66 İP-07, docs/10 §3.7, docs/11 §3.5-3.6, docs/22 §3.4, docs/65 §3.7).
 * UI içerik kimliği ve kural bilmez: görünümü oyun özelliği (`apps/game/src/features/buildings`)
 * kayıttan hesaplar, panele `source` olarak verir. Panel eylemleri `building.*`, `craft.make`,
 * `research.unlock`, `market.*` komutlarıdır (denetleyici `dispatch`); dünya eylemleri (hayalet
 * önizleme, kamera, yerleştirme) kaynağın yöntemleridir. Sayı yerine nokta/kavanoz gösterilir.
 */

export const BUILDING_PANEL_ID = "building";

/** Maliyet satırı: kimlik katalogdan (kaynak/para ikonu), `have` elde olan. */
export interface NeedLine {
  id: string;
  kind: "coin" | "inspire" | "material";
  need: number;
  have: number;
}

/** Bina eylemi: seviye anahtarıyla açılan sözlük girdisi (`unlocks[kind=action]`). */
export interface ActionEntry {
  key: string;
  /** Açan seviye (kilitliyse soluk silüet + bu seviye noktası). */
  level: number;
  open: boolean;
}

/** Eksik şart (docs/11 §3.5 MISSING): AS rozeti + kalan Canlılık çubuğu, araştırma, bina seviyesi. */
export type Gate =
  | { kind: "as"; need: number; have: number; fill: number }
  /** `library`: araştırma binasının tanım kimliği (dokununca onun paneli açılır); yoksa null. */
  | { kind: "research"; done: boolean; library: string | null }
  | { kind: "building"; id: string; nameKey: string; level: number; have: number }
  | { kind: "library"; need: number; have: number }
  | { kind: "node"; id: string; nameKey: string }
  | { kind: "other" };

export interface SpecOption {
  key: string;
  nameKey: string;
  /** Bu uzmanlığa özgü eylemler (`<uzmanlık>.<eylem>` önekinin eylem kısmı). */
  actions: string[];
  /** Değiştirme bedeli (yalnızca Sikke, malzemesiz). */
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
  /** Tüm şartlar tamam ve (L4 ise) uzmanlık gerekmiyor ya da seçilebilir. */
  ready: boolean;
  cost: NeedLine[];
  gates: Gate[];
  newActions: string[];
  capacity: CapacityChange[];
  needsSpec: boolean;
  specs: SpecOption[];
}

export interface SkinOption {
  /** null = varsayılan kaplama. */
  id: string | null;
  nameKey: string;
  current: boolean;
}

export type CraftState = "ok" | "poor" | "locked";

export interface CraftRecipe {
  id: string;
  nameKey: string;
  /** Çıktı kimliği (küçük resim ve yerleştirme için). */
  out: string;
  outKind: "placeable" | "cpart" | "resource";
  outN: number;
  state: CraftState;
  /** İlk üretimden sonra öğrenilmiş (İlham bedeli bir kez). */
  known: boolean;
  inputs: NeedLine[];
  coin: NeedLine | null;
  inspire: NeedLine | null;
  /** Yapılabilecek en çok miktar (1 / 5 / en çok seçici için). */
  maxQty: number;
  /** Hazır kopya (yerleştirmeye hazır eşya). */
  copies: number;
  storageFull: boolean;
  /** Kilitliyse açan istasyon seviyesi (0: seviye kilidi yok). */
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
  /** Açılan şeylerin türleri (resimli önizleme için). */
  unlocks: { kind: string; key: string }[];
  /** Kapalıysa eksik şartlar. */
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
  /** Bina adada değil (saklı): yükseltilemez. */
  stored: boolean;
  actions: ActionEntry[];
  upgrade: UpgradeView | null;
  /** L4 sonrası uzmanlık değiştirme seçenekleri. */
  specs: SpecOption[];
  skins: SkinOption[];
  craft: CraftView | null;
  research: ResearchView | null;
  market: MarketView | null;
}

export type SubView = "home" | "upgrade" | "craft" | "research" | "market" | "skin";

/** Eylem düğmesi sonucu (docs/66 İP-18): alt ekran aç, bitti (panel kapandı / dünya eylemi başladı) ya da olmadı. */
export type ActionOutcome = { kind: "view"; view: SubView | "specialize" } | { kind: "done" } | { kind: "fail" };

/** Panel -> dünya köprüsü; oyun özelliği uygular. */
export interface BuildingSource {
  view(): BuildingView | null;
  subscribe(fn: (v: BuildingView | null) => void): () => void;
  /** Yeni seviyenin hayalet silüeti binanın üstünde (`spec`: L4 uzmanlık adayı). */
  previewUpgrade(spec: string | null): void;
  endPreview(): void;
  /** Kamera, eksik kaynağın bulunduğu yere gider; bulunamazsa false. */
  focusSource(resId: string): boolean;
  /** Paneli kapatıp hayaleti ele verir (zanaat ürünü, hazır kopya). */
  place(ref: string): void;
  /** Başka bir binanın panelini açar (Kütüphane araştırması gibi). Kimlik: bina tanımı. */
  openBuilding(id: string, view?: SubView): void;
  /** Eylem şeridi düğmesi: oyun özelliği anahtarı panele/etkinliğe bağlar (apps/game buildings/actions.ts). */
  runAction(key: string): ActionOutcome;
  /** Atölye: yaratım editörünü açar (docs/66 İP-10); yoksa düğme görünmez. */
  openEditor?(): void;
}

export function isBuildingSource(v: unknown): v is BuildingSource {
  const s = v as Partial<BuildingSource> | null | undefined;
  return !!s && typeof s.view === "function" && typeof s.subscribe === "function" && typeof s.previewUpgrade === "function" && typeof s.place === "function";
}

// --- komutlar ----------------------------------------------------------------------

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

// --- saf yardımcılar ---------------------------------------------------------------

/** Sayı yerine nokta: en çok `cap` nokta, fazlası orantılanır (en az 1 dolu nokta, tamamsa hepsi dolu). */
export function pips(have: number, need: number, cap = 8): { total: number; filled: number } {
  const total = Math.max(1, Math.min(cap, need));
  if (need <= 0) return { total, filled: total };
  if (have >= need) return { total, filled: total };
  if (have <= 0) return { total, filled: 0 };
  return { total, filled: Math.max(1, Math.min(total - 1, Math.floor((have * total) / need))) };
}

/** Maliyet satırı tamam mı. */
export const covered = (c: NeedLine): boolean => c.have >= c.need;

/** Eylem anahtarının açtığı alt ekran (yoksa yalnızca bilgi ikonu). */
export function actionTarget(key: string): "specialize" | "skin" | null {
  if (key === "specialize") return "specialize" as const;
  if (key === "skin_apply") return "skin" as const;
  return null;
}

/** Eylem anahtarının piktogramı (yalnızca ailesi; adı `ui.building.action.<anahtar>` etiketinde). */
export function actionGlyph(key: string): string {
  if (key === "craft" || key === "make_glass") return "craft";
  if (key === "research" || key === "read" || key === "story_listen" || key === "idea_card" || key === "own_book" || key === "map_view" || key === "read_together") return "research";
  if (key === "sell_surplus" || key === "buy_from_trader" || key === "place_order" || key === "trade" || key === "buy_antiques" || key === "market_day") return "market";
  if (key === "skin_apply") return "skin";
  if (key === "specialize") return "specialize";
  return "sparkle";
}

/** Uzmanlık önekli eylem (`carpenter.carve_parts`) bölünür; öneksizse spec null. */
export function splitAction(key: string): { spec: string | null; action: string } {
  const i = key.indexOf(".");
  return i < 0 ? { spec: null, action: key } : { spec: key.slice(0, i), action: key.slice(i + 1) };
}

/** Yükseltme hazır olmasa da onay düğmesi dokunulabilir kalır; uyku hali: yeterli değil. */
export function upgradeBlocked(u: UpgradeView, chosenSpec: string | null): "gates" | "cost" | "spec" | null {
  if (u.gates.length) return "gates";
  if (u.cost.some((c) => !covered(c))) return "cost";
  if (u.needsSpec && !chosenSpec) return "spec";
  return null;
}

/** İlk eksik malzeme/para (kamera için); yoksa null. */
export function firstMissing(lines: readonly NeedLine[]): NeedLine | null {
  return lines.find((c) => !covered(c)) ?? null;
}
