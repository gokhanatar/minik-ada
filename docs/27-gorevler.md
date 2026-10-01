# 27 — Görevler
> Kapsam: 1.0 = görev sistemi, koşul dili, resimli görev balonu, günlük 3 öneri, 60 görev (öğretici zinciri dahil). Mevsim etkinliğinin kendi görev zinciri docs/28'dedir ve bu 60'a dahil değildir. 1.1-1.4 = kalan sakin öyküleri (1.0 binalarının diğer 13 sakini + 8 yeni bina), yeni mevsim zincirleri, yeni koleksiyon kitaplarının zincirleri (1.3-1.4). Çevrim içi (1.5+) = sosyal görevler (ziyaret, tepki), etkinlik ödülünün sunucuda teslimi. 1.6 = haftalık meydan okuma görevleri. 2.0 = Usta İşleri aşama görevleri.

## 1. Amaç ve ilkeler

Görevler oyuncuya "şimdi ne yapabilirim" sorusunun **bir** cevabını gösterir; sandbox'ı yönetmez, renklendirir.

İlkeler:

1. **Tek balon.** HUD'da aynı anda yalnızca bir görev görünür (plan §3.10). Geri kalanı Defter'dedir.
2. **Görev hiçbir şeyi kilitlemez.** Sistemler AS ile açılır (docs/24 §3.3), görevle değil. Görev yapmayan oyuncu hiçbir binadan, araçtan, parselden mahrum kalmaz.
3. **Süre yok, kayıp yok (K15).** Hiçbir görevin süresi dolmaz, seri yoktur, atlanan öneri birikmez ve cezalandırılmaz.
4. **Yaratım zorunlu değildir.** Yaratım isteyen her görev ya "yaratıcı öneri" türündedir ya da `any` ile yaratımsız bir yol sunar (plan §4.11).
5. **Resimle anlatılır (K18).** Görev = hedefin resmi + ilerleme halkası + ödül resmi. Cümle ikincildir; metinsiz derlemede her görev anlaşılır olmalıdır.
6. **Veri tanımlı.** Görev = `Quest` kaydı + koşul ifadesi. Yeni görev için kod yazılmaz; yeni koşul tipi eklemek ADR ister.
7. **Geriye dönük adil.** Oyuncu görevin istediğini görev gelmeden yapmışsa yeniden yapması istenmez (durum koşulları).

## 2. Kararlar

| Karar | Sonuç |
|---|---|
| Plan §3.10 | Tek görev balonu + Defter listesi. Türler: öğretici, hikaye, bina, koleksiyon, keşif, zanaat, sosyal, yaratıcı meydan okuma, mevsim. Günlük: "3 öneri, istersen". |
| Plan §3.16 | Öğretici: tek cümle + parmak hayaleti, her adım atlanabilir, hiçbir kilit 3 sn'den uzun ekranı bloke etmez. |
| Plan §7.3 | Koşullar küçük, veri tanımlı bir dille yazılır: `{type:"place", tag:"bench", count:1}`. |
| K9 | Görev ilerlemesi olay yolundan türetilir; ödül teslimi bir `Command`'dır. |
| K15 | Süreli görev, geri sayım, seri yok. Koşul dilinde süre alanı yoktur. |
| K18 | Balon ve görev kartı metinsiz okunur. |
| Plan §8 | 1.0 içerik hedefi: 60 görev. |

## 3. Kurallar ve akışlar

### 3.1 Görev türleri

| Tür | Kimlik öneki | Kaynağı | Tekrar | Balonda görünür mü | 1.0 adedi |
|---|---|---|---|---|---|
| Öğretici | `quest.tutorial.*` | İlk oturum akışı | Bir kez; atlanabilir (ödül yine verilir) | Evet, en yüksek öncelik | 12 |
| Hikaye | `quest.story.*` | Ada sakinleri; bina kurulunca başlar; sakin başına 5 adım | Bir kez | Evet | 15 |
| Bina | `quest.build.*` | AS ile açılan hedefler | Bir kez | Evet | 8 |
| Koleksiyon | `quest.collect.*` | Defter | Bir kez | Evet | 5 |
| Keşif | `quest.explore.*` | Parsel, gün evresi, hava | Bir kez | Evet | 6 |
| Zanaat | `quest.craft.*` | İstasyonlar | Bir kez | Evet | 6 |
| Yaratıcı öneri | `quest.create.*` | Atölye | Bir kez; zorunlu değil, "gizle" ile balondan çıkar | Evet, düşük öncelik | 6 |
| Sosyal | `quest.social.*` | Dünya sekmesi (1.0: örnek ada, paylaşım kartı) | Bir kez | Evet | 2 |
| Günlük öneri | şablondan üretilir | Günlük 3 öneri | Her gün yeni; birikmez | Yalnızca başka görev yoksa | sayılmaz |
| Ziyaretçi isteği | docs/20 | NPC | Sürekli | Hayır (NPC'nin kendi balonu) | sayılmaz |
| Mevsim | `quest.event.*` | Etkinlik paketi (docs/28) | Etkinlik başına | Evet, etkinlik rengiyle | sayılmaz |
| Haftalık tema | docs/28 | Dünya sekmesi | Haftalık öneri | Hayır (Dünya sekmesinde) | sayılmaz |

### 3.2 Görev durum makinesi

```
KİLİTLİ --(unlock koşulu sağlandı)--> HAZIR
HAZIR --(otomatik; öğretici/hikaye sırasıyla)--> ETKİN        // onStart ödülleri burada verilir
ETKİN --(koşul sağlandı)--> TAMAM_BEKLİYOR                    // ödül alınmayı bekler, süre yok
ETKİN --(öğretici: "geç" / yaratıcı: "gizle")--> ATLANDI | GİZLİ
TAMAM_BEKLİYOR --(balona veya karta dokun: ClaimQuestCommand)--> ALINDI
ATLANDI --> ALINDI                                            // öğretici atlanınca ödül yine teslim edilir
GİZLİ --(Defter'den "göster")--> ETKİN
```

Kurallar:
1. Aynı anda ETKİN görev sayısı sınırsızdır (hepsi arka planda ilerler); balon yalnızca birini gösterir.
2. `unlock` alanı koşul diliyle yazılır (genellikle `as_reach`, `build`, `quest_complete`).
3. `onStart` ödülleri: görevi yapabilmek için gereken tarif/malzeme (ör. bank tarifi, 4 tahta). Bu sayede görev kendi önkoşulunu taşır.
4. Durum koşulu zaten sağlanmışsa görev HAZIR olduğu anda TAMAM_BEKLİYOR'a geçer; oyuncu ödülü alır, hiçbir şeyi yeniden yapmaz.
5. Ödül alma idempotenttir. Depo tavanı ödül malzemesini engellemez (docs/24 §3.9-3).
6. Hiçbir görev iptal edilemez ya da kaybedilemez. GİZLİ görev ilerlemeye devam eder.

### 3.3 Balonda hangi görev görünür

Balon seçimi yalnızca bir olayla (görev durumu değişti, ödül alındı, oyuncu sabitledi) yeniden hesaplanır; kendiliğinden dönmez.

Öncelik sırası (ilk eşleşen):
1. Oyuncunun Defter'den **sabitlediği** görev.
2. TAMAM_BEKLİYOR durumundaki görev (en eskisi).
3. Etkin öğretici adımı.
4. Etkin mevsim görevi (etkinlik açıkken, oyuncu etkinliği gizlemediyse).
5. Etkin hikaye adımı (en son ilerleyen sakin).
6. İlerleme yüzdesi en yüksek bina/koleksiyon/keşif/zanaat görevi.
7. Yaratıcı öneri.
8. Günlük önerilerden biri.
9. Hiçbiri yoksa balon gizlenir (boş balon gösterilmez).

### 3.4 Resimli görev balonu

Konum: HUD solunda (sol el düzeninde sağda), güvenli alan içinde. Boyut: 64 dp daire + 24 dp ödül rozeti. Dokunma hedefi 64 dp.

| Öğe | İçerik |
|---|---|
| Ana resim | Hedefin resmi: nesne/bina/malzeme görevi ise gerçek modelin render'ı; eylem görevi ise eylem ikonu (fotoğraf, topla, giy...). Kaynak: koşulun `icon` türetimi (§3.6) |
| İlerleme halkası | Dairenin çevresinde dolan halka (`ilerleme / hedef`) |
| Adet noktaları | Hedef 1-5 ise halkanın altında nokta dizisi; 5'ten büyükse yalnızca halka + küçük ikincil rakam |
| Ödül rozeti | Sağ altta en değerli ödülün resmi (tarif > kozmetik > İnci > Sikke) |
| Tür rengi | Halka rengi türe göre (öğretici mercan, hikaye sarı, mevsim etkinlik rengi, diğerleri nötr); renk tek başına anlam taşımaz |

Durum davranışları:

| Durum | Görünüm | Ses/titreşim |
|---|---|---|
| Yeni görev | Balon bir kez zıplar, ana resim "kutudan çıkar" | Kısa tını |
| İlerleme | Halka dolar, ilgili nokta yanar | Hafif tık |
| Tamamlandı | Balon hediye kutusuna dönüşür, yumuşak parlar (yanıp sönmez) | Tamamlanma tınısı, tek titreşim |
| Kur modu / editör / foto modu | Balon %60 küçülür ve yarı saydamlaşır; foto modunda gizlenir | - |
| Azaltılmış hareket | Zıplama yok; yalnızca renk geçişi | - |

Etkileşim:
- **Dokun (ETKİN):** "göster" davranışı. Kamera hedefe kayar ve parmak hayaleti ilk adımı gösterir (ör. Kur düğmesi -> kategori -> nesne). Hedef malzemeyse docs/23 "eksiğe dokun" akışı.
- **Dokun (TAMAM_BEKLİYOR):** ödül teslimi + 2-3 sn kutlama (atlanabilir).
- **Basılı tut / yukarı kaydır:** görev kartı (alt sayfa): büyük resim, koşul satırları (her satır resim + halka), ödüller, isteğe bağlı tek cümle (etiketler açıksa), "Sabitle", "Gizle" (yaratıcı/günlük), "Geç" (öğretici), sesli yönlendirme düğmesi (dil paketinde varsa).
- Balon asla kendiliğinden pencere açmaz, oyunu durdurmaz.

Defter'deki liste: türe göre resimli sekmeler; her satır balonun yatay hali (resim, halka, ödül). Tamamlananlar "biten" rafında; hikaye zincirleri sakinin portresi altında 5 basamak olarak görünür.

### 3.5 Günlük 3 öneri

- AS 6'da açılır. Defter'de "Bugün ne yapsam?" rafı: 3 resimli kart.
- Üretim: şablon havuzundan, oyuncunun **açık** sistemlerine göre, `seed = hash(playerId, yerelTarih)` ile belirlenimci seçim; üç öneri üç farklı kategoriden gelir.
- Şablonlar (1.0): bir şey yerleştir; bir etkinlik yap (rastgele seçilmiş Eğilim türü); bir tarif üret; bir isteği tamamla; bir fotoğraf çek; bir İlham kartını dene; bir kaynak türünden topla; karakterinin görünüşünü değiştir.
- Ödül (öneri başına): `r5(15 * g(AS))` Sikke + 5 İlham. CP yok.
- Yenileme: takvim günü değiştikten sonraki ilk açılışta; ayrıca oyuncu "yenile" düğmesiyle (60 EP'de bir kullanılabilir) üçünü değiştirebilir.
- Yapılmayan öneri sessizce kaybolur: birikmez, seri sayılmaz, "kaçırdın" mesajı yoktur. Üçünü bitirmenin ek ödülü yoktur (tamamlama baskısı yok).

### 3.6 Koşul dili

Bir koşul ifadesi, ya tek bir **koşul düğümü** ya da **birleştirici**dir. Tüm sayılar tamsayıdır. Dilin bilinçli olarak içermedikleri: süre sınırı (`within`, `before`), olumsuzlama (`not`), puan/sıralama eşiği, gerçek saat, gerçek para.

**Birleştiriciler**

| Birleştirici | Anlam | İlerleme gösterimi |
|---|---|---|
| `all: [..]` | Hepsi sağlanmalı | Her alt koşul bir satır; halka = sağlananların oranı |
| `any: [..]` | Biri yeterli | En ileride olan alt koşul gösterilir |
| `seq: [..]` | Sırayla; sıradaki sağlanmadan sonraki saymaz | Yalnızca sıradaki adım gösterilir |

İç içe en çok 2 düzey (doğrulayıcı).

**Ortak alanlar** (her koşul düğümünde isteğe bağlı)

| Alan | Değerler | Varsayılan |
|---|---|---|
| `count` / `qty` / `cells` | hedef sayı | 1 |
| `distinct` | `true`: farklı kimlikler sayılır | `false` |
| `since` | `ever` (baştan beri) veya `accept` (görev ETKİN olduktan sonra) | Durum koşulunda `ever`, eylem koşulunda `accept` |
| `when` | bağlam süzgeci: `{timeOfDay, weather, zone, eventActive}` | yok |
| `icon` | balon resmi için elle geçersiz kılma | koşuldan türetilir |

**Durum koşulları** (o anki oyun durumuna bakar; her zaman geriye dönük)

| `type` | Alanlar | Anlam | Dinlenen olay |
|---|---|---|---|
| `as_reach` | `level` | Ada Seviyesi en az | `progression.levelUp` |
| `build` | `building`, `count?` | Bina adada kurulu (veya `any` ile herhangi `count` bina) | `building.placed` |
| `upgrade` | `building` veya `any`, `level`, `count?` | Bina(lar) en az bu seviyede | `building.upgraded` |
| `own` | `recipe` veya `asset` veya `part` | Tarif/nesne/parça sahipliği | `inventory.changed` |
| `have` | `res`, `qty` | Stokta en az (harcanmaz) | `materials.changed` |
| `parcel_count` | `count` | Toplam parsel | `parcel.opened` |
| `placed` | `asset` veya `tag`, `count`, `distinct?`, `near?{building veya zone, radius}` | Şu an adada duran nesneler | `object.placed/removed/moved` |
| `wearing` | `slot` veya `tag` | Karakter şu an giyiyor | `character.changed` |
| `collection_entry` | `ref` veya `category` veya `any`, `count` | İşlenmiş koleksiyon girdisi | `collection.entry` |
| `collection_page` | `page` veya `any`, `count` | Tamamlanıp ödülü alınmış sayfa | `collection.pageClaimed` |
| `museum_exhibit` (1.1) | `count`, `category?` | Müze'de sergilenen öğe | `museum.changed` |
| `affinity_reach` | `affinity`, `level` | Eğilim seviyesi | `affinity.levelUp` |
| `pet_befriend` | `pet` veya `any`, `count` | Dostluğu tamamlanmış hayvan | `pet.befriended` |
| `research_unlock` | `node` veya `any`, `count` | Açılmış araştırma | `research.unlocked` |
| `quest_complete` | `quest` veya `questType`, `count` | Alınmış görev | `quest.claimed` |

**Eylem koşulları** (olay sayar)

| `type` | Alanlar | Anlam | Dinlenen olay |
|---|---|---|---|
| `place` | `asset` veya `tag`, `count`, `distinct?` | Nesne yerleştirme (taşıma sayılmaz; aynı `uid` bir kez) | `object.placed` |
| `gather` | `res`, `qty` | Kaynak noktasından toplama | `harvest.done` |
| `craft` | `recipe` veya `kind` veya `tag` veya `any`, `count`, `distinct?` | Zanaat üretimi | `craft.done` |
| `deliver` | `res` veya `asset` veya `food`, `qty`, `to?` | Teslim; ödül alınırken **harcanır** | teslim düğmesi |
| `creation_finish` | `count`, `minParts?`, `usesTag?`, `hasEmblem?`, `hasDrawing?`, `hasAnimation?` | Yaratım tamamlama | `creation.finished` |
| `blueprint_save` | `count` | Plan kaydetme | `blueprint.saved` |
| `blueprint_place` | `count` | Plandan yeniden kurma | `blueprint.placed` |
| `blueprint_import` | `count` | Plan kodu içe aktarma | `blueprint.imported` |
| `open_and_modify` | `count` | Hazır nesneyi açıp kendi sürümünü kaydetme | `creation.forked` |
| `animate_use` | `behavior` veya `any`, `count` | Canlandır davranışı takma | `creation.animated` |
| `drawing_use` | `count` | Resim Tahtası çizimini bir yüzeye uygulama | `drawing.applied` |
| `photo_take` | `count`, `subjectTag?`, `withPet?`, `withCreation?` | Foto modunda çekim (kaydetmek yeter; paylaşmak gerekmez) | `photo.taken` |
| `share_card_create` | `count` | Paylaşım kartı hazırlama (dışa paylaşım şart değil) | `sharecard.created` |
| `discover` | `discovery` veya `category` veya `any`, `count` | Keşif | `discovery.found` |
| `activity_do` | `activity` veya `affinity` veya `any`, `count`, `distinct?` | Karakter etkinliği (oku, çal, spor...) | `activity.done` |
| `minigame_play` | `game`, `count` | Mini oyun turu (skor eşiği yok) | `minigame.finished` |
| `request_complete` | `npc` veya `any`, `count` | Ziyaretçi isteği | `request.completed` |
| `customize` | `slot` veya `any`, `count` | Görünüş değiştirme | `character.changed` |
| `terrain_paint` | `paint` veya `any`, `cells` | Zemin boyama | `terrain.painted` |
| `terrain_height` | `cells` | Yükseklik düzenleme | `terrain.raised` |
| `zone_tag` | `count` | Bölge etiketleme | `zone.tagged` |
| `skin_apply` | `building` veya `any` | Bina dış kaplaması uygulama | `building.skinned` |
| `sky_set` | `timeOfDay?`, `weather?` | Gök Kadranı'nı çevirme | `sky.set` |
| `visit_island` | `sample` veya `any`, `count` | Salt-okunur ada gezme | `visit.ended` |
| `event_token` | `event`, `qty` | Etkinlik jetonu kazanma | `event.tokenEarned` |

**Yalnızca öğreticide** (doğrulayıcı başka türde reddeder)

| `type` | Alanlar | Anlam |
|---|---|---|
| `tap` | `target` | Belirli dünya nesnesine/düğmeye dokunma |
| `move_to` | `target` | Karakteri işaretli noktaya yürütme |
| `ui_open` | `screen` | Bir ekranı açma |
| `camera_gesture` | `kind` (pan, zoom, rotate) | Kamera jesti yapma |

Toplam: 15 durum + 25 eylem + 4 öğretici = 44 koşul tipi; 3 birleştirici.

**Değerlendirme modeli**
1. Her koşul tipi bir veya birkaç çekirdek olayına abonedir; görev sistemi sorgu yapmaz, olay dinler (plan §7.2: sistemler birbirini çağırmaz).
2. Durum koşulları, ilgili olay geldiğinde saf bir seçiciyle yeniden hesaplanır; ilerleme kayıtta tutulmaz (türetilir).
3. Eylem koşullarının sayacı `QuestState.progress[i]` içinde tutulur; `distinct` için küçük bir kimlik kümesi saklanır (en çok `count` eleman).
4. `deliver` tek özel durumdur: koşul "stokta yeterli" olduğunda TAMAM_BEKLİYOR'a geçer, malzeme **ödül alınırken** düşer; o anda yetersizse görev ETKİN'e döner.
5. `when` süzgeci olay anındaki bağlamla değerlendirilir (gün evresi, hava, bölge etiketi).
6. **Balon resmi türetimi:** `asset/recipe/building/res/food` alanı varsa onun render'ı; `tag` varsa etiketin temsil nesnesi (etiket tablosu); yoksa koşul tipinin eylem ikonu. `all` için ilk sağlanmamış alt koşul.

### 3.7 Ödül kuralları

| Ödül türü | Kural |
|---|---|
| Sikke | `r5(30 * g(AS_görev) * k)`, k = 1 / 2 / 3 (docs/24 §3.5). Öğretici ve ilk 4 bina görevi sabit değerlidir (aşağıdaki tablo). |
| İlham | 5-20; tavanı aşan kısım verilmez |
| İnci | Yalnızca hikaye zinciri sonu (5) ve mevsim etkinliği (docs/28) |
| Tarif / nesne / kozmetik | Tek seferlik; nesne ödülü "hazır kopya" olarak gelir |
| Malzeme | `onStart` ile; depo tavanını aşabilir |
| CP | Görev doğrudan CP **vermez**. Görevin istediği eylem kendi kanalından CP üretir (bina, yerleştirme, keşif, fotoğraf...). Fotoğraf görevleri `cp.photo` kanalını tetikler (AS başına 3 kotası dahil) |

Kural: bir tarif yalnızca görev ödülü olarak veriliyorsa o görev atlanamaz türde olamaz **ya da** atlandığında ödülü yine verir (öğretici). Böylece hiçbir içerik görev yüzünden erişilmez kalmaz.

### 3.8 Öğretici kuralları

1. Her adım: en çok tek cümle (etiketler açıksa) + parmak hayaleti + karakterin hareketi bizzat göstermesi. Sesli yönlendirme isteğe bağlı.
2. Her adımda "Geç" düğmesi vardır (kart içinde; 64 dp). Geçilen adımın ödülü ve `onStart` malzemeleri yine verilir.
3. Ekran hiçbir adımda 3 sn'den uzun kilitlenmez; öğretici sırasında tüm HUD düğmeleri çalışır. Oyuncu başka bir şey yaparsa öğretici bekler, azarlamaz.
4. Koşul zaten sağlanmışsa adım kendiliğinden geçer (oyuncu Bahçe'yi öğreticiden önce kurduysa yeniden kurması istenmez).
5. Öğretici zinciri `seq` değildir: adımlar `unlock` ile birbirine bağlıdır ama her biri ayrı görevdir (kayıt ve analitik adım bazında).
6. Ayarlar'dan "öğreticiyi yeniden oynat" (1.1) görev durumunu değiştirmez; yalnızca gösterimleri tekrar oynatır.

### 3.9 1.0 görev listesi (60)

Sikke sütunu teslim ödülüdür. "AS" görevin açıldığı seviyedir. Koşullar §3.6 diliyle yazılmıştır.

**Öğretici (12)**

| # | Kimlik | Ad | Koşul | AS | Ödül |
|---|---|---|---|---|---|
| 1 | `quest.tutorial.bottle_01` | Şişeyi aç | `tap{target: "world.bottle"}` | 1 | Mektup, adanın ilk ışığı, 200 Sikke (başlangıç cüzdanı) |
| 2 | `quest.tutorial.walk_01` | Karaya yürü | `move_to{target: "marker.beach"}` | 1 | 30 |
| 3 | `quest.tutorial.look_01` | Görünüşünü seç | `customize{slot: any, count: 1}` | 1 | 40 + ilk kıyafet seti |
| 4 | `quest.tutorial.house_01` | Evi kutudan çıkar | `build{building: bld.home.house}` | 1 | 60 + 5 dekor tarifi |
| 5 | `quest.tutorial.garden_01` | Bahçeyi kur | `build{building: bld.nature.garden}` | 2 | 70 |
| 6 | `quest.tutorial.decor_01` | Üç süs yerleştir | `place{tag: deco, count: 3, distinct: true}` | 2 | 80 |
| 7 | `quest.tutorial.gather_01` | Odun ve taş topla | `all[gather{res: wood, qty: 3}, gather{res: stone, qty: 3}]` | 2 | 80 |
| 8 | `quest.tutorial.upgrade_01` | Evi büyüt | `upgrade{building: bld.home.house, level: 2}` | 3 | 100 |
| 9 | `quest.tutorial.workshop_01` | Atölyeyi kur | `build{building: bld.home.workshop}` | 4 | 110; `onStart`: - |
| 10 | `quest.tutorial.craft_bench_01` | Bir bank yap | `craft{recipe: recipe.workshop.bench_01}` | 4 | 120; `onStart`: bank tarifi + 3 tahta |
| 11 | `quest.tutorial.creation_01` | Kendi eserini yap | `creation_finish{count: 1, minParts: 3}` (yönlendirilmiş; "Geç" ile atlanır) | 4 | 180 + amblem piktogram seti |
| 12 | `quest.tutorial.photo_01` | İlk fotoğrafını çek | `photo_take{count: 1}` | 5 | 180; foto modu köşe düğmesi kalıcı olur |

Öğretici Sikke toplamı: 1.050 (docs/24 ilk saat bütçesi).

**Hikaye (15)** — 3 sakin x 5 adım (G0 kararı: 1.0'da Lale (Kafe), Selin (Kütüphane), Zehra Usta (Usta Kulübesi); kalan sakin öyküleri 1.1-1.2). Sakin adları ve kişilikleri docs/20 §3.6.

| # | Kimlik | Ad | Koşul | AS | Ödül |
|---|---|---|---|---|---|
| 13 | `quest.story.lale_01` | Lale'yi karşıla | `request_complete{npc: npc.resident.cook_01, count: 1}` | 6 | 150 |
| 14 | `quest.story.lale_02` | Çay ikram et | `deliver{food: food.cafe.herbtea_01, qty: 2, to: npc.resident.cook_01}` | 6 | 150 + 10 İlham |
| 15 | `quest.story.lale_03` | Kafenin önüne oturacak yer | `placed{tag: seat, count: 2, near: {building: bld.community.cafe, radius: 6}}` | 7 | 180 |
| 16 | `quest.story.lale_04` | Kafeyi büyüt | `upgrade{building: bld.community.cafe, level: 2}` | 8 | 320 |
| 17 | `quest.story.lale_05` | Piknik günü | `all[placed{asset: deco.garden.picnicrug_01}, deliver{food: any, qty: 3, to: npc.resident.cook_01}]` | 9 | 385 + 5 İnci + Garson Önlüğü (kıyafet) |
| 18 | `quest.story.selin_01` | İlk araştırma | `research_unlock{node: any, count: 1}` | 7 | 180 |
| 19 | `quest.story.selin_02` | Üç kez kitap oku | `activity_do{activity: read, count: 3}` | 7 | 180 + 10 İlham |
| 20 | `quest.story.selin_03` | Kütüphaneyi büyüt | `upgrade{building: bld.knowledge.library, level: 2}` | 9 | 385 |
| 21 | `quest.story.selin_04` | Gece gökyüzüne bak | `activity_do{activity: stargaze, count: 1, when: {timeOfDay: night}}` | 12 | 670 + 1 plak |
| 22 | `quest.story.selin_05` | Kütüphaneyi üçüncü seviyeye çıkar | `upgrade{building: bld.knowledge.library, level: 3}` | 15 | 1.155 + 5 İnci + Kaşif Yeleği tarifi |
| 23 | `quest.story.zehra_01` | Usta Kulübesini kur | `build{building: bld.home.mastershut}` | 12 | 445 |
| 24 | `quest.story.zehra_02` | Köprü için malzeme getir | `all[deliver{res: plank, qty: 10, to: npc.resident.builder_01}, deliver{res: metal, qty: 4, to: npc.resident.builder_01}]` | 12 | 670 + köprü onarım kutlaması |
| 25 | `quest.story.zehra_03` | Araziyi şekillendir | `terrain_height{cells: 4}` | 14 | 640 |
| 26 | `quest.story.zehra_04` | Bir binaya yeni görünüm | `skin_apply{building: any}` | 14 | 640; `onStart`: 1 ücretsiz kaplama |
| 27 | `quest.story.zehra_05` | Usta Kulübesini büyüt | `upgrade{building: bld.home.mastershut, level: 2}` | 14 | 965 + 5 İnci + Alet Arabası (dekor) |

**Bina (8)**

| # | Kimlik | Ad | Koşul | AS | Ödül |
|---|---|---|---|---|---|
| 28 | `quest.build.parcel_01` | Adanı büyüt | `parcel_count{count: 5}` | 5 | 80 |
| 29 | `quest.build.storage_01` | Depoyu kur | `build{building: bld.home.storage}` | 5 | 90 |
| 30 | `quest.build.cafe_01` | Kafeyi kur | `build{building: bld.community.cafe}` | 6 | 110 |
| 31 | `quest.build.library_01` | Kütüphaneyi kur | `build{building: bld.knowledge.library}` | 7 | 120 |
| 32 | `quest.build.grove_01` | Koru ve Taş Ocağını kur | `build{building: bld.nature.grove}` | 8 | 215 |
| 33 | `quest.build.level2_01` | Üç binayı büyüt | `upgrade{building: any, level: 2, count: 3}` | 8 | 215 |
| 34 | `quest.build.level3_01` | Bir binayı üçüncü seviyeye çıkar | `upgrade{building: any, level: 3, count: 1}` | 12 | 445 |
| 35 | `quest.build.special_01` | İlk uzmanlaşmanı seç | `upgrade{building: any, level: 4, count: 1}` | 18 | 1.995 |

**Koleksiyon (5)**

| # | Kimlik | Ad | Koşul | AS | Ödül |
|---|---|---|---|---|---|
| 36 | `quest.collect.stickers_01` | Defterine on çıkartma | `collection_entry{category: any, count: 10}` | 3 | 45 |
| 37 | `quest.collect.page_01` | İlk sayfanı tamamla | `collection_page{page: any, count: 1}` | 5 | 125 |
| 38 | `quest.collect.materials_01` | Beş farklı malzeme bul | `collection_entry{category: material, count: 5}` | 6 | 150 |
| 39 | `quest.collect.pet_01` | İlk hayvan dostun | `pet_befriend{pet: any, count: 1}` | 12 | 445 + hayvan fuları |
| 40 | `quest.collect.pages_01` | Üç sayfa tamamla | `collection_page{page: any, count: 3}` | 15 | 770 |

**Keşif (6)**

| # | Kimlik | Ad | Koşul | AS | Ödül |
|---|---|---|---|---|---|
| 41 | `quest.explore.mark_01` | İlk keşif işareti | `discover{category: parcel, count: 1}` | 5 | 60 |
| 42 | `quest.explore.five_01` | Beş keşif | `discover{category: any, count: 5, since: ever}` | 9 | 260 |
| 43 | `quest.explore.fish_01` | Bir balık tut | `minigame_play{game: fishing, count: 1}` | 10 | 155 |
| 44 | `quest.explore.sky_01` | Gök Kadranını çevir | `sky_set{}` | 12 | 225 |
| 45 | `quest.explore.night_01` | Gece bir şey bul | `discover{category: night, count: 1}` | 11 | 370 |
| 46 | `quest.explore.rain_01` | Yağmurda bir şey bul | `discover{category: weather, count: 1, when: {weather: rain}}` | 11 | 370 |

**Zanaat (6)**

| # | Kimlik | Ad | Koşul | AS | Ödül |
|---|---|---|---|---|---|
| 47 | `quest.craft.plank_01` | Beş tahta üret | `craft{recipe: recipe.process.plank_01, count: 5}` | 4 | 50 |
| 48 | `quest.craft.three_01` | Üç farklı şey üret | `craft{kind: item, count: 3, distinct: true, since: ever}` | 5 | 125 |
| 49 | `quest.craft.refine_01` | Tuğla ve kumaş | `all[craft{recipe: recipe.process.brick_01}, craft{recipe: recipe.process.cloth_01}]` | 6 | 150 |
| 50 | `quest.craft.wear_01` | İlk kıyafetini dik | `craft{kind: wear, count: 1}` | 9 | 260 |
| 51 | `quest.craft.ten_01` | On farklı tarif | `craft{recipe: any, count: 10, distinct: true, since: ever}` | 9 | 385 |
| 52 | `quest.craft.glass_01` | Cam üret | `craft{recipe: recipe.process.glass_01, count: 1}` | 13 | 535; `onStart`: 1 kristal |

**Yaratıcı öneri (6)** — hepsi "Gizle" ile balondan çıkarılabilir; hiçbir şeyin önkoşulu değildir.

| # | Kimlik | Ad | Koşul | AS | Ödül |
|---|---|---|---|---|---|
| 53 | `quest.create.emblem_01` | Eserine amblem ver | `creation_finish{count: 1, hasEmblem: true, since: ever}` | 4 | 105 |
| 54 | `quest.create.flag_01` | Bir bayrak çiz | `drawing_use{count: 1}` | 7 | 180 |
| 55 | `quest.create.remix_01` | Hazır bir nesneyi aç ve değiştir | `open_and_modify{count: 1}` | 8 | 215 |
| 56 | `quest.create.spin_01` | Dönen bir şey yap | `animate_use{behavior: spin, count: 1}` | 9 | 260 |
| 57 | `quest.create.blueprint_01` | Planını kaydet ve yeniden kur | `seq[blueprint_save{count: 1}, blueprint_place{count: 1}]` | 12 | 445 |
| 58 | `quest.create.zone_01` | Bir bölgeye ad ver | `zone_tag{count: 1}` | 15 | 770 |

**Sosyal (2)**

| # | Kimlik | Ad | Koşul | AS | Ödül |
|---|---|---|---|---|---|
| 59 | `quest.social.sample_01` | Örnek bir adayı gez | `visit_island{sample: any, count: 1}` | 8 | 105 + 10 İlham |
| 60 | `quest.social.card_01` | Bir paylaşım kartı hazırla | `share_card_create{count: 1}` | 8 | 105 |

Dağılım denetimi (AS'ye göre açılan görev sayısı): AS 1-5: 20; AS 6-9: 22; AS 10-15: 17; AS 16-25: 1. 1.0'da AS 16 sonrası tek görev vardır (uzmanlaşma); o aralıkta yönlendirme günlük öneriler, ziyaretçi istekleri, haftalık tema, mevsim etkinliği ve koleksiyon sayfalarından gelir. Bu bilinçli bir boşluktur ve 1.1'de kalan 8 binanın sakin öyküleriyle (40 görev) doldurulur. Ömürlük eğriyle (`docs/24` §3.4) AS 16-25 aralığı aktif profilde ~11. günden ~90. güne uzanır (eskiden ~30 gün); bu yüzden 1.0 için AS 16-25 aralığına 8-10 görev eklenmesi önceliklidir (§8; ürün kararı gerekir). Görevler CP vermediği için eklenecek görevler AS eğrisini hızlandırmaz, yalnızca yönlendirir.

## 4. Veri

Şemalar docs/47 (`Quest`, `QuestState`, `Condition`). Örnek:

```json
{
  "id": "quest.story.lale_03",
  "ver": 1,
  "type": "story",
  "chain": { "id": "story.nar", "step": 3, "of": 5 },
  "nameKey": "item.quest.story.lale_03.name",
  "voiceKey": "voice.quest.story.lale_03",
  "unlock": { "all": [ { "type": "quest_complete", "quest": "quest.story.lale_02" }, { "type": "as_reach", "level": 7 } ] },
  "condition": { "type": "placed", "tag": "seat", "count": 2, "near": { "building": "bld.community.cafe", "radius": 6 } },
  "onStart": [],
  "rewards": [ { "type": "sikke", "k": 2 } ],
  "skippable": false,
  "hideable": false,
  "icon": null
}
```

```json
{
  "questStates": {
    "quest.story.lale_03": { "state": "active", "progress": [], "startedAtSeq": 4812 },
    "quest.craft.ten_01": { "state": "active", "progress": [ { "count": 6, "ids": ["recipe.process.plank_01", "recipe.workshop.bench_01"] } ] },
    "quest.tutorial.creation_01": { "state": "claimed", "skipped": true }
  },
  "questUi": { "pinned": null, "hidden": ["quest.create.spin_01"] },
  "daily": { "date": "2027-08-03", "offers": ["tpl.place", "tpl.activity.musical", "tpl.photo"], "done": [true, false, false], "rerollEffort": 5120 }
}
```

Komutlar: `ClaimQuestCommand{questId}`, `SkipQuestCommand{questId}`, `HideQuestCommand`, `PinQuestCommand`, `RerollDailyCommand`. Analitik (yerel): `quest_step_start`, `quest_step_complete`, `quest_step_skip`, `tutorial_step_complete`.

## 5. Hata durumları

| Durum | Neden | Önleme | Tespit | Kurtarma |
|---|---|---|---|---|
| Koşul hiç sağlanamıyor | İçerik hatası (olmayan bina, erişilemez AS) | İçerik doğrulayıcı: her görevin koşulu 1.0 içeriğiyle, açıldığı AS'de erişilebilir | QA botu "her görevi bitir" | Yayına çıkamaz; sahada görev hata ayıklayıcıdan tamamlanmış sayılabilir |
| Bilinmeyen koşul tipi | Eski uygulama, yeni içerik | Şema sürümü; içerik paketi uygulama sürümüyle eşleşir | Yükleme | Görev gizlenir, tanılama günlüğü; oyun düşmez |
| Kaçan olay (ilerleme sayılmadı) | Abonelik hatası | Durum koşulları türetilir; eylem sayaçları için "yeniden say" denetimi yalnızca `since: ever` olanlarda mümkün | Özellik testi: olay akışı ile durum taraması aynı sonucu verir | Yükleme sonrası görev yeniden taraması |
| Ödül iki kez | Çift dokunma | İdempotent komut | Özellik testi | Etkisiz |
| `deliver` anında stok yetersiz | Oyuncu malzemeyi harcadı | Teslim, ödül alma anında denetlenir | Komut ön denetimi | Görev ETKİN'e döner; eksik resimli gösterilir |
| Öğretici hedefi yok (nesne silinmiş/taşınmış) | Oyuncu serbestçe oynadı | Parmak hayaleti hedefi her karede seçiciyle bulur | Hedef bulunamadı olayı | Adım otomatik geçilir (ödül verilir) |
| Balon bir hedefe işaret ediyor ama hedef ekranda değil | Kamera uzakta | "Göster" kamerayı taşır | - | - |
| Hikaye sakini adada değil | NPC programı | Teslim için sakinin bulunması gerekmez; teslim bina üzerinden de yapılır | - | - |
| Günlük öneri açılmamış sistemi istiyor | Üretim hatası | Şablonlar `requires` koşulu taşır | Birim test | Öneri yeniden üretilir |
| Cihaz tarihi geri alındı | Kullanıcı | Günlük öneri yalnızca tarih **farklıysa** yenilenir; ödül küçük | - | Kabul edilir (plan §7.5) |
| Görev metni eksik (metinsiz derleme) | Tasarım gereği | Balon ve kart resimle eksiksiz | Metinsiz derleme testi | - |
| Çok sayıda TAMAM_BEKLİYOR birikti | Oyuncu ödül almıyor | Balon en eskisini gösterir; Defter'de "hepsini al" düğmesi | - | - |

## 6. Test ve kabul ölçütleri

1. Koşul dili: 44 tipin her biri için birim test (sağlanma, sağlanmama, `distinct`, `since`, `when`); birleştirici testleri; şema doğrulayıcı süre alanlarını ve iç içe > 2 düzeyi reddeder.
2. Özellik tabanlı: rastgele komut dizilerinde "olayla ilerleme" ile "durum taramasıyla ilerleme" eşittir; ödül toplamı idempotenttir; hiçbir görev ETKİN'den KİLİTLİ'ye dönmez.
3. QA botu "her görevi bitir": 60 görevin tamamı başsız oyunda tamamlanır; öğretici zinciri hem sırayla hem tümü atlanarak çalışır; atlandığında ödüller eksiksizdir.
4. Geriye dönüklük: koşulu önceden sağlanmış kayıtla başlanınca durum görevleri hemen TAMAM_BEKLİYOR olur.
5. İlk 60 dakika botu (docs/61): öğretici 30 dakika içinde biter; balon hiçbir anda boş kalmaz (AS < 8).
6. Balon: aynı anda 1 balon; seçim önceliği tablosu birim testle; Kur/editör modunda küçülme; foto modunda gizlenme; 320x568 dp ekranda taşma yok (yerleşim taraması).
7. Metinsiz derleme: 4-6 yaş testinde 5 çocuktan en az 4'ü balona dokunup hedefe ulaşıyor; görev kartındaki koşul satırları resimle anlaşılıyor.
8. Kilit denetimi: tüm görevler hata ayıklayıcıyla "hiç alınmadı" durumunda bırakıldığında oyuncu AS 25'e ve tüm sistemlere ulaşabiliyor (ekonomi simülatörü `gorevsiz` koşusu; görevden gelen tarifler hariç tutulmaz: o tarifler listelenir ve alternatif yolu doğrulanır).
9. Zamanlayıcı yokluğu: `Quest` şemasında süre alanı yok (şema testi); kaynakta görev geri sayımı bileşeni yok (lint).
10. Günlük öneri: aynı `playerId` + tarih aynı üç öneriyi üretir; atlanan öneri ertesi gün ek ödül/ceza üretmez.

## 7. Bağımlılıklar

docs/24 (Sikke formülü, CP kanalları, EP), docs/20 (sakinler, ziyaretçi istekleri), docs/22 (tarif ödülleri), docs/23 ("eksiğe dokun"), docs/26 (koleksiyon koşulları, Defter), docs/28 (mevsim zinciri, haftalık tema), docs/14 (yaratım olayları), docs/19 (parmak hayaleti, dokunma), docs/34 (sesli yönlendirme), docs/45 (metin anahtarları), docs/47 (şemalar), docs/51 (görev hata ayıklayıcı), docs/61 (ilk 60 dakika).

## 8. Yeni sabitler (öneri)

| Sabit | Değer | Not |
|---|---|---|
| Koşul tipi sayısı | 15 durum + 25 eylem + 4 öğretici; 3 birleştirici | Yeni tip ADR ister |
| İç içe birleştirici derinliği | en çok 2 | |
| Görev dağılımı | öğretici 12, hikaye 15, bina 8, koleksiyon 5, keşif 6, zanaat 6, yaratıcı 6, sosyal 2 | Toplam 60 |
| Öğretici Sikke toplamı | 1.050 | Simülatör A13 ile doğrulanır |
| Görev Sikke çarpanı k | 1 / 2 / 3 | docs/24 formülü |
| Hikaye zinciri sonu İnci | 5 | 3 sakin = 15 |
| Balon boyutu | 64 dp + 24 dp rozet | |
| Günlük öneri | AS 6'da açılır; 3 kart; ödül `r5(15*g)` Sikke + 5 İlham; yenile 60 EP | Simülatörle doğrulanır |
| `near` yarıçapı (örnek) | 6 hücre | |
| Sakin adları | Lale (Kafe), Selin (Kütüphane), Zehra Usta (Usta Kulübesi) | G0'da kapatıldı: docs/20 §3.6 adları |

Planla çelişki ve boşluklar (G0 durumu): (1) G0'da kapatıldı: 1.0'da 3 sakin x 5 adım (60 görev içinde); kalan sakin öyküleri 1.1-1.2. (2) G0'da kapatıldı: görevler doğrudan CP vermez (docs/24 ile aynı). (3) Plan §3.16 ilk yaratımı "zorunlu değil ama yönlendirilmiş" sayar; burada öğreticinin 11. adımıdır ve "Geç" ile atlanır, ödülü yine verilir. (4) "Sosyal" görev türü 1.0'da sunucusuzdur; yalnızca örnek ada ve paylaşım kartı içerir, dışa paylaşım şartı yoktur (ebeveyn kapısı arkasında olduğu için çocuk tamamlayamazdı). (5) 60 görevin 59'u AS 15'e kadar açılır; AS 16-25 arası görev açısından boştur.
