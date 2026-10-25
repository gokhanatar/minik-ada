import type { PlacementStatus, State } from "@minik/core";
import type { SaveRoot } from "@minik/schema";
import type { I18n } from "@minik/i18n";
import type { HudSlots } from "./hud-slots";
import type { PanelArgs } from "./panels/registry";

/**
 * UI sözleşmeleri (docs/46 §3.1–3.2): ui yalnızca seçici okur, eylemi `AppController`'a verir.
 * Durum yazmaz, içerik kimliği bilmez (katalog uygulamadan veri olarak gelir), ham metin taşımaz.
 */

/** Depo okuma yüzü (core `Store` yapısal olarak uyar). */
export interface StoreLike {
  getState(): State;
  subscribe(fn: (s: State) => void): () => void;
}

export type FixKind = "nudgeToValid" | "dropToGround" | "rotate90";
export type PlacementMode = "none" | "ghost" | "selected";

/** Yerleştirme denetleyicisinin UI'ya yansıyan hali (render'daki hayaletin özeti). */
export interface PlacementView {
  mode: PlacementMode;
  status: PlacementStatus | null;
  fixes: readonly FixKind[];
  ref: string | null;
  uid: number | null;
  /** Seçili nesnenin ekran izdüşümü (CSS px); yoksa halka alt şeride yaslanır. */
  anchor: { x: number; y: number } | null;
  /** Hızlı kurma araçları (docs/16 §3.5–3.7); yoksa kapalı sayılır. */
  tools?: PlaceTools;
}

export interface PlaceTools {
  /** Elde dizilebilir yeni nesne (dizi kipi düğmesi görünür). */
  lineable: boolean;
  lineMode: boolean;
  repeat: boolean;
  faceDir: boolean;
  /** Çizilen dizi: konacak ve toplam parça (bedel toplamı = birim bedel x count). */
  line: { count: number; total: number } | null;
}

export const NO_TOOLS: PlaceTools = { lineable: false, lineMode: false, repeat: false, faceDir: false, line: null };

export const NO_PLACEMENT: PlacementView = { mode: "none", status: null, fixes: [], ref: null, uid: null, anchor: null };

/** Döndürme halkasının çapası: nesnenin ekran izdüşümü ve halka yarıçapı (CSS px). */
export interface RotateAnchor {
  x: number;
  y: number;
  r: number;
}

/** Kamera düğme karşılıkları (jestlerin yedeği): çevir, yakınlaş, eğ, seçiliyi odakla. */
export type CameraOp = "orbit_l" | "orbit_r" | "zoom_in" | "zoom_out" | "tilt" | "focus";

export type NavTarget = "me" | "book" | "world";

/** Genel oyun komutu (core `Command` yapısal olarak uyar); panel eylemleri bununla gider. */
export interface UiCommand {
  type: string;
  payload: unknown;
}

export type DispatchResult = { ok: true } | { ok: false; code: string };

/**
 * Denetleyici olayları (`onEvent`). Panel olayları kabuğun yığın aynasını sürer; `command`
 * her `dispatch` sonucudur; `custom` oyun özelliklerinin serbest bildirimidir.
 */
export type AppEvent =
  | { type: "panel.opened"; id: string; args: PanelArgs }
  | { type: "panel.closed"; id: string }
  | { type: "command"; cmd: string; ok: boolean; code: string | null }
  | { type: "custom"; name: string; data: Readonly<Record<string, unknown>> };

/** UI'nın tek eylem kapısı; uygulama (apps/game) yerleştirme denetleyicisi ve depo üzerinden kurar. */
export interface AppController {
  /** Genel komut kapısı: depoya gönderir, sonucu `command` olayı olarak yayar. */
  dispatch(cmd: UiCommand): DispatchResult;
  /** Kayıtlı paneli açar (`panels/registry`); kayıtsız kimlik tanılamaya yazılır. */
  open(panelId: string, args?: PanelArgs): void;
  /** Kimliksiz: en üstteki panel. */
  close(panelId?: string): void;
  onEvent(fn: (e: AppEvent) => void): () => void;
  /** Özelliklerin eklediği HUD düğmeleri. */
  readonly hudSlots: HudSlots;
  beginPlace(ref: string): void;
  confirm(): void;
  cancel(): void;
  applyFix(index: number): void;
  rotate(dir: 1 | -1): void;
  duplicate(): void;
  /** `dy`: yükseklik adımı (+1 yukarı, -1 aşağı); adım boyunu denetleyici belirler. */
  raise(dy: number): void;
  /** Palet tonu (0..11) seçili nesneye. */
  recolor(tone: number): void;
  remove(mode: "store" | "trash"): void;
  select(uid: number | null): void;
  undo(): void;
  redo(): void;
  onPlacement(cb: (v: PlacementView) => void): () => void;
  /** Döndürme halkası: oturum aç, başlangıçtan bu yana açı (derece, saat yönü +), bitir (tek geri al). */
  rotateBegin?(): void;
  rotateBy?(deltaDeg: number): void;
  rotateEnd?(): void;
  /** Döndür düğmesi basılı tutuldu / bırakıldı: sürekli döner, bırakınca tek komut. */
  rotateHold?(dir: 1 | -1, active: boolean): void;
  setLineMode?(on: boolean): void;
  setRepeat?(on: boolean): void;
  setFaceDir?(on: boolean): void;
  onAnchor?(cb: (a: RotateAnchor | null) => void): () => void;
  /** Kamera düğmeleri (tek/iki parmak jestlerinin yedeği). */
  camera?(op: CameraOp): void;
  /** Arayüz sesi (`ui.tap` vb.); ses motoru bağlanınca çalışır, yoksa sessiz. */
  sfx?(cue: string): void;
  /** Kayıtlı planı yaratıma çevirip adaya hayalet olarak getirir (Kur planlar rafı). */
  placePlan?(blueprintId: number): void;
  /** Katalog nesnesinin kaynak planını yaratım taslağı olarak editörde açar (aç ve değiştir). */
  editDef?(ref: string): void;
}

export interface CatalogCategory {
  id: string;
  /** İkon kavram kimliği (ör. `cat.plants`). */
  icon: string;
  labelKey: string;
}

export interface CostLine {
  id: string;
  n: number;
}

export type ItemSize = "small" | "medium" | "large";

/** Kilitli bina kutusunun ipucu: Ada Seviyesi (sayı) ya da başka koşul (resimli, yazısız). */
export type ItemGate = { kind: "as"; n: number } | { kind: "progress"; have: number; need: number } | { kind: "other" };

/**
 * Bina kutusunun aşaması: kilitli silüet -> açık kutu (`ready`) -> adada (`built`) / saklıda (`stored`).
 * Saklı bina bedelsiz yeniden konur; adadaki bina tekrar kurulamaz.
 */
export interface ItemStatus {
  phase: "ready" | "locked" | "built" | "stored";
  gate: ItemGate | null;
  /** Kilidi yeni açılmış varyant: oyuncu henüz görmedi ("yeni" noktası). */
  isNew?: boolean;
}

export interface CatalogItem {
  ref: string;
  nameKey: string;
  category: string;
  /** Küçük resim yokken yuvarlak karonun palet rengi (CSS rengi). */
  tint: string;
  cost: readonly CostLine[];
  /** Bina kutusu mu (varsayılan dekor). */
  kind?: "deco" | "building";
  /** Boyut filtresi için silüet sınıfı. */
  size?: ItemSize;
  /** Renk filtresi için paletteki ana ton (0..11). */
  tone?: number;
  /** Aile kökünün ref'i: bu öğe o kökün seçeneğidir (katalogda kökün karosu altında, dokununca şerit açılır). */
  variantOf?: string;
  /** Bina kutusu aşaması; uygulama içerikten ve kayıttan hesaplar (UI koşul dilini bilmez). */
  status?: (root: SaveRoot) => ItemStatus;
  /** Yapı parçalarından kurulu hazır nesne: karoda "editörde aç" düğmesi çıkar (docs/14 §3.11). */
  editable?: boolean;
}

export interface CurrencyEntry {
  id: string;
  role: "soft" | "unlock" | "premium";
  icon: string;
  labelKey: string;
  /** `a11y.hud.<x>` biçiminde, `{amount}` alan ekran okuyucu etiketi. */
  a11yKey: string;
}

export interface MaterialEntry {
  id: string;
  icon: string;
  nameKey: string;
  tint: string;
}

/** Uygulamanın içerikten derlediği katalog (UI içerik kimliği bilmez, yalnızca taşır). */
export interface UiCatalog {
  categories: readonly CatalogCategory[];
  items: readonly CatalogItem[];
  currencies: readonly CurrencyEntry[];
  materials: readonly MaterialEntry[];
}

/** Nesne küçük resimleri (docs/35 §3.8 aile 1; thumb-baker). Yoksa palet renginde yuvarlak karo. */
export interface ThumbnailProvider {
  url(ref: string, sizePx: number): string | null;
  onChange?(cb: () => void): () => void;
}

/**
 * Prosedürel ikon sprite'ı (`assets/icons/sprite.svg` + `lexicon.json`, icon-forge çıktısı).
 * İkon yerinde çizilir (animasyon sınıfları `is-act` / `is-hold` / `is-still` kökte değişebilsin);
 * sprite'ta olmayan kimlik için geometrik yedek çizilir.
 */
export interface IconSprite {
  /** Tam `<svg>` işaretlemesi; iç kimlikler `instance` ile benzersizleştirilir. Yoksa null. */
  svg(iconId: string, instance: number): string | null;
  /** Sözlükteki RTL aynalama bayrağı; kimlik yoksa null. */
  mirrorInRtl(iconId: string): boolean | null;
  /** Sprite animasyon stili; belgeye bir kez eklenir. */
  css: string;
}

export type UiLog = (sys: string, ev: string, data?: Record<string, string | number | boolean>) => void;

export interface UiDeps {
  store: StoreLike;
  i18n: I18n;
  controller: AppController;
  catalog: UiCatalog;
  thumbnails?: ThumbnailProvider | null;
  icons?: IconSprite | null;
  log?: UiLog;
  /** "Yakında" yer tutucuları görünsün mü (derleme ayarı; yoksa görünür). Her açılışta okunur. */
  soon?: () => boolean;
}
