# 15 — Nesne Fiziği ve Bağlantı

> Kapsam: **1.0** — nesne uzay tanımı, tamsayı koordinat sistemi, yerleştirme doğrulayıcı (10 durum), soket/snap, bağlantı grafı, destek BFS'i, ölçek ve döndürme sınıfları. **1.1-1.2** — 300 parçalı yaratımlar için aynı algoritmalar (yalnızca sabitler büyür), X-ışını yardımı. **1.5+** — aynı doğrulayıcı Cloud Functions'ta yayınlanan plan için yeniden çalışır (core saf TS, kod değişmez). **2.0** — Usta İşi boyut kutusu 16x16x20, ortak parsel.

---

## 1. Amaç ve ilkeler

Bu doküman "bir nesne uzayda nedir, nereye konabilir, neye tutunur" sorularının tek kaynağıdır. Ada yerleştirme modu (docs/16) ve Yaratım Editörü (docs/14) aynı çekirdeği kullanır.

| # | İlke | Sonuç |
|---|---|---|
| 1 | Gerçek zamanlı fizik yok (K7) | Hiçbir şey düşmez, devrilmez, itilmez. Destek = grafta zemine erişilebilirlik |
| 2 | Tamsayı uzay (K8) | Konum, açı, ölçek, şekil parametresi tamsayıdır. NaN, kayma, z-fight ve kayıt sapması şemada imkânsızdır |
| 3 | Doğrulayıcı saf fonksiyondur | `validate(state, candidate)` yan etkisizdir; UI, QA botu, içe aktarma ve (1.5+) sunucu aynı fonksiyonu çağırır |
| 4 | Geçersiz aday state'e yazılmaz | Hayalet olarak kalır; iptalde eski yerine döner |
| 5 | Kendiliğinden taşıma yok | Sistem hiçbir nesneyi oyuncunun onayı olmadan oynatmaz; yalnızca tek dokunuş düzeltme **önerir** |
| 6 | Yaratıcılık önce (K20) | Konsol/çıkma serbest, gerilme hesabı yok, editörde parçalar iç içe geçebilir. Yalnızca teknik kararlılık, bütçe ve kayıt bütünlüğü için kural konur |
| 7 | Deterministik | Aynı girdi her cihazda aynı sonucu verir (sabit noktalı trigonometri, sıralı gezinme) |
| 8 | Artımlı | Sürükleme sırasında yalnızca değişen bileşen yeniden hesaplanır |

Bu dokümanın **kapsamı dışında**: arazi kuralları (docs/17), bina kapı/erişim tanımları (docs/10), dekorun katalog kuralları (docs/16), jest eşikleri (docs/19), editör araçları (docs/14), pişirme (docs/14 §3.17).

---

## 2. Kararlar

| Karar | Bu dokümandaki karşılığı |
|---|---|
| K6 | Yaratım = modüler parça + bağlantı grafı + bütçe. Serbest mesh yok |
| K7 | Destek = zemine bağlantı grafı erişilebilirliği (§3.8) |
| K8 | 1 hücre = 16 birim, açı 1° tamsayı, ölçek 0.25 adım (§3.2) |
| K9 | Her yerleştirme/taşıma bir `Command`; doğrulayıcı komut uygulanmadan önce çalışır |
| K15 | Doğrulama ve düzeltme anlıktır; bekleme yok |
| K18 | 10 durumun her biri yazısız anlaşılır: renk + animasyonlu piktogram + ses + titreşim (docs/19 §3.10) |
| K20 | Destek kuralı yaratıcılığı kısmaz: `selfSupported` sihirli parçalar, serbest konsol |
| Plan §4.2 | Nesne uzay tanımının zorunlu alanları (§3.1) |
| Plan §4.3 | Durum tablosu, çakışma matrisi, `fixes[]` (§3.4-3.6) |
| Plan §4.4 | Soket, temas >= %10, BFS, mor hayalet, artımlı doğrulama (§3.7-3.9) |
| Plan §4.5 | Snap öncelik sırası (§3.10) |
| Plan §4.6 | FREE / LIMITED / FIXED ölçek sınıfları (§3.12) |
| Plan §12 | Yaw serbest; pitch/roll yalnızca ilkel parçalarda 90° (§3.11) |

---

## 3. Kurallar ve akışlar

### 3.1 Nesne uzay tanımı (her varlığın meta verisinde zorunlu)

Tanım, `content/items/<id>.json` içindeki `space` bloğudur. Prosedürel reçeteden (`packages/geo`) otomatik türetilir; tanımda elle geçersiz kılınabilir. Tüm uzunluklar **birim (U)** cinsinden tamsayıdır.

| Alan | Tip | Zorunlu | Anlam | Kural |
|---|---|---|---|---|
| `footprint` | `{w, d, mask}` | evet | Zemindeki hücre izi. `w`,`d` hücre; `mask` satır-öncelikli bit dizisi (1 = dolu) | yaw = 0 için tanımlanır. `mask` boşsa tam dikdörtgen |
| `occupiesCells` | bool | evet | Hücre işgal ızgarasına yazılır mı | true ise `rotation.step = 90` zorunlu (içerik doğrulayıcı) |
| `collision` | `Box[1..4]` | evet | Katı hacim. `Box = {min:[x,y,z], max:[x,y,z]}` yerel uzay | Koordinatlar tamsayı; FREE/LIMITED sınıfında 4 U'nun katı (ölçek sonrası tamsayı kalsın) |
| `visualBounds` | `Box` | evet | Görsel sınır (saçak, yaprak dahil) | `collision` birleşimini kapsar; seçme, soluklaştırma ve kamera odağı bunu kullanır |
| `interactionPoints[]` | `{id, kind, pos, facing, approach[]}` | hayır | otur, kullan, giriş, ışık, ses | `approach` = karakterin durduğu hücre ofsetleri; BLOCKED denetimi bunu kullanır |
| `placementRule` | enum | evet | `ground` \| `surface` \| `wall` \| `water` \| `ceiling` \| `free` | §3.3 |
| `height` | int (U) | evet | Pivot düzleminden en üst noktaya | `collision` maks Y ile tutarlı |
| `layer` | 0..3 | evet | 0 zemin kaplaması, 1 halı, 2 nesne, 3 asılı | OCCUPIED yalnızca aynı katmanda denetlenir |
| `rotation` | `{step, axes}` | evet | `step` = 90 \| 45 \| 15 \| 1; `axes` = `yaw` \| `yaw+tilt` | §3.11 |
| `scaleClass` | enum | evet | `FREE` \| `LIMITED` \| `FIXED` | §3.12 |
| `sockets[]` | `Socket[0..32]` | hayır | Bağlantı noktaları | §3.7 |
| `surfaces[]` | `{box, normal}` | hayır | Üstüne nesne konabilen yüzeyler (masa üstü, raf, çatı düzlüğü) | `surface` kuralı bunlara oturur |
| `selfSupported` | bool | evet | Balon, bulut, mıknatıs taşı gibi bilinçli uçanlar | true ise destek kökü sayılır (§3.8) |
| `overlapClass` | enum | evet | Ada sınıfları docs/16 §3.3 (`building`, `solid`, `linear`, `deco`, `small`, `plant`, `flat`, `hanging`, `fx`) + editör sınıfları `structure`, `ghost`; enum docs/47'de tek yerde tanımlıdır | §3.6 (özet); tam ada matrisi docs/16 §3.3; matris dosyası `overlap-matrix.json` |
| `pivot` | sabit | - | Her zaman taban-merkez | Değiştirilemez; içerik hattı zorlar |
| `paramSpace` | bool | hayır | Şekil tutamacı olan parça mı | true ise `space` bloğu `(shape, scale)` için reçeteden yeniden türetilir ve önbelleğe alınır |

**Pivot ve parite kuralı:** pivot taban-merkezdedir. Ayak izi tek sayıda hücre olan eksen için pivot hücre ortasına (koordinat mod 16 = 8), çift sayıda hücre için hücre sınırına (mod 16 = 0) oturur. Izgara snap'i bu pariteyi kendisi uygular.

**Türetilmiş önbellek:** `(assetId, assetVer, shape[], scale[], rot)` anahtarıyla dünya uzayındaki kutular, hücre listesi ve soket konumları önbelleğe alınır (LRU, 512 giriş). Doğrulayıcı sürükleme boyunca bu önbellekten okur.

### 3.2 Tamsayı koordinat sistemi (K8)

#### 3.2.1 Birimler

| Büyüklük | Temsil | Aralık | Not |
|---|---|---|---|
| Uzunluk | birim (U), int | 1 hücre = 16 U = 1 m; 1 U = 6.25 cm | En ince konum çözünürlüğü = 1/16 hücre |
| Ada konumu x, z | int | 1.0: -384..383 (hücre -24..23); 2.0: -768..767 | Kökeni alan merkezi (docs/08 §3.1) |
| Yükseklik y | int | -64 .. 1023 | 0 = arazi seviye 0. Arazi seviye yüksekliği docs/17 (`terrain.levelHeightU`) |
| Editör konumu | int | x, z: 0..127; y: 0..191 | Boyut kutusu 8x8x12 hücre |
| Yaw | int derece | 0 .. 359 | Y ekseni çevresinde, yukarıdan bakışta saat yönü pozitif |
| Tilt | enum 0..5 | §3.11 | Hangi yerel eksenin dünya yukarısına baktığı |
| Ölçek | çeyrek adım, int | q = 1..12 -> gerçek = q / 4 (0.25..3.0) | 0, negatif ve kesir şemada yok |
| Şekil parametresi | uint8 | parça başına en çok 6 | Anlamları docs/14 §3.6 |
| Renk | palet indeksi uint8 | docs/35 | RGB saklanmaz |

Eksenler: +X doğu, +Y yukarı, +Z kuzey (yaw 0 = +Z; docs/08 §3.1).

#### 3.2.2 Neden tamsayı

- Kayıt -> yükle -> kayıt bayt-eşit olur (özellik testi değişmezi).
- Eşitlik karşılaştırması güvenlidir; "neredeyse değiyor" durumu yoktur.
- Komut günlüğü iki cihazda aynı sonucu üretir (1.5 senkron ön koşulu).
- Şema, NaN / sonsuz / negatif ölçek / dev ölçeği **ifade edemez** (Zod: `int().min().max()` + enum).

#### 3.2.3 Sabit noktalı trigonometri

Yaw 90'ın katı değilse döndürülmüş köşeler tamsayı olmaz. Kural: **saklanan** her şey tamsayıdır; **türetilen** büyüklükler Q14 sabit nokta ile hesaplanır.

```
SIN_Q14[d] = round(sin(d derece) x 16384),  d = 0..359   (derleme zamanı tablosu, 360 x int16)
COS_Q14[d] = SIN_Q14[(d + 90) mod 360]

rotY(x, z, d):
  x' = (x x COS_Q14[d] + z x SIN_Q14[d] + 8192) >> 14
  z' = (z x COS_Q14[d] - x x SIN_Q14[d] + 8192) >> 14
```

- d, 90'ın katıysa tablo değerleri tam -16384 / 0 / 16384'tür; sonuç **kesin**dir (yuvarlama yok).
- Çarpım üst sınırı: |koordinat| < 2^12, Q14 çarpanı 2^14, iki çarpımın çarpımı (SAT kesitinde) < 2^52. JavaScript `Number` 2^53'e kadar tam tamsayı tuttuğu için taşma yoktur. `Math.sin` çekirdekte **yasak**tır (lint kuralı); yalnızca render katmanı kayan nokta kullanır.
- Yarım birimli merkezler (tek uzunluklu kutular) için doğrulayıcı içte **çift çözünürlüklü (D2) uzay** kullanır: tüm koordinatlar 2 ile çarpılır, sonuç karşılaştırmaları D2'de yapılır, dışarıya U cinsinden döner.

#### 3.2.4 Dönüşüm bileşimi

Bir parçanın dünya dönüşümü sırasıyla: `ölçek (q/4) -> tilt (eksen permütasyonu, tam) -> yaw (Q14) -> öteleme (tam)`.

İç içe modüllerde (docs/14 §3.10) alt parça dönüşümü **saklanmaz**; yalnızca modül örneğinin dönüşümü saklanır. Dünya dönüşümü `modül.dönüşüm o altParça.dönüşüm` ile Q14'te türetilir. Modül örnekleri 1.0'da FIXED ölçeklidir ve tilt = 0'dır; böylece bileşim yalnızca iki yaw + iki öteleme olur (yaw toplamı mod 360 tamsayıdır, kayma birikmez).

### 3.3 Yerleştirme kuralları (`placementRule`)

| Kural | İstenen temas | Y nasıl belirlenir | Örnek |
|---|---|---|---|
| `ground` | Taban, araziyle tam temas; ayak izi altındaki tüm hücreler aynı yükseklik seviyesinde ve su değil | arazi yüksekliği | bina, bank, ağaç |
| `surface` | Taban, bir `surfaces[]` yüzeyi veya arazi ile temas | yüzeyin Y'si | vazo, kitap, saksı |
| `wall` | Arka yüz, dikey bir `flat` soket veya duvar yüzeyi ile temas | oyuncu seçer (yükseklik tutamacı) | tablo, aplik, pencere kutusu |
| `water` | Ayak izi hücrelerinin tamamı su (seviye -1) | su yüzeyi | nilüfer, sandal, iskele ayağı |
| `ceiling` | Üst yüz, üstteki bir yüzeyin altı ile temas veya `hang` soketi | üstteki yüzey | avize, asılı fener |
| `free` | Temas şartı yok; destek kuralı (§3.8) geçerli | oyuncu seçer | yapı parçaları (editör), sihirli parçalar |

Birden çok kural `placementRule: ["ground", "surface"]` olarak dizilenebilir; ilk sağlanan geçerlidir. G0'da kapatıldı: `placementRule` değerleri İngilizce'dir (`ground|surface|wall|water|ceiling|free`); içerik dosyalarında Türkçe değer (`zemin`, `yüzey`, `duvar`, `su`, `asılı`, `serbest`) kullanılmaz; tek yazım docs/47'dedir. docs/16'nın çizgi-sürükle kuralları için kullandığı `edge` ve `bridge` değerleri bu altı değerin dışındadır.

### 3.4 Yerleştirme doğrulayıcı

#### 3.4.1 İmza

```
validate(state, candidate, ctx) -> { status, reasons[], fixes[] }

candidate = { assetId | creationId, pos:[x,y,z], rot:{yaw,tilt}, scale:[qx,qy,qz], shape:[..],
              movingUids:[..] }          // taşınan mevcut nesneler; kendileriyle çakışma sayılmaz
ctx       = { scope: "island" | "creation", tier, budgets }
reasons[] = [{ code, status, otherUid?, cells?, volume? }]   // tümü raporlanır
fixes[]   = [{ kind, transform, previewAnim }]               // en çok 3, öncelik sırasıyla
```

`status`, `reasons[]` içindeki **en ağır** durumdur. Ağırlık sırası (ağırdan hafife):

`OUTSIDE_ISLAND > RESERVED > OCCUPIED > INTERSECTING > BLOCKED > FLOATING > UNSUPPORTED > OVERLAPPING > WARNING > VALID`

UI yalnızca en ağır durumun piktogramını oynatır; diğer nedenler ikincil olarak vurgulanır (taralı hücre, yanıp sönen nesne).

#### 3.4.2 Adım sırası (kısa devre yok; her adım nedenini ekler)

| # | Adım | Ne yapar | Üretebileceği durum | Karmaşıklık |
|---|---|---|---|---|
| 0 | Sayısal denetim | Tamsayı mı, aralıkta mı, `rotation.step` katı mı, `scaleClass` izinli mi, şekil parametreleri tanımlı adımda mı | reddet (`INVALID_INPUT`; durum değildir, UI'dan gelemez, içe aktarmada karantina nedeni) | O(1) |
| 1 | Türet | Önbellekten dünya kutuları, hücre listesi, soketler | - | O(1) amortize; ilk kez O(b + s) |
| 2 | Sınır | Ayak izi hücreleri açık parsellerde mi; editörde boyut kutusu içinde mi | OUTSIDE_ISLAND | O(c) |
| 3 | Ayrılmış alan | Hücreler `reservedMask` ile kesişiyor mu | RESERVED | O(c) |
| 4 | Yüzey uygunluğu | `placementRule` sağlanıyor mu | FLOATING (`WRONG_SURFACE`, `GROUND_UNEVEN`, `NO_CONTACT`) | O(c) |
| 5 | Hücre işgali | `occupiesCells` ise aynı katmanda dolu hücre var mı | OCCUPIED | O(c) |
| 6 | Hacim çakışması | Geniş faz: mekânsal hash; dar faz: yaw-OBB SAT; sonuç çakışma matrisinden | INTERSECTING, OVERLAPPING | O(k x b^2) |
| 7 | Erişim | Aday, bir etkileşim/giriş noktasının `approach` hücresini kapatıyor mu; kapatmıyorsa sınırlı taşma (flood) ile erişim kopuyor mu | BLOCKED, WARNING (`PATH_NARROW`) | O(p) + O(F), F <= 256 hücre |
| 8 | Destek | §3.8; `selfSupported` ise atlanır | FLOATING, UNSUPPORTED | O(k) temas sorgusu + O(bileşen) |
| 9 | Uyarılar | Bütçe >= %90, ışık bütçesi, aynı yerde birebir kopya | WARNING | O(1) |
| 10 | Düzeltme üretimi | Durum VALID/WARNING/OVERLAPPING değilse §3.5 | - | sınırlı (<= 120 aday değerlendirme) |

Semboller: c = ayak izi hücre sayısı (<= 64), b = kutu sayısı (<= 4), k = geniş fazdan dönen komşu sayısı (tipik <= 12), p = yakındaki etkileşim noktası sayısı, s = soket sayısı (<= 32).

Toplam: **O(c + k x b^2 + F)**; nesne sayısından bağımsızdır. Hedef süre §6.

#### 3.4.3 Çağrı sıklığı

- Sürükleme boyunca doğrulayıcı yalnızca adayın **nicemlenmiş dönüşümü değiştiğinde** çağrılır (parmak her karede oynasa bile 1 U'dan küçük hareket çağrı üretmez).
- Adım 7'nin taşma kısmı ve adım 10 sürükleme sırasında **atlanır**; parmak 80 ms durunca veya bırakılınca çalışır.
- Onay anında (bırak / onay düğmesi) doğrulayıcı tam çalışır; yalnızca bu sonuç komutu kabul/ret eder.

#### 3.4.4 Geniş faz

- Ada: hücre ızgarası hash'i (anahtar = hücre x, z). Her nesne, `collision` AABB'sinin örttüğü hücrelere kayıtlıdır. Sorgu = adayın AABB'sinin örttüğü hücrelerin birleşimi.
- Editör: 16 U'luk tekdüze 3B ızgara (8 x 8 x 12 = 768 hücre), `Int16Array` bağlı listeler.
- Chunk (parsel) sınırı özel durum değildir; hash ada genelinde tektir.

#### 3.4.5 Dar faz: yaw-OBB SAT

Tilt yalnızca eksen permütasyonu olduğundan her çarpışma kutusu, dünya uzayında **dikey ekseni Y ile hizalı, yalnızca yaw ile dönmüş** bir kutudur. Bu yüzden:

1. Y aralıkları kesişmiyor -> ayrık.
2. XZ düzleminde 2B SAT, 4 eksen (iki dikdörtgenin ikişer kenar normali). Tüm izdüşümler Q14 tamsayı.
3. Kesişiyorsa: kesişim çokgeni (Sutherland-Hodgman, en çok 8 köşe) alanı x Y örtüşmesi = `V_kesişim`.
4. Oran `r = V_kesişim / min(V_a, V_b)`; çakışma matrisi bu orana bakar.

Temas toleransı: iki kutunun yaw farkı 90'ın katıysa 0 U (kesin); değilse 1 U (yuvarlama payı).

### 3.5 Tek dokunuş düzeltmeler (`fixes[]`)

| `kind` | Ne yapar | Hangi durumda önerilir | Arama sınırı |
|---|---|---|---|
| `nudgeToValid` | En yakın geçerli konuma kaydırır | INTERSECTING, OCCUPIED, RESERVED, BLOCKED, OUTSIDE_ISLAND | Spiral, yarım hücre adım, yarıçap <= 3 hücre, <= 120 aday |
| `dropToGround` | Dikey olarak altındaki ilk yüzeye/araziye indirir | FLOATING, UNSUPPORTED | Tek dikey tarama |
| `raiseToSurface` | Gömülü nesneyi üstündeki yüzeye çıkarır | INTERSECTING (araziye veya alttaki nesneye gömülme) | Tek dikey tarama |
| `addSupport` | Alt yüzeyden zemine/alttaki yüzeye `part.post.round_01` ekler (H parametresi boşluk kadar; boşluk > 96 U ise üst üste birden çok) | UNSUPPORTED, FLOATING (yalnızca `scope: creation`) | Dikey sütun boşsa |
| `rotate90` | Diğer 3 yönü dener, ilk geçerliyi önerir | OCCUPIED, BLOCKED, INTERSECTING | 3 aday |
| `flatten` | Ayak izi altını düzler (docs/17 komutu; arazi düzenleme açıksa) | FLOATING + `GROUND_UNEVEN` | docs/17 |
| `undo` | Son komutu geri alır | Silme sonrası oluşan UNSUPPORTED | - |

Kurallar:
- Her düzeltme **kendi doğrulamasından geçmiş** bir dönüşümdür; geçersiz düzeltme listeye girmez.
- Düzeltme düğmesi ne yapacağını canlandırır (aşağı süzülen blok, yana kayan blok). Dokununca tek bileşik komut yazılır (geri alınabilir).
- Hiçbir düzeltme bulunamazsa liste boş döner; UI yalnızca "iptal" sunar.
- Kolay Yapı'da `dropToGround` bırakma anında **otomatik** uygulanır (FLOATING görünmez); bu, oyuncunun bırakma jestinin parçası sayılır, ilke 5'i çiğnemez.

### 3.6 On durumun kesin tanımı

Aşağıda `A` = aday, `B` = mevcut başka bir nesne.

| Durum | Kesin koşul | Onay | `reasons.code` örnekleri |
|---|---|---|---|
| VALID | Hiçbir neden üretilmedi | evet | - |
| WARNING | Yalnızca bilgi nedenleri var: bütçe >= %90 (parça veya Detay Puanı), NPC yolu genişliği 1 hücreye düştü, ışık bütçesi doldu (ışık sönük yerleşir), birebir aynı dönüşümde kopya | evet | `BUDGET_90`, `PATH_NARROW`, `LIGHT_BUDGET`, `DUPLICATE_IN_PLACE` |
| OVERLAPPING | Çakışma matrisinde `LIMIT(p)` olan bir çiftle 0 < r <= p, **veya** matriste `FREE` olan bir çiftle r > 0. Editörde: iki parçanın kesişim oranı r >= 0.5 (yalnızca bilgi) | evet | `SOFT_OVERLAP` |
| INTERSECTING | Matriste `DENY` olan çiftle kesişim derinliği > 1 U, **veya** `LIMIT(p)` çiftinde r > p, **veya** A araziye > 1 U gömülü | hayır | `HARD_OVERLAP`, `OVER_LIMIT`, `IN_TERRAIN` |
| OCCUPIED | A `occupiesCells` ve A'nın bir hücresi aynı `layer`da başka bir `occupiesCells` nesnesinin hücresiyle aynı | hayır | `CELL_TAKEN` |
| RESERVED | A'nın bir hücresi `reservedMask` içinde: kilometre taşı proje alanı, NPC varış noktası (Varış Noktası: kıyıdaki iniş taşı; Liman 1.1'de oraya taşınır), keşif işareti (açılmamış), kıyı geçiş şeridi, öğretici tarafından geçici ayrılan hücre | hayır | `MILESTONE_AREA`, `NPC_ENTRY`, `DISCOVERY_MARK`, `SHORE` |
| BLOCKED | A, bir binanın `entry` veya bir nesnenin `interactionPoints[].approach` hücrelerinin **tamamını** kapatıyor; **veya** sınırlı taşma, o noktanın ana yürünebilir bileşenden koptuğunu gösteriyor | hayır | `ENTRY_COVERED`, `POINT_COVERED`, `REGION_SEALED` |
| OUTSIDE_ISLAND | A'nın ayak izi hücrelerinden en az biri açık parsel dışında; editörde `collision` kutularından biri boyut kutusunun dışında | hayır | `OUT_OF_PARCEL`, `OUT_OF_BOX` |
| FLOATING | A `selfSupported` değil ve **hiçbir** temas yok: ne arazi, ne yüzey, ne soket, ne başka nesne. Ayrıca `placementRule`un istediği yüzey türü yok (yanlış yüzey, engebeli zemin) | hayır | `NO_CONTACT`, `WRONG_SURFACE`, `GROUND_UNEVEN` |
| UNSUPPORTED | A en az bir nesneye değiyor ama bağlantı grafında zemin köküne (veya `selfSupported` köke) giden yol yok | hayır | `NO_PATH_TO_GROUND` |

Ayrım notları:
- **FLOATING ile UNSUPPORTED:** derece 0 (hiç komşu yok) = FLOATING; derece >= 1 ama köke yol yok = UNSUPPORTED. Düzeltmeleri farklıdır (FLOATING'de yalnızca "yere indir", UNSUPPORTED'da ayrıca "destek ekle").
- **OCCUPIED ile INTERSECTING:** OCCUPIED hücre tabanlıdır (ızgaraya oturan nesneler: bina, zemin kaplaması, halı, yol). INTERSECTING hacim tabanlıdır (serbest konumlu nesneler). Bir aday ikisini birden alabilir; ağırlık sırası OCCUPIED'ı öne koyar çünkü görseli (taralı hücre) daha okunaklıdır.
- **BLOCKED ile WARNING(PATH_NARROW):** erişim tamamen kopuyorsa BLOCKED; yalnızca daralıyorsa WARNING.
- Editör kapsamında (`scope: creation`) OCCUPIED, RESERVED, BLOCKED üretilmez; INTERSECTING yalnızca zemin düzleminin altına inme (`IN_TERRAIN`) için üretilir.

**Çakışma matrisi** (`content/rules/overlap-matrix.json`, simetrik; değerler: `FREE`, `LIMIT(p)`, `DENY`; aşağıdaki tablo özettir, adadaki 9 sınıfın tam matrisi docs/16 §3.3'tedir; `structure` ve `ghost` yalnızca editörde kullanılır; `overlapClass` enum'u docs/47'de tek yerde tanımlıdır):

| | solid | deco | plant | flat | structure | ghost |
|---|---|---|---|---|---|---|
| **solid** | DENY | DENY | DENY | FREE | DENY | FREE |
| **deco** | DENY | LIMIT(0.40) | LIMIT(0.40) | FREE | LIMIT(0.40) | FREE |
| **plant** | DENY | LIMIT(0.40) | FREE | FREE | LIMIT(0.40) | FREE |
| **flat** | FREE | FREE | FREE | (hücre kuralı) | FREE | FREE |
| **structure** | DENY | LIMIT(0.40) | LIMIT(0.40) | FREE | FREE (editörde) / DENY (adada, iki ayrı yaratım arası) | FREE |
| **ghost** | FREE | FREE | FREE | FREE | FREE | FREE |

- `DENY` çiftlerinde 1 U'ya kadar dokunma payı vardır (yan yana dayalı iki bina INTERSECTING olmaz).
- Pişmiş bir yaratım adada tek nesnedir; `overlapClass`ı `deco` (etkileşim noktası yoksa) veya `solid` (ayak izi >= 2x2 hücre veya oturma noktası varsa) olarak pişirmede belirlenir.
- Karakter, NPC ve hayvanlar matrise girmez; yol bulma onları nesnelerin çevresinden dolaştırır (docs/20).

### 3.7 Soketler

#### 3.7.1 Soket alanları

| Alan | Tip | Anlam |
|---|---|---|
| `id` | kısa dize | Parça içinde benzersiz (`top`, `e0`, `peg_a`) |
| `type` | enum | Aşağıdaki tablo |
| `pos` | [x, y, z] int | Yerel uzay, U |
| `normal` | enum | `+x, -x, +y, -y, +z, -z` (yerel). Eğik normal yok |
| `up` | enum | Normal çevresindeki dönüş referansı (roll sıfırı) |
| `size` | `S` \| `M` \| `L` \| `any` | Uyum için eşit olmalı veya biri `any` |
| `rollStep` | 90 \| 45 \| 15 \| 0 | Birleşince normal çevresinde izinli dönüş adımı; 0 = sabit |
| `capacity` | 1 \| n | Aynı sokete kaç parça bağlanabilir (`flat` için n, `peg` için 1) |
| `exported` | bool | Modül dışına açılan soket mi (docs/14 §3.10) |

Parametrik parçalarda soketler reçeteden üretilir: düz yüzlerde her yüz merkezine ve 1 hücre aralıklı ızgara noktalarına `flat`; her kenarın ortasına `edge`. Parça başına üst sınır 32; aşılırsa ızgara seyreltilir (2 hücre aralık). Soketin olmadığı yerde yüzey snap'i (§3.10) devreye girer.

#### 3.7.2 Soket tipleri

| Tip | Ne | Tipik parçalar |
|---|---|---|
| `flat` | Düz yüz | blok, panel, platform, duvar yüzü |
| `edge` | Kenar ortası | panel, duvar, çatı kenarı |
| `peg` | Pim / direk ucu | direk, kolon, çit direği |
| `hole` | Delik / yuva | kaide, platform köşesi, tekerlek göbeği yuvası |
| `rail` | Yan uç birleşimi | duvar ucu, çit parçası, korkuluk |
| `frame` | Açıklık kasası | pencereli/kapılı duvarın boşluğu |
| `insert` | Kasaya oturan | kapı, pencere, kepenk |
| `ridge` | Duvar üstü / çatı oturma hattı | duvar üst kenarı, kiriş |
| `eave` | Çatının oturan alt kenarı | çatı parçaları |
| `hang` | Askı noktası (aşağı bakar) | kiriş altı, kemer altı, bulut altı |
| `hook` | Asılan uç (yukarı bakar) | ip, fener başlığı, bayrak |
| `axle` | Dingil ucu | direk ucu, kiriş ucu |
| `hub` | Göbek | tekerlek, pervane, atlıkarınca tablası |
| `magic` | Evrensel | mıknatıs taşı |

#### 3.7.3 Uyum tablosu (`content/rules/socket-compat.json`; X = uyumlu)

| | flat | edge | peg | hole | rail | frame | insert | ridge | eave | hang | hook | axle | hub | magic |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| flat | X | X | X | | | | | X | | | | | | X |
| edge | X | X | | | X | | | X | X | | | | | X |
| peg | X | | | X | | | | | | | | | | X |
| hole | | | X | | | | | | | | | X | | X |
| rail | | X | | | X | | | | | | | | | X |
| frame | | | | | | | X | | | | | | | X |
| insert | | | | | | X | | | | | | | | X |
| ridge | X | X | | | | | | | X | | | | | X |
| eave | | X | | | | | | X | | | | | | X |
| hang | | | | | | | | | | | X | | | X |
| hook | | | | | | | | | | X | | | | X |
| axle | | | | X | | | | | | | | | X | X |
| hub | | | | | | | | | | | | X | | X |
| magic | X | X | X | X | X | X | X | X | X | X | X | X | X | X |

Ek uyum şartları (hepsi sağlanmalı):
1. Tip çifti tabloda X.
2. `size` eşit veya biri `any`.
3. Birleşme sonrası normaller karşılıklı (A.normal = -B.normal, dünya uzayında).
4. Hedef soketin `capacity`si dolmamış.
5. Birleşme sonrası adayın yönelimi `{yaw, tilt}` ile ifade edilebilir (§3.11). Edilemiyorsa soket adayı elenir.

`axle`-`hub` birleşimi, Canlandır "dön" davranışının varsayılan pivotunu ve eksenini verir (docs/14 §3.9).

### 3.8 Bağlantı grafı ve destek

#### 3.8.1 Yapı

```
Düğüm  : parça veya modül örneği (grup düğüm değildir; grup yalnızca seçim kavramıdır)
G      : zemin sözde düğümü (indeks 0)
Kenar  : { a, b, kind: "socket" | "contact", sa?, sb? }
```

- **Soket kenarı** oyuncunun niyetidir; açıkça saklanır (plan biçiminde `graph`).
- **Temas kenarı** geometriden türetilir; saklanmaz, yüklemede yeniden hesaplanır.
- Bellek: komşuluk listesi `Int16Array` (parça başına en çok 16 kenar; aşan temas kenarları yok sayılır, destek sonucu değişmez çünkü bağlantı zaten vardır), `supported` bit kümesi, `componentId: Int16Array`.

#### 3.8.2 Temas kenarı tanımı

İki parça A ve B arasında temas kenarı **vardır**, aşağıdakilerden biri doğruysa:

| # | Koşul | Ayrıntı |
|---|---|---|
| T1 | Yüz teması | A'nın bir kutusu ile B'nin bir kutusu arasında bir ayırıcı eksende boşluk <= tolerans (0 veya 1 U, §3.4.5) **ve** o eksene dik düzlemdeki örtüşme alanı >= küçük yüzün alanının %10'u |
| T2 | Hacimsel kesişim | Kesişim derinliği >= 1 U (parçalar iç içe). Editörde serbesttir ve bağlantı sayılır |
| T3 | Soket eşleşmesi | Açık soket kenarı zaten varsa temas aranmaz |

Yalnızca **kenar-kenar** veya **köşe-köşe** değen (alan = 0) parçalar bağlı **değildir**. Bu, "havada köşesinden tutunan blok" görüntüsünü engeller; çözüm 1 U içeri itmek (T2) veya soket kullanmaktır.

Zemin teması (G kenarı): parçanın bir kutusunun alt yüzü y = zemin düzleminde (editörde y = 0; adada arazi veya `surfaces[]` yüzeyi) ve örtüşme alanı > 0.

#### 3.8.3 Destek kuralı

```
kökler = { G } U { p | p.selfSupported }
BFS(kökler) -> erişilen her parça supported = true
erişilemeyen: derece 0 -> FLOATING, derece >= 1 -> UNSUPPORTED
```

- Gerilme, ağırlık, moment hesabı **yok**. 10 hücrelik tek taraflı konsol geçerlidir.
- `selfSupported` parça köktür; ona bağlı her şey desteklidir (balona asılı sepet). Sınır yoktur; kötüye kullanım bir tasarım sorunu sayılmaz (yaratıcılık önce).
- Destek, Canlandır hareketinden bağımsızdır; **durağan poz** üzerinden hesaplanır.

#### 3.8.4 Silme ve taşıma sonrası

1. Komut uygulanır (silme her zaman kabul edilir; doğrulayıcı silmeyi reddetmez).
2. Etkilenen bileşen yeniden gezilir.
3. Desteksiz kalan parçalar **düşmez, kaybolmaz, taşınmaz**; mor hayalet görünümüne geçer (`state: "orphan"`).
4. Banner: desteksiz parça adedi (nokta dizisi) + üç düğme: `undo`, `dropToGround` (hepsini kendi dikeyinde indir), `addSupport` (en alttaki parçanın altına direk).
5. Yetim parça varken "Bitir" uyur (kapalı); taslak otomatik kaydı çalışmaya devam eder.
6. Adada: bir yüzeyin üstündeki nesneler (masadaki vazo) taşıma sırasında ebeveynle birlikte taşınır (taşıma zinciri, derinlik <= 4). Ebeveyn **silinirse** çocuklar yetim olur ve aynı banner çıkar; ek düzeltme: "hepsini sakla" (envantere).

### 3.9 Artımlı doğrulama

| Olay | İş | Maliyet |
|---|---|---|
| Parça eklendi | Geniş fazdan komşular -> temas kenarları -> komşulardan biri destekliyse parça destekli; yetim bileşen bu parçayla köke bağlandıysa o bileşen BFS ile işaretlenir | O(k) + O(bağlanan bileşen) |
| Parça silindi | Parçanın eski komşuları için: köke başka yol var mı? Eski bileşen içinde tek BFS | O(eski bileşen) |
| Parça taşındı / döndü / ölçeklendi / şekli değişti | sil + ekle (tek bileşik işlem; arada UI'ya sonuç yayınlanmaz) | yukarıdakilerin toplamı |
| Çoklu seçim taşındı | Seçim içi kenarlar korunur; yalnızca seçim-dış kenarlar yeniden hesaplanır | O(seçim sınırındaki k) |
| Sürükleme sırasında | Aday grafa **yazılmaz**; "aday eklenseydi" sorgusu yapılır (komşulardan biri destekli mi) | O(k) |
| Yükleme / içe aktarma | Tam yeniden kurma: tüm temaslar + tek BFS | O(n x k) |

Hedef: 150 parçada tek değişiklik < 1 ms (plan §4.4); 300 parçada < 2 ms. Tam yeniden kurma 150 parçada < 8 ms.

BFS deterministiktir: komşular düğüm indeksine göre artan sırada gezilir (aynı girdi -> aynı `componentId`).

### 3.10 Snap öncelik algoritması

Girdi: parmağın ekran konumu, sürüklenen parça, mıknatıs ayarı (`magnet: {socket, surface, guides, grid, angle}`), kademe. Çıktı: tek aday dönüşüm + hangi aşamanın yakaladığı (görsel ve titreşim için).

| Sıra | Aşama | Yakalama koşulu | Belirlediği serbestlik | Görsel |
|---|---|---|---|---|
| 1 | Soket | Uyumlu soket çifti ekran uzaklığı <= `R_socket` (12 dp; Kolay Yapı 28 dp) | 6 serbestlik (konum + yönelim) | iki soket noktası birleşir, halka parlar |
| 2 | Yüzey | Parmak ışını bir `surfaces[]` yüzeyine, `flat` yüze veya araziye çarpıyor | Y (taban yüzeye oturur); X, Z sonraki aşamalara kalır | yüzeyde taban izi |
| 3 | Hizalama kılavuzu | Adayın AABB kenarı/merkezi ile bir komşunun kenarı/merkezi arasındaki ekran uzaklığı <= 8 dp | Eksen başına X veya Z (veya editörde Y) | ince kılavuz çizgisi |
| 4 | Izgara | Mıknatıs ızgara adımı: 1 hücre (16 U), 1/2 (8 U), 1/4 (4 U) | Kalan eksenler | zemin ızgarası belirir |
| 5 | Serbest | Hiçbiri | 1 U çözünürlük | - |

Açı snap'i ayrı işler: döndürme sırasında hedef açı, mıknatıstaki açı adımına (90 -> 45 -> 15 -> 1) yuvarlanır ve parçanın `rotation.step`inden ince olamaz.

**Algoritma:**

```
1. ham = parmakIşını -> çalışma düzlemi kesişimi (parmak ofseti uygulanmış, docs/19)
2. if magnet.socket:
     adaylar = geniş fazdan, ham çevresinde 3 hücre içindeki parçaların boş soketleri
     her (sürüklenenSoket s, hedefSoket t) uyumlu çifti için:
        T = s'yi t'ye oturtan dönüşüm (normaller karşılıklı, roll en yakın izinli adıma)
        d = ekranUzaklığı(izdüşüm(t.pos), izdüşüm(s.pos @ ham))
        skor = d + 4 dp x (gerekenYawFarkı / 90) + (t, kameraya arka dönükse 1000)
     en düşük skorlu çift; skor <= R_socket ise -> T döndür (aşama = socket)
3. y = magnet.surface ? ışının çarptığı en üst yüzeyin Y'si : mevcut çalışma yüksekliği
4. (x, z) = ham.xz
   if magnet.guides: en yakın 16 komşu için kenar/merkez hizaları; eksen başına en yakını <= 8 dp ise yakala
   yakalanmayan eksenler: magnet.grid ? ızgaraya yuvarla (parite kuralıyla) : 1 U'ya yuvarla
5. döndür { pos:[x,y,z], rot: mevcut, aşama }
```

**Histerezis:** soket yakalandıktan sonra, parmak yakalama noktasından `1.5 x R_socket` uzaklaşana kadar bırakılmaz (titreme önlenir). Kılavuz için çıkış eşiği 12 dp.

**Bağlar:** iki soket çiftinin skoru eşitse düşük parça indeksli hedef, sonra düşük soket indeksi kazanır (deterministik).

**Eğik yüzey kuralı:** çatı gibi eğik yüzeyde soket normali eksenel olmadığı için soket yoktur; parça yüzey aşamasıyla **dik durarak** oturur (baca çatıda eğilmez). Parçanın tabanı yüzeye en alçak temas noktasından oturtulur; kalan boşluk hacimsel kesişimle (T2) kapatılır: parça yüzeye 2 U gömülür.

**Kolay Yapı farkları:** yalnızca aşama 1 ve 4 (1 hücre) etkindir; soket bulunamazsa parça ızgaraya oturur ve bırakınca `dropToGround` otomatik uygulanır. Katalogdan dokunarak eklenen parça, son seçili parçanın kameraya en yakın boş uyumlu soketine takılır ("dokun-ekle").

**Mıknatıs kapalı:** aşama 1-4 atlanır; serbest konum yine 1 U ızgarasındadır (K8).

### 3.11 Döndürme sınıfları

Yönelim `rot = {yaw, tilt}` olarak saklanır.

| `tilt` | Dünya yukarısına bakan yerel eksen | Anlam |
|---|---|---|
| 0 | +Y | normal duruş |
| 1 | -Y | baş aşağı |
| 2 | +X | sağ yanına yatık |
| 3 | -X | sol yanına yatık |
| 4 | +Z | sırt üstü |
| 5 | -Z | yüz üstü |

Her tilt, elemanları -1/0/1 olan sabit bir 3x3 matristir (tablo `core/space/tilt.ts`); uygulanması kesindir. Tilt'ten sonra yaw uygulanır. Böylece "bir yerel ekseni dikey olan" tüm yönelimler ifade edilir; eğik (ör. 30° yatık) yönelim **ifade edilemez** -> imkânsız yönelim sınıfı şemada yoktur.

| Sınıf (`rotation`) | Yaw adımı | Tilt | Kimler |
|---|---|---|---|
| `{step: 90, axes: "yaw"}` | 90 | yalnızca 0 | bina, `occupiesCells` olan her şey, duvara asılanlar, kapı/pencere |
| `{step: 45, axes: "yaw"}` | 45 | 0 | etkileşim noktalı mobilya |
| `{step: 15, axes: "yaw"}` | 15 | 0 | küçük dekor, fener, tabela |
| `{step: 1, axes: "yaw"}` | 1 | 0 | bitki, kaya, mimari yapı parçaları |
| `{step: 1, axes: "yaw+tilt"}` | 1 | 0..5 | ilkel parçalar (aile A) ve kavisli aile (B) |

Kurallar:
- Oyuncunun kullanabildiği en ince adım = `max(varlığın step'i, açık olan araç adımı)`. 1° ve tilt, Usta Yapı araçlarıyla açılır (docs/14 §3.4); açılmamışken varlık 1° destekliyor olsa da UI 15° sunar.
- Ayak izi maskesi yalnızca 90'ın katlarında döndürülür. `occupiesCells` olmayan serbest yaw'lı nesnede hücre kapsaması (OUTSIDE_ISLAND, RESERVED denetimi için) döndürülmüş dikdörtgenin **tutucu rasterizasyonudur**: dikdörtgenle alanı kesişen her hücre dahil.
- Tilt değişince `footprint`, `height`, `surfaces[]` ve soket normalleri permütasyon matrisiyle yeniden türetilir.

### 3.12 Ölçek sınıfları

| Sınıf | Aralık | Temsil | Kimler | Şekil tutamacı |
|---|---|---|---|---|
| FREE | 0.25..3.0, eksen bazlı, 0.25 adım | `scale: [qx, qy, qz]`, q = 1..12 | ilkel parçalar (blok, panel, silindir, küre, kama ...) | var (yuvarlaklık, daralma, kesit ...) |
| LIMITED | 0.75..1.5, tekdüze | `scale: [q, q, q]`, q = 3..6 | bitki, kaya, küçük dekor | yok |
| FIXED | 1.0 | `scale: [4, 4, 4]` | bina, etkileşim noktalı mobilya, karakter, hayvan, kapı/pencere, mimari yapı parçaları, modül örnekleri | mimari parçalarda var: boyut **parametreyle** değişir, ölçekle değil |

Kurallar:
- Ölçek sonrası çarpışma kutusu = yerel kutu x q / 4. FREE/LIMITED varlıklarda yerel kutu koordinatları 4 U'nun katı olmak zorundadır (içerik doğrulayıcı) -> sonuç tamsayı.
- Ayak izi ölçekle yeniden hesaplanır ve **yukarı** yuvarlanır (hücre).
- Soket konumları ölçeklenir; soket `size`ı ölçekten etkilenmez (S/M/L, parçanın taban boyutuna aittir). FREE parçada herhangi bir eksende q != 4 ise o eksene dik yüzlerdeki `peg`/`hole` soketleri devre dışı kalır, `flat`/`edge` kalır.
- LIMITED'ın amacı çeşitliliktir; doku yoğunluğu (palet atlasında doku yok) sorun değildir ama silüet kimliği için aralık dardır.
- Pah yarıçapı ölçeklenmez: geometri kiti ölçeklenmiş boyutla reçeteyi **yeniden üretir** (gerilmiş pah yok). Bu yüzden ölçek bir mesh dönüşümü değil reçete parametresidir.

### 3.13 Kenar durumları

| # | Durum | Davranış |
|---|---|---|
| 1 | Parsel sınırını aşan çok hücreli nesne | OUTSIDE_ISLAND; `nudgeToValid` içeri iter |
| 2 | İki parselin ortak kenarına oturan nesne | Geçerli; nesne pivotunun bulunduğu chunk'a kayıtlıdır, hash her iki parseli kapsar |
| 3 | Nesnenin altındaki arazi yükseltildi/alçaltıldı | docs/17 komutu önce bu dokümanın doğrulayıcısını etkilenen nesneler için çalıştırır; geçersiz kalacak nesne varsa arazi komutu önizlemede bunları listeler (taşı/sakla), onaysız uygulanmaz |
| 4 | Düzenlenen yaratımın adada kopyaları var ve yeni ayak izi sığmıyor | docs/14 §3.17: çakışan kopyalar eski sürümde kalır veya saklanır; sessiz taşma yok |
| 5 | Aynı dönüşümde birebir kopya (çoğalt sonrası oynatılmadı) | WARNING `DUPLICATE_IN_PLACE`; Yaratım Sağlığı "aynı yerde iki parça" önerir |
| 6 | Yaw 1° farkla neredeyse paralel iki yüz | T1 sağlanmaz (tolerans 1 U içinde alan örtüşmesi hesaplanır; genelde sağlanır). Sağlanmıyorsa UNSUPPORTED + "hizala" düzeltmesi (yaw'ı komşuya eşitle) |
| 7 | Soket yakalandı ama sonuç boyut kutusu dışında | Soket adayı elenir (adım 2'de T sonrası sınır ön denetimi) |
| 8 | Hedef soketin kapasitesi sürükleme sırasında doldu (imkânsız, tek oyuncu) | Savunma amaçlı: onay anında yeniden denetlenir |
| 9 | Döngüsel destek (A, B'ye; B, A'ya tutunuyor; ikisi de yere değmiyor) | BFS köke ulaşamaz -> ikisi de UNSUPPORTED |
| 10 | `selfSupported` parça silindi, ona asılı 12 parça var | §3.8.4: 12 yetim, banner |
| 11 | Çoklu seçimin yalnızca bir kısmı geçersiz | Seçim tek aday sayılır; durum en ağır üyeninkidir; geçersiz üyeler ayrı vurgulanır |
| 12 | Ölçek büyütülünce komşuya gömülme | Editörde serbest (T2, bağlantı sayılır); adada çakışma matrisi uygular |
| 13 | Şekil tutamacı soket sayısını azalttı, bağlı parça soketini yitirdi | Soket kenarı düşer; temas kenarı aranır; yoksa parça yetim olur (banner). Tutamaç sürüklenirken yetim olacaklar mor ön izlenir |
| 14 | Su hücresi üstüne `ground` nesnesi | FLOATING `WRONG_SURFACE`; düzeltme en yakın kara |
| 15 | Çok büyük ayak izi (bina 6x6) ile taşma araması | Taşma üst sınırı 256 hücre; sınır aşılırsa "erişilebilir" kabul edilir (yanlış BLOCKED üretmez) |
| 16 | İçe aktarılan planda sınır dışı / tamsayı olmayan değer | Adım 0 reddeder; plan karantinaya alınır, kısmi yükleme yapılmaz (docs/14 §3.18) |
| 17 | Eski kayıtta artık var olmayan soket kimliği | Soket kenarı düşürülür, temas kenarı yeniden hesaplanır; parça yetim kalırsa yaratım "taslak" durumuna döner, adadaki pişmiş kopyası dokunulmadan kalır |
| 18 | Katman 3 (asılı) nesnenin altına katman 2 nesne | Farklı katman -> OCCUPIED yok; hacim çakışması yine matrise göre |
| 19 | Yerleştirme sırasında cihaz döndü (tablet) | Hayalet dönüşümü dünya uzayında korunur; jest iptal edilir (docs/19) |
| 20 | 1 milyon nesneli bozuk kayıt | Yükleyici nesne sayısı tavanında reddeder (docs/39); doğrulayıcı hiç çağrılmaz |

---

## 4. Veri

Tam Zod şemaları docs/47. Buradaki örnekler biçimi sabitler.

**Varlık uzay tanımı (içerik):**
```json
{
  "id": "part.wall.window_01",
  "ver": 1,
  "space": {
    "footprint": { "w": 2, "d": 1, "mask": "" },
    "occupiesCells": false,
    "collision": [
      { "min": [-16, 0, -2], "max": [16, 12, 2] },
      { "min": [-16, 12, -2], "max": [-6, 28, 2] },
      { "min": [6, 12, -2], "max": [16, 28, 2] },
      { "min": [-16, 28, -2], "max": [16, 32, 2] }
    ],
    "visualBounds": { "min": [-16, 0, -3], "max": [16, 32, 3] },
    "interactionPoints": [],
    "placementRule": ["free"],
    "height": 32,
    "layer": 2,
    "rotation": { "step": 1, "axes": "yaw" },
    "scaleClass": "FIXED",
    "sockets": [
      { "id": "base", "type": "flat", "pos": [0, 0, 0], "normal": "-y", "up": "+z", "size": "M", "rollStep": 90, "capacity": 1 },
      { "id": "top", "type": "ridge", "pos": [0, 32, 0], "normal": "+y", "up": "+z", "size": "M", "rollStep": 90, "capacity": 4 },
      { "id": "e0", "type": "rail", "pos": [-16, 16, 0], "normal": "-x", "up": "+y", "size": "M", "rollStep": 0, "capacity": 1 },
      { "id": "e1", "type": "rail", "pos": [16, 16, 0], "normal": "+x", "up": "+y", "size": "M", "rollStep": 0, "capacity": 1 },
      { "id": "win", "type": "frame", "pos": [0, 20, 0], "normal": "+z", "up": "+y", "size": "M", "rollStep": 0, "capacity": 1 }
    ],
    "surfaces": [],
    "selfSupported": false,
    "overlapClass": "structure",
    "paramSpace": true
  }
}
```

**Yerleşik nesne (oyuncu durumu):**
```json
{ "uid": 1042, "assetId": "deco.garden.bench_01", "pos": [200, 0, 136],
  "rot": { "yaw": 90, "tilt": 0 }, "scale": [4, 4, 4], "colors": [17],
  "supportUid": 0, "state": "placed" }
```
`state`: `placed` | `orphan` (desteksiz hayalet) | `quarantined` (yüklemede geçersiz bulundu; docs/39).

**Doğrulayıcı çıktısı:**
```json
{
  "status": "UNSUPPORTED",
  "reasons": [
    { "code": "NO_PATH_TO_GROUND", "status": "UNSUPPORTED", "otherUid": 17 },
    { "code": "BUDGET_90", "status": "WARNING" }
  ],
  "fixes": [
    { "kind": "addSupport", "transform": { "pos": [48, 0, 64] }, "previewAnim": "fix.add_post" },
    { "kind": "dropToGround", "transform": { "pos": [48, 0, 64] }, "previewAnim": "fix.drop" }
  ]
}
```

**Bağlantı grafı (yalnızca soket kenarları saklanır):**
```json
{ "edges": [ [0, "top", 1, "base"], [1, "e1", 2, "e0"] ] }
```
Her kenar `[parçaİndeksi, soketId, parçaİndeksi, soketId]`. Temas kenarları saklanmaz.

**Kural dosyaları:** `content/rules/overlap-matrix.json`, `content/rules/socket-compat.json`, `content/rules/reason-codes.json` (her neden kodu -> durum, piktogram kimliği, ses, titreşim deseni).

---

## 5. Hata durumları

| Hata | Neden | Önleme | Tespit | Kurtarma |
|---|---|---|---|---|
| NaN / kesirli koordinat | Kayan nokta çekirdeğe sızdı | Çekirdekte `Math.sin/cos/sqrt` lint yasağı; şema `int()` | Özellik testi değişmezi; yüklemede adım 0 | Nesne karantinaya; ada yüklenir |
| Negatif / sıfır / dev ölçek | Bozuk kayıt, el ile düzenleme | Enum q = 1..12 | Şema | Karantina; görünüm q = 4 ile yer tutucu |
| İmkânsız yönelim | Eski sürüm farklı temsil | `{yaw, tilt}` dışı temsil yok; migration | Şema | Migration en yakın tilt'e eşler, rapor yazar |
| z-fight (eş düzlemli yüzler) | Aynı düzlemde iki yüz | Snap varsayılan açık; Yaratım Sağlığı uyarısı; pişirmede deterministik katman kaydırma (docs/14) | Sağlık taraması | 1 U öteleme önerisi |
| Havada duran nesne kayda girdi | Doğrulayıcı atlandı | Tek yazma yolu komuttur; komut uygulamadan önce doğrular | Yüklemede tam doğrulama | `state: orphan`, banner |
| Snap titremesi | İki aday arasında gidip gelme | Histerezis (1.5x), deterministik bağ kuralı | Jest test listesi | - |
| Yanlış BLOCKED | Taşma sınırı, eksik `approach` | Sınır aşımında "erişilebilir" say; içerik doğrulayıcı `approach` boş olamaz der | QA botu: her binayı boş adada yerleştir | - |
| Doğrulayıcı kare bütçesini aşıyor | Çok kutulu dev nesne, yoğun bölge | Kutu <= 4, komşu sınırı, çağrı yalnızca nicem değişince | Performans testi, kare süresi sayacı | Sürüklemede adım 7-10 ertelenir |
| Graf ile geometri ayrıştı | Artımlı güncelleme hatası | Geliştirici derlemesinde her N komutta tam yeniden kurma ile karşılaştırma | Fark varsa tanılama günlüğü + hata | Tam yeniden kurma sonucu esas alınır |
| Soket tanımı tutarsız (tek yönlü uyum) | İçerik hatası | İçerik doğrulayıcı: uyum tablosu simetrik; her `peg` boyutunun en az bir `hole` eşi var | `pnpm content:build` | Derleme kırılır |
| Önbellek eskidi (varlık sürümü değişti) | `assetVer` anahtarı yok | Anahtar `assetVer` içerir | - | Önbellek sürüm değişiminde boşaltılır |
| Düzeltme geçersiz konuma taşıdı | Düzeltme doğrulanmadı | Her düzeltme kendi doğrulamasından geçer | Özellik testi: `apply(fix)` sonrası durum onaylanabilir | Düzeltme listeden düşer |
| Yetim parçalarla yayınlanan plan (1.5+) | İstemci atladı | Sunucuda aynı doğrulayıcı | Cloud Function | Yayın reddedilir |

---

## 6. Test ve kabul ölçütleri

**Birim (Vitest):**
- 10 durumun her biri için en az 3 olumlu, 3 olumsuz, 2 sınır vakası (tolerans 0 U ve 1 U dahil).
- Çakışma matrisinin tüm hücreleri (docs/16 §3.3 + editör sınıfları); uyum tablosunun 196 hücresi (simetri dahil).
- Q14 tablosu: 0/90/180/270 kesin; 360 girişin tümü `round(sin)` ile eşit.
- Tilt matrisleri: 6 x 4 (90'lık yaw) = 24 yönelimin tümü birbirinden farklı ve ortonormal.
- Snap: aşama başına yakalama/bırakma eşikleri; histerezis; bağ kuralı.
- Destek: zincir, döngü, `selfSupported` kök, silme sonrası yetim, köşe-köşe temasın bağ saymaması.

**Özellik tabanlı (fast-check):**
- Rastgele 10.000 komut dizisi sonrası: state'te FLOATING/UNSUPPORTED/INTERSECTING/OCCUPIED/OUTSIDE_ISLAND nesne yok (`orphan` işaretliler hariç).
- Artımlı graf = tam yeniden kurulan graf (her komuttan sonra).
- `validate` saf: aynı girdi iki çağrıda aynı çıktı; state değişmez.
- Her `fix` uygulandığında sonuç onaylanabilir durumdadır.
- Kayıt -> yükle -> kayıt bayt-eşit (tüm dönüşüm alanları).
- Döndür 4 x 90 = kimlik; tilt dizileri kapalı.

**QA botu (G4 kapısı):** her varlık x her desteklenen dönüş x her izinli ölçek ucu: boş adaya yerleştir -> VALID; kendi üstüne yerleştir -> beklenen durum; parsel kenarında -> OUTSIDE_ISLAND.

**Performans (min cihaz, plan §7.6):**

| Ölçüm | Hedef |
|---|---|
| `validate` medyan (ada, 3.000 nesne) | <= 0.3 ms |
| `validate` p99 | <= 1.0 ms |
| Artımlı destek, 150 parça | < 1 ms |
| Artımlı destek, 300 parça | < 2 ms |
| Tam graf kurma, 150 parça | < 8 ms |
| Snap hesabı (16 komşu, 32 soket) | <= 0.5 ms |
| Sürükleme sırasında kare başına tahsis | 0 (havuzlu) |

**Kabul:** yukarıdaki testler yeşil; hata ayıklama menüsünde çarpışma/ayak izi/soket/graf görselleştirici çalışır (docs/51); 4-6 yaş oynatma testinde hiçbir çocuk "neden olmuyor"da 10 sn'den uzun takılmıyor (piktogram + düzeltme düğmesi yeterli).

---

## 7. Bağımlılıklar

| Doküman | İlişki |
|---|---|
| docs/14 | Editör araçları, şekil parametreleri, pişirme, plan biçimi; bu dokümanın grafını ve doğrulayıcısını kullanır |
| docs/16 | Ada yerleştirme modu UX'i, katalog |
| docs/17 | Arazi yükseklik seviyeleri, düzleme komutu, su |
| docs/10 | Bina `entry` noktaları, ayak izleri |
| docs/18 | Çalışma düzlemi ışını, engel soluklaştırma `visualBounds` kullanır |
| docs/19 | Jest eşikleri, parmak ofseti, titreşim desenleri |
| docs/20 | Yol bulma; `PATH_NARROW` ve BLOCKED taşması yürünebilirlik ızgarasını paylaşır |
| docs/35 | Durum renkleri, piktogramlar, mor hayalet görünümü |
| docs/39 | Karantina, yükleme doğrulaması |
| docs/47 | Tam şemalar |
| docs/48 | İçerik doğrulayıcı kuralları (kutu sayısı, 4 U katı, soket tutarlılığı) |
| docs/51 | Çarpışma/soket/graf görselleştirici |

---

## 8. Yeni sabitler (öneri)

Tümü G3-G5 oynatma testleri ve performans ölçümüyle doğrulanır; ekonomiyle ilişkili olan yoktur.

| Sabit | Değer | Nerede | Not |
|---|---|---|---|
| `TEMAS_TOLERANSI_HIZALI` | 0 U | §3.4.5 | yaw farkı 90'ın katı |
| `TEMAS_TOLERANSI_SERBEST` | 1 U | §3.4.5 | Q14 yuvarlama payı |
| `TEMAS_ALAN_ORANI` | %10 | §3.8.2 | plandan |
| `KESISIM_BAG_DERINLIGI` | >= 1 U | §3.8.2 T2 | planda yok: iç içe geçme de bağ sayılır |
| `DENY_DOKUNMA_PAYI` | 1 U | §3.6 | yan yana dayalı nesneler |
| `R_socket` | 12 dp | §3.10 | plandan ("12 px" -> dp yorumu) |
| `R_socket_kolay` | 28 dp | §3.10 | planda "geniş mıknatıs yarıçapı" |
| `SNAP_HISTEREZIS` | 1.5x | §3.10 | |
| `R_kilavuz` / çıkış | 8 dp / 12 dp | §3.10 | |
| `KILAVUZ_KOMSU_SINIRI` | 16 | §3.10 | |
| `SOKET_UST_SINIRI` | 32 / parça | §3.7 | |
| `KENAR_UST_SINIRI` | 16 / parça | §3.8.1 | |
| `KUTU_UST_SINIRI` | 4 / varlık | §3.1 | plandan |
| `NUDGE_ARAMA` | yarıçap 3 hücre, <= 120 aday | §3.5 | |
| `ERISIM_TASMA_SINIRI` | 256 hücre | §3.4.2 | |
| `TASIMA_ZINCIRI_DERINLIGI` | 4 | §3.8.4 | |
| `EGIK_YUZEY_GOMME` | 2 U | §3.10 | |
| `EDITOR_BILGI_KESISIM` | r >= 0.5 | §3.6 | yalnızca bilgi |
| `TUREV_ONBELLEK` | 512 giriş | §3.1 | |
| `ORPHAN_DUZELTME_DURMA` | 80 ms | §3.4.3 | parmak durunca ağır adımlar çalışır |
| Soket tipleri | 14 tip | §3.7.2 | planda 3 örnek vardı |
| `overlapClass` | 6 sınıf (özet tablo); enum docs/47'de tek yerde: docs/16'nın 9 ada sınıfı + `structure`, `ghost` | §3.6 | planda 3 örnek vardı; G0'da kapatıldı: enum docs/47, matris `overlap-matrix.json` |
| `tilt` kodlaması | 0..5 | §3.11 | pitch/roll yerine |
| Neden kodları | `BUDGET_90`, `PATH_NARROW`, `LIGHT_BUDGET`, `DUPLICATE_IN_PLACE`, `SOFT_OVERLAP`, `HARD_OVERLAP`, `OVER_LIMIT`, `IN_TERRAIN`, `CELL_TAKEN`, `MILESTONE_AREA`, `NPC_ENTRY`, `DISCOVERY_MARK`, `SHORE`, `ENTRY_COVERED`, `POINT_COVERED`, `REGION_SEALED`, `OUT_OF_PARCEL`, `OUT_OF_BOX`, `NO_CONTACT`, `WRONG_SURFACE`, `GROUND_UNEVEN`, `NO_PATH_TO_GROUND` | §3.6 | |
