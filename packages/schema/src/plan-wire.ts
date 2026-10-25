import { z } from "zod";
import { ProfileCardWire } from "./social-wire";

/**
 * Plan yayını TEL sözleşmesi (docs/30 §3.9, docs/32 §3.1, docs/33 §3.4/§3.6, B4). İstemci (`services-firebase`), sunucu
 * (`apps/server`) ve sahte sunucu AYNI şemaları kullanır.
 *
 * Yükleme bir çağrılabilir işlev DEĞİL, Storage yazımıdır: istemci plan dosyasını (`MNKP` zarfı, docs/30 §3.4) yalnızca
 * `plans-incoming/{playerId}/{planId}.minikplan` yoluna, `PLAN_UPLOAD_CONTENT_TYPE` türüyle ve `audience` üst verisiyle yazar;
 * kural (onay + boyut + tür) ve sunucu tetikleyicisi (`planPublish`: zarf, CRC, şema, bütçe, ad süzgeci, hız sınırı) geri
 * kalanı yapar. Küçük resim ve pişmiş mesh sunucuya GİTMEZ (SHR-C05). Durum `planList` ile okunur; geri çekme `planUnpublish`.
 */

const Id = z.string().min(1).max(128);

/** Plan kimliği: istemcinin ürettiği, tahmin edilmesi zor yol parçası (docs/30 §3.9). Sunucu sahipliği ayrıca denetler. */
export const PLAN_ID_RE = /^[A-Za-z0-9_-]{8,40}$/;
export const PLAN_UPLOAD_CONTENT_TYPE = "application/x-minik-plan";
/** Plan dosyası tavanı (docs/30 §3.4): 64 KB. */
export const PLAN_UPLOAD_MAX_BYTES = 64 * 1024;
/** Yükleme yolu; kurallar (storage.rules), sunucu ve istemci AYNI yolu kullanır. */
export const planIncomingPath = (playerId: string, planId: string): string => `plans-incoming/${playerId}/${planId}.minikplan`;
/** Yayınlanmış (onaylı) plan dosyasının yolu; yalnızca sunucu yazar. */
export const planPublishedPath = (planId: string): string => `plans/${planId}/plan.minikplan`;

/** Kitle: 1.5'te yalnızca `friends` istenir; `public` yalnızca doğrulanmış yetişkin (1.6) ve her zaman insan incelemesi. */
export const PlanAudienceWire = z.enum(["friends", "public"]);
export type PlanAudienceWire = z.infer<typeof PlanAudienceWire>;

/**
 * Keşfet kategorileri (B5, docs/32 §3.7): KAPALI küme, resimli göz atma; serbest metin/etiket/arama YOK. Plan yükleme üst verisinde
 * (`category`) istenir, sunucu doğrular (bilinmeyen -> `decor`); moderatör kürasyonda değiştirebilir. Simge: katalog kategorileri.
 */
export const PLAN_CATEGORIES = ["home", "nature", "lights", "decor", "paths"] as const;
export const PlanCategoryWire = z.enum(PLAN_CATEGORIES);
export type PlanCategoryWire = z.infer<typeof PlanCategoryWire>;
export const DEFAULT_PLAN_CATEGORY: PlanCategoryWire = "decor";
/** Bilinmeyen/eksik kategori -> varsayılan. */
export const planCategoryOf = (v: unknown): PlanCategoryWire => (typeof v === "string" && (PLAN_CATEGORIES as readonly string[]).includes(v) ? (v as PlanCategoryWire) : DEFAULT_PLAN_CATEGORY);

/** Sunucu içerik durumu (docs/33 §3.4): `pending` bekliyor, `approved` yayında, `rejected` reddedildi, `hidden` şikâyetle gizli. */
export const PlanStatusWire = z.enum(["pending", "approved", "rejected", "hidden"]);
export type PlanStatusWire = z.infer<typeof PlanStatusWire>;

/**
 * Ret nedeni KATEGORİSİ (resim; serbest açıklama yok, docs/33 §3.4 madde 4): `name` ad süzgeci/yaş kuralı, `plan` biçim/şema/bütçe,
 * `limit` hız sınırı/hesap yaşı, `consent` onay yok, `review` insan incelemesi reddetti.
 */
export const PlanRejectKindWire = z.enum(["name", "plan", "limit", "consent", "review"]);
export type PlanRejectKindWire = z.infer<typeof PlanRejectKindWire>;

/** Sunucu ret kodu (`planPublish` `fail()` kodu) -> kategori. Bilinmeyen kod `plan`. */
export function planRejectKind(code: string | undefined): PlanRejectKindWire {
  switch (code) {
    case undefined:
    case "":
      return "review";
    case "name_blocked":
    case "name_not_allowed":
      return "name";
    case "rate_limited":
    case "account_too_new":
    case "plan_id_taken":
      return "limit";
    case "consent_required":
    case "no_player":
    case "public_not_allowed":
      return "consent";
    default:
      return "plan";
  }
}

/** `planList({scope})`: `mine` kendi planların (her durum), `friends` aktif arkadaşların YALNIZCA onaylı planları. */
export const PlanListRequest = z.object({ scope: z.enum(["mine", "friends"]) }).strict();
export type PlanListRequest = z.infer<typeof PlanListRequest>;

export const PlanItemWire = z
  .object({
    planId: z.string().regex(PLAN_ID_RE),
    ownerId: Id,
    status: PlanStatusWire,
    audience: PlanAudienceWire,
    /** Plan adı (serbest metin): yalnızca sahibine ve yetişkin izleyiciye; 13 altı izleyiciye hiç gönderilmez (ADR 0010). */
    name: z.string().min(1).max(96).optional(),
    parts: z.number().int().nonnegative(),
    publishedAt: z.number().nonnegative(),
    /** Yalnızca `rejected` ve yalnızca sahibine. */
    reason: PlanRejectKindWire.optional(),
    /** Göz atma kategorisi (kapalı küme). */
    category: PlanCategoryWire.optional(),
    /** Moderatör küratörlü seçkisinde mi (Keşfet). Puan/sıralama/oy alanı YOKTUR (ADR 0010). */
    curated: z.boolean().optional(),
    /** Yalnızca `friends` kapsamında: sahibin kartı (amblem + kapalı küme takma ad). */
    owner: ProfileCardWire.nullable().optional(),
  })
  .strict();
export type PlanItemWire = z.infer<typeof PlanItemWire>;
export const PlanListResponse = z.object({ items: z.array(PlanItemWire) }).strict();
export type PlanListResponse = z.infer<typeof PlanListResponse>;

/** `planUnpublish({planId})`: sahibi yayından anında çeker; sunucudaki kopya silinir (arkadaşların raflarındaki kopyalar kalır). */
export const PlanUnpublishRequest = z.object({ planId: z.string().regex(PLAN_ID_RE) }).strict();
export type PlanUnpublishRequest = z.infer<typeof PlanUnpublishRequest>;
