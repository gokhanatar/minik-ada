# 58 — Varsayımlara İtirazlar

> Kapsam: 1.0 | 1.1–1.2 | çevrim içi (1.5+) | 2.0 — her itirazın hangi sürümü etkilediği kendi satırında; ürün sahibinin sonradan verdiği kararlar §3.3'te "kabul edilen karar" olarak işlenir.

## 1. Amaç ve ilkeler

- Brifin 106. bölümü konsepte körü körüne katılmamayı ister: kötü olabilecek fikirler, çatışan sistemler, gereksiz karmaşıklık, pahalı özellikler, oyuncuyu bezdirebilecek, performansa, ekonomiye zarar verebilecek, moderasyon sorunu doğurabilecek, mobilde ve web yığınında zor olabilecek sistemler bulunur; her biri için **daha iyi bir alternatif ve takas** yazılır.
- Kural: **bir fikir yalnızca zor olduğu için çıkarılmaz.** Her itirazda fikir ya (a) biçim değiştirerek korunur, ya (b) sonraki bir sürüme bağlanır, ya da (c) yerine aynı ihtiyacı karşılayan başka bir şey konur. "Hiçbir zaman" denenler açıkça işaretlidir ve gerekçesi oyuncu güvenliği ya da dürüst ekonomidir.
- Her itirazın bir **yeniden değerlendirme koşulu** vardır: hangi veri ya da kapı sonucu bu kararı değiştirir.
- Üç liste tutulur:
  - §3.2 — plandaki §12 tablosunun 20 satırı, gerekçe ve takaslarıyla.
  - §3.3 — ürün sahibinin sonradan verdiği kararlar (çevrimdışı çıkış, zamanlayıcı yok, 4+, Türkçe, Firebase ve diğerleri). Bunlar artık itiraz değil **kabul edilmiş karardır**; burada brifin hangi varsayımını değiştirdikleri ve bedelleri yazılır.
  - §3.4 — planın kendi kararlarına karşı açık kalan itirazlar. Plan da sorgulanır.

## 2. Kararlar

| Karar | Bu dosyadaki yeri |
|---|---|
| K0 (çevrimdışı 1.0) | §3.3 KK-01 |
| K15 (zamanlayıcı yok) | §3.3 KK-02 |
| K14 (4+), K18 (metinsiz), K19 (ikon kuralı) | §3.3 KK-03, KK-04, KK-05 |
| K17 (yalnızca Türkçe) | §3.3 KK-06 |
| K12 (backend: 1.0 yok, hedef Firebase; StoreKit 2 / Play Billing) | §3.3 KK-07, KK-08 |
| K13 (prosedürel sanat) | §3.3 KK-09 |
| K20 (yaratıcılık önce) | §3.3 KK-10 |
| K3, K4, K5, K6, K7, K8, K10, K16 | §3.2'deki ilgili itirazların sonucu |
| K1 (web yığını) | §3.2 İ20 ve §3.4 Aİ-01 |

## 3. Kurallar ve akışlar

### 3.1 İtiraz türleri (brif bölüm 106)

| Kod | Tür |
|---|---|
| A | Kötü olabilecek fikir |
| B | Çatışan sistemler |
| C | Gereksiz karmaşıklık |
| D | Pahalı özellik |
| E | Oyuncuyu bezdirebilir |
| F | Performansa zarar |
| G | Ekonomiye zarar |
| H | Moderasyon sorunu |
| I | Mobilde zor |
| J | Capacitor/web yığınında zor |

### 3.2 Brife itirazlar (plan §12'nin açılımı)

Her satır: brifteki fikir ve bölümü | tür | sorun | öneri | **kazanılan** | **kaybedilen** | yeniden değerlendirme.

| Kimlik | Brifteki fikir (bölüm) | Tür | Sorun | Öneri | Kazanılan | Kaybedilen | Yeniden değerlendirme |
|---|---|---|---|---|---|---|---|
| İ01 | Ayrı ada seviyesi + oyuncu seviyesi (3) | B, C | İki XP çubuğu aynı anda dolar; hangisinin neyi açtığı belirsizleşir; okumayan çocuk için iki sayaç anlamsız | Tek seviye: Ada Seviyesi (AS 1–40). Oyuncu seviyesi yerine 10 Eğilim izi: etkinlikten gelir, kilit ve sıfırlama yok (K3) | Tek anlaşılır ilerleme; Eğilimler kişilik verir ama sınıf kilidi yaratmaz | "Karakterim güçlendi" hissi; iki ayrı ödül ritmi | G8'de oyuncular ilerlemeyi "yavaş" ya da "tek boyutlu" bulursa Eğilim ödülleri zenginleştirilir; ikinci seviye çubuğu geri gelmez |
| İ02 | 7 yaşam göstergesi: mutluluk, enerji, ilham, yaratıcılık, bilgi, fitness, sosyal bağ (14) | B, E | Brifin kendi hedefiyle ("angarya olmasın") çelişir; 7 çubuk HUD'u doldurur; azalan gösterge cezadır | Tek kaynak: İlham (tavanlı; yalnız etkinlikle kazanılır; zamanla dolmaz ve azalmaz) + etkinlik türüne göre Eğilim XP | Sade HUD; ceza yok; her etkinlik yine anlamlı | Yaşam simülasyonu derinliği | Yaşam sim oyuncuları derinlik isterse Eğilim izleri genişler; gösterge eklenmez |
| İ03 | Premium para birimi (18, 19) + çocuk kitlesi | A, G | Ara para birimi gerçek fiyatı gizler; çocuk kazara harcar; İnci -> ilerleme dönüşümü pay-to-progress'tir | İnci'nin rolü dar: yalnız özel kozmetik kataloğu. Asıl satış gerçek para fiyatlı kalıcı paket. İnci -> Sikke yok. 1.0'da İnci yalnız kazanılır (K4, K5) | Fiyat şeffaflığı; güç satışı yok; mağaza onayı kolay | Premium para biriminin gelir esnekliği (küçük paket satışı) | 1.5'te İnci satışı açılır (sunucu doğrulamasıyla); gelir yetmezse kulüp öne alınır, dönüşüm açılmaz |
| İ04 | Dekoratif nesneleri serbest ölçekleme (1, 57) | F, I | Doku yoğunluğu, nesne kimliği, çarpışma ve ayak izi bozulur; dev nesne bütçeyi yer | 3 ölçek sınıfı: FREE 0.25–3.0 (ilkel parçalar), LIMITED 0.75–1.5 (bitki, kaya, küçük dekor), FIXED 1.0 (bina, etkileşimli mobilya, karakter). Adımlı (0.25) | Ölçek yaratıcılıkta durur; hiçbir şey bozulmaz | Dev/minik mobilya şakaları | Oyuncular mobilya ölçeği isterse LIMITED sınıfı genişler (veri değişikliği) |
| İ05 | "Desteksiz nesne en yakın geçerli yere düşsün" seçeneği (9) | E, F | Fizik maliyeti; daha kötüsü: oyuncunun kurduğu düzeni kendiliğinden değiştirir | Desteksiz parça düşmez, kaybolmaz: mor hayalet + banner + tek dokunuş düzeltme (geri al, yere indir, destek ekle). Asla kendiliğinden taşıma (K7) | Deterministik, ucuz; oyuncunun işi bozulmaz | "Yıkılma" eğlencesi | Yıkılma isteği çıkarsa ayrı bir "oyuncak modu" olarak (kalıcı duruma yazmadan) değerlendirilir |
| İ06 | Arazi düzenlemenin erken ve serbest olması (12) | D, F | Chunk, yol bulma ve ayak iziyle en pahalı etkileşim; serbest yükseklik imkânsız geometri üretir | Önce boyama; yükseklik AS 14'te; 5 ayrık seviye {-1, 0, 1, 2, 3}; kenarlar otomatik kalıp seti | Güvenli arazi; imkânsız geometri yok | Serbest heykel gibi arazi | 2.0'da chunk akışıyla birlikte ek seviyeler değerlendirilir |
| İ07 | Hava, ışık, gök düzenleme (12) | C, D | Sonsuz kombinasyon test edilemez; çirkin sonuç oyuncuyu küstürür | Ön ayar setleri (Gök Kadranı); serbest kaydırıcı yalnız foto modunda | Her ön ayar güzel ve test edilmiş | Tam serbest atmosfer | Tema araçları (uzun vade) ile genişler |
| İ08 | Ziyarette inşa izni (24) | H, D | Griefing, eşzamanlı düzenleme senkronu, moderasyon | 2.0'a; yalnız arkadaş; ana adada değil ayrı "ortak parsel"; tam geri alma (K10) | Güvenlik; basit senkron | Erken ortak inşa | Çevrim içi katman olgunlaşınca (`docs/55` §3.3) |
| İ09 | Plan satışı (22) | G, H | Gerçek para ekonomisi, dolandırıcılık, çocuklar arası ticaret | Paylaşım ücretsiz; pazar yalnız Sikke ile ve 2.0'da | Temiz ekonomi; hukuki risk yok | Yaratıcıya gelir | Yaratıcı paketleri (uzun vade) sözleşmeli tasarımcılara gelir yolu açar |
| İ10 | Herkese açık keşif + çocuk kitlesi (24, 30) | H | En büyük moderasyon riski; tek kişilik ekip | Önce arkadaş çemberi (1.5); herkese açık raflar 1.6'da; çocuk profillerine kapalı; bayrakla kapatılabilir | Kontrollü risk | Erken viral keşif | `docs/54` §3.5 giriş kapısı |
| İ11 | 7 sosyal platform (brifteki 6 + genel paylaşım) ayrı ayrı (23) | C, D | Her platform SDK'sı veri toplar, boyut ekler, çocuk politikalarıyla çatışır | Yalnız sistem paylaşım sayfası; tüm platformlar oradan | Sıfır SDK; sıfır veri paylaşımı | Platforma özel biçimler (ör. hikâye çıkartması) | Çevrim içi dönemde bile SDK eklenmez; çıktı oranları (9:16, 1:1, 4:5, 16:9) ihtiyacı karşılar |
| İ12 | Video/tekrar klibi (31) | J | WebView'da kayıt kırılgan; bellek ve ısı | Foto önce; 6–10 sn yörünge klibi 1.1'de yerel eklentiyle; olmazsa "ekran kaydı rehberi" | 1.0 riski düşer | 1.0'da video paylaşımı | 1.1 çıkış kapısı |
| İ13 | 10.000+ nesne (38) | F | Min cihazda pahalı | Detay Puanı bütçesi + pişirme + uzak temsil; 5.000 nesne min cihazda 30 fps (spike ölçütü); 10.000+ 2.0 hedefi | Dürüst sınır; akıcılık | 1.0'da sınırsız yoğunluk | 2.0 chunk akışı spike'ı |
| İ14 | Gün/gecenin gerçek saate bağlanma ihtimali (13) | E | Yalnız gece oynayan oyuncu gündüz içeriğini göremez | 40 dakikalık oyun içi döngü + Gök Kadranı ile serbest seçim (K16) | Saat cezası yok; foto için istenen ışık | "Gerçek zamanlı dünya" hissi | Değişmez |
| İ15 | Sezon bileti (19, 77) | A, E | Süreli bilet FOMO üretir; çocuk kitlesiyle uyumsuz | Festival Bileti: satın alındıysa süresi dolmaz; eski biletler arşivde | Baskısız gelir | Aciliyetin getirdiği dönüşüm | Değişmez (K5) |
| İ16 | Manuel kayıt düğmesi (39) | E | Oyuncu "kaydetmezsem kaybolur" sanır; çocuk için yük | Otomatik kayıt + "Anlık yedek al" (adlandırılmış yedek) | Güven; bilinçli yedekleme imkânı | "Kaydet" alışkanlığının verdiği kontrol hissi | Değişmez |
| İ17 | Katman sıralama (7) | C | 2B kavramı; 3B'de anlamı belirsiz | 4 sabit yerleşim katmanı (zemin kaplaması, halı, nesne, asılı) + yükseklik tutamacı | Anlaşılır; z-fight önlenir | Keyfi çizim sırası | Değişmez |
| İ18 | Her eksende serbest döndürme (56) | F, I | İmkânsız yönelim; ayak izi hesabı; etkileşim noktaları anlamsızlaşır | Yaw serbest (adım 90, 45, 15, 1); pitch/roll yalnız ilkel parçalarda 90° | Yaratıcılık ilkel parçalarda tam; hazır nesneler bozulmaz | Devrilmiş mobilya | Oyuncu isteği olursa nesne bazında veriyle açılır |
| İ19 | Çok sayıda mini oyun (4) | D | Kapsam patlaması; her mini oyun ayrı tasarım ve test | 1.0'da 2 mini oyun (balık, ritim); diğer etkinlikler animasyon | Odak | Etkinlik çeşitliliğinde oyun derinliği | Veri "etkinlikler sığ" derse etkinlik şablonuyla yeni mini oyun |
| İ20 | Capacitor/web yığını (86) | J | iOS WebView bellek tavanı, GC duraksaması, kalıcılık güvenilmez, video kaydı | Web yığını seçilir ama Faz 1 spike kapısına bağlı; kayıt yerel dosya sisteminde; sıkı bütçe; yedek Godot 4 | Tam kapalı geliştirme döngüsü; en güçlü UI/yerelleştirme | Bellek öngörülebilirliği | G1 başarısızsa Godot 4 |

**Plan §12'de olmayan, brife yöneltilen ek itirazlar**

| Kimlik | Brifteki fikir (bölüm) | Tür | Sorun | Öneri | Kazanılan | Kaybedilen | Yeniden değerlendirme |
|---|---|---|---|---|---|---|---|
| İ21 | 11 ana gezinme alanı (46) | C, I | Dikey telefonda 11 sekme sığmaz; yeni oyuncuyu boğar | 4 alt düğme (Kur, Ben, Defter, Dünya) + bağlamsal; yeni oyuncuda yalnız Kur ve Ben | Sadelik; kademeli açılım | Tek dokunuşla her şeye ulaşma | G8 takılma noktaları |
| İ22 | 10 adımlı doğrusal çekirdek döngü (81) | C | Uzun ve doğrusal; oyuncu tiplerini tek yola sokar | İki halka: çekirdek (YAŞA -> KUR/YARAT -> CANLAN -> AÇ) ve meta (PROJE -> PAYLAŞ -> KEŞFET) | Her oyuncu tipi kendi girişini bulur | - | Değişmez |
| İ23 | Sabit bölgeler: ev, doğa, spor... (62) | B | Brifin "sabit düzen dayatma" uyarısıyla çelişme riski; bölge bonusu optimizasyon baskısı yaratır | Bölge = oyuncunun etiketi; bonus yok; yalnız müzik/ambiyans/ziyaretçi davranışı değişir | Özgür yerleşim | Bölge bonusunun verdiği "bulmaca" | Değişmez |
| İ24 | Evcil hayvan koleksiyonu (17) | A | Koleksiyon kolayca kumara (kutu, şans) kayar | Her hayvan görünür, belirli bir dostluk yoluyla; mağazadakiler doğrudan fiyatlı | Kumarsız; öngörülebilir | Sürpriz heyecanı | Sürpriz, koşullu keşiflerle (kumar olmadan) sağlanır |
| İ25 | Binlerce nesnelik envanter (51) | C, G | Stok sayıları enflasyon ve kopya hatası üretir | "Sahip olunan tarif + malzeme" modeli; stok sayısı yerine tarif; temel parçalar bedelsiz | Küçük hata yüzeyi; sade envanter | "Depomda 300 sandalye var" birikimi | Değişmez |
| İ26 | Kullanıcının serbest metin girişi: ad, açıklama (59) | H | Serbest metin = moderasyon | Yalnız 3 yüzey (ada adı, yaratım adı 24 karakter, açıklama 80 karakter — açıklama çevrim içi dönemde); Çocuk Modunda kelime seçici; amblemle adlandırma | Güvenli varsayılan; okumayan çocuk da ad verir | Serbest ifade | Ebeveyn kapısından serbest metin açılabilir |
| İ27 | Prestij sistemi ihtimali (104) | A, E | Sıfırlama, oyuncunun emeğini siler; "bana ait dünya" ile çelişir | Prestij yok. Oyun sonu: Usta İşleri, koleksiyon nadirleri, mevsim arşivi, ikinci ada, Ada Günlüğü | Bağlılık duygusu korunur | Tekrar oynama döngüsü | Değişmez |

### 3.3 Kabul edilen kararlar (ürün sahibinin sonradan verdiği kararlar)

Bunlar brifin bir varsayımını bilinçli olarak değiştiren ve artık kilitli olan kararlardır. Tartışmaya kapalıdır; ancak ADR ile değişir. Burada amaç bedeli ve telafiyi görünür tutmaktır.

| Kimlik | Karar | Brifin varsayımı (bölüm) | Gerekçe | Kazanılan | Kaybedilen | Plandaki telafi | Hangi koşulda yeniden açılır |
|---|---|---|---|---|---|---|---|
| KK-01 | **K0 — 1.0 tamamen çevrimdışı**: sunucu, hesap, bulut kayıt, arkadaş, ziyaret yok | Bulut kayıt, senkron, hesap, arkadaş ziyareti, çevrim içi keşif ilk günden (24, 39, 40, 41) | Önce oyunu kanıtla; tek kişilik ekip operasyon ve moderasyon yükünü kaldıramaz; veri toplamayan oyun mağaza onayını kolaylaştırır | Sıfır sunucu maliyeti; sıfır veri sorumluluğu; her yerde çalışan oyun; daha kısa takvim | Cihaz kaybında ada kaybı riski; arkadaş ziyareti; uzaktan düzeltme; ürün analitiği | OS yedeği + `.minik` dışa/içe aktarma; plan kodu; gömülü örnek adalar; mimari hazırlık (plan §7.10); sözleşme testleri | Çevrim içi karar kapısı (`docs/54` §3.4) |
| KK-02 | **K15 — zamanlayıcı hiç yok**: inşaat, yükseltme, zanaat, araştırma, keşif anında | İnşaat ve yükseltme süreleri tanımlansın; zaman tabanlı ilerleme; "bina tamamlandı" bildirimleri (3, 5, 20, 50) | 4 yaşındaki çocuk için bekleme anlamsız; süre satışı olmayınca ekonomi dürüst kalır; bildirim izni ve baskısı gerekmez | Anında tatmin; hızlandırıcı satışı yok; saat hilesi anlamsız; bildirim yok | Beklemenin verdiği doğal tempo ve geri dönüş nedeni; "dönünce hazır" anı | Tempo emek ve eşiklerle: toplama eylemi, AS + araştırma şartı, depo tavanı, CP çeşitlilikten; simülatör iki ucu denetler; yarım proje hatırlatıcısı | Değişmez. Tutunma zayıfsa çözüm içerik ve proje derinliğidir, bekleme değil |
| KK-03 | **K14 — hedef 4+**: Kids Category ve Families kurallarına uyumlu; yaş sorulmaz; herkes çocukmuş gibi korunur | "Geniş yaş aralığı, çocuksu olmasın"; çocuk hesabı ve yaşa göre varsayılanlar (25, 78, 92) | Okumayan çocuk da oynayabilmeli; ebeveyn güveni kabulün ön koşulu; yaş sormamak veri toplamamaktır | Ebeveyn güveni; mağaza onayı; tek koruma düzeyi (test edilecek iki mod yok) | Yetişkinin "çocuk oyunu" algısı riski; yetişkinler için de ebeveyn kapısı sürtünmesi | "Çocuksu değil; sade ve zarif" sanat yönü; Usta Yapı derinliği; serbest metin ebeveyn kapısından açılır | Mağaza listeleme kararı (plan §15 soru 6) yayın öncesi; koruma düzeyi değişmez |
| KK-04 | **K18 — oyunun tamamı yazı okumadan oynanır** | Metin tabanlı öğretici ve arayüz (46, 47) | 4–6 yaş okuyamaz; ayrıca yerelleştirme yükü düşer | Evrensel anlaşılırlık; ucuz çeviri | Her işlev için ikon + animasyon + ses tasarımı maliyeti; karmaşık kuralları anlatma zorluğu | Metinsiz derleme testi; sesli yönlendirme; resimli istekler; nokta/kavanoz miktar gösterimi | Değişmez; yazı ikincil etiket olarak kalır |
| KK-05 | **K19 — emoji, Unicode sembol, ikon fontu, stok ikon yasak** | Otomatik küçük resim/ikon sistemi (96) | İkon bu oyunda ana dil; uyduruk ikon ucuz his verir | Tek geometri dili; ikon = gerçek nesne | İkon üretim aracı ve kalite kapıları maliyeti | `tools/icon-forge`; şekil reçetesi; lint | Değişmez |
| KK-06 | **K17 — 1.0 yalnızca Türkçe**, i18n altyapısı eksiksiz | Çok dilli çıkış (74) | Tek dilde kusursuz çıkış; çeviri ve çok dilli mağaza yükü ertelenir; altyapı sahte dillerle kanıtlanır | Odak; düşük maliyet | İlk pazar küçük; yumuşak lansman için ülke seçeneği dar | Dil paketi = klasör eklemek; metinsiz oynanabilirlik çeviri hacmini küçültür; 1.1'de İngilizce | Piyasa verisi (1.1–1.2) |
| KK-07 | **K12 — 1.0'da backend ve veri toplayan SDK yok; çevrim içi hedef Firebase** | Analitik, çökme izleme, sunucu doğrulaması ilk günden (42, 68, 69, 91) | Sıfır veri toplama çocuk güvenliğini ve mağaza onayını kolaylaştırır. Firebase: tek kişilik ekip için yönetilen hizmet; Auth, Firestore, Storage, Functions, CDN tek çatı | Operasyon yok; 1.5'te hızlı kurulum | Analitik ve uzaktan çökme verisi; Firebase'e bağımlılık; Firestore belge sınırı | Mağaza çökme panoları; cihaz içi tanılama; servis arayüzleri (uygulama değişebilir); ada durumu Firestore'a değil Cloud Storage'a | Sağlayıcı değişimi yalnız `services` paketini etkiler; karar 1.5 başında ADR ile teyit edilir |
| KK-08 | **Faturalandırma: StoreKit 2 + Google Play Billing, ince yerel eklenti, tek `Iap` arayüzü; 1.0'da yalnız tüketilmeyen ürün** | Premium para birimi, abonelik, sunucu doğrulamalı satın alma (19, 42, 77) | Tüketilmeyen ürün sunucusuz doğrulanır (mağazanın geri yükleme akışı); üçüncü taraf satın alma SDK'sı veri toplar | Sunucusuz satış; çift teslim imkânsız | Tüketilen ürün ve abonelik geliri 1.0'da yok; korsan riski | 1.5'te İnci satışı, 1.6'da Ada Kulübü; korsan kabul edilir (tek oyunculu) | Çevrim içi karar kapısı |
| KK-09 | **K13 — tamamen prosedürel sanat**, hazır kit ve stok varlık yok | Sanatçı/tasarımcı içerik hattı: model, doku, LOD, çarpışma, pivot, küçük resim (94, 95) | Ekip 1 kişi + Claude Code; sanat ekibi yok; her şey koddan üretilebilir ve otomatik doğrulanabilir olmalı | Tutarlı stil; tam oturan parçalar; sanatçısız ölçek; LOD, çarpışma, ikon otomatik | Soğuk/mekanik görünme riski; geometri kiti yatırımı; animasyonda canlılık riski | Stil doğrulayıcı; G2 stil onayı; G6 animasyon kararı (gerekirse yalnız animasyon için dış destek) | G2, G6, G8 |
| KK-10 | **K20 — yaratıcılık önce**: temel parçalar bedelsiz ve sınırsız; tam palet; Serbest Atölye bedelsiz | İlerleme + kaynak ekonomisi her şeyi kapsar; yaratıcı paketler satılabilir (18, 19) | Oyunun varlık nedeni; yaratıcılık paraya ya da öğütmeye kilitlenirse çekirdek fantezi bozulur | "Malzemem bitti" anı yok; çocuk da yetişkin de hemen yaratır | Temel parçaların ekonomi ve gelir kaynağı olması | Malzeme ve satış; özel parça aileleri, mobilya, dekor, tema için | Değişmez; diğer kararlarla çelişirse bu kazanır |
| KK-11 | **K2 — telefonda dikey kilitli** | Yatay/dikey stratejisi açıkça belirlensin (33) | Tek el; alt sayfa arayüzü; dikey paylaşım içeriği | Tutarlı düzen; tek test matrisi | Yatay geniş görüş | Foto modu çıktı oranı cihazdan bağımsız; tablette yatay var | Değişmez |
| KK-12 | **K10 — sosyal asenkron ve salt-okunur; serbest sohbet yok** | Sınırlı sohbet ihtimali; tepkiler; beğeni (24, 25) | Çocuk güvenliği; moderasyon maliyeti | Güvenli iletişim (8 hazır çıkartma) | Sohbetin sosyal bağı | Çıkartmalar; yan yana QR eşleşmesi | Değişmez |

### 3.4 Planın kendi kararlarına açık itirazlar

Kabul edilmiş kararlara rağmen izlenmesi gereken karşı görüşler. Her biri bir riske (`docs/56`) bağlıdır; "fikri değiştirecek kanıt" yazılıdır.

| Kimlik | Karar | Karşı görüş | Fikri değiştirecek kanıt | İlgili risk | O durumda yapılacak |
|---|---|---|---|---|---|
| Aİ-01 | K1 web yığını | Oyun motoru bellekte daha öngörülebilir; WebView bu tür bir 3B oyunu min cihazda taşımayabilir | G1: < 30 fps, > 450 MB ya da 20 dk'da bellek artışı | TK-01, TK-14 | Godot 4'e geçiş (kayıp <= 2 hafta) |
| Aİ-02 | K15 zamanlayıcı yok | Bekleme, cozy oyunlarda geri dönüşün ana nedenidir; onsuz D7 düşebilir ve içerik hızla tükenir | G13: D7 < %15; simülatör: aktif profil 1.0 AS tavanına < 75 günde varıyor (hedef ~90. gün) | TS-06, TS-08 | Proje derinliği ve koşullu keşifler artırılır; zamanlayıcı eklenmez |
| Aİ-03 | K0 çevrimdışı | Bulut kayıt olmadan ilk ada kaybı haberi mağaza puanını düşürür | Yorumlarda ve destek iletilerinde kayıp bildirimi | CD-01 | Dışa aktarma önerisi güçlendirilir; çevrim içi kapı öne çekilir (yalnız bulut kayıt) |
| Aİ-04 | K12 analitik yok | Veri olmadan ekonomi ve öğretici ayarı körlemesine yapılır | G13'te "veri yetersiz" | CD-03 | Gönüllü beta paneli büyütülür; 1.5'te ebeveyn onaylı analitik |
| Aİ-05 | K13 prosedürel sanat | Koddan üretilen modeller elle yapılanın sıcaklığına ulaşamayabilir | G2 stil onayı alınamıyor; G8 görüşmelerinde "soğuk" | PS-02, PS-05 | Stil kuralları güncellenir; yalnız animasyon için dış destek |
| Aİ-06 | K14 4+ ve tek editör | 4 yaş ile yetişkin aynı araçta buluşamayabilir; biri için fazla basit, diğeri için fazla karmaşık | G8: S2/S3 ya da S4 tutmuyor | PS-04, TS-01, TS-07 | Kademeler arası fark büyütülür; tek editör korunur |
| Aİ-07 | K17 yalnız Türkçe | İlk pazar gelir hedefini karşılamayabilir; yumuşak lansman verisi tek ülkeden gelir | G13 sonrası gelir; indirme sayısı | EK-02 | İngilizce 1.1'de öne alınır (dil paketi) |
| Aİ-08 | K20 bedelsiz temel parçalar | Malzeme ekonomisi anlamını yitirebilir; satılacak parça kalmayabilir | Simülatör: malzeme sürekli tavanda; satılık parça paketlerine ilgi yok | TS-09, EK-02 | Özel parça aileleri zenginleştirilir; temel parçalar bedelsiz kalır |
| Aİ-09 | K3 tek seviye | AS tavanı (1.0'da 25) erken dolar | Simülatör tavana varış günü | EK-08 | Taşan CP saklanır; 1.1 öne alınır |
| Aİ-10 | K5 kalıcı paketler | Reklamsız ve FOMO'suz gelir sürdürülebilir olmayabilir | 3 ay gelir verisi | EK-02 | İçerik paketi ritmi; çevrim içi açıldıysa kulüp; güç satışı asla |

### 3.5 İtiraz ekleme kuralı

1. Yeni itiraz bir türle (§3.1) ve brif bölümüyle ya da K numarasıyla etiketlenir.
2. "Kaybedilen" sütunu boş bırakılamaz: her kararın bir bedeli vardır; "-" yalnız gerçekten bedelsiz olanlarda kullanılır.
3. Yeniden değerlendirme koşulu ölçülebilir olmalıdır (kapı, simülatör çıktısı, mağaza metriği).
4. Kabul edilen bir karar (§3.3) ancak ADR ile değişir; ADR bu dosyadaki satırı günceller.

## 4. Veri

İtiraz kaydı (kararların izlenebilirliği için; ADR dizininde saklanır):

```json
{
  "id": "KK-02",
  "kind": "accepted_decision",
  "planDecision": "K15",
  "briefSections": [3, 5, 20, 50],
  "briefAssumption": "İnşaat ve yükseltme süreleri; zaman tabanlı ilerleme; tamamlanma bildirimleri",
  "decision": "Zamanlayıcı yok; her eylem anında",
  "gained": ["anında tatmin", "süre satışı yok", "bildirim yok"],
  "lost": ["beklemenin doğal temposu", "dönünce hazır anı"],
  "compensation": ["emek ve eşik temposu", "simülatör çift uç denetimi", "yarım proje hatırlatıcısı"],
  "reopenWhen": null,
  "relatedRisks": ["TS-06", "TS-08"],
  "adr": "docs/adr/0003-zamanlayici-yok.md"
}
```

`kind` değerleri: `brief_challenge` (İ), `accepted_decision` (KK), `open_challenge` (Aİ).

Bu kararların veri modeline yansıyan somut sonuçları (`docs/47` ile tutarlı olmalı):

| Karar | Şemada olması/olmaması gereken |
|---|---|
| KK-02 | Hiçbir durum nesnesinde `timer`, `finishAt`, `queue`, `speedup` alanı yok. G0'da kapatıldı: plan §7.3 `BuildingState{level, spec}` |
| KK-01 | `Friend`, `Visit`, `Reaction`, `visibility`, `nameStatus` alanları tanımlı ama boş; `deviceId`, `seq`, sürüm vektörü, `integrity` yazılıyor |
| KK-03 | `Player` içinde doğum tarihi ya da yaş alanı yok; 1.5'te yalnız yaş bandı |
| İ03 | `wallet` modülünde İnci -> Sikke dönüşüm komutu yok |
| İ04 | `scale` alanı enum adımı; negatif ve 0 şemada yok |
| İ25 | `Inventory{recipes, materials}` + `Wallet{currencies, entitlements}` (plan §7.3); nesne stok sayacı yok |
| İ01 | `Player` içinde `level`/`xp` yok; `Island.level`, `Island.cp`, `Character.affinities` var |

## 5. Hata durumları

| Durum | Neden | Önleme | Tespit | Kurtarma |
|---|---|---|---|---|
| Kabul edilen karar bir dokümanda ihlal edildi | Başka doküman brifi doğrudan izledi (ör. inşaat süresi tablosu yazdı) | Yazım kuralı: plan brife üstündür; §4'teki şema sonuçları | G0 çelişki taraması: `timer`, "süre", "bildirim", "oyuncu seviyesi", "yaş" anahtar sözcükleri | İlgili doküman düzeltilir |
| İtirazın alternatifi brifin ihtiyacını karşılamıyor | Fikir çıkarıldı, yerine bir şey konmadı | Kural: çıkar değil, dönüştür/ertele/yerine koy | Gözden geçirme: her İ satırında "Öneri" dolu | Alternatif yazılır ya da fikir sonraki sürüme bağlanır |
| Yeniden değerlendirme koşulu ölçülemiyor | Analitik yok | Koşullar kapı, simülatör ve mağaza metriğine bağlanır | Koşulda veri kaynağı yok | Veri kaynağı eklenir (beta paneli, oynatma testi) |
| Karar sessizce değişti | ADR yazılmadı | Değişiklik kuralı (plan §11.2) | Doküman ile kod/şema farkı | ADR yazılır ya da değişiklik geri alınır |
| Açık itiraz gerçekleşti ama plan yok | §3.4'te "yapılacak" boş | Her Aİ satırında eylem | Risk tetikleyicisi (`docs/56`) | Satırdaki eylem uygulanır |
| "Hiçbir zaman" denen şey gelir baskısıyla gündeme geldi | Gelir hedefi tutmadı | Yasak liste yazılı: reklam, loot box, güç satışı, süre satışı, İnci -> Sikke, serbest sohbet, FOMO sayaçları | Yol haritası önerilerinde bu kalemler | Reddedilir; alternatifler EK-02 azaltma listesinde |

## 6. Test ve kabul ölçütleri

- Plan §12'deki 20 satırın tamamı §3.2'de İ01–İ20 olarak yer alır; her birinde sorun, öneri, kazanılan, kaybedilen ve yeniden değerlendirme doludur.
- Ürün sahibinin beş kararı (çevrimdışı çıkış, zamanlayıcı yok, 4+, Türkçe, Firebase) §3.3'te ayrı satırlardır (KK-01, KK-02, KK-03, KK-06, KK-07).
- G0 taraması: hiçbir dokümanda zamanlayıcı/süre tablosu, bildirim akışı (1.0 için), oyuncu seviyesi, yaş sorusu (1.0 için), üçüncü taraf analitik SDK'sı (1.0 için), İnci -> Sikke dönüşümü, serbest sohbet bulunmaz.
- §4'teki şema sonuçları `docs/47` şemalarıyla otomatik karşılaştırılır (yasak alan adları listesi).
- §3.4'teki her açık itiraz `docs/56`'daki en az bir riske bağlıdır ve o riskin tetikleyicisi bir kapıda ölçülür.
- İçerik doğrulayıcı kuralları bu dosyadaki yasakları uygular: `Purchase` tanımında sayaç/eski fiyat alanı yok; `unlocks` boş yükseltme yok; emoji/sembol karakteri yok.

## 7. Bağımlılıklar

- `docs/00` §1 (kararlar), §12 (kaynak tablo), §3.9 (gelir modeli karşılaştırması), §7.1 (teknoloji karşılaştırması).
- `docs/56` (riskler), `docs/54` (çevrim içi karar kapısı), `docs/52` (1.0'da olmayanlar).
- İtirazların tasarım karşılıkları: `docs/07` (ilerleme), `docs/12` (yaşam, Eğilim), `docs/15` (ölçek, döndürme, destek), `docs/17` (arazi), `docs/24`, `docs/25` (ekonomi, gelir), `docs/29`, `docs/33` (sosyal, moderasyon), `docs/31` (foto/video), `docs/39` (kayıt), `docs/46` (mimari), `docs/47` (şemalar).

## 8. Yeni sabitler (öneri)

| Sabit | Değer | Not |
|---|---|---|
| İtiraz kimlikleri | İ01–İ27 (brife), KK-01–KK-12 (kabul edilen karar), Aİ-01–Aİ-10 (açık itiraz) | - |
| Yasak alan adları (şema taraması) | `timer`, `finishAt`, `queue`, `speedup`, `birthDate`, `age`, `playerLevel`, `playerXp` | G0 ve CI |
| Yasak liste (hiçbir sürümde) | reklam, loot box, güç satışı, süre satışı, İnci -> Sikke, serbest sohbet, sayaçlı teklif, seri (streak) cezası | K5, K10, K15 |
| Yükseklik düzenleme açılışı | AS 14 | Plan §12 |
| Mini oyun sayısı (1.0) | 2 | Plan §12 |
| Serbest metin yüzeyleri | ada adı, yaratım adı (24 karakter), açıklama (80 karakter; çevrim içi dönemde) | Plan §3.12; uzunluklar grafem sayısıyla |

**Planla çelişkiler (G0 durumu):**

1. G0'da kapatıldı: herkese açık keşif 1.6 (İ10 uyumlu).
2. G0'da kapatıldı: `BuildingState{level, spec}` içinde zamanlayıcı alanı yok (§4).
3. G0'da kapatıldı: 1.0'da Sentry/PostHog yok, hiç gönderim yok (K12); 1.5+ olay akışı yalnızca ebeveyn kapısından doğrulanmış profillerden ve ebeveyn onayıyla (KK-07).
4. G0'da kapatıldı: plan §3.16 45–60. dakika ödülü "sıradaki hedefin silüeti"dir; "dönünce hazır" yok (`docs/61`).
5. G0'da kapatıldı: Çocuk Modu ayrı bir mod değil varsayılan durumdur; 1.0'da herkes bu korumadadır, ebeveyn kapısından tek tek gevşetilir (KK-03).
