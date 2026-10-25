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
 * `consentRequest({playerId, features, method?})`: doğrulanabilir ebeveyn onayı (VPC) bekleme durumunu başlatır.
 * `granted` YALNIZCA onay sağlayıcısı webhook'uyla gelir; istemci kendi onayını yazamaz.
 */
export const ConsentRequestRequest = z
  .object({
    playerId: PlayerIdWire,
    features: ConsentFeaturesWire.partial(),
    method: z.string().min(1).max(32).optional(),
  })
  .strict();
export type ConsentRequestRequest = z.infer<typeof ConsentRequestRequest>;
export const ConsentRequestResponse = z.object({ state: ConsentStateWire }).strict();
export type ConsentRequestResponse = z.infer<typeof ConsentRequestResponse>;

/** `consentRevoke({playerId})`: görünürlük kapanır, anlık görüntü ziyaretçilere kapanır; oyun yerelde sürer. */
export const ConsentRevokeRequest = z.object({ playerId: PlayerIdWire }).strict();
export type ConsentRevokeRequest = z.infer<typeof ConsentRevokeRequest>;
export const OkResponse = z.object({ ok: z.literal(true) }).strict();
export type OkResponse = z.infer<typeof OkResponse>;
