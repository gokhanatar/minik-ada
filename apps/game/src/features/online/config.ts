import { parseAudienceMode, type AudienceMode } from "@minik/schema";
import type { FirebaseRuntimeConfig } from "../../../../../packages/services-firebase/src/config";

/**
 * Derleme değişkenlerinden Firebase yapılandırması. Eksikse null (çevrim içi katman kurulmaz).
 * Yalnızca TİP içe aktarılır (silinir); SDK'ya bağlanan kod `compose.ts` içinde dinamik yüklenir.
 * Web yapılandırması gizli değildir; koruma Güvenlik Kuralları + App Check'tedir (docs/40 §3.9).
 */
export type BuildEnv = Readonly<Record<string, string | boolean | undefined>>;

const s = (v: unknown): string => (typeof v === "string" ? v : "");

export function readFirebaseConfig(env: BuildEnv): FirebaseRuntimeConfig | null {
  const apiKey = s(env["VITE_FIREBASE_API_KEY"]);
  const projectId = s(env["VITE_FIREBASE_PROJECT_ID"]);
  const appId = s(env["VITE_FIREBASE_APP_ID"]);
  if (!apiKey || !projectId || !appId) return null;
  const emulator = s(env["VITE_FIREBASE_EMULATOR"]) === "1";
  const siteKey = s(env["VITE_APPCHECK_SITE_KEY"]);
  // Emülatörde yerel sahte belirteç (ağa çıkmaz); gerçek projede reCAPTCHA Enterprise anahtarı ZORUNLU.
  if (!emulator && !siteKey) return null;
  const host = s(env["VITE_FIREBASE_EMULATOR_HOST"]);
  return {
    firebase: {
      apiKey,
      authDomain: s(env["VITE_FIREBASE_AUTH_DOMAIN"]) || `${projectId}.firebaseapp.com`,
      projectId,
      storageBucket: s(env["VITE_FIREBASE_STORAGE_BUCKET"]) || `${projectId}.appspot.com`,
      appId,
    },
    appCheck: emulator ? { provider: "custom", getToken: async () => emulatorAppCheckToken(projectId, Date.now()) } : { provider: "recaptcha_enterprise", siteKey },
    ...(s(env["VITE_FIREBASE_REGION"]) ? { region: s(env["VITE_FIREBASE_REGION"]) } : {}),
    ...(emulator ? { emulator: host ? { host } : {} } : {}),
  };
}

const b64url = (o: unknown): string => btoa(JSON.stringify(o)).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");

/**
 * YALNIZCA emülatör: ağa çıkmayan, imzasız JWT biçimli App Check belirteci (emülatör imzayı doğrulamaz, yalnızca belirtecin varlığını
 * ister). Gerçek projede kullanılmaz (`readFirebaseConfig` yalnız `VITE_FIREBASE_EMULATOR=1` iken seçer); gerçek App Check
 * hata ayıklama sağlayıcısı dış ağa çıkardı, e2e'de dış istek sıfır olmalıdır.
 */
export function emulatorAppCheckToken(projectId: string, nowMs: number): { token: string; expireTimeMillis: number } {
  const now = Math.floor(nowMs / 1000);
  const token = `${b64url({ alg: "RS256", typ: "JWT" })}.${b64url({ iss: `https://firebaseappcheck.googleapis.com/${projectId}`, sub: "emulator", aud: [`projects/${projectId}`], iat: now, exp: now + 3600 })}.sig`;
  return { token, expireTimeMillis: nowMs + 3_600_000 };
}

export const cdnBase = (env: BuildEnv): string => s(env["VITE_CONTENT_CDN"]).replace(/\/+$/, "");

/**
 * Kitle kipi (ADR 0010): `VITE_AUDIENCE_MODE` = "mixed" (varsayılan) | "kids" (Kids Category: yaş ekranı atlanır, herkese 13
 * altı kuralları). Ayrıştırma tek yerdedir (`parseAudienceMode`, sunucu `MINIK_AUDIENCE_MODE` ile aynı); tanınmayan değer `kids`.
 */
export const readAudienceMode = (env: BuildEnv): AudienceMode => parseAudienceMode(env["VITE_AUDIENCE_MODE"]);
