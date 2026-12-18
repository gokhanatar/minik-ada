# Minik Ada

Sevimli, pastel, minyatür bir adayı kendi parçalarınla kurduğun mobil oyun. 4+ yaş için, yazı okumadan oynanır, reklamsızdır ve 1.0 sürümü tamamen çevrimdışı çalışır.

> **English summary:** Minik Ada ("Little Island") is an offline-first mobile island-building game for children aged 4+. It is a TypeScript pnpm monorepo: a Babylon.js 3D renderer, Svelte UI, Capacitor shell for iOS and Android, and an optional Firebase backend with parent-verified, child-safe online features. All visuals are generated from procedural geometry. The codebase is checked in CI by type checks, layered lint rules, unit and property-based tests (Vitest + fast-check), i18n checks, a backend security scan and a Playwright end-to-end smoke test.

## Durum

Aktif geliştirme. Oyun, içerik sistemi ve isteğe bağlı çevrim içi katman (ebeveyn onaylı paylaşım, ziyaretçi defteri, haftalık vitrin) kodda var. Tasarım ve plan dokümanları `docs/` klasöründe.

## Teknoloji

- **Dil:** TypeScript (strict), pnpm workspace
- **3B çizim:** Babylon.js, prosedürel geometri (stok görsel ve emoji yok)
- **Arayüz:** Svelte
- **Mobil:** Capacitor (iOS + Android)
- **Arka uç (isteğe bağlı):** Firebase Functions + Firestore; 1.0 çevrimdışıdır
- **Doğrulama:** Zod şemaları, MessagePack + fflate ile kayıt biçimi
- **Test:** Vitest, fast-check (özellik tabanlı test), Playwright (uçtan uca)

## Yapı

```
apps/
  game      Oyunun kendisi (Babylon.js + Svelte + Capacitor)
  server    Firebase Functions arka ucu
  admin     Moderasyon aracı
  spike     Teknoloji denemesi
packages/
  core      Oyun mantığı, kayıt, durum (ortamdan bağımsız)
  schema    Zod veri şemaları
  content   Oyun içeriği tanımları ve derleyicisi
  render    3B sahne ve çizim
  geo       Prosedürel geometri
  character Karakter üretimi
  ui        Svelte arayüz bileşenleri
  i18n      Dil paketleri (ICU mesaj biçimi)
  audio, input, platform, services, services-firebase, testkit
docs/       Ana plan ve 70+ bölümlük üretim dokümanı
```

Katman kuralları `dependency-cruiser` ile denetlenir: `core` paketi tarayıcıya ve platforma bağlı olamaz.

## Çalıştırma

```sh
pnpm install
pnpm content:build
pnpm --filter @minik/game dev
```

## Denetimler

```sh
pnpm typecheck      # tip denetimi
pnpm lint           # ESLint + katman kuralları + sembol ve ikon denetimi
pnpm test           # birim ve özellik testleri
pnpm i18n:check     # dil paketi denetimi
pnpm e2e:smoke      # Playwright duman testi
```

CI (`.github/workflows/ci.yml`) bunların hepsini, ek olarak kapsam kilidi, SDK taraması ve arka uç güvenlik taramasını her push'ta çalıştırır.

## Kilit kararlar

- 1.0 tamamen çevrimdışı; hesap, bulut kayıt ve veri toplama yok. Çevrim içi katman yalnızca ebeveyn onayıyla ve çocuk korumalı açılır.
- Zamanlayıcı yok: inşaat, yükseltme, zanaat ve araştırma anında olur.
- Oyunun tamamı ikon, animasyon ve sesle anlaşılır; tüm görseller prosedürel geometriden üretilir.
- 1.0 yalnızca Türkçe; i18n altyapısı ilk günden hazır (yeni dil = yeni klasör).
- Ödeme: iOS StoreKit 2, Android Google Play Billing; yalnızca tüketilmeyen ürünler, ebeveyn kapısı arkasında.
- Analitik, reklam ve çökme raporlama SDK'sı yok (CI denetler).

## Dokümanlar

- `docs/00-ana-plan.md`: kilitlenen kararlar, sistem iskeleti, teknik mimari, fazlar
- `docs/01-…`: her sistemin ayrıntılı üretim dokümanı
