import { z } from "zod";
import { RequestId } from "./sync-wire";

/**
 * Sosyal TEL sözleşmesi (docs/29 §3.8–3.10, docs/33 §3.5): arkadaşlık (QR / ebeveyn kodu), ziyaret kaydı,
 * çıkartma, şikâyet. İstemci (`services-firebase`), sunucu (`apps/server`) ve sahte sunucu AYNI şemaları kullanır.
 * Hata kodları (neden) sunucu işleyicilerinin `fail()` kodlarıdır; sınıflandırma için bkz. `wire-errors`.
 * `requestId` (docs/40 §3.10): yeniden denemenin yeni belge/kota harcamaması için, belge OLUŞTURAN ya da tek kullanımlık
 * durum tüketen çağrılarda zorunludur (`pairing*`, `parentCode*`, `visitRecord`, `stickerLeave`, `report`). Doğal olarak
 * idempotent olanlarda (`friendResolve`, `friendRemove`, `friendBlock`, `stickerDismiss`) yoktur.
 */

const Id = z.string().min(1).max(128);
/** Eşleşme işareti: 3 piktogram, her biri 0..11 (docs/29 §3.8 adım 3). */
export const PairingMark = z.tuple([z.number().int().min(0).max(11), z.number().int().min(0).max(11), z.number().int().min(0).max(11)]);
export type PairingMark = z.infer<typeof PairingMark>;

/** Arkadaş kartı (docs/29 §3.8): amblem + takma ad kimlikleri + anlık görüntü sürümü. Ham ad/metin yok. */
export const ProfileCardWire = z
  .object({
    nick: z.object({ adjId: z.string(), nounId: z.string() }).strict(),
    emblem: z.tuple([z.number(), z.number(), z.number()]),
    snapshotVer: z.number().int().nonnegative(),
    thumbPath: z.string().nullable(),
    /** Yetişkin profilin serbest takma adı (ad süzgecinden geçmiş); 13 altı izleyiciye hiç gönderilmez. */
    nickText: z.string().min(1).max(24).optional(),
  })
  .strict();
export type ProfileCardWire = z.infer<typeof ProfileCardWire>;

export const FriendRequestState = z.enum(["paired_unconfirmed", "pending_parent", "active", "declined", "expired"]);
export type FriendRequestState = z.infer<typeof FriendRequestState>;

// ---- Yol A: yan yana QR ----------------------------------------------------------------------

/** `pairingCreate()`: 120 sn geçerli, tek kullanımlık. Ham belirteç sunucuda saklanmaz (özeti saklanır). */
export const PairingCreateRequest = z.object({ requestId: RequestId }).strict();
export type PairingCreateRequest = z.infer<typeof PairingCreateRequest>;
export const PairingCreateResponse = z.object({ pairingId: Id, token: z.string().min(1), expiresAt: z.number().nonnegative() }).strict();
export type PairingCreateResponse = z.infer<typeof PairingCreateResponse>;

/**
 * QR içeriği (docs/29 §4 "Eşleşme belirteci"): oyuncu kimliği, ad veya amblem YOK; yalnızca kısa ömürlü eşleşme
 * belgesinin kimliği ve tek kullanımlık belirteç. İstemci bunu `pairingCreate` yanıtından üretir ve tarayan
 * taraf `pairingRedeem` isteğine açar.
 */
export const PairingPayload = z.object({ v: z.literal(1), t: z.literal("pair"), pid: Id, tok: z.string().min(1), exp: z.number().nonnegative() }).strict();
export type PairingPayload = z.infer<typeof PairingPayload>;

export function encodePairingPayload(r: PairingCreateResponse): string {
  return JSON.stringify({ v: 1, t: "pair", pid: r.pairingId, tok: r.token, exp: r.expiresAt } satisfies PairingPayload);
}
export function decodePairingPayload(s: string): PairingPayload | null {
  try {
    const r = PairingPayload.safeParse(JSON.parse(s));
    return r.success ? r.data : null;
  } catch {
    return null;
  }
}

/** `pairingRedeem({pairingId, token})`: tarayan cihaz. Yanıt: ev sahibinin kartı + eşleşme işareti. */
export const PairingRedeemRequest = z.object({ requestId: RequestId, pairingId: Id, token: z.string().min(1) }).strict();
export type PairingRedeemRequest = z.infer<typeof PairingRedeemRequest>;
export const PairingRedeemResponse = z.object({ host: ProfileCardWire, mark: PairingMark }).strict();
export type PairingRedeemResponse = z.infer<typeof PairingRedeemResponse>;

/** `pairingConfirm({pairingId, mark})`: ev sahibi, karşı ekrandaki işareti seçer. Doğruysa iki taraf için istek açılır. */
export const PairingConfirmRequest = z.object({ requestId: RequestId, pairingId: Id, mark: PairingMark }).strict();
export type PairingConfirmRequest = z.infer<typeof PairingConfirmRequest>;
/** `fromPlayerId`: isteği başlatan (taranan değil, tarayan) profil; ev sahibi istemci onu yanıttan öğrenir. */
export const PairingConfirmResponse = z.object({ requestId: Id, fromPlayerId: Id }).strict();
export type PairingConfirmResponse = z.infer<typeof PairingConfirmResponse>;

// ---- Yol B: ebeveyn kodu ---------------------------------------------------------------------

export const ParentCodeCreateRequest = z.object({ requestId: RequestId }).strict();
export type ParentCodeCreateRequest = z.infer<typeof ParentCodeCreateRequest>;
/** 8 karakterli kod (karışan karakterler çıkarılmış 31 harflik alfabe), 48 saat, tek kullanımlık. */
export const ParentCodeCreateResponse = z.object({ code: z.string().regex(/^[A-Z2-9]{8}$/), expiresAt: z.number().nonnegative() }).strict();
export type ParentCodeCreateResponse = z.infer<typeof ParentCodeCreateResponse>;

export const ParentCodeRedeemRequest = z.object({ requestId: RequestId, code: z.string().min(1).max(32) }).strict();
export type ParentCodeRedeemRequest = z.infer<typeof ParentCodeRedeemRequest>;
export const ParentCodeRedeemResponse = z.object({ requestId: Id, host: ProfileCardWire }).strict();
export type ParentCodeRedeemResponse = z.infer<typeof ParentCodeRedeemResponse>;

// ---- İstek çözümü, silme, engelleme ----------------------------------------------------------

/** `friendResolve({requestId, approve})`: ebeveyn kapısı arkasında; iki taraf da onaylarsa `Friend` iki tarafta `active`. */
export const FriendResolveRequest = z.object({ requestId: Id, approve: z.boolean() }).strict();
export type FriendResolveRequest = z.infer<typeof FriendResolveRequest>;
export const FriendResolveResponse = z.object({ state: FriendRequestState }).strict();
export type FriendResolveResponse = z.infer<typeof FriendResolveResponse>;

/** `friendRemove({friendId, block})`: tek taraflı ve anında; `block` yeniden eşleşmeyi kalıcı kapatır. */
export const FriendRemoveRequest = z.object({ friendId: Id, block: z.boolean() }).strict();
export type FriendRemoveRequest = z.infer<typeof FriendRemoveRequest>;
/** `friendBlock({friendId})` = `friendRemove({friendId, block: true})`. */
export const FriendBlockRequest = z.object({ friendId: Id }).strict();
export type FriendBlockRequest = z.infer<typeof FriendBlockRequest>;
/** Gövdesiz başarı: boş nesne (callable `undefined` döndürmez). */
export const EmptyResponse = z.object({}).strict();
export type EmptyResponse = z.infer<typeof EmptyResponse>;

// ---- Ziyaret ve çıkartma ---------------------------------------------------------------------

/** `visitRecord({hostId, snapshotVer})`: yalnızca `active` arkadaş adası için kayıt tutulur; ev sahibine gösterilmez. */
export const VisitRecordRequest = z.object({ requestId: RequestId, hostId: Id, snapshotVer: z.number().int().nonnegative() }).strict();
export type VisitRecordRequest = z.infer<typeof VisitRecordRequest>;

/** Çıkartma sayısı (docs/29 §3.10): sıra `social.sticker.*` kümesinin sırasıdır. */
export const STICKER_COUNT = 8;
/**
 * `stickerLeave({hostId, sticker, cell, targetUid?})`: çıkartma bir YERE bırakılır (docs/29 §3.10 madde 2):
 * `cell` zemin hücresi, `targetUid` isteğe bağlı nesne. Sıra aralığı sunucuda `bad_sticker` ile denetlenir.
 */
export const StickerLeaveRequest = z
  .object({ requestId: RequestId, hostId: Id, sticker: z.number().int().nonnegative(), cell: z.number().int().min(0).max(65535), targetUid: z.number().int().nonnegative().optional() })
  .strict();
export type StickerLeaveRequest = z.infer<typeof StickerLeaveRequest>;
export const StickerLeaveResponse = z.object({ id: Id }).strict();
export type StickerLeaveResponse = z.infer<typeof StickerLeaveResponse>;

export const StickerDismissRequest = z.object({ reactionId: Id }).strict();
export type StickerDismissRequest = z.infer<typeof StickerDismissRequest>;

// ---- Şikâyet ---------------------------------------------------------------------------------

/** Dört resimli şikâyet seçeneği (docs/33 §3.5). */
export const ReportCategoryWire = z.enum(["offensive", "bothering", "impersonation", "other"]);
export type ReportCategoryWire = z.infer<typeof ReportCategoryWire>;
export const ReportTargetTypeWire = z.enum(["island", "plan", "profile", "showcase"]);
export type ReportTargetTypeWire = z.infer<typeof ReportTargetTypeWire>;

/** `report({targetType, targetId, category, note?})`: not yalnızca yetişkin profilde saklanır, en çok 200 karakter. */
export const ReportRequest = z
  .object({ requestId: RequestId, targetType: ReportTargetTypeWire, targetId: z.string().min(1).max(96), category: ReportCategoryWire, note: z.string().max(200).optional() })
  .strict();
export type ReportRequest = z.infer<typeof ReportRequest>;
export const ReportResponse = z.object({ id: Id }).strict();
export type ReportResponse = z.infer<typeof ReportResponse>;

// ---- Ebeveyn alanı: bekleyen istekler, arkadaş listesi, engellenenler (docs/29 §3.8, B3) ------------------------------------

/** Gövdesiz istek: boş nesne (callable `undefined` göndermez). */
export const EmptyRequest = z.object({}).strict();
export type EmptyRequest = z.infer<typeof EmptyRequest>;

/**
 * `friendRequestList({})`: çağıran profilin bekleyen arkadaşlık istekleri (kendi tarafı henüz onaylamamış ya da karşı tarafı
 * bekleyen). Karşı profilin kartı SUNUCUDAN gelir (bekleyen isteğin kartı Güvenlik Kuralları ile okunamaz). `needsParent`:
 * çağıran taraf için doğrulanabilir ebeveyn izni gerekir (13 altı; ülke eşiğinin altındaki 13-17). Yetişkin serbest takma adı
 * 13 altı izleyiciye gönderilmez.
 */
export const FriendRequestItemWire = z
  .object({
    requestId: Id,
    via: z.enum(["qr", "code"]),
    side: z.enum(["from", "to"]),
    mineApproved: z.boolean(),
    theirApproved: z.boolean(),
    needsParent: z.boolean(),
    expiresAt: z.number().nonnegative(),
    other: ProfileCardWire,
  })
  .strict();
export type FriendRequestItemWire = z.infer<typeof FriendRequestItemWire>;
export const FriendRequestListResponse = z.object({ items: z.array(FriendRequestItemWire) }).strict();
export type FriendRequestListResponse = z.infer<typeof FriendRequestListResponse>;

/** `friendList({})`: aktif arkadaşlar + kartları (kart yoksa `null`: profil gizli/silinmiş). */
export const FriendItemWire = z.object({ friendId: Id, addedVia: z.enum(["qr", "code"]), at: z.number().nonnegative(), card: ProfileCardWire.nullable() }).strict();
export type FriendItemWire = z.infer<typeof FriendItemWire>;
export const FriendListResponse = z.object({ items: z.array(FriendItemWire) }).strict();
export type FriendListResponse = z.infer<typeof FriendListResponse>;

/** `blockList({})`: engellenen profiller (yalnızca ebeveyn alanında görünür/kaldırılır, docs/29 §3.8). */
export const BlockItemWire = z.object({ playerId: Id, at: z.number().nonnegative(), card: ProfileCardWire.nullable() }).strict();
export type BlockItemWire = z.infer<typeof BlockItemWire>;
export const BlockListResponse = z.object({ items: z.array(BlockItemWire) }).strict();
export type BlockListResponse = z.infer<typeof BlockListResponse>;

/** `blockRemove({playerId})`: engeli kaldırır (yeniden eşleşme mümkün olur; arkadaşlık geri gelmez). */
export const BlockRemoveRequest = z.object({ playerId: Id }).strict();
export type BlockRemoveRequest = z.infer<typeof BlockRemoveRequest>;
