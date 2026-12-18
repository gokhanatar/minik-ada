# 37 — Performance

> Scope: 1.0 — budgets, quality profiles, chunk/instancing/baking/LOD strategy, adaptive quality, load order, WebView/WebGPU risk mitigations, synthetic island benchmarks, Phase 1 spike protocol; target 5,000 objects at 30 fps on the min device. 1.1–1.2 — baking budget update for 300-part Creations. 1.5+ — effect of lazy content loading from the CDN on the frame budget. 2.0 — 96 x 96 island, 10,000+ objects, far chunk streaming.

## 1. Purpose and principles

1. **Budgets from day one.** Every system has a numeric budget (design pillar 5). A budget overrun breaks CI; optimization is not left to the end.
2. **A logical object is not a render object.** State can hold 10,000+ records; rendering materializes only visible chunks, in the selected representation tier (plan §7.7).
3. **Few draw calls, a single material family.** Thanks to the palette atlas, almost everything uses the same material; merging and instancing come naturally.
4. **Zero allocations per frame.** Garbage collector pauses are the most insidious source of hitches in a WebView; pooling is mandatory.
5. **Heavy work off the main thread.** Baking, chunk merging, pathfinding and content decoding run in Web Workers; results are applied spread across the frame budget.
6. **Simplify instead of breaking.** Under heat, FPS drops or memory pressure, quality steps down gradually; the game never freezes.
7. **Measure, don't guess.** The derived numbers in this document are validated by the Phase 1 spike and the synthetic island benchmarks (§3.14, §3.15).

## 2. Decisions

| Decision | Consequence in this document |
|---|---|
| K1 Engine | Babylon.js; WebGPU preferred, WebGL2 fallback; both backends are tested. If the spike fails, Godot 4 |
| K6 Creation format | a finished Creation is baked into a single mesh; 1–2 draw calls on the island, copies are instanced |
| K7 No physics | zero physics cost; the support graph lives in `core`, < 1 ms for 150 parts |
| K8 Integer coordinates | state lives in integer arrays; converted to floating point once, in rendering |
| K9 Command pattern | rendering is a "view" subscribed to state events; only changed chunks get dirty |
| K13 Procedural art | LODs are coarse versions of the same recipe; the palette atlas is a single texture |
| K15 No timers | no simulation in the background; rendering and ticks stop completely in the background |
| Plan §7.6 | budget table, device matrix, technique list |
| Plan §7.7 | parcel = chunk (8 x 8), three representation tiers, targets 100 -> 10,000+ |
| Plan §11.1 G1 | >= 30 fps on the min device, < 450 MB, no memory growth over 20 min, launch <= 5 s |

## 3. Rules and flows

### 3.1 Budgets

**Main budget (plan §7.6; the plan is the single source of truth):**

| Item | Min device | Mid | Flagship |
|---|---|---|---|
| FPS | 30 locked | 60 (adaptive) | 60 |
| Draw calls (sum of all passes) | <= 120 | <= 180 | <= 250 |
| Visible triangles | <= 150k | <= 300k | <= 500k |
| Texture memory | <= 96 MB | <= 160 MB | <= 256 MB |
| Total process memory | <= 450 MB | <= 650 MB | <= 900 MB |
| Shadows | blob shadow | 1 cascade 1024 | 1 cascade 2048 |
| Skinned characters | 6 | 10 | 12 |
| Particles | 100 | 200 | 300 |
| DOM nodes (UI) | <= 1,200; nothing rendered outside the open panel | | |
| Cold launch -> playable island | <= 5 s | <= 3.5 s | <= 2.5 s |
| JS per frame | <= 8 ms | <= 6 ms | <= 4 ms |

**JS per-frame breakdown (proposal; min device, 8 ms):**

| Slice | Budget |
|---|---|
| Input and gesture machine | 0.3 ms |
| `core` commands and system ticks (NPC 4 Hz, spread across frames) | 0.8 ms |
| Render view sync (state diff -> scene) | 1.2 ms |
| Skeletal animation and procedural motion | 1.5 ms |
| Culling, LOD, chunk manager | 0.8 ms |
| Engine draw preparation | 2.0 ms |
| UI updates (Svelte) | 0.8 ms |
| Audio, diagnostics, other | 0.3 ms |
| Headroom | 0.3 ms |

Applying worker results (chunk mesh upload, baked mesh binding) is outside these slices and capped by a separate **2 ms per frame** budget; once the budget is used up, the remaining work carries over to the next frame.

**Draw call breakdown (proposal; min device, 120):**

| Item | Calls |
|---|---|
| Terrain chunks (visible) | 12 |
| Water, sky | 2 |
| Near-tier static merged mesh (4 chunks x at most 2 materials) | 8 |
| Mid and far tier chunk meshes | 24 |
| Instanced groups (near tier) | 24 |
| Baked Creations (distinct Creation types) | 14 |
| Moving parts (Animate) | 8 |
| Character, NPCs, animals (6 skinned) | 8 |
| Contact blobs, night light blobs (instanced) | 2 |
| Particle systems | 6 |
| Ghost, selection, ground markers | 6 |
| World-space UI (pictogram quads) | 2 |
| Headroom | 4 |

The shadow map pass (mid and flagship) is included in the draw call budget; that is why the shadow map is not refreshed every frame (§3.7).

**Asset triangle budgets (plan §8 + proposal):**

| Asset | LOD0 | LOD1 | Far representation |
|---|---|---|---|
| Small object | <= 300 | <= 120 | not drawn (if smaller than 0.4 m) or a 12-triangle box |
| Medium object | <= 800 | <= 320 | <= 28 |
| Large object | <= 2,000 | <= 800 | <= 60 |
| Building | <= 6,000 | <= 2,400 | <= 200 |
| Character / NPC (dressed, merged) | <= 3,500 | <= 1,200 | not drawn |
| Animal | <= 1,500 | <= 600 | not drawn |
| Baked Creation (150 parts) | <= 12,000 | <= 4,000 | <= 120 |
| Chunk far mesh (total) | — | — | <= 4,000 (min) / 6,000 / 10,000 |

**Detail Points (island budget; plan §4.8) — render weight formula (proposal, validated together with `docs/08` and the economy simulator):**
`cost = max(1, round(üçgen(LOD0) / 250 + 2 x ekMateryal + 3 x hareketliParça + 1 x ışıklı + 1 x etkileşimNoktası))` (triangles(LOD0), extra materials, moving parts, emissive, interaction points); the 6th and later copies of the same asset in the same chunk count as half a point (instancing). 1 point is roughly one medium decor item. Island budget 300 -> 3,000 points (plan).

### 3.2 Device tier and quality profiles

**Tier detection (on first launch, then on major version updates):**
1. `DeviceInfo` (platform plugin): model, OS version, physical memory, WebView version.
2. Known-models table (`content/config/device_tiers.json`): iPhone XR/XS/11 family -> Low; iPhone 12–14 -> Mid; iPhone 15 Pro and later, iPads with M chips -> High; iPad 9 -> Low. On Android, known chipset families.
3. If not in the table: decide by physical memory (< 4 GB -> Low + reduced memory; 4–6 GB -> Low/Mid candidate; >= 8 GB -> Mid/High candidate) + GPU name (`WEBGL_debug_renderer_info`) + a **2 s micro-benchmark** (fixed synthetic scene, not drawn to the screen; median frame time).
4. Unsupported device (no WebGL2, memory < 3 GB, WebView older than current-2): a clear message at launch (text + pictogram), not a crash.
5. The player can lower the profile manually from the parent area (but not raise it; memory safety).

**Profiles:**

| Setting | Low | Mid | High |
|---|---|---|---|
| FPS target | 30 | 60 (adaptive) | 60 |
| Max render pixels | 1.3 MP | 2.0 MP | 3.2 MP |
| Anti-aliasing | MSAA 2x (off if unavailable) | MSAA 4x | MSAA 4x |
| Shadows | contact blob | 1 cascade 1024 + blob | 1 cascade 2048 + blob |
| Near-tier chunk limit | 4 | 6 | 9 |
| Chunk far mesh budget | 4,000 triangles | 6,000 | 10,000 |
| Skinned characters | 6 | 10 | 12 |
| Animation update rate (far characters) | 15 Hz | 30 Hz | frame rate |
| Particles | 100 | 200 | 300 |
| Night light blobs | 12 | 24 | 40 |
| Foliage sway | near tier | near + mid | all |
| Water | flat tone + vertex waves | + shore foam | + sky tone reflection |
| Tilt-shift | none | photo mode only | photo mode |
| Texture/atlas resolution (thumbnails) | 128 px | 128 px | 256 px |

**Battery saver mode** (layered on top of any profile): 30 fps lock + Low profile values + particles at 50%. Triggers: low power mode, thermal state "serious", the last step of adaptive quality, player choice.

**Reduced memory tier** (3 GB Android): Low profile + the `docs/38` restrictions (near tier 3 chunks, thumbnail cache halved, a 3,000-object target instead of 5,000).

The UI (DOM) is drawn at the device's native resolution in every profile; the render scale affects only the 3D canvas (icons are always sharp).

### 3.3 Chunk system and representation tiers

- **Partitioning:** parcel = chunk (8 x 8 cells). The island has 36 chunks (48 x 48, ready from the start; the cap of unlockable parcels in 1.0 is 22). Each chunk: object ID list, static merged mesh (per tier), instancing buffers, dirty flags (`static`, `instances`, `far`), bounding box, triangle counters.
- **Spatial queries:** a cell grid hash (`core`); on the render side, chunk bounding box + frustum test.

| Tier | Content | Animation / interaction | Selection criterion |
|---|---|---|---|
| Near | static objects at LOD0 or LOD1 (by the object's screen height) as a merged mesh + instanced groups + baked Creations + moving parts | yes | the chunk covers >= 35% of the screen width |
| Mid | chunk merged LOD1 mesh (single piece), Creations at LOD1 | no; no interaction points | 8%–35% |
| Far | a baked low-detail mesh per chunk (whole island <= 36 draws) | no | < 8% or overview |

- **Hysteresis:** tier change thresholds differ by 15% in the two directions (prevents flicker); the transition is a 200 ms cross-fade (dithered pattern, no transparency sorting needed).
- **Budget controller:** after the screen coverage criterion, the total visible triangle count is computed; if it exceeds 90% of the profile budget, the near chunk with the smallest screen coverage drops to mid, and if that is not enough, a mid chunk drops to far. The number of near-tier chunks cannot exceed the profile limit. This keeps the frame budget no matter how densely the player builds; the price is simpler distant detail.
- **The selected object's chunk** is always in the near tier.
- **Dirty-region refresh:** a command dirties only the relevant flag of the relevant chunk. Re-merging happens in a worker; the old mesh stays on screen until the new mesh is ready (no empty frames). The triangles of a moved/deleted object are hidden instantly in the old merged mesh **by zeroing its index range** (the chunk mesh keeps a per-object index range table).
- **Live object:** a selected or dragged object is pulled out of the merged mesh and drawn as a standalone mesh; on release, the chunk gets dirty.
- **Re-merge budget:** a single chunk (140 objects) <= 40 ms in a worker (min device target); upload to the GPU on the main thread in slices of <= 2 ms/frame. During consecutive edits, merging is batched by waiting for 300 ms of quiet (no re-merge on every tap).
- **Simulation:** only interactions and NPCs in the near tier + neighboring chunks are active (plan §7.7). The position of off-camera NPCs is computed from the schedule clock (plan §3.6).
- **Terrain:** a single mesh per chunk (height + paint layer as a palette index in vertex data); cliff/ramp pieces are merged. A terrain edit dirties only that chunk and its edge neighbors.

### 3.4 Instancing and materials

- **Material family:** (1) opaque palette material (almost every object in the world; emissive cells use the same shader), (2) skinned palette material, (3) water, (4) glass/transparent, (5) ghost/selection, (6) terrain (palette + paint blend), (7) particles/blobs. Adding a new material requires an ADR.
- **Merge-or-instance rule (per chunk):** if the same mesh + the same color channel layout appears **6 or more** times in a chunk, it becomes a thin instance group; fewer, and it joins the static merged mesh. Rationale: one draw call per thin instance group; with highly varied content that has few copies, instancing would explode the call count.
- **Per-instance data:** transform matrix + palette indices of the 3 color channels (packed into a single vec4) + selection/highlight flag. Player painting produces no textures or materials.
- **Color in merged meshes:** the player's color is baked into vertex UVs (palette cell); a color change dirties the chunk.
- **Instance culling:** because thin instance groups are kept per chunk, culling happens at chunk level; there is no per-instance culling inside a group.
- **Baked Creations:** copies of the same Creation are instanced (plan §4.9). Nested modules are expanded during baking and merged into a single mesh; standalone module copies on the island are instanced.
- **Transparent objects:** because of sorting cost, one merged transparent mesh per chunk; transparent surface budget 600 triangles per chunk.
- **Shader variants:** feature combinations are limited (skinned yes/no, instanced yes/no, wind yes/no, receives shadow yes/no); total variants <= 16. All are precompiled at launch (§3.12).

### 3.5 Baking

**Creation baking (plan §4.9; on "Finish", in a worker):**
1. Part recipes are expanded into their LOD0 meshes; transforms are applied.
2. Merge per material (target 1–2 draw calls).
3. Interior face culling: triangles fully inside another part are discarded (grid-based occupancy test; approximate but safe: when unsure, it keeps them).
4. A 1 sub-unit offset for coplanar face overlaps (z-fight prevention; the same data as the Creation Health suggestion).
5. Vertex occlusion baking (`docs/35` §3.3).
6. LOD1: the LOD1 outputs of the same recipes are merged (not a mesh simplification algorithm; the coarse version of the recipe) + parts smaller than 0.15 m are dropped.
7. Far representation and shadow proxy: a coarse shell from the bounding volumes (<= 120 triangles).
8. Moving parts (at most 8) are kept separate; each is its own small mesh.
9. The output is cached by `bakedHash` (memory + disk; `docs/38`). The same hash is never baked twice.

Time targets (min device, worker): 40 parts <= 150 ms, 150 parts <= 600 ms, 300 parts (1.2) <= 1.5 s. While baking runs, the player sees the 2–4 s celebration animation; there is no sense of waiting (consistent with K15: this is processing time, not a timer, and it is shorter than the celebration).

**Chunk baking:** the three tier meshes (near merged, mid LOD1, far) are produced separately according to the dirty flags. The far mesh is cached on disk (chunk content hash): at launch, the far representation of the whole island comes from the cache (§3.12).

**Thumbnail baking:** a separate, low-priority queue; at most 1 thumbnail per frame, and only while frame time is under 70% of the budget (idle).

### 3.6 LOD and culling

- Object LOD is selected by screen height (instead of distance, because of the narrow FOV): projected height >= 96 px -> LOD0; 16–96 px -> LOD1; < 16 px and small class -> not drawn. Thresholds scale with a profile multiplier (adaptive quality "LOD bias").
- The near-tier merged mesh is kept in two versions: "near zoom" (LOD0-heavy) and "mid zoom" (LOD1); one is drawn depending on camera distance.
- Culling: frustum + chunk bounding box. No occlusion culling: low gain and high cost for a top-down camera.
- Fading obstacles between the camera and the selected object (plan §5.1) is done with a dither pattern; no switch to a transparent material.
- In the overview (whole island): all chunks are in the far tier; characters and animals drop to dot/silhouette quads; particles are off.
- "Shot moment" quality in photo mode: when the shutter is pressed, for a single frame all visible chunks go to the near tier, shadows to 2048, and the render scale to the maximum (frame time does not matter; memory limit in `docs/38`).

### 3.7 Shadows, lighting, post-processing

- The shadow map is refreshed **on demand**: when a chunk gets dirty, when the sun direction changes past a threshold (twice per second during a time-of-day transition), when the camera changes the shadow bounds. In a static scene the shadow pass costs nothing.
- Shadow casters: chunk merged meshes (shadow proxy), buildings, baked Creations (shadow proxy). Instanced small objects and all moving characters are not in the shadow map; they use contact blobs.
- The color curve (LUT) and vignette are applied **in the material shader**; there is no full-screen post pass (no offscreen render target, no extra memory or fill cost). The only exception is tilt-shift (photo mode).
- Night lights are not real lights: an emissive palette cell + an instanced additive ground blob (a single draw call, up to the profile limit).
- Fog: distance fog in the shader (one line); no volumetric fog.
- Fill cost rule: the number of transparent/additive layers over the same pixel averages <= 2 (particle size and count are limited accordingly).

### 3.8 Characters, NPCs, animation, particles

- Character = a single skinned mesh + a single material (plan §3.5); on outfit changes, merging happens in a worker (<= 120 ms) and the result is cached.
- Skinning on the GPU (bone texture); bone count <= 32; at most 4 bones per vertex (2 in the Low profile).
- The skinned entity limit comes from the profile table (6/10/12): the player 1 + animals at most 3 + the rest NPCs. Plan: at most 8 animated NPCs on screen; to fit the total limit of 6 in the Low profile, the NPC count stays between 2 and 5; extras are shown with LOD1 + **frozen poses** (sitting/standing) instead of 15 Hz animation.
- Far characters get a lower animation update rate (profile table); a character with a screen height < 24 px is a silhouette quad.
- The player's Animate parts (at most 8 per Creation): transform animation via a shader parameter or an instance matrix update; parts off screen and in the mid/far tiers stop. Limit of simultaneous moving parts on screen: 40 / 80 / 120.
- Particles: pooled emitters; when the profile limit is exceeded, the oldest and least important emitter goes out. Celebration confetti uses at most half the budget.
- Foliage sway is in the vertex shader (vertex weight from the recipe); zero CPU cost.

### 3.9 Adaptive quality algorithm

Input: p95 frame time over the last 2 s window (every frame is measured; background/loading/baking moments are excluded from the window). Target frame time: 33.3 ms (30 fps) or 16.7 ms (60 fps).

**Quality ladder (stepped down from top to bottom):**

| Step | Change |
|---|---|
| 0 | full profile values |
| 1 | render scale x 0.85 |
| 2 | shadow map at half resolution (not in the Low profile; skipped) |
| 3 | particles 50%, night light blobs 50%, foliage sway near only |
| 4 | LOD bias +1 (LOD0 threshold 96 -> 140 px), near-tier chunk limit -1 |
| 5 | render scale x 0.70, shadows -> contact blobs |
| 6 | skinned character limit -2, far character poses frozen |
| 7 | battery saver mode: 30 fps lock (on profiles targeting 60) |

**Rules (pseudo-code):**
```
every 250 ms:
  p95 = window.p95()
  if p95 > target x 1.15 and sinceLastChange >= 2 s:   step += 1      (lower)
  if p95 < target x 0.75 and sinceLastChange >= 10 s:  step -= 1      (raise)
  if changesInLastMinute >= 3:  step = lowestQualitySeen; lock (no raising until the session ends)
  if thermal >= "serious" or lowPowerMode:  step = max(step, 7)
  if memoryPressure >= 2:  step = max(step, 5)  (docs/38)
```
- Lowering is fast (2 s), raising is slow (10 s) with a 75% threshold for hysteresis: quality oscillation is invisible.
- A step change is applied smoothly over 300 ms (the render scale does not jump abruptly).
- The step reached at the end of a session is saved; the next launch starts one step above it (avoiding a warm-up hitch on every launch).
- The player's accessibility setting (reduced effects) pins the values of step 3; the algorithm cannot turn them back on (`docs/44` §3.7).
- Thermal and low power information comes from the platform plugin (iOS thermal state, the Android thermal status API and battery saver). Without the plugin, the proxy is the 5-minute trend of frame time in the same scene.
- Diagnostics: step changes are written to the local analytics buffer (`perf_quality_step`; `docs/43`).

### 3.10 JS frame discipline: pools, GC, workers

- In the frame loop, `new`, array/object literals, closure creation, `map/filter` chains and string concatenation are forbidden (lint + a runtime allocation counter test). Vectors, matrices, query results and event objects come from pools.
- Dense state data lives in typed arrays (structure-of-arrays layout): object position, rotation, scale, asset index, colors (`docs/38` §3.3).
- Pools: temporary vectors/matrices (256), ghost meshes (8), particle emitters (24), pictogram quads (16), audio nodes (`docs/34`), NPC waypoint buffers (16), UI list cells (virtualized list).
- Workers: (1) baking + chunk merging, (2) pathfinding + search index, (3) content decoding (mesh unpacking, save compression). At most 3 workers on the min device. Data is passed with transferable buffers (no copies).
- Long task ban: a single task longer than 12 ms on the main thread (even outside a frame) fails the CI performance test; large jobs are sliced (save snapshot serialization runs in a worker).
- Event bus: many state events in the same frame are collapsed into a single view update (one sync per frame).
- Timers: no `setInterval`; everything runs from the frame loop or the audio clock.

### 3.11 UI (DOM) performance

- DOM nodes <= 1,200; closed panels are not in the DOM (conditional rendering). The catalog and inventory are virtualized lists (visible + 1 screen of buffer).
- HUD updates animate only with `transform` and `opacity` (composited layer); animating properties that trigger layout is forbidden (lint).
- No mixed DOM reads and writes in the frame loop (no forced synchronous layout); measurements use `ResizeObserver`.
- Pictograms and bubbles over the 3D world: <= 8 DOM elements; any more are drawn as 3D quads.
- `backdrop-filter` (blurred background) is forbidden: expensive on top of a canvas in a WebView. Bottom sheets use a flat cream scrim (`docs/35` §3.15).
- Animated SVG icons: <= 6 at a time (`docs/35` §3.11).
- Thumbnails: not CSS cropping of an atlas image, and not individually decoded small images, but **128 px atlas slices** (64 thumbnails per page); decoded image memory in `docs/38`.
- Fonts: text measurements are cached; no reflow except on language change.

### 3.12 Load order

Target: cold launch -> playable island <= 5 s (min). Instead of a loading screen, the island itself appears (plan §7.7).

| Step | Work | Budget (min) | Cumulative |
|---|---|---|---|
| 1 | Native shell + WebView + core JS parse (initial bundle <= 1.5 MB compressed) | 1.3 s | 1.3 |
| 2 | Engine init, shader precompilation (<= 16 variants, parallel compile), palette atlas | 0.6 s | 1.9 |
| 3 | Save: read snapshot, validate, fast-forward from the journal (`docs/39`) | 0.4 s | 2.3 |
| 4 | Terrain + far representation of the whole island (from the disk cache; otherwise generated in a worker) — **first image** | 0.7 s | 3.0 (plan: the <= 1.5 s target is measured from the end of step 2) |
| 5 | Chunks near the camera (near tier), player character, HUD — **playable** | 1.5 s | 4.5 |
| 6 | Headroom | 0.5 s | 5.0 |
| 7 | Mid tier of the remaining chunks, NPCs, ambience, thumbnails, secondary code bundles (editor, photo mode, store) | in the background, within the frame budget | — |

- Taps are not queued before step 5 finishes; camera movement is free from step 4 on (the player can rotate their island).
- Placeholders: a chunk not yet materialized shows its far representation; a soft "box" silhouette for individual late objects (plan §7.7).
- Code splitting: the core (HUD, island, placement) is in the initial bundle; the Creation Editor, photo mode, character wardrobe, store and parent area are lazy-loaded (<= 300 ms on first use; pre-warmed when idle).
- Content definitions: binary, in a single file, read memory-mapped; in 1.0 all content ships inside the app (no network).
- Warm resume (from the background): <= 0.5 s; if the context was lost, §3.13 recovery.

### 3.13 WebView and WebGPU specific risks

| Risk | Impact | Mitigation | Detection |
|---|---|---|---|
| WebGPU is not available on every device (iOS 16–17 WKWebView; older Android WebView/GPUs) | two backends | WebGL2 is the **primary safe path**; WebGPU is enabled only via a capability check + allow-listed device table + a `flags.json` flag. Shaders are written in the common subset; both backends run in CI visual regression | capability check at launch |
| WebGPU device loss / WebGL context loss (background, memory pressure) | black screen | `webglcontextlost/restored` and `device.lost` are listened to; every GPU resource can be rebuilt from state (single source of truth: state + bake cache). Recovery <= 2 s, starting from the far representation | context loss injection test |
| iOS WKWebView content process termination (memory) | the app reloads | budgets + memory pressure ladder (`docs/38`); the native side catches process termination, reloads the WebView and resumes from the save; launches in a safe profile | native event counter |
| iOS canvas memory and size limits | large/multiple canvas errors | a single 3D canvas; offscreen canvases are shrunk to zero size and released after use; share card rendering at most 4096 px per edge | memory test |
| Android WebView version fragmentation | missing features, buggy drivers | minimum version gate (current-2); capability checks; a blocklist for known problematic GPU drivers (disable MSAA, instancing fallback) | device matrix |
| Garbage collector pauses | hitches | §3.10 zero allocations | frame time p99, allocation counter |
| Shader compile hitch (on first use) | 100+ ms freeze | all variants precompiled at launch; parallel compile extension; no new variants generated at runtime | first-use hitch test |
| Different texture compression support (ASTC / ETC2) | memory growth | KTX2 runtime transcoding; the palette atlas is already small and uncompressed; thumbnail atlases are transcoded to the target format | capability check |
| Frame rate limits (30 fps in low power mode, nothing above 60 in a WebView) | the fixed-step assumption breaks | all motion is time-based; measure the target FPS at runtime | benchmark |
| Touch latency, passive listeners, scroll conflicts | input lag | `touch-action: none` on the canvas; Pointer Events; non-passive listeners only on the canvas | input latency measurement |
| Heat / thermal throttling | FPS drop after 10–20 min | adaptive quality + battery saver mode; zero shadow and simulation cost in a static scene | 20 min heat test |
| Frame loop in the background | battery, heat | rendering, ticks and audio stop in the background; `visibilitychange` + lifecycle plugin | battery test |
| Large `ArrayBuffer` allocation fails | bake/save error | large buffers come from a pool; on failure, lower quality and retry | fault injection |
| Reading images from the canvas (thumbnails, photos) is slow | hitches | asynchronous readback; thumbnails when idle; photo capture behind the celebration animation | frame time |
| Memory growth of WASM modules (mesh unpacking, texture transcoding) | memory | a single shared module instance; buffers released when the job finishes | `docs/38` |
| Video recording (1.1) | frame rate collapse | native screen recording plugin; outside 1.0 scope | — |

### 3.14 Synthetic island benchmark scenarios

`tools/synth-island`: a seeded, deterministic island generator. Parameters: object count, density pattern, variety ratio (distinct assets / total), Creation count and part count, moving part ratio, NPC/animal count, time of day, weather, parcel count. Every scenario is played with a fixed camera path script (60 s near tour -> pull out to overview -> return -> 90° rotation passes).

| Scenario | Content | Min device target | Mid | Flagship |
|---|---|---|---|---|
| S-100 | 100 objects, 4 parcels | 30 fps, everything at full | 60 | 60 |
| S-500 | 500 objects, 9 parcels | 30 fps, everything at full | 60 | 60 |
| S-1K | 1,000 objects, 16 parcels, 10 Creations | 30 fps | **60 fps** (plan) | 60 |
| S-5K | 5,000 objects, 36 parcels, 40 Creations, 8 NPCs, 3 animals | **30 fps** (plan; spike criterion and 1.0 DoD) | 45+ | 60 |
| S-10K | 10,000 objects (2.0 target) | opens without crashing, >= 20 fps (informational) | 30 | 45+ |
| W1 Uniform forest | 5,000 copies of the same 3 trees | best case for instancing; draw calls <= 60 | | |
| W2 Variety market | 5,000 objects, all distinct assets (variety ratio 1.0) | worst case for merging; draws <= 120, triangles <= 150k | | |
| W3 Night city | 1,000 objects, 300 emissive, night, rain | blob limit works; 30 fps | | |
| W4 Creation showcase | 100 distinct baked Creations (150 parts), 8 moving parts each | moving part limit; 30 fps | | |
| W5 Edit storm | 200 scripted edits per minute on S-5K | hitches longer than 50 ms <= 2/min | | |
| W6 Tier oscillation | S-5K, near <-> overview every 5 s | no hitch on transitions; memory flat | | |
| W7 Leak tour | S-1K, 30 min mixed gameplay bot (place, delete, open/close editor, photo, change language) | memory slope within the `docs/38` threshold | | |
| W8 Heat | S-5K, 20 min fixed camera path | average of the last 5 min >= 85% of the first 5 min; quality step <= 4 | | |

**Measured metrics:** average FPS, frame time p50/p95/p99, hitches longer than 50 ms per minute, longest frame, draw calls, visible triangles, JS time per frame (slice by slice), number of main-thread long tasks, memory (`docs/38`), quality step history, chunk re-merge times.

**Pass criteria (common to all S and W scenarios):** average FPS >= target; p95 frame time <= target x 1.25; hitches longer than 50 ms <= 2/min (including W5); draw calls and triangles within budget; JS per frame within budget.

**In CI:** a run in a headless desktop browser with CPU throttling serves as the "proxy budget" (JS time per frame, draw calls, triangles, allocation count, DOM nodes — device-independent counters); an overrun breaks CI. Real device measurement runs weekly (Friday device day; plan §11.2) and on every release candidate; results are recorded on the cross-release comparison dashboard (plan §13 item 103).

### 3.15 Phase 1 spike measurement protocol

**Purpose:** validate decision K1 or fall back to Godot 4 (gate G1). Duration 1 week.

**Spike content (plan §11.1):** empty Babylon + Capacitor shell; synthetic 3,000 objects + 10 baked Creations + 8 skinned characters; a minimal implementation of chunks + the merge/instance rule; palette material; contact blobs; Svelte HUD draft (200 DOM nodes); a trial of writing saves to the file system.

**Devices:** min iPhone (iPhone XR, iOS 16 or later) · min Android (Android 10, 4 GB, lower-mid chipset) · a 3 GB Android if available · one mid device (for comparison). A build equivalent to store distribution (release mode, debugging tools off), battery >= 50%, not charging, no case, room temperature, screen brightness 50%, no other apps in the background, device rested for 10 min.

**Measurement steps:**

| # | Test | Method | Pass (G1) |
|---|---|---|---|
| P1 | Cold launch | from the native process start timestamp to the "first playable frame" marker; 5 runs after a device reboot, median | <= 5 s |
| P2 | Stable FPS | fixed camera path for 5 min; in-app frame time log to a file | average >= 30 fps, p95 <= 41 ms |
| P3 | Memory ceiling | process memory during P2 (iOS: total including the WebContent process, via Xcode Instruments; Android: app + WebView renderer process via `dumpsys meminfo`) | < 450 MB |
| P4 | 20 min endurance | camera path + scripted edits (30 place/delete per minute) for 20 min | no memory growth (post-warm-up slope <= 1 MB / 10 min); 0 process terminations |
| P5 | Heat | FPS trend throughout P4 | average of the last 5 min >= 27 fps |

**Informational measurements (not gates; they feed architecture decisions and go into the report):**
- Is WebGPU available; FPS difference vs. WebGL2.
- Shader precompile time; first-use hitch.
- Longest garbage collector pause; allocations per frame.
- 150-part bake time in a worker; single chunk re-merge time.
- Context loss -> recovery time (send to background, wait 2 min, return).
- Canvas image readback time (256 px thumbnail, 2048 px photo).
- Tap -> frame latency; tap -> sound latency; FLAC/AAC decode support (`docs/34`).
- 1 MB atomic write time with the file system plugin (`docs/39`).
- Effect of DOM HUD updates on frame time (HUD on/off difference).
- Whether the reduced tier is enough on a 3 GB Android.
- `Intl.Segmenter` and the required `Intl` capabilities (`docs/45`).

**Report format (`docs/adr/0001-engine-spike.md`):** device, OS, WebView version, backend · P1–P5 table (value, threshold, result) · frame time histogram · memory timeline · informational measurements · issues found and proposed architecture adjustments · decision.

**Decision rule:**
- P1–P5 passed on every min device -> the web stack is approved (ADR).
- At most one criterion fell within 15% of its threshold -> **conditional**: a single fix round of at most 3 working days (e.g. merge threshold, render scale), then re-measure.
- Otherwise -> Godot 4 (plan: loss <= 2 weeks; schemas, content and tools stay as they are). In that case §3.10, §3.11 and §3.13 of this document are rewritten; the budgets and scenarios remain valid as is.

## 4. Data

Schemas in `docs/47`.

**Quality profile (`content/config/quality_profiles.json`)**
```json
{
  "id": "quality.profile.low_01",
  "targetFps": 30,
  "maxRenderPixels": 1300000,
  "msaa": 2,
  "shadow": "blob",
  "nearChunkLimit": 4,
  "farChunkTriBudget": 4000,
  "skinnedLimit": 6,
  "farAnimHz": 15,
  "particleLimit": 100,
  "lightBlobLimit": 12,
  "foliageSway": "near",
  "budgets": { "drawCalls": 120, "triangles": 150000, "jsMsPerFrame": 8 }
}
```

**Adaptive quality (`content/config/adaptive_quality.json`):** ladder steps, thresholds (1.15 / 0.75), durations (2 s / 10 s), window (2 s), per-minute change limit (3).

**Device tier table (`content/config/device_tiers.json`):** model pattern -> profile; GPU blocklist -> workaround flags.

**Performance fields in asset metadata:** `cost` (Detail Points), `tris{lod0, lod1, far}`, `castsShadow`, `sway`, `emissive`, `sizeClass` (small/medium/large/building). Generated by the compiler; never written by hand.

**Player state:** `Player.settings.quality` (`auto` | profile ID), `deviceTier` (detection result + version), `lastQualityStep`.

**Runtime diagnostics (`perf.diagnostics()`):** FPS, frame time p95, draw calls, triangles, chunk count per tier, quality step, worker queue lengths, backend (WebGPU/WebGL2). Shown on the support code screen and in the debug menu.

## 5. Failure cases

| Case | Cause | Prevention | Detection | Recovery |
|---|---|---|---|---|
| FPS below target | dense island, heat | budget controller, Detail Points | frame time window | adaptive quality ladder |
| Quality oscillation | bouncing around a threshold | hysteresis, 3-changes-per-minute lock | step history | locked at the low step for the rest of the session |
| Chunk re-merge hitch | large chunk, consecutive edits | worker + 2 ms/frame upload + 300 ms batching | W5 | the old mesh stays visible; index range hiding |
| Worker crashed / unresponsive | memory, bug | timeout (5 s), restart | watchdog timer | the worker restarts; the job is re-queued; after two failures, a sliced fallback path on the main thread |
| Baking failed | corrupt part, memory | input validation | error result | the Creation is drawn unbaked (part by part) + a Detail Points warning; the draft is kept |
| Context/device loss | background, memory | resources can be rebuilt from state | event | rebuild <= 2 s |
| Shader failed to compile | driver bug | common subset, blocklist | compile error | simple fallback shader (no rim light or fog) + diagnostics |
| Unsupported device | no WebGL2, not enough memory | minimum requirements check | launch | clear message; no crash |
| "Pop" on tier transition | missing hysteresis | cross-fade | visual regression video | — |
| A single object exceeds the budget | content error | triangle budget validation (S09) | content build | the build breaks |
| Imported island/Blueprint out of budget | file from another device | budget validation on import (plan §7.5) | validator | reject, or tour read-only with the far representation |
| A save with 1 million objects | corrupt/tampered file | plausibility limit | loader | rejected, no crash (plan §9) |
| Long task on the main thread | unsliced work | lint + CI long task test | performance observer | the work is sliced |
| Heat | long session | battery saver mode | thermal plugin / trend | 30 fps + low values |
| Micro-benchmark picked the wrong profile | background load | model table takes precedence; benchmark median | step history in the first minute | adaptive quality corrects it; the profile is re-evaluated on the next launch |

## 6. Tests and acceptance criteria

- **CI proxy budgets (every build):** headless run of S-100, S-1K, S-5K, W2 -> draw calls, triangles, JS time per frame (with CPU throttling), allocations per frame (target 0 bytes; threshold 1 KB), DOM nodes, long task count. An overrun breaks CI (plan §9).
- **Real device (weekly and on release candidates):** all scenarios in the §3.14 table, across the 6 classes of the device matrix (D1–D6); results go to the dashboard.
- **1.0 DoD (plan §16):** all budgets on the min device; S-5K at 30 fps on the min device; W7 and W8 pass.
- **Spike (G1):** §3.15 P1–P5.
- **Context loss test:** 20 artificial losses -> recovery in <= 2 s every time, with no visual difference.
- **Adaptive quality test:** artificial GPU load is injected -> step down within 2–4 s; step back up within 10–20 s after the load is removed; at most 3 changes per minute.
- **Load test:** median of 5 cold launch runs; first image and playable markers measured separately.
- **Merge/instance boundary test:** 5 and 6 copies of the same asset -> the expected representation; draw call thresholds in W1 and W2.
- **Background test:** 60 s in the background -> frame, tick and audio activity 0.
- **Visual regression:** 20 reference scenes in three profiles; no frame-difference spike in the tier transition video.

## 7. Dependencies

- `docs/38` (memory budgets, caches, memory pressure levels), `docs/46` (layers, workers, event bus, platform interfaces).
- `docs/35` (palette atlas, LOD rules, shadow and lighting rules, triangle budgets S09–S10), `docs/48` (content pipeline: LOD generation, `cost` calculation).
- `docs/08`, `docs/17` (parcel = chunk, terrain), `docs/14`, `docs/15` (baking, moving parts, Detail Points meter).
- `docs/12`, `docs/20`, `docs/21` (character merging, NPC/animal limits), `docs/36` (animation cost).
- `docs/18`, `docs/31` (camera, photo mode shot quality), `docs/34` (audio CPU budget), `docs/39` (save load time).
- `docs/44` (reduced effects), `docs/43` (diagnostic events), `docs/49`, `docs/51` (performance tests, synth-island, meters), `docs/56` (risks).

## 8. New constants (proposal)

All are validated by the Phase 1 spike and the synthetic island benchmarks; until then they are assumptions.

| Constant | Value | Note |
|---|---|---|
| JS per-frame breakdown | §3.1 table (total 8 ms) | the plan gives only the total |
| Worker result apply budget | 2 ms/frame | |
| Draw call breakdown | §3.1 table (total 120) | shadow pass included in the budget |
| LOD1 and far representation triangle budgets | §3.1 table | LOD0 values from the plan |
| Character / animal triangle budget | 3,500 / 1,500 (LOD1: 1,200 / 600) | |
| Baked Creation triangle budget | 12,000 (LOD1 4,000, far 120) | |
| Chunk far mesh budget | 4,000 / 6,000 / 10,000 | 36 chunks x 4,000 = 144k (min budget 150k) |
| Detail Points formula | §3.1 | validated with the economy simulator and `docs/08` |
| Profile values | §3.2 table (render pixels 1.3 / 2.0 / 3.2 MP, etc.) | |
| Micro-benchmark duration | 2 s | |
| Tier thresholds | near >= 35%, mid 8%–35%, far < 8%; hysteresis 15%; transition 200 ms | |
| Budget controller threshold | 90% of the budget | |
| Merge/instance threshold | 6 copies in a chunk | the spike tries the 4–10 range |
| Re-merge | <= 40 ms (worker), 300 ms batching | |
| Transparent surface budget | 600 triangles per chunk | |
| Shader variant limit | 16 | |
| Bake times | 150 / 600 / 1,500 ms (40 / 150 / 300 parts) | |
| LOD screen thresholds | 96 px, 16 px | |
| Bone limit | 32; 4 per vertex (Low 2) | |
| Simultaneous moving parts | 40 / 80 / 120 | |
| Adaptive quality | window 2 s, lower at 1.15 (2 s), raise at 0.75 (10 s), 3 changes per minute | |
| Quality ladder | 8 steps (§3.9) | |
| Load step budgets | §3.12 (initial bundle <= 1.5 MB) | plan: 5 s total, first image 1.5 s |
| Lazy module load | <= 300 ms | |
| Context loss recovery | <= 2 s | |
| Long task limit | 12 ms | |
| Hitch criterion | frames longer than 50 ms <= 2/min | |
| Heat criterion | last 5 min >= 85% of the first 5 min | |
| Spike conditional pass | a single criterion, within 15%, 3 working days | |
| 3 GB tier object target | 3,000 | the plan only says "reduced profile" |
