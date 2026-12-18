# 41 — Offline Operation, Export/Import, OS Backup

> Scope: **1.0** = the whole game is offline; airplane mode guarantee; the `.minik` file format; island export/import (backup and "show a friend"); operating system backup configuration (iCloud device backup, Android Auto Backup); the `RemoteContentService` interface + `BundledContentService`; gentle backup suggestion. **1.1–1.2** = no change (new content arrives with store updates). **Online (1.5+)** = the offline guarantee stays exactly as is; the only additions are which operations need the network and content packs downloaded from a CDN.

---

## 1. Purpose and principles

1. **Airplane mode guarantee.** In 1.0, everything except purchasing works without a network, including the first launch. This is not a feature but an invariant: it is a DoD item (plan §16).
2. **No network is not an error state.** The game has no "no connection" screen, retry button or connection indicator (1.0). The code never asks "are we online".
3. **The island belongs to the player and is portable.** It is exported as a single file (`.minik`), moved to another device (including iOS <-> Android), and stays in hand even if the game shuts down (plan §13 item 100).
4. **Loss protection without our own server.** Two independent paths: operating system backup (automatic, not guaranteed) + manual export (certain). The parent clearly knows that the island is stored only on the device.
5. **Incoming files are untrusted.** Nothing is written to state before passing the size, format, schema, budget, sanity and name filters; the current island is always backed up before an import.
6. **One file, two sections.** Inside `.minik`, the visible island (`snapshot`) and private progress (`private`) are separate. A visit reads only `snapshot`; in 1.5 the same section becomes the visit payload (plan §7.10).
7. **The same in the online era.** After 1.5, offline play stays exactly as it is; operations that need the network form a closed list (§3.11).

---

## 2. Decisions

| Decision | Consequence in this file |
|---|---|
| K0 | 1.0 is fully offline; we have no server of our own. |
| K8 | Integer coordinates + MessagePack: the file is platform-independent; a file written on iOS carries the same meaning byte for byte on Android. |
| K11 | In 1.0 everything is on the device; entitlements are re-read from the store, not carried with the file. |
| K12 | No third-party SDKs; the network is used only by store billing (native plugin) and the operating system's own services. |
| K14 | Export/import is behind the parent gate. |
| K15 | No timers: nothing is "missed" while offline; only embedded event windows look at the device date. |
| Plan §7.4 | Saves are in Capacitor Filesystem (app data directory); WebView storage is only a cache. |
| Plan §7.5 | (a) save files are included in the OS backup; (b) `.minik` is a single file, signed + checksummed; on import, version + schema + budget validation, and the current island is backed up automatically; (c) a "Your island is stored on this device" notice. |
| Plan §7.10 | `.minik` = the same as the visit payload (`IslandSnapshot`); content manifest + hashed packs inside the app; the `RemoteContentService` interface. |
| Plan §14 | Device loss risk: OS backup + export + clear notice + a gentle weekly "back up" suggestion. |
| Plan §16 | DoD: full play in airplane mode; export -> import on another device (iOS <-> Android); restore from OS backup; verification via network monitoring that no data leaves. |

---

## 3. Rules and flows

### 3.1 Airplane mode guarantee

**Feature x network table (1.0)**

| Feature | Network needed | Note |
|---|---|---|
| First launch, tutorial, first 60 minutes | no | all content packs are inside the app |
| Building, upgrades, crafting, research, discovery (the Discovery Balloon arrives with the Harbor in 1.1, docs/10) | no | — |
| Creation Editor, Free Workshop, baking | no | — |
| Saving, undo, backups, restore | no | — |
| Photo mode, album, share card generation | no | the target app chosen on the share sheet may use its own network; that is outside the game |
| Blueprint code export/import, QR | no | — |
| Sample islands, touring an imported island | no | — |
| Island export/import (`.minik`) | no | — |
| Quests, collections, achievements, Island Diary | no | — |
| Embedded seasonal event, weekly theme | no | device date (§3.3) |
| Using owned paid content | no | entitlement cache (docs/42 §3.5) |
| Language pack, fonts, sounds | no | in the bundle |
| Store: product list and prices | **yes** | only in the Parent area; without a network, "currently unreachable" + list of owned items |
| Purchasing, restoring purchases | **yes** | required by the store |
| Privacy policy page | a local copy exists | the link to the online version is in the Parent area, behind the gate |

**Complete list of everything that uses the network in 1.0**

| Use | Who does it | When | Without a network |
|---|---|---|---|
| Product info / prices | StoreKit 2 / Play Billing (native plugin) | when the store screen opens | the screen shows owned items |
| Purchase / restore | same | when the parent starts it | cannot start; a pending transaction is reconciled later |
| Entitlement refresh | same | at launch, in the background, without waiting | the local cache applies |
| Crash reports | operating system / store | with the OS's own user consent | — |
| Device backup | operating system | scheduled by the OS | — |

Number of network requests leaving the WebView: **0**.

**Rules that enforce the guarantee**

| # | Rule | How it is enforced |
|---|---|---|
| 1 | Network APIs are forbidden: `fetch` (except the local asset loader), `XMLHttpRequest`, `WebSocket`, `EventSource`, `sendBeacon`, remote `src`/`href` | lint rule; allowed only for the local asset loader in `packages/platform` |
| 2 | Content Security Policy | `default-src 'self'`; `connect-src 'self'`; `img-src 'self' data: blob:`; `script-src 'self'`; no inline scripts and no `eval` |
| 3 | WebView navigation restriction | Capacitor configuration: no `server.url`, empty `allowNavigation`; cleartext traffic disabled on Android; no ATS exception on iOS |
| 4 | No remote addresses in the bundle | post-build bundle scan: `http://`, `https://`, `wss://` strings are compared against an allowlist (1.0 allowlist: only the privacy policy and support addresses shown in the Parent area) |
| 5 | Ban on checking connection state | `navigator.onLine` and the network status plugin are a lint error in the `core`, `ui`, `render` layers; only `services` adapters may use them (none do in 1.0) |
| 6 | No promise may wait on the network | service contract tests: `Local*/Null*` implementations resolve within 50 ms |
| 7 | Entitlement refresh does not block launch | the launch flow does not wait for the store's response; if a response arrives, it is applied afterwards |
| 8 | Dependency audit | adding a third-party package requires an ADR; the package source goes through a network API scan |

**First launch:** the app can be launched for the first time in airplane mode. If there is no store response, the entitlement cache starts empty (free content complete); it refreshes in the background when the network comes back.

### 3.2 Storage layout

Under the app data directory (Capacitor Filesystem). The directory layout and file names are defined in docs/39 §3.1; this table shows only the OS backup scope:

| Directory | Contents | OS backup |
|---|---|---|
| `minik/slot0/` (`snap-*.mks`, `journal-*.mkj`) | current snapshot + last 3 + command log | **included** |
| `minik/slot0/daily/` | daily automatic backups (7) | included on iOS; excluded on Android (§3.8) |
| `minik/slot0/named/` | named backups, pre-import backup, conflict backup | included on iOS; excluded on Android |
| `minik/slot0/safety/`, `minik/slot0/corrupt/` | safety backups, copies of corrupt files | excluded |
| `minik/slot0/photos/` | Island Diary images (540 px; 1.1) | included on iOS; excluded on Android |
| `minik/media/album/` | photo album | **excluded** |
| `minik/cache/` | thumbnails, baking, toured islands | excluded |
| `minik/diag/` | diagnostics log, analytics ring buffer | excluded |
| `minik/device/` | `deviceId`, `installSalt`, entitlement cache | **excluded (mandatory)**; the Android copy of the entitlement cache is in `osbackup/` |
| `minik/tmp/` | temporary files | excluded; deleted at launch |

WebView storage (IndexedDB, localStorage) is not used for persistent data.

### 3.3 Date and time while offline

- There are no timers in the game (K15); the clock only affects embedded event windows (docs/28) and the daily automatic backup counter.
- An event window opens/closes based on the device's local date. If an event ends in airplane mode: the remaining tokens are converted to Coins (Sikke) at the next launch (docs/28); no network needed.
- If the clock is set back: `clock_rollback` is written to `integrity.flags` (docs/42 §3.6); game behavior does not change. The daily backup counter works with the rule "at least 1 session since the last backup and a different date"; a set-back clock does not produce backup spam (at most 1 per day, 7 in total).
- Time zone change: the event window is recomputed against the local date; once a window has opened, it does not close and reopen within the same year because of a time zone change (the window state is kept in the save).

### 3.4 Island export

Entry: Parent area -> "Adamı sakla / taşı" ("Keep / move my island") (behind the parent gate).

| Option | `kind` | Contents | Purpose |
|---|---|---|---|
| **Backup (full)** | `island_full` | `snapshot` + `private` (+ optionally Island Diary images) | device change, safety copy |
| **Show a friend** | `island_snapshot` | `snapshot` only | someone else tours it on their own device |

Flow:

1. An option is chosen. "Show a friend" has an extra toggle: "include drawings" (default: on; the file travels by a parent's hand).
2. A new snapshot is written (the latest state), and the file is produced on a worker thread.
3. Preview card: thumbnail, island name/emblem, size, a "this file contains" list.
4. Output: the system share sheet (`Share.shareFile`, docs/30 §3.2) or "Save to Files".
5. File name: `minik-ada-YYYYAAGG.minik` (the date only in the file name; the island name/player name never enters the file name).
6. On success, `lastExportAt` and `lastExportSeq` are written to the save (the backup suggestion uses them).

Not included in the exported file: entitlement cache, `deviceId`, `installSalt`, album, diagnostics log, analytics buffer, undo history, Recycle Bin, parent gate state. Additionally for the `island_snapshot` kind: `playerId`, inventory, currencies, quests, settings, local labels (docs/32 §3.1).

### 3.5 Island import

Entry points: Parent area -> "Ada getir" ("Bring an island") (file picker) or "open with" a `.minik` from another app. Both paths go through the parent gate; if it is not passed, the temporary copy is deleted.

```
File selected -> copy to temporary area -> validation pipeline (§3.6)
  -> REJECTED: reason + (if applicable) an "update" prompt
  -> OK:
       kind = island_snapshot  -> [Gez] (Tour)
       kind = island_full      -> [Gez] (Tour) [Bu cihaza geri yükle] (Restore to this device)
```

**Tour:** docs/29 §3.4. Player state is not touched.

**Restore to this device:**

| # | Step |
|---|---|
| 1 | Comparison screen: "current island" and "island in the file" cards (the same component as the docs/40 §3.5 conflict cards). Warnings: the file is older / the file belongs to another island (`playerId` differs) / the file may have been modified (MAC mismatch) / N objects will be quarantined. |
| 2 | Explicit confirmation: "Şimdiki adanın yerine bu gelecek. Şimdiki ada yedeklere kaydedilecek." ("This will replace the current island. The current island will be saved to backups.") |
| 3 | Backup of the current save: under `slot0/named/` as "before import" (not deleted automatically; does not count against the backup slot limit; at most 3 are kept). |
| 4 | Atomic replacement (temporary file -> flush -> rename). |
| 5 | Identity rules: the `playerId` in the file is adopted (meaning a device move); `deviceId` stays this device's; `seq = max(local seq, vv[deviceId] in the file or 0) + 1`; `vv` = the file's `vv` + this device's entry; `file_restore` is appended to `lineage`. |
| 6 | This device's parent settings (`GuardianSettings`, docs/33 §3.2) are **kept**; those in the file are ignored. |
| 7 | Entitlements are re-read from the store; paid pack recipes in the file become "suspended" if there is no entitlement: placed objects remain and stay visible, new copies cannot be placed (docs/42 §3.5). |
| 8 | Core restarts; the island opens; the resident "your island has arrived" moment. |

Version rules:

| File | App | Result |
|---|---|---|
| older `saveVersion` | — | the migration chain runs (docs/39); support for at least 2 versions back is in the DoD, in practice all old versions |
| newer `saveVersion` | — | rejected `newer_save`; "update" |
| newer `contentVersion` | — | rejected `newer_content`; "update" |
| unknown `containerVer` | — | rejected `newer_container` |
| produced on another platform | — | no difference; `header.platform` is for diagnostics only |

### 3.6 Import validation pipeline

Pure `core` code; the same code on the client, on the fake server and, in 1.5, in Cloud Functions (docs/40 §3.4 step 4). The order is fixed.

| # | Step | On violation |
|---|---|---|
| 1 | File size <= 24 MB | `too_large` |
| 2 | `magic == "MNKA"`, `containerVer` recognized, `kind` valid | `not_a_minik` / `newer_container` |
| 3 | Section digests (SHA-256) match | `corrupt` |
| 4 | Container MAC verifies | **not** a rejection: `unverified` flag + warning to the parent (docs/42 §3.6: a MAC is not a guarantee, it is a tamper indicator) |
| 5 | Deflate decompression; output caps: `SNAP` 24 MB, `PRIV` 8 MB | `too_large` |
| 6 | MessagePack decoding: depth <= 16, <= 65,536 items in a single collection, total nodes <= 2,000,000 | `corrupt` |
| 7 | `saveVersion`/`contentVersion` check -> migration chain | `newer_save` / `newer_content` / `migration_failed` |
| 8 | Zod schema (at the target version) | `schema` |
| 9 | Absolute caps: logical objects <= 20,000; parcels <= the content version cap; Creations <= 1,000; drawings <= 60; Blueprint shelf <= 200 | `over_budget` ("a save with 1 million objects is rejected, it does not crash": plan §9) |
| 10 | Per-object validation (range, references, footprint; NaN is impossible but types are checked) | an invalid object is **quarantined**; the file is not rejected (plan §7.4) |
| 11 | Sanity (docs/40 §3.6 rows 3–11) | not a rejection: flags go to `integrity.flags` |
| 12 | Names go through the local filter again (docs/32 §3.6) | the name is dropped, the emblem stays |
| 13 | Drawing data check | a corrupt drawing falls back to a blank canvas |

Output: `ImportReport { outcome, kind, header, quarantined, legacyParts, droppedNames, flags, unverified }`.

### 3.7 Clear notice to the parent and gentle backup suggestion

- A permanent line on the first screen of the Parent area: **"Adan bu cihazda saklanır. Uygulama silinirse veya cihaz kaybolursa ada da gider. Yedek almak için dokun."** ("Your island is stored on this device. If the app is deleted or the device is lost, the island is gone too. Tap to make a backup.")
- The same notice is shown once more on the first store visit and on the first export.
- **Backup suggestion:** condition = >= 7 calendar days since the last `.minik` export (or since the first launch if there was none) **and** >= 60 min of play **and** Island Level (AS) increased by at least 1 or >= 1 Creation finished. When the condition is met: a small badge at the Parent area entrance + a single card in the Notebook (at a natural pause). No notification, no pop-up, at most once every 7 days; there is a "don't suggest again" toggle.
- The suggestion card is aimed at the child and is textless: island + box pictogram + a "show a grown-up" sign; tapping it opens the parent gate.

### 3.8 Operating system backup

The OS backup is **not a guarantee** (the user may have turned it off, the quota may be full, its timing belongs to the OS); it does not replace export. Goal: even a family that does nothing will most likely find its island again after a device change.

**iOS (iCloud device backup and computer backup)**

| Rule | Value |
|---|---|
| Save root | `Library/Application Support/minik/` (backed up by default) |
| Excluded from backup | The save, the backup history and all Blueprints go into the iCloud backup (G0 decision). Only the `media/album/`, `cache/`, `diag/`, `device/`, `tmp/`, `slot0/safety/`, `slot0/corrupt/` directories get the "exclude from backup" attribute; the attribute is verified on every launch (it is lost if the directory is recreated) |
| `Documents/` | not used (so it does not show up in the Files app; `UIFileSharingEnabled` off) |
| iCloud Drive / CloudKit / key-value store | **not used** (that would be our "cloud save"; K0) |
| Keychain | not used for `deviceId` (items can travel with backups/transfers) |
| App offload | data is kept; no extra work |
| App deletion | data is deleted; the Parent area notice says so |

**Android (Auto Backup + device-to-device transfer)**

| Rule | Value |
|---|---|
| Declaration (manifest) | `allowBackup = true`; `fullBackupContent` (Android 11 and below) and `dataExtractionRules` (Android 12+) define the same set |
| Included | only `files/minik/osbackup/`: latest snapshot + profile + entitlement cache copy (G0 decision; 25 MB limit) and `files/minik/meta.json` |
| Excluded | `files/minik/slot0/` (including the journal, backup history `daily/`, `named/`, Blueprints and `photos/`; these travel with the `.minik` export file), `files/minik/media/`, `files/minik/cache/`, `files/minik/diag/`, `files/minik/tmp/`; the `device/` directory is kept under `noBackupFilesDir` (excluded by construction) |
| Quota | 25 MB per app; target backup set <= 20 MB |
| Encryption requirement | not required (children's tablets may have no screen lock; adding the requirement would disable backups entirely) |
| Custom backup agent | none (default full backup) |
| Device-to-device transfer | the transfer section in `dataExtractionRules` has the same include/exclude set as the cloud section |

Configuration draft (intent; the real files are written in Phase 10):

```
cloud-backup / device-transfer:
  include  domain=file  path=minik/osbackup/
  include  domain=file  path=minik/meta.json
  exclude  domain=file  path=minik/slot0/
  exclude  domain=file  path=minik/media/
  exclude  domain=file  path=minik/cache/
  exclude  domain=file  path=minik/diag/
  exclude  domain=file  path=minik/tmp/
  (minik/device/ -> noBackupFilesDir, no rule needed)
```

**Android backup set (`osbackup/`)**

G0 decision (plan §7.4): the Android OS backup is limited to 25 MB; `osbackup/` holds only a copy of the latest snapshot, the profile (settings, parental relaxations) and a MAC-protected copy of the entitlement cache; it is refreshed after every snapshot write. Blueprints, backup history and photos do not go into the Android OS backup; they travel with the `.minik` export file (the Parent area notice says so). If the set exceeds 20 MB, it is written to the diagnostics log and to the Parent area ("device backup partial"). On iOS the iCloud backup covers the whole save.

**`deviceId` rule (critical):** `deviceId` and `installSalt` must **not** go into the backup; if they do, two devices produce `seq` with the same `deviceId` and the version vector loses its meaning (docs/40 §5). That is why the `device/` directory is excluded from backup on both platforms.

**Restore-from-backup flow (first launch)**

| Case | Detection | Action |
|---|---|---|
| Clean install | no `slot0/`, no `device/` | first launch flow |
| Normal launch | both present | — |
| Restore from OS backup | `slot0/` present, no `device/` | new `deviceId` + `installSalt`; `os_restore` appended to `lineage` (with the old `deviceId`); the save goes through normal validation (the save MAC is not tied to the device, docs/42 §3.6; it is verified as is); on iOS, because the entitlement cache (`device/`) is not in the backup, entitlements are read from the store; on Android they come from the `osbackup/` copy and are silently refreshed when online; the resident "your island came back" moment |
| `device/` present, no `slot0/` | data cleared / corruption | `osbackup/`, `slot0/daily/` and `slot0/named/` are tried (docs/39 launch order: snapshot -> journal -> previous snapshot -> daily backup -> recovery screen); if none exist, the recovery screen: "Ada getir" ("Bring an island") (`.minik`) or start fresh |

Whether direct device-to-device transfer on iOS carries "excluded from backup" files is verified with a real device at G10. If it does, an extra measure: a digest of the vendor identifier (`identifierForVendor`) salted with `installSalt` is written to the `device/` record and used at launch only for a **local comparison** (on a mismatch, the "restore from OS backup" branch). This value never goes into any file, log or the network.

**Recovery order (the 1.0 reading of plan §7.4):** latest snapshot -> roll forward from the journal -> previous snapshots -> daily backups -> named backups -> recovery screen (`.minik` import, support code, export the raw file). The plan's "if that is corrupt too, the cloud" step does not exist in 1.0; in 1.5, `SyncService.listCloudBackups` is added after named backups.

### 3.9 Content delivery: `RemoteContentService`

```
interface RemoteContentService {
  capabilities(): { remote: boolean }
  getManifest(): ContentManifest                         // synchronous; in memory at launch
  ensurePack(packId: PackId): Promise<Result<PackHandle>>
  checkForUpdates(): Promise<Result<UpdateInfo>>
  getEventCalendar(): EventWindow[]                      // synchronous
  onPackReady(listener: (packId: PackId) => void): Unsubscribe
}
type ContentManifest = { contentVersion, minAppVersion, packs: PackEntry[], events: EventWindow[] }
type PackEntry = { id, hash, size, kind: "core" | "theme" | "event" | "locale" | "paid", required: boolean }
```

**`BundledContentService` behavior (1.0)**

| Method | Behavior |
|---|---|
| `capabilities()` | `{remote:false}` |
| `getManifest` | the `manifest.json` in the app bundle (generated at build time, hashed) |
| `ensurePack` | the pack is inside the app; the hash is verified (on first use, then cached); `ok` |
| `checkForUpdates` | `{ok:true, value:{available:false}}`; no network |
| `getEventCalendar` | the embedded yearly calendar from the manifest |
| `onPackReady` | subscribes; emits only when lazy loading completes |

Rules:

1. In 1.0, **all** packs (including the assets of paid packs) are inside the app; a purchase only unlocks the entitlement, it does not download anything. This way purchased content can be used immediately in airplane mode, and a visitor can see content they do not own.
2. If a pack hash does not match: the pack is ignored, dependent objects are drawn with placeholders, diagnostics log (plan §7.8).
3. The manifest format is the same in 1.0 and 1.5; in 1.5 its source changes.

**1.5 target (`CdnContentService`)**

| Rule | Value |
|---|---|
| Source | Hosting/CDN: `content/{contentVersion}/manifest.json`, `packs/{hash}.pack` |
| Integrity | the manifest is signed (public key embedded in the app); packs are verified against the hash in the manifest |
| Core guarantee | the app bundle always carries a fully playable content set; the CDN brings only **additional** content; a pack that fails to download does not block the game |
| Download | delta packs; in the background; Wi-Fi preference setting; disk space check |
| Rollback | if a new manifest cannot be verified, the previous manifest is used |
| `minAppVersion` | if the manifest requires a newer app version, that manifest is ignored (an old app continues with old content) |
| Event calendar | remote windows override the embedded calendar; without a network, the embedded calendar applies |

### 3.10 Counterpart in this file of the plan §7.10 preparation table

| Preparation | Done in 1.0 (concrete) | To be done in 1.5 |
|---|---|---|
| Island snapshot | `.minik` container, `SNAP`/`PRIV` split, the pure function `deriveSnapshot(state, {includeDrawings})` | the same `SNAP` section goes to the `snapshots/` path |
| Read-only visit | sample islands and imported files open with the same loader | transport layer |
| Import validator | §3.6, pure `core` | the same code in Cloud Functions |
| Content delivery | manifest + hashed packs + `BundledContentService` | `CdnContentService` |
| Save fields | `seq`, `vv`, `lineage`, `integrity` in every file | the same file is uploaded |
| Tests | `OFF-Cxx`, `IMP-Cxx`, `CNT-Cxx` | the same tests against the real CDN and backend |

### 3.11 Offline rules in the online era (1.5+ target)

| Operation | While offline |
|---|---|
| All 1.0 gameplay | works exactly as is |
| Cloud sync | waits; tries once when the connection returns (docs/40 §3.4) |
| Buying and spending Pearls | disabled; the balance is shown with the last known value, the spend button is disabled |
| Earned Pearls (achievements, collections) | accumulate locally as "pending earnings"; when online, the server processes them with a sanity check |
| Event quest progress | accumulates locally; reward delivery requires being online for server-authoritative rewards (plan §7.5) |
| Visiting a friend's island | can be toured if the last snapshot is in the cache (at most 5); stickers cannot be left |
| Publishing, reporting, adding friends | disabled; not queued |
| Remote content | downloaded packs work; undownloaded ones show a placeholder/locked silhouette |
| Remote configuration | last known values |

Rule: only **the player's own progress** goes into the offline queue (sync, pending earnings). Actions that touch other players (stickers, publishing, requests) are never queued: delayed, out-of-context delivery is undesirable from a child safety standpoint.

The only visible offline indicator added in 1.5: the sync status in the Parent area and online-only buttons being disabled. There is still no "no connection" warning in the child's HUD.

---

## 4. Data

### 4.1 `.minik` container format (`containerVer = 1`)

| Offset | Size | Field |
|---|---|---|
| 0 | 4 | `magic` = ASCII `MNKA` |
| 4 | 1 | `containerVer` = 1 |
| 5 | 1 | `kind`: 1 = `island_full`, 2 = `island_snapshot` |
| 6 | 2 | `flags` (LE): bit0 `PRIV` present, bit1 `JRNL` present, bit2 drawings included |
| 8 | 4 | `headerLen` (LE) |
| 12 | H | `header`: MessagePack, **uncompressed** (so a preview card can be drawn without opening the file) |
| 12+H | 1 | `sectionCount` |
| ... | per section | `tag` (4 ASCII) + `compLen` (4) + `rawLen` (4) + `sha256` (32, over the compressed data) + data |
| end | 32 | `mac`: HMAC-SHA256(app key, all bytes from the start up to here) |

Sections:

| `tag` | Contents | Encoding | In kinds |
|---|---|---|---|
| `SNAP` | `IslandSnapshot` | MessagePack + raw deflate | both |
| `PRIV` | private progress | MessagePack + raw deflate | `island_full` only |
| `JRNL` | Island Diary images (index + WebP/JPEG bytes) | uncompressed container | optional, `island_full` |

Extension `.minik`; MIME `application/x-minik-island`; the exported type declaration on iOS and the file-open intent filter on Android are registered with this extension/MIME (only the "view/import" role).

The same container is used in three places in 1.0: the export file, the embedded sample islands (`kind = island_snapshot`), and daily/named backups (`kind = island_full`). The local current save (docs/39) is a separate envelope, but the `SNAP` and `PRIV` contents are derived from the same schemas.

### 4.2 Header, `IslandSnapshot`, `PRIV`

```json
{
  "header": {
    "kind": "island_full",
    "saveVersion": 3,
    "contentVersion": "1.0.0",
    "appVersion": "1.0.2",
    "platform": "ios",
    "exportedAt": 0,
    "island": {
      "name": { "kind": "picker", "picker": { "adjId": "nick.adj.sunny_01", "nounId": "nick.noun.harbor_01" }, "nameStatus": "picker_ok" },
      "emblem": { "glyphs": ["emblem.glyph.wave_01", "emblem.glyph.tower_01", "emblem.glyph.star_01"], "bg": 7 }
    },
    "as": 12,
    "playTimeSec": 21600,
    "objectCount": 640,
    "thumb": "<webp, <= 24 KB>"
  },
  "SNAP": {
    "snapshotFormat": 1,
    "island": {
      "parcels": [], "terrain": {}, "paint": {}, "theme": "theme.tropical_01",
      "zones": [{ "cells": [], "ambience": "music" }],
      "objects": [{ "uid": "o_1", "assetId": "deco.garden.bench_01", "pos": [128, 0, 96], "rot": 90, "scale": 4, "colors": [3] }],
      "buildings": [{ "uid": "b_1", "assetId": "bld.home.house", "level": 2, "spec": null, "skin": null }],
      "level": 12, "dayPhase": "sunset"
    },
    "creations": [{ "id": "cr_0012", "name": {}, "parts": [], "graph": [], "anim": [], "bakedHash": "…" }],
    "drawings": [],
    "character": { "parts": {}, "colors": {}, "pose": null },
    "pets": [{ "species": "pet.cat_01", "cosmetics": [] }],
    "residents": [{ "npcId": "npc.visitor_01", "seed": 4411 }],
    "publishablePlans": ["cr_0012"]
  },
  "PRIV": {
    "player": { "playerId": "p_7f3c…", "settings": {} },
    "inventory": { "recipes": [], "materials": {} },
    "wallet": { "currencies": { "cur.soft.sikke": 0, "cur.play.ilham": 0, "cur.premium.inci": 0 } },
    "progress": { "cp": 0, "affinities": {}, "research": [], "quests": {}, "collections": {}, "achievements": {} },
    "plans": [], "outfits": [], "palettes": [],
    "localLabels": { "zones": {}, "pets": {}, "outfits": {}, "backups": {} },
    "sync": { "seq": 412, "vv": {}, "lineage": [] },
    "integrity": { "scheme": "hmac-sha256-v1", "counters": {}, "flags": [] },
    "lastExportAt": 0, "lastExportSeq": 0
  }
}
```

`SNAP` rules:

- `zones[].ambience` is the zone's music/ambience type; the zone **name** is not in `SNAP` (it is in `PRIV.localLabels`).
- `pets[]` are nameless.
- `island.level` (Island Level, AS) is in `SNAP` (needed for sample islands and the visit budget); in 1.5 it is **not shown** on the friend card (docs/29 §3.8).
- `SNAP` alone is enough to draw the island completely: it can be loaded without `PRIV`.
- `SNAP` contains no `playerId`, `deviceId`, currencies, inventory or settings (the validator checks with a field allowlist).
- `deriveSnapshot(state, { includeDrawings })`: if `includeDrawings = false`, `drawings` comes back empty and drawing references are converted to a "plain" marker (docs/32 §3.8).

`PRIV` rules:

- There is **no** entitlement cache (it is read from the store).
- `player.settings.relaxations` (parental relaxations, K14) is in the file (for the OS backup scenario) but is not applied on `.minik` **import** (§3.5 step 6).
- Pearls (İnci) in `wallet.currencies` are local in 1.0; in 1.5 they are read only when the wallet is created (docs/40 §3.6).

Full schemas: docs/47.

### 4.3 Local records

```json
{
  "DeviceRecord": { "deviceId": "d_a91e…", "installSalt": "<32 bytes>", "createdAt": 0, "vendorCheck": null },
  "ImportReport": {
    "outcome": "ok | rejected", "reason": null, "kind": "island_full",
    "quarantined": 2, "legacyParts": 0, "droppedNames": 1, "unverified": false, "flags": []
  },
  "BackupHint": { "lastExportAt": 0, "lastExportSeq": 0, "lastHintAt": 0, "muted": false }
}
```

---

## 5. Failure modes

| Case | Cause | Prevention | Detection | Recovery |
|---|---|---|---|---|
| The store was opened without a network | airplane mode | the store is only in the Parent area | plugin `offline` | owned items are shown; purchase buttons are disabled |
| A code path waits on the network | bug | lint + contract tests + airplane mode bot | CI | build error |
| Disk full during export | no space on the device | space check before generation (file size x 2) | write error | the temporary file is deleted; "no space" pictogram; the game save is not affected |
| The app closed during export | user/OS | the file is produced under `tmp/` | launch cleanup | the temporary file is deleted |
| Share sheet canceled | user | — | `dismissed` | `lastExportAt` is not updated |
| The imported file is truncated | incomplete download/transfer | section digests | step 3 | rejected `corrupt`; the current island is untouched |
| The file was modified | manual editing | MAC | step 4 | continue with a warning; schema/budget/sanity decide |
| Compression bomb | malicious file | output caps, streaming decompression | step 5 | rejected `too_large` |
| Giant object count | tampering | absolute caps | step 9 | rejected `over_budget`; no crash |
| Some objects are invalid | corruption, version difference | per-object validation | step 10 | quarantine; the island loads; report |
| Restore was interrupted | process killed | atomic replacement; backup first | temporary file at launch | either the old or the new save is complete; no half state |
| An old file was restored by mistake | user | comparison screen + "older" warning | — | go back via the "before import" backup |
| OS backup quota exceeded (Android) | large island + Diary images | backup set budget | backup set size measurement | ordered exclusion; "partial" notice in the Parent area |
| The save restored from OS backup is from a newer app version | an old app version is installed | — | `saveVersion` | read-only warning + "update" (plan §7.4); never overwritten |
| `deviceId` came with the backup | wrong configuration / transfer behavior | exclusion + local vendor ID check | launch comparison | new `deviceId`; `lineage` |
| The "exclude from backup" attribute was lost (iOS) | the directory was recreated | set it again on every launch | attribute read | set again |
| A content pack hash does not match | pack corruption | hash at build time and on first use | `ensurePack` | placeholder; diagnostics |
| The clock was set back | user | no timers | date comparison | flag; the game does not change |
| Storage was cleared by the WebView | OS memory/storage pressure | persistent data is not kept in WebView storage | — | not affected |
| Fell through to the recovery screen | all local copies corrupt | multi-layer backups | launch order | import a `.minik` / export the raw file + support code / start fresh |

---

## 6. Tests and acceptance criteria

**Airplane mode (`OFF-Cxx`)**

| ID | Criterion |
|---|---|
| OFF-C01 | The first-60-minutes bot completes from start to finish with all network requests blocked (Playwright: offline context + all routes aborted) |
| OFF-C02 | In the same run, the number of network requests attempted from the WebView is 0 (request log) |
| OFF-C03 | All `Local*/Null*/Bundled*` service methods resolve within 50 ms |
| OFF-C04 | Bundle scan: no remote addresses outside the allowlist |
| OFF-C05 | Lint: 0 uses of forbidden network APIs and `navigator.onLine` |
| OFF-C06 | Real device, airplane mode, clean install: first launch <= the cold start budget; full gameplay (iOS and Android min device) |
| OFF-C07 | Real device, network on, monitored through a proxy: over 30 min of play, 0 non-store/non-OS requests from the app process (plan §16) |
| OFF-C08 | Event ending in airplane mode: token conversion is correct at the next launch (plan §9 edge scenario) |

**Import/export (`IMP-Cxx`)**

| ID | Criterion |
|---|---|
| IMP-C01 | Round trip: export -> restore on a clean device -> state hash equal (excluding `deviceId`, `seq`, `lineage`, entitlement cache) |
| IMP-C02 | iOS -> Android and Android -> iOS round trips are equal |
| IMP-C03 | An `island_snapshot` file has no `PRIV`, and `SNAP` passes the field allowlist (byte scan: no `playerId`, no `deviceId`) |
| IMP-C04 | A golden file for every rejection code; the validator returns the correct code |
| IMP-C05 | Fuzzing: 10,000 randomly corrupted files -> no exceptions, no allocation above the caps, the current save byte-identical |
| IMP-C06 | File with 1 million objects -> `over_budget`, <= 2 s, no crash |
| IMP-C07 | Process kill at every write step of a restore -> at launch either the old or the new save is complete |
| IMP-C08 | Every old `saveVersion` golden file imports (migration chain) |
| IMP-C09 | Newer `saveVersion`/`contentVersion` -> rejected, the current save untouched |
| IMP-C10 | After a restore, the device's `GuardianSettings` value is unchanged |
| IMP-C11 | A file with a corrupted MAC but correct section digests -> accepted with a warning, marked `unverified` |
| IMP-C12 | Invalid objects are quarantined, the rest of the island is loaded |

**OS backup (manual, on device; G10)**

| Scenario | Criterion |
|---|---|
| iOS: iCloud backup -> reset device -> restore | the island came back; new `deviceId`; no album (expected) |
| iOS: direct device-to-device transfer | the island arrived; `deviceId` behavior documented; local vendor ID check active if needed |
| Android: cloud backup -> new device | same |
| Android: device-to-device transfer | same |
| Android: synthetic backup set > 20 MB | ordered exclusion works; `save/` is in the backup |
| Old app version + new save | read-only warning; no overwrite |

**Content (`CNT-Cxx`)**

| ID | Criterion |
|---|---|
| CNT-C01 | `getManifest` is synchronous and every pack has a hash |
| CNT-C02 | Corrupt pack -> placeholder, the game continues |
| CNT-C03 | (fake CDN) a manifest with an invalid signature is ignored, the previous manifest is used |
| CNT-C04 | (fake CDN) connection drop mid-download -> a partial pack is not used |

**Acceptance criteria (1.0)**

1. OFF-C01–C08, IMP-C01–C12, CNT-C01–C02 green.
2. All six OS backup scenarios passed and their results are documented.
3. The Parent area has the "Adan bu cihazda saklanır" ("Your island is stored on this device") notice and the export entry.
4. A full backup of an island with 5,000 objects is produced on the min device in <= 3 s, file <= 1.5 MB (excluding the Island Diary).
5. Import validation for 5,000 objects on the min device <= 1.5 s.

---

## 7. Dependencies

| Document | Relationship |
|---|---|
| docs/39 | save envelope, snapshot writing, local backups, migration chain, launch recovery order |
| docs/40 | `vv`/`seq`/`lineage`, sanity validator, conflict card component, cloud backups |
| docs/42 | container MAC, `integrity`, entitlement cache, parent gate, parser hardening |
| docs/29 | visit mode, sample islands |
| docs/30 | `ShareGateway`, Blueprint envelope (a separate format) |
| docs/32 | local labels in the `SNAP`/`PRIV` split, re-filtering of names, drawings |
| docs/33 | `GuardianSettings`, "Verilerimi sil" ("Delete my data") |
| docs/28 | embedded event calendar, event ending while offline |
| docs/48 | content build pipeline, manifest generation |
| docs/46 | platform layer (Filesystem, Lifecycle), service registry, lint rules |
| docs/63 | Island Diary images |
| docs/47 | `IslandSnapshot`, `ImportReport`, container header schemas |
| docs/64 | release checklist: airplane mode, network monitoring, backup tests |

---

## 8. New constants (proposed)

| Constant | Value | Note |
|---|---|---|
| Container `magic` / version | `MNKA` / 1 | — |
| File size cap | 24 MB | — |
| Deflate output cap | `SNAP` 24 MB, `PRIV` 8 MB | — |
| MessagePack limits (island) | depth 16; collection 65,536; total nodes 2,000,000 | — |
| Absolute logical object cap | 20,000 | 1.0; the plan leaves the 10k+ target to 2.0; reconciled with docs/37 |
| Absolute Creation cap | 1,000 | reconciled with docs/14 |
| Header thumbnail | <= 24 KB WebP | — |
| Full backup target size | <= 1.5 MB (5,000 objects) | verified against the save size budget (docs/39) |
| Backup generation time | <= 3 s (min device, 5,000 objects) | measured on device |
| Import validation time | <= 1.5 s (min device, 5,000 objects) | measured on device |
| "Before import" backups | at most 3 | — |
| OS backup set target | <= 20 MB (Android quota 25 MB) | verified on device |
| Daily backups included in the OS backup | newest 2 | — |
| Named backups included in the OS backup | newest 3 | — |
| Backup suggestion condition | >= 7 days and >= 60 min of play and progress | plan §14 "weekly" |
| Backup suggestion frequency | at most 1 per 7 days | — |
| Service resolution time (local) | <= 50 ms | contract test |
| Network monitoring test duration | 30 min of play | plan §16 |
