# iOS derleme (Mac) — iPhone 13 mini

> Kapsam: 1.0. Windows'ta iOS derlenemez; bu adımlar Mac'te geliştirme derlemesi, StoreKit yerel testi ve cihaza kurulum içindir. Kararlar: docs/adr/0005-native-projeler.md.

## 1. Gerekenler

| Araç | Sürüm |
|---|---|
| macOS | Xcode'un istediği en düşük sürüm (Xcode 16+ için macOS 14.5+) |
| Xcode | 16 veya üstü (Capacitor 8: iOS 15+ hedef, Swift 5.9+). Mağaza gönderiminde Apple'ın o gün zorunlu tuttuğu sürüm (docs/64 A-12) |
| Node | 22 LTS veya üstü |
| pnpm | 9.15.9 (`corepack enable && corepack prepare pnpm@9.15.9 --activate`) |
| Apple geliştirici hesabı | ekipte üyelik; cihaz kurulumu için ücretsiz hesap da yeter, StoreKit sandbox ve TestFlight için ücretli üyelik |
| Cihaz | iPhone 13 mini (iOS 17+ önerilir), USB-C/Lightning kablo, Ayarlar -> Gizlilik ve Güvenlik -> Geliştirici Modu açık |

CocoaPods gerekmez (proje Swift Package Manager kullanır).

## 2. Depoyu hazırla

```sh
git clone <depo> minik && cd minik
pnpm install
pnpm content:build
cd apps/game
pnpm cap:sync          # web paketi + sürüm numarası + cap sync (Package.swift yeniden yazılır)
pnpm native:assets     # isteğe bağlı: .storekit ve ikon/açılış görsellerini yeniden üret
npx cap open ios       # Xcode'da ios/App/App.xcodeproj açılır
```

İlk açılışta Xcode SPM paketlerini indirir (capacitor-swift-pm 8.5.2 + yerel eklenti paketleri); "Package Dependencies" bitene kadar bekle.

## 3. Xcode ayarları (ilk kez)

1. Sol panel: `App` projesi -> `App` hedefi -> **Signing & Capabilities**.
   - Team: ekip hesabı. Bundle Identifier: `com.minikada.game` (değiştirme).
   - "Automatically manage signing" açık.
   - **+ Capability -> In-App Purchase** ekle (StoreKit; yetki dosyası gerekmez ama mağaza tutarlılığı için eklenir).
2. **Build Settings**: `MARKETING_VERSION` ve `CURRENT_PROJECT_VERSION` `pnpm cap:sync` ile yazılır (örn. 1.0.0 / 1000000); elle değiştirme, kural ADR 0005.
3. Proje gezgininde **MinikNative** grubu altında `MinikStoragePlugin.swift` ve `MinikIapPlugin.swift` görünmeli (kaynak `packages/platform/native/ios`; kopya değil). Kırmızı görünürlerse grup yolu `../../../../packages/platform/native/ios` olmalı (File Inspector -> Location: Relative to Group).
4. **Product -> Scheme -> Edit Scheme -> Run -> Options -> StoreKit Configuration**: `Minik.storekit` seçili olmalı (paylaşılan şema bunu önceden ayarlar; boş görünürse elle seç).

## 4. Cihaza kur (iPhone 13 mini)

1. Telefonu bağla, "Bu bilgisayara güven" onayla.
2. Xcode üst çubuk: şema `App`, hedef cihaz **iPhone 13 mini** (fiziksel). Simülatör için aynı adlı simülatör de seçilebilir.
3. **Product -> Run** (Cmd+R). İlk kurulumda telefonda Ayarlar -> Genel -> VPN ve Aygıt Yönetimi -> geliştirici sertifikasına güven.
4. Uygulama açılır; açılış ekranı krem zemin üstünde ada amblemi göstermelidir.

Komut satırından (isteğe bağlı):

```sh
cd apps/game/ios/App
xcodebuild -project App.xcodeproj -scheme App -configuration Debug \
  -destination 'platform=iOS,name=<cihaz adı>' -allowProvisioningUpdates build
# simülatör:
xcodebuild -project App.xcodeproj -scheme App -configuration Debug \
  -destination 'platform=iOS Simulator,name=iPhone 13 mini' build
```

## 5. Kontrol listesi (cihazda)

| # | Kontrol | Beklenen |
|---|---|---|
| 1 | Yerel eklentiler | Safari -> Geliştir -> cihaz -> WebView konsolunda `Capacitor.isPluginAvailable("MinikStorage")` ve `("MinikIap")` -> `true` |
| 2 | Kayıt konumu | Xcode -> Window -> Devices and Simulators -> uygulama kapsayıcısını indir: `Library/Application Support/minik/` var; `Documents/` boş |
| 3 | Yedek dışı | `cache/`, `diag/`, `device/`, `tmp/`, `media/album/`, `slot0/safety/`, `slot0/corrupt/` dizinlerinde `isExcludedFromBackup` (docs/41 §3.8) |
| 4 | StoreKit yerel test | Mağaza ekranında 10 ürün TL fiyatıyla görünür; satın alma -> ebeveyn kapısı -> teslim; Debug -> StoreKit -> Manage Transactions ile iade/Ask to Buy denenir |
| 5 | StoreKit sandbox | Şemada StoreKit Configuration "None" yapılıp sandbox hesabıyla (Ayarlar -> App Store -> Sandbox Hesabı) aynı akış; App Store Connect'te ürünler `iap.*` kimlikleriyle tanımlı olmalı |
| 6 | Paylaşım | Foto modunda paylaş -> ebeveyn kapısı -> sistem paylaşım sayfası; galeriye kaydetmede Türkçe izin metni görünür |
| 7 | Titreşim | Nesne al / bırak / geçersiz bırakma desenleri hissedilir; Ayarlar -> Ses ve Dokunuş -> Sistem Dokunuşları kapalıyken sessizce atlanır |
| 8 | Ağ | Ağ izleyicisinde (Instruments -> Network) istek yok (K0) |
| 9 | Performans | iPhone 13 mini en az 30 fps (docs/37); Xcode -> Debug Navigator |

## 6. Arşiv ve TestFlight

1. `apps/game/package.json` -> `version` / `buildSeq` (ADR 0005 kuralı), sonra `pnpm cap:sync`.
2. Xcode: hedef cihaz "Any iOS Device (arm64)" -> **Product -> Archive**.
3. Organizer -> Distribute App -> App Store Connect -> Upload.
4. App Store Connect'te ürünler ilk sürümle birlikte incelemeye gönderilir (docs/64 A-33).

## 7. Sorun giderme

| Belirti | Neden | Çözüm |
|---|---|---|
| `No such module 'Capacitor'` | SPM paketleri inmedi | File -> Packages -> Reset Package Caches; `pnpm cap:sync` |
| `Package.swift` yolları bulunamıyor | `node_modules` yok ya da sürüm farklı | depo kökünde `pnpm install`, sonra `pnpm cap:sync` |
| Eklenti `not implemented` | `MainViewController` kullanılmıyor | `Main.storyboard` görünüm denetleyicisi sınıfı `MainViewController`, modül `App` |
| Ürünler boş | StoreKit yapılandırması seçili değil / kimlik farklı | Şema -> Options -> `Minik.storekit`; `node scripts/gen-storekit.mjs` |
| İmzalama hatası | ekip seçili değil | Signing & Capabilities -> Team |
