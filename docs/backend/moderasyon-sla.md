# Moderasyon SLA'sı

> Kaynak: `docs/33` §3.5-§3.7. Araç: `apps/admin`. SLA saati `moderationQueue.enqueuedAt` anında başlar. Aracın SLA göstergesi `apps/admin/src/lib/sla.ts` ile bu tabloyu uygular (uyarı: sürenin son %25'i; ihlal: süre dolunca).

| Öncelik | Kapsam | Hedef | Not |
|---|---|---|---|
| P0 | Çocuk güvenliği, kişisel veri ifşası | 24 saat | İçerik zaten gizli; öncelikle bakılır |
| P1 | Ağır kategori şikâyetleri, otomatik gizlenenler | 24 saat | |
| P2 | Diğer şikâyetler, itirazlar | 72 saat | İtirazda ikinci inceleme farklı kişi; tek kişide 48 saat soğuma |
| P3 | Yayın öncesi inceleme (1.6) | 48 saat | İçerik zaten görünmüyor |

## Eşikler (otomatik gizleme)

| Bağlam | Koşul |
|---|---|
| Arkadaş çemberi | 1 şikâyet kuyruğa; ağır kategoride gizle |
| Herkese açık | 24 saatte 3 ağırlıklı şikâyet veya ağır kategoride 1 |
| Ağırlıklar | Yeni hesap (< 7 gün) 0,5; isabet puanı < %20 ise 0,25; aynı arkadaş kümesi tek şikâyet |

## Kapasite sigortası

- Bekleyen > 200 **veya** en eski P3 > 72 saat -> `social.publish_paused` açılır (yeni herkese açık gönderim kabul edilmez). Araç bunu kuyruk başında kırmızı şerit olarak gösterir.
- P0/P1 SLA'sı **iki kez üst üste** aşılırsa herkese açık yüzeyler kapanır (`social.discovery = false`) ve karar gözden geçirilir.
- Hiçbiri çevrimdışı oyunu, satın alınmış içeriği veya yerel kaydı etkilemez.

## İşleyiş

1. Her gün başında kuyruk sıralaması "kalan süreye göre"dir (araç böyle sıralar).
2. Kararlar yalnızca Function üzerinden (`moderationDecide`, `moderationBlockUser`, `moderationResolveAppeal`) verilir; her karar `decisions` ve `auditLog` kaydı üretir.
3. Ret nedeni sahibine kategori piktogramı olarak gider; serbest açıklama yazılmaz.
4. Moderatör e-posta, ebeveyn kimliği, cihaz bilgisi, arkadaş listesi görmez.
5. İncelemeci refahı: ağır içerik karşılaşmalarında dönüşümlü görev; görsel bulanık varsayılan açma (1.5 aracı geliştirmesi); şüpheli çocuk güvenliği içeriğinde araçtan "yasal bildirime yükselt" eylemi.

## Ölçüm

| Gösterge | Hedef |
|---|---|
| P0/P1 SLA içinde kapanış | %100 |
| P2 SLA içinde kapanış | >= %95 |
| İtiraz sonrası kararın tersine dönme oranı | Haftalık izlenir; > %15 ise süzgeç/kural gözden geçirilir |
| Otomatik gizlenip haksız çıkan içerik | Haftalık izlenir; şikâyetçi ağırlıkları güncellenir |

Haftalık özet raporu `auditLog`'dan üretilir; kişisel veri içermez.

## Operasyon kapısı

1.5 için adı belli en az 1 moderatör + 1 yedek ve haftalık ayrılan süre yazılı olmadan çevrim içi açılmaz (`docs/33` §3.14).
