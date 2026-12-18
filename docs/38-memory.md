# 38 — Memory

> Scope: 1.0 — process memory budget allocation, texture/geometry/state memory rules, asset loading and unloading, caches, leak prevention, memory pressure response, WebView risks, measurement method. 1.1–1.2 — cache budget update for 300-part Creations and house interiors. 1.5+ — CDN pack cache, memory lifecycle of visited islands. 2.0 — chunk streaming for a 96 x 96 island (only the nearby region in memory).

## 1. Purpose and principles

Memory is the most honest cost of the web stack (plan §7.1): if the iOS WKWebView content process exceeds its limit it is terminated without warning, the garbage collector pauses, and the WebView itself brings a fixed base cost.

1. **Tight budget, line by line.** The total process memory budget (450 / 650 / 900 MB) is split into line items; every line has an owner and a measurement.
2. **The source is the recipe; memory is a cache.** State + content definitions + recipes can regenerate everything. Meshes, textures, thumbnails and baked Creations are only caches and can be evicted at any time.
3. **What is not visible does not stay in memory.** The DOM of a closed panel, the full mesh of a distant chunk, the font of an unused language and an ambience bed that is not playing are released.
4. **Every cache has a cap and an eviction rule.** There are no maps, lists or histories that grow without bound.
5. **Ownership is explicit.** Whoever creates a GPU resource or an event subscription is responsible for releasing it; the leak test checks this on every build.
6. **Degrade under pressure, do not crash.** On a memory warning: caches first, then quality, save safety last; the island is never lost.
7. **A large island does not blow up memory.** 10,000 logical objects are about 400 KB of state; render memory is bounded by the visible region (plan §7.7).

## 2. Decisions

| Decision | Consequence in this document |
|---|---|
| K1 Web stack | WebView base cost and the process limit are included in the budget; spike gate < 450 MB and no growth over 20 min |
| K13 Procedural art | a single 256 x 256 palette atlas; no pattern textures -> texture memory is small; the main items are geometry, render targets and thumbnails |
| K6 Baking | baked mesh cache keyed by hash; the source part list is always kept |
| K8 Integer coordinates | state in typed integer arrays; about 40 bytes per object (plan §7.7) |
| K9 Command pattern | undo history is bounded (100 / 200 steps); commands are small |
| K12 No backend | all content inside the app; no download cache (1.0) |
| Plan §7.6 | texture memory <= 96 / 160 / 256 MB; total process <= 450 / 650 / 900 MB; lazy loading + LRU eviction; cache eviction under memory pressure |
| Plan §13 items 62, 63 | baking cache (hash), thumbnail cache disk quota + LRU |

## 3. Rules and flows

### 3.1 Process memory budget allocation

Measured quantity: the total memory footprint of **all of the app's processes** (native shell + WebView content process + GPU memory; measurement method in §3.9). The allocation is a proposal; base costs are measured in the Phase 1 spike and updated.

| Line | Min (450 MB) | Mid (650 MB) | Flagship (900 MB) | Owner |
|---|---|---|---|---|
| WebView + native shell base (empty page, engine code) | 80 | 90 | 100 | measured, not manageable |
| JS heap: `core` state, content definitions, engine objects | 100 | 140 | 180 | `core`, `render` |
| Texture memory (GPU): atlases, render targets, shadows, thumbnail atlases | 96 | 160 | 256 | `render` (plan line) |
| Geometry buffers (GPU + temporary CPU copy) | 50 | 80 | 120 | `render` |
| DOM, styles, decoded UI images, fonts | 36 | 50 | 64 | `ui` |
| Audio (decoded) | 20 | 28 | 36 | `docs/34` |
| WASM modules and worker heaps | 30 | 40 | 50 | `render`, `content` |
| Transient peak headroom (baking, save serialization, photo capture) | 25 | 40 | 60 | all systems |
| Safety reserve | 13 | 22 | 34 | — |
| **Total** | **450** | **650** | **900** | |

Reduced memory tier (3 GB Android): target total **380 MB**; textures 72, JS heap 85, geometry 40, UI 30, audio 16, WASM/workers 24, transient 20, base 80, reserve 13.

Rule: a line that is about to exceed its budget cannot "borrow" from another line; the overrun is resolved either by evicting its own cache or by lowering quality.

### 3.2 Texture and render target memory

The game's texture memory differs from classic games: there are almost no color textures. Lines (min device, proposed):

| Line | Size calculation | Min budget |
|---|---|---|
| Palette atlas | 256 x 256 RGBA | 0.3 MB |
| Color curve tables (4 phases) | 4 x (16 x 16 x 16) RGBA | 0.1 MB |
| Main drawing surface (color + depth, MSAA included) | 1.3 MP x (4 bytes color + 4 bytes depth) x MSAA 2x + resolved surface | 26 MB |
| Shadow map | Low: none; Medium: 1024^2 x 4 bytes = 4 MB; High: 2048^2 = 16 MB | 0 MB |
| Bone textures | 6 characters x 32 bones | 0.1 MB |
| World text atlas (plates, signs) | 1 x 1024^2 RGBA (flagship 2) | 4 MB |
| Drawing Board atlas | 1024^2 palette-indexed (64 x 64 drawings x 256 of them) | 1 MB |
| Particle and blob textures | 1 x 256^2 atlas | 0.3 MB |
| Thumbnail atlases (not on the GPU; decoded as DOM images, see §3.5) | — | UI line |
| Photo capture temporary target | tile (1024 / 2048 + 2 x 32 padding)^2 x 8 bytes x 4x MSAA + compositing canvas | transient peak headroom: at most 80 / 160 / 220 MB (docs/31 §3.12); covered by evicting caches before capture, released after capture |
| Thumbnail baking target | 256^2 x 8 bytes, single and reused | 0.6 MB |
| Headroom and driver overhead | — | 20 MB |
| **Total used (min, typical)** | | **about 52 MB (budget 96 MB)** |

Rules:
- Adding a new texture requires an ADR. Content recipes cannot produce textures; patterns are parametric in the shader (`docs/35` §3.1).
- Render targets are resized when the profile changes; the old target is released **first**, then the new one is allocated (so the peak is not double-counted).
- There is no full-screen post pass (`docs/37` §3.7); off-screen render targets exist only for photo capture and thumbnail baking.
- Photo capture: maximum output edge by profile is 2560 (Low) / 3840 (Medium, High) px (docs/31 §3.10; via tiled rendering, no single large target); if the memory pressure level is >= 1 it drops one step. The capture target is released as soon as the operation finishes; if a canvas was used, its size is reset to zero.
- Texture compression (KTX2): it would apply if thumbnail atlases were uploaded to the GPU; in 1.0 the pipeline is ready only for future textured content. The palette atlas is not compressed (color accuracy).
- Mipmaps: none on the palette atlas; present on the world text atlas.

### 3.3 Geometry and state memory

**Vertex format (proposed; a single format for all static meshes):** position 3 x float32 (12 bytes) + packed normal (4 bytes) + palette UV 2 x uint16 (4 bytes) + packed color channel/wind weight/vertex occlusion (4 bytes) = **24 bytes/vertex**. Index: 16-bit up to 65,535 vertices, 32-bit above that. Skinned mesh: +8 bytes (4 bone indices + 4 weights).

**Geometry memory estimate (min device, S-5K scenario; `docs/37` §3.14):**

| Line | Calculation | Memory |
|---|---|---|
| Near-tier merged meshes (4 chunks, two zoom versions) | 4 x (35k + 14k triangles) x about 0.7 vertices/triangle x 24 bytes + indices | about 4.5 MB |
| Mid-tier meshes (at most 12 chunks) | 12 x 14k triangles | about 3.5 MB |
| Far-tier meshes (36 chunks) | 36 x 4k triangles | about 3 MB |
| Terrain (36 chunks) | 36 x about 1.2k triangles | about 1 MB |
| Instanced unique meshes (LOD0 + LOD1) | about 200 assets x 600 triangles on average | about 3 MB |
| Instance buffers | 3,000 instances x 84 bytes | about 0.3 MB |
| Baked Creations (40 kinds, LOD0 + LOD1) | 40 x 16k triangles | about 11 MB |
| Character, NPCs, animals | 6 x 3.5k triangles skinned | about 0.6 MB |
| Temporary CPU copies (during loading) | at most 2 chunks concurrently | about 4 MB |
| **Total** | | **about 31 MB (budget 50 MB)** |

Rules:
- The CPU-side mesh copy is **released** after it is uploaded to the GPU; if needed again it comes from the recipe or the disk cache. Exception: the per-object index range table of a chunk's merged mesh (small) and the bounding boxes for picking.
- Recipe outputs (unique asset meshes) are generated in a worker; on the main thread they exist only as GPU buffers.
- The near mesh of a chunk that leaves the near tier is released after 10 s (a short wait for quick returns); mid and far meshes are kept.
- A baked Creation's LOD0 stays in memory only while that Creation is in the near tier; otherwise LOD1 is enough.

**State memory (JS heap):**

| Data | Layout | Size |
|---|---|---|
| Island objects (`IslandObject`) | typed arrays, structure-of-arrays layout: `uid` (u32), `assetIndex` (u16), `creationIndex` (u16), `pos` (3 x i16), `rot` (u16 packed), `scale` (3 x u8, 0.25 steps), `colors` (3 x u8), `flags` (u8), `chunk` (u8), `stateRef` (u16) | about 24 bytes/object + index structures; target total <= 40 bytes/object (plan). 10,000 objects is about 400 KB |
| Terrain | per cell height (i8) + paint (u8); 48 x 48 | 4.6 KB |
| Cell grid hash (spatial queries) | typed array + overflow list | <= 300 KB (10,000 objects) |
| Creations (source part lists) | about 20 bytes per part; 200 Creations x 150 parts | about 600 KB |
| Blueprints (200 slots) | do **not** stay in memory in compressed form; only the index (name, emblem, hash, thumbnail path). Content is read from disk when opened | <= 100 KB |
| Content definitions (about 1,500 assets, year-1 target) | binary table + lazy strings; no JS object per entry | <= 6 MB |
| Language pack (active language, lazily parsed messages) | | <= 2 MB |
| Undo history | 100 steps (200 in the editor); about 200 bytes per command on average, at most 64 KB for compound commands; history total <= 4 MB, oldest steps drop if exceeded | <= 4 MB |
| Command log buffer | until written to disk; pruned after a snapshot | <= 1 MB |
| Local analytics ring buffer | fixed size | 512 KB |
| Diagnostics log | ring buffer | 256 KB |
| Path cache (NPC) | at most 64 paths, dirty-region cleanup when the layout changes | <= 200 KB |
| Engine scene objects | per chunk, instance group, character; **not** per object | <= 25 MB |

Rule: **no** JS object, closure, event listener or engine node is created per placed object. An object is a row in typed arrays; only a selected/animated object gets a temporary wrapper (from a pool).

### 3.4 Asset lifecycle: loading and unloading rules

All loadable resources are managed through `AssetHandle`: `state` (none / loading / ready / unloading), `reference count`, `last use`, `byte cost`, `class`. Holding engine objects directly is forbidden (lint: engine types cannot be imported outside `render`).

| Class | When loaded | When unloaded | Class cap (min) |
|---|---|---|---|
| Core (palette atlas, shaders, HUD icons, player character, UI sounds) | at startup | never | fixed |
| Asset mesh LOD1 | when a chunk enters the mid or near tier | when no chunk has used it for 60 s | 12 MB |
| Asset mesh LOD0 | when a chunk enters the near tier and the object passes the screen threshold | when unused in the near tier for 20 s | 10 MB |
| Chunk near mesh | near tier | 10 s after leaving the tier | 4–9 chunks (profile) |
| Chunk mid mesh | mid tier | when the chunk has stayed in the far tier for 120 s | 16 chunks |
| Chunk far mesh | at startup (from the disk cache) | never (small) | 36 chunks |
| Baked Creation LOD0 / LOD1 | Creation in a visible tier | LOD0: 20 s; LOD1: 120 s unused; LRU | 14 MB |
| Character merged mesh (NPC, animal) | character on screen and within the limit | off screen for 30 s | 6–12 characters |
| Clothing part recipe outputs (wardrobe preview) | while the wardrobe is open, visible page | when the wardrobe closes (LRU 24 parts) | 4 MB |
| Editor part meshes | while the editor is open, used + visible catalog page | 30 s after the editor closes | 8 MB |
| Thumbnail slices (UI) | when a catalog page becomes visible | LRU (§3.5) | 16 MB decoded |
| Lazy code modules (editor, photo mode, store, parent area) | on first use | not unloaded (code); the module's data when the panel closes | — |
| Language pack fonts | when the language is selected | the old one when the language changes | 1 script + Latin core |
| Audio groups | `docs/34` §3.10 | `docs/34` | 20 MB |
| Sample island / imported island (visit mode) | when the visit starts; own island render resources are unloaded **first** (except far meshes) | all of it when the visit ends | same budget as the own island |
| Photo mode temporary resources | at capture time | as soon as the capture finishes | transient headroom |

General rules:
- **What is visible is not unloaded.** A resource with reference count > 0 is not an LRU candidate.
- **Loading order is prioritized:** (1) selected/touched object, (2) chunks near the camera center, (3) other visible, (4) prewarming (the neighboring chunk in the camera's direction of motion). Prewarming only at memory pressure level 0.
- **Loading concurrency:** at most 2 chunks + 4 assets at a time, so the temporary CPU copies do not exceed the peak headroom.
- **Unloading is spread across the frame budget:** at most 1 ms of GPU resource release per frame (bulk release causes hitches).
- **Closed panel = not in the DOM.** When a panel closes its component tree is torn down; thumbnail images are handed to the LRU.
- **Editor <-> island transition:** when the editor opens, the island's near-tier meshes are not released (quick return) but prewarming stops; under memory pressure these are the first to be released.
- **Going to the background:** after 30 s, LOD0 meshes, decoded thumbnail images, audio beds and editor resources are released (lowering the chance that the OS kills the app). They are reloaded on return.
- **Missing asset:** a resource that fails to load is replaced with a placeholder "box" mesh (a single shared mesh); the game continues (plan §7.8).

### 3.5 Caches and disk quotas

**In-memory caches (all LRU, byte-capped):**

| Cache | Key | Cap (min / mid / flagship) | Note |
|---|---|---|---|
| Thumbnails (decoded UI image) | atlas slice (64 thumbnails, 128 px) | 16 / 24 / 40 MB | per slice 64 x 128 x 128 x 4 = 4.2 MB; on the min device at most 3 slices + individual large previews. 256 px on flagship |
| Baked Creation mesh | `bakedHash` | 14 / 24 / 40 MB | comes back quickly from disk |
| Character merged mesh | part + color hash | 12 characters | NPC variants |
| ICU compiled messages | key | 500 entries | |
| Text measurement | font + text | 1,000 entries | |
| World text texture slots | text + style | atlas occupancy | when the atlas is full, the oldest slot is rewritten |
| Paths (NPC) | start-goal cell | 64 entries | cleared when the layout changes |
| Recipe output (in the worker) | asset + parameters + LOD | 8 MB | inside the worker |

**Disk caches (app cache directory; not included in the OS backup, deletable):**

| Cache | Quota | Eviction |
|---|---|---|
| Thumbnails (color variants, Creation thumbnails) | 64 MB | LRU; can be deleted entirely on low disk (plan §7.4) |
| Baked Creation meshes | 96 MB | LRU; invalidated when the content version changes |
| Chunk far meshes | 8 MB | overwritten when the chunk content hash changes |
| Character merged meshes | 16 MB | LRU |
| Shader / pipeline cache | managed by the browser | — |

Persistent data (saves, backups, Blueprints, Drawing Board drawings, Island Diary photos) is **not** cache; it is within the scope of `docs/39` and is not touched under memory pressure. The disk quota and downscaling rule for Island Diary photos are in `docs/31`.

Cache invalidation: every entry carries `contentVersion` + source hash; a mismatching entry is ignored and lazily deleted. A corrupt cache file (hash does not match) is silently deleted and regenerated.

### 3.6 Leak prevention and garbage collector discipline

**Ownership rules:**
- Every system opens a `DisposableScope`; the GPU resources, event subscriptions, worker listeners and scheduled jobs it creates are registered in that scope; when the scope closes, all of them are released. An `addEventListener` or event bus subscription outside a scope is a lint error.
- Engine resources (mesh, material, texture, render target) are explicitly `dispose`d; they are not left to the garbage collector (GPU memory does not come back through the collector).
- Svelte components: subscriptions close when the component is torn down; callbacks held in state stores outside the component are cleaned up with the scope.
- Worker messages: transferable buffers are transferred (not copied); on the worker side the reference is dropped when the job finishes; the pending job map is cleaned up with a timeout.
- Image resources: `ImageBitmap.close()`, object URLs via `revokeObjectURL`, width/height of temporary canvases reset to zero (iOS canvas memory).
- Audio: one-shot nodes are disconnected when they finish (`docs/34`).
- Retention cycles: `core` state snapshots are immutable and structurally shared; only the undo history and the save queue hold on to old snapshots; both are capped.

**Garbage collector discipline (together with `docs/37` §3.10):**
- Allocation target in the frame loop is 0 bytes (CI threshold 1 KB/frame average).
- Large temporary buffers (baking, save serialization, photo encoding) come from a pool: 3 size classes (256 KB, 1 MB, 4 MB), at most 2 buffers per class; they return to the pool when the job finishes and are released if unused for 60 s.
- String building happens outside the frame loop; HUD numbers are formatted only when the value changes.
- Histories and logs are ring buffers; there is no array with unbounded `push` (lint: a module-level array/map must carry a cap declaration annotation tag).

**Known leak surfaces (each is cycled specifically in the W7 bot):** editor open/close · bottom sheet open/close · catalog page browsing · changing clothes · changing language · changing quality profile · photo capture · Blueprint build/undo · enter/exit visit mode · context loss/recovery · background/foreground.

### 3.7 Memory pressure response

**Signals:**

| Signal | Source | Reliability |
|---|---|---|
| OS memory warning | iOS memory warning event; Android `onTrimMemory` levels (platform plugin `Lifecycle.memoryWarning`) | high; primary signal |
| Our own counters | `AssetHandle` byte totals, cache totals, render target total | high (as far as we know) |
| JS heap measurement | `performance.memory` on Android WebView (approximate); not available on iOS | low; auxiliary |
| Allocation failure | error creating a large buffer or GPU resource, context loss | certain but late |
| Previous session ended with process termination | native shell flag | certain; affects the next launch |

**Levels and responses:**

| Level | Trigger | Response (in order; each step is spread across the frame budget) |
|---|---|---|
| 0 Normal | — | prewarming allowed |
| 1 Attention | own counters at 85% of the budget on any line; Android "moderate" warning | stop prewarming · halve the thumbnail cache · immediately release unused LOD0 and editor meshes · release voice prompts and inactive ambience beds (`docs/34`) · drain the temporary buffer pool |
| 2 Pressure | OS memory warning; line budget at 100%; allocation failure | level 1 + **immediate safety save** (snapshot; `docs/39`) · reduce the near-tier chunk limit to 2 · release baked Creation LOD0s (draw with LOD1) · quality ladder at least step 5 (`docs/37` §3.9): render scale drops, shadows -> blobs · thumbnail cache only for visible items · music single layer, instrument bank halved · photo capture maximum edge drops one step · undo history pruned to 20 steps (the player is not notified; the last 20 always remain) |
| 3 Critical | second OS warning within 60 s; Android "critical"; context loss + allocation error during re-creation | level 2 + the whole island in the mid/far tier (near tier only for the selected object's chunk) · skinned character limit 3 · particles and light blobs off · music and ambience stop · all UI caches except the open panel emptied · if the editor is open, the draft is saved, the editor stays open but preview quality drops · no separate warning is shown to the player (only quality drops; it is not something that concerns the child) |

**Recovery:** the level steps down one if no new signal arrives for 60 s; 120 s to leave level 3. If level 3 was seen twice in a session, the session stays at least at level 1 until it ends.

**Recovering from process termination (iOS content process terminated or Android renderer process died):**
1. The native shell catches the event, writes a "terminated due to memory" flag and the time, and reloads the WebView.
2. Startup continues through the normal save loading chain (`docs/39`): the latest snapshot + command log. Because commands are written to the log on every command, at most the last incomplete gesture is lost.
3. The session opens in a **safe profile**: one quality profile lower + level 1 constraints; an unfinished editor draft comes back from the autosaved draft.
4. A short, non-blaming notice to the player (pictogram + optional 1 line); an entry in the diagnostics log in the parent area.
5. If it repeats 3 times within 7 days, the device tier is permanently moved down one profile (`deviceTier` is updated).

**Write guarantee:** memory pressure never blocks writing the save; save serialization runs from a separate, preallocated small pool (1 MB).

### 3.8 WebView-specific risks

| Risk | Description | Mitigation |
|---|---|---|
| iOS content process memory limit | the limit is not a documented fixed number; it varies by device and system state; when exceeded, the process is terminated without warning | target budget 450 MB; the real limit is measured experimentally in the spike (termination point via controlled allocation); recovery-from-termination flow (§3.7) |
| iOS total canvas memory limit | many/large canvases error out or draw blank | a single persistent 3D canvas; temporary 2D canvases (text rendering, photo encoding) at most 2, size zeroed after use |
| GPU memory invisibility | GPU memory cannot be measured from JS | our own byte accounting (`AssetHandle`); verification with native tools |
| `performance.memory` not on iOS | the JS heap cannot be measured | own counters + OS warning; if the native plugin can report the process footprint, it is used |
| Decoded image memory | a 128 px PNG is 8 KB on disk, 64 KB in memory | atlas slices + LRU; `img` elements release their source when they leave the visible area; `decoding="async"` |
| Font memory | CJK fonts grow when decoded | subsetting (`docs/45` §3.6); one script at a time |
| WASM memory does not shrink | linear memory grows and does not give memory back | a single shared module; maximum page limit; large jobs in a worker, and the worker is restarted when needed (fully returns memory) |
| Base cost per worker | each worker costs a few MB | at most 3 workers |
| Garbage collector delayed release | large buffers do not come back immediately | pooling; large buffers are reused |
| Audio decoding memory | decoded audio is floating point and large | `docs/34` budgets; music as note data |
| WebView caches (HTTP, code cache) | in addition to process memory | content from local files; no network; code cache left to the browser |
| Killed in the background | the OS kills large apps in the background | trimming after 30 s in the background (§3.4); a snapshot on every move to the background (`docs/39`) |
| Separate Android renderer process | memory shows up in two processes | measurement sums the two processes (§3.9) |
| Storage: WebView stores are unreliable | IndexedDB can be cleared | persistent data in the native file system; WebView stores used only as caches (plan §7.4) |

### 3.9 Measurement method

| What | How | When |
|---|---|---|
| Total process memory (iOS) | Xcode Instruments: app process + WebView content process + GPU process share; "memory footprint" metric | spike, weekly device day, release candidate |
| Total process memory (Android) | `dumpsys meminfo`: PSS sum of the app process + WebView renderer (sandboxed) process; graphics line separately | same |
| Our own accounting | `memory.diagnostics()`: byte counters per line (textures, geometry, caches, audio, state), level, LRU statistics | always; debug overlay and support code screen |
| JS heap | heap snapshot diff in a desktop browser (CI); `performance.memory` trend on Android | CI leak test |
| Leak slope | W7 bot 30 min; the first 5 min count as warm-up; linear slope over the rest | CI (desktop, counter-based) + weekly on device |
| Peak | highest value over the scenario (moments of baking, photo capture, profile change, language change are marked) | device day |
| Limit discovery | controlled allocation test in the spike: allocate textures and buffers in 16 MB steps, record the termination/warning point | only in the spike and on a new OS version |

The difference between our own counters and native tool measurements ("unexplained memory") is tracked: the base cost should stay constant; if it grows, there is a leak outside the counters.

## 4. Data

Schemas in `docs/47`.

**Memory budget (`content/config/memory_budgets.json`)**
```json
{
  "id": "memory.budget.low_01",
  "totalMb": 450,
  "lines": { "base": 80, "jsHeap": 100, "textures": 96, "geometry": 50, "ui": 36, "audio": 20, "wasmWorkers": 30, "transient": 25, "reserve": 13 },
  "caches": { "thumbsMb": 16, "bakedMb": 14, "characters": 12, "recipeOutMb": 8 },
  "lifetimes": { "nearChunkSec": 10, "lod0Sec": 20, "lod1Sec": 60, "midChunkSec": 120, "editorSec": 30, "backgroundTrimSec": 30 },
  "pressure": { "attentionRatio": 0.85, "decaySec": 60, "criticalDecaySec": 120, "secondWarningWindowSec": 60 },
  "photoMaxEdge": 2560
}
```

**Disk quotas (`content/config/disk_quotas.json`):** `thumbs: 64`, `baked: 96`, `farChunks: 8`, `characters: 16` (MB).

**Runtime record (in the save file, `Player.settings.device`):** `deviceTier`, `safeProfileUntil` (end of the safe profile), `oomCount7d` (number and times of process terminations in the last 7 days), `lastPressureLevel`.

**Diagnostics output (example):**
```json
{ "level": 1, "lines": { "texturesMb": 48.2, "geometryMb": 29.7, "audioMb": 14.1, "thumbsMb": 12.6, "bakedMb": 9.8, "stateMb": 7.4 },
  "handles": { "ready": 412, "loading": 3 }, "evictionsLastMin": 27, "oomCount7d": 0 }
```

**Local analytics events (local ring buffer; `docs/43`):** `memory_pressure_enter` (level), `memory_cache_evict` (cache, bytes), `memory_process_terminated`, `memory_safe_profile_start`.

## 5. Failure modes

| Case | Cause | Prevention | Detection | Recovery |
|---|---|---|---|---|
| Process terminated | memory limit exceeded | budgets, pressure ladder | native shell event | reload -> continue from save -> safe profile (§3.7) |
| Memory leak | unreleased resource/subscription | `DisposableScope`, lint | W7 slope test, unexplained memory | fixed as a bug; in the field the pressure ladder limits its effect |
| Texture/buffer could not be created | GPU memory full | budget check before creation | creation error | go to level 2, evict caches, retry once; otherwise a placeholder |
| Cache overflow | no cap / wrong calculation | byte cap on every cache | counter > cap (assertion) | LRU eviction |
| Unloaded resource used | reference counting bug | `AssetHandle` requirement | "access to released resource" assertion in developer builds | placeholder + reload |
| Unload-load oscillation (thrashing) | cap too tight, camera at the boundary | lifetime waits (10/20/60 s), hysteresis | evictions per minute | the wait time adapts; quality drops one step |
| Memory peak during photo capture | large target | maximum edge profile, step down under pressure | allocation error | retry at one lower resolution |
| Giant save file (1 million objects) | corrupt/tampered | sanity limit before loading (from the header field) | loader | reject, before allocating memory |
| Imported island outside the budget | from another device | import validation | validator | reject or tour it with the far representation |
| Low disk | caches grew | quotas | free space check before writing | delete caches (do not touch persistent data), warning pictogram (`docs/39`) |
| Corrupt cache file | partial write | hash | read validation | delete, regenerate |
| Memory growth on language change | old font/messages not released | scope cleanup | language change cycle test | — |
| Worker memory bloated | WASM does not shrink | worker restart threshold (64 MB) | the worker reports its own counter | the worker is restarted |
| Memory warning signal does not arrive | plugin/OS differences | level 1 based on own counters | diagnostics | designed so the counter-based ladder is sufficient |

## 6. Tests and acceptance criteria

- **Spike (G1):** < 450 MB on the min device; no growth over 20 min (`docs/37` §3.15 P3, P4). The spike also measures the base cost and the termination point; the §3.1 allocation is updated accordingly.
- **Leak test (W7, 30 min):** slope after warm-up <= 1 MB / 10 min (own counter total and process memory separately); when each of the 11 leak surfaces is cycled 50 times, the counters return to within +/- 2% of their starting value.
- **Budget test:** in the S-5K scenario every line is within budget; the peak (baking + photo) does not exceed the total budget.
- **Pressure injection:** levels 1, 2, 3 are triggered from the debug menu -> expected responses in order; 0 data loss; recovery times correct. In CI with a fake `Lifecycle.memoryWarning`.
- **Process termination injection:** the process is killed at every save step and in the middle of the editor -> on relaunch the island and the draft are intact (shared with the `docs/39` kill tests).
- **Allocation failure injection:** texture/buffer creation fails randomly -> no crash, placeholder, diagnostics entry.
- **Cache test:** every cache is filled up to its cap -> the cap is not exceeded; LRU order is correct; visible resources are not evicted.
- **Oscillation test:** in the W6 scenario, evictions per minute <= 60; no hitches caused by reloading.
- **Background test:** trimming runs after 30 s; on return, the full image within <= 0.5 s (starting from the far representation).
- **Reduced tier:** on 3 GB Android, S-1K and a synthetic island with 3,000 objects stay under 380 MB.
- **No JS object per object:** on an island with 5,000 objects, the heap snapshot shows no linear relationship between object count and placed object count (CI heap diff test: adding 1,000 objects increases it by <= 80 KB).
- **1.0 DoD:** all budgets on the min device (plan §16); in beta, the process termination rate stays within the crash-free session target (>= 99.5%).

## 7. Dependencies

- `docs/37` (quality profiles, representation tiers, adaptive quality steps, synthetic scenarios, spike protocol).
- `docs/39` (save safety, command log, safety save, low disk), `docs/46` (layers, `AssetHandle`, `DisposableScope`, workers, platform `Lifecycle`/`DeviceInfo`).
- `docs/35` (palette atlas, texture ban), `docs/48` (reproducibility from recipes, content binary format).
- `docs/34` (audio memory and pressure response), `docs/45` (font subsetting, language change).
- `docs/14` (baking, Blueprint slots, undo history), `docs/31` (photo capture resolutions, Island Diary disk quota).
- `docs/43` (local analytics events), `docs/49`, `docs/51` (leak test, fault injector, memory overlay), `docs/56` (risk table).

## 8. New constants (proposed)

All are verified by measurement in the Phase 1 spike; in particular, the allocation is not final until the base cost and the iOS termination point are known.

| Constant | Value | Note |
|---|---|---|
| Process memory line allocation | §3.1 table | the plan gives only the total and the texture line |
| Reduced memory tier total | 380 MB | 3 GB Android |
| Texture lines | §3.2 table (typical use about 52 MB / 96 MB) | |
| Photo capture maximum output edge | 2560 / 3840 / 3840 px | same as docs/31 §3.10; tiles 1024 / 2048 |
| Vertex format | 24 bytes (+8 skinned) | |
| State record | about 24 bytes/object + index; total <= 40 bytes/object | 40 bytes from the plan |
| Content definition memory | <= 6 MB | |
| Undo history memory | <= 4 MB; compound command <= 64 KB; 20 steps under pressure | 100/200 steps from the plan |
| Ring buffers | analytics 512 KB, diagnostics 256 KB | |
| Resource lifetimes | near chunk 10 s, LOD0 20 s, LOD1 60 s, mid chunk 120 s, editor 30 s, background 30 s | |
| Loading concurrency | 2 chunks + 4 assets | |
| Release budget | 1 ms/frame | |
| In-memory cache caps | thumbnails 16/24/40 MB; baked 14/24/40 MB; 12 characters; recipe output 8 MB | |
| Thumbnail slice | 64 thumbnails x 128 px (4.2 MB decoded) | |
| Disk quotas | thumbnails 64 MB, baked 96 MB, far chunks 8 MB, characters 16 MB | the plan only says "disk quota + LRU" |
| Temporary buffer pool | 256 KB / 1 MB / 4 MB classes, 2 per class | |
| Buffer reserved for saving | 1 MB | |
| Pressure levels | 0–3; attention threshold 85%; step-down 60 s, leaving critical 120 s; second warning window 60 s | |
| Safe profile rule | one profile lower after a termination; 3 terminations in 7 days -> permanent lower profile | |
| Worker restart threshold | 64 MB | |
| Leak threshold | <= 1 MB / 10 min; +/- 2% in the cycle test | same as the spike criterion |
| Oscillation threshold | <= 60 evictions/min | |
| Heap linearity test | 1,000 objects <= 80 KB | |
