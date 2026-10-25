# @minik/server

Minik 1.5+ Firebase arka ucu: guvenlik kurallari, Cloud Functions, emulator testleri. Karar kaydi: `docs/adr/0008-backend-firebase.md`.

**Bu paket kullanilmiyor ve DEPLOY EDILMEYECEK.** 1.0 tamamen cevrimdisidir. `apps/game` bu pakete bagimli olamaz (`pnpm lint`).

## Duzen

| Yol | Icerik |
|---|---|
| `firestore.rules`, `storage.rules`, `firestore.indexes.json` | Guvenlik Kurallari ve dizinler; `firestore.indexes.json` `fieldOverrides[].ttl` = Firestore TTL ilkeleri (`expireAt`) |
| `storage-lifecycle.json` | Storage yasam dongusu (saklama YEDEK agi); kovaya elle uygulanir, deploy ETMEZ |
| `firebase.json`, `.firebaserc` | emulator yapilandirmasi; yer tutucu projeler `minik-dev` / `minik-prod` |
| `src/pure/` | saf mantik: dogrulayicilar, makulluk, moderasyon, hiz siniri, silme bildirimi |
| `src/handlers/` | Functions is mantigi (Firebase'siz, `ports.ts` uzerinden) |
| `src/adapters/` | Firestore/Storage, App Store, Google Play baglayicilari |
| `src/functions/index.ts` | Cloud Functions baglayicisi (tetikleyici/cagrilabilir tanimlari) |
| `functions/` | dagitim paketi (`package.json`; `lib/` ve `content-pack.json` derlemede uretilir) |
| `emulator-tests/` | Kural testleri (emulator gerekir; kok `vitest` icermez) |

## Komutlar

```
pnpm --filter @minik/server typecheck
npx vitest run apps/server              # saf testler (emulatorsuz)
pnpm --filter @minik/server build:functions   # content-pack.json + functions/lib/index.js (esbuild)
pnpm --filter @minik/server test:emulator     # Firestore+Storage emulatoru ile kural testleri + saklama (zaman ilerletmeli) testi (Java 21+)
pnpm --filter @minik/server emulators         # emulator suite'i elle baslat
```

Java 21+ gerekir; yoksa `D:\install\android-studio\jbr` denenir. Emulator testleri proje kimligi `minik-test` ile yalnizca emulatore baglanir.

## Deploy ADIMLARI (yazili, YAPILMAYACAK)

Yalnizca 1.5 acilisinda, urun sahibi onayiyla:

1. Firebase projeleri olustur (`minik-dev`, sonra `minik-prod`); `.firebaserc` kimliklerini gercekleriyle degistir. Bolge: AB.
2. Authentication: anonim + Apple + Google + e-posta baglantisi. Moderator hesabina `{ moderator: true }` ozel talebi ver (yalnizca konsol/Admin SDK).
3. Firestore (native, AB) ve Storage olustur. **App Check**: iOS App Attest, Android Play Integrity; Firestore, Storage ve Functions icin **zorunlu kip** ac (kural dilinde `request.app` yok; sadece konsol ayari uygular).
4. Secret/parametre degerlerini gir: `MINIK_BUNDLE_ID`, `MINIK_ANDROID_PACKAGE`, `MINIK_APPLE_ISSUER_ID`, `MINIK_APPLE_KEY_ID`, `MINIK_APPLE_ROOT_SHA256` (Apple Root CA G3 parmak izi), `MINIK_APPLE_ENV`, `MINIK_SERVER_APP_VERSION`; secret: `MINIK_APPLE_PRIVATE_KEY`, `MINIK_CONSENT_WEBHOOK_SECRET`, `MINIK_DELETE_LINK_SECRET`. Play: Functions hizmet hesabini Play Console'a "Finansal veriler" yetkisiyle ekle; Pub/Sub konusu `minik-play-rtdn`; App Store Connect sunucu bildirimi adresi `appleNotification`.
5. `pnpm --filter @minik/server build:functions`.
6. `firebase deploy --only firestore:rules,firestore:indexes,storage --project minik-dev` ve emulator testlerinin yesil oldugunu dogrula; sonra `--only functions`.
7. Zamanlanmis isler (`cleanupDaily`, `processDeletionsHourly`) ve bolge/maliyet alarmlarini (docs/40 s3.11) dogrula. Firestore PITR/yedek saklamasini silme penceresiyle (en gec 60 gun) uyumlu ayarla. Saklama yedek aglari (U-03, docs/33 s3.11.1): `firestore:indexes` TTL ilkelerini de uygular (`expireAt`); Storage yasam dongusu: `gcloud storage buckets update gs://<kova> --lifecycle-file=apps/server/storage-lifecycle.json` (`matchesPattern` RE2 destegi hedef surumde dogrulanir).
8. Uzaktan yapilandirma: `config/flags` belgesini yaz (`online.enabled` once `false`). Istemcide `online.enabled` ancak derleme zamanindan acik bayraklari acar.
9. Hosting: `hosting/` yalnizca yer tutucudur; icerik paketleri `content/{surum}/manifest.json` + `packs/{hash}.pack` altina yuklenir.

## Guvenlik notlari

- Hicbir anahtar/sir depoda yok; hepsi parametre/secret.
- Yeni koleksiyon: `firestore.rules`a ekle, `src/pure/deletion.ts` `COLLECTION_POLICY`ye ekle (yoksa `adapters-rules.test.ts` kirilir), emulator testine bir ret + bir izin yaz.
