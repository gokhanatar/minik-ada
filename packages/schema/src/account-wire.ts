import { z } from "zod";

/**
 * Account, consent and moderation-notice WIRE contract (docs/40 §3.2, docs/33 §4 `ConsentRecord`, docs/29 §3.6):
 * the client, server and fake server use the SAME schemas. For `accountLink` see `sync-wire`.
 * Field names are from docs/33 §4 (`friendsVisit`, `receiveStickers`, `publishPlans`); the client maps them on its own side
 * to the short names in the service interface (`friends`, `stickers`, `publish`) (`services-firebase/consent`).
 */

export const AgeBandWire = z.enum(["under_13", "13_15", "16_17", "adult"]);
export type AgeBandWire = z.infer<typeof AgeBandWire>;

/** Active profile ID (UUID v4 `playerId`); the server uses it in the document path. */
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

/** `profileActivate({playerId})`: the server writes the `pid` and `ab` custom claims; the client refreshes its token. */
export const ProfileActivateRequest = z.object({ playerId: PlayerIdWire }).strict();
export type ProfileActivateRequest = z.infer<typeof ProfileActivateRequest>;
export const ProfileActivateResponse = z.object({ pid: z.string().min(1), ab: AgeBandWire }).strict();
export type ProfileActivateResponse = z.infer<typeof ProfileActivateResponse>;

/** Consent record (docs/33 §4); the server fills missing keys with `false`. */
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

/** `consentGet({playerId})`: the active profile's consent; `null` if there is no record. */
export const ConsentGetRequest = z.object({ playerId: PlayerIdWire }).strict();
export type ConsentGetRequest = z.infer<typeof ConsentGetRequest>;
export const ConsentGetResponse = ConsentRecordWire.nullable();
export type ConsentGetResponse = z.infer<typeof ConsentGetResponse>;

/**
 * `consentRequest({playerId, features, method?, parentContact?})`: consent request (docs/29 §3.6 steps 5-6).
 *  - For a profile that needs parental permission (under 13; 13-17 depending on the country threshold) it opens a verifiable parental consent (VPC) session:
 *    response `pending_verification` + `session`. `granted` arrives ONLY via the consent provider's webhook; the client cannot
 *    write its own consent.
 *  - For a profile that gives its own consent (adult) a single-screen consent: the response is `granted` directly.
 * `parentContact`: the parent's email; only forwarded to the provider, never written to any document (`parental-consent-vpc.md` §4).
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
/** VPC session: the provider session in which the parent completes verification (the link is provider-specific, otherwise null). */
export const ConsentSessionWire = z.object({ id: z.string().min(1).max(128), expiresAt: z.number().nonnegative(), url: z.string().max(2048).nullable() }).strict();
export type ConsentSessionWire = z.infer<typeof ConsentSessionWire>;
export const ConsentRequestResponse = z.object({ state: ConsentStateWire, session: ConsentSessionWire.optional() }).strict();
export type ConsentRequestResponse = z.infer<typeof ConsentRequestResponse>;

/**
 * `consentScopes({playerId, features})`: turns scopes of a granted consent on/off (parent area). Turning off is always free;
 * turning on BEYOND the verified scope needs a new verification for a profile that requires parental permission (`scope_not_verified`).
 * While `friendsVisit` is off, `receiveStickers` and `publishPlans` cannot be turned on (`bad_scopes`). The response is the current record.
 */
export const ConsentScopesRequest = z.object({ playerId: PlayerIdWire, features: ConsentFeaturesWire }).strict();
export type ConsentScopesRequest = z.infer<typeof ConsentScopesRequest>;
export const ConsentScopesResponse = ConsentRecordWire;
export type ConsentScopesResponse = z.infer<typeof ConsentScopesResponse>;

/**
 * VPC provider webhook body (`consentWebhook`, HMAC-signed). `outcome`: `approved` -> `granted`; `denied` -> `none`.
 * `sessionId` must match the pending session (if there is one).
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

/** `consentRevoke({playerId})`: visibility is turned off, the snapshot is closed to visitors; the game continues locally. */
export const ConsentRevokeRequest = z.object({ playerId: PlayerIdWire }).strict();
export type ConsentRevokeRequest = z.infer<typeof ConsentRevokeRequest>;
export const OkResponse = z.object({ ok: z.literal(true) }).strict();
export type OkResponse = z.infer<typeof OkResponse>;

// ---- moderation pre-check --------------------------------------------------------------------------------------------

/**
 * `moderationCheck({kind, text, locale?})` (docs/33 §3.4): SERVER filter for free-text names/nicknames.
 * Response `status` (docs/33 state machine): `approved` if the filter is clean, `rejected` + `category` on a hard rejection (rejection reason
 * pictogram; the text is not stored), `pending` if human review is needed. The client and server use the SAME schema.
 */
export const ModerationCheckRequest = z.object({ kind: z.literal("name"), text: z.string().min(1).max(200), locale: z.string().min(2).max(16).optional() }).strict();
export type ModerationCheckRequest = z.infer<typeof ModerationCheckRequest>;
export const ModerationCheckResponse = z.object({ status: z.enum(["approved", "rejected", "pending"]), category: z.string().max(32).nullable() }).strict();
export type ModerationCheckResponse = z.infer<typeof ModerationCheckResponse>;
