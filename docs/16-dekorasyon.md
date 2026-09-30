# 16 — Dekorasyon

> Kapsam: **1.0** 13 kategoride 180 dekor, `overlapClass` matrisi, çizgi-sürükle yerleştirme (yol, çit, duvar, köprü), otomatik köşe birleşimi, bitki fırçası (8 serpme türü), yüzeye koyma, gece ışık bütçesi. **1.1–1.2** mevsim paketleri, ev iç mekânı dekorları, yeni serpme türleri. **1.5+** değişiklik yok (dekor tamamen yereldir). **2.0** biyom setleri.

## 1. Amaç ve ilkeler

Dekor, işlevi "adayı oyuncunun yapmak" olan nesnelerdir: bitki, yol, çit, ışık, mobilya, süs. Bina değildir (`docs/10`), yaratım parçası değildir (`docs/14`), arazi değildir (`docs/17`).

1. **Tema koddan değil parçadan doğar.** "Japon bahçesi" diye bir mod yoktur; taş fener + çakıl + bambu vardır.
2. **Kontrollü iç içe geçme.** Çalı çite yaslanır, saksı masaya konur, çiçekler üst üste biner; iki dolap iç içe girmez. Kuralı `overlapClass` matrisi koyar, kod değil.
3. **Tek tek koymak eziyet değildir.** Doğrusal dekor çizilerek, yoğun bitki fırçayla konur.
4. **Yeniden düzenleme cezasız.** Taşıma bedelsiz, kaldırma %100 iade.
5. **Dekor canlıdır.** Oturulur, ışık verir, sallanır; sakinler ve hayvanlar kullanır.
6. **Her kopya bütçede görünür.** Detay Puanı ve gece ışık bütçesi her zaman bellidir; oyuncu sınırı sürpriz olarak yaşamaz.

## 2. Kararlar

| Karar | Sonuç |
|---|---|
| Plan 3.8 | Dekor "sahip olunan tarif"tir: tarif bir kez açılır, her kopya malzeme harcar; kaldırınca %100 iade |
| Plan 3.2 | Yalnızca **benzersiz** dekor Canlılık Puanı verir; ilk 3 kopya azalan verim (tablo `docs/06` §3.6) |
| Plan 4.2 | Her dekorun uzay tanımı zorunlu: `footprint, collision, visualBounds, interactionPoints, placementRule, height, layer, rotation, scaleClass, sockets, selfSupported, overlapClass` |
| Plan 4.3 | Çakışma matrisi veri dosyasıdır: bitki-bitki serbest, dekor-dekor %40'a kadar, katı-katı yasak |
| Plan 4.6 | Ölçek sınıfları: bitki/kaya/küçük dekor LIMITED (0.75–1.5), etkileşimli mobilya FIXED |
| Plan 13 madde 12, 13 | Yol/çit çizgi-sürükle; çit/duvar/yol otomatik köşe birleşimi (1.0) |
| Plan 13 madde 11 ve 4.11 | Bitki fırçası: yoğun dekoru tek nesne sayar. G0'da kapatıldı: bölge/bitki fırçası 1.0 (bu dosya uyumlu) |
| Plan 13 madde 15 | Işık veren nesnelerin gece bütçesi |
| Plan 8 | MVP içerik hedefi 180 dekor; üçgen bütçesi küçük <= 300, orta <= 800, büyük <= 2.000 |
| K13, K19 | Tüm dekor prosedürel; ikon = modelin render'ı |
| K15 | Zanaat ve yerleştirme anında |

## 3. Kurallar ve akışlar

### 3.1 Kategoriler ve varsayılan uzay tanımı

| # | Kategori | Kimlik öneki | Yerleşim kuralı | Katman | Dönüş adımı | Ölçek sınıfı | `overlapClass` | Boyut sınıfı |
|---|---|---|---|---|---|---|---|---|
| 1 | Bitki (ağaç, çalı, çiçek, saksı) | `deco.plant.` | `ground` | 2 | 15 | LIMITED | `plant` | küçük/orta |
| 2 | Kaya ve doğa (kaya, kütük, mantar) | `deco.nature.` | `ground` | 2 | 15 | LIMITED | `deco` (iri kaya `solid`) | küçük/orta |
| 3 | Yol ve zemin kaplaması | `deco.path.` | `ground` | 0 | 90 | FIXED | `flat` | küçük |
| 4 | Çit, duvar, kapı | `deco.fence.` | `edge` veya `ground` | kenar / 2 | 90 | FIXED | `linear` | küçük |
| 5 | Aydınlatma | `deco.light.` | `ground` / `surface` / `ceiling` | 2 / 3 | 45 | FIXED | `deco` veya `hanging` | küçük/orta |
| 6 | Oturma (bank, sandalye, minder, hamak) | `deco.seat.` | `ground` | 2 | 45 | FIXED | `deco` | orta |
| 7 | Masa ve yüzey (masa, tezgâh, raf) | `deco.table.` | `ground` | 2 | 45 | FIXED | `solid` | orta |
| 8 | Halı ve örtü | `deco.rug.` | `ground` | 1 | 15 | LIMITED | `flat` | küçük |
| 9 | Su ve köprü (çeşme, kuyu, köprü, nilüfer) | `deco.water.`, `deco.bridge.` | `ground` / `water` | 2 | 90 | FIXED | `solid` / `linear` | orta/büyük |
| 10 | Heykel, tabela, bayrak | `deco.statue.`, `deco.sign.` | `ground` | 2 | 15 | LIMITED (tabela FIXED) | `deco` | orta/büyük |
| 11 | Ufak eşya (sepet, kitap yığını, top) | `deco.prop.` | `ground` / `surface` | 2 | 15 | LIMITED | `small` | küçük |
| 12 | Etkileşimli ve oyun (salıncak, pota, müzik kutusu) | `deco.play.` | `ground` | 2 | 45 | FIXED | `solid` | orta/büyük |
| 13 | Mevsim ve etkinlik | `deco.season.` | karışık | karışık | karışık | karışık | karışık | karışık |

Tablo varsayılandır; her tanım kendi değerini yazar. İçerik doğrulayıcı, kategori varsayılanından sapan tanımı uyarı olarak listeler (hata değil).

### 3.2 1.0 kataloğu: 180 dekorun dağılımı

**Kategoriye göre:**

| # | Kategori | Adet | İçerik özeti |
|---|---|---|---|
| 1 | Bitki | 34 | 10 ağaç, 8 çalı, 10 çiçek öbeği, 6 saksı |
| 2 | Kaya ve doğa | 12 | 5 kaya, 3 kütük/dal, 2 mantar, 2 kum/deniz kabuğu öbeği |
| 3 | Yol ve zemin kaplaması | 14 | 8 yol ailesi (taş, tahta, çakıl, tuğla, mermer, kum, basamak taşı, iskele tahtası), 6 karo/döşeme |
| 4 | Çit, duvar, kapı | 14 | 6 çit, 4 alçak duvar, 2 çalı çit, 2 bahçe kapısı |
| 5 | Aydınlatma | 14 | 5 sokak/bahçe lambası, 3 fener, 3 asılı ışık, 2 mum/kandil, 1 kamp ateşi |
| 6 | Oturma | 16 | 5 bank, 4 sandalye/tabure, 3 minder/puf, 2 hamak/şezlong, 2 salıncaklı koltuk |
| 7 | Masa ve yüzey | 10 | 4 masa, 2 tezgâh, 2 raf, 2 sehpa |
| 8 | Halı ve örtü | 8 | 5 halı, 2 kilim, 1 piknik örtüsü |
| 9 | Su ve köprü | 10 | 3 çeşme, 1 kuyu, 3 köprü ailesi, 3 su süsü (nilüfer, saz, su taşı) |
| 10 | Heykel, tabela, bayrak | 14 | 5 heykel, 4 tabela, 3 bayrak/flama direği, 2 kemer/tak |
| 11 | Ufak eşya | 16 | sepet, fıçı, sandık, kitap yığını, top, oyuncak, çaydanlık, sulama kabı vb. |
| 12 | Etkileşimli ve oyun | 10 | salıncak, tahterevalli, basket potası, kale, müzik kutusu, rüzgâr çanı, uçurtma direği, kuş yemliği, posta kutusu, teleskop |
| 13 | Mevsim ve etkinlik | 8 | gömülü 1 mevsim etkinliğinin seti |
| | **Toplam** | **180** | |

Bir "aile" (ör. taş yol, ahşap çit) tek katalog girdisidir; uç, köşe, T parçaları otomatik birleşim varyantlarıdır, ayrıca sayılmaz.

**Açılma kaynağına göre (her dekor tam bir kaynağa bağlıdır):**

| Kaynak | Adet | Not |
|---|---|---|
| Başlangıç (ilk 10 dk) | 14 | Ev'in 5 dekoru dahil; plan eğrisi "12+" |
| Ada Seviyesi ödülü (AS 2–25) | 48 | seviye başına 2 |
| Bina seviyesi açılımı | 44 | `docs/11` tablolarındaki "tarifler/açılımlar" |
| Araştırma (Kütüphane) | 20 | aile bazlı; ağacın tam tanımı `docs/65` |
| Keşif ve kilometre taşı | 14 | `docs/09` 3.7, 3.8 |
| Sakin istekleri ve öyküleri | 18 | `docs/20`, `docs/27` |
| Koleksiyon sayfası ödülü | 8 | `docs/26` |
| Pazar (dönen tüccar) | 6 | yalnızca Sikke ile |
| Mevsim etkinliği | 8 | jetonla; kaçırılırsa Anı Dükkânı |
| **Toplam** | **180** | |

**Tema etiketine göre:** nötr 96, tropik 44, orman 40. **Boyut sınıfına göre:** küçük 92, orta 66, büyük 22. **Etkileşim noktası taşıyan:** 52. **Işık veren:** 22 (14 aydınlatma + 8 diğer kategoriden).

Varsayım: 180, **ücretsiz çekirdek katalogdur**; mağaza paketlerinin dekorları bu sayının dışındadır (`docs/25`).

### 3.3 `overlapClass` matrisi

Sınıflar:

| Sınıf | Kimler |
|---|---|
| `building` | binalar ve arsaları, simge yapılar |
| `solid` | masa, tezgâh, raf, iri kaya, çeşme, oyun aletleri, pişmiş yaratımların varsayılanı |
| `linear` | çit, duvar, çalı çit, köprü |
| `deco` | bank, lamba, heykel, tabela, orta boy süs |
| `small` | ufak eşya |
| `plant` | ağaç, çalı, çiçek, saksı |
| `flat` | zemin kaplaması (katman 0), halı/örtü (katman 1) |
| `hanging` | asılı nesneler (katman 3) |
| `fx` | yalnızca efekt: ateş böceği yuvası, duman, parıltı (çarpışmasız) |

Matris, iki nesnenin **çarpışma kutuları kesiştiğinde** uygulanır. Değer: `YASAK` (INTERSECTING, onaylanmaz), sayı (küçük olan nesnenin çarpışma hacminin en çok bu yüzdesi kadar örtüşme serbest; OVERLAPPING, onaylanır), `SERBEST` (sınırsız; VALID).

| | building | solid | linear | deco | small | plant | flat | hanging | fx |
|---|---|---|---|---|---|---|---|---|---|
| **building** | YASAK | YASAK | YASAK | YASAK | YASAK | YASAK | YASAK | YASAK | SERBEST |
| **solid** | YASAK | YASAK | YASAK | 15 | 25 | 25 | SERBEST | 10 | SERBEST |
| **linear** | YASAK | YASAK | BİRLEŞİM | 25 | 40 | 40 | SERBEST | 25 | SERBEST |
| **deco** | YASAK | 15 | 25 | 40 | 60 | 60 | SERBEST | 40 | SERBEST |
| **small** | YASAK | 25 | 40 | 60 | 60 | SERBEST | SERBEST | 60 | SERBEST |
| **plant** | YASAK | 25 | 40 | 60 | SERBEST | SERBEST | SERBEST | SERBEST | SERBEST |
| **flat** | YASAK | SERBEST | SERBEST | SERBEST | SERBEST | SERBEST | KATMAN | SERBEST | SERBEST |
| **hanging** | YASAK | 10 | 25 | 40 | 60 | SERBEST | SERBEST | 40 | SERBEST |
| **fx** | SERBEST | SERBEST | SERBEST | SERBEST | SERBEST | SERBEST | SERBEST | SERBEST | SERBEST |

Özel değerler:
- `BİRLEŞİM`: aynı `joinGroup`'taki doğrusal parçalar ek yerinde birleşir (3.6); farklı grup veya ek yeri dışı kesişim YASAK.
- `KATMAN`: katman 0 ile katman 0 aynı hücrede YASAK (OCCUPIED); katman 1 ile katman 1 en çok 3 üst üste, otomatik 1 birim yükseklik farkı; katman 0 ile katman 1 SERBEST.

Hesap kuralları:
- Örtüşme = kesişen hacim / küçük nesnenin çarpışma hacmi, tamsayı yüzde, aşağı yuvarlanır. Çok kutulu nesnede kutu kesişimleri toplanır (çift sayım düzeltilmez; kutular tanım gereği örtüşmez).
- Bir nesne birden çok komşuyla örtüşüyorsa her çift ayrı denetlenir; ayrıca **toplam** örtüşme %80'i geçemez (nesne tamamen gömülmesin).
- Matris simetriktir; içerik doğrulayıcı simetriyi denetler.
- Etkileşim noktası olan nesnenin **yaklaşma hücresi** örtüşmeden bağımsız olarak boş kalmalıdır; kapanıyorsa BLOCKED.
- Eş düzlemli yüzey tespiti (z-fight riski) örtüşme serbest olsa da çalışır; "1 birim ötele" düzeltmesi önerilir (`docs/15`).
- Matris dosyası: `content/rules/overlap-matrix.json` (`docs/15` ile aynı dosya). `overlapClass` enum'u `docs/47`'de tek yerde tanımlıdır (bu 9 ada sınıfı + `docs/15`'in editör sınıfları `structure`, `ghost`). Kodda sınıf adı geçmez.

### 3.4 Yerleşim kuralları

| `placementRule` | Nereye | Ek şart |
|---|---|---|
| `ground` | açık parselde kara hücresi | ayak izi düz (`docs/17` 3.8); rampa değil |
| `ground` + `lineType: "edge"` | hücre kenarı (çit, duvar) | kenar boş; iki yan hücreden en az biri kara |
| `surface` | başka nesnenin `surfaceArea` alanı | ev sahibi nesne FIXED veya `solid`; en çok 2 kat iç içe (masa -> tepsi -> fincan) |
| `water` | su hücresi | nilüfer, saz, su taşı |
| `water` + `spanToLand: true` | su hücreleri + iki ucu kara (köprü) | uçlar aynı yükseklikte kara (3.6) |
| `ceiling` | havada, `selfSupported` veya bir direğe/ağaca soketli | en az 12 birim yerden yüksek |
| `wall` | bina veya yaratım duvar soketi | 1.0'da yalnızca yaratım içinde ve bina dış kaplama yuvalarında |

Değerler İngilizce'dir ve yalnızca `ground | surface | wall | water | ceiling | free` olabilir (G0 kararı; tek yazım `docs/47`). Kenar ve köprü yerleşimi ayrı değer değildir; `lineType: "edge"` ve `spanToLand: true` bayraklarıyla anlatılır.

Yüzeye konan nesne ev sahibinin çocuğudur: ev sahibi taşınınca birlikte gider, saklanınca birlikte saklanır, kaldırılınca ayrı ayrı iade edilir.

### 3.5 Çizgi-sürükle yerleştirme

Doğrusal dekor (yol, çit, duvar, çalı çit, köprü) **çizim modunda** konur.

**Moda giriş:** katalogdan `linePlace: true` olan bir aile seçilince çizim modu açılır. Üstte mod göstergesi (çizen kalem piktogramı), yanında çıkış düğmesi. Bu modda tek parmak sürükleme çizer, iki parmak kameradır (araç modu kuralı, `docs/19`). Tek dokunuş tek parça koyar.

**İki çizim tipi:**

| Tip | Birim | Kimler | Parmak izi |
|---|---|---|---|
| Hücre çizimi | hücre | yol, çalı çit, kalın duvar, köprü | parmağın geçtiği hücreler, 4 komşuluklu (çapraz atlama araya hücre ekler) |
| Kenar çizimi | hücre kenarı | çit, alçak duvar, korkuluk | parmağın en yakın olduğu köşe noktaları arasında, köşeden köşeye |

**Adımlar:**
1. Parmak iner: başlangıç hücresi/köşesi vurgulanır.
2. Sürükleme: geçilen her birim hayalete eklenir. Örnekleme arası boşluklar Bresenham ile doldurulur.
3. **Geri sarma:** parmak son eklenen birimden bir öncekine dönerse son birim hayaletten çıkar (silgi gerekmez).
4. **Düzleştirme yardımı:** iz, başlangıçtan itibaren tek eksende 1 hücreden az sapmışsa düz çizgiye oturtulur (mıknatıs açıkken).
5. Hayalet üstünde canlı maliyet: malzeme resmi + nokta dizisi/çubuk; eldeki malzemenin yettiği birimler dolu, yetmeyenler soluk kontur.
6. Geçersiz birimler kırmızı ve neden piktogramıyla gösterilir.
7. Parmak kalkar: onay çubuğu (onay / iptal). Çocuk ayarında "kaldırınca koy" seçeneği varsayılan açıktır (onay beklemez; tek undo ile geri alınır).
8. Onay: geçerli ve malzemesi yeten birimler tek bileşik komutla konur (`island.line.place`). Atlanan birim sayısı kısa animasyonla bildirilir.

**Sınırlar ve kurallar:**
- Bir çizim en çok 64 birim.
- Yol hücre çizimi: rampa hücresinde geçerli (eğime uyar); su hücresinde geçersiz (köprü gerekir); bina arsasında geçersiz.
- Kenar çizimi: iki yanı farklı yükseklikteyse çit yüksek hücrenin kenarına oturur; bina arsası kenarında geçerli (arsa çevresi çitlenebilir); kapı önü kenarında geçersiz (BLOCKED).
- Mevcut aynı aile parçasının üstünden geçen çizim o birimi atlar (çift koymaz), bedel almaz.
- Farklı ailenin üstünden geçen yol çizimi: "değiştir" seçeneği (eski parça iade edilir, yenisi konur) çizim modunda anahtar düğmesiyle açılır; kapalıyken atlar.
- **Çizerek silme:** çizim modunda silgi düğmesi açıkken aynı jest aynı ailenin parçalarını kaldırır (%100 iade); tek komut.
- Kapı: çitin üzerindeki bir birime bahçe kapısı parçası dokunarak konur; o kenar geçilebilir olur.
- Erişim: çizim bir bina kapısının veya etkileşim noktasının Varış Noktası'ndan erişimini kesiyorsa, kesen son birim BLOCKED olur ve "kapı ekle" düzeltmesi önerilir.

### 3.6 Otomatik köşe birleşimi

Her doğrusal ailenin `joinGroup` kimliği vardır. Aynı gruptaki komşu parçalar birleşir; farklı gruplar birleşmez (yan yana durur).

**Hücre tipli aileler (yol, çalı çit, kalın duvar):** her parça 4 komşuya bakar (K, D, G, B; aynı `joinGroup`, aynı yükseklik veya rampa ile bağlı). 4 bitlik maske 16 durumu 6 şekle indirger:

| Şekil | Komşu sayısı | Maske örneği | Dönüş |
|---|---|---|---|
| Tekil | 0 | 0000 | — |
| Uç | 1 | 1000 | 4 |
| Düz | 2, karşılıklı | 1010 | 2 |
| Köşe | 2, bitişik | 1100 | 4 |
| T | 3 | 1110 | 4 |
| Artı | 4 | 1111 | — |

Yolun ek kuralı: 2x2 veya daha geniş dolu alanda iç köşeler doldurulur (8 komşu maskesinin köşe bitleri), böylece geniş yol "ızgara" gibi değil tek yüzey gibi görünür.

**Kenar tipli aileler (çit, alçak duvar, korkuluk):** birleşim **köşe noktasında** çözülür. Her köşe noktasına en çok 4 kenar parçası bağlanır:

| Köşedeki parça sayısı | Direk | Açıklama |
|---|---|---|
| 1 | uç direği | çitin bittiği yer |
| 2, karşılıklı | ara direk (aileye göre her birimde veya 2 birimde bir) | düz devam |
| 2, bitişik | köşe direği | 90 derece dönüş |
| 3 | T direği | |
| 4 | artı direği | |

Panel parçası iki direk arasını doldurur; panel boyu 16 birim sabittir. Yükseklik farkı olan iki komşu kenar arasında panel birleşmez, iki uç direği konur.

**Köprü:** hücre tipli, yalnızca düz; uç parçaları kara hücresine basar (ayak), ara parçalar su hücresinde. Uzunluk 2–8 hücre. İki uç kara hücresi aynı yükseklikte olmalı. Köprü yürünebilir yüzey sağlar (`docs/17` 3.7). Köprü ailesi KT1 ile açılır (`docs/09`).

**Genel kurallar:**
- Birleşim **türetilir**, kayda yazılmaz: kayıtta yalnızca "bu hücrede/kenarda şu aile var" durur. Görünüm komşuluktan her yüklemede aynı hesaplanır.
- Bir parça eklenince/kalkınca yalnızca kendisi ve en çok 8 komşusu yeniden hesaplanır.
- Varyant parçaları tek reçetenin parametreleridir (`packages/geo`); içerik doğrulayıcı her ailenin 6 (hücre) veya 5 (kenar) şeklini üretip dikiş boşluğu denetler.
- Renk: aile başına renk kanalı, çizim sırasında seçili renkle konur; farklı renkli komşular yine birleşir.
- Detay Puanı: doğrusal parçalar chunk içinde tek mesh'e birleştirilir; maliyet birim başına değil, chunk başına aile başına hesaplanır (`docs/37`).

### 3.7 Tekil dekor yerleştirme (özet)

Akış ve jest kuralları `docs/15` ve `docs/19` konusudur. Dekora özgü kurallar:
- Katalogdan seçilen dekor hayalet olarak kamera merkezindeki en yakın geçerli hücrede belirir.
- "Art arda koy" kilidi: onaydan sonra aynı dekorun yeni hayaleti parmağın altında kalır (çiçek dikmek için); çıkış düğmesiyle biter.
- LIMITED ölçekli dekorda ölçek tutamacı 0.75–1.5 arası 0.25 adım (4 değer); ayak izi yukarı yuvarlanır.
- Dönüş adımı tanımdaki değerdir; mıknatıs kapalıyken 1 derece (yalnızca adımı 15 olan dekorlarda).
- Renk: her dekorda 1–3 renk kanalı; tam palet ilk günden açık (K20).
- "Aç ve değiştir": `editable: true` olan dekor Atölye'de parçalarına açılabilir (`docs/14`).

### 3.8 Bitki fırçası (serpme katmanı)

Yoğun, küçük bitki örtüsü tek tek nesne değildir; hücreye yazılan **serpme verisidir**.

| Kural | Değer |
|---|---|
| Açılma | Bahçe L2 (`docs/11`) |
| 1.0 serpme türleri | kısa ot, uzun ot, papatya, lale, yonca, mantar öbeği, çakıl serpintisi, düşen yaprak (8) |
| Tür açılımı | 3 tür fırçayla birlikte; diğerleri Bahçe seviyeleri ve tohum koleksiyonuyla (`docs/11`, `docs/26`) |
| Hücre verisi | tür (4 bit) + yoğunluk (2 bit: seyrek, orta, sık) + renk varyantı (2 bit) |
| Hücrede | 1 tür |
| Fırça boyutu | 1, 3x3, 5x5 (köşeleri yuvarlatılmış) |
| Jest | araç modu: tek parmak boyar, iki parmak kamera; silgi aynı fırça |
| Bedel | malzeme harcamaz |
| Nerede | kara hücresi, her yükseklik; rampada geçerli; suda yalnızca `su` etiketli türler (1.1) |
| Çarpışma | yok; yürünebilirliği etkilemez |
| Nesnelerle | katman 2 nesnesinin ayak izinde ve katman 0 kaplamasının altında **gizlenir**, silinmez |
| Dağılım | hücre içi konumlar `hash(cx, cz, tür)` ile belirlenimci; kayda yazılmaz |
| Yoğunluk başına örnek | seyrek 3, orta 6, sık 10 |
| Render | chunk başına tür başına tek instanced çizim; rüzgâr salınımı vertex shader |
| Detay Puanı | chunk + tür başına sabit 1 puan ("yoğun dekoru tek nesne sayar") |
| Canlılık Puanı | her serpme türünün adada ilk kullanımı benzersiz nesne sayılır; sonrası puan vermez |
| Uzak görünüm | orta mesafede yoğunluk yarıya iner, uzakta yalnızca zemin ton farkı |
| Tema | görünüm temaya göre değişir (tropikte lale -> tropik çiçek görünümü); veri aynı |

Komut: `island.scatter.stroke` (darbe başına tek undo; en çok 256 hücre).

### 3.9 Tarif, bedel, iade

| Durum | Kural |
|---|---|
| Tarif açma | 3.2'deki kaynaklardan; bir kez açılır, kalıcıdır |
| Kopya koyma | tarifteki malzemeyi harcar; Sikke harcamaz (Pazar'dan alınan hazır dekor hariç) |
| Bedelsiz dekor | başlangıç setinin 14 dekoru malzeme istemez (ilk 10 dakikada "malzemem yok" yaşanmaz) |
| Taşıma, döndürme, yeniden renklendirme | bedelsiz |
| Saklama | bedelsiz; nesne envanterde "konmaya hazır" olarak durur, yeniden koymak bedelsiz |
| Kaldırma | malzemenin %100'ü iade; Depo tavanı doluysa taşan kısım Depo taşma sandığına (L5) veya tavan üstü geçici fazlaya yazılır, kaybolmaz |
| Çizgi-sürükle | birim başına tarif maliyeti; yol ve çit birimleri düşük maliyetlidir (1 malzeme) |
| Serbest Atölye | dekor bedelsiz denenir; adaya taşınırken bedel alınır (`docs/14`) |

Örnek tarif büyüklükleri (simülatörle doğrulanır): küçük 2–4 malzeme birimi, orta 6–12, büyük 16–30; doğrusal birim 1; halı 3 kumaş.

### 3.10 Etkileşimli dekor

- Etkileşim türleri: `otur`, `uzan`, `kullan`, `oyna`, `bak`, `dinle`, `ışık_aç_kapa`, `besle`.
- Her etkileşim noktası: konum, yön, yaklaşma hücresi, animasyon kümesi, verdiği Eğilim (varsa) ve İlham (`docs/12`).
- Aynı anda bir noktayı bir karakter kullanır; bank gibi çok noktalılar 2–3 kişi alır.
- Sakinler ve hayvanlar boştayken uygun noktaları kullanır (`docs/20`, `docs/21`). Bir dekorun "kullanılması" dekorun varlık nedenidir; kullanılmayan etkileşimli dekor tasarım hatasıdır (içerik incelemesinde listelenir).
- Eğilim XP'si dekordan da gelir: top potası sportif, müzik kutusu müzikal, teleskop kâşif, kitap yığını meraklı.

### 3.11 Gece ışık bütçesi

| Kalem | Min cihaz | Orta | Amiral |
|---|---|---|---|
| Gerçek nokta ışık (ekranda) | 0 | 4 | 8 |
| Parlayan yüzey (emissive) + zemin ışık lekesi | sınırsız (mesh'in parçası) | sınırsız | sınırsız |

- Her ışık veren dekor **her zaman** parlayan yüzey + zemine yumuşak ışık lekesi (katman 0 üstü saydam leke) ile çizilir; görünüm cihazdan bağımsız tutarlıdır.
- Gerçek ışık, kameraya en yakın ve en parlak N dekora atanır; geçişler 0.3 sn'de yumuşatılır.
- Işıklar akşam evresinde **tek tek** yanar (konumdan türetilen 0–2 sn gecikme): "gece ışıklarının tek tek yanması" anı.
- Oyuncu her ışığı dokunarak kapatıp açabilir (durum kaydedilir).

### 3.12 Mevsim ve etkinlik dekoru

- Etkinlik dekoru etkinlik bitince **adada kalır**; tarif de kalır. Kaybolan eşya yoktur.
- Kaçırılan set Anı Dükkânı'nda ve sonraki yıl geri gelir (`docs/28`).
- Mevsim dekoru tema değildir; her temada konabilir.

## 4. Veri

Şema sahibi `docs/47`. Örnek tanımlar:

```json
{
  "id": "deco.seat.bench_01",
  "ver": 1,
  "category": "seat",
  "tags": ["bank", "bahce", "notr", "ahsap"],
  "nameKey": "item.deco.seat.bench_01.name",
  "footprint": { "w": 2, "d": 1, "mask": "11" },
  "collision": [ { "min": [0, 0, 2], "max": [32, 14, 14] } ],
  "visualBounds": { "min": [-1, 0, 0], "max": [33, 16, 16] },
  "height": 16,
  "layer": 2,
  "placementRule": "ground",
  "rotation": { "step": 45, "axes": "yaw" },
  "scaleClass": "FIXED",
  "overlapClass": "deco",
  "selfSupported": false,
  "sockets": [],
  "surfaceArea": null,
  "interactionPoints": [
    { "type": "otur", "pos": [8, 8, 8], "dir": 180, "approach": [0, -1], "affinity": null },
    { "type": "otur", "pos": [24, 8, 8], "dir": 180, "approach": [1, -1], "affinity": null }
  ],
  "colorChannels": 2,
  "light": null,
  "editable": true,
  "cost": 3,
  "sizeClass": "orta",
  "recipe": { "res.plank": 4, "res.metal": 1 },
  "unlock": { "type": "building", "id": "building.workshop", "level": 1 }
}
```

```json
{
  "id": "deco.fence.wood_01",
  "category": "fence",
  "placementRule": "ground",
  "overlapClass": "linear",
  "linePlace": true,
  "lineType": "edge",
  "joinGroup": "fence.wood",
  "joinShapes": ["end", "mid", "corner", "tee", "cross"],
  "midPostEvery": 2,
  "colorChannels": 1,
  "recipe": { "res.wood": 1 },
  "walkBlocks": true,
  "cost": 1
}
```

```json
{
  "id": "scatter.daisy",
  "kind": "scatter",
  "densityCounts": [3, 6, 10],
  "colorVariants": 4,
  "windSway": 2,
  "unlock": { "type": "building", "id": "building.garden", "level": 2 }
}
```

- Ada kaydında tekil dekor `IslandObject`; doğrusal dekor chunk başına `lines: { joinGroupIndex -> hücre/kenar bit kümesi + renk }`; serpme chunk başına 64 bayt.
- `overlap-matrix.json`: `{ "classes": [...], "matrix": [[...]], "totalCapPercent": 80 }`.
- Komutlar: `island.object.*` (`docs/08`), `island.line.place|erase|replace`, `island.scatter.stroke`, `island.light.toggle`.

## 5. Hata durumları

| Hata | Neden | Önleme | Tespit | Kurtarma |
|---|---|---|---|---|
| Matriste tanımsız sınıf | yeni sınıf eklendi, matris güncellenmedi | içerik doğrulayıcı: her sınıf çifti tanımlı, simetrik | CI | derleme kırılır; çalışma zamanında bilinmeyen sınıf `solid` sayılır |
| Birleşim şekli eksik | aile reçetesinde şekil yok | doğrulayıcı 6/5 şekli üretir | CI; çalışma zamanında eksik varyant | "düz" şekil ile çizilir, tanılama kaydı |
| Çizim ortasında malzeme bitti | uzun çizim | canlı maliyet göstergesi | komut denetimi | yeten birimler konur, kalan soluk hayalet; eksik resimli |
| Çizim erişimi kesiyor | çit kapıyı kapattı | BLOCKED denetimi birim birim | doğrulayıcı | kesen birim konmaz; "kapı ekle" önerisi |
| Yüzey nesnesi sahipsiz | ev sahibi bozuk/eksik | çocuk-ev sahibi tek komutta | yükleme taraması | çocuk zemine indirilir; sığmazsa saklanır |
| Köprü ucu havada | arazi değişti (içe aktarılan kayıt) | `docs/17` T9 | yükleme | köprü saklanır, bilgi satırı |
| Serpme hücresi kapalı parselde | bozuk kayıt | fırça açık parselle sınırlı | yükleme | hücre temizlenir |
| Işık sayısı bütçeyi aşıyor | yoğun aydınlatma | gerçek ışık atanması dinamik | kare süresi izleme | gerçek ışık sayısı bir kademe düşürülür; parlayan yüzeyler kalır |
| İade Depo tavanını aşıyor | toplu kaldırma | taşma kuralı (3.9) | komut | fazla kaybolmaz, geçici fazla olarak tutulur; harcanana dek yeni toplama tavanı aşamaz |
| Eksik dekor varlığı | sürüm uyumsuzluğu | remap | yükleme | miras mesh veya gri yer tutucu |
| Ölçeklenen dekor komşuyla çakışıyor | ölçek tutamacı | ölçek değişimi de doğrulayıcıdan geçer | doğrulayıcı | ölçek önceki değerde kalır, hayalet kırmızı |
| Halı yığını 3'ü aşıyor | art arda koyma | KATMAN kuralı | doğrulayıcı | OCCUPIED; "başka yere kaydır" düzeltmesi |

## 6. Test ve kabul ölçütleri

- İçerik QA botu: 180 dekorun her biri, desteklediği her dönüş adımında ve (ölçeklenebiliyorsa) uç ölçeklerde yerleştirilir; çarpışma, ayak izi, etkileşim yaklaşma hücresi tutarlı.
- Matris: 9x9 her çift için beklenen durum (VALID / OVERLAPPING / INTERSECTING) birim testi; simetri; toplam %80 kuralı.
- Birleşim: her aile için 16 maske (hücre) ve 5 köşe durumu (kenar) görsel regresyon karesi; dikiş boşluğu 0.
- Çizgi-sürükle: altın jest kayıtları (düz, L, zikzak, geri sarma, 64 sınırı, su üstü, arsa üstü) -> beklenen parça kümesi; tek undo tümünü geri alır.
- Özellik tabanlı: rastgele çizim/silme dizileri -> birleşim görünümü yalnızca komşuluğa bağlı (aynı son durum = aynı görünüm); kaynak toplamı korunur (koy + kaldır = başlangıç).
- Serpme: 36 chunk x 8 tür sık yoğunluk -> min cihazda 30 fps; çizim çağrısı artışı <= chunk başına tür sayısı.
- Işık: 60 ışıklı dekor gece sahnesi -> bütçe tablosu tutuyor; gerçek ışık ataması titremiyor.
- İade: rastgele koy/kaldır -> hiçbir malzeme kaybolmaz veya çoğalmaz.
- Metinsiz derleme: çocuk testinde çit çizme ve çiçek fırçası yardımsız kullanılır.
- Kabul (tema ölçütü): yalnızca 1.0 kataloğuyla birbirinden belirgin farklı en az 6 tema bölgesi kurulabilir (iç inceleme: kıyı tatil köşesi, orman kampı, taş bahçe, çiçek bahçesi, oyun alanı, gece ışık bahçesi).

## 7. Bağımlılıklar

`docs/06` (Canlılık Puanı, kopya kuralı), `docs/08` (katmanlar, dizinler), `docs/09` (keşif ve proje açılımları), `docs/11` (bina seviyesi açılımları), `docs/14` (aç ve değiştir, Serbest Atölye), `docs/15` (doğrulayıcı, snap, destek), `docs/17` (arazi, yürünebilirlik, su), `docs/19` (araç modu jestleri), `docs/20` ve `docs/21` (etkileşim kullanımı), `docs/22` ve `docs/23` (tarif ve malzeme), `docs/25` (paket dekorları), `docs/28` (etkinlik dekoru), `docs/35` (sanat yönü), `docs/37` (Detay Puanı, ışık), `docs/47` (şema), `docs/48` (içerik hattı).

## 8. Yeni sabitler (öneri)

| Sabit | Değer | Not |
|---|---|---|
| Kategori sayısı ve dağılım | 13 kategori; 34/12/14/14/14/16/10/8/10/14/16/10/8 | toplam 180 |
| Açılma kaynağı dağılımı | 14/48/44/20/14/18/8/6/8 | simülatörle doğrulanır |
| Tema etiketi dağılımı | nötr 96, tropik 44, orman 40 | |
| Boyut dağılımı | küçük 92, orta 66, büyük 22 | |
| `overlapClass` sınıfları | 9 sınıf (3.3) | enum `docs/47`'de tek yerde (+ `docs/15` `structure`, `ghost`); matris `overlap-matrix.json` |
| Matris değerleri | 3.3 tablosu | planın üç değeri (bitki serbest, dekor %40, katı yasak) korunmuştur |
| Toplam örtüşme tavanı | %80 | |
| Çizim sınırı | 64 birim | |
| Düzleştirme eşiği | 1 hücre | |
| Hücre birleşim şekilleri | 6 (tekil, uç, düz, köşe, T, artı) | |
| Kenar birleşim şekilleri | 5 direk türü | |
| Köprü uzunluğu | 2–8 hücre | |
| Serpme türleri | 8 | 180'e dahil değildir |
| Serpme yoğunlukları | 3 / 6 / 10 örnek | |
| Serpme Detay Puanı | chunk + tür başına 1 | |
| Yüzey iç içe derinliği | 2 | |
| Asılı nesne en düşük yükseklik | 12 birim | |
| Gerçek ışık bütçesi | 0 / 4 / 8 | performans testiyle doğrulanır |
| Işık yanma gecikmesi | 0–2 sn | |
| Bedelsiz başlangıç dekoru | 14 | |
| Tarif büyüklükleri | küçük 2–4, orta 6–12, büyük 16–30, doğrusal 1 | simülatörle doğrulanır |
| Bitki fırçası açılımı | Bahçe L2 | G0'da kapatıldı: bölge/bitki fırçası 1.0 |
