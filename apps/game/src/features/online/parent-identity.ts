import type { ParentIdentitySource } from "../../../../../packages/services-firebase/src/ports";

/**
 * Ebeveyn kimliği toplama (docs/40 §3.2 adım 2; `FirebaseServicesDeps.parentIdentity`). Hesap ebeveynindir; Apple / Google /
 * e-posta bağlantısı akışları YEREL EKLENTİ işidir (Capacitor eklentisi / sistem sayfası) ve bu ortamda derlenip
 * sınanamaz. Bağlama:
 *  1. Yerel eklenti varsa (`plugin`) ona devredilir.
 *  2. Yalnızca Firebase EMÜLATÖRÜNDE (`VITE_FIREBASE_EMULATOR=1`): Auth emülatörünün kabul ettiği imzasız sahte Google
 *     kimliği üretilir (gerçek kimlik bilgisi ya da gerçek sağlayıcı yok); cihaz kimliğinden türetilir, kararlıdır.
 *  3. Aksi halde `null` (kullanıcı iptal etmiş gibi): bağlama `denied` olur, oyun yerelde sürer.
 * Bu dosya SDK içermez ve yalnızca `compose.ts`'ten yüklenir.
 */

export function createParentIdentitySource(opts: { emulator: boolean; deviceId: string; plugin?: ParentIdentitySource | null }): ParentIdentitySource {
  return async (provider) => {
    if (opts.plugin) return opts.plugin(provider);
    if (!opts.emulator) return null;
    // Auth emülatörü imzasız JSON `idToken`'ı kabul eder (`sub`, `email`); gerçek Google'a gidilmez.
    const sub = `emu-${opts.deviceId.replace(/[^a-z0-9]/gi, "").slice(0, 24)}`;
    return { provider: "google", idToken: JSON.stringify({ sub, email: `${sub}@emulator.invalid`, email_verified: true }) };
  };
}
