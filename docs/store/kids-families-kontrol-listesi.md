# Kids Category / Families kontrol listesi (1.0)

> Kapsam: 1.0. Kaynak: `docs/64` §3.5 (F-01–F-21). Oyun listeleme kararından bağımsız olarak (S1 resmi çocuk kategorisi / S2 uyumlu genel oyun) maddelerin tamamına uyar. Durum sütunu her yayın adayında yeniden doldurulur.

Durum değerleri: `tamam` (kanıt var), `kısmi` (kod var, kanıt eksik), `bekliyor` (henüz kodlanmadı), `ÜS` (ürün sahibi kararı).

| # | Gereklilik | Oyundaki karşılığı | Doğrulama / kanıt | Durum |
|---|---|---|---|---|
| F-01 | Çocuklardan kişisel veri toplanmaz/aktarılmaz | Sunucu yok; cihazdan veri çıkmaz | `apps/game/e2e/network.spec.ts` (dış istek 0) + 60 dk vekil izlemesi | kısmi (e2e var; vekil izlemesi yayın adayında) |
| F-02 | Üçüncü taraf analitik ve reklam SDK'sı yok | Bağımlılık listesinde yok | `pnpm ls -r` + ikili tarama (O-08) | kısmi |
| F-03 | Reklam yok | K5 | Beyan + O-08 | tamam |
| F-04 | Reklam kimliği / cihaz tanımlayıcısı yok | Rastgele `playerId`/`deviceId`, cihazda | Kod taraması; Android bildiriminde AD_ID yok | kısmi |
| F-05 | Satın alma ebeveyn kapısı arkasında | `ParentGate` + mağaza ebeveyn alanında; HUD'da fiyat yok | Playwright: kapısız satın alma yolu 0 (DoD D16) | bekliyor (mağaza ekranı İP kapsamı) |
| F-06 | Dış bağlantılar kapı arkasında | Tüm dış bağlantılar ebeveyn alanında | Lint kuralı + e2e (dış istek 0) | kısmi |
| F-07 | Dışa paylaşım kapı arkasında | Foto modu paylaşımı `gate-dialog` üzerinden | `apps/game/src/photo/gate-dialog.ts`; e2e senaryosu eklenecek | kısmi |
| F-08 | Ebeveyn kapısı çocukça geçilemez, her seferinde farklı | Rastgele yazılı/aritmetik soru | `packages/platform` birim testleri; çocuk oynatma testi | kısmi |
| F-09 | Gizlilik politikası; çocuk bölümü; uygulama içinden ulaşılır | `docs/store/gizlilik-politikasi.md` §8 | Bağlantı testi (ebeveyn alanı) | kısmi (metin taslak) |
| F-10 | İçerik yaşa uygun | Tasarım; loot box yok | Derecelendirme anketleri (`docs/64` §3.6) | tamam |
| F-11 | Kullanıcı içeriği başkalarına gösterilmez | Oyun içi galeri yok; örnek adalar ekip üretimi | Tasarım | tamam |
| F-12 | Serbest metin varsayılan kapalı | Çocuk Modu varsayılan | Ayar varsayılanı testi | kısmi |
| F-13 | Sosyal özellik / sohbet yok | K0, K10 | Tasarım | tamam |
| F-14 | Konum, kamera, mikrofon, rehber izni yok | `docs/64` §3.8 | iOS Info.plist + Android bildirimi denetimi | bekliyor (yerel projeler) |
| F-15 | Bildirim yok | K15 | Yetenek eklenmemiş | tamam |
| F-16 | Satın alma baskısı yok | Sayaçlı teklif yok, içerik doğrulayıcı kuralı | `pnpm content:build` | kısmi |
| F-17 | Aylık harcama sınırı | `settings.monthlySpendLimit` (ebeveyn kapısı ile gevşetilir) | `packages/core` settings testleri | kısmi (UI bekliyor) |
| F-18 | Verileri silme yolu | `data.wipe` komutu; ebeveyn alanında düğme | Birim testi + e2e | kısmi (UI bekliyor) |
| F-19 | Mağaza görselleri uygun, yanıltıcı değil | Gerçek oyun görüntüleri (Playwright ekran görüntüsü yardımcıları) | `apps/game/e2e/helpers/screenshot.ts` | kısmi |
| F-20 | Kumar benzeri mekanik yok | Ürün içerikleri belli | İçerik doğrulayıcı | tamam |
| F-21 | İçe aktarılan içerik denetimli | Kapı + şema/bütçe doğrulaması + ad filtresi | Bulanık testler (`packages/core` snapshot-import) | kısmi |

## Listeleme kararı (ÜS)

| Seçenek | Öneri | Gerekçe |
|---|---|---|
| S1 — Kids Category / Families programı | - | Kategori kuralları her güncellemede bağlayıcı; yetişkin keşfi düşer |
| S2 — Uyumlu genel oyun, 4+; Play hedef kitlede çocuk yaş grupları dahil | **Önerilen** (`docs/64` §8) | Geniş keşif; Families kuralları yine uygulanır ve oyun hepsine uyar |

## Gönderim öncesi son kontrol

1. Tüm satırlar `tamam` ya da gerekçeli "uygulanmaz".
2. Ağ sayacı e2e testi ve 60 dk vekil izlemesi aynı yayın adayı derlemesinde yeşil.
3. Gizlilik politikası URL'si yayında ve uygulama içinden (kapı arkasında) açılıyor.
