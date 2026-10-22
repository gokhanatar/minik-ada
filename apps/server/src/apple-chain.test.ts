import { createSign } from "node:crypto";
import { describe, expect, it } from "vitest";
import { AppleVerifier, verifyChain } from "./adapters/apple";
import { makeCert, makeChain } from "./testing/x509";

const now = Date.UTC(2026, 5, 1);
const DAY = 86_400_000;
const b64u = (b: Buffer | string): string => Buffer.from(b).toString("base64url");
type Chain = ReturnType<typeof makeChain>;

function sign(c: Chain, payload: object): string {
  const head = b64u(JSON.stringify({ alg: "ES256", x5c: c.x5c }));
  const body = b64u(JSON.stringify(payload));
  const sig = createSign("sha256").update(`${head}.${body}`).sign({ key: c.leaf.key, dsaEncoding: "ieee-p1363" });
  return `${head}.${body}.${b64u(sig)}`;
}
const cfg = (fp: string) => ({ bundleId: "app.minik", issuerId: "i", keyId: "k", privateKeyPem: "", rootFingerprintSha256: fp, environment: "sandbox" as const, nowMs: () => now });

describe("Apple sertifika zinciri (test zinciri, kok parmak izi yapilandirmadan)", () => {
  it("gecerli zincir yaprak sertifikayi doner; parmak izi iki nokta ustuste bicimiyle de eslesir", () => {
    const c = makeChain(now);
    expect(verifyChain(c.x5c, c.root.sha256Hex, now)).not.toBeNull();
    const colon = c.root.sha256Hex.toUpperCase().match(/../g)!.join(":");
    expect(verifyChain(c.x5c, colon, now)).not.toBeNull();
  });
  it("yanlis kok parmak izi reddedilir", () => {
    const c = makeChain(now);
    expect(verifyChain(c.x5c, "00".repeat(32), now)).toBeNull();
  });
  it("suresi dolmus veya henuz gecerli olmayan sertifika reddedilir", () => {
    const c = makeChain(now);
    expect(verifyChain(c.x5c, c.root.sha256Hex, now + DAY * 60)).toBeNull();
    expect(verifyChain(c.x5c, c.root.sha256Hex, now - DAY * 10)).toBeNull();
  });
  it("halka imzasi bozuksa (yaprak baska anahtarla imzali) reddedilir", () => {
    const c = makeChain(now);
    const stranger = makeCert({ cn: "Test Inter", notBeforeMs: now - 1000, notAfterMs: now + DAY });
    const forged = makeCert({ cn: "Test Leaf", issuer: { cn: "Test Inter", key: stranger.key }, notBeforeMs: now - 1000, notAfterMs: now + DAY });
    expect(verifyChain([forged.b64, c.inter.b64, c.root.b64], c.root.sha256Hex, now)).toBeNull();
  });
  it("kok kendinden imzali degilse reddedilir", () => {
    const c = makeChain(now);
    expect(verifyChain([c.leaf.b64, c.inter.b64], c.inter.sha256Hex, now)).toBeNull();
  });
  it("AppleVerifier.verifyLocal: imza, kok ve paket kimligi dogrulanir", () => {
    const c = makeChain(now);
    const v = new AppleVerifier(cfg(c.root.sha256Hex));
    expect(v.verifyLocal(sign(c, { bundleId: "app.minik", transactionId: "1" }))).toMatchObject({ ok: true });
    expect(v.verifyLocal(sign(c, { bundleId: "baska", transactionId: "1" }))).toMatchObject({ ok: false, code: "bundle_mismatch" });
    expect(new AppleVerifier(cfg("00".repeat(32))).verifyLocal(sign(c, { bundleId: "app.minik" }))).toMatchObject({ ok: false, code: "bad_chain" });
    const parts = sign(c, { bundleId: "app.minik" }).split(".");
    parts[1] = b64u(JSON.stringify({ bundleId: "app.minik", transactionId: "x" }));
    expect(v.verifyLocal(parts.join("."))).toMatchObject({ ok: false, code: "bad_signature" });
  });
});
