# 21 — Pets

> Scope: 1.0 = 3 pets (cat, dog, bird), friendship paths, bond levels, 3 active pets, pet cosmetics (12 items) | 1.1-1.2 = rabbit, turtle, duck; directly priced pet packs | online (1.5+) = the host's pets visible read-only during visits | 2.0 = fantasy pets, moving pets to the second island

## 1. Purpose and principles

Pets add warmth and attachment to the island: they follow the player, play with objects, sleep, get dressed up. A pet is a friend, not a responsibility.

Principles:

1. **No gambling.** No eggs, boxes, random rolls or rarity dice. Every pet comes through a specific **friendship path** that is visible from start to finish. A pet in the store is directly priced and what you get is clear (plan §3.7).
2. **No mandatory care.** No hunger, thirst, cleanliness or happiness meters. Feeding and petting are just pleasant interactions; skipping them changes nothing.
3. **No loss.** A pet never sulks, runs away, gets sick or looks sad. Friendship and bond only go up.
4. **No clocks, no streaks.** Path steps are **cumulative** counts ("leave fish 5 times in total"); there are no conditions like "3 days in a row" (K15).
5. **No power.** A pet grants no materials, Coins (Sikke) or speed. There is no gameplay difference between a paid pet and an earned one.
6. **Text-free.** The path is shown with illustrated steps and filling dots (K18).
7. **Same production pipeline.** Pet bodies, cosmetics and animations are generated from code; the "perfect fit" system works with each species' own proxy (plan §3.5.1; docs/13).

## 2. Decisions

| Decision | Outcome in this document |
|---|---|
| Plan §3.7 | 6 species + fantasy ones later; 3 active pets on the island at once; cosmetics can be equipped; no care. |
| Plan §8 | 1.0 content target is 3 pets: cat, dog, bird. |
| K5 | Pets are sold only as directly priced, non-consumable packs (1.1+). All three pets in 1.0 are earned through play. |
| K15 | Path steps and bowl emptying are tied to the action counter (docs/12 §3.5), not to the clock. |
| K13 | Per-species parametric body proxy, rig, pose keys; no hand-made models. |
| K14 | Naming a pet is optional; an emblem is enough; free text goes through the local filter. |
| K9 | Commands: `pet.path.deposit`, `pet.befriend`, `pet.setActive`, `pet.setMode`, `pet.interact`, `pet.equip`, `pet.setColor`. |
| Plan §7.6 | Pet share of the rigged character budget: min 2, mid 3, flagship 3 (docs/36 §3.10). |

## 3. Rules and flows

### 3.1 Species

| Species | ID | Version | Movement | Special behavior |
|---|---|---|---|---|
| Cat | `pet.cat` | 1.0 | walks, 1.4 cells/s; climbs low objects | sleeps in sunny/warm spots, gets into boxes |
| Dog | `pet.dog` | 1.0 | walks/runs, 1.8 cells/s | fetches the ball, sniffs discovery markers |
| Bird | `pet.bird` | 1.0 | flies (ignores the walkability map), lands on perch points | lands on the character's shoulder, sings |
| Rabbit | `pet.rabbit` | 1.1 | hops, 1.6 cells/s | pauses among flowers, twitches its ears |
| Turtle | `pet.turtle` | 1.1 | walks 0.5 cells/s; when it falls behind while following, it pulls into its shell and slides (2 cells/s) | small ornament carried on its shell |
| Duck | `pet.duck` | 1.2 | walks 1.0 cells/s; swims on water cells | swims in the pond, leaves a trail behind |
| Fantasy (e.g. cloud lamb, moon fox) | `pet.fantasy.*` | 2.0 | species-specific | with theme packs; directly priced or a Master Work reward |

The number of owned pets is unlimited; at most 3 are **active** (visible on the island). The others "rest" in the Animal Corner (invisible, data only).

### 3.2 Friendship path (general rules)

Every species' path has 3 stages, and the whole path is visible from the start on the pet page of the Island Notebook: the pet's silhouette + an image of each stage + as many dots as the required count.

| Stage | Name | Meaning | Visual |
|---|---|---|---|
| A1 | Trace | The player places a pet-specific object; the pet starts appearing at a distance | paw/feather prints, eyes peeking from a bush |
| A2 | Getting closer | A few gifts; the pet approaches and lets itself be petted | the pet comes within 3 cells |
| A3 | Friend | The total count is reached; the pet settles on the island | hug scene (Wow moment 10), the pet starts following |

**Gift-leaving rule (clock-free pacing):**

1. A gift is left in the pet's special **bowl** (food bowl, feeder, play area): tap the bowl -> the matching item in hand is shown as a picture -> confirm.
2. The bowl takes 1 gift at a time. While full it accepts no new gift (the bowl looks full; no warning/penalty).
3. The bowl empties once the **action counter has increased by 3** after the gift was left: the pet comes, eats/plays (4-6 s scene; if the player is elsewhere at that moment the scene is skipped, but the count is still recorded) and the counter advances by 1.
4. Counts are cumulative; they never reset, no matter how much play happens in between.
5. While the game is closed, nothing progresses and nothing is lost.
6. Every path step has a "where to find it" link: tapping a missing gift moves the camera to its source (Pier, Garden ...).

**Prerequisite:** Animal Corner L1 (first-pet target: day 1, AS 11; plan §3.2; Animal Corner at AS 11, docs/10). When the Animal Corner is built, the silhouettes of the three species appear in the Notebook and the resident Can introduces the path with pictures (docs/20).

### 3.3 Each pet's friendship path

**Cat (1.0)**

| Stage | Task | Count | Source |
|---|---|---|---|
| A1 | Place a food bowl | 1 | Workshop recipe (unlocked with Animal Corner L1) |
| A2 | Leave fish in the food bowl | 2 total | Pier fishing mini-game |
| A3 | Leave fish in the food bowl | 5 total | same (same count as the plan's example) |

Required building: Pier. On becoming friends: cat cushion recipe.

**Dog (1.0)**

| Stage | Task | Count | Source |
|---|---|---|---|
| A1 | Place a doghouse or cushion (a Creation works too: any work with a `pet_sleep` point assigned) | 1 | Workshop recipe / editor |
| A2 | Throw the ball (tap the ball -> the character throws -> the dog fetches) | 3 total | ball: Workshop crafting |
| A3 | Throw the ball | 6 total | same |
| A3 | Walk with the dog: cover 20 cells of path while the dog is following | once | - |

Ball throwing is the counterpart of the bowl rule: the same ball is not counted again until the action counter has increased by 3 (playing is unrestricted; counting is spaced out).

**Bird (1.0)**

| Stage | Task | Count | Source |
|---|---|---|---|
| A1 | Place a bird feeder | 1 | Workshop recipe |
| A2 | Leave seeds in the feeder | 4 total | Garden harvest |
| A3 | Leave seeds in the feeder | 8 total | same |
| A3 | Have at least 3 trees or shrubs within 4 cells of the feeder | state condition | decor catalog |

**Rabbit (1.1)**

| Stage | Task | Count | Source |
|---|---|---|---|
| A1 | Place a bush burrow | 1 | Workshop recipe |
| A2 | Leave carrots | 3 total | Garden |
| A3 | Leave carrots | 6 total | Garden |
| A3 | At least 5 flowers within 4 cells of the burrow | state condition | decor |

**Turtle (1.1)**

| Stage | Task | Count | Source |
|---|---|---|---|
| A1 | Place a basking stone at the water's edge (adjacent to a shore or pond cell) | 1 | Workshop recipe |
| A2 | Leave leaves | 3 total | Garden / Greenhouse |
| A3 | Leave leaves | 5 total | same |
| A3 | Walk along the shore with the turtle (10 cells) | twice | - |

**Duck (1.2)**

| Stage | Task | Count | Source |
|---|---|---|---|
| A1 | Place a pond of at least 4 water cells + reeds along its edge | 1 | terrain editing + decor |
| A2 | Leave feed (in the reeds) | 4 total | Garden |
| A3 | Leave feed | 7 total | Garden |
| A3 | Place a water lily in the pond | 1 | decor |

**Fantasy pets (2.0) and paid pets (1.1+)**

- A pet from a directly priced pack is at A3 at the moment of purchase (there is no path): the store card fully lists the pet's 3D preview, all animations, default color and the cosmetics included in the pack. There is no random content.
- Paths for earned fantasy pets follow the same three-stage pattern (e.g. moon fox: find 3 different discoveries during the night phase -> place a moon stone -> leave moon flowers 5 times in total).
- Purchases are behind the parent gate (docs/25).

**Path design rules (enforced by the content validator):**

1. Every condition at every stage is of type `count` (cumulative count), `place` (place an object) or `state` (the island's current state). `streak`, `within_time` and `daily` condition types do not exist in the schema.
2. Total gift count per species <= 10.
3. The gift's source must be a building reachable at the AS where the pet unlocks.
4. The path must be completable in at most 3 sessions on the casual profile (2 x 10 min) in the simulator.
5. If the A1 object is removed, progress is kept; when the object is placed again, the path continues where it left off.

### 3.4 After becoming friends: bond level

Bond level 1-5; it only goes up. Source: **bond points**.

| Interaction | Bond points | Counting interval |
|---|---|---|
| Petting (tap the pet -> the character pets it) | +1 | once per pet until the action counter increases by 5 |
| Playing together (`pet_play` point, ball, toy) | +1 | same |
| Optional feeding (gift in the bowl) | +1 | bowl rule (action counter 3) |
| Photo with the pet | +2 | once per pet + once per bond level |

Outside the counting interval, interaction is unrestricted: the animation plays and a heart sparkle appears; only the points are not recorded. No interaction is mandatory; points never decrease under any condition.

| Bond level | Total points | Unlocks |
|---|---|---|
| 1 | 0 (on becoming friends) | Following, 1 cosmetic slot (neck), color/pattern choice, name/emblem |
| 2 | 5 | Species-specific trick 1 (e.g. cat: paw "high five"; dog: roll over; bird: singing on the shoulder) |
| 3 | 12 | 2nd and 3rd cosmetic slots (head, back); trick 2 |
| 4 | 22 | Species-specific furniture recipe (climbing tower, agility obstacle, bird bath ...) |
| 5 | 35 | Shared photo pose with the player; the Notebook pet page is completed (CP + a few Pearls, plan §3.10) |

What the player gets for interacting: the `pet_play` activity grants 3 Inspiration (docs/12 §3.5; subject to the freshness rule).

### 3.5 Behavior (state machine)

| State | Entry | Behavior | Exit |
|---|---|---|---|
| `Follow` | mode "come with me" | Follows the player character 2-3 cells behind; sits beside the character when it stops. The bird lands on the shoulder (`omuz_S` frame) | mode change; a point of interest within 4 cells -> `Interact` (briefly), then back |
| `Roam` | mode "roam freely" | Wanders within an 8-cell radius around its home point (its bed or the Animal Corner) | point of interest -> `Interact` / `Play`; night slice -> `Sleep` |
| `Play` | a `pet_play` point is free and close | Toy play clip (4-8 s) | end -> previous mode |
| `Interact` | species point of interest (table below) | The point's clip (sniffing, scratching, perching, drinking water) | end -> previous mode |
| `Sleep` | night slices (docs/20 §3.3) or a long `Roam` | Sleeps at a `pet_sleep` point; otherwise curls up where it is | sunrise slice; petted by the player |
| `React` | the player tapped / petted / left a gift | Reaction clip + heart sparkle | end -> previous state |
| `Point` | an undiscovered discovery marker within 5 cells | The dog sniffs and barks, the cat stares, the bird circles above it; hint only, no reward | the player approached, or it played once |
| `Rest` | outside the rig budget, or mid/far tier | Static pose (sitting/sleeping baked mesh; docs/36 §3.10) | budget freed |
| `Stored` | not active | In the Animal Corner; invisible | `pet.setActive` |

**Species points of interest (interaction point tags)**

| Species | Tags |
|---|---|
| Cat | `pet_sleep`, `pet_play`, `perch_low` (low wall, chest), `warm` (sunshade, under a lamp), `box` |
| Dog | `pet_sleep`, `pet_play`, `water_bowl`, `discovery` (discovery markers), `npc` (child types) |
| Bird | `perch` (tree, fence, roof, feeder, sign), `bird_bath`, `shoulder` (player, resident) |
| Rabbit | `pet_sleep`, `flower`, `pet_play` |
| Turtle | `sun_rock`, `shore`, `pet_sleep` |
| Duck | `water`, `reed`, `pet_sleep` |

Rules:

1. **Modes** are chosen per pet in the pets section of the "Me" tab: "come with me", "roam freely", "rest in the corner" (removes it from active). Default: the first pet "come with me", later ones "roam freely".
2. At most 1 pet walks behind the player in `Follow` mode at a time; if a second "come with me" is chosen, the two pets walk in a line (at most 2; the third goes to `Roam`).
3. Pets use the points in player Creations (docs/14): a cat goes into a cat house the player built. Creation points get 1.5x weight in selection.
4. Pathfinding is the same as docs/20 §3.4. Differences: the bird does not use the walkability map (it flies in arcs from perch to perch; flight height 2-4 cells); water cells are walkable for the duck; the cat jumps onto `perch_low` points (height <= 1 cell).
5. Tick: the same 4 Hz core tick as NPCs; pets are subject to the NPC active-set rule. A pet in `Follow` mode is always active.
6. Reservations share the table with NPCs; pet points (`pet_*`, `perch*`) are open only to pets.
7. A pet never blocks placement: if an object is placed on it, it steps aside (same as docs/12 §3.4 rule 5).
8. A pet trapped in an enclosed area is moved to the nearest connected cell with a dust cloud.
9. Residents react to pets (docs/20 §3.7); child types walk up to the pet and pet it.
10. A pet never plays a sad, hungry or sick clip under any circumstances; such clips do not exist in the content.

### 3.6 Body proxy, rig and cosmetics (per species)

Each species carries a small copy of the docs/13 system: measurement table -> proxy -> frames -> offset shell -> fit test. Measurements are in sub-units (ab; docs/13 §3.1).

| Species | Shoulder/back height | Body length | Head semi-axes (x/y/z) | Neck radius | Bones | Triangles (LOD0 / LOD1) |
|---|---|---|---|---|---|---|
| Cat | 60 | 84 | 26 / 24 / 24 | 10 | 11 | 1,400 / 450 |
| Dog | 76 | 100 | 30 / 28 / 32 | 13 | 12 | 1,500 / 500 |
| Bird | 34 (total height) | 30 | 12 / 12 / 12 | 6 | 8 | 700 / 250 |
| Rabbit | 48 | 60 | 22 / 22 / 22 | 9 | 12 | 1,300 / 450 |
| Turtle | 28 (top of shell) | 56 | 12 / 11 / 14 | 7 | 8 | 1,000 / 350 |
| Duck | 50 (total height) | 52 | 15 / 15 / 16 | 7 | 8 | 1,000 / 350 |

**Rigs**

| Species | Bones |
|---|---|
| Cat (11) | `root, hips, chest, neck, head, leg_FL, leg_FR, leg_BL, leg_BR, tail_a, tail_b` |
| Dog (12) | cat + `ears` |
| Bird (8) | `root, body, head, wing_L, wing_R, tail, leg_L, leg_R` |
| Rabbit (12) | `root, hips, chest, neck, head, ear_L, ear_R, leg_FL, leg_FR, leg_BL, leg_BR, tail` |
| Turtle (8) | `root, shell, neck_head, leg_FL, leg_FR, leg_BL, leg_BR, tail` |
| Duck (8) | `root, body, neck, head, wing_L, wing_R, leg_L, leg_R` |

Tail and ear bones use spring-based secondary motion (docs/36 §3.6 parameter family). At most 2 influences per vertex.

**Attachment frames (every species):** `basUstu`, `boyun`, `sirt`. Species-specific additions: `pence` on the bird (perch contact), `kabukUstu` on the turtle (in place of the back frame).

**Cosmetic slots (3)**

| Slot | Frame | Fit definition | Bond level |
|---|---|---|---|
| neck | `boyun` | Neck ring; inner radius = the species' effective neck radius (collar, scarf, bow tie, bell) | 1 |
| head | `basUstu` | Inner profile that sits on the head ellipsoid; ear gaps are generated from the species' ear positions (tiny hat, crown, flower) | 3 |
| back | `sirt` / `kabukUstu` | Contact patch on the effective back surface + a strap that wraps under the body (cape, small bag, saddle; shell ornament on the turtle) | 3 |

- 1.0 cosmetic count: 12 (4 per slot). Every cosmetic is a **single recipe** and is regenerated for each species from that species' proxy: the same "red scarf" fits both the cat and the bird. The species x cosmetic matrix is not filled in by hand.
- If a cosmetic recipe cannot be applied to a species (e.g. a backpack on the bird), it is disabled with `excludeSpecies` in its definition; it does not appear in the wardrobe for that species.
- Layers: skin/fur 0 -> cosmetic +2 (stacking rule same as docs/13 §3.3; pets have no clothing layer).
- Overlap rules: head x neck are disjoint; back strap x neck ring: the strap passes 4 ab behind the neck ring; on the bird, a back cosmetic cannot cover the wing root area (`wing` occupancy mask).

**Color and pattern (free, K20)**

| Channel | Meaning |
|---|---|
| A | main fur/feather color |
| B | secondary (belly, paw tips, wing tips, shell pattern) |
| C | detail (nose, beak, inner ear) |

Patterns by species: solid, tabby (stripes), spotted, socks (paw tips), patched (cat, dog, rabbit); wing-banded, chest-spotted (bird, duck); hexagonal shell, ringed shell (turtle). Palette in docs/35; all colors open from day one. Color/pattern can be changed at any time.

**Build and budget:** the pet + its cosmetics are one mesh, one material (the character material), 1 draw call. Triangle cap with cosmetics: the table's LOD0 value + 500.

### 3.7 Animation sets

Pose key format: docs/36 §3.1. Minimum set per species (complete for the 1.0 species; others in their version):

| Clip | Cat | Dog | Bird |
|---|---|---|---|
| idle (2 variants) | tail swish, grooming | panting with tongue out, ear scratch | head tilt, feather fluff |
| walk / run (generator) | 4-leg diagonal gait | walk + gallop | hopping walk + flight loop |
| sit, sleep | curling up | lying on its side | puffing up on the perch |
| petted reaction | purring, arching its back | tail wagging, belly up | rubbing on the shoulder |
| eat | eating from the bowl | eating from the bowl | pecking |
| play | yarn ball/box | fetching the ball | flying through a ring |
| trick 1 / 2 | paw "high five" / high leap | roll over / standing on two legs | singing on the shoulder / mid-air flip |
| hint (`Point`) | ears up, staring | sniffing, barking | circling above |
| follow stance | sitting next to the character | same | landing on/leaving the shoulder |
| shared photo pose | in the arms | side by side, paw raised | perching on a finger (hand) |

Quadruped gait generator: the four-legged version of the docs/36 §3.3 formulas (diagonal leg pairs in the same phase; when running, front and back pairs half a phase apart). Parameters are in the species file.

Sound: species-specific short sounds (meow, bark, chirp) in docs/34; sounds are never in a "complaining" tone.

### 3.8 UI flow (summary)

1. **Notebook -> Pets page:** one card per species. Not yet friends: silhouette + images of the three stages + filling dots. Friends: the pet's render + bond level (5 paws) + images of what has been unlocked.
2. **Me -> Pets:** a strip of owned pets; each has a mode selector (3 pictograms), cosmetic slots, color/pattern, name/emblem.
3. **Tapping a pet on the island:** contextual ring: pet, play (if a toy is nearby), change mode, photo.
4. **Tapping the bowl:** if a suitable gift is in hand, an illustrated confirmation; otherwise the gift's faded outline + "where to find it".
5. If the player wants to make a fourth pet active: the cards of the three active pets are shown and one is moved to "rest in the corner" (the pet waves and goes into the Animal Corner; no negative scene).

## 4. Data

Schemas in docs/47 (`Pet`, `PetState`, `PetCosmetic`).

**Species definition**

```json
{
  "id": "pet.cat",
  "ver": 1,
  "rigVersion": 1,
  "bodyTable": "content/pets/cat_body_01.json",
  "frames": ["basUstu", "boyun", "sirt"],
  "move": { "mode": "walk", "speed": 1.4, "canPerchLow": true, "canSwim": false, "canFly": false },
  "interests": ["pet_sleep", "pet_play", "perch_low", "warm", "box"],
  "patterns": ["solid", "tabby", "spotted", "socks", "patched"],
  "defaultColors": { "A": 30, "B": 2, "C": 14 },
  "animSet": "anim.pet.cat",
  "voice": "voice.pet.cat_01",
  "unlock": { "building": "building.pet_corner", "level": 1 },
  "path": [
    { "stage": 1, "conditions": [ { "type": "place", "item": "deco.pet.food_bowl_01", "count": 1 } ] },
    { "stage": 2, "conditions": [ { "type": "count", "action": "deposit", "item": "res.fish", "target": "deco.pet.food_bowl_01", "total": 2 } ] },
    { "stage": 3, "conditions": [ { "type": "count", "action": "deposit", "item": "res.fish", "target": "deco.pet.food_bowl_01", "total": 5 } ] }
  ],
  "depositCooldownActions": 3,
  "bond": { "thresholds": [0, 5, 12, 22, 35],
            "rewards": [ { "level": 2, "type": "trick", "id": "anim.pet.cat.trick_highfive_01" },
                         { "level": 3, "type": "slots", "ids": ["head", "back"] },
                         { "level": 3, "type": "trick", "id": "anim.pet.cat.trick_leap_01" },
                         { "level": 4, "type": "recipe", "id": "recipe.deco.pet.cat_tower_01" },
                         { "level": 5, "type": "pose", "id": "anim.pose.pet.cat_hold_01" } ] },
  "nameKey": "pet.cat.name"
}
```

**Cosmetic definition**

```json
{
  "id": "petcos.neck.scarf_01",
  "ver": 1,
  "slot": "neck",
  "recipe": "petcos.neck.wrap",
  "params": { "width": 6, "knot": "side", "tail": 8 },
  "colorChannels": 2,
  "defaultColors": { "A": 5, "B": 33 },
  "excludeSpecies": [],
  "unlock": { "type": "recipe", "recipeId": "recipe.tailor.pet_scarf_01" },
  "nameKey": "item.petcos.neck.scarf_01.name"
}
```

**Player state**

```json
{
  "pets": {
    "paths": {
      "pet.cat": { "stage": 2, "counts": { "deposit:res.fish": 3 }, "bowlFilledAtCounter": 512 },
      "pet.dog": { "stage": 0, "counts": {} }
    },
    "owned": [
      { "uid": "p_01", "species": "pet.bird", "name": null, "emblem": [9, 27, 3],
        "colors": { "A": 22, "B": 40, "C": 12, "pattern": "wing_band" },
        "cosmetics": { "neck": "petcos.neck.scarf_01", "head": null, "back": null },
        "bond": 14, "bondLastCounter": { "pet": 498, "play": 470 },
        "active": true, "mode": "follow", "homePoint": "obj_0412#0", "source": "path" }
    ]
  }
}
```

Not saved: position, current state, animation (computed on load from the mode and home point; a pet in `follow` mode appears next to the character).

## 5. Failure cases

| Case | Cause | Prevention | Detection | Recovery |
|---|---|---|---|---|
| The path gift has no source | building removed/stored | content validator (rule 3); "where to find it" | check when the path card opens | the card shows the silhouette of the required building; progress is kept |
| A1 object removed | the player is rearranging | - | object event | progress is kept; the pet becomes invisible; continues when the object is placed again |
| App closed while the bowl is full | lifecycle | `bowlFilledAtCounter` in the save | load | processed silently on launch once the counter condition is met (scene skipped) |
| Double count | gift command sent twice | the bowl takes a single gift; the command is idempotent | unit test | second call has no effect |
| State condition broken later (trees removed) | the island changed after A3 | the condition is only checked at the moment of befriending | - | the friendship is not revoked |
| Active pet count > 3 | corrupt save, import | command validation | load plausibility check | the extras are moved to "rest in the corner" |
| Animal Corner removed/stored | the player moved the building to inventory | - | building event | active pets stay on the island; `Stored` pets are kept; home point becomes the nearest `pet_sleep` or the starting parcel |
| Home point (bed) removed | rearranging | - | object event | another `pet_sleep`; otherwise the Animal Corner door |
| Pet in an enclosed area/occupied cell | placement | stepping aside | tick invariant check | nearest connected cell with a dust cloud |
| Perch/point gone (while the bird is in the air) | object removed | - | reservation invalid | nearest perch; otherwise the character's shoulder; failing that, it lands on the ground |
| Species definition missing from content | content rollback | IDs are never deleted | load | the pet is quarantined (data kept), the island loads; it returns when the definition comes back |
| Cosmetic cannot be applied to this species | `excludeSpecies`, old save | hidden in the wardrobe | build | the cosmetic is unequipped and stays in the inventory |
| No entitlement for a paid pet (refund, before restore) | store | entitlement cache (docs/25) | reconciliation on launch | the pet is moved to "rest in the corner", not deleted; it can be activated again when the entitlement returns; bond points are kept |
| Rig budget exceeded | crowded scene | `Rest` state | frame time | the farthest pet switches to a static pose |
| Name caught by the filter | free text | local filter (docs/33) | at input time | the name is not saved; the emblem remains |
| Fit test failure (new species/cosmetic) | recipe error | CI gate | `fit:test --pet` | the content cannot enter the pack |

## 6. Tests and acceptance criteria

**Unit**

- Path progression: cumulative counting, stage transitions, A1 object remove/place, state condition evaluation.
- Bowl rule: does not empty before the action counter increases by 3; does not accept a second gift while full.
- Bond points: counting interval, thresholds, reward distribution, never decreasing on any path.
- Active pet limit and mode transitions.
- Bird flight path: perch to perch, independent of obstacles, within the island bounds.

**Property-based**

- Random command sequences of gifts/petting/placement/activation: bond and path counters are monotonic; active <= 3; no pet in an occupied cell or outside the island; save -> load -> save is byte-identical.
- Content validator: no forbidden condition type on any path (`streak`, `within_time`, `daily`); total gifts <= 10.

**Fit test (pet mode of docs/13 §6)**

- 8 key poses per species: rest, walk extremes (2), sit, sleep, jump/flight, eat (head down), petted (back arched/belly up).
- Cosmetic pair combinations (neck x head x back; 5 x 5 x 5 = 125, full coverage) x 8 poses x species.
- Thresholds same as docs/13 §6.1 (M1, M2, M3, M5). 0 failures required.
- A contact sheet for every species and every cosmetic (8 angles x 4 poses), human sign-off.

**Integration (headless)**

- Cat path bot: food bowl -> 5 fish -> friend; the action counter condition is met in between; total action count within the simulator target.
- The game left open untouched for 30 minutes: path and bond counters do not change.
- Played for 7 game days without any feeding/petting: no pet's state, appearance or behavior changes negatively (no-mandatory-care test).

**Simulator**

- Active profile: first pet on day 1 (AS 11; plan §3.2), all three pets by day 7; alarm: any path longer than 3 sessions.

**Performance**

- Min device: 3 active pets (2 rigged + 1 static) + player + 3 NPCs within budget (docs/36 §3.10).

**Playtests**

- Ages 4-6: the child understands what to do from the path card in the Notebook without text and leaves the first gift unassisted (4 out of 5 children).
- Parent interview: a negative answer to "does the pet pressure the child to come back to the game?" (verifying there is no pressure).

**Acceptance criteria**

1. No random pet rolls in the game; every path is visible in the Notebook from start to finish.
2. No pet system depends on the clock, the calendar or streaks.
3. Skipping care produces no negative outcome.
4. The 3 species and 12 cosmetics in 1.0 pass the fit test with 0 failures.
5. The same cosmetic recipe fits all three species without code changes.

## 7. Dependencies

| Document / system | Relationship |
|---|---|
| docs/13 | proxy, offset shell, frame, fit test, dressing compiler, color channels |
| docs/36 | pose key format, quadruped generator, secondary motion, static pose, rig budget |
| docs/12 | action counter, `pet_play` activity and Inspiration, the character's petting/throwing clips, shoulder frame |
| docs/20 | pathfinder, reservation table, active set, resident reactions, Animal Corner resident |
| docs/10-11 | Animal Corner, Pier, Garden levels and their unlock AS |
| docs/14 | assigning `pet_*` and `perch` points to Creations |
| docs/16, docs/22 | pet objects (bowl, feeder, doghouse, cushion) and their recipes |
| docs/24, docs/25 | path pacing simulation; directly priced pet packs, entitlements |
| docs/26 | Notebook pet pages |
| docs/31 | photos with pets, shared pose |
| docs/33 | name filter |
| docs/34 | pet sounds |
| docs/47 | schemas |

## 8. New constants (proposal)

Path and bond numbers are validated with the economy simulator.

| Constant | Value | Note |
|---|---|---|
| 1.0 species | cat, dog, bird | plan: "3 pets" |
| Species release order | rabbit + turtle 1.1, duck 1.2, fantasy 2.0 | |
| Prerequisite | Animal Corner L1 | |
| Path stages | 3 (Trace, Getting closer, Friend) | |
| Cat path | 1 bowl + 5 fish total | plan example |
| Dog path | 1 doghouse + 6 balls total + 20 cells of walking together | |
| Bird path | 1 feeder + 8 seeds total + 3 trees/shrubs (4 cells) | |
| Rabbit path | 1 burrow + 6 carrots total + 5 flowers (4 cells) | |
| Turtle path | 1 stone + 5 leaves total + 2 shore walks (10 cells) | |
| Duck path | pond with 4 water cells + reeds + 7 feed total + water lily | |
| Bowl emptying condition | action counter +3 | |
| Max gifts per path | 10 | |
| Path completion target | <= 3 sessions (casual profile) | |
| Bond thresholds (L2-L5) | 5 / 12 / 22 / 35 | |
| Bond point counting interval | action counter +5 | per pet |
| Photo bond points | +2 | |
| Active pets | 3 | from the plan |
| Pets following the player | at most 2 | |
| Rigged pets (min / mid / flagship) | 2 / 3 / 3 | docs/36 |
| `Roam` radius | 8 cells | |
| `Point` radius | 5 cells | |
| Speeds | cat 1.4 · dog 1.8 · rabbit 1.6 · duck 1.0 · turtle 0.5 (slide 2.0) cells/s | |
| Bird flight height | 2-4 cells | |
| Species measurement table | §3.6 | ab |
| Bone counts | 11 / 12 / 8 / 12 / 8 / 8 | |
| Triangle caps | §3.6 table; +500 with cosmetics | |
| Cosmetic slots | 3 (neck, head, back) | |
| 1.0 pet cosmetics | 12 (4 per slot) | separate from the 120 character parts |
| Pet fit test | 8 poses x 125 combinations x species | |
| Strap-neck gap | 4 ab | |
