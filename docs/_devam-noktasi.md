# Devam noktası (2026-10-15)

Plan: `docs/66-1.0-is-paketleri.md`.

## master'da
Tüm core, render, karakter, binalar, 60 parça, 193 dekor, 120 karakter parçası, 60 görev, 6 örnek ada, i18n + UI kabuğu, çit dizme/döndürme, İP-00 dikiş, İP-01 kayıt, İP-02 ayarlar/ebeveyn, İP-03 mağaza, İP-04 karakter dünyada, İP-05 Ben paneli, İP-06 NPC/hayvan, İP-07 bina paneli, İP-08 Kur kataloğu, İP-09 yaratım render/küçük resim, İP-13 arazi/parsel/gök, İP-15 native, İP-16 içerik, İP-17 QA/e2e.

Son tam test: ip06 birleşmesinden sonra 1772/1772 yeşil. Sonra ip08, ip17, ip16a birleşti — TAM TEST HENÜZ KOŞMADI (ilk iş: boş makinede `pnpm install`, content:build, typecheck, test, lint, i18n:check).

## Yarım
- `wip/ip10-editor`: İP-10 yaratım editörü (ara commit 0438a44, doğrulama yarım).
- İP-12 Defter/Dünya ve fix-ui (renk, taşma, küçük resim) master'da. fix-ui sonrası TAM TEST KOŞMADI; building-content.test.ts yük altında zaman aşımı veriyordu, kontrol et.

## Sıradaki
1. Tam doğrulama (yukarıda), kırmızıları düzelt.
2. İP-12'yi bitir ve birleştir.
3. İP-10 yaratım editörü (Kolay Yapı), sonra İP-11 (Serbest/Usta + Resim Tahtası, plan rafı).
4. İP-14 öğretici (ilk 60 dk).
5. Bilinen eksikler: renk değişimi render'a yansımıyor; bazı karolarda küçük resim yok; QA taşma bulguları (docs/store/qa-raporu-ip17.md: Kur sayfası HUD örtüşmesi, %150'de kaynak sayısı kırpılması).
6. En son tam tarama (docs/66 sonu).

## Çalışma düzeni
- Aynı anda en çok 4 ajan. pnpm install'ları ben sırayla yaparım (paralel kurulum ortak depoda takılıyor), ajanlar kurulum yapmaz, yalnız kendi alanının testlerini koşar; tam takımı ben koşarım.
- Çakışmalar çoğunlukla kayıt satırları (features.ts, panels/index.ts, ui/render index.ts): iki tarafı tut.
