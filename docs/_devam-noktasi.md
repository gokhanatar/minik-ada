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
- Ekonomi: 17 alarmdan 16 yeşil (A2, A3, A4, A13 kapandı); parsel sayıları hedef bandında (parsel1b). Ara açılımlar: 947 dekor varyantı `unlock: progress_gte`; arayüzde soluk + kilit + "az kaldı" balonu, açılınca "yeni" noktası (`e2e/varyant-kilit.spec.ts`, V-U02). Pazar'da 4 tekrar alınabilir kozmetik paket. Rapor `docs/sim/rapor-2026-10-25.md`.

## Açık işler
1. Ekonomi: 17 alarmdan 16'sı yeşil (rapor `docs/sim/rapor-2026-10-25.md`); kırmızı yalnız A5 (oran > 3 süresi %84; ardışık AS 8). A2/A3 ara açılımlarla kapandı (`granular`, 1.0'ın 858 adımı 947 dekor varyantı kilidine dağıtıldı: `unlock: progress_gte`, çekirdek `locked`). A5: Pazar kozmetik paketleri (4 `res.proc.*` + `rcp.cosm.*`) var ve simülatörde modelli; payı artırmak A6/A8/A16'yı bozuyor, kök neden ve deney tablosu docs/24 §3.12 "Bilinen açık". İkinci tur (malzeme darboğazı kolu, docs/24 §3.12 tablo): A5 kapanmadı (en iyi %57-60, her denemede A1/A2/A8/A15'ten biri bozuluyor); kod/içerik değişmedi. Karar (2026-10-25): A5 bilinçli açık kalır; ölçüt tanımı değiştirilmez. Neden: A5 (Sikke bağlayıcı olsun) ile A6 (Sikke baskın darboğaz olmasın) bu ekonomide yapısal çelişki; fazla Sikke çocuğa zarar vermez (kayıp/baskı yok, kozmetik harcama var). 1.5 analitiği gelince gerçek veriyle yeniden bakılır. Kalan: (b) KAPANDI (2026-10-25, parsel1b, rapor `docs/sim/rapor-2026-10-25-parsel.md`): parsel bedeli odundan Sikke'ye kaydırıldı (satır 5-8 odunsuz; Sikke n=2..14 formülün 1,2-2,9 katı, `formula.overrides`; KT1 teslimi odun 6, taş 14, lif 10, tahta 2; docs/09 §3.4, §3.7) ve bot oyuncu gibi parsele/KT1'e/Usta Kulübesi'ne yönelir (`config.policy`); parsel (aktif): 30 dk 5, 1 sa 6, 1 gün 8, 7 gün 11, 30 gün 18 (hedef 5/6/9/12/16, hepsi ±%15 içinde); 17 alarmdan 16'sı yeşil, A5 %84 -> %81 (kapanmadı). Kenarda kalanlar: 1. gün -%11, 30. gün +%13, 90. gün +%14; 1. ve 30. gün için ince ayar KT1 bileşeni ve satır 11-15 üzerinden (docs/24 §3.12 "Parsel sayıları"); (c) 1.1+ sürüm paketleri ara açılım adedini taşımalı (445 / 1.383 / 1.260 / 3.126; docs/54).
2. Editör/foto tembel yükleme (bütçe tuttuğu için ertelendi).
3. Cihaz: iOS/Android ilk yerel derleme, 30 fps / bellek ölçümü, sandbox satın alma.

## Telefon
`docs/store/android-telefon.md` (Windows), `docs/store/ios-derleme-mac.md` (Mac).

## Bulut notu
Bulut ortamı `dl.google.com` engelli: Android SDK inmez, APK bulutta derlenmez.

## Çalışma düzeni
- Push yalnız `verify-all` yeşilse. Kayıt satırı çakışmasında iki tarafı tut; içerikte anlamsal birleştir.
- Sığ klonda birleştirmeden önce `git fetch --depth=2000` (yoksa "unrelated histories").
