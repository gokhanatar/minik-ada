# 45 — Yerelleştirme

> Kapsam: 1.0 — yalnızca Türkçe yayınlanır; i18n altyapısının tamamı (dil paketi, ICU, yazı tipi yöneticisi, satır kırma, RTL, sahte diller, doğrulayıcı) çalışır ve CI'da sınanır. 1.1–1.2 — ilk ek diller dil paketi olarak (İngilizce + pazar verisine göre). 1.5+ — dil paketlerinin CDN'den inmesi (aynı biçim). 2.0 — değişiklik yok.

## 1. Amaç ve ilkeler

Hedef (plan §5.5): yeni dil eklemek = `locales/<kod>/` klasörü bırakmak. Kod, düzen, ikon ve derleme betiği değişmez.

1. **Metin koda gömülmez.** UI bileşeninde ve `core` içinde ham metin dizgisi derleme hatasıdır.
2. **Cümle birleştirilmez.** Her cümle tek anahtar, tek ICU mesajıdır; değişkenler adlandırılmış yer tutucudur.
3. **Dil veridir.** Yazı yönü, yazı tipi, satır yüksekliği, satır kırma, sayı/tarih biçimi, arama normalizasyonu `locale.config.json` içindedir; kodda `if (lang === ...)` yoktur.
4. **Yazıya bağımlı olmama.** Oyun metinsiz oynanır (K18); metin ikincil etikettir. Çevrilecek hacim küçüktür ve `empty` paketiyle oyun yine tamamlanır.
5. **Sürekli kanıt.** Dört sahte dil her derlemede sınanır; altyapı 1.0'da tek dille çıksa da çürümez.
6. **Yerele duyarlı işlemler platformdan.** Büyük/küçük harf, sıralama, sayı, tarih, çoğul, bölütleme `Intl` ile; kendi tablolarımız yalnızca `Intl`'in çözmediği yerde (arama katlama, Türkçe ek uyumu).

## 2. Kararlar

| Karar | Sonuç |
|---|---|
| K17 Diller | 1.0 yalnızca Türkçe; altyapı eksiksiz; CJK/Arapça yazı tipi, satır kırma, düzen hazır ve CI'da |
| K18 Metinsiz oynanabilirlik | `empty` paketi birinci sınıf test dili; etiket alanı kapansa da düzen tam |
| K19 İkon kuralı | dil dosyalarında emoji/sembol karakteri yasak; ikonlar yerelleştirilmez (yalnız RTL aynalama bayrağı) |
| K14 Çocuk koruması | sesli yönlendirme dil paketindedir; ebeveyn alanı bilinçli olarak yazılıdır |
| K12 Backend yok | 1.0'da tüm dil paketleri uygulama içinde; indirme yok |
| Plan §5.5 | paket yapısı, ICU MessageFormat, yazı tipi yığınları, düzen kuralları, sahte diller, doğrulayıcı |
| Plan §13 madde 93, 94 | Türkçe İ/ı ve arama normalizasyonu; CJK/Arapça yazı tipi kapsamı ve alt küme yükleme |

## 3. Kurallar ve akışlar

### 3.1 Dil paketi klasör yapısı

```
locales/
  tr/
    locale.config.json      dilin tüm davranış ayarları (§3.2)
    ui.json                 arayüz metinleri (düğme etiketi, başlık, ebeveyn alanı, hata iletisi)
    content.json            içerik adları ve açıklamaları (item.*, building.*, quest.*, npc.* ...)
    notes.json              çevirmen notları: anahtar başına context, maxLen, screenshot, doNotTranslate
    voice/
      manifest.json         sesli yönlendirme: anahtar -> dosya, süre, metin karşılığı
      *.m4a                 kayıtlar (biçim: docs/34)
    fonts/
      fonts.json            bu dilin yazı tipi dosyaları, ağırlıklar, unicode aralıkları, hash
      *.woff2
    wordlists/
      name_picker.json      Çocuk Modu kelime seçici listeleri (sıfat + isim)
      blocklist.bin         yerel ad filtresi (docs/33)
    store/
      listing.json          mağaza metinleri (ad, kısa/uzun açıklama, anahtar sözcükler)
      screenshots.json      ekran görüntüsü senaryoları için başlık anahtarları
  pseudo-long/  pseudo-rtl/  pseudo-cjk/  empty/     yalnızca test; yayına girmez
```

Kurallar:
- Klasör adı BCP 47 etiketidir (`tr`, `en`, `pt-BR`, `zh-Hans`, `zh-Hant`, `ar`, `ja`, `ko`). Sahte diller `pseudo-*` ve `empty` adını kullanır; derleme bayrağı `includeTestLocales` kapalıyken pakete girmez.
- `ui.json` ve `content.json` düz anahtar-değer sözlükleridir (iç içe nesne yok). Değer her zaman ICU mesaj dizgisidir.
- Paketler tembel yüklenir: açılışta yalnızca seçili dilin `locale.config.json` + `ui.json` çekirdek dilimi; `content.json` kategori dilimleriyle (katalog açılınca). Dil oyun içinde anında değişir; yeniden başlatma yok.
- Referans dil `tr`'dir: anahtar kümesinin doğruluk kaynağı. Başka dilde eksik anahtar varsa çalışma zamanı geri düşüş zinciri: istenen dil -> `fallbackLocale` (config) -> `tr` -> anahtarın kendisi yerine **boş dizgi** (arayüz ikonla çalışmaya devam eder) + tanılama kaydı.
- Dil seçimi: ilk açılışta cihaz dili paket listesiyle eşleştirilir (`Intl.LocaleMatcher` yoksa basit önek eşleşmesi); eşleşme yoksa `tr`. 1.0'da tek paket olduğu için dil seçici Ayarlar'da görünmez (yalnız 2+ paket varsa görünür).

### 3.2 `locale.config.json` alanları

| Alan | Tür | Açıklama | `tr` değeri |
|---|---|---|---|
| `code` | string | BCP 47 etiketi | `"tr"` |
| `nameNative` | string | dilin kendi adı (dil seçicide; çevrilmez) | `"Türkçe"` |
| `direction` | `"ltr"` \| `"rtl"` | yazı yönü | `"ltr"` |
| `script` | enum | `latin, cyrillic, greek, hans, hant, jpan, kore, arab, hebr, thai, deva` | `"latin"` |
| `fallbackLocale` | string \| null | eksik anahtar için ara dil | `null` |
| `fontStack` | nesne | rol -> yazı tipi ailesi listesi (`body`, `heading`, `numeric`, `world`) | §3.5 |
| `fontScale` | sayı | betik için taban yazı boyutu çarpanı | `1.0` |
| `lineHeight` | nesne | rol -> satır yüksekliği katsayısı (`body`, `heading`, `label`) | `1.30 / 1.20 / 1.20` |
| `letterSpacing` | sayı (em) | harf aralığı; bitişik betiklerde 0 zorunlu | `0` |
| `lineBreak` | enum | `word` (boşlukta), `segmenter` (boşluksuz diller), `keep-all` (Korece sözcük bölünmez) | `"word"` |
| `lineBreakStrictness` | enum | CSS `line-break`: `auto, loose, normal, strict` | `"auto"` |
| `hyphenation` | enum | `none, manual` (yumuşak tire yalnız çevirmen koyarsa) | `"none"` |
| `expansionAllowance` | sayı | düzen testinde beklenen genişleme payı | `1.0` (referans) |
| `number` | nesne | `Intl.NumberFormat` seçenekleri + `numberingSystem` | `{ "numberingSystem": "latn" }` |
| `date` | nesne | `Intl.DateTimeFormat` ön ayarları (`short`, `long`) | `{ "short": { "day": "numeric", "month": "short" } }` |
| `pluralRule` | `"intl"` | çoğul kategorileri `Intl.PluralRules`'tan; elle tablo yok | `"intl"` |
| `collation` | nesne | `Intl.Collator` seçenekleri | `{ "sensitivity": "base", "numeric": true }` |
| `caseLocale` | string | büyük/küçük harf dönüşümü için yerel | `"tr"` |
| `search` | nesne | normalizasyon hattı adımları ve katlama tablosu (§3.12) | §3.12 |
| `affixRules` | string \| null | çalışma zamanındaki ek kuralı modülü adı (§3.4) | `"tr-vowel-harmony"` |
| `graphemeLimitFactor` | sayı | ad uzunluk sınırlarına çarpan (CJK için 0.5) | `1.0` |
| `ime` | bool | metin girişinde bileşim olayları beklenir | `false` |
| `quotes` | dizi | açılış/kapanış tırnakları | `["“", "”"]` |
| `listFormat` | nesne | `Intl.ListFormat` seçenekleri | `{ "style": "long", "type": "conjunction" }` |
| `voice` | nesne | `available` (bool), `defaultOn` (bool) | `{ "available": true, "defaultOn": true }` |
| `mirrorIcons` | bool | RTL aynalama kuralları uygulanır (§3.9) | `false` |
| `minAppVersion` | string | paketin gerektirdiği asgari uygulama sürümü | `"1.0.0"` |
| `packVersion` | string | paket semver | `"1.0.0"` |

Bilinmeyen alan doğrulayıcı hatasıdır; eksik zorunlu alan paketi yüklenemez kılar (geri düşüş `tr`).

### 3.3 Anahtar adlandırma

Biçim: `alan.ekran.öğe[.durum]` — küçük harf, ASCII, nokta ayraç, sözcük içi alt çizgi.

| Önek | Dosya | Örnek | Not |
|---|---|---|---|
| `ui.<ekran>.<öğe>` | ui.json | `ui.build.catalog_title` | arayüz metni |
| `ui.icon.<ikonKimliği>` | ui.json | `ui.icon.edit.duplicate` | ikonun ikincil etiketi (`docs/35` `labelKey`); en çok 14 grafem hedefi |
| `ui.parent.<ekran>.<öğe>` | ui.json | `ui.parent.gate.question` | ebeveyn alanı (yazılı) |
| `ui.error.<kod>` | ui.json | `ui.error.save_write_fail` | hata iletisi; her birinin piktogramı da vardır |
| `item.<id>.name` / `.desc` | content.json | `item.deco.garden.bench_01.name` | içerik kimliğinden türetilir (plan §8) |
| `building.<id>.name`, `building.<id>.level_<n>.name` | content.json | `building.core.home.workshop_01.level_3.name` | |
| `quest.<id>.title` / `.step_<n>` | content.json | | görevler resimlidir; metin ikincil |
| `npc.<id>.name`, `npc.<id>.line_<n>` | content.json | | sakin öyküleri |
| `affinity.<id>.name`, `collection.<id>.name`, `theme.<id>.name`, `recipe.<id>.name` | content.json | | |
| `card.<şablon>.<satır>` | ui.json | `card.island_welcome.title` | paylaşım kartı şablonları |
| `voice.<bağlam>.<öğe>` | voice/manifest.json | `voice.tutorial.place_home` | sesli yönlendirme |
| `store.<alan>` | store/listing.json | `store.short_description` | mağaza |
| `a11y.<ekran>.<öğe>` | ui.json | `a11y.build.ring_rotate` | ekran okuyucu etiketi (`docs/44`) |

Kurallar:
- Anahtar bir kez yayınlandıktan sonra yeniden adlandırılmaz; anlam değişirse yeni anahtar açılır (eski çeviri yanlış kalmasın).
- Aynı Türkçe sözcük iki yerde geçse de iki anahtar olur (başka dilde farklı çevrilebilir). Anahtar paylaşımı yalnız `ui.common.*` altındaki 20'den az gerçek ortak öğe için serbesttir.
- Anahtar kodda dizgi birleştirerek üretilmez; istisna: içerik kimliğinden türetilen `item.<id>.name` kalıbı, tek yardımcı fonksiyonla.
- Her anahtarın `notes.json` kaydı zorunludur: `context` (nerede, ne için), `maxLen` (grafem), `screenshot` (otomasyonun ürettiği görüntü yolu), isteğe bağlı `doNotTranslate` yer tutucu listesi.

### 3.4 ICU MessageFormat kullanımı

Çalışma zamanı: `packages/i18n` içinde ICU MessageFormat ayrıştırıcı + derlenmiş mesaj önbelleği. Mesajlar paket derlemesinde ayrıştırılıp doğrulanır; çalışma zamanında yalnız biçimlendirme yapılır.

| Yapı | Kullanım | Örnek (`tr`) |
|---|---|---|
| Basit yer tutucu | adlandırılmış değişken | `"Burası {islandName}"` |
| `plural` | sayıya bağlı biçim; kategoriler dilden gelir | `"{count, plural, one {# parça desteksiz kaldı} other {# parça desteksiz kaldı}}"` |
| `selectordinal` | sıra sayıları | `"{n, selectordinal, other {#. parsel}}"` |
| `select` | sınırlı seçenek (tür, durum) | `"{kind, select, building {Bina hazır} creation {Yaratım hazır} other {Hazır}}"` |
| `number` | sayı biçimi | `"{amount, number, integer}"` |
| `date` | tarih | `"{day, date, short}"` (yalnız Ada Günlüğü ve yedek listesi) |
| İç içe | çoğul + seçim | izinli; en çok 2 düzey |

Kurallar:
- Türkçede sayıdan sonra ad tekil kalır; bu yüzden `one` ve `other` aynı olabilir. Yine de `plural` yazılır: aynı anahtar başka dilde farklı kategoriler ister (Arapça 6, Rusça 4, Japonca 1).
- `other` dalı her `plural` ve `select` için zorunludur.
- Yer tutucu adları tüm dillerde aynıdır; çevirmen sırasını değiştirebilir, adını değiştiremez.
- Mesaj içine HTML, satır sonu karakteri, biçim etiketi konmaz. Vurgu gerekirse iki ayrı anahtar ve düzen kullanılır.
- Rakam içeren metin çocuk arayüzünde ikincildir (miktar nokta/kavanozla gösterilir; plan §5.4).
- Oyunda süre, sayaç, geri sayım metni yoktur (K15); `duration` biçimlendirici tanımlı değildir.

**Oyuncu girdisi ve ekler (Türkçe özel durum):** Oyuncunun yazdığı ad (ada adı, yaratım adı) bir cümlenin içine ek alacak konumda yerleştirilmez. Ek uyumu (Gökhan'ın / Ece'nin / Umut'un / Gül'ün) güvenilir biçimde yalnız kurala bağlanabilir, çeviriyle çözülemez.

| Yol | Kural |
|---|---|
| 1. Eksiz şablon (varsayılan) | Değişken, ek gerektirmeyen konumda durur: iki nokta, tire veya ayrı satır. `"Benim yaptığım: {creationName}"`, `"{islandName}"` + alt satır `"Hoş geldin!"` |
| 2. `affix` biçimlendiricisi (yalnız gerektiğinde) | `"{playerName, affix, gen} adası"`; `locale.config.affixRules` ile seçilen modül eki üretir. Modül çalışma zamanının parçasıdır; dil paketi kod taşımaz |

`tr-vowel-harmony` modülü: ad kesme işaretiyle ayrılır; son ünlüye göre ek seçilir. Desteklenen durumlar: `gen` (-ın/-in/-un/-ün; ünlüyle bitiyorsa -nın/-nin/-nun/-nün), `dat` (-a/-e; ünlüyle bitiyorsa -ya/-ye), `loc` (-da/-de/-ta/-te), `abl` (-dan/-den/-tan/-ten), `acc` (-ı/-i/-u/-ü; ünlüyle bitiyorsa -yı/-yi/-yu/-yü). Son ünlü bulunamazsa (ad yalnız rakam, yalnız ünsüz, Latin dışı betik veya yalnız amblem) mesajın `other` eksiz dalına düşülür: `"{playerName, affix, gen {{value} adası} other {Ada sahibi: {value}}}"`. Başka dillerde `affixRules: null` olur ve her zaman `other` dalı kullanılır; yeni bir dil ek modülü istiyorsa bu bir kod işidir ve "kod değişmez" hedefinin bilinen tek istisnasıdır (yol 1 ile kaçınılır).

### 3.5 Yazı tipi yığınları

Ölçüt: açık lisans (SIL OFL 1.1 veya Apache 2.0), yuvarlak ve dost karakter (kil oyuncak kimliğiyle uyumlu; `docs/35`), değişken ağırlık veya en az 2 ağırlık (normal 600 eşdeğeri, kalın 800), ekranda 13 sp'de okunur. Aşağıdakiler öneridir; her yazı tipinin lisansı, glif kapsamı ve dosya boyutu o dil paketi eklenirken doğrulayıcının `font-coverage` adımıyla teyit edilir.

| Betik | Birincil öneri | Yedek aday | Lisans | Kapsam notu |
|---|---|---|---|---|
| Latin (Türkçe dahil) — gövde | Nunito (değişken, 200–1000) | Quicksand | OFL | Latin Genişletilmiş-A tam; Türkçe glifler mevcut |
| Latin — başlık ve 3B dünya yazısı | Baloo 2 (700–800) | Fredoka | OFL | tombul, oyuncak karakteri; Türkçe glifler mevcut |
| Kiril | Nunito (Kiril alt kümesi) | Comfortaa | OFL | aynı aile, görünüm tutarlı |
| Yunan | Comfortaa | M PLUS Rounded 1c | OFL | Nunito Yunan içermez |
| Japonca | M PLUS Rounded 1c | Zen Maru Gothic | OFL | kana + yaygın kanji; eksik kanji için sistem yazı tipi |
| Korece | NanumSquareRound | Jua (yalnız başlık, tek ağırlık) | OFL | KS X 1001 Hangul 2.350 hece |
| Çince Basitleştirilmiş | Resource Han Rounded CN | Noto Sans SC (yuvarlak değil; son çare) | OFL | Source Han türevi, yuvarlak uçlu |
| Çince Geleneksel | jf open huninn | Resource Han Rounded TW | OFL | yuvarlak; Tayvan yaygın karakter kümesi |
| Arapça | Baloo Bhaijaan 2 | Tajawal | OFL | Latin ile aynı Baloo ailesi; bitişik biçimler ve hareke |
| İbranice | Varela Round | Rubik | OFL | |
| Tay | Mitr | Itim | OFL | ton işaretleri için yüksek satır |
| Devanagari | Baloo 2 (Devanagari kümesi) | Hind | OFL | bileşik harfler için HarfBuzz şekillendirme |

Roller: `body` (gövde, etiket), `heading` (başlık), `numeric` (rakamlar; sabit genişlikli rakam özelliği `tnum` varsa açılır, yoksa rakam alanı sabit genişlikli kutuda ortalanır), `world` (3B dünyadaki plaka ve tabela; dokuya basılır).

Yığın sırası (CSS `font-family`): paket yazı tipi -> aynı betiğin yedek adayı (pakette varsa) -> sistem yuvarlak yazı tipi (`ui-rounded`) -> `system-ui` -> `sans-serif`. Oyuncunun serbest girdisi (yaratım adı, ada adı) her zaman tam yığından geçer: paket yazı tipinde olmayan karakter sistem yazı tipine düşer, "tofu" kutusu görünmez.

**Türkçe glif kapsamı (1.0 kapısı):** paket yazı tiplerinin her ağırlığında şu glifler bulunmalı ve doğru çizilmelidir: `ç Ç ğ Ğ ı I i İ ö Ö ş Ş ü Ü â Â î Î û Û` + kesme işareti (U+2019 ve U+0027) + tırnaklar + `%` + Türk lirası işareti (U+20BA; yalnız mağaza fiyatı, mağazanın döndürdüğü yerelleştirilmiş fiyat dizgisinde geçebilir). Ek denetimler:
- `ş` ve `Ş` virgüllü değil **çengelli** (U+015F / U+015E) çizilmeli; Rumence virgüllü biçimle (U+0219) karışmamalı.
- `fi` bitişik harfi (ligatür) Türkçede `i` noktasını yutarak `ı` ile karışıklık yaratır: `tr` için `font-feature-settings: "liga" 0` veya yazı tipinin `locl` özelliği doğrulanır.
- `İ` noktası ve `Ğ` kısası satır yüksekliği içinde kesilmemeli: başlıklarda üst iç boşluk en az 0.12 em.
- Küçük harfe/büyük harfe dönüşüm §3.11.

**Yükleme:**
- Yazı tipleri `fonts/fonts.json` ile bildirilir; `FontFace` API ile yüklenir. Dil değişiminde yeni yazı tipi hazır olana kadar eski metin görünür kalır (boş ekran yok); 3 sn'de yüklenemezse sistem yazı tipiyle devam edilir ve tanılama kaydı düşülür.
- İlk açılış: `tr` için gövde + başlık alt kümesi uygulama paketindedir ve ilk kareden önce hazırdır (metin titremesi yok).
- 3B dünya yazıları: aynı yazı tipiyle 2B tuvale çizilip dokuya basılır (tarayıcının metin motoru; karmaşık betikler doğru şekillenir). Doku atlası bütçesi `docs/38`.
- Bellek: aynı anda en çok bir betiğin paket yazı tipleri + Latin çekirdek yüklü kalır; dil değişince eskisi bırakılır.

### 3.6 CJK alt kümeleme stratejisi

CJK yazı tipleri tam haliyle 4–16 MB'tır; uygulama paketine ve belleğe sığmaz. Üç katman:

| Katman | İçerik | Ne zaman yüklenir | Hedef boyut (woff2) |
|---|---|---|---|
| Çekirdek alt küme | o dilin `ui.json` + `content.json` + `store` metinlerinde **geçen** tüm karakterler + rakam, noktalama, tam genişlikli biçimler + kana tamamı (Japonca) + temel Latin | dil seçilince, metinden önce | <= 400 KB / ağırlık |
| Yaygın karakter dilimleri | kullanım sıklığına göre dilimlenmiş yaygın karakterler (zh-Hans: Genel Standart Çince Karakter Tablosu 1. düzey 3.500; zh-Hant: yaygın 4.808; ja: Jōyō 2.136 + adlarda yaygın; ko: 2.350 hece), her dilim 300–500 karakter, `unicode-range` ile bildirilir | oyuncu metin girişi alanı açtığında veya içe aktarılan plan/ada adı o karakteri içerdiğinde, yalnız gereken dilim | dilim başına <= 150 KB; toplam <= 3 MB |
| Sistem geri düşüşü | kalan her şey | her zaman | 0 |

Kurallar:
- Çekirdek alt küme derlemede üretilir (`pnpm i18n:build`): metinlerden karakter kümesi çıkarılır, yazı tipi alt kümelenir, `fonts.json` hash'iyle yazılır. Metin değişince alt küme yeniden üretilir; doğrulayıcı "metinde olup alt kümede olmayan karakter"i hata sayar.
- Yalnız bir ağırlık çekirdek için zorunludur (gövde); başlık ağırlığı değişken yazı tipinden veya sentetik kalınlaştırma olmadan ikinci dosyadan gelir. Sentetik kalın/italik yasak (`font-synthesis: none`).
- Çince Basitleştirilmiş, Geleneksel ve Japonca aynı Unicode kod noktalarını farklı biçimde çizer (Han birleştirme). Doğru biçim için kök öğede `lang` özniteliği dil paketinden atanır ve her dil kendi yazı tipini kullanır; tek "pan-CJK" dosyayla üç dil sunulmaz.
- 1.0'da pakete CJK yazı tipi girmez. `pseudo-cjk` testi için derleme ortamında 200 karakterlik sabit bir test alt kümesi kullanılır (yayın paketine girmez).
- 1.5+: dilimler CDN'den manifestle iner; 1.0–1.x'te dil paketi mağaza güncellemesiyle gelir ve dilimler uygulama içindedir (boyut bütçesi: dil başına <= 4 MB).

### 3.7 Satır kırma

| Kip (`lineBreak`) | Diller | Davranış |
|---|---|---|
| `word` | Latin, Kiril, Yunan, Arapça, İbranice, Devanagari | boşlukta kırılır; sözcük kutuya sığmazsa önce otomatik küçültme, sonra `overflow-wrap: anywhere` ile grafem sınırından kırma (taşma asla) |
| `segmenter` | Çince, Japonca, Tay | `Intl.Segmenter` (`granularity: "word"`) ile bölüt sınırları bulunur; CSS `line-break` sıkılığı config'ten; satır başı/sonu yasak karakterleri (kinsoku) tarayıcı kurallarıyla |
| `keep-all` | Korece | `word-break: keep-all`: sözcük (eojeol) içinden kırılmaz, boşlukta kırılır |

Ek kurallar:
- Etiket en çok 2 satırdır (plan §5.5). Sığmazsa sırayla: (1) yazı boyutu adım adım küçülür, alt sınır rolün %85'i; (2) 2 satıra kırılır; (3) hâlâ sığmıyorsa doğrulayıcının `maxLen` ihlalidir — çalışma zamanında son çare üç nokta ile kırpma + tam metin basılı tutunca balonda.
- Bölünmemesi gereken birimler (sayı + birim, para simgesi + tutar, ad + kesme + ek) arasına bölünmez boşluk (U+00A0) veya sözcük birleştirici konur; çevirmen notunda belirtilir.
- Tay ve CJK için `Intl.Segmenter` yoksa (yetenek denetimi, §5) paket "desteklenmiyor" sayılır ve dil listesinde görünmez; 1.0 asgari platformlarında (iOS 16, güncel-2 WebView) mevcuttur.
- Tireleme yok (`hyphens: manual`). Türkçede uzun bileşik sözcükler için çevirmen yumuşak tire (U+00AD) koyabilir.
- Yer tutucu değerleri (oyuncu adı) grafem sınırından kırılabilir; emoji/bileşik grafem ortasından kırılmaz (`Intl.Segmenter` grafem kipi).

### 3.8 Betik başına satır yüksekliği ve ölçek

Latin gövde tabanı 16 sp / satır 1.30. Diğer betikler aynı görsel ağırlığı yakalamak için `fontScale` ve `lineHeight` ile ayarlanır; düzen bu katsayılarla esner (sabit yükseklikli metin kutusu yok).

| Betik | `fontScale` | `lineHeight` gövde | `lineHeight` başlık | `expansionAllowance` | Not |
|---|---|---|---|---|---|
| Latin (tr, en) | 1.00 | 1.30 | 1.20 | tr 1.00, en 0.90 | İ ve Ğ için üst iç boşluk 0.12 em |
| Latin (de, fi, nl) | 1.00 | 1.30 | 1.20 | 1.40 | uzun bileşik sözcükler |
| Latin (fr, es, it, pt) | 1.00 | 1.30 | 1.20 | 1.25 | |
| Kiril | 1.00 | 1.30 | 1.20 | 1.30 | |
| Yunan | 1.00 | 1.35 | 1.25 | 1.30 | aksanlı büyük harfler |
| Çince (Hans, Hant) | 1.00 | 1.50 | 1.35 | 0.70 | kısa ama yüksek satır; en küçük boyut 14 sp |
| Japonca | 1.00 | 1.50 | 1.35 | 0.90 | kana uzatır |
| Korece | 1.00 | 1.50 | 1.35 | 0.90 | |
| Arapça | 1.10 | 1.60 | 1.45 | 1.10 | hareke ve alt uzantılar; harf aralığı 0 |
| İbranice | 1.05 | 1.40 | 1.30 | 1.00 | |
| Tay | 1.05 | 1.65 | 1.50 | 1.15 | üst üste ton işaretleri |
| Devanagari | 1.05 | 1.60 | 1.45 | 1.20 | üst çizgi ve alt matralar |

Kurallar: bitişik ve karmaşık betiklerde (`arab`, `deva`, `thai`) `letterSpacing` 0 olmak zorundadır (doğrulayıcı denetler). CJK'da en küçük yazı boyutu 14 sp; etiket rolü 13 sp yerine 14 sp'e yükseltilir. Metin ölçeği ayarı (%85–%150; `docs/44`) bu katsayılarla çarpılır.

### 3.9 RTL aynalama kuralları

Düzen CSS mantıksal özellikleriyle yazılır (`margin-inline-start`, `padding-inline-end`, `inset-inline-start`, `text-align: start`). Fiziksel `left/right` kullanan stil lint hatasıdır (istisna listesi: 3B tuval, foto modu çıktı çerçevesi). Kök öğede `dir` özniteliği `locale.config.direction`'dan gelir.

| Öğe | RTL'de | Gerekçe |
|---|---|---|
| Ekran düzeni, sütun sırası, kaydırma yönü, alt düğme sırası | aynalanır (kendiliğinden) | okuma yönü |
| Geri / ileri okları, `icon.nav.back`, sayfa çevirme, liste ilerleme yönü | aynalanır | yön bildirir |
| Geri al / yinele (`icon.act.undo`, `icon.act.redo`) | aynalanır; **yerleri de** değişir | zaman okuma yönünde akar |
| İlerleme çubuğu, kaydırıcı, anahtar | dolum yönü aynalanır | |
| Onay ve iptal düğmelerinin yeri | aynalanır (onay okuma yönünün sonunda) | `docs/35` §3.10 |
| Sol/sağ el düzeni ayarı | aynalanmaz | fiziksel el; dil yönünden bağımsız (`docs/44`) |
| Döndürme ikonları (`icon.edit.rotate`, `icon.cam.turn`), saat yönü bildiren her şey | aynalanmaz | fiziksel dönüş yönü evrenseldir; 3B'deki gerçek dönüşle eşleşmeli |
| Medya denetimleri (oynat, atla) | aynalanmaz | evrensel kural |
| Nesne ikonları (render), para birimi, malzeme, karakter, harita/ada görüntüsü | aynalanmaz | gerçek nesnenin görüntüsü |
| Jest hayaletleri | el aynalanmaz (sol/sağ el ayarına bağlı); hareket yönü öğreticinin gösterdiği gerçek yönü izler | |
| 3B dünya, kamera, yerleştirme | aynalanmaz | |
| Onay çengeli, büyüteç, kilit, dişli | aynalanmaz | yön bildirmez |
| Işık yönü (ikonlarda sol üst) | aynalanan ikonda da sol üst kalır | `docs/35` §3.9 |
| Sayılar, telefon/kod dizileri, plan kodu | her zaman LTR (`dir="ltr"` yalıtılmış) | |
| Oyuncu girdisi (ad) | yönü içerikten algılanır (`dir="auto"`); çevresinden `bdi` ile yalıtılır | karışık yönlü metin bozulması |

İkon başına `mirrorInRtl` bayrağı ikon sözlüğünde durur (`docs/35` §4.3); varsayılan `false`. Doğrulayıcı: "yön bildiren" sınıfına etiketlenmiş ikonun bayrağı `true` olmak zorundadır.

Yer tutucu yalıtımı: ICU çalışma zamanı her değişken değerini Unicode yön yalıtım işaretleriyle (FSI ... PDI) sarar; böylece RTL cümle içindeki LTR ad veya sayı sırayı bozmaz.

### 3.10 Yerele duyarlı işlemler

| İşlem | Yöntem | Not |
|---|---|---|
| Sayı | `Intl.NumberFormat(code, config.number)` | tr: `1.234,5`; yüzde tr'de önde (`%50`), `Intl` üretir |
| Para (gerçek fiyat) | mağazanın döndürdüğü yerelleştirilmiş fiyat dizgisi aynen gösterilir | fiyatı kendimiz biçimlendirmeyiz |
| Tarih | `Intl.DateTimeFormat`; yalnız Ada Günlüğü, yedek listesi, ebeveyn paneli | oyun içinde saat/süre metni yok (K15) |
| Çoğul | `Intl.PluralRules` | ICU `plural` bunu kullanır |
| Sıralama | `Intl.Collator(code, config.collation)` | katalog ve liste sıralaması; tr: ç, ğ, ı, ö, ş, ü doğru yerde |
| Liste birleştirme | `Intl.ListFormat` | "odun, taş ve lif" |
| Uzunluk sınırı | grafem sayısı (`Intl.Segmenter`, `granularity: "grapheme"`) x `graphemeLimitFactor` | yaratım adı 24 grafem (plan §3.12); bayt değil |
| Metin girişi | IME bileşimi: `compositionstart` ile `compositionend` arasında doğrulama, filtre ve uzunluk kırpması çalışmaz | CJK yazımı yarıda kesilmez |
| Büyük/küçük harf | `toLocaleUpperCase(caseLocale)` / `toLocaleLowerCase(caseLocale)` | §3.11 |

`Intl` yetenek denetimi açılışta yapılır (§5). Yerel veri eksikse (eski Android WebView'da bazı yereller) o dil listeden gizlenir; `tr` ve sahte diller için gereken yetenekler asgari platformda vardır ve spike'ta doğrulanır.

### 3.11 Türkçe büyük/küçük harf

| Dönüşüm | Doğru (`tr`) | Yerelsiz (yanlış) |
|---|---|---|
| `i` -> büyük | `İ` (U+0130) | `I` |
| `ı` -> büyük | `I` | `I` |
| `I` -> küçük | `ı` (U+0131) | `i` |
| `İ` -> küçük | `i` | `i` + U+0307 (birleşen nokta) |

Kurallar:
- Kodda yerelsiz `toUpperCase()` / `toLowerCase()` kullanıcıya görünen veya aranan metinde lint hatasıdır; `i18n.upper(text)` ve `i18n.lower(text)` yardımcıları `caseLocale` ile çağırır.
- CSS `text-transform: uppercase | capitalize` yasaktır (lint). Gerekçe: WebView'ın `lang` özniteliğine göre doğru dönüştürmesi sürüme bağlıdır ve tümü büyük harf yazı çocuklar için daha zor okunur. Büyük harfli görünüm gerekiyorsa metin dil dosyasında öyle yazılır.
- Kimlikler, anahtarlar, dosya adları, plan kodları, hash'ler her zaman yerelsiz ve ASCII'dir; bunlarda yerelli dönüşüm kullanmak da hatadır (cihaz dili Türkçe olan telefonda `"ID".toLowerCase()` benzeri hataların tersi). Kural: **görünen metin yerelli, makine metni yerelsiz**.
- Karşılaştırma için büyük/küçük harf dönüşümü kullanılmaz; `Intl.Collator` (`sensitivity: "base"`) veya §3.12 arama anahtarı kullanılır.
- Test: `"ISIK ılık İĞNE iğne"` dizgisi için gidiş-dönüş tablosu birim testidir; cihaz dili `tr`, `en`, `az`, `lt` iken sonuç aynıdır.

### 3.12 Arama normalizasyonu

Arama yerelleştirilmiş ad + dilden bağımsız etiketler üzerinde çalışır (plan §5.3, §5.5). Çocuk arayüzünde arama ikincildir (resimle bulma); arama kutusu Serbest/Usta kademede ve ebeveyn alanında görünür.

**Normalizasyon hattı** (`locale.config.search`; hem dizin oluşturulurken hem sorguda aynı hat):

| Adım | İşlem | `tr` |
|---|---|---|
| 1 | Unicode NFKC | evet |
| 2 | yerelli küçük harf (`caseLocale`) | `I` -> `ı`, `İ` -> `i` |
| 3 | kalan birleşen işaretleri ayıkla (U+0300–U+036F) | U+0307 artığı temizlenir |
| 4 | noktalama ve kesme işaretlerini boşluğa çevir | `Gökhan'ın` -> `gökhan ın` |
| 5 | boşlukları teke indir, kırp | |
| 6 | bölütle | boşlukta (`segmenter` kipinde `Intl.Segmenter`) |
| 7 | **katlama anahtarı** üret (tablo) | `ı`->`i`, `ğ`->`g`, `ş`->`s`, `ç`->`c`, `ö`->`o`, `ü`->`u`, `â`->`a`, `î`->`i`, `û`->`u` |

Her sözcük için iki anahtar saklanır: **tam anahtar** (adım 1–6 çıktısı) ve **katlanmış anahtar** (adım 7). Eşleşme sırası ve puanı:

| Öncelik | Eşleşme | Örnek (sorgu -> bulur) |
|---|---|---|
| 1 | tam anahtar, sözcük başı öneki | `ışı` -> "Işık", "ışıldak" |
| 2 | katlanmış anahtar, sözcük başı öneki | `isik` -> "Işık"; `cicek` -> "Çiçek"; `agac` -> "Ağaç" |
| 3 | etiket eşleşmesi (dilden bağımsız etiket + etiketin yerel eş anlamlıları) | `oturak` -> bank, sandalye (etiket `seat`) |
| 4 | sözcük içi alt dizgi (katlanmış) | `fener` -> "Deniz Feneri" |
| 5 (1.2) | yazım hatası toleransı: düzenleme uzaklığı 1 (4+ harfli sözcük) | plan §13 madde 39; `docs/57` 1.2 |

Kurallar:
- `ı` ile `i` tam anahtarda **ayrı** harflerdir (öncelik 1 doğru sonucu öne alır); katlanmış anahtarda birleşir (klavyesinde Türkçe karakter olmayan veya yanlış yazan kullanıcı yine bulur).
- Sorgu en az 2 grafem olunca çalışır; sonuçlar `Intl.Collator` ile değil puanla, eşitlikte "son kullanılan" ve "sahip olunan" önce sıralanır.
- CJK: adım 7 yerine karakter eşleşmesi (her karakter tek bölüt; 2 karakterlik n-gram dizini); Japoncada hiragana-katakana katlaması `search.kanaFold: true`.
- Arapça: hareke ve uzatma (tatweel) ayıklanır; elif biçimleri birleştirilir (tabloda).
- Dizin dil değişince yeniden kurulur (Web Worker; 2.000 öğe için hedef <= 50 ms). Oyuncunun verdiği yaratım adları yazıldıkları gibi, etkin dilin hattıyla dizinlenir.
- Etiket eş anlamlıları `content.json` içinde `tag.<etiket>.synonyms` anahtarında virgülle ayrılmış liste olarak tutulur.

### 3.13 Sahte diller

Yayınlanmaz; her derlemede `tr` kaynağından otomatik üretilir (`pnpm i18n:pseudo`), elle düzenlenmez.

| Paket | Üretim kuralı | Kanıtladığı şey |
|---|---|---|
| `pseudo-long` | her harf aksanlı benzeriyle değişir (a -> á, o -> ö, c -> ç ...), metin ünlüler yinelenerek %40 uzatılır, başına ve sonuna köşeli ayraç eklenir (kırpma görünür olsun); yer tutucular ve ICU sözdizimi korunur | genişleme payı, kırpma, aksanlı gliflerin satır yüksekliğine sığması, koda gömülü (ayraçsız görünen) metin |
| `pseudo-rtl` | `direction: rtl`; her sözcük İbranice/Arapça aralığından harflerle eşlenir; sayılar LTR kalır | düzen aynalama, yön yalıtımı, ikon aynalama bayrakları, fiziksel `left/right` kaçakları |
| `pseudo-cjk` | her sözcük 200 karakterlik test kümesinden 1–3 Çince karakterle değişir; boşluklar kaldırılır; `lineBreak: segmenter`, `lineHeight 1.5`, CJK test yazı tipi | boşluksuz satır kırma, yüksek satır, alt küme yükleme, `unicode-range`, IME bayrağı |
| `empty` | her değer boş dizgi; `voice.available: false` | metinsiz derleme (K18): oyun ikonla tamamlanıyor, boş etiket düzeni bozmuyor |

Geliştirici derlemesinde hata ayıklama menüsünden anında geçilir. Playwright yerleşim taraması: 6 ekran boyutu x 5 paket (`tr` + 4 sahte) x metin ölçeği %150 (plan §9).

### 3.14 Doğrulayıcı (`pnpm i18n:check`)

CI'da her derlemede, her paket için çalışır. H = derlemeyi kırar, U = uyarı.

| Kod | Denetim | Seviye |
|---|---|---|
| L01 | Eksik anahtar (referans `tr`'de var, pakette yok) | yayınlanan dilde H, sahte dilde H |
| L02 | Fazla anahtar (pakette var, referansta yok) | U (yayın adayında H) |
| L03 | ICU sözdizimi hatası | H |
| L04 | Yer tutucu uyuşmazlığı (ad veya tür referanstan farklı) | H |
| L05 | `plural`/`select` içinde `other` dalı yok; dilin gerektirdiği çoğul kategorisi eksik | H |
| L06 | `maxLen` aşımı (grafem) | H |
| L07 | Yazı tipinde eksik glif (metindeki her karakter paket yazı tipinde veya çekirdek alt kümede var mı) | H |
| L08 | Yasak karakter: emoji, süs sembolü aralıkları, denetim karakterleri (K19) | H |
| L09 | `notes.json` kaydı eksik (context, maxLen) | H |
| L10 | `locale.config.json` şema hatası, bilinmeyen alan, tutarsızlık (ör. `direction: rtl` iken `mirrorIcons: false`; karmaşık betikte `letterSpacing` sıfır değil) | H |
| L11 | Kodda ham metin (UI bileşeni ve `core`) | H (lint) |
| L12 | Kodda kullanılan ama referansta olmayan anahtar; referansta olup hiçbir yerde kullanılmayan anahtar | H / U |
| L13 | Yerelsiz büyük/küçük harf dönüşümü, CSS `text-transform`, fiziksel `left/right` | H (lint) |
| L14 | Sesli yönlendirme: manifestteki dosya yok, süre sınırı aşımı (`docs/34`), `voice.*` anahtarının metin karşılığı yok | H |
| L15 | İçerik kimliği olan her öğenin `item.<id>.name` anahtarı var (içerik doğrulayıcısıyla ortak) | H |
| L16 | Çeviri kaynağıyla aynı kalan değer (çevrilmemiş olabilir; `doNotTranslate` dışında) | U |
| L17 | Baştaki/sondaki boşluk, çift boşluk, düz tırnak yerine yanlış tırnak | U |
| L18 | Aynalanması gereken ikonun `mirrorInRtl` bayrağı eksik | H |
| L19 | Çocuk Modu kelime seçici listeleri: boş liste, yinelenen sözcük, yerel filtreye takılan sözcük | H |
| L20 | Paket boyutu bütçesi (metin <= 300 KB, yazı tipi çekirdek <= 800 KB, ses <= 6 MB) | U |

### 3.15 Yeni dil ekleme adımları

1. `locales/tr/` kopyalanır -> `locales/<kod>/`; `ui.json`, `content.json`, `store/listing.json` çevrilir (çevirmene `notes.json` ve otomatik ekran görüntüleri verilir).
2. `locale.config.json` doldurulur: `code`, `nameNative`, `direction`, `script`, §3.8 tablosundan katsayılar, `lineBreak`, `caseLocale`, `search` tablosu, `affixRules: null`.
3. `fonts/` altına betiğin yazı tipleri konur (§3.5); `pnpm i18n:build` çekirdek alt kümeyi ve `fonts.json`'u üretir.
4. `wordlists/` doldurulur: kelime seçici listeleri ve yerel ad filtresi (`docs/33`).
5. Sesli yönlendirme kaydedilir veya `voice.available: false` bırakılır (oyun ikonla eksiksiz çalışır).
6. `pnpm i18n:check` (L01–L20) ve yerleşim taraması (6 ekran x metin ölçeği %150) bu paketle çalıştırılır.
7. Gözden geçirme: ana dili konuşan biri cihazda ilk 60 dakikayı ve ebeveyn alanını okur; kültürel uygunluk listesi (plan §13 madde 92).
8. Mağaza: `store/` metinleri ve ekran görüntüsü otomasyonu bu dilde çalıştırılır.
9. Paket uygulamaya eklenir (1.0–1.x: mağaza güncellemesi; 1.5+: CDN manifesti). Dil seçici kendiliğinden görünür.

Kod değişikliği gerektiren bilinen durumlar (hedefin dürüst sınırları): (a) yeni bir **betik** için `script` enum değeri ve §3.8 varsayılanları eklenir; (b) ek uyumu isteyen bir dil için `affixRules` modülü; (c) `Intl`'in desteklemediği bir yerel. 1.0 DoD ölçütü (plan §16): deneme amaçlı bir Latin betikli dil paketi klasörü eklenince kod değişmeden oyun o dilde açılır.

### 3.16 Mağaza metinleri ve ekran görüntüleri

`store/listing.json` alanları: `name` (30), `subtitle` (30, App Store), `shortDescription` (80, Play), `fullDescription` (4.000), `keywords` (100, App Store), `whatsNew` (sürüm notu). Sınırlar doğrulayıcıda. Ekran görüntüsü otomasyonu (Playwright) `screenshots.json` senaryolarını dil paketiyle çalıştırır; mağaza görselleri elle üretilmez (plan §13 madde 98).

## 4. Veri

Şemalar `docs/47`'de; örnekler:

**`locales/tr/locale.config.json`**
```json
{
  "code": "tr",
  "nameNative": "Türkçe",
  "direction": "ltr",
  "script": "latin",
  "fallbackLocale": null,
  "fontStack": {
    "body": ["Nunito", "ui-rounded", "system-ui", "sans-serif"],
    "heading": ["Baloo 2", "Nunito", "ui-rounded", "system-ui", "sans-serif"],
    "numeric": ["Nunito", "system-ui", "sans-serif"],
    "world": ["Baloo 2", "Nunito", "sans-serif"]
  },
  "fontScale": 1.0,
  "lineHeight": { "body": 1.3, "heading": 1.2, "label": 1.2 },
  "letterSpacing": 0,
  "lineBreak": "word",
  "lineBreakStrictness": "auto",
  "hyphenation": "none",
  "expansionAllowance": 1.0,
  "number": { "numberingSystem": "latn" },
  "date": { "short": { "day": "numeric", "month": "short" }, "long": { "day": "numeric", "month": "long", "year": "numeric" } },
  "pluralRule": "intl",
  "collation": { "sensitivity": "base", "numeric": true },
  "caseLocale": "tr",
  "search": {
    "steps": ["nfkc", "lower", "stripMarks", "punctToSpace", "collapse", "segment", "fold"],
    "fold": { "ı": "i", "ğ": "g", "ş": "s", "ç": "c", "ö": "o", "ü": "u", "â": "a", "î": "i", "û": "u" },
    "minQueryGraphemes": 2
  },
  "affixRules": "tr-vowel-harmony",
  "graphemeLimitFactor": 1.0,
  "ime": false,
  "quotes": ["“", "”"],
  "listFormat": { "style": "long", "type": "conjunction" },
  "voice": { "available": true, "defaultOn": true },
  "mirrorIcons": false,
  "minAppVersion": "1.0.0",
  "packVersion": "1.0.0"
}
```

**`ui.json` (kesit)**
```json
{
  "ui.icon.edit.duplicate": "Çoğalt",
  "ui.editor.unsupported_banner": "{count, plural, one {# parça desteksiz kaldı} other {# parça desteksiz kaldı}}",
  "card.creation.title": "Benim yaptığım: {creationName}",
  "ui.world.plan_missing": "{count, plural, one {# parça eksik} other {# parça eksik}}: {source}"
}
```

**`notes.json` (kesit)**
```json
{
  "ui.editor.unsupported_banner": {
    "context": "Editörde bir parça silinince kopan parçalar için üst şerit. Yanında piktogram var.",
    "maxLen": 36,
    "screenshot": "shots/editor_unsupported_banner.png",
    "placeholders": { "count": "desteksiz parça sayısı (1-150)" }
  }
}
```

**`fonts/fonts.json` (kesit)**
```json
{
  "families": [
    { "family": "Nunito", "role": ["body", "numeric"], "file": "nunito-var.tr.woff2", "weight": "400 900",
      "unicodeRange": "U+0000-00FF, U+011E-011F, U+0130-0131, U+015E-015F, U+2010-2027, U+20BA",
      "hash": "sha256-...", "license": "OFL-1.1", "features": { "liga": 0, "tnum": 1 } }
  ],
  "coreSubset": true,
  "slices": []
}
```

Oyuncu durumunda saklanan: `Player.settings.locale` (BCP 47 veya `"auto"`), `settings.voiceGuide` (bool), `settings.showLabels` (bool). Kayıtta yerelleştirilmiş metin saklanmaz; yalnız kimlikler ve oyuncunun kendi yazdığı adlar (yazıldığı gibi, NFC).

## 5. Hata durumları

| Durum | Neden | Önleme | Tespit | Kurtarma |
|---|---|---|---|---|
| Eksik anahtar | çeviri geride kaldı | L01 | çalışma zamanı geri düşüş sayacı | geri düşüş zinciri; son çare boş dizgi (ikon yeter) |
| Bozuk ICU mesajı | çevirmen ayraç sildi | L03, L04 | derleme | paket reddedilir; çalışma zamanında biçimlendirme hatası -> referans dil mesajı |
| Eksik glif ("tofu") | alt kümede karakter yok | L07 | yazı tipi kapsama testi | sistem yazı tipine düşüş (yığın sonu) |
| Yazı tipi yüklenemedi | dosya bozuk/eksik | hash denetimi | `FontFace` hatası, 3 sn zaman aşımı | sistem yazı tipi; tanılama kaydı |
| Metin taşması | uzun çeviri | `maxLen`, `pseudo-long` taraması | Playwright yerleşim taraması | otomatik küçültme -> 2 satır -> kırpma + basılı tutunca tam metin |
| İ/ı hatası | yerelsiz dönüşüm | L13 lint, yardımcı fonksiyonlar | birim testi (4 cihaz dili) | derleme kırılır |
| RTL'de bozuk sıra | yön yalıtımı yok | FSI/PDI sarmalama, `bdi` | `pseudo-rtl` görsel regresyon | — |
| Yön ikonu aynalanmadı | bayrak eksik | L18 | `pseudo-rtl` taraması | derleme kırılır |
| `Intl.Segmenter` veya yerel verisi yok | eski WebView | açılışta yetenek denetimi (`Intl.Segmenter`, `PluralRules`, `Collator`, `ListFormat`, istenen yerel için `supportedLocalesOf`) | tanılama | o dil listeden gizlenir; grafem sayımı için kod noktası sayımına düşüş (yalnız uzunluk sınırında) |
| IME bileşimi kesildi | doğrulama her tuşta çalıştı | bileşim olayları arasında doğrulama yok | `pseudo-cjk` + el testi | — |
| Dil paketi sürümü uygulamadan yeni | `minAppVersion` tutmuyor | sürüm alanı | yükleyici | paket yüklenmez; önceki dil kalır |
| Ek uyumu yanlış | beklenmeyen ad biçimi | `affix` yalnız gerektiğinde; `other` dalı zorunlu | birim testi (200 adlık tablo) | eksiz şablon |
| Ses kaydı eksik | dosya yok | L14 | çalışma zamanı | sessiz geçilir; görsel ipucu zaten var |
| Arama sonuç vermiyor | katlama tablosu eksik | tablo testi | arama birim testleri | etiket eşleşmesi ve resimli kategori her zaman açık |
| CJK dilimi yüklenemedi | dosya eksik | hash | `FontFace` hatası | sistem yazı tipi |

## 6. Test ve kabul ölçütleri

- `pnpm i18n:check` L01–L20: `tr` ve dört sahte dilde 0 hata.
- Yerleşim taraması: 6 ekran x 5 paket x metin ölçeği %150 -> 0 taşma, 0 kırpma, 0 üst üste binme (plan §9, §16).
- Metinsiz derleme (`empty`): ilk 60 dk botu + insan testi tamamlanır (`docs/44`).
- Türkçe büyük/küçük harf: gidiş-dönüş tablosu; cihaz dili `tr`, `en`, `az`, `lt` iken aynı sonuç.
- Arama: 60 sorguluk altın tablo (ı/i, ğ/g, ş/s, kesme işaretli adlar, büyük harfli girişler, etiket eş anlamlıları) %100.
- Ek uyumu: 200 adlık tablo (ünlüyle biten, sert ünsüzle biten, rakamla biten, Latin dışı) — hatalı ek 0; belirsizde eksiz dal.
- Türkçe glif kapsamı: §3.5 listesindeki her glif her ağırlıkta render edilir; referans görüntüyle karşılaştırma; `fi` ligatürü kapalı.
- `pseudo-rtl`: aynalanması gereken ikon listesi ile aynalananlar birebir; sayılar LTR.
- `pseudo-cjk`: boşluksuz 40 karakterlik etiket 2 satıra doğru kırılıyor; test alt kümesi dışı karakter sistem yazı tipine düşüyor.
- Dil değişimi: oyun içinde `tr` -> `pseudo-long` -> `tr` geçişi yeniden başlatmasız, <= 500 ms, bellek artışı kalıcı değil (`docs/38`).
- 1.0 DoD: deneme amaçlı bir dil paketi klasörü eklenince kod değişmeden oyun o dilde açılır.
- Kaynakta ve dil dosyalarında 0 emoji/sembol (L08).

## 7. Bağımlılıklar

- `docs/44` (metinsiz oynanabilirlik, metin ölçeği, ekran okuyucu etiketleri `a11y.*`).
- `docs/35` (ikon `labelKey`, `mirrorInRtl`, yazı boyutları, tümü büyük harf yasağı).
- `docs/34` (sesli yönlendirme biçimi, süre sınırları, mırıltı dili — çeviri gerektirmez).
- `docs/33`, `docs/32` (ad filtresi, kelime seçici); `docs/30` (paylaşım kartı şablonları).
- `docs/46` (`packages/i18n`, lint kuralları), `docs/47` (şemalar), `docs/48` (içerik kimliği -> ad anahtarı).
- `docs/49`, `docs/50` (yerleşim taraması, sahte diller); `docs/38` (yazı tipi ve doku belleği); `docs/64` (mağaza metinleri).

## 8. Yeni sabitler (öneri)

| Sabit | Değer | Not |
|---|---|---|
| Yazı tipi önerileri | §3.5 tablo | lisans ve kapsam, dil eklenirken `font-coverage` ile doğrulanır |
| Betik başına `fontScale`, `lineHeight`, `expansionAllowance` | §3.8 tablo | plan: Almanca/Fince +%40, CJK kısa ve yüksek |
| Otomatik küçültme alt sınırı | rol boyutunun %85'i | plan yalnız "alt sınır" der |
| CJK en küçük yazı boyutu | 14 sp | |
| Başlık üst iç boşluğu (İ, Ğ) | 0.12 em | |
| Yazı tipi yükleme zaman aşımı | 3 sn | |
| CJK çekirdek alt küme | <= 400 KB / ağırlık | |
| CJK dilim boyutu | 300–500 karakter, <= 150 KB; toplam <= 3 MB | |
| Dil başına paket bütçesi | metin <= 300 KB, yazı tipi çekirdek <= 800 KB, ses <= 6 MB, CJK dil toplamı <= 4 MB | |
| `pseudo-cjk` test kümesi | 200 karakter | |
| `ui.icon.*` etiket hedefi | <= 14 grafem | |
| `ui.common.*` anahtar sınırı | < 20 | |
| ICU iç içe düzey sınırı | 2 | |
| Arama: en az sorgu uzunluğu | 2 grafem | |
| Arama dizini kurma hedefi | 2.000 öğe <= 50 ms (worker) | |
| Yazım hatası toleransı | düzenleme uzaklığı 1, 4+ harf (1.2; `docs/57` madde 39) | |
| Dil değişim süresi | <= 500 ms | |
| Mağaza metin sınırları | 30 / 30 / 80 / 4.000 / 100 | mağaza kuralları; yayın öncesi güncel değerle teyit |
| `affix` durumları | gen, dat, loc, abl, acc | yalnız `tr` |
