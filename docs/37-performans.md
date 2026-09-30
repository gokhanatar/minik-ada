# 37 — Performans

> Kapsam: 1.0 — bütçeler, kalite profilleri, chunk/instancing/pişirme/LOD stratejisi, uyarlamalı kalite, yükleme sırası, WebView/WebGPU risk önlemleri, sentetik ada kıyasları, Faz 1 spike protokolü; hedef 5.000 nesne min cihazda 30 fps. 1.1–1.2 — 300 parçalı yaratımlar için pişirme bütçesi güncellemesi. 1.5+ — CDN'den tembel içerik yüklemenin kare bütçesine etkisi. 2.0 — 96 x 96 ada, 10.000+ nesne, uzak chunk akışı.

## 1. Amaç ve ilkeler

1. **İlk günden bütçe.** Her sistemin sayısal bütçesi vardır (tasarım sütunu 5). Bütçe aşımı CI'ı kırar; optimizasyon sona bırakılmaz.
2. **Mantıksal nesne, render nesnesi değildir.** Durum 10.000+ kayıt tutabilir; render yalnız görünür chunk'ları, seçilen temsil katmanında somutlaştırır (plan §7.7).
3. **Az çizim çağrısı, tek materyal ailesi.** Palet atlası sayesinde neredeyse her şey aynı materyaldir; birleştirme ve örnekleme (instancing) doğal olarak mümkündür.
4. **Kare başına tahsis sıfır.** Çöp toplayıcı duraksaması WebView'da en sinsi takılma kaynağıdır; havuzlama zorunludur.
5. **Ağır iş ana iş parçacığının dışında.** Pişirme, chunk birleştirme, yol bulma, içerik çözme Web Worker'da; sonuç kare bütçesine yayılarak uygulanır.
6. **Bozulmak yerine sadeleş.** Isınma, FPS düşüşü, bellek baskısı durumunda kalite kademeli düşer; oyun asla takılıp kalmaz.
7. **Ölç, tahmin etme.** Bu dokümandaki türetilmiş sayılar Faz 1 spike'ı ve sentetik ada kıyaslarıyla doğrulanır (§3.14, §3.15).

## 2. Kararlar

| Karar | Bu dokümandaki sonucu |
|---|---|
| K1 Motor | Babylon.js; WebGPU tercih, WebGL2 yedek; iki arka uç da sınanır. Spike geçemezse Godot 4 |
| K6 Yaratım formatı | biten yaratım tek mesh'e pişirilir; adada 1–2 çizim çağrısı, kopyaları örneklenir |
| K7 Fizik yok | fizik maliyeti sıfır; destek grafı `core`'da, 150 parça için < 1 ms |
| K8 Tamsayı koordinat | durum tamsayı dizilerde; render'da kayan noktaya bir kez çevrilir |
| K9 Komut deseni | render, durum olaylarına abone "görünüm"; yalnız değişen chunk kirlenir |
| K13 Prosedürel sanat | LOD'lar aynı reçetenin kaba hali; palet atlası tek doku |
| K15 Zamanlayıcı yok | arka planda simülasyon yok; arka planda render ve tick tamamen durur |
| Plan §7.6 | bütçe tablosu, cihaz matrisi, teknik listesi |
| Plan §7.7 | parsel = chunk (8 x 8), üç temsil katmanı, hedefler 100 -> 10.000+ |
| Plan §11.1 G1 | min cihazda >= 30 fps, < 450 MB, 20 dk'da bellek artışı yok, açılış <= 5 sn |

## 3. Kurallar ve akışlar

### 3.1 Bütçeler

**Ana bütçe (plan §7.6; tek doğruluk kaynağı plandır):**

| Kalem | Min cihaz | Orta | Amiral |
|---|---|---|---|
| FPS | 30 sabit | 60 (uyarlamalı) | 60 |
| Çizim çağrısı (tüm geçişler toplamı) | <= 120 | <= 180 | <= 250 |
| Görünür üçgen | <= 150k | <= 300k | <= 500k |
| Doku belleği | <= 96 MB | <= 160 MB | <= 256 MB |
| Toplam süreç belleği | <= 450 MB | <= 650 MB | <= 900 MB |
| Gölge | leke gölge | 1 kaskad 1024 | 1 kaskad 2048 |
| İskeletli karakter | 6 | 10 | 12 |
| Parçacık | 100 | 200 | 300 |
| DOM düğümü (UI) | <= 1.200; açık panel dışında render yok | | |
| Soğuk açılış -> oynanabilir ada | <= 5 sn | <= 3.5 sn | <= 2.5 sn |
| Kare başına JS | <= 8 ms | <= 6 ms | <= 4 ms |

**Kare başına JS dağılımı (öneri; min cihaz, 8 ms):**

| Dilim | Bütçe |
|---|---|
| Girdi ve jest makinesi | 0.3 ms |
| `core` komutları ve sistem tick'leri (NPC 4 Hz, karelere yayılmış) | 0.8 ms |
| Render görünüm eşitlemesi (durum farkı -> sahne) | 1.2 ms |
| İskelet animasyonu ve prosedürel hareket | 1.5 ms |
| Ayıklama, LOD, chunk yöneticisi | 0.8 ms |
| Motorun çizim hazırlığı | 2.0 ms |
| UI güncellemeleri (Svelte) | 0.8 ms |
| Ses, tanılama, diğer | 0.3 ms |
| Pay | 0.3 ms |

Worker sonuçlarının uygulanması (chunk mesh yükleme, pişmiş mesh bağlama) bu dilimlerin dışında ayrı bir **kare başına 2 ms** bütçeyle sınırlıdır; bütçe dolunca kalan iş sonraki kareye kalır.

**Çizim çağrısı dağılımı (öneri; min cihaz, 120):**

| Kalem | Çağrı |
|---|---|
| Arazi chunk'ları (görünür) | 12 |
| Su, gök | 2 |
| Yakın katman statik birleşik mesh (4 chunk x en çok 2 materyal) | 8 |
| Orta ve uzak katman chunk mesh'leri | 24 |
| Örneklenmiş gruplar (yakın katman) | 24 |
| Pişmiş yaratımlar (farklı yaratım türü) | 14 |
| Hareketli parçalar (Canlandır) | 8 |
| Karakter, NPC, hayvan (6 iskeletli) | 8 |
| Temas lekeleri, gece ışık lekeleri (örneklenmiş) | 2 |
| Parçacık sistemleri | 6 |
| Hayalet, seçim, zemin işaretleri | 6 |
| Dünya uzayı UI (piktogram dörtgenleri) | 2 |
| Pay | 4 |

Gölge haritası geçişi (orta ve amiral) çizim çağrısı bütçesine dahildir; bu yüzden gölge haritası her kare yenilenmez (§3.7).

**Varlık üçgen bütçeleri (plan §8 + öneri):**

| Varlık | LOD0 | LOD1 | Uzak temsil |
|---|---|---|---|
| Küçük nesne | <= 300 | <= 120 | çizilmez (0.4 m'den küçükse) veya 12 üçgen kutu |
| Orta nesne | <= 800 | <= 320 | <= 28 |
| Büyük nesne | <= 2.000 | <= 800 | <= 60 |
| Bina | <= 6.000 | <= 2.400 | <= 200 |
| Karakter / NPC (giyinik, birleşik) | <= 3.500 | <= 1.200 | çizilmez |
| Hayvan | <= 1.500 | <= 600 | çizilmez |
| Pişmiş yaratım (150 parça) | <= 12.000 | <= 4.000 | <= 120 |
| Chunk uzak mesh'i (toplam) | — | — | <= 4.000 (min) / 6.000 / 10.000 |

**Detay Puanı (ada bütçesi; plan §4.8) — render ağırlığı formülü (öneri, `docs/08` ve ekonomi simülatörüyle birlikte doğrulanır):**
`cost = max(1, round(üçgen(LOD0) / 250 + 2 x ekMateryal + 3 x hareketliParça + 1 x ışıklı + 1 x etkileşimNoktası))`; aynı chunk'ta aynı varlığın 6. ve sonraki kopyaları yarım puan sayılır (örnekleme). 1 puan yaklaşık bir orta dekor. Ada bütçesi 300 -> 3.000 puan (plan).

### 3.2 Cihaz katmanı ve kalite profilleri

**Katman tespiti (ilk açılışta, sonra büyük sürüm güncellemesinde):**
1. `DeviceInfo` (platform eklentisi): model, işletim sistemi sürümü, fiziksel bellek, WebView sürümü.
2. Bilinen modeller tablosu (`content/config/device_tiers.json`): iPhone XR/XS/11 ailesi -> Düşük; iPhone 12–14 -> Orta; iPhone 15 Pro ve sonrası, M işlemcili iPad -> Yüksek; iPad 9 -> Düşük. Android'de bilinen yonga aileleri.
3. Tabloda yoksa: fiziksel bellek (< 4 GB -> Düşük + azaltılmış bellek; 4–6 GB -> Düşük/Orta adayı; >= 8 GB -> Orta/Yüksek adayı) + GPU adı (`WEBGL_debug_renderer_info`) + **2 sn'lik mikro kıyas** (sabit sentetik sahne, ekrana çizilmeden; medyan kare süresi) ile karar.
4. Desteklenmeyen cihaz (WebGL2 yok, bellek < 3 GB, WebView güncel-2'den eski): açılışta net mesaj (yazılı + piktogram), çökme değil.
5. Oyuncu ebeveyn alanından profili elle düşürebilir (yükseltemez; bellek güvenliği).

**Profiller:**

| Ayar | Düşük | Orta | Yüksek |
|---|---|---|---|
| FPS hedefi | 30 | 60 (uyarlamalı) | 60 |
| Azami render pikseli | 1.3 MP | 2.0 MP | 3.2 MP |
| Kenar yumuşatma | MSAA 2x (yoksa kapalı) | MSAA 4x | MSAA 4x |
| Gölge | temas lekesi | 1 kaskad 1024 + leke | 1 kaskad 2048 + leke |
| Yakın katman chunk sınırı | 4 | 6 | 9 |
| Chunk uzak mesh bütçesi | 4.000 üçgen | 6.000 | 10.000 |
| İskeletli karakter | 6 | 10 | 12 |
| Animasyon güncelleme hızı (uzak karakter) | 15 Hz | 30 Hz | kare hızı |
| Parçacık | 100 | 200 | 300 |
| Gece ışık lekesi | 12 | 24 | 40 |
| Bitki sallanması | yakın katman | yakın + orta | hepsi |
| Su | düz ton + köşe dalgası | + kıyı köpüğü | + gök tonu yansıması |
| Tilt-shift | yok | yalnız foto modu | foto modu |
| Doku/atlas çözünürlüğü (küçük resimler) | 128 px | 128 px | 256 px |

**Tasarruf kipi** (her profilin üstüne biner): 30 fps kilit + Düşük profil değerleri + parçacık %50. Tetikleyiciler: düşük güç kipi, termal durum "ciddi", uyarlamalı kalitenin son basamağı, oyuncu seçimi.

**Azaltılmış bellek katmanı** (3 GB Android): Düşük profil + `docs/38` kısıtları (yakın katman 3 chunk, küçük resim önbelleği yarım, 5.000 yerine 3.000 nesne hedefi).

Arayüz (DOM) her profilde cihazın yerel çözünürlüğünde çizilir; render ölçeği yalnız 3B tuvali etkiler (ikonlar her zaman keskin).

### 3.3 Chunk sistemi ve temsil katmanları

- **Bölümleme:** parsel = chunk (8 x 8 hücre). Ada 36 chunk (48 x 48, baştan hazır; 1.0'da açılabilir parsel tavanı 22). Her chunk: nesne kimlik listesi, statik birleşik mesh (katman başına), örnekleme tamponları, kirli bayrakları (`static`, `instances`, `far`), sınır kutusu, üçgen sayaçları.
- **Mekansal sorgu:** hücre ızgarası hash'i (`core`); render tarafında chunk sınır kutusu + frustum testi.

| Katman | İçerik | Animasyon / etkileşim | Seçim ölçütü |
|---|---|---|---|
| Yakın | statik nesneler LOD0 veya LOD1 (nesne ekran yüksekliğine göre) birleşik mesh + örneklenmiş gruplar + pişmiş yaratımlar + hareketli parçalar | var | chunk ekran genişliğinin >= %35'ini kaplıyor |
| Orta | chunk birleşik LOD1 mesh (tek parça), yaratımlar LOD1 | yok; etkileşim noktası yok | %8–%35 |
| Uzak | chunk başına pişmiş düşük detay mesh (tüm ada <= 36 çizim) | yok | < %8 veya genel bakış |

- **Histerezis:** katman değişimi eşikleri iki yönde %15 farklıdır (titreşim önlenir); geçiş 200 ms çapraz karartma (titrek geçiş desenli, saydamlık sıralaması gerektirmez).
- **Bütçe denetleyicisi:** ekran kapsama ölçütünden sonra görünür üçgen toplamı hesaplanır; profil bütçesinin %90'ını aşıyorsa en küçük ekran kapsamalı yakın chunk ortaya, o da yetmezse orta chunk uzağa indirilir. Yakın katman chunk sayısı profil sınırını aşamaz. Böylece oyuncu ne kadar yoğun kurarsa kursun kare bütçesi korunur; bedeli uzaktaki detayın sadeleşmesidir.
- **Seçili nesnenin chunk'ı** her zaman yakın katmandadır.
- **Kirli bölge yenileme:** bir komut yalnız ilgili chunk'ın ilgili bayrağını kirletir. Yeniden birleştirme worker'da yapılır; yeni mesh hazır olana kadar eski mesh ekranda kalır (boş kare yok). Taşınan/silinen nesnenin üçgenleri eski birleşik mesh'te **indeks aralığı sıfırlanarak** anında gizlenir (chunk mesh'i nesne başına indeks aralığı tablosu tutar).
- **Canlı nesne:** seçili veya sürüklenen nesne birleşik mesh'ten çıkarılıp tekil mesh olarak çizilir; bırakılınca chunk kirlenir.
- **Yeniden birleştirme bütçesi:** tek chunk (140 nesne) worker'da <= 40 ms (min cihaz hedefi); ana iş parçacığında GPU'ya yükleme <= 2 ms/kare dilimlerle. Art arda düzenlemede birleştirme 300 ms sakinlik beklenerek toplanır (her dokunuşta yeniden birleştirme yok).
- **Simülasyon:** yalnız yakın katman + komşu chunk'lardaki etkileşimler ve NPC'ler etkin (plan §7.7). Kamera dışı NPC konumu program saatinden hesaplanır (plan §3.6).
- **Arazi:** chunk başına tek mesh (yükseklik + boya katmanı köşe verisinde palet indeksi olarak); uçurum/rampa kalıpları birleşik. Arazi düzenlemesi yalnız o chunk'ı ve kenar komşularını kirletir.

### 3.4 Instancing ve materyal

- **Materyal ailesi:** (1) opak palet materyali (dünyadaki nesnelerin tamamına yakını; ışıklı hücreler aynı gölgelendiricide), (2) iskeletli palet materyali, (3) su, (4) cam/saydam, (5) hayalet/seçim, (6) arazi (palet + boya karışımı), (7) parçacık/leke. Yeni materyal eklemek ADR ister.
- **Birleştir ya da örnekle kuralı (chunk başına):** aynı mesh + aynı renk kanalı düzeni chunk'ta **6 veya daha fazla** kez varsa ince örnek (thin instance) grubu olur; daha azsa statik birleşik mesh'e katılır. Gerekçe: ince örnek grubu başına bir çizim çağrısı; çok çeşitli ama az kopyalı içerikte örnekleme çağrı sayısını patlatır.
- **Örnek başına veri:** dönüşüm matrisi + 3 renk kanalının palet indeksi (tek vec4'e paketli) + seçim/vurgulama bayrağı. Oyuncunun boyaması doku veya materyal üretmez.
- **Birleşik mesh'te renk:** oyuncu rengi köşe UV'sine pişirilir (palet hücresi); renk değişimi chunk'ı kirletir.
- **Örnek ayıklama:** ince örnek grupları chunk başına tutulduğundan ayıklama chunk düzeyindedir; grup içi tek tek ayıklama yapılmaz.
- **Pişmiş yaratımlar:** aynı yaratımın kopyaları örneklenir (plan §4.9). İç içe modüller pişirmede açılır ve tek mesh'e katılır; adada ayrı duran modül kopyaları örneklenir.
- **Saydam nesneler:** sıralama maliyeti nedeniyle chunk başına birleşik tek saydam mesh; saydam yüzey bütçesi chunk başına 600 üçgen.
- **Gölgelendirici çeşitleri:** özellik kombinasyonları sınırlıdır (iskelet var/yok, örnekleme var/yok, rüzgar var/yok, gölge alır/almaz); toplam çeşit <= 16. Hepsi açılışta önceden derlenir (§3.12).

### 3.5 Pişirme

**Yaratım pişirme (plan §4.9; "Bitir"de, worker'da):**
1. Parçaların reçeteleri LOD0 mesh'lerine açılır; dönüşümler uygulanır.
2. Materyal başına birleştirme (hedef 1–2 çizim çağrısı).
3. İç yüzey ayıklama: tamamen başka parçanın içinde kalan üçgenler atılır (ızgara tabanlı doluluk testi; yaklaşık ama güvenli: emin değilse tutar).
4. Eş düzlemli yüzey çakışması için 1 alt-birim öteleme (z-fight önlemi; Yaratım Sağlığı önerisiyle aynı veri).
5. Köşe kapanması pişirme (`docs/35` §3.3).
6. LOD1: aynı reçetelerin LOD1 çıktıları birleştirilir (mesh sadeleştirme algoritması değil; reçete kaba hali) + 0.15 m'den küçük parçalar atılır.
7. Uzak temsil ve gölge vekili: sınır hacimlerinden kaba kabuk (<= 120 üçgen).
8. Hareketli parçalar (en çok 8) ayrı tutulur; her biri ayrı küçük mesh.
9. Çıktı `bakedHash` ile önbelleğe yazılır (bellek + disk; `docs/38`). Aynı hash yeniden pişmez.

Süre hedefleri (min cihaz, worker): 40 parça <= 150 ms, 150 parça <= 600 ms, 300 parça (1.2) <= 1.5 sn. Pişirme sürerken oyuncu 2–4 sn'lik kutlama animasyonunu görür; bekleme hissi yok (K15 ile uyumlu: bu bir zamanlayıcı değil, işlem süresidir ve kutlamadan kısadır).

**Chunk pişirme:** üç katman mesh'i (yakın birleşik, orta LOD1, uzak) kirli bayrağa göre ayrı ayrı üretilir. Uzak mesh diskte önbelleklenir (chunk içerik hash'i): açılışta tüm ada uzak temsili önbellekten gelir (§3.12).

**Küçük resim pişirme:** ayrı, düşük öncelikli kuyruk; kare başına en çok 1 küçük resim, yalnız kare süresi bütçenin %70'inin altındayken (boşta).

### 3.6 LOD ve ayıklama

- Nesne LOD'u ekran yüksekliğine göre seçilir (dar FOV nedeniyle uzaklık yerine): izdüşüm yüksekliği >= 96 px -> LOD0; 16–96 px -> LOD1; < 16 px ve küçük sınıf -> çizilmez. Eşikler profil çarpanıyla ölçeklenir (uyarlamalı kalite "LOD eğilimi").
- Yakın katman birleşik mesh'i iki sürümde tutulur: "yakın zoom" (LOD0 ağırlıklı) ve "orta zoom" (LOD1); kamera mesafesine göre biri çizilir.
- Ayıklama: frustum + chunk sınır kutusu. Örtülme ayıklaması (occlusion) yok: tepeden bakan kamera için kazancı düşük, maliyeti yüksek.
- Kamera ile seçili nesne arasındaki engelin soluklaştırılması (plan §5.1) titrek desenle yapılır; saydam materyale geçiş yok.
- Genel bakışta (tüm ada): tüm chunk'lar uzak katmanda; karakterler ve hayvanlar nokta/siluet dörtgenine iner; parçacık kapalı.
- Foto modunda "çekim anı" kalitesi: deklanşöre basılınca tek kare için tüm görünür chunk'lar yakın katmana, gölge 2048'e, render ölçeği en yükseğe alınır (kare süresi önemsiz; bellek sınırı `docs/38`).

### 3.7 Gölge, ışık, post

- Gölge haritası **istek üzerine** yenilenir: chunk kirlendiğinde, güneş yönü eşik kadar değiştiğinde (gün evresi geçişinde saniyede 2 kez), kamera gölge sınırını değiştirdiğinde. Durağan sahnede gölge geçişi maliyeti sıfırdır.
- Gölge atanlar: chunk birleşik mesh'leri (gölge vekili), binalar, pişmiş yaratımlar (gölge vekili). Örneklenmiş küçük nesneler ve tüm hareketli karakterler gölge haritasına girmez; temas lekesi kullanır.
- Renk eğrisi (LUT) ve vinyet **materyal gölgelendiricisinde** uygulanır; tam ekran post geçişi yoktur (ekran dışı render hedefi, ek bellek ve doldurma maliyeti doğmaz). Tek istisna tilt-shift (foto modu).
- Gece ışıkları gerçek ışık değildir: ışıklı palet hücresi + örneklenmiş toplamalı zemin lekesi (tek çizim çağrısı, profil sınırı kadar).
- Sis: gölgelendiricide mesafe sisi (tek satır); hacimsel sis yok.
- Doldurma maliyeti kuralı: aynı pikselin üstüne binen saydam/toplamalı katman sayısı ortalama <= 2 (parçacık boyutu ve sayısı buna göre sınırlı).

### 3.8 Karakter, NPC, animasyon, parçacık

- Karakter = tek iskeletli mesh + tek materyal (plan §3.5); kıyafet değişiminde birleştirme worker'da (<= 120 ms), sonuç önbellekte.
- GPU'da iskelet (kemik dokusu); kemik sayısı <= 32; köşe başına en çok 4 kemik (Düşük profilde 2).
- İskeletli varlık sınırı profil tablosundan (6/10/12): oyuncu 1 + hayvan en çok 3 + kalanlar NPC. Plan: ekranda en çok 8 animasyonlu NPC; Düşük profilde toplam 6 sınırına sığmak için NPC sayısı 2–5 arasında kalır; fazlası LOD1 + 15 Hz animasyon yerine **poz dondurma** (oturuyor/duruyor) ile gösterilir.
- Uzak karakterlerde animasyon güncelleme hızı düşer (profil tablosu); ekran yüksekliği < 24 px olan karakter siluet dörtgenidir.
- Oyuncunun Canlandır parçaları (yaratım başına en çok 8): dönüşüm animasyonu gölgelendirici parametresi veya örnek matrisi güncellemesiyle; ekran dışındaki ve orta/uzak katmandaki parçalar durur. Ekranda eşzamanlı hareketli parça sınırı: 40 / 80 / 120.
- Parçacık: havuzlu yayıcılar; profil sınırı aşılınca en eski ve en az önemli yayıcı söner. Kutlama konfetisi bütçenin en çok yarısını kullanır.
- Bitki sallanması köşe gölgelendiricisinde (köşe ağırlığı reçeteden); CPU maliyeti sıfır.

### 3.9 Uyarlamalı kalite algoritması

Girdi: son 2 sn'lik pencerede kare süresi p95'i (her kare ölçülür; arka plan/yükleme/pişirme anları pencereden çıkarılır). Hedef kare süresi: 33.3 ms (30 fps) veya 16.7 ms (60 fps).

**Kalite merdiveni (yukarıdan aşağı düşülür):**

| Basamak | Değişiklik |
|---|---|
| 0 | profilin tam değerleri |
| 1 | render ölçeği x 0.85 |
| 2 | gölge haritası yarı çözünürlük (Düşük profilde yok; atlanır) |
| 3 | parçacık %50, gece ışık lekesi %50, bitki sallanması yalnız yakın |
| 4 | LOD eğilimi +1 (LOD0 eşiği 96 -> 140 px), yakın katman chunk sınırı -1 |
| 5 | render ölçeği x 0.70, gölge -> temas lekesi |
| 6 | iskeletli karakter sınırı -2, uzak karakter pozu dondurulur |
| 7 | tasarruf kipi: 30 fps kilit (60 hedefli profillerde) |

**Kurallar (sözde kod):**
```
her 250 ms:
  p95 = pencere.p95()
  eğer p95 > hedef x 1.15 ve sonDeğişimdenBeri >= 2 sn:   basamak += 1      (düşür)
  eğer p95 < hedef x 0.75 ve sonDeğişimdenBeri >= 10 sn:  basamak -= 1      (yükselt)
  eğer sonDakikadakiDeğişim >= 3:  basamak = görülenEnDüşükKalite; kilitle (oturum sonuna kadar yükseltme yok)
  eğer termal >= "ciddi" veya düşükGüçKipi:  basamak = max(basamak, 7)
  eğer bellekBaskısı >= 2:  basamak = max(basamak, 5)  (docs/38)
```
- Düşürme hızlı (2 sn), yükseltme yavaş (10 sn) ve %75 eşiğiyle histerezisli: kalite dalgalanması görünmez.
- Basamak değişimi 300 ms'de yumuşak uygulanır (render ölçeği ani sıçramaz).
- Oturum sonunda ulaşılan basamak kaydedilir; bir sonraki açılış bir üst basamaktan başlar (her açılışta yeniden ısınma takılması yaşanmaz).
- Oyuncunun erişilebilirlik ayarı (azaltılmış efekt) basamak 3'ün değerlerini sabitler; algoritma geri açamaz (`docs/44` §3.7).
- Termal ve düşük güç bilgisi platform eklentisinden (iOS termal durumu, Android termal durum API'si ve güç tasarrufu). Eklenti yoksa vekil: aynı sahnede kare süresinin 5 dakikalık eğilimi.
- Tanılama: basamak değişimleri yerel analitik tampona yazılır (`perf_quality_step`; `docs/43`).

### 3.10 JS kare disiplini: havuz, GC, worker

- Kare döngüsünde `new`, dizi/nesne değişmezi, kapanış (closure) üretimi, `map/filter` zinciri, dizgi birleştirme yasak (lint + çalışma zamanı tahsis sayacı testi). Vektör, matris, sorgu sonucu, olay nesneleri havuzdan.
- Durum yoğun verisi tipli dizilerde (yapı dizisi düzeni): nesne konumu, dönüşü, ölçeği, varlık indeksi, renkleri (`docs/38` §3.3).
- Havuzlar: geçici vektör/matris (256), hayalet mesh (8), parçacık yayıcı (24), piktogram dörtgeni (16), ses düğümü (`docs/34`), NPC yol noktası tamponu (16), UI liste hücresi (sanallaştırılmış liste).
- Worker'lar: (1) pişirme + chunk birleştirme, (2) yol bulma + arama dizini, (3) içerik çözme (mesh açma, kayıt sıkıştırma). Min cihazda en çok 3 worker. Veri aktarımı aktarılabilir tamponlarla (kopya yok).
- Uzun görev yasağı: ana iş parçacığında 12 ms'den uzun tek görev (kare dışı bile) CI performans testinde hata; büyük işler dilimlenir (kayıt anlık görüntüsü serileştirme worker'da).
- Olay yolu: aynı karede çok sayıda durum olayı tek görünüm güncellemesinde toplanır (kare başına bir eşitleme).
- Zamanlayıcılar: `setInterval` yok; her şey kare döngüsünden veya ses saatinden.

### 3.11 UI (DOM) performansı

- DOM düğümü <= 1.200; kapalı paneller DOM'da yoktur (koşullu render). Katalog ve envanter sanallaştırılmış liste (görünür + 1 ekran tampon).
- HUD güncellemeleri yalnız `transform` ve `opacity` ile canlanır (bileşik katman); yerleşim (layout) tetikleyen özellik animasyonu yasak (lint).
- Kare döngüsünde DOM okuma-yazma karışımı yok (zorunlu eşzamanlı yerleşim yasak); ölçümler `ResizeObserver` ile.
- 3B dünya üstündeki piktogram ve balonlar: <= 8 DOM öğesi; daha fazlası 3B dörtgen olarak çizilir.
- `backdrop-filter` (bulanık arka plan) yasak: WebView'da tuval üstünde pahalı. Alt sayfa arkası düz krem perde (`docs/35` §3.15).
- Animasyonlu SVG ikon: eşzamanlı <= 6 (`docs/35` §3.11).
- Küçük resimler: atlas görüntüsünden CSS ile kırpma değil, tek tek çözülen küçük görüntüler yerine **128 px atlas dilimleri** (sayfa başına 64 küçük resim); çözülmüş görüntü belleği `docs/38`.
- Yazı tipi: metin ölçümü önbelleklenir; dil değişimi dışında yeniden akış yok.

### 3.12 Yükleme sırası

Hedef: soğuk açılış -> oynanabilir ada <= 5 sn (min). Yükleme ekranı yerine adanın kendisi belirir (plan §7.7).

| Adım | İş | Bütçe (min) | Kümülatif |
|---|---|---|---|
| 1 | Yerel kabuk + WebView + çekirdek JS ayrıştırma (ilk paket <= 1.5 MB sıkıştırılmış) | 1.3 sn | 1.3 |
| 2 | Motor başlatma, gölgelendirici ön derleme (<= 16 çeşit, koşut derleme), palet atlası | 0.6 sn | 1.9 |
| 3 | Kayıt: anlık görüntü oku, doğrula, günlükten ileri sar (`docs/39`) | 0.4 sn | 2.3 |
| 4 | Arazi + tüm adanın uzak temsili (disk önbelleğinden; yoksa worker'da üret) — **ilk görüntü** | 0.7 sn | 3.0 (plan: <= 1.5 sn hedefi adım 2 sonrasından ölçülür) |
| 5 | Kameraya yakın chunk'lar (yakın katman), oyuncu karakteri, HUD — **oynanabilir** | 1.5 sn | 4.5 |
| 6 | Pay | 0.5 sn | 5.0 |
| 7 | Kalan chunk'ların orta katmanı, NPC'ler, ambiyans, küçük resimler, ikincil kod paketleri (editör, foto modu, mağaza) | arka planda, kare bütçesiyle | — |

- Adım 5 bitmeden dokunuşlar kuyruklanmaz; kamera hareketi adım 4'ten itibaren serbesttir (oyuncu adasını çevirebilir).
- Yer tutucu: henüz somutlaşmamış chunk uzak temsiliyle görünür; tek tek geç gelen nesne için yumuşak "kutu" silueti (plan §7.7).
- Kod bölme: çekirdek (HUD, ada, yerleştirme) ilk pakette; Yaratım Editörü, foto modu, karakter gardırobu, mağaza, ebeveyn alanı tembel yüklenir (ilk kullanımda <= 300 ms; boşta önceden ısıtılır).
- İçerik tanımları: ikili, tek dosyada, bellek eşlemeli okunur; 1.0'da tüm içerik uygulama içinde (ağ yok).
- Sıcak dönüş (arka plandan): <= 0.5 sn; bağlam kaybı olduysa §3.13 kurtarma.

### 3.13 WebView ve WebGPU özel riskleri

| Risk | Etki | Önlem | Tespit |
|---|---|---|---|
| WebGPU her cihazda yok (iOS 16–17 WKWebView; eski Android WebView/GPU) | iki arka uç | WebGL2 **birincil güvenli yol**; WebGPU yalnız yetenek denetimi + izinli cihaz tablosu + `flags.json` bayrağıyla açılır. Gölgelendiriciler ortak alt kümede yazılır; iki arka uç CI görsel regresyonunda | açılış yetenek denetimi |
| WebGPU aygıt kaybı / WebGL bağlam kaybı (arka plan, bellek baskısı) | siyah ekran | `webglcontextlost/restored` ve `device.lost` dinlenir; tüm GPU kaynakları durumdan yeniden kurulabilir (tek doğruluk kaynağı durum + pişirme önbelleği). Kurtarma <= 2 sn, uzak temsilden başlayarak | bağlam kaybı enjeksiyon testi |
| iOS WKWebView içerik süreci sonlandırılması (bellek) | uygulama yeniden yüklenir | bütçe + bellek baskısı merdiveni (`docs/38`); yerel taraf süreç sonlanmasını yakalar, WebView'ı yeniden yükler, kayıttan devam; güvenli profilde açılış | yerel olay sayacı |
| iOS tuval bellek ve boyut sınırları | büyük tuval/çoklu tuval hatası | tek 3B tuval; ekran dışı tuvaller kullanımdan sonra sıfır boyuta indirilip bırakılır; paylaşım kartı render'ı en çok 4096 px kenar | bellek testi |
| Android WebView sürüm parçalanması | eksik özellik, hatalı sürücü | asgari sürüm kapısı (güncel-2); yetenek denetimi; bilinen sorunlu GPU sürücüleri için kara liste (MSAA kapat, örnekleme yedeği) | cihaz matrisi |
| Çöp toplayıcı duraksaması | takılma | §3.10 sıfır tahsis | kare süresi p99, tahsis sayacı |
| Gölgelendirici derleme takılması (ilk kullanımda) | 100+ ms donma | tüm çeşitler açılışta ön derleme; koşut derleme uzantısı; yeni çeşit çalışma zamanında üretilmez | ilk-kullanım takılma testi |
| Doku sıkıştırma desteği farklı (ASTC / ETC2) | bellek artışı | KTX2 çalışma zamanı dönüştürme; palet atlası zaten küçük ve sıkıştırmasız; küçük resim atlasları hedef biçime dönüştürülür | yetenek denetimi |
| Kare hızı kısıtları (düşük güç kipinde 30 fps, WebView'da 60 üstü yok) | sabit adım varsayımı bozulur | tüm hareket zaman tabanlı; hedef FPS'i çalışma zamanında ölç | kıyas |
| Dokunma gecikmesi, edilgen dinleyici, kaydırma çakışması | girdi gecikmesi | tuvalde `touch-action: none`; Pointer Events; edilgen olmayan dinleyici yalnız tuvalde | girdi gecikme ölçümü |
| Isınma / termal kısma | 10–20 dk sonra FPS düşüşü | uyarlamalı kalite + tasarruf kipi; durağan sahnede gölge ve simülasyon maliyeti sıfır | 20 dk ısınma testi |
| Arka planda kare döngüsü | pil, ısınma | arka planda render, tick ve ses durur; `visibilitychange` + yaşam döngüsü eklentisi | pil testi |
| Büyük `ArrayBuffer` tahsisi başarısız | pişirme/kayıt hatası | büyük tamponlar havuzdan; başarısızlıkta kalite düşür ve yeniden dene | hata enjeksiyonu |
| Tuvalden görüntü okuma (küçük resim, foto) yavaş | takılma | zaman uyumsuz okuma; küçük resimler boşta; foto çekimi kutlama animasyonu arkasında | kare süresi |
| WASM modülleri (mesh açma, doku dönüştürme) bellek büyümesi | bellek | tek paylaşımlı modül örneği; iş bitince tamponlar bırakılır | `docs/38` |
| Video kaydı (1.1) | kare hızı çöküşü | yerel ekran kaydı eklentisi; 1.0 kapsamı dışı | — |

### 3.14 Sentetik ada kıyas senaryoları

`tools/synth-island`: tohumlu, deterministik ada üretici. Parametreler: nesne sayısı, yoğunluk deseni, çeşit oranı (farklı varlık / toplam), yaratım sayısı ve parça sayısı, hareketli parça oranı, NPC/hayvan sayısı, gün evresi, hava, parsel sayısı. Her senaryo sabit kamera yolu betiğiyle oynatılır (yakın gezinti 60 sn -> genel bakışa çıkış -> dönüş -> 90° çevirme turları).

| Senaryo | İçerik | Min cihaz hedefi | Orta | Amiral |
|---|---|---|---|---|
| S-100 | 100 nesne, 4 parsel | 30 fps, her şey tam | 60 | 60 |
| S-500 | 500 nesne, 9 parsel | 30 fps, her şey tam | 60 | 60 |
| S-1K | 1.000 nesne, 16 parsel, 10 yaratım | 30 fps | **60 fps** (plan) | 60 |
| S-5K | 5.000 nesne, 36 parsel, 40 yaratım, 8 NPC, 3 hayvan | **30 fps** (plan; spike ölçütü ve 1.0 DoD) | 45+ | 60 |
| S-10K | 10.000 nesne (2.0 hedefi) | çökmeden açılır, >= 20 fps (bilgi amaçlı) | 30 | 45+ |
| W1 Tek tip orman | 5.000 kopya aynı 3 ağaç | örnekleme en iyi durumu; çizim çağrısı <= 60 | | |
| W2 Çeşit pazarı | 5.000 nesne, hepsi farklı varlık (çeşit oranı 1.0) | birleştirme en kötü durumu; çizim <= 120, üçgen <= 150k | | |
| W3 Gece şehri | 1.000 nesne, 300 ışıklı, gece, yağmur | leke sınırı çalışıyor; 30 fps | | |
| W4 Yaratım sergisi | 100 farklı pişmiş yaratım (150 parça), her birinde 8 hareketli parça | hareketli parça sınırı; 30 fps | | |
| W5 Düzenleme fırtınası | S-5K üzerinde dakikada 200 betikli düzenleme | 50 ms'den uzun takılma <= 2/dk | | |
| W6 Katman salınımı | S-5K, 5 sn'de bir yakın <-> genel bakış | geçişte takılma yok; bellek sabit | | |
| W7 Sızıntı turu | S-1K, 30 dk karışık oynanış botu (yerleştir, sil, editör aç/kapa, foto, dil değiştir) | bellek eğimi `docs/38` eşiğinde | | |
| W8 Isınma | S-5K, 20 dk sabit kamera yolu | son 5 dk ortalaması ilk 5 dk'nın >= %85'i; kalite basamağı <= 4 | | |

**Ölçülen metrikler:** ortalama FPS, kare süresi p50/p95/p99, 50 ms'den uzun takılma sayısı/dk, en uzun kare, çizim çağrısı, görünür üçgen, kare başına JS süresi (dilim dilim), ana iş parçacığı uzun görev sayısı, bellek (`docs/38`), kalite basamağı geçmişi, chunk yeniden birleştirme süreleri.

**Geçme ölçütleri (tüm S ve W senaryoları için ortak):** ortalama FPS >= hedef; p95 kare süresi <= hedef x 1.25; 50 ms'den uzun takılma <= 2/dk (W5 dahil); çizim çağrısı ve üçgen bütçe içinde; kare başına JS bütçe içinde.

**CI'da:** masaüstü başsız tarayıcıda CPU yavaşlatmalı koşu "vekil bütçe" olarak çalışır (kare başına JS süresi, çizim çağrısı, üçgen, tahsis sayısı, DOM düğümü — cihazdan bağımsız sayaçlar); aşım CI'ı kırar. Gerçek cihaz ölçümü haftalık (Cuma cihaz günü; plan §11.2) ve her sürüm adayında; sonuçlar sürümler arası kıyas panosuna işlenir (plan §13 madde 103).

### 3.15 Faz 1 spike ölçüm protokolü

**Amaç:** K1 kararını doğrulamak veya Godot 4'e dönmek (kapı G1). Süre 1 hafta.

**Spike içeriği (plan §11.1):** boş Babylon + Capacitor kabuğu; sentetik 3.000 nesne + 10 pişmiş yaratım + 8 iskeletli karakter; chunk + birleştir/örnekle kuralının asgari uygulaması; palet materyali; temas lekesi; Svelte HUD taslağı (200 DOM düğümü); dosya sistemine kayıt yazma denemesi.

**Cihazlar:** min iPhone (iPhone XR, iOS 16 veya üzeri) · min Android (Android 10, 4 GB, orta-alt yonga) · varsa 3 GB Android · bir orta cihaz (karşılaştırma). Mağaza dağıtımına eşdeğer derleme (yayın kipi, hata ayıklama araçları kapalı), pil >= %50, şarjda değil, kılıfsız, oda sıcaklığı, ekran parlaklığı %50, arka planda başka uygulama yok, cihaz 10 dk dinlenmiş.

**Ölçüm adımları:**

| # | Test | Yöntem | Geçme (G1) |
|---|---|---|---|
| P1 | Soğuk açılış | yerel süreç başlangıç damgasından "oynanabilir ilk kare" işaretine; cihaz yeniden başlatıldıktan sonra 5 koşu, medyan | <= 5 sn |
| P2 | Kararlı FPS | sabit kamera yolu 5 dk; uygulama içi kare süresi günlüğü dosyaya | ortalama >= 30 fps, p95 <= 41 ms |
| P3 | Bellek tavanı | P2 sırasında süreç belleği (iOS: Xcode Instruments ile WebContent süreci dahil toplam; Android: `dumpsys meminfo` ile uygulama + WebView işleyici süreci) | < 450 MB |
| P4 | 20 dk dayanıklılık | kamera yolu + betikli düzenleme (dakikada 30 yerleştir/sil) 20 dk | bellek artışı yok (ısınma sonrası eğim <= 1 MB / 10 dk); süreç sonlanması 0 |
| P5 | Isınma | P4 boyunca FPS eğilimi | son 5 dk ortalaması >= 27 fps |

**Bilgi amaçlı ölçümler (kapı değil; mimari kararları besler, rapora girer):**
- WebGPU var mı; WebGL2 ile FPS farkı.
- Gölgelendirici ön derleme süresi; ilk-kullanım takılması.
- En uzun çöp toplayıcı duraksaması; kare başına tahsis.
- Worker'da 150 parçalı pişirme süresi; tek chunk yeniden birleştirme süresi.
- Bağlam kaybı -> kurtarma süresi (arka plana al, 2 dk bekle, dön).
- Tuvalden görüntü okuma süresi (256 px küçük resim, 2048 px foto).
- Dokunuş -> kare gecikmesi; dokunuş -> ses gecikmesi; FLAC/AAC çözme desteği (`docs/34`).
- Dosya sistemi eklentisiyle 1 MB atomik yazma süresi (`docs/39`).
- DOM HUD güncellemesinin kare süresine etkisi (HUD açık/kapalı farkı).
- 3 GB Android'de azaltılmış katman yeterli mi.
- `Intl.Segmenter` ve gereken `Intl` yetenekleri (`docs/45`).

**Rapor biçimi (`docs/adr/0001-motor-spike.md`):** cihaz, işletim sistemi, WebView sürümü, arka uç · P1–P5 tablosu (değer, eşik, sonuç) · kare süresi histogramı · bellek zaman çizelgesi · bilgi amaçlı ölçümler · bulunan sorunlar ve önerilen mimari ayarlar · karar.

**Karar kuralı:**
- P1–P5 tüm min cihazlarda geçti -> web yığını onaylanır (ADR).
- En çok bir ölçüt, eşiğin %15'i içinde kaldı -> **koşullu**: en çok 3 iş günü tek düzeltme turu (örnek: birleştirme eşiği, render ölçeği), sonra yeniden ölçüm.
- Aksi halde -> Godot 4 (plan: kayıp <= 2 hafta; şemalar, içerik, araçlar aynen kalır). Bu durumda bu dokümanın §3.10, §3.11, §3.13 bölümleri yeniden yazılır; bütçeler ve senaryolar aynen geçerlidir.

## 4. Veri

Şemalar `docs/47`.

**Kalite profili (`content/config/quality_profiles.json`)**
```json
{
  "id": "quality.profile.low_01",
  "targetFps": 30,
  "maxRenderPixels": 1300000,
  "msaa": 2,
  "shadow": "blob",
  "nearChunkLimit": 4,
  "farChunkTriBudget": 4000,
  "skinnedLimit": 6,
  "farAnimHz": 15,
  "particleLimit": 100,
  "lightBlobLimit": 12,
  "foliageSway": "near",
  "budgets": { "drawCalls": 120, "triangles": 150000, "jsMsPerFrame": 8 }
}
```

**Uyarlamalı kalite (`content/config/adaptive_quality.json`):** merdiven basamakları, eşikler (1.15 / 0.75), süreler (2 sn / 10 sn), pencere (2 sn), dakikalık değişim sınırı (3).

**Cihaz katmanı tablosu (`content/config/device_tiers.json`):** model deseni -> profil; GPU kara listesi -> geçici çözüm bayrakları.

**Varlık meta verisinde performans alanları:** `cost` (Detay Puanı), `tris{lod0, lod1, far}`, `castsShadow`, `sway`, `emissive`, `sizeClass` (küçük/orta/büyük/bina). Derleyici üretir; elle yazılmaz.

**Oyuncu durumu:** `Player.settings.quality` (`auto` | profil kimliği), `deviceTier` (tespit sonucu + sürüm), `lastQualityStep`.

**Çalışma zamanı tanılama (`perf.diagnostics()`):** FPS, kare süresi p95, çizim çağrısı, üçgen, katman başına chunk sayısı, kalite basamağı, worker kuyruk uzunlukları, arka uç (WebGPU/WebGL2). Destek kodu ekranında ve hata ayıklama menüsünde görünür.

## 5. Hata durumları

| Durum | Neden | Önleme | Tespit | Kurtarma |
|---|---|---|---|---|
| FPS hedefin altında | yoğun ada, ısınma | bütçe denetleyicisi, Detay Puanı | kare süresi penceresi | uyarlamalı kalite merdiveni |
| Kalite dalgalanması | eşik çevresinde gidip gelme | histerezis, dakikada 3 değişim kilidi | basamak geçmişi | oturum boyunca düşük basamakta kilit |
| Chunk yeniden birleştirme takılması | büyük chunk, art arda düzenleme | worker + 2 ms/kare yükleme + 300 ms toplama | W5 | eski mesh görünür kalır; indeks aralığı gizleme |
| Worker çöktü / yanıt vermiyor | bellek, hata | zaman aşımı (5 sn), yeniden başlatma | bekçi zamanlayıcı | worker yeniden başlatılır; iş yeniden kuyruğa; iki kez başarısızsa ana iş parçacığında dilimli yedek yol |
| Pişirme başarısız | bozuk parça, bellek | girdi doğrulama | hata sonucu | yaratım pişmemiş (parça parça) çizilir + Detay Puanı uyarısı; taslak korunur |
| Bağlam/aygıt kaybı | arka plan, bellek | kaynakların durumdan kurulabilirliği | olay | yeniden kurulum <= 2 sn |
| Gölgelendirici derlenemedi | sürücü hatası | ortak alt küme, kara liste | derleme hatası | basit yedek gölgelendirici (kenar ışığı ve sis yok) + tanılama |
| Desteklenmeyen cihaz | WebGL2 yok, bellek yetersiz | asgari gereksinim denetimi | açılış | açık mesaj; çökme yok |
| Katman geçişinde "pop" | histerezis eksik | çapraz karartma | görsel regresyon videosu | — |
| Tek nesne bütçeyi aşıyor | içerik hatası | üçgen bütçesi doğrulaması (S09) | içerik derleme | derleme kırılır |
| İçe aktarılan ada/plan bütçe dışı | başka cihazdan dosya | içe aktarmada bütçe doğrulaması (plan §7.5) | doğrulayıcı | reddet veya uzak temsille salt-okunur gez |
| 1 milyon nesneli kayıt | bozuk/kurcalanmış dosya | makullük sınırı | yükleyici | reddedilir, çökmez (plan §9) |
| Ana iş parçacığında uzun görev | dilimlenmemiş iş | lint + CI uzun görev testi | performans gözlemcisi | iş dilimlenir |
| Isınma | uzun oturum | tasarruf kipi | termal eklenti / eğilim | 30 fps + düşük değerler |
| Mikro kıyas yanlış profil seçti | arka plan yükü | model tablosu önceliği; kıyas medyanı | ilk dakikadaki basamak geçmişi | uyarlamalı kalite düzeltir; sonraki açılışta profil yeniden değerlendirilir |

## 6. Test ve kabul ölçütleri

- **CI vekil bütçeleri (her derleme):** S-100, S-1K, S-5K, W2 başsız koşusu -> çizim çağrısı, üçgen, kare başına JS süresi (CPU yavaşlatmalı), kare başına tahsis (hedef 0 bayt; eşik 1 KB), DOM düğümü, uzun görev sayısı. Aşım CI'ı kırar (plan §9).
- **Gerçek cihaz (haftalık ve sürüm adayı):** §3.14 tablosundaki tüm senaryolar, cihaz matrisinin 6 sınıfında (D1–D6); sonuç panoya.
- **1.0 DoD (plan §16):** min cihazda tüm bütçeler; S-5K min cihazda 30 fps; W7 ve W8 geçer.
- **Spike (G1):** §3.15 P1–P5.
- **Bağlam kaybı testi:** 20 kez yapay kayıp -> her seferinde <= 2 sn'de kurtarma, görsel fark yok.
- **Uyarlamalı kalite testi:** yapay GPU yükü enjekte edilir -> 2–4 sn içinde düşme; yük kalkınca 10–20 sn içinde yükselme; dakikada en çok 3 değişim.
- **Yükleme testi:** soğuk açılış 5 koşu medyanı; ilk görüntü ve oynanabilirlik işaretleri ayrı ayrı.
- **Birleştir/örnekle sınır testi:** aynı varlıktan 5 ve 6 kopya -> beklenen temsil; W1 ve W2'de çizim çağrısı eşikleri.
- **Arka plan testi:** arka planda 60 sn -> kare, tick ve ses etkinliği 0.
- **Görsel regresyon:** üç profilde 20 referans sahne; katman geçiş videosunda kare farkı sıçraması yok.

## 7. Bağımlılıklar

- `docs/38` (bellek bütçeleri, önbellekler, bellek baskısı düzeyleri), `docs/46` (katmanlar, worker'lar, olay yolu, platform arayüzleri).
- `docs/35` (palet atlası, LOD kuralları, gölge ve ışık kuralları, üçgen bütçeleri S09–S10), `docs/48` (içerik hattı: LOD üretimi, `cost` hesabı).
- `docs/08`, `docs/17` (parsel = chunk, arazi), `docs/14`, `docs/15` (pişirme, hareketli parçalar, Detay Puanı göstergesi).
- `docs/12`, `docs/20`, `docs/21` (karakter birleştirme, NPC/hayvan sınırları), `docs/36` (animasyon maliyeti).
- `docs/18`, `docs/31` (kamera, foto modu çekim kalitesi), `docs/34` (ses CPU bütçesi), `docs/39` (kayıt yükleme süresi).
- `docs/44` (azaltılmış efekt), `docs/43` (tanılama olayları), `docs/49`, `docs/51` (performans testleri, synth-island, göstergeler), `docs/56` (riskler).

## 8. Yeni sabitler (öneri)

Hepsi Faz 1 spike'ı ve sentetik ada kıyaslarıyla doğrulanır; doğrulanana kadar varsayımdır.

| Sabit | Değer | Not |
|---|---|---|
| Kare başına JS dağılımı | §3.1 tablo (toplam 8 ms) | plan yalnız toplamı verir |
| Worker sonucu uygulama bütçesi | 2 ms/kare | |
| Çizim çağrısı dağılımı | §3.1 tablo (toplam 120) | gölge geçişi bütçeye dahil |
| LOD1 ve uzak temsil üçgen bütçeleri | §3.1 tablo | LOD0 değerleri plandan |
| Karakter / hayvan üçgen bütçesi | 3.500 / 1.500 (LOD1: 1.200 / 600) | |
| Pişmiş yaratım üçgen bütçesi | 12.000 (LOD1 4.000, uzak 120) | |
| Chunk uzak mesh bütçesi | 4.000 / 6.000 / 10.000 | 36 chunk x 4.000 = 144k (min bütçe 150k) |
| Detay Puanı formülü | §3.1 | ekonomi simülatörü ve `docs/08` ile doğrulanır |
| Profil değerleri | §3.2 tablo (render pikseli 1.3 / 2.0 / 3.2 MP vb.) | |
| Mikro kıyas süresi | 2 sn | |
| Katman eşikleri | yakın >= %35, orta %8–%35, uzak < %8; histerezis %15; geçiş 200 ms | |
| Bütçe denetleyicisi eşiği | bütçenin %90'ı | |
| Birleştir/örnekle eşiği | chunk'ta 6 kopya | spike'ta 4–10 aralığı denenir |
| Yeniden birleştirme | <= 40 ms (worker), 300 ms toplama | |
| Saydam yüzey bütçesi | chunk başına 600 üçgen | |
| Gölgelendirici çeşit sınırı | 16 | |
| Pişirme süreleri | 150 / 600 / 1.500 ms (40 / 150 / 300 parça) | |
| LOD ekran eşikleri | 96 px, 16 px | |
| Kemik sınırı | 32; köşe başına 4 (Düşük 2) | |
| Eşzamanlı hareketli parça | 40 / 80 / 120 | |
| Uyarlamalı kalite | pencere 2 sn, düşürme 1.15 (2 sn), yükseltme 0.75 (10 sn), dakikada 3 değişim | |
| Kalite merdiveni | 8 basamak (§3.9) | |
| Yükleme adım bütçeleri | §3.12 (ilk paket <= 1.5 MB) | plan: toplam 5 sn, ilk görüntü 1.5 sn |
| Tembel modül yükleme | <= 300 ms | |
| Bağlam kaybı kurtarma | <= 2 sn | |
| Uzun görev sınırı | 12 ms | |
| Takılma ölçütü | 50 ms'den uzun kare <= 2/dk | |
| Isınma ölçütü | son 5 dk >= ilk 5 dk'nın %85'i | |
| Spike koşullu geçme | tek ölçüt, %15 içinde, 3 iş günü | |
| 3 GB katmanı nesne hedefi | 3.000 | plan yalnız "azaltılmış profil" der |
