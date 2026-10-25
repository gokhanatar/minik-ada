# Ekonomi simülatörü raporu (2026-10-25-parsel)

> `pnpm --filter @minik/econ-sim sim` çıktısı. Tohum 20261001, içerik 1.0.0, mod `standart`, 3 işçi, 72.4 sn.
> Koşu sayıları: yeni 100, gundelik 100, aktif 100, odeyen 100, odemeyen 100, pol:dekorator 40, pol:insaatci 40, pol:koleksiyoncu 40, pol:eniyileyici 40, pol:minimal 40, pol:gorevsiz 40, maraton 50, maraton:etkinlik 50, uzun:aktif 30, uzun:gundelik 30, uzun:gundelik30 15, donuk:dengeli 10, donuk:insaatci 10.
> Bu rapor **öneri** üretir; docs/24 sayıları değiştirilmemiştir. Varsayımlar ve doküman çelişkileri §12'dedir.

## 1. Özet

- Alarm durumu: **1 kırmızı**, 16 yeşil, 0 ölçülemedi (A1-A17).
- Aktif/dengeli 180 gün: medyan AS 30.0, net 271.0 saat; 1.0 tavanına (AS 25) 1.1 yayınından (45. gün) önce varılmıyor; 30. gün AS 22.0.
- Aktif uzun koşu (730 gün): son AS 40.0, CP 271.739; AS 40'a ulaşan koşu %100.
- Gündelik uzun koşu (1825 gün): son AS 40.0; AS 40'a ulaşan koşu %100.
- **A5 Enflasyon:** oran > 3 süresi %81; cüzdanın g(AS)'den hızlı büyüdüğü ardışık AS: 8 (AS 3-10)

## 2. Alarmlar (docs/24 §3.12)

| Kod | Alarm | Durum | Ölçüm | Eşik |
|---|---|---|---|---|
| A1 | Eğri sapması | YEŞİL | 13/13 satır bantta; dışarıda: - | medyan AS hedefin +-%15 (notlu satırlar +-%20) içinde |
| A2 | 48 saat ilerleme yok | YEŞİL | gundelik: koşuların %1'unda, koşu başına 0.0 pencere; aktif: koşuların %0'unda, koşu başına 0.0 pencere; odeyen: koşuların %1'unda, koşu başına 0.1 pencere; odemeyen: koşuların %1'unda, koşu başına 0.1 pencere; uzun:aktif: koşuların %0'unda, koşu başına 0.0 pencere; uzun:gundelik: koşuların %3'unda, koşu başına 0.1 pencere | en az 2 oturumlu 48 saatte 0 açılım; koşuların %10'undan azında (simülatör toleransı) |
| A3 | Öğütme duvarı | YEŞİL | aktif AS < 10: p90 6.6 dk (n=6992); aktif AS 10-19: p90 6.5 dk (n=33094); aktif AS 20+: p90 12.4 dk (n=145244); gundelik AS < 10: p90 6.8 dk (n=7092); gundelik AS 10-19: p90 6.3 dk (n=29667); gundelik AS 20+: p90 8.1 dk (n=36676) | p90: AS<10 <= 10 dk, 10-19 <= 20 dk, 20+ <= 45 dk |
| A4 | Tek oturumda tüketme | YEŞİL | tamam: AS 13.0 <= 15; tamam: açılım 119/1.339 = %9 <= %45; tamam: açık hedefsiz süre %0; tamam: son 2 sa / ilk 2 sa açılım hızı 0.30 <= 0.5; tamam: yalnızca toplama 2.70 x stok <= 3.6 | docs/24 §3.13 maraton sınırları |
| A5 | Enflasyon | KIRMIZI | oran > 3 süresi %81; cüzdanın g(AS)'den hızlı büyüdüğü ardışık AS: 8 (AS 3-10) | süre payı <= %20 ve ardışık < 5 AS |
| A6 | Darboğaz | YEŞİL | engellenmiş süre oynanan sürenin %23'ü; birim payları: tugla %36, tahta %18, ilham %17, odun %14, sikke %4 | tek birim <= %40 |
| A7 | Depo israfı | YEŞİL | toplama denemelerinin %0'i tavana çarptı | <= %25 |
| A8 | Kanal bağımlılığı | YEŞİL | aktif/dengeli en büyük kanal cp.building.* %52; pol:dekorator 30. gün AS 20.0; pol:minimal 30. gün AS 20.0; donuk:dengeli (yalnızca 1.0) son AS 25.0; donuk:insaatci (yalnızca 1.0) son AS 25.0 | tek kanal <= %55; dekorator/minimal 30 günde AS 13; dengeli/insaatci 1.0 ile AS 25 |
| A9 | Ödeme avantajı | YEŞİL | en büyük medyan AS farkı %0 | <= %1 |
| A10 | İlham birikmesi | YEŞİL | İlham tavanda: oynanan sürenin %24'i; 1.0 ağacı (32 düğüm) medyan 90. gün | <= %50 |
| A11 | Başarım öğütmesi | YEŞİL | tüm modellenen üst kademeler 30 gün içinde | gundelik profilde <= 30 gün (modellenen 8 aile) |
| A12 | Ölü uç | YEŞİL | statik ihlal 0; açık hedefsiz (yapacak şey yok) süre aktif %0, gündelik %0 | statik ihlal 0; hedefsiz süre <= %1 (simülatör toleransı) |
| A13 | İlk saat | YEŞİL | 10 dk p25 AS 3.0 (>= 3), 30 dk p25 AS 5.0 (>= 5), 60 dk p25 AS 7.0 (>= 7); Sikke yüzünden engellenmiş medyan 0.0 sn | p25 >= AS 3/5/7 ve Sikke engeli <= 120 sn |
| A14 | Etkinlik erişimi | YEŞİL | gündelik ilk pencerede medyan 12.0/12 ürün; maraton ilk gün -/12 (-) | gündelik 12/12; maraton <= %60 |
| A15 | Sürüm tavanı dengesi | YEŞİL | 1.1: tavana ulaşılmadı, tavanda 0.0 gün; 1.2: tavana ulaşılmadı, tavanda 0.0 gün; 1.3: tavana 98.0 günde, tavanda 84.0 gün; 1.4: tavana 99.0 günde, tavanda 84.0 gün; 1.2 içerik kuraklığı 88.0 gün (uzun:aktif); 1.3 içerik kuraklığı 40.0 gün (uzun:aktif); 1.4 içerik kuraklığı 55.0 gün (uzun:aktif); 1.1 yeni arz 19.155 / hedef 19.875 (%96); 1.2 yeni arz 53.867 / hedef 44.600 (%121); 1.3 yeni arz 78.542 / hedef 78.100 (%101); 1.4 yeni arz 160.826 / hedef 134.300 (%120) | tavana < 30 günde varıp > 120 gün kalmamak; sürüm arzı >= hedefin %85'i |
| A16 | Ömürlük hedef | YEŞİL | aktif: AS 40 medyan 21.2. ay; gundelik: AS 40 medyan 50.2. ay | aktif 20-28. ay; gündelik 42-60. ay |
| A17 | Öğütmeyle seviye | YEŞİL | AS 21+ CP'nin %7'i tekrar olaylarından (3.772 / 50.333) | <= %10 |

## 3. AS eğrisi (docs/24 §3.4, aktif profil, net oyun süresi)

| Satır | Net saat | Hedef AS | Bant | p10 | Medyan | p90 | Sapma | Durum | Koşu |
|---|---|---|---|---|---|---|---|---|---|
| 10 dk | 0.2 | 3 | +-15% | 3.0 | 3.0 | 3.0 | +0% | bantta | aktif |
| 30 dk | 0.5 | 5 | +-15% | 5.0 | 5.0 | 5.0 | +0% | bantta | aktif |
| 1 saat | 1.0 | 7 | +-15% | 6.0 | 7.0 | 7.0 | +0% | bantta | aktif |
| 3 saat | 3.0 | 10 | +-15% | 10.0 | 10.0 | 10.0 | +0% | bantta | aktif |
| 1 gün | 4.0 | 11 | +-20% | 11.0 | 11.0 | 11.0 | +0% | bantta | aktif |
| 3 gün | 7.0 | 13 | +-20% | 13.0 | 14.0 | 14.0 | +8% | bantta | aktif |
| 7 gün | 13.0 | 15 | +-15% | 16.0 | 17.0 | 17.0 | +13% | bantta | aktif |
| 30 gün | 47.5 | 20 | +-20% | 22.0 | 22.0 | 22.0 | +10% | bantta | aktif |
| 90 gün | 137.5 | 25 | +-20% | 27.0 | 27.0 | 27.0 | +8% | bantta | uzun:aktif |
| 6 ay | 272.5 | 28.5 | +-20% | 30.0 | 30.0 | 30.0 | +5% | bantta | uzun:aktif |
| 1 yıl | 550.0 | 33.5 | +-20% | 31.0 | 31.0 | 31.0 | -7% | bantta | uzun:aktif |
| 18 ay | 823.0 | 37 | +-20% | 36.0 | 36.0 | 36.0 | -3% | bantta | uzun:aktif |
| 2 yıl | 1097.5 | 40 | +-15% | 40.0 | 40.0 | 40.0 | +0% | bantta | uzun:aktif |

AS - takvim günü (uzun:aktif; '*' medyan, '.' p10-p90, 'o' docs/24 §3.4 takvim hedefi):

```
 40 |                                                           ************o
 38 |                                                     o ****             
 36 |                                          *************                 
 34 |                                   o  ****                              
 32 |                     *****************                                  
 30 |           **********.                                                  
 28 |         **.     o                                                      
 26 |      **o                                                               
 24 |     *                                                                  
 22 |  ***                                                                   
 19 | *o                                                                     
 17 | .                                                                      
 15 |o                                                                       
 13 |o                                                                       
 11 |*                                                                       
  9 |                                                                        
  7 |                                                                        
  5 |                                                                        
  3 |                                                                        
  1 |                                                                        
    +------------------------------------------------------------------------
     1                183               366               548               730  (gün)
```

AS - takvim günü (uzun:gundelik):

```
 40 |                                               ...**********************
 38 |                                    ..************..                    
 36 |                           .**********..                                
 34 |                       *****...                                         
 32 |                   .***                                                 
 30 |                ****..                                                  
 28 |            .***                                                        
 26 |        .****.                                                          
 24 |      ***                                                               
 22 |    **.                                                                 
 19 |   *.                                                                   
 17 |  .                                                                     
 15 |  *                                                                     
 13 | *                                                                      
 11 |                                                                        
  9 |                                                                        
  7 |                                                                        
  5 |                                                                        
  3 |*                                                                       
  1 |                                                                        
    +------------------------------------------------------------------------
     1                457               913               1369              1825  (gün)
```

### Takvim günlerine göre medyan AS (net saat)

| Gün | aktif | uzun:aktif | gundelik | uzun:gundelik | uzun:gundelik30 |
|---|---|---|---|---|---|
| 1 | 11.0 (4.1 sa) | 11.0 (4.1 sa) | 4.0 (0.4 sa) | 4.0 (0.4 sa) | 5.0 (0.6 sa) |
| 3 | 14.0 (7.2 sa) | 13.0 (7.1 sa) | 6.0 (0.9 sa) | 7.0 (1.1 sa) | 8.0 (2.0 sa) |
| 7 | 16.0 (13.0 sa) | 16.0 (12.9 sa) | 8.0 (2.2 sa) | 8.0 (2.1 sa) | 11.0 (4.1 sa) |
| 30 | 22.0 (44.4 sa) | 22.0 (44.0 sa) | 14.0 (8.0 sa) | 14.0 (7.9 sa) | 18.0 (16.6 sa) |
| 90 | 27.0 (132.8 sa) | 27.0 (131.5 sa) | 20.0 (23.3 sa) | 20.0 (23.0 sa) | 23.0 (48.7 sa) |
| 180 | 30.0 (271.0 sa) | 30.0 (265.8 sa) | 23.0 (45.2 sa) | 23.0 (46.5 sa) | 27.0 (96.1 sa) |
| 365 | - | 31.0 (557.9 sa) | - | 27.0 (91.1 sa) | 30.0 (204.0 sa) |
| 547 | - | 36.0 (833.4 sa) | - | 31.0 (136.4 sa) | 35.0 (307.4 sa) |
| 730 | - | 40.0 (1121.3 sa) | - | 35.0 (180.8 sa) | 40.0 (407.4 sa) |
| 1095 | - | - | - | 38.0 (268.8 sa) | 40.0 (655.4 sa) |
| 1460 | - | - | - | 39.0 (363.6 sa) | 40.0 (904.2 sa) |
| 1825 | - | - | - | 40.0 (477.7 sa) | 40.0 (1151.4 sa) |

### Gündelik profil (docs/24 §3.4 gündelik tablosu: plan hedefi aktif takvim x 2,5)

| AS | Plan hedefi (gün) | gundelik (gün) | gundelik30 (gün) |
|---|---|---|---|
| 15 | 18 | 35 | 16 |
| 20 | 75 | 78 | 43 |
| 25 | 225 | 208 | 105 |
| 28 | 450 | 373 | 186 |
| 33 | 900 | 579 | 408 |
| 37 | 1.370 | 967 | 570 |
| 40 | 1.640 | 1.533 | 693 |

## 4. Diğer hedefler

Parsel sayısı (docs/09 §6, +-%15):

| Satır | Hedef | Medyan | Sapma |
|---|---|---|---|
| 30 dk | 5 | 5.0 | +0% |
| 1 saat | 6 | 6.0 | +0% |
| 1 gün | 9 | 8.0 | -11% |
| 7 gün | 12 | 11.0 | -8% |
| 30 gün | 16 | 18.0 | +13% |
| 90 gün | 22 | 25.0 | +14% |
| 6 ay | 26 | 27.0 | +4% |

Tamamlanan sayfa (docs/26 §3.4):

| Satır | Hedef | Medyan |
|---|---|---|
| 30 dk | 1 | 2.0 |
| 1 gün | 5 | 9.0 |
| 7 gün | 12 | 20.0 |
| 30 gün | 22 | 37.0 |
| 90 gün | 43 | 53.0 |

Bina seviyeleri (docs/11 §6; 1.0 binaları, uzun:aktif):

| Ölçüt | Hedef | Ölçüm |
|---|---|---|
| 3. gün L3+ bina | >= 3 | 0.0 |
| 7. gün L4+ bina | >= 1 | 0.0 |
| 90. gün L5 bina | >= 10 | 16.0 |
| 90. gün L4+ bina | 16 | 16.0 |
| 365. gün L5 bina | 16 | 16.0 |

Araştırma (docs/65 §6): 1.0 düğümü (32) sayısı 1. gün 0.0, 30. gün 20.5, 60. gün 26.0.

## 5. Darboğaz (A6) ve engellenmiş süre

| Koşu | Engellenmiş süre | Hedefsiz süre | En büyük birimler |
|---|---|---|---|
| yeni | %3 | %0 | tas %74, lif %15, tahta %11, sikke %0 |
| gundelik | %40 | %0 | odun %50, tahta %36, kumas %4, sikke %2 |
| aktif | %23 | %0 | tugla %36, tahta %18, ilham %17, odun %14 |
| pol:minimal | %80 | %0 | odun %38, tahta %24, kumas %12, tugla %9 |
| pol:dekorator | %26 | %0 | tugla %28, tahta %21, odun %18, ilham %9 |
| uzun:aktif | %14 | %0 | tugla %32, sikke %26, tahta %11, ilham %10 |
| uzun:gundelik | %52 | %0 | sikke %51, tugla %29, tahta %5, kumas %5 |

Engellenmiş süre: botun en iyi hedefi karşılanamazken eksik birimi edinmeye harcadığı oynanan süre; birim, edinme süresi en uzun eksik.

## 6. Sikke akışı ve enflasyon (A5; aktif/dengeli 180 gün, koşu başına ortalama)

| Kaynak | Toplam | Pay | docs/24 hedef payı |
|---|---|---|---|
| istek | 2.206.740 | %76 | %55 |
| oneri | 272.455 | %9 | %4 |
| pazar | 149.623 | %5 | %10 |
| kesif | 132.463 | %5 | %7 |
| jeton | 75.724 | %3 | %3 |
| gorev | 68.725 | %2 | %18 |
| minioyun | 1.676 | %0 | %3 |

| Yutak | Toplam | Pay | docs/24 hedef payı |
|---|---|---|---|
| yukseltme | 657.340 | %30 | %10 |
| tarif | 551.274 | %25 | %13 |
| parsel | 467.110 | %21 | %50 |
| pazar | 308.686 | %14 | %8 |
| kozmetik | 202.885 | %9 | - |
| bina | 38.450 | %2 | %12 |
| kopya | 48 | %0 | - |

Bir AS'ye ilk varıştaki medyan cüzdan ve `g(AS)`:

| AS | Cüzdan | g(AS) | Cüzdan / g |
|---|---|---|---|
| 2 | 200 | 1.18 | 169 |
| 3 | 540 | 1.39 | 388 |
| 4 | 735 | 1.64 | 447 |
| 5 | 1.160 | 1.94 | 598 |
| 6 | 1.410 | 2.29 | 616 |
| 7 | 2.455 | 2.70 | 909 |
| 8 | 3.095 | 3.19 | 972 |
| 9 | 3.933 | 3.76 | 1.046 |
| 10 | 6.301 | 4.44 | 1.421 |
| 12 | 7.932 | 6.18 | 1.284 |
| 14 | 16.783 | 8.60 | 1.952 |
| 16 | 24.786 | 11.97 | 2.070 |
| 18 | 19.534 | 16.67 | 1.172 |
| 20 | 25.089 | 23.21 | 1.081 |
| 22 | 72.362 | 32.32 | 2.239 |
| 24 | 87.920 | 45.01 | 1.953 |
| 26 | 44.992 | 62.67 | 718 |
| 28 | 145.637 | 87.26 | 1.669 |
| 30 | 618.122 | 121.50 | 5.087 |

## 7. CP kanalları (A8, A17)

| Kanal | aktif | gundelik | pol:dekorator | pol:insaatci | pol:eniyileyici | uzun:aktif |
|---|---|---|---|---|---|---|
| cp.building.place | %5 | %12 | %5 | %5 | %5 | %1 |
| cp.building.upgrade | %48 | %8 | %47 | %48 | %37 | %39 |
| cp.place.unique | %23 | %37 | %23 | %23 | %20 | %37 |
| cp.place.copy | %0 | %0 | %2 | %0 | %0 | %0 |
| cp.part.first | %0 | %0 | %0 | %0 | %0 | %0 |
| cp.creation.finish | %5 | %7 | %4 | %5 | %21 | %4 |
| cp.discovery | %4 | %9 | %4 | %4 | %4 | %4 |
| cp.collection.page | %9 | %15 | %9 | %9 | %8 | %13 |
| cp.request | %2 | %4 | %2 | %2 | %1 | %1 |
| cp.photo | %3 | %8 | %3 | %3 | %3 | %1 |
| cp.museum | %1 | %0 | %1 | %1 | %1 | %0 |

| Koşu | AS 21+ yeni tür CP | AS 21+ tekrar CP | Tekrar payı |
|---|---|---|---|
| aktif | 48.581 | 1.491 | %3 |
| gundelik | 9.263 | 31 | %0 |
| pol:dekorator | 49.481 | 849 | %2 |
| pol:insaatci | 48.127 | 1.867 | %4 |
| pol:eniyileyici | 46.561 | 3.772 | %7 |
| uzun:aktif | 250.320 | 8.240 | %3 |

## 8. Profiller ve politikalar

| Koşu | Koşu sayısı | Gün | 30. gün AS | Son AS | Net saat | Benzersiz dekor | Yaratım | İlham tavanda | Cüzdan>3x süresi | Depo çarpması |
|---|---|---|---|---|---|---|---|---|---|---|
| yeni | 100 | 1 | - | 7.0 | 1.1 | 21 | 4 | %0 | %99 | %0 |
| gundelik | 100 | 180 | 14.0 | 23.0 | 45.2 | 249 | 30 | %52 | %100 | %1 |
| aktif | 100 | 180 | 22.0 | 30.0 | 271.0 | 389 | 810 | %24 | %81 | %0 |
| odeyen | 100 | 180 | 22.0 | 30.0 | 270.3 | 389 | 804 | %25 | %81 | %0 |
| odemeyen | 100 | 180 | 22.0 | 30.0 | 270.3 | 389 | 804 | %25 | %81 | %0 |
| pol:dekorator | 40 | 180 | 20.0 | 30.0 | 287.2 | 389 | 393 | %10 | %91 | %0 |
| pol:insaatci | 40 | 180 | 22.0 | 30.0 | 263.8 | 389 | 1.127 | %64 | %42 | %0 |
| pol:koleksiyoncu | 40 | 180 | 22.0 | 30.0 | 264.8 | 389 | 884 | %34 | %89 | %0 |
| pol:eniyileyici | 40 | 180 | 22.0 | 30.0 | 255.6 | 375 | 2.262 | %70 | %98 | %0 |
| pol:minimal | 40 | 180 | 20.0 | 29.0 | 248.1 | 388 | 0 | %67 | %97 | %1 |
| pol:gorevsiz | 40 | 180 | 4.0 | 4.0 | 247.1 | 22 | 0 | %99 | %0 | %0 |
| maraton | 50 | 1 | - | 13.0 | 7.9 | 27 | 106 | %0 | %100 | %0 |
| maraton:etkinlik | 50 | 1 | - | 13.0 | 8.0 | 27 | 108 | %0 | %100 | %0 |
| uzun:aktif | 30 | 730 | 22.0 | 40.0 | 1121.3 | 899 | 4.550 | %75 | %67 | %0 |
| uzun:gundelik | 30 | 1825 | 14.0 | 40.0 | 477.7 | 899 | 691 | %70 | %86 | %0 |
| uzun:gundelik30 | 15 | 1825 | 18.0 | 40.0 | 1151.4 | 899 | 4.243 | %83 | %43 | %0 |
| donuk:dengeli | 10 | 365 | 22.0 | 25.0 | 560.7 | 204 | 2.496 | %75 | %100 | %0 |
| donuk:insaatci | 10 | 365 | 22.0 | 25.0 | 539.3 | 204 | 3.503 | %89 | %59 | %0 |

## 9. Uzun ufuk ve sürüm takvimi (A15, A16)

| Sürüm | Yayın günü | AS tavanı | Tavana varış (medyan gün) | Tavanda geçen gün |
|---|---|---|---|---|
| 1.0 | 0 | 25 | - | 0 |
| 1.1 | 45 | 28 | - | 0 |
| 1.2 | 87 | 32 | - | 0 |
| 1.3 | 365 | 36 | 464 | 84 |
| 1.4 | 547 | 40 | 647 | 84 |

AS 40 günü: aktif medyan 647 (p10-p90 647-648); gündelik medyan 1.530.

## 10. Statik denetim (A12, docs/24 §3.1 arz tablosu)

| Kural | Durum | Ayrıntı |
|---|---|---|
| AS eşikleri = @minik/core | tamam | 40 eşik core `AS_THRESHOLDS` ile aynı |
| AS eşikleri = docs/24 §3.3 | tamam | altın değerler tutuyor |
| Parsel fiyatı = docs/09 §3.4 | tamam | 32 satır formül + yuvarlama ile birebir |
| D5 Sikke(L) = yuvarla10(base*1.6^(L-1)) | tamam | 24 bina x 5 seviye tutarlı |
| %60 kuralı (docs/24 §3.9-4) | tamam | bütün maliyet satırları depo tavanının %60'ı içinde |
| D7 malzeme kaynağı (docs/11 §3.3) | tamam | her maliyet malzemesinin kapı AS'sinde kaynağı var |
| Yakınsama şartı max_r sum 1/T < 1 | tamam | en büyük toplam 0.725; yalnızca toplama tavanı 3.64 x stok |
| İlham tavanı kuralı | tamam | her düğüm/özel tarif bedeli açıldığı seviyedeki tavanın altında |
| İnci arzı >= katalog (docs/24 §3.7) | tamam | arz 279, katalog 240 |
| Görev dağılımı 20/22/17/1 (docs/27) | tamam | 60 görev; bantlar tutuyor |
| Öğretici Sikke toplamı 800 (+200 başlangıç) | tamam | 800 + 200 |
| İçerik `cpValue` = docs/24 boyut CP'si | İHLAL | 13/193 dekor farklı (ör. deco.event.applebasket_01 3 != 20, deco.event.autumntree_01 4 != 20, deco.event.cornsheaf_01 3 != 15); simülatör docs/24 değerini kullandı |
| İçerik `sizeClass` = ayak izi kuralı (docs/24 §3.1) | İHLAL | 6 dekor: 1 hücre = küçük kuralına uymuyor (ör. deco.event.applebasket_01, deco.event.autumntree_01, deco.event.harvestcart_01) |
| Kopya yalnızca malzeme harcar (plan §3.8) | İHLAL | 20 içerik tarifi kopya başına Sikke (`coin`) istiyor; simülatör içerikteki değeri uyguladı |
| İçerik malzeme tavanı/değeri = docs/23-24 | tamam | 10 malzeme tutarlı |
| Kapsama oranı 1.0 >= 1.2 | İHLAL | kümülatif arz 29913 / eşik 26079 = 1.15 |
| Kapsama oranı 1.1 >= 1.2 | İHLAL | kümülatif arz 49068 / eşik 42219 = 1.16 |
| Kapsama oranı 1.2 >= 1.2 | tamam | kümülatif arz 102935 / eşik 77753 = 1.32 |
| Kapsama oranı 1.3 >= 1.2 | tamam | kümülatif arz 181477 / eşik 139194 = 1.30 |
| Kapsama oranı 1.4 >= 1.2 | tamam | kümülatif arz 342303 / eşik 243675 = 1.40 |
| Tek kanal payı <= %55 (1.0 arzı) | tamam | cp.building.* %36 |

| Sürüm | Yeni CP arzı | docs/24 hedefi (yeni) | Kümülatif | Tavan eşiği | Kapsama | En büyük kanal |
|---|---|---|---|---|---|---|
| 1.0 | 29.913 | 31.925 | 29.913 | 26.079 | 1.15 | cp.building.* %36 |
| 1.1 | 19.155 | 19.875 | 49.068 | 42.219 | 1.16 | cp.building.* %51 |
| 1.2 | 53.867 | 44.600 | 102.935 | 77.753 | 1.32 | cp.building.* %56 |
| 1.3 | 78.542 | 78.100 | 181.477 | 139.194 | 1.30 | cp.place.unique %32 |
| 1.4 | 160.826 | 134.300 | 342.303 | 243.675 | 1.40 | cp.place.unique %35 |

Yalnızca toplama denetimi (docs/24 §3.13, L5 noktaları): tam stok 114 şarj, toplanan 308 (2.70 x; sınır 3.6).

## 11. Öneriler (hangi parametre, neden)

1. **A5** Cüzdan / en ucuz açık Sikke hedefi oranı 3'ün üstünde: oynanan sürenin %81'ü; 180 günde gelir 2.907.405, gider 2.225.793 (gelir/gider 1.31). Gelir payları: istek %76 (hedef %55), oneri %9 (hedef %4), pazar %5 (hedef %10), kesif %5 (hedef %7), jeton %3 (hedef %3), gorev %2 (hedef %18), minioyun %0 (hedef %3).
2. **A5** İstek ödülü `r5(30 * g(AS) * z)` EP ile sınırlı ama AS'ye üstel bağlı; yutaklar (parsel tavanı, bina tablosu) ise sabit sayıda. Öneri: (1) istek Sikke'sinde AS başına kota (CP kotası gibi) ya da tabanı 40 -> 37 (gider/gelir oranıyla), (2) `g(AS)` tabanını 1,20 -> 1,15, (3) tekrarlanabilir yutak (kaplama, uzmanlık değişimi) maliyetlerinin oyuna girmesi. Gider payları: yukseltme %30, tarif %25, parsel %21, pazar %14, kozmetik %9, bina %2, kopya %0.
3. **Statik** İçerik `cpValue` = docs/24 boyut CP'si: 13/193 dekor farklı (ör. deco.event.applebasket_01 3 != 20, deco.event.autumntree_01 4 != 20, deco.event.cornsheaf_01 3 != 15); simülatör docs/24 değerini kullandı
4. **Statik** İçerik `sizeClass` = ayak izi kuralı (docs/24 §3.1): 6 dekor: 1 hücre = küçük kuralına uymuyor (ör. deco.event.applebasket_01, deco.event.autumntree_01, deco.event.harvestcart_01)
5. **Statik** Kopya yalnızca malzeme harcar (plan §3.8): 20 içerik tarifi kopya başına Sikke (`coin`) istiyor; simülatör içerikteki değeri uyguladı
6. **Statik** Kapsama oranı 1.0 >= 1.2: kümülatif arz 29913 / eşik 26079 = 1.15
7. **Statik** Kapsama oranı 1.1 >= 1.2: kümülatif arz 49068 / eşik 42219 = 1.16

## 12. Model, varsayımlar ve doküman çelişkileri

Model: tohumlu Monte Carlo; oyuncu yerine politika botu komut seçer. Zaman yalnızca eylem süreleriyle akar (K15); kaynak noktaları docs/24 §3.8 EP havuzuyla yenilenir; CP kanalları, zirve kuralı, kopya/sıra çarpanları, AS kotaları ve yenilik çarpanı docs/24 §3.1-3.2'dir. AS eşikleri ve rastgele üreteç `@minik/core`'dan gelir; malzemeler ve 20 dekor gerçek içerik paketinden okunur.

Modellenmeyenler: arazi/yerleşim alanı kısıtı, kıyafet/saç sayfalarının tek tek girdileri, uzmanlaşma seçimi etkileri, bina dış kaplaması ve uzmanlık değiştirme yutakları, Anı Dükkânı, eğilim XP'si.

### Varsayımlar (dokümanda olmayan değerler)

1. Eylem süreleri (`times`, sn): toplama 3,5; yerleştirme 12; zanaat 6+1/birim; bina 20; yükseltme 18; parsel 25; araştırma 15; etkinlik 12; mini oyun 40; foto 45; keşif 45-150; her eylem +3 sn gezinme. Oynatma testleriyle güncellenmeli (docs/24 §3.12 `action-times.json`).
2. Politikaların serbest oyun payı (ekonomik olmayan düzenleme/boyama/Serbest Atölye): dengeli %25, dekoratör %35, inşaatçı %15, koleksiyoncu %20, eniyileyici %3, minimal %35.
3. Karar kuralı: hedef puanı = ağırlık x (CP + açılım primi) / (süre + edinme süresi); karşılanabilir hedef, en iyi hedefin ayırdığı birimi yemiyorsa yapılır; yapacak şey yoksa EP üreten eylem, son çare konmuş dekoru sil ve %100 iade al.
4. İlham veren nokta türleri: Ev, Bahçe, oturak dekoru, Kütüphane, Müzik, Spor, Plaj, Oyun Parkı, Hayvan Köşesi; 2+ tür varsa art arda aynı nokta cezası yok. Eğilim seviyesi her 30 etkinlikte +1.
5. Mini oyun turu İlham şarjı harcar ve etkinlik kadar İlham + `r5(10 g)` Sikke verir; balık türü/plak %50 olasılıkla yeni; kedi dostluğu toplam 5 balık (docs/21 örneği), 2. ve 3. hayvan 10 ve 15 balık.
6. Ziyaretçi istekleri: türler malzeme (3 x z ham), yemek (2 x ceil(z) lif), yerleştir (en ucuz konmuş dekorun kopyası), etkinlik, foto; z = 1/1,5/2 olasılık %50/35/15. 1.0'da 33 istek türü (yenilik anahtarı), sürüm başına +10.
7. Katalog: 20 gerçek içerik dekoru + docs/22'nin 19 istasyon dekoru + 141 sentetik dekor (docs/16 kaynak ve boyut dağılımına göre, sabit tohumlu). Sentetik kopya maliyeti küçük 2-3, orta 4-6, büyük 8-12 birim; malzeme o AS'de erişilebilenlerden.
8. AS ödülü dekorları (docs/16 'Ada Seviyesi ödülü' 48) AS atlayınca bedelsiz açılır; Sikke'li katalog tarifi `r5(80 g n)` yalnızca Pazar tüccarı ve geç sürüm dekorlarının yarısı için uygulanır.
9. Sayfa girdileri sayaçlardan türetilir: dekor sayfaları benzersiz 1.0 dekor sayısı (12'şer), kıyafet sayfaları karakter parçası sayısı (başlangıç 10 + AS başına 4 + kıyafet tarifi), keşif sayfaları kategori sayısı; tohum %12/Bahçe hasadı, İlham kartı %30/okuma (Kütüphane L3+).
10. Keşifler: 10 işaretli parsel 1, 3, 6, 9, 12, 15, 18, 21, 25, 29. açılışlarda; gece keşfi 40 dk döngünün son 12 dk'sında veya Gözlemevi L1 ile; hava keşfi her 15 dk'lık dilimin 1/5'inde veya Gözlemevi L2 ile; AS kapıları config `discoveries`.
11. Görevler: docs/27 §3.7 tablosundaki 60 görev; tamamlanma 'açıldıktan sonra 3-20 eylem' (öğretici 2). 1.1+ sürüm başına 20 sakin görevi, Sikke `r5(30 g k)`.
12. Parsel şablonu docs/09 ağırlıklarıyla; koru 4-6 ağaç, kayalık 3-4 kaya, çayır 1 saz, diğerleri 0-2 ağaç/kaya; kıyı olasılığı %60 (saz ve kil yatağı 0-1); ilk 8 parsel garantisi docs/23.
13. Kilometre taşı bileşen maliyeti (docs/09 vermez): KT1 4 tahta, KT2 4 tuğla, KT3 2 cam + 2 metal, KT4 6 tahta + 2 metal, KT5 6 tuğla, KT6 4 cam + 4 metal.
14. L6/L7 malzemesi L5 x 1,5 ve x 2 (depo %60 kuralına kırpılır); L7 için herhangi bir dalda kademe VI düğümü şartı.
15. Sürüm içeriği (1.1/1.2/1.3/1.4): dekor 100/120/200/250, ek sayfa 6/6/12/14, keşif 12/12/16/16, parça türü 10/20/15/15 (plan §11.3 '1. yıl ~1.500 nesne'den kaba türetme). Geç içerik CP'si `adım(tavan_v) / adım(25)` ile ölçeklenir (1,56 / 2,77 / 4,81 / 8,24; plan §3.2 'eşik büyümesiyle orantılı').
16. Sürüm günleri: 1.1 52. gün, 1.2 87. gün (docs/54 §2 6-9 ve 11-14. hafta ortası), 1.3 365, 1.4 547. Oyuncu yayın günü başlar.
17. Etkinlik (Hasat Şenliği) 81. günde başlar (yayın 1 Temmuz varsayımı, pencere 20 Eylül); zincir adımı 150 EP; etkinlik isteği olasılığı 1/3.
18. Ücretli profil: 1. gün 10, sonra her 30 günde 6 ücretli dekor (her biri 2 hediye kopya, CP 0, yerleştirmesi EP 1).
19. Depo L4 uzmanlığı Kiler (odun/lif/kil +80). Oturum süresi +-%10 sapmalı; aktif profil günlerin %90'ında, gündelik %70'inde oynar.

### Doküman çelişkileri

1. docs/24 §3.12 'simülatör gerçek core kodunu kullanır' der; core'da henüz ekonomi/ilerleme/zanaat sistemi yok (yalnızca AS eşikleri, RNG, cüzdan/malzeme komutları). Simülatör AS eşiklerini ve RNG'yi `@minik/core`'dan alır, kalan kuralları kendisi uygular; core sistemleri yazılınca 'bot oturumu' altın testiyle (docs/24 §5) eşlenmeli.
2. Bina kurma Sikke'si: docs/24 §3.5 `r5(150 g(aç))` (Atölye 215) ile docs/11 §3.2 tablosu (Atölye 150) farklı; simülatör docs/11 tablosunu kullandı. docs/24 §3.5 ilk saat bütçesindeki bina fiyatları (Atölye 260, Kafe 375...) ikisine de uymuyor.
3. Aynı anda istek: docs/24 §3.8 '3 yuva', docs/11 Kafe tablosu L1-L5 1/2/3/3/4; simülatör docs/11'i kullandı.
4. docs/11 L1 satırlarındaki 'Yapı I / Doğa I ...' etiketleri ile docs/11 §3.4 ve docs/65 §3.5 'L1 araştırma istemez' kuralı çelişiyor; simülatör §3.4'ü uyguladı.
5. Başlangıç cüzdanı: docs/24 §3.5 200 Sikke, docs/61 §8 `tut.start.coins` 400; simülatör docs/24 (200) kullandı.
6. docs/06 §8 CP değerleri (bina 150, yükseltme 110 x 1,4^(L-2), nesne 10/15/20, keşif 50, sayfa 100, istek 40) docs/24 §3.1'den farklı; simülatör docs/24'ü kullandı (docs/06 'kesin değer docs/24' der).
7. Koru ve Taş Ocağı açılışı docs/23 'AS 8', docs/11/docs/24 'AS 7'; kristalin ilk erişimi docs/23 AS 11/12, docs/11 AS 13; metal docs/23 AS 8, docs/11 AS 7. Simülatör bina AS'lerinde docs/11'i kullandı.
8. İçerik paketi (packages/content/defs/deco) docs/24 ile uyumsuz: `cpValue` 2-6 (docs/24 boyut CP'si 15/20/30), 1 hücrelik nesneler `medium` (docs/24: 1 hücre = küçük), tarifler kopya başına `coin` Sikke istiyor (plan §3.8: kopya yalnızca malzeme). Simülatör CP için docs/24'ü, maliyet için içeriği kullandı.
9. docs/24 §3.4 '90 gün AS 25 (1.0 tavanı)' satırı ile sürüm takvimi (1.1 ve 1.2 ilk 90 gün içinde; docs/54) birlikte okununca 90. günde tavan 32'dir; hedef tablo 1.0 tavanını varsayıyor.
10. docs/16 §3.2 AS ödülü 48 dekoru 'ödül' olarak sayar; docs/24 §3.5 katalog tarifi Sikke'si %13 gider payı varsayar. Simülatör AS ödülünü bedelsiz aldı; bu yüzden tarif gider payı hedefin altında kalır.
11. Gündelik profil: docs/24 §3.12 '2 x 10 dk, günlerin %70'i' (~14 dk/gün), plan §3.2 '~30 dk/gün' (docs/24 §8 açık karar 10). Raporda `uzun:gundelik30` (3 x 10 dk, her gün) duyarlılık satırı olarak koşuldu.

