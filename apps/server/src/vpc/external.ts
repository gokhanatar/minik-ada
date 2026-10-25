import type { ConsentWebhookBody } from "@minik/schema";
import { parseWebhook, VpcUnavailableError, type VpcProvider, type VpcSession, type VpcStartRequest, type VpcStatus } from "./provider";

/**
 * Gerçek VPC sağlayıcısı için BOŞ BAĞDAŞTIRICI İSKELETİ. Sağlayıcı seçimi ürün sahibinin ve hukuk incelemesinin kararıdır
 * (`docs/backend/ebeveyn-onayi-vpc.md` §8 seçenekler). Seçim yapılana kadar `start` ve `status` `vpc_unavailable` döndürür;
 * 13 altı (ve ebeveyn izni gereken) profiller için çevrim içi özellikler AÇILMAZ, oyun yerelde sürer. Webhook imza
 * doğrulaması sağlayıcıdan bağımsızdır (HMAC-SHA256) ve hazırdır.
 *
 * Bağlama adımları (sağlayıcı seçilince): `start` içinde sağlayıcının oturum API'sini çağır ve `{id, method, expiresAt,
 * url}` döndür; `status` içinde oturum durumunu sorgula; sağlayıcı olayını `ConsentWebhookBody`'ye eşle. Kimlik bilgisi
 * (API anahtarı, webhook gizli değeri) Secret Manager'dan gelir (`defineSecret`), depoda yoktur.
 */
export interface ExternalVpcConfig {
  /** Webhook HMAC gizli değeri (Functions'ta tembel: gizli değer yalnız webhook işlevine bağlıdır). */
  webhookSecret: string | (() => string);
  /** Sağlayıcı API taban adresi; boşsa yapılandırılmamış sayılır. */
  apiBaseUrl?: string;
}

export class ExternalVpcProvider implements VpcProvider {
  readonly id = "external";

  constructor(private readonly cfg: ExternalVpcConfig) {}

  async start(_req: VpcStartRequest): Promise<VpcSession> {
    throw new VpcUnavailableError(this.cfg.apiBaseUrl ? "not_implemented" : "not_configured");
  }

  async status(_sessionId: string): Promise<VpcStatus> {
    throw new VpcUnavailableError(this.cfg.apiBaseUrl ? "not_implemented" : "not_configured");
  }

  verifyWebhook(rawBody: string | Uint8Array, signatureHex: string): ConsentWebhookBody | null {
    return parseWebhook(typeof this.cfg.webhookSecret === "function" ? this.cfg.webhookSecret() : this.cfg.webhookSecret, rawBody, signatureHex);
  }
}
