# Devam noktası (2026-10-24)

Plan: `docs/66-1.0-is-paketleri.md`. Model düzeni: `CLAUDE.md` + `.claude/agents/`.

## master (doğrulanmış: 176 dosya, 3069 test, tüm kapılar yeşil)
Bulut oturumunda birleşenler:
- fs-fix: geri al düğmeleri hep görünür (arazi modu hariç, kendi düğmeleri var).
- eco2: 17 alarmdan 12 yeşil. Açık: A2, A3, A4, A5, A13 (docs/24 "Bilinen açık").
- ip24: düğme tarayıcısı (1055 basış, 0 hata), taşma 5 dil 0 bulgu, HUD %14,6 / bütçe %15.
- be-fix: emülatör proxy/Java düzeltmesi, `profileActivate`, tek sync sözleşmesi `packages/schema/src/sync-wire.ts`.
- cp-fix: yaratım + foto CP core'da; başlangıç parası tek (200 + zincir 800).
- e2e-fix: smoke/network/textless seçicileri.
- doc24: foto CP 30, yenilik düşümü %15.

## Tam tarama (docs/66 sonu) sonucu
- Otomatik: e2e 36/36 (store-shots ipad yükte bir kez zaman aşımı, tek başına yeşil), emülatör 42/42, sözleşme yeşil, econ-sim 5 bilinen kırmızı, zamanlayıcı denetimi temiz.
- Eksik: tarayıcı oynanış maddelerinin çoğu için e2e yok (yükselt/zanaat/otur, editör+plan, foto+kapı, parsel, Kafe+Defter, Kütüphane/Pazar, gece+mevsim, arazi, hayvan, ayarlar, ebeveyn, tümü çevrimdışı).
- Mac/cihaz maddeleri buluttan yapılamaz.

## Açık işler
1. Paket boyutu kapandı: ilk paket gzip 1,12 MB (bütçe 1,5 MB), `scripts/check-bundle.mjs` oyun build'inde koşar. Kalan: editör/foto tembel yükleme (bütçe tuttuğu için ertelendi).
5. IAP kapandı (kod): Play anahtarı BuildConfig'ten (repoda yok), belirteç yanma sırası, iOS/Android iade kuralı, `Minik-Test.storekit`, `e2e/store.spec.ts`, mağaza boş liste hatası. Bağlama adımları `docs/store/iap-baglama.md`. Kotlin/Swift bu ortamda derlenmedi (SDK/Xcode yok): ilk derleme Mac/Windows'ta.
2. Eksik oynanış e2e testleri (yukarıdaki liste).
3. Ürün kararları kapandı: Serbest Atölye girişi (Atölye paneli, `context: "free"`), foto AS 21+ yenilik çarpanı (`taskKey` / baskın etiket), bina kurulumu geri alınmaz (belgeler düzeltildi). Kalan: oyun tarafında foto modu henüz etkin tema/görev ve konu etiketi göndermiyor (`PhotoModeDeps.taskKey` kancası hazır).
4. Telefon denemesi: `docs/store/android-telefon.md` (Windows), iOS `docs/store/ios-derleme-mac.md`.

## Bulut notu
Bulut ortamı `dl.google.com` engelli: Android SDK inmez, APK bulutta derlenmez.

## Çalışma düzeni
- Push yalnız `verify-all` yeşilse. Kayıt satırı çakışmasında iki tarafı tut; içerikte anlamsal birleştir.
- Sığ klonda birleştirmeden önce `git fetch --depth=2000` (yoksa "unrelated histories").