# 31 — Foto Modu

> Kapsam: **1.0** = foto modunun tüm özellikleri (serbest kamera, UI gizleme, saat/ışık, poz/emote, filtre, çerçeve, başlık seçimi, filigran, 4 çıktı oranı, tilt-shift), ekran dışı yüksek çözünürlük render, oyun içi albüm, foto görevleri, ziyarette foto. **1.1** = 6–10 sn otomatik yörünge klibi. **1.2** = Sahne modu ile çok kareli sayfa (docs/14 kapsamında; burada yalnızca çıktı hattı). **Çevrim içi (1.5+)** = foto modunun kendisi değişmez; yalnızca çıktının gidebileceği yerler artar (docs/30, docs/28).

---

## 1. Amaç ve ilkeler

1. **Ada kendiliğinden fotojeniktir; foto modu bunu tek dokunuşa indirir.** Varsayılan ayarlarla deklanşöre basan 5 yaşındaki çocuk paylaşılabilir bir kare elde eder.
2. **Önizleme = çıktı.** Ekranda görülen kadraj, filtre ve çerçeve çıktıyla aynıdır; yalnızca çözünürlük ve kenar yumuşatma artar.
3. **Çıktı cihazdan bağımsızdır.** Ekran dikey kilitli olsa da 16:9 çıktı alınır; çıktı çözünürlüğü ekran çözünürlüğüne bağlı değildir (ekran dışı render).
4. **Oyun kuralı değiştirmez.** Foto modu durumu okur, yazmaz. Tek yazdıkları: albüm kaydı, foto görevi ilerlemesi, Ada Günlüğü sayfası (1.1).
5. **Bütçe içinde kalır.** Çekim anında kalite yükselir ama bellek tepe değeri bütçelidir; yetmezse çıktı kademesi sessizce düşer, çökme olmaz.
6. **Metinsiz kullanılabilir.** Her ayar resimli; kaydırıcıların düğme karşılığı var.
7. **Serbest metin üretmez.** Başlık ve alt yazı yazılmaz, seçilir (docs/32).

---

## 2. Kararlar

| Karar | Bu dosyadaki sonucu |
|---|---|
| K2 | Telefon dikey kilitli; çıktı oranları 9:16, 1:1, 4:5, 16:9. Foto modu önizlemesi seçilen orana göre maskelenir. |
| K1 | Babylon.js; ekran dışı render hedefi + karo (tile) render. WebGPU ve WebGL2 yolları aynı sonucu üretir. |
| K15 | Çekim "bekleme" değildir; 1–4 sn'lik "kart basılıyor" animasyonu gerçek işlem süresini örter, atlanamaz ama sayaç gösterilmez. |
| K16 | Foto modunda gün evresi ve hava serbest seçilir (Gök Kadranı açılmamış olsa da). Seçim yalnızca foto modu süresince geçerlidir. |
| K18, K19 | Tüm denetimler özgün ikonlu; filtre ve çerçeve seçimleri küçük canlı önizlemedir. |
| Plan §3.13 | Serbest kamera (yörünge, yükseklik, FOV), UI gizle, saat/ışık, poz/emote, filtre, çerçeve, başlık + alt yazı, filigran aç/kapa, çıktı oranı; ucuz tilt-shift, gerçek DoF yok. |
| Plan §6 | Bloom yok (min cihaz); post: vinyet + isteğe bağlı tilt-shift + LUT. |
| Plan §12 | Hava/ışık için serbest kaydırıcı yalnızca foto modunda. |
| Plan §13 madde 64 | Paylaşım kartı için ekran dışı yüksek çözünürlük render (MVP). |
| Plan §3.3 | Foto Stüdyosu binası (1.2; docs/10 §3.2) poz, filtre ve çerçeve **çeşidi** açar; foto modunun kendisi kilitli değildir (K20 ruhu). |

---

## 3. Kurallar ve akışlar

### 3.1 Giriş, çıkış, durum makinesi

Giriş: HUD köşesindeki kamera düğmesi (ilk 20–30. dakikada yönlendirilmiş ilk fotoğrafla açılır, docs/61). Ayrıca: yaratım bağlam halkası -> "fotoğrafını çek", ziyaret HUD'ı, Atölye editörü (yaratım portresi).

```
OFF -> ENTER (0.3 sn geçiş; HUD kayar, kadraj maskesi iner)
ENTER -> FRAMING
FRAMING <-> PANEL(kamera | ışık | karakter | görünüm | çıktı)
FRAMING -> UI_HIDDEN -> FRAMING            (boş yere dokun: gizle / geri getir)
FRAMING -> CAPTURING -> REVIEW
REVIEW -> FRAMING                           (yeniden çek)
REVIEW -> ALBUM_SAVED -> (Paylaş: docs/30 | Kart yap | Günlüğe ekle | Devam)
herhangi -> EXIT -> OFF                     (geri düğmesi; kamera oyun konumuna yumuşakça döner)
```

Kurallar:

1. Girişte oyun kamerasının durumu saklanır; çıkışta aynen dönülür.
2. Foto modunda yerleştirme ve seçim jestleri kapalıdır; nesneye dokunmak onu **odak hedefi** yapar.
3. Dünya varsayılan olarak **canlıdır** (yapraklar, su, sakinler hareket eder). "Dondur" düğmesi tüm animasyon saatlerini durdurur; dondurulmuş karede kamera serbestçe gezer.
4. Uygulama arka plana geçerse foto modu durumu atılır (kalıcı değildir); albüme yazılmış kareler güvendedir.
5. Foto modu ayarları (son filtre, oran, filigran) oyuncu ayarlarında saklanır; kamera konumu saklanmaz.

### 3.2 Kamera

| Parametre | Oyun kamerası (docs/18) | Foto modu |
|---|---|---|
| FOV | 25° sabit | 15°–50°, 1° adım (varsayılan 25°) |
| Eğim | 15°–80° | 5°–88° |
| Hedefe mesafe | 3 m – "tüm ada + %15" | 1.2 m – "tüm ada + %40" |
| Yuvarlanma (ufuk eğimi) | yok | -15°..+15°, 1° adım; 0°'da mıknatıs |
| Hedef noktası | ada sınır kutusu içinde | ada sınır kutusu + 4 m (kıyıdan adaya bakış için) |
| Alt sınır | arazi + 0.5 m | arazi + 0.3 m; su yüzeyinin altına inemez |
| Hedef yüksekliği | arazi | 0–20 m kaydırıcı (yüksek kulelerin tepesi için) |

Jestler oyun kamerasıyla aynıdır (tek parmak kaydır, çimdik zoom, burma yaw, iki parmak dikey eğim). Ek olarak **Kamera paneli**: FOV kaydırıcısı (geniş/dar açı piktogramı), yükseklik, ufuk eğimi, "düzelt" düğmesi. Her kaydırıcının iki yanında artı/eksi düğmesi vardır (64 dp, tek parmak).

**Kadraj ön ayarları** (tek dokunuş; kamera 0.4 sn'de yumuşakça geçer):

| Kimlik | Ne yapar |
|---|---|
| `photo.preset.island_overview_01` | tüm ada, eğim 45°, yaw 45° |
| `photo.preset.character_close_01` | karakter göğüs planı, FOV 35° |
| `photo.preset.orbit_focus_01` | seçili nesne/yaratım sınır kutusuna sığdır, eğim 30° |
| `photo.preset.low_angle_01` | karakter göz hizası, eğim 8°, FOV 40° |
| `photo.preset.top_down_01` | eğim 88°, harita görünümü |
| `photo.preset.zone_fit_01` | etiketli bölgenin sınır kutusuna sığdır |

**Engel soluklaştırma:** oyun kamerasındaki "araya giren nesneyi soluklaştır" davranışı foto modunda **kapalıdır** (çıktıda yarı saydam ağaç istenmez). Kamera nesnenin içine girerse yakın kırpma düzlemi 0.1 m'dir; iç yüzeyler pişirmede ayıklandığından (plan §4.9) nesne içi görüntü boş kalabilir — kamera çarpışma kutularından 0.2 m dışarı itilir.

**Yardımcılar:** üçte bir ızgarası (aç/kapa), kadraj maskesi (seçili oranın dışı %60 karartılır), güvenli alan kılavuzu (docs/30 §3.3 kural 4). Yardımcılar çıktıda yer almaz.

### 3.3 Işık, zaman, hava

| Denetim | Aralık | Not |
|---|---|---|
| Gün evresi | gün doğumu, gündüz, gün batımı, gece: 4 büyük düğme | metinsiz hızlı seçim |
| İnce ayar | 0–1439 (40 dk'lık döngünün dakika karşılığı değil; gün içi konum, 1.440 adım) | kaydırıcı; güneş yönü ve LUT evreler arası ara değerlenir |
| Güneş yönü (yaw) | 0–359°, 15° adım | gölge yönünü kadraja göre çevirmek için; yalnızca foto modunda |
| Hava | açık, parçalı, sisli, yağmurlu, karlı (tema izin veriyorsa) | ön ayar; serbest parçacık ayarı yok |
| Ada ışıkları | otomatik / açık / kapalı | gece olmasa da fenerler yakılabilir |

Seçimler oyun durumuna yazılmaz; çıkışta oyunun kendi evresi geri gelir. Gece çekiminde ışık veren nesne bütçesi oyunla aynıdır (docs/37); çekim anında bütçe yükseltilmez (önizleme = çıktı ilkesi).

### 3.4 Karakter, sakinler, hayvanlar

| Denetim | Kural |
|---|---|
| Karakteri göster/gizle | varsayılan göster |
| Konum | foto modunda zemine dokun -> karakter oraya yürür (yol varsa) veya "buraya koy" (dondurulmuşken ışınlanır) |
| Yön | kameraya bak / serbest (15° adım) |
| Poz | duran poz listesi; seçilince karakter pozda kalır |
| Emote | kısa hareket; deklanşör emote'un "tepe karesinde" otomatik tetiklenebilir ("en iyi an" anahtarı) |
| Yüz ifadesi | 8 ifade (docs/36 §3.7: nötr, mutlu, odaklanmış, şaşkın, uykulu, düşünen, çaba, lezzet) |
| Hayvanlar | "yanıma çağır" / "olduğu yerde" / "gizle" |
| Sakinler | "kameraya baksın" / "işine devam etsin" / "gizle" |
| Etkileşim noktası | karakter bir nesneyi kullanırken (otur, oku, salıncak) foto moduna girilirse o etkinlik sürer |

Başlangıç seti (bina gerektirmez): 6 poz, 4 emote, 8 ifade. Eğilimler (1.0) ve Foto Stüdyosu seviyeleri (1.2; docs/10 §3.2) yeni poz/emote **çeşidi** açar (docs/10, docs/12). Ziyarette yalnızca ziyaretçinin kendi karakteri pozlanır; ev sahibinin sakinleri ve karakteri için "kameraya baksın / gizle" kullanılabilir.

### 3.5 UI gizleme

- Boş alana tek dokunuş: tüm paneller, kadraj maskesi dışındaki her şey gizlenir; deklanşör %30 opaklıkta küçük bir halka olarak kalır.
- Tekrar dokunuş: geri gelir.
- Ses düğmesiyle çekim (donanım tuşu) desteklenmez (platform kısıtları; tutarsız).
- UI gizliyken jestler çalışmaya devam eder.

### 3.6 Filtreler

Filtre = 16x16x16 renk arama tablosu (LUT şeridi, 256x16 px) + isteğe bağlı doku bindirmesi + vinyet ön değeri. Veri tanımlıdır (`content/photo/filters/*.json`).

| Kimlik | Görünüm | Açılım |
|---|---|---|
| `photo.filter.none_01` | filtresiz | başlangıç |
| `photo.filter.warm_01` | sıcak, hafif turuncu | başlangıç |
| `photo.filter.cool_01` | serin, hafif mavi | başlangıç |
| `photo.filter.pastel_01` | doygunluk düşük, açık tonlar | başlangıç |
| `photo.filter.toy_01` | doygunluk yüksek + güçlü tilt-shift ön değeri | Foto Stüdyosu L1 (1.2) |
| `photo.filter.vintage_01` | soluk, sarımsı | Foto Stüdyosu L2 (1.2) |
| `photo.filter.mono_01` | siyah-beyaz | Foto Stüdyosu L2 (1.2) |
| `photo.filter.sepia_01` | sepya | Foto Stüdyosu L3 (1.2) |
| `photo.filter.paper_01` | kâğıt dokusu bindirmesi | Foto Stüdyosu L3 (1.2) |
| `photo.filter.night_glow_01` | gece için kontrast + ışık kaynaklarında ton kaydırma | Gözlemevi L2 |

Foto Stüdyosu 1.0'daki 16 bina arasında değildir (1.2; docs/10 §3.2); 1.0'da 5 filtre (4 başlangıç + `night_glow_01`) vardır, Foto Stüdyosu filtreleri binayla birlikte 1.2'de gelir.

Kurallar: filtre şiddeti 0–100 (10'luk adım); LUT özgün kare ile doğrusal karıştırılır. Filtreler gün evresi LUT'unun **üstüne** uygulanır. Mevsim/etkinlik filtreleri içerik paketiyle gelir; kaçırılan etkinliğin filtresi Anı Dükkânı'nda kalır.

### 3.7 Derinlik hissi: tilt-shift ve vinyet

| Parametre | Aralık | Varsayılan |
|---|---|---|
| Tilt-shift | kapalı / açık | kapalı (`toy_01` filtresinde açık) |
| Odak bandı merkezi | kadraj yüksekliğinin %10–%90'ı | odak hedefinin ekran y konumu |
| Odak bandı genişliği | %15–%60 | %30 |
| Bulanıklık şiddeti | 0–100 | 50 (çıktı kısa kenarının %1,2'si yarıçap) |
| Vinyet | 0–100 | 20 |

Tilt-shift ekran-uzayı, dikey konuma bağlı, iki geçişli ayrılabilir bulanıklıktır; derinlik tamponu kullanılmaz (gerçek DoF yok). Odak bandı, kadrajda parmakla yukarı/aşağı sürüklenen yarı saydam şeritle ayarlanır. Bulanıklık yarıçapı **çıktı çözünürlüğüne oranlıdır**; önizleme ve çıktı aynı görünür.

### 3.8 Çerçeve, başlık, alt yazı

**Çerçeveler** veri tanımlı bindirmelerdir (`content/photo/frames/*.json`): şipşak kart, pul kenarı, kartpostal, film şeridi, kâğıt yırtığı, mevsim çerçeveleri. Başlangıç: 3 çerçeve; koleksiyon sayfaları (1.0) ve Foto Stüdyosu (1.2) yenilerini açar. Çerçeve kadrajı küçültür; önizleme bunu gösterir.

**Başlık ve alt yazı yazılmaz, seçilir:**

| Kaynak | Örnek | Kural |
|---|---|---|
| Ada adı | "{islandName}" | `nameStatus` uygunsa yazı, değilse amblem |
| Yaratım adı | odaklanan yaratımın adı | aynı |
| Hazır cümleler | "Ben yaptım", "Minik köşem", "Bugün adamda", "Gün batımı" (24 cümle, ICU anahtarı) | her dilde çevrilir |
| Kelime seçici | sıfat + isim | docs/32 §3.4 |
| Amblem | yazısız | her zaman kullanılabilir |
| Boş | başlık yok | varsayılan |

Klavyeyle serbest başlık **yoktur** (plan §3.12 serbest metin yüzeylerini üçle sınırlar; docs/32 §3.1). Başlık, çerçevenin tanımladığı yuvaya basılır; çerçeve yoksa alt bant şablonu kullanılır (docs/30 kart katmanı).

### 3.9 Filigran

- Sağ alt köşede oyun işareti + "Minik Ada" yazısı; kısa kenarın %9'u genişliğinde; %85 opaklık.
- Aç/kapa: Çıktı panelinde. Varsayılan açık. Kapatmak serbesttir ve bedelsizdir (oyuncunun eseri oyuncunundur).
- Filigran bağlantı, QR veya mağaza adresi içermez (1.0).
- Ziyarette çekilen fotoğrafta filigran kapatılamaz ve yanına ev sahibinin amblemi eklenir (başkasının adasını kendi adasıymış gibi göstermeyi azaltır).

### 3.10 Çıktı oranları ve çözünürlük

| Kademe | 9:16 | 1:1 | 4:5 | 16:9 | Kimlere |
|---|---|---|---|---|---|
| Standart | 1080x1920 | 1080x1080 | 1080x1350 | 1920x1080 | tüm cihazlar |
| Yüksek | 1440x2560 | 1440x1440 | 1440x1800 | 2560x1440 | min cihaz katmanı |
| Yüksek | 2160x3840 | 2160x2160 | 2160x2700 | 3840x2160 | orta ve amiral katman |

- Varsayılan kademe: Standart. "Yüksek" Çıktı panelinde büyük/küçük kare piktogramıyla seçilir.
- Paylaşım kartları (docs/30) her zaman Standart kademede üretilir (hedef uygulamalar zaten yeniden sıkıştırır); Yüksek yalnızca albüm/galeri içindir.
- Biçim: JPEG, kalite 0.92, sRGB. Alfa kanalı yoktur. Yaratım portresi "şeffaf zemin" seçeneğinde PNG (yalnızca 1:1, Standart).
- Üst veri yazılmaz (docs/30 §3.2 kural 6).

### 3.11 Oyun içi albüm

| Kural | Değer |
|---|---|
| Konum | uygulama veri dizini `media/album/` (OS yedeğine **dahil değil**, docs/41 §3.8) |
| Kapasite | 200 kare veya 300 MB, hangisi önce dolarsa |
| Dolunca | yeni çekim engellenmez; çekimden sonra "yer aç" ekranı: oyuncu silinecekleri **kendi seçer**. Otomatik silme yok. |
| Küçük resim | 256 px, ayrı dosya |
| Kare üst verisi | `PhotoMeta` (bkz. §4); kayıt dosyasında tutulur, görsel dosyada değil |
| Silme | Geri Dönüşüm Kutusu'na gider (7 gün, plan §4.10) |
| Ada Günlüğü (1.1) | "Günlüğe ekle" -> kare 540 px'e indirilip günlük dizinine kopyalanır (docs/63); günlük kopyaları iOS yedeğine dahildir, Android'de dışa aktarma dosyasıyla taşınır (docs/41 §3.8) |
| Dışa çıkış | galeri/paylaşım -> ebeveyn kapısı (docs/30) |

### 3.12 Ekran dışı yüksek çözünürlük render hattı

Amaç: ekran çözünürlüğünden ve ekran oranından bağımsız, kenarları yumuşatılmış, bütçeli bellekle 3840 px'e kadar çıktı.

**Adımlar**

| # | Adım | Ayrıntı |
|---|---|---|
| 1 | Dondur | Tüm animasyon saatleri, parçacık sistemleri, gölgelendirici zaman değişkeni (yaprak, su) tek bir `t` anına sabitlenir. Karolar arasında tek piksel bile kıpırdamamalıdır. |
| 2 | Yetenek sorgusu | `MAX_TEXTURE_SIZE`, çoklu örnekleme desteği ve örnek sayısı, kullanılabilir bellek kestirimi (cihaz katmanı + son bellek baskısı olayı). Karo boyutu ve kademe buna göre seçilir. |
| 3 | Kaliteyi yükselt | Görüş hacmindeki tüm chunk'lar LOD0'a zorlanır; uzak temsil (imposter) kapatılır; eksik chunk pişirmeleri beklenir (zaman aşımı 3 sn, aşılırsa eldeki LOD ile devam). Gölge haritası görüş hacmine sığdırılıp bir kez üretilir: min 2048, orta/amiral 4096. Gölge haritası karolar arasında **yeniden üretilmez**. |
| 4 | Karo planı | Hedef `W x H`, karo kenarı `T` (min cihaz 1024, diğerleri 2048), dolgu `P = 32` px. Karo sayısı `ceil(W/T) x ceil(H/T)`. |
| 5 | Karo render | Her karo için kameranın projeksiyon matrisi alt görüş hacmine kaydırılır (merkez dışı projeksiyon); kamera konumu ve yönü değişmez (saydam nesnelerin sıralaması tüm karolarda aynı kalır). Hedef: `(T + 2P)` kenarlı render hedefi, 4x çoklu örnekleme. Çoklu örnekleme yoksa karo 2x boyutta çizilip indirgenir. |
| 6 | Piksel başına post | Gün evresi LUT'u + filtre LUT'u karo içinde uygulanır (konumdan bağımsız). |
| 7 | Tam kare post | Vinyet ve tilt-shift **tam kare koordinatına** bağlıdır: gölgelendiriciye karonun tam karedeki ofseti ve ölçeği verilir. Bulanıklık çekirdeği dolgu `P` içinden örnekler; böylece karo sınırında dikiş oluşmaz. `P`, azami bulanıklık yarıçapından küçük olamaz (denetim: yarıçap > P ise yarıçap P'ye kırpılır). |
| 8 | Geri okuma | Karo, yeniden kullanılan tek bir tampona okunur (kare başına tahsis yok), dolgu kırpılır, dikey çevrilir, hedef tuvale yazılır. |
| 9 | Birleştirme | 2B tuval: fotoğraf + çerçeve + başlık (tarayıcı metin motoru; docs/45 yazı tipi yığını) + amblem + filigran. Bindirmeler hedef çözünürlükte vektör/ölçekli çizilir (büyütülmüş bit eşlem değil). |
| 10 | Kodlama | İşçi iş parçacığında `OffscreenCanvas` destekleniyorsa orada, değilse ana iş parçacığında; JPEG 0.92. |
| 11 | Yazma | Geçici dosya -> albüm dizini (atomik yeniden adlandırma) + 256 px küçük resim + `PhotoMeta` komutu. |
| 12 | Geri yükle | Kalite ayarları, LOD, gölge, saatler eski haline döner. `finally` bloğunda; hata olsa da çalışır. |

**Bütçe**

| Kalem | Min cihaz | Orta | Amiral |
|---|---|---|---|
| Karo kenarı | 1024 | 2048 | 2048 |
| Ek bellek tepe değeri | <= 80 MB | <= 160 MB | <= 220 MB |
| Standart 9:16 süre | <= 2.5 sn | <= 1.5 sn | <= 1 sn |
| Yüksek 9:16 süre | <= 5 sn | <= 4 sn | <= 2.5 sn |
| Karo sayısı (Yüksek 9:16) | 2x3 = 6 (1440x2560) | 2x2 = 4 | 2x2 = 4 |

Çekim öncesi bellek hazırlığı: küçük resim ve pişirme önbelleklerinin LRU kuyruğu kısaltılır; görüş hacmi dışındaki chunk mesh'leri boşaltılır (çekimden sonra tembel geri yüklenir).

**Düşüş merdiveni** (her basamak sessizdir; oyuncu yalnızca sonucu görür):

```
Yüksek + 4x örnekleme
 -> Yüksek + 2x üst örnekleme yok (kenar yumuşatma: FXAA benzeri tek geçiş)
 -> Standart + 4x örnekleme
 -> Standart, tek karo, ekran tamponundan
 -> çekim başarısız: "olmadı" tınısı, tanılama günlüğü
```

Basamak atlama nedenleri: bellek baskısı olayı, render hedefi oluşturulamadı, bağlam kaybı, süre bütçesinin 2 katı aşıldı.

**Doğruluk kuralları**

- Karo dikişi yok: tek geçişte çizilen küçük kare ile aynı sahnenin karolu çizimi aynı çözünürlükte karşılaştırılır; piksellerin en az %99,9'unda kanal farkı <= 1/255.
- Önizleme = çıktı: önizlemenin 9 örnek noktasındaki renk ile çıktının aynı noktaları arasındaki fark <= 4/255 (kenar yumuşatma farkı dışında).
- Çıktı boyutu tam olarak tablodaki piksel değerleridir.

### 3.13 Foto görevleri

Koşul dili (docs/27 §3.6): `{ "type": "photo_take", "subjectTag": "bench", "count": 1, "when": { "timeOfDay": "sunset" } }`.

Bir nesnenin "karede" sayılması için:

1. Sınır kutusu merkezi görüş hacmi içinde,
2. ekran izdüşümü kadraj alanının en az %2'si,
3. merkezden kameraya ışın, başka bir katı nesnenin çarpışma kutusuna takılmıyor (kaba örtme testi).

Karakter için "karede" = baş çerçevesi görüş hacminde. Görev ilerlemesi çekim anında hesaplanır, `PhotoMeta.tags` içine yazılır. Haftalık yaratıcı temanın (docs/28) foto görevi aynı koşul dilini kullanır; gönderim yoktur. Foto CP yenilik anahtarı (docs/24 §3.2 kural 8): AS 21 ve sonrasında `photo.record` `taskKey` (haftalık tema / görev içerik indeksi) varsa onunla, yoksa karedeki baskın konu etiketiyle (en sık; eşitlikte sözlük sırasında ilki) anahtarlanır; daha önce CP almış anahtar 4 CP, yeni anahtar 30 CP verir. Foto modu etkin tema/görev biliyorsa `taskKey` gönderir, bilmiyorsa göndermez.

### 3.14 Yaratım portresi (Atölye)

Editörde "portre" düğmesi: nötr zemin (palet krem), üç nokta ışık ön ayarı, `orbit_focus` kadrajı, 1:1. Çıktı: Ada Defteri portfolyo küçük resmi + `share.card.creation_made_01` girdisi. Şeffaf zemin seçeneği yalnızca burada.

### 3.15 Yörünge klibi (1.1 hedef)

- 6, 8 veya 10 sn; kamera yolu şablonları: tam tur, yarım tur + yaklaşma, yükselerek uzaklaşma, karakter takibi.
- Çözünürlük 1080x1920 veya 1080x1080, 30 kare/sn.
- Kayıt yolu: yerel eklenti (ekran dışı yüzeyden kodlama); yedek: WebView `MediaRecorder`; ikisi de olmazsa özellik gizlenir (plan §12).
- Dünya canlıdır (dondurulmaz); filtre ve vinyet uygulanır; tilt-shift kapalıdır (kare hızı).
- Çıktı albüme video olarak düşer; paylaşım aynı kapıdan (docs/30).
- Risk ve karar kapısı plan §14'te; 1.0 kodu yalnızca `PhotoOutput` türünde `clip` değerini tanır.

### 3.16 Çevrim içi dönemde foto modu (1.5+)

Foto modunun kendisi değişmez. Değişen yalnızca çıktının hedefleridir:

| Hedef | Sürüm | Kural |
|---|---|---|
| Arkadaş adasında fotoğraf | 1.5 | ziyaret kuralları (docs/29 §3.3); filigran + ev sahibi amblemi zorunlu |
| Meydan okuma gönderimi | 1.6 | yalnızca `adult` doğrulanmış profil; kare ön denetimden geçer (docs/33) |
| Bulut albüm | yok | planlanmıyor; fotoğraflar cihazda kalır |

---

## 4. Veri

```json
{
  "PhotoSettings": {
    "ratio": "9:16",
    "tier": "standard",
    "filterId": "photo.filter.warm_01",
    "filterStrength": 70,
    "tiltShift": { "on": false, "center": 55, "width": 30, "strength": 50 },
    "vignette": 20,
    "frameId": null,
    "watermark": true,
    "grid": false,
    "bestMoment": true
  },
  "PhotoMeta": {
    "photoId": "ph_0042",
    "file": "media/album/ph_0042.jpg",
    "thumb": "media/album/ph_0042.t.jpg",
    "w": 1080, "h": 1920,
    "source": "island | visit | atelier",
    "camera": { "target": [412, 0, 388], "yaw": 45, "pitch": 32, "roll": 0, "dist": 190, "fov": 25 },
    "light": { "dayPos": 1080, "sunYaw": 210, "weather": "clear", "lights": "auto" },
    "filterId": "photo.filter.warm_01",
    "frameId": null,
    "title": { "kind": "preset", "key": "photo.title.made_by_me" },
    "tags": ["bench", "lamp", "character"],
    "as": 9,
    "inJournal": false
  },
  "FilterDef": {
    "id": "photo.filter.toy_01",
    "ver": 1,
    "lut": "luts/toy_01.png",
    "overlay": null,
    "defaults": { "vignette": 30, "tiltShift": { "on": true, "width": 25, "strength": 70 } },
    "unlock": { "type": "building", "building": "bld.art.photo_studio", "level": 1 },
    "nameKey": "photo.filter.toy_01.name"
  },
  "FrameDef": {
    "id": "photo.frame.instant_01",
    "ver": 1,
    "inset": { "top": 6, "right": 6, "bottom": 20, "left": 6 },
    "titleSlot": { "anchor": "bottom", "maxLines": 1 },
    "paletteIndex": 0,
    "unlock": { "type": "always" }
  }
}
```

- `PhotoMeta.camera` konumları alt-birim tamsayıdır (K8); mesafe 1/16 hücre biriminde.
- `PhotoMeta`'da cihaz saati tutulmaz; sıralama `photoId` sayacıyla yapılır.
- `title.kind`: `none | island_name | creation_name | preset | picker | emblem`.
- Şemalar: docs/47.

---

## 5. Hata durumları

| Durum | Neden | Önleme | Tespit | Kurtarma |
|---|---|---|---|---|
| Render hedefi oluşturulamadı | bellek, sürücü sınırı | yetenek sorgusu, karo boyutu seçimi | oluşturma hatası | düşüş merdiveni |
| Bağlam kaybı (çekim sırasında) | OS belleği geri aldı | çekim öncesi önbellek boşaltma | bağlam kaybı olayı | çekim iptal; bağlam gelince Standart tek karo ile bir kez yeniden dener |
| Karo dikişi | post koordinatı karoya göre hesaplanmış | tam kare koordinat kuralı, dolgu | dikiş testi (CI) | — (derleme hatası sayılır) |
| Karolar arası hareket | saat dondurulmamış | adım 1 | dikiş testi hareketli sahnede | — |
| Depolama dolu | cihazda yer yok | yazma öncesi alan denetimi | yazma hatası | kare bellekte tutulur, REVIEW ekranında "yer aç" seçeneği; oyun kaydı alanı **asla** albüm için feda edilmez |
| Albüm kotası doldu | 200 kare / 300 MB | sayaç göstergesi | kota denetimi | çekim sonrası "yer aç" ekranı |
| Kodlama başarısız | tuval boyutu sınırı (bazı WebView'larda azami tuval alanı) | yetenek sorgusunda azami tuval alanı denetimi | kodlama hatası | bir alt kademe |
| Çıktı siyah/boş | geri okuma biçimi uyuşmazlığı | başlangıçta 1 karoluk öz sınama (ilk foto modu girişinde, görünmez) | öz sınama ortalaması | ekran tamponu yoluna düşer; tanılama günlüğü |
| Başlık taştı | uzun ad | 24 grafem + küçültme | yerleşim taraması | amblem düzenine geç |
| Eksik filtre/çerçeve varlığı | paket bozuk | içerik doğrulayıcı | yükleme hatası | filtresiz/çerçevesiz devam |
| Foto modunda kamera sıkıştı | dar alan + itme | hedef ve mesafe kıstırma | kare başı denetim | "düzelt" düğmesi; 1 sn içinde çözülmezse ön ayara dön |
| Çekim süresi bütçeyi aştı | çok yoğun ada | karo başı süre ölçümü | 2 kat aşım | düşüş merdiveni; sonraki çekimlerde başlangıç basamağı bir alt kademe (oturum boyunca) |
| Uygulama çekim sırasında arka plana geçti | kullanıcı | — | yaşam döngüsü olayı | çekim iptal; geçici dosya açılışta silinir |

---

## 6. Test ve kabul ölçütleri

**Birim**

- Karo planlayıcı: her oran x kademe için karo dikdörtgenleri hedefi tam kaplar, örtüşmez.
- Merkez dışı projeksiyon: karo görüş hacimlerinin birleşimi = tam görüş hacmi (8 köşe noktası testi).
- Foto görevi görünürlük kuralı: sentetik sahnelerde beklenen etiket kümesi.
- Başlık kaynağı seçimi: `nameStatus` ve Çocuk Modu kombinasyonlarının hepsi için beklenen sonuç (yazı / amblem).

**Görsel regresyon (Playwright + başsız render)**

- Dikiş testi: 6 sahne (gündüz, gece, tilt-shift açık, vinyet 100, parçacıklı, saydam nesneli) x 2 karo boyutu.
- Önizleme = çıktı testi: 10 ayar kombinasyonu.
- 10 filtre x 4 gün evresi altın görüntüleri.
- Çerçeve + başlık yerleşimi: 5 dil paketi (Türkçe, pseudo-long, pseudo-rtl, pseudo-cjk, empty) x 4 oran.

**Performans (cihaz matrisi)**

- 5.000 nesneli sentetik adada Yüksek 9:16 çekim: süre ve bellek tepe değeri §3.12 bütçesi içinde.
- 20 ardışık çekim: bellek başlangıca göre +10 MB'tan fazla artmıyor (sızıntı yok).
- Çekim sırasında bellek baskısı enjeksiyonu: çökme yok, düşüş merdiveni çalışıyor.

**Sözleşme (`PHO-Cxx`)**

| Kimlik | Ölçüt |
|---|---|
| PHO-C01 | Foto modu girişi ile çıkışı arasında oyuncu durum hash'i eşit (albüm/görev/günlük kayıtları hariç) |
| PHO-C02 | Çıktı dosyasında üst veri parçası yok |
| PHO-C03 | Çıktı piksel boyutu tabloyla birebir |
| PHO-C04 | Çekim hata verse bile kalite ayarları geri yüklenmiş |
| PHO-C05 | Ziyaret kaynağındaki karede filigran ve ev sahibi amblemi var |

**Kabul ölçütleri (1.0)**

1. Metinsiz derlemede 4–6 yaş 5 çocuktan en az 4'ü yardımsız bir fotoğraf çekip albümde buluyor.
2. Tüm cihaz katmanlarında Standart çekim başarı oranı %100 (beta ölçümü; tanılama günlüğünden).
3. Min cihazda Yüksek çekim <= 5 sn, ek bellek <= 80 MB.
4. Dikiş ve önizleme = çıktı testleri yeşil.
5. İlk 60 dakika botu yönlendirilmiş ilk fotoğrafı çekiyor ve `share.card.creation_made_01` kartını üretiyor.
6. Foto modunda çıkan ağ isteği 0.

---

## 7. Bağımlılıklar

| Doküman | İlişki |
|---|---|
| docs/18 | oyun kamerası, jestler, yumuşatma; foto modu aynı denetleyiciyi farklı sınırlarla kullanır |
| docs/30 | paylaşım kapısı, kart şablonları, üst veri temizliği |
| docs/32 | başlık kaynakları, amblem, kelime seçici |
| docs/35 | LUT'lar, palet, post efektleri, çerçeve stili |
| docs/36 | pozlar, emote'lar, yüz ifadeleri |
| docs/37, docs/38 | cihaz katmanları, LOD, gölge, bellek bütçesi, bellek baskısı olayları |
| docs/10, docs/12 | Foto Stüdyosu açılımları, poz/emote kaynakları |
| docs/27, docs/28 | foto görevi koşul dili, haftalık tema |
| docs/29 | ziyarette foto kuralları |
| docs/41 | albüm ve günlük dizinlerinin yedek kapsamı |
| docs/63 | Ada Günlüğü |
| docs/43 | `photo_*` olayları |
| docs/47 | `PhotoMeta`, `FilterDef`, `FrameDef` şemaları |

---

## 8. Yeni sabitler (öneri)

| Sabit | Değer | Not |
|---|---|---|
| Foto modu FOV aralığı | 15°–50° | cihazda görsel onay |
| Foto modu eğim aralığı | 5°–88° | — |
| Foto modu mesafe | 1.2 m – "tüm ada + %40" | — |
| Ufuk eğimi | -15°..+15° | — |
| Kadraj ön ayarı | 6 | — |
| Başlangıç poz / emote / ifade | 6 / 4 / 8 | ifadeler docs/36 §3.7; poz/emote docs/12 ile uzlaştırılır |
| Filtre sayısı | 1.0: 5 (4 başlangıç + Gözlemevi); 1.2: +5 (Foto Stüdyosu) | Foto Stüdyosu 1.2 (docs/10 §3.2) |
| Başlangıç çerçevesi | 3 | — |
| Hazır başlık cümlesi | 24 | çeviri yükü küçük tutulur |
| Tilt-shift varsayılan yarıçapı | kısa kenarın %1,2'si | — |
| Vinyet varsayılanı | 20 | — |
| Filigran genişliği / opaklık | kısa kenarın %9'u / %85 | — |
| Çıktı kademeleri | Standart 1080 kısa kenar; Yüksek 1440 (min) / 2160 (orta, amiral) | G1 spike ve cihaz matrisiyle doğrulanır |
| JPEG kalitesi | 0.92 | — |
| Karo kenarı / dolgu | 1024 (min), 2048 (diğer) / 32 px | G1 spike ile doğrulanır |
| Çoklu örnekleme | 4x | — |
| Gölge haritası (çekim) | 2048 (min), 4096 (diğer) | — |
| Pişirme bekleme zaman aşımı | 3 sn | — |
| Ek bellek tepe değeri | 80 / 160 / 220 MB | docs/38 ile uzlaştırılır |
| Çekim süre bütçesi | tablo §3.12 | cihaz matrisiyle doğrulanır |
| Albüm kapasitesi | 200 kare veya 300 MB | — |
| Günlük kopyası | 540 px | docs/63 ile uzlaştırılır |
| Foto görevi "karede" eşiği | kadrajın %2'si | oynatma testiyle ayarlanır |
| Yörünge klibi (1.1) | 6 / 8 / 10 sn, 1080p, 30 kare/sn | plan §3.13 |
