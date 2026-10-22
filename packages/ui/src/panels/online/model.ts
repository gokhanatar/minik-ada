/**
 * Çevrim içi paneller sözleşmesi (docs/40 §3.5, docs/29 §3.3/§3.8). UI servis, Firebase ve ağ
 * bilmez: oyun özelliği (`apps/game/src/features/online`) görünümü hesaplar, eylemleri (ebeveyn
 * kapısı dahil) `args.source` ile üstlenir. Paneller yalnızca bayrak AÇIKKEN ve kaynak verilmişse
 * açılır; 1.0 yayınında hiçbir yerden açılmaz (K0).
 */

export type AccountStateView = "local_only" | "guest" | "linked" | "deletion_pending";
export type ConsentStateView = "none" | "pending" | "granted" | "revoked";
export type SyncStateView = "disabled" | "idle" | "pending" | "syncing" | "conflict" | "error";

export interface AccountView {
  account: AccountStateView;
  consent: ConsentStateView;
  sync: SyncStateView;
  /** Servis kullanılabilir mi (ör. App Check başarısızsa false). */
  available: boolean;
}

export type OnlineResult = { ok: true } | { ok: false; code: string };

export interface AccountActions {
  /** Ebeveyn kapısı sonrası onay talebi (bulut yedek). */
  requestConsent(): Promise<OnlineResult>;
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
  /** Ebeveyn kapısı sonrası kabul / ret. */
  resolve(requestId: string, decision: "approve" | "decline"): Promise<OnlineResult>;
  remove(playerId: string): Promise<OnlineResult>;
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
}

export interface VisitsSource extends OnlineSourceBase<VisitsView> {
  visit(ownerId: string): Promise<OnlineResult>;
  leaveSticker(ownerId: string, sticker: number): Promise<OnlineResult>;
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
