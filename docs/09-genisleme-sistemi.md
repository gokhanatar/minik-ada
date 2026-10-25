# 09 — Genişleme Sistemi

> Kapsam: **1.0** 4 başlangıç + 32 açılabilir parsel (alan 36 parsel baştan hazır; 1.0 parsel tavanı 22, AS tavanı 25), keşif işaretli 10 parsel, 6 kilometre taşı projesi, 8 parsel şablonu. **1.1–1.4** parsel tavanı 26 / 30 / 33 / 36 (AS 28 / 32 / 36 / 40), yeni şablonlar ve keşif ödülleri (alan büyümez). **2.0** 96x96 alan (144 yuva), ikinci ada.

## 1. Amaç ve ilkeler

Genişleme, adanın fiziksel büyümesidir ve oyunun en görünür ilerleme ödülüdür ("sis perdesinin kalkması").

1. **Sırayı oyuncu seçer.** Sınırdaki her parsel açılabilir; maliyet konuma değil **açılış sırasına** bağlıdır. Böylece "en ucuz yol" diye bir optimizasyon yoktur.
2. **Sürpriz kutu yok.** Açılacak parselin arazisi ve keşif işareti, açmadan önce silüet olarak görünür.
3. **Anında.** Onaydan sonra 2–4 sn'lik atlanabilir animasyon; bekleme yok (K15).
4. **Geri dönüşsüz ama zararsız.** Açılan parsel kapatılamaz; açmanın hiçbir olumsuz sonucu yoktur.
5. **Her 5. açılış bir projedir.** Sayı ödemek yerine küçük bir ortak iş yapılır; ada kalıcı bir simge yapı ve yeni bir imkân kazanır.

## 2. Kararlar

| Karar | Sonuç |
|---|---|
| Plan 3.1 | Parsel 8x8; başlangıç 4; 1.0 tavanı 22 (1.1: 26, 1.2: 30, 1.3: 33, 1.4: 36; alan 36 parsel baştan hazır); komşu parsel seçimi oyuncunun; keşif işaretleri; açma şartı AS + Sikke + 1–2 malzeme; her 5. parselde kilometre taşı projesi; `P(n) = 200 * 1.35^n` |
| K15 | Süre yok; proje adımları emekle tamamlanır |
| K3 | Kapı yalnızca Ada Seviyesi (AS); ikinci bir seviye yok |
| Plan 3.2 zaman eğrisi | 30 dk: 5. parsel; 1 saat: 6; 1 gün: 9; 7 gün: 12; 30 gün: 16; 90 gün: 22 (1.0 tavanı); 6 ay: 26 (1.1); 1 yıl: 30–33 (1.2–1.3); 2 yıl: 36 (1.4). Ömürlük ilerleme: son parseller yıllar içinde açılır |
| Plan 3.3 | Kilometre taşı projelerini Usta Kulübesi yürütür |
| K14, K18 | Açma akışı yazısız anlaşılır; satın alma içermez (gerçek parayla parsel satılmaz) |

## 3. Kurallar ve akışlar

### 3.1 Tanımlar

- `n`: açılış sıra numarası, **0'dan başlar**. `n = 0` ilk satın alınan parseldir (toplam 5. parsel). `n = 31` son parseldir (toplam 36.).
- `toplam = n + 5`.
- **Sınır (frontier):** açık bir parsele **kenar** komşusu olan, alan içindeki (`px, pz` -3..2) açılmamış parsel. Köşe komşuluğu yetmez.

### 3.2 Parsel durum makinesi

```
SEA -> FRONTIER -> SELECTED -> OPENING -> OPEN
          ^            |
          +--(iptal)---+
```

| Geçiş | Koşul | Sonuç |
|---|---|---|
| SEA -> FRONTIER | bir kenar komşusu OPEN oldu | sis incelir, silüet görünür |
| FRONTIER -> SELECTED | oyuncu dokundu | kamera parsele döner; maliyet kartı açılır (3.4) |
| SELECTED -> OPENING | tüm şartlar tamam, onay | `island.parcel.open` komutu işlenir (atomik); animasyon başlar |
| OPENING -> OPEN | animasyon bitti veya atlandı | parsel kullanılabilir |

`OPENING` yalnızca görsel durumdur; state komutla birlikte `OPEN` olur. Animasyon sırasında uygulama kapanırsa parsel açık olarak yüklenir.

### 3.3 Açma şartları

Dördü birlikte aranır:
1. Parsel FRONTIER.
2. `AS >= asKapısı(toplam)`.
3. `Sikke >= P(n)` ve tablodaki malzemeler.
4. `toplam` bir kilometre taşıysa (9, 14, 19, 24, 29, 34): ilgili proje tamamlanmış olmalı (3.7). Bu satırlarda malzeme proje adımlarında ödenir; Sikke `P(n)` yine ödenir.

**AS kapısı bir alt sınırdır.** Erken oyunda kapı, geç oyunda Sikke belirleyici olur.

### 3.4 Maliyet tablosu (36 parsel)

Yuvarlama kuralı: 1.000'in altı 10'a; 10.000'in altı 50'ye; 100.000'in altı 500'e; üstü 5.000'e.

| Toplam parsel | n | AS kapısı | Sikke `P(n)` | Malzeme | Not |
|---|---|---|---|---|---|
| 1–4 | — | 1 | 0 | — | başlangıç |
| 5 | 0 | 4 | 200 | taş 2, lif 2 | öğretici içinde (20–30. dk) |
| 6 | 1 | 6 | 270 | taş 3, lif 2 | |
| 7 | 2 | 8 | 690 | taş 4, lif 4 | |
| 8 | 3 | 9 | 1.100 | taş 5, lif 6 | |
| 9 | 4 | 11 | 1.650 | proje KT1 | kilometre taşı |
| 10 | 5 | 12 | 2.450 | taş 8, tahta 2 | |
| 11 | 6 | 13 | 3.450 | odun 8, kil 5 | |
| 12 | 7 | 14 | 4.600 | taş 10, tahta 3 | |
| 13 | 8 | 15 | 5.950 | metal 5, tahta 4 | |
| 14 | 9 | 16 | 7.500 | proje KT2 | kilometre taşı |
| 15 | 10 | 18 | 9.250 | odun 12, tuğla 4 | |
| 16 | 11 | 19 | 11.000 | taş 24, metal 10 | |
| 17 | 12 | 20 | 13.000 | lif 24, kumaş 6 | |
| 18 | 13 | 21 | 15.000 | metal 14, tuğla 8 | |
| 19 | 14 | 22 | 16.500 | proje KT3 | kilometre taşı |
| 20 | 15 | 23 | 18.000 | kristal 6, tahta 12 | |
| 21 | 16 | 24 | 24.500 | taş 36, tuğla 12 | |
| 22 | 17 | 25 | 33.000 | metal 20, kumaş 10 | 1.0 parsel tavanı (AS 25); sonrası CP birikir, tavan yükselince geriye dönük işlenir |
| 23 | 18 | 26 | 44.500 | kristal 8, cam 6 | |
| 24 | 19 | 27 | 51.000 | proje KT4 | kilometre taşı |
| 25 | 20 | 27 | 58.500 | odun 48, tuğla 16 | |
| 26 | 21 | 28 | 67.500 | taş 48, cam 8 | 1.1 parsel tavanı (AS 28) |
| 27 | 22 | 30 | 77.500 | metal 28, kumaş 14 | |
| 28 | 23 | 31 | 89.000 | kristal 12, tahta 24 | |
| 29 | 24 | 31 | 105.000 | proje KT5 | kilometre taşı |
| 30 | 25 | 32 | 120.000 | kil 40, cam 10 | 1.2 parsel tavanı (AS 32) |
| 31 | 26 | 33 | 135.000 | metal 36, tuğla 20 | |
| 32 | 27 | 34 | 155.000 | kristal 16, kumaş 18 | |
| 33 | 28 | 35 | 180.000 | tahta 40, cam 12 | 1.3 parsel tavanı (AS 36) |
| 34 | 29 | 37 | 205.000 | proje KT6 | kilometre taşı |
| 35 | 30 | 38 | 235.000 | tuğla 30, kristal 18 | |
| 36 | 31 | 40 | 275.000 | cam 16, kristal 20 | 1.4 parsel tavanı (AS 40); son parsel: "ada tamam" töreni |

Toplam Sikke: 1.966.110 (parçalı eğri ve n = 2..14 geçersiz kılması; saf `200 * 1.35^n` 8.467.130 olurdu; geçersiz kılmasız parçalı eğri 1.924.630 idi). Malzeme miktarları, o AS'de erişilebilir Depo tavanını aşmaz (`docs/11` 3.3).

**Simülatör uyarısı:** saf `200 * 1.35^n` formülünde son 8 parsel toplam maliyetin yaklaşık %90'ıydı ve 16 binanın tüm seviyelerinin toplamının (yaklaşık 283.000 Sikke) 30 katıydı. Bu yüzden parçalı eğri uygulandı (`docs/24` §8 madde 4; içerik `rules/parcels.json` ve simülatör `parcel.useCandidate`): `P(n) = 200 * 1.35^n` (n <= 18), sonrası `P(18) * 1.15^(n-18)`; son parsel 275.000. Tablo bu eğriyle hesaplanmıştır; **istisna (parsel1b, 2026-10-25):** n = 2..14 satırlarında Sikke formülden yüksektir (`rules/parcels.json` `formula.overrides`; 270 ve 18.000 formül değerindedir) ve 5-15. satırlarda odun/taş bedeli aşağı çekilmiştir (aşağıda). Gerekçe: simülatörde odun ve taş bağlayıcı birimdir, Sikke ise AS 4-20 arasında bollaşır (cüzdan 1. günde ~15.000, 20. günde ~100.000; `docs/24` §3.12 A5); parsel bedelini odundan Sikke'ye kaydırmak odunu isteklere ve binalara bırakır (A11) ve parseli yeni bir Sikke yutağı yapar. Satır 5'in Sikke'si (200) öğretici akışına bağlı olduğundan, satır 6'nınki (270) ilk saat bütçesine bağlı olduğundan değişmedi (`docs/24` §3.5 el hesabı).

### 3.5 Açma akışı (oyuncu gözünden)

1. Kur modunda veya genel bakışta sınır parseline dokun.
2. Kamera parseli çerçeveler; sis altında arazi silüeti, varsa keşif işareti ve parselin şablon ikonu görünür.
3. Maliyet kartı: Sikke kavanozu + malzeme resimleri (elde olan dolu ve parlak, eksik soluk kontur) + AS rozeti. Eksiğe dokununca kamera kaynağına gider (`docs/19`).
4. Şartlar tamamsa onay düğmesi zıplar. Dokunuş -> komut.
5. Animasyon (2–4 sn, atlanabilir): sis yukarı çekilir, kara denizden yükselir, kıyı köpüğü, tek "açılış" sesi, konfeti.
6. Kamera geri çekilir; yeni parsel boştur ve hemen kullanılabilir.

Kart hiçbir yerde sayaç, süre veya gerçek para göstermez.

### 3.6 Parsel şablonları

Açılan parselin başlangıç arazisi bir şablondan gelir. Şablon **açmadan önce bellidir** (silüet).

| Şablon | İçerik | Ağırlık |
|---|---|---|
| `parcel.flat` Düzlük | yükseklik 0, çim | 8 |
| `parcel.meadow` Çayır | çim + çiçek serpmesi, 1 lif çalısı | 5 |
| `parcel.grove` Koru | 4–6 yabani ağaç kaynak noktası | 5 |
| `parcel.rocks` Kayalık | 3–4 kaya kaynak noktası, taban boyası çakıl | 4 |
| `parcel.beach` Kumsal | kum, dış kenarda yumuşak kıyı | 4 |
| `parcel.hill` Tepecik | 3x3 ile 4x5 arası yükseklik 1, ortasında 2x2 yükseklik 2 | 3 |
| `parcel.pond` Gölet | 4–8 hücrelik su, çevresi yosun boyası | 2 |
| `parcel.cove` Koy | dış kenardan içeri 2x3 su girintisi, kum | 1 |

Kurallar:
- Seçim: `hash(islandSeed, px, pz)` ile ağırlıklı, belirlenimci. `islandSeed` ilk açılışta üretilir (`docs/39`).
- Keşif işaretli parseller işaret türüne uygun şablon alır (3.8).
- Şablon içeriğinin tamamı sonradan düzenlenebilir: kaynak noktaları taşınır/kaldırılır, yükseklik ve su AS 14 ve KT2 sonrası değiştirilir.
- Şablondaki yükseklik ve su, oyuncu o araçları açmamışken de vardır; bina koymak isteyen oyuncuya yerleştirme doğrulayıcı "düzle" düzeltmesini önerir (`docs/17` 3.9).
- Şablon hiçbir zaman Varış Noktası erişimini kesmez (şablon doğrulayıcı: her şablonun dört kenarında en az 2 yürünebilir geçiş hücresi).

### 3.7 Kilometre taşı projeleri

Her 5. açılışta (toplam 9, 14, 19, 24, 29, 34) parsel **bir proje tamamlanarak** açılır. Proje Usta Kulübesi panelinden ve sınır parsellerinin üstündeki proje işaretinden izlenir.

**Genel yapı (her proje 3 adım, zamanlayıcı yok):**
1. **Topla ve getir:** malzemeler Usta Kulübesi'ne teslim edilir (kısmi teslim serbest, teslim edilen geri alınamaz, ilerleme kayıtlıdır).
2. **Parça yap:** Atölye'de projeye özel 1 bileşen zanaatlanır (tarif proje başlayınca açılır).
3. **Birlikte kur:** oyuncu usta ile simge yapının yanına gelir, 3 dokunuşluk ortak kurulum etkileşimi; ardından 3–4 sn tören animasyonu (atlanabilir).

Proje bitince oyuncu **herhangi bir sınır parselini** seçer; `P(n)` Sikke ödenir, parsel açılır ve simge yapı o parsele konur (sonradan taşınabilir, saklanabilir, silinemez).

| Proje | Toplam parsel | AS | Usta Kulübesi | Malzeme teslimi | Atölye bileşeni | Simge yapı (ayak izi) | Açtığı imkân |
|---|---|---|---|---|---|---|---|
| KT1 Eski Köprü | 9 | 11 | L1 | odun 6, taş 14, lif 10, tahta 2 | köprü kirişi (tahta 2) | taş kemerli köprü (2x4) | `deco.bridge.*` köprü ailesi; su üstünden yürüyerek geçiş |
| KT2 Pınar | 14 | 16 | L2 | taş 30, metal 12, tuğla 10 | pınar oluğu | taş pınar havuzu (3x3) | arazi **su fırçası** (`docs/17`), gölet süsleri |
| KT3 Eski Fener | 19 | 19 | L3 | metal 24, cam 8, tahta 20 | fener merceği | deniz feneri (3x3, yüksek) | gece dönen ışık huzmesi; "fener" aydınlatma ailesi |
| KT4 Yel Değirmeni | 24 | 21 | L3 | tahta 36, kumaş 20, metal 24 | kanat mili | yel değirmeni (3x3) | değirmen/kanat/dişli parça ailesi; Canlandır için "rüzgârla dön" davranışı |
| KT5 Antik Kemer | 29 | 23 | L4 | taş 60, tuğla 30, kristal 14 | kilit taşı | antik taş kemer (4x2) | antik taş parça ailesi; keşif kaydı |
| KT6 Seyir Kulesi | 34 | 25 | L5 | tahta 50, metal 40, cam 20, kristal 16 | kule dürbünü | seyir kulesi (3x3, en yüksek) | "kuş bakışı tur" kamera yolu (`docs/18`); foto modu için yüksek bakış noktası |

Kurallar:
- Proje, önceki parsel açıldığı anda görünür olur (ör. 8. parsel açılınca KT1 kartı). Başlamak için AS kapısı beklenmez; teslim erken yapılabilir. Açılış için AS kapısı aranır.
- Proje sırasında oyuncu başka hiçbir şeyden alıkonmaz; tek görev balonu yalnızca oyuncu projeyi seçmişse projeyi gösterir.
- Simge yapılar "sadece dekor" değildir: her biri tabloda yazan kalıcı imkânı açar ve bir etkileşim noktası taşır (köprüden geç, pınardan su iç, fenere çık, değirmeni izle, kemerin altından geç, kuleye çık).
- Simge yapılar tekildir; çoğaltılamaz, plan olarak kaydedilemez. Aileleri (köprü, fener vb.) normal dekor/parça olarak çoğaltılır.
- Canlılık Puanı ödülü `docs/06` §3.6 kurallarıyla verilir; değerler `docs/24`.

### 3.8 Keşif işaretli parseller

32 açılabilir parselin **10'u** keşif işaretlidir. İşaret, sis altında silüet olarak görünür.

**Dağıtım (belirlenimci, `islandSeed` ile):**

| Halka | Tanım | Parsel sayısı | İşaret sayısı |
|---|---|---|---|
| İç halka, kenar komşuları | başlangıç bloğuna kenar komşusu | 8 | 2 |
| İç halka, köşeler | başlangıç bloğuna köşe komşusu | 4 | 1 |
| Dış halka | alanın en dış sırası | 20 | 7 |

Kısıtlar: aynı türden iki işaret kenar komşusu olamaz; iç halka kenar komşularındaki 2 işaret farklı türdendir (oyuncu erken çeşit görür).

**Türler ve ödüller.** Ödül, parselin konumuna değil **o türden kaçıncı keşif olduğuna** bağlıdır; böylece her oyuncu aynı ödülleri aynı sırada alır, konum şansı yoktur.

| Tür | Adet | Şablon | Keşif eylemi | 1. keşif | 2. keşif | 3. keşif | 4. keşif |
|---|---|---|---|---|---|---|---|
| Enkaz | 4 | kumsal veya koy | kumu 3 dokunuşla kaz | fıçı, sandık, çapa dekor tarifleri | halat ve ağ çit ailesi | gemi feneri aydınlatma ailesi | dümen ve bayrak direği parça ailesi |
| Kayalık | 3 | kayalık | kayayı 3 dokunuşla kır | kalıcı metal damarı (2 kaynak noktası) | kalıcı kristal damarı (1 nokta) | kristal damarı (2 nokta) + mağara ağzı dekoru | — |
| Antik taş | 3 | tepecik veya düzlük | yosunu 3 dokunuşla temizle | antik sütun parça ailesi | mozaik zemin kaplaması ailesi | "gizemli heykel" etkileşimli dekoru | — |

Kurallar:
- Her keşif ayrıca Ada Defteri keşif sayfasına kayıt düşer (`docs/26`); Canlılık Puanı `docs/06` §3.6 (keşif başına 1 kez).
- Keşif nesnesi parsel açılınca haritada durur; oyuncu istediği zaman keşif eylemini yapar. Kaçırılamaz, süresi yoktur.
- Keşiften sonra kalıntı, taşınabilir ve saklanabilir bir dekora dönüşür.
- İşaretli parselin maliyeti işaretsizle aynıdır.
- Kütüphane "Arşiv" uzmanlaşması (`docs/11`) işaretli parsellerin ödülünü açmadan önce resimli gösterir.

### 3.9 Kıyı binalarıyla etkileşim

Kıyı kurallı bir binanın su hücreleri açılmamış bir parselin denizinde duruyorsa (`docs/10` 3.4) ve oyuncu o parseli açmak isterse: maliyet kartında "önce taşı" piktogramı çıkar; tek dokunuşla bina en yakın geçerli kıyıya taşıma hayaletine alınır. Bina taşınmadan komut işlenmez (RESERVED).

### 3.10 Son parsel

36. parsel açılınca: "ada tamam" töreni (tüm sakinler el sallar, genel bakış turu), Ada Defteri'nde ada haritası sayfası tamamlanır. Genişleme paneli kapanmaz; 2.0 alanı için sisin ötesinde uzak ada silüeti gösterilir (yalnızca görsel).

## 4. Veri

```json
{
  "expansion": {
    "islandSeed": 928374611,
    "openedCount": 9,
    "milestones": {
      "kt1": { "state": "DONE", "delivered": { "res.wood": 20, "res.stone": 16, "res.plank": 6 }, "component": true, "landmarkUid": 2210 },
      "kt2": { "state": "ACTIVE", "delivered": { "res.stone": 12 }, "component": false, "landmarkUid": null }
    },
    "discoveries": [
      { "px": 1, "pz": 0, "kind": "wreck", "order": 1, "state": "CLAIMED" },
      { "px": -2, "pz": 1, "kind": "rocks", "order": null, "state": "HIDDEN" }
    ]
  }
}
```

İçerik tanımı (salt okunur, `content/expansion/`):

```json
{
  "id": "expansion.table_v1",
  "formula": { "base": 200, "growth": 1.35 },
  "rows": [ { "total": 5, "as": 4, "sikke": 200, "materials": { "res.wood": 6, "res.stone": 4 } } ],
  "milestones": [ { "id": "kt1", "total": 9, "as": 11, "needs": { "building.master_hut": 1 }, "deliver": { "res.wood": 20, "res.stone": 16, "res.plank": 6 }, "componentRecipe": "recipe.kt1.beam", "landmark": "landmark.old_bridge", "unlocks": ["family.deco.bridge"] } ]
}
```

- Tablodaki `sikke` değerleri formülden üretilir; içerik doğrulayıcı formül + yuvarlama kuralı ile tabloyu karşılaştırır, sapma hata verir.
- `discoveries[].order` keşif eylemi yapıldığında atanır (o türün kaçıncı keşfi).
- `milestones.*.state`: `LOCKED -> VISIBLE -> ACTIVE -> READY -> DONE`. `READY`: üç adım tamam, parsel seçimi bekleniyor.
- Komutlar: `island.parcel.open {px, pz}`, `expansion.milestone.deliver {id, res, qty}`, `expansion.milestone.assemble {id}`, `expansion.discovery.claim {px, pz}`.

## 5. Hata durumları

| Hata | Neden | Önleme | Tespit | Kurtarma |
|---|---|---|---|---|
| Sınır olmayan parsel açma isteği | UI/state yarışı | komut içinde yeniden denetim | komut reddi | kart kapanır, hiçbir şey harcanmaz |
| Kaynak yetersiz | eksik Sikke/malzeme | onay düğmesi uyur; eksik resimli | komut denetimi | eksik listesi + "nereden bulunur" |
| Çift dokunuşla çift açma | hızlı art arda onay | komut idempotent: `openedCount` beklenen değerle gönderilir | beklenen sıra uyuşmazlığı | ikinci komut reddedilir, tek parsel açılır |
| Animasyon sırasında kapanma | oyuncu uygulamadan çıktı | state komutta yazılır | yükleme | parsel açık, animasyon yinelenmez |
| Şablon bulunamadı | içerik eksik | içerik doğrulayıcı | yükleme | `parcel.flat` ile açılır, tanılama kaydı |
| Şablon nesnesi geçersiz | içerik/sürüm hatası | şablonlar CI'da yerleştirme doğrulayıcıdan geçer | açılışta doğrulama | geçersiz nesne atlanır, parsel açılır |
| Proje bileşeni tarifi kayıp | içerik sürüm farkı | referans bütünlüğü denetimi | proje paneli | bileşen adımı otomatik tamamlanmış sayılır, kayıt düşülür |
| Simge yapı sığmıyor | seçilen parsel dolu değil ama şablon engelli | parsel açılırken serbest alan araması | yerleştirme denetimi | simge yapı envantere verilir, oyuncu yerleştirir |
| Keşif sırası çakışması | bozuk kayıt | `order` yalnızca komutla atanır | yükleme tutarlılık taraması | sıra yeniden hesaplanır; zaten verilen ödül yeniden verilmez |
| `openedCount` ile parsel sayısı uyuşmuyor | bozuk kayıt | tek yazma yolu | yükleme | sayı `OPEN` parsellerden yeniden türetilir |
| Depo tavanı maliyetin altında | denge hatası | içerik doğrulayıcı kuralı (maliyet <= erişilebilir tavan) | CI | içerik hatası; derleme kırılır |

## 6. Test ve kabul ölçütleri

- Tablo testi: 32 satır formül + yuvarlama kuralıyla (n = 2..14 için `formula.overrides` ile) birebir; AS kapıları ve Sikke azalmayan.
- Özellik tabanlı: rastgele açma sırası -> açık parseller her zaman kenar bağlantılı tek bileşen; `openedCount == OPEN sayısı`.
- Dağıtım testi: 10.000 rastgele `islandSeed` -> her adada tam 10 işaret (4/3/3), halka dağılımı 2/1/7, kısıtlar sağlanır.
- Şablon testi: 8 şablon x 4 dönüş -> erişim korunur; tüm şablon nesneleri yerleştirme doğrulayıcıdan geçer.
- Proje testi: her projede üç adım, kısmi teslim, uygulama kapat-aç, tamamla; ödül tek kez verilir.
- Öldürme testi: `island.parcel.open` yazımının her adımında süreç öldürülür -> ya hiç harcanmamış ya parsel açık.
- Ekonomi simülatörü (durum 2026-10-25, parsel1b: kapandı; `docs/sim/rapor-2026-10-25-parsel.md`): `aktif` profilinde parsel sayısı hedef eğrinin +-%15 içinde (30 dk: 5, 1 saat: 6, 1 gün: 9, 7 gün: 12, 30 gün: 16, 90 gün: 22, 6 ay: 26; uzun ufuk koşusunda 1 yıl: 30–33, 2 yıl: 36; `docs/24` §3.12).
- Metinsiz derleme: bot ilk parseli ve KT1'i yazı okumadan açar.
- Kabul: parsel açılış animasyonu min cihazda kare düşürmeden oynar (chunk kurulumu animasyon başlamadan worker'da hazır).

**Simülatör sonucu (2026-10-25, parsel1b; `aktif` medyan toplam parsel, `standart`).** Eski "Bilinen açık" kapandı:

| Satır | Hedef | Önce | Sonra | Sapma (sonra) |
|---|---|---|---|---|
| 30 dk | 5 | 4 (-%20) | 5 | %0 |
| 1 saat | 6 | 4 (-%33) | 6 | %0 |
| 1 gün | 9 | 6 (-%33) | 8 | -%11 |
| 7 gün | 12 | 8 (-%33) | 11 | -%8 |
| 30 gün | 16 | 13 (-%19) | 18 | +%13 |
| 90 gün | 22 | 25 (+%14) | 25 | +%14 |
| 6 ay | 26 | 27 (+%4) | 27 | +%4 |

17 alarmdan 16'sı yeşil (yalnız A5 kırmızı, oran > 3 süresi %84 -> %81). Ne değişti: (1) satır 5-8, 10-13 ve 15'te odun/taş bedeli yarı yarıya ya da daha fazla düştü, satır 5-8 odunsuz (taş + lif), Sikke n = 2..14'te formülün 1,2-2,9 katına çıktı (3.4 tablosu); (2) KT1 teslimi odun 20, taş 16, tahta 6 + bileşen tahta 4 yerine odun 6, taş 14, lif 10, tahta 2 + bileşen tahta 2; (3) bot oyuncu gibi davranır: ilk 3 parselde "yeni alan" değeri, KT1 kartı ve Usta Kulübesi engeli görününce Usta'yı kurma/yükseltme önceliği (`config.policy.parcelBoost`, `ktBoost`, `ustaBoost`; VARSAYIM). Kök neden: simülatörde ham birimlerin her biri ~64 sn oyun süresine eşittir (odun = taş = lif); parsel bedeli süredir. İlk saatte süre AS'yi büyüten kalemlere gider (A13: 60. dk p25 AS 7), bu yüzden 5. ve 6. parselin ham bedeli 4-5 birime indi. 1.-7. günde cüzdan 15.000 Sikke civarında kalır, Sikke yalnız fiyat cüzdanı aşınca bağlar: 7. ve 30. günü Sikke ile tutmak A2/A8'i bozdu (aşağıda). Denenip bırakılanlar: n = 2..17 Sikke 40.000'e kadar (30. gün 17 olur ama A2 ve A8 kırmızı), KT'nin tümüne bot desteği (A15 kırmızı: 1.2 içerik kuraklığı 88 -> 235 gün), tüm parsellere bot desteği (A4 ve A8 kırmızı), Usta desteği olmadan (7. gün 8). Bant içi ama kenarda: 1. gün -%11, 30. gün +%13, 90. gün +%14 (hedef değişmedi).

## 7. Bağımlılıklar

`docs/06` ve `docs/24` (Canlılık Puanı ödülleri), `docs/08` (parsel, koordinat), `docs/10` ve `docs/11` (Usta Kulübesi, Atölye, Depo tavanı), `docs/16` (açılan dekor aileleri), `docs/17` (şablon arazisi, su fırçası), `docs/18` (kamera yolları), `docs/22` (proje bileşeni tarifleri), `docs/23` (kaynak noktaları), `docs/24` (Sikke dengesi, simülatör), `docs/26` (keşif sayfası), `docs/61` (ilk parsel akışı).

## 8. Yeni sabitler (öneri)

Tümü ekonomi simülatörüyle doğrulanır.

| Sabit | Değer | Not |
|---|---|---|
| `n` başlangıcı | 0 (toplam 5. parsel) | ilk parsel 200 Sikke |
| Yuvarlama basamakları | 10 / 50 / 500 / 5.000 | okunabilir fiyat |
| AS kapıları | 3.4 tablosu (4..40) | 1.0 AS tavanı 25'e sığar; parsel tavanı 1.0 22 / 1.1 26 / 1.2 30 / 1.3 33 / 1.4 36 (AS 25 / 28 / 32 / 36 / 40; plan §3.1) |
| Parsel malzemeleri | 3.4 tablosu | Depo tavanına uyumlu |
| Kilometre taşı satırları | toplam 9, 14, 19, 24, 29, 34 | "her 5. açılış"; plan eğrisindeki 9/14 duraklarıyla örtüşür; KT4 ve sonrası 1.1–1.4 (KT4 1.1, KT5 1.2, KT6 1.4) |
| Proje adları ve ödülleri | KT1..KT6 (3.7) | simge yapı + imkân |
| Proje adım sayısı | 3 (teslim, bileşen, kurulum) | |
| Keşif işareti sayısı | 10 (enkaz 4, kayalık 3, antik taş 3) | |
| Halka dağılımı | 2 / 1 / 7 | erken görünürlük |
| Keşif eylemi | 3 dokunuş | |
| Parsel şablonları | 8 adet, ağırlıklar 8/5/5/4/4/3/2/1 | |
| Şablon geçiş güvencesi | kenar başına en az 2 yürünebilir hücre | |
| Parçalı eğri | `n <= 18` için 1.35, `n > 18` için 1.15 (son parsel 275.000, toplam 1.966.110; n = 2..14 `formula.overrides`) | Uygulandı (eco2): içerik ve simülatör bu eğriyi kullanır; `n <= 15` / 1.18 adayı elendi (`config.parcel.candidate`) |
