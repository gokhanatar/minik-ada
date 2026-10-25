# 28 — Etkinlikler
> Kapsam: 1.0 = etkinlik çerçevesi (gömülü paket), gömülü yıllık takvim, 1 mevsim etkinliği (Hasat Şenliği), haftalık yaratıcı tema (çevrimdışı), Anı Dükkânı. 1.1-1.2 = diğer mevsim ve festival paketleri (mağaza güncellemesiyle), Festival Bileti. Çevrim içi (1.5) = aynı paket biçimi CDN'den; etkinlik ödülünün sunucuda teslimi. 1.6 = gönderimli haftalık meydan okuma ve keşif rafları (docs/29, 32). 2.0 = mevsim arşivi, etkinlik adası.

## 1. Amaç ve ilkeler

Etkinlikler adaya "bu hafta ne değişti" duygusu verir: mevsim döner, yeni süsler gelir, küçük bir öykü yaşanır. Oyuncuyu takvime bağlamaz; geldiğinde sevindirir, gelmediğinde hiçbir şey kaçırtmaz.

İlkeler:

1. **Etkinlik veridir.** Bir etkinlik = bir paket (`Event` kaydı + görevler + dükkan + varlıklar). Kod etkinlik adı bilmez (plan §3.11).
2. **Kaçırılamaz.** Etkinlik eşyaları Anı Dükkânı'nda ve sonraki yıl geri gelir; bitmemiş zincir sonradan tamamlanabilir. Geri sayım, "son gün" uyarısı, kaçan ödül yoktur.
3. **Sunucusuz (K0).** 1.0-1.x'te paketler uygulamanın içindedir ve cihazın yerel tarihine göre açılır. Çevrim içi dönemde yalnızca paketin geldiği yer değişir (`RemoteContentService`).
4. **Zamanlayıcı yok (K15).** Etkinlik penceresi bir takvim aralığıdır, oyun içi bekleme değildir. Etkinlik içinde hiçbir şey beklemez; jeton noktaları EP ile yenilenir.
5. **Sıralama ve puan yok.** Haftalık tema bir öneridir; doğru cevap, değerlendirme, karşılaştırma yoktur (plan §4.11).
6. **Ölçülü ödül.** Etkinlik güç vermez; kozmetik, dekor, küçük İnci ve Sikke verir. Etkinliğe katılmayan oyuncunun ilerlemesi geri kalmaz.
7. **Mobil bütçe içinde.** Mevsim görünümü parçacık ve çizim bütçelerini aşmaz (plan §7.6).

## 2. Kararlar

| Karar | Sonuç |
|---|---|
| Plan §3.11 | Etkinlik = `{id, pencere, tema, görevZinciri, jeton, dükkan, geçiciDekor, fotoGörevi, koleksiyonSayfası}`. Şablon türleri: mevsim, festival, yaratıcı hafta. Kaçırılan eşyalar sonraki yıl ve Anı Dükkânı'nda. |
| Plan §3.11 | Haftalık yaratıcı tema (1.0, çevrimdışı): gömülü listeden öneri + foto görevi; gönderim yok, ödül yerel. Çevrim içi: **Haftalık vitrin** (B5, ADR 0010; yarış/puan/sıralama yok, §3.7.1). |
| K0, K12 | 1.0'da ağ yok; paket uygulama içinde; yenileri mağaza güncellemesiyle. |
| K4 | Etkinlik jetonu geçicidir; etkinlik sonunda kalanı Sikke'ye çevrilir. |
| K5 | Festival Bileti (1.1-1.2) süresi dolmayan, tüketilmeyen üründür (docs/25 §3.12). |
| K15, K16 | Bekleme yok; gün/gece ve hava koşullu etkinlik adımları Gök Kadranı ile istenince sağlanabilir. |
| Plan §7.5 | Saat oynamanın tek etkisi etkinlik penceresidir; kabul edilir. |
| Plan §10.2 | 1.0: 1 gömülü mevsim etkinliği. |

## 3. Kurallar ve akışlar

### 3.1 Etkinlik türleri (şablonlar)

| Şablon | Pencere | İçerik | 1.0 |
|---|---|---|---|
| `season` (mevsim) | 5-6 hafta | Ada mevsim görünümü, 8 adımlı zincir, jeton, 12 ürünlü dükkan, foto görevi, koleksiyon sayfası, özel konuk NPC (1.1+) | 1 adet (Hasat Şenliği; konuksuz) |
| `festival` | 2 hafta | Tema alanı (müzik, spor, bilim, yemek, uzay, doğa), 5 adımlı zincir, 8 ürünlü dükkan, mini oyun veya etkinlik noktası | 1.1+ |
| `creative_week` | 1 hafta | Haftalık yaratıcı tema (§3.7); paket değil, gömülü liste | Var |

Aynı anda en çok **1 mevsim + 1 festival** etkin olabilir (doğrulayıcı takvimde çakışmayı reddeder). Haftalık tema bunlardan bağımsızdır.

### 3.2 Etkinlik paketi şeması

Paket, içerik hattının ürettiği bir klasördür: `content/events/<eventId>/` (event.json + görevler + dükkan varlıkları + yerelleştirme anahtarları). Manifest + hash ile paketlenir (plan §8). Alanlar:

| Alan | Tür | Zorunlu | Açıklama |
|---|---|---|---|
| `id` | kimlik | evet | `event.<şablon>.<isim>`; kalıcı |
| `ver` | tamsayı | evet | Paket sürümü |
| `template` | `season` / `festival` | evet | |
| `window` | `{start: "AA-GG", end: "AA-GG", recurs: "yearly"}` | evet | Yerel tarih, iki uç dahil; yıl geçişini kapsayabilir (ör. 12-10 -> 01-20) |
| `minAs` | tamsayı | evet | Etkinliğin görünmesi için en düşük AS (öğreticiyi bölmemek için >= 5) |
| `theme` | `{seasonLook, musicLayer, skyPreset?, particles?}` | hayır | Ada görünüm paketi; ilerlemeye dokunmaz |
| `token` | `{id, nameKey, iconAsset}` | evet | Etkinlik jetonu (`cur.event.<isim>`) |
| `tokenNodes` | `[{nodeAsset, count, maxCharges, yield, regenCost}]` | hayır | Adada beliren geçici jeton noktaları (EP ile yenilenir) |
| `questChain` | `[questId]` | evet | Sıralı zincir; görevler docs/27 koşul diliyle |
| `photoQuest` | `questId` | hayır | Zincirin foto adımı (zincirin içinde de olabilir) |
| `shop` | `[{asset, price, giftCopies}]` | evet | Jeton fiyatlı dükkan |
| `stall` | `{asset}` | evet | Adaya konan etkinlik tezgahı (dükkanın ve zincirin kapısı) |
| `tempDecor` | `[asset]` | hayır | Pencere dışında kendiliğinden kalkan ada süsleri (oyuncunun koyduğu nesneler buraya girmez) |
| `guest` | `npcId` | hayır | Özel konuk NPC (docs/20) |
| `collectionPage` | `pageId` | evet | Etkinlik sayfası (docs/26) |
| `endConversion` | `{sikkePerToken: "r5(5*g(AS))"}` | evet | Kalan jetonun çevrimi (docs/24) |
| `memoryShop` | `{sikkePerToken: "r5(8*g(AS))"}` | evet | Anı Dükkânı fiyat kuralı |
| `ticket` | `purchaseId` | hayır | Festival Bileti (1.1+) |
| `firstYear` | yıl | evet | İlk yayın yılı; sonraki yıllarda eski ürünler + yeni sayfa |

Örnek (kısaltılmış):

```json
{
  "id": "event.season.harvest",
  "ver": 1,
  "template": "season",
  "window": { "start": "09-20", "end": "10-31", "recurs": "yearly" },
  "minAs": 5,
  "theme": { "seasonLook": "look.autumn", "musicLayer": "music.layer.harvest", "particles": "vfx.leaves.fall" },
  "token": { "id": "cur.event.harvest", "nameKey": "item.cur.event.harvest.name", "iconAsset": "icon.token.acorn" },
  "tokenNodes": [{ "nodeAsset": "node.event.leafpile_01", "count": 3, "maxCharges": 3, "yield": 1, "regenCost": 10 }],
  "questChain": ["quest.event.harvest_01", "quest.event.harvest_02", "quest.event.harvest_03", "quest.event.harvest_04",
                 "quest.event.harvest_05", "quest.event.harvest_06", "quest.event.harvest_07", "quest.event.harvest_08"],
  "photoQuest": "quest.event.harvest_05",
  "stall": { "asset": "deco.event.harvest_stall_01" },
  "shop": [{ "asset": "deco.event.pumpkin_01", "price": 10, "giftCopies": 1 }],
  "tempDecor": ["deco.event.shore_leaves_01"],
  "guest": "npc.guest.harvester",
  "collectionPage": "col.event.harvest_01",
  "endConversion": { "sikkePerToken": "r5(5*g(AS))" },
  "memoryShop": { "sikkePerToken": "r5(8*g(AS))" },
  "firstYear": 2027
}
```

Doğrulayıcı kuralları (`pnpm content:build`):
1. `shop` fiyat toplamı <= zincir jetonu + `gundelik` profilin pencere içinde noktalardan toplayabildiği jeton (simülatör etkinlik koşusu).
2. Zincirdeki her koşul `minAs` seviyesindeki oyuncunun erişebildiği sistemleri kullanır; daha yüksek sistem isteyen adım `any` ile alternatif sunar.
3. Dükkan ve ödül varlıklarının tamamı `collectionPage` girdisidir veya sayfa ödülüdür; hiçbiri `source: "iap"` değildir.
4. Takvim çakışması yok; pencere en az 14 gün.
5. Pakette süre alanı (geri sayım, günlük sınır, seri) bulunamaz.

### 3.3 Etkinlik yaşam döngüsü

Örnek (instance) anahtarı: `eventId@yıl` (pencerenin **başladığı** yıl). İlerleme bu anahtarla saklanır.

```
YOK --(yerel tarih pencerede ve AS >= minAs)--> ETKİN
ETKİN --(yerel tarih pencere dışında; bir sonraki açılışta/ön plana dönüşte işlenir)--> BİTTİ
BİTTİ --(bitiş işlemleri tamamlandı)--> ANI
ANI --(sonraki yıl pencere)--> yeni örnek ETKİN (eski örnek ANI kalır)
```

**ETKİN olunca** (bir kez): mevsim görünümü açılır (oyuncu "mevsimin adayı bir gecede değiştirdiğini" görür, plan §3.15-19); tezgah hazır kopya olarak envantere gelir ve görev balonu onu yerleştirmeyi önerir; jeton noktaları adada boş hücrelere belirir; (1.1+ paketlerinde) özel konuk gelir; zincirin ilk görevi ETKİN olur.

**BİTTİ işlemleri** (tek komut, idempotent; `EndEventCommand{instance}`):
1. Kalan jeton -> Sikke (`r5(5 * g(AS))` jeton başına). Oyuncuya resimli özet kartı: "palamutların Sikke oldu".
2. Jeton noktaları ve `tempDecor` kalkar. Oyuncunun **kendi yerleştirdiği** etkinlik nesneleri ve tezgah kalır (tezgah "anı" dekoruna dönüşür; dükkan işlevi Anı Dükkânı'na taşınır).
3. Mevsim görünümü söner.
4. Tamamlanmamış zincir adımları **silinmez**: "anı zinciri" olarak Defter'de kalır, istenince tamamlanır; jeton ödülleri yerine Sikke karşılığı (`jeton * r5(5 * g(AS))`) verilir; İnci ve kozmetik ödüller aynen verilir.
5. Alınmamış dükkan ürünleri Anı Dükkânı'na düşer (§3.8).

**Tarih kuralları**
1. Pencere cihazın **yerel takvim tarihi** ile değerlendirilir (saat dilimi değişimi en çok bir günlük kayma yaratır; kabul edilir).
2. Denetim yalnızca açılışta ve ön plana dönüşte yapılır; oyun sırasında gece yarısı geçilirse etkinlik o oturumda değişmez (oyuncunun önünden hiçbir şey çekilmez).
3. Saat geri alınırsa: BİTTİ/ANI olmuş bir örnek yeniden ETKİN olmaz (örnek anahtarı mandallıdır); jeton çevrimi iki kez yapılmaz. Saat ileri alınıp etkinlik erkenden bitirilirse sonuç aynıdır: hiçbir şey kaybolmaz, yalnızca jeton Sikke'ye çevrilir.
4. Saat ileri alınarak gelecek etkinliği erken açmak mümkündür; kabul edilir (plan §7.5). Tek oyunculu, sıralamasız.
5. Etkinlik, pencerenin son gününde ilk kez görülürse yine açılır; ertesi gün ANI'ya geçer ve her şey Anı Dükkânı/anı zinciri üzerinden erişilebilir kalır. Bu yüzden "asgari süre garantisi" gerekmez.
6. Uçak modu hiçbir şeyi değiştirmez (ağ kullanılmaz).

**Mevsim görünümü ayarı:** Ayarlar'da "Mevsim görünümü: Otomatik / Kapalı / Seç" (kışı olmayan ülkeler ve güney yarımküre için, plan §13-24; "Seç" 1.1). Kapalıyken etkinliğin geri kalanı çalışır.

### 3.4 Gömülü yıllık takvim

Takvim `content/events/calendar.json` dosyasıdır; uygulamaya gömülüdür. Paketi o sürümde bulunmayan yuva sessizce atlanır (boş etkinlik, hata değil).

| Yuva | Kimlik | Şablon | Pencere (yerel tarih) | Paket sürümü |
|---|---|---|---|---|
| Kış Şenliği | `event.season.winter` | season | 10 Aralık - 20 Ocak | 1.1 |
| Spor Haftası | `event.festival.sports` | festival | 10 Şubat - 24 Şubat | 1.2 |
| Bahar Şenliği | `event.season.spring` | season | 20 Mart - 30 Nisan | 1.1 |
| Müzik Festivali | `event.festival.music` | festival | 10 Mayıs - 24 Mayıs | 1.2 |
| Yaz Şenliği | `event.season.summer` | season | 15 Haziran - 31 Temmuz | 1.2 |
| Uzay ve Bilim Haftası | `event.festival.science` | festival | 10 Ağustos - 24 Ağustos | 1.2 |
| **Hasat Şenliği** | `event.season.harvest` | season | 20 Eylül - 31 Ekim | **1.0** |
| Lezzet Festivali | `event.festival.food` | festival | 10 Kasım - 24 Kasım | 1.2 |
| Haftalık yaratıcı tema | (liste) | creative_week | Her hafta | 1.0 |

Hasat Şenliği'nin 1.0 için seçilme nedeni: tahmini genel yayın tarihinden (yaz 2027) sonraki ilk mevsim penceresidir. Yayın tarihi kayarsa 1.0 etkinliği, yayından sonraki ilk mevsim yuvasıyla değiştirilir (tasarım şablonu aynıdır; yalnızca tema ve varlıklar değişir).

### 3.5 Hasat Şenliği (1.0 mevsim etkinliği, tam tasarım)

**Özet**

| Alan | Değer |
|---|---|
| Kimlik | `event.season.harvest` |
| Pencere | 20 Eylül - 31 Ekim (42 gün) |
| En düşük AS | 5 |
| Jeton | Palamut (`cur.event.harvest`) |
| Özel konuk | Yok (G0: özel konuk NPC 1.1; 1.0'da 8 NPC tipi). Zincirin istekleri adadaki sakin ve ziyaretçilerden gelir |
| Zincir | 8 adım, toplam 160 palamut + 15 İnci |
| Dükkan | 12 ürün, toplam 300 palamut |
| Sayfa | `col.event.harvest_01`: 12 girdi -> 60 CP + 5 İnci + Meşe Yaprağı Tacı |
| Mevsim görünümü | Ağaç ve çalı paleti turuncu-kızıl tonlara kayar, süzülen yaprak parçacıkları, sıcak sis tonu, müzik katmanı |

**Mevsim görünümü bütçesi:** yaprak parçacıkları min cihazda <= 40, orta <= 80, amiral <= 120 (toplam parçacık bütçesinin içinde); palet değişimi palet atlasında satır değiştirmekle yapılır (ek doku, ek materyal yok); kıyıdaki yaprak öbekleri (`tempDecor`) en çok 6 nesne, instanced.

**Jeton kaynakları**

| Kaynak | Miktar | Kural |
|---|---|---|
| Görev zinciri | 160 | Bir kez |
| Yaprak yığını noktaları | Sınırsız, emekle | Adada 3 nokta; her biri 3 şarj, şarj başına 1 palamut; şarj bedeli 10 EP (etkinliğe özel havuz; docs/24 §3.8 modeliyle aynı). Dokununca yapraklar uçuşur |
| Etkinlik istekleri | İstek başına 3 | Normal istek yuvalarını kullanır; etkinlik istekleri en çok 1 yuva tutar |

Erişim hesabı: dükkanın tamamı 300 palamut; zincir 160 verir; kalan 140 için yaklaşık 1.400 EP gerekir (12 EP/dk ile yaklaşık 2 saat net oyun). `gundelik` profil pencere içinde yaklaşık 590 dk oynar; pay yeterlidir. Simülatör etkinlik koşusu bunu doğrular (docs/24 A14).

**Görev zinciri** (`quest.event.harvest_01..08`; koşullar docs/27 diliyle; hepsi anı zinciri olarak sonradan da tamamlanabilir)

| # | Ad | Koşul | Ödül (palamut) |
|---|---|---|---|
| 1 | Şenlik tezgahını kur | `placed{asset: deco.event.harvest_stall_01}` (`onStart`: tezgah hazır kopyası) | 10 |
| 2 | On palamut topla | `event_token{event: event.season.harvest, qty: 10}` | 15 |
| 3 | Üç sonbahar süsü yerleştir | `place{tag: event.harvest, count: 3, distinct: true}` | 20 |
| 4 | Hasatçıya sıcak bir şey ikram et | `any[deliver{food: any, qty: 2, to: npc.guest.harvester}, deliver{res: fiber, qty: 6, to: npc.guest.harvester}]` | 20 |
| 5 | Yaprakların altında fotoğraf çek | `photo_take{count: 1, subjectTag: autumn}` (mevsim görünümü kapalıysa herhangi bir etkinlik nesnesiyle foto) | 15 + `cp.photo` |
| 6 | Sonbahar kılığına gir | `any[wearing{tag: event.harvest}, customize{slot: any, count: 1}]` | 20 |
| 7 | Hasatçının üç isteği | `request_complete{npc: npc.guest.harvester, count: 3}` | 25 |
| 8 | Hasat sofrası | `all[placed{tag: event.harvest, count: 6, distinct: true}, placed{tag: table, count: 1}]` | 35 + 15 İnci + "Hasat" çıkartması |

Zincir toplamı: 160 palamut. 4. adımın ikinci yolu Kafe'si olmayan (AS 5) oyuncu içindir.

**Dükkan** (tezgaha dokununca açılır; ürün = tarif + 1 hediye kopya; sonraki kopyalar malzeme ister)

| # | Kimlik | Ürün | Tür / boyut | Palamut | Kopya malzemesi |
|---|---|---|---|---|---|
| 1 | `deco.event.pumpkin_01` | Balkabağı | Dekor K | 10 | 2 lif |
| 2 | `deco.event.haybale_01` | Saman balyası (oturulur) | Dekor K | 10 | 3 lif |
| 3 | `deco.event.leafpile_01` | Yaprak yığını (dokununca uçuşur) | Dekor K | 15 | 2 lif |
| 4 | `deco.event.applebasket_01` | Elma sepeti | Dekor K | 15 | 1 tahta + 1 lif |
| 5 | `deco.event.mushroomstool_01` | Mantar tabure | Dekor K | 20 | 2 tahta |
| 6 | `deco.event.scarecrow_01` | Korkuluk (Canlandır: sallan) | Dekor O | 25 | 2 tahta + 1 kumaş |
| 7 | `deco.event.lanternpumpkin_01` | Fenerli balkabağı (gece ışık verir) | Dekor K | 25 | 2 lif + 1 metal |
| 8 | `char.hat.woolcap_01` | Yün bere | Şapka | 25 | - |
| 9 | `deco.event.autumntree_01` | Sonbahar ağacı | Dekor O | 30 | 3 odun |
| 10 | `char.top.knitsweater_01` | Örgü kazak | Üst | 30 | - |
| 11 | `deco.event.harvestcart_01` | Hasat arabası | Dekor B | 40 | 4 tahta + 1 metal |
| 12 | `paint.ground.dryleaves_01` | Kuru yaprak zemini | Zemin boyası | 55 | - |

Toplam 300 palamut. Satın alma geri alınabilir (komut tersine çevrilir; palamut iade). Etkinlik dekorları normal CP kurallarıyla CP verir (ücretsiz içeriktir). Fiyatlar tek haneli/iki haneli tutulmuştur; palamut miktarı 1-5 arası nokta, fazlası dolan kavanozla gösterilir (K18).

**Arayüz**
- Etkinlik, HUD'a yeni düğme eklemez. Giriş noktaları: adadaki tezgah (dokun -> dükkan ve zincir kartı), görev balonu (etkinlik renginde halka), Defter'deki etkinlik sayfası, Dünya sekmesi (AS 8+).
- Palamut sayacı yalnızca etkinlik ETKİN iken ve yalnızca tezgah ekranı ile görev balonunun altında görünür.
- Geri sayım, "x gün kaldı" yazısı **yoktur**. Dünya sekmesindeki takvim resmi hangi mevsimde olunduğunu gösterir; etkinlik bittiğinde tek bir sakin özet kartı çıkar.
- Oyuncu etkinliği "Gizle" ile balondan ve görünümden çıkarabilir; ilerleme durur, hiçbir şey kaybolmaz.

**Bitiş ve sonrası**
- Kalan palamut Sikke'ye çevrilir (§3.3).
- 12 ürün ve sayfa, Anı Dükkânı'nda kalır; sayfa ödülü sonradan da alınır.
- Sonraki yıl: aynı 12 ürün dükkanda yine vardır (sahip olunanlar işaretli) + yeni yılın ek ürünleri ve yeni sayfası (`col.event.harvest_02`). İlk yılın sayfası dondurulmuştur (docs/26 §3.8).

### 3.6 Festival Bileti kancası (1.1-1.2)

Paket `ticket` alanı taşıyorsa etkinliğin ikinci bir ödül yolu vardır (yalnızca kozmetik). Yol ilerlemesi kazanılan jeton toplamıyla ölçülür (harcanan değil). Bilet süresizdir: etkinlik ANI olduktan sonra da Defter'in arşivinden etkinleştirilir; bu durumda yol puanı haftalık tema ve anı zinciri ödüllerinden gelir (docs/25 §3.12). 1.0'da bilet yoktur; şema alanı hazırdır.

### 3.7 Haftalık yaratıcı tema (1.0, çevrimdışı)

- Yer: Dünya sekmesi (AS 8) -> "Bu haftanın teması" kartı. Büyük tema resmi + 3 örnek silüet (ilham için; kopyalanacak model değil).
- Seçim: `haftaİndeksi = floor(1970-01-05'ten bu yana geçen yerel gün / 7) mod 52` (pazartesi başlangıçlı). Aynı hafta herkes aynı temayı görür (çevrim içi dönemdeki meydan okumayla aynı takvim).
- Akış: oyuncu istediği şeyi yapar (yaratım, bölge düzeni, kıyafet...) -> foto modunda çeker -> "Bu haftanın temasına ekle" düğmesiyle işaretler. **Doğrulama yoktur**: fotoğrafın temaya uyup uymadığına oyun karar vermez.
- Ödül (tema başına bir kez): tema çıkartması (Tema Albümü'ne yapışır) + `r5(30 * g(AS))` Sikke + `cp.photo` kanalından 25 CP (AS başına 3 kotası içinde; kota doluysa CP verilmez, diğer ödüller verilir).
- **Tema Albümü:** o güne kadar gelmiş bütün haftaların temaları albümde durur ve **her zaman** yapılabilir (aynı ödülle). Gelecek haftaların temaları görünmez. Kaçan hafta, seri, "geç kaldın" yoktur.
- Fotoğraf albüme (1.1'den itibaren Ada Günlüğü'ne) tema etiketiyle eklenir; gönderim, paylaşım zorunluluğu, karşılaştırma yoktur.
- Çevrim içi (B5, ADR 0010): aynı 52 tema listesi **Haftalık vitrin**in konusudur (§3.7.1); yerel akış (ödül, albüm) aynen çalışmaya devam eder, vitrine gönderim ödülü değiştirmez.

#### 3.7.1 Haftalık vitrin (çevrim içi, `online.challenge` bayrağı)

ADR 0010 madde 5: **yarış yoktur**. Puan, sıralama, oy sayısı, "en çok", "kazanan" yoktur; tepki yalnızca hazır çıkartmadır (docs/29 §3.10) ve hiçbir yerde sayı olarak gösterilmez (sahibine yalnızca alınan çıkartma TÜRLERİ gider). Her yaşta aynı.

| Konu | Kural |
|---|---|
| Yer | Dünya > Tema sekmesi > "Haftalık vitrin" (çevrim içi katman kuruluysa; yoksa "Yakında" yer tutucusu) |
| Gönderi | O haftanın temasına: kendi **yayındaki** planı (`showcaseSubmit`) ya da oyun içi **fotoğraf** (foto incelemesinde "vitrine gönder"; kamera değil, ham çekim, ≤ 640 px JPEG, üst veri yok). Hafta başına en çok 3, günde 3 (hız sınırı) |
| Hafta | Sunucu saati, UTC pazartesi (`weekOfMs`; çevrimdışı tema ile aynı epok/`mod 52`). Sunucu tema anahtarı bilmez: istemci `weeklyThemeOfWeek(hafta)` ile çözer |
| Onay | Plan: plan zaten onaylı olmalı; arkadaş kitlesi hemen yayında, `public` insan incelemesi. Fotoğraf: **her zaman insan incelemesi** (otomatik görüntü sınıflandırıcı yok), karar gelene kadar yalnız sahibi görür |
| Kitle | Arkadaşlar (onaylı); yetişkin bandında `public` (yalnız doğrulanmış yetişkin, insan onaylı, tercihe bağlı); 13 altı ve 13-17 `public` göremez, yalnız onaylı arkadaşlarının ve küratörlü "çocuklara uygun" içeriği görür |
| 13 altı | Doğrulanmış ebeveyn izni kapsamı (`publishPlans`) + ebeveyn kapısı (`share`); fotoğraf/plan adı yok (yalnız amblem) |
| Arşiv | Hafta değişince eski vitrin **arşive** gider (okunur; yeni tepki yok). Arşiv + TTL: hafta sonu + 52 hafta (+ 7 gün pay), sonra silinir (docs/33 §3.11) |
| Geri çek | Sahibi anında kaldırır; plan geri çekilirse bağlı öğe de kalkar; plan şikâyetle gizlenirse öğe sahibine "inceleniyor", başkasına görünmez |
| Sunucu otoriter | onay (`publishPlans`), hesap yaşı (7 gün), hız/hafta sınırı, kitle, şema/EXIF/boyut, engel, arşiv. İstemci yalnızca ister |


**Gömülü tema listesi (52)**

| # | Tema | # | Tema | # | Tema | # | Tema |
|---|---|---|---|---|---|---|---|
| 1 | Minik bir kafe | 14 | Oyun parkı | 27 | Balıkçı kulübesi | 40 | Kar olmayan kış |
| 2 | En yüksek kule | 15 | Çiçek bahçesi | 28 | Tren istasyonu | 41 | Işıklar sokağı |
| 3 | Bir köprü | 16 | Korsan koyu | 29 | Yel değirmeni | 42 | Hayvan oteli |
| 4 | Ağaç ev | 17 | Uzay üssü | 30 | Kitap köşesi | 43 | Su parkı |
| 5 | Deniz feneri | 18 | Pazar yeri | 31 | Müzik sahnesi | 44 | Şato kapısı |
| 6 | Piknik alanı | 19 | Gizli bahçe | 32 | Spor günü | 45 | Dondurma arabası |
| 7 | Hayvan köşesi | 20 | Kamp ateşi | 33 | Bilim fuarı | 46 | Sessiz köşe |
| 8 | Renkli sokak | 21 | Robot arkadaş | 34 | Masal evi | 47 | Dev bir şey |
| 9 | Liman | 22 | Çay bahçesi | 35 | Balon şenliği | 48 | Minicik bir şey |
| 10 | Bir heykel | 23 | Tek renkli dünya | 36 | Taş bahçesi | 49 | Dönen bir şey |
| 11 | Sahil partisi | 24 | Gelecekten bir ev | 37 | Çiftlik | 50 | Kendi bayrağın |
| 12 | Gece bahçesi | 25 | Eski bir köy | 38 | Şeker adası | 51 | Arkadaşına hediye |
| 13 | Kapı ve pencere | 26 | Bulutların üstünde | 39 | Deniz altı | 52 | Adanın kalbi |

Her tema resimli bir kartla sunulur; metin ikincildir. Temalar İlham kartlarıyla (docs/14) aynı biçimdedir ve aynı çıkartma mekaniğini kullanır.

### 3.8 Anı Dükkânı

Amaç: etkinlik bitince "kaçırdım" duygusunu kaldırmak (plan §13-25).

| Kural | Değer |
|---|---|
| Açılış | İlk etkinlik örneği ANI durumuna geçince |
| Yer | Adadaki "anı" tezgahı (etkinlik tezgahının dönüştüğü dekor) ve Dünya sekmesi -> Anılar; tezgahı olmayan oyuncu için Defter'deki etkinlik sayfasının silüetlerinden |
| İçerik | Geçmiş tüm etkinlik örneklerinin alınmamış dükkan ürünleri. **Hepsi her zaman listelenir**; dönen raf, sınırlı stok, günlük ürün yoktur |
| Fiyat | Sikke: `jetonFiyatı * r5(8 * g(AS))` (çevrim kurunun 1,6 katı). Örnek, AS 12: Balkabağı 10 palamut -> 10 x 60 = 600 Sikke |
| İnci | Anı Dükkânı İnci istemez, gerçek para istemez |
| Anı zinciri | Bitmemiş etkinlik görevleri Defter'de kalır; ödüller §3.3 kural 4 |
| Sayfa | Etkinlik koleksiyon sayfası Anı Dükkânı alımlarıyla tamamlanabilir; ödülü aynıdır |
| Hiç katılmamış oyuncu | Etkinlik penceresinden sonra kuran oyuncu da geçmiş etkinliği Anı Dükkânı'nda görür (paket uygulamadaysa) ve her şeyi alabilir; zincir "anı zinciri" olarak ona da açıktır |
| Sonraki yıl | Aynı etkinlik geri geldiğinde eski ürünler jetonla yeniden alınabilir; Anı Dükkânı fiyatı değişmez |

Ekonomi notu: Anı Dükkânı bir Sikke yutağıdır (docs/24 §3.11); fiyatın `g(AS)` ile ölçeklenmesi, geç oyuncunun eski etkinliği birkaç dakikada tüketmesini önler ama hiçbir oyuncuyu dışarıda bırakmaz.

## 4. Veri

Şemalar docs/47 (`Event`, `EventState`, `EventCalendar`). Paket örneği §3.2'de.

Takvim:

```json
{
  "ver": 1,
  "rules": { "maxSeason": 1, "maxFestival": 1, "minWindowDays": 14 },
  "slots": [
    { "event": "event.season.harvest", "start": "09-20", "end": "10-31" },
    { "event": "event.season.winter", "start": "12-10", "end": "01-20" }
  ],
  "weeklyThemes": { "epochMonday": "1970-01-05", "list": ["theme.weekly.cafe_01", "theme.weekly.tower_01"] }
}
```

Oyuncu durumu:

```json
{
  "events": {
    "event.season.harvest@2027": {
      "state": "active",
      "tokens": 42,
      "tokensEarnedTotal": 97,
      "nodes": [{ "uid": "n1", "charges": 2 }, { "uid": "n2", "charges": 0 }, { "uid": "n3", "charges": 3 }],
      "acc": 6,
      "shopOwned": ["deco.event.pumpkin_01", "char.hat.woolcap_01"],
      "hidden": false,
      "converted": false
    }
  },
  "memoryShop": { "owned": [] },
  "weeklyThemes": { "done": ["theme.weekly.cafe_01"], "firstSeenWeek": 3004 },
  "settings": { "seasonLook": "auto" }
}
```

Komutlar: `StartEventCommand{instance}`, `EndEventCommand{instance}`, `BuyEventItemCommand{instance, asset}`, `BuyMemoryItemCommand{asset}`, `MarkWeeklyThemeCommand{themeId, photoId}`. Servis: `RemoteContentService.listEventPackages()` (1.0: yerel uygulama, gömülü manifest; 1.5: CDN). Tarih, enjekte edilen saat servisinden okunur (plan §7.2); çekirdek sistem saate doğrudan bakmaz.

## 5. Hata durumları

| Durum | Neden | Önleme | Tespit | Kurtarma |
|---|---|---|---|---|
| Takvimde paket yok | Paket o sürümde gömülü değil | Boş yuva geçerli durumdur | Yükleme | Yuva atlanır; hata gösterilmez |
| Paket bozuk / hash uyuşmuyor | Dosya bozulması | Manifest hash denetimi | Yükleme | Etkinlik açılmaz; tanılama günlüğü; oyun normal sürer |
| Pakette eksik varlık | İçerik hatası | İçerik doğrulayıcı | Derleme | Çalışma zamanında ürün gizlenir, yer tutucu; sayfa o girdiyi saymaz |
| Saat geri alındı | Kullanıcı | Örnek anahtarı mandalı; `converted` bayrağı | Tarih < son görülen tarih | Durum geri dönmez; çevrim tekrarlanmaz |
| Saat ileri alındı, etkinlik erken bitti | Kullanıcı | - | - | Jeton çevrilir; eşyalar Anı Dükkânı'nda; kayıp yok |
| Oyun açıkken pencere kapandı | Gece yarısı | Denetim yalnızca açılış/ön planda | - | Oturum boyunca etkinlik açık kalır |
| Jeton çevrimi sırasında uygulama kapandı | Yaşam döngüsü | Tek atomik komut | Komut günlüğü | Açılışta komut ya tam uygulanmış ya hiç; yeniden denenir |
| Tezgah adaya sığmıyor | Dolu ada | Tezgah 2x2; "sakla"da da dükkan Defter'den açılır | - | Tezgahsız erişim yolu her zaman var |
| Jeton noktası için boş hücre yok | Dolu ada | Noktalar ayak izi 1; bulunamazsa envantere hazır kopya | Başlatma | Oyuncu istediği yere koyar |
| Etkinlik, AS < `minAs` oyuncuda | Yeni oyuncu | `minAs` | - | AS'ye ulaşınca pencere açıksa başlar; değilse Anı Dükkânı |
| Mevsim görünümü performansı düşürdü | Min cihaz | Parçacık bütçesi; kalite profili | Kare süresi izleme | Görünüm kademeli kısılır (önce parçacık, sonra sis) |
| Aynı anda iki mevsim | Takvim hatası | Doğrulayıcı | Derleme | Yayına çıkamaz |
| Haftalık tema indeksi yıl geçişinde tekrar etti | Hafta 53 | Epok tabanlı sürekli indeks | Birim test | - |
| Sonraki yıl paketi güncellendi, eski örnek kayıtta | Sürüm | Örnek anahtarı yıl içerir; sayfalar dondurulmuş | Geçiş testi | Eski örnek ANI olarak korunur |
| 1.5'te çevrimdışı dönem etkinlik ödülleri | Sunucuya taşıma | `integrity` makullüğü: İnci <= etkinliğin verebildiği | Sunucu denetimi | Sınıra kırp |

## 6. Test ve kabul ölçütleri

1. Yaşam döngüsü: enjekte saatle YOK -> ETKİN -> BİTTİ -> ANI -> sonraki yıl; her geçiş idempotent; saat ileri/geri rastgele oynatılan özellik testinde jeton çevrimi en çok bir kez, hiçbir sahip olunan eşya kaybolmaz.
2. QA botu: Hasat Şenliği zinciri AS 5 oyuncuyla (Kafe'siz yol) ve AS 12 oyuncuyla baştan sona tamamlanır; dükkanın 12 ürünü alınır; sayfa tamamlanır.
3. Simülatör etkinlik koşusu (docs/24 A14): `gundelik` profil 42 günlük pencerede dükkanın tamamını alabiliyor; `aktif` profil ilk 10 günde bitirmiyor (tek oturumda tüketme denetimi: maraton bot ilk gün dükkanın <= %60'ı).
4. Bitiş: pencere dışına çıkınca kalan jeton Sikke'ye çevrilir; yerleştirilmiş nesneler yerinde; `tempDecor` kalkar; bitmemiş zincir Defter'de tamamlanabilir.
5. Anı Dükkânı: etkinliği hiç görmemiş kayıtla 12 ürün listelenir ve Sikke ile alınır; sayfa ödülü alınır.
6. Haftalık tema: indeks formülü yıl geçişlerinde sürekli; aynı hafta aynı tema; albümde geçmiş temalar yapılabilir; gelecek temalar görünmez; işaretleme doğrulama istemez.
7. Geri sayım yokluğu: etkinlik arayüzünde kalan gün/saat gösteren bileşen yok (lint + Playwright metin taraması).
8. Uçak modu: etkinlik tüm akışlarıyla çalışır; ağ isteği sayısı 0.
9. Performans: mevsim görünümü açıkken min cihazda 30 fps ve parçacık bütçesi tutuyor (sentetik 1.000 nesneli ada).
10. Metinsiz derleme: 4-6 yaş testinde çocuk tezgaha dokunup bir ürün alabiliyor ve yerleştirebiliyor.
11. İçerik doğrulayıcı: §3.2 kuralları; takvim çakışması; paket şeması.
12. Sözleşme testi: `RemoteContentService` sahte CDN uygulamasıyla aynı paketi teslim eder (1.5 hazırlığı, plan §7.10).

## 7. Bağımlılıklar

docs/24 (jeton çevrimi, `g(AS)`, EP havuzu, simülatör), docs/27 (koşul dili, görev balonu), docs/26 (etkinlik sayfası, dondurulmuş sayfa), docs/25 (Festival Bileti), docs/20 (istekler; özel konuk 1.1), docs/22 (teslim edilen yemekler), docs/31 (foto modu, Ada Günlüğü), docs/14 (İlham kartları ile ortak biçim), docs/35 ve 37 (mevsim görünümü, parçacık bütçesi), docs/41 (çevrimdışı), docs/46 (`RemoteContentService`, saat servisi), docs/47 (şemalar), docs/48 (paketleme), docs/29 ve 32 (1.6 gönderimli meydan okuma).

## 8. Yeni sabitler (öneri)

Ekonomiyle ilgili olanlar simülatörle doğrulanacaktır.

| Sabit | Değer |
|---|---|
| Şablon pencereleri | mevsim 5-6 hafta; festival 2 hafta; en az 14 gün |
| Eşzamanlılık | en çok 1 mevsim + 1 festival |
| Etkinlik `minAs` | >= 5 |
| Yıllık takvim yuvaları ve tarihleri | §3.4 |
| Hasat Şenliği penceresi | 20 Eylül - 31 Ekim |
| Zincir | 8 adım; 160 palamut + 15 İnci |
| Dükkan | 12 ürün; 300 palamut |
| Jeton noktaları | 3 nokta, 3 şarj, verim 1, 10 EP/şarj |
| Konuk isteği jetonu | 3 |
| Etkinlik sayfası ödülü | 60 CP + 5 İnci + Meşe Yaprağı Tacı |
| Jeton -> Sikke | `r5(5 * g(AS))` |
| Anı Dükkânı fiyatı | jeton başına `r5(8 * g(AS))` Sikke |
| Mevsim parçacık bütçesi | 40 / 80 / 120 |
| Haftalık tema | 52 tema; ödül `r5(30 * g(AS))` Sikke + çıkartma + `cp.photo` |
| Hafta indeksi epoku | 1970-01-05 (pazartesi) |

Planla çelişki ve boşluklar (G0 durumu): (1) G0'da kapatıldı: Meydan 1.0 binasıdır (AS 17, docs/10). Etkinlik en düşük AS 5'te başlayabildiği için binadan bağımsız bir **tezgah** nesnesiyle kurulur; Meydan kurulunca tezgah ona bağlanabilir. (2) Plan "kaçırılan eşyalar sonraki yıl ve Anı Dükkânı'nda geri gelir" der ama Anı Dükkânı'nın birimini söylemez; burada yeni birim açmamak için Sikke seçildi. (3) Plan haftalık temanın ödülünü "yerel" diye bırakır; burada `cp.photo` kanalına ve AS kotasına bağlandı. (4) 1.0 etkinliğinin hangi mevsim olacağı yayın tarihine bağlıdır; Hasat Şenliği bir varsayımdır. (5) Planın §9 kenar senaryosu "uçak modunda etkinlik bitişi" burada yerel tarih denetimiyle çözüldü; "saat dilimi/cihaz tarihi tutarlılığı" (§13-49) için kabul edilen davranış §3.3'te yazılıdır.
