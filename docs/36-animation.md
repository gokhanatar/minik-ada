# 36 — Animation (procedural)

> Scope: 1.0 = pose key system, procedural walk/run/idle, blend layers, secondary motion, facial expressions, the 1.0 clip list, building/object animations, reduced motion | 1.1–1.2 = Scene mode poses, camera path mapping for the orbit clip, house interior clips | online (1.5+) = no change (the same clips play locally during visits) | 2.0 = `rigVersion` 2 clips (tail, wings)

## 1. Purpose and principles

All motion is generated from code and data; no external animation files (FBX, glTF clips, motion capture) are imported (K13). Animation comes from two sources: **pose keys** (data: joint angles + easing curves) and **generators** (code: phase-based walk, breathing, springs).

Principles:

1. **Toy feel.** Squash and stretch, 0.2–0.35 s transitions, an elastic finish (plan §6). Realistic motion is not the goal; readable, cheerful, exaggerated motion is.
2. **Every clip works with every outfit.** Clips drive only the skeleton; the fit test (docs/13 §6) checks the most extreme poses.
3. **Data, not code.** A new activity animation = a new pose key file. No code is written unless a new generator is needed.
4. **Animation is not game state.** Clip time, blend weights and spring positions live on the render side; they are not saved and do not affect the deterministic core. The core only holds "which state/clip".
5. **No waiting.** No animation holds the player for longer than 4 s; every celebration longer than 1 s can be skipped with a tap (K15).
6. **Within budget.** 6 skinned characters on the min device; animation's CPU share <= 1 ms per frame (§3.10).
7. **Reduced motion is respected.** When the setting is on, bounce, sway and camera shake are turned off; motion that carries information stays in simplified form.

## 2. Decisions

| Decision | Outcome in this document |
|---|---|
| K13 | Clips are pose key data + generators; no external animation assets. The risk (lifeless feel) is evaluated at gate G6; if needed, outside help is brought in only for writing pose keys, and the format does not change. |
| K8 | Angles in keys are 1-degree integers, position offsets are integer ab (sub-units), time is integer ms. Interpolated values are floating point in the renderer. |
| K15 | Construction, upgrades and crafting resolve instantly; animation is only a celebration (2–4 s, skippable). The result is written to the state before the animation starts. |
| K18 | Animation is a storytelling tool: the tutorial, invalid placement, locks and missing materials are explained through motion. |
| K7 | No real-time physics. The spring/pendulum solver is purely visual secondary motion. |
| Plan §7.6 | Skinned characters: min 6, mid 10, flagship 12. Breakdown in §3.10. |
| Plan §4.11 Animate | At most 8 moving parts per creation; behavior parameters in §3.9. |

## 3. Rules and flows

### 3.1 Pose key data format

A clip is a time-ordered list of pose keys. Each key holds **delta** angles relative to the rest pose; a bone that is not specified keeps its value from the previous key.

| Field | Type | Description |
|---|---|---|
| `id` | ID | `anim.<category>.<name>_nn` |
| `rigVersion` | integer | skeleton version (docs/12) |
| `kind` | enum | `clip` (keyed), `pose` (single key), `gen` (generator parameters) |
| `loop` | enum | `once`, `cycle`, `pingpong`, `hold` (stay on the last key) |
| `durationMs` | integer | clip duration |
| `layer` | enum | `base`, `upper`, `additive`, `face` |
| `mask` | enum | `full`, `upper`, `arms`, `arm_S`, `arm_D`, `head`, `legs` |
| `keys[]` | list | pose keys |
| `keys[].t` | ms | key time |
| `keys[].ease` | enum | the curve used when **arriving at** this key |
| `keys[].bones` | map | bone -> `[x, y, z]` degrees (Euler, order Y-X-Z: twist, forward pitch, side tilt) |
| `keys[].root` | object | `pos: [x, y, z]` ab, `yaw` degrees, `scale: [sx, sy, sz]` percent |
| `keys[].face` | ID | facial expression (§3.7) |
| `events[]` | list | `{t, type: sfx / vfx / prop / haptic / reward, id}` |
| `props[]` | list | `{frame, item, from, to}` the held object and the range in which it is visible |
| `entry` / `exit` | ID | entry and exit clips (for three-part activities such as sitting) |
| `contacts[]` | list | `{frame, target: point / ground, from, to}` foot or hand pinning range |
| `fitPose` | ID | the fit test pose that corresponds to this clip's most extreme key (docs/13 §6.3) |

**Easing curves (a named set; no free-form curves)**

| Name | Behavior | Typical use |
|---|---|---|
| `linear` | linear | constant speed within a loop |
| `in` | slow start | start of a fall |
| `out` | slow finish | sitting, reaching |
| `inOut` | both ends soft | most transitions |
| `backOut` | overshoots the target by 10% and comes back | elastic finish, the "pop" |
| `backIn` | pulls back and launches | wind-up before a jump |
| `bounce` | settles with 2 bounces | a falling box, an object landing on the ground |
| `spring` | damped oscillation (2 peaks) | end of a wave, a swinging sign |
| `step` | instant | facial expression, blinking |

**Interpolation:** between two keys, bone rotation is computed with quaternion spherical interpolation using the `ease` curve. Euler angles are only the authoring format; they are converted to quaternions at load time (no gimbal issues). Position and scale use linear interpolation + `ease`.

**Example (reading activity loop)**

```json
{
  "id": "anim.activity.read_01",
  "rigVersion": 1,
  "kind": "clip",
  "loop": "cycle",
  "durationMs": 3200,
  "layer": "base",
  "mask": "full",
  "entry": "anim.activity.read_in_01",
  "exit": "anim.activity.read_out_01",
  "fitPose": "pose.fit.read",
  "keys": [
    { "t": 0, "ease": "inOut",
      "bones": { "spine": [0, 6, 0], "chest": [0, 8, 0], "neck": [0, 10, 0], "head": [0, 15, 0],
                 "upperArm_S": [20, -35, 0], "foreArm_S": [0, -85, 0],
                 "upperArm_D": [-20, -35, 0], "foreArm_D": [0, -85, 0] },
      "face": "face.focus" },
    { "t": 1400, "ease": "inOut", "bones": { "head": [-6, 17, 0] } },
    { "t": 1600, "ease": "backOut", "bones": { "hand_D": [0, 0, 25] } },
    { "t": 2000, "ease": "out", "bones": { "hand_D": [0, 0, 0], "head": [6, 15, 0] } },
    { "t": 3200, "ease": "inOut", "bones": { "head": [0, 15, 0] } }
  ],
  "events": [ { "t": 1650, "type": "sfx", "id": "sfx.char.page_turn_01" } ],
  "props": [ { "frame": "el_S", "item": "prop.char.book_01", "from": 0, "to": 3200 } ]
}
```

**Pose validator (for every key, during the content build):**

1. Within the joint limits (docs/13 §3.2).
2. The sole of the foot does not go below the ground (if `contacts` is present, the pinned foot stays within +/-1 ab).
3. The hand/forearm capsule does not penetrate the torso and head capsules by more than 3 ab.
4. In `cycle` clips, the first and last keys are equal.
5. Key count <= 24; duration 200–6,000 ms.
6. The clip declares a `fitPose`, and its most extreme key deviates by no more than 15 degrees per joint from the declared fit pose; if it does, a new pose is proposed for the fit pose list.

### 3.2 Blend architecture

Four layers per character, evaluated bottom to top:

| Layer | Content | Blending |
|---|---|---|
| `base` | locomotion (idle, walk, run) or a full-body activity | crossfade on state transitions |
| `upper` | upper-body overlay (waving, carrying, pointing, a book while walking) | masked; weight 0..1 |
| `additive` | breathing, residual bounce, look-at (head turns to a target), lean | additive |
| `face` | expression + blinking | texture frame selection (`step`) |

**Crossfade durations**

| Transition | Duration | Curve |
|---|---|---|
| idle <-> walk | 150 ms | `inOut` |
| walk <-> run | 200 ms | `inOut` |
| locomotion -> activity entry | 200 ms | `out` |
| activity exit -> idle | 250 ms | `inOut` |
| any -> celebration | 100 ms | `backOut` |
| between idle variants | 400 ms | `inOut` |
| interruption by a player tap | 100 ms | `out` |
| all, with reduced motion on | 0–80 ms | `linear` |

Rules:

- At most 2 `base` sources are blended at once (during a transition). If a third request arrives, the transition target is changed; requests are never stacked.
- On walk <-> run transitions the phase is synchronized (both generators share the same `phase` value) -> no foot sliding.
- The `upper` overlay is soft-masked along the spine: `chest` 1.0, `spine` 0.5, `hips` 0.
- **Look-at:** `head` + `neck` turn toward a target (the object the player touched, an approaching resident, a newly placed object) within +/-60 degrees horizontally and +/-25 degrees vertically; spring constant 0.18 s. If the activity clip keys `head`, the look-at weight drops to 0.3.
- **Breathing:** `chest` scale y 100% -> 102%, 3.2 s sine; `upper` arms 1 degree.
- The blend result is clamped to the joint limits (blending two valid poses can exceed a limit).

### 3.3 Locomotion generators (phase-based)

Walking and running are not keyed; they are generated by formula from `phase` (0..1). The phase advances by **distance traveled**: `phase += distance moved / cycle distance`. The feet do not slide even when the speed changes.

| Parameter | Walk (`anim.move.walk`) | Run (`anim.move.run`) |
|---|---|---|
| Speed | 24 units/s (1.5 cells/s) | 48 units/s (3 cells/s) |
| Cycle distance (two steps) | 192 ab (12 units) | 288 ab (18 units) |
| Cycle duration | 0.50 s | 0.375 s |
| Thigh swing `A_thigh` | 30 degrees | 45 degrees |
| Knee bend peak `A_knee` | 50 degrees | 85 degrees |
| Ankle compensation | -thigh x 0.5 | -thigh x 0.4 |
| Arm swing `A_arm` | 25 degrees (opposite to the leg) | 40 degrees, elbow bent 70 |
| Body bob | 4 ab, 2 peaks per cycle | 8 ab, 2 peaks |
| Torso forward lean | 3 degrees | 10 degrees |
| Hip side sway | 3 degrees | 4 degrees |
| Torso twist | 5 degrees (matched to the arms) | 8 degrees |
| Head stabilization | -0.6 of the torso twist | -0.6 |
| Squash/stretch (root scale y) | 98%..102% | 95%..105% |

**Formulas** (`p = 2 x pi x phase`; for the left (S) leg; the right (D) leg uses `p + pi`)

```
thigh.pitch   = A_thigh x sin(p)
knee.bend     = A_knee x max(0, sin(p - pi/2))^1.5          # swing phase only
ankle.pitch   = -thigh.pitch x comp + 8 x max(0, sin(p + pi/3))   # heel strike
upperArm.pitch = -A_arm x sin(p)                             # opposite to the leg on the same side
root.y        = -bob x |sin(p)| + bob / 2
hips.side     = A_hip x sin(p)
spine.twist   = A_twist x sin(p),  head.twist = -0.6 x spine.twist
root.scaleY   = 1 + s x cos(2p)                              # s = 0.02 walk, 0.05 run
```

**Walk style variants** (Affinity L9 rewards, docs/12): the same generator with a different parameter set + a small `additive` clip. Example: skipping walk = bob 9 ab + arm swing 35; hands-behind-the-back walk = `upper` overlay + arm swing 0.

**Turning:** when the character changes direction, the root `yaw` turns at 540 degrees/s; for turns larger than 120 degrees, a 120 ms "pivot" hop is added.

**Start/stop:** starting reaches speed in 120 ms (a slight lean back with `backIn`); stopping takes 160 ms + a forward `backOut` flex.

**Slopes and steps:** on a ramp (neighboring cell difference of 1 level), the root `y` follows the terrain height; the torso leans 6 degrees into the slope. Foot placement correction (a two-bone solver) runs only on mid and flagship devices and only on the player character; it is absent on the min device.

**Idle (`anim.idle.base`):** a mix of generator and keys. Breathing (additive) + a small random motion every 4–7 s (shifting weight, looking around, fixing hair). The randomness is seeded on the render side; it is independent of the core.

### 3.4 Squash and stretch

**Volume preservation:** if `scaleY = s`, then `scaleX = scaleZ = 1 / sqrt(s)`. Scale is applied at the root (character) or at the object's bottom-center pivot; it does not affect the scale in game state (K8, 0.25 steps), it is only a render transform.

| Event | Keys (scale y) | Duration | Curve |
|---|---|---|---|
| Object placement ("pop") | 0.80 -> 1.12 -> 1.00 | 250 ms | `backOut` |
| Object selection (pick up) | 1.00 -> 1.10, 6 ab up | 120 ms | `out` |
| Drop canceled (returns to its old spot) | 1.00 -> 0.92 -> 1.00 | 200 ms | `spring` |
| Invalid placement attempt | horizontal shake +/-4 degrees x 2 | 240 ms | `spring` |
| Character jump takeoff | 0.85 -> 1.15 | 140 ms | `backIn` |
| Character landing | 1.15 -> 0.88 -> 1.00 | 220 ms | `backOut` |
| Button press (UI) | 0.92 -> 1.04 -> 1.00 | 180 ms | `backOut` |
| Gathering (material pops out) | 0.00 -> 1.20 -> 1.00 + arc trajectory | 350 ms | `backOut` |
| Petting an animal | 0.94 -> 1.06 -> 1.00 | 300 ms | `spring` |

Limit: no squash/stretch scale goes below 0.75 or above 1.25 (so the object's identity is not lost). With reduced motion, a 120 ms opacity/brightness transition replaces the scale animation.

### 3.5 Activity animation list (1.0)

Three-part activities consist of `_in`, loop and `_out` clips; they appear as a single row in the table. Duration is the loop duration.

**Locomotion and basics (8)**

| ID | Type | Duration | Note |
|---|---|---|---|
| `anim.idle.base` | generator + keys | - | |
| `anim.move.walk` | generator | 0.50 s | |
| `anim.move.run` | generator | 0.375 s | |
| `anim.move.turn_pivot` | clip | 120 ms | |
| `anim.move.carry` | upper | - | carrying overhead after gathering |
| `anim.move.stuck` | clip | 800 ms | unreachable target; shrug + pictogram |
| `anim.move.step_aside` | clip | 300 ms | stepping out of the placement ghost |
| `anim.move.poof` | clip + vfx | 400 ms | relocating with a dust cloud |

**Activities (24)**

| ID | Point type | Duration | Held object | Fit pose |
|---|---|---|---|---|
| `anim.activity.sit` | sit | hold | - | `sit_chair` |
| `anim.activity.sit_ground` | sit | hold | - | `sit_ground` |
| `anim.activity.read` | read | 3.2 s | book | `read` |
| `anim.activity.inspect` | inspect | 2.0 s | - | `bend` |
| `anim.activity.eat` | eat | 2.4 s | spoon/bite | `read` |
| `anim.activity.drink` | eat | 2.0 s | cup | `hands_face` |
| `anim.activity.cook` | cook | 2.8 s | pan | `reach` |
| `anim.activity.play_music` | music | 2.4 s | instrument (3 variants: string, percussion, wind) | `reach` |
| `anim.activity.dance` | dance | 2.0 s | - | `cheer` |
| `anim.activity.exercise` | exercise | 2.4 s | - | `squat` |
| `anim.activity.ball_kick` | play | 1.6 s | ball | `run` |
| `anim.activity.ball_throw` | play | 1.6 s | ball | `cheer` |
| `anim.activity.racket` | play | 1.6 s | racket | `twist` |
| `anim.activity.swim` | swim | 2.0 s | - | `reach` |
| `anim.activity.craft` | craft | 1.6 s | hammer | `reach` |
| `anim.activity.gather_chop` | gather | 1.2 s | axe | `twist` |
| `anim.activity.gather_mine` | gather | 1.2 s | pickaxe | `bend` |
| `anim.activity.gather_pick` | gather | 1.0 s | - | `bend` |
| `anim.activity.garden` | garden | 2.4 s | watering can | `bend` |
| `anim.activity.experiment` | experiment | 2.8 s | test tube | `hands_face` |
| `anim.activity.stargaze` | observe | 3.2 s | - | `look_up` |
| `anim.activity.paint` | paint | 2.8 s | brush | `reach` |
| `anim.activity.fish` | fish | 3 stages | fishing rod | `reach` |
| `anim.activity.sleep` | sleep | 3.2 s | - | `sleep_side` |

**Reactions, celebrations, social (12)**

| ID | Duration | Trigger |
|---|---|---|
| `anim.react.celebrate_small` | 1.0 s | building placed, crafting |
| `anim.react.celebrate_big` | 2.0 s | level up, parcel unlocked, creation finished |
| `anim.react.mirror` | 2.4 s | first outfit change (Wow moment 2) |
| `anim.react.wave` | 1.2 s (upper) | greeting a resident, camera focus |
| `anim.react.point` | 1.0 s (upper) | tutorial guidance |
| `anim.react.think` | 1.6 s | missing materials |
| `anim.react.clap` | 1.2 s | resident story step |
| `anim.react.surprise` | 0.8 s | discovery |
| `anim.react.photo` | 1.4 s | taking a photo |
| `anim.react.pet` | 1.6 s | petting an animal |
| `anim.react.give` | 1.2 s | delivering a request |
| `anim.react.nod` | 0.6 s | confirmation |

**Affinity rewards (docs/12 §3.7): 10 idle variants + 10 emotes + 10 master clip variants + 10 photo poses + 10 walk styles = 50 items.** Walk styles are parameter sets (not clips); master clips are versions of the corresponding activity clip that differ in 2–4 keys.

**Basic photo poses (6):** waving, hands on hips, jumping, sitting, "both hands up" instead of a peace sign (culture-neutral), thinker. Total poses: 6 basic + 10 Affinity.

**Total 1.0 content:** 8 + 24 (about 50 files with entry/exit) + 12 + 50 + 6 = about 125 clip/pose/parameter files. NPC and animal clips are listed in docs/20 and docs/21; NPCs use a subset of this list.

### 3.6 Secondary motion (spring solver)

The `hair_a`, `hair_b`, `hem` and `dangle` bones are not keyed. Each is a damped pendulum that reacts to its parent's motion.

| Bone | Spring frequency | Damping | Angle limit | Gravity influence |
|---|---|---|---|---|
| `hair_a` | 3.0 Hz | 0.55 | +/-20 degrees | medium |
| `hair_b` | 2.2 Hz | 0.45 | +/-30 degrees | high |
| `hem` | 2.5 Hz | 0.60 | +/-18 degrees | medium |
| `dangle` | 1.8 Hz | 0.40 | +/-25 degrees | high |

- Semi-implicit Euler, fixed 30 Hz substep; stable regardless of frame time.
- No collision; the angle limit and fit test M7 (docs/13 §6.1) prevent penetration.
- On teleport/state jumps (poof, photo pose), the springs are reset instantly.
- Reduced motion: amplitude x 0.3.
- On the min device it runs only on the player character and the 2 nearest characters; on the others the bones stay at their rest angle.
- Small danglers such as earrings and skirt-tip ornaments sway with a single sine in the vertex shader (no bones).

### 3.7 Facial expressions

The face is a texture, not geometry (face atlas; docs/13 §3.9). Expression = eye frame + mouth frame + optional brow offset.

| Expression | Eyes | Mouth | Use |
|---|---|---|---|
| `face.neutral` | open | flat slight smile | default |
| `face.happy` | curved | wide smile | celebration, reward |
| `face.focus` | half-squinted | small flat | reading, crafting, experimenting |
| `face.surprise` | big round | round | discovery |
| `face.sleepy` | closed line | small | sleep |
| `face.think` | looking up | shifted to the side | missing materials, idea |
| `face.effort` | squeezed | open | sports, gathering |
| `face.yum` | curved | cheeks full | eating |

- Blinking: random interval of 2.5–5.5 s, 120 ms, `step`; not used with the `sleepy` and `happy` expressions.
- There are no sad, angry or scared expressions (pillar 4: no punishment). A "that didn't work" moment is conveyed with `think`.
- The eye part (docs/13 eye slot) provides all the expression frames in its own style: 8 frames per eye; the atlas is generated from code with `tools/icon-forge`.

### 3.8 Building and island animations

Buildings have no skeleton. Motion is done with **node animation** (rigid transforms of object parts) and the vertex shader.

**Unboxing (new building; Wow moment 3) — 2.4 s total, skippable with a tap**

| Stage | Duration | Motion |
|---|---|---|
| 1 Box drops | 400 ms | falls from 3 cells up, `bounce`; dust cloud |
| 2 Box wiggles | 300 ms | +/-5 degree shake x 2, `spring` |
| 3 Flaps open | 300 ms | four flaps open outward 110 degrees, `backOut` |
| 4 Building rises | 800 ms | sections scale 0 -> 1.1 -> 1.0 in order from bottom to top (each section delayed 80 ms), `backOut` |
| 5 Box folds away, confetti | 600 ms | the box flattens and disappears; paper confetti; character plays `celebrate_small` |

The building's function is active before stage 1 starts (the state is already written); if the animation is skipped, it jumps straight to the final state.

**Upgrade (Wow moment 4) — 2–4 s, skippable:** the old silhouette folds back into a box (600 ms) -> the box grows once and shakes (400 ms) -> the new silhouette rises section by section (800–1,600 ms; the section count increases with level) -> lights turn on + confetti (600 ms). For the L4 specialization, the box cycles between two colors and takes on the chosen color.

**Other island animations**

| Event | Animation | Duration |
|---|---|---|
| Parcel unlock (Wow moment 5) | the fog curtain pulls from the edges to the center, ground tiles "pop" in a wave (40 ms delay per tile) | 1.8 s, skippable |
| Upgrade preview ghost | new silhouette semi-transparent, slow 1.5 s breathing (scale 100%..102%) | loop |
| Selected object | rises 6 ab, base ring spins | loop |
| Ready/interactive building | roof ornament/sign sways 3 degrees | 2.4 s loop |
| Missing materials | the confirm button "sleeps" (slow breathing); jumps when there is enough | loop |
| Resource node full (tree, rock) | faint glow + leaf/pebble hop | every 3 s |
| Gathering | resource squash 0.85 -> 1.0; material arcs to the HUD | 350 ms |
| Night lights (Wow moment 8) | light-emitting objects turn on 60 ms apart, in order of proximity to the camera | on the phase transition |
| Creation plaque stamping (Wow moment 6) | the plaque drops, two hammer blows, `bounce` | 1.2 s |
| Sending to the Recycle Bin | the object shrinks and arcs into the bin | 300 ms |
| Undo | the object returns to its old spot with `spring` | 200 ms |

**Ambient (vertex shader; no CPU cost)**

| Element | Method | Parameter |
|---|---|---|
| Leaf/grass sway | sine proportional to vertex height + wind phase | amplitude 2–6 ab, 0.8 Hz |
| Water surface | sum of two-directional sines + shoreline foam UV scroll | amplitude 1 ab |
| Flag/laundry | wave traveling along x | amplitude 4 ab |
| Smoke/steam | particles (budget: docs/37) | |
| Bird flock | 5–9 rigid birds on a single curve, wings in the vertex shader | a pass every 40–70 s |
| Rain puddles | a gloss mask grows in the ground paint layer | rain phase |

### 3.9 Animate behaviors (creation parts)

The behavior definition and UI are in docs/14; the animation parameters are here.

| Behavior | Motion | Parameter range |
|---|---|---|
| spin | constant speed around an axis | 15 / 30 / 60 / 120 degrees/s; direction |
| sway | pendulum | amplitude 5 / 10 / 20 degrees; period 1 / 2 / 4 s |
| bounce | vertical bounce + squash | height 4 / 8 / 16 units; period 0.6 / 1.2 s |
| blink | brightness/light on-off | period 0.5 / 1 / 2 s; soft/sharp |
| open/close (on tap) | hinge 0 -> 90 degrees or slider | `backOut`, 300 ms |
| emit particles | confetti / sparkle / bubbles | 4–12 particles/s |
| make sound | no animation; 120 ms "pop" scale | - |

- At most 8 moving parts per creation (plan §4.11); moving parts stay as separate nodes when baked.
- The volume swept by a moving part is not included in placement collision (only the rest volume); visual clipping is accepted.
- All Animate motion is driven from a single shared clock; at most 64 active Animate nodes on screen at once, and any beyond that are frozen starting from the farthest.
- Reduced motion: spin and sway speed is halved; blink is forced into soft mode (photosensitivity: no blinking above 3 Hz in any mode).

### 3.10 Budgets and quality tiers

**Skinned character breakdown (plan §7.6 totals)**

| Device | Total | Player | NPC | Animal |
|---|---|---|---|---|
| Min | 6 | 1 | 3 | 2 |
| Mid | 10 | 1 | 6 | 3 |
| Flagship | 12 | 1 | 8 | 3 |

NPCs/animals over budget that are in the visible area are drawn as a **static pose**: a single-frame baked mesh sitting, sleeping or standing (no skeleton, no skinning). Selection priority: player > NPC carrying a request > proximity to the camera.

**Update tiers**

| Tier | Condition | Pose update | Secondary motion | Face |
|---|---|---|---|---|
| Near | <= 10 cells from the camera target | every frame | yes (3 characters on the min device) | yes |
| Mid | 10–24 cells | 15 Hz, last pose on in-between frames | no | expression only, no blinking |
| Far / overview | > 24 cells or island overview | static pose | no | no |
| Off-screen | outside the frustum | none | none | none |

**Numeric budgets**

| Item | Min | Mid | Flagship |
|---|---|---|---|
| Animation CPU (all characters, per frame) | <= 1.0 ms | <= 1.0 ms | <= 1.2 ms |
| Pose evaluation per character | <= 0.12 ms | <= 0.08 ms | <= 0.06 ms |
| Active node animations (buildings, objects, excluding UI) | 32 | 48 | 64 |
| Active Animate nodes | 24 | 48 | 64 |
| Concurrent unboxing/upgrade sequences | 1 (the others do not queue; they jump straight to the final state) | 2 | 2 |
| Clip data (total, uncompressed JSON) | <= 400 KB | same | same |
| Keys per clip | <= 24 | same | same |
| Animation-related memory allocations per frame | 0 | 0 | 0 |

- Skinning runs on the GPU; bone matrices are 24 x 12 floats per character (a single texture row).
- Clips are converted to quaternion arrays at load time and shared; only playback state is kept per character.
- Graceful degradation order on thermal throttling/FPS drops: turn off secondary motion -> mid tier at 10 Hz -> near tier radius 6 cells -> turn off the ambient bird flock.

### 3.11 Reduced motion

| Element | Normal | Reduced motion |
|---|---|---|
| Crossfade | 100–400 ms | 0–80 ms |
| Squash/stretch | on | off (opacity/brightness transition) |
| Unboxing / upgrade | 2.4 s sequence | 400 ms soft fade-in + a single confetti burst |
| Secondary motion | full | amplitude x 0.3 |
| Ambient sway | full | amplitude x 0.5 |
| Walk bob | 4 ab | 1 ab |
| Camera shake | none (in no mode) | none |
| Blinking/flashing | <= 3 Hz | soft, <= 1 Hz |

### 3.12 Authoring flow (adding a new clip)

1. In the Geo Studio "Poz" ("Pose") tab, joints are set with sliders (limits are enforced); keys are added to the timeline; each key's curve is chosen from the named set.
2. The file is saved as `content/anim/anim.<category>.<name>_nn.json`.
3. `pnpm content:build` -> pose validator (§3.1).
4. `pnpm fit:test --clip <id>` -> the clip's most extreme key is measured against the full set of existing pairwise part combinations (docs/13 §6).
5. A preview sheet (clip x 3 outfits x 2 angles, filmstrip) is generated; the product owner approves it.
6. The ID is added to the activity/Affinity definition.

## 4. Data

Schemas in docs/47 (`AnimClip`, `AnimGenParams`, `FaceSet`). A sample clip is in §3.1. Additional examples:

**Generator parameter file**

```json
{
  "id": "anim.move.walk",
  "rigVersion": 1,
  "kind": "gen",
  "generator": "locomotion",
  "params": {
    "speed": 24, "cycleDist": 192,
    "thigh": 30, "knee": 50, "ankleComp": 0.5,
    "arm": 25, "elbow": 10,
    "bob": 4, "lean": 3, "hipSway": 3, "twist": 5, "headComp": -0.6,
    "squash": 0.02
  }
}
```

**Walk style (parameter diff)**

```json
{
  "id": "anim.walk.creative_01",
  "kind": "gen",
  "base": "anim.move.walk",
  "override": { "bob": 9, "arm": 35, "squash": 0.04 },
  "additive": "anim.add.skip_hop_01"
}
```

**Node animation (building section)**

```json
{
  "id": "anim.node.unbox_section",
  "kind": "node",
  "durationMs": 320,
  "keys": [
    { "t": 0,   "scale": [0, 0, 0] },
    { "t": 220, "ease": "backOut", "scale": [110, 110, 110] },
    { "t": 320, "ease": "inOut",   "scale": [100, 100, 100] }
  ]
}
```

**Runtime (not saved):** `AnimState{charId, baseClip, baseTime, blendFrom, blendT, upperClip, upperWeight, lookTarget, face, springs[4]}`.

**Held in the core (saved):** only the character state (`Idle`, `Activity{activityId, pointId}` ...; docs/12 §3.4). Clip time is not saved; on load, an activity starts from `Idle`, not from the beginning of the clip.

## 5. Failure cases

| Case | Cause | Prevention | Detection | Recovery |
|---|---|---|---|---|
| Clip ID not found | content error, missing pack | reference check in the content validator | load | fall back to the base clip for the category: `idle.base`, `move.walk`, `activity.generic` (small motion with hands in front) |
| `rigVersion` mismatch | old clip | version check at build time | load | the clip is skipped, base clip used |
| A key exceeds a joint limit | authoring error | the pose validator breaks the build | CI | still clamped to the limit at runtime |
| Blend result out of limits | blending two extreme poses | - | per-frame clamping | clamp to the limit |
| NaN quaternion / transform | zero-length axis, corrupt data | integer inputs; load validation | per-frame check (developer build) | the bone is set to the rest pose; the clip is blacklisted and logged |
| Spring explosion | very long frame (returning from background) | fixed substep, substep count capped at 4 | angle limit exceeded | the spring is reset |
| Foot sliding | phase advanced by time instead of distance | phase advances only by distance | visual test (footprint drift measurement) | - |
| Animation state stuck (activity never ends) | missing `exit` clip, missed event | state duration cap = clip duration + 1 s | watchdog timer (an animation watchdog only; not a game timer) | state forced to `Idle`; the reward was already completed in the core |
| App closed during unboxing | lifecycle | state is written before the animation | - | on launch the building appears in its final state |
| Celebration pile-up | many rewards in a row | celebration queue holds at most 1; a new one replaces the old | - | - |
| Budget overrun (too many characters) | crowded scene | tiers + static pose | frame time monitoring | graceful degradation (§3.10) |
| Held object stuck in hand | clip interrupted, the `props` end did not fire | object visibility is reset on state entry/exit | - | all held objects are hidden on state change |
| Photosensitivity | Animate parameter | 3 Hz cap in the schema | content validator | - |
| Information lost with reduced motion | a state was conveyed only through motion | every state is also conveyed with a pictogram + sound | accessibility test | - |

## 6. Tests and acceptance criteria

**Unit**

- Easing curves: endpoints (0 -> 0, 1 -> 1), `backOut` peak value 1.10 +/-0.01.
- Euler -> quaternion conversion and spherical interpolation; no flipped rotation (shortest arc).
- Walk generator: phase 0 and 1 give the same pose; left/right symmetry (phase + 0.5 mirrored).
- Volume preservation: volume within +/-1% across squash scales.
- Spring solver: stable across a 5 s frame skip.

**Content validation (CI)**

- All clips pass the pose validator (§3.1, 6 rules).
- The clip for every activity definition and the clip/pose for every Affinity reward exist.
- Total clip data <= 400 KB.

**Fit test link**

- Every clip has a `fitPose` mapping; an extreme pose without a mapping is a CI warning, a 15-degree deviation is a CI error.

**Visual**

- Foot sliding: in walk and run, the world-position drift of the planted foot <= 3 ab (headless measurement, 5 speed values).
- Filmstrip regression: 20 base clips x 6 frames of golden images.
- Unboxing and upgrade sequences have the correct section order on all 24 buildings (automated: every section ends at scale 1.0).

**Performance**

- Min device profile: 6 skinned characters + 32 node animations, animation CPU <= 1.0 ms (p95).
- In a 30-minute run, 0 animation-related allocations and no memory growth.

**Accessibility**

- With reduced motion on, the §3.11 table holds; no blinking above 3 Hz (automated parameter check).

**Playtest / quality decision (G6)**

- In an 8-person playtest, at least 6 positive answers to "does the character feel alive?"; otherwise, per plan §8, a decision on outside help for pose key authoring.
- Ages 4–6: a child can name what the character is doing (reading, eating, sleeping) from the animation (4 of 5 children, 5 of 6 activities).

**Acceptance criteria**

1. The 1.0 clip list (§3.5) is complete and validated.
2. No animation holds the player longer than 4 s; every celebration longer than 1 s is skippable.
3. All budgets hold on all three device tiers.
4. No animation time in the save file; the save-load byte-equality test passes independently of animation state.

## 7. Dependencies

| Document / system | Relationship |
|---|---|
| docs/12 | skeleton, character state machine, activity and Affinity definitions |
| docs/13 | joint limits, attachment frames (held objects), fit test poses, face atlas |
| docs/20, docs/21 | NPC and animal clips, use of static poses |
| docs/10–11 | building section structure (unboxing order), upgrade silhouettes |
| docs/14 | Animate behaviors, keeping moving parts separate when baked |
| docs/15 | motion language of placement states |
| docs/34 | sounds tied to animation events |
| docs/35 | motion style, VFX |
| docs/37 | frame, draw call and particle budgets; quality tiers |
| docs/44 | reduced motion setting |
| docs/48 | content build, Geo Studio pose editor |
| `packages/render` | blending, spring solver, node animation |

## 8. New constants (proposed)

Motion numbers are tuned in the G6 playtest; speeds are an input to the economy simulator's session pacing.

| Constant | Value | Note |
|---|---|---|
| Euler order | Y-X-Z | authoring format |
| Easing set | 9 named curves | |
| `backOut` overshoot | 10% | |
| Keys / duration per clip | <= 24 / 200–6,000 ms | |
| Walk: speed, cycle distance | 24 units/s, 192 ab | shared with docs/12 |
| Run: speed, cycle distance | 48 units/s, 288 ab | |
| Walk/run parameter table | §3.3 | |
| Turn speed | 540 degrees/s | |
| Crossfade durations | §3.2 table | |
| Look-at limit | horizontal 60, vertical 25 degrees; spring 0.18 s | |
| Breathing | 102%, 3.2 s | |
| Squash/stretch limit | 0.75..1.25 | |
| Squash event table | §3.4 | |
| Spring parameters | §3.6 table | 30 Hz substep |
| Number of facial expressions | 8 | 8 frames per eye |
| Blink interval | 2.5–5.5 s, 120 ms | |
| Unboxing total | 2.4 s (5 stages) | plan: 2–4 s |
| Parcel unlock | 1.8 s | |
| Animate parameter sets | §3.9 | 3 Hz blinking cap |
| Active Animate nodes | 24 / 48 / 64 | |
| Skinned character breakdown | min 1+3+2, mid 1+6+3, flagship 1+8+3 | matches the plan totals |
| Update tiers | 10 / 24 cells; mid 15 Hz | |
| Animation CPU | <= 1.0 ms (min) | |
| Clip data | <= 400 KB | |
| 1.0 clip/pose count | about 125 files | |
| Foot sliding threshold | 3 ab | |
