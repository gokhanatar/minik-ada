# 51 — Hata Ayıklama Araçları

> Kapsam: 1.0 = geliştirici derlemesindeki gizli menü ve tüm oyun içi araçlar, `tools/` altındaki komut satırı/tarayıcı araçları, üretim derlemesindeki tek tanılama ekranı (destek kodu). 1.1–1.2 = yeni sistemlerin (Ezgi Kutusu, kural blokları) denetçileri. Çevrim içi (1.5+) = senkron/çatışma denetçisi, sahte sunucu paneli gerçek hazırlık ortamına bağlanır, moderasyon durumu görüntüleyici. 2.0 = chunk akışı ve çok ada görselleştiricileri.

## 1. Amaç ve ilkeler

1. **Araçlar zorunludur, süs değil** (brif 97). Bir sistem, görselleştiricisi ve doğrulayıcısı olmadan "bitti" sayılmaz.
2. **Üretimde yok:** tüm hata ayıklama kodu derleme zamanı bayrağıyla (`__DEV__`) ayrılır ve mağaza derlemesinden ağaç sarsmayla çıkar. Üretimde kalan tek şey salt-okunur tanılama ekranıdır (§3.7).
3. **Araç durumu yazarsa komutla yazar:** kaynak vermek, saati çevirmek, görev atlamak `debug.*` komutlarıdır (`origin: "debug"`). Böylece hata ayıklama da günlüğe girer, yeniden oynatılır, değişmez denetimlerinden geçer.
4. **Her araç tek dokunuşla açılır,** oyunu durdurmaz, mobil ekranda kullanılabilir (48 dp hedef), tarayıcıda klavye kısayolu vardır.
5. **Araçlar da prosedürel dil kullanır:** hata ayıklama arayüzünde düz metin serbesttir (geliştiriciye yöneliktir, yerelleştirilmez), ama emoji/sembol karakteri yasağı burada da geçerlidir.
6. **Yeniden üretilebilirlik:** her araç gördüğünü dışa verebilir (JSON/PNG) ve bir hata kaydına eklenebilir.
7. **Hata ayıklama kaydı işaretlidir:** `debug.*` komutu görmüş kayıt `integrity.debugTouched = true` olur; 1.5'te sunucu bu kayıtları normal oyuncu verisi saymaz.

## 2. Kararlar

| Karar | Araçlardaki karşılığı |
|---|---|
| K8 | koordinat göstergesi değerleri tamsayı `U`, hücre, parsel olarak gösterir; kayan nokta görülürse araç kırmızıya döner |
| K9 | komut/olay izleyici, geri al yığını görüntüleyici, yeniden oynatıcı |
| K7 | bağlantı grafı görselleştirici (destek = erişilebilirlik) |
| K15 | "zaman kaydırıcı" gerçek bekleme atlatmaz (bekleme yok); oyun saatini, gün evresini, cihaz tarihini (etkinlik penceresi) ve oynama süresini kaydırır |
| K12 | analitik halka tamponu ve tanılama günlüğü yalnızca cihazda; dışa aktarma elle |
| K13 | Geo Studio, fit-tester, thumb-baker, icon-forge |
| K0 | sahte sunucu paneli ve arıza enjektörü 1.0'da sözleşme testlerinin elle karşılığı |
| Plan §9, §11.2 | araç listesi bu dosyada tamamlandı |

## 3. Kurallar ve akışlar

### 3.1 Gizli menüye erişim

| Ortam | Nasıl açılır |
|---|---|
| Tarayıcı (web-dev) | klavye `F2` ya da `` ` `` tuşu; adres çubuğunda `?debug=1`; sağ alt köşede yarı saydam tutamak (oyunun kendi geometri dilinde küçük bir dişli piktogramı; harf ya da sembol karakteri değil) |
| Cihaz, geliştirici derlemesi | üç parmakla 1 sn basılı tut (ekranın herhangi bir yerinde); ya da HUD'daki AS rozetine 5 kez hızlı dokun |
| Cihaz, beta derlemesi | yalnızca tanılama ekranı + geri bildirim; gizli menü `debug.menu` bayrağı ve ebeveyn kapısı arkasında, varsayılan kapalı |
| Mağaza derlemesi | gizli menü kodu pakette **yok**. Yalnızca tanılama ekranı (Ayarlar -> ebeveyn alanı -> Destek) |
| Başsız / CI | `window.__minik.debug.*` API'si (yalnızca test derlemesi); CLI araçları |

Menü yapısı: alttan çıkan sayfa, 6 sekme: **Dünya** (görselleştiriciler), **Durum** (denetçiler), **Başarım** (ölçerler), **Hile** (durum yazan araçlar), **Arıza** (enjektörler), **Veri** (doğrulayıcılar, dışa aktarım). Açık katmanlar menü kapansa da ekranda kalır; sol üstte küçük "etkin katmanlar" çubuğu tek dokunuşla hepsini kapatır.

Kısayol profilleri (tek dokunuşla katman kümesi): `yerleşim` (ayak izi + çarpışma + soket + koordinat), `editör` (soket + bağlantı grafı + bütçe), `başarım` (FPS + bellek + çizim + chunk), `yapay zekâ` (NPC yolu + etkileşim noktaları), `girdi` (jest durumu + dokunma noktaları).

### 3.2 Brifin 97. bölümündeki araçlar (15)

| # | Araç | Ne gösterir | Nasıl açılır | Dışa verir |
|---|---|---|---|---|
| 1 | **Nesne denetçisi** | seçili nesnenin tüm durumu: `uid`, `ref` (içerik kimliği ya da yaratım), `pos/yaw/tilt/scaleQ`, renkler, bayraklar, `objectExtra`, bölge, ebeveyn yüzey; içerik tanımının özeti (`ver`, `scaleClass`, `overlapClass`, `cost`); canlı doğrulayıcı sonucu (durum + nedenler + düzeltmeler); bu nesneye dokunan son 10 komut | Durum -> Nesne; ya da katman açıkken nesneye uzun bas | JSON |
| 2 | **Ada koordinat göstergesi** | parmağın/imlecin altındaki nokta: `U (x,y,z)`, hücre `(cx,cz)`, parsel `(px,pz)`, arazi seviyesi, zemin boyası, chunk kimliği; ızgara çizgileri (hücre ince, parsel kalın), köken işareti, eksen okları, açık/kilitli parsel boyaması | Dünya -> Koordinat | ekran görüntüsü |
| 3 | **Çarpışma görselleştirici** | her nesnenin çarpışma kutuları (AABB mavi, OBB turuncu tel kafes); kesişen hacimler taralı kırmızı; çakışma sınıfı etiketi; `visualBounds` ince çizgiyle; "yalnızca seçili" / "görünür chunk" / "hepsi" kipleri | Dünya -> Çarpışma | PNG |
| 4 | **Ayak izi görselleştirici** | zeminde hücre boyaması: dolu (katman 0/1/2/3 ayrı renk), ayrılmış (kapı önü, NPC giriş noktası, parsel sınırı), bina kapı noktası ve yaklaşma hücresi; doluluk ızgarasının durumdan yeniden hesaplananla farkı (fark varsa yanıp söner) | Dünya -> Ayak izi | PNG, ızgara dökümü |
| 5 | **Bağlantı grafı görselleştirici** | Yaratım Editörü'nde ve adadaki yaratımda: düğüm = parça merkezi, kenar = soket çifti (düz çizgi) ya da yüzey teması (kesik çizgi); zemin kökleri yeşil; BFS derinliği renk geçişi; erişilemeyen parçalar mor; `selfSupported` parçalar çift halka ile işaretli; bir parçaya dokununca "bu silinirse kopacaklar" önizlemesi | Dünya -> Bağlantı grafı (editörde otomatik önerilir) | JSON (graf), PNG |
| 6 | **FPS göstergesi** | anlık ve 1 sn ortalama FPS; kare süresi grafiği (son 120 kare) p50/p95/p99; kare başına JS süresi, render süresi, boşta süre ayrımı; bütçe çizgisi (cihaz sınıfına göre); kare atlaması sayacı | Başarım -> FPS; her zaman görünür küçük kip | CSV |
| 7 | **Bellek göstergesi** | JS yığını (destekleniyorsa), GPU kaynak sayaçları (mesh, doku, tampon bayt tahmini), küçük resim ve pişirme önbelleği doluluğu, havuz kullanımı, son bellek uyarısı zamanı, 30 sn eğim; bütçe çizgisi | Başarım -> Bellek | CSV |
| 8 | **Çizim çağrısı göstergesi** | çizim çağrısı, görünür üçgen, instance sayısı, materyal sayısı, gölge geçişi maliyeti; chunk başına döküm tablosu; "en pahalı 10 nesne" listesi | Başarım -> Çizim | CSV |
| 9 | **Etkin nesne göstergesi** | mantıksal nesne (durum) / somutlaşmış render nesnesi / instance / animasyonlu / iskeletli karakter / parçacık / etkin NPC ve hayvan / etkin etkileşim noktası sayıları; chunk temsil katmanı dağılımı (yakın, orta, uzak) | Başarım -> Nesneler | CSV |
| 10 | **Kayıt doğrulayıcı** | mevcut durumu ya da seçilen dosyayı uçtan uca denetler: başlık alanları, CRC/SHA/HMAC, şema, makullük P01–P15 (docs/39 §3.6.3), karantina listesi, günlük zinciri sürekliliği, bayt-eşit yeniden kodlama; her madde için geçti/kaldı ve ayrıntı. "Şimdi anlık görüntü al", "günlükten yeniden oynat ve karşılaştır" düğmeleri | Veri -> Kayıt; CLI `save-inspector verify <dosya>` | rapor JSON |
| 11 | **Plan doğrulayıcı** | seçili plan ya da yapıştırılan kod: `formatVer`, özet, kimlik çözümü (her parça için: aynı sürüm / remap / miras / yer tutucu), bütçe, destek grafı, modül derinliği, eksik tarifler; görsel önizleme | Veri -> Plan; CLI `save-inspector blueprint <kod ya da dosya>` | rapor JSON |
| 12 | **Ekonomi simülatörü** | 5 profil x 180 gün Monte Carlo + uzun ufuk koşusu (aktif 730, gündelik 1.825 gün; sürüm tavanları; `docs/24` §3.12): AS eğrisi, açılım aralıkları, darboğaz malzemesi, Sikke birikimi/enflasyon, "48 saat ilerleme yok" alarmı, tek oturumda tüketme ve öğütme duvarı uçları; hedef eğriyle fark | CLI `pnpm econ:sim [--profile ... --days 180|730|1825 --runs N]`; HTML rapor. Oyun içinde Veri -> Ekonomi yalnızca "bu kaydın gerçek eğrisi"ni hedefle karşılaştırır | CSV, HTML |
| 13 | **Kaynak üretici** | malzeme, Sikke, İlham, İnci (yerel), tarif, karakter parçası, hayvan, araştırma, parsel, AS verme/alma; "her şeyi aç", "yeni oyuncuya sıfırla", "Depo'yu doldur/boşalt" ön ayarları. Hepsi `debug.grant` komutu | Hile -> Kaynaklar | — |
| 14 | **Zaman kaydırıcı** | (a) oyun saati: gün evresi kaydırıcısı, döngü hızı x1/x10/x60, hava ön ayarı; (b) oyun içi gün sayacı +1 (günlük 3 öneri, haftalık tema; Pazar rafı gün sayacına bağlı değildir, stok oynadıkça yenilenir); (c) **sahte cihaz tarihi**: etkinlik penceresini açmak/kapatmak, mevsim ve hemisfer; saat geri alma senaryosu; (d) oynama süresi +N dk (İnci geri al penceresi, Geri Dönüşüm Kutusu, mola önerisi); (e) sim tick hızı. Gerçek bekleme atlatma düğmesi yoktur, çünkü oyunda bekleme yoktur | Hile -> Zaman | — |
| 15 | **Görev hata ayıklayıcı** | etkin görevler: adım, hedefler, sayaçlar, her hedefin son eşleşen olayı; kilit koşulu ağacı (her düğüm doğru/yanlış); "neden görünmüyor" açıklaması; günlük 3 öneri havuzu; düğmeler: adımı tamamla, görevi sıfırla, ödülü yeniden ver (idempotent anahtar testi), havuzu yeniden çek | Durum -> Görevler | JSON |

### 3.3 Plandaki ek araçlar

| # | Araç | Ne gösterir | Nasıl açılır |
|---|---|---|---|
| 16 | **Soket görselleştirici** | her soket: tip rengi, normal oku, cinsiyet; snap yarıçapı (12 px ekran dairesi); sürükleme sırasında aday soket çiftleri ve seçilme nedeni (öncelik sırası: soket, yüzey, kılavuz, ızgara, serbest); uyumsuz çiftler soluk | Dünya -> Soket |
| 17 | **Sentetik ada üretici** | 100 / 500 / 1k / 5k / 10k nesne; profiller `uniform`, `dense`, `creations`, `lights`, `npc`; tohum girişi; mevcut adayı güvenlik yedeğine alıp üretileni yükler; "gerçekçi 30 günlük bot adası" seçeneği | Hile -> Sentetik ada; CLI `pnpm synth:island --n 5000 --profile dense --seed 7 -o ada.minik` |
| 18 | **Ağ arıza enjektörü** | servis başına (`Account`, `Sync`, `Social`, `Entitlement`, `RemoteContent`, `Moderation`) durum seçici: normal / çevrimdışı / zaman aşımı / %N kopma / gecikme ms / `denied` / `conflict`; `Iap` için: iptal, bekleyen, gecikmiş yanıt, "onay geldi ama süreç öldü", iade | Arıza -> Ağ ve Satın alma |
| 19 | **Bellek arıza enjektörü** | bellek uyarısı olayı gönder; yapay bellek doldurma (N MB); önbellekleri zorla boşalt; WebGL/WebGPU bağlam kaybı tetikle; worker öldür (bake/path/save/merge) | Arıza -> Bellek |
| 20 | **Depolama arıza enjektörü** | `Storage` çağrısı bazında: N. çağrıda hata, `ENOSPC`, yavaş yazma, yazma ortasında "süreç öldü" (uygulamayı bilinçli sonlandırır), boş alan değeri sahteleme, dosyada rastgele bit çevirme | Arıza -> Depolama |
| 21 | **Ekonomi simülatörü (CLI)** | bkz. 12 | `tools/econ-sim` |

### 3.4 Ek araçlar (bu dokümanın eklediği)

Dünya katmanları:

| # | Araç | Ne gösterir | Nasıl açılır |
|---|---|---|---|
| 22 | Chunk / LOD görselleştirici | parsel sınırları; chunk temsil katmanı renkle (yakın/orta/uzak); kirli chunk yanıp söner; yeniden birleştirme kuyruğu ve kare bütçesi kullanımı; nesne başına etkin LOD etiketi; imposter çerçevesi | Dünya -> Chunk |
| 23 | Etkileşim noktası görselleştirici | oturma/kullanma noktaları, yönleri, yaklaşma hücresi, kullanan varlık; erişilemeyen noktalar kırmızı | Dünya -> Etkileşim |
| 24 | NPC / yol görselleştirici | her NPC ve hayvan: program satırı, hedef, durum, hesaplanan yol; yol bulma ızgarası (yürünebilir/engelli); kirli bölge yenilemesi; yol önbelleği isabet oranı; "ekran dışı, simüle edilmiyor" işareti | Dünya -> NPC |
| 25 | Arazi görselleştirici | hücre yükseklik seviyesi rakamı, rampa kenarları, otomatik kenar kalıbı indeksi, su hücreleri, zemin boyası katmanı, bina için "düz mü" denetimi | Dünya -> Arazi |
| 26 | Bölge ve tema görselleştirici | etiketli bölge hücreleri, bölge etiketi (`tag`), parsel teması, etkin müzik/ambiyans katmanı | Dünya -> Bölge |
| 27 | Işık ve gölge görselleştirici | gece ışık bütçesi kullanımı, ışık yarıçapları, gölge kaskadı sınırı, temas gölgesi lekeleri | Dünya -> Işık |
| 28 | Kamera denetçisi | hedef noktası, mesafe, eğim, yaw, FOV; sınır kutusu kıstırması; arazi altı koruması; soluklaştırılan engeller listesi; yay sönümleme durumları | Dünya -> Kamera |
| 29 | Yerleştirme doğrulayıcı izleyicisi | hayalet sürüklenirken canlı: durum (10 durumdan biri), tüm nedenler, önerilen düzeltmeler, hangi kuralın karar verdiği, doğrulama süresi (mikro saniye) | Dünya -> Doğrulayıcı |
| 30 | Oturma (fit) ısı haritası | karakter üzerinde katmanlar arası mesafe: iç içe geçme kırmızı, boşluk mavi; poz seçici (20 anahtar poz); kapsama/ister bit maskeleri; bağlantı çerçeveleri eksenleri | Durum -> Karakter -> Oturma |

Durum denetçileri:

| # | Araç | Ne gösterir | Nasıl açılır |
|---|---|---|---|
| 31 | Komut / olay izleyici | akan liste: `seq`, `gestureId`, komut tipi, yük (katlanır), sonuç (uygulandı/ret + kod), türetilmiş komutlar (girintili), yayınlanan olaylar, süre; süzgeç (sistem, tip, yalnızca retler); "bu noktaya kadar yeniden oynat" | Durum -> Komutlar |
| 32 | Geri al yığını görüntüleyici | ada ve editör yığınları: etiket, ters komut listesi, geçerlilik ön denetimi; yinele yığını | Durum -> Geçmiş |
| 33 | Durum ağacı gezgini | `SaveRoot` dalları salt-okunur; arama; iki an arasında fark (diff); dal boyutu (bayt) | Durum -> Ağaç |
| 34 | Yeniden oynatıcı | anlık görüntü + günlüğü seç, adım adım ya da hızlı oynat; her adımda `check` özeti karşılaştırması; ayrışma noktasında dur | Veri -> Yeniden oynat; CLI `save-inspector replay` |
| 35 | Envanter ve cüzdan denetçisi | para birimleri, malzemeler ve tavanları, tarifler, yetkiler (kaynak: mağaza/önbellek), cüzdan defteri son 200 hareket, idempotent ödül anahtarları | Durum -> Envanter |
| 36 | İlerleme denetçisi | CP dökümü (kaynak türüne göre), AS eşiği, benzersizlik kümesi, azalan verim sayaçları, Eğilim XP, araştırma ağacı durumu, sıradaki açılımlar ve eksik koşulları | Durum -> İlerleme |
| 37 | Koşul değerlendirici | herhangi bir `Condition`/`Objective` JSON'u yapıştır -> ağaç, düğüm düğüm sonuç; "bu içerik neden kilitli" araması | Durum -> Koşul |
| 38 | Yaratım denetçisi | parça listesi, bütçe (parça/detay/hareketli), sağlık göstergesi girdileri (desteksiz, eş düzlemli), `bakedHash`, pişirme süresi ve çıktı üçgen sayısı, modül ağacı; "yeniden pişir", "önbelleği atla" | Durum -> Yaratım |
| 39 | Karantina ve miras görüntüleyici | karantinadaki öğeler (neden, ham veri), yeniden doğrulama düğmesi; miras/yer tutucu nesnelerin listesi ve remap sonucu | Durum -> Karantina |
| 40 | Koleksiyon / keşif / etkinlik denetçisi | bulunanlar, sayfa ödülleri, keşif koşulları (gece/hava/mevsim), etkinlik penceresi ve jeton durumu | Durum -> Koleksiyon |
| 41 | Girdi / jest durum denetçisi | dokunma noktaları (daire + kimlik), jest makinesi durumu, eşikler (8 px / 120 ms / 350 ms) canlı sayaç, son 20 geçiş, üretilen niyet; "nesne jesti neden iptal oldu" | Başarım -> Girdi |
| 42 | Ses karıştırıcı denetçisi | 7 veri yolu seviyeleri, etkin müzik katmanları (temel, bölge, gün evresi, etkinlik), çalan örnek sayısı, son tetiklenen ses ve nedeni | Durum -> Ses |
| 43 | Özellik bayrağı paneli | tüm bayraklar, kaynakları (derleme / `flags.json` / yerel geçersiz kılma), aç/kapa; 1.5 yüzeylerini (Dünya alt sekmeleri) sahte sunucuyla deneme | Hile -> Bayraklar |
| 44 | Sahte sunucu paneli | `testkit/fake-server` tarayıcı içi örneği: sahte arkadaş, sahte ziyaret, sahte tepki, ikinci cihaz kaydı üret (çatışma senaryosu), moderasyon yanıtı seç | Hile -> Sahte sunucu |
| 45 | Analitik ve tanılama görüntüleyici | yerel halka tampon olayları (ad, alanlar, zaman), huni özeti; tanılama günlüğü; "cihazdan çıkan istek" sayacı (0 olmalı) | Veri -> Günlükler |

Arayüz ve içerik:

| # | Araç | Ne gösterir | Nasıl açılır |
|---|---|---|---|
| 46 | Yerleşim kaplaması | güvenli alan sınırları, dokunma hedefi kutuları (48/64 dp altı kırmızı), hedefler arası boşluk, taşan metin işareti, DOM düğüm sayısı | Başarım -> Yerleşim |
| 47 | Dil ve metin araçları | dil paketi anında değiştir (`tr`, `pseudo-long`, `pseudo-rtl`, `pseudo-cjk`, `empty`); anahtar adlarını göster; eksik anahtar vurgusu; metin ölçeği kaydırıcısı; etiketler aç/kapa | Hile -> Dil |
| 48 | Erişilebilirlik simülatörü | renk körü filtreleri (3 tür), yüksek karşıtlık, azaltılmış hareket/efekt, sol/sağ el düzeni, tek parmak kipi | Hile -> Erişilebilirlik |
| 49 | İçerik tarayıcı | tüm tanımlar: arama/etiket; küçük resim, `spatial` özeti, kilit koşulu, tarif; "adaya koy", "ver", "Geo Studio'da aç" (tarayıcıda) | Veri -> İçerik |
| 50 | İkon galerisi | tüm eylem/durum ikonları 24/32/48/64 px, açık/koyu zemin, animasyonlu önizleme, silüet kipi, en benzer 3 komşu, sözlük kavramı ve tanıma testi sonucu | Veri -> İkonlar |
| 51 | Öğretici denetçisi | adım bayrakları, etkin ipucu, parmak hayaleti hedefi; adım atla/geri al/sıfırla | Hile -> Öğretici |
| 52 | Kalite profili paneli | düşük/orta/yüksek/azaltılmış zorla; uyarlamalı kaliteyi dondur; gölge, parçacık, iskeletli karakter sınırlarını tek tek değiştir; WebGPU/WebGL2 yolunu zorla (yeniden başlatır) | Başarım -> Kalite |
| 53 | Ekran görüntüsü ve hata paketi | tek dokunuş: ekran görüntüsü + anlık kayıt (`.mks`) + son 200 komut + tanılama günlüğü + cihaz bilgisi + etkin katmanlar -> tek zip, sistem paylaşım sayfası | menü başlığındaki düğme; tarayıcıda `F9` |
| 54 | Kamera yolu kaydedici | performans testleri için betikli yol kaydet/oynat (yakın, orta, genel bakış, hızlı kaydırma) | Başarım -> Kamera yolu |
| 55 | Oynatma testi kipi | dokunuş dizisi ve ekran kaydı (yüz/ses yok), takılma işaretçisi düğmesi (yürütücü için gizli köşe dokunuşu), oturum özeti dışa aktarımı (docs/50 §3.5.3) | Hile -> Oynatma testi |

### 3.5 `tools/` altındaki araçlar (oyun dışı)

| Araç | Tür | Ne yapar / ne gösterir | Nasıl çalıştırılır |
|---|---|---|---|
| `econ-sim` | CLI + HTML rapor | 5 profil x 180 gün Monte Carlo + uzun ufuk koşusu; AS eğrisi, darboğaz, enflasyon, alarm; içerik tablolarını doğrudan `content/` altından okur, core ekonomi kodunu çalıştırır (formül kopyası yok) | `pnpm econ:sim` |
| `thumb-baker` | CLI (başsız render) | nesne küçük resimleri, atlaslar, temas sayfaları (docs/48 §3.6) | `pnpm content:build` adım 4; tek nesne için `pnpm thumbs <id>` |
| `icon-forge` | CLI + tarayıcı önizleme | eylem/durum ikon reçetelerinden SVG + raster; kalite kapıları raporu (okunabilirlik, silüet, ayırt edilebilirlik matrisi, renk körü) | `pnpm icons:build`, `pnpm icons:check`, `pnpm icons:preview` |
| `geo-studio` | tarayıcı uygulaması | reçete canlı önizleme, parametreler, LOD, türetilen kaplamalar, stil denetçisi, karakter/animasyon/bina kipleri (docs/48 §3.12) | `pnpm geo:studio` |
| `fit-tester` | CLI + HTML rapor | ikili kombinasyon x 20 poz oturma testi; ısı tablosu; temas sayfaları (docs/49 §3.10) | `pnpm fit:test [--part <id>]` |
| `synth-island` | CLI | sentetik ada kayıt dosyası üretir (bkz. araç 17) | `pnpm synth:island` |
| `save-inspector` | CLI + tarayıcı görüntüleyici | kayıt/günlük/`.minik`/plan dosyasını açar: başlık dökümü, bölüm boyutları, şema ve makullük sonuçları, karantina, migration deneme, iki kayıt arası fark, günlük yeniden oynatma, ada üstten görünüm önizlemesi; bozuk dosyada olabildiğince kurtarma dökümü | `pnpm save:inspect <dosya> [verify\|diff\|replay\|migrate\|dump\|blueprint]` |
| `content-check` | CLI | doğrulayıcı kuralları (docs/48 §3.7); tek tanım ya da tümü; kural süzgeci | `pnpm content:check [--rule V-B01]` |
| `layout-sweep` | CLI (Playwright) | 6 ekran x 5 dil x metin ölçeği taraması; bulgu listesi + ekran görüntüleri | `pnpm test:layout` |
| `bot` | CLI | başsız botlar (ilk 60 dk, kaos, QA botları Q01–Q22) | `pnpm bot <ad> [--seed N]`, `pnpm qa:object <id>` |
| `perf-run` | CLI | sentetik ada + kamera yolu ölçümü (tarayıcı); cihazda betikli koşu ve ölçüm dosyası çekme | `pnpm test:perf`, `pnpm perf:device` |
| `store-shots` | CLI (Playwright) | mağaza ekran görüntüsü otomasyonu, dil paketinden | `pnpm store:shots` |

Ortak CLI kuralları: çıkış kodu 0 = temiz; makine okunur çıktı `--json`; her araç `--seed` alır ve aynı tohumla aynı çıktıyı verir; araçlar core ve content paketlerini doğrudan kullanır, kural kopyalamaz.

### 3.6 Durum yazan araçların kuralları

| Kural | Açıklama |
|---|---|
| Komut | her yazma `debug.<eylem>` komutudur; şeması vardır; günlüğe yazılır |
| İşaret | ilk `debug.*` komutunda `integrity.debugTouched = true`; tanılama ekranında görünür |
| Güvenlik yedeği | yıkıcı araçlar (sentetik ada, sıfırlama, "her şeyi aç") önce güvenlik anlık görüntüsü alır; menüde "aracı geri al" düğmesi |
| Doğrulama atlanmaz | `debug.grant` bile tavan ve şema denetiminden geçer; tavanı aşmak için ayrı, açıkça adlandırılmış `debug.forceInvalid` komutu vardır ve yalnızca makullük/karantina testleri için kullanılır |
| Bayrak | `debug.*` handler'ları yalnızca `__DEV__` derlemesinde kayıt defterine girer; üretimde günlükte böyle bir komut görülürse yeniden oynatma orada durur |
| Arıza enjektörü | durum yazmaz; port uygulamalarını saran "arıza katmanı"dır (DI ile takılır). Üretim bileşim kökünde bu katman yoktur |

### 3.7 Üretimde kalan tek ekran: tanılama ve destek

Yer: Ayarlar -> ebeveyn kapısı -> Destek. Salt-okunur; durum yazmaz.

| Bölüm | İçerik |
|---|---|
| Destek kodu | 8 karakter: uygulama derlemesi + son hata sınıfı + kısa özet (docs/39 §3.6.4). Kişisel veri içermez |
| Sürüm | uygulama derlemesi, `saveVersion`, `contentVersion`, cihaz sınıfı, render yolu, WebView/OS sürümü |
| Kayıt durumu | son başarılı yazma zamanı, anlık görüntü ve yedek sayıları, karantina sayısı, boş alan, "kayıt bekliyor" durumu |
| Sistem `diagnostics()` | her sistemin kısa öz durumu (plan §7.9): sayaçlar, son hata kodu |
| Eylemler | "Tanılama dosyasını paylaş" (günlük + özet; kayıt dosyası **ayrı** onayla eklenir), "Anlık yedek al", "Adamı dışa aktar", "Satın alımları geri yükle" |
| Bilgi | "Adan bu cihazda saklanır"; cihazdan veri çıkmadığı bilgisi |

Tanılama günlüğü: halka (2 x 256 KB), satır başına yapılandırılmış kayıt (`t`, `sys`, `ev`, kod, sayısal alanlar). Serbest metin, oyuncu adı, yaratım adı, dosya yolu içindeki kullanıcı adı **yazılmaz** (günlük yazıcı şeması bunu engeller).

## 4. Veri

Hata ayıklama komutları (yalnızca geliştirici derlemesi):

```json
[
  { "type": "debug.grant", "payload": { "rewards": [ { "kind": "material", "id": "res.raw.wood_01", "n": 40 },
                                                     { "kind": "currency", "id": "cur.soft.sikke_01", "n": 1000 } ] } },
  { "type": "debug.setClock", "payload": { "phase": "night", "dayCountAdd": 1, "weather": "rain" } },
  { "type": "debug.setDeviceDate", "payload": { "y": 2027, "m": 3, "d": 21 } },
  { "type": "debug.questSet", "payload": { "id": "qst.story.sailor_02", "step": 0, "complete": true } },
  { "type": "debug.setLevel", "payload": { "as": 14 } },
  { "type": "debug.loadSynthetic", "payload": { "n": 5000, "profile": "dense", "seed": 7 } }
]
```

Arıza katmanı yapılandırması:

```json
{ "storage": { "failOnCall": 5, "error": "ENOSPC", "killAfterWrite": false, "freeSpaceMb": 3 },
  "iap": { "mode": "delayed", "delayMs": 20000, "killBeforeAck": true },
  "sync": { "mode": "flaky", "dropPct": 30, "latencyMs": 1500 },
  "memory": { "warnEverySec": 45, "ballastMb": 120 },
  "render": { "loseContextAfterSec": 30 } }
```

Hata paketi içeriği (araç 53):

```
bug-<derleme>-<zaman>.zip
  shot.png                 ekran görüntüsü (etkin katmanlarla)
  save.mks                 anlık kayıt
  journal-tail.json        son 200 komut (çözülmüş)
  diag.log                 tanılama günlüğü
  device.json              cihaz sınıfı, OS/WebView, render yolu, kalite profili, bayraklar
  overlays.json            etkin hata ayıklama katmanları, kamera durumu
  perf.json                son 120 kare süresi, bellek, çizim sayaçları
```

Sistem `diagnostics()` çıktısı (örnek):

```json
{ "sys": "save", "ok": true, "lastWriteOkAt": 1790000000000, "lastSeq": 8841, "snapshots": 3, "daily": 7,
  "quarantine": 0, "pendingFailures": 0, "freeMb": 2140, "lastError": null }
```

Ekran katmanı renk anahtarı (renk körü güvenli; her renk ayrıca desenle ayrılır):

| Katman | Dolgu / çizgi |
|---|---|
| Ayak izi dolu | düz dolgu, katmana göre 4 ton |
| Ayrılmış hücre | çapraz tarama |
| Çarpışma AABB / OBB | düz tel kafes / kesik tel kafes |
| Kesişim | yoğun tarama |
| Soket | tipine göre biçim: düz = kare, kenar = çizgi, direk = daire, delik = halka, menteşe = yay, ray = çift çizgi, askı = üçgen |
| Desteksiz parça | mor kontur + noktalı dolgu |

## 5. Hata durumları

| Durum | Neden | Önleme | Tespit | Kurtarma |
|---|---|---|---|---|
| Hata ayıklama kodu üretime sızdı | yapılandırma hatası | derleme zamanı bayrağı; ağaç sarsma | sürüm adayı paket taraması: `debug.`, `__minik`, araç dizgileri 0 eşleşme; paket boyutu farkı | yayın engellenir |
| Hata ayıklama kaydı gerçek ilerleme sanıldı | geliştirici cihazında oynanan kayıt | `debugTouched` işareti | tanılama ekranı; 1.5'te sunucu | kayıt normal kullanılır, yalnızca işaretlidir |
| Araç oyunu yavaşlatıp ölçümü bozuyor | katman çizimi maliyeti | ölçüm kipinde yalnızca sayaçlar; katmanlar kapalıyken sıfır maliyet | FPS aracının "katman maliyeti" satırı | performans ölçümü katmansız yapılır (`perf-run` zorlar) |
| Arıza enjektörü açık unutuldu | insan hatası | etkin enjektör ekranda kalıcı şerit; oturum kapanınca sıfırlanır | şerit | yeniden başlat |
| Araç durumu bozdu (`forceInvalid`) | bilinçli test | güvenlik yedeği | makullük denetimi | "aracı geri al" |
| Görselleştirici durumla ayrışık gösteriyor | araç hatası | araç veriyi durumdan ve türetilmiş indeksten ayrı ayrı okuyup farkı gösterir | fark uyarısı | araç ya da indeks hatası olarak kayda geçer |
| Büyük adada araç çöküyor | 10k nesne katmanı | görünür chunk sınırı; nesne sayısı tavanı | — | "yalnızca seçili" kipi |
| `save-inspector` bozuk dosyada çöküyor | savunmasız okuma | oyunun yükleyicisiyle aynı savunmalı kod yolu | bozuk altın kümesiyle test | kısmi döküm |
| Tanılama günlüğünde kişisel veri | serbest metin yazımı | yapılandırılmış şema; metin alanı yok | günlük şema testi + örnek tarama | alan kaldırılır |
| Gizli menü çocuk tarafından açıldı (beta) | jest keşfi | beta'da bayrak + ebeveyn kapısı; mağaza derlemesinde kod yok | — | — |
| Sahte cihaz tarihi unutuldu | insan hatası | sahte tarih etkinken HUD'da işaret; kayda yazılmaz (oturumluk) | işaret | yeniden başlat |

## 6. Test ve kabul ölçütleri

- Brifin 97. bölümündeki 15 aracın her biri §3.2'de tanımlıdır ve dikey dilimde çalışır (dikey dilim kapsamı: "hata ayıklama menüsü").
- Her görselleştirici için görsel duman testi: sabit sahnede katman açılır, ekran görüntüsü referansla karşılaştırılır.
- Her `debug.*` komutunun şeması ve birim testi vardır; hepsi değişmez denetimlerinden geçer (`forceInvalid` hariç).
- Üretim derlemesi taraması: hata ayıklama dizgileri, `debug.*` handler'ları, arıza katmanı, `window.__minik` 0 eşleşme (CI, sürüm adayı).
- Katmanlar kapalıyken kare başına ek maliyet 0 (ölçüm); açıkken maliyet FPS aracında ayrı satır.
- `save-inspector verify` altın arşivdeki her dosyada oyunun yükleyicisiyle aynı sınıflandırmayı verir (eşdeğerlik testi).
- Arıza enjektörüyle docs/49 §3.19'daki K01–K45 senaryolarının elle yeniden üretimi mümkün (her senaryo için araç adımı `docs/kapilar` altındaki yeniden üretim tablosunda).
- Hata paketi (araç 53) tek başına bir hatayı başka makinede yeniden üretmeye yeter: paketten kayıt yüklenir, son komutlar oynatılır.
- Tanılama günlüğü şema testi: serbest metin alanı yok.
- Geo Studio, fit-tester, icon-forge, thumb-baker G2 kapısında çalışır durumda (plan Faz 2).

## 7. Bağımlılıklar

docs/46 (komut hattı, DI, port sarmalayıcıları, bayraklar), docs/39 (kayıt biçimi, makullük, karantina, destek kodu), docs/47 (durum şeması), docs/48 (Geo Studio, doğrulayıcı, küçük resim ve ikon üretimi), docs/49 (test kimlikleri, kenar senaryoları), docs/50 (QA botları, hata kaydı, oynatma testi kipi), docs/14–15 (doğrulayıcı durumları, soket, destek), docs/18–19 (kamera, jest makinesi), docs/20–21 (NPC, hayvan), docs/24 (ekonomi simülatörü hedefleri), docs/37–38 (bütçe çizgileri, kalite profilleri), docs/43 (analitik olayları), docs/12 (oturma).

Plandaki çelişki/boşluklar (G0'da kapatıldı):

| # | Konu | G0 kararı |
|---|---|---|
| 1 | "Zaman kaydırıcı" aracı istenir (brif 97, plan §9) ama oyunda zamanlayıcı yok (K15) | G0'da kapatıldı: araç oyun saati, gün sayacı, sahte cihaz tarihi ve oynama süresini kaydırır; bekleme atlatma işlevi yoktur. İnci 3 dk geri al penceresi ve ebeveyn kapısı 30 sn bekleme güvenlik gecikmesidir, zamanlayıcı sayılmaz (bu dosya uyumlu) |
| 2 | Plan §7.9 "her sistem `diagnostics()` verir (destek kodu ekranı)" der; ekranın yeri ve içeriği tanımsız | G0'da kapatıldı: §3.7 (bu dosya uyumlu) |
| 3 | Ekonomi simülatörü "CLI" olarak geçer; oyun içi karşılığı belirsiz | G0'da kapatıldı: simülasyon yalnızca CLI; oyun içinde yalnızca gerçek eğri ile hedef karşılaştırması (bu dosya uyumlu) |
| 4 | Hata ayıklama ile değişen kaydın 1.5'te sunucuca kabulü | G0'da kapatıldı: `integrity.debugTouched` alanı (docs/47 §4.2.1 `meta.integrity`) (bu dosya uyumlu) |
| 5 | Gizli menünün nasıl açılacağı planda yok | G0'da kapatıldı: §3.1 (bu dosya uyumlu) |
| 6 | Beta geri bildirim düğmesi (madde 96) ile hata paketi aracının ilişkisi | G0'da kapatıldı: aynı paketleyici; beta'da kayıt dosyası ayrı onayla eklenir (bu dosya uyumlu) |
| 7 | `tools/` listesinde `layout-sweep`, `content-check`, `bot`, `perf-run`, `store-shots` yok | G0'da kapatıldı: §3.5'te eklendi (plan §9 ve §5.5'teki işlevlerin araç karşılıkları) (bu dosya uyumlu) |

## 8. Yeni sabitler (öneri)

| Ad | Değer | Açıklama |
|---|---|---|
| Gizli menü jesti | üç parmak 1 sn; ya da AS rozetine 5 hızlı dokunuş | geliştirici derlemesi |
| Tarayıcı kısayolları | `F2` menü, `F9` hata paketi | web-dev |
| Menü sekmeleri | 6 (Dünya, Durum, Başarım, Hile, Arıza, Veri) | — |
| Araç sayısı | 55 oyun içi + 12 `tools/` | §3.2–3.5 |
| FPS grafiği penceresi | 120 kare | — |
| Bellek eğim penceresi | 30 sn | — |
| Komut izleyici tamponu | 500 işlem | bellek içi |
| Hata paketi komut kuyruğu | son 200 komut | — |
| Tanılama günlüğü | 2 x 256 KB halka | docs/39 ile aynı |
| Katman nesne tavanı | 2.000 (üstünde "görünür chunk" kipine düşer) | — |
| Oyun saati hız çarpanları | x1, x10, x60 | zaman kaydırıcı |
| Sentetik ada boyutları | 100, 500, 1k, 5k, 10k | plan §9 |
| Sentetik ada profilleri | `uniform`, `dense`, `creations`, `lights`, `npc` | docs/49 §3.8 |
| Destek kodu | 8 karakter | docs/39 |
| `integrity.debugTouched` | boolean | hata ayıklama görmüş kayıt işareti |
