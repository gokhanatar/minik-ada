import { z } from "zod";

/**
 * Bulut senkron ve hesap bağlama TEL sözleşmesi (docs/40 §3.2–3.4, §3.10): istemci
 * (`packages/services-firebase`), sunucu (`apps/server`) ve sahte sunucu (`packages/testkit/fake-server`)
 * AYNI şemaları kullanır. Burada olmayan bir yük biçimi sözleşme dışıdır; iki taraftan biri değişirse
 * tür denetimi ve şema ayrıştırması kırılır (sessiz uyumsuzluk olmaz).
 */

/** Idempotency anahtarı (docs/40 §3.10): sunucudaki `idempotent` ile aynı kalıp. */
export const REQUEST_ID_RE = /^[A-Za-z0-9_-]{8,64}$/;
export const RequestId = z.string().regex(REQUEST_ID_RE);

const UUID_RE = /^[0-9a-f-]{36}$/;
export const WireId = z.string().regex(UUID_RE);

export const VersionVectorWire = z.record(z.string(), z.number().int().nonnegative());

/** `SaveMeta` (docs/40 §3.3 ve §4): istemci üretir (kap başlığı), sunucu `private/save` belgesine yansıtır. */
export const SaveMetaWire = z
  .object({
    playerId: z.string().min(1),
    deviceId: z.string().min(1),
    seq: z.number().int().nonnegative(),
    vv: VersionVectorWire,
    checksum: z.string().min(1),
    size: z.number().int().nonnegative(),
    saveVersion: z.number().int().nonnegative(),
    contentVersion: z.string().min(1),
    as: z.number().int().nonnegative(),
    playTimeSec: z.number().int().nonnegative(),
    objectCount: z.number().int().nonnegative(),
    lastChangeAt: z.number().nonnegative(),
  })
  .strict();
export type SaveMetaWire = z.infer<typeof SaveMetaWire>;

export const SyncPlatform = z.enum(["ios", "android", "web"]);

/** docs/40 §3.4 adım 1: `syncBegin({requestId, meta})`; `appContentVersion` §5 "daha yeni içerik sürümü" denetimi için. */
export const SyncBeginRequest = z
  .object({
    requestId: RequestId,
    meta: SaveMetaWire,
    appContentVersion: z.string().min(1),
    platform: SyncPlatform.optional(),
  })
  .strict();
export type SyncBeginRequest = z.infer<typeof SyncBeginRequest>;

/** Karar adları `cmp` sonuçlarıdır (docs/40 §3.4 karar tablosu) + `first` (sunucuda kayıt yok) + `deferred` (§5). */
export const SyncDecision = z.enum(["first", "equal", "ahead", "behind", "concurrent", "deferred"]);
export type SyncDecision = z.infer<typeof SyncDecision>;

/** Yükleme bileti (docs/40 §3.4 adım 2): yol, beklenen checksum, azami boyut. */
export const UploadTicket = z.object({ uploadPath: z.string().min(1), checksum: z.string().min(1), maxBytes: z.number().int().positive() }).strict();
export type UploadTicket = z.infer<typeof UploadTicket>;

export const SyncBeginResponse = z
  .object({
    decision: SyncDecision,
    /** `first`, `ahead`, `concurrent`: yerel dal yüklenir (`concurrent`'ta sunucu `conflict/` altına alır, §3.4 adım 5'). */
    ticket: UploadTicket.nullable(),
    /** `behind`, `concurrent`: sunucudaki güncel kaydın yolu. */
    downloadPath: z.string().min(1).nullable(),
    /** Sunucudaki güncel kaydın üst verisi (çatışma kartı, §3.5); kayıt yoksa null. */
    server: SaveMetaWire.nullable(),
  })
  .strict();
export type SyncBeginResponse = z.infer<typeof SyncBeginResponse>;

/** Çatışma seçimi: sunucu dilinde `server` = uzak dal kalır, `local` = yüklenmiş yerel dal baş olur. İstemci arayüzündeki "remote" `server`'a eşlenir. */
export const SyncResolveChoice = z.enum(["server", "local"]);
export type SyncResolveChoice = z.infer<typeof SyncResolveChoice>;

/** `seq`: çatışmada yüklenmiş yerel dalın `seq`'i (`conflict/{deviceId}-{seq}.minik`). `playerId` oturumdan gelir. */
export const SyncResolveRequest = z.object({ requestId: RequestId, deviceId: WireId, seq: z.number().int().nonnegative(), choice: SyncResolveChoice }).strict();
export type SyncResolveRequest = z.infer<typeof SyncResolveRequest>;
export const SyncResolveResponse = z.object({ seq: z.number().int().nonnegative() }).strict();
export type SyncResolveResponse = z.infer<typeof SyncResolveResponse>;

/** Yedek kimliği opak dizgedir: `history/{seq}` veya `conflict/{deviceId}-{seq}`. */
export const CloudBackupWire = z.object({ id: z.string().min(1), meta: SaveMetaWire }).strict();
export type CloudBackupWire = z.infer<typeof CloudBackupWire>;
export const BackupListResponse = z.object({ items: z.array(CloudBackupWire) }).strict();
export type BackupListResponse = z.infer<typeof BackupListResponse>;

/** Yedek geri yükleme: sunucu dosyayı DEĞİŞTİRMEZ; istemci indirir, aynı doğrulayıcıdan geçirir ve yeni baş olarak iter (vv tekdüze kalır). */
export const BackupRestoreRequest = z.object({ id: z.string().min(1) }).strict();
export type BackupRestoreRequest = z.infer<typeof BackupRestoreRequest>;
export const BackupRestoreResponse = z.object({ path: z.string().min(1) }).strict();
export type BackupRestoreResponse = z.infer<typeof BackupRestoreResponse>;

/** Profil kartı alanları: yalnızca `players/{playerId}` ilk oluşturulurken gerekir (docs/29 §3.7; docs/40 §3.2 adım 3). */
export const AccountLinkProfile = z
  .object({
    ageBand: z.string().min(1),
    nick: z.object({ adjId: z.string(), nounId: z.string() }).strict(),
    emblem: z.tuple([z.number(), z.number(), z.number()]),
    /** Kaba ülke (ISO alfa-2): yalnızca ebeveyn izni eşiği için (`age-policy`); yoksa en muhafazakâr eşik (18). */
    country: z.string().regex(/^[A-Z]{2}$/).optional(),
    /** Serbest metin takma ad: YALNIZCA yetişkin bandı (ADR 0010); sunucu ad süzgecinden geçirir. 13 altı ve 13-17'de reddedilir. */
    nickText: z.string().min(1).max(24).optional(),
  })
  .strict();
export type AccountLinkProfile = z.infer<typeof AccountLinkProfile>;

/** docs/40 §3.2 adım 3: `accountLink({playerId, deviceId, saveMeta})`. */
export const AccountLinkRequest = z
  .object({
    requestId: RequestId,
    playerId: z.string().min(1),
    deviceId: WireId,
    saveMeta: SaveMetaWire.optional(),
    profile: AccountLinkProfile.optional(),
  })
  .strict();
export type AccountLinkRequest = z.infer<typeof AccountLinkRequest>;

/** `LinkOutcome` (docs/40 §3.2). */
export const AccountLinkResponse = z.object({ playerId: z.string().min(1), rekeyed: z.boolean(), hadCloudSave: z.boolean() }).strict();
export type AccountLinkResponse = z.infer<typeof AccountLinkResponse>;
