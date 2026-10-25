# İnceleme notları (App Store ve Google Play; taslak)

> Kapsam: 1.0. `docs/64` §3.9, A-27, G-28. İki mağazada aynı içerik; Türkçe ve İngilizce verilir (inceleyici için). Mağaza alanına kopyalanacak metin aşağıdaki çerçevelerdedir. `[...]` alanları gönderimde doldurulur.

## Türkçe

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

## Ekler (gerekirse)

| Ek | Ne zaman |
|---|---|
| 30 sn ekran kaydı: Ben -> kapı -> Mağaza -> satın alma -> geri yükle | İlk gönderim ve kapı nedeniyle ret sonrası (`docs/64` §5) |
| Kapı sorusu örnek ekran görüntüsü | İlk gönderim |

## "Yakında" yer tutucuları ve mağaza gönderimi

Geliştirme derlemesinde sunucu gerektiren özellikler (hesap, bulut yedek, arkadaşlar, ziyaret, ziyaretçi defteri, haftalık vitrin, keşfet, plan yayınla, çevrim içi paylaş) soluk düğme + filiz rozetiyle görünür; basınca yalnızca "Yakında" balonu çıkar. Bu düğmelerin ağ, hesap ya da veri kodu yoktur.

- **Mağaza gönderimi için `VITE_SOON_FEATURES=0` ile derle.** Neden: App Store Kural 2.1 (tam olmayan uygulama / yer tutucu içerik) ve Kids Category incelemesi, basınca hiçbir şey yapmayan özellik düğmelerini ret sebebi sayabilir. Ayar "0" iken bu düğmelerin hiçbiri çizilmez; oyun metni 1. maddedeki "tamamen çevrimdışı" beyanıyla birebir tutar.
- Varsayılan ("1" ya da tanımsız) iç sürümlerde ve ürün sahibi denemesinde açıktır.
- `VITE_ONLINE=1` (gerçek çevrim içi katman) derlemesinde yer tutucular zaten kaybolur.
- Gönderim komutu: `VITE_SOON_FEATURES=0 pnpm --filter ./apps/game build`.

## Bakım

- Mağaza yolunda bir düğme ya da ekran değişirse bu belge ve ekran kaydı aynı sürümde güncellenir.
- `reviewNotesVersion` gönderim kaydında artırılır (`docs/64` §4).
