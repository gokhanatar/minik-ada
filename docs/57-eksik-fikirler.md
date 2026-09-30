# 57 — Brifte Olmayan Maddeler (Eksik Fikirler)

> Kapsam: 1.0 | 1.1–1.2 | çevrim içi (1.5+) | 2.0 ve uzun vade — her maddenin aşaması kendi satırında.

## 1. Amaç ve ilkeler

- Brifin 105. bölümü, brifte açıkça geçmeyen en az 100 tasarım, teknik, UX, ekonomi, sosyal, performans, içerik, gelir, erişilebilirlik, güvenlik ve QA konusunun bulunmasını ve her biri için beş alanın yazılmasını ister: **(1) nedir, (2) neden önemli, (3) aşama, (4) teknik etki, (5) oyuncu etkisi.**
- Plan §13'teki 104 maddenin tamamı burada beş alanla açılmıştır; numaralar planla aynıdır (1–104).
- Planın sonradan kilitlenen kararlarıyla (K0 çevrimdışı 1.0, K15 zamanlayıcı yok, K14 4+, K12 sunucusuz) çelişen maddeler **güncellenmiştir**; değişiklikler §3.1'de tek tabloda listelenir.
- 105–120 arası maddeler bu dosyada eklenmiştir. Ölçüt: gerçek bir risk, fırsat ya da eksik sistem olmalı; sayıyı doldurmak için madde eklenmez.
- Aşama gösterimi: **sürüm** (1.0, 1.1, 1.2, 1.5, 1.6, 2.0, UV = uzun vade) + brifin sınıfı (**M** = MVP, **S** = MVP sonrası, **G** = gelecek). 1.0 = M; 1.1–1.6 = S; 2.0 ve UV = G.
- Bir madde başka dokümanın konusuysa burada yalnızca özetlenir ve o dokümana atıf verilir.

## 2. Kararlar

| Karar | Bu listedeki etkisi |
|---|---|
| K0, K12 | Sunucu gerektiren maddeler (41, 55, 57, 58, 65–69, 81, 84–89) 1.5 ya da sonrasına taşındı; 1.0'daki karşılıkları (arayüz, şema alanı, yerel sürüm) ayrıca yazıldı. |
| K14 | Yaş sorusu (81) 1.0'dan çıkarıldı; ebeveyn kapısı ve Çocuk Modu ile ilgili maddeler 1.0'a çekildi (21'in harcama sınırı, 78). |
| K15 | Zamanlayıcıya dayanan hiçbir madde yok; 48, zamanlayıcısız tasarımın kendi riskini ele alır. 20 (mola önerisi) bir oyun sayacı değildir. |
| K17 | 93 (Türkçe harf kuralları) 1.0; 94 (CJK/Arapça yazı tipi) altyapı olarak 1.0, gerçek paket dil eklenince. |
| K13, K19 | 101 (stil tutarlılık denetimi) 1.0'ın zorunlu kapısıdır; yeni maddeler 109–112 prosedürel üretimin yan etkilerini ele alır. |
| K20 | 3, 9, 10, 16 yaratıcılığı bedelsiz ve cezasız tutan maddelerdir; hiçbiri satılmaz. |

## 3. Kurallar ve akışlar

### 3.1 Plan kararlarıyla çelişen ve güncellenen maddeler

| # | Plan §13'teki hali | Çelişki | Güncel hali |
|---|---|---|---|
| 4 | Ada Günlüğü, S | Plan §3.16 7. günde "Ada Günlüğü ilk sayfa" der | 1.1 (S). 1.0'da 7. gün akışında karşılığı foto modu ve Defter'in yaratımlar sayfasıdır |
| 7, 8 | NPC tepkisi ve etkileşim noktası atama, S | Plan §4.11 "Yaşayan eser"i 1.0 listesinde sayar | 1.1 (S), özellik YR19. 1.0'da hazır nesnelerin etkileşim noktaları çalışır |
| 20 | Mola önerisi, Çocuk Modu, S | 1.0'da herkes Çocuk Modu korumasındadır | 1.1; herkes için, ebeveyn alanından kapatılabilir; sayaç göstermez |
| 21 | Ebeveyn paneli: süre, harcama, sosyal özet, S | Sosyal özet sunucu ister; harcama sınırı plan §3.9'da 1.0'dadır | Üçe bölündü: harcama sınırı 1.0; yerel süre özeti 1.1; sosyal özet 1.5 |
| 41 | Çevrimdışı/senkron durumu göstergesi, M | 1.0'da senkron yok | 1.0: yalnız **kayıt durumu** göstergesi; senkron göstergesi 1.5 |
| 55 | Manifest + fark indirme + hash, M | 1.0'da indirme yok | 1.0: manifest + hash (paketler uygulama içinde); fark indirme 1.5 |
| 57 | Uzaktan yapılandırma + bayrak + acil kapatma, M | 1.0'da sunucu yok | 1.0: yerel bayraklar (`flags.json`); uzaktan yapılandırma ve acil kapatma 1.5 |
| 58 | Zorunlu güncelleme / asgari sürüm kapısı, M | Uzaktan sürüm bilgisi yok | 1.0: yeni kaydı gören eski uygulama salt-okunur uyarı verir; içe aktarmada sürüm denetimi. Asgari sürüm kapısı 1.5 |
| 65 | Derin bağlantı, S | Ziyaret bağlantısı sunucu ister | 1.5 |
| 66, 67, 68 | Sunucu şeması geçişi, idempotent işlemler, maliyet bütçesi, M | 1.0'da sunucu yok | 1.5. 1.0'da yalnız hazırlık: ADR taslağı, komutlarda `opId`, sözleşme testleri |
| 69 | Yedekli bölge ve felaket kurtarma, S | - | 1.5 (G14 çıkış ölçütü) |
| 73 | Aile paylaşımı, S | Plan §9 satın alma testlerinde aile paylaşımını 1.0'da sayar | 1.0 (yalnızca iOS; Google Play uygulama içi ürünleri aile kitaplığına almaz) |
| 76 | Ücretsiz içerik oranı, S | 1.0'da 1 gömülü etkinlik var | 1.0'dan itibaren içerik doğrulayıcı kuralı |
| 77 | Enflasyon izleme panosu, S | Canlı veri yok | 1.0: simülatör çıktısı; canlı pano 1.5 (analitik açılırsa) |
| 78 | Harcama tavanı uyarısı, S | Plan §3.9 aylık harcama sınırı ayarını 1.0'da sayar | 1.0: aylık harcama sınırı; gelir dağılımı izleme 1.5 |
| 79 | Yetki önbelleği "süreli", M | 1.0 ürünleri tüketilmeyen | 1.0: önbellek süresiz, her açılışta mağazadan yenilenir; süreli önbellek yalnız üyelik (1.6) için |
| 81 | Yaş bandı toplama, M | K14: 1.0'da yaş sorulmaz | 1.5 (hesap akışında, ebeveyn tarafından) |
| 82 | Veri envanteri, M | 1.0'da cihazdan veri çıkmaz | 1.0: envanter neredeyse boş ama yazılı; 1.5'te genişler |
| 84–89 | UGC moderasyonu, şikâyet, kuyruk, brigading, bağlantı, tepki hız sınırı, S | - | Sürümleri netleştirildi: 86, 88, 89 = 1.5; 84, 85, 87 = 1.6 |
| 96 | Beta geri bildirim düğmesi, M | Ağ gönderimi yok | 1.0: düğme bir dosya üretir; ebeveyn kapısından sistem paylaşım sayfasıyla elle gönderilir |
| 100 | Oyun kapanırsa plan, G | Çevrimdışı mod zaten 1.0'ın kendisi | Garanti 1.0; kapanış süreci UV (`docs/55` §3.7) |
| 104 | Olay müdahale el kitabı, S | - | 1.0: yama süreci ve kayıt bozulması bölümü; sunucu bölümü 1.5 |

### 3.2 Tasarım (1–25)

| # | Madde | Nedir | Neden önemli | Aşama | Teknik etki | Oyuncu etkisi |
|---|---|---|---|---|---|---|
| 1 | Ada şekli kişiselleştirme | Sınırdaki herhangi bir komşu parsel açılabilir; ada uzun, L, halka biçimli olabilir | Özgünlüğün en ucuz kaynağı: aynı içerikle iki ada farklı görünür | 1.0 (M) | Ada sınırı dışbükey değil; kamera sınır kutusu, chunk listesi ve kıyı geçişleri keyfi parsel kümesine göre hesaplanır | "Adam başkasınınkine benzemiyor" |
| 2 | Kopya spam'ine azalan CP | Aynı nesnenin ilk yerleşimi tam CP, sonraki 3 kopya azalan, sonrası 0 | Optimizasyoncu oyuncunun 50 aynı bankla adayı çirkinleştirmesini önler | 1.0 (M) | CP hesabı nesne türü başına sayaç ister; simülatörde kural | Çeşitlilik ödüllenir; kopya yasak değildir, yalnız puan vermez |
| 3 | Kaldırmada %100 iade | Kaldırılan nesne malzemesinin tamamını geri verir | Yeniden düzenleme cezalandırılırsa oyuncu denemekten kaçınır | 1.0 (M) | Kaldırma komutu yerleştirmenin tam tersidir; çoğaltma döngüsü testi (H12) | Korkusuzca dene, boz, yeniden kur |
| 4 | Ada Günlüğü (güncellendi) | Adanın aynı açıdan zaman içinde otomatik çekilen fotoğraf arşivi; 1. gün ile 30. gün yan yana | Bağlılık ve paylaşım; oyun sonu için de değer | 1.1 (S) | Ekran dışı düşük çözünürlük render; disk kotası; kayıtta küçük resim dizini | "Buradan buraya geldim" duygusu |
| 5 | Sakla ile sil ayrımı | "Sakla" nesneyi envantere geri alır; "sil" Geri Dönüşüm Kutusu'na gönderir | Kaza önleme; iki ayrı niyet iki ayrı ikon | 1.0 (M) | İki komut; yaratımlar için saklama plan olarak | Yanlışlıkla kayıp yok |
| 6 | Yerleşim ön ayarları | Adanın 2 yedek düzen yuvası: mevcut yerleşimi kaydet, başka düzeni dene, geri dön | Büyük yeniden düzenleme cesareti | 1.1 (S) | Ada nesne listesinin anlık görüntüsü; malzeme muhasebesi yuva değişiminde tutarlı olmalı | "Kış düzenim" ve "yaz düzenim" |
| 7 | Misafir NPC'lerin yaratımlara tepkisi (güncellendi) | Sakinler oyuncunun yaratımının önünde durur, bakar, sevinir | Yaratımın değer görmesi; yeniden yaratma isteği | 1.1 (S) | NPC hedef seçiminde yaratım etiketi; tepki klipleri | Yaptığı şeyin fark edilmesi |
| 8 | Yaratımlara etkileşim noktası atama (güncellendi) | Yaratıma oturma, ışık ya da ses noktası eklenir; sakinler kullanır | Yaratım dekor olmaktan çıkar, işlev kazanır | 1.1 (S) | `interactionPoints` yaratım şemasına; yol bulma erişim denetimi; pişirmede ayrık tutma | Çocuğun yaptığı banka NPC oturur |
| 9 | Parça renk paleti kaydetme | Oyuncu seçtiği renk kümesini adlandırıp saklar | Tema tutarlılığı; hız | 1.0 (M) | Kayıtta palet listesi; küçük veri | Aynı renkleri her yaratımda bulma |
| 10 | Damlalık aracı | Bir nesneye dokunup rengini ya da parça türünü alır | Hız; "bunun aynısından" | 1.0 (M) | Seçim ışını + renk kanalı okuma | Menüde aramadan kopyalama |
| 11 | Bölge fırçası | Çiçek/ot gibi küçük bitkileri fırçayla serper | Yoğun dekoru tek tek koymak eziyet; ayrıca binlerce nesne yerine tek "serpme" kaydı | 1.1 (S) | Serpme = tohumlu prosedürel dağılım, tek nesne sayılır; instanced | Bir sürüklemede çiçek tarlası |
| 12 | Yol/çit için çizgi-sürükle | Başlangıç ve bitiş arası otomatik dizilim | Tek tek koymak eziyet | 1.0 (M) | Tek bileşik komut (tek geri al); hat boyunca doğrulama | Hızlı yol ve çit |
| 13 | Otomatik köşe birleşimi | Çit/duvar/yol komşusuna göre köşe, T, uç parçası seçer | Görsel bütünlük; elle köşe parçası aramama | 1.0 (M) | Komşuluk maskesine göre varyant seçimi; komşu değişince güncelleme | Düzgün görünen çitler |
| 14 | Su kenarı ve kıyı otomatik geçişleri | Zemin boyası ve su arasında otomatik kenar kalıpları | Arazi güzelliği; imkânsız geometri yok | 1.0 (M) | Marching-squares benzeri kalıp seti; chunk yeniden üretimi | Doğal görünen kıyı |
| 15 | Işık veren nesnelerin gece bütçesi | Gece yanan nesneler için ayrı bütçe | Gerçek ışık kaynağı mobilde pahalı; atmosfer ise değerli | 1.0 (M) | Emisif + leke ile sahte ışık; görünür ışık sayısı sınırı | Gece tek tek yanan ışıklar, takılmadan |
| 16 | İlham panosu | Örnek yaratımlar: bak, aç, değiştir | Boş sayfa korkusu | 1.0 (M) | Gömülü plan dosyaları; aç ve değiştir ile birlikte | "Böyle de olurmuş" |
| 17 | Eksik için "nereden bulunur" | Eksik malzeme ya da parçaya dokununca kamera kaynağına gider ya da açan şeyin resmi gösterilir | Takılmayı önler; okumadan anlaşılır | 1.0 (M) | İçerikte kaynak atfı; kamera odak komutu | Ne yapacağını bilme |
| 18 | Yarım proje hatırlatıcısı | Oyun açıldığında taslak yaratım ya da yarım bölge HUD'da küçük bir resimle görünür; bildirim değildir | Sağlıklı geri dönüş nedeni; zamanlayıcı ve bildirim olmadan | 1.0 (M) | Taslak listesi kayıtta; açılışta tek öneri | Kaldığı yerden devam |
| 19 | Oturum sonu doğal durak | Proje bitince kutlama ve sıradaki hedefin silüeti; "devam etmelisin" baskısı yok | Tükenmeyi önler; ebeveyn için de iyi bir bitiş noktası | 1.0 (M) | Görev sisteminden "sıradaki hedef" seçicisi | İyi hisle bırakma |
| 20 | Nazik mola önerisi (güncellendi) | Uzun kesintisiz oturumda karakter esner, oturur; resimli küçük öneri. Sayaç gösterilmez, oyun kilitlenmez | Çocuk sağlığı; ebeveyn güveni | 1.1 (S) | Oturum süresi yerel sayacı; ebeveyn alanında eşik ayarı | Zorlamayan hatırlatma |
| 21 | Ebeveyn alanı ve paneli (güncellendi) | 1.0: harcama sınırı, serbest metin izni, dışa paylaşım, dışa/içe aktarma. 1.1: yerel süre özeti. 1.5: sosyal özet, veri silme | Güven = kabul | 1.0 / 1.1 / 1.5 | Ebeveyn kapısı arkasında ayar ekranı; 1.5'te sunucu verisi | Ebeveyn kontrolü elinde tutar; çocuk HUD'ında görünmez |
| 22 | Çoklu kıyafet yuvası ve hızlı değiştir | Kayıtlı kıyafet kombinasyonları | Karakter özelleştirici oyuncu tipinin ana eylemi | 1.0 (M) | Kayıtta parça + renk listesi; tek mesh yeniden birleştirme | Tek dokunuşla kılık değiştirme |
| 23 | Bina kapı yönü ve erişim doğrulaması | Her binanın kapı hücresi vardır; kapatılırsa yerleştirme `BLOCKED` | NPC ve karakter binaya ulaşamazsa işlev bozulur | 1.0 (M) | Yerleştirme doğrulayıcısında erişilebilirlik sorgusu; artımlı yol denetimi | Kapıya gidemeyen figür piktogramıyla nedenini görme |
| 24 | Mevsim görünümü oyuncu seçimi | Mevsim görünümü cihaz tarihinden bağımsız seçilebilir (yarımküre, iklim farkı) | Kışı olmayan ülkeler; güney yarımküre | 1.2 (S) | Tema/mevsim katmanı zaten veri; Gök Kadranı'na ek ayar | İstediği mevsimde oynama |
| 25 | Kayıp duygusu yaratmayan etkinlik bitişi | Kaçırılan etkinlik eşyaları sonraki yıl ve Anı Dükkânı'nda geri gelir | FOMO'suz mevsim içeriği | 1.2 (S) | Etkinlik paketi arşivi; jeton -> Sikke dönüşümü | "Kaçırdım" kaygısı yok |

### 3.3 UX ve girdi (26–45)

| # | Madde | Nedir | Neden önemli | Aşama | Teknik etki | Oyuncu etkisi |
|---|---|---|---|---|---|---|
| 26 | Parmak örtme telafisi | Sürüklenen nesne parmağın 48 px üstünde gösterilir | Parmak nesneyi ve hedefi örter | 1.0 (M) | Girdi -> dünya dönüşümünde ofset; ekran kenarında ofset küçülür | Ne koyduğunu görme |
| 27 | Kenar otomatik kaydırma | Sürükleme ekran kenarına yaklaşınca kamera kayar | Uzak yere taşımak için bırakıp yeniden tutmamak | 1.0 (M) | Kamera ile nesne jestinin eşzamanlı çalışması | Tek harekette uzak taşıma |
| 28 | Hassas mod: itme okları | Seçili parçayı 1 alt-birim oynatan oklar | Parmak hassasiyeti sınırlı | 1.0 (M) | Tamsayı alt-ızgara sayesinde kesin | Milimetrik hizalama |
| 29 | Seçim döngüsü | Üst üste nesnelerde aynı noktaya tekrar dokunmak sıradakini seçer | Arkadaki nesneye ulaşma | 1.0 (M) | Işın isabet listesini sıralı tutma | Gizli kalan nesneyi seçebilme |
| 30 | "İçine gir" grup düzenleme | Gruba çift dokununca yalnız o grubun içi düzenlenir | Grubu bozmadan iç düzeltme | 1.2 (S) | Seçim kapsamı yığını; geri al kapsamı | Büyük yapıda ince iş |
| 31 | Yükseklik kesiti / kat görünümü | Belirli yüksekliğin üstünü gizler | Çok katlı yaratımda alt katlara erişim | 1.0 (M) | Kesme düzlemi; seçim yalnız görünür parçalarda | İç mekânı görme |
| 32 | X-ışını | Seçili nesnenin önündekileri yarı saydam yapar | Arkası görünmeyen yer | 1.2 (S) | Soluklaştırma malzeme varyantı; kamera soluklaştırmasıyla aynı mekanizma | Kaybolmayan nesne |
| 33 | Editörde ölçek referansı | Karakter silüeti editör sahnesinde durur | İzole sahnede boyut hissi kaybolur | 1.0 (M) | Tek statik mesh | "Kapım karakterime göre küçük" |
| 34 | Tek elle mod | Tüm araçlar başparmak yayında; sol/sağ el ayarı | Telefon dikey ve tek elle tutulur (K2) | 1.0 (M) | Araç çubuğu yerleşimi parametreli | Rahat kullanım |
| 35 | Titreşim dili | Snap, geçersiz, onay için ayrı desenler | Görmeden hissetme; okumayan çocuk için üçüncü kanal | 1.0 (M) | `Haptics` arayüzü; desen tablosu veri; kapatılabilir | "Oturdu" hissi |
| 36 | Geri al'ın neyi geri aldığını gösterme | Geri al düğmesi basılınca kısa resimli etiket (ör. nesnenin küçük resmi + eylem ikonu) | Oyuncu neyin geri alındığını bilmezse güvenmez | 1.0 (M) | Komutların insan okur özeti (ikon + nesne) | Güvenle geri alma |
| 37 | Boş durum ekranları | Boş envanter, boş defter sayfası, boş plan rafı yönlendirir | Boş ekran "bozuk" sanılır | 1.0 (M) | Her liste bileşeninde boş durum yuvası | Ne yapacağını bilme |
| 38 | Yükleme sırasında oynanabilir kısmi ada | Önce arazi + uzak temsil, sonra yakın chunk'lar | Yükleme ekranı yerine adanın belirmesi | 1.0 (M) | Aşamalı chunk somutlaştırma; yer tutucular | Hemen oynamaya başlama |
| 39 | Arama: yazım hatası toleransı ve eş anlamlılar | Bulanık eşleşme + etiket eş anlamlıları | Yetişkin için; katalog büyüdükçe | 1.2 (S) | Dil başına normalizasyon; küçük yerel dizin | Aradığını bulma |
| 40 | Yeni içerik rozetlerinin tek yerde toplanması | "Yeni" işaretleri tek bir rafta | Her yerde kırmızı nokta yorgunluğu | 1.0 (M) | "Görüldü" durumu kayıtta | Sakin arayüz |
| 41 | Kayıt durumu göstergesi (güncellendi) | 1.0: kayıt başarısızsa kalıcı sakin ikon; başarılıysa gösterge yok. 1.5: senkron durumu | Oyuncu kayıt sorunu varken habersiz kalmamalı | 1.0 (M) / 1.5 | Kayıt sisteminden durum seçicisi | Güven |
| 42 | "Bana her şeyi açıkla" | Ayarlar'dan öğretici adımlarını yeniden oynatma | Uzun aradan sonra dönen oyuncu | 1.2 (S) | Öğretici adımları yeniden tetiklenebilir olmalı | Unutulanı hatırlama |
| 43 | Tablet için yan panel düzeni | Geniş ekranda katalog yanda | Tablette alt sayfa alanı boşa harcar | 1.1 (S) | Esnek düzen kırılım noktası; yerleşim taraması | Rahat tablet kullanımı |
| 44 | Harici klavye, fare, oyun kolu | Temel destek | Tablet, erişilebilirlik, masaüstü sürümünün ön koşulu | UV (G) | Girdi soyutlaması jestlerden bağımsız eylemler | Farklı cihazlarda oynama |
| 45 | Sistem yazı boyutu ve koyu mod uyumu | Sistem yazı ölçeğine saygı (%85–%150); sistem koyu moddayken arayüz bozulmaz | Erişilebilirlik; mağaza incelemesi | 1.0 (M) | Yerleşim taraması %150 ölçekte; renk belirteçleri | Okunabilir metin |

### 3.4 Teknik (46–70)

| # | Madde | Nedir | Neden önemli | Aşama | Teknik etki | Oyuncu etkisi |
|---|---|---|---|---|---|---|
| 46 | Tamsayı koordinat | 1 hücre = 16 birim; açı 1°; ölçek 0.25 adım | NaN, kayma, z-fight, kayıt bozulması sınıfını kökten keser | 1.0 (M) | Tüm durum tamsayı; kayan nokta yalnız render'da | Nesneler yerinde durur |
| 47 | Deterministik çekirdek | Zaman ve rastgelelik dışarıdan verilir | Başsız test, simülasyon, tekrar oynatma | 1.0 (M) | `Clock` ve `Rng` arayüzleri; core'da doğrudan saat/rastgele çağrısı lint hatası | Daha az hata |
| 48 | Zamanlayıcısız tasarımda "tek oturumda tüketme" | Bekleme olmadığından her şey arka arkaya açılabilir | Tempo tek başına emek ve eşiklere kalır | 1.0 (M) | Simülatör iki ucu birlikte denetler (tüketme, öğütme) | Her 5–10 dakikada anlamlı açılım |
| 49 | Saat dilimi/cihaz tarihi değişiminde etkinlik tutarlılığı | Etkinlik penceresi, günlük öneri, haftalık tema cihaz tarihine bakar | Yolculuk ve tarih oynama tutarsızlık yaratmamalı | 1.0 (M) | Yerel tarih + monoton gün sayacı | Cezasız, tutarlı takvim |
| 50 | Yaşam döngüsü ve grafik bağlamı kurtarma | Arka plan/ön plan, bağlam kaybı | Mobilde en sık "bozuldu" nedeni | 1.0 (M) | Tüm GPU kaynakları yeniden kurulabilir; arka planda render durur, kayıt tetiklenir | Geri dönünce oyun yerinde |
| 51 | WebView sürüm parçalanması | Android'de WebView sürümü cihazdan cihaza değişir | Oyun bazı cihazlarda hiç açılmayabilir | 1.0 (M) | Açılışta yetenek denetimi; WebGL2 yedeği | Çökme yerine net mesaj |
| 52 | Havuzlama ve kare başına sıfır tahsis | Nesne/vektör havuzları | GC duraksaması kare takılması demek | 1.0 (M) | Sıcak yollarda tahsis lint/ölçümü | Akıcılık |
| 53 | Isınma: uyarlamalı kalite | FPS ve ısınmaya göre kademeli kalite düşürme; 30 fps tasarruf modu | Uzun oturumda termal kısma | 1.0 (M) | Kalite profili durum makinesi | Isınmayan telefon |
| 54 | Pil tasarrufu modu algılama | Sistem tasarruf modunda 30 fps ve düşük efekt | Pil ve ısı | 1.1 (S) | `DeviceInfo` arayüzü | Daha uzun pil |
| 55 | İçerik manifesti ve bütünlük (güncellendi) | 1.0: hash'li manifest, paketler uygulama içinde. 1.5: CDN'den fark indirme | Bozuk paket tespiti; 1.5'te kod değişmeden geçiş | 1.0 (M) / 1.5 | `RemoteContentService` arayüzü | Bozuk içerik görmeme |
| 56 | Çekirdek içerik uygulama içinde | İlk oturum ağ gerektirmez | 1.0 tamamen çevrimdışı | 1.0 (M) | Uygulama boyutu bütçesi | İndir ve oyna |
| 57 | Özellik bayrakları (güncellendi) | 1.0: derleme zamanı + yerel `flags.json`. 1.5: uzaktan yapılandırma ve acil kapatma | Kapalı özellikleri silmeden tutma; 1.5'te acil müdahale | 1.0 (M) / 1.5 | Bayrak seçicisi; içerik doğrulayıcı bayrak atıflarını denetler | Yarım özellik görmeme |
| 58 | Sürüm uyumu (güncellendi) | 1.0: yeni kaydı gören eski uygulama üzerine yazmaz, güncelleme önerir. 1.5: asgari sürüm kapısı | Eski sürümün kaydı bozmasını önler | 1.0 (M) / 1.5 | `saveVersion` denetimi | Kayıt güvende |
| 59 | Kayıt boyutu izleme ve sıkıştırma | MessagePack + deflate; boyut tanılaması | Büyük adalarda yazma süresi ve disk | 1.0 (M) | Boyut alarmı | Hızlı kayıt |
| 60 | Komut günlüğü sıkıştırma | Anlık görüntü sonrası günlük budanır | Günlük sonsuza dek büyümez | 1.0 (M) | Budama atomik olmalı | Dolaylı |
| 61 | Bozuk nesne karantinası | Şema/makullük dışı tek nesne ayrılır, ada yüklenir | Tek bozuk öğe oyunu düşüremez | 1.0 (M) | Karantina listesi kayıtta; tanılama olayı | Ada açılır; bozuk nesne kaybolmaz, ayrılır |
| 62 | Pişirme önbelleği | Yaratım içeriğinin hash'i ile pişmiş mesh saklanır | Aynı yaratım tekrar pişmez; açılış hızlanır | 1.0 (M) | Disk önbelleği + LRU | Hızlı yükleme |
| 63 | Küçük resim önbelleği kotası | Disk kotası + LRU | Binlerce küçük resim diski doldurur | 1.0 (M) | Düşük diskte ilk boşaltılan | Dolaylı |
| 64 | Paylaşım kartı için ekran dışı render | Ekran çözünürlüğünden bağımsız yüksek çözünürlük | Sosyal medyada net görüntü | 1.0 (M) | Ekran dışı hedef; bellek tepe değeri denetimi | Güzel paylaşım görseli |
| 65 | Derin bağlantı (güncellendi) | Paylaşılan kart -> ada ziyareti | Paylaşımın oyuna dönüşü | 1.5 (S) | Evrensel bağlantı yönlendirmesi; ebeveyn kapısı | Bağlantıyla adayı görme |
| 66 | Sunucu şeması geçiş disiplini (güncellendi) | Firestore belge sürümü, geri alınabilir geçişler | İstemci kaydındaki disiplinin sunucu karşılığı | 1.5 (S) | 1.0'da ADR taslağı | Dolaylı |
| 67 | Idempotent işlemler (güncellendi) | Her istek bir anahtar taşır; tekrar gönderim çift etki yaratmaz | Çift teslim, çift harcama | 1.5 (S); 1.0'da komutlarda `opId` alanı | Cloud Functions'ta anahtar tablosu | Çift çekim yok |
| 68 | Oyuncu başına sunucu maliyeti (güncellendi) | Depolama ve çıkış trafiği bütçesi | Çevrim içi karar kapısının girdisi | 1.5 (S) | Anlık görüntü boyutu, ziyaret önbelleği | Dolaylı (oyunun sürdürülebilirliği) |
| 69 | Yedekleme ve felaket kurtarma tatbikatı (güncellendi) | Sunucu verisini geri yükleme provası | Tatbik edilmemiş yedek, yedek değildir | 1.5 (S) | G14 çıkış ölçütü | Bulut kaydına güven |
| 70 | Bağımlılık ve OS beta test takvimi | Babylon, Capacitor, WebView, iOS/Android betaları | Yeni OS sürümü oyunu kırabilir | 1.1 (S), sonra sürekli | Sürüm sabitleme; görsel regresyon | OS güncellemesinde çalışan oyun |

### 3.5 Ekonomi ve gelir (71–80)

| # | Madde | Nedir | Neden önemli | Aşama | Teknik etki | Oyuncu etkisi |
|---|---|---|---|---|---|---|
| 71 | Bölgesel fiyatlandırma | Mağaza fiyat kademeleri ülkeye göre | 1.0 pazarı Türkiye; satın alma gücü ve kur | 1.0 (M) | Fiyat mağazadan okunur, koda gömülmez | Adil fiyat |
| 72 | İade durumunda yetki | İade edilen ürünün yetkisi kalkar; yerleştirilmiş eşyalar kaldırılmaz, yeni kopya konamaz | Kötüye kullanımı sınırlar, oyuncunun adasını bozmaz | 1.0 (M) | Yetki mağazadan yeniden okunur; nesnede "yetkisiz" işareti | Ada bozulmaz |
| 73 | Aile paylaşımı (güncellendi) | Tüketilmeyen ürünlerde mağaza aile paylaşımı (yalnızca iOS) | Aile cihazları; ebeveyn beklentisi | 1.0 (M) | Ürün başına ayar; test senaryosu | Kardeşte de açık içerik |
| 74 | Hediye gönderme | Arkadaşa paket hediye | Sosyal gelir; dolandırıcılık ve çocuk güvenliği riski | UV (G), varsayılan: yapılmaz | Sunucu, iade zinciri | - |
| 75 | Aldatıcı fiyat yasağı | Sahte "indirim", çıpa fiyat, sayaçlı teklif iç kuralla yasak | Çocuk kitlesi; mağaza politikaları; güven | 1.0 (M) | İçerik doğrulayıcı: `Purchase` tanımında sayaç/eski fiyat alanı yok | Dürüst mağaza |
| 76 | Ücretsiz içerik oranı (güncellendi) | Her mevsim ve her içerik sürümünde >= %50 ücretsiz | Ücretsiz oyuncunun küsmemesi | 1.0 (M) | İçerik doğrulayıcı raporu | Para vermeden güzel ada |
| 77 | Enflasyon izleme (güncellendi) | 1.0: simülatörde ortalama Sikke/AS eğrisi. 1.5: canlı pano | Enflasyon fark edilmeden birikir | 1.0 (M) / 1.5 | Simülatör çıktısı; 1.5'te analitik | Anlamlı Sikke |
| 78 | Harcama sınırı (güncellendi) | 1.0: ebeveyn alanında aylık harcama sınırı. 1.5: gelirin az sayıda oyuncuya bağımlılığının izlenmesi | Çocuk koruması; sağlıklı gelir | 1.0 (M) / 1.5 | Yerel harcama kaydı; sınırda satın alma düğmesi kapanır | Ebeveyn güveni |
| 79 | Satın alınan içeriğin çevrimdışı erişimi (güncellendi) | Yetki yerel önbellekte; ağ yokken de açık | Çevrimdışı oyun | 1.0 (M) | Önbellek süresiz; açılışta mağazadan yenilenir; üyelikte (1.6) süreli | Uçakta da aldığı içerik |
| 80 | Vergi, fatura, mağaza komisyonu | Küçük işletme programı, vergi formları, banka bilgisi | IAP açılmadan önce şart | 1.0 (M) | Yok (iş süreci) | Dolaylı |

### 3.6 Sosyal, güvenlik, hukuk (81–90)

| # | Madde | Nedir | Neden önemli | Aşama | Teknik etki | Oyuncu etkisi |
|---|---|---|---|---|---|---|
| 81 | Yaş bandı ve ebeveyn onayı (güncellendi) | Hesap bağlanırken ebeveyn yaş bandı seçer ve doğrulanabilir onay verir. 1.0'da yaş sorulmaz | Çevrim içi özelliklerin yasal ön koşulu | 1.5 (S) | Doğum tarihi tutulmaz, yalnız bant | Çocuk için güvenli çevrim içi |
| 82 | Veri envanteri, saklama, silme (güncellendi) | Hangi veri, nerede, ne kadar, nasıl silinir | KVKK/GDPR/COPPA; mağaza formları | 1.0 (M, neredeyse boş) / 1.5 | 1.0: "verilerimi sil" yerel; 1.5: sunucu silme | Denetim oyuncuda/ebeveynde |
| 83 | Gizlilik etiketleri ve veri güvenliği formu | App Store gizlilik etiketleri, Play veri güvenliği formu | Yayın şartı | 1.0 (M) | Ağ izlemesiyle doğrulama (D24) | Şeffaflık |
| 84 | Görsel UGC moderasyonu (güncellendi) | Parçalarla/Resim Tahtası ile uygunsuz şekil ya da yazı | Kelime filtresi görseli yakalamaz | 1.6 (S); 1.0'da dışa paylaşım ebeveyn kapısında | Şikâyet + otomatik gizleme + insan incelemesi | Güvenli galeri |
| 85 | Taklit, marka, telif şikâyet süreci (güncellendi) | Kaldırma talebi akışı | Yasal yükümlülük | 1.6 (S) | İnceleme kuyruğunda ayrı tür | - |
| 86 | Moderasyon kuyruğu aracı, SLA, itiraz (güncellendi) | İnceleme aracı, yanıt süresi, itiraz yolu | Tek kişilik ekip; ölçülebilir olmalı | 1.5 (S) | Yönetim aracı; kuyruk yaşı ölçümü | Haksız gizlemeye itiraz |
| 87 | Toplu şikâyet kötüye kullanımı (güncellendi) | Örgütlü şikâyetle içerik düşürme | Otomatik gizlemenin silaha dönüşmesi | 1.6 (S) | Şikâyet ağırlığı, hız sınırı | Haksız kaldırmadan korunma |
| 88 | Ziyaret bağlantıları (güncellendi) | Tahmin edilemez ve iptal edilebilir | Bağlantı sızarsa kapatılabilmeli | 1.5 (S) | Rastgele belirteç; iptal listesi | Kontrol sahibinde |
| 89 | Tepki hız sınırı (güncellendi) | Çıkartma bırakma sınırı | Spam ve taciz | 1.5 (S) | Sunucu sayaçları | Sakin ada |
| 90 | Destek kanalı, destek kodu, SSS | E-posta + uygulama içi destek kodu (tanılama özeti) | Sunucu yokken destek ancak oyuncunun verdiği kodla yapılır | 1.0 (M) | Her sistemin `diagnostics()` çıktısı; ebeveyn alanında | Sorun çözülebilir |

### 3.7 İçerik, operasyon, QA (91–104)

| # | Madde | Nedir | Neden önemli | Aşama | Teknik etki | Oyuncu etkisi |
|---|---|---|---|---|---|---|
| 91 | Sahte dillerle taşma testi | `pseudo-long`, `pseudo-rtl`, `pseudo-cjk`, `empty` | Altyapı tek dille kanıtlanamaz | 1.0 (M) | CI yerleşim taraması | Taşmayan arayüz |
| 92 | Kültürel uygunluk incelemesi | Jest, sembol, renk anlamları | Yeni pazarlarda yanlış anlam | 1.1 (S), her yeni dilde | İkon sözlüğünde pazar notu | Yabancılık çekmeme |
| 93 | Türkçe harf kuralları | i/İ, ı/I büyük-küçük dönüşümü; arama normalizasyonu | Varsayılan dönüşümler Türkçede yanlış | 1.0 (M) | `tr` yerel ayarıyla dönüşüm; lint | Doğru arama ve sıralama |
| 94 | Yazı tipi kapsamı ve alt küme yükleme | CJK/Arapça yazı tipleri büyük; yalnız o dil seçilince ve alt kümelenmiş | Uygulama boyutu | 1.0 altyapı (M); gerçek paket dil eklenince | Yazı tipi yöneticisi; eksik glif doğrulayıcısı | Hızlı açılış |
| 95 | Altın kayıt dosyası arşivi | Her sürümden örnek kayıtlar CI'da | Geçiş hatası veri kaybıdır | 1.0 (M) | Depoda kalıcı dosyalar | Güncellemede kaybolmayan ada |
| 96 | Beta geri bildirim düğmesi (güncellendi) | Ekran görüntüsü + tanılama özeti içeren dosya üretir; sistem paylaşım sayfasıyla elle gönderilir | Analitik yokken en değerli veri | 1.0 (M) | Ağ gönderimi yok; ebeveyn kapısı | Sesini duyurma |
| 97 | Sürüm notu ekranı | "Ne değişti" resimli kart | Güncellemenin fark edilmesi | 1.1 (S) | İçerik verisi | Yeniliği keşfetme |
| 98 | Mağaza varlıkları hattı | Ekran görüntüsü otomasyonu, dil paketinden | Her sürümde elle ekran görüntüsü sürdürülemez | 1.0 (M) | Playwright senaryoları | Dolaylı |
| 99 | Topluluk yönetimi ve basın kiti | Basın görselleri, içerik üretici kiti | Tanıtım | 1.1 (S) | Yok | Dolaylı |
| 100 | Oyun kapanırsa plan (güncellendi) | Çevrimdışı mod garantisi + ada dışa aktarma; sunucu kapanış süreci | Oyuncunun emeğinin güvencesi | 1.0 (garanti) / UV (süreç) | `docs/55` §3.7 | Ada her zaman oyuncuda |
| 101 | Stil tutarlılık denetimi | Palet dışı renk, asgari pah, oran tablosu, üçgen bütçesi doğrulayıcısı | Kodla ve yapay zekâ desteğiyle üretilen içerikte stil kayması | 1.0 (M) | İçerik derleyicide kapı | Tutarlı görünüm |
| 102 | Erişilebilirlik beyanı ve ekran okuyucu test listesi | Desteklenenlerin açık listesi; menüler için ekran okuyucu etiketleri | Dürüst beyan; mağaza erişilebilirlik alanları | 1.1 (S) | DOM tabanlı UI sayesinde etiketleme ucuz | Bilinçli seçim |
| 103 | Performans kıyas panosu | Sürümler arası kare süresi, bellek, açılış kıyası | Yavaş gerileme fark edilmez | 1.0 (M) | CI ölçümleri zaman serisi | Zamanla yavaşlamayan oyun |
| 104 | Olay müdahale el kitabı (güncellendi) | 1.0: kayıt bozulması ve satın alma sorunu için yama/iletişim adımları. 1.5: sunucu olayları | Panik anında karar verilmez, uygulanır | 1.0 (M, kısmi) / 1.5 | Yok | Hızlı çözüm |

### 3.8 Bu dosyada eklenen maddeler (105–120)

| # | Madde | Nedir | Neden önemli | Aşama | Teknik etki | Oyuncu etkisi |
|---|---|---|---|---|---|---|
| 105 | Monoton gün sayacı | Cihaz tarihi geri alınırsa "gün" ilerlemez; son görülen tarih esas | Günlük sınırlar (Sikke -> malzeme), günlük öneriler, haftalık tema ve Geri Dönüşüm Kutusu'nun 7 günü cihaz tarihine bağlı; zamanlayıcı olmasa da tarih oynanabilir | 1.0 (M) | Kayıtta `lastSeenDay`; tek yardımcı işlev | Tutarlı takvim; ceza yok |
| 106 | Ebeveyn kapısının tasarımı | Rastgele üretilen yazılı/aritmetik soru; kapı arkasında ne olduğu açıkça yazılı; yanlışta yeni soru | Mağaza politikaları kapının çocukça geçilemez olmasını ister; kötü tasarım yetişkini bezdirir | 1.0 (M) | Tek bileşen; tüm dış yüzeyler (satın alma, paylaşım, bağlantı, dışa/içe aktarma, ayarlar) aynı bileşenden geçer; lint ile zorlanır | Çocuk kazara satın alamaz |
| 107 | Çoklu yerel profil | Aynı cihazda 3 ayrı ada (kardeşler); profil seçimi amblemle | Aile cihazı gerçeği; tek adayı paylaşan kardeşler birbirinin işini bozar | 1.1 (S) | Kayıt dizini profil başına; satın almalar cihaz/mağaza hesabı düzeyinde ortak | Herkesin kendi adası |
| 108 | Çevrimdışı UGC kanalı olarak plan kodu | Plan kodu, QR ve `.minik` ile içerik cihazlar arası taşınır; adlar ve Resim Tahtası çizimleri de gelir | Sunucu olmasa da UGC dolaşır; filtre ve ebeveyn kapısı gerekir | 1.0 (M) | İçe aktarmada adlar yerel filtreden; içe aktarma ebeveyn kapısında; bütçe/şema doğrulaması | Güvenli paylaşım |
| 109 | Üretim determinizmi | Aynı reçete iOS ve Android'de bit düzeyinde aynı mesh'i üretmeli | Pişirme önbelleği hash'i, plan hash'i ve altın testler buna dayanır; kayan nokta farkı sessiz tutarsızlık yaratır | 1.0 (M) | Reçete girdileri tamsayı; çıktılar nicemlenir; iki platformda altın hash testi | Dolaylı: her cihazda aynı görünüm |
| 110 | Reçete sürümleme ve görünüm koruma | Bir parçanın reçetesi değişirse eski yaratımların görünümü değişmemeli | "Oyuncunun eseri sessizce değişmez" ilkesi prosedürel içerikte reçeteye de uzanır | 1.0 (M) | Reçetede `ver`; görünümü değiştiren değişiklik yeni sürüm; eski sürüm miras olarak saklanır | Eser nasıl bıraktıysa öyle |
| 111 | Uygulama boyutu bütçesi | Tüm içerik gömülü geldiği için boyut her sürümde büyür | Hücresel indirme ve düşük depolamalı cihazlar; Yol B'de belirleyici | 1.0 (M) | Reçeteden çalışma zamanında üretim + disk önbelleği; CI'da boyut testi | Hızlı indirme |
| 112 | İlk açılış üretim süresi | Shader derleme ve mesh üretimi ilk açılışı uzatabilir | Soğuk açılış bütçesi (<= 5 sn min cihaz) | 1.0 (M) | Çekirdek set önceden üretilmiş; geri kalan tembel; aşamalı yükleme | Hemen oynama |
| 113 | Sesli yönlendirme üretimi | Kısa, kayıtlı Türkçe ses cümleleri (dil paketinin parçası) | Okumayan çocuk için ikinci kanal; tek kişilik ekipte ses kaynağı belirsiz | 1.0 (M) | Cümle sayısı sınırlı; ses dosyaları dil paketinde; kapalıyken her şey anlaşılır | Çocuğa eşlik eden ses |
| 114 | Resim Tahtası çizimlerinin dışa çıkması | Çizim bayrak/tişört olarak fotoğrafta ve paylaşım kartında görünür | Görsel UGC 1.0'da da dışarı çıkabilir | 1.0 (M) | Dışa paylaşım yalnız ebeveyn kapısından; kartta filigran seçeneği | Güvenli paylaşım |
| 115 | Mağaza inceleme notları ve demo yolu | İnceleyiciye ebeveyn kapısının, satın almanın ve veri toplanmadığının nasıl doğrulanacağı anlatılır | Kids Category / Families incelemesinde ret nedeni çoğu zaman anlaşılmayan akıştır | 1.0 (M) | Yok (belge) | Dolaylı |
| 116 | Gönüllü beta paneli | Ebeveyn onaylı küçük bir grup, tanılama dosyasını düzenli gönderir | Analitik yokken tutunma ve takılma verisinin tek kaynağı | 1.0 (M) | Madde 96'nın dosya biçimi | Dolaylı |
| 117 | `rigVersion` geçişi | Beden vekili ölçüleri değişirse kayıtlı kıyafetler ve tüm parçalar yeniden üretilir | Beden ölçüsü tek tablodan geldiği için değişiklik her şeyi etkiler | 1.1 (S), ilk ölçü değişikliğinde | Parçalar ölçüden üretildiği için yeniden üretim otomatik; oturma testi yeniden koşar | Kıyafetler bozulmaz |
| 118 | Mağaza konumlandırması | Kids Category'de listelenmek yetişkin keşfini düşürebilir; listelenmemek çocuk-ebeveyn güvenini | Plan §15 soru 6; hedef kitle 4+ herkes | 1.0 (M), yayın öncesi karar | `docs/64` iki seçeneğin kontrol listesini içerir | Doğru kitleye ulaşma |
| 119 | Disk bütçesi | 200 plan + 7 günlük yedek + 3 anlık görüntü + küçük resim ve pişirme önbelleği | Düşük depolamalı cihazlarda kayıt başarısız olabilir | 1.0 (M) | Kalem başına kota; düşük diskte boşaltma sırası | Kayıt her zaman yazılır |
| 120 | AS tavanı sonrası taşma | 1.0'da AS 25'e varan oyuncunun CP'si saklanır, 1.1'de sayılır | Tavanda ilerleme kaybı hissi | 1.0 (M) | Kayıtta taşan CP alanı | Emeği boşa gitmez |

### 3.9 Aşamaya göre özet

| Aşama | Madde sayısı | Maddeler |
|---|---|---|
| 1.0 (M) | 85 | 1–3, 5, 9, 10, 12–19, 21–23, 26–29, 31, 33–38, 40, 41, 45–53, 55–64, 71–73, 75–80, 82, 83, 90, 91, 93–96, 98, 100, 101, 103–106, 108–116, 118–120 |
| 1.1 (S) | 15 | 4, 6, 7, 8, 11, 20, 43, 54, 70, 92, 97, 99, 102, 107, 117 |
| 1.2 (S) | 6 | 24, 25, 30, 32, 39, 42 |
| 1.5 (S) | 9 | 65, 66, 67, 68, 69, 81, 86, 88, 89 |
| 1.6 (S) | 3 | 84, 85, 87 |
| UV (G) | 2 | 44, 74 |
| Birden çok aşamaya yayılan (ilk aşamasına göre yukarıda sayıldı) | - | 21, 41, 55, 57, 58, 77, 78, 82, 100, 104 |

## 4. Veri

Madde kaydı (G0 çelişki taraması ve `docs/59` özellik dosyasıyla eşleme için):

```json
{
  "no": 105,
  "title": "Monoton gün sayacı",
  "area": "technical",
  "stage": ["1.0"],
  "briefClass": "M",
  "source": "docs/57",
  "updatedFromPlan": false,
  "features": ["TM01", "IL02", "IL07", "YL05"],
  "docs": ["39", "28"],
  "risks": ["CD-06"]
}
```

Maddelerin getirdiği kayıt alanları (kesin şema `docs/47`):

| Alan | Madde | Tür |
|---|---|---|
| `lastSeenDay` | 105 | tamsayı (gün numarası) |
| `overflowCp` | 120 | tamsayı |
| `palettes[]` | 9 | palet indeks listeleri |
| `seenBadges` | 40 | kimlik kümesi |
| `drafts[]` | 18 | taslak yaratım atıfları |
| `quarantine[]` | 61 | bozuk nesne kayıtları |
| `spendLimit`, `spendLog[]` | 78 | yerel; ebeveyn alanı |
| `opId` (komutlarda) | 67 | benzersiz kimlik |

## 5. Hata durumları

| Durum | Neden | Önleme | Tespit | Kurtarma |
|---|---|---|---|---|
| Madde bir kararla çelişiyor | Karar sonradan kilitlendi | §3.1 güncelleme tablosu; G0 taraması | Maddenin aşaması ile `docs/59` özelliğinin sürümü uyuşmuyor | Madde güncellenir; plan §13 için ADR notu |
| Madde hiçbir dokümanda karşılık bulmuyor | Sahipsiz fikir | Her maddenin `docs` alanı dolu | Betik: boş `docs` | İlgili sistem dokümanına atanır ya da "yapılmaz" işaretlenir |
| Dolgu madde | Sayıyı tamamlamak için eklenmiş | Ekleme ölçütü (§1) | Gözden geçirme: "bu olmazsa ne kaybedilir" sorusuna cevap yok | Madde çıkarılır |
| Aynı konu iki maddede | Örtüşme (ör. 7 ve 8; 55 ve 56) | Örtüşenler birbirine atıf verir | Gözden geçirme | Birleştirilir ya da sınır yazılır |
| 1.0'a çekilen madde kapsamı şişirdi | Güncellemede aşama öne alındı (73, 76, 78) | Yalnız planın başka yerinde zaten 1.0 olanlar öne alındı | `docs/52` özellik sayısı | Ekle-çıkar kuralı |

## 6. Test ve kabul ölçütleri

- 1–104 arası her plan maddesi bu dosyada beş alanla yer alır (sayım: 25 + 20 + 25 + 10 + 10 + 14 = 104).
- 105–120 arası her madde için "bu olmazsa ne kaybedilir" sorusunun cevabı "Neden önemli" sütununda yazılıdır.
- Aşaması 1.0 olan her madde `docs/52`'deki bir özelliğe ya da `docs/52` §6.1'deki bir DoD satırına bağlanabilir.
- Sunucu gerektiren hiçbir madde 1.0 aşamasında değildir (K0).
- Zamanlayıcı, bildirim ya da yaş sorusu içeren hiçbir madde 1.0 aşamasında değildir (K15, K14).
- §3.1'deki her güncelleme, G0 çelişki taramasında plan §13 ile karşılaştırılır ve ürün sahibince onaylanır.

## 7. Bağımlılıklar

- `docs/00` §13 (kaynak liste), §1 (kararlar).
- `docs/52`, `docs/54`, `docs/55` (aşamaların sürüm karşılıkları), `docs/59` (özellik kimlikleri), `docs/56` (ilgili riskler).
- Maddelerin tasarım ayrıntısı: `docs/14`–`docs/19` (editör, girdi), `docs/37`–`docs/41` (performans, kayıt, çevrimdışı), `docs/24`, `docs/25` (ekonomi, gelir), `docs/33`, `docs/42` (moderasyon, güvenlik), `docs/45` (yerelleştirme), `docs/48` (içerik hattı), `docs/64` (mağaza).

## 8. Yeni sabitler (öneri)

| Sabit | Değer | Not |
|---|---|---|
| Kopya CP verimi | 1. kopya %100; 2.–4. kopyalar %50, %25, %10; sonrası 0 | Plan: "ilk 3 kopya azalan verim"; oranlar simülatörle doğrulanır |
| Yerleşim ön ayarı yuvası | 2 | Plan madde 6 |
| Mola önerisi eşiği | 45 dakika kesintisiz oturum; ebeveyn alanından 20–90 dk ya da kapalı | Madde 20 |
| Ada Günlüğü çekim sıklığı | her AS artışında + her 7 oyun gününde 1; 512 px | Madde 4; disk kotası `docs/38` |
| Çoklu yerel profil | 3 | Madde 107 |
| Ebeveyn kapısı | iki basamaklı toplama/çarpma ya da yazıyla verilen sayı dizisi; her gösterimde yeni soru | Madde 106; mağaza politikasına göre doğrulanır |
| Sesli yönlendirme cümle sayısı | <= 60 kısa cümle | Madde 113 |
| Disk kotaları | küçük resim önbelleği <= 64 MB; pişirme önbelleği <= 96 MB; Ada Günlüğü <= 32 MB | Madde 119; `docs/38` ile doğrulanır |
| Düşük diskte boşaltma sırası | küçük resim -> pişirme önbelleği -> eski günlük yedekler (en az 2 kalır) | Kayıt ve planlara dokunulmaz |
| Harcama sınırı varsayılanı | kapalı değil: ilk satın almada ebeveyne sorulur | Madde 78 |
