# 55 — Uzun Vade Yol Haritası

> Kapsam: 2.0 | uzun vade (2. yıl ve sonrası) | yayından sonraki 1 ay, 3 ay, 6 ay, 1 yıl, 2 yıl için içerik stratejisi. 1.0 için `docs/52`; 1.0.x–1.6 için `docs/54`.

## 1. Amaç ve ilkeler

- Brifin 93. bölümünün sorusuna cevap: **yayından 1 ay, 3 ay, 6 ay, 1 yıl, 2 yıl sonra oyunda ne var, onu kim üretiyor, hangi kararla oraya varılıyor?**
- Yol haritası bir söz değil, **kapılı bir plandır**: her adım bir öncekinin ölçülmüş sonucuna bağlıdır. Tarihler hedeftir; kapı ölçütleri bağlayıcıdır.
- Büyüme ekseni sayı değil çeşittir: yeni parça aileleri, yeni araçlar, yeni alanlar. "Sayıyı sonsuza kadar büyütmek" yoktur (plan §3.14); AS 40 tavanı 2.0'da da yükselmez. Ömürlük ilerleme (plan §3.2): AS 40 aktif oyuncuda ~2 yıl, gündelik oyuncuda ~4–5 yıl sürer; geç AS'ler yalnızca yeni içerikle (yenilik) beslenir, bu yüzden her içerik güncellemesi yeni *tür* getirmelidir (`docs/24` §3.1 sürüm CP arzı).
- Tek kişi + Claude Code ile sürdürülebilir olmalı: içerik reçete ailesiyle ölçeklenir (1 reçete -> çok varyant), elle modelleme yoktur (K13).
- Çevrim içi katman açılmasa da yol haritası geçerlidir: §3.2'de iki yol ayrı ayrı tanımlıdır.
- Oyuncuya verilen iki kalıcı güvence: **ada her zaman cihazda ve dışa aktarılabilir** kalır; **satın alınan içerik sunucu kapansa da çalışır**.

## 2. Kararlar

| Karar | Uzun vadeye etkisi |
|---|---|
| K0 | Uzun vadede iki yol: çevrim içi açılmış (A) ve çevrimdışı kalmış (B). İkisi de tam ürün. |
| K3 | AS tavanı sürümlere yayılır (1.0: 25, 1.1: 28, 1.2: 32, 1.3: 36, 1.4: 40; plan §3.14) ve 40'ta kalır; AS 40 = "Ada Ustası", sonrası Ada Defteri kilometre taşları (kozmetik). Oyun sonu ilerlemesi Usta İşleri, koleksiyon nadirleri, mevsim arşivi, ikinci ada ile sağlanır. |
| K5 | Gelir: kalıcı paketler, süresiz Festival Biletleri, (A yolunda) İnci ve Ada Kulübü. Loot box, FOMO, güç satışı hiçbir zaman. |
| K6 | 2.0'da da serbest mesh yok. Tema araçları (uzun vade) reçete parametreleriyle sınırlı. |
| K10 | Ortak inşa yalnızca arkadaşa özel, ayrı "ortak parsel"de, tam geri almayla (2.0). Yabancı hiçbir zaman başkasının adasını değiştiremez. |
| K13 | Yaratıcı paketleri (topluluk tasarımcıları) serbest model yüklemez; tasarımcı, oyunun parça ve reçete sistemiyle üretir. |
| K15 | Zamanlayıcı uzun vadede de yok. |
| K20 | Yeni sürümlerde de temel parçalar bedelsiz; yeni araçlar satılmaz, araştırmayla açılır. |

## 3. Kurallar ve akışlar

### 3.1 Zaman çizelgesi ve içerik stratejisi

"Nesne" = yerleştirilebilir ya da giyilebilir içerik tanımı (yapı parçası + dekor + karakter parçası + hayvan kozmetiği). Bina seviye görünümleri ve renk varyantları sayılmaz.

| Zaman | Sürüm durumu | Nesne sayısı (hedef) | İçerik odağı | Üretim ritmi | Gelir odağı | Operasyon yükü |
|---|---|---|---|---|---|---|
| Yayın günü | 1.0 | 360 | 16 bina, AS 25, 2 tema, 1 etkinlik | - | Kurucu Paketi + kalıcı paketler | Yok (sunucusuz) |
| 1 ay | 1.0.x | 360 | Yeni içerik yok; hata ve denge yamaları; piyasa verisi | Gerektikçe yama | Aynı | Destek e-postası, mağaza yorumları |
| 3 ay | 1.1 yayında, 1.2 yayında ya da çıkmak üzere | 590 | 24 bina tamam, AS tavanı 32, ev iç mekânı, 300 parça, 2 yeni mevsim paketi, Ada Günlüğü, video, 1–2 ek dil | 3–4 haftada bir mağaza güncellemesi | + 2 tema paketi, 1 yaratıcı parça paketi, Festival Bileti | Aynı + çeviri son okuması; **çevrim içi karar kapısı** |
| 6 ay | A: 1.5 yayında, 1.6 yolda. B: 1.2.x içerik güncellemeleri (1.3 ~12. ay, 1.4 ~18. ay; plan §10.2) | 850 | A: hesap, bulut, arkadaş, ziyaret, tepki. B: 2 mevsim paketi daha, tema bölgesi rozetleri, yeni hayvanlar | A: 2 haftada içerik damlası (CDN). B: 3–4 haftada mağaza güncellemesi | A: + İnci. B: paketler | A: moderasyon, sunucu izleme. B: değişmez |
| 1 yıl | 2.0 (+ 1.3 içeriği: AS tavanı 36, 33 parsel; plan §10.2) | 1.500 | İkinci ada ve biyomlar, 96x96, Usta İşleri, mevsim arşivi başlangıcı; A yolunda plan pazarı ve ortak parsel | A: haftalık meydan okuma, 2 haftada damla, 6–8 haftada mevsim | A: + Ada Kulübü, ada teması paketleri | A: moderasyon olgun; olay müdahale el kitabı tatbik edilmiş |
| 2 yıl | 2.x (1.4 içeriği ~18. ayda: AS tavanı 40, 36 parsel, "Ada Ustası") | 3.000+ | Aktif oyuncu AS 40'a varır; yaratıcı paketleri, tam mevsim arşivi, tema araçları, tablet/masaüstü düzeni, fantastik hayvanlar | Aynı ritim; içerik üretiminin bir bölümü topluluk tasarımcılarında | + yaratıcı paketleri (gelir paylaşımı kararı §3.5) | Topluluk yönetimi, tasarımcı sözleşmeleri |

**Her zaman dilimi için "oyuncu neden dönüyor"**

| Zaman | Yeni oyuncu | 1.0'dan beri oynayan |
|---|---|---|
| 1 ay | Temiz, hatasız ilk deneyim | Yarım projeleri; koşullu keşifler; defter sayfaları |
| 3 ay | 24 bina, daha zengin katalog | AS tavanı açıldı; ev iç mekânı; 300 parça; Ada Günlüğü'nde ilk ay ile bugün yan yana |
| 6 ay | A: arkadaşla eşleşip adasını gezme | A: arkadaşın bıraktığı çıkartmayı bulma; bulut güvencesi. B: mevsim paketleri, yeni hayvan |
| 1 yıl | İki ada, biyomlar | Usta İşleri: çok aşamalı anıt projesi; geçen yılın mevsimi Anı Dükkânı'nda |
| 2 yıl | Topluluk tasarımcı paketleri | Mevsim arşivi tam; tema araçlarıyla kendi ada temasını kurma |

### 3.2 İki yol

Çevrim içi karar kapısı (`docs/54` §3.4) 3. ay civarında değerlendirilir. Sonuca göre:

| Konu | Yol A — çevrim içi açıldı | Yol B — çevrimdışı kaldı |
|---|---|---|
| 6. ay | 1.5, ardından 1.6 | 1.3, 1.4 (içerik) |
| 2.0 içeriği | İkinci ada, 96x96, Usta İşleri, dünya haritası, plan pazarı (Sikke), ortak parsel | İkinci ada, 96x96, Usta İşleri, dünya haritası. Plan pazarı ve ortak parsel yok; plan kodu ve örnek ada paketleri sürer |
| İçerik teslimi | CDN damlası | Mağaza güncellemesi; uygulama boyutu bütçesi belirleyici (§3.6) |
| Haftalık tema | Gönderimli meydan okuma + keşif rafları | Yerel haftalık tema (tema listesi her güncellemede uzar) |
| Örnek adalar | Arkadaş ve keşif adaları | Her güncellemede yeni gömülü örnek adalar; oyuncuların gönüllü gönderdiği `.minik` dosyalarından seçki (elle, ebeveyn izniyle) |
| Gelir | Paket + bilet + İnci + kulüp | Paket + bilet |
| Operasyon | Sunucu, moderasyon, olay müdahale | Yok |
| Karar verisi | Ürün analitiği (ebeveyn onaylı) | Mağaza panoları + beta grubu |

Yol B'den Yol A'ya geçiş her 90 günde yeniden değerlendirilir; mimari hazırlık (plan §7.10) bu geçişi her zaman açık tutar.

### 3.3 2.0

**Giriş kapısı**

| # | Koşul |
|---|---|
| 1 | 1.2 yayında ve 24 bina tamam; son sürümün çıkış kapısı temiz |
| 2 | Chunk akışı spike'ı geçmiş: 10.000 mantıksal nesneli sentetik ada, min cihazda 30 fps, bellek <= 450 MB, uzak chunk yükleme sırasında kare takılması §8 sınırında |
| 3 | Kayıt biçimi çoklu ada için genişletilmiş ve geçiş altın dosyaları hazır |
| 4 | Oyun sonu verisi: AS 40'a varan oyuncu oranı ve bunların etkinliği (A: analitik; B: beta grubu + yorumlar) 2.0'ın oyun sonu içeriğini haklı çıkarıyor |
| 5 | Yalnız A yolu: moderasyon SLA'sı son 8 haftada tutmuş; plan pazarı için sunucu doğrulaması (bütçe, şema) üretimde çalışıyor |

**İçerik**

| Kimlik | Özellik | Tanım | Bağımlılık |
|---|---|---|---|
| GL02 | 96x96 ana ada ve chunk akışı | Parsel tavanı 36 -> 144; uzak chunk'lar talep üzerine yüklenir; tüm ada genel bakışı pişmiş düşük detay mesh ile | TM12 |
| GL01 | İkinci ada, biyomlar, dünya haritası | İlk ada yuva kalır. İkinci ada farklı bir biyomda (öneri §8) açılır; adalar arası geçiş Liman'dan; envanter ve tarifler ortak, Detay Puanı bütçesi ada başına | GL02 |
| YR25 | Usta İşleri | Çok aşamalı, oyuncunun tasarladığı anıt projeleri. Boyut kutusu 16x16x20, genişletilmiş parça bütçesi, aşama aşama açılış töreni. Prestij ya da sıfırlama değildir | YR24, YR14 |
| GL03 | Plan pazarı (A) | Yalnızca Sikke ile; gerçek para ve İnci yok. Yayınlanan plan sunucuda yeniden doğrulanır. Çocuk profilleri yayınlayamaz, yalnızca ebeveyn onaylı listeden alabilir | CV10, YR07 |
| GL04 | Ortak inşa (A) | Yalnızca arkadaş; ana adada değil ayrı "ortak parsel"de; her katkı komut günlüğünde; ev sahibi tam geri alabilir; eşzamanlı değil, sıra tabanlı/asenkron | CV02, CV03 |
| GL06 (başlangıç) | Mevsim arşivi | Geçmiş mevsimlerin görünümünü ve eşyalarını tek yerde toplar; Anı Dükkânı'nın kalıcı hali | IL13 |

**Çıkış kapısı:** 10.000 nesneli ada bütçe testleri tüm katmanlarda yeşil; iki adalı kayıt öldürme/bozma testleri %100; 1.0'dan 2.0'a doğrudan kayıt geçişi doğrulanmış; ortak parselde kötüye kullanım senaryoları (toplu silme, uygunsuz yapı) geri alınabiliyor; plan pazarında bütçe dışı/şema dışı plan yayınlanamıyor; ekonomi simülatörü iki adalı profilde enflasyon alarmı vermiyor.

### 3.4 2.0 sonrası (2. yıl ve ötesi)

| Kimlik | Özellik | Giriş koşulu | Risk |
|---|---|---|---|
| GL05 | Yaratıcı paketleri (topluluk tasarımcıları) | Plan pazarı 6 ay sorunsuz; tasarımcı sözleşmesi ve telif devri şablonu hazır; stil doğrulayıcı dış katkıyı otomatik denetleyebiliyor | Telif, gelir paylaşımı muhasebesi, kalite |
| GL06 | Mevsim arşivi (tam) | En az 4 mevsim paketi yayınlanmış | Düşük |
| GL07 | Tablet/masaüstü sürümü | Web yığını sayesinde kod hazır; yan panel düzeni (`docs/57` madde 43) ve klavye/fare desteği (madde 44) tamam | Mağaza/dağıtım kanalı kararı |
| GL08 | Tema araçları (mod benzeri) | Tema paket biçimi 2 yıl kararlı kalmış | Görsel UGC moderasyonu; paylaşım yalnız A yolunda |
| CN05 | Fantastik hayvanlar | Her tür için beden vekili ve çerçeveler oturma testinden geçmiş | Düşük |
| GL09 | Hediye gönderme (aday) | Yalnız A yolunda; dolandırıcılık ve çocuk güvenliği incelemesi olumlu | Yüksek; varsayılan karar: yapılmaz |
| - | Yeni biyomlar ve etkinlik adaları | 2.0 ikinci ada akışı kanıtlı | Orta |
| - | Ek diller | Dil paketi; pazar verisi | Düşük |

### 3.5 Uzun vade karar kapıları özeti

| Karar | Ne zaman | Ölçüt | Olumsuzsa |
|---|---|---|---|
| Genel yayın (G13) | Yumuşak lansman sonu | D1 >= %40, D7 >= %15, çökmesiz >= %99.5 | Ekonomi/öğretici ayarı; yeniden ölçüm |
| Çevrim içi katman | 3. ay; sonra her 90 gün | `docs/54` §3.4 (Ç1–Ç9) | Yol B |
| 1.6 (herkese açık yüzey) | 1.5'ten >= 6 hafta sonra | `docs/54` §3.5 | Arkadaş çemberinde kalınır |
| 2.0 | 9–12. ay | §3.3 giriş kapısı | 1.x içerik ritmi sürer |
| Yaratıcı paketleri | 18. ay civarı | §3.4 | İçerik iç üretimle sürer |
| Gelir paylaşımı modeli (yaratıcı paketleri) | GL05 giriş kapısında | Hukuk + muhasebe incelemesi | Sabit ücretli sözleşme |
| Sürdürme / bakım moduna alma | Her 6 ayda | Aylık net gelir, 6 ay üst üste sabit giderlerin (mağaza hesapları, alan adı; A'da sunucu) altında | §3.7 kapanış planı |

### 3.6 İçerik üretim kapasitesi

Hedef: 3. ayda 590, 1. yılda 1.500, 2. yılda 3.000+ nesne.

| Dönem | Gereken net artış | Aylık nesne | Gereken yeni reçete ailesi (aylık) | Not |
|---|---|---|---|---|
| 0–3. ay | 230 | ~77 | ~7 | Ortalama 1 reçete ailesi ~ 11 varyant |
| 3–12. ay | 910 | ~100 | ~9 | + ikinci ada biyom seti |
| 12–24. ay | 1.500 | ~125 | ~8 iç + topluluk katkısı | Yaratıcı paketleri açılırsa iç yük düşer |

Bir reçete ailesinin hattı (plan §8): reçete yazımı -> Geo Studio önizleme -> otomatik LOD, çarpışma, ayak izi, küçük resim -> stil doğrulayıcı -> temas sayfası onayı -> içerik doğrulayıcı. Varyant üretimi parametre değişimidir.

**Her sürümde içerik karışımı (hedef oran)**

| Tür | Pay |
|---|---|
| Ücretsiz, oynayarak açılan | >= %50 (mevsim içeriğinde de) |
| Satılık kalıcı paket | <= %35 |
| Festival Bileti / etkinlik dükkânı | <= %15 |
| Yaratıcı araç ya da temel parça | %0 satılık (K20) |

**Uygulama boyutu (Yol B için belirleyici):** içerik gömülü geldiği için boyut her sürümde büyür. Önlem sırası: (1) reçetelerin çalışma zamanında üretilmesi ve disk önbelleği (reçete birkaç KB, üretilmiş glTF onlarca KB); (2) mevsim dışı etkinlik paketlerinin isteğe bağlı mağaza kaynağı olarak ayrılması (App Store isteğe bağlı kaynaklar / Play varlık teslimi — sunucumuz olmadan, mağazanın kendi altyapısıyla); (3) ses dosyalarında sıkıştırma profili. Bütçe §8.

### 3.7 Oyun kapanırsa / bakım moduna alınırsa

| Durum | Yapılan |
|---|---|
| Yol B | Oyun zaten sunucusuzdur; mağazada kaldığı sürece çalışır. Son sürümde tüm satılık içerik, satın almış olanlar için çalışmaya devam eder |
| Yol A, sunucu kapanacak | En az 90 gün önce oyun içi duyuru (ebeveyn alanında ve açılışta sakin bir kart). Son güncelleme: tüm servisler `Local*/Null*` uygulamalarına döner; bulut kaydı olan herkes son anlık görüntüsünü cihaza indirir; İnci bakiyesi yerelde harcanabilir kalır; Ada Kulübü yenilemesi durdurulur, kazanılanlar kalır; arkadaş adaları isteyen için yerel örnek ada olarak indirilebilir |
| Mağazadan kaldırma | Önce §8'deki süre kadar "yeni satın alma kapalı, geri yükleme açık" dönemi |
| Veri | Sunucudaki tüm oyuncu verisi kapanıştan sonra §8'deki sürede silinir; silme tutanağı saklanır |

## 4. Veri

Yol haritası kaydı (üretim yönetimi):

```json
{
  "milestone": "y1_release_2_0",
  "targetMonth": 12,
  "path": ["A", "B"],
  "entryGate": ["offline_24_buildings", "chunk_streaming_spike", "multi_island_save_migration", "endgame_evidence"],
  "entryGateOnlyA": ["moderation_sla_8w", "blueprint_server_validation"],
  "features": { "both": ["GL01", "GL02", "YR25", "GL06"], "onlyA": ["GL03", "GL04"] },
  "contentTarget": { "objects": 1500, "recipeFamiliesPerMonth": 9 },
  "asCap": 40
}
```

Çoklu ada için kayıt genişlemesi (taslak; kesin şema `docs/47`, geçiş `docs/39`):

```json
{
  "saveVersion": 5,
  "player": { "id": "p_local_01", "homeIslandId": "isl_home" },
  "islands": [
    { "id": "isl_home", "biome": "theme.tropical", "parcels": 144, "detailBudget": 3000 },
    { "id": "isl_second", "biome": "theme.forest", "parcels": 4, "detailBudget": 1200 }
  ],
  "sharedInventory": true
}
```

1.0 kaydında tek `Island` vardır; 2.0 geçişi onu `islands[0]` yapar. Bu yüzden 1.0 şemasında ada durumu `Player` içine gömülmez, kendi kimliğiyle ayrı tutulur (plan §7.3 zaten böyle).

## 5. Hata durumları

| Durum | Neden | Önleme | Tespit | Kurtarma |
|---|---|---|---|---|
| İçerik ritmi tutmuyor | Tek kişilik ekip; reçete ailesi hedefi yüksek | Reçete ailesi ile ölçekleme; sürüm başına içerik karışımı önceden planlı | Sürüm başına nesne artışı hedefin %70'inin altında | Ritim 3–4 haftadan 5–6 haftaya çekilir; nesne hedefi değil kalite korunur |
| Oyun sonu boşluğu (AS 40 sonrası) | 2.0 gecikti | Koşullu keşifler, defter sayfaları, haftalık tema, mevsim paketleri 1.x'te | Yorumlarda "yapacak şey kalmadı" | Usta İşleri'nin tek ada sürümü 2.0'dan önce ayrı çıkarılır (GL02'ye bağımlı değildir) |
| Stil kayması | 2 yılda yüzlerce reçete; dış katkı | Stil doğrulayıcı her derlemede; temas sayfası onayı | Doğrulayıcı uyarıları; yan yana eski/yeni karşılaştırma sayfası | Reçete düzeltilir; tüm varyantlar yeniden üretilir |
| Eski cihazlar geride kalıyor | İçerik ve ada büyüdü | Bütçe testleri min cihazda; Detay Puanı tavanı cihaz katmanına göre | Bütçe testi kırmızı | Kalite profili; min cihaz tanımı ancak ADR ile yükseltilir ve mevcut oyuncunun adası açılmaya devam eder |
| Uygulama boyutu sınırı aşıldı (Yol B) | Gömülü içerik | §3.6 önlem sırası | Paket boyutu testi | Çalışma zamanı üretim oranı artırılır |
| Çevrim içi maliyet geliri aşıyor (Yol A) | Kullanım büyüdü, gelir büyümedi | Oyuncu başına maliyet bütçesi | Aylık fatura/gelir oranı | Önbellek süreleri; ziyaret günlük sınırı; son çare Yol B'ye düzenli dönüş (§3.7) |
| Topluluk tasarımcısı içeriğinde telif ihlali | Dış katkı | Sözleşme + telif beyanı; yalnızca oyunun parça sistemiyle üretim | Şikâyet | Paket satıştan kaldırılır; satın alanlarda içerik kalır (görünüm koruyan miras) ya da iade |
| Ortak parselde kötüye kullanım | Arkadaş toplu sildi | Tam geri alma; güvenlik anlık görüntüsü | Ev sahibinin geri al kullanımı | Tek dokunuşla önceki duruma dönüş; arkadaşın izni kaldırılır |
| Yol haritası sözü tutulamadı | Tarih açıklandı | Oyun içinde ve mağazada tarih sözü verilmez; "sırada ne var" yalnızca çıkmak üzere olanı gösterir | - | - |

## 6. Test ve kabul ölçütleri

- Her kilometre taşı için §3.3 ve §3.5'teki kapı ölçütleri kabul ölçütüdür; kapı kaydı ve ADR olmadan geçilmiş sayılmaz.
- Kalıcı güvence testleri (her sürümde): 1.0 altın kaydı güncel sürümde açılır; 1.0 planları açılır; satın alınan içerik uçak modunda çalışır; dışa aktarma dosyası bir önceki ana sürümde üretilmişse içe aktarılır.
- İçerik karışımı testi: içerik doğrulayıcı sürüm başına ücretsiz/satılık oranını raporlar; ücretsiz pay %50'nin altındaysa derleme uyarı verir, mevsim paketinde hata verir.
- 2.0 için: sentetik 10.000 nesneli ada koşusu, iki adalı kayıt testleri, adalar arası geçişte bellek sızıntısı testi (20 geçiş).
- Yol A kapanış tatbikatı: hazırlık ortamında tüm servisler `Null*` uygulamalarına çevrilir; oyun eksiksiz çalışmalıdır (yılda bir).

## 7. Bağımlılıklar

- `docs/00` §3.14, §7.7, §10.2, §11.3.
- `docs/54` (1.x ve çevrim içi kapıları), `docs/59` (GL, CV kimlikleri), `docs/60` (G düğümleri).
- `docs/63` (oyun sonu tasarımı: Usta İşleri, arşiv), `docs/08`, `docs/09` (ada, genişleme), `docs/37`, `docs/38` (büyük ada, bellek), `docs/39`, `docs/47` (çoklu ada kaydı), `docs/48` (içerik hattı), `docs/25` (gelir), `docs/33` (moderasyon).

## 8. Yeni sabitler (öneri)

| Sabit | Değer | Not |
|---|---|---|
| Nesne sayısı hedefleri | yayın 360; 3 ay 590; 6 ay 850; 1 yıl 1.500; 2 yıl 3.000+ | 1 yıl ve 2 yıl plan §11.3; diğerleri türetildi |
| Reçete ailesi başına ortalama varyant | 11 | Plan §8 örneği: 1 bank reçetesi -> 12 bank |
| Aylık reçete ailesi hedefi | 7–9 | §3.6 |
| 2.0 parsel tavanı | 144 (96x96 hücre) | Plan: 96x96 |
| İkinci ada boyutu | başlangıç 4 parsel, tavan 64 parsel | Simülatörle doğrulanır |
| İkinci ada başlangıç Detay Puanı | 1.200 | `docs/37` ile doğrulanır |
| İlk ikinci ada biyomu | Orman (ana ada tropik başlıyorsa) | Tema paketleri `docs/08` |
| Uzak chunk yükleme kare takılması | <= 16 ms tek kare, saniyede en fazla 1 | Spike ile doğrulanır |
| Ücretsiz içerik payı | >= %50 | `docs/57` madde 76 |
| Uygulama boyutu bütçesi | indirme boyutu <= 200 MB | Hücresel indirme kolaylığı; mağaza sınırları yayın öncesi doğrulanır |
| Yol B'den A'ya yeniden değerlendirme | 90 günde bir | `docs/54` ile ortak |
| Bakım modu değerlendirmesi | 6 ayda bir; 6 ay üst üste net gelir < sabit gider | - |
| Sunucu kapanış duyurusu | >= 90 gün önce | - |
| Mağazadan kaldırma öncesi geri yükleme dönemi | >= 180 gün | - |
| Kapanış sonrası sunucu verisi silme | <= 30 gün | `docs/42` |
| Ortak parsel boyutu | 2 parsel (16x8 hücre) | 2.0 tasarımında doğrulanır |
| AS tavanı (kalıcı) | 40 | K3; 2.0'da yükselmez |

**Planla boşluklar (G0 durumu):**

1. Plan "nesne" sayısını (1.500, 3.000+) tanımlamadan verir. Bu dosya tanımı §3.1'de sabitledi (yapı parçası + dekor + karakter parçası + hayvan kozmetiği).
2. Plan, çevrim içi katman hiç açılmazsa 2.0'ın ne olacağını söylemez. Bu dosya Yol B'yi tanımladı.
3. Ürün kararıyla güncellendi: plan §3.2 artık "2 yıl: AS 40 (1.4); Usta İşleri ve ikinci ada 2.0 ile" der; AS 40 6. ayda değil ~2. yılda gelir, bu yüzden 6. ay köprü içerik ihtiyacı küçülür (§5 "oyun sonu boşluğu" AS 40 sonrası için geçerli kalır). Açık çelişki: plan §11.3 2.0'ı 1. yıla koyar, §10.2 ise 1.3'ü ~1. yıla, 1.4'ü ~18. aya koyar; 1.x ve 2.0 sürüm numaralarının sırası ürün kararı ister.
4. Oyun kapanış planı planda yalnızca madde 100 olarak geçer; burada §3.7'de açıldı.
