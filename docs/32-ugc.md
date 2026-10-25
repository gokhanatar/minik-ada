# 32 — Kullanıcı Üretimi İçerik (UGC)

> Kapsam: **1.0** = UGC yüzeylerinin envanteri, giriş kipleri (amblem, kelime seçici, klavye), yerel süzgeç, `nameStatus`, Resim Tahtası verisi; hiçbir içerik sunucuya gitmez. **1.1** = açıklama alanı (80 kr, yerel). **Çevrim içi (1.5)** = paylaşılan metin ve çizimler için sunucu hattı (hattın kendisi docs/33). **1.6** = herkese açık yüzeylerde görsel UGC denetimi.

---

## 1. Amaç ve ilkeler

"Oyun sevimli" olması UGC'yi güvenli yapmaz. Bu dosya oyuncunun ürettiği ve başkasının görebileceği her şeyi sayar, her birinin cihazdan çıkıp çıkamayacağını ve hangi denetimden geçeceğini sabitler.

1. **Yüzey envanteri kapalı listedir.** Oyuncunun serbest biçimli veri girebildiği her yer bu dosyadaki tabloda yer alır. Tabloda olmayan yeni bir yüzey eklemek ADR gerektirir.
2. **Önce amblem.** Her adlandırılabilir şeyin varsayılan kimliği amblemdir; yazı isteğe bağlı ikinci katmandır (K18).
3. **Yazmadan adlandırma mümkündür.** Kelime seçici, klavye kapalıyken de okunabilir ad üretir.
4. **Yerel etiket ile paylaşılabilir ad ayrıdır.** Cihazdan hiç çıkmayan etiketler hafif kurallıdır; çıkabilenler `nameStatus` taşır.
5. **Süzgeç reddeder, öğretmez.** Reddedilen metinde hangi sözcüğün sorun olduğu gösterilmez (deneme-yanılma ile süzgeç haritası çıkarmayı zorlaştırmak için); reddedilen metin hiçbir yere kaydedilmez.
6. **Görsel UGC metin kadar ciddidir.** Parçalarla, zemin boyasıyla ve Resim Tahtası'yla yazı ve şekil üretilebilir; çevrim içi tasarım bunu varsayar.
7. **Yaratıcılık önce (K20).** Denetim, cihazda kalan içeriği kısıtlamaz. Kısıt yalnızca içerik başkasına görüneceği an devreye girer.

---

## 2. Kararlar

| Karar | Bu dosyadaki sonucu |
|---|---|
| K0 | 1.0'da sunucu süzgeci yok; `nameStatus` en fazla `local_ok`. |
| K10 | Serbest sohbet yok; iletişim hazır çıkartmalar (docs/29). |
| K14 | 1.0'da herkes çocuk gibi korunur: klavye girişi varsayılan kapalı, ebeveyn alanından açılır. |
| K17 | Ad uzunluğu grafem sayısıyla ölçülür; süzgeç listeleri dil paketinin parçasıdır; arama normalizasyonu dile göredir. |
| K18 | Ad = amblem (3 piktogram) + isteğe bağlı yazı. |
| K19 | Adlarda emoji ve sembol karakterleri kabul edilmez; amblem piktogramları oyunun kendi ikonlarıdır. |
| K20 | Resim Tahtası, renk, desen, şekil tutamaçları kısıtsızdır; yalnızca yayınlanma anında denetim vardır. |
| Plan §3.12 | Paylaşılabilir serbest metin yalnızca 3 yerde: ada adı, yaratım adı (24), açıklama (80, v1.1). Boru hattı: istemci ön süzgeç -> sunucu süzgeç -> onaya kadar yalnızca sahibine görünür -> şikâyet -> insan incelemesi. |
| Plan §4.11 | Resim Tahtası: 64x64, palet renkleri, kalın yuvarlak fırça, simetri ve damga; veri birkaç yüz bayt. |
| Plan §7.10 | Moderasyon satırı: 1.0'da yerel süzgeç + `nameStatus: local_ok`; 1.5'te sunucu süzgeci + inceleme kuyruğu. |

---

## 3. Kurallar ve akışlar

### 3.1 Yüzey envanteri

**A. Paylaşılabilir metin yüzeyleri** (cihazdan çıkabilir; `nameStatus` taşır)

| Yüzey | Uzunluk | 1.0 | 1.1 | 1.5+ | Çıktığı yerler |
|---|---|---|---|---|---|
| Ada adı | 24 grafem | var | var | sunucu hattı | paylaşım kartı, `.minik` başlığı, ziyaret kartı |
| Yaratım adı (= plan adı) | 24 grafem | var | var | sunucu hattı | plaka, kart, plan zarfı, yayınlanan plan |
| Açıklama | 80 grafem | yok | var (yalnızca yerel) | sunucu hattı; çocuk profilinde yok | yayınlanan plan kartı |

**B. Yalnızca yerel etiketler** (hiçbir dışa aktarım yüküne girmez; `IslandSnapshot`, plan zarfı ve kartlarda **bulunmaz**)

| Yüzey | Uzunluk | Not |
|---|---|---|
| Bölge adı (etiketlenen alan) | 16 grafem | plan §3.1; ziyaretçi bölge adını görmez, bölgenin ambiyansını duyar |
| Kıyafet seti adı | 16 grafem | — |
| Kayıtlı palet adı | 16 grafem | — |
| Adlandırılmış yedek adı | 24 grafem | plan §12 "Anlık yedek al" |
| Evcil hayvan adı | 16 grafem | anlık görüntüde hayvan adsız görünür |
| Ezgi adı (1.1, Ezgi Kutusu) | 16 grafem | — |

Yerel etiketler de yerel süzgeçten geçer (ekran görüntüsüyle dışarı çıkabilirler) ama `nameStatus` taşımazlar ve 1.5'te sunucuya gönderilmezler. Tam kayıt yedeğinin `private` bölümünde dururlar (docs/41 §4.2).

**C. Serbest metin olmayan seçimler**

| Yüzey | Nasıl |
|---|---|
| Fotoğraf başlığı / alt yazısı | hazır cümle, ad, kelime seçici veya amblem **seçilir** (docs/31 §3.8) |
| Takma ad (1.5 çocuk profili) | kelime seçici kimlikleri (docs/29 §3.7) |
| İletişim | 8 hazır çıkartma (docs/29 §3.10) |
| Görev/istek yanıtları | yok (resimli, seçimsiz) |

**D. Görsel ve diğer UGC**

| Yüzey | Veri | Cihazdan nasıl çıkar |
|---|---|---|
| Yaratım (parça dizilimi) | bağlantı grafı | fotoğraf, plan zarfı, `.minik`, (1.5) anlık görüntü |
| Ada yerleşimi | nesne listesi | fotoğraf, `.minik`, (1.5) anlık görüntü |
| Zemin boyası ve yükseklik | hücre verisi | fotoğraf, `.minik`, (1.5) anlık görüntü |
| Resim Tahtası çizimi | 64x64 palet indeksi | fotoğraf, plan zarfı, `.minik`; (1.5) anlık görüntüde **varsayılan olarak yok** (bkz. §3.8) |
| Amblem | 3 piktogram + zemin | her yerde |
| Karakter görünümü + baskı | parça kimlikleri + çizim başvurusu | fotoğraf, (1.5) anlık görüntü |
| Desen parametreleri | sayılar | risksiz (parametrik) |
| Canlandır davranışları | hazır davranış kimlikleri + hazır ses kimlikleri | risksiz (kapalı küme; ses kaydı yok) |
| Ezgi (1.1) | pentatonik ızgara notaları | risksiz |
| Kural blokları (1.2) | resimli 2 bloklu mantık | risksiz (kapalı küme, metin yok) |
| Sahne modu sayfası (1.2) | poz + kare dizisi | fotoğraf gibi; konuşma balonları yalnızca piktogram içerir |
| Fotoğraf | piksel | paylaşım sayfası; (B5) Haftalık vitrin gönderimi: yalnız OYUN İÇİ ham çekim, ≤ 640 px JPEG, üst veri yok, her zaman insan incelemesi (docs/28 §3.7.1) |

Mikrofon, kamera görüntüsü, cihazdan görsel içe aktarma, serbest ses kaydı **hiçbir sürümde UGC girdisi değildir.** Kamera yalnızca QR taramak içindir (1.5+; 1.0'da kamera izni yoktur, docs/30).

### 3.2 Giriş kipleri

| Kip | Kim kullanır | 1.0 varsayılanı | Çıktı |
|---|---|---|---|
| Amblem | herkes | açık, zorunlu | `emblem` |
| Kelime seçici | okuyabilen çocuk, klavye istemeyen herkes | açık | `picker` (kelime kimlikleri) |
| Klavye | yazabilen oyuncu | **kapalı**; Ebeveyn alanı -> "Klavyeyle yazma" anahtarıyla açılır (docs/33 §3.2) | `text` |

Adlandırma ekranı akışı:

```
Yaratım "Bitir" -> Amblem seç (3 piktogram; "rastgele" zarı; atlanamaz ama varsayılan otomatik dolu gelir)
   -> [isteğe bağlı] "Yazı ekle"
        -> klavye kapalı: kelime seçici
        -> klavye açık: [kelime seçici | klavye] seçimi
   -> plaka çakılır ("Vay!" anı 6)
```

Amblem her zaman vardır; yazı yoksa `nameStatus = emblem_only`.

### 3.3 Amblem

| Kural | Değer |
|---|---|
| Yapı | sıralı 3 piktogram + zemin rengi (12 palet tonundan biri) |
| Piktogram kümesi | 120 piktogram, 8 kategori x 15: doğa, su, gök, yapı, eşya, hayvan, yiyecek, oyun |
| Kimlik | `emblem.glyph.<isim>_nn` |
| Tekrar | aynı piktogram bir amblemde birden çok kez kullanılabilir |
| Çeşit | 120^3 x 12 = yaklaşık 20,7 milyon |
| Üretim | `tools/icon-forge`; plan §6.1 kalite kapıları (silüet, ayırt edilebilirlik, çocuk tanıma) |
| Kullanım | plaka, Ada Defteri, paylaşım kartı, plan zarfı, ziyaret kartı, çıkartma gönderen işareti |

**Piktogram kümesi güvenlik kuralları** (içerik doğrulayıcı + insan incelemesi):

1. Kümeye girmez: harf, rakam, el/parmak işareti, insan bedeni parçası, silah, dinî/siyasi/ulusal simge, para simgesi, marka benzeri işaret.
2. Tek başına zararsız ama yan yana gelince uygunsuz okunabilen çiftler için **çift engel listesi** tutulur (`content/emblem/pair_blocklist.json`); seçici bu dizilimleri sunmaz, içe aktarmada bu dizilim gelirse üçüncü piktogram varsayılanla değiştirilir.
3. Yeni piktogram eklemek kültürel inceleme gerektirir (docs/33 §3.8).
4. Piktogram kimlikleri silinmez ve yeniden kullanılmaz (plan §4.9 kimlik kuralı).

### 3.4 Kelime seçici

| Kural | Değer |
|---|---|
| Yapı | 1 sıfat + 1 isim; iki kaydırmalı şerit, her kelimenin yanında resmi |
| Havuz | 96 sıfat x 160 isim = 15.360 ad |
| Kimlik | `nick.adj.<isim>_nn`, `nick.noun.<isim>_nn` |
| Saklama | metin değil **kimlik çifti**; her cihaz kendi dilinde gösterir |
| Gösterim kalıbı | dil paketinde ICU anahtarı: Türkçe `{adj} {noun}`; sıfatın isimle cinsiyet/sayı uyumu gereken dillerde `select` ile isim sınıfına göre sıfat biçimi |
| Rastgele | "zar" düğmesi rastgele çift üretir |
| Havuz kuralı | hiçbir sıfat-isim çifti uygunsuz anlam üretmemeli: CI'da tüm 15.360 çift yerel süzgeçten ve elle hazırlanmış çift engel listesinden geçirilir |
| Kullanıldığı yerler | ada adı, yaratım adı, fotoğraf başlığı, (1.5) takma ad |

Kelime seçiciyle üretilen ad `nameStatus = picker_ok` alır ve sunucu onayı gerektirmez (kapalı, önceden denetlenmiş küme).

### 3.5 Yerel süzgeç

Saf fonksiyon (`core/validators/textFilter`): `check(text, locale, surface) -> { verdict: "ok" | "blocked", category? }`. Ağ kullanmaz; 1.5'te aynı fonksiyon istemci ön süzgeci ve sunucu süzgecinin ilk katmanı olur.

**Aşama 1 — biçim denetimi**

| Denetim | Kural |
|---|---|
| Uzunluk | grafem sayısı yüzey sınırını aşamaz; en az 1 harf |
| İzinli karakterler | etkin dilin yazı sistemindeki harfler, rakamlar, boşluk, kesme işareti, kısa çizgi |
| Yasak karakterler | emoji ve sembol aralıkları, denetim karakterleri, sıfır genişlikli karakterler, yön geçersiz kılma karakterleri, karışık yazı sistemi (aynı sözcükte Latin + Kiril gibi) |
| Boşluk | baştaki/sondaki boşluk kırpılır; ardışık boşluk teke iner |
| Rakam | toplam rakam sayısı <= 4 (telefon numarası parçalarını engellemek için) |

**Aşama 2 — normalizasyon** (süzgeç için; gösterilen metin değişmez)

1. Unicode NFKC.
2. Dile duyarlı küçük harf (Türkçe: İ -> i, I -> ı).
3. İskelet katlama: ı -> i, ğ -> g, ş -> s, ç -> c, ö -> o, ü -> u; aksanlar atılır.
4. Benzer karakter eşleme: 0 -> o, 1 -> i, 3 -> e, 4 -> a, 5 -> s, 7 -> t, @ -> a, $ -> s.
5. Yinelenen harf daraltma: iki biçim üretilir (tekrarlar teke, tekrarlar ikiye).
6. Ayraçsız biçim: boşluk ve noktalama atılmış birleşik dize.

Sonuç: her ad için sözcük listesi + birleşik dize, her biri iki daraltma biçiminde.

**Aşama 3 — eşleme**

| Liste türü | Eşleme | Kullanım |
|---|---|---|
| `exact` | sözcük tam eşit | kısa ve çok anlamlı terimler |
| `stem` | sözcük kökle başlıyor (Türkçe ek alma) | çoğu küfür ve hakaret |
| `anywhere` | birleşik dizede herhangi bir yerde | ağır terimler, ayraçla bölme girişimleri |
| `allow` | sözcük tam eşit -> önceki eşleşmeleri iptal eder | yanlış pozitif koruması |

Yanlış pozitif örneği ve zorunlu test: oyunun kendi para birimi **Sikke** ve türevleri `allow` listesindedir; içerikteki tüm `nameKey` metinleri, kelime seçici havuzu ve hazır başlık cümleleri CI'da süzgeçten geçirilir — oyunun kendi sözcüklerinden biri `blocked` dönerse derleme kırılır.

**Aşama 4 — kişisel veri ve iletişim kalıpları** (dilden bağımsız, `filter.common`)

| Kalıp | Örnek tetikleyici |
|---|---|
| Bağlantı | `http`, `www`, nokta + 2–6 harfli uzantı, `com`, `net`, `org`, `tr` ile biten sözcük kalıbı |
| E-posta | `@` (zaten izinsiz karakter) ve "at/et" + alan adı kalıbı |
| Telefon | rakam sınırı (aşama 1) + yazıyla sayı dizisi ("bes uc iki ...", 5 ve üzeri ardışık sayı sözcüğü) |
| İletişim çağrısı | sosyal ağ ve mesajlaşma uygulaması adları, "numara", "ekle", "yaz bana", "dm" kalıpları |
| Taklit | "admin", "moderator", "yetkili", "resmi", "destek", oyun adı + "ekibi" |

**Kategoriler:** `profanity`, `sexual`, `hate`, `threat`, `drugs`, `pii`, `contact`, `impersonation`. 1.0'da kategori yalnızca tanılama günlüğüne ve analitik olayına (`ugc_name_block`, yalnızca kategori; metin asla) yazılır.

**Liste biçimi ve dağıtımı**

| Kural | Değer |
|---|---|
| Kaynak | `tools/filter-src/<kod>.txt` (depo içi, düz metin; uygulamaya girmez) |
| Derlenmiş | `locales/<kod>/filter.bin` + `locales/common/filter.bin`; girişler tuzlu 64 bit özet olarak saklanır (uygulama paketini açan çocuk küfür listesi okuyamaz) |
| Eşleme | sözcüğün her öneki (3..n) özetlenip `stem` kümesinde, birleşik dizenin her n-gramı (listedeki uzunluk kovalarına göre) `anywhere` kümesinde aranır |
| Boyut (tr) | yaklaşık 3.000 kök/kalıp + ortak 1.500 |
| Güncelleme | 1.0–1.x: mağaza güncellemesi; 1.5+: `RemoteContentService` ile (docs/41) |
| Süre bütçesi | ad başına <= 2 ms (min cihaz) |
| Yeni dil | dil paketine `filter.bin` eklenmeden dil yayınlanamaz (i18n doğrulayıcı) |

**Ret deneyimi:** giriş alanı hafifçe sallanır, yumuşak "olmadı" tınısı, "başka bir ad dene" piktogramı + zar düğmesi (kelime seçiciden öneri). Hangi sözcüğün reddedildiği gösterilmez. Arka arkaya 5 ret: klavye kapanır, kelime seçici açılır (ceza değil; yol gösterme).

**Süzgecin sınırı (dürüst not):** yerel liste bağlamı anlamaz; yaratıcı yazımla aşılabilir ve masum sözcükleri nadiren engeller. 1.0'da bu kabul edilebilir çünkü metin yalnızca cihazda durur ve cihazdan çıkış ebeveyn kapısından geçer. 1.5'te yerel süzgeç yalnızca **ilk** katmandır.

### 3.6 `nameStatus`

```
emblem_only -> picker_ok        (yazı eklendi, kelime seçici)
emblem_only -> local_ok         (yazı eklendi, klavye, süzgeç ok)
(klavye, süzgeç blocked)        kaydedilmez; önceki durum kalır

1.5+ (yayınlama/görünürlük açıldığında):
local_ok -> pending             (yayın isteği)
pending  -> approved | rejected
rejected -> local_ok            (ad değişti ve yerel süzgeçten geçti)
approved -> rejected            (şikâyet + inceleme)
picker_ok, emblem_only          sunucu onayı gerekmez
herhangi -> yeniden değerlendirilir (ad değişti)
```

**Plan adı, çevrim içi (B4):** 13 altı ve 13-17 için yayınlanan planda serbest ad YOKTUR (yalnız amblem; sunucu `name_not_allowed` ile reddeder); yetişkinin serbest adı sunucu süzgecinden geçer ve insan incelemesine düşer (`pending` -> `approved | rejected`). Arkadaşa giden `planList` yanıtında serbest ad yalnız yetişkin izleyiciye gelir. Kelime seçici adı (`picker_ok`) plan zarfına girmez (`creationToBody` yalnız `local_ok` adı taşır).

**Gösterim matrisi**

| `nameStatus` | Sahibinin cihazı | Kart / plan zarfı / `.minik` başlığı (1.0 dışa çıkış) | Ziyaretçi, arkadaş (1.5) | Herkese açık (1.6) |
|---|---|---|---|---|
| `emblem_only` | amblem | amblem | amblem | amblem |
| `picker_ok` | yazı + amblem | yazı + amblem | yazı (ziyaretçinin dilinde) + amblem | yazı + amblem |
| `local_ok` | yazı + amblem | yazı + amblem (ebeveyn kapısından sonra) | amblem | amblem |
| `pending` | yazı + amblem | yazı + amblem | amblem | amblem |
| `approved` | yazı + amblem | yazı + amblem | yazı + amblem | yazı + amblem |
| `rejected` | yazı + amblem + nazik "yeni ad seç" önerisi | amblem | amblem | amblem |

Ek kurallar:

- **Alıcı cihaz** klavye girişi kapalı (Çocuk Modu varsayılanı) ise, dışarıdan gelen her serbest metin (`local_ok`, `approved`) amblemle değiştirilir; yalnızca `picker_ok` yazı olarak görünür.
- İçe aktarılan plan/ada adları alıcı cihazda yerel süzgeçten **yeniden** geçer (gönderenin `nameStatus` değerine güvenilmez); geçemezse ad atılır, amblem kalır.
- `rejected` ad sahibinin cihazından zorla silinmez (cihaz onundur); yalnızca dışarıya amblem gider.

### 3.7 Arama ve sıralama

- Yaratım ve plan adları yerel olarak aranabilir: normalizasyon aşama 2'nin 1–3. adımları (Türkçe ı/i katlaması dahil) + `Intl.Collator` sıralaması.
- Kelime seçici adları kimlikten o anki dile çevrilip aranır.
- Amblemle arama: piktogram seçerek süzme (metinsiz arama).
- 1.5+ sunucu tarafında ad araması **yoktur** (metin araması taklit ve taciz yüzeyi açar). B5 Keşfet yalnızca **kapalı kategori** (ev, doğa, ışıklar, süs, yollar; simge = katalog kategorisi) ile göz atar: arama kutusu, etiket, serbest metin yoktur; sıra anlamsızdır (puan/sıralama/oy yok, ADR 0010). Kategori yükleme üst verisinde (`category`) seçilir, sunucu doğrular (bilinmeyen -> `decor`).

### 3.8 Resim Tahtası

**1.0 kuralları**

| Kural | Değer |
|---|---|
| Tuval | 64x64, palet indeksli (12 ton x 4 değer + saydam) |
| Araçlar | kalın yuvarlak fırça (çap 3 / 5 / 8 px), doldurma, silgi, simetri (dikey / dört yönlü), damga (40 hazır şekil), geri al |
| Saklama | satır uzunluğu kodlamalı palet indeksi; tipik 150–600 bayt, tavan 4.096 bayt |
| Kayıt başına çizim | en çok 60 |
| Kullanım | bayrak, tabela, tablo, halı, tişört baskısı, plaka amblemi yerine "kendi işaretim" |
| Cihazdan çıkış (1.0) | yalnızca ebeveyn kapısı arkasından: fotoğraf, plan zarfı, `.minik` |
| Denetim (1.0) | yok; çizim cihazda kalır |

**Çevrim içi dönemdeki risk (1.5+)**

| # | Risk | Neden ciddidir |
|---|---|---|
| R1 | Fırçayla yazı yazma | Metin süzgecini tamamen atlar. 64 px genişlikte kalın fırçayla çizim başına 4–8 okunaklı karakter sığar; yan yana üç tabela bir telefon numarası veya kullanıcı adı taşır. |
| R2 | Uygunsuz çizim | Cinsel içerik, şiddet; 64x64 çözünürlük tanınabilir olmasına yeter. |
| R3 | Nefret simgeleri | Basit geometrik simgeler düşük çözünürlükte kolay çizilir. |
| R4 | Hedefli zorbalık | Arkadaşın adını/karakterini aşağılayan çizim; arkadaş çemberinde bile zarar verir. |
| R5 | Telifli/markalı görsel | Logo ve karakter taklitleri. |
| R6 | Hacim | Çizim ucuz ve hızlıdır; insan incelemesine dayalı tek kişilik operasyon bunu kaldıramaz. |

**Tasarım kararı (1.5 için sabit):**

1. **Varsayılan: çizimler yayınlanan anlık görüntüye girmez.** Sunucu, `snapshot` bölümünü türetirken çizim başvurularını düşürür; ziyaretçi çizimli nesneyi **sade** görür (taşıyıcının düz zemin rengi + çizimin baskın renginde yumuşak bir desen). Sahibi kendi adasında çizimini görmeye devam eder. Bu kural çocuk ve yetişkin profillerinde aynıdır.
2. **"Yalnızca damga" çizimleri** (hiç serbest fırça darbesi içermeyen; veride `strokes: 0`) otomatik denetimden geçerek yayınlanabilir: damga kümesi kapalı ve önceden denetlenmiştir. Damgaların dizilimiyle yazı yazma riski, damga kümesinde harf benzeri şekil bulundurmayarak ve çizim başına damga sayısını 24 ile sınırlayarak küçültülür.
3. **Serbest çizim yayını ayrı bir kararla ve ayrı bayrakla** (`ugc.drawings_publish`) açılır; açılırsa şartlar:
   - her çizim içerik özetiyle (hash) kimliklenir; onaylanmış özetler izin listesinde, reddedilenler engel listesinde tutulur; yakın kopyalar için algısal özet;
   - otomatik ön eleme: harf/rakam benzeri biçim sezici (64x64 için basit şablon eşleme), bilinen simge şablonları;
   - ön elemeden geçen her çizim **insan incelemesine** girer; onaylanana kadar sade görünür;
   - profil başına yayınlanmış çizim <= 8, günde yeni gönderim <= 3;
   - çocuk profillerinde bu seçenek ebeveyn anahtarına bağlıdır, varsayılan kapalıdır.
4. **Herkese açık yüzeylerde (1.6)** serbest çizim hiçbir koşulda otomatik onaylanmaz.
5. Ziyaretçi cihazında "çizimleri gösterme" ebeveyn ayarı vardır (varsayılan: gösterme).

1.0'ın buna hazırlığı: `Drawing` kaydı `strokes` sayacını ve içerik özetini şimdiden taşır; `IslandSnapshot` türetme fonksiyonu `includeDrawings` parametresi alır ve örnek adalar bu parametre `false` iken de doğru görünecek şekilde sınanır.

### 3.9 Parçalarla ve zeminle yapılan görsel UGC

| Risk | Örnek | Çevrim içi karşılığı |
|---|---|---|
| Bloklarla yazı | zemin üstüne bloklardan harf dizmek | metin süzgecini atlar |
| Zemin boyasıyla yazı/şekil | çim üstüne yolla yazı | aynı |
| Uygunsuz heykel | parçalardan anatomik şekil | görsel |
| Simge | bloklardan nefret simgesi | görsel |

Önlemler:

- **1.0:** yok (cihazda kalır). Fotoğraf ve dosya çıkışı ebeveyn kapısındadır.
- **1.5 (arkadaş çemberi):** otomatik güvenilir tespit mümkün değildir; risk, arkadaşlığın yüz yüze kurulmuş ve ebeveyn onaylı olmasına ve şikâyet düğmesine dayandırılır (docs/33 §3.5). Sunucu, her yayınlanan anlık görüntü için **denetim görselleri** üretir (kuşbakışı + 4 yön, 512 px) ve saklar; şikâyet gelirse inceleyen kişi adayı açmadan karar verebilir.
- **1.6 (herkese açık):** denetim görselleri üzerinde otomatik yazı sezme (kuşbakışı görüntüde harf dizilimi) + insan incelemesi zorunlu; onaylanmadan rafa çıkmaz (docs/33 §3.4).
- Pişirme hash'i (`bakedHash`) aynı yaratımın tekrar incelenmesini önler (onay/ret özet üzerinden önbelleklenir).

### 3.10 Açıklama alanı (1.1, 80 grafem)

- 1.1'de yalnızca yerel: yaratımın Ada Defteri sayfasında görünür, dışa aktarım yüklerine **girmez** (plan zarfı şemasında alan yoktur).
- Klavye anahtarı kapalıysa alan hiç sunulmaz (kelime seçici 80 grafemlik açıklama için anlamsızdır).
- 1.5+: yalnızca `adult` doğrulanmış profilin yayınladığı planlarda sunucuya gider ve tam hat uygulanır. Çocuk profilinde açıklama hiçbir zaman yayınlanmaz.

### 3.11 Çevrim içi hat (özet; ayrıntı docs/33)

```
istemci yerel süzgeç (bu dosya §3.5)
  -> yükleme (pending alanı)
  -> sunucu süzgeci: aynı core fonksiyonu + genişletilmiş liste + bağlam kuralları
  -> otomatik karar: approved | rejected | needs_review
  -> needs_review -> insan kuyruğu
  -> onaya kadar yalnızca sahibine görünür
  -> yayında: şikâyet -> eşik -> otomatik gizleme -> inceleme
```

---

## 4. Veri

```json
{
  "Name": {
    "kind": "emblem | picker | text",
    "emblem": { "glyphs": ["emblem.glyph.wave_01", "emblem.glyph.tower_01", "emblem.glyph.star_01"], "bg": 7 },
    "picker": { "adjId": "nick.adj.dreamy_01", "nounId": "nick.noun.lighthouse_01" },
    "text": "Rüya Fenerim",
    "nameStatus": "emblem_only | picker_ok | local_ok | pending | approved | rejected",
    "filterVer": 3
  },
  "LocalLabel": { "text": "Arka bahçe", "filterVer": 3 },
  "Drawing": {
    "id": "dr_0007",
    "w": 64, "h": 64,
    "rle": "<base64>",
    "strokes": 14,
    "stamps": 2,
    "contentHash": "9c1e44a0b7d2f310",
    "usedBy": ["obj_00412", "outfit_02"]
  },
  "FilterVerdict": { "verdict": "blocked", "category": "contact" }
}
```

- `Name.text` yalnızca `kind: "text"` iken doludur; `picker` iken metin saklanmaz.
- `filterVer`: adın denetlendiği liste sürümü. Liste güncellenince `local_ok` adlar açılışta arka planda yeniden denetlenir; artık geçmeyen ad **silinmez**, `nameStatus` `emblem_only` gösterim davranışına düşürülür ve sahibine nazik "yeni ad seç" önerisi çıkar.
- `Drawing.contentHash`: `rle` üzerinde SHA-256'nın ilk 8 baytı.
- Şemalar: docs/47.

---

## 5. Hata durumları

| Durum | Neden | Önleme | Tespit | Kurtarma |
|---|---|---|---|---|
| Masum ad engellendi | kök eşlemesi (yanlış pozitif) | `allow` listesi; oyun sözlüğü CI testi; beta geri bildirimi | beta'da `ugc_name_block` oranı | liste güncellemesi; oyuncuya zar önerisi |
| Uygunsuz ad geçti | yaratıcı yazım | normalizasyon + `anywhere` | 1.0: tespit yok (yerel); 1.5: sunucu + şikâyet | 1.5: `rejected`, dışarıya amblem |
| Süzgeç dosyası eksik/bozuk | paket hatası | derleme doğrulaması, hash | açılışta yükleme hatası | klavye kipi kapanır; yalnızca amblem + kelime seçici; tanılama günlüğü |
| Dil paketi süzgeçsiz | yeni dil eksik hazırlanmış | i18n doğrulayıcı derlemeyi kırar | CI | — |
| Grafem sayımı hatası | birleşik karakterler | `Intl.Segmenter` | birim testi | — |
| İçe aktarılan adda yasak karakter | kurcalanmış zarf | biçim denetimi | içe aktarma adım 13 (docs/30) | ad atılır |
| Amblemde bilinmeyen piktogram | daha yeni içerik | kalıcı kimlik | şema | bilinmeyen piktogram varsayılanla değişir |
| Çizim verisi bozuk | kurcalama, bozulma | tavan + indeks aralığı | çözme hatası | çizim boş tuvale düşer; nesne sade görünür; karantina kaydı |
| Çizim sayısı tavanı | 60 doldu | sayaç göstergesi | komut doğrulayıcı | "bir çizimi sil veya üzerine çiz" resimli seçim |
| Liste güncellemesi sonrası eski ad geçmiyor | `filterVer` arttı | — | açılış taraması | §4 notundaki nazik düşürme |
| Kelime seçici çifti uygunsuz | havuz hatası | CI'da 15.360 çift taraması | CI | — |
| Klavye açık cihazda çocuk kişisel veri yazdı | ebeveyn anahtarı açmış | `pii`/`contact` kalıpları; dışa çıkış kapısı | yerel süzgeç | ret; ebeveyn alanında klavye anahtarının ne anlama geldiği açıkça yazılı |

---

## 6. Test ve kabul ölçütleri

**Birim**

- Normalizasyon: Türkçe İ/ı, aksan, benzer karakter, yinelenen harf, ayraç örnekleri (en az 200 satırlık tablo testi).
- Kategori başına en az 50 "engellenmeli" ve 50 "geçmeli" örnek (`tools/filter-src/tests/`).
- Oyun sözlüğü testi: tüm yerelleştirme değerleri, kelime seçici çiftleri, hazır başlıklar -> 0 `blocked`.
- Kişisel veri kalıpları: telefon (rakam ve yazıyla), e-posta, bağlantı, sosyal ağ adı örnekleri.
- `nameStatus` durum makinesi: tüm geçişler; gösterim matrisinin 6 x 4 hücresi + alıcı Çocuk Modu satırı.
- Çizim RLE gidiş-dönüş; tavan; bozuk veri.
- `deriveSnapshot(includeDrawings: false)` sonucunda çizim verisi baytı yok.

**Özellik tabanlı**

- Rastgele Unicode dizgileri: süzgeç asla istisna fırlatmaz, <= 2 ms.
- Rastgele geçerli ad -> kaydet -> yükle -> ad ve `nameStatus` eşit.

**Sözleşme (`UGC-Cxx`)**

| Kimlik | Ölçüt |
|---|---|
| UGC-C01 | `blocked` metin hiçbir kalıcı depoya yazılmaz (kayıt, günlük, analitik, tanılama) |
| UGC-C02 | Yerel etiketler `IslandSnapshot`, plan zarfı ve kart katmanlarında bulunmaz |
| UGC-C03 | İstemci ve sunucu (sahte) aynı girdiye aynı yerel süzgeç kararını verir (aynı `core` kodu) |
| UGC-C04 | `picker_ok` ad her dil paketinde çözümlenir (eksik kimlik yok) |
| UGC-C05 | Alıcı klavye kapalıyken dış kaynaklı serbest metin hiçbir ekranda çizilmez |
| UGC-C06 | Yayınlanan anlık görüntüde varsayılan ayarla serbest çizim yok |

**Oynatma**

- 4–6 yaş: 5 çocuktan en az 4'ü yaratımına yardımsız amblem veriyor (plan §4.11 ölçüt a).
- 7–10 yaş: kelime seçiciyle ad verme <= 30 sn.

**Kabul ölçütleri (1.0)**

1. Envanter tablosu ile koddaki metin giriş bileşenleri birebir (lint: `TextInput` bileşeni yalnızca tabloda listelenen yüzey kimlikleriyle kullanılabilir).
2. Beta'da yanlış pozitif oranı (engellenen adlar içinde masum olanlar; elle örneklem) <= %5.
3. Süzgeç süre bütçesi min cihazda tutuyor.
4. Uygulama paketinde düz metin küfür listesi yok (paket taraması).
5. Klavye varsayılan kapalı; açmak ebeveyn kapısı gerektiriyor.

---

## 7. Bağımlılıklar

| Doküman | İlişki |
|---|---|
| docs/33 | sunucu hattı, inceleme kuyruğu, şikâyet, Çocuk Modu/ebeveyn ayarları |
| docs/29 | takma ad, çıkartmalar, ziyarette ad gösterimi |
| docs/30 | kart ve plan zarfında ad/amblem, içe aktarma ad denetimi |
| docs/31 | fotoğraf başlığı seçimi |
| docs/14 | Resim Tahtası aracı, adlandırma adımı, plaka |
| docs/41 | `snapshot` / `private` ayrımı, `deriveSnapshot` |
| docs/45 | grafem sayımı, dile duyarlı küçük harf, arama normalizasyonu, dil paketi yapısı |
| docs/35, plan §6.1 | amblem piktogramlarının üretimi ve kalite kapıları |
| docs/43 | `ugc_*` olayları (metinsiz) |
| docs/47 | `Name`, `Drawing` şemaları |

---

## 8. Yeni sabitler (öneri)

| Sabit | Değer | Not |
|---|---|---|
| Yerel etiket uzunluğu | 16 grafem (yedek adı 24) | yerleşim taramasıyla doğrulanır |
| Amblem piktogram kümesi | 120 (8 x 15) | ikon üretim yüküyle (docs/48) uzlaştırılır |
| Amblem zemin rengi | 12 | palet ana tonları |
| Kelime seçici havuzu | 96 sıfat x 160 isim | çocuk oynatma testiyle; çeviri yükü dil başına 256 sözcük |
| Rakam sınırı (adda) | 4 | — |
| Yazıyla sayı dizisi eşiği | 5 ardışık sayı sözcüğü | — |
| Süzgeç listesi boyutu | tr yaklaşık 3.000 + ortak 1.500 | — |
| Süzgeç süre bütçesi | <= 2 ms / ad | min cihazda ölçülür |
| Ardışık ret sonrası kip değişimi | 5 | — |
| Yanlış pozitif hedefi | <= %5 | beta örneklemi |
| Resim Tahtası fırça çapları | 3 / 5 / 8 px | docs/14 ile uzlaştırılır |
| Damga sayısı | 40 | — |
| Çizim veri tavanı | 4.096 bayt | — |
| Kayıt başına çizim | 60 | kayıt boyutu bütçesi (docs/39) |
| "Yalnızca damga" çiziminde damga | <= 24 | 1.5 |
| Yayınlanmış serbest çizim (açılırsa) | profil başına 8, günde 3 gönderim | 1.5+, ayrı karar |
| Denetim görselleri | kuşbakışı + 4 yön, 512 px | 1.5 |
