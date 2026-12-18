# 19 — Touch Controls

> Scope: **1.0** — gesture state machine, conflict resolution, motor-skill rules for ages 4-6, one-finger/button alternatives, touch targets, haptic language, phone (portrait) + tablet (portrait/landscape). **1.1-1.2** — two-handed use in the tablet side-panel layout, pen pressure (Drawing Board). **Future** — external keyboard / mouse / gamepad (plan item 44).

---

## 1. Purpose and principles

The whole game is played with fingers. This document is the single source for the question "what happens when a finger touches the screen": which touch goes to the camera, which to an object, which to the UI.

| # | Principle | Consequence |
|---|---|---|
| 1 | Accidental moves are impossible | An unselected object cannot be dragged; dragging is the camera (plan §5.2 Rule 1) |
| 2 | One interpretation | Only one gesture is active at any moment; when in doubt, the **harmless** one (camera) wins |
| 3 | Cancelling is free | A cancelled gesture writes no command; the object returns to its original position |
| 4 | The finger does not block the view | A dragged object is shown above the finger |
| 5 | Made for small hands | Core buttons are 64 dp; no gesture that requires timing or precision is mandatory |
| 6 | Every gesture has an alternative | Every action that requires two fingers, a long press, a double tap or a drag has a one-finger + tap equivalent |
| 7 | Touches can be felt | Every meaningful event has its own haptic and sound (toy feel) |
| 8 | Pure and testable | The gesture recognizer is a pure state machine: `(durum, olay, zaman) -> (durum, niyetler)` (state, event, time -> state, intents); it knows nothing of the DOM or Babylon |

Units: **dp** = CSS pixel (density-independent in a WebView). All thresholds are in dp and ms.

---

## 2. Decisions

| Decision | What it means for input |
|---|---|
| K1 | Pointer Events; gestures are hand-written (full control). The canvas has `touch-action: none` |
| K2 | Portrait-locked on phones; portrait + landscape on tablets. An orientation change cancels the gesture in progress |
| K9 | The gesture machine **does not write** commands; it emits intents. The relevant system produces the command; one gesture = one compound command (docs/14 §3.20) |
| K14, K18 | No gesture requires a written explanation; tutorial = ghost finger |
| K15 | Hold durations are not waits: the longest is 350 ms and each has a tap alternative |
| Plan §5.2 | Rules 1-5, touch target 48x48 dp, spacing >= 8 dp, left/right-handed layout |
| Plan §5.1 | One-finger drag = pan, pinch = zoom, two-finger twist = yaw, two-finger vertical = tilt, double tap = focus |
| Plan §5.4 | Core buttons 64 dp; button equivalents for two-finger gestures; "tap to pick up, tap to drop"; wide magnet radius; wrong taps cost nothing |
| Plan §13 | Item 26 finger-occlusion compensation, 27 edge auto-scroll, 28 precision nudge, 29 selection cycling, 34 one-handed mode, 35 haptic language |

---

## 3. Rules and flows

### 3.1 Architecture

```
Pointer Events (canvas + DOM)
      |
      v
 InputRouter  -- landed on a UI element? --> yes: the DOM handles it (UI_CAPTURED), the world sees nothing
      |  no
      v
 GestureMachine (pure)  --intents-->  Camera (docs/18) | Placement/Editor (docs/15, docs/14) | Paint | Character
      |
      +--> Haptics / Audio (intent-driven feedback)
```

- Pointer capture (`setPointerCapture`): if a finger lands on the canvas, it belongs to the canvas until it lifts; it does not slip into the DOM. If it lands on the DOM, it never reaches the world.
- `pointercancel` (system gesture, notification, call) = gesture cancellation; the object returns to its original position.
- Input is processed once per frame (latest position); the Drawing Board uses all coalesced events (`getCoalescedEvents`).
- At most **2** fingers are tracked; the third and beyond are ignored.
- Context (`ctx`) is supplied to the machine from outside: active mode, whether an object is selected, the type of the touched thing (handle / selected object / unselected object / ground), settings.

### 3.2 Thresholds

| Constant | Value | Easy Build / "small hands" | Source |
|---|---|---|---|
| `TAP_SLOP` (maximum movement to still count as a tap) | 10 dp | 16 dp | proposed |
| `DRAG_SLOP_CAM` (camera pan start) | 10 dp | 16 dp | proposed |
| `DRAG_SLOP_OBJ` (selected object drag) | 8 dp **and** 120 ms | 8 dp and 120 ms | plan Rule 2 |
| `LONG_PRESS` | 350 ms | 350 ms | plan Rule 4 |
| `DOUBLE_TAP_MS` / `DOUBLE_TAP_DIST` | 300 ms / 24 dp | same | proposed |
| `CYCLE_MIN_MS` (minimum interval for selection cycling) | 300 ms | same | proposed |
| `TWO_FINGER_JOIN` (window in which a second finger counts as "the same gesture") | unlimited (Rule 3) | same | plan |
| `PINCH_START` | finger span change >= 12 dp | same | proposed |
| `TWIST_START` | angle change >= 8° | 12° | proposed |
| `TILT_START` | two fingers vertical in the same direction >= 12 dp, direction difference <= 30°, span change < 6 dp | same | proposed |
| `PINCH_MIN_SPAN` | 8 dp (floor against division by zero) | same | proposed |
| `FINGER_OFFSET` (offset of a dragged object above the finger) | 48 dp | 64 dp | plan Rule 5 |
| `EDGE_ZONE` (auto-scroll zone) | 48 dp (tablet 64 dp) | same | proposed |
| `PICK_TOLERANCE` (nearest object on a missed tap) | 12 dp | 20 dp | proposed |
| `MIN_PICK_SIZE` (minimum pick area of a small object) | 44 dp | 56 dp | proposed |
| `STILL_MS` (finger counts as stopped) | 80 ms | same | docs/15 |
| `HAPTIC_TICK_RATE` | at most 12 / s | same | proposed |

The plan says "8 px", "48 px"; since a CSS pixel = dp in a WebView, all values are fixed in dp.

### 3.3 Gesture state machine

**States**

| State | Meaning |
|---|---|
| `IDLE` | No finger on the screen |
| `UI_CAPTURED` | The finger landed on a UI element; no world gesture |
| `PRESS` | One finger down, not yet decided (movement below threshold, duration below long press) |
| `CAM_PAN` | One-finger camera pan |
| `OBJ_ARMED` | The finger landed on a **selected** object; waiting for the drag threshold |
| `OBJ_DRAG` | The selected object (or ghost) is being dragged |
| `HANDLE_DRAG` | A handle is being dragged (rotation ring, height, scale, shape) |
| `LASSO` | A lasso is being drawn (multi-select) |
| `TWO_PENDING` | Two fingers on the screen, type not yet determined |
| `TWO_FREE` | Pinch + twist + midpoint pan (combined) |
| `TWO_TILT` | Two fingers vertical: tilt (on its own) |
| `CARRY` | "Tap to pick up" mode: the object has been picked up, no finger on the screen; the next tap drops it |
| `PAINT` | A drawing stroke on the Drawing Board |

**Transitions**

| # | State | Event | Condition | Next | Intent / output |
|---|---|---|---|---|---|
| 1 | IDLE | finger down | on a UI element | UI_CAPTURED | - |
| 2 | IDLE | finger down | on a handle | HANDLE_DRAG | `handle.begin` |
| 3 | IDLE | finger down | on the selected object (or ghost) | OBJ_ARMED | - |
| 4 | IDLE | finger down | on the Drawing Board canvas | PAINT | `paint.begin` |
| 5 | IDLE | finger down | other (unselected object, ground) | PRESS | - |
| 6 | PRESS | move | total >= `DRAG_SLOP_CAM` | CAM_PAN | `cam.pan.begin` |
| 7 | PRESS | finger up | movement < `TAP_SLOP` | IDLE | `tap` (target: object -> select; ground -> deselect / tap-to-move; a second tap within 300 ms -> additionally `cam.focus`) |
| 8 | PRESS | duration >= `LONG_PRESS` | on an object, movement < `TAP_SLOP` | OBJ_DRAG | `object.pickup` (select + pick up) + "pick up" haptic |
| 9 | PRESS | duration >= `LONG_PRESS` | on the ground, multi-select tool on | LASSO | `lasso.begin` + "pick up" haptic |
| 10 | PRESS | duration >= `LONG_PRESS` | on the ground, tool off | PRESS | none (keep holding; `tap` on lift) |
| 11 | PRESS | second finger down | - | TWO_PENDING | - |
| 12 | CAM_PAN | move | - | CAM_PAN | `cam.pan` |
| 13 | CAM_PAN | finger up | - | IDLE | `cam.pan.end` (inertia per docs/18) |
| 14 | CAM_PAN | second finger down | - | TWO_PENDING | `cam.pan.end` (no inertia) |
| 15 | OBJ_ARMED | move | >= 8 dp **and** duration >= 120 ms | OBJ_DRAG | `object.drag.begin` + "pick up" haptic |
| 16 | OBJ_ARMED | move | >= 8 dp but duration < 120 ms | CAM_PAN | `cam.pan.begin` (a fast flick is the camera) |
| 17 | OBJ_ARMED | finger up | movement < `TAP_SLOP` | IDLE | `tap` (on the selected object: selection cycling if this tap is >= 300 ms after the previous one; `cam.focus` if < 300 ms) |
| 18 | OBJ_ARMED | second finger down | - | TWO_PENDING | - |
| 19 | OBJ_DRAG | move | - | OBJ_DRAG | `object.drag` (snap + validation per docs/15) |
| 20 | OBJ_DRAG | finger up | candidate can be confirmed | IDLE | `object.drop` -> command; "drop" haptic |
| 21 | OBJ_DRAG | finger up | candidate invalid | IDLE | the ghost remains (confirm/cancel + fix buttons); the state's haptic pattern |
| 22 | OBJ_DRAG | second finger down | - | TWO_PENDING | `object.drag.cancel` (object returns to its original position) + "cancel" haptic (plan Rule 3) |
| 23 | HANDLE_DRAG | move | - | HANDLE_DRAG | `handle.drag` ("tick" haptic on each step) |
| 24 | HANDLE_DRAG | finger up | - | IDLE | `handle.end` -> single command |
| 25 | HANDLE_DRAG | second finger down | - | TWO_PENDING | `handle.cancel` (value reverts) |
| 26 | LASSO | move / up | - | LASSO / IDLE | `lasso.extend` / `lasso.end` (selection) |
| 27 | LASSO | second finger down | - | TWO_PENDING | `lasso.cancel` |
| 28 | TWO_PENDING | move | `TILT_START` met (and pinch/twist thresholds not exceeded) | TWO_TILT | `cam.tilt.begin` |
| 29 | TWO_PENDING | move | `PINCH_START` or `TWIST_START` met, or the midpoint moved >= 10 dp | TWO_FREE | `cam.two.begin` |
| 30 | TWO_FREE | move | - | TWO_FREE | `cam.zoom` + `cam.yaw` (only after `TWIST_START` is exceeded) + `cam.pan` (midpoint) |
| 31 | TWO_TILT | move | - | TWO_TILT | `cam.tilt` |
| 32 | TWO_* | one finger up | - | CAM_PAN | the remaining finger keeps panning (with a new starting point; no jump) |
| 33 | TWO_* | both fingers up | - | IDLE | `cam.two.end` (yaw snap per docs/18) |
| 34 | IDLE | tap on an object with the "move" button / setting on | tap-to-pick-up mode | CARRY | `object.pickup`; the object floats in the center of the screen above the ghost finger |
| 35 | CARRY | tap (ground / surface / socket) | - | IDLE | `object.moveTo` + `object.drop` (if invalid, row 21) |
| 36 | CARRY | camera gesture | - | CARRY | the camera works normally; the carried object stays in hand |
| 37 | CARRY | cancel button / back key | - | IDLE | `object.drag.cancel` |
| 38 | PAINT | move / up | - | PAINT / IDLE | `paint.stroke` / `paint.end` (single stroke) |
| 39 | PAINT | second finger down | - | TWO_PENDING | the stroke is **kept** (not cancelled; a child's other hand may touch the screen while drawing), canvas zoom/pan starts |
| 40 | any | `pointercancel`, app went to the background, orientation changed, modal opened | - | IDLE | the active gesture's `cancel` intent |
| 41 | UI_CAPTURED | finger up | - | IDLE | - |

Notes:
- Row 16: a drag that starts **quickly** on a selected object counts as the camera; the 120 ms condition prevents nudging the object when the player wants to pan.
- Rows 7 and 17: a tap selects **immediately** (no waiting for the double-tap window); if a second tap arrives, focusing is done in addition. This way a single tap has no delay.
- Row 30: yaw is locked until the twist threshold is exceeded; a player who only pinches does not rotate the camera by accident. Tilt is a separate state; it does not happen together with a pinch.
- Row 32: when one of the two fingers lifts, there is **no return** to the object gesture (continuation of Rule 3); camera pan only.

### 3.4 Conflict resolution

**Priority order (where the touch lands):**

| Order | Target | Outcome |
|---|---|---|
| 1 | UI element (DOM) | The UI takes it; the world does not see it |
| 2 | Modal gesture active (CARRY, PAINT, LASSO, tutorial lock) | The modal rule applies |
| 3 | Handle (visible and part of the selection) | HANDLE_DRAG |
| 4 | Selected object / ghost | OBJ_ARMED |
| 5 | Unselected object | tap = select; drag = camera; long press = pick up and move |
| 6 | Ground / empty space | tap = deselect or tap-to-move; drag = camera |

**The five rules (plan §5.2) and how they are applied**

| Rule | Implementation |
|---|---|
| 1. Select before moving | Transitions 5-6: dragging on an unselected object is always CAM_PAN |
| 2. 8 dp + 120 ms | Transitions 15-16 |
| 3. Second finger = cancel the object gesture, switch to the camera | Transitions 22, 25, 27 |
| 4. Long press 350 ms = quick pick up and move | Transition 8; confirmed with a haptic |
| 5. The finger must not cover the object | §3.5 |

**Additional conflict rules**

| Conflict | Resolution |
|---|---|
| Double tap (focus) vs. selection cycling | < 300 ms = focus; >= 300 ms on the same object = move to the one underneath |
| Long press vs. pan | 10 dp of movement before the long press completes = pan; long press cancelled |
| Pinch vs. tilt | Decided by the first 12 dp of movement; the decision does not change until the gesture ends |
| Dragging the bottom sheet vs. the world | The bottom sheet is DOM; it is dragged by its handle, the world is unaffected |
| System edge gestures (back, home) | No world gesture starts in the bottom 16 dp of the screen or (Android) the side 20 dp; no interactive elements are placed there |
| Palm / accidental edge contact | Touches with a large contact area (reported radius > 30 dp) or <= 8 dp from the screen edge are ignored |
| Tapping another object while a ghost exists | The ghost is not cancelled; the tap is ignored and the ghost's confirm/cancel buttons flash once |
| While the tutorial ghost finger is active | Only the targeted gesture is accepted; other taps give a soft "nope" chime; the tutorial can always be skipped and the lock never lasts longer than 3 s (plan §3.16) |
| Two fingers land in the same frame | TWO_PENDING; no tap/selection is produced |

### 3.5 Drag details

**Finger offset (Rule 5):** when an object is picked up, within 120 ms it slides up by `FINGER_OFFSET` above the finger; the ray is cast from the offset point, not from the finger. When closer than 96 dp to the top edge of the screen, the offset decreases linearly to 0 (the object never leaves the screen). The drop position is where the object appears (not where the finger is).

**Edge auto-scroll:** during OBJ_DRAG, HANDLE_DRAG and LASSO, when the finger comes within `EDGE_ZONE` of the visible viewport's edge (docs/18 §3.6), the camera scrolls in that direction. Speed: linear in the depth of entry into the zone, 0.3 .. 1.2 screen widths / s. It stops at the island boundary. There is no auto-scroll in CARRY mode (the camera can be used freely).

**Picking:** the ray is tested first against handles, then against objects' `collision` boxes, then against `visualBounds`. If none hits, the nearest object within the `PICK_TOLERANCE` radius of the finger is picked. Objects that appear smaller than `MIN_PICK_SIZE` on screen have their pick area enlarged to that size. Faded obstacles (docs/18 §3.9) are not pickable.

**Ghost confirmation:** on drop, a valid candidate is placed directly (no separate confirmation). For an object or building coming out of the catalog for the first time, a confirm button is shown (placing a building in the wrong spot feels expensive). With an invalid candidate the ghost remains: the confirm button sleeps, and the cancel and fix buttons (docs/15 §3.5) appear.

### 3.6 Gesture meaning by context

| Gesture | Island (exploring) | Build (placement) | Editor | Photo | Visit | Drawing Board |
|---|---|---|---|---|---|---|
| Tap (ground) | character walks there | deselect | deselect | focus point | - | dot / stamp / bucket |
| Tap (object) | interaction (sit, gather, building menu) | select | select | select the character to pose | info bubble / reaction (1.5+) | - |
| Double tap | focus | focus | focus (in a group: enter it) | focus | focus | - |
| Long press (object) | interaction options ring | pick up and move | pick up and move | - | - | - |
| Long press (ground) | - | lasso (if the tool is on) | lasso (if the tool is on) | - | - | - |
| One-finger drag | pan camera | camera / move the selected object | camera / move the selected piece | orbit (yaw + tilt) | pan camera | draw |
| Pinch | zoom | zoom | zoom | zoom (distance) | zoom | canvas zoom |
| Two-finger twist | yaw | yaw | yaw | roll | yaw | - |
| Two-finger vertical | tilt | tilt | tilt | height offset | tilt | - |

In photo mode, one-finger drag is orbit (panning is done with the two-finger midpoint); this mode difference is shown by a short animation the camera button plays on entry (docs/31).

### 3.7 Motor-skill rules for ages 4-6

At this age: pinch and twist are unreliable; hold durations are inconsistent; the finger often lifts while dragging; the other hand or the palm touches the screen; the margin for missing a target is large.

| # | Rule | Implementation |
|---|---|---|
| 1 | The only mandatory gesture is the **tap** | All core flows of the game (including the first 60 minutes) can be completed with taps only; the text-free build bot tests this using only the `tap` intent |
| 2 | Large targets | Core buttons 64 dp; Easy Build ring buttons 64 dp |
| 3 | Timing independence | A tap has no maximum duration: on a target where a long press has no meaning, however long it is held, it counts as a tap when lifted |
| 4 | Double tap is not mandatory | The ring has a focus button |
| 5 | Dragging is not mandatory | "Tap to pick up, tap to drop" (CARRY): on by default in Easy Build and Kid Mode; dragging still works |
| 6 | Nothing is lost if the finger lifts mid-drag | In Easy Build a released object settles into the nearest valid spot (socket -> grid -> set on the ground); an "invalid" ghost never remains |
| 7 | Wide magnet | Socket capture radius 28 dp (docs/15); pick tolerance 20 dp |
| 8 | Wrong taps cost nothing | Everything can be undone; destructive actions ask for confirmation; the confirm button is far from cancel and differently shaped |
| 9 | Two fingers are never required | Zoom in/out, rotate and tilt buttons are always visible (in Easy Build and Kid Mode); docs/18 §3.5 |
| 10 | No failure sound | Invalid tap: a soft "nope" chime + an animation showing what to do |
| 11 | Rapid repeated-tap protection | A second tap on the same button within 150 ms is ignored (prevents double purchases, double deletes, double placements); continuous-press buttons (zoom) are excluded |
| 12 | Edge safety | No destructive buttons in the lower side corners (48x48 dp) where a child's thumb rests while holding the screen |
| 13 | Resting finger (proposed; enabled by ADR) | "Small hands assist" setting: if the second finger moves less than 10 dp for 300 ms, it is ignored and the object gesture is **not cancelled**. Because this deviates from plan Rule 3, it is **off** by default; if the G3 child playtest shows that Rule 3 breaks children's dragging, enabling it in Easy Build is recommended |

Criterion: at least 4 of 5 children aged 4-6 complete the first building, an outfit change and the first Easy Build creation without help in the text-free build (plan §10.1).

### 3.8 One-finger / button alternatives

| Task | Primary gesture | Alternative | Where it appears |
|---|---|---|---|
| Zoom in / out | pinch | + / - buttons (hold = continuous) | Easy Build, Kid Mode, "one-handed" setting: always; elsewhere via a setting |
| Rotate the camera | two-finger twist | rotate left / right buttons (45°) | same |
| Tilt | two-finger vertical | tilt button (3 presets) | same |
| Reset the camera | - | compass button | always |
| See the whole island | pinch out | overview button | always |
| Move an object | select + drag / long press | "move" button -> tap the target (CARRY) | contextual ring |
| Rotate an object | drag the ring handle | "turn" button (one tap per step) | contextual ring |
| Height | vertical handle | up / down buttons | contextual ring |
| Scale / shape | drag a handle | step buttons (+ / -) | bottom strip |
| Multi-select | lasso (long press + draw) | "add" mode: every tapped object joins the selection | toolbar |
| Focus | double tap | "focus" button | contextual ring |
| Selection cycling | tap the same spot again | "underneath" button (appears in the ring when objects overlap) | contextual ring |
| Quick pick up and move | long press | select -> "move" | contextual ring |
| Precise position | - | precision nudge arrows (1 U) | Master Build |
| Tool preview | hold the button | small "show" dot next to the button (via a setting) | setting |
| Open / close the bottom sheet | drag the handle | tap the handle (half <-> full <-> closed) | always |

Everything that requires holding has a tap-to-open equivalent (plan §5.3 accessibility).

**One-handed mode (plan item 34):** all tools are within the thumb arc (the bottom 45% of the screen). Undo / redo and the tier toggle at the top move down to the bottom strip; camera buttons are lined up on the opposite side of the toolbar. The left/right-hand setting mirrors the layout.

### 3.9 Touch targets

| Element | Minimum size | Note |
|---|---|---|
| Every tappable element | 48 x 48 dp | plan; the visual may be smaller, the touch area may not |
| Spacing between elements | >= 8 dp | plan |
| Core buttons (4 bottom buttons, confirm/cancel, Easy Build tools, piece box tiles) | 64 x 64 dp | plan §5.4 |
| Contextual ring buttons | 56 dp (Easy 64 dp) | ring radius 88 dp (Easy 104 dp) |
| Handle | visual 28 dp, touch area 48 dp | if handles are closer than 48 dp to each other, the nearest wins, then the one closer to the camera |
| Palette cell | 48 dp (Easy 64 dp) | |
| Catalog tile | 72 dp (Easy 96 dp) | draggable |
| Screen edge margin | >= 12 dp + safe area | CSS `env(safe-area-inset-*)` |
| Between confirm and cancel | >= 24 dp | different color + shape + motion (plan §5.4) |
| Destructive button to the nearest frequently used button | >= 16 dp | |

**Smallest-screen (320 x 568 dp) check:**
- 4 bottom buttons: 4 x 64 + 5 x 8 = 296 dp <= 320.
- Easy Build bottom strip: 4 x 64 + 5 x 8 = 296 dp; the remaining two tools sit in the top corners (docs/14 §3.3).
- Free Build toolbar: 5 x 56 + 6 x 6.67 = 320 dp; 12 tools in two rows or in a horizontally scrolling strip (the scroll direction does not conflict with vertical sheet dragging).
- Contextual ring (radius 88 + button 56) has a diameter of 232 dp; if it does not fit at the screen edge, it opens as an arc.

At 150% text scale, button sizes do not change; labels wrap to two lines or are hidden (docs/44).

### 3.10 Haptic language

Platform: Capacitor Haptics. On iOS: impact (light / medium / heavy), notification (success / warning / error) and selection tick; on Android, equivalent timed vibrations. Patterns are impact sequences (`[tür, bekleme ms, tür, ...]`, i.e. type, wait ms, type, ...); no custom waveforms are used.

| Event | Pattern | Sound counterpart (docs/34) |
|---|---|---|
| Button tap | none (sound only) | soft "tick" |
| Selection | light | "pip" |
| Pick up (pickup, long-press confirmation) | medium | "hop" |
| Grid / angle / shape step | selection tick (at most 12 / s) | short "tick" |
| Socket capture | light + 40 ms + light | "click" (by material: wood "tick", stone "tock") |
| Surface / guide capture | light | thin "tick" |
| Drop (valid, VALID) | medium | bouncy "pip" |
| WARNING | light + 80 ms + light | soft bell |
| OVERLAPPING | light | soft "fsss" |
| INTERSECTING | heavy | muffled "boom" (low volume) |
| OCCUPIED | heavy + 60 ms + light | "tock-tick" |
| RESERVED | medium + 60 ms + medium | fence "tak-tak" |
| BLOCKED | medium + 60 ms + medium + 60 ms + medium | door "knock-knock-knock" |
| OUTSIDE_ISLAND | heavy + 120 ms + light | water "plip" |
| FLOATING | light + 40 ms + light + 40 ms + light (decreasing) | wind "whoo" |
| UNSUPPORTED | light + 120 ms + heavy | loose "rattle" |
| Gesture cancel (second finger, system) | light | slide-back "whup" |
| Undo / redo | light | backward / forward "whup" |
| Delete (to the bin) | medium | paper "rustle" |
| Confirm (Finish, not a purchase) | notification: success | celebration |
| Budget 100% (piece did not fit) | notification: warning | jar "ting" |
| Hitting the camera boundary | light (once per gesture) | none |
| Upgrade / unboxing | medium + 100 ms + heavy | box opening |

Rules:
- Each of the ten placement states has a distinct pattern + a distinct sound (plan §4.3); a child who cannot read can feel "why it won't work".
- The invalid-state haptic is given only **at the moment of dropping** and when the state **changes**; there is no continuous vibration during a drag.
- Global rate limit of 20 impacts per second; excess requests are dropped.
- Setting: off / light (confirm, pick up, drop, invalid only) / full. Default: full. If system haptics are off or the device does not support them, they are silently skipped; sound and visuals are always sufficient (haptics are never the **only** carrier of any information).
- If battery saver is detected, it falls back to "light" (plan item 54, 1.1+).

### 3.11 Tablet differences

| Topic | Phone | Tablet (1.0) |
|---|---|---|
| Orientation | portrait-locked | portrait + landscape; rotating cancels the gesture in progress, the ghost and selection are preserved |
| Layout | bottom sheet | the same bottom sheet, max width 560 dp, centered. Side-panel layout in 1.1+ (plan item 43) |
| Touch targets | fixed dp | **fixed dp** (buttons do not grow because the screen is larger; the physical size stays the same). Catalog tiles grow to 96 dp (more comfort rather than more content) |
| Thresholds | table §3.2 | same dp values; `EDGE_ZONE` 64 dp |
| Finger offset | 48 dp | 48 dp (the physical finger is the same) |
| Palm rejection | 8 dp edge | 8 dp edge + large-contact-area rejection matters more; a 24 dp strip along the bottom edge does not start world gestures |
| Two hands | no | not in 1.0: simultaneous UI + world touches are not supported (with one finger on the UI, a second finger in the world counts as a camera gesture). Modifier-key-like two-handed use in 1.1+ |
| Pen | - | `pointerType: "pen"` is handled like a finger; hover is ignored; pressure is not used on the Drawing Board in 1.0 |
| Mouse / trackpad | - | future (plan item 44); in 1.0 the primary button = finger |
| One-handed mode | yes | no (not meaningful on tablets); the left/right-hand setting applies |
| Multi-window (iPad Split View, Android split screen) | - | a window resize is handled like an orientation change; if the width is < 320 dp, a "make the window bigger" pictogram |

### 3.12 Edge cases

| # | Case | Behavior |
|---|---|---|
| 1 | App went to the background while dragging | Gesture cancelled; object stays in its original position; no command written |
| 2 | Call / notification while dragging (`pointercancel`) | Same |
| 3 | Three fingers on the screen | The third is ignored; continue with the first two |
| 4 | One of two fingers lifted, then landed again | New TWO_PENDING (camera); no return to the object gesture |
| 5 | Ghost dragged off-screen | Auto-scroll; OUTSIDE_ISLAND at the island boundary |
| 6 | Finger jittered less than 10 dp during a long press | Long press is valid (jitter allowance `TAP_SLOP`) |
| 7 | Very fast double tap on different objects | Two separate taps (more than 24 dp apart) |
| 8 | The tapped object disappeared before the tap ended (undo, loading) | The tap falls through to the ground |
| 9 | Tier / mode changed in CARRY mode | Carry cancelled; object stays in its original position |
| 10 | Gestures at a low frame rate (15 fps) | Thresholds depend on time and dp, not frames; behavior is the same |
| 11 | Wet finger / phantom touches (fast down-up) | Contacts shorter than 30 ms are ignored |
| 12 | A screen protector edge reports constant contact | A contact that is motionless and at the edge for 2 s counts as "dead"; other fingers work normally |
| 13 | Handle and selected object at the same point | The handle wins (priority 3) |
| 14 | Ghost shifts while tapping the confirm button | The confirm button is DOM; no world gesture starts |
| 15 | Bottom sheet open during an orientation change | The bottom sheet state is preserved; the visible viewport is recalculated (docs/18) |
| 16 | Accessibility: screen reader on | Menus are read out (docs/44); world gestures work through the screen reader's pass-through gesture; in 1.0 there is no goal of making the 3D world playable with a screen reader |

---

## 4. Data

The gesture machine does not write to game state. Only settings are stored (docs/39 "local preferences").

```json
{
  "input": {
    "handedness": "right",
    "oneHanded": false,
    "carryMode": "auto",
    "cameraButtons": "auto",
    "smallHandsAssist": false,
    "haptics": "full",
    "yawSnap": false,
    "holdPreview": true
  }
}
```
`carryMode` and `cameraButtons`: `auto` = on in Easy Build and Kid Mode; `on`; `off`.

**Threshold configuration** (`packages/input/config.ts`; adjustable via a feature flag, child profile in a separate column):
```json
{
  "tapSlop": 10, "dragSlopCam": 10, "dragSlopObj": 8, "dragDelayObj": 120,
  "longPress": 350, "doubleTapMs": 300, "doubleTapDist": 24,
  "pinchStart": 12, "twistStart": 8, "tiltStart": 12, "tiltAngleTol": 30, "tiltSpanTol": 6,
  "fingerOffset": 48, "edgeZone": 48, "pickTolerance": 12, "minPickSize": 44,
  "minContactMs": 30, "repeatGuardMs": 150,
  "easy": { "tapSlop": 16, "dragSlopCam": 16, "twistStart": 12, "fingerOffset": 64, "pickTolerance": 20, "minPickSize": 56 }
}
```

**Intent format** (the machine's only output; also written to the diagnostics ring buffer):
```json
{ "t": 123456, "type": "object.drag", "pointer": [188.0, 402.5], "target": { "kind": "object", "uid": 1042 }, "ctx": "build" }
```
Intent types: `tap`, `cam.pan[.begin|.end]`, `cam.zoom`, `cam.yaw`, `cam.tilt[.begin]`, `cam.two.begin|end`, `cam.focus`, `object.pickup`, `object.drag[.begin|.cancel]`, `object.drop`, `object.moveTo`, `handle.begin|drag|end|cancel`, `lasso.begin|extend|end|cancel`, `paint.begin|stroke|end`.

**Haptic patterns** (`content/rules/haptics.json`; keys are the same as the reason codes, docs/15 `reason-codes.json`):
```json
{ "state.UNSUPPORTED": ["light", 120, "heavy"], "snap.socket": ["light", 40, "light"], "pickup": ["medium"] }
```

**Analytics (local ring buffer; plan §7.9 naming rule):** `input_gesture_cancel` (reason), `input_fix_use` (type), `input_carry_use`, `input_camera_button_use`. No personal data.

---

## 5. Failure cases

| Failure | Cause | Prevention | Detection | Recovery |
|---|---|---|---|---|
| Accidental object move | Hitting an object while panning | Rules 1, 2; transition 16 | Gesture test list; `input_gesture_cancel` rate | Undo |
| Stuck gesture (finger lifted but the machine did not return to IDLE) | `pointerup` was missed (WebView, window focus) | Pointer capture; `pointercancel` and `lostpointercapture` are listened to | Watchdog: state != IDLE with no active pointer | Force IDLE + `cancel` intent |
| Phantom touches | Wet screen, protector | 30 ms floor, dead-contact rule | Diagnostics counter | - |
| Camera jumped during a pinch | Finger span approached zero | `PINCH_MIN_SPAN` | Unit test | - |
| Double action (double purchase, double delete) | Rapid repeated taps | 150 ms repeat guard; idempotency key on commands | Unit test | - |
| Conflict with system gestures | Bottom/side edge | No gestures started in edge strips; safe area | Device test | - |
| Haptic call fails | Unsupported device, permission | Capability check; error swallowed | - | Continue silently |
| Haptic flood | Rapid steps | Rate limit | - | - |
| Broken state on orientation change | Rotating mid-gesture | Transition 40 | Playwright rotation test | IDLE + ghost preserved |
| Handles get missed | Small / overlapping | 48 dp area; nearest wins | Playtest | Button alternatives |
| Everything cancels when a child holds with both hands | Rule 3 | "Small hands assist" (§3.7 item 13) | G3 child test | Setting |
| A non-passive listener blocks scrolling / a browser gesture kicks in | Wrong `touch-action` | `touch-action: none` on the canvas; `pan-y` on DOM lists | Playwright | - |
| A UI touch leaked into the world | Event propagation | InputRouter is the single entry point; a pointer ID that lands on the DOM is never forwarded to the world | Test | - |

---

## 6. Tests and acceptance criteria

**Unit (pure machine; scripted event sequences):** at least one test for each of the 41 transitions in §3.3; exact boundary values of the thresholds (9.9 / 10.0 dp, 119 / 120 ms, 349 / 350 ms, 299 / 300 ms).

**Gesture conflict test list (G3 gate: must pass 100%)**

| # | Scenario | Expected |
|---|---|---|
| 1 | Drag over an unselected object | the camera pans, the object does not move |
| 2 | Drag 8 dp / 130 ms on a selected object | the object moves |
| 3 | Flick 40 dp / 60 ms on a selected object | the camera pans, the object does not move |
| 4 | Second finger while dragging an object | the object returns to its original position, a camera gesture starts, no command |
| 5 | Second finger while dragging a handle | the value reverts |
| 6 | Long press 350 ms on an unselected object | the object is picked up, haptic |
| 7 | 12 dp movement during a long press | the camera pans, long press cancelled |
| 8 | Pinch | zoom only; yaw does not change (twist < 8°) |
| 9 | Pinch + 20° twist | zoom + yaw |
| 10 | Two fingers parallel vertical | tilt only; zoom does not change |
| 11 | Two fingers, one lifts | the remaining finger pans, no jump |
| 12 | Single tap | immediate selection (delay <= 1 frame) |
| 13 | Double tap 200 ms apart | selection + focus |
| 14 | Two taps on the same spot 500 ms apart (overlapping objects) | the one underneath is selected |
| 15 | Press a button and drag into the world | the world is unaffected |
| 16 | Press in the world and drag over a button | the button is not triggered |
| 17 | `pointercancel` while dragging | cancelled, no command |
| 18 | Approach the edge while dragging | auto-scroll |
| 19 | Tap to pick up -> camera pinch -> tap to drop | the object is in the new spot, a single command |
| 20 | Tap the confirm button while the ghost is invalid | nothing is written; the fix buttons flash |
| 21 | Two taps on the same button 100 ms apart | single action |
| 22 | Three fingers | the third is ignored |
| 23 | Rotate the device while dragging (tablet) | cancelled, the ghost stays at its world position |
| 24 | Second finger while drawing on the Drawing Board | the stroke is kept, canvas zoom |
| 25 | Tap in the bottom 16 dp | no world gesture starts |
| 26 | Second finger while drawing a lasso | lasso cancelled |
| 27 | Tap on a faded obstacle | the object / ground behind it takes it |
| 28 | 20 pieces selected, drag and drop | single compound command; single undo |
| 29 | Dragging within the top 96 dp | the finger offset decreases, the object stays on screen |
| 30 | Drop in mid-air in Easy Build | the object settles into a valid spot; no invalid ghost |

**Property-based:** random pointer event sequences (10,000) -> the machine is always in a defined state; when all pointers lift, the state is IDLE (except CARRY); every `begin` intent is closed by an `end` or `cancel`; a cancelled gesture produces no command.

**UI (Playwright):** 6 screen sizes x left/right hand x one-handed mode: touch target sweep (every interactive element >= 48 dp, core ones >= 64 dp, spacing >= 8 dp, no overflow outside the safe area). The same sweep at 150% text scale.

**Text-free, tap-only bot:** the first-60-minutes flow is completed with `tap` intents only (no drags, pinches, long presses or double taps).

**Device:** manual checklist on the 5 classes in the matrix: are the haptic patterns distinguishable; no conflict with system edge gestures; dead contact on a device with a screen protector.

**Performance:** gesture machine + picking <= 0.2 ms per frame; input -> on-screen response latency <= 2 frames (<= 33 ms at 60 fps); 0 allocations per frame.

**Child playtest (G3 and G5):** 5 children aged 4-6; recorded: number of cancelled gestures, button-alternative usage rate, missed targets. Criterion: >= 4 children place an object and bring the camera where they want without help. The "small hands assist" decision is made with this test's data.

---

## 7. Dependencies

| Document | Relationship |
|---|---|
| docs/18 | Consumer of camera intents; visible viewport; button steps |
| docs/15 | Snap radii, validation states (haptic patterns), working plane |
| docs/14 | Tool interactions, handles, contextual ring, Drawing Board, compound command rule |
| docs/16 | Build mode bottom sheet and catalog dragging |
| docs/12 | Tap-to-move, interaction ring |
| docs/31 | Photo mode gesture mapping |
| docs/34 | Sound counterpart of each haptic |
| docs/35 | State pictograms, ghost finger |
| docs/44 | Accessibility settings, screen reader, reduced motion |
| docs/46 | `input` layer; it does not send commands to `core`, it emits intents |
| docs/49, docs/50 | Gesture test list, device checklists |
| docs/61 | Order of gestures taught in the first 60 minutes |

---

## 8. New constants (proposed)

All are tuned with the G3 gesture tests and the ages 4-6 playtests; none are economy-related.

| Constant | Value | Note |
|---|---|---|
| `TAP_SLOP` / easy | 10 / 16 dp | |
| `DRAG_SLOP_CAM` / easy | 10 / 16 dp | the plan only gives the object threshold |
| `DOUBLE_TAP_MS` / `DOUBLE_TAP_DIST` | 300 ms / 24 dp | |
| `CYCLE_MIN_MS` | 300 ms | separates double tap from selection cycling |
| `PINCH_START` / `TWIST_START` (easy) / `TILT_START` | 12 dp / 8° (12°) / 12 dp, 30°, 6 dp | |
| `PINCH_MIN_SPAN` | 8 dp | |
| `FINGER_OFFSET` easy | 64 dp | the plan gives 48 dp |
| Offset fade zone | top 96 dp | |
| `EDGE_ZONE` / tablet | 48 / 64 dp; speed 0.3..1.2 screens/s | |
| `PICK_TOLERANCE` / easy | 12 / 20 dp | |
| `MIN_PICK_SIZE` / easy | 44 / 56 dp | |
| Minimum contact duration | 30 ms | |
| Repeat guard | 150 ms | |
| Dead contact | 2 s motionless + at the edge | |
| System gesture strips | bottom 16 dp, side 20 dp (Android), tablet bottom 24 dp | |
| Palm rejection | contact radius > 30 dp or <= 8 dp from the edge | |
| Tracked finger count | 2 | |
| Ring: button / radius | 56 dp / 88 dp (easy 64 / 104) | |
| Handle: visual / touch | 28 / 48 dp | |
| Catalog tile | 72 dp (easy and tablet 96) | |
| Confirm-cancel spacing | >= 24 dp | |
| Bottom sheet max width (tablet) | 560 dp | |
| Haptic rate limits | tick 12 / s, total 20 / s | |
| Haptic patterns | §3.10 table (23 events) | each of the ten states distinct |
| "Small hands assist" | 300 ms, 10 dp; off by default | deviates from plan Rule 3; requires an ADR |
| One-handed mode zone | bottom 45% of the screen | |
| Input latency target | <= 2 frames | |
