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
  // Emülatörde hata ayıklama belirteci; gerçek projede reCAPTCHA Enterprise anahtarı ZORUNLU.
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
    appCheck: emulator ? { provider: "debug" } : { provider: "recaptcha_enterprise", siteKey },
    ...(s(env["VITE_FIREBASE_REGION"]) ? { region: s(env["VITE_FIREBASE_REGION"]) } : {}),
    ...(emulator ? { emulator: host ? { host } : {} } : {}),
  };
}

export const cdnBase = (env: BuildEnv): string => s(env["VITE_CONTENT_CDN"]).replace(/\/+$/, "");

/**
 * Kitle kipi (ADR 0010): `VITE_AUDIENCE_MODE` = "mixed" (varsayılan) | "kids" (Kids Category: yaş ekranı atlanır, herkese 13
 * altı kuralları). Ayrıştırma tek yerdedir (`parseAudienceMode`, sunucu `MINIK_AUDIENCE_MODE` ile aynı); tanınmayan değer `kids`.
 */
export const readAudienceMode = (env: BuildEnv): AudienceMode => parseAudienceMode(env["VITE_AUDIENCE_MODE"]);
