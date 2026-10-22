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

/** testkit/content-fixture `TEST_PLAYER` ile aynı (sözleşme cihazları bu kimlikle profil kurar). */
const TEST_PLAYER = "5b1c2a9e-0f3d-4a7b-9c11-2e8f6d4a1b70";
const EMU = process.env["MINIK_FIREBASE_EMULATOR"] === "1";

/** Emülatör için imzasız, JWT biçimli App Check belirteci (emülatör imzayı doğrulamaz; `req.app` dolar). */
const b64u = (o: unknown): string => Buffer.from(JSON.stringify(o)).toString("base64url");
const fakeAppCheckToken = (project: string): string => {
  const now = Math.floor(Date.now() / 1000);
  return `${b64u({ alg: "RS256", typ: "JWT" })}.${b64u({ iss: `https://firebaseappcheck.googleapis.com/${project}`, sub: "emulator", aud: [`projects/${project}`], iat: now, exp: now + 3600 })}.sig`;
};

/**
 * Emülatörde ebeveyn onayı akışının sunucu tarafını kurar: misafir oturumu -> profil (`accountLink` =
 * profileCreate) -> onay (HMAC imzalı webhook, test gizli değeri) -> aktif profil talepleri -> belirteç yenileme.
 * Üretimde bu adımları ebeveyn kimlik bağlama + onay sağlayıcısı yürütür; sözleşme yalnızca senkron yüzeyini sınar.
 */
async function onboard(runtime: Awaited<ReturnType<typeof import("./runtime").createFirebaseRuntime>>, host: string, project: string): Promise<void> {
  const { createHmac } = await import("node:crypto");
  const { getAuth } = await import("firebase/auth");
  const uid = await runtime.auth.ensureGuest();
  await runtime.calls.call("accountLink", { requestId: "emu-onboard-1", playerId: TEST_PLAYER, ageBand: "adult", nick: { adjId: "nick.adj.parlak_01", nounId: "nick.noun.kedi_01" }, emblem: [0, 0, 0] });
  const body = JSON.stringify({ uid, playerId: TEST_PLAYER, features: { cloudSave: true, friends: true, stickers: true, publish: false }, method: "test", policyVersion: "1" });
  const mac = createHmac("sha256", process.env["MINIK_TEST_CONSENT_SECRET"] ?? "test-webhook").update(body).digest("hex");
  const res = await fetch(`http://${host}:5001/${project}/europe-west1/consentWebhook`, { method: "POST", headers: { "content-type": "application/json", "x-minik-signature": mac }, body });
  if (!res.ok) throw new Error(`consent webhook ${res.status}`);
  // `profileActivate` istemci CallableName listesinde yok (açık boşluk): sözleşme yalnızca burada çağırır.
  await runtime.calls.call("profileActivate" as Parameters<typeof runtime.calls.call>[0], { playerId: TEST_PLAYER });
  await getAuth(runtime.app).currentUser?.getIdToken(true);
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
    await onboard(runtime, host, project);
    const consent = granted();
    const h: BackendHarness = {
      attach(_id, device, env) {
        return new FirebaseSyncService({ runtime, consent, device, content: env.content, contentVersion: env.contentVersion });
      },
      dispose: () => runtime.dispose(),
    };
    return h;
  },
  { skip: !EMU },
);
