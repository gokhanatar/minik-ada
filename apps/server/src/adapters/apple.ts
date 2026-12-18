import { createPrivateKey, createSign, createVerify, X509Certificate, verify as cryptoVerify } from "node:crypto";
import { fail, ok, type Res } from "../ports";
import type { AppStoreVerifier, VerifiedPurchase } from "../pure/purchase";

/**
 * App Store transaction verification (docs/42 s3.5.4): signed transaction (JWS) -> x5c certificate chain up to the Apple Root CA
 * -> ES256 signature -> confirmation via the App Store Server API. No network/key information lives in code; it
 * comes from Secret Manager via `AppleConfig`. This file is not used in tests (a fake `AppStoreVerifier` is used).
 */

export interface AppleConfig {
  bundleId: string;
  /** App Store Connect API key (for the Server API). */
  issuerId: string;
  keyId: string;
  privateKeyPem: string;
  /** SHA-256 fingerprint of the Apple Root CA - G3 certificate (hex, may contain colons). Comes from configuration. */
  rootFingerprintSha256: string;
  environment: "production" | "sandbox";
  fetch?: typeof fetch;
  nowMs?: () => number;
}

const b64u = (b: Buffer | string): string => Buffer.from(b).toString("base64url");
const normFp = (s: string): string => s.replace(/[^0-9a-fA-F]/g, "").toLowerCase();

export interface DecodedJws {
  header: { alg?: string; x5c?: string[]; kid?: string };
  payload: Record<string, unknown>;
  signingInput: string;
  signature: Buffer;
}

export function decodeJws(jws: string): DecodedJws | null {
  const parts = jws.split(".");
  if (parts.length !== 3 || parts.some((p) => p.length === 0)) return null;
  try {
    return {
      header: JSON.parse(Buffer.from(parts[0]!, "base64url").toString("utf8")) as DecodedJws["header"],
      payload: JSON.parse(Buffer.from(parts[1]!, "base64url").toString("utf8")) as Record<string, unknown>,
      signingInput: `${parts[0]}.${parts[1]}`,
      signature: Buffer.from(parts[2]!, "base64url"),
    };
  } catch {
    return null;
  }
}

/** Chain: leaf -> intermediate -> root; each link signed by the one above, root fingerprint fixed, validity periods valid. */
export function verifyChain(x5c: readonly string[], rootFingerprint: string, nowMs: number): X509Certificate | null {
  if (x5c.length < 2 || x5c.length > 4) return null;
  let certs: X509Certificate[];
  try {
    certs = x5c.map((c) => new X509Certificate(Buffer.from(c, "base64")));
  } catch {
    return null;
  }
  for (const c of certs) if (nowMs < Date.parse(c.validFrom) || nowMs > Date.parse(c.validTo)) return null;
  for (let i = 0; i < certs.length - 1; i++) if (!certs[i]!.verify(certs[i + 1]!.publicKey)) return null;
  const root = certs[certs.length - 1]!;
  if (!root.verify(root.publicKey)) return null;
  if (normFp(root.fingerprint256) !== normFp(rootFingerprint)) return null;
  return certs[0]!;
}

export function verifyJwsSignature(d: DecodedJws, leaf: X509Certificate): boolean {
  if (d.header.alg !== "ES256") return false;
  return cryptoVerify("sha256", Buffer.from(d.signingInput), { key: leaf.publicKey, dsaEncoding: "ieee-p1363" }, d.signature);
}

/** App Store Server API client identity: ES256 JWT, 20 min. */
export function signApiJwt(cfg: Pick<AppleConfig, "issuerId" | "keyId" | "privateKeyPem" | "bundleId">, nowSec: number): string {
  const header = b64u(JSON.stringify({ alg: "ES256", kid: cfg.keyId, typ: "JWT" }));
  const payload = b64u(JSON.stringify({ iss: cfg.issuerId, iat: nowSec, exp: nowSec + 1200, aud: "appstoreconnect-v1", bid: cfg.bundleId }));
  const sig = createSign("sha256").update(`${header}.${payload}`).sign({ key: createPrivateKey(cfg.privateKeyPem), dsaEncoding: "ieee-p1363" });
  return `${header}.${payload}.${b64u(sig)}`;
}

export function verifyJwtWithKey(jwt: string, publicKeyPem: string): boolean {
  const d = decodeJws(jwt);
  return !!d && createVerify("sha256").update(d.signingInput).verify({ key: publicKeyPem, dsaEncoding: "ieee-p1363" }, d.signature);
}

export class AppleVerifier implements AppStoreVerifier {
  constructor(private readonly cfg: AppleConfig) {}

  private now(): number {
    return (this.cfg.nowMs ?? Date.now)();
  }

  /** Verifies the JWS locally and returns its payload (no network). */
  verifyLocal(jws: string): Res<Record<string, unknown>> {
    const d = decodeJws(jws);
    if (!d || !Array.isArray(d.header.x5c)) return fail("bad_jws");
    const leaf = verifyChain(d.header.x5c, this.cfg.rootFingerprintSha256, this.now());
    if (!leaf) return fail("bad_chain");
    if (!verifyJwsSignature(d, leaf)) return fail("bad_signature");
    if (d.payload["bundleId"] !== this.cfg.bundleId) return fail("bundle_mismatch");
    return ok(d.payload);
  }

  /** Server-to-server notification (v2 `signedPayload`): extracts refund/revocation notifications. */
  verifyNotification(signedPayload: string): Res<{ type: string; subtype: string | null; transaction: Record<string, unknown> | null }> {
    const d = decodeJws(signedPayload);
    if (!d || !Array.isArray(d.header.x5c)) return fail("bad_jws");
    const leaf = verifyChain(d.header.x5c, this.cfg.rootFingerprintSha256, this.now());
    if (!leaf || !verifyJwsSignature(d, leaf)) return fail("bad_signature");
    const data = d.payload["data"] as { bundleId?: string; signedTransactionInfo?: string } | undefined;
    if (!data || data.bundleId !== this.cfg.bundleId) return fail("bundle_mismatch");
    const tx = data.signedTransactionInfo ? this.verifyLocal(data.signedTransactionInfo) : null;
    return ok({ type: String(d.payload["notificationType"] ?? ""), subtype: typeof d.payload["subtype"] === "string" ? d.payload["subtype"] : null, transaction: tx && tx.ok ? tx.value : null });
  }

  async verifySignedTransaction(jws: string): Promise<Res<VerifiedPurchase>> {
    const local = this.verifyLocal(jws);
    if (!local.ok) return local;
    const tx = local.value;
    const transactionId = String(tx["transactionId"] ?? "");
    if (!transactionId) return fail("bad_payload");
    // Server confirmation: re-fetch the transaction from Apple; the signed response is verified by the same rules.
    const base = this.cfg.environment === "production" ? "https://api.storekit.itunes.apple.com" : "https://api.storekit-sandbox.itunes.apple.com";
    const f = this.cfg.fetch ?? fetch;
    const res = await f(`${base}/inApps/v1/transactions/${encodeURIComponent(transactionId)}`, { headers: { authorization: `Bearer ${signApiJwt(this.cfg, Math.floor(this.now() / 1000))}` } });
    if (!res.ok) return fail(res.status === 404 ? "tx_not_found" : "store_unavailable", String(res.status));
    const body = (await res.json()) as { signedTransactionInfo?: string };
    if (!body.signedTransactionInfo) return fail("bad_payload");
    const confirmed = this.verifyLocal(body.signedTransactionInfo);
    if (!confirmed.ok) return confirmed;
    const c = confirmed.value;
    if (String(c["transactionId"]) !== transactionId) return fail("tx_mismatch");
    const revoked = c["revocationDate"] !== undefined;
    const env = String(c["environment"] ?? "Production").toLowerCase() === "sandbox" ? "sandbox" : "production";
    return ok({
      store: "appstore",
      txId: String(c["originalTransactionId"] ?? transactionId),
      productId: String(c["productId"] ?? ""),
      purchasedAtMs: Number(c["purchaseDate"] ?? 0),
      state: revoked ? "revoked" : "purchased",
      needsAck: false,
      environment: env,
    });
  }
}
