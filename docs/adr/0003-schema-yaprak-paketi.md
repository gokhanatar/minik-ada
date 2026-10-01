# ADR 0003 — `@minik/schema` yaprak paketi ve core dış bağımlılık listesi

- Durum: kabul
- Tarih: 2026-10-01

## Bağlam

`docs/46` §3.2 core'un yalnızca içerik şemalarına (Zod) bağımlı olmasını ister ve bunu `@minik/content/schema` alt yolu olarak tarif eder. Alt yol, `content` paketinin derleyici ve yükleyicisini de bağımlılık grafiğine taşır; katman kuralını araçla zorlamak zorlaşır.

## Seçenekler

1. `@minik/content` içinde `./schema` alt yolu. Artı: tek paket. Eksi: core'un `content` paketine bağımlı görünmesi; dependency-cruiser'da alt yol istisnası.
2. Ayrı yaprak paket `@minik/schema` (`packages/schema`). Artı: hiçbir pakete bağımlı değil, matris tek satırla zorlanır. Eksi: bir paket daha.

## Karar

Seçenek 2. `packages/schema` = Zod şemaları, türetilmiş tipler, sabit birimler; IO ve oyun kuralı yok. core'un dış bağımlılık beyaz listesi: `zod`, `@msgpack/msgpack`, `fflate` (`fast-check` yalnızca test). Kural `.dependency-cruiser.cjs` içinde `core/dep-allowlist`.

## Sonuçlar

- Olumlu: katman matrisi araçla zorlanıyor (CI).
- Olumsuz: `docs/46` §3.1 ve §3.10'daki `content/schema` yolu `packages/schema` olarak okunmalı.
- Geri dönüş maliyeti düşük (yeniden dışa aktarma).

## Etkilenen dokümanlar

`docs/46` §3.1, §3.2, §3.10.
