# iOS build (Mac) — iPhone 13 mini

> Scope: 1.0. iOS cannot be built on Windows; these steps cover a development build, local StoreKit testing and installation on a device, on a Mac. Decisions: docs/adr/0005-native-projects.md.

## 1. Requirements

| Tool | Version |
|---|---|
| macOS | The minimum version Xcode requires (macOS 14.5+ for Xcode 16+) |
| Xcode | 16 or later (Capacitor 8: iOS 15+ target, Swift 5.9+). For store submission, the version Apple mandates at that time (docs/64 A-12) |
| Node | 22 LTS or later |
| pnpm | 9.15.9 (`corepack enable && corepack prepare pnpm@9.15.9 --activate`) |
| Apple developer account | team membership; a free account is enough for device installation, a paid membership is needed for the StoreKit sandbox and TestFlight |
| Device | iPhone 13 mini (iOS 17+ recommended), USB-C/Lightning cable, Settings -> Privacy & Security -> Developer Mode on |

CocoaPods is not needed (the project uses Swift Package Manager).

## 2. Prepare the repository

```sh
git clone <repo> minik && cd minik
pnpm install
pnpm content:build
cd apps/game
pnpm cap:sync          # web bundle + version number + cap sync (Package.swift is rewritten)
pnpm native:assets     # optional: regenerate .storekit and icon/splash images
npx cap open ios       # opens ios/App/App.xcodeproj in Xcode
```

On first open, Xcode downloads the SPM packages (capacitor-swift-pm 8.5.2 + local plugin packages); wait until "Package Dependencies" finishes.

## 3. Xcode settings (first time)

1. Left panel: `App` project -> `App` target -> **Signing & Capabilities**.
   - Team: the team account. Bundle Identifier: `com.minikada.game` (do not change).
   - "Automatically manage signing" on.
   - Add **+ Capability -> In-App Purchase** (StoreKit; no entitlements file is needed, but it is added for store consistency).
2. **Build Settings**: `MARKETING_VERSION` and `CURRENT_PROJECT_VERSION` are written by `pnpm cap:sync` (e.g. 1.0.0 / 1000000); do not edit them by hand, rule in ADR 0005.
3. In the project navigator, `MinikStoragePlugin.swift` and `MinikIapPlugin.swift` should appear under the **MinikNative** group (source `packages/platform/native/ios`; not a copy). If they show in red, the group path must be `../../../../packages/platform/native/ios` (File Inspector -> Location: Relative to Group).
4. **Product -> Scheme -> Edit Scheme -> Run -> Options -> StoreKit Configuration**: `Minik.storekit` must be selected (the shared scheme presets this; if it looks empty, select it manually).

## 4. Install on the device (iPhone 13 mini)

1. Connect the phone and confirm "Trust This Computer".
2. Xcode toolbar: scheme `App`, target device **iPhone 13 mini** (physical). For the simulator, the simulator of the same name can also be selected.
3. **Product -> Run** (Cmd+R). On first install, on the phone go to Settings -> General -> VPN & Device Management -> trust the developer certificate.
4. The app opens; the splash screen should show the island emblem on a cream background.

From the command line (optional):

```sh
cd apps/game/ios/App
xcodebuild -project App.xcodeproj -scheme App -configuration Debug \
  -destination 'platform=iOS,name=<device name>' -allowProvisioningUpdates build
# simulator:
xcodebuild -project App.xcodeproj -scheme App -configuration Debug \
  -destination 'platform=iOS Simulator,name=iPhone 13 mini' build
```

## 5. Checklist (on the device)

| # | Check | Expected |
|---|---|---|
| 1 | Native plugins | Safari -> Develop -> device -> in the WebView console `Capacitor.isPluginAvailable("MinikStorage")` and `("MinikIap")` -> `true` |
| 2 | Save location | Xcode -> Window -> Devices and Simulators -> download the app container: `Library/Application Support/minik/` exists; `Documents/` is empty |
| 3 | Excluded from backup | `isExcludedFromBackup` on the `cache/`, `diag/`, `device/`, `tmp/`, `media/album/`, `slot0/safety/`, `slot0/corrupt/` directories (docs/41 §3.8) |
| 4 | StoreKit local test | The store screen shows 10 products with TL prices; purchase -> parent gate -> delivery; refunds/Ask to Buy are tried via Debug -> StoreKit -> Manage Transactions |
| 5 | StoreKit sandbox | Set StoreKit Configuration to "None" in the scheme and run the same flow with a sandbox account (Settings -> App Store -> Sandbox Account); the products must be defined in App Store Connect with `iap.*` IDs |
| 6 | Sharing | In photo mode, share -> parent gate -> system share sheet; when saving to the gallery, the Turkish permission text appears |
| 7 | Haptics | Pick up / drop / invalid drop patterns are felt; skipped silently when Settings -> Sounds & Haptics -> System Haptics is off |
| 8 | Network | No requests in the network monitor (Instruments -> Network) (K0) |
| 9 | Performance | iPhone 13 mini at least 30 fps (docs/37); Xcode -> Debug Navigator |

## 6. Archive and TestFlight

1. `apps/game/package.json` -> `version` / `buildSeq` (ADR 0005 rule), then `pnpm cap:sync`.
2. Xcode: target device "Any iOS Device (arm64)" -> **Product -> Archive**.
3. Organizer -> Distribute App -> App Store Connect -> Upload.
4. In App Store Connect, the products are submitted for review together with the first release (docs/64 A-33).

## 7. Troubleshooting

| Symptom | Cause | Fix |
|---|---|---|
| `No such module 'Capacitor'` | SPM packages were not downloaded | File -> Packages -> Reset Package Caches; `pnpm cap:sync` |
| `Package.swift` paths not found | `node_modules` missing or a different version | `pnpm install` at the repo root, then `pnpm cap:sync` |
| Plugin `not implemented` | `MainViewController` is not used | `Main.storyboard` view controller class `MainViewController`, module `App` |
| Products empty | StoreKit configuration not selected / ID mismatch | Scheme -> Options -> `Minik.storekit`; `node scripts/gen-storekit.mjs` |
| Signing error | no team selected | Signing & Capabilities -> Team |
