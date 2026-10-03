# ADR 0005 — Capacitor yerel projeleri (iOS SPM, Android), yerel eklentiler ve sürüm kuralı

- Durum: kabul
- Tarih: 2026-10-03
- İş paketi: docs/66 İP-15 Native

## Bağlam

`apps/game` Capacitor 8 ile iOS ve Android'e paketlenir. `packages/platform/native/{ios,android}` altında iki ince özel eklenti vardır: `MinikStorage` (ADR 0004) ve `MinikIap` (StoreKit 2 / Play Billing 8, docs/42 §3.5). Paylaşım ve titreşim stok eklentilerle yapılır (`@capacitor/share`, `@capacitor/filesystem`, `@capacitor/haptics`; plan §7 teknoloji tablosu). İzin listesi, yedek kapsamı (docs/39 §3.12, docs/41 §3.8) ve sürüm numaralandırması (docs/64 O-13) bu iş paketinde sabitlenir.

## Kararlar

1. **Proje üretimi.** `npx cap add ios` ve `npx cap add android` ile üretildi; iOS bağımlılıkları **Swift Package Manager** (CocoaPods yok). Uygulama kimliği `com.minikada.game` (`apps/game/capacitor.config.ts` içinde önceden tanımlıydı; plan/docs başka kimlik vermez). `Package.swift` Capacitor CLI'ye aittir ve pnpm deposundaki eklenti yollarını gösterir; Mac'te `pnpm install` + `pnpm cap:sync` yeniden yazar.
2. **Yerel eklentiler kopyalanmaz.** Kaynak tek yerde (`packages/platform/native/*`) kalır:
   - Android: `app/build.gradle` `sourceSets.main.java.srcDirs += '../../../../packages/platform/native/android'`; Kotlin eklentisi (`org.jetbrains.kotlin.android` 2.2.20, JVM 21) ve `com.android.billingclient:billing:8.0.0`. Kayıt `MainActivity.onCreate` içinde `registerPlugin(...)` ile, `super.onCreate`'ten önce.
   - iOS: Xcode projesinde `MinikNative` grubu aynı dizini gösterir (dosya başvurusu, kopya yok); App hedefinin Sources aşamasında derlenir. Kayıt `MainViewController.capacitorDidLoad()` içinde `bridge?.registerPluginInstance(...)`; `Main.storyboard` bu sınıfı kullanır. SPM projelerinde yerel eklentiler Capacitor CLI taramasına girmediği için bu elle kayıt zorunludur.
3. **İzinler.** Android birleşmiş manifestinde yalnızca `INTERNET`, `com.android.vending.BILLING`, `VIBRATE`. Kütüphanelerin sokabileceği izinler (`ACCESS_NETWORK_STATE`, depolama, `AD_ID` vb.) `tools:node="remove"` ile kaldırılır. Tek muafiyet androidx.core'un uygulamaya özel imza izni `com.minikada.game.DYNAMIC_RECEIVER_NOT_EXPORTED_PERMISSION`: kullanıcıya gösterilmez, başka uygulamaya yetki vermez; kaldırılırsa API < 33'te dışa kapalı yayın alıcıları bozulur. `apps/game/scripts/check-android-permissions.mjs` her `android:debug` sonunda denetler. iOS: yalnızca `NSPhotoLibraryAddUsageDescription` (Türkçe; foto modu galeriye kaydetme), `ITSAppUsesNonExemptEncryption=false`, `UIFileSharingEnabled=false` (docs/41 §3.8: `Documents/` görünmez).
4. **Yedek kapsamı.**
   - Android: `allowBackup=true`; `dataExtractionRules` (12+) ve `fullBackupContent` (11-) aynı küme: yalnızca `files/minik/osbackup/` ve `files/minik/meta.json` dahil. Dahil edilmeyen her şey (slot0/, media/, cache/, diag/, tmp/, device/, uygulama önbellek dizini, WebView verisi) yedeğe girmez.
   - iOS: kayıt kökü `Library/Application Support/minik/` (varsayılan olarak yedeklenir). `cache`, `diag`, `device`, `tmp`, `media/album`, `slot0/corrupt`, `slot0/safety` dizinlerine `isExcludedFromBackup`; eklenti her açılışta (`load()`) var olan dizinlerde öz niteliği yeniden yazar (dizin yeniden oluşunca kaybolur, docs/41 §3.8).
5. **Paylaşım.** `NativeShare` (`packages/platform/src/capacitor/native-share.ts`) stok eklentileri adla bekler; görsel `CACHE/share/` altına yazılır, `FileProvider` yalnızca `cache-path share/` verir (dış depolama yolu yok).
6. **Titreşim.** `packages/platform/src/haptics.ts`: desen = `[darbe, bekleme ms, darbe, ...]` (docs/19 §3.10); `HapticsPlayer` ayar (kapalı / hafif / tam), hız sınırı (20 darbe/sn, seçim tıkı 12/sn) ve hata yutmayı üstlenir. Arka uçlar: web `navigator.vibrate` (tek çağrıda süre dizisi), yerel `NativeHaptics` (`@capacitor/haptics` adla; iOS darbe/bildirim/seçim üreteçleri).
7. **İkon ve açılış ekranı.** `tools/icon-forge/src/app-icon.ts` ada amblemini icon-forge geometri diliyle (48 birim ızgara, ada + ev motifleri, palet) kurar ve resvg ile bütün boyutları üretir: iOS 1024 ikon + 2732 açılış, Android eski tip / yuvarlak / uyarlanabilir ön plan (5 yoğunluk) + 11 açılış görseli + zemin renkleri. Komut: `pnpm --filter @minik/icon-forge app-icon`. Kaynak SVG `apps/game/native-assets/app-emblem.svg`.
8. **StoreKit yapılandırması.** `apps/game/scripts/gen-storekit.mjs`, `packages/content/defs/iap/*.json` tanımlarından (`productId`, `type`, `priceTier`, `familyShareable`) ve `locales/tr/content.json` adlarından `apps/game/ios/App/App/Minik.storekit` üretir; fiyatlar docs/25 kademe tablosu (K1..K7, TL), vitrin `TUR`. Paylaşılan `App` şeması bu dosyayı Run eyleminde StoreKit yapılandırması olarak gösterir.

### Sürüm numarası kuralı (docs/64 O-13)

Tek kaynak `apps/game/package.json`:

| Alan | Anlam | Örnek |
|---|---|---|
| `version` | pazarlama sürümü `MAJOR.MINOR.PATCH` (MINOR, PATCH 0..99) | `1.0.0` |
| `buildSeq` | aynı sürümün kaçıncı mağaza yüklemesi (0..99) | `0` |
| derleme numarası | `MAJOR*1000000 + MINOR*10000 + PATCH*100 + buildSeq` | `1000000` |

- Android `versionName = version`, `versionCode = derleme numarası` (Gradle derleme anında hesaplar).
- iOS `MARKETING_VERSION = version`, `CURRENT_PROJECT_VERSION = derleme numarası` (`scripts/native-version.mjs`, `cap:sync` içinde çalışır).
- İki mağazada aynı sayı. Mağaza reddi / yeniden yükleme: yalnızca `buildSeq` +1. Yeni sürüm: `version` artar, `buildSeq` 0'a döner. Sayı her zaman tekdüze artar; Play üst sınırı (2 100 000 000) MAJOR 2099'a kadar yeter.

## Doğrulama

- Windows: `pnpm --filter @minik/game android:debug` -> `cap sync` + `gradlew assembleDebug` başarılı + izin denetimi geçti (`INTERNET, VIBRATE, BILLING` + muaf imza izni).
- iOS Windows'ta derlenemez: Mac adımları `docs/store/ios-derleme-mac.md`.

## Sonuçlar

- Olumlu: eklenti kaynağı tek yerde; izin listesi derleme kapısıyla korunur; sürüm tek dosyadan iki mağazaya akar.
- Olumsuz: iOS projesi elle düzenlenmiş `project.pbxproj` içerir (grup + 3 Swift dosyası + `.storekit`); ilk Mac açılışında Xcode'un dosyaları bulduğu doğrulanmalı. `Package.swift` makineye göre yeniden yazılabilir (CLI dosyası).

## Etkilenen dokümanlar

docs/39 §3.12, docs/41 §3.8, docs/19 §3.10, docs/25 (fiyat kademeleri), docs/64 O-13, docs/66 İP-15.
