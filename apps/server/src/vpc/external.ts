import type { ConsentWebhookBody } from "@minik/schema";
import { parseWebhook, VpcUnavailableError, type VpcProvider, type VpcSession, type VpcStartRequest, type VpcStatus } from "./provider";

/**
 * EMPTY ADAPTER SKELETON for the real VPC provider. Choosing the provider is the decision of the product owner and legal review
 * (`docs/backend/parental-consent-vpc.md` §8 options). Until a choice is made, `start` and `status` return `vpc_unavailable`;
 * online features are NOT ENABLED for under-13 profiles (and those requiring parental consent), the game continues locally. Webhook signature
 * verification is provider-independent (HMAC-SHA256) and ready.
 *
 * Wiring steps (once a provider is chosen): in `start`, call the provider's session API and return `{id, method, expiresAt,
 * url}`; in `status`, query the session state; map the provider event to `ConsentWebhookBody`. Credentials
 * (API key, webhook secret) come from Secret Manager (`defineSecret`) and are not in the repo.
 */
export interface ExternalVpcConfig {
  /** Webhook HMAC secret (lazy in Functions: the secret is bound only to the webhook function). */
  webhookSecret: string | (() => string);
  /** Provider API base URL; if empty, it counts as not configured. */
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
