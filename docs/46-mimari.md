# 46 — Mimari

> Kapsam: 1.0 = bu dosyadaki tüm katmanlar, paketler, komut/olay çekirdeği, servis arayüzleri (`Local*/Null*` uygulamalarıyla), lint kuralları, CI hattı, ADR süreci. 1.1–1.2 = yeni sistem eklenmez; içerik ve birkaç komut eklenir. Çevrim içi (1.5+) = `packages/services` altına `Firebase*` uygulamaları, `apps/server` dolar; core, ui, render değişmez. 2.0 = çok ada için `island` sistemine ada seçici; chunk akışı render'da.

## 1. Amaç ve ilkeler

1. **Tek yazma yolu:** oyun durumu yalnızca `Command` ile değişir. Undo/redo, kayıt günlüğü, 1.5 op-log ve analitik aynı akıştan beslenir (K9).
2. **Tek yönlü bağımlılık:** `core` hiçbir sunum/platform katmanını bilmez. Döngüsel bağımlılık derleme hatasıdır.
3. **Dev yönetici yok:** `GameManager` türü her şeyi bilen sınıf yasak. Sistemler küçük, saf, birbirinden habersiz; komut ve olayla konuşur.
4. **Belirleyicilik:** core aynı başlangıç durumu + aynı komut dizisi için her zaman aynı durumu üretir. Zaman ve rastgelelik dışarıdan verilir.
5. **Çevrim içi varsayımı gömülü değil:** 1.0 kodunda "sunucu yok" kabulü hiçbir yerde yazmaz; yalnızca servis uygulaması boştur (plan §7.10).
6. **Veriyle genişleme:** yeni içerik = tanım + reçete. İçerik kimliği kodda metin olarak geçemez.
7. **Her şey başsız çalışır:** core + content tarayıcı/DOM/GPU olmadan Node'da koşar (test, simülatör, 1.5'te Cloud Functions).

## 2. Kararlar

| Karar | Mimari karşılığı |
|---|---|
| K1 | TypeScript (strict), Vite, Babylon.js (WebGPU, WebGL2 yedek), Svelte 5, Capacitor. Godot yedeği için core'un Babylon'dan bağımsızlığı şart |
| K8 | core içinde kayan nokta yalnızca geçici hesapta; durum ve komut yükleri tamsayı |
| K9 | §3.3–3.4 komut deseni |
| K0, K11, K12 | §3.8 servis arayüzleri; `wallet` izolasyonu |
| K13 | `packages/geo` bağımsız paket; render ve araçlar kullanır, core kullanmaz |
| K17, K18, K19 | `packages/i18n`; ham metin ve emoji lint kuralları (§3.9) |
| K15 | core'da gerçek saate bağlı zamanlayıcı API'si yok; `setTimeout`/`Date.now` core'da yasak |

## 3. Kurallar ve akışlar

### 3.1 Katmanlar

```
apps/game  (bileşim kökü: DI, önyükleme, Vite girişi, Capacitor kabukları)
   |
   +--> ui (Svelte 5)  ----+
   +--> render (Babylon) --+--> core (saf TS) --> content/schema (Zod şemaları + tipler)
   +--> input  ------------+        ^
   +--> services (Local/Null; 1.5: Firebase) --+      (core yalnızca arayüz tanımlar; uygulamayı bilmez)
   +--> platform (Capacitor + web sahteleri) --+
   +--> i18n
   +--> content (derlenmiş paket + yükleyici)
tools/*  --> core, content, geo   (başsız)
geo      --> (hiçbir şey)
```

| Katman | Sorumluluk | İçermez |
|---|---|---|
| `core` | durum, komutlar, sistemler, doğrulayıcılar, olay yolu, kayıt kodlayıcı (saf bayt işlemi), koşul dili, port arayüzleri | DOM, Babylon, Capacitor, `fetch`, dosya erişimi, gerçek saat, `Math.random` |
| `content/schema` | Zod şemaları, türetilmiş tipler, sabit tablolar | oyun kuralı, IO |
| `content` | tanım JSON'ları, derleyici, doğrulayıcı, çalışma zamanı yükleyici (`ContentDb`) | oyun kuralı |
| `geo` | prosedürel geometri kiti; girdi parametre, çıktı ham tamponlar | Babylon tipleri, IO |
| `render` | durum olaylarına abone görünüm: chunk yöneticisi, instancing, pişirici (worker), kamera, VFX, karakter birleştirme | oyun kuralı; durum yazmaz |
| `input` | Pointer Events -> jest durum makinesi -> niyet (`Intent`) | oyun kuralı; niyeti komuta ui/denetleyici çevirir |
| `ui` | Svelte bileşenleri; seçici okur, komut gönderir | durum yazma, içerik kimliği, ham metin |
| `i18n` | ICU çalışma zamanı, dil paketi yükleyici, yazı tipi yöneticisi | oyun kuralı |
| `platform` | `Storage, Iap, Share, Haptics, Notifications, Lifecycle, DeviceInfo` uygulamaları (Capacitor + web sahte) | oyun kuralı |
| `services` | `AccountService, SyncService, SocialService, EntitlementService, RemoteContentService, ModerationService, Analytics` uygulamaları | UI |
| `testkit` | sahte sunucu, sözleşme testleri, altın dosyalar, üreteçler (arbitrary), bot sürücüsü | — |
| `apps/game` | bağlama, önyükleme sırası, özellik bayrakları | oyun kuralı |

### 3.2 Paket sınırları ve izinli bağımlılık yönleri

Satırdaki paket sütundakini içe aktarabilir mi (E = evet, boş = yasak):

| içe aktaran \ hedef | schema | core | content | geo | i18n | platform | services | render | input | ui | testkit |
|---|---|---|---|---|---|---|---|---|---|---|---|
| `content/schema` | — | | | | | | | | | | |
| `core` | E | — | | | | | | | | | |
| `content` | E | | — | | | | | | | | |
| `geo` | | | | — | | | | | | | |
| `i18n` | E | | | | — | | | | | | |
| `platform` | E | E (yalnızca port tipleri) | | | | — | | | | | |
| `services` | E | E (port tipleri + saf doğrulayıcılar) | | | | E | — | | | | |
| `render` | E | E | E | E | | | | — | | | |
| `input` | | E (yalnızca tip) | | | | | | | — | | |
| `ui` | E | E (seçiciler, komut oluşturucular) | | | E | | | | | — | |
| `testkit` | E | E | E | E | E | E | E | | | | — |
| `apps/game` | E | E | E | E | E | E | E | E | E | E | |
| `tools/*` | E | E | E | E | E | | | E (yalnızca thumb-baker, geo-studio) | | | E |

Ek kurallar:
- `core`'un dış kütüphane beyaz listesi: `zod`, MessagePack kodlayıcı, deflate kütüphanesi, `fast-check` (yalnızca test). Başka hiçbir paket.
- `ui` -> `render` ve `render` -> `ui` yasak. Kesişen ihtiyaç (ekran konumu, seçim kutusu) `apps/game` içindeki `ViewBridge` arayüzünden geçer; arayüz tipi `core/ports`'ta.
- `ui` -> `platform`/`services` yasak: UI bir servise ihtiyaç duyuyorsa bunu komut ya da `core/ports` üzerindeki uygulama denetleyicisi (`AppController`) ile yapar.
- Paketler yalnızca kendi `index.ts` dışa aktarımlarından tüketilir; derin yol içe aktarımı (`@minik/core/src/...`) yasak.

### 3.3 Komut deseni

Taslak arayüzler (şema düzeyinde; uygulama Faz 2):

```ts
interface Command<T extends string = string, P = unknown> {
  type: T;                 // "alan.eylem": "island.placeObject", "creation.addPart", "wallet.spendPearls"
  payload: P;              // yalnızca tamsayı, metin, kimlik; Zod şeması zorunlu
}
interface CommandMeta {
  seq: number;             // işlem sırası (kök komut başına 1 artar)
  gestureId: number;       // aynı kullanıcı jestindeki komutlar aynı kimliği taşır
  gameMs: number;          // enjekte edilen oyun saati
  origin: "player" | "system" | "replay" | "import" | "debug" | "bot";
}
interface Ctx {            // handler'a verilen salt okunur bağlam
  content: ContentDb;      // içerik sorguları
  now: number;             // gameMs
  rng: Rng;                // durumdaki (seed, counter)'dan türeyen üreteç; sayaç durumun parçası
  flags: FeatureFlags;
  limits: Limits;          // bütçe ve tavan tablosu
}
interface CommandHandler<C extends Command> {
  type: C["type"];
  schema: ZodType<C["payload"]>;
  undoable: boolean;
  important: boolean;      // günlükte hemen fsync (docs/39 §3.4)
  validate(state: State, cmd: C, ctx: Ctx): Ok | Reject;        // saf; yan etkisiz
  apply(state: State, cmd: C, ctx: Ctx): Applied;               // saf; yeni durum döndürür
}
interface Reject { ok: false; code: string; reasons: string[]; fixes?: Command[] }   // fixes: tek dokunuş düzeltmeleri
interface Applied { state: State; events: DomainEvent[]; inverse: Command[]; derived?: Command[] }
```

İşlem hattı (`dispatch`):

| Adım | İş |
|---|---|
| 1 | Yük şeması doğrulanır (`schema`). Geçmezse `Reject{code:"bad_payload"}`; durum değişmez |
| 2 | `validate` çalışır. Reddedilirse `Reject` döner; UI `reasons` ve `fixes` ile resimli geri bildirim verir. **Reddedilen komut hiçbir yere yazılmaz** |
| 3 | `apply` yeni durumu, olayları, ters komutları ve türetilmiş komutları üretir |
| 4 | Türetilmiş komutlar (ör. yerleştirme -> CP ver -> AS arttı -> kilit aç) aynı işlem içinde sırayla 1–3'ten geçer. Derinlik <= `DERIVED_DEPTH_MAX`, sayı <= `DERIVED_COUNT_MAX`; aşılırsa tüm işlem iptal |
| 5 | İşlem atomiktir: herhangi bir türetilmiş komut reddedilirse kök komut da uygulanmaz (durum referansı değişmediği için geri alma bedava) |
| 6 | Değişmezler denetlenir (geliştirme/test derlemesinde her işlemde, üretimde örneklemeli): NaN yok, negatif kaynak yok, sınır dışı nesne yok |
| 7 | Depo yeni durumu yayınlar; `seq` artar |
| 8 | Günlük kaydı kuyruğa alınır (`kind=1`, yalnızca kök komut) |
| 9 | `undoable` ise geri al yığınına `{gestureId, inverse[], labelKey}` eklenir; yinele yığını temizlenir |
| 10 | Olaylar olay yoluna verilir (render, ui, analitik, ses aboneleri) |

Komut adlandırma: `alan.eylem` (camelCase eylem). Alan = sahibi olan sistem. Bir komut tipinin tek sahibi vardır.

**Bileşik komut:** tek kullanıcı jesti tek bileşiktir.

```ts
interface CompositeCommand extends Command<"core.batch", { label: string; commands: Command[] }> {}
```

| Kural | Açıklama |
|---|---|
| Atomik | alt komutların hepsi geçerliyse uygulanır; biri reddedilirse hiçbiri |
| Tek undo | 20 nesneyi taşımak = 1 bileşik = 1 geri al adımı |
| Tek günlük kaydı | tek `seq` |
| İç içe | bileşik içinde bileşik yasak (düzleştirilir) |
| Boyut | <= `BATCH_MAX` alt komut; üstü için sistem özel toplu komut tanımlar (ör. `island.clearRegion`) |
| Sürükleme | sürükleme sırasında durum değişmez (hayalet render tarafındadır); komut parmak kalkınca **bir kez** gönderilir |

**Geri alınamayan komutlar** (`undoable: false`): parsel açma, bina kurma/yükseltme/uzmanlaşma, araştırma, görev ödülü alma, satın alma teslimi, İnci harcama (kendi 3 dk geri al penceresi var), içe aktarma, ayarlar. Bunlar geri al yığınını temizlemez; yalnızca yığına girmez.

### 3.4 Undo/redo ve günlük

| Konu | Kural |
|---|---|
| Yığın kapsamı | iki yığın: `island` (ada yerleştirme) ve `editor` (Yaratım Editörü oturumu). Mod değişince yığınlar korunur (plan §4.10) |
| Derinlik | ada 100, editör 200 adım; kapanınca son 20 adım kayıtta (docs/39 §3.11) |
| Geri al | `history.undo` komutu: yığının tepesindeki `inverse[]` ters sırayla normal hattan geçer (doğrulama dahil). Geçerse yinele yığınına `redo` girdisi konur |
| Ters komut geçersizse | (ör. yer artık dolu, malzeme harcanmış) adım atlanmaz, **durur**: oyuncuya resimli "geri alınamıyor" + nedenin piktogramı; yığın bozulmaz |
| Ekonomi | yerleştirmenin tersi kaldırmadır ve malzemeyi %100 iade eder; CP benzersizlik kaydı (`uniqueSeen`) ters komutla geri alınır |
| Türetilmişlerin tersi | `inverse[]` türetilmiş komutların terslerini de içerir (AS artışı gibi tek yönlü olanlar hariç: AS geri düşmez, kilit geri kapanmaz; CP ise düşer) |
| Etiket | her adımın `labelKey` + ikon anahtarı var; geri al düğmesine basılı tutunca ne geri alınacağı gösterilir (plan madde 36) |
| Günlük | geri al/yinele günlüğe `kind=4` olarak yazılır; yeniden oynatma aynı sonucu verir |
| Geri Dönüşüm Kutusu | silme komutunun tersi kutudan geri getirmedir; kutu 200 öğe / 7 gün |

Günlük ile ilişkisi: günlük **ne yapıldığını** (kök komut), yığın **nasıl geri alınacağını** (ters komut) tutar. İkisi de aynı `dispatch` çıktısından üretilir; ayrı kod yolu yoktur. 1.5'te op-log yüklemesi günlük kayıtlarının aynısıdır.

### 3.5 Olay yolu

```ts
interface DomainEvent<T extends string = string, D = unknown> { type: T; data: D; seq: number; gestureId: number }
// type: "alan.geçmişZaman": "island.objectPlaced", "progression.levelUp", "creation.finished", "wallet.pearlsSpent"
```

| Kural | Açıklama |
|---|---|
| Üretim | yalnızca `apply` içinden; başka hiçbir yer olay yayınlayamaz |
| Teslim | işlem tamamlandıktan sonra, sıralı ve eşzamanlı; abone işlem ortasında ara durumu göremez |
| Aboneler | render görünümleri, ui bildirimleri, ses, titreşim, `Analytics`, görev/koleksiyon **indirgeyicileri** (aşağıda), hata ayıklama olay izleyicisi |
| Abone durum yazamaz | abone yeni komut gönderebilir (yeni işlem olarak, kuyruğa), durumu doğrudan değiştiremez |
| core içi tepki | sistemler arası tepki olay aboneliğiyle **değil**, `derived` komutlarla yapılır (belirleyici ve atomik). Olay yolu core dışına bildirimdir |
| Hata yalıtımı | bir abonenin istisnası yakalanır, tanılamaya yazılır, diğer aboneler etkilenmez |
| Tipler | olay tipleri ve veri şemaları `core/events` altında tek kayıt dosyasında; analitik olay adı eşlemesi (`alan_nesne_eylem`, docs/43) tablo halinde |
| Yeniden oynatma | `origin = "replay"` iken ses/titreşim/analitik aboneleri susturulur |

Görev/koleksiyon/başarım ilerlemesi: `Objective` sayaçları (docs/47 §3.4) ayrı sistem değil, `apply` sonrası çalışan **tepki kuralları**dır: `quest` sistemi bir `ReactionRule` tablosu yayınlar (`hangi komut tipi -> hangi hedef türü`); işlem hattı 4. adımda bu tablodan `quest.advance` türetilmiş komutunu üretir. Böylece ilerleme de günlükte yeniden üretilebilir.

### 3.6 State deposu

| Konu | Kural |
|---|---|
| Yapı | değişmez anlık görüntü + yapısal paylaşım. Kök = `SaveRoot` (docs/47 §4.2.1) + kaydedilmeyen `session` dalı (seçim, açık mod, hayalet yok: hayalet render'dadır) |
| Büyük koleksiyonlar | `objects` parsel (chunk) anahtarlı kalıcı haritada tutulur; tek nesne değişimi yalnızca o chunk dizisini kopyalar. Kayıtta düz dizi olarak yazılır |
| Yazma | yalnızca `dispatch`. Depo nesnesi dışarıya `getState()`, `subscribe(selector, cb)`, `dispatch(cmd)` verir |
| Donma | geliştirme derlemesinde durum derin dondurulur (`Object.freeze`); üretimde dondurulmaz (maliyet) |
| Seçiciler | saf, ezberlenmiş; `core/selectors` altında. UI yalnızca seçici okur; ham durum ağacında gezinmez |
| Svelte köprüsü | `fromStore(selector)` yardımcıları seçiciyi rune tabanlı okunur değere çevirir; bileşen yalnızca kullandığı dilim değişince yeniden çizilir |
| Render köprüsü | render durumu **fark almaz**; olaylara abonedir. Yalnızca yüklemede ve bağlam kaybı kurtarmada durumdan tam kurulum yapar |
| Türetilmiş indeksler | mekânsal hash, ayak izi doluluk ızgarası, yol bulma ızgarası, etiket indeksi durumdan türetilir, kaydedilmez, olayla artımlı güncellenir; tutarlılık testi "sıfırdan kur = artımlı" |
| Oturum dalı | `session`: etkin mod (`island | place | editor | photo | visit`), seçim, açık panel, öğretici adımı. Kaydedilmez; `session.*` komutlarıyla değişir, günlüğe yazılmaz |
| Ziyaret modu | ayrı, salt-okunur depo örneği (`IslandSnapshot`'tan kurulur); komut hattı `visit.*` dışındaki her şeyi reddeder |

Çalışma döngüsü (kare):

```
1 input: jestleri işle -> Intent
2 denetleyiciler: Intent -> Command -> dispatch (0..n)
3 sim tick (4 Hz sabit adım, birikimli): npc/pet/life adımı = "sim.tick" komutu (günlüğe yazılmaz; durumu kayıt dışı session.sim dalında)
4 olay teslimi -> render görünümleri güncellenir (kirli chunk listesi)
5 render: kare bütçesi içinde yeniden birleştirme dilimleri, çizim
6 ui: Svelte kendi zamanlamasıyla
```

NPC/hayvan konumu kaydedilmez (plan §3.6); bu yüzden `sim.tick` günlüğü şişirmez. Kalıcı sonucu olan NPC olayı (istek tamamlandı) normal komuttur.

İş parçacıkları: ana (core + render + ui), `bake.worker` (pişirme, LOD), `path.worker` (A*), `save.worker` (serileştirme, deflate, özet), `merge.worker` (chunk birleştirme). Worker'lar yalnızca saf veri alır/verir (aktarılabilir tamponlar); durum nesnesine erişmez.

### 3.7 Sistem listesi ve sorumlulukları

Her sistem = `core/systems/<ad>/` altında: komut handler'ları, seçiciler, doğrulayıcılar, tepki kuralları. Sistemler birbirini içe aktarmaz; ortak ihtiyaç `core/shared` (saf yardımcılar) veya türetilmiş komutla karşılanır.

| Sistem | Sorumluluk | Sahip olduğu komut örnekleri | Yazdığı durum dalı |
|---|---|---|---|
| `island` | parseller, bölgeler, ada adı, tema ataması | `island.unlockParcel`, `island.labelZone`, `island.rename`, `island.setParcelTheme` | `islands[].parcels/zones/name` |
| `terrain` | yükseklik, boya, su, rampa; otomatik kenar kalıbı | `terrain.paint`, `terrain.setLevel`, `terrain.flatten` | `islands[].terrain` |
| `placement` | yerleştirme doğrulayıcı (10 durum), çakışma matrisi, snap sonucu, taşı/döndür/ölçekle/sakla/sil | `island.placeObject`, `island.moveObjects`, `island.removeObjects`, `island.clearRegion` | `islands[].objects/objectExtra` |
| `creation` | parça grafı, destek BFS, bütçe, sağlık, modüller, Canlandır, bitir | `creation.create`, `creation.addPart`, `creation.transformParts`, `creation.finish`, `creation.attachBehavior` | `creations` |
| `blueprint` | plan kaydet/kur/sil, içe/dışa aktarma doğrulaması, raf | `blueprint.save`, `blueprint.build`, `blueprint.import`, `blueprint.delete` | `blueprints` |
| `drawing` | Resim Tahtası verisi, palet kaydı | `drawing.save`, `palette.save` | `drawings`, `palettes` |
| `building` | kur, yükselt, uzmanlaş, kaplama | `building.build`, `building.upgrade`, `building.specialize`, `building.setSkin` | `buildings` |
| `progression` | CP, AS, kilit açma değerlendirmesi, benzersizlik kaydı | `progression.grantCp` (yalnızca türetilmiş) | `islands[].cp/level/uniqueSeen` |
| `research` | Kütüphane ağacı | `research.unlock` | `research` |
| `economy` | Sikke/İlham/malzeme hareketi, tavanlar, Pazar, iade | `economy.grant`, `economy.spend`, `market.sell`, `market.buy` | `wallet.currencies` (Sikke, İlham), `inventory.materials/marketCycle` |
| `crafting` | tarif uygulama (anında), kaynak noktası toplama | `craft.make`, `gather.collect` | `inventory.*`, `inventory.nodes` |
| `inventory` | tarif/eşya sahipliği, favori, son kullanılan, "yeni" rozetleri | `inventory.grantRecipe`, `inventory.favorite`, `inventory.markSeen` | `inventory.recipes/items/...` |
| `wallet` | `Wallet{currencies, entitlements}` (plan §7.3); İnci ve yetkiler **izole, tek yazma yolu**; Sikke/İlham yalnızca `economy` komutlarıyla yazılır | `wallet.earnPearls`, `wallet.spendPearls`, `wallet.undoSpend`, `wallet.syncEntitlements` | `wallet` |
| `character` | kıyafet, renk, kıyafet yuvaları, baskı | `character.equip`, `character.setColor`, `character.saveOutfit` | `character` |
| `life` | etkinlik yapma -> İlham + Eğilim XP; boşta davranış seçimi | `life.doActivity` | `character.affinities`, `wallet.currencies` (İlham) |
| `npc` | açılma, program, istek, dostluk, öykü adımı | `npc.offerRequest`, `npc.completeRequest` | `npcs` |
| `pet` | dostluk yolu, aktif hayvan, kozmetik | `pet.interact`, `pet.setActive`, `pet.equip` | `pets`, `islands[].activePets` |
| `quest` | görev etkinleştirme, ilerleme, ödül, günlük 3 öneri | `quest.accept`, `quest.advance`, `quest.claim`, `quest.skip` | `quests` |
| `collection` | Ada Defteri bulunanlar, sayfa ödülü | `collection.mark`, `collection.claimPage` | `collections` |
| `discovery` | keşif işaretleri, koşullu keşifler | `discovery.find` | `collections`, `islands[].parcels[].discovery` |
| `time` | 40 dk döngü, Gök Kadranı, hava; oyun içi gün sayacı | `time.advance`, `time.setPhase`, `time.setWeather`, `time.sleep` | `meta.clock` |
| `liveops` | etkinlik penceresi (cihaz tarihi **dışarıdan komut yüküyle** gelir), jeton, dükkân, dönüşüm | `event.open`, `event.buy`, `event.close` | `events` |
| `photo` | fotoğraf sayacı, Ada Günlüğü sayfası | `photo.record`, `log.addPage` | `journal`, `stats` |
| `trash` | Geri Dönüşüm Kutusu | `trash.restore`, `trash.purge` | `trash` |
| `history` | geri al/yinele | `history.undo`, `history.redo` | `undo` |
| `settings` | ayarlar, ebeveyn gevşetmeleri (Çocuk Modu varsayılan durumdur, K14), editör kademesi | `settings.set` | `player.settings/tier` |
| `tutorial` | öğretici adım bayrakları | `tutorial.mark` | `player.flags` |
| `naming` | ad/amblem atama, yerel filtre sonucu (`nameStatus`) | `naming.set` | ilgili `name` alanları |
| `social` | `friends/visits/reactions` yazımı (1.0: yalnızca yerel `Visit`) | `visit.record` | `social` |
| `save` | kodlayıcı, migration, makullük, karantina (saf kısım) | `quarantine.restore`, `quarantine.discard` | `quarantine` |

Gerçek saat ve cihaz tarihi core'a yalnızca komut yükü olarak girer (`event.open { today: {y,m,d} }`); core kendisi saate bakmaz.

Core dışı, durum yazmayan alt sistemler: `render` (chunk, instancing, pişirme, kamera, VFX, karakter birleştirme), `input` (jest makinesi), `audio` (7 veri yolu, katmanlı müzik; `apps/game` altında render ile aynı düzeyde), `ui`.

### 3.8 Servis arayüzleri ve DI

Arayüz tipleri `core/ports` altında tanımlıdır (core tanımlar, uygulama dışarıdadır). Yöntem taslakları:

| Arayüz | Yöntemler (taslak) | 1.0 uygulaması | 1.5 uygulaması |
|---|---|---|---|
| `AccountService` | `current(): Account`, `link(): Promise<Result>`, `unlink()`, `requestDelete()`, `exportData()`, `onChange(cb)` | `LocalAccount`: yerel `playerId`; `link` -> `unsupported` | `FirebaseAccount` (Auth) |
| `SyncService` | `status(): SyncStatus`, `push(snapshotRef): Promise<Result>`, `fetchLatest(): Promise<RemoteSnapshot \| null>`, `resolve(choice)`, `onConflict(cb)` | `NullSync`: `status = "local_only"`, `fetchLatest -> null` | `FirebaseSync` (Storage + Firestore üst veri) |
| `SocialService` | `friends()`, `addByCode(code)`, `remove(id)`, `block(id)`, `visit(ref): Promise<IslandSnapshot>`, `react(target, sticker)`, `inbox()` | `LocalSocial`: `visit` yalnızca gömülü örnek ada ve içe aktarılan dosya; diğerleri boş/`unsupported` | `FirebaseSocial` |
| `EntitlementService` | `load(): Promise<Entitlement[]>`, `purchase(productId): Promise<PurchaseResult>`, `restore()`, `onUpdate(cb)`, `cached()` | `StoreEntitlements`: `Iap` platform arayüzünü sarar, yetkileri mağazadan okur, önbelleği `wallet.syncEntitlements` komutuyla yazar | `ServerEntitlements` (sunucu-otoriter; tüketilenler) |
| `RemoteContentService` | `manifest(): Promise<Manifest>`, `fetchPack(id, hash): Promise<Bytes>`, `flags(): Promise<FlagMap>`, `minVersion()` | `BundledContent`: uygulama içi manifest ve paketler; `flags` = `flags.json` | `CdnContent` (Hosting) + uzaktan yapılandırma |
| `ModerationService` | `checkName(text, locale): Promise<NameStatus>`, `checkDrawing(id)`, `report(target, reason)`, `status(pubId)` | `LocalModeration`: cihaz içi kelime listesi + desen (telefon/e-posta/URL) -> `local_ok / local_blocked` | `ServerModeration` (Functions) |
| `Analytics` | `track(name, props)`, `flush()`, `setEnabled(b)`, `recent(n)` | `RingBufferAnalytics`: yerel halka tampon (hata ayıklama + beta geri bildirim dosyası); ağ yok | politikaya uygun uygulama + ebeveyn onayı |

Platform arayüzleri (`packages/platform`, her birinin Capacitor ve web-sahte uygulaması):

| Arayüz | Yöntemler (taslak) |
|---|---|
| `Storage` | `writeAtomic`, `append(sync)`, `read(offset?, len?)`, `rename`, `remove`, `list`, `stat`, `freeSpace` (docs/39 §3.4) |
| `Iap` | `products(ids)`, `purchase(id)`, `currentEntitlements()`, `restore()`, `onTransaction(cb)`, `acknowledge(tx)` (Android) |
| `Share` | `shareFile(path, mime)`, `shareImage(bytes)`, `pickFile(ext)`, `canShare()` |
| `Haptics` | `play(pattern)`, `setLevel(0..2)` |
| `Notifications` | 1.0: `NullNotifications` (izin istenmez) |
| `Lifecycle` | `onPause`, `onResume`, `onMemoryWarning`, `onContextLost`, `onThermal(state)` |
| `DeviceInfo` | `tier()` (düşük/orta/amiral), `safeArea()`, `webViewVersion()`, `capabilities()` (WebGPU, WebGL2, worker, `Intl.Segmenter`), `locale()`, `today()` |

Ek portlar (core tanımlar, `apps/game` sağlar): `Clock` (oyun saati kaynağı), `Log` (tanılama), `ViewBridge`, `AppController`.

Sözleşme kuralları:
- Her yöntem `Promise<Result<T, ServiceError>>` döner; istisna fırlatmaz. `ServiceError.code`: `unsupported | offline | timeout | denied | invalid | conflict | internal`.
- `unsupported` hata değil, normal 1.0 yanıtıdır; UI ilgili girişi özellik bayrağıyla zaten göstermez.
- Servis durumu asla doğrudan oyun durumuna yazmaz; sonuç bir komutla içeri alınır (`wallet.syncEntitlements`, `visit.record`, `naming.set`).
- Her arayüzün `packages/testkit` altında **sözleşme testi** vardır; `Local*`, sahte sunucu ve (1.5'te) `Firebase*` aynı testten geçer.

DI:

| Konu | Kural |
|---|---|
| Çatı | kütüphane yok. Tek bileşim kökü: `apps/game/src/bootstrap.ts`. `Container` = adlandırılmış alanları olan düz tipli kayıt (`{ storage, iap, account, sync, ... }`) |
| Seçim | uygulamalar derleme hedefi + `flags.json` ile seçilir: `web-dev` (sahte platform), `native` (Capacitor), `test` (bellek içi), `bot` (başsız) |
| Enjeksiyon | kurucu parametresi; servis bulucu (global `get()`) yasak. core fonksiyonları bağlamı parametre olarak alır |
| Tekiller | yalnızca bileşim kökünde; modül düzeyi değişken durum yasak (lint) |
| Önyükleme sırası | 1 yetenek denetimi (`DeviceInfo.capabilities`) -> 2 `Storage` -> 3 içerik manifesti + `ContentDb` -> 4 kayıt yükle (docs/39 §3.6) -> 5 depo + sistemler -> 6 render (önce arazi + uzak temsil) -> 7 ui kabuğu -> 8 servisler (yetki okuma arka planda) -> 9 yakın chunk'lar. 4. adımdan önce hiçbir servis çağrısı açılışı bloklamaz |
| Desteklenmeyen cihaz | 1. adım başarısızsa net resimli mesaj; çökme yok |
| Özellik bayrakları | `FeatureFlags` salt okunur nesne; kaynak sırası: derleme zamanı sabitleri < `flags.json` < (1.5) uzaktan yapılandırma. Bayrak adı sabit listeden (`core/flags.ts`); bilinmeyen bayrak = kapalı |

### 3.9 Lint ve derleme kuralları

Hepsi CI'da hata (uyarı değil).

| Kural kimliği | Ne yasak / zorunlu | Araç |
|---|---|---|
| `layers/no-forbidden-import` | §3.2 matrisi dışı içe aktarma | dependency-cruiser yapılandırması |
| `layers/no-cycle` | paket içi ve paketler arası döngüsel içe aktarma | dependency-cruiser |
| `layers/no-deep-import` | başka paketin `index` dışı yolu | ESLint |
| `core/no-ambient` | core'da `Date`, `performance`, `Math.random`, `setTimeout/setInterval`, `window`, `document`, `fetch`, `navigator`, `localStorage` | ESLint `no-restricted-globals/syntax` |
| `core/no-float-state` | durum/komut şemalarında `.int()` olmayan sayı | şema denetim betiği (`schema/int-only`) |
| `core/system-isolation` | `core/systems/a` içinden `core/systems/b` içe aktarma | dependency-cruiser |
| `core/no-mutation` | durum parametresinde atama (`state.x = ...`) | ESLint + dondurma (geliştirme) |
| `core/no-module-state` | modül düzeyinde `let` / değişken koleksiyon | ESLint |
| `content/no-id-literal` | kod içinde içerik kimliği biçimine uyan dize (test, öğretici betiği ve `content/` hariç) | özel ESLint kuralı (düzenli ifade docs/47 §3.2) |
| `i18n/no-raw-text` | `ui` ve `core`'da kullanıcıya görünen ham metin dizisi | özel ESLint + Svelte şablon denetimi |
| `icons/no-symbol-chars` | kaynakta, içerik JSON'larında ve dil paketlerinde emoji/sembol Unicode aralıkları (docs/35 listesi) | özel betik; ikili olmayan tüm dosyalar |
| `ui/no-direct-state` | `ui` içinde depo durum ağacına seçici dışı erişim; `dispatch` dışı yazma | ESLint |
| `render/no-dispatch` | `render` içinde `dispatch` çağrısı (yalnızca `ViewBridge` geri çağrıları) | ESLint |
| `ts/strict` | `any`, `@ts-ignore`, `as unknown as`, non-null `!` (gerekçe yorumu + kural istisnası olmadan) | tsc `strict`, `noUncheckedIndexedAccess`, `exactOptionalPropertyTypes` + ESLint |
| `async/no-floating` | beklenmeyen Promise | ESLint |
| `errors/no-throw-across` | servis/port yöntemlerinde `throw` (Result dönmeli) | ESLint |
| `perf/no-alloc-hot` | `// @hot` işaretli fonksiyonlarda nesne/dizi/kapanış tahsisi | özel ESLint (kare başına sıfır tahsis hedefi) |
| `timers/no-wait-mechanic` | şema ve komut yüklerinde `timer/cooldown/finishAt/readyAt` alan adları | şema denetim betiği |
| `naming/files` | dosya adları küçük harf-tire; içerik dosyaları kimlikle aynı | betik |
| `deps/allowlist` | paket başına izinli dış bağımlılık listesi dışı `dependencies` | betik |
| `size/budget` | paket boyutu bütçesi aşımı (§8) | derleme sonrası betik |

### 3.10 Repo yapısı (plan §11.2'nin açılımı)

```
minik/
  docs/                       00-65 + adr/ (ikon sözlüğü docs/35 §3.14)
  packages/
    core/src/
      state/                  depo, değişmez yardımcılar
      commands/               dispatch, bileşik, kayıt defteri
      events/                 olay tipleri, yol
      systems/<ad>/           handler, seçici, doğrulayıcı, tepki kuralı
      validators/             yerleştirme, destek, plan, makullük
      conditions/             koşul dili değerlendirici
      save/                   kap kodlayıcı, migration zinciri, karantina
      ports/                  servis ve platform arayüz tipleri
      selectors/  shared/  flags.ts  limits.ts
    content/
      schema/                 Zod şemaları (yaprak; @minik/content/schema)
      defs/                   items/ decos/ buildings/ cparts/ recipes/ ... (JSON)
      compiler/               content:build adımları, doğrulayıcı kuralları
      runtime/                ContentDb, manifest yükleyici, remap
    geo/src/                  ilkel şekiller, torna, süpürme, kabuk, pah, uv, lod, türet
    render/src/               scene/ chunk/ instancing/ bake/ camera/ character/ vfx/ workers/
    input/src/                jest makinesi, niyetler
    ui/src/                   screens/ components/ icons/ bridges/
    i18n/src/                 icu, yükleyici, yazı tipi, doğrulayıcı
    platform/src/             capacitor/ web/ native-plugins/(storage, iap)
    services/src/             local/ null/ (1.5: firebase/)
    testkit/                  fake-server/ contracts/ golden/ arbitraries/ bot/
  assets/src/                 <id>.geo.ts reçeteleri, karakter, animasyon pozları, ikon reçeteleri
  locales/                    tr/ pseudo-long/ pseudo-rtl/ pseudo-cjk/ empty/
  apps/game/                  src/bootstrap.ts, vite, ios/, android/, flags.json
  apps/server/                (1.0 boş)
  tools/                      econ-sim, thumb-baker, icon-forge, geo-studio, fit-tester, synth-island, save-inspector
  tests/e2e/                  Playwright: flows/ layout-sweep/ visual/
```

`packages/input` plan §11.2 repo ağacındadır (G0); katman şemasındaki `input` kutusunun paketidir.

### 3.11 Derleme ve CI hattı

Komutlar: `pnpm typecheck`, `pnpm lint`, `pnpm test` (Vitest: birim + özellik), `pnpm content:build`, `pnpm test:golden`, `pnpm test:contract`, `pnpm build`, `pnpm test:e2e`, `pnpm test:perf`, `pnpm size`.

Her itme (push) / birleştirme isteği — hedef toplam <= `CI_FAST_BUDGET_MIN`:

| Sıra | Aşama | Kırılma koşulu |
|---|---|---|
| 1 | Kurulum (kilit dosyası dondurulmuş) | kilit uyumsuzluğu |
| 2 | Tip denetimi (tüm paketler, proje referansları) | herhangi bir hata |
| 3 | Lint (§3.9) | herhangi bir hata |
| 4 | Birim + özellik tabanlı (kısa tohum seti) | hata; core satır kapsamı < %85 |
| 5 | `content:build` + doğrulayıcı (docs/48 §3.7) | herhangi bir doğrulayıcı hatası |
| 6 | Migration altın dosyaları + bozuk dosya kümesi | hata |
| 7 | Sözleşme testleri (sahte sunucu) | hata |
| 8 | Derleme (web) | hata; boyut bütçesi aşımı |
| 9 | Playwright: kritik akışlar + metinsiz derleme duman testi | hata |
| 10 | Yerleşim taraması (değişen ekranlar; tam tarama gecelik) | taşma/kırpma/üst üste binme |
| 11 | Performans bütçesi (başsız Chromium, sentetik 1k ada; göreli ölçüm) | taban çizgisine göre > %10 gerileme |

Gecelik:

| Aşama | İçerik |
|---|---|
| Uzun özellik testleri | 100x tohum, uzun komut dizileri |
| Tam yerleşim taraması | 6 ekran x 5 dil paketi x %150 metin ölçeği, tüm ekranlar |
| Oturma testi tam | ikili kombinasyon x 20 poz (docs/49 §3.10) |
| İkon kalite kapıları | okunabilirlik, silüet, ayırt edilebilirlik, renk körü |
| İçerik QA botları | her nesne x her dönüş, ölçek uçları, tüm planlar (docs/50 §3.3) |
| Sızıntı testi | 30 dk bot oynanışı, bellek eğimi |
| Sentetik adalar | 100/500/1k/5k/10k kare süresi + bellek |
| Ekonomi simülatörü | 5 profil x 180 gün + uzun ufuk (aktif 730, gündelik 1.825 gün); hedef eğri +/- %15 (`docs/24` §3.12) |
| İlk 60 dk botu | Türkçe + metinsiz |

Sürüm adayı: yerel derlemeler (iOS arşiv, Android AAB), imzalama, cihaz kontrol listesi (docs/50), altın dosya arşivleme, mağaza ekran görüntüsü otomasyonu.

Dallanma: ana dal her zaman çalışır; dal başına tek sistem; birleştirme yalnızca yeşil CI ile. Yapılandırma: pnpm çalışma alanı + TypeScript proje referansları; görev önbelleği (değişmeyen paketin testleri atlanır).

### 3.12 ADR süreci

| Konu | Kural |
|---|---|
| Ne zaman | kilitli karar (K0–K20) değişecekse; katman/bağımlılık matrisi değişecekse; yeni dış bağımlılık eklenecekse; kayıt/plan/içerik biçimi değişecekse; servis arayüzü değişecekse; bir kapı (G1–G14) kararı verildiyse |
| Nerede | `docs/adr/NNNN-kisa-ad.md`; numara ardışık, asla yeniden kullanılmaz |
| Kalıp | Başlık, Durum (öneri / kabul / reddedildi / yerini aldı: NNNN), Tarih, Bağlam, Seçenekler (en az 2, artı/eksi), Karar, Sonuçlar (olumlu, olumsuz, geri dönüş maliyeti), Etkilenen dokümanlar, Doğrulama (hangi test/ölçüm kararı sınar) |
| Onay | ürün sahibi; kabul edilmeden kod birleştirilmez |
| Değişmezlik | kabul edilmiş ADR düzenlenmez; yeni ADR eskisinin "yerini alır" |
| Doküman eşlemesi | ADR kabul edilince etkilenen `docs/NN` aynı birleştirmede güncellenir; `docs/00` karar tablosuna atıf satırı eklenir |
| Kapsam kuralı | kapsam ekleyen ADR, çıkarılan şeyi de yazar (plan §11.2 "ekle-çıkar") |

İlk ADR listesi (Faz 0–2'de yazılacak):

| No | Konu |
|---|---|
| 0001 | Teknoloji seçimi ve G1 spike sonucu (web yığını ya da Godot) |
| 0002 | Tamsayı koordinat ve ölçek gösterimi (`U`, `ScaleQ`, `Tilt`) |
| 0003 | core bağımlılık kuralı: `content/schema` yaprak paketi ve dış kütüphane beyaz listesi |
| 0004 | Kayıt kabı biçimi ve yerel `Storage` eklentisi |
| 0005 | Komut hattı: türetilmiş komutlar, atomik işlem, ters komut modeli |
| 0006 | `.minik` dışa aktarma kabı (`ISLD` + `PROF`) |
| 0007 | Sunucu şeması taslağı ve Firebase eşlemesi (plan §7.10) |
| 0008 | Çocuk koruma tasarım sözleşmesi (çevrim içi) |
| 0009 | Geometri kiti çıktı biçimi ve LOD stratejisi |

## 4. Veri

Durum şeması docs/47. Bu dosyanın kendi veri yapıları: komut ve olay kayıt defteri.

Komut örneği (yerleştirme; yük tamsayı):

```json
{ "type": "island.placeObject",
  "payload": { "ref": "deco.garden.bench_01", "pos": [40, 0, 24], "yaw": 90, "tilt": 0,
               "scaleQ": [4, 4, 4], "colors": [22, 9], "zone": null } }
```

Bileşik örnek (çoklu taşıma):

```json
{ "type": "core.batch",
  "payload": { "label": "undo.move_many",
    "commands": [
      { "type": "island.moveObjects", "payload": { "uids": [1001, 1004, 1005], "delta": [16, 0, 0], "yawAdd": 0 } }
    ] } }
```

Ret örneği (UI'ın resimli geri bildirimi için):

```json
{ "ok": false, "code": "placement_invalid",
  "reasons": ["UNSUPPORTED"],
  "fixes": [ { "type": "island.placeObject", "payload": { "ref": "deco.lamp.hanging_01", "pos": [40, 0, 24], "yaw": 90, "tilt": 0, "scaleQ": [4, 4, 4], "colors": [3], "zone": null } } ] }
```

Olay örneği:

```json
{ "type": "island.objectPlaced", "seq": 8842, "gestureId": 5120,
  "data": { "uid": 1006, "defIx": 20, "chunk": [0, 0], "firstUnique": true, "cpGranted": 4 } }
```

`flags.json` (1.0 varsayılanı):

```json
{ "online.account": false, "online.sync": false, "online.friends": false, "online.visit": false,
  "online.challenge": false, "online.publicDiscovery": false, "shop.pearlPacks": false, "shop.club": false,
  "world.map": false, "video.orbitClip": false, "editor.ruleBlocks": false, "debug.menu": false }
```

Komut kayıt defteri girdisi (belge amaçlı tablo; kodda handler nesnesi):

| Alan | Örnek |
|---|---|
| `type` | `building.upgrade` |
| `owner` | `building` |
| `undoable` | hayır |
| `important` | evet |
| `derives` | `economy.spend`, `progression.grantCp`, `inventory.grantRecipe` |
| `events` | `building.upgraded`, `economy.spent`, `progression.cpGranted` |
| `analytics` | `build_building_upgrade` |

## 5. Hata durumları

| Durum | Neden | Önleme | Tespit | Kurtarma |
|---|---|---|---|---|
| Komut yükü geçersiz | UI hatası, bozuk günlük, içe aktarma | Zod şeması | hat adım 1 | ret; durum değişmez; tanılamaya `command_bad_payload` |
| Türetilmiş komut zinciri döngüsü | tepki kuralı hatası | derinlik/sayı sınırı | hat adım 4 | tüm işlem iptal; geliştirme derlemesinde istisna, üretimde ret + tanılama |
| Değişmez ihlali (NaN, negatif kaynak) | handler hatası | tamsayı şema, özellik testleri | hat adım 6 | işlem iptal (durum eski referansta); `invariant_violation` tanılaması |
| Handler istisnası | programlama hatası | saf fonksiyon, testler | `dispatch` try/catch | işlem uygulanmaz; oyuncuya yumuşak "olmadı" tınısı; oyun sürer |
| Abone istisnası | render/ui hatası | yalıtım | olay yolu try/catch | diğer aboneler sürer; render görünümü "yeniden kur" işaretlenir |
| Render ile durum ayrışması | kaçan olay, bağlam kaybı | tek kurulum yolu | geliştirmede periyodik karşılaştırma (nesne sayısı, chunk özeti) | ilgili chunk durumdan yeniden kurulur |
| WebGL/WebGPU bağlam kaybı | arka plan, bellek | `Lifecycle.onContextLost` | olay | render sahnesi durumdan yeniden kurulur; durum etkilenmez |
| Servis zaman aşımı/çevrimdışı | ağ | Result tipi; açılışta bloklamama | `ServiceError.code` | yerelde devam; sakin gösterge; üstel geri çekilme (yalnızca 1.5 servislerinde) |
| Worker çökmesi | bellek, hata | girdiler saf veri | `onerror` / zaman aşımı | worker yeniden başlatılır; iş bir kez yeniden denenir; pişirme ikinci kez düşerse yaratım karantina adayı (docs/39 §3.8) |
| Yasak içe aktarma / döngü | geliştirme hatası | lint | CI | birleştirme engellenir |
| Bilinmeyen komut tipi (günlükte) | daha yeni sürüm günlüğü | günlük başlığında `saveVersion` | yeniden oynatma | orada dur (docs/39 §3.6 A4) |
| Özellik bayrağı kapalıyken komut | UI hatası, kurcalama | handler `validate` bayrağa bakar | ret | `feature_disabled` |
| Geri al ters komutu geçersiz | durum değişmiş | ters komut da doğrulanır | ret | resimli bilgi; yığın korunur |
| Bellek baskısı | büyük ada | `Lifecycle.onMemoryWarning` | olay | önbellek boşalt, kalite düşür (docs/38); core etkilenmez |

## 6. Test ve kabul ölçütleri

- `dependency-cruiser` raporu: 0 yasak kenar, 0 döngü (CI kapısı).
- core Node'da, DOM tipleri olmadan derlenir (`lib` = ES yalnız) ve tüm testleri başsız geçer.
- Belirleyicilik: aynı tohum + aynı komut dizisi -> iki koşuda bayt-eşit kayıt yükü (özellik testi).
- `undo(do(s)) = s` ve `redo(undo(do(s))) = do(s)` her `undoable` komut için (özellik testi, docs/49 §3.3).
- Her komut tipinin: şeması, en az 1 kabul + 1 ret birim testi, kayıt defteri girdisi, analitik adı vardır (kayıt defteri tamlık testi).
- Her servis arayüzünün `Local/Null` uygulaması sözleşme testinden geçer; sahte sunucu uygulaması da aynı testten geçer.
- Uygulama, tüm servisler `unsupported` dönerken ve ağ kapalıyken baştan sona oynanır (uçak modu testi, DoD).
- `grep` denetimi: core içinde `Date.now`, `Math.random`, `setTimeout` 0 eşleşme.
- Önyükleme: yetki okuma, içerik manifesti ve servis başlatma açılışı bloklamaz; soğuk açılış bütçesi plan §7.6.
- Örnek "yeni bina" senaryosu: yalnızca `content/defs` ve `assets/src` altında dosya ekleyerek yeni bina oyuna girer; `packages/*/src` farkı boş (mimari kabul testi, G9).
- Godot yedeği hazırlığı: `core`, `content`, `geo`, `tools`, `testkit` içinde Babylon/Svelte/Capacitor içe aktarımı 0.

## 7. Bağımlılıklar

docs/39 (kayıt; günlük ve `Storage`), docs/47 (durum ve içerik şemaları), docs/48 (içerik derleyici, `ContentDb`), docs/14–15 (yerleştirme ve destek doğrulayıcıları), docs/18–19 (kamera, jest makinesi -> `input`), docs/37–38 (kare ve bellek bütçeleri, worker kullanımı), docs/40–41 (senkron, çevrimdışı), docs/42 (güvenlik), docs/43 (olay adları), docs/45 (i18n), docs/49–51 (test, QA, hata ayıklama araçları).

Planla çelişki/boşluklar (G0 durumu):

| # | Konu | Çözüm |
|---|---|---|
| 1 | "core hiçbir şeye bağımlı değil" ama core içerik tiplerine ve şemalara muhtaç | `content/schema` yaprak paketi + dar kütüphane beyaz listesi (ADR 0003) |
| 2 | `packages/input` | G0'da kapatıldı: plan §11.2 repo ağacında `packages/input` vardır (jest durum makinesi, dokunma/işaretçi soyutlaması) |
| 3 | "Sistemler birbirini çağırmaz, komut/olayla konuşur": olayla tepki belirleyiciliği ve atomikliği bozabilir | core içi tepki = türetilmiş komut (aynı işlem); olay yolu yalnızca dışa bildirim |
| 4 | Analitik | G0'da kapatıldı: 1.0'da hiç gönderim yok (`RingBufferAnalytics` + mağaza panoları); 1.5+ olay akışı yalnızca ebeveyn kapısından doğrulanmış profillerden ve ebeveyn onayıyla, çocuk profillerinden asla; üçüncü taraf çökme SDK'sı hiçbir sürümde varsayılan değil |
| 5 | Ses katmanı plan §7.2 şemasında yok | `audio` render düzeyinde, olay abonesi alt sistem olarak tanımlandı |
| 6 | Etkinlik penceresi cihaz tarihine bağlı; core saate bakamaz | tarih komut yüküyle girer (`DeviceInfo.today`) |
| 7 | `Notifications` platform arayüzü listede, 1.0'da bildirim yok | `NullNotifications`; izin istenmez |
| 8 | `Storage` yetenekleri | G0'da kapatıldı: fsync, atomik yeniden adlandırma ve boş alan sağlayan ince yerel `Storage` eklentisi Faz 2'de (§3.8, docs/39 §3.4) |

## 8. Yeni sabitler (öneri)

| Ad | Değer | Açıklama |
|---|---|---|
| `DERIVED_DEPTH_MAX` | 4 | türetilmiş komut zinciri derinliği |
| `DERIVED_COUNT_MAX` | 64 | işlem başına türetilmiş komut sayısı |
| `BATCH_MAX` | 500 | bileşik komuttaki alt komut tavanı |
| `UNDO_DEPTH_ISLAND` / `UNDO_DEPTH_EDITOR` | 100 / 200 | plan §4.10 |
| `SIM_TICK_HZ` | 4 | plan §3.6 |
| `INVARIANT_SAMPLE_PROD` | her 50 işlemde 1 | üretimde değişmez denetimi örnekleme |
| `CI_FAST_BUDGET_MIN` | 15 dk | itme başına CI süresi hedefi |
| `PERF_REGRESSION_PCT` | 10 | CI performans gerileme eşiği |
| `CORE_COVERAGE_MIN` | %85 | plan §9 |
| `BUNDLE_JS_INITIAL_MAX` | 1,8 MB (gzip) | ilk yüklenen JS; ölçümle kesinleşir |
| `BUNDLE_APP_MAX` | 150 MB | kurulu uygulama boyutu hedefi (içerik dahil) |
| `WORKER_COUNT` | 4 | bake, path, save, merge |
| `WORKER_JOB_TIMEOUT_MS` | 8000 | worker işi zaman aşımı |
| `RING_ANALYTICS_EVENTS` | 2000 | yerel analitik halka tamponu |
| `SERVICE_RETRY_BACKOFF` | 1, 2, 4, ... 60 sn | yalnızca 1.5 servisleri |
| ADR numara biçimi | 4 hane | `docs/adr/NNNN-ad.md` |
