# Data inventory (1.0)

> Scope: 1.0. `docs/64` O-04; `docs/39` §3.1 (file layout); `docs/42`; `docs/43` §3.8 (diagnostics). Code sources: `packages/core/src/save/paths.ts`, `packages/platform/src/web/idb-storage.ts`, `packages/platform/src/iap.ts`.

## 1. Summary

- Data leaving the device: **none** (measured by `apps/game/e2e/network.spec.ts`; 60-minute proxy monitoring on each release candidate, `docs/64` O-07).
- Personal data collected: **none**. Name, email, age, location, contact list, photo library access, advertising ID and device hardware ID are not used.
- Identifiers: `playerId` and `deviceId` are random values generated in-app with `crypto.randomUUID()`; they are not tied to hardware or to a person and never leave the device. These fields are stripped from exported `.minik` files and from blueprint codes (`snapshot-island.ts` `PRIVATE_KEYS`).

## 2. Data stored on the device

| # | Data | Location (web: IndexedDB; native: app data directory) | Contents | Personal? | Retention | Deletion |
|---|---|---|---|---|---|---|
| V-01 | Snapshot | `slot0/snap-<seq>.mks` | Game state (island, inventory, progress, settings) | No (island/label names given by the player may be free text; they stay on the device) | Last N snapshots (rotating) | "Verilerimi sil" ("Delete my data"), uninstall |
| V-02 | Journal | `slot0/journal-<seq>.mkj` | Commands since the last snapshot | No | Until the next snapshot | Same |
| V-03 | Daily backups | `slot0/daily/` | One snapshot per day | No | Limited number of days (rotating) | Same |
| V-04 | Named backups | `slot0/named/` | Backups taken manually by the player | No | Until the player deletes them | Same |
| V-05 | Safety copy | `slot0/safety/` | Copy taken before a risky operation (migration, import) | No | Until the next successful launch | Same |
| V-06 | Corrupt save quarantine | `slot0/corrupt/` | Unreadable files (for recovery and support) | No | Limited number | Same |
| V-07 | Save hint | `meta.json` | Last sequence number, version | No | Permanent | Same |
| V-08 | Device ID | `device/id` | Random UUID | No (random, cannot be linked) | Permanent | Same |
| V-09 | Entitlement cache | Inside the save (`wallet`/entitlements branch) | Unlocked product IDs, monthly spend total | No | Permanent; reconciled with the store at launch | Same; re-read via "Geri yükle" ("Restore") |
| V-10 | Diagnostics log | In-memory ring buffer + local file | Error/status codes, version, device class | No | Ring buffer (old entries drop out) | Same |
| V-11 | Caches | Non-backed-up cache directory | Thumbnails, baked meshes | No | Managed by the game | System/game |
| V-12 | Photo saved to the gallery | Device gallery (if the player chooses) | Game screenshot | No | In the player's gallery | Player |

## 3. The only ways data can leave the device (all require a player action + parent gate)

| Path | What leaves | Destination | Control |
|---|---|---|---|
| System share sheet | Photo, blueprint code, `.minik` | App chosen by the player | Parent gate (F-07) |
| Diagnostics file export | V-10 (contains no personal information) | App chosen by the player (e.g. email) | Parent area |
| Store billing | Purchase request | Apple / Google (operating system component) | Parent gate (F-05) |
| Operating system backup | V-01, V-08, V-09 | iCloud / Google backup (the player's account) | Operating system setting; `docs/64` A-16, G-16 |

## 4. Third-party components

| Component | Network use | Data collection |
|---|---|---|
| Babylon.js (rendering) | None (CDN loading disabled; all assets bundled) | None |
| Svelte (UI) | None | None |
| Capacitor core + native plugins (storage, purchases, sharing) | Store billing only | None |
| Analytics / ads / crash / social SDK | **None** | - |

## 5. Verification

| Check | Command / evidence | Frequency |
|---|---|---|
| 0 external requests during a session | `pnpm e2e` -> `network.spec.ts` | Every CI run |
| 0 console errors | `pnpm e2e` -> `smoke.spec.ts` | Every CI run |
| 60-minute proxy monitoring | `docs/64` O-07 | Every release candidate |
| SDK scan | `docs/64` O-08 | Every release candidate |
| Permission list | `docs/64` §3.8 | Every release candidate |
