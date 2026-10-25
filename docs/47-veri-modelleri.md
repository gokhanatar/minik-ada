# 47 — Veri Modelleri

> Kapsam: 1.0 = bu dosyadaki tüm içerik ve oyuncu durumu şemaları (Zod ile `packages/content/schema` altında). 1.1–1.2 = `BuildingLevel` L6–7, 300 parça bütçesi, `Drawing` kullanım alanları genişler; şema değişmez. Çevrim içi (1.5+) = `Friend`, `Visit`, `Reaction`, `visibility`, `nameStatus`, `sync`, `integrity` alanları dolar (1.0'da tanımlı ve boş/yerel değerli). 2.0 = `islands[]` birden çok eleman alır, parsel aralığı büyür.

## 1. Amaç ve ilkeler

1. **İki ayrı dünya:** *İçerik* (salt okunur, sürümlü, uygulama paketinde gelir) ve *oyuncu durumu* (kayıt dosyasında yaşar, yalnızca komutlarla değişir). Oyuncu durumu içeriğe yalnızca **kimlik** ile atıf yapar; içerik alanı kopyalanmaz.
2. **Tek şema kaynağı:** her model bir Zod şemasıdır; TypeScript tipi şemadan türetilir (`z.infer`). Elle yazılmış paralel tip yasak.
3. **Tamsayı her yerde (K8):** konum, boyut, açı, ölçek, renk, miktar tamsayıdır. Kayan nokta hiçbir kayıtlı alanda yoktur. `NaN`, negatif ölçek, sonsuz değer şemada ifade edilemez.
4. **Kimlik kalıcıdır:** içerik kimliği asla yeniden kullanılmaz, asla silinmez (`deprecated` + `remapTo`).
5. **Çevrim içine hazır:** 1.5'te gerekecek alanlar şimdiden şemadadır; 1.0'da yerel/boş değer taşır. Sonradan alan eklemek yerine şimdi boş alan taşımak tercih edilir (migration riski azalır).
6. **Zamanlayıcı alanı yok (K15):** hiçbir modelde `finishAt`, `readyAt`, `cooldown`, `timer` alanı bulunmaz. İçerik doğrulayıcı bu adları yasaklar (docs/48 kural V-S07).
7. **Bilinmeyen alan korunur:** yükleyici tanımadığı alanı atmaz (`passthrough`), yeniden yazarken geri koyar. Daha yeni sürümün yazdığı alan eski sürümde kaybolmaz.

## 2. Kararlar

| Karar | Bu dosyadaki karşılığı |
|---|---|
| K0, K10, K11, K12 | `Friend`, `Visit`, `Reaction`, `sync`, `integrity`, `wallet` alanları tanımlı; 1.0'da Local/Null değerli (§3.9) |
| K3 | `Island.level` (AS) + `Character.affinities` (10 Eğilim). "Oyuncu seviyesi" alanı yok |
| K4 | `Currency` yalnızca 3 kalıcı birim (Sikke, İlham, İnci) + etkinlik jetonu; malzemeler `Resource` |
| K6, K7 | `Creation.parts` + `Creation.graph`; serbest mesh alanı yok |
| K8 | §3.1 temel tipler: `U`, `Deg`, `Tilt`, `ScaleQ` |
| K9 | Durum yalnızca komutla değişir (docs/46); modellerde "kendi kendine değişen" alan yok |
| K13, K19 | Varlık alanı `geo` (reçete atfı); `iconKey` yalnızca eylem/durum ikonlarında; nesne ikonu modelden üretilir (docs/48) |
| K15 | Zaman alanı yok; `BuildingState{level, spec}` içinde zamanlayıcı alanı yoktur (G0'da kapatıldı, plan §7.3) |
| K17, K18 | Görünen her metin `nameKey`/`descKey` ile; her adlandırılabilir oyuncu nesnesinde `emblem` (3 piktogram) metnin yerine geçebilir |
| K20 | `Item.free = true` olan temel yapı parçaları maliyet taşımaz; şema `free` iken `recipe` alanını yasaklar |

## 3. Kurallar ve akışlar

### 3.1 Temel tipler

```ts
// Hepsi tamsayı. Zod'da z.number().int() + aralık.
type U       = number;  // alt-birim. 1 hücre = 16 U, 1 U = 1/16 m. Aralık: -32768..32767 (int16)
type CellI   = number;  // hücre indeksi, işaretli. cell = floor(U / 16)
type ParcelI = number;  // parsel indeksi, işaretli. parcel = floor(cell / 8)
type Deg     = number;  // 0..359, 1 derece adım (yaw)
type Tilt    = 0|1|2|3|4|5; // yerel hangi eksen yukarı bakıyor: 0=+Y (dik), 1=-Y, 2=+X, 3=-X, 4=+Z, 5=-Z
type ScaleQ  = number;  // ölçek çeyrek adım sayısı: 1..12 -> 0.25..3.00. 4 = 1.0
type Level   = -1|0|1|2|3; // arazi yükseklik seviyesi (-1 su)
type ColorIx = number;  // 0..255, palet atlası satır/sütun indeksi (docs/35)
type Count   = number;  // 0..2^31-1
type Uid     = number;  // uint32, oyuncu durumu içinde benzersiz, asla yeniden kullanılmaz
type ContentId = string; // `alan.kategori.isim_nn`
type LocKey  = string;  // yerelleştirme anahtarı
type Vec3U   = [x: U, y: U, z: U];          // y yukarı
type Size3U  = [w: U, h: U, d: U];          // hepsi >= 1
type Aabb    = { min: Vec3U; size: Size3U };
type Obb     = { c: Vec3U; half: Size3U; yaw: Deg };
type Box     = Aabb | Obb;
type GameMs  = number;  // oyun içi oynama süresi (ms, tamsayı); gerçek saat değildir
type WallMs  = number;  // gerçek saat, Unix ms; yalnızca bilgi/etkinlik penceresi/yedek adı için
```

Koordinat çerçevesi:

| Konu | Kural |
|---|---|
| Eksenler | x = doğu, z = güney, y = yukarı (Babylon sol el, y yukarı ile aynı) |
| Köken | Başlangıç 4 parselinin ortak köşesi (0,0). Parsel indeksleri **işaretlidir** |
| 1.0 parsel aralığı | `px, pz` -3..2 (6x6 parsel = 48x48 hücre) |
| 2.0 parsel aralığı | `px, pz` -6..5 (96x96 hücre). int16 U aralığı yeterlidir (-768..767) |
| Nesne konumu | pivot = taban merkezi (docs/48). `pos` o noktanın U koordinatı |
| Dönüş | `yaw` derece tamsayı; `tilt` yalnızca `rotation.axes = "yaw+tilt"` olan ilkel parçalarda 0 dışı |
| Ölçek | eksen başına `ScaleQ`; `scaleClass` LIMITED ise üç eksen eşit olmak zorunda; FIXED ise hepsi 4 |
| Yükseklik | `pos.y` arazi tabanından bağımsız mutlak U. Arazi seviyesi yüksekliği `TERRAIN_STEP_U` (docs/17) |

Türetilmiş (kaydedilmeyen) değerler: dünya matrisi, ayak izi hücreleri, çarpışma kutularının dünya karşılığı, chunk üyeliği. Bunlar her yüklemede tamsayı aritmetiğiyle yeniden hesaplanır; böylece kayıtta tutarsız çift bilgi olamaz.

### 3.2 Kimlik ve ad alanları

Biçim: `alan.kategori.isim_nn`. Düzenli ifade: `^[a-z][a-z0-9]{1,7}\.[a-z][a-z0-9]{1,15}\.[a-z][a-z0-9_]{1,31}_[0-9]{2}$` (yalnızca ASCII küçük harf).

| Alan öneki | Model | Örnek |
|---|---|---|
| `part` | Item (yapı parçası) | `part.basic.block_01` |
| `deco` | Decoration | `deco.garden.bench_01` |
| `item` | Item (diğer: alet, plak, tohum) | `item.music.record_03` |
| `bld` | Building | `bld.home.workshop_01` |
| `cpart` | CharacterPart | `cpart.hat.straw_01` |
| `rcp` | Recipe | `rcp.deco.bench_01` |
| `res` | Resource | `res.raw.wood_01` |
| `cur` | Currency | `cur.soft.sikke_01` |
| `research` | Research | `research.editor.serbest_dondurme_01` (biçim `research.<dal>.<ad>_nn`; ağaç `docs/65`) |
| `qst` | Quest | `qst.story.bottle_01` |
| `evt` | Event | `evt.season.spring_01` |
| `pet` | Pet | `pet.cat.tabby_01` |
| `npc` | NPC | `npc.visitor.sailor_01` |
| `col` | Collection | `col.deco.garden_01` |
| `thm` | Theme | `thm.biome.tropic_01` |
| `iap` | Purchase | `iap.pack.founder_01` |
| `beh` | Canlandır davranışı | `beh.motion.spin_01` |
| `pat` | Desen | `pat.basic.stripe_01` |
| `emb` | Amblem piktogramı | `emb.nature.sea_01` |
| `card` | İlham kartı | `card.idea.bridge_01` |
| `disc` | Keşif | `disc.night.firefly_01` |
| `ach` | Başarım | `ach.create.first_01` |
| `ex` | Gömülü örnek ada | `ex.island.cozy_01` |

Oyuncu tarafı kimlikleri içerik kimliği değildir: `Uid` (uint32 sayaç, `SaveRoot.meta.nextUid`), `playerId`/`deviceId` (UUID v4), `creationId`/`blueprintId`/`drawingId` (`Uid` tabanlı; dışa aktarımda `playerId` ile birlikte küresel benzersiz olur: `<playerId>:<uid>`).

### 3.3 İçerik ortak alanları

```ts
interface ContentBase {
  id: ContentId;            // kalıcı, benzersiz
  ver: number;              // int >= 1; tanımın davranışı/şekli değiştikçe artar
  since: string;            // içerik semver; ilk göründüğü sürüm ("1.0.0")
  pack: string;             // paket adı ("core", "evt_spring", "iap_founder")
  tags: string[];           // küçük harf ASCII; arama, koşul dili, filtre. 1..16 adet
  nameKey: LocKey;          // `item.<id>.name`
  descKey?: LocKey;         // isteğe bağlı; metinsiz derlemede gereksiz olmalı
  unlock?: Condition;       // yoksa baştan açık
  origin: "base" | "research" | "quest" | "event" | "collection" | "paid";
  deprecated?: boolean;     // true ise yeni yerleştirme/üretim listelerinde görünmez
  remapTo?: { id: ContentId; transform?: RemapTransform }; // deprecated ise zorunlu ya da legacyMesh:true
  legacyMesh?: boolean;     // varlık dosyası pakette tutulur, görünüm korunur
}
interface RemapTransform { offset?: Vec3U; yawAdd?: Deg; scaleQ?: [ScaleQ,ScaleQ,ScaleQ]; colorMap?: number[] }
```

Kurallar: `id` değişmez; `ver` yalnızca artar; `remapTo` zinciri döngü içeremez ve en çok 4 adımda canlı bir tanıma varmalıdır; `deprecated` olup `remapTo` ve `legacyMesh` ikisi de boş olan tanım doğrulamadan geçmez.

### 3.4 Veri tanımlı koşul dili

İki ayrı yapı vardır; karıştırılmaz.

**Condition** = durum üzerinde saf yüklem (kilit açma, görünürlük, mağaza uygunluğu). Yan etkisiz, sayaçsız.

```ts
type Condition =
  | { type: "all"; of: Condition[] }                 // 1..8 çocuk, derinlik <= 3
  | { type: "any"; of: Condition[] }
  | { type: "not"; of: Condition }
  | { type: "as_gte"; value: number }                // Ada Seviyesi >=
  | { type: "building"; id: ContentId; level?: number; spec?: string } // bina kurulu ve seviye >=
  | { type: "research"; id: ContentId }              // araştırma tamamlandı
  | { type: "recipe_owned"; id: ContentId }
  | { type: "quest_done"; id: ContentId }
  | { type: "collection_page"; id: ContentId; page: number }
  | { type: "affinity_gte"; affinity: AffinityId; value: number }   // 1..10
  | { type: "parcels_gte"; value: number }
  | { type: "progress_gte"; value: number }         // Emek Puanı toplamı + floor(CP / 5) >=; yalnızca dekor varyantı kilidi (ara açılım, docs/24 §3.12)
  | { type: "placed"; tag?: string; id?: ContentId; count: number; zoneTag?: string } // şu an adada duran
  | { type: "creations_gte"; value: number; minParts?: number }
  | { type: "pet_owned"; id: ContentId }
  | { type: "entitlement"; id: ContentId }           // Purchase kimliği
  | { type: "flag"; key: string }                    // özellik bayrağı
  | { type: "day_phase"; phase: "sunrise"|"day"|"sunset"|"night" }  // oyun içi evre
  | { type: "weather"; kind: "clear"|"rain"|"snow"|"fog" }
  | { type: "season"; season: "spring"|"summer"|"autumn"|"winter" }
  | { type: "event_active"; id: ContentId };
```

**Objective** = olay sayan hedef (görev, etkinlik, başarım, hayvan dostluğu). Sayaç `QuestState.progress` içinde tutulur.

```ts
interface Objective {
  type: ObjectiveType;
  count: number;                 // 1..OBJECTIVE_MAX_COUNT
  mode: "event" | "state";      // event = o andan sonra gerçekleşen eylemleri say; state = adadaki güncel durumu ölç
  id?: ContentId; tag?: string; // süzgeç; ikisi de yoksa tür içindeki her şey sayılır
  where?: Condition;             // ek bağlam (ör. gece iken)
  distinct?: boolean;            // aynı kimlik bir kez sayılır (çeşitlilik)
}
type ObjectiveType =
  | "place" | "remove_to_storage" | "craft" | "gather" | "build" | "upgrade"
  | "unlock_parcel" | "research" | "creation_finish" | "creation_place" | "blueprint_save"
  | "blueprint_build" | "photo_take" | "share_card" | "outfit_change" | "activity_do"
  | "npc_request_done" | "pet_interact" | "discovery_find" | "paint_terrain" | "zone_label"
  | "drawing_make" | "behavior_attach" | "visit_island" | "sell" | "spend" | "earn";
```

Yasaklar (doğrulayıcı, docs/48): gerçek saat veya takvime bağlı koşul yoktur (`Event.window` dışında); "üst üste gün" (seri) ifade edilemez, dilde karşılığı bilinçli olarak yoktur; `count` üst sınırı `OBJECTIVE_MAX_COUNT` (öğütme yasağı, plan §3.10); `mode:"state"` hedefleri geri alınca ilerleme de geri gider (ceza değildir, ölçümdür).

Değerlendirme: `evalCondition(state, content, cond) -> boolean` saf fonksiyon; `Objective` ilerlemesi olay yolundan (docs/46 §3.5) beslenen indirgeyicidir. Bilinmeyen `type` = koşul `false`, hedef ilerlemez, tanılama günlüğüne `condition_unknown_type` yazılır; çökme yok.

### 3.5 Maliyet ve ödül

```ts
interface Cost {
  currencies?: { id: ContentId; n: Count }[];   // yalnızca Sikke, İlham, İnci, etkinlik jetonu
  materials?:  { id: ContentId; n: Count }[];   // Resource
}
type Reward =
  | { kind: "currency"; id: ContentId; n: Count }
  | { kind: "material"; id: ContentId; n: Count }
  | { kind: "recipe";   id: ContentId }
  | { kind: "item";     id: ContentId }          // tarif gerektirmeyen tekil açılım (kozmetik, plak)
  | { kind: "cpart";    id: ContentId }
  | { kind: "pet";      id: ContentId }
  | { kind: "cp";       n: Count }
  | { kind: "affinity_xp"; affinity: AffinityId; n: Count }
  | { kind: "emblem";   id: ContentId }
  | { kind: "card";     id: ContentId };
```

Kurallar: `Cost` içinde İnci yalnızca `origin` kozmetik olan tanımlarda bulunabilir; İnci -> Sikke dönüşümü veren hiçbir `Reward`/`Recipe` tanımlanamaz (doğrulayıcı V-E03). Ödül teslimi idempotenttir: her teslim `grantKey` (kaynak kimliği + adım) ile `Inventory.grants` kümesine yazılır.

### 3.6 Uzay tanımı (her yerleştirilebilir tanımda zorunlu)

Plan §4.2'nin şeması. `Item`, `Decoration` ve `BuildingLevel` bu bloğu taşır.

```ts
interface Spatial {
  footprint: { w: number; d: number; mask?: string[] }; // hücre; mask satırları "1"/"0", uzunluk w, satır sayısı d
  collision: Box[];                  // 1..4 kutu, yerel uzay, U
  visualBounds: Aabb;                // render sınırı; collision'ı kapsar
  height: U;                         // taban-tepe
  placementRule: "ground" | "surface" | "wall" | "water" | "ceiling" | "free";
  layer: 0 | 1 | 2 | 3;              // 0 zemin kaplaması, 1 halı, 2 nesne, 3 asılı
  rotation: { step: 90 | 45 | 15 | 1; axes: "yaw" | "yaw+tilt" };
  scaleClass: "FREE" | "LIMITED" | "FIXED";
  overlapClass: "building" | "solid" | "linear" | "deco" | "small" | "plant" | "flat" | "hanging" | "fx" | "structure" | "ghost";
                                     // TEK TANIM YERİ: ada sınıfları docs/16 §3.3, editör sınıfları (structure, ghost) docs/15;
                                     // çakışma matrisi content/rules/overlap-matrix.json
  selfSupported?: boolean;           // balon, bulut, asılı fener
  sockets?: Socket[];                // 0..24
  interactionPoints?: InteractionPoint[]; // 0..8
  surfaces?: Aabb[];                 // üstüne nesne konabilen düz yüzeyler (masa üstü)
  door?: { pos: Vec3U; yaw: Deg };   // bina giriş noktası; BLOCKED denetimi buradan
  light?: { color: ColorIx; radiusU: U; nightOnly: boolean }; // gece ışık bütçesine girer
  cost: number;                      // Detay Puanı, 1..DETAIL_COST_MAX; derleyici hesaplar, elle yazılmaz
}
interface Socket { id: string; type: SocketType; pos: Vec3U; normal: [number, number, number]; // -1|0|1
                   gender?: "plug" | "hole" | "flat"; }
type SocketType = "flat" | "edge" | "post" | "hole" | "hinge" | "rail" | "hang";
interface InteractionPoint { id: string; kind: "sit" | "use" | "sleep" | "read" | "eat" | "play" | "look" | "stand";
                             pos: Vec3U; yaw: Deg; animKey: string; for: ("player"|"npc"|"pet")[]; }
```

Ölçekle ilişki: `FREE`/`LIMITED` nesnede `collision`, `sockets`, `interactionPoints` konumları çalışma zamanında `ScaleQ/4` ile çarpılıp **aşağı yuvarlanır**, ayak izi **yukarı** yuvarlanır (plan §4.6). Etkileşim noktası olan nesne `FIXED` olmak zorundadır (doğrulayıcı V-P06).

### 3.7 İçerik ile oyuncu durumu ayrımı

| Soru | İçerik | Oyuncu durumu |
|---|---|---|
| Nerede yaşar | `content/` JSON + `assets/` reçete; derlenip pakete girer | `snap-*.mks` kayıt dosyası (docs/39) |
| Kim değiştirir | Geliştirici + içerik derleyici | Yalnızca komutlar (docs/46) |
| Sürüm | `contentVersion` (semver) + tanım başına `ver` | `saveVersion` (tamsayı) |
| Uyum aracı | `remapTo`, `legacyMesh` | `migrations[n -> n+1]` |
| Doğrulama | `pnpm content:build` (docs/48) | Yükleme şeması + makullük denetimi (docs/39) |
| Atıf yönü | İçerik oyuncu durumunu bilmez | Durum içeriğe `ContentId` ile bakar |
| Eksik atıf | Derleme hatası | Yer tutucu veya karantina; asla çökme |

Kayıt dosyasında içerik kimlikleri tekrar etmesin diye **kimlik tablosu** kullanılır: `SaveRoot.idTable: ContentId[]`; nesneler tabloya indeksle (`defIx`) bakar. Tablo yalnızca büyür; yeniden yazımda kullanılmayan girdiler temizlenebilir.

### 3.8 İlişki haritası

```
Currency, Resource  <- Cost/Reward <- Recipe, BuildingLevel, Quest, Event, Collection, Purchase
Recipe      -> inputs: Resource[]           -> output: Item | Decoration | CharacterPart | Resource
Building    -> levels: BuildingLevel[]      -> her seviye: Spatial + unlocks + Cost
BuildingLevel.unlocks -> Recipe | Research | editör aracı | kapasite | eylem
Research    -> unlocks: Item ailesi | editör aracı | Recipe
Quest/Event/Pet.friendship/Achievement -> Objective[] -> (olay yolu)
Collection  -> pages[] -> entries: ContentId[]
Theme       -> varlık değişim tablosu (zemin, ağaç, su, gök)
Purchase    -> grants: Reward[] ; mağaza ürün kimliği (iki mağazada aynı)
NPC         -> appearance: CharacterPart[] + seed ; requests: Objective

Player 1-1 Character, Inventory, Wallet
Player 1-n Island (1.0'da 1) ; Island 1-n IslandZone, IslandObject, BuildingState
IslandObject -> (Item | Decoration | Building) içerik  VEYA  Creation (oyuncu)
Creation    -> parts[] -> Item(part) | Creation (modül, derinlik <= 3)
Blueprint   = Creation'ın taşınabilir, kimlik tablosu gömülü anlık görüntüsü
Drawing     <- Creation.parts[].drawing, Character.outfits[].print, Creation.emblem alternatifi
Friend, Visit, Reaction -> playerId (başka oyuncu) ; 1.0'da boş
IslandSnapshot = Island + kullanılan Creation'lar + Character görünümü ; dışa aktarma ve ziyaret yükü
```

### 3.9 Çevrim içi için şimdiden duran alanlar

| Alan | Model | 1.0 değeri | 1.5+ anlamı |
|---|---|---|---|
| `playerId` | Player | yerel UUID v4 | hesaba bağlanan anahtar |
| `deviceId`, `seq` | SaveRoot.meta | yerel UUID, artan sayaç | sürüm vektörü bileşeni |
| `sync.vector` | SaveRoot.meta | `{[deviceId]: seq}` tek girdili | çok cihaz çatışma tespiti |
| `sync.lastUploadedSeq` | SaveRoot.meta | `null` | son yüklenen anlık görüntü |
| `integrity` | SaveRoot.meta | zincir özeti + sayaçlar yazılır | sunucu makullük denetimi girdisi |
| `wallet.authority` | Wallet | `"local"` | `"server"` |
| `wallet.ledger` | Wallet | son 200 hareket | sunucu uzlaştırması |
| `nameStatus` | Creation, Island, Blueprint | `"local_ok"` veya `"local_blocked"` | `pending/approved/rejected/hidden` |
| `visibility` | Island, Creation, Blueprint | `"private"` | `friends/public` |
| `publish` | Creation, Blueprint | `null` | yayın kimliği, tarih, rapor sayısı |
| `friends[]`, `visits[]`, `reactions[]` | SaveRoot.social | boş dizi | dolu |
| `account` | Player | `{ kind: "local" }` | `guest/linked`, yaş bandı, ebeveyn onayı |
| `relaxations` | Player.settings | cihazda; boş dizi = tam koruma (Çocuk Modu varsayılan durumdur, K14) | ebeveyn hesabıyla eşlenir; sunucu tarafında da uygulanır |
| `origin` | Blueprint | `{ kind: "self" }` veya `{ kind: "import", authorTag }` | yazar `playerId`, yayın kimliği |
| `entitlements[].source` | Wallet | `"store"` | `"store" \| "server" \| "club"` |
| `remoteContent.manifestHash` | SaveRoot.meta | gömülü manifest özeti | CDN manifest özeti |

## 4. Veri

Her model için: şema taslağı, örnek JSON, ilişki. Alan adları İngilizce, açıklama Türkçe. `?` isteğe bağlı alandır.

### 4.1 İçerik modelleri (salt okunur)

#### 4.1.1 Item

Katalogdaki her sahip olunabilir/yerleştirilebilir şeyin tabanı. Yapı parçaları (`kind:"part"`) ve yerleştirilmeyen tekil eşyalar (`kind:"token"`: plak, tohum, çerçeve) bu modeldedir. `Decoration` bunun uzantısıdır (4.1.2).

```ts
interface Item extends ContentBase {
  kind: "part" | "decoration" | "token";
  category: string;                 // katalog kategorisi anahtarı ("basic", "roof", "garden")
  family?: string;                  // parça ailesi; araştırma aileyi açar ("curved", "arch")
  geo?: { recipe: string; params?: Record<string, number> }; // assets/src/<id>.geo.ts + parametre seti
  spatial?: Spatial;                // kind != token ise zorunlu
  free?: boolean;                   // K20: temel parça; malzeme harcamaz. true ise recipe yasak
  recipe?: ContentId;               // Recipe kimliği; free değilse ve token değilse zorunlu
  colorChannels: 0 | 1 | 2 | 3;     // boyanabilir kanal sayısı
  defaultColors: ColorIx[];         // uzunluk = colorChannels
  patternSlots?: 0 | 1;             // desen uygulanabilir mi
  handles?: Handle[];               // şekil tutamaçları (0..6)
  behaviors?: ContentId[];          // takılabilir Canlandır davranışları (beh.*); boşsa hepsi yasak
  openable?: boolean;               // "Aç ve değiştir": kaynak Creation ile birlikte gelir
  sourceBlueprint?: string;         // openable ise gömülü plan dosyası yolu
  material: "wood" | "stone" | "metal" | "fabric" | "glass" | "clay" | "plant" | "paper"; // yerleştirme sesi
  sizeClass: "small" | "medium" | "large"; // üçgen bütçesi sınıfı ve filtre silüeti
}
interface Handle { id: string; kind: "length" | "width" | "height" | "bend" | "taper" | "round" | "pitch" | "span" | "steps";
                   min: number; max: number; step: number; default: number; } // hepsi tamsayı; birim reçetede tanımlı
```

```json
{
  "id": "part.basic.block_01", "ver": 1, "since": "1.0.0", "pack": "core",
  "tags": ["block", "basic", "primitive"], "nameKey": "item.part.basic.block_01.name",
  "origin": "base", "kind": "part", "category": "basic", "family": "primitive",
  "geo": { "recipe": "part.basic.block_01" },
  "free": true, "colorChannels": 1, "defaultColors": [18], "patternSlots": 1,
  "handles": [
    { "id": "round", "kind": "round", "min": 1, "max": 6, "step": 1, "default": 2 }
  ],
  "behaviors": ["beh.motion.spin_01", "beh.motion.bounce_01", "beh.light.blink_01"],
  "material": "clay", "sizeClass": "small",
  "spatial": {
    "footprint": { "w": 1, "d": 1 },
    "collision": [ { "min": [-8, 0, -8], "size": [16, 16, 16] } ],
    "visualBounds": { "min": [-8, 0, -8], "size": [16, 16, 16] },
    "height": 16, "placementRule": "free", "layer": 2,
    "rotation": { "step": 1, "axes": "yaw+tilt" }, "scaleClass": "FREE", "overlapClass": "solid",
    "sockets": [
      { "id": "top",    "type": "flat", "pos": [0, 16, 0], "normal": [0, 1, 0] },
      { "id": "bottom", "type": "flat", "pos": [0, 0, 0],  "normal": [0, -1, 0] },
      { "id": "e", "type": "flat", "pos": [8, 8, 0],  "normal": [1, 0, 0] },
      { "id": "w", "type": "flat", "pos": [-8, 8, 0], "normal": [-1, 0, 0] },
      { "id": "s", "type": "flat", "pos": [0, 8, 8],  "normal": [0, 0, 1] },
      { "id": "n", "type": "flat", "pos": [0, 8, -8], "normal": [0, 0, -1] }
    ],
    "cost": 1
  }
}
```

İlişki: `recipe` -> Recipe; `family` <- Research.unlocks; `behaviors` -> `beh.*`; oyuncu tarafında `Creation.parts[].defIx` ve `IslandObject.defIx` buraya bakar.

#### 4.1.2 Decoration

`Item`'ın `kind:"decoration"` uzantısı. Adaya doğrudan konan hazır nesneler (bank, lamba, ağaç, çit, halı).

```ts
interface Decoration extends Item {
  kind: "decoration";
  spatial: Spatial;                   // zorunlu
  recipe: ContentId;                  // zorunlu (dekor her kopyada malzeme harcar)
  cpValue: number;                    // benzersiz ilk yerleştirmede verilen CP (0..CP_VALUE_MAX)
  theme?: string[];                   // tema etiketleri ("japanese", "beach"); sabit kodlanmış tema yok
  linear?: { kind: "fence" | "wall" | "path" | "hedge"; autoCorner: boolean; pieceLenU: U }; // çizgi-sürükle
  brush?: { density: number; jitterU: U };   // bölge fırçası (1.1); tek mantıksal nesne sayılır
  seasonal?: ("spring"|"summer"|"autumn"|"winter")[];
  ambient?: { animKey: string; soundKey?: string }; // sallanan yaprak, su sesi
}
```

```json
{
  "id": "deco.garden.bench_01", "ver": 2, "since": "1.0.0", "pack": "core",
  "tags": ["bench", "seat", "garden", "wood"], "nameKey": "item.deco.garden.bench_01.name",
  "origin": "base", "kind": "decoration", "category": "garden",
  "geo": { "recipe": "deco.garden.bench", "params": { "lengthU": 32, "legs": 2, "backrest": 1 } },
  "recipe": "rcp.deco.bench_01", "cpValue": 4, "theme": ["cozy", "park"],
  "colorChannels": 2, "defaultColors": [22, 9], "openable": true,
  "sourceBlueprint": "blueprints/deco.garden.bench_01.mbp",
  "material": "wood", "sizeClass": "small",
  "spatial": {
    "footprint": { "w": 2, "d": 1 },
    "collision": [ { "min": [-16, 0, -6], "size": [32, 8, 12] }, { "min": [-16, 8, 4], "size": [32, 10, 2] } ],
    "visualBounds": { "min": [-16, 0, -7], "size": [32, 18, 14] },
    "height": 18, "placementRule": "ground", "layer": 2,
    "rotation": { "step": 15, "axes": "yaw" }, "scaleClass": "FIXED", "overlapClass": "deco",
    "interactionPoints": [
      { "id": "seat_l", "kind": "sit", "pos": [-8, 8, 0], "yaw": 180, "animKey": "sit_bench", "for": ["player", "npc"] },
      { "id": "seat_r", "kind": "sit", "pos": [8, 8, 0],  "yaw": 180, "animKey": "sit_bench", "for": ["player", "npc"] }
    ],
    "cost": 3
  }
}
```

İlişki: `Collection.pages[].entries` dekorları listeler; `Quest` hedefleri `tag` ile yakalar (`{type:"place", tag:"bench"}`); `Theme` dekoru değiştirmez, yalnızca çevre varlıklarını değiştirir.

#### 4.1.3 Building ve BuildingLevel

```ts
interface Building extends ContentBase {
  domain: "home" | "nature" | "knowledge" | "art" | "motion" | "community"; // 6 alan
  role: string;                       // işlev anahtarı ("crafting", "research", "storage")
  maxCount: 1;                        // 1.0: her bina tekil
  levels: BuildingLevel[];            // 1.0: 5 eleman; 1.1: 7
  specializations?: Specialization[]; // L4'te 2 seçenek
  skins?: ContentId[];                // seviyeden bağımsız dış kaplamalar (item token)
  resident?: ContentId;               // binanın çektiği NPC
  affinity?: AffinityId;              // etkinliklerinin beslediği Eğilim
}
interface BuildingLevel {
  level: number;                      // 1..7
  geo: { recipe: string; params?: Record<string, number> }; // silüet seviyeye göre değişir
  spatial: Spatial;                   // ayak izi seviyeyle büyüyebilir
  cost: Cost;                         // L1 = kurma maliyeti
  requires?: Condition;               // AS + araştırma şartı
  unlocks: Unlock[];                  // BOŞ OLAMAZ (V-B01); en az bir "action" içermeli
  capacity?: Record<string, number>;  // ör. { "creation.maxParts": 80, "blueprint.shelf": 10 }
  cpValue: number;
  needsSpec?: boolean;                // true ise yükseltmede uzmanlaşma seçimi zorunlu (yalnızca L4)
}
type Unlock =
  | { kind: "action"; key: string }        // yeni eylem ("craft", "copy", "mirror")
  | { kind: "recipe"; id: ContentId }
  | { kind: "tool";   key: string }        // editör aracı
  | { kind: "family"; key: string }        // parça ailesi
  | { kind: "item";   id: ContentId }      // tekil dekor/parça açılımı (ör. araştırma, docs/65)
  | { kind: "feature"; key: string };      // sistem ("blueprints", "market")
interface Specialization { key: string; nameKey: LocKey; geoParams: Record<string, number>;
                           recipes: ContentId[]; families?: string[]; switchCost: Cost; }
```

```json
{
  "id": "bld.home.workshop_01", "ver": 1, "since": "1.0.0", "pack": "core",
  "tags": ["building", "home", "craft"], "nameKey": "bld.home.workshop_01.name",
  "origin": "base", "unlock": { "type": "as_gte", "value": 4 },
  "domain": "home", "role": "crafting", "maxCount": 1, "affinity": "builder",
  "resident": "npc.master.carpenter_01",
  "levels": [
    { "level": 1, "geo": { "recipe": "bld.home.workshop", "params": { "stage": 1 } },
      "spatial": { "footprint": { "w": 3, "d": 2 },
        "collision": [ { "min": [-24, 0, -16], "size": [48, 20, 32] } ],
        "visualBounds": { "min": [-24, 0, -16], "size": [48, 24, 32] }, "height": 24,
        "placementRule": "ground", "layer": 2, "rotation": { "step": 90, "axes": "yaw" },
        "scaleClass": "FIXED", "overlapClass": "solid", "door": { "pos": [0, 0, 16], "yaw": 0 },
        "interactionPoints": [ { "id": "bench", "kind": "use", "pos": [0, 0, 20], "yaw": 180, "animKey": "craft", "for": ["player"] } ],
        "cost": 12 },
      "cost": { "currencies": [ { "id": "cur.soft.sikke_01", "n": 120 } ], "materials": [ { "id": "res.raw.wood_01", "n": 8 } ] },
      "unlocks": [ { "kind": "action", "key": "craft" }, { "kind": "feature", "key": "creation_editor" } ],
      "capacity": { "creation.maxParts": 40 }, "cpValue": 20 },
    { "level": 2, "geo": { "recipe": "bld.home.workshop", "params": { "stage": 2 } },
      "spatial": { "...": "L1 ile aynı ayak izi, yeni silüet" },
      "cost": { "currencies": [ { "id": "cur.soft.sikke_01", "n": 192 } ], "materials": [ { "id": "res.raw.wood_01", "n": 12 }, { "id": "res.raw.stone_01", "n": 6 } ] },
      "requires": { "type": "as_gte", "value": 6 },
      "unlocks": [ { "kind": "tool", "key": "duplicate" }, { "kind": "tool", "key": "mirror" } ],
      "capacity": { "creation.maxParts": 80 }, "cpValue": 30 }
  ],
  "specializations": [
    { "key": "carpenter", "nameKey": "bld.home.workshop_01.spec.carpenter", "geoParams": { "spec": 1 },
      "recipes": ["rcp.part.carved_01"], "families": ["carved"],
      "switchCost": { "currencies": [ { "id": "cur.soft.sikke_01", "n": 500 } ] } },
    { "key": "smith", "nameKey": "bld.home.workshop_01.spec.smith", "geoParams": { "spec": 2 },
      "recipes": ["rcp.part.wrought_01"], "families": ["wrought"],
      "switchCost": { "currencies": [ { "id": "cur.soft.sikke_01", "n": 500 } ] } }
  ]
}
```

(Örnekteki sayılar docs/10-11 ve ekonomi simülatörüyle kesinleşir; şema örneğidir.)

İlişki: `BuildingLevel.cost` -> Currency/Resource; `unlocks` -> Recipe/araç/aile; oyuncu tarafında `IslandObject` (bina nesnesi) + `BuildingState` (seviye, uzmanlaşma). Seviye değişince `IslandObject.defIx` aynı kalır, `BuildingState.level` değişir; render silüeti `levels[level-1].geo` ile kurar.

#### 4.1.4 CharacterPart

```ts
interface CharacterPart extends ContentBase {
  slot: Slot;                          // 19 yuva
  layer: 0 | 1 | 2 | 4 | 6;            // kabuk kalınlık katmanı (plan §3.5.1): ten 0, iç 1, üst/alt 2, ceket 4, aksesuar 6
  covers: number;                      // bölge bit maskesi (kaplar), uint32
  needs: number;                       // görünür kalması gereken bölgeler (ister), uint32
  hidesSlots: Slot[];                  // takılınca gizlenen yuvalar
  compressSlots?: Slot[];              // gizlemek yerine sıkıştırılmış varyanta geçen yuvalar (şapka -> saç)
  fit:
    | { kind: "shell"; cut: Record<string, number> }              // kesim parametreleri (yaka, kol, etek boyu, bolluk)
    | { kind: "anchor"; frames: AnchorFrame[]; contact: string }  // sert/yarı sert aksesuar
    | { kind: "volume"; recipe: string; params?: Record<string, number> }; // saç, sakal
  rigid?: boolean;                     // true: tek kemiğe rijit bağ (gözlük, şapka, saat)
  colorChannels: 1 | 2 | 3;
  defaultColors: ColorIx[];
  printSlot?: boolean;                 // Resim Tahtası baskısı alır (tişört)
  rigVersion: number;                  // ortak iskelet sürümü
  for: ("player" | "npc")[];
  recipe?: ContentId;                  // Terzi zanaatı
}
type Slot = "hair" | "beard" | "brow" | "eyes" | "face" | "skin" | "top" | "jacket" | "bottom" | "shoes"
          | "hat" | "glasses" | "earring" | "necklace" | "wrist" | "bag" | "mask" | "back" | "effect";
type AnchorFrame = "headTop" | "forehead" | "noseBridge" | "ear_l" | "ear_r" | "neck" | "shoulder_l" | "shoulder_r"
                 | "back" | "waist" | "wrist_l" | "wrist_r" | "hand_l" | "hand_r" | "foot_l" | "foot_r";
```

```json
{
  "id": "cpart.glasses.round_01", "ver": 1, "since": "1.0.0", "pack": "core",
  "tags": ["glasses", "round"], "nameKey": "cpart.glasses.round_01.name", "origin": "base",
  "slot": "glasses", "layer": 6, "covers": 16, "needs": 0, "hidesSlots": [],
  "fit": { "kind": "anchor", "frames": ["noseBridge", "ear_l", "ear_r"], "contact": "three_point" },
  "rigid": true, "colorChannels": 2, "defaultColors": [40, 3], "rigVersion": 1, "for": ["player", "npc"]
}
```

İlişki: `Character.outfits[].parts[slot]` -> CharacterPart; `NPC.appearance` aynı modeli kullanır; oturma kuralları ve bölge bit tablosu docs/12-13; oturma testi docs/49 §3.10.

#### 4.1.5 Recipe

```ts
interface Recipe extends ContentBase {
  station: ContentId | "none";        // hangi binada üretilir; "none" = yerleştirme anında harcanır
  stationLevel?: number;
  spec?: string;                      // uzmanlaşma şartı
  inputs: { id: ContentId; n: Count }[];  // 1..4 Resource
  coin?: Count;                       // Sikke bedeli
  inspire?: Count;                    // İlham bedeli (özel tarifler)
  output: { kind: "placeable" | "cpart" | "resource"; id: ContentId; n: Count };
  consume: "per_copy" | "once";       // per_copy: her kopyada malzeme; once: bir kez üret, kalıcı sahiplik (kıyafet)
  refund: 100;                        // kaldırmada iade yüzdesi; 1.0'da sabit 100 (plan §3.8)
}
```

```json
{
  "id": "rcp.deco.bench_01", "ver": 1, "since": "1.0.0", "pack": "core", "tags": ["craft", "garden"],
  "nameKey": "rcp.deco.bench_01.name", "origin": "base",
  "unlock": { "type": "building", "id": "bld.home.workshop_01", "level": 1 },
  "station": "none", "inputs": [ { "id": "res.proc.plank_01", "n": 2 } ], "coin": 10,
  "output": { "kind": "placeable", "id": "deco.garden.bench_01", "n": 1 }, "consume": "per_copy", "refund": 100
}
```

İlişki: `Inventory.recipes` sahip olunan tarif kimliklerini tutar ("sahip olunan tarif" modeli); dekor ve özel parçalar stok sayısı olarak tutulmaz, yerleştirme komutu tarifi uygular ve malzemeyi düşer. Süre alanı yoktur (K15).

#### 4.1.6 Resource

```ts
interface Resource extends ContentBase {
  class: "raw" | "processed";          // ham: odun, taş, lif, metal, kristal, kil; işlenmiş: tahta, tuğla, kumaş, cam
  baseCap: Count;                      // Depo L0 tavanı
  capPerDepotLevel: Count;             // Depo seviyesi başına ek tavan
  sellCoin: Count;                     // Pazar satış kuru (düşük)
  buyCoin?: Count;                     // Sikke -> malzeme kuru; yoksa satın alınamaz
  buyLimitPerCycle?: Count;            // oyun içi gün döngüsü başına sınır (bkz. §7 not)
  nodes?: string[];                    // toplandığı kaynak noktası türleri
  geo: { recipe: string };             // ikon ve dünya görünümü
}
```

```json
{
  "id": "res.raw.wood_01", "ver": 1, "since": "1.0.0", "pack": "core", "tags": ["raw", "wood"],
  "nameKey": "res.raw.wood_01.name", "origin": "base", "class": "raw",
  "baseCap": 40, "capPerDepotLevel": 40, "sellCoin": 2, "buyCoin": 6, "buyLimitPerCycle": 10,
  "nodes": ["tree"], "geo": { "recipe": "res.raw.wood" }
}
```

İlişki: `Inventory.materials[id]` miktarı; `Recipe.inputs`, `Cost.materials`. Tavan = `baseCap + capPerDepotLevel * depoSeviyesi`. 10 malzemenin listesi docs/23.

#### 4.1.7 Currency

```ts
interface Currency extends ContentBase {
  role: "soft" | "unlock" | "premium" | "event";
  cap?: { base: Count; byBuildingLevel?: { building: ContentId; caps: Count[] } }; // İlham: 100 -> 300 (Kütüphane L1-L5)
  module: "wallet";                    // tüm para birimleri Wallet.currencies'tedir (plan §7.3)
  purchasable: boolean;                // 1.0'da hepsi false
  convertTo?: never;                   // şemada yok: İnci -> Sikke tanımlanamaz
  expiresWithEvent?: ContentId;        // jeton; etkinlik bitince Sikke'ye çevrilir
  convertOnExpire?: { to: ContentId; rateNum: number; rateDen: number };
  hudVisible: "always" | "shop_only" | "event_only";
}
```

```json
[
  { "id": "cur.soft.sikke_01", "ver": 1, "since": "1.0.0", "pack": "core", "tags": ["currency"], "nameKey": "cur.soft.sikke_01.name",
    "origin": "base", "role": "soft", "module": "wallet", "purchasable": false, "hudVisible": "always" },
  { "id": "cur.unlock.ilham_01", "ver": 1, "since": "1.0.0", "pack": "core", "tags": ["currency"], "nameKey": "cur.unlock.ilham_01.name",
    "origin": "base", "role": "unlock", "module": "wallet", "purchasable": false, "hudVisible": "always",
    "cap": { "base": 100, "byBuildingLevel": { "building": "bld.knowledge.library_01", "caps": [120, 160, 200, 250, 300] } } },
  { "id": "cur.premium.inci_01", "ver": 1, "since": "1.0.0", "pack": "core", "tags": ["currency"], "nameKey": "cur.premium.inci_01.name",
    "origin": "base", "role": "premium", "module": "wallet", "purchasable": false, "hudVisible": "shop_only" }
]
```

İlişki: Sikke, İlham, İnci ve etkinlik jetonu `Wallet.currencies` içindedir (plan §7.3); 1.5'te yalnızca İnci ve yetkiler sunucu-otoriter olur. Etkinlik jetonu `Event.token` ile tanımlanır, etkinlik bitiminde çevrilir. İlham tavanı Kütüphane seviyesine bağlıdır (docs/24 §3.6).

#### 4.1.8 Research

Kütüphane araştırma ağacının düğümü. Tam ağaç (6 dal, düğümler, bedeller, ön koşullar) `docs/65`.

```ts
interface Research extends ContentBase {
  branch: "yapi" | "editor" | "renk" | "arazi" | "doga" | "yasam"; // docs/65 6 dal
  tier: 1 | 2 | 3 | 4 | 5 | 6 | 7;    // kademe; Kütüphane seviyesi şartı bundan türetilir (I-V 1.0, VI 1.1, VII 1.2)
  requires: ContentId[];              // ön koşul düğümleri (aynı dalda önceki düğüm)
  minAs: number;                      // AS şartı
  cost: { inspire: Count };           // yalnızca İlham; kademe bedeli docs/24 §3.6
  unlocks: Unlock[];                  // araç, aile, tarif; "güç" açamaz, mevcut hiçbir şeyi kapatamaz (K20)
  editorTier?: "easy" | "free" | "master"; // açtığı aracın göründüğü editör kademesi
}
```

```json
{ "id": "research.editor.serbest_dondurme_01", "ver": 1, "since": "1.0.0", "pack": "core", "tags": ["research", "tool"],
  "nameKey": "research.editor.serbest_dondurme_01.name", "origin": "base", "branch": "editor", "tier": 2, "minAs": 9,
  "requires": ["research.editor.canlandirma_01"], "cost": { "inspire": 40 },
  "unlocks": [ { "kind": "tool", "key": "tilt" } ], "editorTier": "master" }
```

#### 4.1.9 Quest

```ts
interface Quest extends ContentBase {
  kind: "tutorial" | "story" | "building" | "collection" | "explore" | "craft" | "social" | "creative" | "season" | "daily";
  giver?: ContentId;                  // NPC
  steps: QuestStep[];                 // 1..5 (hikâye: sakin başına 5 adım)
  rewards: Reward[];                  // son adım ödülü
  repeat: "once" | "pool";            // pool: günlük 3 öneri havuzu; seri yok, birikmez
  optional: true;                     // her görev atlanabilir; reddetmenin cezası yok
  priority: number;                   // HUD'daki tek balonda hangisi görünür (0..100)
  picture: { target: ContentId | string; rewardIcon: ContentId | string }; // resimli görev balonu (K18)
}
interface QuestStep { id: string; objectives: Objective[]; hint?: { camTarget?: string; ghostKey?: string };
                      rewards?: Reward[]; }
```

```json
{
  "id": "qst.story.sailor_02", "ver": 1, "since": "1.0.0", "pack": "core", "tags": ["story", "cafe"],
  "nameKey": "qst.story.sailor_02.name", "origin": "base",
  "unlock": { "type": "all", "of": [ { "type": "building", "id": "bld.community.cafe_01" }, { "type": "quest_done", "id": "qst.story.sailor_01" } ] },
  "kind": "story", "giver": "npc.visitor.sailor_01", "repeat": "once", "optional": true, "priority": 60,
  "picture": { "target": "deco.garden.bench_01", "rewardIcon": "rcp.deco.lantern_01" },
  "steps": [
    { "id": "s1", "objectives": [ { "type": "place", "mode": "state", "tag": "bench", "count": 1,
        "where": { "type": "placed", "tag": "sea_view", "count": 1 } } ],
      "hint": { "ghostKey": "place_near_shore" } }
  ],
  "rewards": [ { "kind": "recipe", "id": "rcp.deco.lantern_01" }, { "kind": "currency", "id": "cur.soft.sikke_01", "n": 80 } ]
}
```

İlişki: oyuncu tarafında `QuestState`; ödüller `Reward`; hedefler olay yolundan beslenir.

#### 4.1.10 Event

```ts
interface Event extends ContentBase {
  template: "season" | "festival" | "creative_week";
  window: { startMonth: number; startDay: number; days: number; repeatYearly: boolean; hemisphereFlip?: boolean };
                                      // cihaz tarihine göre açılır; tek gerçek-saat koşulu burada
  theme?: ContentId;
  questChain: ContentId[];
  token?: { currency: ContentId; convertRateNum: number; convertRateDen: number };
  shop: { id: ContentId; cost: Cost }[];       // etkinlik dükkânı
  tempDecor?: { id: ContentId; autoPlace?: boolean }[]; // geçici dekor; bitince kaldırılır, oyuncu nesnelerine dokunmaz
  photoTask?: Objective;
  collectionPage?: { collection: ContentId; page: number };
  memoryShop: true;                   // kaçırılan eşya Anı Dükkânı'nda geri gelir; sabit true
  weeklyThemes?: { key: string; picture: string }[]; // creative_week
}
```

```json
{
  "id": "evt.season.spring_01", "ver": 1, "since": "1.0.0", "pack": "evt_spring", "tags": ["season", "spring"],
  "nameKey": "evt.season.spring_01.name", "origin": "event", "template": "season",
  "window": { "startMonth": 3, "startDay": 20, "days": 28, "repeatYearly": true, "hemisphereFlip": true },
  "questChain": ["qst.season.spring_01", "qst.season.spring_02", "qst.season.spring_03"],
  "token": { "currency": "cur.event.petal_01", "convertRateNum": 5, "convertRateDen": 1 },
  "shop": [ { "id": "deco.spring.blossom_01", "cost": { "currencies": [ { "id": "cur.event.petal_01", "n": 12 } ] } } ],
  "photoTask": { "type": "photo_take", "mode": "event", "tag": "blossom", "count": 1 },
  "collectionPage": { "collection": "col.season.spring_01", "page": 1 }, "memoryShop": true
}
```

İlişki: `EventState` (oyuncu) jeton ve ilerlemeyi tutar. Paket biçimi 1.5'te CDN'den aynı şemayla gelir (docs/28, docs/48 §3.9).

#### 4.1.11 Pet

```ts
interface Pet extends ContentBase {
  species: "cat" | "dog" | "bird" | "rabbit" | "turtle" | "duck" | string;
  proxy: string;                      // tür beden vekili ve çerçeve seti (docs/21)
  friendship: { steps: { objectives: Objective[]; picture: string }[] }; // görünür, belirli yol; rastgelelik yok
  paid?: ContentId;                   // Purchase; varsa doğrudan fiyatlıdır
  behaviors: ("follow" | "sleep" | "play" | "sit" | "explore")[];
  accessorySlots: Slot[];             // hayvan kozmetiği
  colorChannels: 1 | 2;
  defaultColors: ColorIx[];
}
```

```json
{
  "id": "pet.cat.tabby_01", "ver": 1, "since": "1.0.0", "pack": "core", "tags": ["pet", "cat"],
  "nameKey": "pet.cat.tabby_01.name", "origin": "quest", "species": "cat", "proxy": "cat_v1",
  "friendship": { "steps": [ { "picture": "res.food.fish_01",
      "objectives": [ { "type": "pet_interact", "mode": "event", "id": "pet.cat.tabby_01", "tag": "feed_fish", "count": 5 } ] } ] },
  "behaviors": ["follow", "sleep", "play"], "accessorySlots": ["hat", "necklace"],
  "colorChannels": 2, "defaultColors": [30, 4]
}
```

İlişki: `PetState`; en çok 3 aktif hayvan (`Island.activePets`). Kumar yok: `friendship` her zaman toplam sayaçtır, asla "üst üste".

#### 4.1.12 NPC

```ts
interface NPC extends ContentBase {
  role: "visitor" | "merchant" | "master" | "artist" | "scientist" | "musician" | "explorer" | "child" | "guest";
  appearance: { parts: Partial<Record<Slot, ContentId>>; colors: Partial<Record<Slot, ColorIx[]>>; variationSeed?: number };
  home?: ContentId;                   // bağlı bina
  schedule: { phase: "sunrise"|"day"|"sunset"|"night"; want: InteractionPoint["kind"]; tag?: string }[]; // program satırları
  requests?: { id: string; objectives: Objective[]; rewards: Reward[]; picture: string; weight: number }[];
  story?: ContentId[];                // 5 adımlık öykü görevleri
  voice: string;                      // mırıltı dili ses seti
  arrival: "boat" | "walk" | "balloon";
}
```

```json
{
  "id": "npc.visitor.sailor_01", "ver": 1, "since": "1.0.0", "pack": "core", "tags": ["npc", "visitor"],
  "nameKey": "npc.visitor.sailor_01.name", "origin": "base",
  "unlock": { "type": "building", "id": "bld.community.cafe_01" }, "role": "visitor",
  "appearance": { "parts": { "hair": "cpart.hair.short_02", "top": "cpart.top.stripe_01", "hat": "cpart.hat.sailor_01" },
                  "colors": { "top": [14, 2] }, "variationSeed": 7 },
  "home": "bld.community.cafe_01",
  "schedule": [ { "phase": "day", "want": "sit", "tag": "cafe" }, { "phase": "sunset", "want": "look", "tag": "sea_view" } ],
  "requests": [ { "id": "r1", "picture": "deco.garden.bench_01", "weight": 10,
      "objectives": [ { "type": "place", "mode": "state", "tag": "bench", "count": 1 } ],
      "rewards": [ { "kind": "currency", "id": "cur.soft.sikke_01", "n": 40 } ] } ],
  "story": ["qst.story.sailor_01", "qst.story.sailor_02"], "voice": "mumble_low", "arrival": "boat"
}
```

İlişki: `NpcState` (dostluk, öykü adımı, bekleyen istek); simülasyon modeli docs/20.

#### 4.1.13 Collection

```ts
interface Collection extends ContentBase {
  kind: "furniture" | "decor" | "clothing" | "hair" | "pet" | "building" | "material" | "theme" | "music"
      | "discovery" | "achievement" | "creation";
  pages: { page: number; entries: ContentId[]; rewards: Reward[]; pictureKey: string }[];
  dynamic?: "player_creations";       // Yaratımlar sayfası: girdiler oyuncu durumundan gelir
}
```

```json
{
  "id": "col.deco.garden_01", "ver": 1, "since": "1.0.0", "pack": "core", "tags": ["collection"],
  "nameKey": "col.deco.garden_01.name", "origin": "base", "kind": "decor",
  "pages": [ { "page": 1, "pictureKey": "col_garden_1",
      "entries": ["deco.garden.bench_01", "deco.garden.lamp_01", "deco.garden.fence_01", "deco.garden.pot_01"],
      "rewards": [ { "kind": "cp", "n": 25 }, { "kind": "currency", "id": "cur.premium.inci_01", "n": 5 },
                   { "kind": "cpart", "id": "cpart.hat.straw_01" } ] } ]
}
```

İlişki: `CollectionState.found` kümesi; girdi "bulundu" sayılma kuralı türe göre (yerleştirildi, üretildi, keşfedildi) docs/26.

#### 4.1.14 Theme

```ts
interface Theme extends ContentBase {
  swaps: { ground: Record<string, string>; tree: Record<string, string>; water: string; sky: string; fogColor: ColorIx };
  lut: Record<"sunrise"|"day"|"sunset"|"night", string>; // renk eğrisi anahtarı
  ambience: { musicLayer: string; ambientKey: string };
  paid?: ContentId;
  perParcel: true;                    // parsel bazında uygulanabilir
}
```

```json
{ "id": "thm.biome.tropic_01", "ver": 1, "since": "1.0.0", "pack": "core", "tags": ["theme", "tropic"],
  "nameKey": "thm.biome.tropic_01.name", "origin": "base",
  "swaps": { "ground": { "grass": "grass_tropic", "sand": "sand_white" }, "tree": { "tree_generic": "palm" },
             "water": "water_turquoise", "sky": "sky_tropic", "fogColor": 61 },
  "lut": { "sunrise": "lut_tropic_a", "day": "lut_tropic_b", "sunset": "lut_tropic_c", "night": "lut_tropic_d" },
  "ambience": { "musicLayer": "layer_tropic", "ambientKey": "amb_waves" }, "perParcel": true }
```

İlişki: `Island.parcels[].theme`. Tema yerleşime ve ilerlemeye dokunmaz; yalnızca varlık değişim tablosudur.

#### 4.1.15 Purchase

```ts
interface Purchase extends ContentBase {
  productId: string;                  // iki mağazada aynı ("iap.pack.founder_01")
  type: "non_consumable";             // 1.0'da tek değer; "consumable" | "subscription" 1.5+
  grants: Reward[];                   // tam içerik listesi; mağazada aynen gösterilir
  section: "cosmetic" | "decor" | "theme" | "pet" | "creator" | "bundle" | "season" | "ticket";
  oneTime?: boolean;                  // Kurucu Paketi
  priceTier: string;                  // mağaza fiyat kademesi; gerçek fiyat mağazadan okunur
  parentGate: true;                   // sabit true
  refundPolicy: "keep_placed" | "revoke_unplaced"; // iade halinde (plan madde 72)
}
```

```json
{ "id": "iap.pack.founder_01", "ver": 1, "since": "1.0.0", "pack": "core", "tags": ["iap", "bundle"],
  "nameKey": "iap.pack.founder_01.name", "origin": "paid", "productId": "iap.pack.founder_01",
  "type": "non_consumable", "section": "bundle", "oneTime": true, "priceTier": "tier_5", "parentGate": true,
  "refundPolicy": "keep_placed",
  "grants": [ { "kind": "recipe", "id": "rcp.deco.founder_statue_01" }, { "kind": "cpart", "id": "cpart.hat.founder_01" },
              { "kind": "pet", "id": "pet.bird.canary_01" } ] }
```

İlişki: `Wallet.entitlements[]` ve `PurchaseRecord`. `grants` içinde `currency` (İnci dahil) 1.0'da yasak: tüketilen ürün yok (V-E05).

### 4.2 Oyuncu durumu modelleri

#### 4.2.1 SaveRoot (kayıt yükünün kökü)

```ts
interface SaveRoot {
  meta: {
    saveVersion: number; contentVersion: string; appBuild: number;
    playerId: string; deviceId: string; deviceHistory: string[];   // eski deviceId'ler (OS yedeğinden dönüş)
    playerHistory?: string[];       // içe aktarmayla değişen eski playerId'ler (docs/39 §3.10)
    seq: number;                    // son uygulanan komut sırası
    nextUid: Uid;
    createdAt: WallMs; writtenAt: WallMs; playTimeMs: GameMs;
    sync: { vector: Record<string, number>; lastUploadedSeq: number | null };
    integrity: { prevHash: string; commandCount: number; earned: Record<string, number>; spent: Record<string, number>;
                 tampered?: boolean;       // HMAC tutmadı (docs/39 §3.2.2); 1.0'da yaptırım yok
                 debugTouched?: boolean }; // debug.* komutu görmüş kayıt (docs/51 §3.6)
    remoteContent: { manifestHash: string };
    rng: { seed: number; counter: number };                        // deterministik rastgelelik durumu
    clock: { cycleMs: GameMs; dayCount: number; phaseOverride?: string; weatherOverride?: string }; // Gök Kadranı
  };
  idTable: ContentId[];
  player: Player; character: Character; inventory: Inventory; wallet: Wallet;
  islands: Island[];                // 1.0: uzunluk 1
  creations: Creation[]; blueprints: Blueprint[]; drawings: Drawing[]; palettes: Palette[];
  buildings: BuildingState[]; world: WorldState;
  quests: QuestState; collections: CollectionState; research: { done: number[] /* defIx */ };
  pets: PetState[]; npcs: NpcState[]; events: EventState[];
  social: { friends: Friend[]; visits: Visit[]; reactions: Reaction[]; blocked: string[] };
  purchases: PurchaseRecord[];
  trash: TrashEntry[];              // Geri Dönüşüm Kutusu (en çok 200)
  undo: UndoEntry[];                // son 20 adım (docs/39, docs/46)
  journal: LogEntry[];              // Ada Günlüğü sayfa kayıtları (fotoğraf dosya atfı)
  quarantine: QuarantineEntry[];    // docs/39 §3.8
  stats: Record<string, number>;    // başarım sayaçları
}
```

Bölüm sırası sabittir (bayt-eşit yeniden yazım için, docs/39 §3.2).

#### 4.2.2 Player

```ts
interface Player {
  id: string;                       // = meta.playerId
  account: { kind: "local" } | { kind: "guest"; uid: string } | { kind: "linked"; uid: string; ageBand: "child" | "teen" | "adult" };
  displayName?: { text?: string; emblem: [number, number, number]; status: NameStatus }; // emblem: emb.* defIx
  settings: {
    locale: string; labels: boolean; voiceGuide: boolean;
    relaxations: ("freeTextNames" | "shareSheet" | "importExport")[]; // K14: Çocuk Modu varsayılan; ebeveyn kapısından tek tek gevşetilir, tek dokunuşla sıfırlanır
    handed: "left" | "right"; textScale: number;   // 85..150
    reducedMotion: boolean; reducedEffects: boolean; highContrast: boolean; haptics: 0 | 1 | 2;
    volume: Record<"music"|"ambient"|"ui"|"build"|"character"|"env"|"event", number>; // 0..100
    quality: "auto" | "low" | "mid" | "high"; dragMode: "drag" | "tap_tap"; snapYaw15: boolean;
    watermark: boolean; seasonMode: "auto" | "north" | "south" | "fixed"; monthlySpendLimit?: number;
    backupNudge: boolean;
  };
  flags: Record<string, boolean>;   // öğretici adımları, görülen "yeni" rozetleri
  tier: "easy" | "free" | "master"; // editör kademesi tercihi
}
type NameStatus = "local_ok" | "local_blocked" | "pending" | "approved" | "rejected" | "hidden";
```

```json
{ "id": "5b1c2a9e-0f3d-4a7b-9c11-2e8f6d4a1b70", "account": { "kind": "local" },
  "displayName": { "text": "Deniz", "emblem": [12, 40, 7], "status": "local_ok" },
  "settings": { "locale": "tr", "relaxations": [], "labels": true, "voiceGuide": false, "handed": "right", "textScale": 100,
    "reducedMotion": false, "reducedEffects": false, "highContrast": false, "haptics": 2,
    "volume": { "music": 70, "ambient": 80, "ui": 80, "build": 90, "character": 80, "env": 80, "event": 80 },
    "quality": "auto", "dragMode": "drag", "snapYaw15": true, "watermark": true, "seasonMode": "auto", "backupNudge": true },
  "flags": { "tut.first_place": true }, "tier": "easy" }
```

İlişki: 1-1 `Character`, `Inventory`, `Wallet`; 1-n `Island`. Yetkiler ve para birimleri `Wallet`'tadır; `Player.entitlements` yoktur (G0'da kapatıldı, plan §7.3).

#### 4.2.3 Character

```ts
interface Character {
  body: { skin: ColorIx; proportions: 0 };       // 1.0: tek oran seti
  current: Outfit;
  outfits: Outfit[];                              // kayıtlı kıyafet yuvaları (Ev L1–L5: 2/4/6/8/10)
  affinities: Record<AffinityId, { level: number; xp: number }>;  // 10 Eğilim, seviye 1..10
  idleSet: string; walkSet: string; emotes: number[];             // açılmış emote defIx
  pos: Vec3U; yaw: Deg;                                           // adadaki konum
}
interface Outfit { name?: string; emblem?: [number, number, number];
                   parts: Partial<Record<Slot, number>>;          // defIx
                   colors: Partial<Record<Slot, ColorIx[]>>;
                   print?: { slot: Slot; drawingId: Uid }; }
type AffinityId = "curious" | "creative" | "sporty" | "musical" | "explorer" | "collector" | "builder" | "foodie" | "scientist" | "artist";
```

```json
{ "body": { "skin": 52, "proportions": 0 },
  "current": { "parts": { "hair": 3, "top": 8, "bottom": 11, "shoes": 14, "glasses": 21 },
               "colors": { "hair": [33], "top": [14, 2] }, "print": { "slot": "top", "drawingId": 1042 } },
  "outfits": [],
  "affinities": { "curious": { "level": 2, "xp": 30 }, "creative": { "level": 3, "xp": 12 }, "sporty": { "level": 1, "xp": 0 },
    "musical": { "level": 1, "xp": 5 }, "explorer": { "level": 2, "xp": 8 }, "collector": { "level": 1, "xp": 0 },
    "builder": { "level": 3, "xp": 40 }, "foodie": { "level": 1, "xp": 0 }, "scientist": { "level": 1, "xp": 0 }, "artist": { "level": 2, "xp": 3 } },
  "idleSet": "idle_default", "walkSet": "walk_default", "emotes": [70, 71], "pos": [40, -8, 0], "yaw": 180 }
```

İlişki: `parts` -> CharacterPart (sahiplik `Inventory.cparts`); `print` -> Drawing. Kişilik ("en yüksek 3") türetilir, kaydedilmez.

#### 4.2.4 Inventory

```ts
interface Inventory {
  materials: Record<string, Count>;   // Resource defIx -> miktar; 0 <= n <= tavan
  recipes: number[];                  // sahip olunan tarif defIx (sıralı, benzersiz)
  items: number[];                    // tekil açılımlar (token)
  cparts: number[];                   // sahip olunan karakter parçaları
  favorites: number[]; recent: number[];   // katalog rafları (recent en çok 24)
  seenNew: number[];                  // "yeni" rozeti görülenler
  grants: string[];                   // idempotent ödül anahtarları
  nodes: Record<string, number>;      // kaynak noktası doluluk sayaçları (oynadıkça yenilenir)
  marketCycle: { refreshIx: number; bought: Record<string, Count> }; // Pazar rafı: her 150 EP'de yenilenir (docs/24 §3.10), gün değil
}
```

```json
{ "materials": { "5": 18, "6": 7, "9": 2 },
  "recipes": [20, 21, 25], "items": [], "cparts": [3, 8, 11, 14, 21], "favorites": [20], "recent": [20, 40, 41],
  "seenNew": [20, 21], "grants": ["qst.story.sailor_01#end"], "nodes": { "tree@3": 4 },
  "marketCycle": { "refreshIx": 12, "bought": { "5": 6 } } }
```

İlişki: stok sayısı yalnızca malzemede (burada) ve para biriminde (`Wallet.currencies`) vardır. Dekor/parça stok olarak tutulmaz; bu sayede "çoğaltma hatası" sınıfı yalnızca `materials` üzerinde denetlenir (negatif olamaz, tavanı aşamaz).

#### 4.2.5 Wallet

```ts
interface Wallet {
  authority: "local" | "server";
  currencies: Record<string, Count>; // anahtar = Currency defIx metni: Sikke, İlham, İnci, etkinlik jetonu
  entitlements: { id: number /* Purchase defIx */; source: "store" | "server" | "club"; at: WallMs }[]; // önbellek süresizdir; çevrim içiyken sessizce yenilenir
  ledger: { seq: number; kind: "earn" | "spend" | "refund"; n: Count; reason: string; at: GameMs }[]; // son 200
  pendingUndo?: { ledgerSeq: number; untilPlayMs: GameMs };   // İnci harcaması 3 dk geri al penceresi (oynama süresiyle)
}
```

Tek yazma yolu `wallet.*` ve `economy.*` komutlarıdır (docs/46 §3.7). 1.5'te İnci ve yetkiler sunucu-otoriter uygulamayla değişir; `SaveRoot` içindeki değerleri önbellek olur. `pendingUndo` güvenlik gecikmesidir; K15 "0 zamanlayıcı" kuralını ihlal etmez.

#### 4.2.6 Island, IslandZone, IslandObject

```ts
interface Island {
  id: Uid; kind: "home" | "second" | "seasonal";     // 1.0: yalnızca home
  name: { text?: string; emblem: [number, number, number]; status: NameStatus };
  visibility: "private" | "friends" | "public";
  level: number; cp: number;                         // AS 1..40, Canlılık Puanı
  parcels: Parcel[];
  terrain: TerrainChunk[];                           // parsel başına
  zones: IslandZone[];
  objects: IslandObjectTuple[];                      // sıkı dizi; bkz. aşağı
  objectExtra: Record<string, ObjectExtra>;          // anahtar = uid; yalnızca ek durumu olanlar
  activePets: Uid[];                                 // en çok 3
  detail: { used: number; cap: number };             // Detay Puanı; used türetilir, denetim için yazılır
  uniqueSeen: number[];                              // CP verilmiş benzersiz defIx kümesi
  layouts?: { name: string; snapshotRef: string }[]; // yedek düzenler (1.1)
}
interface Parcel { px: ParcelI; pz: ParcelI; order: number; theme?: number; discovery?: { defIx: number; found: boolean } }
interface TerrainChunk { px: ParcelI; pz: ParcelI;
  height: string;   // 64 hücre, hücre başına 3 bit paketlenmiş, base64 (24 bayt)
  paint: string;    // 64 hücre, hücre başına 1 bayt zemin boyası indeksi, RLE + base64
  ramps?: number[]; // rampa kenar bitleri
}
interface IslandZone { id: Uid; label: { text?: string; emblem: [number, number, number]; status: NameStatus };
  tag: string;                      // müzik/ambiyans anahtarı ("sport", "garden"); bonus yok
  cells: string;                    // hücre kümesi, RLE bit maskesi (parsel sırasına göre)
  color: ColorIx; }
// Sıkı nesne kaydı: MessagePack dizisi, alan adı yok. ~24-40 bayt.
type IslandObjectTuple = [
  uid: Uid, ref: number,            // ref >= 0: idTable indeksi (Item|Decoration|Building); ref < 0: -(creationId)
  x: U, y: U, z: U, yaw: Deg, tilt: Tilt,
  sx: ScaleQ, sy: ScaleQ, sz: ScaleQ,
  c0: ColorIx, c1: ColorIx, c2: ColorIx,
  flags: number                     // bit0 kilitli, bit1 gizli, bit2 geçici(etkinlik), bit3 miras, bit4 karantinadan dönmüş
];
interface ObjectExtra { group?: Uid; pattern?: { defIx: number; scaleQ: ScaleQ; color: ColorIx };
  handles?: Record<string, number>; drawingId?: Uid; zone?: Uid; parent?: Uid /* yüzeyine konduğu nesne */;
  link?: { kind: "fence" | "path"; next?: Uid } }
```

```json
{
  "id": 1, "kind": "home",
  "name": { "text": "Rüya Adası", "emblem": [12, 40, 7], "status": "local_ok" }, "visibility": "private",
  "level": 5, "cp": 910,
  "parcels": [ { "px": -1, "pz": -1, "order": 0 }, { "px": 0, "pz": -1, "order": 1 }, { "px": -1, "pz": 0, "order": 2 },
               { "px": 0, "pz": 0, "order": 3 }, { "px": 1, "pz": 0, "order": 4, "theme": 90, "discovery": { "defIx": 95, "found": true } } ],
  "terrain": [ { "px": 0, "pz": 0, "height": "kkmSSZJJkkmSSZJJkkmSSZJJkkmSSZJJ", "paint": "QAE=" } ],
  "zones": [ { "id": 301, "label": { "emblem": [3, 18, 9], "status": "local_ok" }, "tag": "garden", "cells": "AAgQ", "color": 27 } ],
  "objects": [
    [1001, 20, 40, 0, 24, 90, 0, 4, 4, 4, 22, 9, 0, 0],
    [1002, 31, -24, 0, -8, 0, 0, 4, 4, 4, 18, 0, 0, 0],
    [1003, -17, 72, 0, 40, 45, 0, 4, 4, 4, 0, 0, 0, 0]
  ],
  "objectExtra": { "1001": { "zone": 301 } },
  "activePets": [], "detail": { "used": 47, "cap": 300 }, "uniqueSeen": [20, 31]
}
```

İlişki: `ref >= 0` -> içerik tanımı; `ref < 0` -> `Creation.id`. Bina nesnesinin seviyesi `BuildingState`'te. Nesne dizisi `uid` sırasına göre artan tutulur (belirleyici yazım). Chunk üyeliği `floor(x/16/8), floor(z/16/8)` ile türetilir.

#### 4.2.7 BuildingState

```ts
interface BuildingState { objectUid: Uid; defIx: number; level: number; spec?: string; skin?: number;
                          counters?: Record<string, number>; }  // ör. kafe tamamlanan istek sayısı
```

```json
{ "objectUid": 1002, "defIx": 31, "level": 2, "counters": { "crafted": 14 } }
```

`timer` alanı yoktur (K15).

```ts
interface WorldState {                // plan §7.3; gün döngüsü sahibi docs/08
  dayPhase: "dawn" | "day" | "dusk" | "night";
  weather: "clear" | "rain" | "snow" | "fog";
  actors: { kind: "player" | "npc" | "pet"; id: string; pos: [number, number, number]; activity?: string }[];
}
```

`SaveRoot.world: WorldState` olarak tutulur; `meta.clock` döngü sayacını, `WorldState` anlık evre/hava/aktörleri taşır.

Yükseltme komutu tek işlemde `level` değerini artırır; animasyon render tarafındadır ve durumun parçası değildir.

#### 4.2.8 Creation

```ts
interface Creation {
  id: Uid;
  name?: string;                                    // metin <= 24 grafem (isteğe bağlı)
  emblem: [number, number, number];                 // plan §7.3 Creation.emblem; adın yerine geçebilir
  nameStatus: NameStatus;
  desc?: { text: string; status: NameStatus };      // 1.1, <= 80 grafem
  visibility: "private" | "friends" | "public"; publish: null | { pubId: string; at: WallMs };
  state: "draft" | "finished";                      // taslak: desteksiz parça olabilir; adaya konamaz
  tier: "easy" | "free" | "master";                 // kurulduğu kademe (bilgi)
  box: Size3U;                                      // sınır kutusu; <= 128x192x128 U (Usta İşi 256x320x256)
  parts: CreationPartTuple[];
  partExtra: Record<string, PartExtra>;             // anahtar = parça indeksi
  graph: [a: number, b: number, kind: 0 | 1, sa: number, sb: number][]; // kind 0 soket, 1 yüzey teması; sa/sb soket indeksi ya da -1
  grounded: number[];                               // zemine değen parça indeksleri (BFS kökleri)
  budget: { parts: number; detail: number; moving: number };  // moving <= 8
  bakedHash: string;                                // pişirme önbellek anahtarı (parts + içerik ver özetleri)
  thumbRef?: string;                                // önbellek dosyası; kaybolursa yeniden üretilir
  health: { unsupported: number; coplanar: number };// bilgi; ceza yok
  fromAsset?: number;                               // "Aç ve değiştir" ile hangi hazır nesneden türedi
  interaction?: InteractionPoint[];                 // 1.1 (Yaşayan eser): oyuncunun atadığı oturma/ışık/ses noktaları (en çok 4)
  createdAtPlayMs: GameMs; editedSeq: number;
}
type CreationPartTuple = [
  ref: number,                      // >= 0 idTable (part); < 0 -(creationId) modül
  x: U, y: U, z: U, yaw: Deg, tilt: Tilt, sx: ScaleQ, sy: ScaleQ, sz: ScaleQ,
  c0: ColorIx, c1: ColorIx, c2: ColorIx, group: number, flags: number // bit0 kilitli, bit1 gizli, bit2 hareketli
];
interface PartExtra { handles?: Record<string, number>; pattern?: { defIx: number; scaleQ: ScaleQ; color: ColorIx };
                      behavior?: { defIx: number; params: Record<string, number>; trigger: "always" | "tap" | "night" | "near" };
                      drawingId?: Uid; assetVer: number; }
```

```json
{
  "id": 2001, "name": "Rüya Fenerim", "emblem": [12, 40, 7], "nameStatus": "local_ok",
  "visibility": "private", "publish": null, "state": "finished", "tier": "easy", "box": [32, 96, 32],
  "parts": [
    [40, 0, 0, 0, 0, 0, 8, 4, 8, 18, 0, 0, 0, 0],
    [41, 0, 16, 0, 0, 0, 4, 12, 4, 3, 0, 0, 0, 0],
    [41, 0, 64, 0, 0, 0, 4, 4, 4, 9, 0, 0, 0, 0],
    [44, 0, 80, 0, 0, 0, 4, 4, 4, 44, 0, 0, 0, 4]
  ],
  "partExtra": { "3": { "assetVer": 1, "behavior": { "defIx": 60, "params": { "rpm": 6 }, "trigger": "night" } } },
  "graph": [ [0, 1, 0, 0, 1], [1, 2, 0, 0, 1], [2, 3, 0, 0, 1] ], "grounded": [0],
  "budget": { "parts": 4, "detail": 5, "moving": 1 }, "bakedHash": "b3:9f2c41aa7d0e",
  "health": { "unsupported": 0, "coplanar": 0 }, "createdAtPlayMs": 1560000, "editedSeq": 8841
}
```

Değişmezler: `state:"finished"` ise her parça `grounded` köklerinden `graph` üzerinden erişilebilir veya tanımı `selfSupported`; modül derinliği <= 3 ve döngü yok; `budget.parts` <= Atölye kapasitesi; `moving` <= 8. `graph` türetilebilir olsa da kaydedilir (plan §4.9) ve yüklemede yeniden hesaplananla karşılaştırılır; fark varsa yeniden hesaplanan kazanır, tanılama günlüğüne yazılır.

İlişki: `IslandObject.ref < 0` -> Creation; silinen Creation adada kullanılıyorsa silme komutu reddedilir veya kullanan nesnelerle birlikte Geri Dönüşüm Kutusu'na gider.

#### 4.2.9 Blueprint

```ts
interface Blueprint {
  id: Uid; formatVer: number; contentVer: string;
  name: { text?: string; emblem: [number, number, number]; status: NameStatus };
  origin: { kind: "self" } | { kind: "import"; authorTag: string; importedAtPlayMs: GameMs } | { kind: "builtin"; id: ContentId };
  visibility: "private" | "friends" | "public"; publish: null | { pubId: string; at: WallMs };
  ids: ContentId[];                 // gömülü kimlik tablosu: plan kendi kendine yeter
  parts: { a: number /* ids indeksi */; v: number /* assetVer */; p: Vec3U; r: [Deg, Tilt]; s: [ScaleQ, ScaleQ, ScaleQ];
           c: ColorIx[]; g: number; h?: Record<string, number>; b?: PartExtra["behavior"]; d?: number /* çizim indeksi */ }[];
  modules?: Blueprint[];            // iç içe modüller gömülü (derinlik <= 3)
  drawings?: { w: 64; h: 64; data: string }[];
  graph: Creation["graph"]; budget: Creation["budget"]; box: Size3U;
  thumb: string;                    // 64x64 palet indeksli küçük resim, base64 (<= 600 bayt)
  hash: string;                     // içerik özeti (parts + modules + drawings), BLAKE3 ilk 16 bayt hex
  favorite?: boolean; shelf?: number; // Atölye plan rafı sırası
}
```

```json
{ "id": 3001, "formatVer": 1, "contentVer": "1.0.0",
  "name": { "text": "Rüya Fenerim", "emblem": [12, 40, 7], "status": "local_ok" },
  "origin": { "kind": "self" }, "visibility": "private", "publish": null,
  "ids": ["part.basic.block_01", "part.basic.cylinder_01", "part.basic.cone_01"],
  "parts": [ { "a": 0, "v": 1, "p": [0, 0, 0], "r": [0, 0], "s": [8, 4, 8], "c": [18], "g": 0 },
             { "a": 1, "v": 1, "p": [0, 16, 0], "r": [0, 0], "s": [4, 12, 4], "c": [3], "g": 0 },
             { "a": 2, "v": 1, "p": [0, 80, 0], "r": [0, 0], "s": [4, 4, 4], "c": [44], "g": 0,
               "b": { "defIx": 0, "params": { "rpm": 6 }, "trigger": "night" } } ],
  "graph": [ [0, 1, 0, 0, 1], [1, 2, 0, 0, 1] ], "budget": { "parts": 3, "detail": 4, "moving": 1 },
  "box": [32, 96, 32], "thumb": "iVBORw0K...", "hash": "7c1e5a90b2d44f08a1c3e9d2f6b7a011" }
```

İlişki: Blueprint = Creation'ın taşınabilir anlık görüntüsü; kimlikler indeks değil **metin**tir (başka cihazın `idTable`'ına bağımlı olamaz). Dışa aktarma: MessagePack + deflate -> metin kodu/QR/dosya (docs/30). İçe aktarma doğrulaması: `formatVer` -> şema -> `hash` -> kimlik çözme (aynı sürüm -> remap -> miras mesh -> gri yer tutucu) -> bütçe -> destek grafı. Kurmak için özel parçaların tarifi sahip olunmalı; eksikler listelenir.

#### 4.2.10 Drawing ve Palette

```ts
interface Drawing { id: Uid; w: 64; h: 64; data: string;   // palet indeksli, RLE + base64; tipik 200-600 bayt
                    usedBy: number; createdAtPlayMs: GameMs; status: NameStatus; } // görsel UGC de durum taşır
interface Palette { id: Uid; name?: string; colors: ColorIx[]; } // 1..12 renk
```

#### 4.2.11 QuestState, CollectionState, EventState

```ts
interface QuestState {
  active: { defIx: number; step: number; progress: number[]; startedSeq: number }[];  // en çok QUEST_ACTIVE_MAX
  done: number[];                       // tamamlanan defIx
  dailyOffer: { dayCount: number; offers: number[]; taken: number[] };  // oyun içi gün; seri yok, birikmez
  hudPinned?: number;
}
interface CollectionState { found: number[]; pagesClaimed: string[] /* "<colDefIx>:<page>" */; }
interface EventState { defIx: number; year: number; tokens: Count; chainStep: number; shopBought: number[];
                       converted: boolean; }
```

```json
{ "active": [ { "defIx": 110, "step": 0, "progress": [0], "startedSeq": 8800 } ], "done": [100, 101, 109],
  "dailyOffer": { "dayCount": 12, "offers": [140, 141, 146], "taken": [140] }, "hudPinned": 110 }
```

#### 4.2.12 PetState, NpcState

```ts
interface PetState { defIx: number; name?: { text?: string; emblem: [number, number, number]; status: NameStatus };
                     friendship: { step: number; progress: number[] }; owned: boolean;
                     accessories: Partial<Record<Slot, number>>; colors: ColorIx[]; }
interface NpcState { defIx: number; met: boolean; friendship: number; storyStep: number;
                     request?: { id: string; progress: number[]; offeredSeq: number }; }
```

Konum ve o anki davranış kaydedilmez; program satırından ve oyun saatinden hesaplanır (plan §3.6).

#### 4.2.13 Friend, Visit, Reaction (1.0'da boş; şema sabit)

```ts
interface Friend { playerId: string; addedVia: "qr" | "code"; addedAt: WallMs; tag: string;   // takma ad yerine amblem etiketi
                   emblem: [number, number, number]; status: "pending_parent" | "active" | "blocked";
                   lastSnapshotHash?: string; }
interface Visit { id: string; direction: "out" | "in"; otherPlayerId: string | null;   // null: gömülü örnek ada / içe aktarılan dosya
                  source: "builtin" | "file" | "online"; islandRef: string; snapshotHash: string;
                  atPlayMs: GameMs; at: WallMs; photos: number; savedBlueprints: number[]; }
interface Reaction { id: string; fromPlayerId: string; toPlayerId: string; target: { kind: "island" | "creation"; id: string; pos?: Vec3U };
                     sticker: 0 | 1 | 2 | 3 | 4 | 5 | 6 | 7;   // 8 hazır çıkartma
                     at: WallMs; seen: boolean; }
```

```json
{ "friends": [], "reactions": [], "blocked": [],
  "visits": [ { "id": "v-000001", "direction": "out", "otherPlayerId": null, "source": "builtin",
                "islandRef": "ex.island.cozy_01", "snapshotHash": "a41f09c2", "atPlayMs": 3240000, "at": 1790000000000,
                "photos": 1, "savedBlueprints": [] } ] }
```

İlişki: `Visit.islandRef` bir `IslandSnapshot`'a bakar. 1.0'da yalnızca `source: builtin | file` yazılır; böylece "ziyaret" görev hedefi (`visit_island`) çevrimdışı çalışır.

#### 4.2.14 IslandSnapshot (dışa aktarma ve ziyaret yükü)

```ts
interface IslandSnapshot {
  formatVer: number; contentVer: string; saveVersion: number;
  owner: { playerId: string; emblem: [number, number, number]; nameText?: string; nameStatus: NameStatus };
  ids: ContentId[];                  // gömülü kimlik tablosu
  island: Island;                    // objects/terrain/zones dahil; ref'ler ids'e göre yeniden indekslenmiş
  buildings: BuildingState[];
  creations: Creation[];             // yalnızca adada kullanılanlar + modülleri
  drawings: Drawing[];
  character: Pick<Character, "body" | "current" | "pos" | "yaw">;
  pets: Pick<PetState, "defIx" | "accessories" | "colors">[];
  clock: SaveRoot["meta"]["clock"];
  thumb: string; stats: { level: number; objects: number; playTimeMs: GameMs };
}
```

Envanter, cüzdan, görev, satın alma bilgisi bu yükte **yoktur**. Tam yedek dosyası (`.minik`) bu yükü `island` bölümü olarak, kalan durumu ayrı `profile` bölümü olarak taşır (docs/39 §3.10).

#### 4.2.15 PurchaseRecord, TrashEntry, UndoEntry, QuarantineEntry, LogEntry

```ts
interface PurchaseRecord { defIx: number; productId: string; store: "appstore" | "play" | "fake";
  state: "pending" | "owned" | "refunded" | "revoked"; txIdHash: string;   // mağaza işlem kimliğinin özeti; ham kimlik tutulmaz
  at: WallMs; grantedKeys: string[]; }
interface TrashEntry { id: Uid; kind: "objects" | "creation" | "blueprint" | "drawing"; payload: unknown; // ilgili modelin kendisi
  refund: Cost; atPlayMs: GameMs; at: WallMs; label: { emblem?: [number, number, number]; defIx?: number }; }
interface UndoEntry { gestureId: number; labelKey: string; inverse: [type: string, payload: unknown][]; scope: "island" | "editor"; }
interface QuarantineEntry { id: Uid; kind: "object" | "creation" | "blueprint" | "drawing" | "zone"; reason: string;
  raw: unknown; atSeq: number; at: WallMs; resolved?: "restored" | "discarded"; }
interface LogEntry { page: number; photoRef: string; atPlayMs: GameMs; level: number; caption?: { text: string; status: NameStatus }; }
```

### 4.3 Boyut tahminleri (ham MessagePack, sıkıştırma öncesi)

| Bölüm | Birim boyut | 1.0 tipik (gündelik, 30 gün) | 1.0 tavan |
|---|---|---|---|
| `IslandObjectTuple` | 24–40 bayt | 1.200 nesne = ~40 KB | 5.000 nesne = ~200 KB |
| `TerrainChunk` | ~60–120 bayt | 24 parsel = ~2 KB | 36 parsel = ~4 KB |
| `Creation` (parça başına ~22 bayt + graf) | 150 parça = ~5 KB | 40 yaratım = ~80 KB | 200 yaratım = ~1 MB |
| `Blueprint` | 2–4 KB (sıkışmış) | 30 plan = ~90 KB | 200 plan = ~800 KB |
| `Drawing` | 0,2–0,6 KB | 20 = ~8 KB | 200 = ~120 KB |
| Envanter + görev + koleksiyon | — | ~6 KB | ~20 KB |
| Toplam ham | — | ~230 KB | ~2,2 MB |
| Deflate sonrası (beklenen 3–4x) | — | ~70 KB | ~700 KB |

Sayılar sentetik ada üreticisiyle (docs/51) ölçülüp doğrulanacaktır.

## 5. Hata durumları

| Durum | Neden | Önleme | Tespit | Kurtarma |
|---|---|---|---|---|
| Bilinmeyen `ContentId` (kayıtta) | içerik paketi eksik, eski sürüm, bozuk tablo | kimlikler silinmez; `remapTo` | yüklemede `idTable` çözümü | remap -> miras mesh -> gri yer tutucu; nesne yerinde kalır, `flags.bit3` |
| Şema dışı alan değeri (ör. `tilt = 9`) | bozuk bayt, kurcalama | enum/aralık şeması | Zod ayrıştırma | yalnızca o öğe karantinaya (docs/39 §3.8) |
| `ScaleQ` sınıf dışı (LIMITED'de 12) | içerik `scaleClass` değişti | içerik `ver` artışı + migration notu | makullük denetimi | en yakın izinli değere kıstır, günlüğe yaz |
| Nesne açık parsel dışında | parsel verisi bozuk, eski hata | doğrulayıcı geçersiz adayı yazmaz | yükleme makullük denetimi | nesne "Sakla" ile envantere (malzeme iadesi) alınır, oyuncuya resimli bilgi |
| `Creation.graph` ile parçalar uyumsuz | yarım yazım, migration hatası | graf türetilebilir | yüklemede yeniden hesap + karşılaştırma | yeniden hesaplanan kullanılır; desteksiz kalırsa `state:"draft"` |
| Modül döngüsü (A, B'yi; B, A'yı içerir) | içe aktarılan kötü niyetli plan | komut doğrulaması | yüklemede derinlik/döngü taraması | döngüyü kuran parça karantinaya |
| `uid` çakışması | `nextUid` bozuk | sayaç tek yerden artar | yüklemede küme denetimi | çakışana yeni `uid`, atıflar güncellenir; `nextUid = max + 1` |
| Negatif/tavan üstü malzeme | hata, kurcalama | komut ön koşulu | makullük denetimi | `[0, tavan]` aralığına kıstır, `integrity` sayacına not |
| `Objective.type` bilinmiyor | daha yeni içerik, eski kod | içerik `since` + asgari uygulama sürümü | değerlendirme | görev gizlenir, ilerleme korunur |
| İçerik tanımı `ver` arttı, kayıt eski `assetVer` taşıyor | reçete değişti | tanımda `compat` notu | `partExtra.assetVer < ver` | tutamaç/soket eşlemesi remap ile; bakedHash geçersiz -> yeniden pişir |
| Bilinmeyen üst düzey alan | daha yeni uygulama yazmış | `passthrough` | — | alan korunur, dokunulmaz |
| 1.0'da dolu `friends[]` | kurcalama veya geri alınmış çevrim içi sürüm | bayrak kapalıyken komut yok | yükleme | alan olduğu gibi saklanır, UI göstermez |

## 6. Test ve kabul ölçütleri

- Her şema için en az 1 geçerli ve 3 geçersiz örnek (aralık dışı, eksik zorunlu alan, yanlış tip) birim testi (docs/49 §3.2).
- Bu dosyadaki **her örnek JSON** `docs-examples` testinde ilgili Zod şemasından geçer; doküman ile şema ayrışırsa CI kırılır.
- Özellik tabanlı: rastgele üretilen geçerli `SaveRoot` -> kodla -> çöz -> kodla bayt-eşit.
- Hiçbir şemada `z.number()` tek başına yok; hepsi `.int()` + aralık (lint kuralı `schema/int-only`, docs/46 §3.9).
- Şemalarda `timer|cooldown|finishAt|readyAt|expiresAt` adlı alan yok (`Event.window` ve `Wallet.pendingUndo` hariç, ikisi de açıkça istisna listesinde).
- `IslandObjectTuple` ölçülen ortalama boyutu <= 40 bayt (5.000 nesneli sentetik adada).
- İlişki bütünlüğü testi: örnek içerik paketinde her atıf (`recipe`, `remapTo`, `unlocks`, `entries`, `grants`) var olan bir tanıma gider.
- 1.5 hazırlık testi: `Friend`, `Visit`, `Reaction` dolu sentetik kayıt 1.0 derlemesinde yüklenir, yeniden yazılır, alanlar bayt-eşit korunur.

## 7. Bağımlılıklar

docs/39 (kayıt kabı, karantina, migration), docs/46 (komutlar, olay yolu, cüzdan izolasyonu), docs/48 (tanım dosyaları, doğrulayıcı, manifest, remap), docs/08–09 (parsel), docs/10–11 (bina seviye tabloları), docs/12–13 (slot, bölge bitleri, oturma), docs/14–15 (editör, soket tipleri, çakışma matrisi), docs/17 (arazi seviyesi yüksekliği), docs/22–24 (tarif, kaynak, ekonomi sayıları), docs/26–28 (koleksiyon, görev, etkinlik), docs/29, 40 (çevrim içi alanların anlamı), docs/35 (palet indeksleri).

Planla çelişki ve boşluklar (G0 durumu):

| # | Konu | Çözüm |
|---|---|---|
| 1 | `BuildingState` zamanlayıcı alanı | G0'da kapatıldı: `BuildingState{level, spec}`, zamanlayıcı alanı yok |
| 2 | Yetkilerin yeri | G0'da kapatıldı: `Wallet{currencies, entitlements}` ayrı modül; `Player.entitlements` yok |
| 3 | `Research` modeli | G0'da kapatıldı: `Research` 4.1.8; ağacın sahibi `docs/65` |
| 4 | `.minik` = `IslandSnapshot` (ziyaret yükü) deniyor; tam yedek için envanter/görev de gerekir | kap iki bölümlü: `island` + `profile` (docs/39) |
| 5 | Plan rafı 10/30 (§3.4) ile 200 yerel plan yuvası (§4.11) | `Blueprint.shelf` = Atölye rafındaki hızlı erişim sırası (10/30); toplam yerel depolama 200 |
| 6 | Sikke -> malzeme sınırı | G0'da kapatıldı: Pazar rafı stok oynadıkça (EP) yenilenir, "günlük" değil (docs/24 §3.10); `marketCycle` EP döngüsünü sayar |
| 7 | İnci "3 dk geri al" penceresi | G0'da kapatıldı: güvenlik gecikmesidir, K15'i ihlal etmez; oynama süresiyle (`GameMs`) ölçülür, sayaç gösterilmez |
| 8 | Arazi seviyesi başına yükseklik planda yok | `TERRAIN_STEP_U` docs/17'de kesinleşir (öneri §8) |
| 9 | Parsel koordinatı köken/işaret belirsiz; ada her yöne büyür | işaretli parsel indeksi, köken başlangıç bloğunun ortası |
| 10 | Etkinlikte hemisfer farkı (madde 24) şemada karşılıksız | `Event.window.hemisphereFlip` + `settings.seasonMode` |

## 8. Yeni sabitler (öneri)

| Ad | Değer | Açıklama |
|---|---|---|
| `CELL_U` | 16 | plan K8; burada ad verildi |
| `PARCEL_CELLS` | 8 | plan §3.1 |
| `PARCEL_RANGE_1_0` | -3..2 | 6x6 parsel, işaretli |
| `PARCEL_RANGE_2_0` | -6..5 | 12x12 parsel |
| `TERRAIN_STEP_U` | 8 (0,5 m) | arazi seviyesi yüksekliği; docs/17 kesinleştirir |
| `SCALEQ_MIN / MAX` | 1 / 12 | 0,25..3,0 |
| `SCALEQ_LIMITED` | 3..6 | 0,75..1,5 tekdüze |
| `TILT_VALUES` | 6 | yukarı bakan eksen sayısı |
| `COLOR_IX_MAX` | 255 | palet atlası indeksi |
| `TAGS_MAX` | 16 | tanım başına etiket |
| `CONDITION_DEPTH_MAX` | 3 | all/any/not iç içe derinliği |
| `CONDITION_CHILDREN_MAX` | 8 | all/any çocuk sayısı |
| `OBJECTIVE_MAX_COUNT` | 30 | tek hedef sayaç tavanı; ekonomi simülatörüyle doğrulanır |
| `QUEST_ACTIVE_MAX` | 12 | aynı anda açık görev |
| `SOCKETS_MAX` | 24 | tanım başına soket |
| `INTERACTION_POINTS_MAX` | 8 | tanım başına; yaratımda oyuncu ataması 4 |
| `HANDLES_MAX` | 6 | parça başına şekil tutamacı |
| `MODULE_DEPTH_MAX` | 3 | iç içe yaratım derinliği |
| `REMAP_CHAIN_MAX` | 4 | remap zinciri uzunluğu |
| `DETAIL_COST_MAX` | 40 | tek tanımın Detay Puanı tavanı (bina hariç) |
| `CP_VALUE_MAX` | 60 | tek tanımın CP değeri tavanı; simülatörle doğrulanır |
| `WALLET_LEDGER_KEEP` | 200 | saklanan son cüzdan hareketi |
| `RECENT_MAX` | 24 | son kullanılan rafı |
| `NAME_MAX_GRAPHEMES` | 24 (ad), 80 (açıklama) | plan §3.12 |
| `EMBLEM_LEN` | 3 | amblem piktogram sayısı |
| `DRAWING_SIZE` | 64x64 | plan §4.11 |
| `THUMB_BP_BYTES_MAX` | 600 | plan içi küçük resim |
| `BLUEPRINT_LOCAL_MAX` | 200 | plan §4.11 |
| `STICKER_COUNT` | 8 | hazır tepki çıkartması |
