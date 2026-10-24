# Uygulama içi satın alma bağlama (App Store + Google Play)

> Kapsam: 1.0, 10 tüketilmeyen (tek seferlik) ürün. Gerçek hesaplar sizdedir; depoya hiçbir anahtar yazılmaz. Teknik arka plan: docs/42 §3.5, docs/25 §3.7. Mac derlemesi: `ios-derleme-mac.md`. Android: `android-telefon.md`.

## 1. Ürün listesi (iki mağazada aynı kimlik)

Kimlik = içerik kimliği (`iap.<tür>.<isim>_nn`). Liste içerikten gelir (`packages/content/defs/iap/`); değişirse `pnpm content:build` ve `node apps/game/scripts/gen-storekit.mjs` çalıştır, bu tabloyu güncelle. Kimlikler hiçbir zaman yeniden kullanılmaz.

| Ürün kimliği | Ad (tr) | Fiyat kademesi |
|---|---|---|
| `iap.deco.evening_lights_01` | Akşam ışıkları | K4 (79,99 TL) |
| `iap.deco.garden_party_01` | Bahçe partisi | K4 (79,99 TL) |
| `iap.deco.seaside_01` | Deniz kenarı | K4 (79,99 TL) |
| `iap.outfit.explorer_01` | Kaşif kıyafeti | K2 (49,99 TL) |
| `iap.outfit.gardener_01` | Bahçıvan kıyafeti | K2 (49,99 TL) |
| `iap.outfit.starry_01` | Yıldızlı kıyafet | K2 (49,99 TL) |
| `iap.pack.founder_01` | Kurucu paketi | K6 (149,99 TL) |
| `iap.parts.arches_01` | Kemer parçaları | K3 (59,99 TL) |
| `iap.skin.pastel_town_01` | Pastel kasaba | K3 (59,99 TL) |
| `iap.skin.wood_cabin_01` | Ahşap kulübe | K3 (59,99 TL) |

Uygulama kimliği iki mağazada `com.minikada.game`. Adlar ve açıklamalar `locales/tr/content.json` içindedir (`item.<kimlik>.name` / `.desc`).

## 2. App Store Connect

1. **Sözleşmeler**: Business -> Agreements, Tax, and Banking -> **Paid Apps** sözleşmesi imzalı, banka ve vergi bilgisi tamam olmalı. Aksi halde ürünler sandbox'ta bile yüklenmez.
2. **Uygulama**: Apps -> + -> New App, paket kimliği `com.minikada.game`.
3. **Ürünler**: uygulama -> Monetization -> In-App Purchases -> + -> tür **Non-Consumable**. 10 ürün için tekrarla:
   - Reference Name: içerik kimliği; **Product ID: tablodaki kimlik** (birebir).
   - Price: tablodaki kademeye en yakın TL fiyatı (Türkiye ana storefront).
   - **Family Sharing**: açık (içerikte `familyShareable: true`).
   - Localization (Türkçe): görünen ad ve açıklama `content.json`'dan.
   - Review Screenshot: mağaza ekranından görüntü (gizlilik için ebeveyn kapısı görünür kalsın).
4. Ürünlerin durumu **Ready to Submit** olmalı; ilk sürümde ürünler uygulama sürümüyle birlikte incelemeye gönderilir.
5. **Sandbox test hesabı**: Users and Access -> Sandbox -> Test Accounts -> + (gerçek Apple Kimliği olmayan, yeni bir e-posta). Cihazda: Ayarlar -> App Store -> **Sandbox Hesabı**.

### Xcode'da yerel test (StoreKit yapılandırması)

- Şema varsayılanı **`Minik.storekit`**: 10 ürün, hata yok, Ask to Buy kapalı. Yeniden üretim: `node apps/game/scripts/gen-storekit.mjs` (iki dosyayı da üretir).
- Ask to Buy ve hata denemesi için **`Minik-Test.storekit`**: aynı ürünler, **Ask to Buy açık** (`_askToBuyEnabled`), hata enjeksiyonu listesi hazır (Load Products, Purchase, Verification, App Store Sync ...; hepsi kapalı başlar).
  1. Xcode: Product -> Scheme -> Edit Scheme -> Run -> Options -> **StoreKit Configuration** -> `Minik-Test.storekit` seç.
  2. Hata denemek için dosyayı Xcode'da aç: Editor -> **Enable StoreKit Errors** (ya da Debug -> StoreKit -> Manage Transactions ile iade ve bekleyen onay).
  3. İş bitince şemayı tekrar `Minik.storekit`'e al. Değişiklik şema dosyasına (`xcshareddata`) yazılır; **commitleme**.
- Yerel test gerçek mağazayı kullanmaz; sandbox ve TestFlight için şemada StoreKit Configuration **None** olmalı.
- Uygulama hedefinde **In-App Purchase** yeteneği tanımlıdır (`project.pbxproj`, SystemCapabilities). Yetki dosyası gerekmez.

### TestFlight

1. Xcode: Product -> Archive -> Distribute App -> App Store Connect -> Upload.
2. TestFlight -> İç test grubu -> derlemeyi ekle. Test cihazında TestFlight derlemesi **sandbox** ile ödeme alır (gerçek para çekilmez).
3. Kontrol: satın al (ebeveyn kapısı sorusu), iptal, Ask to Buy (çocuk hesabı olan Aile Paylaşımı), iade (Sandbox test hesabında Ayarlar -> App Store -> Sandbox Hesabı -> Yönet üzerinden işlem iptali), "Satın alımları geri yükle".

## 3. Google Play Console

1. **Uygulama**: Create app (`com.minikada.game`), ücretsiz uygulama. **Ödeme profili** tamam olmalı.
2. **Ürünler**: Monetize -> Products -> **In-app products** -> Create product. 10 ürün için: **Product ID tablodaki kimlik** (birebir), ad, açıklama (`content.json`), varsayılan TL fiyat, durum **Active**. Ürünler tek seferlik (tüketilmeyen); uygulama `consume` çağırmaz.
3. **Lisans test hesapları**: Play Console -> Setup -> **License testing** -> test e-postalarını ekle, "License response" = RESPOND_NORMALLY. Cihazda aynı Google hesabı Play Store'da açık olmalı. Test satın almaları ücretsiz ve 5 dk sonra iptal edilebilir (iade senaryosu).
4. **Genel anahtar**: Monetize -> **Monetization setup** (eski adı: "Lisanslama" sekmesi) -> **Licensing -> Base64-encoded RSA public key** değerini kopyala.
   - Anahtarı **repoya yazma**. Derleme şu sırayla okur: ortam değişkeni `MINIK_PLAY_PUBLIC_KEY`, `apps/game/android/local.properties` (git'e girmez), `~/.gradle/gradle.properties` (kullanıcı klasörü).
   - Örnek: `echo 'MINIK_PLAY_PUBLIC_KEY=MIIBIjANBgkq...' >> ~/.gradle/gradle.properties` ya da `export MINIK_PLAY_PUBLIC_KEY=...`.
   - **Release derlemede anahtar yoksa** Gradle uyarı basar ve satın almalar doğrulanamaz: oyuncu ödeme yapsa bile içerik teslim edilmez (`unverified`). Debug derlemede anahtar yoksa yalnızca paket adı denetlenir ve günlükte uyarı çıkar.
5. **İç test kanalı**: Testing -> Internal testing -> yeni sürüm -> imzalı AAB yükle (`./gradlew bundleRelease`, anahtar tanımlı) -> test e-postalarını ekle -> opt-in bağlantısını aç.
6. **Billing yalnız Play'den kurulan sürümde çalışır.** `adb install` ile kurulan APK/AAB'de ürünler yüklenmez (`BILLING_UNAVAILABLE`/`ITEM_UNAVAILABLE`). İç test kanalından kur; sürüm kodu Play'deki en son kodla aynı ya da yüksek olmalı. İlk yayından sonra ürünlerin görünmesi birkaç saat sürebilir.
7. Acknowledge: teslimden sonra uygulama onaylar; 3 gün içinde onaylanmayan satın alma otomatik iade edilir (uygulama her açılışta yeniden dener).

## 4. Çocuk kategorisi notları (Kids / Families)

- Her satın alma **ebeveyn kapısı** ister (yazıyla çarpma sorusu, tek kullanımlık belirteç); kapı olmadan mağaza penceresi açılmaz. Üç yanlıştan sonra 30 sn bekleme.
- **Aylık harcama sınırı** ebeveyn alanında (varsayılan 250 TL, 0 = kapalı); sınır dolunca düğme uyur.
- HUD'da mağaza düğmesi, geri sayım, "son fırsat", stok baskısı, üstü çizili fiyat **yok** (docs/25 §3.10). Fiyat mağazanın yerelleştirilmiş dizgisidir.
- Reklam ve üçüncü taraf SDK yok; ödeme bilgisi uygulamaya hiç gelmez. Apple 1.3 / 5.1.4 ve Google Families politikası: `docs/store/kids-families-kontrol-listesi.md`.
- İnceleme notuna eklenecek: ebeveyn kapısının yeri, sandbox satın alma adımları, "satın alımları geri yükle" düğmesinin yeri (`docs/store/inceleme-notlari.md`).

## 5. Yerel (mağazasız) deneme

Web/geliştirme: `?iapdev=1` ile sahte mağaza açılır; durum tarayıcıda kalır. Hata enjeksiyonu mağaza panelinde (geliştirici derlemesi). Uçtan uca: `cd apps/game && npx playwright test e2e/store.spec.ts`.

## 6. Derlenemeyen yerel kod uyarısı

`MinikIapPlugin.kt` ve `MinikIapPlugin.swift` bulutta (SDK ve Xcode yok) derlenmedi. İlk Mac/Android derlemesinde derleme hatası çıkarsa önce bu iki dosya ve `build.gradle` (BuildConfig alanı) kontrol edilir.
