# 19 — Dokunmatik Kontroller

> Kapsam: **1.0** — jest durum makinesi, çakışma çözümü, 4-6 yaş motor beceri kuralları, tek parmak/düğme alternatifleri, dokunma hedefleri, titreşim dili, telefon (dikey) + tablet (dikey/yatay). **1.1-1.2** — tablet yan panel düzeninde iki elle kullanım, kalem basıncı (Resim Tahtası). **Gelecek** — harici klavye / fare / oyun kolu (plan madde 44).

---

## 1. Amaç ve ilkeler

Oyunun tamamı parmakla oynanır. Bu doküman "parmak ekrana değdiğinde ne olur" sorusunun tek kaynağıdır: hangi dokunuş kameraya, hangisi nesneye, hangisi arayüze gider.

| # | İlke | Sonuç |
|---|---|---|
| 1 | Kazara taşıma imkânsız | Seçilmemiş nesne sürüklenemez; sürükleme kameradır (plan §5.2 Kural 1) |
| 2 | Tek yorum | Her an tek bir jest etkindir; belirsizlik durumunda **zararsız olan** (kamera) kazanır |
| 3 | İptal bedelsiz | İptal edilen jest hiçbir komut yazmaz; nesne eski yerine döner |
| 4 | Parmak görüşü kapatmaz | Sürüklenen nesne parmağın üstünde gösterilir |
| 5 | Küçük eller için | Çekirdek düğmeler 64 dp; zamanlama ve hassasiyet gerektiren hiçbir jest zorunlu değildir |
| 6 | Her jestin alternatifi var | İki parmak, uzun basış, çift dokunuş ve sürükleme gerektiren her işin tek parmak + dokunma karşılığı vardır |
| 7 | Dokunuş hissedilir | Her anlamlı olayın kendine özgü titreşimi ve sesi vardır (oyuncak hissi) |
| 8 | Saf ve sınanabilir | Jest tanıyıcı saf bir durum makinesidir: `(durum, olay, zaman) -> (durum, niyetler)`; DOM ve Babylon bilmez |

Birimler: **dp** = CSS pikseli (WebView'da yoğunluktan bağımsız). Tüm eşikler dp ve ms cinsindendir.

---

## 2. Kararlar

| Karar | Girdideki karşılığı |
|---|---|
| K1 | Pointer Events; jestler elle yazılır (tam kontrol). Tuval `touch-action: none` |
| K2 | Telefonda dikey kilitli; tablette dikey + yatay. Yön değişimi süren jesti iptal eder |
| K9 | Jest makinesi komut **yazmaz**; niyet yayınlar. Komutu ilgili sistem üretir; bir jest = bir bileşik komut (docs/14 §3.20) |
| K14, K18 | Hiçbir jest yazılı açıklama gerektirmez; öğretici = parmak hayaleti |
| K15 | Basılı tutma süreleri bekleme değildir: en uzunu 350 ms'dir ve her birinin dokunma alternatifi vardır |
| Plan §5.2 | Kural 1-5, dokunma hedefi 48x48 dp, aralık >= 8 dp, sol/sağ el düzeni |
| Plan §5.1 | Tek parmak sürükle = kaydır, çimdik = zoom, iki parmak burma = yaw, iki parmak dikey = eğim, çift dokun = odakla |
| Plan §5.4 | Çekirdek düğmeler 64 dp; iki parmak jestlerinin düğme karşılığı; "dokun-al, dokun-bırak"; geniş mıknatıs yarıçapı; yanlış dokunuşun bedeli yok |
| Plan §13 | Madde 26 parmak örtme telafisi, 27 kenar otomatik kaydırma, 28 hassas itme, 29 seçim döngüsü, 34 tek elle mod, 35 titreşim dili |

---

## 3. Kurallar ve akışlar

### 3.1 Mimari

```
Pointer Events (tuval + DOM)
      |
      v
 InputRouter  -- UI öğesine mi düştü? --> evet: DOM işler (UI_CAPTURED), dünya hiçbir şey görmez
      |  hayır
      v
 GestureMachine (saf)  --niyetler-->  Camera (docs/18) | Placement/Editor (docs/15, docs/14) | Paint | Character
      |
      +--> Haptics / Audio (niyete bağlı geri bildirim)
```

- İşaretçi yakalama (`setPointerCapture`): parmak tuvalde indiyse kalkana kadar tuvale aittir; DOM'a kaymaz. DOM'da indiyse dünyaya geçmez.
- `pointercancel` (sistem jesti, bildirim, arama) = jest iptali; nesne eski yerine döner.
- Girdi kare başına bir kez işlenir (en son konum); Resim Tahtası birleştirilmiş olayların (`getCoalescedEvents`) tamamını kullanır.
- En çok **2** parmak izlenir; üçüncü ve sonrası yok sayılır.
- Bağlam (`ctx`) makineye dışarıdan verilir: etkin mod, seçili nesne var mı, dokunulan şeyin türü (tutamaç / seçili nesne / seçilmemiş nesne / zemin), ayarlar.

### 3.2 Eşikler

| Sabit | Değer | Kolay Yapı / "küçük eller" | Kaynak |
|---|---|---|---|
| `TAP_SLOP` (dokunuş sayılmak için azami hareket) | 10 dp | 16 dp | öneri |
| `DRAG_SLOP_CAM` (kamera kaydırma başlangıcı) | 10 dp | 16 dp | öneri |
| `DRAG_SLOP_OBJ` (seçili nesne sürükleme) | 8 dp **ve** 120 ms | 8 dp ve 120 ms | plan Kural 2 |
| `LONG_PRESS` | 350 ms | 350 ms | plan Kural 4 |
| `DOUBLE_TAP_MS` / `DOUBLE_TAP_DIST` | 300 ms / 24 dp | aynı | öneri |
| `CYCLE_MIN_MS` (seçim döngüsü için asgari aralık) | 300 ms | aynı | öneri |
| `TWO_FINGER_JOIN` (ikinci parmak "aynı jest" sayılma penceresi) | sınırsız (Kural 3) | aynı | plan |
| `PINCH_START` | parmak aralığı değişimi >= 12 dp | aynı | öneri |
| `TWIST_START` | açı değişimi >= 8° | 12° | öneri |
| `TILT_START` | iki parmak aynı yönde dikey >= 12 dp, yön farkı <= 30°, aralık değişimi < 6 dp | aynı | öneri |
| `PINCH_MIN_SPAN` | 8 dp (sıfıra bölme tabanı) | aynı | öneri |
| `FINGER_OFFSET` (sürüklenen nesnenin parmak üstü ofseti) | 48 dp | 64 dp | plan Kural 5 |
| `EDGE_ZONE` (otomatik kaydırma bölgesi) | 48 dp (tablet 64 dp) | aynı | öneri |
| `PICK_TOLERANCE` (ıskalanan dokunuşta en yakın nesne) | 12 dp | 20 dp | öneri |
| `MIN_PICK_SIZE` (küçük nesnenin asgari seçme alanı) | 44 dp | 56 dp | öneri |
| `STILL_MS` (parmak durdu sayılma) | 80 ms | aynı | docs/15 |
| `HAPTIC_TICK_RATE` | en çok 12 / sn | aynı | öneri |

Plan "8 px", "48 px" der; WebView'da CSS pikseli = dp olduğundan hepsi dp olarak sabitlenmiştir.

### 3.3 Jest durum makinesi

**Durumlar**

| Durum | Anlam |
|---|---|
| `IDLE` | Ekranda parmak yok |
| `UI_CAPTURED` | Parmak bir arayüz öğesinde indi; dünya jesti yok |
| `PRESS` | Tek parmak indi, henüz karar verilmedi (hareket eşik altında, süre uzun basışın altında) |
| `CAM_PAN` | Tek parmak kamera kaydırma |
| `OBJ_ARMED` | Parmak **seçili** nesnede indi; sürükleme eşiği bekleniyor |
| `OBJ_DRAG` | Seçili nesne (veya hayalet) sürükleniyor |
| `HANDLE_DRAG` | Bir tutamaç sürükleniyor (döndürme halkası, yükseklik, ölçek, şekil) |
| `LASSO` | Kement çiziliyor (çoklu seçim) |
| `TWO_PENDING` | İki parmak ekranda, tür henüz belli değil |
| `TWO_FREE` | Çimdik + burma + orta nokta kaydırma (birlikte) |
| `TWO_TILT` | İki parmak dikey: eğim (tek başına) |
| `CARRY` | "Dokun-al" kipi: nesne ele alındı, parmak ekranda değil; bir sonraki dokunuş bırakır |
| `PAINT` | Resim Tahtası'nda çizim vuruşu |

**Geçişler**

| # | Durum | Olay | Koşul | Sonraki | Niyet / çıktı |
|---|---|---|---|---|---|
| 1 | IDLE | parmak indi | UI öğesinde | UI_CAPTURED | - |
| 2 | IDLE | parmak indi | tutamaçta | HANDLE_DRAG | `handle.begin` |
| 3 | IDLE | parmak indi | seçili nesnede (veya hayalette) | OBJ_ARMED | - |
| 4 | IDLE | parmak indi | Resim Tahtası tuvalinde | PAINT | `paint.begin` |
| 5 | IDLE | parmak indi | diğer (seçilmemiş nesne, zemin) | PRESS | - |
| 6 | PRESS | hareket | toplam >= `DRAG_SLOP_CAM` | CAM_PAN | `cam.pan.begin` |
| 7 | PRESS | parmak kalktı | hareket < `TAP_SLOP` | IDLE | `tap` (hedef: nesne -> seç; zemin -> seçimi bırak / dokun-git; 300 ms içinde ikinci -> ayrıca `cam.focus`) |
| 8 | PRESS | süre >= `LONG_PRESS` | nesne üstünde, hareket < `TAP_SLOP` | OBJ_DRAG | `object.pickup` (seç + al) + titreşim "al" |
| 9 | PRESS | süre >= `LONG_PRESS` | zemin üstünde, çoklu seçim aracı açık | LASSO | `lasso.begin` + titreşim "al" |
| 10 | PRESS | süre >= `LONG_PRESS` | zemin üstünde, araç kapalı | PRESS | yok (tutmaya devam; kalkınca `tap`) |
| 11 | PRESS | ikinci parmak indi | - | TWO_PENDING | - |
| 12 | CAM_PAN | hareket | - | CAM_PAN | `cam.pan` |
| 13 | CAM_PAN | parmak kalktı | - | IDLE | `cam.pan.end` (atalet docs/18) |
| 14 | CAM_PAN | ikinci parmak indi | - | TWO_PENDING | `cam.pan.end` (ataletsiz) |
| 15 | OBJ_ARMED | hareket | >= 8 dp **ve** süre >= 120 ms | OBJ_DRAG | `object.drag.begin` + titreşim "al" |
| 16 | OBJ_ARMED | hareket | >= 8 dp ama süre < 120 ms | CAM_PAN | `cam.pan.begin` (hızlı savurma kameradır) |
| 17 | OBJ_ARMED | parmak kalktı | hareket < `TAP_SLOP` | IDLE | `tap` (seçili nesnede: >= 300 ms sonraki dokunuşsa seçim döngüsü; < 300 ms ise `cam.focus`) |
| 18 | OBJ_ARMED | ikinci parmak indi | - | TWO_PENDING | - |
| 19 | OBJ_DRAG | hareket | - | OBJ_DRAG | `object.drag` (snap + doğrulama docs/15) |
| 20 | OBJ_DRAG | parmak kalktı | aday onaylanabilir | IDLE | `object.drop` -> komut; titreşim "bırak" |
| 21 | OBJ_DRAG | parmak kalktı | aday geçersiz | IDLE | hayalet kalır (onay/iptal + düzeltme düğmeleri); titreşim durumun deseni |
| 22 | OBJ_DRAG | ikinci parmak indi | - | TWO_PENDING | `object.drag.cancel` (nesne eski yerine) + titreşim "iptal" (plan Kural 3) |
| 23 | HANDLE_DRAG | hareket | - | HANDLE_DRAG | `handle.drag` (adımda titreşim "tık") |
| 24 | HANDLE_DRAG | parmak kalktı | - | IDLE | `handle.end` -> tek komut |
| 25 | HANDLE_DRAG | ikinci parmak indi | - | TWO_PENDING | `handle.cancel` (değer eskiye döner) |
| 26 | LASSO | hareket / kalktı | - | LASSO / IDLE | `lasso.extend` / `lasso.end` (seçim) |
| 27 | LASSO | ikinci parmak indi | - | TWO_PENDING | `lasso.cancel` |
| 28 | TWO_PENDING | hareket | `TILT_START` sağlandı (ve pinch/twist eşikleri aşılmadı) | TWO_TILT | `cam.tilt.begin` |
| 29 | TWO_PENDING | hareket | `PINCH_START` veya `TWIST_START` sağlandı, ya da orta nokta >= 10 dp kaydı | TWO_FREE | `cam.two.begin` |
| 30 | TWO_FREE | hareket | - | TWO_FREE | `cam.zoom` + `cam.yaw` (yalnızca `TWIST_START` aşıldıktan sonra) + `cam.pan` (orta nokta) |
| 31 | TWO_TILT | hareket | - | TWO_TILT | `cam.tilt` |
| 32 | TWO_* | bir parmak kalktı | - | CAM_PAN | kalan parmak kaydırmaya devam eder (yeni başlangıç noktasıyla; sıçrama yok) |
| 33 | TWO_* | iki parmak da kalktı | - | IDLE | `cam.two.end` (yaw snap'i docs/18) |
| 34 | IDLE | "taşı" düğmesi / ayar açıkken nesneye dokunuş | dokun-al kipi | CARRY | `object.pickup`; nesne ekran ortasında parmak hayaletinin üstünde süzülür |
| 35 | CARRY | dokunuş (zemin / yüzey / soket) | - | IDLE | `object.moveTo` + `object.drop` (geçersizse satır 21) |
| 36 | CARRY | kamera jesti | - | CARRY | kamera normal çalışır; taşınan nesne elde kalır |
| 37 | CARRY | iptal düğmesi / geri tuşu | - | IDLE | `object.drag.cancel` |
| 38 | PAINT | hareket / kalktı | - | PAINT / IDLE | `paint.stroke` / `paint.end` (tek vuruş) |
| 39 | PAINT | ikinci parmak indi | - | TWO_PENDING | vuruş **korunur** (iptal edilmez; çocuk çizerken öbür eli değebilir), tuval zoom/kaydırma başlar |
| 40 | herhangi | `pointercancel`, uygulama arka plana geçti, yön değişti, modal açıldı | - | IDLE | etkin jestin `cancel` niyeti |
| 41 | UI_CAPTURED | parmak kalktı | - | IDLE | - |

Notlar:
- Satır 16: seçili nesnenin üstünden **hızlı** başlayan sürükleme kamera sayılır; 120 ms şartı, kaydırmak isterken nesneyi yerinden oynatmayı önler.
- Satır 7 ve 17: dokunuş **anında** seçer (çift dokunuş penceresi beklenmez); ikinci dokunuş gelirse odaklama ek olarak yapılır. Böylece tek dokunuşta gecikme yoktur.
- Satır 30: yaw, burma eşiği aşılana kadar kilitlidir; yalnızca çimdik yapan oyuncunun kamerası istemeden dönmez. Eğim ayrı durumdur; çimdikle birlikte olmaz.
- Satır 32: iki parmaktan biri kalkınca nesne jestine **dönülmez** (Kural 3'ün devamı); yalnızca kamera kaydırma.

### 3.4 Çakışma çözümü

**Öncelik sırası (dokunuşun indiği yer):**

| Sıra | Hedef | Sonuç |
|---|---|---|
| 1 | Arayüz öğesi (DOM) | Arayüz alır; dünya görmez |
| 2 | Modal jest etkin (CARRY, PAINT, LASSO, öğretici kilidi) | Modal kural geçerli |
| 3 | Tutamaç (görünür ve seçimin parçası) | HANDLE_DRAG |
| 4 | Seçili nesne / hayalet | OBJ_ARMED |
| 5 | Seçilmemiş nesne | dokunuş = seç; sürükleme = kamera; uzun basış = al-taşı |
| 6 | Zemin / boşluk | dokunuş = seçimi bırak veya dokun-git; sürükleme = kamera |

**Beş kural (plan §5.2) ve uygulamaları**

| Kural | Uygulama |
|---|---|
| 1. Taşımak için önce seç | Geçiş 5-6: seçilmemiş nesnede sürükleme her zaman CAM_PAN |
| 2. 8 dp + 120 ms | Geçiş 15-16 |
| 3. İkinci parmak = nesne jesti iptal, kameraya geç | Geçiş 22, 25, 27 |
| 4. Uzun basış 350 ms = hızlı al-taşı | Geçiş 8; titreşimle teyit |
| 5. Parmak örtmesin | §3.5 |

**Ek çakışma kuralları**

| Çakışma | Çözüm |
|---|---|
| Çift dokunuş (odakla) ile seçim döngüsü | < 300 ms = odakla; >= 300 ms aynı nesnede = alttakine geç |
| Uzun basış ile kaydırma | Uzun basış süresi dolmadan 10 dp hareket = kaydırma; uzun basış iptal |
| Çimdik ile eğim | İlk 12 dp'lik hareketle karar verilir; karar jest sonuna kadar değişmez |
| Alt sayfayı sürükleme ile dünya | Alt sayfa DOM'dur; tutamağından sürüklenir, dünya etkilenmez |
| Sistem kenar jestleri (geri, ana ekran) | Ekranın alt 16 dp'si ve (Android) yan 20 dp'sinde dünya jesti başlatılmaz; etkileşimli öğe konmaz |
| Avuç içi / kazara kenar teması | Temas alanı büyük (yarıçap > 30 dp bildirilen) veya ekran kenarına <= 8 dp dokunuşlar yok sayılır |
| Hayalet varken başka nesneye dokunuş | Hayalet iptal edilmez; dokunuş yok sayılır, hayaletin onay/iptal düğmeleri bir kez parlar |
| Öğretici parmak hayaleti etkinken | Yalnızca hedeflenen jest kabul edilir; diğer dokunuşlar yumuşak "olmadı" tınısı verir; öğretici her zaman atlanabilir ve kilit 3 sn'den uzun sürmez (plan §3.16) |
| Aynı karede iki parmak birden indi | TWO_PENDING; hiçbir dokunuş/seçim üretilmez |

### 3.5 Sürükleme ayrıntıları

**Parmak ofseti (Kural 5):** nesne alındığında 120 ms içinde parmağın `FINGER_OFFSET` kadar üstüne kayar; ışın parmaktan değil ofsetli noktadan atılır. Ekranın üst kenarına 96 dp'den yakınken ofset doğrusal olarak 0'a iner (nesne ekran dışına çıkmaz). Bırakma konumu, nesnenin göründüğü yerdir (parmağın olduğu yer değil).

**Kenar otomatik kaydırma:** OBJ_DRAG, HANDLE_DRAG ve LASSO sırasında parmak görünür pencerenin (docs/18 §3.6) kenarına `EDGE_ZONE` kadar yaklaşınca kamera o yöne kayar. Hız: bölgeye giriş derinliğiyle doğrusal, 0.3 .. 1.2 ekran genişliği / sn. Ada sınırında durur. CARRY kipinde otomatik kaydırma yoktur (kamera serbestçe kullanılır).

**Seçme (pick):** ışın önce tutamaçlar, sonra nesnelerin `collision` kutuları, sonra `visualBounds` ile sınanır. Hiçbiri isabet etmezse parmağın `PICK_TOLERANCE` yarıçapındaki en yakın nesne seçilir. Ekranda `MIN_PICK_SIZE`den küçük görünen nesnelerin seçme alanı o boyuta büyütülür. Soluklaştırılmış engeller (docs/18 §3.9) seçilmez.

**Hayalet onayı:** bırakınca aday geçerliyse doğrudan yerleşir (ayrı onay gerekmez). Katalogdan ilk kez çıkan nesne ve bina için onay düğmesi gösterilir (yanlış yere bina koymak pahalı hissettirir). Geçersiz adayda hayalet kalır: onay düğmesi uyur, iptal ve düzeltme düğmeleri (docs/15 §3.5) görünür.

### 3.6 Bağlama göre jest anlamı

| Jest | Ada (gezinti) | Kur (yerleştirme) | Editör | Foto | Ziyaret | Resim Tahtası |
|---|---|---|---|---|---|---|
| Dokunuş (zemin) | karakter oraya yürür | seçimi bırak | seçimi bırak | odak noktası | - | nokta / damga / kova |
| Dokunuş (nesne) | etkileşim (otur, topla, bina menüsü) | seç | seç | poz verilecek karakteri seç | bilgi balonu / tepki (1.5+) | - |
| Çift dokunuş | odakla | odakla | odakla (grupta: içine gir) | odakla | odakla | - |
| Uzun basış (nesne) | etkileşim seçenekleri halkası | al-taşı | al-taşı | - | - | - |
| Uzun basış (zemin) | - | kement (araç açıksa) | kement (araç açıksa) | - | - | - |
| Tek parmak sürükleme | kamera kaydır | kamera / seçili nesneyi taşı | kamera / seçili parçayı taşı | yörünge (yaw + eğim) | kamera kaydır | çiz |
| Çimdik | zoom | zoom | zoom | zoom (mesafe) | zoom | tuval zoom |
| İki parmak burma | yaw | yaw | yaw | yatıklık (roll) | yaw | - |
| İki parmak dikey | eğim | eğim | eğim | yükseklik ofseti | eğim | - |

Foto modunda tek parmak sürükleme yörüngedir (kaydırma iki parmak orta noktasıyla yapılır); bu mod farkı, kamera düğmesinin girişte oynattığı kısa canlandırmayla gösterilir (docs/31).

### 3.7 4-6 yaş motor beceri kuralları

Bu yaşta: çimdik ve burma güvenilir değildir; basılı tutma süresi tutarsızdır; sürüklerken parmak sık kalkar; öbür el veya avuç ekrana değer; hedefi ıskalama payı büyüktür.

| # | Kural | Uygulama |
|---|---|---|
| 1 | Zorunlu jest yalnızca **dokunuş**tur | Oyunun tüm temel akışları (ilk 60 dakika dahil) yalnızca dokunuşla tamamlanabilir; metinsiz derleme botu bunu yalnızca `tap` niyetiyle sınar |
| 2 | Büyük hedef | Çekirdek düğmeler 64 dp; Kolay Yapı halka düğmeleri 64 dp |
| 3 | Zamanlama bağımsızlığı | Dokunuşun azami süresi yok: uzun basış anlamı olmayan hedefte ne kadar tutulursa tutulsun, kalkınca dokunuş sayılır |
| 4 | Çift dokunuş zorunlu değil | Odaklama için halkada düğme var |
| 5 | Sürükleme zorunlu değil | "Dokun-al, dokun-bırak" (CARRY): Kolay Yapı'da ve Çocuk Modunda varsayılan açık; sürükleme yine çalışır |
| 6 | Sürüklerken parmak kalkarsa kayıp yok | Kolay Yapı'da bırakılan nesne en yakın geçerli yere oturur (soket -> ızgara -> yere indir); hiçbir zaman "geçersiz" hayalet kalmaz |
| 7 | Geniş mıknatıs | Soket yakalama yarıçapı 28 dp (docs/15); seçme toleransı 20 dp |
| 8 | Yanlış dokunuşun bedeli yok | Her şey geri alınır; yıkıcı eylem onay ister; onay düğmesi iptalden uzakta ve farklı biçimdedir |
| 9 | İki parmak gerekmez | Yakınlaş/uzaklaş, döndür, eğim düğmeleri her zaman görünür (Kolay Yapı'da ve Çocuk Modunda); docs/18 §3.5 |
| 10 | Başarısızlık sesi yok | Geçersiz dokunuş: yumuşak "olmadı" tınısı + ne yapılacağını gösteren canlandırma |
| 11 | Art arda hızlı dokunuş koruması | Aynı düğmeye 150 ms içinde gelen ikinci dokunuş yok sayılır (çift satın alma, çift silme, çift yerleştirme önlenir); sürekli-basılı düğmeler (zoom) hariç |
| 12 | Kenar güvenliği | Çocuğun ekranı tutarken başparmağının değdiği alt-yan köşelerde (48x48 dp) yıkıcı düğme bulunmaz |
| 13 | Dinlenen parmak (öneri; ADR ile açılır) | "Küçük eller yardımı" ayarı: ikinci parmak 300 ms boyunca 10 dp'den az oynarsa yok sayılır ve nesne jesti **iptal edilmez**. Plan Kural 3'ten sapma olduğu için varsayılan **kapalıdır**; G3 çocuk oynatma testinde Kural 3 çocukların sürüklemesini bozuyorsa Kolay Yapı'da açılması önerilir |

Ölçüt: 4-6 yaş 5 çocuktan en az 4'ü, metinsiz derlemede ilk binayı, kıyafet değişimini ve ilk Kolay Yapı yaratımını yardımsız tamamlar (plan §10.1).

### 3.8 Tek parmak / düğme alternatifleri

| İş | Birincil jest | Alternatif | Nerede görünür |
|---|---|---|---|
| Yakınlaş / uzaklaş | çimdik | + / - düğmeleri (basılı tut = sürekli) | Kolay Yapı, Çocuk Modu, "tek elle" ayarı: her zaman; diğerlerinde ayarla |
| Kamerayı döndür | iki parmak burma | sola / sağa döndür düğmeleri (45°) | aynı |
| Eğim | iki parmak dikey | eğim düğmesi (3 ön ayar) | aynı |
| Kamerayı sıfırla | - | pusula düğmesi | her zaman |
| Tüm adayı gör | çimdikle uzaklaş | genel bakış düğmesi | her zaman |
| Nesneyi taşı | seç + sürükle / uzun basış | "taşı" düğmesi -> hedefe dokun (CARRY) | bağlamsal halka |
| Nesneyi döndür | halka tutamacını sürükle | "çevir" düğmesi (adım başına dokunuş) | bağlamsal halka |
| Yükseklik | dikey tutamaç | yukarı / aşağı düğmeleri | bağlamsal halka |
| Ölçek / şekil | tutamaç sürükle | kademe düğmeleri (+ / -) | alt şerit |
| Çoklu seçim | kement (uzun bas + çiz) | "ekle" kipi: dokunulan her nesne seçime girer | araç çubuğu |
| Odakla | çift dokunuş | "odakla" düğmesi | bağlamsal halka |
| Seçim döngüsü | aynı yere tekrar dokun | "alttaki" düğmesi (üst üste nesne varsa halkada belirir) | bağlamsal halka |
| Hızlı al-taşı | uzun basış | seç -> "taşı" | bağlamsal halka |
| Hassas konum | - | hassas itme okları (1 U) | Usta Yapı |
| Araç ön izlemesi | düğmeye basılı tut | düğmenin yanındaki küçük "göster" noktası (ayarla) | ayar |
| Alt sayfayı aç / kapat | tutamağı sürükle | tutamağa dokun (yarım <-> tam <-> kapalı) | her zaman |

Basılı tutma gerektiren her şeyin dokun-aç karşılığı vardır (plan §5.3 erişilebilirlik).

**Tek elle mod (plan madde 34):** tüm araçlar başparmak yayında (ekranın alt %45'i). Üstteki geri al / yinele ve kademe anahtarı alt şeride iner; kamera düğmeleri araç çubuğunun karşı yanına dizilir. Sol/sağ el ayarı düzeni aynalar.

### 3.9 Dokunma hedefleri

| Öğe | Asgari boyut | Not |
|---|---|---|
| Her dokunulabilir öğe | 48 x 48 dp | plan; görsel daha küçük olabilir, dokunma alanı olamaz |
| Öğeler arası boşluk | >= 8 dp | plan |
| Çekirdek düğmeler (alt 4 düğme, onay/iptal, Kolay Yapı araçları, parça kutusu karoları) | 64 x 64 dp | plan §5.4 |
| Bağlamsal halka düğmeleri | 56 dp (Kolay 64 dp) | halka yarıçapı 88 dp (Kolay 104 dp) |
| Tutamaç | görsel 28 dp, dokunma alanı 48 dp | tutamaçlar birbirine 48 dp'den yakınsa en yakın olan kazanır, sonra kameraya yakın olan |
| Palet hücresi | 48 dp (Kolay 64 dp) | |
| Katalog karosu | 72 dp (Kolay 96 dp) | sürüklenebilir |
| Ekran kenarı payı | >= 12 dp + güvenli alan | CSS `env(safe-area-inset-*)` |
| Onay ile iptal arası | >= 24 dp | farklı renk + şekil + hareket (plan §5.4) |
| Yıkıcı düğme ile en yakın sık kullanılan düğme | >= 16 dp | |

**En küçük ekran (320 x 568 dp) denetimi:**
- Alt 4 düğme: 4 x 64 + 5 x 8 = 296 dp <= 320.
- Kolay Yapı alt şeridi: 4 x 64 + 5 x 8 = 296 dp; kalan iki araç üst köşelerde (docs/14 §3.3).
- Serbest Yapı araç çubuğu: 5 x 56 + 6 x 6.67 = 320 dp; 12 araç iki satırda veya yatay kaydırmalı şeritte (kaydırma yönü dikey sayfa sürüklemesiyle çakışmaz).
- Bağlamsal halka (yarıçap 88 + düğme 56) çapı 232 dp; ekran kenarına sığmazsa yay açılır.

Metin ölçeği %150'de düğme boyutları değişmez; etiketler iki satıra kırılır veya gizlenir (docs/44).

### 3.10 Titreşim dili

Platform: Capacitor Haptics. iOS'ta darbe (hafif / orta / sert), bildirim (başarı / uyarı / hata) ve seçim tıkı; Android'de eşdeğer süreli titreşimler. Desenler darbe dizileridir (`[tür, bekleme ms, tür, ...]`); özel dalga biçimi kullanılmaz.

| Olay | Desen | Ses eşi (docs/34) |
|---|---|---|
| Düğme dokunuşu | yok (yalnızca ses) | yumuşak "tık" |
| Seçim | hafif | "pıt" |
| Al (pickup, uzun basış teyidi) | orta | "hop" |
| Izgara / açı / şekil adımı | seçim tıkı (en çok 12 / sn) | kısa "tık" |
| Soket yakalama | hafif + 40 ms + hafif | "klik" (malzemeye göre: tahta "tık", taş "tok") |
| Yüzey / kılavuz yakalama | hafif | ince "tık" |
| Bırak (geçerli, VALID) | orta | "pıt" zıplaması |
| WARNING | hafif + 80 ms + hafif | yumuşak çan |
| OVERLAPPING | hafif | yumuşak "fış" |
| INTERSECTING | sert | tok "bum" (kısık) |
| OCCUPIED | sert + 60 ms + hafif | "tok-tık" |
| RESERVED | orta + 60 ms + orta | çit "tak-tak" |
| BLOCKED | orta + 60 ms + orta + 60 ms + orta | kapı "tık-tık-tık" |
| OUTSIDE_ISLAND | sert + 120 ms + hafif | su "şıp" |
| FLOATING | hafif + 40 ms + hafif + 40 ms + hafif (azalan) | rüzgâr "fuu" |
| UNSUPPORTED | hafif + 120 ms + sert | gevşek "tıngır" |
| Jest iptali (ikinci parmak, sistem) | hafif | geri kayma "vup" |
| Geri al / yinele | hafif | geri / ileri "vup" |
| Sil (çöp kutusuna) | orta | kâğıt "hışır" |
| Onay (Bitir, satın alma değil) | bildirim: başarı | kutlama |
| Bütçe %100 (parça sığmadı) | bildirim: uyarı | kavanoz "tın" |
| Kamera sınırına dayanma | hafif (jest başına bir kez) | yok |
| Yükseltme / kutudan çıkma | orta + 100 ms + sert | kutu açılışı |

Kurallar:
- On yerleştirme durumunun her biri farklı desen + farklı ses taşır (plan §4.3); okumayan çocuk "neden olmuyor"u hisseder.
- Geçersiz durum titreşimi yalnızca **bırakma anında** ve durum **değiştiğinde** verilir; sürükleme boyunca sürekli titreşim yoktur.
- Genel hız sınırı saniyede 20 darbe; aşan istekler atılır.
- Ayar: kapalı / hafif (yalnızca onay, al, bırak, geçersiz) / tam. Varsayılan: tam. Sistem titreşimi kapalıysa veya cihaz desteklemiyorsa sessizce atlanır; ses ve görsel her zaman yeterlidir (titreşim hiçbir bilginin **tek** taşıyıcısı değildir).
- Pil tasarrufu algılanırsa "hafif"e düşer (plan madde 54, 1.1+).

### 3.11 Tablet farkları

| Konu | Telefon | Tablet (1.0) |
|---|---|---|
| Yön | dikey kilitli | dikey + yatay; döndürme süren jesti iptal eder, hayalet ve seçim korunur |
| Düzen | alt sayfa | aynı alt sayfa, azami genişlik 560 dp, ortalanmış. Yan panel düzeni 1.1+ (plan madde 43) |
| Dokunma hedefi | dp sabit | **dp sabit** (ekran büyüdü diye düğme büyümez; fiziksel boyut aynı kalır). Katalog karoları 96 dp'ye çıkar (daha çok içerik yerine daha rahat) |
| Eşikler | tablo §3.2 | aynı dp değerleri; `EDGE_ZONE` 64 dp |
| Parmak ofseti | 48 dp | 48 dp (fiziksel parmak aynı) |
| Avuç içi reddi | kenar 8 dp | kenar 8 dp + büyük temas alanı reddi daha önemli; alt kenarda 24 dp'lik şerit dünya jesti başlatmaz |
| İki el | yok | 1.0'da yok: aynı anda arayüz + dünya dokunuşu desteklenmez (arayüzde bir parmak varken dünyadaki ikinci parmak kamera jesti sayılır). Değiştirici-tuş benzeri iki elli kullanım 1.1+ |
| Kalem | - | `pointerType: "pen"` parmak gibi işlenir; üzerinde gezinme (hover) yok sayılır; Resim Tahtası'nda basınç 1.0'da kullanılmaz |
| Fare / izleme dörtgeni | - | gelecek (plan madde 44); 1.0'da birincil düğme = parmak |
| Tek elle mod | var | yok (tablette anlamlı değil); sol/sağ el ayarı geçerli |
| Çoklu pencere (iPad Split View, Android bölünmüş ekran) | - | pencere yeniden boyutlanınca yön değişimi gibi işlenir; genişlik < 320 dp ise "pencereyi büyüt" piktogramı |

### 3.12 Kenar durumları

| # | Durum | Davranış |
|---|---|---|
| 1 | Sürüklerken uygulama arka plana geçti | Jest iptal; nesne eski yerinde; komut yazılmaz |
| 2 | Sürüklerken arama / bildirim (`pointercancel`) | Aynı |
| 3 | Üç parmak ekranda | Üçüncü yok sayılır; ilk iki parmakla devam |
| 4 | İki parmaktan biri kalktı, sonra yeniden indi | Yeni TWO_PENDING (kamera); nesne jestine dönülmez |
| 5 | Hayalet ekran dışına sürüklendi | Otomatik kaydırma; ada sınırında OUTSIDE_ISLAND |
| 6 | Uzun basış sırasında parmak 10 dp'den az titredi | Uzun basış geçerli (titreme payı `TAP_SLOP`) |
| 7 | Çok hızlı çift dokunuş farklı nesnelerde | İkisi ayrı dokunuş (24 dp'den uzak) |
| 8 | Dokunulan nesne dokunuş bitmeden kayboldu (geri al, yükleme) | Dokunuş zemine düşer |
| 9 | CARRY kipinde kademe / mod değişti | Taşıma iptal; nesne eski yerinde |
| 10 | Düşük kare hızında (15 fps) jest | Eşikler zamana ve dp'ye bağlıdır, kareye değil; davranış aynı |
| 11 | Parmak ıslak / hayalet dokunuşlar (hızlı in-kalk) | 30 ms'den kısa temaslar yok sayılır |
| 12 | Ekran koruyucu kenarı sürekli temas bildiriyor | 2 sn boyunca hareketsiz ve kenarda olan temas "ölü" sayılır; diğer parmaklar normal çalışır |
| 13 | Tutamaç ve seçili nesne aynı noktada | Tutamaç kazanır (öncelik 3) |
| 14 | Onay düğmesine dokunurken hayalet kaydı | Onay düğmesi DOM'dur; dünya jesti başlamaz |
| 15 | Yön değişimi sırasında alt sayfa açık | Alt sayfa durumu korunur; görünür pencere yeniden hesaplanır (docs/18) |
| 16 | Erişilebilirlik: ekran okuyucu açık | Menüler okunur (docs/44); dünya jestleri ekran okuyucunun geçiş jestiyle çalışır; 1.0'da 3B dünya ekran okuyucuyla oynanabilir hedefi yoktur |

---

## 4. Veri

Jest makinesi oyun durumuna yazmaz. Yalnızca ayarlar saklanır (docs/39 "yerel tercihler").

```json
{
  "input": {
    "handedness": "right",
    "oneHanded": false,
    "carryMode": "auto",
    "cameraButtons": "auto",
    "smallHandsAssist": false,
    "haptics": "full",
    "yawSnap": false,
    "holdPreview": true
  }
}
```
`carryMode` ve `cameraButtons`: `auto` = Kolay Yapı'da ve Çocuk Modunda açık; `on`; `off`.

**Eşik yapılandırması** (`packages/input/config.ts`; özellik bayrağıyla ayarlanabilir, çocuk profili ayrı sütun):
```json
{
  "tapSlop": 10, "dragSlopCam": 10, "dragSlopObj": 8, "dragDelayObj": 120,
  "longPress": 350, "doubleTapMs": 300, "doubleTapDist": 24,
  "pinchStart": 12, "twistStart": 8, "tiltStart": 12, "tiltAngleTol": 30, "tiltSpanTol": 6,
  "fingerOffset": 48, "edgeZone": 48, "pickTolerance": 12, "minPickSize": 44,
  "minContactMs": 30, "repeatGuardMs": 150,
  "easy": { "tapSlop": 16, "dragSlopCam": 16, "twistStart": 12, "fingerOffset": 64, "pickTolerance": 20, "minPickSize": 56 }
}
```

**Niyet (intent) biçimi** (makinenin tek çıktısı; tanılama halka tamponuna da yazılır):
```json
{ "t": 123456, "type": "object.drag", "pointer": [188.0, 402.5], "target": { "kind": "object", "uid": 1042 }, "ctx": "build" }
```
Niyet türleri: `tap`, `cam.pan[.begin|.end]`, `cam.zoom`, `cam.yaw`, `cam.tilt[.begin]`, `cam.two.begin|end`, `cam.focus`, `object.pickup`, `object.drag[.begin|.cancel]`, `object.drop`, `object.moveTo`, `handle.begin|drag|end|cancel`, `lasso.begin|extend|end|cancel`, `paint.begin|stroke|end`.

**Titreşim desenleri** (`content/rules/haptics.json`; neden kodlarıyla aynı anahtarlar, docs/15 `reason-codes.json`):
```json
{ "state.UNSUPPORTED": ["light", 120, "heavy"], "snap.socket": ["light", 40, "light"], "pickup": ["medium"] }
```

**Analitik (yerel halka tampon; plan §7.9 ad kuralı):** `input_gesture_cancel` (neden), `input_fix_use` (tür), `input_carry_use`, `input_camera_button_use`. Kişisel veri yok.

---

## 5. Hata durumları

| Hata | Neden | Önleme | Tespit | Kurtarma |
|---|---|---|---|---|
| Kazara nesne taşıma | Kaydırırken nesneye denk gelme | Kural 1, 2; geçiş 16 | Jest test listesi; `input_gesture_cancel` oranı | Geri al |
| Takılı jest (parmak kalktı ama makine IDLE'a dönmedi) | `pointerup` kaçtı (WebView, pencere odağı) | İşaretçi yakalama; `pointercancel` ve `lostpointercapture` dinlenir | Bekçi: etkin işaretçi yokken durum != IDLE | IDLE'a zorla + `cancel` niyeti |
| Hayalet dokunuşlar | Islak ekran, koruyucu | 30 ms tabanı, ölü temas kuralı | Tanılama sayacı | - |
| Kamera çimdikte sıçradı | Parmak aralığı sıfıra yaklaştı | `PINCH_MIN_SPAN` | Birim testi | - |
| Çift işlem (çift satın alma, çift silme) | Hızlı art arda dokunuş | 150 ms tekrar koruması; komutların idempotent anahtarı | Birim testi | - |
| Sistem jesti ile çakışma | Alt/yan kenar | Kenar şeritlerinde jest başlatmama; güvenli alan | Cihaz testi | - |
| Titreşim çağrısı başarısız | Desteklenmeyen cihaz, izin | Yetenek denetimi; hata yutulur | - | Sessiz devam |
| Titreşim seli | Hızlı adımlar | Hız sınırı | - | - |
| Yön değişiminde bozuk durum | Jest ortasında döndürme | Geçiş 40 | Playwright döndürme testi | IDLE + hayalet korunur |
| Tutamaç ıskalanıyor | Küçük / üst üste | 48 dp alan; en yakın kazanır | Oynatma testi | Düğme alternatifleri |
| Çocuk iki elle tutunca her şey iptal | Kural 3 | "Küçük eller yardımı" (§3.7 madde 13) | G3 çocuk testi | Ayar |
| Pasif olmayan dinleyici kaydırmayı engelliyor / tarayıcı jesti devreye giriyor | Yanlış `touch-action` | Tuvalde `touch-action: none`; DOM listelerinde `pan-y` | Playwright | - |
| Arayüz dokunuşu dünyaya sızdı | Olay yayılımı | InputRouter tek giriş noktası; DOM'da inen işaretçi kimliği dünyaya iletilmez | Test | - |

---

## 6. Test ve kabul ölçütleri

**Birim (saf makine; betikli olay dizileri):** §3.3'teki 41 geçişin her biri için en az bir test; eşiklerin tam sınır değerleri (9.9 / 10.0 dp, 119 / 120 ms, 349 / 350 ms, 299 / 300 ms).

**Jest çakışma test listesi (G3 kapısı: %100 geçmeli)**

| # | Senaryo | Beklenen |
|---|---|---|
| 1 | Seçilmemiş nesnenin üstünde sürükle | kamera kayar, nesne oynamaz |
| 2 | Seçili nesnede 8 dp / 130 ms sürükle | nesne taşınır |
| 3 | Seçili nesnede 40 dp / 60 ms savur | kamera kayar, nesne oynamaz |
| 4 | Nesne sürüklerken ikinci parmak | nesne eski yerine, kamera jesti başlar, komut yok |
| 5 | Tutamaç sürüklerken ikinci parmak | değer eskiye döner |
| 6 | Uzun basış 350 ms seçilmemiş nesnede | nesne alınır, titreşim |
| 7 | Uzun basış sırasında 12 dp hareket | kamera kayar, uzun basış iptal |
| 8 | Çimdik | yalnızca zoom; yaw değişmez (burma < 8°) |
| 9 | Çimdik + 20° burma | zoom + yaw |
| 10 | İki parmak paralel dikey | yalnızca eğim; zoom değişmez |
| 11 | İki parmak, biri kalktı | kalan parmak kaydırır, sıçrama yok |
| 12 | Tek dokunuş | anında seçim (gecikme <= 1 kare) |
| 13 | 200 ms arayla çift dokunuş | seçim + odak |
| 14 | 500 ms arayla aynı noktaya iki dokunuş (üst üste nesne) | alttaki seçilir |
| 15 | Düğmeye basıp dünyaya sürükle | dünya etkilenmez |
| 16 | Dünyada basıp düğmenin üstüne sürükle | düğme tetiklenmez |
| 17 | Sürüklerken `pointercancel` | iptal, komut yok |
| 18 | Sürüklerken kenara yaklaş | otomatik kaydırma |
| 19 | Dokun-al -> kamera çimdiği -> dokun-bırak | nesne yeni yerde, tek komut |
| 20 | Hayalet geçersizken onay düğmesine dokun | hiçbir şey yazılmaz; düzeltme düğmeleri parlar |
| 21 | Aynı düğmeye 100 ms arayla iki dokunuş | tek işlem |
| 22 | Üç parmak | üçüncü yok sayılır |
| 23 | Sürüklerken cihazı döndür (tablet) | iptal, hayalet dünya konumunda durur |
| 24 | Resim Tahtası'nda çizerken ikinci parmak | vuruş korunur, tuval zoom |
| 25 | Alt 16 dp'de dokunuş | dünya jesti başlamaz |
| 26 | Kement çizerken ikinci parmak | kement iptal |
| 27 | Soluklaştırılmış engele dokunuş | arkasındaki nesne / zemin alır |
| 28 | 20 parça seçili, sürükle-bırak | tek bileşik komut; tek geri al |
| 29 | Üstte 96 dp içinde sürükleme | parmak ofseti azalır, nesne ekranda kalır |
| 30 | Kolay Yapı'da havada bırak | nesne geçerli yere oturur; geçersiz hayalet yok |

**Özellik tabanlı:** rastgele işaretçi olay dizileri (10.000) -> makine her zaman tanımlı durumda; tüm işaretçiler kalkınca durum IDLE (CARRY hariç); `begin` niyetlerinin her biri `end` veya `cancel` ile kapanır; iptal edilen jest komut üretmez.

**UI (Playwright):** 6 ekran boyutu x sol/sağ el x tek elle mod: dokunma hedefi taraması (her etkileşimli öğe >= 48 dp, çekirdekler >= 64 dp, aralık >= 8 dp, güvenli alan dışına taşma yok). Metin ölçeği %150'de aynı tarama.

**Metinsiz ve yalnızca dokunuş botu:** ilk 60 dakika akışı yalnızca `tap` niyetleriyle tamamlanır (sürükleme, çimdik, uzun basış, çift dokunuş kullanılmadan).

**Cihaz:** matristeki 5 sınıfta elle kontrol listesi: titreşim desenleri ayırt ediliyor mu; sistem kenar jestleriyle çakışma yok; ekran koruyuculu cihazda ölü temas.

**Performans:** jest makinesi + seçme (pick) kare başına <= 0.2 ms; girdi -> ekrandaki tepki gecikmesi <= 2 kare (60 fps'te <= 33 ms); kare başına tahsis 0.

**Çocuk oynatma testi (G3 ve G5):** 4-6 yaş 5 çocuk; kayda geçenler: iptal olan jest sayısı, düğme alternatifi kullanım oranı, ıskalanan hedefler. Ölçüt: >= 4 çocuk yardımsız nesne yerleştirir ve kamerayı istediği yere getirir. "Küçük eller yardımı" kararı bu testin verisiyle verilir.

---

## 7. Bağımlılıklar

| Doküman | İlişki |
|---|---|
| docs/18 | Kamera niyetlerinin tüketicisi; görünür pencere; düğme adımları |
| docs/15 | Snap yarıçapları, doğrulama durumları (titreşim desenleri), çalışma düzlemi |
| docs/14 | Araç etkileşimleri, tutamaçlar, bağlamsal halka, Resim Tahtası, bileşik komut kuralı |
| docs/16 | Kur modu alt sayfası ve katalog sürükleme |
| docs/12 | Dokun-git, etkileşim halkası |
| docs/31 | Foto modu jest eşlemesi |
| docs/34 | Her titreşimin ses eşi |
| docs/35 | Durum piktogramları, parmak hayaleti |
| docs/44 | Erişilebilirlik ayarları, ekran okuyucu, azaltılmış hareket |
| docs/46 | `input` katmanı; `core`a komut göndermez, niyet yayınlar |
| docs/49, docs/50 | Jest test listesi, cihaz kontrol listeleri |
| docs/61 | İlk 60 dakikada öğretilen jestlerin sırası |

---

## 8. Yeni sabitler (öneri)

Hepsi G3 jest testleri ve 4-6 yaş oynatma testleriyle ayarlanır; ekonomiyle ilişkili olan yoktur.

| Sabit | Değer | Not |
|---|---|---|
| `TAP_SLOP` / kolay | 10 / 16 dp | |
| `DRAG_SLOP_CAM` / kolay | 10 / 16 dp | plan yalnızca nesne eşiğini verir |
| `DOUBLE_TAP_MS` / `DOUBLE_TAP_DIST` | 300 ms / 24 dp | |
| `CYCLE_MIN_MS` | 300 ms | çift dokunuş ile seçim döngüsünü ayırır |
| `PINCH_START` / `TWIST_START` (kolay) / `TILT_START` | 12 dp / 8° (12°) / 12 dp, 30°, 6 dp | |
| `PINCH_MIN_SPAN` | 8 dp | |
| `FINGER_OFFSET` kolay | 64 dp | plan 48 dp verir |
| Ofsetin sönme bölgesi | üst 96 dp | |
| `EDGE_ZONE` / tablet | 48 / 64 dp; hız 0.3..1.2 ekran/sn | |
| `PICK_TOLERANCE` / kolay | 12 / 20 dp | |
| `MIN_PICK_SIZE` / kolay | 44 / 56 dp | |
| Asgari temas süresi | 30 ms | |
| Tekrar koruması | 150 ms | |
| Ölü temas | 2 sn hareketsiz + kenarda | |
| Sistem jesti şeritleri | alt 16 dp, yan 20 dp (Android), tablet alt 24 dp | |
| Avuç içi reddi | temas yarıçapı > 30 dp veya kenara <= 8 dp | |
| İzlenen parmak sayısı | 2 | |
| Halka: düğme / yarıçap | 56 dp / 88 dp (kolay 64 / 104) | |
| Tutamaç: görsel / dokunma | 28 / 48 dp | |
| Katalog karosu | 72 dp (kolay ve tablet 96) | |
| Onay-iptal aralığı | >= 24 dp | |
| Alt sayfa azami genişliği (tablet) | 560 dp | |
| Titreşim hız sınırları | tık 12 / sn, toplam 20 / sn | |
| Titreşim desenleri | §3.10 tablosu (23 olay) | on durumun her biri ayrı |
| "Küçük eller yardımı" | 300 ms, 10 dp; varsayılan kapalı | plan Kural 3'ten sapma; ADR gerekir |
| Tek elle mod bölgesi | ekranın alt %45'i | |
| Girdi gecikmesi hedefi | <= 2 kare | |
