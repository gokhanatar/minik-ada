# Store copy drafts (Turkish)

> Scope: 1.0. `docs/64` A-20, A-22, G-20, G-22; limits from `docs/45` §3.16 (name 30, subtitle 30, short description 80, long description 4,000, keywords 100). The final copy moves to `locales/tr/store/listing.json` (`docs/45` §3.16); store copy is sourced from the language pack. Until the name is final (O-01), "Minik Ada" ("Little Island") is a working title.
> Positioning statements (`docs/64` §1): no data leaves the device; no ads; purchases, external links and sharing sit behind the parent gate. No misleading or pressuring wording (F-16, F-19): no "limited time", no "buy now", no emphasis on "free", no competitor comparisons.
>
> The Turkish text below is the shipped store copy and is kept verbatim. English translations are for reference only and are not shipped.

## Name (<= 30)

| Proposal | Length | English translation |
|---|---|---|
| Minik Ada | 9 | Little Island |
| Minik Ada: Kur ve Süsle | 23 | Little Island: Build and Decorate |

## App Store subtitle (<= 30)

| Proposal | Length | English translation |
|---|---|---|
| Kendi adanı kur, süsle | 22 | Build and decorate your own island |
| Sakin ada kurma oyunu | 21 | A calm island-building game |

## App Store promotional text (<= 170)

> Zamanlayıcı yok, bekleme yok, reklam yok. Minik Ada'da kendi adanı kur, evler ve süsler yerleştir, hayal ettiğin her şeyi parça parça yap.

English translation:

> No timers, no waiting, no ads. In Minik Ada, build your own island, place houses and decorations, and make anything you can imagine, piece by piece.

## Google Play short description (<= 80)

| Proposal | Length | English translation |
|---|---|---|
| Kendi adanı kur ve süsle. Bekleme yok, reklam yok, internet gerekmez. | 69 | Build and decorate your own island. No waiting, no ads, no internet needed. |

## Long description (<= 4,000; both stores)

```
Minik Ada, kendi adanı kurup süslediğin sakin ve yaratıcı bir oyun.

Zamanlayıcı yok, bekleme yok, kaybetmek yok. Ne zaman istersen aç, istediğin kadar oyna.

KENDİ ADANI KUR
Evler, ağaçlar, çitler, yollar ve yüzlerce süs. Bir dokunuşla yerleştir, çevir, taşı; beğenmezsen geri al.

HAYAL ET, YAP
Atölyede temel parçaları birleştirip kendi yapılarını tasarla. Temel yapı parçaları her zaman ücretsiz; yaratıcılığın sınırı yok.

ADAN BÜYÜSÜN
Yeni parseller aç, binalarını geliştir, adanın canlandığını izle. Ada sakinleri seni ziyarete gelir.

YAZI OKUMADAN OYNANIR
Düğmeler ikonla anlaşılır; okuma bilmeyen küçük oyuncular da rahatça oynar. Yazı boyutu, renk karşıtlığı ve hareket ayarları erişilebilirlik için düzenlenebilir.

AİLELER İÇİN GÜVENLİ
- Reklam yok.
- Hesap, giriş ya da kişisel bilgi yok; hiçbir veri cihazdan çıkmaz.
- Sohbet ya da yabancılarla iletişim yok.
- Satın alma, dış bağlantılar ve paylaşım ebeveyn kapısının arkasında.
- Ebeveyn alanında aylık harcama sınırı.
- Tamamen çevrimdışı; internet gerekmez.

İSTEĞE BAĞLI PAKETLER
Oyunun tamamı ücretsiz oynanabilir. İstersen tek seferlik tema ve dekor paketleriyle adana yeni görünümler katabilirsin. Abonelik ve sürpriz kutu yok; her paketin içeriği önceden görünür.

4 yaş ve üzeri için tasarlandı; büyükler de en az küçükler kadar sever.

Gizlilik politikası: [URL]
Destek: [DESTEK E-POSTASI]
```

English translation (reference only):

```
Minik Ada is a calm, creative game where you build and decorate your own island.

No timers, no waiting, no losing. Open it whenever you like and play as long as you want.

BUILD YOUR OWN ISLAND
Houses, trees, fences, paths and hundreds of decorations. Place, rotate and move them with a single tap; undo anything you don't like.

IMAGINE IT, MAKE IT
Combine basic pieces in the workshop to design your own structures. Basic building pieces are always free; there is no limit to your creativity.

WATCH YOUR ISLAND GROW
Unlock new parcels, upgrade your buildings and watch your island come to life. Island residents come to visit you.

PLAYABLE WITHOUT READING
Buttons are clear from their icons; young players who cannot read yet can play comfortably too. Text size, color contrast and motion settings can be adjusted for accessibility.

SAFE FOR FAMILIES
- No ads.
- No account, sign-in or personal information; no data ever leaves the device.
- No chat and no contact with strangers.
- Purchases, external links and sharing are behind the parent gate.
- Monthly spending limit in the parent area.
- Fully offline; no internet needed.

OPTIONAL PACKS
The whole game can be played for free. If you like, you can add new looks to your island with one-time theme and decor packs. No subscriptions and no surprise boxes; the contents of every pack are visible in advance.

Designed for ages 4 and up; grown-ups love it at least as much as kids do.

Privacy policy: [URL]
Support: [SUPPORT EMAIL]
```

Length check: about 1,450 characters (limit 4,000). The exact count is done by the `listing.json` validator.

## App Store keywords (<= 100, comma-separated, no spaces)

```
ada,kurma,dekorasyon,çocuk,aile,yaratıcı,inşa,sakin,çevrimdışı,reklamsız,ev,süsleme,simülasyon
```

English translation (reference only): island, building, decoration, child, family, creative, construction, calm, offline, ad-free, house, decorating, simulation.

Length: 95.

## Release notes (1.0.0)

```
Minik Ada'ya hoş geldin! İlk sürüm: kendi adanı kur, süsle ve atölyede kendi yapılarını tasarla.
```

English translation (reference only): "Welcome to Minik Ada! First release: build and decorate your own island, and design your own structures in the workshop."

## Category

| Store | Primary | Secondary / subgenre |
|---|---|---|
| App Store | Games | Simulation, Family (proposed) |
| Google Play | Game | Simulation (proposed) |

## Screenshots (O-12)

Automation: `apps/game/e2e/helpers/screenshot.ts` (`snap(page, ad)`); phone portrait, tablet portrait + landscape (K2). Scenario list (proposed, in order):

| # | Scene | Short caption on top (from the language pack) |
|---|---|---|
| 1 | Busy, decorated island, overview | "Kendi adanı kur" ("Build your own island") |
| 2 | Build sheet open, decor ghost preview | "Bir dokunuşla yerleştir" ("Place it with one tap") |
| 3 | Workshop editor | "Hayal et, yap" ("Imagine it, make it") |
| 4 | Night / seasonal view | "Adan seninle büyür" ("Your island grows with you") |
| 5 | Parent area (after the gate) | "Reklam yok, veri çıkmaz" ("No ads, no data leaves") |

Images are real gameplay footage only; no stock images, emoji or scenes that are not in the game (K18, K19, F-19).
