# 36 — Animasyon (prosedürel)

> Kapsam: 1.0 = poz anahtarı sistemi, prosedürel yürüyüş/koşu/boşta, karışım katmanları, ikincil hareket, yüz ifadeleri, 1.0 klip listesi, bina/nesne animasyonları, azaltılmış hareket | 1.1–1.2 = Sahne modu pozları, yörünge klibi için kamera yolu eşlemesi, ev iç mekânı klipleri | çevrim içi (1.5+) = değişiklik yok (ziyarette aynı klipler yerelde oynar) | 2.0 = `rigVersion` 2 klipleri (kuyruk, kanat)

## 1. Amaç ve ilkeler

Tüm hareket koddan ve veriden üretilir; dışarıdan animasyon dosyası (FBX, glTF klibi, hareket yakalama) içe aktarılmaz (K13). Animasyon iki kaynaktan gelir: **poz anahtarları** (veri: eklem açıları + yumuşatma eğrileri) ve **üreteçler** (kod: faz tabanlı yürüyüş, nefes, yay).

İlkeler:

1. **Oyuncak hissi.** Squash ve stretch, 0,2–0,35 sn geçişler, esnek bitiş (plan §6). Gerçekçi hareket hedef değildir; okunaklı, neşeli, abartılı hareket hedeftir.
2. **Her klip her kıyafetle çalışır.** Klipler yalnız iskeleti sürer; oturma testi (docs/13 §6) en uç pozları denetler.
3. **Veri, kod değil.** Yeni etkinlik animasyonu = yeni poz anahtarı dosyası. Yeni üreteç gerekmedikçe kod yazılmaz.
4. **Animasyon oyun durumu değildir.** Klip zamanı, karışım ağırlıkları, yay konumları render tarafındadır; kayda girmez, belirlenimci çekirdeği etkilemez. Çekirdek yalnız "hangi durum/klip" bilgisini tutar.
5. **Bekleme üretmez.** Hiçbir animasyon oyuncuyu 4 sn'den uzun bağlamaz; 1 sn'den uzun her kutlama dokunuşla atlanır (K15).
6. **Bütçe içinde.** Min cihazda 6 iskeletli karakter; animasyonun CPU payı kare başına <= 1 ms (§3.10).
7. **Azaltılmış hareket saygı görür.** Ayar açıkken sekme, sallanma, kamera sarsıntısı kapanır; bilgi taşıyan hareket sadeleşmiş olarak kalır.

## 2. Kararlar

| Karar | Bu dokümandaki sonucu |
|---|---|
| K13 | Klipler poz anahtarı verisi + üreteç; dış animasyon varlığı yok. Risk (cansız his) G6 kapısında değerlendirilir; gerekirse yalnız poz anahtarı yazımı için dış destek alınır, biçim değişmez. |
| K8 | Anahtarlardaki açılar 1 derecelik tamsayı, konum kaydırmaları tamsayı ab, zaman tamsayı ms. Ara değerler render'da kayan noktalıdır. |
| K15 | İnşaat, yükseltme, zanaat anında sonuçlanır; animasyon yalnız kutlamadır (2–4 sn, atlanabilir). Sonuç, animasyon başlamadan önce duruma yazılmıştır. |
| K18 | Animasyon anlatım aracıdır: öğretici, geçersiz yerleşim, kilit, eksik malzeme hareketle anlatılır. |
| K7 | Gerçek zamanlı fizik yok. Yay/sarkaç çözümü yalnız görsel ikincil harekettir. |
| Plan §7.6 | İskeletli karakter: min 6, orta 10, amiral 12. Dağılım §3.10. |
| Plan §4.11 Canlandır | Yaratım başına en çok 8 hareketli parça; davranış parametreleri §3.9'da. |

## 3. Kurallar ve akışlar

### 3.1 Poz anahtarı veri biçimi

Bir klip, zaman sıralı poz anahtarları listesidir. Her anahtar, dinlenme pozuna göre **fark** (delta) açıları içerir; belirtilmeyen kemik önceki anahtardaki değerini korur.

| Alan | Tip | Açıklama |
|---|---|---|
| `id` | kimlik | `anim.<kategori>.<isim>_nn` |
| `rigVersion` | tamsayı | iskelet sürümü (docs/12) |
| `kind` | enum | `clip` (anahtarlı), `pose` (tek anahtar), `gen` (üreteç parametreleri) |
| `loop` | enum | `once`, `cycle`, `pingpong`, `hold` (son anahtarda kal) |
| `durationMs` | tamsayı | klip süresi |
| `layer` | enum | `base`, `upper`, `additive`, `face` |
| `mask` | enum | `full`, `upper`, `arms`, `arm_S`, `arm_D`, `head`, `legs` |
| `keys[]` | liste | poz anahtarları |
| `keys[].t` | ms | anahtar zamanı |
| `keys[].ease` | enum | bu anahtara **gelirken** kullanılan eğri |
| `keys[].bones` | harita | kemik -> `[x, y, z]` derece (Euler, sıra Y-X-Z: burkulma, öne eğim, yana eğim) |
| `keys[].root` | nesne | `pos: [x, y, z]` ab, `yaw` derece, `scale: [sx, sy, sz]` yüzde |
| `keys[].face` | kimlik | yüz ifadesi (§3.7) |
| `events[]` | liste | `{t, type: sfx / vfx / prop / haptic / reward, id}` |
| `props[]` | liste | `{frame, item, from, to}` tutulan nesne ve görünür olduğu aralık |
| `entry` / `exit` | kimlik | giriş ve çıkış klipleri (oturma gibi üç parçalı etkinlikler) |
| `contacts[]` | liste | `{frame, target: point / ground, from, to}` ayak ya da el sabitleme aralığı |
| `fitPose` | kimlik | bu klibin en uç anahtarının karşılığı olan oturma testi pozu (docs/13 §6.3) |

**Yumuşatma eğrileri (adlı küme; serbest eğri yok)**

| Ad | Davranış | Tipik kullanım |
|---|---|---|
| `linear` | doğrusal | döngü içi sabit hız |
| `in` | yavaş başla | düşüş başlangıcı |
| `out` | yavaş bitir | oturma, uzanma |
| `inOut` | iki uç yumuşak | çoğu geçiş |
| `backOut` | hedefi %10 aşıp geri gelir | esnek bitiş, "pıt" |
| `backIn` | geri çekilip fırlar | zıplama öncesi hazırlık |
| `bounce` | 2 sekme ile oturur | düşen kutu, yere konan nesne |
| `spring` | sönümlü salınım (2 tepe) | el sallama sonu, sallanan tabela |
| `step` | anlık | yüz ifadesi, göz kırpma |

**Ara değer:** iki anahtar arasında kemik dönüşü dördey (quaternion) küresel ara değerle, `ease` eğrisiyle hesaplanır. Euler açıları yalnız yazım biçimidir; yüklemede dördeye çevrilir (gimbal sorunu yok). Konum ve ölçek doğrusal ara değer + `ease`.

**Örnek (okuma etkinliği döngüsü)**

```json
{
  "id": "anim.activity.read_01",
  "rigVersion": 1,
  "kind": "clip",
  "loop": "cycle",
  "durationMs": 3200,
  "layer": "base",
  "mask": "full",
  "entry": "anim.activity.read_in_01",
  "exit": "anim.activity.read_out_01",
  "fitPose": "pose.fit.read",
  "keys": [
    { "t": 0, "ease": "inOut",
      "bones": { "spine": [0, 6, 0], "chest": [0, 8, 0], "neck": [0, 10, 0], "head": [0, 15, 0],
                 "upperArm_S": [20, -35, 0], "foreArm_S": [0, -85, 0],
                 "upperArm_D": [-20, -35, 0], "foreArm_D": [0, -85, 0] },
      "face": "face.focus" },
    { "t": 1400, "ease": "inOut", "bones": { "head": [-6, 17, 0] } },
    { "t": 1600, "ease": "backOut", "bones": { "hand_D": [0, 0, 25] } },
    { "t": 2000, "ease": "out", "bones": { "hand_D": [0, 0, 0], "head": [6, 15, 0] } },
    { "t": 3200, "ease": "inOut", "bones": { "head": [0, 15, 0] } }
  ],
  "events": [ { "t": 1650, "type": "sfx", "id": "sfx.char.page_turn_01" } ],
  "props": [ { "frame": "el_S", "item": "prop.char.book_01", "from": 0, "to": 3200 } ]
}
```

**Poz doğrulayıcı (içerik derlemesinde her anahtar için):**

1. Eklem sınırları (docs/13 §3.2) içinde.
2. Ayak tabanı zemin altına inmiyor (`contacts` varsa sabit ayak +/-1 ab içinde).
3. El/ön kol kapsülü gövde ve kafa kapsülüne 3 ab'den fazla girmiyor.
4. `cycle` kliplerde ilk ve son anahtar eşit.
5. Anahtar sayısı <= 24; süre 200–6.000 ms.
6. Klip `fitPose` bildiriyor ve en uç anahtarı, bildirdiği oturma pozundan eklem başına 15 dereceden fazla sapmıyor; sapıyorsa oturma pozu listesine yeni poz önerilir.

### 3.2 Karışım mimarisi

Karakter başına dört katman, aşağıdan yukarıya değerlendirilir:

| Katman | İçerik | Karışım |
|---|---|---|
| `base` | hareket (boşta, yürüyüş, koşu) veya tam beden etkinlik | durum geçişlerinde çapraz geçiş |
| `upper` | üst beden bindirmesi (el sallama, taşıma, işaret etme, yürürken kitap) | maskeli; ağırlık 0..1 |
| `additive` | nefes, sekme kalıntısı, bakış (baş hedefe döner), eğim | toplamalı |
| `face` | ifade + göz kırpma | doku karesi seçimi (`step`) |

**Çapraz geçiş süreleri**

| Geçiş | Süre | Eğri |
|---|---|---|
| boşta <-> yürüyüş | 150 ms | `inOut` |
| yürüyüş <-> koşu | 200 ms | `inOut` |
| hareket -> etkinlik girişi | 200 ms | `out` |
| etkinlik çıkışı -> boşta | 250 ms | `inOut` |
| herhangi -> kutlama | 100 ms | `backOut` |
| boşta varyantları arası | 400 ms | `inOut` |
| oyuncu dokunuşuyla kesme | 100 ms | `out` |
| azaltılmış hareket açıkken tümü | 0–80 ms | `linear` |

Kurallar:

- Aynı anda en çok 2 `base` kaynağı karıştırılır (geçiş sırasında). Üçüncü istek gelirse geçiş hedefi değiştirilir, yığılma yapılmaz.
- Yürüyüş <-> koşu geçişinde faz eşitlenir (iki üreteç aynı `faz` değerini paylaşır) -> ayak kayması olmaz.
- `upper` bindirmesi omurgada yumuşak maskelenir: `chest` 1,0, `spine` 0,5, `hips` 0.
- **Bakış (look-at):** `head` + `neck`, hedefe (oyuncunun dokunduğu nesne, yaklaşan sakin, yeni yerleştirilen nesne) yatay +/-60, dikey +/-25 derece sınırla döner; yay sabiti 0,18 sn. Etkinlik klibi `head` anahtarlıyorsa bakış ağırlığı 0,3'e iner.
- **Nefes:** `chest` ölçek y %100 -> %102, 3,2 sn sinüs; `upper` kollar 1 derece.
- Karışım sonucu eklem sınırlarına kırpılır (iki geçerli pozun karışımı sınırı aşabilir).

### 3.3 Hareket üreteçleri (faz tabanlı)

Yürüyüş ve koşu anahtarlanmaz; `faz` (0..1) üzerinden formülle üretilir. Faz, **kat edilen yoldan** ilerler: `faz += gidilen mesafe / döngü mesafesi`. Hız değişse de ayak kaymaz.

| Parametre | Yürüyüş (`anim.move.walk`) | Koşu (`anim.move.run`) |
|---|---|---|
| Hız | 24 birim/sn (1,5 hücre/sn) | 48 birim/sn (3 hücre/sn) |
| Döngü mesafesi (iki adım) | 192 ab (12 birim) | 288 ab (18 birim) |
| Döngü süresi | 0,50 sn | 0,375 sn |
| Uyluk salınımı `A_uyluk` | 30 derece | 45 derece |
| Diz bükümü tepe `A_diz` | 50 derece | 85 derece |
| Ayak bileği telafisi | -uyluk x 0,5 | -uyluk x 0,4 |
| Kol salınımı `A_kol` | 25 derece (bacağa ters) | 40 derece, dirsek 70 bükülü |
| Gövde sekmesi | 4 ab, döngüde 2 tepe | 8 ab, 2 tepe |
| Gövde öne eğim | 3 derece | 10 derece |
| Kalça yana salınım | 3 derece | 4 derece |
| Gövde burkulma | 5 derece (kollara uyumlu) | 8 derece |
| Baş dengeleme | gövde burkulmasının -0,6'sı | -0,6 |
| Squash/stretch (kök ölçek y) | %98..%102 | %95..%105 |

**Formüller** (`p = 2 x pi x faz`; S bacağı için, D bacağı `p + pi`)

```
uyluk.eğim   = A_uyluk x sin(p)
diz.büküm    = A_diz x max(0, sin(p - pi/2))^1,5          # yalnız salınım evresinde
bilek.eğim   = -uyluk.eğim x telafi + 8 x max(0, sin(p + pi/3))   # topuk vuruşu
üstKol.eğim  = -A_kol x sin(p)                              # aynı yan bacağa ters
kök.y        = -sekme x |sin(p)| + sekme / 2
hips.yana    = A_kalça x sin(p)
spine.burkul = A_burkulma x sin(p),  head.burkul = -0,6 x spine.burkul
kök.ölçekY   = 1 + s x cos(2p)                              # s = 0,02 yürüyüş, 0,05 koşu
```

**Yürüyüş stili varyantları** (Eğilim L9 ödülleri, docs/12): aynı üreteç, farklı parametre seti + küçük `additive` klip. Örnek: sekerek yürüme = sekme 9 ab + kol salınımı 35; elleri arkada yürüme = `upper` bindirmesi + kol salınımı 0.

**Dönme:** karakter yön değiştirirken kök `yaw` 540 derece/sn ile döner; 120 dereceden büyük dönüşte 120 ms'lik "pivot" sekmesi eklenir.

**Başlama/durma:** başlama 120 ms'de hıza çıkar (`backIn` ile hafif geri yaslanma); durma 160 ms + `backOut` öne esneme.

**Eğim ve basamak:** rampada (komşu hücre farkı 1 seviye) kök `y` arazi yüksekliğini izler; gövde eğime 6 derece yaslanır. Ayak yerleştirme düzeltmesi (iki kemikli çözümleyici) yalnız orta ve amiral cihazda ve yalnız oyuncu karakterinde çalışır; min cihazda yoktur.

**Boşta (`anim.idle.base`):** üreteç + anahtar karışımı. Nefes (additive) + 4–7 sn'de bir rastgele küçük hareket (ağırlık değiştirme, etrafa bakma, saçını düzeltme). Rastgelelik render tarafı tohumludur; çekirdekten bağımsızdır.

### 3.4 Squash ve stretch

**Hacim korunumu:** `ölçekY = s` ise `ölçekX = ölçekZ = 1 / karekök(s)`. Ölçek köke (karakter) veya nesnenin taban-merkez pivotuna uygulanır; oyun durumundaki ölçeği (K8, 0,25 adım) etkilemez, yalnız render dönüşümüdür.

| Olay | Anahtarlar (ölçek y) | Süre | Eğri |
|---|---|---|---|
| Nesne yerleştirme ("pıt") | 0,80 -> 1,12 -> 1,00 | 250 ms | `backOut` |
| Nesne seçme (alma) | 1,00 -> 1,10, 6 ab yukarı | 120 ms | `out` |
| Nesne bırakma iptali (eski yerine dönüş) | 1,00 -> 0,92 -> 1,00 | 200 ms | `spring` |
| Geçersiz yerleşim denemesi | yatay sallanma +/-4 derece x 2 | 240 ms | `spring` |
| Karakter zıplama kalkışı | 0,85 -> 1,15 | 140 ms | `backIn` |
| Karakter iniş | 1,15 -> 0,88 -> 1,00 | 220 ms | `backOut` |
| Düğme basma (UI) | 0,92 -> 1,04 -> 1,00 | 180 ms | `backOut` |
| Toplama (malzeme çıkışı) | 0,00 -> 1,20 -> 1,00 + yay yörüngesi | 350 ms | `backOut` |
| Hayvan sevme | 0,94 -> 1,06 -> 1,00 | 300 ms | `spring` |

Sınır: hiçbir squash/stretch ölçeği 0,75'in altına ve 1,25'in üstüne çıkmaz (nesne kimliği bozulmasın). Azaltılmış harekette ölçek animasyonu yerine 120 ms'lik opaklık/parlaklık geçişi kullanılır.

### 3.5 Etkinlik animasyon listesi (1.0)

Üç parçalı etkinlikler `_in`, döngü, `_out` kliplerinden oluşur; tabloda tek satırdır. Süre döngü süresidir.

**Hareket ve temel (8)**

| Kimlik | Tür | Süre | Not |
|---|---|---|---|
| `anim.idle.base` | üreteç + anahtar | - | |
| `anim.move.walk` | üreteç | 0,50 sn | |
| `anim.move.run` | üreteç | 0,375 sn | |
| `anim.move.turn_pivot` | klip | 120 ms | |
| `anim.move.carry` | upper | - | toplama sonrası baş üstünde taşıma |
| `anim.move.stuck` | klip | 800 ms | ulaşılamayan hedef; omuz silkme + piktogram |
| `anim.move.step_aside` | klip | 300 ms | yerleşim hayaletinden çekilme |
| `anim.move.poof` | klip + vfx | 400 ms | toz bulutuyla yer değiştirme |

**Etkinlikler (24)**

| Kimlik | Nokta tipi | Süre | Tutulan nesne | Oturma pozu |
|---|---|---|---|---|
| `anim.activity.sit` | sit | hold | - | `sit_chair` |
| `anim.activity.sit_ground` | sit | hold | - | `sit_ground` |
| `anim.activity.read` | read | 3,2 sn | kitap | `read` |
| `anim.activity.inspect` | inspect | 2,0 sn | - | `bend` |
| `anim.activity.eat` | eat | 2,4 sn | kaşık/lokma | `read` |
| `anim.activity.drink` | eat | 2,0 sn | bardak | `hands_face` |
| `anim.activity.cook` | cook | 2,8 sn | tava | `reach` |
| `anim.activity.play_music` | music | 2,4 sn | çalgı (3 varyant: telli, vurmalı, üflemeli) | `reach` |
| `anim.activity.dance` | dance | 2,0 sn | - | `cheer` |
| `anim.activity.exercise` | exercise | 2,4 sn | - | `squat` |
| `anim.activity.ball_kick` | play | 1,6 sn | top | `run` |
| `anim.activity.ball_throw` | play | 1,6 sn | top | `cheer` |
| `anim.activity.racket` | play | 1,6 sn | raket | `twist` |
| `anim.activity.swim` | swim | 2,0 sn | - | `reach` |
| `anim.activity.craft` | craft | 1,6 sn | çekiç | `reach` |
| `anim.activity.gather_chop` | gather | 1,2 sn | balta | `twist` |
| `anim.activity.gather_mine` | gather | 1,2 sn | kazma | `bend` |
| `anim.activity.gather_pick` | gather | 1,0 sn | - | `bend` |
| `anim.activity.garden` | garden | 2,4 sn | sulama kabı | `bend` |
| `anim.activity.experiment` | experiment | 2,8 sn | tüp | `hands_face` |
| `anim.activity.stargaze` | observe | 3,2 sn | - | `look_up` |
| `anim.activity.paint` | paint | 2,8 sn | fırça | `reach` |
| `anim.activity.fish` | fish | 3 aşama | olta | `reach` |
| `anim.activity.sleep` | sleep | 3,2 sn | - | `sleep_side` |

**Tepki, kutlama, sosyal (12)**

| Kimlik | Süre | Tetik |
|---|---|---|
| `anim.react.celebrate_small` | 1,0 sn | bina kurma, zanaat |
| `anim.react.celebrate_big` | 2,0 sn | seviye atlama, parsel açma, yaratım bitirme |
| `anim.react.mirror` | 2,4 sn | ilk kıyafet değişimi (Vay anı 2) |
| `anim.react.wave` | 1,2 sn (upper) | sakin karşılama, kamera odağı |
| `anim.react.point` | 1,0 sn (upper) | öğretici yönlendirme |
| `anim.react.think` | 1,6 sn | eksik malzeme |
| `anim.react.clap` | 1,2 sn | sakin öyküsü adımı |
| `anim.react.surprise` | 0,8 sn | keşif |
| `anim.react.photo` | 1,4 sn | fotoğraf çekme |
| `anim.react.pet` | 1,6 sn | hayvan sevme |
| `anim.react.give` | 1,2 sn | istek teslimi |
| `anim.react.nod` | 0,6 sn | onay |

**Eğilim ödülleri (docs/12 §3.7): 10 boşta varyantı + 10 emote + 10 usta klip varyantı + 10 foto pozu + 10 yürüyüş stili = 50 öğe.** Yürüyüş stilleri parametre setidir (klip değil); usta klipler ilgili etkinlik klibinin 2–4 anahtar farklı sürümüdür.

**Temel foto pozları (6):** el sallama, eller belde, zıplama, oturma, barış işareti yerine "iki el havada" (kültürden bağımsız), düşünen. Toplam poz: 6 temel + 10 Eğilim.

**Toplam 1.0 içerik:** 8 + 24 (x giriş/çıkış ile yaklaşık 50 dosya) + 12 + 50 + 6 = yaklaşık 125 klip/poz/parametre dosyası. NPC ve hayvan klipleri docs/20 ve docs/21'de listelenir; NPC'ler bu listenin alt kümesini kullanır.

### 3.6 İkincil hareket (yay çözücü)

`hair_a`, `hair_b`, `hem`, `dangle` kemikleri anahtarlanmaz. Her biri, ebeveyninin hareketine tepki veren sönümlü sarkaçtır.

| Kemik | Yay frekansı | Sönüm | Açı sınırı | Yerçekimi etkisi |
|---|---|---|---|---|
| `hair_a` | 3,0 Hz | 0,55 | +/-20 derece | orta |
| `hair_b` | 2,2 Hz | 0,45 | +/-30 derece | yüksek |
| `hem` | 2,5 Hz | 0,60 | +/-18 derece | orta |
| `dangle` | 1,8 Hz | 0,40 | +/-25 derece | yüksek |

- Yarı örtük Euler, sabit 30 Hz alt adım; kare süresinden bağımsız kararlı.
- Çarpışma yok; açı sınırı ve oturma testi M7 (docs/13 §6.1) içe girmeyi önler.
- Işınlanma/durum atlaması (poof, foto pozu) anında yaylar sıfırlanır.
- Azaltılmış hareket: genlik x 0,3.
- Min cihazda yalnız oyuncu karakteri ve en yakın 2 karakterde çalışır; diğerlerinde kemikler dinlenme açısında kalır.
- Küpe ve etek ucu süsleri gibi küçük sarkanlar köşe gölgelendiricide tek sinüsle sallanır (kemiksiz).

### 3.7 Yüz ifadeleri

Yüz geometri değil dokudur (yüz atlası; docs/13 §3.9). İfade = göz karesi + ağız karesi + isteğe bağlı kaş kaydırması.

| İfade | Göz | Ağız | Kullanım |
|---|---|---|---|
| `face.neutral` | açık | düz hafif gülüş | varsayılan |
| `face.happy` | kavisli | geniş gülüş | kutlama, ödül |
| `face.focus` | yarı kısık | küçük düz | okuma, zanaat, deney |
| `face.surprise` | büyük yuvarlak | yuvarlak | keşif |
| `face.sleepy` | kapalı çizgi | küçük | uyku |
| `face.think` | yukarı bakış | yana kaymış | eksik malzeme, fikir |
| `face.effort` | sıkılmış | açık | spor, toplama |
| `face.yum` | kavisli | yanak dolu | yemek |

- Göz kırpma: 2,5–5,5 sn rastgele aralık, 120 ms, `step`; `sleepy` ve `happy` ifadelerinde yok.
- Üzgün, kızgın, korkmuş ifade yoktur (sütun 4: ceza yok). "Olmadı" anı `think` ile anlatılır.
- Göz parçası (docs/13 göz slotu) ifade karelerinin tamamını kendi stilinde sağlar: göz başına 8 kare; atlas üretimi `tools/icon-forge` ile koddan.

### 3.8 Bina ve ada animasyonları

Binalar iskeletsizdir. Hareket, **düğüm animasyonu** (nesne parçalarının katı dönüşümü) ve köşe gölgelendirici ile yapılır.

**Kutudan çıkma (yeni bina; Vay anı 3) — toplam 2,4 sn, dokunuşla atlanır**

| Aşama | Süre | Hareket |
|---|---|---|
| 1 Kutu iner | 400 ms | 3 hücre yukarıdan düşer, `bounce`; toz bulutu |
| 2 Kutu kıpırdar | 300 ms | +/-5 derece sallanma x 2, `spring` |
| 3 Kapaklar açılır | 300 ms | dört kapak dışa 110 derece, `backOut` |
| 4 Bina yükselir | 800 ms | bölümler alttan üste sırayla ölçek 0 -> 1,1 -> 1,0 (her bölüm 80 ms gecikmeli), `backOut` |
| 5 Kutu katlanır, konfeti | 600 ms | kutu düzleşip kaybolur; kâğıt konfeti; karakter `celebrate_small` |

Bina işlevi 1. aşama başlamadan önce etkindir (durum zaten yazılmıştır); animasyon atlanırsa doğrudan son hale geçilir.

**Yükseltme (Vay anı 4) — 2–4 sn, atlanabilir:** eski silüet kutuya geri katlanır (600 ms) -> kutu bir kez büyür ve sallanır (400 ms) -> yeni silüet bölüm bölüm yükselir (800–1.600 ms; seviye arttıkça bölüm sayısı artar) -> ışıklar yanar + konfeti (600 ms). L4 uzmanlaşmasında kutu iki renk arasında döner ve seçilen rengi alır.

**Diğer ada animasyonları**

| Olay | Animasyon | Süre |
|---|---|---|
| Parsel açma (Vay anı 5) | sis perdesi kenarlardan merkeze çekilir, zemin karoları dalga halinde "pıt"lar (karo başına 40 ms gecikme) | 1,8 sn, atlanabilir |
| Yükseltme önizleme hayaleti | yeni silüet yarı saydam, 1,5 sn'lik yavaş nefes (ölçek %100..%102) | döngü |
| Seçili nesne | 6 ab yükselir, taban halkası döner | döngü |
| Hazır/etkileşimli bina | çatı süsü/tabela 3 derece salınır | 2,4 sn döngü |
| Eksik malzeme | onay düğmesi "uyur" (yavaş nefes); yeterliyse zıplar | döngü |
| Kaynak noktası dolu (ağaç, kaya) | hafif parıltı + yaprak/çakıl sekmesi | 3 sn'de bir |
| Toplama | kaynak squash 0,85 -> 1,0; malzeme yay yörüngesiyle HUD'a | 350 ms |
| Gece ışıkları (Vay anı 8) | ışık veren nesneler kameraya yakınlık sırasıyla 60 ms arayla yanar | evre geçişinde |
| Yaratım plakası çakma (Vay anı 6) | plaka düşer, iki çekiç darbesi, `bounce` | 1,2 sn |
| Geri dönüşüm kutusuna gitme | nesne küçülüp yay çizerek kutuya | 300 ms |
| Geri al | nesne eski yerine `spring` ile döner | 200 ms |

**Ortam (köşe gölgelendirici; CPU maliyeti yok)**

| Öğe | Yöntem | Parametre |
|---|---|---|
| Yaprak/ot salınımı | köşe yüksekliğine orantılı sinüs + rüzgâr fazı | genlik 2–6 ab, 0,8 Hz |
| Su yüzeyi | iki yönlü sinüs toplamı + kıyı köpüğü UV kaydırma | genlik 1 ab |
| Bayrak/çamaşır | x boyunca ilerleyen dalga | genlik 4 ab |
| Duman/buhar | parçacık (bütçe: docs/37) | |
| Kuş sürüsü | 5–9 katı kuş, tek eğri üzerinde, kanat köşe gölgelendirici | 40–70 sn'de bir geçiş |
| Yağmur birikintisi | zemin boyası katmanında parlaklık maskesi büyür | yağmur evresi |

### 3.9 Canlandır davranışları (yaratım parçaları)

Davranış tanımı ve arayüzü docs/14'tedir; animasyon parametreleri burada.

| Davranış | Hareket | Parametre aralığı |
|---|---|---|
| dön | eksen çevresinde sabit hız | 15 / 30 / 60 / 120 derece/sn; yön |
| sallan | sarkaç | genlik 5 / 10 / 20 derece; periyot 1 / 2 / 4 sn |
| zıpla | dikey sekme + squash | yükseklik 4 / 8 / 16 birim; periyot 0,6 / 1,2 sn |
| yanıp sön | parlaklık/ışık aç-kapa | periyot 0,5 / 1 / 2 sn; yumuşak/keskin |
| aç/kapa (dokununca) | menteşe 0 -> 90 derece veya sürgü | `backOut`, 300 ms |
| parçacık saç | konfeti / parıltı / kabarcık | 4–12 parçacık/sn |
| ses çıkar | animasyonsuz; 120 ms "pıt" ölçeği | - |

- Yaratım başına en çok 8 hareketli parça (plan §4.11); hareketli parçalar pişirmede ayrı düğüm kalır.
- Hareketli parçanın süpürdüğü hacim yerleştirmede çarpışmaya dahil değildir (yalnız dinlenme hacmi); görsel geçme kabul edilir.
- Tüm Canlandır hareketleri tek bir paylaşılan saatten sürülür; ekranda aynı anda en çok 64 etkin Canlandır düğümü, fazlası en uzaktan başlayarak dondurulur.
- Azaltılmış hareket: dön ve sallan hızı yarıya iner; yanıp sön yumuşak kipe zorlanır (ışık duyarlılığı: 3 Hz üstü yanıp sönme hiçbir kipte yok).

### 3.10 Bütçeler ve kalite kademeleri

**İskeletli karakter dağılımı (plan §7.6 toplamları)**

| Cihaz | Toplam | Oyuncu | NPC | Hayvan |
|---|---|---|---|---|
| Min | 6 | 1 | 3 | 2 |
| Orta | 10 | 1 | 6 | 3 |
| Amiral | 12 | 1 | 8 | 3 |

Bütçeyi aşan NPC/hayvan görünür alandaysa **durağan poz** olarak çizilir: oturan, uyuyan veya ayakta bekleyen tek karelik pişmiş mesh (iskeletsiz, deri hesabı yok). Seçim önceliği: oyuncu > istek taşıyan NPC > kameraya yakınlık.

**Güncelleme kademeleri**

| Kademe | Koşul | Poz güncelleme | İkincil hareket | Yüz |
|---|---|---|---|---|
| Yakın | kamera hedefine <= 10 hücre | her kare | evet (min cihazda 3 karakter) | evet |
| Orta | 10–24 hücre | 15 Hz, ara karede son poz | hayır | yalnız ifade, kırpma yok |
| Uzak / genel bakış | > 24 hücre veya ada genel bakışı | durağan poz | hayır | hayır |
| Görüş dışı | frustum dışı | yok | yok | yok |

**Sayısal bütçeler**

| Kalem | Min | Orta | Amiral |
|---|---|---|---|
| Animasyon CPU (tüm karakterler, kare başına) | <= 1,0 ms | <= 1,0 ms | <= 1,2 ms |
| Karakter başına poz değerlendirme | <= 0,12 ms | <= 0,08 ms | <= 0,06 ms |
| Etkin düğüm animasyonu (bina, nesne, UI dışı) | 32 | 48 | 64 |
| Etkin Canlandır düğümü | 24 | 48 | 64 |
| Aynı anda oynayan kutudan çıkma/yükseltme | 1 (diğerleri sıraya girmez, anında son hale geçer) | 2 | 2 |
| Klip verisi (tümü, sıkıştırılmamış JSON) | <= 400 KB | aynı | aynı |
| Klip başına anahtar | <= 24 | aynı | aynı |
| Kare başına animasyon kaynaklı bellek tahsisi | 0 | 0 | 0 |

- Deri hesabı GPU'da; kemik matrisleri karakter başına 24 x 12 kayan nokta (tek doku satırı).
- Klipler yüklemede dördey dizilerine çevrilir ve paylaşılır; karakter başına yalnız oynatma durumu tutulur.
- Isınma/FPS düşüşünde kademeli düşürme sırası: ikincil hareket kapat -> orta kademe 10 Hz -> yakın kademe yarıçapı 6 hücre -> ortam kuş sürüsü kapat.

### 3.11 Azaltılmış hareket

| Öğe | Normal | Azaltılmış hareket |
|---|---|---|
| Çapraz geçiş | 100–400 ms | 0–80 ms |
| Squash/stretch | var | yok (opaklık/parlaklık geçişi) |
| Kutudan çıkma / yükseltme | 2,4 sn sahne | 400 ms yumuşak belirme + tek konfeti |
| İkincil hareket | tam | genlik x 0,3 |
| Ortam salınımı | tam | genlik x 0,5 |
| Yürüyüş sekmesi | 4 ab | 1 ab |
| Kamera sarsıntısı | yok (hiçbir kipte yok) | yok |
| Yanıp sönme | <= 3 Hz | yumuşak, <= 1 Hz |

### 3.12 Yazım akışı (yeni klip eklemek)

1. Geo Studio "Poz" sekmesinde eklemler kaydırıcıyla ayarlanır (sınırlar zorlanır); anahtarlar zaman çizgisine eklenir; her anahtarın eğrisi adlı kümeden seçilir.
2. Dosya `content/anim/anim.<kategori>.<isim>_nn.json` olarak kaydedilir.
3. `pnpm content:build` -> poz doğrulayıcı (§3.1).
4. `pnpm fit:test --clip <id>` -> klibin en uç anahtarı, mevcut tüm parça ikili kombinasyon kümesinde ölçülür (docs/13 §6).
5. Önizleme sayfası (klip x 3 kıyafet x 2 açı, film şeridi) üretilir; ürün sahibi onaylar.
6. Etkinlik/Eğilim tanımına kimlik eklenir.

## 4. Veri

Şema docs/47 (`AnimClip`, `AnimGenParams`, `FaceSet`). Örnek klip §3.1'de. Ek örnekler:

**Üreteç parametre dosyası**

```json
{
  "id": "anim.move.walk",
  "rigVersion": 1,
  "kind": "gen",
  "generator": "locomotion",
  "params": {
    "speed": 24, "cycleDist": 192,
    "thigh": 30, "knee": 50, "ankleComp": 0.5,
    "arm": 25, "elbow": 10,
    "bob": 4, "lean": 3, "hipSway": 3, "twist": 5, "headComp": -0.6,
    "squash": 0.02
  }
}
```

**Yürüyüş stili (parametre farkı)**

```json
{
  "id": "anim.walk.creative_01",
  "kind": "gen",
  "base": "anim.move.walk",
  "override": { "bob": 9, "arm": 35, "squash": 0.04 },
  "additive": "anim.add.skip_hop_01"
}
```

**Düğüm animasyonu (bina bölümü)**

```json
{
  "id": "anim.node.unbox_section",
  "kind": "node",
  "durationMs": 320,
  "keys": [
    { "t": 0,   "scale": [0, 0, 0] },
    { "t": 220, "ease": "backOut", "scale": [110, 110, 110] },
    { "t": 320, "ease": "inOut",   "scale": [100, 100, 100] }
  ]
}
```

**Çalışma zamanı (kayda girmez):** `AnimState{charId, baseClip, baseTime, blendFrom, blendT, upperClip, upperWeight, lookTarget, face, springs[4]}`.

**Çekirdekte tutulan (kayda girer):** yalnız karakter durumu (`Idle`, `Activity{activityId, pointId}` ...; docs/12 §3.4). Klip zamanı kaydedilmez; yüklemede etkinlik baştan değil `Idle`'dan başlar.

## 5. Hata durumları

| Durum | Neden | Önleme | Tespit | Kurtarma |
|---|---|---|---|---|
| Klip kimliği bulunamadı | içerik hatası, eksik paket | içerik doğrulayıcı referans denetimi | yükleme | kategoriye göre temel klibe düş: `idle.base`, `move.walk`, `activity.generic` (eller önde küçük hareket) |
| `rigVersion` uyuşmazlığı | eski klip | derlemede sürüm denetimi | yükleme | klip atlanır, temel klip |
| Anahtar eklem sınırını aşıyor | yazım hatası | poz doğrulayıcı derlemeyi kırar | CI | çalışma zamanında yine de sınıra kırpılır |
| Karışım sonucu sınır dışı | iki uç pozun karışımı | - | kare içi kırpma | sınıra kırp |
| NaN dördey / dönüşüm | sıfır uzunluklu eksen, bozuk veri | tamsayı girdiler; yükleme doğrulaması | kare içi denetim (geliştirici derlemesi) | kemik dinlenme pozuna alınır; klip kara listeye, günlüğe yazılır |
| Yay patlaması | çok uzun kare (arka plandan dönüş) | sabit alt adım, adım sayısı üst sınırı 4 | açı sınırı aşımı | yay sıfırlanır |
| Ayak kayması | faz mesafeden değil zamandan ilerlemiş | faz yalnız mesafeyle | görsel test (ayak izi sapması ölçümü) | - |
| Animasyon durum takılması (etkinlik bitmiyor) | `exit` klibi eksik, olay kaçtı | durum süresi üst sınırı = klip süresi + 1 sn | bekçi zamanlayıcı (yalnız animasyon bekçisi; oyun zamanlayıcısı değildir) | durum `Idle`'a zorlanır; ödül çekirdekte zaten tamamlanmıştır |
| Kutudan çıkma sırasında uygulama kapandı | yaşam döngüsü | durum animasyondan önce yazılır | - | açılışta bina son halinde görünür |
| Kutlama yığılması | art arda çok ödül | kutlama kuyruğu en çok 1; yenisi eskisinin yerine geçer | - | - |
| Bütçe aşımı (çok karakter) | kalabalık sahne | kademe + durağan poz | kare süresi izleme | kademeli düşürme (§3.10) |
| Tutulan nesne elde kalmış | klip kesildi, `props` bitişi çalışmadı | nesne görünürlüğü durum girişinde/çıkışında sıfırlanır | - | durum değişiminde tüm tutulan nesneler gizlenir |
| Yanıp sönme duyarlılığı | Canlandır parametresi | 3 Hz üst sınırı şemada | içerik doğrulayıcı | - |
| Azaltılmış harekette bilgi kaybı | durum yalnız hareketle anlatılıyordu | her durum piktogram + ses ile de anlatılır | erişilebilirlik testi | - |

## 6. Test ve kabul ölçütleri

**Birim**

- Yumuşatma eğrileri: uç değerler (0 -> 0, 1 -> 1), `backOut` tepe değeri 1,10 +/-0,01.
- Euler -> dördey dönüşümü ve küresel ara değer; ters dönüş yok (en kısa yay).
- Yürüyüş üreteci: faz 0 ve 1 aynı poz; sol/sağ simetri (faz + 0,5 aynalı).
- Hacim korunumu: squash ölçeklerinde hacim +/-%1.
- Yay çözücü: 5 sn'lik kare atlamasında kararlı.

**İçerik doğrulama (CI)**

- Tüm klipler poz doğrulayıcıdan geçer (§3.1, 6 kural).
- Her etkinlik tanımının klibi, her Eğilim ödülünün klibi/pozu mevcut.
- Klip verisi toplamı <= 400 KB.

**Oturma testi bağlantısı**

- Her klibin `fitPose` eşlemesi var; eşlemesi olmayan uç poz CI uyarısı, 15 derece sapma CI hatası.

**Görsel**

- Ayak kayması: yürüyüş ve koşuda, yere basan ayağın dünya konumu sapması <= 3 ab (başsız ölçüm, 5 hız değeri).
- Film şeridi regresyonu: 20 temel klip x 6 kare altın görüntü.
- Kutudan çıkma ve yükseltme sahnesi 24 binanın tamamında bölüm sırası doğru (otomatik: her bölüm son ölçekte 1,0).

**Performans**

- Min cihaz profili: 6 iskeletli karakter + 32 düğüm animasyonu, animasyon CPU <= 1,0 ms (p95).
- 30 dakikalık koşuda animasyon kaynaklı tahsis 0, bellek artışı yok.

**Erişilebilirlik**

- Azaltılmış hareket açıkken §3.11 tablosu sağlanıyor; 3 Hz üstü yanıp sönme yok (otomatik parametre denetimi).

**Oynatma / kalite kararı (G6)**

- 8 kişilik oynatmada "karakter canlı mı?" sorusuna en az 6 olumlu yanıt; olmazsa plan §8 gereği poz anahtarı yazımı için dış destek kararı.
- 4–6 yaş: çocuk karakterin ne yaptığını (okuyor, yemek yiyor, uyuyor) animasyondan adlandırabiliyor (5 çocuktan 4'ü, 6 etkinlikten 5'i).

**Kabul ölçütleri**

1. 1.0 klip listesi (§3.5) tam ve doğrulanmış.
2. Hiçbir animasyon oyuncuyu 4 sn'den uzun bağlamıyor; 1 sn'den uzun her kutlama atlanabiliyor.
3. Tüm bütçeler üç cihaz kademesinde tutuyor.
4. Kayıt dosyasında animasyon zamanı yok; kaydet-yükle bayt eşitliği testi animasyon durumundan bağımsız geçiyor.

## 7. Bağımlılıklar

| Doküman / sistem | İlişki |
|---|---|
| docs/12 | iskelet, karakter durum makinesi, etkinlik ve Eğilim tanımları |
| docs/13 | eklem sınırları, bağlantı çerçeveleri (tutulan nesne), oturma testi pozları, yüz atlası |
| docs/20, docs/21 | NPC ve hayvan klipleri, durağan poz kullanımı |
| docs/10–11 | bina bölüm yapısı (kutudan çıkma sırası), yükseltme silüetleri |
| docs/14 | Canlandır davranışları, hareketli parçaların pişirmede ayrı tutulması |
| docs/15 | yerleştirme durumlarının hareket dili |
| docs/34 | animasyon olaylarına bağlı sesler |
| docs/35 | hareket stili, VFX |
| docs/37 | kare, çizim, parçacık bütçeleri; kalite kademeleri |
| docs/44 | azaltılmış hareket ayarı |
| docs/48 | içerik derleme, Geo Studio poz düzenleyici |
| `packages/render` | karışım, yay çözücü, düğüm animasyonu |

## 8. Yeni sabitler (öneri)

Hareket sayıları G6 oynatma testiyle ayarlanır; hızlar ekonomi simülatörünün oturum temposu girdisidir.

| Sabit | Değer | Not |
|---|---|---|
| Euler sırası | Y-X-Z | yazım biçimi |
| Yumuşatma kümesi | 9 adlı eğri | |
| `backOut` aşımı | %10 | |
| Klip başına anahtar / süre | <= 24 / 200–6.000 ms | |
| Yürüyüş: hız, döngü mesafesi | 24 birim/sn, 192 ab | docs/12 ile ortak |
| Koşu: hız, döngü mesafesi | 48 birim/sn, 288 ab | |
| Yürüyüş/koşu parametre tablosu | §3.3 | |
| Dönme hızı | 540 derece/sn | |
| Çapraz geçiş süreleri | §3.2 tablosu | |
| Bakış sınırı | yatay 60, dikey 25 derece; yay 0,18 sn | |
| Nefes | %102, 3,2 sn | |
| Squash/stretch sınırı | 0,75..1,25 | |
| Squash olay tablosu | §3.4 | |
| Yay parametreleri | §3.6 tablosu | 30 Hz alt adım |
| Yüz ifadesi sayısı | 8 | göz başına 8 kare |
| Göz kırpma aralığı | 2,5–5,5 sn, 120 ms | |
| Kutudan çıkma toplamı | 2,4 sn (5 aşama) | plan: 2–4 sn |
| Parsel açma | 1,8 sn | |
| Canlandır parametre kümeleri | §3.9 | 3 Hz yanıp sönme üst sınırı |
| Etkin Canlandır düğümü | 24 / 48 / 64 | |
| İskeletli karakter dağılımı | min 1+3+2, orta 1+6+3, amiral 1+8+3 | plan toplamlarına uyar |
| Güncelleme kademeleri | 10 / 24 hücre; orta 15 Hz | |
| Animasyon CPU | <= 1,0 ms (min) | |
| Klip verisi | <= 400 KB | |
| 1.0 klip/poz sayısı | yaklaşık 125 dosya | |
| Ayak kayması eşiği | 3 ab | |
