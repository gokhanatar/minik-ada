# 48 — İçerik Hattı

> Kapsam: 1.0 = geometri kiti (`packages/geo`), reçete biçimi, `pnpm content:build` hattının 6 adımı, otomatik türetme (çarpışma, ayak izi, soket, LOD, küçük resim, ikon), doğrulayıcı, manifest, Geo Studio; tüm paketler uygulamanın içinde. 1.1–1.2 = yeni paketler mağaza güncellemesiyle; hat değişmez. Çevrim içi (1.5+) = aynı manifest ve paketler CDN'den fark olarak iner (`RemoteContentService`). 2.0 = biyom paketleri, topluluk tasarımcı paketleri için dış reçete doğrulama.

## 1. Amaç ve ilkeler

1. **Yeni nesne = 1 tanım dosyası + 1 reçete; kod yok** (plan §8).
2. **Dünyadaki her şey geometridir (K13):** model, kıyafet, LOD, ikon koddan üretilir. Hazır kit, stok varlık, elle çizilmiş ikon yok.
3. **Belirleyici:** aynı reçete + aynı parametre + aynı kit sürümü -> bayt-eşit çıktı. Derleme makineden bağımsızdır.
4. **Türet, elle yazma:** çarpışma, ayak izi, soket, LOD, küçük resim, Detay Puanı reçeteden otomatik çıkar; elle geçersiz kılma mümkün ama istisnadır ve gerekçe ister.
5. **Doğrulayıcıdan geçmeyen içerik pakete giremez.** Uyarı yok; ya hata ya geçer.
6. **Tek materyal ailesi:** palet atlası + renk kanalları. Nesne başına doku yok.
7. **İnsan onayı yalnızca görünüşte:** sayısal her şey otomatik; "bu güzel mi" sorusu temas sayfasıyla insana sorulur.

## 2. Kararlar

| Karar | Hattaki karşılığı |
|---|---|
| K13 | `packages/geo`; reçeteler `assets/src/*.geo.ts` |
| K19 | nesne ikonu = modelin render'ı; eylem ikonu = `tools/icon-forge` şekil reçetesi; yasak karakter taraması (V-I01) |
| K8 | kit çıktısındaki türetilmiş uzay verisi (çarpışma, soket, ayak izi) tamsayı `U` birimine yuvarlanır |
| K6 | pişirme aynı kitin birleştirme ve iç yüzey ayıklama işlevlerini kullanır (çalışma zamanı) |
| K20 | temel parça ailesi `free: true`; doğrulayıcı bu ailede tarif/maliyet bulunmasını engeller (V-E01) |
| K15 | tanımlarda süre alanı yasak (V-S07) |
| K17, K18 | her tanımın `nameKey`'i `locales/tr` içinde olmalı (V-L01); metinsiz derlemede gereksiz olmalı |
| Plan §4.9 | kimlik kalıcılığı, `deprecated`, `remapTo`, miras mesh (§3.10) |
| Plan §8 | hat adımları, üçgen bütçeleri, MVP içerik hedefi |

## 3. Kurallar ve akışlar

### 3.1 Hattın genel akışı

```
content/defs/**/<id>.json  --+
assets/src/<recipe>.geo.ts --+--> [1 ÜRET] --> [2 TÜRET] --> [3 SIKIŞTIR] --> [4 KÜÇÜK RESİM/İKON]
locales/*/content.json -----+                                                        |
                                                  [6 PAKETLE] <-- [5 DOĞRULA] <------+
                                                       |
                                  dist/content/<pack>/{defs.mpk, meshes.bin, atlas_*.ktx2, thumbs_*.ktx2}
                                  dist/content/manifest.json
```

| Adım | Girdi | Çıktı | Artımlı önbellek anahtarı |
|---|---|---|---|
| 1 Üret | reçete + parametre seti + kit sürümü | LOD0, LOD1, imposter, gölge vekili (ham tampon) | özet(reçete kaynağı, parametreler, kit sürümü) |
| 2 Türet | LOD0 + reçete işaretleri | `spatial` önerisi: ayak izi, çarpışma, görsel sınır, yükseklik, soketler, `cost` | adım 1 özeti |
| 3 Sıkıştır | tamponlar | meshopt sıkıştırılmış ikili paket; palet ve küçük resim atlasları KTX2 | tampon özeti |
| 4 Küçük resim / ikon | LOD0 + sabit sahne | 256 px küçük resim, atlas; eylem ikonları SVG + atlas | adım 1 özeti + sahne sürümü |
| 5 Doğrula | tanımlar + türetilenler + dil paketleri | hata raporu (boş olmalı) | — (her zaman çalışır) |
| 6 Paketle | geçerli her şey | paket dosyaları + `manifest.json` | — |

`pnpm content:build` tüm adımları; `pnpm content:build --only <id>` tek nesneyi (Geo Studio bunu çağırır); `pnpm content:check` yalnızca adım 5'i çalıştırır. Hedef: soğuk tam derleme <= `CONTENT_BUILD_COLD_MIN`, tek nesne artımlı <= `CONTENT_BUILD_INCR_S`.

### 3.2 Geometri kiti API taslağı (`packages/geo`)

Saf TypeScript, belirleyici, bağımlılıksız. Tüm açı ve ölçü girdileri kit içinde kayan nokta olabilir; **kitten dışarı çıkan uzay meta verisi** tamsayı `U`'ya yuvarlanır. Birim: 1,0 = 1 m = 16 U.

Temel tipler:

```ts
interface Mesh { positions: Float32Array; normals: Float32Array; uvs: Float32Array; indices: Uint32Array;
                 groups: MeshGroup[]; marks: Mark[]; }
interface MeshGroup { start: number; count: number; channel: 0 | 1 | 2 | 3; rigid?: string; moving?: boolean; }
                 // channel 0 = sabit palet rengi, 1..3 = oyuncu boyanabilir kanal
interface Mark { kind: "socket" | "interaction" | "surface" | "door" | "collision" | "light" | "anchor";
                 id: string; pos: Vec3; normal?: Vec3; yaw?: number; data?: Record<string, number | string>; }
interface Profile { points: Vec2[]; closed: boolean; }              // 2B eğri (torna/süpürme/ekstrüzyon girdisi)
interface Path { points: Vec3[]; frames?: "auto" | "fixedUp"; }     // 3B yol
interface BuildCtx { detail: 0 | 1 | 2;     // 0 = LOD0 (tam), 1 = LOD1, 2 = imposter/gölge vekili
                     params: Record<string, number>; seed: number; bevel: number; palette: PaletteRef; }
```

İlkel şekiller:

| İşlev | İmza (taslak) | Not |
|---|---|---|
| `roundedBox` | `(size: Vec3, radius: number, opts?) -> Mesh` | her kenarda pah; `radius >= BEVEL_MIN` zorunlu |
| `capsule` | `(radius, height, opts?) -> Mesh` | uzuv, direk |
| `cylinder` | `(rTop, rBottom, height, opts?) -> Mesh` | koni ve kesik koni dahil; kenarları pahlı |
| `sphere` | `(radius, opts?) -> Mesh` | |
| `superellipsoid` | `(radii: Vec3, e1, e2, opts?) -> Mesh` | kafa, "tombul" gövdeler |
| `wedge` | `(size: Vec3, slope, opts?) -> Mesh` | kama, çatı parçası |
| `arch` | `(span, rise, thickness, depth, opts?) -> Mesh` | kemer |
| `torus` | `(R, r, arcDeg?, opts?) -> Mesh` | halka, kulp |
| `plate` | `(outline: Profile, thickness, opts?) -> Mesh` | panel, halı, yaprak |

Üretken işlemler:

| İşlev | İmza (taslak) | Not |
|---|---|---|
| `lathe` (torna) | `(profile: Profile, opts: { segments?, arcDeg?, capStart?, capEnd? }) -> Mesh` | profil y ekseni etrafında döner; vazo, fener gövdesi, mantar |
| `sweep` (süpürme) | `(section: Profile, path: Path, opts: { scaleAlong?: Curve, twistDeg?, caps? }) -> Mesh` | çit teli, kulp, çanta askısı, boru |
| `extrude` | `(outline: Profile, depth, opts: { bevel?, taper? }) -> Mesh` | tabela, harf benzeri şekil yok (K19), kesit parçalar |
| `offsetShell` (ofset kabuk) | `(base: Surface, thickness, region: RegionMask, cut: CutCurves) -> Mesh` | giysi kabuğu; beden vekili yüzeyinden dışa öteleme; yaka/kol/etek eğrileriyle kırpma |
| `bevel` (pah) | `(mesh, radius, opts: { segments? }) -> Mesh` | ilkel şekillerde yerleşik; bileşikte keskin kalan kenarlara uygulanır |
| `clip` | `(mesh, plane | volume) -> Mesh` | boolean yerine kırpma (saçın şapka iç yüzeyiyle kırpılması) |
| `compose` | `(...parts: Placed[]) -> Mesh` | birleştirme; boolean yok, parçalar üst üste biner, iç yüzey ayıklama ayrı adım |
| `cullInterior` | `(mesh) -> Mesh` | tamamen kapalı kalan yüzeyleri ayıklar (pişirmede de kullanılır) |
| `array` / `radial` / `alongPath` | `(mesh, n, step | path) -> Mesh` | çit dikmeleri, basamaklar, çarklar |
| `mirror` | `(mesh, axis) -> Mesh` | |
| `deform.bend` / `taper` / `twist` | `(mesh, amount, axis) -> Mesh` | şekil tutamaçlarının karşılığı |
| `asym` | `(mesh, amount, seed) -> Mesh` | hafif asimetri (kil oyuncak hissi); genlik üst sınırlı, tohumlu |

Boyama ve işaretleme:

| İşlev | İmza (taslak) | Not |
|---|---|---|
| `paint` | `(mesh, colorRef: PaletteRef | ChannelRef) -> Mesh` | UV'yi palet atlasındaki hücreye atar; kanal 1–3 ise çalışma zamanında tonlanır |
| `pattern` | `(mesh, slot) -> Mesh` | desen UV kümesi (parametrik desenler için ikinci UV) |
| `markSocket` | `(mesh, id, type, pos, normal) -> Mesh` | elle işaret; otomatik çıkarımı bastırır/tamamlar |
| `markInteraction` | `(mesh, id, kind, pos, yaw, animKey) -> Mesh` | oturma/kullanma noktası |
| `markSurface` | `(mesh, aabb) -> Mesh` | üstüne nesne konabilir yüzey |
| `markDoor` / `markLight` / `markAnchor` | — | bina kapısı, ışık kaynağı, karakter bağlantı çerçevesi |
| `markCollision` | `(mesh, boxes[]) -> Mesh` | otomatik çarpışmayı geçersiz kılar |
| `movingGroup` | `(mesh, id, pivot, axis) -> Mesh` | Canlandır için ayrı tutulan hareketli alt parça |

Yardımcılar: `profile.line/arc/bezier/round`, `path.line/arc/spline`, `curve.ease`, `weld`, `recomputeNormals(smoothDeg)`, `triCount`, `bounds`, `hash`.

Kit kuralları:

| Kural | Açıklama |
|---|---|
| Belirleyicilik | `Math.random`, saat, ortam sorgusu yasak; rastgelelik yalnızca `ctx.seed`'den |
| Pivot | her reçetenin çıktısı taban merkezinde (y = 0 taban, x/z merkez); kit `normalizePivot` ile zorlar |
| Ölçek | 1 hücre = 1 m; nesneler %15 "tombul" oran tablosuna göre (docs/35) |
| Boolean yok | CSG yerine kompozisyon + kırpma + iç yüzey ayıklama (sağlamlık ve hız) |
| Pah zorunlu | ilkel şekiller pahsız üretilemez; `radius < BEVEL_MIN` hata |
| Ayrıntı | her ilkel şekil `ctx.detail`'e göre dilim sayısını kendisi seçer; reçete dilim sayısı **yazmaz** |
| Sarım ve normal | saat yönü tersine sarım, dışa normal; kit her çıktıda doğrular |
| Bağımsızlık | kit Babylon tipi bilmez; çıktı düz tampon. Çalışma zamanında pişirme, şekil tutamacı ve karakter giydirme aynı kiti kullanır |

Karakter uzantıları (ayrıntı docs/12): `bodyProxy(measures) -> Surface + Skeleton + AnchorFrames`, `offsetShell` (yukarıda), `transferWeights(shell, proxy)`, `fitToAnchors(part, frames, contact)`, `compressUnder(hair, hatInner)`.

### 3.3 Reçete dosya biçimi

Dosya: `assets/src/<recipeId>.geo.ts`. Reçete kimliği tanım kimliğiyle aynı ya da aile adıdır (`deco.garden.bench` -> `_01.._12` varyantları aynı reçeteyi farklı `params` ile kullanır).

```ts
// assets/src/deco.garden.bench.geo.ts  (taslak)
export default defineRecipe({
  id: "deco.garden.bench",
  kitVer: 1,
  sizeClass: "small",                    // üçgen bütçesi sınıfı
  material: "wood",
  params: {                              // her parametre: tamsayı adımlı aralık
    lengthU:  { min: 24, max: 64, step: 8, default: 32 },   // U
    legs:     { min: 2,  max: 3,  step: 1, default: 2 },
    backrest: { min: 0,  max: 1,  step: 1, default: 1 },
    round:    { min: 1,  max: 4,  step: 1, default: 2 }
  },
  channels: [ { name: "body", default: "wood_mid" }, { name: "accent", default: "cream" } ],
  handles: ["lengthU"],                   // oyuncuya şekil tutamacı olarak açılan parametreler
  build(g, p, ctx) {
    const seat = g.paint(g.roundedBox([p.lengthU / 16, 0.12, 0.7], p.round / 16), ctx.ch(1));
    const legs = g.array(g.paint(g.capsule(0.06, 0.4), ctx.ch(2)), p.legs, /* ... */);
    const back = p.backrest ? g.paint(g.roundedBox([p.lengthU / 16, 0.5, 0.1], p.round / 16), ctx.ch(1)) : null;
    let m = g.compose(seat.at([0, 0.4, 0]), legs, back?.at([0, 0.75, 0.3]));
    m = g.markInteraction(m, "seat_l", "sit", [-0.5, 0.5, 0], 180, "sit_bench");
    m = g.markInteraction(m, "seat_r", "sit", [ 0.5, 0.5, 0], 180, "sit_bench");
    return m;
  },
  overrides: { /* isteğe bağlı: collision, footprint, sockets; her biri "reason" ister */ }
});
```

Biçim kuralları:

| Alan | Zorunlu | Kural |
|---|---|---|
| `id` | evet | dosya adıyla aynı; tanımdaki `geo.recipe` buna bakar |
| `kitVer` | evet | kitin ana sürümü; kit kırıcı değişirse eski reçeteler eski kit davranışıyla derlenir ya da taşınır |
| `sizeClass` | evet | `small` <= 300, `medium` <= 800, `large` <= 2.000, `building` <= 6.000 üçgen (LOD0) |
| `params` | hayır | hepsi tamsayı adımlı; `default` aralık içinde ve adım üzerinde |
| `channels` | evet | 0..3 boyanabilir kanal; tanımdaki `colorChannels` ile eşit olmalı |
| `handles` | hayır | `params` alt kümesi; tanımdaki `handles[]` ile bire bir |
| `build` | evet | saf; `ctx.detail` her değeri için geçerli mesh döndürmeli |
| `overrides` | hayır | her geçersiz kılma `reason` metni taşır; rapor edilir |
| `lod` | hayır | `{ lod1Ratio?, imposter?: "auto" \| "none" }` |
| `anim` | hayır | ortam animasyonu parametreleri (sallanma genliği, köşe ağırlığı) |

Yasaklar: reçetede dosya okuma, ağ, global durum, içerik kimliği dizisi (başka tanıma atıf tanım JSON'unda yapılır), kullanıcıya görünen metin.

Bina reçeteleri `stage` (seviye) ve `spec` parametresi alır; her `stage` için silüet **farklı** olmalıdır (V-B03 silüet farkı ölçer).

### 3.4 Otomatik collision / footprint / soket çıkarımı (adım 2)

Girdi: LOD0 mesh + işaretler. Çıktı tamsayı `U`. Tanım JSON'unda `spatial` elle yazılmışsa derleyici **fark raporu** üretir; fark eşik üstündeyse ve `overrides.reason` yoksa hata (V-P02).

Görsel sınır ve yükseklik:

| Çıktı | Yöntem |
|---|---|
| `visualBounds` | köşe noktalarının AABB'si; min aşağı, max yukarı `U`'ya yuvarlanır; ortam animasyonu genliği eklenir |
| `height` | `visualBounds.size.y` |

Çarpışma (1–4 kutu):

| Adım | İş |
|---|---|
| 1 | Mesh 2 U çözünürlükte voksellenir (dolu/boş) |
| 2 | Tek AABB denenir; "boşluk oranı" (kutu hacmi içindeki boş voksel) <= `COLL_EMPTY_MAX` ise tamam |
| 3 | Değilse en büyük boşluğu veren eksen-düzleminde bölünür; her parça için 2. adım; en çok 4 kutu |
| 4 | 4 kutuda da oran tutmuyorsa: en iyi 4 kutu alınır, raporda "kaba çarpışma" bilgisi (hata değil) |
| 5 | Çarpışma kutuları görsel sınırdan `COLL_INSET_U` içeri çekilir (pahlar ve tombul kenarlar dokununca "çarpışıyor" hissi vermesin) |
| 6 | `rotation.step < 90` olan tanımlarda kutu OBB olarak saklanır (yaw ile döner); 90 adımlılarda AABB |
| 7 | `overlapClass: "flat"` (halı, yol) için yükseklik 1 U'ya sabitlenir |

Ayak izi:

| Adım | İş |
|---|---|
| 1 | Çarpışma kutularının xz izdüşümü alınır |
| 2 | 16 U hücre ızgarasına oturtulur; bir hücrenin >= `FOOTPRINT_CELL_FILL` oranı doluysa hücre doludur |
| 3 | `w`, `d` = dolu hücrelerin sınırlayıcı dikdörtgeni; dikdörtgen tam dolu değilse `mask` yazılır (L biçimli bina) |
| 4 | Hiç hücre dolmuyorsa (çok küçük nesne) `w = d = 1` ve `placementRule` "free" ya da "surface" değilse hata |
| 5 | Pivot hücre merkezine (tek boyut) ya da hücre kenarına (çift boyut) hizalanır; derleyici pivotu buna göre doğrular |

Soket:

| Kaynak | Yöntem |
|---|---|
| Düz yüz soketi (`flat`) | normal yönü eksene +/- 1 derece içinde ve alanı >= `SOCKET_FACE_MIN_U2` olan eş düzlemli yüzey kümeleri bulunur; her küme için merkezde bir soket. Yüz `2x` hücreden büyükse 16 U aralıkla ızgara soketleri (en çok `SOCKETS_MAX`) |
| Kenar soketi (`edge`) | panel/plaka sınıfı ilkel şekillerde uzun kenar orta noktaları |
| Direk/delik (`post`/`hole`) | `capsule`/`cylinder` uçları; reçete `markSocket` ile cinsiyet verir |
| Menteşe, ray, askı | yalnızca elle `markSocket` |
| Filtre | başka geometriyle kapalı kalan (erişilemeyen) soketler atılır; birbirine `SOCKET_MERGE_U` içinde olanlar birleştirilir |
| Ölçekle | `FREE` parçalarda soket konumu çalışma zamanında ölçekle yeniden hesaplanır (docs/47 §3.6); ızgara soketleri ölçek sonrası yeniden üretilir |

Diğer türetilenler: `cost` (Detay Puanı) = `ceil((triLOD0 / COST_TRI_UNIT) + drawWeight)`; hareketli grup ve ışık ek ağırlık; `surfaces` = yukarı bakan, alanı >= 1 hücrenin çeyreği olan düz yüzler (yalnızca `sizeClass` medium ve üstü); `sizeClass` doğrulaması.

### 3.5 LOD üretimi

LOD ayrı modelleme değildir; aynı reçete `ctx.detail` ile yeniden çalışır (plan §8).

| Düzey | `detail` | Nasıl | Hedef | Kullanım |
|---|---|---|---|---|
| LOD0 | 0 | tam dilim sayısı, tam pah (2–3 dilim) | sınıf bütçesi | yakın chunk |
| LOD1 | 1 | dilim sayısı yarıya, pah tek dilim, `LOD_DROP_U` altındaki alt parçalar (düğme, tutamak) üretilmez | LOD0'ın <= %35'i | orta mesafe; chunk birleşik mesh |
| Vekil | 2 | çarpışma kutularından yuvarlatılmış kaba hacim, tek kanal ortalama renk | <= 24 üçgen | gölge vekili; uzak chunk pişirme girdisi |
| Imposter | — | yalnızca bina ve `large`: 8 yönlü küçük dokulu levha, atlasa paketlenir | 2 üçgen | genel bakış |

Kurallar: LOD1 silüeti LOD0'dan ekran alanında en çok `LOD_SILHOUETTE_DIFF_PCT` sapabilir (256 px render farkı ile ölçülür, V-G06). LOD geçişi mesafeye değil ekran kapladığı alana göredir (docs/37). Oyuncu yaratımlarında LOD1 pişirme sırasında parçaların LOD1'lerinden kurulur; ayrıca basitleştirme algoritması çalıştırılmaz. Şekil tutamacı değeri değişen parça çalışma zamanında aynı reçeteyle yeniden üretilir (worker), sonuç `özet(reçete, parametre)` ile önbelleğe alınır.

### 3.6 Küçük resim ve ikon üretimi (adım 4)

Nesne küçük resimleri (`tools/thumb-baker`):

| Konu | Kural |
|---|---|
| Sahne | başsız render (Babylon, başsız Chromium); sabit tek güneş + yarımküre ortam; oyunun gündüz LUT'u; zemin yok, yalnızca yumuşak temas gölgesi lekesi |
| Kamera | yaw 45, eğim 35, FOV 25 (oyun kamerasıyla aynı his); nesne sınır küresine sığdır + %8 pay |
| Çıktı | 256 px kare, şeffaf zemin, ön çarpılmış alfa; 1024 px atlaslara paketlenir (16 hücre), KTX2 |
| Küçük boyut | 64 px ve 128 px atlaslar 256'dan indirgenir; 24/32/48 px okunabilirlik raporu |
| Renk varyantı | küçük resim **kanal maskeli** üretilir (kanal 1–3 ayrı maske katmanı); çalışma zamanında ton uygulanır. Renk başına ayrı resim üretilmez |
| Parametre varyantı | şekil tutamacı varsayılan değeriyle; oyuncunun değiştirdiği örnekler için çalışma zamanı küçük resmi (aynı kamera kuralı, 128 px, önbellek LRU) |
| Oyuncu yaratımı | bitirildiğinde çalışma zamanında 256 px; plan içi küçük resim 64x64 palet indeksli (docs/47) |
| Bina | her seviye ve uzmanlaşma için ayrı küçük resim; yükseltme önizlemesinde kullanılır |
| Karakter parçası | nötr manken üzerinde, yuva türüne göre sabit kadraj (baş, gövde, ayak, tam boy) |
| Malzeme ve para birimi | reçeteleri vardır; ikonları da model render'ıdır (K19) |

Eylem ve durum ikonları (`tools/icon-forge`):

| Konu | Kural |
|---|---|
| Kaynak | `assets/icons/<iconKey>.icon.ts`: 12 temel şekilden kompozisyon (48 birim ızgara, tek köşe yarıçapı ailesi, iki ton dolgu + açık kenar ışığı, sabit çizgi kalınlığı) |
| Çıktı | SVG (UI için) + 24/32/48/64 px raster atlas (kalite kapıları için) + animasyon tanımı (dokununca eylemi canlandırma; durum piktogramlarında döngü) |
| Sözlük | her `iconKey` ikon sözlüğünde (`docs/35` §3.14) tek kavrama bağlı; derleyici sözlükle eşleşmeyi denetler (V-I03) |
| Yasak | harf, rakam, emoji, Unicode sembolü, dış SVG içe aktarma |

Temas sayfası (insan onayı): her yeni/değişen nesne için 8 açı x (LOD0, LOD1) + 3 renk varyantı + yanında karakter silüeti (ölçek referansı) tek PNG; karakter parçaları için 8 açı x 4 poz (plan §3.5.1). `dist/contact-sheets/` altına yazılır, birleştirme isteğine eklenir. Onaylanan sayfanın özeti `content/approved.json` içine girer; onaysız özet sürüm adayında hata (V-G09).

### 3.7 Doğrulayıcı kural listesi (adım 5)

Her kural: kimlik, koşul, düzeltme ipucu. Hepsi hata düzeyindedir. Rapor biçimi: `kural | tanım kimliği | alan yolu | bulunan | beklenen`.

**Şema ve kimlik (S)**

| Kural | Koşul |
|---|---|
| V-S01 | her tanım kendi Zod şemasından geçer (docs/47) |
| V-S02 | `id` biçimi düzenli ifadeye uyar; dosya adı = `id` |
| V-S03 | `id` tüm paketlerde benzersiz; daha önce yayınlanmış ve kaldırılmış kimlik arşivinde (`content/id-ledger.json`) **yeniden kullanılmamış** |
| V-S04 | yayınlanmış bir kimlik defterden silinemez (yalnızca `deprecated`) |
| V-S05 | `ver` deftere göre azalmamış; içerik değişmiş ama `ver` artmamışsa hata (özet karşılaştırması) |
| V-S06 | `tags` küçük harf ASCII, 1..16 adet, etiket sözlüğünde kayıtlı |
| V-S07 | hiçbir tanımda `timer`, `cooldown`, `finishAt`, `readyAt`, `duration` (oynanış beklemesi anlamında) alanı yok |
| V-S08 | bilinmeyen alan yok (içerik tarafında `strict`; oyuncu durumundaki `passthrough`'un tersine) |

**Referans bütünlüğü (R)**

| Kural | Koşul |
|---|---|
| V-R01 | her atıf (`recipe`, `unlock`, `unlocks`, `inputs`, `output`, `entries`, `grants`, `questChain`, `resident`, `story`, `behaviors`, `skins`) var olan tanıma gider |
| V-R02 | `remapTo` zinciri döngüsüz, <= 4 adım, canlı tanımda biter |
| V-R03 | `deprecated` tanımın `remapTo` ya da `legacyMesh` alanı var |
| V-R04 | `deprecated` tanıma canlı bir tanımdan atıf yok (tarif çıktısı, ödül, koleksiyon girdisi) |
| V-R05 | `geo.recipe` dosyası var; `params` reçetedeki aralık ve adımda |
| V-R06 | kilit açma grafı erişilebilir: her tanım, başlangıç durumundan bir komut dizisiyle açılabilir (döngüsel kilit yok) |
| V-R07 | her tarif çıktısı en az bir yoldan elde edilebilir malzemelerle yapılır |

**Uzay ve yerleşim (P)**

| Kural | Koşul |
|---|---|
| V-P01 | `spatial` zorunlu alanları dolu; tüm değerler tamsayı |
| V-P02 | elle yazılan `spatial` ile türetilen arasındaki fark eşik içinde ya da `overrides.reason` var |
| V-P03 | çarpışma kutusu 1..4; her biri `visualBounds` içinde; hacmi > 0 |
| V-P04 | pivot taban merkezinde: `visualBounds.min.y = 0`, x/z merkezlemesi ayak izi tekliğine uygun |
| V-P05 | `scaleClass` kuralları: `FIXED` dışında etkileşim noktası yok; `LIMITED` yalnızca bitki/kaya/küçük dekor kategorilerinde; `FREE` yalnızca ilkel aile |
| V-P06 | etkileşim noktası olan tanım `FIXED` |
| V-P07 | `rotation.axes = "yaw+tilt"` yalnızca ilkel parçalarda |
| V-P08 | soket tutarlılığı: `normal` birim eksen; konum çarpışma yüzeyinde (+/- 1 U); aynı `id` yok; tip sözlükte |
| V-P09 | etkileşim noktası erişilebilir: önünde 1 hücre boş yaklaşma alanı tanımlı, nokta çarpışma kutusu içinde değil |
| V-P10 | bina `door` zorunlu; kapı ayak izi kenarında ve dışa bakıyor |
| V-P11 | `placementRule` ile `layer` uyumu (zemin kaplaması 0, halı 1, nesne 2, asılı 3) |
| V-P12 | `selfSupported` yalnızca "sihirli destek" etiketi taşıyan tanımlarda |
| V-P13 | `overlapClass` çakışma matrisinde tanımlı |
| V-P14 | ayak izi <= 8x8 hücre (tek parsel); bina <= 6x6 |
| V-P15 | `linear` dekorlarda köşe, uç, T ve artı birleşim parçaları reçetede üretilebiliyor |

**Geometri ve stil (G)**

| Kural | Koşul |
|---|---|
| V-G01 | üçgen bütçesi: sınıf tavanı (LOD0); LOD1 <= %35 |
| V-G02 | tüm renkler palet atlasından; palet dışı UV yok |
| V-G03 | en küçük pah yarıçapı >= `BEVEL_MIN` |
| V-G04 | oran tablosu: kapı 1,6 m, oturma yüksekliği, masa yüksekliği, basamak yüksekliği aralıkta (docs/35) |
| V-G05 | mesh sağlamlığı: dejenere üçgen yok, NaN yok, normal uzunluğu 1, sarım tutarlı, açık kenar yalnızca `plate` sınıfında |
| V-G06 | LOD1 silüet sapması <= eşik |
| V-G07 | belirleyicilik: aynı girdiyle iki derleme bayt-eşit |
| V-G08 | z-fight riski: aynı reçete içinde eş düzlemli üst üste yüz yok |
| V-G09 | temas sayfası onaylı (sürüm adayında) |
| V-G10 | boyanabilir kanal sayısı = tanımdaki `colorChannels`; her kanalın yüzey alanı >= %5 (görünmez kanal yok) |
| V-G11 | hareketli grup sayısı <= 2 (hazır nesnede); pivot ve eksen tanımlı |
| V-G12 | etkileşimli tanımlar bir ton daha doygun palet satırından (okunabilirlik kuralı, plan §6) |

**Bina ve yükseltme (B)**

| Kural | Koşul |
|---|---|
| V-B01 | her `BuildingLevel.unlocks` dolu ve en az bir `action` ya da `tool`/`family`/`feature` içerir ("yalnızca sayı" yükseltmesi yasak) |
| V-B02 | seviye sayısı 5 (1.0); `level` alanları 1..n ardışık |
| V-B03 | ardışık seviyelerin silüeti farklı: 4 yönlü silüet farkı >= `SILHOUETTE_MIN_DIFF_PCT` |
| V-B04 | uzmanlaşma tam 2 seçenek, yalnızca L4'te; her ikisinin tarif seti ve görünümü farklı |
| V-B05 | maliyet eğrisi `base x 1,6^(L-1)` formülünden +/- %10 içinde (sapma gerekçeli istisna listesinde) |
| V-B06 | ayak izi seviyeyle küçülmez |
| V-B07 | her binanın en az bir etkileşim noktası ve bir işlevi (`role`) var; saf dekor bina yok |

**Ekonomi (E)**

| Kural | Koşul |
|---|---|
| V-E01 | `free: true` tanımda `recipe` ve maliyet yok; `free` yalnızca temel aile listesinde |
| V-E02 | `free` olmayan yerleştirilebilir tanımın tarifi var |
| V-E03 | İnci -> Sikke dönüşümü veren tarif/ödül/dükkân girdisi yok |
| V-E04 | İnci maliyeti yalnızca kozmetik kökenli tanımlarda |
| V-E05 | `Purchase.grants` içinde para birimi yok (1.0: tüketilen ürün yok); `type = non_consumable` |
| V-E06 | satış kuru < alış kuru (Pazar'da sonsuz döngü yok); herhangi bir tarif zinciri net Sikke üretmiyor (arbitraj taraması) |
| V-E07 | ücretli paket hiçbir editör aracı, parsel, çekirdek bina ya da temel parça ailesi içermiyor (yetenek satılmaz) |
| V-E08 | tarif girdisi 1..4 tür; miktar Depo L1 tavanını aşmıyor (ilk tarifler) ve hiçbir zaman en yüksek Depo tavanını aşmıyor |
| V-E09 | başarım/hedef sayaçları `OBJECTIVE_MAX_COUNT` altında |

**Görev, koşul, etkinlik (Q)**

| Kural | Koşul |
|---|---|
| V-Q01 | koşul/hedef `type` değerleri sözlükte; derinlik ve çocuk sayısı sınır içinde |
| V-Q02 | gerçek saate bağlı koşul yok (`Event.window` dışında); "üst üste gün" ifade eden yapı yok |
| V-Q03 | her görevin `picture` alanı dolu ve hedefi resimle anlatılabilir (metinsiz oynanış) |
| V-Q04 | görev ödülü ile kilit açma zinciri çıkmaz yaratmıyor (görev, ödülünü ön koşul olarak istemiyor) |
| V-Q05 | etkinlik pencereleri takvimde çakışma kurallarına uygun; her etkinlik eşyası `memoryShop` ile geri gelebilir |
| V-Q06 | hayvan dostluk yolu rastgelelik içermiyor; adımlar toplam sayaç |

**Karakter (C)**

| Kural | Koşul |
|---|---|
| V-C01 | `slot`, `layer`, `covers`, `needs` tutarlı: aynı yuvadaki parçaların katmanı aynı sınıfta |
| V-C02 | `rigVersion` güncel iskeletle uyumlu |
| V-C03 | `fit.kind = anchor` parçalarda kullanılan çerçeveler beden vekilinde tanımlı |
| V-C04 | oturma testi bu parça için geçmiş (tam test gecelik; hızlı alt küme derlemede): iç içe geçme yok, boşluk <= 2 alt-birim |
| V-C05 | `hidesSlots` ve `compressSlots` döngü oluşturmuyor |

**Yerelleştirme ve ikon (L, I)**

| Kural | Koşul |
|---|---|
| V-L01 | her `nameKey`/`descKey` `locales/tr/content.json` içinde var; fazla (yetim) anahtar yok |
| V-L02 | yer tutucu ve ICU sözdizimi tüm paketlerde tutarlı; azami uzunluk aşılmıyor |
| V-L03 | çevirmen notu (`context`) her anahtarda dolu |
| V-I01 | tanım, reçete, dil paketi ve ikon kaynaklarında emoji/sembol Unicode aralığından karakter yok |
| V-I02 | her tanımın küçük resmi üretildi; boş/tek renk/kırpık küçük resim yok (alfa kaplama oranı aralıkta) |
| V-I03 | her `iconKey` ikon sözlüğünde; bir kavram tek ikon, bir ikon tek kavram |
| V-I04 | ikon çifti benzerlik skoru eşik altında (ayırt edilebilirlik matrisi); silüet testi geçiyor |

**Manifest ve paket (M)**

| Kural | Koşul |
|---|---|
| V-M01 | her paket dosyasının özeti manifestte; manifest şeması geçerli |
| V-M02 | paket bağımlılık grafı döngüsüz; `core` hiçbir pakete bağımlı değil |
| V-M03 | paket boyutu bütçe içinde; toplam uygulama içi içerik <= `CONTENT_TOTAL_MAX_MB` |
| V-M04 | `contentVersion` önceki yayına göre semver kurallarına uygun artmış |
| V-M05 | MVP içerik hedefi sayaçları (bilgi raporu; sürüm adayında eşik) |

### 3.8 Adlandırma ve dizin

| Şey | Kural | Örnek |
|---|---|---|
| Tanım kimliği | `alan.kategori.isim_nn`, küçük harf ASCII (docs/47 §3.2) | `deco.garden.bench_01` |
| Tanım dosyası | `content/defs/<tür>/<id>.json` | `content/defs/decos/deco.garden.bench_01.json` |
| Reçete dosyası | `assets/src/<recipeId>.geo.ts` (aile adı, numara yok) | `assets/src/deco.garden.bench.geo.ts` |
| Eylem ikonu | `assets/icons/<iconKey>.icon.ts`; `iconKey` = `act_<eylem>` / `st_<durum>` | `act_rotate`, `st_unsupported` |
| Yerelleştirme anahtarı | `item.<id>.name`, `item.<id>.desc`; bina `bld.<...>.name`; genel kural `alan.ekran.öğe` | `item.deco.garden.bench_01.name` |
| Animasyon anahtarı | `<eylem>_<bağlam>` | `sit_bench`, `craft` |
| Etiket | küçük harf ASCII, tekil İngilizce ad; etiket sözlüğünde eş anlamlılarıyla | `bench`, `seat`, `sea_view` |
| Paket | `core`, `evt_<ad>`, `iap_<ad>`, `thm_<ad>` | `evt_spring` |
| Derlenmiş mesh anahtarı | `<id>@<ver>#<lod>` | `deco.garden.bench_01@2#0` |
| Numara | `_nn` iki hane; varyantlar ardışık; boşluk bırakılabilir, yeniden kullanılmaz | `_01`, `_02` |
| Sürüm | içerik semver (`contentVersion`); tanım başına tamsayı `ver` | `1.0.0`, `ver: 2` |

Dizin özeti:

```
content/defs/{items,decos,buildings,cparts,recipes,resources,currencies,research,quests,events,pets,npcs,collections,themes,purchases,behaviors,patterns,emblems,cards,discoveries,achievements,examples}/
content/rules/overlap-matrix.json (docs/15, docs/16)
content/tables/{tag-dictionary.json, socket-types.json, palette.json, proportions.json, limits.json}
content/id-ledger.json          yayınlanmış tüm kimlikler + ver + ilk/son sürüm (yalnızca ekleme)
content/approved.json           onaylı temas sayfası özetleri
assets/src/                     reçeteler, karakter (beden vekili, kesimler), animasyon poz verisi
assets/icons/                   eylem/durum ikon reçeteleri
```

### 3.9 Manifest ve paket

Paket = birlikte yüklenen tanım + mesh + atlas kümesi. 1.0'da tüm paketler uygulama içindedir; biçim CDN'e hazırdır.

```json
{
  "manifestVer": 1,
  "contentVersion": "1.0.0",
  "minAppBuild": 100,
  "builtAt": "2026-01-15",
  "kitVer": 1,
  "packs": [
    { "id": "core", "ver": "1.0.0", "requires": [], "bundled": true, "load": "boot",
      "files": [
        { "path": "core/defs.mpk",        "bytes": 412330, "hash": "b3:5d1f0c9a2e7744b1", "kind": "defs" },
        { "path": "core/meshes_a.bin",    "bytes": 2841120, "hash": "b3:91ab3f20c7d1e055", "kind": "mesh" },
        { "path": "core/atlas_palette.ktx2", "bytes": 43690, "hash": "b3:02c4e6a8b0d2f416", "kind": "atlas" },
        { "path": "core/thumbs_00.ktx2",  "bytes": 699050, "hash": "b3:7e6d5c4b3a291807", "kind": "thumb" }
      ] },
    { "id": "evt_spring", "ver": "1.0.0", "requires": ["core"], "bundled": true, "load": "lazy",
      "window": { "startMonth": 3, "startDay": 20, "days": 28 },
      "files": [ { "path": "evt_spring/defs.mpk", "bytes": 18022, "hash": "b3:aa10bb20cc30dd40", "kind": "defs" } ] }
  ],
  "index": { "deco.garden.bench_01": { "pack": "core", "mesh": "core/meshes_a.bin", "off": 120448, "len": 3312, "thumb": [0, 17] } },
  "remap": { "deco.garden.bench_00": { "to": "deco.garden.bench_01", "transform": { "yawAdd": 0 } } },
  "legacy": ["deco.old.crate_01"],
  "hash": "b3:manifestin-kendi-ozeti"
}
```

| Alan | Kural |
|---|---|
| `hash` | BLAKE3 ilk 8 bayt hex, `b3:` önekli; dosya adı özetsizdir, bütünlük manifestten denetlenir |
| `load` | `boot` (açılışta), `lazy` (ilk ihtiyaçta), `event` (pencere açılınca) |
| `index` | tanım kimliği -> paket, mesh ofseti, küçük resim atlas hücresi; tembel yükleme bununla |
| `minAppBuild` | paket daha yeni uygulama gerektiriyorsa yüklenmez (1.5'te nazik güncelleme kapısı) |
| `remap` / `legacy` | §3.10 |
| Yükleme hatası | özet tutmayan dosya yüklenmez; ilgili nesneler yer tutucuyla çizilir, tanılamaya yazılır; oyun sürer |
| Mesh paketi | tanım başına LOD0 + LOD1 + vekil; meshopt; tembel okuma için ofset tablosu |
| Bellek | mesh ve küçük resim atlasları LRU ile boşaltılır (docs/38); tanımlar (`defs.mpk`) her zaman bellekte |
| Fark (1.5) | istemci yerel manifest ile uzak manifesti karşılaştırır, yalnızca özeti değişen dosyaları indirir; indirme bitmeden eski paket kullanılır |

### 3.10 Sürüm, remap ve geriye uyum

| Değişiklik | Yapılacak | `ver` | `contentVersion` |
|---|---|---|---|
| Yeni tanım | ekle; deftere yaz | 1 | minor |
| Görsel düzeltme (silüet aynı) | reçeteyi değiştir | +1 | patch |
| Soket/çarpışma/ayak izi değişimi | `ver` +1; tanıma `compat` notu (eski soket kimliği -> yeni) | +1 | minor |
| Şekil tutamacı aralığı daraldı | eski değerler en yakın izinli değere kıstırılır (yüklemede) | +1 | minor |
| Tanımı kaldırma | **silinmez**: `deprecated: true` + `remapTo` (yerine geçen + dönüşüm) ya da `legacyMesh: true` | +1 | minor |
| Kimlik değiştirme | yasak; yeni kimlik + eskisi `deprecated` + `remapTo` | — | minor |
| Şema kırıcı değişiklik | içerik şema sürümü + `minAppBuild` | — | major |

Yükleyici çözüm sırası (plan §4.9): aynı kimlik ve uyumlu `ver` -> `compat` eşlemesi -> `remapTo` (dönüşüm uygulanır; oyuncuya bilgi yok, görünüm yakın) -> **miras mesh** (görünüm korunur, katalogda yok, "miras parça" etiketi) -> gri yer tutucu + "miras parça" etiketi (yalnızca paket dosyası eksik/bozuksa). Sessiz silme yoktur. Miras mesh'ler `legacy` paketinde tutulur ve hiçbir zaman paketten çıkarılmaz.

### 3.11 Yeni nesne eklemek — adım adım

Örnek: yeni bir bahçe bankı varyantı.

| # | Adım | Komut / yer | Çıktı |
|---|---|---|---|
| 1 | Kimlik seç; defterde boş olduğunu doğrula | `pnpm content:new deco garden bench` | `deco.garden.bench_02` iskelet dosyaları |
| 2 | Reçete var mı? Varsa yalnızca parametre seti ver; yoksa `assets/src/deco.garden.bench.geo.ts` yaz | Geo Studio'da canlı önizleme | reçete |
| 3 | Geo Studio'da parametreleri ayarla; yanında karakter silüetiyle ölçeği kontrol et; renk kanallarını ata | `pnpm geo:studio` | parametre seti |
| 4 | Türetilenleri incele (çarpışma, ayak izi, soket kaplamaları Geo Studio'da görünür); gerekirse `markInteraction`, `markSurface` ekle | Geo Studio | işaretler |
| 5 | Tanım JSON'unu doldur: `category`, `tags`, `recipe`, `cpValue`, `unlock`, `origin`, `material`, `theme` | `content/defs/decos/deco.garden.bench_02.json` | tanım |
| 6 | Tarifi ekle (dekor her kopyada malzeme harcar) | `content/defs/recipes/rcp.deco.bench_02.json` | tarif |
| 7 | Yerelleştirme anahtarını ekle + çevirmen notu | `locales/tr/content.json` | ad |
| 8 | Gerekirse koleksiyon sayfasına ve etiket sözlüğüne ekle | `content/defs/collections/...`, `content/tables/tag-dictionary.json` | — |
| 9 | Derle ve doğrula | `pnpm content:build --only deco.garden.bench_02` | 0 hata; küçük resim; temas sayfası |
| 10 | Temas sayfasını onayla | `pnpm content:approve deco.garden.bench_02` | `approved.json` güncellenir |
| 11 | Oyunda dene: hata ayıklama menüsü -> "kaynak/tarif ver" -> yerleştir; çarpışma/ayak izi/soket görselleştiricilerini aç (docs/51) | tarayıcı önizleme | ekran görüntüsü |
| 12 | QA botu alt kümesi: bu nesne x her dönüş, ölçek, kaydet-yükle | `pnpm qa:object deco.garden.bench_02` | yeşil |
| 13 | Birleştirme isteği: tanım + reçete/parametre + dil anahtarı + defter + temas sayfası görseli | — | CI yeşil |

Kod değişikliği gerektiren durumlar (yeni nesne **değil**, yeni yetenek): yeni soket tipi, yeni etkileşim türü (`kind`), yeni koşul/hedef türü, yeni Canlandır davranışı, yeni şekil tutamacı türü. Bunlar docs/46 ADR sürecinden geçer.

Tür başına asgari dosya:

| Tür | Tanım | Reçete | Ek |
|---|---|---|---|
| Dekor / parça | 1 | 0–1 (aile reçetesi varsa 0) | tarif (parça `free` ise yok), ad anahtarı |
| Bina | 1 (5 seviye içinde) | 1 (`stage`, `spec` parametreli) | sakin NPC, tarifler, öykü görevleri |
| Karakter parçası | 1 | 0–1 (kesim parametresi çoğu zaman yeter) | oturma testi, temas sayfası (8 açı x 4 poz) |
| Hayvan | 1 | 1 + tür vekili | dostluk yolu, animasyon seti |
| Tema | 1 | zemin/ağaç/su/gök reçete varyantları | LUT, ambiyans |
| Etkinlik | 1 + görevler + dükkân tanımları | dekor reçeteleri | paket `evt_<ad>` |
| Görev / tarif / koleksiyon | 1 | — | ad anahtarı, resim atfı |

### 3.12 Geo Studio

Tarayıcıda çalışan iç araç (`tools/geo-studio`, `pnpm geo:studio`). Yalnızca geliştirme; oyuna paketlenmez.

| Panel | İşlev |
|---|---|
| Reçete listesi | arama, etiket/tür süzgeci, "değişti/onaysız" işaretleri |
| Canlı önizleme | dosya kaydedilince <= 1 sn'de yeniden üretim; oyunun ışığı, LUT'u ve kamerası; gündüz/gün batımı/gece geçişi |
| Parametre kaydırıcıları | reçetedeki her parametre; adım ve aralık reçeteden; "varyant olarak kaydet" -> tanım JSON iskeleti |
| Renk kanalları | palet seçici; 3 rastgele uyumlu kombinasyon; renk körü simülasyonu |
| LOD görünümü | LOD0 / LOD1 / vekil / imposter yan yana; üçgen sayıları; silüet farkı yüzdesi |
| Türetilen kaplamalar | çarpışma kutuları, ayak izi hücreleri, soketler (tip rengi + normal oku), etkileşim noktaları (yaklaşma alanı), yüzeyler, pivot |
| Ölçek referansı | karakter silüeti, 1 m ızgara, kapı yüksekliği çizgisi |
| Stil denetçisi | palet dışı renk, min pah, oran tablosu, üçgen bütçesi anlık sonuçları (adım 5'in G kuralları) |
| Temas sayfası | tek tıkla üret; onay düğmesi `approved.json`'a yazar |
| Küçük resim / ikon | 256/128/64/48/32/24 px önizleme; açık ve koyu zeminde; silüet testi |
| Karakter kipi | beden vekili üzerinde parça; yuva kombinasyonu seçici; 20 anahtar poz; katman mesafe ısı haritası (iç içe geçme kırmızı, boşluk mavi) |
| Animasyon kipi | poz anahtarları ve prosedürel yürüyüş/boşta döngü önizlemesi; hız ve faz kaydırıcıları |
| Bina kipi | seviye 1..5 ve uzmanlaşmalar yan yana; "kutudan açılma" geçiş animasyonu önizlemesi |
| Yerleşim denemesi | küçük sahte ada parçasında nesneyi yerleştir, döndür, soketle birleştir (oyunun doğrulayıcısı ile) |
| Dışa aktarım | glTF (inceleme için), temas sayfası PNG, doğrulayıcı raporu |

## 4. Veri

Şemalar docs/47. Hattın kendi dosyaları:

Kimlik defteri girdisi:

```json
{ "id": "deco.garden.bench_01", "firstContent": "1.0.0", "lastVer": 2, "status": "live",
  "hashes": { "def": "b3:1a2b3c4d5e6f7081", "geo": "b3:90a1b2c3d4e5f607" } }
```

Doğrulayıcı raporu satırı:

```json
{ "rule": "V-B01", "id": "bld.home.depot_01", "path": "levels[2].unlocks", "found": "[]",
  "expected": "en az bir action/tool/family/feature", "hint": "L3 için yeni eylem tanımla ya da seviyeyi birleştir" }
```

Türetme fark raporu:

```json
{ "id": "deco.garden.bench_02", "field": "spatial.collision[0].size", "manual": [32, 8, 12], "derived": [40, 8, 12],
  "deltaU": 8, "threshold": 2, "override": null, "result": "error:V-P02" }
```

Etiket sözlüğü girdisi (arama eş anlamlıları için):

```json
{ "tag": "bench", "synonyms": { "tr": ["bank", "oturak", "sıra"] }, "group": "seating" }
```

## 5. Hata durumları

| Durum | Neden | Önleme | Tespit | Kurtarma |
|---|---|---|---|---|
| Reçete istisna fırlatıyor / NaN üretiyor | hatalı parametre, sıfıra bölme | parametre aralıkları; kit girdi denetimi | adım 1, V-G05 | derleme o tanımda durur; diğer tanımlar derlenir; rapor |
| Belirleyici olmayan çıktı | yasak API, sıralanmamış harita gezme | kit kuralları, lint | V-G07 (iki kez derle, karşılaştır) | birleştirme engellenir |
| Üçgen bütçesi aşımı | fazla dilim, fazla alt parça | `ctx.detail`, sınıf tavanı | V-G01 | reçete sadeleştirilir ya da sınıf yükseltilir (gerekçeyle) |
| Türetilen çarpışma kaba | içbükey şekil | 4 kutuya bölme | rapor bilgisi | `markCollision` ile elle; `reason` |
| Yanlış/eksik soket | karmaşık yüzey | `markSocket` | Geo Studio kaplaması; QA botu (parça x parça takma) | elle işaret |
| Kimlik yeniden kullanımı | eski kimliğin unutulması | defter | V-S03 | yeni numara |
| Atıf kopukluğu | tanım silme/yeniden adlandırma | defter + `deprecated` | V-R01, V-R04 | remap ekle |
| Kilit çıkmazı | döngüsel `unlock` | grafik taraması | V-R06 | koşulu düzelt |
| Eksik yerelleştirme | anahtar unutuldu | iskelet üreteci | V-L01 | anahtar ekle |
| Küçük resim boş/kırpık | sınır hesabı, kamera | alfa kaplama denetimi | V-I02 | sınır/ölçek düzelt |
| Onaysız görsel değişiklik | reçete değişti | onay özeti | V-G09 (sürüm adayı) | temas sayfasını onayla |
| Çalışma zamanında paket bozuk | disk bozulması, yarım güncelleme | özet denetimi | manifest yüklemede | yer tutucu + tanılama; uygulama içi paket yeniden çıkarılır (yerel kopya) |
| Çalışma zamanında tanım eksik | eski kayıt, kaldırılmış paket | kimlik kalıcılığı | `ContentDb` çözüm | §3.10 sırası |
| Eylem ikonu sözlükte yok | yeni eylem | sözlük kapısı | V-I03 | sözlüğe ekle, çocuk tanıma testine al |
| Oturma testi başarısız | yeni parça eski parçayla çakışıyor | kapsama kuralları | V-C04 | kesim/çerçeve düzelt; içerik birleştirilmez |
| Derleme süresi aşımı | tam yeniden üretim | artımlı önbellek | CI süre ölçümü | önbellek anahtarlarını gözden geçir |

## 6. Test ve kabul ölçütleri

- Kit birim testleri: her ilkel şekil ve işlem için üçgen sayısı, sınır, kapalılık, normal ve sarım doğrulaması; `detail` 0/1/2 için geçerli çıktı.
- Belirleyicilik: tüm reçeteler iki kez derlenir, çıktılar bayt-eşit (CI).
- Türetme doğruluğu: 20 referans nesnede elle onaylı `spatial` ile türetilen arasındaki fark <= 2 U (altın veri).
- Doğrulayıcı testi: her kural için en az bir bilerek bozuk örnek tanım; kuralın o örneği yakaladığı sınanır ("doğrulayıcının doğrulaması").
- Bu dosyadaki manifest ve örnek JSON'lar şema testinden geçer.
- Artımlı derleme: tek reçete değişiminde yalnızca ilgili tanımlar yeniden üretilir (önbellek isabet sayacı).
- "Yeni nesne" kabul testi (G9): §3.11 adımlarıyla eklenen nesne için `packages/*/src` farkı boş.
- G2 kapısı: ilk 20 nesne ve 40 ikon hattan geçer; stil doğrulayıcı ve ikon kalite kapıları yeşil; ürün sahibi stil onayı.
- G9 kapısı: içerik doğrulayıcı 0 hata; MVP içerik sayaçları hedefte (1.0: 16 bina x 5 seviye, 60 yapı parçası, 180 dekor, 120 karakter parçası, 3 hayvan, 2 tema, 40 tarif, 60 görev, 1 etkinlik paketi; 24 bina 1.2'de tamamlanır, §7 madde 3).
- Remap testi: eski sürüm içerikle üretilmiş altın kayıt ve planlar güncel içerikle yüklenir; 0 sessiz silme (docs/39 altın dosyalar).
- Performans: soğuk tam derleme ve artımlı derleme süre hedefleri (§8).

## 7. Bağımlılıklar

docs/47 (tanım şemaları), docs/46 (paket sınırları, CI), docs/35 (palet, oran tablosu, stil), docs/36 (animasyon verisi), docs/12–13 (beden vekili, giydirme), docs/14–15 (soket tipleri, çakışma matrisi), docs/37–38 (LOD geçişi, atlas ve mesh belleği), docs/39 (remap'in kayıt tarafı), docs/45 (dil paketleri), docs/49–51 (QA botları, görselleştiriciler), `docs/35` §3.14 (ikon sözlüğü).

Planla çelişki/boşluklar (G0 durumu):

| # | Konu | Çözüm |
|---|---|---|
| 1 | Plan §8 adım 3 "Draco/meshopt" der | tek seçim: meshopt (çözücü küçük, hızlı); Draco kullanılmaz |
| 2 | Plan örneğinde tek nesne = tek `.geo.ts`; aynı yerde "tek bank reçetesi -> 12 bank" | reçete aile adıyla tutulur, tanım `geo.params` verir |
| 3 | 1.0 içerik hedefi | G0'da kapatıldı: 16 bina x 5 seviye, 60 yapı parçası, 180 dekor, 120 karakter parçası, 3 hayvan, 2 tema, 40 tarif, 60 görev, 1 etkinlik paketi; ücretli paketler ek (+%20); kalan 8 bina 1.1-1.2. V-M05 eşiği 16 bina |
| 4 | Stil onayının kaydı planda tanımsız | `content/approved.json` özet defteri + V-G09 |
| 5 | Kimlik "asla yeniden kullanılmaz" kuralının zorlayıcısı yok | `content/id-ledger.json` + V-S03/V-S04 |
| 6 | Imposter yalnızca adı geçiyor | bina ve `large` sınıfı için 8 yönlü; diğerlerinde chunk pişirme yeter |
| 7 | Renk varyantı küçük resimleri "çalışma zamanında tonlanır" ama çok kanallı nesnede nasıl | kanal maskeli küçük resim |

## 8. Yeni sabitler (öneri)

| Ad | Değer | Açıklama |
|---|---|---|
| `BEVEL_MIN` | 0,04 m (yaklaşık 0,64 U) | plan §6 "min 4 cm yarıçap hissi" |
| `COLL_EMPTY_MAX` | %25 | çarpışma kutusu içi boşluk oranı tavanı |
| `COLL_INSET_U` | 1 | çarpışmanın görsel sınırdan içeri payı |
| `COLL_VOXEL_U` | 2 | voksel çözünürlüğü |
| `FOOTPRINT_CELL_FILL` | %25 | hücrenin dolu sayılma oranı |
| `SOCKET_FACE_MIN_U2` | 64 (yarım hücre kenarlı kare) | düz yüz soketi için asgari alan |
| `SOCKET_MERGE_U` | 2 | yakın soket birleştirme |
| `COST_TRI_UNIT` | 150 | Detay Puanı başına üçgen; ekonomi/performans ölçümüyle doğrulanır |
| `LOD1_RATIO_MAX` | %35 | LOD1 üçgen oranı |
| `LOD_DROP_U` | 2 | LOD1'de atılan alt parça boyutu |
| `LOD_SILHOUETTE_DIFF_PCT` | %6 | LOD1 silüet sapma tavanı |
| `SILHOUETTE_MIN_DIFF_PCT` | %12 | bina seviyeleri arası asgari silüet farkı |
| `PROXY_TRI_MAX` | 24 | gölge vekili |
| `THUMB_PX` | 256 (+128, 64) | plan §8 |
| `THUMB_ATLAS_PX` | 1024 (16 hücre) | küçük resim atlası |
| `THUMB_PAD_PCT` | %8 | kadraj payı |
| `THUMB_CAM` | yaw 45, eğim 35, FOV 25 | küçük resim kamerası |
| `CONTENT_BUILD_COLD_MIN` | 10 dk | soğuk tam derleme hedefi (MVP içeriği) |
| `CONTENT_BUILD_INCR_S` | 5 sn | tek nesne artımlı |
| `CONTENT_TOTAL_MAX_MB` | 90 | uygulama içi içerik toplamı |
| `PACK_EVENT_MAX_MB` | 6 | etkinlik paketi tavanı |
| `MANIFEST_HASH` | BLAKE3, ilk 8 bayt | dosya özeti |
| `TAG_DICTIONARY_MAX` | 400 | etiket sözlüğü boyutu |
| Hazır nesnede hareketli grup | <= 2 | oyuncu yaratımındaki 8 sınırından ayrı |
