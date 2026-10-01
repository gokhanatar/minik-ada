# 11 — Yükseltme Sistemi

> Kapsam: **1.0** 16 binanın L1–L5 tabloları ve L4 uzmanlaşmaları, yükseltme akışı, önizleme, maliyet kuralları. **1.1** 4 binanın tabloları + tüm binalar için L6–7 (içerik 1.1–1.2; kapılar AS 28–40'a yayılır, son L7'ler 1.4 tavanında). **1.2** 4 binanın tabloları + Ev iç mekânı. **2.0** Meydan Usta İşi kaidesi, Liman dünya haritası. 24 binanın tablosu bu dosyadadır; bina kimlikleri ve arsa kuralları `docs/10`.

## 1. Amaç ve ilkeler

Yükseltme, bir binanın adadaki **görünür dönüşümüdür** ve oyuncuya yeni bir şey **yaptırır**.

1. **Her seviye silüeti değiştirir.** Uzaktan bakınca fark edilir (tek renk dolguda bile).
2. **Her seviye en az bir yeni eylem açar.** Yalnızca kapasite/sayı artıran seviye yasaktır; içerik doğrulayıcı derlemeyi kırar.
3. **Süre yok.** Onay -> "kutudan yeniden açılma" animasyonu (2–4 sn, atlanabilir) -> yeni seviye (K15).
4. **Önce gör.** Onaydan önce yeni silüet hayalet olarak binanın üstünde durur; eksikler resimlidir.
5. **Seçim pişmanlık yaratmaz.** L4 uzmanlaşması değiştirilebilir; bir kez açılan tarif ve parça kalıcıdır.
6. **Tempo emek ve eşikle kurulur.** AS + araştırma + malzeme; para ile atlanamaz.

## 2. Kararlar

| Karar | Sonuç |
|---|---|
| Plan 3.4 | 5 seviye (+1.1'den itibaren L6–7; her bina L7'ye en geç AS 40'ta ulaşır); silüet + yeni eylem zorunlu; maliyet `base * 1.6^(L-1)` (Sikke + malzeme) + AS/araştırma; L4'te 2 seçenekli uzmanlaşma, Sikke ile değiştirilebilir; hayalet önizleme; dış kaplama seviyeden bağımsız |
| Plan 3.4 Atölye örneği | L1 tezgâh (40 parça) / L2 alet duvarı (kopyala, ayna, 80 parça) / L3 çatılı atölye (plan rafı 10, gruplama, şablon) / L4 Marangoz veya Demirci / L5 usta atölyesi (150 parça, plan 30, simetri) — aynen uygulanmıştır |
| Plan 3.8 | Kütüphane İlham tavanını 100'den 300'e çıkarır; Depo malzeme tavanlarını belirler |
| Plan 3.2 | 3 gün: bina L3'ler (AS 13); 7 gün: ilk uzmanlaşma L4 (AS 15); 30 gün: AS 20, 14 bina; 90 gün: AS 25, 1.0 binalarının çoğu L4–L5; 1 yıl: 1.0 binalarının tamamı L5 (AS 33–34); 18 ay: çoğu bina L6–L7 (AS 37); 2 yıl: bütün binalar L7 (AS 40) |
| Plan 10.2, 3.14 | 1.0 AS tavanı 25 -> 1.0 binalarının L5 kapısı en çok AS 25; sürüm tavanları 1.1: 28, 1.2: 32, 1.3: 36, 1.4: 40 -> 1.1 binalarının tüm kapıları <= 28, 1.2 binalarınınki <= 32, L6–L7 <= 40 |
| K15 | Süre sütunu yok |
| K20 | Yükseltme yaratıcı imkânı kısıtlamaz; yalnızca çeşit ve araç ekler |
| K4 | Maliyet yalnızca Sikke + 10 malzeme; İnci ve İlham yükseltmede kullanılmaz |

## 3. Kurallar ve akışlar

### 3.1 Seviye değişmezleri (içerik doğrulayıcı kuralları)

Her `BuildingLevel` kaydı için:

| # | Kural | İhlalde |
|---|---|---|
| D1 | `silhouetteId` bir önceki seviyeden farklı | hata |
| D2 | `newActions` en az 1 öğe | hata |
| D3 | `unlocks` boş değil (tarif, araç, parça ailesi, dekor, koleksiyon veya sistem) | hata |
| D4 | Arsa ve kapı L1 ile aynı (`docs/10` 3.4) | hata |
| D5 | Sikke = `yuvarla10(base * 1.6^(L-1))` | hata |
| D6 | AS kapısı bir önceki seviyeden büyük veya eşit | hata |
| D7 | Maliyetteki her malzeme, o AS kapısında bir kaynağa sahip (3.3) | hata |
| D8 | Her malzeme miktarı, o AS'de erişilebilir Depo tavanından küçük veya eşit | hata |
| D9 | L4'te tam 2 uzmanlaşma; her biri kendi silüeti, en az 1 eylemi, en az 1 tarif/aile seti | hata |
| D10 | L5 her iki uzmanlaşma için silüet varyantı taşır | hata |
| D11 | Silüet üçgen sayısı <= 6.000; silüet testi (tek renk dolguda önceki seviyeden ayırt edilir, benzerlik skoru eşiğin altında) | hata |
| D12 | Yeni eylemin ikonu ikon sözlüğünde kayıtlı | hata |

Bina başına 7 silüet üretilir: L1, L2, L3, L4-A, L4-B, L5-A, L5-B. 1.0 toplamı 112, 24 binada 168.

### 3.2 Sikke maliyeti

`Sikke(L) = yuvarla10(base * 1.6^(L-1))`. L1 kurulum maliyetidir.

| Bina | base | L1 | L2 | L3 | L4 | L5 | Toplam |
|---|---|---|---|---|---|---|---|
| Ev | 100 | bedelsiz | 160 | 260 | 410 | 660 | 1.490 |
| Bahçe | 80 | bedelsiz | 130 | 200 | 330 | 520 | 1.180 |
| Atölye | 150 | 150 | 240 | 380 | 610 | 980 | 2.360 |
| Depo | 200 | 200 | 320 | 510 | 820 | 1.310 | 3.160 |
| Kafe | 300 | 300 | 480 | 770 | 1.230 | 1.970 | 4.750 |
| Kütüphane | 400 | 400 | 640 | 1.020 | 1.640 | 2.620 | 6.320 |
| Koru & Taş Ocağı | 500 | 500 | 800 | 1.280 | 2.050 | 3.280 | 7.910 |
| İskele | 700 | 700 | 1.120 | 1.790 | 2.870 | 4.590 | 11.070 |
| Usta Kulübesi | 900 | 900 | 1.440 | 2.300 | 3.690 | 5.900 | 14.230 |
| Hayvan Köşesi | 1.100 | 1.100 | 1.760 | 2.820 | 4.510 | 7.210 | 17.400 |
| Gözlemevi | 1.400 | 1.400 | 2.240 | 3.580 | 5.730 | 9.180 | 22.130 |
| Pazar | 1.700 | 1.700 | 2.720 | 4.350 | 6.960 | 11.140 | 26.870 |
| Laboratuvar | 2.000 | 2.000 | 3.200 | 5.120 | 8.190 | 13.110 | 31.620 |
| Müzik Stüdyosu | 2.400 | 2.400 | 3.840 | 6.140 | 9.830 | 15.730 | 37.940 |
| Spor Sahası | 2.800 | 2.800 | 4.480 | 7.170 | 11.470 | 18.350 | 44.270 |
| Meydan | 3.200 | 3.200 | 5.120 | 8.190 | 13.110 | 20.970 | 50.590 |
| **1.0 toplamı** | | | | | | | **283.290** |
| Terzi (1.1) | 800 | 800 | 1.280 | 2.050 | 3.280 | 5.240 | 12.650 |
| Liman (1.1) | 1.500 | 1.500 | 2.400 | 3.840 | 6.140 | 9.830 | 23.710 |
| Müze (1.1) | 1.800 | 1.800 | 2.880 | 4.610 | 7.370 | 11.800 | 28.460 |
| Sanat Stüdyosu (1.1) | 2.400 | 2.400 | 3.840 | 6.140 | 9.830 | 15.730 | 37.940 |
| Foto Stüdyosu (1.2) | 2.800 | 2.800 | 4.480 | 7.170 | 11.470 | 18.350 | 44.270 |
| Sera (1.2) | 3.400 | 3.400 | 5.440 | 8.700 | 13.930 | 22.280 | 53.750 |
| Plaj & Havuz (1.2) | 3.800 | 3.800 | 6.080 | 9.730 | 15.560 | 24.900 | 60.070 |
| Oyun Parkı (1.2) | 4.200 | 4.200 | 6.720 | 10.750 | 17.200 | 27.530 | 66.400 |

Ev ve Bahçe L1 öğreticide bedelsizdir (oyuncunun henüz Sikkesi yoktur); `base` yalnızca L2+ hesabında kullanılır.

### 3.3 Malzeme kuralları

**Malzemenin ilk erişildiği AS** (D7 denetiminin kaynağı; ayrıntı `docs/23`):

| Malzeme | İlk kaynak | AS |
|---|---|---|
| odun, taş, lif | adadaki yabani kaynak noktaları; Bahçe (lif) | 1 |
| kil | kumsal/kıyı yabani kaynak noktası; Koru & Taş Ocağı L2 | 1 (düzenli: 10) |
| tahta | Atölye L1 (odun -> tahta) | 3 |
| kumaş, tuğla | Atölye L2 (lif -> kumaş, kil -> tuğla) | 5 |
| metal | Koru & Taş Ocağı L1 | 7 |
| kristal | Koru & Taş Ocağı L3; kayalık keşifleri | 13 |
| cam | Laboratuvar L1 (taş + kristal -> cam) | 14 |

**Depo tavanları** (D8 denetiminin kaynağı; yetkili tablo docs/24 §3.9, burada aynen tekrarlanır):

| Depo | AS | Yaygın ham (tür başına) | Nadir ham (tür başına) | İşlenmiş (tür başına) |
|---|---|---|---|---|
| yok | — | 30 | 10 | 15 |
| L1 | 4 | 60 | 20 | 30 |
| L2 | 7 | 100 | 35 | 50 |
| L3 | 12 | 160 | 60 | 80 |
| L4 | 18 | 250 (uzmanlık grubu +80) | 100 | 125 |
| L5 | 23 | 400 (uzmanlık grubu +80) | 160 | 200 |

D8 için "erişilebilir tavan": maliyetin AS kapısından küçük veya eşit AS'de kurulabilen en yüksek Depo seviyesi.

**Miktar kademeleri** (tablolardaki değerlerin çıkış noktası; L1..L5):

| Sınıf | base | Birincil | İkincil | İşlenmiş | Özel (kristal/cam) |
|---|---|---|---|---|---|
| Küçük | <= 500 | 6, 10, 16, 24, 36 | 4, 6, 10, 16, 24 | L3'ten: 6, 10, 16 | L5: 8 |
| Orta | 700–2.000 | 9, 15, 24, 36, 54 | 6, 9, 15, 24, 36 | L2'den: 4, 8, 14, 22 | L4: 6, L5: 12 |
| Büyük | >= 2.400 | 12, 20, 32, 48, 72 | 8, 12, 20, 32, 48 | L1'den: 4, 8, 14, 22, 34 | L3: 6, L4: 10, L5: 16 |

Tablolardaki değerler bu kademelerden türetilip binanın kimliğine göre elle düzeltilmiştir; bağlayıcı olan 3.7'deki değerlerdir.

### 3.4 AS ve araştırma kapıları

- Her seviyenin AS kapısı 3.7 tablolarındadır.
- **Araştırma kuralı (tek biçim):** Bina **kurmak (L1) hiçbir zaman araştırma istemez**; yalnızca AS kapısı vardır. L3, **herhangi bir daldan** en az bir **II.** kademe düğümü; L5, herhangi bir daldan en az bir **IV.** kademe düğümü ister. L2 ve L4 araştırma istemez.
- Dal serbesttir: oyuncu hangi dalı araştırırsa araştırsın kapı geçilir; bina alanı ile dal arasında bağ yoktur (ör. Gözlemevi'ni yükseltmek için Editör dalı gerekmez). Bir dalın kademesi en çok Kütüphane seviyesi kadardır (Kütüphane L2 -> II. kademe araştırılabilir) (`docs/65` §3.5).
- Kademe düğümlerinin İlham bedeli ve ağacın tamamı `docs/65`'te tanımlanır; bu dosya yalnızca şartı koyar.
- Bir **araç** aynı anda hem bina seviyesiyle hem araştırmayla kilitlenmez. Atölye'nin açtığı araçlar (kopyala, ayna, gruplama, şablon, simetri) araştırma ağacında yer almaz; araştırma diğerlerini açar (serbest döndürme, kavisli parçalar, dizi çoğaltma vb., `docs/14`).

### 3.5 Yükseltme akışı

```
PANEL -> PREVIEW -> (eksik var) MISSING -> PREVIEW
                 -> (tamam) CONFIRM -> COMMIT -> ANIM -> PANEL(L+1)
```

| Adım | Ne olur |
|---|---|
| PANEL | Bina panelinde yükselt düğmesi. Şartlar tamamsa zıplar, değilse uyur (yine de dokunulabilir) |
| PREVIEW | Kamera binayı çerçeveler. Yeni silüet **hayalet** olarak binanın üstünde belirir ve mevcut binayla 1,5 sn aralıkla dönüşümlü gösterilir. Altta kart: yeni eylemlerin ikonları (basılı tutunca eylemi canlandırır), kapasite değişimi (nokta/çubuk), maliyet resimleri |
| MISSING | Eksik malzeme soluk kontur; dokununca kamera kaynağına gider. Eksik AS: AS rozeti + kalan Canlılık çubuğu. Eksik araştırma: Kütüphane ikonu, dokununca Kütüphane paneli |
| CONFIRM | Onay düğmesi. L4 ise önce uzmanlaşma seçimi (3.6) |
| COMMIT | `building.upgrade {id, expectedLevel, spec?}` atomik: şartlar yeniden denetlenir, maliyet düşer, seviye artar, açılımlar verilir, olay yayınlanır |
| ANIM | Bina kutuya katlanır, kutu sallanır, yeni bina açılır; konfeti, malzemeye göre ses; yeni eylem ikonları panelde tek tek belirir. 2–4 sn, dokunuşla atlanır |

Kurallar:
- Yükseltme sırasında bina kullanılamaz değildir; animasyon biter bitmez (veya atlanınca) her şey açıktır.
- Seviye atlanamaz (L2'den L4'e geçilemez).
- STORED bina yükseltilemez (önizleme binanın adadaki yerini ister).
- Bina içindeki sakin ve etkileşimdeki karakterler animasyon sırasında kapı önüne çıkar.
- Geri alma: yükseltme **undo yığınına girmez** (ekonomi komutu). Yanlışlıkla onayı iki adımlı akış (PREVIEW + CONFIRM) önler; seviye düşürme yoktur.
- Yükseltmenin verdiği Canlılık Puanı `docs/06` §3.6 ve §8'dedir (`cp.building_upgrade`); kesin değer `docs/24`.

### 3.6 Uzmanlaşma (L4)

| Kural | Değer |
|---|---|
| Seçim anı | L4 onayında; iki seçenek yan yana hayalet + eylem ikonları. Seçmeden L4 olunmaz |
| Seçimin bedeli | L4 maliyetine dahil (ek bedel yok) |
| Değişen | silüet (L4 ve L5 varyantı), aktif eylem seti, görünen tarif/aile seti, sakinin kıyafeti |
| Değişmeyen | seviye, kapasite, arsa, dış kaplama, sayaçlar |
| Değiştirme | bina panelinden, istendiği zaman; bedel **L4 Sikke maliyetinin yarısı**, malzemesiz; anında, animasyonlu |
| Kalıcılık | bir uzmanlıkta açılan tarif, parça ailesi, koleksiyon kaydı **kalıcıdır**; uzmanlık değişse de kullanılmaya devam eder. Değişen yalnızca binanın sunduğu eylemler ve görünümdür |
| Dünya etkisi | uzmanlık bonus/ceza vermez; iki seçenek güç olarak eşdeğer, içerik olarak farklıdır |
| Ölçüt | oynatma testinde iki seçeneğin seçilme oranı %30–%70 aralığında kalmalı; dışına çıkan çift yeniden tasarlanır |

### 3.7 Bina tabloları

Sütunlar: **AS / araştırma**, **Silüet** (görsel evrim), **Yeni eylem**, **Kapasite**, **Tarifler / açılımlar**, **Maliyet** (S = Sikke). Süre sütunu yoktur (K15).

#### Ev

| L | AS / araştırma | Silüet | Yeni eylem | Kapasite | Tarifler / açılımlar | Maliyet |
|---|---|---|---|---|---|---|
| 1 | 1 | Düz çatılı tek göz kulübe, tek pencere | Gardırop (kıyafet değiştir); uyu (gün evresini bir sonrakine ilerletir) | kıyafet yuvası 2 | 5 başlangıç dekoru | bedelsiz |
| 2 | 2 | Beşik çatı, baca, önde sundurma | Kombin kaydet ve tek dokunuşla değiştir; sundurmada otur | yuva 4 | dekor: posta kutusu, paspas | 160 S; odun 10, taş 6 |
| 3 | 9 / Yapı II | İki kat, balkon | Misafir ağırla (bir sakini eve çağır: dostluk + İlham); balkondan adaya bak (genel bakış kısayolu) | yuva 6; misafir 1 | dekor: balkon saksısı; aynada yüz/saç düzenleme evden | 260 S; odun 16, taş 10, tahta 6 |
| 4 | 15 | A: verandalı, salıncaklı geniş ev. B: çatı katı kuleli ev | A Bahçeli Ev: verandada kahvaltı (2 misafir, gurme XP); hayvanlar verandada uyur. B Kule Ev: kule penceresinden foto bakış noktası; manken vitrini | yuva 8; A misafir 2; B manken 2 | A: veranda mobilya ailesi. B: kule/çatı parça ailesi | 410 S; odun 24, tuğla 10, kumaş 8 |
| 5 | 21 / Yapı IV | Büyük ev: ışıklı pencereler, bahçe çiti, giriş feneri (uzmanlık varyantlı) | Ev buluşması (3 sakin + hayvanlar toplanır; büyük İlham); gece pencereler kendiliğinden yanar | yuva 10; misafir 3 | dekor: bahçe feneri; 1.2'de iç mekân girişi bu kapıdan | 660 S; tahta 16, tuğla 16, cam 8 |

#### Atölye

| L | AS / araştırma | Silüet | Yeni eylem | Kapasite | Tarifler / açılımlar | Maliyet |
|---|---|---|---|---|---|---|
| 1 | 3 | Açık tezgâh, üstünde tente | Zanaat; Yaratım Editörü; Serbest Atölye; Resim Tahtası | yaratım başına 40 parça | tahta; dekor: bank, tabure | 150 S; odun 8, taş 6 |
| 2 | 5 | Tezgâh + arkada alet duvarı, yarım çatı | Editörde kopyala ve ayna | 80 parça | kumaş, tuğla; dekor: masa, raf | 240 S; odun 10, taş 6, lif 6 |
| 3 | 10 / Yapı II | Çatılı, kapılı atölye, bacalı | Plan kaydet ve plan rafı; editörde gruplama ve şablon | 80 parça; plan rafı 10 | dekor: tezgâh; iç içe modül kaydı | 380 S; odun 16, taş 10, tahta 6 |
| 4 | 17 | A: kütük istifli, testere tezgâhlı ahşap atölye. B: örslü, körüklü, taş bacalı demirhane | A Marangoz: oymalı/kafes/kavisli ahşap parça ailesi üret. B Demirci: ferforje/zincir/dişli metal parça ailesi üret. İkisi: "aç ve değiştir" (hazır nesneyi sök) | 120 parça; plan rafı 20 | A: ahşap mobilya tarifleri. B: metal dekor ve fener tarifleri | 610 S; tahta 10, tuğla 10, metal 16 |
| 5 | 22 / Yapı IV | İki katlı usta atölyesi, vinç kolu, tabela (uzmanlık varyantlı) | Simetri modu (X/Z) | 150 parça; plan rafı 30 | dekor: usta sandığı; Canlandır davranış yuvası 8 | 980 S; tahta 16, tuğla 16, metal 24, kristal 8 |

Not: "plan rafı" Kur menüsündeki hızlı erişim rafıdır; yerel plan saklama yuvası (200) Atölye seviyesinden bağımsızdır (plan 4.11).

#### Depo

| L | AS / araştırma | Silüet | Yeni eylem | Kapasite | Tarifler / açılımlar | Maliyet |
|---|---|---|---|---|---|---|
| 1 | 4 | Branda altında sandık yığını | Depoya bak (resimli malzeme rafları) | ham 60, işlenmiş 20 | dekor: sandık | 200 S; odun 10, taş 6 |
| 2 | 7 | Raflı tahta baraka | Toplu sakla (alan seç -> içindeki dekorları envantere al) | ham 100, işlenmiş 40 | işlenmiş malzeme rafı görünümü | 320 S; odun 16, taş 10, tahta 4 |
| 3 | 12 / Yapı II | Çatılı ambar, çıkrıklı vinç | Set rafı (sık kullanılan dekor setini kaydet, Kur şeridine tek dokunuşla getir) | ham 160, işlenmiş 70; set 3 | dekor: fıçı | 510 S; taş 16, tahta 8, metal 10 |
| 4 | 18 | A: serin kiler, asılı kurutmalıklar. B: taş duvarlı maden ambarı, vagon | A Kiler: lif/odun/kil grubunda tavan +80; Kafe'ye teslim noktası (Kafe'den depoya erişim). B Maden Ambarı: taş/metal/kristal grubunda tavan +80; kilometre taşı projesine depodan doğrudan teslim | ham 240, işlenmiş 110; set 5 | A: kiler raf dekor ailesi. B: vagon ve ray dekor ailesi | 820 S; tuğla 12, tahta 12, metal 16 |
| 5 | 23 / Yapı IV | Büyük ambar, çatı feneri, dışarıda görünen dolu kasalar | Taşma sandığı (tavan doluyken toplanan malzeme kaybolmaz; sandığı boşalt) | ham 350, işlenmiş 160; taşma 20; set 8 | dışarıdaki kasalar stok doluluğunu gösterir | 1.310 S; tuğla 20, metal 24, cam 8 |

#### Usta Kulübesi

| L | AS / araştırma | Silüet | Yeni eylem | Kapasite | Tarifler / açılımlar | Maliyet |
|---|---|---|---|---|---|---|
| 1 | 10 / Yapı I | Çadır tente altında çizim masası | Kilometre taşı projesi yürüt (`docs/09`) | usta 1 | dekor: el arabası; KT1 | 900 S; odun 14, taş 10 |
| 2 | 12 | Alet kulübesi, duvarda asılı aletler | Bina dış kaplaması uygula | usta 1; ücretsiz kaplama 3 | dekor: merdiven; KT2 | 1.440 S; taş 16, tahta 6, metal 6 |
| 3 | 15 / Yapı II | İskeleli, iki bölmeli kulübe | Toplu taşı (alan seç -> tüm nesneleri birlikte taşı/döndür) | usta 2 | dekor: iskele kulesi; KT3, KT4 | 2.300 S; taş 24, tahta 10, metal 12 |
| 4 | 20 | A: taş yontu avlulu. B: kereste çatkılı, pergolalı | A Taş Ustası: kemer/duvar/sütun parça ailesi; "alanı düzle" toplu arazi yardımı. B Ahşap Ustası: çardak/pergola/iskele parça ailesi; köprü varyantları | usta 2 | A: taş kaplama seti. B: ahşap kaplama seti; KT5 | 3.690 S; tuğla 16, tahta 16, metal 20 |
| 5 | 24 / Yapı IV | Bayraklı usta loncası, küçük kule | Yeniden düzenleme (yedek düzen: adanın yerleşimini yuvaya kaydet ve geri çağır) | usta 3; düzen yuvası 2 | KT6 | 5.900 S; tuğla 24, metal 30, kristal 12 |

#### Bahçe

| L | AS / araştırma | Silüet | Yeni eylem | Kapasite | Tarifler / açılımlar | Maliyet |
|---|---|---|---|---|---|---|
| 1 | 1 | İki toprak tarh, küçük tabela | Topla (lif, çiçek); tohum koleksiyonu başlar | tarh 2 | dekor: saksı | bedelsiz |
| 2 | 4 | Çitli bahçe, korkuluk | Tohum seç (tarhın ürünü); **bitki fırçası** (`docs/16` 3.8) | tarh 4; serpme türü 3 | dekor: çalı çit, korkuluk | 130 S; odun 10, lif 6 |
| 3 | 9 / Doğa II | Kameriyeli bahçe, kuyu | Sula (sulanan tarh bir sonraki toplamada çift verir) | tarh 6; serpme türü 5 | dekor: kuyu; nadir tohumlar | 200 S; odun 16, taş 10, tahta 6 |
| 4 | 16 | A: kemerli gül yolu, renkli tarhlar. B: sıralı sebze yatakları, sırık ve file | A Çiçek Bahçesi: renk varyantlı çiçek yetiştir; kelebek ambiyansı. B Sebze Bostanı: sebze/meyve türleri yetiştir (Kafe tarif koleksiyonuna tür açar) | tarh 7; serpme türü 7 | A: çiçek dekor ailesi (6 renk). B: bostan dekor ailesi | 330 S; taş 24, tahta 10, kil 16 |
| 5 | 21 / Doğa IV | Büyük bahçe: çardak, arı kovanı, gece fenerleri | Melezle (iki çiçek türünden yeni renk varyantı keşfi -> koleksiyon) | tarh 8; serpme türü 8 | dekor: arı kovanı | 520 S; tahta 16, tuğla 16, cam 8 |

#### Koru & Taş Ocağı

| L | AS / araştırma | Silüet | Yeni eylem | Kapasite | Tarifler / açılımlar | Maliyet |
|---|---|---|---|---|---|---|
| 1 | 7 / Doğa I | Üç ağaç, kaya kümesi, kütük | Odun kes, taş kır, metal damarı kaz | ağaç 3, kaya 2, metal 1 | metal; dekor: kütük tabure | 500 S; odun 12, taş 10 |
| 2 | 10 | Kütük tezgâhı, el arabası, kil çukuru | Fidan dik (adada taşınabilir yabani kaynak noktası oluştur); kil kaz | ağaç 4, kaya 3, metal 1, kil 1; fidan 3 | düzenli kil; dekor: odun istifi | 800 S; odun 16, taş 12, lif 8 |
| 3 | 13 / Doğa II | Basamaklı taş ocağı, çıkrık | Kristal damarı kaz | ağaç 5, kaya 4, metal 2, kil 1, kristal 1 | kristal; dekor: taş yığını | 1.280 S; taş 20, tahta 8, metal 8 |
| 4 | 19 | A: sık ve uzun ağaçlı koru, mantarlı kütükler. B: tünel girişi, raylı vagon | A Orman Korusu: nadir ağaç türleri yetiştir (ağaç dekor tarifleri); mantar topla. B Maden Ocağı: damar ara (kısa vur-dinle etkileşimi, kristal/metal) | A ağaç 8, kaya 4. B kaya 6, metal 3, kristal 2 | A: 4 ağaç dekoru. B: maden lambası, vagon dekoru | 2.050 S; tahta 12, tuğla 10, metal 16 |
| 5 | 23 / Doğa IV | Su çarklı büyük koru-ocak (uzmanlık varyantlı) | Usta vuruş (isteğe bağlı ritimli toplama; başarılı vuruş ek malzeme) | toplam kaynak noktası 14; fidan 6 | dekor: su çarkı süsü | 3.280 S; tahta 18, metal 24, kristal 8 |

#### Hayvan Köşesi

| L | AS / araştırma | Silüet | Yeni eylem | Kapasite | Tarifler / açılımlar | Maliyet |
|---|---|---|---|---|---|---|
| 1 | 11 / Doğa I | Alçak çitli köşe, mama kabı | Dostluk yolu (mama/oyuncak bırak); ilk hayvanı çağır | aktif hayvan 1 | dekor: kuş yemliği | 1.100 S; odun 14, lif 10 |
| 2 | 13 | Küçük kulübe, su kabı | Oyun oyna (top at, ip salla) | aktif hayvan 2 | 2. hayvanın dostluk yolu | 1.760 S; odun 18, lif 14, tahta 6 |
| 3 | 16 / Doğa II | Tünelli, tırmanmalı oyun alanı | Hayvan kozmetiği tak | aktif hayvan 3; kozmetik yuvası 2 | dekor: hayvan yatağı; 3. hayvanın dostluk yolu | 2.820 S; taş 20, tahta 12, kumaş 8 |
| 4 | 20 | A: kuşluk kulesi, tünekler. B: engel parkuru, rampa | A Kuş Evi: kuş sürüsünü uçur (ada üstünde sürü uçuşu). B Pati Parkı: numara öğret (yeni hayvan animasyonları) | aktif hayvan 3; kozmetik yuvası 3 | A: kuş dekor ailesi. B: parkur dekor ailesi | 4.510 S; tahta 16, kumaş 14, tuğla 14 |
| 5 | 24 / Doğa IV | Çeşmeli hayvan bahçesi, gece lambaları | Hayvanla gez (hayvan seni gizli bir keşfe götürür) | aktif hayvan 3; kozmetik yuvası 4 | hayvan keşifleri koleksiyon sayfası | 7.210 S; tuğla 22, kumaş 20, cam 12 |

Aktif hayvan tavanı 3'tür (plan 3.7, performans); L4 ve L5 sayıyı değil davranış ve içeriği büyütür.

#### İskele

| L | AS / araştırma | Silüet | Yeni eylem | Kapasite | Tarifler / açılımlar | Maliyet |
|---|---|---|---|---|---|---|
| 1 | 9 / Doğa I | Kısa tahta iskele, bir babalı | Balık tut (mini oyun); kabuk topla | balık türü 6 | dekor: iskele tahtası yolu | 700 S; odun 14, lif 8 |
| 2 | 11 | Ucunda küçük kulübe | Yem seç (yeme göre tür) | tür 12 | dekor: balık ağı askısı | 1.120 S; odun 18, lif 10, tahta 6 |
| 3 | 14 / Doğa II | Uzun iskele, direk feneri | Gece balıkçılığı (gece türleri) | tür 18 | dekor: şamandıra | 1.790 S; tahta 12, metal 10, kumaş 6 |
| 4 | 19 | A: kayıklı, ağ kurutmalı barınak. B: dalış platformu, merdiven | A Balıkçı Barınağı: kayıkla açıl (açık su türleri). B Dalış İskelesi: dal (su altı kabuk ve istiridye koleksiyonu) | tür 22 | A: kayık ve ağ dekor ailesi. B: mercan ve deniz yıldızı dekor ailesi | 2.870 S; tahta 18, metal 16, kumaş 12 |
| 5 | 24 / Doğa IV | Akvaryum havuzlu büyük iskele | Akvaryuma koy (yakalanan türleri sergile) | tür 24; akvaryum 8 | akvaryum sergisi koleksiyon sayfası | 4.590 S; tahta 24, metal 22, cam 12 |

#### Kütüphane

| L | AS / araştırma | Silüet | Yeni eylem | Kapasite | Tarifler / açılımlar | Maliyet |
|---|---|---|---|---|---|---|
| 1 | 6 | Tente altında raf ve koltuk | Oku (İlham); araştırma yap | İlham tavanı 120; araştırma kademe I | dekor: kitap yığını | 400 S; odun 12, taş 8 |
| 2 | 9 | Tek odalı taş kütüphane | Öykü dinle (sakin resimli öykü anlatır) | İlham tavanı 160; kademe II | sakin öyküleri rafı | 640 S; odun 14, taş 10, tahta 4 |
| 3 | 13 / Bilgi II | İki kat, küçük kubbe | İlham kartı çek (resimli yapı önerisi) | İlham tavanı 200; kademe III | dekor: okuma koltuğu; İlham kartları destesi | 1.020 S; taş 16, tahta 8, tuğla 6 |
| 4 | 18 | A: harita odalı, rulo raflı arşiv. B: kemerli, açık hava okuma avlusu | A Arşiv: haritaya bak (keşif işaretli parsellerin ödülünü önceden gösterir; keşif ipuçları). B Okuma Bahçesi: birlikte oku (sakinlerle; dostluk) | İlham tavanı 250; kademe IV | A: harita ve küre dekor ailesi. B: açık hava okuma mobilyası | 1.640 S; tuğla 14, tahta 12, kumaş 8 |
| 5 | 23 / Bilgi IV | Kuleli büyük kütüphane | Kendi kitabın (yaratım portfolyondan resimli kitap; rafta sergilenir) | İlham tavanı 300; kademe V | 1.0 araştırma ağacının tamamı (`docs/65`) | 2.620 S; tuğla 20, tahta 18, cam 10 |

#### Laboratuvar

| L | AS / araştırma | Silüet | Yeni eylem | Kapasite | Tarifler / açılımlar | Maliyet |
|---|---|---|---|---|---|---|
| 1 | 14 / Bilgi I | Deney tezgâhı, imbik, küçük baca | Cam üret | yüzey efekti 0 | cam; dekor: deney şişeleri | 2.000 S; taş 18, metal 10, kristal 4 |
| 2 | 16 | Kubbeli küçük laboratuvar | Yüzey efekti karıştır (metalik, sedef, mat/parlak) | efekt 3 | efektler editörde ve dekorda kullanılır | 3.200 S; tuğla 8, metal 14, kristal 6 |
| 3 | 18 / Bilgi II | Borulu, çift bacalı yapı | Deney yap (3 malzemeyi birleştir -> keşif kartı) | efekt 5; deney 12 | dekor: cam fanus lamba; parlayan cam parça | 5.120 S; tuğla 12, metal 18, cam 8 |
| 4 | 21 | A: renkli şişeli, kazanlı simya evi. B: dişli çarklı, anten kollu atölye | A Simya Atölyesi: renkli cam ve parlayan yüzey üret. B Mekanik Laboratuvarı: mekanizma parçası üret (dişli, yay, kol) | efekt 7; deney 20 | A: vitray parça ailesi. B: Canlandır için 3 yeni davranış | 8.190 S; tuğla 18, metal 24, cam 12 |
| 5 | 25 / Bilgi IV | Gözlem kuleli enstitü | Ayna ve krom yüzey üret; deney defteri (tüm keşif kartları) | efekt 9; deney 30 | deney koleksiyon sayfası | 13.110 S; tuğla 26, cam 20, kristal 14 |

Renk paleti ilk günden tamdır (K20); Laboratuvar renk değil **yüzey efekti** açar.

#### Gözlemevi

| L | AS / araştırma | Silüet | Yeni eylem | Kapasite | Tarifler / açılımlar | Maliyet |
|---|---|---|---|---|---|---|
| 1 | 12 / Bilgi I | Platform üstünde teleskop | Gök Kadranı: gün evresi seç; yıldızlara bak (gece keşfi) | evre 4 | dekor: bahçe teleskobu | 1.400 S; taş 16, metal 8 |
| 2 | 14 | Küçük kubbe | Gök Kadranı: hava seç (açık, bulutlu, yağmur) | hava ön ayarı 3 | yağmur birikintisi keşifleri | 2.240 S; taş 20, metal 10, tahta 6 |
| 3 | 17 / Bilgi II | Döner kubbe, yarık açıklık | Takımyıldız birleştir (nokta birleştirme) | takımyıldız 12 | dekor: yıldız feneri | 3.580 S; tuğla 10, metal 16, cam 6 |
| 4 | 20 | A: yarım küre planetaryum. B: rüzgâr güllü, ölçüm balonlu istasyon | A Yıldız Evi: gece göğü ön ayarı seç (kuyruklu yıldız, kuzey ışıkları). B Hava İstasyonu: hava olayı seç (kar, sis, gökkuşağı) | A gök ön ayarı 4. B hava ön ayarı 6 | A: yıldız dekor ailesi. B: rüzgâr gülü ve fırıldak dekor ailesi | 5.730 S; tuğla 16, metal 22, cam 10 |
| 5 | 24 / Bilgi IV | Çift kubbe, gece ışık huzmesi | Gök olayı çağır (kayan yıldız yağmuru: nadir gece keşifleri görünür) | takımyıldız 24 | gök keşifleri koleksiyon sayfası | 9.180 S; tuğla 24, cam 16, kristal 12 |

#### Müzik Stüdyosu

| L | AS / araştırma | Silüet | Yeni eylem | Kapasite | Tarifler / açılımlar | Maliyet |
|---|---|---|---|---|---|---|
| 1 | 15 / Sanat I | Küçük sahne, davul | Ritim oyunu; ada müziği katmanı seç | katman 2 | dekor: müzik kutusu | 2.400 S; odun 20, tahta 6, kumaş 4 |
| 2 | 17 | Hoparlörlü stüdyo kulübesi | Plak çal (plak koleksiyonu) | katman 4; plak 8 | plak koleksiyon sayfası | 3.840 S; tahta 10, kumaş 8, metal 12 |
| 3 | 19 / Sanat II | Cam cepheli, çatı antenli | Birlikte çal (sakinler eşlik eder); bölgeye müzik katmanı ata | katman 6; plak 16 | dekor: rüzgâr çanı | 6.140 S; tahta 14, kumaş 12, metal 20, cam 6 |
| 4 | 22 | A: açık hava sahnesi, ışık direkleri. B: ses yalıtımlı kayıt odası, mikrofon kulesi | A Konser Sahnesi: mini konser ver (sakinler ve ziyaretçiler toplanır). B Kayıt Odası: ses kaydet (Canlandır "ses çıkar" için yeni ses seti) | katman 7; plak 20 | A: sahne ve ışık dekor ailesi. B: çalgı dekor ailesi | 9.830 S; tahta 22, kumaş 18, metal 28, cam 10 |
| 5 | 25 / Sanat IV | Işıklı müzik evi, çatıda nota heykeli | Ada şarkısı kaydet (katman düzenini amblemle sakla, tek dokunuşla çağır) | katman 8; şarkı yuvası 3; plak 24 | 1.1'de Ezgi Kutusu bu binaya bağlanır | 15.730 S; tahta 34, kumaş 26, cam 16, kristal 12 |

#### Spor Sahası

| L | AS / araştırma | Silüet | Yeni eylem | Kapasite | Tarifler / açılımlar | Maliyet |
|---|---|---|---|---|---|---|
| 1 | 16 / Hareket I | Çim saha, tek kale | Top oyna | emote 2 | dekor: kale | 2.800 S; odun 20, lif 16, kumaş 4 |
| 2 | 18 | Çizgili saha, tribün bankı | Saha kaplaması değiştir (futbol, basket) | kaplama 2; emote 4 | dekor: basket potası | 4.480 S; tahta 10, metal 12, kumaş 8 |
| 3 | 20 / Hareket II | Aydınlatma direkli saha, tabela | Birlikte oyna (sakinler katılır; puan tablosu yok) | kaplama 3 (tenis); emote 6 | yürüyüş animasyonu 1 | 7.170 S; tahta 14, metal 20, tuğla 12 |
| 4 | 22 | A: koşu pisti çevreli saha. B: trambolinli, denge aletli açık salon | A Atletizm Pisti: koş (koşu ve yürüyüş animasyon seti). B Jimnastik Salonu: zıpla ve dengele (akrobatik emote seti) | emote 10 | A: pist ve engel dekor ailesi. B: jimnastik aleti dekor ailesi | 11.470 S; tuğla 22, metal 30, kumaş 18 |
| 5 | 25 / Hareket IV | Mini stadyum, bayrak direkleri | Parkur kur (adaya spor istasyonları koy, parkuru koş) | emote 12; istasyon 6 | spor istasyonu dekor ailesi | 18.350 S; tuğla 34, metal 40, cam 16 |

#### Kafe

| L | AS / araştırma | Silüet | Yeni eylem | Kapasite | Tarifler / açılımlar | Maliyet |
|---|---|---|---|---|---|---|
| 1 | 5 | Şemsiyeli tezgâh | İstek al (ziyaretçi isteği -> Sikke) | aynı anda istek 1; tarif 4; oturma 2 | dekor: bahçe masası | 300 S; odun 10, lif 6 |
| 2 | 8 | Tenteli büfe, iki masa | İkram hazırla (tarif seç, ziyaretçiye sun) | istek 2; tarif 8; oturma 4 | dekor: şemsiye | 480 S; odun 12, taş 8, kumaş 4 |
| 3 | 13 / Topluluk II | Çatılı dükkân, vitrin | Günün menüsü (vitrindeki tarif ziyaretçi türünü belirler) | istek 3; tarif 14; oturma 6 | dekor: sandalye | 770 S; tahta 8, tuğla 6, kumaş 6 |
| 4 | 18 | A: fırın bacalı, pasta vitrinli. B: çardaklı, semaverli bahçe | A Pastane: pasta süsle (resimli süsleme etkileşimi). B Çay Bahçesi: çay servisi (uzun oturma, sakin sohbetleri) | istek 3; tarif 20; oturma 8 | A: pasta ve vitrin dekor ailesi. B: çardak ve semaver dekor ailesi | 1.230 S; tahta 12, tuğla 12, kumaş 10 |
| 5 | 23 / Topluluk IV | Bahçeli, ışık zincirli kafe | Özel gün sofrası (bir sakinin öykü adımını kutla) | istek 4; tarif 24; oturma 8 | tarif koleksiyon sayfası tamamlanabilir | 1.970 S; tuğla 18, kumaş 16, cam 8 |

#### Pazar

| L | AS / araştırma | Silüet | Yeni eylem | Kapasite | Tarifler / açılımlar | Maliyet |
|---|---|---|---|---|---|---|
| 1 | 13 / Topluluk I | Tek tezgâh, terazi | Fazla malzeme sat | satış türü: ham | — (eylemin kendisi) | 1.700 S; odun 16, lif 12 |
| 2 | 15 | İki tezgâh, renkli tente | Tüccardan al (dönen raf; yenilenme kuralı `docs/24`) | raf 3 | dekor: tezgâh tentesi; Pazar'a özel 6 dekor dönüşümlü | 2.720 S; taş 16, tahta 8, kumaş 6 |
| 3 | 17 / Topluluk II | Kapalı çarşı, kemerli giriş | Sipariş ver (istediğin ham malzemeyi Sikke ile al; sınır `docs/24`) | raf 6; satış: işlenmiş de | tema kaplaması rafı | 4.350 S; tahta 12, kumaş 10, tuğla 10 |
| 4 | 21 | A: eski eşya dolu dükkân, asılı fenerler. B: tahtalı, kasalı borsa tezgâhı | A Antikacı: eski eşya al (nadir dekor tarifleri, koleksiyon parçaları). B Malzeme Borsası: takas et (ham malzemeyi başka ham malzemeye çevir) | raf 8 | A: antika dekor ailesi. B: kasa ve terazi dekor ailesi | 6.960 S; tahta 18, kumaş 16, tuğla 16 |
| 5 | 24 / Topluluk IV | Saat kuleli pazar | Pazar kur (üç tüccar birden gelir; etkinlik jetonu dükkânı burada açılır) | raf 9; tüccar 3 | Anı Dükkânı rafı | 11.140 S; tuğla 24, kumaş 22, cam 12 |

#### Meydan

| L | AS / araştırma | Silüet | Yeni eylem | Kapasite | Tarifler / açılımlar | Maliyet |
|---|---|---|---|---|---|---|
| 1 | 17 / Topluluk I | Taş döşeli alan, ilan panosu | Haftalık yaratıcı temaya bak (İlham kartı + foto görevi); etkinlik başlat | pano 1 | etkinlik çerçevesi | 3.200 S; taş 40, tuğla 8 |
| 2 | 19 | Ortada çeşme, banklar | Etkinlik dükkânı (jeton harca) | dükkân rafı 6 | dekor: meydan çeşmesi | 5.120 S; taş 48, tuğla 12, metal 12 |
| 3 | 21 / Topluluk II | Sahne, flama direkleri | Yaratım sergile (kaideye kendi yaratımını koy; sakinler gelir, tepki verir) | kaide 3 | sergi tepkileri | 8.190 S; tuğla 20, tahta 14, kumaş 12 |
| 4 | 23 | A: çadırlı, ışık zincirli alan. B: heykel kaideli, çerçeveli açık galeri | A Festival Alanı: süsle (mevsim süsleri meydana tek dokunuşla kurulur). B Sanat Meydanı: resim as (Resim Tahtası çizimlerini çerçevede sergile) | A kaide 3. B kaide 6, çerçeve 6 | A: festival dekor ailesi. B: kaide ve çerçeve dekor ailesi | 13.110 S; tuğla 28, kumaş 22, metal 24, cam 10 |
| 5 | 25 / Topluluk IV | Anıt kaideli büyük meydan, saat direği | Ada şenliği başlat (istediğin an: tüm sakinler toplanır, müzik, konfeti) | kaide A 4 / B 8 | 2.0'da Usta İşi kaidesi | 20.970 S; tuğla 40, kumaş 28, cam 20, kristal 16 |

#### Terzi (1.1)

| L | AS / araştırma | Silüet | Yeni eylem | Kapasite | Tarifler / açılımlar | Maliyet |
|---|---|---|---|---|---|---|
| 1 | 9 / Sanat I | Dikiş tezgâhı, kumaş topları | Kıyafet dik | kıyafet tarifi 6 | temel üst/alt tarifleri | 800 S; odun 12, lif 14 |
| 2 | 11 | Mankenli küçük dükkân | Baskı uygula (Resim Tahtası çizimini kıyafete bas) | tarif 12; baskı yuvası 4 | baskılı tişört ailesi | 1.280 S; tahta 6, kumaş 6, lif 16 |
| 3 | 14 / Sanat II | İki katlı, vitrinli | Kesim değiştir (kol boyu, etek boyu, bolluk) | tarif 20; baskı 8 | ceket ve etek aileleri | 2.050 S; tahta 10, kumaş 12, metal 8 |
| 4 | 19 | A: şapka kalıplı, tüylü vitrin. B: boya kazanlı, kumaş askılı avlu | A Şapkacı: şapka ve aksesuar dik. B Kumaş Boyahanesi: desenli kumaş üret (kareli, puantiyeli; kıyafet ve döşemede) | tarif 28 | A: şapka/çanta ailesi. B: desenli halı ve minder ailesi | 3.280 S; tahta 14, kumaş 20, tuğla 12 |
| 5 | 23 / Sanat IV | Moda evi, döner vitrin | Defile (sakinler senin tasarladığın kıyafetleri giyer) | tarif 36; baskı 12 | kıyafet koleksiyon sayfası tamamlanabilir | 5.240 S; tuğla 20, kumaş 28, cam 12 |

#### Liman (1.1)

| L | AS / araştırma | Silüet | Yeni eylem | Kapasite | Tarifler / açılımlar | Maliyet |
|---|---|---|---|---|---|---|
| 1 | 12 / Topluluk I | Rıhtım, bağlı kayık, sepetli küçük balon | Keşif Balonu gezisi (beklemesiz mini oyun -> malzeme, keşif) | rota 1 | Varış Noktası rıhtıma bağlanır | 1.500 S; odun 18, taş 14 |
| 2 | 14 | Liman kulübesi, bayrak direği | Örnek adalara açıl (gömülü adaları buradan gez) | rota 1; örnek ada listesi | hatıra pulu koleksiyonu | 2.400 S; taş 20, tahta 8, metal 8 |
| 3 | 17 / Topluluk II | Uzun rıhtım, uçta fener | Rota seç (kıyı, açık deniz, bulut üstü) | rota 3 | rotaya özgü keşifler | 3.840 S; tahta 14, tuğla 10, metal 14 |
| 4 | 21 | A: büyük balon kulesi, halat makarası. B: çok direkli yelkenli rıhtımı | A Balon İstasyonu: uzun gezi (2 yeni rota, nadir malzeme). B Yelkenli Rıhtımı: konuk çağır (özel konuk ziyaretçiler) | A rota 5. B konuk türü 4 | A: balon ve bulut parça ailesi. B: denizci dekor ailesi | 6.140 S; tahta 20, tuğla 16, kumaş 14 |
| 5 | 25 / Topluluk IV | Büyük liman, gümrük kulesi | Şişe mektubu (plan kodunu resimli kartla dışa ver / içe al; ebeveyn kapısı arkasında) | pul 24 | 1.5'te arkadaş ziyareti, 2.0'da dünya haritası bu binadan | 9.830 S; tuğla 24, metal 30, cam 12 |

#### Müze (1.1)

| L | AS / araştırma | Silüet | Yeni eylem | Kapasite | Tarifler / açılımlar | Maliyet |
|---|---|---|---|---|---|---|
| 1 | 13 / Bilgi I | Tek salon, basamaklı giriş | Koleksiyon sergile (vitrine koy -> kalıcı Canlılık Puanı) | vitrin 6 | dekor: sergi kaidesi | 1.800 S; taş 20, tahta 6 |
| 2 | 15 | Sütunlu giriş | Kendi yaratımını sergile | vitrin 12; kaide 2 | dekor: bilgi levhası (amblemli) | 2.880 S; taş 26, tuğla 8, tahta 8 |
| 3 | 18 / Bilgi II | İki kanatlı yapı | Sergi turu (rehber sakin ziyaretçileri gezdirir) | vitrin 20; kaide 3 | ziyaretçi türü: meraklı gezgin | 4.610 S; tuğla 14, metal 10, cam 6 |
| 4 | 22 | A: iskelet kemerli, fosil avlulu. B: tavan ışıklıklı galeri | A Doğa Tarihi: fosil birleştir (parça eşleştirme; keşif koleksiyonu). B Sanat Galerisi: sergi düzenle (çizim ve yaratımları duvar/kaide düzenine yerleştir) | A vitrin 26. B kaide 6, çerçeve 8 | A: fosil ve kabuk dekor ailesi. B: galeri mobilyası | 7.370 S; tuğla 20, cam 10, kumaş 12 |
| 5 | 25 / Bilgi IV | Kubbeli büyük müze | Gece müzesi (gece özel ışıklandırma ve gece keşfi) | vitrin 32 | müze koleksiyon sayfası | 11.800 S; tuğla 28, cam 18, kristal 12 |

#### Sanat Stüdyosu (1.1)

| L | AS / araştırma | Silüet | Yeni eylem | Kapasite | Tarifler / açılımlar | Maliyet |
|---|---|---|---|---|---|---|
| 1 | 15 / Sanat I | Tente altında şövale | Desen boya (yeni parametrik desen üret) | desen +4 | dekor: şövale | 2.400 S; odun 20, kil 12, kumaş 4 |
| 2 | 17 | Geniş pencereli atölye | Yüzey kaplaması üret (ahşap damarı, örgü, mozaik) | kaplama 3 | kaplamalar editörde | 3.840 S; tahta 10, kil 16, kumaş 8 |
| 3 | 19 / Sanat II | Cam tavanlı stüdyo | Damga yap (Resim Tahtası için kendi damgan) | kaplama 6; damga 8 | damga setleri | 6.140 S; tahta 14, tuğla 12, cam 6 |
| 4 | 22 | A: fırınlı, çömlek raflı. B: iskeleli, büyük duvar panolu | A Seramik Atölyesi: çömlek çevir (kil -> çömlek/karo; sır efektleri). B Duvar Resmi Atölyesi: büyük resim yap (2x2 tahtayı tek resim olarak birleştir) | kaplama 8; damga 12 | A: seramik dekor ve karo ailesi. B: duvar panosu ve pano çerçevesi ailesi | 9.830 S; tahta 22, tuğla 20, cam 10 |
| 5 | 25 / Sanat IV | Heykel bahçeli sanat evi | Kaplama karıştır (iki kaplamadan yenisini türet) | kaplama 12; damga 16 | 1.2'de desen üreteci bu binada | 15.730 S; tuğla 30, cam 16, kristal 12 |

#### Foto Stüdyosu (1.2)

| L | AS / araştırma | Silüet | Yeni eylem | Kapasite | Tarifler / açılımlar | Maliyet |
|---|---|---|---|---|---|---|
| 1 | 16 / Sanat I | Fon perdesi, tripod | Poz seç (stüdyo pozları foto modunda) | poz +6 | dekor: tripod | 2.800 S; odun 20, kumaş 6, metal 8 |
| 2 | 18 | Küçük stüdyo, ışık şemsiyesi | Filtre ve çerçeve seç | filtre +6; çerçeve +6 | paylaşım kartı şablonu 2 | 4.480 S; tahta 10, kumaş 10, cam 4 |
| 3 | 20 / Sanat II | Işık direkli stüdyo | Portre çek (fon seçerek karakter kartı) | fon 8; poz +12 | karakter kartı şablonları | 7.170 S; tahta 14, metal 18, cam 8 |
| 4 | 23 | A: çoklu fonlu portre salonu. B: gizlenme kulübesi, uzun objektif | A Portre Stüdyosu: grup pozu (sakin ve hayvanlarla). B Doğa Fotoğrafçısı: yakın çekim (hayvan ve keşif foto görevleri) | A grup pozu 6. B foto görevi 12 | A: stüdyo dekor ailesi. B: doğa fotoğrafı koleksiyon sayfası | 11.470 S; tuğla 20, kumaş 18, cam 12 |
| 5 | 26 / Sanat IV | Perdeli küçük sinema cepheli stüdyo | Klip şablonu seç (yörünge klibi kamera yolları) | kamera yolu 8 | açık hava perde dekoru | 18.350 S; tuğla 30, cam 20, kristal 14 |

#### Sera (1.2)

| L | AS / araştırma | Silüet | Yeni eylem | Kapasite | Tarifler / açılımlar | Maliyet |
|---|---|---|---|---|---|---|
| 1 | 18 / Doğa I | Alçak cam tünel | Nadir bitki yetiştir | yatak 2; nadir tür 4 | dekor: cam fanus saksı | 3.400 S; tahta 8, metal 10, cam 8 |
| 2 | 20 | Beşik çatılı cam ev | Mevsim dışı çiçek aç | yatak 3; tür 8 | mevsim çiçekleri her temada | 5.440 S; tahta 12, metal 14, cam 12 |
| 3 | 22 / Doğa II | Kubbeli sera | İklim odası seç (tropik, kurak, nemli) | yatak 4; tür 14 | iklim grubuna özgü bitki dekorları | 8.700 S; tuğla 14, metal 20, cam 18 |
| 4 | 25 | A: yüksek palmiye kubbesi. B: yarı gömülü, loş mahzen | A Botanik Bahçesi: dev bitki yetiştir (büyük bitki dekorları). B Mantar ve Eğrelti Mahzeni: gece parlayan bitki yetiştir | yatak 5; tür 20 | A: dev bitki ailesi. B: parlayan bitki ailesi (ışık verir) | 13.930 S; tuğla 22, metal 28, cam 26 |
| 5 | 28 / Doğa IV | Çok kubbeli palmiye evi | Tohum bankası (koleksiyondaki her bitkiyi serpme türü olarak kullan) | yatak 6; tür 24 | tüm tohumlar bitki fırçasında | 22.280 S; tuğla 32, cam 36, kristal 16 |

#### Plaj & Havuz (1.2)

| L | AS / araştırma | Silüet | Yeni eylem | Kapasite | Tarifler / açılımlar | Maliyet |
|---|---|---|---|---|---|---|
| 1 | 19 / Hareket I | Kumsal, iki şezlong, şemsiye | Dinlen (İlham); kumdan kale yap (Kolay Yapı kum parçaları) | şezlong 2 | kum parça ailesi | 3.800 S; odun 24, lif 20, kumaş 8 |
| 2 | 21 | Ahşap platform, soyunma kabini | Yüz (yüzme animasyon seti) | şezlong 4 | mayo kıyafet ailesi; dekor: can simidi | 6.080 S; taş 30, tahta 12, kumaş 12 |
| 3 | 23 / Hareket II | Havuz, atlama tahtası | Atla ve kay (su kaydırağı) | şezlong 4; havuz 1 | havuz kenarı dekor ailesi | 9.730 S; tuğla 16, tahta 16, cam 8 |
| 4 | 26 | A: sörf tahtası raflı kulübe. B: sıcak havuzlu, hamaklı bahçe | A Sörf Kulübü: sörf yap (dalga etkileşimi, sörf emote seti). B Spa Bahçesi: sıcak havuzda dinlen (en yüksek İlham etkinliği) | şezlong 6 | A: sörf dekor ailesi. B: spa dekor ailesi | 15.560 S; tuğla 24, kumaş 22, cam 12 |
| 5 | 29 / Hareket IV | Plaj kulübü, ışık zincirli iskele | Plaj buluşması (sakinler toplanır, müzik, gün batımı foto noktası) | şezlong 6 | yaz koleksiyon sayfası | 24.900 S; tuğla 34, cam 20, kristal 14 |

#### Oyun Parkı (1.2)

| L | AS / araştırma | Silüet | Yeni eylem | Kapasite | Tarifler / açılımlar | Maliyet |
|---|---|---|---|---|---|---|
| 1 | 20 / Hareket I | Salıncak, kum havuzu | Salla; çocuk sakinler gelir | çocuk sakin 1 | dekor: kum kovası | 4.200 S; odun 24, metal 10, kumaş 6 |
| 2 | 22 | Kaydırak, tahterevalli | Saklambaç (mini oyun) | çocuk sakin 2 | dekor: tahterevalli | 6.720 S; tahta 12, metal 16, kumaş 10 |
| 3 | 24 / Hareket II | Tırmanma kulesi, ağ | Tırman ve kay (parkur) | çocuk sakin 2; alet 5 | dekor: tırmanma ağı | 10.750 S; tahta 18, metal 24, tuğla 12 |
| 4 | 27 | A: ağaç ev, ip köprüler. B: atlıkarınca, küçük dönme dolap | A Macera Parkı: ip köprüden geç (ağaç ev keşifleri). B Lunapark Köşesi: atlıkarıncaya bin | çocuk sakin 3; alet 7 | A: ağaç ev parça ailesi. B: lunapark parça ailesi | 17.200 S; tahta 26, metal 32, kumaş 20 |
| 5 | 30 / Hareket IV | Büyük park, bayraklı giriş takı | Kendi oyuncağın (Canlandır'lı yaratımını parka tak; çocuk sakinler kullanır) | oyuncak yuvası 3 | oyun koleksiyon sayfası | 27.530 S; tuğla 34, metal 44, cam 16 |

### 3.8 Bina açılımlarındaki dekor tarifleri (1.0)

`docs/16` 3.2'deki "bina seviyesi açılımı: 44" satırının dağılımı:

| Bina | Adet | Bina | Adet |
|---|---|---|---|
| Ev | 4 | Kütüphane | 2 |
| Atölye | 6 | Laboratuvar | 2 |
| Depo | 2 | Gözlemevi | 2 |
| Usta Kulübesi | 3 | Müzik Stüdyosu | 2 |
| Bahçe | 5 | Spor Sahası | 2 |
| Koru & Taş Ocağı | 4 | Kafe | 3 |
| Hayvan Köşesi | 2 | Pazar | 1 |
| İskele | 3 | Meydan | 1 |

Toplam 44. Tablolarda "dekor:" ile yazılanlar bu sayıya girer; uzmanlaşma aileleri ayrı sayılır (aile = parça veya dekor grubu, `docs/16` ve `docs/14` kataloglarında).

### 3.9 L6–7 (1.1+, taslak kural)

- Aynı değişmezler (3.1) geçerlidir. Sikke: `base * 1.6^5` (x10,49) ve `base * 1.6^6` (x16,78).
- AS kapıları 28–40 aralığına yayılır: `L6 = min(max(aç+18, 28), 38)`, `L7 = min(max(aç+22, 32), 40)` (`docs/24` §3.3). Sürüm tavanlarıyla: 1.1 (AS 28) aç <= 10 binalar L6; 1.2 (AS 32) aç <= 14 L6, aç <= 10 L7; 1.3 (AS 36) aç <= 18 L6, aç <= 14 L7; 1.4 (AS 40) tüm binalar L7.
- L6–7 uzmanlaşmayı derinleştirir (uzmanlık başına birer yeni eylem), yeni uzmanlık eklemez.
- Tabloları 1.1 içerik dokümanında yazılır; bu dosyaya eklenir.

## 4. Veri

```json
{
  "buildingId": "building.cafe",
  "level": 3,
  "silhouetteId": "sil.cafe.l3",
  "requires": { "as": 13, "research": { "branch": "yasam", "tier": 2 } },
  "cost": { "sikke": 770, "materials": { "res.plank": 8, "res.brick": 6, "res.cloth": 6 } },
  "newActions": ["action.cafe.daily_menu"],
  "capacity": { "requests": 3, "recipes": 14, "seats": 6 },
  "unlocks": [
    { "type": "recipe", "id": "deco.seat.cafe_chair_01" },
    { "type": "system", "id": "cafe.menu" }
  ],
  "interactionPoints": [ { "type": "sıra", "count": 3 }, { "type": "otur", "count": 6 } ]
}
```

```json
{
  "id": "spec.cafe.patisserie",
  "buildingId": "building.cafe",
  "nameKey": "spec.cafe.patisserie.name",
  "silhouettes": { "4": "sil.cafe.l4a", "5": "sil.cafe.l5a" },
  "actions": ["action.cafe.decorate_cake"],
  "unlocks": [ { "type": "family", "id": "family.deco.patisserie" } ],
  "respecCost": { "sikke": 615 }
}
```

- `respecCost.sikke` = L4 Sikke / 2 (doğrulayıcı hesaplar).
- Oyuncu durumu `docs/10` 4'teki `buildings` kaydıdır: `level`, `spec`, `specsUnlocked[]`.
- Komutlar: `building.upgrade {id, expectedLevel, spec?}`, `building.specialize` (L4 içinde), `building.respecialize {id, spec}`.
- `expectedLevel` komutu idempotent yapar: mevcut seviye beklenenle uyuşmuyorsa reddedilir.
- Açılımlar (`unlocks`) komut işlenirken tek tek verilir ve her biri "zaten var" durumuna dayanıklıdır (yeniden verme çoğaltma yaratmaz).

## 5. Hata durumları

| Hata | Neden | Önleme | Tespit | Kurtarma |
|---|---|---|---|---|
| "Sadece sayı" seviyesi | içerik hatası | D2, D3 | CI | derleme kırılır |
| Çift yükseltme | çift dokunuş | `expectedLevel` | komut reddi | tek seviye artar, tek maliyet düşer |
| Maliyet düştü, seviye artmadı | kesinti | tek atomik komut | günlük tekrar oynatma | ya tümü ya hiç |
| Animasyon sırasında kapanma | oyuncu çıktı | state komutta | yükleme | bina yeni seviyede; animasyon yinelenmez |
| Eksik silüet | içerik eksik | D1, D10 | CI; çalışma zamanı | bir önceki silüet + tanılama kaydı; eylemler yine açılır |
| Şartsız yükseltme isteği | UI/state yarışı, oynanmış istemci | komutta yeniden denetim | komut reddi | hiçbir şey harcanmaz; önizleme eksikleri gösterir |
| Malzeme Depo tavanının üstünde | denge hatası | D8 | CI | derleme kırılır |
| Kaynağı olmayan malzeme isteniyor | denge hatası | D7 | CI | derleme kırılır |
| Uzmanlık kimliği bilinmiyor | sürüm farkı | kimlikler silinmez | yükleme | `spec` korunur, bina L4 genel silüetle (A) çizilir, eylemler gizlenir |
| Uzmanlık değiştirmede Sikke yetersiz | — | düğme uyur, bedel resimli | komut | değişmez |
| Açılım zaten var | başka kaynaktan açılmış | açılım idempotent | — | sessizce geçilir, çoğaltma yok |
| Seviye aralık dışı | bozuk kayıt | şema 1..5 (1.1–1.2'de 1..7) | yükleme | en yakın geçerli seviyeye kırpılır, tanılama kaydı |
| Kapasite düşüşü | uzmanlık değişimi sonrası yuva sayısı azaldı | kapasite uzmanlıktan bağımsız tutulur; bağımlı olanlar (kaide sayısı) için fazlalık korunur | komut | fazla öğeler yerinde kalır, yenisi eklenemez; hiçbir şey silinmez |
| Yükseltme STORED binada | UI hatası | düğme gizli | komut reddi | "önce adaya koy" piktogramı |

## 6. Test ve kabul ölçütleri

- İçerik doğrulayıcı D1–D12: 1.0'ın 16 binası x 5 seviye x 2 uzmanlık için 0 hata.
- Formül testi: 3.2 tablosu formülden birebir üretilir.
- Malzeme testi: her maliyet satırı için D7 ve D8.
- Silüet testi: her binanın 7 silüeti tek renk dolguda birbirinden ayırt edilir (benzerlik skoru eşiğin altında); 24/32/48/64 px ikon render'ı okunur.
- Özellik tabanlı: rastgele yükselt/uzmanlaş/uzmanlık değiştir/sakla/koy dizileri -> seviye azalmaz; açılan tarif kaybolmaz; kaynak negatif olmaz; toplam harcama = tablolar.
- Öldürme testi: `building.upgrade` yazımının her adımında süreç öldürülür.
- Yükseltme animasyonu sırasında uygulama kapatma (plan 9 kenar senaryosu).
- Ekonomi simülatörü: 3 gün -> en az 3 bina L3; 7 gün -> ilk L4; 90 gün -> 1.0 binalarının en az 10'u L5, tamamı L4+ (hedef eğrinin +-%15'i). Uzun ufuk: 1 yıl -> 1.0 binalarının tamamı L5; 18 ay -> binaların çoğu L6+; 2 yıl -> tamamı L7. "48 saat ilerleme yok" alarmı yükseltme kaynaklı tetiklenmez.
- Oynatma testi: uzmanlaşma çiftlerinde seçim oranı %30–%70.
- Metinsiz derleme: yükseltme ve uzmanlaşma seçimi yazı okumadan tamamlanır; çocuk "neye dönüşecek" sorusunu hayaletten yanıtlar (5 çocuktan en az 4'ü).
- Performans: yükseltme animasyonu min cihazda kare düşürmez (yeni silüet animasyondan önce hazır).

## 7. Bağımlılıklar

`docs/06` ve `docs/24` (Canlılık Puanı ödülleri), `docs/09` (kilometre taşı projeleri), `docs/10` (bina kimliği, arsa, panel), `docs/12` (Eğilim, İlham tavanı), `docs/14` (editör araçları, parça aileleri, plan rafı), `docs/16` (dekor tarifleri, bitki fırçası), `docs/20` (sakinler, istekler), `docs/21` (hayvanlar), `docs/22` (zanaat tarifleri), `docs/23` (malzeme kaynakları, Depo tavanı), `docs/24` (denge, Pazar kuralları, simülatör), `docs/26` (koleksiyon sayfaları), `docs/28` (etkinlik), `docs/31` (foto modu setleri), `docs/34` (müzik katmanları), `docs/47` (şema), `docs/48` (silüet reçeteleri, doğrulayıcı).

## 8. Yeni sabitler (öneri)

Tümü ekonomi simülatörüyle doğrulanır.

| Sabit | Değer | Not |
|---|---|---|
| Bina `base` değerleri | 3.2 tablosu (80..4.200) | açılma sırasıyla artar |
| Sikke yuvarlama | 10'a | |
| Ev ve Bahçe L1 | bedelsiz | öğretici |
| Malzeme miktar kademeleri | küçük / orta / büyük (3.3) | |
| Malzeme ilk erişim AS'leri | 3.3 tablosu | `docs/23` ile uzlaştırılır |
| Depo tavanları | 30/10, 60/20, 100/40, 160/70, 240/110, 350/160 | |
| Depo uzmanlık grubu | +80 | |
| Taşma sandığı | 20 | |
| İlham tavanı basamakları | 100 (Kütüphane yok), 120, 160, 200, 250, 300 | G0: docs/24 §3.6 ile aynı |
| Seviye AS kapıları | 3.7 tabloları | 1.0 binalarında L5 <= AS 25 |
| Araştırma kuralı | L1: yok; L3: herhangi bir dalda II; L5: herhangi bir dalda IV; kademe <= Kütüphane seviyesi | 6 dal x 5 kademe; alan-dal bağı yok (`docs/65` §3.5) |
| Uzmanlaşma çiftleri | 24 çift (3.7) | |
| Uzmanlık değiştirme bedeli | L4 Sikke / 2, malzemesiz | |
| Uzmanlık seçim dengesi | %30–%70 | oynatma testi ölçütü |
| Silüet sayısı | bina başına 7 | 1.0: 112 |
| Önizleme dönüşüm aralığı | 1,5 sn | |
| Atölye ara değerleri | L4: 120 parça, plan rafı 20 | G0'da kapatıldı: parça bütçesi L1–L5 40/80/80/120/150, plan rafı L3 10, L5 30 (bu dosya uyumlu) |
| Kıyafet yuvası | 2, 4, 6, 8, 10 | G0'da kapatıldı: Ev L1–L5 2/4/6/8/10 (bu dosya uyumlu) |
| Aktif hayvan | 1, 2, 3, 3, 3 | plan tavanı 3 |
| Kafe kapasiteleri | istek 1–4, tarif 4–24 | plan "40 tarif" hedefiyle uzlaştırılır |
| 1.1–1.2 bina AS kapıları | 1.1 binaları <= 25, 1.2 binaları 26–30 arası değerler içerir | Ürün kararı (plan §3.14): AS tavanı 1.0'da 25, 1.1'de 28, 1.2'de 32, 1.3'te 36, 1.4'te 40; tablolar bu tavanlara sığar |
| L6–L7 kapı formülü | L6 min(max(aç+18,28),38); L7 min(max(aç+22,32),40) | `docs/24` §8 |
| L6–7 çarpanları | 10,49 ve 16,78 | formülün devamı |
