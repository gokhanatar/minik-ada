import { createHmac, timingSafeEqual } from "node:crypto";
import { ConsentWebhookBody, type ConsentFeaturesWire } from "@minik/schema";

/**
 * Doğrulanabilir ebeveyn onayı (VPC) sağlayıcı arayüzü (docs/29 §3.6 adım 5, docs/backend/ebeveyn-onayi-vpc.md).
 * Kod SAĞLAYICIDAN BAĞIMSIZDIR: işleyiciler yalnızca bu arayüze bakar; sağlayıcı seçimi (kart doğrulama, kimlik, bilgi
 * tabanlı sınama; COPPA kabul edilen yöntemler) ürün sahibinin ve hukuk incelemesinin kararıdır. Sağlayıcı sonucu
 * `consentWebhook`'a HMAC imzalı `ConsentWebhookBody` olarak gelir; `granted` başka hiçbir yoldan yazılmaz.
 */

/** Yöntem adları `ConsentRecord.method` ile aynı kümeden (hukuk incelemesinden sonra sabitlenir). */
export type VpcMethod = "email_plus" | "platform_family" | "knowledge_check" | "card_micro" | "emulator";

export interface VpcStartRequest {
  uid: string;
  playerId: string;
  /** Ebeveynin onaylayacağı kapsamlar (yalnızca `true` olanlar). */
  features: Partial<ConsentFeaturesWire>;
  policyVersion: string;
  /** Ebeveyn e-postası; yalnızca sağlayıcıya iletilir, belgelere yazılmaz. */
  parentContact?: string;
}

export interface VpcSession {
  id: string;
  method: VpcMethod;
  expiresAt: number;
  /** Ebeveynin doğrulamayı tamamlayacağı bağlantı (sağlayıcıya özgü); yoksa null. */
  url: string | null;
}

export type VpcStatus = "pending" | "approved" | "denied" | "expired";

/** Sağlayıcı kullanılamıyor/yapılandırılmamış: işleyici `vpc_unavailable` döner (istemci `unavailable` görür). */
export class VpcUnavailableError extends Error {
  constructor(readonly reason: string) {
    super(reason);
    this.name = "VpcUnavailableError";
  }
}

export interface VpcProvider {
  readonly id: string;
  /** Oturum açar; ebeveyne doğrulama adımı sağlayıcı tarafında başlar. Kullanılamıyorsa `VpcUnavailableError` fırlatır. */
  start(req: VpcStartRequest): Promise<VpcSession>;
  /** Oturum durumu (webhook gecikirse yoklama için). */
  status(sessionId: string): Promise<VpcStatus>;
  /** Ham gövde + imza -> doğrulanmış olay; imza ya da biçim kötüyse null. */
  verifyWebhook(rawBody: string | Uint8Array, signatureHex: string): ConsentWebhookBody | null;
}

/** HMAC-SHA256 (onaltılık) imzası; sağlayıcı ve test donanımı aynı kodu kullanır. */
export function signWebhook(secret: string, rawBody: string | Uint8Array): string {
  return createHmac("sha256", secret).update(rawBody).digest("hex");
}

/** Sabit zamanlı imza karşılaştırması. */
export function verifySignature(secret: string, rawBody: string | Uint8Array, signatureHex: string): boolean {
  if (!/^[0-9a-f]{64}$/i.test(signatureHex)) return false;
  const a = Buffer.from(signatureHex, "hex");
  const b = Buffer.from(signWebhook(secret, rawBody), "hex");
  return a.length === b.length && timingSafeEqual(a, b);
}

/** İmza + gövde şeması. Gövde JSON değilse ya da şemaya uymuyorsa null. */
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
