# 18 — Kamera

> Kapsam: **1.0** — ada, editör, foto, genel bakış ve yerel ziyaret modları; yumuşatma, sınırlar, engel soluklaştırma, tek parmak/düğme alternatifleri, tablet yatay. **1.1** — otomatik yörünge klibi için kamera yolu şablonları (docs/31). **1.5+** — çevrim içi ziyarette aynı ziyaret modu (yalnızca veri kaynağı değişir). **2.0** — çoklu ada / dünya haritası kamerası, 96x96 ada için uzak chunk akışıyla genel bakış.

---

## 1. Amaç ve ilkeler

Kamera, oyuncunun "minik dünyasına" baktığı penceredir. Kalitesi oyunun tamamının hissini belirler.

| # | İlke | Sonuç |
|---|---|---|
| 1 | Minyatür his | Perspektif ama dar görüş açısı (25°): izometriğe yakın, yine de derinlik ve yörünge doğal |
| 2 | Parmağa yapışık | Kaydırırken dokunulan zemin noktası parmağın altında kalır; çimdikte iki parmağın arasındaki nokta sabit kalır |
| 3 | Asla kaybolmaz | Hedef ada sınırına kıstırılır; mesafe ve eğim sınırlıdır; yer altına giremez; tek düğmeyle sıfırlanır |
| 4 | Asla sıkışmaz | Kamera engellere çarpıp durmaz; engel soluklaşır |
| 5 | Titreme yok | Tek yumuşatma katmanı, sabit zaman adımı üst sınırı, girdi kare başına bir kez örneklenir |
| 6 | Oyun kuralı içermez | Kamera `render` katmanındadır; state'e yazmaz, geri al yığınına girmez (plan §7.2) |
| 7 | Herkes kullanabilir | Her iki parmak jestinin düğme karşılığı vardır (docs/19); "azaltılmış hareket"te atalet ve uçuş canlandırmaları kapanır |
| 8 | Bütçeye saygılı | Kamera hareketi kare başına tahsis yapmaz; ayıklama yalnızca kamera anlamlı değişince yenilenir |

---

## 2. Kararlar

| Karar | Kameradaki karşılığı |
|---|---|
| K2 | Telefonda dikey kilitli; tablette dikey + yatay. Dikey görüş açısı sabit, yatay görüş açısı en-boy oranından türer |
| K7 | Kamera çarpışması fizik değildir: yalnızca arazi yükseklik sorgusu |
| K8 | Kamera **tamsayı uzayda değildir**; render tarafında kayan nokta kullanır. Dünya ile tek temas noktası ışın-düzlem kesişimidir; sonuç docs/15 snap'ine girerken tamsayıya oturur |
| K14, K18 | Pusula, genel bakış ve yakınlaştırma düğmeleri yazısız ikonlardır; çocuk kaybolursa tek dokunuşla evine döner |
| K16 | Gün/gece ışığı kamerayı etkilemez; yalnızca foto modunda saat seçimi vardır (docs/31) |
| Plan §5.1 | FOV 25°, varsayılan eğim 40°, yaw 45°; mesafe 3 m .. "tüm ada + %15"; eğim 15°..80°; hedef ada sınır kutusunda; kamera yüksekliği >= arazi + 0.5 m; kritik sönümlü yay (konum 0.12 sn, zoom 0.10 sn); atalet; jest eşlemesi; engel soluklaştırma |
| Plan §3.13 | Foto modu: serbest kamera (yörünge, yükseklik, FOV), ucuz tilt-shift |
| Plan §7.7 | Temsil katmanları (yakın / orta / uzak) kamera mesafesine bağlıdır |

---

## 3. Kurallar ve akışlar

### 3.1 Kamera modeli

Yörünge (orbit) kamerası. Durum altı sayıdır:

```
CameraPose = { target: (tx, ty, tz) metre,   // bakılan nokta
               yaw:  derece,                 // Y çevresinde; 0 = kuzeyden güneye bakış
               tilt: derece,                 // yatayla yapılan yükseklik açısı; 90 = tam tepeden
               dist: metre }                 // hedefe uzaklık

konum = target + dist x ( cos(tilt) x sin(yaw),  sin(tilt),  cos(tilt) x cos(yaw) )
bakış = target - konum ;  yukarı = (0, 1, 0)
```

Her büyüklüğün iki değeri vardır: **istenen** (girdi ve mod geçişleri bunu yazar; sınırlar burada uygulanır) ve **anlık** (render bunu kullanır; istenene yumuşatılarak yaklaşır).

`tilt` en çok 89° olabildiği için `yukarı` vektörü hiçbir zaman bakışa paralel olmaz (gimbal kilidi yok).

### 3.2 Parametreler

| Parametre | Ada modu | Kaynak |
|---|---|---|
| Dikey görüş açısı (FOV) | 25° sabit | plan |
| Varsayılan poz | yaw 45°, tilt 40°, dist 18 m, hedef = karakter | plan (yaw, tilt); dist öneri |
| Mesafe alt sınırı `D_MIN` | 3 m | plan |
| Mesafe üst sınırı `D_MAX` | §3.3 formülü | plan ("tüm ada + %15") |
| Eğim aralığı | 15° .. 80° | plan |
| Yaw | serbest, 0..360 sarmalı | plan |
| Hedef sınırı | açık parsellerin sınır kutusu + 2 m pay | plan + pay öneri |
| Kamera asgari yüksekliği | kameranın altındaki arazi + 0.5 m | plan |
| Yakın düzlem | `max(0.3, dist x 0.05)` m | öneri |
| Uzak düzlem | `dist + 2 x R_ada + 20` m | öneri |
| Konum yumuşatma süresi | 0.12 sn | plan |
| Zoom yumuşatma süresi | 0.10 sn | plan |
| Yaw / eğim yumuşatma süresi | 0.10 sn | öneri |
| Parmak basılıyken yumuşatma | yukarıdakilerin yarısı (0.06 / 0.05) | öneri; G3'te ayarlanır |
| Atalet zaman sabiti | 0.30 sn | öneri |

### 3.3 Sınırlar

**Mesafe üst sınırı ("tüm ada + %15"):**

```
R_ada   = açık parsellerin sınır kutusunun (en yüksek nesne dahil) çevrel küre yarıçapı
fovV    = 25 derece
fovH    = 2 x atan( tan(fovV / 2) x genişlik / yükseklik )        // görünür pencereye göre (§3.6)
D_MAX   = 1.15 x R_ada / sin( min(fovV, fovH) / 2 )
```

Örnek (öneri değerlerin kabaca doğrulaması): 16x16 başlangıç adası, R yaklaşık 12 m, 9:19.5 dikey telefon -> fovH yaklaşık 11.7° -> `D_MAX` yaklaşık 135 m. 48x48 ada, R yaklaşık 35 m -> `D_MAX` yaklaşık 395 m. Dar görüş açısı nedeniyle mesafeler büyüktür; bu beklenen durumdur ve uzak düzlem buna göre hesaplanır.

`D_MAX` parsel açıldıkça büyür; yeni değere 0.45 sn'de yumuşak geçilir (kamera sıçramaz).

**Hedef kıstırma:** `target.xz`, açık parsellerin eksen hizalı sınır kutusu + 2 m içinde tutulur. `target.y`, hedef noktasının altındaki arazi yüksekliğidir (çift doğrusal ara değerle, yumuşatılmış); bir nesne odaklanmışsa nesnenin `visualBounds` merkezi.

**Lastik bant:** parmak basılıyken hedef sınırı en çok 1.5 m aşabilir; aşım miktarı 0.3 katsayısıyla sönümlenir (`görünen = sınır + 0.3 x aşım`). Parmak kalkınca sınır içine yay ile döner. "Azaltılmış hareket"te lastik bant yoktur; hedef sınırda durur.

**Zemin koruması:** her karede `konum.y >= arazi(konum.xz) + 0.5 m` denetlenir. Sağlanmıyorsa **eğim artırılır** (kamera yukarı kalkar), mesafe değişmez. Böylece alçak eğimde bir tepenin arkasına geçen kamera toprağa girmez, tepenin üstünden bakar. Eğim düzeltmesi istenen değere değil anlık değere uygulanır ve koşul kalkınca geri bırakılır.

**Eğim-mesafe bağı:** yoktur (oyuncu ikisini bağımsız yönetir). Tek istisna: `dist > 0.6 x D_MAX` iken eğim alt sınırı 15°'den 25°'ye doğrusal yükselir (uzaktan alçak açıyla bakınca ada ufukta ince bir çizgiye döner ve uzak düzlem maliyeti artar).

**Sonsuz değer koruması:** her kare sonunda pozun altı sayısı `Number.isFinite` ile denetlenir; biri bozuksa poz varsayılana sıfırlanır ve tanılama günlüğüne yazılır.

### 3.4 Yumuşatma denklemleri

Kritik sönümlü yay, kapalı biçimli adım (kare hızından bağımsız, kararlı):

```
smooth(x, v, hedef, T, dt):
    w     = 2 / T
    e     = exp(-w x dt)
    fark  = x - hedef
    g     = (v + w x fark) x dt
    v'    = (v - w x g) x e
    x'    = hedef + (fark + g) x e
    döndür (x', v')
```

| Büyüklük | Yumuşatılan | T |
|---|---|---|
| Hedef (x, y, z) | bileşen başına | 0.12 sn |
| Mesafe | `ln(dist)` üzerinde (yakınlaşma algısı logaritmiktir; uzakta ve yakında aynı his) | 0.10 sn |
| Yaw | en kısa yay üzerinden: `fark = ((yaw - hedef + 540) mod 360) - 180` | 0.10 sn |
| Eğim | doğrudan | 0.10 sn |

Kurallar:
- `dt` üst sınırı 1/20 sn; daha uzun kare (takılma, arka plandan dönüş) tek adımda 1/20 olarak işlenir, poz sıçramaz.
- `|x - hedef|` ve `|v|` eşik altına inince (konum 1 mm, açı 0.01°) değer hedefe eşitlenir ve hız sıfırlanır; kamera "durgun" sayılır (§3.10).
- Parmak basılıyken T yarıya iner (doğrudan tutuş hissi); parmak kalkınca tam değere döner.

**Atalet (bırakınca):**

```
bırakma anında v0 = son 80 ms'lik işaretçi örneklerinden en küçük kareler hızı (dünya m/sn veya derece/sn)
|v0| < eşik (0.15 m/sn; 8 derece/sn) ise atalet yok
hedef(t) = hedef0 + v0 x TA x (1 - exp(-t / TA)),   TA = 0.30 sn
|v(t)| < 0.05 m/sn olunca biter
```

- Atalet yalnızca kaydırma ve yaw için vardır; zoom ve eğimde yoktur (fazla kayma baş dönmesi yapar).
- Atalet sırasında ekrana herhangi bir dokunuş ataleti anında keser.
- Hedef sınıra çarparsa hız o eksende sıfırlanır.
- "Azaltılmış hareket" ayarında atalet kapalıdır (plan).

### 3.5 Jest -> kamera eşlemesi

Jestlerin tanınması docs/19'dadır; kamera yalnızca niyet (intent) alır.

| Niyet | Kaynak jest | Kamera davranışı |
|---|---|---|
| `cam.pan` | tek parmak sürükleme (nesne seçili değilken veya nesne dışında) | Parmağın ilk dokunduğu zemin noktası (y = `target.y` düzlemi ile ışın kesişimi) parmağın altında kalacak şekilde hedef ötelenir |
| `cam.zoom` | çimdik | `dist_istenen = dist_başlangıç x (d0 / d1)`; iki parmağın orta noktasının altındaki zemin noktası ekranda sabit kalır (hedef buna göre ötelenir) |
| `cam.yaw` | iki parmak burma | `yaw_istenen = yaw_başlangıç - açıFarkı`; dönme merkezi iki parmağın orta noktasının altındaki zemin noktasıdır |
| `cam.tilt` | iki parmak birlikte dikey | `tilt_istenen = tilt_başlangıç + 0.25 derece x dy(dp)`; yukarı sürükleme kamerayı tepeye kaldırır |
| `cam.focus` | çift dokunuş | §3.5.1 |
| `cam.reset` | pusula düğmesi | yaw 45°, tilt 40°, dist 18 m, hedef = karakter; 0.45 sn |
| `cam.overview` | genel bakış düğmesi | §3.7 |
| `cam.zoomStep` | + / - düğmeleri | `dist x 0.8` / `dist x 1.25`; basılı tutunca saniyede 4 adım |
| `cam.yawStep` | döndür düğmeleri | +45° / -45°; basılı tutunca sürekli 90 derece/sn |
| `cam.tiltPreset` | eğim düğmesi | 25° -> 40° -> 65° -> 25° döngüsü |

**Kaydırma güvenliği:** eğim alçakken (15°) ışın zemine çok uzakta çarpar ve küçük parmak hareketi büyük öteleme üretir. Öteleme hızı, ekran ortasındaki nominal hızın 3 katıyla sınırlanır; ışın zemine hiç çarpmıyorsa (ufkun üstü) nominal hız kullanılır.

**Yaw snap'i (ayar, varsayılan kapalı; Kolay Yapı'da açık):** parmaklar kalkınca istenen yaw en yakın 15°'ye 5°'den yakınsa oraya oturur.

#### 3.5.1 Odaklama

| Çift dokunulan | Sonuç |
|---|---|
| Nesne / bina / yaratım | Hedef = `visualBounds` merkezi. Mesafe = nesnenin çevrel küresi görünür pencerenin kısa kenarının %60'ını dolduracak değer; ama hiçbir zaman mevcut mesafeden **büyük** olmaz (odaklama uzaklaştırmaz) ve `D_MIN`den küçük olmaz |
| Zemin | Hedef = dokunulan nokta; mesafe x 0.6 |
| Karakter | Hedef = karakter; takip yeniden başlar (§3.8) |
| Seçili nesne varken halkadaki "odakla" düğmesi | nesne satırıyla aynı |

Geçiş 0.35 sn; yaw ve eğim değişmez.

### 3.6 Görünür pencere (UI kaplaması telafisi)

Alt sayfa (katalog, yarım yükseklik) veya yan panel açıkken ekranın bir kısmı örtülür. Kamera, hedefi **örtülmemiş alanın ortasına** getirir:

- Görünür pencere = güvenli alan (çentik, ana gösterge) eksi açık panellerin kapladığı dikdörtgen.
- İzdüşüm matrisine ekran-uzayı ofseti uygulanır (görüş merkezi kaydırma); kamera pozu değişmez. Böylece panel açılıp kapanınca dünya "kaymaz", yalnızca bakış merkezi 0.25 sn'de yumuşakça yer değiştirir.
- `fovH` ve odaklamadaki "%60" görünür pencereye göre hesaplanır.
- Kenar otomatik kaydırma bölgeleri (docs/19) görünür pencerenin kenarlarıdır.

### 3.7 Modlar

| Mod | Giriş | Hedef | Mesafe | Eğim | FOV | Özel |
|---|---|---|---|---|---|---|
| **Ada** | varsayılan | ada sınırı + 2 m | 3 m .. `D_MAX` | 15..80° | 25° | karakter takibi (§3.8), soluklaştırma (§3.9) |
| **Kur** (yerleştirme) | Kur düğmesi | Ada ile aynı | aynı | 25..80° | 25° | takip kapalı; sürüklenen hayalet kenara yaklaşınca otomatik kaydırma; seçili nesne "odak öznesi" |
| **Editör** | Atölye / Serbest Atölye | boyut kutusu + 1 hücre | 3 m .. kutuyu sığdıran mesafe x 1.15 | 5..85° | 25° | zemin tablası; kat kesiti düzlemi; ölçek referansı silüeti |
| **Genel bakış** | genel bakış düğmesi | ada merkezi | `D_MAX` | 55° | 25° | uzak temsil katmanı; parsele dokun = oraya uç |
| **Foto** | kamera köşe düğmesi | serbest (ada sınırı + 6 m) | 1.5 m .. `D_MAX` | -5..89° | 15..60° | yükseklik ofseti, yatıklık (roll) +-15°, tilt-shift; docs/31 |
| **Ziyaret** | örnek ada / içe aktarılan anlık görüntü | ziyaret edilen adanın sınırı | Ada ile aynı | aynı | 25° | düzenleme niyetleri yok; "tur" düğmesi (hazır kamera yolu) |
| **Sinematik an** | kutlama (bina kutudan çıkar, parsel açılır, yaratım plakası) | olayın nesnesi | olay tanımı | olay tanımı | 25° | en çok 1.2 sn yaklaşma; dokunuşla anında kesilir |

**Editör eğim aralığı (5..85°)** planın genel 15..80° aralığından bilinçli sapmadır (öneri): saçak altını ve tam tepeden hizalamayı görmek için. Zeminin altından bakış yoktur.

**Genel bakış** bir anahtar gibi çalışır: ilk dokunuş mevcut pozu saklar ve genel bakışa uçar (0.6 sn); ikinci dokunuş saklanan poza döner. Genel bakışta herhangi bir kamera jesti modu Ada'ya çevirir (poz olduğu yerden devam eder). Vay anı 13 ("uzaklaşınca adanın bütün olarak görünmesi") bu geçiştir.

**Mod geçişi:**
- Süre 0.45 sn (genel bakış 0.6 sn), kübik yumuşak giriş-çıkış; poz bileşenleri ayrı ayrı ara değerlenir, yaw en kısa yaydan.
- Geçiş sırasında dokunuş geçişi keser; kamera o anki pozdan oyuncunun kontrolüne geçer.
- Her modun son pozu saklanır (oturum içi); Ada modunun pozu uygulama kapanınca da saklanır.
- "Azaltılmış hareket": uçuş yerine 0.2 sn çapraz geçiş (kararma yok, doğrudan yeni poz + kısa saydamlık).

**Sinematik an kuralları:** oyuncunun elinden kontrolü 1.2 sn'den uzun almaz; olay bitince kamera **önceki** pozuna dönmez, yeni yerinde kalır (geri sıçrama yok); "azaltılmış hareket"te hiç oynamaz; art arda iki sinematik an arasında en az 8 sn vardır (aradaki istekler atlanır).

### 3.8 Karakter takibi (yalnızca Ada modu)

- Karakter "dokun-git" ile yürürken ve oyuncu 1.5 sn'dir kameraya dokunmamışken, karakter görünür pencerenin ortadaki %60'lık "rahat çerçeve"sinden çıkarsa hedef, karakteri çerçeveye geri alacak kadar kayar (T = 0.4 sn).
- Oyuncu kamerayı elle oynatınca takip askıya alınır; bir sonraki "dokun-git" komutunda veya karaktere çift dokunuşta yeniden başlar.
- Takip mesafeyi, yaw'ı ve eğimi **değiştirmez**.
- Karakter boşta kendi kendine dolaşırken (yaşam sistemi, docs/12) takip yoktur; kamera oyuncunun bıraktığı yerde kalır.

### 3.9 Engel soluklaştırma

Amaç: odak öznesi bir duvarın, ağacın veya binanın arkasında kalınca oyuncu onu yine görsün; kamera hiçbir zaman itilmesin.

**Odak öznesi** (öncelik sırasıyla): sürüklenen hayalet -> seçili nesne -> (Ada modunda) karakter. Özne yoksa soluklaştırma yapılmaz.

**Algoritma (karede bir kez değil, 100 ms'de bir veya kamera/özne anlamlı değişince):**

```
1. Öznenin visualBounds'undan 5 örnek nokta: merkez + ekran-uzayında 4 uç.
2. Her örnek için kamera -> nokta doğru parçası; geniş faz: doğru parçasının geçtiği hücrelerdeki nesneler (docs/15 mekânsal hash).
3. Doğru parçası bir nesnenin visualBounds kutusunu kesiyorsa o nesne "engel adayı".
4. Aday, öznenin kendisi / öznenin destek ebeveyni / zemin kaplaması (katman 0-1) ise atlanır.
5. En az 2 örneği kesen adaylar engel sayılır (tek örnek: kenarından sıyırıyor, soluklaştırma gereksiz).
6. Kameraya en yakın 6 engel soluklaştırılır; fazlası olduğu gibi kalır.
```

**Görünüm:**
- Engel, saydamlık yerine **delikli desenle** (ekran-uzayı noktalı örüntü) %25 görünürlüğe iner. Gerçek saydamlık sıralaması, derinlik yazma sorunu ve ek çizim geçişi yoktur (min cihaz bütçesi).
- Geçiş 0.15 sn; engel olmaktan çıkan nesne 0.25 sn'de geri dolar (yanıp sönme önlenir; çıkışta 200 ms gecikme).
- Soluk nesne dokunuş almaz: dokunuş arkasındaki özneye veya zemine gider.
- Pişmiş yaratım ve bina tek nesne olarak solar. Yakın temsildeki nesneler instanced olduğundan soluklaştırma bir **örnek özniteliğidir** (örnek başına 1 bayt). Orta ve uzak temsildeki birleşik chunk mesh'leri soluklaştırılmaz; bu mesafede odak öznesi zaten seçilemez.
- Karakter için ek kural: karakter bir binanın arkasına geçtiğinde bina solmaz; onun yerine karakterin silüeti binanın üstüne ince çizgiyle çizilir (binaların sürekli yanıp sönmesi rahatsız eder). Soluklaştırma yalnızca oyuncu bir nesneyle **çalışırken** (seçim, sürükleme) devreye girer.

**Editörde:** aynı algoritma parça düzeyinde çalışır (özne = seçili parça). Ek olarak kat kesiti (docs/14) kesme düzleminin üstünü tümüyle gizler. X-ışını (seçimin arkasındaki her şeyi göster) 1.1'dedir.

### 3.10 Render ile ilişki ve maliyet

| Konu | Kural |
|---|---|
| Ayıklama yenileme | Chunk frustum ayıklaması yalnızca poz "anlamlı" değişince yeniden hesaplanır: hedef > 0.25 m, yaw/eğim > 0.5°, mesafe > %2 |
| Temsil katmanı seçimi | Chunk merkezine kamera mesafesi / `dist` oranına göre yakın / orta / uzak (eşikler docs/37); katman değişimi histerezisli |
| Durgun kamera | Kamera durgunken (§3.4) görünüm ve izdüşüm matrisleri yeniden hesaplanmaz; dünya animasyonları yine çizilir |
| Gölge | Tek kaskad ada sınırına sığdırılmıştır (plan §6); kameradan bağımsızdır, kamera hareketi gölge haritasını yeniden çizdirmez |
| Tahsis | Poz güncellemesi, ışın sorguları ve soluklaştırma havuzlu vektörlerle çalışır; kare başına tahsis 0 |
| Arka plan | Uygulama arka plandayken kamera güncellenmez; dönüşte `dt` sınırı sıçramayı önler |
| Bağlam kaybı | WebGL/WebGPU bağlamı yeniden kurulunca poz korunur (poz render nesnelerinden bağımsız saklanır) |
| Çözünürlük | Kamera hızlı hareket ederken dinamik çözünürlük düşürme docs/37'nin kararıdır; kamera yalnızca "hareket halinde" bayrağını yayınlar |

### 3.11 Tablet ve yön

- Dikey FOV her yönde 25°'dir. Yatayda `fovH` büyür, `D_MAX` küçülür (ada daha yakından sığar).
- Cihaz döndüğünde poz korunur; `D_MAX` yeniden hesaplanır; mevcut mesafe yeni sınırı aşıyorsa 0.45 sn'de içeri çekilir. Süren jest iptal edilir (docs/19).
- Yan panel (tablet, 1.1+) görünür pencereyi yandan daraltır; §3.6 aynen geçerlidir.

### 3.12 Kenar durumları

| # | Durum | Davranış |
|---|---|---|
| 1 | Ada tek parsele küçük, `D_MAX` < 3 m çıkıyor | `D_MAX = max(D_MAX, 12 m)` |
| 2 | Parsel açıldı, oyuncu genel bakışta | `D_MAX` büyür, kamera yeni genel bakışa 0.6 sn'de açılır (vay anı 5 ile birlikte) |
| 3 | Odaklanan nesne silindi | Hedef son konumda kalır; özne boşalır; soluklaşmış engeller geri dolar |
| 4 | Çimdik sırasında mesafe sınıra dayandı | Parmaklar hareket etse de mesafe sabit; lastik bant yok; sınırda hafif titreşim (bir kez) |
| 5 | Eğim sınırında iki parmak dikey sürükleme | Eğim sabit kalır; jest tüketilir (kaydırmaya dönüşmez) |
| 6 | Hedef, yüksek bir tepenin üstünden alçak bölgeye geçti | `target.y` yumuşatılır (T = 0.12 sn); kamera zıplamaz |
| 7 | Çok hızlı savurma ile hedef sınıra çarptı | O eksende hız sıfırlanır; diğer eksende atalet sürer |
| 8 | Arazi düzenleme hedefin altındaki yüksekliği değiştirdi | `target.y` yeni yüksekliğe yumuşakça gider |
| 9 | Editörden adaya dönüş | Ada modunun saklı pozu; yeni yaratım yerleştirme hayaleti ekran ortasında |
| 10 | Ziyaret edilen ada oyuncununkinden büyük | Sınırlar ziyaret edilen adadan hesaplanır |
| 11 | Foto modundan çıkış | FOV, yatıklık ve yükseklik ofseti 0.3 sn'de varsayılana döner; Ada pozu foto moduna giriş anındaki pozdur |
| 12 | Düşük kare hızı (15 fps) | `dt` sınırı sayesinde yay kararlı; atalet süresi gerçek zamana bağlı kalır |
| 13 | Panel açılırken kaydırma jesti sürüyor | Görünür pencere ofseti jest bitene kadar dondurulur |
| 14 | İki ayrı düğme isteği üst üste (sıfırla + genel bakış) | Son istek kazanır; önceki geçiş o anki pozdan devralınır |

---

## 4. Veri

Kamera pozu oyun durumunun (`core`) parçası **değildir**; komut günlüğüne girmez. Ayarlar dosyasında saklanır (docs/39 "yerel tercihler").

```json
{
  "camera": {
    "island": { "target": [12.5, 0.0, 9.0], "yaw": 45, "tilt": 40, "dist": 18 },
    "yawSnap": false,
    "invertTilt": false,
    "reducedMotion": false
  }
}
```

**Ayar tablosu (içerik değil, yapılandırma: `packages/render/camera/config.ts`; özellik bayraklarıyla ayarlanabilir):**
```json
{
  "fovV": 25, "defaultYaw": 45, "defaultTilt": 40, "defaultDist": 18,
  "distMin": 3, "overviewMargin": 1.15, "tiltMin": 15, "tiltMax": 80,
  "targetPad": 2, "groundClearance": 0.5,
  "smooth": { "target": 0.12, "zoom": 0.10, "angle": 0.10, "heldFactor": 0.5 },
  "inertia": { "tau": 0.30, "minSpeed": 0.15, "stopSpeed": 0.05, "sampleMs": 80 },
  "rubber": { "max": 1.5, "factor": 0.3 },
  "fade": { "samples": 5, "minHits": 2, "maxObjects": 6, "alpha": 0.25, "inMs": 150, "outMs": 250, "holdMs": 200, "periodMs": 100 },
  "modes": {
    "build":  { "tiltMin": 25, "tiltMax": 80 },
    "editor": { "tiltMin": 5, "tiltMax": 85, "pad": 1 },
    "photo":  { "distMin": 1.5, "tiltMin": -5, "tiltMax": 89, "fovMin": 15, "fovMax": 60, "roll": 15, "pad": 6 },
    "overview": { "tilt": 55, "ms": 600 }
  }
}
```

**Sinematik an tanımı (içerik; olay verisinin parçası):**
```json
{ "id": "cam.moment.unbox_01", "frame": "object", "fill": 0.5, "tiltDelta": -5, "yawDelta": 10, "ms": 1200, "ease": "outCubic" }
```

**Ziyaret turu yolu (içerik; örnek adalarla gelir):** `[{ "target": [..], "yaw": .., "tilt": .., "dist": .., "ms": .. }, ...]`, en çok 12 nokta; Catmull-Rom ara değer.

---

## 5. Hata durumları

| Hata | Neden | Önleme | Tespit | Kurtarma |
|---|---|---|---|---|
| Kamera yer altında | Alçak eğim + engebeli arazi | Zemin koruması (§3.3) | Her karede yükseklik denetimi | Eğim artırılır |
| Kamera sonsuza gitti / NaN poz | Sıfıra bölme (parmak mesafesi 0), bozuk ayar | Çimdikte `d1 >= 8 dp` tabanı; ayar şeması | Kare sonu `isFinite` | Varsayılan poza sıfırla + tanılama |
| Kesme (clipping): nesne yakın düzlemden geçiyor | Çok yakın mesafe + uzun nesne | Yakın düzlem mesafeye bağlı; `D_MIN` 3 m | Görsel test | Yakın düzlem alt sınırı 0.3 m |
| Derinlik titremesi (z-fight) uzakta | Yakın/uzak oranı çok büyük | Yakın düzlem `dist x 0.05`; uzak düzlem ada ölçüsünde | Görsel regresyon | Oran <= 1:2000 tutulur |
| Titreme (jitter) | Çift yumuşatma, değişken `dt`, kare içinde çok girdi | Tek yay katmanı; `dt` sınırı; girdi karede bir kez | Kare kare poz farkı testi | - |
| Kamera sıkıştı | Engel çarpışması | Çarpışma yok; yalnızca soluklaştırma | - | - |
| Oyuncu adayı kaybetti | Aşırı uzak/kenar | Hedef ve mesafe sınırları; pusula düğmesi her zaman görünür | Oynatma testi | Pusula -> varsayılan poz |
| Soluklaştırma yanıp sönüyor | Özne kenarda gidip geliyor | En az 2 örnek; 200 ms çıkış gecikmesi | Görsel test | - |
| Kaydırma hızı patladı | Alçak eğimde ışın uzakta | Hız sınırı (3x nominal) | Birim testi | - |
| Mod geçişi yarıda kaldı | Dokunuş, arka plan | Geçiş kesilebilir; poz her an geçerli | - | O anki pozdan devam |
| Saklı poz artık sınır dışında | Parsel/ada değişti, içe aktarma | Yüklemede sınır uygulaması | Açılış | Kıstır; olmazsa varsayılan |
| Yön değişimi sonrası ada taşıyor | `D_MAX` küçüldü | Yeniden hesap | - | Yumuşak içeri çekme |
| Sinematik an kontrolü geri vermedi | Olay bitiş sinyali gelmedi | Sert süre sınırı 1.2 sn | Zaman aşımı | Kontrol oyuncuya geçer |

---

## 6. Test ve kabul ölçütleri

**Birim (kamera matematiği saf fonksiyonlardır; Babylon gerektirmez):**
- `smooth`: T süresinde hedefe %86'dan fazla yaklaşma; aşım (overshoot) yok; `dt` = 1/120, 1/60, 1/30, 1/20 için sonuçlar %1 içinde aynı.
- Yaw en kısa yay: 350 -> 10 geçişi +20° yönünde.
- `D_MAX` formülü: 16x16, 48x48; dikey ve yatay en-boy oranları.
- Hedef kıstırma, lastik bant, zemin koruması.
- Çimdik sabit nokta: çimdik öncesi ve sonrası, orta noktanın altındaki dünya noktası ekranda <= 2 px oynar.
- Kaydırma sabit nokta: dokunulan zemin noktası parmağın altında <= 2 px (eğim 25..80° için).
- Atalet: toplam kayma = `v0 x TA`; dokunuşla kesilme.

**Özellik tabanlı:** rastgele niyet dizileri (10.000 adım) -> poz her zaman sonlu; mesafe `[D_MIN, D_MAX]`; eğim mod aralığında; hedef sınır + lastik bant içinde; kamera yüksekliği >= arazi + 0.5 m.

**Görsel / bütünleşik (Playwright + ekran görüntüsü):**
- 6 ekran boyutu x dikey/yatay: genel bakışta ada tümüyle görünür, kenar payı >= %10.
- Alt sayfa açık/kapalı: odaklanan nesne görünür pencerenin ortasında.
- Soluklaştırma: bir duvarın arkasına nesne sürükle -> duvar delikli görünür, nesne görünür.
- Mod geçişleri: her mod çifti için geçiş + yarıda kesme.

**Performans (min cihaz):**
- Kamera güncellemesi (poz + sınırlar + soluklaştırma sorgusu) kare başına <= 0.3 ms.
- Sürekli kaydırmada kare süresi bütçede (30 fps sabit); tahsis 0.
- 5.000 nesneli sentetik adada genel bakışa geçiş sırasında kare düşmesi <= 2 kare.

**Kabul (G3 kapısı: "jest çakışma test listesi %100, 60 fps orta cihaz"):**
- Yukarıdaki testler yeşil.
- Oynatma testinde hiçbir oyuncu adayı "kaybetmiyor" (pusulaya gereksinim duymadan 5 dakika geziyor) veya kaybederse pusulayı yardımsız buluyor.
- 4-6 yaş testinde çocuklar yalnızca düğmelerle (çimdiksiz) yakınlaşıp uzaklaşabiliyor.
- "Azaltılmış hareket" açıkken hiçbir uçuş canlandırması ve atalet yok.

---

## 7. Bağımlılıklar

| Doküman | İlişki |
|---|---|
| docs/19 | Jest tanıma, niyetler, düğme alternatifleri, kenar otomatik kaydırma |
| docs/15 | `visualBounds`, mekânsal hash (soluklaştırma sorgusu), çalışma düzlemi ışını |
| docs/14 | Editör sahnesi, boyut kutusu, kat kesiti |
| docs/17 | Arazi yükseklik sorgusu |
| docs/08, docs/09 | Açık parsellerin sınır kutusu, parsel açılış anı |
| docs/12 | Karakter konumu, dokun-git |
| docs/31 | Foto modu ayrıntıları, tilt-shift, kamera yolu şablonları |
| docs/29 | Ziyaret modu, örnek adalar |
| docs/35 | Delikli soluklaştırma gölgelendiricisi, gölge kaskadı |
| docs/37 | Temsil katmanı eşikleri, dinamik çözünürlük, kare bütçesi |
| docs/44 | Azaltılmış hareket, tek elle kullanım |
| docs/46 | `render` katmanı; kamera `core`a bağımlı değildir, yalnızca seçicileri okur |

---

## 8. Yeni sabitler (öneri)

Hepsi G3 oynatma testinde ayarlanır; ekonomiyle ilişkili olan yoktur.

| Sabit | Değer | Not |
|---|---|---|
| Varsayılan mesafe | 18 m | plan yalnızca yaw ve eğimi verir |
| Hedef payı | 2 m | |
| Yakın düzlem | `max(0.3, dist x 0.05)` | |
| Uzak düzlem | `dist + 2 x R_ada + 20` | |
| Yaw / eğim yumuşatma | 0.10 sn | plan yalnızca konum ve zoom verir |
| Basılıyken yumuşatma katsayısı | 0.5 | |
| Atalet: zaman sabiti / başlama / durma / örnek penceresi | 0.30 sn / 0.15 m/sn ve 8 derece/sn / 0.05 m/sn / 80 ms | |
| Lastik bant | en çok 1.5 m, katsayı 0.3 | |
| `dt` üst sınırı | 1/20 sn | |
| Durgunluk eşiği | 1 mm, 0.01° | |
| Eğim duyarlılığı | 0.25 derece / dp | |
| Düğme adımları | zoom x0.8 / x1.25; yaw 45°; eğim ön ayarları 25 / 40 / 65° | |
| Yaw snap'i | 15° adım, 5° yakalama | plan "15°'lik yumuşak snap seçeneği" |
| Uzak mesafede eğim alt sınırı | 0.6 x `D_MAX` üstünde 15 -> 25° | |
| Asgari `D_MAX` | 12 m | |
| Kaydırma hız sınırı | 3x nominal | |
| Odaklama doluluk oranı | %60 | |
| Geçiş süreleri | mod 0.45 sn, genel bakış 0.6 sn, odak 0.35 sn, panel ofseti 0.25 sn | |
| Kur modu eğim alt sınırı | 25° | yerleştirmede zemin okunaklı kalsın |
| Editör eğim aralığı | 5..85° | plandan bilinçli sapma |
| Foto modu sınırları | mesafe 1.5 m, eğim -5..89°, FOV 15..60°, yatıklık +-15°, pay 6 m | docs/31 ile |
| Genel bakış eğimi | 55° | |
| Takip: bekleme / rahat çerçeve / T | 1.5 sn / %60 / 0.4 sn | |
| Soluklaştırma | 5 örnek, >= 2 isabet, en çok 6 nesne, %25 görünürlük, 150 / 250 / 200 ms, 100 ms'de bir | |
| Sinematik an | en çok 1.2 sn, aralık >= 8 sn | |
| Ayıklama yenileme eşikleri | 0.25 m, 0.5°, %2 | docs/37 ile |
| Ziyaret turu | en çok 12 nokta | |
