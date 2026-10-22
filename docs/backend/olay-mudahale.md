# Olay müdahale el kitabı

> Kapsam: 1.5 çevrim içi. 1.0 çevrimdışıdır; olay sınıfı yalnızca yerel kayıt bozulmasıdır. Rol: olay sahibi (adı belli kişi) + yedek. Her olay için kısa olay kaydı (zaman, etki, neden, düzeltme) `docs/kararlar/` altında tutulur; kişisel veri içermez.

## 0. Ortak adımlar

1. **Tespit**: kullanıcı raporu, Functions hata oranı, Crashlytics yok (toplanmaz) -> mağaza yorumları, destek e-postası, SLA/uyarı paneli.
2. **Sınıflandır**: S1 (veri ihlali, çocuk güvenliği, kayıp para), S2 (satın alma veya kayıt hizmeti kesintisi), S3 (kısmi hata).
3. **Sınırla**: önce uzaktan bayrakla özelliği kapat (`config/flags`: `social.discovery`, `social.publish_paused`, `sync.enabled`, `iap.server_verify`). Çevrimdışı oyun bundan etkilenmez.
4. **İletişim**: S1/S2 için destek sayfası ve ebeveyn e-postası şablonları (sade dil).
5. **Düzelt, doğrula, kapat**: kök neden, düzeltme, regresyon testi, olay kaydı, gerekirse kural/CI denetimi ekle.

## 1. Kayıt bozulması (yerel veya bulut)

| Belirti | Müdahale |
|---|---|
| Yerel kayıt okunamıyor | İstemci otomatik: bozuk dosyayı `corrupt/` karantinasına alır, son sağlam anlık görüntü + günlük ile kurtarır, olmazsa günlük yedek, sonra adlı yedek (`docs/39`). Oyuncuya yalnız özet ekran |
| Bulut kayıt doğrulaması (checksum/şema) başarısız | Sunucu dosyayı `incoming/`den terfi ettirmez; istemciye `rejected`; yerel kayıt asıl kalır. Hata oranı artarsa `sync.enabled=false` |
| Toplu bozulma (hatalı sürüm) | Sürümü durdur (`config/minVersion` ile geri çek veya düzeltme sürümü), `saves/*/history` son 3 sürümden geri yükleme betiği, etkilenen profilleri sorgula, ebeveyne bildir |
| Çatışma kopyası şişmesi | `conflict/` 30 günlük TTL; sayaç yüksekse protokol hatası aranır |
| Yanlışlıkla silme | 30 gün geri alma penceresi; pencere sonrası yalnız yedekten (60 gün) |

Kural: bulut hiçbir zaman yerel kaydın üzerine sessizce yazmaz; geri yükleme her zaman oyuncu onayıyla.

## 2. Satın alma kesintisi

| Belirti | Müdahale |
|---|---|
| Sunucu doğrulaması çalışmıyor | `iap.server_verify` kapanır; yerel yetki önbelleği geçerli kalır, bekleyen satın almalar kuyruğa alınır ve geri gelince işlenir (idempotent `txId`) |
| Mağaza bildirimi (Apple/Google) gecikiyor | İşlem tekrar sorgulanır; yetki yalnız doğrulanınca verilir; "geri yükle" yolu açık tutulur |
| Çift yetki / İnci defteri tutarsızlığı | `pearlLedger` değiştirilemezdir; düzeltme ters kayıt ile; hesaplama yeniden yürütülür; etkilenenler listelenir |
| İade / geri alma (revoke) | Mağaza bildirimi ile `entitlements` kapatılır; yerel önbellek açılışta uzlaşır |
| Sahte makbuz denemesi | Reddet, `trust` düşür, `purchases` kaydına işaret |

Oyuncunun kesintide kaybı sıfır olmalı: satın alınmış içerik "geri yükle" ile mağaza hesabından geri gelir.

## 3. Güvenlik ihlali (secret sızıntısı, yetkisiz erişim)

1. **Sızıntı**: ilgili anahtarı hemen döndür (rotate) ve iptal et; servis hesabı/anahtar için erişim günlüklerini tara; Git geçmişi temizliği gerekirse (anahtar zaten iptal edildi) yapılır. `node scripts/check-backend-security.mjs` kapıdır; CI kırmızıyken birleştirme yok.
2. **Kural hatası ile açık erişim**: etkilenen yolu `if false` ile kapat (acil dağıtım), açık kalma penceresini Firestore denetim günlüklerinden belirle, erişilen belgeleri listele.
3. **Moderatör hesabı ele geçirildi**: `moderator` talebini kaldır, oturumları iptal et, `auditLog` ile yapılan işlemleri tara, hatalı kararları geri al.
4. **Veri ihlali bildirimi**: ihlal kişisel veriyi etkiliyorsa
   - 72 saat içinde yetkili makama bildirim (GDPR md. 33: gözetim makamı; KVKK: Kurul, en kısa sürede ve 72 saat içinde),
   - yüksek risk varsa etkilenen ebeveynlere doğrudan bildirim (md. 34): ne oldu, hangi veri, ne yapmalı, iletişim,
   - kayıt tutulur (olay, etki, önlemler).
   Metinler hukukçu onaylı şablondur. Toplanmayan veriler (ad, konum, foto) olay etkisini sınırlar.
5. **Sonrası**: kök neden analizi, kural testi ve tarama deseni eklenir, politika gerekiyorsa güncellenir.

## 4. Çocuk güvenliği olayı (yasa dışı içerik, tehdit)

1. Araçtan "yasal bildirime yükselt"; içerik derhal gizlenir (P0, 24 saat).
2. Kanıt güvenli saklanır (denetim görselleri + kararlar; erişim yalnız olay sahibi); silme TTL'si bu içerik için durdurulur.
3. Yürürlükteki hukuka göre yetkili mercilere bildirim; hukukçu üzerinden.
4. Profil çevrim içi erişimi kapatılır (yaptırım basamağı 3 / yasa dışı satırı); ebeveyne bildirim hukukçu şablonuyla.
5. Moderatör refahı: olayı tek kişiye bırakma; destek yolu tanımlıdır.

## 5. Hizmet kesintisi (Firebase/Google)

- Uygulama çevrimdışı çalışır; kesintide yalnız senkron ve sosyal etkilenir. İstemci `capabilities()` ile sessizce çevrimdışı kalır; hata ekranı yok.
- Durum sayfası/mağaza sayfası notu; kesinti sonrası senkron kuyruğu sırayla işlenir (idempotent).
- Maliyet patlaması: bütçe uyarısında hız sınırları sıkılaştırılır, herkese açık yüzeyler kapatılır.

## 6. Tatbikat

1.5 kapısından önce: bir kayıt kurtarma, bir kural-acil-kapatma ve bir ihlal bildirimi kağıt tatbikatı yapılır; sonuçlar olay kaydına yazılır. Yılda bir tekrar.
