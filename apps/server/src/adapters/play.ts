import { sha256, toHex } from "@minik/core";
import { fail, ok, type Res } from "../ports";
import type { PlayVerifier, VerifiedPurchase } from "../pure/purchase";

/**
 * Google Play Developer API `purchases.products` (docs/42 s3.5.4). The access token is behind `getAccessToken`
 * (google-auth-library in Functions, androidpublisher scope). Tests use a fake `fetch`.
 */

export interface PlayConfig {
  packageName: string;
  getAccessToken: () => Promise<string>;
  fetch?: typeof fetch;
}

interface ProductPurchase {
  purchaseState?: number; // 0 purchased, 1 canceled, 2 pending
  acknowledgementState?: number; // 0 pending, 1 acknowledged
  consumptionState?: number;
  orderId?: string;
  purchaseTimeMillis?: string;
  purchaseType?: number; // 0 test
}

const BASE = "https://androidpublisher.googleapis.com/androidpublisher/v3/applications";

export class PlayDeveloperApi implements PlayVerifier {
  constructor(private readonly cfg: PlayConfig) {}

  private url(productId: string, token: string, suffix = ""): string {
    return `${BASE}/${encodeURIComponent(this.cfg.packageName)}/purchases/products/${encodeURIComponent(productId)}/tokens/${encodeURIComponent(token)}${suffix}`;
  }

  async verifyProduct(productId: string, purchaseToken: string): Promise<Res<VerifiedPurchase>> {
    const f = this.cfg.fetch ?? fetch;
    const res = await f(this.url(productId, purchaseToken), { headers: { authorization: `Bearer ${await this.cfg.getAccessToken()}` } });
    if (res.status === 404 || res.status === 410) return fail("tx_not_found");
    if (!res.ok) return fail("store_unavailable", String(res.status));
    const p = (await res.json()) as ProductPurchase;
    const state = p.purchaseState === 0 ? "purchased" : p.purchaseState === 2 ? "pending" : "revoked";
    return ok({
      store: "play",
      txId: p.orderId && p.orderId.length > 0 ? p.orderId : toHex(sha256(new TextEncoder().encode(purchaseToken))),
      productId,
      purchasedAtMs: Number(p.purchaseTimeMillis ?? 0),
      state,
      needsAck: p.acknowledgementState === 0,
      environment: p.purchaseType === 0 ? "sandbox" : "production",
    });
  }

  async acknowledge(productId: string, purchaseToken: string, consumable: boolean): Promise<Res<void>> {
    const f = this.cfg.fetch ?? fetch;
    const res = await f(this.url(productId, purchaseToken, consumable ? ":consume" : ":acknowledge"), {
      method: "POST",
      headers: { authorization: `Bearer ${await this.cfg.getAccessToken()}`, "content-type": "application/json" },
      body: "{}",
    });
    // Codes that include the 400 "already acknowledged/consumed" state: accepted idempotently.
    if (res.ok || res.status === 400) return ok(undefined);
    return fail("ack_failed", String(res.status));
  }
}
