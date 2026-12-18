/**
 * Firebase configuration. Values are read from build variables (`VITE_FIREBASE_*`) in `apps/game/src/features/online`;
 * this package knows nothing about the environment. Contains no secret keys (the web config is not secret; protection
 * lives in Security Rules + App Check, docs/40 §3.9).
 */

export interface FirebaseWebConfig {
  apiKey: string;
  authDomain: string;
  projectId: string;
  storageBucket: string;
  messagingSenderId?: string;
  appId: string;
}

/** Option to connect to the emulator: if given, real Firebase is never contacted. */
export interface EmulatorOptions {
  host?: string;
  authPort?: number;
  firestorePort?: number;
  storagePort?: number;
  functionsPort?: number;
}

export type AppCheckConfig =
  /** Web: reCAPTCHA Enterprise. */
  | { provider: "recaptcha_enterprise"; siteKey: string }
  /** Native: the iOS App Attest / Android Play Integrity token comes from the plugin. */
  | { provider: "custom"; getToken: () => Promise<{ token: string; expireTimeMillis: number }> }
  /** Emulator/development only: debug token. */
  | { provider: "debug"; token?: string };

export interface FirebaseRuntimeConfig {
  firebase: FirebaseWebConfig;
  /** Required: no connection is made without App Check (docs/40 §3.10). `debug` is enough in the emulator. */
  appCheck: AppCheckConfig;
  /** Functions region (EU). */
  region?: string;
  emulator?: EmulatorOptions;
  /**
   * SDK app name. Default: `minik-emulator` in the emulator, otherwise `[DEFAULT]`. A different name is given for
   * multiple sessions in one process (e.g. contract tests that use two parent accounts).
   */
  appName?: string;
}
