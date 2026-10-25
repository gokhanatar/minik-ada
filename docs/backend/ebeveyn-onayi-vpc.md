# Doğrulanabilir ebeveyn onayı (VPC) akışı (1.5)

> Tasarım + sağlayıcıdan bağımsız kod (B2). Kapsam: 1.5 (çevrim içi açılış, `VITE_ONLINE` arkasında). 1.0'da hesap ve onay yoktur. Kaynak: `docs/29` §3.6, `docs/33` §3.9 şart 1, §4 `ConsentRecord`, `docs/adr/0010-karma-kitle.md` (karma kitle). Yöntem ve sağlayıcı seçimi ürün sahibinin ve hukuk incelemesinin kararıdır; kod bunlardan bağımsızdır.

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

## 3. Akış (karma kitle: onayı kim verir)

Kimin onay vereceğini **sunucu** belirler (`consentRequest`): yaş bandı + ülke eşiği (§9). İstemci yalnızca ister.

```
Çevrim içi bir özellik İLK KEZ açılır (gerçek akış; "Yakında" değil)
  -> Tarafsız yaş ekranı (yalnızca bant cihaza yazılır; kids kipinde atlanır)        [§9]
  -> Ebeveyn alanı -> "Çevrim içi izinler" (ebeveyn kapısı arkasında)
  -> Kapsamlar seçilir (hepsi kapalı başlar; arkadaşlar kapalıyken çıkartma/plan seçilemez)
  -> İstemci: misafir kimlik -> accountLink (profil: bant, takma ad kimlikleri, amblem) -> profileActivate -> consentRequest
  A) ebeveyn izni gereken bant (13 altı; ülke eşiğine göre 13-17):
       Sunucu: VpcProvider.start(...) -> oturum; ConsentRecord = pending_verification
       Ebeveyn sağlayıcı sayfasında doğrular (emülatörde sahte: `parentContact` önekiyle senaryo)
       Sağlayıcı -> consentWebhook (HMAC) ya da istemci consentGet'i yoklama -> granted (veya none)
  B) kendi onayını veren bant (yetişkin; eşiği geçmiş 13-17):
       Tek ekran: kapsamlar + "Onaylıyorum" -> doğrudan granted (method: self_adult / self_teen)
  -> İzin kapsamları aç/kapa: consentScopes (kapatmak serbest; doğrulananın ötesi yeni doğrulama)
  -> Geri çek: consentRevoke (her an; yazım derhal kapanır, oyun yerelde sürer)
  -> capabilities() güncellenir; çevrim içi açılır
```

Profil belgesi (yaş bandı, takma ad **kimlikleri**, amblem) VPC oturumundan **önce** oluşur; onay gelene kadar başka hiçbir veri yazılmaz, reddedilirse `none` kalır ve `pending` kayıt 7 günde temizlenir. Bu sıra hukuk incelemesinde doğrulanır (§11). Her adım idempotenttir; yarıda kalan akış `pending` kalır; `pending` iken hiçbir çevrim içi yazım açılmaz.

## 4. ConsentRecord

| Alan | Açıklama |
|---|---|
| `playerId` | Onaylanan çocuk profili |
| `scope` | `cloud_save`, `friends_visits` (ayrı kayıt) |
| `state` | tel durumu: `none`, `pending_verification`, `granted`, `reconsent_required`, `revoked` (docs/33 §4). `pending_verification` 7 günde dolar -> `none` |
| `method` | `email_plus`, `platform_family`, `knowledge_check`, `card_micro` (VPC); `self_adult`, `self_teen` (kişinin kendi onayı); `emulator` (yalnız emülatör/test); `vpc_denied` (ret kaydı). Değerler hukuk incelemesinden sonra sabitlenir |
| `grantedAt`, `revokedAt` | Zaman damgaları |
| `policyVersion` | Onay anındaki politika sürümü |

Sunucuya özgü ek alanlar (tel yanıtında yok): `approved` (doğrulanmış azami kapsam; `consentScopes` bunun içinde aç/kapa yapar), `vpcSessionId`/`vpcExpiresAt`/`vpcUrl` (bekleyen oturum), `requested` (ebeveynden istenen kapsamlar). Yazan: yalnız sunucu. Saklama: hesap silindikten sonra 3 yıl (hukukçu doğrular). Ebeveyn e-postası kayıtta çoğaltılmaz; `uid` ile bağlanır.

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

## 8. Sağlayıcı arayüzü ve seçenekler

Kod sağlayıcıdan bağımsızdır: işleyiciler yalnızca `VpcProvider` arayüzüne bakar (`apps/server/src/vpc/provider.ts`).

```ts
interface VpcProvider {
  readonly id: string;
  start(req: { uid, playerId, features, policyVersion, parentContact? }): Promise<VpcSession>; // {id, method, expiresAt, url|null}
  status(sessionId): Promise<"pending" | "approved" | "denied" | "expired">;                    // webhook gecikirse yoklama
  verifyWebhook(rawBody, signatureHex): ConsentWebhookBody | null;                              // HMAC-SHA256, sabit zamanlı
}
```

| Uygulama | Dosya | Kullanım |
|---|---|---|
| `EmulatorVpcProvider` | `vpc/emulator.ts` | Emülatör ve testler. **Gerçek doğrulama yoktur.** Senaryo `parentContact` önekiyle: `approve*` onay, `deny*` ret, `expire*` süre dolumu, diğeri bekler (`resolve()` ile elle). Yalnız `demo-*` emülatör projesinde seçilir |
| `ExternalVpcProvider` | `vpc/external.ts` | Gerçek sağlayıcı için **boş bağdaştırıcı iskeleti**. Seçim yapılana kadar `start/status` `vpc_unavailable` verir; webhook imza doğrulaması hazırdır. Kimlik bilgisi Secret Manager'dan (`MINIK_CONSENT_WEBHOOK_SECRET`, `MINIK_VPC_API_URL`); depoda yok |

Webhook gövdesi tek sözleşmedir (`ConsentWebhookBody`, `packages/schema/src/account-wire.ts`): `{uid, playerId, sessionId?, outcome: approved|denied, features, method, policyVersion}`, `x-minik-signature` = HMAC-SHA256(gizli, ham gövde).

**Sağlayıcı seçenekleri (karar ürün sahibinin; hukuk incelemesiyle):**

| Seçenek | COPPA'da kabul edilen yöntem | Artı | Eksi |
|---|---|---|---|
| Kart doğrulama (küçük tutarlı işlem) | Evet ("monetary transaction" yöntemi) | Yaygın, kolay doğrulanır | Kartı olmayan aileyi dışlar; ödeme sağlayıcı bağımlılığı; ebeveyn isteğiyle alternatif olmalı (§2 seviye E) |
| Resmî kimlik doğrulama (belge/selfie) | Evet ("government-issued ID" yöntemi) | Güçlü güvence | Veri asgarisine aykırı hassas veri; yalnız hukukçu zorunlu görürse (§2 seviye D) |
| Bilgi tabanlı sınama | Evet ("knowledge-based authentication") | Hassas belge yok; yanıt saklanmaz | Sağlayıcı/lisans gerekir; ülke kapsamı sınırlı |
| Görüntülü görüşme / imzalı form | Evet | — | Maliyetli, ölçeklenmez |
| E-posta artı | Yalnız veri dışarıya açılmıyorsa | Ucuz | Arkadaş/ziyaret için **yetmez** (§2) |

Platform sinyali (Apple Ask to Buy / Google Family Link) ek güvencedir, tek başına VPC sayılmaz. Seçilen yöntem `ConsentRecord.method` değerine ve `docs/store/gizlilik-*.md` etiketlerine işlenir.

## 9. Yaş bandı ve ülke eşiği (ADR 0010)

Tek kaynak: `packages/schema/src/age-policy.ts` (istemci, sunucu, sahte sunucu aynı kod).

| Bant | Onay | Takma ad | Herkese açık |
|---|---|---|---|
| `under_13` | her zaman ebeveyn izni (VPC) | kapalı küme (kelime seçici) | yok |
| `13_15`, `16_17` | ülke eşiği (aşağıda): bantın **en genç** yaşı eşiğin altındaysa ebeveyn, değilse kendisi | kapalı küme | yok |
| `adult` | kendisi (tek ekran, kapsamlar) | serbest metin + sunucu ad süzgeci | doğrulanmış yetişkin |

**Ülke tablosu** (`CONSENT_AGE_BY_COUNTRY`; kaba ülke kodu `accountLink.profile.country`, yerel ayar bölgesinden; yoksa varsayılan **18**, muhafazakâr): TR 18; US 13 (COPPA); GB/CA/AU 13; AB (GDPR md. 8): AT 14, BE 13, BG 14, HR 16, CY 14, CZ 15, DK 13, EE 13, FI 13, FR 15, DE 16, GR 15, HU 16, IE 16, IT 14, LV 13, LT 14, LU 16, MT 13, NL 16, PL 16, PT 13, RO 16, SK 16, SI 16, ES 14, SE 13. **Bu değerler tasarım girdisidir, hukuki görüş değildir; hukuk incelemesi kesinleştirir (U-08, C-01).**

**Kitle kipi** (`audienceMode`): `mixed` (varsayılan) | `kids` (Kids Category: yaş ekranı atlanır, herkes `under_13`). Tek ayrıştırma `parseAudienceMode`; istemci `VITE_AUDIENCE_MODE`, sunucu `MINIK_AUDIENCE_MODE`. Tanınmayan değer `kids` sayılır (yanlış yazım daha az korumalı kipe düşürmez). `kids` kipinde sunucu profili beyana bakmadan `under_13` kaydeder, `ab` talebi `under_13` olur, serbest metin takma ad reddedilir.

**Tarafsız yaş ekranı:** çevrim içi bir özellik ilk kez açılırken (varsayılan "Yakında" derlemesinde asla), yönlendirmesiz (varsayılan yaş ve ipucu yok), yaş sayısı tekerleği (4..99; büyük rakam + sayma noktaları, okumayı bilmeyen çocuk için). Cihaza yalnızca `{band, country}` yazılır; yaş/doğum tarihi/yıl saklanmaz. Değiştirme ebeveyn kapısı arkasında; sunucu profili oluştuktan sonra yerelde kilitli (`band_locked`; profil silme/yeniden kurma).

## 10. Sunucu otoriter kontroller

| Kontrol | Yer |
|---|---|
| Onay modu (`parent`/`self`) bant + ülkeden sunucuda | `consentRequest`, `consentScopes` (`client-api.ts`) |
| `granted` yalnız webhook/yoklama (ebeveyn) ya da kendi onayı (yetişkin) | `consentGrant`, `consentReconcile` (`account.ts`) |
| Onaysız hiçbir sosyal çağrı: arkadaşlık, ziyaret, çıkartma, görünürlük, analitik | `eligible()`/`hasConsent()`/`consent_required` (handlers) + Güvenlik Kuralları `consent()` |
| `reactions` istemciden oluşturulamaz (yalnız `stickerLeave`) | `firestore.rules` |
| `public` yalnız `ab == adult` talebi + doğrulanmış yetişkin | kurallar + `visibilitySet` |
| `requestId` idempotency (belge oluşturan sosyal çağrılar) | `idempotent()` (`pairing*`, `parentCode*`, `visitRecord`, `stickerLeave`, `report`) |
| Yetişkin serbest takma ad 13 altı izleyiciye gönderilmez | `cardOf()` (arkadaş/istek/engel listeleri dahil) |
| **Her** arkadaşlık tek tek ebeveyn onayı (B3): onaylayan tarafta `friendsVisit` onayı; ebeveyn gereken tarafta VPC doğrulamalı onay (kişinin kendi `self_*` onayı sayılmaz); etkinleştirmede yeniden denetim (`approvedBy`, karşı onay, engel) | `friendResolve` (`consent_required`, `parent_approval_required`, `request_invalid`) + `firestore.rules` (`friends`/`friendRequests` yazımı kapalı, onaysız profil istek okuyamaz) |
| Onay geri çekilince bekleyen istekler düşer, ebeveyn kodları kullanılamaz, bulut yedeği kapanır | `consentRevoke`; `backupList`/`backupRestore` `cloudSave` onayı; `storage.rules` `history/` ve `conflict/` okuması |
| Veri hakları onaydan bağımsız (inceleme, dışa aktarma, silme) | `dataSummary`, `exportData`, `accountDelete`, `deletionCancel` yalnız profil sahipliği ister |

## 11. Açık kalanlar

- **Sağlayıcı seçimi** (ürün sahibi) ve `ExternalVpcProvider` bağlama: `start/status` içeriği, sağlayıcı olay eşlemesi.
- **Hukuk incelemesi:** ülke tablosu değerleri; profil belgesinin (bant, takma ad kimlikleri, amblem) VPC öncesi oluşması; `country` alanının veri envanterine eklenmesi; yetişkin ↔ çocuk arkadaşlığına izin verilip verilmeyeceği (ürün + hukuk); yetişkinin `adultVerified` (herkese açık) doğrulaması.
- `purchaseVerify` onaysız da çalışır (B1 kararı: mağaza işlemi ebeveyn kapısı arkasında, kayıt `purchases/` altında işlem kimliği + ürün tutar; sosyal/yayın değildir). 13 altı için onay şartı eklenip eklenmeyeceği hukuk + ürün kararı.
- Yaş bandı değişimi için sunucu tarafı akış (bugün: profil silme/yeniden kurma).
- Gerçek ebeveyn kimliği toplama (Apple/Google/e-posta bağlantısı) yerel eklenti işidir; emülatörde sahte Google kimliği kullanılır (`parent-identity.ts`).
