# 18 — Camera

> Scope: **1.0** — island, editor, photo, overview and local visit modes; smoothing, bounds, occluder fading, single-finger/button alternatives, tablet landscape. **1.1** — camera path templates for the automatic orbit clip (docs/31). **1.5+** — the same visit mode for online visits (only the data source changes). **2.0** — multi-island / world map camera, overview with distant chunk streaming for a 96x96 island.

---

## 1. Goal and principles

The camera is the window through which the player looks at their "tiny world". Its quality defines how the whole game feels.

| # | Principle | Consequence |
|---|---|---|
| 1 | Miniature feel | Perspective but a narrow field of view (25°): close to isometric, yet depth and orbiting still feel natural |
| 2 | Glued to the finger | When panning, the touched ground point stays under the finger; when pinching, the point between the two fingers stays fixed |
| 3 | Never lost | The target is clamped to the island bounds; distance and pitch are limited; it cannot go underground; a single button resets it |
| 4 | Never stuck | The camera does not bump into occluders and stop; the occluder fades instead |
| 5 | No jitter | A single smoothing layer, an upper bound on the time step, input sampled once per frame |
| 6 | No game rules | The camera lives in the `render` layer; it does not write to state and does not enter the undo stack (plan §7.2) |
| 7 | Usable by everyone | Every two-finger gesture has a button equivalent (docs/19); "reduced motion" turns off inertia and fly-to animations |
| 8 | Respects the budget | Camera movement allocates nothing per frame; culling is refreshed only when the camera changes meaningfully |

---

## 2. Decisions

| Decision | Counterpart in the camera |
|---|---|
| K2 | Locked to portrait on phones; portrait + landscape on tablets. The vertical field of view is fixed; the horizontal field of view derives from the aspect ratio |
| K7 | Camera collision is not physics: only a terrain height query |
| K8 | The camera is **not in integer space**; it uses floating point on the render side. Its only point of contact with the world is a ray-plane intersection; the result snaps to integers as it enters docs/15 snapping |
| K14, K18 | Compass, overview and zoom buttons are text-free icons; a lost child gets back home with a single tap |
| K16 | Day/night lighting does not affect the camera; only photo mode has a time-of-day choice (docs/31) |
| Plan §5.1 | FOV 25°, default pitch 40°, yaw 45°; distance 3 m .. "whole island + 15%"; pitch 15°..80°; target within the island bounding box; camera height >= terrain + 0.5 m; critically damped spring (position 0.12 s, zoom 0.10 s); inertia; gesture mapping; occluder fading |
| Plan §3.13 | Photo mode: free camera (orbit, height, FOV), cheap tilt-shift |
| Plan §7.7 | Representation tiers (near / mid / far) depend on camera distance |

---

## 3. Rules and flows

### 3.1 Camera model

An orbit camera. Its state is six numbers:

```
CameraPose = { target: (tx, ty, tz) meters,  // the point looked at
               yaw:  degrees,                // around Y; 0 = looking from north to south
               tilt: degrees,                // elevation angle from the horizontal; 90 = straight down
               dist: meters }                // distance to the target

position = target + dist x ( cos(tilt) x sin(yaw),  sin(tilt),  cos(tilt) x cos(yaw) )
view = target - position ;  up = (0, 1, 0)
```

Every quantity has two values: **desired** (written by input and mode transitions; bounds are applied here) and **current** (used by the renderer; it approaches the desired value with smoothing).

Because `tilt` is at most 89°, the `up` vector is never parallel to the view direction (no gimbal lock).

### 3.2 Parameters

| Parameter | Island mode | Source |
|---|---|---|
| Vertical field of view (FOV) | 25° fixed | plan |
| Default pose | yaw 45°, tilt 40°, dist 18 m, target = character | plan (yaw, tilt); dist proposed |
| Minimum distance `D_MIN` | 3 m | plan |
| Maximum distance `D_MAX` | §3.3 formula | plan ("whole island + 15%") |
| Pitch range | 15° .. 80° | plan |
| Yaw | free, wraps 0..360 | plan |
| Target bounds | bounding box of the open parcels + 2 m margin | plan + margin proposed |
| Minimum camera height | terrain under the camera + 0.5 m | plan |
| Near plane | `max(0.3, dist x 0.05)` m | proposed |
| Far plane | `dist + 2 x R_ada + 20` m | proposed |
| Position smoothing time | 0.12 s | plan |
| Zoom smoothing time | 0.10 s | plan |
| Yaw / pitch smoothing time | 0.10 s | proposed |
| Smoothing while the finger is down | half of the above (0.06 / 0.05) | proposed; tuned at G3 |
| Inertia time constant | 0.30 s | proposed |

### 3.3 Bounds

**Maximum distance ("whole island + 15%"):**

```
R_ada   = circumscribed sphere radius of the open parcels' bounding box (including the tallest object)
fovV    = 25 degrees
fovH    = 2 x atan( tan(fovV / 2) x width / height )        // relative to the visible viewport (§3.6)
D_MAX   = 1.15 x R_ada / sin( min(fovV, fovH) / 2 )
```

Example (a rough sanity check of the proposed values): 16x16 starting island, R about 12 m, 9:19.5 portrait phone -> fovH about 11.7° -> `D_MAX` about 135 m. 48x48 island, R about 35 m -> `D_MAX` about 395 m. Distances are large because of the narrow field of view; this is expected, and the far plane is computed accordingly.

`D_MAX` grows as parcels are unlocked; the transition to the new value is smoothed over 0.45 s (the camera does not jump).

**Target clamping:** `target.xz` is kept inside the axis-aligned bounding box of the open parcels + 2 m. `target.y` is the terrain height under the target point (bilinear interpolation, smoothed); if an object is focused, it is the center of the object's `visualBounds`.

**Rubber band:** while the finger is down, the target may exceed the bounds by at most 1.5 m; the overshoot is damped by a factor of 0.3 (`shown = bound + 0.3 x overshoot`). When the finger lifts, it springs back inside the bounds. In "reduced motion" there is no rubber band; the target stops at the bound.

**Ground guard:** every frame checks `position.y >= terrain(position.xz) + 0.5 m`. If it fails, **pitch is increased** (the camera rises) and distance is unchanged. This way, a camera passing behind a hill at a low pitch does not go into the ground but looks over the hill. The pitch correction is applied to the current value, not the desired one, and released once the condition clears.

**Pitch-distance coupling:** none (the player controls both independently). The only exception: while `dist > 0.6 x D_MAX`, the pitch minimum rises linearly from 15° to 25° (seen from far away at a low angle, the island becomes a thin line on the horizon, and far-plane cost goes up).

**Non-finite value guard:** at the end of every frame, the pose's six numbers are checked with `Number.isFinite`; if any is invalid, the pose is reset to the default and logged to the diagnostics log.

### 3.4 Smoothing equations

Critically damped spring, closed-form step (frame-rate independent, stable):

```
smooth(x, v, target, T, dt):
    w     = 2 / T
    e     = exp(-w x dt)
    diff  = x - target
    g     = (v + w x diff) x dt
    v'    = (v - w x g) x e
    x'    = target + (diff + g) x e
    return (x', v')
```

| Quantity | Smoothed | T |
|---|---|---|
| Target (x, y, z) | per component | 0.12 s |
| Distance | on `ln(dist)` (zoom perception is logarithmic; same feel near and far) | 0.10 s |
| Yaw | along the shortest arc: `diff = ((yaw - target + 540) mod 360) - 180` | 0.10 s |
| Pitch | directly | 0.10 s |

Rules:
- The `dt` cap is 1/20 s; a longer frame (a hitch, returning from background) is processed as a single 1/20 step, so the pose does not jump.
- Once `|x - target|` and `|v|` drop below a threshold (position 1 mm, angle 0.01°), the value is set to the target and the velocity is zeroed; the camera counts as "at rest" (§3.10).
- While the finger is down, T is halved (a direct-grip feel); when the finger lifts, it returns to the full value.

**Inertia (on release):**

```
at release, v0 = least-squares velocity from the last 80 ms of pointer samples (world m/s or degrees/s)
if |v0| < threshold (0.15 m/s; 8 degrees/s), no inertia
target(t) = target0 + v0 x TA x (1 - exp(-t / TA)),   TA = 0.30 s
ends when |v(t)| < 0.05 m/s
```

- Inertia exists only for panning and yaw; not for zoom or pitch (too much drift causes dizziness).
- Any touch on the screen during inertia stops it immediately.
- If the target hits a bound, velocity is zeroed on that axis.
- Inertia is off with the "reduced motion" setting (plan).

### 3.5 Gesture -> camera mapping

Gesture recognition lives in docs/19; the camera only receives intents.

| Intent | Source gesture | Camera behavior |
|---|---|---|
| `cam.pan` | one-finger drag (when no object is selected, or outside the object) | The target is translated so that the ground point first touched by the finger (ray intersection with the y = `target.y` plane) stays under the finger |
| `cam.zoom` | pinch | `dist_istenen = dist_başlangıç x (d0 / d1)` (desired = start x ratio); the ground point under the midpoint of the two fingers stays fixed on screen (the target is translated accordingly) |
| `cam.yaw` | two-finger twist | `yaw_istenen = yaw_başlangıç - açıFarkı` (desired = start - angle delta); the pivot is the ground point under the midpoint of the two fingers |
| `cam.tilt` | two fingers moving vertically together | `tilt_istenen = tilt_başlangıç + 0.25 derece x dy(dp)` (0.25 degrees per dp); dragging up raises the camera overhead |
| `cam.focus` | double tap | §3.5.1 |
| `cam.reset` | compass button | yaw 45°, tilt 40°, dist 18 m, target = character; 0.45 s |
| `cam.overview` | overview button | §3.7 |
| `cam.zoomStep` | + / - buttons | `dist x 0.8` / `dist x 1.25`; holding gives 4 steps per second |
| `cam.yawStep` | rotate buttons | +45° / -45°; holding rotates continuously at 90 degrees/s |
| `cam.tiltPreset` | pitch button | cycles 25° -> 40° -> 65° -> 25° |

**Pan safety:** at a low pitch (15°), the ray hits the ground very far away, and a small finger movement produces a large translation. Translation speed is capped at 3x the nominal speed at the screen center; if the ray does not hit the ground at all (above the horizon), the nominal speed is used.

**Yaw snap (setting, off by default; on in Easy Build):** when the fingers lift, if the desired yaw is within 5° of the nearest 15° step, it snaps there.

#### 3.5.1 Focusing

| Double-tapped | Result |
|---|---|
| Object / building / Creation | Target = center of `visualBounds`. Distance = the value at which the object's circumscribed sphere fills 60% of the short side of the visible viewport; but never **greater** than the current distance (focusing never zooms out) and never less than `D_MIN` |
| Ground | Target = the tapped point; distance x 0.6 |
| Character | Target = character; following restarts (§3.8) |
| The "focus" button on the ring while an object is selected | same as the object row |

Transition 0.35 s; yaw and pitch do not change.

### 3.6 Visible viewport (compensating for UI coverage)

When a bottom sheet (catalog, half height) or a side panel is open, part of the screen is covered. The camera brings the target to **the center of the uncovered area**:

- Visible viewport = safe area (notch, home indicator) minus the rectangle covered by open panels.
- A screen-space offset is applied to the projection matrix (shifting the view center); the camera pose does not change. This way the world does not "slide" when a panel opens or closes; only the view center moves smoothly over 0.25 s.
- `fovH` and the "60%" in focusing are computed relative to the visible viewport.
- The edge auto-scroll zones (docs/19) are the edges of the visible viewport.

### 3.7 Modes

| Mode | Entry | Target | Distance | Pitch | FOV | Special |
|---|---|---|---|---|---|---|
| **Island** | default | island bounds + 2 m | 3 m .. `D_MAX` | 15..80° | 25° | character following (§3.8), fading (§3.9) |
| **Build** (placement) | Build button | same as Island | same | 25..80° | 25° | following off; auto-scroll when the dragged ghost nears an edge; the selected object is the "focus subject" |
| **Editor** | Workshop / Free Workshop | size box + 1 cell | 3 m .. distance that fits the box x 1.15 | 5..85° | 25° | ground plate; floor section plane; scale reference silhouette |
| **Overview** | overview button | island center | `D_MAX` | 55° | 25° | far representation tier; tap a parcel = fly there |
| **Photo** | camera corner button | free (island bounds + 6 m) | 1.5 m .. `D_MAX` | -5..89° | 15..60° | height offset, roll +-15°, tilt-shift; docs/31 |
| **Visit** | sample island / imported snapshot | bounds of the visited island | same as Island | same | 25° | no editing intents; "tour" button (preset camera path) |
| **Cinematic moment** | celebration (building comes out of its box, parcel unlocks, Creation plaque) | the event's object | event definition | event definition | 25° | at most 1.2 s approach; cut off immediately by a touch |

**Editor pitch range (5..85°)** is a deliberate departure from the plan's general 15..80° range (proposed): to see under eaves and to align from straight overhead. There is no view from below the ground.

**Overview** works like a toggle: the first tap stores the current pose and flies to the overview (0.6 s); the second tap returns to the stored pose. In overview, any camera gesture switches the mode to Island (the pose continues from where it is). Wow moment 13 ("seeing the island as a whole when zooming out") is this transition.

**Mode transition:**
- Duration 0.45 s (overview 0.6 s), cubic ease-in-out; pose components are interpolated separately, yaw along the shortest arc.
- A touch during the transition cuts it off; the camera hands control to the player from the current pose.
- Each mode's last pose is stored (within the session); the Island mode pose is also kept when the app closes.
- "Reduced motion": a 0.2 s crossfade instead of a flight (no fade to black; straight to the new pose + a brief transparency).

**Cinematic moment rules:** never takes control from the player for more than 1.2 s; when the event ends, the camera does **not** return to the previous pose, it stays in its new place (no snap-back); in "reduced motion" it does not move at all; there are at least 8 s between two consecutive cinematic moments (requests in between are skipped).

### 3.8 Character following (Island mode only)

- While the character is walking via "tap-to-go" and the player has not touched the camera for 1.5 s, if the character leaves the central 60% "comfort frame" of the visible viewport, the target slides just enough to bring the character back into the frame (T = 0.4 s).
- When the player moves the camera manually, following is suspended; it resumes on the next "tap-to-go" command or on a double tap on the character.
- Following does **not change** distance, yaw or pitch.
- While the character wanders on its own when idle (life system, docs/12), there is no following; the camera stays where the player left it.

### 3.9 Occluder fading

Goal: when the focus subject ends up behind a wall, tree or building, the player can still see it; the camera is never pushed.

**Focus subject** (in priority order): the dragged ghost -> the selected object -> (in Island mode) the character. With no subject, no fading is done.

**Algorithm (not every frame, but every 100 ms or when the camera/subject changes meaningfully):**

```
1. 5 sample points from the subject's visualBounds: center + 4 extremes in screen space.
2. For each sample, the camera -> point segment; broad phase: objects in the cells the segment passes through (docs/15 spatial hash).
3. If the segment intersects an object's visualBounds box, that object is an "occluder candidate".
4. Skip the candidate if it is the subject itself / the subject's support parent / ground cover (layers 0-1).
5. Candidates that intersect at least 2 samples count as occluders (one sample: just grazing the edge, no fading needed).
6. The 6 occluders closest to the camera are faded; any beyond that stay as they are.
```

**Appearance:**
- Instead of transparency, the occluder drops to 25% visibility with a **dithered pattern** (screen-space dot pattern). No true transparency sorting, no depth-write issues and no extra draw pass (min device budget).
- Transition 0.15 s; an object that stops being an occluder fills back in over 0.25 s (prevents flicker; 200 ms delay on exit).
- A faded object does not receive touches: the touch goes to the subject or ground behind it.
- A baked Creation and a building fade as a single object. Objects in the near representation are instanced, so fading is an **instance attribute** (1 byte per instance). Merged chunk meshes in the mid and far representations are not faded; at that distance the focus subject cannot be selected anyway.
- Extra rule for the character: when the character walks behind a building, the building does not fade; instead the character's silhouette is drawn over the building as a thin line (buildings constantly flickering is distracting). Fading only kicks in while the player is **working** with an object (selection, dragging).

**In the editor:** the same algorithm runs at the part level (subject = selected part). In addition, the floor section (docs/14) fully hides everything above the cutting plane. X-ray (show everything behind the selection) is in 1.1.

### 3.10 Relationship with rendering, and cost

| Topic | Rule |
|---|---|
| Culling refresh | Chunk frustum culling is recomputed only when the pose changes "meaningfully": target > 0.25 m, yaw/pitch > 0.5°, distance > 2% |
| Representation tier selection | Near / mid / far by the ratio of camera distance to chunk center / `dist` (thresholds in docs/37); tier changes use hysteresis |
| Camera at rest | While the camera is at rest (§3.4), view and projection matrices are not recomputed; world animations are still drawn |
| Shadows | A single cascade fitted to the island bounds (plan §6); independent of the camera, so camera movement does not redraw the shadow map |
| Allocation | Pose updates, ray queries and fading work with pooled vectors; 0 allocations per frame |
| Background | The camera is not updated while the app is in the background; on return, the `dt` cap prevents a jump |
| Context loss | The pose is preserved when the WebGL/WebGPU context is rebuilt (the pose is stored independently of render objects) |
| Resolution | Dynamic resolution reduction during fast camera movement is docs/37's decision; the camera only publishes a "moving" flag |

### 3.11 Tablet and orientation

- The vertical FOV is 25° in every orientation. In landscape, `fovH` grows and `D_MAX` shrinks (the island fits from closer).
- When the device rotates, the pose is preserved; `D_MAX` is recomputed; if the current distance exceeds the new bound, it is pulled in over 0.45 s. An ongoing gesture is cancelled (docs/19).
- A side panel (tablet, 1.1+) narrows the visible viewport from the side; §3.6 applies unchanged.

### 3.12 Edge cases

| # | Case | Behavior |
|---|---|---|
| 1 | The island is small at a single parcel and `D_MAX` comes out < 3 m | `D_MAX = max(D_MAX, 12 m)` |
| 2 | A parcel is unlocked while the player is in overview | `D_MAX` grows, the camera opens out to the new overview over 0.6 s (together with wow moment 5) |
| 3 | The focused object is deleted | The target stays at the last position; the subject is cleared; faded occluders fill back in |
| 4 | Distance hits the bound during a pinch | Distance stays fixed even if the fingers move; no rubber band; a light haptic at the bound (once) |
| 5 | Two-finger vertical drag at the pitch bound | Pitch stays fixed; the gesture is consumed (it does not turn into a pan) |
| 6 | The target moves from a high hill to a low area | `target.y` is smoothed (T = 0.12 s); the camera does not jump |
| 7 | A very fast fling makes the target hit the bound | Velocity is zeroed on that axis; inertia continues on the other axis |
| 8 | Terrain editing changed the height under the target | `target.y` moves smoothly to the new height |
| 9 | Returning from the editor to the island | The stored Island mode pose; the placement ghost for the new Creation at screen center |
| 10 | The visited island is larger than the player's | Bounds are computed from the visited island |
| 11 | Leaving photo mode | FOV, roll and height offset return to defaults over 0.3 s; the Island pose is the pose at the moment photo mode was entered |
| 12 | Low frame rate (15 fps) | The spring stays stable thanks to the `dt` cap; inertia duration stays tied to real time |
| 13 | A pan gesture is in progress while a panel opens | The visible viewport offset is frozen until the gesture ends |
| 14 | Two separate button requests back to back (reset + overview) | The last request wins; it takes over from the current pose of the previous transition |

---

## 4. Data

The camera pose is **not** part of the game state (`core`); it does not enter the command journal. It is stored in the settings file (docs/39 "local preferences").

```json
{
  "camera": {
    "island": { "target": [12.5, 0.0, 9.0], "yaw": 45, "tilt": 40, "dist": 18 },
    "yawSnap": false,
    "invertTilt": false,
    "reducedMotion": false
  }
}
```

**Settings table (configuration, not content: `packages/render/camera/config.ts`; adjustable via feature flags):**
```json
{
  "fovV": 25, "defaultYaw": 45, "defaultTilt": 40, "defaultDist": 18,
  "distMin": 3, "overviewMargin": 1.15, "tiltMin": 15, "tiltMax": 80,
  "targetPad": 2, "groundClearance": 0.5,
  "smooth": { "target": 0.12, "zoom": 0.10, "angle": 0.10, "heldFactor": 0.5 },
  "inertia": { "tau": 0.30, "minSpeed": 0.15, "stopSpeed": 0.05, "sampleMs": 80 },
  "rubber": { "max": 1.5, "factor": 0.3 },
  "fade": { "samples": 5, "minHits": 2, "maxObjects": 6, "alpha": 0.25, "inMs": 150, "outMs": 250, "holdMs": 200, "periodMs": 100 },
  "modes": {
    "build":  { "tiltMin": 25, "tiltMax": 80 },
    "editor": { "tiltMin": 5, "tiltMax": 85, "pad": 1 },
    "photo":  { "distMin": 1.5, "tiltMin": -5, "tiltMax": 89, "fovMin": 15, "fovMax": 60, "roll": 15, "pad": 6 },
    "overview": { "tilt": 55, "ms": 600 }
  }
}
```

**Cinematic moment definition (content; part of the event data):**
```json
{ "id": "cam.moment.unbox_01", "frame": "object", "fill": 0.5, "tiltDelta": -5, "yawDelta": 10, "ms": 1200, "ease": "outCubic" }
```

**Visit tour path (content; ships with the sample islands):** `[{ "target": [..], "yaw": .., "tilt": .., "dist": .., "ms": .. }, ...]`, at most 12 points; Catmull-Rom interpolation.

---

## 5. Failure cases

| Failure | Cause | Prevention | Detection | Recovery |
|---|---|---|---|---|
| Camera underground | Low pitch + uneven terrain | Ground guard (§3.3) | Height check every frame | Pitch is increased |
| Camera flew to infinity / NaN pose | Division by zero (finger distance 0), corrupt settings | `d1 >= 8 dp` floor on pinch; settings schema | End-of-frame `isFinite` | Reset to the default pose + diagnostics |
| Clipping: an object passes through the near plane | Very short distance + tall object | Near plane depends on distance; `D_MIN` 3 m | Visual test | Near plane floor of 0.3 m |
| Depth flicker (z-fighting) in the distance | Near/far ratio too large | Near plane `dist x 0.05`; far plane sized to the island | Visual regression | Ratio kept <= 1:2000 |
| Jitter | Double smoothing, variable `dt`, multiple inputs per frame | Single spring layer; `dt` cap; input once per frame | Frame-by-frame pose delta test | - |
| Camera stuck | Collision with occluders | No collision; fading only | - | - |
| Player lost the island | Too far / at the edge | Target and distance bounds; compass button always visible | Playtest | Compass -> default pose |
| Fading flickers | Subject moving back and forth at the edge | At least 2 samples; 200 ms exit delay | Visual test | - |
| Pan speed exploded | Ray hits far away at low pitch | Speed cap (3x nominal) | Unit test | - |
| Mode transition left halfway | Touch, background | Transitions are interruptible; the pose is valid at every moment | - | Continue from the current pose |
| Stored pose now out of bounds | Parcels/island changed, import | Bounds applied on load | Startup | Clamp; otherwise default |
| Island overflows after an orientation change | `D_MAX` shrank | Recompute | - | Smooth pull-in |
| Cinematic moment did not return control | Event end signal never arrived | Hard time limit of 1.2 s | Timeout | Control passes to the player |

---

## 6. Testing and acceptance criteria

**Unit (camera math is pure functions; no Babylon needed):**
- `smooth`: gets more than 86% of the way to the target within T; no overshoot; results for `dt` = 1/120, 1/60, 1/30, 1/20 agree within 1%.
- Yaw shortest arc: a 350 -> 10 transition goes in the +20° direction.
- `D_MAX` formula: 16x16, 48x48; portrait and landscape aspect ratios.
- Target clamping, rubber band, ground guard.
- Pinch fixed point: before and after a pinch, the world point under the midpoint moves <= 2 px on screen.
- Pan fixed point: the touched ground point stays under the finger within <= 2 px (for pitch 25..80°).
- Inertia: total drift = `v0 x TA`; cut off by a touch.

**Property-based:** random intent sequences (10,000 steps) -> the pose is always finite; distance in `[D_MIN, D_MAX]`; pitch within the mode range; target within bounds + rubber band; camera height >= terrain + 0.5 m.

**Visual / integration (Playwright + screenshots):**
- 6 screen sizes x portrait/landscape: in overview, the whole island is visible with an edge margin >= 10%.
- Bottom sheet open/closed: the focused object is at the center of the visible viewport.
- Fading: drag an object behind a wall -> the wall appears dithered, the object is visible.
- Mode transitions: transition + mid-way interruption for every mode pair.

**Performance (min device):**
- Camera update (pose + bounds + fading query) <= 0.3 ms per frame.
- Frame time within budget during continuous panning (stable 30 fps); 0 allocations.
- On a 5,000-object synthetic island, <= 2 dropped frames during the transition to overview.

**Acceptance (gate G3: "gesture conflict test list 100%, 60 fps on a mid-range device"):**
- The tests above are green.
- In playtests, no player "loses" the island (they roam for 5 minutes without needing the compass), or if they do, they find the compass unassisted.
- In the 4-6 age test, children can zoom in and out using only buttons (no pinch).
- With "reduced motion" on, there are no fly-to animations and no inertia.

---

## 7. Dependencies

| Document | Relationship |
|---|---|
| docs/19 | Gesture recognition, intents, button alternatives, edge auto-scroll |
| docs/15 | `visualBounds`, spatial hash (fading query), working-plane ray |
| docs/14 | Editor scene, size box, floor section |
| docs/17 | Terrain height query |
| docs/08, docs/09 | Bounding box of the open parcels, parcel unlock moment |
| docs/12 | Character position, tap-to-go |
| docs/31 | Photo mode details, tilt-shift, camera path templates |
| docs/29 | Visit mode, sample islands |
| docs/35 | Dithered fade shader, shadow cascade |
| docs/37 | Representation tier thresholds, dynamic resolution, frame budget |
| docs/44 | Reduced motion, one-handed use |
| docs/46 | `render` layer; the camera does not depend on `core`, it only reads selectors |

---

## 8. New constants (proposed)

All are tuned in the G3 playtest; none relate to the economy.

| Constant | Value | Note |
|---|---|---|
| Default distance | 18 m | the plan only gives yaw and pitch |
| Target margin | 2 m | |
| Near plane | `max(0.3, dist x 0.05)` | |
| Far plane | `dist + 2 x R_ada + 20` | |
| Yaw / pitch smoothing | 0.10 s | the plan only gives position and zoom |
| Smoothing factor while held | 0.5 | |
| Inertia: time constant / start / stop / sample window | 0.30 s / 0.15 m/s and 8 degrees/s / 0.05 m/s / 80 ms | |
| Rubber band | at most 1.5 m, factor 0.3 | |
| `dt` cap | 1/20 s | |
| Rest threshold | 1 mm, 0.01° | |
| Pitch sensitivity | 0.25 degrees / dp | |
| Button steps | zoom x0.8 / x1.25; yaw 45°; pitch presets 25 / 40 / 65° | |
| Yaw snap | 15° steps, 5° capture | plan: "optional soft 15° snap" |
| Pitch minimum at long distance | 15 -> 25° above 0.6 x `D_MAX` | |
| Minimum `D_MAX` | 12 m | |
| Pan speed cap | 3x nominal | |
| Focus fill ratio | 60% | |
| Transition times | mode 0.45 s, overview 0.6 s, focus 0.35 s, panel offset 0.25 s | |
| Build mode pitch minimum | 25° | so the ground stays readable during placement |
| Editor pitch range | 5..85° | deliberate departure from the plan |
| Photo mode bounds | distance 1.5 m, pitch -5..89°, FOV 15..60°, roll +-15°, margin 6 m | with docs/31 |
| Overview pitch | 55° | |
| Following: delay / comfort frame / T | 1.5 s / 60% / 0.4 s | |
| Fading | 5 samples, >= 2 hits, at most 6 objects, 25% visibility, 150 / 250 / 200 ms, every 100 ms | |
| Cinematic moment | at most 1.2 s, interval >= 8 s | |
| Culling refresh thresholds | 0.25 m, 0.5°, 2% | with docs/37 |
| Visit tour | at most 12 points | |
