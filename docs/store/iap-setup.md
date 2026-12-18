# Wiring up in-app purchases (App Store + Google Play)

> Scope: 1.0, 10 non-consumable (one-time) products. You hold the real accounts; no key is ever written to the repository. Technical background: docs/42 §3.5, docs/25 §3.7. Mac build: `ios-build-mac.md`. Android: `android-phone.md`.

## 1. Product list (same ID in both stores)

ID = content ID (`iap.<type>.<name>_nn`). The list comes from content (`packages/content/defs/iap/`); if it changes, run `pnpm content:build` and `node apps/game/scripts/gen-storekit.mjs`, then update this table. IDs are never reused.

| Product ID | Name (tr) | Price tier |
|---|---|---|
| `iap.deco.evening_lights_01` | Akşam ışıkları ("Evening lights") | K4 (79,99 TL) |
| `iap.deco.garden_party_01` | Bahçe partisi ("Garden party") | K4 (79,99 TL) |
| `iap.deco.seaside_01` | Deniz kenarı ("Seaside") | K4 (79,99 TL) |
| `iap.outfit.explorer_01` | Kaşif kıyafeti ("Explorer outfit") | K2 (49,99 TL) |
| `iap.outfit.gardener_01` | Bahçıvan kıyafeti ("Gardener outfit") | K2 (49,99 TL) |
| `iap.outfit.starry_01` | Yıldızlı kıyafet ("Starry outfit") | K2 (49,99 TL) |
| `iap.pack.founder_01` | Kurucu paketi ("Founder's Pack") | K6 (149,99 TL) |
| `iap.parts.arches_01` | Kemer parçaları ("Arch pieces") | K3 (59,99 TL) |
| `iap.skin.pastel_town_01` | Pastel kasaba ("Pastel town") | K3 (59,99 TL) |
| `iap.skin.wood_cabin_01` | Ahşap kulübe ("Wooden cabin") | K3 (59,99 TL) |

The app ID is `com.minikada.game` in both stores. Names and descriptions live in `locales/tr/content.json` (`item.<id>.name` / `.desc`).

## 2. App Store Connect

1. **Agreements**: Business -> Agreements, Tax, and Banking -> the **Paid Apps** agreement must be signed, and banking and tax information must be complete. Otherwise products do not load, not even in the sandbox.
2. **App**: Apps -> + -> New App, bundle ID `com.minikada.game`.
3. **Products**: app -> Monetization -> In-App Purchases -> + -> type **Non-Consumable**. Repeat for all 10 products:
   - Reference Name: the content ID; **Product ID: the ID from the table** (exact match).
   - Price: the TL price closest to the tier in the table (Türkiye primary storefront).
   - **Family Sharing**: on (`familyShareable: true` in content).
   - Localization (Turkish): display name and description from `content.json`.
   - Review Screenshot: a capture of the shop screen (keep the parent gate visible, for privacy).
4. Product status must be **Ready to Submit**; for the first release, products are submitted for review together with the app version.
5. **Sandbox test account**: Users and Access -> Sandbox -> Test Accounts -> + (a new email that is not a real Apple ID). On the device: Settings -> App Store -> **Sandbox Account**.

### Local testing in Xcode (StoreKit configuration)

- The scheme default is **`Minik.storekit`**: 10 products, no errors, Ask to Buy off. Regenerate with `node apps/game/scripts/gen-storekit.mjs` (it generates both files).
- For Ask to Buy and error testing, use **`Minik-Test.storekit`**: the same products, **Ask to Buy on** (`_askToBuyEnabled`), with the error-injection list ready (Load Products, Purchase, Verification, App Store Sync ...; all start off).
  1. Xcode: Product -> Scheme -> Edit Scheme -> Run -> Options -> **StoreKit Configuration** -> select `Minik-Test.storekit`.
  2. To test errors, open the file in Xcode: Editor -> **Enable StoreKit Errors** (or use Debug -> StoreKit -> Manage Transactions for refunds and pending approvals).
  3. When done, switch the scheme back to `Minik.storekit`. The change is written to the scheme file (`xcshareddata`); **do not commit it**.
- Local testing does not use the real store; for sandbox and TestFlight, StoreKit Configuration in the scheme must be **None**.
- The **In-App Purchase** capability is declared on the app target (`project.pbxproj`, SystemCapabilities). No entitlements file is needed.

### TestFlight

1. Xcode: Product -> Archive -> Distribute App -> App Store Connect -> Upload.
2. TestFlight -> internal test group -> add the build. On the test device, the TestFlight build takes payment through the **sandbox** (no real money is charged).
3. Check: purchase (parent gate question), cancel, Ask to Buy (Family Sharing with a child account), refund (cancel the transaction on the Sandbox test account via Settings -> App Store -> Sandbox Account -> Manage), "Satın alımları geri yükle" ("Restore purchases").

## 3. Google Play Console

1. **App**: Create app (`com.minikada.game`), free app. The **payments profile** must be complete.
2. **Products**: Monetize -> Products -> **In-app products** -> Create product. For all 10 products: **Product ID = the ID from the table** (exact match), name, description (`content.json`), default TL price, status **Active**. Products are one-time (non-consumable); the app never calls `consume`.
3. **License test accounts**: Play Console -> Setup -> **License testing** -> add the test emails, "License response" = RESPOND_NORMALLY. The same Google account must be signed in to the Play Store on the device. Test purchases are free and can be cancelled after 5 min (refund scenario).
4. **Public key**: Monetize -> **Monetization setup** (formerly the "Licensing" tab) -> copy the **Licensing -> Base64-encoded RSA public key** value.
   - **Do not write the key to the repo.** The build reads it in this order: environment variable `MINIK_PLAY_PUBLIC_KEY`, `apps/game/android/local.properties` (not tracked by git), `~/.gradle/gradle.properties` (user folder).
   - Example: `echo 'MINIK_PLAY_PUBLIC_KEY=MIIBIjANBgkq...' >> ~/.gradle/gradle.properties` or `export MINIK_PLAY_PUBLIC_KEY=...`.
   - **If the key is missing in a release build**, Gradle prints a warning and purchases cannot be verified: even if the player pays, the content is not delivered (`unverified`). If the key is missing in a debug build, only the package name is checked and a warning is logged.
5. **Internal testing track**: Testing -> Internal testing -> new release -> upload a signed AAB (`./gradlew bundleRelease`, with the key defined) -> add the test emails -> open the opt-in link.
6. **Billing works only in a build installed from Play.** In an APK/AAB installed with `adb install`, products do not load (`BILLING_UNAVAILABLE`/`ITEM_UNAVAILABLE`). Install from the internal testing track; the version code must be equal to or higher than the latest code on Play. After the first release, products can take a few hours to appear.
7. Acknowledge: the app acknowledges after delivery; a purchase not acknowledged within 3 days is refunded automatically (the app retries on every launch).

## 4. Kids category notes (Kids / Families)

- Every purchase requires the **parent gate** (a multiplication question in words, single-use token); without the gate, the store sheet never opens. 30 s cooldown after three wrong answers.
- **Monthly spending limit** in the parent area (default 250 TL, 0 = off); once the limit is reached, the button is disabled.
- **No** shop button in the HUD, no countdowns, no "last chance", no scarcity pressure, no struck-through prices (docs/25 §3.10). The price is the store's localized string.
- No ads and no third-party SDKs; payment details never reach the app. Apple 1.3 / 5.1.4 and the Google Families policy: `docs/store/kids-families-checklist.md`.
- To add to the review notes: where the parent gate is, the sandbox purchase steps, where the "Satın alımları geri yükle" ("Restore purchases") button is (`docs/store/review-notes.md`).

## 5. Local (store-less) testing

Web/development: `?iapdev=1` enables a fake store; state stays in the browser. Error injection is in the store panel (developer build). End to end: `cd apps/game && npx playwright test e2e/store.spec.ts`.

## 6. Warning: native code not yet compiled

`MinikIapPlugin.kt` and `MinikIapPlugin.swift` were not compiled in the cloud (no SDK or Xcode). If the first Mac/Android build fails to compile, check these two files and `build.gradle` (BuildConfig field) first.
