# 25 — Gelir Modeli
> Kapsam: 1.0 = yalnızca tüketilmeyen (non-consumable) ürünler, StoreKit 2 + Google Play Billing, sunucusuz; 10 ürün + İnci kozmetik kataloğu (İnci yalnızca kazanılır). 1.1-1.2 = Festival Bileti (tüketilmeyen, süresiz), hayvan ve ada teması paketleri. Çevrim içi (1.5) = İnci satışı (tüketilen, sunucu doğrulamalı). 1.6 = Ada Kulübü (abonelik). 2.0 = plan pazarı (yalnızca Sikke; gerçek para yok).

## 1. Amaç ve ilkeler

Reklamsız, çocuk için güvenli ve dürüst bir gelir modeli: oyuncu ne aldığını ve kaç lira ödediğini her zaman görür; aldığı şey kalıcıdır; almadığında hiçbir şey kaybetmez.

İlkeler:

1. **Çeşit satılır, yetenek satılmaz.** Tüm çekirdek binalar, tüm editör araçları, tüm parseller, temel parça ailelerinin tamamı ve tam renk paleti ücretsizdir (K20). Para yalnızca ek görünüm çeşidi alır.
2. **Para ilerleme satın almaz.** Hiçbir ürün Sikke, malzeme, İlham, CP, AS, depo, şarj vermez. Ücretli içerik CP vermez (docs/24 §3.14). Zamanlayıcı olmadığı için hızlandırıcı diye bir ürün olamaz (K15).
3. **Gerçek para fiyatı, tam içerik listesi.** Her ürün sayfasında mağazadan gelen yerel fiyat ve içindeki her parçanın resmi vardır. Sürpriz kutu yok.
4. **Kalıcı ve geri yüklenebilir.** 1.0'da satılan her şey tüketilmeyen üründür; mağazanın "satın alımları geri yükle" akışı yeterlidir (K11).
5. **Çocuk mağazaya kendiliğinden ulaşamaz.** HUD'da mağaza düğmesi, fiyat, teklif balonu yoktur; mağaza ebeveyn kapısının arkasındadır (K14).
6. **FOMO yok.** Geri sayım, "son şans", süreli indirim, kaçan teklif yoktur. Etkinlik eşyaları Anı Dükkânı'nda geri gelir (docs/28).

## 2. Kararlar

| Karar | Sonuç |
|---|---|
| K5 | Ücretsiz indirme, reklamsız; doğrudan fiyatlı kalıcı paketler + süresi dolmayan Festival Bileti + isteğe bağlı Ada Kulübü. Loot box, FOMO, güç satışı yok. |
| K11 | 1.0: yetkiler cihazda, makbuz mağazadan; sunucu doğrulaması yok. 1.5+: İnci ve yetkiler sunucu-otoriter. |
| K12 | iOS StoreKit 2, Android Google Play Billing; ince yerel Capacitor eklentisi; tek `Iap` arayüzü; üçüncü taraf SDK yok. |
| K14 | Apple Kids Category ve Google Families kurallarına uyum: satın alma ve dış bağlantı ebeveyn kapısı arkasında. |
| K15 | Süre/hızlandırma ürünü yok. |
| K20 | Yaratıcılık paraya kilitlenmez. |
| Plan §3.9 | 1.0'da tüketilen ürün ve abonelik yok; korsan riski kabul edilir. |

## 3. Kurallar ve akışlar

### 3.1 Ücretsiz / ücretli sınırı

| Alan | Ücretsiz (her zaman) | Ücretli (isteğe bağlı) |
|---|---|---|
| Binalar | 24 çekirdek binanın tamamı, tüm seviyeler ve uzmanlaşmalar | Bina dış kaplaması setleri (yalnızca görünüm) |
| Editör | Üç kademe, tüm araçlar, şekil tutamaçları, Canlandır, Resim Tahtası, Serbest Atölye, 200 plan yuvası | Yok. Araç hiçbir zaman satılmaz |
| Parçalar | Temel ve mimari ailelerin tamamı (bedelsiz, sınırsız); oynayarak açılan özel aileler | Ek süs parça aileleri (ör. kemer ve kubbe süslemeleri); işlev değil biçim çeşidi |
| Renk/desen | Tam palet, tüm parametrik desenler | Yok |
| Ada | Tüm parseller, arazi araçları, 2 ada teması | Ek ada temaları (1.1+) |
| Dekor | 180 katalog dekoru; her mevsim etkinliğinin ücretsiz seti | Tema dekor paketleri (12'şer nesne) |
| Karakter | Tüm yuvalar, 120 parça, tüm renkler, kendi baskın | Kıyafet setleri (6 parça) |
| Hayvanlar | 3 hayvan, dostluk yolu ile | Ek hayvanlar (1.1+), doğrudan fiyatlı, ne alındığı belli |
| Koleksiyon | Tüm ödüllü sayfalar | Paket sayfaları (ödülsüz, yalnızca damga) |
| Paylaşım | Foto modu, tüm oranlar, kartlar, plan kodu | Ek foto çerçeveleri (paket içinde) |
| Etkinlik | Görev zinciri, jeton dükkanının tamamı | Festival Bileti (1.1+): ek kozmetik ödül yolu |

Oran kuralı: her sürümde ve her mevsimde eklenen içeriğin **en az %50'si ücretsiz**tir (nesne adediyle). 1.0'da ücretli içerik, plan §8'deki MVP içerik hedeflerine **ek** üretilir (yaklaşık 42 dekor, 23 karakter parçası, 8 özel parça, 2 kaplama seti); ücretsiz hedefler kısılmaz.

### 3.2 Ürün türleri

| Tür | Mağaza türü | Sürüm | Sahiplik | Geri yükleme |
|---|---|---|---|---|
| Kalıcı paket (dekor, kıyafet, kaplama, parça) | Tüketilmeyen | 1.0 | İkili (var/yok) | Mağaza |
| Kurucu Paketi | Tüketilmeyen | 1.0 | İkili | Mağaza |
| Festival Bileti | Tüketilmeyen (etkinlik başına ayrı ürün) | 1.1-1.2 | İkili; süresi dolmaz | Mağaza |
| Hayvan, ada teması | Tüketilmeyen | 1.1-1.2 | İkili | Mağaza |
| İnci paketi | Tüketilen | 1.5 | Bakiye (sunucu) | Sunucu |
| Ada Kulübü | Otomatik yenilenen abonelik | 1.6 | Süreli yetki (sunucu) | Mağaza + sunucu |

### 3.3 1.0 ürün kataloğu

Ürün kimliği iki mağazada aynıdır ve içerikteki `Purchase` kaydının `id`'sidir. Fiyat kademesi önerilen TRY raf fiyatıdır; ekranda **her zaman mağazadan gelen yerelleştirilmiş fiyat** (`displayPrice`) gösterilir, koda fiyat gömülmez.

| # | Kimlik | Ad | İçerik (tamamı ürün sayfasında resimli listelenir) | Kademe | TRY |
|---|---|---|---|---|---|
| 1 | `iap.pack.founder_01` | Kurucu Paketi | 6 özel dekor (kurucu anıtı, çifte fener, çiçekli kemer, bank, tabela direği, pusula taşı) + 1 kıyafet seti (5 parça) + Ev için 1 kaplama + kurucu amblem çerçevesi + 2 foto çerçevesi | K6 | 149,99 |
| 2 | `iap.deco.garden_party_01` | Bahçe Şenliği | 12 dekor: flamalar, uzun masa, sandalyeler, limonata tezgahı, çiçek kasaları, kağıt fenerler | K4 | 79,99 |
| 3 | `iap.deco.seaside_01` | Sahil Kasabası | 12 dekor: şezlong, şemsiye, tekne, balık ağı direği, deniz feneri lambası, iskele babası, yüzme simidi | K4 | 79,99 |
| 4 | `iap.deco.evening_lights_01` | Işıklı Akşam | 12 dekor (ışık veren): ip ışıklar, fener direkleri, mum kavanozları, ışıklı kemer | K4 | 79,99 |
| 5 | `iap.outfit.explorer_01` | Kaşif Seti | 6 karakter parçası: şapka, ceket, pantolon, bot, sırt çantası, dürbün kolyesi | K2 | 49,99 |
| 6 | `iap.outfit.gardener_01` | Bahçıvan Seti | 6 parça: hasır şapka, önlük, tulum, çizme, eldiven bileziği, sulama çantası | K2 | 49,99 |
| 7 | `iap.outfit.starry_01` | Yıldızlı Gece Seti | 6 parça: pelerin, yıldız taç, pijama üst/alt, terlik, ay kolyesi | K2 | 49,99 |
| 8 | `iap.skin.pastel_town_01` | Pastel Kasaba Kaplaması | 8 bina için dış kaplama (Ev, Atölye, Depo, Kafe, Kütüphane, Laboratuvar, Pazar, Meydan) | K3 | 59,99 |
| 9 | `iap.skin.wood_cabin_01` | Ahşap Kulübe Kaplaması | Aynı 8 bina için dış kaplama | K3 | 59,99 |
| 10 | `iap.parts.arches_01` | Kemerler ve Kubbeler | 8 özel süs parçası (Yaratım Editörü): sivri kemer, soğan kubbe, korkuluk, süslü sütun başı ve benzeri | K3 | 59,99 |

Kurallar:
1. **Örtüşme yok:** hiçbir nesne iki üründe birden bulunmaz; 1.0'da "hepsi bir arada" demeti yoktur (sunucusuz ortamda "zaten sahip olduğun parçaya yeniden ödeme" sorununu kökten keser).
2. **Kurucu Paketi "tek seferlik"tir, süreli değildir:** bir kez alınır, mağazadan hiç kalkmaz, geri sayımı yoktur.
3. Dekor ve parça paketlerinde her nesneden **2 hediye kopya** satın alma anında envantere gelir; sonraki kopyalar ücretsiz eşdeğerleriyle aynı malzemeyi ister (docs/24 §3.14).
4. Ücretli özel parçalar Serbest Atölye'de satın almadan **denenebilir** (mağaza sayfasındaki "Dene" önizlemesi, salt-okunur sahne); plana kaydedilemez.
5. Başkasının planı ücretli parça içeriyorsa içe aktarma reddedilmez: eksik parçalar listelenir, parça yerine nötr yer tutucu konur; mağazaya yönlendiren düğme **yoktur** (çocuk akışında satış baskısı olmaz; ebeveyn, profil menüsünden mağazaya girebilir).
6. Ürün sayısı 1.0'da 10 ile sınırlıdır; vitrin tek ekrana sığar.

### 3.4 Fiyat kademeleri (TRY, öneri)

| Kademe | TRY | Kullanım |
|---|---|---|
| K1 | 29,99 | Küçük ek (1.1+: tek foto çerçeve seti) |
| K2 | 49,99 | Kıyafet seti |
| K3 | 59,99 | Bina kaplaması, parça paketi |
| K4 | 79,99 | Tema dekor paketi; hayvan (1.1+) |
| K5 | 99,99 | Ada teması, Festival Bileti (1.1+) |
| K6 | 149,99 | Kurucu Paketi |
| K7 | 199,99 | (ayrılmış; 1.0'da kullanılmaz) |

Kademeler yayın öncesinde App Store ve Play fiyat tablolarıyla, KDV ve mağaza komisyonu (küçük işletme programı, plan §13-80) dahil doğrulanır. Diğer ülkeler: mağazanın otomatik bölgesel eşdeğeri; elle ayar yalnızca yumuşak lansman verisiyle. **İndirim kuralı:** üstü çizili fiyat, "%x indirim" rozeti, sahte çıpa fiyatı yasaktır (plan §13-75). Fiyat değişirse yalnızca yeni fiyat gösterilir.

### 3.5 Mağazaya erişim ve ebeveyn kapısı

**Erişim yolu (tek yol):** Ada HUD -> profil düğmesi -> profil menüsü -> "Ebeveyn alanı" -> ebeveyn kapısı -> Mağaza. HUD'da, Kur kataloğunda, görev balonunda, Defter'de mağazaya götüren hiçbir düğme, rozet, parıltı veya kilitli "ücretli" nesne silüeti yoktur. Kur kataloğu ücretli nesneleri ancak satın alındıktan sonra gösterir.

**Ebeveyn kapısı akışı**

```
KAPALI
  -> (Ebeveyn alanına dokun) SORU
SORU: rastgele üretilmiş, yazıyla verilmiş bir çarpma (tek tanım: docs/42 §3.3)
      ör. "On üç çarpı yedi kaç eder?"
      - sayılar yazıyla, yanıt ekrandaki rakam tuş takımıyla (hazır seçenek yok)
      - her açılışta yeni soru
  -> doğru: AÇIK
  -> yanlış: SORU (yeni soru); art arda 3 yanlış: 30 sn güvenlik gecikmesi, sonra KAPALI (adaya dön)
AÇIK: mağaza, satın alma, geri yükleme, dışa paylaşım onayı, dışa/içe aktarma, ayarların korumalı bölümü
  -> mağazadan/ebeveyn alanından çıkış, uygulamanın arka plana geçmesi veya 1 satın alma tamamlanması: KAPALI
```

Kurallar:
1. Kapı bilinçli olarak **yazılıdır** (plan §5.4); okuma bilmeyen çocuğu durdurmanın yolu budur. Metinsiz derleme testinde bu ekran muaftır.
2. Kapı her mağaza girişinde ve **her satın alma öncesinde** yeniden sorulur (bir açılış = en çok bir satın alma).
3. Oyun içi bekleme veya geri sayım yoktur; 3 yanlışta kapı 30 sn kapanır ve adaya dönülür (güvenlik gecikmesi, oyun zamanlayıcısı değildir; çocuk HUD'ında sayaç görünmez; docs/42 §3.3).
4. Kapı yanıtı hiçbir yere kaydedilmez; deneme sayısı yalnızca yerel tanılama sayacıdır.
5. Kapı, işletim sisteminin kendi satın alma onayının (Face ID, parola, Ask to Buy) **yerine geçmez**, önüne eklenir.
6. Kapı her zaman zorunludur: Çocuk Modu ayrı bir mod değil varsayılan durumdur ve satın alma kapısı gevşetilebilir ayarlardan değildir (1.0'da yaş sorulmaz; herkes çocukmuş gibi korunur, K14).

### 3.6 İnci kozmetik kataloğu (1.0: yalnızca kazanılan İnci ile)

Katalog, Defter'in "Ödüller" sayfasından açılır (mağazada değil; gerçek para içermez, bu yüzden ebeveyn kapısı gerekmez). Toplam 240 İnci; 1.0 arzı 279 (docs/24 §3.7).

| # | Kimlik | Ürün | İnci |
|---|---|---|---|
| 1 | `cos.effect.sparkle_steps_01` | Parıltılı ayak izi efekti | 35 |
| 2 | `cos.effect.leaf_trail_01` | Yaprak izi efekti | 30 |
| 3 | `cos.emote.cartwheel_01` | Çember hareketi (emote) | 25 |
| 4 | `cos.emote.bow_01` | Reverans (emote) | 25 |
| 5 | `cos.pose.star_01` | Yıldız pozu (foto) | 20 |
| 6 | `cos.pose.thinker_01` | Düşünen pozu (foto) | 20 |
| 7 | `cos.frame.photo_gold_01` | Altın foto çerçevesi | 20 |
| 8 | `cos.frame.emblem_shell_01` | Deniz kabuğu amblem çerçevesi | 15 |
| 9 | `cos.pet.bowtie_01` | Hayvan papyonu | 15 |
| 10 | `cos.pet.flowercrown_01` | Hayvan çiçek tacı | 15 |
| 11 | `cos.idle.stretch_01` | Gerinme boşta animasyonu | 10 |
| 12 | `cos.walk.skip_01` | Seke seke yürüyüş | 10 |

Harcama akışı: ürüne dokun -> önizleme (karakter üzerinde canlı) -> "Al" -> İnci düşer -> ekranda 3 dakika "Geri al" düğmesi (dokunulursa İnci iade, ürün geri alınır). İnci hiçbir şeye çevrilmez.

### 3.7 Satın alma akışı (teknik)

Tek arayüz: `Iap{ loadProducts(ids), purchase(id), restore(), currentEntitlements(), onUpdate(cb) }`. Web/geliştirme ortamında sahte uygulama (plan §7.5).

| Adım | iOS (StoreKit 2) | Android (Play Billing) |
|---|---|---|
| Ürünleri yükle | `Product.products(for:)` | `queryProductDetailsAsync` |
| Satın al | `product.purchase()` | `launchBillingFlow` |
| Sonuç | `.success(verified)` / `.pending` / `.userCancelled` | `PurchasesUpdatedListener`: `OK` / `PENDING` / `USER_CANCELED` / hata |
| Doğrulama | `VerificationResult` (imzalı işlem, cihazda) | İmza denetimi yok (sunucusuz); `purchaseState == PURCHASED` |
| Teslim sonrası | `transaction.finish()` | `acknowledgePurchase` (3 gün içinde zorunlu; yoksa otomatik iade) |
| Yetkileri oku | `Transaction.currentEntitlements` | `queryPurchasesAsync(INAPP)` |
| Arka plan güncellemeleri | `Transaction.updates` dinleyicisi (uygulama açılışında başlar) | Açılışta ve ön plana dönüşte `queryPurchasesAsync` |
| İade/iptal | `revocationDate` dolu işlem | Ürün `queryPurchases` sonucundan düşer |
| Bekleyen | Ask to Buy -> `.pending` | `PENDING` (nakit/ebeveyn onayı) |

**Sunucu doğrulaması (yalnızca `VITE_ONLINE`, 1.5):** yerel teslimden sonra `proof` bellekten `purchaseVerify`'a sunulur; karar `confirmed` (işlem bitirilir) / `retry` (yerel hak korunur, işlem bitirilmez, sonra yeniden sunulur) / `denied` (hak verilmez veya geri alınır). Ayrıntı ve tel biçimi: docs/42 §3.5.4. Varsayılan (çevrimdışı) derlemede bu adım yoktur.

**Durum makinesi (ürün başına)**

```
YOK -> (Satın al) KAPI -> ÜRÜN_YÜKLENİYOR -> MAĞAZA_SAYFASI
MAĞAZA_SAYFASI -> iptal: YOK
               -> beklemede: BEKLİYOR ("ebeveyn onayı bekleniyor" kartı; oyun normal sürer)
               -> başarılı: DOĞRULANDI -> TESLİM (yetki yaz, hediye kopyaları ver) -> ONAY (finish/acknowledge) -> SAHİP
               -> hata: HATA (sakin mesaj, para çekilmedi bilgisi, yeniden dene)
BEKLİYOR -> (açılışta/dinleyicide onay gelir) DOĞRULANDI ...
         -> (reddedildi/süresi doldu) YOK
SAHİP -> (iade/iptal algılandı) GERİ_ALINDI
```

Kurallar:
1. **İdempotent teslim:** teslim `entitlements` kümesine ürün kimliğini eklemektir; hediye kopyalar `grantedGifts[productId] = true` bayrağıyla bir kez verilir. İkinci teslim hiçbir şey değiştirmez (çift dokunma, gecikmiş yanıt, yeniden açılış güvenli).
2. **Onay sırası:** önce yerel teslim ve kayıt (atomik yazma), sonra `finish`/`acknowledge`. Onay başarısızsa her açılışta yeniden denenir; Android'de 3 günlük süre dolmadan kapatılır.
3. **Açılış uzlaştırması:** her açılışta ve ön plana dönüşte yetkiler mağazadan okunur; yerelde eksik olan teslim edilir, mağazada artık olmayan (iade) geri alınır. Mağazaya ulaşılamazsa yerel önbellek geçerlidir.
4. **Yetki önbelleği süresizdir:** çevrimdışı oyuncu satın aldığı içeriği her zaman kullanır. Geri alma yalnızca mağazadan gelen **olumlu** iade/iptal bilgisine dayanır; "ulaşılamadı" geri alma nedeni değildir.
5. **Geri yükle düğmesi:** ebeveyn alanında, her zaman görünür; `restore()` sonrası sonuç listesi resimli gösterilir.
6. **Ağ yoksa:** mağaza sayfası "bağlantı gerekli" kartı gösterir; oyunun geri kalanı etkilenmez.

### 3.8 İade, aile paylaşımı, çoklu cihaz

| Konu | Kural |
|---|---|
| İade / geri ödeme | Yetki kaldırılır. **Yerleştirilmiş nesneler ve giyilmiş parçalar yerinde kalır** ("miras" etiketiyle); yeni kopya üretilemez, kıyafet çıkarılırsa yeniden giyilemez. Hediye kopyalar envanterden alınmaz. Oyuncunun adası bozulmaz. |
| Aile paylaşımı (yalnızca iOS) | Tüm tüketilmeyen ürünlerde açık. Paylaşılan yetki `currentEntitlements` içinde gelir; aynı kurallar. Android'de yoktur (Google Play uygulama içi ürünleri aile kitaplığına almaz). |
| Çoklu cihaz | Aynı mağaza hesabı -> geri yükle ile aynı yetkiler. Ada kaydı ayrı konudur (docs/39, 41). |
| iOS <-> Android | Yetkiler mağazalar arasında taşınmaz (1.0). `.minik` içe aktarmada ücretli nesneler "miras" olarak korunur, yeni kopya için o mağazada sahiplik gerekir. 1.5'te hesap bağlama ile çözülür. |
| Korsan | Kabul edilir (tek oyunculu, sıralamasız). Önlem alınmaz; yalnızca 1.5'te sunucu yetkileri makbuzla yeniden kurar. |

### 3.9 Aylık harcama sınırı ve ebeveyn bilgisi

1. Ebeveyn alanında "Aylık harcama sınırı" ayarı: Kapalı / 100 / 250 / 500 TL / özel. Varsayılan: **250 TL** (ilk mağaza girişinde ebeveyne gösterilir ve değiştirmesi istenir).
2. Yerel defter: takvim ayı başına, bu uygulamadan yapılan satın almaların mağaza fiyatı toplamı. Sınır aşılacaksa "Satın al" düğmesi uyur ve sınırı değiştirme yolu gösterilir (yine kapı arkasında).
3. Ebeveyn alanı özeti: satın alınanlar (tarih, ürün, fiyat), bu ayki toplam, geri yükle, "satın almaları tamamen kapat" anahtarı (açıkken mağaza salt-görüntü olur).
4. Satın alma sonrası ekran: ne alındığı resimli, "nerede bulunur" (Kur kataloğu/gardırop rafı), makbuzun mağaza hesabına gittiği bilgisi. Çocuğa dönük kutlama ölçülüdür; "daha fazlasını al" önerisi yoktur.

### 3.10 Karanlık desen yasak listesi

Aşağıdakilerin hiçbiri oyunda bulunamaz; QA kontrol listesinin (docs/64) maddeleridir.

| # | Yasak |
|---|---|
| 1 | Loot box, sürpriz kutu, çark, kazı-kazan, içeriği satın almadan önce belli olmayan her ürün |
| 2 | Geri sayımlı teklif, "son x saat", "az kaldı" sayacı, stok sınırı yalanı |
| 3 | Üstü çizili fiyat, sahte indirim yüzdesi, çıpa fiyat |
| 4 | Gerçek para fiyatını gizleyen ara birim (1.0'da hiçbir gerçek para ürünü İnci ile fiyatlanmaz) |
| 5 | Süre atlama, hızlandırma, enerji, can, bekleme satışı (zamanlayıcı yok) |
| 6 | Sikke, malzeme, İlham, CP, AS, depo kapasitesi, araç veya editör yeteneği satışı |
| 7 | HUD'da mağaza düğmesi, parlayan teklif balonu, açılışta açılan teklif penceresi |
| 8 | Çocuğa dönük satış dili: karakterin/hayvanın üzülmesi, "arkadaşında var" kıyası, NPC'nin ürün istemesi |
| 9 | Katalogda satın alınmamış ücretli nesneyi kilitli gösterip dokununca mağazaya götürmek |
| 10 | Tek dokunuşla satın alma; ebeveyn kapısız satın alma; kapıyı "bir daha sorma" ile kapatma |
| 11 | Giriş serisi, seri kırılma cezası, "bugün girmezsen kaybolur" ödülü |
| 12 | Bildirimle satış veya geri çağırma (1.0'da bildirim hiç yok) |
| 13 | Kaybetme korkusu: süresi dolan bilet, kaybolan etkinlik eşyası, iptal edince silinen kazanım |
| 14 | Kapatması zor pencere, küçük/gizli çarpı, "hayır" düğmesini utandıran metin |
| 15 | İlerleme duvarı koyup çözümü satmak (ekonomi simülatörü A3 ve A9 ile denetlenir) |
| 16 | Ödeyenlere ayrı görsel statü sıralaması, harcama rozetleri |
| 17 | Kişiselleştirilmiş fiyat veya davranışa göre teklif (1.0'da veri toplanmaz) |
| 18 | Abonelikte gizli yenileme, zor iptal, deneme sonu sürpriz ücret (1.6 için) |

### 3.11 Gelir modeli karşılaştırması

| Model | Artı | Eksi | 4+ / çocuk uyumu | Bu oyunda |
|---|---|---|---|---|
| Reklam | Ödeme gerektirmez | Veri toplama, kontrolsüz içerik, akışı böler | Uyumsuz | **Yok** (brif ve K5) |
| Tek seferlik ücretli uygulama | En dürüst, en basit | Erişim düşük; sürekli içerik finanse edilemez; deneme yok | Uyumlu | Hayır; yerine ücretsiz + Kurucu Paketi |
| Doğrudan fiyatlı kalıcı paketler | Şeffaf, kalıcı, sunucusuz, geri yüklenebilir | Gelir içerik üretim hızına bağlı | Uyumlu (kapı ile) | **1.0 ana model** |
| Tek seferlik "Kurucu" paketi | İyi değer, erken destekçi hissi | Tek sefer | Uyumlu | **1.0** |
| Süreli sezon bileti | Yüksek gelir | FOMO, "kaçırdım" baskısı, çocukta kaygı | Sorunlu | Hayır |
| Süresi dolmayan Festival Bileti | Sezon geliri, baskısız; eski biletler arşivde | Aciliyet olmadığı için dönüşüm düşük | Uyumlu | **1.1-1.2** |
| Tüketilen premium birim (İnci paketi) | Esnek fiyat | Fiyat gizleme, kazara harcama, sunucu doğrulama şart | Riskli | **1.5**, sınırlı rol: yalnızca kozmetik; İnci -> Sikke yok |
| Abonelik | Öngörülebilir gelir, bulut maliyetini karşılar | Gündelik oyuncuya ağır; iptal kaygısı | Dikkatle | **1.6**, isteğe bağlı Ada Kulübü; oynanış gücü yok |
| Loot box / gacha | En yüksek gelir | Kumar mekaniği; mevzuat ve etik | Kabul edilemez | **Asla** |
| Hızlandırıcı / enerji | Yaygın | Zamanlayıcı gerektirir; K15 ile imkansız | Uyumsuz | **Asla** |
| Güç/ilerleme satışı | Yüksek gelir | Pay-to-win; K20'yi bozar | Uyumsuz | **Asla** |

### 3.12 Çevrimdışı dönem eklemeleri (1.1-1.2)

**Festival Bileti** (`iap.ticket.<etkinlik>_nn`, tüketilmeyen, K5):
- Her mevsim etkinliğinin iki ödül yolu vardır: ücretsiz yol (herkes) ve bilet yolu (yalnızca kozmetik ek ödüller). İlerleme puanı aynı etkinlik jetonu kazanımından gelir (docs/28).
- Bilet **hiç dolmaz**: etkinlik penceresi kapansa da bilet yolu "Arşiv"den etkinleştirilir ve oyuncu istediği zaman, kendi hızında ilerler (arşivdeki bilet için ilerleme puanı haftalık yaratıcı tema ve Anı Dükkânı görevlerinden gelir).
- Eski biletler arşivde süresiz satın alınabilir, aynı fiyatla.
- Bilet yolundaki ödüllerin tam listesi satın almadan önce görünür.

**Hayvan ve ada teması paketleri:** tüketilmeyen, doğrudan fiyatlı; ücretli hayvan dostluk yolu gerektirmez, doğrudan gelir; bakım zorunluluğu yoktur.

### 3.13 Çevrim içi dönemde gelenler (1.5+)

**İnci satışı (1.5).** Tüketilen ürün; satın alma Cloud Functions'ta doğrulanır (App Store Server API / Play Developer API), idempotent teslim (istek anahtarı), bakiye sunucu-otoriter (`wallet` modülü, plan §7.10).

| Ürün (öneri) | İnci | TRY |
|---|---|---|
| `iap.inci.small_01` | 80 | 29,99 |
| `iap.inci.medium_01` | 200 | 69,99 |
| `iap.inci.large_01` | 450 | 149,99 |

Korumalar: İnci yalnızca kozmetik kataloğa harcanır; İnci -> Sikke/malzeme/İlham yoktur; İnci fiyatlı her ürünün yanında yaklaşık TL karşılığı gösterilir; İnci harcamasında 3 dakikalık geri al; aylık harcama sınırı İnci paketlerini de sayar; oynayarak İnci kazanımı sürer; "büyük paket bonusu" gibi miktar çıpası en çok %15 ile sınırlıdır. Çevrimdışı dönemde kazanılmış yerel İnci bakiyesi, hesap bağlanırken makullük denetiminden geçip sunucuya taşınır (tavan: 1.0-1.2 toplam arzı).

**Ada Kulübü (1.6).** Otomatik yenilenen aylık abonelik; ebeveyn hesabına bağlı.

| İçerik | Not |
|---|---|
| Bulut plan yuvası x3 kat | Yerel 200 yuva herkes için sürer |
| Kıyafet yuvası x3 kat | |
| Aylık İnci | Öneri: 150 |
| Ayda 1 özel set | Üyelik bitse de kalır |
| Foto çerçeveleri | Kalır |

Kurallar: oynanış gücü yok; iptal edince kazanılan her şey kalır, yalnızca ek yuvalar salt-okunur olur (içindekiler silinmez, düzenlenemez); iptal tek dokunuşla mağaza abonelik sayfasına gider; ücretsiz deneme sunulursa bitiş tarihi ve ücret satın almadan önce açıkça gösterilir. Karar kapısı: 1.0 gelir verisi hedefin altındaysa Kulüp öne alınabilir; güç satışı hiçbir koşulda gündeme gelmez (plan §14).

### 3.14 İzleme (veri toplamadan)

1.0'da cihazdan veri çıkmaz (K12). Gelir izleme kaynakları: App Store Connect ve Play Console satış raporları, ürün bazında dönüşüm. Oyun içi satın alma hunisi olayları (`iap_store_open`, `iap_gate_pass`, `iap_purchase_start`, `iap_purchase_complete`, `iap_purchase_fail`) yalnızca yerel halka tampona yazılır (plan §7.9). Yumuşak lansman hedefleri ve karar eşikleri docs/64'tedir.

## 4. Veri

Şemalar docs/47 (`Purchase`, `PurchaseRecord`, `Wallet.entitlements`; `Player.entitlements` yoktur). Örnek içerik kaydı:

```json
{
  "id": "iap.deco.seaside_01",
  "ver": 1,
  "kind": "nonConsumable",
  "storeProductId": "iap.deco.seaside_01",
  "priceTier": "K4",
  "nameKey": "item.iap.deco.seaside_01.name",
  "contents": [
    { "asset": "deco.seaside.lounger_01", "giftCopies": 2 },
    { "asset": "deco.seaside.umbrella_01", "giftCopies": 2 }
  ],
  "familyShareable": true,
  "availableFrom": "1.0.0",
  "neverExpires": true
}
```

Oyuncu durumu:

```json
{
  "entitlements": {
    "owned": ["iap.pack.founder_01"],
    "revoked": [],
    "grantedGifts": { "iap.pack.founder_01": true },
    "lastStoreSyncAt": "2027-07-14T09:12:00Z",
    "pending": []
  },
  "purchaseLedger": [
    { "productId": "iap.pack.founder_01", "at": "2027-07-14T09:11:40Z", "price": 149.99, "currency": "TRY", "store": "ios", "txId": "2000000123456789" }
  ],
  "parental": { "monthlyLimit": 250, "purchasesEnabled": true }
}
```

İçerik doğrulayıcı kuralları: `contents` içindeki her varlık `source: "iap"` etiketli; hiçbir varlık iki `Purchase` kaydında yok; `Purchase` kaydında Sikke/malzeme/İlham/CP alanı bulunamaz (şema bunları tanımlamaz); `storeProductId == id`; her ürünün mağaza listeleme metni ve ekran görüntüsü dil paketinde mevcut.

## 5. Hata durumları

| Durum | Neden | Önleme | Tespit | Kurtarma |
|---|---|---|---|---|
| Satın alma başarılı, yanıt gecikti/uygulama kapandı | Ağ, yaşam döngüsü | `Transaction.updates` dinleyicisi; açılış uzlaştırması | Açılışta teslim edilmemiş işlem | Teslim + onay; "satın alman geldi" kartı |
| Çift dokunma / çift teslim | Kullanıcı | Düğme işlem süresince uyur; idempotent teslim | - | İkinci çağrı etkisiz |
| Bekleyen işlem (Ask to Buy) | Ebeveyn onayı | "Bekliyor" kartı; oyun akar | Dinleyici | Onaylanınca teslim; reddedilince kart kalkar |
| Android acknowledge yapılamadı | Ağ | Her açılışta yeniden dene | `isAcknowledged == false` | 3 gün içinde tamamlanmazsa Play iade eder; yetki geri alınır (nesneler "miras") |
| Ürün listesi yüklenemedi | Ağ, mağaza | Önbellekteki son ürün bilgisi **fiyatsız** gösterilir | Zaman aşımı | "Bağlantı gerekli" kartı; satın al düğmesi uyur |
| Mağazada ürün yok / kimlik uyuşmuyor | Yapılandırma | Yayın öncesi kontrol listesi; CI'da kimlik eşleşme testi | `loadProducts` eksik döner | Ürün vitrinden gizlenir, tanılama günlüğü |
| İade algılandı | Kullanıcı/mağaza | - | Uzlaştırma | §3.8 kuralı; sakin bilgi kartı (ebeveyn alanında) |
| Yetki önbelleği bozuk | Dosya bozulması | Önbellek kayıtla aynı atomik yazma | Şema | Mağazadan yeniden oku; ulaşılamıyorsa son sağlam yedek |
| Aylık sınır defteri saat oynamasıyla atlatıldı | Cihaz saati | - | - | Kabul edilir (işletim sistemi onayı asıl korumadır) |
| Kapı arkasına geçmeden satın alma tetiklendi | Kod hatası | `Iap.purchase` yalnızca `ParentGateToken` ile çağrılabilir (tip düzeyinde zorunlu) | Birim test, lint | - |
| StoreKit doğrulaması `unverified` | Kurcalanmış işlem | Doğrulanmamış işlem teslim edilmez | `VerificationResult` | Sakin hata; destek kodu |
| Aile paylaşımı yetkisi çekildi | Aileden çıkma | - | Uzlaştırma | İade kuralıyla aynı |

## 6. Test ve kabul ölçütleri

1. İki mağazada sandbox/test hesabıyla: başarılı, iptal, bekleyen (onay ve ret), iade, geri yükleme, çift dokunma, satın alma sırasında uygulamayı öldürme, uçak modu, gecikmiş yanıt, aile paylaşımı (yalnızca iOS) (G10).
2. Sahte `Iap` ile başsız sözleşme testleri: durum makinesinin her geçişi; idempotent teslim özellik testi (rastgele tekrar/sıra ile aynı son durum).
3. Ebeveyn kapısı: soru üretimi docs/42 §3.3 kuralıyla rastgele; 3 yanlışta 30 sn kapanır; bir açılışta en çok bir satın alma; kapı belirteci olmadan `purchase` derlenmez.
4. Erişim denetimi (Playwright): HUD, Kur, Defter, görev balonu ve Dünya ekranlarında mağazaya giden bağlantı sayısı 0; satın alınmamış ücretli varlık hiçbir katalog listesinde görünmez.
5. Simülatör A9: ödeyen ve ödemeyen profillerin AS farkı <= %1.
6. İçerik doğrulayıcı: §4 kuralları; ücretsiz oran >= %50.
7. Karanlık desen kontrol listesi (§3.10) sürüm adayında madde madde elle işaretlenir; otomatik kısım: kaynakta geri sayım bileşeni, üstü çizili fiyat stili, `discount` alanı yok (lint).
8. Kids Category / Families politika listesi: dış bağlantı yok, veri toplama yok, satın alma kapı arkasında (docs/64).
9. İade sonrası ada bütünlüğü: yerleştirilmiş ücretli nesneler yerinde, kayıt şeması geçerli.
10. Fiyat gösterimi: ekrandaki fiyat dizgisi her zaman mağaza `displayPrice`; pseudo dil paketlerinde taşma yok.

## 7. Bağımlılıklar

docs/24 (İnci arzı, ödeme avantajı denetimi), docs/13 ve 16 (ücretli varlıkların katalogda görünmesi), docs/26 (paket sayfaları), docs/28 (Festival Bileti, Anı Dükkânı), docs/39 (kayıt, atomik yazma), docs/42 (güvenlik, korsan kabulü), docs/44 (ebeveyn alanı erişilebilirliği), docs/46 (`Iap` arayüzü, `wallet` modülü), docs/47 (şemalar), docs/64 (yayın kontrol listesi, mağaza formları).

## 8. Yeni sabitler (öneri)

| Sabit | Değer | Not |
|---|---|---|
| 1.0 ürün sayısı | 10 | §3.3 |
| Fiyat kademeleri K1-K7 | 29,99 / 49,99 / 59,99 / 79,99 / 99,99 / 149,99 / 199,99 TL | Yayın öncesi mağaza tablolarıyla doğrulanır |
| Paket boyutları | dekor 12, kıyafet 6, kaplama 8 bina, parça 8 | |
| Hediye kopya | nesne başına 2 | Simülatör A9 ile doğrulanır |
| Ücretli ek içerik (1.0) | yaklaşık 42 dekor, 23 karakter parçası, 8 parça, 2 kaplama seti | MVP hedeflerine ek |
| Ücretsiz oran | >= %50 | Plan §13-76 |
| Ebeveyn kapısı | docs/42 §3.3 (yazılı çarpma, 3 yanlışta 30 sn); açılış başına 1 satın alma | tek tanım docs/42 |
| Aylık sınır varsayılanı | 250 TL; seçenekler 100 / 250 / 500 / özel | |
| İnci kataloğu | 12 ürün, 10-35 İnci, toplam 240 | Simülatörle doğrulanır |
| İnci paketleri (1.5) | 80 / 200 / 450 İnci; 29,99 / 69,99 / 149,99 TL | |
| Ada Kulübü aylık İnci | 150 | |

Planla çelişki ve boşluklar (G0 durumu): (1) G0'da kapatıldı: Ada Kulübü 1.6. (2) G0'da kapatıldı: yetki önbelleği süresizdir; çevrim içiyken sessizce yenilenir. (3) G0'da kapatıldı: ücretli paketler 1.0 içerik hedefine ektir (yaklaşık +%20). (4) G0'da kapatıldı: İnci harcamasındaki 3 dk geri al penceresi ve ebeveyn kapısındaki 3 yanlışta 30 sn bekleme güvenlik gecikmesidir; K15 "0 zamanlayıcı" kuralını ihlal etmez. (5) 1.0 içerik hedefi "3 hayvan, 2 tema" olduğundan ücretli hayvan ve tema paketleri 1.1'e bırakıldı.
