# Veri envanteri (1.0)

> Kapsam: 1.0. `docs/64` O-04; `docs/39` §3.1 (dosya düzeni); `docs/42`; `docs/43` §3.8 (tanılama). Kod kaynağı: `packages/core/src/save/paths.ts`, `packages/platform/src/web/idb-storage.ts`, `packages/platform/src/iap.ts`.

## 1. Özet

- Cihazdan dışarı giden veri: **yok** (ölçüm: `apps/game/e2e/network.spec.ts`; yayın adayında 60 dk vekil izlemesi, `docs/64` O-07).
- Toplanan kişisel veri: **yok**. Ad, e-posta, yaş, konum, kişi listesi, fotoğraf okuma, reklam kimliği, cihaz donanım kimliği kullanılmaz.
- Kimlikler: `playerId` ve `deviceId` uygulama içinde `crypto.randomUUID()` ile üretilen rastgele değerlerdir; donanıma ya da kişiye bağlı değildir ve cihazdan çıkmaz. Dışa aktarılan `.minik` dosyasında ve plan kodunda bu alanlar çıkarılır (`snapshot-island.ts` `PRIVATE_KEYS`).

## 2. Cihazda tutulan veriler

| # | Veri | Konum (web: IndexedDB; yerel: uygulama veri dizini) | İçerik | Kişisel mi | Saklama | Silme |
|---|---|---|---|---|---|---|
| V-01 | Anlık görüntü | `slot0/snap-<seq>.mks` | Oyun durumu (ada, envanter, ilerleme, ayarlar) | Hayır (oyuncunun verdiği ada/etiket adları serbest metin olabilir; cihazda kalır) | Son N anlık görüntü (döner) | "Verilerimi sil", kaldırma |
| V-02 | Günlük | `slot0/journal-<seq>.mkj` | Son anlık görüntüden sonraki komutlar | Hayır | Bir sonraki anlık görüntüye kadar | Aynı |
| V-03 | Günlük yedekler | `slot0/daily/` | Gün başına bir anlık görüntü | Hayır | Sınırlı sayıda gün (döner) | Aynı |
| V-04 | Adlı yedekler | `slot0/named/` | Oyuncunun elle aldığı yedekler | Hayır | Oyuncu silene kadar | Aynı |
| V-05 | Güvenlik kopyası | `slot0/safety/` | Riskli işlemden (geçiş, içe aktarma) önceki kopya | Hayır | Bir sonraki başarılı açılışa kadar | Aynı |
| V-06 | Bozuk kayıt karantinası | `slot0/corrupt/` | Okunamayan dosyalar (kurtarma ve destek için) | Hayır | Sınırlı sayıda | Aynı |
| V-07 | Kayıt ipucu | `meta.json` | Son sıra numarası, sürüm | Hayır | Sürekli | Aynı |
| V-08 | Cihaz kimliği | `device/id` | Rastgele UUID | Hayır (rastgele, bağlanamaz) | Sürekli | Aynı |
| V-09 | Yetki önbelleği | Kayıt içinde (`wallet`/yetkiler dalı) | Açık ürün kimlikleri, aylık harcama toplamı | Hayır | Sürekli; mağazayla açılışta uzlaştırılır | Aynı; "Geri yükle" ile yeniden okunur |
| V-10 | Tanılama günlüğü | Bellek içi halka tampon + yerel dosya | Hata/durum kodları, sürüm, cihaz sınıfı | Hayır | Halka tampon (eski kayıt düşer) | Aynı |
| V-11 | Önbellekler | Yedek dışı önbellek dizini | Küçük resimler, pişirilmiş mesh | Hayır | Oyun yönetir | Sistem/oyun |
| V-12 | Galeriye kaydedilen fotoğraf | Cihaz galerisi (oyuncu seçerse) | Oyun ekran görüntüsü | Hayır | Oyuncunun galerisinde | Oyuncu |

## 3. Cihazdan çıkabilecek tek yollar (hepsi oyuncu eylemi + ebeveyn kapısı)

| Yol | Ne çıkar | Nereye | Denetim |
|---|---|---|---|
| Sistem paylaşım sayfası | Fotoğraf, plan kodu, `.minik` | Oyuncunun seçtiği uygulama | Ebeveyn kapısı (F-07) |
| Tanılama dosyası dışa aktarma | V-10 (kişisel bilgi içermez) | Oyuncunun seçtiği uygulama (ör. e-posta) | Ebeveyn alanı |
| Mağaza faturalandırması | Satın alma isteği | Apple / Google (işletim sistemi bileşeni) | Ebeveyn kapısı (F-05) |
| İşletim sistemi yedeği | V-01, V-08, V-09 | iCloud / Google yedeği (oyuncunun hesabı) | İşletim sistemi ayarı; `docs/64` A-16, G-16 |

## 4. Üçüncü taraf bileşenler

| Bileşen | Ağ kullanımı | Veri toplama |
|---|---|---|
| Babylon.js (render) | Yok (CDN'den yükleme kapalı; tüm varlıklar pakette) | Yok |
| Svelte (arayüz) | Yok | Yok |
| Capacitor çekirdek + yerel eklentiler (depolama, satın alma, paylaşım) | Yalnız mağaza faturalandırması | Yok |
| Analitik / reklam / çökme / sosyal SDK | **Yok** | - |

## 5. Doğrulama

| Denetim | Komut / kanıt | Sıklık |
|---|---|---|
| Oturum boyunca dış istek 0 | `pnpm e2e` -> `network.spec.ts` | Her CI koşusu |
| Konsolda hata 0 | `pnpm e2e` -> `smoke.spec.ts` | Her CI koşusu |
| 60 dk vekil izlemesi | `docs/64` O-07 | Her yayın adayı |
| SDK taraması | `docs/64` O-08 | Her yayın adayı |
| İzin listesi | `docs/64` §3.8 | Her yayın adayı |
