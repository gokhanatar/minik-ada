# 40 — Bulut Senkron ve Hesap

> Kapsam: **1.0** = bulut yok. Yalnızca: `AccountService` ve `SyncService` arayüzleri, `LocalAccountService` / `NullSyncService`, kayıt dosyasında senkron alanları (`deviceId`, `seq`, sürüm vektörü, `integrity`), sahte (in-memory) sunucu ve sözleşme testleri, bu dosyadaki sunucu şeması taslağı. **Çevrim içi (1.5)** = Firebase (Auth, Firestore, Cloud Storage, Cloud Functions, App Check, Hosting/CDN): hesap bağlama, bulut kayıt, senkron protokolü, çatışma ekranı, çevrimdışı dönem kayıtlarının kabulü, uzaktan yapılandırma. **2.0** = günlük (op-log) tabanlı fark senkronu (yalnızca not).

---

## 1. Amaç ve ilkeler

1. **Yerel kayıt asıldır.** Bulut, yerel kaydın yedeği ve cihazlar arası taşıyıcısıdır. Oyun hiçbir an buluta ulaşmayı beklemez (docs/41).
2. **Asla sessiz üzerine yazma.** İki cihaz ayrıştıysa otomatik birleştirme yapılmaz; oyuncu iki kartı görür ve seçer; seçilmeyen 30 gün saklanır.
3. **Ada asla reddedilmez.** Çevrimdışı dönemden gelen kayıt makullük denetiminden geçer; şüpheli bulunursa yalnızca sunucu-otoriter alanlar (İnci) kırpılır. Oyuncunun kurduğu ada kabul edilir.
4. **Tek dosya + küçük üst veri.** Ada durumu Firestore belgesine sığdırılmaz; ikili dosya Cloud Storage'da, sorgulanan küçük üst veri Firestore'da durur (plan §7.10).
5. **İstemciye güvenme.** Kaydın "güncel" sürüme terfisi, İnci, yetkiler, arkadaşlık ve yayın yalnızca Cloud Functions tarafından yazılır.
6. **Aynı doğrulayıcı her yerde.** Kap, şema, bütçe ve makullük doğrulayıcıları saf `core` kodudur; istemcide, sahte sunucuda ve Cloud Functions'ta aynı kod çalışır.
7. **Onaysız veri yok.** `ConsentRecord.state == granted` ve ilgili özellik anahtarı açık olmadan sunucuya oyuncu verisi yazılmaz (docs/33 §3.9).
8. **Kesin çizgi.** 1.0'da Firebase projesi, Functions, Auth akışı, Güvenlik Kuralları **yazılmaz** (plan §7.10 "kapsam dışı"). Bu dosyanın §3.7–§3.12 bölümleri hedef tasarımdır.

---

## 2. Kararlar

| Karar | Bu dosyadaki sonucu |
|---|---|
| K0 | 1.0: hesap ekranı yok, bulut yok. `SyncService = NullSyncService`. |
| K9 | Komut günlüğü yerel kaydın parçasıdır. 1.5 taşıma birimi **tam anlık görüntüdür**; günlük tabanlı fark yükleme 2.0 iyileştirmesidir (bkz. §3.4 not). |
| K11 | 1.5'te İnci, yetkiler, etkinlik ödülü teslimi ve yayınlanan UGC sunucu-otoriterdir. |
| K12 | Backend: Firebase. 1.0'da üçüncü taraf SDK yok; Firebase SDK'ları 1.5 derlemesine eklenir. |
| K14 | Hesap ebeveynindir (1.5); yaş bandı yalnızca hesap bağlanınca tutulur, doğum tarihi tutulmaz. 1.0'da yaş sorulmaz; herkes çocukmuş gibi korunur. |
| Plan §7.4 | Kayıt zarfı: `{saveVersion, contentVersion, createdAt, deviceId, seq, checksum, payload}`. |
| Plan §7.5 | `(deviceId, seq)` + sürüm vektörü; çatışmada iki kart; seçilmeyen 30 gün yedekte; sunucu-otoriter alanlar istemci değerine bakmaz; misafir -> ebeveyn hesabı; hesap silme 30 gün geri alma. |
| Plan §7.10 | Bu dosya §3.1'de satır satır somutlaştırılır. |
| Plan §11.1 G14 | "Sözleşme testleri gerçek backend'de yeşil; çevrimdışı dönem kayıtları sorunsuz yükseliyor." |

---

## 3. Kurallar ve akışlar

### 3.1 Plan §7.10 hazırlık tablosunun bu dosyadaki karşılığı

| Hazırlık | 1.0'da yapılan (somut) | 1.5'te yapılacak |
|---|---|---|
| Servis arayüzleri | `packages/services/account.ts`, `sync.ts`: arayüz + `LocalAccountService`, `NullSyncService`; DI kaydı `services.register("sync", NullSyncService)` | `FirebaseAccountService`, `FirebaseSyncService` yazılır; yalnızca DI kaydı değişir |
| Kimlik | ilk açılışta `playerId` (UUID v4) kayda, `deviceId` (UUID v4) yedeklenmeyen cihaz deposuna yazılır (docs/41 §3.8) | anonim Auth -> ebeveyn hesabına bağlama; `playerId` korunur |
| Kayıt biçimi | her anlık görüntüde `seq` artar, `vv[deviceId] = seq` yazılır, `integrity` hesaplanır (docs/42 §3.6) | aynı dosya yüklenir |
| Anlık görüntü | `.minik` kabında `snapshot` ve `private` bölümleri ayrık (docs/41 §4.2) | `snapshot` bölümü ziyaret yoluna, tam dosya `saves/` yoluna |
| Cüzdan | İnci ve yetkiler `core/wallet` modülünde; tek yazma yolu `wallet.*` komutları; kayıtta ayrı alt ağaç | `wallet` sunucu-otoriter uygulamaya çevrilir |
| Özellik bayrakları | `flags.json` (yerel) + derleme zamanı bayrakları; anahtar adları §3.10 | `config/flags` aynı anahtarları besler |
| UI | çatışma ekranı bileşeni **yazılı** ve sahte sunucuyla Playwright'ta sınanıyor; bayrak `sync.cloud` kapalı | bayrak açılır |
| Testler | `packages/testkit/fake-server`: bellek içi Firestore/Storage/Functions taklidi; `SYN-Cxx`, `ACC-Cxx` sözleşme testleri yeşil | aynı testler Firebase emülatörü ve gerçek projede |
| Doküman | bu dosya + `docs/kararlar/ADR-sunucu-semasi.md` | uygulanır |

### 3.2 Kimlik ve hesap

**Kimlikler**

| Kimlik | Üretim | Saklandığı yer | Değişir mi |
|---|---|---|---|
| `playerId` | ilk açılış, UUID v4 | kayıt dosyası | yalnızca çakışmada sunucu yeniden anahtarlar (aşağıda) veya "Verilerimi sil" |
| `deviceId` | ilk açılış, UUID v4 | yedeklenmeyen cihaz deposu | cihaz değişince / OS yedeğinden dönünce yenisi üretilir |
| `uid` (1.5) | Firebase Auth | Auth | ebeveyn hesabı |
| `installSalt` | ilk açılış | yedeklenmeyen cihaz deposu | `deviceId` ile birlikte |

**`AccountService` arayüzü**

```
interface AccountService {
  capabilities(): { linking: boolean, multiProfile: boolean, remoteDeletion: boolean, dataExport: "local" | "remote" }
  getLocalIdentity(): { playerId: PlayerId, deviceId: DeviceId }      // eşzamanlı; her zaman çalışır
  getState(): AccountState          // "local_only" | "guest" | "linked" | "deletion_pending"
  linkWithParent(provider: "apple" | "google" | "email_link"): Promise<Result<LinkOutcome>>
  signOut(): Promise<Result<void>>
  listProfiles(): Promise<Result<ProfileCard[]>>
  switchProfile(playerId: PlayerId): Promise<Result<void>>
  getConsent(): Promise<Result<ConsentRecord>>
  requestConsent(features: ConsentFeatures): Promise<Result<ConsentRecord>>
  revokeConsent(): Promise<Result<void>>
  requestDeletion(scope: "profile" | "account", immediate: boolean): Promise<Result<DeletionTicket>>
  cancelDeletion(ticketId: string): Promise<Result<void>>
  requestDataExport(): Promise<Result<ExportTicket>>
  onChange(listener: (s: AccountState) => void): Unsubscribe
}
type LinkOutcome = { playerId: PlayerId, rekeyed: boolean, hadCloudSave: boolean }
```

**`LocalAccountService` davranışı (1.0)**

| Yöntem | Davranış |
|---|---|
| `capabilities()` | `{linking:false, multiProfile:false, remoteDeletion:false, dataExport:"local"}` |
| `getLocalIdentity`, `getState` | kimlikler; `"local_only"` |
| `linkWithParent`, `signOut`, `switchProfile`, `requestConsent`, `revokeConsent`, `cancelDeletion` | `{ok:false, error:{code:"unavailable"}}`, hemen |
| `listProfiles` | tek yerel profil kartı |
| `getConsent` | `{ok:true, value:{state:"none", ...}}` |
| `requestDeletion("profile", *)` | yerel "Verilerimi sil" akışını tetikler (docs/33 §3.12) |
| `requestDeletion("account", *)` | `unavailable` |
| `requestDataExport` | `.minik` dışa aktarma akışını tetikler (docs/41 §3.4) |

**Hesap bağlama akışı (1.5 hedef)** — docs/29 §3.6 adım 4'ün teknik karşılığı:

1. Uygulama ilk çevrim içi anahtarı açılana kadar Auth kullanmaz (onaysız kimlik oluşturulmaz).
2. Ebeveyn kapısı + bildirim + VPC tamamlanınca: ebeveyn kimlik sağlayıcısıyla giriş -> `uid`.
3. `accountLink` Function'ı: `{requestId, playerId, deviceId, saveMeta?, profile?}` alır, `LinkOutcome` döner (tel biçimi §3.4.1). `profile` (`ageBand`, `nick{adjId,nounId}`, `emblem`) yalnızca yeni `players/{playerId}` belgesi yazılırken gerekir (kayıt yok ya da kimlik çakışması); yoksa `profile_required`.
   - `players/{playerId}` yok -> oluşturur (`ownerUid = uid`), `rekeyed: false`.
   - var ve `ownerUid == uid` -> aynı profil, ikinci cihaz; `hadCloudSave: true`.
   - var ve `ownerUid != uid` -> **kimlik çakışması**: sunucu yeni `playerId` üretir, `rekeyed: true` döner.
4. `rekeyed` ise istemci `account.rekey` komutuyla kayıttaki `playerId`'yi değiştirir (ada ve ilerleme aynen kalır).
5. `hadCloudSave` ise §3.4 senkron kararı çalışır (çoğu durumda çatışma ekranı).
6. Değilse §3.6 "çevrimdışı dönem kaydının kabulü" çalışır.

Kimlik çakışmasının kaynağı: `.minik` dosyasıyla başka birinin adasını "geri yükleme" (docs/41 §3.5). Bu yasak değildir; sunucu yalnızca kimliği ayırır.

Hesap istemi zamanı: en erken ilk yaratımdan sonra, yalnızca Ebeveyn alanında, "adanı güvene al" çerçevesiyle (plan §7.5). Çocuk HUD'ında hesap istemi çıkmaz.

### 3.3 `SyncService` arayüzü

```
interface SyncService {
  capabilities(): { cloudSave: boolean }
  getState(): SyncState             // "disabled" | "idle" | "pending" | "syncing" | "conflict" | "error"
  notifyLocalSnapshot(meta: SaveMeta): void        // kayıt sistemi her anlık görüntüden sonra çağırır; asla fırlatmaz, asla beklemez
  syncNow(reason: "launch" | "background" | "interval" | "milestone" | "manual"): Promise<Result<SyncOutcome>>
  getConflict(): ConflictInfo | null
  previewRemote(): Promise<Result<IslandSnapshotHandle>>     // çatışmadaki uzak sürümü ziyaret modunda gez
  resolveConflict(choice: "local" | "remote"): Promise<Result<void>>
  deferConflict(): void
  listCloudBackups(): Promise<Result<CloudBackup[]>>
  restoreCloudBackup(id: string): Promise<Result<void>>
  onStateChange(listener: (s: SyncState) => void): Unsubscribe
}
type SyncOutcome = { status: "disabled" | "up_to_date" | "pushed" | "pulled" | "conflict" | "deferred" }
type SaveMeta = { playerId, deviceId, seq, vv: Record<DeviceId, number>, checksum, size,
                  saveVersion, contentVersion, as, playTimeSec, objectCount, lastChangeAt }
```

**`NullSyncService` davranışı (1.0)**

| Yöntem | Davranış |
|---|---|
| `capabilities()` | `{cloudSave:false}` |
| `getState()` | `"disabled"` |
| `notifyLocalSnapshot` | hiçbir şey yapmaz; G/Ç yok |
| `syncNow` | `{ok:true, value:{status:"disabled"}}` (yaşam döngüsü kodu hata dalına girmesin diye hata değil, durumdur); 50 ms içinde; ağ yok |
| `getConflict` | `null` |
| `previewRemote`, `resolveConflict`, `restoreCloudBackup` | `{ok:false, error:{code:"unavailable"}}` |
| `listCloudBackups` | `{ok:true, value:[]}` |
| `deferConflict` | hiçbir şey yapmaz |

Kayıt sistemi (docs/39) `SyncService`'in hangi uygulama olduğunu bilmez: her anlık görüntüde `seq`/`vv`/`integrity` alanlarını yazar ve `notifyLocalSnapshot` çağırır. Bu sayede 1.0 cihazlarındaki kayıtlar 1.5'e hazır doğar.

### 3.4 Senkron protokolü (1.5 hedef)

**Sürüm vektörü**

- `vv`: `deviceId -> o cihazın bu kayda işlenmiş en yüksek seq değeri`.
- Bir cihaz anlık görüntü yazdığında: `seq += 1`, `vv[deviceId] = seq`.
- Karşılaştırma `cmp(a, b)`:

| Sonuç | Koşul | Anlam |
|---|---|---|
| `equal` | tüm girişler eşit | güncel |
| `ahead` | her `d` için `a[d] >= b[d]` ve en az biri büyük | a, b'nin torunu |
| `behind` | tersi | b, a'nın torunu |
| `concurrent` | ikisi de değil | ayrışma |

- Vektör boyu: en çok 8 cihaz; 180 gün senkron yapmayan cihazın girişi sunucuda budanır (budanan cihaz geri gelirse `concurrent` sayılır -> çatışma ekranı; veri kaybı olmaz).

**Karar tablosu** (`cmp(local.vv, server.vv)`)

| Sonuç | Eylem |
|---|---|
| sunucuda kayıt yok | ilk yükleme (§3.6) |
| `equal` | `up_to_date` |
| `ahead` | **it (push)** |
| `behind` | **çek (pull)**: yerel, sunucunun atası; yerelde kaybedilecek ilerleme yok |
| `concurrent` | **çatışma** (§3.5) |

**İtme adımları**

| # | Kim | Adım |
|---|---|---|
| 1 | istemci | `syncBegin({requestId, meta})` çağrılabilir Function |
| 2 | sunucu | onay + App Check + hız sınırı; `cmp` kararı; `ahead` ise yükleme bileti: yol `saves/{playerId}/incoming/{deviceId}-{seq}.minik`, beklenen `checksum`, azami boyut |
| 3 | istemci | dosyayı sürdürülebilir yüklemeyle gönderir |
| 4 | sunucu (Storage tetikleyicisi `onSaveUploaded`) | checksum -> kap -> şema -> makullük (§3.6) -> **işlem içinde** `players/{playerId}/private/save` ile `cmp` yeniden (arada başka cihaz itmiş olabilir) |
| 5 | sunucu | hâlâ `ahead`: `current.minik`'e terfi, önceki `current` -> `history/{seq}.minik` (son 3), `save` üst verisi güncellenir, `devices/{deviceId}.lastAckSeq = seq` |
| 5' | sunucu | artık `concurrent`: dosya `conflict/` altına taşınır, `devices/{deviceId}.syncState = "conflict"` |
| 6 | istemci | `devices/{deviceId}` belgesini dinler; `lastAckSeq >= seq` -> `pushed` |
| 7 | sunucu | görünürlük `friends`/`public` ise anlık görüntü yayın hattı tetiklenir (docs/29 §3.9, docs/33 §3.4) |

**Çekme adımları**

1. `syncBegin` -> `behind` + indirme yolu.
2. İstemci dosyayı geçici alana indirir; docs/41 §3.6 içe aktarma doğrulayıcısının aynısından geçirir.
3. Yerel kaydın otomatik yedeği alınır (docs/39).
4. Atomik değiştirme; `vv = elemanBazındaEnBüyük(local.vv, server.vv)`; yerel `seq` kendi sayacından devam eder.
5. Oyun açıksa: bir sonraki doğal durakta (panel kapanışı, editörden çıkış) ada yumuşak geçişle yenilenir; düzenleme ortasında ada değiştirilmez. HUD'da sakin "adan güncellendi" piktogramı.

**Tetikleyiciler**

| Tetik | Koşul |
|---|---|
| Açılış | her zaman (5 sn zaman aşımı; oyun beklemez) |
| Arka plana geçiş | anlık görüntü yazıldıktan sonra |
| Aralık | bekleyen değişiklik varsa 5 dakikada bir |
| Kilometre taşı | AS artışı, parsel açılışı, yaratım "Bitir", satın alma |
| Elle | Ebeveyn alanı -> "Şimdi yedekle" |

Aynı anda tek senkron; yenisi kuyruğa girer ve en son durumla birleşir (yalnızca en yeni anlık görüntü itilir).

**Yeniden deneme:** üstel geri çekilme 5 sn -> 15 sn -> 1 dk -> 5 dk -> 30 dk (tavan), +-%20 serpme; başarıda sıfırlanır. Ağ yoksa deneme yapılmaz; bağlantı geri gelince bir kez denenir.

**Ağ türü:** dosya küçük olduğundan (bkz. §8) hücresel ağda da çalışır; Ebeveyn alanında "yalnızca Wi-Fi" anahtarı vardır (varsayılan kapalı).

**Durum göstergesi** (plan §13 madde 41, sakin gösterge):

| `SyncState` | HUD | Ebeveyn alanı |
|---|---|---|
| `disabled`, `idle` | hiçbir şey | "Bulut yedek: kapalı / güncel" |
| `pending`, `syncing` | hiçbir şey (dikkat çekmez) | "bekliyor / gönderiliyor" |
| `error` (3 ardışık başarısızlık) | küçük bulut + nokta piktogramı | neden + "yeniden dene" |
| `conflict` | doğal durakta çatışma kartı | "iki farklı ada var" |

**Not (günlük tabanlı fark):** K9 komut günlüğünü senkron için de kullanılabilir kılar. 1.5'te bilinçli olarak kullanılmaz: sunucuda komut yeniden oynatma, maliyet ve hata yüzeyi ekler; tam dosya zaten küçüktür. Dosya boyutu veya çıkış trafiği bütçeyi aşarsa 2.0'da "son onaylı `seq`'ten bu yana günlük kuyruğu" yüklemesi eklenir; zarf ve `vv` buna uygundur.

#### 3.4.1 Tel sözleşmesi (çağrılabilir yük biçimleri)

Tek kaynak `packages/schema/src/sync-wire.ts` (Zod): istemci (`packages/services-firebase`), sunucu (`apps/server`) ve sahte sunucu (`packages/testkit/fake-server`) aynı şemaları kullanır; yük ayrıştırması her iki uçta yapılır, şemaya uymayan istek/yanıt hatadır (sessiz varsayılan yok). `SaveMeta` §3.3 ile aynı türdür. Tüm isteklerde `requestId` (8–64, `[A-Za-z0-9_-]`) idempotency anahtarıdır; oyuncu kimliği (`playerId`) istekte değil oturumdaki `pid` talebindedir (`syncBegin.meta.playerId` ona eşit olmalıdır).

| Çağrı | İstek | Yanıt |
|---|---|---|
| `syncBegin` | `{requestId, meta: SaveMeta, appContentVersion, platform?}` | `{decision, ticket, downloadPath, server}` |
| `syncResolve` | `{requestId, deviceId, seq, choice: "server" \| "local"}` | `{seq}` |
| `backupList` | `{}` | `{items: [{id, meta: SaveMeta}]}` |
| `backupRestore` | `{id}` | `{path}` |
| `accountLink` | `{requestId, playerId, deviceId, saveMeta?, profile?}` | `{playerId, rekeyed, hadCloudSave}` |

- **`decision`** adları §3.4 karar tablosundaki `cmp` sonuçlarıdır: `first` (sunucuda kayıt yok), `equal`, `ahead`, `behind`, `concurrent`; ek olarak `deferred` (sunucudaki kayıt daha yeni `contentVersion`/`saveVersion`'da, §5: ne it ne çek).
- **`ticket`** = yükleme bileti `{uploadPath, checksum, maxBytes}` (adım 2): `first`, `ahead` ve `concurrent`'ta verilir; `uploadPath = saves/{playerId}/incoming/{deviceId}-{seq}.minik`, `checksum` istemcinin bildirdiği `meta.checksum`'dur ve yükleme bununla doğrulanır (uyuşmazsa `checksum_mismatch`, `current` etkilenmez). Diğer kararlarda `null`.
- **`downloadPath`**: `behind` ve `concurrent`'ta sunucudaki `current` dosyasının yolu; `server`: sunucudaki güncel `SaveMeta` (çatışma kartı §3.5), kayıt yoksa `null`.
- **`concurrent`'ta da yerel dal yüklenir**: sunucu dosyayı doğrular ve `conflict/{deviceId}-{seq}.minik` altına alır, `devices/{deviceId}.syncState = "conflict"` yazar (adım 5'). Böylece seçilmeyen dal hangi seçim yapılırsa yapılsın sunucuda 30 gün durur (§3.5 kural 2).
- **`syncResolve.choice`** sunucu dilindedir: `server` = uzak dal kalır (arayüzdeki "remote"), `local` = yüklenmiş yerel dal baş olur. `seq` = yüklenmiş yerel dalın `seq`'idir. `local`: `conflict/`'taki dosya `current` olur, eski `current` `conflict/{eskiDeviceId}-{eskiSeq}.minik` altına taşınır, `vv` eleman bazında en büyük olur. `server`: `conflict/` dosyası silinmez (30 günde temizlenir). Hiçbir seçimde dal silinmez.
- **Yedekler** = `history/` (son 3) + `conflict/` (30 gün). `id` opaktır: `history/{seq}` veya `conflict/{deviceId}-{seq}`; `meta` dosyadan türetilir. **`backupRestore` sunucuda dosya değiştirmez**, yalnızca indirme yolunu verir; istemci dosyayı indirir, §3.4 çekme doğrulayıcısından geçirir, yerel yedek alır ve sonucu yeni baş olarak iter (`seq` artar). Böylece `vv` tekdüze kalır (§6 değişmezler) ve diğer cihazlar normal `behind` yoluyla çeker.
- **`platform`** (`ios|android|web`, varsayılan `web`) yalnızca `devices/{deviceId}.platform` içindir. Cihaz belgesine sunucu ayrıca son bileti (`ticketSeq`, `ticketChecksum`) yazar; yükleme bunlara karşı doğrulanır.

### 3.5 Çatışma ekranı

Ne zaman: `concurrent` tespit edildiğinde, **bir sonraki doğal durakta**. Oyuncu o an inşa ediyorsa kesilmez. Ekran gösterilene kadar oyun yerelde sürer, senkron duraklar.

**Düzen** (dikey telefon): üstte "İki farklı ada var" piktogramı (iki ada, ortada soru şekli); altında iki kart alt alta; tablette yan yana.

| Kart öğesi | Kaynak | Metinsiz karşılığı |
|---|---|---|
| Küçük resim | kap başlığındaki `thumb` | — |
| Cihaz | "bu cihaz" / "diğer cihaz" | telefon piktogramı: dolu / kontur |
| Ada Seviyesi | `as` | AS rozeti |
| Oynama süresi | `playTimeSec` | dolan kum saati değil (K15): dolan yol çubuğu |
| Nesne sayısı | `objectCount` | küçük/orta/büyük ada silüeti |
| Son değişiklik | `lastChangeAt` | "daha yeni" kartında küçük güneş işareti |
| Son yapılanlar | günlükten son 3 kayda değer komut | 3 nesne ikonu (son kurulan bina, son yaratım, son açılan parsel) |
| "Gez" | `previewRemote` / yerel | göz piktogramı; salt-okunur ziyaret modunda açar (docs/29 §3.3) |
| "Bunu kullan" | `resolveConflict` | onay düğmesi |

Alt satır: "Sonra karar ver" (`deferConflict`): oyun yerelde sürer, senkron durur, 3 oturumda bir doğal durakta yeniden sorulur.

**Kurallar**

1. Hiçbir kart önceden seçili değildir; "önerilen" rozeti yoktur (yanlış yönlendirme riski). Yalnızca nesnel göstergeler vardır.
2. (Yedek ekranı için bkz. aşağıdaki "Bulut yedekleri ekranı".) Seçim ebeveyn kapısı **gerektirmez** (çocuk bir kartı seçebilmelidir) ama geri alınabilir: seçilmeyen sürüm hem sunucuda (`conflict/`, 30 gün) hem yerelde ("çatışma yedeği", yedek yuvası sayılmaz) saklanır; Ebeveyn alanı -> Yedekler'den geri yüklenir.
3. Seçim sonrası: seçilen dal yeni baş olur; `vv = elemanBazındaEnBüyük(iki vv)`; bu cihazın `seq`'i 1 artar; sonuç hemen itilir.
4. Sunucu-otoriter alanlar (İnci, yetkiler) seçimden etkilenmez; her iki kartta aynıdır ve kartta gösterilmez.
5. Seçim anında uygulama kapanırsa: seçim komutu atomiktir; ya uygulanmıştır ya uygulanmamıştır; açılışta çatışma durumu yeniden değerlendirilir.
6. Üç yönlü çatışma (üç cihaz): sunucu her zaman tek `current` tutar; her cihaz kendi çatışmasını `current`'a karşı çözer. Ekranda aynı anda ikiden fazla kart olmaz.
7. Albüm, tanılama günlüğü, analitik tamponu senkronun parçası değildir; çatışmadan etkilenmez.

### 3.6 Çevrimdışı dönem kayıtlarının kabulü

1.0–1.x oyuncusu 1.5'te bulut kaydı açtığında ilk yükleme. Makullük doğrulayıcısı `core/validators/plausibility` (saf; ekonomi sabitlerini içerik sürümünden okur).

**Denetimler**

| # | Denetim | İhlalde |
|---|---|---|
| 1 | Kap, checksum, şema geçerli | `rejected_corrupt`: yükleme reddedilir; yerel kayıt dokunulmaz; oyuncu yerelde devam eder; tanılama |
| 2 | `integrity` MAC doğrulanıyor | `trust = "unverified"` (ret değil; docs/42 §3.6) |
| 3 | AS <= içerik sürümünün tavanı; CP toplamı AS ile tutarlı | `flag: progress_implausible` |
| 4 | Parsel sayısı <= tavan ve AS eşikleriyle tutarlı | bayrak |
| 5 | Bina seviyeleri AS/araştırma şartlarıyla tutarlı | bayrak |
| 6 | Detay Puanı toplamı <= AS bütçesi x 1,1; nesne sayısı <= mutlak tavan | bayrak; mutlak tavan aşımı = 1. satır gibi ret (dosya zaten yerelde yüklenemez) |
| 7 | Malzemeler <= Depo tavanı; İlham <= tavan | fazlası kırpılır |
| 8 | Sikke: `bakiye == kazanılan - harcanan` (bütünlük sayaçları); `kazanılan <= azamiKazançHızı x playTimeSec x 3` | bayrak (Sikke kırpılmaz: sunucu-otoriter değil, rekabet yok) |
| 9 | İnci <= o içerik sürümünde kazanılabilir İnci'nin toplamı (sonlu: başarım + koleksiyon sayfası + etkinlik) | **kırpılır** (tek sert kural) |
| 10 | Açık tarifler, AS/araştırma/satın alma ile açılabilir kümenin alt kümesi | ücretli paket tarifleri: yetki sunucuda doğrulanana kadar askıda (yerleştirilmiş nesneler kalır) |
| 11 | `playTimeSec <= şimdi - createdAt`; `createdAt >= 1.0 yayın tarihi` | bayrak |
| 12 | Karantinadaki nesne sayısı | bilgi |

**Sonuçlar**

| Sonuç | Koşul | Etki |
|---|---|---|
| `accepted` | bayrak yok | kayıt `current` olur; `trust = "verified"` veya `"plausible"` |
| `accepted_flagged` | bir veya daha çok bayrak | kayıt **yine** `current` olur; İnci kırpılmış olabilir; `trust = "flagged"` |
| `rejected_corrupt` | 1. veya 6. satır (mutlak tavan) | yükleme yok |

`trust` alanının tek kullanımı: 1.6 herkese açık yüzeylere gönderim için `verified` veya `plausible` gerekir. Arkadaş çemberi, bulut yedek ve oyunun kendisi `trust`'a bakmaz. Oyuncuya "hile" suçlaması gösterilmez.

**Cüzdan doğuşu (wallet genesis):** `playerId` başına bir kez. Sunucu İnci bakiyesini (`wallet.currencies` İnci girdisi) `min(yerelİnci, sınır_9)` olarak yazar, `genesis` kaydı tutar. Bundan sonra kayıt dosyasındaki İnci alanı sunucuda **yok sayılır**; istemci bakiyeyi `private/wallet` belgesinden okur, çevrimdışıyken son bilinen değeri gösterir ve İnci harcaması çevrim içi gerektirir (plan §7.5).

**Yetkiler:** dosyadaki yetki önbelleği yok sayılır; istemci mağaza işlemlerini `purchaseVerify` Function'ına sunar (docs/42 §3.5); sunucu doğrulayıp `wallet.entitlements` yazar. Doğrulama gelene kadar istemci yerel mağaza sonucuna göre çalışmaya devam eder (oyuncu satın aldığını kaybetmez).

**Toplu geçiş güvencesi:** altın kayıt arşivindeki (plan §13 madde 95) her 1.0–1.x kaydı CI'da bu kabulden geçirilir; beklenen sonuç `accepted`.

### 3.7 Firestore taslağı (1.5 hedef)

İlke: küçük, sorgulanan belgeler; serbest metin alanı yok; her belgenin tek yazarı belli.

| Yol | İçerik | Okur | Yazar |
|---|---|---|---|
| `accounts/{uid}` | `profiles[]` (en çok 4), `locale`, `policyVersion`, `createdAt`, `deletion{}` | sahibi | Functions |
| `accounts/{uid}/consents/{playerId}` | `ConsentRecord` (docs/33 §4) | sahibi | Functions |
| `players/{playerId}` | `ownerUid`, `ageBand`, `createdAt`, `trust`, `flags{}` | sahibi | Functions |
| `players/{playerId}/private/save` | `SaveMeta` + `storagePath`, `updatedAt`, `history[]` | sahibi | Functions |
| `players/{playerId}/private/wallet` | `pearls`, `entitlements[]`, `genesis{}` | sahibi | Functions |
| `players/{playerId}/devices/{deviceId}` | `platform`, `lastSeq`, `lastAckSeq`, `syncState`, `lastSyncAt` | sahibi | Functions (istemci yalnızca kendi `lastSeq` alanını) |
| `players/{playerId}/friends/{friendId}` | `Friend` (docs/29 §4) | sahibi | Functions |
| `players/{playerId}/blocks/{otherId}` | `at` | sahibi | Functions |
| `players/{playerId}/inbox/{reactionId}` | `Reaction` | sahibi | Functions; sahibi yalnızca `state: collected` |
| `profiles/{playerId}` | arkadaşa görünen kart: `nick{adjId,nounId}`, `emblem`, `snapshotVer`, `thumbPath` | sahibi + `active` arkadaşlar | Functions |
| `islands/{playerId}` | yayın üst verisi: `snapshotVer`, `storagePath`, `visibility`, `status`, `contentVersion`, `publishedAt` | sahibi + yetkili ziyaretçi | Functions |
| `plans/{planId}` | `ownerId`, `name{}` , `nameStatus`, `storagePath`, `budget`, `status`, `audience`, `category`, `curated`, `kidSafe` | sahibi + kitle | Functions |
| `showcaseEntries/{entryId}` (+ `stickers/{viewerPid}`) | `ownerId`, `week`, `kind`, `planId?`, `storagePath?`, `status`, `audience`, `ownerBand`, `curated?`, `kidSafe?`, `expireAt` — **puan/sıralama/oy alanı yok** (B5) | sahibi + kitle (kurallar `canSee` ile aynı); `stickers` istemciye kapalı | Functions |
| `pairings/{pairingId}` | kısa ömürlü eşleşme durumu | kimse (Function üzerinden) | Functions |
| `parentCodes/{codeHash}` | ebeveyn kodu | kimse | Functions |
| `visits/{visitId}` | `visitorId`, `hostId`, `at` | kimse | Functions |
| `moderation/*`, `reports/*`, `decisions/*`, `sanctions/*` | docs/33 §4 | yalnızca `moderator` talebi | Functions |
| `purchases/{txId}` | doğrulama kaydı (docs/42) | kimse | Functions |
| `idempotency/{requestId}` | sonuç özeti, 24 saat | kimse | Functions |
| `config/flags`, `config/minVersion`, `config/content` | uzaktan yapılandırma | App Check'li her istemci | kimse (konsol/dağıtım) |

Notlar:

- `players/{playerId}` özeldir; arkadaşın okuyabildiği alanlar ayrı `profiles/{playerId}` belgesindedir (Güvenlik Kuralları alan bazında süzme yapamaz).
- `profiles` belgesinde AS, oynama süresi, son görülme **yoktur** (docs/29 §3.8).
- Dizinler: `friends` (durum), `inbox` (durum, zaman), `moderation` (öncelik, son tarih). Herkese açık raf dizinleri 1.6'da.
- Sunucu şeması sürümlüdür (`schemaVer` her belgede); geçişler ileri ve geri alınabilir betiklerle yapılır (plan §13 madde 66).

### 3.8 Cloud Storage yol düzeni (1.5 hedef)

| Yol | İçerik | Okur | Yazar | Ömür |
|---|---|---|---|---|
| `saves/{playerId}/incoming/{deviceId}-{seq}.minik` | doğrulanmamış yükleme | kimse | sahibi (bilet ile) | doğrulanınca taşınır; 24 saatte silinir |
| `saves/{playerId}/current.minik` | güncel tam kayıt | sahibi | Functions | — |
| `saves/{playerId}/history/{seq}.minik` | önceki sürümler | sahibi | Functions | son 3 |
| `saves/{playerId}/conflict/{deviceId}-{seq}.minik` | seçilmeyen dal | sahibi | Functions | 30 gün |
| `snapshots/{playerId}/{snapshotVer}.minik` | onaylı ziyaret yükü (`kind: island_snapshot`) | sahibi + yetkili ziyaretçi | Functions | son onaylı + 1 önceki |
| `snapshots/{playerId}/thumb-{snapshotVer}.webp` | kart küçük resmi (sunucu üretir) | aynı | Functions | aynı |
| `review/{playerId}/{snapshotVer}/{top,n,e,s,w}.webp` | denetim görselleri | yalnızca `moderator` | Functions | karar + 90 gün |
| `pending/{playerId}/plans/{uploadId}.minikplan` | doğrulanmamış plan | kimse | sahibi | 24 saat |
| `plans/{planId}/plan.minikplan` | onaylı plan | kitle (arkadaş, `public` yetişkin, küratörlü; B5) | Functions | yayın süresince |
| `showcase-incoming/{playerId}/{entryId}.jpg` | doğrulanmamış vitrin fotoğrafı (≤ 192 KB JPEG, B5) | kimse | sahibi | 24 saat |
| `showcase/{entryId}/photo.jpg` | vitrin fotoğrafı (her zaman insan onaylı) | sahip + moderatör; onaylıysa kitle | Functions | hafta sonu + 52 hafta |
| `exports/{uid}/{requestId}.zip` | veri indirme paketi | sahibi | Functions | 7 gün |

İçerik paketleri Storage'da değil **Hosting/CDN**'dedir: `content/{contentVersion}/manifest.json` ve `packs/{hash}.pack` (docs/41 §3.9).

Yetkili ziyaretçi denetimi: Storage Kurallarında Firestore çapraz sorgusu (`friends` belgesi var ve `active`). Bu maliyetli veya yetersiz kalırsa yedek tasarım: `visitTicket` Function'ı kısa ömürlü imzalı indirme adresi üretir; Storage yolu herkese kapalı kalır.

### 3.9 Güvenlik Kuralları ilkeleri (1.5 hedef)

1. **Varsayılan ret.** Eşleşmeyen her yol kapalıdır.
2. **Kimlik + App Check.** Her kural `request.auth != null`; App Check tüm ürünlerde zorunlu kipte.
3. **Sahiplik.** `players/{playerId}/**` yalnızca `ownerUid == request.auth.uid`.
4. **Sunucu-otoriter belgeler istemci yazımına kapalı.** `wallet`, `save`, `friends`, `profiles`, `islands`, `plans`, `consents`, `moderation`: `allow write: if false` (Admin SDK kuralları aşar).
5. **Onay kapısı.** Sosyal okuma/yazmalar `hasConsent(playerId, feature)` ister.
6. **Yaş bandı kapısı.** `visibility == "public"` ve keşif okumaları `ageBand == "adult"` ister.
7. **Alan beyaz listesi.** İstemcinin yazabildiği her belgede `keys().hasOnly([...])` + tür + aralık denetimi. Serbest metin alanı hiçbir istemci yazımında kabul edilmez.
8. **Boyut ve tür.** Storage yüklemelerinde `size` ve `contentType` sınırı; yol sahipliği.
9. **Hız sınırı kurallarda değil Functions'ta.** Kurallar yalnızca yetki denetler.
10. **Kurallar kodla birlikte sürümlenir ve test edilir.** Emülatörde "izin verilmeli / verilmemeli" testleri CI'da (docs/33 §6).

Sözde kod (uygulanacak kural metni değil; niyet):

```
fonksiyon sahibi(playerId)      = get(players/playerId).ownerUid == auth.uid
fonksiyon onay(playerId, özl)   = get(accounts/auth.uid/consents/playerId).state == "granted"
                                  ve .features[özl] == true
fonksiyon arkadaş(ben, o)       = get(players/ben/friends/o).status == "active"

players/{p}/devices/{d}:
  oku:  sahibi(p)
  yaz:  sahibi(p) ve onay(p, "cloudSave")
        ve değişenAlanlar == ["lastSeq"] ve yeni.lastSeq tamsayı ve yeni.lastSeq >= eski.lastSeq

profiles/{p}:
  oku:  sahibi(p) veya (arkadaş(istekSahibiProfil, p) ve onay(istekSahibiProfil, "friendsVisit"))
  yaz:  asla

players/{p}/inbox/{r}:
  oku:  sahibi(p)
  güncelle: sahibi(p) ve değişenAlanlar == ["state"] ve yeni.state == "collected"
  oluştur/sil: asla

depolama saves/{p}/incoming/{dosya}:
  yaz:  sahibi(p) ve onay(p, "cloudSave") ve boyut <= 6 MB ve tür == "application/x-minik-island"
  oku:  asla
depolama saves/{p}/current.minik, history/*, conflict/*:
  oku:  sahibi(p);   yaz: asla
depolama snapshots/{p}/*:
  oku:  sahibi(p) veya arkadaş(istekSahibiProfil, p);   yaz: asla
```

### 3.10 Cloud Functions, uzaktan yapılandırma, App Check (1.5 hedef)

**Function listesi** (bölge: AB; hepsi idempotent, `requestId` anahtarıyla)

| Function | Tür | Görev |
|---|---|---|
| `accountLink` | çağrılabilir | §3.2 |
| `consentWebhook` | HTTP | VPC sağlayıcısından sonuç; `ConsentRecord` yazar |
| `consentRevoke` | çağrılabilir + e-posta bağlantısı | onay iptali, görünürlük kapatma |
| `syncBegin` | çağrılabilir | karar + bilet |
| `onSaveUploaded` | Storage tetikleyicisi | doğrulama + terfi |
| `syncResolve` | çağrılabilir | çatışma seçimi |
| `snapshotPublish` | terfi sonrası | `snapshot` türetme, ön denetim, denetim görselleri |
| `pairingCreate/Redeem/Confirm`, `parentCodeCreate/Redeem`, `friendResolve/Remove/Block` | çağrılabilir | docs/29 §3.8 |
| `stickerLeave` | çağrılabilir | hız sınırı + `inbox` yazımı |
| `planPublish` | Storage tetikleyicisi | docs/30 §3.9 |
| `planList`, `planUnpublish` | çağrılabilir | docs/30 §3.9.1 (B4): kendi/arkadaş planları, yayından çek |
| `report`, `moderation*` | çağrılabilir | docs/33 |
| `purchaseVerify` | çağrılabilir | docs/42 §3.5 |
| `deleteProfile`, `exportData` | çağrılabilir + zamanlanmış | docs/33 §3.12 |
| `cleanup*` | zamanlanmış | `incoming`, `conflict`, `pending`, `pairings`, `idempotency`, eski cihaz girişleri |

**Tel sözleşmesi (tek kaynak, Zod):** `packages/schema/src/` altında `sync-wire.ts` (senkron, `accountLink`), `account-wire.ts` (`profileActivate`, `consentGet/Request/Revoke`), `social-wire.ts` (`pairing*`, `parentCode*`, `friendResolve/Remove/Block`, `visitRecord`, `stickerLeave/Dismiss`, `report`), `plan-wire.ts` (`planList`, `planUnpublish`; yükleme yolu/tür sabitleri), `purchase-wire.ts` (`purchaseVerify`), `wire-errors.ts` (neden -> HTTPS hata sınıfı). İstemci, sunucu ve sahte sunucu aynı şemayı kullanır; istekler `.strict()` (fazladan alan `bad_request`). Onay alanları docs/33 §4 adlarıyladır (`friendsVisit`, `receiveStickers`, `publishPlans`); istemci servis arayüzündeki kısa adlara kendi tarafında eşler. Gövdesiz başarı boş nesne `{}` döner. Sosyal çağrıların çoğu doğal olarak idempotenttir (`friendRemove`, `stickerDismiss`) ya da kota ile sınırlıdır; `requestId` zorunludur: `accountLink`, `syncBegin`, `syncResolve`, `purchaseVerify` ve (B2) belge oluşturan ya da tek kullanımlık durum tüketen sosyal çağrılar `pairingCreate/Redeem/Confirm`, `parentCodeCreate/Redeem`, `visitRecord`, `stickerLeave`, `report` (aynı `requestId` aynı sonucu verir; ikinci belge ve kota harcanmaz; istemci geçici hatada AYNI kimlikle bir kez yeniden dener). Yalnızca doğal idempotent olanlarda yoktur: `friendResolve`, `friendRemove`, `friendBlock`, `stickerDismiss`. `reactions` belgesini istemci DOĞRUDAN oluşturamaz (kurallar kapalı); tek yol `stickerLeave` çağrılabilir işlemidir, bu yüzden `reactionCreated` tetikleyicisi yoktur. Onay: `consentRequest` (VPC oturumu açar), `consentScopes` (kapsam aç/kapa), `consentWebhook` gövdesi `ConsentWebhookBody`; `moderationCheck` `{kind,text,locale?}` -> `{status,category}` (`account-wire.ts`). Ortak sözleşme testleri `packages/testkit/src/contract/*` altındadır ve (a) sahte sunucuya, (b) Firebase bağdaştırıcısına, (c) emülatöre aynen koşar (`pnpm --filter @minik/server test:contract`).

Function'lar `packages/core` doğrulayıcılarını doğrudan içe aktarır (saf TS). `apps/server/` 1.0'da boştur; yalnızca bu taslak vardır.

**Özellik bayrakları** (1.0: `flags.json` + derleme zamanı; 1.5: `config/flags` aynı anahtarlar)

| Anahtar | 1.0 değeri | Açıldığı sürüm |
|---|---|---|
| `online.enabled` | false | 1.5 (ana şalter) |
| `account.link` | false | 1.5 |
| `sync.cloud` | false | 1.5 |
| `social.friends` | false | 1.5 |
| `social.visit_remote` | false | 1.5 |
| `social.stickers` | false | 1.5 |
| `social.plan_publish` | false | 1.5 |
| `social.challenge` | false | B5: Haftalık vitrin (`online.challenge`; yarış/puan yok) |
| `social.discovery` | false | 1.6 |
| `social.publish_paused` | false | 1.6 (kapasite sigortası) |
| `ugc.drawings_publish` | false | ayrı karar |
| `content.remote` | false | 1.5 |
| `analytics.upload` | false | 1.5 |
| `iap.consumables` | false | 1.5 |
| `club.enabled` | false | 1.6 |
| `world.map` | false | 2.0 |

Kurallar: derleme zamanında kapalı bayrak uzaktan **açılamaz** (kod pakette yoktur). Uzaktan yapılandırma yalnızca pakette var olan özelliği açar/kapatır. Açılışta `config/flags` 5 sn zaman aşımıyla okunur, yerelde önbelleklenir; okunamazsa son bilinen değerler, hiç yoksa hepsi kapalı. `online.enabled = false` tüm çevrim içi yüzeyleri tek hamlede kapatır (acil kapatma; hedef yayılma <= 10 dk).

**Asgari sürüm kapısı:** `config/minVersion` yalnızca **çevrim içi özellikler** için uygulanır. Eski sürüm çevrimdışı oynamaya devam eder; çevrim içi yüzeylerde nazik "güncelle" piktogramı görür (mağaza bağlantısı Ebeveyn alanında).

**App Check:** iOS'ta App Attest, Android'de Play Integrity sağlayıcısı; Firestore, Storage ve Functions'ta zorunlu kip. App Check başarısızsa çevrim içi özellikler `unavailable`; oyun yerelde sürer.

### 3.11 Maliyet bütçesi (1.5 hedef; sunucu maliyet modeliyle doğrulanır)

| Kalem | Oyuncu başına hedef |
|---|---|
| Depolama | <= 8 MB (kayıt 1 + 3 geçmiş, anlık görüntü 2, küçük resimler) |
| Günlük itme | <= 12 (5 dk aralık + birleştirme ile tipik 3–6) |
| Günlük Firestore okuma | <= 60 |
| Günlük Firestore yazma | <= 25 |
| Aylık çıkış trafiği | <= 15 MB |
| Function çağrısı / gün | <= 30 |

Bütçe aşımı izleme panosunda alarmdır; ilk önlem senkron aralığını uzaktan yapılandırmayla büyütmektir (`sync.intervalSec`).

### 3.12 Sahte sunucu (`packages/testkit/fake-server`, 1.0'da yazılır)

- Bellek içi belge deposu + dosya deposu + çağrılabilir uç noktalar; §3.4–§3.6 mantığını **aynı `core` doğrulayıcılarıyla** uygular.
- Arıza enjeksiyonu: gecikme, zaman aşımı, yükleme ortasında kopma, tetikleyici gecikmesi, çift teslim, saat kayması.
- İki "cihaz" aynı süreçte canlandırılır (iki çekirdek örneği + iki `FakeSyncService`).
- Sahte sunucu Güvenlik Kurallarını modellemez; yalnızca protokol ve doğrulama sözleşmesini sınar. Kural testleri 1.5'te emülatörle gelir.

---

## 4. Veri

```json
{
  "SaveEnvelopeSyncFields": {
    "playerId": "p_7f3c…",
    "deviceId": "d_a91e…",
    "seq": 412,
    "vv": { "d_a91e…": 412, "d_03bb…": 377 },
    "lineage": [{ "event": "os_restore", "fromDeviceId": "d_03bb…", "atSeq": 377 }],
    "integrity": { "scheme": "hmac-sha256-v1", "mac": "…", "counters": {} }
  },
  "SaveMeta": {
    "playerId": "p_7f3c…", "deviceId": "d_a91e…", "seq": 412,
    "vv": { "d_a91e…": 412, "d_03bb…": 377 },
    "checksum": "sha256:…", "size": 184320,
    "saveVersion": 3, "contentVersion": "1.2.0",
    "as": 18, "playTimeSec": 86400, "objectCount": 1240, "lastChangeAt": 0
  },
  "ConflictInfo": {
    "local":  { "meta": {}, "thumbRef": "local", "recent": ["bld.home.house", "creation", "parcel"] },
    "remote": { "meta": {}, "thumbRef": "remote", "recent": ["bld.community.cafe", "creation", "creation"] },
    "detectedAtSeq": 412,
    "deferCount": 0
  },
  "AcceptanceResult": {
    "outcome": "accepted | accepted_flagged | rejected_corrupt",
    "trust": "verified | plausible | flagged | unverified",
    "flags": ["currency_rate_high"],
    "clamped": { "pearls": { "from": 900, "to": 420 } }
  },
  "WalletDoc": {
    "pearls": 420,
    "entitlements": [{ "productId": "iap.deco.seaside_01", "source": "app_store", "txId": "…", "state": "active" }],
    "genesis": { "at": 0, "localPearls": 900, "bound": 420, "trust": "flagged" },
    "schemaVer": 1
  }
}
```

- `vv`, `lineage`, `integrity` 1.0'da yazılır (docs/39 kayıt zarfı, docs/42 §3.6, docs/47).
- `SaveMeta` 1.0'da yalnızca yerelde üretilir ve kap başlığına yazılır (docs/41 §4.2); 1.5'te `private/save` belgesine kopyalanır.
- `lineage` olayları: `os_restore`, `file_restore`, `rekey`, `conflict_resolved`.

---

## 5. Hata durumları

| Durum | Neden | Önleme | Tespit | Kurtarma |
|---|---|---|---|---|
| Yükleme yarıda kesildi | ağ koptu, uygulama kapandı | sürdürülebilir yükleme; `incoming` alanı | bilet süresi, yarım dosya | sonraki denemede baştan veya kaldığı yerden; `current` hiç etkilenmez |
| Yükleme tamamlandı, tetikleyici gecikti | sunucu | istemci `lastAckSeq` bekler, 60 sn sonra `syncBegin` ile sorar | bekleme zaman aşımı | idempotent yeniden sorgu |
| Çift itme | yeniden deneme | `requestId`, `(deviceId, seq)` tekilliği | `idempotency` kaydı | ikinci istek ilk sonucun aynısını alır |
| Terfi sırasında yarış | iki cihaz aynı anda | işlem içinde `cmp` | 5' adımı | kaybeden `conflict/`'a; çatışma ekranı |
| İndirilen dosya bozuk | aktarım, depolama | checksum | içe aktarma doğrulayıcısı | yerel kayıt dokunulmaz; `history/` sürümü denenir; tanılama |
| Sunucudaki kayıt daha yeni içerik sürümünde | diğer cihaz güncel | `contentVersion` denetimi | doğrulama adımı 7 | çekme yapılmaz; "güncelle" piktogramı; yerel oynanış sürer; **yerel kayıt itilmez** (yeni sürümün üzerine eski yazılmaz) |
| Sunucudaki kayıt daha yeni `saveVersion` | aynı | aynı | aynı | aynı |
| Saat kayması | cihaz saati yanlış | kararlar `vv` ile verilir, saatle değil | `lastChangeAt` yalnızca gösterim | sunucu zaman damgası ayrıca tutulur |
| `deviceId` kopyalandı | OS yedeği yanlış yapılandırılmış | `deviceId` yedeklenmeyen depoda (docs/41 §3.8) | aynı `deviceId`'den geriye giden `seq` | sunucu `denied` + istemci yeni `deviceId` üretir, `lineage` yazar |
| Onay iptal edildi | ebeveyn | — | `consent_required` | senkron `disabled`; yerel sürer; sunucu verisi docs/33 §3.12 |
| App Check başarısız | kök erişimli cihaz, eski OS, mağaza dışı kurulum | — | `denied` | çevrim içi özellikler kapalı; yerel sürer; Ebeveyn alanında açıklama |
| Kota/bütçe aşımı | hacim | hız sınırı, birleştirme | `rate_limited` | geri çekilme; aralık büyütülür |
| Çatışma ekranında uygulama kapandı | kullanıcı | atomik seçim komutu | açılışta durum | yeniden değerlendirme |
| Çatışma süresiz ertelendi | oyuncu kararsız | 3 oturumda bir hatırlatma | `deferCount` | oyun yerelde sürer; Ebeveyn alanında açık uyarı "bu cihaz yedeklenmiyor" |
| Kimlik çakışması | içe aktarılmış başka ada | §3.2 | `accountLink` | yeniden anahtarlama |
| Hesap silme bekliyor | 30 gün penceresi | — | `deletion_pending` | senkron durur; iptal edilirse sürer |
| Sunucu tümüyle erişilemez | kesinti | — | zaman aşımları | oyun etkilenmez; gösterge `error`; geri çekilme |
| Bölünmüş bağlantı (captive portal) | otel/okul ağı | yanıt biçimi denetimi | beklenmeyen HTML | ağ yok sayılır |

---

## 6. Test ve kabul ölçütleri

**Tel sözleşmesi:** §3.4.1'deki yük biçimleri `packages/schema/src/sync-wire.ts` şemalarıyla tek yerde tanımlıdır; sahte sunucu da ham yükü aynı şemayla ayrıştırır, bu yüzden istemci-sunucu uyumsuzluğu emülatör olmadan da normal test takımında kırılır (`packages/services-firebase/src/wire.contract.test.ts`, `apps/server` işleyici testleri). Emülatör koşusunda her test yeni misafir `uid` + yeni `playerId` ile başlar (sunucu durumu testler arasında sızmaz).

**Sözleşme testleri** (`packages/testkit`): her test `Null/Local`, `Fake` ve 1.5'te `Firebase` uygulamalarına karşı koşar; yetenek gerektiren testler yeteneği olmayan uygulamada "beklenen: unavailable/disabled" dalını doğrular.

| Kimlik | Ölçüt |
|---|---|
| ACC-C01 | `getLocalIdentity` eşzamanlı, kararlı (iki çağrı aynı değer), hiçbir G/Ç beklemez |
| ACC-C02 | Bağlama yeteneği yokken `linkWithParent` 50 ms içinde `unavailable` |
| ACC-C03 | Bağlama sonrası `playerId` korunur (`rekeyed: false` durumunda) |
| ACC-C04 | Başka `uid`'ye ait `playerId` ile bağlama -> `rekeyed: true`, ada içeriği bayt-eşit |
| ACC-C05 | Silme isteği + iptal -> veri erişilebilir; silme + süre dolumu -> 0 kalıntı |
| SYN-C01 | `notifyLocalSnapshot` hiçbir uygulamada fırlatmaz ve 1 ms'den uzun bloklamaz |
| SYN-C02 | `NullSyncService.syncNow` -> `disabled`, ağ çağrısı 0 |
| SYN-C03 | Tek cihaz: N anlık görüntü -> sunucuda en yenisi; `history` <= 3 |
| SYN-C04 | İkinci cihaz boş başlar -> `pulled`; ada bayt-eşit |
| SYN-C05 | A ve B ayrışır -> ikisinde de `conflict`; hiçbir tarafta veri değişmemiş |
| SYN-C06 | Çatışma `local` seçimi -> sunucu `current` = yerel; diğeri `conflict/`'ta; `vv` birleşik |
| SYN-C07 | Çatışma `remote` seçimi -> yerel = uzak; eski yerel "çatışma yedeği"nde |
| SYN-C08 | Yükleme her baytta kesilir (enjeksiyon) -> `current` asla yarım dosya olmaz |
| SYN-C09 | Aynı `requestId` iki kez -> tek terfi |
| SYN-C10 | Sunucu yeni `contentVersion` -> çekme yok, itme yok, yerel oynanış sürer |
| SYN-C11 | Bozuk indirme -> yerel kayıt değişmez |
| SYN-C12 | Geriye giden `seq` -> `denied` + yeni `deviceId` |
| SYN-C13 | Onay iptali -> sonraki `syncNow` `consent_required`/`disabled`, yerel oynanış sürer |
| SYN-C14 | İstemci dosyasındaki İnci değeri sunucu cüzdanını değiştirmez (doğuş sonrası) |
| SYN-C15 | Altın 1.0 kayıt arşivinin tamamı -> `accepted` |
| SYN-C16 | İnci'si kazanılabilir toplamı aşan kayıt -> `accepted_flagged`, ada bayt-eşit, İnci kırpılmış |
| SYN-C17 | Üç cihaz ayrışması -> her cihaz `current`'a karşı çözer; sonunda tek baş, kayıp yok (seçilmeyenler `conflict/`'ta) |
| SYN-C18 | Yedek listesi `SaveMeta` ile gelir; eski yedeğin geri yüklenmesi onu yeni baş yapar (`vv` tekdüze), diğer cihaz `pulled` ile çeker (sunucuda dosya değişmez, tel biçimi §3.4.1) |

**Özellik tabanlı:** rastgele {yerel değişiklik, it, çek, kopma, çöz} dizileri iki/üç sahte cihazda -> değişmezler: (a) hiçbir anlık görüntü sessizce kaybolmaz (her biri ya `current`'ın atasıdır ya `conflict/`'tadır ya yerel yedektedir), (b) `vv` tekdüze artar, (c) `current` her zaman geçerli kap.

**Playwright (1.0, sahte sunucu, `sync.cloud` test bayrağıyla):** çatışma ekranı 6 ekran boyutu x 5 dil paketi x %150 metin; metinsiz derlemede iki kart ayırt edilebiliyor ve seçim yapılabiliyor; "Gez" ziyaret modunu açıyor.

**Kabul ölçütleri (1.0, G10)**

1. ACC-C01–C02, SYN-C01–C02 yerel/null uygulamalarda; tüm ACC/SYN testleri sahte sunucuda yeşil.
2. 1.0 kayıtlarının her birinde `seq`, `vv`, `integrity` alanları dolu (kayıt doğrulayıcı).
3. Uygulama paketinde Firebase SDK'sı yok (paket taraması).
4. Ağ izlemesinde hesap/senkron kaynaklı istek 0.

**Kabul ölçütleri (1.5, G14)**

1. Tüm ACC/SYN testleri emülatörde ve hazırlık (staging) projesinde yeşil.
2. Güvenlik Kuralları testleri yeşil; kural kapsamı: her yol için en az bir ret ve bir izin testi.
3. Kapalı betada çevrimdışı dönem kayıtlarının >= %99,5'i `accepted`/`accepted_flagged`; `rejected_corrupt` örneklerinin her biri incelenmiş.
4. Veri kaybı raporu 0 (çatışma akışı dahil).
5. Maliyet bütçesi beta ölçümünde tutuyor.
6. Yedekten dönüş ve bölge kesintisi tatbikatı yapılmış (plan §13 madde 69).

---

## 7. Bağımlılıklar

| Doküman | İlişki |
|---|---|
| docs/39 | kayıt zarfı, anlık görüntü yazımı, yerel yedekler, geçişler |
| docs/41 | `.minik` kabı, içe aktarma doğrulayıcısı, OS yedeği ve `deviceId` kuralı, `RemoteContentService` |
| docs/42 | `integrity`, satın alma doğrulama, App Check, hız sınırları, tehdit modeli |
| docs/29 | arkadaş/ziyaret belgeleri, onay akışı, anlık görüntü yayını |
| docs/33 | onay kaydı, silme, ön denetim, kural testleri |
| docs/30 | plan yayın hattı |
| docs/24, docs/25 | kazanılabilir İnci toplamı, azami kazanç hızı (makullük sabitleri), cüzdan |
| docs/43 | `sync_*`, `account_*` olayları |
| docs/46 | DI kaydı, servis katmanı, özellik bayrakları altyapısı |
| docs/47 | `SaveMeta`, `ConflictInfo`, sunucu belge şemaları |
| docs/49 | sahte sunucu, arıza enjeksiyonu |

---

## 8. Yeni sabitler (öneri)

| Sabit | Değer | Not |
|---|---|---|
| Sürüm vektörü azami cihaz | 8 | — |
| Cihaz girişi budama | 180 gün | docs/33 saklama tablosuyla aynı |
| Senkron aralığı | 5 dk (bekleyen değişiklik varsa) | uzaktan ayarlanabilir `sync.intervalSec`; maliyet modeliyle doğrulanır |
| Açılış senkron zaman aşımı | 5 sn | oyun beklemez |
| Geri çekilme merdiveni | 5 sn, 15 sn, 1 dk, 5 dk, 30 dk; +-%20 | — |
| `error` göstergesi eşiği | 3 ardışık başarısızlık | — |
| Yükleme azami boyutu | 6 MB | kayıt boyutu bütçesiyle (docs/39) uzlaştırılır |
| `incoming` / `pending` temizliği | 24 saat | — |
| Sunucu geçmiş sürümü | 3 | plan §7.4 yerel sayıyla aynı |
| Çatışma kopyası | 30 gün | plan §7.5 |
| Çatışma hatırlatma | 3 oturumda bir | — |
| Onay bekleme (tetikleyici) | 60 sn sonra yeniden sorgu | — |
| Detay Puanı makullük toleransı | x 1,1 | ekonomi simülatörüyle doğrulanır |
| Sikke kazanç hızı toleransı | x 3 | ekonomi simülatörüyle doğrulanır |
| Beta kabul oranı hedefi | >= %99,5 | G14 |
| Uzaktan yapılandırma zaman aşımı | 5 sn | — |
| İdempotency kaydı | 24 saat | — |
| Veri indirme paketi ömrü | 7 gün | — |
| Hesap başına profil | 4 | docs/29 ile aynı |
| Maliyet hedefleri | §3.11 tablosu | sunucu maliyet modeliyle doğrulanır |
