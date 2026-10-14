/**
 * Mağaza paneli sözleşmesi (docs/66 İP-03, docs/25 §3.7-3.10). Panel yalnızca veri görür: ürün
 * kartlarını, fiyat dizgisini (mağazanın yerelleştirdiği hali), kapı sorusunu ve sonuç bildirimini
 * oyun özelliği (`apps/game/src/features/store`) hesaplar ve `store.view` özel olayıyla yayar;
 * panel eylemleri `store.action` özel olayıyla geri gider. UI paketi mağaza/platform bilmez.
 *
 * Karanlık desen yasakları (docs/25 §3.10) sözleşmede yapısal: geri sayım, stok, indirim,
 * üstü çizili/çıpa fiyat alanı yoktur; kartta yalnızca tek fiyat dizgisi taşınır.
 */

export const STORE_PANEL_ID = "store";
export const STORE_VIEW_EVENT = "store.view";
export const STORE_ACTION_EVENT = "store.action";

/** buy: satın alınabilir · owned: sahip · pending: ebeveyn onayı bekleniyor · limit: aylık sınır dolu (düğme uyur). */
export type StoreCardState = "buy" | "owned" | "pending" | "limit";

/** Paket içeriğinden bir satır (resimli liste): `ref` katalog/küçük resim için, `kind` yedek ikon için. */
export interface StoreContentEntry {
  ref: string;
  nameKey: string;
  kind: string;
}

export interface StoreCard {
  id: string;
  nameKey: string;
  descKey: string | null;
  /** Kart resmi: ikon kavram kimliği (bölüme göre). */
  picture: string;
  /** Mağazanın yerelleştirilmiş fiyat dizgisi; aynen gösterilir. */
  price: string;
  state: StoreCardState;
  contents: readonly StoreContentEntry[];
}

/** loading: ürünler soruluyor · ready · offline: bağlantı yok · unavailable: bu cihazda mağaza yok. */
export type StoreStatus = "loading" | "ready" | "offline" | "unavailable";

/** Nerede bulunur (satın alma sonrası ekranı, docs/25 §3.9-4). */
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

/** Ebeveyn kapısı sorusu: sayılar panelde dil paketinin sözcükleriyle yazılır (rakam gösterilmez). */
export interface StoreGateView {
  purpose: "purchase" | "restore";
  a: number;
  b: number;
  wrong: number;
}

/** Geliştirici hata enjeksiyonu (yalnızca FakeIap ile, geliştirici derlemesinde). */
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
  /** Satın alma/geri yükleme sürüyor: bütün satın al düğmeleri uyur (çift dokunma, T-09). */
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

/** Olay verisini savunmacı okur; biçim tutmazsa null (panel yükleniyor görünümünde kalır). */
export function readStoreView(data: unknown): StoreView | null {
  if (!isRec(data) || typeof data["status"] !== "string" || !STATUSES.has(data["status"]) || !Array.isArray(data["cards"])) return null;
  return data as unknown as StoreView;
}

export interface CardButton {
  /** Düğme uyur (dokunulabilir ama satın alma başlatmaz; sınır kartında açıklama çıkar). */
  sleep: boolean;
  /** Satın al düğmesi görünür mü (sahip/bekleyen kartta düğme yerine durum etiketi). */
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

/** Satın alma sonrası "nerede bulunur" metni. */
export function whereKey(where: StoreWhere): string {
  return where === "wardrobe" ? "ui.store.done.where_wardrobe" : "ui.store.done.where_build";
}
