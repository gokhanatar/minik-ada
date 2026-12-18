import { z } from "zod";
import { RequestId } from "./sync-wire";

/**
 * Social WIRE contract (docs/29 §3.8–3.10, docs/33 §3.5): friendship (QR / parent code), visit record,
 * sticker, report. The client (`services-firebase`), the server (`apps/server`) and the fake server use the SAME schemas.
 * Error codes (reason) are the server handlers' `fail()` codes; for classification see `wire-errors`.
 * `requestId` (docs/40 §3.10): so that a retry does not spend a new document/quota, it is required on calls that CREATE a document or
 * consume single-use state (`pairing*`, `parentCode*`, `visitRecord`, `stickerLeave`, `report`). It is absent on naturally
 * idempotent ones (`friendResolve`, `friendRemove`, `friendBlock`, `stickerDismiss`).
 */

const Id = z.string().min(1).max(128);
/** Pairing mark: 3 pictograms, each 0..11 (docs/29 §3.8 step 3). */
export const PairingMark = z.tuple([z.number().int().min(0).max(11), z.number().int().min(0).max(11), z.number().int().min(0).max(11)]);
export type PairingMark = z.infer<typeof PairingMark>;

/** Friend card (docs/29 §3.8): emblem + nickname IDs + snapshot version. No raw name/text. */
export const ProfileCardWire = z
  .object({
    nick: z.object({ adjId: z.string(), nounId: z.string() }).strict(),
    emblem: z.tuple([z.number(), z.number(), z.number()]),
    snapshotVer: z.number().int().nonnegative(),
    thumbPath: z.string().nullable(),
    /** The adult profile's free nickname (passed through the name filter); never sent to an under-13 viewer. */
    nickText: z.string().min(1).max(24).optional(),
  })
  .strict();
export type ProfileCardWire = z.infer<typeof ProfileCardWire>;

export const FriendRequestState = z.enum(["paired_unconfirmed", "pending_parent", "active", "declined", "expired"]);
export type FriendRequestState = z.infer<typeof FriendRequestState>;

// ---- Yol A: yan yana QR ----------------------------------------------------------------------

/** `pairingCreate()`: valid for 120 s, single use. The raw token is not stored on the server (its hash is). */
export const PairingCreateRequest = z.object({ requestId: RequestId }).strict();
export type PairingCreateRequest = z.infer<typeof PairingCreateRequest>;
export const PairingCreateResponse = z.object({ pairingId: Id, token: z.string().min(1), expiresAt: z.number().nonnegative() }).strict();
export type PairingCreateResponse = z.infer<typeof PairingCreateResponse>;

/**
 * QR content (docs/29 §4 "Pairing token"): NO player ID, name or emblem; only the ID of the short-lived pairing
 * document and the single-use token. The client produces it from the `pairingCreate` response and the scanning
 * side unpacks it into the `pairingRedeem` request.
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

/** `pairingRedeem({pairingId, token})`: the scanning device. Response: the host's card + pairing mark. */
export const PairingRedeemRequest = z.object({ requestId: RequestId, pairingId: Id, token: z.string().min(1) }).strict();
export type PairingRedeemRequest = z.infer<typeof PairingRedeemRequest>;
export const PairingRedeemResponse = z.object({ host: ProfileCardWire, mark: PairingMark }).strict();
export type PairingRedeemResponse = z.infer<typeof PairingRedeemResponse>;

/** `pairingConfirm({pairingId, mark})`: the host picks the mark shown on the other screen. If correct, a request is opened for both sides. */
export const PairingConfirmRequest = z.object({ requestId: RequestId, pairingId: Id, mark: PairingMark }).strict();
export type PairingConfirmRequest = z.infer<typeof PairingConfirmRequest>;
/** `fromPlayerId`: the profile that started the request (the scanner, not the scanned); the host client learns it from the response. */
export const PairingConfirmResponse = z.object({ requestId: Id, fromPlayerId: Id }).strict();
export type PairingConfirmResponse = z.infer<typeof PairingConfirmResponse>;

// ---- Yol B: ebeveyn kodu ---------------------------------------------------------------------

export const ParentCodeCreateRequest = z.object({ requestId: RequestId }).strict();
export type ParentCodeCreateRequest = z.infer<typeof ParentCodeCreateRequest>;
/** 8-character code (31-letter alphabet with confusable characters removed), 48 hours, single use. */
export const ParentCodeCreateResponse = z.object({ code: z.string().regex(/^[A-Z2-9]{8}$/), expiresAt: z.number().nonnegative() }).strict();
export type ParentCodeCreateResponse = z.infer<typeof ParentCodeCreateResponse>;

export const ParentCodeRedeemRequest = z.object({ requestId: RequestId, code: z.string().min(1).max(32) }).strict();
export type ParentCodeRedeemRequest = z.infer<typeof ParentCodeRedeemRequest>;
export const ParentCodeRedeemResponse = z.object({ requestId: Id, host: ProfileCardWire }).strict();
export type ParentCodeRedeemResponse = z.infer<typeof ParentCodeRedeemResponse>;

// ---- Request resolution, removal, blocking ----------------------------------------------------------

/** `friendResolve({requestId, approve})`: behind the parent gate; if both sides approve, `Friend` is `active` on both sides. */
export const FriendResolveRequest = z.object({ requestId: Id, approve: z.boolean() }).strict();
export type FriendResolveRequest = z.infer<typeof FriendResolveRequest>;
export const FriendResolveResponse = z.object({ state: FriendRequestState }).strict();
export type FriendResolveResponse = z.infer<typeof FriendResolveResponse>;

/** `friendRemove({friendId, block})`: one-sided and immediate; `block` permanently closes re-pairing. */
export const FriendRemoveRequest = z.object({ friendId: Id, block: z.boolean() }).strict();
export type FriendRemoveRequest = z.infer<typeof FriendRemoveRequest>;
/** `friendBlock({friendId})` = `friendRemove({friendId, block: true})`. */
export const FriendBlockRequest = z.object({ friendId: Id }).strict();
export type FriendBlockRequest = z.infer<typeof FriendBlockRequest>;
/** Bodyless success: empty object (a callable does not return `undefined`). */
export const EmptyResponse = z.object({}).strict();
export type EmptyResponse = z.infer<typeof EmptyResponse>;

// ---- Visit and sticker ---------------------------------------------------------------------

/** `visitRecord({hostId, snapshotVer})`: a record is kept only for an `active` friend's island; not shown to the host. */
export const VisitRecordRequest = z.object({ requestId: RequestId, hostId: Id, snapshotVer: z.number().int().nonnegative() }).strict();
export type VisitRecordRequest = z.infer<typeof VisitRecordRequest>;

/** Sticker count (docs/29 §3.10): the order is the order of the `social.sticker.*` set. */
export const STICKER_COUNT = 8;
/**
 * `stickerLeave({hostId, sticker, cell, targetUid?})`: a sticker is left at a PLACE (docs/29 §3.10 item 2):
 * `cell` ground cell, `targetUid` optional object. The index range is checked on the server with `bad_sticker`.
 */
export const StickerLeaveRequest = z
  .object({ requestId: RequestId, hostId: Id, sticker: z.number().int().nonnegative(), cell: z.number().int().min(0).max(65535), targetUid: z.number().int().nonnegative().optional() })
  .strict();
export type StickerLeaveRequest = z.infer<typeof StickerLeaveRequest>;
export const StickerLeaveResponse = z.object({ id: Id }).strict();
export type StickerLeaveResponse = z.infer<typeof StickerLeaveResponse>;

export const StickerDismissRequest = z.object({ reactionId: Id }).strict();
export type StickerDismissRequest = z.infer<typeof StickerDismissRequest>;

// ---- Report ---------------------------------------------------------------------------------

/** Four pictorial report options (docs/33 §3.5). */
export const ReportCategoryWire = z.enum(["offensive", "bothering", "impersonation", "other"]);
export type ReportCategoryWire = z.infer<typeof ReportCategoryWire>;
export const ReportTargetTypeWire = z.enum(["island", "plan", "profile", "showcase"]);
export type ReportTargetTypeWire = z.infer<typeof ReportTargetTypeWire>;

/** `report({targetType, targetId, category, note?})`: the note is stored only for an adult profile, at most 200 characters. */
export const ReportRequest = z
  .object({ requestId: RequestId, targetType: ReportTargetTypeWire, targetId: z.string().min(1).max(96), category: ReportCategoryWire, note: z.string().max(200).optional() })
  .strict();
export type ReportRequest = z.infer<typeof ReportRequest>;
export const ReportResponse = z.object({ id: Id }).strict();
export type ReportResponse = z.infer<typeof ReportResponse>;

// ---- Parent area: pending requests, friend list, blocked (docs/29 §3.8, B3) ------------------------------------

/** Bodyless request: empty object (a callable does not send `undefined`). */
export const EmptyRequest = z.object({}).strict();
export type EmptyRequest = z.infer<typeof EmptyRequest>;

/**
 * `friendRequestList({})`: the calling profile's pending friendship requests (not yet approved by its own side or waiting
 * for the other side). The other profile's card comes FROM THE SERVER (a pending request's card cannot be read via Security Rules). `needsParent`:
 * the calling side needs verifiable parental consent (under 13; 13-17 below the country threshold). An adult's free nickname
 * is not sent to an under-13 viewer.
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

/** `friendList({})`: active friends + their cards (`null` if no card: profile hidden/deleted). */
export const FriendItemWire = z.object({ friendId: Id, addedVia: z.enum(["qr", "code"]), at: z.number().nonnegative(), card: ProfileCardWire.nullable() }).strict();
export type FriendItemWire = z.infer<typeof FriendItemWire>;
export const FriendListResponse = z.object({ items: z.array(FriendItemWire) }).strict();
export type FriendListResponse = z.infer<typeof FriendListResponse>;

/** `blockList({})`: blocked profiles (visible/removable only in the parent area, docs/29 §3.8). */
export const BlockItemWire = z.object({ playerId: Id, at: z.number().nonnegative(), card: ProfileCardWire.nullable() }).strict();
export type BlockItemWire = z.infer<typeof BlockItemWire>;
export const BlockListResponse = z.object({ items: z.array(BlockItemWire) }).strict();
export type BlockListResponse = z.infer<typeof BlockListResponse>;

/** `blockRemove({playerId})`: removes the block (re-pairing becomes possible; the friendship does not come back). */
export const BlockRemoveRequest = z.object({ playerId: Id }).strict();
export type BlockRemoveRequest = z.infer<typeof BlockRemoveRequest>;
