import { randomUUID } from "node:crypto";
import { AccountLinkResponse, type AccountLinkRequest } from "@minik/schema";
import { FakeServer } from "@minik/testkit";
import { syncBackendContract, type BackendHarness } from "@minik/testkit/contract";
import { ConsentCache } from "./consent";
import { FirebaseSyncService } from "./sync";
import { FakeServerRuntime } from "./testing/fake-server-runtime";

/**
 * The same SyncService contract (testkit/contract) against the Firebase implementation.
 * 1) Always runs with the fake server adapter (protocol logic, no SDK).
 * 2) Runs against the emulator only if `MINIK_FIREBASE_EMULATOR=1` and the environment variables are set; skipped otherwise.
 *    The emulator is the local Firebase bundle where the server functions (syncBegin, onSaveUploaded, syncResolve)
 *    are deployed (docs/40 §3.12); the real project is never contacted.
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

/** Unsigned, JWT-shaped App Check token for the emulator (the emulator does not verify the signature; `req.app` is populated). */
const b64u = (o: unknown): string => Buffer.from(JSON.stringify(o)).toString("base64url");
const fakeAppCheckToken = (project: string): string => {
  const now = Math.floor(Date.now() / 1000);
  return `${b64u({ alg: "RS256", typ: "JWT" })}.${b64u({ iss: `https://firebaseappcheck.googleapis.com/${project}`, sub: "emulator", aud: [`projects/${project}`], iat: now, exp: now + 3600 })}.sig`;
};

/**
 * `accountOnCreate` (an Auth trigger) writes the account document ASYNCHRONOUSLY; if `accountLink` is called right after
 * the guest session opens (especially on a cold start), it returns `no_account`. Since the server caches results by
 * `requestId`, each attempt uses a new ID. It is fine if the profile already exists (from a previous test).
 */
async function linkWhenAccountReady(runtime: { calls: { call(n: "accountLink", d: unknown): Promise<unknown> } }, uid: string, deviceId: string, playerId: string): Promise<void> {
  const deadline = Date.now() + 30_000;
  for (let attempt = 1; ; attempt++) {
    try {
      // Shared wire contract (`@minik/schema` sync-wire): server and client use the same schema.
      const request: AccountLinkRequest = {
        requestId: `emu-onboard-${uid}-${attempt}`,
        playerId,
        deviceId,
        profile: { ageBand: "adult", nick: { adjId: "nick.adj.parlak_01", nounId: "nick.noun.kedi_01" }, emblem: [0, 0, 0] },
      };
      const res = AccountLinkResponse.parse(await runtime.calls.call("accountLink", request));
      // Every run uses a new `uid` + a new `playerId`: there must be no identity collision (`rekeyed`).
      if (res.rekeyed || res.playerId !== playerId) throw new Error(`beklenmeyen kimlik çakışması: ${res.playerId}`);
      return;
    } catch (e) {
      // PortError: `code` = "functions/failed-precondition", `message` = "<server code> [400]".
      const reason = e instanceof Error ? (e.message.split(" ")[0] ?? "") : "";
      if (reason !== "no_account" || Date.now() > deadline) throw e;
      await new Promise((r) => setTimeout(r, 250));
    }
  }
}

/**
 * Sets up the server side of the parental consent flow in the emulator: guest session -> profile (`accountLink`, with new profile fields) -> consent (HMAC-signed webhook, test secret) -> active profile claims -> token refresh.
 * In production these steps are run by parent identity linking + the consent provider; the contract only tests the sync surface.
 */
async function onboard(runtime: Awaited<ReturnType<typeof import("./runtime").createFirebaseRuntime>>, host: string, project: string, playerId: string): Promise<void> {
  const { createHmac } = await import("node:crypto");
  const uid = await runtime.auth.ensureGuest();
  await linkWhenAccountReady(runtime, uid, DEVICE_ONBOARD, playerId);
  const body = JSON.stringify({ uid, playerId, features: { cloudSave: true }, method: "test", policyVersion: "1" });
  const mac = createHmac("sha256", process.env["MINIK_TEST_CONSENT_SECRET"] ?? "test-webhook").update(body).digest("hex");
  const res = await fetch(`http://${host}:5001/${project}/europe-west1/consentWebhook`, { method: "POST", headers: { "content-type": "application/json", "x-minik-signature": mac }, body });
  if (!res.ok) throw new Error(`consent webhook ${res.status}`);
  await runtime.calls.call("profileActivate", { playerId });
  await runtime.auth.refreshToken?.();
}

syncBackendContract(
  "Firebase uygulaması / emülatör",
  async () => {
    // The SDK is loaded only for the emulator run.
    const { createFirebaseRuntime } = await import("./runtime");
    const host = process.env["MINIK_FIREBASE_EMULATOR_HOST"] ?? "127.0.0.1";
    const project = process.env["MINIK_FIREBASE_PROJECT"] ?? "demo-minik";
    const runtime = createFirebaseRuntime({
      firebase: { apiKey: "emulator", authDomain: "localhost", projectId: project, storageBucket: `${project}.appspot.com`, appId: "emulator" },
      // Node has no DOM: the reCAPTCHA/debug provider does not work. The emulator does not verify signatures; a JWT-shaped fake token is enough.
      appCheck: { provider: "custom", getToken: async () => ({ token: fakeAppCheckToken(project), expireTimeMillis: Date.now() + 3_600_000 }) },
      emulator: { host },
    });
    // Each test starts with a new identity: emulator server state does not leak between tests (new guest `uid` + new `playerId`).
    const playerId = randomUUID();
    // The SDK app is shared by name (the session persists); each test starts with a new guest `uid` (per-account profile limit, idempotency).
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
