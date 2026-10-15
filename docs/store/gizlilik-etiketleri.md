# App Store gizlilik etiketi ve Google Play veri güvenliği yanıtları (taslak)

> Kapsam: 1.0. `docs/64` A-13, A-25, G-17, G-24, G-26. Her yanıt `veri-envanteri.md` ve ölçüm kanıtıyla (ağ sayacı e2e, SDK taraması) tutarlı olmalıdır. Form soruları değişebilir; gönderimden önce güncel form metniyle karşılaştırılır (O-10).

## 1. App Store Connect — Uygulama Gizliliği

| Soru | Yanıt | Dayanak |
|---|---|---|
| Siz veya üçüncü taraf ortaklarınız bu uygulamadan veri topluyor musunuz? | **Hayır, bu uygulamadan veri toplamıyoruz** | K12; `veri-envanteri.md` §1 |
| Sonuç etiketi | "Veri Toplanmıyor" (Data Not Collected) | - |
| İzleme (tracking) | Yok; ATT istemi gösterilmez; `NSUserTrackingUsageDescription` anahtarı yok | F-04 |
| Gizlilik politikası URL'si | `[URL]` | O-02 |

Not: Apple tanımında "toplama", verinin cihazdan çıkıp geliştiriciye/üçüncü tarafa ulaşmasıdır. Cihazda kalan kayıt dosyası toplama sayılmaz. Mağaza satın alma işlemi Apple'ın kendisidir; geliştirici verisi değildir.

### Gizlilik bildirimi dosyası (PrivacyInfo.xcprivacy) taslağı

| Alan | Değer |
|---|---|
| `NSPrivacyTracking` | `false` |
| `NSPrivacyTrackingDomains` | boş |
| `NSPrivacyCollectedDataTypes` | boş |
| `NSPrivacyAccessedAPITypes` | Kullanılan "gerekçe isteyen API" kategorileri (ör. `NSPrivacyAccessedAPICategoryFileTimestamp` -> `C617.1`; `NSPrivacyAccessedAPICategoryDiskSpace` -> `E174.1` düşük disk uyarısı; `NSPrivacyAccessedAPICategoryUserDefaults` -> `CA92.1`). Kesin liste Capacitor ve eklentilerin derleme çıktısından denetlenir (A-13) |

## 2. Google Play Console — Veri güvenliği

| Soru | Yanıt | Dayanak |
|---|---|---|
| Uygulamanız, gerekli kullanıcı veri türlerinden herhangi birini topluyor veya paylaşıyor mu? | **Hayır** | K12 |
| Toplanan veri türleri | Yok | - |
| Paylaşılan veri türleri | Yok | - |
| Aktarım sırasında şifreleme | Veri toplanmadığı için form bu bölümü sormaz; sorarsa: ağ trafiği yalnız Google Play Billing (TLS), açık metin trafiği kapalı (G-18) | - |
| Kullanıcılar veri silme talebinde bulunabilir mi | Veri toplanmadığı için uygulanmaz; tüm veri cihazda, "Verilerimi sil" ebeveyn alanında (F-18) | - |
| Bağımsız güvenlik incelemesi | Hayır | - |
| Families politikasına uyum taahhüdü | Evet (hedef kitle çocuk yaş gruplarını içeriyorsa zorunlu) | §3.5 |

## 3. Diğer Play beyanları

| Beyan | Yanıt |
|---|---|
| Reklamlar | Uygulama reklam içermez (G-26) |
| Reklam kimliği | Kullanılmıyor; `com.google.android.gms.permission.AD_ID` bildirimde yok (G-17) |
| Uygulama erişimi | Tüm işlevler kısıtlamasız; giriş yok. Ebeveyn kapısı: ekrandaki soruyu yanıtlayın (G-28; `inceleme-notlari.md`) |
| Hedef kitle ve içerik | ÜS kararı (`docs/64` §3.5; öneri S2: çocuk yaş grupları dahil karma kitle) |
| Haber, sağlık, finans, devlet, COVID, VPN vb. | Uygulanmaz (G-29) |
| İçerik derecelendirmesi (IARC) | `docs/64` §3.6 tablosu; beklenen en düşük derece |

## 4. Tutarlılık kuralları

1. Bir bağımlılık güncellemesi ağ isteği eklerse `network.spec.ts` kırmızı olur; bu belge ve formlar güncellenmeden yayın yapılmaz.
2. 1.5 (çevrim içi) ile bu yanıtlar geçersizdir; `docs/64` E-01 listesi uygulanır.
