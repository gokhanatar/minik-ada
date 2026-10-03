# Paralel ajan çalışma kuralları (kod)

Bu depo (`minik`) birden çok ajanın aynı anda, **her biri kendi git worktree'sinde** çalıştığı bir monorepodur. Bu dosya ortak kurallardır; görevin kendi talimatı bundan önce gelir.

## Önce oku
- `docs/00-ana-plan.md` §1 (kilitli kararlar K0–K20) — her şeyin üstündedir. Özetle: 1.0 tamamen çevrimdışı (sunucu/hesap yok); **hiç zamanlayıcı/bekleme yok**; hedef 4+, oyun yazı okumadan oynanabilir; 1.0 yalnızca Türkçe ama i18n eksiksiz; **emoji / klavye sembolü / ikon fontu yasak**; sanat tamamen prosedürel geometri (`packages/geo`); yaratıcılık önce (temel yapı parçaları bedelsiz); İnci yalnızca `wallet.*`.
- Görevinle ilgili `docs/NN-*.md` dosyaları (görevde listelenir). Dokümanlarla çelişen bir şey yaparsan raporda gerekçesiyle belirt.

## Depo düzeni ve katmanlar
- `packages/schema` (Zod şemaları; yaprak) · `packages/core` (saf oyun mantığı) · `packages/content` (tanımlar + derleyici + ContentDb) · `packages/geo` (prosedürel geometri) · `packages/render` (Babylon görünümü) · `packages/input` (jest makinesi) · `packages/platform` (Capacitor/web) · `packages/testkit` (test altyapısı, entegrasyon testleri) · `apps/game` (bileşim kökü) · `tools/*` · `assets/src/*.geo.ts` (reçeteler).
- İzinli bağımlılık yönleri `.dependency-cruiser.cjs` içindedir (`docs/46` §3.2). `pnpm lint` ihlali yakalar.
- **core kuralları:** `Date`, `performance`, `Math.random`, `Math.sin` (trig için `shared/fixed.ts` Q14), zamanlayıcı, DOM, IO yasak. Durum ve komut yükleri yalnızca **tamsayı** (Zod `int()`); kayan nokta durumda yok. Durum yalnızca komutlarla değişir; komut handler'ı saf `validate` + `apply` (yeni kök döndürür; mutasyon yok). Sistemler birbirini içe aktarmaz: başka sistemin dalını değiştirmek gerekirse **türetilmiş komut** (`derived`) üret. Geri alınabilir her komut kendi etkisini geri alan **ters komutu** (`inverse`) döndürür. Örnek: `packages/core/src/systems/placement/index.ts`, `economy`, `progression`.
- **Yeni sistem ekleme:** `packages/core/src/systems/<ad>/index.ts` handler dizisi dışa aktarır; `systems/index.ts` içindeki `SYSTEMS` listesine **tek satır**; dış API'yi `packages/core/src/index.ts` sonuna **tek satır** dışa aktarımla ver.
- **Kayıt şeması:** `packages/schema/src/save-root.ts`. Henüz sistemi yazılmamış dallar `Pending` (gevşek nesne dizisi) durumundadır; yalnızca **kendi** dalını sıkılaştır. 1.0 yayımlanmadığı için şekil değiştirmek serbest, ama `pnpm test` (kayıt çökme testleri dahil) yeşil kalmalı.
- **İçerik:** `packages/content/defs/<önek>/<kimlik>.json`; kimlik biçimi `alan.kategori.isim_nn`. Doğrulayıcı `packages/content/src/compiler/validate.ts`. `pnpm content:build` temiz olmalı. Kural dosyaları `packages/content/rules/`.
- **Geometri:** reçeteler `assets/src/<kimlik>.geo.ts`, kiti göreli yoldan alır (`../../packages/geo/src/index`); örnekler mevcut 20 dekor. Reçeteden içerik tanımı üreten betikler `tools/content-gen/src/` (örnek `gen-decor.ts`).
- **Testler:** Vitest; `**/src/**/*.test.ts`. Gerçek içerikle entegrasyon testleri `packages/testkit` (yardımcılar: `loadRepoContent`, `newGameStore`, `fundStore` — `packages/testkit/src/content-fixture.ts`).

## Kod biçimi
- TypeScript strict (`exactOptionalPropertyTypes`, `noUncheckedIndexedAccess`). Yorumlar Türkçe, seyrek, "neden" anlatır. Çevredeki kodun deyimini izle.
- Kodda, içerikte, SVG/HTML'de **emoji ve süs Unicode sembolü yok** (oklar dahil; `->` yaz). `node scripts/check-symbols.mjs` temiz olmalı.
- Kullanıcıya görünen metin koda gömülmez (i18n anahtarı).

## Worktree'de çalışma
1. İlk iş: depo kökünde `pnpm install`.
2. Bitirmeden önce depo kökünde hepsi yeşil olmalı: `pnpm typecheck`, `pnpm lint`, `pnpm test`, `pnpm content:build` (içerik/şemaya dokunduysan).
3. **Çalışmanı bu worktree'nin dalında commit et** (`git add -A` + `git commit`), mesaj Türkçe, sonuna `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`. **Push etme, merge etme, ana dala geçme.**
4. Raporunda: dal adı (`git branch --show-current`), commit özeti, ortak dosyalarda yaptığın değişiklikler (`systems/index.ts`, `core/src/index.ts`, `save-root.ts`, `apps/game/src/bootstrap.ts`, `package.json`/`pnpm-lock.yaml`), açık kalanlar.

## Sahiplik (çakışmayı önlemek için)
Yalnızca görevinde sana verilen klasörlere yaz. Ortak dosyalarda (yukarıdaki liste) yalnızca gereken en küçük eklemeyi yap; başka ajanın alanındaki dosyayı yeniden düzenleme, biçimlendirme, taşıma.

## Oyun özelliği ekleme (apps/game/src/features, panels/registry, locales parçaları)
Bileşim dikişi (docs/66 İP-00) sayesinde paralel ajanlar `bootstrap.ts`, `App.svelte`, `ui.json` gibi ortak dosyalara dokunmadan özellik ekler. Kendi dosyalarına yaz; ortak listelere yalnızca **tek satır** ekle.

- **Oyun özelliği:** `apps/game/src/features/<ad>/index.ts` kendini kaydeder:
  `registerFeature({ id: "<ad>", mount(ctx) { ... }, dispose() { ... } })` (`app/context.ts`). Ardından `apps/game/src/app/features.ts`'e tek satır: `import "../features/<ad>";`. Kayıt sırası = kurulum sırası; `mount` UI, ses ve servisler kurulduktan sonra çağrılır, hata verirse yalnızca o özellik düşer (`feature_failed` günlüğü). Örnek: `features/world-clock` (`world.sync`).
- **`GameContext` (`ctx`):** `store`, `content`, `scene`, `engine`, `canvas`, `uiHost`, `rig`, `island`, `objects`, `placement`, `audio`, `i18n`, `ui` (denetleyici), `uiHandle`, `services` (`save`, `entitlements`, `visit`, `photo`), `loop`, `interactions`, `log`, `dev`, `params`. Tekilleri yeniden kurma/atama; yeni tekil gerekiyorsa bootstrap'e değil özelliğine koy.
- **Döngü kancaları (`app/loop.ts`):** `ctx.loop.onFrame((dt, nowMs) => ...)` her karede (dt saniye, en çok 0.1); `ctx.loop.onSimTick((tick) => ...)` sabit 4 Hz (`SIM_HZ`). İkisi de kaldırma fonksiyonu döndürür; `dispose`'ta çağır. Depo oyun saati `ctx.loop.playMs`'tir (oynama süresi; arka plan sayılmaz). Kancada zamanlayıcı (`setTimeout`/`setInterval`) kurma.
- **Nesne dokunuşu (`app/interactions.ts`):** `ctx.interactions.registerTapHandler(byPrefix("bld"), (t) => { ctx.ui.open("building", { uid: t.uid }); return true; })`. Yüklem `byPrefix(...)` (kimlik öneki) ya da `byTag(...)` (tanım etiketi) ya da kendi `(t) => boolean`'ın. `true` dokunuşu tüketir (nesne seçilmez); `false` sıradakine / seçime bırakır. Yalnızca seçili olmayan nesneye tek dokunuşta, hayalet ve ziyaret/foto/kıyas modu yokken çağrılır. `scene/placement-controller.ts`'e dokunma.
- **Panel:** `packages/ui/src/panels/<ad>/<Ad>Panel.svelte` (özellikler: `PanelProps` = `{ id, args, close }`; model `useModel()`), `packages/ui/src/panels/index.ts`'e tek satır `registerPanel({ id: "<ad>", component: <Ad>Panel })`. Tam ekran çerçevesiz katman için `layer: "overlay"` (kaplama kendi dokunulabilir öğelerine `pointer-events: auto` verir). Açma/kapama yalnızca denetleyiciden: oyunda `ctx.ui.open("<ad>", args)` / `ctx.ui.close("<ad>")`, UI'da `m.deps.controller.open(...)`. Kayıtsız kimlik açılmaz, `open_unwired` günlüğüne düşer. Örnek: `panels/me`.
- **Denetleyici (`AppController`):** genel komut `ctx.ui.dispatch({ type, payload })` -> `{ ok } | { ok: false, code }` (sonuç `command` olayı olur); `ctx.ui.onEvent(fn)` (`panel.opened`, `panel.closed`, `command`, `custom`); özellikler arası bildirim `ctx.ui.emit(name, data)`; HUD düğmesi `ctx.ui.hudSlots.add({ id, area: "top" | "side", icon, labelKey, order?, press })` (kaldırma fonksiyonu döner). UI paketi içerik kimliği bilmez: panel argümanları veri olarak gelir.
- **Dil parçaları:** yeni metinleri `locales/tr/ui/<ad>.json` (ve içerik adları için `locales/tr/content/<ad>.json`) dosyasına, çevirmen notlarını `locales/tr/notes/<ad>.json`'a yaz; eski `ui.json` / `content.json` / `notes.json`'ı düzenleme. Yükleyici (oyun, `i18n:check`, `i18n:pseudo`) eski tek dosya + parçaları ada göre birleştirir; aynı anahtar iki dosyada olursa `pnpm i18n:check` hata verir. Her anahtarın notu (`context`, `maxLen`) zorunludur.
- **Testler:** `apps/*/src/**/*.test.ts` de Vitest'te koşar; yalnızca Babylon/Svelte içe aktarmayan saf modülleri test et (örnek `app/app.test.ts`, `packages/ui/src/panels/panels.test.ts`).
