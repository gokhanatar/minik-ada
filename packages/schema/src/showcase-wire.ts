import { z } from "zod";
import { PLAN_ID_RE, PlanAudienceWire, PlanCategoryWire, PlanItemWire, PlanRejectKindWire, PlanStatusWire } from "./plan-wire";
import { ProfileCardWire } from "./social-wire";
import { RequestId } from "./sync-wire";

/**
 * Haftalık tema vitrini, Keşfet ve küratörlük TEL sözleşmesi (B5; ADR 0010, docs/28 §3.7, docs/29 §3.11, docs/32 §3.7, docs/33).
 * İstemci (`services-firebase`), sunucu (`apps/server`) ve sahte sunucu AYNI şemaları kullanır.
 *
 * KARAR (ADR 0010): sıralama, puan, oy sayısı, "en çok" YOKTUR; tepki yalnızca hazır çıkartma (`stickerLeave` deseni) ve hiçbir yerde
 * sayı olarak gösterilmez. Bu dosyadaki hiçbir şema `rank`, `score`, `votes`, `likes`, `count` benzeri alan taşımaz (`.strict()` + test).
 * Vitrin = o haftanın temasına gönderilen plan ya da (oyun içi) fotoğraf; yalnızca moderasyonu geçen öğe başkasına görünür.
 */

const Id = z.string().min(1).max(128);

// ---- Hafta ve tema ------------------------------------------------------------------------------------------------

const DAY_MS = 86_400_000;
/** 1970-01-05 (pazartesi) gün numarası: core `EPOCH_MONDAY` ile aynı (docs/28 §8). */
const EPOCH_MONDAY_DAY = 4;
/** Gömülü haftalık tema sayısı (evt.weekly.themes_01, docs/28 §3.7). */
export const WEEKLY_THEME_COUNT = 52;

/** Pazartesi başlangıçlı sürekli hafta indeksi (UTC günü; sunucu saati). Core `weekOfMs` ile aynı. */
export const weekOfMs = (ms: number): number => Math.floor((Math.floor(ms / DAY_MS) - EPOCH_MONDAY_DAY) / 7);
/** Hafta -> tema yuvası (`mod 52`); core `themeSlot` ile aynı. */
export const themeSlotOfWeek = (week: number, len: number = WEEKLY_THEME_COUNT): number => (len <= 0 ? 0 : ((week % len) + len) % len);
/** Haftanın bitişi (ms; hafta sınırı): arşive geçiş anı. */
export const weekEndMs = (week: number): number => (week * 7 + 7 + EPOCH_MONDAY_DAY) * DAY_MS;

// ---- Fotoğraf yüklemesi (Storage) -----------------------------------------------------------------------------------

export const SHOWCASE_PHOTO_CONTENT_TYPE = "image/jpeg";
/** Vitrin fotoğrafı tavanı: istemci ~640 px JPEG üretir; 192 KB üstü reddedilir. */
export const SHOWCASE_PHOTO_MAX_BYTES = 192 * 1024;
export const SHOWCASE_ENTRY_ID_RE = PLAN_ID_RE;
/** Yükleme yolu; kurallar (storage.rules), sunucu ve istemci AYNI yolu kullanır. */
export const showcaseIncomingPath = (playerId: string, entryId: string): string => `showcase-incoming/${playerId}/${entryId}.jpg`;
/** Yayınlanmış (onaylı) vitrin fotoğrafının yolu; yalnızca sunucu yazar. */
export const showcasePhotoPath = (entryId: string): string => `showcase/${entryId}/photo.jpg`;

// ---- Öğe ------------------------------------------------------------------------------------------------------------

export const ShowcaseKindWire = z.enum(["plan", "photo"]);
export type ShowcaseKindWire = z.infer<typeof ShowcaseKindWire>;

/** Hazır çıkartma sayısı (docs/29 §3.10): `STICKER_COUNT` ile aynı kalıp; sunucu sabitiyle eşleşme testi var. */
export const SHOWCASE_STICKER_MAX = 8;

export const ShowcaseItemWire = z
  .object({
    entryId: Id,
    ownerId: Id,
    /** Sürekli hafta indeksi; tema istemcide `weeklyThemeOfWeek` ile çözülür (sunucu tema anahtarı bilmez). */
    week: z.number().int(),
    kind: ShowcaseKindWire,
    /** `plan` türünde: başvuru yapılan plan (rafa al buna bağlıdır). */
    planId: z.string().regex(PLAN_ID_RE).optional(),
    status: PlanStatusWire,
    audience: PlanAudienceWire,
    /** `plan` türünde parça sayısı. */
    parts: z.number().int().nonnegative().optional(),
    publishedAt: z.number().nonnegative(),
    /** Yalnızca `rejected` ve yalnızca sahibine (kategori; serbest açıklama yok). */
    reason: PlanRejectKindWire.optional(),
    /** Başkasının öğesi: sahibin kartı (amblem + kapalı küme takma ad; yetişkin izleyiciye serbest takma ad). Küratörlü/yabancı: null. */
    owner: ProfileCardWire.nullable().optional(),
    /** Bu öğe benimki. */
    mine: z.boolean().optional(),
    /** Benim bıraktığım çıkartma (0..7); yoksa yok. */
    myReaction: z.number().int().min(0).max(SHOWCASE_STICKER_MAX - 1).optional(),
    /** YALNIZCA sahibine: alınan çıkartma TÜRLERİ (tekil, sıralı kimlikler). Sayı, oran ya da kim bıraktı YOKTUR. */
    received: z.array(z.number().int().min(0).max(SHOWCASE_STICKER_MAX - 1)).max(SHOWCASE_STICKER_MAX).optional(),
  })
  .strict();
export type ShowcaseItemWire = z.infer<typeof ShowcaseItemWire>;

// ---- Çağrılar ---------------------------------------------------------------------------------------------------------

/**
 * `showcaseSubmit({requestId, planId, audience?})`: kendi YAYINDA (`approved`) planını bu haftanın vitrinine gönderir. Fotoğraf gönderimi
 * Storage yüklemesidir (`showcaseIncomingPath`, `planPublish` deseni); karar sunucudadır. `audience` varsayılan `friends`; `public`
 * yalnız doğrulanmış yetişkin ve her zaman insan incelemesi. Hafta başına en çok `SHOWCASE_PER_WEEK` öğe.
 */
export const SHOWCASE_PER_WEEK = 3;
export const ShowcaseSubmitRequest = z.object({ requestId: RequestId, planId: z.string().regex(PLAN_ID_RE), audience: PlanAudienceWire.optional() }).strict();
export type ShowcaseSubmitRequest = z.infer<typeof ShowcaseSubmitRequest>;
export const ShowcaseSubmitResponse = z.object({ entryId: Id, week: z.number().int(), status: PlanStatusWire }).strict();
export type ShowcaseSubmitResponse = z.infer<typeof ShowcaseSubmitResponse>;

/**
 * `showcaseList({scope})`: `week` = bu haftanın görünür vitrini (kendi öğelerin her durumda + onaylı başkaları), `archive` = geçmiş haftaların
 * ONAYLI öğeleri (okunur, tepki yok), `mine` = yalnız kendi öğelerin (her hafta, her durum).
 */
export const ShowcaseListRequest = z.object({ scope: z.enum(["week", "archive", "mine"]) }).strict();
export type ShowcaseListRequest = z.infer<typeof ShowcaseListRequest>;
export const ShowcaseListResponse = z.object({ week: z.number().int(), items: z.array(ShowcaseItemWire) }).strict();
export type ShowcaseListResponse = z.infer<typeof ShowcaseListResponse>;

/** `showcaseReact({requestId, entryId, sticker})`: hazır çıkartma (docs/29 §3.10). Bu haftanın görünür, başkasının öğesine; öğe başına tek (değişir). */
export const ShowcaseReactRequest = z.object({ requestId: RequestId, entryId: Id, sticker: z.number().int().min(0).max(SHOWCASE_STICKER_MAX - 1) }).strict();
export type ShowcaseReactRequest = z.infer<typeof ShowcaseReactRequest>;

/** `showcaseRemove({entryId})`: sahibi öğeyi anında geri çeker (belge, dosya, açık inceleme kaydı silinir). */
export const ShowcaseRemoveRequest = z.object({ entryId: Id }).strict();
export type ShowcaseRemoveRequest = z.infer<typeof ShowcaseRemoveRequest>;

/**
 * `discoverList({category?})`: Keşfet. Arama ve serbest metin YOK; yalnız kategori ile göz atma. Sunucu kitleyi belirler (istemciye
 * güvenilmez): 13 altı (ve 13-17) yalnız küratörlü + çocuklara uygun işaretli öğeleri ve ONAYLI arkadaş planlarını görür; yetişkin
 * küratörlü + `public` onaylı + arkadaş planlarını görür. Öğeler `PlanItemWire`'dır (puan/sıralama/oy alanı yok).
 */
export const DiscoverListRequest = z.object({ category: PlanCategoryWire.optional() }).strict();
export type DiscoverListRequest = z.infer<typeof DiscoverListRequest>;
/** En çok bu kadar öğe döner (sayfalama yok; sıra anlamsızdır). */
export const DISCOVER_MAX_ITEMS = 60;
export const DiscoverListResponse = z.object({ items: z.array(PlanItemWire).max(DISCOVER_MAX_ITEMS) }).strict();
export type DiscoverListResponse = z.infer<typeof DiscoverListResponse>;

/**
 * `moderationCurate`: yalnızca moderatör. Onaylı bir planı (ya da vitrin öğesini) küratörlü seçkiye alır/çıkarır; `kidSafe` = "çocuklara uygun"
 * (13 altı Keşfet'te yalnız bunlar). `category` isteğe bağlı (kapalı küme).
 */
export const ModerationCurateRequest = z
  .object({ targetType: z.enum(["plan", "showcase"]), targetId: Id, curated: z.boolean(), kidSafe: z.boolean().optional(), category: PlanCategoryWire.optional() })
  .strict();
export type ModerationCurateRequest = z.infer<typeof ModerationCurateRequest>;
export const ModerationCurateResponse = z.object({ curated: z.boolean(), kidSafe: z.boolean() }).strict();
export type ModerationCurateResponse = z.infer<typeof ModerationCurateResponse>;

/** Sıralama/puan/oy alanı yasağı (test için tek liste): hiçbir tel şekli bu anahtarlardan birini taşıyamaz. */
export const FORBIDDEN_RANK_KEYS = ["rank", "score", "votes", "vote", "likes", "like", "points", "count", "popularity", "trending", "top", "winner", "place"] as const;

// ---- Fotoğraf doğrulaması (sunucu ve sahte sunucu AYNI işlevi kullanır) ---------------------------------------------------

export const SHOWCASE_PHOTO_MIN_SIDE = 64;
export const SHOWCASE_PHOTO_MAX_SIDE = 1024;

export type PhotoCheck = { ok: true; width: number; height: number } | { ok: false; code: "not_a_photo" | "too_large" | "photo_metadata" | "photo_dimensions" };

/**
 * Vitrin fotoğrafı (JPEG) denetimi: sihirli bayt (SOI), kapanış (EOI), boyut tavanı, kenar sınırı ve ÜST VERİ yasağı. EXIF (APP1: konum, cihaz,
 * zaman), IPTC (APP13) ve yorum (COM) bölümleri olan dosya reddedilir: istemci tuvalden üretir (üst veri yoktur), sunucu yine de doğrular.
 * Piksel içeriği burada yorumlanmaz; içerik denetimi insandır (her vitrin fotoğrafı `pending` -> moderatör).
 */
export function inspectShowcasePhoto(bytes: Uint8Array): PhotoCheck {
  if (bytes.length > SHOWCASE_PHOTO_MAX_BYTES) return { ok: false, code: "too_large" };
  if (bytes.length < 16 || bytes[0] !== 0xff || bytes[1] !== 0xd8 || bytes[2] !== 0xff) return { ok: false, code: "not_a_photo" };
  if (bytes[bytes.length - 2] !== 0xff || bytes[bytes.length - 1] !== 0xd9) return { ok: false, code: "not_a_photo" };
  let i = 2;
  let size: { w: number; h: number } | null = null;
  while (i + 3 < bytes.length) {
    if (bytes[i] !== 0xff) return { ok: false, code: "not_a_photo" };
    const marker = bytes[i + 1]!;
    if (marker === 0xff) {
      i++;
      continue;
    }
    if (marker === 0xd9) break;
    if (marker === 0x01 || (marker >= 0xd0 && marker <= 0xd7)) {
      i += 2;
      continue;
    }
    const len = (bytes[i + 2]! << 8) | bytes[i + 3]!;
    if (len < 2 || i + 2 + len > bytes.length) return { ok: false, code: "not_a_photo" };
    if (marker === 0xe1 || marker === 0xed || marker === 0xfe) return { ok: false, code: "photo_metadata" };
    const sof = marker >= 0xc0 && marker <= 0xcf && marker !== 0xc4 && marker !== 0xc8 && marker !== 0xcc;
    if (sof && len >= 8) size = { h: (bytes[i + 5]! << 8) | bytes[i + 6]!, w: (bytes[i + 7]! << 8) | bytes[i + 8]! };
    if (marker === 0xda) break;
    i += 2 + len;
  }
  if (!size) return { ok: false, code: "not_a_photo" };
  const side = (n: number): boolean => n >= SHOWCASE_PHOTO_MIN_SIDE && n <= SHOWCASE_PHOTO_MAX_SIDE;
  if (!side(size.w) || !side(size.h)) return { ok: false, code: "photo_dimensions" };
  return { ok: true, width: size.w, height: size.h };
}
