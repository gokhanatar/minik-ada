import { encodePlayProof } from "@minik/schema";

/**
 * Sahte mağaza kanıtı (sözleşme testleri). Gerçek mağaza ağ ve mağaza anahtarı ister; fake sunucu
 * (`FakeWorld`) ve sunucunun EMÜLATÖR doğrulayıcıları (`apps/server/src/adapters/emulator-store.ts`) bu biçimi okur.
 * Böylece teslim, idempotency, iade ve hata sınıfları üç arka uçta aynı girdiyle sınanır.
 *  - appstore: `base64url({"alg":"none"}).base64url({txId,productId,state,fault?}).fake`
 *  - play:     `{"productId","token":"fake:<state>:<txId>[:unavailable]"}`
 */
export type FakeTxState = "purchased" | "pending" | "refunded" | "revoked";
export interface FakeTx {
  txId: string;
  productId: string;
  state?: FakeTxState;
  /** Mağaza erişilemez (`store_unavailable`). */
  unavailable?: boolean;
}

const b64u = (o: unknown): string => Buffer.from(JSON.stringify(o)).toString("base64url");

export function fakeStoreProof(platform: "appstore" | "play", tx: FakeTx): string {
  const state = tx.state ?? "purchased";
  if (platform === "appstore") return `${b64u({ alg: "none" })}.${b64u({ txId: tx.txId, productId: tx.productId, state, ...(tx.unavailable ? { fault: "unavailable" } : {}) })}.fake`;
  return encodePlayProof({ productId: tx.productId, token: `fake:${state}:${tx.txId}${tx.unavailable ? ":unavailable" : ""}` });
}
