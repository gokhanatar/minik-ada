import { createHmac } from "node:crypto";
import { PortError, type Runtime } from "../ports";

/**
 * Firebase emülatörü yardımcıları (yalnızca sözleşme testleri; üretim kodu değildir). Gerçek projeye bağlanılmaz:
 * proje `demo-minik`, App Check belirteci imzasız ve JWT biçimlidir (emülatör imzayı doğrulamaz).
 */

export const EMU = process.env["MINIK_FIREBASE_EMULATOR"] === "1";
export const EMU_HOST = process.env["MINIK_FIREBASE_EMULATOR_HOST"] ?? "127.0.0.1";
export const EMU_PROJECT = process.env["MINIK_FIREBASE_PROJECT"] ?? "demo-minik";

const b64u = (o: unknown): string => Buffer.from(JSON.stringify(o)).toString("base64url");
const fakeAppCheckToken = (project: string): string => {
  const now = Math.floor(Date.now() / 1000);
  return `${b64u({ alg: "RS256", typ: "JWT" })}.${b64u({ iss: `https://firebaseappcheck.googleapis.com/${project}`, sub: "emulator", aud: [`projects/${project}`], iat: now, exp: now + 3600 })}.sig`;
};

let appN = 0;

/** Her çağrı yeni, ayrı oturumlu bir SDK uygulaması (yeni misafir `uid`) üretir. */
export async function createEmulatorRuntime(): Promise<Awaited<ReturnType<typeof import("../runtime").createFirebaseRuntime>>> {
  const { createFirebaseRuntime } = await import("../runtime");
  return createFirebaseRuntime({
    firebase: { apiKey: "emulator", authDomain: "localhost", projectId: EMU_PROJECT, storageBucket: `${EMU_PROJECT}.appspot.com`, appId: "emulator" },
    appCheck: { provider: "custom", getToken: async () => ({ token: fakeAppCheckToken(EMU_PROJECT), expireTimeMillis: Date.now() + 3_600_000 }) },
    emulator: { host: EMU_HOST },
    appName: `minik-contract-${process.pid}-${++appN}`,
  });
}

/** Onay sağlayıcısı (VPC) webhook'u (HMAC imzalı; test gizli değeri). `sessionId`/`outcome` sağlayıcı olayını taklit eder. */
export async function grantConsentViaWebhook(body: { uid: string; playerId: string; features: Record<string, boolean>; sessionId?: string; outcome?: "approved" | "denied" }): Promise<void> {
  const payload = JSON.stringify({ ...body, method: "test", policyVersion: "1" });
  const mac = createHmac("sha256", process.env["MINIK_TEST_CONSENT_SECRET"] ?? "test-webhook").update(payload).digest("hex");
  const res = await fetch(`http://${EMU_HOST}:5001/${EMU_PROJECT}/europe-west1/consentWebhook`, { method: "POST", headers: { "content-type": "application/json", "x-minik-signature": mac }, body: payload });
  if (!res.ok) throw new Error(`consent webhook ${res.status}`);
}

/** Yönetici oturumu (emülatör REST, "Bearer owner" kuralları aşar; yalnızca emülatör). */
const ADMIN = { authorization: "Bearer owner" } as const;

/** Auth emülatöründe kullanıcıya özel talep yazar (ör. `{moderator:true}`); sonra istemci belirtecini yenilemelidir. */
export async function setCustomClaims(uid: string, claims: Record<string, unknown>): Promise<void> {
  const res = await fetch(`http://${EMU_HOST}:9099/identitytoolkit.googleapis.com/v1/projects/${EMU_PROJECT}/accounts:update`, {
    method: "POST",
    headers: { ...ADMIN, "content-type": "application/json" },
    body: JSON.stringify({ localId: uid, customAttributes: JSON.stringify(claims) }),
  });
  if (!res.ok) throw new Error(`custom claims ${res.status}: ${await res.text()}`);
}

/** Storage emülatöründe nesne var mı (yönetici okuması; istemci kuralları yok sayılır). */
export async function storageObjectExists(path: string): Promise<boolean> {
  const res = await fetch(`http://${EMU_HOST}:9199/storage/v1/b/${EMU_PROJECT}.appspot.com/o/${encodeURIComponent(path)}`, { headers: ADMIN });
  return res.status === 200;
}

/** Yükleme kutusundaki nesne tetikleyici tarafından işlenip silinene/taşınana kadar bekler (zaman aşımında fırlatmaz: sonuç `planList` ile okunur). */
export async function waitStorageObjectGone(path: string, timeoutMs = 30_000): Promise<boolean> {
  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    if (!(await storageObjectExists(path))) return true;
    await new Promise((r) => setTimeout(r, 150));
  }
  return false;
}

/** `PortError` -> (sınıf, neden): `code` = `functions/<sınıf>`, `message` = sunucu kodu (`HttpsError.message`). */
export function splitPortError(e: unknown): { http: string; reason: string } | null {
  if (!(e instanceof PortError)) return null;
  return { http: e.code.replace(/^functions\//, ""), reason: e.message.split(" ")[0] ?? "" };
}

export type { Runtime };
