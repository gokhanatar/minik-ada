# Minik Ada (çalışma adı, kod adı `minik`)

Sevimli, pastel, minyatür bir adayı kendi parçalarınla kurduğun; 4+ yaş için, yazı okumadan oynanabilen, reklamsız ve 1.0'da tamamen çevrimdışı çalışan mobil oyun.

## Durum

Faz 0 — Doküman. Kod henüz yok; kod Faz 1 (teknoloji spike) ile başlar.

## Nereden başlanır

- `docs/00-ana-plan.md` — tek doğruluk kaynağı: kilitlenen kararlar (K0–K20), tüm sistemlerin iskeleti, teknik mimari, fazlar ve kapılar.
- `docs/01-…64-*.md` — 64 bölümlük üretim dokümanı; her bölüm kendi sistemini uygulanabilir ayrıntıya açar.
- `docs/_yazim-kurallari.md` — dokümanların kalıbı ve kuralları.

## Kilit kararlar (kısa)

- 1.0 tamamen çevrimdışı; sunucu, hesap, bulut kayıt, sosyal özellikler ve veri toplama yok. Çevrim içi katman (Firebase) yayından sonra, ebeveyn onaylı ve çocuk korumalı olarak gelir.
- Zamanlayıcı yok: inşaat, yükseltme, zanaat ve araştırma anında olur.
- Hedef 4+: oyunun tamamı ikon, animasyon ve sesle anlaşılır; emoji/klavye sembolü/stok ikon yasak; tüm görseller prosedürel geometriden üretilir.
- 1.0 yalnızca Türkçe; i18n altyapısı ilk günden eksiksiz (dil paketi = klasör eklemek).
- Ödeme: iOS StoreKit 2, Android Google Play Billing; yalnızca tüketilmeyen ürünler; ebeveyn kapısı.
- Yaratıcılık önce: temel yapı parçaları bedelsiz ve sınırsız; aynı editör 4 yaşında çocuğa "lego", yetişkine tasarım aracı.
