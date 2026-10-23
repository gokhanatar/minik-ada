import { randomUUID } from "node:crypto";
import { AccountLinkResponse, type AccountLinkRequest } from "@minik/schema";
import { FakeServer } from "@minik/testkit";
import { syncBackendContract, type BackendHarness } from "@minik/testkit/contract";
import { ConsentCache } from "./consent";
import { FirebaseSyncService } from "./sync";
import { FakeServerRuntime } from "./testing/fake-server-runtime";

/**
 * Aynı SyncService sözleşmesi (testkit/contract) Firebase uygulamasına karşı.
 * 1) Sahte sunucu bağdaştırıcısıyla her zaman koşar (protokol mantığı, SDK yok).
 * 2) Emülatörle yalnızca `MINIK_FIREBASE_EMULATOR=1` ve ortam değişkenleri varsa koşar; yoksa atlanır.
 *    Emülatör, sunucu işlevlerinin (syncBegin, onSaveUploaded, syncResolve) dağıtıldığı yerel
 *    Firebase paketidir (docs/40 §3.12); gerçek projeye bağlanılmaz.
 */

const granted = () => {
  const c = new ConsentCache();
  c.set({ state: "granted", features: { cloudSave: true, friends: true, stickers: true, publish: false } });
  return c;
};

syncBackendContract("Firebase uygulaması / sahte sunucu bağdaştırıcısı", () => {
  let runtime: FakeServerRuntime | null = null;
  const consent = granted();
  const h: BackendHarness = {
    attach(_id, device, env) {
      runtime ??= new FakeServerRuntime(new FakeServer({ content: env.content, contentVersion: env.contentVersion }));
      return new FirebaseSyncService({ runtime, consent, device, content: env.content, contentVersion: env.contentVersion, ackTimeoutMs: 2_000 });
    },
  };
  return h;
});

const DEVICE_ONBOARD = "0a1b2c3d-4e5f-4a6b-8c7d-9e0f1a2b3c4d";
const EMU = process.env["MINIK_FIREBASE_EMULATOR"] === "1";

/** Emülatör için imzasız, JWT biçimli App Check belirteci (emülatör imzayı doğrulamaz; `req.app` dolar). */
const b64u = (o: unknown): string => Buffer.from(JSON.stringify(o)).toString("base64url");
const fakeAppCheckToken = (project: string): string => {
  const now = Math.floor(Date.now() / 1000);
  return `${b64u({ alg: "RS256", typ: "JWT" })}.${b64u({ iss: `https://firebaseappcheck.googleapis.com/${project}`, sub: "emulator", aud: [`projects/${project}`], iat: now, exp: now + 3600 })}.sig`;
};

/**
 * Hesap belgesini `accountOnCreate` (Auth tetikleyicisi) EŞZAMANSIZ yazar; misafir oturumu açılır açılmaz
 * `accountLink` çağrılırsa (özellikle soğuk başlangıçta) `no_account` döner. Sunucu sonucu `requestId` ile
 * önbelleğe aldığından her denemede yeni kimlik kullanılır. Profil zaten varsa (önceki test) sorun değil.
 */
async function linkWhenAccountReady(runtime: { calls: { call(n: "accountLink", d: unknown): Promise<unknown> } }, uid: string, deviceId: string, playerId: string): Promise<void> {
  const deadline = Date.now() + 30_000;
  for (let attempt = 1; ; attempt++) {
    try {
      // Ortak tel sözleşmesi (`@minik/schema` sync-wire): sunucu ve istemci aynı şemayı kullanır.
      const request: AccountLinkRequest = {
        requestId: `emu-onboard-${uid}-${attempt}`,
        playerId,
        deviceId,
        profile: { ageBand: "adult", nick: { adjId: "nick.adj.parlak_01", nounId: "nick.noun.kedi_01" }, emblem: [0, 0, 0] },
      };
      const res = AccountLinkResponse.parse(await runtime.calls.call("accountLink", request));
      // Her koşu yeni `uid` + yeni `playerId` kullanır: kimlik çakışması (`rekeyed`) olmamalı.
      if (res.rekeyed || res.playerId !== playerId) throw new Error(`beklenmeyen kimlik çakışması: ${res.playerId}`);
      return;
    } catch (e) {
      // PortError: `code` = "functions/failed-precondition", `message` = "<sunucu kodu> [400]".
      const reason = e instanceof Error ? (e.message.split(" ")[0] ?? "") : "";
      if (reason !== "no_account" || Date.now() > deadline) throw e;
      await new Promise((r) => setTimeout(r, 250));
    }
  }
}

/**
 * Emülatörde ebeveyn onayı akışının sunucu tarafını kurar: misafir oturumu -> profil (`accountLink`, yeni profil alanlarıyla) -> onay (HMAC imzalı webhook, test gizli değeri) -> aktif profil talepleri -> belirteç yenileme.
 * Üretimde bu adımları ebeveyn kimlik bağlama + onay sağlayıcısı yürütür; sözleşme yalnızca senkron yüzeyini sınar.
 */
async function onboard(runtime: Awaited<ReturnType<typeof import("./runtime").createFirebaseRuntime>>, host: string, project: string, playerId: string): Promise<void> {
  const { createHmac } = await import("node:crypto");
  const uid = await runtime.auth.ensureGuest();
  await linkWhenAccountReady(runtime, uid, DEVICE_ONBOARD, playerId);
  const body = JSON.stringify({ uid, playerId, features: { cloudSave: true, friends: true, stickers: true, publish: false }, method: "test", policyVersion: "1" });
  const mac = createHmac("sha256", process.env["MINIK_TEST_CONSENT_SECRET"] ?? "test-webhook").update(body).digest("hex");
  const res = await fetch(`http://${host}:5001/${project}/europe-west1/consentWebhook`, { method: "POST", headers: { "content-type": "application/json", "x-minik-signature": mac }, body });
  if (!res.ok) throw new Error(`consent webhook ${res.status}`);
  await runtime.calls.call("profileActivate", { playerId });
  await runtime.auth.refreshToken?.();
}

syncBackendContract(
  "Firebase uygulaması / emülatör",
  async () => {
    // SDK yalnızca emülatör koşusunda yüklenir.
    const { createFirebaseRuntime } = await import("./runtime");
    const host = process.env["MINIK_FIREBASE_EMULATOR_HOST"] ?? "127.0.0.1";
    const project = process.env["MINIK_FIREBASE_PROJECT"] ?? "demo-minik";
    const runtime = createFirebaseRuntime({
      firebase: { apiKey: "emulator", authDomain: "localhost", projectId: project, storageBucket: `${project}.appspot.com`, appId: "emulator" },
      // Node'da DOM yok: reCAPTCHA/debug sağlayıcısı çalışmaz. Emülatör imzayı doğrulamaz; JWT biçimli sahte belirteç yeter.
      appCheck: { provider: "custom", getToken: async () => ({ token: fakeAppCheckToken(project), expireTimeMillis: Date.now() + 3_600_000 }) },
      emulator: { host },
    });
    // Her test yeni kimlikle başlar: emülatör sunucu durumu testler arasında sızmaz (yeni misafir `uid` + yeni `playerId`).
    const playerId = randomUUID();
    // SDK uygulaması ad ile paylaşılır (oturum kalıcı); her test yeni misafir `uid` ile başlar (hesap başına profil sınırı, idempotency).
    await runtime.auth.signOut();
    await onboard(runtime, host, project, playerId);
    const consent = granted();
    const h: BackendHarness = {
      playerId,
      attach(_id, device, env) {
        return new FirebaseSyncService({ runtime, consent, device, content: env.content, contentVersion: env.contentVersion });
      },
      dispose: () => runtime.dispose(),
    };
    return h;
  },
  { skip: !EMU },
);
