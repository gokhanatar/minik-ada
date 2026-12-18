# 31 — Photo Mode

> Scope: **1.0** = all photo mode features (free camera, UI hiding, time/light, pose/emote, filter, frame, title selection, watermark, 4 output ratios, tilt-shift), offscreen high-resolution rendering, in-game album, photo quests, photos while visiting. **1.1** = 6–10 s automatic orbit clip. **1.2** = multi-frame page with Scene mode (within the scope of docs/14; only the output pipeline is covered here). **Online (1.5+)** = photo mode itself does not change; only the places the output can go are extended (docs/30, docs/28).

---

## 1. Purpose and principles

1. **The island is photogenic by itself; photo mode reduces that to a single tap.** A 5-year-old who presses the shutter with the default settings gets a shareable shot.
2. **Preview = output.** The framing, filter and frame on screen are identical to the output; only resolution and anti-aliasing increase.
3. **Output is device-independent.** Even though the screen is locked to portrait, 16:9 output is possible; output resolution does not depend on screen resolution (offscreen rendering).
4. **It does not change game rules.** Photo mode reads state; it does not write it. The only things it writes: the album record, photo quest progress, the Island Diary page (1.1).
5. **It stays within budget.** Quality goes up at capture time, but peak memory is budgeted; if it is not enough, the output tier drops silently, with no crash.
6. **Usable without text.** Every setting is illustrated; sliders have button equivalents.
7. **It produces no free text.** Titles and captions are selected, not typed (docs/32).

---

## 2. Decisions

| Decision | Consequence in this document |
|---|---|
| K2 | Phone locked to portrait; output ratios 9:16, 1:1, 4:5, 16:9. The photo mode preview is masked to the selected ratio. |
| K1 | Babylon.js; offscreen render target + tiled rendering. The WebGPU and WebGL2 paths produce the same result. |
| K15 | Capturing is not "waiting"; a 1–4 s "card printing" animation covers the real processing time; it cannot be skipped, but no counter is shown. |
| K16 | In photo mode, day phase and weather can be chosen freely (even if the Sky Dial is not unlocked). The choice applies only while in photo mode. |
| K18, K19 | All controls have original icons; filter and frame choices are small live previews. |
| Plan §3.13 | Free camera (orbit, height, FOV), hide UI, time/light, pose/emote, filter, frame, title + caption, watermark on/off, output ratio; cheap tilt-shift, no real DoF. |
| Plan §6 | No bloom (min device); post: vignette + optional tilt-shift + LUT. |
| Plan §12 | Free sliders for weather/light only in photo mode. |
| Plan §13 item 64 | Offscreen high-resolution rendering for the share card (MVP). |
| Plan §3.3 | The Photo Studio building (1.2; docs/10 §3.2) unlocks **variety** of poses, filters and frames; photo mode itself is not locked (in the spirit of K20). |

---

## 3. Rules and flows

### 3.1 Entry, exit, state machine

Entry: the camera button in the HUD corner (unlocked by the guided first photo around minutes 20–30, docs/61). Also: creation context ring -> "fotoğrafını çek" ("take its photo"), the visit HUD, the Workshop editor (creation portrait).

```
OFF -> ENTER (0.3 s transition; HUD slides away, framing mask comes down)
ENTER -> FRAMING
FRAMING <-> PANEL(camera | light | character | look | output)
FRAMING -> UI_HIDDEN -> FRAMING            (tap empty space: hide / bring back)
FRAMING -> CAPTURING -> REVIEW
REVIEW -> FRAMING                           (retake)
REVIEW -> ALBUM_SAVED -> (Share: docs/30 | Make card | Add to Diary | Continue)
any -> EXIT -> OFF                          (back button; camera eases back to its game position)
```

Rules:

1. On entry, the game camera state is stored; on exit, it is restored exactly.
2. Placement and selection gestures are disabled in photo mode; tapping an object makes it the **focus target**.
3. By default the world is **alive** (leaves, water and residents move). The "Dondur" ("Freeze") button stops all animation clocks; the camera can roam freely in a frozen frame.
4. If the app goes to the background, photo mode state is discarded (it is not persistent); frames already written to the album are safe.
5. Photo mode settings (last filter, ratio, watermark) are stored in player settings; the camera position is not.

### 3.2 Camera

| Parameter | Game camera (docs/18) | Photo mode |
|---|---|---|
| FOV | 25° fixed | 15°–50°, 1° step (default 25°) |
| Pitch | 15°–80° | 5°–88° |
| Distance to target | 3 m – "whole island + 15%" | 1.2 m – "whole island + 40%" |
| Roll (horizon tilt) | none | -15°..+15°, 1° step; snaps at 0° |
| Target point | inside the island bounding box | island bounding box + 4 m (for looking at the island from the shore) |
| Lower limit | terrain + 0.5 m | terrain + 0.3 m; cannot go below the water surface |
| Target height | terrain | 0–20 m slider (for the tops of tall towers) |

Gestures are the same as for the game camera (one-finger pan, pinch zoom, twist yaw, two-finger vertical pitch). In addition, the **Camera panel**: FOV slider (wide/narrow angle pictogram), height, horizon tilt, and a "düzelt" ("straighten") button. Every slider has plus/minus buttons on either side (64 dp, one finger).

**Framing presets** (one tap; the camera eases over in 0.4 s):

| ID | What it does |
|---|---|
| `photo.preset.island_overview_01` | whole island, pitch 45°, yaw 45° |
| `photo.preset.character_close_01` | character chest shot, FOV 35° |
| `photo.preset.orbit_focus_01` | fit the selected object/creation bounding box, pitch 30° |
| `photo.preset.low_angle_01` | character eye level, pitch 8°, FOV 40° |
| `photo.preset.top_down_01` | pitch 88°, map view |
| `photo.preset.zone_fit_01` | fit the bounding box of the labeled zone |

**Occluder fading:** the game camera's "fade the object in the way" behavior is **off** in photo mode (a semi-transparent tree is not wanted in the output). If the camera enters an object, the near clip plane is 0.1 m; because interior faces are culled during baking (plan §4.9), the view inside an object may be empty — so the camera is pushed 0.2 m outside collision boxes.

**Guides:** rule-of-thirds grid (on/off), framing mask (outside the selected ratio is darkened by 60%), safe-area guide (docs/30 §3.3 rule 4). Guides do not appear in the output.

### 3.3 Light, time, weather

| Control | Range | Note |
|---|---|---|
| Day phase | sunrise, day, sunset, night: 4 large buttons | textless quick selection |
| Fine adjustment | 0–1439 (not the minute equivalent of the 40-min cycle; position within the day, 1,440 steps) | slider; sun direction and LUT are interpolated between phases |
| Sun direction (yaw) | 0–359°, 15° step | to rotate the shadow direction relative to the framing; photo mode only |
| Weather | clear, partly cloudy, foggy, rainy, snowy (if the theme allows) | presets; no free particle settings |
| Island lights | auto / on / off | lanterns can be lit even when it is not night |

Choices are not written to game state; on exit the game's own phase returns. For night shots the light-emitting object budget is the same as in the game (docs/37); the budget is not raised at capture time (preview = output principle).

### 3.4 Character, residents, animals

| Control | Rule |
|---|---|
| Show/hide character | shown by default |
| Position | in photo mode, tap the ground -> the character walks there (if there is a path) or "put here" (teleports while frozen) |
| Facing | look at camera / free (15° step) |
| Pose | list of standing poses; once selected, the character holds the pose |
| Emote | short motion; the shutter can fire automatically at the emote's "peak frame" ("best moment" toggle) |
| Facial expression | 8 expressions (docs/36 §3.7: neutral, happy, focused, surprised, sleepy, thinking, effort, tasty) |
| Animals | "come to me" / "stay where you are" / "hide" |
| Residents | "look at the camera" / "carry on" / "hide" |
| Interaction point | if photo mode is entered while the character is using an object (sitting, reading, swinging), that activity continues |

Starter set (no building required): 6 poses, 4 emotes, 8 expressions. Affinities (1.0) and Photo Studio levels (1.2; docs/10 §3.2) unlock new pose/emote **variety** (docs/10, docs/12). When visiting, only the visitor's own character can be posed; "look at the camera / hide" can be used for the host's residents and character.

### 3.5 Hiding the UI

- A single tap on empty space: all panels and everything except the framing mask are hidden; the shutter remains as a small ring at 30% opacity.
- Another tap: brings it back.
- Capturing with the volume button (hardware key) is not supported (platform restrictions; inconsistent).
- Gestures keep working while the UI is hidden.

### 3.6 Filters

Filter = 16x16x16 color lookup table (LUT strip, 256x16 px) + optional texture overlay + vignette preset. Data-defined (`content/photo/filters/*.json`).

| ID | Look | Unlock |
|---|---|---|
| `photo.filter.none_01` | no filter | starter |
| `photo.filter.warm_01` | warm, slightly orange | starter |
| `photo.filter.cool_01` | cool, slightly blue | starter |
| `photo.filter.pastel_01` | low saturation, light tones | starter |
| `photo.filter.toy_01` | high saturation + strong tilt-shift preset | Photo Studio L1 (1.2) |
| `photo.filter.vintage_01` | faded, yellowish | Photo Studio L2 (1.2) |
| `photo.filter.mono_01` | black and white | Photo Studio L2 (1.2) |
| `photo.filter.sepia_01` | sepia | Photo Studio L3 (1.2) |
| `photo.filter.paper_01` | paper texture overlay | Photo Studio L3 (1.2) |
| `photo.filter.night_glow_01` | contrast for night + hue shift on light sources | Observatory L2 |

The Photo Studio is not among the 16 buildings in 1.0 (1.2; docs/10 §3.2); 1.0 has 5 filters (4 starter + `night_glow_01`), and the Photo Studio filters arrive with the building in 1.2.

Rules: filter strength 0–100 (steps of 10); the LUT is linearly blended with the original frame. Filters are applied **on top of** the day-phase LUT. Seasonal/event filters come with the content pack; a missed event's filter stays available in the Memento Shop.

### 3.7 Sense of depth: tilt-shift and vignette

| Parameter | Range | Default |
|---|---|---|
| Tilt-shift | off / on | off (on in the `toy_01` filter) |
| Focus band center | 10%–90% of frame height | screen y position of the focus target |
| Focus band width | 15%–60% | 30% |
| Blur strength | 0–100 | 50 (radius 1.2% of the output's short edge) |
| Vignette | 0–100 | 20 |

Tilt-shift is a screen-space, two-pass separable blur that depends on vertical position; no depth buffer is used (no real DoF). The focus band is adjusted with a semi-transparent strip dragged up/down in the frame with a finger. The blur radius is **proportional to the output resolution**; the preview and output look the same.

### 3.8 Frame, title, caption

**Frames** are data-defined overlays (`content/photo/frames/*.json`): instant-print card, stamp edge, postcard, film strip, torn paper, seasonal frames. Starter: 3 frames; collection pages (1.0) and the Photo Studio (1.2) unlock new ones. A frame shrinks the framing; the preview shows this.

**Titles and captions are selected, not typed:**

| Source | Example | Rule |
|---|---|---|
| Island name | "{islandName}" | text if `nameStatus` allows, otherwise the emblem |
| Creation name | name of the focused creation | same |
| Preset phrases | "Ben yaptım" ("I made it"), "Minik köşem" ("My little corner"), "Bugün adamda" ("Today on my island"), "Gün batımı" ("Sunset") (24 phrases, ICU keys) | translated into every language |
| Word picker | adjective + noun | docs/32 §3.4 |
| Emblem | textless | always available |
| Empty | no title | default |

There is **no** free-form title via the keyboard (plan §3.12 limits free-text surfaces to three; docs/32 §3.1). The title is printed into the slot defined by the frame; if there is no frame, the bottom-band template is used (the docs/30 card layer).

### 3.9 Watermark

- In the bottom-right corner, the game mark + the text "Minik Ada"; width 9% of the short edge; 85% opacity.
- On/off: in the Output panel. On by default. Turning it off is free and has no cost (the player's work belongs to the player).
- The watermark contains no link, QR code or store address (1.0).
- On a photo taken while visiting, the watermark cannot be turned off and the host's emblem is added next to it (reduces passing off someone else's island as one's own).

### 3.10 Output ratios and resolution

| Tier | 9:16 | 1:1 | 4:5 | 16:9 | For |
|---|---|---|---|---|---|
| Standard | 1080x1920 | 1080x1080 | 1080x1350 | 1920x1080 | all devices |
| High | 1440x2560 | 1440x1440 | 1440x1800 | 2560x1440 | min device tier |
| High | 2160x3840 | 2160x2160 | 2160x2700 | 3840x2160 | mid and flagship tiers |

- Default tier: Standard. "High" is selected in the Output panel with a large/small square pictogram.
- Share cards (docs/30) are always produced at the Standard tier (target apps recompress anyway); High is only for the album/gallery.
- Format: JPEG, quality 0.92, sRGB. No alpha channel. A creation portrait with the "transparent background" option is PNG (1:1, Standard only).
- No metadata is written (docs/30 §3.2 rule 6).

### 3.11 In-game album

| Rule | Value |
|---|---|
| Location | app data directory `media/album/` (**not included** in the OS backup, docs/41 §3.8) |
| Capacity | 200 frames or 300 MB, whichever fills first |
| When full | new captures are not blocked; after capture a "make space" screen: the player **chooses** what to delete. No automatic deletion. |
| Thumbnail | 256 px, separate file |
| Frame metadata | `PhotoMeta` (see §4); kept in the save file, not in the image file |
| Deletion | goes to the Recycle Bin (7 days, plan §4.10) |
| Island Diary (1.1) | "Add to Diary" -> the frame is downscaled to 540 px and copied into the diary directory (docs/63); diary copies are included in the iOS backup and carried via the export file on Android (docs/41 §3.8) |
| Leaving the app | gallery/share -> parent gate (docs/30) |

### 3.12 Offscreen high-resolution render pipeline

Goal: anti-aliased output up to 3840 px, independent of screen resolution and aspect ratio, with budgeted memory.

**Steps**

| # | Step | Details |
|---|---|---|
| 1 | Freeze | All animation clocks, particle systems and the shader time variable (leaves, water) are pinned to a single instant `t`. Not even one pixel may move between tiles. |
| 2 | Capability query | `MAX_TEXTURE_SIZE`, multisampling support and sample count, available-memory estimate (device tier + last memory-pressure event). Tile size and tier are chosen accordingly. |
| 3 | Raise quality | All chunks in the view volume are forced to LOD0; distant impostors are disabled; pending chunk bakes are awaited (timeout 3 s; if exceeded, continue with the LOD at hand). The shadow map is fitted to the view volume and generated once: min 2048, mid/flagship 4096. The shadow map is **not regenerated** between tiles. |
| 4 | Tile plan | Target `W x H`, tile edge `T` (min device 1024, others 2048), padding `P = 32` px. Tile count `ceil(W/T) x ceil(H/T)`. |
| 5 | Tile render | For each tile, the camera's projection matrix is shifted to the sub-frustum (off-center projection); camera position and orientation do not change (so the sorting of transparent objects stays the same across all tiles). Target: a render target with edge `(T + 2P)`, 4x multisampling. Without multisampling, the tile is drawn at 2x size and downsampled. |
| 6 | Per-pixel post | Day-phase LUT + filter LUT are applied within the tile (position-independent). |
| 7 | Full-frame post | Vignette and tilt-shift depend on **full-frame coordinates**: the shader is given the tile's offset and scale within the full frame. The blur kernel samples from within the padding `P`, so no seam appears at tile borders. `P` may not be smaller than the maximum blur radius (check: if radius > P, the radius is clamped to P). |
| 8 | Readback | The tile is read into a single reused buffer (no per-frame allocation), the padding is cropped, it is flipped vertically and written to the target canvas. |
| 9 | Compositing | 2D canvas: photo + frame + title (browser text engine; docs/45 font stack) + emblem + watermark. Overlays are drawn as vectors/scaled at the target resolution (not upscaled bitmaps). |
| 10 | Encoding | In a worker thread if `OffscreenCanvas` is supported there, otherwise on the main thread; JPEG 0.92. |
| 11 | Write | Temporary file -> album directory (atomic rename) + 256 px thumbnail + `PhotoMeta` command. |
| 12 | Restore | Quality settings, LOD, shadows and clocks are restored. Runs in a `finally` block, so it runs even on error. |

**Budget**

| Item | Min device | Mid | Flagship |
|---|---|---|---|
| Tile edge | 1024 | 2048 | 2048 |
| Extra peak memory | <= 80 MB | <= 160 MB | <= 220 MB |
| Standard 9:16 time | <= 2.5 s | <= 1.5 s | <= 1 s |
| High 9:16 time | <= 5 s | <= 4 s | <= 2.5 s |
| Tile count (High 9:16) | 2x3 = 6 (1440x2560) | 2x2 = 4 | 2x2 = 4 |

Memory preparation before capture: the LRU queues of the thumbnail and bake caches are shortened; chunk meshes outside the view volume are released (lazily reloaded after capture).

**Fallback ladder** (each step is silent; the player only sees the result):

```
High + 4x multisampling
 -> High, no 2x supersampling (anti-aliasing: a single FXAA-like pass)
 -> Standard + 4x multisampling
 -> Standard, single tile, from the screen buffer
 -> capture failed: "didn't work" chime, diagnostics log
```

Reasons to step down: memory-pressure event, render target could not be created, context loss, time budget exceeded by 2x.

**Correctness rules**

- No tile seams: a small frame drawn in a single pass is compared with a tiled rendering of the same scene at the same resolution; in at least 99.9% of pixels the channel difference is <= 1/255.
- Preview = output: the color difference between 9 sample points in the preview and the same points in the output is <= 4/255 (excluding anti-aliasing differences).
- The output size is exactly the pixel values in the table.

### 3.13 Photo quests

Condition language (docs/27 §3.6): `{ "type": "photo_take", "subjectTag": "bench", "count": 1, "when": { "timeOfDay": "sunset" } }`.

For an object to count as "in frame":

1. its bounding box center is inside the view volume,
2. its screen projection covers at least 2% of the framed area,
3. a ray from its center to the camera does not hit another solid object's collision box (coarse occlusion test).

For the character, "in frame" = the head bounds are in the view volume. Quest progress is calculated at capture time and written into `PhotoMeta.tags`. The photo quest of the weekly creative theme (docs/28) uses the same condition language; there is no submission. Photo Liveliness Points (CP) novelty key (docs/24 §3.2 rule 8): at Island Level (AS) 21 and above, keyed by `photo.record` `taskKey` (weekly theme / quest content index) if present, otherwise by the dominant subject tag in the frame (most frequent; on a tie, the first in lexical order); a key that has already earned CP gives 4 CP, a new key gives 30 CP. Photo mode sends `taskKey` if it knows the active theme/quest, and omits it otherwise.

### 3.14 Creation portrait (Workshop)

The "portre" ("portrait") button in the editor: neutral background (palette cream), three-point lighting preset, `orbit_focus` framing, 1:1. Output: Island Notebook portfolio thumbnail + `share.card.creation_made_01` input. The transparent background option exists only here.

### 3.15 Orbit clip (1.1 target)

- 6, 8 or 10 s; camera path templates: full orbit, half orbit + approach, rising pull-back, character follow.
- Resolution 1080x1920 or 1080x1080, 30 frames/s.
- Recording path: native plugin (encoding from an offscreen surface); fallback: WebView `MediaRecorder`; if neither works, the feature is hidden (plan §12).
- The world is alive (not frozen); filter and vignette are applied; tilt-shift is off (frame rate).
- The output lands in the album as a video; sharing goes through the same gate (docs/30).
- Risk and decision gate in plan §14; 1.0 code only recognizes the `clip` value of the `PhotoOutput` type.

### 3.16 Photo mode in the online era (1.5+)

Photo mode itself does not change. Only the output's destinations change:

| Destination | Release | Rule |
|---|---|---|
| Photo on a friend's island | 1.5 | visit rules (docs/29 §3.3); watermark + host emblem mandatory |
| Challenge submission | 1.6 | only for a verified `adult` profile; the frame goes through pre-moderation (docs/33) |
| Cloud album | none | not planned; photos stay on the device |

---

## 4. Data

```json
{
  "PhotoSettings": {
    "ratio": "9:16",
    "tier": "standard",
    "filterId": "photo.filter.warm_01",
    "filterStrength": 70,
    "tiltShift": { "on": false, "center": 55, "width": 30, "strength": 50 },
    "vignette": 20,
    "frameId": null,
    "watermark": true,
    "grid": false,
    "bestMoment": true
  },
  "PhotoMeta": {
    "photoId": "ph_0042",
    "file": "media/album/ph_0042.jpg",
    "thumb": "media/album/ph_0042.t.jpg",
    "w": 1080, "h": 1920,
    "source": "island | visit | atelier",
    "camera": { "target": [412, 0, 388], "yaw": 45, "pitch": 32, "roll": 0, "dist": 190, "fov": 25 },
    "light": { "dayPos": 1080, "sunYaw": 210, "weather": "clear", "lights": "auto" },
    "filterId": "photo.filter.warm_01",
    "frameId": null,
    "title": { "kind": "preset", "key": "photo.title.made_by_me" },
    "tags": ["bench", "lamp", "character"],
    "as": 9,
    "inJournal": false
  },
  "FilterDef": {
    "id": "photo.filter.toy_01",
    "ver": 1,
    "lut": "luts/toy_01.png",
    "overlay": null,
    "defaults": { "vignette": 30, "tiltShift": { "on": true, "width": 25, "strength": 70 } },
    "unlock": { "type": "building", "building": "bld.art.photo_studio", "level": 1 },
    "nameKey": "photo.filter.toy_01.name"
  },
  "FrameDef": {
    "id": "photo.frame.instant_01",
    "ver": 1,
    "inset": { "top": 6, "right": 6, "bottom": 20, "left": 6 },
    "titleSlot": { "anchor": "bottom", "maxLines": 1 },
    "paletteIndex": 0,
    "unlock": { "type": "always" }
  }
}
```

- `PhotoMeta.camera` positions are sub-unit integers (K8); distance is in units of 1/16 cell.
- `PhotoMeta` does not store the device clock; ordering uses the `photoId` counter.
- `title.kind`: `none | island_name | creation_name | preset | picker | emblem`.
- Schemas: docs/47.

---

## 5. Failure cases

| Case | Cause | Prevention | Detection | Recovery |
|---|---|---|---|---|
| Render target could not be created | memory, driver limit | capability query, tile size selection | creation error | fallback ladder |
| Context loss (during capture) | the OS reclaimed memory | flush caches before capture | context-loss event | capture cancelled; when the context returns, retries once with Standard single tile |
| Tile seam | post coordinates computed per tile | full-frame coordinate rule, padding | seam test (CI) | — (treated as a build failure) |
| Movement between tiles | clocks not frozen | step 1 | seam test on an animated scene | — |
| Storage full | no space on the device | space check before writing | write error | frame is kept in memory, "make space" option on the REVIEW screen; game save space is **never** sacrificed for the album |
| Album quota reached | 200 frames / 300 MB | counter indicator | quota check | "make space" screen after capture |
| Encoding failed | canvas size limit (maximum canvas area in some WebViews) | maximum canvas area check in the capability query | encoding error | one tier lower |
| Output is black/empty | readback format mismatch | a 1-tile self-test at startup (on first photo mode entry, invisible) | self-test average | falls back to the screen-buffer path; diagnostics log |
| Title overflow | long name | 24 graphemes + shrinking | layout scan | switch to emblem layout |
| Missing filter/frame asset | corrupt pack | content validator | load error | continue without filter/frame |
| Camera stuck in photo mode | tight space + push-out | clamp target and distance | per-frame check | "straighten" button; if not resolved within 1 s, return to a preset |
| Capture time exceeded the budget | very dense island | per-tile time measurement | exceeded by 2x | fallback ladder; later captures start one tier lower (for the rest of the session) |
| App went to the background during capture | user | — | lifecycle event | capture cancelled; the temporary file is deleted on launch |

---

## 6. Tests and acceptance criteria

**Unit**

- Tile planner: for every ratio x tier, the tile rectangles cover the target exactly without overlapping.
- Off-center projection: the union of the tile frustums = the full frustum (8-corner test).
- Photo quest visibility rule: expected tag set on synthetic scenes.
- Title source selection: expected result (text / emblem) for every combination of `nameStatus` and Kid Mode.

**Visual regression (Playwright + headless rendering)**

- Seam test: 6 scenes (day, night, tilt-shift on, vignette 100, with particles, with transparent objects) x 2 tile sizes.
- Preview = output test: 10 setting combinations.
- Golden images for 10 filters x 4 day phases.
- Frame + title layout: 5 language packs (Turkish, pseudo-long, pseudo-rtl, pseudo-cjk, empty) x 4 ratios.

**Performance (device matrix)**

- High 9:16 capture on a synthetic island with 5,000 objects: time and peak memory within the §3.12 budget.
- 20 consecutive captures: memory grows by no more than +10 MB relative to the start (no leak).
- Memory-pressure injection during capture: no crash, the fallback ladder works.

**Contract (`PHO-Cxx`)**

| ID | Criterion |
|---|---|
| PHO-C01 | Player state hash is equal between photo mode entry and exit (excluding album/quest/diary records) |
| PHO-C02 | No metadata chunk in the output file |
| PHO-C03 | Output pixel size matches the table exactly |
| PHO-C04 | Quality settings are restored even if capture fails |
| PHO-C05 | A frame from a visit source has the watermark and the host emblem |

**Acceptance criteria (1.0)**

1. In the textless build, at least 4 of 5 children aged 4–6 take a photo without help and find it in the album.
2. Standard capture success rate is 100% on all device tiers (beta measurement; from the diagnostics log).
3. On the min device, High capture <= 5 s, extra memory <= 80 MB.
4. Seam and preview = output tests are green.
5. The first-60-minutes bot takes the guided first photo and produces the `share.card.creation_made_01` card.
6. 0 network requests from photo mode.

---

## 7. Dependencies

| Document | Relationship |
|---|---|
| docs/18 | game camera, gestures, smoothing; photo mode uses the same controller with different limits |
| docs/30 | share gate, card templates, metadata stripping |
| docs/32 | title sources, emblem, word picker |
| docs/35 | LUTs, palette, post effects, frame style |
| docs/36 | poses, emotes, facial expressions |
| docs/37, docs/38 | device tiers, LOD, shadows, memory budget, memory-pressure events |
| docs/10, docs/12 | Photo Studio unlocks, pose/emote sources |
| docs/27, docs/28 | photo quest condition language, weekly theme |
| docs/29 | photo rules while visiting |
| docs/41 | backup coverage of the album and diary directories |
| docs/63 | Island Diary |
| docs/43 | `photo_*` events |
| docs/47 | `PhotoMeta`, `FilterDef`, `FrameDef` schemas |

---

## 8. New constants (proposal)

| Constant | Value | Note |
|---|---|---|
| Photo mode FOV range | 15°–50° | visual sign-off on device |
| Photo mode pitch range | 5°–88° | — |
| Photo mode distance | 1.2 m – "whole island + 40%" | — |
| Horizon tilt | -15°..+15° | — |
| Framing presets | 6 | — |
| Starter poses / emotes / expressions | 6 / 4 / 8 | expressions per docs/36 §3.7; poses/emotes to be reconciled with docs/12 |
| Number of filters | 1.0: 5 (4 starter + Observatory); 1.2: +5 (Photo Studio) | Photo Studio is 1.2 (docs/10 §3.2) |
| Starter frames | 3 | — |
| Preset title phrases | 24 | keeps the translation load small |
| Tilt-shift default radius | 1.2% of the short edge | — |
| Vignette default | 20 | — |
| Watermark width / opacity | 9% of the short edge / 85% | — |
| Output tiers | Standard 1080 short edge; High 1440 (min) / 2160 (mid, flagship) | validated with the G1 spike and the device matrix |
| JPEG quality | 0.92 | — |
| Tile edge / padding | 1024 (min), 2048 (others) / 32 px | validated with the G1 spike |
| Multisampling | 4x | — |
| Shadow map (capture) | 2048 (min), 4096 (others) | — |
| Bake wait timeout | 3 s | — |
| Extra peak memory | 80 / 160 / 220 MB | to be reconciled with docs/38 |
| Capture time budget | table §3.12 | validated with the device matrix |
| Album capacity | 200 frames or 300 MB | — |
| Diary copy | 540 px | to be reconciled with docs/63 |
| Photo quest "in frame" threshold | 2% of the frame | tuned through playtests |
| Orbit clip (1.1) | 6 / 8 / 10 s, 1080p, 30 frames/s | plan §3.13 |
