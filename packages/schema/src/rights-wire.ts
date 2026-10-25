import { z } from "zod";
import { ConsentRecordWire } from "./account-wire";
import { ProfileCardWire } from "./social-wire";
import { RequestId } from "./sync-wire";

/**
 * Veri hakları TEL sözleşmesi (docs/33 §3.12, docs/42, uyum C-04/C-05): inceleme özeti, dışa aktarma, hesap silme ve silme
 * iptali. İstemci (`services-firebase`), sunucu (`apps/server`) ve sahte sunucu AYNI şemaları kullanır. Ebeveyn kapısı
 * istemcidedir; sunucu yalnızca sahiplik/App Check denetler.
 */

/** `dataSummary({})`: sunucudaki profilin özeti (yalnızca sayılar ve kendi kartı; başkasının verisi yok). */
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

/** `exportData({requestId})`: indirme paketi (zip) Storage'a yazılır; istemci yolu indirir. Günde en çok 2. */
export const ExportDataRequest = z.object({ requestId: RequestId }).strict();
export type ExportDataRequest = z.infer<typeof ExportDataRequest>;
export const ExportDataResponse = z.object({ path: z.string().min(1), bytes: z.number().int().nonnegative() }).strict();
export type ExportDataResponse = z.infer<typeof ExportDataResponse>;

/**
 * `accountDelete({requestId})`: hesabı siler (tüm profiller). Kalıcı silme 30 gün sonra (geri alma penceresi);
 * o sürece profiller başkalarına görünmez. Zaten bekleyen bir silme varsa AYNI istek döner (pencere uzamaz).
 */
export const AccountDeleteRequest = z.object({ requestId: RequestId }).strict();
export type AccountDeleteRequest = z.infer<typeof AccountDeleteRequest>;
export const AccountDeleteResponse = z.object({ requestId: z.string().min(1), executeAfter: z.number().nonnegative() }).strict();
export type AccountDeleteResponse = z.infer<typeof AccountDeleteResponse>;

/** `deletionCancel({requestId})`: pencere içinde silmeyi geri alır. */
export const DeletionCancelRequest = z.object({ requestId: RequestId }).strict();
export type DeletionCancelRequest = z.infer<typeof DeletionCancelRequest>;
