import { z } from "zod";
import { RequestId } from "./sync-wire";

/**
 * Purchase verification WIRE contract (docs/42 §3.5.4, docs/25 §3.7, docs/40 §3.10): the client
 * (`packages/services-firebase`), the server (`apps/server`) and the fake server (`packages/testkit/fake-server`)
 * use the SAME schemas. `purchaseVerify({requestId, platform, proof})`.
 *
 * `proof` passes through memory only in the `VITE_ONLINE` build and BEFORE delivery; it is not written to the save, cache, log
 * or analytics (docs/42 §4). Even if the client verified the transaction locally, the server re-verifies with the store.
 */

/** Stores the server knows. The fake store (`fake`) does NOT go to the server: it has no proof. */
export const PurchasePlatform = z.enum(["appstore", "play"]);
export type PurchasePlatform = z.infer<typeof PurchasePlatform>;

/** Proof upper bound: a StoreKit 2 JWS is a few KB; 16 KB is enough for both the JWS and the Play JSON. */
export const PROOF_MAX_CHARS = 16 * 1024;

/**
 * Android proof: JSON text. `token` = Play `purchaseToken`; `signature` = the signature Play returned
 * (local verification already done; the server asks the Play Developer API as the authoritative source, the signature is optional).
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

/** Invalid JSON/format -> `null` (the server returns `bad_proof`). */
export function parsePlayProof(proof: string): PlayProof | null {
  try {
    const r = PlayProof.safeParse(JSON.parse(proof));
    return r.success ? r.data : null;
  } catch {
    return null;
  }
}

/** The `proof` format depends on the platform; a format error is `bad_request` at schema level, a signature/content error is `bad_jws`/`bad_proof` on the server. */
export const PurchaseVerifyRequest = z
  .object({
    requestId: RequestId,
    platform: PurchasePlatform,
    proof: z.string().min(1).max(PROOF_MAX_CHARS),
  })
  .strict();
export type PurchaseVerifyRequest = z.infer<typeof PurchaseVerifyRequest>;

/**
 * Delivery status: `delivered` first delivery; `already_delivered` the same transaction was submitted again (no second delivery);
 * `pending` store transaction pending (no entitlement, retry); `refunded` transaction refunded/cancelled (entitlement drops).
 */
export const PurchaseStatus = z.enum(["delivered", "already_delivered", "pending", "refunded"]);
export type PurchaseStatus = z.infer<typeof PurchaseStatus>;

export const PurchaseVerifyResponse = z
  .object({
    status: PurchaseStatus,
    productId: z.string().nullable(),
    /** Only in a Pearls pack and on first delivery; otherwise null. */
    pearls: z.number().int().nonnegative().nullable(),
    /** Pearls balance (server authoritative); may be null for a non-Pearls product. */
    balance: z.number().int().nonnegative().nullable(),
  })
  .strict();
export type PurchaseVerifyResponse = z.infer<typeof PurchaseVerifyResponse>;

/**
 * The client's verdict (same names as the platform layer's `VerifyVerdict`):
 * `confirmed` the server delivered/had delivered; `retry` the server could not be reached or the transaction is pending -> the local result is kept,
 * the transaction is not finished, it is submitted again later; `denied` the server rejected -> entitlement is not granted/is revoked.
 */
export type PurchaseVerdict = "confirmed" | "retry" | "denied";
