# 14 — Yaratıcı Editör

> Kapsam: **1.0** — üç kademe (Kolay / Serbest / Usta Yapı), bedelsiz temel parçalar, Serbest Atölye, şekil tutamaçları, renk/desen, Resim Tahtası, Canlandır, iç içe modüller, aç-ve-değiştir, İlham kartları, adlandırma + amblem, bütçeler (150 parça), Yaratım Sağlığı, pişirme, plan kaydet/yeniden kur, çevrimdışı plan kodu, geri al/yinele, çöp kutusu, 60 yapı parçası. **1.1-1.2** — yaşayan eser (etkileşim noktası atama, NPC'lerin yaratımları kullanması), 300 parça, Ezgi Kutusu, Sahne modu, Kural blokları, desen üreteci, X-ışını, açıklama metni. **1.5+** — plan yayınlama (sunucuda aynı doğrulayıcı), bulut plan yuvaları. **2.0** — Usta İşleri (16x16x20 boyut kutusu), plan pazarı.

Bu doküman planın §4 ve §4.11 bölümlerini uygulanabilir ayrıntıya açar. Uzay, çarpışma, soket, destek ve snap kuralları docs/15'tedir; burada tekrar edilmez.

---

## 1. Amaç ve ilkeler

Oyuncu, hazır parçalardan katalogda **olmayan** bir nesne kurar, ona ad/amblem verir ve adasına tek nesne olarak koyar. Aynı editör 4 yaşındaki çocuğa "lego", yetişkine "tasarım aracı" olur.

| # | İlke | Editördeki sonucu |
|---|---|---|
| 1 | Alçak taban | İlk parça ilk 10 saniyede sahnededir; Kolay Yapı'da "yanlış" yapılamaz |
| 2 | Yüksek tavan | Usta Yapı ile haftalarca süren eser kurulabilir; araçlar birbirini çoğaltır (simetri x dizi x modül) |
| 3 | Duvar yok | Kademeler görünüm farkıdır; aynı yaratım üç kademede de açılır, hiçbir veri kaybolmaz |
| 4 | Denemek bedelsiz | Editörde hiçbir eylem malzeme harcamaz; malzeme yalnızca adaya koyarken ve yalnızca özel parçalar için istenir |
| 5 | Her şey geri dönüşlü | Geri al, otomatik taslak, çöp kutusu; yıkıcı eylem onay ister |
| 6 | Yargı yok | Puan, yıldız, "daha iyi yapabilirsin", karşılaştırma, süre yok. Sağlık göstergesi yalnızca yeşil/sarıdır |
| 7 | Sınır yalnızca tekniktir | Bütçe, boyut kutusu, destek kuralı; bunlar resimli ve her zaman görünür |
| 8 | Yazısız | Her araç ikon + canlandırma + ses ile anlaşılır (K18); ad yerine amblem yeter |

**Ölçüt (plan §4.11):** (a) 4-6 yaş çocuk 10 dakikada yardımsız, tanınabilir bir şey kurup ad/amblem veriyor; (b) yetişkin 30 dakikada hazır katalogda olmayan bir eser çıkarıyor; (c) iki oyuncunun aynı İlham kartına yaptığı eserler belirgin biçimde farklı.

---

## 2. Kararlar

| Karar | Editördeki karşılığı |
|---|---|
| K6 | Yaratım = parça listesi + bağlantı grafı + bütçe; "Bitir"de tek mesh'e pişer (§3.17) |
| K7, K8 | Fiziksiz destek, tamsayı uzay (docs/15) |
| K9 | Editördeki her değişiklik komuttur; geri al/yinele, taslak kaydı ve analitik aynı günlükten beslenir (§3.20) |
| K13 | Parçalar reçetedir; şekil tutamaçları reçete parametresidir (§3.6) |
| K15 | Pişirme dahil hiçbir adım bekletmez; pişirme kutlama animasyonunun (2-4 sn) arkasında biter |
| K18 | Tüm araçlar metinsiz derlemede kullanılabilir; ad yerine amblem (§3.14) |
| K19 | Araç ikonları `tools/icon-forge` reçeteleridir; emoji/sembol yok |
| K20 | Temel parçalar sınırsız ve bedelsiz; palet ilk günden tam; ilerleme yalnızca çeşit ve araç ekler |
| Plan §4.1 | İki katman: ada yerleştirme modu (docs/16) ve Yaratım Editörü (bu doküman) |
| Plan §4.7-4.10 | Araçlar, bütçeler, pişirme, plan, geri al |
| Plan §4.11 | Üç kademe ve yaratıcılık sistemleri |
| Plan §3.4 (Atölye) | L1 40 parça, L2 kopyala/ayna + 80 parça, L3 plan rafı 10 + gruplama/şablon, L4 uzmanlaşma, L5 150 parça + plan 30 + simetri |
| Plan §3.8 | Temel parçalar malzeme harcamaz; kaldırılan nesne malzemesinin %100'ünü iade eder |
| Plan §3.12 | Çevrimdışı plan kodu; ad yerel filtreden geçer; Çocuk Modunda kelime seçici |

---

## 3. Kurallar ve akışlar

### 3.1 Oturum türleri

| Tür (`session.kind`) | Giriş | Sahne | Maliyet | Çıkış |
|---|---|---|---|---|
| `workshop` (Atölye editörü) | Atölye binası, Kur -> "Yarat", yerleşik yaratımda "düzenle" | Tek yaratım, boyut kutusu 8x8x12 hücre | Yok | "Bitir" -> pişir -> adaya koy |
| `sandbox` (Serbest Atölye) | Atölye binası -> deneme tahtası | 16x16 hücre kalıcı deneme alanı; en çok 8 taslak yan yana; açılmış **her** parça ve dekor kullanılabilir | Yok | Bir taslak seçilip "adaya taşı" -> `workshop` Bitir akışı |
| `module` | Bir yaratımın içinden "modül olarak düzenle" | Modülün kendi sahnesi | Yok | Üst yaratıma dön |
| `remix` (aç-ve-değiştir) | Katalog nesnesinde "aç" | Nesnenin kaynak planı kopyalanmış halde | Yok | Kendi sürümün olarak kaydet |

Hepsi aynı editördür; fark yalnızca giriş verisi, sahne boyutu ve çıkış eylemidir. 1.0 uygulaması (Serbest Atölye): Atölye panelindeki "Serbest atölye" eylemi (AS 3) editörü `context: "free"` ile açar; ekranda ikonlu bir işaret görünür, Bitir ödülsüzdür ve adaya hayalet çıkarmaz, yaratım planda kalır. "Adaya taşı" = yaratımı ada bağlamında yeniden açıp Bitir demektir (kurallar o zaman işler). 16x16 ayrı deneme alanı ve 8 yan yana taslak sonraki sürümdür.

**Maliyet kuralı (tek cümle):** editörde kurmak her zaman bedelsizdir; bir yaratımın **her kopyası adaya konurken** içindeki özel parçaların (§3.22, "malzemeli" sütunu) ve dekorların malzeme toplamı düşülür; temel parçalar 0'dır; adadan kaldırılan kopya malzemesinin %100'ünü iade eder.

Eksik malzeme varsa Bitir akışı durmaz: yaratım kaydedilir, plan rafına girer; yerleştirme ekranında gereken malzemeler resimli dizilir (elinde olan dolu, eksik soluk kontur; eksiğe dokununca kamera kaynağına gider; docs/23).

### 3.2 Editör sahnesi

| Öğe | Tanım |
|---|---|
| Zemin | 8x8 hücrelik açık krem tabla; ızgara yalnızca mıknatıs ızgarası açıkken görünür |
| Boyut kutusu | 128 x 128 x 192 U (8x8x12 hücre). Kenarları soluk çizgi; parça yaklaşınca belirir. Dışına taşan aday OUTSIDE_ISLAND alır |
| Ölçek referansı | Tablanın köşesinde karakter silüeti (1.2 m); dokununca gizlenir/gösterilir |
| Işık | Sabit stüdyo ışığı (gündüz); Gök Kadranı etkilemez. "Gece ön izleme" düğmesi ışık veren parçaları gösterir |
| Kamera | Editör modu (docs/18 §3.7) |
| Çalışma düzlemi | Varsayılan zemin; bir parça seçiliyken o parçanın taban yüksekliği; yükseklik tutamacı ile değişir |
| Kat kesiti (Usta) | Yatay kesme düzlemi; üstündeki parçalar gizlenir (yalnızca görünüm) |

### 3.3 Üç kademe

Kademe, araç çubuğunun üstündeki üç konumlu anahtardır (üç büyüyen şekil: tek blok, üç blok, dişli blok). Serbestçe değiştirilir; yaş, seviye veya ödeme kilidi yoktur. Usta konumu, ilk Usta aracı açılana kadar silüet olarak görünür ve dokununca o aracı açan şeyin resmini gösterir. Seçilen kademe oyuncu ayarıdır (yaratıma değil oyuncuya bağlı).

| | Kolay Yapı | Serbest Yapı | Usta Yapı |
|---|---|---|---|
| Varsayılan | ilk açılış | - | - |
| Parça kutusu | 16 büyük hazır boy (§3.22 "K" sütunu), büyük resimli karo | tüm açılmış parçalar, aile şeridi | aynı + modüller + kayıtlı şablonlar |
| Konum | yalnızca soket mıknatısı + 1 hücre ızgara | serbest (1 U) + tüm snap aşamaları | aynı + hassas itme + sayısal ızgara seçimi |
| Döndürme | yalnızca yaw, 90° | yaw 90/45/15 | yaw 1° + tilt (6 duruş) |
| Ölçek / şekil | yok (hazır boylar) | eksen ölçeği + şekil tutamaçları | aynı |
| Destek | bırakınca otomatik yere indirir | hayalet + düzeltme düğmeleri | aynı |
| Araç çubuğu | 6 araç | 12 araç (2 satır veya kaydırmalı) | Serbest + "Usta çekmecesi" |
| Düğme boyutu | 64 dp | 56 dp | 48 dp |
| Bütçe / sağlık | resimli kavanoz | kavanoz + sağlık rozeti | aynı + ayrıntı paneli |

**Kolay Yapı'nın 6 aracı:** Parça kutusu, Boya, Çevir, Sil, Geri al (yinele yalnızca geri alınmış adım varken yanında belirir), Fikir (İlham kartı). Çerçeve düğmeleri araç sayılmaz: Bitir, Geri dön, kademe anahtarı. 320 dp genişlikte yerleşim: alt şeritte 4 (Parça kutusu, Boya, Çevir, Sil), sol üstte Geri al, sağ üstte Fikir.

Kademe düşürme kuralı: Serbest/Usta'da kurulmuş bir yaratım Kolay Yapı'da açılınca hiçbir parça değişmez; serbest konumlu parçalar yerinde kalır, yalnızca **yeni** eylemler Kolay kurallarıyla yapılır.

### 3.4 Araç kataloğu

"Açılma" sütunu: **V** = varsayılan (Atölye L1), **A2/A3/A5** = Atölye seviyesi (plan §3.4), **AR** = Kütüphane araştırması (güç değil imkân açar; ağaç `docs/65`). AR adı -> düğüm: "serbest döndürme" `research.editor.serbest_dondurme_01` (ilk Usta aracı; Usta konumunu açar) · "canlandırma" `research.editor.canlandirma_01` · "hassas araçlar" `research.editor.hassas_01` · "çoğaltma araçları" `research.editor.cogaltma_01` · "modüller" `research.editor.modul_01` · "dairesel simetri" `research.editor.dairesel_simetri_01` · "renk ustalığı" `research.renk.ustalik_01` · "kavisli parçalar" `research.yapi.kavisli_01` · "sihirli parçalar" `research.yapi.sihirli_01`. Açılmamış araç silüet görünür; dokununca açan bina/araştırmanın resmi gösterilir.

| Araç | Kademe | Açılma | Dokunmatik etkileşim | Tek parmak / dokunma alternatifi |
|---|---|---|---|---|
| Parça ekle | K, S, U | V | Parça kutusundan karoya dokun: parça sahneye gelir (Kolay: son seçilinin en uygun boş soketine takılır; Serbest: çalışma düzleminde ekran ortasına, hayalet olarak). Karoyu sürükle: parmakla birlikte sahneye taşınır | dokunmak yeterli |
| Taşı | K, S, U | V | Parçaya dokun (seç) -> sürükle (8 dp + 120 ms, docs/19). Uzun basış (350 ms) = seçmeden al-taşı | "dokun-al, dokun-bırak": seçili parçada "taşı" düğmesi -> hedefe dokun |
| Çevir | K, S, U | V | Düğmeye her dokunuş yaw +90° (Kolay). Serbest: seçili parçanın çevresindeki halkayı sürükle; açı mıknatıs adımına oturur | düğme: +adım / -adım |
| Yatır (tilt) | U | AR "serbest döndürme" | Halkanın üstündeki küp düğmesi: her dokunuş sıradaki duruş (6 duruş); küp hangi yüzün yukarı baktığını gösterir | aynı |
| Yükseklik | S, U | V | Parçanın üstündeki dikey ok tutamacını sürükle; çalışma düzlemi birlikte yükselir; yüzey ve ızgara snap'i dikeyde de çalışır | yukarı/aşağı ok düğmeleri (adım = mıknatıs ızgarası) |
| Ölçek | S, U | V | FREE parçada üç eksen tutamacı (uçlarında küp); sürükle -> 0.25 adım. LIMITED'da tek köşe tutamacı | +/- düğmeleri, eksen seçici |
| Şekil tutamaçları | S, U | V (uzat, eğ, incelt); kalanlar parça ailesiyle gelir | Parça seçiliyken renkli elmas tutamaçlar; her biri bir parametre; sürükleyince adım adım değişir, adımda titreşim | tutamağa dokun -> alt şeritte kademe düğmeleri |
| Boya (renk) | K, S, U | V | Düğme -> palet şeridi; renge dokun -> seçili parçaya uygulanır. Seçim yokken "boya kovası" kipi: dokunulan her parça boyanır | aynı |
| Desen | S, U | V | Boya panelinin ikinci sekmesi; desen karosu -> ölçek ve açı kademeleri | aynı |
| Damlalık | S, U | V | Düğme -> bir parçaya dokun: rengi + deseni fırçaya alınır. Uzun basış: parça türü + şekli de alınır ("bundan bir tane daha") | aynı |
| Resim Tahtası | K, S, U | V | Boyanabilir yüzeyi olan parçada "fırça" düğmesi -> tam ekran tahta (§3.8) | aynı |
| Canlandır | K, S, U | V (dön, sallan, zıpla); kalan 4 davranış AR "canlandırma" | Seçili parçada "yay" düğmesi -> davranış karoları; dokun = tak; ön izleme anında oynar | aynı |
| Sil | K, S, U | V | Seçiliyken çöp düğmesi; veya parçayı alt şeritteki çöp kutusuna sürükle. Parça geri al ile döner (çöp kutusuna gitmez) | aynı |
| Geri al / Yinele | K, S, U | V | Dokun = 1 adım. Basılı tut = son adımların resimli şeridi; bir resme dokun = oraya kadar geri al. Yinele her kademede yalnızca geri alınmış adım varken belirir (HUD alan bütçesi %15) | aynı |
| Fikir (İlham kartı) | K, S, U | V | Düğme -> kart çevrilir (§3.13) | aynı |
| Mıknatıs | S, U | V | Kısa dokunuş: tümü aç/kapa. Uzun basış: ayrıntı (soket, yüzey, kılavuz, ızgara 1 / 1/2 / 1/4, açı 90/45/15/1) | ayrıntı paneli dokunuşla da açılır (çift düğme) |
| Çoğalt | S, U (Kolay'da bağlamsal halkada) | A2 | Seçiliyken düğme: kopya, parmağın kolayca tutacağı 1 hücre ötede hayalet olarak çıkar ve seçili olur | aynı |
| Kopyala / Yapıştır | S, U | A2 | Kopyala -> pano (oturum boyu, yaratımlar arası); yapıştır -> ekran ortasına hayalet | aynı |
| Aynala | S, U | A2 | Seçiliyken düğme -> eksen seç (X / Z / Y piktogramı) -> seçim ayna görüntüsüyle değişir. Basılı tut = aynalı kopya üret | aynı |
| Çoklu seçim | S, U | A3 | "Ekle" kipi düğmesi: dokunulan her parça seçime eklenir/çıkar. Kement: boş alanda uzun basıp sürükle -> serbest çizgi; içindeki parçalar seçilir | "ekle" kipi tek parmak alternatifidir |
| Grupla / Çöz | S, U | A3 | Çoklu seçimde düğme. Gruba dokun = tüm grup; çift dokun = "içine gir" (tek parça seçimi; dışı solar) | grup içine girmek için halkada "içine gir" düğmesi |
| Hizala / Dağıt | S, U | A3 | Çoklu seçimde düğme -> 6 hizalama + 2 dağıtma piktogramı; dokun = uygula | aynı |
| Kilitle | S, U | V | Halkada kilit düğmesi; kilitli parça seçilemez/taşınamaz, soluk kilit rozeti taşır. Kilidi açmak: "kilitliler" listesi veya uzun basış | liste |
| Gizle | S, U | V | Halkada göz düğmesi; gizli parça çizilmez ama bütçede ve destek grafında sayılır. "Hepsini göster" düğmesi her zaman görünür | aynı |
| Şablon | S, U | A3 | Seçimi "şablon olarak sakla" -> parça kutusunun şablon rafı (en çok 40). Şablon = düz kopya (modül değil) | aynı |
| Plan olarak kaydet | K, S, U | V (kaydet), A3 (plan rafı 10), A5 (30) | Bitir akışının parçası; ayrıca menüde "yalnızca kaydet" | aynı |
| Simetri (eksen) | U | A5 | Düğme -> ayna düzlemi seç (X / Z); düzlem sahnede görünür ve sürüklenebilir. Açıkken her ekleme/taşıma/boyama ikizine de uygulanır | aynı |
| Simetri (N'li dairesel) | U | AR "dairesel simetri" | Aynı panelde N = 2..12 kademesi; merkez ekseni sürüklenebilir | N için +/- |
| Hassas itme | U | AR "hassas araçlar" | Seçiliyken ekran köşesinde 6 yönlü ok tablası; her dokunuş 1 U; basılı tut = tekrar | kendisi alternatiftir |
| Dizi çoğalt | U | AR "çoğaltma araçları" | Seçiliyken düğme -> adet (2..24) ve aralık tutamacı; ok tutamacını sürükle = yön ve aralık | adet için +/- |
| Dairesel çoğalt | U | AR "çoğaltma araçları" | Merkez noktası + adet (2..24) + açı aralığı (toplam 15..360) | +/- |
| Yol boyunca çoğalt | U | AR "çoğaltma araçları" | Parmağınla zeminde/çalışma düzleminde çizgi çiz -> çizgi yumuşatılır -> kopyalar eşit aralıkla dizilir (adet 2..24); "yola dön" anahtarı yaw'ı teğete çevirir | dokunarak nokta koy (3..8 nokta) |
| Özel kılavuz | U | AR "hassas araçlar" | Kenar cetvelinden sürükleyerek kılavuz düzlemi çıkar (X, Y veya Z); en çok 8; snap aşama 3'e katılır | kılavuz düğmesi -> eksen -> konum için +/- |
| Modül yap / düzenle | U | AR "modüller" | Çoklu seçimde "modül yap"; modül örneğine çift dokun = modülü düzenle (§3.10) | halkada "düzenle" |
| Kat kesiti | U | AR "hassas araçlar" | Ekran kenarında dikey kaydırıcı; kesme yüksekliğini belirler | +/- |
| Palet yönetimi | U | AR "renk ustalığı" | Boya paneli üçüncü sekme: kayıtlı paletler, "yaratımdaki renkleri palete çek", "renk değiştir" (bir rengi tüm yaratımda başka renge eşle) | aynı |
| Etkileşim noktası ata | S, U | 1.1 (yaşayan eser) | §3.12 | aynı |

Tüm araç düğmeleri basılı tutulunca eylemi küçük ön izleme olarak oynatır (plan §6.1); yazılı ipucu yoktur.

**Kademeli görünüm:** yeni oyuncu yalnızca V araçlarını ve Kolay Yapı'yı görür (6 düğme). Yeni açılan araç, ilgili kademenin çubuğuna tek seferlik "kutudan çıkma" canlandırmasıyla gelir; nokta rozeti tek yerde toplanır (docs/46 UI kuralı).

### 3.5 Seçim modeli ve bağlamsal halka

- Dokunuş seçer; boşluğa dokunuş seçimi bırakır. Üst üste parçalarda aynı noktaya 300 ms'den **sonra** gelen ikinci dokunuş alttakine geçer (seçim döngüsü); 300 ms içindeki ikinci dokunuş "odakla" sayılır (docs/19).
- Seçili parçanın çevresinde **bağlamsal halka** çıkar (düğme 56 dp; Kolay'da 64 dp):

| Kademe | Halkadaki düğmeler (saat yönünde) |
|---|---|
| Kolay | Çevir, Boya, (A2 sonrası) Çoğalt, Sil |
| Serbest | Çevir, Yükseklik, Ölçek, Şekil, Boya, Çoğalt, Kilitle/Gizle (tek düğme, alt menü), Sil |
| Usta | Serbest + Yatır, Modül, Hassas itme |

- Halka, parçanın ekran izdüşümünün dışına yerleşir; ekran kenarına sığmıyorsa yay karşı tarafa kayar. Parmak sürüklerken halka gizlenir.
- Hayalet (henüz onaylanmamış aday) üzerinde yalnızca onay ve iptal düğmeleri ile durum piktogramı görünür.

### 3.6 Şekil tutamaçları

Parçalar reçetedir; tutamaç bir reçete parametresini değiştirir. Parametreler `shape: uint8[<=6]` olarak saklanır; her parçanın `shapeParams` şeması hangi indeksin ne olduğunu söyler. Sonuç her zaman tek pişmiş mesh'tir; çarpışma, ayak izi ve soketler yeni parametreyle reçeteden yeniden türetilir (docs/15 §3.1).

**Parametre sözlüğü**

| Kod | Anlam | Aralık | Adım | Saklanan | Tutamaç görünümü |
|---|---|---|---|---|---|
| L | uzunluk | 4..96 U (0.25..6 hücre) | 4 U | adım sayısı 1..24 | uçta ok-elmas |
| W | genişlik | 4..96 U | 4 U | 1..24 | yanda ok-elmas |
| H | yükseklik | 4..96 U | 4 U | 1..24 | üstte ok-elmas |
| T | kalınlık | 1, 2, 4, 8 U | enum | 0..3 | çift çizgi elmas |
| R | köşe yuvarlaklığı | 0..4 kademe (0 = yalnızca asgari pah, 4 = tam yuvarlak) | 1 | 0..4 | köşede çeyrek daire |
| B | eğme açısı | 0..90° | 15° | 0..6 | ortada yay |
| A | yay açısı | 15..180° (halka ve boru: 15..360°) | 15° | 1..24 | yay ucunda nokta |
| RAD | yarıçap | 8..64 U | 8 U | 1..8 | merkezden çıkan çizgi |
| TP | daralma (üst kesit / alt kesit) | %0, 25, 50, 75, 100 | %25 | 0..4 | üstte içe bakan çift ok |
| HO | delik oranı (iç çap / dış çap) | %0, 25, 50, 75 | %25 | 0..3 | ortada halka |
| SEG | kesit (dilim) açısı | 90, 180, 270, 360° | 90° | 0..3 | pasta dilimi |
| N | adet (basamak, çıta, parmak) | 2..12 | 1 | 2..12 | nokta dizisi |
| S | eğim | 15..60° | 15° | 1..4 | eğik çizgi |
| O | saçak çıkıntısı | 0..8 U | 2 U | 0..4 | kenarda kısa ok |
| AP | tepe kayması | %0, 25, 50 | %25 | 0..2 | tepe noktasında elmas |
| K, K2 | tür (parçaya özgü enum; ikinci enum gerekiyorsa K2) | parçaya göre 2..4 seçenek | - | 0..3 | küçük şekil karoları |
| OP | açıklık konumu | 4 U .. L - OW - 4 U | 4 U | adım | açıklığın ortasında elmas |
| OW | açıklık genişliği | 8..32 U | 4 U | 2..8 | açıklığın kenarında ok |

**Aile başına tutamaçlar** (parça bazında tam liste §3.22)

| Aile | Ölçek sınıfı | Tutamaçlar | Bağımlı kısıt |
|---|---|---|---|
| A İlkel | FREE (eksen ölçeği = "uzat/incelt") | R, TP, HO, SEG, B (panel), AP (kama) | TP ve HO birlikteyken duvar kalınlığı >= 1 U |
| B Kavisli | FREE (tekdüze olmayan ölçek yalnızca yay düzlemine dik eksende) | A, RAD, T | yay uzunluğu (A x RAD) <= 192 U |
| C Duvar | FIXED | L, H, T, OP, OW, K (açıklık biçimi: kare / kemerli / yuvarlak) | OP + OW <= L - 4 U; açıklık yüksekliği <= H - 8 U |
| D Çatı | FIXED | L, W, S, O, K (uç biçimi) | tepe yüksekliği = (W/2) x tan(S) <= 96 U; aşarsa S geri çekilir |
| E Direk ve kiriş | FIXED | H veya L, T (çap: 2, 3, 4, 6, 8 U), K (başlık: yok / yuvarlak / kare) ; kemerde L (açıklık 16..96 U, 8 U adım), H, K (yarım daire / sivri / basık) | kemer ok yüksekliği <= H |
| F Zemin ve platform | FIXED | L, W, T; merdivende H + N; rampada H | basamak yüksekliği H / N: 2..6 U; dışına çıkarsa N en yakın geçerliye çekilir |
| G Açıklık | FIXED | K (2 genişlik: 16 / 32 U), K2 (kanat biçimi) | bağlı olduğu `frame` soketinin boyutuyla eşleşmeli |
| H Çit | FIXED | L, H, N (çıta) | - |
| I Süs | LIMITED veya FIXED | parçaya göre: L, W (tabela, bayrak), RAD + N (tekerlek), H (baca) | - |
| J Sihirli | LIMITED | yok (ipte L) | - |

Kurallar:
- Tutamaç sürüklenirken değer adım adım değişir; her adımda hafif titreşim ve kısa "tık". Geçersiz bileşime izin verilmez: bağımlı parametre **en yakın geçerli değere** çekilir ve çekilen tutamaç bir kez parlar (hata mesajı yok).
- Bir tutamaç sürüklemesi = bırakınca tek komut (§3.20).
- Şekil değişince bağlı parçalar oynamaz. Bağlantısını yitirecek parçalar sürükleme sırasında mor ön izlenir (docs/15 §3.13, vaka 13).
- Kolay Yapı'da tutamaç yoktur; parçalar hazır boylardır. Hazır boy, bir parçanın sabitlenmiş `shape` + `scale` değeridir (`content/editor/easy-presets.json`).
- Asgari pah her zaman korunur (sanat kuralı, docs/35); R = 0 "keskin" değil "en az pah" demektir.

### 3.7 Renk ve desen

- **Palet:** tam palet ilk günden açık (K20). Renk `paletteIndex: uint8` olarak saklanır; palet tanımı docs/35 (plan: 12 ton x 4 değer). Palet dışı renk saklanamaz.
- **Kanal:** her parçanın 1-3 renk kanalı vardır (`colorChannels`); ör. pencereli duvar: duvar, kasa. `colors: [i0, i1, i2]`.
- **Boya paneli:** üstte son 8 renk, altında 12 ton sütunu x 4 değer ızgarası (hücre 48 dp; Kolay'da 12 ton tek satır, değer kendiliğinden orta; hücre 64 dp). Birden çok kanal varsa panelin solunda kanal seçici (parçanın kanal bölgesini gösteren küçük render).
- **Desen** (parametrik; doku üretilmez, palet-atlas gölgelendiricisinde hesaplanır; docs/35):

| Alan | Değerler |
|---|---|
| `type` | `none`, `stripe` (çizgi), `dot` (puan), `check` (kareli), `wave` (dalga) |
| `ch` | desenin uygulandığı kanal (0..2) |
| `color2` | ikinci renk (palet indeksi) |
| `size` | 1..4 (desen periyodu: 2, 4, 8, 16 U) |
| `angle` | 0, 45, 90, 135° |

  Parça başına en çok 1 desen. Desen dünya uzayına değil parçanın yerel uzayına bağlıdır (parça dönünce desen de döner).
- **Kendi paleti:** 8 renkli kayıtlı palet; oyuncu başına en çok 12 palet (Serbest'te varsayılan; çoklu palet ve toplu renk eşleme Usta "palet yönetimi").
- **Damlalık:** §3.4.
- **Kaplamalar:** Laboratuvar'ın (1.0, yüzey efektleri) ve Sanat Stüdyosu'nun (1.1) açtığı malzeme görünümleri (mat kil, cilalı, ahşap damar, örgü) `finish: uint8` olarak parçaya uygulanır; liste docs/13 ve docs/35.

### 3.8 Resim Tahtası

Parmakla çizim; sonuç bayrak, tabela, tablo, halı, panel yüzü veya tişört baskısı olur (karakter tarafı docs/13).

**Veri biçimi (`Paint`)**

| Alan | Tip | Açıklama |
|---|---|---|
| `id` | kısa kimlik | oyuncu durumunda benzersiz |
| `w`, `h` | 64, 64 | sabit |
| `pal` | `uint8[1..15]` | bu çizimde kullanılan palet indeksleri (yerel palet) |
| `px` | bayt dizisi | 4096 piksel, piksel başına 4 bit yerel indeks (0 = saydam, 1..15 = `pal[i-1]`); satır-öncelikli; RLE (`[uzunluk, değer]` çiftleri) + deflate |
| `sym` | 0..3 | çizerken kullanılan simetri (yalnızca yeniden düzenleme kolaylığı) |
| `hash` | 8 bayt | içerik karması; aynı çizim tek kez saklanır |

Boyut: ham 2048 bayt; tipik çocuk çizimi RLE + deflate sonrası 150-600 bayt (plan: "birkaç yüz bayt"). Üst sınır 2.5 KB; aşan çizim kaydedilir (reddedilmez) ama plan koduna girerken kod boyutunu büyütür (§3.18).

**Araçlar**

| Araç | Ayrıntı |
|---|---|
| Fırça | yuvarlak, 3 kalınlık: 3 / 5 / 9 piksel (Kolay'da 5 ve 9). Çizgi, parmak örnekleri arasında Bresenham ile doldurulur (boşluk kalmaz); birleştirilmiş işaretçi olayları kullanılır (docs/19) |
| Silgi | fırçanın saydam hali, aynı 3 kalınlık |
| Kova | 4 komşuluklu taşma dolgusu |
| Damga | 24 hazır şekil (daire, yıldız, kalp, üçgen, damla, yaprak ...) + amblem piktogramları; 3 boy; dokunulan yere basılır |
| Simetri | yok / dikey ayna / yatay ayna / 4'lü |
| Renk | tam palet; bir çizimde en çok 15 renk. 16. renk seçilince en az kullanılan rengin karosu parlar ve "bunu değiştir" önerilir |
| Geri al / yinele | tahta içi, 30 vuruş; tahtadan çıkınca editöre **tek** komut yazılır |
| Temizle | onay ister (çöp kutusu canlandırması), geri alınabilir |

**Tuval:** ekranda kare, kenar >= 288 dp (piksel başına >= 4.5 dp); piksel ızgarası çizilmez, çizim hafif yumuşatılarak gösterilir (nasıl: docs/35). Yüzey kare değilse (bayrak 3:2) tuvalin kullanılmayan şeritleri soluk maskelenir.

**Sınırlar:** oyuncu başına 200 çizim; yaratım başına en çok 8 farklı çizim (pişirmede tek 256x256 atlasa paketlenir). Çizim silme çöp kutusuna gider.

**Güvenlik notu:** çizim serbest görsel UGC'dir (harf çizilebilir). 1.0'da cihazdan yalnızca ebeveyn kapısı arkasındaki dışa aktarma / plan kodu / foto ile çıkar (docs/33).

### 3.9 Canlandır

Parçaya veya gruba hazır davranış takılır. Davranışın takıldığı birim **hareket düğümü**dür; düğümdeki tüm parçalar tek rijit birim olarak pişer.

| Davranış | Parametreler | Varsayılan | Sınır |
|---|---|---|---|
| `spin` (dön) | eksen (yerel X/Y/Z), hız (yavaş 20 / orta 60 / hızlı 180 °/sn), yön | Y, orta | pivot: `axle`-`hub` soketi varsa o, yoksa düğüm merkezi |
| `sway` (sallan) | eksen, genlik (5 / 15 / 30°), tempo (0.25 / 0.5 / 1 Hz) | Z, 15°, 0.5 Hz | pivot: düğümün tabanı veya `hook` soketi (asılıysa üstten) |
| `bounce` (zıpla) | yükseklik (2 / 4 / 8 U), tempo (0.5 / 1 / 2 Hz) | 4 U, 1 Hz | squash-stretch %10; yalnızca +Y |
| `blink` (yanıp sön) | kip (sabit ışık / yavaş nabız 0.5 Hz / nabız 1 Hz), renk kanalı | yavaş nabız | üst frekans 1 Hz (ışığa duyarlılık); gece ışık bütçesine girer (docs/37) |
| `sound` (ses çıkar) | ses (12'lik kütüphane: çan, düdük, davul, su, kuş ...), tetik: dokununca | çan | sürekli döngü yok; ses <= 2 sn; ada genelinde aynı anda 4 yaratım sesi |
| `toggle` (dokununca aç/kapa) | hareket türü (menteşe 90° / kaydır 1 hücre / kalk 1 hücre), eksen | menteşe | iki durum; durum kayda girmez (her açılışta kapalı başlar); geçiş 0.3 sn |
| `emit` (parçacık saç) | tür (konfeti, parıltı, duman, baloncuk, yaprak), hız (az / orta) | parıltı | yayıcı başına <= 12 canlı parçacık; toplam bütçe docs/37 |

**Tetikleyiciler (1.0):** `always` (hep) ve `tap` (dokununca; adada karakter veya oyuncu dokunuşu). `sound` ve `toggle` yalnızca `tap`. Kural blokları (gece olunca, biri yaklaşınca) 1.1-1.2.

**Sınırlar ve kurallar**
- Yaratım başına en çok **8 hareket düğümü** (plan). Bir düğüme en çok 2 davranış (ör. dön + parçacık).
- Hareket düğümü içinde hareket düğümü yok (1.0).
- Destek grafı, çarpışma ve ayak izi **durağan poz** üzerinden hesaplanır; hareketin süpürdüğü hacim çakışmaya girmez (görsel iç içe geçme kabul edilir).
- `visualBounds`, hareketin süpürdüğü hacmi kapsayacak şekilde genişletilir (ayıklama ve soluklaştırma için).
- Animasyon zamanı kayıtta tutulmaz; oyun saatinden türetilir (deterministik). Uzak temsilde (docs/37) animasyon durur.
- "Azaltılmış hareket" ayarı: `spin` ve `sway` hızı 1/4'e iner, `bounce` ve `emit` kapanır, `blink` sabit ışığa döner.
- Ön izleme editörde anında oynar; "durdur" düğmesi tüm hareketleri dondurur (düzenleme kolaylığı).

### 3.10 İç içe modüller

Bir yaratım başka bir yaratımın parçası olabilir (pencere modülü -> ev -> sokak).

| Kural | Değer |
|---|---|
| Modül nedir | `kind: "module"` işaretli `Creation`; kendi parça listesi, grafı, pişmiş mesh'i vardır |
| Örnek | Üst yaratımdaki `parts[]` girişi: `{ module: creationId, rev, pos, rot }`. Ölçek FIXED, tilt 0, yaw 1° |
| İç içe derinlik | en çok 3 (sokak -> ev -> pencere) |
| Döngü | yasak; "modül yap" ve "yapıştır" anında bağımlılık grafında DFS ile denetlenir |
| Dış soketler | Modülün boş soketlerinden en çok 16'sı `exported` işaretlenir; üst yaratımda modül bu soketlerle takılır |
| Çarpışma | Modülün pişirmede üretilen <= 4 kutusu (docs/15) |
| Destek grafında | Modül örneği tek düğümdür |
| Bütçe | §3.15: düğüm olarak 1, açılmış parça olarak iç parça sayısı |
| Renk geçersiz kılma | Örnek başına en çok 3 "renk eşleme" (`remap: [[eski, yeni], ...]`): aynı pencere modülü farklı renkte kullanılabilir; ayrı pişirme gerektirmez (palet kaydırma örnek özniteliğidir) |
| Güncelleme | Modül düzenlenip Bitir'e basılınca kullanan yaratımlar listelenir (küçük resimleriyle). Seçenek: "hepsini güncelle" / "yalnızca seçtiklerimi" / "hiçbirini" (eski `rev` kalır). Varsayılan: hepsini güncelle. Güncellenen üst yaratımlar yeniden doğrulanır; desteksiz kalan olursa o üst yaratım eski `rev`de bırakılır ve rozetle işaretlenir |
| Silme | Kullanılan modül silinemez; seçenek "kullananlara göm" (örnekler düz parçalara açılır, bütçe yetiyorsa) |
| Render | Aynı modülün örnekleri instanced; üst yaratımın pişmiş mesh'ine **gömülmez** |
| Plan | Plan, kullandığı modüllerin kaynağını içinde taşır (kendi kendine yeter; §3.18) |

Editörde: modül örneğine çift dokun (veya halkada "düzenle") -> `session.kind = module`; üst yaratım soluk hayalet olarak çevrede görünür; "geri dön" üst yaratıma döndürür. Modül içindeki düzenleme ayrı geri al yığınıdır.

### 3.11 Aç ve değiştir

Katalog nesnesinin tanımında `sourcePlan` varsa (yapı parçalarından kurulu olanlar; hedef: 180 dekorun en az yarısı, docs/16) nesnede "aç" düğmesi görünür.

1. "Aç" -> `sourcePlan` kopyalanır, `session.kind = remix` ile editör açılır. Özgün katalog nesnesi değişmez.
2. Oyuncu söker, değiştirir, boyar.
3. "Bitir" -> yeni `Creation` (`derivedFrom: assetId`). Ad/amblem önerisi özgün nesnenin amblemidir; değiştirilebilir.
4. Özgün nesnenin etkileşim noktaları kopyaya öneri olarak gelir (§3.12); parçaları silinmişse öneri düşer.
5. Maliyet: §3.1 kuralı (özel parçalar + özgün nesnenin tarifinde olup kopyada kalan özel parçalar). Özgün nesnenin tarifi açık olmalıdır; açık değilse "aç" düğmesi silüettir.
6. Ada Defteri'nde yaratım sayfasına girer; koleksiyon sayfasındaki özgün nesnenin yerine **geçmez**.

Hazır nesne hem ürün hem derstir: `sourcePlan`lı nesnelerin parça sayısı <= 40 tutulur ki Atölye L1 bütçesinde açılabilsin (içerik doğrulayıcı kuralı).

### 3.12 Yaşayan eser (etkileşim noktası atama; 1.1)

Yaratıma oturma, ışık ve ses noktası atanır (1.1); sakinler ve hayvanlar bunları kullanır (docs/20, docs/21).

| Nokta türü | Atama | Koşul |
|---|---|---|
| `sit` (otur) | "Otur" düğmesi -> düz üst yüzeylere dokun; karakter silüeti oraya oturur | yüzey yüksekliği 4..12 U, alan >= 8x8 U, üstünde 16 U boşluk; önünde 1 boş yaklaşma hücresi |
| `light` (ışık) | `blink` davranışı olan parça kendiliğinden ışık noktasıdır | gece ışık bütçesi |
| `sound` (ses) | `sound` davranışı olan parça | - |
| `look` (bak) | kendiliğinden: her yaratımın önünde 1 "hayranlıkla bak" noktası | yaklaşma hücresi boş |

Yaratım başına en çok 4 atanmış nokta. Noktası olan yaratım adada `solid` sınıfına girer (docs/15 §3.6) ve BLOCKED denetimine katılır. Atama yapılmazsa yaratım yalnızca dekordur; eksiklik bildirilmez.

### 3.13 İlham kartları

Resimli, puansız fikir kartları. **Ad çakışması uyarısı:** "İlham kartı" İlham birimiyle ilgisizdir; kart çekmek İlham harcamaz, tamamlamak İlham vermez.

| Tür | Örnek | Üretim |
|---|---|---|
| Konu | "bir köprü", "bir kuş evi" | 40 sabit kart (`content/editor/cards.json`), her biri tek piktogram sahnesi |
| Üstünlük | "en yüksek kule", "en uzun köprü", "en renkli şey" | 12 sabit kart; ölçüm yok, karşılaştırma yok |
| Rastgele üçlü | "kırmızı + tekerlek + kuş" | 3 liste: renk (12 ton) x parça (24 piktogram) x konu (24 piktogram); tohumlu rastgele; çekirdek RNG enjekte edilir |

- "Fikir" düğmesi kartı çevirir; "başka kart" sınırsızdır ve bedelsizdir. Aynı kart art arda gelmez (son 5 kart dışlanır).
- Kart seçilince editörün köşesinde küçük rozet olarak durur; oyuncuyu hiçbir şeye zorlamaz, doğrulama yapılmaz.
- Bitir'de "bu kart için yaptım" seçeneği (kart rozetine tek dokunuş): kart, yaratımın küçük resmiyle birlikte Ada Defteri'nin İlham sayfasına **yapışır**. Aynı karta birden çok yaratım yapışabilir.
- Doğru cevap, süre, puan, ek ödül yok. CP yalnızca "yaratım tamamlama"nın kendi kuralından gelir (docs/06 §3.6, docs/27).
- Haftalık yaratıcı tema (plan §3.11) bir İlham kartı olarak sunulur; tek farkı Meydan panosunda da görünmesidir.

### 3.14 Adlandırma ve amblem

Bitir akışının son adımı; atlanabilir (atlayınca otomatik amblem kalır).

**Amblem (yazısız ad)**
- 3 piktogram + zemin rengi. Sözlük: 96 piktogram, 8 kategori x 12 (doğa, su, gök, yapı, hayvan, yiyecek, oyun, duygu); ikon sözlüğü docs/35 §3.14.
- Seçici: üç boş yuva + kategori şeridi; dokun = sıradaki yuvaya koy; yuvaya dokun = boşalt.
- Otomatik öneri: yaratımın baskın rengi zemin olur; en çok kullanılan parça ailesine ve yapışan İlham kartına göre 3 piktogram önerilir. Çocuk hiçbir şey seçmeden onaylayabilir.
- Seçenek: amblem yerine bir Resim Tahtası çizimi (`emblem.paintId`).
- Amblem her yerde adın yerine geçebilir: plaka, Ada Defteri, plan rafı, paylaşım kartı.

**Yazılı ad (isteğe bağlı)**
- En çok 24 grafem (bayt değil; plan §5.5). Baş/son boşluk kırpılır; art arda boşluk teke iner; satır sonu yok.
- Yerel filtre (docs/33): geçerse `nameStatus: "local_ok"`. Geçmezse ad **kaydedilmez**, alan nazikçe sallanır, amblem kalır; hata metni yok (piktogram: kalemin üstünde el).
- Çocuk Modu (varsayılan durum; ebeveyn kapısından gevşetilmedikçe): serbest metin yok; **kelime seçici** (sıfat listesi + isim listesi; docs/33).
- Aranabilir: plan rafı ve Ada Defteri araması ad + amblem piktogram etiketleri üzerinde (docs/45 normalizasyon).
- Yerelleştirme: oyuncu adı çevrilmez; otomatik üretilen yer tutucu ad (`creation.default_name` + sıra) dil paketinden gelir.

**Plaka:** onayda plaka yaratımın tabanına "çakılır" (vay anı 6); plaka adada gösterilsin/gizlensin ayarı yaratım başınadır.

### 3.15 Bütçeler

| Bütçe | Değer | Kaynak |
|---|---|---|
| Parça (düğüm) sayısı | Atölye L1 40, L2 80, L3 80, L4 120, L5 150; v1.2 300 | plan (G0'da kapatıldı: L1 40 / L2 80 / L3 80 / L4 120 / L5 150) |
| Açılmış parça (modüller açılınca) | düğüm bütçesinin 4 katı (L5: 600) | öneri |
| Boyut kutusu | 8x8x12 hücre; Usta İşi 16x16x20 (2.0) | plan |
| Hareket düğümü | 8 | plan |
| Modül derinliği | 3 | öneri |
| Farklı çizim | 8 / yaratım | öneri |
| Etkileşim noktası | 4 / yaratım (1.1, yaşayan eser) | öneri |
| Pişmiş üçgen (LOD0) | 12.000 (L5 bütçesinde); bütçeyle orantılı: 80 x parça bütçesi | öneri; docs/37 ile doğrulanır |
| Yerel plan yuvası | 200 (paraya bağlı değil) | plan §4.11 |
| Plan rafı (hızlı erişim) | L3 10, L5 30 | plan §3.4 |
| Taslak | 8 (Serbest Atölye) + her yaratımın 1 otomatik taslağı | öneri |
| Şablon | 40 | öneri |

**Ada tarafı:** her pişmiş yaratımın `cost`u (Detay Puanı) pişirmede hesaplanır: `cost = ceil(LOD0 üçgen / 400) + 2 x çizim çağrısı sayısı + 3 x hareket düğümü` (öneri; docs/37 sentetik ada koşusuyla ayarlanır). Ada bütçesi ve göstergesi docs/08.

**Gösterim:** parça bütçesi, araç çubuğunun yanında dolan kavanoz; içindeki küçük bloklar parça sayısıdır. %90'da kavanoz sarıya döner ve hafifçe sallanır (WARNING `BUDGET_90`). %100'de yeni parça hayaleti kavanoza "sığmaz" canlandırması oynar; ekleme komutu reddedilir, başka hiçbir şey engellenmez. Atölye yükseltilebiliyorsa kavanozun yanında "daha büyük kavanoz" silüeti görünür (dokununca Atölye yükseltme ön izlemesi).

Bütçe aşımı olan **içe aktarılmış** plan: kaydedilir, açılır, düzenlenir; yalnızca yeni parça eklenemez ve Bitir için parça azaltmak gerekir (veya Atölye yükseltilir).

### 3.16 Yaratım Sağlığı

Araç çubuğundaki tek rozet: yeşil yaprak veya sarı yaprak. Kırmızı yoktur; "kötü" denmez; puan yoktur. Dokununca resimli ayrıntı paneli açılır; her satırın tek dokunuş düzeltmesi vardır.

| Ölçüt | Sarı koşulu | Düzeltme |
|---|---|---|
| Parça sayısı | >= bütçenin %90'ı | "birleştirilebilecekleri göster": aynı renkte, aynı düzlemde bitişik ilkel çiftlerini vurgular; oyuncu isterse tek parçaya (şekil tutamacıyla uzatılmış) çevirir |
| Desteksiz parça | >= 1 yetim | docs/15 §3.8.4 düğmeleri |
| Aynı yerde kopya | birebir aynı dönüşümde >= 2 parça | fazlasını sil |
| Eş düzlemli yüz (z-fight riski) | iki parçanın yüzleri aynı düzlemde, zıt olmayan normallerle örtüşüyor ve renkleri farklı | "1 birim ötele": parçalardan küçüğünü normal yönünde 1 U kaydırır |
| Aşırı iç içe geçme | bir parçanın hacminin >= %90'ı başka parçaların içinde | "gizli parçaları göster": bunları vurgular; sil önerisi |
| Karmaşıklık | tahmini LOD0 üçgen >= bütçenin %90'ı | en pahalı 3 parçayı vurgular (çoğunlukla R = 4 veya çok basamaklı merdiven); "sadeleştir": R'yi 1 düşürür |
| Boyut | bir parça boyut kutusuna 1 hücreden yakın | yalnızca bilgi |

Kurallar: tarama artımlıdır (değişen parçanın komşuları). Rozet en fazla 1 sn'de bir renk değiştirir (titreme yok). Sarı rozet Bitir'i **engellemez**; yalnızca desteksiz parça engeller (o da sağlık değil doğrulama kuralıdır).

### 3.17 Bitir akışı ve pişirme

#### 3.17.1 Bitir akışı

```
1. Ön koşul: >= 1 parça; yetim parça yok; parça ve açılmış parça bütçesi içinde.
   Sağlanmıyorsa Bitir düğmesi uyur; dokununca engelin piktogramı oynar ve kamera engele odaklanır.
2. Adlandırma/amblem (§3.14) — atlanabilir.
3. Komut: creation.commit -> Creation kaydı (yeni rev), taslak kapanır.
4. Pişirme işi worker'a gönderilir; ekranda "kutudan çıkma" kutlaması (2-4 sn, atlanabilir).
5. Pişirme bitince: küçük resim + plan rafına giriş + adada yerleştirme hayaleti (veya Serbest Atölye'den geldiyse maliyet ekranı).
6. Pişirme kutlamadan geç biterse: yaratım adaya yumuşak kutu silüetiyle konur, mesh gelince yerinde değişir.
```

**Adada kopyası olan yaratım düzenlendiyse:** yeni `rev` için her kopya docs/15 doğrulayıcısından geçer. Hepsi geçerliyse hepsi güncellenir. Bazıları geçersizse (ayak izi büyüdü) resimli seçim çıkar: "sığmayanlar eski halinde kalsın" (varsayılan; o kopyalar eski `rev`e bağlı kalır) veya "sığmayanları sakla" (envantere). Hiçbir kopya sessizce taşınmaz veya silinmez.

#### 3.17.2 Pişirme algoritması

Worker'da, deterministik (aynı girdi -> bayt-eşit çıktı). Girdi: parça listesi (modüller ayrı pişirilir ve referansla girer), içerik sürümü, `bakerVersion`.

| # | Adım | Ayrıntı |
|---|---|---|
| 1 | Önbellek | `bakedHash = hash(kanonik kaynak + kullanılan varlıkların assetVer'leri + bakerVersion)`. Diskte varsa pişirme atlanır |
| 2 | Parça geometrisi | Her parça için reçete `(shape, scale)` ile çağrılır -> LOD0 ve LOD1 mesh (parça geometri önbelleği: anahtar `assetId, assetVer, shape, scale`). Ölçek reçete parametresidir (pah gerilmez) |
| 3 | Dönüştür | Parça dönüşümü uygulanır (render tarafı kayan nokta kullanabilir; köşeler adım 8'de nicemlenir) |
| 4 | Kümele | Küme anahtarı = (hareket düğümü kimliği veya `static`) x (materyal sınıfı: opak / ışıklı / saydam). Modül örnekleri kümeye girmez |
| 5 | Soket kapağı ayıklama | Birleşmiş soket çiftlerinde, reçetenin `capFace` etiketli yüzleri iki taraf da tam örtüşüyorsa atılır (ucuz ve kesin) |
| 6 | Gömülü yüz ayıklama | Statik küme için 2 U çözünürlüklü doluluk vokseli (64 x 64 x 96) parçaların çarpışma kutularından doldurulur. Her üçgen için: ağırlık merkezinden 1 U dışarı itilmiş noktadan 26 yöne ışın; hepsi dolu voksele çarpıyorsa üçgen atılır. Tutucudur (şüphede tutar). Hareket düğümlerine komşu yüzler atılmaz |
| 7 | Eş düzlem çözümü | Kalan eş düzlemli örtüşen yüz çiftlerinde, düşük parça indeksli yüz kazanır; diğeri normal yönünde 1/8 U içeri çekilir (deterministik; görsel sıçrama yok) |
| 8 | Kaynak ve nicemleme | Köşeler 1/8 U ızgarasına oturtulur, aynı konum + normal + renk öznitelikli köşeler kaynatılır. Konum int16, normal oktahedral 2 bayt, palet UV 2 bayt, desen özniteliği 4 bayt, çizim UV 2 bayt |
| 9 | Çizim atlası | Kullanılan çizimler (<= 8) 256x256 atlasa paketlenir (palet indeksli) |
| 10 | LOD1 | Parçaların LOD1 reçeteleriyle adım 3-8 tekrarlanır; ek olarak sınır küresi yarıçapı < 3 U olan parçalar atılır; hedef <= LOD0 üçgeninin %25'i. Hareket düğümleri LOD1'de statik kümeye gömülür (uzakta animasyon yok) |
| 11 | Gölge vekili | Doluluk vokseli 8 U'ya indirgenir, açgözlü kutu birleştirme ile <= 24 kutu (<= 288 üçgen). Min cihazda leke gölge: ayak izi elipsi + yükseklik |
| 12 | Uzay türetme | Ayak izi = parça ayak izlerinin birleşimi (hücreye yukarı yuvarlanır). Çarpışma: doluluk vokselinden açgözlü <= 4 AABB (tutucu üst küme). `visualBounds`, `height`, `surfaces[]` (düz üst yüzeyler, alan >= 1 hücre), `overlapClass` (docs/15 §3.6), `cost` |
| 13 | Küçük resim | Ana iş parçacığında başsız render, 256 px, sabit ışık/açı (docs/48) |
| 14 | Yaz | Önbelleğe `bakedHash` anahtarıyla; LRU disk kotası docs/38 |

Sonuç: adada yaratım = statik opak küme 1 çizim çağrısı (+1 ışıklı/saydam varsa) + hareket düğümü başına 1 + farklı modül başına 1 (instanced). Aynı yaratımın kopyaları instanced.

| Ölçüm | Hedef (min cihaz, worker) |
|---|---|
| 40 parça | <= 150 ms |
| 150 parça | <= 600 ms |
| 300 parça (v1.2) | <= 1.500 ms |
| Ana iş parçacığı takılması | 0 (yalnızca transfer edilebilir tampon devri) |
| Worker tepe belleği | <= 48 MB |

Pişmiş mesh **kayıt dosyasında tutulmaz**; kaynak her zaman saklanır (plan §4.9). Önbellek yoksa (yeni cihaz, boşaltma) yaratım ilk görünüşte tembel pişer; o ana kadar kutu silüeti görünür.

### 3.18 Plan: kaydet, yeniden kur, plan kodu

#### 3.18.1 Plan nedir

Plan, bir `Creation`ın taşınabilir, kendi kendine yeten anlık görüntüsüdür. Yerelde 200 yuva; rafta (Kur sayfasında hızlı erişim) L3'te 10, L5'te 30 plan sabitlenebilir.

| Eylem | Davranış |
|---|---|
| Kaydet | Bitir her zaman plan üretir; ayrıca "yalnızca kaydet" (taslağı plan olarak) |
| Yeniden kur | Plana dokun -> adada hayalet -> onay. Maliyet §3.1. Vay anı 16 |
| Çoğalt | Planın kopyası yeni `Creation` olur (bağımsız düzenlenir) |
| Favori | Yıldız değil "iğne" piktogramı; rafa sabitler |
| Sil | Çöp kutusuna (§3.21). Adadaki kopyalar etkilenmez (kaynakları `Creation` kaydındadır) |
| Paylaş | Plan kodu (§3.18.3); ebeveyn kapısı arkasında |

#### 3.18.2 Plan biçimi

Kanonik yapı (mantıksal alanlar; tam şema docs/47):

```
Blueprint {
  formatVer   : 1
  contentVer  : "1.0.0"            // üretildiği içerik sürümü
  name        : string | null       // <= 24 grafem; filtreden geçmediyse null
  emblem      : { icons:[a,b,c], bg } | { paintIdx }
  assets      : [ [assetId, assetVer], ... ]      // yerel tablo; parçalar indeksle başvurur
  parts       : [ Part, ... ]
  modules     : [ Blueprint-gövdesi, ... ]        // gömülü modül kaynakları (ad/amblem hariç)
  paints      : [ Paint, ... ]
  motion      : [ { node, parts:[i..], behaviors:[...] } ]
  points      : [ { kind, part, pos } ]           // etkileşim noktaları
  graph       : [ [a, sa, b, sb], ... ]           // yalnızca soket kenarları
  budget      : { parts, flatParts, tris }
  derivedFrom : assetId | null
  hash        : 16 bayt
}
Part = [ assetIdx | -(modülIdx+1), x, y, z, yaw, tilt, qx, qy, qz, shape[], colors[], pattern|0, finish, paintIdx|-1, group, flags ]
```

- **Kodlama:** alan adları yok; konumlu MessagePack dizileri. Parçalar kanonik sırada (y, z, x, assetIdx artan) -> aynı yaratım aynı baytları üretir. Ardından deflate (düzey 9).
- **Boyut:** parça başına ham ~18-24 bayt. 150 düz parça: ham ~3.2 KB, deflate sonrası ~1.6-2.6 KB. Her çizim +150-600 bayt. Planın "150 parça yaklaşık 2-4 KB" hedefi çizimsiz ve az çizimli planlarda tutar.
- **`thumb`:** yerel plan kaydında küçük resim önbellek dosyasına başvurudur; **plan koduna girmez**, içe aktaran cihaz yeniden üretir (256 px PNG tek başına 10 KB'ı aşar).
- **`hash`:** kanonik baytların SHA-256'sının ilk 16 baytı. Amaç tekilleştirme ve bozulma tespiti; güvenlik imzası değildir (1.0'da sunucu yok).
- **`flags` bitleri:** 0 kilitli, 1 gizli, 2 plaka gizli. Kilit/gizli editör durumudur; paylaşılan kodda sıfırlanır.

#### 3.18.3 Çevrimdışı plan kodu

Zarf: `"MNK1"` (4 bayt sihir) + `formatVer` (1) + bayraklar (1) + sıkıştırılmış gövde + CRC32 (4).

| Taşıyıcı | Koşul | Biçim |
|---|---|---|
| QR | zarf <= 2.200 bayt | tek QR, ikili kip, hata düzeltme M. Ekranda >= 240 dp kenar. Yalnızca gösterilir; QR okuma ve kamera izni 1.0'da yok (içe aktarma metin kodu veya dosya ile) |
| Metin kodu | her boyut | `MINIK1-` + base64url. Elle yazmak için değil kopyala-yapıştır içindir |
| Dosya | her boyut | `.minikplan` (zarfın kendisi), sistem paylaşım sayfasıyla |

Zarf 2.200 baytı aşarsa QR seçeneği soluklaşır ve dosya/metin önerilir (çoklu QR 1.0'da yok).

**Çocuk koruması:** dışa ve içe aktarma ebeveyn kapısı arkasındadır (plan §5.4). Çocuğun gördüğü arayüzde yalnızca "plan rafı" vardır.

**İçe aktarma doğrulaması (sırayla; ilk hatada durur, kısmi yükleme yok):**

| # | Denetim | Hata sonucu |
|---|---|---|
| 1 | Boyut: zarf <= 64 KB | reddet |
| 2 | Sihir + CRC32 | reddet (bozuk kod piktogramı) |
| 3 | `formatVer`: bilinen mi; yeniyse "oyunu güncelle" | reddet, güncelleme piktogramı |
| 4 | Açma: çıktı <= 512 KB (sıkıştırma bombası koruması) | reddet |
| 5 | MessagePack: derinlik <= 8, dizi uzunluğu <= 4.096, dize <= 64 bayt | reddet |
| 6 | Şema (Zod) + docs/15 adım 0 (tamsayı, aralık, adım) | reddet |
| 7 | Varlık çözümü: aynı sürüm -> `remap` -> miras mesh -> gri yer tutucu (§3.19) | yer tutucu ile devam |
| 8 | Mutlak tavanlar: parça <= 300, açılmış <= 1.200, modül derinliği <= 3, çizim <= 8, hareket <= 8, boyut kutusu | reddet |
| 9 | Ad: yerel filtre; geçmezse ad düşürülür, amblem kalır | devam |
| 10 | Graf yeniden kurulur, destek doğrulanır; yetim varsa plan "taslak" olarak girer | devam |
| 11 | `hash` yeniden hesaplanır; aynı plan zaten varsa "bu sende var" | mevcut plana git |
| 12 | Yuva: 200 doluysa en eski **sabitlenmemiş** planı silmeyi önermez; "yer aç" ekranı | beklet |

Kurmak için: parçaların tarifleri oyuncuda açık olmalı; eksikler resimli listelenir ("3 parça eksik" + açan bina/araştırmanın resmi). Oyuncunun Atölye bütçesini aşan plan kaydedilir ama kurulamaz; kavanoz silüeti hangi Atölye seviyesinin gerektiğini gösterir. Bedelsiz temel parçalar her zaman açıktır, bu yüzden yalnızca temel parçalı planlar herkes tarafından kurulabilir.

### 3.19 Geriye uyum

- Varlık kimlikleri asla yeniden kullanılmaz ve silinmez. Kaldırılan varlık `deprecated` olur; `remapTo: { assetId, shape?, scale?, offset?, yaw? }` yerine geçeni ve dönüşümü verir.
- **Yükleyici sırası** (her parça için): (1) aynı `assetId` + aynı `assetVer` -> doğrudan. (2) aynı `assetId`, yeni `assetVer` -> varlığın `verMigrations[]` zinciri şekil parametrelerini çevirir. (3) `deprecated` + `remapTo` -> yerine geçen (zincir en çok 4 adım; döngü içerik doğrulayıcıda hata). (4) **miras mesh**: kaldırılan varlığın son reçetesi `content/legacy/` altında kalır; görünüm birebir korunur, parça düzenlenemez (taşınır, silinir). (5) gri yumuşak kutu yer tutucu + "miras parça" rozeti (piktogram: saat içinde blok).
- Sessiz silme yok: 4 ve 5. adıma düşen her parça planın "miras" sayacına yazılır; editörde rozetlenir.
- `formatVer` artarsa `blueprintMigrations[n -> n+1]` saf fonksiyon zinciri; her sürümden altın plan dosyaları CI'da sonsuza dek saklanır ve her derlemede yüklenir (docs/49).
- Soket tanımı değişen varlıkta eski soket kenarı düşerse: docs/15 §3.13 vaka 17 (adadaki pişmiş kopyaya dokunulmaz).
- Reçete değişikliği pişmiş görünümü değiştirir (`assetVer` artar -> `bakedHash` değişir -> yeniden pişer). Görünümü belirgin değiştiren reçete düzeltmesi yeni `assetId` ile yapılır, eskisi `deprecated` + miras mesh olur (kural docs/48).

### 3.20 Geri al / yinele ve komut gruplama

**Yığınlar**

| Yığın | Derinlik | Kalıcılık |
|---|---|---|
| Ada (yerleştirme modu) | 100 adım / oturum | uygulama kapanınca son 20 |
| Editör (açık yaratım başına) | 200 adım | taslakla birlikte son 20 |
| Modül düzenleme | 200 adım, ayrı | modül taslağıyla son 20 |
| Resim Tahtası | 30 vuruş | tahta kapanınca tek komuta iner |

Mod değişse de yığın korunur (plan §4.10). G0'da kapatıldı: geri al oturumda 100, editörde 200 adımdır ("sınırsız" değil); uygulama kapanınca son 20 adım saklanır. Bu derinlikler oyuncuya **kısıt olarak hissettirilmez**: sayaç gösterilmez, en eski adım sessizce düşer.

**Editör komutları** (`creation.*`): `part.add`, `part.remove`, `part.transform`, `part.setShape`, `part.setScale`, `part.setColor`, `part.setPattern`, `part.setFinish`, `part.setPaint`, `part.setFlags`, `group.make`, `group.dissolve`, `module.make`, `module.embed`, `motion.set`, `motion.clear`, `point.set`, `point.clear`, `meta.rename`, `meta.setEmblem`. Ada tarafında: `creation.commit`, `creation.delete`, `plan.delete`, `plan.import`.

**Gruplama kuralı: bir kullanıcı jesti = bir bileşik komut.**

| Jest | Bileşik komutun içeriği | Geri al sonucu |
|---|---|---|
| Sürükle-bırak (1 veya 20 parça) | N x `part.transform` | hepsi eski yerine |
| Tutamaç sürükleme (şekil/ölçek/yükseklik/döndürme) | bırakma anındaki tek `setShape`/`setScale`/`transform`; ara değerler yazılmaz | sürükleme öncesi değer |
| Çoğalt, aynalı kopya | N x `part.add` | kopyalar gider |
| Dizi / dairesel / yol çoğaltma | tüm kopyalar | tüm dizi gider |
| Simetri açıkken eylem | özgün + ikiz(ler) | hepsi birlikte |
| Çoklu seçime boya | N x `setColor` | hepsi eski renk |
| Boya kovası kipi | her dokunuş ayrı komut | tek parça |
| Grup sil | N x `part.remove` + `group.dissolve` | grup geri gelir |
| Düzeltme düğmesi (yere indir, destek ekle) | ilgili tüm değişiklikler | düzeltme öncesi |
| Resim Tahtası oturumu | tek `part.setPaint` (+ yeni `Paint` kaydı) | önceki çizim |
| Hassas itme | aynı seçimde 600 ms içindeki ardışık itmeler birleşir | itme dizisi öncesi |
| Renk eşleme (palet yönetimi) | tüm etkilenen parçalar | eski renkler |
| Modül güncelleme yayılımı | tüm üst yaratımların `rev` değişimi | hepsi eski `rev` |
| Şablon yapıştır | tüm parçalar + soket kenarları | hepsi gider |

**Yığına girmeyenler:** seçim, kamera, kademe değiştirme, mıknatıs ayarı, panel açma, gizle/göster'in "hepsini göster" hali, Canlandır ön izleme durdurma.

**Kurallar**
- Yeni komut yinele yığınını boşaltır.
- Geri al/yinele sonrası doğrulayıcı çalışır; geri al hiçbir zaman reddedilmez (eski durum zaten geçerliydi veya yetim olarak işaretliydi).
- Her komut tersini **fark** olarak saklar (tüm yaratımın kopyası değil); 200 adım için bellek <= 1 MB hedefi.
- Geri al'ın neyi geri aldığı kısa canlandırmayla gösterilir: etkilenen parçalar 0.2 sn parlar, düğmenin üstünde eylemin küçük ikonu belirir (plan madde 36).
- Basılı tutunca açılan resimli şerit son 12 adımı gösterir.
- Değişmez (özellik testi): `undo(do(s)) = s`; `redo(undo(do(s))) = do(s)`.

### 3.21 Çöp kutusu, taslak ve kaza önleme

| Koruma | Kural |
|---|---|
| Parça silme (editör) | Geri al ile döner; çöp kutusuna girmez |
| Yaratım / plan / modül / çizim / kayıtlı palet / şablon silme | **Geri Dönüşüm Kutusu**: 7 gün, 200 öğe (plan §4.10). Kutuda küçük resim + amblemle durur; "geri getir" tek dokunuş |
| Onay isteyenler | >= 10 parçalı yaratım, plan, kullanılan modül, tahta "temizle". Onay = resimli iki düğme (çöp kutusuna giden nesne / yerinde kalan nesne) |
| Kutudan kalıcı silme | yalnızca ebeveyn alanından "kutuyu boşalt" |
| Süre | Geri sayım **gösterilmez** (K15 ruhu). Temizlik yalnızca soğuk açılışta yapılır: öğenin yaşı >= 7 gün (cihaz saati) ise atılır. Cihaz saati son görülen zamandan gerideyse o açılışta temizlik yapılmaz |
| 200 sınırı | Dolunca en eski öğe düşer; düşmeden önce kutu rozeti sarıya döner |
| Otomatik taslak | Her komutta komut günlüğüne (docs/39); ayrıca 10 sn'de bir ve arka plana geçişte taslak anlık görüntüsü. Editör çökse veya uygulama kapansa bir sonraki açılışta "kaldığın yer" kartı (yaratımın küçük resmi) |
| Editörden çıkış | "Geri dön" hiçbir şey sormaz ve hiçbir şeyi silmez: taslak saklanır. "Vazgeç ve sil" ayrı, onaylı bir eylemdir |
| Toplu işlemler | "Tümünü sil", "renk eşle" gibi işlemler önce ön izlenir; uygulanmadan önce otomatik güvenlik anlık görüntüsü alınır |
| Yarım proje hatırlatıcısı | Oyun içi (bildirim değil): Atölye'nin üstünde yarım yaratımın silüeti (plan madde 18) |

### 3.22 1.0 yapı parçaları: 60 parça, 10 aile

Sütunlar: **B** = bedelsiz temel parça (K20; malzeme harcamaz), **M** = malzemeli özel parça (tarif bir kez açılır, her kopya malzeme ister; miktarlar docs/22, econ-sim ile doğrulanır), **K** = Kolay Yapı'da hazır boy olarak var (16 adet), **D** = dikey dilimde (25 adet). Açılma: V = başlangıçta, diğerleri ilgili araştırma/bina.

**A — İlkel (`part.prim.*`), FREE, yaw + tilt, 10 parça, hepsi B, V**

| Kimlik | Ad | Tutamaçlar | K | D |
|---|---|---|---|---|
| `part.prim.block_01` | blok | R | K (tek ve 1x2 uzun) | D |
| `part.prim.panel_01` | panel | R, B | K | D |
| `part.prim.cylinder_01` | silindir | TP, HO, SEG | K | D |
| `part.prim.sphere_01` | küre | SEG | | D |
| `part.prim.wedge_01` | kama | AP, R | K | D |
| `part.prim.dome_01` | kubbe (yarım küre) | HO | K | D |
| `part.prim.cone_01` | koni | TP | | D |
| `part.prim.pyramid_01` | piramit | TP | | |
| `part.prim.ring_01` | halka | A, T | | |
| `part.prim.capsule_01` | kapsül | - | | D |

**B — Kavisli (`part.curve.*`), FREE, yaw + tilt, 6 parça, hepsi B, açılma: araştırma "kavisli parçalar"**

| Kimlik | Ad | Tutamaçlar |
|---|---|---|
| `part.curve.panel_01` | kavisli panel | A, RAD, T |
| `part.curve.pipe_01` | boru | A, RAD, T |
| `part.curve.elbow_01` | dirsek | A, T |
| `part.curve.corner_01` | yuvarlak köşe (çeyrek silindir) | RAD |
| `part.curve.halfpipe_01` | yarım silindir (oluk) | HO, L |
| `part.curve.barrel_01` | fıçı gövde | TP (şişkinlik), HO |

**C — Duvar (`part.wall.*`), FIXED, yaw 1°, 6 parça, hepsi B, V**

| Kimlik | Ad | Tutamaçlar | K | D |
|---|---|---|---|---|
| `part.wall.plain_01` | duvar | L, H, T | K | D |
| `part.wall.half_01` | yarım duvar | L, H, T | | D |
| `part.wall.window_01` | pencereli duvar | L, H, T, OP, OW, K | K | D |
| `part.wall.door_01` | kapı boşluklu duvar | L, H, T, OP, OW, K | K | D |
| `part.wall.corner_01` | köşe duvar | L, W, H, T | | |
| `part.wall.parapet_01` | korkuluk duvarı | L, H, N | | |

**D — Çatı (`part.roof.*`), FIXED, yaw 1°, 7 parça, hepsi B, V**

| Kimlik | Ad | Tutamaçlar | K | D |
|---|---|---|---|---|
| `part.roof.gable_01` | beşik çatı | L, W, S, O | K | D |
| `part.roof.shed_01` | tek eğimli çatı | L, W, S, O | | D |
| `part.roof.hip_01` | kırma çatı köşesi | W, S, O | | |
| `part.roof.cone_01` | konik çatı | RAD, S, O | K | D |
| `part.roof.dome_01` | kubbe çatı | RAD, K | | |
| `part.roof.flat_01` | düz çatı / saçak | L, W, T, O | | |
| `part.roof.ridge_01` | mahya ve uç süsü | L, K | | |

**E — Direk ve kiriş (`part.post.*`), FIXED, yaw 1°, 6 parça, hepsi B, V**

| Kimlik | Ad | Tutamaçlar | K | D |
|---|---|---|---|---|
| `part.post.round_01` | direk | H, T, K | K | D |
| `part.post.square_01` | kare kolon | H, T, K | | |
| `part.post.beam_01` | kiriş | L, T | | D |
| `part.post.brace_01` | payanda (çapraz) | L, S | | |
| `part.post.arch_01` | kemer | L, H, T, K | K | D |
| `part.post.base_01` | kaide | L, W, H, R | | D |

**F — Zemin ve platform (`part.floor.*`), FIXED, yaw 1°, 5 parça, hepsi B, V**

| Kimlik | Ad | Tutamaçlar | K | D |
|---|---|---|---|---|
| `part.floor.platform_01` | platform | L, W, T, R | K | D |
| `part.floor.stairs_01` | merdiven | W, H, N | K | D |
| `part.floor.ramp_01` | rampa | L, W, H | | D |
| `part.floor.step_01` | basamak taşı | RAD, T | | |
| `part.floor.balcony_01` | çıkma döşeme | L, W, T, N | | |

**G — Açıklık (`part.open.*`), FIXED, yaw 90° (kasaya oturur), 6 parça, hepsi M, açılma: Atölye L2**

| Kimlik | Ad | Tutamaçlar | Not |
|---|---|---|---|
| `part.open.door_01` | kapı | K (genişlik), K2 (kanat) | `toggle` davranışına hazır menteşe |
| `part.open.door_double_01` | çift kapı | K2 | |
| `part.open.window_square_01` | kare pencere | K (genişlik), K2 (bölme) | cam: saydam küme |
| `part.open.window_round_01` | yuvarlak pencere | K2 | |
| `part.open.shutter_01` | kepenk | K (genişlik) | `toggle` |
| `part.open.awning_01` | tente | L, S | desen kanalı |

**H — Çit ve korkuluk (`part.fence.*`), FIXED, yaw 1°, 4 parça, hepsi M, açılma: Atölye L2**

| Kimlik | Ad | Tutamaçlar |
|---|---|---|
| `part.fence.panel_01` | çit parçası | L, H, N |
| `part.fence.post_01` | çit direği | H, K |
| `part.fence.gate_01` | bahçe kapısı | L, H |
| `part.fence.chain_01` | zincir / halat | L |

**I — Süs ve detay (`part.trim.*`), 6 parça, hepsi M**

| Kimlik | Ad | Ölçek | Tutamaçlar | Açılma | K | D |
|---|---|---|---|---|---|---|
| `part.trim.sign_01` | tabela levhası | FIXED | L, W, K | V | K | D |
| `part.trim.flag_01` | bayrak | FIXED | L, W, K | V | K | D |
| `part.trim.lantern_01` | fener başlığı | LIMITED | - | Atölye L2 | | |
| `part.trim.planter_01` | saksı kasası | FIXED | L, W, H | Atölye L2 | | |
| `part.trim.wheel_01` | tekerlek | FIXED | RAD, N, T | Atölye L2 + `research.yapi.mekanik_01` (docs/22 #22) | | |
| `part.trim.chimney_01` | baca | FIXED | H, T, K | Atölye L3 | | |

Tabela ve bayrak M'dir ama ilk yaratım akışında (plan §3.16: "6-10 parçadan tabela/çardak") gerekli olduğundan başlangıç stokuyla birlikte açık gelir; maliyetleri simülatörde "ilk 30 dakikada asla engel olmaz" koşuluyla ayarlanır.

**J — Sihirli destek (`part.magic.*`), LIMITED, `selfSupported`, 4 parça, hepsi B**

| Kimlik | Ad | Açılma | Not | D |
|---|---|---|---|---|
| `part.magic.balloon_01` | balon | V | altında `hang` soketi; `sway` hazır | D |
| `part.magic.cloud_01` | bulut | araştırma "sihirli parçalar" | üstü `flat`, altı `hang` | |
| `part.magic.magnet_01` | mıknatıs taşı | araştırma "sihirli parçalar" | 6 yüzü `magic` soket | |
| `part.magic.rope_01` | ip | V | ölçek FIXED, tutamaç L; iki ucu `hook` / `hang`; `selfSupported` değil, bağlayıcıdır | |

Sayım: 10 + 6 + 6 + 7 + 6 + 5 + 6 + 4 + 6 + 4 = **60**. Bedelsiz: A, B, C, D, E, F, J = 44. Malzemeli: G, H, I = 16. Kolay Yapı hazır boyları: 16 (blok, uzun blok, panel, silindir, kama, kubbe, duvar, pencereli duvar, kapılı duvar, beşik çatı, konik çatı, direk, kemer, platform, merdiven, tabela + bayrak aynı karoda iki seçenek). Dikey dilim: 25.

Not: `part.magic.rope_01` "sihirli destek" ailesinde listelenir ama kendisi kök değildir (yukarıdaki tabloda belirtildi); ailenin `selfSupported` parçaları 3'tür.

---

## 4. Veri

Tam Zod şemaları docs/47; kayıt yerleşimi docs/39.

**Yaratım (oyuncu durumu)**
```json
{
  "id": "cr_8f3a",
  "rev": 3,
  "kind": "creation",
  "name": "Rüya Fenerim",
  "nameStatus": "local_ok",
  "emblem": { "icons": ["sea.wave", "build.tower", "sky.star"], "bg": 22 },
  "parts": [
    { "asset": "part.post.base_01", "assetVer": 1, "pos": [64, 0, 64], "rot": { "yaw": 0, "tilt": 0 },
      "scale": [4, 4, 4], "shape": [8, 8, 2, 1], "colors": [9], "pattern": null, "finish": 0,
      "paint": null, "group": 0, "flags": 0 },
    { "asset": "part.prim.cylinder_01", "assetVer": 1, "pos": [64, 8, 64], "rot": { "yaw": 0, "tilt": 0 },
      "scale": [6, 12, 6], "shape": [1, 0, 3], "colors": [41],
      "pattern": { "type": "stripe", "ch": 0, "color2": 3, "size": 3, "angle": 0 },
      "finish": 0, "paint": null, "group": 0, "flags": 0 },
    { "asset": "part.roof.cone_01", "assetVer": 1, "pos": [64, 56, 64], "rot": { "yaw": 0, "tilt": 0 },
      "scale": [4, 4, 4], "shape": [3, 3, 1], "colors": [12], "pattern": null, "finish": 0,
      "paint": null, "group": 0, "flags": 0 }
  ],
  "graph": { "edges": [[0, "top", 1, "base"], [1, "top", 2, "eave"]] },
  "motion": [ { "node": 1, "parts": [2], "behaviors": [ { "type": "blink", "mode": "slow", "ch": 0, "trigger": "always" } ] } ],
  "points": [],
  "derivedFrom": null,
  "cardId": "card.topic.lighthouse_01",
  "bakedHash": "b3f1c2...",
  "cost": 9,
  "createdAt": 0,
  "updatedAt": 0
}
```

**Çizim**
```json
{ "id": "pt_02c1", "w": 64, "h": 64, "pal": [3, 17, 41], "px": "<RLE+deflate, base64>", "sym": 1, "hash": "9a0e..." }
```

**Editör oturumu / taslak**
```json
{ "creationId": "cr_8f3a", "kind": "workshop", "tier": "easy", "undo": ["...son 20 bileşik komut..."],
  "magnet": { "socket": true, "surface": true, "guides": true, "grid": 16, "angle": 90 },
  "symmetry": null, "cardId": null, "camera": { "yaw": 45, "tilt": 40, "dist": 9 } }
```

**İlham kartı (içerik)**
```json
{ "id": "card.topic.bridge_01", "type": "topic", "scene": "icon.scene.bridge", "tags": ["bridge", "water"] }
{ "id": "card.trio", "type": "trio", "lists": { "color": "cards.colors", "part": "cards.parts", "topic": "cards.topics" } }
```

**Parça tanımı eki (içerik; `space` bloğu docs/15)**
```json
{
  "id": "part.floor.stairs_01", "ver": 1, "family": "floor", "free": true,
  "colorChannels": 2, "paintSurface": null,
  "shapeParams": [
    { "code": "W", "min": 1, "max": 24, "default": 8 },
    { "code": "H", "min": 1, "max": 24, "default": 8 },
    { "code": "N", "min": 2, "max": 12, "default": 4, "constraint": "stepRise" }
  ],
  "easyPresets": [ { "shape": [8, 8, 4], "scale": [4, 4, 4] } ],
  "tris": { "lod0": 96, "lod1": 24 },
  "unlock": { "type": "default" }
}
```

**Geri dönüşüm kutusu girişi**
```json
{ "kind": "plan", "payloadRef": "trash/pl_77.bin", "thumbRef": "thumb/pl_77.png", "deletedAt": 0, "emblem": { "icons": ["a","b","c"], "bg": 4 } }
```

**İçerik dosyaları:** `content/editor/easy-presets.json`, `content/editor/cards.json`, `content/editor/emblem-icons.json`, `content/editor/stamps.json`, `content/editor/behaviors.json`, `content/editor/tools.json` (araç -> kademe, açılma koşulu, ikon reçetesi).

---

## 5. Hata durumları

| Hata | Neden | Önleme | Tespit | Kurtarma |
|---|---|---|---|---|
| Pişirme başarısız / zaman aşımı | Worker çöktü, bellek baskısı | Bütçeler; worker belleği tavanı; girdi doğrulanmış | 5 sn zaman aşımı; worker `error` olayı | 1 kez yeniden dene; yine olmazsa yaratım pişmemiş kutu silüetiyle kalır, sonraki açılışta tekrar denenir; kaynak güvende |
| Pişmiş önbellek bozuk/eksik | Disk temizliği, yarım yazma | Atomik yazma; hash'li dosya adı | Yüklemede boyut + hash | Tembel yeniden pişirme |
| Editör çöktü / uygulama kapandı | Her neden | Komut günlüğü + 10 sn taslak | Açılışta kapanmamış oturum | "Kaldığın yer" kartı; son 20 geri al adımı durur |
| Bozuk plan kodu | Eksik yapıştırma, bozuk dosya (QR okuma 1.0'da yok) | CRC32 | §3.18.3 adım 2 | Net piktogram; hiçbir şey yazılmaz |
| Kötü niyetli plan (dev boyut, derin iç içe) | El yapımı dosya | Adım 1, 4, 5, 8 tavanları | İçe aktarma doğrulayıcı | Reddet; tanılama günlüğüne kod |
| Eksik varlık | Eski/yeni sürüm farkı | Kimlik asla silinmez; remap | Adım 7 | Miras mesh veya gri yer tutucu + rozet |
| Yeni sürümden plan | Arkadaşın oyunu daha yeni | `formatVer` | Adım 3 | "Oyunu güncelle" piktogramı; kod panoda kalır |
| Bütçe aşımı olan plan | Başkasının Atölye'si daha yüksek | Mutlak tavan ayrı | Kurma anında | Kaydet ama kurma; gereken Atölye seviyesi resimli |
| Modül döngüsü | A içinde B, B içinde A | "Modül yap"/yapıştırda DFS | Yüklemede de DFS | Döngüyü kuran örnek karantinaya; üst yaratım açılır |
| Modül güncellemesi üst yaratımı bozdu | Ayak izi/soket değişti | Yayılmadan önce doğrulama | §3.10 | O üst yaratım eski `rev`de kalır, rozet |
| Geçersiz şekil bileşimi | Bağımlı kısıt | Tutamaç en yakın geçerliye çeker | Şema + reçete ön koşulu | Yüklemede geçersizse varsayılan parametre + rozet |
| Çizim 16. rengi istiyor | 4 bit sınırı | Seçicide yönlendirme | - | En az kullanılan rengi değiştirme önerisi |
| Ad filtreden geçmedi | Uygunsuz/kişisel veri deseni | İstemci filtresi | docs/33 | Ad kaydedilmez, amblem kalır |
| Yetim parçalarla Bitir | - | Düğme uyur | Ön koşul | Engel piktogramı + kamera odağı |
| Geri al yığını bozuldu | Sürüm geçişi | Yığın sürüm etiketli | Yüklemede | Yığın boşaltılır (yaratım etkilenmez) |
| Çöp kutusu erken boşaldı | Cihaz saati ileri alındı | Temizlik yalnızca soğuk açılışta; saat geriye gitmişse atla | - | Günlük ada yedeği (docs/39) içinde hâlâ vardır |
| Disk dolu (taslak/önbellek yazılamıyor) | Depolama | Yazma öncesi alan denetimi | docs/39 | Küçük resim/pişmiş önbellek boşaltılır; taslak öncelikli; HUD'da kalıcı ikon |
| Worker yok / desteklenmiyor | Eski WebView | Açılışta yetenek denetimi | - | Ana iş parçacığında dilimlenmiş pişirme (kare başına <= 4 ms) |
| Pişirme sonucu cihazlar arası farklı | Kayan nokta sırası | Adım 8 nicemleme; sabit işlem sırası | CI: iki platformda bayt-eşitlik testi | `bakerVersion` artır |
| Tek bozuk parça | Bozuk kayıt | Şema | Yüklemede | O parça karantinaya; yaratımın geri kalanı yüklenir; destek yeniden hesaplanır |

---

## 6. Test ve kabul ölçütleri

**Birim**
- Her komutun `do` / `undo` çifti; bileşik komut gruplama tablosundaki her satır.
- Şekil parametreleri: 60 parçanın tüm parametre uçları reçeteyi hatasız üretir; bağımlı kısıtlar en yakın geçerliye çeker.
- Plan kodlama: kanonik sıra; aynı yaratım -> aynı bayt; kodla -> çöz -> kodla bayt-eşit.
- İçe aktarma doğrulayıcının 12 adımının her biri için en az 1 reddedilen örnek.
- Çizim RLE: gidiş-dönüş kayıpsız; 15 renk sınırı.
- Yaratım Sağlığı'nın 7 ölçütü: eşik altı/üstü.

**Özellik tabanlı**
- Rastgele komut dizileri: `undo o do = kimlik`; bütçe hiçbir zaman aşılmaz; kayıtlı yaratımda yetim parça `orphan` işaretsiz bulunmaz.
- Rastgele yaratımlar: pişirme deterministik (iki koşu bayt-eşit); pişmiş üçgen <= kaynak üçgen; LOD1 <= LOD0'ın %25'i; çarpışma kutuları tüm parça kutularını kapsar.
- Rastgele bayt dizileri plan kodu olarak verilir: asla çökmez, asla kısmi yazmaz.

**Bot / bütünleşik**
- "Her planı yükle" (plan §9): tüm altın planlar + `sourcePlan`lı tüm katalog nesneleri.
- 60 parça x tüm döndürme sınıfı x ölçek uçları editöre yerleştirilir.
- Editörün her komutundan sonra süreç öldürme: açılışta taslak eksiksiz.
- Eski sürüm altın planları her derlemede yüklenir (geriye uyum).

**UI (Playwright)**
- Üç kademenin araç çubukları 6 ekran boyutunda taşmasız; Kolay Yapı 320 dp'de 64 dp düğmelerle sığar.
- Metinsiz derlemede: ilk yaratım akışı (parça ekle, boya, çevir, Bitir, amblem) tamamlanır.
- Yerleşim taraması: ad alanı 24 grafem + pseudo-long.

**Performans**
- §3.17.2 pişirme süre tablosu; docs/15 §6 doğrulama süreleri; editörde 150 parça + 8 hareket düğümü ile min cihazda 30 fps.
- 200 adımlık geri al yığını belleği <= 1 MB.

**Oynatma testi (G5 kapısı; plan §4.11)**
- (a) 4-6 yaş, 5 çocuktan >= 4'ü metinsiz derlemede 10 dakikada yardımsız tanınabilir bir şey kurup amblem veriyor.
- (b) Yetişkin 30 dakikada katalogda olmayan bir eser çıkarıyor (8 kişiden >= 6).
- (c) Aynı İlham kartına iki oyuncunun eseri belirgin farklı (5 kart x 2 oyuncu; bağımsız 3 gözlemci "aynı mı" sorusuna hayır diyor).
- Hiçbir oyuncu test boyunca geri alınamayan bir kayıp yaşamıyor.

---

## 7. Bağımlılıklar

| Doküman | İlişki |
|---|---|
| docs/15 | Uzay tanımı, doğrulayıcı, soket, snap, destek grafı |
| docs/16 | Ada yerleştirme modu, dekor kataloğu, `sourcePlan`lı nesneler |
| docs/18, docs/19 | Editör kamerası, jestler, dokunma hedefleri, titreşim |
| docs/10, docs/11, docs/65 | Atölye seviyeleri, araştırma düğümleri (araç/aile açılımı; ağacın tam tanımı docs/65) |
| docs/13 | Tişört baskısı, kaplamalar |
| docs/22, docs/23, docs/24 | Özel parça tarifleri ve malzeme maliyetleri, econ-sim |
| docs/26 | Ada Defteri: yaratım sayfası, İlham sayfası |
| docs/20, docs/21 | Etkileşim noktalarını kullanan NPC ve hayvanlar |
| docs/30, docs/31 | Paylaşım kartı, plan kodu paylaşım sayfası |
| docs/33 | Ad filtresi, kelime seçici, görsel UGC riski |
| docs/35 | Palet, desen gölgelendirici, asgari pah, amblem ve ikon dili |
| docs/37, docs/38 | Üçgen/çizim bütçeleri, pişmiş önbellek kotası |
| docs/39 | Komut günlüğü, taslak, günlük yedek |
| docs/47 | Tam şemalar |
| docs/48 | Parça reçeteleri, içerik doğrulayıcı, miras mesh klasörü |
| docs/49 | Altın plan dosyaları, özellik testleri |

---

## 8. Yeni sabitler (öneri)

Ekonomiyle ilgili olanlar (E) `tools/econ-sim` ile, performansla ilgili olanlar (P) sentetik ada koşusuyla, kullanılabilirlikle ilgili olanlar (U) G5 oynatma testiyle doğrulanır.

| Sabit | Değer | Tür | Not |
|---|---|---|---|
| Parça bütçesi Atölye L3 / L4 | 80 / 120 | E | G0'da plan değeri kabul edildi: L1 40 / L2 80 / L3 80 / L4 120 / L5 150 (bu dosya uyumlu) |
| Açılmış parça çarpanı | 4x | P | modüllerle büyük eser |
| Pişmiş LOD0 üçgen tavanı | 80 x parça bütçesi (L5: 12.000) | P | |
| LOD1 oranı | <= %25 | P | |
| Gölge vekili | <= 24 kutu | P | |
| `cost` formülü | `ceil(tri/400) + 2 x çizim + 3 x hareket` | P | Detay Puanı |
| Pişirme süre hedefleri | 150 / 600 / 1.500 ms | P | 40 / 150 / 300 parça |
| Pişirme zaman aşımı | 5 sn | P | |
| Doluluk vokseli | 2 U (ayıklama), 8 U (gölge) | P | |
| Gömülü yüz ışın sayısı | 26 yön | P | |
| Köşe nicemi | 1/8 U | P | |
| Modül: derinlik / dış soket / renk eşleme | 3 / 16 / 3 | U | |
| Hareket düğümü başına davranış | 2 | U | |
| Davranış hız/genlik kademeleri | §3.9 tablosu | U | |
| `blink` üst frekans | 1 Hz | erişilebilirlik | ışığa duyarlılık |
| Yaratım sesi eş zamanlılık | 4 | P | docs/34 ile |
| Yayıcı başına parçacık | 12 | P | |
| Etkileşim noktası / yaratım | 4 | U | |
| Çizim: renk / fırça kalınlıkları / damga | 15 / 3-5-9 px / 24 | U | |
| Çizim: oyuncu başına / yaratım başına / üst boyut | 200 / 8 / 2.5 KB | P | |
| Tahta geri al | 30 vuruş | U | |
| Tuval asgari kenar | 288 dp | U | |
| Kayıtlı palet | 12 x 8 renk | U | |
| Desen: tür / boy / açı | 5 / 4 / 4 | U | |
| İlham kartı destesi | 40 konu + 12 üstünlük + 12x24x24 üçlü | U | |
| Kart tekrar dışlama | son 5 | U | |
| Amblem sözlüğü | 96 piktogram, 8 kategori | U | ikon sözlüğüyle (docs/35 §3.14) |
| Taslak sayısı (Serbest Atölye) | 8 | U | |
| Şablon rafı | 40 | U | |
| Taslak anlık görüntü aralığı | 10 sn | P | docs/39 ile |
| Hassas itme birleştirme penceresi | 600 ms | U | |
| Geri al şeridi | son 12 adım | U | |
| Dizi / dairesel / yol adet | 2..24 | U | |
| Dairesel simetri N | 2..12 | U | |
| Özel kılavuz | 8 | U | |
| Plan zarfı: QR eşiği | 2.200 bayt | teknik | QR sürüm 40-M kapasitesi 2.331 bayt |
| Plan içe aktarma tavanları | 64 KB zarf, 512 KB açılmış, derinlik 8, dizi 4.096 | güvenlik | |
| Mutlak plan tavanı | 300 parça, 1.200 açılmış | teknik | v1.2 ile uyumlu |
| `remap` zincir uzunluğu | 4 | teknik | |
| `sourcePlan` parça tavanı | 40 | U | Atölye L1'de açılabilsin |
| 60 parçanın aile dağılımı | 10 / 6 / 6 / 7 / 6 / 5 / 6 / 4 / 6 / 4 | içerik | planda yalnızca toplam vardı |
| Bedelsiz / malzemeli ayrımı | 44 / 16 | E | K20 ile |
| Kolay Yapı hazır boy | 16 | U | |
| Parça açılma kaynakları | §3.22 tabloları | E | simülatörde "her 5-10 dakikada açılım" hedefiyle |
| Şekil parametre aralıkları | §3.6 sözlüğü | U | |
| Kolay / Serbest / Usta düğme boyu | 64 / 56 / 48 dp | U | docs/19 ile |
