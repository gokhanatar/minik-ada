import type { UiCommand } from "../../types";

/**
 * Defter paneli sözleşmesi (docs/66 İP-12, docs/26, docs/27). UI içerik kimliği bilmez: oyun
 * özelliği (`apps/game/src/features/book`) görünümü kayıttan hesaplar ve `BookSource` ile verir;
 * panel yalnızca veriyi çizer, eylemleri genel komut kapısından (`controller.dispatch`) gönderir.
 * Her hedef resimle anlatılır: `ref` (içerik kimliği, küçük resim / katalog ikonu) ya da
 * `action` (hedef türü, eylem ikonu).
 */

export interface PicView {
  /** İçerik kimliği; küçük resim ya da katalog ikonu için. */
  ref: string | null;
  /** Hedef türü (`place`, `craft`...); `ref` çizilemezse eylem ikonu. */
  action: string;
}

export interface RewardView {
  ref: string;
  /** 0 = tek parça (tarif, kozmetik); aksi halde miktar. */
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
  /** Yalnızca yaratıcı öneri ve günlük gizlenebilir (docs/27 §3.1). */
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
  /** Ulaşılan damgalar (ödülsüz). */
  stamps: readonly number[];
  /** Tüm damga eşikleri (sönük olanlar da gösterilir). */
  marks: readonly number[];
}

export interface BookView {
  /** Defter düğmesindeki tek nokta: alınabilir sayfa ya da başarım kademesi. */
  dot: boolean;
  quests: readonly QuestCardView[];
  /** Günlük "bugün ne yapsam?" rafı; AS 6 öncesi null. */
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
  /** Görünüm değişince çağrılır; dönen fonksiyon aboneliği kaldırır. */
  subscribe(fn: () => void): () => void;
}

export function isBookSource(x: unknown): x is BookSource {
  return typeof x === "object" && x !== null && typeof (x as BookSource).view === "function" && typeof (x as BookSource).subscribe === "function";
}

export type BookTab = "quests" | "collection" | "achievements";
export const BOOK_TABS: readonly BookTab[] = ["quests", "collection", "achievements"];

// --- Komutlar (panel eylemleri) ---
export const claimQuestCmd = (quest: string): UiCommand => ({ type: "quest.claim", payload: { quest } });
export const pinQuestCmd = (quest: string | null): UiCommand => ({ type: "quest.pin", payload: { quest } });
export const hideQuestCmd = (quest: string, hidden: boolean): UiCommand => ({ type: "quest.hide", payload: { quest, hidden } });
export const takeDailyCmd = (quest: string): UiCommand => ({ type: "quest.takeDaily", payload: { quest } });
export const claimPageCmd = (page: string): UiCommand => ({ type: "collection.claimPage", payload: { page } });
export const claimAchievementCmd = (id: string): UiCommand => ({ type: "collection.claimAchievement", payload: { id } });

/** İlerleme halkası için tamsayı olmayan oran (yalnızca çizim; durum değil). */
export function ratio(n: number, of: number): number {
  return of <= 0 ? 0 : Math.min(1, Math.max(0, n / of));
}

/** Hedef 1-5 ise adet noktaları, daha büyükse null (yalnızca halka + rakam; plan §5.4). */
export function dots(of: number): number | null {
  return of >= 1 && of <= 5 ? of : null;
}

/** Sayfadaki çıkartma ızgarası sütunu: 24 yuvaya kadar dar ekranda 4 sütun. */
export function gridCols(total: number): number {
  return total <= 8 ? 4 : total <= 12 ? 4 : 6;
}

/** Kategori sekmesi sırası: kapak sayfasındaki sıra sabit (docs/26 §3.1). */
export const CATEGORY_ORDER = ["furniture", "decor", "clothing", "hair", "pet", "building", "material", "theme", "music", "discovery", "sea", "seed", "recipe", "card", "creation", "pack"] as const;

export function sortCategories<T extends { kind: string }>(list: readonly T[]): T[] {
  const ix = (k: string) => {
    const i = (CATEGORY_ORDER as readonly string[]).indexOf(k);
    return i < 0 ? CATEGORY_ORDER.length : i;
  };
  return [...list].sort((a, b) => ix(a.kind) - ix(b.kind));
}
