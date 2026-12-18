import { z } from "zod";

/**
 * Cloud sync and account linking WIRE contract (docs/40 §3.2–3.4, §3.10): the client
 * (`packages/services-firebase`), the server (`apps/server`) and the fake server (`packages/testkit/fake-server`)
 * use the SAME schemas. A payload format not here is outside the contract; if either side changes,
 * type checking and schema parsing break (no silent mismatch).
 */

/** Idempotency key (docs/40 §3.10): same pattern as `idempotent` on the server. */
export const REQUEST_ID_RE = /^[A-Za-z0-9_-]{8,64}$/;
export const RequestId = z.string().regex(REQUEST_ID_RE);

const UUID_RE = /^[0-9a-f-]{36}$/;
export const WireId = z.string().regex(UUID_RE);

export const VersionVectorWire = z.record(z.string(), z.number().int().nonnegative());

/** `SaveMeta` (docs/40 §3.3 and §4): produced by the client (container header), mirrored by the server into the `private/save` document. */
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

/** docs/40 §3.4 step 1: `syncBegin({requestId, meta})`; `appContentVersion` for the §5 "newer content version" check. */
export const SyncBeginRequest = z
  .object({
    requestId: RequestId,
    meta: SaveMetaWire,
    appContentVersion: z.string().min(1),
    platform: SyncPlatform.optional(),
  })
  .strict();
export type SyncBeginRequest = z.infer<typeof SyncBeginRequest>;

/** Decision names are `cmp` results (docs/40 §3.4 decision table) + `first` (no save on the server) + `deferred` (§5). */
export const SyncDecision = z.enum(["first", "equal", "ahead", "behind", "concurrent", "deferred"]);
export type SyncDecision = z.infer<typeof SyncDecision>;

/** Upload ticket (docs/40 §3.4 step 2): path, expected checksum, maximum size. */
export const UploadTicket = z.object({ uploadPath: z.string().min(1), checksum: z.string().min(1), maxBytes: z.number().int().positive() }).strict();
export type UploadTicket = z.infer<typeof UploadTicket>;

export const SyncBeginResponse = z
  .object({
    decision: SyncDecision,
    /** `first`, `ahead`, `concurrent`: the local branch is uploaded (on `concurrent` the server moves it under `conflict/`, §3.4 step 5'). */
    ticket: UploadTicket.nullable(),
    /** `behind`, `concurrent`: path of the current save on the server. */
    downloadPath: z.string().min(1).nullable(),
    /** Metadata of the current save on the server (conflict card, §3.5); null if there is no save. */
    server: SaveMetaWire.nullable(),
  })
  .strict();
export type SyncBeginResponse = z.infer<typeof SyncBeginResponse>;

/** Conflict choice: in server terms `server` = the remote branch stays, `local` = the uploaded local branch becomes head. "remote" in the client UI maps to `server`. */
export const SyncResolveChoice = z.enum(["server", "local"]);
export type SyncResolveChoice = z.infer<typeof SyncResolveChoice>;

/** `seq`: the `seq` of the local branch uploaded during the conflict (`conflict/{deviceId}-{seq}.minik`). `playerId` comes from the session. */
export const SyncResolveRequest = z.object({ requestId: RequestId, deviceId: WireId, seq: z.number().int().nonnegative(), choice: SyncResolveChoice }).strict();
export type SyncResolveRequest = z.infer<typeof SyncResolveRequest>;
export const SyncResolveResponse = z.object({ seq: z.number().int().nonnegative() }).strict();
export type SyncResolveResponse = z.infer<typeof SyncResolveResponse>;

/** Backup ID is an opaque string: `history/{seq}` or `conflict/{deviceId}-{seq}`. */
export const CloudBackupWire = z.object({ id: z.string().min(1), meta: SaveMetaWire }).strict();
export type CloudBackupWire = z.infer<typeof CloudBackupWire>;
export const BackupListResponse = z.object({ items: z.array(CloudBackupWire) }).strict();
export type BackupListResponse = z.infer<typeof BackupListResponse>;

/** Backup restore: the server does NOT change the file; the client downloads it, runs it through the same validator and pushes it as the new head (vv stays monotonic). */
export const BackupRestoreRequest = z.object({ id: z.string().min(1) }).strict();
export type BackupRestoreRequest = z.infer<typeof BackupRestoreRequest>;
export const BackupRestoreResponse = z.object({ path: z.string().min(1) }).strict();
export type BackupRestoreResponse = z.infer<typeof BackupRestoreResponse>;

/** Profile card fields: needed only when `players/{playerId}` is first created (docs/29 §3.7; docs/40 §3.2 step 3). */
export const AccountLinkProfile = z
  .object({
    ageBand: z.string().min(1),
    nick: z.object({ adjId: z.string(), nounId: z.string() }).strict(),
    emblem: z.tuple([z.number(), z.number(), z.number()]),
    /** Rough country (ISO alpha-2): only for the parental consent threshold (`age-policy`); if absent, the most conservative threshold (18). */
    country: z.string().regex(/^[A-Z]{2}$/).optional(),
    /** Free-text nickname: ONLY the adult band (ADR 0010); the server passes it through the name filter. Rejected for under 13 and 13-17. */
    nickText: z.string().min(1).max(24).optional(),
  })
  .strict();
export type AccountLinkProfile = z.infer<typeof AccountLinkProfile>;

/** docs/40 §3.2 step 3: `accountLink({playerId, deviceId, saveMeta})`. */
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
