import { z } from "zod";

/**
 * Hesap, onay ve moderasyon-bildirim TEL sözleşmesi (docs/40 §3.2, docs/33 §4 `ConsentRecord`, docs/29 §3.6):
 * istemci, sunucu ve sahte sunucu AYNI şemaları kullanır. `accountLink` için bkz. `sync-wire`.
 * Alan adları docs/33 §4'tedir (`friendsVisit`, `receiveStickers`, `publishPlans`); istemci servis arayüzündeki
 * kısa adlara (`friends`, `stickers`, `publish`) kendi tarafında eşler (`services-firebase/consent`).
 */

export const AgeBandWire = z.enum(["under_13", "13_15", "16_17", "adult"]);
export type AgeBandWire = z.infer<typeof AgeBandWire>;

/** Aktif profil kimliği (UUID v4 `playerId`); sunucu belge yolunda kullanır. */
const PlayerIdWire = z.string().min(1).max(64);

export const ConsentFeaturesWire = z
  .object({
    cloudSave: z.boolean(),
    friendsVisit: z.boolean(),
    receiveStickers: z.boolean(),
    publishPlans: z.boolean(),
  })
  .strict();
export type ConsentFeaturesWire = z.infer<typeof ConsentFeaturesWire>;

export const ConsentStateWire = z.enum(["none", "pending_verification", "granted", "reconsent_required", "revoked"]);
export type ConsentStateWire = z.infer<typeof ConsentStateWire>;

/** `profileActivate({playerId})`: sunucu `pid` ve `ab` özel taleplerini yazar; istemci belirteci yeniler. */
export const ProfileActivateRequest = z.object({ playerId: PlayerIdWire }).strict();
export type ProfileActivateRequest = z.infer<typeof ProfileActivateRequest>;
export const ProfileActivateResponse = z.object({ pid: z.string().min(1), ab: AgeBandWire }).strict();
export type ProfileActivateResponse = z.infer<typeof ProfileActivateResponse>;

/** Onay kaydı (docs/33 §4); sunucu eksik anahtarları `false` doldurur. */
export const ConsentRecordWire = z
  .object({
    state: ConsentStateWire,
    features: ConsentFeaturesWire,
    policyVersion: z.string(),
    method: z.string(),
    at: z.number().nonnegative(),
  })
  .strict();
export type ConsentRecordWire = z.infer<typeof ConsentRecordWire>;

/** `consentGet({playerId})`: aktif profilin onayı; kayıt yoksa `null`. */
export const ConsentGetRequest = z.object({ playerId: PlayerIdWire }).strict();
export type ConsentGetRequest = z.infer<typeof ConsentGetRequest>;
export const ConsentGetResponse = ConsentRecordWire.nullable();
export type ConsentGetResponse = z.infer<typeof ConsentGetResponse>;

/**
 * `consentRequest({playerId, features, method?, parentContact?})`: onay talebi (docs/29 §3.6 adım 5-6).
 *  - Ebeveyn izni gereken profilde (13 altı; ülke eşiğine göre 13-17) doğrulanabilir ebeveyn onayı (VPC) oturumu açar:
 *    yanıt `pending_verification` + `session`. `granted` YALNIZCA onay sağlayıcısı webhook'uyla gelir; istemci kendi
 *    onayını yazamaz.
 *  - Kişinin kendi onayını verdiği profilde (yetişkin) tek ekran onayı: yanıt doğrudan `granted`.
 * `parentContact`: ebeveyn e-postası; yalnızca sağlayıcıya iletilir, hiçbir belgeye yazılmaz (`ebeveyn-onayi-vpc.md` §4).
 */
export const ConsentRequestRequest = z
  .object({
    playerId: PlayerIdWire,
    features: ConsentFeaturesWire.partial(),
    method: z.string().min(1).max(32).optional(),
    parentContact: z.string().min(3).max(254).optional(),
  })
  .strict();
export type ConsentRequestRequest = z.infer<typeof ConsentRequestRequest>;
/** VPC oturumu: ebeveynin doğrulamayı tamamlayacağı sağlayıcı oturumu (bağlantı sağlayıcıya özgüdür, yoksa null). */
export const ConsentSessionWire = z.object({ id: z.string().min(1).max(128), expiresAt: z.number().nonnegative(), url: z.string().max(2048).nullable() }).strict();
export type ConsentSessionWire = z.infer<typeof ConsentSessionWire>;
export const ConsentRequestResponse = z.object({ state: ConsentStateWire, session: ConsentSessionWire.optional() }).strict();
export type ConsentRequestResponse = z.infer<typeof ConsentRequestResponse>;

/**
 * `consentScopes({playerId, features})`: verilmiş onayın kapsamlarını aç/kapa (ebeveyn alanı). Kapatmak her zaman serbest;
 * doğrulanmış kapsamın ÖTESİNDE açmak ebeveyn izni gereken profilde yeni doğrulama ister (`scope_not_verified`).
 * `friendsVisit` kapalıyken `receiveStickers` ve `publishPlans` açılamaz (`bad_scopes`). Yanıt güncel kayıt.
 */
export const ConsentScopesRequest = z.object({ playerId: PlayerIdWire, features: ConsentFeaturesWire }).strict();
export type ConsentScopesRequest = z.infer<typeof ConsentScopesRequest>;
export const ConsentScopesResponse = ConsentRecordWire;
export type ConsentScopesResponse = z.infer<typeof ConsentScopesResponse>;

/**
 * VPC sağlayıcısı webhook gövdesi (`consentWebhook`, HMAC imzalı). `outcome`: `approved` -> `granted`; `denied` -> `none`.
 * `sessionId` bekleyen oturumla eşleşmelidir (bekleyen oturum varsa).
 */
export const ConsentWebhookBody = z
  .object({
    uid: z.string().min(1),
    playerId: PlayerIdWire,
    sessionId: z.string().min(1).max(128).optional(),
    outcome: z.enum(["approved", "denied"]).default("approved"),
    features: ConsentFeaturesWire.partial().default({}),
    method: z.string().min(1).max(32).default("vpc"),
    policyVersion: z.string().min(1).max(32).default("1"),
  })
  .strict();
export type ConsentWebhookBody = z.infer<typeof ConsentWebhookBody>;

/** `consentRevoke({playerId})`: görünürlük kapanır, anlık görüntü ziyaretçilere kapanır; oyun yerelde sürer. */
export const ConsentRevokeRequest = z.object({ playerId: PlayerIdWire }).strict();
export type ConsentRevokeRequest = z.infer<typeof ConsentRevokeRequest>;
export const OkResponse = z.object({ ok: z.literal(true) }).strict();
export type OkResponse = z.infer<typeof OkResponse>;

// ---- moderasyon ön kontrolü --------------------------------------------------------------------------------------------

/**
 * `moderationCheck({kind, text, locale?})` (docs/33 §3.4): serbest metin ad/takma ad için SUNUCU süzgeci.
 * Yanıt `status` (docs/33 durum makinesi): süzgeç temizse `approved`, kesin retse `rejected` + `category` (ret nedeni
 * piktogramı; metin saklanmaz), insan incelemesi gerekiyorsa `pending`. İstemci ve sunucu AYNI şemayı kullanır.
 */
export const ModerationCheckRequest = z.object({ kind: z.literal("name"), text: z.string().min(1).max(200), locale: z.string().min(2).max(16).optional() }).strict();
export type ModerationCheckRequest = z.infer<typeof ModerationCheckRequest>;
export const ModerationCheckResponse = z.object({ status: z.enum(["approved", "rejected", "pending"]), category: z.string().max(32).nullable() }).strict();
export type ModerationCheckResponse = z.infer<typeof ModerationCheckResponse>;
