# 35 — Sanat Yönü

> Kapsam: 1.0 — görsel kimlik, palet, ışık, oranlar, pah kuralları, stil doğrulayıcı, ikon sisteminin tamamı, ikon sözlüğü, UI stili. 1.1–1.2 — yeni tema paletleri, Ezgi Kutusu/Sahne modu/Kural blokları ikonları. 1.5+ — çevrim içi kavramların ikonları (sözlükte ayrılmış kimlik aralığı). 2.0 — biyom paletleri.

## 1. Amaç ve ilkeler

Bu doküman oyunun görünen her şeyinin kurallarını verir. Ekipte sanatçı yoktur (plan §0); bu yüzden "güzel" sözcüğü burada ölçülebilir kurallara çevrilmiştir. Kod bir kuralı ölçemiyorsa o kural bu dokümanda yer almaz.

İlkeler:

1. **Tek geometri dili.** 3B nesne, 2B ikon ve UI bileşeni aynı üç şeyi paylaşır: yuvarlatılmış köşe, iki ton dolgu, açık kenar ışığı. Çocuk dünyadaki bankla katalogdaki bank ikonunu ve "sakla" düğmesindeki kutuyu aynı ailenin üyesi olarak görür.
2. **Reçete, çizim değil.** Hiçbir görsel elle çizilmez. Her model `packages/geo` reçetesi, her eylem ikonu `tools/icon-forge` reçetesidir (K13). Reçete kurallara uymuyorsa derleme kırılır.
3. **İkon ana dildir.** Oyun yazısız oynanır (K18). İkon "süs" değil, arayüzün kendisidir. Emoji, klavye/Unicode sembolü, ikon fontu, stok ikon yasaktır (K19).
4. **Dört yaş ölçütü.** Bir ikonu 4–6 yaşındaki 5 çocuktan en az 4'ü doğru yorumlamıyorsa o ikon yoktur (§3.13).
5. **Sade ve zarif, çocuksu değil.** Doygunluk tavanı, tek vurgu rengi, bol boşluk. Parlak oyuncak dükkanı değil, kil ve kağıttan yapılmış sakin bir oyuncak kutusu.
6. **Bütçe içinde güzellik.** Her görsel kararın maliyeti `docs/37` ve `docs/38` bütçelerine sığar: tek materyal ailesi, tek palet dokusu, bloom yok.

## 2. Kararlar

| Karar | Bu dokümandaki sonucu |
|---|---|
| K13 Prosedürel geometri | Tüm modeller, LOD'lar ve ikonlar reçeteden üretilir; stil doğrulayıcı reçete çıktısını ölçer |
| K19 İkon kuralı | Üç ikon ailesi, yasak karakter lint'i, ikon sözlüğü (§3.14) |
| K18 Metinsiz oynanabilirlik | Her arayüz kavramının tek ikonu var; ikon eylemi canlandırır |
| K14 Hedef 4+ | Çekirdek ikonlar 64 dp düğmede; çocuk tanıma testi kapısı |
| K16 Gün/gece | 4 gün evresi için ışık ve renk eğrisi tablosu (§3.4) |
| K20 Yaratıcılık önce | Tam palet ilk günden açık; palet oyuncunun boyama paletidir (§3.2) |
| K8 Tamsayı koordinat | Oran tablosu hücre ve alt-birim cinsinden (§3.5) |
| K2 Dikey yön | UI bileşenleri dikey telefon için ölçülendirilir (§3.15) |
| Plan §6 | Kimlik "kil ve kağıt oyuncak kutusu", 12 ton x 4 değer, krem zemin + mercan vurgu |
| Plan §6.1 | 48 birim ızgara, 12 temel şekil, tek köşe yarıçapı ailesi, kalite kapıları |

Not: G0'da kapatıldı: ikon sözlüğü bu dokümanın §3.14 bölümüdür (plan §6.1); makine tarafından okunan hali `content/icons/lexicon.json` dosyasıdır.

## 3. Kurallar ve akışlar

### 3.1 Görsel kimlik: "kil ve kağıt oyuncak kutusu"

| Özellik | Kural | Neden |
|---|---|---|
| Malzeme hissi | Yüzeyler mat kil; ince levhalar (yaprak, bayrak, tabela, çatı kiremiti) kalın kağıt/karton | İki malzeme ailesi yeter; ikisi de parlamaz |
| Parlaklık | Pürüzlülük 0.85–1.0; aynasal yansıma yok. İstisna sınıfları: su, cam, kristal, metal vurgu (pürüzlülük 0.35–0.6) | Parlak yüzey küçük ekranda gürültü yapar |
| Doku | Desen dokusu yok. Renk yalnızca palet atlasından gelir. Parametrik desenler (çizgi, puan, kareli, dalga) gölgelendiricide üretilir | Tek materyal ailesi, yeniden renklendirme bedava |
| Köşe | Keskin kenar yok; her kenarda pah (§3.6) | Oyuncak hissi, yumuşak ışık kırılması |
| Kenar ışığı | Pah yüzeyi normalinden dolayı üst kenarlar açık görünür; ayrıca gölgelendiricide 0.12 güçte fresnel benzeri kenar aydınlatması | Planın "ince açık renk kenar ışığı" kuralı; siluet arka plandan ayrılır |
| Asimetri | Organik nesnelerde (ağaç, kaya, çalı, bulut) tohumlu sapma: boyutta +/- %4, eğimde +/- 3°. Mimari ve mobilyada sapma yok | "El yapımı" his; mekanik soğukluk riski (plan §14) |
| Tombulluk | Nesneler gerçek orana göre %15 kalın: bacaklar, direkler, saplar, gövdeler | Minyatür oyuncak oranı, küçük ekranda okunur |
| Kalınlık alt sınırı | Hiçbir parça 0.06 m'den ince değildir (kağıt sınıfı 0.03 m) | İnce geometri uzakta titrer |
| Siluet | Her nesne 64 px tek renk siluette tanınır; nesne başına en çok 3 ton ailesi | Okunabilirlik, palet disiplini |
| Yüz | Karakter ve hayvanda nokta göz + ifade dokusu; burun, kirpik, diş yok | Plan §3.5; her kıyafetle uyumlu |
| Ölçek hissi | Dar FOV (25°), hafif vinyet, isteğe bağlı tilt-shift (`docs/18`, `docs/31`) | Masa üstü diorama |

Yasaklar: gerçekçi doku, gürültü dokusu, siyah kontur, saf siyah (#000000), saf beyaz (#FFFFFF), neon renk, metalik krom, lens parlaması, bloom, hareket bulanıklığı.

### 3.2 Palet

**Yapı:** 12 ton x 4 değer = 48 dünya rengi. Değerler: D1 ışık (açık yüz, kenar ışığı), D2 ana, D3 gölge (alt yüz, ikinci ton), D4 derin (girinti, koyu vurgu). Aynı palet oyuncunun boyama paletidir (K20: ilk günden tam açık).

**Sınırlar (stil doğrulayıcı denetler):**
- HSV doygunluk tavanı 0.65 (dünya renkleri). Etkileşimli nesne bandı tavanı 0.73.
- HSV parlaklık alt sınırı 0.45 (D4 için); saf siyah ve saf beyaz yok.
- D1–D2 ve D2–D3 arasında CIELAB L farkı en az 9; D3–D4 arasında en az 12.
- Komşu tonların D2 değerleri arasında CIEDE2000 farkı en az 12.

**Dünya paleti (öneri; stil doğrulayıcı ve renk körü simülasyonuyla doğrulanır, G2 stil onayında kesinleşir):**

| # | Ton (kimlik) | D1 ışık | D2 ana | D3 gölge | D4 derin | Tipik kullanım |
|---|---|---|---|---|---|---|
| 01 | Mercan `coral` | #FFD9D0 | #FF9E8A | #E2705F | #A84A42 | çatı, çiçek, vurgu |
| 02 | Kayısı `apricot` | #FFE3C7 | #FFBE85 | #E8975A | #A66A40 | tuğla, kiremit, meyve |
| 03 | Bal `honey` | #FFF1C2 | #FFD978 | #E0B354 | #9A7A3A | ışık, saman, kum |
| 04 | Filiz `sprout` | #EAF4C4 | #C7E07E | #9BBF4F | #688536 | genç yaprak, çim ucu |
| 05 | Çimen `grass` | #D3F0CC | #95D68F | #5FB066 | #3B7A47 | çim, ağaç tepesi |
| 06 | Nane `mint` | #CFF3E4 | #8CDDBF | #55B797 | #337E69 | boya, kumaş, sera |
| 07 | Lagün `lagoon` | #CDEFF2 | #84D5DE | #4BAEBB | #347985 | su, cam |
| 08 | Gök `sky` | #D3E6FB | #93C2F2 | #5B95D6 | #3B659C | gök, kumaş, gölge tonu |
| 09 | Lavanta `lavender` | #E1DCFA | #B3A8EE | #8678CF | #574C96 | gece, kristal, çiçek |
| 10 | Leylak `lilac` | #F6D9EF | #E6A3D6 | #C071AF | #84477A | çiçek, kumaş, şeker |
| 11 | Kil `clay` | #F3E2D3 | #D9B79A | #B0886A | #755641 | ahşap, toprak, saksı |
| 12 | Çakıl `pebble` | #F1EDE6 | #CFC8BD | #9A938A | #5E5952 | taş, metal, beton |

**Yardımcı renkler (48'in dışında, atlasın ayrı bölgesinde):**

| Grup | Kimlik | HEX | Kullanım |
|---|---|---|---|
| Arayüz | `ui.cream` | #FBF5EA | arayüz zemini |
| Arayüz | `ui.paper` | #FFFDF8 | kart, alt sayfa |
| Arayüz | `ui.line` | #E9DFCF | ayırıcı, pasif kenar |
| Arayüz | `ui.ink` | #4A3F3A | yazı, ikon çizgisi (saf siyah yerine) |
| Arayüz | `ui.ink_soft` | #8C7F77 | ikincil yazı, pasif ikon |
| Arayüz | `ui.accent` | #E2705F | tek vurgu (Mercan D3) |
| Arayüz | `ui.accent_soft` | #FFD9D0 | vurgu zemini (Mercan D1) |
| İşaret | `signal.valid` | #4FB86A | geçerli yerleşim, onay |
| İşaret | `signal.warn` | #F2B632 | uyarı, yumuşak çakışma |
| İşaret | `signal.block` | #D9483F | engel (katı çakışma, dolu, ayrılmış, kapalı, ada dışı) |
| İşaret | `signal.float` | #8E63D9 | havada / desteksiz |
| Ten | `skin.01`–`skin.08` | #FCE3D1, #F6CFB4, #EAB894, #D9A078, #C0835C, #9F6845, #7C4F34, #5A3826 | karakter ten tonları |
| Saç | `hair.01`–`hair.08` | #2F2A2A, #5B4034, #8A5A3C, #B9804C, #E2B872, #F3E1B5, #C8553D, #B9B4AE | doğal saç tonları; ayrıca 48 palet rengi de seçilebilir |
| Işıklı | `emit.warm`, `emit.cool`, `emit.pink`, `emit.green` | #FFE9A8, #CFEBFF, #FFCCE3, #CFF7C9 | gece yanan pencere, fener, kristal |

İşaret renkleri doygunluk tavanının bilinçli istisnasıdır; yalnızca hayalet, durum piktogramı ve onay/iptal düğmelerinde kullanılır, dünya nesnesinde kullanılamaz. `signal.block` ile `ui.accent` aynı ton ailesindendir; karışmaması için engel durumu hiçbir zaman yalnız renkle verilmez (her zaman şekil + hareket; §3.12) ve vurgu rengi hayalet üzerinde kullanılmaz.

**Etkileşimli nesne bandı:** Dokununca tepki veren nesneler (bina, kaynak noktası, etkileşim noktası olan mobilya, NPC) aynı tonun bir kademe doygun sürümünü kullanır: doygunluk +0.08, parlaklık aynı. Bu ayrı bir palet değil, atlasta ayrı bir banttır; reçete `interactive: true` derse UV dikey ofset alır.

**Palet atlası yerleşimi** (tek doku, 256x256, 16x16 hücre, her hücre 16 px; hücre içinde 2 px taşma payı, UV hücre merkezine bakar; doğrusal filtre, mip yok):

| Bölge | Hücre aralığı (x, y) | İçerik |
|---|---|---|
| A | x 0–11, y 0–3 | 12 ton x 4 değer, düz hücreler (satır 0 = D1 ... satır 3 = D4) |
| B | x 0–11, y 4–7 | 12 tonun etkileşimli bandı (aynı düzen, doygun) |
| C | x 0–11, y 8–11 | 12 ton için dikey sürekli rampa (D1 -> D4; 16 px geniş, 64 px yüksek): su derinliği, yaprak dip-uç, gök geçişi |
| D | x 0–11, y 12–15 | tema geçersiz kılma bandı: etkin temanın yeniden tonladığı 12x4 (kar, sonbahar, çöl); varsayılan tema A'nın kopyası |
| E | x 12–15, y 0–3 | ten 8 + saç 8 |
| F | x 12–15, y 4–5 | arayüz nötrleri 7 + 1 boş |
| G | x 12–15, y 6 | işaret renkleri 4 |
| H | x 12–15, y 7 | ışıklı renkler 4 (gölgelendirici bu satırı emissive sayar) |
| I | x 12–15, y 8–15 | ayrılmış (gelecek temalar, etkinlik paletleri) |

Kurallar:
- Reçeteler renk yazmaz, `palette("grass", 2)` gibi kimlik yazar; derleyici UV'ye çevirir. HEX değeri reçetede geçerse stil doğrulayıcı hata verir.
- Oyuncunun boyadığı kanallar (1–3 `colorChannel`) köşe verisinde kanal numarası olarak durur; renk örnek başına öznitelikten okunur (`docs/37` §3.4). Atlas değişmeden sınırsız yeniden renklendirme.
- Tema değişimi yalnızca D bölgesini yeniden yazar (48 piksel güncelleme); doğa varlıkları D'ye, oyuncu yapıları A'ya bakar. Böylece tema oyuncunun boyadığı renkleri bozmaz.
- Atlas dosyası kaynakta yoktur; `content/style/palette.json` dosyasından derlemede üretilir.

### 3.3 Işık ve gölge

| Öğe | Kural |
|---|---|
| Ana ışık | Tek yönlü güneş/ay. Varsayılan yön: azimut 315° (kameranın sol arkasından), yükseklik 50°. Gölge her zaman sağ öne düşer; kamera döndükçe ışık dünyaya sabittir |
| Ortam | Yarımküre ışığı: gök rengi (üst) + zemin rengi (alt). Ortam/güneş oranı gündüz 0.55 |
| Gölge rengi | Gölge siyah değil; Gök D4 tonuna %35 kayar |
| Gölge haritası | Profile göre: leke gölge / 1 kaskad 1024 / 1 kaskad 2048 (`docs/37`). Kaskad ada sınır kutusuna sığdırılır; yumuşatma PCF 3x3 |
| Temas lekesi | Küçük nesneler ve tüm karakterler: taban altında yumuşak elips leke (örneklenmiş dörtgen), opaklık 0.28, yarıçap = ayak izi x 0.6. Leke gölge profilinde tek gölge budur |
| Ortam kapanması | Gerçek zamanlı SSAO yok. Pişirmede köşe başına kapanma hesaplanır (yaratım ve chunk birleşik mesh), güç 0.35 |
| Kenar ışığı | Gölgelendiricide görüş açısına bağlı 0.12 güçte aydınlatma, renk = tonun D1 değeri |
| Gece ışıkları | Işık veren nesneler gerçek ışık kaynağı değildir: ışıklı palet hücresi + zeminde sahte ışık lekesi (toplamalı dörtgen). Eşzamanlı leke sınırı `docs/37` |
| Post | Renk eğrisi (LUT, 16x16x16), vinyet 0.18, isteğe bağlı tilt-shift (yalnız foto modu ve amiral profil). Bloom, SSAO, SSR, hareket bulanıklığı yok |

### 3.4 Gün evreleri

40 dakikalık döngü (K16). Evreler arası geçiş 45 sn doğrusal karışım (ışık yönü, renkler, LUT ağırlığı). Gök Kadranı ile evre seçilince aynı geçiş 2 sn'de oynar.

| Evre | Süre (`docs/08` §3.12) | Güneş yüksekliği / azimut | Güneş rengi | Gök üst / ufuk | Ortam zemin | Sis | Güneş gücü | Işıklı nesneler |
|---|---|---|---|---|---|---|---|---|
| Gün doğumu `dawn` | 5 dk | 18° / 100° | #FFD7B0 | #BFD9F2 / #FFE2CF | #E8D9C8 | #FFE9DA | 0.85 | sönerken (30 sn'de tek tek) |
| Gündüz `day` | 18 dk | 50° / 315° | #FFF6E6 | #9CCBF5 / #E3F2FB | #DCE8D2 | #EAF4FB | 1.00 | kapalı |
| Gün batımı `dusk` | 5 dk | 14° / 250° | #FFB78F | #8FA6E0 / #FFC9A8 | #E3C9BE | #FFD6C2 | 0.80 | yanarken (tek tek, "Vay!" anı 8) |
| Gece `night` | 12 dk | 38° / 320° (ay) | #BFD0FF | #2E3A6B / #5A5C99 | #4B4F73 | #4A4F80 | 0.45 | açık |

Gece kuralı: oyun her zaman oynanabilir kalır. Gece LUT'u parlaklığı en çok %35 düşürür; yerleştirme hayaleti, seçim halkası ve arayüz gece eğrisinden etkilenmez. Gecede dünya nesnelerinin en koyu pikseli sRGB 40'ın altına inemez (doğrulayıcı referans sahnede ölçer).

Hava (yağmur, kar, sis) evre tablosunu çarpanla değiştirir: güneş gücü x 0.7, doygunluk x 0.85, sis yoğunluğu x 2. Ayrıntı `docs/08`, `docs/17`.

### 3.5 Oran tablosu

1 hücre = 1 m = 16 alt-birim (K8). Tüm değerler stil doğrulayıcının `proportions` kuralında aralık olarak durur.

| Öğe | Ölçü | Tolerans |
|---|---|---|
| Karakter boyu | 1.20 m (2.5 kafa) | sabit |
| Karakter kafa yüksekliği | 0.48 m | sabit |
| Karakter omuz genişliği | 0.46 m | sabit |
| Çocuk NPC boyu | 0.95 m (2.2 kafa) | sabit |
| Kapı (açıklık) | 1.60 m yükseklik, 0.80 m genişlik | +/- 0.10 |
| Kat yüksekliği | 2.00 m | +/- 0.20 |
| Duvar kalınlığı | 0.25 m | 0.20–0.30 |
| Pencere alt kotu | 0.70 m | +/- 0.10 |
| Oturma yüksekliği | 0.35 m | +/- 0.05 |
| Masa yüksekliği | 0.55 m | +/- 0.05 |
| Tezgah yüksekliği | 0.65 m | +/- 0.05 |
| Çit | 0.55 m | 0.45–0.70 |
| Sokak lambası | 1.90 m | 1.60–2.20 |
| Küçük ağaç / büyük ağaç | 1.8 m / 3.6 m | 1.4–2.4 / 3.0–4.5 |
| Çalı | 0.6 m | 0.4–0.9 |
| Kedi / köpek / tavşan omuz yüksekliği | 0.30 / 0.40 / 0.25 m | +/- 0.05 |
| Bina L1 tavan yüksekliği | en çok 3.0 m | — |
| Bina L5 tavan yüksekliği | en çok 7.0 m | — |
| En küçük tutulabilir nesne | 0.25 m kenarlı sınır kutusu | alt sınır |
| Tombulluk | ince uzuvlar gerçek orana göre x 1.15 | 1.10–1.25 |
| Kafa-gövde vurgusu (hayvan) | kafa, gövde hacminin en az %45'i | alt sınır |

Siluet kuralı: bir binanın her seviyesinin siluet alanı bir öncekinden en az %20 büyük veya çatı hattı farklı olmalıdır (plan §3.4 "siluet değişir"); `docs/11` içerik kuralı, burada ölçümü tanımlanır: ön görünüş ikili maskesinde IoU <= 0.80.

### 3.6 Pah ve yuvarlaklık

| Aile | Yarıçap | Kullanım |
|---|---|---|
| P1 | 0.04 m | küçük nesne kenarı, kağıt kenarı (alt sınır; plan "min 4 cm") |
| P2 | 0.08 m | mobilya, yapı parçası, karakter aksesuarı |
| P3 | 0.16 m | bina gövdesi, büyük blok, kaya |
| P4 | 0.32 m | çok büyük kütle, arazi kenarı, ada kıyısı |

- Seçim kuralı: `r = en yakın aile değeri( clamp( kısa kenar x 0.18, 0.04, 0.32 ) )`.
- Ölçeklenen ilkel parçalarda (FREE sınıfı) pah yarıçapı ölçekle büyümez; reçete yeniden değerlendirilir, yarıçap aileden seçilir.
- Pah dilim sayısı: LOD0 = 3, LOD1 = 1 (tek eğik yüz), imposter = 0.
- Silindir ve küre çevre dilimi: LOD0 çap < 0.5 m ise 10, değilse 16; LOD1 = 8.
- İç köşe (girinti) yarıçapı dış köşenin yarısıdır.
- Oyuncunun "köşe yuvarlaklığı" tutamacı (plan §4.11) yalnızca P1–P4 ve "tam yuvarlak" adımlarını gezer.

### 3.7 Stil doğrulayıcı (ölçülebilir kurallar)

`pnpm content:build` adım 5'te ve Geo Studio'da çalışır. Seviye: H = derlemeyi kırar, U = uyarı (temas sayfasında işaretlenir).

| Kod | Kural | Ölçüm | Eşik | Seviye |
|---|---|---|---|---|
| S01 | Palet dışı renk yok | her köşenin UV'si geçerli atlas hücresinde | %100 | H |
| S02 | Reçetede ham HEX yok | kaynak taraması | 0 | H |
| S03 | Ton ailesi sayısı | nesnedeki farklı ton (oyuncu kanalları hariç) | <= 3 (bina <= 4) | H |
| S04 | Doygunluk tavanı | atlas üretiminde HSV S | <= 0.65 (etkileşimli <= 0.73) | H |
| S05 | Min pah | pah atanmamış dışbükey kenar uzunluğu / toplam | 0 | H |
| S06 | Pah ailesi | kullanılan yarıçap P1–P4 kümesinde | %100 | H |
| S07 | Min kalınlık | en ince kesit | >= 0.06 m (kağıt sınıfı >= 0.03) | H |
| S08 | Oran tablosu | §3.5 aralıkları (etiketli ölçüler) | aralıkta | H |
| S09 | Üçgen bütçesi | LOD0 üçgen sayısı | küçük <= 300, orta <= 800, büyük <= 2.000, bina <= 6.000 | H |
| S10 | LOD1 oranı | LOD1 / LOD0 üçgen | <= 0.40 | H |
| S11 | Siluet okunurluğu | 64 px ikili maskede dolu alan / sınır kutusu | 0.25–0.85 | U |
| S12 | Pivot | taban merkez, y = 0 | kesin | H |
| S13 | Ayak izi uyumu | mesh tabanı bildirilen ayak izinin içinde | taşma <= 1 alt-birim | H |
| S14 | Eş düzlemli yüz | aynı düzlemde örtüşen iki yüz | 0 | H |
| S15 | Dejenere üçgen / NaN | alan < 1e-6 veya sonlu olmayan değer | 0 | H |
| S16 | Normal tutarlılığı | içe bakan yüz | 0 | H |
| S17 | Asimetri sınırı | organik sapma | boyut <= %4, eğim <= 3° | U |
| S18 | Etkileşimli bant | `interactionPoints` doluysa B bandı kullanımı | zorunlu | H |
| S19 | Işıklı alan | emissive hücreye bakan yüzey / toplam yüzey | <= %12 | U |
| S20 | Seviye siluet farkı | ardışık bina seviyeleri ön maskesi IoU | <= 0.80 | H |
| S21 | Gece okunurluğu | referans gece sahnesinde en koyu nesne pikseli | >= sRGB 40 | U |
| S22 | Malzeme sınıfı | pürüzlülük izinli aralıkta | sınıfa göre | H |
| S23 | İkon-model eşliği | nesne ikonu güncel mesh hash'inden üretilmiş | eşit | H |

İnsan kapısı: her yeni reçete ailesi için otomatik temas sayfası (8 açı x 2 evre x siluet) üretilir; G2'de ürün sahibi ilk 20 nesneyi onaylar. Onaylanan sayfalar görsel regresyon referansı olur (piksel farkı > %2 -> inceleme).

### 3.8 İkon sistemi: üç aile

| Aile | Ne için | Nasıl üretilir | Çıktı | Örnek |
|---|---|---|---|---|
| 1. Nesne ikonu | eşya, malzeme, bina, kıyafet, hayvan, para birimi, parça | gerçek modelin sabit ışık/açıyla render'ı (`tools/thumb-baker`) | 256 px PNG atlas (128 ve 64 px alt ölçek) | bank, odun, Sikke |
| 2. Eylem ikonu | fiiller, araçlar, gezinme, ayar, kategori | `tools/icon-forge` şekil reçetesi | SVG + animasyon tanımı | döndür, çoğalt, Kur |
| 3. Durum piktogramı | bir şeyin neden/ne durumda olduğu | icon-forge, 2–4 şekilli döngülü sahne | SVG + döngü tanımı; dünyada dörtgene basılır | INTERSECTING, kilitli, yeni |

Aile 1 render kuralı: kamera eğimi 35°, yaw 35° (nesnenin ön-sol üstü), ortografik, nesne kareye %82 sığdırılır, ışık §3.3 gündüz değerleri, şeffaf zemin, altta temas lekesi, 2 px krem dış hale. Para birimi ve malzeme ikonları da gerçek 3B modelin render'ıdır (Sikke = kalın kil madeni para, İlham = parlayan damla, İnci = açık istiridye içinde inci). Renk varyantı çalışma zamanında tonlanmaz; oyuncu rengi değişince küçük resim yeniden pişirilir ve önbelleğe alınır (`docs/38`).

Seçim kuralı: kavram bir **şey** ise aile 1, bir **iş** ise aile 2, bir **hal** ise aile 3. Aile 2 ikonunun içinde nesne gerekiyorsa gerçek render değil, o nesnenin **motifi** (§3.9 motif tablosu) kullanılır.

### 3.9 Eylem ikonu çizim grameri

**Izgara (birim = ızgaranın 1/48'i):**

| Bölge | Ölçü | Kural |
|---|---|---|
| Tuval | 48 x 48 | ikonun sınır kutusu |
| Güvenli alan | 40 x 40 (4 birim kenar payı) | hiçbir şekil dışına çıkamaz (animasyon sırasında tuval sınırına kadar çıkabilir) |
| Anahtar biçimler | daire çap 36, kare 32 x 32, yatay 40 x 28, dikey 28 x 40 | ana kütle bunlardan birine oturur; optik ağırlık eşitlenir |
| Hizalama | tüm koordinat ve boyutlar 1 birimin katı; merkezler 0.5 birime oturabilir | 24 px'te bulanıklık olmaz |
| Optik merkez | kütle ağırlık merkezi tuval merkezinden en çok 1.5 birim sapar | düğme içinde kayık durmaz |

**12 temel şekil (başka şekil yok; kod adı reçetede kullanılır):**

| # | Şekil | Kod | Parametreler | Tipik rol |
|---|---|---|---|---|
| 1 | Yuvarlak kutu | `rbox` | genişlik, yükseklik, köşe yarıçapı | blok, kağıt, panel, gövde |
| 2 | Kapsül | `capsule` | uzunluk, kalınlık, açı | çizgi, kol, sap, çubuk |
| 3 | Daire | `disc` | çap | baş, nokta, düğme, güneş |
| 4 | Halka | `ring` | dış çap, kalınlık | çember, mercek, hedef |
| 5 | Yay | `arc` | yarıçap, açı aralığı, kalınlık (uçlar yuvarlak) | dönüş, gülüş, dalga halkası |
| 6 | Damla | `drop` | yükseklik, genişlik, açı | su, alev, iğne, konum |
| 7 | Ok | `arrow` | gövde uzunluğu, kalınlık, baş genişliği, eğrilik | yön, hareket |
| 8 | Kama | `wedge` | taban, yükseklik, köşe yarıçapı (yuvarlak üçgen) | çatı, dağ, ok başı, oynat |
| 9 | Yaprak | `leaf` | uzunluk, genişlik, açı (iki yaydan mercek) | yaprak, göz, tüy, kanat |
| 10 | Çiçek | `burst` | lob sayısı 4–8, dış çap, iç çap (yuvarlak loblu) | parıltı, çiçek, dişli, yıldız |
| 11 | Dalga | `wave` | uzunluk, genlik, dönem, kalınlık | su, ses, kumaş, rüzgar |
| 12 | Kubbe | `dome` | çap, kesme oranı (kesik daire) | tepe, şapka, kase, gövde |

**Birleştirme işlemleri:** üst üste koyma (z sırası), maskeyle kırpma (bir şekil diğerinin içinde kalır), boşluk açma (şekil çevresinde 2 birim krem aralık bırakarak "önde" hissi), tekrar (doğrusal/dairesel dizi). Boolean birleştirme ile yeni serbest biçim üretmek yasak.

**Çizgi, dolgu, kenar ışığı:**

| Kural | Değer |
|---|---|
| Dolgu | her şekil iki ton: ana ton (palet D2) + gölge ton (D3). Gölge, şeklin alt %35'ini kaplar ve ayrım çizgisi yataydan 12° eğiktir (ışık sol üstten) |
| Kenar ışığı | şeklin sol üst iç kenarında D1 tonunda 1.5 birim kalınlıkta yay; çevrenin %25–30'u; uçları yuvarlak |
| Çizgi kalınlığı | tek kalınlık: 4 birim (`capsule`, `arc`, `ring`, `arrow` gövdesi, `wave`). Uçlar ve birleşimler yuvarlak. İkinci kalınlık yok |
| Dış kontur | yok. Ayrım ton farkı ve 2 birim boşlukla sağlanır |
| En küçük ayrıntı | 3 birim (24 px'te 1.5 px). Daha küçük ayrıntı 24 px render'ında otomatik gizlenir (`minSize` alanı) |
| Şekiller arası en az boşluk | 2 birim |
| Şekil sayısı | ikon başına 2–7 şekil; 7'den fazla ise reçete reddedilir |
| Renk | ikon başına en çok 2 ton ailesi + `ui.ink` + `ui.paper`. Birincil nesne kil tonunda ya da kavramın doğal rengindedir; yön/hareket bildiren ok her zaman `ui.accent` |
| Yön | eylem soldan sağa akar (RTL dilde aynalama kuralı: `docs/45` §3.9). Işık her zaman sol üstten; aynalanan ikonlarda ışık aynalanmaz |
| Yasak | harf, rakam, noktalama, el işareti ile anlam (başparmak vb.), kültüre özgü sembol (kalp dahil; favori için `icon.act.favorite` yıldız çiçeği kullanılır), gradyan, saydamlık (durum dışı), eğik perspektif |

**Köşe yarıçapı ailesi (ikon):** 2, 4, 8, 12 birim ve "tam yuvarlak". `rbox` kısa kenarına göre seçilir: <= 8 birim -> 2; <= 16 -> 4; <= 28 -> 8; daha büyük -> 12. `wedge` köşesi her zaman 2 veya 4.

**Ortak motifler (sözlükte adıyla anılır; her biri sabit reçetedir):**

| Motif | Reçete |
|---|---|
| Blok | `rbox` 20 x 20, köşe 4, kil tonu, iki ton + kenar ışığı. Oyunun "yapı parçası" simgesi |
| Küçük blok | `rbox` 12 x 12, köşe 2 |
| Figür | `disc` çap 12 (baş, ten tonu nötr: kil D1) + altında `dome` çap 18, kesme 0.55 (gövde, mercan). Yüz yok |
| El | `rbox` 12 x 12 köşe 4 (avuç) + üstünde `capsule` 14 x 6 dik (işaret parmağı) + yanda `capsule` 8 x 5 (başparmak); krem dolgu, `ui.ink_soft` gölge. Öğretici parmak hayaletiyle aynı |
| Kağıt | `rbox` 26 x 32, köşe 4, `ui.paper` + çakıl gölge |
| Ada | `dome` çap 36, kesme 0.35, ters (alt kütle, kil) + üstünde `rbox` 36 x 8 köşe 4 (çim) |
| Ev | `rbox` 24 x 18 köşe 4 (gövde, kil D1) + üstünde `wedge` taban 30, yükseklik 14 (çatı, mercan) + `rbox` 6 x 9 köşe 2 (kapı) |
| Kutu | `rbox` 28 x 20 köşe 4 (oyuncak kutusu, kayısı) + üstünde `rbox` 32 x 6 köşe 2 (kapak) |
| Parıltı | `burst` 4 lob, dış çap 10, iç çap 3, bal tonu |
| Hareket izi | 2–3 `capsule` 6 x 2, hareket yönünün tersine dizili, `ui.ink_soft` |

### 3.10 Onay, iptal ve kültürden bağımsız semboller

Plan §5.4: onay/iptal renk + şekil + hareket üçlüsüyle verilir.

| Kavram | Renk | Düğme biçimi | İç şekil | Hareket | Konum |
|---|---|---|---|---|---|
| Onay | `signal.valid` | daire, çap 64 dp | kısa + uzun iki `capsule` (köşeli çengel) | baş sallar gibi dikey iki kez zıplar; yeterli kaynak varsa 2 sn'de bir hafif zıplama | okuma yönünün sonunda (LTR: sağ) |
| İptal | `ui.ink_soft` zemin, `signal.block` iç şekil | yuvarlak kare, 48 dp | çapraz iki `capsule` | yatay iki kez sallanır | okuma yönünün başında (LTR: sol) |

Onay her zaman iptalden büyüktür. Onay "uyuyor" durumunda (eksik kaynak) doygunluk %60 düşer, 4° yana yatar ve hareket etmez.

### 3.11 Animasyonlu ikon kuralları

Her eylem ikonu bir durum makinesidir. İlk kare her zaman statik ikonun kendisidir; animasyon oynamasa da ikon tamdır.

| Durum | Tetikleyici | Davranış | Süre |
|---|---|---|---|
| `idle` | varsayılan | statik | — |
| `press` | parmak indi | tüm ikon 0.92'ye ezilir (squash), bırakınca esnek geri döner | 80 ms iniş, 220 ms dönüş |
| `act` | dokunuş tamamlandı | ikon eylemi bir kez canlandırır (döndür döner, çoğalt ikinci şekli çıkarır) | 300–600 ms |
| `hold` | 350 ms basılı tutma | eylem döngüde oynar + düğmenin üstünde 96 dp önizleme balonunda büyütülmüş sürüm; sesli yönlendirme açıksa kavramın adı söylenir (`docs/34`) | döngü 1.2 sn |
| `attention` | sistem öneriyor (öğretici, yeterli kaynak) | 2 sn'de bir 6 birim zıplama + yumuşak iniş | 400 ms |
| `sleep` | kullanılamaz | doygunluk -%60, 4° eğik, hareketsiz; dokununca "neden" piktogramı (eksik/kilitli) çıkar | — |
| `on` / `off` | açma-kapama düğmeleri | iki statik poz arası 200 ms geçiş; "açık" pozda ikon dolu ve vurgulu, "kapalı"da kontursuz soluk + üzerinden geçen çapraz `capsule` yok (çapraz çizgi yalnız "kapalı ses" gibi kurulu kavramlarda) | 200 ms |

Kurallar:
- Animasyon yalnızca şekil parametrelerini ve dönüşümleri (konum, dönüş, ölçek, opaklık) değiştirir; yeni şekil türü ekleyemez. Aynı anda hareket eden şekil sayısı <= 4.
- Eğriler: giriş "esnek bitiş" (aşım %8), çıkış kübik yumuşak. Süre sınırı: `act` <= 600 ms; hiçbir ikon animasyonu girdiyi bloke etmez.
- Animasyon ikonun anlamını **gösterir**, süslemez: kavramda hareket yoksa (ör. kategori) `act` yalnızca 1 zıplamadır.
- Azaltılmış hareket ayarında (`docs/44`): `press` opaklık değişimi olur; `act` iki kare arası çapraz geçiştir (başlangıç ve bitiş pozu); `attention` zıplamaz, vurgu halkası belirir; `hold` önizleme balonu statik iki kare gösterir.
- Çalışma zamanı: SVG düğümleri + Web Animations; kare başına JS yok. Ekranda aynı anda canlanan ikon <= 6 (`docs/37` DOM bütçesi).
- Yanıp sönme: hiçbir ikon saniyede 2'den hızlı yanıp sönmez.

### 3.12 Durum piktogramları

Durum piktogramı bir **sahnedir**: 2–4 şekil, 1.2–2.0 sn döngü. Dünyada nesnenin üstünde 72 dp dörtgen olarak veya arayüzde 32–48 dp rozet olarak durur. Dünyadaki piktogramın 2 birim krem dış halesi ve arkasında `ui.paper` dairesi vardır (her zeminde okunur). Her durumun sesi ve titreşim deseni `docs/34` §3.7 ile eşlenir.

**Yerleştirme doğrulayıcının 10 durumu** (plan §4.3; hayalet rengi + zemin işareti + piktogram birlikte):

| Durum | Hayalet rengi | Zemin işareti | Piktogram sahnesi (şekiller ve döngü) |
|---|---|---|---|
| VALID | `signal.valid` | taban ışıması (yumuşak halka) | Piktogram yok; nesne 1 kez "oturur": 0.94'e ezilip döner, tabanda `ring` genişleyip söner |
| WARNING (yol daralıyor) | `signal.warn` | dar geçit hücreleri noktalı | İki Blok arasında Figür; bloklar 2 birim yaklaşır, Figür omuzlarını kısar (`dome` genişliği azalır), sonra açılır. Döngü 1.6 sn |
| WARNING (bütçe %90) | `signal.warn` | — | Kutu motifi, içine üstten Küçük blok düşer; kutunun dolgu çizgisi (`rbox` maskeli) ağza kadar yükselmiş ve kapak 2 birim titrer. Döngü 1.6 sn |
| OVERLAPPING | `signal.warn` | çakışan alan noktalı | `disc` (nane) ile `rbox` (bal) yarı yarıya iç içe; kesişim bölgesi açık tonda; ikisi 2 birim yaklaşıp uzaklaşır. Döngü 1.8 sn |
| INTERSECTING | `signal.block` | çakışan hacim çapraz taralı | İki Blok karşıdan gelir, ortada çarpışır (ikisi de 0.85'e ezilir), aralarında 3 `capsule` çarpma izi belirir, geri sekerler. Döngü 1.4 sn |
| OCCUPIED | `signal.block` | dolu hücreler taralı | Zemin karesi (`rbox` 28 x 8) üstünde oturan Blok; üstten ikinci Blok iner, ilkine değip yukarı geri zıplar. Döngü 1.4 sn |
| RESERVED | `signal.block` | ayrılmış hücre çevresinde çit | Üç dik `capsule` (kazık) + iki yatay `capsule` (tahta) = çit; arkasında noktalı kare zemin; çit sol-sağ 1 birim sallanır. Döngü 2.0 sn |
| BLOCKED | `signal.block` | kapıdan nesneye kesik çizgi | Ev motifi (kapısı görünür) + kapının önünde Blok + Figür kapıya yürür, Blok'a çarpar, geri adım atar; kapı ile Figür arası kesik `capsule` yolu yanıp söner. Döngü 1.8 sn |
| OUTSIDE_ISLAND | `signal.block` | ada sınır çizgisi parlar | Ada motifinin kenarı + kenarın dışında Blok; Blok'un altında zemin yok, çevresinde iki `wave` (sis) sürüklenir; Blok kenara doğru itilince geri kayar. Döngü 1.8 sn |
| FLOATING | `signal.float` | nesnenin izdüşümü halka | Blok havada; altından zemin çizgisine (`capsule` 28 x 4) uzanan 3 parçalı kesik dikey çizgi; Blok 2 birim aşağı yukarı süzülür. Yanında düzeltme düğmesi `icon.fix.drop` |
| UNSUPPORTED | `signal.float` | kopuk bağlantı noktasında yanıp sönen nokta | Zeminde Blok + yanında 3 birim boşlukla ikinci Blok (mor); aradaki boşlukta `disc` çap 5 yanıp söner (1.5 Hz); ikinci Blok hafif titrer. Düzeltme düğmeleri `icon.fix.support`, `icon.fix.drop` |

Renk körü güvencesi: kırmızı durumlar hareket yönüyle (çarpma, geri sekme), mor durumlar dikey süzülmeyle, sarı durumlar yaklaşıp uzaklaşmayla ayrışır; gri tonlamada da üç grup ayırt edilir. Zemin işaretleri: taralı (kırmızı), noktalı (sarı), kesik çizgi (mor), düz ışıma (yeşil).

**Genel durum piktogramları** sözlükte `icon.st.*` kimlikleriyle (§3.14 M grubu) tanımlıdır.

### 3.13 İkon kalite kapıları

Bir ikon aşağıdakilerin tümünü geçmeden sözlüğe `approved` olarak giremez.

| Kapı | Yöntem | Eşik | Otomatik mi |
|---|---|---|---|
| Q1 Okunabilirlik render'ı | 24, 32, 48, 64 px'te raster; 24 px'te `minSize` altı ayrıntı gizlenir | 24 px'te ana kütle alanı tuvalin >= %30'u; en ince görünen çizgi >= 1.5 px | evet |
| Q2 Siluet testi | tek renk dolgu ikili maske; sözlükteki diğer ikonların siluetleriyle karşılaştır | en yakın komşuyla siluet IoU <= 0.70 (kütle merkezleri hizalanmış, 32 x 32) | evet |
| Q3 Ayırt edilebilirlik matrisi | her ikon çifti için benzerlik = 0.6 x siluet IoU + 0.4 x (1 - yönelim histogramı mesafesi); aynalanmış sürümle de ölçülür | tüm çiftlerde <= 0.62; **aynı ekranda birlikte görünen** çiftlerde (`coOccurs` listesi) <= 0.50 | evet |
| Q4 Renk körü | protanopi, döteranopi, tritanopi simülasyonu + gri tonlama | ikon içi iki ana ton arası CIEDE2000 >= 15; durum renk çiftleri >= 20; gri tonlamada Q3 yeniden geçer | evet |
| Q5 Zemin | krem, kağıt, koyu tema, gündüz dünyası, gece dünyası üzerinde render | ikon-zemin karşıtlığı >= 3:1 (ana kütle) | evet |
| Q6 Gramer | §3.9 kuralları: şekil sayısı, ızgara hizası, köşe ailesi, tek çizgi kalınlığı, yasak şekil | 0 ihlal | evet |
| Q7 Sözlük tutarlılığı | bir kavram = bir ikon; bir ikon = bir kavram; kullanılmayan/tanımsız kimlik | 0 ihlal | evet |
| Q8 Animasyon | ilk kare = statik ikon; süre ve hareketli şekil sınırı; azaltılmış hareket karşılığı var | 0 ihlal | evet |
| Q9 Yasak karakter | kaynak, içerik ve dil dosyalarında emoji/sembol Unicode aralığı | 0 | evet (lint) |
| Q10 Çocuk tanıma testi | aşağıdaki protokol | 5 çocuktan >= 4 doğru | insan |
| Q11 Ürün sahibi onayı | temas sayfası (4 boyut x 5 zemin x animasyon şeridi) | onay | insan |

**Çocuk tanıma testi protokolü (Q10):**

1. Katılımcı: 4–6 yaş, okuma bilmeyen, oyunu daha önce görmemiş 5 çocuk; ebeveyn yanında. Oturum en çok 15 dakika, en çok 20 ikon. Kişisel veri kaydedilmez; yalnızca yaş (yıl) ve yanıt kodu.
2. Ortam: gerçek cihazda test derlemesi (`empty` dil paketi, sesli yönlendirme kapalı). İkon gerçek bağlamında gösterilir (araç çubuğu, halka menü), tek başına kart olarak değil.
3. İki soru türü:
   - **Tahmin:** "Buna basınca ne olur?" Çocuk sözle anlatır veya elle gösterir.
   - **Bulma:** "Bunu döndürmek istiyorum, hangisine basarsın?" (4–6 ikon arasından seçer.)
4. Gözlemci ipucu vermez, düzeltmez; yanıtı kodlar: D (doğru), Y (yakın: doğru aileden ama farklı eylem), H (hatalı), B (boş). Tereddüt süresi > 5 sn ayrıca not edilir.
5. Önce statik ikon sorulur; yanıt H/B ise çocuk ikona dokunur, `act` animasyonu oynar ve soru yinelenir. Statikte geçen "A", animasyonla geçen "B" sınıfıdır.
6. Geçme: tahmin veya bulma sorusunda 5 çocuktan >= 4 D. Çekirdek ikonlar (sözlükte `core: true`, yaklaşık 40 adet) A sınıfında geçmek zorundadır; diğerleri B ile geçebilir.
7. Kalan ikon yeniden tasarlanır ve **farklı** 5 çocukla yeniden sınanır (öğrenme etkisi). İki turda geçemeyen kavram için ikon değil akış sorgulanır (kavram 4 yaşa uygun mu, araç Serbest/Usta kademesine mi alınmalı).
8. Kademe muafiyeti: yalnız Usta Yapı kademesinde görünen ikonlar (`tier: master`) 7–10 yaş 5 çocuk + 3 yetişkinle aynı protokolle sınanır.
9. Kayıt: `docs/50` test günlüğüne ikon kimliği, reçete sürümü, tur, sonuç dağılımı işlenir; sözlükteki `childTest` alanı güncellenir.

### 3.14 İkon sözlüğü (1.0)

Kurallar:
- Her satır tek kavram, tek ikon. Kimlik biçimi `icon.alan.isim`. Kimlik asla yeniden kullanılmaz.
- "Aile" sütunu: 1 = nesne render'ı, 2 = eylem ikonu, 3 = durum piktogramı.
- Reçetelerde şekil adları §3.9'daki 12 şekil ve motiflerdir. "Ok" her zaman `ui.accent` rengindedir.
- Animasyon sütunu `act` durumunu tarif eder; `hold` aynı hareketin döngüsüdür.
- Çekirdek ikonlar (Ç) 64 dp düğmede kullanılır ve Q10'u A sınıfında geçmelidir.
- Makine hali: `content/icons/lexicon.json` (§4.3). Bu tablo ile dosya arasındaki fark doğrulayıcı hatasıdır.

**A. Ana gezinme ve HUD**

| # | Kimlik | Kavram | Aile | Şekil reçetesi | Animasyon |
|---|---|---|---|---|---|
| 1 | `icon.nav.build` (Ç) | Kur | 2 | Ada motifi üstünde Blok; Blok'un üstünde havada Küçük blok | Küçük blok aşağı iner, Blok'a "pıt" diye oturur (ezilme 0.9) |
| 2 | `icon.nav.me` (Ç) | Ben | 2 | Figür, tuvali dolduracak büyüklükte (baş çap 16, gövde çap 28); başın üstünde `dome` saç | Figür el sallar: gövde yanından `capsule` kol çıkıp iki kez sallanır |
| 3 | `icon.nav.book` (Ç) | Defter (Ada Defteri) | 2 | İki `rbox` 17 x 28 yan yana, ortada 2 birim sırt boşluğu (açık defter, kağıt tonu); sol sayfada Parıltı, sağ sayfada `leaf` | Sağ sayfa sola doğru çevrilir (genişliği 0'a inip açılır) |
| 4 | `icon.nav.world` (Ç) | Dünya | 2 | Üç küçük Ada motifi (çap 14) üçgen dizilişte; aralarında iki `wave` | Adalar sırayla hafifçe yükselip iner (dalga gibi) |
| 5 | `icon.hud.photo` (Ç) | Foto modu | 2 | `rbox` 36 x 26 köşe 8 (gövde, gök tonu) + ortada `ring` çap 18 + içinde `disc` çap 8 (mercek) + sol üstte `rbox` 8 x 4 (deklanşör) | Mercek 0.8'e kapanıp açılır, tuval 80 ms krem parlar |
| 6 | `icon.hud.profile` | Profil menüsü | 2 | `ring` çap 38 içinde Figür'ün baş ve omuz kesiti (maskeyle kırpılmış) | Halka bir kez 1.08'e genişler |
| 7 | `icon.hud.quest` (Ç) | Görev balonu | 2 | `rbox` 36 x 28 köşe 12 (balon, kağıt) + sol altta `wedge` kuyruk + içinde `ring` ilerleme halkası (hedef resmi çalışma zamanında içine konur) | Balon şişip iner; ilerleme `arc`'ı dolar |
| 8 | `icon.hud.level` (Ç) | Ada Seviyesi | 2 | Ada motifi + üstünde `capsule` direk ve `wedge` bayrak (mercan); altında 3 `disc` basamak noktası | Bayrak dalgalanır (`wedge` ucu 2 birim oynar) |
| 9 | `icon.hud.cp` | Canlılık Puanı | 2 | `leaf` çifti (filiz) bir `capsule` saptan çıkar + tepede Parıltı | Yapraklar açılır (açı 20° -> 45°), Parıltı döner |
| 10 | `icon.hud.detail_budget` | Detay Puanı göstergesi | 2 | Kutu motifi; içinde dolum seviyesini gösteren maskeli `rbox` (çimen; %90'da bal) | Dolum çizgisi yeni değere akar |
| 11 | `icon.nav.shop` | Mağaza (ebeveyn alanı) | 2 | `rbox` 32 x 20 tezgah + üstünde üç `dome` tente dilimi (mercan/kağıt dönüşümlü) | Tente dilimleri sırayla kabarır |
| 12 | `icon.nav.settings` | Ayarlar | 2 | `burst` 8 lob, dış çap 34, iç çap 22 (dişli, çakıl) + ortada `disc` çap 10 boşluk | Dişli 45° döner |
| 13 | `icon.nav.parent_gate` | Ebeveyn kapısı | 2 | Büyük Figür (baş 12) + yanında küçük Figür (baş 8); önlerinde `rbox` 40 x 6 kapı eşiği | Büyük Figür öne bir adım atar, küçük yerinde kalır |
| 14 | `icon.nav.back` | Geri (önceki ekran) | 2 | Tek Ok, sola bakan, düz gövde 22, baş 14 | Ok 4 birim sola kayıp döner |
| 15 | `icon.nav.close` | Paneli kapat | 2 | `rbox` 32 x 20 köşe 8 (alt sayfa, kağıt) + üstünde aşağı bakan kısa Ok | Sayfa 6 birim aşağı kayar |
| 16 | `icon.nav.island_home` | Adaya dön | 2 | Ada motifi + üstünde Ev motifinin küçük hali (genişlik 16) | Ev hafif zıplar |
| 17 | `icon.nav.workshop_editor` (Ç) | Yaratım Editörüne gir | 2 | `rbox` 36 x 8 tezgah + üstünde Blok ve ona yaslı `capsule` saplı `rbox` çekiç başı | Çekiç Blok'a bir kez vurur, Parıltı çıkar |

**B. Temel eylemler**

| # | Kimlik | Kavram | Aile | Şekil reçetesi | Animasyon |
|---|---|---|---|---|---|
| 18 | `icon.act.confirm` (Ç) | Onay | 2 | `signal.valid` `disc` çap 40 + içinde kısa `capsule` (10) ve uzun `capsule` (20) köşede birleşik, kağıt tonu | Dikey iki kez zıplar (baş sallama) |
| 19 | `icon.act.cancel` (Ç) | İptal | 2 | `rbox` 36 x 36 köşe 12 (`ui.line`) + içinde çapraz iki `capsule` 22 (`signal.block`) | Yatay iki kez sallanır |
| 20 | `icon.act.undo` (Ç) | Geri al | 2 | `arc` yarıçap 14, 270° (saat yönünün tersine açılan) + ucunda sola-aşağı bakan ok başı `wedge`; ortada Küçük blok | Yay geriye sarılır, Küçük blok 4 birim sola kayar |
| 21 | `icon.act.redo` (Ç) | Yinele | 2 | #20'nin aynası (yay saat yönünde, ok başı sağda) + ortada Küçük blok | Yay ileri sarılır, Küçük blok sağa kayar |
| 22 | `icon.act.delete` (Ç) | Sil | 2 | Üç parçaya ayrılmış Blok (üç Küçük blok, aralarında 3 birim boşluk) + altında `wave` toz bulutu | Parçalar dışa dağılıp küçülür, söner |
| 23 | `icon.act.stash` (Ç) | Sakla (envantere al) | 2 | Kutu motifi (kapak açık, 30° eğik) + üstünde Blok + aşağı bakan kısa Ok | Blok kutuya iner, kapak kapanır |
| 24 | `icon.act.recycle_bin` | Geri Dönüşüm Kutusu | 2 | `rbox` 24 x 26 köşe 4 (sepet, çakıl) üstte geniş ağız `rbox` 30 x 5 + gövdede üç dik `capsule` oluk + içinden taşan Küçük blok köşesi | Sepet sallanır, Küçük blok yukarı bakar |
| 25 | `icon.act.restore` | Geri getir (kutudan) | 2 | #24 sepeti + içinden yukarı çıkan Blok + yukarı bakan Ok | Blok sepetten çıkıp sağa konar |
| 26 | `icon.act.what_is_this` | Bu nedir (basılı tut ipucu) | 2 | El motifi + parmak ucunda iki eşmerkezli `arc` (dalga halkası) | Halkalar genişleyip söner |
| 27 | `icon.act.more` | Daha fazla araç | 2 | Üç `disc` çap 8 yatay dizili (kil, mercan, nane) | Noktalar sırayla zıplar |
| 28 | `icon.act.search` | Ara | 2 | `ring` çap 24 kalınlık 4 + sağ alta 45° `capsule` sap 14 | Büyüteç küçük bir daire çizer |
| 29 | `icon.act.filter` | Süz | 2 | Üç yatay `capsule` (40, 28, 16) alt alta, ortalı (huni) | Üstten `disc` düşer, çizgilerden süzülüp küçülür |
| 30 | `icon.act.favorite` (Ç) | Favori | 2 | `burst` 5 lob, dış çap 36, iç çap 18 (yıldız çiçeği, bal) | Açıkken dolu; dokununca 1.2'ye büyüyüp oturur, 3 Parıltı saçar |
| 31 | `icon.act.recent` | Son kullanılan | 2 | Üç Blok arka arkaya kademeli (en arkadaki soluk, öndeki dolu) + sola kıvrılan kısa `arc` | Bloklar öne doğru sıra değiştirir |
| 32 | `icon.act.share` | Dışa paylaş (ebeveyn kapılı) | 2 | Kağıt motifi (içinde Ada motifi küçük) + sağ üste doğru çıkan Ok | Kağıt sağ üste 6 birim uçar |
| 33 | `icon.act.snapshot_backup` | Anlık yedek al | 2 | Ada motifi + arkasında aynı adanın soluk ikinci kopyası (4 birim kaymış) | Kopya adadan ayrılıp arkaya yerleşir |
| 34 | `icon.act.export` | Adamı dışa aktar | 2 | Ada motifi küçük, Kutu motifinin içinde + kutudan dışarı sağa Ok | Kutu sağa kayar |
| 35 | `icon.act.import` | İçe aktar | 2 | Kutu motifi + soldan kutuya giren Ok + kutu üstünde Ada motifi küçük | Ada kutudan yükselir |
| 36 | `icon.act.play_preview` | Önizle / oynat | 2 | `wedge` sağa bakan, taban 26, köşe 4 (mercan) | Kama sağa 3 birim itilip döner |
| 37 | `icon.act.skip` | Atla (öğretici, animasyon) | 2 | İki `wedge` sağa bakan art arda + sağda dik `capsule` | Kamalar sağa kayar |
| 38 | `icon.act.repeat_help` | Tekrar göster | 2 | El motifi + çevresinde 300° `arc` ve ok başı | Yay bir tur döner |

**C. Yerleştirme ve düzenleme araçları**

| # | Kimlik | Kavram | Aile | Şekil reçetesi | Animasyon |
|---|---|---|---|---|---|
| 39 | `icon.edit.move` (Ç) | Taşı | 2 | Blok + dört yöne bakan dört kısa ok başı (`wedge`), Blok'tan 3 birim açıkta | Blok sağa 5 birim kayıp döner |
| 40 | `icon.edit.rotate` (Ç) | Döndür | 2 | Blok + çevresinde 250° `arc` yarıçap 19, ucunda ok başı | Blok ve yay birlikte 90° döner |
| 41 | `icon.edit.scale` | Ölçekle | 2 | Küçük blok sol altta + aynı köşeden büyüyen Blok'un soluk konturu + köşegen çift başlı Ok | Küçük blok büyüyüp Blok olur, geri iner |
| 42 | `icon.edit.duplicate` (Ç) | Çoğalt | 2 | Blok + arkasında 6 birim sağ üste kaymış ikinci Blok (D1 tonunda) | İkinci Blok birincinin içinden çıkıp yerine kayar |
| 43 | `icon.edit.mirror` | Aynala | 2 | Ortada dik kesik `capsule` dizisi (ayna ekseni) + solda `wedge` (sola bakan) + sağda aynası (soluk) | Sol kama eksen üzerinden çevrilir |
| 44 | `icon.edit.group` | Grupla | 2 | İki Küçük blok + bir `disc` yan yana; çevrelerinde köşeleri yuvarlak kesik `rbox` çerçeve 38 x 30 | Üç şekil birbirine yaklaşır, çerçeve kapanır |
| 45 | `icon.edit.ungroup` | Grubu çöz | 2 | #44 çerçevesi iki parçaya ayrılmış (ortada 6 birim boşluk) + şekiller dışa kaymış | Şekiller dışa açılır |
| 46 | `icon.edit.lasso` | Kementle çoklu seç | 2 | Kesik çizgili kapalı `ring` benzeri halka (8 `capsule` parça) içinde iki Küçük blok + halkadan sarkan `capsule` ip ucu | Halka çizilerek kapanır |
| 47 | `icon.edit.add_select` | Seçime ekle | 2 | Küçük blok + yanında ikinci Küçük blok + ikisini saran `ring` parçaları; ikinci bloğun üstünde iki çapraz olmayan dik-yatay `capsule` (artı biçimi) | İkinci blok halkaya girer |
| 48 | `icon.edit.align` | Hizala | 2 | Solda dik `capsule` 36 (hiza çizgisi, `ui.ink_soft`) + ona yaslı üç yatay `rbox` (28, 18, 22 uzunlukta) | Bloklar sola kayıp çizgiye oturur |
| 49 | `icon.edit.distribute` | Eşit dağıt | 2 | Üç Küçük blok yatay; aralarında iki eşit çift başlı kısa Ok | Ortadaki blok merkeze kayar |
| 50 | `icon.edit.height` (Ç) | Yükseklik | 2 | Blok + altında `rbox` 30 x 4 zemin + solda dikey çift başlı Ok | Blok 6 birim yükselip iner |
| 51 | `icon.edit.layer` | Yerleşim katmanı | 2 | Üç `rbox` 30 x 8 köşe 4 üst üste kademeli (çim, halı, nesne tonları) | Ortadaki levha dışarı kayıp üste geçer |
| 52 | `icon.edit.copy` | Kopyala | 2 | Blok + üstünde El motifi (tutan) + Blok'un soluk izi yerde | El Blok'un kopyasını kaldırır |
| 53 | `icon.edit.paste` | Yapıştır | 2 | El motifi + altında Blok + aşağı bakan kısa Ok + yerde noktalı kare | El Blok'u kareye bırakır |
| 54 | `icon.edit.color` (Ç) | Renk | 2 | `drop` yükseklik 30 (mercan) + altında üç `disc` çap 8 (nane, bal, gök) | Damla düşer, noktalar sırayla parlar |
| 55 | `icon.edit.pattern` | Desen | 2 | `rbox` 32 x 32 köşe 8, dörde bölünmüş: çizgili (`capsule`ler), puanlı (`disc`ler), kareli, dalgalı (`wave`) | Bölmeler sırayla vurgulanır |
| 56 | `icon.edit.surface` | Kaplama (Sanat Stüdyosu) | 2 | Blok + üstünden yarıya kadar çekilmiş `rbox` örtü (farklı ton), ucu kıvrık `arc` | Örtü Blok'u tamamen kaplar |
| 57 | `icon.edit.eyedropper` | Damlalık | 2 | 45° `capsule` tüp 26 x 8 + ucunda `wedge` uç + üstte `disc` lastik; ucun altında `drop` küçük | Damla tüpe çekilir, tüp o renge boyanır |
| 58 | `icon.edit.lock` | Kilitle | 2 | `rbox` 24 x 18 köşe 4 (gövde, bal) + üstünde `arc` 180° yarıçap 8 (kulp) + gövdede `disc` çap 5 | Kulp aşağı inip kapanır |
| 59 | `icon.edit.hide` | Gizle / göster | 2 | `leaf` 36 x 20 yatay (göz) + ortada `disc` çap 10; kapalı pozda `leaf` yerine aşağı bakan `arc` | Göz kapanır/açılır |
| 60 | `icon.edit.symmetry` | Simetri modu | 2 | Ortada dik düz `capsule` 36 + iki yanında aynı anda beliren birer Küçük blok (eşit uzaklık) | İki blok aynı anda eksenden dışa kayar |
| 61 | `icon.edit.radial_symmetry` | Dairesel simetri | 2 | Ortada `disc` çap 6 + çevresinde 6 Küçük blok dairesel dizili (çap 30) | Bloklar sırayla belirir |
| 62 | `icon.edit.array` | Dizi çoğalt | 2 | Dört Küçük blok yatay eşit aralıklı, soldan sağa solan ton + altında sağa Ok | Bloklar soldan sağa sırayla çıkar |
| 63 | `icon.edit.path_array` | Yol boyunca çoğalt | 2 | `wave` 40 uzunluk (yol, `ui.ink_soft`) + üzerinde eşit aralıklı dört `disc` çap 7 | Noktalar yol boyunca kayar |
| 64 | `icon.edit.guides` | Kılavuz çizgileri | 2 | Bir dik, bir yatay kesik `capsule` dizisi kesişir + kesişimde Küçük blok köşesi | Çizgiler bloğa doğru kayıp hizalanır |
| 65 | `icon.edit.magnet` (Ç) | Mıknatıs (snap) | 2 | `arc` 180° yarıçap 14 kalınlık 8 (at nalı, mercan) uçlarında iki `rbox` 8 x 6 (çakıl) + uçların önünde Küçük blok | Küçük blok mıknatısa çekilip yapışır |
| 66 | `icon.edit.grid` | Izgara adımı | 2 | 3 x 3 `disc` çap 4 nokta ızgarası + bir noktaya oturmuş Küçük blok | Blok komşu noktaya atlar |
| 67 | `icon.edit.angle_snap` | Açı adımı | 2 | Köşede birleşen iki `capsule` (yatay ve 45°) + aralarında `arc` | Eğik kapsül 45° -> 90° adımlar |
| 68 | `icon.edit.nudge` | Hassas itme | 2 | Blok + sağında tek kısa ok başı + Blok'un soluk izi 2 birim solda | Blok 2 birim sağa kayar |
| 69 | `icon.edit.line_place` | Çizgi-sürükle yerleştir | 2 | El motifi + arkasında bıraktığı dört Küçük blok (çit/yol dizisi) | El sağa kayar, bloklar sırayla belirir |
| 70 | `icon.edit.template` | Şablonlar | 2 | Kağıt motifi + üzerinde kesik çizgili Blok konturu | Kontur dolarak Blok olur |
| 71 | `icon.edit.save_plan` | Plan olarak kaydet | 2 | Kağıt motifi (gök D1) + üzerinde Ev motifinin yalnız çizgi hali (`capsule`lerle) + köşede `leaf` kıvrık | Çizgiler sırayla çizilir |
| 72 | `icon.edit.finish` (Ç) | Bitir (pişir) | 2 | Üç Küçük blok (farklı ton) birleşik yığın + çevresinde `ring` + tepede Parıltı | Bloklar tek tona kaynaşır, halka kapanır |
| 73 | `icon.edit.name_emblem` | Adlandır / amblem | 2 | `rbox` 36 x 16 köşe 4 (plaka, kil) + içinde üç `disc` çap 8 yuva (amblem yerleri) + iki köşede `disc` çap 3 çivi | Yuvalar sırayla dolar |
| 74 | `icon.edit.open_modify` | Aç ve değiştir | 2 | Ev motifi çatısı 6 birim yukarı kalkmış + arada iki Küçük blok görünür | Çatı kalkar, bloklar ayrışır |
| 75 | `icon.edit.module` | Modül (iç içe yaratım) | 2 | Blok içinde Küçük blok (iç içe, 3 birim pay) + Küçük blok içinde `disc` | İçten dışa sırayla büyür |
| 76 | `icon.edit.section` | Kat kesiti | 2 | Üç `rbox` 30 x 8 üst üste (katlar); en üstteki soluk ve yukarı 5 birim kalkık + yanda dikey Ok | Üst kat yükselip solar |
| 77 | `icon.edit.scale_ref` | Ölçek referansı | 2 | Figür + yanında aynı boyda kesik dik `capsule` ve onun yanında Blok | Figür Blok'un yanına yürür |
| 78 | `icon.edit.health` | Yaratım Sağlığı | 2 | Blok yığını (2 Küçük blok) + üstünde `leaf` çifti (yeşil; sarıda tek yaprak) | Yaprak açılır |
| 79 | `icon.edit.free_atelier` | Serbest Atölye | 2 | Kutu motifi kapağı tam açık + içinden saçılan Küçük blok, `disc`, `wedge` | Şekiller kutudan fırlar |
| 80 | `icon.edit.inspiration_card` | İlham kartı | 2 | Kağıt motifi 15° eğik + içinde üç amblem yuvası (`disc`, `wedge`, `leaf`) | Kart döner, yuvalar değişir |
| 81 | `icon.fix.drop` (Ç) | Yere indir | 2 | Blok havada + altında `rbox` 30 x 4 zemin + aşağı bakan Ok | Blok süzülerek zemine iner |
| 82 | `icon.fix.support` | Destek ekle | 2 | Blok havada + altında dik `capsule` 8 x 16 (direk, kil) + zemin `rbox` | Direk zeminden yükselip Blok'a değer |
| 83 | `icon.fix.nearest` | En yakın geçerli yere kaydır | 2 | Soluk Blok (taralı zeminde) + sağında yeşil zemin karesi + aradaki kavisli Ok | Blok yay çizerek yeşil kareye atlar |
| 84 | `icon.fix.flatten` | Zemini düzle | 2 | Basamaklı iki `rbox` (eğri zemin) + üstünde yatay `capsule` mala | Basamaklar tek seviyeye iner |

**D. Yapı kademeleri, şekil tutamaçları, Canlandır, Resim Tahtası**

| # | Kimlik | Kavram | Aile | Şekil reçetesi | Animasyon |
|---|---|---|---|---|---|
| 85 | `icon.tier.easy` (Ç) | Kolay Yapı | 2 | İki büyük Blok üst üste; üsttekinin altında ve alttakinin üstünde iki `disc` çıkıntı (takma dişi) | Üst Blok oturur, "pıt" |
| 86 | `icon.tier.free` | Serbest Yapı | 2 | Blok 20° eğik + yanında `disc` + üstünde `wedge`; serbest yerleşmiş | Şekiller hafifçe farklı yönlere kayar |
| 87 | `icon.tier.master` | Usta Yapı | 2 | #86 kompozisyonu + altında `capsule` cetvel (üstünde 5 kısa `capsule` çentik) + köşede `arc` açıölçer | Cetvel kayar, çentikler parlar |
| 88 | `icon.shape.stretch` | Uzat | 2 | `rbox` 16 x 12 + sağında aynı yükseklikte soluk uzantı + iki uçta dışa bakan ok başları | Kutu 16 -> 30 uzar |
| 89 | `icon.shape.thin` | İncelt | 2 | `rbox` 30 x 18 + üst ve altta içe bakan iki ok başı | Yükseklik 18 -> 8 incelir |
| 90 | `icon.shape.bend` | Eğ / kavis ver | 2 | Düz `capsule` 32 (soluk) + üstünde aynı uzunlukta `arc` | Düz çubuk yaya bükülür |
| 91 | `icon.shape.round` | Köşe yuvarlaklığı | 2 | `rbox` 28 x 28 köşe 2; sağ üst köşesinde büyüyen `arc` yarıçap 12 ve `disc` tutamaç | Köşe yarıçapı 2 -> 12 büyür |
| 92 | `icon.shape.roof_pitch` | Çatı eğimi | 2 | `rbox` 30 x 10 gövde + üstünde `wedge` (alçak) + tepede `disc` tutamaç ve dikey çift başlı Ok | Kama yüksekliği 8 -> 18 değişir |
| 93 | `icon.shape.arch_span` | Kemer açıklığı | 2 | `arc` 180° yarıçap 12 kalınlık 6 (kemer, kil) iki `rbox` ayak üstünde + yatay çift başlı Ok | Ayaklar açılır, yay genişler |
| 94 | `icon.shape.steps` | Basamak sayısı | 2 | Üç kademeli `rbox` merdiven + sağ üstte soluk dördüncü basamak | Dördüncü basamak belirir |
| 95 | `icon.anim.animate` | Canlandır | 2 | Blok + çevresinde iki Hareket izi + üstünde `burst` 6 lob küçük (kurma anahtarı başı) `capsule` sapla | Anahtar döner, Blok zıplar |
| 96 | `icon.anim.spin` | Dön | 2 | `burst` 4 lob, dış çap 30 (fırıldak; dönüşümlü mercan/nane) + ortada `disc` | Fırıldak tam tur döner |
| 97 | `icon.anim.swing` | Sallan | 2 | Tepede yatay `capsule` + ondan sarkan iki dik `capsule` ip + ipte `rbox` 18 x 6 oturak | Oturak sarkaç gibi sallanır |
| 98 | `icon.anim.bounce` | Zıpla | 2 | `disc` çap 18 (top, mercan) + altında `rbox` 28 x 4 zemin + topun altında `arc` iz | Top zıplar, yere değince ezilir |
| 99 | `icon.anim.blink` | Yanıp sön | 2 | `disc` çap 18 (bal) + çevresinde 6 kısa `capsule` ışın | Işınlar ve disk 1 Hz'de söner/yanar |
| 100 | `icon.anim.sound` | Ses çıkar | 2 | `dome` çap 22 (çan, bal) + altında `disc` çap 5 tokmak + iki yanda `arc` ses halkaları | Çan sallanır, halkalar yayılır |
| 101 | `icon.anim.toggle` | Dokununca aç/kapa | 2 | `rbox` 22 x 28 kapı çerçevesi + içinde menteşeden açılmış `rbox` kanat (daralmış) + El motifi küçük | Kanat açılıp kapanır |
| 102 | `icon.anim.particles` | Parçacık saç | 2 | Küçük blok altta + üstünde yelpaze dizili 5 `disc` (farklı boy, farklı ton) | Noktalar yukarı saçılıp söner |
| 103 | `icon.paint.board` | Resim Tahtası | 2 | `rbox` 34 x 28 köşe 4 (tahta, kağıt) + altında iki eğik `capsule` sehpa ayağı + tahtada `wave` fırça izi | Fırça izi çizilir |
| 104 | `icon.paint.brush` | Fırça | 2 | 45° `capsule` sap 20 x 5 (kil) + ucunda `drop` kıl (mercan) | Fırça kısa bir iz bırakır |
| 105 | `icon.paint.eraser` | Silgi | 2 | 30° eğik `rbox` 24 x 14 köşe 4, iki renkli (leylak/kağıt) + altında solan `capsule` iz | Silgi izi siler |
| 106 | `icon.paint.fill` | Doldur | 2 | Eğik `rbox` 20 x 18 kova + ağzından akan `drop` + altta yayılan `dome` leke | Leke büyür |
| 107 | `icon.paint.stamp` | Damga | 2 | `capsule` sap dik + `rbox` 22 x 8 damga tabanı + altında `burst` 5 lob iz | Damga iner, iz kalır |

**E. Arazi ve ada**

| # | Kimlik | Kavram | Aile | Şekil reçetesi | Animasyon |
|---|---|---|---|---|---|
| 108 | `icon.terrain.paint` | Zemin boya | 2 | `rbox` 36 x 10 zemin, yarısı çim yarısı kum tonu + üstünde `capsule` saplı `rbox` rulo | Rulo kayar, ton yayılır |
| 109 | `icon.terrain.raise` | Yükselt | 2 | İki kademeli `rbox` zemin + yüksek kademenin üstünde yukarı Ok | Kademe 6 birim yükselir |
| 110 | `icon.terrain.lower` | Alçalt | 2 | #109 zemini + alçak kademenin üstünde aşağı Ok | Kademe 6 birim iner |
| 111 | `icon.terrain.water` | Su | 2 | `rbox` zemin ortasında çukur (maskeyle) + içinde iki `wave` (lagün) | Dalgalar kayar |
| 112 | `icon.terrain.plant_brush` | Bitki fırçası | 2 | `capsule` sap + ucunda üç `leaf` demeti + zeminde iki küçük `burst` çiçek | Fırça geçer, çiçekler açar |
| 113 | `icon.zone.tag` | Bölge etiketle | 2 | Zeminde kesik çizgili `rbox` 34 x 20 alan + köşesinde `capsule` direk ve `rbox` 12 x 8 flama | Alan çizilir, flama dikilir |
| 114 | `icon.parcel.open` (Ç) | Parsel aç | 2 | Ada motifi + sağında aynı boyda kesik çizgili boş kare + üstünde iki `wave` sis | Sis çekilir, kare çimle dolar |
| 115 | `icon.parcel.discovery` | Keşif işareti | 3 | Sis `wave`leri arasında `wedge` kaya + üstünde Parıltı | Parıltı yanıp söner (1 Hz) |
| 116 | `icon.theme.island` | Ada teması | 2 | Ada motifi dikey ikiye bölünmüş: sol çim + `dome` ağaç, sağ kar tonu + `wedge` çam | Bölme çizgisi sağa-sola kayar |
| 117 | `icon.time.dial` | Gök Kadranı | 2 | `ring` çap 38 (kadran) dört çeyrekte: `disc` güneş, `dome` ufuk güneşi, `arc` hilal, `dome` ufuk + ortada `capsule` ibre | İbre çeyrek tur döner |
| 118 | `icon.time.weather` | Hava | 2 | `dome` üçlüsü birleşik bulut (kağıt) + altında üç eğik `drop` | Damlalar düşer |
| 119 | `icon.travel.balloon` | Keşif Balonu | 2 | `disc` çap 26 balon (mercan/kağıt dilimli) + altında iki `capsule` ip + `rbox` 10 x 8 sepet | Balon 4 birim yükselip salınır |

**F. Kamera ve foto modu**

| # | Kimlik | Kavram | Aile | Şekil reçetesi | Animasyon |
|---|---|---|---|---|---|
| 120 | `icon.cam.zoom_in` (Ç) | Yakınlaş | 2 | #28 büyüteci + merceğin içinde büyüyen Küçük blok | Blok 1.0 -> 1.5 büyür |
| 121 | `icon.cam.zoom_out` (Ç) | Uzaklaş | 2 | Büyüteç + merceğin içinde küçülmüş Ada motifi | Ada 1.0 -> 0.6 küçülür |
| 122 | `icon.cam.turn` (Ç) | Kamerayı çevir (sol/sağ yön varyantı) | 2 | Ada motifi + altında yatay elips izlenimi veren `arc` 200° ve ucunda ok başı | Ada yay yönünde 45° döner gibi kayar |
| 123 | `icon.cam.tilt` | Eğim | 2 | Ada motifi + sağında dikey `arc` 90° çift başlı | Ada basıklaşıp yükselir (yükseklik ölçeği) |
| 124 | `icon.cam.reset` | Kamerayı sıfırla (pusula) | 2 | `ring` çap 36 + içinde iki `wedge` zıt yönlü iğne (mercan/çakıl) | İğne sallanıp yukarıda durur |
| 125 | `icon.cam.overview` | Genel bakış | 2 | Ada motifi küçük + çevresinde dört köşe `arc` parçası (çerçeve köşeleri) | Köşeler içe kapanıp adaya oturur |
| 126 | `icon.cam.focus` | Seçileni odakla | 2 | `ring` çap 30 + dört kısa `capsule` nişan çentiği + ortada Küçük blok | Halka daralıp bloğa oturur |
| 127 | `icon.photo.shutter` (Ç) | Çek | 2 | `ring` çap 40 kalınlık 4 + içinde `disc` çap 26 (kağıt) | Disk 0.85'e ezilir, tuval parlar |
| 128 | `icon.photo.hide_ui` | Arayüzü gizle | 2 | `rbox` 28 x 38 köşe 8 (telefon çerçevesi) + içinde soluk iki `capsule` ve `disc` (arayüz öğeleri) | Öğeler sönüp kaybolur |
| 129 | `icon.photo.pose` | Poz | 2 | Figür, bir kolu yukarı `capsule`, diğeri belde `arc` | Figür iki poz arasında geçer |
| 130 | `icon.photo.emote` | Duygu hareketi | 2 | Figür başı büyük (`disc` çap 22) + iki `disc` göz + `arc` gülüş + üstte Parıltı | Gülüş açılır, baş zıplar |
| 131 | `icon.photo.filter` | Filtre | 2 | Üç `disc` çap 20 üst üste binen üçgen diziliş (mercan, bal, gök; kesişimler açık ton) | Diskler dönerek yer değiştirir |
| 132 | `icon.photo.frame` | Çerçeve | 2 | `rbox` 36 x 30 köşe 4 kalın kenar (kil) içi boş + içte Ada motifi küçük | Çerçeve kenarı kalınlaşır/incelir |
| 133 | `icon.photo.caption` | Başlık yazısı | 2 | #132 çerçevesi küçük + altında iki yatay `capsule` (24 ve 16 uzunluk, `ui.ink_soft`) | Kapsüller soldan sağa çizilir |
| 134 | `icon.photo.watermark` | Filigran | 2 | Çerçeve + sağ alt köşede küçük Ada motifi damgası (soluk) | Damga belirip solar |
| 135 | `icon.photo.ratio` | Çıktı oranı | 2 | İç içe iki `rbox`: dik 20 x 34 ve yatay 34 x 20 (konturları kesişir) | Dik ve yatay sırayla vurgulanır |
| 136 | `icon.photo.light` | Işık / saat seçimi | 2 | `disc` çap 16 güneş + 8 `capsule` ışın + altında `dome` ufuk | Güneş ufka iner, ışınlar kısalır |
| 137 | `icon.photo.tilt_shift` | Derinlik (minyatür) | 2 | Üç yatay bant: üst ve alt `rbox` soluk/bulanık ton, orta bant net + ortada Ev motifi küçük | Net bant yukarı-aşağı kayar |
| 138 | `icon.photo.orbit` | Yörünge kamera | 2 | Ada motifi + çevresinde tam `ring` elips izlenimi (iki `arc`) + üzerinde `disc` çap 6 kamera noktası | Nokta yörüngede döner |
| 139 | `icon.photo.fov` | Görüş açısı | 2 | Solda `disc` çap 8 + ondan açılan iki `capsule` (V) + arada `arc` | V açısı daralıp genişler |
| 140 | `icon.photo.card` | Paylaşım kartı | 2 | Kağıt motifi + üst yarıda Ada motifi + alt yarıda `capsule` başlık + köşede Parıltı | Kart dikleşir, Parıltı döner |

**G. Karakter, gardırop, eğilimler, hayvanlar**

| # | Kimlik | Kavram | Aile | Şekil reçetesi | Animasyon |
|---|---|---|---|---|---|
| 141 | `icon.slot.hair` (Ç) | Saç | 2 | Baş `disc` çap 26 + üstünde taşan `dome` saç kütlesi ve yan `leaf` perçem | Saç kabarıp iner |
| 142 | `icon.slot.facial_hair` | Sakal / bıyık | 2 | Baş `disc` alt yarısı + altında `dome` ters sakal + üstünde iki `leaf` bıyık | Bıyık uçları kıvrılır |
| 143 | `icon.slot.brow` | Kaş | 2 | İki `arc` kaş (kalın) + altlarında iki `disc` göz noktası | Kaşlar kalkıp iner |
| 144 | `icon.slot.eyes` | Göz | 2 | İki `disc` çap 12 (`ui.ink`) + her birinde `disc` çap 4 parlama | Gözler kırpar |
| 145 | `icon.slot.face_detail` | Yüz detayı | 2 | Baş `disc` + iki yanakta `disc` çap 7 pembe + burun üstünde üç `disc` çap 2 çil | Yanaklar parlar |
| 146 | `icon.slot.skin` | Ten | 2 | Baş `disc` çap 22 + altında dört `disc` çap 8 ten tonu dizisi | Baş sırayla tonlara boyanır |
| 147 | `icon.slot.top` (Ç) | Üst | 2 | `rbox` 22 x 22 gövde + iki yana 30° açılı `rbox` 10 x 8 kollar + üstte `arc` yaka | Kollar kalkıp iner |
| 148 | `icon.slot.jacket` | Ceket | 2 | #147 biçimi daha uzun + ortada dik `capsule` ayrım ve iki `wedge` yaka | Önü açılıp kapanır |
| 149 | `icon.slot.bottom` | Alt | 2 | `rbox` 24 x 8 bel + altında iki dik `rbox` 10 x 22 paça | Paçalar adımlar |
| 150 | `icon.slot.shoes` | Ayakkabı | 2 | `rbox` 16 x 10 + öne `dome` burun + altta `capsule` taban; arkasında soluk ikinci tek | Ayakkabı yere vurur |
| 151 | `icon.slot.hat` (Ç) | Şapka | 2 | `dome` çap 24 tepe + altında `capsule` 38 x 5 siper + `rbox` şerit | Şapka havaya atılıp konar |
| 152 | `icon.slot.glasses` | Gözlük | 2 | İki `ring` çap 15 + arada `arc` köprü + yanlarda kısa `capsule` sap | Gözlük burna iner |
| 153 | `icon.slot.earring` | Küpe | 2 | `leaf` kulak yan görünüş + altında `ring` çap 8 + `drop` sarkıt | Küpe sallanır |
| 154 | `icon.slot.necklace` | Kolye | 2 | `arc` 200° yarıçap 15 aşağı sarkan zincir + ucunda `drop` taş | Taş sallanır |
| 155 | `icon.slot.wrist` | Bilezik / saat | 2 | `ring` çap 26 kalınlık 5 (bant) + üstünde `rbox` 12 x 12 köşe 4 yüz (ibresiz, içinde `disc`) | Bant döner |
| 156 | `icon.slot.bag` | Çanta | 2 | `rbox` 26 x 20 köşe 8 + üstünde `arc` sap + önde `rbox` 12 x 6 kapak | Kapak açılır |
| 157 | `icon.slot.mask` | Maske | 2 | `leaf` 36 x 18 yatay + içinde iki `leaf` göz deliği + yanlarda `capsule` ip | Maske yüze yaklaşır |
| 158 | `icon.slot.back` | Sırt | 2 | İki `leaf` kanat simetrik + ortada `capsule` | Kanatlar çırpar |
| 159 | `icon.slot.effect` | Efekt | 2 | Figür küçük + çevresinde dairesel üç Parıltı | Parıltılar yörüngede döner |
| 160 | `icon.me.wardrobe` | Gardırop / kayıtlı kıyafetler | 2 | `arc` askı kancası + `wedge` askı gövdesi (geniş, basık) + altında #147 üst soluk | Askı sallanır |
| 161 | `icon.me.affinities` | Eğilimler | 2 | Figür başı + çevresinde yarım daire dizili beş `disc` rozet (farklı ton) | Rozetler sırayla parlar |
| 162 | `icon.me.pets` | Hayvanlar | 2 | `disc` baş + iki `wedge` kulak + iki `disc` göz + `dome` burun (genel hayvan yüzü; tür değil) | Kulaklar oynar |
| 163 | `icon.aff.curious` | Eğilim: meraklı | 2 | Büyüteç (#28) + merceğin içinde `disc` göz | Büyüteç sağa-sola bakar |
| 164 | `icon.aff.creative` | Eğilim: yaratıcı | 2 | `dome` ampul camı + altında `rbox` duy + içinde Parıltı | Parıltı yanar |
| 165 | `icon.aff.sporty` | Eğilim: sportif | 2 | `disc` top çap 24 + üzerinde iki `arc` dikiş + altta Hareket izi | Top zıplar |
| 166 | `icon.aff.musical` | Eğilim: müzikal | 2 | `disc` çap 12 nota başı + dik `capsule` sap + `leaf` bayrak; yanında ikinci küçük nota | Notalar sırayla yükselir |
| 167 | `icon.aff.explorer` | Eğilim: kaşif | 2 | Pusula (#124) küçük + arkasında `wedge` dağ | İğne döner |
| 168 | `icon.aff.collector` | Eğilim: koleksiyoncu | 2 | `rbox` 36 x 26 raf çerçevesi + içinde 3 farklı şekil (`disc`, `wedge`, `leaf`) yuvalarda | Boş yuva dolar |
| 169 | `icon.aff.builder` | Eğilim: inşaatçı | 2 | Üç Küçük blok piramit + yanında çekiç (`capsule` + `rbox`) | Tepedeki blok oturur |
| 170 | `icon.aff.gourmet` | Eğilim: gurme | 2 | `dome` ters kase + üstünde üç `wave` buhar + yanında `capsule` kaşık | Buhar yükselir |
| 171 | `icon.aff.scientist` | Eğilim: bilimci | 2 | `wedge` şişe gövdesi (geniş taban) + `rbox` boyun + içinde dolum maskesi (nane) + iki `disc` kabarcık | Kabarcıklar yükselir |
| 172 | `icon.aff.artist` | Eğilim: sanatçı | 2 | `dome` palet (yanında `disc` delik) + üzerinde üç `disc` boya + Fırça (#104) küçük | Fırça bir boyaya dokunur |

**H. Katalog kategorileri ve süzgeçler**

| # | Kimlik | Kavram | Aile | Şekil reçetesi | Animasyon |
|---|---|---|---|---|---|
| 173 | `icon.cat.buildings` (Ç) | Binalar | 2 | Ev motifi, tuvali dolduracak boyda + kapının yanında `rbox` pencere | Çatı zıplar |
| 174 | `icon.cat.parts` (Ç) | Yapı parçaları | 2 | Blok + `disc` çap 14 + `wedge` üçlüsü, üçgen dizilişte | Üçü sırayla zıplar |
| 175 | `icon.cat.furniture` | Mobilya | 2 | `rbox` 30 x 8 oturak + arkada `rbox` 30 x 14 sırtlık + iki `capsule` ayak | Oturak esner |
| 176 | `icon.cat.decor` | Dekor | 2 | `dome` ters saksı (kil) + içinden çıkan `leaf` çifti + yanında Parıltı | Yapraklar sallanır |
| 177 | `icon.cat.plants` | Bitkiler ve ağaçlar | 2 | `capsule` gövde (kil) + üstünde üç `disc` birleşik taç (çimen) | Taç sallanır |
| 178 | `icon.cat.lights` | Işıklar | 2 | Dik `capsule` direk + tepede `dome` şapka + altında `disc` ışık (bal) + zeminde soluk `dome` ışık lekesi | Işık yanar |
| 179 | `icon.cat.paths_fences` | Yol ve çit | 2 | Alt yarıda üç `rbox` 10 x 8 taş yol dizisi + üst yarıda üç kazıklı çit | Taşlar sırayla belirir |
| 180 | `icon.cat.my_creations` (Ç) | Yaratımlarım | 2 | Birleşik üç şekilli yığın (#72'deki) + altında plaka (#73 küçük) | Plaka çakılır (2 birim iner) |
| 181 | `icon.cat.plans` | Planlarım | 2 | Üst üste kademeli iki Kağıt motifi, öndekinde Ev çizgi hali | Arkadaki kağıt öne geçer |
| 182 | `icon.cat.materials` | Malzemeler | 2 | Üç istif: `capsule` kütük (kil), `rbox` taş (çakıl), `leaf` lif (filiz) | İstifler sırayla zıplar |
| 183 | `icon.filter.color` | Renge göre | 2 | Dört `disc` çap 12, 2 x 2 (mercan, bal, nane, gök) | Diskler sırayla büyür |
| 184 | `icon.filter.size` | Boyuta göre | 2 | Aynı taban çizgisinde küçük, orta, büyük üç Blok silueti | Soldan sağa sırayla zıplar |
| 185 | `icon.filter.owned` | Sahip olunan | 2 | Kutu motifi kapalı + önünde küçük onay çengeli (iki `capsule`, yeşil) | Çengel çizilir |
| 186 | `icon.filter.theme` | Temaya göre | 2 | Üç `dome` tepe yan yana, farklı ton (çimen, kar tonu çakıl D1, bal kum) | Tepeler sırayla yükselir |

**I. Ekonomi, ilerleme, binalar**

| # | Kimlik | Kavram | Aile | Şekil reçetesi | Animasyon |
|---|---|---|---|---|---|
| 187 | `icon.cur.sikke` (Ç) | Sikke | 1 | Model render'ı: kalın kil madeni para (bal tonu), yüzünde kabartma ada silueti | Arayüzde kazanınca kenarı etrafında döner |
| 188 | `icon.cur.ilham` (Ç) | İlham | 1 | Model render'ı: içinden ışık veren damla biçimli taş (lavanta, ışıklı çekirdek) | Çekirdek nabız gibi parlar |
| 189 | `icon.cur.inci` | İnci | 1 | Model render'ı: yarı açık istiridye içinde inci (kağıt tonu, leylak yansıma) | Kabuk açılır |
| 190 | `icon.cur.event_token` | Etkinlik jetonu | 1 | Model render'ı: etkinlik paketinin tanımladığı jeton modeli (yuvarlak, ortası delik) | Döner |
| 191 | `icon.res.*` (10 adet) | Malzemeler: odun, taş, lif, metal, kristal, kil, tahta, tuğla, kumaş, cam | 1 | Her biri kendi 3B modelinin render'ı (kütük istifi, taş yığını, lif demeti, külçe, kristal kümesi, kil topağı, kalas, tuğla dizisi, kumaş topu, cam levha) | Toplanınca zıplar |
| 192 | `icon.prog.research` | Araştırma | 2 | Defter (#3 küçük) + üstünde yükselen üç `disc` dallanma (ağaç: bir kök, iki dal; `capsule` bağlantılar) | Dallar sırayla uzar |
| 193 | `icon.prog.recipe` | Tarif | 2 | Kağıt motifi + içinde `disc` + `rbox` + sağa Ok + Blok (girdiler -> çıktı, küçük) | Girdiler Ok'tan geçip Blok olur |
| 194 | `icon.prog.craft` (Ç) | Zanaat (yap) | 2 | Çekiç (`capsule` sap + `rbox` baş, 35° eğik) + altında Blok + yanında Parıltı | Çekiç vurur, Parıltı çıkar |
| 195 | `icon.prog.upgrade` (Ç) | Yükselt | 2 | Ev motifi küçük + arkasında daha büyük, soluk Ev silueti + yukarı Ok | Küçük ev büyüyüp kat atar |
| 196 | `icon.prog.specialize` | Uzmanlaşma seçimi | 2 | Altta tek `capsule` gövde, yukarıda ikiye ayrılan iki `capsule` dal; her dalın ucunda farklı şekil (`disc`, `wedge`) | Dallar sırayla parlar |
| 197 | `icon.prog.skin` | Bina kaplaması | 2 | Ev motifi dikey ikiye bölünmüş, iki yarı farklı ton ve farklı çatı (`wedge` / `dome`) | Bölme çizgisi kayar |
| 198 | `icon.prog.storage` | Depo kapasitesi | 2 | Üç Kutu motifi istifi (2 altta, 1 üstte) + yanında dolum çubuğu `capsule` | Çubuk dolar |
| 199 | `icon.prog.gather` (Ç) | Topla | 2 | El motifi (avuç yukarı, 180° çevrilmiş) + üstünde düşen `disc` ve `leaf` | Şekiller avuca düşer |
| 200 | `icon.prog.sell` | Sat (Pazar) | 2 | Küçük blok + sağa Ok + `disc` para (bal) | Blok sağa kayıp paraya dönüşür |
| 201 | `icon.prog.buy_store` | Satın al (ebeveyn alanı) | 2 | Tente (#11 küçük) + altında Kutu motifi + `rbox` fiyat etiketi `capsule` iple | Etiket sallanır |
| 202 | `icon.prog.request` | Ziyaretçi isteği | 2 | Figür + yanında görev balonu (#7 küçük), içinde boş `ring` yuva | Balon şişer |
| 203 | `icon.prog.milestone` | Kilometre taşı projesi | 2 | İki Ada motifi arasında `arc` köprü (kil) + köprüde bir parça eksik (kesik) | Eksik parça yerine oturur |
| 265 | `icon.research.yapi` | Araştırma dalı: Yapı Parçaları (docs/65) | 2 | Blok motifi + üstünde Küçük blok (üst üste iki blok) | Üst blok yerine oturur |
| 266 | `icon.research.editor` | Araştırma dalı: Editör Araçları | 2 | Blok + sağ üstte `burst` 6 lob dış 14 iç 6 (dişli) | Dişli çeyrek tur döner |
| 267 | `icon.research.renk` | Araştırma dalı: Renk/Desen | 2 | `rbox` 28 x 20 köşe 4 üzerinde üç `disc` çap 6 (puan) + önde `drop` 18 x 12 (mercan) | Damla düşer, puanlar belirir |
| 268 | `icon.research.arazi` | Araştırma dalı: Arazi | 2 | Ada motifi + üstünde `wedge` taban 14, yükseklik 8 (tepe) | Tepe yükselir |
| 269 | `icon.research.doga` | Araştırma dalı: Doğa/Zanaat | 2 | İki `leaf` 18 x 9 (V biçimli) + `capsule` 4 x 10 dik sap + yanda Küçük blok | Yapraklar açılır |
| 270 | `icon.research.yasam` | Araştırma dalı: Yaşam/Sakinler | 2 | Figür + yanında %75 ölçekli ikinci Figür + üstlerinde `arc` (gülüş) | İkinci figür yaklaşır |

**J. Defter ve Dünya**

| # | Kimlik | Kavram | Aile | Şekil reçetesi | Animasyon |
|---|---|---|---|---|---|
| 204 | `icon.book.quests` | Görevler | 2 | Kağıt motifi + içinde alt alta üç `ring` çap 6 ve yanlarında `capsule` satır (ilk halka dolu `disc`) | İkinci halka dolar |
| 205 | `icon.book.collection` | Koleksiyon | 2 | 2 x 3 yuva ızgarası (`rbox` 10 x 10), dördü farklı şekille dolu, ikisi boş kesik | Boş yuva dolar |
| 206 | `icon.book.achievements` | Başarımlar | 2 | `burst` 8 lob, dış çap 28 (rozet, bal) + altında iki `wedge` kurdele ucu (mercan) | Rozet döner |
| 207 | `icon.book.journal` | Ada Günlüğü | 2 | Üst üste hafif dönük üç `rbox` 24 x 20 fotoğraf (kağıt kenarlı), en üsttekinde Ada motifi | Fotoğraflar yelpaze gibi açılır |
| 208 | `icon.book.discoveries` | Keşifler | 2 | Büyüteç + merceğin içinde Parıltı + dışarıda `leaf` | Parıltı yanar |
| 209 | `icon.book.daily` | Günlük 3 öneri | 2 | Yelpaze dizili üç Kağıt motifi küçük, her birinde farklı `disc` rengi | Kartlar açılır |
| 210 | `icon.book.weekly_theme` | Haftalık yaratıcı tema | 2 | Kağıt motifi + içinde Fırça (#104) ve Blok + üstte `dome` iğne başı (panoya iğnelenmiş) | İğne batar |
| 211 | `icon.world.sample_islands` | Örnek adalar | 2 | Ada motifi + üstünde Ev motifi küçük + çevresinde `ring` vitrin camı (kubbe: `dome` kontur) | Kubbe parlar |
| 212 | `icon.world.visit` | Adayı gez (salt-okunur) | 2 | Ada motifi + üzerinde yürüyen Figür + Figür'ün ardında iki ayak izi `disc` | Figür ilerler, izler belirir |
| 213 | `icon.world.plan_code` | Plan kodu (dışa/içe) | 2 | Kağıt motifi + içinde 4 x 4 `rbox` küçük kare örüntü (kodun soyutu; bazıları dolu) | Kareler sırayla dolar |
| 214 | `icon.world.scan` | Kodu tara | 2 | Dört köşe `arc` parçası (vizör) + içinde #213 kare örüntü küçük + yatay `capsule` tarama çizgisi | Çizgi yukarı-aşağı tarar |
| 215 | `icon.world.rebuild_plan` | Planı yeniden kur | 2 | Kağıt motifi (plan) + ondan sağa Ok + Ev motifi küçük | Çizgi ev dolarak gerçek eve dönüşür |

**K. Ayarlar ve erişilebilirlik**

| # | Kimlik | Kavram | Aile | Şekil reçetesi | Animasyon |
|---|---|---|---|---|---|
| 216 | `icon.set.music` | Müzik sesi | 2 | Nota (#166 tek nota, büyük) + sağında iki `arc` ses halkası | Halkalar yayılır |
| 217 | `icon.set.ambience` | Ambiyans sesi | 2 | `leaf` + altında iki `wave` (rüzgar) | Yaprak savrulur |
| 218 | `icon.set.sfx` | Efekt sesi | 2 | `wedge` + `rbox` hoparlör konisi (yatay) + sağında iki `arc` | Koni titreşir |
| 219 | `icon.set.voice_guide` | Sesli yönlendirme | 2 | Figür başı yan görünüş (`disc` + `arc` ağız açıklığı) + ağızdan çıkan üç `arc` | Halkalar sırayla çıkar |
| 220 | `icon.set.haptics` | Titreşim | 2 | `rbox` 20 x 34 köşe 8 telefon + iki yanda ikişer `arc` titreşim çizgisi | Telefon yatay titrer |
| 221 | `icon.set.labels` | Etiketleri göster | 2 | `disc` çap 18 düğme + altında `capsule` 26 x 5 (etiket satırı) | Kapsül belirir/kaybolur |
| 222 | `icon.set.text_size` | Yazı boyutu | 2 | Alt alta üç `capsule`: 14 x 3, 24 x 5, 34 x 7 (küçükten büyüğe) | Satırlar sırayla kalınlaşır |
| 223 | `icon.set.contrast` | Yüksek karşıtlık | 2 | `disc` çap 34 dikey ikiye bölünmüş: sol `ui.ink`, sağ `ui.paper` + çevrede `ring` | Yarılar yer değiştirir |
| 224 | `icon.set.reduced_motion` | Azaltılmış hareket | 2 | Blok + arkasında üç Hareket izi; izlerin üstünde yatay `capsule` (durduran) | İzler söner, Blok durur |
| 225 | `icon.set.reduced_fx` | Azaltılmış efekt | 2 | Üç Parıltı; ikisi soluk, biri dolu | İkisi söner |
| 226 | `icon.set.hand_side` | Sol / sağ el düzeni | 2 | Telefon (#220 gövdesi) + bir kenarında dik üç `disc` araç çubuğu + o tarafta El motifi küçük | Çubuk ve El karşı kenara geçer |
| 227 | `icon.set.language` | Dil | 2 | İki konuşma balonu üst üste kaymış (`rbox` köşe 8 + `wedge` kuyruk); birinde `wave`, diğerinde üç `disc` | Balonlar yer değiştirir |
| 228 | `icon.set.quality` | Grafik kalitesi | 2 | Blok iki yarım: sol yarı kaba (köşe 2, tek ton), sağ yarı pürüzsüz (köşe 8, iki ton + kenar ışığı) | Bölme çizgisi kayar |
| 229 | `icon.set.tap_mode` | Dokun-al, dokun-bırak | 2 | El motifi + altında Küçük blok + sağda noktalı kare + arada iki `disc` (iki dokunuş) | El bloğa, sonra kareye dokunur |
| 230 | `icon.set.color_assist` | Renk körü yardımı | 2 | Üç `disc` çap 14: her birinin içinde farklı desen (taralı `capsule`ler, `disc` nokta, düz) | Desenler sırayla belirir |
| 231 | `icon.set.restore_purchases` | Satın alımları geri yükle | 2 | Tente (#11 küçük) + altında 300° `arc` ve ok başı + ortada Kutu motifi | Yay döner, kutu belirir |
| 232 | `icon.set.child_mode` | Çocuk Modu | 2 | Küçük Figür + çevresinde `dome` koruyucu kubbe konturu (`arc` 180°) | Kubbe kapanır |
| 233 | `icon.set.spend_limit` | Harcama sınırı | 2 | `disc` para üçlü istif + üstünde yatay `capsule` tavan çizgisi | İstif tavana değip durur |
| 234 | `icon.set.delete_data` | Verilerimi sil | 2 | Ada motifi soluk + üstünden geçen Silgi (#105 küçük) | Silgi adayı siler (opaklık iner) |
| 235 | `icon.set.restore_backup` | Yedekten geri yükle | 2 | Soluk ikinci Ada (#33'teki kopya) + ondan öne doğru Ok + dolu Ada | Kopya öne gelip dolar |
| 236 | `icon.set.support_code` | Destek | 2 | Figür + yanında `ring` can simidi (dört `arc` dilim, mercan/kağıt dönüşümlü) | Simit Figür'e doğru kayar |
| 237 | `icon.set.diagnostics_export` | Tanılama günlüğünü dışa aktar | 2 | Kağıt motifi + içinde `wave` (nabız çizgisi) + sağ üste Ok | Dalga çizilir |

**L. Öğretici jest hayaletleri**

| # | Kimlik | Kavram | Aile | Şekil reçetesi | Animasyon (döngü) |
|---|---|---|---|---|---|
| 238 | `icon.gest.tap` (Ç) | Dokun | 2 | El motifi + parmak ucunda `ring` çap 10 | El iner, halka genişleyip söner; 1.2 sn |
| 239 | `icon.gest.drag` (Ç) | Sürükle | 2 | El motifi + parmak ucundan geriye uzanan `capsule` iz (solan) | El sağa kayar, iz uzar; 1.4 sn |
| 240 | `icon.gest.pinch` | Çimdik (yakınlaş) | 2 | İki `disc` çap 8 parmak ucu + aralarında çift başlı Ok | Noktalar açılıp kapanır; 1.4 sn |
| 241 | `icon.gest.twist` | İki parmak çevir | 2 | İki `disc` parmak ucu karşılıklı + aralarında iki `arc` dönüş oku | Noktalar merkez çevresinde 45° döner; 1.4 sn |
| 242 | `icon.gest.long_press` | Basılı tut | 2 | El motifi + parmak ucunda dolan `arc` (0 -> 360°) | Yay dolar, dolunca halka parlar; 1.0 sn |
| 243 | `icon.gest.double_tap` | Çift dokun | 2 | El motifi + parmak ucunda iç içe iki `ring` | El iki kez iner; 1.2 sn |
| 244 | `icon.gest.two_finger_tilt` | İki parmak dikey (eğim) | 2 | İki `disc` parmak ucu yan yana + üstlerinde dikey çift başlı Ok | Noktalar birlikte yukarı-aşağı kayar; 1.4 sn |

**M. Genel durum piktogramları** (yerleştirme durumları §3.12'de)

| # | Kimlik | Kavram | Aile | Sahne | Döngü |
|---|---|---|---|---|---|
| 245 | `icon.st.new` | Yeni | 3 | Büyük Parıltı (`burst` 4 lob, dış çap 20, mercan) + çevresinde iki küçük `disc` | Parıltı döner, noktalar yanıp söner; 1.6 sn |
| 246 | `icon.st.locked` | Kilitli | 3 | Nesnenin soluk silueti üstünde kilit (#58 küçük); dokununca açan şeyin ikonu yanında belirir | Kilit 1 kez sallanır; dokunuşta |
| 247 | `icon.st.missing` | Eksik malzeme | 3 | Malzeme ikonunun kesik kontur hali (dolgu yok) + altında boş `ring` | Kontur nefes alır (opaklık 0.5–0.9); 2.0 sn |
| 248 | `icon.st.enough` | Yeterli (hazır) | 3 | Malzeme ikonu dolu ve parlak + köşede yeşil `disc` çap 8 | Nokta 1 kez zıplar |
| 249 | `icon.st.unboxing` | Kutudan çıkıyor (inşa/yükseltme kutlaması) | 3 | Kutu motifi, kapak açılıyor + içinden yükselen Blok + iki Parıltı | Tek sefer, 2–4 sn animasyonun küçük hali |
| 250 | `icon.st.loading` | Yükleniyor / hazırlanıyor | 3 | Üç Küçük blok sırayla üst üste dizilip dağılır (sayaç, saat, kum saati yok) | 1.2 sn |
| 251 | `icon.st.save_warning` | Kayıt yapılamadı | 3 | Ada motifi + üstünde Kutu motifi, kapağı kapanmıyor (kapak 3 birim aralık titrer) + bal tonu `disc` uyarı noktası | 1.6 sn |
| 252 | `icon.st.storage_low` | Depolama dolu (cihaz) | 3 | Telefon (#220 gövdesi) içi ağzına kadar dolu dolum maskesi + üstten giremeyen Küçük blok | Blok değip geri zıplar; 1.6 sn |
| 253 | `icon.st.no_network` | Bağlantı yok (yalnız mağaza) | 3 | Üç eşmerkezli `arc` 90° (yukarı açılan dalga) + altında `disc`; üst iki yay soluk kesik | Yaylar alttan üste yanmayı dener, söner; 2.0 sn |
| 254 | `icon.st.purchase_pending` | Satın alma işleniyor | 3 | Kutu motifi + çevresinde dönen iki `arc` | Yaylar döner; 1.2 sn |
| 255 | `icon.st.owned` | Sahipsin | 3 | Yeşil `disc` çap 14 + içinde kısa+uzun `capsule` çengel (küçük rozet) | Statik; ilk görünüşte 1 zıplama |
| 256 | `icon.st.legacy_part` | Miras parça | 3 | Blok soluk çakıl tonunda + köşesinde `leaf` (kurumuş, kil) | Statik |
| 257 | `icon.st.quarantine` | Onarılamayan nesne ayrıldı | 3 | Kutu motifi kapalı + üstünde yara bandı: iki çapraz `capsule` (kağıt tonu) | Bant yapışır; tek sefer |
| 258 | `icon.st.budget_full` | Bütçe doldu | 3 | §3.12 WARNING (bütçe) sahnesi, dolum tam + Küçük blok kutuya giremez | 1.6 sn |
| 259 | `icon.st.unsupported_parts` | Desteksiz parçalar var (başlık şeridi) | 3 | §3.12 UNSUPPORTED sahnesi + yanında nokta dizisi (adet, 1–5) | 1.6 sn |
| 260 | `icon.st.draft` | Taslak (bitmemiş yaratım) | 3 | Blok yığını, bir bloğu kesik kontur | Kontur nefes alır; 2.0 sn |
| 261 | `icon.st.half_project` | Yarım proje hatırlatıcısı | 3 | Ev motifi, çatısının yarısı kesik kontur + yanında El motifi küçük | El çatıyı işaret eder; 2.0 sn |
| 262 | `icon.st.path_to_source` | Nereden bulunur (kamera oraya gider) | 3 | Eksik kontur (#247 küçük) + ondan çıkan kesik `capsule` yol + ucunda `drop` konum iğnesi | Yol noktaları sırayla yanar; 1.6 sn |
| 263 | `icon.st.read_only` | Salt-okunur (gezilen ada) | 3 | `leaf` göz (#59) + altında El motifi soluk, üstünde yatay `capsule` | Statik |
| 264 | `icon.st.update_needed` | Güncelleme gerekli | 3 | Kutu motifi + yukarıdan inen yeni Kutu (D1 tonu) + aşağı Ok | Yeni kutu iner; 1.6 sn |

Toplam: 270 satır (265–270: araştırma dalları, docs/65 §3.7; düğüm ikonları aile 1 render'ı ya da açtığı aracın mevcut eylem ikonudur); `icon.res.*` 10 nesne ikonu içerir. Çevrim içi kavramlar (arkadaş, tepki çıkartmaları, hesap, senkron durumu) için `icon.social.*` ve `icon.sync.*` kimlik alanları ayrılmıştır, 1.0'da tanımlanmaz.

Birlikte görünen kümeler (Q3 `coOccurs`, sıkı eşik 0.50): {18, 19} · {20, 21} · {39, 40, 41, 42, 50, 54, 23, 22} (bağlamsal halka) · {88–94} (şekil tutamaçları) · {96–102} (Canlandır) · {120, 121, 122, 124, 125} · {1, 2, 3, 4, 5} · {216, 217, 218, 219} · {81, 82, 83} · {109, 110}.

Bilinen yakın çiftler (tasarımda ayrıştırıldı, testte özellikle izlenir): 20/21 (yön + blok kayması), 33/235 (ok yönü), 34/35 (ok yönü ve ada konumu), 109/110, 120/121, 42/52 (çoğalt: iki blok; kopyala: el), 22/45.

### 3.15 UI stili

**Zemin ve vurgu:** arayüz zemini `ui.cream`, yüzeyler `ui.paper`, tek vurgu `ui.accent`. Bir ekranda vurgu renkli en çok bir birincil düğme bulunur. İşaret renkleri yalnız durum bildirir, süs olmaz.

| Bileşen | Kural |
|---|---|
| Boşluk ölçeği | 4 dp tabanlı: 4, 8, 12, 16, 24, 32 |
| Köşe yarıçapı ailesi (UI) | 8, 12, 16, 24 dp ve hap (tam yuvarlak). Kart 16, alt sayfa üst köşeleri 24, düğme hap veya 16, rozet hap |
| Gölge | tek tip: y 2 dp, bulanıklık 8 dp, renk `ui.ink` %12; iç içe gölge yok |
| Kenar ışığı | yüzeylerin üst kenarında 1 dp `#FFFFFF` %60 iç çizgi (3B'deki kenar ışığının karşılığı) |
| İkon düğmesi | çekirdek 64 dp, standart 48 dp (asgari), aralarında >= 8 dp. Zemin `ui.paper` daire; basılıyken 0.92 ezilme. İkon düğme alanının %62'si |
| Birincil düğme | hap, yükseklik 56 dp, zemin `ui.accent`, içerik `ui.paper`; ikon + isteğe bağlı etiket |
| İkincil düğme | hap, zemin `ui.paper`, kenar `ui.line` 1.5 dp, içerik `ui.ink` |
| Etiket | ikon altında, en çok 2 satır, ortalı; "Etiketleri göster" kapalıyken düzen değişmez (etiket alanı ayrılmaz, ikon aynı yerde kalır; `docs/44`) |
| Alt sayfa | yarım yükseklik, sürüklenir; üstte 36 x 4 dp tutamaç (`ui.line`); arkası karartılmaz (dünya görünür kalır), yalnız %8 krem perde |
| Bağlamsal halka | seçili nesne çevresinde yarıçap 88 dp yay üzerinde en çok 8 düğme (48 dp); onay ve iptal halkanın altında ayrı durur (§3.10) |
| Kart | `ui.paper`, köşe 16, iç boşluk 12; küçük resim üstte kare, etiket altta |
| Katalog ızgarası | hücre 88 dp (telefon: 3–4 sütun); seçili hücre 2 dp `ui.accent` halka + 1.04 ölçek |
| Rozet | hap, yükseklik 20 dp; "yeni" rozeti `icon.st.new`; sayı rozeti en çok 5 nokta (rakam ikincil) |
| Miktar gösterimi | 1–5: nokta dizisi; > 5: dolan kavanoz/çubuk; rakam küçük ikincil (plan §5.4) |
| İlerleme | halka (görev) veya hap çubuk (bütçe, depo); süre sayacı yok (K15) |
| Kaydırıcı | ray 8 dp, tutamaç 32 dp daire, dokunma alanı 48 dp |
| Anahtar | hap 56 x 32 dp; açıkken `signal.valid` + tutamaç sağda + ikon `on` pozu |
| Balon (NPC, ipucu) | `ui.paper`, köşe 16, kuyruk `wedge`; içerik resimli (nesne render'ı + nokta adet + ödül resmi) |
| Bildirim şeridi | üstte hap, 3 sn, `ui.paper`; durum piktogramı + isteğe bağlı 1 satır |
| Ebeveyn alanı | bilinçli olarak yazılı; zemin `ui.paper`, başlık şeridi çakıl D2; çocuk arayüzünden görsel olarak ayrışır (daha az renk, ikon yanında her zaman etiket) |
| Yazı tipi | `docs/45` §3.5; başlık 22/28 sp, gövde 16/22 sp, etiket 13/16 sp (boyut/satır, Latin). Tümü büyük harf yazım yok |
| Hareket | UI geçişleri 200–350 ms, esnek bitiş; alt sayfa açılışı 280 ms |

**Koyu görünüm ("gece kağıdı"):** sistem koyu modunda arayüz zemini `#2E2A33`, yüzey `#3A3540`, yazı `#F3ECE2`, vurgu `#FF9E8A` (Mercan D2). İkonlar aynı reçeteyle, zemin plakası koyu yüzey olur; Q5 kapısı koyu zemini kapsar. Dünya render'ı koyu moddan etkilenmez.

**Yüksek karşıtlık kipi:** `ui.ink` -> `#2B2320`, düğme kenarı 2 dp `ui.ink`, ikon çizgi kalınlığı 4 -> 5 birim, soluk durumlar yerine taralı desen (`docs/44`).

## 4. Veri

Şemalar `docs/47`'de tanımlanır; burada alanlar ve örnekler verilir.

### 4.1 Palet (`content/style/palette.json`)
```json
{
  "ver": 1,
  "tones": [
    { "id": "coral", "values": ["#FFD9D0", "#FF9E8A", "#E2705F", "#A84A42"], "atlasCol": 0 },
    { "id": "apricot", "values": ["#FFE3C7", "#FFBE85", "#E8975A", "#A66A40"], "atlasCol": 1 }
  ],
  "interactiveBoost": { "saturation": 0.08 },
  "limits": { "maxSaturation": 0.65, "maxSaturationInteractive": 0.73, "minValue": 0.45 },
  "ui": { "cream": "#FBF5EA", "paper": "#FFFDF8", "ink": "#4A3F3A", "accent": "#E2705F" },
  "signal": { "valid": "#4FB86A", "warn": "#F2B632", "block": "#D9483F", "float": "#8E63D9" }
}
```

### 4.2 Gün evresi (`content/style/day_phases.json`)
```json
{
  "id": "style.phase.dusk_01",
  "durationSec": 300,
  "sun": { "elevationDeg": 14, "azimuthDeg": 250, "color": "#FFB78F", "intensity": 0.8 },
  "sky": { "top": "#8FA6E0", "horizon": "#FFC9A8" },
  "ambientGround": "#E3C9BE",
  "fog": { "color": "#FFD6C2", "density": 0.012 },
  "lut": "lut.dusk_01",
  "emissive": "turning_on",
  "blendSec": 45
}
```

### 4.3 İkon reçetesi ve sözlük girdisi
```json
{
  "id": "icon.edit.duplicate",
  "family": 2,
  "concept": "duplicate",
  "core": true,
  "tier": "easy",
  "mirrorInRtl": false,
  "coOccurs": ["icon.edit.move", "icon.edit.rotate", "icon.act.stash", "icon.act.delete"],
  "shapes": [
    { "k": "rbox", "id": "back", "x": 20, "y": 8, "w": 20, "h": 20, "r": 4, "tone": ["clay", 1], "minSize": 0 },
    { "k": "rbox", "id": "front", "x": 8, "y": 20, "w": 20, "h": 20, "r": 4, "tone": ["clay", 2], "rim": true }
  ],
  "anim": {
    "act": { "durMs": 420, "tracks": [ { "target": "back", "prop": "translate", "from": [-12, 12], "to": [0, 0], "ease": "elasticOut" } ] },
    "reduced": { "frames": ["start", "end"], "crossfadeMs": 150 }
  },
  "childTest": { "round": 0, "result": null, "class": null },
  "status": "draft",
  "voiceKey": "voice.icon.edit.duplicate",
  "labelKey": "ui.icon.edit.duplicate"
}
```
Alanlar: `family` (1|2|3) · `core` · `tier` (easy|free|master|parent) · `mirrorInRtl` · `coOccurs[]` · `shapes[]` (yalnız 12 şekil kodu) · `anim` · `childTest` · `status` (draft|auto_pass|approved) · `voiceKey`, `labelKey` (`docs/45`). Aile 1 girdilerinde `shapes` yerine `assetId` bulunur.

### 4.4 Stil kuralları (`content/style/rules.json`)
S01–S23 eşikleri, oran tablosu aralıkları, pah ailesi, ikon grameri sabitleri (ızgara 48, çizgi 4, köşe ailesi, şekil sınırı 7, Q eşikleri). Doğrulayıcı sabitleri koddan değil bu dosyadan okur.

## 5. Hata durumları

| Durum | Neden | Önleme | Tespit | Kurtarma |
|---|---|---|---|---|
| Palet dışı renk | reçeteye HEX yazıldı | reçete API'si yalnız palet kimliği kabul eder | S01, S02 | derleme kırılır |
| Atlas UV taşması | hücre kenarına bakan UV, filtre komşu rengi sızdırır | hücre merkezi + 2 px taşma payı | atlas sızıntı testi (referans render farkı) | atlas yeniden üretilir |
| İkon için reçete eksik | yeni arayüz öğesi sözlüğe eklenmedi | UI bileşeni ikon kimliğini tipten alır; olmayan kimlik tip hatası | Q7 | çalışma zamanında yer tutucu: `ui.line` kesik daire (emoji veya metin değil) + tanılama kaydı |
| İki kavram aynı ikon | kopyalanmış reçete | reçete hash karşılaştırması | Q7, Q3 | derleme kırılır |
| İkon küçük boyutta okunmuyor | fazla ayrıntı | `minSize` alanı, şekil sınırı 7 | Q1 | ayrıntı otomatik gizlenir; yine kalırsa yeniden tasarım |
| Çocuk testi başarısız | kavram soyut | hareketle anlatım, motif yeniden kullanımı | Q10 | yeniden tasarım; iki turda olmazsa akış değişir (§3.13 adım 7) |
| Nesne ikonu model ile uyumsuz | model değişti, küçük resim eski | küçük resim mesh hash'ine bağlı | S23 | yeniden pişirme |
| Gecede nesne görünmüyor | koyu ton + gece LUT | gece parlaklık tabanı | S21 | LUT ayarı, ton D3 -> D2 |
| Tema değişimi oyuncu rengini bozuyor | doğa ve oyuncu aynı banda bakıyor | D bandı ayrımı | tema geçiş regresyon render'ı | reçetede `themed: true` düzeltmesi |
| Prosedürel model "soğuk" görünüyor | sapma yok, tek ton | asimetri kuralı, iki ton + kenar ışığı | G2 insan onayı | reçete ailesi revizyonu |
| Yasak karakter | metne emoji/sembol girdi | lint | Q9 | derleme kırılır |
| SVG animasyonu düşük cihazda takılıyor | çok sayıda eşzamanlı ikon | eşzamanlı canlanan ikon <= 6 | `docs/37` kare süresi testi | fazlası `press` dışında statik kalır |
| Renk körü kullanıcı durumu ayıramıyor | yalnız renk | şekil + hareket + zemin deseni | Q4 gri tonlama | piktogram revizyonu |

## 6. Test ve kabul ölçütleri

- Stil doğrulayıcı S01–S23: tüm içerikte 0 H hatası (`pnpm content:build`).
- İkon kapıları Q1–Q9 otomatik, her derlemede; sözlükteki her kimlik için reçete var, kullanılmayan reçete yok.
- Q10: dikey dilimde ilk 40 ikon (çekirdek küme) A sınıfında geçmiş; 1.0'da tüm `tier: easy` ikonlar geçmiş.
- Görsel regresyon: 20 referans sahne x 4 gün evresi x 3 kalite profili; piksel farkı > %2 incelemeye düşer.
- Atlas testi: 48 ton + yardımcılar için render edilen renk ile tanımlı HEX arasında CIEDE2000 <= 1.
- Temas sayfaları: her reçete ailesi ve her ikon için üretilir; G2'de ürün sahibi onayı kayıtlı.
- Metinsiz derleme: `empty` dil paketinde tüm ekranlarda her düğmenin ikonu var (metne düşen öğe = hata; `docs/44`).
- Kaynakta 0 emoji/sembol karakteri (plan §16 DoD).
- Gün evresi: gece referans sahnesinde S21 tutuyor; yerleştirme hayaleti dört evrede karşıtlık >= 3:1.

## 7. Bağımlılıklar

- `docs/48` içerik hattı (geometri kiti, thumb-baker, icon-forge, Geo Studio, doğrulayıcı adımı).
- `docs/36` animasyon (squash & stretch eğrileri, kutudan çıkma); `docs/34` ses (piktogram sesleri, ikon adı seslendirmesi).
- `docs/37`, `docs/38` (profil başına gölge, doku, DOM bütçeleri; küçük resim önbelleği).
- `docs/44` erişilebilirlik (yüksek karşıtlık, azaltılmış hareket, renk körü, etiketler); `docs/45` (RTL aynalama, yazı tipi, `labelKey`).
- `docs/14`, `docs/15` (editör araçları ve doğrulayıcı durumları: ikon kavramlarının kaynağı); `docs/18`, `docs/31` (kamera, foto modu).
- `docs/12`, `docs/13` (karakter oranları, slot listesi); `docs/10`, `docs/11` (bina siluet kuralı).
- `docs/47` (palet, reçete, sözlük şemaları); `docs/49`, `docs/50` (görsel regresyon, çocuk testi kayıtları).

## 8. Yeni sabitler (öneri)

Hepsi G2 stil onayında ve ilgili testlerle doğrulanır; renkler stil doğrulayıcı + renk körü simülasyonundan geçmeden kilitlenmez.

| Sabit | Değer | Not |
|---|---|---|
| 48 palet HEX değeri | §3.2 tablo | ölçülecek: L farkı, CIEDE2000, doygunluk |
| Doygunluk tavanı | 0.65 (etkileşimli 0.73) | plan yalnız "tavan" der |
| Etkileşimli bant artışı | doygunluk +0.08 | plan "bir ton daha doygun" |
| İşaret renkleri | #4FB86A, #F2B632, #D9483F, #8E63D9 | tavan istisnası |
| Arayüz nötrleri | #FBF5EA, #FFFDF8, #E9DFCF, #4A3F3A, #8C7F77 | |
| Vurgu rengi | #E2705F (Mercan D3) | beyaz içerikle karşıtlık yaklaşık 3.1:1; yazı taşımaz, ikon taşır |
| Ten 8 + saç 8 tonu | §3.2 | |
| Atlas yerleşimi | 16 x 16 hücre, bölgeler A–I | |
| Gün evresi süreleri | 5 / 18 / 5 / 12 dk | toplam 40 dk (K16) |
| Evre geçiş süresi | 45 sn (Gök Kadranı ile 2 sn) | |
| Güneş yönleri ve renkleri | §3.4 tablo | |
| Gece parlaklık tabanı | en koyu nesne pikseli >= sRGB 40; LUT en çok -%35 | |
| Temas lekesi | opaklık 0.28, yarıçap ayak izi x 0.6 | |
| Kenar ışığı gücü | 0.12 | |
| Köşe kapanması gücü | 0.35 | |
| Vinyet | 0.18 | |
| Pah ailesi | 0.04 / 0.08 / 0.16 / 0.32 m; katsayı 0.18 | plan yalnız "min 4 cm" |
| Pah dilimi | LOD0 3, LOD1 1 | |
| Min kalınlık | 0.06 m (kağıt 0.03) | |
| Asimetri sınırı | boyut %4, eğim 3° | |
| Oran tablosu değerleri | §3.5 | plan: karakter 1.2 m, kapı 1.6 m, tombulluk %15 |
| Ton ailesi sınırı | nesne 3, bina 4 | |
| LOD1 / LOD0 üçgen oranı | <= 0.40 | |
| Bina seviye siluet IoU | <= 0.80 | |
| Aile 1 render açısı | eğim 35°, yaw 35°, doluluk %82 | |
| İkon güvenli alanı | 40 x 40 (4 birim pay) | plan: 48 birim ızgara |
| İkon çizgi kalınlığı | 4 birim (yüksek karşıtlıkta 5) | |
| İkon köşe ailesi | 2 / 4 / 8 / 12 birim | |
| İkon şekil sayısı | 2–7 | |
| Gölge tonu oranı | alt %35, 12° eğik | |
| Kenar ışığı (ikon) | 1.5 birim, çevrenin %25–30'u | |
| 12 temel şekil listesi | §3.9 | plan 6 örnek verir |
| Animasyon süreleri | press 80/220 ms, act <= 600 ms, hold 1.2 sn, basılı tutma 350 ms | 350 ms plan §5.2 ile aynı |
| Eşzamanlı canlanan ikon | <= 6 | |
| Yanıp sönme üst sınırı | 2 Hz | |
| Q2 siluet IoU | <= 0.70 | |
| Q3 benzerlik | <= 0.62; birlikte görünenlerde <= 0.50 | |
| Q4 renk farkı | ikon içi >= 15, durum çiftleri >= 20 (CIEDE2000) | |
| Q5 karşıtlık | >= 3:1 | |
| Çocuk testi | oturum <= 15 dk, <= 20 ikon; çekirdek küme yaklaşık 40 ikon A sınıfı | plan: 5 çocuktan >= 4 |
| UI ölçüleri | §3.15 tablo (yarıçap 8/12/16/24, halka yarıçapı 88 dp, katalog hücresi 88 dp) | plan: 48/64 dp hedef |
| Koyu görünüm renkleri | #2E2A33, #3A3540, #F3ECE2, #FF9E8A | |
| Görsel regresyon eşiği | %2 piksel farkı | |
