# ADR 0010 — Karma kitle: çocuk ve yetişkin aynı oyunda

Durum: kabul (2026-10-25). İlgili: plan §0 ve §1 (4+ herkes), docs/04 (Segment A/B/C), docs/42 §3.10, docs/29, docs/40, plan §15 soru 6.

## Bağlam
Oyunu çocuklar (4-7, 8-14) ve yetişkinler (15+ "cozy/decor") oynar. Kids Category / yalnız çocuk listelemesi tüm kullanıcılara çocuk kısıtı koyar (yetişkin deneyimi bozulur). Çevrim içi katman (1.5+) yaşa göre farklı kural ister.

## Karar
1. **Mağaza (öneri, son karar ürün sahibinde):** App Store genel kategori, yaş derecesi 4+, Kids Category değil. Google Play hedef kitle "karma" (çocuk + yetişkin): Families politikası uygulanır.
2. **1.0 çevrimdışı:** yaş sorulmaz. Satın alma ve dış bağlantı her yaşta ebeveyn kapısı arkasında (docs/42 §3.2). Veri toplama yok.
3. **Tarafsız yaş ekranı:** yalnız çevrim içi bir özellik ilk kez açılırken. Yönlendirmesiz (varsayılan yaş yok, "13+ seç" gibi ipucu yok); sonuç cihazda yaş bandı olarak tutulur, doğum tarihi tutulmaz. Değiştirmek ebeveyn kapısı arkasında.
4. **Yaş bandına göre çevrim içi davranış** (sunucu `apps/server/src/config.ts` bantları):

| Bant | Onay | Metin | Paylaşım / yayın | Keşfet / vitrin |
|---|---|---|---|---|
| 13 altı | Doğrulanabilir ebeveyn izni (VPC) zorunlu | Serbest metin yok; hazır çıkartma; kapalı küme takma ad | Ebeveyn kapısı + moderasyon | Yalnız onaylı içerik; gönderim ebeveyn izniyle |
| 13-17 | Yerel kurala göre (KVKK/GDPR-K yaş eşiği ülkeye göre) ebeveyn izni | Varsayılan koruma açık; ebeveyn gevşetebilir | Moderasyon | Onaylı içerik |
| Yetişkin | Kendi onayı | Takma ad serbest (ad filtresi + moderasyon) | Moderasyon | Tam |

5. **Sıralama yok:** Haftalık "yarış" yerine haftalık tema vitrini (puan/sıralama yok, tepki yalnız hazır çıkartma). Her yaşta aynı.
6. **Tek ayar:** listeleme Kids Category seçilirse `audienceMode = "kids"` tüm kullanıcılara 13 altı kurallarını uygular (yaş ekranı atlanır).

## Sonuçlar
- Yetişkin deneyimi korunur; çocuk koruması çevrim içi katmanda yaşa bağlı ve sunucu otoriterdir.
- Yaş ekranı yalnız çevrim içi ilk kullanımda: çevrimdışı oyun sade kalır.
- Hukuk incelemesi (docs/33 §3.10) yaş eşiklerini ülke bazında kesinleştirir.
