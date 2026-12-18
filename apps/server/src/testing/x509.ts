import { createHash, createSign, generateKeyPairSync, type KeyObject } from "node:crypto";

/**
 * Test only: generates an ES256 (P-256) X.509 certificate chain with a small DER builder.
 * Unrelated to the real Apple root; the root fingerprint is passed from configuration in the test.
 */
const der = (tag: number, ...parts: Buffer[]): Buffer => {
  const body = Buffer.concat(parts);
  const n = body.length;
  const len = n < 128 ? Buffer.from([n]) : n < 256 ? Buffer.from([0x81, n]) : Buffer.from([0x82, n >> 8, n & 255]);
  return Buffer.concat([Buffer.from([tag]), len, body]);
};
const oid = (...a: number[]): Buffer => {
  const b = [a[0]! * 40 + a[1]!];
  for (const v of a.slice(2)) {
    const t = [v & 127];
    for (let x = v >> 7; x > 0; x >>= 7) t.unshift((x & 127) | 128);
    b.push(...t);
  }
  return der(0x06, Buffer.from(b));
};
const OID_ECDSA_SHA256 = oid(1, 2, 840, 10045, 4, 3, 2);
const OID_CN = oid(2, 5, 4, 3);
const name = (cn: string): Buffer => der(0x30, der(0x31, der(0x30, OID_CN, der(0x0c, Buffer.from(cn)))));
const utc = (ms: number): Buffer => {
  const d = new Date(ms);
  const p = (n: number): string => String(n).padStart(2, "0");
  return der(0x17, Buffer.from(`${String(d.getUTCFullYear()).slice(2)}${p(d.getUTCMonth() + 1)}${p(d.getUTCDate())}${p(d.getUTCHours())}${p(d.getUTCMinutes())}${p(d.getUTCSeconds())}Z`));
};

export interface TestCert {
  der: Buffer;
  b64: string;
  key: KeyObject;
  publicKey: KeyObject;
  sha256Hex: string;
}

export interface CertOptions {
  cn: string;
  /** Private key of the issuer (the link above in the chain); self-signed if absent. */
  issuer?: { cn: string; key: KeyObject };
  notBeforeMs: number;
  notAfterMs: number;
}

let serial = 1;

export function makeCert(o: CertOptions): TestCert {
  const { privateKey, publicKey } = generateKeyPairSync("ec", { namedCurve: "P-256" });
  const spki = publicKey.export({ type: "spki", format: "der" });
  const sigAlg = der(0x30, OID_ECDSA_SHA256);
  const tbs = der(
    0x30,
    der(0xa0, der(0x02, Buffer.from([2]))),
    der(0x02, Buffer.from([serial++ & 0x7f])),
    sigAlg,
    name(o.issuer?.cn ?? o.cn),
    der(0x30, utc(o.notBeforeMs), utc(o.notAfterMs)),
    name(o.cn),
    spki,
  );
  const sig = createSign("sha256").update(tbs).sign(o.issuer?.key ?? privateKey);
  const cert = der(0x30, tbs, sigAlg, der(0x03, Buffer.concat([Buffer.from([0]), sig])));
  return { der: cert, b64: cert.toString("base64"), key: privateKey, publicKey, sha256Hex: createHash("sha256").update(cert).digest("hex") };
}

/** root -> intermediate -> leaf. `x5c` is ordered leaf first. */
export function makeChain(nowMs: number): { root: TestCert; inter: TestCert; leaf: TestCert; x5c: string[] } {
  const nb = nowMs - 86_400_000;
  const na = nowMs + 86_400_000 * 30;
  const root = makeCert({ cn: "Test Root", notBeforeMs: nb, notAfterMs: na });
  const inter = makeCert({ cn: "Test Inter", issuer: { cn: "Test Root", key: root.key }, notBeforeMs: nb, notAfterMs: na });
  const leaf = makeCert({ cn: "Test Leaf", issuer: { cn: "Test Inter", key: inter.key }, notBeforeMs: nb, notAfterMs: na });
  return { root, inter, leaf, x5c: [leaf.b64, inter.b64, root.b64] };
}
