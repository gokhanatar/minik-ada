/**
 * Firebase yapılandırması. Değerler derleme değişkenlerinden (`VITE_FIREBASE_*`) `apps/game/src/features/online`
 * içinde okunur; bu paket ortam bilmez. Gizli anahtar içermez (web yapılandırması gizli değildir; koruma
 * Güvenlik Kuralları + App Check içindedir, docs/40 §3.9).
 */

export interface FirebaseWebConfig {
  apiKey: string;
  authDomain: string;
  projectId: string;
  storageBucket: string;
  messagingSenderId?: string;
  appId: string;
}

/** Emülatöre bağlanma seçeneği: verilirse gerçek Firebase'e hiç bağlanılmaz. */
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
  /** Yerel: iOS App Attest / Android Play Integrity belirteci eklentiden gelir. */
  | { provider: "custom"; getToken: () => Promise<{ token: string; expireTimeMillis: number }> }
  /** Yalnızca emülatör/geliştirme: hata ayıklama belirteci. */
  | { provider: "debug"; token?: string };

export interface FirebaseRuntimeConfig {
  firebase: FirebaseWebConfig;
  /** Zorunlu: App Check olmadan bağlantı kurulmaz (docs/40 §3.10). Emülatörde `debug` yeterli. */
  appCheck: AppCheckConfig;
  /** Functions bölgesi (AB). */
  region?: string;
  emulator?: EmulatorOptions;
  /**
   * SDK uygulama adı. Varsayılan: emülatörde `minik-emulator`, aksi `[DEFAULT]`. Aynı süreçte birden çok oturum
   * (ör. iki ebeveyn hesabı kullanan sözleşme testleri) için farklı ad verilir.
   */
  appName?: string;
}
