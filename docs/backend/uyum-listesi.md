# KVKK / GDPR / COPPA uyum listesi

> Tasarım girdisidir, hukuki görüş değildir. Kapı: 1.5 öncesi hukuk incelemesi (`docs/33` §3.10). Durum kolonu: Tasarlandı (belge/kural var), Kodlanacak (1.5), Hukuk (görüş bekler).

## 1. Ortak ilkeler

| # | Gereklilik | Dayanak | Karşılık | Durum |
|---|---|---|---|---|
| U-01 | Veri asgarisi | COPPA; GDPR md. 5(1)(c), 25; KVKK md. 4 | `veri-envanteri.md` kesin liste; doğum tarihi, ad, foto, konum yok | Tasarlandı |
| U-02 | Amaçla sınırlılık | GDPR md. 5(1)(b); KVKK md. 4 | Her alan için amaç sütunu; yeni alan ADR ister | Tasarlandı |
| U-03 | Saklama sınırı | COPPA yazılı saklama politikası; GDPR md. 5(1)(e); KVKK md. 7 | Envanterde süre; TTL ve zamanlanmış silme işleri | Kodlanacak |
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
| C-01 | Doğrulanabilir ebeveyn onayı | Evet | Makul çaba | Açık rıza, veli | `ebeveyn-onayi-vpc.md`; `ConsentRecord` | Kodlanacak |
| C-02 | Onay olmadan veri yok | Evet | Evet | Evet | Kurallar `hasConsent()`; Functions girişinde denetim | Kodlanacak |
| C-03 | Üçüncü kişiye ifşa için ayrı onay | Evet | Evet | Evet | "Arkadaşlar ve ziyaret" ayrı anahtar | Tasarlandı |
| C-04 | Ebeveynin inceleme, silme, toplamayı durdurma hakkı | Evet | md. 15, 17, 18 | md. 11 | Ebeveyn paneli: dışa aktar, sil, anahtar kapat | Kodlanacak |
| C-05 | Onayın geri alınması | Her an | md. 7(3) | Her an | E-posta bağlantısı + panel; geri alınca çevrim içi kapanır, yerel oyun sürer | Kodlanacak |
| C-06 | Çocuktan gereğinden fazla bilgi istememe | Evet | Evet | Evet | Serbest metin, sohbet, foto yok; takma ad = kapalı kümeden sıfat + isim | Tasarlandı |
| C-07 | Davranışsal reklam / profilleme yasağı | Evet | md. 22, 8 | Evet | Reklam ve izleme yok | Tasarlandı |
| C-08 | Çocuk dostu dil | - | md. 12(1) | md. 10 | Resimli özet; yazı okumadan anlaşılır | Tasarlandı |
| C-09 | Yaş bandı, doğum tarihi yok | Tarafsız yaş ekranı | - | Veri asgarisi | `yas-bandi-silme-disa-aktarma.md` | Tasarlandı |
| C-10 | Herkese açık yüzeyler çocuklara kapalı | Evet | Evet | Evet | `visibility == public` yalnız `ageBand == adult` | Kodlanacak |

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
