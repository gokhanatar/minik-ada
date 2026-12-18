# 06 — Core Loop

> Scope: 1.0 main topic (Island Level (AS) 1–25). In 1.1–1.4 the loop does not change; only the pool of the UNLOCK phase grows (L6–7, 300 parts, the remaining 8 buildings, new collection books). Online features (1.5+) do not touch the loop. The AS cap is 28 in 1.1, 32 in 1.2, 36 in 1.3 and 40 in 1.4 (plan §3.14); there are no levels after AS 40. In 2.0, Master Works builds on top of the same loop.

## 1. Purpose and principles

The core loop is the smallest meaningful cycle the player repeats over 30 seconds to 5 minutes:

```
LIVE (do an activity -> Inspiration + materials)
  -> BUILD / CREATE (place, combine)
    -> COME ALIVE (the island reacts: visitors, Liveliness)
      -> UNLOCK (new part, parcel, recipe)
        -> LIVE ...
```

The four phases are LIVE (YAŞA), BUILD / CREATE (KUR / YARAT), COME ALIVE (CANLAN) and UNLOCK (AÇ).

Principles:

- **Every phase pays off instantly.** No phase waits (K15). Pacing comes only from effort and thresholds.
- **The loop can short-circuit.** The player does not have to go through every phase in order. A creative player skips LIVE and goes straight to CREATE with free parts (K20).
- **The UNLOCK phase grants possibilities, not numbers** (Pillar 2): a new part, tool, area, recipe, resident.
- **The COME ALIVE phase affirms what the player made; it does not judge it:** the island reacts; there are no scores, stars or grades.
- **Target pace:** a meaningful unlock every 5–10 minutes (plan §3.8). The simulator checks the "grind wall" and "finish in one session" extremes together.

## 2. Decisions

| Decision | Effect on the loop |
|---|---|
| K15 | Construction, upgrades, crafting, research and Discovery trips are instant; 2–4 s celebration animation |
| K3 | Single progression axis: Liveliness Points (CP) -> AS; `AS(n) threshold = 50 * n^1.8` (n <= 20), `50 * n^1.8 * 1.10^(n-20)` (n > 20); lifelong progression: AS 40 takes ~2 years for an active player (plan §3.2) |
| K4 | Coins (Sikke) (construction, parcels, catalog), Inspiration (research, special recipes), materials (crafting, construction) |
| K20 | Basic building parts cost no materials; the BUILD/CREATE phase never stalls on resource scarcity |
| K9 | Every phase transition is a `Command`; loop measurement is derived from the command stream |
| plan §3.2 | Many CP sources; copy spam grants no CP, the first 3 copies give diminishing returns |
| plan §3.3 | Resource nodes refill through play, not with the clock |
| plan §3.8 | A removed object refunds 100% of its materials; the Storehouse cap limits stockpiling |
| plan §3.5 | Inspiration is capped (100 -> 300), earned only through activities, and does not refill over time |
| plan §2 | A two-ring structure (core + meta) instead of the brief's 10-step linear chain |

## 3. Rules and flows

### 3.1 Four phases

| Phase | What the player does | Input | Output | Typical duration | Feedback |
|---|---|---|---|---|---|
| LIVE | Taps a resource node to gather; taps an activity object (read, play music, exercise, fish); rides the Discovery Balloon (1.1) | Tap; a short mini-game for some activities | Raw materials, Inspiration, Affinity XP, sometimes a discovery | 5–60 s | The material icon flies to the HUD near the source; the Inspiration jar fills; character animation |
| BUILD / CREATE | Builds or upgrades a building; places decor; crafts; builds a Creation in the editor | Coins, materials, recipes (basic parts are free) | A new or changed object on the island | 10 s – 5 min (longer in the editor) | Unboxing; a "pop" bounce; material sound; valid and invalid state pictograms |
| COME ALIVE | Waits or watches; fulfils a visitor request; takes a photo | The work done | CP; visitor and resident reactions; requests; Coins | 2–30 s | CP particles flow to the AS bar; a resident uses the object; request bubble |
| UNLOCK | Sees and picks what was unlocked: parcel, building, recipe, research, tool | AS threshold, Coins, materials, Inspiration | A new part, tool, area, recipe, resident | 5–30 s | A lock silhouette fills; fog lifts; a new shelf glows |

### 3.2 Mapping of the brief's 10-step chain

Brief: `EXPLORE -> COLLECT -> BUILD -> UPGRADE -> UNLOCK -> CUSTOMIZE -> CREATE -> SHARE -> DISCOVER -> RETURN`.

| Brief step | Where it lives in this design | Why it moved |
|---|---|---|
| EXPLORE, COLLECT | LIVE | The same 5–60 second action |
| BUILD, UPGRADE, CUSTOMIZE, CREATE | BUILD / CREATE | All four mean "put or change something on the island"; the player picks by preference, not in sequence |
| UNLOCK | UNLOCK | — |
| (not in the brief) | COME ALIVE | The work done gets a response in the world; the "it's alive" fantasy |
| SHARE, DISCOVER, RETURN | Meta loop (`docs/07`) | Day and week scale; does not fit a 30-second cycle |

### 3.3 Three time scales

| Scale | Duration | Cycle | Sense of achievement |
|---|---|---|---|
| Micro | 1–5 s | Tap -> sound + haptics + squash -> result | "Tapping feels good" (Pillar 3) |
| Core | 30 s – 5 min | LIVE -> BUILD/CREATE -> COME ALIVE -> UNLOCK | "I made something, the island grew" |
| Session | 10–30 min | 3–8 core rounds + 1 natural stopping point | "Done for today; I know what's next" |

Micro-scale rules: <= 100 ms from tap to first feedback; every command has its sound, haptics and animation entries filled in; no confirmation screen blocks for longer than 3 seconds.

### 3.4 Phase details

#### 3.4.1 LIVE

| Action | Where | Grants | Rule |
|---|---|---|---|
| Tap-to-gather | Wild resource nodes on the island (trees, rocks, bushes); later the Grove & Quarry and the Garden | Raw materials | Each node has charges; charges refill through play (§3.8) |
| Activity | Objects and buildings with an interaction point (books, instruments, sports equipment, benches) | Inspiration + Affinity XP | If Inspiration is at its cap, the activity still grants Affinity XP |
| Mini-game | Pier (fishing), Music Studio (rhythm) | Collection items, materials, Inspiration | No failure; the result always grants something |
| Discovery Balloon | Harbor (1.1; `docs/10`) | Materials, discoveries | Short trip with no waiting |
| Discovery | Parcel discovery markers, conditional discoveries | Recipes, collection items, CP | Conditions are reachable through the Sky Dial |
| Idle life | The character walks to a nearby interaction point on its own | Nothing (visual only) | No automatic income; this is never a "game that plays itself" |

Communicating without reading: a gatherable node sways slightly and shows a material icon above it; an empty node looks faded and shows a "filling jar" pictogram above it (not a clock or a counter).

#### 3.4.2 BUILD / CREATE

| Action | Costs | Result | Document |
|---|---|---|---|
| Build a building | Coins + materials; AS requirement | Unboxing; a new function | `docs/10` |
| Upgrade a building | Coins + materials; AS and research requirement | Silhouette changes; a new action | `docs/11` |
| Place decor | Recipe ownership + materials per copy | An object on the island | `docs/16` |
| Crafting | Materials | Processed materials, furniture, clothing | `docs/22` |
| Build a Creation | Basic parts free; special parts cost materials | A named, baked Creation | `docs/14` |
| Edit terrain | Paint and height are free (K20; `docs/17`) | Changed ground | `docs/17` |
| Dress the character | Owned pieces | A new look | `docs/13` |

Rule: an invalid candidate is never written to the state; it stays a ghost. Missing materials are shown as pictures; tapping a missing item moves the camera to its source. So when the BUILD phase stalls, a single tap points the player to LIVE.

#### 3.4.3 COME ALIVE

The island reacts to the work done through four channels:

| Channel | What happens | Timing |
|---|---|---|
| Liveliness Points | CP particles flow from the object to the AS bar; when the bar fills, AS goes up | Instant |
| Resident reaction | A nearby resident turns to the object, walks over, and uses it if it has an interaction point | Within 1–10 s, if the NPC schedule allows |
| Request | A new building or object type can trigger a request (picture bubble) | At the next NPC decision point (4 Hz tick) |
| Ambience | Light-emitting objects light up at night; a zone tag changes the music layer | Conditional |

Rule: the COME ALIVE phase **asks** nothing of the player. A request bubble can be ignored; declining has no penalty.

#### 3.4.4 UNLOCK

| Unlock type | Trigger | Presentation to the player |
|---|---|---|
| AS increase | CP threshold | The bar fills, a short celebration, pictures of the unlocked items appear one after another (at most 3; the rest go to the Notebook) |
| Parcel | AS + Coins + 1–2 materials | A selectable silhouette on border parcels; the fog lifts on confirmation |
| Building | AS | The box silhouette fills in the build catalog |
| Recipe | Discovery, request reward, building level | A "new" sparkle on the shelf |
| Research | Inspiration | A branch in the Library; a tool or a part family |
| Resident | New building | Arrives by boat; a 5-step story begins |
| Tool | Workshop level, research | A new icon in the editor toolbar animates its action once |

Rule: every locked item is **visible** as a silhouette, and tapping it shows a picture of what unlocks it. The player always knows what the next UNLOCK is.

### 3.5 Loop state machine (for measurement and guidance)

The loop is not a state imposed on the player; it is a trace **derived** from the command stream. `LoopTracker` (core, pure function) looks at recent commands to infer which phase the player is in and which phase is stalled; the single quest bubble is fed by this information.

```
             gather / activity command
        +------------------------------------+
        v                                    |
     [YASA] --place / build / craft--> [KUR_YARAT]
        ^                                    |
        |                          CP event / request / reaction
        |                                    v
      [AC] <----threshold crossed-------- [CANLAN]
        |
        +--new part or area used--> [KUR_YARAT]

Side states:
  [TIKALI_KAYNAK]  : a BUILD attempt ended with "not enough resources" and the player issued no other command for 20 s
  [TIKALI_ESIK]    : every visible unlock is waiting on AS and CP gain has stalled for the last 10 min
  [SERBEST]        : the player is in the editor, in photo mode, or editing (guidance goes quiet)
```

State IDs: `YASA` = LIVE, `KUR_YARAT` = BUILD/CREATE, `CANLAN` = COME ALIVE, `AC` = UNLOCK, `TIKALI_KAYNAK` = stalled on resources, `TIKALI_ESIK` = stalled on a threshold, `SERBEST` = free play.

Guidance selector (contents of the single quest bubble; details in `docs/27`):

| Priority | Condition | Shown in the bubble |
|---|---|---|
| 1 | A tutorial step is active | The step's target picture |
| 2 | The player has a pinned goal | The pinned goal and its progress ring (`docs/07`) |
| 3 | `TIKALI_KAYNAK` | A picture of the missing material; tapping it moves the camera to its source |
| 4 | An unlock is missing a single item | The unlock's silhouette + the missing item |
| 5 | There is an unfinished project | A picture of the project |
| 6 | `TIKALI_ESIK` | A picture of the nearest CP source not yet claimed (e.g. a new object type) |
| 7 | None of the above | The first of 3 suggestions |

In the `SERBEST` state the bubble shrinks and stays still; a player who is creating is not disturbed.

### 3.6 Liveliness Points rules

CP is not the loop's currency but its **measure**: it is never spent, never decreases, it only accumulates.

| Source | When it is granted | Repeat rule |
|---|---|---|
| Building placement | On first placement | Once per building; moving it neither grants nor removes CP |
| Building upgrade | Each level | Once per level |
| Unique object | The first copy of an object type on the island | 2nd copy 50%, 3rd copy 25%, 4th and later 0. A color variant does not count as a new type |
| Creation completion | "Finish" + naming (a name or an emblem) | Quality is not measured. At least 6 parts. The number of CP-granting Creations per AS is limited (§8); once the limit is reached, creating is still free, only no CP comes, and this is not shown with a warning |
| Creation placement | The first time a Creation is placed on the island | Same as the unique object rule |
| Discovery | When a discovery is first found | Once per discovery |
| Collection page | When the page is completed | Once per page |
| Visitor request | When the request is fulfilled | Per request |
| Photo quest | When the shot condition is met (no sharing needed) | Per quest |
| Museum exhibit | When an item is put on display | Once per item; permanent |

Invariants:

- **CP never decreases.** Earned CP is not taken back when an object is removed, a building is moved or a Creation is deleted. Therefore, to prevent the "earn-remove-replace" exploit, every grant event is recorded **once per ID** (the `cpGranted` set).
- CP comes only from variety; repeating the same action quickly drops to zero. After AS 20 a **novelty multiplier** applies: a source type that has already granted CP (same request type, same photo theme, similar Creation) grants a small fraction of the CP, while a new type grants full CP (values in `docs/24` §3.2 rule 8). Slowness is built with novelty, not with waiting (K15).
- No AS threshold requires CP from a specific source (`docs/05` §3.4).
- The CP breakdown (total per source) is visible in the Notebook.

### 3.7 Definition of a "meaningful unlock" and pacing

**Meaningful unlock:** an event after which the player can do something they could not do before. Counted: a new building, a new building level, a new parcel, a new recipe, a new editor tool, a new part family, a new resident, a new animal, a new collection page, a new discovery, a new system (World tab, photo mode). Not counted: Coin or material income, CP gains, Affinity XP.

| Period (cumulative play time) | Target between unlocks | Upper bound (alarm) |
|---|---|---|
| 0–60 min | 2–5 min | 8 min |
| 1–10 hours | 5–10 min | 15 min |
| 10+ hours (up to the release cap) | 10–20 min | 30 min |

In the late game (AS 20+), an AS increase can take months; pacing is measured by meaningful unlocks, not by AS. If the player is at the release cap and has used up that release's new types, the upper bound does not apply (`docs/24` §3.12 A2, A3, A15).

Four brakes that set the pace (plan §3.8):

1. **Effort:** gathering materials takes action; resource nodes refill through play.
2. **Threshold:** every building and upgrade carries an AS + research requirement.
3. **Cap:** the Storehouse cap limits stockpiling, the Inspiration cap limits hoarding.
4. **Variety:** CP comes only from doing different things.

Both extremes are checked together:

| Extreme | Definition | Simulator alarm |
|---|---|---|
| Grind wall | Time between unlocks exceeds the upper bound; or one material is a constant bottleneck | "Unlock interval" report; bottleneck source; "no progress for 48 hours" |
| Burn-through in one session | The active profile exceeds 130% of the target AS on the first day | "Early burn" alarm (§8) |

### 3.8 Resource node refill (summary)

Resource nodes do not refill in real time. Refill is tied to an **effort counter**: empty nodes refill as the player performs different kinds of actions. This rewards the whole loop instead of tapping the same tree over and over, and gives the player no reason to close the app and "wait for it to refill".

| Rule | Value (proposal; `docs/23` finalizes) |
|---|---|
| Charges per node | 3 |
| Actions that earn Effort Points | Completing an activity, placing an object, crafting, fulfilling a request, completing a Creation, gathering a **different kind** of resource |
| Refill | +1 charge to every empty node every 4 Effort Points |
| Gathering the same kind in a row | Grants no Effort Points |
| Outside a session | Nothing changes |
| Poverty floor | If the player has 0 wood or stone and every node is empty, the nearest node gets 1 charge (a stall is impossible) |

### 3.9 Inspiration flow

| Rule | Value |
|---|---|
| Earning | Only by doing activities (and, proposed: by completing Creations; `docs/05` §8) |
| Cap | 100; up to 300 with the Library |
| Spending | Research, special recipes |
| Refill over time | None |
| At the cap | Activities keep granting Affinity XP; the Inspiration jar glows softly in the "full" state and, when tapped, shows the Library (or the Library's lock silhouette if it is not built yet) |
| Repeating the same activity | The same activity in a row grants diminishing Inspiration; a different activity grants the full amount (§8) |

### 3.10 Short circuits (loop by player type)

| Type | Typical cycle | Skipped phase |
|---|---|---|
| Creator | CREATE -> COME ALIVE -> UNLOCK -> CREATE | LIVE (basic parts are free) |
| Decorator | BUILD -> COME ALIVE -> BUILD; LIVE when needed | Does not chase UNLOCK; it comes on its own |
| Explorer | LIVE (discovery) -> COME ALIVE -> UNLOCK (parcel) -> LIVE | BUILD minimal |
| Builder | LIVE -> BUILD -> COME ALIVE -> UNLOCK | None; full cycle |
| Collector | LIVE -> COME ALIVE (page) -> UNLOCK | BUILD minimal |
| Casual | COME ALIVE (request) -> LIVE -> BUILD | 1 round per session |

Rule: no short circuit stops AS progression (single-type criterion, `docs/05` §3.4).

### 3.11 Natural stopping point at the end of a session

The game does not try to extend the session. After the following events it plays a short "stopping point" presentation:

| Stopping event | Presentation |
|---|---|
| AS increase | Celebration + pictures of what unlocked + silhouette of the next goal |
| Project completed (Creation, upgrade, milestone) | Celebration; the character looks at the work; the camera is free |
| Play-time threshold (Kid Mode; S) | A gentle break suggestion: the character yawns and walks to a bench or a bed |

What the stopping point **does not have**: a "you should keep going" call, an "almost there" indicator, a new quest that starts automatically, an offer pop-up, a countdown.

### 3.12 The loop at the AS cap

For a player who reaches the release cap (1.0: 25; 1.1: 28; 1.2: 32; 1.3: 36; 1.4: 40), the AS-driven unlocks of the UNLOCK phase run out. The loop takes this form: `LIVE -> BUILD/CREATE -> COME ALIVE -> (meta loop)`. UNLOCK is replaced by collections, conditional discoveries, the remaining branches of the research tree, building levels and endgame systems (`docs/63`). CP keeps accumulating; its behavior is defined in `docs/63` §3.9. Levels end at AS 40 ("Ada Ustası", "Island Master"); CP flows into Island Notebook milestones (cosmetic titles/badges).

## 4. Data

CP source configuration (content; schema in `docs/47`, values in `docs/24`):

```json
{
  "id": "econ.cp.sources_01",
  "ver": 1,
  "buildingPlace": 150,
  "buildingUpgrade": { "base": 110, "growth": 1.4 },
  "uniqueObject": { "small": 10, "medium": 15, "large": 20, "copyFactors": [1.0, 0.5, 0.25, 0.0] },
  "creationFinish": { "base": 40, "perAs": 10, "minParts": 6, "grantsPerAs": 3 },
  "creationPlaceAs": "uniqueObject.large",
  "discovery": 50,
  "collectionPage": 100,
  "visitorRequest": 40,
  "photoQuest": 40,
  "museumExhibit": 15
}
```

Player state (relevant fields):

```json
{
  "island": {
    "level": 5,
    "cp": 935,
    "cpGranted": ["place:bld.home.house_01", "up:bld.home.house_01:2", "uniq:deco.garden.bench_01:1"],
    "creationCpGrantsAtLevel": 1
  },
  "cpLedger": { "C-BINA": 560, "C-NESNE": 155, "C-YARATIM": 80, "C-KESIF": 100, "C-ISTEK": 0, "C-FOTO": 40 },
  "labor": { "points": 2, "lastGatherKind": "res.raw.wood_01" },
  "inspiration": { "value": 35, "cap": 100, "lastActivityKind": "act.read_01", "repeatCount": 1 }
}
```

Local measurement events (naming pattern `alan_nesne_eylem`, i.e. area_object_action; in 1.0 they are written only to the local ring buffer, `docs/43`):

| Event | Fields |
|---|---|
| `loop_phase_enter` | `phase`, `fromPhase`, `playSec` |
| `loop_stall_detect` | `kind` (`resource`, `threshold`), `missing`, `playSec` |
| `loop_unlock_gain` | `unlockKind`, `id`, `secSinceLastUnlock` |
| `progress_cp_gain` | `source`, `amount`, `as` |
| `progress_as_up` | `as`, `playSec` |
| `session_pause_offer` | `trigger` |

## 5. Failure cases

| Case | Cause | Prevention | Detection | Recovery |
|---|---|---|---|---|
| Stall from resource scarcity | The player spent all materials and the nodes are empty | Poverty floor; the effort counter advances with every action | `loop_stall_detect: resource` | The bubble shows the missing material; the camera moves to its source |
| Storehouse full, gathering is wasted | Cap | The icon of a full material shows the jar in the "full" state; a gather attempt **does not spend** the node's charge | Gather command rejected | The bubble shows the Storehouse upgrade or the Market |
| Inspiration piles up at the cap | No Library, or no research chosen | Jar glow and guidance | Inspiration = cap and no spending for 10 min | Bubble priority 4 |
| CP stalls | The player places only copies | No CP particles for a copy; "already have it" pictogram on the object's icon | `TIKALI_ESIK` | The bubble shows a type not yet placed |
| Earn-remove-replace exploit | CP is granted on placement | `cpGranted` ID set | Property-based test | — |
| Creation spam | Trivial Creations for CP | Minimum parts and a per-AS limit | Bot scenario | Limit tuning |
| Many unlocks in one frame | An AS increase unlocks 5 things at once | At most 3 pictures in the presentation; the rest are marked "new" in the Notebook | — | — |
| Nothing left to unlock | AS cap | §3.12 | AS = cap | Meta loop and endgame guidance |
| Burn-through in one session | No timers | Four brakes; simulator | "Early burn" alarm | Threshold and cost tuning (store update) |
| App closes during the celebration animation | Backgrounded | The command is applied and journaled **before** the animation | Save test | On relaunch the result is in place; the animation does not replay |
| The bubble disturbs a creative player | Pushy guidance | `SERBEST` state | Playtest | The bubble shrinks and stays still |
| Effort counter exploit | Refilling charges with a place-remove loop | Re-placing the same object within 10 s grants no Effort Points | Bot scenario | — |
| Endless Inspiration from one activity | Tapping the same book over and over | Diminishing Inspiration; a different activity grants the full amount | Bot scenario | — |

## 6. Tests and acceptance criteria

- **Property-based:** in random command sequences, CP never decreases; `sum(cpLedger) == island.cp`; resources never go negative; the same `cpGranted` ID is never granted twice.
- **Simulator (5 profiles + 10 single-type bots):** the AS curve stays within +-15% of the plan §3.2 targets; the unlock interval never exceeds the §3.7 upper bounds; "no progress for 48 hours" alarm 0; "early burn" alarm 0.
- **Stall bot:** a bot that spends all its materials and empties the nodes can gather again within 60 s.
- **Short-circuit bots:** a bot that never uses the LIVE phase (creating only with free parts) never gets a "not enough resources" result in the editor.
- **Instantness:** a scan of code and content for duration fields; the results of building, upgrade, crafting, research and Discovery trip commands are written to the state in the same frame.
- **Feedback:** sound, haptics and animation are defined for every command type of every phase (validator).
- **Textless:** with the `empty` language pack, all 4 phases are completed in bot and human tests.
- **Stopping point:** no window opens automatically after an AS increase; input blocking <= 3 s.
- **Playtest:** >= 6 of 8 players complete at least 2 full rounds in the first 15 minutes without guidance (the observer verifies from the command trace).

## 7. Dependencies

| Depends on | Why |
|---|---|
| `docs/07` | Meta loop; pinned goals; unfinished projects |
| `docs/23` | Resource nodes, materials, Storehouse |
| `docs/24` | CP values, formulas, simulator |
| `docs/10`, `docs/11` | Buildings and upgrades |
| `docs/14`, `docs/16` | Creation and decor placement |
| `docs/20` | Resident reactions, requests |
| `docs/22` | Crafting |
| `docs/27` | Single quest bubble, suggestions |
| `docs/43` | Local event log |
| `docs/05` | Single-type criterion |
| `docs/61` | Teaching the loop in the first 60 minutes |
| `docs/63` | After the AS cap |

## 8. New constants (proposal)

All values will be validated with the economy simulator; `docs/24` and `docs/23` own the final values.

| Name | Value | Description |
|---|---|---|
| `cp.building_place` | 150 | First placement of a building |
| `cp.building_upgrade` | `110 * 1.4^(L-2)` | L2 = 110, L3 = 154, L4 = 216, L5 = 302 |
| `cp.unique_object` | small 10, medium 15, large 20 | First copy |
| `cp.copy_factors` | 1.0, 0.5, 0.25, 0 | Plan: "the first 3 copies give diminishing returns" |
| `cp.creation_finish` | `40 + 10 * AS` | Scales with AS so that the creator type keeps progressing in the late game |
| `cp.creation.min_parts` | 6 | Minimum parts for CP |
| `cp.creation.grants_per_as` | 3 | CP-granting Creations per AS |
| `cp.discovery` | 50 | Per discovery |
| `cp.collection_page` | 100 | Per page |
| `cp.visitor_request` | 40 | Per request |
| `cp.photo_quest` | 40 | Per quest |
| `cp.museum_exhibit` | 15 | Per item |
| `loop.unlock_interval` | 0–60 min: target 2–5, alarm 8 min; 1–10 h: 5–10, alarm 15; 10+ h: 10–20, alarm 30 | Unlock pacing |
| `loop.early_burn_ratio` | 1.3 | Alarm if the active profile exceeds this multiple of the target AS on the first day |
| `loop.stall.resource_idle_sec` | 20 | `TIKALI_KAYNAK` detection |
| `loop.stall.threshold_min` | 10 | `TIKALI_ESIK` detection (minutes played) |
| `node.charges` | 3 | Resource node charges |
| `labor.points_per_refill` | 4 | Effort Points per refill |
| `labor.replace_cooldown_sec` | 10 | Window in which re-placing the same object grants no Effort Points |
| `inspiration.repeat_factors` | 1.0, 0.6, 0.3, 0.1 | Inspiration multiplier when the same activity is repeated in a row |
| `as.unlock_presentation_max` | 3 | Unlock pictures shown in the AS celebration |
| `LoopTracker` | pure module in core | Derives phase and stall state |
| `cpGranted` | ID set | Ensures CP is granted once per ID |

Note: the `labor.replace_cooldown_sec` and `loop.stall.*` values are short interaction windows measured in **play time**; they are not counters or waits shown to the player (consistent with K15).
