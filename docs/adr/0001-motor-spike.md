# ADR 0001 — Motor spike'ı (Faz 1, kapı G1)

> Durum: **Taslak — cihaz ölçümleri bekleniyor.** Karar bölümü iPhone 13 mini ölçümünden sonra doldurulur. Android ölçümü ürün sahibinin kararıyla Faz 11'e ertelendi (plan §15 soru 3).

## Bağlam

K1 kararı (TypeScript + Babylon.js + Capacitor) bu spike ile doğrulanır; geçemezse Godot 4'e dönülür. Protokol: `docs/37` §3.15 (P1–P5).

## Spike uygulaması

`apps/spike/` — Vite + TypeScript + Babylon.js 9.28 (WebGPU, WebGL2 yedek) + Svelte 5 HUD + Capacitor 8 (iOS ve Android projeleri üretildi).

İçerik: 48×48 ada, 36 chunk; 60 prosedürel nesne türünden 3.000 nesne (Zipf dağılımı); 150 parçalı 10 pişmiş yaratım; 7 kemikli 8 iskeletli karakter (prosedürel yürüyüş); palet atlası tek materyal; yönlü güneş + 1 kaskad gölge (1024); 48 karolu (≈200 DOM düğümü) envanter taklidi; 1 MB atomik yazma denemesi; `Intl` yetenek kontrolü.

URL parametreleri: `engine=auto|webgpu|webgl`, `objects`, `creations`, `chars`, `shadow=0|1024|2048`, `threshold` (örnekleme eşiği), `region`, `lodr` (LOD mesafesi, m), `dpr` (azami çözünürlük oranı), `p2`/`p4` (test süresi, sn), `autorun=p2|p4`.

Testler HUD'dan: **P2 FPS** (5 dk sabit kamera yolu), **P4 20 dk** (kamera yolu + dakikada 30 yerleştir/sil), **Ölçümler**, **Dışa aktar** (JSON; iOS'ta Belgeler klasörüne).

## Spike sırasında alınan mimari bulgular (masaüstü, Intel HD 630, Chrome)

| Bulgu | Ölçüm | Sonuç / öneri |
|---|---|---|
| Bölge başına thin-instance grupları | 134 grup → 299–369 çizim, kötü frustum ayıklama (grup sınırı bölge kadar büyük) | **Varsayılan: tüm nesneler chunk başına birleştirilir** (36 chunk mesh). Örnekleme yalnızca çok sık tek tür (çim, çit) için ileride yeniden denenir. `docs/37`'deki "chunk'ta 6 kopya" eşiği bu ölçekte zararlı. |
| Paylaşılan geometriye thin instance | WebGPU'da tampon boyutu hatası | Her örnekleme grubu kendi geometrisine sahip olmalı (kural `docs/46`'ya). |
| Global LOD anahtarı | yakın görünümde 500–700k üçgen | **Chunk başına mesafe LOD'u** (kameraya < 30 m → LOD0). Prosedürel LOD (aynı reçete, `detail=0.4`) silüeti korur. |
| Gölge haritası tüm adayı çiziyor | gölgeyle üçgen ×2–3 | **Gölge düşürenler her kare görüş alanındaki yakın mesh'lerle sınırlı**; uzak chunk'lar gölge düşürmez. Işık frustumu daralır, gölge keskinleşir. |
| Sonuç bütçe (gölge 1024, 3.000 nesne) | çizim 25–56, üçgen 110–200k, 60 fps (vsync), p95 16,9 ms | §7.6 "orta" bütçesinin içinde. Genel bakışta 189k üçgen "min" bütçesini (150k) aşar → **LOD2 (çok kaba) gerekir**. |
| Chunk yeniden birleştirme (ana iş parçacığı) | ort 7,4 ms, en çok 14 ms | Mobilde 3–5 kat beklenir → takılma. **Worker'a taşınmalı** (plan zaten öngörüyor). |
| 150 parçalı yaratım pişirme | 14–19 ms | Worker'da yapılmalı; ana iş parçacığında kabul edilebilir sınırda. |
| Paket boyutu | tek dosya 6,6 MB (gzip 1,46 MB) | Kök `@babylonjs/core` içe aktarımı. **Alt yol içe aktarımlarıyla küçültülmeli**; P1 soğuk açılışa doğrudan etki eder. |

Masaüstü ölçümleri yalnızca mimari yön gösterir; G1 kararı cihaz ölçümüyle verilir.

## iPhone 13 mini ölçüm adımları (Mac'te)

1. `git pull`
2. `pnpm install`
3. `pnpm --filter @minik/spike cap:sync`
4. `npx cap open ios` (apps/spike içinde) → Xcode'da imzalama takımını seç → **Release** şemasıyla iPhone'a çalıştır.
5. Cihaz koşulları `docs/37` §3.15: pil ≥ %50, şarjda değil, kılıfsız, parlaklık %50, 10 dk dinlenmiş.
6. P1: uygulamayı tamamen kapat, 5 kez soğuk aç; HUD'daki "ilk kare" değerini not et (yerel süreç başlangıcı için Xcode Instruments → App Launch).
7. P2 ve P4'ü HUD'dan çalıştır; P3 bellek için Xcode Instruments → Allocations/VM Tracker (WebContent süreci dahil).
8. "Ölçümler", ardından "Dışa aktar"; JSON dosyası Dosyalar → Minik Spike klasöründe.
9. `?engine=webgl` karşılaştırması için Safari Web Inspector'dan `location.search` ile yeniden yükle.

## P1–P5 sonuçları

| # | Ölçüt | Eşik | iPhone 13 mini | Sonuç |
|---|---|---|---|---|
| P1 | Soğuk açılış | ≤ 5 sn | — | bekleniyor |
| P2 | Kararlı FPS | ort ≥ 30, p95 ≤ 41 ms | — | bekleniyor |
| P3 | Bellek | < 450 MB | — | bekleniyor |
| P4 | 20 dk dayanıklılık | eğim ≤ 1 MB/10 dk, sonlanma 0 | — | bekleniyor |
| P5 | Isınma | son 5 dk ≥ 27 fps | — | bekleniyor |

## Karar

Bekleniyor.
