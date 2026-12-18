import { createHmac, timingSafeEqual } from "node:crypto";
import { ConsentWebhookBody, type ConsentFeaturesWire } from "@minik/schema";

/**
 * Verifiable parental consent (VPC) provider interface (docs/29 §3.6 step 5, docs/backend/parental-consent-vpc.md).
 * The code is PROVIDER-INDEPENDENT: handlers look only at this interface; choosing the provider (card verification, ID, knowledge-based
 * challenge; methods accepted by COPPA) is the decision of the product owner and legal review. The provider result arrives at
 * `consentWebhook` as an HMAC-signed `ConsentWebhookBody`; `granted` is written through no other path.
 */

/** Method names come from the same set as `ConsentRecord.method` (fixed after legal review). */
export type VpcMethod = "email_plus" | "platform_family" | "knowledge_check" | "card_micro" | "emulator";

export interface VpcStartRequest {
  uid: string;
  playerId: string;
  /** Scopes the parent will approve (only those that are `true`). */
  features: Partial<ConsentFeaturesWire>;
  policyVersion: string;
  /** Parent email; passed only to the provider, not written to documents. */
  parentContact?: string;
}

export interface VpcSession {
  id: string;
  method: VpcMethod;
  expiresAt: number;
  /** Link where the parent completes verification (provider-specific); null if none. */
  url: string | null;
}

export type VpcStatus = "pending" | "approved" | "denied" | "expired";

/** Provider unavailable/not configured: the handler returns `vpc_unavailable` (the client sees `unavailable`). */
export class VpcUnavailableError extends Error {
  constructor(readonly reason: string) {
    super(reason);
    this.name = "VpcUnavailableError";
  }
}

export interface VpcProvider {
  readonly id: string;
  /** Opens a session; the parent's verification step starts on the provider side. Throws `VpcUnavailableError` if unavailable. */
  start(req: VpcStartRequest): Promise<VpcSession>;
  /** Session state (for polling if the webhook is delayed). */
  status(sessionId: string): Promise<VpcStatus>;
  /** Raw body + signature -> verified event; null if the signature or format is bad. */
  verifyWebhook(rawBody: string | Uint8Array, signatureHex: string): ConsentWebhookBody | null;
}

/** HMAC-SHA256 (hex) signature; the provider and the test harness use the same code. */
export function signWebhook(secret: string, rawBody: string | Uint8Array): string {
  return createHmac("sha256", secret).update(rawBody).digest("hex");
}

/** Constant-time signature comparison. */
export function verifySignature(secret: string, rawBody: string | Uint8Array, signatureHex: string): boolean {
  if (!/^[0-9a-f]{64}$/i.test(signatureHex)) return false;
  const a = Buffer.from(signatureHex, "hex");
  const b = Buffer.from(signWebhook(secret, rawBody), "hex");
  return a.length === b.length && timingSafeEqual(a, b);
}

/** Signature + body schema. Null if the body is not JSON or does not match the schema. */
export function parseWebhook(secret: string, rawBody: string | Uint8Array, signatureHex: string): ConsentWebhookBody | null {
  if (!verifySignature(secret, rawBody, signatureHex)) return null;
  try {
    const text = typeof rawBody === "string" ? rawBody : new TextDecoder().decode(rawBody);
    const parsed = ConsentWebhookBody.safeParse(JSON.parse(text));
    return parsed.success ? parsed.data : null;
  } catch {
    return null;
  }
}
