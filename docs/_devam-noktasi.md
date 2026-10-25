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

## wip/eco3 (bu dal, master'a birleşmedi)
- eco3: 17 alarmdan 14 yeşil; A4 (simülatör şarj bedeli 5 -> 6, içerikle eşit) ve A13 (AS 6/7 eşikleri x0,94/x0,90) kapandı. Açık: A2, A3, A5; kök nedenler ve denenenler docs/24 "Bilinen açık", rapor docs/sim/rapor-2026-10-24.md.

## Tam tarama (docs/66 sonu) sonucu
- Otomatik: e2e 36/36 (store-shots ipad yükte bir kez zaman aşımı, tek başına yeşil), emülatör 42/42, sözleşme yeşil, econ-sim 5 bilinen kırmızı, zamanlayıcı denetimi temiz.
- Eksik: tarayıcı oynanış maddelerinin çoğu için e2e yok (yükselt/zanaat/otur, editör+plan, foto+kapı, parsel, Kafe+Defter, Kütüphane/Pazar, gece+mevsim, arazi, hayvan, ayarlar, ebeveyn, tümü çevrimdışı).
- Mac/cihaz maddeleri buluttan yapılamaz.

## Açık işler
1. Paket boyutu kapandı: ilk paket gzip 1,12 MB (bütçe 1,5 MB), `scripts/check-bundle.mjs` oyun build'inde koşar. Kalan: editör/foto tembel yükleme (bütçe tuttuğu için ertelendi).
5. IAP kapandı (kod): Play anahtarı BuildConfig'ten (repoda yok), belirteç yanma sırası, iOS/Android iade kuralı, `Minik-Test.storekit`, `e2e/store.spec.ts`, mağaza boş liste hatası. Bağlama adımları `docs/store/iap-baglama.md`. Kotlin/Swift bu ortamda derlenmedi (SDK/Xcode yok): ilk derleme Mac/Windows'ta.
2. Eksik oynanış e2e testleri (yukarıdaki liste).
3. Ürün kararları kapandı: Serbest Atölye girişi (Atölye paneli, `context: "free"`), foto AS 21+ yenilik çarpanı (`taskKey` / baskın etiket), bina kurulumu geri alınmaz (belgeler düzeltildi). Foto modu artık kadrajdaki konu etiketlerini (`apps/game/src/photo/subjects.ts`, en çok 32, belirleyici sıra) ve `taskKey`'i (`task-key.ts`: açık `photo_take` görevi, yoksa haftalık tema yuvası) gönderir.
4. Telefon denemesi: `docs/store/android-telefon.md` (Windows), iOS `docs/store/ios-derleme-mac.md`.

## wip/hud-foto (bu dal, master'a birleşmedi)
- Atlama = bitirme: `?tut=0` ve "tümünü atla" tüm adımların `reveals/revealNow` HUD bayraklarını (Defter, Geri al dahil) koyar.
- HUD %15 bütçesi Defter + Geri al dahil tutuyor: alt çubuk ve Geri al/Yinele "karo" (etiket kutunun içinde, 64 / 56 dp), Profil düğmesi yan "Araçlar" grubunda, görev balonu nokta dizisi yüze biner, sikke çipi dar. Serbest kademede (Yinele hep görünür) %16,6: rapor "bilgi", açık.
- Ara sıra kırmızı kök nedenleri: (a) buttons.spec "Araçlar kaplanmış": dünyada duran karakterin NPC istek balonu düğmesi (`minik-actors-layer`) HUD'un ÜSTÜNDE çiziliyordu; dokunuşu çalıyordu. Balon katmanı artık HUD'un altında (`bubble-layer.ts`; ödül uçuşu ayrı üst katman). Ölçüm artık animasyon bitişini de bekler (`settleAnimations`); oynanış testinin `tapBubble`'ı olayı doğrudan balona gönderir. buttons x3 yeşil. (b) oynanis 3 "otur": `onFrame` dt'si 0,1 sn'de kırpılıyor, yüklü makinede (~0,5 kare/sn) yürüyüş 20 kat yavaş akıyordu; avatar artık `loop.frameElapsedMs` (en çok 250 ms, oyun saatiyle aynı) kullanır.

## Bulut notu
Bulut ortamı `dl.google.com` engelli: Android SDK inmez, APK bulutta derlenmez.

## Çalışma düzeni
- Push yalnız `verify-all` yeşilse. Kayıt satırı çakışmasında iki tarafı tut; içerikte anlamsal birleştir.
- Sığ klonda birleştirmeden önce `git fetch --depth=2000` (yoksa "unrelated histories").

## wip/yakinda (bu dal, master'a birleşmedi)
- Backend gerektiren girişler "Yakında" yer tutucusu: `SoonButton` (soluk + filiz rozeti, basınca balon), Dünya alt satırı, Ebeveyn "Diğer" (hesap, bulut yedek), foto incelemesi (çevrim içi paylaş), Plan sekmesi (yayınla). Ayar `VITE_SOON_FEATURES` (varsayılan açık; mağaza gönderimi "0"), `VITE_ONLINE=1` yer tutucuları kaldırır. Test: `e2e/yakinda.spec.ts`, `packages/ui/src/soon.test.ts`.
