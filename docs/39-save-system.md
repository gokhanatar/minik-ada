# 39 — Save System

> Scope: 1.0 = local save (snapshot + command journal), atomic writes, startup recovery, migration chain, quarantine, daily/named/safety backups, `.minik` export/import, OS backup compatibility. 1.1–1.2 = backup layout slots (same snapshot format). Online (1.5+) = the same file is uploaded to the cloud; the `sync` and `integrity` fields come into use and a conflict screen is added (docs/40). 2.0 = multi-island payload; the container format does not change.

## 1. Purpose and principles

1. **The player never loses their island.** The process can die at any write step; whichever step it dies at, a consistent state is found at startup.
2. **A save operation can fail.** The result of every write call is checked; failure is visible and recoverable.
3. **A single corrupt item cannot take down the island.** The corrupt object goes to quarantine and the island loads (plan §7.8).
4. **Never overwrite silently.** A save from a newer version, a save from another device, an imported file: in every case the current state is backed up first.
5. **Deterministic writes.** Same state -> same payload bytes (encode-decode-encode is byte-identical). Required for testability and for 1.5 sync.
6. **WebView storage is not trusted.** Saves live only on the local file system; IndexedDB holds only a reproducible cache.
7. **No manual "save" button.** Autosave + "Anlık yedek al" ("Take a quick backup", a named backup). The player never has to think "if I don't save, it will be lost" (plan §12).

## 2. Decisions

| Decision | Effect |
|---|---|
| K9 | Journal = command journal; undo, save and the 1.5 op-log are the same mechanism |
| K8 | The payload is entirely integers; byte-identical rewrites are possible |
| K0, K12 | No cloud in 1.0: the "cloud" branch of the recovery tree returns an empty service; the tree itself does not change |
| K11 | Purchase entitlements in the save are a cache; the store is the source of truth; they are not included in exports |
| K15 | No game logic in the save depends on timestamps; turning the clock back cannot corrupt the save |
| Plan §7.4 | The format, the last 3 snapshots + 7 daily backups, the startup order and the migration principle are detailed in this file |
| Plan §4.10 | The last 20 undo steps are in the payload; the Recycle Bin is in the payload; a safety snapshot is taken before bulk operations |
| Plan §7.5 | `.minik` file, OS backup, `integrity` field |

## 3. Rules and flows

### 3.1 File layout

Root: the app data directory (iOS `Library/Application Support/minik/`, Android `files/minik/`). Everything is accessed through the `Storage` interface (docs/46 §3.8).

```
minik/
  slot0/
    snap-<seq>.mks              snapshot; the newest 3 are kept
    journal-<baseSeq>.mkj       command journal; from the oldest kept snapshot onward
    daily/day-<YYYYMMDD>.mks    daily backup; 7 of them
    named/<n>-<seq>.mks         "Take a quick backup"; at most 5, deleted by the player
    safety/<seq>.mks            before a bulk operation / import / restore; at most 3
    corrupt/<ad>.bad            copies of files found to be corrupt; at most 3, for support
    photos/                     Island Diary photos (JPEG), linked from the payload by file name
  meta.json                     hint file (not authoritative): last seq, last successful write, app build
  device/                       NON-BACKED-UP directory: deviceId, installSalt, entitlement cache (docs/41 §3.2, docs/42 §4); used to detect a device change (3.12)
  diag/diag.log                 diagnostic ring log (256 KB x 2 files)
  cache/                        thumbnails, bake cache, icon atlas; NOT BACKED UP, deletable
```

Rules: `slot0` is the single profile slot (1.0); the directory name is reserved for multiple profiles in the future. File names are ASCII only; `seq` is a 12-digit zero-padded decimal (sort order = lexicographic order). `cache/`, `diag/` and `device/` are excluded from the OS backup (full scope list in docs/41 §3.2).

### 3.2 Snapshot container (`.mks`) — byte level

Multi-byte integers are little-endian. Total = 96-byte header + payload + 72-byte trailer.

| Offset | Size | Field | Description |
|---|---|---|---|
| 0 | 4 | `magic` | ASCII `MNKS` (4D 4E 4B 53) |
| 4 | 2 | `containerVer` | container version, 1 in 1.0. Incremented if the header layout changes |
| 6 | 2 | `flags` | bit0 payload is deflated; bit1 HMAC present; bit2 originates from an export; bit3 safety backup; the rest 0 |
| 8 | 4 | `saveVersion` | payload schema version (migration key) |
| 12 | 4 | `contentVersion` | `major << 20 \| minor << 10 \| patch` |
| 16 | 4 | `appBuild` | build number of the app that wrote it |
| 20 | 8 | `createdAtMs` | when the profile was created (Unix ms) |
| 28 | 8 | `writtenAtMs` | when this file was written (informational; not used in logic) |
| 36 | 16 | `deviceId` | raw UUID bytes |
| 52 | 8 | `seq` | the last command sequence number contained in the payload |
| 60 | 4 | `payloadLenStored` | payload length on disk |
| 64 | 4 | `payloadLenRaw` | inflated payload length (deflate bomb protection) |
| 68 | 4 | `payloadCrc` | CRC-32C over the stored payload bytes |
| 72 | 16 | `playerId` | raw UUID bytes |
| 88 | 4 | `reserved` | 0 |
| 92 | 4 | `headerCrc` | CRC-32C, bytes 0..91 |
| 96 | N | `payload` | MessagePack (`SaveRoot`, docs/47 §4.2.1), raw deflate if bit0 |
| 96+N | 32 | `sha256` | over bytes 0..96+N-1 |
| +32 | 32 | `hmac` | HMAC-SHA-256(`sha256`), key per 3.2.2; zero if bit1 is not set |
| +64 | 4 | `endMagic` | ASCII `SKNM` |
| +68 | 4 | `totalLen` | total length of the file; detects truncated files |

All of the fields in plan §7.4 (`{saveVersion, contentVersion, createdAt, deviceId, seq, checksum, payload}`) are in the header; version and integrity decisions can be made without opening the payload.

#### 3.2.1 Payload encoding rules (for byte identity)

| Rule | Value |
|---|---|
| Format | MessagePack; map keys are written **in the schema's declaration order** (not alphabetical; fixed) |
| Integers | shortest MessagePack representation; the encoder throws if a floating-point type is written |
| Array order | `objects` by ascending `uid`; sets (`recipes`, `done`, `found`) in ascending numeric order; `idTable` in insertion order |
| Unknown fields | at the end of the containing map, ascending by key name |
| Optional empty fields | not written (no `undefined` keys; `null` only where the schema allows `null`) |
| Text | UTF-8, NFC-normalized |
| Compression | raw deflate, fixed level (`DEFLATE_LEVEL`), pinned library version; if the library is updated, the golden file test catches byte differences |
| Byte-identity scope | **payload** only; `writtenAtMs` is in the header and does not affect the payload (`meta.writtenAt` is populated from the header, not written to the payload) |

#### 3.2.2 Integrity layers

| Layer | What it catches | Note |
|---|---|---|
| `headerCrc` | header corruption | the first 96 bytes read are enough |
| `payloadCrc` | disk/transfer corruption | fast; before inflating |
| `totalLen` + `endMagic` | truncated (partially written) file | |
| `sha256` | any unintentional change; the digest reported to the server in 1.5 | enters the `integrity.prevHash` chain |
| `hmac` | simple tampering | key = HKDF(a constant embedded in the app, `playerId`). A deterrent, not a guarantee (plan §7.5). If the HMAC does not match, the save **still loads** and `integrity.tampered = true` is set; no enforcement in 1.0 |
| Zod schema | structural invalidity | item-level quarantine |
| Plausibility check | a state that matches the schema but is impossible | 3.6.3 |

### 3.3 Command journal (`.mkj`) — byte level

File header (40 bytes):

| Offset | Size | Field |
|---|---|---|
| 0 | 4 | `magic` ASCII `MNKJ` |
| 4 | 2 | `containerVer` = 1 |
| 6 | 2 | `flags` = 0 |
| 8 | 4 | `saveVersion` |
| 12 | 8 | `baseSeq` (the `seq` of the snapshot it builds on) |
| 20 | 16 | `deviceId` |
| 36 | 4 | `headerCrc` (bytes 0..35) |

Followed by consecutive records:

| Field | Size | Description |
|---|---|---|
| `len` | 4 | length of `kind` + `body` |
| `seq` | 8 | sequence number of this transaction; must be exactly 1 greater than the previous one |
| `kind` | 1 | 1 = command transaction, 2 = session start, 3 = snapshot marker, 4 = undo/redo |
| `body` | len-1 | MessagePack, uncompressed |
| `crc` | 4 | CRC-32C (`len` through the end of `body`) |

`kind = 1` body: `[gestureId, gameMs, [[type, payload], ...], check]`. Only **root commands** are written; derived commands (docs/46 §3.3) are regenerated deterministically during replay. `check = [objectCount, coins, cp]` is a cheap summary compared after replay.
`kind = 2` body: `[appBuild, contentVersion, wallMs]`.
`kind = 3` body: `[snapshotSeq]` (that snapshot became durable).
`kind = 4` body: `[dir, gestureId, gameMs, check]` (`dir` 0 undo, 1 redo); the inverse commands are taken from the `undo` stack in the state.

Truncated tail rule: when reading, if `len` runs past the end of the file or `crc` does not match, that record and everything after it are **ignored**; the valid prefix is used. This is a normal situation (the process died while writing), not an error.

### 3.4 Atomic write order

Snapshot write (triggers in 3.5):

| Step | Work | If the process dies at this step |
|---|---|---|
| 1 | Main thread: take the state reference (`S = seq`). The state is immutable, so no lock is needed. A new journal is created with the `journal-S.mkj` header and fsynced; subsequent commands are written there | Old snapshot + old journal are intact; the empty new journal is harmless |
| 2 | Disk space check: if free space is not >= `2 x lastFileSize + DISK_MARGIN`, go to 3.9 | Nothing was written |
| 3 | Worker: `SaveRoot` -> MessagePack -> deflate -> CRC/SHA/HMAC -> a single byte array | In memory; no change on disk |
| 4 | Write fully to `snap-S.mks.tmp` | Leftover `.tmp`; deleted at startup |
| 5 | fsync the file | `.tmp` may be incomplete; deleted at startup |
| 6 | Read back: verify header + `totalLen` + `payloadCrc` (only header and trailer on the min device) | Leftover `.tmp` |
| 7 | `rename(snap-S.mks.tmp -> snap-S.mks)` (same directory, atomic) | Either the old name or the new name; both are consistent |
| 8 | fsync the directory | The rename may be lost; then it is the step 4–5 situation |
| 9 | Append a `kind=3` marker record to the old journal (informational) | Harmless |
| 10 | Pruning: `snap-*` files other than the newest 3, and journals whose `baseSeq` < the `seq` of the oldest kept snapshot, are deleted | Extra files remain; removed at the next pruning |
| 11 | Update `meta.json` (tmp + rename) | The hint stays stale; startup scans the directory and does not trust the hint |

Core invariant: **at any moment there is at least one fully verifiable snapshot on disk, with an unbroken journal chain onward from it.** Deletion is always the last step.

Journal appends:

| Rule | Value |
|---|---|
| When | queued immediately after each root command transaction is applied, within the same frame |
| Writing | records are accumulated in memory and written and fsynced with a single `append` call every `JOURNAL_FLUSH_MS` or every `JOURNAL_FLUSH_RECORDS` records |
| Immediate fsync | "important" commands: finishing/naming a creation, unlocking a parcel, constructing/upgrading a building, research, purchase delivery, saving/deleting a Blueprint, import |
| Going to background | pending records are written + a snapshot is started |
| Worst-case loss | unimportant commands (moving, painting) within the last `JOURNAL_FLUSH_MS` |
| Error | if `append` fails, retry 3 times (100/300/900 ms); if it still fails, section 5 "Journal cannot be written" |

Native layer requirement: the stock Capacitor Filesystem plugin provides no fsync, no atomic rename guarantee and no free-space query. Therefore the native implementation of the `Storage` interface is a thin custom plugin: `writeAtomic(path, bytes)`, `append(path, bytes, sync)`, `read(path, offset?, len?)`, `rename`, `remove`, `list`, `stat`, `freeSpace()`. Binary data crosses the bridge as base64; the cost is acceptable for a 1 MB snapshot, and journal records are small. Measured in Phase 2.

### 3.5 Snapshot + journal policy

| Trigger | Condition |
|---|---|
| Periodic | >= `SNAPSHOT_INTERVAL_S` since the last snapshot and at least 1 command |
| Going to background | the `Lifecycle.pause` event; within the time the operating system allows (target <= 1.5 s) |
| Important event | the important-command list in 3.4; thinned out with `SNAPSHOT_MIN_GAP_S` if they arrive back to back |
| Journal growth | journal >= `JOURNAL_ROTATE_BYTES` or >= `JOURNAL_ROTATE_RECORDS` |
| Mode exit | exiting the Creation Editor, exiting photo mode |
| Player | "Take a quick backup" (an additional copy under named/) |

One write at a time: if a new trigger arrives while a write is in progress, a "dirty" flag is set, and a single new write starts after the current one finishes (the queue does not grow).

Backup types:

| Type | When | Count | Deletion |
|---|---|---|---|
| Rotating snapshot | the 3.5 triggers | 3 | automatic, oldest first |
| Daily backup | the first successful snapshot of each device calendar day is copied under `daily/` | 7 | automatic; if the device date has been turned back, no new day is created and existing ones are not deleted |
| Named | at the player's request (no parent area needed) | 5 | by the player only; when full, confirmation to replace the oldest |
| Safety | bulk operations such as "Bölgeyi temizle" ("Clear zone"), import, restore from backup, before a migration | 3 | automatic, oldest first |
| Weekly suggestion | once every 7 play sessions, a gentle "take a backup" suggestion (export); `settings.backupNudge` | — | — |

Restore (Settings, behind the parent gate; plan §5.4; illustrated, two-step confirmation): chosen backup card (thumbnail, AS, object count, date) -> the current state goes under `safety/` -> the chosen backup is written as a snapshot with a new `seq` -> reload. A restore can itself be undone (from the safety backup).

### 3.6 Startup recovery decision tree

```
A0  Scan the slot0 directory; delete *.tmp files; sort the snap-* list by seq descending
A1  No candidates?
      look for the newest valid file in osbackup/ (returning from an Android OS backup), daily/, named/, safety/ -> if found, go to A2 with that file
      otherwise: SyncService.fetchLatest() (1.0: NullSync -> none)
      otherwise: does device/ exist?
         no   -> first install: create a new profile (playerId, deviceId), the tutorial starts
         yes  -> played before but no save -> RECOVERY SCREEN (3.6.4)
A2  For the candidate file, in order:
      a) size >= 168 and endMagic/totalLen match?           no    -> CORRUPT
      b) headerCrc                                          no    -> CORRUPT
      c) containerVer <= supported                          no    -> NEWER_VERSION
      d) saveVersion <= what the app knows                  no    -> NEWER_VERSION
      e) payloadCrc, payloadLenRaw <= RAW_MAX, inflate      error -> CORRUPT
      f) MessagePack decode                                 error -> CORRUPT
      g) if saveVersion < current, migration chain (3.7)    error -> CORRUPT (the file is not touched)
      h) top-level schema (root envelope)                   error -> CORRUPT
      i) item-level schema: invalid items go to quarantine (3.8)
      j) plausibility check (3.6.3): fixable issues are fixed, the rest go to quarantine
      k) objects count > OBJECTS_HARD_MAX                   -> REJECT (counts as CORRUPT, no crash)
A3  CORRUPT -> copy the file under corrupt/, write to diagnostics, move on to the next candidate (A2)
    NEWER_VERSION -> 3.6.2
A4  Valid snapshot X found: roll forward
      sort journals with baseSeq >= X.seq by ascending baseSeq; is the seq chain unbroken from X.seq+1?
      each record: crc -> decode -> validate the command -> apply -> compare check
      crc/len corrupt      -> stop there (truncated tail, normal)
      validation rejected  -> stop there, skip the remaining records, "replay_stop" to diagnostics
      check mismatch       -> stop there, the state up to the previous transaction is valid
      gap in the seq chain -> stop before the gap
A5  If the newest candidate was corrupt and we fell back to an older X: the journal chain from X onward is still on disk
    (the 3.4 step 10 rule) -> in most cases the latest state is still reached
A6  After loading: immediately write a new snapshot (new seq) and open a new journal.
    If the quarantine is non-empty or we fell back to an older island, show the player a single illustrated info card (3.8)
```

Classes: CORRUPT (`BOZUK`), NEWER_VERSION (`YENİ_SÜRÜM`), REJECT (`REDDET`).

#### 3.6.1 Time budget

| Work | Min device target |
|---|---|
| Directory scan + header reads | <= 30 ms |
| Read 1 MB snapshot + CRC + inflate + decode | <= 250 ms |
| Schema + plausibility (5,000 objects) | <= 150 ms |
| Journal roll-forward (2,000 records) | <= 300 ms |
| Total (part of the cold-start budget, plan §7.6) | <= 800 ms |

#### 3.6.2 Save from a newer version (older app)

| Step | Behavior |
|---|---|
| Detection | `containerVer` or `saveVersion` is greater than what the app knows |
| Writing | **forbidden**; the file and its journal are not touched, no pruning |
| Screen | illustrated "update" card + store link (behind the parent gate) |
| Playability | even if an older, readable snapshot exists, play does **not** continue with it (progress would fork); read-only browsing is not offered either, because the payload cannot be decoded |
| Why it happens | rolling back to an older app version from an OS backup, moving from a beta to the store version |

#### 3.6.3 Plausibility check (on load, pure function)

| Code | Check | Fix |
|---|---|---|
| P01 | `uid` is unique, `nextUid > max(uid)` | renumber, update references |
| P02 | every object is inside an unlocked parcel | "Store" (material refund) |
| P03 | scale/rotation fits the definition's class | clamp to the nearest allowed value |
| P04 | materials `[0, cap]`, currencies `>= 0`, Inspiration `<= cap` | clamp, `integrity` note |
| P05 | `ref` resolves (content or creation) | remap -> legacy mesh -> placeholder; quarantine if the creation is missing |
| P06 | `Creation` module depth <= 3, no cycles | the part that forms the cycle goes to quarantine |
| P07 | no unsupported parts in a `finished` creation | `state = draft`, copies on the island stay in place (baked mesh is preserved) |
| P08 | buildings are unique, `BuildingState` matches the building object | orphan states are deleted; a building without a state gets L1 |
| P09 | `level` consistent with `cp` (AS threshold formula) | `level` is recomputed from `cp` |
| P10 | Detail Points `used` = computed value | recompute; if over the cap, objects stay and new placement is disabled (no penalty) |
| P11 | no hard overlaps (INTERSECTING/OCCUPIED) | left untouched, written to diagnostics (trace of an old bug; do not break the player's work) |
| P12 | terrain level -1..3, neighbor difference rules | invalid cells set to 0, paint preserved |
| P13 | collection/quest references exist | orphan entries are skipped (not deleted, `passthrough`) |
| P14 | `trash` <= 200, `undo` <= 20, `ledger` <= 200 | the oldest are discarded |
| P15 | total objects <= `OBJECTS_HARD_MAX` | load rejected (A2.k) |

Principle: a fix that changes what the player sees (P02, P07) is reported with an illustrated info card; there is no silent deletion.

#### 3.6.4 Recovery screen

When no valid save can be found (last branch of A1): (1) a calm, illustrated explanation; (2) a **support code** (8 characters: app build + error class + short digest); (3) "Ham dosyaları dışa aktar" ("Export raw files") (parent gate; `slot0` + `corrupt/` + `diag/` in a single zip, system share sheet); (4) "Restore from a `.minik` file"; (5) "Yeni ada başlat" ("Start a new island") (two-step confirmation; the old files remain under `corrupt/` and are not deleted). A crash or a blank screen is not acceptable.

### 3.7 Migration chain and golden files

| Rule | Description |
|---|---|
| Unit | `migrations[n]`: `(raw: unknown) -> unknown`; `saveVersion n -> n+1`. Pure; uses no time/randomness and does not look at the content pack |
| Input | the decoded plain object (**before** Zod); a migration reads the old schema with its own small guards |
| Output | a plain object conforming to the next version's schema; the current Zod schema is applied at the end of the chain |
| Chain | in order from `saveVersion` to the current version; no skipping |
| Immutability | a released migration is **never changed**; if it has a bug, a new version + a new migration |
| When the version increments | removing/renaming a field, a change of meaning, array -> map conversion, a change of encoding order. Merely adding an optional field does not increment the version |
| File on disk | migration happens in memory; the original file is copied under `safety/`, then the new version is written with a new `seq` |
| Journal | a journal with an old `saveVersion` header cannot be replayed through the old code path **before** migration. Rule: on the first launch after an app update, if an old-version journal exists, its records are replayed through the command-level compatibility table (`commandCompat[n]`); if there is no table, the journal is skipped and written to diagnostics. Because a snapshot is always taken when going to the background, this path only runs in the "crash + immediate update" case |
| Content compatibility | a `contentVersion` difference is not a migration: the `remapTo` table is applied at load (docs/48 §3.10) |
| Fallback | if a migration fails, the file is not touched and the next candidate is tried; if none succeeds, the recovery screen |
| Support horizon | all old versions; the chain is never trimmed ("it still loads 3 years later") |

Golden files (`packages/testkit/golden/`):

| Type | Content | Test |
|---|---|---|
| Version archive | at least 6 saves for every released `saveVersion`: new player, 1 hour, 30 days casual, max island (5,000 objects), with quarantine, 1.5 fields populated | on every build: load -> migrate -> schema -> plausibility; compare against the expected summary (AS, object count, material total, creation count) |
| Step pair | `vN.mks` and the expected `vN+1.json` | migration output equal field by field |
| Byte golden | a current-version save + the expected byte digest | encode-decode-encode is byte-identical; catches encoder/library changes |
| Corrupt set | truncated file, single-bit error (header/payload/trailer), wrong magic, deflate bomb, 1 million objects, empty file, header only | expected classification (CORRUPT / NEWER_VERSION / REJECT) and no crash |
| Blueprint archive | Blueprints from every `Blueprint.formatVer` and every content version | import + remap yields the expected part list |
| Export | `.minik` from every version | import; files produced on iOS and Android, cross-checked |

Rule: when a version is released, the release checklist does not close until that version's golden files are added to the archive (docs/64). Archive files are never deleted.

### 3.8 Quarantine

| Topic | Rule |
|---|---|
| Unit | a single item: an `IslandObject`, `Creation`, `Blueprint`, `Drawing`, `IslandZone`, or a `QuestState.active[]` entry |
| When | the item schema failed; plausibility could not fix it; baking failed twice in a row for that creation (at runtime) |
| Where | `SaveRoot.quarantine[]` (`QuarantineEntry`, docs/47 §4.2.15): the raw data is stored verbatim |
| Dependents | island objects using a quarantined creation are not deleted: they stay in place as a gray placeholder with a "legacy" label, keeping their footprint |
| To the player | a single illustrated card: "N things could not be repaired, they are kept safe" + a "Saklananlar" ("Kept items") shelf in the Notebook. Also shown in Kid Mode, with no scary language or colors |
| Restoring | quarantined items are revalidated at every launch and after every app update; if they pass, they are placed back (`flags.bit4`), or into the inventory/drafts if their spot is taken |
| Discarding | only if the player asks; if a refund is possible, the material refund is calculated |
| Cap | `QUARANTINE_MAX` items; if exceeded, the oldest unresolved ones are moved as files under `corrupt/` (so the payload does not bloat) |
| Many items | if more than `QUARANTINE_BULK_THRESHOLD` items enter quarantine in a single load, the file counts as CORRUPT and the previous snapshot is tried (a sign of systematic corruption) |
### 3.9 Low disk

| Level | Condition | Behavior |
|---|---|---|
| Normal | free space >= `DISK_WARN_MB` | — |
| Warning | free space < `DISK_WARN_MB` | evict `cache/` by LRU (thumbnails, baking); delete `corrupt/` and the oldest `safety/`; the daily backup copy is skipped |
| Critical | the pre-write check fails (3.4 step 2) | no snapshot is written; journal appends continue (small); a **persistent** "save pending" icon on the HUD; tapping it shows an illustrated explanation + a "free up space" guide |
| Journal cannot be written either | `append` fails after 3 attempts | the state continues in memory; the icon switches to its red variant; retried every `SAVE_RETRY_S` seconds; expensive/irreversible commands (unlocking a parcel, upgrades, purchase delivery) are **disabled** and an illustrated reason is shown; creative actions stay available |
| Recovery | a write succeeds | the icon disappears and a full snapshot is taken immediately |

Never deleted under any circumstances when freeing space: the newest 3 snapshots, the journal chain, `named/`, `photos/`.

### 3.10 Export file (`.minik`)

Purpose: protection against device change/loss (plan §7.5) and the visit payload (plan §7.10). A single file, two sections.

The container format (byte level: `MNKA` magic, uncompressed header, section table, trailer MAC), the `kind` values (`island_full` / `island_snapshot`) and the section schemas are defined in **docs/41 §4.1–4.2**; this file does not repeat the format. Mapping of the sections to `SaveRoot`:

| `tag` | Content | Required |
|---|---|---|
| `SNAP` | `IslandSnapshot` (docs/47 §4.2.14): island, creations used, drawings, character appearance. **This is exactly the visit payload** | yes |
| `PRIV` | the rest of `SaveRoot`: inventory, Pearls (earned locally), quests, collections, research, Blueprints, animals, settings, Recycle Bin, `sync`, `integrity` | yes in a full backup (`island_full`); absent for a visit/sample island (`island_snapshot`) |
| header `thumb` | thumbnail (WebP, <= 24 KB) — in the file picker and on the import card | yes |
| `JRNL` | Island Diary photos (optional; increases the size) | no |

**Not** in the file: purchase entitlements and `PurchaseRecord` (restored from the store), `deviceId`, `installSalt`, the diagnostic log, caches, the `undo` stack (full list in docs/41 §3.4).

Signature: the HMAC key is bound to the app, not the device (`K_kap`, docs/42 §3.6); a file produced on iOS can be verified on Android. This is an integrity marker, not a confidentiality or identity proof.

Export flow (behind the parent gate; docs/41 §3.4): take a snapshot -> build the sections -> write `tmp/minik-ada-<tarih>.minik` -> read back and verify -> system share sheet -> delete the temporary file when sharing finishes.

Import flow (behind the parent gate):

| Step | Check | On failure |
|---|---|---|
| 1 | size <= `EXPORT_MAX_MB`, magic, section table within bounds | "file could not be read" card |
| 2 | section digests (SHA-256) | same |
| 3 | `saveVersion`/`containerVer` <= known | "update the app first" card |
| 4 | migration chain + schema + plausibility (same code as 3.6) | continue with quarantined items; reject on mass corruption |
| 5 | budget: object count, Detail Points, part budgets | reject if a cap is exceeded (no partial import; the island is a whole) |
| 6 | HMAC | if it does not match, **still accept**, `integrity.tampered = true` |
| 7 | preview card: thumbnail, AS, object count, play time; next to it, the current island's card | the player can back out |
| 8 | options: "**Visit** this island" (read-only visit, `Visit` is written) or "**Replace** my island with this one" (only if `PROF` is present) | — |
| 9 | replace: the current state goes under `safety/` + an automatic backup under `named/` -> the new state is written without the file's `deviceId`, using the current device's `deviceId` and `seq + 1`; `playerId` changes to the one in the file, and the old `playerId` is written to a `playerHistory` field similar to `deviceHistory` | on a write error, the old state stays in place |

### 3.11 Undo stack and persistence across sessions

The last `UNDO_PERSIST` (20) steps are stored in the payload (`SaveRoot.undo`). The stack is loaded at startup; each entry's inverse command is validated before it is applied, and an entry that fails is skipped (the stack does not break). The redo stack is not persisted across sessions.

### 3.12 OS backup and device change

| Topic | Rule |
|---|---|
| Included in the backup | iOS: all of `slot0/` + `meta.json`. Android (25 MB limit): only the last snapshot + profile + entitlement cache (`osbackup/`, docs/41 §3.8); Blueprints and backup history move with the export file (G0 decision) |
| Excluded from the backup | `cache/`, `diag/`, `corrupt/`, `safety/`, `device/` |
| iOS | files live under `Application Support`; exclusions use `isExcludedFromBackup` |
| Android | Auto Backup rules (`dataExtractionRules`): only `osbackup/` + `meta.json` included (25 MB limit) |
| New device detection | `slot0` exists but `device/` does not (restored from backup) -> generate a new `deviceId`, add the old one to `meta.deviceHistory`, `playerId` stays the same, `seq` continues, `sync.vector` gets a new entry |
| Same save on two devices (1.0) | they diverge without knowing about each other; in 1.5, a conflict screen once an account is linked (docs/40). In 1.0, an info line: "Adan bu cihazda saklanır" ("Your island is stored on this device") |
| If the app is deleted | without an OS backup the island is lost; hence the gentle weekly backup suggestion |

## 4. Data

Payload schema: `SaveRoot` and its sub-models in docs/47 §4.2. This file's own small structures:

```json
{
  "meta.json": {
    "hintVer": 1, "lastSeq": 8841, "lastSnapshot": "snap-000000008800.mks",
    "lastWriteOkAt": 1790000000000, "appBuild": 142, "saveVersion": 3,
    "pendingFailures": 0, "lowDisk": false
  }
}
```

```json
{
  "integrity": {
    "prevHash": "9c1d0b7e2a44f1836be07a5c92d4e0f1a6c3b8d97e5f20413a8b6c7d9e0f1a2b",
    "commandCount": 8841, "tampered": false,
    "earned": { "cur.soft.sikke": 4210, "cur.play.ilham": 1890, "cur.premium.inci": 35 },
    "spent":  { "cur.soft.sikke": 3870, "cur.play.ilham": 1828, "cur.premium.inci": 0 }
  }
}
```

Diagnostic log line (local; contains no free text or personal data):

```json
{ "t": 1790000000000, "sys": "save", "ev": "save_write_fail", "step": 5, "err": "ENOSPC", "seq": 8841, "free_mb": 12 }
```

Event names (per the docs/43 convention): `save_write_start`, `save_write_ok`, `save_write_fail`, `save_load_ok`, `save_load_fallback`, `save_load_corrupt`, `save_newer_version`, `save_migrate_ok`, `save_migrate_fail`, `save_quarantine_add`, `save_quarantine_restore`, `journal_append_fail`, `journal_replay_stop`, `export_write_ok`, `import_reject`, `import_ok`, `backup_restore_ok`.

## 5. Failure cases

| Case | Cause | Prevention | Detection | Recovery |
|---|---|---|---|---|
| Process dies during a write | crash, OS termination, battery | tmp + fsync + rename; deletion last | leftover `.tmp` at startup | the leftover is deleted; previous snapshot + journal |
| Device shuts down (partial sector) | power loss | fsync + trailer `totalLen` | `endMagic`/CRC | the previous snapshot |
| Corrupt bytes | storage error | CRC + SHA | A2 | next candidate; if none, the daily/named backup |
| Truncated journal tail | died while writing | per-record CRC | on read | the valid prefix is used |
| Gap in the journal sequence | file deleted/mixed up | `seq` chain | A4 | stop before the gap |
| Replay divergence | crash between app updates, determinism bug | always snapshot when backgrounded; `check` summary | `check` mismatch | stop at that point; `journal_replay_stop` to diagnostics |
| Save from a newer version | downgrade, restore from backup | — | header | no writes, update card |
| Migration failure | buggy migration, unexpected old data | golden file archive | exception/schema | do not touch the file, next candidate, support code |
| Low disk | storage full | pre-write check | `freeSpace`, `ENOSPC` | the 3.9 levels |
| Write permission/IO error | OS restriction, file lock | single writer, single process | error code | 3 retries + persistent icon |
| Deflate bomb / huge file | tampering, corrupt import | `payloadLenRaw` and `RAW_MAX` | header | rejected, no crash |
| Save with 1 million objects | tampering | `OBJECTS_HARD_MAX`; the streaming decoder sees the object count early | A2.k | rejected |
| Clock turned back | user/automatic time | logic relies on `seq` and game time | `writtenAtMs` < previous | only daily backup naming is affected |
| Not enough time in the background | the OS cut the time short | the journal is already written; the snapshot is optional | long journal on next launch | roll forward |
| Losing the current island on import | user error | mandatory automatic backup + two-step confirmation | — | restore from `named/` and `safety/` |
| Serialization under memory pressure | large island + low memory | in a worker, streaming; peak memory <= `3 x raw payload` | memory warning event | flush caches, retry the write once |
| Two writers racing | double trigger | single write queue, "dirty" flag | — | — |
| Photo file missing | user/OS cleanup | the payload holds only a reference | `stat` on load | empty frame on the Diary page; the page is not deleted |
| HMAC mismatch | tampering, key change | — | trailer | load, mark `tampered` |

## 6. Tests and acceptance criteria

| # | Test | Criterion |
|---|---|---|
| 1 | Kill injection: terminate the process before/after each of the 11 steps in 3.4 and in the middle of a journal append (unit level with a fake `Storage` + scripted on a real device) | at every point startup yields a consistent state; loss <= the last `JOURNAL_FLUSH_MS` |
| 2 | Corruption: random bit flips (header, payload, trailer, journal), 10,000 iterations | no crashes at all; correct classification; falls back to the previous valid state |
| 3 | Byte identity (property-based) | after a random command sequence, encode-decode-encode yields a byte-identical payload |
| 4 | Replay equivalence | snapshot X + journal replay = the payload of the direct state (byte-identical) |
| 5 | Golden files | the whole archive is green on every build; migrating from 2 versions back is a DoD item |
| 6 | Full disk: `freeSpace` 0 and `ENOSPC` injection at every step | no data loss; the icon appears; recovers by itself once space is freed |
| 7 | Save from a newer version | not a single byte is written (file digests unchanged) |
| 8 | 1 million objects, deflate bomb, empty file | rejected within <= 1 s, peak memory <= 150 MB |
| 9 | Export -> import on another platform (iOS <-> Android) | island byte-identical in `ISLD`; visual comparison within threshold |
| 10 | Restore from OS backup (both platforms) | the island comes back; new `deviceId`; same `playerId` |
| 11 | Quarantine: 1, 10, 500 corrupt objects in a synthetic save | 1 and 10: the island opens and the card is shown; 500: falls back to the previous snapshot |
| 12 | Timing: a 5,000-object island on the min device | load <= 800 ms; a snapshot write blocks the main thread for <= 4 ms |
| 13 | Going to background | in 100 out of 100 runs the journal is written; in >= 95 the snapshot completes |
| 14 | 30-day bot playthrough | file size growth is tracked; `slot0` total <= `SLOT_BUDGET_MB` |
| 15 | Undo persistence | after close-and-reopen, the last 20 steps can be undone |

Acceptance: 1–8 in CI on every build; 9–10 and 13 on device for every release candidate (docs/50); "0 data loss" is a vertical slice and 1.0 DoD criterion.

## 7. Dependencies

docs/46 (commands, events, `Storage`/`Lifecycle` interfaces, DI), docs/47 (payload schema), docs/48 (remap table, content version), docs/40 (cloud sync: `sync`, conflicts), docs/41 (offline), docs/42 (HMAC, plausibility, security), docs/38 (memory budget, cache LRU), docs/30 (Blueprint codes; same encoder), docs/49–51 (kill/corruption tests, save validator tool), docs/64 (golden file archiving item).

Conflicts/gaps with the plan (G0 status):

| # | Topic | Resolution |
|---|---|---|
| 1 | Startup order | Closed at G0: snapshot -> journal -> previous snapshot -> daily backup -> (1.5+ cloud) -> recovery screen. The cloud branch goes through `SyncService`; in 1.0 `NullSync` returns "none". The `named/` and `safety/` backups are tried at the same step as the daily backup |
| 2 | Capacitor Filesystem provides no fsync/atomic rename/free space | Closed at G0: a thin native `Storage` plugin providing these three is in the Phase 2 scope |
| 3 | Undo limit | Closed at G0: 100 steps in a session, 200 in the editor, the last 20 on close (not "unlimited") |
| 4 | `.minik` is both a full backup and a visit payload | one container, `SNAP` + an optional `PRIV` section (docs/41 §4.1) |
| 5 | The Recycle Bin's "7 days" requires a real calendar | measured in real time, but turning the clock back does **not** lengthen/shorten the period: an entry carries both `at` and `atPlayMs`; it is deleted only when both pass the threshold |
| 6 | The plan has no profiles for multiple children (siblings) on one device | the directory is reserved under the name `slot0`; the feature is out of scope, proposed for docs/57 |
| 7 | Whose `playerId` on import | the `playerId` in the file is kept (assumes the same player changing devices); when browsing for a visit, the current identity does not change |

## 8. New constants (proposed)

| Name | Value | Description |
|---|---|---|
| `HEADER_BYTES` / `TRAILER_BYTES` | 96 / 72 | `.mks` container constants |
| `JOURNAL_HEADER_BYTES` | 40 | `.mkj` header |
| `DEFLATE_LEVEL` | 6 | fixed; for byte identity |
| `SNAPSHOT_KEEP` | 3 | plan §7.4 |
| `DAILY_KEEP` | 7 | plan §7.4 |
| `NAMED_KEEP` | 5 | named backups |
| `SAFETY_KEEP` | 3 | safety backups |
| `CORRUPT_KEEP` | 3 | corrupt files kept |
| `SNAPSHOT_INTERVAL_S` | 60 | plan §7.4 |
| `SNAPSHOT_MIN_GAP_S` | 5 | thinning out important events |
| `JOURNAL_FLUSH_MS` | 1000 | journal batch write interval |
| `JOURNAL_FLUSH_RECORDS` | 20 | record threshold |
| `JOURNAL_ROTATE_BYTES` | 262144 (256 KB) | journal rotation |
| `JOURNAL_ROTATE_RECORDS` | 2000 | journal rotation |
| `SAVE_RETRY_S` | 10 | retry after a failed write |
| `OBJECTS_HARD_MAX` | 20000 | loader rejection limit (4x the 1.0 cap of 5,000) |
| `RAW_MAX` | 64 MB | inflated payload cap |
| `FILE_MAX` | 16 MB | stored file cap |
| `EXPORT_MAX_MB` | 24 | `.minik` cap (photos included); same as docs/41 §3.6 |
| `DISK_MARGIN` | 1 MB | extra headroom before a write |
| `DISK_WARN_MB` | 50 | warning level |
| `SLOT_BUDGET_MB` | 40 | `slot0` total target (excluding photos) |
| `PHOTOS_BACKUP_MAX_MB` | 15 | for the iOS backup budget; on Android photos are not backed up (G0) |
| `QUARANTINE_MAX` | 200 | quarantine cap in the payload |
| `QUARANTINE_BULK_THRESHOLD` | 100 or 10% of objects (whichever is smaller) | systematic corruption threshold |
| `UNDO_PERSIST` | 20 | plan §4.10 |
| `DIAG_LOG_BYTES` | 2 x 256 KB | diagnostic ring |
| `SAVE_LOAD_BUDGET_MS` | 800 | min device load budget |
| Support code length | 8 characters | recovery screen |
