import { importIsland, readMinikHeader, sha256, toHex, type ImportContent, type ImportReport, type IslandSnapshot, type MinikHeader } from "@minik/core";
import { Listeners, now, sErr, sOk, UNAVAILABLE, type ServiceResult, type Unsubscribe } from "./result";

/**
 * Sosyal sözleşme (docs/29 §3.5). 1.0 `LocalSocialService`: yalnızca gömülü örnek adalar ve
 * içe aktarılan `.minik` dosyaları gezilir; arkadaşlık/çıkartma/görünürlük `unavailable`.
 * Ziyaret edilen her dosya oyuncu dosyalarıyla aynı doğrulayıcıdan (`importIsland`) geçer.
 */

export type SnapshotRef = { source: "sample"; id: string } | { source: "imported"; localId: string } | { source: "remote"; ownerId: string; snapshotVer: number };

export interface SocialCapabilities {
  samples: boolean;
  imports: boolean;
  friends: boolean;
  visitRemote: boolean;
  stickers: boolean;
  challenge: boolean;
  discovery: boolean;
  /** Arkadaşlara plan yayınlama (docs/30 §3.9, B4): çevrim içi + yayın onayı (`publishPlans`). */
  publishPlans: boolean;
}

export interface IslandCard {
  ref: SnapshotRef;
  header: MinikHeader | null;
}

export interface OpenedSnapshot {
  ref: SnapshotRef;
  snapshot: IslandSnapshot;
  report: ImportReport;
  /** Görev/kayıt için değişmez başvuru (docs/47 Visit.snapshotHash). */
  snapshotHash: string;
  /** Ziyaret moduna verilecek ham `.minik` baytları (çevrim içi uygulamalar doldurur). */
  bytes?: Uint8Array;
}

/** Karşı profilin kartı (docs/29 §3.8): amblem + takma ad kimlikleri; ham ad yok. `nickText` yalnızca yetişkin izleyiciye (ADR 0010). */
export interface PlayerCard {
  nick: { adjId: string; nounId: string };
  emblem: readonly [number, number, number];
  nickText?: string;
}

export interface Friend {
  playerId: string;
  addedVia: "qr" | "code";
  status: "pending_parent" | "active" | "blocked";
  /** Sunucudan gelen kart (çevrim içi uygulamalar doldurur; ebeveyn alanı için). */
  card?: PlayerCard | null;
}

export interface FriendRequest {
  id: string;
  fromPlayerId: string;
  /** Ebeveyn alanı alanları (çevrim içi uygulamalar doldurur). */
  other?: PlayerCard;
  side?: "from" | "to";
  /** Bu tarafın ebeveyn onayı verildi mi / karşı taraf onayladı mı. */
  mineApproved?: boolean;
  theirApproved?: boolean;
  /** Bu taraf için doğrulanabilir ebeveyn izni gerekir (13 altı; ülke eşiği altındaki 13-17). */
  needsParent?: boolean;
  expiresAt?: number;
}

export interface BlockedPlayer {
  playerId: string;
  at: number;
  card: PlayerCard | null;
}

/** QR taranınca görünen önizleme (docs/29 §3.8 adım 2-3): ev sahibinin amblemi + takma adı ve eşleşme işareti. */
export interface PairingPreview {
  pairingId: string;
  /** 3 piktogram dizini (0..11); yerel kod yalnızca `unavailable` döner. */
  mark?: readonly [number, number, number];
  host?: { nick: { adjId: string; nounId: string }; emblem: readonly [number, number, number] };
}

export interface Reaction {
  id: string;
  sticker: number;
  seen: boolean;
  /** Gönderen profil (raporla / engelle için; çevrim içi uygulamalar doldurur). */
  fromPlayerId?: string;
  /** Bırakıldığı an (ms; sunucu saati). Ziyaretçi defteri tarihi. */
  at?: number;
}

/** Yayınlanan planın sunucudaki durumu (docs/33 §3.4): bekliyor / yayında / reddedildi / (şikâyetle) gizli. */
export type PublishedPlanStatus = "pending" | "approved" | "rejected" | "hidden";
/** Ret nedeni KATEGORİSİ (resim; serbest açıklama yok): ad / plan biçimi / sınır / onay / insan incelemesi. */
export type PlanRejectKind = "name" | "plan" | "limit" | "consent" | "review";

/** Keşfet kategorisi (kapalı küme, resimli göz atma; serbest metin/arama yok): `PLAN_CATEGORIES` ile aynı. */
export type PlanCategory = "home" | "nature" | "lights" | "decor" | "paths";
export const PLAN_CATEGORY_LIST: readonly PlanCategory[] = ["home", "nature", "lights", "decor", "paths"];

export interface PublishedPlan {
  planId: string;
  ownerId: string;
  status: PublishedPlanStatus;
  audience: "friends" | "public";
  /** Serbest plan adı: yalnızca sahibine ve yetişkin izleyiciye gelir; 13 altı izleyiciye hiç gelmez. */
  name?: string;
  parts: number;
  publishedAt: number;
  reason?: PlanRejectKind;
  /** Yalnızca arkadaş kapsamında: sahibin kartı. */
  owner?: PlayerCard | null;
  /** Göz atma kategorisi (kapalı küme). */
  category?: PlanCategory;
  /** Moderatör küratörlü seçkisinde (Keşfet). Puan/sıralama/oy alanı YOKTUR (ADR 0010). */
  curated?: boolean;
}

/** Haftalık tema vitrini girdisi (ADR 0010): puan, sıralama, oy sayısı YOK; tepki yalnız hazır çıkartma. */
export interface ShowcaseEntry {
  entryId: string;
  ownerId: string;
  /** Sürekli hafta indeksi (sunucu saati); tema istemcide çözülür. */
  week: number;
  kind: "plan" | "photo";
  planId?: string;
  /** Sahibine her durum; başkasına yalnız `approved`. `hidden` = şikâyetle gizli (sahibine "inceleniyor"). */
  status: PublishedPlanStatus;
  audience: "friends" | "public";
  parts?: number;
  publishedAt: number;
  reason?: PlanRejectKind;
  /** Başkasının öğesi: sahibin kartı; küratörlü/yabancı öğede null. */
  owner?: PlayerCard | null;
  mine?: boolean;
  /** Benim bıraktığım hazır çıkartma (0..7). */
  myReaction?: number;
  /** Yalnız sahibine: alınan çıkartma TÜRLERİ (sayı ve gönderen yok). */
  received?: number[];
}
export type ShowcaseScope = "week" | "archive" | "mine";
export interface ShowcaseSnapshot {
  week: number;
  items: ShowcaseEntry[];
}

export interface Visit {
  id: string;
  direction: "out" | "in";
  otherPlayerId: string | null;
  source: "builtin" | "file" | "online";
  islandRef: string;
  snapshotHash: string;
}

export interface Page<T> {
  items: T[];
  cursor: string | null;
}

export type IslandVisibility = "private" | "friends" | "public";
export type SocialEvent = { type: "friends_changed" } | { type: "sticker_received" };

export interface SocialService {
  capabilities(): SocialCapabilities;
  listSampleIslands(): Promise<ServiceResult<IslandCard[]>>;
  listVisitedImports(): Promise<ServiceResult<IslandCard[]>>;
  openSnapshot(ref: SnapshotRef): Promise<ServiceResult<OpenedSnapshot>>;
  listFriends(): Promise<ServiceResult<Friend[]>>;
  createPairingToken(): Promise<ServiceResult<{ payload: string }>>;
  redeemPairingToken(payload: string): Promise<ServiceResult<PairingPreview>>;
  /** `confirmGlyphs`: karşı ekrandaki 3 piktogramın dizini, onluk sayı dizgesi ("0".."11"; tel sözleşmesi `mark`). */
  confirmPairing(pairingId: string, confirmGlyphs: string[]): Promise<ServiceResult<FriendRequest>>;
  createParentCode(): Promise<ServiceResult<{ code: string }>>;
  redeemParentCode(code: string): Promise<ServiceResult<FriendRequest>>;
  listPendingRequests(): Promise<ServiceResult<FriendRequest[]>>;
  resolveRequest(requestId: string, decision: "approve" | "decline"): Promise<ServiceResult<void>>;
  removeFriend(friendId: string): Promise<ServiceResult<void>>;
  blockPlayer(playerId: string): Promise<ServiceResult<void>>;
  /** Engellenen profiller (ebeveyn alanı). Engeli yalnızca `unblockPlayer` kaldırır. */
  listBlocked(): Promise<ServiceResult<BlockedPlayer[]>>;
  unblockPlayer(playerId: string): Promise<ServiceResult<void>>;
  getFriendIsland(friendId: string): Promise<ServiceResult<IslandCard>>;
  recordVisit(target: SnapshotRef): Promise<ServiceResult<Visit>>;
  /** `cell`/`targetUid`: çıkartmanın bırakıldığı yer (docs/29 §3.10 madde 2); verilmezse zemin hücresi 0. */
  leaveSticker(input: { target: SnapshotRef; sticker: number; cell?: number; targetUid?: number }): Promise<ServiceResult<Reaction>>;
  listReceivedStickers(sinceCursor?: string): Promise<ServiceResult<Page<Reaction>>>;
  dismissSticker(reactionId: string): Promise<ServiceResult<void>>;
  getVisibility(): Promise<ServiceResult<IslandVisibility>>;
  setVisibility(v: IslandVisibility): Promise<ServiceResult<void>>;
  /**
   * Plan yayınlama (docs/30 §3.9): `file` = plan dosyası (`MNKP` zarfı; adı çağıran yaş bandına göre hazırlar). Yükleme Storage'dır;
   * sunucu doğrular. Yanıt `planId`; durum `listPublishedPlans` ile okunur (bekliyor / yayında / reddedildi).
   */
  publishPlan(input: { file: Uint8Array; category?: PlanCategory }): Promise<ServiceResult<{ planId: string }>>;
  /** Kendi yayınların (her durum). */
  listPublishedPlans(): Promise<ServiceResult<PublishedPlan[]>>;
  /** Aktif arkadaşların YALNIZCA onaylı planları. */
  listFriendPlans(): Promise<ServiceResult<PublishedPlan[]>>;
  /** Yayından çek: sunucudaki kopya silinir (arkadaşların raflarındaki kopyalar kalır). */
  unpublishPlan(planId: string): Promise<ServiceResult<void>>;
  /** Yayındaki bir planın dosyasını (`MNKP` zarfı) indirir (rafa al); okuma yetkisi sunucu/Storage kuralındadır. Dosyayı çağıran içe aktarma hattından geçirir. */
  fetchPlanFile(planId: string): Promise<ServiceResult<Uint8Array>>;

  // ---- Haftalık tema vitrini ve Keşfet (B5, ADR 0010) ----
  /** Vitrin: `week` bu haftanın görünür öğeleri, `archive` geçmiş haftaların onaylıları (okunur), `mine` kendi öğelerin. */
  listShowcase(scope: ShowcaseScope): Promise<ServiceResult<ShowcaseSnapshot>>;
  /** Kendi YAYINDAKİ planını bu haftanın vitrinine gönder (arkadaş kitlesi; `public` yalnız doğrulanmış yetişkin ve insan incelemesi). */
  submitShowcasePlan(planId: string, audience?: "friends" | "public"): Promise<ServiceResult<{ entryId: string; week: number; status: PublishedPlanStatus }>>;
  /** Oyun içi fotoğraf (JPEG, ≤ 192 KB, üst verisiz): her zaman insan incelemesi; durum `listShowcase("mine")`. */
  submitShowcasePhoto(input: { file: Uint8Array }): Promise<ServiceResult<{ entryId: string }>>;
  /** Hazır çıkartma (0..7); öğe başına tek, bu haftanın başkasının öğesine. */
  reactShowcase(entryId: string, sticker: number): Promise<ServiceResult<void>>;
  /** Kendi öğeni anında geri çek. */
  removeShowcase(entryId: string): Promise<ServiceResult<void>>;
  /** Onaylı vitrin fotoğrafının baytları (JPEG). */
  fetchShowcasePhoto(entryId: string): Promise<ServiceResult<Uint8Array>>;
  /** Keşfet: kapalı kategori ile göz atma (arama yok); kitleyi sunucu belirler. */
  listDiscover(category?: PlanCategory): Promise<ServiceResult<PublishedPlan[]>>;
  onChange(listener: (e: SocialEvent) => void): Unsubscribe;
}

export interface LocalSocialDeps {
  content: ImportContent;
  contentVersion: string;
  /** Gömülü örnek adaların `.minik` baytları (içerik paketinden, docs/29 §3.2). */
  samples: readonly { id: string; bytes: Uint8Array }[];
  /** Ziyaret kaydı komutla yazılır (servis durumu doğrudan yazmaz, docs/46 §3.8). */
  onVisit?: (visit: Visit) => void;
  nameFilter?: (text: string) => boolean;
}

/** "Gezilen adalar" rafı: en çok 12, en eski düşer; kayıt değil önbellek (docs/29 §3.4). */
export const VISITED_SHELF_MAX = 12;

export class LocalSocialService implements SocialService {
  private readonly listeners = new Listeners<SocialEvent>();
  private readonly shelf: { localId: string; bytes: Uint8Array }[] = [];
  private visitSeq = 0;
  private importSeq = 0;

  constructor(private readonly deps: LocalSocialDeps) {}

  capabilities(): SocialCapabilities {
    return { samples: true, imports: true, friends: false, visitRemote: false, stickers: false, challenge: false, discovery: false, publishPlans: false };
  }

  /** İçe aktarılan dosyayı rafa koyar (doğrulama `openSnapshot`'ta). Raf doluysa en eski düşer. */
  addImported(bytes: Uint8Array): string {
    const localId = `imp-${++this.importSeq}`;
    this.shelf.push({ localId, bytes });
    while (this.shelf.length > VISITED_SHELF_MAX) this.shelf.shift();
    return localId;
  }

  listSampleIslands(): Promise<ServiceResult<IslandCard[]>> {
    return now(sOk(this.deps.samples.map((s) => ({ ref: { source: "sample" as const, id: s.id }, header: readMinikHeader(s.bytes) }))));
  }

  listVisitedImports(): Promise<ServiceResult<IslandCard[]>> {
    return now(sOk(this.shelf.map((s) => ({ ref: { source: "imported" as const, localId: s.localId }, header: readMinikHeader(s.bytes) }))));
  }

  private bytesOf(ref: SnapshotRef): Uint8Array | null {
    if (ref.source === "sample") return this.deps.samples.find((s) => s.id === ref.id)?.bytes ?? null;
    if (ref.source === "imported") return this.shelf.find((s) => s.localId === ref.localId)?.bytes ?? null;
    return null;
  }

  openSnapshot(ref: SnapshotRef): Promise<ServiceResult<OpenedSnapshot>> {
    if (ref.source === "remote") return now(UNAVAILABLE);
    const bytes = this.bytesOf(ref);
    if (!bytes) return now(sErr("not_found"));
    const res = importIsland(bytes, { content: this.deps.content, contentVersion: this.deps.contentVersion, ...(this.deps.nameFilter ? { nameFilter: this.deps.nameFilter } : {}) });
    if (!res.ok) return now(sErr("invalid", res.report.reason ?? "rejected"));
    return now(sOk({ ref, snapshot: res.snapshot, report: res.report, snapshotHash: toHex(sha256(bytes)).slice(0, 16) }));
  }

  listFriends(): Promise<ServiceResult<Friend[]>> {
    return now(sOk([]));
  }
  createPairingToken(): Promise<ServiceResult<{ payload: string }>> {
    return now(UNAVAILABLE);
  }
  redeemPairingToken(_payload: string): Promise<ServiceResult<{ pairingId: string }>> {
    return now(UNAVAILABLE);
  }
  confirmPairing(_pairingId: string, _confirmGlyphs: string[]): Promise<ServiceResult<FriendRequest>> {
    return now(UNAVAILABLE);
  }
  createParentCode(): Promise<ServiceResult<{ code: string }>> {
    return now(UNAVAILABLE);
  }
  redeemParentCode(_code: string): Promise<ServiceResult<FriendRequest>> {
    return now(UNAVAILABLE);
  }
  listPendingRequests(): Promise<ServiceResult<FriendRequest[]>> {
    return now(sOk([]));
  }
  resolveRequest(_requestId: string, _decision: "approve" | "decline"): Promise<ServiceResult<void>> {
    return now(UNAVAILABLE);
  }
  removeFriend(_friendId: string): Promise<ServiceResult<void>> {
    return now(UNAVAILABLE);
  }
  blockPlayer(_playerId: string): Promise<ServiceResult<void>> {
    return now(UNAVAILABLE);
  }
  listBlocked(): Promise<ServiceResult<BlockedPlayer[]>> {
    return now(sOk([]));
  }
  unblockPlayer(_playerId: string): Promise<ServiceResult<void>> {
    return now(UNAVAILABLE);
  }
  getFriendIsland(_friendId: string): Promise<ServiceResult<IslandCard>> {
    return now(UNAVAILABLE);
  }

  recordVisit(target: SnapshotRef): Promise<ServiceResult<Visit>> {
    if (target.source === "remote") return now(UNAVAILABLE);
    const bytes = this.bytesOf(target);
    if (!bytes) return now(sErr("not_found"));
    const visit: Visit = {
      id: `v-${String(++this.visitSeq).padStart(6, "0")}`,
      direction: "out",
      otherPlayerId: null,
      source: target.source === "sample" ? "builtin" : "file",
      islandRef: target.source === "sample" ? target.id : target.localId,
      snapshotHash: toHex(sha256(bytes)).slice(0, 16),
    };
    this.deps.onVisit?.(visit);
    return now(sOk(visit));
  }

  leaveSticker(_input: { target: SnapshotRef; sticker: number }): Promise<ServiceResult<Reaction>> {
    return now(UNAVAILABLE);
  }
  listReceivedStickers(_sinceCursor?: string): Promise<ServiceResult<Page<Reaction>>> {
    return now(sOk({ items: [], cursor: null }));
  }
  dismissSticker(_reactionId: string): Promise<ServiceResult<void>> {
    return now(UNAVAILABLE);
  }
  getVisibility(): Promise<ServiceResult<IslandVisibility>> {
    return now(sOk("private" as const));
  }
  setVisibility(_v: IslandVisibility): Promise<ServiceResult<void>> {
    return now(UNAVAILABLE);
  }
  publishPlan(_input: { file: Uint8Array; category?: PlanCategory }): Promise<ServiceResult<{ planId: string }>> {
    return now(UNAVAILABLE);
  }
  listPublishedPlans(): Promise<ServiceResult<PublishedPlan[]>> {
    return now(sOk([]));
  }
  listFriendPlans(): Promise<ServiceResult<PublishedPlan[]>> {
    return now(sOk([]));
  }
  unpublishPlan(_planId: string): Promise<ServiceResult<void>> {
    return now(UNAVAILABLE);
  }
  fetchPlanFile(_planId: string): Promise<ServiceResult<Uint8Array>> {
    return now(UNAVAILABLE);
  }
  listShowcase(_scope: ShowcaseScope): Promise<ServiceResult<ShowcaseSnapshot>> {
    return now(sOk({ week: 0, items: [] }));
  }
  submitShowcasePlan(_planId: string, _audience?: "friends" | "public"): Promise<ServiceResult<{ entryId: string; week: number; status: PublishedPlanStatus }>> {
    return now(UNAVAILABLE);
  }
  submitShowcasePhoto(_input: { file: Uint8Array }): Promise<ServiceResult<{ entryId: string }>> {
    return now(UNAVAILABLE);
  }
  reactShowcase(_entryId: string, _sticker: number): Promise<ServiceResult<void>> {
    return now(UNAVAILABLE);
  }
  removeShowcase(_entryId: string): Promise<ServiceResult<void>> {
    return now(UNAVAILABLE);
  }
  fetchShowcasePhoto(_entryId: string): Promise<ServiceResult<Uint8Array>> {
    return now(UNAVAILABLE);
  }
  listDiscover(_category?: PlanCategory): Promise<ServiceResult<PublishedPlan[]>> {
    return now(sOk([]));
  }
  onChange(listener: (e: SocialEvent) => void): Unsubscribe {
    return this.listeners.add(listener);
  }
}
