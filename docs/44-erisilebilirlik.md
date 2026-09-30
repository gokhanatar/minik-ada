# 44 — Erişilebilirlik

> Kapsam: 1.0 — metinsiz oynanabilirlik (K18), görme/motor/işitme/bilişsel erişilebilirlik ayarlarının tamamı, menülerde ekran okuyucu etiketleri, sistem ayarlarıyla uyum. 1.1–1.2 — erişilebilirlik beyanı, ekran okuyucu test listesinin genişletilmesi, "her şeyi yeniden açıkla" öğretici tekrarı. 1.5+ — çevrim içi yüzeylerin aynı kurallara uyması. Gelecek — harici klavye/fare/anahtar (switch) ve oyun kolu desteği.

## 1. Amaç ve ilkeler

Bu oyunda erişilebilirlik bir "ek ayarlar sayfası" değildir; hedef kitlenin en büyük dilimi (4–6 yaş) okuyamaz, ince motor becerisi gelişmemiştir ve dikkat süresi kısadır. Bu yüzden varsayılan tasarımın kendisi erişilebilir olmak zorundadır.

1. **Varsayılan herkes içindir.** Çocuğun ihtiyacı olan kolaylık bir ayarın arkasında olamaz (ayarlar ebeveyn kapısının arkasındadır). Ayarlar yalnız varsayılanı kişiye göre inceltir.
2. **Hiçbir bilgi tek kanaldan verilmez.** Her durum en az iki kanalla anlatılır: şekil + renk, hareket + ses, ses + titreşim. Yalnız renk, yalnız ses, yalnız yazı yasak.
3. **Yazı ikincildir.** Oyunun tamamı yazısız oynanır (K18); yazı etiket olarak yardım eder.
4. **Hata bedelsizdir.** Her şey geri alınır; yanlış dokunuşun cezası, süre baskısı, başarısızlık ekranı yoktur (K15, plan §5.4).
5. **Her iki parmak jestinin tek parmak karşılığı vardır.** Hiçbir işlev yalnız çok parmakla, yalnız basılı tutmayla veya yalnız sürüklemeyle yapılabilir olamaz.
6. **Sistem tercihlerine saygı.** Cihazın yazı boyutu, azaltılmış hareket, yüksek karşıtlık ve koyu mod tercihleri ilk açılışta okunur ve varsayılan olur.
7. **Ölçülebilirlik.** Her kural bir otomatik testle veya çocuk oynatma testi ölçütüyle sınanır (§6).

## 2. Kararlar

| Karar | Bu dokümandaki sonucu |
|---|---|
| K18 Metinsiz oynanabilirlik | `empty` dil paketiyle ilk 60 dakika ve tüm temel akışlar tamamlanır (§3.1) |
| K19 İkon kuralı | anlam ikonla taşınır; ikon kalite kapıları (`docs/35` §3.13) erişilebilirlik kapısıdır |
| K14 Hedef 4+ | çekirdek düğmeler 64 dp, tek parmak alternatifleri, ebeveyn kapısı |
| K15 Zamanlayıcı yok | süre baskısı, sayaç, zamanlı jest yok; erişilebilirlikte "süre uzatma" ayarına gerek kalmaz |
| K2 Dikey yön | tek elle tam oynanabilirlik; sol/sağ el düzeni |
| K17 i18n | metin ölçeği, `a11y.*` anahtarları, RTL (`docs/45`) |
| Plan §5.3 | ölçeklenebilir UI/metin, renk körü güvenli durum ikonları, yüksek karşıtlık, azaltılmış hareket/efekt, titreşim ayarı, ayrı ses kaydırıcıları, ekran okuyucu etiketleri (menüler), basılı tutma yerine dokun-aç |
| Plan §5.4 | okumadan oynanabilirlik kurallarının tamamı |

## 3. Kurallar ve akışlar

### 3.1 Metinsiz oynanabilirlik

**Sınama ölçütü:** tüm metin anahtarları boş olan `empty` dil paketinde (sesli yönlendirme de kapalı) ilk 60 dakika botu ve insan testi tamamlanır. Yazıya bağımlı kalan her ekran hatadır.

**Ekran türü başına kural:**

| Ekran / öğe | Yazısız anlatım |
|---|---|
| Düğme | özgün ikon (`docs/35` sözlük); dokununca eylemi canlandırır; basılı tutunca büyütülmüş döngü + (açıksa) sesle adı |
| Öğretici adımı | parmak hayaleti (`icon.gest.*`) + karakterin hareketi bizzat yapması + hedef nesnenin ipucu animasyonu (hafif zıplama, ışıma). Cümle yok. Her adım atlanabilir; hiçbir adım ekranı 3 sn'den uzun kilitlemez (plan §3.16) |
| Görev balonu | hedefin resmi (nesne render'ı veya eylem ikonu) + ilerleme halkası; dokununca kamera hedefe gider |
| NPC isteği | konuşma balonunda istenen nesnenin render'ı + adet noktaları + ok + ödül resmi; NPC mırıltı diliyle konuşur (`docs/34`) |
| Maliyet / gereksinim | gereken malzemeler resim olarak dizilir: eldeki **dolu ve parlak**, eksik **soluk kesik kontur** (`icon.st.missing`). Eksiğe dokununca kamera bulunduğu yere gider (`icon.st.path_to_source`). Yeterliyse onay düğmesi zıplar, değilse uyur |
| Miktar | 1–5: nokta/parça dizisi. 6+: dolan kavanoz/çubuk (doluluk oranı). Rakam küçük ikincil bilgi olarak durur ama anlam için gerekmez |
| Karşılaştırma (önce/sonra) | yükseltme önizlemesinde yeni siluet hayalet olarak binanın üstünde (plan §3.4); yan yana iki resim + ok |
| Kilitli öğe | silüet + `icon.st.locked`; dokununca açan şeyin resmi (bina, araştırma, Ada Seviyesi bayrağı + nokta dizisi) |
| Geçersiz yerleşim | renk + zemin deseni + animasyonlu piktogram + ses + titreşim (5 kanal; `docs/35` §3.12, `docs/34` §3.7) + tek dokunuş düzeltme düğmesi |
| Katalog | kategori = resim; süzgeç = renk daireleri + boyut siluetleri; "son kullanılan" ve "favori" rafları en üstte; arama kutusu ikincil |
| Adlandırma | 3 piktogramlık **amblem** seçici (deniz + kule + yıldız gibi); yazı isteğe bağlı. Amblem plaka, defter ve paylaşım kartında adın yerine geçer |
| Kademe seçimi (Kolay/Serbest/Usta) | üç resimli kart (`icon.tier.*`), her biri dokununca kısa gösteri oynatır |
| Onay / iptal | renk + şekil + hareket + konum (`docs/35` §3.10) |
| Hata / uyarı | durum piktogramı (`icon.st.*`) + yumuşak "olmadı" tınısı; "yanlış" sesi, kırmızı çarpı dolu ekran, başarısızlık ekranı yok |
| Bekleme | yok (K15). Yükleme anında `icon.st.loading` (dizilen bloklar); sayaç ve yüzde metni yok |
| Ayarlar, mağaza, dışa paylaşım, dışa/içe aktarma, dış bağlantı | **bilinçli olarak yazılı** ve ebeveyn kapısı arkasında; metinsiz ölçütün dışındadır ama ikon + etiket birlikte verilir |

**"Etiketleri göster" ayarı:** varsayılan açık. Kapalıyken etiket alanı düzenden çıkarılmaz; ikon yeri değişmez (motor hafızası bozulmaz). `empty` pakette etiket satırı 0 yükseklikle çöker ve düzen yine eksiksizdir.

**Sesli yönlendirme:** kısa kayıtlı ses; dil paketinin parçası (`docs/45`), davranış kuralları `docs/34` §3.9. Varsayılan açık (öneri; §8). Kapalıyken de her şey anlaşılır olmalıdır: metinsiz test ses kapalı koşulur.

**Yasaklar:** harf/rakam içeren ikon; yalnız metinle ayrışan iki seçenek; metin okunmadan geçilemeyen onay penceresi (çocuk arayüzünde); "devam etmek için oku" türü içerik.

### 3.2 Ayarlar tablosu

Tüm ayarlar `Player.settings.accessibility` altında saklanır (§4). Ayarlar ekranı ebeveyn kapısı arkasındadır (plan §5.4); **hızlı erişim** sütunu "evet" olanlar profil menüsünde kapısız, ikonla açılır (zararsız, çocuğun kendi rahatı için).

| Ayar | Değerler | Varsayılan | Hızlı erişim | Etki |
|---|---|---|---|---|
| Metin ölçeği | %85, %100, %115, %130, %150 | sistem yazı boyutundan eşlenir (yoksa %100) | hayır | tüm metin; düzen esner (`docs/45`) |
| Arayüz ölçeği | %100, %115, %130 | %100 (tablette %100) | hayır | ikon düğmeleri ve boşluklar; 64 dp çekirdek düğme 74 / 83 dp olur |
| Etiketleri göster | açık / kapalı | açık | hayır | ikon altı yazı |
| Yüksek karşıtlık | açık / kapalı | sistem tercihinden | hayır | §3.4 |
| Renk yardımı | kapalı / desenli | kapalı | hayır | durum renklerine desen ve kalın kontur (§3.4) |
| Azaltılmış hareket | açık / kapalı | sistem tercihinden | hayır | §3.7 |
| Azaltılmış efekt | açık / kapalı | kapalı (düşük profilde açık) | hayır | §3.7 |
| Titreşim | kapalı / hafif / tam | tam | evet | `docs/19` titreşim dili; "hafif" yalnız onay ve geçersiz |
| Ana ses | 0–100 | 100 | evet (aç/kapa) | `docs/34` |
| Müzik, ambiyans, arayüz, inşa, karakter, çevre, etkinlik | ayrı 0–100 kaydırıcı | `docs/34` §3.2 | müzik: evet (aç/kapa) | 7 veri yolu |
| Sesli yönlendirme | açık / kapalı | açık | evet | `docs/34` §3.9 |
| Tek kanal ses (mono) | açık / kapalı | kapalı | hayır | sol-sağ yerleşim kapatılır |
| El düzeni | sağ / sol | sağ | hayır | araç çubuğu, bağlamsal halkanın yoğun tarafı, onay konumu değil (o okuma yönüne bağlı) |
| Taşıma kipi | sürükle / dokun-al dokun-bırak | sürükle (Kolay Yapı'da ikisi birlikte etkin) | hayır | §3.5 |
| Basılı tutma süresi | 350 ms / 600 ms / 900 ms | 350 ms | hayır | uzun basış eşiği (plan §5.2 kural 4) |
| Dokunma toleransı | normal / geniş | normal (Kolay Yapı'da geniş) | hayır | sürükleme başlama eşiği 8 px -> 16 px; çift dokunma aralığı 300 -> 500 ms |
| Mıknatıs yarıçapı | normal / geniş | Kolay Yapı'da geniş | hayır | soket mıknatısı 12 px -> 24 px ekran yarıçapı |
| Kamera ataleti | açık / kapalı | açık (azaltılmış harekette kapalı) | hayır | `docs/18` |
| Kamera yardım düğmeleri | her zaman / kendiliğinden | her zaman | hayır | yakınlaş, uzaklaş, çevir düğmeleri HUD'da (§3.5) |
| Yanıp sönme sınırı | her zaman açık (ayar değil) | — | — | §3.8 |
| Nazik mola önerisi | açık / kapalı | Çocuk Modunda açık (1.1) | hayır | plan §13 madde 20 |

Ayar değişikliği anında uygulanır, yeniden başlatma yok. Sistem tercihi sonradan değişirse oyuncunun elle verdiği karar korunur (ayar "sistem" durumunda kalmışsa yeni tercih izlenir).

### 3.3 Görme: ölçek ve düzen

- Düzen esnektir: sabit genişlikli metin kutusu yok; en küçük hedef ekran 320 x 568 dp; metin ölçeği %150 ve arayüz ölçeği %130 birlikte taşma üretmez (Playwright yerleşim taraması; `docs/45` §6).
- %130 ve üzerinde ikon altı etiket 2 satıra çıkabilir; alt düğme çubuğu 4 düğmeyi korur (taşma yerine etiket küçülür, alt sınır rolün %85'i).
- En küçük yazı boyutu: gövde 16 sp, etiket 13 sp (Latin, %100). %85 ölçekte etiket 11 sp'nin altına inmez.
- Dokunma hedefi: en az 48 x 48 dp, aralarında >= 8 dp; çekirdek düğmeler 64 dp (plan §5.2, §5.4). Görünen ikon küçük olsa da dokunma alanı bu ölçülerdedir.
- 3B dünyada seçilebilir nesnenin ekran izdüşümü 40 dp'nin altındaysa dokunma alanı 40 dp'ye genişletilir; üst üste gelen adaylarda seçim döngüsü (dokun-dokun; plan §13 madde 29).
- Güvenli alan: çentik, Dynamic Island, ana ekran çubuğu için `env(safe-area-inset-*)`; hiçbir dokunma hedefi güvenli alan dışında kalmaz.
- Sistem koyu modu: arayüz "gece kağıdı" temasına geçer (`docs/35` §3.15); dünya etkilenmez.

### 3.4 Görme: karşıtlık ve renk

| Kural | Eşik | Nerede denetlenir |
|---|---|---|
| Gövde metni / zemin | >= 4.5:1 | tasarım belirteçleri testi |
| Büyük metin (>= 22 sp) ve ikon ana kütlesi / zemin | >= 3:1 | ikon kapısı Q5 |
| Etkileşimli öğe sınırı / zemin | >= 3:1 (yüksek karşıtlıkta 4.5:1) | tasarım belirteçleri testi |
| Yerleştirme hayaleti / dünya (4 gün evresi) | >= 3:1 | referans sahne render'ı |
| Durum renk çiftleri (yeşil/sarı/kırmızı/mor) | renk körü simülasyonunda CIEDE2000 >= 20 | ikon kapısı Q4 |
| Gece oynanabilirliği | en koyu nesne pikseli >= sRGB 40 | `docs/35` S21 |

**Renge bağımlı olmama:** dört yerleşim durumu grubu renksiz de ayrışır: zemin deseni (düz ışıma / noktalı / taralı / kesik çizgi), piktogram hareketi (oturma / yaklaşıp uzaklaşma / çarpıp sekme / süzülme), ses ve titreşim. Envanterdeki "eksik" durumu renk değil kontur + dolgu yokluğuyla anlatılır.

**Yüksek karşıtlık kipi:** yazı ve ikon çizgisi koyulaşır (`#2B2320`), düğmelere 2 dp kenar, ikon çizgisi 4 -> 5 birim, soluk/devre dışı durum opaklık yerine taralı desenle gösterilir, alt sayfa arkasındaki dünya %40 karartılır, hayalet nesnelere 2 px koyu dış kontur eklenir, seçim halkası kalınlaşır (3 -> 5 px).

**Renk yardımı (desenli):** dört durum rengine sabit desen bindirilir (yeşil düz, sarı nokta, kırmızı çapraz tarama, mor dikey kesik). Renk seçicide her rengin yanında ton adı ikonu yerine **konum** sabittir (palet ızgarası hep aynı sırada) ve seçili renk kalın halka + büyüme ile gösterilir; son kullanılan renkler şeridi vardır. Renk körü oyuncu için renk adı etiketi ("Mercan 2") etiketler açıkken görünür.

### 3.5 Motor: tek parmak ve alternatifler

Her jestin düğme veya tek parmak karşılığı (plan §5.4):

| Jest | Karşılığı | Nerede |
|---|---|---|
| Çimdik (yakınlaş/uzaklaş) | `icon.cam.zoom_in`, `icon.cam.zoom_out` düğmeleri (basılı tutunca sürekli) | HUD kamera kümesi |
| İki parmak burma (yaw) | `icon.cam.turn` sol/sağ düğmeleri (her dokunuş 45°) | HUD kamera kümesi |
| İki parmak dikey (eğim) | `icon.cam.tilt` düğmesi: 3 ön ayar arasında döner (alçak / varsayılan / kuşbakışı) | HUD kamera kümesi |
| Tek parmak sürükleyerek kaydırma | ekran kenarı ok düğmeleri yok; yerine: haritada bir yere çift dokun -> kamera oraya gider; genel bakış düğmesi; görev balonuna dokun -> hedefe git | dünya |
| Nesne sürükleme | **dokun-al, dokun-bırak**: nesneye dokun (seçilir, "elde" durumu: nesne hafif yükselir), hedef hücreye dokun (oraya gider), onay. İsteğe göre nudge okları (1 adım) | yerleştirme ve editör |
| Uzun basış (hızlı al-taşı, ipucu) | seçili nesnenin bağlamsal halkasında `icon.edit.move`; ipucu için `icon.act.what_is_this` kipi: önce ona, sonra öğrenilecek düğmeye dokun | her yerde |
| Çift dokunma (odakla) | bağlamsal halkada `icon.cam.focus` | seçili nesne |
| Kement (çoklu seçim) | `icon.edit.add_select` kipi: nesnelere tek tek dokunarak ekle | editör |
| Döndürme tutamacını sürükleme | `icon.edit.rotate`: her dokunuş bir adım (90°; Serbest kademede seçili açı adımı) | halka |
| Yükseklik tutamacı | `icon.edit.height`: yukarı/aşağı adım düğmeleri | halka |
| Ölçek tutamacı | artı/eksi adım düğmeleri (0.25 adım; K8) | halka |
| Kaydırıcı sürükleme | kaydırıcı rayına dokunma + uçlarda adım düğmeleri | ayarlar, foto modu |
| Alt sayfayı sürükleyerek açma/kapama | tutamaca dokun = yarım/tam/kapalı arasında döner; `icon.nav.close` | tüm alt sayfalar |
| Çizgi-sürükle (çit/yol) | başlangıç hücresine dokun, bitiş hücresine dokun | yerleştirme |
| Resim Tahtası çizimi | dokunarak hücre boyama (sürüklemeden), damga ve doldurma araçları | Resim Tahtası |

Ek motor kuralları:
- Seçmeden taşıma yok (plan §5.2 kural 1): kazara sürükleme kamerayı oynatır, nesneyi değil.
- Sürüklenen nesne parmağın 48 px üstünde gösterilir; "dokun-al" kipinde nesne hedef hücrenin üstünde, parmak altında kalmadan gösterilir.
- Zamanlı girdi yok: çift dokunma ve uzun basış dışında süreye bağlı jest yoktur; ikisinin de düğme karşılığı vardır ve eşikleri ayarlanır (§3.2).
- Titreyen el / istemsiz dokunuş: "geniş" dokunma toleransında 40 ms'den kısa temaslar yok sayılır; aynı düğmeye 250 ms içinde ikinci dokunuş tek sayılır (çift satın alma, çift silme önlenir). Yıkıcı eylemler zaten onay ister ve geri alınır (plan §4.10).
- Tek el: tüm araçlar ekranın alt %45'inde başparmak yayında; en üstteki geri al/yinele düğmeleri "tek el kipinde" alt araç çubuğuna iner (plan §13 madde 34). Sol el düzeninde araç çubuğu ve halkanın yoğun tarafı aynalanır.
- Tablet: yatayda yan panel (1.1; plan §13 madde 43); dokunma hedefleri aynı dp ölçüleri.
- Mini oyunlar (balık, ritim; plan §12): hız baskısı yok; ritim oyununda kaçan vuruşun cezası yok, "izle" kipi vardır; her mini oyun atlanabilir ve ödülü etkinlik animasyonuyla da alınır.

### 3.6 İşitme: her sesin görsel karşılığı

Oyun sessiz (ana ses 0) eksiksiz oynanır. Ses yalnız destekleyen kanaldır.

| Ses olayı | Görsel karşılık | Titreşim |
|---|---|---|
| Yerleştirme onayı ("pıt") | nesne ezilip oturur, taban halkası | kısa tek vuruş |
| Soket yakalaması | soket noktası parlar, parça 1 kare çekilir | çok kısa tık |
| Geçersiz yerleşim | renk + desen + piktogram | durum başına desen (`docs/34` §3.7) |
| Kaynak toplama | kaynak ikonu HUD'a uçar, sayaç kavanozu dolar | kısa tık |
| Seviye atlama, görev bitişi | konfeti, bayrak animasyonu, balon | uzun yumuşak |
| NPC konuşuyor (mırıltı) | konuşma balonu + ağız/gövde hareketi; balon resimlidir | yok |
| NPC isteği var | NPC üstünde resimli balon + HUD görev balonu | yok |
| Nadir keşif yakında (ses ipucu) | ekran kenarında yön gösteren yumuşak ışıltı + keşif işareti piktogramı | hafif nabız |
| Hayvan sesi | hayvan üstünde küçük ses halkası (`arc`) animasyonu | yok |
| Sesli yönlendirme cümlesi | aynı anda parmak hayaleti ve hedef ışıması; etiketler açıksa cümlenin metni hedefin yanında 1 satır | yok |
| Müzik katmanı değişimi (gün batımı) | ışık ve LUT geçişi zaten görünür | yok |
| "Olmadı" tınısı | piktogram + düğme sallanması | yatay çift kısa |
| Kayıt uyarısı | kalıcı HUD piktogramı `icon.st.save_warning` | tek uzun |

Kurallar: yalnız sesle verilen hiçbir oyun bilgisi yoktur (doğrulayıcı: her `sfx` olayının `visualCue` alanı dolu olmalı; `docs/34` §4). Ritim mini oyununda vuruşlar görsel olarak da gelir. Mono ayarı sol-sağ yerleşimi kapatır. Ani yüksek ses yok (sınırlayıcı; `docs/34` §3.10).

### 3.7 Azaltılmış hareket ve azaltılmış efekt

| Öğe | Varsayılan | Azaltılmış hareket | Azaltılmış efekt |
|---|---|---|---|
| Kamera ataleti | var | kapalı; bırakınca durur | — |
| Kamera geçişleri (odakla, hedefe git) | 0.4–0.8 sn yay | 150 ms çapraz geçiş / anında | — |
| Kamera sarsıntısı | yok (hiçbir kipte) | — | — |
| Squash & stretch (yerleştirme, düğme) | var | ölçek değişimi yok; opaklık/ışıma ile teyit | — |
| Kutudan çıkma kutlaması (2–4 sn) | tam | 0.5 sn yumuşak belirme | konfeti yok |
| İkon `act` animasyonu | hareketli | iki kare çapraz geçiş (`docs/35` §3.11) | — |
| Durum piktogramı döngüsü | sürekli | 2 kare, 1 sn aralıkla değişim | — |
| Parmak hayaleti | hareketli | başlangıç ve bitiş pozu dönüşümlü | — |
| Alt sayfa açılışı | kayar | belirir (150 ms) | — |
| Yaprak sallanması, su dalgası, kuş sürüsü | var | genlik %30, kuş sürüsü kapalı | su dalgası statik, yaprak statik |
| Gün evresi geçişi | 45 sn | aynı (yavaş olduğu için) | — |
| Parçacık (konfeti, toz, parıltı) | profil bütçesi | %50 | %0–25 (yalnız anlam taşıyanlar: toplama uçuşu) |
| Yağmur, kar | var | var | seyrek (%30) |
| Tilt-shift, vinyet | profil | — | kapalı |
| Gece ışık lekeleri | var | — | yarı sayıda |
| "Canlandır" davranışları (oyuncunun taktığı dön, sallan, zıpla, yanıp sön) | oynar | hız x 0.5; "yanıp sön" yumuşak geçişe döner | parçacık saçma kapalı |
| Paralaks, ekran kenarı ışıltısı | var | ışıltı statik | — |

Kural: anlam taşıyan hiçbir animasyon tamamen kaldırılmaz, **statik karşılığına** çevrilir (başlangıç + bitiş karesi). Azaltılmış efekt ayrıca performans kalite merdiveninin bir basamağıdır (`docs/37` §3.9); oyuncu elle açtıysa uyarlamalı kalite geri açamaz.

### 3.8 Işığa duyarlılık (fotosensitivite)

- Ekranın %10'undan büyük alanda saniyede 3'ten fazla parlaklık değişimi yok; tam ekran beyaz flaş yok (foto deklanşöründeki parlama: ekranın krem tonuna 80 ms, opaklık en çok %35).
- Hiçbir ikon veya piktogram 2 Hz'den hızlı yanıp sönmez (`docs/35` §3.11).
- Oyuncunun "Canlandır: yanıp sön" davranışı 1 Hz sabit hızdadır ve geçişi yumuşaktır (sert kare dalga değil); yan yana 8'den fazla yanıp sönen parça aynı fazda çalışır (titreşim alanı oluşmaz).
- Doygun kırmızı geniş alan yanıp sönmesi yok (işaret kırmızısı yalnız hayalet ve küçük piktogramda).
- Bu sınırlar ayar değildir; her zaman geçerlidir. Otomatik test: referans sahnelerde kare kare parlaklık farkı analizi.

### 3.9 Bilişsel erişilebilirlik ve 4–6 yaş

- HUD'da aynı anda tek görev balonu; yeni oyuncuda yalnız **Kur** ve **Ben** düğmeleri (plan §5.3). Yeni içerik rozetleri tek yerde toplanır.
- Kolay Yapı varsayılandır: 6 düğme, yalnız mıknatısla takma, otomatik destek; "yanlış" yapılamaz (plan §4.11).
- Tutarlılık: bir kavram her yerde aynı ikon (ikon sözlüğü), aynı konum (onay sağ altta, geri al sol üstte/tek elde altta), aynı ses.
- Sonuç anındadır (K15); hiçbir yerde sayaç/saat/yüzde metni yok.
- Hata dili: "olmadı" + ne yapılacağını gösteren animasyon + tek dokunuş düzeltme; suçlayan ifade, kırmızı uyarı ekranı, puan kaybı yok.
- Seçim yükü: bir seferde en çok 3 öneri (günlük öneri, uzmanlaşma 2 seçenek, İlham kartı 3'lü); katalogda "son kullanılan" ve "favori" rafları.
- Bellek yükü: yarım proje hatırlatıcısı oyun içinde (`icon.st.half_project`); görev hedefi her zaman balonda görünür; öğretici her adımı istenince yeniden gösterir (`icon.act.repeat_help`).
- Geri dönüşlülük: geniş geri al (oturumda 100, editörde 200 adım; "sınırsız" değil), Geri Dönüşüm Kutusu, otomatik taslak (plan §4.10). Çocuk "bozarım" korkusu olmadan dener.
- Oturum sonu doğal durak; "devam etmelisin" baskısı, seri, kaçan ödül yok (plan §13 madde 19).
- Okuyabilen çocuk ve yetişkin için etiketler kısa, somut, günlük dille (`docs/45` `ui.icon.*` <= 14 grafem).

### 3.10 Ekran okuyucu ve yardımcı teknoloji

Kapsam (1.0, plan §5.3): **menüler**. 3B dünya içi etkileşim ekran okuyucuyla tam oynanabilir değildir; bu dürüst bir sınırdır ve erişilebilirlik beyanında (1.1) yazılır.

| Alan | Kural |
|---|---|
| UI katmanı | Svelte/DOM; gerçek `button`, `input`, `dialog` öğeleri. Yalnız ikon taşıyan her düğmenin `aria-label` değeri `a11y.*` veya `ui.icon.*` anahtarından gelir (metin koda gömülmez; `docs/45`) |
| Odak | alt sayfa ve diyalog açılınca odak içine taşınır, kapanınca açan düğmeye döner; odak tuzağı diyalog içinde; odak sırası görsel sırayla aynı |
| Durum bildirimi | kaynak kazanımı, seviye atlama, hata: `aria-live="polite"` bölgesine kısa metin; aynı ileti 2 sn içinde yinelenmez |
| Anahtar ve kaydırıcı | `role="switch"`, `aria-checked`; kaydırıcıda `aria-valuenow/min/max` ve adım düğmeleri |
| Süs öğeleri | animasyonlu ikonun iç SVG düğümleri `aria-hidden`; yalnız düğme etiketi okunur |
| 3B tuval | `role="img"` + özet etiketi (ada adı, Ada Seviyesi); tuval odak sırasında tek durak. Seçili nesne değişince canlı bölgeye nesne adı ve durumu okunur |
| Ebeveyn alanı | tamamen okunabilir ve gezilebilir: ayarlar, mağaza, yedek, veri silme. Ebeveyn kapısı sorusu ekran okuyucuyla çözülebilir (aritmetik soru metin olarak okunur; yalnız görsel bulmaca değildir) |
| Katalog | sanallaştırılmış listede `aria-setsize` / `aria-posinset`; her öğe adı + sahiplik durumu okunur |
| Dil ve yön | kök öğede `lang` ve `dir` dil paketinden |
| `empty` paket | etiketler boş olacağından ekran okuyucu testi `tr` paketinde koşulur; `empty` yalnız görsel metinsizlik testidir |

Harici klavye/fare/anahtar (switch) ve oyun kolu: 1.0 kapsamı dışında (plan §13 madde 44, gelecek). Hazırlık olarak UI katmanında odaklanabilir gerçek öğeler ve görünür odak halkası (3 px `ui.accent`, karşıtlık >= 3:1) şimdiden vardır.

### 3.11 Ebeveyn kapısı ve Çocuk Modu erişilebilirliği

- Ebeveyn kapısı bilinçli olarak yazılıdır (çocuk geçememeli). Yetişkin için erişilebilir olmalıdır: soru metni metin ölçeğine uyar, ekran okuyucuyla okunur, süre sınırı yoktur, yanlış yanıtta ceza yok (yeni soru).
- Kapı arkasındaki her ekranda ikon + etiket birlikte; yalnız ikonla bırakılmış ebeveyn ayarı yoktur.
- Satın alma akışında mağazanın kendi erişilebilir pencereleri kullanılır; bizim katman yalnız ürün içeriğini resim + metin listeler (`docs/25`).
- Hızlı erişim ayarları (ses, müzik, titreşim, sesli yönlendirme) kapısızdır: çocuk kendi rahatı için kapatabilir; hiçbiri veri, para veya dış bağlantı içermez.

### 3.12 Sistem tercihleriyle eşleme

İlk açılışta okunur; oyuncu değiştirmediği sürece sistemdeki değişiklik izlenir.

| Sistem tercihi | Kaynak | Oyun ayarı |
|---|---|---|
| Yazı boyutu (Dynamic Type / yazı tipi ölçeği) | platform eklentisi `DeviceInfo.fontScale` | metin ölçeği: en yakın basamak (%85–%150) |
| Hareketi azalt | `prefers-reduced-motion` | azaltılmış hareket |
| Karşıtlığı artır | `prefers-contrast: more` | yüksek karşıtlık |
| Koyu mod | `prefers-color-scheme` | arayüz teması |
| Düşük güç kipi | platform eklentisi | azaltılmış efekt önerisi + 30 fps (`docs/37`) |
| Tek kanal ses | platform (varsa) | mono |
| Ekran okuyucu etkin | platform eklentisi `DeviceInfo.screenReader` | kamera yardım düğmeleri her zaman; otomatik kapanan bildirim şeritleri kalıcı olur; basılı tutma jestleri yerine düğmeler öne çıkar |
| Sessiz anahtar (iOS) | ses oturumu kategorisi | sesler susar; oyun görsel kanallarla eksiksiz (`docs/34` §3.11) |

## 4. Veri

Şema `docs/47` (`Player.settings`). Örnek:

```json
{
  "accessibility": {
    "textScale": 1.15,
    "uiScale": 1.0,
    "showLabels": true,
    "highContrast": false,
    "colorAssist": "off",
    "reducedMotion": "system",
    "reducedEffects": false,
    "haptics": "full",
    "monoAudio": false,
    "voiceGuide": true,
    "handSide": "right",
    "carryMode": "drag",
    "longPressMs": 350,
    "touchTolerance": "normal",
    "magnetRadius": "auto",
    "cameraInertia": true,
    "cameraHelpButtons": "always",
    "userOverrides": ["textScale", "voiceGuide"]
  }
}
```

- `"system"` değeri: sistem tercihi izlenir. `userOverrides`: oyuncunun elle değiştirdiği alanlar (sistem değişse de korunur).
- Ayarlar kayıt dosyasının parçasıdır; dışa/içe aktarmada taşınır. Ayar değişimi komut olarak yazılır ama geri al geçmişine girmez.
- İçerik tarafı alanlar: her `sfx` olayında `visualCue` (zorunlu; `docs/34`), her ikon girdisinde `labelKey`, `voiceKey`, `a11yKey`; her durum piktogramında `pattern` (desenli renk yardımı için).

## 5. Hata durumları

| Durum | Neden | Önleme | Tespit | Kurtarma |
|---|---|---|---|---|
| Yazıya bağımlı ekran | yeni özellik ikonla anlatılmadı | tasarım kuralı §3.1, ikon sözlüğü zorunluluğu | metinsiz derleme botu + insan testi | özellik yayınlanmaz; ikon/animasyon eklenir |
| %150 metinde taşma | sabit ölçü | esnek düzen, `maxLen` | Playwright yerleşim taraması | otomatik küçültme, 2 satır |
| Yalnız renkle ayrışan durum | desen/şekil unutuldu | piktogram + desen zorunlu alanları | gri tonlama testi (Q4) | derleme kırılır |
| Tek parmak karşılığı olmayan işlev | yeni jest eklendi | jest tablosu (§3.5) doküman kapısı | "tek parmak botu": çok parmak ve sürükleme girdisi kapalıyken ilk 60 dk senaryosu | düğme karşılığı eklenir |
| Etiketsiz ikon düğmesi (ekran okuyucu) | `aria-label` eksik | bileşen tipi etiketi zorunlu kılar | otomatik erişilebilirlik taraması (axe) | derleme kırılır |
| Odak kayboldu | diyalog kapanınca odak iadesi yok | ortak diyalog bileşeni | Playwright odak testi | — |
| Azaltılmış harekette anlam kaybı | animasyon tamamen kapatıldı | statik karşılık zorunlu (`docs/35` Q8) | azaltılmış hareket kipinde metinsiz bot | iki kare karşılığı eklenir |
| Sistem tercihi okunamadı | eklenti/ortam sorgusu yok | yetenek denetimi | tanılama | varsayılan değerler; ayar elle açılır |
| Hızlı yanıp sönme | içerik veya oyuncu davranışı | sabit 1 Hz, faz eşleme | kare parlaklık analizi | davranış hızı kısılır |
| Dokunma hedefi küçük/çakışık | yoğun düzen | bileşen asgari ölçüleri | yerleşim taramasında hedef ölçümü | derleme kırılır |
| Sesle verilen ama görünmeyen bilgi | `visualCue` boş | şema zorunlu alanı | içerik doğrulayıcı | derleme kırılır |
| Çocuk ayarı yanlışlıkla kapattı (ses) | hızlı erişim | hızlı erişim yalnız zararsız ayarlar; aynı yerden geri açılır | — | ikon "kapalı" pozunda görünür kalır |

## 6. Test ve kabul ölçütleri

**Otomatik (CI):**
- Metinsiz derleme: `empty` paket + ses kapalı -> ilk 60 dk botu tamamlanır (plan §9).
- Tek parmak botu: çok parmak jestleri, sürükleme ve uzun basış devre dışıyken ilk 60 dk senaryosu yalnız dokunuşla tamamlanır.
- Yerleşim taraması: 6 ekran x 5 dil paketi x metin ölçeği %150 x arayüz ölçeği %130 -> 0 taşma; tüm dokunma hedefleri >= 48 dp, aralık >= 8 dp.
- Karşıtlık: tasarım belirteçlerinden hesaplanan tüm metin/ikon-zemin çiftleri §3.4 eşiklerinde; açık, koyu ve yüksek karşıtlık temalarında.
- İkon kapıları Q1–Q9 (`docs/35`), gri tonlama dahil.
- Azaltılmış hareket kipinde görsel regresyon: her animasyonlu ikon ve piktogramın statik karşılığı var.
- Yanıp sönme analizi: 20 referans sahnede kare parlaklık farkı sınırı.
- Ekran okuyucu taraması (axe): menü ekranlarında 0 kritik ihlal; her etkileşimli öğenin erişilebilir adı var.
- `sfx` olaylarının %100'ünde `visualCue` dolu.

**İnsan:**
- Çocuk oynatma testi (plan §9, §10.1): 4–6 yaş 5 çocuktan >= 4'ü metinsiz derlemede ilk binayı, kıyafet değişimini ve ilk Kolay Yapı yaratımını yardımsız tamamlar; takıldıkları her ikon ve jest kayda geçer. 7–10 yaş ayrı oturum.
- Ekran okuyucu el testi (VoiceOver, TalkBack): açılış, profil menüsü, ebeveyn kapısı, ayarlar, mağaza, yedek alma/geri yükleme, veri silme akışları baştan sona.
- Tek el testi: sağ ve sol el düzeninde, 6.7 inç telefonda, yalnız başparmakla ilk 30 dakika.
- Renk körü kontrol: üç simülasyonda yerleştirme durumlarını ayırt etme (5 yetişkin, 10 durum, hatasız).
- Ses kapalı test: ilk 60 dakika sessiz; kaçırılan bilgi 0.

**Hedef düzey:** menüler için WCAG 2.2 AA ölçütleri rehber alınır (karşıtlık, hedef boyutu, odak, yeniden akış, hareket tercihleri); 3B oyun alanı için bu dokümandaki kurallar geçerlidir.

## 7. Bağımlılıklar

- `docs/35` (ikon sözlüğü, kalite kapıları, piktogramlar, karşıtlık ve koyu tema), `docs/45` (metin ölçeği, `a11y.*` anahtarları, RTL), `docs/34` (ses veri yolları, sesli yönlendirme, `visualCue`).
- `docs/19` (jest durum makinesi, titreşim dili, dokunma hedefleri), `docs/18` (kamera sınırları, atalet).
- `docs/14`, `docs/15` (Kolay Yapı, doğrulayıcı durumları, düzeltme düğmeleri), `docs/36` (animasyon statik karşılıkları).
- `docs/37` (azaltılmış efekt ve kalite merdiveni), `docs/25`, `docs/42` (ebeveyn kapısı, satın alma), `docs/33` (Çocuk Modu).
- `docs/47` (`Player.settings` şeması), `docs/49`, `docs/50` (botlar, çocuk oynatma testi, kontrol listeleri), `docs/61` (ilk 60 dakika).

## 8. Yeni sabitler (öneri)

| Sabit | Değer | Not |
|---|---|---|
| Metin ölçeği basamakları | %85, %100, %115, %130, %150 | plan: %85–%150 aralığı |
| Arayüz ölçeği basamakları | %100, %115, %130 | plan yalnız "ölçeklenebilir UI" der |
| Hızlı erişim ayarları | ana ses, müzik, titreşim, sesli yönlendirme kapısız | plan ayarları ebeveyn alanına koyar; bu dört ayar için istisna önerisi |
| Sesli yönlendirme varsayılanı | açık | plan "isteğe bağlı" der; 4 yaş çocuk kendisi açamayacağı için açık öneriliyor |
| Basılı tutma süresi seçenekleri | 350 / 600 / 900 ms | 350 ms plan değeri |
| Geniş dokunma toleransı | sürükleme eşiği 16 px, çift dokunma aralığı 500 ms, 40 ms altı temas yok sayılır | normal: 8 px (plan) |
| Çift tetikleme koruması | aynı düğmeye 250 ms içinde ikinci dokunuş tek sayılır | |
| Geniş mıknatıs yarıçapı | 24 px (normal 12 px) | 12 px plan değeri |
| 3B nesne asgari dokunma alanı | 40 dp | |
| Kamera çevir düğmesi adımı | 45° | |
| Eğim ön ayarları | 3 (alçak / varsayılan / kuşbakışı) | açılar `docs/18` |
| Karşıtlık eşikleri | gövde 4.5:1, büyük metin ve ikon 3:1, hayalet 3:1 | |
| Yüksek karşıtlıkta dünya karartması | %40 | |
| Azaltılmış hareket geçişi | 150 ms çapraz geçiş; kutlama 0.5 sn | |
| Azaltılmış harekette doğa genliği | %30 | |
| Parçacık oranları | azaltılmış hareket %50, azaltılmış efekt %0–25 | |
| Yanıp sönme sınırları | ekranın %10'undan büyük alanda <= 3 değişim/sn; ikon <= 2 Hz; "yanıp sön" davranışı 1 Hz | |
| Deklanşör parlaması | 80 ms, opaklık <= %35 | |
| Odak halkası | 3 px `ui.accent` | |
| Canlı bölge yineleme aralığı | 2 sn | |
| En küçük yazı boyutu | etiket 11 sp (%85 ölçekte) | |
