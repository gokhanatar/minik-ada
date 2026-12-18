# 51 — Debugging Tools

> Scope: 1.0 = the hidden menu and all in-game tools in the developer build, the command-line/browser tools under `tools/`, and the single diagnostics screen in the production build (support code). 1.1–1.2 = inspectors for the new systems (Ezgi Kutusu (Melody Box), rule blocks). Online (1.5+) = sync/conflict inspector, the fake server panel connects to the real staging environment, moderation status viewer. 2.0 = chunk streaming and multi-island visualizers.

## 1. Goal and principles

1. **Tools are mandatory, not decoration** (brief 97). A system is not "done" without its visualizer and validator.
2. **Not in production:** all debugging code is separated by a build-time flag (`__DEV__`) and tree-shaken out of the store build. The only thing left in production is the read-only diagnostics screen (§3.7).
3. **If a tool writes state, it writes through commands:** granting resources, turning the clock, skipping a quest are `debug.*` commands (`origin: "debug"`). This way debugging also goes into the journal, is replayed, and passes the invariant checks.
4. **Every tool opens with a single tap,** does not pause the game, is usable on a mobile screen (48 dp targets), and has a keyboard shortcut in the browser.
5. **Tools also use the procedural language:** plain text is allowed in the debug UI (it is developer-facing and not localized), but the ban on emoji/symbol characters applies here too.
6. **Reproducibility:** every tool can export what it shows (JSON/PNG) and attach it to a bug report.
7. **Debug saves are flagged:** a save that has seen a `debug.*` command gets `integrity.debugTouched = true`; in 1.5 the server does not count these saves as normal player data.

## 2. Decisions

| Decision | Counterpart in the tools |
|---|---|
| K8 | the coordinate overlay shows values as integer `U`, cell and parcel; if a floating-point value appears, the tool turns red |
| K9 | command/event tracer, undo stack viewer, replayer |
| K7 | connection graph visualizer (support = reachability) |
| K15 | the "time shifter" does not skip real waits (there are none); it shifts the game clock, time of day, device date (event window) and play time |
| K12 | the analytics ring buffer and the diagnostics log stay on the device only; export is manual |
| K13 | Geo Studio, fit-tester, thumb-baker, icon-forge |
| K0 | the fake server panel and fault injector are the manual counterpart of the contract tests in 1.0 |
| Plan §9, §11.2 | the tool list is completed in this file |

## 3. Rules and flows

### 3.1 Accessing the hidden menu

| Environment | How to open |
|---|---|
| Browser (web-dev) | keyboard `F2` or the `` ` `` key; `?debug=1` in the address bar; a semi-transparent handle in the bottom-right corner (a small gear pictogram in the game's own geometry language; not a letter or symbol character) |
| Device, developer build | three-finger press and hold for 1 s (anywhere on the screen); or tap the AS badge in the HUD 5 times quickly |
| Device, beta build | diagnostics screen + feedback only; the hidden menu sits behind the `debug.menu` flag and the parent gate, off by default |
| Store build | the hidden menu code is **not** in the bundle. Diagnostics screen only (Settings -> parent area -> Support) |
| Headless / CI | `window.__minik.debug.*` API (test build only); CLI tools |

Menu structure: a bottom sheet with 6 tabs: **World** (Dünya; visualizers), **State** (Durum; inspectors), **Performance** (Başarım; meters), **Cheats** (Hile; tools that write state), **Faults** (Arıza; injectors), **Data** (Veri; validators, export). Active overlays stay on screen even after the menu closes; a small "active overlays" bar in the top left turns them all off with a single tap.

Shortcut profiles (one-tap overlay sets): `yerleşim` (layout: footprint + collision + socket + coordinates), `editör` (editor: socket + connection graph + budget), `başarım` (performance: FPS + memory + draw + chunk), `yapay zekâ` (AI: NPC path + interaction points), `girdi` (input: gesture state + touch points).

### 3.2 Tools from section 97 of the brief (15)

| # | Tool | What it shows | How to open | Exports |
|---|---|---|---|---|
| 1 | **Object inspector** | the full state of the selected object: `uid`, `ref` (content ID or Creation), `pos/yaw/tilt/scaleQ`, colors, flags, `objectExtra`, zone, parent surface; summary of the content definition (`ver`, `scaleClass`, `overlapClass`, `cost`); live validator result (state + reasons + fixes); the last 10 commands that touched this object | State -> Object; or long-press the object while the overlay is on | JSON |
| 2 | **Island coordinate overlay** | the point under the finger/cursor: `U (x,y,z)`, cell `(cx,cz)`, parcel `(px,pz)`, terrain level, ground paint, chunk ID; grid lines (cells thin, parcels thick), origin marker, axis arrows, open/locked parcel shading | World -> Coordinates | screenshot |
| 3 | **Collision visualizer** | every object's collision boxes (AABB blue, OBB orange wireframe); intersecting volumes hatched red; overlap class label; `visualBounds` as a thin line; "selected only" / "visible chunks" / "all" modes | World -> Collision | PNG |
| 4 | **Footprint visualizer** | cell shading on the ground: occupied (layers 0/1/2/3 in separate colors), reserved (in front of doors, NPC entry points, parcel borders), building door point and approach cell; difference between the occupancy grid and one recomputed from state (blinks if they differ) | World -> Footprint | PNG, grid dump |
| 5 | **Connection graph visualizer** | in the Creation Editor and on Creations on the island: node = part center, edge = socket pair (solid line) or surface contact (dashed line); ground roots green; BFS depth as a color gradient; unreachable parts purple; `selfSupported` parts marked with a double ring; tapping a part previews "what breaks off if this is deleted" | World -> Connection graph (suggested automatically in the editor) | JSON (graph), PNG |
| 6 | **FPS meter** | instant and 1 s average FPS; frame time graph (last 120 frames) p50/p95/p99; per-frame breakdown of JS time, render time and idle time; budget line (by device class); dropped frame counter | Performance -> FPS; small always-visible mode | CSV |
| 7 | **Memory meter** | JS heap (where supported), GPU resource counters (mesh, texture, buffer byte estimates), thumbnail and bake cache fill, pool usage, time of the last memory warning, 30 s slope; budget line | Performance -> Memory | CSV |
| 8 | **Draw call meter** | draw calls, visible triangles, instance count, material count, shadow pass cost; per-chunk breakdown table; "10 most expensive objects" list | Performance -> Draw | CSV |
| 9 | **Active object meter** | counts of logical objects (state) / instantiated render objects / instances / animated / skinned characters / particles / active NPCs and animals / active interaction points; chunk representation tier distribution (near, mid, far) | Performance -> Objects | CSV |
| 10 | **Save validator** | checks the current state or a selected file end to end: header fields, CRC/SHA/HMAC, schema, plausibility P01–P15 (docs/39 §3.6.3), quarantine list, journal chain continuity, byte-identical re-encoding; pass/fail and details for each item. "Take snapshot now" and "replay from journal and compare" buttons | Data -> Save; CLI `save-inspector verify <file>` | report JSON |
| 11 | **Blueprint validator** | the selected Blueprint or a pasted code: `formatVer`, digest, ID resolution (for each part: same version / remap / legacy / placeholder), budget, support graph, module depth, missing recipes; visual preview | Data -> Blueprint; CLI `save-inspector blueprint <code or file>` | report JSON |
| 12 | **Economy simulator** | 5 profiles x 180 days Monte Carlo + long-horizon run (active 730, casual 1,825 days; release caps; `docs/24` §3.12): AS curve, unlock intervals, bottleneck material, Coins (Sikke) accumulation/inflation, "no progress for 48 hours" alarm, single-session burn-through and grind-wall extremes; difference from the target curve | CLI `pnpm econ:sim [--profile ... --days 180|730|1825 --runs N]`; HTML report. In-game, Data -> Economy only compares "this save's actual curve" with the target | CSV, HTML |
| 13 | **Resource generator** | material, Coins, Inspiration, Pearls (local), recipes, character parts, animals, research, parcels, grant/remove AS; presets "unlock everything", "reset to new player", "fill/empty the Storehouse". All are `debug.grant` commands | Cheats -> Resources | — |
| 14 | **Time shifter** | (a) game clock: time-of-day slider, cycle speed x1/x10/x60, weather preset; (b) in-game day counter +1 (3 daily suggestions, weekly theme; the Market shelf is not tied to the day counter, stock refreshes as you play); (c) **fake device date**: opening/closing the event window, season and hemisphere; clock-rollback scenario; (d) play time +N min (Pearls undo window, Recycle Bin, break suggestion); (e) sim tick rate. There is no button to skip real waits, because the game has no waits | Cheats -> Time | — |
| 15 | **Quest debugger** | active quests: step, objectives, counters, the last matching event for each objective; unlock condition tree (each node true/false); "why is it not showing" explanation; the pool of 3 daily suggestions; buttons: complete step, reset quest, re-grant reward (idempotency key test), redraw pool | State -> Quests | JSON |

### 3.3 Additional tools from the plan

| # | Tool | What it shows | How to open |
|---|---|---|---|
| 16 | **Socket visualizer** | every socket: type color, normal arrow, gender; snap radius (12 px screen circle); during a drag, candidate socket pairs and why one was chosen (priority order: socket, surface, guide, grid, free); incompatible pairs faded | World -> Socket |
| 17 | **Synthetic island generator** | 100 / 500 / 1k / 5k / 10k objects; profiles `uniform`, `dense`, `creations`, `lights`, `npc`; seed input; backs up the current island to a safety backup and loads the generated one; "realistic 30-day bot island" option | Cheats -> Synthetic island; CLI `pnpm synth:island --n 5000 --profile dense --seed 7 -o ada.minik` |
| 18 | **Network fault injector** | per-service (`Account`, `Sync`, `Social`, `Entitlement`, `RemoteContent`, `Moderation`) state selector: normal / offline / timeout / N% drop / latency ms / `denied` / `conflict`; for `Iap`: cancelled, pending, delayed response, "acknowledged but the process died", refund | Faults -> Network and Purchase |
| 19 | **Memory fault injector** | send a memory warning event; artificial memory fill (N MB); force-flush caches; trigger WebGL/WebGPU context loss; kill a worker (bake/path/save/merge) | Faults -> Memory |
| 20 | **Storage fault injector** | per `Storage` call: fail on the Nth call, `ENOSPC`, slow writes, "process died" mid-write (deliberately terminates the app), fake free-space value, random bit flips in the file | Faults -> Storage |
| 21 | **Economy simulator (CLI)** | see 12 | `tools/econ-sim` |

### 3.4 Additional tools (added by this document)

World overlays:

| # | Tool | What it shows | How to open |
|---|---|---|---|
| 22 | Chunk / LOD visualizer | parcel borders; chunk representation tier by color (near/mid/far); dirty chunks blink; rebatching queue and frame budget usage; active LOD label per object; impostor frame | World -> Chunk |
| 23 | Interaction point visualizer | sit/use points, their directions, approach cell, the entity using them; unreachable points in red | World -> Interaction |
| 24 | NPC / path visualizer | every NPC and animal: schedule row, target, state, computed path; pathfinding grid (walkable/blocked); dirty region refresh; path cache hit rate; "off-screen, not simulated" marker | World -> NPC |
| 25 | Terrain visualizer | cell height level number, ramp edges, auto-edge pattern index, water cells, ground paint layer, "is it flat" check for buildings | World -> Terrain |
| 26 | Zone and theme visualizer | tagged zone cells, zone tag (`tag`), parcel theme, active music/ambience layer | World -> Zone |
| 27 | Light and shadow visualizer | night light budget usage, light radii, shadow cascade boundary, contact shadow blobs | World -> Light |
| 28 | Camera inspector | target point, distance, pitch, yaw, FOV; bounding box clamping; below-terrain guard; list of faded occluders; spring damping states | World -> Camera |
| 29 | Placement validator tracer | live while the ghost is dragged: state (one of the 10 states), all reasons, suggested fixes, which rule decided, validation time (microseconds) | World -> Validator |
| 30 | Fitting (fit) heat map | inter-layer distance on the character: interpenetration red, gap blue; pose selector (20 key poses); coverage/require bitmasks; attachment frame axes | State -> Character -> Fitting |

State inspectors:

| # | Tool | What it shows | How to open |
|---|---|---|---|
| 31 | Command / event tracer | streaming list: `seq`, `gestureId`, command type, payload (collapsible), result (applied/rejected + code), derived commands (indented), emitted events, duration; filter (system, type, rejections only); "replay up to this point" | State -> Commands |
| 32 | Undo stack viewer | island and editor stacks: label, inverse command list, validity pre-check; redo stack | State -> History |
| 33 | State tree explorer | `SaveRoot` branches read-only; search; diff between two moments; branch size (bytes) | State -> Tree |
| 34 | Replayer | pick a snapshot + journal, play step by step or fast; `check` digest comparison at every step; stop at the divergence point | Data -> Replay; CLI `save-inspector replay` |
| 35 | Inventory and wallet inspector | currencies, materials and their caps, recipes, entitlements (source: store/cache), last 200 wallet ledger entries, idempotent reward keys | State -> Inventory |
| 36 | Progression inspector | CP breakdown (by source type), AS threshold, uniqueness set, diminishing-returns counters, Affinity XP, research tree state, upcoming unlocks and their missing conditions | State -> Progression |
| 37 | Condition evaluator | paste any `Condition`/`Objective` JSON -> tree with per-node result; "why is this content locked" lookup | State -> Condition |
| 38 | Creation inspector | part list, budget (parts/detail/moving), health indicator inputs (unsupported, coplanar), `bakedHash`, bake time and output triangle count, module tree; "rebake", "skip cache" | State -> Creation |
| 39 | Quarantine and legacy viewer | quarantined items (reason, raw data), re-validate button; list of legacy/placeholder objects and the remap result | State -> Quarantine |
| 40 | Collection / discovery / event inspector | items found, page rewards, discovery conditions (night/weather/season), event window and token state | State -> Collection |
| 41 | Input / gesture state inspector | touch points (circle + ID), gesture machine state, thresholds (8 px / 120 ms / 350 ms) with live counters, last 20 transitions, resulting intent; "why was the object gesture cancelled" | Performance -> Input |
| 42 | Audio mixer inspector | levels of the 7 buses, active music layers (base, zone, time of day, event), number of voices playing, last triggered sound and its cause | State -> Audio |
| 43 | Feature flag panel | all flags, their sources (build / `flags.json` / local override), on/off; trying the 1.5 surfaces (World sub-tabs) against the fake server | Cheats -> Flags |
| 44 | Fake server panel | in-browser instance of `testkit/fake-server`: generate a fake friend, fake visit, fake reaction, second-device save (conflict scenario), pick a moderation response | Cheats -> Fake server |
| 45 | Analytics and diagnostics viewer | local ring buffer events (name, fields, time), funnel summary; diagnostics log; "requests leaving the device" counter (must be 0) | Data -> Logs |

UI and content:

| # | Tool | What it shows | How to open |
|---|---|---|---|
| 46 | Layout overlay | safe area bounds, touch target boxes (below 48/64 dp in red), spacing between targets, overflowing text marker, DOM node count | Performance -> Layout |
| 47 | Language and text tools | switch language pack on the fly (`tr`, `pseudo-long`, `pseudo-rtl`, `pseudo-cjk`, `empty`); show key names; highlight missing keys; text scale slider; labels on/off | Cheats -> Language |
| 48 | Accessibility simulator | color blindness filters (3 types), high contrast, reduced motion/effects, left/right-hand layout, single-finger mode | Cheats -> Accessibility |
| 49 | Content browser | all definitions: search/tags; thumbnail, `spatial` summary, unlock condition, recipe; "place on island", "grant", "open in Geo Studio" (in the browser) | Data -> Content |
| 50 | Icon gallery | all action/state icons at 24/32/48/64 px, light/dark backgrounds, animated preview, silhouette mode, 3 nearest neighbors, vocabulary concept and recognition test result | Data -> Icons |
| 51 | Tutorial inspector | step flags, active hint, finger ghost target; skip/undo/reset step | Cheats -> Tutorial |
| 52 | Quality profile panel | force low/medium/high/reduced; freeze adaptive quality; change shadow, particle and skinned character limits one by one; force the WebGPU/WebGL2 path (restarts) | Performance -> Quality |
| 53 | Screenshot and bug package | one tap: screenshot + snapshot save (`.mks`) + last 200 commands + diagnostics log + device info + active overlays -> a single zip, system share sheet | button in the menu header; `F9` in the browser |
| 54 | Camera path recorder | record/play scripted paths for performance tests (close, mid, overview, fast pan) | Performance -> Camera path |
| 55 | Playtest mode | tap sequence and screen recording (no face/voice), stuck-marker button (hidden corner tap for the facilitator), session summary export (docs/50 §3.5.3) | Cheats -> Playtest |

### 3.5 Tools under `tools/` (outside the game)

| Tool | Type | What it does / shows | How to run |
|---|---|---|---|
| `econ-sim` | CLI + HTML report | 5 profiles x 180 days Monte Carlo + long-horizon run; AS curve, bottleneck, inflation, alarms; reads content tables directly from `content/` and runs the core economy code (no copy of the formulas) | `pnpm econ:sim` |
| `thumb-baker` | CLI (headless render) | object thumbnails, atlases, contact sheets (docs/48 §3.6) | `pnpm content:build` step 4; `pnpm thumbs <id>` for a single object |
| `icon-forge` | CLI + browser preview | SVG + raster from action/state icon recipes; quality gate report (legibility, silhouette, distinctiveness matrix, color blindness) | `pnpm icons:build`, `pnpm icons:check`, `pnpm icons:preview` |
| `geo-studio` | browser app | live recipe preview, parameters, LOD, derived textures, style inspector, character/animation/building modes (docs/48 §3.12) | `pnpm geo:studio` |
| `fit-tester` | CLI + HTML report | pairwise combination x 20 pose fitting test; heat table; contact sheets (docs/49 §3.10) | `pnpm fit:test [--part <id>]` |
| `synth-island` | CLI | generates a synthetic island save file (see tool 17) | `pnpm synth:island` |
| `save-inspector` | CLI + browser viewer | opens a save/journal/`.minik`/Blueprint file: header dump, section sizes, schema and plausibility results, quarantine, trial migration, diff between two saves, journal replay, top-down island preview; on a corrupt file, as much of a recovery dump as possible | `pnpm save:inspect <file> [verify\|diff\|replay\|migrate\|dump\|blueprint]` |
| `content-check` | CLI | validator rules (docs/48 §3.7); a single definition or all; rule filter | `pnpm content:check [--rule V-B01]` |
| `layout-sweep` | CLI (Playwright) | 6 screens x 5 languages x text scale sweep; findings list + screenshots | `pnpm test:layout` |
| `bot` | CLI | headless bots (first 60 min, chaos, QA bots Q01–Q22) | `pnpm bot <name> [--seed N]`, `pnpm qa:object <id>` |
| `perf-run` | CLI | synthetic island + camera path measurement (browser); scripted run on a device and pulling the measurement file | `pnpm test:perf`, `pnpm perf:device` |
| `store-shots` | CLI (Playwright) | store screenshot automation, from the language pack | `pnpm store:shots` |

Shared CLI rules: exit code 0 = clean; machine-readable output with `--json`; every tool accepts `--seed` and gives the same output for the same seed; tools use the core and content packages directly and do not copy rules.

### 3.6 Rules for tools that write state

| Rule | Description |
|---|---|
| Command | every write is a `debug.<action>` command; it has a schema; it is written to the journal |
| Flag | on the first `debug.*` command, `integrity.debugTouched = true`; visible on the diagnostics screen |
| Safety backup | destructive tools (synthetic island, reset, "unlock everything") take a safety snapshot first; an "undo tool" button in the menu |
| Validation is never skipped | even `debug.grant` passes cap and schema checks; exceeding a cap needs a separate, explicitly named `debug.forceInvalid` command, used only for plausibility/quarantine tests |
| Build flag | `debug.*` handlers are registered only in the `__DEV__` build; if such a command shows up in the journal in production, replay stops there |
| Fault injector | does not write state; it is a "fault layer" wrapping the port implementations (plugged in via DI). The production composition root has no such layer |

### 3.7 The only screen left in production: diagnostics and support

Location: Settings -> parent gate -> Support. Read-only; it does not write state.

| Section | Contents |
|---|---|
| Support code | 8 characters: app build + last error class + short digest (docs/39 §3.6.4). Contains no personal data |
| Version | app build, `saveVersion`, `contentVersion`, device class, render path, WebView/OS version |
| Save status | time of the last successful write, snapshot and backup counts, quarantine count, free space, "save pending" state |
| System `diagnostics()` | a short self-status for each system (plan §7.9): counters, last error code |
| Actions | "Tanılama dosyasını paylaş" ("Share diagnostics file"; journal + digest; the save file is attached only with **separate** consent), "Anlık yedek al" ("Take a backup now"), "Adamı dışa aktar" ("Export my island"), "Satın alımları geri yükle" ("Restore purchases") |
| Information | "Adan bu cihazda saklanır" ("Your island is stored on this device"); a note that no data leaves the device |

Diagnostics log: a ring (2 x 256 KB), one structured record per line (`t`, `sys`, `ev`, code, numeric fields). Free text, player names, Creation names and user names inside file paths are **never written** (the log writer schema prevents it).

## 4. Data

Debug commands (developer build only):

```json
[
  { "type": "debug.grant", "payload": { "rewards": [ { "kind": "material", "id": "res.raw.wood_01", "n": 40 },
                                                     { "kind": "currency", "id": "cur.soft.sikke_01", "n": 1000 } ] } },
  { "type": "debug.setClock", "payload": { "phase": "night", "dayCountAdd": 1, "weather": "rain" } },
  { "type": "debug.setDeviceDate", "payload": { "y": 2027, "m": 3, "d": 21 } },
  { "type": "debug.questSet", "payload": { "id": "qst.story.sailor_02", "step": 0, "complete": true } },
  { "type": "debug.setLevel", "payload": { "as": 14 } },
  { "type": "debug.loadSynthetic", "payload": { "n": 5000, "profile": "dense", "seed": 7 } }
]
```

Fault layer configuration:

```json
{ "storage": { "failOnCall": 5, "error": "ENOSPC", "killAfterWrite": false, "freeSpaceMb": 3 },
  "iap": { "mode": "delayed", "delayMs": 20000, "killBeforeAck": true },
  "sync": { "mode": "flaky", "dropPct": 30, "latencyMs": 1500 },
  "memory": { "warnEverySec": 45, "ballastMb": 120 },
  "render": { "loseContextAfterSec": 30 } }
```

Bug package contents (tool 53):

```
bug-<build>-<time>.zip
  shot.png                 screenshot (with active overlays)
  save.mks                 snapshot save
  journal-tail.json        last 200 commands (decoded)
  diag.log                 diagnostics log
  device.json              device class, OS/WebView, render path, quality profile, flags
  overlays.json            active debug overlays, camera state
  perf.json                last 120 frame times, memory, draw counters
```

System `diagnostics()` output (example):

```json
{ "sys": "save", "ok": true, "lastWriteOkAt": 1790000000000, "lastSeq": 8841, "snapshots": 3, "daily": 7,
  "quarantine": 0, "pendingFailures": 0, "freeMb": 2140, "lastError": null }
```

Overlay color key (color-blind safe; every color is also distinguished by a pattern):

| Overlay | Fill / line |
|---|---|
| Footprint occupied | solid fill, 4 shades by layer |
| Reserved cell | cross-hatching |
| Collision AABB / OBB | solid wireframe / dashed wireframe |
| Intersection | dense hatching |
| Socket | shape by type: flat = square, edge = line, post = circle, hole = ring, hinge = arc, rail = double line, hanger = triangle |
| Unsupported part | purple outline + dotted fill |

## 5. Failure cases

| Case | Cause | Prevention | Detection | Recovery |
|---|---|---|---|---|
| Debug code leaked into production | configuration error | build-time flag; tree shaking | release candidate bundle scan: 0 matches for `debug.`, `__minik` and tool strings; bundle size diff | release is blocked |
| A debug save mistaken for real progress | save played on a developer device | `debugTouched` flag | diagnostics screen; the server in 1.5 | the save is used normally, it is only flagged |
| A tool slows the game and skews measurement | overlay drawing cost | counters only in measurement mode; zero cost while overlays are off | the "overlay cost" row of the FPS tool | performance is measured without overlays (`perf-run` enforces this) |
| Fault injector left on by mistake | human error | a persistent banner on screen while an injector is active; reset when the session closes | banner | restart |
| A tool corrupted state (`forceInvalid`) | deliberate test | safety backup | plausibility check | "undo tool" |
| A visualizer disagrees with state | tool bug | the tool reads data separately from state and from the derived index and shows the difference | difference warning | logged as a tool or index bug |
| A tool crashes on a large island | 10k-object overlay | visible-chunk limit; object count cap | — | "selected only" mode |
| `save-inspector` crashes on a corrupt file | unguarded reads | the same defensive code path as the game's loader | tests with the corrupt golden set | partial dump |
| Personal data in the diagnostics log | free-text writes | structured schema; no text field | log schema test + sample scan | the field is removed |
| Hidden menu opened by a child (beta) | gesture discovery | in beta, a flag + parent gate; no code in the store build | — | — |
| Fake device date left on | human error | a marker in the HUD while a fake date is active; not written to the save (session-only) | marker | restart |

## 6. Testing and acceptance criteria

- Each of the 15 tools from section 97 of the brief is defined in §3.2 and works in the vertical slice (vertical slice scope: "debug menu").
- A visual smoke test for every visualizer: the overlay is turned on in a fixed scene and the screenshot is compared with a reference.
- Every `debug.*` command has a schema and a unit test; all of them pass the invariant checks (except `forceInvalid`).
- Production build scan: 0 matches for debug strings, `debug.*` handlers, the fault layer and `window.__minik` (CI, release candidate).
- Extra per-frame cost is 0 while overlays are off (measured); while on, the cost is a separate row in the FPS tool.
- `save-inspector verify` gives the same classification as the game's loader for every file in the golden archive (equivalence test).
- The K01–K45 scenarios in docs/49 §3.19 can be reproduced manually with the fault injector (the tool steps for each scenario are in the reproduction table under `docs/kapilar`).
- A bug package (tool 53) on its own is enough to reproduce a bug on another machine: the save is loaded from the package and the last commands are replayed.
- Diagnostics log schema test: no free-text field.
- Geo Studio, fit-tester, icon-forge and thumb-baker are working at gate G2 (plan Phase 2).

## 7. Dependencies

docs/46 (command pipeline, DI, port wrappers, flags), docs/39 (save format, plausibility, quarantine, support code), docs/47 (state schema), docs/48 (Geo Studio, validator, thumbnail and icon generation), docs/49 (test IDs, edge scenarios), docs/50 (QA bots, bug reports, playtest mode), docs/14–15 (validator states, sockets, support), docs/18–19 (camera, gesture machine), docs/20–21 (NPCs, animals), docs/24 (economy simulator targets), docs/37–38 (budget lines, quality profiles), docs/43 (analytics events), docs/12 (fitting).

Contradictions/gaps in the plan (closed at G0):

| # | Topic | G0 decision |
|---|---|---|
| 1 | A "time shifter" tool is required (brief 97, plan §9), but the game has no timers (K15) | Closed at G0: the tool shifts the game clock, day counter, fake device date and play time; it has no wait-skipping function. The 3-minute Pearls undo window and the 30 s parent gate wait are safety delays, not timers (this file is consistent) |
| 2 | Plan §7.9 says "every system provides `diagnostics()` (support code screen)"; the screen's location and contents are undefined | Closed at G0: §3.7 (this file is consistent) |
| 3 | The economy simulator is listed as a "CLI"; its in-game counterpart is unclear | Closed at G0: simulation is CLI only; in-game there is only a comparison of the actual curve with the target (this file is consistent) |
| 4 | Server acceptance in 1.5 of a save changed through debugging | Closed at G0: the `integrity.debugTouched` field (docs/47 §4.2.1 `meta.integrity`) (this file is consistent) |
| 5 | The plan does not say how the hidden menu is opened | Closed at G0: §3.1 (this file is consistent) |
| 6 | Relationship between the beta feedback button (item 96) and the bug package tool | Closed at G0: same packager; in beta the save file is attached only with separate consent (this file is consistent) |
| 7 | `layout-sweep`, `content-check`, `bot`, `perf-run`, `store-shots` are missing from the `tools/` list | Closed at G0: added in §3.5 (tool counterparts of the functions in plan §9 and §5.5) (this file is consistent) |

## 8. New constants (proposed)

| Name | Value | Description |
|---|---|---|
| Hidden menu gesture | three fingers for 1 s; or 5 quick taps on the AS badge | developer build |
| Browser shortcuts | `F2` menu, `F9` bug package | web-dev |
| Menu tabs | 6 (World, State, Performance, Cheats, Faults, Data) | — |
| Tool count | 55 in-game + 12 `tools/` | §3.2–3.5 |
| FPS graph window | 120 frames | — |
| Memory slope window | 30 s | — |
| Command tracer buffer | 500 operations | in memory |
| Bug package command tail | last 200 commands | — |
| Diagnostics log | 2 x 256 KB ring | same as docs/39 |
| Overlay object cap | 2,000 (above that, falls back to "visible chunks" mode) | — |
| Game clock speed multipliers | x1, x10, x60 | time shifter |
| Synthetic island sizes | 100, 500, 1k, 5k, 10k | plan §9 |
| Synthetic island profiles | `uniform`, `dense`, `creations`, `lights`, `npc` | docs/49 §3.8 |
| Support code | 8 characters | docs/39 |
| `integrity.debugTouched` | boolean | marker for a save that has seen debugging |
