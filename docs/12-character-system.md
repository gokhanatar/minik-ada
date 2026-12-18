# 12 — Character System

> Scope: 1.0 = single skeleton (`rigVersion` 1, 24 bones), life system, Inspiration, 10 Affinities (levels 1–10), personality, outfit slots | 1.1–1.2 = home interior activities, 3 body presets, Scene mode poses | online (1.5+) = showing the character card to visitors (read-only) | 2.0 = character carried over to the second island, `rigVersion` 2 (extra bones)

## 1. Purpose and principles

The character is the player's body on the island: it walks around, does activities, earns Inspiration, and develops a personality over time. Its appearance is defined in docs/13 and its movement in docs/36; this document defines the skeleton, the life system, Inspiration, Affinities and personality.

Principles:

1. **A single skeleton.** The player, NPCs and all clothing use the same skeleton. Every animation works with every outfit.
2. **No penalties.** No depleting meters, hunger, fatigue, sulking or streaks. Inspiration only goes up, or the player spends it.
3. **Effort, not time.** Inspiration does not fill up over time; it is earned only through activities the player starts (decision K15).
4. **No locks.** Affinities are not classes; they all rise together, none closes off another, and there is no reset (K3).
5. **Affinities grant no power.** Affinity levels only unlock expression: animations, poses, murmurs, cosmetics, quests. The only way to unlock tools and part families is research (plan §3.2).
6. **Textless.** All of the character's states are understood through animation, pictograms and sound (K18).
7. **The character also lives on its own.** When the player is not touching it, the character goes to nearby interaction points; the island looks alive. Autonomous activity grants no rewards (§3.4).

## 2. Decisions

| Decision | Consequence in this document |
|---|---|
| K3 | No "player level". The progression axis is Island Level (AS); the character's axis is the 10 Affinities. |
| K4 | Inspiration is the single life resource; it is capped; it is spent on research and special recipes (docs/24). |
| K15 | Activity duration is only the animation duration (2–6 s, skippable). No waiting, refilling or cooldown timers. Pacing is built with "freshness" and is tied to an action counter, not the clock (§3.5). |
| K16 | The sleep activity advances the day phase to the next phase (docs/11 House L1); it has no relation to real time. |
| K9 | Every character-related change is a command: `character.moveTo`, `character.startActivity`, `character.equip`, `affinity.addXp` (generated only by the system). |
| K13 | The skeleton and body proxy are generated from code (docs/13). |
| K14/K18 | The character's name is optional; an emblem can be used instead of a name. |
| Plan §3.5 | Instead of the brief's 7 meters, a single source: Inspiration + Affinity XP. |
| Plan §7.6 | Skinned character budget: min 6, mid 10, flagship 12 (breakdown in docs/36 §3.10). |

## 3. Rules and flows

### 3.1 Skeleton (`rigVersion: 1`)

24 bones. Joint positions are derived from the docs/13 body measurement table (ab = sub-unit; defined in docs/13 §3.1). Rest pose: A-pose, arms 45 degrees below horizontal.

| No | Bone | Parent | Head position (x, y, z) ab | Skinned | Role |
|---|---|---|---|---|---|
| 0 | `root` | - | (0, 0, 0) | no | world position, facing, squash scale |
| 1 | `hips` | root | (0, 80, 0) | yes | hips, lower torso |
| 2 | `spine` | hips | (0, 108, 0) | yes | waist |
| 3 | `chest` | spine | (0, 140, 0) | yes | chest, back |
| 4 | `neck` | chest | (0, 176, 0) | yes | neck |
| 5 | `head` | neck | (0, 184, 0) | yes | head, face, rigid head accessories |
| 6 | `clav_S` | chest | (14, 170, 0) | yes | shoulder girdle |
| 7 | `upperArm_S` | clav_S | (38, 168, 0) | yes | upper arm |
| 8 | `foreArm_S` | upperArm_S | (62, 144, 0) | yes | forearm, wrist accessory |
| 9 | `hand_S` | foreArm_S | (83, 123, 0) | yes | hand, held object |
| 10 | `clav_D` | chest | (-14, 170, 0) | yes | |
| 11 | `upperArm_D` | clav_D | (-38, 168, 0) | yes | |
| 12 | `foreArm_D` | upperArm_D | (-62, 144, 0) | yes | |
| 13 | `hand_D` | foreArm_D | (-83, 123, 0) | yes | |
| 14 | `thigh_S` | hips | (20, 80, 0) | yes | thigh |
| 15 | `shin_S` | thigh_S | (20, 44, 0) | yes | shin |
| 16 | `foot_S` | shin_S | (20, 12, 0) | yes | foot, shoe |
| 17 | `thigh_D` | hips | (-20, 80, 0) | yes | |
| 18 | `shin_D` | thigh_D | (-20, 44, 0) | yes | |
| 19 | `foot_D` | shin_D | (-20, 12, 0) | yes | |
| 20 | `hair_a` | head | (0, 262, -40) | yes | hair/tuft secondary motion (1st link) |
| 21 | `hair_b` | hair_a | (0, 222, -46) | yes | long hair tip (2nd link) |
| 22 | `hem` | hips | (0, 80, 0) | yes | skirt/jacket hem sway |
| 23 | `dangle` | chest | (0, 140, 28) | yes | dangling accessory (bag body, pendant) |

Rules:

- No finger, toe or facial bones. The hand is a fingerless "mitten hand"; facial expressions are textures (docs/36 §3.7).
- Bones 20–23 are not keyframed; they are driven by the spring solver on the render side (docs/36 §3.6). They are not part of the deterministic core.
- At most 2 bone influences per vertex.
- Joint limits are in the docs/13 §3.2 table; the pose validator (docs/36) enforces these limits.
- Attachment frames (top of head, bridge of the nose, wrist ...) are not bones; they are computed frames attached to bones (docs/13 §3.5).
- Held objects (book, hammer, fishing rod) are rigidly attached to the `el_S/D` frame; for two-handed objects the second hand is aligned with a pose key.
- If `rigVersion` changes: all parts and clips are regenerated/revalidated; since the save stores only part IDs, no save migration is needed.

### 3.2 Character components

| Component | Owner | Note |
|---|---|---|
| Appearance (19 slots, colors, pattern, print) | docs/13 | |
| Outfit slots | this document §3.3 | saved appearance sets |
| Position and state machine | this document §3.4 | |
| Inspiration | this document §3.6 | lives in `Wallet.currencies` (plan §7.3); not server-authoritative in 1.5 |
| Affinities | this document §3.7 | |
| Personality | this document §3.8 | derived; only its inputs are stored in the save |
| Character card | this document §3.9 | |
| Animation sets | docs/36 | |

### 3.3 Outfit slots

- Outfit slot = a `{parts, colors, amblem}` snapshot. Wearing from a slot is a single command and can be undone.
- The number of slots depends on the House level (definitive table in docs/11 House): House L1 2 · L2 4 · L3 6 · L4 8 · L5 10. Island Club (1.6) +3.
- Instead of a slot name, a 3-pictogram emblem (plan §5.4); text is optional.
- If a part in a slot is no longer owned (refund, §5), the slot is kept, the part appears as a silhouette and is replaced with the default when worn.
- Quick change: slot strip in the "Ben" ("Me") tab; the character plays the look-in-the-mirror animation ("Wow!" moment 2, long version only on the first change).

### 3.4 Life system (state machine)

The character is always in exactly one state.

| State | Entry | Behavior | Exit |
|---|---|---|---|
| `Idle` | default; activity/walk finished | Idle animation (variant based on personality) | player tap; when `otonomBekleme` (autonomy delay) elapses -> `Wander` or `AutoActivity` |
| `MoveTo` | player tapped the ground | Walks to the target cell with A* (same pathfinder as docs/20 §3.4); a bouncing footprint pictogram at the target | arrival -> `Idle`; new tap -> new `MoveTo`; unreachable -> nearest reachable cell |
| `GoToActivity` | player tapped an object with an interaction point | Walks to the point and reserves it | arrival -> `Activity`; if the point is occupied, a free point on the same object, otherwise a waiting pose next to it |
| `Activity` | arrival at the point | Activity clip: intro + loop + outro (2–6 s). A tap skips the loop; the reward is still granted | finish -> reward (§3.5) -> `Celebrate` (only on level-up/first time) or `Idle` |
| `Wander` | autonomous | Walks to a random reachable cell within a 4–10 cell radius | arrival -> `Idle` |
| `AutoActivity` | autonomous | Plays an activity clip at a nearby point chosen by personality; **no reward** | finish or player tap -> `Idle` |
| `Celebrate` | level-up, building construction, creation finished, parcel unlocked | Celebration clip (1–2 s) | finish -> previous state |
| `Carry` | short moment after gathering | Shows the material above its head (0.6 s) | finish -> `Idle` |
| `Follow` | photo mode "come to me" or tutorial | Walks to the camera focus | arrival -> `Idle` |
| `Frozen` | photo mode pose selection, Workshop editor open | Holds the selected pose / not in the scene | mode exit -> `Idle` |

Rules:

1. **Player input always wins.** Autonomous behavior is interrupted with a single tap; interrupting an autonomous activity costs nothing.
2. **Autonomy delay:** if the player gives the character no command for `otonomBekleme` (6 s), autonomous behavior starts. This delay only drives the animation flow; it does not affect any reward or progression (does not conflict with K15).
3. **Autonomous selection:** weighted random among free interaction points within a 12-cell radius; weight = personality score (§3.8) x (1 / (1 + distance)). If there is no candidate, `Wander`.
4. **Autonomous activity grants no Inspiration, XP or material.** Rationale: otherwise leaving the game open would generate gains (a way around the ban on filling over time).
5. **In Build mode:** the character continues autonomously; if it steps into the footprint of a ghost being placed, it moves 1 cell aside. The cell the character stands on does not block placement.
6. **Reservation:** each interaction point has a single user; the player character has priority (if an NPC is at the point, the NPC gets up and heads for another target).
7. **Unreachable target:** the character walks to the nearest reachable cell and shows an "I can't reach it" pictogram (broken path); the camera highlights the obstacle. If the character is completely enclosed (all four sides occupied), it is moved to the nearest free cell with a puff of dust.
8. **Speed:** walking 24 units/s (1.5 cells/s); running 48 units/s if the target is more than 8 cells away (docs/36 §3.3).
9. **Off camera:** the player character is always simulated (a single character; the cost is negligible).
10. **Sleep:** the bed point in the House. When the activity ends, the day phase advances to the next phase (docs/11 House L1); if the player has unlocked the Sky Dial, an option is offered to only play the animation without changing the phase.

### 3.5 Activities, rewards and freshness

Activity = interaction point type + clip + reward definition. Interaction points live in the object definition (`interactionPoints[]`, plan §4.2) or on points assigned to a creation (docs/14 "Living Creation", 1.1).

**Activity table (reward values are proposals, validated with the simulator; rows tied to 1.1–1.2 buildings (`swim`, `tailor`, `exhibit`, `paint`, `balloon`) arrive with that building, docs/10 §3.1)**

| Activity (`activity.*`) | Point type | Typical location | Main Affinity | Side Affinity | Inspiration |
|---|---|---|---|---|---|
| `read` | read | Library, bench + book | curious | scientist | 6 |
| `inspect` (discovery marker, new object) | inspect | parcel discovery markers | curious | explorer | 5 |
| `sketch` (finishing a Drawing Board drawing) | paint | Drawing Board | creative | artist | 6 |
| `create` (finishing a creation) | - | Workshop editor | creative | builder | 8 |
| `idea_card` (completing an Inspiration card) | - | Workshop | creative | curious | 6 |
| `exercise` | exercise | Sports Field | sporty | - | 5 |
| `ball` (ball game) | play | Sports Field, Playground | sporty | - | 5 |
| `swim` | swim | Beach & Pool (1.2) | sporty | explorer | 5 |
| `play_music` | music | Music Studio, instrument | musical | artist | 6 |
| `rhythm` (mini-game) | music | Music Studio | musical | - | 8 |
| `dance` | dance | Square, speaker | musical | sporty | 4 |
| `balloon` (Discovery Balloon trip) | - | Harbor (1.1) | explorer | curious | 8 |
| `stargaze` | observe | Observatory | explorer | scientist | 6 |
| `discover` (finding a night/weather discovery) | - | island-wide | explorer | collector | 6 |
| `fish` (mini-game) | fish | Pier | collector | foodie | 6 |
| `exhibit` (placing an item in the Museum) | use | Museum (1.1) | collector | curious | 5 |
| `page` (completing a Notebook page) | - | Island Notebook | collector | - | 8 |
| `build` (building construction/upgrade) | - | island | builder | - | 6 |
| `craft` | craft | Workshop | builder | creative | 4 |
| `gather` (gathering wood, stone, fiber) | gather | Grove & Quarry, Garden | builder | explorer | 2 |
| `cook` | cook | Cafe, kitchen object | foodie | - | 5 |
| `eat` / `picnic` | eat | Cafe, picnic blanket | foodie | - | 4 |
| `garden` | garden | Garden, Greenhouse | foodie | scientist | 4 |
| `experiment` | experiment | Laboratory | scientist | curious | 6 |
| `research` (completing research) | - | Library | scientist | - | 0 (spending moment) |
| `paint` | paint | Art Studio (1.1) | artist | creative | 6 |
| `photo` (photo quest/taking a photo) | - | photo mode | artist | - | 4 |
| `tailor` (clothing crafting/recoloring) | craft | Workshop (1.1: Tailor) | artist | - | 4 |
| `sit` / `rest` | sit | bench, chair, deck chair | - | - | 2 |
| `sleep` | sleep | House | - | - | 3 |
| `pet_play` | pet | animal | - | - | 3 |

**XP:** main Affinity 10 XP, side Affinity 4 XP (rounded down after the freshness multiplier).

**Freshness (timerless pacing):**

1. Every interaction point has a `tazelik` (freshness) value: 0..3 charges. A newly placed point starts with 3 charges.
2. A rewarded activity spends 1 charge. At 0 charges the activity can still be done and the animation plays, but Inspiration and XP are 0. The player is not blocked.
3. **Action counter:** every rewarded player action (rewarded activity, gathering, placement, crafting, request completion) increments the global counter by 1.
4. A point regains 1 charge for every 4 increments of the counter since it was last used (its own use does not count; same value as the docs/06 §3.8 effort counter). It has nothing to do with the clock; nothing refills while the game is closed.
5. Visuals: 1–3 small sparkles above a charged point; no sparkles on an uncharged point. No numbers, bars or counters are shown.
6. **First-time bonus:** the first time an activity type is done, Inspiration x2 and an Island Notebook discovery entry (one-time).
7. **Variety bonus:** if three different activity types are done in a row, the third grants +2 Inspiration; repeating the same type is not penalized, it just gets no bonus.
8. Pointless activities (`create`, `build`, `page`, `balloon` ...) do not use freshness; they are limited by their own systems' natural limits (material, AS, budget). Copy protection for `create`: finishing the same creation again (same `bakedHash`) grants no reward; a creation with fewer than 6 parts grants no reward.

**Reward flow:** activity finish -> `activity.complete` command -> add Inspiration (up to the cap) -> add XP -> action counter +1 -> event bus (`görev`, `koleksiyon`, `analitik`). The reward is shown as an Inspiration drop rising from the character's head and flying into the jar in the HUD.

### 3.6 Inspiration

| Property | Rule |
|---|---|
| Source | only rewarded activities started by the player (§3.5) |
| Spending | Library research (tree in `docs/65`), special recipes (docs/24) |
| Cap | 100 (no Library) -> 300 (Library L5); intermediate values in §8 |
| Filling over time | none |
| Decay | none (spending only) |
| Purchase | none (no Pearls -> Inspiration conversion) |
| Display | a jar in the HUD; the fill ratio is visual, the number is secondary |

Cap behavior:

1. While Inspiration is at the cap, activities keep granting XP; Inspiration does not increase.
2. When the jar is full, it glows as if overflowing and gives a one-time nudge: a tap-the-Library pictogram (if there is no Library: a Library silhouette + its unlock condition).
3. Overflowing Inspiration is lost; however, the "loss" is never shown as a number anywhere. The purpose of the cap is to encourage spending, not stockpiling (same logic as plan §3.8 timerless pacing, item 3).
4. Simulator alarm: if a profile spends more than 10% of its total play time at the cap, research costs or the cap are retuned.

### 3.7 Affinities (10)

**IDs:** `affinity.curious` (meraklı, curious), `affinity.creative` (yaratıcı, creative), `affinity.sporty` (sportif, sporty), `affinity.musical` (müzikal, musical), `affinity.explorer` (kâşif, explorer), `affinity.collector` (koleksiyoncu, collector), `affinity.builder` (inşaatçı, builder), `affinity.foodie` (gurme, foodie), `affinity.scientist` (bilimci, scientist), `affinity.artist` (sanatçı, artist).

**Level thresholds (total XP; the same for every Affinity).** Formula: `E(n) = 20 x (n - 1)^1,7`, rounded to 5. Starting level 1.

| Level | 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9 | 10 |
|---|---|---|---|---|---|---|---|---|---|---|
| Total XP | 0 | 20 | 65 | 130 | 210 | 310 | 420 | 545 | 685 | 840 |
| Approx. number of main activities | 0 | 2 | 7 | 13 | 21 | 31 | 42 | 55 | 69 | 84 |

- After level 10, XP keeps accumulating (for the personality calculation), but there is no new level.
- XP never decreases.
- Simulator target: the casual profile (2 x 10 min) brings its first Affinity to level 10 in about 3–4 weeks and completes all Affinities in about 12–18 months. Affinity thresholds are **not spread** across the lifetime AS curve (AS 40 takes 4–5 years for a casual player, `docs/24` §3.4): Affinity rewards are personality and cosmetics, the long-term prestige axis is AS; after level 10, XP only accumulates for the personality calculation.

**Level reward pattern (the same type in every Affinity, different content)**

| Level | What unlocks | Type |
|---|---|---|
| 1 | The Affinity appears in the Notebook (with the first activity) | info |
| 2 | Idle animation variant | animation |
| 3 | Emote | animation |
| 4 | Murmur set + residents' reaction specific to this Affinity | audio/dialogue |
| 5 | Cosmetic part 1 + Affinity quest chain 1 (3 steps) | cosmetic, quest |
| 6 | "Master" variant of the activity clip | animation |
| 7 | Photo pose | pose |
| 8 | Cosmetic part 2 + Affinity quest chain 2 (3 steps) | cosmetic, quest |
| 9 | Walk style variant | animation |
| 10 | Mastery badge (card frame) + special celebration + Notebook page decoration | badge |

**Unlocks per Affinity**

| Affinity | L2 idle | L3 emote | L4 murmur/reaction | L5 cosmetic + quest | L6 master clip | L7 pose | L8 cosmetic + quest | L9 walk | L10 |
|---|---|---|---|---|---|---|---|---|---|
| curious | looking around, scratching chin | raising a finger: "found it" | questioning murmur; residents point something out | magnifying-glass necklace; "inspect three hidden things" | reading a book while walking | looking through a magnifying glass | round reading glasses; "look inside every building" | walking while turning head left and right | Merak Ustası ("Master of Curiosity") |
| creative | drawing shapes in the air | "idea" jump | quick cheerful murmur; residents applaud their creation | paint-stained apron; "make a three-color work" | sticking out tongue while drawing | hands forming a frame | pencil behind the ear; "use one module in two works" | skipping | Hayal Ustası ("Master of Imagination") |
| sporty | stretching | flexing muscles | energetic murmur; residents cheer | sweatband; "do three different sports" | ball trick | starting-block pose | sneakers; "run around the island" | light jogging step | Hareket Ustası ("Master of Motion") |
| musical | tapping the beat with a foot | playing an imaginary instrument | melodic murmur; residents join the rhythm | headphones; "try three instruments" | swaying while playing | microphone pose | rhythm-patterned jacket; "set up four-layer island music" | rhythmic step | Ezgi Ustası ("Master of Melody") |
| explorer | gazing at the horizon (hand shading eyes) | pointing ahead | brave murmur; residents show a map | explorer hat; "open three discovery markers" | looking through binoculars | planting-a-flag pose | backpack; "find a night and a rain discovery" | long stride | Yol Ustası ("Master of the Road") |
| collector | pulling something out of a pocket and looking at it | "look what I found" showing | pleased murmur; residents show a gift item | badge-covered crossbody bag; "finish a Notebook page" | polishing a find | showing-off-treasure pose | monocle; "exhibit five items in the Museum" | walking while looking at the ground | Derleme Ustası ("Master of Collecting") |
| builder | sizing up a structure (thumb) | hammering | determined murmur; residents hand over tools | hard hat; "upgrade three buildings" | fast double hammer | arms-crossed proud pose | tool belt; "finish a milestone project" | sturdy step | Yapı Ustası ("Master of Building") |
| foodie | sniffing | "mmm" tummy rub | sweet murmur; residents offer treats | chef's hat; "cook three recipes" | flipping in a pan | serving-a-plate pose | chef's apron; "set up a picnic and host a resident" | gliding toward a smell | Lezzet Ustası ("Master of Flavor") |
| scientist | taking notes | "eureka" | thoughtful murmur; residents show an experiment | lab goggles; "do three experiments" | test-tube mixing show | raising-a-test-tube pose | lab coat; "finish a research branch" | walking with hands behind the back | Bilgi Ustası ("Master of Knowledge") |
| artist | framing with fingers | bowing | soft murmur; residents pose | beret; "take three photos" | twirling a brush | painter pose (palette) | scarf; "design three patterned outfits" | graceful step | Renk Ustası ("Master of Color") |

Notes:

- The cosmetic parts are the "Affinity rewards" line of the 120 parts in docs/13 §3.14 (10 x 2 = 20).
- Affinity quest chains are optional and have no time limit; their rewards are Coins (Sikke) + Liveliness Points (CP) (docs/27).
- Unlocked animation variants do not have to be used: idle/walk/emote are chosen in the "Ben" ("Me") tab; "leave it to personality" is the default.
- Level-up moment: the character plays `Celebrate`, the Affinity badge grows, and a picture of what was unlocked is shown. No text.

### 3.8 Personality

Personality is a weight vector derived from Affinities that drifts over time; the player does not choose it, their play determines it.

**Calculation**

```
xpPay(e)    = xp(e) / total xp                       (if total is 0, 0.1 each, equal)
yakınPay(e) = share of the last 50 rewarded activities whose main Affinity is e
kişilik(e)  = 0,5 x xpPay(e) + 0,5 x yakınPay(e)
```

- **Dominant trio:** the 3 Affinities with the highest `kişilik` (personality) value. Hysteresis for rank changes: a new candidate must exceed the Affinity it replaces by at least 0.03 (prevents flicker).
- **Card badges** (plan §3.2 "top 3"): the 3 Affinities with the highest total XP; on a tie, the one that most recently gained XP comes first. Badges show permanent accumulation, personality shows the current tendency; the two can differ.
- If the player does a different kind of activity for a long time, `yakınPay` (recent share) drifts -> idle behavior changes ("drifts over time").

**What personality affects**

| Area | Effect |
|---|---|
| Idle animation | Chosen among the unlocked idle variants weighted by `kişilik` (the base idle always gets 40% weight) |
| Autonomous activity selection | Weight in §3.4 rule 3 |
| Murmur tone | The dominant Affinity's murmur set (pitch, tempo, timbre); docs/34 |
| Speech bubble pictograms | When meeting residents, a pictogram set that matches the dominant Affinity (docs/20) |
| Resident reactions | The resident plays a greeting/reaction clip that matches the character's dominant Affinity |
| Photo mode default pose | The dominant Affinity's pose (if unlocked) |
| Walk style | The dominant Affinity's style, if unlocked and "leave it to personality" is selected |

Personality does not affect any reward, cost or unlock.

### 3.9 Character card

The header of the "Ben" ("Me") tab and the share card template (docs/30):

- Render of the character (selected pose), emblem and optional name.
- Top 3 Affinity badges (with level dots; a mastery frame at level 10).
- A ring indicator for the ten Affinities (tapping one shows that Affinity's level path and pictures of the unlocks).
- AS and the island emblem.

### 3.10 First setup flow (minutes 0–5; plan §3.16)

1. The character that comes out of the bottle has the default appearance (neutral skin, short hair, plain T-shirt + shorts).
2. When it walks ashore, a mirror appears: a three-step choice, with 6 illustrated options per step: hair + hair color -> skin tone -> top + color.
3. Every step can be skipped; instead of a "random" die, three ready-made appearance cards are offered (so a random result does not confuse the child).
4. At the end of the choice, the character looks in the mirror ("Wow!" moment 2) and the 24 parts of the starter wardrobe are added as owned (docs/13 §3.14).
5. The full wardrobe opens in the "Ben" tab after the House is built.

## 4. Data

Schemas in docs/47. Fields owned by this document:

**Player state**

```json
{
  "character": {
    "rigVersion": 1,
    "name": null,
    "emblem": [4, 22, 31],
    "appearance": { "parts": {}, "colors": {} },
    "outfits": [],
    "animPrefs": { "idle": "auto", "walk": "auto", "photoPose": "auto" },
    "pos": [212, 0, 140],
    "yaw": 90,
    "state": { "type": "Idle" },
    "affinities": {
      "affinity.curious":   { "xp": 130, "lastGainSeq": 412 },
      "affinity.creative":  { "xp": 310, "lastGainSeq": 431 },
      "affinity.builder":   { "xp": 210, "lastGainSeq": 428 }
    },
    "recentActivities": ["affinity.creative", "affinity.builder", "affinity.creative"],
    "dominant": ["affinity.creative", "affinity.builder", "affinity.curious"],
    "firstTimeDone": ["activity.read", "activity.craft"],
    "claimedAffinityRewards": { "affinity.creative": 6 }
  },
  "actionCounter": 433,
  "freshness": { "obj_0193#0": { "charges": 1, "lastUseCounter": 430 } }
}
```

- `pos` is in units (K8); `yaw` in degrees.
- `recentActivities` is a ring buffer of at most 50 items.
- `dominant` is derived; it is stored for hysteresis.
- `freshness` only holds points with fewer than 3 charges (sparse).
- Inspiration lives in `wallet.currencies` (docs/47 §4.2.5).

**Content: activity definition**

```json
{
  "id": "activity.read",
  "pointType": "read",
  "affinity": { "main": "affinity.curious", "side": "affinity.scientist" },
  "reward": { "inspiration": 6, "xpMain": 10, "xpSide": 4 },
  "usesFreshness": true,
  "animSet": "anim.activity.read",
  "prop": { "frame": "el_S", "item": "prop.char.book_01" },
  "durationMs": [2400, 4800],
  "skippable": true,
  "nameKey": "activity.read.name"
}
```

**Content: Affinity definition**

```json
{
  "id": "affinity.curious",
  "iconId": "icon.affinity.curious",
  "thresholds": [0, 20, 65, 130, 210, 310, 420, 545, 685, 840],
  "rewards": [
    { "level": 2, "type": "anim", "id": "anim.idle.curious_01" },
    { "level": 3, "type": "emote", "id": "anim.emote.found_it_01" },
    { "level": 4, "type": "voice", "id": "voice.murmur.curious_01" },
    { "level": 5, "type": "part", "id": "char.necklace.magnifier_01" },
    { "level": 5, "type": "quest", "id": "quest.affinity.curious_01" },
    { "level": 6, "type": "anim", "id": "anim.activity.read_master_01" },
    { "level": 7, "type": "pose", "id": "anim.pose.magnifier_01" },
    { "level": 8, "type": "part", "id": "char.glasses.reading_01" },
    { "level": 8, "type": "quest", "id": "quest.affinity.curious_02" },
    { "level": 9, "type": "anim", "id": "anim.walk.curious_01" },
    { "level": 10, "type": "badge", "id": "badge.affinity.curious_master" }
  ],
  "nameKey": "affinity.curious.name"
}
```

Content validator rules: every level from 2 to 10 must have at least one reward in every Affinity; the reward type must match the §3.7 pattern; `part` rewards must exist in the docs/13 catalog; no reward may be a tool, part family, material or currency.

## 5. Failure cases

| Case | Cause | Prevention | Detection | Recovery |
|---|---|---|---|---|
| Character on an invalid cell (occupied, water, off-island) | layout changed after load, corrupt save | position validation in the save | check after load and after every placement command | move to the nearest reachable cell; if none, the House door; if none, the center of the starting parcel |
| App closed in the middle of an activity | lifecycle | the reward is written only in the `activity.complete` command | `state.type == Activity` on launch | state set to `Idle`; no reward was granted and no charge was spent |
| Object removed in the middle of an activity | player stored the object in Build mode | - | subscribed to object events | clip is cut, `Idle`; no reward, no penalty |
| Interaction point double-booked | race condition (NPC + player) | reservation has a single write path (command) | invariant check | player has priority; the NPC picks a new target |
| Inspiration cap exceeded | content error, old save | the add function clamps | load-time sanity check | clamp to the cap |
| XP negative / out of range | corrupt save | schema | load | clamp to 0..99,999; level is recalculated |
| Affinity reward missing from content | content rollback | IDs are never deleted | reference check | reward is skipped, others are granted; placeholder in the Notebook |
| Already-claimed reward granted again | migration bug | `claimedAffinityRewards` level counter | unit test | ownership is binary; double granting has no effect |
| Animation clip missing | content error | content validator | load | fall back to the relevant base clip (`idle_base`, `walk_base`, `activity_generic`) |
| No path found | target is an enclosed area | BLOCKED validation (plan §4.3) | empty A* result | §3.4 rule 7 |
| Personality vector is NaN | division by a total of 0 | special case for a total of 0 | unit test | equal distribution |
| `actionCounter` overflow | very long play | 32-bit; freshness is computed from differences | - | wrap-safe difference arithmetic |
| Unowned part in an outfit slot | refund, import | - | load | §3.3 rule |
| Autonomous behavior annoys the player | the character keeps wandering off | 12-cell radius limit; the camera does not force-follow the character | playtest | Settings: "karakter kendi başına dolaşsın" ("let the character wander on its own") on/off |

## 6. Tests and acceptance criteria

**Unit**

- The threshold table is consistent with the formula; `levelOf(xp)` is correct at every boundary value.
- Freshness: spending charges, regaining via the counter, reward 0 at 0 charges, own use not counted.
- Adding Inspiration is clamped at the cap; when the cap changes with the Library level, the current value is preserved.
- Personality calculation: empty history, single Affinity, ties, hysteresis.
- Reward distribution: if level 1 -> 10 is jumped in one go, all intermediate rewards are granted.

**Property-based**

- Random activity sequences: XP increases monotonically; Inspiration stays in 0..cap; `claimedAffinityRewards` never exceeds the level; autonomous activity changes no counter.
- Random placements + character commands: the character is never left on an occupied cell, in water or off the island.

**Integration (headless)**

- First-60-minutes bot: at least 3 different activities done by minute 10, at least 3 Affinities at level 3+ by minute 60.
- App kill: closing in the `Activity` state -> consistent state on launch, no double reward.
- The game is left idle for 30 minutes: Inspiration, XP and materials do not change (0 gains over time).

**Simulator (tools/econ-sim)**

- Affinity and Inspiration curves for five profiles; alarm: time spent at the cap > 10%; alarm: any Affinity does not reach level 5 within 90 days (casual profile).

**Playtesting**

- Ages 4–6: the child taps an object without help to start an activity and notices the Inspiration drop going into the jar (4 of 5 children).
- In the textless build, the Affinity level-up screen is understood (picture of what was unlocked).

**Acceptance criteria**

1. A single 24-bone skeleton is shared by the player + NPCs; all clips pass the fit test with all outfits (docs/13 §6).
2. There is no depleting character meter in the game; no value fills up with the clock.
3. The 9 level rewards of each of the 10 Affinities are defined in content and pass the validator.
4. Autonomous behavior is interrupted with a single tap; interruption latency <= 100 ms.
5. The character never gets stuck in any placement sequence (bot test with 10,000 random placements).

## 7. Dependencies

| Document / system | Relationship |
|---|---|
| docs/13 | body measurement table, slots, attachment frames, cosmetic catalog |
| docs/36 | clips, blending, secondary motion, facial expressions, skinned character budget |
| docs/20 | shared pathfinder, reservation table, resident reactions |
| docs/21 | `pet_play` activity |
| docs/08, docs/10–11 | buildings that host interaction points, House level -> outfit slots, Library level -> Inspiration cap, time system |
| docs/14 | interaction points assigned to creations, `create` reward condition |
| docs/24 | Inspiration spending, simulator |
| docs/26, docs/27 | Notebook entries, Affinity quest chains |
| docs/31, docs/30 | photo poses, character card |
| docs/34 | murmur sets |
| docs/47 | `Character`, `Activity`, `Affinity` schemas |

## 8. New constants (proposal)

Reward and threshold numbers are validated with the economy simulator.

| Constant | Value | Note |
|---|---|---|
| Bone count | 24 (20 keyframed + 4 secondary) | `rigVersion` 1 |
| Bone influences per vertex | 2 | |
| Autonomy delay | 6 s | animation flow only |
| Autonomous search radius | 12 cells | |
| Wander radius | 4–10 cells | |
| Walk / run speed | 24 / 48 units/s | run threshold 8 cells |
| Activity clip duration | 2–6 s, skippable | |
| Freshness charges | 3 | per point |
| Freshness regain | 1 charge per 4 actions | action counter; same as docs/06 §3.8 |
| First-time bonus | Inspiration x2 | once per type |
| Variety bonus | +2 Inspiration | three different types in a row |
| Activity Inspiration values | 2–8 (§3.5 table) | |
| XP main / side | 10 / 4 | |
| Affinity threshold formula | `20 x (n-1)^1,7`, rounded to 5 | L10 = 840 XP |
| Inspiration cap steps | No Library 100 · L1 120 · L2 160 · L3 200 · L4 250 · L5 300 | G0: same as docs/24 §3.6 |
| `create` reward lower bound | 6 parts, unique `bakedHash` | |
| Personality mix | 0.5 permanent + 0.5 last 50 activities | |
| Personality hysteresis | 0.03 | |
| Base idle weight | 40% | |
| Outfit slots (House L1–L5) | 2 / 4 / 6 / 8 / 10 | definitive table in docs/11 |
| First setup option count | 6 per step; 3 ready-made looks | |
| Time-at-cap alarm | > 10% | simulator |
