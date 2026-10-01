# 63 — Uzun Vade ve Oyun Sonu

> Kapsam: 1.0 (AS tavanı 25): koşullu keşifler, tema bölgesi rozetleri, haftalık yaratıcı tema, gömülü mevsim etkinliği ve Anı Dükkânı, Serbest Atölye, İlham kartları, plan kodu. 1.1–1.4: AS 26–40 (tavan 1.1: 28, 1.2: 32, 1.3: 36, 1.4: 40; plan §3.14; 1.3 ~1. yıl, 1.4 ~18. ay, hepsi çevrimdışı), Ada Günlüğü (1.1, IL10), mevsim arşivi, Günlük klibi; AS 40 sonrası Ada Defteri kilometre taşları ve "Ada Ustası" unvanı (1.4). 1.5+: arkadaş ziyareti. 1.6: gönderimli meydan okuma, plan yayıncılığı ve takipçi. 2.0: ikinci ada ve biyomlar, Usta İşleri (G0 kararı; §2 sürüm notu).

## 1. Amaç ve ilkeler

Bu doküman şu soruyu yanıtlar: **"Oyuncu neredeyse her şeyi açtığında ne olur?"**

Yanıt sayı büyütmek değildir. Oyun sonu, oyuncunun elindeki araçlarla **kendi seçtiği** büyük işlere, nadir anlara ve adanın hafızasına yönelmesidir.

İlkeler:

- **Prestij ve sıfırlama yok.** Oyuncunun dünyası asla silinmez, asla "yeniden başlat" ödüllendirilmez (Sütun 1).
- **Sonsuz sayaç yok.** AS 40'tan sonra seviye, "sonsuz kademe" veya artan çarpan yoktur.
- **Oyun sonu içeriği yaratıcılıktır.** En büyük oyun sonu sistemi (Usta İşleri) hazır bir içerik değil, oyuncunun kendi tasarladığı anıttır.
- **Nadirlik = koşul, olasılık değil.** Nadir keşifler düşük ihtimalli rastgele düşüşler değil, belirli ve görünür koşulların buluşmasıdır. Kumar yok.
- **Kaçan şey yok.** Mevsim içeriği arşive ve Anı Dükkânı'na girer.
- **Zamanlayıcı yok (K15).** Çok aşamalı projeler bekleme ile değil emekle ilerler.
- **Güç yok.** Oyun sonu ödülleri kozmetik, anı ve imkândır.

## 2. Kararlar

| Karar | Oyun sonuna etkisi |
|---|---|
| plan §3.14 | Usta İşleri, mevsim arşivi, koleksiyon nadirleri (gece, hava, mevsim koşullu), ikinci ada ve biyomlar, haftalık meydan okuma, plan yayıncılığı ve takipçi, tema bölgesi rozetleri, Ada Günlüğü. Prestij ve sıfırlama yok |
| plan §4.8 | Usta İşi boyut kutusu 16x16x20 hücre (normal yaratım 8x8x12) |
| K3 | AS 1–40 tek eksen |
| plan §10.2, §3.1, §3.14 | AS tavanı 1.0: 25, 1.1: 28, 1.2: 32, 1.3: 36, 1.4: 40; parsel tavanı 22 / 26 / 30 / 33 / 36. Tavan sonrası CP birikir, tavan yükselince geriye dönük işlenir. AS 40 sonrası seviye yok; CP Ada Defteri kilometre taşlarına (kozmetik unvan ve rozet) akar; AS 40 = "Ada Ustası". 2.0: ikinci ada, Usta İşleri, 96x96 |
| plan §3.2 | Ömürlük ilerleme: AS 40 aktif oyuncuda ~2 yıl, gündelik oyuncuda ~4–5 yıl; geç oyunda CP yalnızca yeni şeylerden gelir (yenilik çarpanı, `docs/24` §3.2) |
| K15, K16 | Zamanlayıcı yok; koşullu keşifler gerçek saate bağlı değil, Gök Kadranı ile erişilir |
| K20 | Usta İşi'nde de temel parçalar bedelsiz |
| K6, plan §4.9 | Pişirme; iç içe modüller instanced |
| plan §3.11 | Kaçırılan etkinlik eşyaları sonraki yıl ve Anı Dükkânı'nda |
| plan §3.10 | Başarımlar yaratıcılık ve keşif odaklı; en yüksek sayaç eşiği <= 30 gün gündelik oynanış |
| plan §3.1 | Bölge bonusu yok |
| K10 | Plan yayıncılığı ve meydan okuma 1.6; sıralama yok |

**Usta İşleri sürüm notu.** G0'da kapatıldı: Usta İşleri **2.0**'dır (plan §3.2, §3.14, §4.11, §10.2 artık aynıdır; `docs/54`, `docs/55`, `docs/59` YR25 ile aynı). Bu doküman sistemi sürümden bağımsız tanımlar; 1.2'de "ilk Usta İşi" kademeli çıkışı yoktur (ancak yeni bir ADR ile açılabilir; `docs/01` §5.2 satır 4).

## 3. Kurallar ve akışlar

### 3.1 Oyun sonu ne zaman başlar

| Sürüm | AS tavanı | Aktif profilde tavana varış (hedef) | O andaki durum |
|---|---|---|---|
| 1.0 | 25 | Yaklaşık 90. gün (plan §3.2) | 22 parsel (1.0 tavanı); 16 binanın tamamı L5'e ulaşabilir; araştırma ağacının 1.0 düğümlerinin büyük bölümü açık (`docs/65`); tavan sonrası CP birikir, 1.1'de geriye dönük işlenir |
| 1.1 | 28 | Yaklaşık 5–6. ay (plan §3.2: 6 ay AS 28–29) | 26 parsel; 4 yeni bina (Terzi, Liman, Müze, Sanat Stüdyosu), Ada Günlüğü, Keşif Balonu, Yaşayan eser; ilk L6'lar |
| 1.2 | 32 | Yaklaşık 10. ay (`docs/24` §3.4) | 30 parsel; 300 parça, 24 bina tamam; ilk L7'ler |
| 1.3 | 36 | Yaklaşık 16. ay (plan §3.2: 1 yıl AS 33–34) | 33 parsel; yeni koleksiyon kitapları, ikinci mevsim döngüsü; 1.0 binalarının tamamı L5, çoğu L6 |
| 1.4 | 40 | Yaklaşık 2. yıl (plan §3.2); gündelik profilde 4–5. yıl | 36 parsel; bütün binalar L7; koleksiyonların ~%75'i ve üstü; "Ada Ustası" unvanı; sonrası §3.9 |
| 2.0 | 40 (yükselmez, K3) | — | İkinci ada, Usta İşleri, mevsim arşivi |

Oyun sonu tek bir an değildir: AS tavanına yaklaşırken AÇ evresinin AS kaynaklı açılımları seyrekleşir ve meta döngü (`docs/07`) ağırlık kazanır. Aşağıdaki sistemler bu boşluğu doldurur.

| Sistem | Ne sunar | Hangi ihtiyacı karşılar | Sürüm |
|---|---|---|---|
| Usta İşleri | Çok aşamalı, kendi tasarladığın anıt | Ustalık, sahiplik, büyük proje | 2.0 |
| Koşullu keşifler | Gece, hava, mevsim koşullu nadirler | Keşif, koleksiyon | 1.0 |
| Ada Günlüğü | Adanın zaman içindeki fotoğraf arşivi | Bağlılık, hatıra | 1.1 (IL10; klip dahil) |
| Tema bölgesi rozetleri | Bölgelerin kimlik kazanması | Dekor, ifade | 1.0 |
| Haftalık yaratıcı tema | Haftalık fikir | Sürpriz, yaratıcılık | 1.0 |
| Mevsim arşivi ve Anı Dükkânı | Geçmiş mevsimlerin içeriği | Koleksiyon, kayıpsızlık | 1.0 (dükkân), 1.1+ (arşiv) |
| Serbest Atölye ve İlham kartları | Bedelsiz, sonsuz deneme | Yaratıcılık | 1.0 |
| Plan kodu -> plan yayıncılığı | Eserini başkasına vermek | Gösterme | 1.0 (kod), 1.6 (yayın) |
| Gönderimli meydan okuma, keşif rafları | Başkalarının eserleri | Sosyal keşif | 1.6 |
| İkinci ada ve biyomlar | Yeni boş tuval | Yeni başlangıç hissi (sıfırlamadan) | 2.0 |

### 3.2 Usta İşleri

#### 3.2.1 Tanım

**Usta İşi:** Oyuncunun kendi tasarladığı, beş aşamada büyüyen, tamamlandığında törenle açılan anıt ölçekli yaratım.

| Özellik | Normal yaratım | Usta İşi |
|---|---|---|
| Boyut kutusu | 8x8x12 hücre | 16x16x20 hücre |
| Parça bütçesi | 150 (1.0), 300 (1.2) | Aşamayla büyür: 120 -> 600 (§8) |
| Hareketli parça (Canlandır) | 8 | 16 |
| Yapım yeri | Atölye'de izole sahne | Adada, yerinde (Usta Alanı) + izole sahne seçeneği |
| Aşama | Tek | 5 |
| Tamamlanma | "Bitir" + plaka | Açılış töreni + büyük plaka + Defter'de çift sayfa |
| İşlev | Etkileşim noktaları | Etkileşim noktaları + Usta Çekirdeği işlevi + toplanma noktası |
| Malzeme | Temel parçalar bedelsiz; özel parçalar malzeme | Aynı + aşama katkıları (Usta'ya teslim edilen emek) |

Oyun ne yapılacağını söylemez. Kule, köprü, gemi, saray, dev ağaç ev, atlıkarınca: biçim tamamen oyuncunundur. İsteğe bağlı "Usta kartları" (resimli İlham kartları) fikir verir; uymak zorunlu değildir, puanlanmaz.

#### 3.2.2 Açılma

| Koşul | Değer |
|---|---|
| AS | İlk Usta İşi: AS 25. Sonrakiler (AS 40 ekseninde): 28, 31, 34, 37, 40 (§8) |
| Bina | Usta Kulübesi L5 |
| Alan | Adada en az 6x6 hücre boş, düz zemin (veya "düzle" önerisiyle düzlenebilir) |
| Eşzamanlılık | Aynı anda 1 etkin şantiye |
| Zorunluluk | Yok. Usta İşi hiçbir AS, bina veya koleksiyon şartında istenmez |

Tanıtım (yazısız): Usta Kulübesi'nin ustası kapıda rulo halinde büyük bir kâğıt açar; kâğıtta boş bir kaide ve üstünde soru yerine **beş basamaklı boş silüet** vardır. Oyuncu dokununca Usta Alanı aracı açılır.

#### 3.2.3 Usta Alanı (şantiye)

| Kural | Değer |
|---|---|
| İşaretleme | Oyuncu zeminde dikdörtgen sürükler: en az 6x6, en çok 16x16 hücre |
| Durum | İşaretlenen hücreler RESERVED olur; çevresine alçak şantiye çiti ve köşelerine bayraklı kazıklar konur (yalnızca görsel; Detay Puanı maliyeti sabit) |
| Zemin | Alan içi tek yükseklik seviyesi olmalı; değilse "düzle" tek dokunuş |
| Taşıma | Şantiye, içindeki eserle birlikte tek komutla taşınır (hedef alan geçerliyse) |
| Yeniden boyutlandırma | Eserin sınır kutusundan küçük olmamak koşuluyla serbest |
| İptal | Şantiye kaldırılır; eser taslak olarak Atölye rafına gider; hiçbir katkı kaybolmaz (§3.2.11) |
| Düzenleme | Alana dokununca kamera şantiyeye iner ve editör **yerinde** açılır: ada arka planda görünür kalır (diğer chunk'lar LOD1) |

#### 3.2.4 Aşamalar

| Aşama | Ad | Parça bütçesi (kümülatif) | Yükseklik sınırı (hücre) | Açılan anıt parça ailesi | Aşama sonu sunumu |
|---|---|---|---|---|---|
| 1 | Temel | 120 | 4 | Büyük kaide, geniş basamak, temel taşı | Temel taşı yerine oturur; usta çekiç vurur |
| 2 | İskelet | 240 | 8 | Büyük sütun, büyük kemer, kiriş, uzun direk | İskele belirir; sakinler bakmaya gelir |
| 3 | Gövde | 360 | 12 | Büyük duvar paneli, kubbe dilimi, büyük pencere, vitray panel | İskele yarıya iner; ilk ışık yanar |
| 4 | Taç | 480 | 16 | Külah, kubbe tepesi, kule başlığı, bayrak direği, çark ve çan (Canlandır 16) | İskele kalkar; örtü serilir |
| 5 | Açılış | 600 | 20 | Süs takımı: kurdele, fener dizisi, büyük plaka, **Usta Çekirdeği** yuvası | Açılış töreni (§3.2.9) |

Kurallar:

- Aşamalar **bütçe ve çeşit** ekler; hiçbir parçayı, aracı veya biçimi yasaklamaz (K20). Aşama 1'de de istenen her temel parça kullanılabilir; yalnızca toplam parça ve yükseklik sınırlıdır.
- Aşama sınırları teknik ve sunum amaçlıdır: eser adada **her aşamada pişmiş ve görünür** durur; oyuncu yarım anıtıyla yaşar.
- Oyuncu bir aşamanın bütçesini doldurmak zorunda değildir. Aşamayı geçmek için koşul: aşama katkısı teslim edildi (§3.2.6) **ve** oyuncu "sıradaki aşama" ikonuna dokundu. Eser 10 parçayla da 5. aşamaya gelebilir.
- Serbest Atölye'de Usta İşi taslağı **tam bütçeyle** (600 parça, 20 hücre) bedelsiz denenebilir; adaya taşıma aşamalıdır. Yetişkin oyuncu tüm tasarımı önceden yapıp aşama aşama "inşa edebilir".
- Önceki aşamada konmuş parçalar her zaman düzenlenebilir.

#### 3.2.5 Usta Çekirdeği

Her Usta İşi'ne bir **çekirdek** takılır: eserin kalbi olan tek özel parça. Çekirdek, tamamlanan esere bir "yaşayan işlev" verir. İşlevler ambiyans ve kozmetiktir; güç, üretim veya bonus vermez.

| Çekirdek | Alan | Görünüm | Yaşayan işlev |
|---|---|---|---|
| Ocak | Yuva | Sıcak ışıklı büyük ocak | Gece sıcak ışık halesi; sakinler akşam çevresinde toplanır |
| Filiz | Doğa | Işıldayan dev fidan | Mevsime göre yaprak rengi; çevresine kelebek ve kuş çeker |
| Küre | Bilgi | Dönen gök küresi | Güncel gün evresini gösterir; Gök Kadranı ön ayarı esere dokunarak da seçilir |
| Çan | Sanat | Büyük çan veya org borusu | Gün evresi değişiminde kısa melodi; ada müziğine özel katman (Müzik Stüdyosu'ndan seçilir) |
| Meşale | Hareket | Alevsiz ışıklı meşale veya rüzgâr gülü | Rüzgârla döner; çevresinde sakinler spor ve oyun animasyonu yapar |
| Çeşme | Topluluk | Su fışkıran çeşme | Su sesi ambiyansı; ziyaretçilerin buluşma noktası; hayvanlar su içer |

Kurallar: her çekirdek oyuncu başına bir kez kullanılır (6 çekirdek = en fazla 6 Usta İşi); çekirdek eserin herhangi bir yerine soketle takılır; rengi ve ölçek sınıfı LIMITED (0.75–1.5); çekirdek 5. aşamada takılır ama seçimi 1. aşamada yapılır (usta, seçilen çekirdeği şantiyenin kenarında bir sandıkta bekletir: görünür hedef).

#### 3.2.6 Aşama katkıları (emek)

Aşamayı geçmek için Usta'ya bir **katkı** teslim edilir. Katkı bekleme değildir: malzemeler hazırsa teslim anındadır.

| Aşama | Sikke | Malzeme (öneri) | Anı kalemi (isteğe bağlı) |
|---|---|---|---|
| 1 Temel | 2.000 | Taş 40, tuğla 20 | Temele gömülecek 1 Defter öğesi |
| 2 İskelet | 3.000 | Tahta 40, metal 20 | — |
| 3 Gövde | 4.500 | Tuğla 40, cam 20 | — |
| 4 Taç | 6.750 | Alaşım 20, kumaş 20, kristal 10 | — |
| 5 Açılış | 10.000 | Boya 20, kumaş 30 | Plakaya basılacak amblem |

Kurallar:

- Katkı kalemleri resimli dizilir; eldekiler dolu ve parlak, eksikler soluk kontur; eksiğe dokununca kamera kaynağa gider.
- Katkı **parça parça** teslim edilebilir; teslim edilen her kalemde şantiyede görünür bir şey değişir (taş yığını, iskele direği).
- **Anı kalemi:** oyuncu Defter'inden bir öğe seçer (ilk yaratımının küçük resmi, ilk balığı, bir fotoğrafı). Öğe **tüketilmez**; küçük bir kapsül olarak temele konur ve açılış töreninde plakanın arkasında görünür. İsteğe bağlıdır.
- Katkılar Sikke ve işlenmiş malzeme için oyun sonu **valfidir** (enflasyon önleme).
- Usta İşi kaldırılırsa veya iptal edilirse teslim edilen katkılar **iade edilmez ama kaybolmaz**: aşama ilerlemesi oyuncuya aittir ve aynı çekirdekle yeniden kurulan eserde geçerli kalır (§3.2.11).

#### 3.2.7 Durum makinesi

```
LOCKED
  -> AS ve Usta Kulübesi koşulu sağlandı
AVAILABLE
  -> oyuncu çekirdek seçer ve Usta Alanı'nı işaretler
SITE_PLACED (aşama 1 etkin)
  -> oyuncu inşa eder (BUILDING_n); eser her "kaydet ve çık"ta pişirilir
BUILDING_n
  -> aşama katkısı tamamlandı                -> STAGE_READY_n
  -> şantiye iptal                            -> SHELVED (taslak rafta; ilerleme saklı)
STAGE_READY_n
  -> oyuncu "sıradaki aşama"ya dokunur       -> aşama sunumu (2–4 sn, atlanır) -> BUILDING_n+1
  -> n = 5 ise                                -> CEREMONY
CEREMONY
  -> tören oynar veya atlanır                 -> COMPLETE
COMPLETE
  -> oyuncu düzenlemek ister                  -> EDITING (eser açık; tamamlanmışlık ve ödüller korunur)
EDITING
  -> kaydet                                   -> COMPLETE
SHELVED
  -> yeniden yerleştir                        -> BUILDING_n (aynı aşamadan)
```

Değişmezler: aşama numarası asla geri gitmez; `COMPLETE` durumundan `LOCKED`'a dönüş yoktur; tören ödülleri kimlik başına bir kez verilir; eser silinirse Geri Dönüşüm Kutusu'na gider ve onay ister.

#### 3.2.8 Pişirme ve performans

| Kural | Değer |
|---|---|
| Pişirme birimi | Eser 4x4 hücrelik sütunlara bölünerek pişirilir (en çok 16 bölüm); yalnızca değişen bölüm yeniden pişer |
| Çizim çağrısı | Tamamlanmış eser yakın görünümde <= 8, orta görünümde <= 2, uzak görünümde chunk temsilinin parçası |
| LOD | LOD0, LOD1 ve gölge vekili; genel bakışta sadeleştirilmiş tek mesh |
| Modüller | İç içe modüller instanced; 600 parça sınırı modül **örnekleri açılmış** parça sayısıdır |
| Hareketli parça | En çok 16; pişirmede ayrı tutulur |
| Detay Puanı | Eser başına sabit tavan (§8); ada bütçesinden düşer |
| Gece ışığı | Eser başına en çok 6 ışık veren parça gerçek ışık sayılır; fazlası yalnızca parlayan yüzey |
| Bellek | Pişirme worker'da; min cihazda pişirme sırasında bellek tavanı aşılmazsa devam, aşılırsa bölüm bölüm sıralı pişirme |
| Yerinde düzenleme | Çevre chunk'lar LOD1'e düşer; NPC simülasyonu yalnızca komşu chunk |

Tüm değerler Faz 1 spike ölçümleri ve `docs/37` bütçe testleriyle doğrulanır; min cihazda tutmazsa parça bütçesi 480'e indirilir (§8).

#### 3.2.9 Açılış töreni ("Vay!" 21)

**Tetikleyici:** 5. aşama katkısı tamam + çekirdek takılı + oyuncu "açılış" ikonuna (kurdele ve makas geometrisi) dokunur. Tören oyuncunun seçtiği anda başlar; kendiliğinden başlamaz.

**Hazırlık (oyuncu kontrolünde):** Gök Kadranı açıksa oyuncu tören için gün evresini seçebilir. Eser, 4. aşamadan beri büyük bir kumaş örtüyle kaplıdır (örtü eserin sınır kutusundan prosedürel üretilir).

| Zaman (sn) | Görüntü | Ses | Titreşim |
|---|---|---|---|
| 0.0 | Şantiye çiti içe doğru katlanıp kaybolur; kamera eseri ve meydanı kadraja alır | Müzik tek davul vuruşuna iner; rüzgâr | Tek orta |
| 0.8 | Sakinler ve hayvanlar dört yönden gelip yarım halka oluşturur (animasyonlu en çok 8; fazlası durağan) | Kalabalık mırıltısı yükselir | — |
| 2.0 | Karakter örtünün ipini tutar; ip gerilir | Gerilen ip; mırıltı susar | Artan |
| 3.0 | **Girdi serbest.** Örtü çekilir; kumaş dalgalanarak düşer; eser görünür | Kumaş "vuuş"; tüm müzik katmanları aynı anda girer (adanın o güne kadar duyulmuş en dolu hali) | Güçlü tek |
| 4.0 | Çekirdek devreye girer: ocak yanar, çan çalar, çeşme fışkırır, küre döner | Çekirdeğe özgü ses (çan, su, alev uğultusu) | Çekirdeğe özgü desen |
| 5.0 | Kâğıt konfeti (parçacık bütçesi içinde); sakinler zıplar ve alkışlar; hayvanlar koşar | Alkış, sevinç mırıltıları korosu | Hafif dizi |
| 6.0–11.0 | Kamera eserin çevresinde tek tam yörünge çizer; oyuncu dokunursa kontrolü alır | Müzik ana temayı tam çalar | — |
| 11.0 | Büyük plaka düşer, dört vuruşla çakılır; amblem basılır; anı kapsülü plakanın arkasında bir an parlar | Dört çekiç vuruşu, damga, son akor | Dört keskin + güçlü |
| 12.0 | Ada Günlüğü karesi alınır; Defter'de çift sayfa açılıp kapanır | Deklanşör; sayfa | — |

Kurallar:

- Girdi engelleme 3 sn; sonrası atlanır veya serbest izlenir (`docs/02` §3.5).
- Azaltılmış hareket: yörünge yok; üç sabit açı arasında çapraz geçiş.
- Tören sonrasında oyuncuya doğrudan foto modu **sunulur** (düğme bir kez atar); dışa paylaşım yine ebeveyn kapısı ardındadır ve ödülsüzdür.
- Tören Defter'deki çift sayfadan istenildiği kadar yeniden izlenir (kısa sunum değil, tam sunum).
- Tören sırasında uygulama kapanırsa eser `COMPLETE` sayılır, ödüller verilmiştir; tören bir sonraki açılışta Defter'den izlenebilir olarak işaretlenir (kendiliğinden yeniden oynamaz).

#### 3.2.10 Tamamlanan eserin işlevleri ve ödüller

| Başlık | İçerik |
|---|---|
| Yaşayan eser | En çok 8 etkileşim noktası (otur, bak, kullan); sakinlerin ve ziyaretçilerin toplanma noktası; çekirdek işlevi |
| Ses | Esere yaklaşınca çekirdek ambiyansı; oyuncu isterse bölge müzik katmanı atar |
| CP | Aşama başına ve tamamlanınca kalıcı CP (§8) |
| Defter | Çift sayfa: eserin render'ı, 5 aşamanın Günlük kareleri, anı kapsülü, tören |
| Rozet | Karakter kartında "Usta" rozeti (çekirdek ikonuyla); her çekirdek için ayrı |
| Kozmetik | Çekirdeğe özgü 1 kıyafet parçası ve 1 emote (ör. Çan: çan çalma emote'u) |
| Sakin öyküsü | Ustanın öyküsünün kapanış sahnesi |
| Plan | Eser "Usta planı" olarak kaydedilir (§3.2.11) |

Ödüllerde güç, üretim artışı, kapasite veya para birimi çarpanı yoktur.

#### 3.2.11 Yarım bırakma, iptal, plan

| Durum | Kural |
|---|---|
| Yarım bırakma | Ceza yok. Şantiye ve eser adada durur. `docs/07` yarım proje adayı olur; 30 oynanan gün ilgisiz kalırsa balondan düşer, adada kalır |
| Şantiye iptali | Eser `SHELVED`: taslak Atölye rafında ayrı "Usta rafı"na gider; aşama ilerlemesi ve çekirdek seçimi saklıdır |
| Eseri baştan yapmak | Oyuncu tüm parçaları silip aynı şantiyede sıfırdan kurabilir; aşama ilerlemesi korunur (katkı yeniden istenmez) |
| Çekirdek değiştirme | Tamamlanmamış eserde Sikke karşılığı değiştirilebilir; tamamlanmış eserde değiştirilemez (rozet kimliği) |
| Usta planı | Biçim normal planla aynıdır; boyut 600 parçada yaklaşık 10–16 KB. Tek QR'a sığmaz: dosya veya çok kareli QR ile paylaşılır (`docs/30`) |
| Başkasının Usta planını kurmak | Alan kişide Usta İşleri açık ve ilgili çekirdek kullanılmamış olmalı; aşama katkıları yine istenir; eksik tarifler resimli listelenir |
| Kopyalama | Tamamlanmış Usta İşi adada **çoğaltılamaz** (her eser tekildir); normal yaratım olarak küçültülmüş "maket" sürümü (LIMITED ölçek, etkileşimsiz) kurulabilir |

### 3.3 Koşullu keşifler (koleksiyon nadirleri)

**Tanım:** Yalnızca belirli dünya koşulları buluştuğunda ortaya çıkan keşifler.

| Koşul ekseni | Değerler | Oyuncu nasıl ulaşır |
|---|---|---|
| Gün evresi | Gündüz, gün batımı, gece, şafak | Döngü (40 dk) veya Gök Kadranı |
| Hava | Açık, bulutlu, yağmur, sis (kış temasında kar) | Tohumlu değişim veya Gök Kadranı ön ayarı |
| Mevsim | Etkinlik penceresi | Cihaz tarihi; kaçarsa sonraki yıl. %100 hesabına dahil değil |
| Yer | Bölge etiketi, zemin türü, su kenarı, yükseklik seviyesi | Oyuncunun adayı düzenlemesi |
| Yakınlık | Belirli etiketli nesnelere yakınlık (ör. >= 5 bitki, bir fener, bir gölet) | Oyuncunun yerleşimi |
| Eylem | Karakter orada duruyor, oturuyor, balık tutuyor | Oyuncu |

Örnekler:

| Keşif | Koşul |
|---|---|
| Ateş böcekleri | Gece + aynı parselde >= 5 bitki + karakter parselde |
| Gökkuşağı | Yağmurdan açığa geçiş + gündüz + kamera genel bakışta |
| Ay balığı | Gece + İskele'de balık tutma |
| Sis çiçeği | Şafak + sis + yükseklik 2 veya 3'te çim |
| Yakamoz | Gece + su kenarında fener |
| Kayan yıldız | Gece + Gözlemevi'nde gözlem etkinliği |
| Yağmur kurbağası | Yağmur + gölet (su hücresi >= 4) |
| Gün batımı kuşu | Gün batımı + adanın en yüksek noktasında karakter |

Kurallar:

- **Rastgelelik yok.** Koşul sağlandığında keşif bir sonraki simülasyon adımında belirir; "şans" tutmaz.
- **İpucu görünür.** Defter'de her keşfin silüeti ve koşul piktogramları (ay, damla, çalı, fener) durur. Hiçbir keşif ipucusuz değildir.
- **Yardım.** Oyuncu koşulların hepsini sağlayıp 3 kez ilgili yere gitmediyse karakter boşta iken o yöne bakar.
- **Gerçek saat şartı yok.** Tüm evre ve hava koşulları Gök Kadranı ile seçilebilir (Gözlemevi, AS 15).
- **Sayı (1.0):** 24 koşullu keşif (§8): 12 gün evresi, 8 hava, 4 mevsim. Mevsim keşifleri ayrı, isteğe bağlı sayfadadır.
- **Ödül:** keşif CP'si, Defter hücresi, bazılarında tarif veya kozmetik. Sayfa tamamlanınca CP + küçük İnci + sayfaya özel kozmetik.
- Keşfin kendisi bazen bir "nesne" değil bir **an**dır (gökkuşağı); Defter'e o anın otomatik fotoğrafı girer.

### 3.4 Mevsim arşivi ve Anı Dükkânı

| Başlık | Kural |
|---|---|
| Arşiv | Geçmiş her mevsim etkinliğinin Defter sayfası, ücretsiz seti, müzik katmanı, foto çerçeveleri ve görev zinciri arşivde durur |
| Erişim | Etkinlik bittikten sonra ücretsiz set Anı Dükkânı'nda Sikke ile; ücretli paketler mağazada kalıcı olarak aynı fiyatla |
| Yeniden oynama | Geçmiş etkinliğin görev zinciri arşivden "anı olarak" başlatılabilir; ödülleri aynıdır; süre sınırı yoktur |
| Görünüm | Geçmiş mevsim görünümü parsel bazında tema olarak uygulanabilir (S; yarımküre farkı için de kullanılır) |
| Festival Bileti (1.1–1.2, `docs/54` IL12; tüketilmeyen) | Satın alındıysa süresi dolmaz; eski biletler arşivden alınır |
| %100 | Mevsim sayfaları ana Defter tamamlama yüzdesine girmez |
| 1.0 | Tek gömülü mevsim etkinliği olduğu için arşiv 1.1'de anlam kazanır; Anı Dükkânı mekanizması 1.0'da hazırdır |

Ayrıntı: `docs/28`.

### 3.5 Ada Günlüğü

**Tanım:** Adanın zaman içindeki fotoğraf arşivi. Oyuncunun kendi emeğine bağlılık duygusunun taşıyıcısı.

#### 3.5.1 Kare kaynakları

| Kaynak | Ne zaman | Oyuncuya sorulur mu |
|---|---|---|
| İlk kare | İlk açılışta, sis kalktıktan sonra | Hayır |
| AS artışı | Her AS'de | Hayır |
| Parsel açma | Her parselde | Hayır |
| İşaretli "Vay!" anları | `docs/02` §3.7'de "Günlük karesi: evet" olanlar | Hayır |
| Büyük değişim | Son otomatik kareden beri yerleştirilmiş nesne sayısı %25 arttı (en az 20 nesne) | Hayır |
| Proje bitişi | Yaratım, kilometre taşı, Usta İşi aşaması | Hayır |
| Elle | Foto modunda "Günlüğe ekle" ikonu | Oyuncu başlatır |

#### 3.5.2 Çekim ve saklama

| Kural | Değer |
|---|---|
| Açı (otomatik kareler) | Genel bakış kamerası, yaw 45 derece, tüm ada + %15; o anki gün evresi ve hava |
| Çözünürlük | 768x768, kayıplı sıkıştırma, kare başına <= 90 KB |
| Çekim | Ekran dışı render; kare bütçesine yayılır; oyuncu fark etmez |
| Tavan | 240 kare (yaklaşık 20 MB) |
| Tavanda inceltme | En eski dönemden başlayarak her ikinci **otomatik** kare düşürülür; ilk kare, elle eklenenler, işaretli anlar ve proje bitişleri korunur |
| Etiket | Oynanan gün numarası (`playDays`) ve AS; yazısız gösterimde kare şeridinin altında büyüyen ada silüeti |
| Yedek | `.minik` dışa aktarma dosyasına isteğe bağlı dahil edilir; OS yedeğine dahildir |
| Disk baskısı | Küçük resim önbelleğinden **sonra** ve yalnızca kullanıcıya sorularak inceltilir; sessiz silme yok |

#### 3.5.3 Görünümler

| Görünüm | Ne yapar | Sürüm |
|---|---|---|
| Şerit | Kareler zaman sırasıyla; dokununca büyür | 1.1 |
| Yan yana | İki kare, ortada sürgü ("Vay!" 20) | 1.1 |
| Hızlı dizi | Tüm kareler 6 sn'lik zaman atlamalı gösterim | 1.1 |
| "O zaman ve şimdi" kartı | Paylaşım kartı şablonu (ebeveyn kapısı) | 1.1 |
| Klip | Hızlı dizinin video olarak dışa aktarımı | 1.1 (yörünge klibiyle aynı altyapı, SN13) |
| Usta İşi sayfası | 5 aşamanın kareleri yan yana | 2.0 (Usta İşleri) |

Ada Günlüğü 1.1 ile gelir (`docs/54` IL10); Günlük bölümü Defter'de AS 17'de belirir (`docs/62`); kareler 1.1'in kurulduğu andan itibaren birikir, 1.0 kayıtları için geçmiş kare üretilmez.

### 3.6 Tema bölgesi rozetleri

Oyuncu bir alanı bölge olarak etiketler (AS 16). Bölge içeriği belirli bir çeşitliliğe ulaşınca bölge bir **rozet** kazanır. Rozet bölgenin kimliğidir; bonus değildir.

| Kural | Değer |
|---|---|
| Rozet koşulu | Bölge içinde aynı tema etiketi ailesinden >= 12 **benzersiz** nesne türü ve >= 3 farklı kategori (zemin, bitki, yapı veya mobilya, ışık, su) |
| Tema aileleri | Veri tanımlı etiket kümeleri: Japon bahçesi, plaj, orman, bilim, spor, müzik, şeker, uzay, korsan, ortaçağ köyü, gelecek şehri. Yeni aile = veri (kod değil) |
| Özgün bölge rozeti | Hiçbir aileye uymayan ama >= 20 benzersiz nesne türü veya >= 3 kendi yaratımı içeren bölge, oyuncunun kendi amblemiyle "özgün" rozet alır. Tema dayatılmaz |
| Ödül | Bölge girişine konabilen rozetli tabela (kozmetik); Defter'de bölge sayfası damgası; bölgenin foto çerçevesi |
| Olmayan | CP, Sikke, üretim, ziyaretçi bonusu (plan: bölge bonusu yok) |
| Kaybetme | Rozet kazanıldıktan sonra bölge değişse de geri alınmaz |
| Sayı | Oyuncu başına aile başına 1 rozet; özgün rozet sınırsız |
| Spam koruması | Benzersizlik şartı: aynı nesnenin kopyaları sayılmaz |

Rozet koşulu Defter'de resimlidir: aile ikonunun çevresinde 12 yuvalı halka; bölgedeki her yeni tür bir yuvayı doldurur.

### 3.7 Haftalık tema, meydan okuma, plan yayıncılığı

| Sistem | 1.0 | 1.6 |
|---|---|---|
| Haftalık yaratıcı tema | Gömülü 52 tema; gönderim yok; tema rafı (`docs/07` §3.5.2) | Gönderimli meydan okuma: fotoğraf gönderilir; **sıralama yok**; keşif rafları (yeni, sıcak, rahat, komik, güzel, sıra dışı); katılım ödülü herkese aynı; vitrine çıkana yalnızca rozet |
| Plan | Çevrimdışı plan kodu (metin, QR, dosya) | Plan yayıncılığı ve takipçi; yayınlanan plan sunucuda yeniden doğrulanır |
| Usta İşi | — | Tamamlanan Usta İşi'nin töreni arkadaş ziyaretinde "anı" olarak izlenebilir (1.5+ ile birlikte değerlendirilir) |

Ayrıntı: `docs/28`, `docs/29`, `docs/32`.

### 3.8 İkinci ada ve biyomlar (2.0 özeti)

| Başlık | Kural |
|---|---|
| Amaç | "Yeniden başlama" zevkini **sıfırlamadan** vermek: yeni boş tuval, ama tüm tarifler, araçlar, planlar oyuncuyla gelir |
| Ulaşım | Liman ve Keşif Balonu; dünya haritası |
| Biyom | Veri paketi: zemin, ağaç, su, gök seti + biyoma özgü kaynak ve keşifler |
| İlerleme | İkinci adanın ayrı AS'si **yoktur** (K3: tek eksen). CP tek havuzda toplanır |
| Paylaşılan | Envanter, tarifler, araştırma, Defter, karakter, planlar |
| Ayrı olan | Parseller, arazi, yerleşim, sakin dağılımı, bölge etiketleri, Detay Puanı bütçesi |
| Usta İşi | Her adada en çok 3 tamamlanmış Usta İşi (§8) |

Ayrıntı: `docs/55`, `docs/08`.

### 3.9 AS tavanı sonrası Canlılık Puanı

| Kural | Açıklama |
|---|---|
| Birikim | CP tavanda da birikir ve kaydedilir; kaynaklar CP parçacıklarını göstermeye devam eder |
| Gösterim | AS çubuğu "dolu ve parlak" durur; Defter'de toplam CP ve kaynak dökümü görünür. Sahte "sonraki seviye" çubuğu gösterilmez |
| Tavan yükselince | Yeni sürüm tavanı yükselttiğinde birikmiş CP **tam** sayılır; oyuncunun hak ettiği AS'ler kaybolmaz |
| Sunum | Hak edilen AS kutlamaları kuyruğa girer ve oyuncu her birini kendi dokunuşuyla açar; hiçbiri kendiliğinden veya art arda zorla oynamaz |
| Anlam | Tavandaki oyuncu için CP bir "hedef" değil, adanın canlılığının kaydıdır; hiçbir oyun sonu sistemi CP şartı koymaz |
| AS 40 ("Ada Ustası") | AS 40'a ulaşan oyuncu "Ada Ustası" unvanını alır (karakter kartı rozeti + Defter sayfası). AS 40 sonrası seviye yoktur |
| Ada Defteri kilometre taşları (1.4) | AS 40 sonrası CP, Defter'de sonlu bir kilometre taşı dizisine akar (§8 `postcap.*`): her taş yalnızca kozmetik unvan veya rozet verir. Taşlar resimli halka olarak görünür; sayaç değil, dolan halka. Son taştan sonra CP yalnızca kayıttır |
| Yenilik | Geç oyunda CP yalnızca yeni şeylerden gelir (yenilik çarpanı, `docs/24` §3.2); kilometre taşları öğütmeyle değil yeni içerikle ilerler |

### 3.10 Oyuncu tipine göre oyun sonu

| Tip (`docs/05`) | Oyun sonunda ne yapar |
|---|---|
| Yaratıcı | Usta İşleri; Serbest Atölye; modül kütüphanesi; haftalık tema |
| Dekoratör | Tema bölgesi rozetleri; mevsim görünümleri; ada düzeninin yeniden kurulması |
| Koleksiyoncu | Koşullu keşifler; mevsim arşivi; Müze sergisi |
| Kâşif | Koşullu keşiflerin tamamı; örnek adalardaki gizli keşifler; biyomlar (2.0) |
| Tamamlayıcı | Defter %100; tüm çekirdeklerle 6 Usta İşi; tüm rozetler |
| İnşaatçı | Tüm binalar azami seviye; kilometre taşı projeleri; Usta İşi aşamaları |
| Sosyal | Günlük ve "o zaman ve şimdi" kartları; plan kodu; 1.5+ ziyaret; 1.6 meydan okuma |
| Karakter özelleştirici | Çekirdek kozmetikleri; mevsim kıyafetleri; pozlu foto koleksiyonu |
| Gündelik | Mevsim değişimleri; haftalık tema; Günlük'te büyümeyi izlemek |
| Optimizasyoncu | Usta İşi katkılarını en kısa yoldan toplamak; Depo ve Pazar dengesi; araştırma ağacının tamamı |

### 3.11 Sürüm matrisi

| Sistem | 1.0 | 1.1–1.2 | 1.5 | 1.6 | 2.0 |
|---|---|---|---|---|---|
| Koşullu keşifler | 24 | + mevsim paketleriyle | — | — | + biyom keşifleri |
| Ada Günlüğü | Yok (Defter yaratımlar sayfası) | Şerit, yan yana, hızlı dizi, kart, klip | — | — | + ada başına günlük |
| Bölge rozetleri | Var | + yeni aileler | — | — | — |
| Haftalık tema | Gönderimsiz | Aynı | Aynı | Gönderimli meydan okuma | — |
| Anı Dükkânı ve arşiv | Dükkân | Arşiv | — | — | — |
| Usta İşleri | Yok | Yok | — | — | Tam sistem |
| Plan | Kod | Aynı | — | Yayıncılık, takipçi | Plan pazarı (Sikke) |
| İkinci ada | Yok | Yok | — | — | Var |
| AS tavanı | 25 | 1.1: 28; 1.2: 32 (1.3: 36; 1.4: 40) | — | — | 40 (yükselmez) |
| AS 40 sonrası kilometre taşları | Yok | 1.4 | — | — | Aynı |

### 3.12 Neden prestij yok

| Prestijin vaadi | Bu oyundaki karşılığı |
|---|---|
| "Yeniden başlama" tazeliği | İkinci ada (2.0); Serbest Atölye'de boş zemin; yerleşim ön ayarları (S) |
| Uzun vadeli hedef | Usta İşleri; koşullu keşifler |
| Statü işareti | Usta rozetleri; bölge rozetleri; Defter |
| Ekonomi sıfırlama | Gerekmez: Usta İşi katkıları ve Pazar valf görevi görür |

Prestij, oyuncunun kurduğu dünyayı silmeyi ödüllendirir; "Bana ait minik bir dünya" fantezisiyle doğrudan çelişir.

## 4. Veri

Usta İşi içerik tanımı (şema `docs/47`'ye `MasterWork` olarak eklenir):

```json
{
  "id": "masterwork.def.core_01",
  "ver": 1,
  "bounds": { "x": 16, "z": 16, "y": 20 },
  "stages": [
    { "n": 1, "partBudget": 120, "maxHeight": 4, "unlockFamilies": ["part.monument.base"], "contribution": { "coin": 2000, "materials": { "res.raw.stone_01": 40, "res.proc.brick_01": 20 } }, "cp": 300 },
    { "n": 2, "partBudget": 240, "maxHeight": 8, "unlockFamilies": ["part.monument.frame"], "contribution": { "coin": 3000, "materials": { "res.proc.plank_01": 40, "res.raw.metal_01": 20 } }, "cp": 300 },
    { "n": 3, "partBudget": 360, "maxHeight": 12, "unlockFamilies": ["part.monument.body"], "contribution": { "coin": 4500, "materials": { "res.proc.brick_01": 40, "res.proc.glass_01": 20 } }, "cp": 300 },
    { "n": 4, "partBudget": 480, "maxHeight": 16, "unlockFamilies": ["part.monument.crown"], "contribution": { "coin": 6750, "materials": { "res.proc.alloy_01": 20, "res.proc.fabric_01": 20, "res.raw.crystal_01": 10 } }, "cp": 300 },
    { "n": 5, "partBudget": 600, "maxHeight": 20, "unlockFamilies": ["part.monument.finish"], "contribution": { "coin": 10000, "materials": { "res.proc.paint_01": 20, "res.proc.fabric_01": 30 } }, "cp": 300 }
  ],
  "completionCp": 1000,
  "animatedPartsMax": 16,
  "interactionPointsMax": 8,
  "detailCostCap": 400,
  "cores": ["core.home.hearth_01", "core.nature.sprout_01", "core.knowledge.globe_01", "core.art.bell_01", "core.motion.torch_01", "core.community.fountain_01"],
  "unlockAs": [25, 28, 31, 34, 37, 40],
  "requires": { "building": "bld.home.master_hut_01", "level": 5 },
  "ceremony": "wow.master.ceremony_21"
}
```

Usta İşi oyuncu durumu:

```json
{
  "masterWorks": [
    {
      "uid": "mw.0001",
      "coreId": "core.art.bell_01",
      "state": "BUILDING_3",
      "stage": 3,
      "site": { "pos": [128, 0, 256], "size": [12, 12], "rot": 0 },
      "creationId": "creation.mw.0001",
      "contributed": { "3": { "coin": 4500, "materials": { "res.proc.brick_01": 25, "res.proc.glass_01": 20 } } },
      "memoryCapsule": { "kind": "creation_thumb", "ref": "creation.0007" },
      "cpGranted": ["stage:1", "stage:2"],
      "ceremonySeen": false,
      "journalFrames": ["jf.0041", "jf.0058"]
    }
  ],
  "usedCores": ["core.art.bell_01"]
}
```

Koşullu keşif tanımı (koşul dili `docs/27` ile ortak):

```json
{
  "id": "discovery.night.firefly_01",
  "ver": 1,
  "when": { "all": [
    { "type": "day_phase", "is": "night" },
    { "type": "parcel_tag_count", "tag": "plant", "gte": 5 },
    { "type": "character_in", "scope": "same_parcel" }
  ] },
  "hintPictograms": ["icon.state.moon_01", "icon.obj.bush_01"],
  "assistAfterMisses": 3,
  "random": false,
  "reward": { "cp": 50, "defterCell": "collection.discovery.night_01#3" },
  "countsForCompletion": true
}
```

Ada Günlüğü karesi:

```json
{
  "id": "jf.0041",
  "source": "masterwork_stage",
  "playDay": 63,
  "as": 25,
  "dayPhase": "sunset",
  "weather": "clear",
  "file": "journal/jf_0041.webp",
  "bytes": 84210,
  "protected": true
}
```

Bölge rozeti tanımı:

```json
{
  "id": "badge.zone.japanese_garden_01",
  "ver": 1,
  "family": "theme.japanese",
  "requires": { "uniqueAssetsWithTag": 12, "categoriesMin": 3 },
  "reward": { "sign": "deco.sign.badge_japanese_01", "photoFrame": "frame.zone.japanese_01" },
  "cp": 0
}
```

AS tavanı alanları: `island.level` tavanla sınırlanır; `island.cp` sınırsız birikir; `pendingAsCelebrations` tavan yükseldiğinde doldurulur.

## 5. Hata durumları

| Durum | Neden | Önleme | Tespit | Kurtarma |
|---|---|---|---|---|
| Usta İşi pişirmesi min cihazda bellek aşar | 600 parça | Bölüm bölüm pişirme; bütçe spike ile doğrulanır | Bellek baskısı olayı | Sıralı pişirme; kalite düşür; başarısız bölüm kaynak parçalarla geçici gösterilir; eser kaybolmaz |
| Pişirme sırasında uygulama kapanır | Arka plan | Kaynak parça listesi her zaman kayıtta; pişmiş mesh önbellektir | Yüklemede `bakedHash` uyuşmazlığı | Yeniden pişirme |
| Aşama katkısı teslimi yarıda kalır | Kapanma | Her kalem ayrı komut | Komut günlüğü | Kaldığı kalemden sürer; çift düşüm yok |
| Usta Alanı geçersizleşir | Oyuncu alanın altındaki araziyi değiştirmek ister | RESERVED hücrelerde arazi komutu reddedilir; "şantiyeyi taşı" önerisi | Doğrulayıcı | Tek dokunuş: taşı |
| Eser aşama bütçesini aşar | Serbest Atölye'de 600 parçalı taslak, adada aşama 2 | Adaya taşımada aşama bütçesi kadar parça yerleşir; kalanı "bekleyen parçalar" olarak soluk hayalet | Bütçe denetimi | Aşama ilerledikçe bekleyenler kendiliğinden yerleşir |
| Desteksiz parça aşama geçişinde | Alt parça silindi | Mor hayalet + tek dokunuş düzeltme | UNSUPPORTED | Çözülmeden aşama geçişi kapalı; taslak kaydı açık |
| Tören sırasında kapanma | Arka plan | Ödüller törenden **önce** verilir | `ceremonySeen = false`, durum `COMPLETE` | Defter'den izlenebilir; kendiliğinden tekrar oynamaz |
| Törende NPC sayısı bütçeyi aşar | Çok sakin | Animasyonlu en çok 8; fazlası durağan | — | — |
| Usta planı içe aktarımında çekirdek kullanılmış | Oyuncu o çekirdeği harcamış | İçe aktarma ön denetimi | Doğrulayıcı | Başka kullanılmamış çekirdek seçtirilir veya plan normal yaratım maketine dönüştürülür |
| Usta planı QR'a sığmaz | Boyut | Dosya veya çok kareli QR | Boyut denetimi | — |
| Eski sürüm Usta planı | Parça kaldırılmış | Kalıcı kimlik + remap + miras mesh | Yükleyici | Kısmi yükleme + rapor; sessiz silme yok |
| Koşullu keşif hiç tetiklenmez | Koşul ulaşılmaz (ör. gölet yapılamıyor) | İçerik doğrulayıcı: her koşulun 1.0'da ücretsiz ulaşılabilir olduğu bot ile kanıtlanır | Bot senaryosu | Koşul gevşetilir |
| Keşif "şans" gibi hissedilir | Oyuncu koşulu fark etmez | Koşul piktogramları; karakter yardımı | Oynatma testi | İpucu güçlendirilir |
| Saat oynayarak mevsim keşfi | Cihaz tarihi | Kabul edilir (tek oyunculu); mevsim sayfası %100'e dahil değil | — | — |
| Günlük depolaması dolar | 240 kare | Tavan + inceltme | Disk denetimi | Korunan kareler kalır; kullanıcıya sorulur |
| Günlük karesi bozuk | Yarım yazma | Atomik yazma; kare üst verisi ayrı | Yüklemede dosya denetimi | Kare "eksik" yer tutucusuyla gösterilir; diğerleri etkilenmez |
| Rozet için nesne yığma | Oyuncu rozeti "ödül" sanar | CP yok; benzersizlik şartı | — | — |
| Tavanda oyuncu "bitti" hisseder | Sürüm tavanı (1.0: AS 25) | §3.1 sistemleri; tavanda sahte çubuk yok | Beta çıkış görüşmeleri | Sonraki sürümün içerik takvimi (1.1 tavanı AS 28); Usta İşleri 2.0'da kalır |
| AS 40 sonrası "hedef yok" hissi | Seviye bitti | Ada Defteri kilometre taşları (§3.9), koşullu keşifler, mevsimler | Beta çıkış görüşmeleri | Kilometre taşı listesi veriyle genişletilir (yalnızca kozmetik) |
| Tavan yükselince 5 AS birden açılır | Birikmiş CP | Kutlama kuyruğu, oyuncu dokunuşuyla | — | — |
| Tamamlanmış Usta İşi silinir | Kazara | Onay + Geri Dönüşüm Kutusu (7 gün, 200 öğe) | — | Geri yükle; kutudan da düşerse Usta rafındaki plan ile yeniden kurulur, aşama ilerlemesi ve rozet saklıdır |
| Anı kapsülündeki öğe silinmiş | Oyuncu o yaratımı sildi | Kapsül küçük resmin kopyasını tutar | — | Kapsül görünümü korunur |

## 6. Test ve kabul ölçütleri

- **Usta İşi durum makinesi:** özellik tabanlı test; rastgele komut dizilerinde aşama asla geri gitmez; ödüller kimlik başına bir kez; `COMPLETE` sonrası düzenleme ödülleri değiştirmez.
- **Usta İşi performansı:** 600 parçalı, 16 hareketli parçalı, 6 ışıklı sentetik eser min cihazda 30 fps; yakın görünümde çizim çağrısı <= 8; pişirme süresince kare süresi bütçede; bellek tavanı aşılmaz.
- **Beş aşama botu:** bot 5 aşamayı tamamlar; her aşamada süreç öldürme enjeksiyonu; kayıp 0.
- **Asgari eser:** 10 parçalı eser 5. aşamaya ve törene ulaşır (bütçe doldurma zorunlu değil).
- **Serbest Atölye:** 600 parçalı taslak hiçbir malzeme istemeden kurulur (yalnızca temel parçalarla).
- **Tören:** girdi engelleme <= 3 sn; atlama ve tam izleme aynı durumu üretir; azaltılmış hareket karşılığı var; törende ağ çağrısı 0.
- **Zamanlayıcı taraması:** Usta İşi, keşif, rozet ve Günlük tanımlarında süre alanı yok.
- **Koşullu keşifler:** her keşif için bot, koşulları yalnızca 1.0'da ücretsiz araçlarla kurar ve keşfi alır; `random: false` doğrulanır; Gök Kadranı ile her evre ve hava koşulu erişilebilir.
- **Günlük:** 240 kare tavanında inceltme korunan kareleri silmez; toplam boyut <= 22 MB; ekran dışı çekim kare süresini bütçe dışına çıkarmaz.
- **Rozet:** her aile için en az bir ulaşılabilir kombinasyon bot ile kanıtlanır; rozet CP'si 0.
- **AS tavanı:** tavanda CP birikir; `island.level` değişmez; tavan yükseltilen test derlemesinde (25 -> 28 -> 32 -> 36 -> 40) kutlamalar kuyruğa girer ve kendiliğinden oynamaz.
- **AS 40 sonrası:** AS 40'ı geçen CP yalnızca kilometre taşlarını açar; taşlar yalnızca kozmetik verir (Sikke, malzeme, İlham, güç 0); 10. taştan sonra CP yalnızca kaydedilir, yeni sayaç veya seviye belirmez.
- **Yokluk:** Usta İşi 3. aşamada 90 gün atlayan bot aynı durumdan sürer.
- **Metinsiz:** Usta İşi açılışı, katkı teslimi, aşama geçişi, tören ve Günlük `empty` dil paketinde tamamlanır.
- **Oynatma testi (Usta İşleri sürümünde):** 6 oyun sonu oyuncusundan >= 4'ü ilk Usta İşi'ni yönlendirmesiz başlatır; iki oyuncunun aynı çekirdekle yaptığı eserler belirgin farklıdır.
- **Simülatör:** Usta İşi katkıları aktif profilde aşama başına 2–5 saatlik emek ister; "48 saat ilerleme yok" alarmı 0.

## 7. Bağımlılıklar

| Dayandığı | Neden |
|---|---|
| `docs/14`, `docs/15` | Editör, bütçe, destek grafı, pişirme, plan, iç içe modüller |
| `docs/37`, `docs/38` | Usta İşi performans ve bellek bütçesi |
| `docs/10`, `docs/20` | Usta Kulübesi, usta NPC, sakin toplanması |
| `docs/24`, `docs/23` | Katkı maliyetleri, valf etkisi, simülatör |
| `docs/26` | Defter, keşif sayfaları, rozet sayfası |
| `docs/27` | Koşul dili |
| `docs/28` | Mevsim etkinliği, Anı Dükkânı, arşiv, haftalık tema |
| `docs/29`, `docs/30`, `docs/32` | Ziyaret, plan kodu, yayıncılık |
| `docs/31` | Foto modu, ekran dışı render, kart şablonları |
| `docs/34`, `docs/36` | Tören müziği ve animasyonu |
| `docs/39` | Günlük dosyalarının kaydı ve yedeği |
| `docs/02` | "Vay!" 20 ve 21 |
| `docs/05`, `docs/06`, `docs/07` | Tipler, CP, meta döngü |
| `docs/55` | 2.0 yol haritası |
| `docs/47` | `MasterWork`, `Discovery`, `JournalFrame`, `ZoneBadge` şemaları |

## 8. Yeni sabitler (öneri)

Performans değerleri Faz 1 spike ve `docs/37` bütçe testleriyle, ekonomi değerleri ekonomi simülatörüyle doğrulanacaktır.

| Ad | Değer | Açıklama |
|---|---|---|
| Usta İşleri sürümü | 2.0 | G0'da kapatıldı (§2 notu) |
| `masterwork.stages` | 5 (Temel, İskelet, Gövde, Taç, Açılış) | — |
| `masterwork.part_budget` | 120, 240, 360, 480, 600 | Kümülatif; min cihazda tutmazsa tavan 480 |
| `masterwork.max_height` | 4, 8, 12, 16, 20 hücre | Plan kutusu 16x16x20 |
| `masterwork.animated_parts_max` | 16 | Normal yaratımda 8 |
| `masterwork.interaction_points_max` | 8 | — |
| `masterwork.lights_real_max` | 6 | Gece ışık bütçesi |
| `masterwork.bake_section` | 4x4 hücre sütun, en çok 16 bölüm | Artımlı pişirme |
| `masterwork.draw_calls_near_max` | 8 | — |
| `masterwork.detail_cost_cap` | 400 Detay Puanı | Eser başına |
| `masterwork.site_size` | 6x6 – 16x16 hücre | Usta Alanı |
| `masterwork.concurrent_max` | 1 | Etkin şantiye |
| `masterwork.per_island_max` | 3 | 2.0 |
| `masterwork.unlock_as` | 25, 28, 31, 34, 37, 40 | 6 eser |
| Usta Çekirdekleri | Ocak, Filiz, Küre, Çan, Meşale, Çeşme | Alan başına 1 |
| `masterwork.contribution.coin` | `2000 * 1.5^(n-1)` | 2.000, 3.000, 4.500, 6.750, 10.000 |
| Aşama malzemeleri | §3.2.6 tablosu | `docs/24` kesinleştirir |
| `masterwork.cp` | Aşama 300, tamamlanma 1.000 | Toplam 2.500 (AS 25 civarında yaklaşık yarım AS; yeni eşik eğrisiyle, `docs/24` §3.3) |
| Anı kapsülü | Temele konan, tüketilmeyen Defter öğesi | İsteğe bağlı |
| `ceremony.total_sec` / `block_sec` | 12 / 3 | — |
| `ceremony.npc_animated_max` | 8 | Plan NPC sınırı |
| `discovery.conditional.count_1_0` | 24 (12 evre, 8 hava, 4 mevsim) | — |
| `discovery.assist_after_misses` | 3 | Karakter yardımı |
| `journal.frame_px` / `frame_max_kb` | 768 / 90 | — |
| `journal.max_frames` | 240 | Yaklaşık 20 MB |
| `journal.big_change` | +%25 nesne ve en az 20 nesne | Otomatik kare tetikleyicisi |
| `journal.visible_as` | 18 | 1.1 (IL10); `docs/62` ile aynı |
| `badge.zone.unique_min` / `categories_min` | 12 / 3 | Tema rozeti |
| `badge.zone.original` | 20 benzersiz tür veya 3 kendi yaratımı | Özgün bölge rozeti |
| Tema aileleri (1.0) | 11 aile | Veri tanımlı |
| `as_cap` | 1.0: 25; 1.1: 28; 1.2: 32; 1.3: 36; 1.4: 40; 2.0: 40 | Ürün kararı: plan §3.1, §3.14 ile aynı |
| `postcap.milestones` | 10 kilometre taşı; ilki AS 40 eşiği + 25.000 CP, sonra her +25.000 CP | AS 40 sonrası; sonlu liste (sonsuz sayaç yok) |
| `postcap.rewards` | 3., 6., 10. taşta unvan; diğerlerinde rozet; hepsi kozmetik | AS 40'ta "Ada Ustası" unvanı ayrıca verilir |
| `pendingAsCelebrations` | Tavan yükselince kutlama kuyruğu | Oyuncu dokunuşuyla açılır |
| 1.0 tavanına varış | Aktif profilde yaklaşık 90. gün; AS 40 yaklaşık 2. yıl | Ürün kararı: plan §3.2 "90 gün: AS 25", "2 yıl: AS 40"; simülatörle doğrulanır |
| Usta rafı | Atölye'de `SHELVED` eserler için ayrı raf | — |
| Maket | Tamamlanmış Usta İşi'nin etkileşimsiz, küçültülmüş kopyası | Çoğaltma yerine |
