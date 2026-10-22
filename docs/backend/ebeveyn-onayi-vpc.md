# Doğrulanabilir ebeveyn onayı (VPC) akışı (1.5)

> Tasarım. Kapsam: 1.5 (çevrim içi açılış). 1.0'da hesap ve onay yoktur. Kaynak: `docs/29` §3.6, `docs/33` §3.9 şart 1, §4 `ConsentRecord`.

## 1. İlke

- Hesap her durumda **ebeveynindir**. Çocuk hesap açmaz, e-posta vermez.
- Çevrim içi her şey varsayılan kapalıdır. `ConsentRecord.state == granted` olmadan hiçbir sosyal/bulut belgesi yazılamaz (Güvenlik Kuralları `hasConsent()` + Functions girişi).
- Onay yöntemi ebeveynin **çocuk olmadığına** makul güvence verir. **Kredi kartı zorunlu değildir**; kart, mağaza yaş kapısı olarak kabul edilmiş ama tek yol olarak dayatılmaz (kartı olmayan aileyi dışlar, ek hassas veri toplar).

## 2. Yöntemler (seviyeli)

| Seviye | Yöntem | Ne zaman yeter | Not |
|---|---|---|---|
| A | E-posta artı (e-posta-artı): ebeveyn e-postasına bağlantı; ardından 48 saat sonra ikinci doğrulama e-postası ve geri alma bağlantısı | Yalnızca verinin **dışarıya açılmadığı** kullanım: bulut kayıt (yalnız sahibi görür) | COPPA "email plus" yalnız şirket içi kullanım için; ifşa varsa yetmez |
| B | Cihaz ebeveyn kapısı + işletim sistemi aile paylaşımı onayı (Apple "Ask to Buy"/Ekran Süresi, Google Family Link) sinyali | Arkadaş / ziyaret anahtarı | Platform sinyali varsa kayda yöntem olarak yazılır; sinyal yoksa C'ye düşer |
| C | Kimlik belgesi olmadan **bilgi tabanlı sınama**: ebeveyn hesabına e-posta kodu + kısa, ebeveyn için yazılmış çoktan seçmeli sorular (çocuğun yanıtlayamayacağı, yetişkin bilgisi gerektiren) | Arkadaş / ziyaret anahtarı | Yanıtlar saklanmaz; yalnız geçti/kaldı ve zaman |
| D | Görüntülü görüşme veya kimlik fotoğrafı | **Kullanılmaz** | Veri asgarisine aykırı; yalnız hukukçu zorunlu görürse |
| E | Küçük tutarlı kart işlemi | Yalnızca ebeveyn **isteyerek** seçerse alternatif | İşlem sonrası kart verisi sunucuda tutulmaz (ödeme sağlayıcıda kalır) |

Karar: arkadaşlar ve ziyaret (ifşa içerir) için **B veya C zorunlu**, A tek başına yetmez. Yalnız bulut kayıt için A yeter. Her onay anahtarı ayrıdır (`docs/33` §3.9).

## 3. Akış

```
Ebeveyn kapısı (cihazda)
  -> "Çevrim içi özellikleri aç" (resimli + yazılı özet, sade Türkçe)
  -> Ebeveyn e-postası girilir (Firebase Auth e-posta bağlantısı; parola yok)
  -> Politika sürümü gösterilir ve kabul edilir (hangi veri, neden, ne kadar)
  -> Anahtar seçimi: [bulut kayıt] [arkadaşlar ve ziyaret] (ayrı)
  -> Yöntem: anahtara göre A / B / C
  -> Sunucu: Function ConsentRecord yazar (state: granted, method, grantedAt, policyVersion)
  -> Ebeveyne onay özeti e-postası + tek tıkla geri alma bağlantısı
  -> İstemci capabilities() güncellenir; çevrim içi açılır
```

Her adım idempotenttir. Yarıda kalan akış `pending` kalır, 7 günde silinir; `pending` iken hiçbir çevrim içi yazım açılmaz.

## 4. ConsentRecord

| Alan | Açıklama |
|---|---|
| `playerId` | Onaylanan çocuk profili |
| `scope` | `cloud_save`, `friends_visits` (ayrı kayıt) |
| `state` | `pending`, `granted`, `revoked`, `expired` |
| `method` | `email_plus`, `platform_family`, `knowledge_check`, `card_micro` |
| `grantedAt`, `revokedAt` | Zaman damgaları |
| `policyVersion` | Onay anındaki politika sürümü |

Yazan: yalnız sunucu. Saklama: hesap silindikten sonra 3 yıl (hukukçu doğrular). Ebeveyn e-postası kayıtta çoğaltılmaz; `uid` ile bağlanır.

## 5. Yeniden onay ve geri alma

- Politika veya veri envanteri **maddi değişirse** `policyVersion` artar; eski onay `expired` olur, çevrim içi yazımlar kapanır, yerel oyun sürer. Ebeveyne bildirim gider.
- Geri alma: panel veya e-posta bağlantısı. Etki: `state: revoked`; çevrim içi yazım derhal kapanır; sunucu verisi 30 gün sonra silinir (`yas-bandi-silme-disa-aktarma.md`); oyun çevrimdışı eksiksiz çalışır (`docs/33` §3.9 şart 9).
- Ebeveyn e-postası geri döner (bounce) ise onay 14 gün sonra `expired`.

## 6. Kötüye karşı

- Ebeveyn kapısı yetişkin bilgisi gerektirir; çocuğun kendi başına geçmesi hedeflenen engeldir, yetkilendirme sayılmaz. Asıl güvence e-posta/platform sinyalidir.
- Aynı e-postadan açılabilecek profil sayısı 4. Onay denemesi: e-posta başına saatte 5 (`app-check-hiz-siniri.md`).
- Yöntem C soruları havuzdan rastgele; yanlış cevapta 1 saat bekleme.

## 7. Kabul testleri

| Kod | Test |
|---|---|
| MOD-C01 | Onaysız hesapta `players/*`, `islands/*` yazımı reddedilir (kural testi) |
| VPC-01 | `pending` iken `capabilities()` çevrim içi kapalı |
| VPC-02 | Geri almadan sonra yazım reddedilir, yerel oyun sorunsuz |
| VPC-03 | Politika sürümü artınca `expired` |
| VPC-04 | Yalnız A ile `friends_visits` açılamaz |
