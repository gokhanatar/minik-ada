# 24 — Ekonomi
> Kapsam: 1.0 = bu dosyanın tamamı (AS 1-25, 16 bina, zamanlayıcısız ekonomi, simülatör). 1.1-1.2 = AS 26-40 satırları, L6-L7, kalan 8 bina. Çevrim içi (1.5+) = İnci'nin ve yetkilerin sunucu-otoriter olması (kurallar aynı, yalnızca `wallet` modülünün uygulaması değişir). 2.0 = Usta İşleri ekonomisi, ikinci ada.

## 1. Amaç ve ilkeler

Bu doküman oyunun bütün sayısal dengesini tek yerde kurar: Canlılık Puanı (CP) kaynakları, Ada Seviyesi (AS) eşikleri, Sikke/İlham/İnci akışları, kaynak noktalarının yenilenmesi, depo tavanları, enflasyon valfleri ve hepsini doğrulayan ekonomi simülatörü.

İlkeler:

1. **Saat yok, emek var (K15).** Hiçbir değer gerçek zamanla dolmaz, hiçbir işlem beklemez. Tempoyu yalnızca dört fren kurar: (a) malzeme toplamak eylem ister, (b) AS ve araştırma eşikleri, (c) depo tavanı, (d) CP yalnızca çeşitlilikten gelir.
2. **Yaratıcılık bedelsiz (K20).** Temel yapı parçaları hiçbir birim harcamaz; Serbest Atölye'de her şey bedelsizdir. Ekonomi yaratıcılığı değil, *çeşit ve araç açılımını* fiyatlar.
3. **Ceza yok.** CP ve AS asla düşmez. Kaldırılan nesne malzemesinin %100'ünü iade eder. Depo doluyken toplama şarj harcamaz.
4. **Para ilerleme satın almaz.** İnci -> Sikke dönüşümü yoktur; ücretli içerik CP vermez (§3.14). Ödeyen ve ödemeyen oyuncunun AS eğrisi aynıdır.
5. **Her sayı simülatörden geçer.** Bu dosyadaki planda olmayan her sabit §8'dedir ve `tools/econ-sim` ile doğrulanmadan içerik kilitlenmez (G7: hedef eğri +-%15).
6. **Tek kaynak tablo.** Diğer dokümanlar (docs/09, 10, 11, 20, 22, 23, 26, 27, 28) maliyet ve ödül yazarken buradaki formüllere atıf verir; sayı kopyalamaz.

## 2. Kararlar

| Karar | Bu dosyadaki sonucu |
|---|---|
| K3 | Tek ilerleme ekseni AS. Eşik `50 * n^1.8` (kümülatif CP). Eğilim XP bu dosyanın konusu değildir (docs/12). |
| K4 | Sikke (yumuşak), İlham (açılım), İnci (premium, 1.0'da yalnızca kazanılır), 10 malzeme, etkinlik jetonu. Her birimin tek amacı vardır (§3.5-3.7). |
| K5 | Gelir modeli ekonomiye güç sokmaz; ayrıntı docs/25. |
| K9 | Her ekonomik değişiklik bir `Command`'dır; cüzdan ve stok tek yazma yolundan değişir. |
| K11 | 1.0'da tüm değerler cihazda; İnci ve yetkiler `wallet` modülünde izole (docs/46). |
| K15 | Zamanlayıcı yok. Plan §3.8: Sikke -> malzeme Pazar rafıdır, stok oynadıkça yenilenir ("günlük" değil; G0'da kapatıldı). Bu dosyada raf takvim gününe değil **Emek Puanına** bağlıdır (§3.10). İnci harcamasındaki 3 dk geri al penceresi güvenlik gecikmesidir, K15'i ihlal etmez. |
| K20 | Temel yapı parçaları: maliyet 0, stok sınırsız, CP yalnızca tür başına bir kez (§3.1). |

## 3. Kurallar ve akışlar

### 3.1 CP kaynak tablosu

CP kümülatif ve monotondur (yalnızca artar). Her satır bir "kanal"dır; kanal kimliği kayıtta ve simülatör çıktısında aynen kullanılır.

| Kanal | Eylem | CP | Verim kuralı |
|---|---|---|---|
| `cp.building.place` | Bir bina türünü ilk kez kurmak | 120 | Bina türü başına 1 kez. Taşıma/saklama/yeniden koyma 0. |
| `cp.building.upgrade` | Yükseltme L2 / L3 / L4 / L5 | 150 / 200 / 260 / 340 | Seviye başına 1 kez. Uzmanlaşma değiştirme 0. (L6 / L7, 1.1: 430 / 530) |
| `cp.place.unique` | Katalog nesnesini (dekor, mobilya, özel parça) ilk kez adaya yerleştirmek | küçük 15 / orta 20 / büyük 30 | Boyut sınıfı ayak izinden: 1 hücre = küçük, 2-4 = orta, 5+ = büyük. Zirve kuralı (§3.2). |
| `cp.place.copy` | Aynı nesnenin 2. ve 3. kopyası | taban CP'nin %50'si, %25'i | 4. kopyadan itibaren 0. Yuvarlama aşağı. |
| `cp.part.first` | Bir yapı parçası türünü bitmiş bir yaratımda ilk kez kullanmak | 5 | Parça türü başına 1 kez. Temel (bedelsiz) parçalar dahil; kopya 0. |
| `cp.creation.finish` | Yaratım tamamlamak ("Bitir") | `30 + 3*min(yeniTur,10) + 10*[parca >= 10]` (30-70) | Sıra çarpanı ve kopya denetimi (§3.2). En az 3 parça. |
| `cp.discovery` | Keşif (parsel işareti, gece/hava keşfi, gizli nesne) | 30 | Keşif kimliği başına 1 kez. |
| `cp.collection.page` | Ada Defteri sayfası tamamlamak | 60 | Sayfa başına 1 kez (docs/26). |
| `cp.request` | Ziyaretçi isteğini tamamlamak | 15 | AS kotası: her AS'de ilk 6 istek CP verir (§3.2). |
| `cp.photo` | Fotoğraf görevi (görev balonundaki foto görevi, haftalık tema) | 25 | AS kotası: her AS'de ilk 3. |
| `cp.museum` | Müze'de benzersiz öğe sergilemek | 10 | Öğe başına 1 kez; sergi yuvası Müze seviyesiyle 6/10/14/18/24. |

CP **vermeyenler** (bilinçli): temel parçayı doğrudan adaya koymak, arazi boyama/yükseklik, taşıma, döndürme, renk değiştirme, kıyafet değiştirme, Pazar alım-satımı, ücretli paket içerikleri, görev ödülleri (görevler CP'yi yalnızca yukarıdaki kanallar üzerinden dolaylı verir), Serbest Atölye'deki her şey.

**1.0 CP arzı (hedef bütçe, simülatörle doğrulanır):**

| Kanal | Hesap | CP |
|---|---|---|
| Bina (16 bina, docs/11 seviye kapılarına göre) | 16 bina L5 (16 * 1.070) | 17.120 |
| Benzersiz nesne | 180 nesne, ortalama 19 | 3.420 |
| Kopyalar | benzersizin %75'i | 2.565 |
| Parça türü | 60 * 5 | 300 |
| Yaratım | 10 tam + 20 yarım + 20 düşük | 1.440 |
| Keşif | 40 * 30 | 1.200 |
| Koleksiyon sayfası | 43 * 60 | 2.580 |
| İstek | 24 AS * 6 * 15 | 2.160 |
| Fotoğraf | 24 AS * 3 * 25 | 1.800 |
| Müze | 1.1 binası; 1.0'da yok | 0 |
| **Toplam** | | **32.585** |

AS 25 eşiği 16.416 CP -> kapsama oranı 1,98. Kural: **kapsama oranı >= 1,6** olmalı (hiçbir oyuncu tipi tek kanala mahkum olmasın) ve **tek kanalın payı <= %55** (bina payı burada %53).

### 3.2 Azalan verim kuralları

1. **Zirve kuralı.** Her `assetId` için kayıtta `peakCount` tutulur. Yerleştirme, ancak adadaki canlı kopya sayısı `peakCount`'u aştığında "yeni" sayılır; o an `peakCount` artar ve CP/EP verilir. Sök-tak, sakla-koy, taşıma hiçbir şey vermez. Bu tek kural hem kopya spam'ini hem "kaldır-koy" sömürüsünü keser.
2. **Kopya verimi.** `peakCount` 1 -> tam, 2 -> %50, 3 -> %25, 4+ -> 0.
3. **Yaratım sıra çarpanı.** CP veren yaratımların sırasına göre: 1-10. yaratım %100, 11-30. %50, 31 ve sonrası %20. Alt sınır 5 CP.
4. **Yaratım kopya denetimi.** Yaratımın parça çoklu kümesinin (`assetId` + adet, konumdan bağımsız) hash'i daha önce CP almış bir yaratımla aynıysa 0 CP. Var olan yaratımı düzenlemek CP vermez; "kendi sürümün olarak kaydet" yeni yaratımdır ama hash aynıysa 0.
5. **AS kotası.** Tekrarlanabilir kanallar (`cp.request`, `cp.photo`) her AS'de sınırlı sayıda CP verir (6 ve 3). Kota AS atlayınca sıfırlanır; takvimle ilgisi yoktur. Kota dolunca eylem yine Sikke/ödül verir, yalnızca CP vermez.
6. **Ücretli içerik.** `source: "iap"` etiketli her varlığın CP değeri 0'dır ve koleksiyon sayfalarına sayılmaz (§3.14).
7. **Serbest Atölye.** Orada yapılan hiçbir şey CP/EP/malzeme üretmez ya da harcamaz; yaratım adaya taşınıp "Bitir" komutu ada bağlamında çalışınca kurallar uygulanır.

### 3.3 AS eşik tablosu (1-40)

`CP(n) = round(50 * n^1.8)`, `n >= 2`; AS 1 = 0 CP. `g(AS) = 1.20^(AS-1)` Sikke ölçek çarpanıdır (§3.5). "Parsel tavanı" o AS'de sahip olunabilecek toplam parsel sayısıdır (başlangıç 4 dahil) ve docs/09 §3.4 AS kapılarından türetilir. G0'da kapatıldı: bina açılış AS'leri ve 1.0'daki 16 bina docs/10 §3.2'dir; seviye kapıları docs/11 §3.7 tablolarıdır; aşağıdaki "Açılanlar" sütunu onlardan derlenmiştir.

L6/L7 kapıları (1.1-1.2, öneri; aç = binanın açıldığı AS): `L6 = min(max(aç+18, 28), 38)`, `L7 = min(max(aç+22, 34), 40)` — üst sınır: her L7 AS 40'ta erişilebilir (G0 kararı).

| AS | Kümülatif CP | Fark | g(AS) | Parsel tavanı | Açılanlar |
|---|---|---|---|---|---|
| 1 | 0 | - | 1,00 | 4 | Ev (bedelsiz), Bahçe; lif; başlangıç dekor seti (5 tarif), Kur ve Ben düğmeleri, doğal ağaç ve kaya noktaları |
| 2 | 174 | 174 | 1,20 | 4 | Ev L2; 6 dekor tarifi |
| 3 | 361 | 187 | 1,44 | 4 | Atölye (zanaat, Serbest Atölye); tahta; 8 dekor tarifi; Defter düğmesi |
| 4 | 606 | 245 | 1,73 | 5 | Depo; Yaratım Editörü (Kolay Yapı, 40 parça); Bahçe L2; ilk parsel (5.) |
| 5 | 906 | 300 | 2,07 | 5 | Kafe (ziyaretçi, istekler); Atölye L2 (kopyala/ayna, 80 parça; tuğla, kumaş); kil yatakları; foto modu; çit/yol çizgi yerleştirme |
| 6 | 1.258 | 352 | 2,49 | 6 | Kütüphane L1 (araştırma kademe I, İlham tavanı 120; `docs/65`); günlük 3 öneri |
| 7 | 1.660 | 402 | 2,99 | 6 | Koru ve Taş Ocağı (metal); Depo L2 |
| 8 | 2.111 | 451 | 3,58 | 7 | Kafe L2; Dünya düğmesi (örnek adalar, plan kodu, haftalık tema) |
| 9 | 2.610 | 499 | 4,30 | 8 | İskele (balık mini oyunu); Ev L3, Bahçe L3; Kütüphane L2 (kademe II); arazi boyama |
| 10 | 3.155 | 545 | 5,16 | 8 | Usta Kulübesi; Atölye L3 (plan rafı 10); Koru ve Taş Ocağı L2 |
| 11 | 3.745 | 590 | 6,19 | 9 | Hayvan Köşesi (ilk evcil hayvan yolu); İskele L2 |
| 12 | 4.380 | 635 | 7,43 | 10 | Gözlemevi (Gök Kadranı, gece keşifleri); Depo L3; Usta Kulübesi L2 |
| 13 | 5.059 | 679 | 8,92 | 11 | Pazar; Kafe L3, Kütüphane L3 (kademe III), Koru ve Taş Ocağı L3 (kristal damarı); Hayvan Köşesi L2 |
| 14 | 5.781 | 722 | 10,70 | 12 | Laboratuvar (cam); arazi yükseklik düzenleme; İskele L3; Gözlemevi L2 |
| 15 | 6.545 | 764 | 12,84 | 13 | Müzik Stüdyosu (ritim mini oyunu); Ev L4 (ilk uzmanlaşma); Usta Kulübesi L3; Pazar L2 |
| 16 | 7.352 | 807 | 15,41 | 14 | Spor Sahası; bölge etiketleme (docs/08); Bahçe L4; Hayvan Köşesi L3; Laboratuvar L2 |
| 17 | 8.199 | 847 | 18,49 | 14 | Meydan (haftalık yaratıcı tema); Atölye L4 (120 parça); Gözlemevi L3; Müzik Stüdyosu L2; Pazar L3 |
| 18 | 9.088 | 889 | 22,19 | 15 | L4: Depo, Kafe, Kütüphane (kademe IV); Laboratuvar L3; Spor Sahası L2 |
| 19 | 10.017 | 929 | 26,62 | 16 | L4: Koru ve Taş Ocağı, İskele; Müzik Stüdyosu L3; Meydan L2 |
| 20 | 10.986 | 969 | 31,95 | 17 | L4: Usta Kulübesi, Hayvan Köşesi, Gözlemevi; Spor Sahası L3 |
| 21 | 11.994 | 1.008 | 38,34 | 18 | L5: Ev, Bahçe; L4: Laboratuvar, Pazar; Meydan L3 |
| 22 | 13.042 | 1.048 | 46,01 | 19 | Atölye L5 (150 parça, plan 30, simetri); L4: Müzik Stüdyosu, Spor Sahası |
| 23 | 14.128 | 1.086 | 55,21 | 20 | L5: Depo, Koru ve Taş Ocağı, Kafe, Kütüphane (İlham 300, kademe V); Meydan L4 |
| 24 | 15.253 | 1.125 | 66,25 | 21 | L5: Usta Kulübesi, Hayvan Köşesi, İskele, Gözlemevi, Pazar |
| 25 | 16.416 | 1.163 | 79,50 | 22 | L5: Laboratuvar, Müzik Stüdyosu, Spor Sahası, Meydan (16 binanın tamamı L5). **1.0 AS ve parsel tavanı.** |
| 26 | 17.617 | 1.201 | 95,40 | 23 | (1.1+) 1.1-1.2 binaları docs/10 §3.2 AS'lerinde (Terzi 9 ... Oyun Parkı 20) kurulabilir; Foto Stüdyosu L5 (1.2) |
| 27 | 18.855 | 1.238 | 114,48 | 24 | - |
| 28 | 20.130 | 1.275 | 137,37 | 25 | Sera L5 (1.2); L6 kapısı (aç <= 10 binalar) |
| 29 | 21.443 | 1.313 | 164,84 | 26 | Plaj ve Havuz L5 (1.2) |
| 30 | 22.792 | 1.349 | 197,81 | 27 | Oyun Parkı L5 (1.2); 24 binanın tamamı L5'e ulaşabilir |
| 31 | 24.178 | 1.386 | 237,38 | 29 | - |
| 32 | 25.600 | 1.422 | 284,85 | 30 | L6 (aç 14 binalar). **1.1 AS ve parsel tavanı.** |
| 33 | 27.058 | 1.458 | 341,82 | 31 | L6 (aç 15 binalar) |
| 34 | 28.552 | 1.494 | 410,19 | 32 | L7 kapısı (aç <= 12); L6 (aç 16) |
| 35 | 30.081 | 1.529 | 492,22 | 33 | L6/L7 kalanlar |
| 36 | 31.646 | 1.565 | 590,67 | 33 | L7 (aç 14) |
| 37 | 33.246 | 1.600 | 708,80 | 34 | L7 (aç 15) |
| 38 | 34.880 | 1.634 | 850,56 | 35 | L7 (aç 16) |
| 39 | 36.550 | 1.670 | 1.020,67 | 35 | L7 (aç 17) |
| 40 | 38.254 | 1.704 | 1.224,81 | 36 | **1.2 AS ve parsel tavanı**; son parsel; Usta İşleri 2.0'da |

1.1-1.2'de gelecek 8 binanın açılış AS'leri docs/10 §3.2 ile aynıdır: Terzi 9, Liman 12, Müze 13, Sanat Stüdyosu 15, Foto Stüdyosu 16, Sera 18, Plaj ve Havuz 19, Oyun Parkı 20. Hepsi AS <= 20'de açılır; 24 binanın tamamı AS 30'da L5'e ulaşabilir (docs/11).

**1.0'da AS 25 sonrası:** CP birikmeye devam eder (kayıtta ham CP tutulur, AS türetilir). 1.1 yüklendiğinde oyuncu birikmiş CP'sine karşılık gelen AS'ye kutlamayla yükselir. Görünür çubuk AS 25'te "sonraki parsel" hedefini gösterir.

### 3.4 Referans zaman eğrisi

Planın zaman eğrisi (§3.2) iki farklı ölçeği karıştırır (dakika/saat = net oyun süresi; gün = takvim). Simülatörün hedefi net oyun süresiyle tanımlanır. Referans oyuncu = **aktif** profil: 1. gün toplam 4 saat, sonraki günler 3 x 30 dk. `t(gün) = 4 + 1,5 * (gün - 1)` saat.

| Plan satırı | Net oyun süresi | Hedef AS | Kümülatif CP | Bu aralıkta CP/saat |
|---|---|---|---|---|
| 10 dk | 0,17 sa | 3 | 361 | 2.166 |
| 30 dk | 0,5 sa | 5 | 906 | 1.635 |
| 1 saat | 1 sa | 7 | 1.660 | 1.508 |
| 3 saat | 3 sa | 10 | 3.155 | 748 |
| 1 gün | 4 sa | 11 | 3.745 | 590 |
| 3 gün | 7 sa | 14 | 5.781 | 679 |
| 7 gün | 13 sa | 17 | 8.199 | 403 |
| 30 gün | 47,5 sa | 24-25 (1.0 tavanı; sonrası CP birikir) | 16.416 | 238 |
| 90 gün | 137,5 sa | 32 (1.1) | 25.600 | 102 |
| 6 ay | 272,5 sa | 40 (1.2) | 38.254 | 94 |

Not: G0'da kapatıldı: plan §3.2 satırları esas alınır (1 saat Kütüphane L1, 3 saat ilk araştırma dalı, 1 gün AS 11, 3 gün AS 14, 7 gün AS 17, 30 gün AS 24-25, 90 gün AS 32, 6 ay AS 40). 1 gün -> 3 gün aralığındaki küçük hızlanma (590 -> 679 CP/sa) için simülatör kabul bandı +-%20, diğer satırlar için +-%15'tir.

**İlk saat el hesabı (simülatör öncesi tutarlılık denetimi):**

| An | CP kalemleri | Toplam | Hedef |
|---|---|---|---|
| 10 dk | Ev 120 + Bahçe 120 + 12 küçük dekor 180 | 420 | 361 (AS 3) |
| 30 dk | + Atölye 120 + Ev L2 150 + 6 dekor 100 + ilk yaratım 45 + parça türleri 30 + ilk foto 25 + parsel keşfi 30 | 920 | 906 (AS 5) |
| 60 dk | + Kafe 120 + Kütüphane 120 + Bahçe L2 150 + 10 dekor 190 + 3 istek 45 + 2 keşif 60 + Depo 120 | 1.725 | 1.660 (AS 7) |

### 3.5 Sikke: ölçek, kaynaklar, harcamalar

**Ölçek çarpanı.** `g(AS) = 1.20^(AS-1)`. Bütün Sikke ödülleri ve AS'ye endeksli fiyatlar bu çarpanla büyür; sonuç 5'in katına yuvarlanır (`r5`). Gerekçe: parsel maliyeti üsteldir (`P(n) = 200 * 1.35^n`, plan §3.1); gelir aynı mertebede büyümezse öğütme duvarı oluşur.

**Başlangıç cüzdanı:** 200 Sikke (şişe mektubunun hediyesi).

**Kaynak tablosu**

| Kaynak | Formül | Hız sınırı | Hedef pay |
|---|---|---|---|
| Ziyaretçi isteği | `r5(30 * g(AS) * z)`, z = zorluk 1 / 1,5 / 2 | Yeni istek her 15 EP'de bir gelir; en çok 3 bekleyen istek | %55 |
| Görev ödülü | `r5(30 * g(AS_görev) * k)`, k = 1 / 2 / 3 / 5 (docs/27) | Görev sayısı | %18 |
| Keşif | `r5(60 * g(AS))` | Keşif sayısı | %7 |
| Pazar satışı | birim başına `ceil(v * g(AS) * 0,25)` (v: docs/23 taban değer) | Malzeme stoğu | %10 |
| Günlük öneri | `r5(15 * g(AS))` | 3 öneri | %4 |
| Etkinlik jetonu dönüşümü | etkinlik sonunda jeton başına `r5(5 * g(AS))` | Kalan jeton | %3 |
| Mini oyun (balık, ritim) | tur başına `r5(10 * g(AS))` | Tur bir İlham şarjı harcar (§3.6) | %3 |

**Harcama tablosu**

| Harcama | Formül | Not | Hedef pay |
|---|---|---|---|
| Parsel | `P(n) = r5(200 * 1.35^n)`, n = satın alınan kaçıncı parsel | + 1-2 malzeme + AS tavanı; her 5. parselde kilometre taşı projesi (docs/09) | %50 |
| Bina kurma | `r5(150 * g(aç))` + malzeme | Ev bedelsiz | %12 |
| Bina yükseltme | `base * 1.6^(L-1)`, `base = r5(200 * g(aç))` | + malzeme + AS kapısı + araştırma şartı (docs/11) | %10 |
| Katalog tarifi | `r5(80 * g(AS_şart) * n)`, n = nadirlik 1 / 1,5 / 2,5 | Tarif bir kez alınır; kopya malzeme harcar | %13 |
| Pazar alımı | birim başına `ceil(v * g(AS) * 2)` | Raf stoğu EP ile yenilenir (§3.10) | %8 |
| Bina dış kaplaması (ücretsiz setler) | `r5(500 * g(AS))` | Usta Kulübesi | %4 |
| Uzmanlaşma değiştirme | `r5(2000 * g(AS))` | İlk seçim bedelsiz | %1 |
| Anı Dükkânı | docs/28 | Geçmiş etkinlik eşyaları | %2 |

Örnek değerler (tablo §3.3'teki g ile): istek ödülü AS 5 = 60, AS 12 = 225, AS 18 = 665, AS 25 = 2.385. Parsel: n=1 270, n=5 895, n=10 4.020, n=18 44.365. Parsel başına gereken istek sayısı: AS 5'te 4,5; AS 12'de 4,0; AS 18'de 6,0; AS 25'te 18,6. 1.0 aralığında kabul edilebilir; n > 18 için bkz. §8 madde 4 (simülatör adayı).

**İlk saat Sikke bütçesi (el hesabı):** harcama = Bahçe 180 + Atölye 260 + Ev L2 320 + ilk parsel 270 + Depo 310 + Kafe 375 + Kütüphane 450 = 2.165. Gelir = başlangıç 200 + öğretici görevler (12 görev, toplam 1.050) + bina görevleri 400 + 3 keşif 330 + 5 istek 400 = 2.380. Fark +215: oyuncu ilk saatte Sikke yüzünden takılmaz, biriktiremez de.

**Tavan:** Sikke'nin tavanı yoktur (plan §3.8). Gösterim: 10.000'den sonra kısaltma ("12,3 B", "2,9 Mn"); çocuk için birincil gösterim dolan kese piktogramıdır (docs/19, plan §5.4).

### 3.6 İlham

| Alan | Kural |
|---|---|
| Tavan | Kütüphane yok 100; L1 120; L2 160; L3 200; L4 250; L5 300 |
| Kaynak | Etkinlik (oku, çal, spor yap, keşfet, dinlen...). Kullanım başına `4 + floor(ilgiliEğilimSeviyesi / 3)` (4-7) İlham |
| Hız freni | **İlham tazeliği:** ortak 6 şarjlık havuz. Her etkinlik 1 şarj harcar. Şarj, etkinlik dışındaki eylemlerden gelen her 5 EP'de 1 dolar (§3.8). Şarj 0 iken etkinlik yine oynanır (animasyon, Eğilim XP) ama İlham vermez |
| Tekrar | Aynı etkileşim noktası art arda kullanılırsa İlham yarıya iner (aşağı yuvarlanır) ve EP verilmez |
| Tavanda | İlham tavandayken etkinlik şarj harcamaz; taşan İlham verilmez, kaybedilen bir şey yoktur |
| Harcama | Araştırma düğümleri: kademe 1-7 için 20 / 40 / 70 / 110 / 160 / 220 / 280 (kademe I-V 1.0, VI 1.1, VII 1.2; Kütüphane L1-L5 = kademe I-V; ağacın tam tanımı `docs/65`). Özel tarifler: 20-40 (docs/22) |
| Kural | Bir düğümün maliyeti, o düğümün açılabildiği AS'deki İlham tavanını aşamaz (doğrulayıcı) |
| Dönüşüm | İlham başka hiçbir birime çevrilemez, satın alınamaz |

### 3.7 İnci (1.0: yalnızca kazanılır)

| Kaynak (1.0) | Miktar | Toplam arz (yaklaşık) |
|---|---|---|
| Başarım | 1-5 | 108 (36 başarım) |
| Koleksiyon sayfası | 2-5 | 136 (43 sayfa) |
| Hikaye zinciri sonu | 5 | 15 (3 sakin) |
| Mevsim etkinliği sayfası | 5 + zincir sonu 15 | 20 |
| **Toplam** | | **279** |

Harcama: yalnızca İnci kozmetik kataloğu (docs/25 §3.6): 12 ürün, fiyat 10-35, toplam 240 İnci. Kural: **katalog toplamı <= 1.0 arzı**; her şeyi tamamlayan oyuncu kataloğun tamamını alabilir. İnci harcamasından sonra 3 dakikalık "geri al" düğmesi görünür (tek istisna olarak bir süre penceresidir; oynanışı bekletmez, yalnızca geri alma hakkını sınırlar). İnci -> Sikke, İnci -> malzeme, İnci -> İlham dönüşümü yoktur.

### 3.8 Emek Puanı (EP) ve "oynadıkça yenilenme" formülü

Kaynak noktaları, İlham tazeliği, istek gelişi, Pazar rafı ve Anı Dükkânı rafı saatle değil **Emek Puanı** ile yenilenir. EP, oyuncunun anlamlı eylemlerinin sayacıdır; kayıtta tek bir monoton tamsayıdır (`effort`).

**EP tablosu**

| Eylem | EP | Kategori | Koşul |
|---|---|---|---|
| Kaynak noktasından 1 şarj toplamak | 1 | `harvest(r)` | Depo doluysa toplama olmaz, EP yok |
| Nesne yerleştirmek | 1 | `place` | Yalnızca zirve kuralını aşan yerleştirme (§3.2) |
| İşleme tarifi (birim başına) | 1 | `craft` | |
| Eşya/kıyafet/yemek tarifi | 2 | `craft` | |
| İlham veren etkinlik (şarj harcayan) | 2 | `activity` | Art arda aynı nokta 0 |
| Mini oyun turu | 3 | `activity` | |
| Ziyaretçi isteği tamamlamak | 3 | `request` | |
| Keşif | 3 | `discover` | |
| Araştırma açmak | 3 | `research` | |
| CP veren yaratım tamamlamak | 5 | `create` | CP vermeyen yaratım 1 |
| Bina kurmak / yükseltmek | 5 | `build` | |
| Parsel açmak | 5 | `expand` | |
| Görev sayılan fotoğraf | 2 | `photo` | Kota dışı foto 0 |

EP vermeyenler: taşıma, döndürme, renk, arazi boyama/yükseklik, kıyafet değiştirme, menü gezme, Serbest Atölye, alım-satım.

**Havuz modeli.** Her ham malzeme türü `r` için bir yenilenme havuzu vardır: `acc[r]` (biriken EP) ve `T[r]` (1 şarjın EP bedeli). Şarjlar tek tek noktalara dağıtılır.

```
olay: eylem(EP = e, kategori = c, kaynakTürü = r_a veya yok)
  effort += e
  her ham malzeme türü r için:
      eğer c == harvest ve r == r_a: atla          // bir tür kendini yenileyemez
      acc[r] += e
      döngü: acc[r] >= T[r] iken
          n = r türünden, şarjı < azami olan noktalar içinde en az şarjlı (eşitlikte en küçük uid)
          n yoksa: acc[r] = T[r]; döngüden çık      // en çok 1 şarj bekletilir, birikim yok
          n.şarj += 1; acc[r] -= T[r]
  ilhamTazeliği: c != activity ise accIlham += e; her 5 EP'de 1 şarj (tavan 6, fazlası birikmez)
  istek: accIstek += e; her 15 EP'de boş yuva varsa 1 yeni istek (yoksa accIstek 15'te tutulur)
  pazarRafı: her 150 EP'de raf yenilenir (§3.10)
```

**Şarj bedelleri ve sömürü sınırı**

| Tür | T (EP / şarj) | Şarj başına verim |
|---|---|---|
| odun | 6 | 1-3 (docs/23) |
| taş | 6 | 1-3 |
| lif | 6 | 1-3 |
| kil | 8 | 1-2 |
| metal | 10 | 1-2 |
| kristal | 16 | 1 |

Yakınsama şartı (doğrulayıcı derleme zamanında denetler): yalnızca toplama yapan bir oyuncu için, bir toplamanın diğer türlerde doğurduğu şarj toplamı 1'den küçük olmalı: `max_r( sum_{s != r} 1/T[s] ) < 1`. Yukarıdaki değerlerle en büyük toplam 0,725 (kristal toplarken: 1/6 + 1/6 + 1/6 + 1/8 + 1/10). Sonuç: "yalnızca topla" döngüsü geometrik olarak söner; tam stoktan başlayan oyuncu en çok `1 / (1 - 0,725) = 3,6` kat şarj çıkarabilir, sonra başka bir şey yapması gerekir. Tempoyu bu kurar: **toplamak için kurmak, üretmek, keşfetmek gerekir.**

**Değişmezler:** `acc[r]` hiçbir zaman `T[r]`'yi aşmaz; nokta şarjı `[0, azami]` dışına çıkamaz; uygulama kapalıyken hiçbir sayaç ilerlemez (saat okunmaz); sakla/envanterdeki nokta şarj almaz ama şarjını korur.

### 3.9 Depo tavanları

Malzeme üç gruptadır: yaygın ham (odun, taş, lif, kil), nadir ham (metal, kristal), işlenmiş (tahta, tuğla, kumaş, cam). Tavan malzeme başınadır.

| Depo | AS kapısı | Yaygın ham | Nadir ham | İşlenmiş |
|---|---|---|---|---|
| Yok (L0) | 1 | 30 | 10 | 15 |
| L1 | 4 | 60 | 20 | 30 |
| L2 | 7 | 100 | 35 | 50 |
| L3 | 12 | 160 | 60 | 80 |
| L4 | 18 | 250 (uzmanlık grubu +80) | 100 | 125 |
| L5 | 23 | 400 (uzmanlık grubu +80) | 160 | 200 |

Bu tablo depo tavanlarının yetkili kaynağıdır; docs/11 aynı değerleri tekrarlar (G0 kararı). "Uzmanlık grubu": Depo L4 uzmanlaşmasının seçtiği malzeme grubu (docs/11).

Kurallar:
1. Tavandayken toplama/işleme başlamaz; şarj ve girdi harcanmaz; görsel: dolu kavanoz piktogramı + "Depo" binasına giden ipucu (docs/23 §5).
2. İade (kaldırma, geri al) tavanı **aşabilir**; taşan miktar stokta durur, yeni giriş tavanın altına inene kadar kapalıdır. Oyuncu iadeden asla malzeme kaybetmez.
3. Görev/istek ödülü olarak gelen malzeme de tavanı aşabilir.
4. **%60 kuralı (içerik doğrulayıcı):** herhangi bir tek maliyet satırı (bir bina, yükseltme, tarif, parsel için tek malzemeden istenen miktar), o içeriğin açıldığı AS'deki depo tavanının %60'ını aşamaz. Aşan içerik derlemeyi kırar ("imkansız ilerleme" sınıfı statik olarak kapanır).
5. Bina malzeme bütçesi rehberi (docs/10-11 bu bandı kullanır): kurma toplam `8 + 2 * aç` birim, 1-2 malzeme; yükseltme L için toplam `12 * L * (1 + aç/10)` birim, 2-3 malzeme.

### 3.10 Dönüşümler ve Pazar

| Dönüşüm | İzin | Kur |
|---|---|---|
| Malzeme -> Sikke | Pazar (AS 13) | `ceil(v * g(AS) * 0,25)` |
| Sikke -> malzeme | Pazar rafı | `ceil(v * g(AS) * 2)`; alım-satım makası 8 kat |
| Ham -> işlenmiş | Zanaat (docs/22) | Tarif |
| Etkinlik jetonu -> Sikke | Yalnızca etkinlik bitişinde, otomatik | `r5(5 * g(AS))` |
| İnci -> herhangi bir şey | **Yok** | - |
| Sikke -> İlham / İnci | **Yok** | - |
| İşlenmiş -> ham | **Yok** | - |

**Pazar rafı.** Raf her 150 EP'de yenilenir (takvim günü değil). Rafta: her yaygın ham malzemeden 20, nadir hamdan 6, işlenmişten 10 birim + dönen tüccarın 3 özel ürünü (dekor tarifi, renk çeşidi, kaplama; `r5(80 * g(AS) * 2,5)`). Alınmayan stok birikmez. Satışta sınır yoktur ama satış fiyatı düşüktür (valf).

### 3.11 Enflasyon valfleri

| # | Valf | Mekanizma |
|---|---|---|
| 1 | Üstel parsel maliyeti | `1.35^n`; en büyük Sikke yutağı |
| 2 | AS endeksli fiyatlar | Katalog, Pazar, kaplama fiyatları `g(AS)` ile büyür; eski Sikke yeni içerikte erir |
| 3 | Alım-satım makası | 8 kat; malzeme al-sat döngüsü her turda %87,5 kaybeder |
| 4 | Gelir hız tavanı | İstekler EP'ye bağlı (15 EP / istek, 3 yuva); Sikke üretimi emekle sınırlı |
| 5 | Depo tavanı | Stoklama sınırlı; fazla malzeme ancak düşük kurla Sikke olur |
| 6 | Dönen tüccar | Yüksek fiyatlı, tamamen kozmetik, her raf yenilemede değişen ürünler |
| 7 | Bina kaplamaları ve uzmanlaşma değişimi | İsteğe bağlı, tekrarlanabilir kozmetik yutak |
| 8 | Tek yönlü birimler | İnci ve İlham hiçbir şeye çevrilmez; jeton düşük kurla yalnızca bitişte çevrilir |
| 9 | CP kotaları | Tekrarlanabilir eylemler AS başına sınırlı CP verir; öğüterek seviye atlanmaz |
| 10 | Zirve kuralı | Sök-tak ve kopya spam'i ne CP ne EP üretir |

İzleme ölçütü: `cüzdan / en ucuz açık Sikke hedefi`. Sağlıklı bant 0,3-3. Simülatör alarmı §3.12 A5.

### 3.12 Ekonomi simülatörü (`tools/econ-sim`)

**Tanım.** `packages/core`'un ekonomi, ilerleme, zanaat, görev ve kaynak sistemlerini başsız (render/UI olmadan) çalıştıran CLI. Oyuncu yerine bir **politika** (karar veren bot) komut üretir. Saat ve RNG enjekte edilir (K9, plan §7.2); aynı tohum aynı sonucu verir. Simülatör kendi kural kopyasını **taşımaz**: gerçek `core` kodunu ve gerçek içerik paketini kullanır.

**Girdiler**

| Girdi | Kaynak |
|---|---|
| İçerik paketi | `packages/content` derlemesi (bina, tarif, görev, koleksiyon, etkinlik, satın alma tanımları) |
| Ekonomi sabitleri | `content/economy/econ.constants.json` (§4) |
| Profil tanımı | `tools/econ-sim/profiles/*.json` |
| Politika | `tools/econ-sim/policies/*.ts` |
| Eylem süre modeli | `action-times.json`: her komutun ortalama süresi ve sapması (sn); oynatma testlerinden güncellenir |
| Koşu ayarı | tohum listesi, koşu sayısı (varsayılan 500), ufuk (varsayılan 180 gün) |

**5 profil (plan §3.8)**

| Profil | Oturum düzeni | Katılım | Amaç |
|---|---|---|---|
| `yeni` | Tek oturum, 60 dk, dakika çözünürlüğünde çıktı | - | İlk 10/30/60 dk hedefleri; öğretici ekonomisi |
| `gundelik` | Günde 2 x 10 dk | Günlerin %70'i | Öğütme duvarı; başarım eşiği tavanı |
| `aktif` | 1. gün 4 sa; sonra 3 x 30 dk | %90 | Referans eğri (§3.4) |
| `odeyen` | `aktif` + 1. gün Kurucu Paketi, sonra ayda 1 paket | %90 | Ödeme avantajı denetimi |
| `odemeyen` | `aktif`, satın alma yok | %90 | `odeyen` ile kıyas tabanı |

Her profil şu politikalarla ayrı ayrı koşturulur: `dengeli` (varsayılan), `dekorator` (önce yerleştirme ve yaratım), `insaatci` (önce bina/yükseltme), `koleksiyoncu`, `eniyileyici` (en yüksek CP/emek açgözlü seçim), `minimal` (4-6 yaş: yalnızca yerleştirir, toplar, görev balonunu izler), `gorevsiz` (hiçbir görev ödülü almaz; görevlerin hiçbir şeyi kilitlemediğini kanıtlar, docs/27), `maraton` (tek kesintisiz 8 saat, açgözlü).

**Çıktılar** (koşu başına CSV + toplu JSON + HTML rapor)

1. AS eğrisi: net süre ve takvim gününe göre medyan, p10, p90.
2. Kanal bazında CP payı.
3. Sikke: cüzdan, kümülatif gelir/gider, kaynak ve yutak payları, `cüzdan / en ucuz hedef` oranı.
4. Malzeme: stok, tavana çarpma oranı, **darboğaz kaynağı** (en ucuz açık hedefi en uzun süre engelleyen birim).
5. Açılım aralığı dağılımı (iki "anlamlı açılım" arası net süre; tanım §3.13).
6. Kilometre taşı süreleri (her bina, her parsel, ilk yaratım, ilk hayvan, L4, L5).
7. İlham: tavanda geçen süre oranı, araştırma tamamlanma eğrisi.
8. İnci arzı ve katalog karşılama oranı.
9. Statik denetim raporu (yakınsama şartı, %60 kuralı, İlham tavanı kuralı, ölü uç).

**Alarm eşikleri** (herhangi biri CI'ı kırar; G7 kapısı)

| Kod | Alarm | Eşik |
|---|---|---|
| A1 | Eğri sapması | `aktif/dengeli` medyan AS, §3.4 kontrol noktalarında hedeften +-%15 dışında (3 sa ve 1 gün satırları +-%20) |
| A2 | 48 saat ilerleme yok | Herhangi bir profilde, en az 2 oturum oynanmış 48 saatlik takvim penceresinde 0 anlamlı açılım |
| A3 | Öğütme duvarı | Açılım aralığı p90: AS < 10 için > 10 dk; AS 10-19 için > 20 dk; AS 20+ için > 45 dk net süre |
| A4 | Tek oturumda tüketme | §3.13 sınırlarından herhangi biri |
| A5 | Enflasyon | `cüzdan / en ucuz açık Sikke hedefi` medyanı, oynanan sürenin %20'sinden fazlasında > 3; veya AS başına medyan cüzdan, ardışık 5 AS boyunca `g(AS)`'den hızlı büyüyor |
| A6 | Darboğaz | Tek bir birim, engellenmiş sürenin %40'ından fazlasında darboğaz |
| A7 | Depo israfı | Toplama denemelerinin %25'inden fazlası tavana çarpıyor |
| A8 | Kanal bağımlılığı | Tek CP kanalının payı > %55; veya `dekorator`/`minimal` politikası 30 günde AS 15'e, `dengeli`/`insaatci` 1.0 içeriğiyle AS 25'e ulaşamıyor |
| A9 | Ödeme avantajı | `odeyen` ile `odemeyen` medyan AS farkı herhangi bir günde > %1 |
| A10 | İlham birikmesi | İlham, oynanan sürenin %50'sinden fazlasında tavanda |
| A11 | Başarım öğütmesi | Herhangi bir başarım sayacı, `gundelik` profilde 30 günden geç doluyor |
| A12 | Ölü uç (statik) | Hiçbir açık hedefi karşılanabilir olmayan durum erişilebilir; veya %60 kuralı / yakınsama şartı / İlham tavanı kuralı ihlali |
| A13 | İlk saat | `yeni` profil 10 / 30 / 60 dk'da AS 3 / 5 / 7'nin altında (p25) ya da Sikke yüzünden engellenmiş süre > 2 dk |
| A14 | Etkinlik erişimi | `gundelik` profil etkinlik penceresinde dükkanın tamamını alamıyor; veya `maraton` ilk gün dükkanın %60'ından fazlasını alıyor (docs/28) |

### 3.13 "Tek oturumda tüketme" ve "öğütme duvarı" denetimleri

**Anlamlı açılım** = şu olaylardan biri: AS artışı, yeni bina, yükseltme, parsel, araştırma düğümü, yeni tarif, koleksiyon sayfası, ilk hayvan dostluğu, hikaye adımı.

**Öğütme duvarı (A3, A2).** Hedef ritim (plan §3.8): her 5-10 dakikada bir anlamlı açılım. Eşikler alarm tablosunda. Duvar bulunduğunda rapor şunu verir: duvarın AS'si, engelleyen birim, o anda açık hedeflerin maliyetleri ve önerilen düzeltme sırası (1. malzeme bütçesini düşür, 2. `T[r]`'yi düşür, 3. AS kapısını öne al, 4. ödülü artır).

**Tek oturumda tüketme (A4).** `maraton/eniyileyici` politikası tek 8 saatlik oturumda:

| Ölçüt | Sınır | Gerekçe |
|---|---|---|
| Ulaşılan AS | <= 17 | Referans oyuncu 13 saatte AS 18'dedir; açgözlü bot 8 saatte bunun altında kalmalı |
| Tüketilen açılım olayı | 1.0 toplamının <= %45'i | İlk günde içeriğin yarısı bitmemeli |
| Açık hedefsiz an | 0 | Bot hiçbir zaman "yapacak şey yok" durumuna düşmemeli |
| İlk 2 saat ile son 2 saat arası açılım hızı | son / ilk <= 0,5 | Fren çalışıyor olmalı (eğri yatıklaşıyor) |
| Yalnızca toplama döngüsüyle kazanılan malzeme | tam şarj stoğu x 3,6'dan fazla değil | Yakınsama şartının çalışma zamanı doğrulaması |

İki denetim birbirine karşı çalışır: valfler sıkılınca A3, gevşetilince A4 öter. İçerik ancak ikisi birlikte yeşilken kilitlenir.

### 3.14 Ödeyen / ödemeyen ayrımı

1. Ücretli paket içeriği (`source: "iap"`): CP 0, koleksiyon ödüllü sayfalara sayılmaz, kendi "paket sayfası" yalnızca damga verir (docs/26).
2. Ücretli dekor ve özel parçaların kopyaları **ücretsiz eşdeğerleriyle aynı malzeme maliyetini** taşır; satın alma anında her nesneden 2 hediye kopya verilir (çocuk "aldım ama koyamıyorum" anı yaşamasın).
3. Ücretli içerik EP'yi diğer nesnelerle aynı kuralla verir (zirve kuralı).
4. Hiçbir ücretli ürün Sikke, malzeme, İlham, depo kapasitesi, şarj, AS, araştırma vermez.
5. A9 alarmı bu kuralın bozulmadığını her derlemede kanıtlar.

## 4. Veri

Şemalar docs/47'dedir (`Currency`, `Resource`, `EconomyConstants`, `Wallet`, `ProgressionState`). Bu dosyanın eklediği alanlar:

**`content/economy/econ.constants.json` (örnek)**
```json
{
  "ver": "1.0.0",
  "as": { "base": 50, "exp": 1.8, "visibleCap": 25, "hardCap": 40 },
  "sikkeScale": { "base": 1.20, "round": 5, "startWallet": 200 },
  "cp": {
    "building.place": 120,
    "building.upgrade": { "2": 150, "3": 200, "4": 260, "5": 340, "6": 430, "7": 530 },
    "place.unique": { "small": 15, "medium": 20, "large": 30 },
    "place.copyFactor": [1, 0.5, 0.25],
    "part.first": 5,
    "creation": { "base": 30, "perNewType": 3, "newTypeCap": 10, "bigBonus": 10, "bigAt": 10, "minParts": 3,
                  "orderFactor": [[10, 1], [30, 0.5], [null, 0.2]], "floor": 5 },
    "discovery": 30, "collection.page": 60,
    "request": { "cp": 15, "perAsQuota": 6 },
    "photo": { "cp": 25, "perAsQuota": 3 },
    "museum": { "cp": 10, "slotsByLevel": [6, 10, 14, 18, 24] }
  },
  "effort": {
    "ep": { "harvest": 1, "place": 1, "craft.process": 1, "craft.item": 2, "activity": 2, "minigame": 3,
            "request": 3, "discover": 3, "research": 3, "create": 5, "create.noCp": 1, "build": 5, "expand": 5, "photo": 2 },
    "regenCost": { "res.raw.wood": 6, "res.raw.stone": 6, "res.raw.fiber": 6,
                   "res.raw.clay": 8, "res.raw.metal": 10, "res.raw.crystal": 16 },
    "ilham": { "charges": 6, "regenCost": 5 },
    "request": { "spawnCost": 15, "slots": 3 },
    "marketShelf": { "refreshCost": 150 }
  },
  "ilham": { "capByLibraryLevel": [100, 120, 160, 200, 250, 300], "perUseBase": 4, "researchTierCost": [20, 40, 70, 110, 160, 220, 280] },
  "storage": { "common": [30, 60, 100, 160, 250, 400], "rare": [10, 20, 35, 60, 100, 160], "refined": [15, 30, 50, 80, 125, 200],
               "maxCostShareOfCap": 0.6 },
  "market": { "sellFactor": 0.25, "buyFactor": 2.0 },
  "parcel": { "base": 200, "growth": 1.35 },
  "building": { "placeBase": 150, "upgradeBase": 200, "upgradeGrowth": 1.6 }
}
```

**Oyuncu durumu (ekonomiyle ilgili alanlar)**
```json
{
  "progression": { "cp": 4380, "cpByChannel": { "cp.building.place": 1320 }, "quota": { "as": 12, "request": 4, "photo": 1 },
                   "creationCpCount": 7, "creationHashes": ["a1f3..."], "partsUsed": ["part.basic.block_01"] },
  "peakCount": { "deco.garden.bench_01": 3 },
  "effort": { "total": 1842, "acc": { "res.raw.wood": 4, "res.raw.crystal": 11 }, "accIlham": 2, "ilhamCharges": 5,
              "accRequest": 9, "accShelf": 92 },
  "wallet": { "cur.soft.sikke": 1250, "cur.play.ilham": 64, "cur.premium.inci": 12 },
  "materials": { "res.raw.wood": 41, "res.refined.plank": 12 }
}
```

AS kayıtta tutulmaz; `cp`'den türetilir (tek doğruluk kaynağı). `integrity` alanı (plan §7.5) için makullük sınırları: `cp <= sum(cpByChannel)`, her kanal kendi teorik tavanını aşamaz, `peakCount >= canlı kopya`.

## 5. Hata durumları

| Durum | Neden | Önleme | Tespit | Kurtarma |
|---|---|---|---|---|
| Negatif bakiye / stok | Eşzamanlı iki harcama komutu, hatalı iade | Tek yazma yolu; komut öncesi yeterlilik denetimi; tamsayı | Özellik tabanlı test değişmezi; yükleme doğrulaması | 0'a sabitle, tanılama günlüğüne yaz, komutu reddet |
| CP kanalı teorik tavanı aşmış | Kayıt kurcalama, hata | Kanal başına tavan | Yüklemede makullük denetimi | Kanalı tavana kırp; ada yüklenir (karantina yok) |
| Depo tavanı üstünde stok | İade/ödül (meşru) veya içe aktarma | Kural 3.9-2 | - | Hata değildir; giriş kapalı kalır |
| Maliyet depoya sığmıyor | İçerik hatası | %60 kuralı derlemede | A12 | Yayına çıkamaz; çalışma zamanında maliyet tavana kırpılır ve günlüğe yazılır |
| Hiçbir açık hedef karşılanamıyor | Denge hatası | A12 statik, A3 dinamik | Oyun içi: 20 dk net sürede 0 açılım sayacı (yerel analitik) | Görev balonu en ucuz hedefi ve eksik malzemenin yerini gösterir; Pazar açıksa alım önerir |
| EP sayacı taşması / bozuk `acc` | Bozuk kayıt | `acc[r] <= T[r]` kıstırması | Yükleme | `acc` değerlerini 0'a al; şarjlar korunur |
| `g(AS)` taşması | Çok büyük sayı | Sikke 53 bit güvenli tamsayı sınırında denetlenir; AS <= 40'ta en büyük fiyat 12 milyon mertebesi | Birim test | - |
| Ücretli içerik CP verdi | `source` etiketi eksik | İçerik doğrulayıcı: `Purchase.contents` içindeki her varlık `source: "iap"` olmalı | A9 | Derleme kırılır |
| Simülatör ile oyun farklı sonuç | Kural kopyası | Simülatör `core`'u kullanır | "Bot oturumu" altın dosya testi: aynı komut dizisi oyunda ve simülatörde aynı durumu üretir | - |
| 1.0 -> 1.1 geçişinde birikmiş CP | AS 25 tavanı | Ham CP saklanır | Geçiş testi | Açılışta tek seferde seviye kutlaması; aradaki açılımlar sırayla gösterilir (atlanabilir) |

## 6. Test ve kabul ölçütleri

1. Birim: `CP(n)`, `g(AS)`, `P(n)`, yuvarlama, kopya çarpanı, sıra çarpanı, kota sıfırlama, seviye kapısı formülü; tablo §3.3 ile bayt-eşit üretilen altın dosya.
2. Özellik tabanlı: rastgele komut dizilerinde CP azalmaz; bakiye/stok negatif olmaz; `acc[r] <= T[r]`; sök-tak dizisi CP/EP üretmez; `undo(do(x)) = kimlik` ekonomik alanlarda.
3. Yakınsama: yalnızca toplama yapan bot, sonlu adımda 0 şarja iner; toplam toplanan şarj <= 3,6 x başlangıç şarjı.
4. Saat bağımsızlığı: aynı komut dizisi, sistem saati rastgele ileri/geri alınarak oynatıldığında aynı ekonomik durumu üretir (etkinlik penceresi hariç, docs/28).
5. Simülatör: 5 profil x 8 politika x 500 koşu, A1-A14'ün tamamı yeşil (G7).
6. İçerik doğrulayıcı: %60 kuralı, İlham tavanı kuralı, İnci katalog <= arz, kapsama oranı >= 1,6, kanal payı <= %55.
7. Oynatma testi: 8 oyuncudan en az 6'sı ilk saatte "malzemem/param yok, ne yapacağımı bilmiyorum" durumuna 2 dakikadan uzun düşmüyor.
8. Metinsiz derleme: maliyet ve ödül ekranları rakam okumadan anlaşılır (plan §5.4).

## 7. Bağımlılıklar

docs/09 (parsel maliyeti ve tavanı), docs/10-11 (bina ve yükseltme maliyetleri, açılış AS'leri), docs/12 (Eğilim, etkinlikler), docs/20 (ziyaretçi istekleri), docs/22 (tarifler), docs/23 (malzemeler, kaynak noktaları), docs/25 (İnci kataloğu, ücretli içerik), docs/26 (sayfa ödülleri), docs/27 (görev ödülleri), docs/28 (jeton), docs/39 (kayıt alanları), docs/42 (`integrity`), docs/47 (şemalar), docs/49 ve 51 (simülatörün CI ve araç tarafı).

## 8. Yeni sabitler (öneri)

Hepsi ekonomi simülatörüyle doğrulanacaktır.

| Sabit | Değer | Not |
|---|---|---|
| CP değerleri | §3.1 tablosu | Bina 120; yükseltme 150/200/260/340; nesne 15/20/30; parça 5; yaratım 30-70; keşif 30; sayfa 60; istek 15; foto 25; müze 10 |
| Kopya çarpanı | 1 / 0,5 / 0,25 / 0 | Plan "ilk 3 kopya azalan verim" |
| Yaratım sıra çarpanı | 10'a kadar 1; 30'a kadar 0,5; sonra 0,2 | |
| AS kotaları | istek 6, foto 3 | Takvim yerine AS'ye bağlı |
| `g(AS)` | 1,20^(AS-1) | Tüm Sikke ödül/fiyat ölçeği |
| Başlangıç cüzdanı | 200 Sikke | |
| İstek ödülü tabanı | 30 | z = 1 / 1,5 / 2 |
| Bina kurma / yükseltme tabanı | 150 / 200 x g(aç) | Yükseltme `1.6^(L-1)` planın formülü |
| Seviye kapısı formülü | L6 max(aç+18,28); L7 max(aç+22,34) | L1-L5 kapıları docs/11 §3.7 tablolarıdır (G0) |
| Parsel tavanı tablosu | §3.3 | docs/09 §3.4 AS kapılarından türetildi; 22 / 30 / 36 = AS 25 / 32 / 40 |
| 24 binanın açılış AS'leri ve 1.0'daki 16 bina | §3.3 | G0'da kapatıldı: docs/10 §3.2 ile aynı |
| EP tablosu ve `T[r]` | §3.8 | 6/6/6/8/10/16 |
| İlham tazeliği | 6 şarj, 5 EP/şarj | |
| İstek gelişi | 15 EP, 3 yuva | |
| Pazar rafı | 150 EP; makas 0,25 / 2,0 | |
| Depo tavanları | §3.9 | %60 kuralı |
| İlham tavanları | 100/120/160/200/250/300 | Plan: 100 -> 300 |
| Araştırma kademe maliyeti | 20/40/70/110/160/220/280 | |
| İnci arzı / katalog | 279 / 240 | |
| Simülatör alarm eşikleri | A1-A14 | |
| Maraton sınırları | AS <= 17, açılım <= %45 | |

**Planla çelişki ve boşluklar (G0 durumu)**

1. **AS tavanı.** G0'da kapatıldı: AS tavanı 1.0 = 25, 1.1 = 32, 1.2 = 40; parsel tavanı 22 / 30 / 36; ada alanı 48x48 baştan hazır; tavan sonrası CP birikir, tavan yükselince geriye dönük işlenir (§3.3).
2. **Seviye içeriği.** G0'da kapatıldı: 1.0 içerik hedefi 16 bina x 5 seviye; docs/11 tablolarında 16 binanın tamamı AS 25'te L5'e ulaşır; kalan 8 bina 1.1-1.2.
3. **Zaman eğrisi.** G0'da kapatıldı: plan §3.2 güncellendi (1 saat Kütüphane L1; 3 saat ilk araştırma dalı; 1 gün AS 11; 3 gün AS 14; 7 gün AS 17; 30 gün AS 24-25, 22 parsel; 90 gün AS 32; 6 ay AS 40); §3.4 buna göredir.
4. **Parsel maliyeti ölçeği.** G0'da kapatıldı: `P(n) = 200 * 1.35^n` planda kalır. n > 18 için büyüme katsayısını 1,20'ye düşüren parçalı formül (ve docs/09 §8 aday eğrisi) simülatörde sınanacak ADAY'dır; kazanan ADR ile kilitlenir.
5. **Yükseltme formülü ölçeği.** G0'da kapatıldı: plan formülü (A) `base * 1.6^(L-1)` bağlayıcıdır; seçenek B (`200 * g(AS_kapı(L))`) yalnızca simülatör adayıdır.
6. **"Günlük sınırlı" dönüşüm.** G0'da kapatıldı: plan §3.8 "Pazar rafı; stok oynadıkça yenilenir"; bu dosya uyumlu (EP tabanlı raf, §3.10).
7. **"Kalıcı CP" ifadesi.** G0'da kapatıldı: bütün CP kalıcıdır (CP asla düşmez); Müze 1.1'dedir.
8. **Görev ödülü olarak CP.** G0'da kapatıldı: görevler doğrudan CP vermez (plan §3.2 CP kaynak listesiyle uyumlu).
