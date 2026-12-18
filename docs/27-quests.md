# 27 — Quests
> Scope: 1.0 = quest system, condition language, picture quest bubble, 3 daily suggestions, 60 quests (including the tutorial chain). The seasonal event's own quest chain is in docs/28 and is not part of these 60. 1.1-1.4 = remaining resident stories (the other 13 residents of 1.0 buildings + 8 new buildings), new seasonal chains, chains for new collection books (1.3-1.4). Online (1.5+) = social quests (visits, reactions), server-side delivery of event rewards. 1.6 = weekly challenge quests. 2.0 = Master Works stage quests.

## 1. Purpose and principles

Quests show the player **one** answer to the question "what can I do now?"; they do not run the sandbox, they add color to it.

Principles:

1. **Single bubble.** Only one quest is visible in the HUD at a time (plan §3.10). The rest are in the Notebook.
2. **A quest locks nothing.** Systems unlock with Island Level (AS) (docs/24 §3.3), not with quests. A player who does no quests is never denied a building, tool or parcel.
3. **No timers, no loss (K15).** No quest ever expires, there are no streaks, and skipped suggestions neither pile up nor are punished.
4. **Creation is not mandatory.** Every quest that asks for a Creation is either of the "creative suggestion" type or offers a Creation-free path through `any` (plan §4.11).
5. **Told with pictures (K18).** Quest = picture of the goal + progress ring + picture of the reward. Sentences are secondary; in the textless build every quest must be understandable.
6. **Data-defined.** Quest = a `Quest` record + a condition expression. No code is written for a new quest; adding a new condition type requires an ADR.
7. **Retroactively fair.** If the player already did what the quest asks before the quest arrived, they are not asked to do it again (state conditions).

## 2. Decisions

| Decision | Result |
|---|---|
| Plan §3.10 | Single quest bubble + Notebook list. Types: tutorial, story, building, collection, discovery, crafting, social, creative challenge, seasonal. Daily: "3 suggestions, if you like". |
| Plan §3.16 | Tutorial: one sentence + ghost finger, every step skippable, no lock blocks the screen for longer than 3 s. |
| Plan §7.3 | Conditions are written in a small, data-defined language: `{type:"place", tag:"bench", count:1}`. |
| K9 | Quest progress is derived from the event bus; reward delivery is a `Command`. |
| K15 | No timed quests, countdowns or streaks. The condition language has no duration field. |
| K18 | The bubble and the quest card read without text. |
| Plan §8 | 1.0 content target: 60 quests. |

## 3. Rules and flows

### 3.1 Quest types

| Type | ID prefix | Source | Repeat | Shown in the bubble? | Count in 1.0 |
|---|---|---|---|---|---|
| Tutorial | `quest.tutorial.*` | First-session flow | Once; skippable (the reward is still granted) | Yes, highest priority | 12 |
| Story | `quest.story.*` | Island residents; starts when the building is built; 5 steps per resident | Once | Yes | 15 |
| Building | `quest.build.*` | Goals unlocked by AS | Once | Yes | 8 |
| Collection | `quest.collect.*` | Notebook | Once | Yes | 5 |
| Discovery | `quest.explore.*` | Parcels, time of day, weather | Once | Yes | 6 |
| Crafting | `quest.craft.*` | Stations | Once | Yes | 6 |
| Creative suggestion | `quest.create.*` | Workshop | Once; not mandatory, "hide" removes it from the bubble | Yes, low priority | 6 |
| Social | `quest.social.*` | World tab (1.0: sample island, share card) | Once | Yes | 2 |
| Daily suggestion | generated from a template | 3 daily suggestions | New every day; does not pile up | Only if there is no other quest | not counted |
| Visitor request | docs/20 | NPC | Continuous | No (the NPC's own bubble) | not counted |
| Seasonal | `quest.event.*` | Event pack (docs/28) | Per event | Yes, in the event color | not counted |
| Weekly theme | docs/28 | World tab | Weekly suggestion | No (in the World tab) | not counted |

### 3.2 Quest state machine

```
LOCKED --(unlock condition met)--> READY
READY --(automatic; in tutorial/story order)--> ACTIVE          // onStart rewards are granted here
ACTIVE --(condition met)--> COMPLETE_PENDING                    // waits for the reward to be claimed, no timer
ACTIVE --(tutorial: "skip" / creative: "hide")--> SKIPPED | HIDDEN
COMPLETE_PENDING --(tap the bubble or card: ClaimQuestCommand)--> CLAIMED
SKIPPED --> CLAIMED                                             // when the tutorial is skipped, the reward is still delivered
HIDDEN --(from the Notebook: "show")--> ACTIVE
```

State names: LOCKED (KİLİTLİ), READY (HAZIR), ACTIVE (ETKİN), COMPLETE_PENDING (TAMAM_BEKLİYOR), SKIPPED (ATLANDI), HIDDEN (GİZLİ), CLAIMED (ALINDI).

Rules:
1. The number of ACTIVE quests at a time is unlimited (all progress in the background); the bubble shows only one.
2. The `unlock` field is written in the condition language (usually `as_reach`, `build`, `quest_complete`).
3. `onStart` rewards: the recipe/materials needed to do the quest (e.g. a bench recipe, 4 planks). This way a quest carries its own prerequisite.
4. If a state condition is already met, the quest moves to COMPLETE_PENDING the moment it becomes READY; the player claims the reward and redoes nothing.
5. Claiming a reward is idempotent. The Storehouse cap does not block reward materials (docs/24 §3.9-3).
6. No quest can be cancelled or lost. A HIDDEN quest keeps progressing.

### 3.3 Which quest the bubble shows

The bubble selection is recomputed only on an event (quest state changed, reward claimed, player pinned a quest); it never rotates on its own.

Priority order (first match wins):
1. The quest the player **pinned** from the Notebook.
2. A quest in COMPLETE_PENDING (the oldest).
3. The active tutorial step.
4. The active seasonal quest (while the event is on, unless the player hid the event).
5. The active story step (the resident who progressed most recently).
6. The building/collection/discovery/crafting quest with the highest progress percentage.
7. A creative suggestion.
8. One of the daily suggestions.
9. If there is none, the bubble is hidden (an empty bubble is never shown).

### 3.4 Picture quest bubble

Position: on the left of the HUD (on the right in the left-handed layout), inside the safe area. Size: 64 dp circle + 24 dp reward badge. Touch target 64 dp.

| Element | Content |
|---|---|
| Main picture | A picture of the goal: for an object/building/material quest, a render of the real model; for an action quest, the action icon (photo, gather, wear...). Source: the condition's `icon` derivation (§3.6) |
| Progress ring | A ring that fills around the circle (`progress / goal`) |
| Count dots | If the goal is 1-5, a row of dots under the ring; above 5, only the ring + a small secondary number |
| Reward badge | Bottom right, a picture of the most valuable reward (recipe > cosmetic > Pearls > Coins) |
| Type color | Ring color by type (tutorial coral, story yellow, seasonal in the event color, others neutral); color never carries meaning on its own |

State behavior:

| State | Appearance | Sound/haptics |
|---|---|---|
| New quest | The bubble bounces once, the main picture "unboxes" | Short chime |
| Progress | The ring fills, the matching dot lights up | Light tick |
| Completed | The bubble turns into a gift box and glows softly (no blinking) | Completion chime, single vibration |
| Build mode / editor / photo mode | The bubble shrinks by 60% and turns semi-transparent; hidden in photo mode | - |
| Reduced motion | No bounce; only a color transition | - |

Interaction:
- **Tap (ACTIVE):** "show" behavior. The camera pans to the goal and a ghost finger shows the first step (e.g. Build button -> category -> object). If the goal is a material, the docs/23 "tap the missing item" flow runs.
- **Tap (COMPLETE_PENDING):** reward delivery + 2-3 s celebration (skippable).
- **Long-press / swipe up:** quest card (bottom sheet): large picture, condition rows (each row a picture + ring), rewards, an optional single sentence (if labels are on), "Pin", "Hide" (creative/daily), "Skip" (tutorial), a voice guidance button (if the language pack has it).
- The bubble never opens a window by itself and never pauses the game.

The list in the Notebook: picture tabs by type; each row is a horizontal version of the bubble (picture, ring, reward). Completed quests go on the "done" shelf; story chains appear as 5 steps under the resident's portrait.

### 3.5 3 daily suggestions

- Unlocks at AS 6. A "Bugün ne yapsam?" ("What should I do today?") shelf in the Notebook: 3 picture cards.
- Generation: from the template pool, based on the player's **unlocked** systems, a deterministic pick with `seed = hash(playerId, yerelTarih)` (local date); the three suggestions come from three different categories.
- Templates (1.0): place something; do an activity (a randomly chosen Affinity type); craft a recipe; complete a request; take a photo; try an Inspiration card; gather a resource type; change your character's look.
- Reward (per suggestion): `r5(15 * g(AS))` Coins (Sikke) + 5 Inspiration. No CP.
- Refresh: on the first launch after the calendar day changes; the player can also swap all three with a "refresh" button (usable once every 60 Effort Points (EP)).
- An undone suggestion disappears quietly: it does not pile up, counts toward no streak, and there is no "you missed it" message. Finishing all three gives no extra reward (no completion pressure).

### 3.6 Condition language

A condition expression is either a single **condition node** or a **combinator**. All numbers are integers. What the language deliberately does not contain: time limits (`within`, `before`), negation (`not`), score/ranking thresholds, real clock time, real money.

**Combinators**

| Combinator | Meaning | Progress display |
|---|---|---|
| `all: [..]` | All must be met | Each sub-condition is a row; ring = fraction met |
| `any: [..]` | One is enough | The furthest-along sub-condition is shown |
| `seq: [..]` | In order; the next one does not count until the current one is met | Only the current step is shown |

At most 2 levels of nesting (validator).

**Common fields** (optional on every condition node)

| Field | Values | Default |
|---|---|---|
| `count` / `qty` / `cells` | target number | 1 |
| `distinct` | `true`: distinct IDs are counted | `false` |
| `since` | `ever` (from the start) or `accept` (after the quest became ACTIVE) | `ever` for state conditions, `accept` for action conditions |
| `when` | context filter: `{timeOfDay, weather, zone, eventActive}` | none |
| `icon` | manual override for the bubble picture | derived from the condition |

**State conditions** (look at the current game state; always retroactive)

| `type` | Fields | Meaning | Event listened to |
|---|---|---|---|
| `as_reach` | `level` | Island Level at least | `progression.levelUp` |
| `build` | `building`, `count?` | The building is built on the island (or any `count` buildings with `any`) | `building.placed` |
| `upgrade` | `building` or `any`, `level`, `count?` | Building(s) at least at this level | `building.upgraded` |
| `own` | `recipe` or `asset` or `part` | Ownership of a recipe/object/part | `inventory.changed` |
| `have` | `res`, `qty` | At least this much in stock (not spent) | `materials.changed` |
| `parcel_count` | `count` | Total parcels | `parcel.opened` |
| `placed` | `asset` or `tag`, `count`, `distinct?`, `near?{building or zone, radius}` | Objects currently standing on the island | `object.placed/removed/moved` |
| `wearing` | `slot` or `tag` | The character is currently wearing | `character.changed` |
| `collection_entry` | `ref` or `category` or `any`, `count` | Recorded collection entries | `collection.entry` |
| `collection_page` | `page` or `any`, `count` | Pages completed with their reward claimed | `collection.pageClaimed` |
| `museum_exhibit` (1.1) | `count`, `category?` | Items exhibited in the Museum | `museum.changed` |
| `affinity_reach` | `affinity`, `level` | Affinity level | `affinity.levelUp` |
| `pet_befriend` | `pet` or `any`, `count` | Animals whose friendship is complete | `pet.befriended` |
| `research_unlock` | `node` or `any`, `count` | Unlocked research | `research.unlocked` |
| `quest_complete` | `quest` or `questType`, `count` | Claimed quests | `quest.claimed` |

**Action conditions** (count events)

| `type` | Fields | Meaning | Event listened to |
|---|---|---|---|
| `place` | `asset` or `tag`, `count`, `distinct?` | Placing an object (moving does not count; the same `uid` counts once) | `object.placed` |
| `gather` | `res`, `qty` | Gathering from a resource node | `harvest.done` |
| `craft` | `recipe` or `kind` or `tag` or `any`, `count`, `distinct?` | Crafting output | `craft.done` |
| `deliver` | `res` or `asset` or `food`, `qty`, `to?` | Delivery; **spent** when the reward is claimed | deliver button |
| `creation_finish` | `count`, `minParts?`, `usesTag?`, `hasEmblem?`, `hasDrawing?`, `hasAnimation?` | Completing a Creation | `creation.finished` |
| `blueprint_save` | `count` | Saving a Blueprint | `blueprint.saved` |
| `blueprint_place` | `count` | Rebuilding from a Blueprint | `blueprint.placed` |
| `blueprint_import` | `count` | Importing a Blueprint code | `blueprint.imported` |
| `open_and_modify` | `count` | Opening a ready-made object and saving your own version | `creation.forked` |
| `animate_use` | `behavior` or `any`, `count` | Attaching an Animate behavior | `creation.animated` |
| `drawing_use` | `count` | Applying a Drawing Board drawing to a surface | `drawing.applied` |
| `photo_take` | `count`, `subjectTag?`, `withPet?`, `withCreation?` | A shot in photo mode (saving is enough; sharing is not required) | `photo.taken` |
| `share_card_create` | `count` | Preparing a share card (sharing outside the game is not required) | `sharecard.created` |
| `discover` | `discovery` or `category` or `any`, `count` | Discovery | `discovery.found` |
| `activity_do` | `activity` or `affinity` or `any`, `count`, `distinct?` | Character activity (read, play music, sports...) | `activity.done` |
| `minigame_play` | `game`, `count` | A mini-game round (no score threshold) | `minigame.finished` |
| `request_complete` | `npc` or `any`, `count` | Visitor request | `request.completed` |
| `customize` | `slot` or `any`, `count` | Changing the look | `character.changed` |
| `terrain_paint` | `paint` or `any`, `cells` | Painting the ground | `terrain.painted` |
| `terrain_height` | `cells` | Editing height | `terrain.raised` |
| `zone_tag` | `count` | Tagging a zone | `zone.tagged` |
| `skin_apply` | `building` or `any` | Applying a building exterior skin | `building.skinned` |
| `sky_set` | `timeOfDay?`, `weather?` | Turning the Sky Dial | `sky.set` |
| `visit_island` | `sample` or `any`, `count` | Touring an island read-only | `visit.ended` |
| `event_token` | `event`, `qty` | Earning event tokens | `event.tokenEarned` |

**Tutorial only** (the validator rejects them in any other type)

| `type` | Fields | Meaning |
|---|---|---|
| `tap` | `target` | Tapping a specific world object/button |
| `move_to` | `target` | Walking the character to a marked point |
| `ui_open` | `screen` | Opening a screen |
| `camera_gesture` | `kind` (pan, zoom, rotate) | Performing a camera gesture |

Total: 15 state + 25 action + 4 tutorial = 44 condition types; 3 combinators.

**Evaluation model**
1. Each condition type subscribes to one or more core events; the quest system does not run queries, it listens to events (plan §7.2: systems do not call each other).
2. State conditions are recomputed with a pure selector when the relevant event arrives; their progress is not stored in the save (it is derived).
3. Action condition counters are kept in `QuestState.progress[i]`; for `distinct`, a small ID set is stored (at most `count` elements).
4. `deliver` is the only special case: the condition moves to COMPLETE_PENDING when "enough in stock", and the material is deducted **when the reward is claimed**; if stock is insufficient at that moment, the quest goes back to ACTIVE.
5. The `when` filter is evaluated against the context at event time (time of day, weather, zone tag).
6. **Bubble picture derivation:** if there is an `asset/recipe/building/res/food` field, its render; if there is a `tag`, the tag's representative object (tag table); otherwise the condition type's action icon. For `all`, the first unmet sub-condition.

### 3.7 Reward rules

| Reward type | Rule |
|---|---|
| Coins | `r5(30 * g(AS_görev) * k)` (AS_görev = the quest's AS), k = 1 / 2 / 3 (docs/24 §3.5). The tutorial and the first 4 building quests have fixed values (table below). |
| Inspiration | 5-20; the part above the cap is not granted |
| Pearls | Only at the end of a story chain (5) and in the seasonal event (docs/28) |
| Recipe / object / cosmetic | One-time; an object reward arrives as a "ready copy" |
| Materials | Via `onStart`; may exceed the Storehouse cap |
| CP | A quest **does not** grant Liveliness Points (CP) directly. The action the quest asks for produces CP through its own channel (building, placement, discovery, photo...). Photo quests trigger the `cp.photo` channel (including its quota of 3 per AS) |

Rule: if a recipe is granted only as a quest reward, that quest cannot be of a non-skippable type **or** it still grants the reward when skipped (tutorial). This way no content is left unreachable because of a quest.

### 3.8 Tutorial rules

1. Every step: at most one sentence (if labels are on) + ghost finger + the character demonstrating the action itself. Voice guidance is optional.
2. Every step has a "Skip" button (inside the card; 64 dp). The reward and `onStart` materials of a skipped step are still granted.
3. The screen is never locked for longer than 3 s at any step; all HUD buttons work during the tutorial. If the player does something else, the tutorial waits and never scolds.
4. If a condition is already met, the step passes by itself (if the player built the Garden before the tutorial, they are not asked to build it again).
5. The tutorial chain is not a `seq`: steps are linked to each other through `unlock`, but each is a separate quest (save and analytics are per step).
6. "Replay the tutorial" in Settings (1.1) does not change quest state; it only replays the demonstrations.

### 3.9 1.0 quest list (60)

The Coins column is the delivery reward. "AS" is the level at which the quest unlocks. Conditions are written in the §3.6 language. Quest names are Turkish in-game copy; the English in parentheses is a translation for reference.

**Tutorial (12)**

| # | ID | Name | Condition | AS | Reward |
|---|---|---|---|---|---|
| 1 | `quest.tutorial.bottle_01` | Şişeyi aç ("Open the bottle") | `tap{target: "world.bottle"}` | 1 | Letter, the island's first light, 200 Coins (starting wallet) |
| 2 | `quest.tutorial.walk_01` | Karaya yürü ("Walk ashore") | `move_to{target: "marker.beach"}` | 1 | 30 |
| 3 | `quest.tutorial.look_01` | Görünüşünü seç ("Choose your look") | `customize{slot: any, count: 1}` | 1 | 40 + first outfit set |
| 4 | `quest.tutorial.house_01` | Evi kutudan çıkar ("Unbox the house") | `build{building: bld.home.house}` | 1 | 60 + 5 decor recipes |
| 5 | `quest.tutorial.garden_01` | Bahçeyi kur ("Build the garden") | `build{building: bld.nature.garden}` | 2 | 70 |
| 6 | `quest.tutorial.decor_01` | Üç süs yerleştir ("Place three decorations") | `place{tag: deco, count: 3, distinct: true}` | 2 | 80 |
| 7 | `quest.tutorial.gather_01` | Odun ve taş topla ("Gather wood and stone") | `all[gather{res: wood, qty: 3}, gather{res: stone, qty: 3}]` | 2 | 80 |
| 8 | `quest.tutorial.upgrade_01` | Evi büyüt ("Grow the house") | `upgrade{building: bld.home.house, level: 2}` | 3 | 100 |
| 9 | `quest.tutorial.workshop_01` | Atölyeyi kur ("Build the workshop") | `build{building: bld.home.workshop}` | 4 | 110; `onStart`: - |
| 10 | `quest.tutorial.craft_bench_01` | Bir bank yap ("Make a bench") | `craft{recipe: recipe.workshop.bench_01}` | 4 | 120; `onStart`: bench recipe + 3 planks |
| 11 | `quest.tutorial.creation_01` | Kendi eserini yap ("Make your own creation") | `creation_finish{count: 1, minParts: 3}` (guided; skipped with "Skip") | 4 | 180 + emblem pictogram set |
| 12 | `quest.tutorial.photo_01` | İlk fotoğrafını çek ("Take your first photo") | `photo_take{count: 1}` | 5 | 180; the photo mode corner button becomes permanent |

Tutorial Coins total: 1,050 (docs/24 first-hour budget).

**Story (15)** — 3 residents x 5 steps (G0 decision: in 1.0, Lale (Café), Selin (Library), Zehra Usta (Master's Hut); the remaining resident stories in 1.1-1.2). Resident names and personalities: docs/20 §3.6.

| # | ID | Name | Condition | AS | Reward |
|---|---|---|---|---|---|
| 13 | `quest.story.lale_01` | Lale'yi karşıla ("Welcome Lale") | `request_complete{npc: npc.resident.cook_01, count: 1}` | 6 | 150 |
| 14 | `quest.story.lale_02` | Çay ikram et ("Serve tea") | `deliver{food: food.cafe.herbtea_01, qty: 2, to: npc.resident.cook_01}` | 6 | 150 + 10 Inspiration |
| 15 | `quest.story.lale_03` | Kafenin önüne oturacak yer ("Seating in front of the café") | `placed{tag: seat, count: 2, near: {building: bld.community.cafe, radius: 6}}` | 7 | 180 |
| 16 | `quest.story.lale_04` | Kafeyi büyüt ("Grow the café") | `upgrade{building: bld.community.cafe, level: 2}` | 8 | 320 |
| 17 | `quest.story.lale_05` | Piknik günü ("Picnic day") | `all[placed{asset: deco.garden.picnicrug_01}, deliver{food: any, qty: 3, to: npc.resident.cook_01}]` | 9 | 385 + 5 Pearls + Waiter's Apron (Garson Önlüğü; outfit) |
| 18 | `quest.story.selin_01` | İlk araştırma ("First research") | `research_unlock{node: any, count: 1}` | 7 | 180 |
| 19 | `quest.story.selin_02` | Üç kez kitap oku ("Read a book three times") | `activity_do{activity: read, count: 3}` | 7 | 180 + 10 Inspiration |
| 20 | `quest.story.selin_03` | Kütüphaneyi büyüt ("Grow the library") | `upgrade{building: bld.knowledge.library, level: 2}` | 9 | 385 |
| 21 | `quest.story.selin_04` | Gece gökyüzüne bak ("Look at the night sky") | `activity_do{activity: stargaze, count: 1, when: {timeOfDay: night}}` | 12 | 670 + 1 record |
| 22 | `quest.story.selin_05` | Kütüphaneyi üçüncü seviyeye çıkar ("Take the library to level three") | `upgrade{building: bld.knowledge.library, level: 3}` | 15 | 1,155 + 5 Pearls + Explorer's Vest (Kaşif Yeleği) recipe |
| 23 | `quest.story.zehra_01` | Usta Kulübesini kur ("Build the Master's Hut") | `build{building: bld.home.mastershut}` | 12 | 445 |
| 24 | `quest.story.zehra_02` | Köprü için malzeme getir ("Bring materials for the bridge") | `all[deliver{res: plank, qty: 10, to: npc.resident.builder_01}, deliver{res: metal, qty: 4, to: npc.resident.builder_01}]` | 12 | 670 + bridge repair celebration |
| 25 | `quest.story.zehra_03` | Araziyi şekillendir ("Shape the land") | `terrain_height{cells: 4}` | 14 | 640 |
| 26 | `quest.story.zehra_04` | Bir binaya yeni görünüm ("A new look for a building") | `skin_apply{building: any}` | 14 | 640; `onStart`: 1 free skin |
| 27 | `quest.story.zehra_05` | Usta Kulübesini büyüt ("Grow the Master's Hut") | `upgrade{building: bld.home.mastershut, level: 2}` | 14 | 965 + 5 Pearls + Tool Cart (Alet Arabası; decor) |

**Building (8)**

| # | ID | Name | Condition | AS | Reward |
|---|---|---|---|---|---|
| 28 | `quest.build.parcel_01` | Adanı büyüt ("Grow your island") | `parcel_count{count: 5}` | 5 | 80 |
| 29 | `quest.build.storage_01` | Depoyu kur ("Build the storehouse") | `build{building: bld.home.storage}` | 5 | 90 |
| 30 | `quest.build.cafe_01` | Kafeyi kur ("Build the café") | `build{building: bld.community.cafe}` | 6 | 110 |
| 31 | `quest.build.library_01` | Kütüphaneyi kur ("Build the library") | `build{building: bld.knowledge.library}` | 7 | 120 |
| 32 | `quest.build.grove_01` | Koru ve Taş Ocağını kur ("Build the Grove and Quarry") | `build{building: bld.nature.grove}` | 8 | 215 |
| 33 | `quest.build.level2_01` | Üç binayı büyüt ("Grow three buildings") | `upgrade{building: any, level: 2, count: 3}` | 8 | 215 |
| 34 | `quest.build.level3_01` | Bir binayı üçüncü seviyeye çıkar ("Take a building to level three") | `upgrade{building: any, level: 3, count: 1}` | 12 | 445 |
| 35 | `quest.build.special_01` | İlk uzmanlaşmanı seç ("Choose your first specialization") | `upgrade{building: any, level: 4, count: 1}` | 18 | 1,995 |

**Collection (5)**

| # | ID | Name | Condition | AS | Reward |
|---|---|---|---|---|---|
| 36 | `quest.collect.stickers_01` | Defterine on çıkartma ("Ten stickers for your notebook") | `collection_entry{category: any, count: 10}` | 3 | 45 |
| 37 | `quest.collect.page_01` | İlk sayfanı tamamla ("Complete your first page") | `collection_page{page: any, count: 1}` | 5 | 125 |
| 38 | `quest.collect.materials_01` | Beş farklı malzeme bul ("Find five different materials") | `collection_entry{category: material, count: 5}` | 6 | 150 |
| 39 | `quest.collect.pet_01` | İlk hayvan dostun ("Your first animal friend") | `pet_befriend{pet: any, count: 1}` | 12 | 445 + pet scarf |
| 40 | `quest.collect.pages_01` | Üç sayfa tamamla ("Complete three pages") | `collection_page{page: any, count: 3}` | 15 | 770 |

**Discovery (6)**

| # | ID | Name | Condition | AS | Reward |
|---|---|---|---|---|---|
| 41 | `quest.explore.mark_01` | İlk keşif işareti ("First discovery marker") | `discover{category: parcel, count: 1}` | 5 | 60 |
| 42 | `quest.explore.five_01` | Beş keşif ("Five discoveries") | `discover{category: any, count: 5, since: ever}` | 9 | 260 |
| 43 | `quest.explore.fish_01` | Bir balık tut ("Catch a fish") | `minigame_play{game: fishing, count: 1}` | 10 | 155 |
| 44 | `quest.explore.sky_01` | Gök Kadranını çevir ("Turn the Sky Dial") | `sky_set{}` | 12 | 225 |
| 45 | `quest.explore.night_01` | Gece bir şey bul ("Find something at night") | `discover{category: night, count: 1}` | 11 | 370 |
| 46 | `quest.explore.rain_01` | Yağmurda bir şey bul ("Find something in the rain") | `discover{category: weather, count: 1, when: {weather: rain}}` | 11 | 370 |

**Crafting (6)**

| # | ID | Name | Condition | AS | Reward |
|---|---|---|---|---|---|
| 47 | `quest.craft.plank_01` | Beş tahta üret ("Make five planks") | `craft{recipe: recipe.process.plank_01, count: 5}` | 4 | 50 |
| 48 | `quest.craft.three_01` | Üç farklı şey üret ("Make three different things") | `craft{kind: item, count: 3, distinct: true, since: ever}` | 5 | 125 |
| 49 | `quest.craft.refine_01` | Tuğla ve kumaş ("Brick and cloth") | `all[craft{recipe: recipe.process.brick_01}, craft{recipe: recipe.process.cloth_01}]` | 6 | 150 |
| 50 | `quest.craft.wear_01` | İlk kıyafetini dik ("Sew your first outfit") | `craft{kind: wear, count: 1}` | 9 | 260 |
| 51 | `quest.craft.ten_01` | On farklı tarif ("Ten different recipes") | `craft{recipe: any, count: 10, distinct: true, since: ever}` | 9 | 385 |
| 52 | `quest.craft.glass_01` | Cam üret ("Make glass") | `craft{recipe: recipe.process.glass_01, count: 1}` | 13 | 535; `onStart`: 1 crystal |

**Creative suggestion (6)** — all can be removed from the bubble with "Hide"; none is a prerequisite for anything.

| # | ID | Name | Condition | AS | Reward |
|---|---|---|---|---|---|
| 53 | `quest.create.emblem_01` | Eserine amblem ver ("Give your creation an emblem") | `creation_finish{count: 1, hasEmblem: true, since: ever}` | 4 | 105 |
| 54 | `quest.create.flag_01` | Bir bayrak çiz ("Draw a flag") | `drawing_use{count: 1}` | 7 | 180 |
| 55 | `quest.create.remix_01` | Hazır bir nesneyi aç ve değiştir ("Open and change a ready-made object") | `open_and_modify{count: 1}` | 8 | 215 |
| 56 | `quest.create.spin_01` | Dönen bir şey yap ("Make something that spins") | `animate_use{behavior: spin, count: 1}` | 9 | 260 |
| 57 | `quest.create.blueprint_01` | Planını kaydet ve yeniden kur ("Save your blueprint and rebuild it") | `seq[blueprint_save{count: 1}, blueprint_place{count: 1}]` | 12 | 445 |
| 58 | `quest.create.zone_01` | Bir bölgeye ad ver ("Name a zone") | `zone_tag{count: 1}` | 15 | 770 |

**Social (2)**

| # | ID | Name | Condition | AS | Reward |
|---|---|---|---|---|---|
| 59 | `quest.social.sample_01` | Örnek bir adayı gez ("Tour a sample island") | `visit_island{sample: any, count: 1}` | 8 | 105 + 10 Inspiration |
| 60 | `quest.social.card_01` | Bir paylaşım kartı hazırla ("Make a share card") | `share_card_create{count: 1}` | 8 | 105 |

Distribution check (quests unlocked by AS): AS 1-5: 20; AS 6-9: 22; AS 10-15: 17; AS 16-25: 1. In 1.0 there is a single quest after AS 16 (specialization); in that range guidance comes from daily suggestions, visitor requests, the weekly theme, the seasonal event and collection pages. This is a deliberate gap, filled in 1.1 by the resident stories of the remaining 8 buildings (40 quests). With the lifelong curve (`docs/24` §3.4), the AS 16-25 range spans from ~day 11 to ~day 90 for the active profile (previously ~30 days); therefore adding 8-10 quests to the AS 16-25 range for 1.0 is a priority (§8; needs a product decision). Because quests grant no CP, added quests do not speed up the AS curve; they only provide guidance.

## 4. Data

Schemas in docs/47 (`Quest`, `QuestState`, `Condition`). Example:

```json
{
  "id": "quest.story.lale_03",
  "ver": 1,
  "type": "story",
  "chain": { "id": "story.nar", "step": 3, "of": 5 },
  "nameKey": "item.quest.story.lale_03.name",
  "voiceKey": "voice.quest.story.lale_03",
  "unlock": { "all": [ { "type": "quest_complete", "quest": "quest.story.lale_02" }, { "type": "as_reach", "level": 7 } ] },
  "condition": { "type": "placed", "tag": "seat", "count": 2, "near": { "building": "bld.community.cafe", "radius": 6 } },
  "onStart": [],
  "rewards": [ { "type": "sikke", "k": 2 } ],
  "skippable": false,
  "hideable": false,
  "icon": null
}
```

```json
{
  "questStates": {
    "quest.story.lale_03": { "state": "active", "progress": [], "startedAtSeq": 4812 },
    "quest.craft.ten_01": { "state": "active", "progress": [ { "count": 6, "ids": ["recipe.process.plank_01", "recipe.workshop.bench_01"] } ] },
    "quest.tutorial.creation_01": { "state": "claimed", "skipped": true }
  },
  "questUi": { "pinned": null, "hidden": ["quest.create.spin_01"] },
  "daily": { "date": "2027-08-03", "offers": ["tpl.place", "tpl.activity.musical", "tpl.photo"], "done": [true, false, false], "rerollEffort": 5120 }
}
```

Commands: `ClaimQuestCommand{questId}`, `SkipQuestCommand{questId}`, `HideQuestCommand`, `PinQuestCommand`, `RerollDailyCommand`. Analytics (local): `quest_step_start`, `quest_step_complete`, `quest_step_skip`, `tutorial_step_complete`.

## 5. Failure cases

| Case | Cause | Prevention | Detection | Recovery |
|---|---|---|---|---|
| A condition can never be met | Content error (nonexistent building, unreachable AS) | Content validator: every quest's condition is reachable with 1.0 content at the AS where it unlocks | QA bot "finish every quest" | Cannot ship; in the field, the quest can be marked complete from the quest debugger |
| Unknown condition type | Old app, new content | Schema version; the content pack matches the app version | Load | The quest is hidden, diagnostic log; the game does not crash |
| Missed event (progress not counted) | Subscription bug | State conditions are derived; a "recount" check for action counters is possible only for those with `since: ever` | Property test: the event stream and a state scan give the same result | Quest rescan after load |
| Reward granted twice | Double tap | Idempotent command | Property test | No effect |
| Not enough stock at `deliver` time | The player spent the material | Delivery is checked at claim time | Command pre-check | The quest returns to ACTIVE; the missing item is shown as a picture |
| Tutorial target missing (object deleted/moved) | The player played freely | The ghost finger finds the target with a selector every frame | Target-not-found event | The step passes automatically (reward granted) |
| The bubble points at a target that is off screen | The camera is far away | "Show" moves the camera | - | - |
| The story resident is not on the island | NPC schedule | Delivery does not require finding the resident; it can also be done through the building | - | - |
| A daily suggestion asks for a locked system | Generation bug | Templates carry a `requires` condition | Unit test | The suggestion is regenerated |
| Device date set back | User | Daily suggestions refresh only if the date is **different**; the reward is small | - | Accepted (plan §7.5) |
| Quest text missing (textless build) | By design | The bubble and card are complete with pictures | Textless build test | - |
| Many COMPLETE_PENDING quests pile up | The player does not claim rewards | The bubble shows the oldest; a "claim all" button in the Notebook | - | - |

## 6. Tests and acceptance criteria

1. Condition language: a unit test for each of the 44 types (met, not met, `distinct`, `since`, `when`); combinator tests; the schema validator rejects duration fields and nesting > 2 levels.
2. Property-based: in random command sequences, "progress by events" equals "progress by state scan"; the reward total is idempotent; no quest goes from ACTIVE back to LOCKED.
3. QA bot "finish every quest": all 60 quests are completed in a headless game; the tutorial chain works both in order and with every step skipped; when skipped, rewards are complete.
4. Retroactivity: when starting from a save where the condition is already met, state quests immediately become COMPLETE_PENDING.
5. First-60-minutes bot (docs/61): the tutorial finishes within 30 minutes; the bubble is never empty (AS < 8).
6. Bubble: 1 bubble at a time; the selection priority table under unit test; shrinking in Build/editor mode; hidden in photo mode; no overflow on a 320x568 dp screen (layout sweep).
7. Textless build: in the age 4-6 test, at least 4 of 5 children tap the bubble and reach the goal; the condition rows on the quest card are understood from pictures.
8. Lock check: when all quests are left "never claimed" via the debugger, the player can still reach AS 25 and every system (economy simulator `gorevsiz` ("no quests") run; recipes from quests are not excluded: those recipes are listed and their alternative path is verified).
9. Absence of timers: the `Quest` schema has no duration field (schema test); the source has no quest countdown component (lint).
10. Daily suggestions: the same `playerId` + date produce the same three suggestions; a skipped suggestion produces no extra reward/penalty the next day.

## 7. Dependencies

docs/24 (Coin formula, CP channels, EP), docs/20 (residents, visitor requests), docs/22 (recipe rewards), docs/23 ("tap the missing item"), docs/26 (collection conditions, Notebook), docs/28 (seasonal chain, weekly theme), docs/14 (Creation events), docs/19 (ghost finger, touch), docs/34 (voice guidance), docs/45 (text keys), docs/47 (schemas), docs/51 (quest debugger), docs/61 (first 60 minutes).

## 8. New constants (proposal)

| Constant | Value | Note |
|---|---|---|
| Number of condition types | 15 state + 25 action + 4 tutorial; 3 combinators | A new type requires an ADR |
| Combinator nesting depth | at most 2 | |
| Quest distribution | tutorial 12, story 15, building 8, collection 5, discovery 6, crafting 6, creative 6, social 2 | Total 60 |
| Tutorial Coins total | 1,050 | Validated with simulator A13 |
| Quest Coin multiplier k | 1 / 2 / 3 | docs/24 formula |
| Pearls at the end of a story chain | 5 | 3 residents = 15 |
| Bubble size | 64 dp + 24 dp badge | |
| Daily suggestions | unlock at AS 6; 3 cards; reward `r5(15*g)` Coins + 5 Inspiration; refresh 60 EP | Validated with the simulator |
| `near` radius (example) | 6 cells | |
| Resident names | Lale (Café), Selin (Library), Zehra Usta (Master's Hut) | Closed in G0: docs/20 §3.6 names |

Conflicts with the plan and gaps (G0 status): (1) Closed in G0: 3 residents x 5 steps in 1.0 (within the 60 quests); the remaining resident stories in 1.1-1.2. (2) Closed in G0: quests grant no CP directly (same as docs/24). (3) Plan §3.16 treats the first Creation as "not mandatory but guided"; here it is tutorial step 11, skippable with "Skip", and its reward is still granted. (4) The "Social" quest type is server-free in 1.0; it covers only the sample island and the share card, with no requirement to share outside the game (a child could not complete it, since sharing is behind the parent gate). (5) 59 of the 60 quests unlock by AS 15; the AS 16-25 range is empty in terms of quests.
