# 54 — MVP Sonrası: 1.0.x, 1.1, 1.2, 1.5, 1.6

> Kapsam: 1.0.x yamaları | 1.1–1.2 (çevrimdışı içerik; 1.3–1.4 yalnızca §3.1 özet satırı) | 1.5 (çevrim içi açılış) | 1.6 (meydan okuma, keşif, kulüp). 2.0 ve uzun vade `docs/55`.

## 1. Amaç ve ilkeler

- 1.0'dan sonra her sürümün **ne içerdiği, neye dayandığı ve hangi karar kapısından geçince başladığı/yayınlandığı** burada tanımlanır.
- Her sürümün iki kapısı vardır: **giriş kapısı** (bu sürüme emek harcamaya değer mi?) ve **çıkış kapısı** (yayınlanabilir mi?). Giriş kapısı geçilmeden o sürümün dalı açılmaz.
- 1.1–1.2 çevrimdışıdır: sunucu yok, içerik mağaza güncellemesiyle gelir. Çevrim içi katman **ayrı bir karardır** (plan §11.1 Faz 14) ve 1.0'ın başarısı onu haklı çıkarmıyorsa hiç yapılmayabilir; oyun o durumda da eksiksizdir.
- Yeni sürüm eski oyuncudan bir şey geri almaz: hiçbir içerik silinmez, hiçbir ücretsiz özellik ücretli olmaz, kayıt her zaman ileri taşınır (geçiş zinciri, `docs/39`).
- K15 ve K20 tüm sürümlerde geçerlidir: zamanlayıcı yok; yaratıcılık paraya ya da öğütmeye kilitlenmez.
- Çevrim içi açıldıktan sonra da oyun çevrim içi kapalıyken eksiksiz çalışır (plan §7.10 sözleşmesi).
- **Ara açılım yazım yükü (docs/24 §3.12, eco4).** Her içerik sürümü, ilerleme puanı (Emek Puanı + CP / 5) adımlarında açılan küçük "yeni seçilebilir şey" getirir (renk, desen, dekor varyantı, parça türü; `unlock: progress_gte`). Simülatörün A2/A3 yeşili için gereken adet: 1.0 = 858 (gerçek içerikte karşılandı: 947 varyant kilidi), 1.1 = 445, 1.2 = 1.383, 1.3 = 1.260, 1.4 = 3.126 (toplam 7.072). Sürüm paketi bu adedi karşılamıyorsa A2/A3 kırmızıya döner; adım başına birden çok varyant sayılabilir (1.0'da 1,1).

## 2. Kararlar

| Karar | Bu sürümlere etkisi |
|---|---|
| K0 | 1.1–1.2 sunucusuz. 1.5 çevrim içi katmanı açar; mimari 1.0'da hazırdır. |
| K5 | Festival Bileti 1.1–1.2 içerik sürümlerinde (varsayılan dağılım 1.2), **tüketilmeyen ve süresiz** olarak. Ada Kulübü 1.6'da, isteğe bağlı. |
| K10 | 1.5 ziyareti asenkron ve salt-okunurdur; iletişim yalnızca 8 hazır çıkartma. Serbest sohbet hiçbir sürümde yok. |
| K11 | 1.5'te İnci, yetkiler, etkinlik ödülü ve yayınlanan UGC sunucu-otoriter olur; `wallet` modülü uygulama değiştirir. |
| K12 | 1.5'te Firebase (Auth, Firestore, Cloud Storage, Cloud Functions, Hosting/CDN, App Check). |
| K14 | Çevrim içi özellikler varsayılan kapalı; yalnızca ebeveyn kapısı + doğrulanabilir ebeveyn onayıyla açılır. |
| K17 | Ek diller dil paketi olarak 1.1'den itibaren; kod değişmez. |

## 3. Kurallar ve akışlar

### 3.1 Sürüm özeti

| Sürüm | Tür | Hedef zaman (1.0 yayınından sonra) | Tek cümleyle amaç |
|---|---|---|---|
| 1.0.x | Yama | 0–4 hafta | Hata ve denge düzeltmeleri; piyasa verisini toplama |
| 1.1 | Çevrimdışı içerik | 6–9. hafta | AS tavanı 28 ve 26 parsel, 4 bina (Terzi, Liman, Müze, Sanat Stüdyosu), Ada Günlüğü, Yaşayan eser, video, ilk ek dil |
| 1.2 | Çevrimdışı içerik | 11–14. hafta | AS tavanı 32 ve 30 parsel, kalan 4 bina (Sera, Foto Stüdyosu, Plaj ve Havuz, Oyun Parkı), L6–7, 300 parça, ev iç mekânı, Festival Bileti, yetişkin yaratım araçları |
| 1.3 | Çevrimdışı içerik | ~12. ay | AS tavanı 36 ve 33 parsel, yeni koleksiyon kitapları, ikinci mevsim döngüsünün başı, yeni parça aileleri (plan §10.2; ayrıntı `docs/55`) |
| 1.4 | Çevrimdışı içerik | ~18. ay | AS tavanı 40 ve 36 parsel, "Ada Ustası" unvanı, AS 40 sonrası Ada Defteri kilometre taşları (`docs/63` §3.9) |
| 1.5 | Çevrim içi açılış | 4–6. ay (karar kapısına bağlı) | Hesap, bulut kayıt, arkadaş, ziyaret, tepki, CDN, İnci satışı |
| 1.6 | Çevrim içi genişleme | 1.5'ten 6–10 hafta sonra | Gönderimli meydan okuma, keşif rafları, Ada Kulübü |

Ritim (plan §11.3): 1.0–1.x döneminde 3–4 haftada bir mağaza güncellemesi; 1.5'ten sonra haftalık meydan okuma, 2 haftada içerik damlası (CDN), 6–8 haftada mevsim.

### 3.2 1.0.x — ilk ay

| İş | Ayrıntı |
|---|---|
| Hızlı yama | P0/P1 için mağaza hızlandırılmış inceleme süreci (provası yayından önce yapılmış olmalı, `docs/64`) |
| Denge | Ekonomi simülatörü gerçek geri bildirimle yeniden koşulur; yalnızca içerik verisi değişir (kod değil) |
| Veri kaynakları | Mağaza metrikleri (indirme, elde tutma, gelir, puan), mağaza çökme panoları, yorumlar, destek e-postaları, beta grubunun elle gönderdiği tanılama dosyaları |
| Yapılmayan | Yeni özellik. İlk ay yalnızca düzeltme |

**Çıkış kapısı (1.0.x -> 1.1 çalışması):** açık P0/P1 = 0; çökmesiz oturum >= %99.5; son 14 günde kayıt kaybı bildirimi 0.

### 3.3 1.1 ve 1.2 — çevrimdışı içerik güncellemeleri

**Giriş kapısı (ikisi için ortak):** G13 geçilmiş (genel yayın yapılmış) ve 1.0.x çıkış kapısı sağlanmış. İçerik sırası piyasa verisine göre değişebilir; aşağıdaki dağılım varsayılandır.

**1.1 içeriği**

| Kimlik | Özellik | Neden şimdi | Bağımlılık |
|---|---|---|---|
| EK07 (genişleme) | AS tavanı 25 -> 28, parsel tavanı 22 -> 26; saklanan taşma CP geriye dönük işlenir | Ömürlük eğri (plan §3.2): aktif oyuncu 1.0 tavanına ~90. günde varır; 1.1 ondan önce gelir | - |
| BN05 (ilk 4) | Terzi, Liman (Keşif Balonu ile), Müze, Sanat Stüdyosu | Liman Keşif Balonu'nu getirir ve NPC Varış Noktası kıyıdaki iniş taşından Liman'a taşınır; Sanat Stüdyosu editör kaplamalarını getirir; Terzi ve Müze `docs/10`. Boya/alaşım 1.1'de Laboratuvar L4+ yüzey efektidir (Laboratuvar 1.0'dadır) | BN01 |
| IL11 | Keşif Balonu (beklemesiz kısa keşif mini oyunu) | Yeni malzeme/keşif kaynağı | Liman |
| IL10 | Ada Günlüğü | Bağlılık; en yüksek puanlı 1.1 özelliği (P = 5) | SN04, TM02 |
| YR19 | Yaşayan eser (yaratıma oturma/ışık/ses noktası; sakinler kullanır) | Yaratımın adada işlev kazanması; S1 ölçütünü (yeniden yaratma isteği) besler | YR05, CN01 |
| YR20 | Ezgi Kutusu | Müzik Stüdyosu'na yaratıcı derinlik | SN06, YR12 |
| SN13 | Yörünge klibi (6–10 sn) | Paylaşılabilir video; yerel eklenti, olmazsa "ekran kaydı rehberi" | SN04 |
| MG07 | İlk ek dil: İngilizce (dil paketi) | Pazar genişlemesi; altyapının gerçek kanıtı | TM07 |
| MG08 | Çoklu yerel profil | Aynı cihazı paylaşan kardeşler (`docs/57` madde 107) | TM02, MG03 |
| IL14 | 1 yeni mevsim paketi | Gömülü etkinlik takvimi | IL06 |
| CN05 | 1 yeni hayvan | Koleksiyon | CN04 |
| - | Yerleşim ön ayarları (2 yuva); bitki fırçası 1.0'dadır (`docs/57` madde 11) | `docs/57` madde 6 | YL01 |
| - | 1.0'dan kesilenler (varsa) | `docs/52` §3.5 A listesi | - |
| İçerik | +60 dekor, +30 karakter parçası, +10 tarif, +15 görev, 1 satılık tema paketi | - | İçerik hattı |

**1.2 içeriği**

| Kimlik | Özellik | Neden şimdi | Bağımlılık |
|---|---|---|---|
| EK07 (genişleme) | AS tavanı 28 -> 32, parsel tavanı 26 -> 30 | Zaman eğrisindeki 6 ay (AS 28–29) ve ~10. ay hedefleri; AS 36 / 40 1.3 / 1.4'te | - |
| BN05 (kalan 4) | Sera, Foto Stüdyosu, Plaj ve Havuz, Oyun Parkı | 24 çekirdek bina tamamlanır; Foto Stüdyosu poz/filtre çeşidini getirir | BN01 |
| BN06 | L6–7 | Geç oyun derinliği; her seviye yine silüet + yeni eylem | BN02 |
| BN07 | Ev iç mekânı | Dekoratör oyuncu tipi için ikinci sahne | BN01, SN01, YL01 |
| YR24 | 300 parça bütçesi | Yetişkin oyuncunun büyük eserleri; min cihazda pişirme süresi ve bellek ölçümü şart | YR05, TM12 |
| YR21 | Sahne modu | Resimli öykü/çizgi roman sayfası; paylaşım içeriği | SN04, KR04, CN01 |
| YR22 | Kural blokları (yazısız, 2 bloklu) | Canlandır'ın bir üst basamağı | YR12 |
| YR23 | Desen üreteci | Kumaş/duvar kâğıdı | YR10 |
| IL12 | Festival Bileti (tüketilmeyen, süresi dolmaz) | Mevsimlik gelir; FOMO'suz | IL06, MG01 |
| IL13 | Anı Dükkânı | İlk gömülü etkinliğin yıl dönümünden önce hazır olmalı | IL06 |
| IL14 | 1 yeni mevsim paketi | - | IL06 |
| MG07 | İkinci ek dil (pazar verisine göre) | - | TM07 |
| - | Mevsim görünümü seçimi, X-ışını, "içine gir" grup düzenleme, arama toleransı, öğretici tekrarı | `docs/57` madde 24, 32, 30, 39, 42 | - |
| İçerik | +80 dekor, +40 karakter parçası, +15 tarif, +20 görev, 1 satılık tema paketi, 1 yaratıcı parça paketi | - | İçerik hattı |

**Çıkış kapısı (her çevrimdışı içerik sürümü için aynı):**

| # | Ölçüt |
|---|---|
| 1 | İçerik doğrulayıcı 0 hata; oturma testi 0 hata (yeni parçalar tüm eskilerle sınanmış) |
| 2 | Önceki tüm sürümlerin altın kayıt dosyaları yükleniyor |
| 3 | Bütçe testleri tüm cihaz katmanlarında yeşil; uygulama boyutu bütçe içinde (`docs/37`) |
| 4 | Yerleşim taraması 0 taşma (yeni dil varsa o dil dahil) |
| 5 | Ekonomi simülatörü yeni içerikle 5 profilde hedef eğride |
| 6 | Yeni ikonlar kalite kapılarından geçmiş |
| 7 | Satılan yeni ürünler iki mağazada onaylı, sandbox testleri yeşil |
| 8 | YR24 için ek: 300 parçalı yaratımın pişirmesi min cihazda §8'deki süre ve bellek sınırında |
| 9 | Ek dil için ek: ana dili o dil olan en az 1 kişinin son okuması |

### 3.4 1.5 — çevrim içi açılış

**Giriş karar kapısı (çevrim içi karar kapısı)** — plan §15 soru 8'in cevabı. Hepsi sağlanmadan Faz 14 başlamaz. Eşikler öneridir (§8); ürün sahibi Faz 0'da kesinleştirir.

| # | Koşul | Kaynak |
|---|---|---|
| Ç1 | 1.0 genel yayınından en az 60 gün geçmiş | Takvim |
| Ç2 | G13 eşikleri sürüyor: D1 >= %40, D7 >= %15; ek olarak D30 >= %6 | Mağaza panoları |
| Ç3 | Çökmesiz oturum >= %99.5; mağaza puanı >= 4.3 | Mağaza panoları |
| Ç4 | Son 3 ayın ortalama aylık net geliri, öngörülen aylık çevrim içi işletme maliyetinin (Firebase + moderasyon emeği) en az 3 katı | Mağaza gelir raporu + §8 maliyet modeli |
| Ç5 | Oyuncu talebi: yorumlarda ve destek iletilerinde bulut kayıt/arkadaş/ziyaret talebi en sık 3 istek arasında | Yorum taraması |
| Ç6 | Moderasyon sahibi ve yedeği belirlenmiş; SLA yazılı (plan §15 soru 9) | Ürün sahibi |
| Ç7 | Ebeveyn onayı yöntemi seçilmiş ve hukuken gözden geçirilmiş; veri envanteri, gizlilik politikası ve mağaza formlarının çevrim içi sürümleri taslak halinde | `docs/42`, `docs/64` |
| Ç8 | Sahte sunucu sözleşme testleri güncel 1.x kod tabanında yeşil | CI |
| Ç9 | Üretimde en az 2 çevrimdışı içerik sürümü sorunsuz yayınlanmış (ekip ritmi kanıtlı) | Sürüm geçmişi |

Kapı geçilmezse: çevrimdışı içerik ritmi sürer (1.3, 1.4), 90 gün sonra yeniden değerlendirilir. Ç2–Ç4 iki değerlendirmede de tutmazsa çevrim içi katman rafa kalkar; oyun çevrimdışı ürün olarak sürdürülür.

**1.5 içeriği**

| Kimlik | Özellik | 1.0'da hazır olan | 1.5'te yapılan |
|---|---|---|---|
| CV01 | Hesap bağlama | `AccountService` arayüzü, yerel `playerId` | Misafir kimliği ebeveyn hesabına bağlanır (ebeveyn kapısı + onay); yaş bandı; hesap silme (30 gün geri alma) |
| CV02 | Bulut kayıt ve çatışma ekranı | Kayıtta `deviceId`, `seq`, sürüm vektörü, `integrity`; sözleşme testleri | Firestore üst veri + Cloud Storage `.minik`; iki kartlı çatışma ekranı; seçilmeyen 30 gün yedekte |
| CV03 | Arkadaşlar | `Friend` şeması boş | Yan yana QR eşleşmesi ya da ebeveynin girdiği kod; yabancıdan istek gelemez |
| CV04 | Çevrim içi salt-okunur ziyaret | Ziyaret modu ve `IslandSnapshot` kullanımda | Yalnızca taşıma katmanı |
| CV05 | Tepkiler (8 çıkartma) | `Reaction` şeması boş | Hız sınırı; ev sahibinin adasında çıkartma bulma |
| CV06 | CDN içerik teslimi | Manifest + hash'li paket biçimi | `RemoteContentService` uygulaması; fark indirme |
| CV07 | Uzaktan yapılandırma, acil kapatma | `flags.json` anahtarları | Aynı anahtarlar uzaktan beslenir |
| CV08 | Ürün analitiği | Olay adları ve şeması sabit; yerel halka tampon | Birinci taraf; olay akışı yalnızca ebeveyn kapısından doğrulanmış profillerden ve ebeveyn onayıyla, çocuk profillerinden asla; politika uygun değilse yapılmaz |
| CV09 | İnci satışı | `wallet` modülü izole | Tüketilen ürün; Cloud Functions'ta doğrulama; idempotent teslim; 3 dk geri al penceresi |
| CV10 | Moderasyon hattı | Yerel filtre, `nameStatus: local_ok` | Sunucu filtresi, onaylanana kadar yalnız sahibine görünür, şikâyet, inceleme kuyruğu |
| CV11 | Derin bağlantı | Kartta yalnızca oyun adı + amblem; bağlantı/URL yok | Paylaşım kartı -> ada ziyaret bağlantısı (tahmin edilemez, iptal edilebilir) |
| CV16 | Ebeveyn paneli | Ebeveyn alanı, harcama sınırı | Süre, harcama, sosyal özet; tek dokunuşla veri silme |

**1.5'in vazgeçilmez çocuk koruma şartları** plan §7.10'daki sözleşmedir; bu dosya yinelemez, `docs/29`, `docs/33`, `docs/42` ayrıntılandırır.

**Çevrimdışı dönem kayıtlarının kabulü (geçiş akışı):**

1. Oyuncu (ebeveyn) çevrim içi özellikleri açar, hesap bağlar.
2. İstemci yerel kaydı yükler; sunucu `integrity` alanı + makullük denetimi uygular (AS'ye göre azami kaynak/nesne).
3. Geçen kayıt ilk bulut anlık görüntüsü olur. İnci bakiyesi: çevrimdışı dönemde **kazanılmış** İnci, makullük tavanına kadar kabul edilir (§8).
4. Geçemeyen kayıt **reddedilmez ve silinmez**: ada bulutta saklanır, yalnızca sunucu-otoriter alanlar (İnci) tavana çekilir; oyuncuya sakin bir açıklama gösterilir.
5. Hiçbir adım yerel kaydı değiştirmez; çevrim içi kapatılırsa oyuncu aynı yerel kayıtla devam eder.

**Açılış sırası (kademeli, bayraklarla):**

| Aşama | Açılan | Geçiş koşulu |
|---|---|---|
| A | CV06, CV07 (CDN, uzaktan yapılandırma) — oyuncuya görünmez | 2 hafta sorunsuz; acil kapatma tatbikatı yapılmış |
| B | CV01, CV02 (hesap, bulut kayıt) — kapalı beta | Çatışma senaryoları gerçek cihazlarda yeşil; 0 veri kaybı |
| C | CV01, CV02 genel; CV16 | Destek yükü kaldırılabilir düzeyde |
| D | CV03, CV04, CV05, CV10, CV11 — kapalı beta, sonra genel | Moderasyon SLA'sı 2 hafta tutmuş |
| E | CV09 (İnci satışı) | Satın alma doğrulama ve iade senaryoları yeşil |
| F | CV08 (analitik) | Politika ve ebeveyn onayı akışı onaylı |

**Çıkış kapısı (G14):** sözleşme testleri gerçek backend'de yeşil; çevrimdışı dönem kayıtları sorunsuz yükseliyor; kapalı beta tamam; çevrim içi kapatılınca oyun eksiksiz çalışıyor (uçak modu testi yinelenir); Güvenlik Kuralları testleri yeşil; sunucu yedeği geri yükleme tatbikatı yapılmış; olay müdahale el kitabı yazılı; oyuncu başına maliyet §8 bütçesinde.

### 3.5 1.6 — meydan okuma, keşif, kulüp

**Giriş kapısı:**

| # | Koşul |
|---|---|
| 1 | 1.5 genel yayınından en az 6 hafta geçmiş |
| 2 | Moderasyon SLA'sı son 4 haftada tutmuş; inceleme kuyruğu birikmiyor |
| 3 | Arkadaş çemberi içinde yayınlanan içerikte doğrulanmış ihlal oranı §8 eşiğinin altında |
| 4 | Sunucu maliyeti/oyuncu bütçe içinde |
| 5 | Ada Kulübü için: İnci satışı ve bulut kayıt 4 hafta sorunsuz; abonelik mağaza kuralları ve iptal akışı gözden geçirilmiş |

**İçerik**

| Kimlik | Özellik | Kural |
|---|---|---|
| CV12 | Haftalık meydan okuma (gönderimli) | Tema verilir; yaratım/bölge fotoğrafı gönderilir. Sıralama yok. Katılım ödülü herkese aynı; vitrine çıkana yalnızca rozet. 1.0'daki yerel haftalık tema (IL07) aynı tema listesini kullanır |
| CV13 | Herkese açık keşif rafları | Raflar: yeni, sıcak, rahat, komik, güzel, sıra dışı (tepki türüne göre). Çocuk profillerine kapalı (ne görünür ne yayınlar). Yayın için hesap yaşı + hız sınırı; şikâyet eşiğinde otomatik gizleme |
| CV14 | Ada Kulübü (isteğe bağlı üyelik) | Bulut plan yuvası x3, kıyafet yuvası x3, aylık İnci, ayda 1 özel set, foto çerçeveleri. Oynanış gücü yok; iptal edince kazanılanlar kalır. Yerel 200 plan yuvası ücretsiz kalır |

**Çıkış kapısı:** kapalı betada uygunsuz içeriğin herkese açık yüzeye ulaşma sayısı 0; keşif rafları tek bayrakla kapatılabiliyor ve kapatma tatbikatı yapılmış; üyelik satın alma, yenileme, iptal, iade, aile paylaşımı (yalnızca iOS) senaryoları yeşil; çocuk profiliyle keşif yüzeyine hiçbir yoldan ulaşılamadığı test edilmiş.

### 3.6 Sürümler arası değişmez kurallar

| Kural | Denetim |
|---|---|
| Varlık kimliği silinmez, yeniden kullanılmaz | İçerik doğrulayıcı |
| Eski planlar açılır (aynı sürüm -> remap -> miras mesh -> gri yer tutucu) | Her sürümde "her planı yükle" botu |
| Kayıt ileri taşınır; eski uygulama yeni kaydın üzerine yazmaz | Altın dosya testleri |
| Ücretsiz olan ücretli olmaz | İçerik doğrulayıcı: `price` eklenen mevcut tanım hata verir |
| Her mevsim içeriğinin en az yarısı ücretsiz | İçerik doğrulayıcı (`docs/57` madde 76) |
| Yeni içerik kod gerektirmez | İçerik-yalnız sürümde `packages/core` farkı boş olmalı |
| Çevrim içi kapalıyken oyun eksiksiz | Her çevrim içi sürümde uçak modu testi |

## 4. Veri

Sürüm tanımı (üretim yönetimi dosyası; oyun içeriği değildir):

```json
{
  "release": "1.1.0",
  "type": "offline_content",
  "entryGate": ["G13", "patch_exit"],
  "exitGate": ["content_validator", "golden_saves", "budgets", "layout_sweep", "econ_sim", "icon_gates", "iap_sandbox"],
  "saveVersion": 2,
  "contentVersion": "1.1.0",
  "asCap": 28,
  "parcelCap": 26,
  "features": ["BN05a", "IL10", "IL11", "YR19", "YR20", "SN13", "MG07", "MG08"],
  "flagsOn": ["journal", "video.orbitClip", "profiles.multi"],
  "migrations": ["save_1_to_2"]
}
```

Çevrim içi karar kapısı kaydı:

```json
{
  "gate": "online_go_no_go",
  "evaluatedAt": "2027-05-15",
  "criteria": {
    "daysSinceLaunch": 74, "d1": 0.43, "d7": 0.17, "d30": 0.07,
    "crashFree": 0.997, "rating": 4.5,
    "revenueToCostRatio": 3.4, "topRequests": ["bulut kayıt", "arkadaş ziyareti", "daha çok bina"],
    "moderationOwner": true, "parentalConsentReviewed": true, "contractTestsGreen": true, "offlineReleasesShipped": 2
  },
  "decision": "go",
  "adr": "docs/adr/0021-cevrim-ici-karar.md"
}
```

Örnekteki sayılar biçimi göstermek içindir; gerçek değer değildir. Çevrim içi veri modelleri (`Friend`, `Visit`, `Reaction`) için `docs/47`; senkron için `docs/40`.

## 5. Hata durumları

| Durum | Neden | Önleme | Tespit | Kurtarma |
|---|---|---|---|---|
| İçerik sürümü eski kaydı bozdu | Geçiş adımı eksik/hatalı | Altın dosya testi her sürümde | CI; yayın sonrası kayıt kaybı bildirimi | Hızlı yama; oyuncu son 3 anlık görüntü ve günlük yedekten döner |
| Yeni parça eski kıyafetle iç içe geçiyor | Oturma testi yeni x eski kombinasyonu atladı | Yeni her parça tüm mevcut parçalarla sınanır | CI oturma testi | Parça yayından çekilmez; reçete düzeltilip yeniden üretilir |
| Uygulama boyutu hücresel indirme sınırını aştı | Her sürümde içerik gömülü büyüyor | Boyut bütçesi CI'da | Paket boyutu testi | Reçeteden çalışma zamanında üretim oranı artırılır; 1.5'te CDN |
| AS tavanı genişledi, denge bozuldu | Yeni eşikler simülatörsüz girildi | Çıkış kapısı madde 5 | Simülatör alarmı | Eşikler veriyle yeniden ayarlanır |
| Çevrim içi karar kapısı belirsiz | Mağaza panoları D1/D7'yi yeterli örneklemle vermiyor | Ç2 için yedek ölçü: gönüllü beta grubu tanılama dosyaları | Panoda "veri yetersiz" | Karar 30 gün ertelenir; Ç4 ve Ç5 ağırlıklı değerlendirilir |
| 1.5 açılışında kayıt çatışması dalgası | Çok cihazlı oyuncular aynı anda bağladı | Otomatik birleştirme yok; iki kart | Çatışma ekranı gösterim sayısı | Seçilmeyen kayıt 30 gün saklı; destek kodu ile geri alma |
| Çevrimdışı kayıt makullük denetiminden geçmedi | Kurcalanmış ya da hatalı kayıt | `integrity` alanı 1.0'dan beri yazılıyor | Sunucu denetimi | Ada kabul edilir; yalnızca İnci tavana çekilir (§3.4 adım 4) |
| Moderasyon kuyruğu birikti | Tek kişilik ekip | Herkese açık yüzey 1.6'ya ertelendi; hız sınırı | Kuyruk yaşı SLA'yı aştı | Yayınlama bayrağı geçici kapatılır; bekleyen içerik yalnız sahibine görünür kalır |
| Sunucu maliyeti bütçeyi aştı | Anlık görüntü boyutu, çıkış trafiği | Oyuncu başına bütçe; küçük resim ayrı, ada ikili dosyası talep üzerine | Fatura alarmı | Ziyaret önbellek süresi artırılır; anlık görüntü sıkıştırması; son çare: ziyaret günlük sınırı |
| Çevrim içi sürümde çevrimdışı oynanış bozuldu | Bir ekran sunucu cevabını bekliyor | UI ve core yalnızca arayüzü bilir; `Null*` uygulamalarıyla test | Uçak modu testi | Yayın engeli |
| Festival Bileti FOMO algısı yarattı | Tasarım dili ("son şans") | Sayaçlı teklif yasak; eski biletler arşivde | Yorum taraması | Metin/ekran düzeltilir |
| Ek dilde taşma | Uzun metin | Sahte diller CI'da | Yerleşim taraması | Çeviri kısaltılır ya da otomatik küçültme alt sınırı devreye girer |

## 6. Test ve kabul ölçütleri

- Her sürüm için §3.3, §3.4, §3.5'teki çıkış kapısı tablosu kabul ölçütüdür.
- Sürümden bağımsız sürekli testler: altın kayıt arşivi (her sürümden), "her planı yükle" botu, oturma testi, bütçe testleri, yerleşim taraması, ekonomi simülatörü.
- 1.5 için ek test kümeleri: senkron sözleşme testleri (gerçek backend), çatışma senaryoları (iki cihaz ayrışması, eski/yeni sürüm), Güvenlik Kuralları birim testleri, hız sınırı testleri, satın alma doğrulama (iptal, iade, gecikmiş yanıt, çift teslim), çocuk profili erişim testleri (keşif, arkadaş isteği, serbest metin yüzeyi yok), acil kapatma tatbikatı.
- İçerik-yalnız sürüm testi: `packages/core` ve `packages/render` farkı boşken sürüm çıkarılabilmeli (yeni bina, dekor, kıyafet, görev, etkinlik için).
- Karar kapıları yazılı kayıt (§4) ve ADR olmadan geçilmiş sayılmaz.

## 7. Bağımlılıklar

- `docs/00` §7.10, §10.2, §11.1 (Faz 14), §11.3.
- `docs/52` (1.0 kapsamı, kesilenler), `docs/55` (2.0 ve sonrası, içerik stratejisi), `docs/59`, `docs/60`.
- `docs/25` (gelir modeli: Festival Bileti, İnci, Ada Kulübü), `docs/28` (etkinlikler), `docs/29`, `docs/32`, `docs/33` (sosyal, UGC, moderasyon), `docs/40` (bulut senkron), `docs/42` (güvenlik), `docs/43` (analitik), `docs/45` (ek diller).
- `docs/64` (mağaza formlarının çevrim içi dönemde güncellenmesi).

## 8. Yeni sabitler (öneri)

| Sabit | Değer | Not |
|---|---|---|
| AS tavanı | 1.0: 25; 1.1: 28; 1.2: 32; 1.3: 36; 1.4: 40 | Ürün kararı (plan §3.14, §10.2); parsel tavanı 1.0: 22, 1.1: 26, 1.2: 30, 1.3: 33, 1.4: 36 |
| 1.3 / 1.4 hedef zamanı | ~12. ay / ~18. ay | Plan §10.2 |
| 1.1 / 1.2 bina dağılımı | 1.1: Terzi, Liman (Keşif Balonu ile), Müze, Sanat Stüdyosu; 1.2: Sera, Foto Stüdyosu, Plaj ve Havuz, Oyun Parkı | G0'da plan değeri kabul edildi; `docs/52` §8 ve `docs/10` ile aynı |
| 1.1 içerik artışı | +60 dekor, +30 karakter parçası, +10 tarif, +15 görev | - |
| 1.2 içerik artışı | +80 dekor, +40 karakter parçası, +15 tarif, +20 görev | - |
| 300 parça pişirme sınırı (min cihaz) | <= 1.5 sn, tepe ek bellek <= 40 MB | Spike ile doğrulanır |
| Çevrim içi karar: asgari bekleme | 60 gün | Ç1 |
| Çevrim içi karar: D30 | >= %6 | Ç2; D1 ve D7 plan G13'ten |
| Çevrim içi karar: mağaza puanı | >= 4.3 | Ç3 |
| Çevrim içi karar: gelir/maliyet oranı | >= 3 | Ç4 |
| Çevrim içi karar: yayınlanmış çevrimdışı sürüm | >= 2 | Ç9 |
| Kapı geçilmezse yeniden değerlendirme | 90 gün; 2 olumsuz değerlendirmede rafa | - |
| Çevrimdışı dönemden kabul edilen azami İnci | 1.0–1.2'de kazanılabilir toplam İnci'nin %100'ü (içerikten hesaplanır) | Üstü tavana çekilir |
| Çatışmada seçilmeyen kayıt saklama | 30 gün | Plan §7.5 |
| 1.6 için ihlal oranı eşiği | yayınlanan içeriğin < %0.5'i doğrulanmış ihlal | Arkadaş çemberi döneminde ölçülür |
| 1.6 asgari bekleme | 1.5 genel yayınından 6 hafta | - |
| Sunucu maliyet bütçesi | aylık etkin oyuncu başına <= 0.02 ABD doları | `docs/57` madde 68; Firebase fiyatlarıyla Faz 14'te doğrulanır |
| Çoklu yerel profil sayısı | 3 | `docs/57` madde 107 |

**Planda bulunan ve bu dosyayı etkileyen çelişkiler (G0'da kapatıldı):**

1. K5 "(v1.2) opsiyonel Ada Kulübü" der; §3.9 "çevrim içi açıldıktan sonra"; §10.2 Ada Kulübü'nü 1.6'ya koyar. G0'da kapatıldı: Ada Kulübü 1.6 (üyelik bulut yuvası ve aylık İnci içerir; sunucu gerekir) (bu dosya uyumlu).
2. Plan §12 ve §14 herkese açık keşfin "1.2'ye" ertelendiğini söyler; §10.2 1.6 der. G0'da kapatıldı: herkese açık keşif 1.6; gönderimli haftalık meydan okuma 1.6 (bu dosya uyumlu).
3. Plan §3.12 açıklama alanını "80 kr, v1.1" diye anar; sunucu filtresi gerektiren serbest metin yüzeyi çevrim içi döneme aittir. G0'da kapatıldı: açıklama alanı çevrim içi döneme (1.5) bağlı (bu dosya uyumlu).
4. Plan §4.11 "1.1–1.2'de gelenler" arasında Usta İşleri'ni sayar; §10.2 Usta İşleri'ni 2.0'a koyar. G0'da kapatıldı: Usta İşleri 2.0 (`docs/55`); 1.2'de yalnızca 300 parça bütçesi gelir (bu dosya uyumlu).
5. G13 eşikleri (D1, D7) ürün analitiği olmadan yalnızca mağaza panolarından okunabilir; panolar paylaşımı kabul eden kullanıcıları kapsar ve küçük örneklemde veri göstermeyebilir. G0'da kapatıldı: 1.0'da hiç gönderim yok; yedek ölçü §5'te (bu dosya uyumlu).
