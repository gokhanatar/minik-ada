# 59 — Özellik Matrisi ve Özellik Ağacı

> Kapsam: 1.0 | 1.1–1.2 | çevrim içi (1.5+) | 2.0 — tüm sürümlerin özellikleri tek tabloda puanlanır; ağaç tüm sürümleri kapsar, her yaprakta sürüm etiketi vardır.

## 1. Amaç ve ilkeler

- Bu dosya oyunun **tek özellik envanteridir**. Her özelliğin kalıcı bir kimliği (`TM01`, `YR05` ...) vardır; `docs/52`, `docs/54`, `docs/55`, `docs/60` aynı kimlikleri kullanır.
- Sıralama "en iyi", "en önemli" gibi öznel sözlerle değil, §3.1'deki **açık ölçütlerle** yapılır.
- Plandaki §10.3 tablosunun satırları burada alt özelliklere ayrılmıştır. Birleşik satırın değeri, alt satırların en yükseğidir (ör. plan "Kayıt sistemi + komut çekirdeği" D5 K3 R4 = TM01 ve TM02'nin en yüksek değerleri). Plandaki hiçbir puan değiştirilmemiştir.
- Puan yalnızca **aynı bağımlılık katmanı içinde** sıra belirler. Bağımlılık sırası (`docs/60`) puandan üstündür: düşük puanlı bir temel (ör. TM05) yüksek puanlı bir yaprağın (ör. YR04) önünde yapılır.
- Kapsam ekleme kuralı (plan §11.2): bu tabloya 1.0 sütununda yeni satır ancak bir satır çıkarılarak eklenir.

## 2. Kararlar

| Karar | Bu dosyaya etkisi |
|---|---|
| K0 | Sunucu gerektiren her özellik 1.5 ya da sonrasıdır; 1.0 sütununda yalnızca arayüzü ve sahte uygulaması bulunur (TM08). |
| K3 | "Oyuncu seviyesi" diye bir özellik yoktur; EK07 (CP/AS) ve KR06 (Eğilim) vardır. |
| K5, K11, K12 | 1.0 mağazası yalnızca tüketilmeyen ürün satar (MG01, MG02). İnci satışı CV09. |
| K6, K7, K8 | Yaratım özellikleri (YR) parça + bağlantı grafı + bütçe üzerine kuruludur; fizik özelliği yoktur. |
| K13, K19 | Geometri kiti (TM05) ve ikon sistemi (TM06) ayrı özelliklerdir ve içerik üreten her özelliğin bağımlılığıdır. |
| K14, K18 | Metinsiz oynanabilirlik (SN11), ebeveyn kapısı (MG03) ve Çocuk Modu (MG04) 1.0'da zorunludur. |
| K15 | Zamanlayıcı, inşaat yuvası, hızlandırma, bildirim özelliği tabloda **yoktur**. CV15 (bildirim) yalnızca çevrim içi dönem için aday olarak durur. |
| K17 | i18n altyapısı (TM07) 1.0; ek diller (MG07) 1.1–1.2. |
| K20 | YR04 (bedelsiz temel parçalar) ve YR10 (tam palet) en yüksek puanlı yaratım özellikleridir; hiçbir sürümde paraya ya da seviyeye bağlanamaz. |

## 3. Kurallar ve akışlar

### 3.1 Puanlama ölçütleri

**Oyuncu değeri (D)**

| D | Ölçüt (en az biri sağlanır) |
|---|---|
| 5 | Çekirdek fantezi ("bana ait minik bir dünya") onsuz kurulamaz; ya da ilk 60 dakikada her oyuncu dokunur. |
| 4 | 10 oyuncu tipinden en az 3'ü haftalık kullanır; ya da veri kaybını/güven kaybını önler. |
| 3 | 1–2 oyuncu tipi için ana ilerleme ya da ifade kaynağıdır. |
| 2 | Konfor ya da altyapı; oyuncu dolaylı hisseder. |
| 1 | Yalnızca iç kullanım (geliştirme, operasyon). |

**Teknik karmaşıklık (K)** — tek kişi + Claude Code için kaba iş yükü

| K | Ölçüt |
|---|---|
| 1 | <= 3 gün, tek katman. |
| 2 | Yaklaşık 1 hafta, tek katman. |
| 3 | 2–3 hafta ya da iki katmana (core + render / core + ui) dokunur. |
| 4 | 4–5 hafta ya da üç katmana dokunur ya da yerel (native) kod ister. |
| 5 | >= 6 hafta ya da yeni bir araç/algoritma ailesi gerektirir. |

**Risk (R)**

| R | Ölçüt |
|---|---|
| 1 | Bilinen desen; otomatik test tam kapsar. |
| 2 | Küçük cihaz/duyum belirsizliği; başarısızlık yalnızca kaliteyi düşürür. |
| 3 | Doğrulama gerçek cihaza, mağaza sandbox'ına ya da insan testine bağlı. |
| 4 | Başarısızlık veri kaybı, mağaza reddi ya da bir sistemin yeniden tasarımı demek. |
| 5 | Ürünün kanıtlanmamış çekirdek varsayımı ya da çocuk güvenliği/moderasyon yüzeyi. |

**Öncelik puanı:** `P = 2 x D - K - R` (aralık -8 ... +8).

### 3.2 Uygulama sırası kuralı

1. `docs/60` §3.3'teki bağımlılık katmanı küçük olan önce.
2. Aynı katmanda P büyük olan önce.
3. P eşitse R büyük olan önce (riski erken öldür; kapılar G1, G5, G6, G8 bu yüzden erkendir).
4. R = 5 olan özellik, P ne olursa olsun, kendi kapısı geçilmeden üzerine içerik büyütülmez (YR01, KR02).
5. P < 0 olan 1.0 özelliği yalnızca zorunlu bağımlılıksa ya da planın 1.0 satırında adıyla geçiyorsa yapılır; aksi halde sonraki sürüme kayar.

### 3.3 Öncelik matrisi

Sütunlar: D, K, R, P = puan, Sürüm (1.0 satırları MVP'dir; diğerleri MVP sonrası), Bağımlılık (özellik kimlikleri).

**Temel (TM)**

| Kimlik | Özellik | D | K | R | P | Sürüm | Bağımlılık |
|---|---|---|---|---|---|---|---|
| TM01 | Komut çekirdeği, değişmez durum, olay yolu, tamsayı koordinat | 5 | 3 | 3 | 4 | 1.0 | - |
| TM02 | Kayıt sistemi (atomik yazma, anlık görüntü, günlük, geçiş zinciri, karantina) | 5 | 3 | 4 | 3 | 1.0 | TM01, TM03, TM04 |
| TM03 | İçerik şemaları, içerik derleyici ve doğrulayıcı | 4 | 3 | 2 | 3 | 1.0 | - |
| TM04 | Platform arayüzleri ve web sahteleri | 2 | 2 | 2 | 0 | 1.0 | - |
| TM05 | Geometri kiti ve Geo Studio | 5 | 5 | 4 | 1 | 1.0 | TM03 |
| TM06 | İkon sistemi (ikon üretici, küçük resim, kalite kapıları, ikon sözlüğü) | 5 | 3 | 3 | 4 | 1.0 | TM05 |
| TM07 | i18n altyapısı, Türkçe paket, sahte diller | 3 | 3 | 2 | 1 | 1.0 | TM03 |
| TM08 | Servis arayüzleri, Local/Null uygulamaları, sahte sunucu sözleşme testleri | 2 (1.5'te 5) | 2 | 1 | 1 (1.5'te 7) | 1.0 | TM01 |
| TM09 | Özellik bayrakları (derleme zamanı + `flags.json`) | 2 | 1 | 1 | 2 | 1.0 | TM01 |
| TM10 | Hata ayıklama menüsü, QA botları, sentetik ada üretici | 1 | 3 | 1 | -2 | 1.0 | TM01, TM12 |
| TM11 | Yerel analitik tamponu, tanılama günlüğü, destek kodu | 2 | 2 | 1 | 1 | 1.0 | TM01, TM04 |
| TM12 | Chunk render, instancing, LOD, kalite profilleri | 4 | 4 | 4 | 0 | 1.0 | TM04, TM05 |
| TM13 | Yaşam döngüsü, grafik bağlamı kurtarma, açılış yetenek denetimi | 2 | 2 | 3 | -1 | 1.0 | TM04, TM12 |

TM10 ve TM13 negatif puanlıdır ama kural 5 gereği zorunlu bağımlılıktır (G2, G4 kapıları QA botlarına; G1 kapısı bağlam kurtarmaya dayanır).

**Sunum (SN)**

| Kimlik | Özellik | D | K | R | P | Sürüm | Bağımlılık |
|---|---|---|---|---|---|---|---|
| SN01 | Kamera (dar FOV, sınırlar, yumuşatma, soluklaştırma) | 5 | 3 | 3 | 4 | 1.0 | TM12 |
| SN02 | Jest durum makinesi ve dokunmatik kontroller | 5 | 3 | 3 | 4 | 1.0 | SN01, TM04 |
| SN03 | HUD ve bilgi mimarisi (4 alt düğme, kademeli açılım, güvenli alan) | 5 | 3 | 2 | 5 | 1.0 | TM06, TM07 |
| SN04 | Foto modu | 4 | 2 | 1 | 5 | 1.0 | SN01 (saat/ışık seçimi SN08 gelince eklenir) |
| SN05 | Paylaşım kartı ve sistem paylaşım sayfası | 4 | 2 | 1 | 5 | 1.0 | SN04, TM04 (ebeveyn kapısı MG03 ile Faz 10'da bağlanır) |
| SN06 | Ses sistemi (7 veri yolu, katmanlı müzik, malzeme sesleri) | 4 | 3 | 2 | 3 | 1.0 | TM03, TM04 |
| SN07 | VFX ve canlılık detayları | 3 | 2 | 2 | 2 | 1.0 | TM12 |
| SN08 | Gün/gece döngüsü (40 dk, 4 evre) | 3 | 2 | 2 | 2 | 1.0 | TM12 |
| SN09 | Gök Kadranı | 3 | 1 | 1 | 4 | 1.0 | SN08, BN01 |
| SN10 | Erişilebilirlik temeli | 3 | 2 | 2 | 2 | 1.0 | SN03 |
| SN11 | Metinsiz oynanabilirlik (resimli istek, miktar gösterimi, sesli yönlendirme, `empty` derleme) | 5 | 3 | 4 | 3 | 1.0 | TM06, SN03, SN06 |
| SN12 | İlk 60 dakika öğretici akışı | 5 | 3 | 3 | 4 | 1.0 | YL01, YR03, KR03, BN02, SN11 |
| SN13 | Yörünge klibi (6–10 sn video) | 3 | 4 | 4 | -2 | 1.1 | SN04, TM04 |

**Ada (AD)**

| Kimlik | Özellik | D | K | R | P | Sürüm | Bağımlılık |
|---|---|---|---|---|---|---|---|
| AD01 | Ada ve parsel modeli, arazi görünümü | 5 | 3 | 2 | 5 | 1.0 | TM01, TM12 |
| AD02 | Parsel genişleme (36 parsel; parsel tavanı 1.0 = 22, 1.1 = 26, 1.2 = 30, 1.3 = 33, 1.4 = 36), keşif işaretleri, kilometre taşı projeleri | 4 | 2 | 2 | 4 | 1.0 | AD01, EK01, EK07 |
| AD03 | Arazi boyama | 3 | 2 | 2 | 2 | 1.0 | AD01 |
| AD04 | Arazi yüksekliği, su, otomatik kenar kalıpları | 3 | 4 | 3 | -1 | 1.0 | AD03, KR07, YL01 |
| AD05 | Bölge etiketleme ve adlandırma | 2 | 2 | 1 | 1 | 1.0 | AD01, SN06 |
| AD06 | Tema (2 tema, parsel bazında) | 3 | 2 | 2 | 2 | 1.0 | AD01, TM03 |
| AD07 | Hava ön ayarları (yağmur, birikinti) | 2 | 2 | 2 | 0 | 1.0 | SN08 |

**Yerleştirme (YL)**

| Kimlik | Özellik | D | K | R | P | Sürüm | Bağımlılık |
|---|---|---|---|---|---|---|---|
| YL01 | Yerleştirme doğrulayıcı, hayalet, çakışma matrisi, tek dokunuş düzeltmeler | 5 | 4 | 3 | 3 | 1.0 | TM01, AD01, SN02 |
| YL02 | Snap ve ızgara hibriti | 5 | 3 | 3 | 4 | 1.0 | YL01 |
| YL03 | Kur modu: katalog, envanter, bağlamsal halka | 5 | 3 | 2 | 5 | 1.0 | YL01, SN03 |
| YL04 | Geri al / yinele | 5 | 2 | 2 | 6 | 1.0 | TM01 |
| YL05 | Geri Dönüşüm Kutusu, sakla/sil ayrımı, yıkıcı işlem onayları | 4 | 2 | 1 | 5 | 1.0 | YL04, TM02 |
| YL06 | Çizgi-sürükle yerleştirme, otomatik köşe birleşimi | 4 | 3 | 2 | 3 | 1.0 | YL02 |
| YL07 | Çoklu seçim, grup, hizala/dağıt | 3 | 3 | 2 | 1 | 1.0 | YL03 |
| YL08 | Detay Puanı bütçesi ve göstergesi | 3 | 2 | 2 | 2 | 1.0 | YL01, TM12 |
| YL09 | Günlük ada yedeği, adlandırılmış anlık yedek | 4 | 1 | 2 | 5 | 1.0 | TM02 |

**Yaratım (YR)**

| Kimlik | Özellik | D | K | R | P | Sürüm | Bağımlılık |
|---|---|---|---|---|---|---|---|
| YR01 | Yaratım Editörü çekirdeği (izole sahne, parça kataloğu, soket snap) | 5 | 5 | 5 | 0 | 1.0 | YL01, YL02, YL04 |
| YR02 | Destek grafı ve desteksiz parça akışı | 5 | 3 | 4 | 3 | 1.0 | YR01 |
| YR03 | Üç kademe: Kolay / Serbest / Usta Yapı | 5 | 3 | 4 | 3 | 1.0 | YR01, YR02 |
| YR04 | Bedelsiz temel parçalar (60 yapı parçası) | 5 | 2 | 2 | 6 | 1.0 | TM05, YR01 |
| YR05 | Pişirme ve pişirme önbelleği | 4 | 4 | 4 | 0 | 1.0 | YR01, TM12 |
| YR06 | Adlandırma, amblem, yerel filtre, kelime seçici | 4 | 2 | 3 | 3 | 1.0 | YR01, TM06 |
| YR07 | Plan kaydet / yeniden kur (200 yerel yuva) | 4 | 3 | 3 | 2 | 1.0 | YR05, TM02 |
| YR08 | Çevrimdışı plan kodu (metin, QR, dosya) | 3 | 2 | 2 | 2 | 1.0 | YR07 |
| YR09 | Şekil tutamaçları | 4 | 4 | 3 | 1 | 1.0 | TM05, YR01 |
| YR10 | Renk, desen, palet kaydetme, damlalık | 5 | 2 | 2 | 6 | 1.0 | YR01 |
| YR11 | Resim Tahtası | 4 | 3 | 2 | 3 | 1.0 | YR10 |
| YR12 | Canlandır | 4 | 3 | 3 | 2 | 1.0 | YR05 |
| YR13 | Serbest Atölye | 4 | 2 | 2 | 4 | 1.0 | YR01 (adaya taşımadaki malzeme adımı EK01 gelince bağlanır) |
| YR14 | İç içe modüller | 3 | 4 | 4 | -2 | 1.0 | YR05, YR07 |
| YR15 | Aç ve değiştir | 3 | 3 | 3 | 0 | 1.0 | YR01, TM05 |
| YR16 | İlham kartları ve İlham panosu | 3 | 2 | 1 | 3 | 1.0 | YR01 (deftere yapışma IL03 gelince bağlanır) |
| YR17 | Yaratım Sağlığı göstergesi | 3 | 2 | 2 | 2 | 1.0 | YR02 |
| YR18 | Usta Yapı araçları (simetri, dizi, kılavuz, kat kesiti, itme okları) | 3 | 4 | 3 | -1 | 1.0 | YR03 (açılma koşulu EK05 ile Faz 7'de bağlanır) |
| YR19 | Yaşayan eser (yaratıma etkileşim noktası atama, NPC kullanımı) | 4 | 3 | 3 | 2 | 1.1 | YR05, CN01 |
| YR20 | Ezgi Kutusu | 3 | 3 | 2 | 1 | 1.1 | SN06, YR12 |
| YR21 | Sahne modu | 3 | 4 | 3 | -1 | 1.2 | SN04, KR04, CN01 |
| YR22 | Kural blokları | 3 | 4 | 4 | -2 | 1.2 | YR12 |
| YR23 | Desen üreteci | 2 | 3 | 2 | -1 | 1.2 | YR10 |
| YR24 | 300 parça bütçesi | 3 | 3 | 4 | -1 | 1.2 | YR05, TM12 |
| YR25 | Usta İşleri | 4 | 4 | 3 | 1 | 2.0 | YR24, YR14 |

YR14 negatif puanlı olmasına karşın planın 1.0 satırında adıyla geçer; `docs/52` §3.5'teki kesme sırasının ilk adayıdır.

**Karakter (KR)**

| Kimlik | Özellik | D | K | R | P | Sürüm | Bağımlılık |
|---|---|---|---|---|---|---|---|
| KR01 | Yuva (slot) sistemi, tek mesh birleştirme | 5 | 4 | 3 | 3 | 1.0 | TM03, TM05 |
| KR02 | Tam oturma sistemi (beden vekili, katman kabukları, çerçeveler, oturma testi) | 5 | 5 | 5 | 0 | 1.0 | TM05, KR01 |
| KR03 | Gardırop, kıyafet yuvaları, renk kanalları | 5 | 2 | 2 | 6 | 1.0 | KR01, SN03 |
| KR04 | Prosedürel animasyon, poz, emote | 4 | 4 | 4 | 0 | 1.0 | KR02 |
| KR05 | Yaşam sistemi ve İlham | 4 | 3 | 2 | 3 | 1.0 | KR04, KR07 (İlham sayacı cüzdana EK01 ile bağlanır) |
| KR06 | Eğilimler (10) ve kişilik | 3 | 2 | 1 | 3 | 1.0 | KR05 |
| KR07 | Dokun-git hareket ve yol bulma | 4 | 3 | 2 | 3 | 1.0 | AD01 |

**Bina (BN)**

| Kimlik | Özellik | D | K | R | P | Sürüm | Bağımlılık |
|---|---|---|---|---|---|---|---|
| BN01 | Bina sistemi (16 bina, işlev, etkileşim noktaları, kapı erişimi) | 4 | 3 | 2 | 3 | 1.0 | YL01, TM03 |
| BN02 | Yükseltme L1–5, silüet önizleme, kutudan açılma | 4 | 3 | 2 | 3 | 1.0 | BN01, EK01 |
| BN03 | Uzmanlaşma (L4) | 3 | 2 | 2 | 2 | 1.0 | BN02 |
| BN04 | Dış görünüm kaplaması | 2 | 2 | 1 | 1 | 1.0 | BN01 |
| BN05 | Kalan 8 bina | 3 | 3 | 2 | 1 | 1.1–1.2 | BN01 |
| BN06 | L6–7 | 2 | 3 | 2 | -1 | 1.1 | BN02 |
| BN07 | Ev iç mekânı | 4 | 4 | 3 | 1 | 1.2 | BN01, SN01, YL01 |

**Ekonomi ve ilerleme (EK)**

| Kimlik | Özellik | D | K | R | P | Sürüm | Bağımlılık |
|---|---|---|---|---|---|---|---|
| EK01 | Para birimleri, malzemeler, cüzdan modülü | 4 | 3 | 3 | 2 | 1.0 | TM01, TM03 |
| EK02 | Kaynak toplama (dokun-topla, oynadıkça yenilenme) | 4 | 2 | 2 | 4 | 1.0 | EK01, AD01, KR07 |
| EK03 | Zanaat (40 tarif, anında) | 4 | 2 | 2 | 4 | 1.0 | EK01, BN01 |
| EK04 | Depo kapasitesi | 2 | 1 | 1 | 2 | 1.0 | EK01, BN01 |
| EK05 | Araştırma ağacı | 4 | 3 | 2 | 3 | 1.0 | EK01, KR05, BN01 |
| EK06 | Pazar | 3 | 2 | 2 | 2 | 1.0 | EK01, BN01, CN01 |
| EK07 | Canlılık Puanı ve Ada Seviyesi (AS 1–25; iki bölgeli eşik, AS 20 sonrası yenilik çarpanı; tavan 1.1–1.4'te 28/32/36/40) | 5 | 2 | 3 | 5 | 1.0 | EK01, BN02 |
| EK08 | Ekonomi simülatörü | 2 | 3 | 2 | -1 | 1.0 | TM03, EK01 |

EK08 negatif puanlıdır ama G7 kapısının kendisidir; zorunludur.

**Canlılar (CN)**

| Kimlik | Özellik | D | K | R | P | Sürüm | Bağımlılık |
|---|---|---|---|---|---|---|---|
| CN01 | NPC çekirdeği (program satırı, 8 tip, ekranda 8) | 3 | 3 | 2 | 1 | 1.0 | KR01, KR07 |
| CN02 | NPC istekleri | 3 | 2 | 2 | 2 | 1.0 | CN01, IL01 |
| CN03 | Sakin öyküleri ve hikâye çerçevesi | 3 | 2 | 1 | 3 | 1.0 | CN02 |
| CN04 | Evcil hayvanlar (3) | 3 | 2 | 1 | 3 | 1.0 | CN01 |
| CN05 | Ek hayvanlar ve fantastikler | 3 | 2 | 1 | 3 | 1.1+ | CN04, KR02 |

**İçerik sistemleri (IL)**

| Kimlik | Özellik | D | K | R | P | Sürüm | Bağımlılık |
|---|---|---|---|---|---|---|---|
| IL01 | Görev sistemi (koşul dili, tek balon, 60 görev) | 4 | 3 | 2 | 3 | 1.0 | TM01, TM03 |
| IL02 | Günlük 3 öneri | 2 | 1 | 1 | 2 | 1.0 | IL01 |
| IL03 | Ada Defteri (koleksiyon) | 4 | 2 | 1 | 5 | 1.0 | TM03, EK07 |
| IL04 | Başarımlar | 2 | 1 | 1 | 2 | 1.0 | IL01 |
| IL05 | Keşifler (gece/hava koşullu, keşif işaretleri) | 3 | 2 | 2 | 2 | 1.0 | SN08, IL03 |
| IL06 | Etkinlik çerçevesi ve 1 gömülü mevsim etkinliği | 3 | 3 | 2 | 1 | 1.0 | IL01, TM03 |
| IL07 | Haftalık yaratıcı tema (yerel) | 3 | 1 | 1 | 4 | 1.0 | IL06, SN04 |
| IL08 | Mini oyunlar (balık, ritim) | 3 | 3 | 2 | 1 | 1.0 | BN01, KR05 |
| IL09 | Örnek adalar ve yerel ziyaret modu | 3 | 2 | 1 | 3 | 1.0 | TM12, MG05 |
| IL10 | Ada Günlüğü | 4 | 2 | 1 | 5 | 1.1 | SN04, TM02 |
| IL11 | Keşif Balonu | 3 | 3 | 2 | 1 | 1.1 | BN05, EK02 |
| IL12 | Festival Bileti (tüketilmeyen, süresiz) | 3 | 3 | 2 | 1 | 1.1–1.2 | IL06, MG01 |
| IL13 | Anı Dükkânı | 3 | 2 | 1 | 3 | 1.2 | IL06 |
| IL14 | Yeni mevsim paketleri | 3 | 2 | 1 | 3 | 1.1–1.2 | IL06 |

**Mağaza, güvenlik, yedek (MG)**

| Kimlik | Özellik | D | K | R | P | Sürüm | Bağımlılık |
|---|---|---|---|---|---|---|---|
| MG01 | `Iap` eklentisi (StoreKit 2, Play Billing), yetki önbelleği, geri yükleme | 4 | 2 | 3 | 3 | 1.0 | TM04 |
| MG02 | Mağaza ekranı, tüketilmeyen paketler, Kurucu Paketi | 3 | 2 | 2 | 2 | 1.0 | MG01, MG03, EK01 |
| MG03 | Ebeveyn kapısı ve ebeveyn alanı | 4 | 2 | 4 | 2 | 1.0 | SN03 |
| MG04 | Çocuk Modu (varsayılan koruma, kelime seçici, harcama sınırı) | 4 | 2 | 3 | 3 | 1.0 | MG03, YR06 |
| MG05 | Dışa/içe aktarma (`.minik`) ve işletim sistemi yedeği | 4 | 2 | 2 | 4 | 1.0 | TM02 |
| MG06 | "Verilerimi sil" ve gizlilik ekranı | 2 | 1 | 2 | 1 | 1.0 | TM02, MG03 |
| MG07 | Ek diller (dil paketi) | 3 | 2 | 2 | 2 | 1.1–1.2 | TM07 |
| MG08 | Çoklu yerel profil (aynı cihazda kardeşler) | 3 | 3 | 3 | 0 | 1.1 | TM02, MG03 |

**Çevrim içi (CV)**

| Kimlik | Özellik | D | K | R | P | Sürüm | Bağımlılık |
|---|---|---|---|---|---|---|---|
| CV01 | Hesap bağlama (ebeveyn hesabı) | 4 | 4 | 4 | 0 | 1.5 | TM08, MG03 |
| CV02 | Bulut kayıt ve çatışma ekranı | 4 | 4 | 4 | 0 | 1.5 | CV01, TM02 |
| CV03 | Arkadaşlar (yan yana QR, ebeveyn kodu) | 4 | 3 | 4 | 1 | 1.5 | CV01 |
| CV04 | Çevrim içi salt-okunur ziyaret | 4 | 4 | 4 | 0 | 1.5 | CV02, CV03, IL09 |
| CV05 | Tepkiler (8 çıkartma) | 3 | 2 | 3 | 1 | 1.5 | CV04 |
| CV06 | CDN içerik teslimi | 3 | 3 | 3 | 0 | 1.5 | TM03, TM08 |
| CV07 | Uzaktan yapılandırma ve acil kapatma | 2 | 2 | 2 | 0 | 1.5 | TM09 |
| CV08 | Ürün analitiği (ebeveyn onaylı, birinci taraf) | 2 | 3 | 4 | -3 | 1.5 | TM11, CV01 |
| CV09 | İnci satışı (tüketilen, sunucu doğrulamalı) | 3 | 3 | 4 | -1 | 1.5 | CV01, MG01 |
| CV10 | Moderasyon hattı (sunucu filtresi, inceleme kuyruğu, şikâyet) | 2 | 4 | 5 | -5 | 1.5 | CV01 |
| CV11 | Derin bağlantı | 2 | 2 | 2 | 0 | 1.5 | CV04 |
| CV12 | Haftalık meydan okuma (gönderimli) | 4 | 3 | 4 | 1 | 1.6 | CV04, CV10, IL07 |
| CV13 | Herkese açık keşif rafları | 3 | 4 | 5 | -3 | 1.6 | CV12, CV10 |
| CV14 | Ada Kulübü | 3 | 3 | 3 | 0 | 1.6 | CV09, CV02 |
| CV15 | Bildirimler (isteğe bağlı, günde en fazla 1) | 1 | 2 | 3 | -3 | 1.5+ (aday) | CV01, MG03 |
| CV16 | Ebeveyn paneli (süre, harcama, sosyal özet) | 3 | 3 | 3 | 0 | 1.5 | CV01, MG03 |

CV10 en düşük puanlı özelliktir ama CV03, CV04, CV12, CV13'ün ön koşuludur: çevrim içi katmanın gerçek maliyetini gösterir (`docs/54` §3.4 karar kapısı).

**Gelecek (GL)**

| Kimlik | Özellik | D | K | R | P | Sürüm | Bağımlılık |
|---|---|---|---|---|---|---|---|
| GL01 | İkinci ada, biyomlar, dünya haritası | 3 | 4 | 3 | -1 | 2.0 | GL02 |
| GL02 | 96x96 ada ve chunk akışı (10.000+ nesne) | 3 | 4 | 4 | -2 | 2.0 | TM12 |
| GL03 | Plan pazarı (yalnızca Sikke) | 3 | 3 | 4 | -1 | 2.0 | CV10, YR07 |
| GL04 | İş birlikli inşa (ortak parsel, arkadaşa özel) | 3 | 5 | 5 | -4 | 2.0 | CV02, CV03 |
| GL05 | Yaratıcı paketleri (topluluk tasarımcıları) | 3 | 3 | 4 | -1 | Uzun vade | CV10, GL03 |
| GL06 | Mevsim arşivi | 3 | 2 | 1 | 3 | Uzun vade | IL13 |
| GL07 | Tablet/masaüstü sürümü | 2 | 3 | 2 | -1 | Uzun vade | TM04 |
| GL08 | Tema araçları (mod benzeri) | 3 | 4 | 4 | -2 | Uzun vade | AD06, TM05 |
| GL09 | Hediye gönderme | 2 | 3 | 5 | -4 | Uzun vade (aday) | CV03, CV09 |

### 3.4 Puandan çıkan uygulama sırası (1.0)

Katmanlar `docs/60` §3.3'ten alınmıştır. Her katmanda özellikler P azalan sırayla listelenir.

| Katman | Faz | Sıra |
|---|---|---|
| 0 | 1–2 | TM01, TM03, TM04 |
| 1 | 2 | TM02, TM09, TM05, TM07, TM08, TM11 |
| 2 | 2–3 | TM06, TM12, TM13, TM10 |
| 3 | 3 | AD01, SN03, SN01, SN02, KR07 |
| 4 | 4 | YL04, YL03, YL05, YL09, YL02, YL01, YL06, YL08, YL07 |
| 5 | 5 | YR04, YR10, YR13, YR02, YR03, YR06, YR11, YR16, YR17, YR09, YR01, YR05 |
| 6 | 5 | YR07, YR12, YR15, YR18, YR14 |
| 7 | 6 | KR03, KR01, KR02, KR04, KR05, KR06 |
| 8 | 7 | EK07, EK02, EK03, BN01, BN02, EK05, EK01, EK04, BN03, BN04, EK08 |
| 9 | 8 | SN04, SN05, SN12, SN11, SN06, CN01, SN07 |
| 10 | 9 | IL03, IL07, AD02, IL01, CN03, CN04, AD03, AD06, SN09, SN08, CN02, IL02, IL04, IL05, IL06, IL08, EK06, AD05, AD07, AD04 |
| 11 | 10 | MG05, MG01, IL09, MG04, MG03, MG02, YR08, MG06 |
| 12 | 11 | SN10 (kalan erişilebilirlik işleri) |

Not: TM08'in arayüzleri katman 1'de yazılır, sahte sunucu sözleşme testleri katman 11'de (Faz 10) tamamlanır. Katman 5'te YR01 ve YR05 en düşük puanlıdır ama diğerlerinin bağımlılığı olduğu için fiilen ilk yazılanlardır; sıra "bağımlılık önce" kuralıyla okunur. Katman 8'de EK01 diğerlerinin bağımlılığıdır.

### 3.5 Özellik ağacı (tam derinlik)

Biçim: girinti = hiyerarşi; köşeli parantez = özellik kimliği ve sürüm. Kimliği olmayan yapraklar üst özelliğin alt işleridir.

```
OYUN
- 1 Oyuncu
  - 1.1 Karakter
    - 1.1.1 Beden: 2.5 kafa boyu, ortak iskelet, beden vekili [KR02, 1.0]
    - 1.1.2 Yuvalar [KR01, 1.0]
      - yüz: saç, sakal/bıyık, kaş, göz, yüz detayı, ten
      - giysi: üst, ceket, alt, ayakkabı
      - aksesuar: şapka, gözlük, küpe, kolye, bilezik/saat, çanta, maske, sırt, efekt
    - 1.1.3 Tam oturma [KR02, 1.0]
      - katman kabukları (ten 0, iç +1, üst/alt +2, ceket +4, aksesuar +6)
      - bağlantı çerçeveleri (başÜstü, alın, burunKöprüsü, kulak, boyun, omuz, sırt, bel, bilek, el, ayak)
      - kapsama kuralları (kaplar / ister, saç kırpma, küpe gizleme)
      - ağırlık aktarımı
      - oturma testi (ikili kombinasyon x 20 poz), temas sayfası
    - 1.1.4 Renk ve baskı: 1–3 renk kanalı, Resim Tahtası baskısı [KR03, YR11, 1.0]
    - 1.1.5 Gardırop ve kıyafet yuvaları, hızlı değiştir [KR03, 1.0]
    - 1.1.6 Animasyon: yürüyüş, boşta, poz, emote, etkinlik klipleri [KR04, 1.0]
  - 1.2 Eğilimler (10 iz, 1–10 seviye, en yüksek 3 rozet) [KR06, 1.0]
    - kişilik: boşta davranış, diyalog tonu
  - 1.3 Yaşam
    - dokun-git hareket, yol bulma [KR07, 1.0]
    - etkinlik noktaları (oku, otur, ye, spor, çal, bahçe, zanaat, uyu) [KR05, 1.0]
    - İlham (tavan 100 -> 300) [KR05, 1.0]
  - 1.4 Hayvanlar
    - 3 hayvan, dostluk yolu, takip, kozmetik [CN04, 1.0]
    - ek hayvanlar, fantastikler [CN05, 1.1+]
  - 1.5 Profil ve ayarlar
    - yerel profil (playerId, deviceId) [TM02, 1.0]
    - çoklu yerel profil [MG08, 1.1]
    - hesap bağlama [CV01, 1.5]
    - ayarlar: ses, titreşim, erişilebilirlik, el düzeni, etiket göster [SN10, 1.0]
- 2 Ada
  - 2.1 Parseller
    - 8x8 parsel, başlangıç 4, tavan 36 (1.0'da 22, 1.1'de 26, 1.2'de 30, 1.3'te 33, 1.4'te 36) [AD01, AD02, 1.0]
    - serbest komşu seçimi, sis perdesi
    - keşif işaretleri, kilometre taşı projeleri [AD02, 1.0]
    - 96x96 ve ek adalar [GL02, GL01, 2.0]
  - 2.2 Arazi
    - zemin boyası (çim, kum, taş, yol, kar) [AD03, 1.0]
    - yükseklik {-1, 0, 1, 2, 3}, rampa, otomatik kenar [AD04, 1.0]
    - su, kıyı geçişleri [AD04, 1.0]
    - bölge/bitki fırçası [1.0, docs/57 madde 11]
  - 2.3 Binalar
    - 16 bina [BN01, 1.0]; kalan 8 bina [BN05, 1.1–1.2]
    - yükseltme L1–5 [BN02, 1.0]; L6–7 [BN06, 1.1]
    - uzmanlaşma L4 [BN03, 1.0]
    - dış kaplama [BN04, 1.0]
    - iç mekân (Ev) [BN07, 1.2]
    - kapı yönü ve erişim doğrulaması [BN01, 1.0]
  - 2.4 Dekor
    - katalog (180 dekor), tarif + malzeme modeli [YL03, EK03, 1.0]
    - yol/çit/duvar çizgi-sürükle, otomatik köşe [YL06, 1.0]
    - ışık veren nesneler ve gece bütçesi [YL08, 1.0]
  - 2.5 Bölgeler: etiket, ad, müzik/ambiyans katmanı [AD05, 1.0]
  - 2.6 Tema: 2 tema, parsel bazında [AD06, 1.0]; ek temalar [1.1+]; tema araçları [GL08]
  - 2.7 Zaman ve hava
    - gün/gece 40 dk, 4 evre [SN08, 1.0]
    - Gök Kadranı [SN09, 1.0]
    - hava ön ayarları [AD07, 1.0]
    - mevsim görünümü seçimi [1.2, docs/57 madde 24]
  - 2.8 Yerleştirme
    - doğrulayıcı (10 durum), çakışma matrisi, düzeltmeler [YL01, 1.0]
    - snap önceliği: soket, yüzey, kılavuz, ızgara, serbest [YL02, 1.0]
    - bağlamsal halka: döndür, çoğalt, yükseklik, ölçek, renk, sakla, sil [YL03, 1.0]
    - çoklu seçim, grup, hizala/dağıt [YL07, 1.0]
    - Detay Puanı [YL08, 1.0]
- 3 Yaratım
  - 3.1 Parçalar
    - temel parçalar, bedelsiz (60) [YR04, 1.0]
    - özel parça aileleri (araştırma, uzmanlaşma, paket) [EK05, BN03, MG02, 1.0]
    - kendinden destekli parçalar (balon, bulut, ip, mıknatıs taşı) [YR02, 1.0]
  - 3.2 Birleştirme
    - soket tipleri ve mıknatıs (12 px) [YR01, 1.0]
    - yüzey teması (>= %10) [YR02, 1.0]
    - destek grafı, desteksiz parça hayaleti, tek dokunuş düzeltme [YR02, 1.0]
  - 3.3 Kademeler [YR03, 1.0]
    - Kolay Yapı (6 düğme, yalnızca mıknatıs)
    - Serbest Yapı (konum, dönüş, ölçek, renk, çoğalt, aynala, grupla, tutamaç)
    - Usta Yapı (itme okları, simetri, dizi, kılavuz, kat kesiti, palet yönetimi) [YR18, 1.0]
  - 3.4 Biçim ve görünüm
    - şekil tutamaçları [YR09, 1.0]
    - renk kanalları, parametrik desen, palet, damlalık [YR10, 1.0]
    - Resim Tahtası [YR11, 1.0]
    - desen üreteci [YR23, 1.2]
  - 3.5 Davranış
    - Canlandır (en çok 8 hareketli parça) [YR12, 1.0]
    - Yaşayan eser [YR19, 1.1]
    - Ezgi Kutusu [YR20, 1.1]
    - Kural blokları [YR22, 1.2]
  - 3.6 Bütçe ve sağlık
    - parça bütçesi 40 -> 80 -> 150 [YR01, 1.0]; 300 [YR24, 1.2]
    - boyut kutusu 8x8x12 [YR01, 1.0]; 16x16x20 [YR25, 2.0]
    - Yaratım Sağlığı [YR17, 1.0]
  - 3.7 Bitirme
    - pişirme, LOD1, gölge vekili, önbellek [YR05, 1.0]
    - adlandırma, amblem, plaka [YR06, 1.0]
  - 3.8 Plan
    - kaydet / yeniden kur, 200 yuva [YR07, 1.0]
    - plan kodu, QR, dosya [YR08, 1.0]
    - geriye uyum: remap, miras mesh [YR07, 1.0]
    - yayınlama [CV12, 1.6]; pazar [GL03, 2.0]
  - 3.9 Destekleyiciler
    - Serbest Atölye [YR13, 1.0]
    - iç içe modüller [YR14, 1.0]
    - aç ve değiştir [YR15, 1.0]
    - İlham kartları, İlham panosu [YR16, 1.0]
    - Sahne modu [YR21, 1.2]
    - Usta İşleri [YR25, 2.0]
  - 3.10 Güven ağı
    - geri al / yinele (100 / 200 adım) [YL04, 1.0]
    - Geri Dönüşüm Kutusu [YL05, 1.0]
    - otomatik taslak kaydı [TM02, 1.0]
- 4 İlerleme
  - 4.1 Canlılık Puanı ve Ada Seviyesi [EK07, 1.0]
  - 4.2 Araştırma ağacı [EK05, 1.0]
  - 4.3 Görevler [IL01, 1.0]
    - öğretici, hikâye, bina, koleksiyon, keşif, zanaat, yaratıcı, mevsim
    - günlük 3 öneri [IL02, 1.0]
    - sosyal görevler [1.5]
  - 4.4 Ada Defteri [IL03, 1.0]
    - sayfalar: mobilya, dekor, kıyafet, saç, hayvan, bina, malzeme, tema, müzik, keşif, başarım, yaratımlar
  - 4.5 Başarımlar [IL04, 1.0]
  - 4.6 Keşifler [IL05, 1.0]
  - 4.7 Ada Günlüğü [IL10, 1.1]
  - 4.8 Usta İşleri [YR25, 2.0]
- 5 Ekonomi
  - 5.1 Para birimleri: Sikke, İlham, İnci (1.0'da yalnızca kazanılır), etkinlik jetonu [EK01, 1.0]
  - 5.2 Malzemeler: ham 6, işlenmiş 4; Depo tavanı [EK01, EK04, 1.0]
  - 5.3 Toplama [EK02, 1.0]; Keşif Balonu [IL11, 1.1]
  - 5.4 Zanaat [EK03, 1.0]
  - 5.5 Pazar [EK06, 1.0]
  - 5.6 Mağaza
    - tüketilmeyen paketler, Kurucu Paketi [MG02, 1.0]
    - Festival Bileti [IL12, 1.1–1.2]
    - İnci satışı [CV09, 1.5]
    - Ada Kulübü [CV14, 1.6]
  - 5.7 Yetkiler: mağazadan okuma, yerel önbellek, geri yükleme [MG01, 1.0]
  - 5.8 Simülatör [EK08, 1.0]
- 6 Canlılar
  - 6.1 NPC [CN01, 1.0]
    - program satırı, hedef noktası, 4 Hz tick, ekranda 8
    - tipler (1.0: 8 tip)
  - 6.2 İstekler [CN02, 1.0]
  - 6.3 Sakin öyküleri [CN03, 1.0]
  - 6.4 Ambiyans yaşamı: kuş sürüsü, yaprak, su [SN07, 1.0]
- 7 Sosyal
  - 7.1 Dışa paylaşım: foto, kart, plan kodu [SN05, YR08, 1.0]
  - 7.2 Örnek adalar ve yerel ziyaret modu [IL09, 1.0]
  - 7.3 Arkadaşlar [CV03, 1.5]
  - 7.4 Çevrim içi ziyaret [CV04, 1.5]
  - 7.5 Tepkiler [CV05, 1.5]
  - 7.6 Meydan okuma [IL07 yerel, 1.0; CV12 gönderimli, 1.6]
  - 7.7 Keşif rafları [CV13, 1.6]
  - 7.8 Moderasyon: yerel filtre [YR06, 1.0]; sunucu hattı [CV10, 1.5]
  - 7.9 Güvenlik: ebeveyn kapısı [MG03], Çocuk Modu [MG04], veri silme [MG06] (1.0); ebeveyn paneli [CV16, 1.5]
  - 7.10 İş birlikli inşa [GL04, 2.0]
- 8 Sunum
  - 8.1 Kamera [SN01, 1.0]
  - 8.2 Girdi [SN02, 1.0]
  - 8.3 Arayüz: HUD, Kur, Ben, Defter, Dünya [SN03, 1.0]
  - 8.4 Metinsiz oynanabilirlik [SN11, 1.0]
  - 8.5 Foto modu [SN04, 1.0]; yörünge klibi [SN13, 1.1]
  - 8.6 Paylaşım kartları [SN05, 1.0]
  - 8.7 Ses [SN06, 1.0]
  - 8.8 VFX [SN07, 1.0]
  - 8.9 Erişilebilirlik [SN10, 1.0]
  - 8.10 Öğretici [SN12, 1.0]
- 9 Canlı operasyon
  - 9.1 Etkinlik paketleri (gömülü) [IL06, 1.0]; mevsim paketleri [IL14]; Anı Dükkânı [IL13]
  - 9.2 İçerik teslimi: uygulama içi manifest [TM03, 1.0]; CDN [CV06, 1.5]
  - 9.3 Bayraklar: yerel [TM09, 1.0]; uzaktan [CV07, 1.5]
  - 9.4 Analitik: yerel tampon [TM11, 1.0]; ürün analitiği [CV08, 1.5]
  - 9.5 Bildirim [CV15, aday]
- 10 Temel
  - 10.1 Komut çekirdeği [TM01]
  - 10.2 Kayıt ve geçiş [TM02]; yedekler [YL09, MG05]
  - 10.3 Senkron: arayüz + sözleşme testi [TM08, 1.0]; bulut [CV02, 1.5]
  - 10.4 Platform [TM04], yaşam döngüsü [TM13]
  - 10.5 İçerik hattı [TM03], geometri kiti [TM05], ikon sistemi [TM06]
  - 10.6 Yerelleştirme [TM07]; ek diller [MG07]
  - 10.7 Render altyapısı [TM12]
  - 10.8 Hata ayıklama ve QA araçları [TM10], simülatör [EK08]
```

## 4. Veri

Matris, doküman dışında makinece okunur bir dosya olarak da tutulur (G0 çelişki taraması ve `docs/60` graf doğrulaması için). Şema `docs/47` kapsamında değildir; bu bir üretim yönetimi dosyasıdır.

```json
{
  "id": "YR05",
  "name": "Pişirme ve pişirme önbelleği",
  "group": "YR",
  "value": 4,
  "complexity": 4,
  "risk": 4,
  "release": "1.0",
  "mandatory": true,
  "dependsOn": ["YR01", "TM12"],
  "docs": ["14", "37"],
  "gate": "G5"
}
```

Türetilen alan dosyaya yazılmaz, betikle hesaplanır: `priority = 2*value - complexity - risk`. `layer` alanı `docs/60` §3.3'teki faz katmanıdır; betik her özelliğin katmanının bağımlılıklarının katmanından küçük olmadığını denetler.

## 5. Hata durumları

| Durum | Neden | Önleme | Tespit | Kurtarma |
|---|---|---|---|---|
| Bağımlılık döngüsü | Yeni satır eklenirken geri yönlü bağımlılık yazıldı | Bağımlılık yalnızca daha düşük katmana verilebilir | Graf betiği topolojik sıralamada hata verir | Döngüdeki kenar bir olaya/arayüze çevrilir (`docs/60` §3.4) |
| Puan kayması | Aynı özelliğe iki dokümanda farklı D/K/R | Tek kaynak bu dosya; diğerleri kimlikle atıf verir | G0 taraması: `docs/52` ile alan karşılaştırması | Bu dosya esas alınır, diğeri düzeltilir |
| Yetim özellik | Ağaçta var, matriste yok (ya da tersi) | Her yaprakta kimlik zorunlu | Betik: ağaçtaki kimlik kümesi = matristeki kimlik kümesi | Eksik satır eklenir ya da yaprak üst özelliğe bağlanır |
| Sürüm çelişkisi | Özellik 1.0, bağımlılığı 1.1 | Satır eklerken bağımlılık sürümü denetlenir | Betik: `release(dep) <= release(feature)` | Özellik ileri, ya da bağımlılık geri alınır (ADR) |
| Kapsam şişmesi | 1.0'a satır eklendi, çıkarılan yok | Ekle-çıkar kuralı | 1.0 satır sayısı ve toplam K değeri izlenir (§8) | Kesme sırası uygulanır (`docs/52` §3.5) |

## 6. Test ve kabul ölçütleri

- Matristeki her satırın D, K, R değeri §3.1'deki bir ölçüt cümlesine dayandırılabilir (gözden geçirmede rastgele 10 satır sorgulanır).
- Graf betiği: döngü yok, yetim yok, sürüm çelişkisi yok.
- Plan §10.3'teki 25 satırın her biri bu tablodaki bir ya da birkaç satıra eşlenir ve değerleri aşılmaz.
- 1.0 sütunundaki her özellik `docs/52` §3.2'de beş alanla yer alır; 1.0 dışındaki her özellik `docs/54` ya da `docs/55`'te bir sürüme atanmıştır.
- Ağaçtaki 1.0 yapraklarının tamamı plan §10.2'nin 1.0 satırıyla örtüşür.

## 7. Bağımlılıklar

- `docs/00` §10.3, §10.4 (kaynak tablo ve kök dallar).
- `docs/52` (1.0 satırlarının beş alanlı açıklaması), `docs/54`, `docs/55` (sonraki sürümler).
- `docs/60` (katmanlar ve graf).
- `docs/56` (R = 4–5 satırların risk kayıtları).

## 8. Yeni sabitler (öneri)

| Sabit | Değer | Not |
|---|---|---|
| Özellik kimliği biçimi | iki harf grup + iki rakam (`YR05`) | Yalnızca üretim yönetimi için; içerik kimliği biçimiyle (`alan.kategori.isim_nn`) karışmaz |
| Grup kodları | TM, SN, AD, YL, YR, KR, BN, EK, CN, IL, MG, CV, GL | - |
| Öncelik formülü | `P = 2D - K - R` | Plan §10.3 ile aynı |
| 1.0 özellik sayısı | 97 | Ekle-çıkar kuralının tabanı |
| 1.0 toplam karmaşıklık | 1.0 satırlarının K toplamı = 247 | Kapsam şişmesi alarmı: toplam 260'ı aşarsa kesme sırası devreye girer |
| Kapı zorunlu R eşiği | R = 5 | YR01, KR02: kapı geçilmeden içerik büyütülmez |
| 1.0'daki 16 bina | Ev, Atölye, Depo, Usta Kulübesi, Bahçe, Koru ve Taş Ocağı, Hayvan Köşesi, İskele, Kütüphane, Laboratuvar, Gözlemevi, Müzik Stüdyosu, Spor Sahası, Kafe, Pazar, Meydan | G0'da kapatıldı: kesin liste `docs/10` ile aynı; 1.1: Terzi, Liman, Müze, Sanat Stüdyosu; 1.2: Sera, Foto Stüdyosu, Plaj ve Havuz, Oyun Parkı |
| MG08 (çoklu yerel profil) | 1.1 | Planda yok; `docs/57` madde 107 |
