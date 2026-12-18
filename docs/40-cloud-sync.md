# 40 — Cloud Sync and Accounts

> Scope: **1.0** = no cloud. Only: the `AccountService` and `SyncService` interfaces, `LocalAccountService` / `NullSyncService`, sync fields in the save file (`deviceId`, `seq`, version vector, `integrity`), a fake (in-memory) server and contract tests, and the server schema draft in this file. **Online (1.5)** = Firebase (Auth, Firestore, Cloud Storage, Cloud Functions, App Check, Hosting/CDN): account linking, cloud saves, sync protocol, conflict screen, acceptance of saves from offline periods, remote configuration. **2.0** = journal (op-log) based delta sync (note only).

---

## 1. Purpose and principles

1. **The local save is primary.** The cloud is a backup of the local save and a carrier between devices. The game never waits to reach the cloud (docs/41).
2. **Never overwrite silently.** If two devices have diverged, there is no automatic merge; the player sees two cards and chooses; the unchosen one is kept for 30 days.
3. **An island is never rejected.** A save coming from an offline period goes through a sanity check; if it is found suspicious, only server-authoritative fields (Pearls) are trimmed. The island the player built is accepted.
4. **One file + small metadata.** Island state is not squeezed into a Firestore document; the binary file lives in Cloud Storage, and the small queryable metadata lives in Firestore (plan §7.10).
5. **Do not trust the client.** Promotion of a save to the "current" version, Pearls, entitlements, friendships and publishing are written only by Cloud Functions.
6. **The same validator everywhere.** The container, schema, budget and sanity validators are pure `core` code; the same code runs on the client, on the fake server and in Cloud Functions.
7. **No data without consent.** No player data is written to the server unless `ConsentRecord.state == granted` and the relevant feature toggle is on (docs/33 §3.9).
8. **A hard line.** In 1.0, the Firebase project, Functions, the Auth flow and Security Rules are **not written** (plan §7.10 "out of scope"). Sections §3.7–§3.12 of this file are the target design.

---

## 2. Decisions

| Decision | Consequence in this file |
|---|---|
| K0 | 1.0: no account screen, no cloud. `SyncService = NullSyncService`. |
| K9 | The command log is part of the local save. The 1.5 transfer unit is **the full snapshot**; journal-based delta upload is a 2.0 improvement (see the note in §3.4). |
| K11 | In 1.5, Pearls, entitlements, event reward delivery and published UGC are server-authoritative. |
| K12 | Backend: Firebase. No third-party SDKs in 1.0; the Firebase SDKs are added to the 1.5 build. |
| K14 | The account belongs to the parent (1.5); an age band is stored only when an account is linked, no date of birth is stored. In 1.0 no age is asked; everyone is protected as if they were a child. |
| Plan §7.4 | Save envelope: `{saveVersion, contentVersion, createdAt, deviceId, seq, checksum, payload}`. |
| Plan §7.5 | `(deviceId, seq)` + version vector; two cards on conflict; the unchosen one kept in backup for 30 days; server-authoritative fields ignore client values; guest -> parent account; account deletion with a 30-day undo. |
| Plan §7.10 | Made concrete line by line in §3.1 of this file. |
| Plan §11.1 G14 | "Contract tests green against the real backend; saves from offline periods upgrade without problems." |

---

## 3. Rules and flows

### 3.1 Counterpart in this file of the plan §7.10 preparation table

| Preparation | Done in 1.0 (concrete) | To be done in 1.5 |
|---|---|---|
| Service interfaces | `packages/services/account.ts`, `sync.ts`: interface + `LocalAccountService`, `NullSyncService`; DI registration `services.register("sync", NullSyncService)` | `FirebaseAccountService`, `FirebaseSyncService` are written; only the DI registration changes |
| Identity | at first launch, `playerId` (UUID v4) is written to the save and `deviceId` (UUID v4) to the non-backed-up device store (docs/41 §3.8) | anonymous Auth -> linking to a parent account; `playerId` is kept |
| Save format | on every snapshot `seq` increments, `vv[deviceId] = seq` is written, `integrity` is computed (docs/42 §3.6) | the same file is uploaded |
| Snapshot | `snapshot` and `private` sections are separate in the `.minik` container (docs/41 §4.2) | the `snapshot` section goes to the visit path, the full file to the `saves/` path |
| Wallet | Pearls and entitlements in the `core/wallet` module; the only write path is the `wallet.*` commands; a separate subtree in the save | `wallet` is converted to a server-authoritative implementation |
| Feature flags | `flags.json` (local) + build-time flags; key names in §3.10 | `config/flags` feeds the same keys |
| UI | the conflict screen component is **written** and tested in Playwright against the fake server; flag `sync.cloud` off | the flag is turned on |
| Tests | `packages/testkit/fake-server`: in-memory Firestore/Storage/Functions mock; `SYN-Cxx`, `ACC-Cxx` contract tests green | the same tests on the Firebase emulator and the real project |
| Documentation | this file + `docs/kararlar/ADR-sunucu-semasi.md` | implemented |

### 3.2 Identity and accounts

**Identifiers**

| Identifier | Generation | Stored in | Does it change |
|---|---|---|---|
| `playerId` | first launch, UUID v4 | save file | only when the server re-keys on a collision (below) or on "Verilerimi sil" ("Delete my data") |
| `deviceId` | first launch, UUID v4 | non-backed-up device store | a new one is generated on a device change / restore from OS backup |
| `uid` (1.5) | Firebase Auth | Auth | parent account |
| `installSalt` | first launch | non-backed-up device store | together with `deviceId` |

**`AccountService` interface**

```
interface AccountService {
  capabilities(): { linking: boolean, multiProfile: boolean, remoteDeletion: boolean, dataExport: "local" | "remote" }
  getLocalIdentity(): { playerId: PlayerId, deviceId: DeviceId }      // synchronous; always works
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

**`LocalAccountService` behavior (1.0)**

| Method | Behavior |
|---|---|
| `capabilities()` | `{linking:false, multiProfile:false, remoteDeletion:false, dataExport:"local"}` |
| `getLocalIdentity`, `getState` | the identifiers; `"local_only"` |
| `linkWithParent`, `signOut`, `switchProfile`, `requestConsent`, `revokeConsent`, `cancelDeletion` | `{ok:false, error:{code:"unavailable"}}`, immediately |
| `listProfiles` | a single local profile card |
| `getConsent` | `{ok:true, value:{state:"none", ...}}` |
| `requestDeletion("profile", *)` | triggers the local "Verilerimi sil" ("Delete my data") flow (docs/33 §3.12) |
| `requestDeletion("account", *)` | `unavailable` |
| `requestDataExport` | triggers the `.minik` export flow (docs/41 §3.4) |

**Account linking flow (1.5 target)** — the technical counterpart of docs/29 §3.6 step 4:

1. The app does not use Auth until the first online toggle is turned on (no identity is created without consent).
2. Once the parent gate + notice + VPC (verifiable parental consent) are complete: the parent signs in with an identity provider -> `uid`.
3. The `accountLink` Function: takes `{requestId, playerId, deviceId, saveMeta?, profile?}` and returns `LinkOutcome` (wire format §3.4.1). `profile` (`ageBand`, `nick{adjId,nounId}`, `emblem`) is needed only when a new `players/{playerId}` document is being written (no save, or an identity collision); if missing, `profile_required`.
   - `players/{playerId}` does not exist -> creates it (`ownerUid = uid`), `rekeyed: false`.
   - exists and `ownerUid == uid` -> same profile, second device; `hadCloudSave: true`.
   - exists and `ownerUid != uid` -> **identity collision**: the server generates a new `playerId` and returns `rekeyed: true`.
4. If `rekeyed`, the client changes the `playerId` in the save with the `account.rekey` command (the island and progress stay exactly as they are).
5. If `hadCloudSave`, the §3.4 sync decision runs (in most cases the conflict screen).
6. Otherwise, §3.6 "acceptance of an offline-period save" runs.

Source of identity collisions: "restoring" someone else's island via a `.minik` file (docs/41 §3.5). This is not forbidden; the server only separates the identities.

When the account prompt appears: at the earliest after the first Creation, only in the Parent area, framed as "keep your island safe" (plan §7.5). No account prompt appears in the child's HUD.

### 3.3 The `SyncService` interface

```
interface SyncService {
  capabilities(): { cloudSave: boolean }
  getState(): SyncState             // "disabled" | "idle" | "pending" | "syncing" | "conflict" | "error"
  notifyLocalSnapshot(meta: SaveMeta): void        // the save system calls this after every snapshot; never throws, never waits
  syncNow(reason: "launch" | "background" | "interval" | "milestone" | "manual"): Promise<Result<SyncOutcome>>
  getConflict(): ConflictInfo | null
  previewRemote(): Promise<Result<IslandSnapshotHandle>>     // tour the remote version in a conflict in visit mode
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

**`NullSyncService` behavior (1.0)**

| Method | Behavior |
|---|---|
| `capabilities()` | `{cloudSave:false}` |
| `getState()` | `"disabled"` |
| `notifyLocalSnapshot` | does nothing; no I/O |
| `syncNow` | `{ok:true, value:{status:"disabled"}}` (a state, not an error, so lifecycle code does not enter an error branch); within 50 ms; no network |
| `getConflict` | `null` |
| `previewRemote`, `resolveConflict`, `restoreCloudBackup` | `{ok:false, error:{code:"unavailable"}}` |
| `listCloudBackups` | `{ok:true, value:[]}` |
| `deferConflict` | does nothing |

The save system (docs/39) does not know which implementation `SyncService` is: on every snapshot it writes the `seq`/`vv`/`integrity` fields and calls `notifyLocalSnapshot`. This way, saves on 1.0 devices are born ready for 1.5.

### 3.4 Sync protocol (1.5 target)

**Version vector**

- `vv`: `deviceId -> the highest seq value of that device applied to this save`.
- When a device writes a snapshot: `seq += 1`, `vv[deviceId] = seq`.
- Comparison `cmp(a, b)`:

| Result | Condition | Meaning |
|---|---|---|
| `equal` | all entries equal | up to date |
| `ahead` | for every `d`, `a[d] >= b[d]` and at least one is greater | a is a descendant of b |
| `behind` | the reverse | b is a descendant of a |
| `concurrent` | neither | divergence |

- Vector size: at most 8 devices; the entry of a device that has not synced for 180 days is pruned on the server (if a pruned device comes back, it counts as `concurrent` -> conflict screen; no data loss).

**Decision table** (`cmp(local.vv, server.vv)`)

| Result | Action |
|---|---|
| no save on the server | initial upload (§3.6) |
| `equal` | `up_to_date` |
| `ahead` | **push** |
| `behind` | **pull**: the local save is an ancestor of the server's; there is no local progress to lose |
| `concurrent` | **conflict** (§3.5) |

**Push steps**

| # | Who | Step |
|---|---|---|
| 1 | client | `syncBegin({requestId, meta})` callable Function |
| 2 | server | consent + App Check + rate limit; `cmp` decision; if `ahead`, an upload ticket: path `saves/{playerId}/incoming/{deviceId}-{seq}.minik`, expected `checksum`, maximum size |
| 3 | client | sends the file with a resumable upload |
| 4 | server (Storage trigger `onSaveUploaded`) | checksum -> container -> schema -> sanity (§3.6) -> `cmp` again **inside a transaction** against `players/{playerId}/private/save` (another device may have pushed in between) |
| 5 | server | still `ahead`: promote to `current.minik`, previous `current` -> `history/{seq}.minik` (last 3), the `save` metadata is updated, `devices/{deviceId}.lastAckSeq = seq` |
| 5' | server | now `concurrent`: the file is moved under `conflict/`, `devices/{deviceId}.syncState = "conflict"` |
| 6 | client | listens to the `devices/{deviceId}` document; `lastAckSeq >= seq` -> `pushed` |
| 7 | server | if visibility is `friends`/`public`, the snapshot publishing pipeline is triggered (docs/29 §3.9, docs/33 §3.4) |

**Pull steps**

1. `syncBegin` -> `behind` + download path.
2. The client downloads the file to a temporary area; runs it through the same import validator as docs/41 §3.6.
3. An automatic backup of the local save is taken (docs/39).
4. Atomic replacement; `vv = elementwiseMax(local.vv, server.vv)`; the local `seq` continues from its own counter.
5. If the game is open: at the next natural pause (panel closing, leaving the editor) the island is refreshed with a soft transition; the island is never replaced in the middle of editing. A calm "your island was updated" pictogram in the HUD.

**Triggers**

| Trigger | Condition |
|---|---|
| Launch | always (5 s timeout; the game does not wait) |
| Going to the background | after the snapshot is written |
| Interval | every 5 minutes if there are pending changes |
| Milestone | AS increase, parcel unlock, Creation "Finish", purchase |
| Manual | Parent area -> "Şimdi yedekle" ("Back up now") |

One sync at a time; a new one is queued and merged with the latest state (only the newest snapshot is pushed).

**Retry:** exponential backoff 5 s -> 15 s -> 1 min -> 5 min -> 30 min (cap), +-20% jitter; reset on success. No attempt is made without a network; one attempt is made when the connection returns.

**Network type:** because the file is small (see §8) it also works on cellular; the Parent area has a "yalnızca Wi-Fi" ("Wi-Fi only") toggle (default off).

**Status indicator** (plan §13 item 41, a calm indicator):

| `SyncState` | HUD | Parent area |
|---|---|---|
| `disabled`, `idle` | nothing | "Bulut yedek: kapalı / güncel" ("Cloud backup: off / up to date") |
| `pending`, `syncing` | nothing (does not draw attention) | "bekliyor / gönderiliyor" ("waiting / sending") |
| `error` (3 consecutive failures) | small cloud + dot pictogram | reason + "try again" |
| `conflict` | conflict card at a natural pause | "iki farklı ada var" ("there are two different islands") |

**Note (journal-based delta):** K9 makes the command log usable for sync as well. In 1.5 it is deliberately not used: command replay on the server adds cost and error surface; the full file is already small. If the file size or egress traffic exceeds the budget, a "journal tail since the last acknowledged `seq`" upload is added in 2.0; the envelope and `vv` are compatible with this.

#### 3.4.1 Wire contract (callable payload formats)

Single source `packages/schema/src/sync-wire.ts` (Zod): the client (`packages/services-firebase`), the server (`apps/server`) and the fake server (`packages/testkit/fake-server`) use the same schemas; payload parsing is done on both ends, and a request/response that does not fit the schema is an error (no silent default). `SaveMeta` is the same type as in §3.3. In all requests `requestId` (8–64, `[A-Za-z0-9_-]`) is the idempotency key; the player identity (`playerId`) is not in the request but in the `pid` claim of the session (`syncBegin.meta.playerId` must equal it).

| Call | Request | Response |
|---|---|---|
| `syncBegin` | `{requestId, meta: SaveMeta, appContentVersion, platform?}` | `{decision, ticket, downloadPath, server}` |
| `syncResolve` | `{requestId, deviceId, seq, choice: "server" \| "local"}` | `{seq}` |
| `backupList` | `{}` | `{items: [{id, meta: SaveMeta}]}` |
| `backupRestore` | `{id}` | `{path}` |
| `accountLink` | `{requestId, playerId, deviceId, saveMeta?, profile?}` | `{playerId, rekeyed, hadCloudSave}` |

- **`decision`** names are the `cmp` results of the §3.4 decision table: `first` (no save on the server), `equal`, `ahead`, `behind`, `concurrent`; plus `deferred` (the save on the server is at a newer `contentVersion`/`saveVersion`, §5: neither push nor pull).
- **`ticket`** = upload ticket `{uploadPath, checksum, maxBytes}` (step 2): given for `first`, `ahead` and `concurrent`; `uploadPath = saves/{playerId}/incoming/{deviceId}-{seq}.minik`, `checksum` is the `meta.checksum` reported by the client and the upload is verified against it (on mismatch `checksum_mismatch`, `current` is not affected). `null` for the other decisions.
- **`downloadPath`**: for `behind` and `concurrent`, the path of the `current` file on the server; `server`: the current `SaveMeta` on the server (conflict card §3.5), `null` if there is no save.
- **For `concurrent` the local branch is uploaded too**: the server validates the file and moves it under `conflict/{deviceId}-{seq}.minik`, writes `devices/{deviceId}.syncState = "conflict"` (step 5'). This way, whichever choice is made, the unchosen branch stays on the server for 30 days (§3.5 rule 2).
- **`syncResolve.choice`** is in server terms: `server` = the remote branch stays ("remote" in the UI), `local` = the uploaded local branch becomes head. `seq` = the `seq` of the uploaded local branch. `local`: the file in `conflict/` becomes `current`, the old `current` is moved under `conflict/{oldDeviceId}-{oldSeq}.minik`, `vv` becomes the element-wise maximum. `server`: the `conflict/` file is not deleted (cleaned up after 30 days). No branch is deleted under any choice.
- **Backups** = `history/` (last 3) + `conflict/` (30 days). `id` is opaque: `history/{seq}` or `conflict/{deviceId}-{seq}`; `meta` is derived from the file. **`backupRestore` does not change any file on the server**, it only gives the download path; the client downloads the file, runs it through the §3.4 pull validator, takes a local backup and pushes the result as the new head (`seq` increments). This way `vv` stays monotonic (§6 invariants) and the other devices pull through the normal `behind` path.
- **`platform`** (`ios|android|web`, default `web`) is only for `devices/{deviceId}.platform`. The server also writes the last ticket (`ticketSeq`, `ticketChecksum`) to the device document; the upload is verified against these.

### 3.5 Conflict screen

When: when `concurrent` is detected, **at the next natural pause**. If the player is building at that moment, they are not interrupted. Until the screen is shown, the game continues locally and sync pauses.

**Layout** (portrait phone): at the top an "İki farklı ada var" ("There are two different islands") pictogram (two islands, a question mark in the middle); below it two cards stacked vertically; side by side on tablets.

| Card element | Source | Text-free equivalent |
|---|---|---|
| Thumbnail | `thumb` in the container header | — |
| Device | "bu cihaz" ("this device") / "diğer cihaz" ("other device") | phone pictogram: filled / outline |
| Island Level | `as` | AS badge |
| Play time | `playTimeSec` | not a filling hourglass (K15): a filling path bar |
| Object count | `objectCount` | small/medium/large island silhouette |
| Last change | `lastChangeAt` | small sun mark on the "newer" card |
| Recent activity | the last 3 notable commands from the journal | 3 object icons (last building placed, last Creation, last parcel unlocked) |
| "Gez" ("Tour") | `previewRemote` / local | eye pictogram; opens in read-only visit mode (docs/29 §3.3) |
| "Bunu kullan" ("Use this") | `resolveConflict` | confirm button |

Bottom row: "Sonra karar ver" ("Decide later") (`deferConflict`): the game continues locally, sync stops, and the question is asked again at a natural pause once every 3 sessions.

**Rules**

1. No card is preselected; there is no "recommended" badge (risk of misleading). There are only objective indicators.
2. (For the backup screen see "Cloud backups screen" below.) The choice does **not require** the parent gate (the child must be able to pick a card) but it can be undone: the unchosen version is kept both on the server (`conflict/`, 30 days) and locally (a "conflict backup", which does not count as a backup slot); it is restored from Parent area -> Backups.
3. After the choice: the chosen branch becomes the new head; `vv = elementwiseMax(both vv)`; this device's `seq` increments by 1; the result is pushed immediately.
4. Server-authoritative fields (Pearls, entitlements) are not affected by the choice; they are the same on both cards and are not shown on the card.
5. If the app closes at the moment of the choice: the choice command is atomic; it has either been applied or not; the conflict state is re-evaluated at launch.
6. Three-way conflict (three devices): the server always keeps a single `current`; each device resolves its own conflict against `current`. There are never more than two cards on the screen at once.
7. The album, the diagnostics log and the analytics buffer are not part of sync; they are not affected by conflicts.

### 3.6 Acceptance of saves from offline periods

The first upload when a 1.0–1.x player turns on cloud saves in 1.5. Plausibility validator `core/validators/plausibility` (pure; reads the economy constants from the content version).

**Checks**

| # | Check | On violation |
|---|---|---|
| 1 | Container, checksum, schema valid | `rejected_corrupt`: the upload is rejected; the local save is not touched; the player continues locally; diagnostics |
| 2 | `integrity` MAC verifies | `trust = "unverified"` (not a rejection; docs/42 §3.6) |
| 3 | AS <= the cap of the content version; CP total consistent with AS | `flag: progress_implausible` |
| 4 | Parcel count <= cap and consistent with the AS thresholds | flag |
| 5 | Building levels consistent with AS/research requirements | flag |
| 6 | Detail Points total <= AS budget x 1.1; object count <= absolute cap | flag; exceeding the absolute cap = rejection like row 1 (the file cannot be loaded locally anyway) |
| 7 | Materials <= Storehouse cap; Inspiration <= cap | the excess is trimmed |
| 8 | Coins: `balance == earned - spent` (integrity counters); `earned <= maxEarnRate x playTimeSec x 3` | flag (Coins are not trimmed: not server-authoritative, no competition) |
| 9 | Pearls <= the total Pearls earnable in that content version (finite: achievements + collection page + events) | **trimmed** (the only hard rule) |
| 10 | Unlocked recipes are a subset of the set unlockable via AS/research/purchase | paid pack recipes: suspended until the entitlement is verified on the server (placed objects stay) |
| 11 | `playTimeSec <= now - createdAt`; `createdAt >= 1.0 release date` | flag |
| 12 | Number of quarantined objects | info |

**Outcomes**

| Outcome | Condition | Effect |
|---|---|---|
| `accepted` | no flags | the save becomes `current`; `trust = "verified"` or `"plausible"` |
| `accepted_flagged` | one or more flags | the save **still** becomes `current`; Pearls may have been trimmed; `trust = "flagged"` |
| `rejected_corrupt` | row 1 or row 6 (absolute cap) | no upload |

The only use of the `trust` field: submissions to public surfaces in 1.6 require `verified` or `plausible`. The friends circle, cloud backup and the game itself do not look at `trust`. No "cheating" accusation is shown to the player.

**Wallet genesis:** once per `playerId`. The server writes the Pearl balance (the Pearls entry of `wallet.currencies`) as `min(localPearls, limit_9)` and keeps a `genesis` record. From then on, the Pearls field in the save file is **ignored** on the server; the client reads the balance from the `private/wallet` document, shows the last known value while offline, and spending Pearls requires being online (plan §7.5).

**Entitlements:** the entitlement cache in the file is ignored; the client submits store transactions to the `purchaseVerify` Function (docs/42 §3.5); the server verifies them and writes `wallet.entitlements`. Until verification arrives, the client keeps working based on the local store result (the player does not lose what they bought).

**Bulk migration guarantee:** every 1.0–1.x save in the golden save archive (plan §13 item 95) is run through this acceptance in CI; the expected result is `accepted`.

### 3.7 Firestore draft (1.5 target)

Principle: small, queried documents; no free-text fields; every document has one known writer.

| Path | Content | Reader | Writer |
|---|---|---|---|
| `accounts/{uid}` | `profiles[]` (at most 4), `locale`, `policyVersion`, `createdAt`, `deletion{}` | owner | Functions |
| `accounts/{uid}/consents/{playerId}` | `ConsentRecord` (docs/33 §4) | owner | Functions |
| `players/{playerId}` | `ownerUid`, `ageBand`, `createdAt`, `trust`, `flags{}` | owner | Functions |
| `players/{playerId}/private/save` | `SaveMeta` + `storagePath`, `updatedAt`, `history[]` | owner | Functions |
| `players/{playerId}/private/wallet` | `pearls`, `entitlements[]`, `genesis{}` | owner | Functions |
| `players/{playerId}/devices/{deviceId}` | `platform`, `lastSeq`, `lastAckSeq`, `syncState`, `lastSyncAt` | owner | Functions (the client only its own `lastSeq` field) |
| `players/{playerId}/friends/{friendId}` | `Friend` (docs/29 §4) | owner | Functions |
| `players/{playerId}/blocks/{otherId}` | `at` | owner | Functions |
| `players/{playerId}/inbox/{reactionId}` | `Reaction` | owner | Functions; the owner only `state: collected` |
| `profiles/{playerId}` | card visible to friends: `nick{adjId,nounId}`, `emblem`, `snapshotVer`, `thumbPath` | owner + `active` friends | Functions |
| `islands/{playerId}` | publishing metadata: `snapshotVer`, `storagePath`, `visibility`, `status`, `contentVersion`, `publishedAt` | owner + authorized visitor | Functions |
| `plans/{planId}` | `ownerId`, `name{}` , `nameStatus`, `storagePath`, `budget`, `status`, `audience`, `category`, `curated`, `kidSafe` | owner + audience | Functions |
| `showcaseEntries/{entryId}` (+ `stickers/{viewerPid}`) | `ownerId`, `week`, `kind`, `planId?`, `storagePath?`, `status`, `audience`, `ownerBand`, `curated?`, `kidSafe?`, `expireAt` — **no score/ranking/vote field** (B5) | owner + audience (rules same as `canSee`); `stickers` closed to the client | Functions |
| `pairings/{pairingId}` | short-lived pairing state | nobody (via Function) | Functions |
| `parentCodes/{codeHash}` | parent code | nobody | Functions |
| `visits/{visitId}` | `visitorId`, `hostId`, `at` | nobody | Functions |
| `moderation/*`, `reports/*`, `decisions/*`, `sanctions/*` | docs/33 §4 | only the `moderator` claim | Functions |
| `purchases/{txId}` | verification record (docs/42) | nobody | Functions |
| `idempotency/{requestId}` | result summary, 24 hours | nobody | Functions |
| `config/flags`, `config/minVersion`, `config/content` | remote configuration | every client with App Check | nobody (console/deployment) |

Notes:

- `players/{playerId}` is private; the fields a friend can read are in the separate `profiles/{playerId}` document (Security Rules cannot filter per field).
- The `profiles` document has **no** AS, play time or last seen (docs/29 §3.8).
- Indexes: `friends` (status), `inbox` (status, time), `moderation` (priority, deadline). Public shelf indexes in 1.6.
- The server schema is versioned (`schemaVer` in every document); migrations are done with forward and reversible scripts (plan §13 item 66).

### 3.8 Cloud Storage path layout (1.5 target)

| Path | Content | Reader | Writer | Lifetime |
|---|---|---|---|---|
| `saves/{playerId}/incoming/{deviceId}-{seq}.minik` | unvalidated upload | nobody | owner (with ticket) | moved once validated; deleted after 24 hours |
| `saves/{playerId}/current.minik` | current full save | owner | Functions | — |
| `saves/{playerId}/history/{seq}.minik` | previous versions | owner | Functions | last 3 |
| `saves/{playerId}/conflict/{deviceId}-{seq}.minik` | unchosen branch | owner | Functions | 30 days |
| `snapshots/{playerId}/{snapshotVer}.minik` | approved visit payload (`kind: island_snapshot`) | owner + authorized visitor | Functions | last approved + 1 previous |
| `snapshots/{playerId}/thumb-{snapshotVer}.webp` | card thumbnail (generated by the server) | same | Functions | same |
| `review/{playerId}/{snapshotVer}/{top,n,e,s,w}.webp` | moderation images | only `moderator` | Functions | decision + 90 days |
| `pending/{playerId}/plans/{uploadId}.minikplan` | unvalidated Blueprint | nobody | owner | 24 hours |
| `plans/{planId}/plan.minikplan` | approved Blueprint | audience (friends, `public` adults, curated; B5) | Functions | for as long as it is published |
| `showcase-incoming/{playerId}/{entryId}.jpg` | unvalidated showcase photo (<= 192 KB JPEG, B5) | nobody | owner | 24 hours |
| `showcase/{entryId}/photo.jpg` | showcase photo (always human-approved) | owner + moderator; audience if approved | Functions | end of week + 52 weeks |
| `exports/{uid}/{requestId}.zip` | data download package | owner | Functions | 7 days |

Content packs are not in Storage but on **Hosting/CDN**: `content/{contentVersion}/manifest.json` and `packs/{hash}.pack` (docs/41 §3.9).

Authorized visitor check: a Firestore cross-query in the Storage Rules (the `friends` document exists and is `active`). If this proves costly or insufficient, the fallback design: the `visitTicket` Function generates a short-lived signed download URL; the Storage path stays closed to everyone.

### 3.9 Security Rules principles (1.5 target)

1. **Default deny.** Every path that does not match is closed.
2. **Identity + App Check.** Every rule `request.auth != null`; App Check in enforced mode on all products.
3. **Ownership.** `players/{playerId}/**` only if `ownerUid == request.auth.uid`.
4. **Server-authoritative documents are closed to client writes.** `wallet`, `save`, `friends`, `profiles`, `islands`, `plans`, `consents`, `moderation`: `allow write: if false` (the Admin SDK bypasses rules).
5. **Consent gate.** Social reads/writes require `hasConsent(playerId, feature)`.
6. **Age band gate.** `visibility == "public"` and discovery reads require `ageBand == "adult"`.
7. **Field whitelist.** On every document the client can write: `keys().hasOnly([...])` + type + range checks. No free-text field is accepted in any client write.
8. **Size and type.** `size` and `contentType` limits on Storage uploads; path ownership.
9. **Rate limiting is in Functions, not in the rules.** The rules only check authorization.
10. **Rules are versioned and tested together with the code.** "should allow / should deny" tests on the emulator in CI (docs/33 §6).

Pseudocode (not the rule text to be implemented; the intent):

```
function owner(playerId)        = get(players/playerId).ownerUid == auth.uid
function consent(playerId, feat) = get(accounts/auth.uid/consents/playerId).state == "granted"
                                  and .features[feat] == true
function friend(me, other)      = get(players/me/friends/other).status == "active"

players/{p}/devices/{d}:
  read:  owner(p)
  write: owner(p) and consent(p, "cloudSave")
        and changedFields == ["lastSeq"] and new.lastSeq integer and new.lastSeq >= old.lastSeq

profiles/{p}:
  read:  owner(p) or (friend(requesterProfile, p) and consent(requesterProfile, "friendsVisit"))
  write: never

players/{p}/inbox/{r}:
  read:  owner(p)
  update: owner(p) and changedFields == ["state"] and new.state == "collected"
  create/delete: never

storage saves/{p}/incoming/{file}:
  write: owner(p) and consent(p, "cloudSave") and size <= 6 MB and type == "application/x-minik-island"
  read:  never
storage saves/{p}/current.minik, history/*, conflict/*:
  read:  owner(p);   write: never
storage snapshots/{p}/*:
  read:  owner(p) or friend(requesterProfile, p);   write: never
```

### 3.10 Cloud Functions, remote configuration, App Check (1.5 target)

**Function list** (region: EU; all idempotent, keyed by `requestId`)

| Function | Type | Task |
|---|---|---|
| `accountLink` | callable | §3.2 |
| `consentWebhook` | HTTP | result from the VPC provider; writes `ConsentRecord` |
| `consentRevoke` | callable + email link | consent revocation, turning visibility off |
| `syncBegin` | callable | decision + ticket |
| `onSaveUploaded` | Storage trigger | validation + promotion |
| `syncResolve` | callable | conflict choice |
| `snapshotPublish` | after promotion | deriving the `snapshot`, pre-moderation, moderation images |
| `pairingCreate/Redeem/Confirm`, `parentCodeCreate/Redeem`, `friendResolve/Remove/Block` | callable | docs/29 §3.8 |
| `stickerLeave` | callable | rate limit + `inbox` write |
| `planPublish` | Storage trigger | docs/30 §3.9 |
| `planList`, `planUnpublish` | callable | docs/30 §3.9.1 (B4): own/friend Blueprints, unpublish |
| `report`, `moderation*` | callable | docs/33 |
| `purchaseVerify` | callable | docs/42 §3.5 |
| `deleteProfile`, `exportData` | callable + scheduled | docs/33 §3.12 |
| `cleanup*` | scheduled | `incoming`, `conflict`, `pending`, `pairings`, `idempotency`, old device entries |

**Wire contract (single source, Zod):** under `packages/schema/src/`: `sync-wire.ts` (sync, `accountLink`), `account-wire.ts` (`profileActivate`, `consentGet/Request/Revoke`), `social-wire.ts` (`pairing*`, `parentCode*`, `friendResolve/Remove/Block`, `visitRecord`, `stickerLeave/Dismiss`, `report`), `plan-wire.ts` (`planList`, `planUnpublish`; upload path/type constants), `purchase-wire.ts` (`purchaseVerify`), `wire-errors.ts` (reason -> HTTPS error class). The client, the server and the fake server use the same schema; requests are `.strict()` (an extra field is `bad_request`). Consent fields use the docs/33 §4 names (`friendsVisit`, `receiveStickers`, `publishPlans`); the client maps them to the short names in the service interface on its own side. A bodiless success returns the empty object `{}`. Most social calls are naturally idempotent (`friendRemove`, `stickerDismiss`) or limited by a quota; `requestId` is required for: `accountLink`, `syncBegin`, `syncResolve`, `purchaseVerify` and (B2) the social calls that create a document or consume single-use state: `pairingCreate/Redeem/Confirm`, `parentCodeCreate/Redeem`, `visitRecord`, `stickerLeave`, `report` (the same `requestId` gives the same result; no second document is created and no quota is spent; on a transient error the client retries once with the SAME identifier). It is absent only on the naturally idempotent ones: `friendResolve`, `friendRemove`, `friendBlock`, `stickerDismiss`. The client CANNOT create a `reactions` document DIRECTLY (the rules are closed); the only path is the `stickerLeave` callable operation, which is why there is no `reactionCreated` trigger. Consent: `consentRequest` (opens a VPC session), `consentScopes` (turn scopes on/off), the `consentWebhook` body `ConsentWebhookBody`; `moderationCheck` `{kind,text,locale?}` -> `{status,category}` (`account-wire.ts`). The shared contract tests are under `packages/testkit/src/contract/*` and run unchanged against (a) the fake server, (b) the Firebase adapter, (c) the emulator (`pnpm --filter @minik/server test:contract`).

The Functions import the `packages/core` validators directly (pure TS). `apps/server/` is empty in 1.0; only this draft exists.

**Feature flags** (1.0: `flags.json` + build time; 1.5: `config/flags` with the same keys)

| Key | 1.0 value | Version where it is turned on |
|---|---|---|
| `online.enabled` | false | 1.5 (master switch) |
| `account.link` | false | 1.5 |
| `sync.cloud` | false | 1.5 |
| `social.friends` | false | 1.5 |
| `social.visit_remote` | false | 1.5 |
| `social.stickers` | false | 1.5 |
| `social.plan_publish` | false | 1.5 |
| `social.challenge` | false | B5: Weekly showcase (`online.challenge`; no racing/scores) |
| `social.discovery` | false | 1.6 |
| `social.publish_paused` | false | 1.6 (capacity fuse) |
| `ugc.drawings_publish` | false | separate decision |
| `content.remote` | false | 1.5 |
| `analytics.upload` | false | 1.5 |
| `iap.consumables` | false | 1.5 |
| `club.enabled` | false | 1.6 |
| `world.map` | false | 2.0 |

Rules: a flag that is off at build time **cannot** be turned on remotely (the code is not in the package). Remote configuration only turns on/off features that exist in the package. At launch `config/flags` is read with a 5 s timeout and cached locally; if it cannot be read, the last known values are used, and if there are none, everything is off. `online.enabled = false` turns off all online surfaces in one move (kill switch; target propagation <= 10 min).

**Minimum version gate:** `config/minVersion` is applied only to **online features**. An old version keeps playing offline; on online surfaces it sees a gentle "update" pictogram (the store link is in the Parent area).

**App Check:** App Attest provider on iOS, Play Integrity on Android; enforced mode on Firestore, Storage and Functions. If App Check fails, online features are `unavailable`; the game continues locally.

### 3.11 Cost budget (1.5 target; verified with the server cost model)

| Item | Target per player |
|---|---|
| Storage | <= 8 MB (save 1 + 3 history, snapshot 2, thumbnails) |
| Daily pushes | <= 12 (typically 3–6 with the 5 min interval + merging) |
| Daily Firestore reads | <= 60 |
| Daily Firestore writes | <= 25 |
| Monthly egress traffic | <= 15 MB |
| Function calls / day | <= 30 |

Exceeding the budget is an alarm on the monitoring dashboard; the first measure is to increase the sync interval via remote configuration (`sync.intervalSec`).

### 3.12 Fake server (`packages/testkit/fake-server`, written in 1.0)

- In-memory document store + file store + callable endpoints; implements the §3.4–§3.6 logic **with the same `core` validators**.
- Fault injection: latency, timeout, disconnect mid-upload, trigger delay, double delivery, clock skew.
- Two "devices" are simulated in the same process (two core instances + two `FakeSyncService`s).
- The fake server does not model the Security Rules; it only tests the protocol and validation contract. Rule tests come with the emulator in 1.5.

---

## 4. Data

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

- `vv`, `lineage`, `integrity` are written in 1.0 (docs/39 save envelope, docs/42 §3.6, docs/47).
- In 1.0 `SaveMeta` is generated only locally and written to the container header (docs/41 §4.2); in 1.5 it is copied to the `private/save` document.
- `lineage` events: `os_restore`, `file_restore`, `rekey`, `conflict_resolved`.

---

## 5. Failure cases

| Case | Cause | Prevention | Detection | Recovery |
|---|---|---|---|---|
| Upload interrupted midway | network dropped, app closed | resumable upload; `incoming` area | ticket expiry, partial file | on the next attempt from the start or from where it left off; `current` is never affected |
| Upload completed, trigger delayed | server | client waits for `lastAckSeq`, asks via `syncBegin` after 60 s | wait timeout | idempotent re-query |
| Double push | retry | `requestId`, `(deviceId, seq)` uniqueness | `idempotency` record | the second request gets the same result as the first |
| Race during promotion | two devices at the same time | `cmp` inside a transaction | step 5' | the loser goes to `conflict/`; conflict screen |
| Downloaded file corrupt | transfer, storage | checksum | import validator | the local save is not touched; the `history/` version is tried; diagnostics |
| Save on the server is at a newer content version | the other device is up to date | `contentVersion` check | validation step 7 | no pull; "update" pictogram; local play continues; **the local save is not pushed** (old is not written over new) |
| Save on the server has a newer `saveVersion` | same | same | same | same |
| Clock skew | device clock wrong | decisions are made by `vv`, not by clock | `lastChangeAt` is for display only | a server timestamp is kept separately |
| `deviceId` copied | OS backup misconfigured | `deviceId` in the non-backed-up store (docs/41 §3.8) | `seq` going backwards from the same `deviceId` | server `denied` + the client generates a new `deviceId`, writes `lineage` |
| Consent revoked | parent | — | `consent_required` | sync `disabled`; local continues; server data per docs/33 §3.12 |
| App Check failed | rooted device, old OS, off-store install | — | `denied` | online features off; local continues; explanation in the Parent area |
| Quota/budget exceeded | volume | rate limit, merging | `rate_limited` | backoff; interval is increased |
| App closed on the conflict screen | user | atomic choice command | state at launch | re-evaluation |
| Conflict deferred indefinitely | player undecided | a reminder once every 3 sessions | `deferCount` | the game continues locally; open warning in the Parent area "bu cihaz yedeklenmiyor" ("this device is not being backed up") |
| Identity collision | imported someone else's island | §3.2 | `accountLink` | re-keying |
| Account deletion pending | 30-day window | — | `deletion_pending` | sync stops; continues if cancelled |
| Server entirely unreachable | outage | — | timeouts | the game is not affected; indicator `error`; backoff |
| Split connection (captive portal) | hotel/school network | response format check | unexpected HTML | the network is treated as absent |

---

## 6. Tests and acceptance criteria

**Wire contract:** the payload formats in §3.4.1 are defined in one place by the `packages/schema/src/sync-wire.ts` schemas; the fake server also parses the raw payload with the same schema, so a client-server mismatch breaks in the normal test suite even without the emulator (`packages/services-firebase/src/wire.contract.test.ts`, `apps/server` handler tests). In an emulator run, every test starts with a new guest `uid` + a new `playerId` (server state does not leak between tests).

**Contract tests** (`packages/testkit`): every test runs against the `Null/Local`, `Fake` and, in 1.5, `Firebase` implementations; tests that need a capability verify the "expected: unavailable/disabled" branch on an implementation without that capability.

| ID | Criterion |
|---|---|
| ACC-C01 | `getLocalIdentity` is synchronous, stable (two calls give the same value), waits on no I/O |
| ACC-C02 | Without the linking capability, `linkWithParent` returns `unavailable` within 50 ms |
| ACC-C03 | After linking, `playerId` is kept (in the `rekeyed: false` case) |
| ACC-C04 | Linking with a `playerId` belonging to another `uid` -> `rekeyed: true`, island content byte-identical |
| ACC-C05 | Deletion request + cancel -> data accessible; deletion + expiry -> 0 residue |
| SYN-C01 | `notifyLocalSnapshot` does not throw in any implementation and does not block longer than 1 ms |
| SYN-C02 | `NullSyncService.syncNow` -> `disabled`, 0 network calls |
| SYN-C03 | Single device: N snapshots -> the newest on the server; `history` <= 3 |
| SYN-C04 | Second device starts empty -> `pulled`; island byte-identical |
| SYN-C05 | A and B diverge -> `conflict` on both; no data changed on either side |
| SYN-C06 | Conflict `local` choice -> server `current` = local; the other in `conflict/`; `vv` merged |
| SYN-C07 | Conflict `remote` choice -> local = remote; old local in the "conflict backup" |
| SYN-C08 | Upload interrupted at every byte (injection) -> `current` is never a partial file |
| SYN-C09 | Same `requestId` twice -> a single promotion |
| SYN-C10 | Server has a new `contentVersion` -> no pull, no push, local play continues |
| SYN-C11 | Corrupt download -> the local save does not change |
| SYN-C12 | `seq` going backwards -> `denied` + new `deviceId` |
| SYN-C13 | Consent revocation -> the next `syncNow` returns `consent_required`/`disabled`, local play continues |
| SYN-C14 | The Pearls value in the client file does not change the server wallet (after genesis) |
| SYN-C15 | The entire golden 1.0 save archive -> `accepted` |
| SYN-C16 | A save whose Pearls exceed the earnable total -> `accepted_flagged`, island byte-identical, Pearls trimmed |
| SYN-C17 | Three-device divergence -> each device resolves against `current`; in the end a single head, no loss (the unchosen ones in `conflict/`) |
| SYN-C18 | The backup list comes with `SaveMeta`; restoring an old backup makes it the new head (`vv` monotonic), the other device pulls it via `pulled` (no file changes on the server, wire format §3.4.1) |

**Property-based:** random sequences of {local change, push, pull, disconnect, resolve} on two/three fake devices -> invariants: (a) no snapshot is silently lost (each is either an ancestor of `current`, in `conflict/`, or in a local backup), (b) `vv` increases monotonically, (c) `current` is always a valid container.

**Playwright (1.0, fake server, with the `sync.cloud` test flag):** conflict screen at 6 screen sizes x 5 language packs x 150% text; in the text-free build the two cards are distinguishable and a choice can be made; "Gez" ("Tour") opens visit mode.

**Acceptance criteria (1.0, G10)**

1. ACC-C01–C02, SYN-C01–C02 on the local/null implementations; all ACC/SYN tests green on the fake server.
2. In every 1.0 save the `seq`, `vv`, `integrity` fields are filled (save validator).
3. No Firebase SDK in the app package (package scan).
4. 0 requests originating from account/sync in the network trace.

**Acceptance criteria (1.5, G14)**

1. All ACC/SYN tests green on the emulator and in the staging project.
2. Security Rules tests green; rule coverage: at least one deny and one allow test for every path.
3. In the closed beta, >= 99.5% of offline-period saves are `accepted`/`accepted_flagged`; every `rejected_corrupt` sample has been examined.
4. Data loss reports 0 (including the conflict flow).
5. The cost budget holds in the beta measurement.
6. Restore-from-backup and region outage drill performed (plan §13 item 69).

---

## 7. Dependencies

| Document | Relationship |
|---|---|
| docs/39 | save envelope, snapshot writing, local backups, migrations |
| docs/41 | `.minik` container, import validator, OS backup and `deviceId` rule, `RemoteContentService` |
| docs/42 | `integrity`, purchase verification, App Check, rate limits, threat model |
| docs/29 | friend/visit documents, consent flow, snapshot publishing |
| docs/33 | consent record, deletion, pre-moderation, rule tests |
| docs/30 | Blueprint publishing pipeline |
| docs/24, docs/25 | earnable Pearls total, maximum earn rate (plausibility constants), wallet |
| docs/43 | `sync_*`, `account_*` events |
| docs/46 | DI registration, service layer, feature flag infrastructure |
| docs/47 | `SaveMeta`, `ConflictInfo`, server document schemas |
| docs/49 | fake server, fault injection |

---

## 8. New constants (proposal)

| Constant | Value | Note |
|---|---|---|
| Version vector max devices | 8 | — |
| Device entry pruning | 180 days | same as the docs/33 retention table |
| Sync interval | 5 min (if there are pending changes) | remotely adjustable `sync.intervalSec`; verified with the cost model |
| Launch sync timeout | 5 s | the game does not wait |
| Backoff ladder | 5 s, 15 s, 1 min, 5 min, 30 min; +-20% | — |
| `error` indicator threshold | 3 consecutive failures | — |
| Maximum upload size | 6 MB | reconciled with the save size budget (docs/39) |
| `incoming` / `pending` cleanup | 24 hours | — |
| Server history versions | 3 | same as the local count in plan §7.4 |
| Conflict copy | 30 days | plan §7.5 |
| Conflict reminder | once every 3 sessions | — |
| Acknowledgement wait (trigger) | re-query after 60 s | — |
| Detail Points plausibility tolerance | x 1.1 | verified with the economy simulator |
| Coins earn rate tolerance | x 3 | verified with the economy simulator |
| Beta acceptance rate target | >= 99.5% | G14 |
| Remote configuration timeout | 5 s | — |
| Idempotency record | 24 hours | — |
| Data download package lifetime | 7 days | — |
| Profiles per account | 4 | same as docs/29 |
| Cost targets | §3.11 table | verified with the server cost model |
