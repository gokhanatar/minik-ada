# Arka uç veri envanteri (1.5 hedefi)

> Tek kaynak. Bu tabloda olmayan alan toplanmaz. Yeni alan: ADR + gizlilik politikası güncellemesi + gerekirse yeniden onay + bu tabloya satır + silme listesine (`deletionManifest`) ekleme. Silme listesine eklenmeyen koleksiyon CI kural testini kırar (`docs/33` §3.12).
> 1.0 cihaz içi veriler için `docs/store/veri-envanteri.md` geçerlidir; 1.0'da cihazdan dışarı veri çıkmaz.

## Toplanmayanlar (kesin)

Gerçek ad, doğum tarihi, kamera fotoğrafı (yalnız oyun içi ekran çekimi vitrine gider, B5), ses, konum, rehber, reklam kimliği, IP'ye dayalı konum, cihaz parmak izi, serbest metin mesaj, tarama geçmişi, çocuğun e-postası.

## Yazma yetkisi gösterimi

S = yalnızca sunucu (Cloud Functions, Admin SDK). O = sahibi (kurallarla sınırlı). Kolon "İstemci yazar mı" Güvenlik Kuralları ile birebir aynı olmalıdır; `scripts/check-backend-security.mjs` sunucu-yalnız yolları denetler.

## Firestore

| Yol | Alanlar | Amaç | Saklama | İstemci yazar mı | Silme |
|---|---|---|---|---|---|
| `accounts/{uid}` | `profiles[]` (en çok 4), `locale`, `policyVersion`, `createdAt`, `deletion{requestedAt, effectiveAt}` | Ebeveyn hesabı, profil listesi | Hesap silinene kadar | S | Hesap silme |
| `accounts/{uid}/consents/{playerId}` | `state`, `method`, `grantedAt`, `policyVersion`, `revokedAt` | Yasal onay kanıtı | Hesap silindikten sonra 3 yıl (hukukçu doğrular) | S | Süre sonunda otomatik |
| `players/{playerId}` | `ownerUid`, `ageBand`, `createdAt`, `trust`, `flags{}` | Koruma kuralları, güven puanı | Hesap silinene kadar | S | Profil/hesap silme |
| `players/{playerId}/private/save` | `seq`, `checksum`, `storagePath`, `updatedAt`, `history[]` | Bulut kayıt üst verisi | Hesap silinene kadar | S | Profil silme |
| `players/{playerId}/private/wallet` | `pearls`, `entitlements[]`, `genesis{}` | Sunucu yetki asıl kaydı | Hesap silinene kadar | S | Profil silme (satın alma kanıtı ayrı tutulur) |
| `players/{playerId}/devices/{deviceId}` | `platform`, `lastSeq`, `lastAckSeq`, `syncState`, `lastSyncAt` | Senkron | Kullanılmayan cihaz 180 günde düşer | O yalnız kendi `lastSeq` | Profil silme |
| `players/{playerId}/friends/{friendId}` | `friendId`, `since`, `state` | Ziyaret izni | Arkadaşlık bitince anında | S | Anında |
| `players/{playerId}/blocks/{otherId}` | `at` | Engelleme | Profil silinene kadar | S | Profil silme |
| `players/{playerId}/inbox/{reactionId}` | `stickerId`, `fromId`, `cell`, `state` | Çıkartma tepkisi | Toplanana/düşene kadar, en çok 180 gün | O yalnız `state: collected` | Otomatik |
| `profiles/{playerId}` | `nick{adjId,nounId}`, `emblem`, `snapshotVer`, `thumbPath` | Arkadaşa görünen kart (takma ad kimlik çifti) | Profil silinene kadar | S | Profil silme |
| `islands/{playerId}` | `snapshotVer`, `storagePath`, `visibility`, `status`, `contentVersion`, `publishedAt` | Yayın üst verisi | Görünürlük kapanınca 30 gün | S | Profil silme |
| `plans/{planId}` (`publishedBlueprints`) | `ownerId`, `name{}`, `nameStatus`, `storagePath`, `budget`, `status`, `audience`, `category` (kapalı küme), `curated`, `kidSafe` (yalnız moderatör) | Yayınlanan plan, Keşfet | Yayın süresince | S | Geri çekme, profil silme |
| `showcaseEntries/{entryId}` | `ownerId`, `week`, `kind`, `planId?`, `storagePath?`, `bytes?`, `status`, `audience`, `ownerBand`, `curated?`, `kidSafe?`, `expireAt` (puan/sıralama/oy YOK) | Haftalık tema vitrini (B5) | Hafta sonu + 52 hafta (+ 7 gün pay); TTL | S | Geri çekme, profil silme, süre sonu |
| `showcaseEntries/{entryId}/stickers/{viewerId}` | `fromPlayerId`, `sticker`, `at` | Vitrin tepkisi (hazır çıkartma; öğe başına tek, sayı gösterilmez) | En çok 180 gün; TTL | S | Öğe/profil silme |
| `pairings/{pairingId}` | `tokenHash`, `expiresAt`, `state` | Yan yana QR eşleşme | Dakikalar; TTL ile düşer | S | TTL |
| `parentCodes/{codeHash}` | `playerId`, `expiresAt` | Ebeveyn kodu ile arkadaşlık | Kısa ömürlü; TTL | S | TTL |
| `visits/{visitId}` | `visitorId`, `hostId`, `at` | Hız sınırı, kötüye kullanım | 30 gün | S | TTL |
| `moderationQueue/{itemId}` | `kind`, `status`, `priority`, `enqueuedAt`, `ownerId`, `ownerAgeBand`, `priorSanctions`, `audience`, `text` (yalnız inceleme süresince), `filterFinding`, `reviewImagePaths[]`, `reportCount`, `reportCategories[]` | İnsan inceleme kuyruğu | Karar + 90 gün (`text` kararla silinir) | S | Süre sonunda |
| `reports/{reportId}` | `itemId`, `reporterId`, `category`, `weight`, `createdAt` | Şikâyet ve eşik hesabı | 1 yıl | S | Süre sonunda |
| `decisions/{decisionId}` | `itemId`, `moderatorUid`, `decision`, `category`, `rule`, `at` | Değiştirilemez karar kaydı | 1 yıl; ağır ihlalde yasal süre | S | Süre sonunda |
| `sanctions/{playerId}` | `step`, `until`, `history[]` | Yaptırım merdiveni (90 günde sıfırlanır) | Basamak sıfırlanınca 1 yıl | S | Profil silme |
| `appeals/{appealId}` | `itemId`, `ownerId`, `createdAt`, `cooldownUntil`, `firstReviewerUid`, `status` | İtiraz | Karar + 1 yıl | S | Süre sonunda |
| `auditLog/{id}` | `at`, `actorUid`, `action`, `itemId`, `targetUserId`, `rule` | Moderatör eylem denetimi | 1 yıl | S (değiştirilemez) | Süre sonunda |
| `purchases/{txId}` | `playerId`, `productId`, `store`, `verifiedAt`, `state` | Satın alma doğrulama, iade | Yasal saklama süresi (vergi/muhasebe) | S | Anonimleştirme: `playerId` silinir, kayıt kalır |
| `entitlements/{playerId}/items/{productId}` | `grantedAt`, `source`, `txId` | Açık ürün yetkisi | Hesap silinene kadar | S | Profil silme |
| `pearlLedger/{playerId}/entries/{entryId}` | `delta`, `reason`, `at`, `requestId`, `balanceAfter` | İnci defteri (değiştirilemez) | Hesap silinene kadar; denetim için 1 yıl daha anonim | S | Profil silme + anonimleştirme |
| `idempotency/{requestId}` | `resultSummary`, `expiresAt` | Çift istek koruması | 24 saat; TTL | S | TTL |
| `rateLimits/{key}` | `count`, `windowStart` | Hız sınırı sayaçları | Pencere süresi + 1 gün; TTL | S | TTL |
| `config/flags`, `config/minVersion`, `config/content` | bayraklar, asgari sürüm, içerik sürümü | Uzaktan yapılandırma | Sürekli | Konsol/dağıtım | - |

## Cloud Storage

| Yol | İçerik | Amaç | Saklama | Yazan |
|---|---|---|---|---|
| `saves/{playerId}/incoming/{deviceId}-{seq}.minik` | Doğrulanmamış yükleme | Senkron | 24 saat | Sahibi (bilet ile) |
| `saves/{playerId}/current.minik` | Güncel tam kayıt | Bulut yedek | Güncel sürüm | S |
| `saves/{playerId}/history/{seq}.minik` | Önceki sürümler | Geri dönüş | Son 3 | S |
| `saves/{playerId}/conflict/{deviceId}-{seq}.minik` | Seçilmeyen dal | Çatışma çözümü | 30 gün | S |
| `snapshots/{playerId}/{snapshotVer}.minik`, `thumb-*.webp` | Onaylı ada görüntüsü, küçük resim | Ziyaret | Son onaylı + 1 önceki; görünürlük kapanınca 30 gün | S |
| `review/{playerId}/{snapshotVer}/{top,n,e,s,w}.webp` | Denetim görselleri | İnceleme | Karar + 90 gün; yalnız `moderator` okur | S |
| `pending/{playerId}/plans/{uploadId}.minikplan` | Doğrulanmamış plan | Ön denetim | 24 saat | Sahibi |
| `plans/{planId}/plan.minikplan` | Onaylı plan | Dağıtım | Yayın süresince | S |
| `showcase-incoming/{playerId}/{entryId}.jpg` | Doğrulanmamış vitrin fotoğrafı (≤ 192 KB, oyun içi çekim) | Ön denetim | 24 saat | Sahibi |
| `showcase/{entryId}/photo.jpg` | İnsan onaylı vitrin fotoğrafı (üst veri yok) | Vitrin | Hafta sonu + 52 hafta | S |
| `exports/{uid}/{requestId}.zip` | Veri indirme paketi | Erişim hakkı | 7 gün | S |

## Firebase Auth

| Veri | Amaç | Saklama |
|---|---|---|
| Ebeveyn e-postası, kimlik sağlayıcı kimliği | Hesap, onay, bildirim | Hesap silinene kadar |
| Özel talep `moderator` (yalnızca moderatör hesaplarında) | İnceleme aracı erişimi | Görev bitince kaldırılır |

Çocuğun Auth kaydı yoktur; çocuk profili ebeveyn hesabının altında `playerId` ile yaşar.

## Ürün analitiği

Toplulaştırılmış, kişiye bağlanmayan olay sayıları (`docs/43` §3.9). Saklama 14 ay. Çocuk profillerinde kullanıcı düzeyinde olay yoktur.

## Tanılama (isteğe bağlı, ebeveyn izni)

Ham çökme verisi toplanmaz. Ebeveynin elle dışa aktardığı dosya dışında sunucuya tanılama gitmez.
