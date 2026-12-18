# Backend data inventory (1.5 target)

> Single source of truth. A field not in this table is not collected. A new field requires: an ADR + a privacy policy update + re-consent if needed + a row in this table + an entry in the deletion list (`deletionManifest`). A collection that is not on the deletion list breaks the CI rules test (`docs/33` §3.12).
> For 1.0 on-device data, `docs/store/data-inventory.md` applies; in 1.0 no data leaves the device.

## Not collected (definitive)

Real name, date of birth, camera photos (only in-game screenshots go to the showcase, B5), audio, location, contacts, advertising ID, IP-based location, device fingerprint, free-text messages, browsing history, the child's email address.

## Write-access notation

S = server only (Cloud Functions, Admin SDK). O = owner (limited by rules). The "Client writes?" column must match the Security Rules exactly; `scripts/check-backend-security.mjs` checks the server-only paths.

## Firestore

| Path | Fields | Purpose | Retention | Client writes? | Deletion |
|---|---|---|---|---|---|
| `accounts/{uid}` | `profiles[]` (at most 4), `locale`, `policyVersion`, `createdAt`, `deletion{requestedAt, effectiveAt}` | Parent account, profile list | Until the account is deleted | S | Account deletion |
| `accounts/{uid}/consents/{playerId}` | `state`, `method`, `grantedAt`, `policyVersion`, `revokedAt` | Proof of legal consent | 3 years after account deletion (to be confirmed by a lawyer) | S | Automatic at end of period |
| `players/{playerId}` | `ownerUid`, `ageBand`, `createdAt`, `trust`, `flags{}` | Protection rules, trust score | Until the account is deleted | S | Profile/account deletion |
| `players/{playerId}/private/save` | `seq`, `checksum`, `storagePath`, `updatedAt`, `history[]` | Cloud save metadata | Until the account is deleted | S | Profile deletion |
| `players/{playerId}/private/wallet` | `pearls`, `entitlements[]`, `genesis{}` | Authoritative server entitlement record | Until the account is deleted | S | Profile deletion (proof of purchase is kept separately) |
| `players/{playerId}/devices/{deviceId}` | `platform`, `lastSeq`, `lastAckSeq`, `syncState`, `lastSyncAt` | Sync | An unused device is dropped after 180 days | O, only its own `lastSeq` | Profile deletion |
| `players/{playerId}/friends/{friendId}` | `friendId`, `since`, `state` | Visit permission | Immediately when the friendship ends | S | Immediate |
| `players/{playerId}/blocks/{otherId}` | `at` | Blocking | Until the profile is deleted | S | Profile deletion |
| `players/{playerId}/inbox/{reactionId}` | `stickerId`, `fromId`, `cell`, `state` | Sticker reaction | Until collected/expired, at most 180 days | O, only `state: collected` | Automatic |
| `profiles/{playerId}` | `nick{adjId,nounId}`, `emblem`, `snapshotVer`, `thumbPath` | Card shown to friends (nickname ID pair) | Until the profile is deleted | S | Profile deletion |
| `islands/{playerId}` | `snapshotVer`, `storagePath`, `visibility`, `status`, `contentVersion`, `publishedAt` | Publication metadata | 30 days after visibility is turned off | S | Profile deletion |
| `plans/{planId}` (`publishedBlueprints`) | `ownerId`, `name{}`, `nameStatus`, `storagePath`, `budget`, `status`, `audience`, `category` (closed set), `curated`, `kidSafe` (moderator only) | Published Blueprint, Discover | While published | S | Withdrawal, profile deletion |
| `showcaseEntries/{entryId}` | `ownerId`, `week`, `kind`, `planId?`, `storagePath?`, `bytes?`, `status`, `audience`, `ownerBand`, `curated?`, `kidSafe?`, `expireAt` (NO scores/rankings/votes) | Weekly theme showcase (B5) | End of week + 52 weeks (+ 7 days margin); TTL | S | Withdrawal, profile deletion, expiry |
| `showcaseEntries/{entryId}/stickers/{viewerId}` | `fromPlayerId`, `sticker`, `at` | Showcase reaction (preset sticker; one per entry, no count shown) | At most 180 days; TTL | S | Entry/profile deletion |
| `pairings/{pairingId}` | `tokenHash`, `expiresAt`, `state` | Side-by-side QR pairing | Minutes; dropped by TTL | S | TTL |
| `parentCodes/{codeHash}` | `playerId`, `expiresAt` | Friendship via parent code | Short-lived; TTL | S | TTL |
| `visits/{visitId}` | `visitorId`, `hostId`, `at` | Rate limiting, abuse | 30 days | S | TTL |
| `moderationQueue/{itemId}` | `kind`, `status`, `priority`, `enqueuedAt`, `ownerId`, `ownerAgeBand`, `priorSanctions`, `audience`, `text` (only during review), `filterFinding`, `reviewImagePaths[]`, `reportCount`, `reportCategories[]` | Human review queue | Decision + 90 days (`text` is deleted with the decision) | S | At end of period |
| `reports/{reportId}` | `itemId`, `reporterId`, `category`, `weight`, `createdAt` | Reports and threshold calculation | 1 year | S | At end of period |
| `decisions/{decisionId}` | `itemId`, `moderatorUid`, `decision`, `category`, `rule`, `at` | Immutable decision record | 1 year; statutory period for severe violations | S | At end of period |
| `sanctions/{playerId}` | `step`, `until`, `history[]` | Enforcement ladder (resets after 90 days) | 1 year after the step resets | S | Profile deletion |
| `appeals/{appealId}` | `itemId`, `ownerId`, `createdAt`, `cooldownUntil`, `firstReviewerUid`, `status` | Appeal | Decision + 1 year | S | At end of period |
| `auditLog/{id}` | `at`, `actorUid`, `action`, `itemId`, `targetUserId`, `rule` | Moderator action audit | 1 year | S (immutable) | At end of period |
| `purchases/{txId}` | `playerId`, `productId`, `store`, `verifiedAt`, `state` | Purchase verification, refunds | Statutory retention period (tax/accounting) | S | Anonymization: `playerId` is removed, the record stays |
| `entitlements/{playerId}/items/{productId}` | `grantedAt`, `source`, `txId` | Explicit product entitlement | Until the account is deleted | S | Profile deletion |
| `pearlLedger/{playerId}/entries/{entryId}` | `delta`, `reason`, `at`, `requestId`, `balanceAfter` | Pearl ledger (immutable) | Until the account is deleted; 1 more year anonymized for audit | S | Profile deletion + anonymization |
| `idempotency/{requestId}` | `resultSummary`, `expiresAt` | Duplicate-request protection | 24 hours; TTL | S | TTL |
| `rateLimits/{key}` | `count`, `windowStart` | Rate-limit counters | Window length + 1 day; TTL | S | TTL |
| `config/flags`, `config/minVersion`, `config/content` | flags, minimum version, content version | Remote configuration | Permanent | Console/deploy | - |

## Cloud Storage

| Path | Content | Purpose | Retention | Written by |
|---|---|---|---|---|
| `saves/{playerId}/incoming/{deviceId}-{seq}.minik` | Unvalidated upload | Sync | 24 hours | Owner (with a ticket) |
| `saves/{playerId}/current.minik` | Current full save | Cloud backup | Current version | S |
| `saves/{playerId}/history/{seq}.minik` | Previous versions | Rollback | Last 3 | S |
| `saves/{playerId}/conflict/{deviceId}-{seq}.minik` | Branch not chosen | Conflict resolution | 30 days | S |
| `snapshots/{playerId}/{snapshotVer}.minik`, `thumb-*.webp` | Approved island snapshot, thumbnail | Visits | Last approved + 1 previous; 30 days after visibility is turned off | S |
| `review/{playerId}/{snapshotVer}/{top,n,e,s,w}.webp` | Review images | Review | Decision + 90 days; readable only by `moderator` | S |
| `pending/{playerId}/plans/{uploadId}.minikplan` | Unvalidated Blueprint | Pre-screening | 24 hours | Owner |
| `plans/{planId}/plan.minikplan` | Approved Blueprint | Distribution | While published | S |
| `showcase-incoming/{playerId}/{entryId}.jpg` | Unvalidated showcase photo (≤ 192 KB, in-game capture) | Pre-screening | 24 hours | Owner |
| `showcase/{entryId}/photo.jpg` | Human-approved showcase photo (no metadata) | Showcase | End of week + 52 weeks | S |
| `exports/{uid}/{requestId}.zip` | Data download package | Right of access | 7 days | S |

## Firebase Auth

| Data | Purpose | Retention |
|---|---|---|
| Parent email, identity provider ID | Account, consent, notifications | Until the account is deleted |
| Custom claim `moderator` (moderator accounts only) | Access to the review tool | Removed when the role ends |

The child has no Auth record; the child profile lives under the parent account as a `playerId`.

## Product analytics

Aggregated event counts that are not linked to a person (`docs/43` §3.9). Retained for 14 months. Child profiles have no user-level events.

## Diagnostics (optional, with parental permission)

No raw crash data is collected. No diagnostics reach the server other than a file the parent exports manually.
