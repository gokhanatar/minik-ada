import { parseAudienceMode, type AudienceMode } from "@minik/schema";
import type { FirebaseRuntimeConfig } from "../../../../../packages/services-firebase/src/config";

/**
 * Firebase configuration from build variables. null if incomplete (the online layer is not set up).
 * Only TYPES are imported (erased); code that connects to the SDK is loaded dynamically in `compose.ts`.
 * The web configuration is not secret; protection lies in Security Rules + App Check (docs/40 §3.9).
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
  // On the emulator a local fake token (never hits the network); in a real project the reCAPTCHA Enterprise key is MANDATORY.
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
 * Emulator ONLY: an unsigned, JWT-shaped App Check token that never hits the network (the emulator does not verify the signature, it only requires
 * the token to be present). Never used in a real project (`readFirebaseConfig` picks it only when `VITE_FIREBASE_EMULATOR=1`); the real App Check
 * debug provider would hit the external network, and e2e must make zero external requests.
 */
export function emulatorAppCheckToken(projectId: string, nowMs: number): { token: string; expireTimeMillis: number } {
  const now = Math.floor(nowMs / 1000);
  const token = `${b64url({ alg: "RS256", typ: "JWT" })}.${b64url({ iss: `https://firebaseappcheck.googleapis.com/${projectId}`, sub: "emulator", aud: [`projects/${projectId}`], iat: now, exp: now + 3600 })}.sig`;
  return { token, expireTimeMillis: nowMs + 3_600_000 };
}

export const cdnBase = (env: BuildEnv): string => s(env["VITE_CONTENT_CDN"]).replace(/\/+$/, "");

/**
 * Audience mode (ADR 0010): `VITE_AUDIENCE_MODE` = "mixed" (default) | "kids" (Kids Category: the age screen is skipped, under-13
 * rules for everyone). Parsing lives in one place (`parseAudienceMode`, same as the server's `MINIK_AUDIENCE_MODE`); an unrecognized value means `kids`.
 */
export const readAudienceMode = (env: BuildEnv): AudienceMode => parseAudienceMode(env["VITE_AUDIENCE_MODE"]);
