import { z } from "zod";
import { RequestId } from "./sync-wire";

/**
 * Satın alma doğrulama TEL sözleşmesi (docs/42 §3.5.4, docs/25 §3.7, docs/40 §3.10): istemci
 * (`packages/services-firebase`), sunucu (`apps/server`) ve sahte sunucu (`packages/testkit/fake-server`)
 * AYNI şemaları kullanır. `purchaseVerify({requestId, platform, proof})`.
 *
 * `proof` yalnızca `VITE_ONLINE` derlemesinde ve teslimden ÖNCE bellekten geçer; kayda, önbelleğe, günlüğe
 * ve analitiğe yazılmaz (docs/42 §4). İstemci işlemi yerelde doğrulamış olsa da sunucu mağazadan yeniden doğrular.
 */

/** Sunucunun bildiği mağazalar. Sahte mağaza (`fake`) sunucuya GİTMEZ: kanıtı yoktur. */
export const PurchasePlatform = z.enum(["appstore", "play"]);
export type PurchasePlatform = z.infer<typeof PurchasePlatform>;

/** Kanıt üst sınırı: StoreKit 2 JWS birkaç KB'dır; 16 KB hem JWS'e hem Play JSON'una yeter. */
export const PROOF_MAX_CHARS = 16 * 1024;

/**
 * Android kanıtı: JSON metni. `token` = Play `purchaseToken`; `signature` = Play'in döndürdüğü imza
 * (yerel doğrulama zaten yapıldı; sunucu yetkili kaynak olarak Play Developer API'ye sorar, imza isteğe bağlıdır).
 */
export const PlayProof = z
  .object({
    productId: z.string().min(1).max(128),
    token: z.string().min(1).max(2047),
    signature: z.string().min(1).max(4096).optional(),
  })
  .strict();
export type PlayProof = z.infer<typeof PlayProof>;

export function encodePlayProof(p: PlayProof): string {
  return JSON.stringify(p);
}

/** Geçersiz JSON/biçim -> `null` (sunucu `bad_proof` döner). */
export function parsePlayProof(proof: string): PlayProof | null {
  try {
    const r = PlayProof.safeParse(JSON.parse(proof));
    return r.success ? r.data : null;
  } catch {
    return null;
  }
}

/** `proof` biçimi platforma bağlıdır; biçim hatası şema düzeyinde `bad_request`, imza/içerik hatası sunucuda `bad_jws`/`bad_proof`. */
export const PurchaseVerifyRequest = z
  .object({
    requestId: RequestId,
    platform: PurchasePlatform,
    proof: z.string().min(1).max(PROOF_MAX_CHARS),
  })
  .strict();
export type PurchaseVerifyRequest = z.infer<typeof PurchaseVerifyRequest>;

/**
 * Teslim durumu: `delivered` ilk teslim; `already_delivered` aynı işlem yeniden sunuldu (ikinci teslim yok);
 * `pending` mağaza işlemi beklemede (yetki yok, yeniden dene); `refunded` işlem iade/iptal (yetki düşer).
 */
export const PurchaseStatus = z.enum(["delivered", "already_delivered", "pending", "refunded"]);
export type PurchaseStatus = z.infer<typeof PurchaseStatus>;

export const PurchaseVerifyResponse = z
  .object({
    status: PurchaseStatus,
    productId: z.string().nullable(),
    /** Yalnızca İnci paketinde ve ilk teslimde; aksi null. */
    pearls: z.number().int().nonnegative().nullable(),
    /** İnci bakiyesi (sunucu otoriter); İnci dışı üründe null olabilir. */
    balance: z.number().int().nonnegative().nullable(),
  })
  .strict();
export type PurchaseVerifyResponse = z.infer<typeof PurchaseVerifyResponse>;

/**
 * İstemcinin kararı (platform katmanı `VerifyVerdict` ile aynı adlar):
 * `confirmed` sunucu teslim etti/etmişti; `retry` sunucuya ulaşılamadı ya da işlem beklemede -> yerel sonuç korunur,
 * işlem bitirilmez, sonra yeniden sunulur; `denied` sunucu reddetti -> yetki verilmez/geri alınır.
 */
export type PurchaseVerdict = "confirmed" | "retry" | "denied";
