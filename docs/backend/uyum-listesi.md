# KVKK / GDPR / COPPA uyum listesi

> Tasarım girdisidir, hukuki görüş değildir. Kapı: 1.5 öncesi hukuk incelemesi (`docs/33` §3.10). Durum kolonu: Tasarlandı (belge/kural var), Kodlandı (B2/B3: kod + test var, `VITE_ONLINE` arkasında), Kodlanacak (1.5), Hukuk (görüş bekler).

## 1. Ortak ilkeler

| # | Gereklilik | Dayanak | Karşılık | Durum |
|---|---|---|---|---|
| U-01 | Veri asgarisi | COPPA; GDPR md. 5(1)(c), 25; KVKK md. 4 | `veri-envanteri.md` kesin liste; doğum tarihi, ad, foto, konum yok | Tasarlandı |
| U-02 | Amaçla sınırlılık | GDPR md. 5(1)(b); KVKK md. 4 | Her alan için amaç sütunu; yeni alan ADR ister | Tasarlandı |
| U-03 | Saklama sınırı | COPPA yazılı saklama politikası; GDPR md. 5(1)(e); KVKK md. 7 | Envanterde süre (`docs/33` §3.11.1 tablo); birincil: zamanlanmış `cleanupDaily` + `processDeletionsHourly` (ziyaret 30 g, çıkartma 180 g, şikâyet/karar 1 yıl, vitrin hafta+52 hafta, çatışma yedeği 30 g, silinen hesap 30 g + en geç 60 g, yetim dosya taraması); yedek: Firestore TTL (`expireAt`, `firestore.indexes.json`) + Storage yaşam döngüsü (`storage-lifecycle.json`); emülatörde zaman ilerletmeli test (`retention.test.ts`), `retention.test.ts` (yapılandırma ↔ sabit eşleşmesi) | Kodlandı (deploy yok; yaşam döngüsü kuralı kovaya ELLE uygulanır; onay kaydı 3 yıl saklaması Hukuk) |
| U-04 | Aydınlatma / bildirim | COPPA; GDPR md. 12-14; KVKK md. 10 | Sade Türkçe gizlilik politikası + çocuk için resimli özet; ebeveyne doğrudan bildirim | Tasarlandı |
| U-05 | Güvenlik | COPPA; GDPR md. 32; KVKK md. 12 | Güvenlik Kuralları, App Check, hız sınırı, erişim günlüğü, secret taraması | Kodlanacak |
| U-06 | İşleme kaydı | GDPR md. 30; KVKK VERBİS değerlendirmesi | `veri-envanteri.md` tek kaynak | Tasarlandı |
| U-07 | Veri ihlali bildirimi | GDPR md. 33-34 (72 saat); KVKK md. 12(5) (en kısa sürede, 72 saat uygulaması) | `olay-mudahale.md` ihlal bölümü | Tasarlandı |
| U-08 | Yurt dışı aktarım | GDPR bölüm V; KVKK md. 9 | Firestore/Storage AB bölgesi (europe-west); işlemci sözleşmesi (DPA) imzalanır | Hukuk |
| U-09 | İşleyici sözleşmeleri | GDPR md. 28; KVKK md. 12 | Google Cloud DPA; başka üçüncü taraf SDK yok | Hukuk |
| U-10 | Üçüncü taraf SDK yok (reklam/analitik/sosyal) | COPPA; Kids/Families politikaları | Paket taraması CI'da; `docs/store/kids-families-kontrol-listesi.md` | Tasarlandı |

## 2. Çocuk özel

| # | Gereklilik | COPPA (13 yaş altı) | GDPR md. 8 (13-16, ülkeye göre) | KVKK (temkinli: 18 yaş altı veli rızası) | Karşılık | Durum |
|---|---|---|---|---|---|---|
| C-01 | Doğrulanabilir ebeveyn onayı | Evet | Makul çaba | Açık rıza, veli | `ebeveyn-onayi-vpc.md`; `ConsentRecord`; `VpcProvider` arayüzü + emülatör uygulaması + gerçek sağlayıcı iskeleti (B2) | Kodlandı (sağlayıcı seçimi ve yöntem: Hukuk) |
| C-02 | Onay olmadan veri yok | Evet | Evet | Evet | Kurallar `consent()`; Functions girişinde `hasConsent()`; 13 altı onaysız hiçbir sosyal/yayın/analitik çağrısı geçmez (ACC-W17, `age-consent.test.ts`, kural testleri) | Kodlandı |
| C-03 | Üçüncü kişiye ifşa için ayrı onay | Evet | Evet | Evet | "Arkadaşlar ve ziyaret" ayrı anahtar | Tasarlandı |
| C-04 | Ebeveynin inceleme, silme, toplamayı durdurma hakkı | Evet | md. 15, 17, 18 | md. 11 | Ebeveyn paneli (Çevrim içi -> Verilerim): `dataSummary` ile incele, `exportData` ile zip indir/paylaş, çevrim içini durdur, `accountDelete` ile sil (4 haneli sayı + taze kapı, 30 gün geri alma, `deletionCancel`); sözleşme RGT-W01..W05 (3 arka uç), kural testleri, `online-ebeveyn.spec.ts` (B3) | Kodlandı (e-posta onay bağlantısıyla hızlı silme: sunucu hazır, e-posta gönderimi Hukuk/Ops) |
| C-05 | Onayın geri alınması | Her an | md. 7(3) | Her an | Panel (Verilerim -> Çevrim içini durdur) ve izin paneli "Onayı geri çek": `consentRevoke`; geri alınca bekleyen arkadaşlık istekleri düşer, yedek listesi/geri yükleme (Storage kuralı + işleyici) ve sosyal çağrılar kapanır, bulut senkron durur, yerel oyun sürer; E-posta bağlantısı ile geri çekme: Kodlanacak | Kodlandı (panel); e-posta bağlantısı Kodlanacak |
| C-06 | Çocuktan gereğinden fazla bilgi istememe | Evet | Evet | Evet | Serbest metin, sohbet, foto yok; takma ad = kapalı kümeden sıfat + isim | Tasarlandı |
| C-07 | Davranışsal reklam / profilleme yasağı | Evet | md. 22, 8 | Evet | Reklam ve izleme yok | Tasarlandı |
| C-08 | Çocuk dostu dil | - | md. 12(1) | md. 10 | Resimli özet; yazı okumadan anlaşılır | Tasarlandı |
| C-09 | Yaş bandı, doğum tarihi yok | Tarafsız yaş ekranı | - | Veri asgarisi | `yas-bandi-silme-disa-aktarma.md`; ekran yönlendirmesiz, yalnızca ilk çevrim içi kullanımda; cihaza yalnız bant (+ kaba ülke) (B2) | Kodlandı |
| C-10 | Herkese açık yüzeyler çocuklara kapalı | Evet | Evet | Evet | `visibility == public` yalnız `ageBand == adult` (kural + `ab` talebi + `visibilitySet`) | Kodlandı |
| C-11 | Ülkeye göre ebeveyn izni yaşı | 13 (COPPA) | md. 8: 13-16 ülkeye göre | TR: temkinli 18 | `age-policy.ts` `CONSENT_AGE_BY_COUNTRY`; bilinmeyen ülke 18; sunucuda `consentModeFor` | Kodlandı; değerler Hukuk |
| C-12 | Kids Category / karma kitle kipi | Evet | Evet | Evet | `audienceMode` (`VITE_AUDIENCE_MODE`, `MINIK_AUDIENCE_MODE`): `kids` herkese 13 altı kuralları; tanınmayan değer `kids` | Kodlandı; mağaza kararı ürün sahibi |
| C-13 | Çocuk yüzeyinde serbest metin yok (takma ad) | Evet | Evet | Evet | 13 altı ve 13-17 kapalı küme; yetişkin serbest metin + sunucu ad süzgeci; yetişkin takma adı 13 altı izleyiciye gönderilmez | Kodlandı |
| C-14 | Her arkadaşlık tek tek doğrulanabilir ebeveyn onayı (karşı taraf hangi bant olursa olsun) | Evet (ifşa) | Makul çaba | Temkinli | `friendResolve`: onaylayan tarafta `friendsVisit` onayı (`consent_required`), ebeveyn gereken tarafta VPC doğrulamalı onay (`parent_approval_required`), etkinleştirmede yeniden denetim; `firestore.rules` `friends`/`friendRequests` yazımı kapalı, onaysız okuma kapalı; SOC-W17..W22, `parent-area.test.ts`, kural testleri | Kodlandı; yetişkin ↔ 13 altı ilişkisine izin: Hukuk |
| C-16 | Vitrin/Keşfet: çocuk içeriği yabancıya gitmez; fotoğraf kamera değil, üst verisiz, insan onaylı; puan/sıralama yok | Evet | Evet | Evet | `canSee`/`discoverList` sunucu kararı + Firestore/Storage kuralları; küratörlük yalnız `public` yetişkin içeriğe; `inspectShowcasePhoto` (EXIF/IPTC/yorum yasağı); SHW-W01..W09, DSC-W01..W02, kural testleri (B5) | Kodlandı; fotoğraf için hukuk/mağaza görüşü: Hukuk |
| C-15 | Raporla / engelle çocuk için kolay, not alanı yok (13 altı) | - | - | - | Ziyaret HUD'unda ve gelen çıkartmada "bir şey yanlış" paneli (hazır kategoriler + engelle, kapı yok); sunucu `kids` kipi dahil geçerli banda göre notu saklamaz; engelleri yalnız ebeveyn alanı kaldırır | Kodlandı |

## 3. Veri sahibi hakları

| Hak | GDPR | KVKK | Karşılık | Süre |
|---|---|---|---|---|
| Erişim / kopya | md. 15, 20 | md. 11(b) | `exportData` Function; `.minik` + okunur döküm | İstekten itibaren en geç 30 gün; hedef anında |
| Düzeltme | md. 16 | md. 11(d) | Profil takma adı/amblem uygulama içinden değişir | Anında |
| Silme | md. 17 | md. 7, 11(e) | 30 gün geri alma pencereli silme; hemen silme seçeneği | 30 gün (en geç 60 gün yedekler dahil) |
| İşlemeyi durdurma / itiraz | md. 18, 21 | md. 11(f) | Çevrim içi anahtarlar; onay iptali | Anında |
| Otomatik karar itirazı | md. 22 | md. 11(g) | Her ret için insan incelemeli itiraz | 72 saat (P2) |

## 4. Moderasyon ile ilgili

| # | Gereklilik | Karşılık |
|---|---|---|
| M-01 | Reddedilen ad metni saklanmaz; yalnız özet ve kategori | `docs/33` §3.4 kural 5; kuyrukta `text` kararla silinir |
| M-02 | Moderatör asgari veri görür (e-posta, ebeveyn kimliği, cihaz bilgisi, arkadaş listesi görünmez) | Admin aracı bu alanları okumaz; kurallar kuyruk belgesine bunları koymaz |
| M-03 | Her karar değiştirilemez kayıt | `decisions`, `auditLog` yalnız sunucu yazar |
| M-04 | Çocuk güvenliği yasa dışı içerik: kaldır, kanıtı güvenli sakla, yetkili mercilere bildir | `olay-mudahale.md` §4; hukukçu doğrular |
| M-05 | Çocuk profilindeki her yaptırım ebeveyne bildirilir | Yaptırım Function'ı bildirim üretir |

## 5. Kapı öncesi kontrol (1.5)

1. Hukuk incelemesi ADR'si yazıldı (U-08, U-09, C-01 yöntemleri).
2. DPA'lar imzalandı; veri bölgesi AB.
3. `pnpm lint`, `node scripts/check-backend-security.mjs` temiz.
4. Silme testi: silme sonrası sorguda 0 belge (MOD-C06).
5. Onaysız yazma reddi kural testi (MOD-C01).
6. Gizlilik politikası ve mağaza gizlilik etiketleri çevrim içi gerçeğe göre güncellendi (`docs/store/gizlilik-*.md`).
