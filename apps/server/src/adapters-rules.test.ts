import { generateKeyPairSync } from "node:crypto";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { AppleVerifier, decodeJws, signApiJwt, verifyChain, verifyJwtWithKey } from "./adapters/apple";
import { PlayDeveloperApi } from "./adapters/play";
import { CONSENT_FEATURES, REPORT_CATEGORIES, REPORT_TARGET_TYPES, STICKER_IDS, VISIBILITIES } from "./config";
import { MemoryDb } from "./memory";
import { COLLECTION_POLICY, playerBlobPrefixes } from "./pure/deletion";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const fsRules = readFileSync(join(root, "firestore.rules"), "utf8");
const stRules = readFileSync(join(root, "storage.rules"), "utf8");

const strings = (s: string): string[] => [...s.matchAll(/'([^']+)'/g)].map((m) => m[1]!);

describe("kural dosyalari <-> sabitler eslesmesi", () => {
  it("tepki (reactions) istemci olusturmasina kapali: yalniz stickerLeave cagrilabilir islemi (kota, onay, requestId sunucuda)", () => {
    const blk = /match \/reactions\/[{]id[}] [{]([^]*?)\n {4}[}]/.exec(fsRules)![1]!;
    expect(blk).toMatch(/allow create: if false;/);
    expect(fsRules).not.toMatch(/stickerOk/);
    expect(STICKER_IDS).toHaveLength(8);
  });
  it("sikayet ve ziyaret kaydi istemci yazimina kapali (yalniz Function)", () => {
    for (const c of ["reports", "visits"]) {
      const blk = new RegExp(`match /${c}/[{]id[}] [{]([^]*?)\\n {4}[}]`).exec(fsRules)![1]!;
      expect(blk).toMatch(/allow write: if false;/);
    }
    expect([...REPORT_CATEGORIES, ...REPORT_TARGET_TYPES]).toHaveLength(8);
  });
  it("gorunurluk degerleri ve onay ozellikleri sabitlerdeki kumeden", () => {
    for (const m of fsRules.matchAll(/visibility in \[([^\]]*)\]/g)) expect(strings(m[1]!).sort()).toEqual([...VISIBILITIES].sort());
    for (const rules of [fsRules, stRules]) for (const m of rules.matchAll(/consent\([^,]+, '([A-Za-z]+)'\)/g)) expect(CONSENT_FEATURES as readonly string[]).toContain(m[1]);
  });
  it("her kok koleksiyon silme bildiriminde (COLLECTION_POLICY) tanimli; bildirimde olup kuralda olmayan yalnizca teknik koleksiyonlar", () => {
    const inRules = [...fsRules.matchAll(/^ {4}match \/(\w+)\/\{/gm)].map((m) => m[1]!).filter((c) => c !== "document");
    expect(inRules.length).toBeGreaterThan(15);
    for (const c of inRules) expect(Object.keys(COLLECTION_POLICY), `silme bildirimi eksik: ${c}`).toContain(c);
    const onlyPolicy = Object.keys(COLLECTION_POLICY).filter((k) => !inRules.includes(k));
    expect(onlyPolicy.sort()).toEqual(["idempotency", "rateLimits"]);
  });
  it("Firestore ve Storage varsayilan ret ile biter; istemci yazimina acik yol listesi dar", () => {
    expect(fsRules.trimEnd().endsWith("}\n  }\n}")).toBe(true);
    expect(fsRules).toMatch(/match \/\{document=\*\*\} \{\s+allow read, write: if false;/);
    expect(stRules).toMatch(/match \/\{allPaths=\*\*\} \{\s+allow read, write: if false;/);
    // Client writes in Storage are open only to three buckets (save, blueprint, showcase photo).
    const writable = [...stRules.matchAll(/match (\/[^\s]+) \{\s+(?:allow read: if [^;]+;\s+)?allow write: if ((?!false)[^;]+);/g)].map((m) => m[1]);
    expect(writable.sort()).toEqual(["/plans-incoming/{p}/{file}", "/saves/{p}/incoming/{file}", "/showcase-incoming/{p}/{file}"]);
  });
  it("Storage kok yollari silme onekleriyle uyumlu", () => {
    const roots = new Set([...stRules.matchAll(/match \/([\w-]+)\//g)].map((m) => m[1]!));
    for (const p of playerBlobPrefixes("x")) expect(roots, p).toContain(p.split("/")[0]);
  });
  it("istemci yazimlari createdAt/at == request.time ister (sahte zaman damgasi yok)", () => {
    expect(fsRules.match(/== request\.time/g)!.length).toBeGreaterThanOrEqual(1);
  });
  it("serbest metin alani yalnizca yetiskin sikayet notu (<=200); baska hicbir istemci yazimi string alani kabul etmez", () => {
    const strCreates = [...fsRules.matchAll(/(\w+) is string/g)].map((m) => m[1]);
    expect(new Set(strCreates)).toEqual(new Set(["p", "playerId"]));
  });
});

describe("Play adaptoru (sahte fetch)", () => {
  const mk = (res: { status: number; body?: unknown }, calls: Array<{ url: string; init?: RequestInit }> = []) =>
    new PlayDeveloperApi({
      packageName: "com.example.minik",
      getAccessToken: async () => "tok",
      fetch: (async (url: string, init?: RequestInit) => {
        calls.push({ url, ...(init ? { init } : {}) });
        return new Response(JSON.stringify(res.body ?? {}), { status: res.status });
      }) as typeof fetch,
    });
  it("satin alindi / bekliyor / iptal eslemesi; belirtec kodlanir; yetkilendirme basligi", async () => {
    const calls: Array<{ url: string; init?: RequestInit }> = [];
    const ok = await mk({ status: 200, body: { purchaseState: 0, acknowledgementState: 0, orderId: "GPA.1", purchaseTimeMillis: "123", purchaseType: 0 } }, calls).verifyProduct("iap.inci.small_01", "a/b");
    expect(ok).toMatchObject({ ok: true, value: { state: "purchased", needsAck: true, txId: "GPA.1", purchasedAtMs: 123, environment: "sandbox" } });
    expect(calls[0]!.url).toContain("/applications/com.example.minik/purchases/products/iap.inci.small_01/tokens/a%2Fb");
    expect((calls[0]!.init!.headers as Record<string, string>)["authorization"]).toBe("Bearer tok");
    expect(await mk({ status: 200, body: { purchaseState: 2 } }).verifyProduct("p", "t")).toMatchObject({ value: { state: "pending" } });
    expect(await mk({ status: 200, body: { purchaseState: 1 } }).verifyProduct("p", "t")).toMatchObject({ value: { state: "revoked" } });
    expect(await mk({ status: 200, body: { purchaseState: 0, acknowledgementState: 1 } }).verifyProduct("p", "t")).toMatchObject({ value: { needsAck: false, environment: "production" } });
  });
  it("404 ve 5xx ayri hata kodlari", async () => {
    expect(await mk({ status: 404 }).verifyProduct("p", "t")).toMatchObject({ ok: false, code: "tx_not_found" });
    expect(await mk({ status: 503 }).verifyProduct("p", "t")).toMatchObject({ ok: false, code: "store_unavailable" });
  });
  it("tuketilebilir icin :consume, digerleri icin :acknowledge; 400 idempotent kabul", async () => {
    const calls: Array<{ url: string; init?: RequestInit }> = [];
    await mk({ status: 200 }, calls).acknowledge("p", "t", true);
    await mk({ status: 200 }, calls).acknowledge("p", "t", false);
    expect(calls.map((c) => c.url.split("/").pop())).toEqual(["t:consume", "t:acknowledge"]);
    expect(await mk({ status: 400 }).acknowledge("p", "t", false)).toMatchObject({ ok: true });
    expect(await mk({ status: 500 }).acknowledge("p", "t", false)).toMatchObject({ ok: false, code: "ack_failed" });
  });
});

describe("Apple adaptoru (ag ve sertifika zinciri gerektirmeyen parcalar)", () => {
  it("JWS ayristirma: gecersiz bicimler null", () => {
    expect(decodeJws("a.b")).toBeNull();
    expect(decodeJws("..")).toBeNull();
    expect(decodeJws("e30.e30.AAAA")).toMatchObject({ header: {}, payload: {} });
    expect(decodeJws("!!.!!.!!")).toBeNull();
  });
  it("Server API JWT'si ES256 ile imzalanir ve acik anahtarla dogrulanir; sure 20 dk", () => {
    const { privateKey, publicKey } = generateKeyPairSync("ec", { namedCurve: "P-256" });
    const pem = privateKey.export({ type: "pkcs8", format: "pem" }) as string;
    const jwt = signApiJwt({ issuerId: "iss", keyId: "kid", privateKeyPem: pem, bundleId: "com.example.minik" }, 1000);
    expect(verifyJwtWithKey(jwt, publicKey.export({ type: "spki", format: "pem" }) as string)).toBe(true);
    expect(verifyJwtWithKey(jwt.slice(0, -4) + "AAAA", publicKey.export({ type: "spki", format: "pem" }) as string)).toBe(false);
    const d = decodeJws(jwt)!;
    expect(d.header).toMatchObject({ alg: "ES256", kid: "kid" });
    expect(d.payload).toMatchObject({ iss: "iss", aud: "appstoreconnect-v1", bid: "com.example.minik", iat: 1000, exp: 2200 });
  });
  it("sertifika zinciri: bos, tek, bozuk sertifika reddedilir", () => {
    expect(verifyChain([], "aa", Date.now())).toBeNull();
    expect(verifyChain(["AAAA"], "aa", Date.now())).toBeNull();
    expect(verifyChain(["AAAA", "BBBB"], "aa", Date.now())).toBeNull();
  });
  it("yerel dogrulama bozuk JWS / zincirsiz JWS'i reddeder (ag cagrisi yapmadan)", async () => {
    let called = false;
    const v = new AppleVerifier({ bundleId: "b", issuerId: "i", keyId: "k", privateKeyPem: "", rootFingerprintSha256: "aa", environment: "sandbox", fetch: (async () => ((called = true), new Response("{}"))) as typeof fetch });
    expect(await v.verifySignedTransaction("zzz")).toMatchObject({ ok: false, code: "bad_jws" });
    const noChain = `${Buffer.from(JSON.stringify({ alg: "ES256" })).toString("base64url")}.${Buffer.from("{}").toString("base64url")}.AAAA`;
    expect(await v.verifySignedTransaction(noChain)).toMatchObject({ ok: false, code: "bad_jws" });
    const badChain = `${Buffer.from(JSON.stringify({ alg: "ES256", x5c: ["AAAA", "BBBB"] })).toString("base64url")}.${Buffer.from("{}").toString("base64url")}.AAAA`;
    expect(await v.verifySignedTransaction(badChain)).toMatchObject({ ok: false, code: "bad_chain" });
    expect(v.verifyNotification("x")).toMatchObject({ ok: false });
    expect(called).toBe(false);
  });
});

describe("MemoryDb sozlesmesi (Firestore davranisi)", () => {
  it("islemde yazmadan sonra okuma hata verir (Firestore kurali)", async () => {
    const db = new MemoryDb();
    await expect(
      db.runTransaction(async (tx) => {
        tx.set("a/1", { x: 1 });
        await tx.get("a/1");
      }),
    ).rejects.toThrow("tx_read_after_write");
    expect(await db.get("a/1")).toBeUndefined();
  });
  it("sorgular: alt koleksiyon ayrimi, in/aralik, koleksiyon grubu, agac silme", async () => {
    const db = new MemoryDb();
    await db.set("c/1", { n: 1, k: "a" });
    await db.set("c/2", { n: 5, k: "b" });
    await db.set("c/1/sub/x", { n: 9 });
    await db.set("p/1/devices/d", { t: 1 });
    await db.set("q/9/devices/e", { t: 8 });
    expect((await db.query("c")).map((d) => d.id)).toEqual(["1", "2"]);
    expect((await db.query("c", [{ field: "n", op: ">", value: 2 }])).map((d) => d.id)).toEqual(["2"]);
    expect((await db.query("c", [{ field: "k", op: "in", value: ["a", "z"] }])).map((d) => d.id)).toEqual(["1"]);
    expect((await db.queryGroup("devices", [{ field: "t", op: "<", value: 5 }])).map((d) => d.path)).toEqual(["p/1/devices/d"]);
    expect(await db.deleteTree("c/1")).toBe(2);
    expect(await db.get("c/1/sub/x")).toBeUndefined();
    expect(await db.get("c/2")).toBeDefined();
  });
});
