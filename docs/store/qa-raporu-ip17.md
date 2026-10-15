# İP-17 QA raporu (e2e, taşma taraması, 5000 nesne kıyası)

Koşum: `pnpm e2e` (Playwright 1.63, Chromium + SwiftShader yazılım WebGL, tek işçi). Ham çıktılar `apps/game/e2e-results/` altında (git dışı).

## Sonuç özeti
- Duman (açılış, ada render, konsolda 0 hata, dekor yerleştir/geri al): geçti.
- Metinsiz (`empty` dil) açılış: geçti.
- Deneme dil klasörü: geçti.
- Ağ sayacı: 3854 istek, hepsi yerel, dış istek 0.
- Taşma taraması: 4 dil x 2 görünüm x 2 metin ölçeği x 3 durum çalıştı. Bulgular aşağıda (düzeltme ayrı iş).

## 5000 nesne kıyası (yazılım işleyici; fps cihaz değerini temsil etmez)
| Ölçü | Değer |
| --- | --- |
| Nesne | 5000 |
| Kurulum süresi | 29,5 sn |
| Parça (chunk) | 36 |
| Üçgen | 1.394.288 |
| Mesh | 106 |
| Yığın (heap) | 154,1 -> 226,9 MB (+72,8 MB) |
| fps (SwiftShader) | 0,1 (kare 16,2 sn) |

Gerçek cihaz fps bütçesi (docs/37 §3.14) bu koşumla ölçülemez; eğilim izlemek içindir. Bellek artışı (+73 MB) bütçe kontrolü için kullanılabilir.

## Taşma bulguları (sayılar: ölçek/görünüm/durum satırlarındaki toplam bulgu)
| Dil | kırpılma | ekran dışı | örtüşme |
| --- | --- | --- | --- |
| tr | 6 | 0 | 41 |
| pseudo-long | 14 | 0 | 46 |
| pseudo-rtl | 12 | 0 | 45 |
| pseudo-cjk | 6 | 0 | 36 |

Tekrarlayan bulgular (tr dahil):
1. Kur sayfası açıkken (`section.sheet.half`) üst-sağ HUD yan düğmeleri (`div.hud-slots.side`: Genel bakış, Arazi, Geri al) sayfa tutamağı, kategori (`div.cat`), kapat (`div.close`) ve ilk karo ile örtüşüyor. 320x568 ve tablette görülür; 150% ölçekte artar.
2. 150% metin ölçeğinde kaynak miktarı (`span.amount > span.num`, "50.000") dikey kırpılıyor (26 px > 23 px). Boşta, kur ve yerleştirme durumlarında, hem telefon hem tablet.
3. pseudo-long ve pseudo-rtl dillerinde ek kırpılmalar (150% ölçekte 2-3 öğe; rtl'de 85% ölçekte de 1 öğe).

Ekran görüntüleri: `apps/game/e2e-results/screens/tasma/`.

## Ortam notları
- Başsız Chromium'da WebAudio aygıt hatası ("AudioContext encountered an error from the audio device") oyun hatası değildir; `e2e/helpers/game.ts` içinde süzülür.
- Yazılım işleyicide tam takım yaklaşık 45 dk sürer.
