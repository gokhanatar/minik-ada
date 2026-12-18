import { encodePlayProof } from "@minik/schema";

/**
 * Fake store proof (contract tests). The real store needs a network and a store key; the fake server
 * (`FakeWorld`) and the server's EMULATOR verifiers (`apps/server/src/adapters/emulator-store.ts`) read this format.
 * This way delivery, idempotency, refunds and error classes are tested with the same input on all three backends.
 *  - appstore: `base64url({"alg":"none"}).base64url({txId,productId,state,fault?}).fake`
 *  - play:     `{"productId","token":"fake:<state>:<txId>[:unavailable]"}`
 */
export type FakeTxState = "purchased" | "pending" | "refunded" | "revoked";
export interface FakeTx {
  txId: string;
  productId: string;
  state?: FakeTxState;
  /** Store unreachable (`store_unavailable`). */
  unavailable?: boolean;
}

const b64u = (o: unknown): string => Buffer.from(JSON.stringify(o)).toString("base64url");

export function fakeStoreProof(platform: "appstore" | "play", tx: FakeTx): string {
  const state = tx.state ?? "purchased";
  if (platform === "appstore") return `${b64u({ alg: "none" })}.${b64u({ txId: tx.txId, productId: tx.productId, state, ...(tx.unavailable ? { fault: "unavailable" } : {}) })}.fake`;
  return encodePlayProof({ productId: tx.productId, token: `fake:${state}:${tx.txId}${tx.unavailable ? ":unavailable" : ""}` });
}
