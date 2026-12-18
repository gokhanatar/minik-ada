import { sha256, toHex } from "@minik/core";
import { PEARL_PACKS, PRODUCT_ID } from "../config";
import type { Res } from "../ports";
import type { ServerContent } from "./content";

/**
 * Purchase verification contract (docs/42 s3.5.4). Real store calls are BEHIND these interfaces
 * (src/adapters/apple.ts, play.ts); tests use a fake implementation. Delivery is idempotent: the key is
 * a digest of store + transaction ID.
 */

export type Store = "appstore" | "play";
export type StoreTxState = "purchased" | "pending" | "refunded" | "revoked";

export interface VerifiedPurchase {
  store: Store;
  /** iOS: originalTransactionId; Android: orderId or a token digest. */
  txId: string;
  productId: string;
  purchasedAtMs: number;
  state: StoreTxState;
  /** Android: acknowledge is mandatory within 3 days. */
  needsAck: boolean;
  environment: "production" | "sandbox";
  /** Raw token for acknowledge; not stored in the document (in memory only). */
  ackToken?: string;
}

export interface AppStoreVerifier {
  /** Signed transaction (JWS) -> chain + signature verification + App Store Server API confirmation. */
  verifySignedTransaction(jws: string): Promise<Res<VerifiedPurchase>>;
}

export interface PlayVerifier {
  /** Play Developer API `purchases.products.get`. */
  verifyProduct(productId: string, purchaseToken: string): Promise<Res<VerifiedPurchase>>;
  /** `consume` for a consumable product (Pearls), `acknowledge` for the others. */
  acknowledge(productId: string, purchaseToken: string, consumable: boolean): Promise<Res<void>>;
}

export interface Verifiers {
  appstore: AppStoreVerifier;
  play: PlayVerifier;
}

export type CatalogEntry = { kind: "pearls"; amount: number } | { kind: "entitlement"; giftCopies: number };
export interface ProductCatalog {
  lookup(productId: string): CatalogEntry | undefined;
}

/** Catalog: fixed Pearls packs + `non_consumable` products in the content definitions. */
export function buildCatalog(content: ServerContent, packs: Readonly<Record<string, number>> = PEARL_PACKS): ProductCatalog {
  return {
    lookup(productId) {
      if (!PRODUCT_ID.test(productId)) return undefined;
      const amount = packs[productId];
      if (amount !== undefined) return { kind: "pearls", amount };
      const def = content.get<{ productId?: string; type?: string; giftCopies?: number }>(productId);
      if (def && def.productId === productId && def.type === "non_consumable") return { kind: "entitlement", giftCopies: def.giftCopies ?? 0 };
      return undefined;
    },
  };
}

/** Document ID: the raw transaction ID is not stored, its digest is. */
export function txKey(store: Store, txId: string): string {
  return `${store}_${toHex(sha256(new TextEncoder().encode(txId))).slice(0, 40)}`;
}

/** Play proof: `{"productId","token","signature"?}` JSON text; the format is in the `@minik/schema` wire contract. */
export { parsePlayProof } from "@minik/schema";
