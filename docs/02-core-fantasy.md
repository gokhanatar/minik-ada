# 02 — Core Fantasy

> Scope: 1.0 main topic. Of the "Wow!" ("Vay!") moments, number 15 depends on online (1.5+), number 21 on the Master Works release (2.0; see `docs/63` §2), number 20 on the Island Diary (1.1), number 23 on the Living Creation feature (1.1), and number 19 on the built-in seasonal event (1.0). All others are in 1.0.

## 1. Purpose and principles

**Core fantasy:** I have a toy box; I build my own tiny world with the pieces inside it, and that world is alive.

**Core target sentence:** "A tiny world of my own." (Turkish: "Bana ait minik bir dünya.")

This document breaks the fantasy into testable parts, defines how the "toy box" philosophy applies to every area, and expands the brief's request for "at least 20 unforgettable moments" with trigger, presentation and audio detail.

Principles:

- The fantasy is three words: **mine**, **tiny**, **alive**. A feature that does not strengthen at least one of them does not serve the fantasy.
- The fantasy is not told, it is **lived**: no text (decision K18); a moment is built from image + motion + sound.
- A "Wow!" moment is the result of the player's **own action**; it is not a film to watch. No moment blocks input for longer than 3 seconds; all can be skipped with a tap.
- A moment is experienced **for the first time** once, then repeats in a shortened form; no moment is lost because it was missed (Pillar 4).

## 2. Decisions

| Decision | Effect on the fantasy |
|---|---|
| K20 | "Mine": basic parts are unlimited and free; creativity is never locked |
| K6, K7 | "Mine": your own object built from parts; the support rule is simple and predictable |
| K13, K19 | "Tiny": a single geometry language; the icon and the object are the same thing |
| K15 | "Toy": a toy does not make you wait; every confirmation gives an instant result |
| K16 | "Alive": the day/night cycle is not tied to real time; the Sky Dial is in the player's hands |
| K18 | The fantasy is built without reading |
| K14 | The inside of the box is safe: no strangers, no data |
| plan §3.15 | List of 21 "Wow!" moments (completed to 24 in this document; additions in §8) |

## 3. Rules and flows

### 3.1 Components of the fantasy

| Component | Player's inner voice | Carrying systems | Fantasy breakers (forbidden) |
|---|---|---|---|
| Ownership | "I made this; my name is on it." | Creation Editor, emblem and nameplate, Drawing Board, parcel choice, creations page in the Island Notebook | Imposed layout, the same island as everyone else, scoring creations |
| Toy box | "I opened the box; the pieces are in my hands." | Free basic parts, Free Workshop, buildings that come out of a box, open-and-modify | "I ran out of material" (for basic parts), paywall, waiting |
| Miniature | "A world in the palm of my hand." | Narrow FOV (25 degrees), tilt-shift, chubby proportions, overview camera | Realistic textures, huge empty spaces, hard shadows |
| Liveliness | "This place lives even when I'm not looking." | Residents and their schedule lines, animals, Living Creation (1.1), day/night, weather, ambient life | Static island, unresponsive objects, depleting meters |
| Growth | "Bigger and richer than yesterday." | Parcel unlocks, building silhouette changes, Island Diary (1.1) | Number increases only, resets |
| Trust | "I can't break it, I can't lose it." | Undo (100 steps per session, 200 in the editor), Recycle Bin (7 days, 200 items), 100% refund, autosave | Permanent deletion, a "wrong" sound, failure screens |
| Showing off | "Look what I made." | Photo mode, share card, Museum (1.1), Blueprint code, showing the device to the person next to you | Mandatory sharing, like counters, rankings |

### 3.2 Fantasy test

Three questions are asked for every new feature; at least one must be "yes" and none may be "harms it".

| Question | "Yes" example | "Harms it" example |
|---|---|---|
| Does this make the island more **mine**? | An emblem I drew myself on the nameplate | A "best island layout" suggestion that copies a ready-made template with one tap |
| Does this make the world more **tiny and tangible**? | The building comes out of a cardboard box | A full-screen, text-heavy statistics panel |
| Does this make the world more **alive**? | A resident sits on the bench I made | Wilting plants, a character who gets hungry |

It is applied together with the pillar test (`docs/03`): the fantasy test answers "why does it exist", the pillar test answers "how should it be".

### 3.3 Applying the "toy box" philosophy to each area

| Area | Rule | Concrete implementation | Details |
|---|---|---|---|
| Object design | Every object reads like a single-piece toy | 15% chubby proportions, rounded bevels, matte surfaces, palette atlas, readable silhouette | `docs/35` |
| Object design | Objects can be taken apart | Most ready-made catalog objects are assembled from the same parts; they open in the editor and can be modified | `docs/14` |
| UI | The UI is a toy too | Cream background, a single accent color (coral), two-tone filled clay-look icons, 64 dp core buttons | `docs/35`, `docs/44` |
| UI | Picked from a box | Catalog = real model renders arranged on shelves; shelves, not lists | `docs/13`, `docs/16` |
| Animation | Everything stretches | 0.2–0.35 s squash and stretch, elastic ending; a "pit" bounce on placement | `docs/36` |
| Animation | Buildings are not constructed, they **unbox** | Cardboard box -> parts jump into place in order (2–4 s, skippable) | `docs/10`, `docs/36` |
| Audio | Materials have sounds | Wood "tick", stone "tok", metal "ting", cloth "fsh"; pitch shifts slightly with placement height | `docs/34` |
| Audio | There is no "wrong" sound | A soft "didn't work" chime + an animation showing what to do | `docs/34` |
| Interaction | Hold first, then move | An object cannot be dragged before it is selected; when selected it lifts slightly and its shadow grows | `docs/19` |
| Interaction | It settles when released | Short vibration + "tick" when the magnet snaps; base glow on a valid spot | `docs/14`, `docs/15` |
| Building | Parts snap together | Socket magnet with a 12 px screen radius; snapping only in Easy Build | `docs/14` |
| Building | Nothing falls or disappears | An unsupported part becomes a purple ghost; the player decides | `docs/15` |
| Economy | The bottom of the box is never visible | Basic parts are unlimited; material is only for special families, furniture, decor and buildings | `docs/23` |

### 3.4 Small liveliness moments (ambient life)

The island moves even when the player does nothing. The small moments below carry the "alive" component. All are visual and audible; none produces rewards, penalties or quests.

| Moment | Trigger | Budget note |
|---|---|---|
| Character waves | Player idle for 8 s and the camera is looking at the character | Single clip |
| Leaves sway | Continuous; wind strength depends on the weather | Vertex shader; no extra draw calls |
| Water ripples | Continuous | Single material |
| A flock of birds passes | On day-phase changes and at random (seeded) intervals | 1 instanced group |
| Residents greet each other | When two NPCs meet in neighboring cells | At most 8 animated NPCs on screen |
| Evening lights come on | Sunset -> night transition | Night light budget (`docs/37`) |
| An animal sleeps | Animal has had no interaction for 60 s and a bed/shade is nearby | At most 3 active animals |
| Rain and puddles | Weather = rain | Within the particle budget |
| Character looks at a creation | First pass within 3 cells of a newly placed creation | Single clip |
| A resident uses a creation (Living Creation, 1.1) | The creation has an interaction point and the NPC schedule allows it | `docs/20` |
| A butterfly lands on a flower | Daytime, >= 3 flowers in the same parcel | Particles |
| Chimney smoke | House and Cafe, sunset and night | Particles |
| A fish jumps | Near the Pier, seeded random | Particles + sound |

Rule: at most 3 ambient moments play on screen at the same time; with the "reduced motion" setting, only the non-positional ones (light, color) remain.

### 3.5 "Wow!" moments: general rules

| Rule | Value |
|---|---|
| Input blocking | At most 3 s; after that the player is free and the presentation finishes in the background |
| Skipping | Any tap on the screen; the moment counts as "seen" |
| One-time full presentation | The full presentation of each moment plays once per save; later repeats use the "short presentation" (<= 1.5 s, no camera movement) |
| Queue | 1 moment at a time; if two moments collide, they play in priority order with at least 20 s between them |
| Context condition | Moments that need the camera start only in island view with no open panel; if the editor, photo mode or a menu is open, the moment is **deferred**, not cancelled |
| Music | During the presentation the music bus is ducked by 6 dB; the stinger plays on the event bus |
| Save | When the full presentation completes or is skipped, `wow.seen[id] = true`; an automatic frame goes to the Island Diary (1.1) for flagged moments |
| Reduced motion | No camera movement or screen shake; a 0.4 s crossfade instead; audio unchanged |
| Silent mode | If sound is off, a haptic equivalent plays for every accent; if haptics are also off, the visual duration is extended by 25% |
| Rewards | A "Wow!" moment does not hand out rewards itself; rewards come from the system that triggered it |
| Text | None. In moments that show a name (13, 14), the player's emblem and an optional written name are used |

### 3.6 "Wow!" moments: trigger, presentation, audio

Durations are for the "full presentation". Sound IDs are added to the `docs/34` sound dictionary.

#### First-session moments (1–6)

| # | Moment | Trigger | Presentation | Audio and haptics |
|---|---|---|---|---|
| 1 | The letter from the bottle and the island's first light | First tap on the bottle at first launch | The cork pops; the letter unfolds (a textless drawing: empty island -> full island); the fog clears; a sunbeam sweeps the island from left to right; color saturation rises from 40% to 100% in 2.5 s; the camera slowly moves in. Duration 3 s | Over the wave ambience: cork "pop", paper rustle, the first 4 notes of the main theme (kalimba). Haptics: a single short tap on the pop, a soft rising pulse on the light |
| 2 | Looking in the mirror after the first outfit change | First exit from the wardrobe with at least 1 slot changed | The character raises a hand mirror, turns left and right, pleased expression; the camera moves in to a waist shot over 1.5 s. Duration 2 s | Cloth "fsh", mirror sparkle chime, a pleased hum. Haptics: a single light tap |
| 3 | The first building comes out of its box | First building placement confirmation | A cardboard box drops and squashes-and-stretches; the flaps open; parts jump into place in order from base to roof; paper confetti; the box folds up and disappears. Duration 3 s | Cardboard "tok"; pentatonic rising wooden ticks for each part; a bell on the last part. Haptics: light on each part, medium at the end |
| 4 | Silhouette change on the first upgrade | First building upgrade confirmation | The ghost silhouette from the preview descends onto the building; the building pulls in and opens with the new silhouette; the old and new outlines appear side by side for 0.5 s. Duration 2.5 s | Spring tension, "poof", rising arpeggio. Haptics: increasing during the tension, medium on the opening |
| 5 | The fog curtain lifts, a new parcel | First parcel unlock confirmation | The fog at the border is swept outward by the wind; terrain tiles rise and settle in a wave; a discovery marker, if present, glints; the camera pulls back just enough to center the new area. Duration 3 s | Wind sweep, a soft "tip" wave for the tiles, an open chord. Haptics: light tremor throughout the wave |
| 6 | Naming the first creation and nailing up the nameplate | "Bitir" ("Finish") + emblem or name confirmation on the first creation | The parts fuse into one body with a short glow (the visual counterpart of baking); a wooden nameplate drops; it is nailed up with two hammer blows; the emblem is stamped onto the plate; the character claps. Duration 3 s | Two hammer "ticks", stamp "pat", a 3-note fanfare. Haptics: two sharp hits + medium |

#### The world comes alive (7–13)

| # | Moment | Trigger | Presentation | Audio and haptics |
|---|---|---|---|---|
| 7 | First sunset | The day phase changes to sunset for the first time, in island view | The color curve shifts to pink-orange over 20 s (input is not blocked); shadows lengthen; a flock of birds crosses the horizon; the character stops and looks at the horizon; the HUD is semi-transparent for 3 s | The daytime music layer fades out over 8 s, the evening layer (string pad + slow kalimba) comes in; cricket ambience starts. No haptics |
| 8 | Night lights come on one by one | Start of the first night phase | Light-emitting objects turn on from near the camera to far at 120 ms intervals, each with a small halo; if there are no lights at all, the House window lights up and a lamp-shelf hint glows on the Build button | A pentatonic rising "tink" for each light (at most 12 sounds, then visual only). Haptics: very light on the first 3 lights |
| 9 | The first visitor arrives by boat | First visitor NPC spawn after the Cafe is built | A small sailboat on the horizon; it docks over 4 s (non-blocking); the visitor gets off and waves, the character waves back; an illustrated request bubble above the visitor's head | Boat bell, water splash, the visitor's humming greeting. Haptics: a single light tap on docking |
| 10 | The first pet starts following | The first friendship path is completed | The animal comes out of a bush, sniffs the character, round affection sparkles scatter, and it starts following the character; the camera frames both. Duration 3 s | The species' sound, collar jingle, a warm chord. Haptics: two soft taps |
| 11 | First rain and puddles | First rain weather (at the earliest in the 2nd day/night cycle) | A cloud shadow passes over the island; raindrops; leaves glisten; puddle discs on low ground; the character holds a leaf or an umbrella; the pet jumps into a puddle | The rain layer fades in slowly; drop sounds depend on the material; the music thins out. No haptics |
| 12 | First rare discovery: fireflies | Night + >= 5 plants in the same parcel + character in that parcel | Points of light rise from the bushes; the character reaches out and one lands on their hand; the discovery silhouette in the Island Notebook fills in over 1.5 s | Glass bell grains; the music drops to a single flute motif. Haptics: a single light tap when it lands |
| 13 | The whole island when zooming out | First press of the overview button or first maximum zoom-out | The camera rises over 1.2 s; the island sits in the middle of the sea like a single toy; cloud shadows; tilt-shift turns on; the island emblem appears like a flag | Wind, reverb opens up in the music, a single long note. No haptics |

#### Mastery and sharing (14–21)

| # | Moment | Trigger | Presentation | Audio and haptics |
|---|---|---|---|---|
| 14 | First share card | First card creation in photo mode (independent of sharing; the parent gate applies only to sending outside) | The photo "comes out" like an instant print, settles into the frame, the emblem and island name are stamped on, and the card rotates slightly in 3D. Duration 2 s | Shutter, paper slide, stamp. Haptics: a single sharp tap on the shutter |
| 15 | Finding a sticker a friend left (1.5+) | Entering an island where a reaction was left | The sticker wobbles above the object it was left on; tapping it enlarges it and shows the emblem of whoever left it | Sticker peel sound, a cheerful two-note figure. Haptics: a single light tap |
| 16 | Rebuilding a Blueprint with one tap for the first time | First "rebuild" confirmation from the Blueprint shelf | Parts rain down from the air in order and jump into place (0.8 s sped-up assembly); the whole thing glows | Fast rising pentatonic clatter, a final chord. Haptics: a fast sequence + medium |
| 17 | Choosing a specialization | First L4 specialization confirmation | Two ghost silhouettes rotate side by side; the chosen one comes forward, the other fades and a "can be changed later" pictogram appears above it; the building opens with its new identity and its sign is hung. Duration 3 s | Each option has its own instrument; the chords merge on selection. Haptics: medium on selection |
| 18 | Turning time with the Sky Dial | First turn of the dial | As the finger turns, the sun and moon draw arcs across the sky in real time; shadows rotate; lights turn on and off. Input blocking 0 | Dial clicks scale with turning speed; a bell at phase boundaries; music layers crossfade. Haptics: a single tap at each phase boundary |
| 19 | The season changes the island overnight | First entry after the seasonal event window opens | As the island opens, the old look is shown for 1 s; a wave of leaves or snow passes from left to right; the ground, tree and sky set changes; residents put on seasonal accessories. Duration 3 s | Seasonal motif (winter: bells, spring: birds), a wind transition. Haptics: light throughout the wave |
| 20 | Seeing the first day and today side by side in the Island Diary | When the Diary opens and there are >= 30 played days or >= 10 AS between the first and last frames | Two frames side by side; a wipe transition via a slider in the middle; then a 6 s sped-up sequence of all frames (skippable) | Music-box winding sound, a tick on each frame. Haptics: very light on each frame |
| 21 | The opening ceremony of the first Master Work | Confirmation of the final stage of the first Master Work | Details: `docs/63` §3.2.9 | Details: `docs/63` |

#### Added moments (22–24)

| # | Moment | Trigger | Presentation | Audio and haptics |
|---|---|---|---|---|
| 22 | First Animate: the thing I made moves | First placement on the island of a creation with a behavior attached | The moving part slowly speeds up into spinning or swinging; the character is surprised and steps back, then claps; a nearby resident comes over to watch. Duration 2.5 s | Wind-up toy spring, accelerating clatter. Haptics: a short accelerating sequence |
| 23 | Living Creation: a resident uses what I made | A resident or animal uses an interaction point on the player's creation for the first time; the player is idle and in island view | The camera drifts slightly in that direction (only 1 m); the resident sits or uses it, looks at the nameplate and hums contentedly. Blocking 0 | Contented hum, a short two-note motif. No haptics |
| 24 | First flag: the thing I drew waves | Placement of the first flag or sign with a Drawing Board drawing applied | The drawing spreads into the cloth like ink; the flag is raised up the pole; it waves in the wind. Duration 2.5 s | Rope pulley, cloth flapping, a single bright note. Haptics: increasing during the raise |

### 3.7 Moment ID, priority and release table

Priority: lower numbers play first (in the queue).

| # | ID | Priority | Full duration (s) | Blocking (s) | Diary frame | Release |
|---|---|---|---|---|---|---|
| 1 | `wow.first.bottle_01` | 1 | 3.0 | 3.0 | yes | 1.0 |
| 2 | `wow.first.mirror_02` | 3 | 2.0 | 1.5 | no | 1.0 |
| 3 | `wow.first.unbox_03` | 2 | 3.0 | 2.0 | yes | 1.0 |
| 4 | `wow.first.upgrade_04` | 2 | 2.5 | 2.0 | yes | 1.0 |
| 5 | `wow.first.parcel_05` | 2 | 3.0 | 2.0 | yes | 1.0 |
| 6 | `wow.first.nameplate_06` | 1 | 3.0 | 3.0 | yes | 1.0 |
| 7 | `wow.world.sunset_07` | 5 | 20.0 | 0 | yes | 1.0 |
| 8 | `wow.world.nightlights_08` | 5 | 4.0 | 0 | no | 1.0 |
| 9 | `wow.world.visitor_boat_09` | 4 | 4.0 | 0 | no | 1.0 |
| 10 | `wow.world.pet_follow_10` | 2 | 3.0 | 2.0 | yes | 1.0 |
| 11 | `wow.world.rain_11` | 5 | 10.0 | 0 | no | 1.0 |
| 12 | `wow.world.firefly_12` | 3 | 4.0 | 1.5 | yes | 1.0 |
| 13 | `wow.world.overview_13` | 4 | 3.0 | 1.2 | yes | 1.0 |
| 14 | `wow.share.card_14` | 3 | 2.0 | 2.0 | no | 1.0 |
| 15 | `wow.share.sticker_15` | 3 | 2.0 | 0 | no | 1.5 |
| 16 | `wow.craft.blueprint_16` | 3 | 1.5 | 0.8 | no | 1.0 |
| 17 | `wow.craft.specialize_17` | 2 | 3.0 | 3.0 | yes | 1.0 |
| 18 | `wow.world.sky_dial_18` | 4 | player-controlled | 0 | no | 1.0 |
| 19 | `wow.world.season_19` | 1 | 3.0 | 3.0 | yes | 1.0 |
| 20 | `wow.share.journal_20` | 3 | 6.0 | 0 | no | 1.1 (closed in G0: Island Diary 1.1; `docs/01` §5.2 row 12) |
| 21 | `wow.master.ceremony_21` | 1 | 12.0 | 3.0 | yes | 2.0 (Master Works) |
| 22 | `wow.craft.animate_22` | 3 | 2.5 | 1.5 | no | 1.0 |
| 23 | `wow.world.living_work_23` | 5 | 3.0 | 0 | no | 1.1 (Living Creation) |
| 24 | `wow.craft.flag_24` | 3 | 2.5 | 1.5 | no | 1.0 |

Moments expected in the first 60 minutes: 1, 2, 3, 4, 5, 6, 9, 13, 14 and (depending on day-phase timing) 7, 8. Ordering and minute mapping: `docs/61`.

### 3.8 Presentation state machine

```
IDLE
  -> trigger event arrives
QUEUED            (added to the queue by priority)
  -> is the context suitable? (island view, no panel, no other moment playing, >= 20 s since the last moment)
       no  -> waits in QUEUED (not cancelled; if the session closes, the queue is written to the save)
       yes -> PLAYING_BLOCKING   (at most the "Blocking" duration; tap = skip)
PLAYING_BLOCKING
  -> time elapsed -> PLAYING_FREE     (player is free; the presentation finishes in the background)
  -> tap          -> DONE
PLAYING_FREE
  -> presentation finished or player changed mode -> DONE
DONE
  -> wow.seen is written, Diary frame is captured (if flagged), IDLE
```

Rules:

- A moment in the `QUEUED` state is not dropped if its trigger is no longer valid (e.g. the sunset has ended); it plays at the next suitable condition (for the sunset, the next sunset).
- If a tutorial step is waiting for a moment (`docs/61`), the moment plays directly as that tutorial step's "celebration" phase instead of `PLAYING_BLOCKING`; no queue delay is applied.
- On save load, a moment left in a `PLAYING_*` state returns to `QUEUED`.

## 4. Data

Content definition (added to the `docs/47` schema as `WowMoment`):

```json
{
  "id": "wow.first.nameplate_06",
  "ver": 1,
  "priority": 1,
  "trigger": { "type": "creation_finish", "firstOnly": true },
  "context": { "view": "island", "noOpenPanel": true },
  "blockMs": 3000,
  "fullMs": 3000,
  "shortMs": 1200,
  "skippable": true,
  "camera": { "kind": "focus_object", "distance": 5, "easeMs": 600 },
  "sequence": [
    { "atMs": 0, "anim": "creation.bake_glow" },
    { "atMs": 700, "anim": "plate.drop" },
    { "atMs": 1200, "anim": "hammer.hit", "sound": "sfx.wow.hammer_tick_01", "haptic": "sharp" },
    { "atMs": 1600, "anim": "hammer.hit", "sound": "sfx.wow.hammer_tick_01", "haptic": "sharp" },
    { "atMs": 2000, "anim": "plate.stamp_emblem", "sound": "sfx.wow.stamp_01", "haptic": "medium" },
    { "atMs": 2200, "anim": "character.clap", "sound": "sfx.wow.fanfare_short_01" }
  ],
  "musicDuckDb": -6,
  "reducedMotion": { "camera": "none", "transition": "crossfade_400" },
  "journalFrame": true
}
```

Player state:

```json
{
  "wow": {
    "seen": { "wow.first.bottle_01": true, "wow.first.unbox_03": true },
    "queue": ["wow.world.sunset_07"],
    "lastPlayedAtPlaySec": 1840
  }
}
```

Notes:

- `lastPlayedAtPlaySec` is **play time**, not wall-clock time (in the spirit of K15: no logic tied to real time).
- The `trigger` field uses the same condition language as quest conditions (`docs/27`).
- Sound and animation IDs go through referential integrity checks in the content validator.

## 5. Failure cases

| Case | Cause | Prevention | Detection | Recovery |
|---|---|---|---|---|
| The app closes while a moment plays | Backgrounding, crash | `seen` is written only in DONE; the queue is in the save | A `PLAYING_*` state on load | The moment returns to `QUEUED`; plays in the next suitable context |
| Two moments collide (e.g. parcel + AS increase + visitor) | A single command produces multiple events | Priority queue, 20 s gap | A diagnostics record when queue length > 3 | Priority-5 moments (7, 8, 11, 23) are dropped and left to the next natural trigger |
| Sunset happens while the player is in the editor | The editor is an isolated scene | The first sunset transition is deferred until the player returns to island view (only until `seen` is written) | `sunset_07` in `queue` | Plays on return to island view |
| Animation or sound asset missing | Content error | Referential integrity in the validator | Missing-asset event at runtime | The step is skipped and the presentation continues with the remaining steps; `seen` is still written |
| Camera movement overrides the player's gesture | The player is dragging at that moment | A moment starts only when there is no active gesture | Input state machine | `QUEUED` until the gesture ends |
| The presentation stutters on the min device | Particles and camera in the same frame | Moments are included in the particle budget (<= 100 on the min device) | Frame time measurement | Reduced profile: confetti is halved, camera movement is shortened |
| A non-reading child thinks the moment is an "ad" and always skips it | Habit | Moments are short and the direct result of an action | Playtest observation | Not a problem; skipping also counts as "seen", and the moment can be rewatched from the Diary |
| The firefly discovery never triggers | The player never stays in a planted parcel during the night phase | The condition is broad; the Notebook shows a silhouette + a picture of the condition (moon + bush) as a hint | No `seen` after 3 night phases | After the 3rd night, the character walks to a planted parcel on its own while idle |
| The season transition retriggers when the device date is changed | Clock set back | `seen` is keyed by season ID + year | A second trigger with the same ID | The short presentation plays |
| The moment feels "empty" with reduced motion on | No camera | Audio and haptics are kept, crossfade | Accessibility testing | — |

## 6. Tests and acceptance criteria

- **Completeness:** each of the 24 moments has a content definition, sound, animation and reduced-motion counterpart; the validator reports 0 errors.
- **Blocking limit:** an automated test measures the input-blocking duration of every moment; none exceeds 3,000 ms.
- **Skipping:** in each moment's `PLAYING_BLOCKING` phase, a single tap leads to DONE; afterwards the game state is as if the moment had played fully (property-based test: "skip" and "wait" produce the same state).
- **Queue:** when three moments trigger in the same frame, they play in priority order with at least 20 s between them.
- **Durability:** process-kill injection at every step of every moment; on relaunch the moment has either played or is in the queue, never in a half-finished state.
- **Textless:** with the `empty` language pack, all moments look the same (0 dependency on text).
- **First-session coverage:** the first-60-minutes bot triggers moments 1, 2, 3, 4, 5, 6 and 9 (`docs/61`).
- **Playtest:** >= 6 of 8 players name or point to one of moments 1–6 or 9 when asked after the session "what do you remember most" (pointing is accepted for children).
- **Performance:** while each moment plays on the min device, frame time stays within budget (30 fps); particles <= 100.
- **Fantasy test:** the three questions in §3.2 have been answered for every feature in the vertical slice; 0 "harms it" answers.

## 7. Dependencies

| Depends on | Why |
|---|---|
| `docs/03` | Pillar test |
| `docs/34` | Audio buses, sound dictionary, music layers |
| `docs/35`, `docs/36` | Art direction, animation rules, VFX budget |
| `docs/18` | Camera focus and overview movements |
| `docs/19` | Gesture state machine (moment start condition) |
| `docs/27` | Condition language |
| `docs/44` | Reduced motion, haptics settings |
| `docs/61` | Order of moments in the first session |
| `docs/63` | Master Work ceremony, Island Diary |
| `docs/47` | `WowMoment` schema |

## 8. New constants (proposal)

| Name | Value | Description |
|---|---|---|
| `wow.block_max_ms` | 3000 | Application of the plan §3.16 "3 s" rule to moments |
| `wow.queue.min_gap_sec` | 20 | Minimum play time between two moments |
| `wow.short_max_ms` | 1500 | Maximum duration of repeat presentations |
| `wow.music_duck_db` | -6 | Music ducking during a presentation |
| `wow.ambient.max_concurrent` | 3 | Ambient moments playing at the same time |
| `wow.nightlights.interval_ms` | 120 | Interval between lights turning on |
| `wow.nightlights.max_sounds` | 12 | Number of lights that turn on with a sound |
| `wow.firefly.min_plants_in_parcel` | 5 | Firefly discovery condition |
| `wow.firefly.assist_after_nights` | 3 | Number of nights before the assist behavior kicks in |
| `wow.rain.earliest_cycle` | 2 | Earliest day/night cycle for the first rain |
| `wow.journal.compare_min_play_days` | 30 | Played-days difference for moment 20 |
| `wow.journal.compare_min_as_delta` | 10 | Alternative condition for moment 20 |
| Added moments | 22 (`wow.craft.animate_22`), 23 (`wow.world.living_work_23`, 1.1), 24 (`wow.craft.flag_24`) | Additions to the plan's list; they compensate for moments 15, 20 and 21 not being in 1.0 |
| Sound IDs | `sfx.wow.*` family | To be added to the `docs/34` sound dictionary |
| Idle wave | 8 s | Trigger for the character's wave |

All durations are tuned through playtests; performance impact is verified with the `docs/37` budget tests.
