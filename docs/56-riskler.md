# 56 — Riskler ve Bilinen Hata Yüzeyleri

> Kapsam: 1.0 (tüm teknik, tasarım, performans, ekonomi, UX riskleri ve 40 hata yüzeyi) | 1.1–1.2 (içerik büyümesi riskleri) | çevrim içi (1.5+) (senkron, sosyal/UGC riskleri; "1.5" etiketiyle) | 2.0 (büyük ada, ortak inşa).

## 1. Amaç ve ilkeler

- İki ayrı liste tutulur:
  - **Risk kaydı (§3):** olabilecek ama henüz olmamış, ürünü ya da takvimi tehdit eden belirsizlikler. Her biri olasılık, etki, azaltma, sahip ve tetikleyiciyle.
  - **Hata yüzeyi listesi (§5):** yazılımda kesin olarak karşılaşılacak hata sınıfları. Her biri NEDEN / ÖNLEME / TESPİT / KURTARMA ile (brif bölüm 90). Brifin saydığı 28 yüzeyin tamamı + bu projeye özgü 12 yüzey.
- Öncelik sırası: **yapı gereği imkânsız kıl > otomatik tespit et > zarif kurtar.** "Dikkat edeceğiz" bir önlem değildir.
- Tek bozuk öğe oyunu düşüremez (plan §7.8). Kurtarma her zaman oyuncunun emeğini korur: sessiz silme, sessiz üzerine yazma, sessiz taşıma yoktur.
- Risk kaydı canlıdır: haftalık ritimde (Cuma) güncellenir; kapı raporlarına eklenir.
- Sahiplik gerçeğe göre yazılır: ekip ürün sahibi + Claude Code'dur. İnsan kararı, hesap, para, hukuk, fiziksel cihaz ve insan testi gerektiren her risk ürün sahibindedir.

## 2. Kararlar

| Karar | Hangi risk/hata sınıfını kökten keser | Hangi yeni riski getirir |
|---|---|---|
| K0 (çevrimdışı 1.0) | Senkron, hesap, moderasyon, sunucu maliyeti, çocuklara çevrim içi ulaşım (1.0'da) | Cihaz kaybı = ada kaybı; uzaktan düzeltme yok; ürün analitiği yok (§3.9) |
| K1 (web yığını) | Editör-kör geliştirme; UI/yerelleştirme zahmeti | iOS WebView bellek tavanı, GC duraksaması, video kaydı, WebView parçalanması |
| K6 (parça + graf + bütçe) | Sınırsız mesh, performans çöküşü | "Her şeyi yapabilirim" hissinin sınırlı kalması |
| K7 (fiziksiz destek) | Fizik kararsızlığı, determinizm kaybı | Konsol/çıkma serbestliğinin "gerçek dışı" bulunması |
| K8 (tamsayı koordinat) | NaN, kayma, negatif ölçek, bozuk koordinat, z-fight'ın büyük bölümü | 1/16 hücre çözünürlük sınırı |
| K9 (komut deseni) | Çift yazma yolu, bayat durum, geri al tutarsızlığı | Komut günlüğü büyümesi |
| K11, K12 (tüketilmeyen ürün, SDK yok) | Çift teslim, sunucu doğrulama hatası, veri sızıntısı | Korsan; karar verisi azlığı |
| K13 (prosedürel sanat) | Stil tutarsızlığı, oturmayan parça, sanatçı darboğazı | Soğuk/mekanik görünüm; giydirme sisteminin karmaşıklığı; cansız animasyon |
| K14, K18, K19 (4+, metinsiz, özgün ikon) | Okuma engeli; kazara satın alma; mağaza reddi | İkonların anlaşılmaması; yetişkinin "çocuk oyunu" algısı |
| K15 (zamanlayıcı yok) | Saat hilesi, bildirim yorgunluğu, süre satışı | Tek oturumda tüketme; geri dönüş nedeni zayıflığı |
| K17 (Türkçe) | Çeviri maliyeti | Küçük ilk pazar |

## 3. Kurallar ve akışlar

### 3.1 Puanlama

| Ölçek | 1 | 2 | 3 | 4 | 5 |
|---|---|---|---|---|---|
| Olasılık (O) | < %10 | %10–25 | %25–50 | %50–75 | > %75 |
| Etki (E) | Cila kaybı | Bir özellik gecikir/küçülür | Bir faz >= 2 hafta kayar ya da yayın sonrası görünür kalite sorunu | Yayın >= 1 ay kayar, mağaza reddi ya da gelir modeli çöker | Veri kaybı, çocuk güvenliği ihlali ya da projenin durması |

`Puan = O x E`. 15 ve üstü **kırmızı** (kapı raporunda tek tek ele alınır), 8–14 **sarı**, 7 ve altı **yeşil**.

### 3.2 Süreç

1. Her risk bir kimlik taşır (`TK`, `TS`, `PF`, `EK`, `UX`, `SU`, `CD`, `PS`, `UR`, `MH` + sıra).
2. Her riskin bir **tetikleyicisi** vardır: gözlenince riskin gerçekleştiği kabul edilir ve kurtarma planı başlar.
3. Haftalık gözden geçirme: O ve E güncellenir; kırmızılar için o hafta yapılan azaltma işi yazılır.
4. Kapı raporları: o kapıya bağlı riskler (son sütun) "kapandı / sürüyor / gerçekleşti" diye işaretlenir.
5. Yeni risk ekleme serbesttir; risk silinmez, "kapandı" işaretlenir.

Sahip kısaltmaları: **ÜS** = ürün sahibi, **CC** = Claude Code (uygulama ve otomatik doğrulama), **Ortak** = uygulama CC, karar ÜS.

### 3.3 Teknik riskler

| Kimlik | Risk | O | E | Puan | Azaltma | Sahip | Tetikleyici / kapı |
|---|---|---|---|---|---|---|---|
| TK-01 | iOS WKWebView süreç bellek tavanı aşılır, oyun sistem tarafından öldürülür | 3 | 5 | 15 | Sıkı bellek bütçesi (<= 450 MB), havuzlama, LRU varlık boşaltma, bellek baskısı olayında önbellek boşaltma; Faz 1 spike'ı; yedek: Godot 4 | Ortak | G1: 20 dk'da bellek artışı ya da > 450 MB |
| TK-02 | Kayıt bozulması (yarım yazma, bozuk bayt) | 2 | 5 | 10 | Atomik yazma (geçici dosya -> flush -> yeniden adlandır), checksum, son 3 anlık görüntü, 7 günlük yedek, tek nesne karantinası, süreç öldürme testleri | CC | G2; herhangi bir veri kaybı bildirimi |
| TK-03 | Kayıt geçişi eski kaydı bozar | 2 | 5 | 10 | Saf fonksiyon zinciri, her adım için altın dosya testi, her sürümden kayıt arşivi CI'da | CC | Altın dosya testi kırmızı |
| TK-04 | Plan geriye uyumu kırılır (varlık değişti/kaldırıldı) | 3 | 3 | 9 | Kalıcı kimlik, `deprecated` + `remap`, görünüm koruyan miras mesh, "her planı yükle" botu | CC | Bot kırmızı |
| TK-05 | Android WebView sürüm parçalanması: WebGPU yok, WebGL2 hataları, eski `Intl` | 4 | 3 | 12 | Açılışta yetenek denetimi, WebGL2 yedeği, asgari WebView sürümü, cihaz matrisi, desteklenmeyen cihazda net mesaj | Ortak | Cihaz matrisinde açılmayan cihaz |
| TK-06 | Grafik bağlamı kaybı (arka plana geçiş, bellek baskısı) sonrası siyah ekran | 3 | 3 | 9 | Bağlam kaybı/geri kazanma olayları; tüm GPU kaynakları reçeteden/önbellekten yeniden kurulabilir | CC | Arka plan/ön plan döngü testi |
| TK-07 | GC duraksamaları kare takılması yaratır | 4 | 3 | 12 | Kare başına sıfır tahsis hedefi, nesne/vektör havuzları, worker'a taşıma | CC | Kare süresi dağılımında > 50 ms sıçramalar |
| TK-08 | WebView depolaması silinir (IndexedDB) | 3 | 4 | 12 | Kayıt yalnızca Capacitor Filesystem'de; IndexedDB yalnızca önbellek | CC | - (yapı gereği) |
| TK-09 | Prosedürel üretim platformlar arası farklı sonuç verir (kayan nokta), pişirme hash'i tutmaz | 3 | 3 | 9 | Reçete girdileri tamsayı; üretim çıktısı nicemlenir; altın hash testleri iki platformda | CC | iOS/Android hash farkı |
| TK-10 | StoreKit 2 / Play Billing yerel eklentisi kenar durumlarda hatalı (bekleyen, iade, Ask to Buy) | 3 | 4 | 12 | Tek `Iap` arayüzü, yetkiler her açılışta mağazadan yeniden okunur, sandbox kenar senaryoları, sahte `Iap` ile otomatik test | Ortak | G10 |
| TK-11 | Video klip kaydı WebView'da çalışmaz | 4 | 2 | 8 | Foto önce; klip 1.1'de yerel eklenti; olmazsa "ekran kaydı rehberi" | CC | 1.1 çıkış kapısı |
| TK-12 | Uygulama boyutu büyür (tüm içerik gömülü) | 3 | 3 | 9 | Reçeteden çalışma zamanında üretim + disk önbelleği; boyut bütçesi CI'da | CC | Paket boyutu testi |
| TK-13 | İlk açılışta üretim/derleme süresi uzun (shader, mesh) | 3 | 3 | 9 | Önceden üretilmiş çekirdek set; tembel üretim; aşamalı yükleme (önce arazi + uzak temsil) | CC | Soğuk açılış > 5 sn (min cihaz) |
| TK-14 | Web yığını kararı yanlış çıkar, Godot'ya geçiş gerekir | 2 | 4 | 8 | Spike kapısı Faz 1'de; core saf TS ve veri şemaları taşınabilir; kayıp <= 2 hafta | ÜS | G1 başarısız |
| TK-15 | Çevrimdışı dönem kayıtları 1.5'te sunucuya kabul edilemez | 2 | 4 | 8 | `integrity` alanı ve sürüm vektörü 1.0'dan beri yazılır; sahte sunucu sözleşme testleri | CC | 1.5 kapalı beta |
| TK-16 | Senkron çatışmaları veri kaybettirir (1.5) | 3 | 5 | 15 | Otomatik birleştirme yok; iki kart, oyuncu seçer; seçilmeyen 30 gün yedekte | CC | 1.5; çatışma testleri |
| TK-17 | Bağımlılık güncellemesi (Babylon, Capacitor, OS beta) kırar | 3 | 2 | 6 | Sürümler sabitlenir; OS beta döneminde test takvimi; görsel regresyon | CC | Yeni OS betası |
| TK-18 | Komut günlüğü ve kayıt boyutu büyür | 2 | 2 | 4 | Anlık görüntü sonrası günlük budama; boyut izleme | CC | Kayıt > §8 sınırı |

### 3.4 Oyun tasarımı riskleri

| Kimlik | Risk | O | E | Puan | Azaltma | Sahip | Tetikleyici / kapı |
|---|---|---|---|---|---|---|---|
| TS-01 | Yaratım Editörü çoğu oyuncuya zor gelir | 3 | 5 | 15 | Üç kademe, Kolay Yapı varsayılan, 6 düğme, İlham panosu, aç ve değiştir; G5 ve G8 oynatma testleri | Ortak | G5, G8 (S1–S4) |
| TS-02 | İlerleme ile özgürlük çatışır (oyuncu "açmak için" çirkin yerleşim yapar) | 2 | 4 | 8 | CP çeşitlilikten gelir, kopyaya azalan verim, bölge bonusu yok, ilerleme yalnızca parça/araç açar | ÜS | Simülatör: en verimli strateji kopya yerleştirme |
| TS-03 | Oyun sonu boşluğu | 3 | 3 | 9 | Koşullu keşifler, defter, haftalık tema, mevsim; 2.0'da Usta İşleri ve ikinci ada | ÜS | AS tavanına varanların yorumları |
| TS-04 | Kapsam patlaması | 4 | 4 | 16 | Kapılar, ekle-çıkar kuralı, önceden belirlenmiş kesme sırası (`docs/52` §3.5), G9'da kapsam kilidi | ÜS | 1.0 toplam karmaşıklığı > 260 |
| TS-05 | İlk 10 dakikada "benim" hissi gelmez | 3 | 4 | 12 | İlk dakikalarda kıyafet seçimi, parsel ve yerleşim özgürlüğü, ilk yaratım 20–30. dakikada yönlendirilmiş | Ortak | G8 görüşme soru 4 |
| TS-06 | Zamanlayıcısız tasarımda içerik tek oturumda tüketilir | 3 | 4 | 12 | Tempo emek ve eşiklerle: toplama eylemi, AS + araştırma şartı, depo tavanı, CP çeşitlilikten; simülatör "tek oturumda bitirme" ucunu denetler | Ortak | G7 simülatör; beta oturum süreleri |
| TS-07 | Yetişkin oyuncu oyunu "küçük çocuk oyunu" olarak algılar | 3 | 3 | 9 | "Çocuksu değil; sade ve zarif" sanat yönü; Usta Yapı derinliği; mağaza görsellerinde yetişkin eserleri; Kids Category listeleme kararı (plan §15 soru 6) | ÜS | G8 görüşme soru 8 |
| TS-08 | Zamanlayıcı ve bildirim olmadan geri dönüş nedeni zayıf kalır | 3 | 4 | 12 | Yarım proje hatırlatıcısı (oyun içi), sıradaki hedefin silüeti, koşullu keşifler, gömülü mevsim takvimi, Ada Günlüğü (1.1) | ÜS | G13: D7 < %15 |
| TS-09 | Bedelsiz temel parçalar malzeme ekonomisini anlamsızlaştırır | 2 | 3 | 6 | Malzeme özel parça aileleri, mobilya, dekor ve binalar için; simülatörde malzeme talebi izlenir | CC | Simülatör: malzeme birikimi tavanda sabit |
| TS-10 | Desteksiz parçanın düşmemesi (hayalet olması) oyuncuya tuhaf gelir | 2 | 2 | 4 | Mor hayalet + banner + tek dokunuş düzeltme; kendinden destekli "sihirli" parçalar | CC | G5 gözlemleri |
| TS-11 | Mini oyunlar kapsamı büyütür ya da zayıf kalır | 2 | 2 | 4 | 2 ile sınırlı; kesme sırasında 4. | ÜS | - |
| TS-12 | Hikâye çerçevesi sandbox'ı yönetmeye başlar | 1 | 2 | 2 | Öyküler 5 adım, isteğe bağlı; hiçbir görev zorunlu yaratım istemez | ÜS | - |

### 3.5 Performans riskleri

| Kimlik | Risk | O | E | Puan | Azaltma | Sahip | Tetikleyici / kapı |
|---|---|---|---|---|---|---|---|
| PF-01 | Yoğun adalar min cihazda 30 fps'in altına düşer | 3 | 4 | 12 | Detay Puanı bütçesi, pişirme, thin-instance, chunk birleştirme, uzak temsil; sentetik ada testleri CI'da | CC | 5.000 nesnede < 30 fps |
| PF-02 | Chunk yeniden birleştirme düzenleme sırasında takılma yaratır | 3 | 3 | 9 | Worker'da birleştirme, kare bütçesine yayma, yalnız kirli chunk | CC | Düzenlemede > 33 ms kare |
| PF-03 | Pişirme uzun sürer (150 parça; 1.2'de 300) | 3 | 3 | 9 | Worker; hash'li pişirme önbelleği; ilerleme animasyonu 2–4 sn'lik kutlamanın içinde | CC | Pişirme > §8 sınırı |
| PF-04 | Gölge maliyeti | 3 | 2 | 6 | Min cihazda leke gölge; tek kaskad ada sınırına sığdırılmış | CC | Bütçe testi |
| PF-05 | Isınma ve termal kısma (uzun oturum) | 4 | 3 | 12 | Uyarlamalı kalite, 30 fps tasarruf modu, arka planda render durdurma | CC | 30 dk koşuda FPS düşüşü |
| PF-06 | Bellek sızıntısı (uzun oturum, mod geçişleri) | 3 | 4 | 12 | 30 dk sızıntı testi CI'da; editör/ada/foto geçişlerinde kaynak sayımı; görünüm ömrü tek sahipli | CC | 20 dk'da bellek artışı |
| PF-07 | Tek mesh birleştirilmiş karakter + 8 NPC + 3 hayvan iskelet bütçesini aşar | 2 | 3 | 6 | Min cihazda 6 iskeletli karakter; fazlası dondurulmuş poz/imposter | CC | Bütçe testi |
| PF-08 | DOM tabanlı UI kare süresini yer (büyük katalog) | 3 | 3 | 9 | Sanallaştırılmış liste; <= 1.200 DOM düğümü; kapalı panel render edilmez | CC | Katalog kaydırmada kare düşüşü |
| PF-09 | Gece ışıkları (ışık veren nesneler) bütçeyi aşar | 3 | 2 | 6 | Işıklar gerçek ışık kaynağı değil, emisif + leke; gece ışık bütçesi | CC | Gece sahnesi bütçe testi |
| PF-10 | 10.000+ nesne (2.0) | 3 | 3 | 9 | Uzak chunk akışı; 2.0 giriş kapısında spike | CC | `docs/55` §3.3 |

### 3.6 Ekonomi riskleri

| Kimlik | Risk | O | E | Puan | Azaltma | Sahip | Tetikleyici / kapı |
|---|---|---|---|---|---|---|---|
| EK-01 | Sikke enflasyonu | 3 | 3 | 9 | Artan maliyetler, Pazar dönen ürünleri, tema kaplamaları; simülatör birikim çıktısı | CC | Simülatör: ortalama Sikke/AS eğrisi hedefin %150'si |
| EK-02 | Reklamsız gelir yetmez | 3 | 4 | 12 | Yumuşak lansmanda gelir ölçümü; sabit giderler düşük (sunucu 0); hedef tutmazsa içerik paketi ritmi ve (çevrim içi açıldıysa) kulüp öne alınır; **güç satışı asla** | ÜS | G13 sonrası 3 ay gelir |
| EK-03 | Darboğaz malzemesi ilerlemeyi kilitler | 3 | 3 | 9 | Simülatör darboğaz kaynağı çıktısı ve "48 saat ilerleme yok" alarmı; Sikke -> malzeme (günlük sınırlı) | CC | G7 |
| EK-04 | Satılık içerik ücretsiz oyuncuyu küstürür | 2 | 4 | 8 | Ücretsiz pay >= %50; yetenek ve araç satılmaz; mağaza HUD'da değil | ÜS | Yorumlarda "paralı" şikâyeti |
| EK-05 | İade / istismar (satın al, kullan, iade et) | 3 | 2 | 6 | Yetki mağazadan yeniden okunur; iade edilen içerikle yerleştirilmiş eşyalar kaldırılmaz, yeni kopya konamaz | CC | İade oranı |
| EK-06 | Sunucusuz IAP korsana açık | 4 | 2 | 8 | Kabul edilir (tek oyunculu, rekabet yok). iOS'ta doğrulanmış işlem, Android'de imza denetimi | ÜS | - |
| EK-07 | Öğütme duvarı (geç oyunda ilerleme çok yavaş) | 3 | 3 | 9 | Hedef: her 5–10 dakikada anlamlı açılım; simülatör üst ucu denetler | CC | G7, beta |
| EK-08 | 1.0 oyuncusu AS tavanına 1.1'den önce varır | 4 | 2 | 8 | Taşan CP saklanır; koşullu keşifler ve defter sürer; 1.1 takvimi; AS 20 sonrası yenilik çarpanı öğütmeyi keser | ÜS | Simülatör: tavana varış < 75 gün (hedef ~90. gün, `docs/24` §3.4) |
| EK-09 | Bölgesel fiyat ve kur oynaklığı (Türkiye) | 4 | 2 | 8 | Mağaza fiyat kademeleri üç ayda bir gözden geçirilir; aldatıcı indirim yasağı | ÜS | Kur değişimi > %20 |
| EK-10 | İnci (yalnız kazanılan) 1.0'da harcanacak yer bulamaz ya da birikip 1.5'te satışı anlamsızlaştırır | 2 | 3 | 6 | İnci kataloğu 1.0'da dolu; kazanılabilir toplam İnci içerikten hesaplanır ve tavanlıdır | CC | Simülatör İnci birikimi |

### 3.7 UX riskleri

| Kimlik | Risk | O | E | Puan | Azaltma | Sahip | Tetikleyici / kapı |
|---|---|---|---|---|---|---|---|
| UX-01 | Jest çakışması: kamera ile nesne taşıma karışır | 3 | 4 | 12 | Jest durum makinesi (5 kural): önce seç, eşik + gecikme, ikinci parmak iptal eder | CC | G3 jest test listesi; G8 S12 |
| UX-02 | Küçük ekranda editör kalabalık | 4 | 3 | 12 | Kademeli açılım; 320x568 dp en küçük hedef; yerleşim taraması; bağlamsal halka | CC | Yerleşim taraması; G5 |
| UX-03 | Menü derinliği, kaybolma | 2 | 3 | 6 | 4 alt düğme; zanaat binadan açılır; en fazla §8'deki derinlik | CC | G8 takılma noktaları |
| UX-04 | Öğreticiyi atlayan oyuncu kaybolur | 3 | 3 | 9 | Tek görev balonu her zaman sıradaki adımı gösterir; "bana her şeyi açıkla" (1.2); boş durum ekranları | CC | G8 |
| UX-05 | Parmak nesneyi örter | 4 | 2 | 8 | 48 px ofsetli sürükleme; kenar otomatik kaydırma | CC | G4 |
| UX-06 | Geçersiz yerleşimin nedeni anlaşılmaz | 3 | 3 | 9 | Durum başına renk + animasyonlu piktogram + ses + titreşim + tek dokunuş düzeltme | CC | G4, G8 |
| UX-07 | Envanter binlerce nesnede kullanılmaz olur | 3 | 3 | 9 | Resimli kategori, renk/boyut filtresi, favori ve son kullanılan rafları, sanallaştırma | CC | 1.2 içerik ölçeği |
| UX-08 | Bildirim yorgunluğu | 1 | 2 | 2 | 1.0'da bildirim yok; çevrim içi dönemde isteğe bağlı, günde en fazla 1 | ÜS | - |
| UX-09 | Yeni içerik rozetleri birikir (nokta enflasyonu) | 3 | 2 | 6 | Rozetler tek yerde toplanır | CC | - |
| UX-10 | Tablet yatay düzeni bozuk | 3 | 2 | 6 | Esnek düzen; yerleşim taraması tablet boyutlarını içerir; yan panel 1.1+ | CC | Yerleşim taraması |
| UX-11 | Ebeveyn kapısı yetişkini bezdirir ya da çocuk kolayca geçer | 3 | 3 | 9 | Rastgele üretilen yazılı/aritmetik soru; yanlış denemede bekletme yerine yeni soru; oturum içi kısa süreli açık kalma yalnız ebeveyn alanında | Ortak | Çocuk testlerinde kapıyı geçen çocuk |

### 3.8 Sosyal ve UGC riskleri

1.0'da yalnızca SU-01, SU-02, SU-03 geçerlidir; diğerleri 1.5+ içindir ve herkese açık yüzeylerin 1.6'ya ertelenmesinin nedenidir.

| Kimlik | Risk | O | E | Puan | Azaltma | Sahip | Tetikleyici / kapı |
|---|---|---|---|---|---|---|---|
| SU-01 | Uygunsuz ad (ada, yaratım) paylaşım kartıyla dışarı çıkar | 3 | 3 | 9 | Yerel kelime filtresi; Çocuk Modunda kelime seçici (serbest metin yok); dışa paylaşım ebeveyn kapısı arkasında | CC | Filtre test listesi |
| SU-02 | Parçalarla ya da Resim Tahtası ile uygunsuz şekil/yazı yapılıp paylaşılır | 3 | 3 | 9 | 1.0'da yalnızca sistem paylaşım sayfası (ebeveyn kapısı); oyun içi herkese açık yüzey yok | ÜS | - |
| SU-03 | Plan kodu/QR ya da `.minik` dosyasıyla zararlı/uygunsuz içerik gelir | 2 | 3 | 6 | İçe aktarmada şema + bütçe + sürüm doğrulaması; gelen adlar yerel filtreden geçer; içe aktarma ebeveyn kapısı arkasında | CC | İçe aktarma bulanık testleri |
| SU-04 | Yabancı yetişkinin çocuğa ulaşması (1.5) | 2 | 5 | 10 | Arkadaşlık yalnız yan yana QR ya da ebeveyn kodu; serbest metin ve sohbet yok; ziyaretçi ev sahibine ulaşamaz | ÜS | 1.5 güvenlik incelemesi |
| SU-05 | Moderasyon iş yükü tek kişiyi aşar (1.5–1.6) | 4 | 4 | 16 | Herkese açık yüzey 1.6'da ve bayrakla kapatılabilir; onaylanana kadar yalnız sahibine görünür; hız sınırı; hesap yaşı şartı | ÜS | Kuyruk yaşı SLA'yı aşar |
| SU-06 | Taklit, marka ve telif içerikli yaratımlar (1.6) | 3 | 3 | 9 | Şikâyet/kaldırma süreci; ad filtresinde marka listesi | ÜS | Kaldırma talebi |
| SU-07 | Tepki tacizi/spam (1.5) | 2 | 2 | 4 | Hız sınırı; engelleme; yalnız 8 hazır çıkartma | CC | - |
| SU-08 | Toplu şikâyetle kötüye kullanım (1.6) | 2 | 3 | 6 | Şikâyet ağırlığı hesap yaşına göre; otomatik gizleme sonrası insan incelemesi ve itiraz | ÜS | - |
| SU-09 | Ziyaret bağlantısı sızar (1.5) | 2 | 3 | 6 | Tahmin edilemez, iptal edilebilir bağlantı; varsayılan görünürlük yalnız arkadaşlar | CC | - |
| SU-10 | Ortak parselde griefing (2.0) | 3 | 3 | 9 | Yalnız arkadaş, ayrı parsel, tam geri alma | CC | - |

### 3.9 Çevrimdışı çıkışın riskleri

| Kimlik | Risk | O | E | Puan | Azaltma | Sahip | Tetikleyici / kapı |
|---|---|---|---|---|---|---|---|
| CD-01 | Cihaz kaybı, bozulma ya da uygulamanın silinmesi = ada kaybı | 4 | 5 | 20 | Kayıt işletim sistemi yedeğine dahil; `.minik` dışa/içe aktarma; Ayarlar'da açık bilgi ("Adan bu cihazda saklanır"); haftalık nazik "yedek al" önerisi (oyun içi, ebeveyn alanına yönlendirir) | Ortak | DoD D08, D09; kayıp bildirimi |
| CD-02 | Uzaktan acil kapatma ve denge ayarı yok; her düzeltme mağaza güncellemesi ister | 4 | 3 | 12 | Kapalı beta; ekonomi simülatörü; hızlandırılmış inceleme provası; riskli özellikler yerel bayrak arkasında ve varsayılanı güvenli | Ortak | Yayın sonrası P0 |
| CD-03 | Ürün analitiği yok; kararlar az veriyle alınır | 5 | 3 | 15 | Mağaza metrikleri, mağaza çökme panoları, kapalı beta, çocuk ve yetişkin oynatma testleri, gönüllü tanılama dosyası | ÜS | G13 ve çevrim içi karar kapısında "veri yetersiz" |
| CD-04 | Sunucusuz IAP korsanı | 4 | 2 | 8 | Kabul edilir (bkz. EK-06) | ÜS | - |
| CD-05 | Çevrim içi geçişte çevrimdışı kayıtların kabulü | 2 | 4 | 8 | `integrity` + makullük denetimi + sözleşme testleri (bkz. TK-15) | CC | 1.5 |
| CD-06 | Cihaz tarihiyle oynayarak etkinlik penceresi, günlük sınır ve haftalık tema istismarı | 4 | 1 | 4 | Zamanlayıcı olmadığı için kazanç küçük; kabul edilir. Geri alınan tarih için monoton gün sayacı (en son görülen tarihten geri gidilmez) | CC | - |
| CD-07 | Çökme verisi mağaza panolarında geç ve eksik görünür | 4 | 2 | 8 | Cihaz içi tanılama günlüğü; beta grubu; her sistemin `diagnostics()` çıktısı ve destek kodu | CC | Pano verisi yok |
| CD-08 | OS yedeği kapalı ya da kota dolu; oyuncu yedeği var sanar | 3 | 4 | 12 | Ayarlar'da son başarılı dışa aktarma tarihi gösterilir; OS yedeğine güvenilmez, dışa aktarma önerilir | CC | - |
| CD-09 | Aynı cihazı paylaşan kardeşler tek adayı bozar | 3 | 2 | 6 | 1.0: adlandırılmış anlık yedekler; 1.1: çoklu yerel profil | ÜS | Yorumlar |
| CD-10 | Gömülü etkinlik takvimi bitince (yeni sürüm çıkmazsa) etkinlik kalmaz | 2 | 2 | 4 | Takvim yıllık döngülüdür; Anı Dükkânı (1.2) | CC | - |

### 3.10 4+ ve prosedürel sanat riskleri

| Kimlik | Risk | O | E | Puan | Azaltma | Sahip | Tetikleyici / kapı |
|---|---|---|---|---|---|---|---|
| PS-01 | İkonlar çocuklarca anlaşılmaz | 3 | 4 | 12 | Çocuk tanıma testi kapısı (5 çocuktan >= 4), ikon sözlüğü (tek kavram tek ikon), eylem ikonunun eylemi canlandırması | Ortak | G2, G8 S10 |
| PS-02 | Prosedürel modeller soğuk/mekanik görünür | 3 | 4 | 12 | Stil doğrulayıcı (pah, asimetri, tombulluk, palet); G2'de ürün sahibi stil onayı | ÜS | G2, G8 S11 |
| PS-03 | Giydirme (tam oturma) sistemi tahmin edilenden karmaşık | 4 | 4 | 16 | Dikey dilimde 30 parçayla kanıt; kanıt olmadan içerik büyütülmez; aynı anda tek R = 5 iş | CC | G6 |
| PS-04 | 4 yaş ile yetişkin aynı editörde buluşamaz | 3 | 4 | 12 | Kolay Yapı varsayılan; derinlik kademeli; iki grup ayrı test edilir | Ortak | G5, G8 |
| PS-05 | Koddan animasyon cansız kalır | 3 | 3 | 9 | Squash and stretch, faz tabanlı döngüler; G6'da değerlendirme; gerekirse yalnız animasyon için dış destek | ÜS | G6 |
| PS-06 | Metinsiz derlemede bazı akışlar yazıya bağımlı kalır | 3 | 3 | 9 | `empty` dil paketi CI'da; ilk 60 dk botu metinsiz koşar | CC | DoD D19 |
| PS-07 | Çocuk oynatma testi için yeterli katılımcı bulunamaz | 3 | 3 | 9 | Katılımcı listesi Faz 5'te; yedek katılımcı | ÜS | Faz 7 sonunda < 5 onaylı çocuk |
| PS-08 | Sesli yönlendirme kayıtları üretilemez ya da kalitesiz | 3 | 2 | 6 | Yönlendirme isteğe bağlı; kapalıyken her şey anlaşılır olmalı; kısa cümle sayısı sınırlı | ÜS | Faz 8 |
| PS-09 | Emoji/sembol yasağı içerik üretiminde ihlal edilir | 2 | 2 | 4 | Lint: yasak Unicode aralıkları derlemeyi kırar | CC | CI |
| PS-10 | 4–6 yaş motor becerisi iki parmak jestlerine yetmez | 4 | 2 | 8 | Her iki parmak jestinin tek parmak/düğme karşılığı; 64 dp çekirdek düğmeler; dokun-al, dokun-bırak | CC | G8 |
| PS-11 | Reçete güncellemesi eski yaratımların görünümünü değiştirir | 3 | 3 | 9 | Reçetede `ver`; görünümü değiştiren değişiklik yeni sürüm sayılır, eski sürüm miras olarak kalır | CC | Görsel regresyon testi |

### 3.11 Üretim, mağaza ve hukuk riskleri

| Kimlik | Risk | O | E | Puan | Azaltma | Sahip | Tetikleyici / kapı |
|---|---|---|---|---|---|---|---|
| UR-01 | Tek kişilik ekip: hastalık, tükenme, takvim kayması | 3 | 4 | 12 | Kapılar; haftalık ritim; ana dal her zaman çalışır; doküman ve ADR ile bilgi kayıtlı | ÜS | Kapı sapması > 2 hafta |
| UR-02 | Test cihazı eksikliği (min sınıf) | 3 | 4 | 12 | Spike'tan önce 1 Android + 1 iPhone min sınıf cihaz (plan §15 soru 3) | ÜS | G1 yapılamıyor |
| UR-03 | Yapay zekâ ile üretilen kod/içerikte sessiz hatalar | 3 | 3 | 9 | Başarısız test -> uygulama sırası; özellik tabanlı testler; içerik ve stil doğrulayıcı; tarayıcı önizlemede ekran görüntüsüyle doğrulama | Ortak | CI |
| MH-01 | Mağaza reddi (Kids Category / Families politikaları) | 3 | 4 | 12 | `docs/64` kontrol listesi; veri toplama yok; ebeveyn kapıları; inceleme notları | ÜS | İnceleme sonucu |
| MH-02 | Geliştirici hesabı, vergi, sözleşme hazır değil | 3 | 4 | 12 | Faz 9'da başlatılır (plan §15 soru 4); ücretli uygulamalar sözleşmesi IAP için şart | ÜS | Faz 10 başında hesap yok |
| MH-03 | Oyun adı/marka çakışması | 3 | 3 | 9 | Ad ve alan adı araştırması Faz 0'da (plan §15 soru 7); kod adı her yerde `minik` | ÜS | - |
| MH-04 | Politika değişikliği (mağaza, çocuk verisi mevzuatı) | 3 | 3 | 9 | Veri toplamama en güvenli konum; yayın öncesi güncel politika okuması | ÜS | Politika duyurusu |
| MH-05 | Play yeni geliştirici hesabı için kapalı test şartı takvimi uzatır | 3 | 2 | 6 | Kapalı test Faz 12 ile birleştirilir; hesap erken açılır | ÜS | - |

### 3.12 En yüksek puanlı riskler (kırmızı)

| Sıra | Kimlik | Puan | Özet | Kapı |
|---|---|---|---|---|
| 1 | CD-01 | 20 | Cihaz kaybı = ada kaybı | D08, D09 |
| 2 | TS-04 | 16 | Kapsam patlaması | G9 |
| 3 | PS-03 | 16 | Giydirme sisteminin karmaşıklığı | G6 |
| 4 | SU-05 | 16 | Moderasyon iş yükü (1.5+) | Çevrim içi karar kapısı |
| 5 | TK-01 | 15 | iOS WebView bellek tavanı | G1 |
| 6 | TS-01 | 15 | Editörün zor gelmesi | G5, G8 |
| 7 | CD-03 | 15 | Ürün analitiği yok | G13 |
| 8 | TK-16 | 15 | Senkron çatışması (1.5) | G14 |

Brifin 111. bölümünün istediği başlıklar: en büyük teknik riskler §3.3, oyun tasarımı §3.4, performans §3.5, ekonomi §3.6, UX §3.7, sosyal/UGC §3.8.

## 4. Veri

Risk kaydı (haftalık güncellenen dosya):

```json
{
  "id": "PS-03",
  "category": "procedural_art",
  "title": "Giydirme sisteminin karmaşıklığı",
  "probability": 4,
  "impact": 4,
  "score": 16,
  "owner": "claude_code",
  "mitigation": ["dilimde 30 parça kanıtı", "tek R5 iş kuralı"],
  "trigger": "G6 oturma testi 0 hataya inmiyor",
  "gate": "G6",
  "status": "open",
  "history": [{ "date": "2026-10-02", "probability": 4, "impact": 4, "note": "ilk kayıt" }]
}
```

Hata yüzeyi olaylarının tanılama kaydı (yerel halka tampon; ağ gönderimi yok; alan adları plan §7.9 kuralına uyar):

```json
{
  "event": "save_object_quarantine",
  "surface": "H11",
  "session": "anon",
  "build": "1.0.0",
  "as": 12,
  "deviceTier": "min",
  "detail": { "reason": "scale_out_of_enum", "uid": 4821, "assetId": "deco.garden.bench_01" }
}
```

`detail` içinde serbest metin ve kişisel veri bulunmaz. Şema `docs/43`; karantina alanı `docs/39`, `docs/47`.

## 5. Hata durumları

### 5.1 Brifin 90. bölümündeki 28 hata yüzeyi

| # | Yüzey | NEDEN | ÖNLEME | TESPİT | KURTARMA |
|---|---|---|---|---|---|
| H01 | Clipping (iç içe geçme) | Nesneler katı çakışır; giysi bedene ya da başka giysiye girer; kamera duvarın içine girer | Doğrulayıcı `INTERSECTING` adayını duruma yazmaz; çakışma matrisi `overlapClass` ile kontrollü iç içe geçmeye izin verir (dekor-dekor <= %40). Giysi beden yüzeyinin ofset kabuğudur; katman sırası sabit; ten maskelenir. Kamera ile seçili nesne arasındaki engel soluklaştırılır | QA botu "her nesne x her dönüş"; CI oturma testi (ikili kombinasyon x 20 poz, negatif mesafe = hata); yükleme sırasında çakışma taraması | Yüklemede katı çakışan nesne karantinaya alınmaz, **uyarı durumunda** bırakılır ve "en yakın geçerli konuma kaydır" önerilir; giyside hatalı parça varsayılan parçaya düşer + tanılama |
| H02 | Z-fighting | Eş düzlemli iki yüzey aynı derinlikte çizilir | Tamsayı alt-ızgara (K8) yüzeyleri ayrık tutar; zemin kaplaması, halı, nesne, asılı için 4 sabit katman; pişirmede iç ve eş yüzeyler ayıklanır; dar FOV için yakın/uzak düzlemleri adaya göre sıkı | Yaratım Sağlığı: eş düzlemli yüzey tespiti; görsel regresyon testleri | "1 birim ötele" tek dokunuş önerisi; pişirmede otomatik ayıklama |
| H03 | Floating objects (havada duran nesne) | Parça hiçbir yüzeye değmiyor; alttaki destek silindi; arazi alçaltıldı | `FLOATING` ve `UNSUPPORTED` adaylar onaylanamaz; destek = zemine bağlantı grafı erişilebilirliği; bilinçli uçanlar `selfSupported` | Artımlı destek doğrulaması (yalnız değişen bileşen); yüklemede tam tarama | Kopan parçalar düşmez, kaybolmaz: mor hayalet + banner ("Geri al / Yere indir / Destek ekle"). Arazi değişiminde üstteki nesneler yeni yüksekliğe oturtulur ya da işlem önizlemede engellenir |
| H04 | Broken snapping (bozuk yapışma) | Soket tipi uyuşmuyor; snap hedefi titreşiyor (iki aday arasında gidip geliyor); ölçekli parçada soket konumu yanlış | Soket tip tablosu veri; öncelik sırası sabit (soket -> yüzey -> kılavuz -> ızgara -> serbest); histerezis (yeni hedefe geçiş için eşik); soketler reçeteden üretilir, ölçekle yeniden hesaplanır | İçerik doğrulayıcı: soket tutarlılığı; QA botu her soket çiftini dener; özellik tabanlı test: snap sonucu her zaman alt-ızgarada | Mıknatıs kapatılabilir; snap başarısızsa aday serbest konumda hayalet kalır, duruma yazılmaz |
| H05 | Impossible rotations (imkânsız yönelim) | Serbest pitch/roll ile ayak izi ve etkileşim noktası anlamsızlaşır | Döndürme adımı ve eksenleri varlık meta verisinde; yaw serbest, pitch/roll yalnız ilkel parçalarda 90°; açı 1° tamsayı | Şema: izin verilmeyen eksen alanı reddedilir; QA botu | Yüklemede geçersiz açı en yakın izinli adıma yuvarlanır + tanılama; nesne karantinaya gitmez |
| H06 | Negative scale (negatif ölçek) | Ayna işlemi negatif ölçekle yapılır; kayıt kurcalanır | Ölçek enum adımıdır (0.25–3.0); negatif, 0 şemada yok. Ayna ayrı bir `mirror` bayrağıdır, ölçek işareti değil | Zod şema doğrulaması yüklemede ve içe aktarmada | Geçersiz ölçekli nesne karantinaya; ada yüklenir |
| H07 | NaN transforms | Kayan nokta bölme, sıfır uzunlukta vektör normalizasyonu | Durumda yalnız tamsayı sabit nokta (K8); kayan nokta yalnız render tarafında ve duruma geri yazılmaz | Özellik tabanlı test değişmezi "NaN yok"; komut uygulanmadan önce tamsayı denetimi | Komut reddedilir (duruma yazılmaz); render tarafında NaN görülürse görünüm durumdan yeniden kurulur |
| H08 | Corrupted coordinates (bozuk koordinat) | Bozuk kayıt, taşma, ada dışı konum, eski sürüm birim farkı | Koordinat aralığı şemada sınırlı; konum her komutta ada sınır kutusuna göre denetlenir; geçişte birim dönüşümü altın testli | Yüklemede makullük taraması (açık parsel içinde mi); checksum | Ada dışı nesne Geri Dönüşüm Kutusu'na "kurtarılan" etiketiyle taşınır; oyuncuya sakin bildirim |
| H09 | Giant object scaling (dev ölçek) | Ölçek sınırı yok ya da ardışık ölçekleme birikir | Ölçek sınıfları (FREE 0.25–3.0, LIMITED 0.75–1.5, FIXED 1.0); ölçek mutlak değerdir, çarpan birikmez; yaratım boyut kutusu 8x8x12 | Şema; bütçe: ölçekle çarpışma ve ayak izi yeniden hesaplanır, yukarı yuvarlanır | Sınır dışı değer en yakın sınıra kırpılır + tanılama |
| H10 | Infinite zoom (sonsuz yakınlaşma/uzaklaşma) | Çimdik jestinde sınır yok; mesafe 0'a ya da sonsuza gider | Mesafe 3 m ile "tüm ada + %15" arasında kıstırılır; eğim 15°–80°; hedef ada sınır kutusunda; kamera yüksekliği >= arazi + 0.5 m | Kamera birim testleri; jest bulanık testi | Pusula düğmesi kamerayı sıfırlar; geçersiz kamera durumu yüklenirse varsayılana dönülür |
| H11 | Invalid save data (geçersiz kayıt) | Yarım yazma, disk hatası, elle kurcalama, şema dışı alan | Atomik yazma; checksum; Zod şema; makullük denetimi | Açılışta checksum + şema + makullük | Sıra: en yeni anlık görüntü -> günlükten ileri sar -> bir önceki -> günlük yedek -> kurtarma ekranı (destek kodu + ham dosya dışa aktarma). Bozuk tek nesne karantinaya |
| H12 | Duplicated items (kopyalanan öğe) | Çift dokunma, yarım işlem, geri al/yinele ile kaynak çoğaltma, içe aktarma tekrarı | Tek yazma yolu komuttur; komut atomiktir (kaynak düşme + nesne ekleme birlikte). Envanter "tarif + malzeme" modelidir, stok sayısı azdır; satın almalar tüketilmeyen ve sahiplik ikili | Özellik tabanlı değişmez: `undo(do(x)) = x`; kaynak toplamı korunur; kaldırmada %100 iade ile çoğaltma döngüsü testi | Makullük denetimi imkânsız miktarı tavana çeker; nesne `uid` çakışmasında ikincisine yeni `uid` |
| H13 | Race conditions | Aynı duruma iki eşzamansız işin yazması (worker sonucu, otomatik kayıt, yaşam döngüsü olayı) | Durum yalnız ana iş parçacığında, komut kuyruğunda sırayla değişir; worker'lar durum değil **sonuç** döndürür ve sonuç bir sürüm etiketi taşır | Bayat sürüm etiketli sonuç sayacı; deterministik tekrar oynatma testleri | Bayat sonuç atılır, iş yeniden kuyruğa alınır |
| H14 | Async conflicts (eşzamansız çakışmalar) | Pişirme sürerken yaratım değişir; varlık yüklenirken nesne silinir; iki panel aynı kaynağı ister | Her eşzamansız iş iptal belirteci + hedefin sürümünü taşır; tamamlandığında hedef hâlâ aynı mı denetlenir | İptal edilen/bayat iş sayacı; arıza enjektörü | Eski iş iptal, yenisi başlar; yer tutucu gösterilir |
| H15 | Cloud conflicts (bulut çatışması) — 1.5 | İki cihaz ayrışmış kayıtlarla senkron olur | Cihaz başına `(deviceId, seq)`; sürüm vektörü; otomatik birleştirme yok | Sunucu sürüm vektörü karşılaştırması | İki kart yan yana (AS, oynama süresi, son değişiklik, küçük resim); oyuncu seçer; seçilmeyen 30 gün yedekte. Asla sessiz üzerine yazma |
| H16 | Memory leaks (bellek sızıntısı) | Boşaltılmayan GPU kaynağı, büyüyen önbellek, kaldırılmayan dinleyici | Kaynak ömrü tek sahipli; mod geçişinde sayım; LRU tavanlı önbellekler; havuzlama | 30 dk sızıntı testi CI'da; hata ayıklama menüsünde canlı kaynak sayaçları | Bellek baskısı olayında önbellek boşaltma ve kalite düşürme; son çare görünümün durumdan yeniden kurulması |
| H17 | Retain cycles (tutma döngüleri) | Web yığınında karşılığı: kapanışlar ve olay abonelikleriyle canlı tutulan görünümler; Svelte bileşeni ile Babylon nesnesi arasında çift yönlü atıf; yerel eklentide güçlü atıf döngüsü | Abonelikler "abone ol -> iptal işlevi döndür" kalıbıyla ve bileşen ömrüne bağlı; render nesneleri UI'a kimlikle verilir, atıfla değil; yerel eklentide zayıf atıf | Mod geçişi sonrası canlı görünüm/abonelik sayısı testi; yığın anlık görüntüsü karşılaştırması | Sayaç sapması geliştirici derlemesinde hata; yayında mod geçişinde toplu temizlik |
| H18 | Object reference errors (nesne atıf hataları) | Silinmiş nesneye `uid` ile atıf (grup üyesi, görev hedefi, NPC hedefi, modül atfı) | Atıflar `uid`/kimlik ile; silme komutu bağlı atıfları aynı komutta temizler; modül silinirse kullanan eserler pişmiş kopyayı korur | Yükleme ve her komut sonrası atıf bütünlüğü denetimi (geliştirici derlemesinde her komut, yayında yüklemede) | Askıda atıf düşürülür; NPC yeni hedef seçer; görev koşulu yeniden değerlendirilir |
| H19 | Stale UI (bayat arayüz) | UI yerel kopya tutar; olay kaçırır | UI yalnız seçicileri okur, durum tutmaz; her panel açılışta durumdan kurulur | Playwright: komut sonrası UI değeri = seçici değeri | Panel yeniden kurulur |
| H20 | Stale inventory (bayat envanter) | Malzeme sayısı, yetki ya da tarif listesi önbellekte eskir; satın alma sonrası katalog güncellenmez | Envanter tek kaynaktan (durum) türetilir; yetki değişimi olay yayar; mağaza `Transaction.updates` / `queryPurchases` sonucu aynı olaya bağlanır | Test: satın alma/iade/geri yükleme sonrası katalog | Açılışta ve ön plana dönüşte yetkiler mağazadan yeniden okunur |
| H21 | Race conditions during placement (yerleştirme sırasında yarış) | Sürükleme sürerken otomatik kayıt, ikinci parmak, arka plana geçiş, chunk yeniden birleştirme, AS artışı | Aday duruma yazılmaz, hayalettir; onay tek komuttur ve doğrulama onay anında **yeniden** yapılır; ikinci parmak aktif jesti iptal eder; yaşam döngüsü olayı hayaleti iptal eder | Jest durum makinesi test listesi; "yerleştirme sırasında X" senaryoları (cihaz döndürme, arka plan, düşük bellek) | Hayalet iptal, nesne eski yerinde; oyuncu hiçbir şey kaybetmez |
| H22 | Animation state errors (animasyon durum hataları) | Geçiş ortasında yeni istek; karakter etkileşim noktasındayken nesne kaldırılır; yükseltme animasyonu sırasında uygulama kapanır | Durum (mantık) ile görünüm (animasyon) ayrıdır: komut anında uygulanır, animasyon yalnız gösterimdir; her klip kesilebilir ve nötr poza dönüş tanımlıdır | Animasyon durum makinesi testleri; "animasyon sırasında kapat" senaryosu | Açılışta görünüm durumdan kurulur (bina zaten yeni seviyede); karakter en yakın yürünebilir hücreye alınır |
| H23 | Missing assets (eksik varlık) | Paket eksik/bozuk; kimlik kaldırılmış; eski plan yeni sürümde | Kimlik asla silinmez; `deprecated` + `remap`; manifest hash'i; içerik doğrulayıcı referans bütünlüğü | Yükleyici: çözülemeyen kimlik sayacı; "her planı yükle" botu | Sıra: aynı sürüm -> remap -> görünümü koruyan miras mesh -> gri yer tutucu + "miras parça" etiketi. Sessiz silme yok |
| H24 | Missing localization (eksik yerelleştirme) | Anahtar eklenmiş, çeviri yok; yer tutucu uyuşmuyor; yazı tipinde glif yok | Koda metin gömme yasağı (lint); doğrulayıcı: eksik/fazla anahtar, yer tutucu, ICU sözdizimi, azami uzunluk, eksik glif | CI doğrulayıcı; yerleşim taraması (5 dil paketi) | Çalışma zamanında eksik anahtar Türkçeye düşer; o da yoksa ikon tek başına kalır (arayüz yazısız da eksiksizdir); geliştirici derlemesinde görünür işaret |
| H25 | Incorrect safe areas (hatalı güvenli alan) | Çentik, Dynamic Island, ana ekran göstergesi, yuvarlak köşe; WebView `viewport-fit` eksik | CSS `env(safe-area-inset-*)`; tüm düzen esnek; alt düğmeler gösterge üstünde | Yerleşim taraması: 6 ekran boyutu + cihaz çerçevesi maskeleri; gerçek cihaz kontrol listesi | Ayarlar'da "kenar boşluğu" kaydırıcısı (erişilebilirlik) |
| H26 | Device rotation issues (cihaz döndürme) | Telefonda yön değişimi; tablette sürükleme ortasında döndürme | Telefon dikey kilitli (K2); tablette döndürme aktif jesti iptal eder, düzen yeniden hesaplanır, kamera hedefi korunur | Senaryo: "yerleştirme sırasında cihaz döndürme (tablet)" | Hayalet iptal; panel durumu korunur |
| H27 | Interrupted purchases (yarım kalan satın alma) | Ağ kesintisi, uygulama kapanması, Ask to Buy / bekleyen ödeme, gecikmiş yanıt | Ürünler tüketilmeyen; sahiplik mağazadan okunur; `Transaction.updates` dinleyicisi; Play'de 3 gün içinde acknowledge | Açılışta ve ön plana dönüşte uzlaştırma; sandbox kenar senaryoları | "İşleniyor" durumu; onay gelince içerik açılır; çift teslim olmaz; "Satın alımları geri yükle" düğmesi |
| H28 | Interrupted saves (yarım kalan kayıt) | Uygulama/cihaz kapanması, dolu disk, işletim sistemi süreci öldürür | Geçici dosya -> flush -> yeniden adlandır; komut günlüğü append-only; yazma öncesi alan denetimi | Her yazma adımında süreç öldürme enjeksiyonu (CI); açılışta yarım geçici dosya tespiti | Yarım geçici dosya atılır; son geçerli anlık görüntü + günlük ileri sarılır; en fazla son birkaç komut kaybı. Düşük diskte küçük resim önbelleği boşaltılır, kalıcı HUD ikonu |

### 5.2 Bu projeye özgü ek hata yüzeyleri

| # | Yüzey | NEDEN | ÖNLEME | TESPİT | KURTARMA |
|---|---|---|---|---|---|
| H29 | Grafik bağlamı kaybı | Arka plan, bellek baskısı, sürücü | Tüm GPU kaynakları yeniden kurulabilir | Bağlam olayları; arka plan/ön plan döngü testi | Görünüm durumdan yeniden kurulur; oyuncu yükleme animasyonu görür |
| H30 | Pişirme worker hatası | Bellek yetmez; worker çöker; zaman aşımı | Parça bütçesi; worker'da bellek tavanı | Zaman aşımı; hata olayı | Yaratım parça listesinden (pişmemiş) gösterilir; yeniden deneme; kaynak her zaman saklıdır |
| H31 | Bozuk/kötü niyetli plan kodu ya da `.minik` dosyası | Elle düzenleme, yarım kopyalama, bütçe dışı içerik | Şema + bütçe + sürüm + hash doğrulaması; boyut tavanı; açma bombasına karşı açılmış boyut sınırı | İçe aktarma doğrulayıcısı; bulanık testler | Reddet + nedenini resimli göster; kısmen geçerli planda "kısmi yükle + rapor"; mevcut ada içe aktarmadan önce otomatik yedeklenir |
| H32 | Cihaz tarihi/saat dilimi değişimi | Oyuncu tarihi değiştirir; yolculuk | Zamanlayıcı yok; tarih yalnız etkinlik penceresi, günlük öneri ve haftalık tema için | Monoton gün sayacı: son görülen tarihten geri gidilirse işaret | Pencere son görülen tarihe göre hesaplanır; ceza yok |
| H33 | Düşük disk | Cihaz dolu | Yazma öncesi alan denetimi; disk bütçesi (plan yuvaları, yedekler, küçük resim önbelleği) | Yazma hatası | Küçük resim önbelleğini boşalt, eski günlük yedekleri azalt, açık uyarı; kayıt atlanırsa kalıcı HUD ikonu |
| H34 | Bellek baskısı | Sistem uyarısı | Bütçe; LRU | Yaşam döngüsü olayı | Kalite düşür, önbellek boşalt, uzak chunk'ları bırak |
| H35 | Oturma hatası (yeni parça x eski parça) | Yeni kıyafet eski aksesuarla çakışır | Parça beden ölçüsünden üretilir; kapsama kuralları | CI: yeni parça tüm mevcut parçalarla sınanır | Parça yayınlanmaz; çalışma zamanında çözülemeyen çakışmada alt öncelikli parça gizlenir |
| H36 | Eksik ya da çift anlamlı ikon | Yeni kavram için ikon yok; aynı ikon iki kavramda | İkon sözlüğü doğrulayıcısı | CI | Derleme kırılır; yayında eksik ikon yerine nötr "bilinmeyen" piktogramı (tek, tanımlı) |
| H37 | Remap döngüsü ya da kopuk remap | `remapTo` zinciri kendine döner ya da olmayan kimliğe gider | İçerik doğrulayıcı | CI | Derleme kırılır |
| H38 | Yetki önbelleği bayat (çevrimdışı) | İade edilmiş ürün çevrimdışıyken hâlâ açık | Açılışta ve ön planda mağazadan yeniden okuma | Yetki farkı | Çevrim içi olunca güncellenir; yerleştirilmiş eşyalar kaldırılmaz, yeni kopya konamaz |
| H39 | Yerel ad filtresi kaçağı | Yeni küfür biçimi, yazım oyunu | Normalizasyon (Türkçe ı/i, benzer karakter, boşluk/nokta); Çocuk Modunda kelime seçici | Filtre test listesi | Filtre listesi güncellemeyle yenilenir; ebeveyn alanından ad sıfırlama |
| H40 | Desteklenmeyen cihaz | WebView eski, bellek az, WebGL2 yok | Mağaza cihaz dışlama; açılışta yetenek denetimi | Denetim başarısız | Net mesaj (ikon + kısa metin), çökme değil |

## 6. Test ve kabul ölçütleri

- H01–H40'ın her biri için en az bir otomatik test ya da tanımlı el senaryosu vardır; eşleme `docs/49` ve `docs/50`'de tutulur. Testi olmayan hata yüzeyi G12'de kabul edilmez.
- Özellik tabanlı değişmezler (plan §9): NaN yok, sınır dışı nesne yok, geçersiz durum kaydedilmemiş, `undo(do(x)) = x`, kaydet -> yükle -> kaydet bayt-eşit, kaynak negatif olamaz.
- Arıza enjektörü senaryoları (hata ayıklama menüsü): süreç öldürme, bozuk bayt, dolu disk, bellek baskısı, bağlam kaybı, gecikmiş satın alma yanıtı, worker çökmesi, bozuk plan kodu.
- Risk kaydı: her kapı raporunda o kapıya bağlı risklerin durumu yazılıdır; açık kırmızı riskin azaltma işi yapılmadan kapı geçilmez.
- Yayın ölçütü: açık kırmızı risk (puan >= 15) için ya azaltma kanıtı ya da ürün sahibinin yazılı kabulü (ADR) vardır.
- Tanılama: H yüzeylerinin her kurtarma yolu yerel tanılama günlüğüne bir olay yazar; destek kodu ekranında son §8'deki sayıda olay görünür.

## 7. Bağımlılıklar

- `docs/00` §7.8, §9, §14 (ilke, test, risk başlıkları).
- `docs/15` (doğrulayıcı, destek grafı, ölçek ve döndürme kuralları), `docs/18`, `docs/19` (kamera, jest), `docs/12`, `docs/13` (oturma), `docs/37`, `docs/38` (performans, bellek), `docs/39`, `docs/40`, `docs/41` (kayıt, senkron, çevrimdışı), `docs/42` (güvenlik), `docs/24`, `docs/25` (ekonomi, gelir), `docs/33` (moderasyon), `docs/45` (yerelleştirme).
- `docs/49`, `docs/50`, `docs/51` (test, QA, arıza enjektörü).
- `docs/52` (kesme sırası), `docs/53` (G8 ölçütleri), `docs/54` (çevrim içi karar kapısı), `docs/64` (mağaza riskleri).

## 8. Yeni sabitler (öneri)

| Sabit | Değer | Not |
|---|---|---|
| Risk puanı eşikleri | kırmızı >= 15; sarı 8–14; yeşil <= 7 | - |
| Risk kimliği önekleri | TK, TS, PF, EK, UX, SU, CD, PS, UR, MH | EK öneki burada "ekonomi riski"dir; `docs/59`'daki EK özellik kimlikleri iki rakamlı ve tiresizdir (`EK01`), risk kimlikleri tirelidir (`EK-01`) |
| Hata yüzeyi kimliği | H01–H40 | H01–H28 brifin sırasıyla |
| Dekor-dekor izinli örtüşme | <= %40 hacim | Plan §4.3 |
| Snap histerezisi | yeni hedefe geçiş için 4 px ek yaklaşma | Mıknatıs yarıçapı 12 px (plan) |
| Kayıt boyutu alarmı | anlık görüntü > 2 MB | 10.000 nesne x ~40 bayt + yaratımlar; `docs/39` ile doğrulanır |
| İçe aktarma boyut tavanı | plan kodu <= 16 KB; `.minik` <= 8 MB; açılmış boyut <= 32 MB | Açma bombası önlemi |
| Pişirme zaman aşımı | 150 parça için 3 sn (min cihaz) | Aşılırsa pişmemiş gösterim |
| Bayat worker sonucu | sürüm etiketi uyuşmazsa atılır | - |
| Destek kodu ekranında olay sayısı | son 50 tanılama olayı | - |
| Azami menü derinliği | 3 düzey (alt düğme -> panel -> ayrıntı) | - |
| Monoton gün sayacı | tarih geri giderse son görülen tarih esas alınır | - |
| Haftalık "yedek al" önerisi | 7 oyun günü geçince ve son dışa aktarmadan beri ada değiştiyse; atlanabilir; ebeveyn alanına götürür | Bildirim değildir |
