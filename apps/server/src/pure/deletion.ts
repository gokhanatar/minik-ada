/**
 * Deletion manifest (docs/33 s3.12): "the deletion step for every collection and Storage path is defined in the `deletionManifest`
 * list. If a new collection is added and not added to the list, the CI rules test breaks."
 * `test/deletion-manifest.test.ts` checks that every root collection in firestore.rules is present here.
 */

export type CollectionPolicy =
  /** Everything under `players/{pid}` (subcollections included). */
  | { kind: "player-tree" }
  /** Document ID in the root collection is the playerId. */
  | { kind: "doc-by-player" }
  /** Documents whose field value is the playerId (there may be several fields). */
  | { kind: "by-field"; fields: readonly string[] }
  /** In account scope (the `accounts/{uid}` tree). */
  | { kind: "account-tree" }
  /** Legal/safety retention: not deleted; identity fields are deleted or the cleanup job removes it at the end of the period. */
  | { kind: "retained"; reason: string }
  /** Contains no personal data (a technical document with TTL or general configuration). */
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
  /** Showcase item (including the reaction subcollection `stickers`); stickers left on someone else's item are deleted in `purgePlayer`. */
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

/** Storage prefixes per player; blueprint files are deleted separately via the blueprint document. */
export function playerBlobPrefixes(playerId: string): string[] {
  return [`saves/${playerId}/`, `snapshots/${playerId}/`, `review/${playerId}/`, `plans-incoming/${playerId}/`, `showcase-incoming/${playerId}/`];
}

export function accountBlobPrefixes(uid: string): string[] {
  return [`exports/${uid}/`];
}
