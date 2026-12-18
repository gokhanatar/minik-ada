# 05 — Player Types

> Scope: 1.0 core topic. The online counterparts of the "social player" type are in versions 1.5+ (visits, reactions) and 1.6 (challenges, discovery shelves); the 1.0 counterparts are written separately. Master Works and the second island appear in the 2.0 column.

## 1. Purpose and principles

The brief lists 10 player types: decorator, collector, builder, explorer, completionist, social player, character customizer, casual player, creative player, optimizer. This document answers four questions for each type:

1. What does this player do?
2. Which system serves them?
3. Where do they earn Liveliness Points (CP)?
4. What do we **never** force on them?

Principles:

- **The game never forces anyone into a single play style.** Every type has at least one primary CP source; no Island Level (AS) requires a specific source.
- Types are **tendencies, not labels.** The player is never asked their type, the type is never stored, the type is never shown. A player can act like three types in the same session.
- Types and the 10 **Affinities** (curious, creative, sporty, musical, explorer, collector, builder, gourmet, scientist, artist) are not the same thing. An Affinity is the character's in-game trace; a type is the designer's tool for balance and scope.
- The age-layer axis is in `docs/04`; this document is the **motivation** axis.

## 2. Decisions

| Decision | Effect on types |
|---|---|
| K3 | Single progression axis (AS); Affinities create no locks and never reset |
| plan §3.2 | CP sources are deliberately plural: building construction and upgrades, placing unique objects, completing Creations, discovery, collection pages, visitor requests, photo quests |
| plan §3.2 | Copy spam grants no CP; diminishing returns for the first 3 copies |
| plan §3.1 | No zone bonus (to avoid creating optimization pressure) |
| plan §3.3 | Museum: collection exhibit -> permanent CP |
| K20 | Creativity is locked behind neither money nor grinding |
| K15 | No timers: the casual player is not punished, the optimizer does not manage clocks |
| K10, K0 | In 1.0, social = external sharing + Blueprint code + sample islands |
| K5 | Variety is sold, ability is not: no type's progression depends on purchases |
| plan §3.10 | Daily "3 suggestions, if you like"; a single quest bubble; no grinding achievements |

## 3. Rules and flows

### 3.1 CP sources (short codes)

| Code | Source | Note |
|---|---|---|
| C-BİNA | Building construction and upgrades | Every level unlocks a new action |
| C-NESNE | Placing unique objects | The 2nd and 3rd copies of the same object give diminishing CP, the 4th and later 0 CP |
| C-YARATIM | Completing Creations | Quality is not measured; details in `docs/06` §3.6 |
| C-KEŞİF | Discovery | Parcel discovery markers, conditional discoveries, Discovery Balloon (1.1) |
| C-KOLEKSİYON | Completing collection pages | Island Notebook |
| C-İSTEK | Visitor and resident requests | Declining carries no penalty |
| C-FOTO | Photo quests | External sharing is not required |
| C-MÜZE | Museum exhibit (1.1) | Permanent CP; your own Creations can be exhibited too |

CP values and formulas: `docs/24` (proposed values in `docs/06` §8).

### 3.2 Main table

| Type | What they do | Systems that serve them | Where they earn CP | What we never force |
|---|---|---|---|---|
| Decorator | Arranges spaces with ready-made objects; seeks color and theme harmony; rearranges often | Build mode, catalog and filters, color channels, palette saving, zone tagging, themes, line-drag paths and fences, layout presets (S), photo mode | Primary C-NESNE; secondary C-FOTO, C-İSTEK | Ugly layouts for efficiency (no zone bonus); placing an object in a specific spot for a quest; a cost for rearranging (100% refund on removal) |
| Collector | Collects recipes, clothing, seeds, fish, records, discoveries; fills shelves | Island Notebook, Museum (1.1), Pier, Garden seeds, Music Studio records, Market rotating merchant, Keepsake Shop | Primary C-KOLEKSİYON; secondary C-MÜZE, C-KEŞİF | Collecting through random rewards (gambling); items that never return once missed; purchases to complete a free page |
| Builder | Builds and upgrades buildings, expands the island, finishes milestone projects | Building and upgrade system, parcel unlocking, Master's Hut, Storehouse, specialization (L4), terrain height editing | Primary C-BİNA; secondary C-İSTEK, C-KEŞİF (parcel markers) | Waiting and construction slots; decor or Creation requirements for AS; dictating building locations |
| Explorer | Searches the island's edges, the night, the weather, hidden things; experiments with "what happens if" | Parcels with discovery markers, conditional discoveries (night, weather, season), Observatory and Sky Dial, Discovery Balloon (1.1), sample islands, hidden interactions | Primary C-KEŞİF; secondary C-KOLEKSİYON (discovery page), C-FOTO | Playing at a real-world time or on a specific day; hint-less pixel hunting; danger, combat, loss |
| Completionist | Wants every list at 100%; chases achievements and pages | Island Notebook pages, achievements, resident stories (5 steps), research tree, building level tables, progress summary in the Notebook | Weighted toward C-KOLEKSİYON and C-BİNA; balanced across all sources | Purchases, online features or missed events for 100%; "collect 10,000 times" counters; streak protection |
| Social player | Shows off, compares, looks at other people's islands, talks things over together | 1.0: photo mode, share card, Blueprint code, sample islands, residents and their requests, side-by-side showing. 1.5+: friends, read-only visits, 8 stickers. 1.6: challenges, discovery shelves | Primary C-İSTEK, C-FOTO; secondary C-MÜZE | Adding friends, creating an account, external sharing (sharing is **unrewarded**); collecting likes; rankings |
| Character customizer | Dresses their character and pet; saves outfits; poses | 19-slot character system, color channels, Tailor (1.1), House wardrobe and outfit slots, Drawing Board print, pet cosmetics, Photo Studio poses (1.2), emotes | Primary C-KOLEKSİYON (clothing, hair pages); secondary C-FOTO (posed quests), C-BİNA (1.1: Tailor; 1.2: Photo Studio) | Wearing clothes for stats (clothing has no power); clothing through gambling; being unable to engage with the character without building the island |
| Casual player | 1-2 short sessions a day; does one or two things and leaves | Launch <= 5 s, autosave, single quest bubble, "3 suggestions, if you like", natural stopping point at session end, "where you left off" bubble, instant construction | Mixed: C-İSTEK, C-NESNE, C-BİNA (suggestions point to these sources) | Daily logins; piled-up chores; long sessions; penalties on return; notifications |
| Creative player | Builds things from parts that are not in the catalog; stays in the editor for hours | Creation Editor (three tiers), free basic parts, Free Workshop, shape handles, Animate, Drawing Board, nested modules, open and modify, Blueprints, Inspiration cards, Master Works (2.0) | Primary C-YARATIM; secondary C-NESNE (placed Creations), C-MÜZE (own works) | Gathering materials (basic parts are free); scores, stars, ratings; conforming to a template; time pressure |
| Optimizer | Looks for efficiency, shortcuts, the best order; watches the numbers | Economy (Coins (Sikke), materials, Storehouse cap), Market exchange rate, research order, specialization choice, CP breakdown in the Notebook, uniqueness tracking | C-BİNA and C-NESNE (variety planning); all sources | A single "best" layout that sacrifices aesthetics; hidden formulas; clock management; shortcuts for money |

### 3.3 Type details

For each type: the hook in the first 60 minutes, the long-term goal, the closest Affinities, the type-specific risk, and the health indicator.

#### 3.3.1 Decorator

| Topic | Content |
|---|---|
| First 60 min hook | Minutes 5-10: placing and rotating 3 decor items; the "pop" bounce and the material sound |
| Long-term goal | Theme zones; zone badges; 2nd theme; seasonal sets |
| Affinities | Artist, creative |
| Design rules | A color variant of the same object does not count as "unique" (for CP); but the decorator is not punished for it: CP comes from variety, not placement, and this is shown clearly. Overlap matrix: plant-plant free, decor-decor free up to 40%: dense decor is possible |
| Risk | This type hits the Detail Points budget first |
| Solution | The meter is always visible, yellow at 90%; the zone/plant brush (1.0) counts dense decor as a single object |
| Health indicator | Place and move commands per session; undo rate (high undo = experimenting with confidence) |

#### 3.3.2 Collector

| Topic | Content |
|---|---|
| First 60 min hook | First opening of the Island Notebook (minutes 30-45): filled and silhouette cells |
| Long-term goal | All free pages; conditional rare discoveries; season archive |
| Affinities | Collector, curious |
| Design rules | Tapping any silhouette cell shows **a picture of how to get it**. Rarity = a combination of conditions, not low probability. Paid pack items live on separate "pack pages"; all free pages can be completed for free (§8) |
| Risk | Emptiness after a page is completed |
| Solution | Museum exhibit (1.1; arranging it is a decor task), seasonal pages, Creations page (one's own portfolio is endless) |
| Health indicator | Page completion rate; taps on silhouette cells (hint usage) |

#### 3.3.3 Builder

| Topic | Content |
|---|---|
| First 60 min hook | Minutes 0-5: the House coming out of the box; minutes 10-20: the silhouette change on the first upgrade |
| Long-term goal | 1.0: all 16 buildings at L5 plus specializations; 22 parcels (1.0 cap). Later: 26 / 30 / 33 / 36 parcels (1.1 / 1.2 / 1.3 / 1.4), L6-7, the remaining 8 buildings, 96x96 (2.0) |
| Affinities | Builder, scientist |
| Design rules | Every level changes the silhouette and unlocks at least one new action. A milestone project every 5th parcel. Ghost preview before an upgrade |
| Risk | With no timers, consuming everything in a single session |
| Solution | AS and research requirements, material effort, Storehouse cap; a "finish in a single session" alarm in the simulator |
| Health indicator | Playtime per AS; time between upgrades |

#### 3.3.4 Explorer

| Topic | Content |
|---|---|
| First 60 min hook | Minutes 20-30: the fog curtain lifting and the discovery marker on the parcel |
| Long-term goal | All conditional discoveries; Discovery Balloon routes (1.1); second island and biomes (2.0) |
| Affinities | Explorer, curious |
| Design rules | Conditional discoveries are reachable via the Sky Dial; no real-world time requirement. The Notebook holds a silhouette and a condition picture (e.g. moon + bush) for every discovery. On border parcels, the discovery marker is visible from outside |
| Risk | The discovery pool is finite |
| Solution | Seasonal discoveries, hidden details on sample islands, new content packs; a discovery can be a "moment" rather than an "object" (fireflies) |
| Health indicator | Playtime per discovery; Sky Dial usage count |

#### 3.3.5 Completionist

| Topic | Content |
|---|---|
| First 60 min hook | Minutes 30-45: the progress ring on the quest bubble filling up; the first page in the Notebook |
| Long-term goal | Notebook 100% (free content); all achievements; all resident stories |
| Affinities | Collector, scientist |
| Design rules | The highest counter threshold corresponds to <= 30 days of casual play in the simulator. Paid packs, online features and past events do not count toward 100%; they are separate, optional pages. A "remaining" view at a glance in the Notebook |
| Risk | A single item that cannot be completed poisons the whole experience |
| Solution | Content validator: the `unlock` path of every item on a free page must be free and reachable in 1.0 |
| Health indicator | Distribution of Notebook completion percentage by AS |

#### 3.3.6 Social player

| Topic | Content |
|---|---|
| First 60 min hook | Minutes 20-30: first photo and share card; minutes 30-45: first visitor; minutes 45-60: sample island tour |
| Long-term goal | 1.0: photo archive, Blueprint code exchange (with a parent), resident friendships. 1.5+: friends' islands, stickers. 1.6: challenge showcases |
| Affinities | Musical, gourmet, artist (shared activities) |
| Design rules | In 1.0 the "social feeling" comes from residents and sample islands. External sharing is behind the parent gate and grants no reward (so as not to encourage children to share). A photo quest is completed by taking the shot, not by sharing |
| Risk | The absence of friends in 1.0 causes disappointment |
| Solution | An honest status in the World tab; side-by-side showing flows (overview, Island Diary sequence); Blueprint code QR |
| Health indicator | Photo mode open count; card creation count (share count is not measured) |

#### 3.3.7 Character customizer

| Topic | Content |
|---|---|
| First 60 min hook | Minutes 0-5: choosing hair, color, top, and looking in the mirror |
| Long-term goal | Clothing and hair pages; saved outfit slots; own prints; pet cosmetics; emote and pose sets |
| Affinities | Artist, sporty, musical (unlock activity animations) |
| Design rules | The full palette is open from day one. Each part has 1-3 color channels. Clothing grants no gameplay power. The wardrobe is always reachable from the "Me" button (no need to go to the House; the House adds outfit **slots**) |
| Risk | This type may see building the island as a chore |
| Solution | Character in the first 5 minutes; clothing pages and posed photo quests grant CP; the Tailor arrives in 1.1 (AS 9, `docs/10`); in 1.0 clothes are worn from the House wardrobe and fabric is produced at the Workshop |
| Health indicator | Wardrobe session time; number of saved outfits |

#### 3.3.8 Casual player

| Topic | Content |
|---|---|
| First 60 min hook | A meaningful result in the first 5 minutes (House); an unlock every 5-10 minutes |
| Long-term goal | Slow but uninterrupted growth; seasonal changes; "what changed on my island"; AS 40 in roughly 4-5 years (lifetime progression, `docs/24` §3.4) |
| Affinities | All of them; whichever comes up |
| Design rules | A 2-minute session is meaningful too: one request is fulfilled or one object is placed. Someone who does not log in for 30 days loses nothing. Suggestions do not pile up. At most 1 bubble at launch, 0 mandatory windows (`docs/07`) |
| Risk | "What was I doing" after a long break |
| Solution | "Where you left off" bubble (a picture of the unfinished project); single quest bubble |
| Health indicator | Share of sessions with at least 1 meaningful result; time from launch to first action |

#### 3.3.9 Creative player

| Topic | Content |
|---|---|
| First 60 min hook | Minutes 20-30: first Creation, emblem and plaque |
| Long-term goal | Portfolio (Notebook Creations page), Blueprint shelf, module library, Master Works (2.0) |
| Affinities | Creative, artist, builder |
| Design rules | Basic parts cost no materials. Every part unlocked in the Free Workshop can be tried for free. The health meter only informs; it never says "bad". Progression adds tools and variety; it does not grant or revoke permission |
| Risk | Because tools depend on research, an early "no mirror, no symmetry" feeling |
| Solution | The first tools (copy, mirror) at Workshop L2; research costs Inspiration, and Inspiration is also earned **by making** Creations (§8) |
| Health indicator | Share of time spent in the editor; part variety per Creation; second-Creation rate |

#### 3.3.10 Optimizer

| Topic | Content |
|---|---|
| First 60 min hook | Minutes 10-20: cost and gain in the upgrade preview; the AS bar filling quickly |
| Long-term goal | The version's AS cap as fast as possible (AS 40 = "Ada Ustası" ("Island Master"); ~2 years at active pace, gated by novelty, not sped up by grinding); full research tree; Storehouse and Market balance |
| Affinities | Scientist, builder |
| Design rules | Formulas are open and visible in the Notebook (CP breakdown: how much from which source). Optimization is rewarded toward **variety**: the most efficient strategy is doing different things, not repeating the same thing. No zone bonus. No Pearls -> Coins |
| Risk | The pursuit of efficiency makes the island ugly (copy spam) or exploits a single source |
| Solution | Diminishing returns on copies; resource nodes regenerate through play (via other activities); low Market exchange rate |
| Health indicator | Diversity of the CP source distribution; share of the dominant source |

### 3.4 Type x CP source matrix

P = primary, S = secondary, empty = incidental.

| Type | C-BİNA | C-NESNE | C-YARATIM | C-KEŞİF | C-KOLEKSİYON | C-İSTEK | C-FOTO | C-MÜZE |
|---|---|---|---|---|---|---|---|---|
| Decorator | | P | | | | S | S | |
| Collector | | | | S | P | | | S |
| Builder | P | | | S | | S | | |
| Explorer | | | | P | S | | S | |
| Completionist | P | | | | P | S | | S |
| Social player | | | | | | P | P | S |
| Character customizer | S | | | | P | | S | |
| Casual player | S | S | | | | P | | |
| Creative player | | S | P | | | | | S |
| Optimizer | P | P | | | | S | | |

Balance rules:

1. Every column has at least one P: no CP source is unowned.
2. Every row has at least one P: no type is without a source.
3. **Single-type criterion:** a player who earns at least 50% of their CP from their own P sources alone reaches the target AS curve in at most 1.5x the time (§8; validated with the economy simulator).
4. **No-requirement rule:** no AS threshold, parcel, building or research requirement asks for points from a specific CP source. Requirements are only AS, Coins, materials, research and milestone projects.
5. **Dominance limit:** for a balanced player, no source exceeds 45% of total CP (§8).

### 3.5 Types and the first 60 minutes

The first session must make every type say "this game is for me" at least once.

| Minute | Types hooked |
|---|---|
| 0-5 | Character customizer, builder, casual |
| 5-10 | Decorator, optimizer (AS bar) |
| 10-20 | Builder, optimizer |
| 20-30 | Creative, explorer, social (photo) |
| 30-45 | Social (visitor), collector, completionist (Notebook) |
| 45-60 | Explorer (sample island), optimizer (research choice), completionist (research tree) |

Details: `docs/61`.

### 3.6 Types and Affinities

Affinity XP comes from the activity type; it is independent of player type. The table below is for content planning only: there must be enough cosmetic and dialogue rewards for the Affinities that each type will naturally raise.

| Affinity | Feeding activity | Types that raise it most |
|---|---|---|
| Curious | Reading, inspecting, discovery markers | Explorer, collector |
| Creative | Creations in the editor, Drawing Board | Creative, decorator |
| Sporty | Sports Field, Beach and Pool (1.2) | Casual, character customizer (emotes) |
| Musical | Music Studio, rhythm mini-game | Social, collector (records) |
| Explorer | Night discoveries; Discovery Balloon (1.1) | Explorer |
| Collector | Page completion, Museum (1.1) | Collector, completionist |
| Builder | Building construction, upgrades, terrain | Builder, optimizer |
| Gourmet | Café recipes, food activities | Social, casual |
| Scientist | Laboratory, Observatory, research | Optimizer, completionist |
| Artist | Art Studio (1.1), photo mode, Tailor (1.1) | Character customizer, decorator, social |

### 3.7 "Do not force" checklist by type

For every new quest, event and unlock requirement (the "player type" field of the `docs/03` evaluation form):

| Question | If "yes" |
|---|---|
| Does this requirement force the player into the editor? | Reject; convert to a suggestion quest |
| Does this requirement force placing a specific number of decor items? | Reject; add an alternative path |
| Does this requirement need external sharing, an account or friends? | Reject |
| Does this requirement need a real-world day or time? | Reject |
| Does this requirement need a purchase? | Reject |
| Does this requirement make the player repeat the same action more than 30 days of casual play would? | Reject; lower the threshold |
| Does the player lose anything when this quest is declined or skipped? | Reject |

Tutorial exception: the guided steps in the first 60 minutes (including the first Creation and the first photo) are each a **suggestion** and each can be skipped; a player who skips them keeps progressing in AS (`docs/61` §3.7).

## 4. Data

The player type is **not stored**. Two data structures are used for balance and testing.

Content tags (on every quest, suggestion and achievement definition; schema in `docs/47`):

```json
{
  "id": "quest.suggest.place_bench_01",
  "servesTypes": ["dekorator", "gundelik"],
  "cpSource": "C-NESNE",
  "forcesTypes": [],
  "skippable": true
}
```

Simulator bot profile (`tools/econ-sim`; `docs/24`):

```json
{
  "id": "bot.type.yaratici_01",
  "sessionPattern": { "perDay": 2, "minutes": 20 },
  "cpMix": {
    "C-YARATIM": 0.5,
    "C-NESNE": 0.2,
    "C-MUZE": 0.1,
    "C-BINA": 0.1,
    "C-ISTEK": 0.1
  },
  "neverDoes": ["C-FOTO"],
  "targetCurveMultiplierMax": 1.5
}
```

CP breakdown (shown in the Notebook; stored in player state):

```json
{
  "cpLedger": {
    "C-BINA": 1240,
    "C-NESNE": 860,
    "C-YARATIM": 480,
    "C-KESIF": 210,
    "C-KOLEKSIYON": 300,
    "C-ISTEK": 360,
    "C-FOTO": 90,
    "C-MUZE": 0
  }
}
```

The breakdown only informs the player; it is not used in any requirement (§3.4 rule 4).

## 5. Failure cases

| Case | Cause | Prevention | Detection | Recovery |
|---|---|---|---|---|
| A type cannot progress | Its primary source has a low CP value or a shallow pool | Single-type criterion | In the simulator, the single-type bot exceeds 1.5x the target | Raise the CP value or grow the pool (`docs/24`) |
| A single source becomes dominant | One source is too efficient | Dominance limit | In the simulator, share > 45% for the balanced bot | Lower the value or add diminishing returns |
| Copy spam | The optimizer lines up the same object | 2nd and 3rd copies give diminishing CP, 4th+ zero | Bot scenario | — |
| Creation spam | Single-part "Creations" made for CP | Minimum part count and a cap on CP-granting Creations per AS (`docs/06` §8) | Bot scenario | Tune the cap; no penalty or warning is shown to the player |
| A photo quest becomes tied to sharing | Quest definition error | No `share`-type condition in the condition language | Quest validator | The condition becomes `photo_take` |
| A mandatory Creation quest slips through | A story quest says "make something" | `forcesTypes` must be empty; outside the tutorial, `type: creation_finish` only in suggestion quests | Validator | Convert the quest type to "suggestion" |
| A paid item on a free page | A pack item is added to the wrong page | Validator: the `unlock` path of every item on a free page is free | Content build | Move the item to the pack page |
| The social player is left adrift in 1.0 | Expectation of online play | Clear status in the World tab; sample islands | Playtest exit question | Increase the number of sample islands; input for the 1.5 decision |
| Content is shallow for the character customizer | 120 character parts target | Combinations through color channels and patterns; Drawing Board print | Wardrobe time drops after the 3rd session | Pull clothing packs forward (1.1) |
| The casual player gets lost after a long break | Loss of context | "Where you left off" bubble | Time from launch to first action > 30 s | Simplify the bubble content |
| An unreachable item for the completionist | A missed event | Keepsake Shop; event pages are not counted toward 100% | Validator | — |

## 6. Tests and acceptance criteria

- **Simulator:** in addition to the 5 base profiles, 10 single-type bots run. Each satisfies §3.4 rule 3. The balanced bot satisfies rule 5.
- **Requirement scan:** the content validator scans all unlock requirements; the number of requirements tied to a CP source, sharing, purchases or real time is 0.
- **Progression without Creations:** a bot that never makes a Creation reaches the AS cap.
- **Progression without decor:** a bot that places no decor outside the tutorial reaches at least AS 24 with 1.0 content, and the 1.0 cap (AS 25) with 1.1 content (decor is ~19% of the 1.0 CP supply; coverage ratio 1.2, `docs/24` §3.1).
- **Progression without photos:** a bot that never opens photo mode reaches the AS cap.
- **Completability:** every item on the free Notebook pages has a free, offline way to obtain it in 1.0 (validator + bot).
- **First-session coverage:** each of the 6 time slices in the `docs/61` flow contains at least one action belonging to the types in §3.5 (cross-checked against the flow table).
- **Playtest:** T-D (15+) and T-B (7-10) participants are asked at the end of the session "what did you most want to do"; answers are mapped to the 10 types; at least 6 different types should be observed (an indicator that no single style is imposed).
- **Notebook CP breakdown:** its total always equals `Island.cp` (property-based test).

## 7. Dependencies

| Depends on | Why |
|---|---|
| `docs/04` | Age and ability axis |
| `docs/06` | Place of the CP sources in the core loop, and proposed values |
| `docs/24` | CP values, simulator profiles |
| `docs/26` | Island Notebook pages, the pack-page distinction |
| `docs/27` | Quest condition language, suggestions |
| `docs/12`, `docs/13` | Character slots, Affinities |
| `docs/14` | Editor tiers |
| `docs/29`, `docs/30` | Social and sharing (1.0 and 1.5+) |
| `docs/61`, `docs/62`, `docs/63` | Type hooks across the journey |

## 8. New constants (proposal)

| Name | Value | Description |
|---|---|---|
| CP source codes | C-BİNA, C-NESNE, C-YARATIM, C-KEŞİF, C-KOLEKSİYON, C-İSTEK, C-FOTO, C-MÜZE | Short names for the sources in plan §3.2 and §3.3; ASCII in data fields (`C-BINA` etc.) |
| `balance.single_type.primary_share_min` | 0.5 | Minimum CP share the single-type bot earns from primary sources |
| `balance.single_type.curve_multiplier_max` | 1.5 | Maximum time multiplier of the single-type bot relative to the target curve; validated with the simulator |
| `balance.source_dominance_max` | 0.45 | Maximum CP share of a single source for a balanced player; validated with the simulator |
| Single-type bot count | 10 | In addition to the `tools/econ-sim` profiles |
| `cpLedger` | Per-source CP breakdown in player state | Shown in the Notebook; to be added to `docs/47` |
| Pack-page rule | Paid pack items live on separate Notebook pages; they do not count toward 100% | To be validated against `docs/26` |
| Earning Inspiration from Creations | Completing a Creation counts as an "activity" and grants Inspiration | The plan lists Inspiration sources as "activities (read, play music, do sports, explore...)"; Creations are not mentioned explicitly. To be validated against `docs/23` |
| Player types observed in playtests | >= 6 different types | Indicator that no single style is imposed |
| Content fields | `servesTypes`, `forcesTypes`, `cpSource` | To be added to quest, suggestion and achievement definitions |
