# 46 — Architecture

> Scope: 1.0 = all layers, packages, the command/event core, service interfaces (with `Local*/Null*` implementations), lint rules, CI pipeline and ADR process in this file. 1.1–1.2 = no new systems; content and a few commands are added. Online (1.5+) = `Firebase*` implementations under `packages/services`, `apps/server` gets filled in; core, ui and render do not change. 2.0 = an island selector in the `island` system for multiple islands; chunk streaming in render.

## 1. Goal and principles

1. **Single write path:** game state changes only through a `Command`. Undo/redo, the save journal, the 1.5 op-log and analytics are all fed from the same stream (K9).
2. **One-way dependencies:** `core` knows nothing about any presentation/platform layer. A circular dependency is a build error.
3. **No god manager:** an all-knowing `GameManager`-style class is forbidden. Systems are small, pure and unaware of each other; they communicate through commands and events.
4. **Determinism:** for the same initial state + the same command sequence, core always produces the same state. Time and randomness are injected from outside.
5. **No built-in online assumption:** 1.0 code never hard-codes "there is no server"; only the service implementation is empty (plan §7.10).
6. **Extension through data:** new content = definition + recipe. A content ID must never appear in code as a string literal.
7. **Everything runs headless:** core + content run in Node without a browser/DOM/GPU (tests, simulator, Cloud Functions in 1.5).

## 2. Decisions

| Decision | Architectural counterpart |
|---|---|
| K1 | TypeScript (strict), Vite, Babylon.js (WebGPU, WebGL2 fallback), Svelte 5, Capacitor. Core's independence from Babylon is required for the Godot fallback |
| K8 | Floating point inside core only for intermediate calculations; state and command payloads are integers |
| K9 | §3.3–3.4 command pattern |
| K0, K11, K12 | §3.8 service interfaces; `wallet` isolation |
| K13 | `packages/geo` is an independent package; used by render and tools, not by core |
| K17, K18, K19 | `packages/i18n`; raw text and emoji lint rules (§3.9) |
| K15 | Core has no timer API tied to the real clock; `setTimeout`/`Date.now` are forbidden in core |

## 3. Rules and flows

### 3.1 Layers

```
apps/game  (composition root: DI, bootstrap, Vite entry, Capacitor shells)
   |
   +--> ui (Svelte 5)  ----+
   +--> render (Babylon) --+--> core (pure TS) --> content/schema (Zod schemas + types)
   +--> input  ------------+        ^
   +--> services (Local/Null; 1.5: Firebase) --+      (core only defines interfaces; it does not know the implementations)
   +--> platform (Capacitor + web fakes) --+
   +--> i18n
   +--> content (compiled pack + loader)
tools/*  --> core, content, geo   (headless)
geo      --> (nothing)
```

| Layer | Responsibility | Does not contain |
|---|---|---|
| `core` | state, commands, systems, validators, event bus, save encoder (pure byte operations), condition language, port interfaces | DOM, Babylon, Capacitor, `fetch`, file access, real clock, `Math.random` |
| `content/schema` | Zod schemas, derived types, constant tables | game rules, IO |
| `content` | definition JSONs, compiler, validator, runtime loader (`ContentDb`) | game rules |
| `geo` | procedural geometry kit; parameters in, raw buffers out | Babylon types, IO |
| `render` | views subscribed to state events: chunk manager, instancing, baker (worker), camera, VFX, character merging | game rules; does not write state |
| `input` | Pointer Events -> gesture state machine -> intent (`Intent`) | game rules; ui/controllers turn intents into commands |
| `ui` | Svelte components; reads selectors, sends commands | writing state, content IDs, raw text |
| `i18n` | ICU runtime, language pack loader, font manager | game rules |
| `platform` | `Storage, Iap, Share, Haptics, Notifications, Lifecycle, DeviceInfo` implementations (Capacitor + web fake) | game rules |
| `services` | `AccountService, SyncService, SocialService, EntitlementService, RemoteContentService, ModerationService, Analytics` implementations | UI |
| `testkit` | fake server, contract tests, golden files, generators (arbitraries), bot driver | — |
| `apps/game` | wiring, bootstrap order, feature flags | game rules |

### 3.2 Package boundaries and allowed dependency directions

Can the package in the row import the one in the column (E = yes, blank = forbidden):

| importer \ target | schema | core | content | geo | i18n | platform | services | render | input | ui | testkit |
|---|---|---|---|---|---|---|---|---|---|---|---|
| `content/schema` | — | | | | | | | | | | |
| `core` | E | — | | | | | | | | | |
| `content` | E | | — | | | | | | | | |
| `geo` | | | | — | | | | | | | |
| `i18n` | E | | | | — | | | | | | |
| `platform` | E | E (port types only) | | | | — | | | | | |
| `services` | E | E (port types + pure validators) | | | | E | — | | | | |
| `render` | E | E | E | E | | | | — | | | |
| `input` | | E (types only) | | | | | | | — | | |
| `ui` | E | E (selectors, command creators) | | | E | | | | | — | |
| `testkit` | E | E | E | E | E | E | E | | | | — |
| `apps/game` | E | E | E | E | E | E | E | E | E | E | |
| `tools/*` | E | E | E | E | E | | | E (thumb-baker, geo-studio only) | | | E |

Additional rules:
- `core`'s external library allowlist: `zod`, a MessagePack encoder, a deflate library, `fast-check` (tests only). No other package.
- `ui` -> `render` and `render` -> `ui` are forbidden. Shared needs (screen position, selection box) go through the `ViewBridge` interface in `apps/game`; the interface type lives in `core/ports`.
- `ui` -> `platform`/`services` is forbidden: if the UI needs a service, it goes through a command or the application controller (`AppController`) on `core/ports`.
- Packages are consumed only through their own `index.ts` exports; deep path imports (`@minik/core/src/...`) are forbidden.

### 3.3 Command pattern

Draft interfaces (schema level; implementation in Phase 2):

```ts
interface Command<T extends string = string, P = unknown> {
  type: T;                 // "domain.action": "island.placeObject", "creation.addPart", "wallet.spendPearls"
  payload: P;              // integers, strings and IDs only; a Zod schema is mandatory
}
interface CommandMeta {
  seq: number;             // operation sequence (incremented by 1 per root command)
  gestureId: number;       // commands from the same user gesture share the same ID
  gameMs: number;          // injected game clock
  origin: "player" | "system" | "replay" | "import" | "debug" | "bot";
}
interface Ctx {            // read-only context passed to handlers
  content: ContentDb;      // content queries
  now: number;             // gameMs
  rng: Rng;                // generator derived from (seed, counter) in state; the counter is part of state
  flags: FeatureFlags;
  limits: Limits;          // budget and cap table
}
interface CommandHandler<C extends Command> {
  type: C["type"];
  schema: ZodType<C["payload"]>;
  undoable: boolean;
  important: boolean;      // immediate fsync in the journal (docs/39 §3.4)
  validate(state: State, cmd: C, ctx: Ctx): Ok | Reject;        // pure; no side effects
  apply(state: State, cmd: C, ctx: Ctx): Applied;               // pure; returns the new state
}
interface Reject { ok: false; code: string; reasons: string[]; fixes?: Command[] }   // fixes: one-tap fixes
interface Applied { state: State; events: DomainEvent[]; inverse: Command[]; derived?: Command[] }
```

Processing pipeline (`dispatch`):

| Step | Work |
|---|---|
| 1 | The payload schema is validated (`schema`). On failure, `Reject{code:"bad_payload"}`; state does not change |
| 2 | `validate` runs. If rejected, a `Reject` is returned; the UI gives illustrated feedback using `reasons` and `fixes`. **A rejected command is written nowhere** |
| 3 | `apply` produces the new state, events, inverse commands and derived commands |
| 4 | Derived commands (e.g. placement -> grant CP -> AS increased -> unlock) go through steps 1–3 in order within the same operation. Depth <= `DERIVED_DEPTH_MAX`, count <= `DERIVED_COUNT_MAX`; if exceeded, the whole operation is aborted |
| 5 | The operation is atomic: if any derived command is rejected, the root command is not applied either (rollback is free because the state reference has not changed) |
| 6 | Invariants are checked (on every operation in development/test builds, sampled in production): no NaN, no negative resources, no out-of-bounds objects |
| 7 | The store publishes the new state; `seq` increments |
| 8 | A journal entry is queued (`kind=1`, root command only) |
| 9 | If `undoable`, `{gestureId, inverse[], labelKey}` is pushed onto the undo stack; the redo stack is cleared |
| 10 | Events are handed to the event bus (render, ui, analytics, audio subscribers) |

Command naming: `domain.action` (camelCase action). Domain = the owning system. Every command type has exactly one owner.

**Composite command:** a single user gesture is a single composite.

```ts
interface CompositeCommand extends Command<"core.batch", { label: string; commands: Command[] }> {}
```

| Rule | Description |
|---|---|
| Atomic | applied only if every sub-command is valid; if one is rejected, none are |
| Single undo | moving 20 objects = 1 composite = 1 undo step |
| Single journal entry | a single `seq` |
| Nesting | a composite inside a composite is forbidden (flattened) |
| Size | <= `BATCH_MAX` sub-commands; beyond that the system defines a dedicated bulk command (e.g. `island.clearRegion`) |
| Dragging | state does not change during a drag (the ghost lives in render); the command is sent **once** when the finger lifts |

**Non-undoable commands** (`undoable: false`): unlocking a parcel, building/upgrading/specializing a building, research, claiming a quest reward, purchase delivery, spending Pearls (has its own 3-minute undo window), import, settings. These do not clear the undo stack; they simply do not go onto it.

### 3.4 Undo/redo and the journal

| Topic | Rule |
|---|---|
| Stack scope | two stacks: `island` (island placement) and `editor` (Creation Editor session). Stacks are preserved across mode changes (plan §4.10) |
| Depth | island 100, editor 200 steps; on close, the last 20 steps are kept in the save (docs/39 §3.11) |
| Undo | the `history.undo` command: the `inverse[]` at the top of the stack goes through the normal pipeline in reverse order (validation included). If it succeeds, a `redo` entry is pushed onto the redo stack |
| Invalid inverse command | (e.g. the spot is now occupied, the material has been spent) the step is not skipped, it **stops**: the player gets an illustrated "cannot undo" + a pictogram of the reason; the stack is not corrupted |
| Economy | the inverse of placement is removal and refunds 100% of materials; the CP uniqueness record (`uniqueSeen`) is rolled back by the inverse command |
| Inverse of derived commands | `inverse[]` also contains the inverses of derived commands (except one-way ones such as AS increases: AS never drops back, unlocks never re-lock; CP, however, does drop) |
| Label | every step has a `labelKey` + icon key; holding the undo button shows what will be undone (plan item 36) |
| Journal | undo/redo is written to the journal as `kind=4`; replay produces the same result |
| Recycle Bin | the inverse of a delete command is restoring from the bin; the bin holds 200 items / 7 days |

Relationship with the journal: the journal records **what was done** (root command), the stack records **how to undo it** (inverse command). Both are produced from the same `dispatch` output; there is no separate code path. In 1.5 the op-log upload is identical to the journal entries.

### 3.5 Event bus

```ts
interface DomainEvent<T extends string = string, D = unknown> { type: T; data: D; seq: number; gestureId: number }
// type: "domain.pastTense": "island.objectPlaced", "progression.levelUp", "creation.finished", "wallet.pearlsSpent"
```

| Rule | Description |
|---|---|
| Production | only from inside `apply`; nothing else may publish events |
| Delivery | after the operation completes, in order and synchronously; a subscriber can never see an intermediate state mid-operation |
| Subscribers | render views, ui notifications, audio, haptics, `Analytics`, quest/collection **reducers** (below), the debug event tracer |
| Subscribers cannot write state | a subscriber may send a new command (as a new operation, queued) but cannot change state directly |
| Reactions inside core | cross-system reactions use `derived` commands, **not** event subscriptions (deterministic and atomic). The event bus is for notifying the world outside core |
| Error isolation | an exception in one subscriber is caught and written to diagnostics; other subscribers are unaffected |
| Types | event types and data schemas live in a single registry file under `core/events`; the analytics event name mapping (`domain_object_action`, docs/43) is a table |
| Replay | while `origin = "replay"`, the audio/haptics/analytics subscribers are muted |

Quest/collection/achievement progress: `Objective` counters (docs/47 §3.4) are not a separate system but **reaction rules** that run after `apply`: the `quest` system publishes a `ReactionRule` table (`which command type -> which objective kind`); at step 4 the pipeline produces a derived `quest.advance` command from this table. This way progress can also be reproduced from the journal.

### 3.6 State store

| Topic | Rule |
|---|---|
| Structure | immutable snapshots + structural sharing. Root = `SaveRoot` (docs/47 §4.2.1) + an unsaved `session` branch (selection, open mode; no ghost: the ghost lives in render) |
| Large collections | `objects` is kept in a persistent map keyed by parcel (chunk); changing a single object copies only that chunk's array. Written as a flat array in the save |
| Writes | only `dispatch`. The store object exposes `getState()`, `subscribe(selector, cb)`, `dispatch(cmd)` |
| Freezing | in development builds, state is deep-frozen (`Object.freeze`); not frozen in production (cost) |
| Selectors | pure, memoized; under `core/selectors`. The UI reads only through selectors; it never walks the raw state tree |
| Svelte bridge | `fromStore(selector)` helpers turn a selector into a rune-based readable value; a component re-renders only when the slice it uses changes |
| Render bridge | render does **not diff** state; it subscribes to events. It builds fully from state only on load and on context-loss recovery |
| Derived indexes | the spatial hash, footprint occupancy grid, pathfinding grid and tag index are derived from state, not saved, and updated incrementally from events; consistency test "build from scratch = incremental" |
| Session branch | `session`: active mode (`island | place | editor | photo | visit`), selection, open panel, tutorial step. Not saved; changed by `session.*` commands, not written to the journal |
| Visit mode | a separate, read-only store instance (built from an `IslandSnapshot`); the command pipeline rejects everything except `visit.*` |

Run loop (per frame):

```
1 input: process gestures -> Intent
2 controllers: Intent -> Command -> dispatch (0..n)
3 sim tick (4 Hz fixed step, accumulated): npc/pet/life step = "sim.tick" command (not written to the journal; its state lives in the unsaved session.sim branch)
4 event delivery -> render views are updated (dirty chunk list)
5 render: rebatching slices within the frame budget, drawing
6 ui: Svelte on its own schedule
```

NPC/animal positions are not saved (plan §3.6); that is why `sim.tick` does not bloat the journal. An NPC event with a lasting result (request completed) is a normal command.

Threads: main (core + render + ui), `bake.worker` (baking, LOD), `path.worker` (A*), `save.worker` (serialization, deflate, digest), `merge.worker` (chunk merging). Workers only take and return plain data (transferable buffers); they have no access to the state object.

### 3.7 System list and responsibilities

Each system = under `core/systems/<name>/`: command handlers, selectors, validators, reaction rules. Systems do not import each other; shared needs are met through `core/shared` (pure helpers) or derived commands.

| System | Responsibility | Example commands it owns | State branch it writes |
|---|---|---|---|
| `island` | parcels, zones, island name, theme assignment | `island.unlockParcel`, `island.labelZone`, `island.rename`, `island.setParcelTheme` | `islands[].parcels/zones/name` |
| `terrain` | height, paint, water, ramps; auto-edge pattern | `terrain.paint`, `terrain.setLevel`, `terrain.flatten` | `islands[].terrain` |
| `placement` | placement validator (10 states), overlap matrix, snap result, move/rotate/scale/store/delete | `island.placeObject`, `island.moveObjects`, `island.removeObjects`, `island.clearRegion` | `islands[].objects/objectExtra` |
| `creation` | part graph, support BFS, budget, health, modules, Animate, finish | `creation.create`, `creation.addPart`, `creation.transformParts`, `creation.finish`, `creation.attachBehavior` | `creations` |
| `blueprint` | save/build/delete Blueprints, import/export validation, shelf | `blueprint.save`, `blueprint.build`, `blueprint.import`, `blueprint.delete` | `blueprints` |
| `drawing` | Drawing Board data, saved palettes | `drawing.save`, `palette.save` | `drawings`, `palettes` |
| `building` | build, upgrade, specialize, skin | `building.build`, `building.upgrade`, `building.specialize`, `building.setSkin` | `buildings` |
| `progression` | CP, AS, unlock evaluation, uniqueness record | `progression.grantCp` (derived only) | `islands[].cp/level/uniqueSeen` |
| `research` | Library tree | `research.unlock` | `research` |
| `economy` | Coins/Inspiration/material movement, caps, Market, refunds | `economy.grant`, `economy.spend`, `market.sell`, `market.buy` | `wallet.currencies` (Coins, Inspiration), `inventory.materials/marketCycle` |
| `crafting` | applying recipes (instant), gathering from resource nodes | `craft.make`, `gather.collect` | `inventory.*`, `inventory.nodes` |
| `inventory` | recipe/item ownership, favorites, recently used, "new" badges | `inventory.grantRecipe`, `inventory.favorite`, `inventory.markSeen` | `inventory.recipes/items/...` |
| `wallet` | `Wallet{currencies, entitlements}` (plan §7.3); Pearls and entitlements are **isolated, single write path**; Coins/Inspiration are written only through `economy` commands | `wallet.earnPearls`, `wallet.spendPearls`, `wallet.undoSpend`, `wallet.syncEntitlements` | `wallet` |
| `character` | outfit, colors, outfit slots, prints | `character.equip`, `character.setColor`, `character.saveOutfit` | `character` |
| `life` | doing activities -> Inspiration + Affinity XP; idle behavior selection | `life.doActivity` | `character.affinities`, `wallet.currencies` (Inspiration) |
| `npc` | unlocking, schedule, requests, friendship, story step | `npc.offerRequest`, `npc.completeRequest` | `npcs` |
| `pet` | friendship path, active animal, cosmetics | `pet.interact`, `pet.setActive`, `pet.equip` | `pets`, `islands[].activePets` |
| `quest` | quest activation, progress, rewards, 3 daily suggestions | `quest.accept`, `quest.advance`, `quest.claim`, `quest.skip` | `quests` |
| `collection` | Island Notebook finds, page rewards | `collection.mark`, `collection.claimPage` | `collections` |
| `discovery` | discovery markers, conditional discoveries | `discovery.find` | `collections`, `islands[].parcels[].discovery` |
| `time` | 40-minute cycle, Sky Dial, weather; in-game day counter | `time.advance`, `time.setPhase`, `time.setWeather`, `time.sleep` | `meta.clock` |
| `liveops` | event window (the device date comes in **from outside, via the command payload**), tokens, shop, conversion | `event.open`, `event.buy`, `event.close` | `events` |
| `photo` | photo counter, Island Diary page | `photo.record`, `log.addPage` | `journal`, `stats` |
| `trash` | Recycle Bin | `trash.restore`, `trash.purge` | `trash` |
| `history` | undo/redo | `history.undo`, `history.redo` | `undo` |
| `settings` | settings, parental relaxations (Kid Mode is the default state, K14), editor tier | `settings.set` | `player.settings/tier` |
| `tutorial` | tutorial step flags | `tutorial.mark` | `player.flags` |
| `naming` | name/emblem assignment, local filter result (`nameStatus`) | `naming.set` | the relevant `name` fields |
| `social` | writing `friends/visits/reactions` (1.0: local `Visit` only) | `visit.record` | `social` |
| `save` | encoder, migration, plausibility, quarantine (pure part) | `quarantine.restore`, `quarantine.discard` | `quarantine` |

The real clock and the device date enter core only as command payloads (`event.open { today: {y,m,d} }`); core never looks at a clock itself.

Subsystems outside core that do not write state: `render` (chunks, instancing, baking, camera, VFX, character merging), `input` (gesture machine), `audio` (7 buses, layered music; under `apps/game`, at the same level as render), `ui`.

### 3.8 Service interfaces and DI

Interface types are defined under `core/ports` (core defines them, the implementations live outside). Method drafts:

| Interface | Methods (draft) | 1.0 implementation | 1.5 implementation |
|---|---|---|---|
| `AccountService` | `current(): Account`, `link(): Promise<Result>`, `unlink()`, `requestDelete()`, `exportData()`, `onChange(cb)` | `LocalAccount`: local `playerId`; `link` -> `unsupported` | `FirebaseAccount` (Auth) |
| `SyncService` | `status(): SyncStatus`, `push(snapshotRef): Promise<Result>`, `fetchLatest(): Promise<RemoteSnapshot \| null>`, `resolve(choice)`, `onConflict(cb)` | `NullSync`: `status = "local_only"`, `fetchLatest -> null` | `FirebaseSync` (Storage + Firestore metadata) |
| `SocialService` | `friends()`, `addByCode(code)`, `remove(id)`, `block(id)`, `visit(ref): Promise<IslandSnapshot>`, `react(target, sticker)`, `inbox()` | `LocalSocial`: `visit` only for bundled sample islands and imported files; the rest empty/`unsupported` | `FirebaseSocial` |
| `EntitlementService` | `load(): Promise<Entitlement[]>`, `purchase(productId): Promise<PurchaseResult>`, `restore()`, `onUpdate(cb)`, `cached()` | `StoreEntitlements`: wraps the `Iap` platform interface, reads entitlements from the store, writes the cache through the `wallet.syncEntitlements` command | `ServerEntitlements` (server-authoritative; consumables) |
| `RemoteContentService` | `manifest(): Promise<Manifest>`, `fetchPack(id, hash): Promise<Bytes>`, `flags(): Promise<FlagMap>`, `minVersion()` | `BundledContent`: in-app manifest and packs; `flags` = `flags.json` | `CdnContent` (Hosting) + remote config |
| `ModerationService` | `checkName(text, locale): Promise<NameStatus>`, `checkDrawing(id)`, `report(target, reason)`, `status(pubId)` | `LocalModeration`: on-device word list + patterns (phone/email/URL) -> `local_ok / local_blocked` | `ServerModeration` (Functions) |
| `Analytics` | `track(name, props)`, `flush()`, `setEnabled(b)`, `recent(n)` | `RingBufferAnalytics`: local ring buffer (debugging + beta feedback file); no network | a policy-compliant implementation + parental consent |

Platform interfaces (`packages/platform`, each with a Capacitor and a web-fake implementation):

| Interface | Methods (draft) |
|---|---|
| `Storage` | `writeAtomic`, `append(sync)`, `read(offset?, len?)`, `rename`, `remove`, `list`, `stat`, `freeSpace` (docs/39 §3.4) |
| `Iap` | `products(ids)`, `purchase(id)`, `currentEntitlements()`, `restore()`, `onTransaction(cb)`, `acknowledge(tx)` (Android) |
| `Share` | `shareFile(path, mime)`, `shareImage(bytes)`, `pickFile(ext)`, `canShare()` |
| `Haptics` | `play(pattern)`, `setLevel(0..2)` |
| `Notifications` | 1.0: `NullNotifications` (no permission requested) |
| `Lifecycle` | `onPause`, `onResume`, `onMemoryWarning`, `onContextLost`, `onThermal(state)` |
| `DeviceInfo` | `tier()` (low/mid/flagship), `safeArea()`, `webViewVersion()`, `capabilities()` (WebGPU, WebGL2, worker, `Intl.Segmenter`), `locale()`, `today()` |

Additional ports (defined by core, provided by `apps/game`): `Clock` (game clock source), `Log` (diagnostics), `ViewBridge`, `AppController`.

Contract rules:
- Every method returns `Promise<Result<T, ServiceError>>`; none throws. `ServiceError.code`: `unsupported | offline | timeout | denied | invalid | conflict | internal`.
- `unsupported` is not an error but the normal 1.0 response; the UI already hides the corresponding entry via a feature flag.
- A service never writes directly to game state; its result is brought in through a command (`wallet.syncEntitlements`, `visit.record`, `naming.set`).
- Every interface has a **contract test** under `packages/testkit`; `Local*`, the fake server and (in 1.5) `Firebase*` pass the same test.

DI:

| Topic | Rule |
|---|---|
| Framework | no library. A single composition root: `apps/game/src/bootstrap.ts`. `Container` = a plain typed record with named fields (`{ storage, iap, account, sync, ... }`) |
| Selection | implementations are chosen by build target + `flags.json`: `web-dev` (fake platform), `native` (Capacitor), `test` (in-memory), `bot` (headless) |
| Injection | constructor parameters; a service locator (global `get()`) is forbidden. Core functions take their context as a parameter |
| Singletons | only at the composition root; module-level mutable state is forbidden (lint) |
| Bootstrap order | 1 capability check (`DeviceInfo.capabilities`) -> 2 `Storage` -> 3 content manifest + `ContentDb` -> 4 load save (docs/39 §3.6) -> 5 store + systems -> 6 render (terrain + far representation first) -> 7 ui shell -> 8 services (entitlement reads in the background) -> 9 near chunks. Before step 4, no service call blocks startup |
| Unsupported device | if step 1 fails, a clear illustrated message; no crash |
| Feature flags | `FeatureFlags` is a read-only object; source order: build-time constants < `flags.json` < (1.5) remote config. Flag names come from a fixed list (`core/flags.ts`); an unknown flag = off |

### 3.9 Lint and build rules

All of these are errors in CI (not warnings).

| Rule ID | What is forbidden / required | Tool |
|---|---|---|
| `layers/no-forbidden-import` | imports outside the §3.2 matrix | dependency-cruiser configuration |
| `layers/no-cycle` | circular imports within and across packages | dependency-cruiser |
| `layers/no-deep-import` | paths of another package other than its `index` | ESLint |
| `core/no-ambient` | `Date`, `performance`, `Math.random`, `setTimeout/setInterval`, `window`, `document`, `fetch`, `navigator`, `localStorage` in core | ESLint `no-restricted-globals/syntax` |
| `core/no-float-state` | numbers without `.int()` in state/command schemas | schema check script (`schema/int-only`) |
| `core/system-isolation` | importing `core/systems/b` from inside `core/systems/a` | dependency-cruiser |
| `core/no-mutation` | assignment on a state parameter (`state.x = ...`) | ESLint + freezing (development) |
| `core/no-module-state` | module-level `let` / mutable collections | ESLint |
| `content/no-id-literal` | strings in code matching the content ID format (except tests, tutorial scripts and `content/`) | custom ESLint rule (regular expression in docs/47 §3.2) |
| `i18n/no-raw-text` | raw user-visible text strings in `ui` and `core` | custom ESLint + Svelte template check |
| `icons/no-symbol-chars` | emoji/symbol Unicode ranges (docs/35 list) in source, content JSON and language packs | custom script; all non-binary files |
| `ui/no-direct-state` | non-selector access to the store state tree inside `ui`; writes other than `dispatch` | ESLint |
| `render/no-dispatch` | `dispatch` calls inside `render` (only `ViewBridge` callbacks) | ESLint |
| `ts/strict` | `any`, `@ts-ignore`, `as unknown as`, non-null `!` (without a justification comment + rule exception) | tsc `strict`, `noUncheckedIndexedAccess`, `exactOptionalPropertyTypes` + ESLint |
| `async/no-floating` | unawaited Promises | ESLint |
| `errors/no-throw-across` | `throw` in service/port methods (must return a Result) | ESLint |
| `perf/no-alloc-hot` | object/array/closure allocation in functions marked `// @hot` | custom ESLint (zero allocations per frame target) |
| `timers/no-wait-mechanic` | `timer/cooldown/finishAt/readyAt` field names in schemas and command payloads | schema check script |
| `naming/files` | file names in lowercase kebab-case; content files named after their ID | script |
| `deps/allowlist` | `dependencies` outside the per-package allowed external dependency list | script |
| `size/budget` | exceeding the bundle size budget (§8) | post-build script |

### 3.10 Repository layout (expansion of plan §11.2)

```
minik/
  docs/                       00-65 + adr/ (icon vocabulary in docs/35 §3.14)
  packages/
    core/src/
      state/                  store, immutable helpers
      commands/               dispatch, composite, registry
      events/                 event types, bus
      systems/<name>/         handlers, selectors, validators, reaction rules
      validators/             placement, support, Blueprint, plausibility
      conditions/             condition language evaluator
      save/                   container encoder, migration chain, quarantine
      ports/                  service and platform interface types
      selectors/  shared/  flags.ts  limits.ts
    content/
      schema/                 Zod schemas (leaf; @minik/content/schema)
      defs/                   items/ decos/ buildings/ cparts/ recipes/ ... (JSON)
      compiler/               content:build steps, validator rules
      runtime/                ContentDb, manifest loader, remap
    geo/src/                  primitives, lathe, sweep, shell, bevel, uv, lod, derive
    render/src/               scene/ chunk/ instancing/ bake/ camera/ character/ vfx/ workers/
    input/src/                gesture machine, intents
    ui/src/                   screens/ components/ icons/ bridges/
    i18n/src/                 icu, loader, fonts, validator
    platform/src/             capacitor/ web/ native-plugins/(storage, iap)
    services/src/             local/ null/ (1.5: firebase/)
    testkit/                  fake-server/ contracts/ golden/ arbitraries/ bot/
  assets/src/                 <id>.geo.ts recipes, character, animation poses, icon recipes
  locales/                    tr/ pseudo-long/ pseudo-rtl/ pseudo-cjk/ empty/
  apps/game/                  src/bootstrap.ts, vite, ios/, android/, flags.json
  apps/server/                (empty in 1.0)
  tools/                      econ-sim, thumb-baker, icon-forge, geo-studio, fit-tester, synth-island, save-inspector
  tests/e2e/                  Playwright: flows/ layout-sweep/ visual/
```

`packages/input` is in the plan §11.2 repository tree (G0); it is the package for the `input` box in the layer diagram.

### 3.11 Build and CI pipeline

Commands: `pnpm typecheck`, `pnpm lint`, `pnpm test` (Vitest: unit + property), `pnpm content:build`, `pnpm test:golden`, `pnpm test:contract`, `pnpm build`, `pnpm test:e2e`, `pnpm test:perf`, `pnpm size`.

Every push / merge request — target total <= `CI_FAST_BUDGET_MIN`:

| Order | Stage | Failure condition |
|---|---|---|
| 1 | Install (frozen lockfile) | lockfile mismatch |
| 2 | Type check (all packages, project references) | any error |
| 3 | Lint (§3.9) | any error |
| 4 | Unit + property-based (short seed set) | failure; core line coverage < 85% |
| 5 | `content:build` + validator (docs/48 §3.7) | any validator error |
| 6 | Migration golden files + corrupt file set | failure |
| 7 | Contract tests (fake server) | failure |
| 8 | Build (web) | failure; size budget exceeded |
| 9 | Playwright: critical flows + text-free build smoke test | failure |
| 10 | Layout sweep (changed screens; full sweep nightly) | overflow/clipping/overlap |
| 11 | Performance budget (headless Chromium, synthetic 1k island; relative measurement) | > 10% regression against the baseline |

Nightly:

| Stage | Contents |
|---|---|
| Long property tests | 100x seeds, long command sequences |
| Full layout sweep | 6 screens x 5 language packs x 150% text scale, all screens |
| Full fitting test | pairwise combinations x 20 poses (docs/49 §3.10) |
| Icon quality gates | legibility, silhouette, distinctiveness, color blindness |
| Content QA bots | every object x every rotation, scale extremes, all Blueprints (docs/50 §3.3) |
| Leak test | 30 min of bot play, memory slope |
| Synthetic islands | 100/500/1k/5k/10k frame time + memory |
| Economy simulator | 5 profiles x 180 days + long horizon (active 730, casual 1,825 days); target curve +/- 15% (`docs/24` §3.12) |
| First 60 min bot | Turkish + text-free |

Release candidate: native builds (iOS archive, Android AAB), signing, device checklist (docs/50), golden file archiving, store screenshot automation.

Branching: the main branch always works; one system per branch; merges only with green CI. Setup: pnpm workspace + TypeScript project references; task cache (tests of unchanged packages are skipped).

### 3.12 ADR process

| Topic | Rule |
|---|---|
| When | a locked decision (K0–K20) is changing; the layer/dependency matrix is changing; a new external dependency is being added; the save/Blueprint/content format is changing; a service interface is changing; a gate (G1–G14) decision has been made |
| Where | `docs/adr/NNNN-kisa-ad.md` (NNNN = number, kisa-ad = short name); numbers are sequential and never reused |
| Template | Title, Status (proposed / accepted / rejected / superseded by: NNNN), Date, Context, Options (at least 2, with pros/cons), Decision, Consequences (positive, negative, cost of reversal), Affected documents, Verification (which test/measurement checks the decision) |
| Approval | the product owner; code is not merged before acceptance |
| Immutability | an accepted ADR is not edited; a new ADR "supersedes" the old one |
| Document mapping | when an ADR is accepted, the affected `docs/NN` are updated in the same merge; a reference row is added to the `docs/00` decision table |
| Scope rule | an ADR that adds scope also states what is removed (plan §11.2 "add-remove") |

Initial ADR list (to be written in Phases 0–2):

| No | Topic |
|---|---|
| 0001 | Technology choice and G1 spike result (web stack or Godot) |
| 0002 | Integer coordinates and scale representation (`U`, `ScaleQ`, `Tilt`) |
| 0003 | Core dependency rule: the `content/schema` leaf package and the external library allowlist |
| 0004 | Save container format and the native `Storage` plugin |
| 0005 | Command pipeline: derived commands, atomic operations, inverse command model |
| 0006 | `.minik` export container (`ISLD` + `PROF`) |
| 0007 | Server schema draft and Firebase mapping (plan §7.10) |
| 0008 | Child protection design contract (online) |
| 0009 | Geometry kit output format and LOD strategy |

## 4. Data

State schema in docs/47. This file's own data structures: the command and event registry.

Command example (placement; integer payload):

```json
{ "type": "island.placeObject",
  "payload": { "ref": "deco.garden.bench_01", "pos": [40, 0, 24], "yaw": 90, "tilt": 0,
               "scaleQ": [4, 4, 4], "colors": [22, 9], "zone": null } }
```

Composite example (multi-move):

```json
{ "type": "core.batch",
  "payload": { "label": "undo.move_many",
    "commands": [
      { "type": "island.moveObjects", "payload": { "uids": [1001, 1004, 1005], "delta": [16, 0, 0], "yawAdd": 0 } }
    ] } }
```

Rejection example (for the UI's illustrated feedback):

```json
{ "ok": false, "code": "placement_invalid",
  "reasons": ["UNSUPPORTED"],
  "fixes": [ { "type": "island.placeObject", "payload": { "ref": "deco.lamp.hanging_01", "pos": [40, 0, 24], "yaw": 90, "tilt": 0, "scaleQ": [4, 4, 4], "colors": [3], "zone": null } } ] }
```

Event example:

```json
{ "type": "island.objectPlaced", "seq": 8842, "gestureId": 5120,
  "data": { "uid": 1006, "defIx": 20, "chunk": [0, 0], "firstUnique": true, "cpGranted": 4 } }
```

`flags.json` (1.0 default):

```json
{ "online.account": false, "online.sync": false, "online.friends": false, "online.visit": false,
  "online.challenge": false, "online.publicDiscovery": false, "shop.pearlPacks": false, "shop.club": false,
  "world.map": false, "video.orbitClip": false, "editor.ruleBlocks": false, "debug.menu": false }
```

Command registry entry (a table for documentation purposes; a handler object in code):

| Field | Example |
|---|---|
| `type` | `building.upgrade` |
| `owner` | `building` |
| `undoable` | no |
| `important` | yes |
| `derives` | `economy.spend`, `progression.grantCp`, `inventory.grantRecipe` |
| `events` | `building.upgraded`, `economy.spent`, `progression.cpGranted` |
| `analytics` | `build_building_upgrade` |

## 5. Failure cases

| Case | Cause | Prevention | Detection | Recovery |
|---|---|---|---|---|
| Invalid command payload | UI bug, corrupt journal, import | Zod schema | pipeline step 1 | rejected; state unchanged; `command_bad_payload` to diagnostics |
| Derived command chain loop | reaction rule bug | depth/count limits | pipeline step 4 | whole operation aborted; exception in development builds, rejection + diagnostics in production |
| Invariant violation (NaN, negative resource) | handler bug | integer schemas, property tests | pipeline step 6 | operation aborted (state stays on the old reference); `invariant_violation` diagnostic |
| Handler exception | programming error | pure functions, tests | `dispatch` try/catch | the operation is not applied; a soft "didn't work" sound for the player; the game continues |
| Subscriber exception | render/ui bug | isolation | event bus try/catch | other subscribers continue; the render view is flagged for "rebuild" |
| Render and state diverge | missed event, context loss | a single build path | periodic comparison in development (object count, chunk digest) | the affected chunk is rebuilt from state |
| WebGL/WebGPU context loss | background, memory | `Lifecycle.onContextLost` | event | the render scene is rebuilt from state; state is unaffected |
| Service timeout/offline | network | Result type; no blocking at startup | `ServiceError.code` | continue locally; calm indicator; exponential backoff (1.5 services only) |
| Worker crash | memory, bug | inputs are plain data | `onerror` / timeout | the worker is restarted; the job is retried once; if baking fails a second time, the Creation becomes a quarantine candidate (docs/39 §3.8) |
| Forbidden import / cycle | development error | lint | CI | merge blocked |
| Unknown command type (in the journal) | journal from a newer version | `saveVersion` in the journal header | replay | stop there (docs/39 §3.6 A4) |
| Command while its feature flag is off | UI bug, tampering | handler `validate` checks the flag | rejection | `feature_disabled` |
| Invalid undo inverse command | state has changed | inverse commands are validated too | rejection | illustrated notice; the stack is preserved |
| Memory pressure | large island | `Lifecycle.onMemoryWarning` | event | flush caches, lower quality (docs/38); core is unaffected |

## 6. Testing and acceptance criteria

- `dependency-cruiser` report: 0 forbidden edges, 0 cycles (CI gate).
- Core compiles in Node without DOM types (`lib` = ES only) and passes all tests headless.
- Determinism: same seed + same command sequence -> byte-identical save payloads across two runs (property test).
- `undo(do(s)) = s` and `redo(undo(do(s))) = do(s)` for every `undoable` command (property test, docs/49 §3.3).
- Every command type has: a schema, at least 1 accept + 1 reject unit test, a registry entry, an analytics name (registry completeness test).
- The `Local/Null` implementation of every service interface passes the contract test; the fake server implementation passes the same test.
- The app is playable from start to finish while every service returns `unsupported` and the network is off (airplane mode test, DoD).
- `grep` check: 0 matches for `Date.now`, `Math.random`, `setTimeout` inside core.
- Bootstrap: entitlement reads, the content manifest and service initialization do not block startup; cold start budget per plan §7.6.
- Sample "new building" scenario: a new building enters the game by adding files only under `content/defs` and `assets/src`; the `packages/*/src` diff is empty (architecture acceptance test, G9).
- Godot fallback readiness: 0 Babylon/Svelte/Capacitor imports inside `core`, `content`, `geo`, `tools`, `testkit`.

## 7. Dependencies

docs/39 (save; journal and `Storage`), docs/47 (state and content schemas), docs/48 (content compiler, `ContentDb`), docs/14–15 (placement and support validators), docs/18–19 (camera, gesture machine -> `input`), docs/37–38 (frame and memory budgets, worker usage), docs/40–41 (sync, offline), docs/42 (security), docs/43 (event names), docs/45 (i18n), docs/49–51 (testing, QA, debugging tools).

Contradictions/gaps with the plan (G0 status):

| # | Topic | Resolution |
|---|---|---|
| 1 | "core depends on nothing", yet core needs content types and schemas | the `content/schema` leaf package + a narrow library allowlist (ADR 0003) |
| 2 | `packages/input` | Closed at G0: the plan §11.2 repository tree has `packages/input` (gesture state machine, touch/pointer abstraction) |
| 3 | "Systems do not call each other, they talk through commands/events": reacting through events can break determinism and atomicity | reactions inside core = derived commands (same operation); the event bus is for external notification only |
| 4 | Analytics | Closed at G0: nothing is sent in 1.0 (`RingBufferAnalytics` + store dashboards); the 1.5+ event stream only from profiles verified through the parent gate and with parental consent, never from child profiles; a third-party crash SDK is not the default in any release |
| 5 | The audio layer is missing from the plan §7.2 diagram | `audio` is defined at the render level, as an event-subscriber subsystem |
| 6 | The event window depends on the device date; core cannot look at the clock | the date enters through the command payload (`DeviceInfo.today`) |
| 7 | The `Notifications` platform interface is on the list, but there are no notifications in 1.0 | `NullNotifications`; no permission requested |
| 8 | `Storage` capabilities | Closed at G0: a thin native `Storage` plugin providing fsync, atomic rename and free space, in Phase 2 (§3.8, docs/39 §3.4) |

## 8. New constants (proposed)

| Name | Value | Description |
|---|---|---|
| `DERIVED_DEPTH_MAX` | 4 | derived command chain depth |
| `DERIVED_COUNT_MAX` | 64 | derived commands per operation |
| `BATCH_MAX` | 500 | sub-command cap in a composite command |
| `UNDO_DEPTH_ISLAND` / `UNDO_DEPTH_EDITOR` | 100 / 200 | plan §4.10 |
| `SIM_TICK_HZ` | 4 | plan §3.6 |
| `INVARIANT_SAMPLE_PROD` | 1 in every 50 operations | invariant check sampling in production |
| `CI_FAST_BUDGET_MIN` | 15 min | CI duration target per push |
| `PERF_REGRESSION_PCT` | 10 | CI performance regression threshold |
| `CORE_COVERAGE_MIN` | 85% | plan §9 |
| `BUNDLE_JS_INITIAL_MAX` | 1.8 MB (gzip) | initially loaded JS; finalized by measurement |
| `BUNDLE_APP_MAX` | 150 MB | installed app size target (content included) |
| `WORKER_COUNT` | 4 | bake, path, save, merge |
| `WORKER_JOB_TIMEOUT_MS` | 8000 | worker job timeout |
| `RING_ANALYTICS_EVENTS` | 2000 | local analytics ring buffer |
| `SERVICE_RETRY_BACKOFF` | 1, 2, 4, ... 60 s | 1.5 services only |
| ADR number format | 4 digits | `docs/adr/NNNN-ad.md` |
