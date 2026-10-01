# 01 — Yönetici Özeti

> Kapsam: 1.0 (tamamen çevrimdışı çıkış) ana konu. 1.1–1.4 (çevrimdışı içerik güncellemeleri), çevrim içi (1.5+) ve 2.0 yalnızca özet satırlarıyla geçer; ayrıntıları ilgili dokümanlardadır.

## 1. Amaç ve ilkeler

Bu doküman, 64 bölümlük üretim setinin tek sayfalık girişidir. Okuyan kişi 10 dakikada şunları bilmelidir: oyun nedir, kime yapılır, neden farklıdır, 1.0'da ne vardır ve ne yoktur, nasıl para kazanır, nasıl üretilir, hangi kapılardan geçer, en büyük riskler nelerdir.

İlkeler:

- Bu dosya karar **üretmez**, karar **özetler**. Her satır `docs/00-ana-plan.md` içindeki bir K maddesine veya bölüme dayanır.
- Sayılar plandan alınır. Planda olmayan sayı burada verilmez; §8 bu yüzden neredeyse boştur.
- Özet ile ayrıntı dokümanı çelişirse ayrıntı dokümanı değil **ana plan** kazanır; çelişki §5.2 tablosuna eklenir ve G0 kapısında kapatılır.

Ana hedef cümlesi: **"Bana ait minik bir dünya."**

## 2. Kararlar

Ürünü tanımlayan kilit kararlar (tam liste: ana plan §1).

| Karar | Özet | Ürüne etkisi |
|---|---|---|
| K0 | 1.0 tamamen çevrimdışı; sunucu, hesap, bulut kayıt, arkadaş yok | Operasyon ve moderasyon yükü olmadan yayın |
| K1 | TypeScript + Babylon.js + Svelte 5 + Capacitor; yedek Godot 4 | Faz 1 spike kapısına bağlı |
| K2 | Telefonda dikey kilitli; tablette dikey ve yatay | Tek elle oynanış, alt sayfa arayüzü |
| K3 | Tek ilerleme ekseni: Ada Seviyesi (AS 1–40); 10 Eğilim. Ömürlük ilerleme (plan §3.2): ilk oturum hızlı, AS 40 zor ve saygın (aktif ~2 yıl, gündelik ~4–5 yıl); yavaşlık bekleme ile değil yenilik ile | İki XP çubuğu yok |
| K4 | Sikke, İlham, İnci, 10 malzeme, geçici etkinlik jetonu | Her birimin tek amacı var |
| K5 | Ücretsiz, reklamsız; doğrudan fiyatlı kalıcı paketler | Loot box, FOMO, güç satışı yok |
| K6 | Modüler parça + bağlantı grafı + bütçe; pişirme | Sınırlı teknik maliyetle geniş yaratıcılık |
| K7 | Gerçek zamanlı fizik yok; destek = zemine erişilebilirlik | Deterministik, kaydedilebilir |
| K8 | Tamsayı sabit nokta koordinat | NaN, kayma, kayıt bozulması sınıfı yok |
| K9 | Komut deseni | Geri al, kayıt, senkron, analitik tek mekanizma |
| K12 | 1.0'da backend ve veri toplayan SDK yok; StoreKit 2 / Play Billing | Sıfır veri toplama |
| K13 | Tamamen prosedürel geometri ve ikon | Sanatçısız ölçeklenme |
| K14 | Hedef 4+; herkes çocukmuş gibi korunur | Ebeveyn güveni |
| K15 | Zamanlayıcı hiç yok | Bekleme, hızlandırma, süre satışı yok |
| K16 | Gün/gece gerçek saate bağlı değil; 40 dk döngü + Gök Kadranı | Saat cezası yok |
| K17 | 1.0 yalnızca Türkçe; i18n altyapısı eksiksiz | Yeni dil = dil paketi klasörü |
| K18 | Oyunun tamamı yazı okumadan oynanabilir | 4–6 yaş oynayabilir |
| K19 | Emoji, Unicode sembol, ikon fontu, stok ikon yasak | İkon oyunun ana dili |
| K20 | Yaratıcılık önce: temel parçalar sınırsız ve bedelsiz | Diğer kararlarla çelişirse bu kazanır |

## 3. Kurallar ve akışlar

### 3.1 Ürün kimliği

| Alan | Değer |
|---|---|
| Çalışma adı / kod adı | Minik Ada / `minik` |
| Tür | Yaratıcı ada kurma, rahat yaşam, koleksiyon |
| Platform | iOS (iPhone XR ve üstü, iOS 16+), Android 10+ (4 GB RAM; 3 GB azaltılmış profil), tablet |
| Yön | Telefonda dikey kilitli; tablette dikey ve yatay |
| Yaş | 4+ |
| Dil (1.0) | Türkçe |
| Fiyat | Ücretsiz indirme, reklamsız |
| Bağlantı | 1.0'da gerekmez; yalnızca mağaza satın alma ve geri yükleme ağ kullanır |
| Veri | Cihazdan dışarı veri çıkmaz |

### 3.2 Oyun bir paragrafta

Oyuncu bir şişe mektubuyla boş bir adaya gelir. Karakterini giydirir, kutudan çıkan binaları kurar, adayı parsel parsel kendi seçtiği yöne doğru genişletir. Hazır dekorları yerleştirir ve asıl farkı yaratan şeyi yapar: parçalardan kendi nesnesini kurar, ona ad veya amblem verir ve adaya koyar. Ada buna tepki verir: sakinler gelir, yaratımları kullanır, Canlılık Puanı (CP) yükselir, yeni parça, araç ve alan açılır. Hiçbir şey beklemez, hiçbir şey bozulmaz, hiçbir şey kaçmaz.

### 3.3 Döngüler

| Döngü | Süre | Adımlar | Doküman |
|---|---|---|---|
| Çekirdek | 30 sn – 5 dk | YAŞA -> KUR/YARAT -> CANLAN -> AÇ | `docs/06` |
| Meta | gün – hafta | PROJE -> PAYLAŞ -> KEŞFET -> yeni proje fikri | `docs/07` |
| Oyun sonu | ay ve üstü | Usta İşleri (2.0), koşullu keşifler, mevsim arşivi, Ada Günlüğü (1.1) | `docs/63` |

### 3.4 Farklılaştırıcılar

| Fark | Rakip türdeki yaygın durum | Minik Ada |
|---|---|---|
| Oyuncu yaratımı | Yalnızca hazır katalog | Parçalardan kendi nesnen; adlandırma, plan, paylaşım kodu |
| Bekleme | İnşaat ve zanaat sayaçları, hızlandırıcı satışı | Sıfır zamanlayıcı (K15) |
| Okuma | Yazılı görev ve öğretici | Metinsiz derlemede baştan sona oynanır (K18) |
| Gelir | Reklam, loot box, süreli bilet | Doğrudan fiyatlı, kalıcı, tüketilmeyen ürünler (K5) |
| Çocuk güvenliği | Hesap, sohbet, veri toplama | Hesap yok, sohbet yok, veri yok (K12, K14) |
| Ada şekli | Sabit harita | Parsel seçimi oyuncunun; iki ada aynı olmaz |
| Görsel üretim | Sanat ekibi | Prosedürel geometri kiti; ikon gerçek modelin render'ı (K13, K19) |

### 3.5 Hedef kitle özeti

Üç katman aynı oyunda yaşar (ayrıntı `docs/04`): 4–7 (okumadan, tek parmakla, Kolay Yapı), 8–14 (yaratıcı editör, koleksiyon), 15+ (derin editör, tema bölgeleri). Dördüncü paydaş ebeveyndir: satın alma kararı ve güven ondadır. On oyuncu tipinin her biri için en az bir ilerleme kaynağı vardır (`docs/05`).

### 3.6 Sürüm kapsamı

| Sürüm | İçerik özeti | Koşul |
|---|---|---|
| Dikey dilim | 1 karakter (30 parça), 16x16 ada + 2 parsel, 5 bina, editör çekirdeği, foto modu, ilk 30 dk | G8 kapısı |
| 1.0 | 22 parsel (48x48 = 36 parsellik alan baştan hazır), 16 bina, AS 1–25, tam karakter yuvaları, üç kademeli editör (150 parça), Serbest Atölye, Resim Tahtası, Canlandır, plan + çevrimdışı plan kodu, arazi boyama + yükseklik, gün/gece, 8 NPC tipi, 3 hayvan, Ada Defteri, görevler, mağaza (tüketilmeyen paketler + Kurucu Paketi), foto modu + paylaşım kartı, gömülü örnek adalar, 1 gömülü mevsim etkinliği, varsayılan çocuk koruması (ebeveyn kapısından tek tek gevşetilir), dışa/içe aktarma yedeği | G12 (MVP DoD), G13 (yumuşak lansman) |
| 1.1–1.2 | Kalan 8 bina, AS tavanı 28/32, 26/30 parsel, L6–7, 300 parça, ev iç mekânı, Ada Günlüğü, Müze, yaşayan eser, Keşif Balonu, mevsim paketleri, Festival Bileti, yörünge klibi, ilk ek diller | Mağaza güncellemesi |
| 1.3–1.4 | AS tavanı 36/40 (~1. yıl, ~18. ay), 33/36 parsel, yeni koleksiyon kitapları, ikinci mevsim döngüsü, yeni parça aileleri, "Ada Ustası" unvanı (AS 40) | Mağaza güncellemesi |
| 1.5 | Hesap bağlama, bulut kayıt, arkadaşlar, salt-okunur ziyaret, tepkiler, CDN içerik, İnci satışı | Ayrı karar kapısı: 1.0 metrikleri |
| 1.6 | Gönderimli haftalık meydan okuma, keşif rafları, Ada Kulübü | Moderasyon operasyonu |
| 2.0 | İkinci ada ve biyomlar, dünya haritası, Usta İşleri, 96x96, plan pazarı (Sikke) | Chunk akışı + sunucu doğrulama |

1.0'da **bilinçli olarak olmayanlar:** sunucu, hesap, bulut kayıt, arkadaş listesi, canlı ziyaret, sohbet, bildirim, reklam, tüketilen ürün (İnci paketi), abonelik, ürün analitiği gönderimi, video klip.

### 3.7 Gelir modeli özeti

| Kalem | 1.0 | Sonra |
|---|---|---|
| Doğrudan fiyatlı kalıcı paketler (tema dekoru, kıyafet seti, bina kaplaması, hayvan, yaratıcı parça paketi, ada teması) | Var | Genişler |
| Kurucu Paketi (tek seferlik) | Var | Var |
| Festival Bileti (süresi dolmaz) | Yok | 1.1–1.2 |
| İnci satışı | Yok (İnci yalnızca kazanılır) | 1.5 |
| Ada Kulübü | Yok | 1.6 |

Satılan şey **çeşit**tir, **yetenek** değildir. Tüm çekirdek binalar, tüm editör araçları, tüm parseller, temel parça aileleri ve 2 tema ücretsizdir. Her satın alma ebeveyn kapısı arkasındadır; ana HUD'da mağaza düğmesi yoktur. Ayrıntı: `docs/25`.

### 3.8 Üretim özeti

| Başlık | Değer |
|---|---|
| Ekip | 1 kişi (ürün sahibi) + Claude Code; sanat ekibi yok |
| Süre (1.0) | Yaklaşık 8 ay; 14 faz (0–13), her fazın sonunda geçilmeden ilerlenmeyen kapı (G0–G13) |
| En kritik kapılar | G1 (teknoloji spike), G2 (stil onayı), G5 (editör oynatma testi), G8 (dikey dilim) |
| Sabit maliyet (1.0) | Apple Developer 99 $/yıl, Google Play 25 $, alan adı; sunucu ve SDK maliyeti 0 |
| Çalışma kuralı | Doküman -> şema -> başarısız test -> uygulama -> önizleme doğrulaması -> bütçe testi -> ADR |
| Değişiklik kuralı | Kilitli karar yalnızca ADR ile değişir; kapsam eklemesi yalnızca bir şey çıkarılarak yapılır |

### 3.9 Başarı ölçütleri

| Aşama | Ölçüt | Kaynak |
|---|---|---|
| G1 | Min cihazda >= 30 fps, < 450 MB, 20 dk'da bellek artışı yok, açılış <= 5 sn | plan §11.1 |
| G5 | 4–6 yaş çocuk 10 dk'da yardımsız tanınabilir bir şey kurar; yetişkin 30 dk'da katalogda olmayan eser çıkarır; aynı İlham kartına iki oyuncunun eseri belirgin farklı | plan §4.11 |
| G8 | 8 oynatma testinden >= 6'sında yönlendirmesiz ikinci yaratım; 5 çocuktan >= 4'ü metinsiz derlemede ilk bina, kıyafet değişimi, ilk Kolay Yapı yaratımı; oturma testi 0 hata; 0 veri kaybı | plan §10.1 |
| G12 | MVP DoD; çökmesiz oturum >= %99.5 | plan §16 |
| G13 | D1 >= %40, D7 >= %15, çökmesiz >= %99.5 | plan §11.1 |

### 3.10 Doküman haritası

| Grup | Dosyalar |
|---|---|
| Vizyon ve kitle | 01–07 |
| Ada, bina, karakter | 08–13 |
| Yaratıcı editör ve yerleştirme | 14–17 |
| Kamera ve girdi | 18–19 |
| Canlılar ve zanaat | 20–22 |
| Ekonomi ve gelir | 23–25 |
| İçerik sistemleri | 26–28 |
| Sosyal, paylaşım, UGC | 29–33 |
| Sunum | 34–36 |
| Teknik | 37–48 |
| Kalite | 49–51 |
| Kapsam ve yol haritası | 52–55 |
| Risk ve analiz | 56–60 |
| Oyuncu yolculuğu | 61–63 |
| Yayın | 64 |

## 4. Veri

Bu dokümanın kendi çalışma zamanı verisi yoktur. Ürün kimliği, mağaza varlıkları hattı ve sürüm notları için tek kaynak olarak şu kayıt önerilir (şema: `docs/47`, mağaza hattı: `docs/64`).

```json
{
  "productId": "app.minik.ada_01",
  "codeName": "minik",
  "displayNameKey": "app.store.title",
  "ageRating": "4+",
  "orientation": { "phone": "portrait", "tablet": ["portrait", "landscape"] },
  "locales": ["tr"],
  "network": { "requiredForPlay": false, "usedFor": ["iap", "iap_restore"] },
  "dataCollection": "none",
  "minDevice": { "ios": "16.0", "android": "10", "ramGbMin": 3 },
  "asCap": { "1.0": 25, "design": 40 },
  "flags": ["online_off", "notifications_off", "analytics_local_only"]
}
```

## 5. Hata durumları

### 5.1 Ürün düzeyinde en büyük riskler

| Risk | Neden | Önleme | Tespit | Kurtarma |
|---|---|---|---|---|
| iOS WebView bellek tavanı | WKWebView süreç sınırı, GC | Sıkı bütçe, havuzlama, pişirme | G1 ölçüm raporu | Godot 4'e dönüş (kayıp <= 2 hafta) |
| Editör çoğu oyuncuya zor gelir | Üç boyutlu yerleştirme dokunmatikte zordur | Kolay Yapı varsayılan, 6 düğme, İlham kartları | G5 oynatma testi | Dilim cilası öncesi editör yeniden tasarımı |
| İkonlar çocuklarca anlaşılmaz | Yazısız arayüz | İkon kalite kapıları, ikon sözlüğü (`docs/35` §3.14) | 4–6 yaş tanıma testi (5 çocuktan >= 4) | İkon yeniden tasarımı |
| Prosedürel sanat soğuk görünür | Koddan geometri | Stil doğrulayıcı, pah, asimetri | G2 ürün sahibi onayı | Yalnızca animasyon için dış destek |
| Cihaz kaybı = ada kaybı | Sunucu yok | OS yedeği, `.minik` dışa aktarma, nazik yedek önerisi | Destek talepleri | İçe aktarma |
| Tek oturumda içerik tüketme | Zamanlayıcı yok | Emek ve eşik temposu, ekonomi simülatörü | Simülatör "açılım aralığı" raporu | Eşik ve maliyet ayarı (mağaza güncellemesi) |
| Reklamsız gelir yetmez | Küçük kitle, düşük ARPDAU | Kurucu Paketi, paket çeşitliliği | Yumuşak lansman | Ada Kulübü öne alınır; güç satışı asla |
| Kapsam patlaması | 64 bölüm, tek kişi | Kapılar, ekle-çıkar kuralı | Haftalık risk listesi | Sürüm haritasına erteleme |
| Uzaktan düzeltme yok | 1.0'da uzaktan yapılandırma yok | Beta ve simülatör | Mağaza panoları | Hızlandırılmış mağaza incelemesi |

Tam tablo: `docs/56`.

### 5.2 Ana planda bulunan çelişki ve boşluklar (G0'da kapatıldı)

| # | Konum | Çelişki / boşluk | G0 kararı |
|---|---|---|---|
| 1 | §3.2 zaman eğrisi "3 gün: arkadaş kodu/ziyaret", §3.16 "G5 arkadaş ziyareti, tepkiler" ile K0 | 1.0'da arkadaş ve ziyaret yok | G0'da kapatıldı: arkadaş, ziyaret, tepki, bulut kayıt, hesap 1.5; 1.0 karşılığı: plan kodu içe aktarma AS 8'de, örnek adaların tamamı AS 14'te (aktif profilde 3–7. gün arası; `docs/62`) |
| 2 | §3.16 "G7 ilk haftalık meydan okuma" ile §3.11 | Gönderimli meydan okuma 1.6 | G0'da kapatıldı: gönderimli haftalık meydan okuma 1.6; 1.0'da gömülü, gönderimsiz haftalık yaratıcı tema (ilk tema en geç 7. gün, AS 15'e kadar Dünya sekmesinden; Meydan tema panosu AS 17) |
| 3 | §3.2 "30 gün AS 27", "6 ay AS 40" ile §10.2 "1.0: AS 1–25" | 1.0 tavanı 30. günden önce dolar | Ürün kararıyla güncellendi (ömürlük ilerleme): AS tavanı 1.0 = 25, 1.1 = 28, 1.2 = 32, 1.3 = 36, 1.4 = 40; parsel tavanı 22 / 26 / 30 / 33 / 36; zaman eğrisi 7 gün AS 15, 30 gün AS 20, 90 gün AS 25 ve 22 parsel, 1 yıl AS 33–34, 2 yıl AS 40; tavan sonrası CP birikir, tavan yükselince geriye dönük işlenir; AS 40 sonrası CP Ada Defteri kilometre taşlarına akar |
| 4 | §3.2 "6 ay: Usta İşleri", §4.11 "1.1–1.2'de Usta İşleri", §10.2 "2.0: Usta İşleri" | Üç farklı sürüm | G0'da kapatıldı: Usta İşleri 2.0 |
| 5 | §8 "MVP içerik hedefi: 24 bina x 5 seviye" ile §10.2 "1.0: 16 bina" | Bina sayısı | G0'da kapatıldı: 1.0 = 16 bina (Ev, Atölye, Depo, Usta Kulübesi, Bahçe, Koru & Taş Ocağı, Hayvan Köşesi, İskele, Kütüphane, Laboratuvar, Gözlemevi, Müzik Stüdyosu, Spor Sahası, Kafe, Pazar, Meydan); 1.1: Terzi, Liman, Müze, Sanat Stüdyosu; 1.2: Sera, Foto Stüdyosu, Plaj & Havuz, Oyun Parkı (`docs/10`) |
| 6 | §3.16 "tek cümle + parmak hayaleti" ile K18 ve §5.4 "cümle yok" | Öğretici metni | G0'da kapatıldı: cümle yok (K18); isteğe bağlı sesli yönlendirme (`docs/61`) (bu dosya uyumlu) |
| 7 | §3.16 "45–60: döndüğünde hazır" ile K15 | "Dönünce hazır" mekaniği yasak | G0'da kapatıldı: "dönünce hazır" yok (K15); "sıradaki hedefin silüeti" olarak yorumlanır (bu dosya uyumlu) |
| 8 | §5.3 "Dünya sekmesi AS 8'de belirir" ile §3.16 "45–60 dk (AS 7) örnek ada gezisi" | Sekme henüz yok | G0'da kapatıldı: 45–60. dakikada tek seferlik davet nesnesiyle bir örnek ada gezilir (atlanabilir; `docs/61`); Dünya sekmesi AS 8'de belirir; örnek adaların tamamı ve plan kodu dışa aktarma AS 14'te (`docs/62`) |
| 9 | §3.2 "3 saat: Kütüphane + araştırma" ile §3.16 "45–60 dk: Kütüphane kurar" | Zamanlama | G0'da kapatıldı: Kütüphane L1 60. dakikada (AS 7); 3. saat (AS 10) = ilk araştırma dalı (bu dosya uyumlu) |
| 10 | §7.3 `BuildingState{level, spec, timer}` ile K15 | `timer` alanı | G0'da kapatıldı: `BuildingState{level, spec}`; `timer` alanı yok (`docs/47`) |
| 11 | §12 ve §14 "herkese açık keşif 1.2'ye" ile §10.2 "1.6" | Sürüm | G0'da kapatıldı: herkese açık keşif 1.6 |
| 12 | §13 madde 4 "Ada Günlüğü: S (MVP sonrası)" ile §3.16 G7 ve §5.3 Defter | Ada Günlüğü sürümü | G0'da kapatıldı: Ada Günlüğü 1.1 |
| 13 | §3.2 zaman eğrisi | Hangi oyuncu profili için olduğu yazılı değil | G0'da kapatıldı: "aktif" profil (~3x30 dk/gün), kümülatif oynanan süre (`docs/62` §8) |
| 14 | §11.1 "yaklaşık 8 ay" ile §15 "yaklaşık 9 ay MVP" | Süre | G0'da kapatıldı: 1.0 yaklaşık 8 ay (Faz 0–13) |
| 15 | §3.9 ve K14 | "Çocuk Modu" anahtarının varsayılanı ve kapsamı tanımsız | G0'da kapatıldı: Çocuk Modu ayrı bir mod değil, varsayılan durumdur; 1.0'da yaş sorulmaz; ebeveyn kapısından geçen yetişkin tek tek gevşetir (serbest metin ad, paylaşım sayfası, dışa/içe aktarma); gevşetmeler cihazda kalır, tek dokunuşla sıfırlanır (`docs/04`) |
| 16 | §12 "MVP'de 2 mini oyun (balık, ritim)" ile §3.3 Keşif Balonu mini oyunu | Mini oyun sayısı | G0'da kapatıldı: 1.0 mini oyunları 2 (balık: İskele, ritim: Müzik Stüdyosu); Keşif Balonu 1.1 (Liman ile) |

## 6. Test ve kabul ölçütleri

- Bu dosyadaki her sayı ana planda aynı değerle bulunur (elle çapraz okuma + G0 çelişki taraması).
- §3.6 tablosu `docs/52`, `docs/54`, `docs/55` ile satır satır uyuşur.
- §5.2 tablosundaki her satır G0 kapanışında "kapandı" veya "ADR açıldı" durumundadır.
- Dosyada emoji veya süs amaçlı Unicode sembolü yoktur (yasak karakter lint'i dokümanlarda da çalışır).
- Yeni katılan bir geliştirici yalnızca bu dosyayı okuyarak şu beş soruyu doğru yanıtlar: oyun çevrim içi mi, zamanlayıcı var mı, ne satılıyor, kim oynuyor, hangi kapı teknolojiyi belirliyor.

## 7. Bağımlılıklar

| Dayandığı | Neden |
|---|---|
| `docs/00-ana-plan.md` | Tüm kararlar ve sayılar |
| `docs/02`–`docs/07` | Vizyon, kitle, döngüler |
| `docs/25` | Gelir modeli |
| `docs/52`–`docs/55` | Kapsam ve yol haritası |
| `docs/56` | Riskler |
| `docs/64` | Yayın kontrol listesi |

## 8. Yeni sabitler (öneri)

| Ad | Değer | Gerekçe |
|---|---|---|
| `productId` | `app.minik.ada_01` | Ürün kimlik kaydı için anahtar; mağaza paket adı `docs/64`'te kesinleşir |

Bu dosyada başka yeni sayı veya ad verilmemiştir.
