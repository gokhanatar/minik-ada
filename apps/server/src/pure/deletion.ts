/**
 * Silme bildirimi (docs/33 s3.12): "her koleksiyon ve Storage yolu icin silme adimi `deletionManifest`
 * listesinde tanimlidir. Yeni koleksiyon eklendiginde listeye eklenmezse CI kural testi kirilir."
 * `test/deletion-manifest.test.ts` firestore.rules icindeki her kok koleksiyonun burada bulundugunu denetler.
 */

export type CollectionPolicy =
  /** `players/{pid}` altindaki her sey (alt koleksiyonlar dahil). */
  | { kind: "player-tree" }
  /** Kok koleksiyonda belge kimligi playerId. */
  | { kind: "doc-by-player" }
  /** Belgeler alan degeri playerId olanlar (birden cok alan olabilir). */
  | { kind: "by-field"; fields: readonly string[] }
  /** Hesap kapsaminda (`accounts/{uid}` agaci). */
  | { kind: "account-tree" }
  /** Yasal/guvenlik saklama: silinmez, kimlik alanlari silinir veya sure sonunda temizlik isi kaldirir. */
  | { kind: "retained"; reason: string }
  /** Kisi verisi icermez (TTL'li teknik belge veya genel yapilandirma). */
  | { kind: "exempt"; reason: string };

export const COLLECTION_POLICY: Readonly<Record<string, CollectionPolicy>> = {
  accounts: { kind: "account-tree" },
  players: { kind: "player-tree" },
  profiles: { kind: "doc-by-player" },
  islands: { kind: "doc-by-player" },
  entitlements: { kind: "doc-by-player" },
  pearlLedger: { kind: "doc-by-player" },
  friendRequests: { kind: "by-field", fields: ["fromPlayerId", "toPlayerId"] },
  pairings: { kind: "by-field", fields: ["hostPlayerId", "guestPlayerId"] },
  parentCodes: { kind: "by-field", fields: ["playerId"] },
  reactions: { kind: "by-field", fields: ["fromPlayerId", "toPlayerId"] },
  visits: { kind: "by-field", fields: ["visitorId", "hostId"] },
  publishedBlueprints: { kind: "by-field", fields: ["ownerId"] },
  /** Vitrin ogesi (tepki alt koleksiyonu `stickers` dahil); baskasinin ogesine biraktigi cikartmalar `purgePlayer` icinde silinir. */
  showcaseEntries: { kind: "by-field", fields: ["ownerId"] },
  reports: { kind: "retained", reason: "guvenlik: 1 yil (docs/33 s4), temizlik isi kaldirir" },
  moderationQueue: { kind: "retained", reason: "karar kaydi; icerik kimligi anonimlesir" },
  moderationDecisions: { kind: "retained", reason: "degistirilemez karar kaydi (docs/33 s3.7)" },
  appeals: { kind: "retained", reason: "itiraz kaydi; sahip kimligi silinirken anonimlesir, 1 yil" },
  auditLog: { kind: "retained", reason: "moderator islem gunlugu; kisi verisi icermez (degistirilemez)" },
  purchases: { kind: "retained", reason: "yasal saklama; playerId silinirken bos birakilir" },
  deletionRequests: { kind: "retained", reason: "silme kaniti; tamamlandiktan 90 gun sonra temizlik isi kaldirir" },
  idempotency: { kind: "exempt", reason: "24 saat TTL, sonuc ozeti" },
  rateLimits: { kind: "exempt", reason: "1 gun TTL, sayac" },
  config: { kind: "exempt", reason: "uzaktan yapilandirma, kisi verisi yok" },
};

/** Oyuncu basina Storage onekleri; plan dosyalari plan belgesi uzerinden ayrica silinir. */
export function playerBlobPrefixes(playerId: string): string[] {
  return [`saves/${playerId}/`, `snapshots/${playerId}/`, `review/${playerId}/`, `plans-incoming/${playerId}/`, `showcase-incoming/${playerId}/`];
}

export function accountBlobPrefixes(uid: string): string[] {
  return [`exports/${uid}/`];
}
