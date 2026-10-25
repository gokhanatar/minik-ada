# MİNİK ADA (çalışma adı / kod adı: `minik`) — Ana Üretim Planı

Kaynak: `D:\opus55 deneme\yeni 98.txt` (111 bölümlük brif). Bu dosya **ana sistem planıdır**: kilitlenen kararlar, tüm sistemlerin tasarım iskeleti, teknik mimari, üretim hattı, fazlar ve kapılar. Onaydan sonraki ilk iş (Faz 0) bu planı 64 bölümlük tam üretim dokümanına (`docs/`) açmaktır; kod ancak Faz 1'de başlar.

---

## 0. Bağlam

- **İstek:** Sevimli, pastel, izometrik/diorama hissinde; oyuncunun kendi minik adasını kurduğu, karakterini özelleştirdiği, hazır parçalardan kendi nesnelerini ürettiği, reklamsız, yıllarca genişleyebilir bir mobil oyun. Brif "önce plan, kod yok" diyor.
- **Klasörün durumu:** Sadece brif dosyası var; kod, repo, görsel yok. Brifte geçen **referans görsel klasörde yok** → görsel yön, brifteki sıfat listesinden türetildi (§6). Görsel gelirse sadece `docs/35` güncellenir.
- **Üretim gerçeği (varsayım):** Ekip = 1 kişi (ürün sahibi) + Claude Code. Sanat ekibi yok. Plan bu gerçeğe göre kuruldu: her şey metin/kod ile üretilebilir, otomatik doğrulanabilir olmalı.
- **Ana hedef cümlesi:** "Bana ait minik bir dünya."

---

## 1. Kilitlenen Kararlar

| # | Konu | Karar | Gerekçe (kısa) |
|---|---|---|---|
| K1 | Motor/stack | **TypeScript + Babylon.js (WebGPU, WebGL2 yedek) + Svelte 5 UI + Capacitor** | §7.1 karşılaştırma. Faz 1 spike'ı geçemezse yedek: Godot 4 |
| K2 | Yön | **Telefonda dikey (portrait) kilitli**, tablette dikey+yatay | Tek el, alt-sayfa UI, dikey paylaşım içeriği. Foto modu çıktı oranı cihazdan bağımsız (9:16, 1:1, 4:5, 16:9) |
| K3 | İlerleme ekseni | **Tek seviye: Ada Seviyesi (AS 1–40)**. "Oyuncu seviyesi" yok; yerine 10 kişilik **Eğilim** izi | İki XP çubuğu kafa karıştırır; eğilimler sınıf kilidi yaratmaz |
| K4 | Para birimleri | **Sikke** (yumuşak), **İlham** (oynayarak kazanılan, açılım birimi), **İnci** (premium, az miktarda kazanılabilir), 10 malzeme, etkinlik jetonu (geçici) | Her birinin tek amacı var (§3.8) |
| K5 | Gelir modeli | Ücretsiz indirme, reklamsız; **doğrudan fiyatlı kalıcı paketler** + süresi dolmayan Festival Bileti (1.1–1.2) + (1.6, çevrim içi) opsiyonel Ada Kulübü üyeliği | Loot box yok, FOMO yok, güç satışı yok (§3.9) |
| K6 | Yaratım formatı | **Modüler parça + bağlantı grafı + bütçe**; serbest mesh yok. Biten yaratım tek mesh'e **pişirilir (bake)** | "Her şeyi yapabilirim" hissi, sınırlı teknik maliyet |
| K7 | Fizik | Gerçek zamanlı fizik yok. **Destek = zemine bağlantı grafı erişilebilirliği** | Deterministik, ucuz, kaydedilebilir |
| K8 | Koordinat | **Tamsayı sabit nokta** (1 hücre = 16 birim), açı 1° tamsayı, ölçek 0.25 adım | NaN/kayma/z-fight/save bozulması sınıfını kökten keser |
| K9 | Durum yönetimi | **Komut deseni**: her değişiklik bir `Command` → undo/redo, save günlüğü, senkron op-log, analitik aynı mekanizma | Tek doğruluk kaynağı, dev GameManager yok |
| K0 | **Yayın stratejisi** | **Oyun şimdilik yalnızca çevrimdışıdır: kendi sunucumuz, hesap, bulut kayıt, arkadaş/ziyaret, abonelik YOK.** 1.0 ve tüm 1.x güncellemeleri çevrimdışıdır. Çevrim içi katman (1.5+) **yalnızca plan olarak** durur: takvimi yoktur, uygulanmaz; piyasa sonrası ayrı bir kararla başlar. Mimari ilk günden buna hazır kurulur (§7.10) ama tek satır çevrim içi kod yazılmaz | Önce oyunu kanıtla; çocuk güvenliği ve mağaza onayı kolay; operasyon/moderasyon yükü yok |
| K10 | Sosyal (1.5+) | **Asenkron, salt-okunur ziyaret**, hazır tepkiler, serbest sohbet yok. 1.0'da sadece dışa paylaşım (foto/kart/plan kodu) | Çocuk güvenliği + moderasyon maliyeti |
| K11 | Yetki modeli | 1.0: her şey **cihazda**; satın almalar mağaza makbuzu ile (tüketilmeyen ürünler, mağaza üzerinden geri yüklenir). 1.5+: İnci, yetkiler, etkinlik ödülü, yayınlanan UGC sunucu-otoriter olur | Çevrimdışı tam oynanır; sonradan taşınacak alanlar ayrı modülde |
| K12 | Backend | **1.0: yok, üçüncü taraf veri toplayan SDK de yok.** Sadece mağaza faturalandırma: **iOS'ta StoreKit 2, Android'de Google Play Billing** (ince yerel Capacitor eklentisi, tek `Iap` arayüzü). Çökme verisi: mağazaların kendi panoları (App Store Connect, Play Vitals) + cihaz içi tanılama günlüğü. Çevrim içi hedefi: **Firebase** (Auth, Firestore, Cloud Storage, Cloud Functions, Hosting/CDN) | Sıfır sunucu, sıfır veri toplama → çocuk güvenliği ve mağaza onayı kolay |
| K13 | Sanat üretimi | **Tamamen prosedürel geometri**: kendi TypeScript geometri kitimiz (`packages/geo`) ile parametrik modeller, kıyafetler, LOD'lar ve **ikonlar** koddan üretilir; palet-atlas tek materyal. Hazır kit/stok varlık yok | "Dünyadaki her şey geometridir": tutarlı stil, tam oturan parçalar, sanatçısız ölçeklenme (§6.1, §3.5.1, §8) |
| K14 | Yaş ve mağaza | **Hedef 4+.** Oyun Apple Kids Category ve Google Families kurallarına **uyumlu tasarlanır**: veri toplama yok, dış bağlantı ve satın alma ebeveyn kapısı arkasında, reklam yok. 1.0'da yaş sorulmaz — **herkes çocukmuş gibi korunur**. "Çocuk Modu" ayrı bir mod değil, **varsayılan durumdur**; ebeveyn kapısından geçen yetişkin tek tek gevşetebilir (serbest metin adlandırma, paylaşım sayfası, dışa/içe aktarma), gevşetmeler cihazda kalır ve tek dokunuşla sıfırlanır | Okuma-yazma bilmeyen çocuk da oynayabilmeli; ebeveyn güveni = kabul |
| K18 | Metinsiz oynanabilirlik | **Oyunun tamamı yazı okumadan oynanabilir.** Her işlev özgün ikon + animasyon + sesle anlatılır; yazı yalnızca ikincil etikettir (§5.4) | 4–6 yaş okuyamaz; ayrıca yerelleştirme yükünü düşürür |
| K19 | İkon kuralı | **Emoji, klavye/Unicode sembolü, ikon fontu, stok ikon YASAK.** Tüm ikonlar oyunun kendi geometri dilinden prosedürel üretilir; nesne ikonları gerçek modelin render'ıdır (§6.1) | Uyduruk ikon = ucuz his; ikon bu oyunda ana dil |
| K20 | **Yaratıcılık önce** | Yaratıcılık ne paraya ne öğütmeye kilitlenir: **temel yapı parçaları sınırsız ve bedelsiz**, renk paleti ilk günden tam, Serbest Atölye'de deneme bedava. Aynı sistem 4 yaşındaki çocuğa "lego", yetişkine "tasarım aracı" olur (§4.11). İlerleme yalnızca *çeşit* ve *araç* ekler, asla izin vermez/yasaklamaz | Oyunun varlık nedeni; diğer her karar bununla çelişirse bu kazanır |
| K15 | Zamanlayıcılar | **Hiç yok.** İnşaat, yükseltme, zanaat, araştırma, keşif gezisi **anında** olur (2–4 sn'lik kutlama animasyonu). Bekleme, hızlandırma, süre atlama, "dönünce hazır" mekaniği, inşaat yuvası, bildirim yok. Tempo yalnızca **emek ve ilerleme** ile kurulur: malzeme toplama, Canlılık eşikleri, araştırma, tarif. *Muaf:* güvenlik gecikmeleri (İnci harcamasında 3 dk geri al penceresi, ebeveyn kapısında 3 yanlışta 30 sn bekleme, çevrim içi hesap silmede 30 gün geri alma penceresi) oynanış zamanlayıcısı sayılmaz | Çocuk için bekleme anlamsız; süre satışı olmayınca ekonomi dürüst kalır |
| K16 | Gün/gece | Gerçek saate bağlı değil; 40 dk'lık döngü + açılınca **Gök Kadranı** ile serbest seçim | Kimse saatinden dolayı cezalandırılmaz |
| K17 | Diller | **1.0 yalnızca Türkçe, baştan aşağı.** Ama i18n altyapısı ilk günden eksiksiz (§5.5): yeni dil = dil paketi klasörü eklemek; kod/düzen değişmez. Çince/Japonca/Korece/Arapça gibi yazı sistemleri için yazı tipi, satır kırma ve düzen desteği hazır ve CI'da test edilir | Metin asla koda gömülmez; sonradan dil eklemek yeniden yazım gerektirmez |

---

## 2. Vizyon ve Döngüler

**Temel fantezi:** Bir oyuncak kutum var; içindeki parçalarla kendi minik dünyamı kuruyorum ve o dünya yaşıyor.

**Tasarım sütunları (her özellik bunlara göre sınanır):**
1. **Benim dünyam** — iki ada asla aynı olmaz (parsel seçimi, serbest yerleşim, yaratımlar).
2. **İlerleme özgürlük açar** — seviye, sayı değil *yeni parça/araç/alan* verir.
3. **Oyuncak hissi** — her dokunuşta ses+titreşim+esneme; nesneler "kutudan çıkar".
4. **Ceza yok** — açlık/bozulma/kaçan ödül/seri kırılması yok.
5. **İlk günden mobil bütçe** — her sistemin sayısal bütçesi var.
6. **Veriyle genişler** — yeni içerik = veri + varlık, kod değil.

**Hedef kitle:** **4+ herkes.** Üç katman aynı oyunda: 4–7 (okumadan, tek parmakla, Kolay Yapı ile oynar) · 8–14 (yaratıcı editör, koleksiyon) · 15+ "cozy/decor" oyuncusu (derin editör, tema bölgeleri). Çocuksu değil; sade ve zarif. Oyuncu tipleri: dekoratör, koleksiyoncu, inşaatçı, kâşif, tamamlayıcı, sosyal, karakter özelleştirici, gündelik, yaratıcı, optimizasyoncu — her biri için en az bir ilerleme kaynağı (§3.3 Canlılık kaynakları).

**Çekirdek döngü (30 sn–5 dk):** `YAŞA (etkinlik yap → İlham + malzeme) → KUR/YARAT (yerleştir, birleştir) → CANLAN (ada tepki verir: ziyaretçi, Canlılık) → AÇ (yeni parça/parsel/tarif)`.
Brifteki 10 adımlı zincir doğrusal ve uzun; yerine iki halkalı yapı:
**Meta döngü (gün–hafta):** `PROJE (tema bölgesi, büyük yapı) → PAYLAŞ (foto, plan, meydan okuma) → KEŞFET (başkalarının adaları, mevsim) → yeni proje fikri`.
Geri dönme nedeni "yapmak zorundayım" değil "yarım projem ve adamda ne değişti".

---

## 3. Oyun Sistemleri

### 3.1 Ada ve Genişleme
- **Izgara:** 1 hücre = 1 m. Ada **parsel**lerden oluşur (8×8 hücre). Başlangıç 4 parsel (16×16). Ada alanı 48×48 (36 parsel) 1.0'dan itibaren hazırdır; **açılabilir parsel tavanı AS'ye bağlıdır**: 1.0 (AS 25) 22 parsel, 1.1 (AS 28) 26, 1.2 (AS 32) 30, 1.3 (AS 36) 33, 1.4 (AS 40) 36 parsel; v2.0 96×96 + ek adalar.
- **Gün döngüsü ve Gök Kadranı'nın sahibi dokümanı:** `docs/08` (döngü, evreler, hava) ve `docs/10` Gözlemevi (Gök Kadranı arayüzü).
- **Parsel seçimi oyuncunundur:** sınırdaki herhangi bir komşu parsel açılabilir → ada şekli kişiye özgü (uzun, L, halka...). Bazı parsellerde **keşif işareti** (enkaz, kayalık, antik taş) görünür: açınca keşif/tarif verir.
- **Açma şartı:** AS eşiği + Sikke + 1–2 malzeme; her 5. parselde bir "kilometre taşı projesi" (ör. köprüyü onar). Maliyet `P(n) = 200 · 1.35^n` (n > 18'de öğütme duvarı riski; `docs/24` §8'deki parçalı formül simülatörde sınanır, kazanan ADR ile kilitlenir).
- **Bölgeler (Home/Doğa/Spor...) sabit değildir:** oyuncu bir alanı etiketleyip adlandırır; bölge bonusu yok (optimizasyon baskısı yaratmamak için), sadece müzik/ambiyans/ziyaretçi davranışı değişir.
- **Arazi:** hücre başına yükseklik seviyesi {-1 su, 0, 1, 2, 3} + zemin boyası katmanı (çim, kum, taş, yol, kar...). Uçurum/rampa kenarları otomatik (marching-squares benzeri kalıp seti) → imkânsız geometri üretilemez. Kural: komşu hücre farkı ≤1 ise yürünebilir rampa konabilir; bina ayak izi düz zemin ister (otomatik "düzle" önerisi).
- **Temalar** (tropik, orman, kış...): zemin/ağaç/su/gök varlık setini değiştiren veri paketi; yerleşime ve ilerlemeye dokunmaz; parsel bazında uygulanabilir.

### 3.2 İlerleme: Ada Seviyesi ve Eğilimler
- **Ömürlük ilerleme ilkesi:** Oyun "2 günde bitip silinen" değil, yıllarca oynanan bir oyundur. İlk oturum cömert ve hızlıdır (her 5–10 dakikada açılım), sonra ilerleme **giderek yavaşlar**; **AS 40 zor ve saygın bir hedeftir**: aktif oyuncu (günde ~1,5 saat) için yaklaşık **2 yıl**, gündelik oyuncu (günde ~30 dk) için 4–6 yıl. Ama yavaşlık **öğütme ile değil yenilik ile** sağlanır: geç oyunda CP yalnızca *yeni* şeylerden gelir (ilk kez yapılan yaratım türü, yeni koleksiyon kaydı, yeni keşif, yeni mevsim içeriği, Usta işi); aynı şeyi tekrarlamak CP'ye neredeyse hiç katkı vermez. Böylece AS 40'a ancak yıllar içinde gelen içeriği görmüş ve gerçekten çok şey yaratmış oyuncu ulaşır. Seviye yavaşken oyuncu boş kalmaz: yaratıcılık (K20), koleksiyonlar, mevsimler ve keşifler seviyeden bağımsız her zaman açıktır.
- **Canlılık puanı (CP)** → Ada Seviyesi. Eşik formülü iki bölgelidir: `CP(n) = 50 · n^1.8` (n ≤ 20; hızlı başlangıç) ve `CP(n) = 50 · n^1.8 · 1.10^(n−20)` (n > 20; saygın geç oyun). Kesin katsayılar ekonomi simülatöründe aşağıdaki eğriyi tutturacak şekilde kilitlenir. CP kaynakları kasıtlı olarak çoğul: bina kurma/yükseltme, **benzersiz** nesne yerleştirme (kopya spam'i CP vermez, ilk 3 kopya azalan verim), yaratım tamamlama, keşif, koleksiyon sayfası, ziyaretçi isteği, fotoğraf görevi. AS 20'den sonra "yenilik çarpanı": tekrarlanan kaynak türleri (aynı istek türü, aynı tarif, benzer yaratım) CP'nin küçük bir kısmını (%20) verir; yeni türler tam CP verir. **Geç içerik CP ölçeği:** 1.1–1.4 ile gelen içeriğin CP değerleri sürüme göre ölçeklenir (yeni bina/koleksiyon/keşif, eşik büyümesiyle orantılı CP verir); böylece AS 40 içerik adedini patlatmadan erişilebilir kalır.
- **Eğilimler (10):** meraklı, yaratıcı, sportif, müzikal, kâşif, koleksiyoncu, inşaatçı, gurme, bilimci, sanatçı. Her biri ilgili etkinlikten 1–10 seviye; seviye → animasyon, diyalog, kozmetik, o alana özel görev. Hepsi birlikte yükselir; "en yüksek 3" karakter kartında rozet olur. Kilit yok, sıfırlama yok.
- **Araştırma (Kütüphane):** İlham harcanan dallanan ağaç; **yaratıcı araçları ve parça ailelerini** açar (ayna, simetri, serbest döndürme, kavisli parçalar...). Güç değil imkân açar. Bina kurmak araştırma istemez; L3/L5 yükseltmeleri **oyuncunun seçtiği herhangi bir daldan** bir düğüm ister (alan-dal bağı yok). Ağacın tam tanımı (dallar, kademeler, İlham bedelleri) `docs/65-arastirma-agaci.md`'de.
- **Zaman eğrisi (hedef; "aktif" profil = günde ~3×30 dk; ilk satırlar kümülatif oynama süresi, 30 gün ve sonrası takvim süresi; gündelik profil (günde ~30 dk) erken oyunda ~3 kat yavaş, geç oyunda içerik akışıyla sınırlı olduğundan fark kapanır; ekonomi simülatörüyle doğrulanır):**

| Süre | Oyuncunun elinde olan |
|---|---|
| 10 dk | Karakter ilk kıyafet seti, Ev L1, Bahçe L1, 12+ dekor, AS 3 |
| 30 dk | Atölye L1, ilk yükseltme, ilk parsel (5.), ilk **kendi yaratımı** adlandırılmış, ilk fotoğraf, AS 5 |
| 1 saat | Kafe L1, ilk ziyaretçi NPC, zanaat, Kütüphane L1, 6 parsel, AS 7 |
| 3 saat | İlk araştırma dalı, 8 bina, arazi boyama, AS 10 |
| 1 gün | Gün/gece keşifleri, ilk evcil hayvan, plan (blueprint) kaydı, 9 parsel, AS 11 |
| 3 gün | Pazar, bina L3'ler, plan kodu içe/dışa aktarma, AS 13 |
| 7 gün | Arazi yükseklik düzenleme ve uygulamaya gömülü tüm örnek adalar (AS 14; çevrimdışı gezinti, internet gerekmez), ilk uzmanlaşma (L4), ilk haftalık yaratıcı tema (gömülü), 12 parsel, AS 15 |
| 30 gün | 16 parsel, 2. tema, gelişmiş editör araçlarının çoğu, 16 binanın hepsi açık (çoğu kurulu), AS 20 |
| 90 gün | 22 parsel, 16 bina, 1.0 binalarının çoğu L4–L5, AS 25 (1.0 tavanı; tavan sonrası CP birikir, yeni sürümle işlenir) |
| 6 ay (1.1) | 26 parsel, ilk 1.1 binaları, koleksiyonların ~%40'ı, AS 28–29 |
| 1 yıl (1.2–1.3) | 30–33 parsel, bir mevsim döngüsünün tamamı, 1.0 binalarının tamamı L5, AS 33–34 |
| 18 ay (1.3–1.4) | Çoğu bina L6–L7, koleksiyonların ~%75'i, AS 37 |
| 2 yıl (1.4) | **AS 40**: 36 parsel, bütün binalar L7, iki mevsim döngüsünün içeriği; "Ada Ustası" unvanı. Usta İşleri ve ikinci ada 2.0 ile |

### 3.3 Binalar
Her bina bir **işlev** taşır; saf dekor bina yok (dekor zaten ayrı katalog). 6 alan, 24 çekirdek bina:

| Alan | Bina | Varlık nedeni |
|---|---|---|
| Yuva | Ev | Gardırop, kıyafet yuvaları, uyku (günü ilerletir), iç mekân (v1.2) |
| Yuva | Atölye | Zanaat + **Yaratım Editörü**nün kapısı, plan rafı |
| Yuva | Depo | Malzeme kapasiteleri |
| Yuva | Usta Kulübesi | Usta NPC'ler: bina dış kaplamaları, kilometre taşı projeleri (köprü onarımı vb.), toplu taşıma/yeniden düzenleme yardımı |
| Doğa | Bahçe | Bitki/lif/çiçek, tohum koleksiyonu |
| Doğa | Koru & Taş Ocağı | Odun, taş, metal, kristal (dokun-topla; kaynak noktaları **saatle değil, oynadıkça** yenilenir: başka etkinlik/toplama yaptıkça dolar) |
| Doğa | Sera | Nadir bitkiler, mevsim dışı çiçek |
| Doğa | Hayvan Köşesi | Evcil hayvan dostluğu, hayvan kozmetikleri |
| Doğa | İskele | Balık/deniz kabuğu koleksiyonu, mini oyun |
| Bilgi | Kütüphane | Araştırma ağacı, okuma etkinliği |
| Bilgi | Laboratuvar | İşlenmiş malzeme (cam; 10. malzeme), yüzey efektleri, renk paletleri (boya/alaşım malzeme değil, 1.1'de L4+ yüzey efektidir) |
| Bilgi | Gözlemevi | Gece keşifleri, Gök Kadranı (saat/hava seçimi) |
| Bilgi | Müze | Koleksiyon sergisi → CP, ziyaretçi çeker |
| Sanat | Sanat Stüdyosu | Editör için desen/malzeme kaplamaları |
| Sanat | Müzik Stüdyosu | Ada müziği katmanları, plak koleksiyonu |
| Sanat | Foto Stüdyosu | Pozlar, filtreler, çerçeveler |
| Sanat | Terzi | Kıyafet zanaatı, renklendirme |
| Hareket | Spor Sahası | Modüler (futbol/basket/tenis kaplaması), emote/animasyon açar |
| Hareket | Plaj & Havuz | Dinlenme etkinlikleri, yaz içerikleri |
| Hareket | Oyun Parkı | Çocuk NPC'ler, mini oyun |
| Topluluk | Kafe | Ziyaretçi istekleri → Sikke; tarif koleksiyonu |
| Topluluk | Pazar | Dönen tüccar, fazla malzeme satışı (enflasyon valfi) |
| Topluluk | Meydan | Etkinlikler, yaratıcı meydan okuma panosu |
| Topluluk | Liman | Arkadaş ziyareti (1.5+), **Keşif Balonu** (kısa keşif gezisi mini oyunu → malzeme/keşif; beklemesiz), v2.0 dünya haritası |

**Sürüm dağılımı (kesin liste; `docs/10` ile aynı):** 1.0'daki 16 bina: Ev, Atölye, Depo, Usta Kulübesi, Bahçe, Koru & Taş Ocağı, Hayvan Köşesi, İskele, Kütüphane, Laboratuvar, Gözlemevi, Müzik Stüdyosu, Spor Sahası, Kafe, Pazar, Meydan. 1.1: Terzi, Liman (Keşif Balonu ile), Müze, Sanat Stüdyosu. 1.2: Sera, Foto Stüdyosu, Plaj & Havuz, Oyun Parkı. 1.0'daki mini oyunlar 2'dir: balık (İskele) ve ritim (Müzik Stüdyosu). Başlangıçta NPC'lerin giriş noktası kıyıdaki **Varış Noktası**'dır (iniş taşı); Liman kurulunca oraya taşınır. Ada sakini öyküleri: 1.0'da 3 sakin × 5 adım; kalan sakinler 1.1–1.2.

**İlişki ağı:** Doğa → ham malzeme → Atölye/Laboratuvar/Terzi → parça/dekor/kıyafet → yerleştirme/yaratım → CP → AS → parsel + bina. Etkinlik binaları → İlham + Eğilim → Kütüphane araştırması → yeni araç/parça. Topluluk → Sikke + istek görevleri. Müze/koleksiyon → kalıcı CP.

### 3.4 Yükseltme Sistemi
- 5 seviye (+ v1.1'de L6–7; her bina L7'ye en geç AS 40'ta ulaşabilir, `docs/24`). Her seviye **silüeti değiştirir** (L1 tezgâh → L3 çatılı dükkân → L5 bahçeli, ışıklı yapı) ve en az bir **yeni eylem** açar. "Sadece sayı" yükseltmesi yasak (içerik doğrulayıcı `unlocks` boşsa hata verir).
- Maliyet `base · 1.6^(L-1)` (Sikke + malzeme) + AS/araştırma şartı. **Süre yok:** onaylanınca bina "kutudan yeniden açılma" animasyonuyla (2–4 sn, atlanabilir) anında yeni seviyeye geçer.
- **L4'te uzmanlaşma:** 2 seçenekten biri (ör. Kafe → Pastane | Çay Bahçesi); görünüm + tarif seti değişir; Sikke karşılığı istendiğinde değiştirilebilir.
- Yükseltme öncesi **önizleme**: yeni silüet hayalet olarak binanın üstünde gösterilir (çocuk neye dönüşeceğini görür), eksik malzemeler resimli.
- Dış görünüm kaplaması (tema cildi) seviyeden bağımsız kozmetiktir.
- Örnek — **Atölye:** L1 tezgâh (temel zanaat, 40 parçalık yaratım) · L2 alet duvarı (kopyala/ayna, 80 parça) · L3 çatılı atölye (80 parça, plan rafı 10, gruplama/şablon) · L4 uzmanlaşma Marangoz | Demirci (parça ailesi, 120 parça) · L5 usta atölyesi (150 parça, plan 30, simetri modu). **Ev** seviyesine göre kıyafet yuvası: 2/4/6/8/10. Tüm 24 binanın tablosu `docs/10-11`.

### 3.5 Karakter, Özelleştirme, Yaşam
- **Oranlar:** 2.5 kafa boyu, yuvarlak, basit yüz (nokta göz + ifade dokusu). Tek iskelet (ortak rig), tüm kıyafetler ona giydirilir.
- **Yuva (slot) sistemi:** saç, sakal/bıyık, kaş, göz, yüz detayı, ten, üst, ceket, alt, ayakkabı, şapka, gözlük, küpe, kolye, bilezik/saat, çanta, maske, sırt, efekt. Her parça: `slot`, `hidesSlots[]` (şapka→saç varyantı), `colorChannels[1..3]` (palet maskesi ile boyama → tek mesh × sınırsız renk), `rigVersion`.
- Çalışma zamanında seçili parçalar **tek skinned mesh + tek materyale birleştirilir** (çizim çağrısı 1–2). Binlerce kombinasyon = veri, teknik yük değil.
- Animasyon/poz/emote/boşta/yürüyüş: veri tanımlı klip setleri; ortak rig sayesinde her kıyafetle çalışır.
- **Yaşam sistemi (hafif):** karakter boştayken yakın etkileşim noktalarına gider (oku, otur, ye, spor yap...). Oyuncu bir nesneye dokunursa o etkinliği yapar. Brifteki 7 gösterge yerine **tek kaynak: İlham** (tavanlı; yalnızca etkinlik yaparak kazanılır, zamanla dolma yok) + etkinlik türüne göre Eğilim XP. Azalan/cezalandıran gösterge yok.
- **Kişilik:** en yüksek eğilimler boşta davranışını ve diyalog tonunu seçer; zamanla kayar.

#### 3.5.1 "Tam oturma" sistemi (prosedürel giydirme)
Hedef: hangi saç + şapka + gözlük + ceket + çanta kombinasyonu seçilirse seçilsin **hiçbir şey içinden geçmez, havada durmaz, kaymaz.** Bu, elle modellenmiş parçaları sonradan uydurarak değil, **parçaları bedenin ölçüsünden üreterek** sağlanır.
- **Beden vekili (body proxy):** karakter, parametrik bir geometri tanımıdır (kafa = süperelipsoid, gövde/uzuvlar = profil eğrili kapsüller). Tüm ölçüler (`kafaYarıçapı, boyunÇevresi, omuzGenişliği, bilekÇapı…`) tek tabloda; her şey bu tablodan türetilir.
- **Katman kabukları:** giysi, beden yüzeyinin **ofset kabuğu** olarak üretilir. Sabit katman sırası ve kalınlıkları: ten 0 → iç giysi +1 → üst/alt +2 → ceket +4 → aksesuar +6 (alt-birim). Üst katman her zaman alttakinin dışındadır → iç içe geçme **yapı gereği imkânsız**. Giysi altındaki ten bölgesi maskelenir (çizilmez) → "poke-through" yok.
- **Kesim = profil eğrisi:** tişört, ceket, etek, pantolon; kabuk üzerinde yaka/kol/etek boyu/bolluk eğrileriyle tanımlanır (parametre seti). Yeni kıyafet = yeni parametre + renk kanalı + desen; yeni mesh modellemek değil.
- **Bağlantı çerçeveleri (anchor frame):** iskelette ölçüden hesaplanan çerçeveler: `başÜstü, alın, burunKöprüsü, kulak_S/D, boyun, omuz_S/D, sırt, bel, bilek_S/D, el_S/D, ayak_S/D`. Aksesuar hangi çerçeveye, hangi temas eğrisiyle oturacağını bildirir: gözlük = burun köprüsü + iki kulak noktası (sapları bu üç noktadan geçecek şekilde **üretilir**), şapka = kafa elipsoidine oturan iç çap, kolye = boyun + göğüs kabuğu üzerine serilen eğri, saat = bilek çapı, çanta askısı = omuzdan bele kabuk üzerinde jeodezik eğri.
- **Kapsama kuralları:** her parça `kaplar` (bölge bit maskesi) ve `ister` (görünür kalmalı) bildirir. Çakışma **yasaklanmaz, çözülür**: şapka takılınca saç, şapka iç yüzeyiyle **kırpılıp** altına sıkıştırılmış varyanta geçer (otomatik üretilir); kapüşon varsa küpe gizlenir; uzun saç sırt çantasının önüne düşmez (saç hacmi sırt çerçevesinden itilir).
- **Deformasyon:** giysi ve aksesuarların iskelet ağırlıkları beden vekilinden **otomatik aktarılır** (en yakın yüzey) → beden nasıl bükülürse kabuk aynı bükülür; sert aksesuarlar (gözlük, şapka, saat) tek kemiğe rijit bağlanır.
- **Otomatik oturma testi (CI kapısı):** slotlar arası **ikili kombinasyon kapsaması** × 20 anahtar poz (yürüme uçları, oturma, el sallama, eğilme, uyuma…) → katmanlar arası en küçük mesafe ölçülür; negatif (iç içe) veya >2 alt-birim boşluk (havada) → hata. Her parça için otomatik **temas sayfası görseli** (8 açı × 4 poz) üretilir ve gözle onaylanır.
- Hayvan aksesuarları aynı sistemle (her türün kendi vekili ve çerçeveleri).

### 3.6 NPC'ler
- Türler: ziyaretçi, tüccar, usta, sanatçı, bilimci, müzisyen, kâşif, çocuk (bu 8'i 1.0), özel konuk (etkinlik; 1.1). Açılma: ilgili bina + AS.
- **Ucuz simülasyon modeli:** NPC = `{programSatırı, hedefEtkileşimNoktası, durum}`. Ekranda en fazla **8** animasyonlu NPC; geri kalanı sadece veri. Yol bulma: hücre ızgarasında A*, yerleşim değişince kirli-bölge yenileme, yol önbelleği. Kamera dışı NPC simüle edilmez; görüş alanına girince program saatinden konumu **hesaplanır**. Tick 4 Hz, animasyon karışımı render tarafında.
- İstekler = mini görev (ör. "deniz manzaralı bir bank isterim") → Sikke/tarif/dostluk. Reddetmenin cezası yok.
- Görünüm: karakter parça sisteminin aynısı + tohumlu rastgele varyasyon.

### 3.7 Evcil Hayvanlar
- Kedi, köpek, kuş, tavşan, kaplumbağa, ördek; sonra fantastikler. **Kumar yok:** her hayvan belirli, görünür bir dostluk yolu ile gelir (ör. 3 gün üst üste değil, *toplam* 5 kez balık bırak → kedi). Mağazadaki hayvanlar doğrudan fiyatlı, ne aldığın belli.
- Takip eder, nesnelerle etkileşir, uyur, oynar; kozmetik takılabilir. Bakım zorunluluğu yok, küsme/kaçma yok. Aynı anda adada 3 aktif hayvan (performans).

### 3.8 Kaynaklar ve Ekonomi
| Birim | Kaynak | Harcama | Tavan |
|---|---|---|---|
| Sikke | istekler, satış, görev, keşif | inşaat, yükseltme, parsel, katalog | yok (valf: artan maliyetler, Pazar dönen ürünleri, tema kaplamaları) |
| İlham | etkinlikler (oku, çal, spor yap, keşfet…) | araştırma, özel tarifler | 100 → 300 (Kütüphane) |
| İnci | 1.0: **sadece kazanılır** (başarım, koleksiyon sayfası, etkinlik). 1.5+: satın alınabilir | özel kozmetik kataloğu (yalnızca kozmetik) | yok; 1.0'da yerel, 1.5'te sunucu-otoriter |
| Ham (odun, taş, lif, metal, kristal, kil) | adadan topla, Keşif Balonu | zanaat, inşaat | Depo seviyesi |
| İşlenmiş (tahta, tuğla, kumaş, cam) | Atölye/Laboratuvar | ileri bina/parça | Depo |
| Etkinlik jetonu | etkinlik görevleri | etkinlik dükkânı | etkinlik sonunda kalanı Sikke'ye çevrilir |

- **Dekor ve yapı parçaları "sahip olunan tarif"tir:** tarif bir kez açılır, her kopya malzeme harcar. **İstisna (K20): temel yapı parçaları** (blok, panel, silindir, küre, kama, kemer, çatı, direk ve temel mimari aile) **malzeme harcamaz, sınırsızdır** — sınır yalnızca teknik bütçedir. Malzeme; özel parça aileleri, mobilya, dekor ve binalar içindir. Envanterde binlerce stok sayısı yerine "tarif + malzeme" → enflasyon ve kopya hatası sınıfı küçülür. Kaldırılan nesne malzemesinin %100'ünü iade eder (yaratıcılığı cezalandırmamak için).
- Dönüşüm: malzeme → Sikke (Pazar, düşük kur); Sikke → malzeme (Pazar rafı; stok oynadıkça yenilenir — "günlük" değil, K15); **İnci → Sikke yok** (pay-to-progress'i kesmek için). Zamanlayıcı olmadığı için süre atlama/hızlandırıcı diye bir şey yoktur; para ile ilerleme satın alınamaz.
- **Zamanlayıcısız tempo:** ilerlemeyi frenleyen tek şey emek ve eşiklerdir → (1) malzeme toplamak eylem ister, kaynak noktaları oynadıkça yenilenir; (2) her bina/yükseltme AS + araştırma şartı taşır; (3) depo tavanı stoklamayı sınırlar; (4) CP yalnızca *çeşitlilikten* gelir. Simülatör "tek oturumda her şeyi bitirme" ve "öğütme duvarı" uçlarını birlikte denetler: hedef, her 5–10 dakikada bir anlamlı açılım.
- **Ekonomi simülatörü (`tools/econ-sim`)**: 5 profil (yeni, gündelik ~30 dk/gün, aktif 3×30 dk, ödeyen, ödemeyen) × 180 gün Monte Carlo + uzun koşu (aktif 730 gün, gündelik 1.825 gün; sürüm tavanları ve içerik takvimiyle); çıktılar: AS eğrisi, darboğaz kaynağı, birikim/enflasyon, "48 saat ilerleme yok" alarmı. Denge sayıları bu araçtan çıkmadan içerik kilitlenmez.

### 3.9 Gelir Modeli (reklamsız)
**Karşılaştırma:** *Tek seferlik ücretli* → dürüst ama erişim ve canlı içerik finansmanı zayıf. *Abonelik tek başına* → gündelik oyuncuya ağır. *Sezon bileti (süreli)* → FOMO. *Loot box* → çocuk kitlesiyle kabul edilemez. **Seçim: karma, şeffaf, kalıcı.**
- **Ücretsiz:** tüm çekirdek binalar, tüm editör araçları, tüm parseller, temel parça ailelerinin tamamı, 2 tema, her mevsimin ücretsiz seti, ziyaret/paylaşım. Ücretsiz oyuncu güzel ada kurabilir — parça *çeşidi* satılır, *yetenek* satılmaz.
- **Doğrudan fiyatlı kalıcı paketler:** tema dekor paketi, kıyafet seti, bina kaplaması, hayvan, yaratıcı parça paketi, ada teması. Gerçek para fiyatı görünür, içerik tam listelenir.
- **Festival Bileti:** sezonluk ödül yolu; **satın alındıysa süresi dolmaz**, eski biletler arşivden alınabilir.
- **Kurucu Paketi:** tek seferlik, iyi değerli başlangıç.
- **Ada Kulübü (çevrim içi açıldıktan sonra, opsiyonel):** bulut plan yuvası ×3, kıyafet yuvası ×3, aylık İnci, ayda 1 özel set, foto çerçeveleri. Oynanış gücü yok; iptal edince kazanılanlar kalır. Ada Kulübü yalnızca çevrim içi planın parçasıdır; çevrimdışı oyunda abonelik yoktur ve satın alınan her şey süresizdir.
- **1.0 kuralı (sunucusuz):** satılan her şey **tüketilmeyen (non-consumable)** üründür → mağazanın kendi "satın alımları geri yükle" akışı yeter, sunucu doğrulaması gerekmez. Tüketilen ürün (İnci paketi) ve abonelik 1.0'da **yoktur**; sunucu gelince açılır. Korsan riski kabul edilir (tek oyunculu, rekabet yok).
- **Çocuk koruması:** her satın alma öncesi ebeveyn kapısı (Çocuk Modunda zorunlu), mağazaya tek dokunuşla girilemez (ana HUD'da parlayan mağaza düğmesi yok), aylık harcama sınırı ayarı, satın alma sonrası 3 dk geri al penceresi (İnci harcamaları için), "az kaldı!" sayaçlı teklif yok.

### 3.10 Koleksiyon, Görev, Hikâye
- **Ada Defteri:** mobilya, dekor, kıyafet, saç, hayvan, bina, malzeme, tema, müzik, keşif, başarım, kendi yaratımların. Sayfa tamamlanınca: CP + küçük İnci + sayfaya özel kozmetik. Yaratımlar sayfası oyuncunun kendi portfolyosu.
- **Görev UX'i:** HUD'da **tek** görev balonu (en ilgili 1 görev) + Defter'de liste. Türler: öğretici, hikâye (ada sakinleri), bina, koleksiyon, keşif, zanaat, sosyal, yaratıcı meydan okuma, mevsim. Günlük: "3 öneri, istersen" — atlanınca kayıp yok, seri yok, birikmez.
- **Hikâye çerçevesi:** Boş adaya bir şişe mektubu ile gelirsin; her yeni bina bir sakin çeker, her sakinin 5 adımlık küçük öyküsü var (1.0'da 3 sakin; 60 görev hedefi içinde). Sandbox'ı yönetmez, renklendirir.
- **Başarımlar:** yaratıcılık/keşif odaklı; "10.000 kez topla" türü yok (en yüksek sayaç eşiği simülatörde ≤30 gün gündelik oynanışa denk).

### 3.11 Etkinlikler (Live-Ops) ve Yaratıcı Meydan Okuma
- Etkinlik = **veri paketi**: `{id, pencere, tema, görevZinciri, jeton, dükkân, geçiciDekor, fotoGörevi, koleksiyonSayfası}`. **1.0–1.x: paketler uygulamanın içinde gelir**, cihaz tarihine göre açılır (yıllık takvim önceden gömülü; yenileri mağaza güncellemesiyle). 1.5+: aynı paket biçimi CDN'den iner — kod değişmez, sadece `RemoteContentService` uygulaması değişir. Şablon türleri: mevsim, festival (müzik/spor/bilim/yemek/uzay/doğa), yaratıcı hafta.
- Kaçırılan etkinlik eşyaları sonraki yıl ve "Anı Dükkânı"nda geri gelir.
- **Haftalık yaratıcı tema** (1.0, çevrimdışı): gömülü tema listesinden haftalık öneri + foto görevi; gönderim yok, ödül yerel.
- **Haftalık meydan okuma** (çevrim içi, 1.6): tema verilir, oyuncu yaratım/bölge fotoğrafı gönderir. **Sıralama yok.** Keşif rafları: yeni, sıcak, rahat, komik, güzel, sıra dışı (tepki türüne göre). Katılım ödülü herkese aynı; vitrine çıkana sadece rozet.

### 3.12 Sosyal, UGC, Güvenlik
> **1.0'da bu bölümün sunucu gerektiren hiçbir parçası yok.** 1.0'daki "sosyal": foto/paylaşım kartı (sistem paylaşım sayfası) + **çevrimdışı plan kodu** (plan 2–4 KB → metin kodu/QR/dosya; alan kişi kendi cihazında içe aktarır, şema+bütçe doğrulaması yerelde) + uygulamaya gömülü **örnek adalar** (salt-okunur ziyaret modunun ilk kullanıcısı). Ad/başlık metinleri yerel filtreden geçer (cihaz içi kelime listesi); Çocuk Modunda kelime seçici. Aşağıdaki tasarım 1.5+ için hedeftir ve veri modelleri şimdiden buna göre kurulur.
- Arkadaş: kod/bağlantı/QR. Ziyaret = adanın **anlık görüntüsünün** salt-okunur gezilmesi (ev sahibi çevrim içi olmak zorunda değil). Ziyaretçi: gez, fotoğraf çek, hazır tepki bırak (8 çıkartma), plan yayınlanmışsa kaydet.
- Gizlilik varsayılanı: ada **sadece arkadaşlar**; herkese açık olmak açık bir tercih. Çocuk Modu: herkese açık kapalı, arkadaş ekleme ebeveyn onaylı.
- **Serbest metin yüzeyi sadece 3 yerde:** ada adı, yaratım adı (24 kr), açıklama (80 kr, v1.1). Boru hattı: istemci ön filtre → sunucu filtre (küfür, nefret, cinsel, kişisel veri: telefon/e-posta/URL deseni, taklit) → **onaylanana kadar sadece sahibine görünür** → şikâyet → insan incelemesi kuyruğu. Çocuk Modunda serbest metin yok: **kelime seçici** (sıfat + isim listesi).
- **Görsel UGC riski:** parçalarla uygunsuz şekil/yazı yapılabilir → herkese açık galeri sadece şikâyet+otomatik inceleme sonrası; şikâyet eşiği aşılınca otomatik gizleme; yayınlama için hesap yaşı + hız sınırı.
- Engelleme, şikâyet, yayın geri çekme, hesap/veri silme (uygulama içinden), KVKK/GDPR/COPPA uyum listesi `docs/33`.

### 3.13 Fotoğraf / Video / Paylaşım
- Foto modu: serbest kamera (yörünge, yükseklik, FOV), UI gizle, saat/ışık seçimi, poz/emote, filtre, çerçeve, başlık + alt yazı, filigran aç/kapa, çıktı oranı seçimi. Derinlik hissi: ucuz tilt-shift (ekran-uzayı dikey bulanıklık) — gerçek DoF yok.
- **Paylaşım kartları** şablonla otomatik: "Gökhan'ın Adasına Hoş Geldin", "Benim yaptığım: Rüya Fenerim". Kırpma gerekmez; sistem paylaşım sayfası (Instagram/TikTok/X/Facebook/WhatsApp/Discord hepsi buradan).
- Video: v1.1'de 6–10 sn **otomatik yörünge klibi** (kamera yolu şablonları); kayıt yerel eklentiyle (ekran kaydı API'si), WebView `MediaRecorder` yedeği. Risk: §14.
- Derin bağlantı (1.5+): paylaşılan kart → ada ziyaret bağlantısı. 1.0'da kartta yalnızca oyun adı ve amblem; bağlantı/URL yok (K14: çocuğun gördüğü yüzeyde dış bağlantı yok).
- QR: yalnızca **gösterilir** (plan kodu/ada kartı); 1.0'da QR okuma ve kamera izni yok — kod yazarak veya dosya ile içe aktarma.

### 3.14 Oyun Sonu
"Her şeyi açtım" cevabı sayı büyütmek değil: **Usta İşleri** (2.0; çok aşamalı, kendi tasarladığın anıt projeleri; büyük parça bütçesi), mevsim arşivi, koleksiyon nadirleri (gece/hava/mevsim koşullu keşifler), ikinci ada ve biyomlar (2.0), haftalık meydan okuma (1.6), plan yayıncılığı ve takipçi (1.6), tema bölgesi rozetleri, **Ada Günlüğü** (1.1; adanın zaman içindeki fotoğraf arşivi — bağlılık duygusu). Sürüm başına AS tavanı: 1.0: 25 · 1.1: 28 · 1.2: 32 · 1.3: 36 · 1.4: 40 (hepsi çevrimdışı içerik güncellemesi). Tavana ulaşan oyuncu için: CP birikmeye devam eder (yeni sürümde tavan yükselince geriye dönük işlenir). AS 40 sonrası: seviye yok, CP "Ada Defteri" kilometre taşlarına (kozmetik unvan ve rozet) akar, haftalık yaratıcı tema, koşullu keşifler, koleksiyon tamamlama, Serbest Atölye. Prestij/sıfırlama yok.

### 3.15 21 "Vay!" Anı (15, 20 ve 21 numaralılar 1.1+/1.5+/2.0)
1 şişeden çıkan mektup ve adanın ilk ışığı · 2 ilk kıyafet değişiminde karakterin aynaya bakması · 3 ilk binanın "kutudan çıkma" animasyonu · 4 ilk yükseltmede silüetin değişmesi · 5 sis perdesinin kalkıp yeni parselin açılması · 6 ilk kendi yaratımına isim verip plakasının çakılması · 7 ilk gün batımı (müzik katmanı değişir) · 8 gece ışıklarının tek tek yanması · 9 ilk ziyaretçinin tekneyle gelişi · 10 ilk evcil hayvanın peşine takılması · 11 ilk yağmur ve su birikintileri · 12 ilk nadir keşif (ateş böcekleri) · 13 uzaklaşınca adanın bütün olarak görünmesi · 14 ilk paylaşım kartı · 15 arkadaşın bıraktığı çıkartmayı bulmak · 16 ilk planı tek dokunuşla yeniden kurmak · 17 uzmanlaşma seçimi · 18 Gök Kadranı ile zamanı çevirmek · 19 mevsimin adayı bir gecede değiştirmesi · 20 Ada Günlüğü'nde 1. gün ile 30. günü yan yana görmek · 21 ilk Usta İşi'nin açılış töreni.

### 3.16 İlk 60 Dakika ve İlk 7 Gün
| Dakika | Oyuncu ne yapar | Öğrenir | Açılır/ödül | Devam nedeni |
|---|---|---|---|---|
| 0–5 | Şişeye dokunur (ilk dokunuş), karaya yürür (dokun-git), saç+renk+üst seçer, Ev'i kutudan çıkarır | dokunma, kamera çimdiği, yerleştir-onayla | Ev L1, 5 dekor | ada boş, doldurma isteği |
| 5–10 | Bahçe kurar, 3 dekor yerleştirir/döndürür, odun-taş toplar | hayalet, geçerli/geçersiz renk+ikon, geri al | AS 2–3, Sikke | ilk yükseltme görünür |
| 10–20 | Ev L2 (anında), Atölye kurar, ilk zanaat (bank) | yükseltme, tarif | AS 4, Atölye | "kendi nesnen" ipucu |
| 20–30 | **İlk yaratım**: 6–10 parçadan tabela/çardak; adlandırır; ilk fotoğraf (yönlendirilmiş), ilk parsel | editör temel, snap, plan kavramı | 5. parsel, AS 5, foto modu | yeni alan boş |
| 30–45 | Kafe, ilk ziyaretçi ve isteği, günlük 3 öneri tanıtımı | NPC, istek | AS 6–7, Sikke akışı | isteğin ödülü tarif |
| 45–60 | Kütüphane kurar, ilk araştırmayı seçer, örnek adalardan birini gezer (tek seferlik davet nesnesiyle — Dünya sekmesi AS 8'de belirir; ilk "sosyal" his, atlanabilir); bir sonraki parselin silüeti ve eksikleri görünür | araştırma, başka adalar, sıradaki hedef | AS 7, sıradaki hedefin silüeti | yarım proje |
Kural: duvar yazısı öğretici yok; her adım **parmak hayaleti + karakterin bizzat göstermesi + isteğe bağlı sesli yönlendirme** (cümle yok, K18), her adım atlanabilir, hiçbir menü kilidi 3 sn'den uzun ekranı bloke etmez.

**7 gün (giriş serisi zorunluluğu yok; "oturum n" olarak ilerler):** G1 temel+yaratım · G2 araştırma, arazi boyama, gün/gece keşfi · G3 evcil hayvan, plan kaydet/kopyala · G4 Pazar, yükseklik düzenleme · G5 örnek ada gezisi, plan kodu içe/dışa aktarma (arkadaş ziyareti ve tepkiler 1.5+) · G6 uzmanlaşma, tema bölgesi etiketi · G7 ilk haftalık yaratıcı tema (gömülü; gönderimli meydan okuma 1.6, Ada Günlüğü 1.1). Sistemlerin açılması **AS'ye** bağlıdır, takvime değil; 3 gün girmeyen oyuncu hiçbir şey kaçırmaz.

---

## 4. Yaratıcı Editör ve Yerleştirme (en kritik sistem)

### 4.1 İki katman
- **Ada yerleştirme modu:** nesne/bina/yaratım adaya konur. Basit, çoğu oyuncu burada yaşar.
- **Yaratım Editörü (Atölye):** izole sahnede parçalardan özel nesne kurulur → adlandırılır → `Creation` olur → pişirilir → adaya tek nesne gibi konur → plan olarak saklanır/paylaşılır.

### 4.2 Nesne uzay tanımı (her varlık meta verisinde zorunlu)
`footprint` (hücre maskesi) · `collision` (1–4 AABB/OBB, tamsayı) · `visualBounds` · `interactionPoints[]` (otur, kullan...) · `placementRule` (`ground | surface | wall | water | ceiling | free`; alan değerleri İngilizce, `docs/47`) · `height` · `layer` (zemin kaplaması 0, halı 1, nesne 2, asılı 3) · `rotation` (adım: 90 | 45 | 15 | 1; eksenler: yaw / yaw+90° pitch-roll) · `scaleClass` · `sockets[]` (tip, konum, normal) · `selfSupported` (balon, bulut, asılı fener gibi bilinçli uçanlar) · `overlapClass`.

### 4.3 Yerleştirme doğrulayıcı
Saf fonksiyon: `validate(state, candidate) → {status, reasons[], fixes[]}`. Durumlar ve davranış:

| Durum | Anlam | Onay? | Görsel: renk + **özgün animasyonlu piktogram** (§6.1; yazısız anlaşılır, renk körü güvenli) |
|---|---|---|---|
| VALID | sorun yok | evet | yeşil taban ışıması; nesne hafifçe "oturur" |
| WARNING | izinli ama dikkat (NPC yolu daralıyor, bütçe %90) | evet | sarı; sıkışan minik yürüyen figür / dolan kutu piktogramı |
| OVERLAPPING | yumuşak çakışma (dekor-dekor, izinli sınıf) | evet | sarı; iç içe iki şekil piktogramı |
| INTERSECTING | katı çakışma | hayır | kırmızı; çarpışıp geri seken iki blok; çakışan hacim taralı görünür |
| OCCUPIED | hücre dolu | hayır | kırmızı; dolu hücreler zeminde taralı |
| RESERVED | inşaat/parsel sınırı/NPC giriş noktası | hayır | kırmızı; zeminde çit piktogramı |
| BLOCKED | bir binanın kapı/etkileşim noktasını kapatıyor | hayır | kırmızı; kapıya gidemeyen figür + kapıdan nesneye kesik yol |
| OUTSIDE_ISLAND | açık parsel dışı | hayır | kırmızı; ada kenarı + sis piktogramı, sınır çizgisi parlar |
| FLOATING | hiçbir yüzeye değmiyor | hayır | mor; nesnenin altında zemine uzanan kesik çizgi + "yere indir" düğmesi (aşağı süzülen blok) |
| UNSUPPORTED | değiyor ama zemine bağlı zincir yok | hayır | mor; kopuk bağlantı noktası yanıp söner + "destek ekle" (direk) / "yere indir" düğmeleri |

Her durumun ayrıca kendine özgü **sesi ve titreşim deseni** vardır; okumayan çocuk "neden olmuyor"u görüntü+sesle anlar, tek dokunuş düzeltme düğmesi ne yapacağını canlandırarak gösterir.

- **Çakışma matrisi** `overlapClass × overlapClass` veri dosyasıdır (`overlap-matrix.json`): bitki-bitki serbest, dekor-dekor %40 hacme kadar serbest, katı-katı yasak. "Kontrollü iç içe geçme" böyle sağlanır. Ada sınıflarının tam listesi `docs/16`, editör sınıfları (`structure`, `ghost`) `docs/15`; enum `docs/47`'de tek yerde tanımlıdır.
- Geçersiz aday **asla state'e yazılmaz**; hayalet olarak kalır, iptalde eski yerine döner.
- `fixes[]` tek dokunuşluk çözümlerdir (en yakın geçerli konuma kaydır, yere indir, döndür).

### 4.4 Bağlantı / destek (hibrit, fiziksiz)
- Parçalar **soket**lerle birleşir (tip uyumu: düz-düz, kenar-kenar, direk-delik...). Soket snap'i 12 px ekran yarıçapında mıknatıs.
- Yaratım = **bağlantı grafı** (düğüm: parça, kenar: soket çifti veya yüzey teması). Temas = sınır kutularının ≥%10 yüzey örtüşmesi veya soket eşleşmesi.
- **Destek kuralı:** zemine değen parçalardan BFS; erişilemeyen parça UNSUPPORTED. Konsol/çıkma serbest (gerilme hesabı yok) — yaratıcılık önce.
- Bir parça silinince kopan ada parçaları: **düşmez, kaybolmaz** → mor hayalet olur, banner: "3 parça desteksiz kaldı: [Geri al] [Yere indir] [Destek ekle]". Çözülmeden "Bitir" kapalı; taslak olarak kaydedilebilir.
- Artımlı doğrulama: sadece değişen bileşen yeniden gezilir (150 parça için <1 ms).

### 4.5 Snap ve ızgara hibriti
Öncelik sırası: soket → yüzey (üstüne oturt) → hizalama kılavuzu (komşu kenar/merkez) → ızgara (1, 1/2, 1/4 hücre) → serbest (1/16 hücre çözünürlük). Açı: 90 → 45 → 15 → 1°. Araç çubuğunda tek "mıknatıs" düğmesi: kısa dokunuş aç/kapa, uzun basış ayrıntı. Serbest konum da tamsayı alt-ızgaradadır (K8).

### 4.6 Ölçek sınıfları
| Sınıf | Aralık | Kimler | Neden |
|---|---|---|---|
| FREE | 0.25–3.0 (eksen bazlı, 0.25 adım) | ilkel parçalar (blok, panel, silindir, küre, kama) | tek renk/palet; doku bozulmaz |
| LIMITED | 0.75–1.5 (tekdüze) | bitki, kaya, küçük dekor | çeşitlilik; doku yoğunluğu ve kimlik korunur |
| FIXED | 1.0 | bina, mobilya (etkileşim noktalı), karakter, hayvan, kapı/pencere | animasyon, etkileşim, denge, nesne kimliği |
Negatif/0/NaN ölçek şemada imkânsız (enum adımı). Çarpışma ve ayak izi ölçekle yeniden hesaplanır; ayak izi yukarı yuvarlanır.

### 4.7 Editör işlevleri
Taşı, döndür, ölçekle, çoğalt, aynala, grupla/çöz, çoklu seçim (kement + dokunarak ekle), hizala/dağıt, yükseklik tutamacı, katman sırası, kopyala/yapıştır, sil, renk/malzeme (palet + Sanat Stüdyosu kaplamaları), kilitle, gizle, simetri modu (X/Z), şablonlar, plan olarak kaydet. İleri araçlar araştırmayla **kademeli** açılır (yeni oyuncu 6 düğme görür).

### 4.8 Bütçeler ve "Yaratım Sağlığı"
- Yaratım başına parça: 40 → 80 → 150 (MVP) → 300 (v1.2). Boyut kutusu: 8×8×12 hücre (Usta İşi: 16×16×20).
- Ada bütçesi: **Detay Puanı** (her nesnenin `cost`u: üçgen+çizim ağırlığı). AS ile büyür: 300 → 3.000 yerleştirilmiş nesne eşdeğeri. Gösterge her zaman görünür, %90'da sarı.
- **Sağlık göstergesi** (yeşil/sarı, asla "kötü" demez): parça sayısı, desteksiz parça, aşırı iç içe geçme (z-fight riski: eş düzlemli yüzey tespiti → otomatik 1 birim öteleme önerisi), karmaşıklık. Sadece bilgi ve tek dokunuş düzeltme; puan/ceza yok.

### 4.9 Pişirme (bake) ve plan
- "Bitir"de parçalar materyal başına birleştirilir, iç yüzeyler ayıklanır, LOD1 (basitleştirilmiş) ve gölge vekili üretilir (Web Worker). Adada yaratım = 1–2 çizim çağrısı; aynı yaratımın kopyaları **instanced**.
- Kaynak (parça listesi) her zaman saklanır; düzenlemek için tekrar açılır.
- **Plan (Blueprint):** `{formatVer, contentVer, name, parts[{assetId, assetVer, pos, rot, scale, colors, group}], graph, budget, thumb, hash}` → MessagePack + deflate; 150 parça ≈ 2–4 KB. Paylaşım kodu/QR/bağlantı.
- **Geriye uyum:** varlık kimlikleri **asla yeniden kullanılmaz ve silinmez**. Kaldırılan varlık `deprecated` olur + `remap` tablosu (yerine geçen varlık ve dönüşüm). Yükleyici sırası: aynı sürüm → remap → **görünümü koruyan miras mesh** → gri yer tutucu + "miras parça" etiketi. Sessiz silme yok.
- Başkasının planını kurmak için: parçaların tarifleri sende olmalı; eksikler listelenir ("3 parça eksik: Kütüphane araştırması").

### 4.10 Geri al / yinele / kaza önleme
- Her kullanıcı jesti **tek bileşik komut** (20 nesneyi taşımak = 1 undo). Geçmiş: oturum başına 100 adım, editörde 200; mod değişse de korunur, uygulama kapanınca son 20 adım saklanır.
- Silme → **Geri Dönüşüm Kutusu** (7 gün, 200 öğe). ≥10 parçalı yaratım, bina ve plan silme onay ister. Plan silme kutuya gider. İstisna: bina kurma/yükseltme/uzmanlaşma geri alınamaz, Sikke iadesi yoktur; kurmadan önceki onay adımı bunun güvencesidir (docs/46 §3.3).
- "Bölgeyi temizle" gibi toplu işlemler: önizleme + otomatik güvenlik anlık görüntüsü.
- Günlük otomatik ada yedeği (son 7) → Ayarlar'dan geri yükle.

### 4.11 Yaratıcılık katmanları: çocuk için de yetişkin için de
**İlke:** alt sınır çok alçak (4 yaşında çocuk ilk dakikada bir şey yapar), üst sınır çok yüksek (yetişkin haftalarca süren bir eser kurar), duvar yok (aynı sistem, aynı parçalar; kademeler arasında serbest geçiş, yaşa göre kilit yok).

**Üç kademe, tek editör**
| Kademe | Kim için | Ne görür |
|---|---|---|
| **Kolay Yapı** | 4+ / ilk kez | Büyük parçalar, yalnızca mıknatısla takma, 6 düğme, otomatik destek; "yanlış" yapılamaz |
| **Serbest Yapı** | 7+ / alışan | Serbest konum, döndürme, ölçek, renk/desen, çoğalt, aynala, grupla, şekil tutamaçları |
| **Usta Yapı** | meraklı / yetişkin | Hassas itme, simetri (eksen + N'li dairesel), dizi/dairesel/yol boyunca çoğaltma, özel kılavuz çizgileri, iç içe modüller, kat kesiti, palet yönetimi |

**Yaratıcılığı büyüten sistemler (1.0)**
- **Bedelsiz oyuncak kutusu:** temel parçalar sınırsız (K20). "Malzemem bitti, yapamıyorum" anı yaratıcı editörde yaşanmaz.
- **Serbest Atölye:** açılmış her parça ve dekorla **bedelsiz** deneme alanı; beğenilen eser adaya taşınırken yalnızca özel parçaların malzemesi istenir, eksikler resimli gösterilir, taslak kaybolmaz.
- **Şekil tutamaçları (prosedürel parçalar):** parçalar sabit model değil reçete olduğundan oyuncu biçimi değiştirir: uzat, incelt, eğ/kavis ver, köşe yuvarlaklığı, çatı eğimi, kemer açıklığı, basamak sayısı. Her tutamaç güvenli aralıkta ve adımlıdır (K8); sonuç yine tek pişmiş mesh. Az parçayla çok biçim → hem yaratıcılık hem performans.
- **Renk ve desen özgürlüğü:** tam palet ilk günden açık; her parçada 1–3 renk kanalı; desenler (çizgi, puan, kareli, dalga) parametrik; kendi paletini kaydet; damlalıkla renk al.
- **Resim Tahtası:** parmakla çizim (64×64, palet renkleri, kalın yuvarlak fırça, simetri ve damga yardımı) → bayrak, tabela, tablo, halı, tişört baskısı olur. Okumayan çocuğun "adı" da kendi çizdiği amblem olabilir. Çizimler küçük palet-indeksli veri olarak kayıtta durur (birkaç yüz bayt).
- **Canlandır:** parçaya hazır davranış tak — dön, sallan, zıpla, yanıp sön, ses çıkar, dokununca aç/kapa, parçacık saç. Yel değirmeni, atlıkarınca, müzik kutusu, kapısı açılan ev böyle doğar. Yaratım başına en çok 8 hareketli parça (performans); hareketli parçalar pişirmede ayrı tutulur.
- **Aç ve değiştir:** katalogdaki hazır nesnelerin büyük bölümü aynı parçalardan kuruludur → editörde açılır, sökülür, değiştirilir, kendi sürümün olarak kaydedilir. Hazır nesne hem ürün hem **ders**tir.
- **İç içe modüller:** bir yaratım başka yaratımın parçası olabilir (pencere modülü → ev → sokak). Modül değişince kullanan eserler güncellenir (isteğe bağlı); render'da instanced → büyük eserler ucuz.
- **İlham kartları (resimli, puansız):** "bir köprü", "en yüksek kule", rastgele üçlü ("kırmızı + tekerlek + kuş"). Doğru cevap, süre, puan, karşılaştırma yok; yapınca kart deftere yapışır.
- **Yaşayan eser (1.1):** adaya konan yaratımlara oturma/ışık/ses noktası atanır; ada sakinleri ve hayvanlar onları **kullanır ve tepki verir** (çocuğun yaptığı banka NPC oturur). Müze'de (1.1) kendi eserlerin sergilenir; Ada Defteri'nde portfolyo (1.0).
- **Sihirli destek parçaları:** balon, bulut, ip, mıknatıs taşı gibi kendinden destekli parçalar → "havada duran" fikirler destek kuralını bozmadan yapılır.
- **Arazi ve bölge yaratıcılığı:** boya, yükseklik, su, bitki fırçası; tema zorlanmaz, parçalardan doğar.
- **Karakterde yaratıcılık:** her parçada serbest renk, kendi çizdiğin baskı, kayıtlı kıyafetler; evcil hayvan için de aynısı.
- **Güven ağı:** geniş geri al (§4.10 sınırları: oturumda 100, editörde 200 adım), otomatik taslak kaydı, 200 yerel plan yuvası (paraya bağlı değil), çöp kutusu. Denemek bedelsiz ve geri dönüşlüdür.

**1.1–1.2'de gelenler:** **Ezgi Kutusu** (pentatonik ızgara sıralayıcı — ne basılsa kulağa hoş gelir; ada müziği ve müzik kutusu parçalarına bağlanır) · **Sahne modu** (karakter, sakin ve hayvanlara poz verip çok kareli resimli öykü/çizgi roman sayfası) · **Kural blokları** (resimli "olunca → yap": dokununca/gece olunca/biri yaklaşınca → dön/ışık yak/ses çal; yazısız, 2 bloklu basit mantık) · kumaş/duvar kâğıdı için **desen üreteci** (kaleydoskop simetrisi) · Yaşayan eser · daha büyük bütçeler. **Usta İşleri 2.0.**

**Bilinçli olarak olmayanlar:** puanlama, yıldız, "daha iyi yapabilirsin", başkalarıyla karşılaştırma, süre baskısı, yaratımı zorunlu kılan görev (öneri var, zorunluluk yok), parça/araç satışıyla yaratıcılığı kısma.

**Ölçüt:** oynatma testlerinde (a) 4–6 yaş çocuk 10 dakikada yardımsız, tanınabilir bir şey kurup ad/amblem veriyor; (b) yetişkin 30 dakikada hazır katalogda **olmayan** bir eser çıkarıyor; (c) iki oyuncunun aynı İlham kartına yaptığı eserler belirgin biçimde farklı.

---

## 5. Kamera, Girdi, UI/UX

### 5.1 Kamera
- Perspektif, **dar FOV (25°)** → izometrik/minyatür his, ama derinlik ve yörünge doğal. Varsayılan eğim 40°, yaw 45°.
- Yakınlaşma: hedefe mesafe 3 m (parça hassasiyeti) ↔ ada boyutuna göre "tüm ada" + %15. Eğim 15°–80°; hedef noktası ada sınır kutusuna kıstırılır; kamera yüksekliği ≥ arazi + 0.5 m (yer altına giremez).
- Yumuşatma: kritik sönümlü yay (konum 0.12 sn, zoom 0.10 sn), bırakınca atalet; "azaltılmış hareket" ayarında atalet kapalı.
- Tek parmak sürükle = kaydır · çimdik = zoom · iki parmak burma = yaw (15°'lik yumuşak snap seçeneği) · iki parmak dikey = eğim · çift dokun = odakla · pusula düğmesi = sıfırla · genel bakış düğmesi. Sinematik/yörünge kamera foto modunda.
- Seçili nesne ile kamera arasındaki duvar/ağaç **soluklaştırılır** (kamera sıkışmaz).

### 5.2 Jest çakışma çözümü (durum makinesi)
- **Kural 1:** Nesne taşımak için önce **seçmek** gerekir (dokun). Seçili olmayan nesne üzerinde sürükleme her zaman kameradır → kazara taşıma imkânsız.
- **Kural 2:** Seçili nesnede sürükleme, 8 px eşiği + 120 ms sonra başlar.
- **Kural 3:** İkinci parmak indiği an aktif nesne jesti **iptal edilir** (nesne eski yerine) ve kamera jestine geçilir.
- **Kural 4:** Uzun basış (350 ms) = hızlı al-taşı kısayolu (titreşimle teyit).
- **Kural 5:** Parmak nesneyi örtmesin: sürüklenen nesne parmağın 48 px üstünde gösterilir + kenara yaklaşınca otomatik kaydırma.
- Dokunma hedefi min **48×48 dp**, aralarında ≥8 dp. Sol/sağ el düzeni ayarı (araç çubuğu tarafı).

### 5.3 Bilgi mimarisi
Brifteki 11 sekme yerine **4 alt düğme + bağlamsal**:
- **Ada (HUD):** üstte AS + Sikke/İlham (İnci sadece mağazada), solda tek görev balonu, altta 4 düğme.
- **Kur** (yerleştirme + katalog + envanter tek yerde; Atölye editörüne geçiş)
- **Ben** (karakter, gardırop, eğilimler, hayvanlar)
- **Defter** (görevler, koleksiyon, başarım, Ada Günlüğü)
- **Dünya** — 1.0'da: örnek adalar + plan kodu içe/dışa aktarma + haftalık tema (AS 8'de belirir). Arkadaşlar/ziyaret/meydan okuma/harita alt sekmeleri **özellik bayrağı arkasında hazır, kapalı**; 1.5'te açılır
- Kamera (foto modu) köşe düğmesi; Mağaza ve Ayarlar profil menüsünden; Zanaat ilgili binaya dokununca açılır (ayrı sekme değil).
- Kademeli açılım: yeni oyuncuda sadece **Kur** ve **Ben** görünür.
- **Kur modu UX:** alt sayfa (yarım yükseklik, sürüklenir) → kategori şeridi, arama, filtre (tema, renk, boyut, tür, sahip olunan, yeni), favoriler, son kullanılan. Seçili nesnede **bağlamsal halka**: döndür, çoğalt, yükseklik, ölçek (izinliyse), renk, sakla, sil + onayla/iptal (özgün ikonlar, §6.1). Geri al/yinele her zaman sol üstte.
- **Envanter ölçeği:** sanallaştırılmış liste, etiket tabanlı indeks, otomatik küçük resim; arama yerelleştirilmiş ad + etiket üzerinde.
- Güvenli alan: CSS `env(safe-area-inset-*)`; tüm düzen esnek; en küçük hedef 320×568 dp; metin ölçeği %85–%150; taşma testi otomatik (§9).
- Bildirimler: **1.0'da hiç yok** (zamanlayıcı yok → bildirilecek bir şey yok; bildirim izni istenmez). Çevrim içi dönemde gelirse: isteğe bağlı, ebeveyn alanından, günde en fazla 1. "Seni özledik" türü suçluluk bildirimi yok.
- Erişilebilirlik: ölçeklenebilir UI/metin, renk körü güvenli durum ikonları, yüksek karşıtlık, azaltılmış hareket/efekt, titreşim ayarı, ayrı ses kaydırıcıları, ekran okuyucu etiketleri (menüler), tek elle tam oynanabilirlik, basılı tutma yerine dokun-aç alternatifleri.

### 5.4 Okumadan oynanabilirlik (4+ tasarım kuralları)
**Sınama ölçütü:** tüm metinler boşaltılmış derlemede ("metinsiz derleme") ilk 60 dakika ve tüm temel akışlar tamamlanabilmeli.
- **İkon birincil, yazı ikincil.** Her düğme özgün ikon (§6.1); etiket isteğe bağlı ("Etiketleri göster" — varsayılan: açık, ama düzen etiketsiz de eksiksiz).
- **Göster, anlatma:** öğretici = parmak hayaleti + karakterin hareketi bizzat yapması + nesnenin ipucu animasyonu. Cümle yok. İsteğe bağlı **sesli yönlendirme** (kısa, kayıtlı ses; dil paketinin parçası, 1.0'da Türkçe) — kapalıyken de her şey anlaşılır.
- **Resimli istekler ve görevler:** NPC konuşma balonu = istenen nesnenin render'ı + adet noktaları + ödül resmi. Görev balonu = hedefin resmi + ilerleme halkası.
- **Sayı okumadan miktar:** 1–5 arası nokta/parça dizisi; daha büyük değerlerde dolan çubuk/kavanoz. Maliyet ekranında gereken malzemeler resim olarak dizilir; elinde olanlar **dolu ve parlak**, eksikler **soluk kontur**; eksiğe dokununca kamera onun bulunduğu yere gider. Yeterliyse onay düğmesi canlanır (zıplar), değilse uyur. Rakamlar yine de küçük ikincil bilgi olarak durur.
- **Bekleme yok:** hiçbir yerde sayaç/saat gösterilmez; her onay anında sonuç verir (çocuk "neden olmadı?" diye beklemez).
- **Arama yerine resimle bulma:** kategori = resim, filtre = renk daireleri + boyut silüetleri, "son kullanılan" ve "favori" rafları en üstte.
- **Adlandırma okumadan:** yaratımın adı = oyuncunun seçtiği **amblem** (3 piktogram: ör. deniz + kule + yıldız) + isteğe bağlı yazı. Amblem her yerde (plaka, defter, paylaşım kartı) adın yerine geçebilir.
- **Motor beceri (4–6 yaş):** çekirdek düğmeler **64 dp**; her iki parmak jestinin tek parmak/düğme karşılığı var (yakınlaş/uzaklaş, döndür düğmeleri); sürükleme yerine "dokun-al, dokun-bırak" seçeneği; geniş mıknatıs yarıçapı; yanlış dokunuşun bedeli yok (her şey geri alınır).
- **Kolay Yapı modu (varsayılan başlangıç):** editörde sadece soket mıknatısı ile "lego gibi" üst üste/yan yana takma; serbest konum, ölçek, açı araçları gizli. Parça bütçesi, destek uyarıları aynı ama hepsi resimli. İleri araçlar araştırmayla ve oyuncu isteğiyle açılır — yetişkin için derinlik yerinde durur.
- **Başarısızlık ekranı yok:** "yanlış" sesi yerine yumuşak "olmadı" tınısı + ne yapılacağını gösteren animasyon.
- **Ebeveyn alanı:** ayarlar, satın alma, dışa paylaşım, dışa/içe aktarma, mağaza bağlantıları → **ebeveyn kapısı** arkasında (yazılı/aritmetik kapı; burası bilinçli olarak yazılıdır). Çocuğun gördüğü HUD'da mağaza, fiyat, dış bağlantı yok.
- **Kültürden bağımsız semboller:** onay/iptal için renk+şekil+hareket üçlüsü (yalnızca renk veya yalnızca el işareti değil); harf içeren ikon yok.

### 5.5 Yerelleştirme altyapısı (1.0 Türkçe; her dile hazır)
**Hedef:** yeni dil eklemek = `locales/<kod>/` klasörü bırakmak. Kod, düzen, ikon, derleme betiği değişmez.
- **Dil paketi yapısı:** `locales/tr/{ui.json, content.json, voice/, locale.config.json}`. `locale.config`: yazı yönü (ltr/rtl), yazı tipi yığını, satır yüksekliği katsayısı, satır kırma kipi, sayı/tarih biçimi, arama normalizasyon kuralı. Paketler tembel yüklenir; dil oyun içinde anında değişir (yeniden başlatma yok).
- **Mesaj biçimi:** ICU MessageFormat (çoğul, cinsiyet, seçim, sayı/tarih yer tutucuları). Cümle **asla parçalardan birleştirilmez** (sözdizimi dile göre değişir); değişkenler adlandırılmış yer tutucudur. Anahtar kuralı: `alan.ekran.öğe` — içerik adları `item.<id>.name`.
- **Koda metin gömme yasağı:** lint kuralı UI bileşenlerinde ve core'da ham metin dizgisini derleme hatası yapar; her anahtarın çevirmen notu (`context`, azami uzunluk, ekran görüntüsü bağlantısı) vardır.
- **Yazı sistemleri ve yazı tipleri:** her betik ailesi için aynı "yuvarlak, dost" karakterde yazı tipi yığını tanımlı: Latin (Türkçe dahil tam glif: ğ, ş, ı, İ) · Kiril · Yunan · **Çince (Basitleştirilmiş/Geleneksel) · Japonca · Korece** · Arapça/İbranice (RTL) · Tay/Devanagari (karmaşık şekillendirme). Yazı tipi dil paketiyle gelir (CJK yazı tipleri büyük olduğundan yalnızca o dil seçilince yüklenir ve oyunun kullandığı karakterlere göre **alt kümelenir**; oyuncu adı gibi serbest girişler için sistem yazı tipine düzgün geri düşüş). Metin tarayıcı metin motoruyla (HarfBuzz) çizilir → bitişik/karmaşık betikler doğru şekillenir; 3B dünyadaki yazılar (plaka, tabela) da aynı motordan dokuya basılır.
- **Düzen kuralları:** sabit genişlikli metin kutusu yok; her etiket büyüyebilir/küçülebilir, en fazla 2 satır + otomatik küçültme alt sınırı; Almanca/Fince gibi diller için +%40 genişleme payı, CJK için daha kısa ama daha **yüksek** satır (betik başına satır yüksekliği); CSS mantıksal özellikler (`inline-start/end`) → RTL'de düzen kendiliğinden aynalanır, yön bildiren ikonlar (ileri/geri) aynalanır, evrensel olanlar aynalanmaz. Boşluksuz dillerde satır kırma `Intl.Segmenter` + dile özgü kurallarla; Korecede sözcük bölünmez.
- **Yerele duyarlı işlemler:** büyük/küçük harf `tr` kuralıyla (i/İ, ı/I), sıralama `Intl.Collator`, sayı/tarih `Intl`, çoğul `Intl.PluralRules`. Ad uzunluk sınırları bayt değil **grafem** sayısıyla. Klavye girişinde IME bileşimi (Çince/Japonca/Korece yazım) desteklenir.
- **Arama:** dil başına normalizasyon (Türkçe ı/i, aksan katlama, CJK için karakter eşleşmesi) + dilden bağımsız etiketler.
- **Ses:** sesli yönlendirme ve karakter sesleri dil paketindedir; karakterler sözcük değil "mırıltı dili" konuşur → seslendirme çevirisi gerekmez.
- **Yazıya bağımlı olmama (§5.4) sayesinde** çevrilecek metin hacmi küçüktür; bir dili eklemek ucuzdur.
- **CI'da sürekli test edilen sahte diller** (yayınlanmaz, altyapıyı kanıtlar): `pseudo-long` (%40 uzun, aksanlı) · `pseudo-rtl` (aynalı) · `pseudo-cjk` (Çince karakterlerle doldurulmuş, CJK yazı tipiyle) · `empty` (metinsiz derleme). Doğrulayıcı: eksik/fazla anahtar, yer tutucu uyuşmazlığı, ICU sözdizimi, azami uzunluk aşımı, yazı tipinde eksik glif.
- **Mağaza tarafı:** mağaza metinleri/ekran görüntüleri de dil paketinden üretilir (ekran görüntüsü otomasyonu).

---

## 6. Sanat ve Ses Yönü

- **Kimlik: "Kil ve kâğıt oyuncak kutusu."** Yuvarlatılmış pahlar (min 4 cm yarıçap hissi), hafif asimetri, mat yüzey, ince açık renk kenar ışığı. Doku yerine **palet atlası**: tek 256×256 gradyan doku, tüm nesneler UV ile renge bakar → tek materyal ailesi, yeniden renklendirme bedava.
- **Palet:** 12 ana pastel ton × 4 değer; doygunluk tavanı; arayüz krem zemin + tek vurgu rengi (mercan). Etkileşimli nesneler bir ton daha doygun (okunabilirlik).
- **Işık:** tek yönlü güneş + yarımküre ortam; yumuşak gölge (tek kaskad, ada sınırına sığdırılmış); küçük nesnelerde temas gölgesi lekesi. Günün 4 evresi için renk eğrisi (LUT) + sis tonu. Post: hafif vinyet, isteğe bağlı tilt-shift; bloom yok (min cihaz).
- **Oranlar:** karakter 1.2 m (2.5 kafa), kapı 1.6 m, 1 hücre = 1 m; nesneler %15 "tombul".
- **Animasyon:** squash & stretch, 0.2–0.35 sn, esnek bitiş; yerleştirmede "pıt" zıplaması; binalar kutudan açılır.
- **VFX:** kâğıt konfeti, yumuşak toz bulutu, parıltı; ekranda ≤300 parçacık.
- **Canlılık detayları:** sallanan yaprak (vertex shader), su dalgası, kuş sürüsü, el sallayan karakter, uyuyan hayvan, akşam yanan ışıklar, yağmur/birikinti.
- **Ses:** 7 veri yolu (müzik, ambiyans, UI, inşa, karakter, çevre, etkinlik), ayrı kaydırıcılar. **Katmanlı müzik:** temel döngü + bölge katmanı (etiketlenen bölgeye göre) + gün evresi katmanı + etkinlik katmanı; aralara sessizlik ve varyasyon (tekrar yorgunluğu önlenir). Her yerleştirme malzemeye göre ses (tahta "tık", taş "tok") — oyuncak hissi. Müzik Stüdyosu ile oyuncu katman seçer.

### 6.1 İkon ve sembol sistemi (oyunun ana dili)
**Yasak:** emoji, klavye/Unicode sembolleri, ikon fontları, stok ikon paketleri. Lint kuralı: kaynakta ve içerik dosyalarında emoji/sembol Unicode aralıkları derlemeyi kırar; arayüzde ham karakterle çizilen hiçbir işaret olamaz.
- **Üç ikon ailesi, tek geometri dili:**
  1. **Nesne ikonları** (eşya, malzeme, bina, kıyafet, hayvan, para birimi): gerçek 3B modelin sabit ışık/açıyla **render'ı**. İkon ile dünyadaki nesne birebir aynı şeydir → çocuk tanır.
  2. **Eylem ikonları** (döndür, çoğalt, yükselt, aynala, grupla, geri al, sakla, sil, kamera, mıknatıs…): `tools/icon-forge` ile **koddan çizilen** vektör piktogramlar. Ortak kurallar: 48 birim ızgara, tek köşe yarıçapı ailesi, iki ton dolgu + açık kenar ışığı (oyundaki "kil oyuncak" görünümünün 2B karşılığı), sabit çizgi kalınlığı, 12 temel şekilden (yuvarlak kutu, kapsül, halka, yay, damla, ok gövdesi…) kompozisyon. Her ikon küçük bir **şekil reçetesi**dir → stil sapması imkânsız, yeni ikon dakikalar içinde ve aynı kalitede.
  3. **Durum piktogramları** (geçersiz yerleşim nedenleri, inşaat, hazır, yeni, kilitli, eksik): kısa döngülü **animasyonlu** sahneler (2–4 şekil).
- **Eylem ikonu eylemi canlandırır:** "döndür" ikonu dokununca döner, "çoğalt"tan ikinci şekil çıkar, "yükselt"te şekil büyüyüp kat atar. Basılı tutunca ikon eylemi küçük önizleme olarak oynatır (yazılı ipucu yerine).
- **Kilitli/nasıl açılır:** kilitli öğe silüet olarak görünür; dokununca açan şeyin resmi (bina/araştırma ikonu) gösterilir.
- **Kalite kapıları (her ikon, otomatik + insan):** 24/32/48/64 px okunabilirlik render'ı · **silüet testi** (tek renk dolguda tanınır) · **ayırt edilebilirlik matrisi** (setteki her ikon çiftinin benzerlik skoru eşiğin altında) · renk körü simülasyonu (3 tür) · açık/koyu zemin · **çocuk tanıma testi**: 4–6 yaş 5 çocuktan ≥4'ü "buna basınca ne olur?"u doğru gösteriyor; geçemeyen ikon yeniden tasarlanır.
- **İkon sözlüğü:** `docs/35` §3.14 — her kavramın tek ikonu; aynı kavram iki farklı ikonla, farklı kavramlar aynı ikonla gösterilemez (doğrulayıcı denetler).

---

## 7. Teknik Mimari

### 7.1 Teknoloji seçimi
| Ölçüt | Unity 6 (URP) | Godot 4 | **Web: Babylon.js + Capacitor** |
|---|---|---|---|
| 3D/render | en olgun mobil | yeterli, mobilde daha zayıf | WebGPU/WebGL2; instancing, KTX2, glTF tam; stilize low-poly için yeterli |
| Dokunma | iyi | iyi | Pointer Events; jestler elle yazılır (tam kontrol) |
| Bellek | en öngörülebilir | iyi | **en riskli:** iOS WKWebView süreç sınırı, GC duraksaması → sıkı bütçe + havuzlama şart |
| Yerel API (IAP, paylaşım, bildirim) | eklentiler olgun | eklentiler zayıf | Capacitor eklentileri olgun (Share, Filesystem, Haptics); faturalandırma için StoreKit 2 / Play Billing'i saran ince yerel eklenti |
| UI, yerelleştirme, RTL, metin ölçeği, güvenli alan | zahmetli | orta | **en güçlü** (DOM/CSS) |
| İçerik sıcak güncelleme | Addressables | PCK | **en kolay** (CDN + manifest) |
| Kalıcılık | dosya | dosya | WebView depolaması **güvenilmez** → yerel dosya sistemi eklentisi zorunlu |
| Bu ekiple üretim döngüsü (Claude Code yazar→çalıştırır→ekran görüntüsü→test) | editör bağımlı, kör | metin tabanlı, orta | **tam kapalı döngü** (tarayıcı önizleme + Playwright) |
| Maliyet/lisans | gelir eşiği sonrası ücret | ücretsiz | ücretsiz |

**Öneri: Web yığını.** Bu oyunun ağır yükü fizik/yüksek poligon değil; çok sayıda basit statik nesne + zengin UI + veriyle akan içerik — instancing ve pişirme ile WebGPU/WebGL2 bunu taşır. Asıl belirleyici: bu ekipte her satırın otomatik doğrulanabildiği tek seçenek bu. **Dürüst bedel:** iOS bellek tavanı, GC, video kaydı, ısınma. Bu yüzden karar **Faz 1 spike kapısına** bağlı; geçemezse Godot 4'e dönülür (o noktada kayıp ≤2 hafta; veri şemaları, içerik, araçlar, backend aynen kalır).

Yığın (1.0): TypeScript (strict) · Vite · Babylon.js · Svelte 5 · Capacitor (iOS/Android) · Zod (şema) · MessagePack · Vitest + Playwright · StoreKit 2 (iOS) + Google Play Billing (Android) yerel eklentisi · ICU MessageFormat + `Intl` · kendi geometri kiti (`packages/geo`) + ikon üretici → glTF/meshopt/KTX2 + SVG. **Çevrim içi dönemde eklenir:** Firebase (Auth · Firestore · Cloud Storage · Cloud Functions · Hosting/CDN · App Check).

### 7.2 Katmanlar (bağımlılık yönü tek taraflı)
```
ui (Svelte)  ─┐
render (Babylon) ─┼──► core (saf TS, DOM/Babylon bilmez) ◄── services (sync, analytics, iap, moderation)
input ────────┘            ▲                                      │
                       content (JSON + Zod şemaları)          platform (Capacitor arayüzleri + web sahteleri)
```
- **core/**: `state` (değişmez anlık görüntü + yapısal paylaşım), `commands` (tek yazma yolu), `systems` (island, placement, creation, building, progression, economy, crafting, quest, life, npc, pet, collection, time), `validators`, `events` (tipli olay yolu). Deterministik: zaman ve rastgelelik dışarıdan enjekte edilir → başsız test ve simülasyon.
- **render/**: state olaylarına abone "görünüm"; hiçbir oyun kuralı içermez. Chunk yöneticisi, instancing havuzu, pişirici (worker), kamera, VFX.
- **ui/**: sadece seçiciler (selectors) okur, sadece komut gönderir.
- **platform/**: `Storage, Iap, Share, Haptics, Notifications, Lifecycle, DeviceInfo` arayüzleri; web sahte uygulamaları ile tarayıcıda tam oynanır.
- Kurallar (lint ile zorlanır): core → hiçbir şeye bağımlı değil; sistemler birbirini çağırmaz, komut/olayla konuşur; döngüsel import CI'da hata; içerik kimliği kodda string olarak geçemez (test/öğretici hariç).

### 7.3 Veri modelleri (özet; tam şemalar `docs/47`)
- **İçerik (salt okunur, sürümlü):** `Item`, `Decoration`, `Building{levels[BuildingLevel], specializations}`, `CharacterPart`, `Recipe`, `Resource`, `Currency`, `Quest`, `Event`, `Pet`, `NPC`, `Collection`, `Theme`, `Purchase`. Ortak alanlar: `id` (kalıcı, `ad.kategori.isim`), `ver`, `tags[]`, `unlock{}`, `nameKey`, `deprecated?`, `remapTo?`.
- **Oyuncu durumu:** `Player{id, settings}` · `Wallet{currencies, entitlements}` (tek yazma yolu; 1.5'te sunucu-otoriter olan modül) · `Character{parts, colors, outfits[], affinities}` · `Inventory{recipes, materials}` · `Island{parcels, terrain, zones[IslandZone], objects[IslandObject], level, cp}` · `IslandObject{uid, assetId|creationId, pos, rot, scale, colors, state}` · `BuildingState{level, spec}` (zamanlayıcı alanı yok, K15) · `WorldState{dayPhase, weather, actors[{kind: player|npc|pet, id, pos, activity}]}` · `Creation{id, name, emblem, nameStatus, parts, graph, bakedHash}` · `Blueprint` · `QuestState` · `CollectionState` · `PetState` · `Friend` · `Visit` · `PurchaseRecord`. Tam şemalar `docs/47`.
- İlişkiler: IslandObject → (Item | Building | Creation); Creation → Part(Item)ler; Blueprint = Creation'ın taşınabilir anlık görüntüsü; Recipe → Resource girdileri → Item çıktısı; Quest/Event → koşul ifadeleri (küçük, veri tanımlı koşul dili: `{type:"place", tag:"bench", count:1}`).

### 7.4 Kayıt sistemi
- **Biçim:** `{saveVersion, contentVersion, createdAt, deviceId, seq, checksum, payload}`; payload MessagePack + deflate. Şema Zod ile doğrulanır.
- **Yazma:** komut günlüğü (append-only, her komutta) + periyodik tam anlık görüntü (60 sn / arka plana geçiş / önemli olay). Atomik: geçici dosya → flush → yeniden adlandır. **Son 3 anlık görüntü + günlük yedek 7 adet** tutulur.
- **Açılış:** en yeni anlık görüntü checksum + şema denetimi → günlükten ileri sar → bozuksa bir önceki → o da bozuksa günlük yedek → (1.5+: bulut) → hiçbiri yoksa kurtarma ekranı (destek kodu + ham dosya dışa aktarma). Bozuk **tek nesne** karantinaya alınır, ada yüklenir.
- **Yerel depolama eklentisi (Faz 2):** Capacitor Filesystem fsync, atomik yeniden adlandırma ve boş alan sorgusu sağlamaz; bu üçünü sağlayan ince yerel `Storage` eklentisi Faz 2 kapsamındadır.
- **Android OS yedeği** 25 MB sınırlıdır: yalnızca son anlık görüntü + profil + yetki önbelleği yedeklenir; planlar ve yedek geçmişi dışa aktarma dosyasıyla taşınır (iCloud yedeğinde tamamı).
- **Geçiş (migration):** `migrations[n→n+1]` saf fonksiyon zinciri; her biri için altın dosya testi; eski sürüm kayıtları CI'da sonsuza kadar saklanır ve her derlemede yüklenir. Yeni sürümün kaydını gören eski uygulama: salt-okunur uyarı + güncelle (asla üzerine yazmaz).
- Depolama: Capacitor Filesystem (uygulama veri dizini) — WebView IndexedDB sadece önbellek. Düşük disk: yazma öncesi alan denetimi, küçük resim önbelleğini boşalt, kullanıcıya açık uyarı; kayıt atlanırsa HUD'da kalıcı ikon.

### 7.5 Yerel profil ve yedek (1.0) → bulut, hesap (1.5+)
**1.0 (sunucusuz):**
- Oyunun **tamamı çevrimdışı** çalışır; ağ sadece mağaza satın alma/geri yükleme ve çökme raporu için kullanılır, yokluğu hiçbir şeyi bozmaz.
- **Yerel profil:** ilk açılışta `playerId` (UUID v4) + `deviceId` üretilir; hesap ekranı yok. Bu kimlik 1.5'te hesaba bağlanacak anahtardır.
- **Cihaz değişimi / kayıp koruması (kendi sunucumuz olmadan):** (a) kayıt dosyaları işletim sistemi yedeğine dahil edilir (iCloud cihaz yedeği, Android Otomatik Yedekleme); (b) Ayarlar → **"Adamı dışa aktar / içe aktar"**: tek dosya (`.minik`, imzalı + checksum) sistem paylaşım sayfasıyla Dosyalar/Drive/e-postaya; içe aktarmada sürüm + şema + bütçe doğrulaması, mevcut ada otomatik yedeklenir. (c) Ayarlar'da açık bilgi: "Adan bu cihazda saklanır."
- **Satın alma (iki platform, tek arayüz):** `Iap` arayüzü → iOS'ta **StoreKit 2** (`Product`, `Transaction.currentEntitlements`, imzalı/doğrulanmış işlemler, `Transaction.updates` dinleyicisi, Ask to Buy/bekleyen işlem desteği) · Android'de **Google Play Billing** (güncel Billing Library; `queryProductDetails`, `queryPurchases`, **3 gün içinde acknowledge** zorunluluğu, bekleyen satın alma durumu). Yetkiler her açılışta mağazadan yeniden okunur + yerel önbellek (çevrimdışı erişim; **süresiz** — çevrimdışı oyuncu cezalandırılmaz, çevrim içiyken sessizce yenilenir). "Satın alımları geri yükle" düğmesi. Çift teslim olmaz (ürünler tüketilmeyen, sahiplik ikilidir). Ürün kimlikleri iki mağazada aynı adlandırmayla, içerik tanımındaki `Purchase` kaydına bağlı. Web/geliştirme ortamında sahte `Iap` uygulaması.
- **Hile:** tek oyunculu ve sıralamasız olduğu için 1.0'da hedef *engellemek değil bozulmayı önlemek*: şema + makullük doğrulaması yüklemede çalışır (imkânsız durum → karantina). Zamanlayıcı olmadığı için saat oynamanın kazancı yoktur (yalnızca mevsim etkinliği penceresi etkilenir; kabul edilir). Kayıtta `integrity` alanı tutulur ki 1.5'te sunucu, çevrimdışı dönemden gelen kayıtları makullük denetiminden geçirip kabul edebilsin.

**1.5+ hedef tasarım (şimdiden şemada hazır, uygulaması yok):**
- **Çevrim içi gereken:** İnci satın alma/harcama, ziyaret, yayınlama, etkinlik ödülü teslimi (görev ilerlemesi çevrimdışı birikir). Geri kalan her şey çevrimdışı kalmaya devam eder.
- **Senkron:** cihaz başına `(deviceId, seq)`; sunucuda son anlık görüntü + sürüm vektörü. Tek cihazda normal akış: ileri yükle. **Çatışma** (iki cihaz ayrışmış): otomatik birleştirme yok → iki kart yan yana (AS, oynama süresi, son değişiklik, küçük resim) → oyuncu seçer; seçilmeyen 30 gün yedekte. **Asla sessiz üzerine yazma.**
- Sunucu-otoriter alanlar (İnci, yetkiler) istemci kaydındaki değere bakmaz.
- **Hesap:** misafir başla (anonim kimlik) → istenince ebeveyn hesabı ile bağla (ebeveyn kapısı + onay) → cihaz taşıma, satın alma geri yükleme (StoreKit 2 / Play Billing), hesap silme (uygulama içi, 30 gün geri alma), veri dışa aktarma. Hesap istemi en erken ilk yaratımdan sonra, "adanı güvene al" çerçevesiyle.
- **Hile/güvenlik:** kayıt HMAC (kurcalamayı zorlaştırır, güvence değil); sunucu makullük denetimi (AS'ye göre azami kaynak/nesne, zaman damgası tutarlılığı); tüketilen ürünler geldiğinde satın alma Cloud Functions'ta doğrulanır (App Store Server API / Play Developer API), idempotent teslim; yayınlanan plan sunucuda yeniden doğrulanır (bütçe, şema); uç noktalarda hız sınırı; Firestore/Storage Güvenlik Kuralları her koleksiyonda + App Check; hassas veri tutulmaz (doğum tarihi yerine yaş bandı).

### 7.6 Performans bütçeleri
| Kalem | Min cihaz | Orta | Amiral |
|---|---|---|---|
| FPS | 30 sabit | 60 (uyarlamalı) | 60 |
| Çizim çağrısı | ≤120 | ≤180 | ≤250 |
| Görünür üçgen | ≤150k | ≤300k | ≤500k |
| Doku belleği | ≤96 MB | ≤160 MB | ≤256 MB |
| Toplam süreç belleği | ≤450 MB | ≤650 MB | ≤900 MB |
| Gölge | leke gölge | 1 kaskad 1024 | 1 kaskad 2048 |
| İskeletli karakter | 6 | 10 | 12 |
| Parçacık | 100 | 200 | 300 |
| DOM düğümü (UI) | ≤1200, açık panel dışında render yok | | |
| Soğuk açılış → oynanabilir ada | ≤5 sn | ≤3.5 sn | ≤2.5 sn |
| Kare başına JS | ≤8 ms | ≤6 ms | ≤4 ms |

**Cihaz matrisi:** min iOS 16 / iPhone XR (A12, 3 GB) · min Android 10, 4 GB RAM, WebView ≥ güncel-2 · düşük bellek katmanı 3 GB Android (azaltılmış profil) · orta (SD 7 serisi / iPhone 13) · amiral · tablet (iPad 9, Android tablet). Desteklenmeyen cihaz: açılışta net mesaj, çökme değil.

Teknikler: thin-instance instancing (aynı mesh+materyal), statik chunk birleştirme, palet atlası, KTX2 sıkıştırma, LOD0/1/imposter, frustum + chunk kaba ayıklama, nesne/vektör havuzları (kare başına tahsis = 0 hedefi), iş parçacığı dışı pişirme ve yol bulma, tembel varlık yükleme + LRU boşaltma, kalite profili otomatik seçimi + ısınma/FPS düşüşünde kademeli düşürme, arka planda render durdurma, bellek baskısı olayında önbellek boşaltma.

### 7.7 Büyük ada (100 → 10.000+ mantıksal nesne)
- **Mekânsal bölümleme:** parsel = chunk (8×8). Her chunk: nesne listesi, statik birleşik mesh, instancing tamponları, kirli bayrağı. Mekânsal sorgu: hücre ızgarası hash'i.
- **Temsil katmanları:** yakın = tam nesneler + animasyon · orta = chunk birleşik LOD1, animasyon yok, etkileşim noktası yok · uzak/genel bakış = chunk başına pişmiş düşük detay mesh (tüm ada ≤36 çizim).
- Mantıksal nesne ≠ render nesnesi: state 10.000+ kayıt tutar (tamsayı, ~40 bayt/nesne); render sadece görünür chunk'ları somutlaştırır. Düzenleme sadece ilgili chunk'ı kirletir; yeniden birleştirme worker'da, kare bütçesine yayılır.
- Simülasyon: sadece görünür + komşu chunk'lardaki etkileşimler/NPC'ler etkin.
- Hedefler: 100/500 → her şey tam · 1.000 → orta cihazda 60 fps · 5.000 → min cihazda 30 fps (spike kriteri) · 10.000+ → v2.0 hedefi, uzak chunk akışı ile.
- Yükleme: önce arazi + uzak temsil (≤1.5 sn), sonra kameraya yakın chunk'lar, sonra gerisi; yer tutucu = yumuşak "kutu" silüeti; yükleme ekranı yerine adanın kendisi belirir.

### 7.8 Hata yönetimi ilkesi
Her sistemin tanımlı hata durumu ve düşüşü var; **tek bozuk öğe oyunu düşüremez.** Eksik varlık → yer tutucu + telemetri · geçersiz nesne → karantina · bozuk plan → kısmi yükle + rapor · senkron hatası → yerelde devam + sessiz yeniden deneme (üstel geri çekilme) + durum ikonu · satın alma bekliyor → "işleniyor" durumu, açılışta uzlaştırma, çift teslim yok · ağ zaman aşımı → çevrimdışı mod · kayıt hatası → yeniden dene + kalıcı uyarı · yetersiz kaynak → eksik listesi + nereden bulunur · bellek baskısı → kalite düşür + önbellek boşalt · yarım yükleme → kaldığı yerden. Tam tablo (NEDEN/ÖNLEME/TESPİT/KURTARMA) 28 hata yüzeyi için `docs/56`.

### 7.9 Analitik ve izleme
- Olay adı kuralı: `alan_nesne_eylem` (snake_case, geçmiş zaman yok): `tutorial_step_complete`, `build_object_place`, `creation_finish`, `save_write_fail`, `iap_purchase_start`. Ortak alanlar: oturum, sürüm, AS, cihaz katmanı. Kişisel veri yok, serbest metin yok, anonim kimlik; çevrim içi dönemde olay akışı yalnızca ebeveyn kapısından doğrulanmış profillerden ve ebeveyn onayıyla gönderilir, çocuk profillerinden asla.
- Huni panoları (çevrim içi dönemde): öğretici, ilk yaratım, ilk paylaşım, satın alma. Çökme/performans: 1.0'da mağaza panoları + cihaz içi tanılama; üçüncü taraf çökme SDK'sı hiçbir sürümde varsayılan değildir (çocuk politikaları; ADR ile değişir). Her sistem `diagnostics()` verir (destek kodu ekranı).
- **1.0:** cihazdan dışarı **hiçbir veri çıkmaz** (Sentry/PostHog yok). Çökmeler mağaza panolarından (App Store Connect, Play Vitals) izlenir; ayrıca cihaz içi tanılama günlüğü ebeveyn alanından elle dışa aktarılabilir (destek için). Ürün analitiği olayları aynı `Analytics` arayüzünden **yerel halka tampona** yazılır (hata ayıklama menüsünden ve beta geri bildirim dosyasından okunur); ağ gönderimi çevrim içi dönemde, çocuk politikalarına uygun bir uygulama takılırsa ve ebeveyn onayıyla başlar. Olay adları ve şeması şimdiden sabittir.

### 7.10 Çevrim içi katmana hazırlık (1.0'da yapılan, 1.5'te bedelini ödemeyen işler)
İlke: **1.0 kodunda "online yok" varsayımı hiçbir yerde gömülü olmayacak; sadece servis uygulaması "boş/yerel" olacak.**

| Hazırlık | 1.0'daki hali | 1.5'te yapılacak |
|---|---|---|
| Servis arayüzleri: `AccountService`, `SyncService`, `SocialService`, `EntitlementService`, `RemoteContentService`, `ModerationService`, `Analytics` | `Local*/Null*` uygulamaları; UI ve core sadece arayüzü bilir | `Firebase*` uygulamalarını tak (Auth, Firestore, Storage, Functions), DI kaydını değiştir |
| Kimlik | yerel `playerId` + `deviceId` | misafir kimliği hesaba bağla (aynı `playerId`) |
| Kayıt biçimi | `deviceId`, `seq`, komut günlüğü, sürüm vektörü alanı, `integrity` — hepsi yazılıyor | aynı dosyayı yükle; çatışma ekranı UI'ı eklenir |
| Ada anlık görüntüsü | `.minik` dışa aktarma dosyası = **ziyaret yükünün aynısı** (`IslandSnapshot`) | aynı yükü sunucuya koy/çek |
| Salt-okunur ziyaret modu | **yazıldı ve kullanımda**: gömülü örnek adalar + içe aktarılan anlık görüntüyü "gez" | sadece taşıma katmanı eklenir |
| Plan paylaşımı | çevrimdışı kod/QR/dosya; içe aktarma doğrulayıcısı | aynı doğrulayıcı sunucuda da çalışır (core saf TS → Cloud Functions'ta aynen) |
| Cüzdan modülü | İnci ve yetkiler `wallet` modülünde izole, tek yazma yolu | modül sunucu-otoriter uygulamaya çevrilir, core'un geri kalanı değişmez |
| Veri modelleri | `Friend`, `Visit`, `Reaction`, `nameStatus`, `visibility` şemada tanımlı, boş | doldurulur |
| İçerik teslimi | manifest + hash'li paket biçimi, paketler uygulama içinde | aynı manifest CDN'den |
| Özellik bayrakları | derleme zamanı + yerel yapılandırma dosyası (`flags.json`) | uzaktan yapılandırma aynı anahtarları besler |
| UI | Dünya sekmesinde kapalı alt sekmeler, hesap/gizlilik ayar satırları bayrak arkasında | bayrak aç |
| Moderasyon | yerel filtre + `nameStatus: local_ok` | sunucu filtresi + inceleme kuyruğu |
| Testler | sahte (in-memory) sunucu ile senkron/çatışma sözleşme testleri **şimdiden yazılı** | gerçek backend aynı sözleşme testlerinden geçer |
| Doküman | `docs/40-cloud-sync`, `docs/29-social`, sunucu şeması taslağı ADR olarak yazılı | uygulanır |

Kapsam dışı bırakılan (1.0'da **yazılmayacak**): Firebase projesi, Cloud Functions, Auth akışları, Güvenlik Kuralları, moderasyon kuyruğu, CDN, sunucu izleme.

**Firebase eşlemesi (hedef tasarım, şimdiden veri modeline yansır):** Firestore = küçük ve sorgulanan belgeler (`players/{id}` profil + yetkiler, `friends`, `visits`, `reactions`, yayınlanan plan üst verisi) · **Cloud Storage = büyük ikili dosyalar** (ada anlık görüntüsü `.minik`, plan dosyaları, paylaşım küçük resimleri) — ada durumu Firestore belgesine **sığdırılmaz** (1 MB belge sınırı, okuma maliyeti) · Cloud Functions = doğrulama (plan, satın alma, makullük), moderasyon hattı · Hosting/CDN = içerik paketleri · App Check = sahte istemci engeli. Kayıt biçimimiz zaten tek ikili dosya + küçük üst veri olduğundan bu ayrım 1.0 mimarisinde hazırdır.

**Çevrim içi açılırken vazgeçilmez çocuk koruma şartları (1.5 tasarım sözleşmesi):** çevrim içi özellikler varsayılan **kapalı**, yalnızca ebeveyn kapısı + doğrulanabilir ebeveyn onayıyla açılır · hesap ebeveyne aittir, çocuk profili takma ad + amblemle görünür, gerçek ad/foto/konum yok · arkadaşlık yalnızca **yan yana QR eşleşmesi** veya ebeveynin girdiği kodla; yabancıdan istek gelemez · serbest metin ve sohbet hiçbir zaman yok; iletişim yalnızca hazır çıkartmalar · ziyaret salt-okunur, ziyaretçi ev sahibine ulaşamaz · herkese açık keşif çocuk profillerine kapalı (ne görünür ne yayınlar) · paylaşılan her içerik ön denetimden geçmeden başkasına görünmez · veri asgarisi + ebeveyn panelinden tek dokunuşla silme · çevrim içi kapatılınca oyun eksiksiz çalışmaya devam eder.

---

## 8. İçerik ve Sanat Üretim Hattı

**Yeni bir nesne eklemek = 1 tanım dosyası + 1 varlık; kod yok.**
```
content/items/deco.garden.bench_01.json   ← ad anahtarı, kategori, etiketler, footprint, collision,
                                             sockets, placementRule, rotation, scaleClass, overlapClass,
                                             interactionPoints, unlock, price/recipe, cost(detay puanı)
assets/src/deco.garden.bench_01.geo.ts    ← parametrik geometri reçetesi (packages/geo ile)
```
**Geometri kiti (`packages/geo`, saf TypeScript, deterministik):** yuvarlatılmış kutu, kapsül, süperelipsoid, torna (profil eğrisini döndürme), eğri boyunca süpürme, ekstrüzyon, ofset kabuk, boolean yerine kompozisyon + kırpma, her kenarda pah; palet UV ataması; soket/çarpışma/footprint reçeteden **otomatik** çıkar. Aynı reçete `detay` parametresiyle LOD0/LOD1/imposter üretir (LOD'lar ayrı modelleme değil, aynı formülün kaba hali → her zaman tutarlı). Reçeteler parametre aileleri kurar: tek "bank" reçetesi → uzunluk/ayak/sırtlık/renk varyantlarıyla 12 bank. **Geo Studio** (tarayıcıda çalışan iç araç): reçeteyi canlı önizler, parametre kaydırıcıları, temas sayfası ve ikon çıktısı verir.

`pnpm content:build` hattı (tek komut, CI'da da çalışır):
1. **Üret:** geometri reçetesi → glTF (LOD0, LOD1), pivot taban-merkez, ölçek 1 hücre = 1 m, palet UV.
2. **Türet:** çarpışma kutuları ve footprint mesh'ten otomatik öneri (tanımda elle geçersiz kılınabilir).
3. **Sıkıştır:** Draco/meshopt + KTX2.
4. **Küçük resim:** başsız render, sabit ışık/açı, 256 px, şeffaf zemin → atlaslara paketle. Renk varyantları çalışma zamanında tonlanır. Elle ikon çizilmez.
5. **Doğrula:** şema, benzersiz kimlik, eksik yerelleştirme anahtarı, üçgen bütçesi (küçük ≤300, orta ≤800, büyük ≤2.000, bina ≤6.000), soket tutarlılığı, `unlocks` boş yükseltme, referans bütünlüğü, remap döngüsü.
6. **Paketle:** içerik paketi + manifest (hash'li). **1.0: tüm paketler uygulamanın içinde gelir**, yeni içerik mağaza güncellemesiyle. 1.5+: aynı manifest CDN'den fark olarak iner.

Adlandırma: `alan.kategori.isim_nn` (küçük harf, ASCII), dosyalar kimlikle aynı; yerelleştirme anahtarı `item.<id>.name`. Sürüm: içerik semver, her tanımda `ver`.
Hazır kit kullanılmaz; ilk günden özgün prosedürel set. **Karakter:** beden vekili, iskelet, kıyafet kabukları ve aksesuarlar §3.5.1 sistemiyle koddan üretilir. **Animasyon:** poz anahtarları veri olarak tanımlanır (eklem açıları + yumuşatma eğrileri), yürüyüş/boşta döngüleri prosedürel (faz tabanlı); Geo Studio'da önizlenir. Kalite kapısı: stil doğrulayıcı (palet dışı renk, min pah yarıçapı, oran tablosu, üçgen bütçesi) + temas sayfası onayı. Risk: animasyonun "canlı" hissi koddan zor çıkabilir → G6'da değerlendirilir, gerekirse yalnızca animasyon için dış destek.
1.0 içerik hedefi (ücretsiz içerik): 16 bina × 5 seviye (kalan 8 bina 1.1–1.2), 60 yapı parçası (ilkel + mimari), 180 dekor, 120 karakter parçası, 3 hayvan, 2 tema, 40 tarif, 60 görev, 1 etkinlik paketi. Ücretli paketler bu sayılara **ek**tir (yaklaşık +%20 üretim yükü; `docs/25` kataloğu).

---

## 9. Test, QA, Hata Ayıklama

- **Birim (Vitest):** tüm `core` sistemleri, doğrulayıcı, bağlantı grafı, ekonomi formülleri, migration'lar. Hedef: core satır kapsamı ≥%85.
- **Özellik tabanlı (fast-check):** rastgele komut dizileri → değişmezler: NaN yok, sınır dışı nesne yok, geçersiz durum kaydedilmemiş, undo∘do = kimlik, save→load→save bayt-eşit, kaynak negatif olamaz.
- **Bütünleşik:** başsız oyun döngüsü ile senaryo betikleri (ilk 60 dk botu).
- **UI (Playwright):** kritik akışlar; görsel regresyon; **yerleşim taraması**: 6 ekran boyutu × 5 dil paketi (Türkçe, pseudo-long, pseudo-rtl, pseudo-cjk, empty) × metin ölçeği %150 → taşma/kırpma/üst üste binme otomatik tespit.
- **Kayıt/senkron:** her yazma adımında süreç öldürme enjeksiyonu; bozuk bayt; dolu disk; iki cihaz çatışması; eski↔yeni sürüm.
- **Performans:** sentetik adalar (100/500/1k/5k/10k) ile otomatik kare süresi + bellek; 30 dk sızıntı testi; bütçe aşımı CI'ı kırar.
- **İçerik QA botları:** her nesneyi her desteklenen dönüşte yerleştir · her ölçeklenebiliri uçlarda ölçekle · her planı yükle · her ada durumunu kaydet-yükle · düşük bellek / çevrimdışı / ağ kesintisi / yarım satın alma simülasyonu.
- **Kenar senaryoları:** 1 milyon nesneli kayıt (yükleyici reddeder, çökmemeli) · kayıt sırasında bağlantı kopması · yaratım düzenlerken / yükseltme animasyonu sırasında uygulama kapanması · yerleştirme sırasında cihaz döndürme (tablet) · gruplu yapının silinmesi · eski plan içe aktarma · çevrimdışı ziyaret · eski uygulama sürümü · yetersiz depolama · düşük bellek · gecikmiş satın alma yanıtı · bulut-yerel çatışma · saat geri alma · uçak modunda etkinlik bitişi.
- **Metinsiz derleme testi:** tüm metin anahtarları boş → ilk 60 dk botu + insan testi tamamlanmalı; yazıya bağımlı kalan her ekran hata sayılır.
- **İkon testleri:** §6.1 kalite kapıları otomatik (okunabilirlik render'ları, silüet, ayırt edilebilirlik matrisi, renk körü) + yasak karakter lint'i + ikon sözlüğü tutarlılığı.
- **Oturma testleri:** §3.5.1 ikili kombinasyon × 20 poz iç içe geçme/boşluk ölçümü; yeni her parça CI'da tüm mevcut parçalarla sınanır.
- **Çocuk oynatma testleri:** 4–6 yaş (ebeveyn eşliğinde, 5 çocuk) ve 7–10 yaş ayrı oturumlar; ölçüt: yardımsız ilk bina, ilk kıyafet değişimi, ilk Kolay Yapı yaratımı; takıldıkları her ikon kayda geçer.
- **Satın alma:** sandbox; iptal, bekleyen, iade, geri yükleme, çift dokunma, aile paylaşımı (yalnızca iOS; Google Play uygulama içi ürünleri aile kitaplığına almaz).
- **Cihaz:** matristeki 6 fiziksel cihaz sınıfı (D1–D6, `docs/50`), her sürüm adayı için kontrol listesi. Erişilebilirlik ve yerelleştirme kontrol listeleri.
- **Hata ayıklama araçları (geliştirici derlemesinde gizli menü):** nesne denetçisi, koordinat göstergesi, çarpışma/footprint/soket/bağlantı grafı görselleştirici, FPS/bellek/çizim/etkin nesne göstergesi, kayıt doğrulayıcı, plan doğrulayıcı, kaynak üretici, zaman kaydırıcı, görev hata ayıklayıcı, sentetik ada üretici, ağ/bellek arıza enjektörü, ekonomi simülatörü (CLI).

---

## 10. Kapsam

### 10.1 Dikey dilim (eğlenceyi kanıtlar)
1 karakter (30 parça) · 16×16 ada + 2 açılabilir parsel · 5 bina (Ev, Bahçe, Atölye, Kafe, Depo), Ev ve Atölye L1–3 · 4 ham + 2 işlenmiş malzeme, Sikke, İlham · 8 tarif · 40 dekor · kamera + jest durum makinesi · yerleştirme doğrulayıcı · **Yaratım Editörü çekirdeği** (25 parça türü, soket snap, destek grafı, undo/redo, pişirme, adlandırma) · kayıt/yükleme (atomik + geçiş iskeleti) · foto modu + 1 paylaşım kartı · 1 ziyaretçi NPC · ilk 30 dk akışı · hata ayıklama menüsü.
Ayrıca dilimde: tam oturma sistemi (30 parçada kanıtlanmış), ikon sisteminin ilk 40 ikonu, Kolay Yapı + Serbest Yapı kademeleri, bedelsiz temel parçalar, şekil tutamaçları (uzat/eğ/incelt), renk+desen, Canlandır (3 davranış), Resim Tahtası, metinsiz derleme. §4.11 ölçütleri dilimin başarı ölçütüne dahildir.
**Başarı ölçütü:** 8 oynatma testinden ≥6'sında oyuncu yönlendirmesiz ikinci yaratımını yapıyor; **4–6 yaş 5 çocuktan ≥4'ü metinsiz derlemede ilk binayı, kıyafet değişimini ve ilk Kolay Yapı yaratımını yardımsız tamamlıyor**; oturma testinde 0 iç içe geçme; min cihazda 30 fps; 0 veri kaybı.

### 10.2 Sürüm haritası
| Sürüm | İçerik | Neden / bağımlılık |
|---|---|---|
| **1.0 — Piyasaya çıkış (tamamen çevrimdışı)** | 36 parsel, 16 bina, AS 1–25, tam karakter slotları, **§4.11 yaratıcılık katmanlarının 1.0 listesi** (üç kademe, bedelsiz temel parçalar, Serbest Atölye, şekil tutamaçları, renk/desen, Resim Tahtası, Canlandır, modüller, aç-ve-değiştir, İlham kartları; 150 parça), plan kaydet/yeniden kur + **çevrimdışı plan kodu**, arazi boyama + yükseklik, gün/gece, 8 NPC tipi, 3 hayvan, koleksiyon defteri, görevler, yerel profil, **dışa/içe aktarma yedeği**, mağaza (tüketilmeyen paketler + Kurucu), foto modu + paylaşım kartı, gömülü örnek adalar (ziyaret modu), 1 gömülü mevsim etkinliği, **yalnızca Türkçe + eksiksiz i18n altyapısı (§5.5)**, iOS (StoreKit 2) + Android (Play Billing), zamanlayıcısız ekonomi, Çocuk Modu, erişilebilirlik temeli, **§7.10 hazırlıklarının tamamı** | Çekirdek fanteziyi tek başına taşır; sunucu yok, operasyon yok |
| **1.1–1.2 (çevrimdışı içerik güncellemeleri)** | kalan 8 bina, L6–7, 300 parça, ev iç mekânı, yeni mevsim paketleri, Festival Bileti (tüketilmeyen), yörünge klibi, ilk ek diller (dil paketi olarak: İngilizce + pazar verisine göre); AS tavanı 28 (1.1) ve 32 (1.2) | Mağaza güncellemesiyle; piyasa verisine göre önceliklenir |
| **1.3–1.4 (çevrimdışı; ~1. yıl ve ~18. ay)** | AS tavanı 36 ve 40, 33 ve 36 parsel, yeni koleksiyon kitapları, ikinci mevsim döngüsü, yeni parça aileleri, "Ada Ustası" unvanı | Ömürlük ilerlemenin son basamakları; içerik akışı AS 40'ın ~2 yılda erişilmesini destekler |
| **1.5 — Çevrim içi açılış (yalnızca plan; takvimsiz, ayrı kararla)** | hesap bağlama, bulut kayıt + çatışma ekranı, arkadaşlar, salt-okunur ziyaret, tepkiler, CDN içerik, uzaktan yapılandırma, ürün analitiği, İnci satışı | Karar kapısı: 1.0 metrikleri (tutunma, gelir) devam etmeyi haklı çıkarıyor mu? |
| **1.6** | haftalık meydan okuma (gönderimli), herkese açık keşif rafları, Ada Kulübü | Moderasyon operasyonu olgunlaşmalı |
| **2.0** | İkinci ada/biyomlar, dünya haritası, Usta İşleri, 96×96, plan pazarı (Sikke), iş birlikli inşa izni (arkadaşa özel) | Chunk akışı + sunucu doğrulama |
| **Uzun vade** | Yaratıcı paketleri (topluluk tasarımcıları), mevsim arşivi, tablet/masaüstü sürümü, mod-benzeri tema araçları | — |

### 10.3 Öncelik matrisi (ölçüt: Değer 1–5, Karmaşıklık 1–5, Risk 1–5; öncelik = Değer×2 − Karmaşıklık − Risk, bağımlılık sırası bozulmadan)
| Özellik | D | K | R | MVP | Bağımlılık |
|---|---|---|---|---|---|
| Kayıt sistemi + komut çekirdeği | 5 | 3 | 4 | 1.0 | — |
| Kamera + jest makinesi | 5 | 3 | 3 | 1.0 | — |
| Yerleştirme + doğrulayıcı | 5 | 4 | 3 | 1.0 | çekirdek, kamera |
| Yaratım Editörü + destek grafı | 5 | 5 | 5 | 1.0 | yerleştirme |
| Pişirme + chunk render | 4 | 4 | 4 | 1.0 | editör |
| Karakter slot sistemi | 5 | 4 | 3 | 1.0 | içerik hattı |
| Bina + yükseltme + ilerleme | 4 | 3 | 2 | 1.0 | ekonomi |
| Ekonomi + zanaat + simülatör | 4 | 3 | 3 | 1.0 | içerik şemaları |
| Foto modu + paylaşım kartı | 4 | 2 | 1 | 1.0 | kamera |
| Plan kaydet/yeniden kur | 4 | 3 | 3 | 1.0 | editör, kayıt |
| Arazi düzenleme | 3 | 4 | 3 | 1.0 (boyama önce) | chunk |
| NPC + istekler | 3 | 3 | 2 | 1.0 | yol bulma |
| Hayvanlar | 3 | 2 | 1 | 1.0 (3 adet) | NPC |
| Dışa/içe aktarma yedeği + OS yedeği | 4 | 2 | 2 | 1.0 | kayıt |
| Mağaza + IAP (tüketilmeyen, sunucusuz) | 4 | 2 | 3 | 1.0 | yetki arayüzü |
| Ziyaret modu (yerel) + örnek adalar | 3 | 2 | 1 | 1.0 | chunk render, anlık görüntü |
| Çevrimdışı plan kodu | 3 | 2 | 2 | 1.0 | plan, doğrulayıcı |
| Servis arayüzleri + sözleşme testleri (§7.10) | 2 (şimdi) / 5 (sonra) | 2 | 1 | 1.0 | çekirdek |
| Etkinlik çerçevesi (gömülü paket) | 3 | 3 | 2 | 1.0 (1 etkinlik) | görev, içerik hattı |
| Bulut kayıt + hesap | 4 | 4 | 4 | 1.5 | backend |
| Ziyaret + arkadaş + tepkiler (çevrim içi) | 4 | 4 | 4 | 1.5 | bulut, moderasyon |
| Haftalık meydan okuma (gönderimli) | 4 | 3 | 4 | 1.6 | ziyaret, UGC |
| Herkese açık keşif | 3 | 4 | 5 | 1.6 | moderasyon operasyonu |
| Video klip | 3 | 4 | 4 | 1.1 | foto modu, yerel eklenti |
| Çoklu ada / harita | 3 | 4 | 3 | 2.0 | chunk akışı |

### 10.4 Özellik ağacı (kök dallar; tam derinlik `docs/59`)
```
OYUN
├─ Oyuncu: Karakter(slotlar, renk, kıyafet yuvaları) · Eğilimler · Yaşam/İlham · Hayvanlar · Hesap/Ayarlar
├─ Ada: Parseller · Arazi(yükseklik, boya, su) · Binalar(seviye, uzmanlık, kaplama) · Dekor · Bölgeler · Tema · Zaman/Hava
├─ Yaratım: Parçalar · Soket/Snap · Destek grafı · Editör araçları · Bütçe/Sağlık · Pişirme · Planlar · Adlandırma
├─ İlerleme: CP/AS · Araştırma · Görevler · Koleksiyon · Başarım · Keşifler · Usta İşleri
├─ Ekonomi: Para birimleri · Malzemeler · Zanaat · Pazar · Mağaza · Yetkiler
├─ Canlılar: NPC(program, istek, öykü) · Ambiyans yaşamı
├─ Sosyal: Arkadaş · Ziyaret · Tepki · Meydan okuma · Keşif rafları · Moderasyon · Güvenlik/Çocuk Modu
├─ Sunum: Kamera · Foto/Video · Paylaşım kartları · Ses · VFX
├─ Canlı operasyon: Etkinlik paketleri · İçerik CDN · Uzaktan yapılandırma · Analitik
└─ Temel: Komut çekirdeği · Kayıt/Geçiş · Senkron · Platform · İçerik hattı · Hata ayıklama/QA araçları
```
### 10.5 Bağımlılık grafı
```
İçerik şemaları ─► Komut çekirdeği ─► Kayıt ─► Bulut senkron ─► Hesap ─► Mağaza/IAP
                        │                                  └─► Ziyaret ─► Tepki ─► Meydan okuma ─► Keşif
                        ├─► Ada/Parsel ─► Yerleştirme ─► Bina ─► Yükseltme ─► İlerleme(CP/AS) ─► Görev/Koleksiyon
                        │                     └─► Yaratım Editörü ─► Pişirme ─► Plan ─► Paylaşım
                        ├─► Ekonomi ─► Zanaat ─► Araştırma
                        └─► Karakter ─► Yaşam/İlham ─► Eğilim ;  Yol bulma ─► NPC ─► Hayvan
Kamera ─► Girdi makinesi ─► (Yerleştirme, Editör, Foto modu) ;  Chunk render ─► (Arazi, Büyük ada, LOD)
```

---

## 11. Üretim Süreci

### 11.1 Fazlar ve kapılar (süreler tek kişi + Claude Code için kaba tahmin)
| Faz | İş | Çıktı | Kapı (geçmeden ilerlenmez) |
|---|---|---|---|
| **0 — Doküman** (1 hf) | Bu planı 64 bölümlük üretim dokümanına aç; şemaları yaz; 100+ madde tam biçimde; §15 soruları kapat | `docs/00…64`, `content/schemas` taslağı | **G0:** dokümanlar arası çelişki taraması temiz, açık soru kalmadı |
| **1 — Teknoloji spike** (1 hf) | Boş Babylon+Capacitor kabuğu; sentetik 3.000 nesne + 10 pişmiş yaratım + 8 iskeletli karakter; gerçek cihaz ölçümü | ölçüm raporu | **G1:** min cihazda ≥30 fps, <450 MB, 20 dk'da bellek artışı yok, açılış ≤5 sn. Geçmezse → Godot 4 |
| **2 — Temel** (3 hf) | Repo, CI, core iskeleti, komut/olay, şema+içerik derleyici, kayıt (atomik+geçiş), platform arayüzleri, hata ayıklama menüsü; **geometri kiti + Geo Studio + ikon üretici + stil doğrulayıcı**, ilk 20 nesne ve 40 ikon | başsız çalışan çekirdek + görsel dilin kanıtı | **G2:** özellik tabanlı testler yeşil; kayıt öldürme testleri yeşil; **ikon kalite kapıları ve stil onayı** (ürün sahibi "bu güzel" demeden içerik üretimine geçilmez) |
| **3 — Kamera + girdi + ada** (2 hf) | Arazi/parsel render, kamera, jest makinesi, chunk yöneticisi | gezilebilir ada | **G3:** jest çakışma test listesi %100, 60 fps orta cihaz |
| **4 — Yerleştirme** (2 hf) | Doğrulayıcı, hayalet, snap, halka menü, undo/redo, çöp kutusu | dekor yerleştirme | **G4:** QA botu "her nesne × her dönüş" temiz |
| **5 — Yaratım Editörü** (6 hf) | Soket, destek grafı, üç kademe, araçlar, bütçe, pişirme, adlandırma/amblem, plan; şekil tutamaçları, renk/desen, Canlandır, Resim Tahtası, Serbest Atölye, iç içe modüller, aç-ve-değiştir, İlham kartları | kendi nesneni yap | **G5:** §4.11 ölçütleri (çocuk 10 dk, yetişkin 30 dk, farklılık) tutuyor |
| **6 — Karakter + yaşam** (4 hf) | Beden vekili, katman kabukları, bağlantı çerçeveleri, kapsama kuralları, ağırlık aktarımı, prosedürel animasyon, gardırop, etkinlikler, İlham | tam oturan özelleştirilebilir karakter | **G6:** oturma testi (ikili kombinasyon × 20 poz) 0 hata; temas sayfaları onaylı; animasyon kalitesi kararı |
| **7 — Bina + ekonomi + ilerleme** (3 hf) | Bina/yükseltme, kaynak, zanaat, CP/AS, araştırma, simülatör | oynanabilir döngü | **G7:** simülatör hedef eğrisini ±%15 tutuyor |
| **8 — Dikey dilim cilası** (2 hf) | Foto modu, paylaşım kartı, NPC, ilk 30 dk, ses, VFX | **Dikey dilim** | **G8:** §10.1 başarı ölçütü. Tutmazsa içerik büyütülmez, çekirdek yeniden tasarlanır |
| **9 — MVP içerik + sistemler** (6 hf) | Kalan binalar, arazi düzenleme, gün/gece, hayvanlar, görev/koleksiyon, içerik üretimi | içerik tam | **G9:** içerik doğrulayıcı 0 hata; bütçe testleri yeşil |
| **10 — Mağaza + yedek + çevrim içi hazırlık** (2 hf) | StoreKit 2 + Play Billing yerel eklentisi, tüketilmeyen IAP + geri yükleme (iki mağazada sandbox/test hesabı), yetki önbelleği, dışa/içe aktarma, OS yedeği, Çocuk Modu + ebeveyn kapısı, yerel ziyaret modu + örnek adalar, plan kodu, §7.10 arayüzleri ve sahte-sunucu sözleşme testleri | satışa hazır çevrimdışı oyun | **G10:** satın alma kenar senaryoları yeşil; içe aktarma bozuk/eski/yeni dosya testleri yeşil; uçak modunda tam oynanış testi; sözleşme testleri yeşil |
| **11 — Optimizasyon + erişilebilirlik + yerelleştirme** (2 hf) | Cihaz matrisi, kalite profilleri, yerleşim taraması (Türkçe + sahte diller), Türkçe metin ve ses son okuma | sürüm adayı | **G11:** tüm bütçeler tüm katmanlarda tutuyor |
| **12 — QA + kapalı beta** (3 hf) | TestFlight/kapalı test, 50–200 oyuncu, çökme <%0.5 oturum | beta raporu | **G12:** MVP DoD (§16) |
| **13 — Yumuşak lansman** | 1–2 ülke, metrik izleme, ekonomi ayarı | 1.0 | G13: D1 ≥%40, D7 ≥%15, çökmesiz ≥%99.5 → genel yayın |
| **14 — Çevrim içi katman (1.5)** — *yayından sonra, ayrı karar* | Backend kurulumu, hesap bağlama, senkron + çatışma UI, arkadaş/ziyaret/tepki, CDN, moderasyon hattı, İnci satışı | 1.5 | G14: sözleşme testleri gerçek backend'de yeşil; çevrimdışı dönem kayıtları sorunsuz yükseliyor; kapalı beta |
Toplam ≈ 8 ay (1.0, çevrimdışı). Çevrim içi katman yayından sonra ≈ 8–10 hf.

### 11.2 Çalışma düzeni
- **Repo (tek):**
```
minik/
  docs/                 00-64 üretim dokümanı + kararlar (ADR)
  packages/core/        saf oyun mantığı
  packages/content/     şemalar + tanımlar + derleyici
  packages/geo/         prosedürel geometri kiti (ilkel şekiller, kabuk, torna, süpürme, giydirme)
  packages/render/      Babylon görünümü
  packages/ui/          Svelte
  packages/input/       jest durum makinesi, dokunma/işaretçi soyutlaması
  packages/i18n/        ICU çalışma zamanı, dil paketi yükleyici, yazı tipi yöneticisi, doğrulayıcı
  locales/              tr/ (yayınlanan) + pseudo-long/ pseudo-rtl/ pseudo-cjk/ empty/ (yalnızca test)
  packages/platform/    Capacitor + web sahteleri
  packages/services/    servis arayüzleri + Local/Null uygulamaları (çevrim içi dönemde Firebase uygulamaları buraya)
  packages/testkit/     sahte (in-memory) sunucu + senkron/sosyal sözleşme testleri
  apps/game/            Vite girişi + Capacitor (ios/, android/)
  apps/server/          (1.0'da boş; sadece docs'taki şema taslağı — 1.5'te doldurulur)
  tools/                econ-sim, thumb-baker, icon-forge, geo-studio, fit-tester, synth-island, save-inspector
  tests/e2e/            Playwright
```
- **Her iş birimi:** doküman bölümü → şema/tip → başarısız test → uygulama → tarayıcı önizlemede doğrulama (ekran görüntüsü) → bütçe testi → ADR (karar değiştiyse). Dal başına tek sistem; ana dal her zaman çalışır.
- **CI:** tip denetimi, lint (katman kuralları), birim + özellik testleri, içerik doğrulayıcı, migration altın dosyaları, Playwright, performans bütçesi, paket boyutu.
- **Haftalık ritim:** Pazartesi hedef · gün içi oynanabilir derleme · Cuma cihazda oynatma + metrik kaydı + risk listesi güncelleme.
- **Değişiklik kuralı:** kilitlenen karar (§1) ancak ADR ile değişir; kapsam eklemesi ancak bir şey çıkarılarak yapılır.
- **Sabit maliyetler (1.0):** Apple Developer 99 $/yıl, Google Play 25 $, alan adı (gizlilik politikası sayfası); **sunucu ve SDK maliyeti 0**. Min-cihaz sınıfında 1 Android + 1 iPhone test cihazı.

### 11.3 Yayın sonrası strateji
1. ay: hata/denge yamaları, piyasa verisi (mağaza metrikleri, yorumlar, mağaza çökme panoları) · 2–3. ay: 1.1–1.2 çevrimdışı içerik (binalar, mevsim paketi, tema paketleri) + **çevrim içi karar kapısı** · 4–6. ay: 1.5 çevrim içi açılış (hesap, bulut, ziyaret) → 1.6 meydan okuma + keşif + kulüp · 1. yıl: 1.3 (AS 36); içerik ~1.500 nesne · 18. ay: 1.4 (AS 40) · 2. yıl ve sonrası: 2.0 ikinci ada, yaratıcı paketleri, arşiv; ~3.000+ nesne. Sürüm sırası: 1.0 → 1.1 → 1.2 → 1.3 → 1.4 → 2.0 (çevrim içi katman bu sıradan bağımsız, ayrı kararla). Ritim (1.0–1.x): 3–4 haftada bir mağaza güncellemesi; (1.5+): haftalık meydan okuma, 2 haftada içerik damlası (CDN), 6–8 haftada mevsim.

---

## 12. Varsayımlara İtirazlar (brifteki sorunlu noktalar → öneri)

| Brifteki fikir | Sorun | Öneri / takas |
|---|---|---|
| Ayrı ada seviyesi + oyuncu seviyesi | iki çubuk, belirsiz amaç | Tek AS + Eğilimler (K3) |
| 7 yaşam göstergesi | "angarya değil" hedefiyle çelişir, UI kalabalığı | Tek İlham + etkinlik türü Eğilim XP |
| Premium para birimi + çocuk kitlesi | fiyat gizleme, kazara harcama | İnci sınırlı rol; asıl satış gerçek para fiyatlı paket; İnci→Sikke yok |
| Dekoratif nesneleri serbest ölçekleme | doku/kimlik/çarpışma bozulur | 3 ölçek sınıfı, adımlı |
| "Desteksiz nesne düşsün" seçeneği | fizik maliyeti + oyuncunun işini bozar | Hayalet + tek dokunuş düzeltme; asla kendiliğinden taşıma |
| Arazi düzenleme erken | chunk/yol bulma/ayak izi ile en pahalı etkileşim | Önce boyama, yükseklik AS 14'te, 5 ayrık seviye |
| Hava/ışık/gök düzenleme | sonsuz kombinasyon testi | Ön ayar setleri (Gök Kadranı), serbest kaydırıcı sadece foto modunda |
| Ziyarette inşa izni | griefing, senkron, moderasyon | 2.0'a, sadece arkadaş + ayrı "ortak parsel" + tam geri alma |
| Plan satışı | gerçek para ekonomisi, dolandırıcılık | Sadece Sikke ile ve 2.0'da; MVP'de paylaşım ücretsiz |
| Herkese açık keşif + çocuklar | en büyük moderasyon riski | 1.6'ya; öncesinde arkadaş çemberi (1.5) |
| 7 sosyal platform entegrasyonu (brifteki 6 + genel) | SDK yükü, gizlilik | Sadece sistem paylaşım sayfası |
| Video/replay klip | WebView'da kırılgan | Foto önce; klip 1.1'de yerel eklenti ile, olmazsa "ekran kaydı rehberi" |
| 10.000+ nesne | min cihazda pahalı | Detay Puanı bütçesi + pişirme + uzak temsil; 10k 2.0 hedefi |
| Gün/gece gerçek saate bağlı | saat cezası | Oyun içi döngü + serbest seçim |
| Sezon bileti | FOMO | Süresi dolmayan bilet |
| Manuel kayıt düğmesi | oyuncu "kaydetmezsem kaybolur" sanar | Otomatik kayıt + "Anlık yedek al" düğmesi (adlandırılmış yedek) |
| Katman sıralama (2B kavramı) | 3B'de anlamı belirsiz | 4 sabit yerleşim katmanı + yükseklik tutamacı |
| Serbest döndürme her eksende | imkânsız yönelim, ayak izi hesabı | Yaw serbest; pitch/roll sadece ilkel parçalarda 90° |
| Kafa karıştıran çok mini oyun | kapsam patlaması | MVP'de 2 mini oyun (balık, ritim); diğerleri etkinlik animasyonu |
| Capacitor/web | bellek, GC, kayıt güvenilirliği | Spike kapısı + yerel dosya + sıkı bütçe + yedek plan |

---

## 13. Brifte Olmayan 100 Madde
Biçim: **madde** — neden · aşama [M=MVP, S=MVP sonrası, G=gelecek]. Beş alanlı tam sürüm (teknik + oyuncu etkisi) `docs/57`.

**Tasarım**
1. Ada şekli kişiselleştirme (parsel seçimi) — özgünlüğün en ucuz kaynağı · M
2. Kopya spam'ine azalan CP — optimizasyoncunun adayı çirkinleştirmesini önler · M
3. Kaldırmada %100 iade — yeniden düzenleme cezasız olmalı · M
4. Ada Günlüğü (zaman içinde foto arşivi) — bağlılık, paylaşım · S (1.1)
5. "Sakla" (envantere geri al) ile "sil" ayrımı — kaza önleme · M
6. Yerleşim ön ayarları/yedek düzenler (2 yuva) — deneme cesareti · S
7. Misafir NPC'lerin yaratımlara tepki vermesi — yaratım değer görür · S (1.1, Yaşayan eser)
8. Yaratımlara etkileşim noktası atama (oturulur, ışık verir) — yaratım işlevsel olur · S (1.1, Yaşayan eser)
9. Parça renk paleti kaydetme — tema tutarlılığı · M
10. Damlalık aracı (nesneden renk/parça kopyala) — hız · M
11. Bölge/bitki fırçası (çiçek/ot serpme) — yoğun dekoru tek nesne sayar · M (§4.11)
12. Yol/çit için çizgi-sürükle yerleştirme — tek tek koymak eziyet · M
13. Çit/duvar/yol otomatik köşe birleşimi — görsel bütünlük · M
14. Su kenarı/kıyı otomatik geçişleri — arazi güzelliği · M
15. Işık veren nesnelerin gece bütçesi — performans + atmosfer · M
16. "İlham panosu": örnek yaratımlar — boş sayfa korkusu · M
17. Eksik parça için "nereden bulunur" bağlantısı — takılmayı önler · M
18. Yarım proje hatırlatıcısı (oyun içi, bildirim değil) — sağlıklı geri dönüş · M
19. Oturum sonu doğal durak (proje bitti kutlaması + sıradaki hedefin silüeti; "devam etmelisin" baskısı yok) — tükenmeyi önler · M
20. Uzun oturumda nazik mola önerisi (Çocuk Modu) — sağlık · S
21. Ebeveyn paneli: süre, harcama, sosyal özet — güven · S
22. Karakter için çoklu kıyafet yuvası + hızlı değiştir · M
23. Bina kapı yönü ve NPC erişim doğrulaması — BLOCKED durumu buradan · M
24. Mevsimsel görünüm oyuncu seçimi (yarımküre farkı) — kışı olmayan ülkeler · S
25. Kayıp duygusu yaratmayan etkinlik bitişi (Anı Dükkânı) · S

**UX / girdi**
26. Parmak örtme telafisi (ofsetli sürükleme) · M
27. Kenar otomatik kaydırma · M
28. Hassas mod: nudge okları (1 alt-birim) · M
29. Seçim döngüsü (üst üste nesnelerde dokun-dokun) · M
30. "İçine gir" grup düzenleme · S
31. Yükseklik kesiti/kat görünümü (üst katları gizle) · M
32. X-ışını: nesnenin arkasını gör · S
33. Editörde ölçek referansı (karakter silüeti) · M
34. Tek elle mod (tüm araçlar başparmak yayında) · M
35. Titreşim dili (snap, geçersiz, onay ayrı desen) · M
36. Geri al'ın neyi geri aldığını gösteren kısa etiket · M
37. Boş durum ekranları (envanter boşken yönlendirme) · M
38. Yükleme sırasında oynanabilir kısmi ada · M
39. Arama: yazım hatası toleransı + etiket eş anlamlıları · S
40. Yeni içerik rozetlerinin tek yerde toplanması (nokta enflasyonu yok) · M
41. Çevrimdışı/senkron durumu için sakin gösterge · M
42. Ayarlar'da "bana her şeyi açıkla" öğretici tekrarı · S
43. Tablet için yan panel düzeni · S
44. Harici klavye/fare/oyun kolu temel desteği (tablet, erişilebilirlik) · G
45. Sistem yazı boyutu ve koyu mod uyumu · M

**Teknik**
46. Tamsayı koordinat (K8) · M
47. Deterministik çekirdek + enjekte saat/RNG · M
48. Zamanlayıcısız tasarımda "tek oturumda tüketme" riski — tempo emek/eşiklerle, simülatörle denetlenir · M
49. Saat dilimi/cihaz tarihi değişiminde mevsim etkinliği penceresinin tutarlılığı · M
50. Uygulama arka plan/ön plan yaşam döngüsü (WebGL bağlam kaybı kurtarma) · M
51. WebView sürüm parçalanması (Android) — açılışta yetenek denetimi · M
52. GC duraksamalarına karşı havuzlama ve kare başına sıfır tahsis · M
53. Isınma/termal kısma: uyarlamalı kalite + 30 fps tasarruf modu · M
54. Pil tasarrufu modu algılama · S
55. İçerik manifesti + fark indirme + bütünlük hash'i · M
56. Çekirdek içerik uygulama içinde (ilk oturum ağsız) · M
57. Uzaktan yapılandırma + özellik bayrakları + acil kapatma anahtarı · M
58. Zorunlu güncelleme / asgari sürüm kapısı (nazik) · M
59. Kayıt boyutu büyümesi izleme ve sıkıştırma · M
60. Komut günlüğü sıkıştırma (anlık görüntü sonrası budama) · M
61. Bozuk nesne karantinası · M
62. Pişirme önbelleği (hash ile) — aynı yaratım tekrar pişmez · M
63. Küçük resim önbelleği disk kotası + LRU · M
64. Paylaşım kartı için ekran dışı yüksek çözünürlük render · M
65. Derin bağlantı / evrensel bağlantı yönlendirmesi · S
66. Sunucu şeması migration disiplini + geri alma · M
67. Idempotent sunucu işlemleri (istek anahtarı) · M
68. Sunucu maliyet bütçesi/oyuncu (depolama, çıkış trafiği) · M
69. Yedekli bölge/yedekleme ve felaket kurtarma tatbikatı · S
70. Bağımlılık güncelleme ve WebView/OS beta testi takvimi · S

**Ekonomi / gelir**
71. Bölgesel fiyatlandırma (TR dahil) · M
72. İade/chargeback durumunda yetki geri alma kuralı (yerleştirilmiş eşyalara nazik) · M
73. Aile paylaşımı (yalnızca iOS) ve çoklu cihaz yetki tutarlılığı · M
74. Hediye gönderme (arkadaşa paket) — sosyal gelir, dolandırıcılık riski · G
75. Fiyat çıpası/aldatıcı indirim yasağı iç kuralı · M
76. Ücretsiz içerik oranı hedefi (her mevsimde ≥%50 ücretsiz) · S
77. Enflasyon izleme panosu (ortalama Sikke/AS) · S
78. Balinaya bağımlı olmayan gelir hedefi; ebeveyn alanında aylık harcama sınırı (varsayılan 250 TL) · M
79. Satın alınan içeriğin çevrimdışı erişimi (yetki önbelleği, süresiz) · M
80. Vergi/fatura ve mağaza komisyonu modeli (küçük işletme programı) · M

**Sosyal / güvenlik / hukuk**
81. 1.0'da yaş sorulmaz (K14); çevrim içi dönemde ebeveyn onayı akışı (yaş bandı yerine ebeveyn doğrulaması) · S (1.5)
82. KVKK/GDPR/COPPA veri envanteri, saklama süreleri, silme akışı · M
83. Gizlilik etiketleri (App Store) ve veri güvenliği formu (Play) · M
84. Parçalarla uygunsuz şekil/yazı yapımı (görsel UGC) moderasyonu · S
85. Taklit ve marka/telif içerikli yaratımlar için şikâyet/kaldırma süreci · S
86. Moderasyon kuyruğu aracı + SLA + itiraz · S
87. Toplu şikâyet kötüye kullanımı (brigading) koruması · S
88. Ziyaret bağlantılarının tahmin edilemez ve iptal edilebilir olması · S
89. Tepki spam'i hız sınırı · S
90. Destek kanalı + uygulama içi destek kodu + SSS · M

**İçerik / operasyon / QA**
91. Sözde-yerelleştirme ile taşma testi · M
92. Kültürel uygunluk incelemesi (jest, sembol, renk) · S
93. Türkçe büyük/küçük harf (İ/ı) ve arama normalizasyonu · M
94. Yazı tipi kapsamı (CJK/Arapça) ve alt küme yükleme · S
95. Altın kayıt dosyası arşivi (her sürümden) · M
96. Beta oyuncu geri bildirim düğmesi (ekran görüntülü) · M
97. Sürüm notu/“ne değişti” ekranı · S
98. Mağaza varlıkları hattı (ekran görüntüsü otomasyonu, çok dilli) · M
99. Topluluk yönetimi ve içerik üretici kiti (basın görselleri) · S
100. Oyun kapanırsa plan: çevrimdışı mod garantisi + ada dışa aktarma · G
101. Yapay zekâ destekli içerik üretiminde stil tutarlılık denetimi (palet/oran doğrulayıcı) · M
102. Erişilebilirlik beyanı ve ekran okuyucu test listesi · S
103. Performans gerilemesi için sürümler arası kıyas panosu · M
104. Olay müdahale el kitabı (kayıt bozulması, satın alma kesintisi) · S

---

## 14. En Büyük Riskler

- **Çevrimdışı çıkışın kendi riskleri:** (a) cihaz kaybı/silme = ada kaybı → OS yedeği + dışa aktarma + açık bilgilendirme + haftalık nazik "yedek al" önerisi; (b) sunucusuz IAP korsana açık → kabul edilir; (c) uzaktan acil kapatma/denge ayarı yok → her düzeltme mağaza güncellemesi ister, bu yüzden 1.0 öncesi beta ve ekonomi simülatörü daha kritik; (d) ürün analitiği yok → karar verisi mağaza metrikleri + mağaza çökme panoları + beta/çocuk oynatma testleriyle sınırlı; (e) çevrim içi geçişte çevrimdışı kayıtların kabulü → `integrity` + makullük denetimi + sözleşme testleri şimdiden.
- **4+ ve prosedürel sanatın riskleri:** (a) ikonların çocuklarca anlaşılmaması → çocuk tanıma testi kapısı, ikon sözlüğü; (b) prosedürel modellerin "soğuk/mekanik" görünmesi → stil doğrulayıcı + G2'de ürün sahibi stil onayı + pah/asimetri/renk kuralları; (c) giydirme sisteminin karmaşıklığı → dikey dilimde 30 parçayla kanıt, olmadan içerik büyütülmez; (d) 4 yaş ile yetişkinin aynı editörü kullanması → Kolay Yapı varsayılan, derinlik kademeli; (e) koddan animasyonun cansız kalması → G6 kararı.
- **Teknik:** (1) iOS WebView bellek tavanı → bütçe + spike kapısı + Godot yedeği. (2) Kayıt bozulması → atomik yazma, 3 anlık görüntü, altın dosya testleri. (3) Senkron çatışmaları (1.5) → otomatik birleştirme yok, oyuncu seçer. (4) Plan geriye uyumu → kalıcı kimlik + remap + miras mesh. (5) Android WebView parçalanması → yetenek denetimi + cihaz matrisi.
- **Oyun tasarımı:** (1) Editör çoğu oyuncuya zor gelir → iki katman, 6 düğmeyle başla, İlham panosu, şablonlar; G5 oynatma testi. (2) İlerleme ile özgürlük çatışması → ilerleme parça/araç açar, yerleşimi zorlamaz. (3) Oyun sonu boşluğu → Usta İşleri + meydan okuma + mevsim. (4) Kapsam patlaması → kapılar + "ekle-çıkar" kuralı. (5) İlk 10 dk'da "benim" hissinin gelmemesi → ilk yaratım 20–30. dakikada zorunlu değil ama yönlendirilmiş.
- **Performans:** yoğun adalar (Detay Puanı + pişirme), GC takılması (havuz), gölge maliyeti (tek kaskad/leke), ısınma (uyarlamalı kalite), chunk yeniden birleştirme takılması (worker + kare bütçesi).
- **Ekonomi:** Sikke enflasyonu (valfler + simülatör), reklamsız gelirin yetmemesi (yumuşak lansmanda ARPDAU ölçümü; hedef tutmazsa kulüp öne alınır, güç satışı asla), darboğaz malzemesi (simülatör alarmı), premium hissinin ücretsiz oyuncuyu küstürmesi (ücretsiz oran hedefi), iade/istismar.
- **UX:** jest çakışması, küçük ekranda editör yoğunluğu, menü derinliği, bildirim yorgunluğu, öğretici atlayanların kaybolması.
- **Sosyal/UGC:** uygunsuz şekil/isim, çocuklara ulaşım, moderasyon iş yükü (tek kişi!), taklit/telif, tepki tacizi. Bu yüzden herkese açık yüzeyler 1.6'ya ertelendi ve hepsi bayrakla kapatılabilir.

---

## 15. Kodlamadan Önce Cevaplanacak Sorular (varsayılanla ilerlenir; Faz 0'da kesinleşir)

1. Referans görsel nerede? — *Varsayılan: §6 yönü.*
2. Ekip gerçekten 1 kişi + Claude Code mu; sanat/ses için dış kaynak bütçesi var mı? — *Varsayılan: yok; karakter rig'i için tek seferlik serbest sanatçı önerilir.*
3. Test cihazları — **Eldeki: iPhone 13 mini** (A15, 4 GB; §7.6 "orta" katman, iOS ölçümleri için yeterli). **Eksik:** Android cihaz yok (Android bir çıkış platformu; WebView davranışı iOS'tan farklı) ve min katman cihaz yok. G1 kapısı min cihaz ölçümü ister → Faz 1'den önce **4 GB RAM'li uygun fiyatlı bir Android** (Galaxy A serisi sınıfı, Android 13+) edinilmeli; iPhone XR sınıfı min iOS cihazı yoksa iOS min ölçümü Faz 11'e kadar ertelenir. iOS derlemesi macOS/Xcode ister: **ürün sahibinin Mac'i var.** Çalışma düzeni: geliştirme Windows'ta (web yığını tarayıcıda çalışır, günlük iş burada); Mac yalnızca iOS derleme ve iPhone'a yükleme için. Kod iki makine arasında özel bir git uzak deposuyla taşınır; Mac'te `git pull` → `npx cap sync ios` → Xcode'dan çalıştır. İleride aynı adımlar bulut macOS hattına (GitHub Actions + fastlane → TestFlight) taşınabilir. **Karar (ürün sahibi):** iOS ve Android **paralel geliştirilir** (tek kod tabanı, iki Capacitor projesi her derlemede güncel tutulur); Android cihaz testi sona bırakılır. Bu yüzden G1 kapısı şimdilik iPhone 13 mini + masaüstü tarayıcıda CPU/GPU kısıtlamalı ölçümle geçilir; Android min cihaz ölçümü Faz 11'de yapılır (kabul edilen risk: Android WebView performans farkı geç görülür → azaltma: Android öykünücüsünde düzenli duman testi, bütçelerde %20 pay).
4. ~~Apple/Google geliştirici hesapları~~ — **Hazır** (ürün sahibi teyit etti).
5. ~~Hedef pazar~~ — **Karar verildi:** 1.0 yalnızca Türkçe, iOS + Android; diğer diller dil paketiyle sonra.
6. Mağazada resmen Kids Category / "Aileler için" altında mı listelenecek, yoksa yalnızca kurallarına uyumlu 4+ genel oyun olarak mı? — *Varsayılan: uyumlu tasarla, listeleme kararı yayın öncesi.* Çocuk oynatma testleri için 4–6 yaş 5 çocuğa erişim var mı?
7. Oyunun adı ve marka (alan adı, mağaza adı uygunluğu)? — *Çalışma adı: Minik Ada.*
8. Çevrim içi katman için karar ölçütü ne olacak (hangi indirme/tutunma/gelir eşiğinde 1.5 başlar)? — *Varsayılan: yayından 2–3 ay sonra değerlendirme.*
9. Moderasyonu kim yapacak? — *1.0'da gerekmiyor; 1.5 öncesi cevaplanmalı.*
10. Takvim baskısı var mı (hedef yayın tarihi)? — *Varsayılan: ~8 ay 1.0 (§11.1).*

---

## 16. MVP "Bitti" Tanımı ve Yayın Kontrol Listesi

**1.0 DoD:** §10.2 1.0 satırındaki her özellik çalışır ve dokümante · **uçak modunda baştan sona tam oynanış** (satın alma hariç) · ilk 60 dk akışı bot + 8 insan testiyle doğrulanmış · min cihazda tüm bütçeler (§7.6) · 5.000 nesneli sentetik ada min cihazda 30 fps · çökmesiz oturum ≥%99.5 (beta) · kayıt öldürme/bozma testleri %100 · dışa aktar → başka cihazda içe aktar doğrulanmış (iOS↔Android dahil) · OS yedeğinden geri dönüş doğrulanmış · 2 sürüm geriden kayıt geçişi doğrulanmış · içerik doğrulayıcı 0 hata · yerleşim taraması 0 taşma (Türkçe + pseudo-long/rtl/cjk) · **deneme amaçlı bir dil paketi klasörü eklenince kod değişmeden oyun o dilde açılıyor** · oyunda 0 zamanlayıcı/bekleme · satın alma + geri yükleme kenar senaryoları yeşil · Çocuk Modu + ebeveyn kapısı + "verilerimi sil" çalışır · ekonomi simülatörü 5 profilde hedef eğride · **§7.10 tablosundaki her satır yerinde + sahte sunucu sözleşme testleri yeşil** · **metinsiz derleme testi geçiyor** · **tüm ikonlar §6.1 kalite kapılarından geçmiş, kaynakta 0 emoji/sembol karakteri** · **oturma testi 0 hata (tüm parçalar)** · **4–6 yaş oynatma testi ölçütü tutuyor** · **§4.11 yaratıcılık ölçütleri (a, b, c) tutuyor** · cihazdan dışarı veri çıkmadığı ağ izlemesiyle doğrulanmış · tüm P0/P1 hatalar kapalı.

**Yayın hazır listesi (1.0):** gizlilik politikası + kullanım şartları + veri envanteri (neredeyse boş: cihazda kalır) · mağaza gizlilik formları · yaş derecelendirme anketleri · IAP ürünleri onaylı + bölgesel fiyat · Kids Category / Families politika kontrol listesi (ebeveyn kapıları, dış bağlantı yok, veri toplama yok) · mağaza çökme panoları izleme rutini · destek e-postası + SSS + destek kodu · mağaza görselleri/video (Türkçe) · hızlı yama süreci provası (mağaza hızlandırılmış inceleme) · yumuşak lansman metrik eşikleri (G13) · 1.1 içerik takvimi hazır. *(1.5 için ek liste: uzaktan yapılandırma + acil kapatma, sunucu yedek tatbikatı, olay müdahale el kitabı, moderasyon SLA.)*

---

## 17. Onay Sonrası İlk Adımlar ve Doğrulama

1. `D:\opus55 deneme\minik\` reposunu aç (git init), bu planı `docs/00-ana-plan.md` olarak kopyala.
2. **Faz 0:** `docs/01…64` + `docs/65-arastirma-agaci.md` — brifin 110. bölümündeki 64 başlık sırasıyla (65: Kütüphane araştırma ağacının sahibi doküman); her bölüm "karar / kurallar / veri / hata durumları / test" kalıbında. 24 binanın tam seviye tabloları, tüm Zod şemaları, 28 hata yüzeyi tablosu, 104 maddenin beş alanlı sürümü burada.
3. **G0 doğrulaması:** dokümanlar arası çelişki taraması (para birimi adları, seviye eşikleri, bütçeler tek kaynak tablodan), §15 sorularının kapatılması.
4. **Faz 1 spike** → ölçüm raporu → G1 kararı (web mi Godot mu) ADR olarak yazılır.
5. Sonraki her fazın doğrulaması §11.1'deki kapı ölçütüdür: başsız testler (`pnpm test`), içerik doğrulayıcı (`pnpm content:build`), Playwright akışları + tarayıcı önizlemede ekran görüntüsü, sentetik ada performans koşusu, gerçek cihaz kontrol listesi.
