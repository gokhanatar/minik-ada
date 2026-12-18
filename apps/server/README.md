# @minik/server

Firebase backend for Minik 1.5+: security rules, Cloud Functions, emulator tests. Decision record: `docs/adr/0008-backend-firebase.md`.

**This package is not in use and WILL NOT BE DEPLOYED.** 1.0 is fully offline. `apps/game` must not depend on this package (`pnpm lint`).

## Layout

| Path | Contents |
|---|---|
| `firestore.rules`, `storage.rules`, `firestore.indexes.json` | Security Rules and indexes; `firestore.indexes.json` `fieldOverrides[].ttl` = Firestore TTL policies (`expireAt`) |
| `storage-lifecycle.json` | Storage lifecycle (retention BACKUP safety net); applied to the bucket by hand, NOT deployed |
| `firebase.json`, `.firebaserc` | emulator configuration; placeholder projects `minik-dev` / `minik-prod` |
| `src/pure/` | pure logic: validators, plausibility checks, moderation, rate limiting, deletion notice |
| `src/handlers/` | Functions business logic (Firebase-free, via `ports.ts`) |
| `src/adapters/` | Firestore/Storage, App Store, Google Play adapters |
| `src/functions/index.ts` | Cloud Functions binding layer (trigger/callable definitions) |
| `functions/` | deployment package (`package.json`; `lib/` and `content-pack.json` are generated at build time) |
| `emulator-tests/` | Rules tests (require the emulator; not part of the root `vitest` run) |

## Commands

```
pnpm --filter @minik/server typecheck
npx vitest run apps/server              # pure tests (no emulator)
pnpm --filter @minik/server build:functions   # content-pack.json + functions/lib/index.js (esbuild)
pnpm --filter @minik/server test:emulator     # rules tests + retention (time-advancing) test on the Firestore+Storage emulator (Java 21+)
pnpm --filter @minik/server emulators         # start the emulator suite manually
```

Requires Java 21+; if it is missing, `D:\install\android-studio\jbr` is tried. Emulator tests connect only to the emulator, with project ID `minik-test`.

## Deploy STEPS (documented, NOT TO BE CARRIED OUT)

Only at the 1.5 launch, with the product owner's approval:

1. Create the Firebase projects (`minik-dev`, then `minik-prod`); replace the IDs in `.firebaserc` with the real ones. Region: EU.
2. Authentication: anonymous + Apple + Google + email link. Grant the moderator account the `{ moderator: true }` custom claim (console/Admin SDK only).
3. Create Firestore (native, EU) and Storage. **App Check**: iOS App Attest, Android Play Integrity; turn on **enforcement mode** for Firestore, Storage and Functions (the rules language has no `request.app`; only the console setting enforces it).
4. Enter the secret/parameter values: `MINIK_BUNDLE_ID`, `MINIK_ANDROID_PACKAGE`, `MINIK_APPLE_ISSUER_ID`, `MINIK_APPLE_KEY_ID`, `MINIK_APPLE_ROOT_SHA256` (Apple Root CA G3 fingerprint), `MINIK_APPLE_ENV`, `MINIK_SERVER_APP_VERSION`; secrets: `MINIK_APPLE_PRIVATE_KEY`, `MINIK_CONSENT_WEBHOOK_SECRET`, `MINIK_DELETE_LINK_SECRET`. Play: add the Functions service account to Play Console with the "Financial data" permission; Pub/Sub topic `minik-play-rtdn`; App Store Connect server notification URL `appleNotification`.
5. `pnpm --filter @minik/server build:functions`.
6. `firebase deploy --only firestore:rules,firestore:indexes,storage --project minik-dev` and confirm the emulator tests are green; then `--only functions`.
7. Verify the scheduled jobs (`cleanupDaily`, `processDeletionsHourly`) and the region/cost alerts (docs/40 s3.11). Configure Firestore PITR/backup retention to match the deletion window (60 days at most). Retention safety nets (U-03, docs/33 s3.11.1): `firestore:indexes` also applies the TTL policies (`expireAt`); Storage lifecycle: `gcloud storage buckets update gs://<bucket> --lifecycle-file=apps/server/storage-lifecycle.json` (verify `matchesPattern` RE2 support on the target version).
8. Remote config: write the `config/flags` document (`online.enabled` initially `false`). On the client, `online.enabled` can only turn on flags that are already enabled at build time.
9. Hosting: `hosting/` is only a placeholder; content packs are uploaded under `content/{surum}/manifest.json` + `packs/{hash}.pack`.

## Security notes

- No keys/secrets are in the repository; all of them are parameters/secrets.
- New collection: add it to `firestore.rules`, add it to `COLLECTION_POLICY` in `src/pure/deletion.ts` (otherwise `adapters-rules.test.ts` breaks), and write one deny + one allow test in the emulator tests.
