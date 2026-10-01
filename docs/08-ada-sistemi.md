# 08 — Ada Sistemi

> Kapsam: **1.0** ızgara, parsel/chunk modeli, başlangıç adası, nesne katmanları, doluluk dizinleri, Varış Noktası, bölge etiketleri, 2 tema. **1.1–1.2** ek temalar, yedek düzen yuvaları. **1.5+** ada anlık görüntüsünün ziyaret yükü olarak sunucuya taşınması (biçim 1.0'da hazır). **2.0** 96x96 alan, ikinci ada.

## 1. Amaç ve ilkeler

Ada, oyuncunun tek ve kalıcı dünyasıdır. Bu doküman adanın **uzay modelini** (koordinat, parsel, katman, doluluk), **başlangıç durumunu** ve ada düzeyindeki kuralları (bölge, tema, erişim) tanımlar. Genişleme `docs/09`, arazi `docs/17`, dekor `docs/16`, bina `docs/10`, yerleştirme doğrulayıcı `docs/15` konusudur.

İlkeler:
1. **Tek ızgara, tamsayı.** Her konum, açı ve ölçek tamsayıdır (K8). Kayan nokta state'e girmez.
2. **Ada oyuncunundur.** Parsel sırası, yerleşim, bölge, tema oyuncunun seçimidir; sistem yalnızca teknik geçerliliği korur.
3. **Bonus yok.** Bölge, tema, komşuluk hiçbir sayısal avantaj vermez (optimizasyon baskısı yok).
4. **Parsel = chunk.** Oyun kuralı birimi ile render/bellek birimi aynıdır; her düzenleme en çok komşu chunk'ları kirletir.
5. **Bozuk tek hücre adayı düşürmez.** Geçersiz kayıt öğesi karantinaya alınır, ada yüklenir.

## 2. Kararlar

| Karar | Bu dokümandaki sonucu |
|---|---|
| K8 | 1 hücre = 16 birim; tüm konumlar birim cinsinden tamsayı; açı 1 derece tamsayı |
| K7 | Ada üzerinde fizik yok; destek ve erişim graf sorgusudur |
| K9 | Adayı değiştiren her şey `island.*` komutudur; doğrudan state yazımı yok |
| K15 | Parsel açma, bina taşıma, tema değiştirme anında olur |
| K16 | Gün evresi adanın durumudur, gerçek saate bağlı değildir. Gün döngüsü ve Gök Kadranı kuralının sahibi bu doküman (§3.12; G0); arayüz `docs/10` Gözlemevi, görsel `docs/35`, ses `docs/34` |
| K20 | Ada düzenleme araçları (taşı, döndür, sakla, bölge, tema) bedelsizdir |
| Plan 3.1 | Parsel 8x8, başlangıç 4 parsel; ada alanı 48x48 (36 parsel) 1.0'dan itibaren hazır; açılabilir parsel tavanı 1.0 22 (AS 25), 1.1 26 (AS 28), 1.2 30 (AS 32), 1.3 33 (AS 36), 1.4 36 (AS 40); bölge bonusu yok, tema parsel bazında |
| Plan 7.7 | Parsel = chunk; mantıksal nesne kaydı yaklaşık 40 bayt |

## 3. Kurallar ve akışlar

### 3.1 Koordinat sistemi

| Kavram | Tanım |
|---|---|
| Birim | En küçük uzunluk. 16 birim = 1 hücre = 1 m |
| Hücre `(cx, cz)` | İşaretli tamsayı. 1.0 alanı: `cx, cz` -24..23 (48x48) |
| Parsel `(px, pz)` | `px = floor(cx / 8)`. 1.0 alanı: -3..2 (6x6 = 36 yuva) |
| Yükseklik seviyesi | Hücre başına -1..3; 1 seviye = 8 birim = 0.5 m (`docs/17`) |
| Dünya konumu | `(x, y, z)` birim; `x = cx*16 + alt`, `alt` 0..15 |
| Yön | `yaw` 0..359 derece; 0 = +z (kuzey), saat yönünde artar |
| Kenar `(cx, cz, side)` | Hücrenin kuzey (`N`) veya batı (`W`) kenarı; çit gibi kenar nesneleri için (`docs/16`) |
| Köşe `(vx, vz)` | Dört hücrenin ortak noktası; `vx` -24..24 |

- Başlangıç noktası (0,0) alanın **ortasıdır**. Gerekçe: 2.0'da alan -48..47'ye büyürken mevcut kayıtlarda koordinat değişmez, geçiş (migration) gerekmez.
- Başlangıç parselleri: `(-1,-1), (0,-1), (-1,0), (0,0)` -> hücre -8..7.
- **Deniz şeridi:** alanın dışında 8 hücre genişliğinde halka (`cx` -32..31). Burada yalnızca kıyı kurallı nesnelerin **su hücreleri** bulunabilir (`docs/10` 3.4); başka hiçbir şey yerleşmez.

### 3.2 Parsel durumları (özet; akış `docs/09`)

| Durum | Anlam | Görünüm |
|---|---|---|
| `SEA` | Alan içi, açılmamış, sınıra komşu değil | Deniz + sis |
| `FRONTIER` | Açık bir parsele kenar komşusu, açılabilir | Deniz + ince sis; arazi silüeti ve varsa keşif işareti görünür |
| `OPEN` | Açık | Tam arazi |

Açılmamış parseller denizdir. Ada şekli L, halka, uzun şerit olabilir; halkanın ortasındaki açılmamış parsel de denizdir.

### 3.3 Hücre içeriği

Her açık hücre şu bilgileri taşır (paketlenmiş 16 bit, `docs/17` 4):

| Alan | Değer |
|---|---|
| `h` | yükseklik -1..3 |
| `ramp` | yok / N / E / S / W |
| `base` | taban boyası (16 olası) |
| `over` | üst boya (yok + 15 olası) |

Ayrı dizinler: serpme katmanı (bitki fırçası, `docs/16` 3.8), bölge kimliği, doluluk.

### 3.4 Yerleşim katmanları ve doluluk

| Katman | İçerik | Doluluk birimi | Aynı hücrede adet |
|---|---|---|---|
| 0 zemin kaplaması | yol, karo, döşeme | hücre | 1 |
| 1 halı/örtü | halı, kilim, piknik örtüsü | hücre | en çok 3 (üst üste, otomatik 1 birim yükseklik farkı) |
| 2 nesne | bina, dekor, yaratım, kaynak noktası | hücre + çarpışma kutusu | `overlapClass` matrisine göre (`docs/16` 3.3) |
| 3 asılı | asılı fener, flama, bulut | çarpışma kutusu | matrise göre |
| kenar | çit, alçak duvar, korkuluk | hücre kenarı | kenar başına 1 |

Dizinler (hepsi state'ten türetilir, kayda yazılmaz, yüklemede yeniden kurulur):
- `cellIndex[katman][hücre] -> uid[]`
- `edgeIndex[kenar] -> uid`
- `reserved[hücre] -> neden` (bina arsası, kapı önü, Varış Noktası, etkileşim yaklaşma hücresi)
- `navGrid[hücre] -> yürünebilir?` (`docs/17` 3.7)

Dizin tutarsızlığı bir hatadır; geliştirici derlemesinde her komuttan sonra `rebuild == incremental` denetlenir.

### 3.5 Başlangıç adası (`island.start_01`)

Herkes aynı başlangıçla açar (öğretici belirlenimci olmalı); farklılaşma ilk parselden itibaren başlar.

| Öğe | Değer |
|---|---|
| Boyut | 16x16 hücre, tümü yükseklik 0 |
| Boya | çim; güney kenarda 2 hücre genişliğinde kum bandı |
| Varış Noktası | güney kıyı ortası, `(-1,-8)` ve `(0,-8)` hücreleri |
| Şişe | Varış Noktası'nın önünde, sığ suda (öğretici nesnesi, ilk dokunuştan sonra dekor olur: `deco.story.bottle_01`) |
| Yabani kaynak noktaları | 3 ağaç, 2 kaya, 1 lif çalısı (kuzey yarıda; yenilenme kuralı `docs/23`) |
| Ev yer önerisi | `(-2,-1)` merkezli 4x4 hayalet (oyuncu başka yere koyabilir) |
| Tema | `theme.tropic` |

### 3.6 Varış Noktası

Sakinlerin ve ziyaretçilerin adaya girdiği, oyuncunun şişeyle geldiği yer: kıyıdaki **iniş taşı** (başlangıçta NPC giriş noktası).

- Kimlik `island.arrival`; 2x1 kara hücresi, **kıyı hücresi** olmak zorunda (kara, kenar komşusu su veya deniz).
- Hücreleri `reserved` (RESERVED); üstüne nesne konamaz, arazi boyanabilir ama yüksekliği değiştirilemez.
- Taşınabilir (bedelsiz); silinemez, saklanamaz.
- **Erişim çapası:** ada üzerindeki erişim denetimleri (bina kapısı, etkileşim noktası) Varış Noktası'ndan yürünebilir yol arar. Yol yoksa yerleştirme BLOCKED, arazi düzenleme `TERRAIN_BLOCKS_ACCESS` döner (`docs/17` 3.9).
- 1.1'de Liman kurulunca Varış Noktası (iniş taşı) Liman rıhtımına taşınır ve ayrı nesne olarak kalkar (`docs/10`).

### 3.7 Nesne işlemleri (ada yerleştirme modu)

| İşlem | Komut | Bedel | Not |
|---|---|---|---|
| Yerleştir | `island.object.place` | tarif malzemesi (temel parçalar ve binalar hariç kurallar `docs/16`, `docs/10`) | doğrulayıcı VALID/WARNING/OVERLAPPING ister |
| Taşı / döndür | `island.object.transform` | yok | bina dahil her şey taşınır |
| Çoğalt | `island.object.duplicate` | kopya malzemesi | bina çoğaltılamaz |
| Sakla | `island.object.store` | yok | envantere geri alır; malzeme iade edilmez, nesne saklanır |
| Kaldır | `island.object.remove` | malzemenin %100'ü iade | Geri Dönüşüm Kutusu'na gider (7 gün, 200 öğe) |
| Toplu taşı | `island.group.transform` | yok | Usta Kulübesi L3 açar (`docs/11`) |

Çoklu seçimde tek jest = tek bileşik komut (undo tek adım).

### 3.8 Bölgeler

Oyuncunun adaya koyduğu etiketlerdir. **Hiçbir sayısal etki yok.**

| Kural | Değer |
|---|---|
| Açılma | AS 16 |
| Tanım | hücre kümesi (fırçayla boyanır; dikdörtgen sürükleme kısayolu) |
| En küçük bölge | 9 hücre |
| En çok bölge | 12 |
| Çakışma | bir hücre en çok 1 bölgeye ait; yeni boyama eskisinin üstüne yazar |
| Ad | **serbest metin değil**: 3 piktogramlı amblem + kelime seçiciden sıfat + isim (iki liste) |
| Tür (ambiyans ön ayarı) | yuva, doğa, kıyı, spor, bilim, sanat, müzik, çarşı, oyun, sessiz (10) |
| Etki | bölge müzik katmanı ve ambiyans sesi (`docs/34`), sakinlerin boşta davranış ağırlıkları (`docs/20`), foto modu başlık önerisi |
| Görünürlük | yalnızca bölge aracında ve genel bakışta ince kontur; normal oyunda görünmez |

Bölge türü yerleşimi zorlamaz: "spor" bölgesine kitaplık konabilir. Tema bölgeleri içerikten doğar, koddan değil.

### 3.9 Temalar

Tema, zemin/ağaç/kaya/su/gök **görünüm setini** değiştiren veri paketidir.

| Kural | Değer |
|---|---|
| 1.0 temaları | `theme.tropic` (başlangıç), `theme.forest` (AS 20) |
| Uygulama birimi | parsel (`parcel.themeId`); "tüm adaya uygula" kısayolu |
| Bedel | yok, anında, geri alınabilir |
| Değişenler | boya görünümleri, yabani ağaç/kaya modelleri, uçurum yüzü malzemesi, su tonu, serpme görünümleri |
| Ada geneli | gök ve sis tonu: parsellerin çoğunluk teması (eşitlikte başlangıç parselinin teması) |
| Değişmeyenler | yükseklik, boya kimlikleri, nesneler, ilerleme, Canlılık Puanı |
| Parsel sınırı | iki tema arasında 1 hücrelik harman bandı (köşe rengi karışımı) |

Boya kimlikleri anlamsaldır (`paint.grass`), görünümü tema verir; tema değişince oyuncunun boyaması kaybolmaz.

### 3.10 Ada bütçesi

- **Detay Puanı** bütçesi ve ölçümü `docs/37` konusudur. Bu dokümandaki kural: her `island.object.place` komutu bütçe denetiminden geçer; %90'da WARNING, %100'de yerleştirme reddedilir (yer tutucu: "kutu dolu" piktogramı).
- Mantıksal nesne tavanı (1.0): 6.000 kayıt. Yükleyici 20.000 üstünü reddeder (bozuk/oynanmış kayıt).

### 3.11 Genel bakış

Genel bakış düğmesi tüm adayı çerçeveler (`docs/18`). Genel bakışta: chunk başına düşük detay mesh, bölge konturları, açılabilir parsellerin silüeti, sıradaki kilometre taşı projesinin işareti.

### 3.12 Gün döngüsü, hava ve Gök Kadranı (sahibi bu doküman)

G0 kararı: gün döngüsünün, evrelerin, havanın ve Gök Kadranı kuralının sahibi bu dokümandır; Gök Kadranı arayüzü `docs/10` Gözlemevi, görsel değerler `docs/35` §3.4, ses katmanları `docs/34`, anlık durum şeması `docs/47` `WorldState{dayPhase, weather, actors[]}`.

| Kural | Değer |
|---|---|
| Döngü | 40 dk (K16); gerçek saate bağlı değildir; yalnızca oynanan sürede ilerler (uygulama kapalıyken ilerlemez) |
| Evreler ve süreleri | gün doğumu `dawn` 5 dk -> gündüz `day` 18 dk -> gün batımı `dusk` 5 dk -> gece `night` 12 dk |
| Evre geçişi | 45 sn karışım; Gök Kadranı ile seçimde 2 sn |
| Hava durumları | `clear`, `rain`, `snow` (yalnız kış görünümünde), `fog` |
| Doğal hava | her oyun günü başında tohumlu RNG (`meta.rng`) ile seçilir; belirlenimci ve kayıtla yeniden üretilebilir |
| Gök Kadranı | Gözlemevi L1 (AS 12) ile açılır; evre ve hava ön ayarlarından serbest seçim, anında; seçim `meta.clock.phaseOverride` / `weatherOverride` olarak tutulur, "doğal akış" düğmesi seçimi kaldırır. Serbest kaydırıcı yalnızca foto modundadır (plan §12) |
| Uyku (Ev) | günü bir sonraki gün doğumuna ilerletir (plan §3.3) |
| Koşullu keşifler | evre ve hava koşuluna bağlıdır; Gök Kadranı ile her koşul erişilebilir (docs/63) |
| Gece kuralı | oyun her evrede oynanabilir; gece parlaklık tabanı `docs/35` §3.4 |

## 4. Veri

Şema sahibi `docs/47`. Bu dokümanın alanları:

```json
{
  "island": {
    "id": "island.home",
    "fieldVer": 1,
    "name": "ada adı (nameStatus ile)",
    "parcels": [
      { "px": -1, "pz": -1, "state": "OPEN", "openSeq": 0, "themeId": "theme.tropic", "template": "parcel.start_sw", "mark": null }
    ],
    "terrain": { "encoding": "u16-rle", "chunks": { "-1,-1": "<base64>" } },
    "scatter": { "chunks": {} },
    "zones": [
      { "id": 1, "kind": "kiyi", "emblem": ["icon.sea", "icon.bench", "icon.star"], "nameWords": ["adj.sakin", "noun.koy"], "cells": "<rle-bitset>" }
    ],
    "arrival": { "cx": -1, "cz": -8, "dir": "S" },
    "objects": [
      { "uid": 1042, "assetId": "deco.garden.bench_01", "pos": [-40, 0, 12], "yaw": 90, "scale": [4, 4, 4], "colors": [17, 3], "layer": 2, "state": {} }
    ],
    "level": 7,
    "cp": 1630
  }
}
```

- `scale` 0.25 adımının tamsayı karşılığıdır (4 = 1.0).
- `openSeq`: parselin açılış sırası (0..35); maliyet ve kilometre taşı hesabının kaynağı.
- `objects[].uid`: ada içinde benzersiz, yeniden kullanılmaz.
- `IslandSnapshot` (dışa aktarma ve ziyaret yükü) = bu yapının salt-okunur kopyası + kullanılan yaratımların pişmiş özetleri.

Komutlar: `island.parcel.open`, `island.object.place|transform|duplicate|store|remove`, `island.group.transform`, `island.terrain.*` (`docs/17`), `island.zone.create|paint|rename|delete`, `island.theme.set`, `island.arrival.move`.

## 5. Hata durumları

| Hata | Neden | Önleme | Tespit | Kurtarma |
|---|---|---|---|---|
| Alan dışı koordinat | bozuk kayıt, hatalı içe aktarma | komutlar aralık denetimli; tip sınırlı tamsayı | yüklemede aralık denetimi | nesne karantinaya, ada yüklenir, tanılama kaydı |
| Açılmamış parselde nesne | geçiş hatası, elle düzenlenmiş kayıt | yerleştirme doğrulayıcı OUTSIDE_ISLAND | yükleme taraması | nesne envantere alınır (saklanır), oyuncuya tek satır bilgi |
| Dizin tutarsızlığı | artımlı güncelleme hatası | tek güncelleme yolu; geliştirici derlemesinde çift denetim | `rebuild != incremental` | dizinler yeniden kurulur; hata kaydı |
| Varış Noktası geçersiz | kıyı değişti, kayıt bozuk | arazi komutları Varış Noktası hücrelerini korur | yüklemede kıyı denetimi | en yakın geçerli kıyı hücresine taşınır |
| Erişimsiz bina | eski sürüm kaydı, kural değişikliği | yerleştirme ve arazi denetimi | yüklemede erişim taraması | bina çalışmaya devam eder; üstünde "yol yok" piktogramı + tek dokunuş "rampa/yol öner" |
| Bilinmeyen tema | paket eksik | tema kimliği içerik doğrulayıcıda | yükleme | `theme.tropic` ile çizilir, kimlik kayıtta korunur |
| Bölge hücresi kapalı parselde | kayıt bozuk | bölge fırçası açık parselle sınırlı | yükleme | hücre bölgeden düşülür; bölge 9 hücrenin altına inerse silinmez, düzenlenene kadar geçerli kalır |
| Nesne tavanı aşımı | oynanmış kayıt | komut denetimi | yükleme sayımı | 20.000 üstü reddedilir, kurtarma ekranı (`docs/39`) |
| Eksik varlık | içerik sürümü uyumsuz | remap tablosu | yükleme | miras mesh veya gri yer tutucu, "miras parça" etiketi |

## 6. Test ve kabul ölçütleri

- Özellik tabanlı: rastgele `island.*` komut dizileri -> hiçbir nesne alan dışında değil, açılmamış parselde değil; `cellIndex` yeniden kurulumla eşit; undo(do) = kimlik.
- Kayıt: ada -> kaydet -> yükle -> kaydet bayt-eşit.
- Koordinat: tüm konumlar tamsayı; NaN/ondalık içeren kayıt şemadan geçmez.
- Başlangıç adası altın dosyası: `island.start_01` her derlemede aynı bayt dizisini üretir.
- Varış Noktası: her arazi/yerleştirme komutundan sonra kıyıda ve erişilebilir.
- Bölge: 12 bölge, her biri 200 hücre -> genel bakış kare süresi bütçede (`docs/37`).
- Tema: 36 parselde dönüşümlü iki tema -> chunk yeniden kurulumu kare bütçesine yayılır, takılma yok (tek karede en çok 1 chunk).
- Sentetik ada (100/500/1.000/5.000 nesne) dizin kurulumu: 5.000 nesnede 50 ms altında (min cihaz).
- Kabul: metinsiz derlemede bölge oluşturma ve tema değiştirme yazı okumadan tamamlanır.

## 7. Bağımlılıklar

`docs/09` (parsel açma), `docs/10` (bina arsası, kıyı kuralı), `docs/15` (yerleştirme doğrulayıcı, destek), `docs/16` (dekor, kenar nesneleri, serpme), `docs/17` (arazi), `docs/18` (kamera sınırı, genel bakış), `docs/20` (sakin girişi, yol bulma), `docs/23` (kaynak noktaları), `docs/34` (bölge müziği), `docs/37` (Detay Puanı, chunk), `docs/39` (kayıt), `docs/47` (şema).

## 8. Yeni sabitler (öneri)

| Sabit | Değer | Not |
|---|---|---|
| Koordinat başlangıcı | alan merkezi; 1.0 hücre aralığı -24..23 | 2.0 büyümesinde geçiş gerektirmemek için |
| Yükseklik adımı | 8 birim (0.5 m) | rampa eğimi yaklaşık 27 derece; `docs/17` ile ortak |
| Deniz şeridi genişliği | 8 hücre | kıyı binalarının su hücreleri için |
| Varış Noktası | `island.arrival`, 2x1, kıyı zorunlu | erişim çapası |
| Başlangıç kaynak noktaları | 3 ağaç, 2 kaya, 1 lif çalısı | ekonomi simülatörüyle doğrulanır |
| Bölge açılma | AS 16 | plan "G6" satırına karşılık |
| Bölge sınırları | en çok 12 bölge, en küçük 9 hücre, 10 tür | |
| Bölge adı | amblem + kelime seçici | serbest metin yüzeyi açmamak için (plan 3.12) |
| İkinci tema | `theme.forest`, AS 20 | plan eğrisinde "30. gün" |
| Halı üst üste | en çok 3 | z-fight için 1 birim ofset |
| Mantıksal nesne tavanı | 6.000 (1.0); yükleyici reddi 20.000 | simülatör ve performans testiyle doğrulanır |
| Başlangıç şablonu | `island.start_01` | herkes için aynı |
