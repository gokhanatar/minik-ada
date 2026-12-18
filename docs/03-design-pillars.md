# 03 — Design Pillars

> Scope: all versions. The pillars are the same for 1.0, 1.1–1.2, online (1.5+) and 2.0; only the examples in §3.6 change by version.

## 1. Purpose and principles

The pillars exist to answer "does this feature go into the game, and if so, how?" independently of personal taste. Every new feature, content type, screen and store product goes through the review form in §3.4. Work that fails the form does not start.

Principles:

- There are six pillars; the number does not grow. If a new value needs to be added, it is added to the review questions of an existing pillar.
- Pillars can conflict with each other. Conflicts are resolved by the priority order in §3.3.
- **K20 (creativity first) sits above the pillars:** if any other decision or pillar contradicts it, K20 wins.
- A pillar violation is not counted as "design debt"; it is counted as a **bug** and tracked as P1.

## 2. Decisions

| Pillar | Underlying decisions |
|---|---|
| 1. My world | K6, K20, plan §3.1 (parcel selection), §4 (editor) |
| 2. Progress unlocks freedom | K3, K20, plan §3.2, §3.4 |
| 3. Toy feel | K13, K18, K19, plan §6 |
| 4. No punishment | K15, K16, plan §3.5, §3.8 (100% refund) |
| 5. Mobile budget from day one | K1, K6, K7, K8, plan §7.6, §4.8 |
| 6. Grows through data | K9, K13, K17, plan §7.2, §8 |

The pillar mapping of the brief's four "do not sacrifice" statements:

| Brief | Pillar |
|---|---|
| Do not sacrifice creativity for progression | 2 + K20 |
| Do not sacrifice performance for creativity | 5 |
| Do not sacrifice simplicity for depth | 3 (and the tiers in `docs/04`) |
| Do not sacrifice player freedom for revenue | 1, 4 + K5 |

## 3. Rules and flows

### 3.1 Pillar definitions

#### Pillar 1 — My world

**Definition:** No two players' islands are ever the same. The player decides the island's shape, layout, objects and names.

| Heading | Content |
|---|---|
| Supporting systems | Parcel selection (any neighbor on the border), free placement, Creation Editor, emblem and name, Drawing Board, player-labeled zones, Island Diary (1.1) |
| Review questions | (a) After two different players use this feature, can their islands be told apart? (b) Does the feature **impose** a layout, shape or order on the player? (c) Does the resulting thing carry the player's mark? |
| Yes example | A building is placed on the island at the spot and orientation the player chooses; door direction is free |
| No example | A rule saying "the Café can only be built next to the Square" |
| Measure | G5 (c): two players' works for the same Inspiration card are clearly different. Additionally: silhouette similarity between the overview images of 10 beta islands is below the threshold (§8) |

#### Pillar 2 — Progress unlocks freedom

**Definition:** Levels do not grant numbers; they grant new parts, tools or areas. Progression never forbids a creative action.

| Heading | Content |
|---|---|
| Supporting systems | Parcel and building unlocks via Island Level (AS), Library research (tools and part families; full definition of the tree in `docs/65`), mandatory `unlocks` on building upgrades, L4 specialization |
| Review questions | (a) Does this unlock let the player do **something concrete** they could not do yesterday? (b) Is the unlock only a multiplier or a capacity? (c) Does this lock block a Creation that could be made with basic parts? |
| Yes example | Workshop L2: copy and mirror tools, 80-part budget |
| No example | "Garden L3: production +20%" (numbers only; the content validator errors if `unlocks` is empty) |
| Measure | In the simulator, at least 1 "meaningful unlock" for every AS (definition: `docs/06` §3.7). Number of upgrades with empty `unlocks` = 0 |

#### Pillar 3 — Toy feel

**Definition:** Every touch is answered with sound, haptics and squash-and-stretch. Objects "come out of the box". The UI and the world speak the same clay-and-paper toy language.

| Heading | Content |
|---|---|
| Supporting systems | "Pop" bounce on placement, material-based sound, unboxing animation, icons that act out the action, real model renders for object icons |
| Review questions | (a) Are the sound, haptics and motion of this interaction defined? (b) Does the response start within 100 ms? (c) Is the interaction still understood with the text removed? (d) Is every visual cue used drawn from the game's own geometry language? |
| Yes example | The "Rotate" icon rotates itself when tapped; the object settles with a 0.2–0.35 s squash |
| No example | A silent confirmation dialog; an arrow drawn with the system font |
| Measure | The textless build test passes; every command type's `feedback` record (sound + haptics + animation) is filled (validator); icon quality gates |

#### Pillar 4 — No punishment

**Definition:** The player loses nothing for not playing, for making a mistake, or for changing their mind.

| Heading | Content |
|---|---|
| Supporting systems | No timers, no streaks, no hunger and no decay, 100% refund on removal, undo (100 steps per session, 200 in the editor), Recycle Bin (7 days, 200 items), Memento Shop, no penalty for a declined request, animals do not sulk |
| Review questions | (a) If the player does not log in for 30 days, do they lose anything because of this feature? (b) Does a wrong tap have a cost that cannot be undone? (c) Does the feature create a "miss it and it's gone" feeling? (d) Does any indicator **decrease** over time? |
| Yes example | 3 daily suggestions: skipping them loses nothing, they do not accumulate, they do not count as a streak |
| No example | A "log in 7 days in a row" reward calendar; wilting plants; a countdown for a timed discount |
| Measure | 0 timers and 0 counters in the game (DoD; K15 exemption: the 3-minute undo window on Pearl spending, the 30-second wait after 3 wrong answers at the parent gate and the 30-day undo window on online account deletion are "safety delays" and do not count in this test); in the "30 days absent" bot scenario, inventory, Liveliness Points (CP) and collection are byte-identical before and after (outside an event window) |

#### Pillar 5 — Mobile budget from day one

**Definition:** Every system has a numeric budget, and the budget is an input to the design, not an optimization done afterwards.

| Heading | Content |
|---|---|
| Supporting systems | Part budget (40 -> 80 -> 150), Detail Points, at most 8 animated NPCs, 3 active animals, 8 moving parts per Creation, baking, performance budget table |
| Review questions | (a) Are this feature's draw call, triangle, memory and per-frame JS budgets written down? (b) What happens if the player uses this feature 100 times? (c) What does the player see when the budget is full? (d) Was it measured in a synthetic test on the min device? |
| Yes example | A Creation is baked into a single mesh on "Finish"; copies are instanced |
| No example | Unlimited light sources; a separate material per part |
| Measure | CI performance budget test green; a synthetic island with 5,000 objects runs at 30 fps on the min device |

#### Pillar 6 — Grows through data

**Definition:** New content = data + assets, not code. Text is not embedded in code; content IDs do not appear in code.

| Heading | Content |
|---|---|
| Supporting systems | Content schemas, `pnpm content:build`, event data pack, language pack folder, condition language, remap table |
| Review questions | (a) Does adding a second piece of content of this type require a code change? (b) Is the definition file validated against the schema? (c) If the content is removed, what happens to old saves and Blueprints? |
| Yes example | New bench = 1 definition file + 1 geometry recipe |
| No example | A "winter event" branch written into code |
| Measure | Content validator 0 errors; lint: 0 content ID strings in code (except tests and tutorial); when a trial language pack is added, it opens without code changes |

### 3.2 Deliberately excluded (anti-pillars)

The following are not added in any version. Proposing to add one requires an ADR and a change to at least one locked decision.

| Forbidden | Violates | Instead |
|---|---|---|
| Timers, speed-ups, construction slots | Pillar 4, K15 | Instant results + effort and threshold pacing |
| Login streaks, daily reward calendars | Pillar 4 | "3 suggestions, if you like" |
| Loot boxes, selling random rewards | K5 | Directly priced packs with listed contents |
| Timed offers, discounts with countdowns | Pillar 4, K5 | Permanent products, Memento Shop |
| Selling power or progression, Pearls -> Coins | K5 | Selling variety only |
| Scores, stars or rankings for Creations | Pillar 1, plan §4.11 | Health indicator (information only) |
| Free chat | K10, K14 | Preset stickers (1.5+) |
| Zone bonuses | Pillar 1 | Zones change only music, ambience and visitor behavior |
| Decreasing indicators (hunger, energy) | Pillar 4 | Single resource: Inspiration (only increases, is spent) |
| Prestige, reset | Pillar 1 | Master Works (2.0; `docs/63`) |
| Text-dependent screens (except the parent area) | K18 | Icon + animation + sound |
| Emoji, Unicode symbols, stock icons | K19 | Procedural icons |
| Guilt notifications | Pillar 4 | No notifications in 1.0 |

### 3.3 Conflict resolution order

If a feature cannot satisfy two pillars at once, the following order applies. The higher one wins; the closest compromise is sought for the lower one.

```
1. Child safety and data protection (K12, K14)   - not negotiable
2. K20 creativity first
3. Pillar 4 no punishment
4. Pillar 5 mobile budget                         - the technical limit is real
5. Pillar 1 my world
6. Pillar 2 progress unlocks freedom
7. Pillar 3 toy feel
8. Pillar 6 grows through data
```

Note: if K20 and Pillar 5 conflict (e.g. "unlimited parts"), the outcome is **a technical budget limit + showing the budget to the player openly and visually**. K20 forbids material and money locks; it does not forbid technical limits (plan §3.8: "the only limit is the technical budget").

Resolved example conflicts:

| Conflict | Parties | Resolution |
|---|---|---|
| Unlimited basic parts vs. performance | K20 x Pillar 5 | Materials are not consumed; the per-Creation part budget and the island Detail Points apply; the indicator is always visible |
| Unsupported parts should be free | Pillar 1 x Pillar 5 (save consistency) | Cantilevers and overhangs are free; a part not connected to the ground is UNSUPPORTED; the "floating in the air" idea is achieved with magic support parts (balloon, cloud) |
| Progression speed vs. consuming everything in one session | Pillar 2 x Pillar 4 | Effort and thresholds instead of timers; the "grind wall" and "finish in one session" are checked together in the simulator |
| Zone bonuses for the optimizer | Pillar 2 x Pillar 1 | No bonus; for the optimizer, a CP breakdown screen and uniqueness tracking (`docs/05`) |
| Seasonal event window vs. no punishment | Pillar 4 x live content | Missed content returns the following year and in the Memento Shop |
| A 4-year-old and an adult in the same editor | Pillar 3 (simplicity) x depth | Three tiers, one editor; no age-based locks |
| Encouraging sharing vs. child safety | Meta loop x K14 | External sharing is behind the parent gate and **unrewarded** (`docs/07`) |

### 3.4 Feature review form

Filled in for every feature proposal and attached to the relevant document's ADR.

| Field | Filling rule |
|---|---|
| Feature | One sentence; what the player does |
| Pillar served | At least 1 pillar must be a "strong yes" |
| Pillar 1–6 answer | For each: `evet` (yes), `nötr` (neutral), `hayır` (no) + a one-line rationale |
| K20 check | "Does this feature tie a Creation made with basic parts to money, materials or grinding?" If the answer is `evet`, reject |
| Anti-pillar check | Does it fall under any ban in the §3.2 list? If `evet`, reject |
| Textless explanation | Which icon, which animation, which sound (K18) |
| Budget | Draw calls, triangles, memory, per-frame JS, save bytes |
| Data definition | Which schema; is a code change needed |
| Player type | Which of the `docs/05` types it serves; which it **forces** (reject if it forces any) |
| Version | 1.0, 1.1–1.2, 1.5+, 2.0 |
| Removed | Work removed to make room for the scope addition (add-remove rule) |

Decision rule:

1. If any pillar has `hayır`, the feature does not go in as is; it is redesigned.
2. If the K20 or anti-pillar check is `evet`, reject; there is no redesign path, the idea must change.
3. If all are `evet` or `nötr` and there is at least one `evet`, move on to the priority matrix score (`docs/59`).

### 3.5 Review flow

```
Proposal -> form filled in -> pillar check
   -> has a no      : redesign (at most 2 rounds) -> still no: rejected (record kept)
   -> anti-pillar   : rejected
   -> passed        : priority score -> scope decision (add-remove) -> doc update -> work item
```

After implementation: when the feature is played in the vertical slice or the beta, the form is filled in **again**; if a pillar answered `evet` during design comes out `hayır` in play, a bug is opened.

### 3.6 Pillar examples by version

| Pillar | 1.0 | 1.1–1.2 | 1.5+ | 2.0 |
|---|---|---|---|---|
| 1 | Parcel selection, editor, emblem | House interiors, Stage mode | Read-only visit: your island can be seen but not changed | Second island, Master Works |
| 2 | AS 1–25 unlocks | AS 26–32, L6–7, 300 parts (1.3–1.4: AS 33–40) | — | 96x96, biomes |
| 3 | Unboxing, live icons | Melody Box | Sticker reactions | World map balloon journey |
| 4 | Zero timers | Festival Pass that does not expire | No silent overwrite on conflict | — |
| 5 | 150 parts, 5,000-object target | 300 parts | Snapshot size limit | 10,000+ objects, chunk streaming |
| 6 | Embedded event pack | Language packs | Same pack from CDN | New biome = data pack |

## 4. Data

Pillar reviews are kept in the repository as text files (`docs/adr/`); they are not runtime data. Proposed record format:

```json
{
  "reviewId": "review.pillar.gok_kadrani_01",
  "feature": "Day phase selection with the Sky Dial",
  "date": "2026-09-30",
  "pillars": {
    "p1_benim_dunyam": { "answer": "evet", "note": "The player chooses the light of their island" },
    "p2_ilerleme": { "answer": "evet", "note": "New tool unlocked by the Observatory" },
    "p3_oyuncak": { "answer": "evet", "note": "The dial turns, the sky rotates instantly" },
    "p4_ceza_yok": { "answer": "evet", "note": "Night discoveries are not tied to real time" },
    "p5_butce": { "answer": "notr", "note": "LUT transition; no extra draw calls" },
    "p6_veri": { "answer": "evet", "note": "Presets are data-defined" }
  },
  "k20Blocks": false,
  "antiPillarHit": [],
  "textlessTeaching": { "icon": "ui.action.sky_dial_01", "animation": "dial turns", "sound": "sfx.ui.dial_tick_01" },
  "playerTypesServed": ["kasif", "dekorator", "koleksiyoncu"],
  "playerTypesForced": [],
  "version": "1.0",
  "removedForScope": null,
  "decision": "kabul"
}
```

Fields where the content validator enforces the pillars automatically (schema: `docs/47`, pipeline: `docs/48`):

| Pillar | Automatic check |
|---|---|
| 2 | `BuildingLevel.unlocks` cannot be empty |
| 3 | `feedback{sound, haptic, anim}` defined for every command type; an icon ID exists for every user-visible item |
| 4 | `duration`, `cooldown`, `expiresAt` fields are forbidden in content definitions (except event windows) |
| 5 | Triangle budget, `cost` (Detail Points) mandatory |
| 6 | Schema validation, unique IDs, localization keys, remap cycles |

## 5. Failure modes

| Case | Cause | Prevention | Detection | Recovery |
|---|---|---|---|---|
| Pillar drift: number upgrades leak in | "Easy fix" during balancing | `unlocks` validator | Content build fails | A real action is added to the level, or the level is merged |
| Hidden timer | A balancing proposal such as "the resource node refills in 5 minutes" | Forbidden field name validator | Schema error; "30 days absent" bot | Refill is tied to the activity counter (`docs/23`) |
| Punishment leak | An event item can only be obtained inside the window | `returnsIn` (Memento Shop) mandatory in the event schema | Validator | The item is added to the Memento Shop |
| Text-dependent screen | A new feature is added in a hurry | Textless build in CI | The first-60-min bot gets stuck in the `empty` language | The screen is redesigned with icons and animation |
| Feature without a budget | Work starts without the form being filled in | Budget field mandatory in the work item template | Performance CI breaks | The feature flag is turned off |
| Content embedded in code | Special case for a tutorial or event | Lint: content ID strings in code | CI | Moved to the condition language |
| Imposed layout | A quest says "put the Café next to the Square" | The quest condition language has no position-imposing conditions (only `tag`, `count`, zone label) | Quest validator | The quest is rewritten as "place a bench" |
| The pillars themselves are opened for debate | Schedule pressure | Changes only via ADR | — | ADR + product owner approval |

## 6. Tests and acceptance criteria

- For every feature in the vertical slice, the §3.4 form is filled in and in the repository; the number of accepted forms containing `hayır` is 0.
- The content validator runs the five automatic checks in §4; a violation breaks CI.
- "30 days absent" scenario (Pillar 4): the bot plays for 1 hour, the clock is moved forward 30 days, the save is loaded; inventory, CP, collection and friendship values are unchanged.
- Textless build test (Pillar 3, K18): the first-60-min bot completes with the `empty` language pack.
- Budget test (Pillar 5): synthetic islands stay within budget on all device tiers.
- "Second content" test (Pillar 6): a second item of every content type appears in the game by adding only a definition file.
- Diversity measurement (Pillar 1): the overview silhouettes of beta islands are compared pairwise; the average similarity is below the §8 threshold.
- After a playtest the form is filled in again; every difference between the design and playtest answers is opened as a bug.

## 7. Dependencies

| Depends on | Reason |
|---|---|
| `docs/00-master-plan.md` §2, K0–K20 | Pillar definitions |
| `docs/02` | The fantasy the pillars serve |
| `docs/04`, `docs/05` | "Player type" and tier fields in the form |
| `docs/47`, `docs/48` | Automatic checks |
| `docs/59` | Priority matrix |
| `docs/49` | Bot scenarios |

## 8. New constants (proposed)

| Name | Value | Description |
|---|---|---|
| `pillar.review.max_redesign_rounds` | 2 | A proposal is redesigned at most twice |
| `pillar.p1.silhouette_similarity_max` | 0.6 (0–1) | Upper limit of the average pairwise similarity of beta islands' overview silhouettes; the measurement method is finalized in `docs/49` |
| `pillar.p3.feedback_start_ms` | 100 | Maximum time from a tap until the first feedback (sound or motion) starts |
| `pillar.p4.absence_test_days` | 30 | Clock jump in the "absence" bot scenario |
| `pillar.conflict_order` | §3.3 order | Conflict resolution priority |
| Forbidden content fields | `duration`, `cooldown`, `expiresAt` | Rejected by the schema outside event windows |
