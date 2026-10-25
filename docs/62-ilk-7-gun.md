# 62 — İlk 7 Gün

> Kapsam: 1.0 (çevrimdışı). Brifin "gün gün" isteği **oturum bloğu** olarak yazılmıştır: takvim, giriş serisi veya art arda gün şartı yoktur. Plan §3.16'daki G5 (örnek ada gezisi, plan kodu) ve G7 (gömülü haftalık yaratıcı tema) bu dokümandadır; arkadaş ziyareti ve tepkiler (1.5), gönderimli meydan okuma (1.6) ve Ada Günlüğü (1.1) notlarla ayrıca belirtilir.

## 1. Amaç ve ilkeler

İlk yedi oturum bloğu, oyuncuyu AS 1'den AS 17'ye taşır ve oyunun tüm temel sistemlerini birer birer tanıtır: araştırma, arazi, gün/gece, evcil hayvan, plan, Pazar, yükseklik, örnek adalar, uzmanlaşma, bölge etiketi, haftalık yaratıcı tema. Ada Günlüğü 1.1 özelliğidir (`docs/54` IL10); 1.0'da O7'deki karşılığı Defter'in yaratımlar sayfasıdır. Ömürlük eğriyle (plan §3.2) aktif profilde 3. gün AS 13'e (O4 ortası), 7. gün AS 15'e (O5 sonu) denk gelir; O6–O7 ikinci haftaya (~11. ve ~16. gün) taşar. Bloklar AS'ye bağlı olduğu için içerikleri değişmez.

İlkeler:

- **Oturum bloğu, gün değildir.** "Oturum n" bir AS aralığıdır. Oyuncu bir bloğu tek oturuşta da, on kısa oturumda da geçebilir.
- **Açılımlar AS'ye bağlıdır, takvime değil.** 3 gün (veya 30 gün) girmeyen oyuncu hiçbir şey kaçırmaz.
- **Seri yok.** Art arda giriş hiçbir yerde sayılmaz, ödüllendirilmez, gösterilmez.
- **Blok başına en fazla 3 yeni sistem.** Her yeni sistem yazısız tanıtım kalıbıyla (§3.2) gelir ve atlanır.
- **Her blok bir yarım projeyle biter.** Geri dönüş nedeni oyuncunun kendi işi ve görünür sıradaki hedeftir (`docs/07`).
- **Zamanlayıcı yok.** Blok geçişini bekleme değil emek ve eşik belirler.

## 2. Kararlar

| Karar | Etkisi |
|---|---|
| plan §3.16 | G1 temel + yaratım; G2 araştırma, arazi boyama, gün/gece keşfi; G3 evcil hayvan, plan kaydet ve kopyala; G4 Pazar, yükseklik düzenleme; G5 örnek ada gezisi, plan kodu içe/dışa aktarma (arkadaş ziyareti ve tepkiler 1.5+); G6 uzmanlaşma, tema bölgesi etiketi; G7 ilk haftalık yaratıcı tema (gömülü; gönderimli meydan okuma 1.6, Ada Günlüğü 1.1) |
| plan §3.16 | Giriş serisi zorunluluğu yok; "oturum n" olarak ilerler; sistemlerin açılması AS'ye bağlı |
| plan §3.2 (ömürlük ilerleme kararı) | "Aktif" profil (~3 x 30 dk/gün), kümülatif süre: 1 saat: AS 7, Kütüphane L1; 3 saat: AS 10, ilk araştırma dalı; 1 gün: AS 11, 9 parsel; 3 gün: AS 13, Pazar, bina L3'ler, örnek adalar + plan kodu içe aktarma; 7 gün: AS 15, ilk uzmanlaşma (L4), 12 parsel, ilk haftalık yaratıcı tema |
| K0, K10 | 1.0'da arkadaş ve ziyaret yok; yerine gömülü örnek adalar ve çevrimdışı plan kodu |
| plan §3.11 | 1.0'da gönderimsiz haftalık yaratıcı tema; gönderimli meydan okuma 1.6 |
| K15 | Bekleme yok; "dönünce hazır" yok |
| plan §3.7 | Evcil hayvan görünür bir dostluk yoluyla gelir; "art arda gün" değil **toplam** sayım |
| plan §12 | Arazi: önce boyama; yükseklik AS 14'te |
| plan §5.3 | Dünya sekmesi AS 8'de belirir |
| plan §3.10 | Günlük "3 öneri, istersen": birikmez, seri yok |

## 3. Kurallar ve akışlar

### 3.1 Oturum blokları genel tablosu

| Blok | Plan karşılığı | AS aralığı | Kümülatif oynanan süre (hedef) | Parsel (blok sonu) | Ana tema |
|---|---|---|---|---|---|
| O1 | G1 | 1 -> 7 | 0 – 1 saat | 6 | Temel + ilk yaratım (`docs/61`) |
| O2 | G2 | 7 -> 10 | 1 – 3 saat | 8 | Araştırma (ilk dal), arazi boyama, gün/gece keşfi |
| O3 | G3 | 10 -> 11 | 3 – 4 saat | 9 | Evcil hayvan, plan kaydet ve yeniden kur |
| O4 | G4 | 11 -> 14 | 4 – 10 saat | 12 | Pazar, Gök Kadranı, yükseklik düzenleme, L3 binalar |
| O5 | G5 | 14 -> 15 | 10 – 13 saat | 12 | Başka adalar: örnek adaların tamamı, plan kodu |
| O6 | G6 | 15 -> 16 | 13 – 19 saat | 13 | Uzmanlaşma, tema bölgesi etiketi |
| O7 | G7 | 16 -> 17 | 19 – 26 saat | 14 | Haftalık yaratıcı tema; Defter yaratımlar sayfası (Ada Günlüğü 1.1'de gelir) |

AS eşikleri (`50 * n^1.8`, n <= 20 bölgesi; AS 6 ve 7 için ilk saat çarpanı x0,94 / x0,90, `docs/24` §3.3): AS 7 = 1.494, AS 10 = 3.155, AS 11 = 3.745, AS 13 = 5.059, AS 14 = 5.781, AS 15 = 6.545, AS 16 = 7.352, AS 17 = 8.199 CP. Blok başına ortalama CP hızı 130–750 CP/saat, yavaşlayan eğri (`docs/24` §3.4; simülatörle doğrulanır).

### 3.2 Yeni sistem tanıtım kalıbı (yazısız)

O2–O7'deki her yeni sistem aynı dört adımla tanıtılır; `docs/61` §3.2 ipucu merdiveni geçerlidir.

| Adım | Ne olur | Kanal |
|---|---|---|
| 1. Haber | AS kutlamasında sistemin resmi belirir (en fazla 3 resim); ilgili kilit silüeti dolar | İkon + animasyon + çan |
| 2. Kapı | Sistemin kapısı (bina, düğme veya dünya nesnesi) basamak 0 ipucuyla sallanır; HUD'a yeni düğme geliyorsa bir kez eylemini canlandırır | Animasyon |
| 3. İlk kullanım | Oyuncu kapıya dokununca parmak hayaleti ilk jesti gösterir; karakter sonucu canlandırır | Parmak hayaleti + karakter + ses |
| 4. Bırakma | İlk başarılı kullanımdan sonra ipuçları susar; sistem görev balonuna yalnızca oyuncu iğnelerse girer | — |

Kurallar: tanıtım hiçbir menüyü kilitlemez; oyuncu kapıya hiç dokunmazsa sistem sessizce açık kalır; iki tanıtım arasında en az 5 dakika oynanan süre bırakılır (§8); editörde veya foto modundayken tanıtım başlamaz.

### 3.3 Blok ayrıntıları

Her blok için: açılanlar, yazısız öğretim, beklenen "Vay!" anları (`docs/02`), blok sonundaki yarım proje kancası.

#### 3.3.1 O1 — Temel ve ilk yaratım (AS 1 -> 7)

Tamamı `docs/61`'dedir.

| Başlık | İçerik |
|---|---|
| Açılanlar | Ev, Bahçe, Atölye, Kafe, Kütüphane; Yaratım Editörü (Kolay Yapı); foto modu; ilk parsel; ilk ziyaretçi; 3 öneri; ilk araştırma; ilk örnek ada (davet şişesi) |
| "Vay!" | 1, 2, 3, 4, 5, 6, 7, 8, 9, 14 |
| Blok sonu kancası | Sıradaki parselin silüeti ve eksikleri; seçilmemiş iki araştırma dalı |

#### 3.3.2 O2 — Araştırma, arazi boyama, gün/gece keşfi (AS 7 -> 10)

| Başlık | İçerik |
|---|---|
| Açılanlar | Koru ve Taş Ocağı (AS 7); **Dünya sekmesi** (AS 8): örnek adalar, plan kodu içe aktarma, öne çıkan haftalık tema görünür; İskele ve balık mini oyunu (AS 9); **arazi boyama** (AS 9); Kütüphane L2 ve kademe II araştırmaları, ilk Usta aracı dahil (`docs/65`; AS 9); Usta Kulübesi ve **Serbest Yapı** tanıtımı (kademe anahtarı baştan açık, `docs/14` §3.3; AS 10) |
| Oyuncu ne yapar | İlk araştırma dalını açar (bir dalın kademe I–II düğümleri; `docs/65`); zemini boyar (yol, kum, taş); gece evresinde ilk koşullu keşfi bulur; İskele'de balık tutar; 7. parseli açar; bina sayısı 8'e çıkar |
| Yazısız öğretim: araştırma | Kütüphane üstünde dolan İlham kavanozu parlar; ağaçta alınabilir dal atar, alınamayan dal soluk ve eksik İlham kavanoz resmiyle gösterilir |
| Yazısız öğretim: arazi boyama | Kur'da yeni "fırça" rafı; zemin boyaları gerçek doku render'ı; parmak hayaleti sürükleyerek boyar; boyanan hücreler "ıslak boya" gibi bir an parlar. Ses: fırça "şırt"; zemine göre doku sesi |
| Yazısız öğretim: gün/gece keşfi | İlk gece evresinde Defter'in keşif sayfasında bir silüet ve koşul resmi (ay + çalı) parlar; karakter geceleyin bitkili parsele doğru bakar |
| Yazısız öğretim: balık | İskele'de olta piktogramı; mini oyunda başarısızlık yok: her atış bir şey verir; balık Defter'e silüetten dolu resme geçer |
| "Vay!" | 12 (ateş böcekleri), 13 (genel bakış), 11 (ilk yağmur; en erken 2. döngü), 22 (ilk Canlandır; araştırmayla açıldıysa) |
| Blok sonu kancası | Yarısı boyanmış bir yol; Balıklar sayfası >= %60; İskele'de kediye bırakılmış balıklar (dostluk yolu sayacı resimli: 5 yuvadan dolu olanlar) |

#### 3.3.3 O3 — Evcil hayvan, plan kaydet ve yeniden kur (AS 10 -> 11)

| Başlık | İçerik |
|---|---|
| Açılanlar | Hayvan Köşesi (AS 11); ilk evcil hayvan (dostluk yolu tamamlanınca); **plan rafı** (Atölye L3: 10 plan, gruplama, şablon; AS 10); ilk kilometre taşı projesi (KT1, 9. parsel; `docs/09`) |
| Oyuncu ne yapar | Dostluk yolunu tamamlar (ör. toplam 5 kez balık bırak -> kedi); hayvana aksesuar takar; bir yaratımını plan olarak kaydeder; plandan ikinci bir kopya kurar; 9 parsele ulaşır |
| Yazısız öğretim: dostluk yolu | Hayvanın silüeti adanın kenarında belirip kaybolur; Defter'de hayvan sayfasında yol **resimli**: 5 yuva, her biri balık silüeti; bırakılan her balıkta bir yuva dolar. "Art arda" kavramı yok: yuvalar asla boşalmaz |
| Yazısız öğretim: plan | Atölye rafında yaratımların küçük resimleri; bir yaratıma basılı tutunca "rafa koy" ikonu (raf + nesne) eylemini oynatır; raftaki plana dokununca "yeniden kur" ikonu (parçaların toplanması) |
| Yazısız öğretim: kopya maliyeti | Yeniden kurarken yalnızca **özel** parçaların malzemesi resimli istenir; temel parçalar için hiçbir şey istenmez |
| "Vay!" | 10 (hayvanın peşe takılması), 16 (planı tek dokunuşla kurma), 23 (sakinin yaratımı fark etmesi; kullanması 1.1 Yaşayan eser), 24 (ilk bayrak; Resim Tahtası kullanıldıysa) |
| Blok sonu kancası | İkinci hayvanın dostluk yolu görünür (başlamış); plan rafında boş yuvalar; Atölye L4 silüeti |

#### 3.3.4 O4 — Pazar, Gök Kadranı, yükseklik düzenleme (AS 11 -> 14)

| Başlık | İçerik |
|---|---|
| Açılanlar | Gözlemevi ve **Gök Kadranı** (AS 12); Pazar ve dönen tüccar (AS 13); **arazi yükseklik düzenleme** (AS 14; 5 ayrık seviye: -1 su, 0, 1, 2, 3); Laboratuvar (AS 14); bina L3'ler; ikinci kilometre taşı projesinin silüeti (KT2, 14. parsel) |
| Oyuncu ne yapar | Fazla malzemeyi Pazar'da Sikke'ye çevirir; tüccardan tarif alır; bir tepe veya gölet yapar; rampa koyar; binaları L3'e çıkarır; Gök Kadranı'nı çevirir; 12 parsele ulaşır |
| Yazısız öğretim: Pazar | Tezgâhta iki kefe: bir yanda malzeme render'ı, diğer yanda Sikke; miktar 1–5 nokta veya dolan kavanoz; Depo tavanına yaklaşan malzemenin ikonu tezgâhta parlar |
| Yazısız öğretim: yükseklik | Yeni "kürek" aracı; hücreye dokununca zemin bir kademe yükselir veya alçalır (yukarı ve aşağı tutamaç, büyüyen ve küçülen basamak ikonları); uçurum ve rampa kenarları otomatik oluşur; bina ayak izi altında düz zemin gerekiyorsa "düzle" önerisi (düzleşen basamak) zıplar |
| Yazısız öğretim: Gök Kadranı | Gözlemevi çatısında büyük kadran; parmak hayaleti çevirir; gök anında döner |
| Yazısız öğretim: kilometre taşı | Kilometre taşı parselinin silüetinde proje resmi (kırık köprü); gereken kalemler resimli; teslim edilen her kalemde köprünün bir tahtası yerine oturur |
| "Vay!" | 18 (Gök Kadranı); kilometre taşı onarım töreni (yeni an değil; 4 ve 5 numaralı anların kısa sunumu) |
| Blok sonu kancası | Yarım bir gölet veya tepe; kilometre taşı projesinde eksik 1–2 kalem |

#### 3.3.5 O5 — Başka adalar (AS 14 -> 15)

Plan G5 "arkadaş ziyareti, tepkiler" 1.0'da yoktur. Blok, aynı duyguyu ("başkaları ne yapmış, ben ne gösteririm") çevrimdışı araçlarla kurar.

| Başlık | 1.0 | 1.5+ |
|---|---|---|
| Açılanlar | Örnek adaların tamamı (6); **plan kodu dışa aktarma** (ebeveyn kapısı; AS 14) | Arkadaş kodu ve yan yana QR eşleşmesi; salt-okunur ziyaret; 8 çıkartma |
| Oyuncu ne yapar | Örnek adaları gezer, fotoğraf çeker, İlham iğnesi bırakır, işaretli bir planı kaydeder; kendi planının kodunu ebeveynle birlikte paylaşır | Arkadaş adasını gezer; çıkartma bırakır; kendi adasında çıkartma bulur |
| Yazısız öğretim: örnek adalar | Dünya sekmesinde adalar minik dioramalar olarak rafta; dokununca bulut geçişi; ziyaret modunda yalnızca kamera, foto, İlham iğnesi ve ev düğmesi | Aynı raf; arkadaş adaları amblemleriyle |
| Yazısız öğretim: plan kodu | Planın üstünde "gönder" ikonu (plan + dışarı çıkan yay); dokununca ebeveyn kapısı açılır. İçe aktarma da kapı ardındadır (plan §5.4); kapıdan sonra kod yazılarak veya dosya ile içe aktarılır (QR yalnızca gösterilir; 1.0'da QR okuma ve kamera izni yok), eksik tarifler resimli listelenir | — |
| "Vay!" | 16 (başkasının planını kurmak) | 15 (çıkartma) |
| Blok sonu kancası | İğnelenmiş bir İlham kartı; kaydedilmiş ama kurulmamış örnek ada planı | Arkadaşın adasındaki yeni şeyler |

#### 3.3.6 O6 — Uzmanlaşma, tema bölgesi etiketi (AS 15 -> 16)

| Başlık | İçerik |
|---|---|
| Açılanlar | **Bölge etiketleme ve adlandırma** (AS 16; docs/08); ilk **L4 uzmanlaşma** (Ev L4, AS 15); Müzik Stüdyosu ve ritim mini oyunu (AS 15); Spor Sahası (AS 16); kademe III araştırmaları (`docs/65`) |
| Oyuncu ne yapar | Bir alanı boyayarak bölge olarak etiketler, amblem veya ad verir; bölgenin müzik katmanının değiştiğini duyar; bir binada iki uzmanlıktan birini seçer |
| Yazısız öğretim: bölge | Yeni "bayrak" aracı; parmakla hücreler üzerinde sürükleyince alan yarı saydam renkle dolar; bırakınca amblem seçici açılır; bölgeye girince müzik katmanı çapraz geçer (öğretimin kendisi sestir) |
| Yazısız öğretim: uzmanlaşma | İki hayalet silüet yan yana döner; her birinin altında açacağı tarif ve parçaların render'ları; seçilmeyenin üstünde "sonra değiştirilebilir" piktogramı (iki yönlü dönüş) |
| "Vay!" | 17 (uzmanlaşma seçimi) |
| Blok sonu kancası | Etiketli ama seyrek bölge (yarım proje adayı); diğer uzmanlığın merak uyandıran silüeti |

#### 3.3.7 O7 — Haftalık yaratıcı tema, Defter yaratımlar sayfası (AS 16 -> 17)

Plan G7 1.0'da gömülü, gönderimsiz **haftalık yaratıcı tema**dır (gönderimli meydan okuma 1.6). Ada Günlüğü 1.1'dedir (`docs/54` IL10, `docs/57` madde 4); 1.0'daki karşılığı Defter'in yaratımlar sayfası ve foto albümüdür.

| Başlık | 1.0 | 1.1 / 1.6 |
|---|---|---|
| Açılanlar | Meydan ve tema panosu (AS 17); Defter'in yaratımlar sayfasında "ilk yaratım / son yaratım" yan yana görünümü | 1.1: **Ada Günlüğü** bölümü Defter'de belirir (AS 17). 1.6: gönderimli haftalık meydan okuma; keşif rafları |
| Oyuncu ne yapar | Panodaki öne çıkan temayı (veya raftan eski bir temayı) seçer; bir yaratım veya bölge kurar; tema foto görevini çeker; Defter'de ilk yaratımıyla bugünkünü yan yana görür | 1.1: Günlük'te ilk günle bugünü yan yana görür. 1.6: eserinin fotoğrafını gönderir; rafları gezer; tepki bırakır |
| Yazısız öğretim: tema | Pano üstünde iki piktogramlı kart (ör. fincan + çatı); karta dokununca iğnelenir; foto görevinde kadraja istenen etiketli nesne girince deklanşör atar | — |
| Yazısız öğretim: Günlük (1.1) | — | Defter'de yeni sekme (takvim değil, üst üste fotoğraflar ikonu); açılınca kareler şerit halinde; ortadaki sürgü parmak hayaletiyle gösterilir |
| "Vay!" | — (yaratımlar sayfası yan yana görünümü) | 1.1: 20 (Günlük'te yan yana) |
| Blok sonu kancası | Tema rafında denenmemiş temalar; 14. parselin ötesinde görünen keşif işaretleri; ilk L5 silüeti | Sıradaki haftanın teması |

### 3.4 AS'ye göre açılım takvimi (özet)

Yalnızca bu akışın gerektirdiği açılımlar; bina AS şartlarının sahibi `docs/10`, seviyelerin `docs/11`, araştırma ağacının `docs/65`'tir.

| AS | Açılan |
|---|---|
| 1 | Ev, Bahçe, gardırop |
| 3 | Atölye, zanaat, Defter |
| 4 | Depo, Yaratım Editörü (Kolay Yapı), parsel açma |
| 5 | Kafe, ziyaretçi, foto modu |
| 6 | Kütüphane, araştırma (kademe I), 3 öneri |
| 7 | Koru ve Taş Ocağı |
| 8 | Dünya sekmesi (örnek adalar, plan kodu içe aktarma, haftalık tema) |
| 9 | İskele, arazi boyama, Kütüphane L2 (kademe II; ilk Usta aracı, `docs/65`) |
| 10 | Usta Kulübesi, plan rafı (Atölye L3), Serbest Yapı tanıtımı |
| 11 | Hayvan Köşesi |
| 12 | Gözlemevi ve Gök Kadranı |
| 13 | Pazar, Kütüphane L3 (kademe III) |
| 14 | Arazi yükseklik düzenleme, Laboratuvar, plan kodu dışa aktarma |
| 15 | Müzik Stüdyosu, ilk L4 uzmanlaşma (Ev) |
| 16 | Spor Sahası, bölge etiketleme |
| 17 | Meydan ve tema panosu (Ada Günlüğü bölümü 1.1'de, aynı AS'de) |

Bu akış 1.0'ın 16 binasının tamamını (G0'da kesinleşen liste, `docs/10` §3.2) AS 17'ye kadar açar. Terzi ve Müze 1.1 binasıdır; bu akışta yoktur.

### 3.5 Takvim eşlemesi (profillere göre)

Blokların takvim gününe denk gelişi oyuncunun temposuna bağlıdır. Hiçbiri kural değildir.

| Profil | Günlük oyun | O1 biter | O3 biter (AS 11) | O4 biter (AS 14) | O7 biter (AS 17) |
|---|---|---|---|---|---|
| Aktif (plan eğrisi; `docs/24` §3.4) | 1. gün 4 saat, sonra 3 x 30 dk | 1. gün | 1. gün | 5. gün (3. gün AS 13) | 16. gün (7. gün AS 15, O5 sonu) |
| Gündelik (2 x 10 dk) | 20 dk | 3. gün | 12. gün | 30. gün | 78. gün |
| Yoğun (günde 3 saat) | 3 saat | 1. gün | 2. gün | 4. gün | 9. gün |
| 4–7 yaş (10 dk x 1–2) | 10–20 dk | 5.–8. gün | 20+ gün | 40+ gün | 100+ gün |

Not: plan §3.2 eğrisi "aktif" profil (~3 x 30 dk/gün) ve **kümülatif oynanan süre** ile tanımlıdır; ömürlük ilerleme kararıyla 1 gün AS 11, 3 gün AS 13, 7 gün AS 15'tir (eskiden 14 ve 17). Bu doküman `docs/24` §3.4 referans eğrisini esas alır; blokların AS sınırları ve içerikleri değişmemiştir, yalnızca takvim eşlemesi uzamıştır.

### 3.6 Ara veren oyuncu

| Durum | Ne olur |
|---|---|
| 3 gün girmedi | Hiçbir şey kaybolmaz; ada, envanter, dostluk yolu, taslaklar aynen durur |
| 30 gün girmedi | Aynı. Mevsim değiştiyse mevsim geçişi sahnelenir; kaçan mevsim seti Anı Dükkânı'nda |
| Blok ortasında bıraktı | Dönüşte tek görev balonu yarım projeyi gösterir (`docs/07` §3.7) |
| Bir sistemi hiç kullanmadı (ör. arazi boyama) | Sistem açık kalır; tanıtım ipucu bir kez daha, bir sonraki AS kutlamasında hatırlatılır; sonra susar |
| Hafta değişti | Öne çıkan tema değişir; eskisi tema rafında |
| Cihaz tarihi geri alındı | Öneri ve tüccar yenilenmez; başka etkisi yok |

### 3.7 Blok sonu doğal durak

Her AS artışında ve her proje bitişinde kısa durak oynar (`docs/06` §3.11). Blok sonlarında ek olarak:

| Öğe | İçerik |
|---|---|
| Ada Günlüğü karesi (1.1) | Genel bakış açısından otomatik kare (oyuncuya gösterilmeden) |
| Sıradaki hedef | Bir sonraki bloğun kapı silüeti (ör. Hayvan Köşesi kutusu) |
| Olmayanlar | "Yarın gel" çağrısı, geri sayım, giriş ödülü vaadi, teklif |

### 3.8 Okumayan oyuncu için güvenceler

| Sistem | Yazısız güvence |
|---|---|
| Araştırma | Dalların ucunda canlanan ikonlar; maliyet kavanoz resmi |
| Arazi | Doku render'ları; basamak ikonları |
| Dostluk yolu | 5 yuvalı resimli şerit |
| Plan | Küçük resim + amblem |
| Pazar | İki kefeli resim; nokta ve kavanoz |
| Örnek adalar | Diorama rafı |
| Uzmanlaşma | İki hayalet silüet + tarif render'ları |
| Bölge | Boyama + amblem + müzik değişimi |
| Tema | İki piktogramlı kart |
| Günlük (1.1) | Fotoğraf şeridi + sürgü |
| Plan kodu, dışa aktarma | Ebeveyn kapısı ardında (bilinçli olarak yazılı) |

## 4. Veri

Blok numarası saklanmaz; AS'den türetilir. Açılım takvimi içerik verisidir (şema `docs/47`):

```json
{
  "id": "progression.unlock.schedule_01",
  "ver": 1,
  "entries": [
    { "as": 8, "unlock": "ui.tab.world", "intro": "intro.world_tab_01" },
    { "as": 9, "unlock": "bld.nature.pier_01", "intro": "intro.pier_01" },
    { "as": 9, "unlock": "tool.terrain.paint_01", "intro": "intro.terrain_paint_01" },
    { "as": 14, "unlock": "tool.terrain.height_01", "intro": "intro.terrain_height_01" },
    { "as": 17, "unlock": "bld.community.square_01", "intro": "intro.weekly_theme_01" }
  ],
  "journeyBlocks": [
    { "id": "O1", "asFrom": 1, "asTo": 7 },
    { "id": "O2", "asFrom": 7, "asTo": 10 },
    { "id": "O3", "asFrom": 10, "asTo": 11 },
    { "id": "O4", "asFrom": 11, "asTo": 14 },
    { "id": "O5", "asFrom": 14, "asTo": 15 },
    { "id": "O6", "asFrom": 15, "asTo": 16 },
    { "id": "O7", "asFrom": 16, "asTo": 17 }
  ]
}
```

Sistem tanıtımı (aynı `TutorialStep` şeması; `docs/61` §4):

```json
{
  "id": "intro.terrain_height_01",
  "startWhen": { "type": "as", "gte": 14 },
  "doneWhen": { "type": "command_count", "command": "terrain_set_height", "gte": 1 },
  "reveals": ["tool.terrain.height"],
  "hints": [
    { "afterIdleSec": 0, "kind": "icon_self_demo", "target": "tool.terrain.height" },
    { "afterIdleSec": 6, "kind": "ghost_finger", "gesture": "tap", "target": "terrain_cell_near_character" }
  ],
  "remindOnceAtNextAsUp": true,
  "skippable": true
}
```

Oyuncu durumu:

```json
{
  "intros": {
    "intro.world_tab_01": "done",
    "intro.terrain_paint_01": "skipped",
    "intro.terrain_height_01": "active"
  },
  "friendship": { "pet.cat.tabby_01": { "progress": 3, "of": 5 } },
  "lastSeenMaxDate": "2026-10-04"
}
```

`friendship.progress` yalnızca artar; tarih veya art arda gün bilgisi tutulmaz.

## 5. Hata durumları

| Durum | Neden | Önleme | Tespit | Kurtarma |
|---|---|---|---|---|
| Tek oturumda O1–O4 tüketilir | Zamanlayıcı yok | Emek ve eşik frenleri; blok başına en fazla 3 yeni sistem | Simülatör "erken tüketim" alarmı | Eşik ve maliyet ayarı |
| Blok ortasında öğütme duvarı | CP hızı düşer | Çoğul CP kaynakları | Açılım aralığı > 15 dk | CP değeri ve havuz ayarı |
| Aynı anda çok sistem açılır | AS artışı iki eşik atlar | Tanıtım kuyruğu; tanıtımlar arası >= 5 dk | UI testi | Fazla tanıtımlar sıraya girer |
| Dostluk yolu "art arda" sanılır | Resim belirsiz | Yuvalar asla boşalmaz; sayaç toplamdır | T-A ve T-B gözlemi | Yuva animasyonu güçlendirilir |
| Plan yeniden kurulurken özel parça malzemesi yok | Depo boş | Eksikler resimli; "nereden bulunur" | Yetersiz kaynak sonucu | Kamera kaynağa gider; plan taslak olarak bekler |
| Yükseklik düzenleme binanın altını bozar | Bina ayak izi düz zemin ister | Doğrulayıcı: bina altındaki hücre değiştirilemez; "düzle" önerisi | Geçersiz komut | Tek dokunuş düzeltme |
| Yükseklik NPC yolunu keser | Komşu fark > 1 | WARNING durumu; rampa önerisi | Yol bulma kirli bölge | Rampa öner |
| Pazar'da yanlışlıkla her şeyi satma | Çocuk dokunuşu | Satış 1–5'lik adımlarla; geri al; toplu satış onay ister | — | Geri al |
| Örnek ada eksik içerikle açılır | Sürüm farkı | Derlemede doğrulama | CI | Remap |
| Uzmanlaşma seçimi pişmanlığı | Geri dönülmez sanılır | "Sonra değiştirilebilir" piktogramı; Sikke karşılığı değişim | Oynatma testi | — |
| Bölge etiketi performans baskısı yaratır | Oyuncu rozet için doldurur | Bölge bonusu yok; rozet yalnızca çeşit ister (`docs/63`) | — | — |
| Haftalık tema "kaçtı" sanılır | Hafta değişti | Tema rafı | Oynatma testi | — |
| Günlük boş görünür (1.1) | Oyuncu "Vay!" anlarını hep atladı | Atlanan anda da kare alınır; blok sonu otomatik kareleri | Kare sayısı < 6 | Günlük bölümü yine açılır; eksik kareler güncel ada görüntüsünden üretilmez (dürüstlük) |
| Dünya sekmesi boş hissi | Çevrim içi beklentisi | Örnek adalar + tema + plan kodu | T-D çıkış sorusu | Örnek ada sayısı artırılır |
| Çocuk plan kodu kapısında takılır | Yazılı kapı | Kart ve plan cihazda zaten saklı | — | Ebeveynle |
| 1.5'e geçişte açılım takvimi değişir | Çevrim içi sistemler eklenir | Çevrim içi özellikler AS'ye değil ebeveyn onayına bağlı | — | — |

## 6. Test ve kabul ölçütleri

- **Simülatör:** aktif profil O5'i (AS 15) 13 saat (7. gün) +-%15, O7'yi (AS 17) ~26 saat +-%20 kümülatif oyunda bitirir; gündelik profil hiçbir blokta "48 saat ilerleme yok" alarmı üretmez.
- **Takvimsizlik:** kayıtta ve içerikte art arda gün, seri veya son giriş tarihine bağlı ödül alanı yok (şema taraması). `friendship.progress` yalnızca artar (özellik tabanlı test).
- **Yokluk:** O3 ortasında 30 gün atlayan bot, dönüşte aynı durumdan sürer; dostluk yolu, taslak, plan rafı bayt-eşit.
- **Açılım takvimi:** §3.4'teki her satır için bot, belirtilen AS'de sistemin açık olduğunu ve bir alt AS'de kapalı olduğunu doğrular.
- **Tanıtım kalıbı:** her `intro.*` için ipucu merdiveni, atlama ve "hiç dokunulmazsa sessizce açık kalır" senaryosu.
- **Blok başına yeni sistem:** her blokta tanıtılan sistem sayısı <= 3 (takvim verisinden otomatik sayım; O2 için araştırmayla gelenler oyuncu seçimine bağlı olduğundan ayrı sayılır).
- **Metinsiz:** O2–O7 sistemlerinin ilk kullanımı `empty` dil paketinde bot ve T-B testiyle tamamlanır (ebeveyn kapısı ardındakiler hariç).
- **Yarım proje:** her blok sonunda botun durumunda en az 1 yarım proje adayı bulunur (`docs/07` §3.3.2).
- **Çevrimdışı:** O1–O7 boyunca ağ çağrısı 0 (uçak modu testi).
- **Oynatma testi (beta):** 3. oturuma dönen oyuncuların >= %60'ı; dönenlerden >= %80'i açılıştan 30 sn içinde bir işe yönelir.

## 7. Bağımlılıklar

| Dayandığı | Neden |
|---|---|
| `docs/61` | O1 ve ipucu merdiveni |
| `docs/06`, `docs/07` | Döngüler, yarım proje, dönüş akışı |
| `docs/09`, `docs/10`, `docs/11` | Parsel, bina AS şartları, yükseltme ve uzmanlaşma |
| `docs/14` | Editör kademeleri, plan |
| `docs/17` | Arazi boyama ve yükseklik |
| `docs/21` | Dostluk yolları |
| `docs/24` | Pazar, simülatör profilleri |
| `docs/26` | Defter, keşif sayfaları |
| `docs/28` | Haftalık tema, mevsim |
| `docs/29`, `docs/30` | Örnek adalar, plan kodu; 1.5+ arkadaş ve ziyaret |
| `docs/63` | Ada Günlüğü, bölge rozetleri |
| `docs/02` | "Vay!" anları |
| `docs/10`, `docs/65` | 1.0 bina listesi; araştırma ağacı |

## 8. Yeni sabitler (öneri)

AS şartları `docs/10`, `docs/11`, `docs/14` ile; süreler ekonomi simülatörüyle doğrulanacaktır.

| Ad | Değer | Açıklama |
|---|---|---|
| Oturum blokları | O1–O7; AS sınırları 7, 10, 11, 14, 15, 16, 17 | Plan G1–G7 ve §3.2 eğrisinden türetildi |
| Kümülatif süre hedefleri | 1, 3, 4, 10, 13, 19, 26 saat | Blok sonları (`docs/24` §3.4; ömürlük eğri) |
| Plan eğrisi yorumu | "aktif" profil, kümülatif süre; "1 gün" = 4 saat (AS 11), "3 gün" = 7 saat (AS 13), "7 gün" = 13 saat (AS 15) | `docs/24` §3.4 |
| Blok sonu parsel sayıları | 6, 8, 9, 12, 12, 13, 14 | Plan: 1 saat 6, 1 gün 9, 7 gün 12 (`docs/09` §3.4) |
| `journey.new_systems_per_block_max` | 3 | Tanıtım yoğunluğu |
| `intro.min_gap_play_min` | 5 | İki sistem tanıtımı arası oynanan süre |
| `intro.remind_once` | Bir sonraki AS kutlamasında tek hatırlatma | Kullanılmayan sistem için |
| Açılım AS değerleri | §3.4 tablosu | Bina AS'leri `docs/10`, seviyeler `docs/11`; diğerleri öneri |
| `journal.visible_as` | 17 | 1.1 (IL10): Günlük bölümünün Defter'de belirdiği seviye |
| Dostluk yolu örneği | Kedi: toplam 5 balık | Plan örneği; diğer yollar `docs/21` |
| 1.0 bina kümesi | 16 bina (§3.4) | G0'da kapatıldı: `docs/10` §3.2 listesi |
| İçe aktarma kapısı | Plan kodu içe aktarma ebeveyn kapısı ardında | Plan §5.4 "dışa/içe aktarma" ifadesinden; §5.3 "plan kodu içe/dışa aktarma Dünya sekmesinde" ile birlikte okunur |
| `lastSeenMaxDate` | Son görülen en ileri cihaz tarihi | Tarih geri alma koruması |
| Beta ölçütü | 3. oturuma dönüş >= %60; dönenlerin >= %80'i 30 sn içinde işe yönelir | İzleme ölçütü |
