# 43 — Analytics and Diagnostics

> Scope: **1.0** = the event dictionary and schema are fixed; `Analytics` interface; events are written only to an **on-device ring buffer**; diagnostic log and `diagnostics()`; support code; diagnostic file exported manually from the parent area; decision data comes from the store dashboards. **Online (1.5)** = event stream only from profiles verified through the parent gate and with parental consent (first party); nothing is ever sent from child profiles (G0); no third-party analytics/crash SDKs.

---

## 1. Purpose and principles

1. **Enough to make decisions, and no more.** Every event has a question (which funnel, which balance question, which failure). An event without a question does not enter the dictionary.
2. **In 1.0 no data leaves the device** (plan §7.9). Events are still written because (a) files collected manually in beta and playtests are decision data, and (b) in 1.5 uploading can start without any schema change.
3. **No personal data, no free text, no persistent IDs.** Event fields are closed sets: enumerated values, content IDs, bucketed numbers.
4. **An event is not a command, but it derives from one.** Under K9, game state changes are already commands; most events are produced by the command observer, and systems do not call `track`. This keeps analytics from polluting game code.
5. **Analytics never slows down or breaks the game.** `track` is synchronous, O(1) and never throws; writes are batched and happen in the background; on error the event is dropped and the game continues.
6. **Diagnostics are a separate thing.** Error and status codes go to the diagnostic log; product usage goes to analytics. The two are stored separately, retained for different periods and follow the same data rules.
7. **The dictionary is the single source of truth.** The table in this file is generated from the `content/analytics/events.json` catalog or compared against it in CI; the two cannot diverge.

---

## 2. Decisions

| Decision | Consequence in this file |
|---|---|
| K0, K12 | No network uploads in 1.0; no Sentry/PostHog etc. Crash data: App Store Connect and Play Console. |
| K9 | Most events are derived from the command observer. |
| K14 | Everyone is protected as a child: in 1.0 event fields contain no device/person IDs. |
| K15 | Instead of timestamps, relative time within the session and a "days since install" bucket; clock changes do not break analytics. |
| Plan §7.9 | Event names are `area_object_action` (snake_case, no past tense). Common fields: session, version, AS, device tier. Anonymous ID; event stream only from profiles verified through the parent gate and with parental consent, never from child profiles (G0). Every system exposes `diagnostics()`. A local ring buffer in 1.0; network uploads in the online era, with an implementation that complies with children's policies and with parental consent. |
| Plan §7.10 | `Analytics` interface + `Local*/Null*` implementations; the implementation is swapped in for 1.5. |
| Plan §14 | No product analytics in 1.0 -> decision data = store metrics + crash dashboards + beta/child playtests. |

---

## 3. Rules and flows

### 3.1 Scope line

| Item | 1.0 | 1.5 |
|---|---|---|
| Event dictionary and schemas | complete, fixed | same (additions are versioned) |
| `track` calls | yes | yes |
| Local ring buffer | yes | yes (also as the upload queue) |
| Diagnostic log + `diagnostics()` | yes | yes |
| Support code | yes | yes |
| Diagnostic file export | behind the parent gate, manual | same |
| Network upload | **no** | with parental consent, to a first-party endpoint |
| Aggregated counters (on device) | computed, local only | the only form sent for child profiles |
| Event stream upload | no | only for a verified `adult` profile + consent |
| Third-party analytics / crash SDK | no | **no** (may change via ADR; see §3.9) |
| Dashboards | none (store dashboards + file analysis) | first-party dashboards |

### 3.2 Data rules

**Allowed field types**

| Type | Example | Rule |
|---|---|---|
| Enumerated value | `outcome: "purchased"` | a value outside the set defined by the catalog drops the event |
| Content ID | `assetId: "deco.garden.bench_01"` | only IDs from the content catalog; **not** player creation IDs |
| Bucketed number | `parts: "16_31"` | bucket sets in §3.4 |
| Small integer | `level: 3` | within the range given by the catalog |
| Boolean | `firstTime: true` | — |

**Forbidden content** (lint + runtime validation): free text (names, titles, search queries, error message text), `playerId`, `deviceId`, `installSalt`, store transaction IDs/receipts, file paths, device model strings (only the device **tier**), wall-clock timestamps, location, IP, locale details beyond the language, the content or ID of a player creation, the name of an imported file.

**Identity policy**

| ID | 1.0 | 1.5 |
|---|---|---|
| Session ID (`sid`) | 64-bit random at the start of each session; only in the buffer | same |
| Analytics install ID (`iid`) | **none** | adult profile + consent only; random and independent of `playerId`; resettable from the parent area |
| `playerId` / `deviceId` | never in events | never |

### 3.3 Naming convention

- Format: `area_object_action`, lowercase ASCII, underscores; the action is a present-tense verb stem (`place`, `finish`, `fail`, `open`, `show`, `result`).
- The `area` set (closed): `app`, `tutorial`, `build`, `building`, `creation`, `plan`, `progress`, `economy`, `craft`, `quest`, `collection`, `achievement`, `discovery`, `npc`, `pet`, `photo`, `share`, `world`, `visit`, `ugc`, `guardian`, `iap`, `save`, `backup`, `perf`, `content`, `event`, `error`, `sync`, `account`, `consent`, `social`.
- Actions with an uncertain outcome are written as a single `_result` event with an `outcome` field (instead of a separate `_ok`/`_fail` event pair); `_fail` is used only when the failure path has its own question (`save_write_fail`).
- Field names are English camelCase.
- Event names and field names are **never reused**; if the meaning changes, a new name is used and the old one is marked `deprecated` in the catalog.

### 3.4 Common envelope and buckets

**Envelope fields** (on every event; held via `setContext`, not copied per `track`)

| Field | Type | Description |
|---|---|---|
| `v` | integer | event schema version |
| `e` | string | event name |
| `sid` | string | session ID |
| `n` | integer | sequence number within the session |
| `t` | integer | ms since session start |
| `app` | string | app version |
| `cv` | string | content version |
| `plat` | `ios` / `android` / `web` | — |
| `tier` | `min` / `mid` / `high` / `tablet` | device tier (docs/37) |
| `q` | `low` / `mid` / `high` | current quality profile |
| `as` | integer | Island Level |
| `ses` | integer | number of sessions since install, capped at 50 |
| `day` | bucket | days since install: `0`, `1`, `2`, `3`, `4_6`, `7_13`, `14_29`, `30_89`, `90p` |
| `lang` | string | active language pack code |
| `guard` | `default` / `relaxed` | whether the protection profile is at its default (docs/33 §3.2) |
| `text` | `off` / `on` | the "Show labels" setting (for measuring text-free play) |

**Bucket sets**

| Name | Buckets |
|---|---|
| `dur` | `lt10s`, `10_30s`, `30_60s`, `1_3m`, `3_10m`, `10_30m`, `30_60m`, `60mp` |
| `cnt` | `0`, `1`, `2_3`, `4_7`, `8_15`, `16_31`, `32_63`, `64_127`, `128_255`, `256p` |
| `ms` | `lt50`, `50_100`, `100_250`, `250_500`, `500_1000`, `1_2s`, `2_5s`, `5sp` |
| `kb` | `lt16`, `16_64`, `64_256`, `256_1024`, `1_4mb`, `4mbp` |
| `pct` | `0`, `1_10`, `11_25`, `26_50`, `51_75`, `76_99`, `100` |

### 3.5 Event dictionary

Columns: **event** · **trigger** · **fields** (excluding the envelope) · **question**. A "Command" source means the event is derived from the command observer; "UI" means from the interface; "System" from the lifecycle/services.

**App and session**

| Event | Source / trigger | Fields | Question |
|---|---|---|---|
| `app_session_start` | System / session start | `launch: cold/warm`, `coldMs: ms`, `restore: none/os_restore/file_restore` | is the startup budget being met |
| `app_session_end` | System / backgrounded > 5 min or closed | `dur: dur`, `events: cnt` | session length distribution |
| `app_quality_change` | System | `from`, `to`, `reason: fps/thermal/memory/user` | how often adaptive quality drops |
| `app_memory_warn` | System | `level: moderate/critical` | memory pressure frequency |
| `app_context_lost` | System | `recovered: bool` | WebGL context loss |
| `app_device_unsupported` | System | `reason: webgl/memory/os/webview` | share of unsupported devices (beta) |

**Tutorial and first-time experience**

| Event | Source | Fields | Question |
|---|---|---|---|
| `tutorial_step_show` | UI | `stepId` | was the step seen |
| `tutorial_step_complete` | Command | `stepId`, `dur: dur`, `hintShown: bool` | step difficulty |
| `tutorial_step_skip` | UI | `stepId` | skipped steps |
| `tutorial_flow_complete` | Command | `dur: dur` | tutorial completion |

**Placement**

| Event | Source | Fields | Question |
|---|---|---|---|
| `build_mode_open` | UI | `entry: hud/building/quest` | Build mode usage |
| `build_object_place` | Command | `assetId`, `category`, `firstOfAsset: bool` | which objects are used |
| `build_place_reject` | Command (validator) | `status: INTERSECTING/OCCUPIED/RESERVED/BLOCKED/OUTSIDE_ISLAND/FLOATING/UNSUPPORTED`, `category` | which rejection reasons confuse players |
| `build_fix_apply` | Command | `fix: nudge/drop/rotate/support` | do one-tap fixes work |
| `build_object_remove` | Command | `assetId`, `to: storage/recycle` | — |
| `build_undo_use` | Command | `ctx: island/editor`, `depth: cnt` | need for undo |
| `build_catalog_search` | UI | `resultCount: cnt`, `usedFilter: bool` | does search work (the query text is **not** written) |

**Buildings and progression**

| Event | Source | Fields | Question |
|---|---|---|---|
| `building_construct` | Command | `buildingId` | building order |
| `building_upgrade` | Command | `buildingId`, `level` | upgrade pacing |
| `building_specialize` | Command | `buildingId`, `specId` | specialization preferences |
| `progress_level_up` | Command | `as` (new) | AS curve (compared with the simulator) |
| `progress_parcel_unlock` | Command | `index`, `hasMarker: bool` | parcel pacing |
| `progress_research_complete` | Command | `nodeId` | research paths |
| `progress_affinity_up` | Command | `affinity`, `level` | Affinity distribution |

**Creation and Blueprints**

| Event | Source | Fields | Question |
|---|---|---|---|
| `creation_editor_open` | UI | `tier: easy/free/master`, `entry: atelier/free_atelier/open_and_edit/plan` | editor usage |
| `creation_tier_change` | UI | `from`, `to` | tier switches |
| `creation_tool_use` | Command (aggregated at session end) | `toolId`, `count: cnt` | which tools are used |
| `creation_unsupported_show` | Command | `parts: cnt`, `resolved: drop/support/undo/draft` | is the support warning understood |
| `creation_finish` | Command | `tier`, `parts: cnt`, `anim: cnt`, `drawings: cnt`, `modules: cnt`, `dur: dur`, `fromCard: bool` | creation depth; Inspiration card impact |
| `creation_name_set` | Command | `kind: emblem/picker/text` | emblem/word picker usage |
| `creation_draft_save` | Command | `parts: cnt` | unfinished-project rate |
| `creation_bake_fail` | System | `reason: timeout/memory/geometry` | baking failures |
| `plan_save` | Command | `parts: cnt`, `origin: own/imported/sample` | Blueprint usage |
| `plan_rebuild` | Command | `missing: cnt` | missing-recipe friction |
| `plan_export` | Command | `carrier: text/qr_single/qr_multi/file/card`, `size: kb` | carrier preferences |
| `plan_import_result` | Command | `carrier`, `outcome: ok/rejected`, `reason`, `legacy: cnt` | import problems |

**Economy, crafting, quests, collections, creatures**

| Event | Source | Fields | Question |
|---|---|---|---|
| `economy_session_summary` | System / session end | `coinEarned: cnt`, `coinSpent: cnt`, `inspirationEarned: cnt`, `materialsGathered: cnt`, `pearlsEarned: cnt` (buckets scaled x10) | simulator calibration |
| `economy_shortfall_show` | UI | `resourceId`, `context: build/upgrade/craft/parcel` | bottleneck material |
| `economy_shortfall_navigate` | UI | `resourceId` | does "where to find it" work |
| `craft_recipe_make` | Command | `recipeId`, `building` | recipe usage |
| `quest_complete` | Command | `questId`, `type` | quest completion |
| `quest_daily_pick` | UI | `picked: cnt` | voluntary use of daily suggestions |
| `collection_page_complete` | Command | `pageId` | collection pacing |
| `achievement_unlock` | Command | `achievementId` | — |
| `discovery_find` | Command | `discoveryId`, `phase` | discovery conditions |
| `npc_request_complete` | Command | `npcType`, `requestId` | request system |
| `npc_request_decline` | UI | `npcType` | — |
| `pet_adopt` | Command | `species` | pet paths |
| `event_window_open` | System | `eventId` | did the bundled event open |
| `event_token_convert` | Command | `eventId`, `tokens: cnt` | event participation |

**Photo, sharing, world**

| Event | Source | Fields | Question |
|---|---|---|---|
| `photo_mode_open` | UI | `source: island/visit/atelier` | photo mode usage |
| `photo_capture` | Command | `ratio`, `tierOut: standard/high`, `filterId`, `frame: bool`, `tiltShift: bool`, `ms: ms`, `fallback: 0..4` | capture time and fallback ladder |
| `photo_capture_fail` | System | `reason: rt_alloc/context_lost/encode/disk` | capture failures |
| `share_card_create` | Command | `templateId`, `ratio` | template preferences |
| `share_sheet_open` | UI | `kind: card/photo/plan_file/island_file` | external sharing attempts |
| `share_sheet_result` | System | `kind`, `outcome: completed/dismissed/unknown` | share completion (target app unknown) |
| `world_sample_visit` | Command | `sampleId`, `first: bool` | appeal of the sample islands |
| `visit_session_end` | System | `source: sample/imported/remote`, `dur: dur`, `photos: cnt`, `plansSaved: cnt` | visit depth |

**UGC, parent area, purchases**

| Event | Source | Fields | Question |
|---|---|---|---|
| `ugc_name_block` | System | `surface`, `category` | estimate of filter false positives (no text) |
| `ugc_input_mode` | UI | `mode: emblem/picker/keyboard` | input mode preferences |
| `guardian_gate_show` | UI | `scope` | gate frequency |
| `guardian_gate_result` | System | `scope`, `outcome: pass/fail/cooldown`, `tries: 1..3` | gate difficulty |
| `guardian_setting_change` | Command | `setting`, `value: bool` | how often defaults are changed |
| `iap_store_open` | UI | `entry: parent_area` (the only entry path; docs/25 §3.5) | store entry |
| `iap_product_view` | UI | `productId` | product interest |
| `iap_purchase_start` | Command | `productId` | purchase funnel |
| `iap_purchase_result` | System | `productId`, `outcome: purchased/pending/cancelled/failed`, `reason` | purchase failures |
| `iap_restore_result` | System | `restored: cnt`, `outcome` | restore |
| `iap_entitlement_suspend` | System | `productId`, `reason: refund/missing/cache` | suspension rate |

**Save, backup, content, performance, errors**

| Event | Source | Fields | Question |
|---|---|---|---|
| `save_load_result` | System | `source: primary/previous/journal/daily/named/os_restore/recovery`, `ms: ms`, `quarantined: cnt`, `migrated: bool` | save health |
| `save_write_fail` | System | `reason: disk_full/io/timeout/serialize`, `size: kb` | save failures |
| `save_disk_low` | System | `freeMb: cnt` | low disk |
| `save_migrate_result` | System | `from`, `to`, `outcome` | migration failures |
| `save_quarantine_add` | System | `kind`, `reason` | corruption types |
| `backup_export_result` | Command | `kind: island_full/island_snapshot`, `outcome`, `size: kb` | backup rate |
| `backup_import_result` | Command | `kind`, `action: visit/restore`, `outcome`, `reason` | import problems |
| `backup_hint_show` | UI | — | suggestion frequency |
| `backup_hint_act` | UI | `action: export/dismiss/mute` | suggestion impact |
| `content_asset_missing` | System | `assetId` | missing assets |
| `content_pack_hash_fail` | System | `packId` | pack corruption |
| `perf_frame_summary` | System / every 60 s and at session end | `fpsP50`, `fpsP10`, `over33Pct: pct`, `drawP90: cnt`, `jsMsP90`, `objectsVisible: cnt` | performance budget |
| `perf_memory_summary` | System / every 5 min | `heapMb: cnt`, `texMb: cnt` | memory budget |
| `error_js_uncaught` | System | `module`, `code` (from the error code catalog; no message text) | uncaught errors |
| `error_boundary_hit` | UI | `panelId` | crashed panels |

**Online (1.5; `status: reserved` in the catalog in 1.0)**

| Event | Fields |
|---|---|
| `account_link_result` | `provider`, `outcome`, `rekeyed: bool` |
| `consent_state_change` | `from`, `to` |
| `sync_push_result` | `outcome`, `size: kb`, `ms: ms` |
| `sync_pull_result` | `outcome`, `size: kb` |
| `sync_conflict_show` | `deferCount: cnt` |
| `sync_conflict_resolve` | `choice: local/remote`, `previewed: bool` |
| `social_friend_add_result` | `method: qr/parent_code`, `outcome` |
| `social_sticker_leave` | `stickerId` |
| `social_report_submit` | `category`, `context` |

### 3.6 `Analytics` interface

```
interface Analytics {
  capabilities(): { local: boolean, upload: boolean, eventStream: boolean }
  track<N extends EventName>(name: N, fields: EventFields<N>): void     // synchronous, O(1), never throws
  setContext(ctx: Partial<ContextFields>): void
  flush(): Promise<void>
  readLocal(q?: { names?: EventName[], sinceSeq?: number, limit?: number }): Promise<Result<AnalyticsEvent[]>>
  localSummary(): Promise<Result<LocalSummary>>          // funnel and counter summaries (computed on device)
  exportLocal(gate: GateToken): Promise<Result<FileRef>>
  clearLocal(): Promise<Result<void>>
}
```

- `EventName` and `EventFields<N>` are types generated from the catalog: a name that is not in the catalog, or a wrong field, is a **compile error**.
- They are also validated at runtime (an error in development builds; in release the event is silently dropped + the `analytics.dropped` diagnostic counter is incremented).

**Implementations**

| Implementation | Where | Behavior |
|---|---|---|
| `NullAnalytics` | tests; if the parent turns off the "on-device usage log" | everything is a no-op; all `capabilities` are `false`; `readLocal` is empty |
| `LocalRingAnalytics` | **1.0 default** | writes to the ring buffer (§3.7); `upload:false` |
| `FirstPartyAnalytics` | 1.5, if consent is given | `LocalRingAnalytics` + upload queue (§3.9) |
| `RecordingAnalytics` | tests | keeps events in memory; assertion helpers |

**Command observer:** `packages/services/analytics/commandMap` is a data table: `commandType -> {event, fieldMapping}`. Systems do not call `track`; the observer produces the event **after the command has been applied successfully** (an undone command does not produce a separate event; `build_undo_use` is enough). UI events (opening a panel, showing a screen) call `track` directly.

**End-of-session aggregations:** high-frequency counts such as `creation_tool_use` and `economy_session_summary` are not written per occurrence; they are counted in memory and written as a single event at session end (when the app is backgrounded).

### 3.7 Local ring buffer (1.0)

| Rule | Value |
|---|---|
| Location | `minik/diag/analytics/` (not included in the OS backup or the `.minik` file; docs/41 §3.2) |
| Format | one event per line, MessagePack-framed; segment files |
| Segments | 5 segments x 1,000 events; when the fifth fills up, the oldest segment is deleted |
| Total cap | 5,000 events or 1.5 MB (whichever comes first) |
| Writing | collected in memory; appended to a segment every 30 s, when backgrounded and every 200 events |
| Accepted loss | on a crash, at most the last 30 s of events are lost |
| Readers | (a) the event viewer in the debug menu of developer builds; (b) `localSummary` (simple counters on the Parent area -> Diagnostics screen); (c) the diagnostic file (§3.8) |
| Deletion | "Verilerimi sil" ("Delete my data"); Parent area -> "Kullanım günlüğünü temizle" ("Clear usage log") |
| Turning off | Parent area -> "Cihaz içi kullanım günlüğü" ("On-device usage log") (on by default; turning it off switches to `NullAnalytics` and deletes the existing buffer) |
| Expected volume | 150–400 events in a 30-minute session -> the buffer holds about 15–30 sessions |

`localSummary` computes the following on device (for beta and playtests): tutorial funnel, first-creation funnel, first-share funnel, session length distribution, distribution of `build_place_reject` reasons, quality drops.

### 3.8 Diagnostic log, `diagnostics()`, support code

**Diagnostic log**

| Rule | Value |
|---|---|
| Location | `minik/diag/log/`, ring: 2,000 lines or 512 KB |
| Line | `{t, sid, sys, level: info/warn/error, code, counters?}` — `code` comes from the error code catalog (such as `save.write.disk_full`, `bake.timeout`); **no message text, paths or names are written** |
| Sources | all systems, platform plugins, services |
| Non-persistent counters | `analytics.dropped`, `gate.denied`, `command.denied`, `parser.rejected`, etc. |

**`diagnostics()`** — every system (docs/46) and service returns this shape:

```
{ system: "save", status: "ok" | "degraded" | "failed",
  counters: { snapshots: 412, journalBytes: 18234, quarantined: 0 },
  lastErrors: [{ code: "save.write.io", count: 1, sessionsAgo: 3 }] }
```

**Support code:** a 12-character code on the Parent area -> Diagnostics screen (Crockford base32, groups of 4). It contains: app/content version, platform, device tier, each system's `status` value (2 bits), the catalog indices of the 2 most frequent error codes, and a save health summary. It contains no personal data, can be read out over the phone, and enables file-free issue triage via support email.

**Diagnostic file (manual export):**

1. Parent area -> Diagnostics -> "Destek için dosya hazırla" ("Prepare a file for support") (parent gate).
2. Preview of the content list (what is and is not included): diagnostic log, analytics ring buffer, `diagnostics()` dump, device tier and OS version, save health summary. **By default the island save is not included**; the parent can add the `.minik` (`island_full`) with the "adamı da ekle" ("include my island too") toggle (for corrupt-save cases).
3. Extra option in beta builds: a screenshot of the current screen.
4. A single file `minik-tanilama.zip`; via `ShareGateway` (docs/30 §3.2).

### 3.9 Upload design for the online era (1.5 target)

**Consent:** a separate toggle in the parent area, "Oyunu geliştirmemiz için anonim kullanım bilgisi gönder" ("Send anonymous usage information to help us improve the game") — **off** by default; a separate item within the online consent flow (docs/29 §3.6). Turning it off stops uploads, and event stream data on the server is deleted within 30 days.

| Profile | What is sent | ID |
|---|---|---|
| Child (`under_13`, `13_15`, `16_17`) | **nothing** (G0: never from child profiles; counters stay on the device) | — |
| (Adult) profile verified through the parent gate, with parental consent | event stream (this dictionary) + `perf_*`, `error_*`, `save_*` aggregations | `iid` (random, resettable) |

**Transport:** a first-party Cloud Function `analyticsIngest` (EU region); batched uploads (<= 200 events or 64 KB compressed); does not wait for Wi-Fi but is deferred in battery saver mode; on failure the buffer is kept, and when the queue cap is exceeded the oldest entries are dropped. IP addresses are not stored; they are truncated in request logs.

**Storage and retention:** the project's own data warehouse; raw events for 14 months, after which only aggregated tables remain. No dashboard cell is shown unless it contains at least 20 profiles.

**Third-party SDK decision:** Firebase Analytics / Google Analytics / Sentry etc. are **not added**. Rationale: Kids Category and Families rules (docs/42 §3.10), advertising ID risk, keeping the data inventory simple. In 1.5, crash data is still the store dashboards + first-party `error_*` events. Consistent with plan §7.9 (no Sentry/PostHog; a third-party crash SDK is not the default in any release); any change goes through an ADR.

**Swapping the implementation:** only the DI registration changes: `analytics -> FirstPartyAnalytics`. `track` calls, the catalog and the schema stay unchanged (plan §7.10).

### 3.10 Funnels and decision questions

| Funnel | Steps (events) | Which decision |
|---|---|---|
| H1 Tutorial | `app_session_start (ses=1)` -> `tutorial_step_complete` (in step order) -> `tutorial_flow_complete` | redesign of the step where players get stuck |
| H2 First creation | `creation_editor_open` -> `creation_finish` -> `creation_name_set` | editor threshold; is Easy Build enough |
| H3 First share | `photo_capture` -> `share_card_create` -> `share_sheet_open` -> `share_sheet_result(completed)` | sharing friction (impact of the parent gate) |
| H4 Purchase | `iap_store_open` -> `iap_product_view` -> `iap_purchase_start` -> `iap_purchase_result(purchased)` | product presentation, failure rate |
| H5 Backup | `backup_hint_show` -> `backup_hint_act(export)` -> `backup_export_result(ok)` | reducing the risk of loss |
| H6 Blueprint sharing | `plan_export` -> (on the receiver) `plan_import_result(ok)` -> `plan_rebuild` | do Blueprint codes work (in beta, with two devices) |

**Balance questions (economy simulator calibration, docs/24):** the AS curve by session count (`progress_level_up` x `ses`), bottleneck material (`economy_shortfall_show`), earnings per session (`economy_session_summary`), stagnation such as "no progress for 48 hours" (no `progress_*` events across consecutive sessions).

**Text-free play:** H1 and H2 completion rates in the `text: off` context (the field counterpart of the plan §5.4 test criterion).

### 3.11 Decision data in 1.0: store dashboards

| Source | Measurement | Use |
|---|---|---|
| App Store Connect | downloads, sessions and retention (users who opted in to sharing), crashes, sales, ratings | G13 D1/D7 thresholds, crash-free rate |
| Play Console | installs, retained installers, Android vitals (crashes, ANRs, slow startup), sales, ratings | same |
| Beta diagnostic files | `localSummary`, ring buffer | funnels, balance |
| Child/adult playtests | observation + buffer | tutorial, icons, editor |

Limitation (an honest note): store retention metrics are approximate and cover only users who opted in; the G13 decision is made with this uncertainty. In the soft launch, decision thresholds are applied against the **lower** of the two stores' measurements.

---

## 4. Data

```json
{
  "AnalyticsEvent": {
    "v": 1, "e": "creation_finish", "sid": "7Q2KX9…", "n": 188, "t": 1284000,
    "app": "1.0.2", "cv": "1.0.0", "plat": "android", "tier": "min", "q": "low",
    "as": 6, "ses": 3, "day": "1", "lang": "tr", "guard": "default", "text": "on",
    "f": { "tier": "easy", "parts": "8_15", "anim": "1", "drawings": "0", "modules": "0", "dur": "3_10m", "fromCard": false }
  },
  "EventCatalogEntry": {
    "name": "creation_finish",
    "since": "1.0.0",
    "status": "active | reserved | deprecated",
    "source": "command",
    "command": "creation.finish",
    "fields": {
      "tier": { "type": "enum", "values": ["easy", "free", "master"] },
      "parts": { "type": "bucket", "set": "cnt" },
      "fromCard": { "type": "bool" }
    },
    "question": "creation depth; Inspiration card impact",
    "funnels": ["H2"]
  },
  "DiagLine": { "t": 1284100, "sid": "7Q2KX9…", "sys": "bake", "level": "warn", "code": "bake.timeout", "counters": { "parts": 142 } },
  "LocalSummary": {
    "sessions": 17,
    "funnels": { "H1": [17, 17, 16], "H2": [9, 7, 7] },
    "rejects": { "FLOATING": 22, "UNSUPPORTED": 9 },
    "qualityDrops": 3
  }
}
```

- `f` holds the event-specific fields; envelope fields are at the top level.
- `sid` is local only; in 1.5 it is not sent for child profiles.
- Catalog: `content/analytics/events.json`; error code catalog: `content/diag/codes.json`. Schemas in docs/47.

---

## 5. Failure cases

| Case | Cause | Prevention | Detection | Recovery |
|---|---|---|---|---|
| Event not in the catalog | developer error | type generation + compile error | build | — |
| Wrong field value | mapping error | runtime validation | `analytics.dropped` | the event is dropped; the game continues |
| Free text leaks | a field defined with the wrong type | the catalog has **no** `string` type (only enum, id, bucket, int, bool) | catalog validator | compile error |
| Buffer write error | disk full, I/O | batched writes; disk check | write error | in-memory events are dropped; diagnostic counter; the game is unaffected |
| Buffer file corrupt | crash, partial write | per-segment framing + CRC | on read | the corrupt segment is skipped/deleted |
| Analytics slows the game down | excessive `track` | O(1) design; high-frequency counts are aggregated | per-frame JS budget test | move the event to an aggregation |
| Lost events | crash | 30 s batched writes | — | accepted |
| Clock change | the user | no wall-clock time in events | — | unaffected |
| Diagnostic file too large | "include my island too" | size preview | size | warning; it is still created |
| (1.5) upload fails | network | queue + backoff | error code | the buffer is kept |
| (1.5) consent revoked | the parent | — | `consent_state_change` | uploads stop; deletion job on the server |
| (1.5) event stream sent from a child profile | bug | `capabilities().eventStream` is computed from the profile band + the server rejects it | server-side validation | request rejected; alert |

---

## 6. Tests and acceptance criteria

**Contract tests (`ANA-Cxx`)**

| ID | Criterion |
|---|---|
| ANA-C01 | `track` never throws in any implementation; averages <= 5 microseconds over 10,000 calls (mid-tier device), 0 allocations per frame |
| ANA-C02 | `LocalRingAnalytics` makes no network calls (request log 0) |
| ANA-C03 | Buffer cap: after 6,000 events exactly 5,000 remain, with the oldest dropped |
| ANA-C04 | Catalog: no field uses the free `string` type; every event's `question` field is filled in |
| ANA-C05 | Forbidden content scan: after a 60-minute bot run, the buffer contains no `playerId`, `deviceId`, name text or paths (byte scan against the IDs and names generated during the run) |
| ANA-C06 | Command observer: every event with `source: command` in the catalog is produced exactly once when the corresponding command is applied; an undone command produces no additional event |
| ANA-C07 | The buffer is empty after `clearLocal` and "Verilerimi sil" ("Delete my data") |
| ANA-C08 | No file is written while the "on-device usage log" is off |
| ANA-C09 | The dictionary table (this document) and the catalog match exactly (CI script) |
| ANA-C10 | (fake server, 1.5) a child profile sends no analytics requests; any incoming request is rejected on the server |

**Diagnostics**

- Every system implements `diagnostics()` (compile-time interface check).
- Support code round trip: generate -> decode -> same summary.
- The diagnostic file's content list matches the preview exactly; the default file contains no save.

**Acceptance criteria (1.0)**

1. ANA-C01–C09 green.
2. The H1–H3 funnels are computed correctly by `localSummary` from the buffer of a first-60-minutes bot run.
3. Network monitoring: 0 requests originating from analytics (docs/41 OFF-C07).
4. At least 20 diagnostic files are collected during beta and can be read by the analysis script (`tools/`).

**Acceptance criteria (1.5, G14)**

1. ANA-C10 green against the real backend.
2. The privacy policy and store data forms match the uploaded fields exactly.
3. Revoking consent -> 0 related event stream data on the server within 30 days.

---

## 7. Dependencies

| Document | Relationship |
|---|---|
| docs/46 | service layer, DI, command path (observer), `diagnostics()` contract |
| docs/47 | event catalog and error code catalog schemas |
| docs/37 | device tiers, quality profiles, performance budgets |
| docs/39 | save events, health summary |
| docs/41 | the `diag/` directory being excluded from backups, airplane-mode network monitoring test |
| docs/42 | forbidden content, gate, Kids/Families compliance |
| docs/33 | data inventory, retention, deletion, consent |
| docs/24 | economy simulator calibration questions |
| docs/30, docs/31 | sharing and photo events |
| docs/51 | debug menu event viewer |
| docs/61, docs/62 | the flows that the funnel steps correspond to |
| docs/64 | release checklist, store dashboard monitoring routine |

---

## 8. New constants (proposed)

| Constant | Value | Note |
|---|---|---|
| Ring buffer | 5 segments x 1,000 events; cap 5,000 events / 1.5 MB | verified by measuring size on device |
| Batched write | 30 s / backgrounded / 200 events | — |
| `track` cost | <= 5 microseconds, 0 allocations | measured on a mid-tier device |
| Diagnostic log | 2,000 lines / 512 KB | — |
| Support code | 12 characters, Crockford base32 | — |
| Session end threshold | > 5 min in the background | — |
| `ses` cap | 50 | — |
| `day` buckets | 0, 1, 2, 3, 4_6, 7_13, 14_29, 30_89, 90p | — |
| Bucket sets | §3.4 | — |
| `perf_frame_summary` interval | 60 s | — |
| `perf_memory_summary` interval | 5 min | — |
| 1.5 batched upload | <= 200 events / 64 KB | — |
| 1.5 raw event retention | 14 months | same as docs/33 |
| Minimum dashboard cell | 20 profiles | — |
| Deletion after consent is revoked | 30 days | — |
