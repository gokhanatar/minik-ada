# docs/store — Mağaza yayın belgeleri (taslak)

> Kapsam: 1.0 (App Store + Google Play, yalnız Türkçe). Kaynak: `docs/64` (yayın kontrol listesi), `docs/42` (gizlilik), `docs/25` (gelir modeli), `docs/45` §3.16 (mağaza metin sınırları).

Bu klasördeki her belge **taslaktır**. Hukuki metinler, fiyatlar ve gönderim kararları ürün sahibinindir (ÜS); her beyan gönderimden önce ölçümle (ağ sayacı e2e testi, SDK taraması, izin listesi) yeniden doğrulanır ve güncel mağaza politikası metniyle karşılaştırılır (`docs/64` O-10).

| Dosya | İçerik | `docs/64` maddesi |
|---|---|---|
| `gizlilik-politikasi.md` | Gizlilik politikası taslağı (Türkçe; veri cihazda kalır) | O-03, F-09 |
| `veri-envanteri.md` | Cihazda tutulan her veri, yeri, süresi, silinme yolu | O-04 |
| `gizlilik-etiketleri.md` | App Store gizlilik etiketi ve Google Play veri güvenliği formu yanıtları | A-25, G-24, G-17, G-26 |
| `kids-families-kontrol-listesi.md` | Kids Category / Families uyum listesi ve kanıtları | §3.5 F-01–F-21 |
| `inceleme-notlari.md` | İnceleyiciye notlar (iki mağaza) | §3.9, A-27, G-28 |
| `sss.md` | Ebeveynler için sıkça sorulan sorular | O-06 |
| `magaza-metinleri.md` | Ad, alt başlık, kısa/uzun açıklama, anahtar sözcükler, sürüm notu | A-20, G-20 |

Ölçüm kanıtları: `apps/game/e2e/network.spec.ts` (oturum boyunca dış istek 0), `apps/game/e2e/smoke.spec.ts` (konsolda 0 hata). Kanıt çıktıları `apps/game/e2e-results/` altına yazılır (sürüm kontrolüne girmez).
