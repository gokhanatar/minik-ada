# 21 — Evcil Hayvanlar

> Kapsam: 1.0 = 3 hayvan (kedi, köpek, kuş), dostluk yolları, bağ düzeyleri, 3 aktif hayvan, hayvan kozmetikleri (12 parça) | 1.1–1.2 = tavşan, kaplumbağa, ördek; doğrudan fiyatlı hayvan paketleri | çevrim içi (1.5+) = ziyarette ev sahibinin hayvanları salt-okunur görünür | 2.0 = fantastik hayvanlar, ikinci adaya hayvan taşıma

## 1. Amaç ve ilkeler

Hayvanlar adaya sıcaklık ve bağlılık katar: oyuncuyu izler, nesnelerle oynar, uyur, süslenir. Bir sorumluluk değil, bir dosttur.

İlkeler:

1. **Kumar yok.** Yumurta, kutu, rastgele çıkış, nadirlik zarı yok. Her hayvan belirli, baştan sona görünür bir **dostluk yolu** ile gelir. Mağazadaki hayvan doğrudan fiyatlıdır ve ne alındığı bellidir (plan §3.7).
2. **Bakım zorunluluğu yok.** Açlık, susuzluk, temizlik, mutluluk göstergesi yok. Besleme ve sevme yalnız hoş bir etkileşimdir; yapılmaması hiçbir şeyi değiştirmez.
3. **Kayıp yok.** Hayvan küsmez, kaçmaz, hastalanmaz, üzgün görünmez. Dostluk ve bağ yalnız artar.
4. **Saat yok, seri yok.** Yol adımları **toplam** sayıdır ("toplam 5 kez balık bırak"); "3 gün üst üste" gibi koşul yoktur (K15).
5. **Güç vermez.** Hayvan malzeme, Sikke, hız kazandırmaz. Ücretli hayvan ile kazanılan hayvan arasında oynanış farkı yoktur.
6. **Yazısız.** Yol, resimli adımlar ve dolan noktalarla gösterilir (K18).
7. **Aynı üretim hattı.** Hayvan bedeni, kozmetikleri ve animasyonları koddan üretilir; "tam oturma" sistemi her türün kendi vekiliyle çalışır (plan §3.5.1; docs/13).

## 2. Kararlar

| Karar | Bu dokümandaki sonucu |
|---|---|
| Plan §3.7 | 6 tür + sonra fantastikler; aynı anda adada 3 aktif hayvan; kozmetik takılabilir; bakım yok. |
| Plan §8 | 1.0 içerik hedefi 3 hayvan: kedi, köpek, kuş. |
| K5 | Hayvan satışı yalnız doğrudan fiyatlı, tüketilmeyen paket olarak (1.1+). 1.0'daki üç hayvanın üçü de oynayarak kazanılır. |
| K15 | Yol adımları ve kap boşalması eylem sayacına bağlıdır (docs/12 §3.5), saate değil. |
| K13 | Tür başına parametrik beden vekili, iskelet, poz anahtarları; elle model yok. |
| K14 | Hayvan adı isteğe bağlıdır; amblem yeterlidir; serbest metin yerel filtreden geçer. |
| K9 | Komutlar: `pet.path.deposit`, `pet.befriend`, `pet.setActive`, `pet.setMode`, `pet.interact`, `pet.equip`, `pet.setColor`. |
| Plan §7.6 | İskeletli karakter bütçesinden hayvan payı: min 2, orta 3, amiral 3 (docs/36 §3.10). |

## 3. Kurallar ve akışlar

### 3.1 Türler

| Tür | Kimlik | Sürüm | Hareket | Özel davranış |
|---|---|---|---|---|
| Kedi | `pet.cat` | 1.0 | yürür, 1,4 hücre/sn; alçak nesnelere tırmanır | güneşli/sıcak noktada uyur, kutuya girer |
| Köpek | `pet.dog` | 1.0 | yürür/koşar, 1,8 hücre/sn | top getirir, keşif işaretini koklar |
| Kuş | `pet.bird` | 1.0 | uçar (yürünebilirlik haritasını yok sayar), tünek noktalarına konar | karakterin omzuna konar, öter |
| Tavşan | `pet.rabbit` | 1.1 | sekerek yürür, 1,6 hücre/sn | çiçeklerin arasında durur, kulak oynatır |
| Kaplumbağa | `pet.turtle` | 1.1 | yürür 0,5 hücre/sn; takipte geride kalınca kabuğuna girip kayar (2 hücre/sn) | kabuğunda taşınan küçük süs |
| Ördek | `pet.duck` | 1.2 | yürür 1,0 hücre/sn; su hücrelerinde yüzer | gölette yüzer, peşinden iz bırakır |
| Fantastikler (ör. bulut kuzusu, ay tilkisi) | `pet.fantasy.*` | 2.0 | türe özgü | tema paketleriyle; doğrudan fiyatlı veya Usta İşi ödülü |

Sahip olunan hayvan sayısı sınırsızdır; **aktif** (adada görünen) en çok 3'tür. Diğerleri Hayvan Köşesi'nde "dinlenir" (görünmez, veri).

### 3.2 Dostluk yolu (genel kurallar)

Her türün yolu 3 aşamalıdır ve Ada Defteri'nin hayvan sayfasında baştan itibaren tamamı görünür: hayvanın silüeti + her aşamanın resmi + gereken adet kadar nokta.

| Aşama | Ad | Anlamı | Görsel |
|---|---|---|---|
| A1 | İz | Oyuncu hayvana özel bir nesne yerleştirir; hayvan uzaktan görünmeye başlar | pati/tüy izi, çalıdan bakan gözler |
| A2 | Yakınlaşma | Birkaç armağan; hayvan yaklaşır, sevilmesine izin verir | hayvan 3 hücreye kadar gelir |
| A3 | Dost | Toplam sayıya ulaşılır; hayvan adaya yerleşir | sarılma sahnesi (Vay anı 10), hayvan peşe takılır |

**Armağan bırakma kuralı (saatsiz tempo):**

1. Armağan, hayvana özel **kaba** (mama kabı, yemlik, oyun alanı) bırakılır: kaba dokun -> elindeki uygun öğe resimli gösterilir -> onay.
2. Kap aynı anda 1 armağan alır. Doluyken yeni armağan alınmaz (kap dolu görünür; uyarı/ceza yok).
3. Kap, bırakıldıktan sonra **eylem sayacı 3 arttığında** boşalır: hayvan gelir, yer/oynar (4–6 sn sahne; oyuncu o an başka yerdeyse sahne atlanır, sayı yine işlenir) ve sayaç 1 ilerler.
4. Sayılar toplamdır; araya ne kadar oynanış girerse girsin sıfırlanmaz.
5. Oyun kapalıyken hiçbir şey ilerlemez ve hiçbir şey kaybolmaz.
6. Yolun her adımında "nereden bulunur" bağlantısı vardır: eksik armağana dokununca kamera kaynağına gider (İskele, Bahçe ...).

**Ön koşul:** Hayvan Köşesi L1 (ilk hayvan hedefi: 1. gün, AS 11; plan §3.2; Hayvan Köşesi AS 11, docs/10). Hayvan Köşesi kurulunca üç türün silüeti Defter'de belirir ve sakin Can yolu resimli olarak tanıtır (docs/20).

### 3.3 Her hayvanın dostluk yolu

**Kedi (1.0)**

| Aşama | Yapılacak | Adet | Kaynak |
|---|---|---|---|
| A1 | Mama kabı yerleştir | 1 | Atölye tarifi (Hayvan Köşesi L1 ile açılır) |
| A2 | Mama kabına balık bırak | toplam 2 | İskele balık mini oyunu |
| A3 | Mama kabına balık bırak | toplam 5 | aynı (plan örneğiyle aynı sayı) |

Gerekli bina: İskele. Dost olunca: kedi minderi tarifi.

**Köpek (1.0)**

| Aşama | Yapılacak | Adet | Kaynak |
|---|---|---|---|
| A1 | Köpek kulübesi veya minder yerleştir (yaratım da olur: `pet_sleep` noktası atanmış herhangi bir eser) | 1 | Atölye tarifi / editör |
| A2 | Top at (topa dokun -> karakter atar -> köpek getirir) | toplam 3 | top: Atölye zanaatı |
| A3 | Top at | toplam 6 | aynı |
| A3 | Köpekle birlikte yürü: köpek peşinde iken 20 hücre yol kat et | 1 kez | - |

Top atma, kap kuralının karşılığıdır: aynı top, eylem sayacı 3 artana kadar yeniden sayılmaz (oynamak serbest, sayım aralıklı).

**Kuş (1.0)**

| Aşama | Yapılacak | Adet | Kaynak |
|---|---|---|---|
| A1 | Kuş yemliği yerleştir | 1 | Atölye tarifi |
| A2 | Yemliğe tohum bırak | toplam 4 | Bahçe hasadı |
| A3 | Yemliğe tohum bırak | toplam 8 | aynı |
| A3 | Yemliğin 4 hücre çevresinde en az 3 ağaç ya da çalı bulunsun | durum koşulu | dekor kataloğu |

**Tavşan (1.1)**

| Aşama | Yapılacak | Adet | Kaynak |
|---|---|---|---|
| A1 | Çalı yuvası yerleştir | 1 | Atölye tarifi |
| A2 | Havuç bırak | toplam 3 | Bahçe |
| A3 | Havuç bırak | toplam 6 | Bahçe |
| A3 | Yuvanın 4 hücre çevresinde en az 5 çiçek | durum koşulu | dekor |

**Kaplumbağa (1.1)**

| Aşama | Yapılacak | Adet | Kaynak |
|---|---|---|---|
| A1 | Su kenarına (kıyı ya da gölet hücresine komşu) güneşlenme taşı yerleştir | 1 | Atölye tarifi |
| A2 | Yaprak bırak | toplam 3 | Bahçe / Sera |
| A3 | Yaprak bırak | toplam 5 | aynı |
| A3 | Kaplumbağayla birlikte kıyıda yürü (10 hücre) | 2 kez | - |

**Ördek (1.2)**

| Aşama | Yapılacak | Adet | Kaynak |
|---|---|---|---|
| A1 | En az 4 su hücreli gölet + kenarına sazlık yerleştir | 1 | arazi düzenleme + dekor |
| A2 | Yem bırak (sazlığa) | toplam 4 | Bahçe |
| A3 | Yem bırak | toplam 7 | Bahçe |
| A3 | Gölete nilüfer yerleştir | 1 | dekor |

**Fantastikler (2.0) ve ücretli hayvanlar (1.1+)**

- Doğrudan fiyatlı paketle gelen hayvan satın alma anında A3'tedir (yol yoktur): mağaza kartında hayvanın 3B önizlemesi, tüm animasyonları, varsayılan rengi ve pakete dahil kozmetikler tam listelenir. Rastgele içerik yoktur.
- Kazanılan fantastik hayvanların yolu aynı üç aşamalı kalıpla yazılır (ör. ay tilkisi: gece evresinde 3 farklı keşif bul -> ay taşı yerleştir -> toplam 5 kez ay çiçeği bırak).
- Satın alma ebeveyn kapısı arkasındadır (docs/25).

**Yol tasarım kuralları (içerik doğrulayıcı zorlar):**

1. Her aşamadaki her koşul `count` (toplam sayı), `place` (yerleştir) veya `state` (adanın anlık durumu) türündendir. `streak`, `within_time`, `daily` türü koşul şemada yoktur.
2. Toplam armağan sayısı tür başına <= 10.
3. Armağanın kaynağı, hayvanın açıldığı AS'de erişilebilir bir bina olmalıdır.
4. Yol, simülatörde gündelik profilde (2 x 10 dk) en çok 3 oturumda tamamlanabilir olmalıdır.
5. A1 nesnesi kaldırılırsa ilerleme korunur; nesne yeniden konunca yol kaldığı yerden sürer.

### 3.4 Dost olduktan sonra: bağ düzeyi

Bağ düzeyi 1–5; yalnız artar. Kaynak: **bağ puanı**.

| Etkileşim | Bağ puanı | Sayım aralığı |
|---|---|---|
| Sevme (hayvana dokun -> karakter sever) | +1 | hayvan başına, eylem sayacı 5 artana kadar bir kez |
| Birlikte oyun (`pet_play` noktası, top, oyuncak) | +1 | aynı |
| İsteğe bağlı besleme (kaba armağan) | +1 | kap kuralı (eylem sayacı 3) |
| Hayvanla fotoğraf | +2 | hayvan başına bir kez + her bağ düzeyinde bir kez |

Sayım aralığı dışında etkileşim serbesttir: animasyon oynar, kalp parıltısı çıkar; yalnız puan işlenmez. Hiçbir etkileşim zorunlu değildir; puan hiçbir koşulda azalmaz.

| Bağ düzeyi | Toplam puan | Açılan |
|---|---|---|
| 1 | 0 (dost olunca) | Takip, 1 kozmetik yuvası (boyun), renk/desen seçimi, ad/amblem |
| 2 | 5 | Türe özgü numara 1 (ör. kedi: patiyle "çak"; köpek: yuvarlanma; kuş: omuzda şarkı) |
| 3 | 12 | 2. ve 3. kozmetik yuvası (baş, sırt); numara 2 |
| 4 | 22 | Türe özel mobilya tarifi (tırmanma kulesi, çeviklik engeli, kuş banyosu ...) |
| 5 | 35 | Oyuncuyla ortak foto pozu; Defter hayvan sayfası tamamlanır (CP + küçük İnci, plan §3.10) |

Oyuncuya etkileşimin karşılığı: `pet_play` etkinliği 3 İlham verir (docs/12 §3.5; tazelik kuralıyla).

### 3.5 Davranış (durum makinesi)

| Durum | Giriş | Davranış | Çıkış |
|---|---|---|---|
| `Follow` | kip "benimle gel" | Oyuncu karakterini 2–3 hücre geriden izler; karakter durunca yanına oturur. Kuş omuza konar (`omuz_S` çerçevesi) | kip değişimi; ilgi çekici nokta 4 hücre içinde -> `Interact` (kısa), sonra geri |
| `Roam` | kip "serbest gez" | Ev noktası (yatağı ya da Hayvan Köşesi) çevresinde 8 hücre yarıçapta gezinir | ilgi noktası -> `Interact` / `Play`; gece dilimi -> `Sleep` |
| `Play` | `pet_play` noktası boş ve yakın | Oyuncakla oynama klibi (4–8 sn) | bitiş -> önceki kip |
| `Interact` | tür ilgi noktası (aşağıdaki tablo) | Noktanın klibi (koklama, tırmalama, tüneme, su içme) | bitiş -> önceki kip |
| `Sleep` | gece dilimleri (docs/20 §3.3) veya uzun `Roam` | `pet_sleep` noktasında uyur; yoksa olduğu yerde kıvrılır | gün doğumu dilimi; oyuncu sevmesi |
| `React` | oyuncu dokundu / sevdi / armağan bıraktı | Tepki klibi + kalp parıltısı | bitiş -> önceki durum |
| `Point` | 5 hücre içinde bulunmamış keşif işareti | Köpek koklar ve havlar, kedi bakar, kuş üstünde döner; yalnız ipucu, ödül yok | oyuncu yaklaştı ya da 1 kez oynadı |
| `Rest` | iskelet bütçesi dışı ya da orta/uzak kademe | Durağan poz (oturan/uyuyan pişmiş mesh; docs/36 §3.10) | bütçe açıldı |
| `Stored` | aktif değil | Hayvan Köşesi'nde; görünmez | `pet.setActive` |

**Tür ilgi noktaları (etkileşim noktası etiketleri)**

| Tür | Etiketler |
|---|---|
| Kedi | `pet_sleep`, `pet_play`, `perch_low` (alçak duvar, sandık), `warm` (güneşlik, lamba altı), `box` |
| Köpek | `pet_sleep`, `pet_play`, `water_bowl`, `discovery` (keşif işaretleri), `npc` (çocuk tipleri) |
| Kuş | `perch` (ağaç, çit, çatı, yemlik, tabela), `bird_bath`, `shoulder` (oyuncu, sakin) |
| Tavşan | `pet_sleep`, `flower`, `pet_play` |
| Kaplumbağa | `sun_rock`, `shore`, `pet_sleep` |
| Ördek | `water`, `reed`, `pet_sleep` |

Kurallar:

1. **Kipler** "Ben" sekmesinin hayvanlar bölümünden hayvan başına seçilir: "benimle gel", "serbest gez", "köşede dinlen" (aktiften çıkar). Varsayılan: ilk hayvan "benimle gel", sonrakiler "serbest gez".
2. Aynı anda en çok 1 hayvan `Follow` kipinde peşte yürür; ikinci "benimle gel" seçilirse iki hayvan sıra olur (en çok 2; üçüncüsü `Roam`).
3. Hayvanlar oyuncu yaratımlarındaki noktaları kullanır (docs/14): oyuncunun yaptığı kedi evine kedi girer. Yaratım noktaları seçimde 1,5 kat ağırlık alır.
4. Yol bulma docs/20 §3.4 ile aynıdır. Farklar: kuş yürünebilirlik haritasını kullanmaz (tünekten tüneğe yay çizerek uçar; uçuş yüksekliği 2–4 hücre); ördek için su hücreleri yürünebilir; kedi `perch_low` noktalarına sıçrar (yükseklik <= 1 hücre).
5. Tick: NPC'lerle aynı 4 Hz çekirdek tick'i; hayvan, NPC etkin küme kuralına tabidir. `Follow` kipindeki hayvan her zaman etkindir.
6. Rezervasyon NPC'lerle ortak tablodadır; hayvan noktaları (`pet_*`, `perch*`) yalnız hayvanlara açıktır.
7. Hayvan, yerleşimi engellemez: üzerine nesne konursa yana çekilir (docs/12 §3.4 kural 5 ile aynı).
8. Kapalı alanda kalan hayvan toz bulutuyla en yakın bağlı hücreye alınır.
9. Sakinler hayvanlara tepki verir (docs/20 §3.7); çocuk tipleri hayvanın yanına gider ve sever.
10. Hayvan hiçbir durumda üzgün, aç, hasta klibi oynamaz; bu klipler içerikte yoktur.

### 3.6 Beden vekili, iskelet ve kozmetik (tür başına)

Her tür, docs/13 sisteminin küçük bir kopyasını taşır: ölçü tablosu -> vekil -> çerçeveler -> ofset kabuk -> oturma testi. Ölçüler alt-birim (ab; docs/13 §3.1).

| Tür | Omuz/sırt yüksekliği | Gövde uzunluğu | Kafa yarı eksenleri (x/y/z) | Boyun yarıçapı | Kemik | Üçgen (LOD0 / LOD1) |
|---|---|---|---|---|---|---|
| Kedi | 60 | 84 | 26 / 24 / 24 | 10 | 11 | 1.400 / 450 |
| Köpek | 76 | 100 | 30 / 28 / 32 | 13 | 12 | 1.500 / 500 |
| Kuş | 34 (toplam boy) | 30 | 12 / 12 / 12 | 6 | 8 | 700 / 250 |
| Tavşan | 48 | 60 | 22 / 22 / 22 | 9 | 12 | 1.300 / 450 |
| Kaplumbağa | 28 (kabuk tepesi) | 56 | 12 / 11 / 14 | 7 | 8 | 1.000 / 350 |
| Ördek | 50 (toplam boy) | 52 | 15 / 15 / 16 | 7 | 8 | 1.000 / 350 |

**İskeletler**

| Tür | Kemikler |
|---|---|
| Kedi (11) | `root, hips, chest, neck, head, leg_FL, leg_FR, leg_BL, leg_BR, tail_a, tail_b` |
| Köpek (12) | kedi + `ears` |
| Kuş (8) | `root, body, head, wing_L, wing_R, tail, leg_L, leg_R` |
| Tavşan (12) | `root, hips, chest, neck, head, ear_L, ear_R, leg_FL, leg_FR, leg_BL, leg_BR, tail` |
| Kaplumbağa (8) | `root, shell, neck_head, leg_FL, leg_FR, leg_BL, leg_BR, tail` |
| Ördek (8) | `root, body, neck, head, wing_L, wing_R, leg_L, leg_R` |

Kuyruk ve kulak kemikleri yaylı ikincil harekettir (docs/36 §3.6 parametre ailesi). Köşe başına en çok 2 etki.

**Bağlantı çerçeveleri (her türde):** `basUstu`, `boyun`, `sirt`. Türlere göre ek: kuşta `pence` (tünek teması), kaplumbağada `kabukUstu` (sırt çerçevesinin yerine).

**Kozmetik yuvaları (3)**

| Yuva | Çerçeve | Oturma tanımı | Bağ düzeyi |
|---|---|---|---|
| boyun | `boyun` | Boyun halkası; iç yarıçap = türün boyun etkin yarıçapı (tasma, fular, papyon, çan) | 1 |
| baş | `basUstu` | Kafa elipsoidine oturan iç profil; kulak boşlukları türün kulak konumlarından üretilir (minik şapka, taç, çiçek) | 3 |
| sırt | `sirt` / `kabukUstu` | Sırt etkin yüzeyine temas yaması + gövde altından dolanan kayış (pelerin, küçük çanta, eyer; kaplumbağada kabuk süsü) | 3 |

- 1.0 kozmetik sayısı: 12 (her yuva 4). Her kozmetik **tek reçetedir** ve her türün vekilinden o türe göre yeniden üretilir: aynı "kırmızı fular" kedide de kuşta da oturur. Tür x kozmetik matrisi elle doldurulmaz.
- Bir kozmetik reçetesi bir türe uygulanamıyorsa (ör. kuşta sırt çantası) tanımda `excludeSpecies` ile kapatılır; gardıropta o türde görünmez.
- Katmanlar: ten/kürk 0 -> kozmetik +2 (yığma kuralı docs/13 §3.3 ile aynı; hayvanda giysi katmanı yok).
- Çakışma kuralları: baş x boyun ayrık; sırt kayışı x boyun halkası: kayış boyun halkasının 4 ab gerisinden geçer; kuşta sırt kozmetiği kanat kök bölgesini (`wing` işgal maskesi) kaplayamaz.

**Renk ve desen (bedelsiz, K20)**

| Kanal | Anlam |
|---|---|
| A | ana kürk/tüy rengi |
| B | ikincil (karın, pati ucu, kanat ucu, kabuk deseni) |
| C | detay (burun, gaga, kulak içi) |

Desenler türe göre: düz, tekir (çizgi), benekli, çoraplı (pati uçları), yamalı (kedi, köpek, tavşan); kanat bantlı, göğüs lekeli (kuş, ördek); altıgen kabuk, halkalı kabuk (kaplumbağa). Palet docs/35; tüm renkler ilk günden açık. Renk/desen istenildiği zaman değiştirilir.

**Derleme ve bütçe:** hayvan + kozmetikleri tek mesh, tek materyal (karakter materyali), 1 çizim çağrısı. Kozmetikli üçgen tavanı: tablo LOD0 değeri + 500.

### 3.7 Animasyon setleri

Poz anahtarı biçimi docs/36 §3.1. Tür başına asgari set (1.0 türleri için tam; diğerleri sürümünde):

| Klip | Kedi | Köpek | Kuş |
|---|---|---|---|
| boşta (2 varyant) | kuyruk sallama, yalanma | dil dışarıda soluma, kulak kaşıma | baş eğme, tüy kabartma |
| yürüme / koşma (üreteç) | 4 ayak çapraz yürüyüş | yürüyüş + dörtnal | zıplayarak yürüme + uçuş döngüsü |
| oturma, uyuma | kıvrılma | yan yatış | tünekte kabarma |
| sevilme tepkisi | mırlama, sırtını kamburlaştırma | kuyruk sallama, sırtüstü | omuzda sürtünme |
| yeme | kaptan yeme | kaptan yeme | gagalama |
| oyun | yumak/kutu | top getirme | halka içinden uçma |
| numara 1 / 2 | pati "çak" / yüksek sıçrama | yuvarlanma / iki ayak üstünde | omuzda şarkı / havada takla |
| ipucu (`Point`) | kulak dikme, bakma | koklama, havlama | üstünde daire çizme |
| takip duruşu | karakterin yanında oturma | aynı | omuza konma/kalkma |
| ortak foto pozu | kucakta | yan yana, pati havada | parmağa (ele) konma |

Dört ayaklı yürüyüş üreteci: docs/36 §3.3 formüllerinin dört bacaklı sürümü (çapraz bacak çifti aynı fazda; koşuda ön ve arka çift yarım faz farkla). Parametreler tür dosyasında.

Ses: türe özgü kısa sesler (miyav, havlama, cıvıltı) docs/34; ses hiçbir zaman "şikâyet" tonunda değildir.

### 3.8 Arayüz akışı (özet)

1. **Defter -> Hayvanlar sayfası:** her tür bir kart. Dost olunmamış: silüet + üç aşamanın resimleri + dolan noktalar. Dost: hayvanın render'ı + bağ düzeyi (5 pati) + açılanların resimleri.
2. **Ben -> Hayvanlar:** sahip olunan hayvanların şeridi; her birinde kip seçici (3 piktogram), kozmetik yuvaları, renk/desen, ad/amblem.
3. **Adada hayvana dokunma:** bağlamsal halka: sev, oyna (yakında oyuncak varsa), kip değiştir, fotoğraf.
4. **Kaba dokunma:** uygun armağan elde varsa resimli onay; yoksa armağanın soluk konturu + "nereden bulunur".
5. Dördüncü hayvan aktif yapılmak istenirse: üç aktif hayvanın kartları gösterilir, biri "köşede dinlen"e alınır (hayvan el sallayarak Hayvan Köşesi'ne girer; olumsuz sahne yok).

## 4. Veri

Şemalar docs/47 (`Pet`, `PetState`, `PetCosmetic`).

**Tür tanımı**

```json
{
  "id": "pet.cat",
  "ver": 1,
  "rigVersion": 1,
  "bodyTable": "content/pets/cat_body_01.json",
  "frames": ["basUstu", "boyun", "sirt"],
  "move": { "mode": "walk", "speed": 1.4, "canPerchLow": true, "canSwim": false, "canFly": false },
  "interests": ["pet_sleep", "pet_play", "perch_low", "warm", "box"],
  "patterns": ["solid", "tabby", "spotted", "socks", "patched"],
  "defaultColors": { "A": 30, "B": 2, "C": 14 },
  "animSet": "anim.pet.cat",
  "voice": "voice.pet.cat_01",
  "unlock": { "building": "building.pet_corner", "level": 1 },
  "path": [
    { "stage": 1, "conditions": [ { "type": "place", "item": "deco.pet.food_bowl_01", "count": 1 } ] },
    { "stage": 2, "conditions": [ { "type": "count", "action": "deposit", "item": "res.fish", "target": "deco.pet.food_bowl_01", "total": 2 } ] },
    { "stage": 3, "conditions": [ { "type": "count", "action": "deposit", "item": "res.fish", "target": "deco.pet.food_bowl_01", "total": 5 } ] }
  ],
  "depositCooldownActions": 3,
  "bond": { "thresholds": [0, 5, 12, 22, 35],
            "rewards": [ { "level": 2, "type": "trick", "id": "anim.pet.cat.trick_highfive_01" },
                         { "level": 3, "type": "slots", "ids": ["head", "back"] },
                         { "level": 3, "type": "trick", "id": "anim.pet.cat.trick_leap_01" },
                         { "level": 4, "type": "recipe", "id": "recipe.deco.pet.cat_tower_01" },
                         { "level": 5, "type": "pose", "id": "anim.pose.pet.cat_hold_01" } ] },
  "nameKey": "pet.cat.name"
}
```

**Kozmetik tanımı**

```json
{
  "id": "petcos.neck.scarf_01",
  "ver": 1,
  "slot": "neck",
  "recipe": "petcos.neck.wrap",
  "params": { "width": 6, "knot": "side", "tail": 8 },
  "colorChannels": 2,
  "defaultColors": { "A": 5, "B": 33 },
  "excludeSpecies": [],
  "unlock": { "type": "recipe", "recipeId": "recipe.tailor.pet_scarf_01" },
  "nameKey": "item.petcos.neck.scarf_01.name"
}
```

**Oyuncu durumu**

```json
{
  "pets": {
    "paths": {
      "pet.cat": { "stage": 2, "counts": { "deposit:res.fish": 3 }, "bowlFilledAtCounter": 512 },
      "pet.dog": { "stage": 0, "counts": {} }
    },
    "owned": [
      { "uid": "p_01", "species": "pet.bird", "name": null, "emblem": [9, 27, 3],
        "colors": { "A": 22, "B": 40, "C": 12, "pattern": "wing_band" },
        "cosmetics": { "neck": "petcos.neck.scarf_01", "head": null, "back": null },
        "bond": 14, "bondLastCounter": { "pet": 498, "play": 470 },
        "active": true, "mode": "follow", "homePoint": "obj_0412#0", "source": "path" }
    ]
  }
}
```

Kaydedilmeyenler: konum, anlık durum, animasyon (yüklemede kip ve ev noktasından hesaplanır; `follow` kipindeki hayvan karakterin yanında belirir).

## 5. Hata durumları

| Durum | Neden | Önleme | Tespit | Kurtarma |
|---|---|---|---|---|
| Yol armağanının kaynağı yok | bina kaldırıldı/saklandı | içerik doğrulayıcı (kural 3); "nereden bulunur" | yol kartı açılışında denetim | kart, gereken binanın silüetini gösterir; ilerleme korunur |
| A1 nesnesi kaldırıldı | oyuncu düzenliyor | - | nesne olayı | ilerleme korunur; hayvan görünmez olur; nesne geri konunca sürer |
| Kap dolu iken uygulama kapandı | yaşam döngüsü | `bowlFilledAtCounter` kayıtta | yükleme | sayaç koşulu sağlanınca açılışta sessizce işlenir (sahne atlanır) |
| Çift sayım | armağan komutu iki kez | kap tek armağan alır; komut idempotent | birim testi | ikinci çağrı etkisiz |
| Durum koşulu sonradan bozuldu (ağaçlar kaldırıldı) | A3'ten sonra ada değişti | koşul yalnız dost olma anında aranır | - | dostluk geri alınmaz |
| Aktif hayvan sayısı > 3 | bozuk kayıt, içe aktarma | komut doğrulaması | yükleme makullük denetimi | fazlası "köşede dinlen"e alınır |
| Hayvan Köşesi kaldırıldı/saklandı | oyuncu binayı envantere aldı | - | bina olayı | aktif hayvanlar adada kalır; `Stored` hayvanlar korunur; ev noktası olarak en yakın `pet_sleep` ya da başlangıç parseli |
| Ev noktası (yatak) kaldırıldı | düzenleme | - | nesne olayı | başka `pet_sleep`; yoksa Hayvan Köşesi kapısı |
| Hayvan kapalı alanda/dolu hücrede | yerleşim | yana çekilme | tick değişmez denetimi | toz bulutuyla en yakın bağlı hücre |
| Tünek/nokta kayboldu (kuş havadayken) | nesne kaldırıldı | - | rezervasyon geçersiz | en yakın tünek; yoksa karakterin omzu; o da yoksa zemine iner |
| Tür tanımı içerikte yok | içerik geri alma | kimlikler silinmez | yükleme | hayvan karantinaya (veri korunur), ada yüklenir; tanım dönünce geri gelir |
| Kozmetik bu türe uygulanamıyor | `excludeSpecies`, eski kayıt | gardıropta gizli | derleme | kozmetik çıkarılır, envanterde kalır |
| Ücretli hayvan yetkisi yok (iade, geri yükleme öncesi) | mağaza | yetki önbelleği (docs/25) | açılış uzlaştırması | hayvan "köşede dinlen"e alınır, silinmez; yetki dönünce aktif edilebilir; bağ puanı korunur |
| İskelet bütçesi aşıldı | kalabalık sahne | `Rest` durumu | kare süresi | en uzak hayvan durağan poza |
| Ad filtreye takıldı | serbest metin | yerel filtre (docs/33) | giriş anı | ad kaydedilmez; amblem kalır |
| Oturma testi hatası (yeni tür/kozmetik) | reçete hatası | CI kapısı | `fit:test --pet` | içerik pakete giremez |

## 6. Test ve kabul ölçütleri

**Birim**

- Yol ilerlemesi: toplam sayım, aşama geçişi, A1 nesnesi kaldır/koy, durum koşulu değerlendirmesi.
- Kap kuralı: eylem sayacı 3 artmadan boşalmaz; doluyken ikinci armağan alınmaz.
- Bağ puanı: sayım aralığı, eşikler, ödül dağıtımı, hiçbir yolda azalmama.
- Aktif hayvan sınırı ve kip geçişleri.
- Kuş uçuş yolu: tünekten tüneğe, engelden bağımsız, ada sınırı içinde.

**Özellik tabanlı**

- Rastgele armağan/sevme/yerleşim/aktiflik komut dizileri: bağ ve yol sayaçları monoton; aktif <= 3; hiçbir hayvan dolu hücrede ya da ada dışında; kayıt -> yükleme -> kayıt bayt eşit.
- İçerik doğrulayıcı: tüm yollarda yasak koşul türü yok (`streak`, `within_time`, `daily`); toplam armağan <= 10.

**Oturma testi (docs/13 §6'nın hayvan kipi)**

- Tür başına 8 anahtar poz: dinlenme, yürüme ucu (2), oturma, uyuma, sıçrama/uçuş, yeme (baş aşağı), sevilme (sırt kambur/sırtüstü).
- Kozmetik ikili kombinasyonları (boyun x baş x sırt; 5 x 5 x 5 = 125, tam kapsama) x 8 poz x tür.
- Eşikler docs/13 §6.1 ile aynı (M1, M2, M3, M5). 0 hata şart.
- Her tür ve her kozmetik için temas sayfası (8 açı x 4 poz), insan onayı.

**Bütünleşik (başsız)**

- Kedi yolu botu: mama kabı -> 5 balık -> dost; arada eylem sayacı koşulu sağlanıyor; toplam eylem sayısı simülatör hedefinde.
- Oyun 30 dakika dokunulmadan açık: yol ve bağ sayaçları değişmez.
- 7 oyun günü boyunca hiç besleme/sevme yapılmadan oynanır: hiçbir hayvan durumu, görünümü, davranışı olumsuz değişmez (bakım zorunluluğu yok testi).

**Simülatör**

- Aktif profil: ilk hayvan 1. günde (AS 11; plan §3.2), üç hayvanın tamamı 7. güne kadar; alarm: herhangi bir yol 3 oturumdan uzun.

**Performans**

- Min cihaz: 3 aktif hayvan (2 iskeletli + 1 durağan) + oyuncu + 3 NPC bütçe içinde (docs/36 §3.10).

**Oynatma**

- 4–6 yaş: çocuk, Defter'deki yol kartından ne yapması gerektiğini yazısız anlıyor ve ilk armağanı yardımsız bırakıyor (5 çocuktan 4'ü).
- Ebeveyn görüşmesi: "hayvan çocuğu oyuna dönmeye zorluyor mu?" sorusuna olumsuz yanıt (baskı yok doğrulaması).

**Kabul ölçütleri**

1. Oyunda rastgele hayvan çıkışı yok; her yol Defter'de baştan sona görünür.
2. Hiçbir hayvan sistemi saate, takvime ya da seriye bağlı değil.
3. Bakım yapılmaması hiçbir olumsuz sonuç üretmiyor.
4. 1.0'daki 3 tür ve 12 kozmetik oturma testinden 0 hatayla geçiyor.
5. Aynı kozmetik reçetesi üç türde de kod değişmeden oturuyor.

## 7. Bağımlılıklar

| Doküman / sistem | İlişki |
|---|---|
| docs/13 | vekil, ofset kabuk, çerçeve, oturma testi, giydirme derleyicisi, renk kanalları |
| docs/36 | poz anahtarı biçimi, dört ayaklı üreteç, ikincil hareket, durağan poz, iskelet bütçesi |
| docs/12 | eylem sayacı, `pet_play` etkinliği ve İlham, karakterin sevme/atma klipleri, omuz çerçevesi |
| docs/20 | yol bulucu, rezervasyon tablosu, etkin küme, sakin tepkileri, Hayvan Köşesi sakini |
| docs/10–11 | Hayvan Köşesi, İskele, Bahçe seviyeleri ve açılma AS'leri |
| docs/14 | yaratımlara `pet_*` ve `perch` noktası atama |
| docs/16, docs/22 | hayvan nesneleri (kap, yemlik, kulübe, minder) ve tarifleri |
| docs/24, docs/25 | yol temposu simülasyonu; doğrudan fiyatlı hayvan paketleri, yetkiler |
| docs/26 | Defter hayvan sayfaları |
| docs/31 | hayvanla fotoğraf, ortak poz |
| docs/33 | ad filtresi |
| docs/34 | hayvan sesleri |
| docs/47 | şemalar |

## 8. Yeni sabitler (öneri)

Yol ve bağ sayıları ekonomi simülatörüyle doğrulanır.

| Sabit | Değer | Not |
|---|---|---|
| 1.0 türleri | kedi, köpek, kuş | plan: "3 hayvan" |
| Tür sürüm sırası | tavşan + kaplumbağa 1.1, ördek 1.2, fantastik 2.0 | |
| Ön koşul | Hayvan Köşesi L1 | |
| Yol aşaması | 3 (İz, Yakınlaşma, Dost) | |
| Kedi yolu | 1 kap + toplam 5 balık | plan örneği |
| Köpek yolu | 1 kulübe + toplam 6 top + 20 hücre birlikte yürüyüş | |
| Kuş yolu | 1 yemlik + toplam 8 tohum + 3 ağaç/çalı (4 hücre) | |
| Tavşan yolu | 1 yuva + toplam 6 havuç + 5 çiçek (4 hücre) | |
| Kaplumbağa yolu | 1 taş + toplam 5 yaprak + 2 kıyı yürüyüşü (10 hücre) | |
| Ördek yolu | 4 su hücreli gölet + sazlık + toplam 7 yem + nilüfer | |
| Kap boşalma koşulu | eylem sayacı +3 | |
| Yol başına armağan üst sınırı | 10 | |
| Yol tamamlama hedefi | <= 3 oturum (gündelik profil) | |
| Bağ eşikleri (L2–L5) | 5 / 12 / 22 / 35 | |
| Bağ puanı sayım aralığı | eylem sayacı +5 | hayvan başına |
| Foto bağ puanı | +2 | |
| Aktif hayvan | 3 | plandan |
| Peşte yürüyen hayvan | en çok 2 | |
| İskeletli hayvan (min / orta / amiral) | 2 / 3 / 3 | docs/36 |
| `Roam` yarıçapı | 8 hücre | |
| `Point` yarıçapı | 5 hücre | |
| Hızlar | kedi 1,4 · köpek 1,8 · tavşan 1,6 · ördek 1,0 · kaplumbağa 0,5 (kayma 2,0) hücre/sn | |
| Kuş uçuş yüksekliği | 2–4 hücre | |
| Tür ölçü tablosu | §3.6 | ab |
| Kemik sayıları | 11 / 12 / 8 / 12 / 8 / 8 | |
| Üçgen tavanları | §3.6 tablosu; kozmetikle +500 | |
| Kozmetik yuvası | 3 (boyun, baş, sırt) | |
| 1.0 hayvan kozmetiği | 12 (yuva başına 4) | 120 karakter parçasının dışında |
| Hayvan oturma testi | 8 poz x 125 kombinasyon x tür | |
| Kayış-boyun aralığı | 4 ab | |
