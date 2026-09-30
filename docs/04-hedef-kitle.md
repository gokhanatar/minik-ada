# 04 — Hedef Kitle

> Kapsam: 1.0 ana konu (yalnızca Türkçe, Türkiye öncelikli; iOS + Android). 1.1–1.2'de ek dil paketleriyle kitle genişler. Çevrim içi (1.5+) dönemde ebeveyn hesabı ve onay akışı eklenir; yaş katmanı tanımları değişmez.

## 1. Amaç ve ilkeler

**Hedef: 4+ herkes.** Aynı oyun, aynı sistemler ve aynı parçalarla üç yaş katmanına hizmet eder: 4–7, 8–14, 15+. Ayrı "çocuk sürümü" yoktur.

İlkeler:

- **Alt sınır çok alçak, üst sınır çok yüksek, duvar yok.** 4 yaşındaki çocuk ilk dakikada bir şey yapar; yetişkin haftalarca süren bir eser kurar; kademeler arası geçiş serbesttir.
- **Yaş sorulmaz (K14).** 1.0'da yaş ekranı yoktur; herkes çocukmuş gibi korunur. Katman farkı **yaşa göre kilit** ile değil, oyuncunun seçtiği **kademe** ve ayarlarla karşılanır.
- **Çocuksu değil; sade ve zarif.** Görsel dil çocuğu çeker, yetişkini itmez.
- **Dördüncü paydaş ebeveyndir.** Oynamaz ama indirme, satın alma ve güven kararını o verir.
- Her katman için **ihtiyaç**, **engel** ve **başarı ölçütü** ayrı yazılır ve ayrı oynatma testiyle doğrulanır.

## 2. Kararlar

| Karar | Kitleye etkisi |
|---|---|
| K14 | 4+; veri toplama yok; dış bağlantı ve satın alma ebeveyn kapısı arkasında; yaş sorulmaz |
| K18 | Okuma bilmeyen oynayabilir; metinsiz derleme testi |
| K19 | İkon ana dil; çocuk tanıma testi kapısı |
| K20 | Aynı sistem çocuğa "lego", yetişkine "tasarım aracı" |
| K15 | Çocuk için bekleme anlamsız; yetişkin için süre satışı yok |
| K2 | Tek elle dikey kullanım |
| K17 | 1.0 Türkçe |
| K10, K12 | Sohbet yok, hesap yok, yabancı yok |
| plan §4.11 | Üç kademe: Kolay Yapı, Serbest Yapı, Usta Yapı |
| plan §5.4 | Okumadan oynanabilirlik kuralları, 64 dp çekirdek düğmeler |

## 3. Kurallar ve akışlar

### 3.1 Katman 4–7 (okumadan, tek parmakla, Kolay Yapı)

**Kim:** Okul öncesi ve okumaya yeni başlayan çocuk. Çoğunlukla ebeveynin telefonu veya aile tableti. Oturum 5–15 dakika; sık sık bir yetişkin yanında.

#### İhtiyaçlar

| İhtiyaç | Karşılayan tasarım |
|---|---|
| Okumadan anlamak | İkon birincil; öğretici = parmak hayaleti + karakterin hareketi yapması + nesnenin ipucu animasyonu; isteğe bağlı sesli yönlendirme |
| Anında sonuç | Her onay anında sonuç verir; sayaç ve saat yok |
| Yanlış yapamamak | Kolay Yapı: yalnızca mıknatısla takma, otomatik destek; her şey geri alınır; başarısızlık ekranı yok |
| Büyük, kolay hedefler | Çekirdek düğmeler 64 dp; geniş mıknatıs yarıçapı; "dokun-al, dokun-bırak" seçeneği |
| Kendi izini bırakmak | Amblem (3 piktogram) ad yerine geçer; Resim Tahtası ile bayrak, tabela, tişört baskısı |
| Tekrar etme zevki | Kutudan çıkma, döndürme, yerleştirme her seferinde ses ve esnemeyle yanıt verir |
| Tanıdık şeyler | Hayvanlar, ev, bahçe, tekne; nesne ikonu = dünyadaki nesnenin kendisi |
| Birlikte oynamak | Ebeveyn yanında otururken anlaşılır; cihazı döndürüp gösterme (genel bakış, foto modu) |

#### Engeller

| Engel | Risk | Çözüm | Doküman |
|---|---|---|---|
| Okuyamaz | Görevi, maliyeti, hatayı anlamaz | Resimli istek ve görev; 1–5 nokta, dolan kavanoz; eksik malzeme soluk kontur; durum piktogramları | `docs/27`, `docs/14` |
| İki parmak jesti zor | Kamerayı çeviremez, yakınlaşamaz | Her iki parmak jestinin düğme karşılığı (yakınlaş, uzaklaş, döndür) | `docs/18`, `docs/19` |
| Sürükleme hassasiyeti düşük | Nesneyi istediği yere koyamaz | Dokun-al, dokun-bırak; geniş mıknatıs; tek dokunuş düzeltme (`fixes[]`) | `docs/19` |
| Soyut sayı ve para | "Neden alamıyorum" | Gerekenler resim olarak dizilir; yeterliyse onay düğmesi zıplar, değilse uyur; eksiğe dokununca kamera kaynağa gider | `docs/24` |
| Dikkat süresi kısa | Uzun zincirde kopar | Her adım 30–90 sn; hiçbir menü kilidi 3 sn'den uzun değil; her adım atlanır | `docs/61` |
| Kazara silme | Eseri kaybolur | Sakla ve sil ayrımı; >= 10 parçalı yaratım, bina, plan silme onay ister; Geri Dönüşüm Kutusu | `docs/14` |
| Kazara satın alma, dış bağlantı | Ebeveyn güveni kırılır | Ana HUD'da mağaza düğmesi yok; ebeveyn kapısı (yazılı veya aritmetik) | `docs/25`, `docs/42` |
| Sert hata geri bildirimi | Korkar, bırakır | "Yanlış" sesi yok; yumuşak "olmadı" tınısı + çözüm animasyonu | `docs/34` |
| Menü derinliği | Kaybolur | Yeni oyuncuda yalnızca Kur ve Ben düğmeleri; kademeli açılım | `docs/61` |
| Dar ve uzun telefon ekranı | Küçük parmak, büyük cihaz | Tek elle düzen; tüm araçlar alt yarıda; tablet yan panel | `docs/44` |

#### Başarı ölçütleri

| Ölçüt | Hedef | Yöntem |
|---|---|---|
| İlk bina yardımsız | 5 çocuktan >= 4 | 4–6 yaş oynatma testi, metinsiz derleme |
| İlk kıyafet değişimi yardımsız | 5 çocuktan >= 4 | aynı |
| İlk Kolay Yapı yaratımı yardımsız | 5 çocuktan >= 4 | aynı |
| 10 dakikada tanınabilir bir şey kurup ad veya amblem verme | 5 çocuktan >= 4 | G5 ölçütü (a) |
| İkon tanıma ("buna basınca ne olur?") | Her ikon için 5 çocuktan >= 4 | İkon kalite kapısı |
| Ebeveyn kapısını geçme | 5 çocuktan 0 | Oynatma testi |
| İlk 15 dakikada yetişkinden yardım isteme | <= 2 kez (medyan) | Gözlem (§8) |
| Oturum sonunda "bir daha" isteme | 5 çocuktan >= 4 | Gözlem |

### 3.2 Katman 8–14 (yaratıcı editör, koleksiyon)

**Kim:** Okuyan, oyun deneyimi olan çocuk ve genç. Kendi cihazı veya aile cihazı. Oturum 15–40 dakika. Ustalık, koleksiyon ve "gösterme" isteği yüksek.

#### İhtiyaçlar

| İhtiyaç | Karşılayan tasarım |
|---|---|
| Ustalık ve "ben yaptım" | Serbest Yapı: serbest konum, döndürme, ölçek, çoğalt, aynala, grupla, şekil tutamaçları; Canlandır |
| Toplamak ve tamamlamak | Ada Defteri sayfaları; koşullu keşifler; tohum, balık, plak koleksiyonları |
| Hız | Öğretici atlanır; çizgi-sürükle yol ve çit; çoğalt; plan ile yeniden kurma |
| Kendi kuralları | Bölge etiketleme ve adlandırma; tema zorlanmaz; İlham kartları (puansız) |
| Göstermek | Müze'de kendi eserleri (1.1); Defter'de portfolyo; Ada Günlüğü (1.1); foto modu; plan kodu |
| Mizah | Komik aksesuarlar; Canlandır ile saçma makineler; emote |
| Keşif | Gece ve hava koşullu keşifler; parsellerdeki keşif işaretleri; Keşif Balonu (1.1) |

#### Engeller

| Engel | Risk | Çözüm | Doküman |
|---|---|---|---|
| Sabırsızlık | Öğreticiyi atlar, sonra kaybolur | Her adım atlanır ama ipucu animasyonları kalır; Ayarlar'da öğretici tekrarı (S); kilitli öğeye dokununca açan şeyin resmi | `docs/61` |
| Dışa paylaşım ebeveyn kapısı arkasında | Hayal kırıklığı | İçe dönük vitrin (Defter; 1.1: Müze, Günlük); yan yana gösterme; plan kodunu ebeveynle birlikte paylaşma | `docs/30` |
| "Çocuk oyunu" algısı (12–14) | Reddeder | Sade ve zarif görsel dil; derin editör; Usta Yapı yaşa kilitli değil | `docs/35` |
| Harçlık ve satın alma isteği | Ebeveynle sürtüşme | Parça çeşidi satılır, yetenek satılmaz; ücretsiz oyuncu güzel ada kurar; süreli teklif yok | `docs/25` |
| Tek oturumda tüketme | 3 günde "bitti" | Emek ve eşik temposu; her 5–10 dakikada anlamlı açılım; derin koleksiyon | `docs/06`, `docs/24` |
| Karşılaştırma baskısı | "Benimki kötü" | Puan, yıldız, sıralama yok; sağlık göstergesi asla "kötü" demez | `docs/14` |
| Uygunsuz ad veya şekil deneme | Moderasyon riski | 1.0'da içerik cihazdan çıkmaz; ad yerel filtreden geçer; varsayılan çocuk korumasında kelime seçici (serbest metin ad yalnızca ebeveyn kapısından gevşetilince) | `docs/33` |
| Editör karmaşıklığı | Araç çokluğunda boğulur | İleri araçlar araştırmayla kademeli; yeni oyuncu 6 düğme görür | `docs/14` |

#### Başarı ölçütleri

| Ölçüt | Hedef | Yöntem |
|---|---|---|
| Yönlendirmesiz ikinci yaratım | 8 oyuncudan >= 6 | Dikey dilim ölçütü (plan §10.1) |
| İlk 30 dakikada adlandırılmış ilk yaratım | 8 oyuncudan >= 7 | 7–10 yaş oynatma testi |
| Serbest Yapı'ya kendi isteğiyle geçiş (açıldıktan sonraki ilk 2 oturumda) | 8 oyuncudan >= 5 | Gözlem + yerel olay günlüğü (§8) |
| İlk hafta içinde en az 1 koleksiyon sayfası tamamlama | Beta oyuncularının >= %50'si | Yerel halka tampon, beta dosyası |
| Üçüncü oturuma dönme | Beta oyuncularının >= %60'ı | Beta dosyası (§8) |
| "Bunu sen mi yaptın?" sorusuna kendi yaratımını gösterme | 8 oyuncudan >= 7 | Oynatma testi çıkış sorusu |

### 3.3 Katman 15+ ("cozy" ve dekor oyuncusu)

**Kim:** Genç yetişkin ve yetişkin. Rahatlamak, düzenlemek, güzel bir şey kurmak ister. Oturum 5–20 dakika (gün içi kısa aralar) veya 45+ dakika (akşam projesi). Kendi cihazı, tek el.

#### İhtiyaçlar

| İhtiyaç | Karşılayan tasarım |
|---|---|
| Rahatlama | Zamanlayıcı, seri, bildirim yok; katmanlı sakin müzik; ambiyans yaşamı |
| Estetik kontrol | Usta Yapı: hassas itme, simetri, dizi ve dairesel çoğaltma, kılavuz çizgileri, kat kesiti, palet yönetimi |
| Tema bölgeleri | Bölge etiketleme; tema parçalardan doğar; parsel bazında tema uygulama |
| Derin proje | İç içe modüller; 150 parça (1.0), 300 (1.2); Serbest Atölye; Usta İşleri (2.0; `docs/63`) |
| Fotoğraf | Foto modu: serbest kamera, FOV, saat ve ışık, filtre, çerçeve, tilt-shift |
| Saygılı para modeli | Doğrudan fiyat, içerik listesi, kalıcı sahiplik; reklam yok |
| Kısa oturuma uygunluk | Açılış <= 5 sn; otomatik kayıt; oturum sonu doğal durak; "kaldığın yer" balonu |
| Tek el | Dikey; tüm araçlar başparmak yayında; sol ve sağ el düzeni |

#### Engeller

| Engel | Risk | Çözüm | Doküman |
|---|---|---|---|
| "Çocuk oyunu" önyargısı | İndirmez veya ilk 5 dakikada bırakır | Mağaza görsellerinde yetişkin işi adalar; sade arayüz; ilk oturumda editör derinliğinin sezdirilmesi (kilitli araç silüetleri) | `docs/64`, `docs/61` |
| Öğretici sabırsızlığı | Her adımı atlamak ister | Her adım atlanır; etiketler varsayılan açık (yetişkin yazıyı hızlı okur) | `docs/61` |
| Dokunmatikte hassasiyet | Parça tam oturmaz | Nudge okları (1 alt-birim), mıknatıs ayrıntısı, hizalama kılavuzları, 3 m'ye kadar yakınlaşma | `docs/14`, `docs/18` |
| Kolay Yapı'nın yavaşlığı | Sıkılır | Kademe geçişi serbest; Serbest ve Usta Yapı araştırma ve oyuncu isteğiyle açılır, yaşa göre kilit yok | `docs/14` |
| İçerik tavanı | 1.0'da AS 25 sonrası boşluk | Oyun sonu sistemleri, haftalık yaratıcı tema, koşullu keşifler | `docs/63` |
| Ebeveyn kapısı sürtünmesi | Yetişkin her satın almada kapıyla karşılaşır | Kapı tek adım; Ayarlar'da (kapı arkasında) "bu oturumda yeniden sorma" seçeneği (§8) | `docs/25` |
| Çevrim içi beklentisi | Arkadaş adası, bulut kayıt arar | Dünya sekmesinde dürüst durum; `.minik` dışa aktarma; plan kodu | `docs/29`, `docs/41` |
| Küçük ekranda editör yoğunluğu | Araç çubukları alanı kaplar | Bağlamsal halka; alt sayfa yarım yükseklik; en küçük hedef 320x568 dp | `docs/14`, `docs/44` |

#### Başarı ölçütleri

| Ölçüt | Hedef | Yöntem |
|---|---|---|
| 30 dakikada katalogda **olmayan** bir eser | 8 yetişkinden >= 6 | G5 ölçütü (b) |
| Aynı İlham kartına iki oyuncunun eseri belirgin farklı | Hakem değerlendirmesinde >= %80 çift | G5 ölçütü (c) |
| İlk hafta içinde en az 1 ileri araca (simetri, dizi, kılavuz) ulaşma | Beta yetişkinlerinin >= %40'ı | Yerel halka tampon (§8) |
| D1 ve D7 tutunma | D1 >= %40, D7 >= %15 | G13, mağaza metrikleri |
| "Bu oyun bana uygun" öz değerlendirmesi | 8 yetişkinden >= 6 | Oynatma testi çıkış sorusu |
| İlk fotoğraf ve paylaşım kartı | İlk oturumda >= %70 | Oynatma testi |

### 3.4 Ebeveyn (karar verici)

| Başlık | İçerik |
|---|---|
| İhtiyaç | Güven (reklam yok, yabancı yok, veri yok), harcama kontrolü, çocuğun ne yaptığını görebilme, yaratıcı ve sakin içerik |
| Engel | Mağaza sayfasında güvenin anlaşılmaması; "ücretsiz oyun = tuzak" önyargısı; cihaz paylaşımı; yedekleme bilgisizliği |
| Karşılayan tasarım | Mağaza metninde açık güven beyanı; ebeveyn kapısı; aylık harcama sınırı ayarı (varsayılan 250 TL); Ayarlar'da "Adan bu cihazda saklanır" bilgisi ve dışa aktarma; ebeveyn paneli (süre, harcama özeti; S) |
| Başarı ölçütü | 5 ebeveynden >= 4'ü 2 dakikalık incelemeden sonra "çocuğuma bırakırım" der; ebeveyn kapısını ilk denemede geçer; yedek almayı yardımsız bulur |

### 3.5 Aynı sistem, üç katman

| Sistem | 4–7 | 8–14 | 15+ |
|---|---|---|---|
| Yaratım Editörü | Kolay Yapı: mıknatısla takma, 6 düğme | Serbest Yapı: konum, döndürme, ölçek, tutamaç | Usta Yapı: simetri, dizi, kılavuz, modül |
| Adlandırma | Amblem (3 piktogram) | Amblem + kısa ad (varsayılan korumada kelime seçici) | Serbest ad (24 karakter, yerel filtre; yalnızca ebeveyn kapısından gevşetilince) |
| Görev | Resimli balon, ilerleme halkası | Aynı + Defter listesi | Aynı; çoğunlukla kendi projesi |
| Miktar gösterimi | Nokta ve kavanoz | Nokta + küçük rakam | Rakam |
| Kamera | Düğmelerle yakınlaş ve döndür | Jestler | Jestler + foto modu serbest kamera |
| Karakter | Hazır kıyafet seti, renk daireleri | Yuva yuva seçim, kendi baskısı | Kayıtlı kıyafetler, palet |
| Koleksiyon | Hayvanlar, "yeni" parıltısı | Sayfa tamamlama | Nadir koşullu keşifler |
| Ekonomi | Resimli maliyet; "yeter" veya "yetmez" | Sikke biriktirme, Pazar | Verim, depo, denge |
| Foto | Tek düğme yönlendirmeli çekim | Poz, filtre, çerçeve | Serbest kamera, FOV, ışık |
| Oturum | 5–15 dk | 15–40 dk | 5–20 dk veya 45+ dk |

### 3.6 Kademe ve ayar varsayılanları

Yaş sorulmadığı için varsayılanlar **en genç oyuncuya** göre seçilir; daha ileri kademe oyuncunun kendi adımıyla gelir.

| Ayar | Varsayılan | Kim değiştirir | Not |
|---|---|---|---|
| Editör kademesi | Kolay Yapı | Oyuncu (araştırma ile açılan düğme) | Geri dönüş serbest |
| Etiketleri göster | Açık | Oyuncu | Düzen etiketsiz de eksiksiz |
| Sesli yönlendirme | Kapalı; ilk açılışta tek dokunuşluk seçim (hoparlör ikonu) | Oyuncu | Kapalıyken de her şey anlaşılır |
| Dokun-al, dokun-bırak | Kapalı; 2 başarısız sürükleme sonrası önerilir (§8) | Oyuncu | Öneri tek dokunuşla kabul edilir |
| Kamera düğmeleri (yakınlaş, döndür) | Görünür | Oyuncu gizleyebilir | 4–6 yaş için zorunlu alternatif |
| Ebeveyn kapısı (satın alma, dışa paylaşım, dışa/içe aktarma, mağaza bağlantısı) | Her zaman açık | Kapatılamaz | K14 |
| Çocuk Modu kısıtları (kelime seçici, paylaşım sayfası, dışa/içe aktarma; mola önerisi) | Açık; ayrı bir mod değil, varsayılan durum (G0'da kapatıldı: bkz. `docs/01` §5.2 satır 15) | Ebeveyn (kapı arkasında) tek tek gevşetir | Gevşetmeler cihazda kalır, tek dokunuşla sıfırlanır; serbest ad girişi bu yolla açılır |
| Aylık harcama sınırı | 250 TL | Ebeveyn | — |
| Titreşim | Açık | Oyuncu | — |
| Azaltılmış hareket | Sistem ayarını izler | Oyuncu | — |

### 3.7 Kademe geçiş akışı

```
Kolay Yapı (varsayılan)
  -> Kütüphane'de "Serbest el" araştırması tamamlanır VEYA oyuncu editörde kademe düğmesine dokunur (araştırma sonrası görünür)
Serbest Yapı
  -> "Usta aletleri" araştırma dalı tamamlanır
Usta Yapı
Her kademeden bir alt kademeye editör içinden tek dokunuşla dönülür; seçim yaratım başına hatırlanır.
```

Kural: kademe **araç görünürlüğünü** değiştirir; parça kataloğunu, bütçeyi ve kayıt biçimini değiştirmez. Usta Yapı'da yapılmış bir eser Kolay Yapı'da açılabilir (araçlar gizli, eser bozulmaz). Araştırma adları ve maliyetleri: `docs/14`, `docs/11`. Ağacın tam tanımı `docs/65`.

### 3.8 Pazar ve cihaz varsayımları (1.0)

| Başlık | Varsayım |
|---|---|
| Dil ve bölge | Türkçe; Türkiye öncelikli; bölgesel fiyatlandırma |
| Cihaz (4–7) | Aile tableti veya ebeveynin orta sınıf Android telefonu; düşük bellek katmanı önemli |
| Cihaz (8–14) | Orta sınıf Android ağırlıklı |
| Cihaz (15+) | Karışık; iPhone payı daha yüksek |
| Bağlantı | Çevrimdışı oynanış varsayılır (araç, okul, tatil) |
| Mağaza listeleme | Kids Category / "Aileler için" kurallarına uyumlu tasarım; resmî listeleme kararı yayın öncesi (plan §15 soru 6) |

### 3.9 Oynatma testi protokolleri

| Test | Katılımcı | Derleme | Süre | Ölçülen |
|---|---|---|---|---|
| T-A | 4–6 yaş, 5 çocuk, ebeveyn eşliğinde | Metinsiz (`empty`) | 15 dk | §3.1 ölçütleri; takıldığı her ikon kayda geçer |
| T-B | 7–10 yaş, 5 çocuk | Türkçe | 30 dk | §3.2 ölçütleri |
| T-C | 11–14 yaş, 3 oyuncu | Türkçe | 30 dk | "Çocuk oyunu" algısı, kademe geçişi |
| T-D | 15+, 8 oyuncu (en az 3'ü dekor oyunu deneyimli) | Türkçe | 30 dk | §3.3 ölçütleri |
| T-E | 5 ebeveyn | Türkçe | 10 dk | §3.4 ölçütleri; ebeveyn alanı |

Kurallar: gözlemci yönlendirmez; çocuk testlerinde yalnızca "ne yapmak istersen yap" denir; yardım isteği sayılır ve 20 sn beklendikten sonra yanıtlanır; oturum ekran kaydı ve dokunuş izi cihazda yerel tutulur, ebeveyn onayıyla alınır; kişisel veri tutulmaz (yalnızca yaş bandı ve katılımcı kodu).

## 4. Veri

Katmanlar çalışma zamanında **saklanmaz** (yaş bilgisi toplanmaz). Saklanan, oyuncunun seçtiği ayarlardır (şema: `docs/47` `Player.settings`):

```json
{
  "settings": {
    "editorTier": "easy",
    "showLabels": true,
    "voiceGuide": false,
    "tapToPickPlace": false,
    "cameraButtons": true,
    "relaxations": [],
    "monthlySpendLimit": 250,
    "haptics": true,
    "reducedMotion": "system",
    "handedness": "right"
  }
}
```

Oynatma testi kaydı (depoda `playtests/` altında; kişisel veri içermez):

```json
{
  "sessionId": "playtest.t_a.s03",
  "protocol": "T-A",
  "ageBand": "4-6",
  "build": { "version": "0.8.0", "locale": "empty" },
  "minutes": 15,
  "results": {
    "firstBuildingUnaided": true,
    "firstOutfitUnaided": true,
    "firstEasyCreationUnaided": false,
    "helpRequests": 3,
    "parentGatePassed": false,
    "stuckIcons": ["ui.action.confirm_01", "ui.action.rotate_01"]
  },
  "notes": "Onay düğmesini nesnenin parçası sandı; iki kez kameraya dokundu."
}
```

## 5. Hata durumları

| Durum | Neden | Önleme | Tespit | Kurtarma |
|---|---|---|---|---|
| Çocuk Serbest veya Usta Yapı'da kaybolur | Kademe düğmesine kazara dokunma veya büyük kardeşin ayarı | Kademe yaratım başına hatırlanır; Kolay Yapı'ya dönüş her zaman görünür | Editörde 30 sn boyunca yalnızca geçersiz yerleştirme denemesi | Editör "Kolay Yapı'ya dön" ikonunu zıplatır (tek dokunuş) |
| Yetişkin oyunu çocuksu bulur | İlk dakikalarda yalnızca büyük düğmeler ve basit adımlar | Her adım atlanır; derinlik silüetlerle sezdirilir | T-D çıkış sorusu | Mağaza görselleri ve ilk 10 dakika akışı gözden geçirilir |
| Çocuk ebeveyn kapısını geçer | Kapı çok kolay veya tahmin edilebilir | Yazılı ve aritmetik kapı; her seferinde farklı soru | T-A testinde geçme sayısı > 0 | Kapı zorluğu artırılır; yayın engellenir |
| Yetişkin ebeveyn kapısından bunalır | Her satın almada kapı | "Bu oturumda yeniden sorma" (kapı arkasında) | T-E ve destek talepleri | Ayar varsayılanı gözden geçirilir; kapı kaldırılmaz |
| İkon çocukça anlaşılmaz | Soyut kavram (geri al, grupla) | İkon eylemi canlandırır; basılı tutunca önizleme | Tanıma testi < 4/5 | İkon yeniden tasarlanır; geçene kadar yayınlanmaz |
| Cihaz paylaşımında kardeş eseri bozar | Tek profil | Geri al, Geri Dönüşüm Kutusu, günlük otomatik yedek (son 7), adlandırılmış anlık yedek | Destek talebi | Ayarlar'dan geri yükleme (`docs/39`) |
| Varsayılan korumada yetişkin serbest ad giremez | Varsayılan koruma | Ebeveyn alanında tek tek gevşetme (serbest metin ad); kelime seçici yine de zengin | Ad ekranında kilit piktogramına dokunma sayısı | Kilit piktogramı ebeveyn alanına götürür |
| Okuyan çocuk etiketleri kapatıp kaybolur | Merak | Düzen etiketsiz eksiksiz; ayar tek dokunuşla geri gelir | — | — |
| 11–14 yaş öğreticiyi tümden atlar, editörü bulamaz | Hız | Atölye'ye ilk dokunuşta editör kapısı her zaman ipucu verir; ilk yaratım görevi balonda kalır | İlk 45 dakikada yaratım yok | Görev balonu Atölye'yi gösterir; baskı yok |
| Testte çocuk bulunamaz | Erişim | Plan §15 soru 6 Faz 0'da kapatılır | G0 | Anaokulu veya aile çevresi iş birliği; test olmadan G8 geçilmez |

## 6. Test ve kabul ölçütleri

- T-A, T-B, T-D testleri dikey dilim (G8) ve beta öncesi (G12) en az birer kez yapılır; T-C ve T-E en az beta öncesi bir kez.
- §3.1, §3.2, §3.3 başarı ölçütü tablolarındaki plan kaynaklı satırlar (ilk bina, kıyafet, Kolay Yapı, yönlendirmesiz ikinci yaratım, 30 dakikada özgün eser, farklılık) **kapı koşuludur**; öneri satırları (§8) izlenir ve raporlanır.
- Metinsiz derlemede T-A senaryosu bot tarafından da tamamlanır.
- Yerleşim taraması: 6 ekran boyutu x 5 dil paketi x metin ölçeği %150; taşma 0.
- Çekirdek düğmeler 64 dp, diğer hedefler >= 48x48 dp, aralık >= 8 dp (otomatik ölçüm).
- Her iki parmak jestinin tek parmak veya düğme karşılığı var (kontrol listesi, `docs/19`).
- Uygulamada yaş, doğum tarihi veya ad soran ekran yok (ağ izlemesi ve ekran envanteriyle doğrulanır).
- Kademe değişimi sonrası kayıt bayt düzeyinde yalnızca `settings.editorTier` alanında farklıdır.

## 7. Bağımlılıklar

| Dayandığı | Neden |
|---|---|
| `docs/05` | Oyuncu tipleri (motivasyon ekseni; bu doküman yaş ve yetenek ekseni) |
| `docs/14` | Kademeler ve araç açılımı |
| `docs/19`, `docs/18` | Jest alternatifleri, kamera düğmeleri |
| `docs/25`, `docs/42` | Ebeveyn kapısı, harcama sınırı |
| `docs/33` | Ad filtresi, kelime seçici |
| `docs/44` | Erişilebilirlik ayarları |
| `docs/49`, `docs/50` | Oynatma testi ve QA süreçleri |
| `docs/61`, `docs/62` | İlk oturum ve ilk hafta akışları |
| `docs/64` | Mağaza listeleme ve yaş derecelendirme |

## 8. Yeni sabitler (öneri)

| Ad | Değer | Açıklama |
|---|---|---|
| Yaş katmanı sınırları | 4–7, 8–14, 15+ | Plan ile aynı; test bantları 4–6, 7–10, 11–14, 15+ olarak ayrıştırıldı |
| `audience.t_a.help_requests_max` | 2 (medyan, ilk 15 dk) | 4–6 yaş yardım isteme üst sınırı; izleme ölçütü |
| `audience.t_b.free_tier_adopt` | 8'den >= 5 | Serbest Yapı'ya kendi isteğiyle geçiş |
| `audience.beta.collection_page_week1` | >= %50 | 8–14 katmanı ilk hafta koleksiyon ölçütü |
| `audience.beta.third_session_return` | >= %60 | Üçüncü oturuma dönme |
| `audience.beta.advanced_tool_week1` | >= %40 | 15+ katmanı ileri araç ölçütü |
| `audience.first_card_session1` | >= %70 | İlk oturumda paylaşım kartı oluşturma (paylaşma değil) |
| `settings.childMode` varsayılanı | G0'da plan değeri kabul edildi: ayrı `childMode` anahtarı yok | Koruma varsayılan durumdur (K14); ebeveyn gevşetmeleri `settings.relaxations[]` içinde tek tek tutulur, cihazda kalır, tek dokunuşla sıfırlanır |
| "Bu oturumda yeniden sorma" | Ebeveyn kapısı arkasında, oturum boyu | Yetişkin sürtünmesini azaltır; mağaza politikasına uygunluğu `docs/25` ve `docs/64`'te doğrulanır |
| `input.tap_pick_place.suggest_after_fails` | 2 | Başarısız sürüklemeden sonra dokun-al önerisi |
| `editor.tier.stuck_hint_sec` | 30 | Kolay Yapı'ya dönüş ipucu için oynanan süre |
| Oynatma testi protokolleri | T-A ... T-E | Katılımcı sayıları ve süreleri §3.9 |
| Yardım yanıt gecikmesi | 20 sn | Oynatma testinde gözlemcinin bekleme süresi |
| Araştırma adları | "Serbest el", "Usta aletleri" | Çalışma adları; `docs/65` kesinleştirir |

İzleme ölçütleri 1.0'da cihazdan dışarı veri çıkmadığı için yalnızca beta geri bildirim dosyası ve oynatma testlerinden ölçülür (plan §7.9).
