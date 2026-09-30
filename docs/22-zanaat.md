# 22 — Zanaat
> Kapsam: 1.0 = 3 istasyon (Atölye, Laboratuvar, Kafe; özel tarifler ve kıyafet tarifleri Atölye üzerinden), 40 tarif, anında üretim. 1.1-1.2 = Terzi (kıyafet tarifleri oraya da bağlanır), Sanat Stüdyosu ve Sera tarifleri, L6-L7 tarifleri; alaşım malzeme değil, 1.1'de Laboratuvar L4+ yüzey efektidir. Çevrim içi (1.5+) = değişiklik yok (zanaat tamamen yereldir). 2.0 = Usta İşleri için çok aşamalı proje tarifleri.

## 1. Amaç ve ilkeler

Zanaat, toplanan malzemeyi oyuncunun adasına koyacağı şeye dönüştüren halkadır: ham -> işlenmiş -> eşya/parça/kıyafet. Amacı bekletmek değil, **yeni bir şeyin nasıl yapıldığını keşfettirmek**tir.

İlkeler:

1. **Anında (K15).** "Yap"a basılınca sonuç 2-4 sn'lik atlanabilir kutlama animasyonuyla gelir. Kuyruk, yuva, süre, hızlandırma yoktur.
2. **Tarif bir kez öğrenilir.** Bir eşya tarifinin istasyonda ilk üretimi tarifi "öğrenilmiş" yapar; sonraki kopyalar Kur kataloğundan, yerleştirme anında malzemeden üretilir (istasyona dönmek gerekmez).
3. **Yaratıcılığı kilitlemez (K20).** Temel yapı parçaları tarif gerektirmez. Zanaat yalnızca özel parça, mobilya, dekor, kıyafet ve yemek üretir.
4. **Resimle anlatılır (K18).** Tarif kartı = çıktı resmi + girdi resimleri + dolu/soluk durum. Yazı ikincildir.
5. **Geri alınır.** Yanlış üretimin bedeli yoktur.
6. **Veri tanımlı.** Yeni tarif = bir `Recipe` kaydı; kod değişmez.

## 2. Kararlar

| Karar | Sonuç |
|---|---|
| K15 | Zanaat süresi 0; yalnızca kutlama animasyonu. |
| K20 | Temel parça aileleri tarif dışı ve bedelsiz. |
| K9 | `CraftCommand` tek yazma yolu; undo aynı mekanizma. |
| K18, K19 | Tarif kartları metinsiz okunur; ikonlar model render'ı. |
| Plan §3.8 | Dekor ve yapı parçaları "sahip olunan tarif"tir; her kopya malzeme harcar; kaldırınca %100 iade. |
| Plan §8 | 1.0 içerik hedefi: 40 tarif. |

## 3. Kurallar ve akışlar

### 3.1 Tarif türleri

| Tür | Çıktı | Çıktı nereye gider | Tekrar | Örnek |
|---|---|---|---|---|
| `process` | İşlenmiş malzeme | Stok (depo tavanına tabi) | Sınırsız, toplu üretim | 2 odun -> 1 tahta |
| `item` | Dekor, mobilya, özel yapı parçası | İlk üretim: 1 hazır kopya + tarif öğrenilir. Sonraki kopyalar Kur kataloğundan | Kopya başına malzeme | Ahşap Bank |
| `wear` | Karakter parçası (kıyafet, aksesuar) | Gardırop; tek seferlik | 1 kez (sahiplik ikili) | Hasır Şapka |
| `food` | Yemek (istek ve etkinlikte tüketilir) | "Tepsi" stoğu: tarif başına en çok 5 | Sınırsız | Bitki Çayı |

"40 tarif" sayısı istasyonda üretilen bu kayıtlardır. Kur kataloğundaki diğer dekorlar (180'in geri kalanı) tarif istasyonu gerektirmez: AS, görev, keşif veya Sikke ile açılır ve nesne tanımındaki `copyCost` kadar malzemeyle yerleştirilir (docs/16). İkisi de aynı `Recipe` şemasını kullanır; fark `station` alanının dolu olup olmamasıdır.

### 3.2 İstasyonlar

| İstasyon | Açılış | Tarif türleri | Seviye etkisi |
|---|---|---|---|
| Atölye | AS 3 | `process` (tahta, tuğla, kumaş), `item`, `wear` (1.0) | L1 temel; L2 tuğla, kumaş, kapı/tekerlek; L3 büyük mobilya, cam gerektiren parçalar; L4 uzmanlaşma (Marangoz veya Demirci) parça ailesi; L5 usta tarifleri (1.1) |
| Terzi (1.1) | AS 9 | `wear`, `process` (kumaş) | L1-L3 kıyafet kademeleri; renklendirme bedelsiz |
| Laboratuvar | AS 14 | `process` (cam), `item` (camlı, ışıklı); yüzey efektleri | L1 cam; L2 renkli cam; L3 alet dekorları |
| Kafe | AS 5 | `food` | L1-L3 yemek kademeleri; L4 uzmanlaşma (Pastane veya Çay Bahçesi) |

Zanaat ayrı bir sekme değildir: binaya dokununca açılır (plan §5.3). Editörde eksik özel parça görülürse "nereden bulunur" bağlantısı ilgili istasyonun tarif kartını açar.

### 3.3 Tarifin açılma yolları

| `unlock.type` | Anlam | Görünüm (kilitliyken) |
|---|---|---|
| `as` | AS eşiği | Silüet + AS rozeti |
| `building` | İstasyon seviyesi | Silüet + bina seviyesi piktogramı |
| `research` | Kütüphane düğümü (kimlikler `docs/65`) | Silüet + kitap piktogramı |
| `quest` | Görev ödülü | Silüet + görev balonu piktogramı |
| `discovery` | Keşif ödülü | Silüet + büyüteç piktogramı |
| `request` | Ziyaretçi isteği ödülü | Silüet + ziyaretçi yüzü |
| `ilham` | İlham harcayarak öğrenilir (özel tarif) | Silüet + İlham ikonu ve miktar noktaları |
| `event` | Etkinlik dükkanı/zinciri | Silüet + etkinlik amblemi |

Kilitli tarife dokunmak, açan şeyin resmini gösterir ve oraya gitmeyi önerir (plan §6.1). Birden çok şart `all` ile birleşebilir (ör. `building` + `as`).

### 3.4 Üretim akışı

1. Oyuncu istasyona dokunur -> alt sayfa: tarif ızgarası (çıktı render'ları). Sıra: yapılabilir olanlar -> eksiği olanlar -> kilitliler. "Yeni" rozeti tek yerde toplanır.
2. Tarif kartı: çıktı (büyük, döner önizleme), girdiler (resim + adet noktaları; eldeki dolu, eksik soluk), İlham bedeli varsa İlham ikonu. `process` ve `food` için miktar seçici: 1 / 5 / "en çok" (stok ve tavana göre).
3. Ön denetimler: tarif açık mı, malzeme yeterli mi, çıktı tavana sığıyor mu (`process`: depo; `food`: tepsi 5), `wear` zaten sahip mi. Sorun varsa "Yap" düğmesi uyur; eksik girdiye dokunmak docs/23 §3.5'teki "eksiğe dokun" akışını çalıştırır.
4. "Yap" -> `CraftCommand{recipeId, qty}` hemen uygulanır (stok düşer, çıktı verilir, EP yazılır). Ardından 2-4 sn'lik animasyon: karakter tezgahta çalışır, çıktı "kutudan çıkar". Dokunuşla atlanır. Azaltılmış hareket: 0,5 sn.
5. `item` ilk üretimi: tarif `learned` olur, 1 hazır kopya envantere girer, ekran "Yerleştir" (Kur moduna hayaletle geçer) ve "Sonra" düğmelerini sunar. İlk yerleştirme CP verir (docs/24 §3.1).
6. `item` sonraki kopyalar: istasyondan da Kur kataloğundan da üretilebilir. Katalogdan: nesneyi seç -> hayalet -> onay anında `copyCost` düşer. Yetmiyorsa hayalet yine gezdirilir; onay düğmesi uyur ve eksik malzeme resimleri görünür.
7. Geri al: son `CraftCommand`, çıktısı hala eldeyse (stokta/envanterde/tepside, harcanmamış) tersine çevrilir; girdiler iade edilir, EP geri alınır. Öğrenilmiş tarif öğrenilmiş kalır.

### 3.5 Maliyet ve ödül kuralları

1. Tarif girdisi toplamı, tarifin açıldığı AS'deki depo tavanının %60'ını aşamaz (docs/24 §3.9-4).
2. EP: `process` birim başına 1, diğerleri üretim başına 2 (docs/24 §3.8).
3. CP: zanaatın kendisi CP vermez; CP, çıktının adaya ilk yerleştirilmesinden gelir. `wear` ve `food` CP vermez; koleksiyon girdisidir (docs/26).
4. İlham bedelli tarifler (`ilham`) bedeli **bir kez** öğrenirken alır; kopyalar yalnızca malzeme harcar.
5. `item` tarifinin kopya maliyeti, tarifin girdi listesiyle aynıdır (`copyCost = inputs`), İlham hariç.
6. Uzmanlaşma (L4) tarifleri: uzmanlık değiştirilince öğrenilmiş tarifler ve yerleştirilmiş nesneler kalır; yalnızca yeni kopya üretimi diğer uzmanlığın tariflerinde kapanır.
7. Toplu üretim tek komuttur (tek undo adımı).

### 3.6 1.0 tarif tablosu (40 tarif)

Kısaltmalar: Od odun, Ta taş, Li lif, Ki kil, Me metal, Kr kristal, Th tahta, Tu tuğla, Ku kumaş, Ca cam. Boyut: K küçük, O orta, B büyük (ilk yerleştirme CP'si 15/20/30). "AS", tarifin en erken üretilebildiği seviyedir.

**İşleme (4)**

| # | Kimlik | Ad | İstasyon | Girdi -> çıktı | AS | Açılma |
|---|---|---|---|---|---|---|
| 1 | `recipe.process.plank_01` | Tahta | Atölye L1 | 2 Od -> 1 Th | 4 | `building` |
| 2 | `recipe.process.brick_01` | Tuğla | Atölye L2 | 2 Ki + 1 Ta -> 1 Tu | 6 | `building` |
| 3 | `recipe.process.cloth_01` | Kumaş | Atölye L2 (1.1: Terzi L1) | 3 Li -> 1 Ku | 6 | `building` |
| 4 | `recipe.process.glass_01` | Cam | Laboratuvar L1 | 3 Ta + 1 Kr -> 2 Ca | 14 | `building` |

**Atölye: mobilya ve dekor (14)**

| # | Kimlik | Ad | Seviye | Girdi | Boyut | AS | Açılma |
|---|---|---|---|---|---|---|---|
| 5 | `recipe.workshop.bench_01` | Ahşap Bank | L1 | 3 Th | O | 4 | `quest` (öğretici) |
| 6 | `recipe.workshop.table_01` | Bahçe Masası | L1 | 4 Th + 1 Ta | O | 4 | `building` |
| 7 | `recipe.workshop.stool_01` | Tabure | L1 | 2 Th | K | 4 | `building` |
| 8 | `recipe.workshop.fence_01` | Çit Parçası | L1 | 1 Th + 1 Od | K | 5 | `as` |
| 9 | `recipe.workshop.pathtile_01` | Taş Yol Karosu | L1 | 2 Ta | K | 5 | `as` |
| 10 | `recipe.workshop.pot_01` | Saksı | L1 | 2 Ki + 1 Li | K | 5 | `as` |
| 11 | `recipe.workshop.picnicrug_01` | Piknik Örtüsü | L2 | 2 Ku | O | 6 | `building` |
| 12 | `recipe.workshop.hammock_01` | Hamak | L2 | 2 Ku + 2 Od | O | 7 | `as` |
| 13 | `recipe.workshop.birdhouse_01` | Kuş Evi | L2 | 2 Th + 1 Li | K | 7 | `request` (ilk ziyaretçi isteği) |
| 14 | `recipe.workshop.mailbox_01` | Posta Kutusu | L2 | 2 Th + 1 Me | K | 8 | `as` |
| 15 | `recipe.workshop.lantern_01` | Bahçe Feneri | L2 | 2 Me + 1 Th | K | 9 | `research` (`research.doga.fener_01`) |
| 16 | `recipe.workshop.well_01` | Tuğla Kuyu | L2 | 6 Tu + 2 Th + 1 Me | B | 9 | `as` |
| 17 | `recipe.workshop.swing_01` | Salıncak | L3 | 4 Th + 2 Me + 1 Ku | O | 12 | `building` |
| 18 | `recipe.workshop.gazebo_01` | Çardak | L3 | 8 Th + 2 Ku | B | 13 | `discovery` (enkaz işareti) |

**Atölye: özel yapı parçaları (6)** — Yaratım Editörü'nde kullanılır; Serbest Atölye'de bedelsiz, adaya taşınırken kopya başına malzeme ister.

| # | Kimlik | Ad | Seviye | Girdi | AS | Açılma | Not |
|---|---|---|---|---|---|---|---|
| 19 | `recipe.part.stairs_01` | Merdiven Modülü | L2 | 3 Th | 7 | `as` | Basamak sayısı tutamacı |
| 20 | `recipe.part.flagcloth_01` | Bayrak Bezi | L2 | 2 Ku + 1 Od | 7 | `as` | Resim Tahtası baskısı alır |
| 21 | `recipe.part.door_01` | Ahşap Kapı | L2 | 3 Th + 1 Me | 8 | `as` | Canlandır: aç/kapa |
| 22 | `recipe.part.wheel_01` | Tekerlek | L2 | 2 Th + 1 Me | 9 | `research` (`research.yapi.mekanik_01`) | Canlandır: dön |
| 23 | `recipe.part.brickarch_01` | Süslü Tuğla Kemer | L3 | 4 Tu | 12 | `research` (`research.yapi.suslu_01`) | Kemer açıklığı tutamacı |
| 24 | `recipe.part.roundwindow_01` | Yuvarlak Pencere | L3 | 1 Th + 1 Ca | 14 | `building` | Gece ışık verir |

**Atölye: kıyafet (6)** — 1.0'da Atölye'de üretilir; Terzi (1.1) kurulunca aynı tarifler orada da üretilir (seviye sütunu Atölye seviyesidir).

| # | Kimlik | Ad | Seviye | Girdi | AS | Açılma | Yuva |
|---|---|---|---|---|---|---|---|
| 25 | `recipe.tailor.strawhat_01` | Hasır Şapka | L1 | 2 Li + 1 Ku | 9 | `building` | şapka |
| 26 | `recipe.tailor.overalls_01` | Bahçıvan Tulumu | L1 | 4 Ku | 9 | `building` | üst + alt |
| 27 | `recipe.tailor.scarf_01` | Atkı | L1 | 2 Ku | 10 | `as` | kolye |
| 28 | `recipe.tailor.totebag_01` | Bez Çanta | L2 | 3 Ku + 1 Me | 11 | `building` | çanta |
| 29 | `recipe.tailor.raincoat_01` | Yağmurluk | L2 | 5 Ku | 12 | `discovery` (ilk yağmur) | ceket |
| 30 | `recipe.tailor.explorervest_01` | Kaşif Yeleği | L3 | 4 Ku + 2 Me | 15 | `quest` (hikaye) | ceket |

**Laboratuvar (4)**

| # | Kimlik | Ad | Seviye | Girdi | Boyut | AS | Açılma |
|---|---|---|---|---|---|---|---|
| 31 | `recipe.lab.globelamp_01` | Cam Fanus Lamba | L1 | 2 Ca + 1 Me | K | 14 | `building` |
| 32 | `recipe.lab.stainedpanel_01` | Renkli Cam Pano (parça) | L2 | 3 Ca + 1 Kr | - | 15 | `building` |
| 33 | `recipe.lab.crystallantern_01` | Kristal Fener | L2 | 2 Kr + 1 Ca + 1 Me | K | 16 | `ilham` (40) |
| 34 | `recipe.lab.telescope_01` | Bahçe Teleskobu | L3 | 3 Me + 2 Ca + 2 Th | O | 19 | `research` (`research.doga.teleskop_01`) |

**Kafe (4)**

| # | Kimlik | Ad | Seviye | Girdi | AS | Açılma |
|---|---|---|---|---|---|---|
| 35 | `recipe.cafe.herbtea_01` | Bitki Çayı | L1 | 2 Li | 6 | `building` |
| 36 | `recipe.cafe.salad_01` | Bahçe Salatası | L1 | 4 Li | 7 | `as` |
| 37 | `recipe.cafe.cookie_01` | Fırın Kurabiyesi | L2 | 3 Li + 1 Od | 8 | `building` |
| 38 | `recipe.cafe.picnicbasket_01` | Piknik Sepeti | L3 | 4 Li + 1 Ku + 1 Th | 12 | `building` |

**Özel tarifler (2)** — İlham ile öğrenilir.

| # | Kimlik | Ad | İstasyon | Girdi | Boyut | AS | Açılma |
|---|---|---|---|---|---|---|---|
| 39 | `recipe.special.photoframe_01` | Anı Çerçevesi | Atölye L2 | 2 Th + 1 Ku | K | 10 | `ilham` (20); seçilen fotoğrafı gösterir |
| 40 | `recipe.special.musicbox_01` | Müzik Kutusu | Atölye L3 | 3 Th + 2 Me | K | 16 | `ilham` (30) + Müzik Stüdyosu kurulu; Canlandır: ses |

Dağılım denetimi: AS 4-7 arası 16 tarif, AS 8-12 arası 15 tarif, AS 13-19 arası 9 tarif. Oyuncu her 1-2 AS'de en az bir yeni tarif görür. 1.0'da AS 20-25 arası yeni tarif yoktur; o aralık yükseltme, uzmanlaşma ve katalog dekorlarıyla beslenir (bilinçli; 1.1'de L5 usta tarifleri gelir).

Malzeme kullanım sayımı (tarif adedi; doğrulayıcı alt sınırı 2): Od 5, Ta 4, Li 8, Ki 2, Me 12, Kr 3, Th 18, Tu 2, Ku 13, Ca 5. Kil ve tuğlanın doğrudan kullanımı azdır; asıl yutağı bina kurma/yükseltme ve katalog dekorlarıdır (docs/10-11, 16).

### 3.7 Yemek (`food`) kuralları

- Yemek yalnızca ziyaretçi isteklerinde ve etkinlik görevlerinde teslim edilir (docs/20, 28). Karakterin açlığı yoktur; yemek yememek hiçbir şeyi kötüleştirmez.
- Tepsi tavanı tarif başına 5. Tavan doluyken üretim başlamaz.
- Karakter yemeği kendisi yerse (etkinlik): 1 adet tüketilir, "gurme" Eğilim XP'si ve İlham (tazelik şarjı varsa) verir.
- Her yemeğin ilk üretimi Ada Defteri "tarifler" sayfasına işlenir (docs/26).

## 4. Veri

Şema docs/47 (`Recipe`). Örnek:

```json
{
  "id": "recipe.workshop.bench_01",
  "ver": 1,
  "kind": "item",
  "station": { "building": "bld.home.workshop", "minLevel": 1 },
  "inputs": [{ "res": "res.refined.plank", "qty": 3 }],
  "ilhamCost": 0,
  "output": { "asset": "deco.garden.bench_01", "qty": 1 },
  "unlock": { "all": [{ "type": "quest", "quest": "quest.tutorial.craft_bench_01" }] },
  "tags": ["furniture", "seat", "wood"],
  "nameKey": "item.recipe.workshop.bench_01.name",
  "celebration": "anim.craft.unbox_small"
}
```

```json
{
  "id": "recipe.process.glass_01",
  "ver": 1,
  "kind": "process",
  "station": { "building": "bld.knowledge.lab", "minLevel": 1 },
  "inputs": [{ "res": "res.raw.stone", "qty": 3 }, { "res": "res.raw.crystal", "qty": 1 }],
  "output": { "res": "res.refined.glass", "qty": 2 },
  "unlock": { "all": [{ "type": "building", "building": "bld.knowledge.lab", "level": 1 }] },
  "batch": [1, 5, "max"]
}
```

Oyuncu durumu: `Inventory.recipes: { [recipeId]: { learned: bool, craftedCount: int } }`, `Inventory.foodTray: { [assetId]: int }`. `craftedCount` koleksiyon ve görev koşullarını besler (docs/27 `craft` koşulu).

Komut: `CraftCommand{recipeId, qty}` -> olay `craft.done{recipeId, qty, firstTime}`. Analitik olayı: `craft_recipe_make` (yerel halka tampon, plan §7.9).

## 5. Hata durumları

| Durum | Neden | Önleme | Tespit | Kurtarma |
|---|---|---|---|---|
| Yetersiz malzeme | Oyuncu stoğu | "Yap" uyur; eksik resimli | Komut ön denetimi | Eksiğe dokun -> kaynağa git |
| Çıktı depoya sığmıyor | Tavan | Miktar seçici tavana göre sınırlanır | Ön denetim | Dolu kavanoz piktogramı; Depo ipucu |
| Animasyon sırasında uygulama kapandı | Yaşam döngüsü | Komut animasyondan **önce** yazılır | Komut günlüğü | Açılışta çıktı zaten eldedir; animasyon oynatılmaz |
| Tarifin çıktı varlığı eksik/bozuk | İçerik hatası | İçerik doğrulayıcı: referans bütünlüğü | Derleme | Tarif listede gizlenir, tanılama günlüğüne yazılır; oyun düşmez |
| İstasyon seviyesi tarifin altına düştü | Olmaz (seviye düşmez) | - | - | - |
| Aynı `wear` iki kez üretildi | Çift dokunma | Komut idempotent: sahipse reddeder | Ön denetim | Malzeme düşmez |
| Öğrenilmiş tarifin kimliği kaldırıldı | İçerik güncellemesi | Kimlik silinmez; `deprecated` + `remapTo` | Yükleme | Remap; yoksa "miras tarif" olarak yalnızca mevcut kopyalar korunur |
| Geri al, çıktı harcanmışken | Çıktı başka tarife girdi | Undo ön denetimi | - | Undo adımı atlanır; kısa resimli açıklama (kullanılmış parça piktogramı) |
| İlham bedeli tavanı aşıyor | İçerik hatası | Doğrulayıcı (docs/24 §3.6) | Derleme | Yayına çıkamaz |

## 6. Test ve kabul ölçütleri

1. Her tarif için: ön denetim, üretim, stok farkı, geri al turu (özellik tabanlı; `undo(craft) = kimlik`).
2. İçerik doğrulayıcı: 40 tarifin tamamında girdi/çıktı kimlikleri geçerli, %60 kuralı, en erken AS ile istasyon seviye kapısı tutarlı (tarif AS'si >= istasyonun o seviyeye ulaşabildiği AS), her malzeme en az 2 tarifte.
3. QA botu "her tarifi üret": başsız oyunda kaynak üretici ile 40 tarifin tamamı üretilir, çıktılar yerleştirilir/giyilir.
4. Zamanlayıcı yokluğu: komut ile çıktının stokta görünmesi arasında oyun mantığında 0 tick (animasyon render katmanında).
5. Metinsiz derleme: 4-6 yaş testinde "bankı yap" adımı yardımsız tamamlanıyor (dikey dilim ölçütü).
6. Simülatör: tariflerin açılım ritmi A3'ü, malzeme talebi A6'yı tetiklemiyor.
7. Toplu üretim: "en çok" seçeneği stok ve tavanı aynı anda gözetiyor; tek undo adımı.

## 7. Bağımlılıklar

docs/23 (malzemeler), docs/24 (tavan, EP, İlham), docs/10-11 (istasyon seviyeleri, uzmanlaşma), docs/14 (özel parçaların editörde kullanımı, Serbest Atölye), docs/16 (katalog dekorları ve `copyCost`), docs/13 (kıyafet yuvaları), docs/20 (istekler, yemek teslimi), docs/26 (tarif koleksiyonu), docs/27 (zanaat görevleri), docs/47 (`Recipe` şeması).

## 8. Yeni sabitler (öneri)

Hepsi ekonomi simülatörüyle doğrulanacaktır.

| Sabit | Değer |
|---|---|
| Tarif türleri | `process`, `item`, `wear`, `food` |
| 40 tarifin girdileri, istasyon seviyeleri, AS'leri | §3.6 |
| Toplu üretim adımları | 1 / 5 / en çok |
| Yemek tepsisi tavanı | tarif başına 5 |
| Kutlama animasyonu | 2-4 sn, atlanabilir; azaltılmış harekette 0,5 sn |
| Özel tarif İlham bedelleri | 20 / 30 / 40 |
| Tarif dağılımı hedefi | her 1-2 AS'de en az 1 yeni tarif (AS 4-19) |

Plan boşlukları: (1) Plan "her kopya malzeme harcar" der ama istasyonda üretimle katalogdan yerleştirmenin ilişkisini tanımlamaz; burada "ilk üretim öğretir, kopya katalogdan" kuralı getirildi. (2) 40 tarifin 180 dekorla ilişkisi belirsizdi; 40 = istasyon tarifleri olarak yorumlandı, kalan dekorlar `copyCost`'lu katalog kayıtlarıdır. (3) Kafe yemekleri için ayrı yiyecek malzemesi yoktur (10 malzeme sınırı); yemekler lif tabanlıdır.
