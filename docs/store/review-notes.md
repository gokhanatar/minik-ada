# Review notes (App Store and Google Play; draft)

> Scope: 1.0. `docs/64` §3.9, A-27, G-28. Same content for both stores; provided in Turkish and English (for the reviewer). The text to paste into the store field is in the code blocks below. `[...]` fields are filled in at submission.

## Turkish

Reviewer-facing copy, kept verbatim in Turkish; the English block below is its parallel translation.

```
Minik Ada, 4 yaş ve üzeri için tasarlanmış, tamamen çevrimdışı bir ada kurma oyunudur.

1. Hesap ya da giriş gerekmez. Oyun ilk açılışta doğrudan adada başlar.
2. Cihazdan hiçbir veri gönderilmez; üçüncü taraf SDK (analitik, reklam, çökme, sosyal) yoktur. Ağ yalnızca mağaza satın alma işlemleri için kullanılır.
3. Ebeveyn kapısı şu yerlerde çıkar: mağaza, dış bağlantılar, paylaşım, dışa/içe aktarma ve ebeveyn alanı. Geçmek için ekranda gösterilen yazılı ya da aritmetik soruyu yanıtlayın (her seferinde farklıdır).
4. Mağazaya ulaşmak için: alt çubuktaki "Ben" düğmesi -> profil menüsü -> ebeveyn kapısı -> Mağaza. Ana ekranda bilinçli olarak mağaza düğmesi ve fiyat yoktur.
5. Satın alma testi: Mağaza ekranında ürün listesi; "Satın alımları geri yükle" düğmesi aynı ekranın altındadır. Tüm ürünler tek seferlik (tüketilmeyen) dijital içeriktir; abonelik ve rastgele içerikli paket yoktur.
6. Oyun yazı okumadan oynanacak biçimde tasarlanmıştır (hedef kitle okuma öncesi çocuklar); arayüzdeki metin azlığı bilinçlidir. Düğmeler ikonla anlaşılır, yazı ikincildir.
7. Paylaşım yalnızca işletim sisteminin paylaşım ekranıyla yapılır; oyun içinde kullanıcı içeriği galerisi, sohbet ya da başka oyuncularla iletişim yoktur.
8. İletişim: [DESTEK E-POSTASI]
```

## English

```
Minik Ada is a fully offline island-building game designed for ages 4+.

1. No account or sign-in is required. The game starts directly on the island.
2. No data leaves the device; there are no third-party SDKs (analytics, ads, crash reporting, social). Network is used only by the store billing system.
3. A parental gate appears for: the store, external links, sharing, import/export and the parent area. To pass it, answer the written or arithmetic question shown on screen (it changes every time).
4. To reach the store: "Me" button in the bottom bar -> profile menu -> parental gate -> Store. There is intentionally no store button or price on the main screen.
5. Purchase testing: the product list is on the Store screen; "Restore purchases" is at the bottom of the same screen. All products are one-time (non-consumable) digital content; no subscriptions and no randomized items.
6. The game is designed to be played without reading (pre-reader audience); the small amount of text is intentional. Buttons are icon-first.
7. Sharing uses only the operating system share sheet; there is no in-game gallery, chat or contact with other players.
8. Contact: [SUPPORT EMAIL]
```

## Attachments (if needed)

| Attachment | When |
|---|---|
| 30 s screen recording: Ben ("Me") -> gate -> Mağaza ("Store") -> purchase -> restore | First submission and after a rejection caused by the gate (`docs/64` §5) |
| Sample screenshot of the gate question | First submission |

## "Yakında" ("Coming soon") placeholders and store submission

In development builds, features that need a server (account, cloud backup, friends, visiting, guestbook, weekly showcase, explore, publish Blueprint, share online) appear as a dimmed button with a sprout badge; tapping one only shows a "Yakında" ("Coming soon") bubble. These buttons have no network, account or data code.

- **Build with `VITE_SOON_FEATURES=0` for store submission.** Why: App Store Guideline 2.1 (incomplete app / placeholder content) and Kids Category review may treat feature buttons that do nothing when tapped as grounds for rejection. With the setting at "0", none of these buttons is drawn; the game then matches the "fully offline" statement in item 1 exactly.
- The default ("1" or unset) keeps them on in internal builds and for product-owner testing.
- In a `VITE_ONLINE=1` build (the real online layer), the placeholders disappear anyway.
- Submission command: `VITE_SOON_FEATURES=0 pnpm --filter ./apps/game build`.

## Maintenance

- If a button or screen on the path to the store changes, this document and the screen recording are updated in the same release.
- `reviewNotesVersion` is incremented in the submission record (`docs/64` §4).
