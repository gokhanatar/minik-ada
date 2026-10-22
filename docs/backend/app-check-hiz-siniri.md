# App Check ve hız sınırı politikası

> Kaynak: `docs/42`, `docs/33` §3.6. Dağıtım yoktur; bu politika Functions ve kurallar yazılırken uygulanır.

## 1. App Check

| Konu | Karar |
|---|---|
| Sağlayıcı | iOS: App Attest (yedek DeviceCheck). Android: Play Integrity. Web (yalnız admin aracı, iç): reCAPTCHA Enterprise |
| Zorunluluk | Firestore, Storage ve **tüm** çağrılabilir Functions için `enforceAppCheck: true`. İstisna: yok |
| Belirteç tüketimi | Yüksek değerli uç noktalar (satın alma doğrulama, hesap silme, dışa aktarma, onay) `consumeAppCheckToken: true` (tekrar oynatma koruması) |
| Ek denetim | Functions girişinde `request.app` yoksa ret; ek olarak Auth ve `ConsentRecord` denetimi |
| Hata davranışı | App Check başarısız: istemci çevrim içi özellikleri `unavailable` gösterir; yerel oyun etkilenmez |
| Emülatör | Hata ayıklama belirteci yalnız yerel/CI emülatöründe; üretim derlemesinde yok. Hata ayıklama belirteci repoya girmez (secret taraması) |
| Gözlem | App Check ölçümleri haftalık; yeni sürümde `unenforced` -> izleme -> `enforced` sırası |

## 2. Hız sınırı

Sunucu tarafı, kullanıcı (`uid`/`playerId`) ve gerektiğinde cihaz başına; sayaçlar `rateLimits/{key}` (TTL). Aşımda `resource-exhausted` hatası, istemcide "biraz sonra" piktogramı.

| Eylem | Sınır |
|---|---|
| Plan yayınlama | Hesap yaşı >= 7 gün; günde 5 |
| Anlık görüntü yayını | 10 dakikada 1 |
| Ad değişikliği (yayınlanmış içerik) | İçerik başına günde 3 |
| Reddedilen ad sonrası yeniden gönderim | 3 ret / 24 saat -> 24 saat serbest metin kapalı |
| Şikâyet | Profil başına günde 10 |
| Eşleşme belirteci üretimi | Profil başına saatte 10 |
| Ebeveyn kodu denemesi | Hesap başına saatte 5; 5 yanlışta 1 saat kilit |
| Onay (VPC) denemesi | E-posta başına saatte 5 |
| Bulut kayıt yükleme | Cihaz başına dakikada 2; boyut üst sınırı bilet ile |
| Satın alma doğrulama | Profil başına dakikada 5 |
| Veri dışa aktarma | Hesap günde 2 |
| Hesap silme isteği | Hesap günde 3 |
| Herkese açık gönderim (1.6) | Hesap yaşı >= 14 gün; haftada 3 |
| Çıkartma | `docs/29` §3.10 |

## 3. Kötüye kullanım

- Birden çok hız sınırını kısa sürede aşan profilin `trust` değeri düşer; `trust` düşünce yayın ve şikâyet ağırlığı etkilenir.
- Ardışık App Check hatası veya şüpheli kalıp: ilgili uid için geçici (1 saat) çevrim içi kilit; moderatör aracında görünür.
- Tüm sınırlar uzaktan yapılandırmadan (`config/flags`) ayarlanır; varsayılanlar bu tablodur.
- Bütçe koruması: Functions için `maxInstances` üst sınırı ve proje bütçe uyarısı (%50/%90/%100); aşımda herkese açık yüzeyler kapatılır (`docs/40` maliyet bölümü).

## 4. Güvenlik Kuralları ilkeleri (özet)

1. Varsayılan ret: `match /{document=**} { allow read, write: if false; }`.
2. `entitlements`, `pearlLedger`, `moderationQueue`, `purchases`, `reports`, `decisions`, `sanctions`, `appeals`, `auditLog`: istemci yazamaz; okuma kapalı veya yalnızca `request.auth.token.moderator == true`.
3. `players/{playerId}/**` yalnızca `ownerUid == request.auth.uid` ve `hasConsent()`.
4. Storage: `snapshots`, `review`, `plans`, `exports` istemciye yazma kapalı; `review` yalnız `moderator` okur.
5. Hiçbir kuralda `if true`. Denetim: `node scripts/check-backend-security.mjs` (CI).
