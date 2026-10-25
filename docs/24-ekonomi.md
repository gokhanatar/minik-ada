# 24 — Ekonomi
> Kapsam: 1.0 = bu dosyanın tamamı (AS 1-25, 16 bina, zamanlayıcısız ekonomi, simülatör). 1.1-1.4 = AS 26-40 satırları (tavan 1.1: 28, 1.2: 32, 1.3: 36, 1.4: 40), L6-L7, kalan 8 bina; AS 40 sonrası Ada Defteri kilometre taşları. Çevrim içi (1.5+) = İnci'nin ve yetkilerin sunucu-otoriter olması (kurallar aynı, yalnızca `wallet` modülünün uygulaması değişir). 2.0 = Usta İşleri ekonomisi, ikinci ada.

## 1. Amaç ve ilkeler

Bu doküman oyunun bütün sayısal dengesini tek yerde kurar: Canlılık Puanı (CP) kaynakları, Ada Seviyesi (AS) eşikleri, Sikke/İlham/İnci akışları, kaynak noktalarının yenilenmesi, depo tavanları, enflasyon valfleri ve hepsini doğrulayan ekonomi simülatörü.

İlkeler:

1. **Saat yok, emek var (K15).** Hiçbir değer gerçek zamanla dolmaz, hiçbir işlem beklemez. Tempoyu yalnızca dört fren kurar: (a) malzeme toplamak eylem ister, (b) AS ve araştırma eşikleri, (c) depo tavanı, (d) CP yalnızca çeşitlilikten gelir; AS 20 sonrası yalnızca *yenilikten* (yenilik çarpanı, §3.2). **Ömürlük ilerleme (plan §3.2):** ilk oturum hızlı, sonra eğri yavaşlar; AS 40 aktif profilde ~2 yıl, gündelik profilde ~4-5 yıl. Yavaşlık asla bekleme/süre ile yapılmaz.
2. **Yaratıcılık bedelsiz (K20).** Temel yapı parçaları hiçbir birim harcamaz; Serbest Atölye'de her şey bedelsizdir. Ekonomi yaratıcılığı değil, *çeşit ve araç açılımını* fiyatlar.
3. **Ceza yok.** CP ve AS asla düşmez. Kaldırılan nesne malzemesinin %100'ünü iade eder. Depo doluyken toplama şarj harcamaz.
4. **Para ilerleme satın almaz.** İnci -> Sikke dönüşümü yoktur; ücretli içerik CP vermez (§3.14). Ödeyen ve ödemeyen oyuncunun AS eğrisi aynıdır.
5. **Her sayı simülatörden geçer.** Bu dosyadaki planda olmayan her sabit §8'dedir ve `tools/econ-sim` ile doğrulanmadan içerik kilitlenmez (G7: hedef eğri +-%15).
6. **Tek kaynak tablo.** Diğer dokümanlar (docs/09, 10, 11, 20, 22, 23, 26, 27, 28) maliyet ve ödül yazarken buradaki formüllere atıf verir; sayı kopyalamaz.

## 2. Kararlar

| Karar | Bu dosyadaki sonucu |
|---|---|
| K3 | Tek ilerleme ekseni AS. Eşik (kümülatif CP) iki bölgeli: `50 * n^1.8` (n <= 20), `50 * n^1.8 * 1.097^(n-20)` (n > 20); plan §3.2. İlk saat eğrisi için AS 6 ve 7 eşikleri %6 ve %10 düşüktür (§3.3). Eğilim XP bu dosyanın konusu değildir (docs/12). |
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
| `cp.building.place` | Bir bina türünü ilk kez kurmak | 85 | Bina türü başına 1 kez. Taşıma/saklama/yeniden koyma 0. |
| `cp.building.upgrade` | Yükseltme L2 / L3 / L4 / L5 | 100 / 95 / 105 / 280 | Seviye başına 1 kez. Uzmanlaşma değiştirme 0. (L6 / L7, 1.1: 330 / 400) |
| `cp.place.unique` | Katalog nesnesini (dekor, mobilya, özel parça) ilk kez adaya yerleştirmek | küçük 15 / orta 20 / büyük 30 | Boyut sınıfı ayak izinden: 1 hücre = küçük, 2-4 = orta, 5+ = büyük. Zirve kuralı (§3.2). |
| `cp.place.copy` | Aynı nesnenin 2. ve 3. kopyası | taban CP'nin %50'si, %25'i | 4. kopyadan itibaren 0. Yuvarlama aşağı. |
| `cp.part.first` | Bir yapı parçası türünü bitmiş bir yaratımda ilk kez kullanmak | 5 | **Ayrı ödül değildir; `cp.creation.finish` formülündeki `5*yeniTür` terimidir** (tek sayım, çift sayım yok). Parça türü başına 1 kez. Temel (bedelsiz) parçalar dahil; kopya 0. Kanal payı raporlarında "parça türü" satırı olarak izlenir. |
| `cp.creation.finish` | Yaratım tamamlamak ("Bitir") | `65 + 5*min(yeniTur,10) + 10*[parca >= 10]` (65-125); yeni parça türü CP'si bu formülün içindedir | Sıra çarpanı, kopya denetimi ve AS 21+ yenilik çarpanı (§3.2). En az 3 parça. Serbest Atölye bağlamında 0 (§3.2 kural 7). |
| `cp.discovery` | Keşif (parsel işareti, gece/hava keşfi, gizli nesne) | 30 | Keşif kimliği başına 1 kez. |
| `cp.collection.page` | Ada Defteri sayfası tamamlamak | 60 | Sayfa başına 1 kez (docs/26). |
| `cp.request` | Ziyaretçi isteğini tamamlamak | 15 | AS kotası: her AS'de ilk 6 istek CP verir (§3.2). |
| `cp.photo` | Fotoğraf görevi (görev balonundaki foto görevi, haftalık tema) | 30 | AS kotası: her AS'de kaydedilen ilk 3 kare (core: `photo.record`, `kind` `island`/`visit`; `atelier` karesi sayılmaz). |
| `cp.museum` | Müze'de benzersiz öğe sergilemek | 10 | Öğe başına 1 kez; sergi yuvası Müze seviyesiyle 6/10/14/18/24. |

CP **vermeyenler** (bilinçli): temel parçayı doğrudan adaya koymak, arazi boyama/yükseklik, taşıma, döndürme, renk değiştirme, kıyafet değiştirme, Pazar alım-satımı, ücretli paket içerikleri, görev ödülleri (görevler CP'yi yalnızca yukarıdaki kanallar üzerinden dolaylı verir), Serbest Atölye'deki her şey.

**1.0 CP arzı (hedef bütçe, simülatörle doğrulanır):**

| Kanal | Hesap | CP |
|---|---|---|
| Bina (16 bina, docs/11 seviye kapılarına göre) | 16 bina L5 (16 * 1.070) | 17.120 |
| Benzersiz nesne | 180 nesne, ortalama 19 | 3.420 |
| Kopyalar | benzersizin %75'i | 2.565 |
| Parça türü (yaratım formülünün `5*yeniTür` terimi) | 60 * 5 | 300 |
| Yaratım (parça türü terimi hariç) | 10 tam + 20 yarım + 20 düşük | 1.440 |
| Keşif | 40 * 30 | 1.200 |
| Koleksiyon sayfası | 43 * 60 | 2.580 |
| İstek | 24 AS * 6 * 15 | 2.160 |
| Fotoğraf | 24 AS * 3 * 30 | 2.160 |
| Müze | 1.1 binası; 1.0'da yok | 0 |
| Yenilik çarpanı düşümü | AS 21-25 istek (450 -> 60) ve foto (450 -> 60), tekrarlanan tür varsayımıyla (§3.2 kural 8) | -780 |
| **Toplam** | | **32.165** |

AS 25 eşiği 26.079 CP -> kapsama oranı 1,23. Kural: **kapsama oranı >= 1,2** olmalı (her sürümün tavanı, o sürüme kadarki toplam CP arzının en çok %83'ünü istesin; hiçbir oyuncu tipi tek kanala mahkum olmasın) ve **tek kanalın payı <= %55** (bina payı burada %53). Eski 1,6 kuralı eski eşik eğrisine aitti; ömürlük ilerleme kararıyla (plan §3.2) tavana yakın AS'ler bilinçli olarak içeriğin büyük bölümünü görmeyi ister.

**Sürüm başına CP arzı hedefi (1.1-1.4; simülatörle doğrulanır).** Geç AS'ler yalnızca yeni içerikle beslenir; her sürüm, kendi tavan eşiğini kapsama oranı 1,2 ile karşılayacak kadar *yeni tür* CP getirmelidir:

| Sürüm | AS tavanı | Tavan eşiği (CP) | Kümülatif arz hedefi (x1,2) | Sürümün eklemesi gereken yeni CP |
|---|---|---|---|---|
| 1.0 | 25 | 26.079 | 32.165 (yukarıdaki tablo) | - |
| 1.1 | 28 | 42.219 | 51.800 | ~19.600 |
| 1.2 | 32 | 77.753 | 96.400 | ~44.600 |
| 1.3 | 36 | 139.194 | 174.500 | ~78.100 |
| 1.4 | 40 | 243.675 | 308.800 | ~134.300 |

Kaynak: L6/L7 (24 bina x 960 = 23.040), 1.1-1.2 binaları, yeni koleksiyon kitapları ve sayfaları, ikinci mevsim döngüsü, yeni parça aileleri (`cp.part.first`), yeni keşifler, Müze. Bugünkü kanal değerleriyle 1.2-1.4 hedefleri içerik adediyle karşılanamaz; geç sürüm içeriğinin CP değerleri simülatörde bu tabloya göre ayarlanır (§8, açık karar 9).

### 3.2 Azalan verim kuralları

1. **Zirve kuralı.** Her `assetId` için kayıtta `peakCount` tutulur. Yerleştirme, ancak adadaki canlı kopya sayısı `peakCount`'u aştığında "yeni" sayılır; o an `peakCount` artar ve CP/EP verilir. Sök-tak, sakla-koy, taşıma hiçbir şey vermez. Bu tek kural hem kopya spam'ini hem "kaldır-koy" sömürüsünü keser.
2. **Kopya verimi.** `peakCount` 1 -> tam, 2 -> %50, 3 -> %25, 4+ -> 0.
3. **Yaratım sıra çarpanı.** CP veren yaratımların sırasına göre: 1-10. yaratım %100, 11-30. %50, 31 ve sonrası %20. Alt sınır 5 CP.
4. **Yaratım kopya denetimi.** Yaratımın parça çoklu kümesinin (`assetId` + adet, konumdan bağımsız) hash'i daha önce CP almış bir yaratımla aynıysa 0 CP. Var olan yaratımı düzenlemek CP vermez; "kendi sürümün olarak kaydet" yeni yaratımdır ama hash aynıysa 0.
5. **AS kotası.** Tekrarlanabilir kanallar (`cp.request`, `cp.photo`) her AS'de sınırlı sayıda CP verir (6 ve 3). Kota AS atlayınca sıfırlanır; takvimle ilgisi yoktur. Kota dolunca eylem yine Sikke/ödül verir, yalnızca CP vermez.
6. **Ücretli içerik.** `source: "iap"` etiketli her varlığın CP değeri 0'dır ve koleksiyon sayfalarına sayılmaz (§3.14).
7. **Serbest Atölye.** Orada yapılan hiçbir şey CP/EP/malzeme üretmez ya da harcamaz; yaratım adaya taşınıp "Bitir" komutu ada bağlamında çalışınca kurallar uygulanır. Core: `creation.finish` yükündeki `context` (`"island"` varsayılan | `"free"`); `"free"` ise ödül komutu üretilmez ve yaratım değerlendirilmiş sayılmaz (adada bitirince ödül gelir). Foto: `photo.record` `kind: "atelier"` CP vermez ve kota harcamaz.
8. **Yenilik çarpanı (AS 21 ve sonrası; plan §3.2).** Oyuncu AS 20'yi geçtikten sonra her CP olayına bir *kaynak türü* anahtarı atanır: `cp.request` -> istek türü (`requestTypeId`); `cp.photo` -> foto görevi / tema kimliği; `cp.creation.finish` -> yaratım benzerlik sınıfı (baskın parça ailesi + boyut sınıfı); `cp.place.copy` -> her zaman tekrar sayılır. Anahtar kayıtta daha önce CP almışsa (AS 20 öncesi dahil) olay **taban CP'nin %15'ini** verir (aşağı yuvarlama, alt sınır 1); yeni anahtar tam CP verir. Core uygulaması (yaratım): sınıf anahtarı = baskın parça ailesi (içerik `family`) + boyut sınıfı (<10 / <25 / 25+ parça); CP veren her yaratım sınıfını `uniqueSeen`e yazar; `level >= 21` ve sınıf görülmüşse `max(1, floor(CP * 15 / 100))`, sıra çarpanından sonra. Foto: `photo.record` yükündeki isteğe bağlı tamsayı `taskKey` (haftalık tema / görev kimliğinin içerik indeksi) anahtardır; yoksa karedeki baskın konu etiketi (en sık, eşitlikte sözlük sırasında ilki). İkisi de yoksa kare her zaman yenidir. Kota (AS başına 3) satırı CP verdiğinde anahtar `uniqueSeen`e yazılır; `level >= 21` ve anahtar görülmüşse `max(1, floor(30 * 15 / 100))` = 4 CP, yeni anahtar 30 CP. Serbest Atölye karesi (`atelier`) anahtarı yakmaz. Doğası gereği tek seferlik kanallar (`cp.building.*`, `cp.place.unique`, `cp.part.first`, `cp.discovery`, `cp.collection.page`, `cp.museum`) zaten yenidir, çarpandan etkilenmez. Çarpan diğer kurallarla (kopya, sıra, kota) çarpımsal uygulanır. Böylece geç oyunda seviye öğütmeyle değil yenilikle gelir; zamanlayıcı yoktur (K15).

### 3.3 AS eşik tablosu (1-40)

`CP(n) = round(50 * n^1.8)` (2 <= n <= 20, AS 6 için x0,94 ve AS 7 için x0,90: ilk saat eğrisi, A13); `CP(n) = round(50 * n^1.8 * 1.097^(n-20))` (n > 20); AS 1 = 0 CP. Formül plan §3.2'dir, katsayılar simülatörde kilitlenir. `g(AS) = 1.18^(AS-1)` Sikke ölçek çarpanıdır (§3.5). "Parsel tavanı" o AS'de sahip olunabilecek toplam parsel sayısıdır (başlangıç 4 dahil) ve docs/09 §3.4 AS kapılarından türetilir. G0'da kapatıldı: bina açılış AS'leri ve 1.0'daki 16 bina docs/10 §3.2'dir; seviye kapıları docs/11 §3.7 tablolarıdır; aşağıdaki "Açılanlar" sütunu onlardan derlenmiştir.

L6/L7 kapıları (1.1+, öneri; aç = binanın açıldığı AS): `L6 = min(max(aç+18, 28), 38)`, `L7 = min(max(aç+22, 32), 40)` — üst sınır: her L7 AS 40'ta erişilebilir (plan §3.4). Sürüm tavanlarına dağılım (kapının ilk erişilebildiği tavan; L6–L7 içeriğinin hangi güncellemeyle geldiği docs/54): 1.1 (AS 28) aç <= 10 binalar L6; 1.2 (AS 32) aç <= 14 L6, aç <= 10 L7; 1.3 (AS 36) aç <= 18 L6, aç <= 14 L7; 1.4 (AS 40) tamamı L7.

| AS | Kümülatif CP | Fark | g(AS) | Parsel tavanı | Açılanlar |
|---|---|---|---|---|---|
| 1 | 0 | - | 1,00 | 4 | Ev (bedelsiz), Bahçe; lif; başlangıç dekor seti (5 tarif), Kur ve Ben düğmeleri, doğal ağaç ve kaya noktaları |
| 2 | 174 | 174 | 1,18 | 4 | Ev L2; 6 dekor tarifi |
| 3 | 361 | 187 | 1,39 | 4 | Atölye (zanaat, Serbest Atölye); tahta; 8 dekor tarifi; Defter düğmesi |
| 4 | 606 | 245 | 1,64 | 5 | Depo; Yaratım Editörü (Kolay Yapı, 40 parça); Bahçe L2; ilk parsel (5.) |
| 5 | 906 | 300 | 1,94 | 5 | Kafe (ziyaretçi, istekler); Atölye L2 (kopyala/ayna, 80 parça; tuğla, kumaş); kil yatakları; foto modu; çit/yol çizgi yerleştirme |
| 6 | 1.182 | 276 | 2,29 | 6 | Kütüphane L1 (araştırma kademe I, İlham tavanı 120; `docs/65`); günlük 3 öneri |
| 7 | 1.494 | 312 | 2,70 | 6 | Koru ve Taş Ocağı (metal); Depo L2 |
| 8 | 2.111 | 617 | 3,19 | 7 | Kafe L2; Dünya düğmesi (örnek adalar, plan kodu, haftalık tema) |
| 9 | 2.610 | 499 | 3,76 | 8 | İskele (balık mini oyunu); Ev L3, Bahçe L3; Kütüphane L2 (kademe II); arazi boyama |
| 10 | 3.155 | 545 | 4,44 | 8 | Usta Kulübesi; Atölye L3 (plan rafı 10); Koru ve Taş Ocağı L2 |
| 11 | 3.745 | 590 | 5,23 | 9 | Hayvan Köşesi (ilk evcil hayvan yolu); İskele L2 |
| 12 | 4.380 | 635 | 6,18 | 10 | Gözlemevi (Gök Kadranı, gece keşifleri); Depo L3; Usta Kulübesi L2 |
| 13 | 5.059 | 679 | 7,29 | 11 | Pazar; Kafe L3, Kütüphane L3 (kademe III), Koru ve Taş Ocağı L3 (kristal damarı); Hayvan Köşesi L2 |
| 14 | 5.781 | 722 | 8,60 | 12 | Laboratuvar (cam); arazi yükseklik düzenleme; İskele L3; Gözlemevi L2 |
| 15 | 6.545 | 764 | 10,15 | 13 | Müzik Stüdyosu (ritim mini oyunu); Ev L4 (ilk uzmanlaşma); Usta Kulübesi L3; Pazar L2 |
| 16 | 7.352 | 807 | 11,97 | 14 | Spor Sahası; bölge etiketleme (docs/08); Bahçe L4; Hayvan Köşesi L3; Laboratuvar L2 |
| 17 | 8.199 | 847 | 14,13 | 14 | Meydan (haftalık yaratıcı tema); Atölye L4 (120 parça); Gözlemevi L3; Müzik Stüdyosu L2; Pazar L3 |
| 18 | 9.088 | 889 | 16,67 | 15 | L4: Depo, Kafe, Kütüphane (kademe IV); Laboratuvar L3; Spor Sahası L2 |
| 19 | 10.017 | 929 | 19,67 | 16 | L4: Koru ve Taş Ocağı, İskele; Müzik Stüdyosu L3; Meydan L2 |
| 20 | 10.986 | 969 | 23,21 | 17 | L4: Usta Kulübesi, Hayvan Köşesi, Gözlemevi; Spor Sahası L3 |
| 21 | 13.157 | 2.171 | 27,39 | 18 | L5: Ev, Bahçe; L4: Laboratuvar, Pazar; Meydan L3 |
| 22 | 15.694 | 2.537 | 32,32 | 19 | Atölye L5 (150 parça, plan 30, simetri); L4: Müzik Stüdyosu, Spor Sahası |
| 23 | 18.651 | 2.957 | 38,14 | 20 | L5: Depo, Koru ve Taş Ocağı, Kafe, Kütüphane (İlham 300, kademe V); Meydan L4 |
| 24 | 22.089 | 3.438 | 45,01 | 21 | L5: Usta Kulübesi, Hayvan Köşesi, İskele, Gözlemevi, Pazar |
| 25 | 26.079 | 3.990 | 53,11 | 22 | L5: Laboratuvar, Müzik Stüdyosu, Spor Sahası, Meydan (16 binanın tamamı L5). **1.0 AS ve parsel tavanı.** |
| 26 | 30.702 | 4.623 | 62,67 | 23 | (1.1+) 1.1-1.2 binaları docs/10 §3.2 AS'lerinde (Terzi 9 ... Oyun Parkı 20) kurulabilir; Foto Stüdyosu L5 (1.2) |
| 27 | 36.047 | 5.345 | 73,95 | 25 | - |
| 28 | 42.219 | 6.172 | 87,26 | 26 | Sera L5 (1.2); L6 (aç <= 10: Ev, Bahçe, Atölye, Depo, Kafe, Kütüphane (kademe VI), Koru ve Taş Ocağı, İskele, Usta Kulübesi, Terzi). **1.1 AS ve parsel tavanı.** |
| 29 | 49.334 | 7.115 | 102,97 | 26 | Plaj ve Havuz L5 (1.2); L6 (aç 11) |
| 30 | 57.525 | 8.191 | 121,50 | 27 | Oyun Parkı L5 (1.2); 24 binanın tamamı L5'e ulaşabilir; L6 (aç 12) |
| 31 | 66.941 | 9.416 | 143,37 | 29 | L6 (aç 13) |
| 32 | 77.753 | 10.812 | 169,18 | 30 | L6 (aç 14); L7 (aç <= 10; Kütüphane kademe VII). **1.2 AS ve parsel tavanı.** |
| 33 | 90.153 | 12.400 | 199,63 | 31 | L6 (aç 15); L7 (aç 11) |
| 34 | 104.358 | 14.205 | 235,56 | 32 | L6 (aç 16); L7 (aç 12) |
| 35 | 120.612 | 16.254 | 277,96 | 33 | L6 (aç 17); L7 (aç 13) |
| 36 | 139.194 | 18.582 | 328,00 | 33 | L6 (aç 18); L7 (aç 14). **1.3 AS ve parsel tavanı.** |
| 37 | 160.415 | 21.221 | 387,04 | 34 | L6 (aç 19); L7 (aç 15) |
| 38 | 184.629 | 24.214 | 456,70 | 35 | L6 (aç 20); L7 (aç 16) |
| 39 | 212.233 | 27.604 | 538,91 | 35 | L7 (aç 17) |
| 40 | 243.675 | 31.442 | 635,91 | 36 | L7 (aç 18-20): bütün binalar L7; son parsel. **1.4 AS ve parsel tavanı**; "Ada Ustası" unvanı. Sonrası seviye yok (§3.3 son paragraf); Usta İşleri 2.0'da |

1.1-1.2'de gelecek 8 binanın açılış AS'leri docs/10 §3.2 ile aynıdır: Terzi 9, Liman 12, Müze 13, Sanat Stüdyosu 15, Foto Stüdyosu 16, Sera 18, Plaj ve Havuz 19, Oyun Parkı 20. Hepsi AS <= 20'de açılır ve 1.1/1.2 tavanlarına sığar; 24 binanın tamamı AS 30'da L5'e ulaşabilir (docs/11).

**Sürüm tavanında (her sürüm için; 1.0'da AS 25):** CP birikmeye devam eder (kayıtta ham CP tutulur, AS türetilir). Yeni sürüm yüklendiğinde oyuncu birikmiş CP'sine karşılık gelen AS'ye (yeni tavanı aşmadan) kutlamayla yükselir. Görünür çubuk tavanda "sonraki parsel" hedefini gösterir.

**AS 40 sonrası (1.4+):** seviye yoktur (prestij/sıfırlama yok). CP birikmeye devam eder ve Ada Defteri **kilometre taşlarına** akar: AS 40 eşiğinin üstündeki her kilometre taşı yalnızca kozmetik unvan ve rozet verir (Sikke, malzeme, İlham, güç vermez); taşların listesi ve eşikleri docs/26 ile docs/63'tedir. AS 40'a ulaşmak "Ada Ustası" unvanını verir.

### 3.4 Referans zaman eğrisi

Planın zaman eğrisi (§3.2) iki farklı ölçeği karıştırır (dakika/saat = net oyun süresi; gün = takvim). Simülatörün hedefi net oyun süresiyle tanımlanır. Referans oyuncu = **aktif** profil: 1. gün toplam 4 saat, sonraki günler 3 x 30 dk. `t(gün) = 4 + 1,5 * (gün - 1)` saat.

| Plan satırı | Net oyun süresi | Hedef AS | Kümülatif CP | Bu aralıkta CP/saat |
|---|---|---|---|---|
| 10 dk | 0,17 sa | 3 | 361 | 2.166 |
| 30 dk | 0,5 sa | 5 | 906 | 1.635 |
| 1 saat | 1 sa | 7 | 1.494 | 1.176 |
| 3 saat | 3 sa | 10 | 3.155 | 830 |
| 1 gün | 4 sa | 11 | 3.745 | 590 |
| 3 gün | 7 sa | 13 | 5.059 | 438 |
| 7 gün | 13 sa | 15 | 6.545 | 248 |
| 30 gün | 47,5 sa | 20 | 10.986 | 129 |
| 90 gün | 137,5 sa | 25 (1.0 tavanı; sonrası CP birikir) | 26.079 | 168 |
| 6 ay (180 gün) | 272,5 sa | 28-29 (1.1-1.2) | 42.219-49.334 | 120-172 |
| 1 yıl (365 gün) | 550 sa | 33-34 (1.2-1.3) | 90.153-104.358 | 173-198 |
| 18 ay (547 gün) | 823 sa | 37 (1.3-1.4) | 160.415 | 205-257 |
| 2 yıl (730 gün) | 1.097,5 sa | 40 (1.4; "Ada Ustası") | 243.675 | 303 |

Not: plan §3.2 satırları esas alınır (ürün kararı: ömürlük ilerleme; 1 saat Kütüphane L1, 3 saat ilk araştırma dalı, 1 gün AS 11, 3 gün AS 13, 7 gün AS 15, 30 gün AS 20, 90 gün AS 25, 6 ay AS 28-29, 1 yıl AS 33-34, 18 ay AS 37, 2 yıl AS 40). 30 gün -> 90 gün (129 -> 172 CP/sa) ve 6 ay sonrası artış, eşiğin AS 20 sonrası 1,10 büyümesine ve sürüm içeriğinin (yeni türler) gelişine bağlıdır; bu satırlarda ve 1 gün -> 3 gün aralığında simülatör kabul bandı +-%20, diğer satırlarda +-%15'tir. 90 gün ve sonrası satırlar uzun ufuk koşusuyla ölçülür (§3.12). Sürüm takvimi varsayımı (simülatör): 1.1 ve 1.2 yayından sonraki ilk 90 gün içinde (docs/54), 1.3 ~12. ay, 1.4 ~18. ay (plan §10.2); bu takvimle aktif oyuncu 1.2 tavanına (AS 32) ~10. ayda, 1.3 tavanına (AS 36) ~16. ayda dayanır ve bir sonraki sürüme kadar (~2 ay) ilerlemesi içerik gelişiyle sınırlanır (A15).

**Gündelik profil hedefi (plan §3.2: ~2,5 kat yavaş; AS 40 4-5 yılda).** `gundelik` profil (2 x 10 dk, günlerin %70'i) ortalama ~14 dk/gün, yılda ~85 sa net oynar. Erken oyunda net süreyle sınırlıdır ve aktif profilin net süre eğrisini izler (docs/62 §3.5); geç oyunda aktif oyuncu sürüm tavanı ve yenilikle sınırlandığı için farkın kapanması beklenir. Bağlayıcı kabul ölçütü AS 40 uç noktasıdır (A16); ara satırlar uzun ufuk koşusunda izlenir:

| Hedef | Plan hedefi (aktif takvim x 2,5) | Net süre tahmini (aktif eğrisiyle aynı CP/sa) |
|---|---|---|
| AS 15 | ~2,5. hafta | ~8. hafta |
| AS 20 | ~2,5. ay | ~6-7. ay |
| AS 25 (1.0 tavanı) | ~7,5. ay | ~1,1-1,6 yıl |
| AS 28-29 | ~15. ay | ~2,2-3,2 yıl |
| AS 33-34 | ~2,5. yıl | ~4,5-6,5 yıl |
| AS 37 | ~3,75. yıl | - |
| AS 40 | 4-5. yıl (48-60. ay) | ~9-13 yıl |

Bu iki sütun çelişir: 2 x 10 dk profilde 4-5 yıl hedefi ancak geç oyunda saat başına CP'nin aktif ortalamanın ~2,5 katına çıkmasıyla (çok sayıda birikmiş yeni tür) tutar. Simülatör bunu ölçer; tutmazsa profil tanımı ya da hedef yeniden karar ister (§8 açık karar 10). A16 alarmı yalnızca 4-5. yıl uç noktasını denetler.

**İlk saat el hesabı (simülatör öncesi tutarlılık denetimi):**

| An | CP kalemleri | Toplam | Hedef |
|---|---|---|---|
| 10 dk | Ev 120 + Bahçe 120 + 12 küçük dekor 180 | 420 | 361 (AS 3) |
| 30 dk | + Atölye 120 + Ev L2 150 + 6 dekor 100 + ilk yaratım 45 + parça türleri 30 + ilk foto 30 + parsel keşfi 30 | 925 | 906 (AS 5) |
| 60 dk | + Kafe 120 + Kütüphane 120 + Bahçe L2 150 + 10 dekor 190 + 3 istek 45 + 2 keşif 60 + Depo 120 | 1.730 | 1.494 (AS 7) |

### 3.5 Sikke: ölçek, kaynaklar, harcamalar

**Ölçek çarpanı.** `g(AS) = 1.18^(AS-1)`. Bütün Sikke ödülleri ve AS'ye endeksli fiyatlar bu çarpanla büyür; sonuç 5'in katına yuvarlanır (`r5`). Gerekçe: parsel maliyeti üsteldir (`P(n) = 200 * 1.35^n`, plan §3.1); gelir aynı mertebede büyümezse öğütme duvarı oluşur.

**Başlangıç hediyesi:** 200 Sikke + odun 28, taş 22, lif 16. İlk öğretici görevin (`qst.tutorial.house_01`) `onStart` ödülüdür; bu olmadan yeni oyuncunun hiç malzemesi ve hiç kaynak noktası yoktur (çıkmaz). Öğretici zinciri sırası: Ev, Bahçe, 3 dekor, Ev L2, toplama (odun 1 + taş 1), Atölye, bank. Zincir ödülleri 80 / 90 / 100 / 130 / 100 / 150 / 150 Sikke (toplam 800) ve bazı adımlarda +6 odun; Depo ve Kafe görevleri +6 odun verir.

**Kaynak tablosu**

| Kaynak | Formül | Hız sınırı | Hedef pay |
|---|---|---|---|
| Ziyaretçi isteği | `r5((40 + 12 * AS + 4 * max(0, AS - 10)^2) * z)`, z = zorluk 1 / 1,5 / 2 (core `coinReward`; geç oyunda Sikke gelirini parsel/bina fiyatlarına yetiştirir) | Yeni istek her 20 EP'de bir gelir; en çok 3 bekleyen istek | %55 |
| Görev ödülü | `r5(30 * g(AS_görev) * k)`, k = 1 / 2 / 3 / 5 (docs/27) | Görev sayısı | %18 |
| Keşif | `r5(60 * g(AS))` | Keşif sayısı | %7 |
| Pazar satışı | birim başına `ceil(v * g(AS) * 0,25)` (v: docs/23 taban değer) | Malzeme stoğu | %10 |
| Günlük öneri | `r5(15 * g(AS))` | 3 öneri | %4 |
| Etkinlik jetonu dönüşümü | etkinlik sonunda jeton başına `r5(5 * g(AS))` | Kalan jeton | %3 |
| Mini oyun (balık, ritim) | yalnızca ilk buluşta (yeni balık türü / yeni plak) `r5(10 * g(AS))`; tekrar tur Sikke vermez | Tur bir İlham şarjı harcar (§3.6) | %3 |

**Harcama tablosu**

| Harcama | Formül | Not | Hedef pay |
|---|---|---|---|
| Parsel | `P(n) = 200 * 1.35^n` (n <= 18), sonrası `P(18) * 1.15^(n-18)` (parçalı eğri, §8 madde 4 kabul edildi; son parsel 275.000); n = 2..14'te Sikke formülden yüksek (parsel1b, docs/09 §3.4: odun/taş bedeli Sikke'ye kaydırıldı) | + 1-2 malzeme + AS tavanı; her 5. parselde kilometre taşı projesi (docs/09) | %50 |
| Bina kurma | `r5(150 * g(aç))` + malzeme | Ev bedelsiz | %12 |
| Bina yükseltme | `base * 1.6^(L-1)`, `base = r5(200 * g(aç))` | + malzeme + AS kapısı + araştırma şartı (docs/11) | %10 |
| Katalog tarifi | `r5(80 * g(AS_şart) * n)`, n = nadirlik 1 / 1,5 / 2,5 | Tarif bir kez alınır; kopya malzeme harcar | %13 |
| Pazar alımı | birim başına `ceil(v * g(AS) * 2)` | Raf stoğu EP ile yenilenir (§3.10) | %8 |
| Bina dış kaplaması (ücretsiz setler) | `r5(500 * g(AS))` | Usta Kulübesi | %4 |
| Uzmanlaşma değiştirme | `r5(2000 * g(AS))` | İlk seçim bedelsiz | %1 |
| Anı Dükkânı | docs/28 | Geçmiş etkinlik eşyaları | %2 |

Örnek değerler (tablo §3.3'teki g ile): istek ödülü AS 5 = 60, AS 12 = 225, AS 18 = 665, AS 25 = 2.385. Parsel: n=1 270, n=5 2.450 (formül 895), n=10 9.250 (formül 4.020), n=18 44.365 (n=2..14 `formula.overrides`, docs/09 §3.4, parsel1b). Parsel başına gereken istek sayısı: AS 5'te 4,5; AS 12'de 10,9 (önce 4,0); AS 18'de 13,9 (önce 6,0); AS 25'te 18,6. 1.0 aralığında kabul edilebilir; n > 18 için bkz. §8 madde 4 (simülatör adayı).

**İlk saat Sikke bütçesi (el hesabı):** harcama = Bahçe 180 + Atölye 260 + Ev L2 320 + ilk parsel 270 + Depo 310 + Kafe 375 + Kütüphane 450 = 2.165. Gelir = başlangıç 200 + öğretici görevler (7 görev, toplam 800 Sikke; zincir `onStart` 200 ile 1.000) + bina görevleri 400 + 3 keşif 330 + 5 istek 400 = 2.130. Fark -35: ilk saatte Sikke hedefe çok yakın, kıt; bina görevleri ve istek ödülleri sırayı kurtarır (A13 sınırda, §3.12).

**Tavan:** Sikke'nin tavanı yoktur (plan §3.8). Gösterim: 10.000'den sonra kısaltma ("12,3 B", "2,9 Mn"); çocuk için birincil gösterim dolan kese piktogramıdır (docs/19, plan §5.4).

### 3.6 İlham

| Alan | Kural |
|---|---|
| Tavan | Kütüphane yok 100; L1 120; L2 160; L3 200; L4 250; L5 300 |
| Kaynak | Etkinlik (oku, çal, spor yap, keşfet, dinlen...). Kullanım başına `2 + floor(ilgiliEğilimSeviyesi / 3)` (2-5) İlham |
| Hız freni | **İlham tazeliği:** ortak 6 şarjlık havuz. Her etkinlik 1 şarj harcar. Şarj, etkinlik dışındaki eylemlerden gelen her 10 EP'de 1 dolar (§3.8). Şarj 0 iken etkinlik yine oynanır (animasyon, Eğilim XP) ama İlham vermez |
| Tekrar | Aynı etkileşim noktası art arda kullanılırsa İlham yarıya iner (aşağı yuvarlanır) ve EP verilmez |
| Tavanda | İlham tavandayken etkinlik şarj harcamaz; taşan İlham verilmez, kaybedilen bir şey yoktur |
| Harcama | Araştırma düğümleri: kademe 1-7 için 20 / 40 / 70 / 140 / 200 / 240 / 290 (kademe I-V 1.0, VI 1.1, VII 1.2; Kütüphane L1-L5 = kademe I-V; ağacın tam tanımı `docs/65`). Özel tarifler: 20-40 (docs/22) |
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
  istek: accIstek += e; her 20 EP'de boş yuva varsa 1 yeni istek (yoksa accIstek 20'de tutulur)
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

**Kozmetik paketler (eco4, A5 yutağı).** Rafta (Pazar L3 "sipariş") 4 işlenmiş kalem daha vardır: Boya paketi, Desen kalıbı, Tohum paketi, Çiçek paketi (`res.proc.paint_01`, `pattern_01`, `seedpack_01`, `petal_01`; `sellCoin` 5, döngü başına 48 birim, Depo tavanı 12-120). Alım fiyatı olağan malzeme kuruyla AS'ye göre ölçeklenir (`ceil(5 * g(AS) * 2)` = `10 g(AS)`); her paket `rcp.cosm.*` tarifiyle (istasyon Pazar L3, `craft.make`) bir kopya dekora dönüşür ve tüketilir (tabela, halı, papatya tarhı, çiçek). Kopya sökülürse olağan kural gereği paket iade edilir (plan §3.8); iade edilen paket yeniden kullanılır ya da Pazar'da `0,25` kuruyla satılır, yani Sikke yutağı alım bedelinin ~%87'sidir. Tekrar alınabilir, tamamen kozmetiktir: Sikke/malzeme/CP/İlham vermez (kopya yerleştirme CP'si olağan kopya kuralıdır, ilk tür dışında CP yok), ödeme avantajı yoktur (A9), çocuğa ceza yoktur (alım zorunlu değil, hiçbir hedefi kilitlemez). Koleksiyon: `col.material.cosmetic_01` ödülsüz sayfa (V-K09 43 ödüllü sayfa sınırı korunur). Simülatör bot modeli: `cosmetics` (config.ts).

### 3.11 Enflasyon valfleri

| # | Valf | Mekanizma |
|---|---|---|
| 1 | Üstel parsel maliyeti | `1.35^n`; en büyük Sikke yutağı |
| 2 | AS endeksli fiyatlar | Katalog, Pazar, kaplama fiyatları `g(AS)` ile büyür; eski Sikke yeni içerikte erir |
| 3 | Alım-satım makası | 8 kat; malzeme al-sat döngüsü her turda %87,5 kaybeder |
| 4 | Gelir hız tavanı | İstekler EP'ye bağlı (20 EP / istek, 3 yuva); Sikke üretimi emekle sınırlı |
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
| Koşu ayarı | tohum listesi, koşu sayısı (varsayılan 500), ufuk (varsayılan 180 gün Monte Carlo; **uzun ufuk koşusu** `aktif` 730 gün, `gundelik` 1.825 gün, koşu sayısı 100) |
| Sürüm takvimi | uzun ufukta içerik paketlerinin devreye girdiği gün: 1.1 ve 1.2 ilk 90 gün içinde (docs/54), 1.3 365, 1.4 547 (plan §10.2); her sürüm kendi AS/parsel tavanını getirir |

**5 profil (plan §3.8)**

| Profil | Oturum düzeni | Katılım | Amaç |
|---|---|---|---|
| `yeni` | Tek oturum, 60 dk, dakika çözünürlüğünde çıktı | - | İlk 10/30/60 dk hedefleri; öğretici ekonomisi |
| `gundelik` | Günde 2 x 10 dk | Günlerin %70'i | Öğütme duvarı; başarım eşiği tavanı; AS 40'a 4-5 yıl (§3.4) |
| `aktif` | 1. gün 4 sa; sonra 3 x 30 dk | %90 | Referans eğri (§3.4); AS 40'a ~2 yıl |
| `odeyen` | `aktif` + 1. gün Kurucu Paketi, sonra ayda 1 paket | %90 | Ödeme avantajı denetimi |
| `odemeyen` | `aktif`, satın alma yok | %90 | `odeyen` ile kıyas tabanı |

Her profil şu politikalarla ayrı ayrı koşturulur: `dengeli` (varsayılan), `dekorator` (önce yerleştirme ve yaratım), `insaatci` (önce bina/yükseltme), `koleksiyoncu`, `eniyileyici` (en yüksek CP/emek açgözlü seçim), `minimal` (4-6 yaş: yalnızca yerleştirir, toplar, görev balonunu izler), `gorevsiz` (hiçbir görev ödülü almaz; görevlerin hiçbir şeyi kilitlemediğini kanıtlar, docs/27), `maraton` (tek kesintisiz 8 saat, açgözlü).

**Çıktılar** (koşu başına CSV + toplu JSON + HTML rapor)

1. AS eğrisi: net süre ve takvim gününe göre medyan, p10, p90; sürüm tavanına varış günü ve tavanda geçen gün sayısı.
2. Kanal bazında CP payı; AS 21+ CP'sinin yeni tür / tekrar (yenilik çarpanlı) dağılımı.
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
| A1 | Eğri sapması | `aktif/dengeli` medyan AS, §3.4 kontrol noktalarında hedeften +-%15 dışında (+-%20 bantlı satırlar §3.4 notunda); 90 gün ve sonrası uzun ufuk koşusunda |
| A2 | 48 saat ilerleme yok | Herhangi bir profilde, en az 2 oturum oynanmış 48 saatlik takvim penceresinde 0 anlamlı açılım (§3.13). AS artışı şart değildir: geç oyunda AS aylar sürer, açılım yeni türlerden gelir. Oyuncu sürüm tavanında ve o sürümün tüm yeni türlerini tüketmişse pencere sayılmaz; bunun yerine A15 |
| A3 | Öğütme duvarı | Açılım aralığı p90: AS < 10 için > 10 dk; AS 10-19 için > 20 dk; AS 20+ için > 45 dk net süre (tavanda ve yeni tür tükenmişken sayılmaz) |
| A4 | Tek oturumda tüketme | §3.13 sınırlarından herhangi biri |
| A5 | Enflasyon | `cüzdan / en ucuz açık Sikke hedefi` medyanı, oynanan sürenin %20'sinden fazlasında > 3; veya AS başına medyan cüzdan, ardışık 5 AS boyunca `g(AS)`'den hızlı büyüyor |
| A6 | Darboğaz | Tek bir birim, engellenmiş sürenin %40'ından fazlasında darboğaz |
| A7 | Depo israfı | Toplama denemelerinin %25'inden fazlası tavana çarpıyor |
| A8 | Kanal bağımlılığı | Tek CP kanalının payı > %55; veya `dekorator`/`minimal` politikası 30 günde AS 13'e, `dengeli`/`insaatci` 1.0 içeriğiyle AS 25'e ulaşamıyor |
| A9 | Ödeme avantajı | `odeyen` ile `odemeyen` medyan AS farkı herhangi bir günde > %1 |
| A10 | İlham birikmesi | İlham, oynanan sürenin %50'sinden fazlasında tavanda |
| A11 | Başarım öğütmesi | Herhangi bir başarım sayacı, `gundelik` profilde 30 günden geç doluyor |
| A12 | Ölü uç (statik) | Hiçbir açık hedefi karşılanabilir olmayan durum erişilebilir; veya %60 kuralı / yakınsama şartı / İlham tavanı kuralı ihlali |
| A13 | İlk saat | `yeni` profil 10 / 30 / 60 dk'da AS 3 / 5 / 7'nin altında (p25) ya da Sikke yüzünden engellenmiş süre > 2 dk |
| A14 | Etkinlik erişimi | `gundelik` profil etkinlik penceresinde dükkanın tamamını alamıyor; veya `maraton` ilk gün dükkanın %60'ından fazlasını alıyor (docs/28) |
| A15 | Sürüm tavanı dengesi | Uzun ufukta `aktif/dengeli` bir sürümün tavanına o sürümün yayınından 30 günden kısa sürede varıyor ve bir sonraki sürüme kadar > 120 gün tavanda kalıyor; veya bir sürümün yeni CP arzı §3.1 sürüm arzı tablosunun %85'inin altında |
| A16 | Ömürlük hedef | `aktif/dengeli` AS 40'a 20. aydan önce veya 28. aydan sonra; `gundelik/dengeli` AS 40'a 42. aydan önce veya 60. aydan sonra ulaşıyor |
| A17 | Öğütmeyle seviye | `eniyileyici` politikada AS 21+ kazanılan CP'nin > %10'u tekrar (yenilik çarpanlı) olaylardan geliyor; yenilik çarpanı işlemiyor demektir |

**Simülatör durumu (2026-10-25 eco4 + parsel1b, `standart` mod, tohum 20261001; rapor `docs/sim/rapor-2026-10-25-parsel.md`, öncesi `docs/sim/rapor-2026-10-25.md`).** 17 alarmdan 16'sı yeşil; kırmızı yalnız A5 (kök neden ve sayılar "Bilinen açık"ta). Bu turda kapananlar:

- **A3 (öğütme duvarı) ve A2 (48 saat ilerleme yok): ara açılımlar.** Kök neden iki ayrı şeydi. (1) Açılım yoğunluğu: eco3'te anlamlı açılım yalnız bina, araştırma, tarif, AS atlama gibi seyrek olaylardı; renk, desen, dekor varyantı ve parça türü açılım sayılmıyordu. Şimdi her ilerleme puanı adımında (`P = Emek Puanı + 0,2 x CP`; AS < 10 için 20, 10-19 için 22, 20-36 için 25, 37+ için 14 puan) küçük bir açılım ("yeni seçilebilir şey") gelir; adımın sürüm kapısı `granular.refPath` ile eşlenir (o AS tavanlı sürüm yayınlanmadan açılmaz, AS'ye bağlı değildir: kozmetik, güç vermez). Toplam 7.072 adım (5 yılda ~3,9 / gün): 1.0 = 858, 1.1 = 445, 1.2 = 1.383, 1.3 = 1.260, 1.4 = 3.126. Neden CP tek başına değil: malzeme toplama oturumu 0 CP verir (CP/saat 230-1.300 arasında oynar, 20 dakikalık bir pencerede 0 CP gelebilir); Emek Puanı her eylemde artar; ikisi birlikte sayılınca aralık oyun süresiyle orantılı kalır. Ölçüm: A3 aktif AS < 10 / 10-19 / 20+ p90 12,6 / 23,1 / 88,6 -> 6,8 / 6,2 / 9,6 dk (gündelik 13,7 / 21,3 / 35,2 -> 6,9 / 6,6 / 7,9). (2) Sahte "açık ama yavaş hedef" penceresi: AS 39-40'ta gündelik bot, yalnızca CP'si düşük "öğütme" hedeflerini (kopya, yaratım) seçip tek yeni-şey hedefini (parsel kilometre taşı, ~3 sa malzeme) hiç tamamlamıyordu; hedef "açık" sayıldığı için tükenmiş günler pencereye giriyordu (uzun gündelik 875 pencere). Bot sürüm tavanındayken ya da AS >= 38'de CP değeri < 30 olan hedefler arasında en ucuz yeni-şey hedefine yönelir (`policy.grindValue`, `chaseFromAs`; açık projeyi izleyen çocuk). Ölçüm: A2 gündelik %100 -> %1 koşu (22,4 -> 0,0 pencere), aktif %91 -> %0, uzun gündelik %100 -> %7 (875 -> 0,1).
- **Veri karşılığı (içerik).** 1.0'ın 858 adımı gerçek içerikte dekor varyantlarına dağıtıldı: `defs/deco` içindeki 1.124 varyanttan her ailenin ilk varyantı (177) baştan açık, kalan 947'si `unlock: { type: "progress_gte", value }` ile kilitli (eşikler 1-20.285, en çok 1,1 varyant / adım; üretici `tools/econ-sim/src/gen-unlock-steps.ts`, çıktısı deterministik). Yeni koşul `progress_gte` (Emek Puanı toplamı + floor(CP / 5), docs/47); çekirdek yerleştirme kilitli varyantı `locked` ile reddeder (`placement`); derleyici V-U01: yalnızca varyantta ve 20.304'ü (AS 25) aşmayan eşik. İçerik sayısı değişmedi (yeni dekor tanımı yok). **Yazım yükü (sürüm içeriği):** 1.1+ sürümlerinin her biri yukarıdaki adım sayısını (445 / 1.383 / 1.260 / 3.126) varyant, renk, desen ya da parça türü olarak getirmelidir; gerçek içerikte bu hacim henüz yoktur (docs/54).
- **A5: Pazar kozmetik yutağı (kısmi).** 4 kozmetik malzeme ve tarifleri eklendi (§3.10); simülatör botu kazandığı Sikke'nin %7'sini bu paketlere harcar (gündelik de). Oran > 3 süresi %90 -> %84, ardışık AS 8 -> 8: kırmızı kalıyor (neden aşağıda).

Önce -> sonra (aktif/dengeli, `standart`): A2 kırmızı -> yeşil, A3 kırmızı -> yeşil, A5 kırmızı -> kırmızı (%90 -> %84); A1, A4, A6-A17 yeşil kaldı (A16: aktif 21,3, gündelik 50,1. ay; A15 1.2 kuraklığı 91 -> 99,5 gün; A10 İlham tavanda %26 -> %31; A4 son/ilk 2 sa hızı 0,17 -> 0,31).

**Önceki tur (2026-10-24 eco3, rapor `docs/sim/rapor-2026-10-24.md`).** 17 alarmdan 14'ü yeşil, 3'ü kırmızı (A2, A3, A5). Tur başında 5 kırmızıydı (A2, A3, A4, A5, A13). Bu turda kapananlar:

- **A4 (kök neden: simülatörün şarj bedeli).** Simülatör odun/taş/lif `T`'sini 5 alıyordu; içerik düğümleri (`packages/content/defs`) ve §3.8 tablosu 6'dır. Simülatör 6'ya eşitlendi: maraton AS 16 -> 13, son/ilk 2 sa açılım hızı 0,81 -> 0,17, tüketilen açılım %20 -> %9. Yani ölçümler oyundan ~%20 hızlıydı; artık oyunla aynı. Yan etki (alarm dışı): parsel sayısı 1. günde 7 -> 6, 30. günde 17 -> 13 (docs/09 §6 hedefi 9 ve 16; ±%15 dışında; parsel1b ile kapandı, aşağıda); A3 aktif AS < 10 ve 10-19 p90 10,6/20,5 -> 12,6/23,1 dk.
- **A13 (ilk saat eğrisi).** AS 6 ve 7 eşikleri %6 ve %10 düşürüldü (core `AS_THRESHOLDS`, §3.3 tablosu): 60. dk p25 AS 6 -> 7; 10 ve 30. dk aynı, AS 8+ eşikleri değişmedi. Neden eşik: 60. dk'da CP ~1.560 idi (hedef 1.660); ilk saat odunla sınırlı (başlangıç odun +20 -> 30. dk AS 6, A1 kırmızı) ve yaratım CP'sine çok duyarlı (taban 85 -> %52, 100 -> %89 koşu AS 7'de), ama yaratım CP'si tüm oyunu değiştiriyor.
- **A16/A15 payı.** `catalog.lateGateBack` 6 -> 8 (1.1+ içeriğinin AS kapısı aralığı [önceki tavan - 8, yeni tavan]): gündelik AS 40 57,5 -> 47,7. ay (üst sınır 60), 1.2 içerik kuraklığı 117 -> 91 gün (sınır 120), gündelik A2 pencereleri 30 -> 22.

Önce -> sonra (aktif/dengeli, `standart`): A2 gündelik 18,7 -> 22,4 pencere/koşu (kırmızı); A3 aktif 10,6 / 20,5 / 93,6 -> 12,6 / 23,1 / 88,6 dk (kırmızı); A4 AS 16 / 0,81 -> 13 / 0,17 (yeşil); A5 %92 -> %90, ardışık 8 -> 8 (kırmızı); A13 60. dk p25 AS 6 -> 7 (yeşil). A1, A6-A12, A14-A17 yeşil kaldı (A16: aktif 21,2, gündelik 47,7. ay).

**Ayar kolları** (`tools/econ-sim/src/config.ts`, varsayılanda etkisiz; deneyler `--ayar '{...}'` ile): `income.mul` (kaynak başına Sikke çarpanı: gorev/kesif/oneri/pazar), `market.botBuysRefined` (bot Pazar rafından tahta/tuğla/kumaş/cam alır), `building.priceBeta` (L3+ yükseltme bedelini `(g(kapı)/g(aç))^beta` ile kapı AS'sine bağlar), `building.l6Gate`/`l7Gate` (L6/L7 kapı formülü), `pages.lateDecorPerPage`, `as.early` (AS eşik çarpanları). eco4 ile: `granular` (ara açılım: `cpWeight`, `epPerStep`, `refPath`), `cosmetics` (Pazar kozmetik yutağı: `share`, `reserveMul`, `horizonSec`, `products`, `perCycle`, `unitBase`, `minPazarLevel`), `policy` (`grindValue`, `chaseFromAs`).

#### Bilinen açık

Tek alarm kapanmadı: **A5 Enflasyon** (oran > 3 süresi %84; parsel1b sonrası %81 (hafif iyileşti, kapanmadı), hedef <= %20; cüzdanın g(AS)'den hızlı büyüdüğü ardışık AS 8 (AS 3-10), hedef < 5). `standart`, aktif/dengeli.

| Neden | Sayı |
|---|---|
| "En ucuz açık Sikke hedefi" çoğu zaman malzeme bekleyen eski bir yükseltmedir; cüzdan bunun katlarında kalır. Oran > 3 süresinin en büyük payı bu bayat hedeflerden gelir (aktif, 5 koşu): Depo L2 (320 Sikke, odun 16 + taş 10 + tahta 4) ~860 dk, Bahçe L3 ~430 dk, Ev L4 ~365 dk, Gözlemevi L4 ~210 dk. Bu hedefler Sikke yüzünden değil odun (AS 11-15) ve tuğla/tahta yüzünden bekler; bot onları düşük skorla sıraya atar | Cüzdan AS 4 / 7 / 10 / 13 / 16 / 19 / 22: 735 / 2.380 / 7.831 / 14.968 / 26.020 / 51.712 / 112.584 Sikke; en ucuz açık hedef 150-3.800 |
| Oran yalnız ölçeğe değil bileşime bağlıdır. Yutağı büyütmek (cüzdanı en ucuz hedefin 3 katına indirmek) Sikke'yi bağlayıcı birim yapar ve A6 / A8 / A16 / A15'i bozar: A5 ile A6 aynı eğridedir | Aşağıdaki deney tablosu |
| Ardışık 8 AS (3-10): cüzdan AS başına >1,18 kat büyür; ilk saat bütçesi (§3.5) bilerek Sikke'ye yakın, ama AS 4-10'da hiçbir yutak yoktur (Pazar AS 13) | AS 5 -> 6 oranı 1,20 (1.230 -> 1.480), tek bir ~100 Sikke'lik harcama zinciri kırardı; 270 Sikke'lik 6. parsel (AS 6) bot önceliğinde 1 saatten sonra alınıyor |

eco4 deney tablosu (aktif/dengeli 180 gün, 30-100 koşu, aynı tohum; "Sikke payı" A6'nın birim payıdır, eşik %40):

| Ayar | Oran > 3 süresi | A6 Sikke payı | Yan etki |
|---|---|---|---|
| Yutak yok (eco3) | %90-99 | %0 | - |
| Kozmetik, bütçesiz (yalnız rezerv) | %17-18 | %61-69 | gündelik AS 40'a 5 yılda %6 koşuda varır (A16), donuk AS 24 (A8), 1.2 kuraklığı 201-240 gün (A15), A6 kırmızı |
| Kozmetik, gelirin %60'ı | %29-30 | %59 | A6 kırmızı |
| Kozmetik, gelirin %35'i | %48-50 | %32-36 | donuk AS 24 (A8), gündelik AS 40 %3 (A16) |
| Kozmetik, gelirin %15'i | %71 | - | donuk dengeli AS 24 (A8) |
| **Kozmetik, gelirin %7'si (eco4 varsayılanı)** | **%84** | **%6** | 16 alarm yeşil |
| Bayat hedefi yaşa göre öne alan bot (`ageBoost`, geri alındı), yutaksız | %27-35 | %18-20 | donuk AS 22 (A8), aktif AS 40'a varmaz (A16), A4, A10, A11, A14, A15 kırmızı |
| Gelir x0,5 (istek) + kozmetik | %17-24 | %43-69 | A6 kırmızı |
| Parsel tablosu: erken satırlarda odun azaltma (docs/09 §3.4 satır 5-8) | - | - | 1. gün parsel 6 -> 8, ama gündelik İyi Komşu 12 isteğe 38. günde varır (A11 kırmızı); simülatör Sikke formülüne ve AS kapısına duyarsız (parsel sayıları değişmedi). **Çözüldü: parsel1b (aşağıda)** |

eco4 ikinci tur: malzeme darboğazı kolu (yol a; aktif/dengeli `standart`, aynı tohum; taban: %84 / ardışık 8). Bayat hedeflerin gerçek engeli ölçüldü: oran > 3 süresinin payları Depo L2 (odun 16) ~570-860 dk, Bahçe L3 (tahta 6, odun 16) ~250-430 dk, Ev L4 (tuğla 10) ~310 dk; AS 2-19 aralığı %100, AS 20+ kısmen. Denenenler:

| Kol | Oran > 3 | Ardışık AS | Diğer alarmlar |
|---|---|---|---|
| L2-L4 bina bedeli: tuğla/tahta x0,7 | %75 | 8 | A8 kırmızı (donuk AS 24) |
| L2-L4 odun x0,5, tuğla/tahta x0,6, kumaş x0,7 | %60 | 8 | A2, A8 kırmızı (gündelik/donuk kenar değerleri) |
| L2-L4 odun x0,4 (+ taş x0,8) | %57 | 4 | A1 (eğri çok hızlı), A8, A15 kırmızı |
| Tahta tarifi 2 odun -> 2 tahta (docs/22 #1) | %89 | **4** | yalnız A5 kırmızı; ama `craft.test` 4 test ve docs/22 değişir |
| Tuğla tarifi 2 kil + 1 taş -> 2 tuğla | %84 | 8 | A15 kırmızı |
| Koru odun verimi +1 (her seviye) | %87 | 4 | A8, A11 kırmızı (gürültü kenarında) |
| Parsel satır 5-8 odun azaltma + tahta x2 | %89 | 4 | 1. gün parsel 8, A11 (İyi Komşu 12 isteğe >30. gün) kırmızı |
| **Parsel1b (aşağıda): parsel bedeli odundan Sikke'ye + bot yönelimi** | **%81** | 8 | 16 alarm yeşil (A5 hariç hepsi); 5 parsel kontrol noktası bantta |

Okuma: malzeme bedeli ve arzı oran > 3 süresini en çok %90 -> %57'ye indirir ve her denemede eğri/kenar alarmlardan (A1, A2, A8, A15) biri bozulur; oran <= %20 için gereken, cüzdanın en ucuz açık hedefin 3 katına inmesidir, yani Sikke'nin bağlayıcı olması (A6'yı bozar). Tek başına yeterli kol yok; tahta tarifi çıktısını ikiye katlamak ardışık-AS ölçütünü (4 < 5) kapatır ve diğer alarmları yeşil bırakır, ama oran payını kapatmaz; oyun içeriğini (docs/22, `craft.test`) A5'i kapatmadan değiştirmemek için uygulanmadı. Parsel sayıları da aynı kolla (satır 5-8 odunu) yalnız 1. günü 8'e çeker; 7. ve 30. gün Usta Kulübesi/KT1 ve bot önceliğine bağlı kaldı.

Sonuç: A5 ve A6 aynı kolu çekiyor; Sikke birimi tek başına bağlayıcı olmadan oran <= 3 sağlanamıyor, çünkü açık hedef listesindeki eski, düşük fiyatlı yükseltmeler (odun/tuğla bekleyen) cüzdana göre çok ucuz kalıyor. Çözüm ürün kararı: (a) AS 10-19 odun/tuğla bekleyen yükseltmelerin hızla tamamlanması (kaynak noktası sayısı: Bahçe/Koru L2-L3; ilk 3 saatte odun payı) ya da (b) A5 ölçütünün "en ucuz açık hedefi" malzemesi hazır hedeflerle sınırlaması (eşik değişmez, tanım değişir). Kozmetik yutak veri olarak hazırdır ve simülatörde modellidir; payı yükseltmek A5'i kapatmaz, A6 / A8 / A16'yı bozar.

**Parsel sayıları (parsel1b, 2026-10-25): docs/09 §6 hedefleri tuttu.** Önceki "alarm dışı açık" (docs/09 §6 "Bilinen açık"): 30 dk 4, 1 saat 4, 1 gün 6, 7 gün 8, 30 gün 13. Kök neden ölçümü: (a) botun parsel hedefi CP vermediği için değeri (`ub + 30` = 90) bina/yükseltme hedeflerinin (CP 100-300) altında kalıyor; ham bedel düşünce bile 5. parsel ~128. dakikada açılıyor, destek olmadan KT1 7. günde bitmiyor; (b) ham birim (odun = taş = lif) ~64 sn oyun süresi; bir parselin 10-20 birimlik bedeli 10-20 dakika toplama demek, ilk saatte bu süre AS'ye gidiyor (A13); (c) Usta Kulübesi (AS 10) bot tarafından 6 saatte bile kurulmuyor, KT1 (odun 20 + tahta 10 = ~40 odun) 13 saatte tamamlanmıyordu; (d) Sikke 1.-10. günde ~15.000 civarında bollaşıyor, bu yüzden Sikke fiyatı yalnızca cüzdanı aşınca bağlar. Uygulanan:

| Kol | Değer | Neden |
|---|---|---|
| Ham bedel (satır 5-8, 10-13, 15) | satır 5-8 odunsuz (taş + lif), 5. parsel taş 2 + lif 2; satır 10-15 yarıya | 1 saat / 1 gün sayıları; A13 60. dk AS 7 |
| Sikke n = 2..14 | 690 / 1.100 / 1.650 / 2.450 / 3.450 / 4.600 / 5.950 / 7.500 / 9.250 / 11.000 / 13.000 / 15.000 / 16.500 (formül 360-13.500) | odun ve taşı isteklere/binalara bırakır; A11'i korur (Sikke bağlayıcı olunca bot istek karşılar); mid-game Sikke yutağı |
| KT1 teslimi | odun 6, taş 14, lif 10, tahta 2 + bileşen tahta 2 (önce odun 20, taş 16, tahta 6 + tahta 4) | 7. gün |
| Bot (VARSAYIM) | `policy.parcelBoost` 100 (ilk 3 parsel), `ktBoost` 300 (yalnız KT1), `ustaBoost` 1500 (KT için Usta yetmiyorsa) | bot oyuncu gibi: yeni alan çekimi, görünür KT kartı, "Usta Kulübesi gerekli" engelini kaldırma |

Önce -> sonra (`aktif`): 30 dk 4 -> 5, 1 saat 4 -> 6, 1 gün 6 -> 8, 7 gün 8 -> 11, 30 gün 13 -> 18, 90 gün 25 -> 25, 6 ay 27 -> 27 (hedef 5 / 6 / 9 / 12 / 16 / 22 / 26). Denenip bırakılan kollar (aynı tohum, alarm bozulması):

| Kol | Parsel (30 dk / 1 sa / 1 g / 7 g / 30 g) | Bozulan |
|---|---|---|
| Yalnız ham bedel (bot desteksiz, Sikke formül) | 5 / 5 / 8 / 8 / 18 | A5, A8, A11 kırmızı (gündelik 30. günde 9 istek) |
| + bot desteği tüm parsellere (ilk 3 ile sınırsız) ve tüm KT'lere | 5 / 6 / 8 / 12 / 19 | A4 (maraton AS 16, son/ilk 2 sa 1,04), A8, A11, A15 |
| Yalnız KT desteği 200, tüm KT'lere (KT1 ile sınırsız) | 5 / 5 / 8 / 10 / 19 | A8, A11, A15 (1.2 içerik kuraklığı 88 -> 235 gün: parseller AS kapısına erken varıyor, bot bekliyor) |
| Sikke n = 2..17 plato 16.000-44.000 | 5 / 6 / 8 / 11 / 17 | A2 (aktif %10-26 koşuda 48 saat açılımsız pencere), A8 (donuk AS 24,5) |
| Sikke n = 2..14 tam ölçek (800-17.500; seçilen değerlerin ~1,3 katı) | 5 / 6 / 8 / 11 / 18 | A8 (donuk dengeli AS 24,5 < 25) |
| Ham bedel + Sikke 60.000 (n >= 9) | 5 / 6 / 8 / 11 / 14 | 30. günde Sikke ancak cüzdanı aşan fiyatla bağlıyor (cüzdan 20. günde ~100.000) |

Okuma: 30. gün (47,5 sa) AS kapısıyla sınırlı (AS 22'de 19. parsel); 16 hedefi için Sikke ya da malzeme bağlayıcı olmalı, ama Sikke bağlandığında (60.000) 14'e düşüyor. Çözüm 18 (üst bant 18,4). 1. gün 8 (alt bant 7,65): 9. parsel KT1'dir ve KT1 ancak ~7. saatte biter. Bunlar gelecek içerik ayarında (KT1 bileşeni, 11-15. satır) ince ayar konusudur; alarm eşikleri ve docs/09 hedefleri değişmedi.

Alarm dışı açıklar (2026-10-23):

- **Core CP kaynakları: Yaratım ve Foto kapandı (2026-10-24).** `creation.finish` artık türetilmiş komutlarla CP ve EP üretir (`packages/core/src/systems/creation/rewards.ts`): `65 + 5*min(yeniTür,10) + 10*[parça >= 10]` (en az 3 parça), sıra çarpanı 1-10 %100 / 11-30 %50 / 31+ %20 (alt sınır 5), aynı parça çoklu kümesi 0 CP, yaratım başına tek değerlendirme (aç-bitir döngüsü ikinci ödül vermez), yeni parça türü yalnızca formüldeki `5*yeniTür` olarak sayılır (ayrı `cp.part.first` ödülü kaldırıldı, çift sayım giderildi), AS 21+ yenilik çarpanı uygulanır (sınıf = baskın aile + boyut), `creation.finish.context = "free"` ödül vermez, EP 5 (CP vermeyen yaratım 1, bir kez). Durum `uniqueSeen` anahtar aralıklarında tutulur; geri al CP'yi geri alır. Keşif (30 CP + 3 EP) `expansion` içinde zaten bağlıydı. `economy-loop.test.ts` "eco2 köprüsü" kaldırıldı; bot dekor bitince yaratım bitirir. `cp.photo`: her AS'de kaydedilen ilk 3 kare 30 CP (`photo.record`; yuva anahtarı `AS*4 + sıra`, AS değişince kota kendiliğinden sıfırlanır; `atelier` sayılmaz). **Açık:** foto için yenilik çarpanı (AS 21+) yok, çünkü kayıtta foto görevi/tema kimliği tutulmuyor; Serbest Atölye'den bitirme girişi oyunda henüz yok (editör oturumu `context` alır, giriş eklenince `"free"` gönderir). Simülatör: ayrı `cp.part.first` verimi kaldırıldı (`engine.creation`). Sonrası ölçüm (2026-10-24, `standart`, aynı tohum): yine 5 kırmızı (A2, A3, A4, A5, A13), yeni kırmızı yok. Değişenler: A3 aktif AS < 10 p90 14,9 -> 10,6 dk (eşik 10); A4 son/ilk 2 sa hızı 0,71 -> 0,81; A5 oran > 3 süresi %89 -> %92; A16 gündelik AS 40 medyan 43,7 -> 55,5. ay (yeşil, üst sınır 60; çift sayım kalkıp tür CP'si ve foto kotası ağırlaşınca gündelik profil yavaşladı, izlenmeli); A17 tekrar payı %8 -> %7.
- **`catalog.lateUnitPow` bağlı değil.** Geç sürüm dekorunun birim maliyet ölçeği (`synthCost` dördüncü parametresi) uygulanmıyor; ölçümler ölçeksizdir. Bağlanırsa A15 ve A8 yeniden ölçülmeli.
- Sürüm içeriği damlası (`versions[].drip`, `avail`) simülatörde çalışır; A2 çözümü için en doğal ayar noktasıdır.

Statik denetim bulgusu (alarm değil): kapsama oranı 1.0 = 1,15 ve 1.1 = 1,16 (< 1,2). Sürüm CP arzı hedefleri (§3.1) eski eşiklerle hesaplandı; eşik değişince yeniden hesaplanmalı.

### 3.13 "Tek oturumda tüketme" ve "öğütme duvarı" denetimleri

**Anlamlı açılım** = şu olaylardan biri: AS artışı, **ara açılım** (ilerleme puanı adımında yeni renk, desen, dekor varyantı ya da parça türü; §3.12), yeni bina, yükseltme, parsel, araştırma düğümü, yeni tarif, koleksiyon sayfası, ilk hayvan dostluğu, hikaye adımı, yeni keşif, yeni parça ailesi, Ada Defteri kilometre taşı (AS 40 sonrası).

**Öğütme duvarı (A3, A2).** Hedef ritim (plan §3.8): her 5-10 dakikada bir anlamlı açılım. Eşikler alarm tablosunda. Duvar bulunduğunda rapor şunu verir: duvarın AS'si, engelleyen birim, o anda açık hedeflerin maliyetleri ve önerilen düzeltme sırası (1. malzeme bütçesini düşür, 2. `T[r]`'yi düşür, 3. AS kapısını öne al, 4. ödülü artır).

**Tek oturumda tüketme (A4).** `maraton/eniyileyici` politikası tek 8 saatlik oturumda:

| Ölçüt | Sınır | Gerekçe |
|---|---|---|
| Ulaşılan AS | <= 15 | Referans oyuncu 13 saatte AS 15'tedir (7 gün, §3.4); açgözlü bot 8 saatte bunu aşmamalı |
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

### 3.15 Kazanç ve harcama haritası (oyunda doğrulanmış)

`packages/testkit/src/economy-loop.test.ts` yeni profilden, yalnızca oyuncu komutlarıyla, gerçek içerikle bu yolların tetiklendiğini kanıtlar. Para ile güç satılmaz; İnci -> Sikke yoktur; temel parçalar bedelsizdir; hiçbir şey saatle gelmez.

| Yön | Yol | Komut / kaynak | Testte |
|---|---|---|---|
| Kazanç | Başlangıç hediyesi (Sikke + ham malzeme) | `qst.tutorial.house_01` `onStart` | evet |
| Kazanç | Öğretici ve bina görevleri (Sikke, bazıları odun) | `quest.claim` | evet |
| Kazanç | Toplama (ağaç, kaya, Bahçe lifi) | `gather.collect`; şarjı Emek Puanı doldurur | evet |
| Kazanç | Zanaat (tahta, bank, tuğla, kumaş) | `craft.make` | evet |
| Kazanç | Ziyaretçi/sakin isteği (Sikke + 3 EP) | `npc.offerRequest`, `npc.completeRequest` | evet |
| Kazanç | Pazar satışı | `market.sell` | evet |
| Kazanç | Günlük öneri | `quest.refreshDaily`, `quest.takeDaily` | evet |
| Kazanç | Etkinlik (İlham) | `life.doActivity` | evet |
| Kazanç | Keşif (Sikke, CP, 3 EP) | `island.claimDiscovery` | kod yolu, expansion testlerinde |
| Kazanç | Etkinlik jetonu, koleksiyon sayfası | `event.*`, `collection.claimPage` | event/collection testlerinde |
| Harcama | Bina kurma ve yükseltme | `building.build`, `building.upgrade` | evet |
| Harcama | Dekor (tarif: malzeme + küçük Sikke) | `island.placeObject` | evet |
| Harcama | Parsel | `island.unlockParcel` | evet |
| Harcama | Araştırma (İlham) | `research.unlock` | evet |
| Harcama | Pazar alımı, dönen tüccar tarifi | `market.buy` | evet |
| Harcama | Pazar kozmetik paketi (tekrar alınır, tarifle tüketilir) | `market.buy` + `craft.make` (`rcp.cosm.*`) | `res.proc.paint_01` vb.; `economy-loop` Pazar alımı yolu |

Emek Puanı kaynakları (§3.8 tablosuyla eşlendi): bina kurma/yükseltme 5, zanaat, etkinlik, araştırma 3, **yeni tür dekor yerleştirme 1, istek tamamlama 3, keşif 3, parsel açma 5** (son dördü bu sürümde eklendi; öncesinde yalnızca ilk dördü vardı).

Denge değişiklikleri (docs/sim raporuna göre): İstek ödülü `r5((20 + 6 AS) z)` iken `r5((40 + 12 AS) z)`; `g(AS)` tabanı 1,20 -> 1,18 (yalnızca simülatör); mini oyun turu `r5(10 g)` -> `r5(3 g)`; etkinlik jetonu 5 -> 3; günlük öneri 15 -> 8; İlham tazeliği 5 EP -> 10 EP; araştırma kademe IV/V 110/160 -> 140/200 (VI/VII 240/290); `lateGrowth` 1,10 -> 1,0985 -> 1,097 (eco2 tur 2: gündelik AS 40 hedefi 42. ayın altına düşmesin, A16; core `progression.ts` ile birlikte); istek gelişi 15 EP -> 20 EP (A5); başarım üst kademeleri: zanaatkar 24 -> 15, iyi_komsu 50 -> 44, ada_buyuten 11 -> 9. Dekor `cpValue`: ilk 20 elle yazılmış dekor boyut sınıfına göre 15 / 20 (docs/24 §3.1) olarak düzeltildi.

## 4. Veri

Şemalar docs/47'dedir (`Currency`, `Resource`, `EconomyConstants`, `Wallet`, `ProgressionState`). Bu dosyanın eklediği alanlar:

**`content/economy/econ.constants.json` (örnek)**
```json
{
  "ver": "1.0.0",
  "as": { "base": 50, "exp": 1.8, "lateFrom": 20, "lateGrowth": 1.10, "visibleCap": 25, "hardCap": 40,
          "versionCaps": { "1.0": 25, "1.1": 28, "1.2": 32, "1.3": 36, "1.4": 40 },
          "parcelCaps": { "1.0": 22, "1.1": 26, "1.2": 30, "1.3": 33, "1.4": 36 } },
  "sikkeScale": { "base": 1.18, "round": 5, "startWallet": 200 },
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
    "photo": { "cp": 30, "perAsQuota": 3 },
    "museum": { "cp": 10, "slotsByLevel": [6, 10, 14, 18, 24] },
    "novelty": { "fromAs": 21, "repeatFactor": 0.2, "minCp": 1 }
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
                   "creationCpCount": 7, "creationHashes": ["a1f3..."], "partsUsed": ["part.basic.block_01"],
                   "noveltyKeys": ["req.type.bench_view_01", "photo.theme.lights_01"] },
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
| Sürüm geçişinde (1.0 -> 1.1 ... 1.3 -> 1.4) birikmiş CP | Sürüm tavanı | Ham CP saklanır | Geçiş testi | Açılışta tek seferde seviye kutlaması (yeni tavanı aşmaz); aradaki açılımlar sırayla gösterilir (atlanabilir) |
| AS 40 sonrası CP | Seviye yok | Ham CP saklanır; kilometre taşı listesi | Birim test | CP kilometre taşlarına akar; eksik taş tanımı varsa CP yine saklanır |

## 6. Test ve kabul ölçütleri

1. Birim: `CP(n)` (iki bölge, n = 20/21 sınırı), `g(AS)`, `P(n)`, yuvarlama, kopya çarpanı, sıra çarpanı, kota sıfırlama, yenilik çarpanı (AS 20 / 21 sınırı, anahtar eşleşmesi), seviye kapısı formülü, sürüm tavanı kırpması; tablo §3.3 ile bayt-eşit üretilen altın dosya.
2. Özellik tabanlı: rastgele komut dizilerinde CP azalmaz; bakiye/stok negatif olmaz; `acc[r] <= T[r]`; sök-tak dizisi CP/EP üretmez; `undo(do(x)) = kimlik` ekonomik alanlarda.
3. Yakınsama: yalnızca toplama yapan bot, sonlu adımda 0 şarja iner; toplam toplanan şarj <= 3,6 x başlangıç şarjı.
4. Saat bağımsızlığı: aynı komut dizisi, sistem saati rastgele ileri/geri alınarak oynatıldığında aynı ekonomik durumu üretir (etkinlik penceresi hariç, docs/28).
5. Simülatör: 5 profil x 8 politika x 500 koşu (180 gün) ve uzun ufuk koşusu (`aktif` 730, `gundelik` 1.825 gün), A1-A17'nin tamamı yeşil (G7). Durum (2026-10-25, eco4): 16/17 yeşil (A5 kırmızı); kök neden ve denenen çözümler §3.12 "Bilinen açık" başlığındadır.
6. İçerik doğrulayıcı: %60 kuralı, İlham tavanı kuralı, İnci katalog <= arz, kapsama oranı >= 1,2 (her sürüm tavanında), kanal payı <= %55.
7. Oynatma testi: 8 oyuncudan en az 6'sı ilk saatte "malzemem/param yok, ne yapacağımı bilmiyorum" durumuna 2 dakikadan uzun düşmüyor.
8. Metinsiz derleme: maliyet ve ödül ekranları rakam okumadan anlaşılır (plan §5.4).

## 7. Bağımlılıklar

docs/09 (parsel maliyeti ve tavanı), docs/10-11 (bina ve yükseltme maliyetleri, açılış AS'leri), docs/12 (Eğilim, etkinlikler), docs/20 (ziyaretçi istekleri), docs/22 (tarifler), docs/23 (malzemeler, kaynak noktaları), docs/25 (İnci kataloğu, ücretli içerik), docs/26 (sayfa ödülleri), docs/27 (görev ödülleri), docs/28 (jeton), docs/39 (kayıt alanları), docs/42 (`integrity`), docs/47 (şemalar), docs/49 ve 51 (simülatörün CI ve araç tarafı).

## 8. Yeni sabitler (öneri)

Hepsi ekonomi simülatörüyle doğrulanacaktır.

| Sabit | Değer | Not |
|---|---|---|
| CP değerleri | §3.1 tablosu | Bina 120; yükseltme 150/200/260/340; nesne 15/20/30; parça 5; yaratım 30-70; keşif 30; sayfa 60; istek 15; foto 30; müze 10 |
| Kopya çarpanı | 1 / 0,5 / 0,25 / 0 | Plan "ilk 3 kopya azalan verim" |
| Yaratım sıra çarpanı | 10'a kadar 1; 30'a kadar 0,5; sonra 0,2 | |
| AS kotaları | istek 6, foto 3 | Takvim yerine AS'ye bağlı |
| Yenilik çarpanı | AS 21+ tekrarlanan kaynak türü taban CP'nin %15'i (alt sınır 1); yeni tür %100 | Plan §3.2 "küçük kısım"; tür anahtarları §3.2 kural 8 |
| Kapsama oranı | >= 1,2 (her sürüm tavanı) | Eski 1,6 yerine; ömürlük ilerleme kararı |
| Sürüm CP arzı hedefi | 1.1 ~19.900; 1.2 ~44.600; 1.3 ~78.100; 1.4 ~134.300 yeni CP | §3.1 |
| `g(AS)` | 1,18^(AS-1) | Tüm Sikke ödül/fiyat ölçeği |
| Başlangıç cüzdanı | 200 Sikke | |
| İstek ödülü tabanı | 30 | z = 1 / 1,5 / 2 |
| Bina kurma / yükseltme tabanı | 150 / 200 x g(aç) | Yükseltme `1.6^(L-1)` planın formülü |
| Seviye kapısı formülü | L6 min(max(aç+18,28),38); L7 min(max(aç+22,32),40) | L1-L5 kapıları docs/11 §3.7 tablolarıdır (G0); L7 alt sınırı 34 -> 32 (1.2 tavanına L7 düşsün) |
| Sürüm içeriği AS kapısı | 1.1+ dekor/keşif/görev kapıları [önceki tavan - 8, yeni tavan] arasında eşit dağılır | Simülatör varsayımı (`catalog.lateGateBack`); 6 iken gündelik AS 40 57,5. ay (sınırda), 8 iken 47,7. ay |
| Parsel tavanı tablosu | §3.3 | docs/09 §3.4 AS kapılarından türetildi; 22 / 26 / 30 / 33 / 36 = AS 25 / 28 / 32 / 36 / 40 (plan §3.1) |
| 24 binanın açılış AS'leri ve 1.0'daki 16 bina | §3.3 | G0'da kapatıldı: docs/10 §3.2 ile aynı |
| EP tablosu ve `T[r]` | §3.8 | 6/6/6/8/10/16 (simülatör 2026-10-24'e dek odun/taş/lif için 5 kullanıyordu; içerikle eşitlendi) |
| İlham tazeliği | 6 şarj, 5 EP/şarj | |
| İstek gelişi | 20 EP, 3 yuva | eco2 tur 2: 15 -> 20 (A5 enflasyonunu kısar) |
| Pazar rafı | 150 EP; makas 0,25 / 2,0 | |
| Depo tavanları | §3.9 | %60 kuralı |
| İlham tavanları | 100/120/160/200/250/300 | Plan: 100 -> 300 |
| Araştırma kademe maliyeti | 20/40/70/110/160/220/280 | |
| İnci arzı / katalog | 279 / 240 | |
| Simülatör alarm eşikleri | A1-A17 | |
| Uzun ufuk koşusu | `aktif` 730 gün, `gundelik` 1.825 gün, 100 koşu; sürüm günleri 1.1/1.2 <= 90, 1.3 365, 1.4 547 | Plan §3.8'deki 180 gün Monte Carlo'ya ek |
| Maraton sınırları | AS <= 15, açılım <= %45 | |

**Planla çelişki ve boşluklar (G0 durumu)**

1. **AS tavanı.** Ürün kararıyla (ömürlük ilerleme) güncellendi: AS tavanı 1.0 = 25, 1.1 = 28, 1.2 = 32, 1.3 = 36, 1.4 = 40; parsel tavanı 22 / 26 / 30 / 33 / 36 (plan §3.1, §3.14, §10.2); ada alanı 48x48 baştan hazır; tavan sonrası CP birikir, tavan yükselince geriye dönük işlenir; AS 40 sonrası CP Ada Defteri kilometre taşlarına akar (§3.3).
2. **Seviye içeriği.** G0'da kapatıldı: 1.0 içerik hedefi 16 bina x 5 seviye; docs/11 tablolarında 16 binanın tamamı AS 25'te L5'e ulaşır; kalan 8 bina 1.1-1.2.
3. **Zaman eğrisi.** Ürün kararıyla güncellendi: plan §3.2 (1 gün AS 11; 3 gün AS 13; 7 gün AS 15, 12 parsel; 30 gün AS 20, 16 parsel; 90 gün AS 25, 22 parsel; 6 ay AS 28-29; 1 yıl AS 33-34; 18 ay AS 37; 2 yıl AS 40); eşik iki bölgeli `CP(n)`; §3.3-3.4 buna göredir.
4. **Parsel maliyeti ölçeği.** G0'da kapatıldı: `P(n) = 200 * 1.35^n` planda kalır. n > 18 için büyüme katsayısını 1,20'ye düşüren parçalı formül (ve docs/09 §8 aday eğrisi) simülatörde sınanacak ADAY'dır; kazanan ADR ile kilitlenir.
5. **Yükseltme formülü ölçeği.** G0'da kapatıldı: plan formülü (A) `base * 1.6^(L-1)` bağlayıcıdır; seçenek B (`200 * g(AS_kapı(L))`) yalnızca simülatör adayıdır.
6. **"Günlük sınırlı" dönüşüm.** G0'da kapatıldı: plan §3.8 "Pazar rafı; stok oynadıkça yenilenir"; bu dosya uyumlu (EP tabanlı raf, §3.10).
7. **"Kalıcı CP" ifadesi.** G0'da kapatıldı: bütün CP kalıcıdır (CP asla düşmez); Müze 1.1'dedir.
8. **Görev ödülü olarak CP.** G0'da kapatıldı: görevler doğrudan CP vermez (plan §3.2 CP kaynak listesiyle uyumlu).
9. **Geç sürüm CP arzı (açık karar).** Yeni eşik eğrisiyle AS 40 = 243.675 CP'dir; 1.0 arzı ~32.000'dir. 1.1-1.4 toplam ~277.000 yeni CP getirmelidir (§3.1 sürüm arzı tablosu). Bugünkü kanal değerleriyle (bina L6/L7 toplamı 23.040; sayfa 60, keşif 30, nesne 15-30) bu arz yalnızca içerik adediyle karşılanamaz. Seçenekler: (a) geç sürüm içeriğinin CP değerlerini sürüme göre ölçeklemek, (b) `lateGrowth` katsayısını düşürmek (plan formülü değişir), (c) sürüm içerik hacmini büyütmek. Simülatör + ürün sahibi kararı gerekir; o zamana dek (a) varsayılır.
10. **Gündelik profil hedefi (açık karar).** Plan "~2,5 kat yavaş, 4-5 yıl" der; plan §3.8'deki gündelik profil (2 x 10 dk) aktifin ~1/6'sı kadar net süre oynar. Net süre sınırı bu hedefle çelişir (§3.4 gündelik tablosu). Simülatör sonucuna göre profil tanımı veya hedef kararı gerekir.
11. **Simülatör ufku.** Plan §3.8 "180 gün Monte Carlo" der; 2 yıllık ve 4-5 yıllık hedefler için uzun ufuk koşusu (§3.12) bu dosyada eklenmiştir; plan metni 180 gün olarak kalır.
