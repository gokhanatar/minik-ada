import { sha256, toHex } from "@minik/core";
import { PEARL_PACKS, PRODUCT_ID } from "../config";
import type { Res } from "../ports";
import type { ServerContent } from "./content";

/**
 * Satin alma doğrulama sozlesmesi (docs/42 s3.5.4). Gercek magaza cagrilari bu arayuzlerin ARKASINDADIR
 * (src/adapters/apple.ts, play.ts); testlerde sahte uygulama kullanilir. Teslim idempotenttir: anahtar
 * magaza + islem kimliginin ozeti.
 */

export type Store = "appstore" | "play";
export type StoreTxState = "purchased" | "pending" | "refunded" | "revoked";

export interface VerifiedPurchase {
  store: Store;
  /** iOS: originalTransactionId; Android: orderId veya belirtec ozeti. */
  txId: string;
  productId: string;
  purchasedAtMs: number;
  state: StoreTxState;
  /** Android: 3 gun icinde acknowledge zorunlu. */
  needsAck: boolean;
  environment: "production" | "sandbox";
  /** Acknowledge icin ham belirtec; belgede saklanmaz (yalnizca bellekte). */
  ackToken?: string;
}

export interface AppStoreVerifier {
  /** Imzali islem (JWS) -> zincir + imza dogrulamasi + App Store Server API teyidi. */
  verifySignedTransaction(jws: string): Promise<Res<VerifiedPurchase>>;
}

export interface PlayVerifier {
  /** Play Developer API `purchases.products.get`. */
  verifyProduct(productId: string, purchaseToken: string): Promise<Res<VerifiedPurchase>>;
  /** Tuketilebilir urun (Inci) icin `consume`, digerleri icin `acknowledge`. */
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

/** Katalog: sabit Inci paketleri + icerik tanimlarindaki `non_consumable` urunler. */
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

/** Belge kimligi: ham islem kimligi saklanmaz, ozeti saklanir. */
export function txKey(store: Store, txId: string): string {
  return `${store}_${toHex(sha256(new TextEncoder().encode(txId))).slice(0, 40)}`;
}

/** Play kanitı: `{"productId":"...","token":"..."}` JSON metni. */
export function parsePlayProof(proof: string): { productId: string; token: string } | null {
  try {
    const v: unknown = JSON.parse(proof);
    if (v !== null && typeof v === "object") {
      const o = v as { productId?: unknown; token?: unknown };
      if (typeof o.productId === "string" && typeof o.token === "string" && o.token.length > 0 && o.token.length < 2048) return { productId: o.productId, token: o.token };
    }
  } catch {
    /* gecersiz JSON */
  }
  return null;
}
