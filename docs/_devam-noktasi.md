# Devam noktası (2026-10-25)

Plan: `docs/66-1.0-is-paketleri.md`. Model düzeni: `CLAUDE.md` + `.claude/agents/`.

## master (doğrulanmış; tüm kapılar yeşil)
Bulut oturumunda birleşenler:
- Geri al düğmeleri hep görünür (arazi modu hariç); Yinele her kademede yalnız geri alınca.
- Arayüz kapısı: düğme tarayıcısı (0 ölü/kaplı), taşma 5 dil 0 bulgu, HUD %14,9 / bütçe %15 (Defter dahil, her kademe).
- Backend (kapalı, deploy yok): emülatör düzeltmesi, `profileActivate`, tek sync sözleşmesi `packages/schema/src/sync-wire.ts`.
- CP: yaratım + foto core'da; foto AS 21+ yenilik anahtarı (`taskKey` / kadraj konu etiketleri); başlangıç parası tek.
- Paket: ilk paket gzip 1,12 MB (bütçe 1,5 MB), `scripts/check-bundle.mjs` build'de.
- IAP: StoreKit 2 + Play Billing altyapısı tam (anahtar repoda yok, iade kuralı, kapı sırası, `Minik-Test.storekit`, `e2e/store.spec.ts`). Bağlama: `docs/store/iap-baglama.md`. Kotlin/Swift bu ortamda derlenmedi.
- Ürün kararları: Serbest Atölye girişi (Atölye, `context: "free"`), bina kurulumu geri alınmaz (belgeler tutarlı).
- Oynanış e2e: `e2e/oynanis*.spec.ts` 15 madde (14 geçti, 12b hayvan besleme 1.0 dışı). Bulunan hatalar düzeltildi: kayıt boşaltma yarışı, günlük geçişi, hayvan edinme, gece fener, NPC balonu HUD üstünde, yükte yürüme.
- "Yakında" yer tutucuları: backend gerektiren 9 giriş (`SoonButton`, balon üst katmanda ve ekrana sıkıştırılmış). Ayar `VITE_SOON_FEATURES` (varsayılan açık; mağaza gönderiminde "0" önerilir, Apple 2.1). `VITE_ONLINE=1` yer tutucuları kaldırır.
- Ekonomi: 17 alarmdan 14 yeşil (A4, A13 kapandı). Rapor `docs/sim/rapor-2026-10-24.md`.

## Açık işler
1. Ekonomi A2, A3, A5 (docs/24 §3.12 "Bilinen açık"). Karar: A5 için Pazar'da tekrarlanabilir kozmetik harcama (veri), A2/A3 için mevcut renk/varyant/tarif açılımlarını daha çok AS adımına yay (veri). Parsel sayısı docs/09 §6 hedefinin dışında (1. gün 6, 30. gün 13; hedef 9 ve 16).
2. Editör/foto tembel yükleme (bütçe tuttuğu için ertelendi).
3. Cihaz: iOS/Android ilk yerel derleme, 30 fps / bellek ölçümü, sandbox satın alma.

## Telefon
`docs/store/android-telefon.md` (Windows), `docs/store/ios-derleme-mac.md` (Mac).

## Bulut notu
Bulut ortamı `dl.google.com` engelli: Android SDK inmez, APK bulutta derlenmez.

## Çalışma düzeni
- Push yalnız `verify-all` yeşilse. Kayıt satırı çakışmasında iki tarafı tut; içerikte anlamsal birleştir.
- Sığ klonda birleştirmeden önce `git fetch --depth=2000` (yoksa "unrelated histories").
