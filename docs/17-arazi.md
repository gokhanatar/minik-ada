# 17 — Arazi

> Kapsam: **1.0** 5 yükseklik seviyesi, otomatik kenar kalıpları, rampa, 12 boya (8 taban + 4 üst), su ve kıyı geçişleri, yürünebilirlik ızgarası, arazi araçları (boya AS 9, yükseklik AS 14, su KT2). **1.1–1.2** yeni boyalar ve tema görünümleri. **2.0** 96x96 alan, biyom başına kenar seti.

## 1. Amaç ve ilkeler

Arazi, adanın zeminidir: yükseklik, boya ve su. Oyuncu onu fırçayla biçimlendirir; sistem **imkânsız geometriyi üretilemez** kılar.

1. **Ayrık ve küçük durum uzayı.** Hücre başına 5 yükseklik, 4 rampa yönü, 2 boya katmanı. Her birleşimin geçerli bir görünümü vardır.
2. **Kenarlar otomatik.** Oyuncu yalnızca "yükselt/alçalt/boya" der; uçurum yüzü, köşe, kıyı, boya geçişi komşuluktan türetilir.
3. **Bedelsiz ve geri alınır.** Arazi düzenleme malzeme harcamaz (K20); her fırça darbesi tek undo adımıdır.
4. **Sessiz bozma yok.** Bir düzenleme bir nesneyi, rampayı veya erişimi geçersiz kılacaksa ya reddedilir ya da sonucu önizlemede gösterilip tek bileşik komutta yapılır.
5. **Tema görünümü değiştirir, veriyi değil.** Boya ve yükseklik kimlikleri temadan bağımsızdır.

## 2. Kararlar

| Karar | Sonuç |
|---|---|
| Plan 3.1 | Hücre başına yükseklik {-1 su, 0, 1, 2, 3} + zemin boyası; kenarlar otomatik kalıp seti; komşu farkı 1 ise rampa konabilir; bina ayak izi düz zemin ister, otomatik "düzle" önerisi |
| Plan 12 | Önce boyama, yükseklik AS 14'te, 5 ayrık seviye |
| Plan 13 madde 14 | Su kenarı/kıyı geçişleri otomatik (1.0) |
| K8 | Yükseklikler tamsayı birim; 1 seviye = 8 birim |
| K13 | Arazi mesh'i ve kenar parçaları prosedürel üretilir; doku yok, palet atlası |
| K7 | Fizik yok; yürünebilirlik bir ızgara sorgusudur |
| K20 | Arazi araçları bedelsiz |

## 3. Kurallar ve akışlar

### 3.1 Yükseklik seviyeleri

| Seviye | Dünya yüksekliği | Anlam | Yürünür | Nesne konur |
|---|---|---|---|---|
| -1 | -8 birim (taban); su yüzeyi -4 birim | su | hayır (köprü/iskele üstünden evet) | yalnızca `placementRule: "water"` ve kıyı kurallı (`shore: true`) su hücreleri |
| 0 | 0 | deniz seviyesi kara | evet | evet |
| 1 | 8 birim (0.5 m) | alçak set | evet | evet |
| 2 | 16 birim (1.0 m) | set | evet | evet |
| 3 | 24 birim (1.5 m) | tepe | evet | evet |

- Yükseklik **hücre başınadır** (teras mantığı); hücre içi eğim yalnızca rampada vardır.
- Komşu hücreler arasındaki fark serbesttir (0..4 seviye). Fark uçurum yüzü olarak çizilir.
- En yüksek uçurum: -1 ile 3 arası, 28 birim (su yüzeyinden).

### 3.2 Otomatik kenar kalıpları

Yöntem: **çeyrek hücre kalıbı.** Her hücre 4 çeyreğe bölünür (KB, KD, GB, GD). Her çeyrek, kendi hücresinden **daha alçak** olan üç komşuya bakar: iki kenar komşusu (A, B) ve aralarındaki köşe komşusu (C).

| Kalıp | A alçak | B alçak | C alçak | Çizilen parça |
|---|---|---|---|---|
| Q0 iç | hayır | hayır | hayır | düz üst yüzey |
| Q1 kenar | evet | hayır | — | A yönünde düz uçurum kenarı |
| Q1' kenar | hayır | evet | — | B yönünde düz uçurum kenarı |
| Q2 dış köşe | evet | evet | — | yuvarlak dış köşe |
| Q3 iç köşe | hayır | hayır | evet | içbükey köşe (yalnız köşe komşusu alçak) |

5 kalıp x 4 dönüş; ayrıca "alçak" komşunun türüne göre 3 **kenar profili**:

| Profil | Ne zaman | Görünüm |
|---|---|---|
| Uçurum | komşu kara ve fark >= 1 | üst kenarı 4 birim yarıçapla yuvarlatılmış dik yüz; yüz yüksekliği = fark x 8 birim |
| Kumsal | hücre yükseklik 0, komşu su, hücrenin taban boyası kum veya çakıl | suya doğru inen yumuşak eğim, köpük şeridi |
| Kıyı seti | hücre yükseklik 0 ve boya kum/çakıl değil, veya hücre yükseklik >= 1 ve komşu su | alçak dik set (yükseklik 0) ya da suya inen uçurum |

Kurallar:
- Uçurum yüzünü **yüksek hücre** sahiplenir; alçak hücre düz kalır.
- Yüz yüksekliği kenar bazında hesaplanır. Dış köşede iki kenarın farkı eşit değilse köşe parçası büyük farkı kullanır, küçük farklı kenarın alt ucuna 4 birimlik dolgu basamağı eklenir (boşluk ve çatlak oluşmaz).
- Parçalar parametriktir (`packages/geo`): tek reçete, `yükseklik` ve `profil` parametresi. Ayrı model yok.
- Uçurum yüzü rengi temadan gelir (tropik: açık kumtaşı; orman: koyu toprak/kaya).
- Alanın en dışında ve açılmamış parsel sınırında komşu "deniz" sayılır (seviye -1).
- İçerik doğrulayıcı: 5^4 = 625 çeyrek komşuluk birleşiminin tamamı için mesh üretir; delik (açık kenar), ters yüz veya dejenere üçgen hata verir.

### 3.3 Rampa

Rampa, iki komşu seviye arasında yürünebilir eğimdir. Hücre özelliğidir (`ramp`), ayrı nesne değildir.

| Kural | Değer |
|---|---|
| Kayıt | rampa hücresinin `h` değeri **alt** seviyedir; `ramp` çıkış yönüdür (N/E/S/W) |
| Geçerlilik | çıkış yönündeki komşu `h + 1` ve rampa/su değil; ters yöndeki komşu `h`, su değil, aynı yöne çıkan rampa değil |
| Fark | tam 1 seviye. 2 seviyelik çıkış için araya düz sahanlık hücresi gerekir |
| Genişlik | yan yana aynı yönlü rampalar birleşir (aralarında duvar çizilmez) |
| Eğim | 1 hücrede 8 birim: yaklaşık 27 derece |
| Su | -1 ile 0 arasında rampa olmaz; suya iniş kumsal profiliyle görseldir, yürünmez |
| Üstüne konabilen | yalnızca katman 0 yol kaplaması ve serpme; diğer her şey `TERRAIN_SLOPE` |
| Yan yüzler | rampanın açık yanları otomatik üçgen yüzle kapanır |

Rampa aracı: oyuncu alt hücreden üst hücreye doğru kısa sürükleme yapar; yön sürüklemeden alınır. Geçersiz yerde hayalet kırmızı, "fark 1 değil" piktogramı (iki basamak + çarpı işareti yerine kırılmış merdiven şekli).

### 3.4 Boya katmanları

İki katman, hücre başına:

| Katman | Rol | Hücrede | 1.0 boyaları |
|---|---|---|---|
| Taban (`base`) | zeminin kendisi; her hücrede zorunlu | 1 | çim, kuru çim, kum, toprak, kaya zemin, çakıl, yosun, kar (8) |
| Üst (`over`) | tabanın üstüne serilen ince katman; isteğe bağlı | 0 veya 1 | patika (toprak yol), çiçekli örtü, yaprak örtüsü, taş serpinti (4) |

- Boya kimlikleri: `paint.base.grass`, `paint.over.path` biçimindedir.
- Tüm 12 boya boya aracı açıldığında (AS 9) birlikte açıktır; boya ilerlemeye kilitlenmez (K20). Temalar yeni **görünüm** verir, yeni kimlik gerekmez.
- Su hücresinde (`h = -1`) taban boyası su tabanının rengidir (kum/çakıl/kaya); üst boya yok.
- Uçurum yüzü boyanmaz; rengi temadan gelir.

**Geçişler (otomatik):**
- Taban boyaları arasında **öncelik sırası** vardır (yüksekten düşüğe): kar, yosun, çim, kuru çim, toprak, çakıl, kum, kaya zemin. Yüksek öncelikli boya, komşu düşük öncelikli hücrenin kenarına 4 birim taşar.
- Geçiş, köşe tabanlıdır: her köşe noktası 4 komşu hücrenin boyasına bakar, çeyrek kalıplarının aynısı (iç, kenar, dış köşe, iç köşe) yumuşak kenarlı maskeyle uygulanır.
- Üst boya kendi maskesiyle tabanın üstüne çizilir; patika komşu patikayla birleşir (4 komşu bit maskesi, 16 durum -> 6 şekil: tekil, uç, düz, köşe, T, artı), kenarları yuvarlaktır.
- Farklı yükseklikteki hücreler arasında boya taşmaz (uçurum keser).
- Gerçekleme: chunk arazi mesh'inde hücre 2x2 alt bölünür; köşe renkleri palet atlasından; geçiş maskesi köşe ağırlığıdır. Doku kullanılmaz.

**Boyanın oyun etkisi:**
- Yalnızca iki etki vardır: (1) kıyı profili seçimi (kum/çakıl -> kumsal), (2) yol bulmada tercih (patika ve yol kaplaması maliyeti 0.6; diğerleri 1.0). Hız, üretim, puan etkisi yoktur.
- Adım sesi boyaya göre değişir (`docs/34`).

### 3.5 Su

| Kural | Değer |
|---|---|
| Tanım | `h = -1` olan hücre; ayrıca alan dışı ve açılmamış parseller deniz sayılır |
| Yüzey | tek düzlem, -4 birim; ada içi gölet ve deniz aynı düzlemdedir (tek çizim çağrısı) |
| Taban | -8 birim; taban boyası görünür (sığ su saydamlığı) |
| Derinlik | tek seviye; derin su yok |
| Akış | yok; dalga ve köpük yalnızca görsel (vertex shader) |
| Kıyı geçişi | 3.2 profilleri; köpük şeridi su tarafındaki hücre kenarına çizilir |
| Su fırçası | KT2 Pınar projesiyle açılır (`docs/09`): yükseklik 0 hücreyi -1 yapar ve tersi |
| Alçaltma yolu | yükseklik aracı 0'ın altına inmez; suya çevirmek ayrı araçtır (kazayla göl açılmasın) |
| En küçük su | 1 hücre (birikinti) serbest |
| Üstü | köprü ve iskele nesneleri su hücresinde yürünebilir yüzey sağlar (`docs/16` 3.6) |
| Tema | su tonu temadan; kış görünümünde buz **görünümü** olabilir, yürünebilirlik değişmez |

Su fırçası açılmadan önce ada içi su yalnızca parsel şablonlarından gelir (gölet, koy).

### 3.6 Arazi araçları

| Araç | Açılma | Fırça boyutları | Bir darbe ne yapar |
|---|---|---|---|
| Boya | AS 9 | 1, 3x3, 5x5 (köşeleri yuvarlatılmış) | seçili boyayı uygular; taban ve üst ayrı sekme |
| Boya silgisi | AS 9 | aynı | üst boyayı kaldırır |
| Yükselt / Alçalt | AS 14 | 1, 3x3, 5x5 | darbedeki her hücreyi **en çok 1 seviye** değiştirir (aynı darbede hücre iki kez değişmez) |
| Düzle | AS 14 | 3x3, 5x5 | darbenin ilk hücresinin seviyesine eşitler |
| Rampa | AS 14 | tek hücre, sürükle yönü | 3.3 |
| Su fırçası | KT2 | 1, 3x3 | 0 <-> -1 |
| Damlalık | AS 9 | tek hücre | hücrenin boya ve yüksekliğini seçer |

- Araştırmayla gelen ek seçenekler (yol, köprü, kıyı ve istinat duvarı dekor aileleri, 7x7 fırça, 1.1 yeni üst boyalar) `docs/65` Arazi dalındadır; yukarıdaki AS ve KT2 kapıları değişmez (K20).
- Araç modunda tek parmak sürükleme fırçadır; kamera iki parmakladır. Mod göstergesi her zaman görünür, çıkış düğmesi sabittir (`docs/19` araç modu kuralı).
- Önizleme: parmak altındaki etkilenen hücreler ışıklı kontur; geçersizler kırmızı taralı ve neden piktogramı.
- Darbe bitince tek bileşik komut: `island.terrain.stroke`.
- Bir darbe en çok 256 hücre değiştirir; aşan kısım uygulanmaz ve fırça titreşimle durur.
- Arazi araçlarının Detay Puanı maliyeti yoktur.

### 3.7 Yürünebilirlik

`navGrid` hücre başına türetilir:

| Koşul | Yürünür |
|---|---|
| `h >= 0`, hücrede yürümeyi engelleyen çarpışma yok | evet |
| `h = -1`, üstünde köprü/iskele yürüme yüzeyi var | evet (yüzey yüksekliği 0) |
| `h = -1`, yüzey yok | hayır |
| Bina arsası (kapı önü hariç) | hayır |
| Katı veya doğrusal (hücre tipli duvar) nesne hücresi | hayır |
| Dekor/ufak/bitki/zemin/asılı sınıfı | evet (dekorun çarpışması hücrenin %60'ından fazlasını kaplıyorsa hayır) |

Komşu hücreye geçiş:

| Durum | Geçiş |
|---|---|
| İki hücre aynı yükseklikte, arada kenar nesnesi (çit/duvar) yok | evet |
| Arada kenar nesnesi var | hayır (kapı parçası açıksa evet) |
| Yükseklik farkı 1 ve alçak hücre o yöne çıkan rampa | evet |
| Rampa hücresine yandan giriş | hayır |
| Yükseklik farkı var, rampa yok | hayır |
| Çapraz geçiş | yalnızca iki dik komşu da geçilebiliyorsa (köşe kesme yok) |

- Yol bulma maliyeti: düz 1.0, patika/yol 0.6, rampa 1.4.
- `navGrid` yalnızca kirli bölgede yeniden hesaplanır; erişim bileşenleri (bağlı yürünebilir kümeler) birleşik-küme yapısıyla tutulur.
- Oyuncu karakteri ve sakinler aynı ızgarayı kullanır (`docs/20`).

### 3.8 Nesnelerle ilişki

- Katman 2 nesnesi, ayak izindeki tüm hücreler **aynı yükseklikte** ve rampasız ise konabilir. Bina için ek olarak kapı önü hücresi aynı yükseklikte olmalıdır.
- LIMITED/küçük dekor için istisna: tek hücrelik ayak izi her yükseklikte geçerlidir (zaten tek hücre).
- Nesnenin dünya `y` değeri ayak izi hücresinin yüksekliğinden türetilir; kayıtta ayrıca tutulmaz (yükseklik tutamacıyla verilen ek ofset tutulur).
- Arazi düzenlenirken ayak izinin **tamamı** aynı darbede aynı yönde değişiyorsa nesne arazide kalır ve onunla birlikte yükselir/alçalır. Kısmi değişiklik reddedilir (3.9 T3).
- Kenar nesnesi (çit), iki yanındaki hücrelerden yüksek olanın kenarına oturur.

### 3.9 Geçersiz durumlar

Arazi komutu için doğrulayıcı: `validateTerrain(state, stroke) -> {cells[{status, reason, fix}]}`. Geçersiz hücreler darbeden **çıkarılır**; kalanlar uygulanır. Hiç geçerli hücre yoksa komut oluşmaz.

| Kod | Durum | Neden | Görsel | Tek dokunuş düzeltme |
|---|---|---|---|---|
| T1 `TERRAIN_OUTSIDE` | hücre açık parselde değil | sınır | kırmızı; ada kenarı + sis piktogramı | yok |
| T2 `TERRAIN_UNDER_BUILDING` | bina arsası veya kapı önü | bina düz zemin ister | kırmızı; bina silüeti + zemin çizgisi | "binayı taşı" (taşıma hayaleti) |
| T3 `TERRAIN_SPLITS_OBJECT` | nesne ayak izinin yalnız bir kısmı değişiyor | nesne eğri zeminde kalır | kırmızı; ikiye bölünen blok | "fırçayı ayak izine genişlet" |
| T4 `TERRAIN_WATER_UNDER_OBJECT` | suya çevrilecek hücrede katman 0–2 nesnesi | nesne suya düşemez | kırmızı; suya batan blok | "nesneyi sakla" |
| T5 `TERRAIN_RANGE` | seviye 3'ün üstü veya yükseklik aracıyla 0'ın altı | sınır | sarı; tavan çizgisi piktogramı | yok (darbe o hücrede etkisiz) |
| T6 `TERRAIN_BLOCKS_ACCESS` | bir bina kapısı veya etkileşim noktası Varış Noktası'ndan erişilemez olur | erişim kuralı | kırmızı; kapıya gidemeyen figür | "rampa ekle" (en kısa geçerli rampa önerisi) |
| T7 `TERRAIN_ARRIVAL` | Varış Noktası hücresi veya onu kıyı olmaktan çıkaran düzenleme | çapa korunur | kırmızı; kayık direği piktogramı | "Varış Noktası'nı taşı" |
| T8 `TERRAIN_SHORE_BUILDING` | kıyı binasının kara/su hücre şartı bozulur | kıyı kuralı | kırmızı; iskele + dalga | "binayı taşı" |
| T9 `TERRAIN_BRIDGE_END` | köprü/iskele ucunun bastığı kara hücresi su olur veya yüksekliği değişir | köprü destek ister | kırmızı; kopuk köprü | "köprüyü sakla" |
| T10 `TERRAIN_SLOPE` | rampa hücresine nesne koyma (yerleştirme tarafı) | eğimde nesne olmaz | kırmızı; kayan blok | "en yakın düz hücreye kaydır" |
| T11 `RAMP_INVALID` | rampa şartı sağlanmıyor (3.3) | fark 1 değil veya komşu uygunsuz | kırmızı; kırık merdiven | "sahanlık ekle" (mümkünse) |

**Sonuç olarak değişen (reddedilmeyen) durumlar:**
- Bir düzenleme mevcut bir rampayı geçersiz kılıyorsa: rampa **aynı komutta** kaldırılır; önizlemede rampa soluk ve üstü çizili görünür. Rampa kaldırmak T6'ya yol açıyorsa darbe o hücrede reddedilir.
- Düzenlenen hücrede karakter, sakin veya hayvan varsa: komuttan sonra en yakın yürünebilir hücreye yürütülür (ışınlanmaz; 1 sn'lik adım animasyonu).
- Serpme katmanı suya çevrilen hücrede gizlenir, veri silinmez; hücre yeniden kara olursa geri gelir.
- Üst boya suya çevrilen hücrede silinir (komutun parçası, undo ile geri gelir).

**Yerleştirme tarafındaki "düzle" önerisi (plan 3.1):** bina/nesne ayak izi düz değilse doğrulayıcı INTERSECTING yerine `fixes: [flatten]` döner. Düzeltme, ayak izi ve kapı önünü ayak izindeki **çoğunluk** seviyesine (eşitlikte alçak olana) getirir; yükseklik aracı henüz açılmamış olsa da bu düzeltme kullanılabilir. Düzeltmenin kendisi arazi doğrulayıcıdan geçer; geçemezse öneri gösterilmez.

### 3.10 Render ve bütçe (özet; ayrıntı `docs/37`)

- Chunk başına 1 arazi mesh'i (üst yüzey + uçurum + kıyı) ve ortak su düzlemi.
- Chunk arazi üçgen hedefi: <= 1.500 (LOD0), <= 300 (LOD1), genel bakışta chunk pişmiş mesh'ine dahil.
- Arazi düzenleme yalnızca değişen chunk'ı ve sınırdaysa komşusunu kirletir; yeniden kurulum worker'da, tek karede en çok 1 chunk değişimi.
- Fırça önizlemesi mesh'i yeniden kurmaz; ayrı ince kaplama çizer.

## 4. Veri

Hücre 16 bit:

| Bit | Alan | Aralık |
|---|---|---|
| 0–2 | `h + 1` | 0..4 |
| 3–5 | `ramp` | 0 yok, 1 N, 2 E, 3 S, 4 W |
| 6–9 | `base` | 0..15 |
| 10–13 | `over` | 0 yok, 1..15 |
| 14–15 | ayrılmış | 0 |

Chunk = 64 hücre = 128 bayt ham; kayıtta RLE + deflate. 36 chunk en kötü 4,6 KB.

```json
{
  "terrain": {
    "encoding": "u16-rle",
    "paintTable": ["paint.base.grass", "paint.base.drygrass", "paint.base.sand", "paint.base.soil", "paint.base.rock", "paint.base.gravel", "paint.base.moss", "paint.base.snow"],
    "overTable": [null, "paint.over.path", "paint.over.flowers", "paint.over.leaves", "paint.over.pebbles"],
    "chunks": { "0,0": "<base64>" }
  }
}
```

- `paintTable` kayıtta tutulur; indeks -> kimlik eşlemesi sürümden bağımsız kalır (yeni boya eklemek eski kayıtları bozmaz).
- Komut: `island.terrain.stroke { tool, param, cells: <rle>, removedRamps: [...], movedActors: [...] }`. Undo için önceki hücre değerleri komutla saklanır.
- Boya içerik tanımı: `{ id, layer, priority, walkCost, shoreProfile, footstep, nameKey, iconRecipe }`; tema tanımı: `{ themeId, paintSkins: { paintId: paletteIndex[] }, cliffSkin, waterTint }`.

## 5. Hata durumları

| Hata | Neden | Önleme | Tespit | Kurtarma |
|---|---|---|---|---|
| Geçersiz hücre değeri | bozuk kayıt (h aralık dışı, bilinmeyen boya indeksi) | bit alanı sınırlı; şema | yükleme denetimi | h 0'a, boya çime çekilir; chunk işaretlenir, tanılama kaydı |
| Geçersiz rampa yüklendi | kural değişikliği, bozuk kayıt | komut denetimi | yükleme taraması | rampa kaldırılır; erişim bozuluyorsa 08'deki "yol yok" akışı |
| Nesne eğri zeminde | eski sürüm kaydı | 3.8 | yükleme taraması | nesne ayak izi otomatik düzlenir; düzlenemiyorsa nesne saklanır |
| Kenar kalıbı eksik | kalıp üretim hatası | 625 birleşim CI testi | mesh üretiminde delik denetimi | düz dolgu parça ile kapatılır, hata kaydı |
| Chunk yeniden kurulumu takılması | büyük darbe, çok chunk | darbe 256 hücre; kare başına 1 chunk | kare süresi izleme | kurulum sıraya alınır; eski mesh görünür kalır |
| Su altında kalan nesne | içe aktarılan kayıt | T4 | yükleme | nesne saklanır, bilgi satırı |
| Erişim kopukluğu | içe aktarılan/eski kayıt | T6 | yükleme erişim taraması | bina çalışır; "yol yok" piktogramı + öneri |
| Boya tablosunda bilinmeyen kimlik | içerik kaldırıldı | kimlikler silinmez (deprecated + remap) | yükleme | remap; yoksa çim |
| Worker çökmesi | bellek baskısı | iş parçası küçük tutulur | zaman aşımı | ana iş parçacığında düşük öncelikli yeniden kurulum |

## 6. Test ve kabul ölçütleri

- Kalıp kapsaması: 625 çeyrek komşuluk x 3 profil -> kapalı mesh, ters yüz yok, dejenere üçgen yok.
- Özellik tabanlı: rastgele darbe dizileri -> hiçbir katman 2 nesnesi eğri zeminde değil; tüm rampalar geçerli; Varış Noktası kıyıda; her bina kapısı erişilebilir; undo(do) = kimlik.
- Rampa tablosu: 4 yön x komşu yükseklik birleşimleri için beklenen geçerlilik.
- Yürünebilirlik: altın haritalarda yol bulma sonucu sabit; köşe kesme yok; rampaya yandan giriş yok.
- Boya geçişi: 8 taban boyasının her ikilisi için görsel regresyon karesi; öncelik sırası tutarlı.
- Performans: 5x5 fırçayla sürekli boyama min cihazda 30 fps; tek chunk yeniden kurulumu worker'da <= 12 ms.
- Kayıt: arazi -> kaydet -> yükle bayt-eşit; 36 chunk <= 5 KB.
- Geçersiz durumlar: T1–T11 her biri için birim testi + görsel durum karesi.
- Metinsiz derleme: çocuk testinde boya aracı yardımsız kullanılır; geçersiz darbe nedeni piktogramdan anlaşılır.
- Tema: aynı arazi iki temada aynı hücre verisiyle, yalnızca görünüm farkıyla çizilir.

## 7. Bağımlılıklar

`docs/08` (koordinat, parsel, Varış Noktası, tema), `docs/09` (şablon arazisi, KT2), `docs/10` (bina arsası, kıyı binaları), `docs/15` (yerleştirme doğrulayıcı, `fixes`), `docs/16` (yol kaplaması, köprü, serpme), `docs/19` (araç modu jestleri), `docs/20` (yol bulma), `docs/34` (adım sesleri), `docs/35` (palet, tema görünümleri), `docs/37` (chunk bütçesi), `docs/47` (şema).

## 8. Yeni sabitler (öneri)

| Sabit | Değer | Not |
|---|---|---|
| Yükseklik adımı | 8 birim (0.5 m) | karakter 1.2 m; 1 seviye diz üstü set |
| Su yüzeyi / taban | -4 / -8 birim | |
| Uçurum üst kenar yarıçapı | 4 birim | sanat yönü pah kuralı |
| Kenar kalıpları | 5 çeyrek kalıbı x 4 dönüş x 3 profil | |
| Rampa farkı | tam 1 seviye; eğim yaklaşık 27 derece | |
| Boyalar | 8 taban + 4 üst | 4 bit alanlar 16'ya kadar büyür |
| Taban öncelik sırası | kar, yosun, çim, kuru çim, toprak, çakıl, kum, kaya zemin | |
| Boya taşması | 4 birim | |
| Yol bulma maliyetleri | düz 1.0, patika/yol 0.6, rampa 1.4 | |
| Dekor yürüme eşiği | çarpışma hücrenin %60'ından fazlaysa yürünmez | |
| Boya aracı | AS 9 | plan eğrisi "3 saat" |
| Yükseklik, düzle, rampa | AS 14 | plan 12 |
| Su fırçası | KT2 (toplam 14. parsel, AS 16) | |
| Fırça boyutları | 1, 3x3, 5x5 | |
| Darbe sınırı | 256 hücre | |
| Arazi üçgen bütçesi | chunk başına 1.500 (LOD0), 300 (LOD1) | performans testiyle doğrulanır |
| Düzle önerisi seviyesi | ayak izindeki çoğunluk, eşitlikte alçak | |
