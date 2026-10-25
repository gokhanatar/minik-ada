# 52 — MVP (1.0) Kapsamı ve "Bitti" Tanımı

> Kapsam: 1.0 — bu dosya yalnızca 1.0'ı tanımlar. 1.1–1.2, 1.5, 1.6 için `docs/54`; 2.0 ve uzun vade için `docs/55`.

## 1. Amaç ve ilkeler

- MVP = **1.0 = mağazada satılan, tamamen çevrimdışı çalışan oyun** (K0). "Prototip" değildir; dikey dilim (`docs/53`) kanıt, 1.0 üründür.
- 1.0 çekirdek fanteziyi ("bana ait minik bir dünya") tek başına taşımalıdır: ada kur, karakterini giydir, kendi nesneni yarat, fotoğrafını paylaş. Bunlardan biri eksikse 1.0 çıkmaz.
- Her özellik için brifin 83. bölümünün istediği beş alan verilir: **neden var, bağımlılık, geliştirme karmaşıklığı, oyuncu değeri, zorunlu mu**.
- Karmaşıklık (K) ve oyuncu değeri (D) puanları `docs/59` §3.1 ölçütleriyle verilmiştir ve o dosyadaki değerlerle aynıdır.
- Kapsam eklemesi ancak bir şey çıkarılarak yapılır (plan §11.2). Çıkarma sırası §3.5'te önceden bellidir; takvim sıkışınca tartışılmaz, uygulanır.
- 1.0'da **olmayan** şeyler de kapsamın parçasıdır (§3.4): bir şeyi bilinçli olarak yapmamak, yarım yapmaktan iyidir.

## 2. Kararlar

| Karar | 1.0 kapsamına etkisi |
|---|---|
| K0 | Sunucu, hesap, bulut kayıt, arkadaş, çevrim içi ziyaret yok. Yerine: işletim sistemi yedeği, `.minik` dışa/içe aktarma, plan kodu, gömülü örnek adalar. |
| K1 | Yığın: TypeScript + Babylon.js + Svelte 5 + Capacitor. G1 geçmezse Godot 4; kapsam listesi değişmez. |
| K3 | AS 1–25 (1.0 tavanı). Oyuncu seviyesi yok. |
| K4, K11 | Sikke, İlham, İnci (yalnızca kazanılır), 10 malzeme, etkinlik jetonu. İnci ve yetkiler `wallet` modülünde izole. |
| K5, K12 | Mağaza: yalnızca tüketilmeyen ürünler + Kurucu Paketi. StoreKit 2 ve Play Billing. Üçüncü taraf veri toplayan SDK yok. |
| K13, K19 | Tüm modeller ve ikonlar koddan üretilir. Hazır kit, emoji, ikon fontu yok. |
| K14, K18 | Hedef 4+. Oyun yazı okumadan oynanır. Yaş sorulmaz; herkes çocukmuş gibi korunur. |
| K15 | Oyunda sıfır zamanlayıcı, sıfır bildirim. |
| K16 | Gün/gece 40 dakikalık döngü + Gök Kadranı. |
| K17 | Yalnızca Türkçe; i18n altyapısı eksiksiz. |
| K20 | Temel yapı parçaları bedelsiz ve sınırsız; palet ilk günden tam; Serbest Atölye bedelsiz. |

## 3. Kurallar ve akışlar

### 3.1 1.0 içerik miktarları

| Kalem | Miktar | Kaynak |
|---|---|---|
| Parsel | başlangıç 4, 1.0 tavanı 22 (AS 25); ada alanı 48x48 hücre = 36 parsel baştan hazır (1.1: 26, 1.2: 30, 1.3: 33, 1.4: 36) | plan §3.1 |
| Ada Seviyesi | AS 1–25 | plan §10.2 |
| Bina | 16 bina x 5 seviye (L4'te uzmanlaşma) | plan §10.2; kesin liste §8 (`docs/10` ile aynı) |
| Yapı parçası | 60 (ilkel + mimari) | plan §8 |
| Dekor | 180 | plan §8 |
| Karakter parçası | 120 (19 yuvanın tamamı dolu) | plan §8 |
| Hayvan | 3 | plan §10.2 |
| Tema | 2 | plan §3.9 |
| Tarif | 40 | plan §8 |
| Görev | 60 | plan §8 |
| Etkinlik | 1 gömülü mevsim etkinliği + haftalık yaratıcı tema listesi | plan §3.11 |
| NPC tipi | 8 | plan §10.2 |
| Yaratım bütçesi | 40 -> 80 -> 150 parça; boyut kutusu 8x8x12 | plan §4.8 |
| Yerel plan yuvası | 200 | plan §4.11 |
| Örnek ada | §8'de önerilen sayı | plan §3.12 |
| Dil | Türkçe (yayınlanan) + 4 sahte dil (yalnızca test) | plan §5.5 |
| Mini oyun | 2 (balık, ritim) | plan §12 |

### 3.2 Özellik listesi (beş alan)

Sütunlar: **Neden var** | **Bağımlılık** (özellik kimliği, `docs/59`) | **K** = geliştirme karmaşıklığı 1–5 | **D** = oyuncu değeri 1–5 + tek cümle | **Zorunlu** = Evet / Hayır (kesme sırası numarasıyla, §3.5).

**Temel**

| Kimlik | Özellik | Neden var | Bağımlılık | K | D ve oyuncu değeri | Zorunlu |
|---|---|---|---|---|---|---|
| TM01 | Komut çekirdeği, değişmez durum, olay yolu, tamsayı koordinat | Her değişikliğin tek yazma yolu: geri al, kayıt günlüğü, analitik ve ileride senkron aynı mekanizmadan çıkar (K9). NaN/kayma sınıfını kökten keser (K8). | - | 3 | 5 — Oyuncu görmez; "hiçbir şey kaybolmaz, her şey geri alınır" hissinin kaynağı. | Evet |
| TM02 | Kayıt sistemi | Oyuncu adasını asla kaybetmemeli. Atomik yazma, son 3 anlık görüntü, komut günlüğü, geçiş zinciri, tek nesne karantinası. | TM01, TM03, TM04 | 3 | 5 — Aylarca emek verilen adanın güvencesi. | Evet |
| TM03 | İçerik şemaları, derleyici, doğrulayıcı | Yeni içerik = veri + varlık, kod değil (sütun 6). Hatalı içerik derlemede yakalanır. | - | 3 | 4 — Dolaylı: düzenli içerik güncellemesi ve bozuk öğe görmeme. | Evet |
| TM04 | Platform arayüzleri ve web sahteleri | Oyun tarayıcıda tam oynanabilmeli ki otomatik test ve hızlı geliştirme döngüsü çalışsın. | - | 2 | 2 — Dolaylı: daha az hata. | Evet |
| TM05 | Geometri kiti ve Geo Studio | Sanat ekibi yok (K13). Bütün modeller, LOD'lar, çarpışma kutuları ve ikonlar reçeteden üretilir. | TM03 | 5 | 5 — Oyunun bütün görünümü ve parçaların "tam oturması" buradan gelir. | Evet |
| TM06 | İkon sistemi | İkon bu oyunun ana dilidir (K18, K19). Okumayan çocuk yalnızca ikonla oynar. | TM05 | 3 | 5 — Her düğme, her istek, her durum ikonla anlatılır. | Evet |
| TM07 | i18n altyapısı, Türkçe paket, sahte diller | Metin koda gömülmez; sonradan dil eklemek yeniden yazım gerektirmez (K17). | TM03 | 3 | 3 — 1.0'da Türkçe oyuncu düzgün dizilmiş metin görür; sonraki dillerin ön koşulu. | Evet |
| TM08 | Servis arayüzleri, Local/Null uygulamaları, sözleşme testleri | 1.0 kodunda "çevrim içi yok" varsayımı gömülü olmamalı (plan §7.10). 1.5'in bedelini bugünden düşürür. | TM01 | 2 | 2 — 1.0'da sıfır; 1.5'te hesabın, bulutun ve ziyaretin sorunsuz gelmesi. | Evet |
| TM09 | Özellik bayrakları (yerel) | Dünya sekmesindeki kapalı alt sekmeler ve deneysel özellikler koddan silinmeden kapalı tutulur. | TM01 | 1 | 2 — Dolaylı. | Evet |
| TM10 | Hata ayıklama menüsü, QA botları, sentetik ada üretici | Kapıların (G2, G4, G9) ölçüm araçları. Brif bölüm 97–98: üretim kalitesi için zorunlu. | TM01, TM12 | 3 | 1 — Yalnızca iç kullanım. | Evet |
| TM11 | Yerel analitik tamponu, tanılama günlüğü, destek kodu | Cihazdan veri çıkmadığı için (K12) destek ve beta geri bildirimi yalnızca oyuncunun elle dışa aktardığı günlükle yapılır. | TM01, TM04 | 2 | 2 — Sorun yaşayan oyuncuya yardım edilebilmesi. | Evet |
| TM12 | Chunk render, instancing, LOD, kalite profilleri | Min cihazda 5.000 nesnede 30 fps hedefi başka türlü tutmaz. | TM04, TM05 | 4 | 4 — Yoğun adada akıcılık; ısınmayan telefon. | Evet |
| TM13 | Yaşam döngüsü, grafik bağlamı kurtarma, yetenek denetimi | Arka plana gidip dönen oyun siyah ekranla açılmamalı; desteklenmeyen cihaz çökme yerine net mesaj görmeli. | TM04, TM12 | 2 | 2 — Oyunun "bozuk" görünmemesi. | Evet |

**Sunum**

| Kimlik | Özellik | Neden var | Bağımlılık | K | D ve oyuncu değeri | Zorunlu |
|---|---|---|---|---|---|---|
| SN01 | Kamera | Minyatür/diorama hissinin kaynağı (dar FOV); parça hassasiyetinden tüm adaya kadar yakınlaşma. | TM12 | 3 | 5 — Her saniye kullanılır. | Evet |
| SN02 | Jest durum makinesi | Kamera döndürürken kazara nesne taşımayı imkânsız kılar (plan §5.2). | SN01, TM04 | 3 | 5 — "Oyun beni dinliyor" hissi. | Evet |
| SN03 | HUD ve bilgi mimarisi | 11 sekme yerine 4 düğme; yeni oyuncu yalnızca Kur ve Ben görür. | TM06, TM07 | 3 | 5 — Kaybolmadan her yere ulaşma. | Evet |
| SN04 | Foto modu | Oyun doğal olarak paylaşılacak içerik üretmeli; kırpma gerekmemeli. | SN01 | 2 | 4 — Adayı en güzel haliyle gösterme. | Evet |
| SN05 | Paylaşım kartı ve sistem paylaşım sayfası | Tek SDK olmadan tüm platformlara paylaşım; 1.0'ın tek "sosyal" yüzeyi. | SN04, TM04 | 2 | 4 — "Bunu ben yaptım" demenin yolu. | Evet |
| SN06 | Ses sistemi | Oyuncak hissi (sütun 3): her yerleştirme malzemeye göre ses verir; katmanlı müzik tekrar yorgunluğunu önler. | TM03, TM04 | 3 | 4 — Dokunuşların tatmini; ayrıca okumayan çocuk için ikinci anlatım kanalı. | Evet |
| SN07 | VFX ve canlılık detayları | Ada "yaşıyor" görünmeli: yaprak, su, kuş, konfeti. | TM12 | 2 | 3 — Boş dururken bile izlenen bir dünya. | Evet |
| SN08 | Gün/gece döngüsü | Atmosfer + gece keşifleri + foto ışığı; gerçek saate bağlı değil (K16). | TM12 | 2 | 3 — Gün batımı ve tek tek yanan ışıklar. | Evet |
| SN09 | Gök Kadranı | Kimse saatinden dolayı cezalandırılmaz: oyuncu zamanı seçer (K16). | SN08, BN01 | 1 | 3 — İstediği ışıkta oynama ve fotoğraf çekme. | Evet |
| SN10 | Erişilebilirlik temeli | Metin ölçeği, renk körü güvenli durum ikonları, yüksek karşıtlık, azaltılmış hareket, el düzeni, tek parmak karşılıkları. | SN03 | 2 | 3 — Daha çok insanın oynayabilmesi; 4–6 yaş motor becerisi için de gerekli. | Evet |
| SN11 | Metinsiz oynanabilirlik | K18: 4–6 yaş okuyamaz. Resimli istek, nokta/kavanoz miktar gösterimi, sesli yönlendirme, `empty` derleme. | TM06, SN03, SN06 | 3 | 5 — Okumayan çocuk tek başına oynar. | Evet |
| SN12 | İlk 60 dakika öğretici akışı | Duvar yazısı olmadan, parmak hayaleti ve karakterin bizzat göstermesiyle öğretim (`docs/61`). | YL01, YR03, KR03, BN02, SN11 | 3 | 5 — İlk oturumda sık ödül ve ilk yaratım. | Evet |

**Ada**

| Kimlik | Özellik | Neden var | Bağımlılık | K | D ve oyuncu değeri | Zorunlu |
|---|---|---|---|---|---|---|
| AD01 | Ada ve parsel modeli, arazi görünümü | Oyunun sahnesi. | TM01, TM12 | 3 | 5 — "Benim adam". | Evet |
| AD02 | Parsel genişleme, keşif işaretleri, kilometre taşı projeleri | İlerleme özgürlük açar: hangi komşu parselin açılacağını oyuncu seçer, ada şekli kişiye özgü olur. | AD01, EK01, EK07 | 2 | 4 — Sisin kalkması ve yeni boş alan. | Evet |
| AD03 | Arazi boyama | Tema bölgeleri zeminden başlar; ucuz ve güvenli ilk arazi aracı. | AD01 | 2 | 3 — Yol, kumsal, karlı köşe. | Evet |
| AD04 | Arazi yüksekliği, su, otomatik kenarlar | Düz ada tekdüzedir; 5 ayrık seviye imkânsız geometri üretmeden tepe ve gölet verir. | AD03, KR07, YL01 | 4 | 3 — Tepedeki ev, göletli bahçe. | Evet (ADR ile kesme adayı 3) |
| AD05 | Bölge etiketleme | Tema bölgeleri sabit kodlanmaz; oyuncu alanı adlandırır, müzik/ambiyans değişir. | AD01, SN06 | 2 | 2 — "Burası benim Japon bahçem". | Hayır (3) |
| AD06 | Tema (2 tema) | Zemin/ağaç/su/gök setini değiştirir; ilerlemeye dokunmaz. | AD01, TM03 | 2 | 3 — Tropik ile orman arasında seçim. | Evet |
| AD07 | Hava ön ayarları | Atmosfer ve foto çeşitliliği; yağmur "vay" anı. | SN08 | 2 | 2 — İlk yağmur ve birikintiler. | Hayır (1) |

**Yerleştirme**

| Kimlik | Özellik | Neden var | Bağımlılık | K | D ve oyuncu değeri | Zorunlu |
|---|---|---|---|---|---|---|
| YL01 | Yerleştirme doğrulayıcı, hayalet, çakışma matrisi | Geçersiz aday asla duruma yazılmaz; oyuncu "neden olmuyor"u renk + piktogram + sesle anlar. | TM01, AD01, SN02 | 4 | 5 — Yerleştirmenin kendisi. | Evet |
| YL02 | Snap ve ızgara hibriti | Katı ızgara yaratıcılığı boğar, tam serbestlik hizalamayı zorlaştırır; öncelik sırası ikisini birleştirir. | YL01 | 3 | 5 — Parçaların "tık" diye oturması. | Evet |
| YL03 | Kur modu: katalog, envanter, bağlamsal halka | Binlerce nesneyi resimle bulma; seçili nesnede tek halkada tüm eylemler. | YL01, SN03 | 3 | 5 — Aradığını bulma hızı. | Evet |
| YL04 | Geri al / yinele | Brif bölüm 53: zorunlu. Denemek bedelsiz olmalı. | TM01 | 2 | 5 — Hata yapma korkusunun olmaması. | Evet |
| YL05 | Geri Dönüşüm Kutusu, sakla/sil, onaylar | Tek yanlış dokunuşla büyük yaratım kaybolmamalı. | YL04, TM02 | 2 | 4 — Silinen şeyin geri gelmesi. | Evet |
| YL06 | Çizgi-sürükle yerleştirme, otomatik köşe | Yol ve çiti tek tek koymak eziyettir. | YL02 | 3 | 4 — Bir sürüklemede çit. | Evet |
| YL07 | Çoklu seçim, grup, hizala/dağıt | Bölge taşıma ve düzenli dizilim. | YL03 | 3 | 3 — 20 nesneyi tek harekette taşıma. | Hayır (5) |
| YL08 | Detay Puanı bütçesi ve göstergesi | Performansın dürüst sınırı; ışık bütçesi dahil. | YL01, TM12 | 2 | 3 — Adanın neden "dolduğunu" anlama. | Evet |
| YL09 | Günlük ada yedeği, adlandırılmış anlık yedek | "Bölgeyi temizle" pişmanlığının ve bozuk kaydın son çaresi. | TM02 | 1 | 4 — Dünkü adaya dönebilme. | Evet |

**Yaratım**

| Kimlik | Özellik | Neden var | Bağımlılık | K | D ve oyuncu değeri | Zorunlu |
|---|---|---|---|---|---|---|
| YR01 | Yaratım Editörü çekirdeği | Oyunun varlık nedeni (K20): hazır nesnelerin ötesinde kendi nesneni kurmak. | YL01, YL02, YL04 | 5 | 5 — "Bu fener oyunda yoktu, ben yaptım". | Evet |
| YR02 | Destek grafı | Bağlı olmayan parça havada durmamalı; fizik olmadan, deterministik. Kopan parça düşmez, kaybolmaz, hayalet olur. | YR01 | 3 | 5 — Yapının "gerçek" hissi, işinin bozulmaması. | Evet |
| YR03 | Üç kademe | Alt sınır alçak, üst sınır yüksek, duvar yok: aynı editör 4 yaşa "lego", yetişkine "tasarım aracı". | YR01, YR02 | 3 | 5 — Herkes kendi seviyesinde başlar. | Evet |
| YR04 | Bedelsiz temel parçalar | "Malzemem bitti, yapamıyorum" anı editörde yaşanmamalı (K20). | TM05, YR01 | 2 | 5 — Sınırsız oyuncak kutusu. | Evet |
| YR05 | Pişirme ve önbellek | 150 parçalı yaratım adada 1–2 çizim çağrısı olmalı; aksi halde bütçe tutmaz. | YR01, TM12 | 4 | 4 — Çok yaratım koysa da akıcı ada. | Evet |
| YR06 | Adlandırma, amblem, yerel filtre, kelime seçici | Ad vermek sahiplenmektir; okumayan çocuk amblemle ad verir. Filtre, paylaşım kartına uygunsuz ad çıkmasını önler. | YR01, TM06 | 2 | 4 — Plakaya çakılan ad. | Evet |
| YR07 | Plan kaydet / yeniden kur | Yaratımı çoğaltma, taşıma, saklama; geriye uyum (remap, miras mesh). | YR05, TM02 | 3 | 4 — Tek dokunuşla yeniden kurma. | Evet |
| YR08 | Çevrimdışı plan kodu | Sunucusuz paylaşım: 2–4 KB plan, metin kodu/QR (yalnızca gösterilir; okuma ve kamera izni 1.0'da yok)/dosya. | YR07 | 2 | 3 — Arkadaşına yaratımını verme. | Evet |
| YR09 | Şekil tutamaçları | Parçalar reçete olduğu için biçim değişir; az parçayla çok biçim hem yaratıcılık hem performans. | TM05, YR01 | 4 | 4 — Uzat, eğ, yuvarla. | Evet (ADR ile kesme adayı 5: tutamaç çeşidi azaltılır) |
| YR10 | Renk, desen, palet, damlalık | Tam palet ilk günden (K20). Tema tutarlılığı ve hız. | YR01 | 2 | 5 — Her parçayı istediği renge boyama. | Evet |
| YR11 | Resim Tahtası | Okumayan çocuğun imzası; bayrak, tabela, tişört baskısı. | YR10 | 3 | 4 — Kendi çizdiğinin dünyada görünmesi. | Evet |
| YR12 | Canlandır | Yel değirmeni, atlıkarınca, müzik kutusu: hareket yaratımı oyuncağa çevirir. | YR05 | 3 | 4 — Yaptığı şeyin dönmesi, ses çıkarması. | Evet |
| YR13 | Serbest Atölye | Denemek bedelsiz olmalı; malzeme ancak adaya taşırken ve yalnızca özel parçalar için istenir. | YR01 | 2 | 4 — Risksiz deneme alanı. | Evet |
| YR14 | İç içe modüller | Pencere -> ev -> sokak; büyük eserler instanced ve ucuz. | YR05, YR07 | 4 | 3 — Yetişkin oyuncunun büyük projeleri. | Evet (ADR ile kesme adayı 1) |
| YR15 | Aç ve değiştir | Hazır nesne hem ürün hem derstir. | YR01, TM05 | 3 | 3 — Katalogdaki bankı söküp kendi sürümünü yapma. | Evet (ADR ile kesme adayı 4) |
| YR16 | İlham kartları ve İlham panosu | Boş sayfa korkusuna karşı; puansız, süresiz. | YR01 | 2 | 3 — "Ne yapsam" anında fikir. | Evet |
| YR17 | Yaratım Sağlığı göstergesi | Bütçe, desteksiz parça, eş düzlemli yüzey; yalnızca bilgi ve tek dokunuş düzeltme. | YR02 | 2 | 3 — Sorunu görüp hemen düzeltme. | Hayır (10) |
| YR18 | Usta Yapı araçları | Yetişkin derinliği: simetri, dizi, kılavuz, kat kesiti, itme okları. | YR03 | 4 | 3 — Haftalarca süren eser. | Evet (ADR ile kesme adayı 2: dizi ve yol boyunca çoğaltma 1.1'e) |

**Karakter**

| Kimlik | Özellik | Neden var | Bağımlılık | K | D ve oyuncu değeri | Zorunlu |
|---|---|---|---|---|---|---|
| KR01 | Yuva sistemi, tek mesh birleştirme | Binlerce kombinasyon veri olmalı, teknik yük olmamalı. | TM03, TM05 | 4 | 5 — Karakterin "ben" olması. | Evet |
| KR02 | Tam oturma sistemi | Hiçbir kombinasyonda iç içe geçme, havada durma, kayma olmamalı; parçalar beden ölçüsünden üretilir. | TM05, KR01 | 5 | 5 — Her kıyafetin düzgün durması. | Evet |
| KR03 | Gardırop, kıyafet yuvaları, renk kanalları | Hızlı değiştirme; tek mesh x sınırsız renk. | KR01, SN03 | 2 | 5 — İlk 5 dakikanın ilk ödülü. | Evet |
| KR04 | Prosedürel animasyon, poz, emote | Karakter "durmaz"; foto modu poz ister. | KR02 | 4 | 4 — El sallayan, aynaya bakan karakter. | Evet |
| KR05 | Yaşam sistemi ve İlham | 7 gösterge yerine tek olumlu kaynak; azalan/cezalandıran gösterge yok. | KR04, KR07 | 3 | 4 — Karakterin adayı kullanması. | Evet |
| KR06 | Eğilimler ve kişilik | İkinci XP çubuğu olmadan kişiselleşme; sınıf kilidi yok. | KR05 | 2 | 3 — Karakterin oynayışa göre şekillenmesi. | Evet |
| KR07 | Dokun-git hareket, yol bulma | İlk dokunuşun öğrettiği şey; NPC ve hayvanın da temeli. | AD01 | 3 | 4 — Adada dolaşma. | Evet |

**Bina**

| Kimlik | Özellik | Neden var | Bağımlılık | K | D ve oyuncu değeri | Zorunlu |
|---|---|---|---|---|---|---|
| BN01 | Bina sistemi (16 bina) | Her bina bir işlev taşır; saf dekor bina yok. | YL01, TM03 | 3 | 4 — Adanın "yapılacak şeyleri". | Evet |
| BN02 | Yükseltme L1–5, önizleme, kutudan açılma | Yükseltme silüeti değiştirir ve en az bir yeni eylem açar; süre yok. | BN01, EK01 | 3 | 4 — Dünyanın gözle görülür gelişmesi. | Evet |
| BN03 | Uzmanlaşma (L4) | İki ada aynı olmasın: aynı bina farklı yöne gider. | BN02 | 2 | 3 — Anlamlı bir seçim. | Hayır (9) |
| BN04 | Dış görünüm kaplaması | Seviyeden bağımsız kozmetik; tema bölgesine uyum; satılabilir içerik. | BN01 | 2 | 2 — Binayı temaya uydurma. | Hayır (2) |

**Ekonomi ve ilerleme**

| Kimlik | Özellik | Neden var | Bağımlılık | K | D ve oyuncu değeri | Zorunlu |
|---|---|---|---|---|---|---|
| EK01 | Para birimleri, malzemeler, cüzdan modülü | Her birimin tek amacı var; İnci ve yetkiler izole modülde (1.5'te sunucuya taşınır). | TM01, TM03 | 3 | 4 — Anlaşılır ekonomi. | Evet |
| EK02 | Kaynak toplama | Zamanlayıcısız tempo: malzeme emekle gelir, kaynak noktaları oynadıkça yenilenir. | EK01, AD01, KR07 | 2 | 4 — Dokun-topla tatmini. | Evet |
| EK03 | Zanaat | Malzeme -> mobilya/dekor/kıyafet; anında, beklemesiz. | EK01, BN01 | 2 | 4 — "Bunu ben ürettim". | Evet |
| EK04 | Depo kapasitesi | Sonsuz stoklamayı sınırlar (tempo freni). | EK01, BN01 | 1 | 2 — Dolaylı. | Evet |
| EK05 | Araştırma ağacı | Güç değil imkân açar: yaratıcı araçlar ve parça aileleri. Ağacın tam tanımı `docs/65`. | EK01, KR05, BN01 | 3 | 4 — Yeni araç açma sevinci. | Evet |
| EK06 | Pazar | Enflasyon valfi: fazla malzeme satışı, dönen tüccar. | EK01, BN01, CN01 | 2 | 3 — Fazlayı değerlendirme. | Evet |
| EK07 | Canlılık Puanı ve Ada Seviyesi | Tek ilerleme ekseni; kaynağı çeşitliliktir, kopya değil. | EK01, BN02 | 2 | 5 — "Adam büyüyor". | Evet |
| EK08 | Ekonomi simülatörü | Denge sayıları bu araçtan çıkmadan içerik kilitlenmez. | TM03, EK01 | 3 | 2 — Dolaylı: ne duvar ne boşluk. | Evet |

**Canlılar**

| Kimlik | Özellik | Neden var | Bağımlılık | K | D ve oyuncu değeri | Zorunlu |
|---|---|---|---|---|---|---|
| CN01 | NPC çekirdeği | Ada tepki vermeli (döngünün "CANLAN" adımı); ucuz simülasyon. | KR01, KR07 | 3 | 3 — Tekneyle gelen ilk ziyaretçi. | Evet |
| CN02 | NPC istekleri | Sikke kaynağı ve yönlendirilmiş mini görev; reddetmenin cezası yok. | CN01, IL01 | 2 | 3 — Küçük, resimli hedefler. | Evet |
| CN03 | Sakin öyküleri | Sandbox'ı yönetmeden renklendiren hafif hikâye. | CN02 | 2 | 3 — Sakinlere bağlanma. | Hayır (11) |
| CN04 | Evcil hayvanlar (3) | Kumarsız, görünür dostluk yolu; bakım zorunluluğu yok. | CN01 | 2 | 3 — Peşine takılan kedi. | Evet |

**İçerik sistemleri**

| Kimlik | Özellik | Neden var | Bağımlılık | K | D ve oyuncu değeri | Zorunlu |
|---|---|---|---|---|---|---|
| IL01 | Görev sistemi | HUD'da tek balon; veri tanımlı koşul dili; 60 görev. | TM01, TM03 | 3 | 4 — "Şimdi ne yapsam" sorusunun cevabı. | Evet |
| IL02 | Günlük 3 öneri | İsteğe bağlı; atlanınca kayıp yok, seri yok, birikmez. | IL01 | 1 | 2 — Kısa oturum için fikir. | Hayır (6) |
| IL03 | Ada Defteri | Koleksiyoncu ve tamamlayıcı için ilerleme; yaratımlar sayfası portfolyo. | TM03, EK07 | 2 | 4 — Dolan sayfalar. | Evet |
| IL04 | Başarımlar | Yaratıcılık/keşif odaklı; öğütme yok. | IL01 | 1 | 2 — Küçük takdirler. | Hayır (7) |
| IL05 | Keşifler | Gece/hava koşullu nadirler, keşif işaretli parseller. | SN08, IL03 | 2 | 3 — Ateş böceklerini bulma. | Hayır (8) |
| IL06 | Etkinlik çerçevesi + 1 gömülü etkinlik | Etkinlik veri paketidir; 1.5'te aynı paket CDN'den iner. | IL01, TM03 | 3 | 3 — Mevsimin adayı değiştirmesi. | Evet |
| IL07 | Haftalık yaratıcı tema (yerel) | Gönderimsiz, yerel ödüllü haftalık öneri; 1.6 meydan okumasının çevrimdışı atası. | IL06, SN04 | 1 | 3 — Her hafta yeni bir yapı fikri. | Hayır (12) |
| IL08 | Mini oyunlar (balık, ritim) | İskele ve Müzik Stüdyosu etkinliklerine oyun katmanı; kapsamı 2 ile sınırlı. | BN01, KR05 | 3 | 3 — İnşa dışı kısa mola. | Hayır (4) |
| IL09 | Örnek adalar ve yerel ziyaret modu | İlk "başka adalar" hissi; salt-okunur ziyaret modunun ilk kullanıcısı (1.5'te yalnızca taşıma katmanı eklenir). | TM12, MG05 | 2 | 3 — İlham ve "bunu nasıl yapmış" merakı. | Evet |

**Mağaza, güvenlik, yedek**

| Kimlik | Özellik | Neden var | Bağımlılık | K | D ve oyuncu değeri | Zorunlu |
|---|---|---|---|---|---|---|
| MG01 | `Iap` eklentisi, yetki önbelleği, geri yükleme | Reklamsız gelir; sunucusuz doğrulama (tüketilmeyen ürün, mağazadan yeniden okuma). | TM04 | 2 | 4 — Aldığının her cihazda geri gelmesi. | Evet |
| MG02 | Mağaza ekranı, paketler, Kurucu Paketi | Parça çeşidi satılır, yetenek satılmaz; fiyat ve içerik açık. | MG01, MG03, EK01 | 2 | 3 — Şeffaf alışveriş. | Evet |
| MG03 | Ebeveyn kapısı ve ebeveyn alanı | Satın alma, dış bağlantı, dışa paylaşım, dışa/içe aktarma çocuğun önünde olmamalı (K14). | SN03 | 2 | 4 — Ebeveyn güveni; mağaza onayı. | Evet |
| MG04 | Çocuk Modu (ayrı bir mod değil, varsayılan durum) | Herkes çocukmuş gibi korunur: serbest metin yerine kelime seçici, aylık harcama sınırı. Serbest metin yalnızca ebeveyn kapısından açılır; gevşetmeler cihazda kalır, tek dokunuşla sıfırlanır. | MG03, YR06 | 2 | 4 — Güvenli varsayılan. | Evet |
| MG05 | Dışa/içe aktarma ve OS yedeği | Sunucu yokken cihaz kaybına karşı tek koruma. | TM02 | 2 | 4 — Yeni telefona adayı taşıma. | Evet |
| MG06 | "Verilerimi sil" ve gizlilik ekranı | Mağaza ve mevzuat şartı; güven. | TM02, MG03 | 1 | 2 — Denetim oyuncuda. | Evet |

### 3.3 Özet sayılar

| Ölçü | Değer |
|---|---|
| 1.0 özellik sayısı | 97 |
| Zorunlu (kesilemez) | 80 |
| Zorunlu ama ADR ile kesme adayı | 5 (YR14, YR18 kısmi, AD04, YR15, YR09 kısmi) |
| Zorunlu değil (kesme sırası belli) | 12 |
| R = 5 özellik | 2 (YR01, KR02) |

### 3.4 1.0'da bilinçli olarak olmayanlar

| Olmayan | Neden | Ne zaman |
|---|---|---|
| Hesap, bulut kayıt, arkadaş, çevrim içi ziyaret, tepki | K0 | 1.5 |
| İnci satışı, abonelik, tüketilen ürün | Sunucu doğrulaması ister (K11) | 1.5 / 1.6 |
| Gönderimli meydan okuma, herkese açık keşif | Moderasyon operasyonu | 1.6 |
| Bildirim | K15: bildirilecek bir şey yok; izin istenmez | Çevrim içi dönemde aday |
| Zamanlayıcı, inşaat yuvası, hızlandırma | K15 | Hiçbir zaman |
| Üçüncü taraf analitik/çökme SDK'sı | K12; plan §7.9 | Hiçbir sürümde varsayılan değil (ADR ile). 1.5+ olay akışı yalnızca ebeveyn kapısından doğrulanmış profillerden ve ebeveyn onayıyla; çocuk profillerinden asla |
| Yaş sorusu | K14 | 1.5 (hesap akışında yaş bandı) |
| İngilizce ve diğer diller | K17 | 1.1–1.2 |
| Kalan 8 bina, L6–7, ev iç mekânı, 300 parça | Kapsam | 1.1–1.2 |
| Video klip | WebView'da kırılgan | 1.1 |
| Ada Günlüğü, Yaşayan eser, Keşif Balonu | Plan §13'te MVP sonrası; G0'da 1.1 olarak kapatıldı (§8) | 1.1 |
| Ezgi Kutusu, Sahne modu, Kural blokları, desen üreteci | Plan §4.11 | 1.1–1.2 |
| Festival Bileti (tüketilmeyen, süresi dolmaz) | Plan §10.2; Anı Dükkânı mekanizması 1.0'dadır (docs/28) | 1.1–1.2 |
| İkinci ada, dünya haritası, Usta İşleri, plan pazarı, ortak inşa | Chunk akışı + sunucu | 2.0 |
| Loot box, reklam, güç satışı, İnci -> Sikke dönüşümü | K5 | Hiçbir zaman |
| Serbest sohbet | K10 | Hiçbir zaman |

### 3.5 Kesme sırası

Tetikleyici: kritik yoldaki bir kapı tarihinin 1 haftadan fazla sapması (`docs/60` §8) ya da 1.0 toplam karmaşıklığının 260'ı aşması (`docs/59` §8).

**A. Zorunlu olmayanlar (karar ürün sahibinde, ADR gerekmez; sırayla kesilir)**

| Sıra | Özellik | Kesilirse 1.0'da ne olur | Nereye gider |
|---|---|---|---|
| 1 | AD07 Hava ön ayarları | Hava her zaman açık; Gök Kadranı yalnızca saat seçer | 1.1 |
| 2 | BN04 Dış görünüm kaplaması | Binalar yalnızca seviye görünümüyle | 1.1 (satılabilir içerik olarak) |
| 3 | AD05 Bölge etiketleme | Müzik katmanı yalnızca gün evresine göre değişir | 1.1 |
| 4 | IL08 Mini oyunlar | Balık ve ritim yalnızca etkinlik animasyonu olur | 1.1 |
| 5 | YL07 Çoklu seçim, grup, hizala | Yalnızca tek nesne taşıma; editördeki grup aracı kalır | 1.1 |
| 6 | IL02 Günlük 3 öneri | Yalnızca tek görev balonu | 1.1 |
| 7 | IL04 Başarımlar | Defter'de başarım sayfası gizli | 1.1 |
| 8 | IL05 Koşullu keşifler | Yalnızca keşif işaretli parseller kalır | 1.1 |
| 9 | BN03 Uzmanlaşma | L4 tek yol; seçim 1.1'de eklenir (kayıt şemasında `spec` alanı boş kalır) | 1.1 |
| 10 | YR17 Yaratım Sağlığı göstergesi | Bütçe çubuğu ve desteksiz parça banner'ı kalır; eş düzlem uyarısı yok | 1.1 |
| 11 | CN03 Sakin öyküleri | Sakinler yalnızca istek verir | 1.1 |
| 12 | IL07 Haftalık yaratıcı tema | İlham kartları aynı işi görür | 1.1 |

**B. Planın 1.0 satırında adı geçenler (kesmek için ADR gerekir)**

| Sıra | Özellik | Küçültülmüş hali |
|---|---|---|
| 1 | YR14 İç içe modüller | 1.0'da yok; plan olarak kopyalama kalır |
| 2 | YR18 Usta Yapı araçları | Simetri, itme okları, kat kesiti kalır; dizi/dairesel/yol boyunca çoğaltma ve özel kılavuzlar 1.1 |
| 3 | AD04 Arazi yüksekliği | Yalnızca boyama ve su; yükseklik 1.1 |
| 4 | YR15 Aç ve değiştir | Yalnızca İlham panosundaki örnek yaratımlar açılabilir |
| 5 | YR09 Şekil tutamaçları | Yalnızca uzat ve köşe yuvarlaklığı; eğ, çatı eğimi, kemer açıklığı, basamak sayısı 1.1 |

**C. Hiçbir koşulda kesilmeyenler:** TM01, TM02, TM05, TM06, SN01, SN02, SN11, YL01, YL04, YR01–YR06, YR10, KR01–KR03, EK07, MG01, MG03, MG05. Bunlardan biri yetişmiyorsa özellik kesilmez, **yayın tarihi kayar**.

## 4. Veri

1.0 kapsamı `docs/59` §4'teki özellik dosyasında `release: "1.0"` ve `mandatory` alanlarıyla tutulur. Yayın adayı için kapsam kilidi aşağıdaki biçimde sürüm kontrolüne girer; G12'de her satır doldurulmuş olmalıdır.

```json
{
  "release": "1.0.0",
  "frozenAt": "G9",
  "saveVersion": 1,
  "contentVersion": "1.0.0",
  "features": [
    { "id": "YR05", "status": "done", "gate": "G5", "evidence": "tests/e2e/creation-bake.spec.ts" },
    { "id": "AD07", "status": "cut", "movedTo": "1.1", "adr": null }
  ],
  "content": {
    "buildings": 16, "parts": 60, "decor": 180, "characterParts": 120,
    "pets": 3, "themes": 2, "recipes": 40, "quests": 60, "events": 1
  },
  "flagsOff": ["online.account", "online.sync", "online.friends", "online.visit", "online.challenge", "online.publicDiscovery", "shop.pearlPacks", "shop.club", "world.map"]
}
```

`status` değerleri: `planned`, `in_progress`, `done`, `cut`. Veri şemaları için `docs/47`.

## 5. Hata durumları

| Durum | Neden | Önleme | Tespit | Kurtarma |
|---|---|---|---|---|
| Kapsam kayması | "Küçük bir ek" zinciri | Ekle-çıkar kuralı; 1.0 satır sayısı ve toplam K izlenir | Haftalık gözden geçirmede sayı artışı | §3.5 A listesi uygulanır |
| Kapı geçilmeden içerik büyütme | Takvim baskısı | Kapı kuralı (plan §11.1) | Kapı raporu yokken sonraki fazın dalı açılmış | Dal dondurulur |
| G8 tutmadı (dilim eğlenceli değil) | Çekirdek varsayım yanlış | Dilim içerikten önce sınanır | `docs/53` §3.4 ölçütleri | İçerik büyütülmez; çekirdek yeniden tasarlanır (`docs/53` §3.9) |
| DoD maddesi ölçülemiyor | Madde sözle yazılmış, testi yok | §6'daki her maddenin ölçüm yöntemi var | G12 denetimi | Test yazılır; madde testsiz "tamam" sayılmaz |
| Zorunlu özellik yetişmiyor | Tahmin hatası | §3.5 C listesi önceden belli | Kritik yol sapması | Yayın tarihi kayar; özellik yarım çıkarılmaz |
| Kesilen özelliğin izi kaldı | Kod kesildi, UI girişi ya da içerik atfı kaldı | Kesme = bayrak kapatma + içerik doğrulayıcı | İçerik doğrulayıcı: kapalı bayrağa atıf veren tanım hata verir | Atıf kaldırılır ya da bayrak koşulu eklenir |
| 1.0 oyuncusu AS 25 tavanına erken çarptı | Zaman eğrisi 90. günde AS 25 öngörür (1.0 tavanı 25; ömürlük eğri); hızlı oyuncu daha erken varır | Simülatörde "tavana varış günü" çıktısı; taşan CP saklanır (§8); AS 20 sonrası yenilik çarpanı öğütmeyi keser | Simülatör: aktif profil tavana < 75 günde varıyor | 1.1 takvimi öne çekilir ya da AS 21–25 eşikleri/yeni tür arzı yeniden dengelenir (bekleme eklenmez, K15) |

## 6. Test ve kabul ölçütleri

### 6.1 1.0 "Bitti" tanımı (DoD)

Plan §16'daki tanımın ölçülebilir biçimi. Her satır "kanıt" olmadan tamam sayılmaz.

| # | Ölçüt | Ölçüm yöntemi | Eşik |
|---|---|---|---|
| D01 | 1.0 özellik listesindeki her özellik çalışır ve dokümante | Kapsam kilidi dosyasında `status: done` ya da `cut` | %100 |
| D02 | Uçak modunda baştan sona tam oynanış | Elle senaryo + ağsız Playwright koşusu | Satın alma dışında 0 engel |
| D03 | İlk 60 dakika akışı doğrulanmış | Başsız bot + 8 insan testi | Bot %100; insanlarda takılma noktası 0 (P0/P1) |
| D04 | Min cihazda tüm bütçeler | `docs/37` bütçe testleri gerçek cihazda | Plan §7.6 tablosu |
| D05 | 5.000 nesneli sentetik ada | Sentetik ada koşusu, min cihaz | >= 30 fps |
| D06 | Çökmesiz oturum | Kapalı beta, mağaza panoları | >= %99.5 |
| D07 | Kayıt dayanıklılığı | Her yazma adımında süreç öldürme, bozuk bayt, dolu disk | %100 geçer, 0 veri kaybı |
| D08 | Dışa aktar -> başka cihazda içe aktar | iOS -> Android ve Android -> iOS elle test | Ada, karakter, planlar, satın alma hariç ilerleme eksiksiz |
| D09 | OS yedeğinden geri dönüş | iCloud cihaz yedeği ve Android Otomatik Yedekleme ile silip kurma | Ada geri gelir |
| D10 | Kayıt geçişi | 2 sürüm geriden altın dosyalar | Yüklenir, bayt-eşit yeniden yazılır |
| D11 | İçerik doğrulayıcı | `pnpm content:build` | 0 hata |
| D12 | Yerleşim taraması | 6 ekran x 5 dil paketi x metin ölçeği %150 | 0 taşma/kırpma/üst üste binme |
| D13 | Dil paketi ekleme kanıtı | Deneme dil klasörü eklenir | Kod değişmeden oyun o dilde açılır |
| D14 | Zamanlayıcı yok | Kod taraması + arayüz taraması (sayaç/saat bileşeni). K15 muafiyeti: İnci harcamasında 3 dk geri al penceresi ve ebeveyn kapısında 3 yanlışta 30 sn bekleme ve çevrim içi hesap silmede 30 gün geri alma penceresi güvenlik gecikmesidir, bu testte muaf tutulur | 0 |
| D15 | Satın alma kenar senaryoları | İki mağazada sandbox: iptal, bekleyen, iade, geri yükleme, çift dokunma, aile paylaşımı (yalnızca iOS) | Hepsi yeşil |
| D16 | Çocuk Modu, ebeveyn kapısı, "verilerimi sil" | Elle senaryo + Playwright | Çalışır; kapısız satın alma/dış bağlantı yolu 0 |
| D17 | Ekonomi simülatörü | 5 profil x 180 gün + uzun ufuk koşusu (`docs/24` §3.12) | Hedef eğri +-%15; "48 saat ilerleme yok" alarmı 0; A1–A17 yeşil |
| D18 | Çevrim içi hazırlık | Plan §7.10 tablosunun her satırı + sahte sunucu sözleşme testleri | Hepsi yeşil |
| D19 | Metinsiz derleme | `empty` dil paketiyle ilk 60 dk botu + insan testi | Tamamlanır |
| D20 | İkon kalite kapıları | Okunabilirlik, silüet, ayırt edilebilirlik, renk körü, çocuk tanıma | Tüm ikonlar geçer; kaynakta 0 emoji/sembol karakteri |
| D21 | Oturma testi | İkili kombinasyon x 20 poz, tüm parçalar | 0 hata |
| D22 | 4–6 yaş oynatma testi | `docs/53` §3.5 protokolü, 1.0 derlemesiyle yinelenir | 5 çocuktan >= 4 |
| D23 | Yaratıcılık ölçütleri | Plan §4.11 (a), (b), (c) | Üçü de tutar |
| D24 | Veri çıkışı yok | Ağ izlemesi (vekil sunucu) ile 60 dk oynanış | Mağaza uç noktaları dışında 0 istek |
| D25 | Hata durumu | Hata takibi | Açık P0/P1 = 0 |

### 6.2 Önem dereceleri

| Derece | Tanım | 1.0 için |
|---|---|---|
| P0 | Veri kaybı, çökme, satın alma hatası, çocuk güvenliği ihlali, ilerlemeyi kilitleyen hata | Yayın engeli |
| P1 | Ana akışta yanlış davranış; geçici çözüm var ama oyuncu bulamaz | Yayın engeli |
| P2 | İkincil akışta hata; görsel bozukluk | 1.0.x yamasına kalabilir (en fazla §8'deki sayı) |
| P3 | Cila | Sıraya alınır |

## 7. Bağımlılıklar

- `docs/00` §10.2, §16 (kaynak kapsam ve DoD).
- `docs/59` (kimlikler, puanlar), `docs/60` (sıra ve kritik yol).
- `docs/53` (dilim ve oynatma testi protokolü), `docs/54` (kesilenlerin gideceği sürümler).
- `docs/49`, `docs/50` (test ve QA ayrıntısı), `docs/64` (yayın kontrol listesi).
- Özelliklerin tasarım ayrıntısı: `docs/08`–`docs/45` içindeki ilgili sistem dokümanı.

## 8. Yeni sabitler (öneri)

| Sabit | Değer | Not |
|---|---|---|
| 1.0 için 16 bina (kesin) | Ev, Atölye, Depo, Usta Kulübesi, Bahçe, Koru ve Taş Ocağı, Hayvan Köşesi, İskele, Kütüphane, Laboratuvar, Gözlemevi, Müzik Stüdyosu, Spor Sahası, Kafe, Pazar, Meydan | G0'da plan değeri kabul edildi; `docs/10` ile aynı. Laboratuvar 1.0'da cam (10. malzeme) + yüzey efektleri üretir |
| 1.1–1.2'ye kalan 8 bina (kesin) | 1.1: Terzi, Liman (Keşif Balonu ile), Müze, Sanat Stüdyosu; 1.2: Sera, Foto Stüdyosu, Plaj ve Havuz, Oyun Parkı | G0'da plan değeri kabul edildi; `docs/54` |
| Gömülü örnek ada sayısı | 6 | Her oyuncu tipinden en az birine hitap edecek çeşitlilik; boyut bütçesi `docs/37` |
| AS tavanı sonrası taşan CP | Saklanır; sonraki sürümde AS'ye sayılır | 1.0 oyuncusu tavanda ilerleme kaybetmez |
| Simülatör çıktısı: tavana varış günü | Ürün kararı (plan §3.2): aktif profil 90. günde AS 25 (tavan) ve 22 parsel; AS 40 ~2. yıl; gündelik profil AS 40'a 4–5 yılda | Simülatörle doğrulanır |
| 1.0'da açık kalabilecek P2 sayısı | <= 15 | Yayın kararı için |
| Kapsam kilidi noktası | G9 | Bundan sonra 1.0'a özellik eklenmez |
| Kesme tetikleyicisi | Kritik yolda kapı sapması > 1 hafta ya da toplam K > 260 | `docs/59`, `docs/60` ile ortak |

**Planda bulunan ve bu dosyayı etkileyen çelişkiler (G0'da kapatıldı):**

1. Plan §8 "MVP içerik hedefi: 24 bina x 5 seviye" der; §10.2 1.0 satırı "16 bina" der. G0'da kapatıldı: 1.0'da 16 bina, kalan 8 bina 1.1–1.2; içerik hedefi 16 bina x 5 seviye, 60 yapı parçası, 180 dekor, 120 karakter parçası, 3 hayvan, 2 tema, 40 tarif, 60 görev, 1 etkinlik paketi (bu dosya uyumlu).
2. Zaman eğrisi (plan §3.2) ile 1.0 tavanı. Ürün kararıyla güncellendi (ömürlük ilerleme): zaman eğrisi 30. günde AS 20 ve 16 parsel, 90. günde AS 25 ve 22 parsel (1.0 tavanı: AS 25, parsel 22); taşan CP saklanır, tavan yükselince geriye dönük işlenir; 1.1 = AS 28 / 26 parsel, 1.2 = AS 32 / 30, 1.3 = AS 36 / 33, 1.4 = AS 40 / 36.
3. Plan §4.11 "Yaşayan eser"i 1.0 listesinde sayar; §13 madde 7–8 "MVP sonrası" der. G0'da kapatıldı: Yaşayan eser 1.1 (YR19; bu dosya uyumlu).
4. Plan §3.16 (7. gün) "Ada Günlüğü ilk sayfa" der; §13 madde 4 "MVP sonrası" der. G0'da kapatıldı: Ada Günlüğü 1.1 (IL10; bu dosya uyumlu).
5. Plan §3.2 (3. gün) ve §3.16 (5. gün) "arkadaş kodu/ziyaret, tepkiler" der. G0'da kapatıldı: arkadaş/ziyaret/tepki 1.5; 1.0'da karşılığı örnek adalar ve plan kodudur (bu dosya uyumlu).
6. Plan §10.2 "Çocuk Modu"nu 1.0'da sayar; K14 "yaş sorulmaz" der. G0'da kapatıldı: Çocuk Modu ayrı bir mod değil, varsayılan durumdur; ebeveyn kapısından geçen yetişkin tek tek gevşetir (serbest metin ad, paylaşım sayfası, dışa/içe aktarma); gevşetmeler cihazda kalır, tek dokunuşla sıfırlanır; 1.0'da yaş sorulmaz (bu dosya uyumlu).
7. Plan §7.3 `BuildingState{level, spec, timer}` alanında `timer` geçer. G0'da kapatıldı: `BuildingState{level, spec}`; `timer` alanı plandan ve `docs/47`'den kaldırıldı.
