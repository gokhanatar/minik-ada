# Devam noktası (2026-10-22, 14:00 durdurma)

Plan: `docs/66-1.0-is-paketleri.md` (Dalga 4 sonda).

## origin/master'da (doğrulanmış, 2755+ test yeşil)
Tüm İP-00..17, İP-18 bina eylemleri, İP-20 geri dönüşüm kutusu, İP-22 hata ekranları, UX turları, büyük ada, varyantlar (1317 dekor), ekonomi döngüsü, öğretici (ilk sürüm), editör + Serbest/Usta, yaratıcılık 2 (baskı/Canlandır/desen/aç-değiştir), İP-21 Defter (43/36), İP-25 yayın kapanışı.

## Yerel master'da ama DOĞRULANMADI (origin'e push edilmedi; yedek: `wip/master-unverified`)
8 commit: be-client, be-admin, ip19 mini oyunlar, be-server birleşmeleri + birleştirme düzeltmeleri (müzik/deniz sayfası çakışması — mini oyun sürümü tutuldu, İnci 136; depcruise firebase kuralı server/admin'e izin). İLK İŞ: `git checkout master && git reset --hard origin/wip/master-unverified` (gerekirse) ve boş makinede tam doğrulama (content:build, typecheck, test, lint, i18n:check, check-scope, check-sdk, check-backend-security); yeşilse origin/master'a push.

## Yarım (wip/*)
- `wip/ip23`: kısa öğretici (~8-10 dk çekirdek + bağlamsal ipuçları), başlangıç ağaç/kaya, çift başlangıç parası düzeltmesi, first-session e2e, sesli yönlendirme kararı.
- `wip/eco2`: ekonomi dengesi 2. tur (12 kırmızı alarm, tam mod sim).

## Sıradaki
1. Yukarıdaki doğrulama + push.
2. wip/ip23 ve wip/eco2'yi bitir ve birleştir.
3. İP-24 arayüz kapısı (taşma=0 testte kırmızı, tüm paneller, düğme tarayıcısı, HUD alan bütçesi).
4. Backend hizalama: admin ↔ server moderationQueue alanları (priority/kind/status), istemci+sunucu emülatör sözleşme koşusu, Apple sertifika zinciri testi, build:functions.
5. Bilinen küçükler: storage_view etkinliği reddediliyor; tanılama günlüğü dışa aktarma bağlanmadı; mini oyun görevleri yok; hesap bağlama yerel eklentisi yok; QR kamera tarama yok.
6. En son tam tarama (docs/66 sonu).

## Çalışma düzeni
- Aynı anda en çok 4-5 ajan; pnpm install'ları sırayla ben yaparım; ajanlar yalnız kendi alan testlerini koşar; tam takımı ben koşarım; push yalnız tam doğrulama yeşilse.
- Kayıt satırı çakışmalarında iki tarafı tut; içerik/ayar çakışmalarında anlamsal birleştir (kör birleştirme CatalogTile'ı bozmuştu).
