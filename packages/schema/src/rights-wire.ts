import { z } from "zod";
import { ConsentRecordWire } from "./account-wire";
import { ProfileCardWire } from "./social-wire";
import { RequestId } from "./sync-wire";

/**
 * Data rights WIRE contract (docs/33 §3.12, docs/42, compliance C-04/C-05): review summary, export, account deletion and deletion
 * cancel. The client (`services-firebase`), the server (`apps/server`) and the fake server use the SAME schemas. The parent gate
 * is on the client; the server only checks ownership/App Check.
 */

/** `dataSummary({})`: summary of the profile on the server (only counts and own card; no one else's data). */
export const DataSummaryResponse = z
  .object({
    profile: z.object({ ageBand: z.enum(["under_13", "13_15", "16_17", "adult"]), createdAt: z.number().nonnegative(), visibility: z.enum(["private", "friends", "public"]), card: ProfileCardWire.nullable() }).strict(),
    consent: ConsentRecordWire.nullable(),
    counts: z
      .object({
        friends: z.number().int().nonnegative(),
        pendingRequests: z.number().int().nonnegative(),
        blocked: z.number().int().nonnegative(),
        visitsMade: z.number().int().nonnegative(),
        stickersReceived: z.number().int().nonnegative(),
        reportsFiled: z.number().int().nonnegative(),
        plansPublished: z.number().int().nonnegative(),
        backups: z.number().int().nonnegative(),
      })
      .strict(),
    hasCloudSave: z.boolean(),
  })
  .strict();
export type DataSummaryResponse = z.infer<typeof DataSummaryResponse>;

/** `exportData({requestId})`: the download package (zip) is written to Storage; the client downloads the path. At most 2 per day. */
export const ExportDataRequest = z.object({ requestId: RequestId }).strict();
export type ExportDataRequest = z.infer<typeof ExportDataRequest>;
export const ExportDataResponse = z.object({ path: z.string().min(1), bytes: z.number().int().nonnegative() }).strict();
export type ExportDataResponse = z.infer<typeof ExportDataResponse>;

/**
 * `accountDelete({requestId})`: deletes the account (all profiles). Permanent deletion after 30 days (undo window);
 * until then the profiles are invisible to others. If a deletion is already pending the SAME request is returned (the window is not extended).
 */
export const AccountDeleteRequest = z.object({ requestId: RequestId }).strict();
export type AccountDeleteRequest = z.infer<typeof AccountDeleteRequest>;
export const AccountDeleteResponse = z.object({ requestId: z.string().min(1), executeAfter: z.number().nonnegative() }).strict();
export type AccountDeleteResponse = z.infer<typeof AccountDeleteResponse>;

/** `deletionCancel({requestId})`: undoes the deletion within the window. */
export const DeletionCancelRequest = z.object({ requestId: RequestId }).strict();
export type DeletionCancelRequest = z.infer<typeof DeletionCancelRequest>;
