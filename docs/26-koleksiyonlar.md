# 26 — Koleksiyonlar
> Kapsam: 1.0 = Ada Defteri'nin koleksiyon bölümü (14 kategori, 43 ödüllü sayfa), 36 başarım, Yaratımlar portfolyosu. 1.1-1.4 = Müze sergisi (1.1), yeni içerik için ek sayfalar, mevsim sayfaları, Festival Bileti sayfaları, yeni koleksiyon kitapları (1.3-1.4; geç AS'lerin yeni CP arzı, `docs/24` §3.1), AS 40 sonrası Ada Defteri kilometre taşları ve "Ada Ustası" unvanı (1.4; tanım `docs/63` §3.9). Çevrim içi (1.5+) = İnci ödüllerinin sunucuda teslimi; başkalarının vitrinini görme (docs/29). 2.0 = biyom koleksiyonları, Usta İşleri sayfası, mevsim arşivi.

## 1. Amaç ve ilkeler

Ada Defteri, oyuncunun bulduğu, yaptığı ve edindiği her şeyin resimli kaydıdır. Koleksiyoncu ve tamamlayıcı oyuncu tipine ilerleme kaynağı verir; diğer oyunculara "daha neler var" sorusunun cevabını gösterir.

İlkeler:

1. **Görünür yol, kumar yok.** Her girdinin nasıl kazanılacağı silüet + koşul piktogramıyla bellidir. Rastgele düşme, nadirlik zarı, kopya kartı yoktur.
2. **Kaçırılamaz.** Hiçbir girdi kalıcı olarak kaçmaz. Etkinlik girdileri Anı Dükkânı'ndan ve sonraki yıl geri gelir (docs/28).
3. **Tamamlanan sayfa tamamlanmış kalır.** Yeni içerik var olan sayfaya eklenmez; yeni sayfa açar. Güncelleme hiçbir oyuncunun tamamladığı sayfayı yarım bırakmaz.
4. **Öğütme yok.** Sayfalar çeşit ister, adet istemez. En yüksek başarım sayacı gündelik oyuncunun 30 gününe sığar (docs/24 A11).
5. **Ödül ölçülü ve kozmetik.** Sayfa = 60 CP + küçük İnci + sayfaya özel kozmetik. Koleksiyon güç vermez.
6. **Çıkartma defteri hissi (K18).** Girdiler gerçek modelin render'ı olan çıkartmalardır; yazı okumadan gezilir.

## 2. Kararlar

| Karar | Sonuç |
|---|---|
| Plan §3.10 | Kategoriler: mobilya, dekor, kıyafet, saç, hayvan, bina, malzeme, tema, müzik, keşif, başarım, kendi yaratımların. Sayfa tamamlanınca CP + küçük İnci + sayfaya özel kozmetik. |
| Plan §3.7 | Hayvan koleksiyonunda kumar yok; her hayvanın görünür dostluk yolu var. |
| K4 | İnci 1.0'da yalnızca kazanılır; ana kaynağı başarım ve sayfalardır. |
| K15 | Koleksiyonda süreli/günlük girdi yok; gün evresi ve hava koşullu girdiler Gök Kadranı ile istenince üretilebilir (K16). |
| K19 | Çıkartmalar model render'ı; kategori ikonları prosedürel. |
| docs/24 §3.14 | Ücretli paket içerikleri ödüllü sayfalara sayılmaz. |

## 3. Kurallar ve akışlar

### 3.1 Defter'in yapısı

Alt düğme **Defter** (AS 3'te belirir) dört bölümlüdür: Görevler (docs/27), Koleksiyon (bu dosya), Başarımlar (bu dosya §3.6), Ada Günlüğü (1.1; docs/31, 63). Koleksiyon bölümü bir kitap gibi açılır:

1. **Kapak sayfası:** kategori sekmeleri (resimli, 14 adet) + her sekmede dolan halka.
2. **Sayfa:** 8-24 çıkartma yuvalı ızgara. Kazanılmış girdi renkli çıkartma; kazanılmamış girdi silüet.
3. **Girdi ayrıntısı:** dokununca büyük render, ad (ikincil), "nerede/nasıl" piktogramı; sahip olunan nesnede "Adada göster" ve "Yerleştir" kısayolu.
4. **Sayfa ödülü şeridi:** sayfanın altında ödül resimleri (CP yaprağı, İnci, kozmetiğin render'ı); tamamlanınca "Al" düğmesi canlanır.

"Yeni" rozeti yalnızca Defter düğmesinde tek nokta olarak görünür; içeride ilgili sekme ve çıkartma parlar (nokta enflasyonu yok, plan §13-40).

### 3.2 Girdinin kazanılma kuralı

| Kategori | Girdi ne zaman işlenir | Silüet ipucu |
|---|---|---|
| Mobilya, Dekor | Nesnenin adaya **ilk yerleştirilmesi** (hazır kopya dahil) | Tarifi açan şeyin piktogramı (AS rozeti, istasyon, araştırma, görev, keşif, Pazar) |
| Kıyafet, Saç ve Yüz | Parça **edinilince** (başlangıç parçaları işlenmiş gelir) | Atölye kıyafet tarifi (1.1: Terzi), görev, keşif, İnci kataloğu |
| Hayvan | Dostluk yolu tamamlanınca | Yolun adımları resimli (ör. 5 balık noktası) |
| Bina | Bina ilk kez kurulunca | AS rozeti |
| Malzeme | Malzeme stoğa ilk kez girince | Kaynak noktası/istasyon |
| Tema | Tema/zemin boyası ilk kez uygulanınca | Araştırma veya AS |
| Müzik | Plak bulununca | Keşif, istek, ritim mini oyunu |
| Keşif | Keşif olayı gerçekleşince | Koşul piktogramı: ay (gece), damla (yağmur), gün doğumu, büyüteç (gizli), parsel işareti |
| Deniz | Balık tutulunca / kabuk toplanınca | Gün evresi + hava + yem piktogramı |
| Tohum | Tohum bulununca | Bahçe seviyesi + koşul piktogramı |
| Tarifler | Tarifin ilk üretimi | İstasyon |
| İlham Kartları | Kart konusu yapılıp "Bitir" denince (oyuncu kartı kendi işaretler; doğrulama yok) | Kart resmi |
| Yaratımlar | Her tamamlanan yaratım portfolyoya eklenir | - |

Kurallar:
1. Girdi bir kez işlenir; nesne sonradan kaldırılsa, saklansa da işli kalır.
2. `source: "iap"` varlıklar ödüllü sayfalarda yer almaz; her ücretli paketin ödülsüz bir "paket sayfası" vardır (yalnızca damga, CP/İnci yok).
3. Koşullu girdilerin tamamı belirlenimcidir: koşul sağlandığında girdi **kesin** çıkar. Balık mini oyununda hangi balığın geleceği koşullarla (gün evresi, hava, yem) belirlenir; yakalama beceriye bağlıdır, kaçan balık aynı koşulda yeniden gelir.
4. Gün evresi ve hava koşulları Gök Kadranı (Gözlemevi, AS 12) ile oyuncunun seçimine bağlıdır; Kadran açılmadan önce 40 dakikalık döngü içinde doğal olarak yaşanır (K16). Gerçek saate bağlı girdi yoktur.
5. Retroaktif: bir sayfa sonradan eklense bile, koşulu geçmişte sağlanmış girdiler kayıttaki sayaçlardan (`peakCount`, `recipes.craftedCount`, sahip olunan parçalar) işlenir.

### 3.3 Sayfa tamamlama akışı

1. Son girdi işlenir -> Defter düğmesi nokta alır, HUD'da kısa çıkartma animasyonu (1 sn, oyunu durdurmaz).
2. Oyuncu sayfayı açar -> sayfa parlar, ödül şeridi canlanır -> "Al".
3. `ClaimCollectionPageCommand{pageId}`: CP +60 (`cp.collection.page`), İnci +n, kozmetik gardıroba/kataloğa eklenir. Komut idempotenttir.
4. Kutlama (2-3 sn, atlanabilir): sayfaya altın köşe damgası; kozmetik "kutudan çıkar". AS atlandıysa seviye kutlaması ardından gelir.
5. Ödül alınmadan bekleyebilir; süre sınırı yoktur. Alınmamış ödül Defter düğmesindeki noktayla hatırlatılır, başka hatırlatma yapılmaz.

### 3.4 1.0 sayfa tablosu (43 ödüllü sayfa)

Her sayfa: 60 CP + İnci sütunundaki miktar + özel ödül. Toplam: 2.580 CP, 136 İnci. Kimlik biçimi `col.<kategori>.<isim>_01`.

| # | Kategori | Sayfa | Girdi | İnci | Sayfaya özel ödül |
|---|---|---|---|---|---|
| 1 | Mobilya | Oturma | 12 | 3 | Salıncaklı bank (dekor tarifi) |
| 2 | Mobilya | Masa ve Tezgah | 12 | 3 | Katlanır tezgah |
| 3 | Mobilya | Bahçe Mobilyası | 12 | 3 | Asma çardak |
| 4 | Mobilya | Aydınlatma | 12 | 3 | Ateşböceği kavanozu (ışık veren dekor) |
| 5 | Mobilya | Oyun ve Dinlenme | 12 | 3 | Tahterevalli (Canlandır hazır) |
| 6 | Dekor | Çiçekler | 12 | 3 | Gökkuşağı çiçek yatağı |
| 7 | Dekor | Ağaç ve Çalılar | 12 | 3 | Budanmış hayvan çalısı |
| 8 | Dekor | Kaya ve Su | 12 | 3 | Küçük şelale taşı |
| 9 | Dekor | Çit ve Duvar | 12 | 3 | Sarmaşıklı kapı kemeri |
| 10 | Dekor | Yol ve Zemin | 12 | 3 | Mozaik yol karosu |
| 11 | Dekor | Tabela ve Bayrak | 12 | 3 | Rüzgar gülü (Canlandır: dön) |
| 12 | Dekor | Heykel ve Süs | 12 | 3 | Kaide (kendi yaratımını sergilemek için) |
| 13 | Dekor | Sahil | 12 | 3 | Kumdan kale |
| 14 | Dekor | Sokak | 12 | 3 | Çeşme |
| 15 | Dekor | Halı ve Örtü | 12 | 3 | Yamalı kilim |
| 16 | Kıyafet | Üstler | 12 | 3 | Çizgili kazak |
| 17 | Kıyafet | Altlar | 12 | 3 | Yamalı pantolon |
| 18 | Kıyafet | Ceketler | 12 | 3 | Pelerin |
| 19 | Kıyafet | Ayakkabılar | 12 | 3 | Parlak çizme |
| 20 | Kıyafet | Şapkalar | 12 | 3 | Taç |
| 21 | Kıyafet | Gözlük ve Maske | 12 | 3 | Yıldız gözlük |
| 22 | Kıyafet | Takılar | 12 | 3 | Deniz kabuğu kolye |
| 23 | Kıyafet | Çanta ve Sırt | 12 | 3 | Uçurtma (sırt yuvası) |
| 24 | Saç ve Yüz | Saçlar | 12 | 3 | Örgülü saç |
| 25 | Saç ve Yüz | Yüz | 12 | 3 | Çil deseni (yüz detayı) |
| 26 | Hayvan | Dostlar | 3 | 5 | Hayvan yuvası (dekor; hayvanlar içinde uyur) |
| 27 | Bina | Kuruluş (Ev, Bahçe, Atölye, Depo) | 4 | 2 | Ada bayrak direği (Resim Tahtası baskısı alır) |
| 28 | Bina | Komşuluk (Kafe, Kütüphane, Koru ve Taş Ocağı, Hayvan Köşesi) | 4 | 3 | Yön tabelası direği |
| 29 | Bina | Merak (İskele, Gözlemevi, Usta Kulübesi, Laboratuvar) | 4 | 3 | Güneş saati (dekor; zaman göstermez, gölgesi Gök Kadranı'nı izler) |
| 30 | Bina | Şenlik (Pazar, Meydan, Müzik Stüdyosu, Spor Sahası) | 4 | 4 | Meydan çeşmesi (büyük dekor) |
| 31 | Malzeme | Malzemeler | 10 | 2 | Malzeme sandığı (dekor) |
| - | Malzeme | Süs malzemeleri (Boya paketi, Desen kalıbı, Tohum paketi, Çiçek paketi; eco4, `col.material.cosmetic_01`) | 4 | - | **Ödülsüz sayfa** (43 ödüllü sayfa ve 136 İnci toplamı korunur, V-K09; her `res` tam bir sayfada olmalı). Pazar kozmetik yutağı: docs/24 §3.10 |
| 32 | Tema | Temalar ve Zeminler (2 ada teması + 6 zemin boyası) | 8 | 2 | Özel zemin boyası: çiçekli çim |
| 33 | Müzik | Gündüz Plakları | 6 | 4 | Gramofon (Canlandır: ses) |
| 34 | Müzik | Gece Plakları | 6 | 4 | Ada müziği katmanı: ninni |
| 35 | Keşif | Parsel Sırları | 10 | 4 | Antik sütun (dekor) |
| 36 | Keşif | Gece | 10 | 4 | Ateşböceği efekti (karakter efekti) |
| 37 | Keşif | Hava ve Gün | 10 | 4 | Gökkuşağı kemeri (kendinden destekli parça) |
| 38 | Keşif | Gizli Şeyler | 10 | 4 | Hazine sandığı (dekor, dokununca açılır) |
| 39 | Deniz | Balıklar ve Kabuklar (8 balık + 4 kabuk) | 12 | 4 | Akvaryum fanusu (dekor) |
| 40 | Tohum | Tohumlar | 8 | 2 | Dev ayçiçeği |
| 41 | Tarifler | El İşleri (işleme 4 + Atölye 14 + parça 6) | 24 | 3 | Alet panosu (dekor) |
| 42 | Tarifler | Dikiş, Deney ve Mutfak (kıyafet 6 + Laboratuvar 4 + Kafe 4 + özel 2) | 16 | 3 | Önlük (kıyafet) |
| 43 | İlham Kartları | İlk Deste | 12 | 4 | Altın amblem çerçevesi |

Denetimler: mobilya 60 + dekor 120 = 180 katalog nesnesi (plan §8); kıyafet 96 + saç ve yüz 24 = 120 karakter parçası; bina 16; tarif 40. Sayfaya özel ödül nesneleri 180/120 hedeflerine **ek** küçük bir settir (28 dekor/parça, 12 karakter parçası/efekt, 1 zemin boyası, 1 müzik katmanı, 1 amblem çerçevesi) ve kendileri hiçbir sayfanın girdisi değildir (döngüsel gereksinim olmaz).

Sayfa zorluk dağılımı (simülatör hedefi, `aktif` profil): ilk sayfa (Kuruluş) ilk 30 dakikada; 5 sayfa ilk gün; 12 sayfa 7. gün (AS 15); 22 sayfa 30. gün (AS 20); 43 sayfa 1.0 içeriğinin sonu (~90. gün, AS 25; ömürlük eğri, `docs/24` §3.4).

**Bilinen açık (simülatör 2026-10-23, `aktif` medyan tamamlanan sayfa).** Ölçüm hedefin üstünde: 30 dk 3 (hedef 1), 1 gün 9 (5), 7 gün 20 (12), 30 gün 38 (22), 90 gün 53 (43). Alarm değildir (A11 yeşil), ama sayfa ödülleri (İnci 136, tarifler) hedeften erken akar. Neden: simülatör sayfa girdilerini sayaçlardan türetir (dekor sayfaları benzersiz dekor sayısı, kıyafet sayfaları başlangıç 10 + AS başına 4 parça; `config.pages`), bu eşleme VARSAYIMDIR ve gerçek oyundaki sayfa koşullarından cömert olabilir. Olası çözüm: oyun içi sayfa koşullarını oynatma testiyle ölç, simülatör eşlemesini düzelt; hâlâ erkense dekor/kıyafet sayfa boyutunu (12) artır.

### 3.5 Yaratımlar portfolyosu

- Oyuncunun tamamladığı her yaratım, amblemi ve adıyla bir portfolyo sayfasına eklenir (sayfa başına 8 yaratım, sınırsız sayfa). Küçük resim pişirme sırasında üretilir.
- Dokununca: "Adada göster", "Düzenle", "Plan olarak kaydet", "Paylaşım kartı yap" (dışa paylaşım ebeveyn kapısı arkasında).
- Portfolyo **ödülsüzdür**: CP yaratımın tamamlanmasından gelir (docs/24), portfolyo yalnızca gösterir. Puan, yıldız, sıralama yoktur (plan §4.11).
- Kilometre damgaları (ödülsüz, yalnızca kutlama): 1., 5., 10., 25., 50. yaratım.
- Silinen yaratım portfolyodan kalkar (Geri Dönüşüm Kutusu'ndan dönerse geri gelir); başarım sayaçları düşmez.

### 3.6 Başarımlar (36)

12 aile x 3 kademe. İnci: kademe başına 1 / 3 / 5 (aile başına 9; toplam 108). Başarım CP vermez. Sayaçlar "farklı" sayar, "kaç kez" saymaz. Kimlik: `ach.<aile>.<kademe>`.

| # | Aile | Koşul | Kademe eşikleri |
|---|---|---|---|
| 1 | Yerleştirici | Farklı katalog nesnesi yerleştir | 10 / 30 / 60 |
| 2 | Mimar | Yaratım tamamla | 1 / 4 / 10 |
| 3 | Parça Ustası | Farklı parça türü kullan | 8 / 20 / 35 |
| 4 | Kaşif | Keşif yap | 3 / 8 / 15 |
| 5 | Zanaatkar | Farklı tarif üret | 5 / 10 / 12 |
| 6 | İyi Komşu | Ziyaretçi isteği tamamla | 5 / 9 / 12 |
| 7 | Fotoğrafçı | Farklı konu etiketiyle fotoğraf çek (gün evresi, hava, bölge, hayvan...) | 3 / 8 / 15 |
| 8 | Şık | Farklı yuvada parça giy | 5 / 10 / 15 |
| 9 | Ressam | Resim Tahtası çizimi kullan | 1 / 3 / 8 |
| 10 | Hareket Veren | Farklı Canlandır davranışı kullan | 1 / 3 / 6 |
| 11 | Planlayıcı | Plan kaydet | 1 / 3 / 8 |
| 12 | Ada Büyüten | Toplam parsel | 4 / 6 / 7 |

Kurallar: başarım bildirimi tek satırlık çıkartma animasyonudur; ödül Defter'den alınır; gizli başarım yoktur (hepsi silüetle görünür); sosyal/çevrim içi başarım 1.0'da yoktur; hiçbir başarım gerçek para harcamayı, günlük girişi veya süreyi şart koşmaz. Üst kademe eşikleri `gundelik` profilin 30 günlük erişimine göre seçilmiştir (A11).

### 3.7 Müze sergisi (1.1)

- Müze (1.1; AS 13, docs/10) sergi yuvaları: L1 6, L2 10, L3 14, L4 18, L5 24.
- Yuvaya konabilenler: koleksiyon girdisi olan her şey (balık, kabuk, tohum, plak, keşif eşyası) ve oyuncunun kendi yaratımları (plan §4.11 "yaşayan eser").
- Her benzersiz sergi öğesi bir kez 10 CP verir (`cp.museum`); öğeyi değiştirmek CP'yi geri almaz, aynı öğeyi yeniden koymak yeniden vermez.
- Sergilenen öğeler ziyaretçi NPC'leri çeker (docs/20): dolu yuva sayısı ziyaretçi çeşitliliğini artırır, gelir hızını artırmaz.

### 3.8 Sürümler arası kurallar

1. Yayınlanmış sayfanın girdi listesi **değişmez**. Yeni içerik yeni sayfa kimliğiyle gelir (`col.deco.flowers_02`).
2. Bir varlık `deprecated` olursa sayfadaki yuvası `remapTo` varlığına bağlanır; işlenmiş girdi işli kalır.
3. Etkinlik sayfaları (docs/28) etkinlik penceresi dışında da görünür; eksik girdiler Anı Dükkânı piktogramıyla işaretlenir.
4. 1.5'te İnci sunucu-otoriter olunca, çevrimdışı dönemde alınmış sayfa ödülleri makullük denetimiyle kabul edilir: `alınan İnci <= alınmış sayfaların İnci toplamı`.

## 4. Veri

Şemalar docs/47 (`Collection`, `CollectionState`, `Achievement`).

```json
{
  "id": "col.discovery.night_01",
  "ver": 1,
  "category": "discovery",
  "nameKey": "item.col.discovery.night_01.name",
  "entries": [
    { "ref": "disc.night.fireflies_01", "hint": { "icons": ["time.night", "zone.garden"] } },
    { "ref": "disc.night.shootingstar_01", "hint": { "icons": ["time.night", "bld.knowledge.observatory"] } }
  ],
  "entryRule": "discovery",
  "reward": { "cpChannel": "cp.collection.page", "inci": 4, "grants": ["cos.effect.fireflies_01"] },
  "rewarded": true,
  "frozen": true
}
```

```json
{
  "id": "ach.architect",
  "ver": 1,
  "counter": { "type": "creation_finish", "distinct": false },
  "tiers": [{ "at": 1, "inci": 1 }, { "at": 4, "inci": 3 }, { "at": 10, "inci": 5 }],
  "iconAsset": "icon.ach.architect"
}
```

Oyuncu durumu:

```json
{
  "collections": {
    "entries": { "disc.night.fireflies_01": true, "deco.garden.bench_01": true },
    "pagesClaimed": ["col.building.founding_01"],
    "museum": { "slots": ["fish.reef.clown_01", "creation:7f3a"], "cpGranted": ["fish.reef.clown_01"] }
  },
  "achievements": { "ach.architect": { "count": 5, "claimedTier": 1 } }
}
```

Türetme kuralı: "sayfa tamam mı" kayıtta tutulmaz; `entries` üzerinden hesaplanır. Yalnızca `pagesClaimed` (ödül alındı) saklanır.

## 5. Hata durumları

| Durum | Neden | Önleme | Tespit | Kurtarma |
|---|---|---|---|---|
| Ödül iki kez alındı | Çift dokunma, yarım kayıt | İdempotent komut; `pagesClaimed` kümesi | Özellik testi | İkinci çağrı etkisiz |
| Sayfada tanımsız varlık | İçerik hatası | İçerik doğrulayıcı: referans bütünlüğü | Derleme | Yayına çıkamaz; çalışma zamanında yuva gizlenir, sayfa eksik yuvayı saymaz |
| Kazanılamaz girdi | Koşul erişilemez (ör. 1.0'da olmayan bina) | Doğrulayıcı: her girdinin açılma yolu 1.0 içeriğinde erişilebilir | QA botu "her girdiyi kazan" | Yayına çıkamaz |
| Döngüsel gereksinim | Sayfa ödülü kendi sayfasının girdisi | Doğrulayıcı: ödül varlıkları hiçbir sayfanın girdisi olamaz | Derleme | - |
| Girdi işli ama varlık kaldırıldı | Güncelleme | `remapTo` | Yükleme | İşli kalır; çıkartma "miras" görünümü |
| İnci makul sınırı aşıyor | Kayıt kurcalama | - | Yükleme makullüğü | Sınıra kırp (1.0'da yalnızca günlüğe yaz) |
| Retroaktif işleme kaçtı | Yeni sayfa eklendi | Yükleme sonrası "koleksiyon yeniden tarama" adımı | Geçiş testi | Tarama her sürüm yükseltmesinde bir kez çalışır |
| Müze yuvasındaki yaratım silindi | Oyuncu | - | Yuva boşalır | Verilmiş CP kalır; yuva boş görünür |
| Çıkartma resmi yüklenemedi | Eksik küçük resim | Küçük resim atlası içerik hattında üretilir | Eksik varlık olayı | Nötr kart yer tutucu; oyun düşmez |

## 6. Test ve kabul ölçütleri

1. İçerik doğrulayıcı: 43 sayfanın her girdisi geçerli, erişilebilir ve tek sayfada; ödül varlıkları girdi değil; İnci toplamı 136; başarım İnci toplamı 108; `frozen` sayfaların girdi listesi önceki sürümle bayt-eşit (altın dosya).
2. QA botu "her girdiyi kazan": başsız oyunda 43 sayfanın tamamı tamamlanır ve ödüller alınır; CP kanalı toplamı 2.580.
3. İdempotentlik: rastgele sırada yinelenen `Claim` komutları aynı son durumu verir.
4. Retroaktif tarama: eski sürüm kaydı yüklendiğinde geçmişte kazanılmış girdiler işlenir (altın kayıt dosyası).
5. Kumar denetimi: koleksiyon sistemi RNG arayüzünü **çağırmaz** (lint: `core/systems/collection` içinde RNG bağımlılığı yasak).
6. Simülatör: sayfa tamamlama eğrisi §3.4 hedefinde; A11 yeşil (2026-10-23: 8 modellenen ailenin üst kademeleri gündelik profilde 30 gün içinde; eşikler yukarıdaki tablodur). Sayfa eğrisi için "Bilinen açık" notuna bakın.
7. Metinsiz derleme: 4-6 yaş testinde çocuk, silüete dokunup ipucu resmindeki yere gidebiliyor.
8. Performans: 43 sayfa x en çok 24 çıkartma, sanallaştırılmış ızgara; Defter açılışı min cihazda <= 300 ms; DOM düğümü bütçesi (plan §7.6) aşılmaz.

## 7. Bağımlılıklar

docs/24 (CP kanalı, İnci arzı), docs/25 (İnci kataloğu, paket sayfaları), docs/27 (koleksiyon görevleri, `collection_page` koşulu), docs/28 (etkinlik sayfaları, Anı Dükkânı), docs/14 (yaratımlar, İlham kartları), docs/16 ve 13 (katalog ve karakter parçaları), docs/20 (Müze ziyaretçileri), docs/21 (dostluk yolları), docs/31 ve 63 (Ada Günlüğü), docs/47 (şemalar), docs/48 (küçük resim hattı).

## 8. Yeni sabitler (öneri)

| Sabit | Değer | Not |
|---|---|---|
| Ödüllü sayfa sayısı (1.0) | 43 | §3.4 |
| Sayfa CP'si | 60 | docs/24 |
| Sayfa İnci'si | 2 / 3 / 4 / 5 | Toplam 136; simülatörle doğrulanır |
| Başarım | 12 aile x 3 kademe; İnci 1 / 3 / 5 | Toplam 108; eşikler A11 ile doğrulanır |
| Koleksiyon girdi sayıları | Deniz 12 (8 balık + 4 kabuk), Tohum 8, Plak 12, Keşif 40, İlham kartı 12 | Yeni küçük içerik setleri |
| Sayfaya özel ödül seti | 43 nesne/kozmetik | 180/120 hedeflerine ek |
| Müze yuvaları | 6 / 10 / 14 / 18 / 24 | docs/24 ile aynı |
| Portfolyo | sayfa başına 8 yaratım; damgalar 1/5/10/25/50 | Ödülsüz |
| Defter açılış bütçesi | <= 300 ms (min cihaz) | |

Plan boşlukları: (1) Plan, sayfa sayısını ve girdi sayılarını vermez; burada 1.0 içerik hedeflerinden (180 dekor, 120 parça, 16 bina, 40 tarif) türetildi. (2) Balık/kabuk, tohum, plak sayıları planda yok; yeni küçük içerik setleri olarak eklendi ve içerik bütçesine yazılmalı (docs/48). (3) "Başarım" planda koleksiyon kategorisi olarak geçer; burada ayrı bölüm ve ayrı ödül (yalnızca İnci) olarak kuruldu, ödüllü sayfa sayılmadı. (4) Yeni içerikle sayfaların yarım kalması riski planda ele alınmamış; "dondurulmuş sayfa" kuralı getirildi.
