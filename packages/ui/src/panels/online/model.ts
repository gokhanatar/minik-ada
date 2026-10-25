/**
 * Çevrim içi paneller sözleşmesi (docs/40 §3.5, docs/29 §3.3/§3.8). UI servis, Firebase ve ağ
 * bilmez: oyun özelliği (`apps/game/src/features/online`) görünümü hesaplar, eylemleri (ebeveyn
 * kapısı dahil) `args.source` ile üstlenir. Paneller yalnızca bayrak AÇIKKEN ve kaynak verilmişse
 * açılır; 1.0 yayınında hiçbir yerden açılmaz (K0).
 */

export type AccountStateView = "local_only" | "guest" | "linked" | "deletion_pending";
/** Yaş bandı (cihazda saklanan TEK yaş verisi; doğum tarihi/yaş sayısı yok). */
export type AgeBandView = "under_13" | "13_15" | "16_17" | "adult";
/** Onayı kim verir: `parent` = doğrulanabilir ebeveyn izni (VPC); `self` = kişinin kendi onayı (tek ekran). */
export type ConsentModeView = "parent" | "self";
export type ConsentStateView = "none" | "pending" | "granted" | "revoked";
export type SyncStateView = "disabled" | "idle" | "pending" | "syncing" | "conflict" | "error";

export interface AccountView {
  account: AccountStateView;
  consent: ConsentStateView;
  sync: SyncStateView;
  /** Servis kullanılabilir mi (ör. App Check başarısızsa false). */
  available: boolean;
  /** Cihazdaki yaş bandı; yaş ekranı yapılmadıysa (ya da `kids` kipinde) `under_13`. Yoksa null. */
  ageBand: AgeBandView | null;
  /** `kids` kipi (Kids Category): yaş ekranı yok, herkese 13 altı kuralları. */
  kidsMode: boolean;
  /** Bant ve ülke eşiğine göre onayı kim verir. */
  consentMode: ConsentModeView;
}

export type OnlineResult = { ok: true } | { ok: false; code: string };

export interface AccountActions {
  /** Ebeveyn kapısı sonrası onay talebi (bulut yedek). */
  requestConsent(): Promise<OnlineResult>;
  /** Ebeveyn alanında onay ve izin kapsamları paneli (kapı arkasında). */
  openConsent(): Promise<OnlineResult>;
  /** Yaş bandını değiştir: ebeveyn kapısı arkasında; sunucu profili varsa kilitli (`band_locked`). */
  changeAge(): Promise<OnlineResult>;
  /** Ebeveyn kapısı sonrası hesap bağlama. */
  link(provider: "apple" | "google" | "email_link"): Promise<OnlineResult>;
  syncNow(): Promise<OnlineResult>;
  signOut(): Promise<OnlineResult>;
}

export interface OnlineSourceBase<V> {
  view(): V;
  subscribe(fn: () => void): () => void;
}

export interface AccountSource extends AccountActions, OnlineSourceBase<AccountView> {}

/** Çatışma kartı (docs/40 §3.5): yalnızca nesnel göstergeler; önerilen kart ve ön seçim yok. */
export interface ConflictCardView {
  device: "this" | "other";
  as: number;
  playTimeSec: number;
  objectCount: number;
  lastChangeAt: number;
  /** Bu kart diğerinden daha yeni mi (güneş işareti). */
  newer: boolean;
}

export interface ConflictView {
  local: ConflictCardView;
  remote: ConflictCardView;
}

export interface ConflictSource extends OnlineSourceBase<ConflictView | null> {
  /** Uzak ya da yerel adayı salt-okunur ziyaret modunda gez. */
  preview(which: "local" | "remote"): Promise<OnlineResult>;
  choose(which: "local" | "remote"): Promise<OnlineResult>;
  /** "Sonra karar ver": oyun yerelde sürer, senkron durur. */
  defer(): void;
}

export interface FriendRow {
  playerId: string;
  /** Takma ad / amblem çözümü uygulamada; UI yalnızca seçilmiş piktogram dizisini çizer. */
  glyphs: readonly string[];
  status: "pending_parent" | "active" | "blocked";
}

export interface RequestRow {
  id: string;
  fromPlayerId: string;
}

export interface FriendsView {
  friends: readonly FriendRow[];
  /** Karşı ebeveyn onayı bekleyen istekler (yalnızca gösterge: kabul/ret Ebeveyn alanındadır). */
  pending: readonly RequestRow[];
  /** Gösterilen QR (modül matrisi) ve eşleşme yükü; yoksa null. */
  qr: { size: number; modules: readonly boolean[]; payload: string } | null;
  /** Ebeveyn kodu (varsa). */
  parentCode: string | null;
  canScan: boolean;
}

export interface FriendsSource extends OnlineSourceBase<FriendsView> {
  showQr(): Promise<OnlineResult>;
  showParentCode(): Promise<OnlineResult>;
  /** QR kamerayla ya da yapıştırılan kodla kullanılır. */
  redeem(payload: string): Promise<OnlineResult>;
  scan(): Promise<OnlineResult>;
  redeemParentCode(code: string): Promise<OnlineResult>;
}

export interface VisitRow {
  /** Ziyaret edilebilir ada: arkadaşın salt-okunur anlık görüntüsü. */
  ownerId: string;
  as: number;
  objectCount: number;
  glyphs: readonly string[];
}

export interface VisitsView {
  islands: readonly VisitRow[];
  /** Ziyaret ederken bırakılabilen hazır çıkartmalar (0..n-1); boşsa çıkartma kapalı. */
  stickers: number;
  /** Alınan, henüz görülmemiş tepki sayısı. */
  received: number;
  /** Gelen çıkartmalar (raporla / kaldır). */
  inbox: readonly InboxRow[];
  /** Arkadaşlarımın yayındaki planları (B5: rafa al). */
  plans: readonly FriendPlanView[];
}

export interface VisitsSource extends OnlineSourceBase<VisitsView> {
  visit(ownerId: string): Promise<OnlineResult>;
  leaveSticker(ownerId: string, sticker: number): Promise<OnlineResult>;
  /** Gelen çıkartmayı raporla: rapor panelini açar (ebeveyn kapısı gerekmez). */
  reportSticker(reactionId: string): void;
  /** Gelen çıkartmayı kaldır. */
  dismissSticker(reactionId: string): Promise<OnlineResult>;
  /** Arkadaşımın planını yerel rafa al (kaynak amblemiyle; ebeveyn kapısı: plan içe aktarma). */
  shelvePlan(planId: string): Promise<OnlineResult>;
  /** Arkadaşımın planını raporla (rapor paneli; ebeveyn kapısı gerekmez). */
  reportPlan(planId: string): void;
}

export function isSource<V>(x: unknown): x is OnlineSourceBase<V> {
  const s = x as OnlineSourceBase<V> | null;
  return typeof s === "object" && s !== null && typeof s.view === "function" && typeof s.subscribe === "function";
}

/** Oynama süresi çubuğu için 0..1 (en çok 20 saat tavan; metinsiz gösterge). */
export function playBar(sec: number): number {
  return Math.max(0, Math.min(1, sec / (20 * 3600)));
}

/** Nesne sayısı -> ada silüeti boyutu (küçük / orta / büyük). */
export function sizeClass(objects: number): "s" | "m" | "l" {
  return objects < 150 ? "s" : objects < 500 ? "m" : "l";
}

// ---- Tarafsız yaş ekranı (ADR 0010 madde 3) --------------------------------------------------------------------

/**
 * Yaş ekranı: yalnızca çevrim içi bir özellik İLK KEZ açılırken çıkar. Yönlendirme yok: varsayılan yaş ve ipucu yoktur.
 * Seçilen yaş sayısı yalnızca banda çevrilir; yaş cihazda saklanmaz.
 */
export interface AgeGateView {
  /** Tekerlek aralığı (artan, sabit sıra). */
  min: number;
  max: number;
  /** Zaten bir bant varsa ve değiştiriliyorsa true. */
  changing: boolean;
}

export interface AgeGateSource extends OnlineSourceBase<AgeGateView> {
  confirm(age: number): Promise<OnlineResult>;
  /** Vazgeç: çevrim içi özellik açılmaz. */
  cancel(): void;
}

// ---- Ebeveyn onayı ve izin kapsamları (docs/29 §3.6, docs/33 §4) -----------------------------------------------

export interface ConsentScopeFlags {
  cloudSave: boolean;
  friends: boolean;
  stickers: boolean;
  publish: boolean;
}

export type ConsentScopeName = keyof ConsentScopeFlags;

export interface ConsentView {
  mode: ConsentModeView;
  state: ConsentStateView;
  /** Şu an açık kapsamlar (onay verilmişse sunucu kaydı). */
  scopes: ConsentScopeFlags;
  /** Bu derlemede sunulabilen kapsamlar (bayraklara göre). */
  offered: ConsentScopeFlags;
  /** Doğrulama beklenirken bitiş zamanı (ms); yoksa null. */
  pendingUntil: number | null;
  band: AgeBandView | null;
}

export interface ConsentSource extends OnlineSourceBase<ConsentView> {
  /** İzin iste. `ebeveyn` modunda ebeveyn e-postası sağlayıcıya iletilir (saklanmaz); `kendi` modunda tek ekran onayı. */
  request(scopes: ConsentScopeFlags, parentContact?: string): Promise<OnlineResult>;
  /** Verilmiş onayın kapsamlarını aç/kapa. */
  setScopes(scopes: ConsentScopeFlags): Promise<OnlineResult>;
  /** Bekleyen doğrulamayı sağlayıcıya sor / durumu yenile. */
  refresh(): Promise<OnlineResult>;
  /** Onayı geri çek (her an). */
  revoke(): Promise<OnlineResult>;
}

// ---- Ebeveyn alanı (B3): arkadaşlıklar, yedekler, veri hakları, raporla/engelle -----------------------------------

/** Ebeveyn alanındaki çevrim içi girişler. Hepsi ebeveyn kapısı arkasından açılır; çocuk HUD'ında yoktur. */
export type ParentEntryId = "consent" | "friends" | "backups" | "data";

/** Profil kartı (docs/29 §3.7): amblem (3 nokta) + kapalı kümeden takma ad kimlikleri. Ham ad yoktur. */
export interface CardView {
  adjId: string;
  nounId: string;
  emblem: readonly [number, number, number];
  /** Yalnızca yetişkin izleyiciye gelen serbest takma ad; 13 altı izleyiciye sunucu göndermez. */
  nickText?: string;
}

export interface ParentRequestRow {
  id: string;
  card: CardView;
  via: "qr" | "code";
  /** Bu tarafın ebeveyni onayladı mı / karşı taraf onayladı mı. */
  mineApproved: boolean;
  theirApproved: boolean;
  /** Bu taraf için doğrulanabilir ebeveyn izni gerekir (13 altı; ülke eşiği altındaki 13-17). */
  needsParent: boolean;
}

export interface ParentPlayerRow {
  playerId: string;
  card: CardView | null;
}

export interface ParentFriendsView {
  /** Arkadaşlar kapsamı açık mı (kapalıyken liste yoktur; izin panelinden açılır). */
  enabled: boolean;
  loaded: boolean;
  pending: readonly ParentRequestRow[];
  friends: readonly ParentPlayerRow[];
  blocked: readonly ParentPlayerRow[];
}

/** Ebeveyn kapısı sonrası: her arkadaşlık tek tek kabul/ret; mevcut arkadaşı kaldır/engelle; engeli kaldır (docs/29 §3.8). */
export interface ParentFriendsSource extends OnlineSourceBase<ParentFriendsView> {
  refresh(): Promise<OnlineResult>;
  resolve(requestId: string, decision: "approve" | "decline"): Promise<OnlineResult>;
  remove(playerId: string): Promise<OnlineResult>;
  block(playerId: string): Promise<OnlineResult>;
  unblock(playerId: string): Promise<OnlineResult>;
}

/** Bulut yedek satırı (docs/40 §3.3 `CloudBackup`): Çatışma ekranıyla aynı nesnel göstergeler. */
export interface BackupRow {
  id: string;
  /** `history`: önceki sürüm; `conflict`: seçilmeyen dal (30 gün). */
  kind: "history" | "conflict";
  device: "this" | "other";
  as: number;
  playTimeSec: number;
  objectCount: number;
  /** Son değişiklik (ms). */
  at: number;
}

export interface BackupsView {
  /** Bulut yedek kapsamı açık mı. */
  enabled: boolean;
  loaded: boolean;
  items: readonly BackupRow[];
}

export interface BackupsSource extends OnlineSourceBase<BackupsView> {
  refresh(): Promise<OnlineResult>;
  /** Taze ebeveyn kapısı; şimdiki ada önce bu cihazda yedeklenir, sonra seçilen yedek yeni baş olur. */
  restore(id: string): Promise<OnlineResult>;
}

export type ConsentStateName = ConsentStateView;

export interface DataRightsView {
  loaded: boolean;
  /** Sunucudan özet alınamadıysa (çevrimdışı vb.) hata kodu. */
  error: string | null;
  /** Çevrim içi onay şu an açık mı (durdurma yalnızca açıkken anlamlı). */
  consent: ConsentStateView;
  ageBand: AgeBandView | null;
  counts: { friends: number; pendingRequests: number; blocked: number; visitsMade: number; stickersReceived: number; reportsFiled: number; plansPublished: number; backups: number } | null;
  hasCloudSave: boolean;
  /** Bekleyen hesap silme: `executeAfter` (ms) kalıcı silmenin başlayacağı gün (geri sayım gösterilmez, K15). */
  deletion: { state: "none" | "requested"; executeAfter: number | null };
  /** Silme onayı için ekranda gösterilen 4 haneli sayı (basılmadıysa null). */
  confirmCode: string | null;
}

export interface DataRightsSource extends OnlineSourceBase<DataRightsView> {
  refresh(): Promise<OnlineResult>;
  /** Sunucu veri paketini indirir ve paylaşır/kaydeder. */
  exportData(): Promise<OnlineResult>;
  /** Onayı geri çek + bulut senkron durdur; yerel oyun sürer. */
  stopOnline(): Promise<OnlineResult>;
  /** Silme onay sayısını gösterir. */
  beginDelete(): void;
  cancelBeginDelete(): void;
  /** Taze ebeveyn kapısı + doğru sayı: hesabı siler (30 gün geri alma penceresi). */
  deleteAccount(typed: string): Promise<OnlineResult>;
  /** Bekleyen silmeyi pencere içinde geri al. */
  cancelDeletion(): Promise<OnlineResult>;
}

/** Raporla / engelle (docs/33 §3.5): çocuk için ebeveyn kapısı gerekmez; hazır kategoriler, 13 altında not alanı yok. */
export type ReportCategoryName = "offensive" | "bothering";
export const REPORT_CATEGORIES_UI: readonly ReportCategoryName[] = ["offensive", "bothering"];

export interface ReportView {
  target: "island" | "sticker" | "plan" | "showcase";
  /** İsteğe bağlı 200 karakterlik not yalnızca yetişkin profilde sorulur. */
  allowNote: boolean;
  /** Raporlanan zaten gönderildi mi (teşekkür + "büyüğüne de söyle" gösterilir). */
  sent: boolean;
  blocked: boolean;
}

export interface ReportSource extends OnlineSourceBase<ReportView> {
  report(category: ReportCategoryName, note?: string): Promise<OnlineResult>;
  block(): Promise<OnlineResult>;
}

/** Gelen çıkartma satırı (Ziyaret panelinde): raporla ya da kaldır. */
export interface InboxRow {
  id: string;
  sticker: number;
  fromPlayerId: string | null;
}

// ---- Plan yayını (B4, docs/30 §3.9, docs/32, docs/33 §3.4) ------------------------------------------------------------

/**
 * Sunucudaki durum (resim): bekliyor / yayında / reddedildi / inceleniyor. `reviewing` = şikâyetle gizlenen (`hidden`) plan: sahibine
 * "bekliyor" DEĞİL "inceleniyor" görünür (moderatör bakıyor; yükleme beklemesi değildir). Başkasına hiç görünmez.
 */
export type PublishStatusView = "pending" | "approved" | "rejected" | "reviewing";
/** Ret nedeni kategorisi (resim; serbest açıklama yok): ad / plan biçimi / sınır / onay / insan incelemesi. */
export type PublishReasonView = "name" | "plan" | "limit" | "consent" | "review";

/** Yerel plan rafındaki yayın adayı. Küçük resim YEREL üretilir ve sunucuya gitmez (SHR-C05). */
export interface PublishCandidate {
  id: number;
  /** Yerel plan adı (serbest metin; yalnızca yetişkin yayınlayabilir); yoksa null (yalnızca amblem). */
  name: string | null;
  parts: number;
  /** Yerel küçük resim ref'i (`-<yaratımId>`); yaratımı olmayan (içe aktarılan) planda null. */
  thumbRef: string | null;
  /** Desteksiz parça içeriyor: yayınlanamaz. */
  draft: boolean;
}

export interface PublishedRow {
  planId: string;
  status: PublishStatusView;
  name: string | null;
  parts: number;
  reason: PublishReasonView | null;
  thumbRef: string | null;
  /** Yerel küçük resmin KALICI veri adresi (~96 px; oturumlar arası önbellek; yaratım silinse de kalır); yoksa null. */
  thumbData: string | null;
  /** Sunucu henüz görmedi (yükleme sürüyor); bekliyor gibi gösterilir. */
  uploading: boolean;
  /** Göz atma kategorisi (kapalı küme). */
  category: PlanCategoryView | null;
}

/** Keşfet kategorileri (kapalı küme; serbest metin/etiket/arama yok). Simge katalog kategorisindendir. */
export type PlanCategoryView = "home" | "nature" | "lights" | "decor" | "paths";
export const PLAN_CATEGORY_VIEWS: readonly PlanCategoryView[] = ["home", "nature", "lights", "decor", "paths"];
export const PLAN_CATEGORY_ICON: Readonly<Record<PlanCategoryView, string>> = {
  home: "icon.cat.furniture",
  nature: "icon.cat.plants",
  lights: "icon.cat.lights",
  decor: "icon.cat.decor",
  paths: "icon.cat.paths_fences",
};

export interface PublishView {
  /** Yayın izni (kapsam) açık ve çevrim içi mi. Kapalıysa yalnızca ipucu + ebeveyn alanı yönlendirmesi çıkar. */
  enabled: boolean;
  loaded: boolean;
  /** Ad kuralı: `closed` = 13 altı ve 13-17 (yalnız amblem, kapalı küme); `free` = yetişkin serbest ad (sunucu süzgeci + insan incelemesi). */
  nameMode: "closed" | "free";
  /** Yayın için ebeveyn kapısı gerekir (13 altı). */
  needsGate: boolean;
  candidates: readonly PublishCandidate[];
  published: readonly PublishedRow[];
}

export interface PublishSource extends OnlineSourceBase<PublishView> {
  refresh(): Promise<OnlineResult>;
  /**
   * Seçili planı yayınla. `withName` yalnızca `nameMode === "free"` iken anlamlıdır. 13 altında ebeveyn kapısı, `moderationCheck`
   * (serbest ad) ve yükleme kaynakta yapılır; karar sunucudadır (durum `view().published`).
   */
  publish(planId: number, opts: { withName: boolean; category?: PlanCategoryView }): Promise<OnlineResult>;
  /** Yayından çek (anında). */
  unpublish(planId: string): Promise<OnlineResult>;
  /** İzin kapalıyken: ebeveyn kapısı arkasında izin panelini aç. */
  openConsent(): Promise<OnlineResult>;
}

// ---- Ziyaretçi defteri (B4, docs/29 §3.10) ----------------------------------------------------------------------------

/** Defterdeki gönderen: amblem + kapalı küme takma ad (yetişkin izleyiciye serbest ad). Arkadaşlık bittiyse kart yoktur. */
export interface GuestbookRow {
  id: string;
  sticker: number;
  /** Gönderen profil (raporla). */
  fromPlayerId: string | null;
  card: CardView | null;
  /** Bırakıldığı an (ms); bilinmiyorsa null. */
  at: number | null;
}

export interface GuestbookView {
  /** Çıkartma alma izni açık mı (kapalıysa defter boş ve ipucu çıkar). */
  enabled: boolean;
  loaded: boolean;
  items: readonly GuestbookRow[];
}

export interface GuestbookSource extends OnlineSourceBase<GuestbookView> {
  refresh(): Promise<OnlineResult>;
  /** Defterden kaldır (çocukta ebeveyn kapısı gerekmez; kendi defterini temizlemek korumadır). */
  remove(id: string): Promise<OnlineResult>;
  /** Raporla: rapor panelini açar (ebeveyn kapısı gerekmez; docs/33 §3.5). */
  report(id: string): void;
}

// ---- Haftalık tema vitrini (B5; ADR 0010, docs/28 §3.7) --------------------------------------------------------------

/**
 * Vitrin öğesinin durumu (resim): `reviewing` = şikâyetle gizlenmiş (moderatör bakıyor). SIRALAMA, PUAN, OY SAYISI YOKTUR; tepki yalnızca
 * hazır çıkartma ve hiçbir yerde sayı olarak gösterilmez (sahibine yalnız alınan çıkartma TÜRLERİ).
 */
export type ShowcaseStatusView = "pending" | "approved" | "rejected" | "reviewing";

export interface ShowcaseEntryView {
  entryId: string;
  kind: "plan" | "photo";
  status: ShowcaseStatusView;
  mine: boolean;
  /** Başkasının öğesi: sahibin kartı; küratörlü/yabancı öğede null. */
  card: CardView | null;
  /** Plan türünde parça sayısı. */
  parts: number | null;
  reason: PublishReasonView | null;
  /** Benim bıraktığım hazır çıkartma (0..n-1). */
  myReaction: number | null;
  /** YALNIZ sahibine: alınan çıkartma türleri (sayı yok). */
  received: readonly number[];
  /** Fotoğraf türünde görüntü (nesne adresi; kaynak yükler ve önbelleğe alır); yoksa null (yedek ikon). */
  photoUrl: string | null;
  /** Plan türünde plan kimliği (rafa al / raporla). */
  planId: string | null;
  /** Plan zaten yerel rafta mı. */
  shelved: boolean;
}

export interface ShowcaseWeekView {
  week: number;
  /** Tema anahtarı (oyun çözer; çevrimdışı tema listesiyle aynı); bilinmiyorsa null. */
  themeKey: string | null;
  entries: readonly ShowcaseEntryView[];
}

/** Gönderilebilir plan: kendi YAYINDAKİ planın (sunucuda `approved`) bu hafta henüz gönderilmemiş olanı. */
export interface ShowcaseCandidate {
  planId: string;
  parts: number;
  thumbRef: string | null;
}

export interface ShowcaseView {
  /** Başkalarının vitrinini görmek için arkadaş onayı açık mı (kapalıysa yalnız ipucu). */
  enabled: boolean;
  /** Gönderim izni (yayın kapsamı `publishPlans`) açık mı. */
  canSubmit: boolean;
  loaded: boolean;
  /** Gönderim için ebeveyn kapısı gerekir (13 altı). */
  needsGate: boolean;
  /** Hazır çıkartma sayısı (0 ise tepki kapalı). */
  stickers: number;
  /** `public` kitle seçilebilir mi (yalnız yetişkin + `online.publicDiscovery` + doğrulama sunucuda). */
  canPublic: boolean;
  /** Bu haftanın vitrini. */
  current: ShowcaseWeekView;
  /** Geçmiş haftalar (arşiv, okunur): yeniden eskiye. */
  archive: readonly ShowcaseWeekView[];
  /** Bu hafta gönderilebilecek yayındaki planlar. */
  candidates: readonly ShowcaseCandidate[];
  /** Bu hafta gönderim hakkı kaldı mı (hafta sınırı). */
  canSendMore: boolean;
}

export interface ShowcaseSource extends OnlineSourceBase<ShowcaseView> {
  refresh(): Promise<OnlineResult>;
  /** Yayındaki planı bu haftanın vitrinine gönder (13 altı: ebeveyn kapısı). */
  sendPlan(planId: string, opts: { audience: "friends" | "public" }): Promise<OnlineResult>;
  /** Fotoğraf çek ve gönder: foto kipi açılır, çekim bitince gönderilir (panel kapanır). Kitle her zaman arkadaşlardır. */
  sendPhoto(): Promise<OnlineResult>;
  /** Hazır çıkartma bırak (bu haftanın başkasının öğesine). */
  react(entryId: string, sticker: number): Promise<OnlineResult>;
  /** Kendi öğeni geri çek. */
  remove(entryId: string): Promise<OnlineResult>;
  /** Planı yerel rafa al (kaynak amblemiyle; ebeveyn kapısı: plan içe aktarma). */
  shelve(entryId: string): Promise<OnlineResult>;
  /** Raporla: rapor panelini açar (ebeveyn kapısı gerekmez). */
  report(entryId: string): void;
  /** İzin kapalıyken ebeveyn kapısı arkasında izin panelini aç. */
  openConsent(): Promise<OnlineResult>;
}

// ---- Keşfet (B5; ADR 0010, docs/29 §3.11, docs/32 §3.7) ----------------------------------------------------------------

export interface DiscoverItemView {
  planId: string;
  parts: number;
  category: PlanCategoryView;
  /** Moderatör küratörlü seçkisinde mi. */
  curated: boolean;
  /** Sahibin kartı (arkadaş/herkese açık yetişkin); küratörlü/yabancı öğede null. */
  card: CardView | null;
  /** Serbest plan adı: yalnız yetişkin izleyiciye gelir. */
  name: string | null;
  shelved: boolean;
  /** Arkadaşımın planı (arkadaş adasında da listelenir). */
  friend: boolean;
}

export interface DiscoverView {
  /** Keşfet açık mı (etkin onay). */
  enabled: boolean;
  loaded: boolean;
  /** Seçili kategori (null = tümü). Arama ve serbest metin YOKTUR. */
  category: PlanCategoryView | null;
  items: readonly DiscoverItemView[];
}

export interface DiscoverSource extends OnlineSourceBase<DiscoverView> {
  refresh(): Promise<OnlineResult>;
  /** Kategori ile göz at (null = tümü). */
  pick(category: PlanCategoryView | null): Promise<OnlineResult>;
  /** Planı yerel rafa al (kaynak amblemiyle; ebeveyn kapısı: plan içe aktarma). */
  shelve(planId: string): Promise<OnlineResult>;
  /** Raporla: rapor panelini açar (ebeveyn kapısı gerekmez). */
  report(planId: string): void;
  openConsent(): Promise<OnlineResult>;
}

// ---- Arkadaş planları (B4 açığı: rafa al) ----------------------------------------------------------------------------

/** Arkadaşımın YAYINDAKİ planı (Ziyaret panelinde arkadaş adalarının altında): rafa al / raporla. */
export interface FriendPlanView {
  planId: string;
  parts: number;
  category: PlanCategoryView;
  card: CardView | null;
  /** Serbest plan adı: yalnız yetişkin izleyiciye gelir (13 altına sunucu göndermez). */
  name: string | null;
  shelved: boolean;
}
