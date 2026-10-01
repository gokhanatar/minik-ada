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
