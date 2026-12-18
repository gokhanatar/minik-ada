# ADR 0005 — Capacitor native projects (iOS SPM, Android), native plugins and versioning rule

- Status: accepted
- Date: 2026-10-03
- Work package: docs/66 İP-15 Native

## Context

`apps/game` is packaged for iOS and Android with Capacitor 8. Two thin custom plugins live under `packages/platform/native/{ios,android}`: `MinikStorage` (ADR 0004) and `MinikIap` (StoreKit 2 / Play Billing 8, docs/42 §3.5). Sharing and haptics use stock plugins (`@capacitor/share`, `@capacitor/filesystem`, `@capacitor/haptics`; plan §7 technology table). The permission list, backup scope (docs/39 §3.12, docs/41 §3.8) and version numbering (docs/64 O-13) are fixed in this work package.

## Decisions

1. **Project generation.** Generated with `npx cap add ios` and `npx cap add android`; iOS dependencies via **Swift Package Manager** (no CocoaPods). App ID `com.minikada.game` (already defined in `apps/game/capacitor.config.ts`; the plan/docs specify no other ID). `Package.swift` belongs to the Capacitor CLI and points at the plugin paths in the pnpm store; on the Mac, `pnpm install` + `pnpm cap:sync` rewrite it.
2. **Native plugins are not copied.** The source stays in one place (`packages/platform/native/*`):
   - Android: `app/build.gradle` `sourceSets.main.java.srcDirs += '../../../../packages/platform/native/android'`; the Kotlin plugin (`org.jetbrains.kotlin.android` 2.2.20, JVM 21) and `com.android.billingclient:billing:8.0.0`. Registration happens in `MainActivity.onCreate` via `registerPlugin(...)`, before `super.onCreate`.
   - iOS: the `MinikNative` group in the Xcode project points at the same directory (file reference, no copy); it is compiled in the App target's Sources phase. Registration happens in `MainViewController.capacitorDidLoad()` via `bridge?.registerPluginInstance(...)`; `Main.storyboard` uses this class. In SPM projects, local plugins are not picked up by the Capacitor CLI scan, so this manual registration is mandatory.
3. **Permissions.** The merged Android manifest contains only `INTERNET`, `com.android.vending.BILLING`, `VIBRATE`. Permissions that libraries may inject (`ACCESS_NETWORK_STATE`, storage, `AD_ID`, etc.) are removed with `tools:node="remove"`. The single exemption is androidx.core's app-specific signature permission `com.minikada.game.DYNAMIC_RECEIVER_NOT_EXPORTED_PERMISSION`: it is not shown to the user and grants no access to other apps; removing it breaks non-exported broadcast receivers on API < 33. `apps/game/scripts/check-android-permissions.mjs` checks this at the end of every `android:debug`. iOS: only `NSPhotoLibraryAddUsageDescription` (Turkish; photo mode saving to the gallery), `ITSAppUsesNonExemptEncryption=false`, `UIFileSharingEnabled=false` (docs/41 §3.8: `Documents/` is not visible).
4. **Backup scope.**
   - Android: `allowBackup=true`; `dataExtractionRules` (12+) and `fullBackupContent` (11-) define the same set: only `files/minik/osbackup/` and `files/minik/meta.json` are included. Everything not included (slot0/, media/, cache/, diag/, tmp/, device/, the app cache directory, WebView data) stays out of backups.
   - iOS: the save root is `Library/Application Support/minik/` (backed up by default). The `cache`, `diag`, `device`, `tmp`, `media/album`, `slot0/corrupt`, `slot0/safety` directories get `isExcludedFromBackup`; the plugin rewrites the attribute on existing directories on every launch (`load()`), since it is lost when a directory is recreated (docs/41 §3.8).
5. **Sharing.** `NativeShare` (`packages/platform/src/capacitor/native-share.ts`) expects the stock plugins by name; the image is written under `CACHE/share/`, and `FileProvider` exposes only `cache-path share/` (no external storage path).
6. **Haptics.** `packages/platform/src/haptics.ts`: pattern = `[pulse, pause ms, pulse, ...]` (docs/19 §3.10); `HapticsPlayer` handles the setting (off / light / full), rate limiting (20 pulses/s, selection tick 12/s) and swallowing errors. Backends: web `navigator.vibrate` (duration array in a single call), native `NativeHaptics` (`@capacitor/haptics` by name; iOS impact/notification/selection generators).
7. **Icon and splash screen.** `tools/icon-forge/src/app-icon.ts` builds the island emblem in the icon-forge geometry language (48-unit grid, island + house motifs, palette) and renders every size with resvg: iOS 1024 icon + 2732 splash; Android legacy / round / adaptive foreground (5 densities) + 11 splash images + background colors. Command: `pnpm --filter @minik/icon-forge app-icon`. Source SVG: `apps/game/native-assets/app-emblem.svg`.
8. **StoreKit configuration.** `apps/game/scripts/gen-storekit.mjs` generates `apps/game/ios/App/App/Minik.storekit` from the `packages/content/defs/iap/*.json` definitions (`productId`, `type`, `priceTier`, `familyShareable`) and the names in `locales/tr/content.json`; prices follow the docs/25 tier table (K1..K7, TRY), storefront `TUR`. The shared `App` scheme references this file as the StoreKit configuration in its Run action.

### Version number rule (docs/64 O-13)

Single source: `apps/game/package.json`:

| Field | Meaning | Example |
|---|---|---|
| `version` | marketing version `MAJOR.MINOR.PATCH` (MINOR, PATCH 0..99) | `1.0.0` |
| `buildSeq` | which store upload of the same version this is (0..99) | `0` |
| build number | `MAJOR*1000000 + MINOR*10000 + PATCH*100 + buildSeq` | `1000000` |

- Android `versionName = version`, `versionCode = build number` (Gradle computes it at build time).
- iOS `MARKETING_VERSION = version`, `CURRENT_PROJECT_VERSION = build number` (`scripts/native-version.mjs`, run inside `cap:sync`).
- Same number on both stores. Store rejection / re-upload: only `buildSeq` +1. New version: `version` goes up and `buildSeq` resets to 0. The number always increases monotonically; Play's upper limit (2 100 000 000) is enough up to MAJOR 2099.

## Verification

- Windows: `pnpm --filter @minik/game android:debug` -> `cap sync` + `gradlew assembleDebug` succeeded + permission check passed (`INTERNET, VIBRATE, BILLING` + the exempt signature permission).
- iOS cannot be built on Windows: Mac steps in `docs/store/ios-build-mac.md`.

## Consequences

- Positive: plugin source lives in one place; the permission list is guarded by a build gate; the version flows from one file to both stores.
- Negative: the iOS project contains a hand-edited `project.pbxproj` (group + 3 Swift files + `.storekit`); on the first Mac open, confirm that Xcode finds the files. `Package.swift` may be rewritten per machine (it is a CLI file).

## Affected documents

docs/39 §3.12, docs/41 §3.8, docs/19 §3.10, docs/25 (price tiers), docs/64 O-13, docs/66 İP-15.
