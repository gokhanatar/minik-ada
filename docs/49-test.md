# 49 — Test

> Kapsam: 1.0 = bu dosyadaki tüm otomatik test türleri, değişmezler ve kenar senaryoları; senkron/sosyal testleri sahte sunucuya karşı sözleşme testi olarak. 1.1–1.2 = yeni içerik aynı testlerden geçer; video klibi için ek test. Çevrim içi (1.5+) = aynı sözleşme testleri gerçek backend'e karşı; yük ve güvenlik kuralları testleri eklenir. 2.0 = çok ada ve chunk akışı performans testleri.
> Bu dosya **otomatik test stratejisini** ve senaryo kataloğunu tanımlar. İnsanlı süreç, cihaz matrisi, QA botlarının işletimi ve oynatma testleri protokolü docs/50'dedir.

## 1. Amaç ve ilkeler

1. **Ekip 1 kişi + Claude Code:** insan eliyle tekrarlanan test yok sayılır. Her kural bir otomatik testle korunur; insan yalnızca "güzel mi, anlaşılıyor mu" sorularına bakar.
2. **Başsız önce:** oyun mantığının tamamı tarayıcısız sınanır (core saf TS). UI testi yalnızca UI'ı sınar.
3. **Değişmez > örnek:** tek tek örnek yazmak yerine "hiçbir komut dizisi şunu bozamaz" biçiminde özellik testi.
4. **Bütçe aşımı hata sayılır:** performans, bellek, paket boyutu, üçgen, yerleşim taşması CI'ı kırar.
5. **Veri kaybı sıfır tolerans:** kayıt testleri her derlemede; tek başarısızlık yayını durdurur.
6. **Kırmızı test birleşmez;** "sonra düzeltirim" etiketiyle atlanan test yok (atlama yalnızca ADR ile).
7. **Test ettiğin şeyi üret:** sentetik adalar, rastgele planlar, sahte diller, bozuk dosyalar üreteçlerle üretilir; elle bakım gerektiren sabit fikstür az tutulur.

## 2. Kararlar

| Karar | Testteki karşılığı |
|---|---|
| K8 | "NaN yok, kayan nokta yok" değişmezi; bayt-eşit kayıt |
| K9 | komut dizisi üreteci tüm özellik testlerinin girdisi |
| K0, K12 | uçak modunda tam oynanış testi; ağ izleme testi (cihazdan veri çıkmıyor) |
| K14, K18 | metinsiz derleme testi; çocuk oynatma testleri (docs/50) |
| K15 | "0 zamanlayıcı" statik denetimi + bot oynanışında bekleme ekranı olmadığının doğrulanması. Muaf (güvenlik gecikmesi, zamanlayıcı sayılmaz): İnci harcamasında 3 dk geri al penceresi, ebeveyn kapısında 3 yanlışta 30 sn bekleme, çevrim içi hesap silmede 30 gün geri alma penceresi |
| K17 | sahte diller (`pseudo-long`, `pseudo-rtl`, `pseudo-cjk`, `empty`) ile yerleşim taraması |
| K19 | yasak karakter taraması + ikon kalite kapıları |
| K20 | "temel parçalarla malzeme bitmesi imkânsız" özellik testi |
| Plan §9 | tüm maddeler bu dosyada ayrıntılandı |
| Araçlar | Vitest (birim + özellik, `fast-check`), Playwright (UI, görsel, yerleşim), başsız bot (`testkit/bot`), `tools/*` CLI |

## 3. Kurallar ve akışlar

### 3.1 Test katmanları ve nerede çalıştıkları

| Katman | Araç | Ortam | Ne zaman | Süre hedefi |
|---|---|---|---|---|
| Statik | tsc, ESLint, dependency-cruiser, şema ve yasak karakter betikleri | Node | her itme | <= 2 dk |
| Birim | Vitest | Node | her itme | <= 2 dk |
| Özellik tabanlı | Vitest + fast-check | Node | her itme (kısa), gecelik (uzun) | 2 dk / 40 dk |
| Bütünleşik (başsız) | bot sürücüsü + core + content | Node | her itme (duman), gecelik (tam) | 2 dk / 20 dk |
| İçerik | `content:build` doğrulayıcı, QA botları | Node + başsız Chromium | her itme / gecelik | 3 dk / 60 dk |
| Sözleşme | testkit sahte sunucu | Node | her itme | <= 1 dk |
| UI | Playwright (Chromium + WebKit) | tarayıcı | her itme (kritik), gecelik (tam) | 4 dk / 45 dk |
| Görsel regresyon | Playwright ekran görüntüsü karşılaştırma | tarayıcı, sabit GPU yolu (yazılım çizimi) | gecelik | 15 dk |
| Performans/bellek | başsız Chromium + sentetik ada | tarayıcı | her itme (1k), gecelik (tümü) | 3 dk / 40 dk |
| Cihaz | gerçek cihaz kontrol listesi + betikli koşular | 6 cihaz sınıfı (D1–D6, docs/50 §3.2) | haftalık + sürüm adayı | docs/50 |
| İnsanlı | oynatma testleri | — | kapılarda | docs/50 |

Brifin 70. bölümündeki 15 test türünün bu dosyadaki yeri:

| Brif türü | Bölüm |
|---|---|
| Unit | 3.2 |
| Integration | 3.4 |
| UI | 3.5 |
| Save/Load | 3.6 |
| Sync | 3.7 |
| Performance | 3.8 |
| Memory | 3.8 |
| Placement | 3.9 |
| Blueprint | 3.9 |
| Economy | 3.11 |
| Purchase | 3.12 |
| Offline | 3.13 |
| Device | 3.14 (ayrıntı docs/50) |
| Accessibility | 3.15 |
| Localization | 3.16 |

### 3.2 Birim testleri

Hedef: `core` satır kapsamı >= %85, dal kapsamı >= %75; `validators`, `save`, `conditions`, `economy` alt dizinlerinde satır >= %95. `geo` >= %80. `ui` bileşenlerinde kapsam hedefi yok (davranış Playwright'ta).

| Alan | Zorunlu test kümesi |
|---|---|
| Şemalar | her Zod şeması: 1 geçerli + en az 3 geçersiz örnek (aralık dışı, eksik zorunlu, yanlış tip); docs/47, 48, 39, 46'daki **her örnek JSON** şemadan geçer (`docs-examples` testi) |
| Komut handler'ları | her komut tipi: kabul, her ret nedeni, ters komut, türetilmiş komut listesi, yayınlanan olaylar |
| Yerleştirme doğrulayıcı | 10 durumun her biri için en az 3 sahne; `fixes[]` uygulanınca `VALID` |
| Destek grafı | BFS kökleri, kopma, `selfSupported`, artımlı = tam yeniden hesap |
| Snap | öncelik sırası (soket -> yüzey -> kılavuz -> ızgara -> serbest); açı adımları |
| Ölçek | sınıf kuralları; ayak izi yukarı, çarpışma aşağı yuvarlama |
| Koşul dili | her `Condition` ve `Objective` türü; bilinmeyen tür güvenli `false` |
| Ekonomi formülleri | `P(n) = 200 x 1,35^n`, `AS(n) = 50 x n^1,8`, `base x 1,6^(L-1)`; tamsayı yuvarlama tablosu; tavanlar; %100 iade |
| CP | benzersizlik, ilk 3 kopya azalan verim, geri alınca düşme |
| Kayıt kodlayıcı | başlık alanları, CRC/SHA, kesik kuyruk, bayt sırası |
| Migration | her adım için altın çift |
| Makullük | P01–P15 (docs/39 §3.6.3) her biri: tetikle, düzeltmeyi doğrula |
| Plan | kodla/çöz, özet, kimlik çözme sırası, bütçe reddi |
| Yerel ad filtresi | kelime listesi, telefon/e-posta/URL deseni, Türkçe büyük/küçük harf (i/İ, ı/I), grafem sayımı |
| Geometri kiti | her ilkel şekil ve işlem: üçgen sayısı, sınır, kapalılık, normal; `detail` 0/1/2 |
| i18n | ICU çoğul/seçim, eksik anahtar geri düşüşü, `tr` harf kuralları, sıralama |
| Jest makinesi | plan §5.2 beş kuralın her biri: olay dizisi -> beklenen niyet |
| Servisler | `Local/Null` uygulamalarının her yöntemi `Result` döner, fırlatmaz |

Adlandırma: `<dosya>.test.ts` kaynak dosyanın yanında; test adı "ne zaman / beklenen" biçiminde. Test içinde içerik kimliği serbesttir (lint istisnası).

### 3.3 Özellik tabanlı testler

Üreteçler (`packages/testkit/arbitraries`): geçerli ada durumu, geçerli/geçersiz komut, komut dizisi (ağırlıklı: yerleştir %30, taşı %20, kaldır %10, yaratım işlemleri %20, ekonomi %10, geri al/yinele %10), yaratım parça kümesi, plan, bozuk bayt dizisi, koşul ağacı.

Değişmezler (her komut dizisi sonrası ve her adımda):

| # | Değişmez |
|---|---|
| I01 | Durumda `NaN`, `Infinity`, tamsayı olmayan sayı yok |
| I02 | Hiçbir nesne açık parsel dışında değil |
| I03 | Geçersiz yerleşim (INTERSECTING, OCCUPIED, RESERVED, BLOCKED, OUTSIDE_ISLAND, FLOATING, UNSUPPORTED) duruma yazılmamış |
| I04 | `undo(do(s)) = s` (geri alınabilir her komut için, yük bayt-eşit) |
| I05 | `redo(undo(do(s))) = do(s)` |
| I06 | kodla -> çöz -> kodla bayt-eşit |
| I07 | Hiçbir kaynak/para birimi negatif değil; malzeme tavanı aşılmamış; İlham tavanı aşılmamış |
| I08 | Reddedilen komut durumu değiştirmez (referans eşitliği) ve günlüğe yazılmaz |
| I09 | Anlık görüntü + günlük yeniden oynatımı = canlı durum |
| I10 | `uid` benzersiz ve `nextUid > max(uid)` |
| I11 | Ölçek/dönüş her nesnede tanımın sınıfına uygun |
| I12 | `finished` yaratımda desteksiz parça yok; modül derinliği <= 3; döngü yok |
| I13 | Detay Puanı `used` = yeniden hesaplanan; bütçe aşımıyla yerleştirme kabul edilmemiş |
| I14 | Yerleştir + kaldır -> malzeme ve Sikke başlangıçla eşit (%100 iade) |
| I15 | Yalnızca `free` parçalardan oluşan herhangi bir yaratım, sıfır malzemeyle kurulabilir (K20) |
| I16 | Türetilmiş indeksler (mekânsal hash, doluluk ızgarası, etiket indeksi) sıfırdan kurulanla eşit |
| I17 | Aynı tohum + aynı dizi -> iki koşuda bayt-eşit durum (belirleyicilik) |
| I18 | AS asla düşmez; CP asla negatif olmaz |
| I19 | İnci yalnızca `wallet.*` komutlarıyla değişir; hiçbir dizi İnci'yi Sikke'ye çeviremez |
| I20 | Geri Dönüşüm Kutusu'ndan geri getirilen öğe özgünüyle bayt-eşit |
| I21 | Rastgele bozulmuş dosya yükleyiciyi çökertmez; sonuç BOZUK / REDDET / karantinalı geçerli durumdan biri |
| I22 | Rastgele plan içe aktarması ya reddedilir ya geçerli bir `Creation` üretir; bütçe aşılmaz |
| I23 | Koşul değerlendirici her ağaçta sonlanır ve yan etkisizdir |
| I24 | Hiçbir komut dizisi, öğretici dışı bir sistemi AS eşiği olmadan açamaz (kilit tutarlılığı) |

Ayarlar: her itmede değişmez başına 200 koşu, dizi uzunluğu <= 60; gecelik 20.000 koşu, dizi uzunluğu <= 400. Bulunan her karşı örnek küçültülür (shrink) ve `testkit/regressions/` altına kalıcı regresyon testi olarak eklenir.

### 3.4 Bütünleşik testler (başsız oyun döngüsü)

Bot sürücüsü (`testkit/bot`): core + content + sahte platform; render ve UI yok. Betik dili: "niyet" düzeyinde adımlar (`kur(bina)`, `topla(malzeme, n)`, `yerleştir(etiket)`, `yaratımYap(parçaSayısı)`, `araştır(id)`), bot eksik ön koşulları kendisi tamamlar.

| Senaryo | İçerik | Ölçüt |
|---|---|---|
| İlk 60 dakika botu | plan §3.16 tablosundaki 6 dilim sırasıyla | her dilimin "açılır/ödül" sütunu gerçekleşir; AS ve parsel sayısı hedef aralıkta; hiçbir adımda çıkmaz yok |
| İlk 7 oturum botu | G1–G7 (çevrimdışı kapsamdakiler) | sistemler AS sırasına göre açılır; takvime bağlı hiçbir şey yok |
| Tamamlayıcı bot | her bina L5, her araştırma, her koleksiyon sayfası | erişilemeyen içerik yok (kilit grafı canlı doğrulama) |
| Dekoratör bot | yalnızca yerleştirme/yaratım, neredeyse hiç görev | CP kaynak çeşitliliği sayesinde ilerleyebiliyor (her oyuncu tipi için en az bir yol) |
| Tembel bot | 3 oturum oyna, 30 "gün" ara, dön | hiçbir şey kaybolmamış, ceza yok, etkinlik eşyası Anı Dükkânı'nda |
| Kaos botu | rastgele geçerli/geçersiz niyetler, 10.000 adım | 0 istisna, değişmezler tutuyor |
| Kesinti botu | her N komutta "süreç öldü" -> yeniden yükle | 0 veri kaybı (docs/39 ölçütü) |
| Geçiş botu | eski sürüm kaydıyla başla, güncel sürümde 500 komut oyna | hata yok |
| Etkinlik botu | cihaz tarihi komut yüküyle kaydırılır: etkinlik aç, oyna, bitir | jeton dönüşümü; geçici dekor kalkar, oyuncu nesnesi kalır |

Çıktı: her bot koşusu bir "oturum özeti" üretir (AS eğrisi, açılım aralıkları, darboğaz malzemesi); ekonomi testleri (3.11) bu özetleri kullanır.

### 3.5 UI testleri (Playwright)

Tarayıcı hedefleri: Chromium (Android WebView vekili) ve WebKit (iOS WKWebView vekili). Web sahte platformuyla tam oyun tarayıcıda çalışır; hata ayıklama kancası (`window.__minik`) ile durum kurulur ve okunur (yalnızca test derlemesinde).

Kritik akışlar (her itme):

| # | Akış |
|---|---|
| U01 | İlk açılış -> şişe -> karakter seçimi -> Ev yerleştir |
| U02 | Dekor seç -> hayalet -> döndür -> onayla -> geri al -> yinele |
| U03 | Geçersiz yerleşim: her 10 durum için doğru piktogram sınıfı ve tek dokunuş düzeltme |
| U04 | Yaratım Editörü: Kolay Yapı'da 6 parça tak -> bitir -> amblem seç -> adaya koy |
| U05 | Yükseltme: eksik malzeme soluk kontur -> dokununca kamera kaynağa gider -> topla -> onay canlanır |
| U06 | Gardırop: kıyafet değiştir, renk değiştir, kıyafet yuvası kaydet |
| U07 | Foto modu -> paylaşım kartı üret (paylaşım sayfası sahte) |
| U08 | Ebeveyn kapısı: mağaza, dışa aktarma, dış bağlantı yalnızca kapıdan sonra |
| U09 | Satın alma (sahte `Iap`): başarılı, iptal, bekleyen |
| U10 | Dışa aktar -> içe aktar (aynı oturumda farklı profil) |
| U11 | Örnek ada ziyareti: salt-okunur, hiçbir düzenleme komutu gönderilemiyor |
| U12 | Plan kodu üret -> içe aktar -> eksik tarif listesi |
| U13 | Sil -> Geri Dönüşüm Kutusu -> geri getir |
| U14 | Ayarlar: dil paketi değiştir (yeniden başlatma yok), metin ölçeği, sol/sağ el |

Jest testleri: sentetik Pointer Events dizileriyle plan §5.2 kurallarının UI düzeyi doğrulaması (seçili olmayan nesnede sürükleme = kamera; ikinci parmak = iptal; uzun basış = al-taşı; ofsetli sürükleme; kenar kaydırma). G3 kapısı: jest çakışma test listesi %100.

Yerleşim taraması (layout sweep):

| Boyut | Değerler |
|---|---|
| Ekran (dp) | 320x568, 360x640, 390x844 (çentik/Dynamic Island güvenli alanı), 430x932, 768x1024 (tablet dikey), 1024x768 (tablet yatay) |
| Dil paketi | `tr`, `pseudo-long`, `pseudo-rtl`, `pseudo-cjk`, `empty` |
| Metin ölçeği | %85, %100, %150 (tam tarama %150'de; %85 ve %100 duman) |
| Seçenekler | etiketler açık/kapalı, sol/sağ el, yüksek karşıtlık |
| Ekranlar | kayıtlı her ekran ve panel durumu (`ui/screens` kayıt defterinden; yeni ekran kayda girmeden birleşmez) |

Otomatik tespit (DOM ölçümü): (a) metin taşması (`scrollWidth > clientWidth`), (b) görünüm alanı ya da güvenli alan dışına çıkan etkileşimli öğe, (c) iki etkileşimli öğenin sınır kutusu kesişimi, (d) dokunma hedefi < 48x48 dp (çekirdek düğmelerde < 64 dp), (e) hedefler arası boşluk < 8 dp, (f) 2 satırı aşan etiket, (g) `empty` pakette ikonsuz kalan düğme (yalnızca metne dayanan denetim), (h) RTL'de aynalanmamış yön ikonu / aynalanmış evrensel ikon. DoD: 0 bulgu.

Görsel regresyon: sabit tohumlu sahnelerin ekran görüntüsü; eşik piksel farkı <= %0,5 (kenar yumuşatma toleransı). Kapsam: HUD, Kur sayfası, editör araç çubuğu, 10 yerleşim durumu, 5 bina x 5 seviye küçük resim sayfası, paylaşım kartı şablonları. Referans güncelleme yalnızca bilinçli komutla ve birleştirme isteğinde görsel farkla birlikte.

### 3.6 Kayıt / yükleme testleri

docs/39 §6'daki 15 maddelik tablo bu türün tam listesidir. Özet:

| Küme | İçerik |
|---|---|
| Öldürme enjeksiyonu | 11 yazma adımının her biri + günlük ekleme ortası; sahte `Storage` "N. çağrıda öl" kancasıyla |
| Bozma | bit çevirme, kesme, sıfırlama, iki dosyanın yer değiştirmesi, eksik günlük, sıra boşluğu |
| Dolu disk | her yazma adımında `ENOSPC` |
| Sürüm | eski -> yeni (tüm altın arşiv), yeni -> eski (yazma yok), 2 sürüm geriden geçiş |
| Bayt-eşitlik | I06, I09 |
| Boyut | 30 günlük bot kaydı boyut eğrisi; tavan ada kaydı <= bütçe |
| Karantina | tek bozuk nesne, bozuk yaratım, toplu bozulma |
| Dışa/içe aktarma | geçerli, bozuk, eski, yeni, dev dosya, yanlış uzantı, iOS <-> Android |
| Yedek | günlük/adlandırılmış/güvenlik yedeği döngüsü; geri yükleme geri alınabilir |
| Her ada durumunu kaydet-yükle | QA botu (docs/50 §3.3): bot oynanışının her 50 komutunda kaydet -> yükle -> karşılaştır |

### 3.7 Senkron testleri (sözleşme; 1.0'da sahte sunucu)

`packages/testkit/fake-server`: bellek içi, `SyncService`/`SocialService`/`AccountService`/`ModerationService` arayüzlerinin "sunuculu" uygulaması. 1.5'te gerçek backend aynı testlerden geçer (G14).

| # | Senaryo | Beklenen |
|---|---|---|
| S01 | Tek cihaz, ileri yükleme | sunucu `seq` ilerler; yeniden yükleme idempotent |
| S02 | İki cihaz ayrışmış | otomatik birleştirme yok; `onConflict` iki kart verisiyle tetiklenir |
| S03 | Çatışmada seçim | seçilen kazanır; seçilmeyen 30 gün yedekte erişilebilir |
| S04 | Yükleme ortasında bağlantı kopması | yerel durum bozulmaz; yeniden deneme üstel geri çekilmeyle; çift yazma yok |
| S05 | Sunucuda daha yeni `saveVersion` | istemci üzerine yazmaz; güncelle yönlendirmesi |
| S06 | Çevrimdışı dönemden gelen kayıt | `integrity` makullük denetiminden geçer/kalır; kalan kayıt reddedilmez, işaretlenir |
| S07 | Saat kayması (cihaz saati yanlış) | sıralama `seq` ve sürüm vektörüyle; saat kullanılmaz |
| S08 | Sunucu-otoriter alan (İnci) | istemci kaydındaki değer yok sayılır |
| S09 | Yayınlanan plan | sunucu doğrulayıcısı (aynı core kodu) bütçe/şema reddi verir |
| S10 | Ziyaret | anlık görüntü salt-okunur; ziyaretçi komutları reddedilir |
| S11 | Hız sınırı | sınır aşımında `ServiceError.denied`; UI sakin gösterge |
| S12 | Ad moderasyonu | `pending` iken yalnızca sahibine görünür |
| S13 | `NullSync`/`LocalSocial` | tüm çağrılar `unsupported`/boş; uygulama tam oynanır |

### 3.8 Performans ve bellek testleri

Sentetik adalar (`tools/synth-island`): 100 / 500 / 1.000 / 5.000 / 10.000 mantıksal nesne; dağılım profilleri: `uniform`, `dense` (tek parselde yığın), `creations` (çoğu pişmiş yaratım), `lights` (gece ışık bütçesi), `npc` (8 NPC + 3 hayvan).

| Test | Ölçüm | Kırılma |
|---|---|---|
| Kare süresi | p50/p95/p99 kare süresi, kare başına JS süresi; sabit kamera yolu (yakın, orta, genel bakış, hızlı kaydırma) | plan §7.6 bütçesi (cihazda); CI'da taban çizgisine göre > %10 gerileme |
| Çizim çağrısı / üçgen | motor sayaçları | bütçe aşımı |
| Bellek tepe | süreç belleği (cihaz), JS yığını + GPU kaynak sayaçları (CI) | bütçe aşımı |
| Sızıntı | 30 dk bot: mod gir-çık, yerleştir-kaldır, editör aç-kapa, foto modu, ziyaret gir-çık döngüsü; her döngü sonunda zorlanmış çöp toplama | yığın eğimi > `LEAK_SLOPE_MAX`; kaldırılmamış mesh/doku/dinleyici sayısı artışı |
| Tahsis | `@hot` fonksiyonlarda kare başına tahsis | > 0 (örneklemeli profil) |
| GC duraksaması | 5 dk oynanışta en uzun duraksama | > `GC_PAUSE_MAX_MS` |
| Soğuk açılış | süreç başlangıcından oynanabilir adaya | plan §7.6 |
| Pişirme | 40/80/150 parça yaratım pişirme süresi (worker) | > `BAKE_MAX_MS`; ana iş parçacığı bloklaması > 4 ms |
| Chunk yeniden birleştirme | yoğun parselde tek nesne taşıma | kare atlaması > 1 kare |
| Artımlı destek doğrulama | 150 parça, tek parça silme | > 1 ms |
| Yol bulma | 48x48 ızgara, en kötü yol | > `PATH_MAX_MS` (worker) |
| Kayıt | 5.000 nesne yaz/yükle | docs/39 bütçesi |
| Isınma | 20 dk sürekli oynanış (cihaz) | kalite düşürme devreye girer; FPS < 30'a düşmez (min cihaz) |
| Düşük bellek simülasyonu | `onMemoryWarning` enjeksiyonu | önbellekler boşalır; çökme yok; oyun sürer |
| 10.000 nesne | 2.0 hedefi; 1.0'da yalnızca "çökmemeli, yüklenmeli" | çökme |

G1 spike ölçütü ayrı koşudur: 3.000 nesne + 10 pişmiş yaratım + 8 iskeletli karakter, min cihaz, >= 30 fps, < 450 MB, 20 dk bellek artışı yok, açılış <= 5 sn.

### 3.9 Yerleştirme ve plan testleri

Yerleştirme:

| # | Test |
|---|---|
| L01 | Her nesne x her desteklenen dönüş adımı: boş zeminde `VALID`, ayak izi ve çarpışma dönüşle tutarlı (QA botu) |
| L02 | Her ölçeklenebilir nesne uç değerlerde: ayak izi/çarpışma yeniden hesabı, tavan/taban kıstırma |
| L03 | Çakışma matrisi: her `overlapClass` çifti için izinli/yasak ve %40 hacim sınırı |
| L04 | Parsel sınırı: nesnenin 1 U dışarı taşması `OUTSIDE_ISLAND` |
| L05 | Kapı kapatma: her bina için kapı önüne nesne -> `BLOCKED` |
| L06 | Yüzey üstü: masaya vazo; masa taşınınca vazo birlikte gelir; masa silinince vazo için tanımlı davranış |
| L07 | Arazi: eğimli/farklı seviyeli hücrelere bina -> "düzle" önerisi; rampa kuralı |
| L08 | Çizgi-sürükle: çit/yol köşe, T, artı birleşimleri |
| L09 | Çoklu seçim taşıma: 20 nesne, biri geçersizse hepsi geçersiz; tek undo |
| L10 | Gruplu yapının silinmesi: onay, kutuya gitme, geri getirme bayt-eşit |
| L11 | Yerleştirme sırasında arka plana geçiş / cihaz döndürme (tablet): hayalet iptal, durum temiz |
| L12 | Aynı karede iki komut (çift dokunma): ikincisi tutarlı biçimde reddedilir ya da sıraya girer |
| L13 | Snap kapalıyken serbest konum yine tamsayı alt-ızgarada |
| L14 | Detay Puanı %90 uyarısı ve %100 reddi |
| L15 | Tek dokunuş düzeltmeler: "yere indir", "en yakın geçerli konum", "destek ekle" sonucu `VALID` |

Destek/editör:

| # | Test |
|---|---|
| E01 | Her parça x her parça soket uyum tablosu: uyumlu çiftler takılır, uyumsuzlar takılmaz (QA botu) |
| E02 | Destek: köprü, konsol, zincir; kök silinince kopan bileşen mor hayalet; "Bitir" kapalı, taslak kaydı açık |
| E03 | `selfSupported` parçalar (balon, bulut) kök sayılır |
| E04 | Bütçe: 40/80/150 parça sınırı; 8 hareketli parça sınırı; boyut kutusu |
| E05 | Eş düzlemli yüz tespiti -> 1 U öteleme önerisi |
| E06 | Şekil tutamaçları: her tutamaç uç değerlerinde geçerli mesh; soketler güncellenir |
| E07 | Modül: iç içe 3 derinlik; modül değişince kullananlar güncellenir (isteğe bağlı); döngü reddi |
| E08 | Kolay Yapı: serbest konum/ölçek araçları görünmez; "yanlış" yapılamaz (her takma geçerli) |
| E09 | Aç ve değiştir: hazır nesne açılır, değiştirilir, ayrı yaratım olarak kaydedilir; özgün tanım etkilenmez |
| E10 | Pişirme: parça sayısı x materyal; iç yüzey ayıklama; pişmiş görüntü ile parça görüntüsü farkı eşik altında |
| E11 | Simetri/ayna/dizi araçları tek undo adımı |

Plan:

| # | Test |
|---|---|
| B01 | Her planı yükle (gömülü örnekler + altın arşiv + üretilmiş rastgele planlar) |
| B02 | Boyut: 150 parça planı 2–4 KB (hedef aralık) |
| B03 | Eski plan içe aktarma: her eski `formatVer` ve içerik sürümü; remap, miras mesh, yer tutucu sırası |
| B04 | Bozuk plan: kesik kod, yanlış özet, bütçe üstü, bilinmeyen kimlik, modül döngüsü, negatif/dev koordinat -> ret ya da kısmi yükle + rapor; çökme yok |
| B05 | Eksik tarif: liste doğru, kurulum engellenir, plan kaybolmaz |
| B06 | Kod/QR gidiş-dönüş: üret -> çöz bayt-eşit; QR okunabilirlik (hata düzeltme düzeyi) |
| B07 | Aynı planı iki kez kurmak: aynı `bakedHash`, instancing devrede |
| B08 | 200 plan yuvası dolu: nazik uyarı; kayıp yok |
| B09 | Ad/amblem: 24 grafem sınırı, yerel filtre, Çocuk Modunda kelime seçici |

### 3.10 Oturma (fit) testleri

`tools/fit-tester`. Amaç: hiçbir kıyafet/aksesuar kombinasyonu iç içe geçmez, havada durmaz (plan §3.5.1).

| Konu | Kural |
|---|---|
| Kombinasyon kapsaması | yuvalar arası **ikili (pairwise)** kapsama: her iki yuva için her parça çifti en az bir kombinasyonda birlikte; ayrıca "yüksek risk üçlüleri" (saç + şapka + gözlük, saç + kapüşon + küpe, ceket + çanta + sırt, kolye + ceket + sakal) tam çarpım |
| Pozlar | 20 anahtar poz: nötr, T, yürüme 2 uç, koşma 2 uç, oturma (bank, yer), eğilme, çömelme, el sallama, iki kol yukarı, uzanma, uyuma (yan, sırt), okuma, taşıma, zıplama tepe, dans 2 |
| Ölçüm | katman çiftleri arası en küçük işaretli mesafe (örneklenmiş yüzey noktaları + vekil analitik yüzeyi) |
| Hata: iç içe geçme | mesafe < 0 (üst katman alttakinin içinde) |
| Hata: havada | temas bekleyen bölgede mesafe > 2 alt-birim |
| Hata: görünmesi gereken kapandı | `needs` maskesindeki bölge görünürlüğü < eşik |
| Hata: ten sızıntısı | giysi altındaki maskelenmiş ten üçgeni çiziliyor |
| Çıktı | parça çifti x poz ısı tablosu; başarısızlar için 4 açılı görsel; her parça için temas sayfası (8 açı x 4 poz) |
| Artımlı | yeni parça: tüm mevcut parçalarla ikili + ilgili üçlüler (her itme); tam küme gecelik |
| Hayvan | her tür kendi vekili ve poz kümesiyle (8 poz) |
| NPC | tohumlu rastgele görünüm üreteci 1.000 örnek: 0 hata |
| Kapı | G6: 0 hata; dikey dilimde 30 parça ile; 1.0 DoD'da tüm parçalar |

### 3.11 Ekonomi testleri

| Test | İçerik | Ölçüt |
|---|---|---|
| Simülatör (`tools/econ-sim`) | 5 profil (yeni, gündelik 2x10 dk, aktif 3x30 dk, ödeyen, ödemeyen) x 180 gün Monte Carlo + uzun ufuk koşusu (aktif 730 gün, gündelik 1.825 gün; sürüm tavanları 25/28/32/36/40; `docs/24` §3.12) | AS eğrisi plan §3.2 tablosundan +/- %15 (bantları `docs/24` §3.4); aktif AS 40 ~2. yılda, gündelik 4–5. yılda; A1–A17 yeşil (G7) |
| Eşik eğrisi (birim) | `CP(n)` iki bölge: `50*n^1.8` (n <= 20), `50*n^1.8*1.10^(n-20)` (n > 20) | `docs/24` §3.3 tablosuyla bayt-eşit altın dosya; n = 20/21 sınırı |
| Yenilik çarpanı | AS 21+ aynı kaynak türünü tekrarlayan bot (aynı istek türü, aynı foto teması, benzer yaratım) | tekrar olayları taban CP'nin %20'sini verir; öğüten bot (`eniyileyici`) AS 21+ CP'sinin > %10'unu tekrardan alamaz (A17); zamanlayıcı/bekleme alanı 0 |
| AS 40 sonrası | AS 40'ı geçen bot | seviye artmaz; CP kilometre taşlarına akar; ödüller yalnızca kozmetik (`docs/63` §3.9) |
| Açılım aralığı | art arda iki anlamlı açılım arası süre | ilk 3 saatte ortanca 5–10 dk; hiçbir profilde "48 saat ilerleme yok" |
| Tek oturumda tüketme | sınırsız süre oynayan bot | ilk oturumda erişilen AS hedefin üstüne çıkmaz (8 saatte AS <= 15; emek/eşik freni çalışıyor) |
| Öğütme duvarı | tek bir açılım için gereken tekrar sayısı | hiçbir adım > `GRIND_MAX_ACTIONS` aynı eylem gerektirmez |
| Darboğaz | malzeme başına bekleyen talep | tek malzeme toplam beklemenin > %40'ı değil |
| Enflasyon | AS başına ortalama Sikke birikimi | artan eğri sınır içinde; valfler (Pazar, tema kaplamaları) çalışıyor |
| Arbitraj | al-sat, üret-sat döngüleri (doğrulayıcı V-E06 + dinamik test) | net pozitif döngü yok |
| Ödeyen / ödemeyen | iki profilin AS eğrisi | fark yok (para ile ilerleme satılmıyor); fark yalnızca kozmetik çeşitte |
| Depo tavanı | stoklama | tavan aşılamaz; taşan toplama resimli geri bildirimle reddedilir |
| İade | yerleştir/kaldır döngüsü | net sıfır (I14) |
| Başarım eşikleri | en yüksek sayaç | gündelik profilde <= 30 gün |
| Etkinlik | jeton kazanım/harcama, bitişte dönüşüm | gündelik profil etkinlik dükkânının ücretsiz setini bitirebiliyor |
| Formül altını | maliyet ve eşik tabloları | tablo değişirse test farkı gösterir (bilinçli değişiklik onayı) |

### 3.12 Satın alma testleri

Üç ortam: sahte `Iap` (CI, tüm durumlar betikli), StoreKit test yapılandırması / Xcode sandbox, Play Billing test hesapları ve lisans testçileri.

| # | Senaryo | Beklenen |
|---|---|---|
| IAP01 | Başarılı satın alma | yetki verilir, içerik açılır, `PurchaseRecord.owned` |
| IAP02 | Kullanıcı iptali | hiçbir değişiklik; hata mesajı yok |
| IAP03 | Bekleyen (Ask to Buy / Play bekleyen ödeme) | "işleniyor" durumu; onay gelince teslim; ret gelince temiz dönüş |
| IAP04 | Satın alma başarılı ama yanıt gecikti / uygulama kapandı | sonraki açılışta uzlaştırma; **tek** teslim |
| IAP05 | Çift dokunma | tek işlem |
| IAP06 | Geri yükleme (yeni kurulum, yeni cihaz) | tüm tüketilmeyen ürünler geri gelir |
| IAP07 | İade / iptal edilmiş işlem | `refundPolicy`: yerleştirilmiş eşyalar kalır, katalogdan yeni kopya kapanır |
| IAP08 | Aile paylaşımı | yetki aile üyesinde görünür (iOS) |
| IAP09 | Android 3 gün içinde acknowledge | her satın alma onaylanır; onaylanmamış işlem açılışta yakalanır |
| IAP10 | Çevrimdışı | mağaza açılmaz, sakin bilgi; sahip olunan içerik önbellekten erişilebilir |
| IAP11 | Ebeveyn kapısı | kapı geçilmeden mağaza işlemi başlatılamaz; kapı her zaman zorunlu (gevşetilemez) |
| IAP12 | Aylık harcama sınırı | sınır aşımında satın alma başlatılmaz |
| IAP13 | Ürün mağazada yok / fiyat okunamadı | ürün gizlenir, çökme yok |
| IAP14 | Mağaza hesabı değişti | yetkiler yeniden okunur |
| IAP15 | Kurucu Paketi tek seferlik | ikinci kez satın alınamaz |
| IAP16 | Satın alınan içeriğin kayıtla ilişkisi | dışa aktarmada yetki yok; içe aktaran cihazda mağazadan okunur |

### 3.13 Çevrimdışı testleri

| # | Test | Ölçüt |
|---|---|---|
| O01 | Uçak modunda baştan sona oynanış (ilk 60 dk botu + kaos botu, ağ tamamen kapalı) | satın alma hariç her şey çalışır (DoD) |
| O02 | Ağ izleme: cihaz vekil sunucu arkasında 30 dk oynanış | mağaza faturalandırma uçları dışında **0 istek** (DoD: cihazdan dışarı veri çıkmıyor) |
| O03 | Ağ git-gel (1 sn aralıkla aç/kapa) | takılma, hata penceresi yok |
| O04 | Çevrimdışı ziyaret | gömülü örnek adalar ve içe aktarılan dosya gezilir; çevrim içi ziyaret girişi görünmez |
| O05 | Uçak modunda etkinlik bitişi | cihaz tarihine göre kapanır; jeton dönüşümü yapılır |
| O06 | Saat geri/ileri alma | kayıt bozulmaz; yalnızca etkinlik penceresi etkilenir; oynanış kazancı yok |
| O07 | Saat dilimi değişimi, yaz saati | etkinlik penceresi tutarlı (gün sınırı yerel tarih) |
| O08 | İlk açılış ağsız | tüm çekirdek içerik uygulama içinde; öğretici tamamlanır |
| O09 | 1.5 bayrakları açık + ağ yok (sahte sunucu kapalı) | yerelde devam, sakin gösterge, sessiz yeniden deneme |

### 3.14 Cihaz testleri

Otomatik kısım: betikli kamera yolu + bot oynanışı gerçek cihazda (geliştirici derlemesi, USB üzerinden başlatma), ölçüm dosyası cihazdan çekilir. Matris, kontrol listeleri ve sıklık docs/50 §3.2 ve §3.4'te. Bu dosyadaki ölçütler: plan §7.6 bütçeleri her katmanda; desteklenmeyen cihazda net mesaj; yetenek denetimi (WebGPU yoksa WebGL2, o da yoksa mesaj).

Yaşam döngüsü senaryoları (cihazda betikli): arka plan/ön plan 50 tekrar, bağlam kaybı kurtarma, telefon araması/bildirim perdesi, bölünmüş ekran (Android), cihaz döndürme (tablet; telefonda kilitli), düşük pil / pil tasarrufu, termal kısma, işletim sistemi bellek uyarısı, uygulama güncellemesi üzerine açılış, dil/yazı boyutu sistem ayarı değişimi.

### 3.15 Erişilebilirlik testleri

| # | Test | Yöntem |
|---|---|---|
| A01 | Dokunma hedefi >= 48 dp, çekirdek >= 64 dp, aralık >= 8 dp | yerleşim taraması (otomatik) |
| A02 | Metin ölçeği %85–%150 taşmasız | yerleşim taraması |
| A03 | Renk körü güvenliği: durum yalnızca renkle anlatılmıyor | 3 tür simülasyon filtresiyle görsel regresyon + "renksiz" derlemede U03 akışı |
| A04 | Karşıtlık: metin ve ikon/zemin oranı (yüksek karşıtlıkta daha yüksek eşik) | otomatik renk ölçümü |
| A05 | Azaltılmış hareket: kamera ataleti, esneme, parçacık kapalı | bayrak açıkken animasyon süre ölçümü |
| A06 | Azaltılmış efekt: parçacık, vinyet, tilt-shift kapalı | sayaç |
| A07 | Titreşim ayarı 0/1/2; her desen ayrı | sahte `Haptics` çağrı kaydı |
| A08 | 7 ses kaydırıcısı bağımsız | ses motoru kazanç okuması |
| A09 | Ekran okuyucu etiketleri (menüler) | DOM erişilebilirlik ağacı denetimi: her etkileşimli öğenin adı var; oyun dünyası bilinçli olarak kapsam dışı |
| A10 | Her iki parmak jestinin tek parmak/düğme karşılığı | yalnızca tek dokunuşla ilk 60 dk botu (UI düzeyi) |
| A11 | Basılı tutma alternatifi (dokun-aç) | akış testi |
| A12 | Sol/sağ el düzeni | yerleşim taraması her iki düzende |
| A13 | Sistem yazı boyutu ve koyu mod | iki ayarla görsel duman |
| A14 | Yanıp sönme | hiçbir öğe saniyede 3'ten fazla yanıp sönmez (animasyon tanımı taraması) |
| A15 | "Dokun-al, dokun-bırak" sürükleme alternatifi | akış testi |

### 3.16 Yerelleştirme ve metinsiz derleme testleri

| # | Test |
|---|---|
| Y01 | Dil paketi doğrulayıcı: eksik/fazla anahtar, yer tutucu uyuşmazlığı, ICU sözdizimi, azami uzunluk, yazı tipinde eksik glif |
| Y02 | Ham metin lint'i: `ui` ve `core`'da gömülü metin yok |
| Y03 | Yerleşim taraması 5 paketle (3.5) |
| Y04 | Çalışırken dil değişimi: yeniden başlatma yok, tüm açık ekranlar güncellenir |
| Y05 | **Yeni dil klasörü testi:** CI'da geçici `locales/xx` (tr kopyası + farklı yapılandırma) eklenir; kod değişmeden oyun o dilde açılır (DoD) |
| Y06 | Türkçe harf kuralları: `i/İ`, `ı/I` büyük/küçük; arama normalizasyonu; sıralama |
| Y07 | Çoğul ve sayı/tarih biçimi `Intl` ile; `pseudo-rtl`'de yön ve aynalama |
| Y08 | `pseudo-cjk`: satır yüksekliği, satır kırma (`Intl.Segmenter`), yazı tipi alt kümesi yükleme |
| Y09 | Ad girişinde grafem sayımı; IME bileşimi sırasında erken doğrulama yok |
| Y10 | 3B dünyadaki yazılar (plaka, tabela) aynı metin motorundan; taşma yok |
| Y11 | Mağaza ekran görüntüsü otomasyonu dil paketinden üretilir |

Metinsiz derleme (`empty` dil paketi: tüm anahtarlar boş dize):

| # | Test | Ölçüt |
|---|---|---|
| M01 | UI düzeyi ilk 60 dk botu `empty` paketle | tamamlanır; bot yalnızca ikon/konum/durum sınıfıyla ilerler, metne bakmaz |
| M02 | Temel akışlar U01–U07, U13 `empty` paketle | tamamlanır |
| M03 | Yazıya bağımlılık taraması | `empty` pakette görünür içeriği **yalnızca** metinden oluşan etkileşimli öğe = hata (ebeveyn alanı istisna listesi hariç) |
| M04 | Miktar gösterimi | 1–5 arası nokta dizisi, üstü çubuk/kavanoz; rakamsız anlaşılır (görsel regresyon) |
| M05 | Hata/ret geri bildirimi | her ret nedeninin piktogramı ve sesi var (ret kodu -> piktogram eşleme tablosu tamlık testi) |
| M06 | İnsan testi | 1 yetişkin + çocuk oynatma testleri `empty` derlemeyle (docs/50 §3.5); yazıya bağımlı kalan her ekran hata kaydı |

### 3.17 İkon testleri

| # | Test | Ölçüt |
|---|---|---|
| IK01 | Yasak karakter taraması | kaynak, içerik, dil paketleri, ikon reçetelerinde emoji/sembol Unicode aralığından 0 karakter |
| IK02 | Okunabilirlik render'ı | her ikon 24/32/48/64 px; 24 px'te en küçük ayrıntı >= 2 px |
| IK03 | Silüet testi | tek renk dolguda ikon, kümedeki diğer silüetlerle karışmıyor (en yakın komşu benzerliği eşik altında) |
| IK04 | Ayırt edilebilirlik matrisi | her ikon çifti benzerlik skoru < `ICON_SIM_MAX` (yapısal benzerlik, 32 px) |
| IK05 | Renk körü simülasyonu (3 tür) | matris eşiği üç simülasyonda da tutuyor |
| IK06 | Açık/koyu zemin | karşıtlık eşiği iki zeminde |
| IK07 | İkon sözlüğü tutarlılığı | bir kavram tek ikon; bir ikon tek kavram; UI'da sözlük dışı ikon yok |
| IK08 | Animasyon | eylem ikonu dokununca eylemi canlandırır; süre 0,2–0,6 sn; azaltılmış harekette durağan |
| IK09 | Nesne ikonu = model | küçük resim ile oyun içi render aynı reçete özetinden; eski küçük resim yok |
| IK10 | Durum piktogramları | 10 yerleşim durumu + inşa/hazır/yeni/kilitli/eksik; her biri döngülü ve ayırt edilebilir |
| IK11 | Harf/rakam içermeme | ikon reçetelerinde metin ilkeli yok (statik) |
| IK12 | Çocuk tanıma testi | insanlı; 4–6 yaş 5 çocuktan >= 4'ü doğru (docs/50 §3.5); sonuç ikon sözlüğüne (`docs/35` §3.14) işlenir, geçemeyen ikon "yeniden tasarım" durumuna alınır ve sürüm adayını bloklar |

### 3.18 Çocuk oynatma testlerinin otomasyona bağlanması

Protokol docs/50 §3.5'te. Bu dosyadaki kural: oynatma testinde gözlenen her takılma bir **otomatik regresyon** adayına çevrilir (ör. "ikon X anlaşılmadı" -> IK12 kaydı; "düğme çok küçük" -> yerleşim taraması eşiği; "yanlışlıkla sildi" -> kaza önleme akış testi). Oturum kayıtlarından çıkan dokunuş dizileri (kişisel veri içermeyen, yalnızca koordinat ve zaman) jest makinesi test fikstürü olarak saklanır.

### 3.19 Kenar senaryoları kataloğu

Her senaryo: otomatik test kimliği + beklenen davranış. Brifin 70. bölümündeki 12 senaryo (K01–K12), plandaki ekler (K13–K18) ve bu dokümanın ekleri (K19+).

| # | Senaryo | Beklenen davranış | Tür |
|---|---|---|---|
| K01 | Oyuncunun 1 milyon nesnesi var (kayıt) | yükleyici `OBJECTS_HARD_MAX` ile reddeder; bellek tepe sınırlı; önceki anlık görüntü/kurtarma ekranı; çökme yok | kayıt |
| K02 | Kayıt sırasında bağlantı kopması | 1.0: yerel kayıt ağa bağlı değil, etkisiz. 1.5: yerel yazma tamam, yükleme yeniden denenir | senkron |
| K03 | İnşa/yükseltme animasyonu sırasında uygulama kapanması | komut animasyondan **önce** uygulanmış ve günlüğe yazılmıştır; açılışta bina yeni seviyede, animasyon yeniden oynatılmaz | bütünleşik |
| K04 | Yerleştirme sırasında cihaz döndürme (tablet) | hayalet korunur ya da temiz iptal; duruma yarım yazım yok; telefonda yön kilitli | cihaz |
| K05 | Gruplu yapının silinmesi | onay (>= 10 parça); tek işlem; Geri Dönüşüm Kutusu; tek undo; geri getirme bayt-eşit | yerleştirme |
| K06 | Eski plan içe aktarma | remap -> miras mesh -> yer tutucu; sessiz silme yok; eksik tarif listesi | plan |
| K07 | Çevrimdışıyken başka ada ziyareti | yalnızca gömülü/içe aktarılan adalar; çevrim içi giriş görünmez ya da sakin "bağlantı yok" | çevrimdışı |
| K08 | Eski uygulama sürümü (yeni kayıt / yeni içerik) | yazma yok, güncelle kartı; paket `minAppBuild` tutmuyorsa yüklenmez | kayıt |
| K09 | Yetersiz depolama | docs/39 §3.9 kademeleri; kalıcı ikon; veri kaybı yok | kayıt |
| K10 | Cihaz düşük bellek kipine giriyor | önbellek boşalt, kalite düşür, çökme yok; arka planda öldürülürse günlükten kurtarma | performans |
| K11 | Satın alma başarılı, yanıt gecikmiş | "işleniyor"; açılışta uzlaştırma; tek teslim | satın alma |
| K12 | Bulut kaydı yerel kayıtla çatışıyor | otomatik birleştirme yok; iki kart; oyuncu seçer; seçilmeyen 30 gün yedekte | senkron |
| K13 | Yaratım düzenlerken uygulama kapanması | taslak günlükten geri gelir; "Bitir" durumu korunur; geri al yığınının son 20 adımı | kayıt |
| K14 | Saat geri alma | oynanış kazancı yok; kayıt sağlam; Geri Dönüşüm Kutusu süresi kısalmaz | çevrimdışı |
| K15 | Uçak modunda etkinlik bitişi | yerel tarihle kapanır; jeton dönüşür; eşyalar Anı Dükkânı'nda | çevrimdışı |
| K16 | Kayıt sırasında süreç öldürme (her adım) | tutarlı durum; kayıp <= 1 sn'lik önemsiz komut | kayıt |
| K17 | Bozuk bayt | sınıflandırma + geri düşüş | kayıt |
| K18 | İki cihaz çatışması, eski <-> yeni sürüm | K12 + K08 birlikte: daha yeni sürümün kaydı seçilemez, önce güncelle | senkron |
| K19 | Adadaki bir yaratımın kaynağı silinmek isteniyor | ret ya da kullananlarla birlikte kutuya; yetim nesne oluşmaz | yerleştirme |
| K20 | Modül döngüsü içeren plan | ret | plan |
| K21 | Detay Puanı tavanındayken içe aktarılan ada | içe aktarma bütçe denetimi; mevcut ada bozulmaz | kayıt |
| K22 | Tüm parseller dolu, bina yükseltmesi ayak izini büyütüyor | yükseltme önizlemesi çakışmayı gösterir; "taşı" önerisi; malzeme harcanmaz | yerleştirme |
| K23 | Parsel açılırken üstündeki keşif işareti ve etkinlik geçici dekoru | keşif verilir; geçici dekor yerleşimi engellemez | bütünleşik |
| K24 | Etkinlik geçici dekoru oyuncu nesnesinin üstünde bitiyor | geçici dekor kalkar; oyuncu nesnesi yerinde; boşluk kalmaz/desteksiz kalmaz | bütünleşik |
| K25 | Depo tavanı doluyken ödül | taşan kısım için resimli bilgi; ödül kaybolmaz (bekleyen ödül kutusu) | ekonomi |
| K26 | Çok hızlı art arda dokunuş (çocuk "ekrana vurma") | çift satın alma, çift yükseltme, çift silme olmaz; onay pencereleri ilk `TAP_GUARD_MS` içinde dokunuşu yutmaz ama yıkıcı düğmeleri etkinleştirmez | UI |
| K27 | 5+ parmak / avuç içi dokunuşu | jest makinesi kamera jestine düşer; nesne taşınmaz | UI |
| K28 | Sürüklerken parmağın ekran dışına çıkması / sistem hareketi (ana ekran çubuğu) | jest iptali; nesne eski yerinde | UI |
| K29 | WebGL/WebGPU bağlam kaybı | sahne durumdan yeniden kurulur; durum etkilenmez | cihaz |
| K30 | Worker çökmesi (pişirme ortasında) | yeniden başlat, bir kez yeniden dene; ikinci hatada yaratım taslak kalır, oyuncuya resimli bilgi | bütünleşik |
| K31 | İçerik paketi dosyası bozuk | yer tutucu; oyun açılır; tanılama | içerik |
| K32 | Kaldırılmış (deprecated) parça içeren eski kayıt | remap/miras; "miras parça" etiketi | kayıt |
| K33 | Ad alanına uzun/karışık betik/yalnızca boşluk/görünmez karakter | grafem sınırı, kırpma, boş ad yerine amblem | UI |
| K34 | Resim Tahtası'nda yarım çizim + arka plan | taslak korunur | kayıt |
| K35 | 8'den fazla hareketli parça takma girişimi | ret + resimli neden | editör |
| K36 | Genel bakışta 36 parsel + gece + yağmur + 8 NPC | bütçe içinde (en kötü sahne ölçümü) | performans |
| K37 | Metin ölçeği %150 + `pseudo-long` + 320x568 | taşma yok | yerleşim |
| K38 | İlk açılışta depolama izni/alanı yok | net mesaj; öğretici başlamaz ya da bellekte başlar ve uyarı kalır | kayıt |
| K39 | Yedekten geri yükleme sonrası eski cihazda da oynanıyor | iki ayrışmış kayıt; 1.0'da bilgi; 1.5'te çatışma ekranı | senkron |
| K40 | Uygulama güncellemesi + bekleyen günlük | komut uyum tablosu ya da günlük atlama + tanılama; anlık görüntü sağlam | kayıt |
| K41 | Aynı plan kodu iki kez içe aktarma | özet eşleşir; "zaten var" bilgisi; kopya isteğe bağlı | plan |
| K42 | Varsayılan durumda (Çocuk Modu) ebeveyn alanına giriş denemeleri (rastgele dokunuş) | kapı geçilemez; soru değişir; art arda 3 hatalı denemede 30 sn güvenlik gecikmesi (K15 muafiyeti, oyun zamanlayıcısı sayılmaz) | UI |
| K43 | Foto modunda paylaşım iptali / paylaşım hedefi hata veriyor | geçici dosya silinir; oyun durumu etkilenmez | UI |
| K44 | Geri alma sırasında ters komut geçersiz | yığın korunur, resimli bilgi | bütünleşik |
| K45 | İçe aktarılan `.minik` başka içerik sürümünden ve eksik pakette | yer tutucu + liste; ret değil | kayıt |

### 3.20 Test -> kapı eşlemesi

| Kapı | Yeşil olması gereken testler |
|---|---|
| G1 | 3.8 spike ölçümü (cihaz) |
| G2 | 3.2, 3.3, 3.6 (öldürme testleri), 3.17 ikon kapıları (ilk 40 ikon), geometri kiti birim testleri |
| G3 | 3.5 jest listesi %100; 3.8 orta cihazda 60 fps |
| G4 | 3.9 L01–L15; QA botu "her nesne x her dönüş" |
| G5 | 3.9 E01–E11, B01–B09; oynatma testleri (docs/50) |
| G6 | 3.10 0 hata |
| G7 | 3.11 simülatör +/- %15 (180 gün + uzun ufuk koşusu) |
| G8 | dikey dilim: 3.4 ilk 30 dk botu, M01–M06, oturma 0 hata, min cihaz 30 fps, 0 veri kaybı |
| G9 | içerik doğrulayıcı 0 hata; bütçe testleri |
| G10 | 3.12 tamamı; içe aktarma testleri; O01; 3.7 sözleşme |
| G11 | 3.8 tüm katmanlarda; 3.5 yerleşim taraması 0 bulgu; 3.15, 3.16 |
| G12 | tüm kümeler + docs/50 çıkış ölçütleri |
| G14 | 3.7 gerçek backend'de |

## 4. Veri

Test verisi ve üreteçler `packages/testkit` altındadır; şemalar docs/47.

Bot betiği adımı (örnek):

```json
{ "script": "first60", "locale": "empty", "seed": 1207,
  "steps": [
    { "do": "tapBottle" }, { "do": "walkTo", "target": "shore" },
    { "do": "customize", "slots": ["hair", "top"] },
    { "do": "build", "building": "bld.home.house_01" },
    { "expect": { "as_gte": 1, "has": ["bld.home.house_01"] }, "withinPlayMs": 300000 }
  ] }
```

Yerleşim taraması bulgusu:

```json
{ "screen": "build.catalog", "viewport": "320x568", "locale": "pseudo-long", "textScale": 150,
  "rule": "overflow_x", "selector": "[data-ui=cat-chip-3]", "overflowPx": 14 }
```

Performans ölçüm kaydı:

```json
{ "island": "synth-5000-dense", "device": "min-android", "build": 142, "path": "overview",
  "fps_p50": 31, "frame_ms_p95": 38, "js_ms_p95": 7.4, "draw_calls": 112, "tris": 141000,
  "mem_mb_peak": 431, "gc_pause_ms_max": 22 }
```

Oturma testi bulgusu:

```json
{ "pair": ["cpart.hat.straw_01", "cpart.hair.long_03"], "pose": "bend", "kind": "intersect",
  "minDistSubU": -1, "region": "headTop", "sheet": "fit/hat_straw_01__hair_long_03.png" }
```

## 5. Hata durumları

| Durum | Neden | Önleme | Tespit | Kurtarma |
|---|---|---|---|---|
| Kararsız (flaky) test | zamanlama, sıra bağımlılığı, gerçek saat | sahte saat, sabit tohum, yalıtılmış durum | aynı derlemede yeniden koşuda farklı sonuç | test karantinaya alınmaz; 24 saat içinde düzeltilir ya da kök neden ADR'si; 3 kararsızlık = test yeniden yazılır |
| Görsel regresyon yalancı alarmı | GPU/sürücü farkı, kenar yumuşatma | yazılım çizimi, sabit görüntü alanı, eşik | piksel farkı | referans yalnızca gözle onayla güncellenir |
| CI süresinin şişmesi | test sayısı artışı | hızlı/gecelik ayrımı, paket önbelleği | süre ölçümü | yavaş testler geceliğe; hızlı kümede süre bütçesi kapısı |
| Özellik testi karşı örneği yeniden üretilemiyor | tohum kaydedilmedi | tohum ve küçültülmüş örnek her hatada çıktıya yazılır | — | `regressions/` altına sabit test |
| Performans ölçümünde gürültü | CI makinesi yükü | 5 koşu ortancası, taban çizgisi aynı makinede | sapma | eşik %10; kesin karar cihaz ölçümüyle |
| Bot içerik değişiminde kırılıyor | betik kimliğe bağlı | niyet düzeyi betik, bot ön koşulu kendisi çözer | bot hatası | içerik hatasıysa içerik düzeltilir (bot doğru alarm verdi) |
| Altın dosya bilinçli değişti | biçim/içerik güncellemesi | — | altın farkı | yeni altın + migration + ADR; eski altın arşivde kalır |
| Sahte sunucu gerçeğinden ayrışıyor | 1.5'te davranış farkı | sözleşme testleri iki uygulamada | G14 | sözleşme güncellenir, ikisi de geçmeli |
| Cihaz testi otomasyonu kopuyor | OS güncellemesi, USB | elle kontrol listesi yedeği | koşu hatası | docs/50 elle adımlar |
| Test derlemesi kancası üretime sızıyor | yapılandırma hatası | derleme zamanı bayrağı + paket taraması | sürüm adayı taraması (`__minik` yok) | yayın engellenir |

## 6. Test ve kabul ölçütleri

Bu dosyanın kendi kabulü:

- Plan §9'daki her madde ve brifin 70. bölümündeki 15 test türü ile 12 kenar senaryosu bu dosyada bir test kimliğine bağlıdır (§3.1 ve §3.19 tabloları).
- Her test kimliği (`U`, `L`, `E`, `B`, `S`, `IAP`, `O`, `A`, `Y`, `M`, `IK`, `K`, `I`) kod tabanında aynı kimlikle etiketli en az bir teste karşılık gelir; eşleme betiği eksik kimliği raporlar (CI).
- 1.0 DoD ile ilişki: çekirdek kapsam >= %85; özellik testleri yeşil; kayıt öldürme/bozma %100; yerleşim taraması 0 taşma; metinsiz derleme geçiyor; ikon kapıları yeşil; oturma 0 hata; ekonomi 5 profil hedefte; satın alma kenarları yeşil; O01 ve O02 yeşil; 5.000 nesne min cihaz 30 fps.
- Hızlı CI kümesi <= 15 dk (docs/46).
- Kararsız test oranı: son 100 koşuda < %1.

## 7. Bağımlılıklar

docs/50 (QA süreci, cihaz matrisi, botların işletimi, oynatma testleri), docs/51 (sentetik ada üretici, arıza enjektörü, doğrulayıcı araçlar), docs/39 (kayıt testleri), docs/46 (CI hattı, lint), docs/47 (şemalar, üreteçlerin tabanı), docs/48 (içerik doğrulayıcı, QA botu girdisi), docs/24 (ekonomi hedefleri), docs/37–38 (bütçeler), docs/44 (erişilebilirlik gereksinimleri), docs/45 (dil paketleri), docs/12–13 (oturma), docs/14–15 (yerleştirme kuralları), docs/61–62 (ilk 60 dk, ilk 7 gün).

Planla çelişki/boşluklar (G0 durumu):

| # | Konu | Çözüm |
|---|---|---|
| 1 | Plan §9 yerleşim taraması "6 ekran boyutu" der, boyutları vermez | 6 boyut §3.5'te tanımlandı |
| 2 | G5 sosyal adımı | G0'da kapatıldı: plan G5 = örnek ada gezisi + plan kodu; arkadaş ziyareti ve tepkiler 1.5. 7 oturum botu yalnızca çevrimdışı kapsamı sınar |
| 3 | "Vay!" anı sayısı | G0'da kapatıldı: plan §3.15 başlığı "21 Vay! anı" (15, 20, 21 numaralılar 1.1+/1.5+/2.0); test etkilenmez |
| 4 | "Oyunda 0 zamanlayıcı" DoD maddesinin ölçümü | statik alan adı taraması + bot oynanışında bekleme durumu olmaması + UI'da sayaç bileşeni bulunmaması; G0'da kapatıldı: İnci 3 dk geri al penceresi ve ebeveyn kapısı 30 sn bekleme güvenlik gecikmesidir, bu ölçümde muaf |
| 5 | "Cihazdan dışarı veri çıkmıyor" ölçümü | O02 vekil sunucu testi |
| 6 | Oturma testindeki "20 anahtar poz" listesi planda yok | §3.10'da listelendi (docs/36 ile uyumlanmalı) |
| 7 | İlk 60 dk botu metinsiz derlemede neye bakarak ilerler | UI düzeyinde `data-ui` kimlikleri ve durum sınıfları; metin eşleşmesi yasak |

## 8. Yeni sabitler (öneri)

| Ad | Değer | Açıklama |
|---|---|---|
| Kapsam hedefleri | core satır %85 (plan), dal %75; kritik alt dizinler %95; geo %80 | — |
| `PBT_RUNS_FAST` / `PBT_RUNS_NIGHTLY` | 200 / 20.000 | değişmez başına koşu |
| `PBT_SEQ_FAST` / `PBT_SEQ_NIGHTLY` | 60 / 400 | komut dizisi uzunluğu |
| Yerleşim taraması boyutları | 320x568, 360x640, 390x844, 430x932, 768x1024, 1024x768 | 6 ekran |
| `VISUAL_DIFF_MAX_PCT` | %0,5 | görsel regresyon eşiği |
| `LEAK_SLOPE_MAX` | 1 MB / 10 dk | sızıntı testi eğim tavanı |
| `GC_PAUSE_MAX_MS` | 33 (min cihaz), 16 (orta) | tek duraksama tavanı |
| `BAKE_MAX_MS` | 150 parça için 1.500 (min cihaz, worker) | pişirme süresi |
| `PATH_MAX_MS` | 20 | en kötü yol (worker) |
| `GRIND_MAX_ACTIONS` | 30 | tek açılım için aynı eylem tekrar tavanı; simülatörle doğrulanır |
| `ICON_SIM_MAX` | 0,80 | ikon çifti yapısal benzerlik tavanı |
| `TAP_GUARD_MS` | 400 | yıkıcı onay düğmesinin etkinleşme gecikmesi |
| `FIT_POSES` | 20 (karakter), 8 (hayvan) | anahtar poz sayısı |
| `FIT_NPC_SAMPLES` | 1.000 | tohumlu NPC görünüm örneği |
| Kararsız test tavanı | < %1 (son 100 koşu) | — |
| Test kimliği önekleri | U, L, E, B, S, IAP, O, A, Y, M, IK, K, I | kod-doküman eşlemesi |
