# 49 — Testing

> Scope: 1.0 = all automated test types, invariants and edge scenarios in this file; sync/social tests as contract tests against a fake server. 1.1–1.2 = new content passes the same tests; an extra test for the video clip. Online (1.5+) = the same contract tests against the real backend; load and security rules tests are added. 2.0 = multi-island and chunk streaming performance tests.
> This file defines the **automated test strategy** and the scenario catalog. The human-run process, the device matrix, the operation of QA bots and the playtest protocol are in docs/50.

## 1. Purpose and principles

1. **The team is 1 person + Claude Code:** a test repeated by hand counts as no test. Every rule is protected by an automated test; a human looks only at "is it nice, is it understood?".
2. **Headless first:** all game logic is tested without a browser (core is pure TS). UI tests test only the UI.
3. **Invariant > example:** instead of writing examples one by one, property tests of the form "no command sequence can break this".
4. **A budget overrun is a failure:** performance, memory, bundle size, triangles and layout overflow break CI.
5. **Zero tolerance for data loss:** save tests run on every build; a single failure stops the release.
6. **A red test is never merged;** no test is skipped with a "fix later" tag (skipping only with an ADR).
7. **Generate what you test:** synthetic islands, random Blueprints, pseudo-languages and corrupt files are produced by generators; fixed fixtures that need manual upkeep are kept to a minimum.

## 2. Decisions

| Decision | Counterpart in testing |
|---|---|
| K8 | "no NaN, no floating point" invariant; byte-identical saves |
| K9 | the command sequence generator is the input to every property test |
| K0, K12 | full gameplay test in airplane mode; network monitoring test (no data leaves the device) |
| K14, K18 | textless build test; child playtests (docs/50) |
| K15 | "0 timers" static check + verification that bot gameplay hits no waiting screens. Exempt (safety delays, not counted as timers): the 3 min undo window for Pearl spending, the 30 s wait after 3 wrong answers at the parent gate, the 30-day undo window for online account deletion |
| K17 | layout sweep with pseudo-languages (`pseudo-long`, `pseudo-rtl`, `pseudo-cjk`, `empty`) |
| K19 | forbidden character scan + icon quality gates |
| K20 | property test "running out of materials with basic parts is impossible" |
| Plan §9 | every item is detailed in this file |
| Tools | Vitest (unit + property, `fast-check`), Playwright (UI, visual, layout), headless bot (`testkit/bot`), `tools/*` CLIs |

## 3. Rules and flows

### 3.1 Test layers and where they run

| Layer | Tool | Environment | When | Time target |
|---|---|---|---|---|
| Static | tsc, ESLint, dependency-cruiser, schema and forbidden-character scripts | Node | every push | <= 2 min |
| Unit | Vitest | Node | every push | <= 2 min |
| Property-based | Vitest + fast-check | Node | every push (short), nightly (long) | 2 min / 40 min |
| Integration (headless) | bot driver + core + content | Node | every push (smoke), nightly (full) | 2 min / 20 min |
| Content | `content:build` validator, QA bots | Node + headless Chromium | every push / nightly | 3 min / 60 min |
| Contract | testkit fake server | Node | every push | <= 1 min |
| UI | Playwright (Chromium + WebKit) | browser | every push (critical), nightly (full) | 4 min / 45 min |
| Visual regression | Playwright screenshot comparison | browser, fixed GPU path (software rendering) | nightly | 15 min |
| Performance/memory | headless Chromium + synthetic island | browser | every push (1k), nightly (all) | 3 min / 40 min |
| Device | real-device checklist + scripted runs | 6 device classes (D1–D6, docs/50 §3.2) | weekly + release candidate | docs/50 |
| Human | playtests | — | at gates | docs/50 |

Where the 15 test types from section 70 of the brief live in this file:

| Brief type | Section |
|---|---|
| Unit | 3.2 |
| Integration | 3.4 |
| UI | 3.5 |
| Save/Load | 3.6 |
| Sync | 3.7 |
| Performance | 3.8 |
| Memory | 3.8 |
| Placement | 3.9 |
| Blueprint | 3.9 |
| Economy | 3.11 |
| Purchase | 3.12 |
| Offline | 3.13 |
| Device | 3.14 (details in docs/50) |
| Accessibility | 3.15 |
| Localization | 3.16 |

### 3.2 Unit tests

Target: `core` line coverage >= 85%, branch coverage >= 75%; lines >= 95% in the `validators`, `save`, `conditions` and `economy` subdirectories. `geo` >= 80%. No coverage target for `ui` components (behavior is covered in Playwright).

| Area | Required test set |
|---|---|
| Schemas | every Zod schema: 1 valid + at least 3 invalid examples (out of range, missing required field, wrong type); **every example JSON** in docs/47, 48, 39 and 46 passes its schema (`docs-examples` test) |
| Command handlers | every command type: acceptance, every rejection reason, inverse command, derived command list, emitted events |
| Placement validator | at least 3 scenes for each of the 10 states; `VALID` after applying `fixes[]` |
| Support graph | BFS roots, disconnection, `selfSupported`, incremental = full recompute |
| Snapping | priority order (socket -> surface -> guide -> grid -> free); angle steps |
| Scale | class rules; footprint rounds up, collision rounds down |
| Condition language | every `Condition` and `Objective` type; an unknown type is a safe `false` |
| Economy formulas | `P(n) = 200 x 1.35^n`, `AS(n) = 50 x n^1.8`, `base x 1.6^(L-1)`; integer rounding table; caps; 100% refund |
| CP | uniqueness, diminishing returns on the first 3 copies, decrease on undo |
| Save encoder | header fields, CRC/SHA, truncated tail, byte order |
| Migration | a golden pair for every step |
| Plausibility | each of P01–P15 (docs/39 §3.6.3): trigger it, verify the fix |
| Blueprint | encode/decode, digest, ID resolution order, budget rejection |
| Local name filter | word list, phone/email/URL patterns, Turkish upper/lower case (i/İ, ı/I), grapheme counting |
| Geometry kit | every primitive shape and operation: triangle count, bounds, closedness, normals; `detail` 0/1/2 |
| i18n | ICU plural/select, missing-key fallback, `tr` letter rules, collation |
| Gesture machine | each of the five plan §5.2 rules: event sequence -> expected intent |
| Services | every method of the `Local/Null` implementations returns a `Result` and never throws |

Naming: `<file>.test.ts` next to the source file; test names follow the "when / expected" form. Content IDs are allowed inside tests (lint exception).

### 3.3 Property-based tests

Generators (`packages/testkit/arbitraries`): valid island state, valid/invalid command, command sequence (weighted: place 30%, move 20%, remove 10%, Creation operations 20%, economy 10%, undo/redo 10%), Creation part set, Blueprint, corrupt byte sequence, condition tree.

Invariants (after every command sequence and at every step):

| # | Invariant |
|---|---|
| I01 | No `NaN`, `Infinity` or non-integer numbers in the state |
| I02 | No object lies outside an unlocked parcel |
| I03 | No invalid placement (INTERSECTING, OCCUPIED, RESERVED, BLOCKED, OUTSIDE_ISLAND, FLOATING, UNSUPPORTED) has been written to the state |
| I04 | `undo(do(s)) = s` (for every undoable command, payload byte-identical) |
| I05 | `redo(undo(do(s))) = do(s)` |
| I06 | encode -> decode -> encode is byte-identical |
| I07 | No resource/currency is negative; no material cap exceeded; Inspiration cap not exceeded |
| I08 | A rejected command does not change the state (reference equality) and is not journaled |
| I09 | Snapshot + journal replay = live state |
| I10 | `uid` is unique and `nextUid > max(uid)` |
| I11 | Scale/rotation of every object matches its definition's class |
| I12 | A `finished` Creation has no unsupported parts; module depth <= 3; no cycles |
| I13 | Detail Points `used` = recomputed value; no placement accepted over budget |
| I14 | Place + remove -> materials and Coins (Sikke) equal to the start (100% refund) |
| I15 | Any Creation made only of `free` parts can be built with zero materials (K20) |
| I16 | Derived indexes (spatial hash, occupancy grid, tag index) equal those built from scratch |
| I17 | Same seed + same sequence -> byte-identical state across two runs (determinism) |
| I18 | Island Level (AS) never decreases; Liveliness Points (CP) never go negative |
| I19 | Pearls change only through `wallet.*` commands; no sequence can convert Pearls into Coins |
| I20 | An item restored from the Recycle Bin is byte-identical to the original |
| I21 | A randomly corrupted file never crashes the loader; the result is one of CORRUPT / REJECT / valid state with quarantine |
| I22 | A random Blueprint import is either rejected or produces a valid `Creation`; the budget is never exceeded |
| I23 | The condition evaluator terminates on every tree and has no side effects |
| I24 | No command sequence can unlock a non-tutorial system without its AS threshold (lock consistency) |

Settings: on every push, 200 runs per invariant, sequence length <= 60; nightly, 20,000 runs, sequence length <= 400. Every counterexample found is shrunk and added as a permanent regression test under `testkit/regressions/`.

### 3.4 Integration tests (headless game loop)

Bot driver (`testkit/bot`): core + content + fake platform; no rendering and no UI. Script language: "intent"-level steps (`kur(bina)` build, `topla(malzeme, n)` gather, `yerleştir(etiket)` place, `yaratımYap(parçaSayısı)` create, `araştır(id)` research); the bot completes missing prerequisites on its own.

| Scenario | Content | Criterion |
|---|---|---|
| First-60-minutes bot | the 6 slices of the plan §3.16 table, in order | the "unlocks/reward" column of every slice happens; AS and parcel count are within the target range; no dead end at any step |
| First-7-sessions bot | G1–G7 (those in offline scope) | systems unlock in AS order; nothing is tied to the calendar |
| Completionist bot | every building at L5, every research, every collection page | no unreachable content (live verification of the lock graph) |
| Decorator bot | only placement/Creation, almost no quests | can progress thanks to CP source variety (at least one path for every player type) |
| Lazy bot | play 3 sessions, take a 30 "day" break, return | nothing lost, no penalty, event items are in the Memento Shop |
| Chaos bot | random valid/invalid intents, 10,000 steps | 0 exceptions, invariants hold |
| Interruption bot | "process died" every N commands -> reload | 0 data loss (docs/39 criterion) |
| Migration bot | start with an old-version save, play 500 commands on the current version | no errors |
| Event bot | the device date is shifted via the command payload: open an event, play, finish | token conversion; temporary decor is removed, player objects stay |

Output: every bot run produces a "session summary" (AS curve, unlock intervals, bottleneck material); the economy tests (3.11) use these summaries.

### 3.5 UI tests (Playwright)

Browser targets: Chromium (proxy for Android WebView) and WebKit (proxy for iOS WKWebView). The full game runs in the browser with the web fake platform; state is set up and read through a debug hook (`window.__minik`) (test builds only).

Critical flows (every push):

| # | Flow |
|---|---|
| U01 | First launch -> bottle -> character selection -> place the House |
| U02 | Select decor -> ghost -> rotate -> confirm -> undo -> redo |
| U03 | Invalid placement: the right pictogram class and one-tap fix for each of the 10 states |
| U04 | Creation Editor: attach 6 parts in Easy Build -> finish -> pick an emblem -> place on the island |
| U05 | Upgrade: missing material shown as a faded outline -> tapping moves the camera to its source -> gather -> confirm becomes active |
| U06 | Wardrobe: change outfit, change color, save an outfit slot |
| U07 | Photo mode -> make a share card (fake share sheet) |
| U08 | Parent gate: store, export and external links only after the gate |
| U09 | Purchase (fake `Iap`): success, cancel, pending |
| U10 | Export -> import (a different profile in the same session) |
| U11 | Sample island visit: read-only, no edit command can be sent |
| U12 | Generate a Blueprint code -> import -> missing recipe list |
| U13 | Delete -> Recycle Bin -> restore |
| U14 | Settings: switch language pack (no restart), text scale, left/right hand |

Gesture tests: UI-level verification of the plan §5.2 rules with synthetic Pointer Events sequences (dragging an unselected object = camera; second finger = cancel; long press = pick up and move; offset drag; edge scrolling). G3 gate: gesture conflict test list at 100%.

Layout sweep:

| Dimension | Values |
|---|---|
| Screen (dp) | 320x568, 360x640, 390x844 (notch/Dynamic Island safe area), 430x932, 768x1024 (tablet portrait), 1024x768 (tablet landscape) |
| Language pack | `tr`, `pseudo-long`, `pseudo-rtl`, `pseudo-cjk`, `empty` |
| Text scale | 85%, 100%, 150% (full sweep at 150%; smoke at 85% and 100%) |
| Options | labels on/off, left/right hand, high contrast |
| Screens | every registered screen and panel state (from the `ui/screens` registry; a new screen is not merged until it is registered) |

Automatic detection (DOM measurement): (a) text overflow (`scrollWidth > clientWidth`), (b) an interactive element outside the viewport or the safe area, (c) intersecting bounding boxes of two interactive elements, (d) touch target < 48x48 dp (< 64 dp on core buttons), (e) gap between targets < 8 dp, (f) a label running over 2 lines, (g) a button left without an icon in the `empty` pack (a control that relies on text alone), (h) a direction icon not mirrored / a universal icon mirrored in RTL. DoD: 0 findings.

Visual regression: screenshots of fixed-seed scenes; pixel difference threshold <= 0.5% (anti-aliasing tolerance). Coverage: HUD, Build sheet, editor toolbar, 10 placement states, a thumbnail page of 5 buildings x 5 levels, share card templates. References are updated only with a deliberate command and with the visual diff in the merge request.

### 3.6 Save / load tests

The 15-item table in docs/39 §6 is the complete list for this type. Summary:

| Set | Content |
|---|---|
| Kill injection | each of the 11 write steps + the middle of a journal append; via the fake `Storage` "die on the Nth call" hook |
| Corruption | bit flips, truncation, zeroing, swapping two files, missing journal, sequence gap |
| Full disk | `ENOSPC` at every write step |
| Version | old -> new (the whole golden archive), new -> old (no writes), migration from 2 versions back |
| Byte identity | I06, I09 |
| Size | size curve of a 30-day bot save; save of a capped island <= budget |
| Quarantine | a single corrupt object, a corrupt Creation, mass corruption |
| Export/import | valid, corrupt, old, new, huge file, wrong extension, iOS <-> Android |
| Backups | daily/named/safety backup rotation; restoring can be undone |
| Save-load every island state | QA bot (docs/50 §3.3): every 50 commands of bot gameplay, save -> load -> compare |

### 3.7 Sync tests (contract; fake server in 1.0)

`packages/testkit/fake-server`: in-memory, "server-backed" implementation of the `SyncService`/`SocialService`/`AccountService`/`ModerationService` interfaces. In 1.5 the real backend passes the same tests (G14).

| # | Scenario | Expected |
|---|---|---|
| S01 | Single device, upload | server `seq` advances; re-upload is idempotent |
| S02 | Two diverged devices | no automatic merge; `onConflict` fires with the data for two cards |
| S03 | Choice in a conflict | the chosen one wins; the other stays accessible in backup for 30 days |
| S04 | Connection drops mid-upload | local state is not corrupted; retries with exponential backoff; no double writes |
| S05 | Newer `saveVersion` on the server | the client does not overwrite; prompts to update |
| S06 | Save coming from an offline period | passes/fails the `integrity` plausibility check; a failing save is not rejected but flagged |
| S07 | Clock skew (wrong device clock) | ordering by `seq` and version vector; the clock is never used |
| S08 | Server-authoritative field (Pearls) | the value in the client save is ignored |
| S09 | Published Blueprint | the server validator (same core code) rejects on budget/schema |
| S10 | Visit | the snapshot is read-only; visitor commands are rejected |
| S11 | Rate limit | `ServiceError.denied` when exceeded; a calm indicator in the UI |
| S12 | Name moderation | while `pending`, visible only to the owner |
| S13 | `NullSync`/`LocalSocial` | every call returns `unsupported`/empty; the app is fully playable |

### 3.8 Performance and memory tests

Synthetic islands (`tools/synth-island`): 100 / 500 / 1,000 / 5,000 / 10,000 logical objects; distribution profiles: `uniform`, `dense` (piled on one parcel), `creations` (mostly baked Creations), `lights` (night light budget), `npc` (8 NPCs + 3 animals).

| Test | Measurement | Breaks when |
|---|---|---|
| Frame time | p50/p95/p99 frame time, JS time per frame; fixed camera path (near, mid, overview, fast pan) | plan §7.6 budget (on device); in CI, a regression > 10% against the baseline |
| Draw calls / triangles | engine counters | budget exceeded |
| Peak memory | process memory (device), JS heap + GPU resource counters (CI) | budget exceeded |
| Leaks | 30 min bot: enter/exit modes, place/remove, open/close editor, photo mode, enter/exit visit loops; forced garbage collection at the end of every loop | heap slope > `LEAK_SLOPE_MAX`; growth in the count of undisposed meshes/textures/listeners |
| Allocation | per-frame allocations in `@hot` functions | > 0 (sampling profile) |
| GC pause | longest pause in 5 min of gameplay | > `GC_PAUSE_MAX_MS` |
| Cold launch | from process start to a playable island | plan §7.6 |
| Baking | bake time for 40/80/150-part Creations (worker) | > `BAKE_MAX_MS`; main thread blocked > 4 ms |
| Chunk re-merge | moving a single object on a dense parcel | frame skip > 1 frame |
| Incremental support check | 150 parts, deleting one part | > 1 ms |
| Pathfinding | 48x48 grid, worst-case path | > `PATH_MAX_MS` (worker) |
| Save | write/load 5,000 objects | docs/39 budget |
| Heat | 20 min of continuous gameplay (device) | quality reduction kicks in; FPS never drops below 30 (min device) |
| Low memory simulation | `onMemoryWarning` injection | caches are flushed; no crash; the game continues |
| 10,000 objects | 2.0 target; in 1.0 only "must not crash, must load" | crash |

The G1 spike criterion is a separate run: 3,000 objects + 10 baked Creations + 8 skinned characters, min device, >= 30 fps, < 450 MB, no memory growth over 20 min, launch <= 5 s.

### 3.9 Placement and Blueprint tests

Placement:

| # | Test |
|---|---|
| L01 | Every object x every supported rotation step: `VALID` on empty ground, footprint and collision consistent with rotation (QA bot) |
| L02 | Every scalable object at extreme values: footprint/collision recomputed, clamped to ceiling/floor |
| L03 | Overlap matrix: allowed/forbidden for every `overlapClass` pair and the 40% volume limit |
| L04 | Parcel boundary: an object sticking out by 1 U is `OUTSIDE_ISLAND` |
| L05 | Blocking a door: an object in front of each building's door -> `BLOCKED` |
| L06 | On a surface: a vase on a table; moving the table brings the vase along; defined behavior for the vase when the table is deleted |
| L07 | Terrain: a building on sloped/uneven cells -> "flatten" suggestion; ramp rule |
| L08 | Line drag: fence/path corner, T and cross joins |
| L09 | Multi-select move: 20 objects, if one is invalid all are invalid; a single undo |
| L10 | Deleting a grouped structure: confirmation, going to the bin, byte-identical restore |
| L11 | Going to the background / rotating the device (tablet) during placement: ghost cancelled, state clean |
| L12 | Two commands in the same frame (double tap): the second is consistently rejected or queued |
| L13 | With snapping off, a free position is still on the integer sub-grid |
| L14 | Detail Points warning at 90% and rejection at 100% |
| L15 | One-tap fixes: "drop to ground", "nearest valid position", "add support" result in `VALID` |

Support/editor:

| # | Test |
|---|---|
| E01 | Every part x every part socket compatibility table: compatible pairs attach, incompatible ones do not (QA bot) |
| E02 | Support: bridge, cantilever, chain; when the root is deleted, the detached component becomes a purple ghost; "Finish" disabled, draft save enabled |
| E03 | `selfSupported` parts (balloon, cloud) count as roots |
| E04 | Budget: 40/80/150 part limits; 8 moving parts limit; size box |
| E05 | Coplanar face detection -> 1 U offset suggestion |
| E06 | Shape handles: a valid mesh at every handle's extreme values; sockets update |
| E07 | Modules: nesting 3 deep; when a module changes, its users update (optional); cycle rejection |
| E08 | Easy Build: free position/scale tools are invisible; nothing "wrong" is possible (every attach is valid) |
| E09 | Open and modify: a ready-made object is opened, changed and saved as a separate Creation; the original definition is unaffected |
| E10 | Baking: part count x material; interior face culling; difference between the baked image and the part image under the threshold |
| E11 | Symmetry/mirror/array tools are a single undo step |

Blueprint:

| # | Test |
|---|---|
| B01 | Load every Blueprint (built-in samples + golden archive + generated random Blueprints) |
| B02 | Size: a 150-part Blueprint is 2–4 KB (target range) |
| B03 | Old Blueprint import: every old `formatVer` and content version; remap, legacy mesh, placeholder order |
| B04 | Corrupt Blueprint: truncated code, wrong digest, over budget, unknown ID, module cycle, negative/huge coordinates -> reject or partial load + report; no crash |
| B05 | Missing recipe: the list is correct, building is blocked, the Blueprint is not lost |
| B06 | Code/QR round trip: generate -> decode byte-identical; QR readability (error correction level) |
| B07 | Building the same Blueprint twice: same `bakedHash`, instancing in effect |
| B08 | 200 Blueprint slots full: gentle warning; no loss |
| B09 | Name/emblem: 24-grapheme limit, local filter, word picker in Kid Mode |

### 3.10 Fit tests

`tools/fit-tester`. Purpose: no outfit/accessory combination clips through another or floats in the air (plan §3.5.1).

| Topic | Rule |
|---|---|
| Combination coverage | **pairwise** coverage across slots: for every two slots, every pair of pieces appears together in at least one combination; plus full products for the "high-risk triples" (hair + hat + glasses, hair + hood + earrings, jacket + bag + backpack, necklace + jacket + beard) |
| Poses | 20 key poses: neutral, T, walk 2 extremes, run 2 extremes, sit (bench, ground), bend, crouch, wave, both arms up, reach, sleep (side, back), read, carry, jump apex, dance 2 |
| Measurement | smallest signed distance between layer pairs (sampled surface points + the proxy's analytic surface) |
| Failure: clipping | distance < 0 (the upper layer is inside the one below) |
| Failure: floating | distance > 2 sub-units in a region that expects contact |
| Failure: something that must be visible is covered | visibility of a region in the `needs` mask < threshold |
| Failure: skin leak | a masked skin triangle under clothing is being drawn |
| Output | piece pair x pose heat table; 4-angle images for failures; a contact sheet for every piece (8 angles x 4 poses) |
| Incremental | a new piece: pairwise with all existing pieces + the relevant triples (every push); the full set nightly |
| Animals | each species with its own proxy and pose set (8 poses) |
| NPCs | seeded random appearance generator, 1,000 samples: 0 failures |
| Gate | G6: 0 failures; with 30 pieces in the vertical slice; all pieces at 1.0 DoD |

### 3.11 Economy tests

| Test | Content | Criterion |
|---|---|---|
| Simulator (`tools/econ-sim`) | 5 profiles (new, casual 2x10 min, active 3x30 min, paying, non-paying) x 180-day Monte Carlo + a long-horizon run (active 730 days, casual 1,825 days; release caps 25/28/32/36/40; `docs/24` §3.12) | AS curve within +/- 15% of the plan §3.2 table (bands in `docs/24` §3.4); active players reach AS 40 in ~year 2, casual players in years 4–5; A1–A17 green (G7) |
| Threshold curve (unit) | `CP(n)` with two regions: `50*n^1.8` (n <= 20), `50*n^1.8*1.10^(n-20)` (n > 20) | byte-identical golden file against the `docs/24` §3.3 table; the n = 20/21 boundary |
| Novelty multiplier | a bot that repeats the same source type at AS 21+ (same request type, same photo theme, similar Creation) | repeat events grant 20% of base CP; the grinding bot (`eniyileyici`, "optimizer") cannot get > 10% of its AS 21+ CP from repeats (A17); 0 timer/wait fields |
| After AS 40 | a bot that passes AS 40 | the level does not increase; CP flows into milestones; rewards are cosmetic only (`docs/63` §3.9) |
| Unlock interval | time between two consecutive meaningful unlocks | median 5–10 min in the first 3 hours; "no progress for 48 hours" in no profile |
| Burn-through in one session | a bot that plays for unlimited time | the AS reached in the first session does not exceed the target (AS <= 15 in 8 hours; the effort/threshold brake works) |
| Grind wall | number of repetitions needed for a single unlock | no step requires > `GRIND_MAX_ACTIONS` of the same action |
| Bottleneck | pending demand per material | no single material accounts for > 40% of total waiting |
| Inflation | average Coin accumulation per AS | the rising curve stays within limits; the valves (Market, theme skins) work |
| Arbitrage | buy-sell and craft-sell loops (validator V-E06 + dynamic test) | no net-positive loop |
| Paying / non-paying | AS curves of both profiles | no difference (progress is not sold for money); the only difference is cosmetic variety |
| Storehouse cap | stockpiling | the cap cannot be exceeded; overflowing gathering is rejected with picture feedback |
| Refund | place/remove loop | net zero (I14) |
| Achievement thresholds | highest counter | <= 30 days for the casual profile |
| Event | token earning/spending, conversion at the end | the casual profile can finish the free set of the event shop |
| Formula golden | cost and threshold tables | if a table changes, the test shows the diff (deliberate change approval) |

### 3.12 Purchase tests

Three environments: fake `Iap` (CI, every state scripted), StoreKit test configuration / Xcode sandbox, Play Billing test accounts and license testers.

| # | Scenario | Expected |
|---|---|---|
| IAP01 | Successful purchase | entitlement granted, content unlocked, `PurchaseRecord.owned` |
| IAP02 | User cancellation | no change; no error message |
| IAP03 | Pending (Ask to Buy / Play pending payment) | "processing" state; delivered on approval; clean return on rejection |
| IAP04 | Purchase succeeded but the response was delayed / the app closed | reconciliation on next launch; **single** delivery |
| IAP05 | Double tap | a single transaction |
| IAP06 | Restore (new install, new device) | every non-consumable product comes back |
| IAP07 | Refunded / revoked transaction | `refundPolicy`: placed items stay, new copies from the catalog are locked |
| IAP08 | Family Sharing | the entitlement shows for the family member (iOS) |
| IAP09 | Android acknowledge within 3 days | every purchase is acknowledged; unacknowledged transactions are caught at launch |
| IAP10 | Offline | the store does not open, calm notice; owned content accessible from cache |
| IAP11 | Parent gate | no store transaction can start without passing the gate; the gate is always mandatory (cannot be relaxed) |
| IAP12 | Monthly spending limit | no purchase starts once the limit is exceeded |
| IAP13 | Product missing in the store / price unreadable | the product is hidden, no crash |
| IAP14 | Store account changed | entitlements are re-read |
| IAP15 | Founder's Pack is one-time | cannot be purchased a second time |
| IAP16 | Relationship between purchased content and the save | export carries no entitlements; the importing device reads them from the store |

### 3.13 Offline tests

| # | Test | Criterion |
|---|---|---|
| O01 | Full gameplay in airplane mode (first-60-minutes bot + chaos bot, network fully off) | everything except purchases works (DoD) |
| O02 | Network monitoring: 30 min of gameplay with the device behind a proxy server | **0 requests** apart from store billing endpoints (DoD: no data leaves the device) |
| O03 | Network flapping (on/off every 1 s) | no hitches, no error windows |
| O04 | Offline visit | built-in sample islands and imported files can be toured; the online visit entry is not shown |
| O05 | Event end in airplane mode | closes by device date; token conversion happens |
| O06 | Clock set back/forward | the save is not corrupted; only the event window is affected; no gameplay gain |
| O07 | Time zone change, daylight saving time | the event window is consistent (day boundary = local date) |
| O08 | First launch without network | all core content is inside the app; the tutorial completes |
| O09 | 1.5 flags on + no network (fake server off) | continues locally, calm indicator, silent retries |

### 3.14 Device tests

Automated part: scripted camera path + bot gameplay on a real device (developer build, launched over USB); the measurement file is pulled from the device. The matrix, checklists and frequency are in docs/50 §3.2 and §3.4. Criteria in this file: the plan §7.6 budgets on every tier; a clear message on unsupported devices; capability checks (WebGL2 if WebGPU is missing; a message if that is missing too).

Lifecycle scenarios (scripted on device): background/foreground 50 times, context loss recovery, phone call/notification shade, split screen (Android), device rotation (tablet; locked on phones), low battery / battery saver, thermal throttling, OS memory warning, launch after an app update, system language/font size change.

### 3.15 Accessibility tests

| # | Test | Method |
|---|---|---|
| A01 | Touch target >= 48 dp, core >= 64 dp, spacing >= 8 dp | layout sweep (automatic) |
| A02 | Text scale 85%–150% without overflow | layout sweep |
| A03 | Color-blind safety: state is never conveyed by color alone | visual regression with 3 simulation filters + the U03 flow in a "colorless" build |
| A04 | Contrast: text and icon/background ratio (higher threshold in high contrast) | automatic color measurement |
| A05 | Reduced motion: camera inertia, squash and particles off | animation duration measurement with the flag on |
| A06 | Reduced effects: particles, vignette, tilt-shift off | counter |
| A07 | Haptics setting 0/1/2; each pattern separately | fake `Haptics` call log |
| A08 | 7 independent volume sliders | gain readout from the audio engine |
| A09 | Screen reader labels (menus) | DOM accessibility tree check: every interactive element has a name; the game world is deliberately out of scope |
| A10 | A single-finger/button equivalent for every two-finger gesture | first-60-minutes bot using single taps only (UI level) |
| A11 | Alternative to long press (tap to open) | flow test |
| A12 | Left/right hand layout | layout sweep in both layouts |
| A13 | System font size and dark mode | visual smoke with both settings |
| A14 | Flashing | no element flashes more than 3 times per second (animation definition scan) |
| A15 | "Tap to pick up, tap to drop" drag alternative | flow test |

### 3.16 Localization and textless build tests

| # | Test |
|---|---|
| Y01 | Language pack validator: missing/extra keys, placeholder mismatch, ICU syntax, maximum length, glyphs missing from the font |
| Y02 | Raw text lint: no embedded text in `ui` and `core` |
| Y03 | Layout sweep with 5 packs (3.5) |
| Y04 | Language switch at runtime: no restart, all open screens update |
| Y05 | **New language folder test:** a temporary `locales/xx` (a copy of tr + a different configuration) is added in CI; the game opens in that language without code changes (DoD) |
| Y06 | Turkish letter rules: `i/İ`, `ı/I` upper/lower case; search normalization; collation |
| Y07 | Plurals and number/date formats via `Intl`; direction and mirroring in `pseudo-rtl` |
| Y08 | `pseudo-cjk`: line height, line breaking (`Intl.Segmenter`), font subset loading |
| Y09 | Grapheme counting in name input; no early validation during IME composition |
| Y10 | Text in the 3D world (nameplates, signs) uses the same text engine; no overflow |
| Y11 | Store screenshot automation is generated from the language pack |

Textless build (`empty` language pack: every key is an empty string):

| # | Test | Criterion |
|---|---|---|
| M01 | UI-level first-60-minutes bot with the `empty` pack | completes; the bot progresses only by icon/position/state class and never looks at text |
| M02 | Core flows U01–U07, U13 with the `empty` pack | complete |
| M03 | Text dependency scan | in the `empty` pack, an interactive element whose visible content consists **only** of text = failure (except the parent area exception list) |
| M04 | Quantity display | a row of dots for 1–5, a bar/jar above that; understandable without digits (visual regression) |
| M05 | Error/rejection feedback | every rejection reason has a pictogram and a sound (completeness test of the rejection code -> pictogram mapping table) |
| M06 | Human test | 1 adult + child playtests with the `empty` build (docs/50 §3.5); every screen that still depends on text is logged as a bug |

### 3.17 Icon tests

| # | Test | Criterion |
|---|---|---|
| IK01 | Forbidden character scan | 0 characters from the emoji/symbol Unicode ranges in source, content, language packs and icon recipes |
| IK02 | Legibility render | every icon at 24/32/48/64 px; at 24 px the smallest detail is >= 2 px |
| IK03 | Silhouette test | with a single-color fill, the icon is not confused with the other silhouettes in the set (nearest-neighbor similarity under the threshold) |
| IK04 | Distinctiveness matrix | similarity score of every icon pair < `ICON_SIM_MAX` (structural similarity, 32 px) |
| IK05 | Color-blind simulation (3 types) | the matrix threshold holds in all three simulations |
| IK06 | Light/dark background | contrast threshold on both backgrounds |
| IK07 | Icon dictionary consistency | one concept, one icon; one icon, one concept; no icons outside the dictionary in the UI |
| IK08 | Animation | an action icon animates its action when tapped; duration 0.2–0.6 s; static under reduced motion |
| IK09 | Object icon = model | the thumbnail and the in-game render come from the same recipe digest; no stale thumbnails |
| IK10 | State pictograms | the 10 placement states + building/ready/new/locked/missing; each is looped and distinguishable |
| IK11 | No letters/digits | no text primitive in icon recipes (static) |
| IK12 | Child recognition test | human-run; >= 4 of 5 children aged 4–6 get it right (docs/50 §3.5); the result is recorded in the icon dictionary (`docs/35` §3.14); an icon that fails moves to "redesign" status and blocks the release candidate |

### 3.18 Tying child playtests into automation

The protocol is in docs/50 §3.5. The rule in this file: every stumble observed in a playtest is turned into an **automated regression** candidate (e.g. "icon X was not understood" -> an IK12 record; "button too small" -> a layout sweep threshold; "deleted by accident" -> an accident-prevention flow test). Tap sequences taken from session recordings (containing no personal data, only coordinates and timing) are kept as gesture machine test fixtures.

### 3.19 Edge scenario catalog

Each scenario: automated test ID + expected behavior. The 12 scenarios from section 70 of the brief (K01–K12), the plan's additions (K13–K18) and this document's additions (K19+). (Here K01–K45 are edge scenario IDs, not the K1–K20 decisions.)

| # | Scenario | Expected behavior | Type |
|---|---|---|---|
| K01 | The player has 1 million objects (save) | the loader rejects with `OBJECTS_HARD_MAX`; peak memory bounded; previous snapshot/recovery screen; no crash | save |
| K02 | Connection drops during save | 1.0: the local save does not depend on the network, no effect. 1.5: the local write completes, the upload is retried | sync |
| K03 | App closes during a build/upgrade animation | the command was applied and journaled **before** the animation; on launch the building is at the new level, the animation does not replay | integration |
| K04 | Device rotation during placement (tablet) | the ghost is kept or cleanly cancelled; no half-written state; orientation locked on phones | device |
| K05 | Deleting a grouped structure | confirmation (>= 10 parts); a single operation; Recycle Bin; a single undo; byte-identical restore | placement |
| K06 | Importing an old Blueprint | remap -> legacy mesh -> placeholder; no silent deletion; missing recipe list | Blueprint |
| K07 | Visiting another island while offline | only built-in/imported islands; the online entry is hidden or a calm "no connection" | offline |
| K08 | Old app version (new save / new content) | no writes, update card; a pack whose `minAppBuild` does not match is not loaded | save |
| K09 | Insufficient storage | docs/39 §3.9 tiers; persistent icon; no data loss | save |
| K10 | Device enters low memory mode | flush caches, lower quality, no crash; if killed in the background, recovery from the journal | performance |
| K11 | Purchase succeeded, response delayed | "processing"; reconciliation at launch; single delivery | purchase |
| K12 | Cloud save conflicts with the local save | no automatic merge; two cards; the player chooses; the other stays in backup for 30 days | sync |
| K13 | App closes while editing a Creation | the draft comes back from the journal; "Finish" state preserved; the last 20 steps of the undo stack | save |
| K14 | Clock set back | no gameplay gain; save intact; Recycle Bin retention does not shrink | offline |
| K15 | Event end in airplane mode | closes by local date; tokens convert; items in the Memento Shop | offline |
| K16 | Process killed during save (every step) | consistent state; loss <= 1 s of trivial commands | save |
| K17 | Corrupt bytes | classification + fallback | save |
| K18 | Two-device conflict, old <-> new version | K12 + K08 together: the newer version's save cannot be chosen; update first | sync |
| K19 | Trying to delete the source of a Creation that is on the island | rejected, or moved to the bin together with its users; no orphan objects | placement |
| K20 | Blueprint containing a module cycle | rejected | Blueprint |
| K21 | Imported island while at the Detail Points cap | import budget check; the current island is not corrupted | save |
| K22 | All parcels full, a building upgrade enlarges the footprint | the upgrade preview shows the overlap; "move" suggestion; no materials spent | placement |
| K23 | A discovery marker and temporary event decor on a parcel being unlocked | the discovery is granted; temporary decor does not block placement | integration |
| K24 | Temporary event decor ends on top of a player object | the temporary decor is removed; the player object stays in place; nothing left floating/unsupported | integration |
| K25 | Reward while the Storehouse cap is full | picture notice for the overflow; the reward is not lost (pending reward box) | economy |
| K26 | Very fast repeated taps (a child "hitting the screen") | no double purchase, double upgrade or double delete; confirmation dialogs do not swallow taps within the first `TAP_GUARD_MS` but do not enable destructive buttons either | UI |
| K27 | 5+ fingers / palm touch | the gesture machine falls back to a camera gesture; no object is moved | UI |
| K28 | Finger leaves the screen while dragging / system gesture (home indicator) | gesture cancelled; the object stays where it was | UI |
| K29 | WebGL/WebGPU context loss | the scene is rebuilt from state; state is unaffected | device |
| K30 | Worker crash (mid-bake) | restart, retry once; on the second failure the Creation stays a draft, with picture notice to the player | integration |
| K31 | Corrupt content pack file | placeholder; the game opens; diagnostics | content |
| K32 | Old save containing a deprecated part | remap/legacy; "legacy part" label | save |
| K33 | Long/mixed-script/whitespace-only/invisible characters in a name field | grapheme limit, trimming, an emblem instead of an empty name | UI |
| K34 | Half-finished drawing on the Drawing Board + background | the draft is kept | save |
| K35 | Attempt to attach more than 8 moving parts | rejection + picture reason | editor |
| K36 | Overview with 36 parcels + night + rain + 8 NPCs | within budget (worst-case scene measurement) | performance |
| K37 | Text scale 150% + `pseudo-long` + 320x568 | no overflow | layout |
| K38 | No storage permission/space on first launch | clear message; the tutorial does not start, or starts in memory with a persistent warning | save |
| K39 | Played on the old device too after restoring from backup | two diverged saves; notice in 1.0; conflict screen in 1.5 | sync |
| K40 | App update + pending journal | command compatibility table or journal skip + diagnostics; snapshot intact | save |
| K41 | Importing the same Blueprint code twice | the digest matches; "already exists" notice; a copy is optional | Blueprint |
| K42 | Attempts to enter the parent area in the default state (Kid Mode) (random taps) | the gate cannot be passed; the question changes; a 30 s safety delay after 3 consecutive wrong attempts (K15 exemption, not counted as a game timer) | UI |
| K43 | Share cancelled in photo mode / the share target errors | the temporary file is deleted; game state is unaffected | UI |
| K44 | The inverse command is invalid during undo | the stack is preserved, picture notice | integration |
| K45 | An imported `.minik` from another content version with a missing pack | placeholder + list; not a rejection | save |

### 3.20 Test -> gate mapping

| Gate | Tests that must be green |
|---|---|
| G1 | 3.8 spike measurement (device) |
| G2 | 3.2, 3.3, 3.6 (kill tests), 3.17 icon gates (first 40 icons), geometry kit unit tests |
| G3 | 3.5 gesture list at 100%; 3.8 60 fps on the mid device |
| G4 | 3.9 L01–L15; QA bot "every object x every rotation" |
| G5 | 3.9 E01–E11, B01–B09; playtests (docs/50) |
| G6 | 3.10 0 failures |
| G7 | 3.11 simulator +/- 15% (180 days + long-horizon run) |
| G8 | vertical slice: 3.4 first-30-minutes bot, M01–M06, fit 0 failures, min device 30 fps, 0 data loss |
| G9 | content validator 0 errors; budget tests |
| G10 | all of 3.12; import tests; O01; 3.7 contracts |
| G11 | 3.8 on every tier; 3.5 layout sweep 0 findings; 3.15, 3.16 |
| G12 | all sets + docs/50 exit criteria |
| G14 | 3.7 against the real backend |

## 4. Data

Test data and generators live under `packages/testkit`; schemas in docs/47.

Bot script step (example):

```json
{ "script": "first60", "locale": "empty", "seed": 1207,
  "steps": [
    { "do": "tapBottle" }, { "do": "walkTo", "target": "shore" },
    { "do": "customize", "slots": ["hair", "top"] },
    { "do": "build", "building": "bld.home.house_01" },
    { "expect": { "as_gte": 1, "has": ["bld.home.house_01"] }, "withinPlayMs": 300000 }
  ] }
```

Layout sweep finding:

```json
{ "screen": "build.catalog", "viewport": "320x568", "locale": "pseudo-long", "textScale": 150,
  "rule": "overflow_x", "selector": "[data-ui=cat-chip-3]", "overflowPx": 14 }
```

Performance measurement record:

```json
{ "island": "synth-5000-dense", "device": "min-android", "build": 142, "path": "overview",
  "fps_p50": 31, "frame_ms_p95": 38, "js_ms_p95": 7.4, "draw_calls": 112, "tris": 141000,
  "mem_mb_peak": 431, "gc_pause_ms_max": 22 }
```

Fit test finding:

```json
{ "pair": ["cpart.hat.straw_01", "cpart.hair.long_03"], "pose": "bend", "kind": "intersect",
  "minDistSubU": -1, "region": "headTop", "sheet": "fit/hat_straw_01__hair_long_03.png" }
```

## 5. Failure cases

| Case | Cause | Prevention | Detection | Recovery |
|---|---|---|---|---|
| Flaky test | timing, order dependency, real clock | fake clock, fixed seed, isolated state | different result on rerun of the same build | the test is not quarantined; fixed within 24 hours, or a root-cause ADR; 3 flakes = the test is rewritten |
| Visual regression false alarm | GPU/driver difference, anti-aliasing | software rendering, fixed viewport, threshold | pixel diff | references are updated only after visual approval |
| CI time bloat | growing number of tests | fast/nightly split, package cache | duration measurement | slow tests move to nightly; a time budget gate on the fast set |
| Property test counterexample cannot be reproduced | seed not recorded | the seed and the shrunk example are written to output on every failure | — | a fixed test under `regressions/` |
| Noise in performance measurement | CI machine load | median of 5 runs, baseline on the same machine | deviation | 10% threshold; the final verdict comes from device measurement |
| Bot breaks on content changes | script tied to IDs | intent-level scripts, the bot resolves prerequisites itself | bot failure | if it is a content bug, the content is fixed (the bot raised a valid alarm) |
| A golden file changed deliberately | format/content update | — | golden diff | new golden + migration + ADR; the old golden stays in the archive |
| The fake server drifts from the real one | behavior differences in 1.5 | contract tests on both implementations | G14 | the contract is updated; both must pass |
| Device test automation breaks | OS update, USB | manual checklist fallback | run failure | docs/50 manual steps |
| A test build hook leaks into production | configuration error | build-time flag + bundle scan | release candidate scan (no `__minik`) | release is blocked |

## 6. Tests and acceptance criteria

Acceptance of this file itself:

- Every item in plan §9, and the 15 test types and 12 edge scenarios from section 70 of the brief, is tied to a test ID in this file (§3.1 and §3.19 tables).
- Every test ID (`U`, `L`, `E`, `B`, `S`, `IAP`, `O`, `A`, `Y`, `M`, `IK`, `K`, `I`) maps to at least one test tagged with the same ID in the codebase; a mapping script reports missing IDs (CI).
- Relation to the 1.0 DoD: core coverage >= 85%; property tests green; save kill/corruption 100%; layout sweep 0 overflows; textless build passes; icon gates green; fit 0 failures; economy 5 profiles on target; purchase edge cases green; O01 and O02 green; 5,000 objects at 30 fps on the min device.
- Fast CI set <= 15 min (docs/46).
- Flaky test rate: < 1% over the last 100 runs.

## 7. Dependencies

docs/50 (QA process, device matrix, bot operation, playtests), docs/51 (synthetic island generator, fault injector, validator tools), docs/39 (save tests), docs/46 (CI pipeline, lint), docs/47 (schemas, basis for the generators), docs/48 (content validator, QA bot input), docs/24 (economy targets), docs/37–38 (budgets), docs/44 (accessibility requirements), docs/45 (language packs), docs/12–13 (fit), docs/14–15 (placement rules), docs/61–62 (first 60 minutes, first 7 days).

Conflicts/gaps with the plan (G0 status):

| # | Topic | Resolution |
|---|---|---|
| 1 | Plan §9 says the layout sweep covers "6 screen sizes" but does not list them | the 6 sizes are defined in §3.5 |
| 2 | G5 social step | Closed in G0: plan G5 = sample island tour + Blueprint code; friend visits and reactions in 1.5. The 7-session bot tests only offline scope |
| 3 | Number of "Wow!" moments | Closed in G0: the plan §3.15 heading is "21 Wow! moments" (numbers 15, 20 and 21 are 1.1+/1.5+/2.0); tests are unaffected |
| 4 | Measuring the "0 timers in the game" DoD item | static field-name scan + no waiting states in bot gameplay + no counter component in the UI; Closed in G0: the Pearl 3 min undo window and the 30 s parent gate wait are safety delays and are exempt from this measurement |
| 5 | Measuring "no data leaves the device" | O02 proxy server test |
| 6 | The "20 key poses" list for the fit test is not in the plan | listed in §3.10 (must be aligned with docs/36) |
| 7 | What the first-60-minutes bot relies on in the textless build | UI-level `data-ui` IDs and state classes; text matching is forbidden |

## 8. New constants (proposal)

| Name | Value | Description |
|---|---|---|
| Coverage targets | core lines 85% (plan), branches 75%; critical subdirectories 95%; geo 80% | — |
| `PBT_RUNS_FAST` / `PBT_RUNS_NIGHTLY` | 200 / 20,000 | runs per invariant |
| `PBT_SEQ_FAST` / `PBT_SEQ_NIGHTLY` | 60 / 400 | command sequence length |
| Layout sweep sizes | 320x568, 360x640, 390x844, 430x932, 768x1024, 1024x768 | 6 screens |
| `VISUAL_DIFF_MAX_PCT` | 0.5% | visual regression threshold |
| `LEAK_SLOPE_MAX` | 1 MB / 10 min | leak test slope ceiling |
| `GC_PAUSE_MAX_MS` | 33 (min device), 16 (mid) | ceiling for a single pause |
| `BAKE_MAX_MS` | 1,500 for 150 parts (min device, worker) | bake time |
| `PATH_MAX_MS` | 20 | worst-case path (worker) |
| `GRIND_MAX_ACTIONS` | 30 | ceiling on repeating the same action for a single unlock; validated with the simulator |
| `ICON_SIM_MAX` | 0.80 | structural similarity ceiling for an icon pair |
| `TAP_GUARD_MS` | 400 | enable delay of a destructive confirmation button |
| `FIT_POSES` | 20 (character), 8 (animal) | number of key poses |
| `FIT_NPC_SAMPLES` | 1,000 | seeded NPC appearance samples |
| Flaky test ceiling | < 1% (last 100 runs) | — |
| Test ID prefixes | U, L, E, B, S, IAP, O, A, Y, M, IK, K, I | code-to-doc mapping |
