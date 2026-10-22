# Arka uç, çocuk koruma ve uyum belgeleri

> Durum: tasarım ve altyapı. Firebase projesi **dağıtılmaz**; 1.0 tamamen çevrimdışıdır (`docs/00-ana-plan.md` K0). Bu klasör 1.5'te çevrim içi açılırken uygulanacak kuralları kilitler. Kaynak tasarımlar: `docs/33` (moderasyon, çocuk koruma), `docs/40` (bulut), `docs/42` (güvenlik).
> Bu belgeler hukuki görüş değildir. 1.5 öncesi çocuk verisi alanında deneyimli bir hukukçu inceler; çıktı ADR olur (`docs/33` §3.10).

| Belge | Konu |
|---|---|
| `veri-envanteri.md` | Her koleksiyon ve alan: amaç, saklama süresi, silme |
| `uyum-listesi.md` | KVKK / GDPR / COPPA kontrol listesi |
| `ebeveyn-onayi-vpc.md` | Doğrulanabilir ebeveyn onayı (VPC) akışı, 1.5 |
| `yas-bandi-silme-disa-aktarma.md` | Yaş bandı, 30 gün hesap silme, veri dışa aktarma |
| `olay-mudahale.md` | Kayıt bozulması, satın alma kesintisi, ihlal el kitabı |
| `moderasyon-sla.md` | Öncelikler, SLA, kapasite sigortası, ölçüm |
| `app-check-hiz-siniri.md` | App Check ve hız sınırı politikası |

İlgili kod: `apps/admin` (moderasyon aracı), `scripts/check-backend-security.mjs` (kurallar ve secret denetimi; CI'da koşar).
