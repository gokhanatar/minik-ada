/**
 * Dünya paneli sözleşmesi (docs/66 İP-12, docs/29 §3.1, docs/28, docs/30). UI içerik kimliği
 * bilmez ve servis/platform bilmez: oyun özelliği (`apps/game/src/features/world`) görünümü
 * hesaplar, eylemleri (ziyaret, ebeveyn kapılı plan kodu, komut gönderimi) `WorldActions`
 * ile üstlenir. Kapalı bayraklı alt sekmeler görünümde hiç yoktur (docs/29: DOM'da yok).
 */

export type WorldTab = "islands" | "plans" | "theme" | "event" | "friends" | "map" | "discover";

export interface SampleCard {
  id: string;
  nameKey: string;
  /** Örnek adanın Ada Seviyesi. */
  as: number;
  objects: number;
  /** Amblem parçaları (şekil, renk, simge); kimlik çözümü uygulamada. */
  emblem: readonly string[] | null;
}

export interface PlanCard {
  id: number;
  /** Oyuncunun verdiği ad (ikincil etiket); yoksa null. */
  name: string | null;
  parts: number;
  /** Desteksiz parça içeriyor: dışa aktarılamaz. */
  draft: boolean;
  imported: boolean;
  /** Rafa al ile gelen planın KAYNAK amblemi (3 simge); kod yapıştırmada ve kendi planında null. */
  from: readonly number[] | null;
}

export type PlanPreview =
  | { ok: true; parts: number; missing: number; duplicate: boolean; name: string | null; legacy: number }
  | { ok: false; code: string };

export interface ThemeCard {
  key: string;
  /** Tema resmi anahtarı (varlık); çizim uygulamanın resim sağlayıcısında. */
  picture: string;
  done: boolean;
  current: boolean;
}

export interface ShopItemView {
  event: string;
  /** Ürün (dekor) kimliği: küçük resim anahtarı. */
  id: string;
  nameKey: string;
  price: number;
  owned: boolean;
  affordable: boolean;
}

export interface EventShopView {
  event: string;
  nameKey: string;
  /** Jeton para birimi kimliği (katalog ikonu). */
  token: string;
  balance: number;
  stall: string | null;
  items: readonly ShopItemView[];
}

export interface ShopView {
  /** ETKİN etkinliklerin jeton dükkânları. */
  events: readonly EventShopView[];
  /** Anı Dükkânı: geçmiş etkinliklerin alınmamış ürünleri (Sikke fiyatı). */
  memory: readonly ShopItemView[];
  sikke: number;
}

export const EMPTY_SHOP: ShopView = { events: [], memory: [], sikke: 0 };

export interface WorldView {
  tabs: readonly WorldTab[];
  /** Örnek adada gezintidesin (eve dön düğmesi). */
  visiting: boolean;
  samples: readonly SampleCard[];
  plans: readonly PlanCard[];
  /** Bu haftanın teması (yoksa null) ve geçmiş haftalar. */
  theme: readonly ThemeCard[];
  shop: ShopView;
  /** Arkadaşlar alt sekmesi (bayrak açıksa). */
  friends: number;
}

export const EMPTY_WORLD: WorldView = { tabs: ["islands", "plans", "theme", "event"], visiting: false, samples: [], plans: [], theme: [], shop: EMPTY_SHOP, friends: 0 };

export type ActionResult = { ok: true } | { ok: false; code: string };

/** Panelin dünyaya dokunduğu tek yüz (komutlar dahil). */
export interface WorldActions {
  visit(id: string): ActionResult;
  leave(): void;
  /** Ebeveyn kapısı sonrası plan kodu; kapı geçilmezse null. */
  exportPlan(id: number): Promise<string | null>;
  previewPlan(code: string): PlanPreview;
  /** Ebeveyn kapısı sonrası içe aktarma. */
  importPlan(code: string): Promise<ActionResult>;
  markTheme(key: string): ActionResult;
  buy(event: string, item: string): ActionResult;
  buyMemory(event: string, item: string): ActionResult;
  /** Çevrim içi paneller (yalnızca bayrak + derleme değişkeni açıkken sağlanır; docs/29). */
  openOnline?: ((panel: WorldOnlinePanel) => void) | undefined;
  /** Bu çevrim içi giriş bu derlemede ve bayraklarda sunuluyor mu (yoksa düğme hiç çıkmaz). `openOnline` ile birlikte sağlanır. */
  onlineAvailable?: ((panel: WorldOnlinePanel) => boolean) | undefined;
}

/** Dünya'dan açılan çevrim içi paneller: hesap, arkadaş ekle, arkadaş adaları, plan yayını (Planlar), ziyaretçi defteri (alt satır). */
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

/** Plan kodu alanı: boşlukları ve satır sonlarını atar (yapıştırma payı). */
export function cleanCode(raw: string): string {
  return raw.replace(/\s+/g, "");
}

/** Ödül uçuşu: kutlamada gösterilecek en çok açılım sayısı. */
export const LEVELUP_MAX_PICS = 6;

export interface LevelUpUnlock {
  ref: string;
  /** Küçük resmi olmayan açılım (düğme/özellik) için ikon kavramı. */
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
