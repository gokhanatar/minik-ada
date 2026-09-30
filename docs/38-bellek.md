# 38 — Bellek

> Kapsam: 1.0 — süreç belleği bütçe dağılımı, doku/geometri/durum belleği kuralları, varlık yükleme ve boşaltma, önbellekler, sızıntı önleme, bellek baskısı tepkisi, WebView riskleri, ölçüm yöntemi. 1.1–1.2 — 300 parçalı yaratımlar ve ev iç mekanı için önbellek bütçesi güncellemesi. 1.5+ — CDN paket önbelleği, ziyaret edilen adaların bellek yaşam döngüsü. 2.0 — 96 x 96 ada için chunk akışı (bellekte yalnız yakın bölge).

## 1. Amaç ve ilkeler

Web yığınının en dürüst bedeli bellektir (plan §7.1): iOS WKWebView içerik süreci sınırı aşılırsa uyarısız sonlandırılır, çöp toplayıcı duraksar, WebView'ın kendisi sabit bir taban maliyet getirir.

1. **Sıkı bütçe, kalem kalem.** Toplam süreç belleği bütçesi (450 / 650 / 900 MB) alt kalemlere dağıtılır; her kalemin sahibi ve ölçümü vardır.
2. **Kaynak reçetedir, bellek önbellektir.** Durum + içerik tanımları + reçeteler her şeyi yeniden üretebilir. Mesh, doku, küçük resim, pişmiş yaratım yalnız önbellektir ve her an boşaltılabilir.
3. **Görünmeyen şey bellekte durmaz.** Kapalı panelin DOM'u, uzak chunk'ın tam mesh'i, kullanılmayan dilin yazı tipi, çalmayan ambiyans yatağı bırakılır.
4. **Her önbelleğin tavanı ve boşaltma kuralı vardır.** Sınırsız büyüyen harita, liste, geçmiş yoktur.
5. **Sahiplik açıktır.** Her GPU kaynağını ve olay aboneliğini oluşturan, onu bırakmakla yükümlüdür; sızıntı testi bunu her derlemede sınar.
6. **Baskıda sadeleş, çökme.** Bellek uyarısında önce önbellekler, sonra kalite, en son kayıt güvencesi; ada asla kaybolmaz.
7. **Büyük ada belleği patlatmaz.** 10.000 mantıksal nesne durumda yaklaşık 400 KB'tır; render belleği görünür bölgeyle sınırlıdır (plan §7.7).

## 2. Kararlar

| Karar | Bu dokümandaki sonucu |
|---|---|
| K1 Web yığını | WebView taban maliyeti ve süreç sınırı bütçeye dahil; spike kapısı < 450 MB ve 20 dk'da artış yok |
| K13 Prosedürel sanat | tek 256 x 256 palet atlası; desen dokusu yok -> doku belleği küçük; asıl kalemler geometri, render hedefleri, küçük resimler |
| K6 Pişirme | pişmiş mesh önbelleği hash ile; kaynak parça listesi her zaman saklanır |
| K8 Tamsayı koordinat | durum tipli tamsayı dizilerinde; nesne başına yaklaşık 40 bayt (plan §7.7) |
| K9 Komut deseni | geri al geçmişi sınırlı (100 / 200 adım); komutlar küçük |
| K12 Backend yok | tüm içerik uygulama içinde; indirme önbelleği yok (1.0) |
| Plan §7.6 | doku belleği <= 96 / 160 / 256 MB; toplam süreç <= 450 / 650 / 900 MB; tembel yükleme + LRU boşaltma; bellek baskısında önbellek boşaltma |
| Plan §13 madde 62, 63 | pişirme önbelleği (hash), küçük resim önbelleği disk kotası + LRU |

## 3. Kurallar ve akışlar

### 3.1 Süreç belleği bütçe dağılımı

Ölçülen büyüklük: uygulamanın **tüm süreçlerinin** toplam bellek ayak izi (yerel kabuk + WebView içerik süreci + GPU belleği; ölçüm yöntemi §3.9). Dağılım öneridir; taban maliyetler Faz 1 spike'ında ölçülüp güncellenir.

| Kalem | Min (450 MB) | Orta (650 MB) | Amiral (900 MB) | Sahibi |
|---|---|---|---|---|
| WebView + yerel kabuk tabanı (boş sayfa, motor kodu) | 80 | 90 | 100 | ölçülür, yönetilemez |
| JS yığını: `core` durumu, içerik tanımları, motor nesneleri | 100 | 140 | 180 | `core`, `render` |
| Doku belleği (GPU): atlaslar, render hedefleri, gölge, küçük resim atlasları | 96 | 160 | 256 | `render` (plan kalemi) |
| Geometri tamponları (GPU + geçici CPU kopyası) | 50 | 80 | 120 | `render` |
| DOM, stil, çözülmüş UI görüntüleri, yazı tipleri | 36 | 50 | 64 | `ui` |
| Ses (çözülmüş) | 20 | 28 | 36 | `docs/34` |
| WASM modülleri ve worker yığınları | 30 | 40 | 50 | `render`, `content` |
| Geçici tepe payı (pişirme, kayıt serileştirme, foto çekimi) | 25 | 40 | 60 | tüm sistemler |
| Güvenlik payı | 13 | 22 | 34 | — |
| **Toplam** | **450** | **650** | **900** | |

Azaltılmış bellek katmanı (3 GB Android): hedef toplam **380 MB**; doku 72, JS yığını 85, geometri 40, UI 30, ses 16, WASM/worker 24, geçici 20, taban 80, pay 13.

Kural: bir kalem bütçesini aşacaksa başka kalemden "ödünç alamaz"; aşım ya kendi önbelleğini boşaltarak ya da kalite düşürerek çözülür.

### 3.2 Doku ve render hedefi belleği

Oyunun doku belleği klasik oyunlardan farklıdır: renk dokusu neredeyse yoktur. Kalemler (min cihaz, öneri):

| Kalem | Boyut hesabı | Min bütçe |
|---|---|---|
| Palet atlası | 256 x 256 RGBA | 0.3 MB |
| Renk eğrisi tabloları (4 evre) | 4 x (16 x 16 x 16) RGBA | 0.1 MB |
| Ana çizim yüzeyi (renk + derinlik, MSAA dahil) | 1.3 MP x (4 bayt renk + 4 bayt derinlik) x MSAA 2x + çözülmüş yüzey | 26 MB |
| Gölge haritası | Düşük: yok; Orta: 1024^2 x 4 bayt = 4 MB; Yüksek: 2048^2 = 16 MB | 0 MB |
| Kemik dokuları | 6 karakter x 32 kemik | 0.1 MB |
| Dünya yazıları atlası (plaka, tabela) | 1 x 1024^2 RGBA (amiral 2) | 4 MB |
| Resim Tahtası atlası | 1024^2 palet indeksli (64 x 64 çizim x 256 adet) | 1 MB |
| Parçacık ve leke dokuları | 1 x 256^2 atlas | 0.3 MB |
| Küçük resim atlasları (GPU'da değil, DOM görüntüsü olarak çözülür; bkz. §3.5) | — | UI kalemi |
| Foto çekimi geçici hedefi | karo (1024 / 2048 + 2 x 32 dolgu)^2 x 8 bayt x 4x MSAA + birleştirme tuvali | geçici tepe payı: en çok 80 / 160 / 220 MB (docs/31 §3.12); çekim öncesi önbellekler boşaltılarak karşılanır, çekim sonrası bırakılır |
| Küçük resim pişirme hedefi | 256^2 x 8 bayt, tek ve yeniden kullanılan | 0.6 MB |
| Pay ve sürücü ek yükü | — | 20 MB |
| **Kullanılan toplam (min, tipik)** | | **yaklaşık 52 MB (bütçe 96 MB)** |

Kurallar:
- Yeni doku eklemek ADR ister. İçerik reçeteleri doku üretemez; desenler gölgelendiricide parametriktir (`docs/35` §3.1).
- Render hedefleri profil değişince yeniden boyutlanır; eski hedef **önce** bırakılır, sonra yenisi ayrılır (tepe çift sayılmasın).
- Tam ekran post geçişi yoktur (`docs/37` §3.7); ekran dışı render hedefi yalnız foto çekiminde ve küçük resim pişirmede vardır.
- Foto çekimi: azami çıktı kenarı profile göre 2560 (Düşük) / 3840 (Orta, Yüksek) px (docs/31 §3.10; karo render'ı ile, tek büyük hedef yok); bellek baskısı düzeyi >= 1 ise bir kademe düşürülür. Çekim hedefi işlem bitince hemen bırakılır; tuval kullanıldıysa boyutu sıfırlanır.
- Doku sıkıştırma (KTX2): küçük resim atlasları GPU'ya yüklenecek olsaydı geçerli olurdu; 1.0'da yalnız gelecekteki dokulu içerik için hat hazırdır. Palet atlası sıkıştırılmaz (renk doğruluğu).
- Mip haritası: palet atlasında yok; dünya yazıları atlasında var.

### 3.3 Geometri ve durum belleği

**Köşe biçimi (öneri; tek biçim, tüm statik mesh'ler):** konum 3 x float32 (12 bayt) + normal paketli (4 bayt) + palet UV 2 x uint16 (4 bayt) + renk kanalı/rüzgar ağırlığı/köşe kapanması paketli (4 bayt) = **24 bayt/köşe**. İndeks: 65.535 köşeye kadar 16 bit, üstü 32 bit. İskeletli mesh: +8 bayt (4 kemik indeksi + 4 ağırlık).

**Geometri belleği tahmini (min cihaz, S-5K senaryosu; `docs/37` §3.14):**

| Kalem | Hesap | Bellek |
|---|---|---|
| Yakın katman birleşik mesh'leri (4 chunk, iki zoom sürümü) | 4 x (35k + 14k üçgen) x yaklaşık 0.7 köşe/üçgen x 24 bayt + indeks | yaklaşık 4.5 MB |
| Orta katman mesh'leri (en çok 12 chunk) | 12 x 14k üçgen | yaklaşık 3.5 MB |
| Uzak katman mesh'leri (36 chunk) | 36 x 4k üçgen | yaklaşık 3 MB |
| Arazi (36 chunk) | 36 x yaklaşık 1.2k üçgen | yaklaşık 1 MB |
| Örneklenen benzersiz mesh'ler (LOD0 + LOD1) | yaklaşık 200 varlık x ortalama 600 üçgen | yaklaşık 3 MB |
| Örnek tamponları | 3.000 örnek x 84 bayt | yaklaşık 0.3 MB |
| Pişmiş yaratımlar (40 tür, LOD0 + LOD1) | 40 x 16k üçgen | yaklaşık 11 MB |
| Karakter, NPC, hayvan | 6 x 3.5k üçgen iskeletli | yaklaşık 0.6 MB |
| Geçici CPU kopyaları (yükleme sırasında) | en çok 2 chunk eşzamanlı | yaklaşık 4 MB |
| **Toplam** | | **yaklaşık 31 MB (bütçe 50 MB)** |

Kurallar:
- CPU tarafı mesh kopyası GPU'ya yüklendikten sonra **bırakılır**; yeniden gerekirse reçeteden veya disk önbelleğinden gelir. İstisna: chunk birleşik mesh'inin nesne başına indeks aralığı tablosu (küçük) ve seçim için sınır kutuları.
- Reçete çıktıları (benzersiz varlık mesh'leri) worker'da üretilir; ana iş parçacığında yalnız GPU tamponu olarak bulunur.
- Yakın katmandan çıkan chunk'ın yakın mesh'i 10 sn sonra bırakılır (hızlı geri dönüş için kısa bekleme); orta ve uzak mesh'ler tutulur.
- Pişmiş yaratım LOD0'ı yalnız yakın katmanda o yaratım varken bellekte durur; diğer durumda LOD1 yeter.

**Durum belleği (JS yığını):**

| Veri | Düzen | Boyut |
|---|---|---|
| Ada nesneleri (`IslandObject`) | tipli diziler, yapı-dizisi düzeni: `uid` (u32), `assetIndex` (u16), `creationIndex` (u16), `pos` (3 x i16), `rot` (u16 paketli), `scale` (3 x u8, 0.25 adım), `colors` (3 x u8), `flags` (u8), `chunk` (u8), `stateRef` (u16) | yaklaşık 24 bayt/nesne + dizin yapıları; hedef toplam <= 40 bayt/nesne (plan). 10.000 nesne yaklaşık 400 KB |
| Arazi | hücre başına yükseklik (i8) + boya (u8); 48 x 48 | 4.6 KB |
| Hücre ızgarası hash'i (mekansal sorgu) | tipli dizi + taşma listesi | <= 300 KB (10.000 nesne) |
| Yaratımlar (kaynak parça listeleri) | parça başına yaklaşık 20 bayt; 200 yaratım x 150 parça | yaklaşık 600 KB |
| Planlar (200 yuva) | sıkıştırılmış halde bellekte **durmaz**; yalnız dizin (ad, amblem, hash, küçük resim yolu). İçerik açılınca diskten okunur | <= 100 KB |
| İçerik tanımları (yaklaşık 1.500 varlık, 1. yıl hedefi) | ikili tablo + dizgiler tembel; nesne başına JS nesnesi yok | <= 6 MB |
| Dil paketi (etkin dil, ayrıştırılmış mesajlar tembel) | | <= 2 MB |
| Geri al geçmişi | 100 adım (editörde 200); komut başına ortalama 200 bayt, bileşik komutlarda en çok 64 KB; geçmiş toplamı <= 4 MB, aşılırsa en eski adımlar düşer | <= 4 MB |
| Komut günlüğü tamponu | diske yazılana kadar; anlık görüntü sonrası budanır | <= 1 MB |
| Yerel analitik halka tamponu | sabit boyut | 512 KB |
| Tanılama günlüğü | halka tampon | 256 KB |
| Yol önbelleği (NPC) | en çok 64 yol, yerleşim değişince kirli bölge temizliği | <= 200 KB |
| Motor sahne nesneleri | chunk, örnek grubu, karakter başına; nesne başına **değil** | <= 25 MB |

Kural: yerleştirilmiş nesne başına JS nesnesi, kapanış, olay dinleyicisi veya motor düğümü **oluşturulmaz**. Nesne bir tipli dizi satırıdır; yalnız seçili/canlı nesne geçici bir sarmalayıcı alır (havuzdan).

### 3.4 Varlık yaşam döngüsü: yükleme ve boşaltma kuralları

Tüm yüklenebilir kaynaklar `AssetHandle` üzerinden yönetilir: `durum` (yok / yükleniyor / hazır / boşaltılıyor), `referans sayısı`, `son kullanım`, `bayt maliyeti`, `sınıf`. Doğrudan motor nesnesi saklamak yasak (lint: `render` dışında motor türü içe aktarılamaz).

| Sınıf | Ne zaman yüklenir | Ne zaman boşaltılır | Sınıf tavanı (min) |
|---|---|---|---|
| Çekirdek (palet atlası, gölgelendiriciler, HUD ikonları, oyuncu karakteri, arayüz sesleri) | açılışta | asla | sabit |
| Varlık mesh'i LOD1 | chunk orta veya yakın katmana girince | 60 sn hiçbir chunk kullanmıyorsa | 12 MB |
| Varlık mesh'i LOD0 | chunk yakın katmana girince ve nesne ekran eşiğini geçince | 20 sn yakın katmanda kullanılmıyorsa | 10 MB |
| Chunk yakın mesh'i | yakın katman | katmandan çıktıktan 10 sn sonra | 4–9 chunk (profil) |
| Chunk orta mesh'i | orta katman | chunk 120 sn uzak katmanda kaldıysa | 16 chunk |
| Chunk uzak mesh'i | açılışta (disk önbelleğinden) | asla (küçük) | 36 chunk |
| Pişmiş yaratım LOD0 / LOD1 | yaratım görünür katmanda | LOD0: 20 sn; LOD1: 120 sn kullanılmıyorsa; LRU | 14 MB |
| Karakter birleşik mesh'i (NPC, hayvan) | karakter ekranda ve sınır içinde | ekran dışı 30 sn | 6–12 karakter |
| Kıyafet parça reçete çıktıları (gardırop önizleme) | gardırop açıkken, görünen sayfa | gardırop kapanınca (LRU 24 parça) | 4 MB |
| Editör parça mesh'leri | editör açıkken, kullanılan + görünen katalog sayfası | editör kapandıktan 30 sn sonra | 8 MB |
| Küçük resim dilimleri (UI) | katalog sayfası görünür olunca | LRU (§3.5) | 16 MB çözülmüş |
| Tembel kod modülleri (editör, foto modu, mağaza, ebeveyn alanı) | ilk kullanımda | boşaltılmaz (kod); modülün verisi panel kapanınca | — |
| Dil paketi yazı tipleri | dil seçilince | dil değişince eskisi | 1 betik + Latin çekirdek |
| Ses grupları | `docs/34` §3.10 | `docs/34` | 20 MB |
| Örnek ada / içe aktarılan ada (ziyaret modu) | ziyaret başlayınca; kendi ada render kaynakları **önce** boşaltılır (uzak mesh hariç) | ziyaret bitince tamamı | kendi ada ile aynı bütçe |
| Foto modu geçici kaynakları | çekim anında | çekim biter bitmez | geçici pay |

Genel kurallar:
- **Görünür olan boşaltılmaz.** Referans sayısı > 0 olan kaynak LRU adayı değildir.
- **Yükleme sırası önceliklidir:** (1) seçili/dokunulan nesne, (2) kamera merkezine yakın chunk, (3) diğer görünür, (4) ön ısıtma (kameranın hareket yönündeki komşu chunk). Ön ısıtma yalnız bellek baskısı düzeyi 0 iken.
- **Yükleme eşzamanlılığı:** en çok 2 chunk + 4 varlık aynı anda; geçici CPU kopyası tepe payını aşmasın.
- **Boşaltma kare bütçesine yayılır:** kare başına en çok 1 ms GPU kaynağı bırakma (toplu bırakma takılma yapar).
- **Kapalı panel = DOM'da yok.** Panel kapanınca bileşen ağacı sökülür; küçük resim görüntüleri LRU'ya bırakılır.
- **Editör <-> ada geçişi:** editör açılınca adanın yakın katman mesh'leri bırakılmaz (hızlı dönüş) ama ön ısıtma durur; bellek baskısında ilk bırakılanlar bunlardır.
- **Arka plana geçiş:** 30 sn sonra LOD0 mesh'leri, küçük resim çözülmüş görüntüleri, ses yatakları ve editör kaynakları bırakılır (işletim sisteminin uygulamayı öldürme olasılığı düşer). Dönüşte yeniden yüklenir.
- **Eksik varlık:** yüklenemeyen kaynak yer tutucu "kutu" mesh'iyle değiştirilir (tek paylaşımlı mesh); oyun sürer (plan §7.8).

### 3.5 Önbellekler ve disk kotaları

**Bellek içi önbellekler (hepsi LRU, bayt tavanlı):**

| Önbellek | Anahtar | Tavan (min / orta / amiral) | Not |
|---|---|---|---|
| Küçük resim (çözülmüş UI görüntüsü) | atlas dilimi (64 küçük resim, 128 px) | 16 / 24 / 40 MB | dilim başına 64 x 128 x 128 x 4 = 4.2 MB; min cihazda en çok 3 dilim + tekil büyük önizlemeler. Amiralde 256 px |
| Pişmiş yaratım mesh'i | `bakedHash` | 14 / 24 / 40 MB | diskten hızlı geri gelir |
| Karakter birleşik mesh'i | parça + renk hash'i | 12 karakter | NPC varyantları |
| ICU derlenmiş mesaj | anahtar | 500 giriş | |
| Metin ölçümü | yazı tipi + metin | 1.000 giriş | |
| Dünya yazısı dokusu yuvası | metin + stil | atlas doluluğu | atlas dolunca en eski yuva yeniden yazılır |
| Yol (NPC) | başlangıç-hedef hücre | 64 giriş | yerleşim değişince temizlenir |
| Reçete çıktısı (worker'da) | varlık + parametre + LOD | 8 MB | worker içinde |

**Disk önbellekleri (uygulama önbellek dizini; işletim sistemi yedeğine dahil değil, silinebilir):**

| Önbellek | Kota | Boşaltma |
|---|---|---|
| Küçük resim (renk varyantları, yaratım küçük resimleri) | 64 MB | LRU; düşük diskte tamamen silinebilir (plan §7.4) |
| Pişmiş yaratım mesh'leri | 96 MB | LRU; içerik sürümü değişince geçersiz |
| Chunk uzak mesh'leri | 8 MB | chunk içerik hash'i değişince üzerine yazılır |
| Karakter birleşik mesh'leri | 16 MB | LRU |
| Gölgelendirici / boru hattı önbelleği | tarayıcı yönetir | — |

Kalıcı veriler (kayıt, yedekler, planlar, Resim Tahtası çizimleri, Ada Günlüğü fotoğrafları) önbellek **değildir**; `docs/39` kapsamındadır ve bellek baskısında dokunulmaz. Ada Günlüğü fotoğrafları için disk kotası ve küçültme kuralı `docs/31`'dedir.

Önbellek geçersizleme: her giriş `contentVersion` + kaynak hash'i taşır; uyuşmayan giriş yok sayılır ve tembelce silinir. Bozuk önbellek dosyası (hash tutmuyor) sessizce silinip yeniden üretilir.

### 3.6 Sızıntı önleme ve çöp toplayıcı disiplini

**Sahiplik kuralları:**
- Her sistem bir `DisposableScope` açar; oluşturduğu GPU kaynağı, olay aboneliği, worker dinleyicisi, zamanlanmış iş bu kapsama kaydolur; kapsam kapanınca hepsi bırakılır. Kapsam dışı `addEventListener` ve olay yolu aboneliği lint hatasıdır.
- Motor kaynakları (mesh, materyal, doku, render hedefi) açıkça `dispose` edilir; çöp toplayıcıya bırakılmaz (GPU belleği toplayıcıyla geri gelmez).
- Svelte bileşenleri: bileşen sökülürken abonelikler kapanır; bileşen dışı durum deposuna tutulan geri çağrılar kapsamla temizlenir.
- Worker iletileri: aktarılabilir tamponlar aktarılır (kopyalanmaz); worker tarafında iş bitince referans bırakılır; bekleyen iş haritası zaman aşımıyla temizlenir.
- Görüntü kaynakları: `ImageBitmap.close()`, nesne URL'leri `revokeObjectURL`, geçici tuvallerin genişlik/yüksekliği sıfırlanır (iOS tuval belleği).
- Ses: tek atımlık düğümler bitince bağlantısı kesilir (`docs/34`).
- Döngüsel tutma: `core` durum anlık görüntüleri değişmezdir ve yapısal paylaşımlıdır; eski anlık görüntüye yalnız geri al geçmişi ve kayıt kuyruğu tutunur; ikisi de tavanlıdır.

**Çöp toplayıcı disiplini (`docs/37` §3.10 ile birlikte):**
- Kare döngüsünde tahsis hedefi 0 bayt (CI eşiği 1 KB/kare ortalaması).
- Büyük geçici tamponlar (pişirme, kayıt serileştirme, foto kodlama) havuzdan: 3 boyut sınıfı (256 KB, 1 MB, 4 MB), sınıf başına en çok 2 tampon; iş bitince havuza döner, 60 sn kullanılmazsa bırakılır.
- Dizgi üretimi kare döngüsü dışında; HUD sayıları yalnız değer değişince biçimlendirilir.
- Geçmiş ve günlükler halka tampondur; sınırsız `push` yapılan dizi yoktur (lint: modül düzeyi dizi/harita için tavan bildirimi zorunlu açıklama etiketi).

**Bilinen sızıntı yüzeyleri (her biri W7 botunda özel olarak döngülenir):** editör aç/kapa · alt sayfa aç/kapa · katalog sayfa gezme · kıyafet değiştirme · dil değiştirme · kalite profili değiştirme · foto çekimi · plan kur/geri al · ziyaret moduna gir/çık · bağlam kaybı/kurtarma · arka plan/ön plan.

### 3.7 Bellek baskısı tepkisi

**Sinyaller:**

| Sinyal | Kaynak | Güvenilirlik |
|---|---|---|
| İşletim sistemi bellek uyarısı | iOS bellek uyarısı olayı; Android `onTrimMemory` düzeyleri (platform eklentisi `Lifecycle.memoryWarning`) | yüksek; birincil sinyal |
| Kendi sayaçlarımız | `AssetHandle` bayt toplamları, önbellek toplamları, render hedefi toplamı | yüksek (bildiğimiz kadarı) |
| JS yığını ölçümü | Android WebView'da `performance.memory` (yaklaşık); iOS'ta yok | düşük; yardımcı |
| Tahsis başarısızlığı | büyük tampon veya GPU kaynağı oluşturma hatası, bağlam kaybı | kesin ama geç |
| Önceki oturum süreç sonlanmasıyla bitti | yerel kabuk işareti | kesin; sonraki açılışı etkiler |

**Düzeyler ve tepkiler:**

| Düzey | Tetikleyici | Tepki (sırayla; her adım kare bütçesine yayılır) |
|---|---|---|
| 0 Normal | — | ön ısıtma serbest |
| 1 Dikkat | kendi sayaçları herhangi bir kalemde bütçenin %85'i; Android "orta" uyarı | ön ısıtmayı durdur · küçük resim önbelleğini yarıya indir · kullanılmayan LOD0 ve editör mesh'lerini hemen bırak · sesli yönlendirme ve etkin olmayan ambiyans yataklarını bırak (`docs/34`) · geçici tampon havuzunu boşalt |
| 2 Baskı | işletim sistemi bellek uyarısı; kalem bütçesi %100; tahsis başarısızlığı | düzey 1 + **hemen güvenlik kaydı** (anlık görüntü; `docs/39`) · yakın katman chunk sınırını 2'ye indir · pişmiş yaratım LOD0'larını bırak (LOD1 ile çiz) · kalite merdiveni en az basamak 5 (`docs/37` §3.9): render ölçeği düşer, gölge -> leke · küçük resim önbelleği yalnız görünenler · müzik tek katman, çalgı bankası yarım · foto çekimi azami kenarı bir kademe düşer · geri al geçmişi 20 adıma budanır (oyuncuya bildirilmez; son 20 her zaman kalır) |
| 3 Kritik | 60 sn içinde ikinci işletim sistemi uyarısı; Android "kritik"; bağlam kaybı + yeniden kurulumda tahsis hatası | düzey 2 + tüm ada orta/uzak katmanda (yakın katman yalnız seçili nesnenin chunk'ı) · iskeletli karakter sınırı 3 · parçacık ve ışık lekeleri kapalı · müzik ve ambiyans durur · açık panel dışındaki tüm UI önbellekleri boş · editör açıksa taslak kaydedilir, editör açık kalır ama önizleme kalitesi düşer · oyuncuya ayrı bir uyarı gösterilmez (yalnız kalite düşer; çocuğu ilgilendiren bir durum değildir) |

**Geri dönüş:** düzey, 60 sn boyunca yeni sinyal gelmezse bir basamak iner; düzey 3'ten çıkış için 120 sn. Oturum içinde iki kez düzey 3 görüldüyse oturum sonuna kadar en az düzey 1'de kalınır.

**Süreç sonlanmasından kurtarma (iOS içerik süreci sonlandırıldı veya Android işleyici süreci öldü):**
1. Yerel kabuk olayı yakalar, "bellek nedeniyle sonlandı" işaretini ve zamanı yazar, WebView'ı yeniden yükler.
2. Açılış normal kayıt yükleme zinciriyle sürer (`docs/39`): en yeni anlık görüntü + komut günlüğü. Komutlar her komutta günlüğe yazıldığı için kayıp en çok son tamamlanmamış jesttir.
3. Oturum **güvenli profilde** açılır: bir alt kalite profili + düzey 1 kısıtları; yarım kalan editör taslağı otomatik taslaktan geri gelir.
4. Oyuncuya suçlayıcı olmayan kısa bilgi (piktogram + isteğe bağlı 1 satır); ebeveyn alanındaki tanılama günlüğüne kayıt.
5. 7 gün içinde 3 kez tekrarlanırsa cihaz katmanı kalıcı olarak bir alt profile alınır (`deviceTier` güncellenir).

**Yazma güvencesi:** bellek baskısı hiçbir koşulda kayıt yazmayı engellemez; kayıt serileştirme tamponu ayrı, önceden ayrılmış küçük bir havuzdan (1 MB) çalışır.

### 3.8 WebView özel riskleri

| Risk | Açıklama | Önlem |
|---|---|---|
| iOS içerik süreci bellek sınırı | sınır belgelenmiş sabit bir sayı değildir; cihaza ve sistem durumuna göre değişir; aşılınca süreç uyarısız sonlandırılır | hedef bütçe 450 MB; spike'ta gerçek sınır deneysel ölçülür (kontrollü tahsisle sonlanma noktası); sonlanmadan kurtarma akışı (§3.7) |
| iOS toplam tuval belleği sınırı | çok sayıda/büyük tuval hata verir veya boş çizer | tek kalıcı 3B tuval; geçici 2B tuvaller (yazı basma, foto kodlama) en çok 2, kullanım sonrası boyut sıfır |
| GPU belleği görünmezliği | JS tarafından GPU belleği ölçülemez | kendi bayt muhasebemiz (`AssetHandle`); yerel araçlarla doğrulama |
| `performance.memory` iOS'ta yok | JS yığını ölçülemez | kendi sayaçlar + işletim sistemi uyarısı; yerel eklenti süreç ayak izini bildirebiliyorsa kullanılır |
| Çözülmüş görüntü belleği | 128 px PNG diskte 8 KB, bellekte 64 KB | atlas dilimleri + LRU; `img` öğeleri görünür alan dışına çıkınca kaynağı bırakılır; `decoding="async"` |
| Yazı tipi belleği | CJK yazı tipleri çözülünce büyür | alt kümeleme (`docs/45` §3.6); aynı anda tek betik |
| WASM belleği küçülmez | doğrusal bellek büyür, geri vermez | tek paylaşımlı modül; azami sayfa sınırı; büyük işler worker'da ve worker gerektiğinde yeniden başlatılır (belleği tamamen geri verir) |
| Worker başına taban maliyet | her worker birkaç MB | en çok 3 worker |
| Çöp toplayıcı gecikmeli bırakma | büyük tamponlar hemen geri gelmez | havuzlama; büyük tamponlar yeniden kullanılır |
| Ses çözme belleği | çözülmüş ses kayan noktalı ve büyüktür | `docs/34` bütçeleri; müzik nota verisi |
| WebView önbelleği (HTTP, kod önbelleği) | süreç belleğine ek | içerik yerel dosyalardan; ağ yok; kod önbelleği tarayıcıya bırakılır |
| Arka planda öldürülme | işletim sistemi arka plandaki büyük uygulamayı öldürür | arka planda 30 sn sonra hafifleme (§3.4); her arka plana geçişte anlık görüntü (`docs/39`) |
| Android işleyici süreci ayrı | bellek iki süreçte görünür | ölçüm iki süreci toplar (§3.9) |
| Depolama: WebView depoları güvenilmez | IndexedDB silinebilir | kalıcı veri yerel dosya sisteminde; WebView depoları yalnız önbellek (plan §7.4) |

### 3.9 Ölçüm yöntemi

| Ne | Nasıl | Ne zaman |
|---|---|---|
| Toplam süreç belleği (iOS) | Xcode Instruments: uygulama süreci + WebView içerik süreci + GPU süreci payı; "bellek ayak izi" ölçütü | spike, haftalık cihaz günü, sürüm adayı |
| Toplam süreç belleği (Android) | `dumpsys meminfo`: uygulama süreci + WebView işleyici (korumalı alan) süreci PSS toplamı; grafik kalemi ayrıca | aynı |
| Kendi muhasebemiz | `memory.diagnostics()`: kalem kalem bayt sayaçları (doku, geometri, önbellekler, ses, durum), düzey, LRU istatistikleri | her zaman; hata ayıklama göstergesi ve destek kodu ekranı |
| JS yığını | masaüstü tarayıcıda yığın anlık görüntüsü farkı (CI); Android'de `performance.memory` eğilimi | CI sızıntı testi |
| Sızıntı eğimi | W7 botu 30 dk; ilk 5 dk ısınma sayılır; kalan sürede doğrusal eğim | CI (masaüstü, sayaç tabanlı) + cihazda haftalık |
| Tepe | senaryo boyunca en yüksek değer (pişirme, foto çekimi, profil değişimi, dil değişimi anları işaretli) | cihaz günü |
| Sınır keşfi | spike'ta kontrollü tahsis testi: 16 MB adımlarla doku ve tampon ayır, sonlanma/uyarı noktasını kaydet | yalnız spike ve yeni işletim sistemi sürümünde |

Kendi sayaçlarımız ile yerel araç ölçümü arasındaki fark ("açıklanamayan bellek") izlenir: taban maliyet sabit kalmalı; büyüyorsa sayaç dışı bir sızıntı vardır.

## 4. Veri

Şemalar `docs/47`.

**Bellek bütçesi (`content/config/memory_budgets.json`)**
```json
{
  "id": "memory.budget.low_01",
  "totalMb": 450,
  "lines": { "base": 80, "jsHeap": 100, "textures": 96, "geometry": 50, "ui": 36, "audio": 20, "wasmWorkers": 30, "transient": 25, "reserve": 13 },
  "caches": { "thumbsMb": 16, "bakedMb": 14, "characters": 12, "recipeOutMb": 8 },
  "lifetimes": { "nearChunkSec": 10, "lod0Sec": 20, "lod1Sec": 60, "midChunkSec": 120, "editorSec": 30, "backgroundTrimSec": 30 },
  "pressure": { "attentionRatio": 0.85, "decaySec": 60, "criticalDecaySec": 120, "secondWarningWindowSec": 60 },
  "photoMaxEdge": 2560
}
```

**Disk kotaları (`content/config/disk_quotas.json`):** `thumbs: 64`, `baked: 96`, `farChunks: 8`, `characters: 16` (MB).

**Çalışma zamanı kaydı (kayıt dosyasında, `Player.settings.device`):** `deviceTier`, `safeProfileUntil` (güvenli profil bitişi), `oomCount7d` (son 7 gündeki süreç sonlanması sayısı ve zamanları), `lastPressureLevel`.

**Tanılama çıktısı (örnek):**
```json
{ "level": 1, "lines": { "texturesMb": 48.2, "geometryMb": 29.7, "audioMb": 14.1, "thumbsMb": 12.6, "bakedMb": 9.8, "stateMb": 7.4 },
  "handles": { "ready": 412, "loading": 3 }, "evictionsLastMin": 27, "oomCount7d": 0 }
```

**Yerel analitik olayları (yerel halka tampon; `docs/43`):** `memory_pressure_enter` (düzey), `memory_cache_evict` (önbellek, bayt), `memory_process_terminated`, `memory_safe_profile_start`.

## 5. Hata durumları

| Durum | Neden | Önleme | Tespit | Kurtarma |
|---|---|---|---|---|
| Süreç sonlandırıldı | bellek sınırı aşıldı | bütçeler, baskı merdiveni | yerel kabuk olayı | yeniden yükle -> kayıttan devam -> güvenli profil (§3.7) |
| Bellek sızıntısı | bırakılmayan kaynak/abonelik | `DisposableScope`, lint | W7 eğim testi, açıklanamayan bellek | hata olarak düzeltilir; sahada baskı merdiveni etkisini sınırlar |
| Doku/tampon oluşturulamadı | GPU belleği doldu | bütçe denetimi oluşturma öncesi | oluşturma hatası | düzey 2'ye geç, önbellek boşalt, bir kez yeniden dene; olmazsa yer tutucu |
| Önbellek taşması | tavan yok/yanlış hesap | her önbellekte bayt tavanı | sayaç > tavan (iddia) | LRU boşaltma |
| Boşaltılan kaynak kullanıldı | referans sayımı hatası | `AssetHandle` zorunluluğu | geliştirici derlemesinde "bırakılmış kaynağa erişim" iddiası | yer tutucu + yeniden yükleme |
| Boşalt-yükle salınımı (thrashing) | tavan çok dar, kamera sınırda | yaşam süresi beklemeleri (10/20/60 sn), histerezis | dakikadaki boşaltma sayısı | bekleme süresi uyarlanır; kalite bir basamak düşer |
| Foto çekiminde bellek tepesi | büyük hedef | azami kenar profili, baskıda kademe düşürme | tahsis hatası | bir alt çözünürlükte yeniden dene |
| Dev kayıt dosyası (1 milyon nesne) | bozuk/kurcalanmış | makullük sınırı yükleme öncesi (başlık alanından) | yükleyici | reddet; bellek ayrılmadan |
| İçe aktarılan ada bütçe dışı | başka cihazdan | içe aktarma doğrulaması | doğrulayıcı | reddet veya uzak temsille gez |
| Düşük disk | önbellekler büyüdü | kotalar | yazma öncesi alan denetimi | önbellekleri sil (kalıcı veriye dokunma), uyarı piktogramı (`docs/39`) |
| Bozuk önbellek dosyası | yarım yazma | hash | okuma doğrulaması | sil, yeniden üret |
| Dil değişiminde bellek artışı | eski yazı tipi/mesajlar bırakılmadı | kapsam temizliği | dil değiştirme döngü testi | — |
| Worker belleği şişti | WASM küçülmüyor | worker yeniden başlatma eşiği (64 MB) | worker kendi sayacını bildirir | worker yeniden başlatılır |
| Bellek uyarısı sinyali gelmiyor | eklenti/işletim sistemi farkı | kendi sayaçlarına dayalı düzey 1 | tanılama | sayaç tabanlı merdiven yeterli olacak biçimde tasarlandı |

## 6. Test ve kabul ölçütleri

- **Spike (G1):** min cihazda < 450 MB; 20 dk'da artış yok (`docs/37` §3.15 P3, P4). Spike ayrıca taban maliyeti ve sonlanma noktasını ölçer; §3.1 dağılımı buna göre güncellenir.
- **Sızıntı testi (W7, 30 dk):** ısınma sonrası eğim <= 1 MB / 10 dk (kendi sayaçları toplamı ve süreç belleği ayrı ayrı); 11 sızıntı yüzeyinin her biri 50 kez döngülendiğinde sayaçlar başlangıç değerine +/- %2 içinde döner.
- **Bütçe testi:** S-5K senaryosunda her kalem bütçe içinde; tepe (pişirme + foto) toplam bütçeyi aşmıyor.
- **Baskı enjeksiyonu:** hata ayıklama menüsünden düzey 1, 2, 3 tetiklenir -> beklenen tepkiler sırayla; veri kaybı 0; geri dönüş süreleri doğru. CI'da sahte `Lifecycle.memoryWarning` ile.
- **Süreç sonlandırma enjeksiyonu:** her kayıt adımında ve editör ortasında süreç öldürülür -> yeniden açılışta ada ve taslak yerinde (`docs/39` öldürme testleriyle ortak).
- **Tahsis hatası enjeksiyonu:** doku/tampon oluşturma rastgele başarısız -> çökme yok, yer tutucu, tanılama kaydı.
- **Önbellek testi:** her önbellek tavanına kadar doldurulur -> tavan aşılmıyor; LRU sırası doğru; görünür kaynak boşaltılmıyor.
- **Salınım testi:** W6 senaryosunda dakikadaki boşaltma sayısı <= 60; yeniden yükleme kaynaklı takılma yok.
- **Arka plan testi:** 30 sn sonra hafifleme çalışıyor; dönüşte <= 0.5 sn'de tam görüntü (uzak temsilden başlayarak).
- **Azaltılmış katman:** 3 GB Android'de S-1K ve 3.000 nesneli sentetik ada 380 MB altında.
- **Nesne başına JS nesnesi yok:** 5.000 nesneli adada yığın anlık görüntüsünde nesne sayısı ile yerleştirilmiş nesne sayısı arasında doğrusal ilişki yok (CI yığın farkı testi: 1.000 nesne eklemek <= 80 KB artırır).
- **1.0 DoD:** min cihazda tüm bütçeler (plan §16); beta'da süreç sonlanması oranı çökmesiz oturum hedefinin (>= %99.5) içinde.

## 7. Bağımlılıklar

- `docs/37` (kalite profilleri, temsil katmanları, uyarlamalı kalite basamakları, sentetik senaryolar, spike protokolü).
- `docs/39` (kayıt güvencesi, komut günlüğü, güvenlik kaydı, düşük disk), `docs/46` (katmanlar, `AssetHandle`, `DisposableScope`, worker'lar, platform `Lifecycle`/`DeviceInfo`).
- `docs/35` (palet atlası, doku yasağı), `docs/48` (reçeteden yeniden üretilebilirlik, içerik ikili biçimi).
- `docs/34` (ses belleği ve baskı tepkisi), `docs/45` (yazı tipi alt kümeleme, dil değişimi).
- `docs/14` (pişirme, plan yuvaları, geri al geçmişi), `docs/31` (foto çekimi çözünürlükleri, Ada Günlüğü disk kotası).
- `docs/43` (yerel analitik olayları), `docs/49`, `docs/51` (sızıntı testi, arıza enjektörü, bellek göstergesi), `docs/56` (risk tablosu).

## 8. Yeni sabitler (öneri)

Hepsi Faz 1 spike'ında ölçümle doğrulanır; özellikle taban maliyet ve iOS sonlanma noktası bilinmeden dağılım kesinleşmez.

| Sabit | Değer | Not |
|---|---|---|
| Süreç belleği kalem dağılımı | §3.1 tablo | plan yalnız toplamı ve doku kalemini verir |
| Azaltılmış bellek katmanı toplamı | 380 MB | 3 GB Android |
| Doku kalemleri | §3.2 tablo (tipik kullanım yaklaşık 52 MB / 96 MB) | |
| Foto çekimi azami çıktı kenarı | 2560 / 3840 / 3840 px | docs/31 §3.10 ile aynı; karo 1024 / 2048 |
| Köşe biçimi | 24 bayt (+8 iskeletli) | |
| Durum kaydı | yaklaşık 24 bayt/nesne + dizin; toplam <= 40 bayt/nesne | 40 bayt plandan |
| İçerik tanımları belleği | <= 6 MB | |
| Geri al geçmişi belleği | <= 4 MB; bileşik komut <= 64 KB; baskıda 20 adım | 100/200 adım plandan |
| Halka tamponlar | analitik 512 KB, tanılama 256 KB | |
| Kaynak yaşam süreleri | yakın chunk 10 sn, LOD0 20 sn, LOD1 60 sn, orta chunk 120 sn, editör 30 sn, arka plan 30 sn | |
| Yükleme eşzamanlılığı | 2 chunk + 4 varlık | |
| Bırakma bütçesi | 1 ms/kare | |
| Bellek içi önbellek tavanları | küçük resim 16/24/40 MB; pişmiş 14/24/40 MB; 12 karakter; reçete çıktısı 8 MB | |
| Küçük resim dilimi | 64 küçük resim x 128 px (4.2 MB çözülmüş) | |
| Disk kotaları | küçük resim 64 MB, pişmiş 96 MB, uzak chunk 8 MB, karakter 16 MB | plan yalnız "disk kotası + LRU" der |
| Geçici tampon havuzu | 256 KB / 1 MB / 4 MB sınıfları, sınıf başına 2 | |
| Kayıt için ayrılmış tampon | 1 MB | |
| Baskı düzeyleri | 0–3; dikkat eşiği %85; iniş 60 sn, kritikten çıkış 120 sn; ikinci uyarı penceresi 60 sn | |
| Güvenli profil kuralı | sonlanma sonrası bir alt profil; 7 günde 3 sonlanma -> kalıcı alt profil | |
| Worker yeniden başlatma eşiği | 64 MB | |
| Sızıntı eşiği | <= 1 MB / 10 dk; döngü testinde +/- %2 | spike ölçütüyle aynı |
| Salınım eşiği | <= 60 boşaltma/dk | |
| Yığın doğrusallık testi | 1.000 nesne <= 80 KB | |
