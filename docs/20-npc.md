# 20 — NPC'ler (sakinler ve ziyaretçiler)

> Kapsam: 1.0 = 8 NPC tipi, sakinler (1.0'daki binaların her biri için bir sakin), ziyaretçiler, program modeli, A* yol bulma, resimli istek sistemi, 5 adımlı sakin öyküleri | 1.1–1.2 = kalan binaların sakinleri, özel konuk (etkinlik paketleriyle), sakinlerin ev iç mekânını kullanması | çevrim içi (1.5+) = ziyaret edilen adada sakinler ev sahibinin anlık görüntüsünden üretilir (salt-okunur, istek yok) | 2.0 = ikinci adaya taşınan sakinler, adalar arası tüccar

## 1. Amaç ve ilkeler

NPC'ler adayı canlı gösterir, oyuncunun yaptıklarına değer verir ve küçük, reddedilebilir hedefler sunar. Sandbox'ı yönetmezler.

İlkeler:

1. **Ucuz simülasyon.** NPC bir veri satırıdır: `{programSatırı, hedefEtkileşimNoktası, durum}`. Görünmeyen NPC simüle edilmez; görünür olduğunda konumu programdan hesaplanır (plan §3.6).
2. **Yazısız iletişim.** İstek, tepki ve öykü resimli balon + hareket + mırıltı ile anlatılır (K18). Yazı yalnız ikincil etikettir.
3. **Ceza yok.** İstek reddedilebilir, süresi dolmaz, reddetmenin bedeli yoktur. Dostluk yalnız artar. Hiçbir NPC küsmez, ayrılmaz, azarlamaz.
4. **Baskı yok.** NPC programı ortam süsüdür; hiçbir ödül program saatine bağlı değildir. Açık isteği olan ziyaretçi ayrılmaz (K15).
5. **Yaratıma değer.** NPC'ler oyuncunun nesnelerini ve yaratımlarını fark eder, alkışlar; 1.1'de (Yaşayan eser) yaratımları gerçekten kullanır.
6. **Aynı beden, aynı giysi sistemi.** NPC görünümü karakter parça sistemiyle üretilir (docs/13); ayrı model hattı yoktur.
7. **Veriyle genişler.** Yeni sakin = tanım dosyası + öykü adımları + istek şablonları; kod yok.

## 2. Kararlar

| Karar | Bu dokümandaki sonucu |
|---|---|
| Plan §3.6 | 4 Hz tick, A* hücre ızgarası, kirli bölge yenileme, yol önbelleği, ekranda en çok 8 animasyonlu NPC. |
| Plan §7.6 | İskeletli karakter bütçesi cihaz kademesine göre: animasyonlu NPC min 3, orta 6, amiral 8 (docs/36 §3.10). Plandaki "8" üst sınırdır. |
| K15 | İstekler saatle değil eylem sayacıyla üretilir; süre sınırı yoktur. |
| K16 | Program, oyun içi 40 dakikalık döngüyü ve Gök Kadranı seçimini izler; gerçek saat kullanılmaz. |
| K18 | İstek balonu yalnız resim, nokta ve piktogramdan oluşur. NPC'ler "mırıltı dili" konuşur (plan §5.5). |
| K14 | NPC'lerle serbest metin, sohbet, ad yazma yok. |
| K9 | NPC ile ilgili tüm durum değişiklikleri komuttur: `npc.arrive`, `npc.request.open`, `npc.request.complete`, `npc.request.dismiss`, `npc.story.advance`. |
| K7 | Çarpışma fiziği yok; NPC'ler birbirinin içinden geçmemek için yalnız hedef rezervasyonu ve basit yan kaçınma kullanır. |
| Plan §3.10 | "Her yeni bina bir sakin çeker, her sakinin 5 adımlık küçük öyküsü var." |

## 3. Kurallar ve akışlar

### 3.1 NPC tipleri

| Tip | Açılma | Rol | İstek ağırlığı | 1.0 |
|---|---|---|---|---|
| ziyaretçi | Kafe L1 (ilk ziyaretçi 30–45. dakika, plan §3.16) | Tekneyle gelir, gezer, istekte bulunur, memnun ayrılır | yerleştirme, birlikte etkinlik, fotoğraf | evet |
| tüccar | Pazar | Dönen ürün tezgâhı; fazla malzeme alır | malzeme verme | evet |
| usta | Atölye, Depo, Usta Kulübesi, Terzi | Kaplama, kilometre taşı projeleri, toplu taşıma yardımı | zanaat, malzeme | evet |
| sanatçı | Sanat Stüdyosu, Foto Stüdyosu, Müze | Desen/kaplama açar; yaratımları çizer, fotoğraflar | yaratım, fotoğraf, manzara | evet |
| bilimci | Kütüphane, Laboratuvar, Gözlemevi, Sera | Araştırma ve işlenmiş malzeme çevresi | etkinlik, malzeme, keşif | evet |
| müzisyen | Müzik Stüdyosu, Meydan | Çaldığı yerde müzik katmanı ekler (docs/34) | sahne/oturma yerleştirme | evet |
| kâşif | Bahçe, Koru & Taş Ocağı, İskele, Plaj & Havuz, Liman | Keşif işaretlerini gösterir, uzaktan eşya getirir | keşif, yerleştirme | evet |
| çocuk | Hayvan Köşesi, Spor Sahası, Oyun Parkı | Oyun oynar, hayvanlarla ilgilenir, yaratımlarda oynar (1.1, Yaşayan eser) | oyun nesnesi, yaratım | evet |
| özel konuk | etkinlik paketi (Meydan) | Etkinlik süresince görünür; etkinlik görev zincirini taşır | etkinlik görevi | 1.1 (1.0 gömülü etkinliği konuksuzdur) |

**Sakin ve ziyaretçi ayrımı (rol, tip değil):**

- **Sakin:** bir binaya bağlı kalıcı NPC. Bina kurulunca tekneyle gelir ve kalır. Sabit görünümü, adı, 5 adımlı öyküsü ve dostluk düzeyi vardır. Tipini binası belirler.
- **Ziyaretçi:** geçici NPC. Tohumlu rastgele görünüm; tek istek taşır; isteği bitince ya da oyuncu isteği kapatınca bir süre gezer ve ayrılır.
- **Tüccar:** Pazar'ın sakinidir; ürün döngüsü docs/24'te.

**Sayı sınırları**

| Kalem | Değer |
|---|---|
| Adadaki sakin (veri) | kurulu bina sayısı kadar; 1.0'da en çok 16, tam içerikte 24 |
| Aynı anda adadaki ziyaretçi (veri) | AS'ye göre 1–4 (AS 6: 1 · AS 12: 2 · AS 18: 3 · AS 25: 4) |
| Ekranda animasyonlu NPC | min 3 · orta 6 · amiral 8 |
| Ekranda durağan pozlu NPC (docs/36 §3.10) | en çok 6 |
| Aynı anda açık istek | 3 |

### 3.2 Veri modeli ve simülasyon

```
NPC = {
  id, defId, rol (sakin / ziyaretçi), tip,
  program: programSatırı,
  hedef: etkileşimNoktası | hücre | yok,
  durum: Absent | Arriving | Traveling | AtPoint | Requesting | Reacting | Leaving,
  dilimBaşıKonum, yol (önbellek anahtarı), yolİlerleme
}
```

**Durum makinesi**

| Durum | Giriş | Davranış | Çıkış |
|---|---|---|---|
| `Absent` | sakin henüz gelmedi / ziyaretçi adada değil | veri yok sayılır | geliş tetiklenir -> `Arriving` |
| `Arriving` | bina kuruldu / ziyaretçi üretildi | Tekne varış noktasına yanaşır, NPC iner, el sallar (ilk ziyaretçide Vay anı 9) | iniş bitti -> `Traveling` |
| `Traveling` | yeni hedef | Yol boyunca yürür (1,2 hücre/sn) | varış -> `AtPoint`; hedef geçersizleşti -> yeniden hedef |
| `AtPoint` | hedefe varış | Noktanın etkinlik klibini oynar (otur, oku, çal ...); yanında başka NPC varsa sohbet klibi | dilim değişti -> `Traveling`; istek üretildi -> `Requesting`; olay -> `Reacting` |
| `Requesting` | istek açıldı | Oyuncu karakterine 6 hücreye kadar yaklaşır veya olduğu yerde durur; başının üstünde istek balonu | tamamlandı -> `Reacting` (sevinç); kapatıldı -> `Traveling` |
| `Reacting` | yakında yeni nesne/yaratım, istek tamamlandı, oyuncu selamı | 1–2 sn tepki klibi (alkış, şaşkınlık, el sallama) | bitiş -> önceki durum |
| `Leaving` | ziyaretçinin ziyareti bitti | Varış noktasına yürür, tekneye biner, el sallar | -> `Absent` |

**Tick (4 Hz, çekirdekte):** yalnız **etkin kümedeki** NPC'ler için çalışır (görünür chunk'lar + komşu chunk'lar; plan §7.7). Tick'te: durum geçişi, hedef seçimi, yol ilerletme (tamsayı birim konum), rezervasyon. Animasyon ve kareler arası konum ara değeri render tarafındadır (docs/36).

**Görünmeyen NPC:** tick almaz. Etkin kümeye girdiği anda konumu programdan hesaplanır:

```
konumHesapla(npc, oyunSaati):
  dilim      = dilimOf(oyunSaati)
  hedef      = programHedefi(npc, günNo, dilim)            # belirlenimci, tohumlu
  öncekiHedef = programHedefi(npc, günNo, dilim - 1)
  yol        = yolBul(öncekiHedef, hedef)                   # önbellekten
  geçen      = oyunSaati - dilimBaşı(dilim)
  yolSüresi  = yol.uzunluk / hız
  geçen < yolSüresi  -> yol üzerinde (geçen / yolSüresi) oranındaki nokta, durum Traveling
  değilse            -> hedef nokta, durum AtPoint
```

- Gök Kadranı ile zaman atlatılırsa: görünmeyen NPC'ler yeni saate göre hesaplanır; görünür NPC'ler ışınlanmaz, yeni hedeflerine yürür.
- Kayıt: NPC konumu kaydedilmez; yüklemede programdan hesaplanır. Kaydedilenler §4'te.

### 3.3 Program modeli

Oyun günü = 40 dakika (K16) = 8 **dilim** (her biri 5 dakika). Dilim -> evre eşlemesi: her dilim, başlangıç anındaki evreyi alır (evre süreleri docs/08 §3.12: gün doğumu 5, gündüz 18, gün batımı 5, gece 12 dk).

`programSatırı` = dilim başına ağırlıklı **hedef etiketi** listesi. Hedef etiketi bir etkileşim noktası etiketidir (`sit`, `read`, `music`, `eat`, `view_water`, `own_building`, `play`, `garden`, `market`, `stage`, `sleep` ...) veya `wander`.

Örnek (müzisyen sakin):

| Dilim | Hedefler (ağırlık) |
|---|---|
| 0 | `own_building` (3), `eat` (1) |
| 1 | `stage` (3), `music` (2), `wander` (1) |
| 2 | `sit` (2), `view_water` (1), `wander` (1) |
| 3 | `music` (3), `market` (1) |
| 4 | `stage` (4), `view_water` (2) |
| 5 | `eat` (2), `sit` (2) |
| 6 | `sleep` (5) |
| 7 | `own_building` (2), `wander` (1) |

**Hedef seçimi (belirlenimci):**

1. Tohum = özet(`npcId`, `günNo`, `dilim`).
2. Etiket, ağırlıklara göre tohumla seçilir.
3. O etiketi taşıyan noktalar arasından: boş (rezervasyonsuz), erişilebilir, NPC'nin bir önceki hedefine en yakın 3 aday; tohumla biri seçilir.
4. Aday yoksa sıradaki etiket; hiçbiri yoksa `wander` (kendi binasının 6 hücre çevresinde rastgele erişilebilir hücre).
5. `sleep`: sakinin kendi binasının kapısı (NPC "içeri girer" ve görünmez olur); gece dilimlerinde ekrandaki NPC sayısı doğal olarak azalır, ışıklar yanar.

**Etkileşim noktası kaynakları:** bina ve nesne tanımlarındaki `interactionPoints[]` (plan §4.2) ve 1.1'den itibaren oyuncunun yaratımlarına atadığı noktalar (docs/14 "Yaşayan eser", 1.1). Yaratım noktaları seçimde 1,5 kat ağırlık alır (oyuncunun yaptığı banka NPC oturması öncelikli görülsün).

**Rezervasyon:** her nokta tek kullanıcılıdır; rezervasyon tablosu çekirdektedir. Oyuncu karakteri önceliklidir (docs/12 §3.4 kural 6). Rezervasyon, NPC yola çıktığında alınır, noktadan ayrılınca bırakılır; etkin kümeden çıkan NPC'nin rezervasyonu düşer.

**Sohbet:** iki NPC aynı nesnenin komşu noktalarındaysa ya da yolda 2 hücre içinde karşılaşırsa 2–3 sn'lik sohbet klibi: karşılıklı mırıltı + birer piktogram balonu (tiplerine uygun: nota, çiçek, balık ...).

### 3.4 Yol bulma

**Izgara:** ada hücre ızgarası (en çok 48 x 48 = 2.304 düğüm). Her hücrenin `yürünebilir` bayrağı ve `maliyet` değeri vardır.

| Hücre durumu | Yürünebilir | Maliyet (tamsayı) |
|---|---|---|
| yol boyası (taş, tahta yol) | evet | 12 |
| çim, kum, toprak, kar | evet | 16 (kum 20, kar 20) |
| halı/zemin kaplaması katmanı (katman 0–1) | evet | altındaki zemin |
| nesne katmanı 2, `overlapClass` bitki (küçük) | evet | 24 |
| nesne katmanı 2, katı ayak izi | hayır | - |
| bina ayak izi (kapı hücresi hariç) | hayır | - |
| su (yükseklik -1) | hayır | - (köprü nesnesi yürünebilir yapar) |
| komşuyla yükseklik farkı 1, rampa var | evet | +8 |
| komşuyla yükseklik farkı >= 1, rampa yok | geçiş yok | - |
| açılmamış parsel | hayır | - |

**Algoritma:**

- A*, 8 yönlü; çapraz adım maliyeti x 1,4 (tamsayı: 16 -> 23); çapraz geçiş yalnız iki dik komşu da yürünebilirse (köşe kesme yok).
- Sezgisel: oktil uzaklık x en düşük hücre maliyeti (12).
- Yol sonrası düzleştirme: görüş hattı olan ara düğümler atılır (ızgara üzerinde Bresenham denetimi); sonuç 2–12 yol noktası.
- Hareket, hücre merkezlerinden +/-4 birim tohumlu sapmayla yapılır (NPC'ler tek çizgide yürümesin).

**Kirli bölge yenileme:** yürünebilirlik haritası parsel (chunk) başına `navVersion` taşır. Yerleştirme/kaldırma/arazi komutu yalnız etkilenen hücreleri ve parselin `navVersion` değerini günceller.

**Yol önbelleği:** anahtar = (başlangıç hücresi, hedef hücre); değer = yol + geçtiği parsellerin `navVersion` değerleri. Herhangi biri değiştiyse geçersiz. LRU, 64 yol.

**Çalışma yeri:** Web Worker'da toplu (tick başına en çok 4 istek); worker meşgulse ya da yoksa ana iş parçacığında, istek başına <= 0,5 ms bütçe (2.304 düğümde en kötü durum bunun altındadır).

**Yoldayken harita değişirse:** NPC'nin önündeki 3 hücre her tick'te denetlenir; kapanmışsa yeniden yol istenir; NPC bir tick bekler (şaşkın bakış klibi).

**Ulaşılamaz hedef:** başka aday seçilir. NPC'nin bulunduğu bileşen hiçbir hedefe bağlı değilse (oyuncu çevresini kapattıysa): toz bulutuyla en yakın, varış noktasına bağlı yürünebilir hücreye alınır. Oyuncuya uyarı verilmez (kasıtlı kapatma bir hata değildir).

**Yerleştirme ile etkileşim:**

- NPC'nin durduğu hücre yerleşimi engellemez; nesne konunca NPC bir hücre yana adım atar.
- Bina kapısı ve Varış Noktası hücreleri RESERVED'dir; kapıyı tamamen kapatan yerleşim BLOCKED'dir (plan §4.3).
- WARNING "NPC yolu daralıyor": yerleşim, bir binanın kapısından Varış Noktası'na giden tek yolu 1 hücreye düşürüyorsa.

**Yan kaçınma:** iki NPC aynı hücreye yöneliyorsa düşük `npcId` öncelikli; diğeri yarım hücre yana kayar veya bir tick bekler. Fizik yok, itişme yok.

**Varış Noktası:** `island.arrival` (docs/08 §3.6): 2 x 1 kıyı hücresi, RESERVED; oyuncu taşıyabilir, silinemez; Liman kurulunca (1.1) rıhtıma bağlanır.

### 3.5 İstek sistemi (resimli balon; yazısız)

**İstek = NPC'nin gösterdiği mini görev.** Tamamlama koşulu docs/27'deki koşul diliyle yazılır.

**Üretim (saatsiz):**

1. Eylem sayacı (docs/12 §3.5) her 12 arttığında bir üretim denemesi yapılır.
2. Koşullar: açık istek < 3; adada istek taşımayan en az bir ziyaretçi ya da dostluğu 5'ten küçük sakin var; öğretici akışı istek adımını geçmiş.
3. İsteyen seçimi: önce istek taşımayan ziyaretçi, yoksa en uzun süredir istekte bulunmamış sakin.
4. Şablon seçimi: NPC tipinin şablon havuzundan, **oyuncunun şu an karşılayabileceği** şablonlar (§3.5 "Karşılanabilirlik") arasından tohumlu seçim; son 5 istekle aynı şablon gelmez.
5. İlk istek betiklidir: ilk ziyaretçi, oyuncunun zanaatını bildiği bir bank ister (plan §3.16, 30–45. dakika).

**Karşılanabilirlik kuralı:** bir şablon yalnız şu durumda seçilir: istenen nesnenin tarifi oyuncuda var (veya bedelsiz temel parçalarla yapılabilir) **ve** gereken malzeme adada toplanabilir **ve** koşuldaki bina/arazi türü adada mevcut (su kenarı istiyorsa erişilebilir kıyı hücresi var). Kilitli bir şeyi isteyen istek üretilmez.

**İstek türleri (şablon)**

| Tür | Koşul dili örneği | Balon içeriği |
|---|---|---|
| Yerleştir | `{type:"place", tag:"bench", count:1}` | bank render'ı + 1 nokta |
| Koşullu yerleştir | `{type:"place", tag:"bench", near:"water", within:3}` | bank render'ı + dalga piktogramı |
| NPC yakınına yerleştir | `{type:"place", tag:"lamp", nearNpc:true, within:4}` | lamba render'ı + NPC silüeti yanında ok |
| Zanaat yap ve ver | `{type:"give", item:"deco.garden.pot_01", count:1}` | saksı render'ı + uzanan el piktogramı |
| Malzeme ver | `{type:"give", resource:"res.wood", count:3}` | odun render'ı + 3 nokta |
| Birlikte etkinlik | `{type:"activity", id:"activity.read", withNpc:true}` | kitap render'ı + yan yana iki figür piktogramı |
| Fotoğraf | `{type:"photo", subject:"npc"}` | kamera piktogramı + NPC silüeti |
| Yaratım | `{type:"creation", minParts:6, nearNpc:true, within:6}` | yapı taşları piktogramı + ünlem yerine parıltı |
| Bölge | `{type:"place", tag:"flower", count:5, within:4}` | çiçek render'ı + dolan çubuk |
| Hayvan | `{type:"activity", id:"activity.pet_play"}` | pati piktogramı |
| Keşif (kâşif) | `{type:"discover", id:"<keşif>"}` | keşif işareti silüeti + kamera oraya gider |

**Balon anatomisi (soldan sağa):** `[istenen şeyin render'ı] [koşul piktogramı, varsa] [adet: 1–5 nokta, fazlası dolan çubuk]` ve altında küçük `[ödül resmi]`. Rakam ve yazı yoktur; "Etiketleri göster" açıksa balona dokununca tek satır ikincil metin görünür (ICU anahtarı `npc.request.<şablon>`).

**Etkileşim akışı:**

1. NPC'nin başında küçük balon belirir (yalnız istenen şeyin resmi). HUD'daki tek görev balonu en ilgili görevi gösterir (docs/27); istek orada da temsil edilebilir.
2. Balona veya NPC'ye dokun -> balon büyür: tam anatomi + iki düğme: "göster" (kamera ilgili yere/kataloğa/kaynağa gider; eksik malzeme "nereden bulunur" bağlantısı) ve "sonra" (el sallayan figür piktogramı).
3. **"Sonra" = reddetme.** İstek kapanır, şablon havuza döner, NPC gülümseyerek baş sallar ve programına devam eder. Dostluk, Sikke, CP değişmez.
4. **Değiştir:** balonu yana kaydırmak aynı NPC'den başka bir istek getirir (bedelsiz; art arda en çok 3 kez, sonra NPC programına döner).
5. Koşul sağlanınca (olay yolundan otomatik algılanır; "ver" türünde NPC'ye dokunup onaylanır) -> NPC sevinç klibi, ödül balondan çıkar, `npc.request.complete`.

**Süre ve baskı kuralları:**

- İsteklerin süresi yoktur. Sayaç, saat, "az kaldı" göstergesi yoktur.
- Açık isteği olan ziyaretçi `Leaving` durumuna geçmez; adada kalır ve programına göre gezer.
- Oyuncu oturumu kapatırsa açık istekler kayıtta durur.
- İstekleri hiç yapmayan oyuncu hiçbir şey kaybetmez; üç açık istek dolunca yenisi üretilmez.
- Yeni istek, oyuncunun her 20 Emek Puanında (EP) bir üretilir (docs/24 §3.8; eco2 turu 2'de 15 -> 20; istek Sikke gelirini kısmak için).

**Ödül (öneri; docs/24 simülatörüyle doğrulanır; 2026-10-23 koşusunda A5 kırmızı, aşağıdaki "Bilinen açık" notuna bakın):**

| Kalem | Değer |
|---|---|
| Sikke | `40 + 12 x AS + 4 x max(0, AS - 10)^2`, istek türü çarpanı 0,8–1,5 |
| CP | 40 (docs/06 §8 `cp.visitor_request`; ziyaretçi isteği plan §3.2'deki CP kaynağıdır; aynı şablonun art arda tekrarı azalan verim) |
| Dostluk (sakin) | +1 puan |
| Tarif | sakinin her 3. isteğinde, o sakinin tarif havuzundan sıradaki |
| Eylem sayacı | +1 |

**Bilinen açık (A5 Enflasyon).** Simülatörde Sikke gelirinin %75'i isteklerden gelir (hedef %55); cüzdan/en ucuz hedef oranı oynanan sürenin %89'unda 3'ün üstünde (eşik %20), AS 3-10 arasında 8 ardışık AS cüzdan `g(AS)`'den hızlı büyür. Neden: ödül `40 + 12 AS + 4 max(0, AS-10)^2` AS ile büyür, Sikke yutakları (yükseltme, tarif, parsel) sabit tablolardır. Denenenler: istek gelişi 15 -> 20 EP (%100 -> %89), taban/eğim düşürme (%91; core `coinReward` ile simülatör eşitliği testini bozar, uygulanmadı). Olası çözüm: AS başına istek Sikke kotası, `REQUEST_COIN` ve `g(AS)` tabanını birlikte düşürmek, tekrarlanabilir Sikke yutağı eklemek (ürün kararı, core değişikliği).

"Ver" türünde verilen nesne/malzeme harcanır; "yerleştir" türünde nesne oyuncunun adasında kalır (istek, adayı güzelleştirmeye bahanedir).

### 3.6 Dostluk ve sakin öyküleri

Her sakinin **dostluk düzeyi** 0–5 (kalp yerine sakinin amblemi çevresinde 5 yaprak) ve 5 adımlı öyküsü vardır. Düzey hiç azalmaz.

**Adım kalıbı (tüm sakinlerde aynı iskelet)**

| Adım | Ad | Açılma koşulu | Ne olur | Ödül |
|---|---|---|---|---|
| 1 | Geliş | bina kuruldu | Sakin tekneyle gelir; kendini tanıtan kısa sahne (kendine özgü nesnesiyle) | Defter'de sakin sayfası açılır, CP |
| 2 | İlk istek | 1. adım bitti | Öyküye özel, betikli bir istek (her zaman karşılanabilir) | Sikke + sakinin ilk tarifi |
| 3 | Birlikte | dostluk puanı 4 + bina L2 | Sakinle birlikte yapılan etkinlik sahnesi | Eğilim XP + mırıltı/tepki |
| 4 | Keşif | dostluk puanı 9 | Sakin oyuncuyu adadaki bir şeye götürür (kamera + yürüyüş) | keşif kaydı / tarif / desen |
| 5 | Kalıcı iz | dostluk puanı 15 + bina L3 | Sakin bir **anı nesnesi** armağan eder; oyuncu istediği yere koyar | benzersiz dekor + tarifi, sayfa tamamlanır (CP + küçük İnci, plan §3.10) |

Dostluk puanı kaynakları: tamamlanan istek +1, öykü adımı +2, sakinle birlikte etkinlik +1 (aynı sakinle, eylem sayacı 10 artana kadar bir kez sayılır). Eşikler simülatörle doğrulanır.

Öykü adımları görev olarak docs/27 biçiminde yazılır; hepsi isteğe bağlıdır ve sırayla, süresiz ilerler. Adım sahneleri 6–10 sn'dir, atlanabilir, yazısızdır.

**Sakinler ve 5 adımlık öykü iskeletleri.** G0'da kapatıldı: 1.0'daki 16 binanın (docs/10) sakinleri 1.0'da adaya gelir; 5 adımlık öyküsü 1.0'da oynanan 3 sakin Lale (Kafe), Selin (Kütüphane) ve Zehra Usta'dır (Usta Kulübesi; docs/27, 60 görev içinde). Kalan öyküler ve 1.1–1.2 binalarının sakinleri 1.1–1.2'dedir.

| Bina | Sakin (`npc.resident.*`) | Tip | 1 Geliş | 2 İlk istek | 3 Birlikte | 4 Keşif | 5 Kalıcı iz (anı nesnesi) |
|---|---|---|---|---|---|---|---|
| Ev | Defne (`neighbor_01`) | ziyaretçi | Şişe mektubunun diğer yarısıyla gelir | Kapı önüne saksı | Verandada yan yana oturma | Mektup haritası bir keşif işaretini gösterir | Çerçeveli ada resmi |
| Atölye | Kemal Usta (`carpenter_01`) | usta | Alet çantasını tezgâha koyar | Bir bank zanaatı | Birlikte çekiç | Eski alet sandığı -> tarif | Usta işi tabela |
| Depo | Bora (`porter_01`) | usta | El arabasıyla sandık getirir | Üç sandık yerleştir | Birlikte istifleme | Sandıktan çıkan harita parçası | Fener direği |
| Usta Kulübesi | Zehra Usta (`builder_01`) | usta | Adayı ölçerek gezer | Köprü onarımı için malzeme | Birlikte onarım | Temel taşındaki oyma -> bina kaplaması | Ölçü direği |
| Bahçe | Elif (`gardener_01`) | kâşif | Tohum kesesiyle gelir | Üç çiçek dik | Birlikte sulama | Nadir tohum | Çiçekli kemer |
| Koru & Taş Ocağı | Aras (`woodsman_01`) | kâşif | Baltası omzunda gelir | Kütük bank | Birlikte odun toplama | Kayadaki kristal damarı | Taş kule işareti |
| Sera | Nil (`botanist_01`) | bilimci | Kucağında fidanla gelir | Saksı rafı | Birlikte ekim | Mevsim dışı çiçek | Cam fanuslu bitki |
| Hayvan Köşesi | Can (`kid_animal_01`) | çocuk | Bir kedinin peşinden koşarak gelir | Mama kabı yerleştir | Birlikte hayvan sevme | Ağaçtaki kuş yuvası | Pati izli taş |
| İskele | Hasan (`fisher_01`) | kâşif | Kayıkla yanaşır | İskeleye fener | Birlikte balık tutma | Ağa takılan şişe -> deniz kabuğu sayfası | Balıkçı ağı süsü |
| Kütüphane | Selin (`librarian_01`) | bilimci | Kitap yığını taşıyarak gelir | Okuma köşesi (bank + lamba) | Birlikte okuma | Kitap arasındaki kurutulmuş çiçek -> tarif | Kitap heykeli |
| Laboratuvar | Tuna (`chemist_01`) | bilimci | Köpüren tüple gelir | Deney için malzeme ver | Birlikte deney | Yeni boya rengi | Rüzgâr ölçer |
| Gözlemevi | Yıldız (`astronomer_01`) | bilimci | Gece, sırtında teleskopla gelir | Yüksek bir yere bank | Birlikte yıldız izleme | Takımyıldız keşfi | Gök küresi |
| Müze | Mira (`curator_01`) | sanatçı | Boş çerçevelerle gelir | Bir koleksiyon parçası sergile | Birlikte sergi gezme | Antik taşın kökeni | Kendi yaratımın için sergi kaidesi |
| Sanat Stüdyosu | Ozan (`painter_01`) | sanatçı | Şövalesiyle gelir | Manzaralı yere şövale | Birlikte resim | Yeni desen | Duvar resmi panosu |
| Müzik Stüdyosu | Ezgi (`musician_01`) | müzisyen | Çalarak gelir | Bir sahne yap (yaratım) | Birlikte çalma | Eski plak | Rüzgâr çanı |
| Foto Stüdyosu | Poyraz (`photographer_01`) | sanatçı | Her şeyi fotoğraflayarak gelir | Onunla bir fotoğraf | Birlikte poz | Gün batımı karesi (foto görevi) | Fotoğraf panosu |
| Terzi | İpek (`tailor_01`) | usta | Kumaş toplarıyla gelir | Lif ver | Birlikte dikiş | Yeni kumaş deseni | Amblemli bayrak direği |
| Spor Sahası | Rüzgar (`athlete_01`) | çocuk | Top sektirerek gelir | Kale ya da pota yerleştir | Birlikte top oyunu | Gizli antrenman yolu | Kupa kaidesi |
| Plaj & Havuz | Derya (`lifeguard_01`) | kâşif | Can simidiyle gelir | Şezlong ve şemsiye | Birlikte yüzme | Kumdaki deniz kabuğu | Kumdan kale kalıbı |
| Oyun Parkı | Çınar (`kid_play_01`) | çocuk | Uçurtmayla gelir | Salıncak ya da kaydırak (yaratım olabilir) | Birlikte oyun | Gömülü eski oyuncak | Uçurtma direği |
| Kafe | Lale (`cook_01`) | tüccar | Tepsiyle ikram getirir | Masa ve iki sandalye | Birlikte yemek pişirme | Gizli tarif | Menü tahtası (Resim Tahtası çizimi) |
| Pazar | Cemre (`merchant_01`) | tüccar | Tezgâh arabasıyla gelir | Fazla malzemeni ver | Birlikte tezgâh kurma | Uzak adadan gelen eşya | Terazi süsü |
| Meydan | Bulut (`crier_01`) | müzisyen | Çan çalarak gelir | Meydana üç bayrak | Birlikte dans | Eski çeşmenin parçası | Meydan çeşmesi |
| Liman | Umut Kaptan (`captain_01`) | kâşif | Büyük tekneyle yanaşır | İskeleye halat babası | Birlikte Keşif Balonu gezisi | Uzak adadan getirilen fidan | Pusula gülü zemin süsü |

Kurallar:

- Adım 2 isteği her zaman o anda karşılanabilir olmalıdır; içerik doğrulayıcı, isteğin gerektirdiği tarifin o binadan önce veya o binayla açıldığını denetler.
- Anı nesneleri benzersizdir (tek kopya), satılamaz, geri dönüşüm kutusuna atılamaz (yalnız "sakla").
- Adlar ikincil etikettir; sakini tanıtan şey görünümü, amblemi ve kendine özgü nesnesidir.

### 3.7 Tepkiler ("ada yaşıyor")

| Tetik | Tepki | Sınır |
|---|---|---|
| 8 hücre içinde yeni nesne yerleştirildi | NPC döner, bakar, baş sallar | NPC başına eylem sayacı 3 artana kadar bir kez |
| 8 hücre içinde yeni yaratım yerleştirildi | alkış + parıltı; sanatçı tipleri fotoğraf çeker/çizer | aynı |
| Oyuncu karakteri 2 hücre yakından geçti | el sallama; karakterin baskın Eğilimine uygun piktogram (docs/12 §3.8) | 30 sn'de bir (yalnız animasyon aralığı) |
| Oyuncu NPC'ye dokundu (istek yok) | NPC selam verir, o an yaptığı şeyin piktogramını gösterir | - |
| Gün batımı / gece | lamba, fener yakınına yönelme ağırlığı artar | program |
| Yağmur | saçak/şemsiye altı noktaları ağırlık kazanır; yoksa hızlı yürür | program |
| Oyuncu hayvanı yakınında | çocuk tipleri hayvana yönelir | program |

Tepkiler ödül vermez, hiçbir şeyi engellemez.

### 3.8 Görünüm

- Sakin: tanımda sabit parça listesi + renkler (docs/13 biçimi). Her sakinin bir **imza parçası** vardır (Kemal Usta'nın önlüğü, Yıldız'ın atkısı); silüetten tanınır.
- Ziyaretçi: tohumlu rastgele. Havuz: docs/13 kataloğunun NPC'ye açık alt kümesi; her slot için ağırlıklar; renkler paletten, tohumla. Tohum = özet(`playerId`, ziyaretçi sıra numarası) -> aynı oyuncuda aynı ziyaretçi her seferinde aynı görünür.
- NPC'ler oyuncunun sahip olmadığı parçaları giyebilir; bu parçaya dokunmak "nasıl açılır" resmini gösterir (keşif teşviki, satış yönlendirmesi değil; ücretli paket parçaları NPC havuzunda yoktur).
- Çocuk tipi: aynı iskelet, kök ölçek %80 (render ölçeği; docs/13 beden tablosu değişmez). Oturma testi %80 ölçekte yeniden koşulmaz (tekdüze ölçek katman sırasını bozmaz).
- NPC mesh'i aynı giydirme derleyicisiyle üretilir ve `defId`/tohum anahtarıyla önbelleklenir. Durağan poz mesh'leri (docs/36 §3.10) ilk ihtiyaçta pişirilir.

### 3.9 Bütçe özeti

| Kalem | Değer |
|---|---|
| Çekirdek NPC tick'i | 4 Hz; etkin küme; tick başına <= 0,3 ms |
| Yol bulma | tick başına en çok 4 istek; istek <= 0,5 ms |
| Yol önbelleği | 64 yol |
| NPC veri boyutu (kayıt) | sakin başına <= 64 bayt, ziyaretçi <= 48 bayt |
| Animasyonlu NPC | min 3 · orta 6 · amiral 8 |
| Durağan pozlu NPC | <= 6 |
| Balon (DOM/3B pano) | aynı anda <= 4 görünür |

## 4. Veri

Şemalar docs/47 (`NPC`, `NpcState`, `RequestTemplate`, `RequestState`).

**Sakin tanımı**

```json
{
  "id": "npc.resident.musician_01",
  "ver": 1,
  "role": "resident",
  "type": "musician",
  "building": "building.music_studio",
  "nameKey": "npc.resident.musician_01.name",
  "emblem": [18, 3, 44],
  "appearance": {
    "parts": { "hair": "char.hair.curly_01", "top": "char.top.shirt_02", "bottom": "char.bottom.pants_03",
               "shoes": "char.shoes.sneaker_02", "necklace": "char.necklace.scarf_01" },
    "colors": { "hair": { "A": 44 }, "top": { "A": 21, "B": 5, "pattern": { "type": "stripe", "period": 8, "angle": 0 } } },
    "signaturePart": "char.necklace.scarf_01",
    "scale": 100
  },
  "program": [
    { "slot": 0, "targets": [["own_building", 3], ["eat", 1]] },
    { "slot": 1, "targets": [["stage", 3], ["music", 2], ["wander", 1]] },
    { "slot": 6, "targets": [["sleep", 5]] }
  ],
  "requestPool": ["req.place.stage_01", "req.place.bench_near_music_01", "req.activity.play_music_01", "req.creation.any_01"],
  "recipePool": ["recipe.deco.music_stand_01", "recipe.deco.speaker_01"],
  "story": ["quest.story.musician_01_s1", "quest.story.musician_01_s2", "quest.story.musician_01_s3",
            "quest.story.musician_01_s4", "quest.story.musician_01_s5"],
  "keepsake": "deco.keepsake.wind_chime_01",
  "voice": "voice.murmur.npc_musician_01"
}
```

**İstek şablonu**

```json
{
  "id": "req.place.bench_near_water_01",
  "types": ["visitor", "explorer"],
  "condition": { "type": "place", "tag": "bench", "near": "water", "within": 3, "count": 1 },
  "feasibility": { "recipeTag": "bench", "terrain": "shore" },
  "bubble": { "item": "tag:bench", "pictogram": "icon.cond.water", "count": 1 },
  "reward": { "coinMul": 1.2, "cp": 40, "friendship": 1 },
  "minAS": 6,
  "labelKey": "npc.request.bench_near_water"
}
```

**Oyuncu durumu**

```json
{
  "npcs": {
    "residents": {
      "npc.resident.musician_01": { "arrived": true, "friendship": 7, "storyStep": 2, "requestsDone": 5, "lastRequestCounter": 388 }
    },
    "visitors": [ { "seq": 14, "seed": 918273, "arrivedCounter": 401, "requestId": "r_0031" } ],
    "visitorSeq": 14,
    "openRequests": [
      { "id": "r_0031", "npc": "visitor:14", "template": "req.place.bench_near_water_01", "openedCounter": 402, "rerolls": 0 }
    ],
    "recentTemplates": ["req.place.bench_near_water_01", "req.give.wood_01"],
    "lastSpawnCounter": 396
  }
}
```

Kaydedilmeyenler: konum, yol, anlık hedef, rezervasyonlar, animasyon durumu (yüklemede programdan hesaplanır).

## 5. Hata durumları

| Durum | Neden | Önleme | Tespit | Kurtarma |
|---|---|---|---|---|
| Yol bulunamadı | hedef kapalı alanda | BLOCKED doğrulaması, karşılanabilirlik | A* boş sonuç | başka aday hedef; yoksa `wander` |
| NPC kapalı alanda kaldı | oyuncu çevresini ördü | - | bileşen denetimi (tick) | toz bulutuyla en yakın bağlı hücreye |
| NPC dolu hücrede | yükleme, eşzamanlı yerleştirme | yerleştirmede yana adım | tick değişmez denetimi | en yakın yürünebilir hücre |
| Hedef nesne yoldayken kaldırıldı | oyuncu düzenliyor | nesne olayına abone | rezervasyon geçersiz | yeni hedef; şaşkın bakış klibi |
| Çift rezervasyon | yarış durumu | tek yazma yolu | değişmez denetimi | oyuncu > düşük `npcId`; diğeri yeniden hedef |
| Karşılanamaz istek üretildi | içerik hatası, durum değişti (tarif/bina kaldırıldı) | karşılanabilirlik denetimi üretimde | açık istekler her yerleşim/ada değişiminde yeniden denetlenir | istek sessizce kapanır, yenisi üretilir; oyuncuya ceza/uyarı yok |
| İstek koşulu algılanmadı | olay kaçtı | koşul her ilgili komutta ve yüklemede yeniden değerlendirilir | bot testi | yükleme sonrası otomatik tamamlanır |
| Çift ödül | tamamlama iki kez tetiklendi | `npc.request.complete` idempotent (istek kimliğiyle) | birim testi | ikinci çağrı etkisiz |
| Sakin binası kaldırıldı/saklandı | oyuncu binayı envantere aldı | - | bina olayı | sakin adada kalır, `own_building` hedefleri `wander` olur; dostluk ve öykü korunur; bina geri konunca bağlanır |
| Varış Noktası erişilemez | kıyı kapatıldı, kayıt bozuk | arazi komutları Varış Noktası hücrelerini korur (docs/08, docs/17 T7) | geliş tetiğinde; yüklemede kıyı denetimi | en yakın geçerli kıyı hücresine taşınır (docs/08 §5) |
| NPC tanımı içerikte yok | içerik geri alma | kimlikler silinmez | yükleme | NPC karantinaya; ada yüklenir; açık isteği kapanır |
| Görünüm parçası eksik | içerik hatası | içerik doğrulayıcı | derleme | varsayılan parça (docs/13 §5) |
| Öykü adımı ilerlemiyor | görev koşulu karşılanamaz | adım 2 karşılanabilirlik doğrulaması | simülatör/bot | hata ayıklama menüsünden ilerletme; yamayla düzeltme |
| Bütçe aşımı | kalabalık ekran | kademeli NPC sınırı | kare süresi | en uzak NPC'ler durağan poza/veriye düşer |
| Zaman atlaması (Gök Kadranı) | oyuncu saati çevirdi | - | saat olayı | §3.2 kuralı: görünmeyenler yeniden hesaplanır, görünenler yürür |
| Worker çöktü | bellek baskısı | - | zaman aşımı | ana iş parçacığında eşzamanlı yol bulma |

## 6. Test ve kabul ölçütleri

**Birim**

- A*: bilinen haritalarda en kısa yol; köşe kesme yok; rampa kuralı; su/köprü; maliyet tamsayı.
- Yol önbelleği: `navVersion` değişiminde geçersizleşme; değişmeyen parselde isabet.
- Program: aynı (`npcId`, `günNo`, `dilim`) -> aynı hedef; aday yoksa geri düşüş sırası.
- `konumHesapla`: dilim başı, yol ortası, yol sonu, zaman atlaması.
- İstek üretimi: eylem sayacı 12'nin katlarında; açık 3 iken üretim yok; son 5 şablon tekrarı yok.
- Karşılanabilirlik: tarif yok / malzeme kaynağı yok / kıyı yok durumlarında şablon elenir.
- Dostluk: yalnız artar; eşikler adımları açar.

**Özellik tabanlı**

- Rastgele yerleşim + rastgele saat atlaması dizileri: hiçbir NPC dolu hücrede, suda, ada dışında kalmaz; rezervasyon tablosunda çift kayıt olmaz; açık isteklerin hepsi karşılanabilir kalır ya da kapanır.
- Rastgele istek aç/kapat/tamamla dizileri: Sikke ve dostluk negatif olmaz; aynı istek iki kez ödül vermez.

**Bütünleşik (başsız)**

- İlk 60 dakika botu: 30–45. dakikada ilk ziyaretçi gelir, betikli bank isteği tamamlanır.
- 24 sakinin 5 adımı, tüm koşullar sağlanmış sentetik kayıtta baştan sona ilerletilir (öykü botu).
- Oyun 30 dakika dokunulmadan açık bırakılır: istek sayısı artmaz (eylem sayacı durur), hiçbir istek kaybolmaz, ziyaretçi açık isteğiyle ayrılmaz.

**Performans**

- 48 x 48 tam dolu sentetik adada 28 NPC verisi, 8 animasyonlu: tick <= 0,3 ms, yol bulma en kötü durum <= 0,5 ms (min cihaz profili).
- 100 ardışık yerleştirme sırasında yol yenileme kaynaklı kare süresi sıçraması yok (p99 kare bütçesi içinde).

**Metinsiz derleme**

- Tüm istek türleri yazısız anlaşılıyor: 4–6 yaş 5 çocuktan 4'ü "ne istiyor?" sorusunda doğru nesneyi gösteriyor (balon testi, 8 şablon).
- "Sonra" düğmesinin anlamı anlaşılıyor; çocuk isteği kapattığında olumsuz bir şey olmadığını görüyor.

**Kabul ölçütleri**

1. Ekranda animasyonlu NPC sayısı cihaz kademesi sınırını hiçbir durumda aşmıyor.
2. Hiçbir istekte süre, sayaç veya kayıp yok; reddetme bedelsiz.
3. Üretilen isteklerin %100'ü üretildiği anda karşılanabilir (bot: 10.000 üretim).
4. 1.0'daki her sakinin 5 adımı tanımlı, doğrulayıcıdan geçmiş ve botla tamamlanabiliyor.
5. (1.1) NPC'ler oyuncu yaratımlarındaki etkileşim noktalarını kullanıyor (en az oturma ve ışık).

## 7. Bağımlılıklar

| Doküman / sistem | İlişki |
|---|---|
| docs/12 | eylem sayacı, karakter rezervasyon önceliği, kişilik piktogramları, ortak yol bulucu |
| docs/13 | NPC görünümü (parça sistemi, giydirme derleyicisi) |
| docs/36 | NPC klipleri, durağan poz, iskeletli karakter bütçesi |
| docs/08, docs/17 | hücre ızgarası, yükseklik, rampa, su, parsel/`navVersion`, zaman sistemi |
| docs/10–11 | bina -> sakin eşlemesi, kapı hücreleri, bina seviyeleri (öykü koşulları) |
| docs/14, docs/15 | yaratım etkileşim noktaları, BLOCKED/RESERVED/WARNING doğrulaması |
| docs/21 | hayvanlar aynı yol bulucuyu kullanır |
| docs/22, docs/23 | tarif ve malzeme karşılanabilirliği |
| docs/24 | istek ödülleri, Pazar ürün döngüsü, simülatör |
| docs/26, docs/27 | sakin sayfaları, koşul dili, öykü görevleri, HUD görev balonu |
| docs/34 | mırıltı setleri, müzisyenin müzik katmanı |
| docs/47 | şemalar |

## 8. Yeni sabitler (öneri)

Ödül ve eşik sayıları ekonomi simülatörüyle doğrulanır.

| Sabit | Değer | Not |
|---|---|---|
| Animasyonlu NPC (min / orta / amiral) | 3 / 6 / 8 | plan: "en fazla 8" |
| Durağan pozlu NPC | <= 6 | |
| Ziyaretçi sayısı (AS 6 / 12 / 18 / 25) | 1 / 2 / 3 / 4 | |
| Açık istek üst sınırı | 3 | |
| İstek üretim aralığı | 12 eylem | eylem sayacı |
| Şablon tekrar engeli | son 5 | |
| Değiştirme hakkı | art arda 3 | bedelsiz |
| NPC yürüyüş hızı | 1,2 hücre/sn | |
| Program dilimi | 8 x 5 dakika | 40 dakikalık gün |
| Hücre maliyetleri | yol 12, çim 16, kum/kar 20, küçük bitki 24, rampa +8 | tamsayı |
| Çapraz çarpanı | x 1,4 | |
| Yol önbelleği | 64 | LRU |
| Tick başına yol isteği | 4 | |
| Tick / yol bütçesi | 0,3 ms / 0,5 ms | min cihaz |
| Önden denetlenen hücre | 3 | |
| Tepki yarıçapı | 8 hücre | |
| `wander` yarıçapı | 6 hücre | |
| Yaratım noktası ağırlık çarpanı | 1,5 | 1.1 (Yaşayan eser) |
| İstek Sikke ödülü | `20 + 6 x AS`, çarpan 0,8–1,5 | |
| İstek CP | 40 | docs/06 §8 ile aynı; azalan verim |
| Dostluk eşikleri (adım 3 / 4 / 5) | 4 / 9 / 15 puan | + bina L2 / - / L3 |
| Tarif sıklığı | her 3. istek | sakin başına |
| Çocuk tipi ölçek | %80 | render ölçeği |
| Varış Noktası | docs/08 §3.6: kıyıdaki iniş taşı (2 x 1 hücre, RESERVED, taşınabilir) | G0'da kapatıldı: başlangıçta NPC giriş noktası; Liman (1.1) kurulunca oraya taşınır |
| Özel konuk | 1.1 | G0'da kapatıldı: 1.0'da 8 NPC tipi |
