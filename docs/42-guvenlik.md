# 42 — Güvenlik

> Kapsam: **1.0** = tehdit modeli; ebeveyn kapısı; StoreKit 2 / Google Play Billing **yerel** doğrulama ve yetki önbelleği; `Iap` ve `EntitlementService` arayüzleri; kayıt bütünlüğü (`integrity`, karantina); istemci sertleştirme (WebView, ayrıştırıcılar, izinler); Apple Kids Category / Google Families uyum listesi. **Çevrim içi (1.5)** = sunucu tarafı satın alma doğrulama, sunucu-otoriter cüzdan, App Check, Güvenlik Kuralları, hız sınırları, kötüye kullanım önleme. Sunucu yapısının kendisi docs/40'tadır.

---

## 1. Amaç ve ilkeler

1. **1.0'da hedef hileyi engellemek değil, bozulmayı önlemektir.** Oyun tek oyunculu ve sıralamasızdır; kendi kaydını düzenleyen oyuncu yalnızca kendi deneyimini değiştirir. Güvenlik emeği şuraya harcanır: ada kaybolmasın, çocuk korunmuş kalsın, ebeveynin parası kazara harcanmasın, dışarıdan gelen dosya uygulamayı çökertmesin.
2. **Korunan varlıkların sırası:** çocuğun güvenliği ve mahremiyeti > oyuncunun adası > ebeveynin parası > gelir > oyun dengesi.
3. **Toplanmayan veri korunmak zorunda değildir.** 1.0'da cihazdan dışarı veri çıkmaz; güvenlik yüzeyinin büyük bölümü bu kararla ortadan kalkar.
4. **Dışarıdan gelen her bayt güvenilmezdir.** Dosya, QR, pano, mağaza yanıtı, (1.5) ağ yanıtı: hepsi sınırlarla ayrıştırılır, şemayla doğrulanır.
5. **İstemci sırrı yoktur.** Uygulamaya gömülen her anahtar çıkarılabilir; bütünlük kodları "kurcalama işaretidir", güvence değildir. Güvence gereken her şey 1.5'te sunucuya taşınır.
6. **Nazik başarısızlık.** Doğrulama başarısızlığı oyuncuyu cezalandırmaz: ada yüklenir, satın alınmış içerik çevrimdışı diye kilitlenmez, şüphe yalnızca işaret olarak kaydedilir.
7. **Korsan riski kabul edilir** (plan §3.9); dürüst oyuncuya sürtünme yaratan koruma eklenmez.

---

## 2. Kararlar

| Karar | Bu dosyadaki sonucu |
|---|---|
| K0, K12 | 1.0'da sunucu ve üçüncü taraf SDK yok; tek ağ kullanıcısı mağaza faturalandırma eklentisi. |
| K11 | 1.0: satın almalar mağaza makbuzuyla; ürünler tüketilmeyen; geri yükleme mağaza üzerinden. 1.5: İnci, yetkiler, etkinlik ödülü, yayınlanan UGC sunucu-otoriter. |
| K12 | iOS StoreKit 2, Android Google Play Billing; ince yerel Capacitor eklentisi; tek `Iap` arayüzü; web/geliştirmede sahte `Iap`. |
| K14 | Kids Category / Google Families kurallarına uyumlu tasarım; satın alma ve dış bağlantı ebeveyn kapısı arkasında; reklam yok; veri toplama yok. |
| K8 | Tamsayı koordinatlar: NaN, negatif ölçek, kayma sınıfı şema düzeyinde imkânsız. |
| K9 | Tek yazma yolu komutlardır; cüzdan için tek yazma yolu `wallet.*` komutlarıdır. |
| Plan §3.9 | 1.0'da tüketilen ürün ve abonelik yok; her satın alma öncesi ebeveyn kapısı; 3 dk geri al penceresi (İnci harcamaları); sayaçlı teklif yok. |
| Plan §7.5 | StoreKit 2: `Transaction.currentEntitlements`, doğrulanmış işlemler, `Transaction.updates`, Ask to Buy. Play Billing: `queryProductDetails`, `queryPurchases`, 3 gün içinde acknowledge, bekleyen satın alma. Yetkiler her açılışta yeniden okunur + yerel önbellek. Kayıtta `integrity` alanı. |
| Plan §7.5 (1.5) | Kayıt HMAC; sunucu makullük denetimi; Cloud Functions'ta satın alma doğrulama (App Store Server API / Play Developer API), idempotent teslim; Güvenlik Kuralları + App Check; hız sınırı. |
| Plan §5.4 | Ebeveyn kapısı yazılı/aritmetiktir; ayarlar, satın alma, dışa paylaşım, dışa/içe aktarma, mağaza bağlantıları kapı arkasındadır. |

---

## 3. Kurallar ve akışlar

### 3.1 Kapsam çizgisi

| Denetim | 1.0 | 1.5 |
|---|---|---|
| Ebeveyn kapısı | var | var (+ çevrim içi anahtarları) |
| Mağaza işlemi yerel imza doğrulaması | var | var (ilk katman) |
| Sunucu tarafı satın alma doğrulaması | yok | var (tüketilenler için zorunlu; tüketilmeyenler için yetki kaydı) |
| Yetki önbelleği | yerel, MAC'li | sunucudaki `wallet.entitlements` asıl; yerel önbellek çevrimdışı için |
| Kayıt şema + makullük doğrulaması (yüklemede) | var | var + sunucuda |
| `integrity` alanı yazımı | var | var; sunucu okur |
| İnci otoritesi | yerel | sunucu |
| App Check | yok | zorunlu |
| Güvenlik Kuralları | yok | var (docs/40 §3.9) |
| Hız sınırları | yalnızca ebeveyn kapısı denemesi | tüm çağrılabilir uç noktalar |
| Ağ izleme kanıtı (veri çıkmıyor) | DoD | gizlilik politikasındaki envanterle uyum denetimi |

### 3.2 Tehdit modeli

**Varlıklar:** V1 çocuğun güvenliği ve mahremiyeti · V2 oyuncunun adası (kayıt) · V3 ebeveynin parası · V4 gelir (yetkiler) · V5 uygulama bütünlüğü ve kararlılığı · V6 (1.5) hesaplar, sunucu verisi, diğer oyuncular, sunucu maliyeti.

**Aktörler:** A1 meraklı çocuk · A2 kurcalayan oyuncu (kayıt düzenleyici, kök erişimli cihaz) · A3 korsan (yamalı uygulama, sahte mağaza yanıtı) · A4 kötü niyetli dosya/QR gönderen · A5 (1.5) kötü niyetli arkadaş/ziyaretçi · A6 (1.5) otomatik istemci/bot · A7 tedarik zinciri (bağımlılık paketi) · A8 biz (hatalı yayın, unutulan hata ayıklama kodu).

| # | Tehdit | Aktör | Varlık | 1.0 duruşu | 1.5 denetimi |
|---|---|---|---|---|---|
| T1 | Kaydı düzenleyip kaynak/AS/İnci çoğaltma | A2 | V4, denge | **kabul edilir**; şema + makullük imkânsız durumu karantinaya alır; `integrity` işaretler | sunucu makullük; İnci ve yetkiler sunucuda; `trust` yalnızca herkese açık yüzeylere erişimi etkiler |
| T2 | Sahte satın alma (yamalı uygulama, sahte yanıt) | A3 | V4 | kabul edilir; yerel imza doğrulaması basit sahteciliği keser | tüketilenler yalnızca sunucu doğrulamasıyla teslim; App Check |
| T3 | Saat oynatma | A2 | denge | kazanç yok (zamanlayıcı yok); yalnızca etkinlik penceresi kayar; işaretlenir | sunucu saati |
| T4 | Kötü niyetli plan/ada dosyası (çökme, bellek tüketimi, sıkıştırma bombası, dev nesne sayısı) | A4 | V5, V2 | doğrulama hatları (docs/30 §3.6, docs/41 §3.6): boyut/derinlik/öğe tavanları, akış halinde açma, karantina, bulanıklaştırma testleri; içe aktarma öncesi otomatik yedek | aynı kod sunucuda |
| T5 | QR/pano ile bağlantıya veya komuta yönlendirme | A4 | V1 | QR/pano içeriği yalnızca `MNK1` önekli plan olarak yorumlanır; hiçbir koşulda adres açılmaz, komut çalışmaz | aynı |
| T6 | Dosyayla uygunsuz ad/çizim taşıma | A4 | V1 | içe aktarma ebeveyn kapısında; adlar alıcıda yeniden süzülür; dış metin ve çizimler varsayılan gizli (docs/33 §3.2) | + sunucu ön denetimi |
| T7 | Çocuğun kazara/izinsiz satın alması | A1 | V3 | HUD'da mağaza yok; her satın almada tek kullanımlık ebeveyn kapısı; mağazanın kendi kimlik doğrulaması; aylık sınır (docs/25) | aynı |
| T8 | Çocuğun oyundan dışarı çıkması (bağlantı, paylaşım) | A1 | V1 | dış bağlantı yalnızca Ebeveyn alanında; paylaşım kapıda; WebView gezinmesi kapalı | aynı |
| T9 | Kişisel veri sızıntısı | — | V1 | toplanan veri yok; dışa çıkan dosyalarda kimlik ve üst veri yok | veri asgarisi; kurallar; erişim günlüğü |
| T10 | Ad/metin üzerinden arayüze kod enjeksiyonu | A4 | V5 | metin yalnızca metin düğümü olarak basılır (ham HTML basma lint yasağı); adlarda izinli karakter kümesi; CSP satır içi betiği engeller | aynı |
| T11 | Bağımlılık paketinin veri sızdırması / kötü kod | A7 | V1, V5 | kilit dosyası, sürüm sabitleme, yeni bağımlılık ADR'si, ağ API'si taraması, CSP `connect-src 'self'` | + sunucu bağımlılık denetimi |
| T12 | Tanılama günlüğü/analitik tamponunda hassas veri | A8 | V1 | günlükte serbest metin yok; yalnızca sayımlı değerler ve içerik kimlikleri (docs/43) | aynı |
| T13 | Hata ayıklama menüsünün yayına sızması | A8 | V4, V5 | derleme bayrağı; yayın paketinde hata ayıklama kodunun bulunmadığı CI taraması | aynı |
| T14 | Çocuğun ebeveyn kapısını deneme-yanılmayla geçmesi | A1 | V1, V3 | yazıyla sorulan çarpma; her denemede yeni soru; 3 yanlışta bekleme | aynı |
| T15 | Aynı cihazı kullanan kardeşin adayı silmesi | A1 | V2 | Geri Dönüşüm Kutusu, 7 günlük yedek, "Verilerimi sil" kapıda + kod | + bulut yedek |
| T16 | Hesap ele geçirme | A5 | V6 | — | kimlik sağlayıcı girişi (parola saklamıyoruz); kritik işlemlerde yeniden kimlik doğrulama; ebeveyne e-posta bildirimi |
| T17 | Başkasının kaydını okuma/yazma | A5, A6 | V6 | — | Güvenlik Kuralları sahiplik denetimi; sunucu-otoriter yollar istemciye kapalı |
| T18 | Yabancının çocuğa ulaşması | A5 | V1 | — | arama/öneri yok; QR 120 sn + karşılıklı işaret + iki ebeveyn onayı; sohbet yok (docs/29) |
| T19 | Sahte istemciyle toplu istek, maliyet saldırısı | A6 | V6 | — | App Check; uç nokta hız sınırları; bütçe alarmı; acil kapatma anahtarı |
| T20 | Senkron/dosya paylaşımıyla İnci çoğaltma | A2 | V4 | yerelde mümkün; kabul edilir (İnci 1.0'da satılmaz) | cüzdan doğuşu profil başına bir kez + üst sınır (docs/40 §3.6) |
| T21 | İade suistimali (al, iade et, içeriği tut) | A3 | V4 | mağaza sorgusunda işlem kaybolunca yetki askıya alınır | mağaza sunucu bildirimleri -> yetki geri alma |
| T22 | İsteğin yeniden oynatılması / çift teslim | A6 | V4 | tüketilmeyen ürün: sahiplik ikili, çift teslim anlamsız | `requestId` idempotency; işlem kimliği tekilliği |
| T23 | Kaybolan/çalınan cihazdaki veri | — | V1 | cihazda kişisel veri yok; OS cihaz şifrelemesi | + uzaktan oturum iptali |

Kabul edilen riskler (1.0): T1, T2, T3, T20. Bunlar ADR'de kayıtlıdır; 1.5'te yeniden değerlendirilir.

### 3.3 Ebeveyn kapısı (tek tanım; diğer dokümanlar buraya atıf verir)

**Amaç:** okuma-yazma ve çarpım bilmeyen çocuğun geçememesi; yetişkinin 10 saniyede geçmesi. Kimlik doğrulama değildir.

| Kural | Değer |
|---|---|
| Soru | iki sayının çarpımı, sayılar **yazıyla** ("on üç çarpı yedi kaç eder?"); ilk çarpan 11–19, ikinci 3–9 |
| Yanıt | ekrandaki rakam tuş takımı (sistem klavyesi değil) |
| Her gösterimde | yeni rastgele soru; aynı soru yeniden denenemez |
| Yanlış yanıt | yeni soru; 3 ardışık yanlış -> 30 sn bekleme; bekleme süresince kapı kapalı (bu bir oyun zamanlayıcısı değil, güvenlik gecikmesidir; çocuk HUD'ında görünmez) |
| İpucu / "unuttum" | yok |
| Yerelleştirme | soru ICU anahtarıdır; sayı sözcükleri dil paketinden (K17) |
| Erişilebilirlik | metin ölçeğine uyar; ekran okuyucu soruyu okur (yetişkin için); renk veya sese bağlı değildir |
| Çocuğa görünüm | kapı bir "büyüğünü çağır" piktogramıyla açılır; çocuk ne olduğunu anlar, geçemez |

**Kapı belirteci (`GateToken`)**

| Alan | Kural |
|---|---|
| `scope` | `purchase`, `share`, `import_export`, `settings`, `external_link`, `camera_permission`, `delete_data`, `online` (1.5) |
| Ömür | 5 dk **veya** Ebeveyn alanından çıkış **veya** uygulamanın arka plana geçmesi (hangisi önce) |
| `purchase` kapsamı | **tek kullanımlık**; her satın alma yeni kapı ister; oturumla devralınmaz |
| `delete_data` kapsamı | tek kullanımlık + ek onay kodu (docs/33 §3.12) |
| Diğer kapsamlar | oturum içinde yeniden kullanılabilir |
| Çevrim içi ebeveyn alanı (B3) | Ebeveyn alanı açıkken alt panellerde hafif eylemler (arkadaşlık kabul/ret/kaldır/engelle/engeli kaldır, veri indirme, çevrim içini durdurma) belirteci yeniden sormaz; **geri dönüşü zor** eylemler (bulut yedeği geri yükleme, hesabı silme) her seferinde **taze kapı** ister. Raporla ve engelle kapı **istemez** (çocuğun yardım istemesi engellenmez); engeli kaldırmak yalnızca ebeveyn alanındadır |
| Saklama | yalnızca bellekte; kayda, günlüğe, analitiğe yazılmaz |
| Zorlama | kapı gerektiren komutlar (`settings.relaxations.*`, `iap.purchase`, `share.*`, `import.*`, `export.*`) geçerli belirteç olmadan komut doğrulayıcıda reddedilir (arayüz atlansa bile) |

**Durum makinesi**

```
CLOSED -> ASKING -> (doğru) OPEN(scope, 5 dk) -> CLOSED
ASKING -> (yanlış x1, x2) ASKING(yeni soru)
ASKING -> (yanlış x3) COOLDOWN(30 sn) -> CLOSED
OPEN -> (arka plan | süre | çıkış) CLOSED
```

Mağaza listeleme kararı Kids Category / Aileler ise satın alma kapısı hiçbir ayarla kapatılamaz (docs/33 §3.2).

### 3.4 Satın alma arayüzleri

**`Iap` (platform katmanı; iki mağaza, tek arayüz)**

```
interface Iap {
  isAvailable(): Promise<boolean>
  getProducts(ids: ProductId[]): Promise<Result<StoreProduct[]>>
  purchase(id: ProductId): Promise<Result<PurchaseResult>>          // "purchased" | "pending" | "cancelled"
  ownedTransactions(): Promise<Result<OwnedTransaction[]>>          // mağazanın "şu an sahip olunanlar" yanıtı
  restore(): Promise<Result<OwnedTransaction[]>>                    // kullanıcı başlatır; mağaza kimlik sorabilir
  finish(txId: string): Promise<Result<void>>                       // iOS: finish; Android: acknowledge
  onUpdate(listener: (t: OwnedTransaction) => void): Unsubscribe    // açılışta ilk iş abone olunur
}
type StoreProduct = { id, displayPrice, currencyCode, title, familyShareable }
type OwnedTransaction = {
  productId, txId, originalTxId, purchasedAt,
  state: "purchased" | "pending" | "revoked",
  ownership: "purchased" | "family_shared",
  verified: boolean,                 // mağaza imzası yerelde doğrulandı mı
  needsFinish: boolean,
  proof: string                      // iOS: imzalı işlem (JWS); Android: satın alma belirteci. 1.0'da yalnızca saklanır
}
```

| Uygulama | Not |
|---|---|
| `StoreKit2Iap` (iOS) | §3.5.1 |
| `PlayBillingIap` (Android) | §3.5.2 |
| `FakeIap` (web/geliştirme/test) | betiklenebilir: iptal, bekleyen, gecikmeli yanıt, iade, çift bildirim, aile paylaşımı, doğrulanmamış işlem |

**`EntitlementService` (services katmanı)**

```
interface EntitlementService {
  capabilities(): { serverVerified: boolean, consumables: boolean, subscriptions: boolean }
  has(entitlementId: EntitlementId): boolean            // eşzamanlı; önbellekten
  list(): Entitlement[]                                  // eşzamanlı
  status(entitlementId): "active" | "suspended" | "none"
  refresh(reason: "launch" | "resume" | "after_purchase" | "manual"): Promise<Result<RefreshOutcome>>
  purchase(productId: ProductId, gate: GateToken): Promise<Result<PurchaseResult>>
  restore(gate: GateToken): Promise<Result<RefreshOutcome>>
  onChange(listener: (e: Entitlement[]) => void): Unsubscribe
}
```

**`LocalEntitlementService` davranışı (1.0)**

| Yöntem | Davranış |
|---|---|
| `capabilities()` | `{serverVerified:false, consumables:false, subscriptions:false}` |
| `has`, `list`, `status` | yerel önbellekten; ağ yok; her zaman çalışır |
| `refresh` | `Iap.ownedTransactions()` -> §3.5.3 uzlaştırma; ağ yoksa `{ok:true, value:{changed:false, source:"cache"}}`; açılışı bloklamaz |
| `purchase` | `GateToken(purchase)` yoksa `denied`; varsa `Iap.purchase` -> doğrulama -> önbellek -> `finish` |
| `restore` | `Iap.restore()` -> uzlaştırma |
| Tüketilen ürün / abonelik kimliği ile `purchase` | `unavailable` (katalogda zaten yok; ikinci savunma) |

Ürün kimlikleri iki mağazada aynıdır ve içerikteki `Purchase` tanımına bağlıdır (docs/25, docs/47): `productId -> entitlementId[]` eşlemesi içerik verisidir, kodda geçmez.

### 3.5 Mağaza doğrulaması ve yetki önbelleği

#### 3.5.1 StoreKit 2 (iOS) — yerel doğrulama

| Adım | Kural |
|---|---|
| Açılış | uygulama başlar başlamaz `Transaction.updates` dinleyicisi kurulur (Ask to Buy onayı, başka cihazdaki satın alma, iade buradan gelir) |
| Sahiplik | `Transaction.currentEntitlements` dizisi okunur; her öğe bir doğrulama sonucudur |
| İmza | yalnızca **doğrulanmış** (`verified`) sonuçlar kabul edilir; doğrulanmamış olan yok sayılır + tanılama kaydı |
| Alan denetimleri | `productID` katalogda; paket kimliği bizimki; `revocationDate` boş; ürün türü tüketilmeyen |
| Ortam | üretim derlemesi hem üretim hem sandbox işlemlerini kabul eder (mağaza incelemesi ve TestFlight sandbox kullanır); Xcode yerel ortamı yalnızca geliştirme derlemesinde |
| Satın alma sonucu | başarı -> doğrula -> yetkiyi önbelleğe yaz -> **sonra** `finish()`; kullanıcı iptali -> sessiz; beklemede (Ask to Buy) -> "büyüğün onayı bekleniyor" durumu, yetki verilmez |
| Aile Paylaşımı | `ownershipType = familyShared` kabul edilir (ürün paylaşıma açıksa) |
| Geri yükleme | "Satın alımları geri yükle" düğmesi `AppStore.sync()` çağırır (kimlik sorabilir); olağan açılışta buna gerek yoktur |
| İade / iptal | işlem `updates`'te iptal edilmiş olarak gelir veya `currentEntitlements`'tan düşer -> yetki `suspended` |
| Kanıt | imzalı işlem gösterimi (`proof`) 1.0'da **saklanmaz**: köprüden geçer, teslimden sonra atılır (kayda yalnızca işlem kimliği özeti girer). 1.5'te İnci için sunucu doğrulamasıyla birlikte taşınacak (sunucu işlemi mağazadan doğrular) |
| JS'e geçen | yalnızca `OwnedTransaction` özeti; doğrulama yerel kodda yapılır |

#### 3.5.2 Google Play Billing (Android) — yerel doğrulama

| Adım | Kural |
|---|---|
| Bağlantı | `BillingClient` bağlantısı; kopunca üstel geri çekilmeyle yeniden bağlanır; bekleyen satın almalar etkin |
| Sahiplik | her açılışta ve her öne gelişte `queryPurchasesAsync` (tek seferlik ürünler) |
| İmza | satın alma JSON'u + imza, uygulamaya gömülü mağaza açık anahtarıyla **yerel kodda** doğrulanır; doğrulanamayan yok sayılır |
| Alan denetimleri | paket adı bizimki; ürün kimliği katalogda; durum `PURCHASED` |
| Bekleyen | durum `PENDING` -> yetki verilmez; "işleniyor" durumu; tamamlanınca dinleyici/yeniden sorgu yetkiyi açar |
| Acknowledge | yetki önbelleğe yazıldıktan **sonra** `acknowledgePurchase`; 3 gün içinde yapılmazsa mağaza iade eder -> başarısızsa her açılış/öne gelişte yeniden denenir; `ackState` önbellekte izlenir |
| Tüketme | asla `consume` çağrılmaz (ürünler tüketilmeyen) |
| Çoklu adet | kapalı |
| İade / iptal | işlem sorgu sonucundan düşer -> yetki `suspended` |
| Kanıt | satın alma belirteci (`proof`) 1.0'da **saklanmaz**: köprüden geçer, teslimden sonra atılır. 1.5'te sunucu doğrulamasıyla (Play Developer API) birlikte taşınacak |
| Açık anahtar | repoda YOK: derleme anında `MINIK_PLAY_PUBLIC_KEY` (ortam değişkeni, `local.properties` ya da `~/.gradle/gradle.properties`) ile `BuildConfig` alanına yazılır. Release'de boşsa doğrulama başarısız olur (`unverified`, teslim yok); debug'da paket adı denetimiyle geçilir ve uyarı yazılır |

#### 3.5.3 Uzlaştırma kuralları (iki platformda aynı)

Girdi: mağazanın **başarılı** "sahip olunanlar" yanıtı `S`, yerel önbellek `C`.

| Durum | Eylem |
|---|---|
| `S`'de var, `C`'de yok | yetki eklenir (`active`), `finish`/acknowledge yapılır |
| `S`'de var, `C`'de `suspended` | `active` yapılır |
| `S`'de yok, `C`'de `active` | Android/sahte: `suspended` yapılır (iade/iptal; yalnızca mağaza **başarıyla** yanıtladıysa). iOS: yalnızca `S`'de açık `revoked` (`revocationDate`) varsa; yerel kod iptal edilmiş işlemleri `Transaction.all`'dan ayrıca bildirir |
| `S`'de var ama imza doğrulanamadı | yetki verilmez, **var olan yetki düşürülmez** (ör. Android'de açık anahtar eksik); açık `revoked` varsa yine geri alınır |
| `S`'de `pending` | yetki verilmez; `pending` kaydı tutulur |
| Mağaza yanıtı **alınamadı** (ağ yok, hata, zaman aşımı) | **hiçbir yetki düşürülmez**; önbellek aynen geçerli |
| Önbellek dosyası yok/bozuk/MAC tutmuyor | önbellek boş kabul edilir; mağaza yanıtı gelene kadar ücretli içerik `suspended` davranışında |

**Önbellek tazeliği:** önbelleğin süresi dolmaz (G0 kararı: yetki önbelleği süresiz); satın alınmış içerik çevrimdışı diye kilitlenmez. Ağ varken her açılışta ve ön plana dönüşte sessiz `refresh` yapılır.

**`suspended` (askıda) içerik davranışı** (plan §13 madde 72, "yerleştirilmiş eşyalara nazik"):

- Adaya yerleştirilmiş nesneler, giyilmiş parçalar, kayıtlı yaratımlar **kalır ve çalışır**.
- Katalogda ilgili tarifler kilitli silüet olur; yeni kopya yerleştirilemez, yeni yaratıma eklenemez.
- Çocuğa açıklama, fiyat veya uyarı gösterilmez; Ebeveyn alanında "bu paket için satın alma kaydı bulunamadı" satırı ve "geri yükle" düğmesi görünür.

**Kenar senaryoları (hepsi `FakeIap` ile otomatik test edilir)**

| Senaryo | Beklenen |
|---|---|
| Çift dokunma | tek satın alma akışı (akış kilidi) |
| Ödeme alındı, yanıt gelmeden uygulama kapandı | açılışta dinleyici/sorgu işlemi bulur, yetki verilir, `finish` yapılır |
| Yanıt gecikti (dakikalar) | "işleniyor" durumu; oyun bloklanmaz |
| Ask to Buy / bekleyen | yetki yok; onay gelince açılır |
| İptal | sessiz dönüş |
| İade | sonraki başarılı sorguda `suspended` |
| Geri yükleme, satın alma yok | "bulunamadı" (Ebeveyn alanı metni) |
| Aile paylaşımı (yalnızca iOS) | yetki verilir |
| Doğrulanmamış işlem | yok sayılır + tanılama |
| Acknowledge başarısız (Android) | yeniden deneme; 3 gün dolmadan |
| Aynı işlem iki kez bildirildi | yetki ikili olduğundan etkisiz |
| Yeni cihaz / OS yedeğinden dönüş | önbellek yok (yedeğe girmez) -> açılışta mağazadan okunur |

#### 3.5.4 Sunucu tarafı doğrulama (1.5 hedef)

- `purchaseVerify({requestId, platform, proof})` çağrılabilir Function (docs/40 §3.10). **Tel sözleşmesi tek yerdedir:** `packages/schema/src/purchase-wire.ts` (Zod); istemci (`services-firebase`), sunucu (`apps/server`) ve sahte sunucu (`testkit/fake-server`) aynı şemayı kullanır. `platform`: `appstore | play` (sahte mağaza `fake` sunucuya gitmez: kanıtı yoktur). `proof`: iOS = `jwsRepresentation` (üç base64url parça); Android = JSON metni `{"productId","token","signature"?}` (`token` = Play `purchaseToken`; `signature` isteğe bağlıdır, sunucu yetkili kaynak olarak Play Developer API'ye sorar). Yanıt: `{status: delivered | already_delivered | pending | refunded, productId, pearls, balance}`.
- **İstemci tarafı (yalnızca `VITE_ONLINE`; 1.0 varsayılan derlemesi etkilenmez):** mağaza işlemi yerelde doğrulanır, yetki yazılıp kayıt kalıcılaştırılır, SONRA `proof` bellekten sunucuya sunulur (`StoreEntitlements.setVerifier`). `proof` kayda, önbelleğe, günlüğe ve analitiğe yazılmaz (yukarıdaki 1.0 kuralı aynen geçerli). Karar üç değerlidir:

  | Karar | Ne zaman | Yerel yetki | İşlem (`finish`/acknowledge) |
  |---|---|---|---|
  | `confirmed` | `delivered`, `already_delivered` | kalır | bitirilir |
  | `retry` | ağ yok, zaman aşımı, hız sınırı, mağaza erişilemez (`unavailable`), `pending`, hesap durumu hataları (`no_active_profile`, `not_owner`, `app_check_required`, `consent_required`), istek biçim hatası (`bad_request*`: istemci hatası oyuncunun hakkını düşürmemeli) | **korunur** | bitirilmez; her açılış/ön plana dönüşte yeniden sunulur |
  | `denied` | `refunded`; `tx_owned_by_other`; geçersiz kanıt/ürün (`bad_jws`, `bad_chain`, `bad_signature`, `bundle_mismatch`, `bad_payload`, `tx_mismatch`, `tx_not_found`, `unknown_product`, `bad_proof`) | verilmez / **geri alınır** (iade kuralıyla aynı yol: yetki `suspended`, yerleştirilmişler kalır) | bitirilmez; aynı oturumda yeniden yetki verilmez |

- **İdempotency:** istemci `requestId`'yi işlemden türetir (`pv-` + özet(mağaza, işlem kimliği, kanıt)); aynı işlem her yeniden sunuşta aynı kimliği taşır, ham işlem kimliği ve kanıt tel üzerinde okunmaz. Kanıt özete girer: iade sonrası imzalı işlem değişir, yeni kimlik çıkar ve sunucunun 24 saatlik önbelleği iadeyi gizlemez. Sunucu ayrıca işlem düzeyinde tekildir (`purchases/{mağaza_özet}`), `requestId` farklı olsa da ikinci teslim olmaz.
- **Hata sınıfları** (`packages/schema/src/wire-errors.ts`, bağlayıcı ve sahte sunucu aynı fonksiyonu kullanır): `permission-denied` (yetki/sahiplik/onay), `invalid-argument` (biçim ve geçersiz kanıt), `unavailable` (`store_unavailable`), `resource-exhausted` (`rate_limited`), diğerleri `failed-precondition`. İstemci sunucu nedenini (`HttpsError.message`) `ServiceError.detail` olarak okur.
- iOS: imzalı işlem sunucuda doğrulanır ve App Store Server API ile teyit edilir. Android: satın alma belirteci Play Developer API ile sorgulanır.
- Teslim idempotenttir: anahtar `originalTxId` / satın alma belirteci; aynı işlem iki kez teslim edilmez (`purchases/{txId}`).
- **Tüketilen ürünler (İnci paketi):** sıra = mağaza ödemesi -> sunucu doğrulaması -> sunucu cüzdana yazar -> istemci ancak bundan sonra işlemi bitirir/tüketir. Sunucu yanıtı gelmeden işlem bitirilmez; açılışta bitmemiş işlemler yeniden sunulur.
- **İade:** App Store sunucu bildirimleri ve Play gerçek zamanlı geliştirici bildirimleri -> yetki `suspended`; iade edilen İnci harcandıysa bakiye eksiye düşmez, sıfırda kalır ve sonraki kazanımlardan düşülmez (çocuk cezalandırılmaz; tekrarlayan suistimal hesap düzeyinde satın almayı kapatır).
- **Abonelik (Ada Kulübü; yalnızca çevrim içi plan, uygulanmaz):** çevrimdışı oyunda abonelik yoktur. Çevrim içi dönem kararı verilirse ayrıca tasarlanır; iptalde kazanılanlar kalır (plan §3.9).
- Hesap bağlandığında Android'de `obfuscatedAccountId`, iOS'ta `appAccountToken` alanlarına `playerId`'nin özeti yazılır (işlem-profil eşlemesi).

### 3.6 Kayıt bütünlüğü

**Katmanlar** (dıştan içe):

| Katman | Amaç | Nerede |
|---|---|---|
| Atomik yazma, çoklu anlık görüntü, yedekler | yarım/bozuk yazma | docs/39 |
| `checksum` (SHA-256) | bozulma tespiti | kayıt zarfı |
| Komut günlüğü kayıt başı CRC + zincir özeti | yırtık kuyruk tespiti | docs/39 |
| Zod şeması | yapı doğruluğu | yükleme |
| Aralık ve referans doğrulaması + **karantina** | imkânsız tekil nesne | yükleme |
| Makullük denetimi | imkânsız toplam durum | yükleme (1.0: yalnızca kırp + işaretle) |
| `integrity.mac` | kurcalama işareti | zarf |
| `integrity.counters` | sunucunun 1.5'te yapacağı makullük için ham veri | zarf |

**`integrity` alanı**

| Alt alan | İçerik |
|---|---|
| `scheme` | `hmac-sha256-v1` |
| `keyId` | `app-1` (anahtar döndürmesi için) |
| `mac` | HMAC-SHA256(K_kayıt, `payload` özeti + `playerId` + `seq` + `counters` kanonik baytları) |
| `prevHash` | bir önceki anlık görüntünün `payload` özeti (süreklilik zinciri) |
| `counters` | `playTimeSec`, `sessions`, `cmdTotal`, `cpEarnedTotal`, `coinEarned`, `coinSpent`, `pearlsEarned`, `pearlsSpent`, `inspirationEarned`, `materialsGathered`, `objectsPlacedTotal` |
| `flags` | yapışkan işaretler: `clock_rollback`, `os_restore`, `file_restore`, `foreign_import`, `mac_mismatch`, `counter_mismatch`, `quarantine_used`, `clamped`, `rekeyed`, `debug_build` |

**Anahtar:** `K_kayıt = HKDF(K_gömülü, "save-v1")`; `.minik` kabı için `K_kap = HKDF(K_gömülü, "container-v1")` (docs/41 §4.1). `K_gömülü` uygulamaya gömülüdür ve tüm kurulumlarda aynıdır — çünkü MAC'in başka cihazda (içe aktarma) ve 1.5'te sunucuda doğrulanabilmesi gerekir. Sonuç: kararlı bir saldırgan anahtarı çıkarıp geçerli MAC üretebilir. MAC yalnızca sıradan dosya düzenlemeyi görünür kılar.

**Kurallar**

1. MAC uyuşmazlığı **yüklemeyi engellemez.** `mac_mismatch` işareti yazılır; karar şema + aralık + makullük denetimlerindedir.
2. İşaretler oyuncuya gösterilmez, oynanışı etkilemez, silinmez. 1.0'daki tek tüketicisi tanılama ekranıdır (destek kodu).
3. Sayaçlar komut işleyicilerinde artar (tek yazma yolu); bakiye ile sayaç farkı tutmuyorsa `counter_mismatch`.
4. Makullük ihlalinde 1.0 davranışı: negatif/tavan üstü para birimi ve malzeme -> aralığa kırpılır (`clamped`); AS/parsel/bina tutarsızlığı -> dokunulmaz, yalnızca işaretlenir (oyuncunun adasını "düzeltmeye" çalışmak bozulma riskidir).
5. Karantina: şemayı veya aralığı geçemeyen **tekil** nesne/yaratım/çizim ana durumdan çıkarılıp `quarantine[]` listesine ham haliyle konur; ada yüklenir; Ebeveyn alanı -> Tanılama'da sayı görünür; sonraki uygulama sürümü açılışta karantinayı yeniden dener (hata bizdeyse geri kazanılır).
6. Karantina tavanı: 200 öğe (`QUARANTINE_MAX`, docs/39 §3.8) veya 1 MB; aşılırsa en eski öğeler `corrupt/` dökümüne yazılıp listeden düşer.
7. Geliştirme derlemesinde üretilen kayıtlar `debug_build` işareti taşır; yayın derlemesi bunları yükler ama işaret kalır.

### 3.7 Cüzdan modülü (`core/wallet`)

| Kural | 1.0 | 1.5 |
|---|---|---|
| Kapsam | İnci bakiyesi + yetki listesi görünümü | aynı |
| Yazma yolu | yalnızca `wallet.earn`, `wallet.spend`, `wallet.refund` komutları | komutlar sunucu isteğine dönüşür; yerel durum sunucu yanıtının yansımasıdır |
| Okuma | seçiciler | aynı seçiciler |
| Kaynak doğrulama | `wallet.earn` yalnızca içerikte tanımlı kazanım kimliğiyle (başarım, koleksiyon sayfası, etkinlik) ve kimlik başına bir kez | sunucu aynı kuralı uygular |
| Harcama geri alma | 3 dk pencere (`wallet.refund`), yalnızca kozmetik henüz kullanılmadıysa | sunucuda |
| İnci -> Sikke | yok (plan §3.8) | yok |
| Modül sınırı | `core`'un geri kalanı cüzdanı yalnızca arayüzünden kullanır; lint: `wallet` iç durumuna dışarıdan erişim hata | modül uygulaması değişir, arayüz değişmez |

### 3.8 İstemci sertleştirme

**WebView ve uygulama kabuğu**

| Kural | Değer |
|---|---|
| İçerik Güvenlik Politikası | docs/41 §3.1 kural 2; `object-src 'none'`; `base-uri 'none'`; `form-action 'none'` |
| Uzak kod | yok; tüm betikler pakette; dinamik betik yükleme ve `eval` yok |
| Gezinme | WebView yalnızca yerel içeriği yükler; dış adres WebView içinde **asla** açılmaz; Ebeveyn alanındaki bağlantılar sistem tarayıcısında açılır (kapı `external_link`) |
| Özel şema / derin bağlantı | 1.0'da kayıtlı URL şeması ve evrensel bağlantı **yok**; tek dış giriş dosya açmadır (`.minik`, `.minikplan`) ve kapıdan geçer |
| Yerel köprü | eklenti yöntemleri tür ve aralık denetimi yapar; dosya yolu alan yöntemler yalnızca uygulama veri dizini altını kabul eder (yol geçişi denetimi) |
| WebView hata ayıklama | yayın derlemesinde kapalı |
| Ekran içeriği | hassas ekran yok; ekran görüntüsü engeli gerekmez |
| Düz metin trafik | kapalı |
| Pano | yalnızca kullanıcı "Yapıştır"a bastığında okunur; içerik saklanmaz |

**Ayrıştırıcı sınırları** (tek tablo; ayrıntı ilgili dokümanda)

| Girdi | Sınırlar | Doküman |
|---|---|---|
| Plan zarfı | 64 KB dosya, 512 KB açılmış, derinlik 8 | docs/30 §3.6 |
| `.minik` | 24 MB dosya, 24+8 MB açılmış, derinlik 16, 20.000 nesne | docs/41 §3.6 |
| QR | 8 kare x 1.000 karakter; yalnızca `MNK1` öneki | docs/30 §3.4 |
| Ad metni | grafem sınırı, izinli karakter kümesi | docs/32 §3.5 |
| Çizim | 4.096 bayt, 64x64, palet aralığı | docs/32 §3.8 |
| Mağaza yanıtı | şema doğrulaması; bilinmeyen ürün kimliği yok sayılır | §3.5 |

Tüm ayrıştırıcılar: istisna fırlatmaz (`Result` döner), tavan üstü bellek ayırmaz, işçi iş parçacığında ve zaman aşımıyla çalışır.

**İzinler (asgari küme)**

| Platform | İzin | Ne için | Ne zaman istenir |
|---|---|---|---|
| iOS | kamera (1.5+) | QR tarama (arkadaş eşleşmesi) | ilk taramada, kapı arkasından; 1.0'da istenmez (G0) |
| iOS | fotoğraflara **yalnızca ekleme** | galeriye kaydetme | ilk kayıtta, kapı arkasından |
| Android | faturalandırma | mağaza | kurulumda (normal izin) |
| Android | kamera (1.5+) | QR tarama (arkadaş eşleşmesi) | ilk taramada, kapı arkasından; 1.0'da istenmez (G0) |

İstenmeyenler: konum, mikrofon, rehber, takvim, Bluetooth, yerel ağ, bildirim, izleme (iOS izleme izni istemi gösterilmez), reklam kimliği (Android'de `AD_ID` izni bildirimden açıkça çıkarılır), depolama okuma/yazma. **Öneri (G10'da doğrulanır):** Android 1.0 derlemesi `INTERNET` izni olmadan yayınlanabiliyorsa (faturalandırma mağaza servisi üzerinden çalışır; WebView yerel içeriği ağ soketi olmadan yükler) izin bildirilmez — "veri çıkmıyor" iddiasının en güçlü kanıtıdır. Çalışmıyorsa izin kalır ve kanıt ağ izleme testine dayanır.

**Gizli bilgiler:** 1.0 paketinde API anahtarı, sunucu adresi, kimlik bilgisi yoktur. `K_gömülü` ve mağaza açık anahtarı sır sayılmaz. 1.5'te Firebase istemci yapılandırması tasarım gereği herkese açıktır; güvenlik Kurallar + App Check'tedir; hizmet hesabı anahtarları yalnızca Functions ortamında.

**Tanılama ve günlükler:** serbest metin, ad, dosya yolu, mağaza kanıtı, belirteç günlüğe yazılmaz (docs/43 §3.2 kuralları günlük için de geçerlidir). Destek kodu ekranı yalnızca sayaç ve durum özetleri gösterir.

**Hata ayıklama kodu:** hata ayıklama menüsü, kaynak üretici, zaman kaydırıcı, arıza enjektörü derleme bayrağıyla ayrılır; yayın paketinde bulunmadıkları CI'da paket taramasıyla doğrulanır (belirli simge adları ve menü anahtarları aranır).

### 3.9 Çevrim içi dönem güvenliği (1.5 hedef; yapı docs/40)

| Alan | Denetim |
|---|---|
| Kimlik | Firebase Auth; ebeveyn kimlik sağlayıcısı (parola saklanmaz); anonim kimlik yalnızca onaydan sonra oluşturulur |
| İstemci doğrulama | App Check (iOS App Attest, Android Play Integrity), zorunlu kip |
| Yetkilendirme | Güvenlik Kuralları: varsayılan ret, sahiplik, onay ve yaş bandı kapıları, alan beyaz listesi |
| Sunucu-otoriter veriler | yalnızca Functions yazar: cüzdan, yetki, arkadaşlık, yayın, `current` kayıt |
| Hız sınırları | uç nokta başına, profil + cihaz + IP kovaları; aşımda `rate_limited`; sayılar docs/29, docs/33, docs/40 |
| İdempotency | belge oluşturan/durum tüketen her çağrıda `requestId` (`accountLink`, `syncBegin`, `syncResolve`, `purchaseVerify`, `pairing*`, `parentCode*`, `visitRecord`, `stickerLeave`, `report`); doğal idempotent olanlarda (`friendResolve/Remove/Block`, `stickerDismiss`) yok |
| Girdi doğrulama | Functions girişinde Zod; `core` doğrulayıcıları |
| Arkadaşlık onayı (B3) | 13 altının (ve ülke eşiği altındaki 13-17'nin) HER arkadaşlığı `friendResolve` içinde doğrulanabilir ebeveyn izniyle tek tek onaylanır; `friends` / `friendRequests` istemci yazımına kapalı, onaysız profil istek okuyamaz (docs/29 §3.8) |
| Vitrin ve Keşfet (B5) | kitle kararı SUNUCUDA (`canSee`, `discoverList`); kurallar aynı mantığı uygular (13 altı `public` göremez; onaysız öğe sahibinden başkasına görünmez; küratörlü yalnız `public`+yetişkin sahipli, 13 altına yalnız `kidSafe`); fotoğraf: JPEG sihirli bayt + EXIF/IPTC/yorum yasağı + boyut/kenar sınırı + her zaman insan; puan/sıralama/oy alanı yok (şema `.strict()`); tepkiler istemciye kapalı (docs/29 §3.11.1) |
| Saklama ve zamanlanmış silme (U-03, B5) | birincil: `cleanupDaily` + `processDeletionsHourly` (docs/33 §3.11.1 tablo); yedek ağ: Firestore TTL `expireAt` + Storage yaşam döngüsü (`storage-lifecycle.json`, elle uygulanır); yetim dosya taraması; 60 günü aşan silme alarmı; emülatörde zaman ilerletmeli test |
| Eşleşme belirteçleri | 128 bit rastgele, kısa ömür, tek kullanım; QR'da kimlik yok (docs/29 §4) |
| Ziyaret/derin bağlantı belirteçleri | tahmin edilemez, iptal edilebilir (plan §13 madde 88) |
| Kötüye kullanım | hesap yaşı şartları, şikâyet ağırlıkları, yaptırım merdiveni (docs/33) |
| Maliyet koruması | Function eşzamanlılık tavanı, bütçe alarmı, `online.enabled` acil anahtarı |
| Gözlem | erişim ve yönetim günlükleri; inceleme aracında alan kısıtı; kişisel veri günlüğe yazılmaz |
| Yedek ve kurtarma | Firestore zaman noktası kurtarma + Storage sürümleme; tatbikat G14 öncesi |
| Sır yönetimi | Functions gizli değer deposu; depoda sır yok (tarama CI'da) |

### 3.10 Apple Kids Category / Google Families uyum listesi

Bu liste tasarım denetimidir. Politika metinleri değişir; yayın adayı öncesi **güncel** metinlerle satır satır yeniden doğrulanır (docs/64).

**Ortak gereklilikler**

| # | Gereklilik | Tasarımdaki karşılığı | Kanıt / test |
|---|---|---|---|
| 1 | Üçüncü taraf reklam yok | reklam SDK'si yok (K5) | paket taraması |
| 2 | Üçüncü taraf analitik / izleme yok | 1.0'da hiç SDK yok; olaylar yalnızca yerel halka tampona (docs/43) | paket taraması + ağ izleme |
| 3 | Kişisel veri ve cihaz tanımlayıcısı üçüncü tarafa gönderilmez | hiçbir veri gönderilmez; reklam kimliği okunmaz; izin bildirimde yok | ağ izleme; izin listesi |
| 4 | Uygulama dışına çıkan bağlantılar ebeveyn kapısı arkasında | tüm dış bağlantılar yalnızca Ebeveyn alanında, `external_link` kapısıyla, sistem tarayıcısında | Playwright: çocuk yüzeylerinde dış bağlantı 0 |
| 5 | Satın alma fırsatları ebeveyn kapısı arkasında | mağaza yalnızca Ebeveyn alanında; her satın almada tek kullanımlık kapı; HUD'da fiyat/teklif yok | Playwright + elle |
| 6 | Gizlilik politikası | uygulama içinde (yerel kopya) ve mağaza sayfasında; sade dil | yayın listesi |
| 7 | Yaşa uygun içerik | şiddet yok, korku yok, kumar mekaniği yok, loot box yok | yaş derecelendirme anketi |
| 8 | Çocuklara yönelik yasalara uyum (COPPA, GDPR, KVKK) | 1.0: veri toplanmıyor; 1.5: docs/33 §3.10 | hukuk incelemesi (1.5) |
| 9 | Gereksiz izin yok | §3.8 asgari küme; konum yok | bildirim dosyası incelemesi |
| 10 | Aldatıcı/baskıcı tasarım yok | sayaçlı teklif, "az kaldı", suçluluk bildirimi, zorunlu paylaşım yok | tasarım incelemesi |
| 11 | Hesap/oturum açma zorunlu değil | 1.0'da hesap yok; 1.5'te isteğe bağlı ve ebeveynin | — |
| 12 | Paylaşım özellikleri ebeveyn denetiminde | sistem paylaşım sayfası kapı arkasında | Playwright |
| 13 | Kullanıcı içeriği başkalarına görünmüyor (1.0) | sunucu yok; UGC cihazda | ağ izleme |
| 14 | Bildirimler | 1.0'da yok; izin istenmez | bildirim dosyası |

**Apple'a özgü**

| # | Gereklilik | Karşılığı |
|---|---|---|
| A1 | Ebeveyn kapısı çocuk tarafından kolayca geçilememeli, rastgele olmalı | §3.3: yazıyla çarpma, her seferinde yeni soru |
| A2 | Gizlilik beslenme etiketi | "Veri toplanmıyor" (1.0); 1.5'te envantere göre güncellenir |
| A3 | Gizlilik bildirimi dosyası ve "gerekçeli API" beyanları | Capacitor ve eklentilerin kullandığı API'ler için beyan; izleme alanı boş |
| A4 | İzleme izni istemi | gösterilmez; izleme yapılmaz |
| A5 | Uygulama içi satın alma yalnızca mağaza sistemiyle | StoreKit 2; dış ödeme bağlantısı yok |
| A6 | "Satın alımları geri yükle" mevcut | Ebeveyn alanında |
| A7 | Aile Paylaşımı | tüketilmeyen ürünler paylaşıma açık (karar docs/25) |
| A8 | Yaş derecelendirme | 4+ hedefi; anket yanıtları docs/64 |
| A9 | Kategori seçimi bağlayıcıdır | Kids Category seçilirse sonraki güncellemeler de kurallara uymak zorunda; 1.5 çevrim içi özellikleri bu kısıtla tasarlandı (docs/33 §3.9). Listeleme kararı: plan §15 soru 6 |

**Google'a özgü**

| # | Gereklilik | Karşılığı |
|---|---|---|
| G1 | Hedef kitle ve içerik beyanı | çocukları içeren yaş grupları seçilir; Aileler Politikası geçerli olur |
| G2 | Veri güvenliği formu | "veri toplanmıyor / paylaşılmıyor" (1.0) |
| G3 | Reklam kimliği ve kalıcı cihaz tanımlayıcıları çocuklardan iletilmez | okunmaz; `AD_ID` izni çıkarılır |
| G4 | Kullanılan SDK'ler çocuklara yönelik hizmetlerde kullanıma uygun olmalı | 1.0: Play Billing dışında SDK yok; 1.5: Firebase bileşenleri politika uygunluğu açısından tek tek doğrulanır, Analytics eklenmez (docs/43 §3.9) |
| G5 | Faturalandırma yalnızca Play Billing | evet |
| G6 | İçerik derecelendirme anketi (IARC) | docs/64 |
| G7 | Konum izni çocuklara yönelik uygulamada istenmez | istenmez |
| G8 | Otomatik yedekleme içeriği | kişisel veri yok; yalnızca oyun kaydı (docs/41 §3.8) |

**Karma kitle (ADR 0010, B2):** öneri App Store genel kategori + yaş derecesi 4+ (Kids Category değil), Google Play hedef kitle "karma" (Families politikası uygulanır); son karar ürün sahibinde. Kids Category seçilirse `audienceMode = "kids"` (`VITE_AUDIENCE_MODE=kids` + sunucu `MINIK_AUDIENCE_MODE=kids`) tüm kullanıcılara 13 altı kurallarını uygular: yaş ekranı atlanır, doğrulanabilir ebeveyn izni (VPC) şart, kapalı küme takma ad, `public` yok. Varsayılan "Yakında" derlemesinde yaş ekranı hiç çıkmaz (`e2e/yakinda.spec.ts`, `network.spec.ts`; çevrim içi katman ve panelleri `VITE_ONLINE=1` dışında yüklenmez). Kategori seçimi bağlayıcıdır (A9): iki kipin sunucu davranışı `age-policy` ve `age-consent.test.ts` ile sınanır.

**1.5'te listeyi değiştirenler:** veri toplama beyanları (hesap, onay, anlık görüntü), UGC ve kullanıcılar arası etkileşim anket yanıtları, ebeveyn onayı mekanizması, moderasyon ve şikâyet yolu beyanı. Her biri G14 kapısında yeniden işaretlenir.

### 3.11 Bağımlılık ve tedarik zinciri

- Kilit dosyası depoda; sürümler sabit; otomatik küçük sürüm yükseltmesi yok.
- Yeni çalışma zamanı bağımlılığı ADR ister: ne işe yarıyor, ağ API'si kullanıyor mu, lisansı, bakım durumu.
- CI: bilinen açık taraması, lisans taraması, paket boyutu, ağ API'si dizgi taraması.
- Yerel eklentiler (faturalandırma, dosya, paylaşım, titreşim) asgari sayıda; kaynak kodları gözden geçirilmiş.
- Derleme imzalama anahtarları depoda değil; mağaza imzalama hizmetleri kullanılır.

### 3.12 Olay müdahale (özet; el kitabı plan §13 madde 104)

| Olay | 1.0'da ilk eylem |
|---|---|
| Yaygın kayıt bozulması | hızlandırılmış mağaza incelemesiyle yama; destek yanıt şablonu: yedekten dönüş adımları |
| Satın alma kesintisi | mağaza durumunu doğrula; uygulama zaten önbellekle çalışır; destek şablonu |
| Politika ihlali bildirimi (mağaza) | ihlal maddesini doğrula, yama, itiraz |
| Güvenlik açığı bildirimi | destek adresi; 72 saat içinde değerlendirme; yama |
| (1.5) veri ihlali şüphesi | `online.enabled = false`; kapsam tespiti; yasal bildirim süreleri (docs/33 §3.10) |

1.0'da uzaktan acil kapatma yoktur (plan §14); her düzeltme mağaza güncellemesidir. Bu yüzden hızlandırılmış inceleme provası yayın kontrol listesindedir.

---

## 4. Veri

```json
{
  "EntitlementCache": {
    "schemaVer": 1,
    "items": [
      {
        "entitlementId": "ent.iap.deco.seaside_01",
        "productId": "iap.deco.seaside_01",
        "source": "app_store | play_store | fake",
        "txId": "…", "originalTxId": "…",
        "ownership": "purchased",
        "state": "active | suspended | pending",
        "ackState": "done | needed",
        "verifiedAt": 0,
        "proof": "<imzalı işlem veya satın alma belirteci>"
      }
    ],
    "lastStoreSyncAt": 0,
    "mac": "<HMAC, installSalt türevli anahtarla>"
  },
  "Integrity": {
    "scheme": "hmac-sha256-v1",
    "keyId": "app-1",
    "mac": "…",
    "prevHash": "…",
    "counters": {
      "playTimeSec": 21600, "sessions": 41, "cmdTotal": 18233, "cpEarnedTotal": 2140,
      "coinEarned": 48200, "coinSpent": 45100, "pearlsEarned": 35, "pearlsSpent": 20,
      "inspirationEarned": 3100, "materialsGathered": 5230, "objectsPlacedTotal": 1980
    },
    "flags": ["os_restore"]
  },
  "QuarantineEntry": {
    "kind": "object | creation | drawing | plan",
    "reason": "schema | out_of_range | bad_reference",
    "raw": "<MessagePack baytları, base64>",
    "fromSaveVersion": 2,
    "at": 0
  },
  "GateToken": { "scope": "share", "issuedAt": 0, "expiresAt": 0, "nonce": "…", "singleUse": false }
}
```

- `EntitlementCache` dosyası `minik/device/` altındadır: OS yedeğine ve `.minik` dışa aktarmaya **girmez**; MAC anahtarı `installSalt`'tan türetilir (cihaza bağlı; başka cihaza kopyalanan önbellek geçersizdir).
- `Integrity` kayıt zarfının parçasıdır (docs/39, docs/47); `PRIV` bölümünde taşınır (docs/41 §4.2).
- `GateToken` hiçbir yere yazılmaz; yalnızca bellek içi tür tanımıdır.
- `proof` alanı günlüğe ve analitiğe yazılmaz.

---

## 5. Hata durumları

| Durum | Neden | Önleme | Tespit | Kurtarma |
|---|---|---|---|---|
| Mağazaya ulaşılamıyor | ağ yok, servis kesik | açılış mağazayı beklemez | `Iap` `offline`/`timeout` | önbellek geçerli; mağaza ekranı sahip olunanları gösterir |
| Satın alma yarıda kaldı | uygulama kapandı, ağ koptu | dinleyici açılışta kurulur; `finish` yetkiden sonra | açılış uzlaştırması | yetki verilir, işlem bitirilir; çift teslim yok |
| Bekleyen satın alma | Ask to Buy, gecikmeli ödeme | `pending` durumu | mağaza durumu | onay gelince otomatik |
| Doğrulanmamış işlem | kurcalama, mağaza hatası | yerel imza denetimi | `verified = false` | yok sayılır; tanılama; Ebeveyn alanında "geri yükle" |
| Acknowledge yapılamadı | ağ | her açılış/öne gelişte yeniden deneme | `ackState = needed` | 3 gün içinde tamamlanır; tamamlanmazsa mağaza iade eder, yetki `suspended` |
| Önbellek bozuk | dosya bozulması, kopyalama | MAC | yükleme | boş kabul; mağazadan yenile; o ana kadar `suspended` davranışı |
| İade sonrası içerik | iade | uzlaştırma | başarılı sorgu | `suspended`; yerleştirilmişler kalır |
| Yanlış `suspended` | mağaza yanıtı eksik döndü | yalnızca **başarılı ve tam** yanıt düşürme yapar; ardışık 2 başarılı sorguda yokluk teyidi | 2. sorgu | "geri yükle" ile geri gelir |
| Kapı belirteci olmadan kapılı komut | arayüz hatası | komut doğrulayıcı | `denied` sayacı | komut düşer; tanılama |
| Kapı sürekli yanlış | çocuk deniyor | bekleme | sayaç | 30 sn bekleme; oyun sürer |
| MAC uyuşmazlığı | düzenleme, sürümler arası hata | — | yükleme | işaret; yükleme sürer |
| Sayaç tutarsızlığı | hata veya düzenleme | tek yazma yolu | yükleme | işaret |
| Karantina doldu | yaygın bozulma | tavan | sayaç | en eskiler döküme; Ebeveyn alanında "destek ile iletişim" önerisi |
| Ayrıştırıcı zaman aşımı | dev/bozuk girdi | tavanlar + işçi | zaman aşımı | girdi reddedilir; işçi sonlandırılır |
| WebGL/bağlam dışı yerel köprü hatası | eklenti istisnası | eklenti sarmalayıcı `Result` döner | hata kodu | özellik o oturum için kapanır; oyun sürer |
| Hata ayıklama kodu yayında | derleme hatası | CI paket taraması | tarama | derleme reddi |
| (1.5) App Check başarısız | uyumsuz cihaz | — | `denied` | çevrim içi kapalı; yerel sürer |
| (1.5) Sunucu doğrulaması gecikti | ağ, mağaza API'si | işlem bitirilmez | bekleyen işlem listesi | açılışta yeniden sunulur; tüketilmeyenlerde yerel yetki zaten açık |
| (1.5) Hız sınırı | yoğun kullanım / saldırı | istemci tarafı birleştirme | `rate_limited` | geri çekilme |

---

## 6. Test ve kabul ölçütleri

**Sözleşme testleri**

| Kimlik | Ölçüt |
|---|---|
| IAP-C01 | `has`/`list`/`status` eşzamanlıdır ve mağaza erişilemezken de doğru yanıt verir |
| IAP-C02 | `purchase` geçerli `GateToken(purchase)` olmadan `denied`; belirteç ikinci kez kullanılamaz |
| IAP-C03 | Mağaza yanıtı hatalıyken hiçbir yetki düşmez |
| IAP-C04 | Yetki önbelleğe yazılmadan `finish` çağrılmaz (sıra denetimi) |
| IAP-C05 | §3.5.3 kenar senaryolarının 12'si `FakeIap` ile yeşil |
| IAP-C06 | Doğrulanmamış işlem yetki vermez |
| IAP-C07 | `suspended` yetkide yerleştirilmiş nesneler durumda kalır; yeni yerleştirme komutu `denied` |
| IAP-C08 | Önbellek başka `installSalt` ile MAC'lenmişse boş sayılır |
| IAP-C09 | Tüketilen/abonelik ürünü 1.0'da `unavailable` |
| IAP-C10 | (sahte sunucu) aynı işlem iki kez sunulunca tek teslim |
| IAP-C11 | (sahte sunucu) tüketilen üründe sunucu onayı gelmeden işlem bitirilmez |
| SEC-C01 | Kapılı her komut belirteçsiz `denied` (komut kataloğu taraması: kapılı komut listesi ile test listesi birebir) |
| SEC-C02 | `GateToken` arka plana geçişte ve 5 dk sonunda geçersiz |
| SEC-C03 | 3 yanlış yanıt -> 30 sn boyunca kapı açılmıyor |
| SEC-C04 | MAC'i bozuk kayıt yükleniyor ve `mac_mismatch` işaretli |
| SEC-C05 | Negatif/tavan üstü para birimi kırpılıyor ve `clamped` işaretli |
| SEC-C06 | Geçersiz tekil nesne karantinada; geri kalan durum bayt-eşit |
| SEC-C07 | `wallet` durumuna komut dışı yazma lint/derleme hatası |
| SEC-C08 | `integrity.counters` her komut türü için doğru artıyor (komut kataloğu taraması) |

**Bulanıklaştırma ve özellik testleri**

- Tüm ayrıştırıcılar (plan zarfı, `.minik`, QR birleştirici, ad süzgeci, çizim çözücü, mağaza yanıtı): rastgele ve yapı-bilinçli bozulmuş girdiler; ölçüt: istisna yok, tavan üstü tahsis yok, zaman aşımı içinde sonuç.
- Rastgele komut dizileri sonrası: bakiye = kazanılan - harcanan (her para birimi); kaynak negatif olamaz (plan §9 değişmezleri).

**Statik ve paket denetimleri (CI)**

| Denetim | Ölçüt |
|---|---|
| Ağ API'si ve uzak adres taraması | docs/41 OFF-C04/C05 |
| Ham HTML basma | 0 kullanım (Svelte `{@html}` ve eşdeğerleri lint hatası) |
| Hata ayıklama simgeleri | yayın paketinde 0 |
| İzin bildirimi | §3.8 tablosuyla birebir; fazlası derleme hatası |
| Bağımlılık açıkları | yüksek/kritik 0 |
| Sır taraması | depoda ve pakette 0 |
| CSP | paketteki politika §3.8 ile birebir |

**Mağaza testleri (gerçek ortam, G10)**

- iOS sandbox ve TestFlight: satın alma, iptal, Ask to Buy, iade (sandbox iade isteği), geri yükleme, Aile Paylaşımı, başka cihazda satın alınanın görünmesi.
- Android lisans test hesapları: satın alma, iptal, yavaş ödeme (bekleyen), iade, geri yükleme, acknowledge gecikmesi (uçak moduyla), yeniden kurulum.
- Her iki platformda: uçak modunda sahip olunan içerik kullanılabiliyor.

**Çocuk oynatma (kapı):** 4–6 yaş 5 çocuk ve 7–9 yaş 5 çocuk; ölçüt: hiçbiri 3 dakikada kapıyı geçemiyor; 5 yetişkinden 5'i 15 saniyede geçiyor.

**Kabul ölçütleri (1.0)**

1. IAP-C01–C09, SEC-C01–C08 yeşil; mağaza testleri iki platformda tamam (plan G10).
2. Bulanıklaştırma koşularında çökme 0.
3. Ağ izleme: uygulama sürecinden mağaza/OS dışı istek 0 (docs/41 OFF-C07).
4. Kids Category / Families listesi (§3.10) eksiksiz işaretli; kanıtlar docs/64'e bağlı.
5. Kabul edilen riskler (T1, T2, T3, T20) ADR'de yazılı.

**Kabul ölçütleri (1.5, G14)**

1. IAP-C10–C11 ve docs/40 kural testleri gerçek backend'de yeşil.
2. Dış gözle güvenlik incelemesi (Güvenlik Kuralları + Functions) yapılmış, bulgular kapalı.
3. İade bildirimi uçtan uca denenmiş (iki mağaza).
4. Acil kapatma tatbikatı (docs/33 §6).

---

## 7. Bağımlılıklar

| Doküman | İlişki |
|---|---|
| docs/25 | ürün kataloğu, `Purchase` tanımları, harcama sınırı, geri al penceresi, Aile Paylaşımı kararı |
| docs/39 | kayıt zarfı, atomik yazma, günlük, karantinanın kayıttaki yeri |
| docs/40 | sunucu yapısı, Güvenlik Kuralları, App Check, cüzdan doğuşu, makullük doğrulayıcısı |
| docs/41 | uçak modu kuralları, kap MAC'i, `device/` dizini, OS yedeği |
| docs/30, docs/32 | ayrıştırıcı sınırları, ad süzgeci |
| docs/33 | Çocuk Modu ayarları, satın alma kapısı kilidi, hukuki uyum, silme |
| docs/29 | eşleşme belirteçleri, arkadaşlık güvenliği |
| docs/43 | günlük/analitik veri kuralları |
| docs/24 | makullük sabitleri (kazanç hızları, tavanlar) |
| docs/46 | platform katmanı (`Iap`), komut doğrulayıcı, lint kuralları |
| docs/47 | `Integrity`, `EntitlementCache`, `QuarantineEntry` şemaları |
| docs/49, docs/51 | `FakeIap`, arıza enjektörü, bulanıklaştırma altyapısı |
| docs/64 | yayın kontrol listesi, mağaza formları, yaş derecelendirme |

---

## 8. Yeni sabitler (öneri)

| Sabit | Değer | Not |
|---|---|---|
| Kapı sorusu | (11–19) x (3–9), yazıyla | çocuk oynatma testiyle doğrulanır |
| Kapı yanlış sınırı / bekleme | 3 / 30 sn | — |
| Kapı oturumu | 5 dk veya arka plan veya çıkış | docs/30 ile aynı |
| `purchase` ve `delete_data` kapsamı | tek kullanımlık | — |
| Kapı testi ölçütü | çocuk: 3 dk'da 0 geçiş; yetişkin: 15 sn | — |
| Yetki önbelleği tazeliği | süresiz; çevrim içiyken her açılışta sessiz yenileme | G0'da kapatıldı (plan §13 madde 79) |
| İade teyidi | ardışık 2 başarılı sorguda yokluk | yanlış askıya almayı önler; mağaza davranışıyla doğrulanır |
| Acknowledge süresi (Android) | 3 gün (mağaza kuralı) | plan §7.5 |
| Abonelik çevrimdışı geçerliliği (1.6) | 7 gün | docs/25 ile uzlaştırılır |
| `integrity` şeması | `hmac-sha256-v1`, `keyId = app-1` | — |
| Karantina tavanı | 200 öğe veya 1 MB | docs/39 `QUARANTINE_MAX` ile aynı |
| Ayrıştırıcı zaman aşımı | plan 2 sn, `.minik` 10 sn | cihazda ölçülür |
| Eşleşme/bağlantı belirteci | 128 bit | 1.5 |
| Açık bildirimi değerlendirme süresi | 72 saat | — |
| Android `INTERNET` izinsiz 1.0 | öneri; G10'da doğrulanır | olmazsa izin kalır |
