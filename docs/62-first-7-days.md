# 62 — First 7 Days

> Scope: 1.0 (offline). The brief's "day by day" request is written as **session blocks**: there is no calendar, no login streak and no consecutive-day requirement. G5 (sample island tour, Blueprint code) and G7 (embedded weekly creative theme) from plan §3.16 are in this document; friend visits and reactions (1.5), submission-based challenges (1.6) and the Island Diary (1.1) are noted separately.

## 1. Purpose and principles

The first seven session blocks (O1–O7) take the player from Island Level (AS) 1 to AS 17 and introduce all of the game's core systems one by one: research, terrain, day/night, pets, Blueprints, Market, elevation, sample islands, specialization, zone labels, the weekly creative theme. The Island Diary is a 1.1 feature (`docs/54` IL10); in 1.0 its counterpart in O7 is the Creations page of the Notebook. On the lifetime curve (plan §3.2), for the active profile day 3 corresponds to AS 13 (middle of O4) and day 7 to AS 15 (end of O5); O6–O7 spill into the second week (~day 11 and ~day 16). Because the blocks are tied to AS, their contents do not change.

Principles:

- **A session block is not a day.** "Session n" is an AS range. The player can clear a block in a single sitting or in ten short sessions.
- **Unlocks are tied to AS, not to the calendar.** A player who does not log in for 3 days (or 30 days) misses nothing.
- **No streaks.** Consecutive logins are never counted, rewarded or shown anywhere.
- **At most 3 new systems per block.** Every new system arrives with the textless introduction pattern (§3.2) and can be skipped.
- **Every block ends with a half-finished project.** The reason to come back is the player's own work and a visible next goal (`docs/07`).
- **No timers.** Block transitions are driven by effort and thresholds, not by waiting.

## 2. Decisions

| Decision | Effect |
|---|---|
| plan §3.16 | G1 basics + Creation; G2 research, terrain painting, day/night discovery; G3 pets, save and copy Blueprints; G4 Market, elevation editing; G5 sample island tour, Blueprint code import/export (friend visits and reactions 1.5+); G6 specialization, theme zone label; G7 first weekly creative theme (embedded; submission-based challenge 1.6, Island Diary 1.1) |
| plan §3.16 | No login streak requirement; progresses as "session n"; system unlocks are tied to AS |
| plan §3.2 (lifetime progression decision) | "Active" profile (~3 x 30 min/day), cumulative time: 1 hour: AS 7, Library L1; 3 hours: AS 10, first research branch; 1 day: AS 11, 9 parcels; 3 days: AS 13, Market, building L3s, sample islands + Blueprint code import; 7 days: AS 15, first specialization (L4), 12 parcels, first weekly creative theme |
| K0, K10 | No friends and no visits in 1.0; embedded sample islands and offline Blueprint codes instead |
| plan §3.11 | Weekly creative theme without submissions in 1.0; submission-based challenge in 1.6 |
| K15 | No waiting; no "ready when you come back" |
| plan §3.7 | Pets arrive through a visible friendship path; **total** count, not "consecutive days" |
| plan §12 | Terrain: painting first; elevation at AS 14 |
| plan §5.3 | The World tab appears at AS 8 |
| plan §3.10 | Daily "3 suggestions, if you like": they do not accumulate, no streak |

## 3. Rules and flows

### 3.1 Session block overview

| Block | Plan counterpart | AS range | Cumulative play time (target) | Parcels (end of block) | Main theme |
|---|---|---|---|---|---|
| O1 | G1 | 1 -> 7 | 0 – 1 hour | 6 | Basics + first Creation (`docs/61`) |
| O2 | G2 | 7 -> 10 | 1 – 3 hours | 8 | Research (first branch), terrain painting, day/night discovery |
| O3 | G3 | 10 -> 11 | 3 – 4 hours | 9 | Pets, save and rebuild Blueprints |
| O4 | G4 | 11 -> 14 | 4 – 10 hours | 12 | Market, Sky Dial, elevation editing, L3 buildings |
| O5 | G5 | 14 -> 15 | 10 – 13 hours | 12 | Other islands: all sample islands, Blueprint code |
| O6 | G6 | 15 -> 16 | 13 – 19 hours | 13 | Specialization, theme zone label |
| O7 | G7 | 16 -> 17 | 19 – 26 hours | 14 | Weekly creative theme; Notebook Creations page (the Island Diary arrives in 1.1) |

AS thresholds (`50 * n^1.8`, n <= 20 range; first-hour multiplier x0.94 / x0.90 for AS 6 and 7, `docs/24` §3.3): AS 7 = 1,494, AS 10 = 3,155, AS 11 = 3,745, AS 13 = 5,059, AS 14 = 5,781, AS 15 = 6,545, AS 16 = 7,352, AS 17 = 8,199 Liveliness Points (CP). Average CP rate per block 130–750 CP/hour, a slowing curve (`docs/24` §3.4; verified with the simulator).

### 3.2 New system introduction pattern (textless)

Every new system in O2–O7 is introduced with the same four steps; the `docs/61` §3.2 hint ladder applies.

| Step | What happens | Channel |
|---|---|---|
| 1. News | The system's picture appears in the AS celebration (at most 3 pictures); the related lock silhouette fills in | Icon + animation + chime |
| 2. Gate | The system's entry point (building, button or world object) wiggles with a step-0 hint; if a new button is coming to the HUD, it acts out its action once | Animation |
| 3. First use | When the player taps the entry point, the ghost finger shows the first gesture; the character acts out the result | Ghost finger + character + sound |
| 4. Release | After the first successful use the hints go quiet; the system enters the quest bubble only if the player pins it | — |

Rules: an introduction never locks any menu; if the player never taps the entry point, the system silently stays unlocked; at least 5 minutes of play time are left between two introductions (§8); no introduction starts while in the editor or in photo mode.

### 3.3 Block details

For each block: unlocks, textless teaching, expected "Wow!" moments (`docs/02`), and the half-finished project hook at the end of the block.

#### 3.3.1 O1 — Basics and first Creation (AS 1 -> 7)

Entirely in `docs/61`.

| Heading | Content |
|---|---|
| Unlocks | House, Garden, Workshop, Café, Library; Creation Editor (Easy Build); photo mode; first parcel; first visitor; 3 suggestions; first research; first sample island (invitation bottle) |
| "Wow!" | 1, 2, 3, 4, 5, 6, 7, 8, 9, 14 |
| End-of-block hook | Silhouette of the next parcel and what it is missing; two unselected research branches |

#### 3.3.2 O2 — Research, terrain painting, day/night discovery (AS 7 -> 10)

| Heading | Content |
|---|---|
| Unlocks | Grove and Quarry (AS 7); **World tab** (AS 8): sample islands, Blueprint code import, featured weekly theme visible; Pier and the fishing mini-game (AS 9); **terrain painting** (AS 9); Library L2 and tier II research, including the first Master tool (`docs/65`; AS 9); Master's Hut and the **Free Build** introduction (the tier switch is unlocked from the start, `docs/14` §3.3; AS 10) |
| What the player does | Opens the first research branch (tier I–II nodes of one branch; `docs/65`); paints the ground (path, sand, stone); finds the first conditional discovery during the night phase; fishes at the Pier; unlocks the 7th parcel; the building count rises to 8 |
| Textless teaching: research | The Inspiration jar filling above the Library glows; on the tree an affordable branch pulses, an unaffordable branch is shown faded with a picture of the missing Inspiration jar |
| Textless teaching: terrain painting | A new "brush" shelf in Build; ground paints are real texture renders; the ghost finger paints by dragging; painted cells glow briefly like "wet paint". Sound: brush "swish"; texture sound depending on the ground |
| Textless teaching: day/night discovery | During the first night phase, a silhouette and a condition picture (moon + bush) glow on the Notebook's discovery page; at night the character looks toward the parcel with plants |
| Textless teaching: fishing | A fishing rod pictogram at the Pier; no failure in the mini-game: every cast yields something; the fish moves from silhouette to a filled picture in the Notebook |
| "Wow!" | 12 (fireflies), 13 (overview), 11 (first rain; at the earliest in the 2nd cycle), 22 (first Animate; if unlocked through research) |
| End-of-block hook | A half-painted path; Fish page >= 60%; fish left for the cat at the Pier (friendship path counter shown as a picture: how many of 5 slots are filled) |

#### 3.3.3 O3 — Pets, save and rebuild Blueprints (AS 10 -> 11)

| Heading | Content |
|---|---|
| Unlocks | Animal Corner (AS 11); first pet (when the friendship path is complete); **Blueprint shelf** (Workshop L3: 10 Blueprints, grouping, templates; AS 10); first milestone project (KT1, 9th parcel; `docs/09`) |
| What the player does | Completes the friendship path (e.g. leave fish 5 times in total -> cat); puts an accessory on the pet; saves one of their Creations as a Blueprint; builds a second copy from the Blueprint; reaches 9 parcels |
| Textless teaching: friendship path | The animal's silhouette appears and disappears at the edge of the island; on the animal page in the Notebook the path is **pictured**: 5 slots, each a fish silhouette; every fish left fills one slot. There is no notion of "consecutive": slots never empty |
| Textless teaching: Blueprint | Thumbnails of Creations on the Workshop shelf; long-pressing a Creation plays the "put on shelf" icon (shelf + object) action; tapping a Blueprint on the shelf shows the "rebuild" icon (parts gathering together) |
| Textless teaching: copy cost | When rebuilding, only the materials for **special** parts are requested, shown as pictures; nothing is requested for basic parts |
| "Wow!" | 10 (the animal following you), 16 (building a Blueprint with one tap), 23 (a resident noticing a Creation; using it is the 1.1 Living Creation), 24 (first flag; if the Drawing Board was used) |
| End-of-block hook | The second animal's friendship path is visible (started); empty slots on the Blueprint shelf; Workshop L4 silhouette |

#### 3.3.4 O4 — Market, Sky Dial, elevation editing (AS 11 -> 14)

| Heading | Content |
|---|---|
| Unlocks | Observatory and the **Sky Dial** (AS 12); Market and the traveling merchant (AS 13); **terrain elevation editing** (AS 14; 5 discrete levels: -1 water, 0, 1, 2, 3); Laboratory (AS 14); building L3s; silhouette of the second milestone project (KT2, 14th parcel) |
| What the player does | Turns surplus materials into Coins (Sikke) at the Market; gets a recipe from the merchant; makes a hill or a pond; places a ramp; upgrades buildings to L3; turns the Sky Dial; reaches 12 parcels |
| Textless teaching: Market | Two scale pans on the stall: a material render on one side, Coins on the other; quantity as 1–5 dots or a filling jar; the icon of a material approaching the Storehouse cap glows on the stall |
| Textless teaching: elevation | A new "shovel" tool; tapping a cell raises or lowers the ground by one step (up and down handles, growing and shrinking step icons); cliff and ramp edges form automatically; if flat ground is needed under a building footprint, a "flatten" suggestion (a step flattening) bounces |
| Textless teaching: Sky Dial | A large dial on the Observatory roof; the ghost finger turns it; the sky rotates instantly |
| Textless teaching: milestone | The project picture (broken bridge) in the milestone parcel's silhouette; required items shown as pictures; with each delivered item, one plank of the bridge snaps into place |
| "Wow!" | 18 (Sky Dial); milestone repair ceremony (not a new moment; a short presentation of moments 4 and 5) |
| End-of-block hook | A half-finished pond or hill; 1–2 items missing from the milestone project |

#### 3.3.5 O5 — Other islands (AS 14 -> 15)

Plan G5 "friend visits, reactions" is not in 1.0. The block builds the same feeling ("what have others made, what will I show") with offline tools.

| Heading | 1.0 | 1.5+ |
|---|---|---|
| Unlocks | All sample islands (6); **Blueprint code export** (parent gate; AS 14) | Friend codes and side-by-side QR pairing; read-only visits; 8 stickers |
| What the player does | Tours the sample islands, takes photos, leaves Inspiration pins, saves a marked Blueprint; shares the code of their own Blueprint together with a parent | Tours a friend's island; leaves stickers; finds stickers on their own island |
| Textless teaching: sample islands | In the World tab the islands sit on a shelf as tiny dioramas; tapping one plays a cloud transition; in visit mode only camera, photo, Inspiration pin and home buttons | Same shelf; friends' islands with their emblems |
| Textless teaching: Blueprint code | A "send" icon on the Blueprint (Blueprint + outgoing arc); tapping it opens the parent gate. Import is also behind the gate (plan §5.4); after the gate, import by typing the code or from a file (QR is only displayed; no QR scanning and no camera permission in 1.0), missing recipes are listed as pictures | — |
| "Wow!" | 16 (building someone else's Blueprint) | 15 (stickers) |
| End-of-block hook | A pinned Inspiration card; a sample island Blueprint saved but not built | New things on the friend's island |

#### 3.3.6 O6 — Specialization, theme zone label (AS 15 -> 16)

| Heading | Content |
|---|---|
| Unlocks | **Zone labeling and naming** (AS 16; docs/08); first **L4 specialization** (House L4, AS 15); Music Studio and the rhythm mini-game (AS 15); Sports Field (AS 16); tier III research (`docs/65`) |
| What the player does | Labels an area as a zone by painting it, gives it an emblem or name; hears the zone's music layer change; chooses one of two specializations for a building |
| Textless teaching: zone | A new "flag" tool; dragging a finger over cells fills the area with a semi-transparent color; on release the emblem picker opens; entering the zone crossfades the music layer (the teaching itself is the sound) |
| Textless teaching: specialization | Two ghost silhouettes rotate side by side; under each, renders of the recipes and parts it would unlock; above the unselected one, a "can be changed later" pictogram (two-way arrows) |
| "Wow!" | 17 (specialization choice) |
| End-of-block hook | A labeled but sparse zone (half-finished project candidate); an intriguing silhouette of the other specialization |

#### 3.3.7 O7 — Weekly creative theme, Notebook Creations page (AS 16 -> 17)

Plan G7 in 1.0 is the embedded, submission-free **weekly creative theme** (submission-based challenge in 1.6). The Island Diary is in 1.1 (`docs/54` IL10, `docs/57` item 4); its 1.0 counterpart is the Notebook's Creations page and photo album.

| Heading | 1.0 | 1.1 / 1.6 |
|---|---|---|
| Unlocks | Square and the theme board (AS 17); a side-by-side "first Creation / latest Creation" view on the Notebook's Creations page | 1.1: the **Island Diary** section appears in the Notebook (AS 17). 1.6: submission-based weekly challenge; discovery shelves |
| What the player does | Chooses the featured theme on the board (or an older theme from the shelf); builds a Creation or a zone; takes the theme photo quest; sees their first Creation and today's side by side in the Notebook | 1.1: sees the first day and today side by side in the Diary. 1.6: submits a photo of their work; browses the shelves; leaves reactions |
| Textless teaching: theme | A card with two pictograms on the board (e.g. cup + roof); tapping the card pins it; in the photo quest, the shutter fires when the requested tagged object enters the frame | — |
| Textless teaching: Diary (1.1) | — | A new tab in the Notebook (not a calendar; an icon of stacked photos); when opened, the frames appear as a strip; the slider in the middle is shown with the ghost finger |
| "Wow!" | — (side-by-side view on the Creations page) | 1.1: 20 (side by side in the Diary) |
| End-of-block hook | Untried themes on the theme shelf; discovery markers visible beyond the 14th parcel; the first L5 silhouette | Next week's theme |

### 3.4 Unlock schedule by AS (summary)

Only the unlocks this flow requires; building AS requirements are owned by `docs/10`, levels by `docs/11`, the research tree by `docs/65`.

| AS | Unlocks |
|---|---|
| 1 | House, Garden, wardrobe |
| 3 | Workshop, crafting, Notebook |
| 4 | Storehouse, Creation Editor (Easy Build), parcel unlocking |
| 5 | Café, visitors, photo mode |
| 6 | Library, research (tier I), 3 suggestions |
| 7 | Grove and Quarry |
| 8 | World tab (sample islands, Blueprint code import, weekly theme) |
| 9 | Pier, terrain painting, Library L2 (tier II; first Master tool, `docs/65`) |
| 10 | Master's Hut, Blueprint shelf (Workshop L3), Free Build introduction |
| 11 | Animal Corner |
| 12 | Observatory and Sky Dial |
| 13 | Market, Library L3 (tier III) |
| 14 | Terrain elevation editing, Laboratory, Blueprint code export |
| 15 | Music Studio, first L4 specialization (House) |
| 16 | Sports Field, zone labeling |
| 17 | Square and theme board (Island Diary section in 1.1, at the same AS) |

This flow unlocks all 16 buildings of 1.0 (the list finalized at G0, `docs/10` §3.2) by AS 17. The Tailor and the Museum are 1.1 buildings; they are not in this flow.

### 3.5 Calendar mapping (by profile)

Which calendar day a block falls on depends on the player's pace. None of this is a rule.

| Profile | Daily play | O1 ends | O3 ends (AS 11) | O4 ends (AS 14) | O7 ends (AS 17) |
|---|---|---|---|---|---|
| Active (plan curve; `docs/24` §3.4) | Day 1: 4 hours, then 3 x 30 min | Day 1 | Day 1 | Day 5 (day 3 AS 13) | Day 16 (day 7 AS 15, end of O5) |
| Casual (2 x 10 min) | 20 min | Day 3 | Day 12 | Day 30 | Day 78 |
| Intensive (3 hours a day) | 3 hours | Day 1 | Day 2 | Day 4 | Day 9 |
| Age 4–7 (10 min x 1–2) | 10–20 min | Days 5–8 | 20+ days | 40+ days | 100+ days |

Note: the plan §3.2 curve is defined by the "active" profile (~3 x 30 min/day) and **cumulative play time**; under the lifetime progression decision, 1 day is AS 11, 3 days AS 13, 7 days AS 15 (previously 14 and 17). This document follows the `docs/24` §3.4 reference curve; the AS boundaries and contents of the blocks have not changed, only the calendar mapping has stretched.

### 3.6 Players who take a break

| Case | What happens |
|---|---|
| Did not log in for 3 days | Nothing is lost; the island, inventory, friendship paths and drafts stay exactly as they were |
| Did not log in for 30 days | Same. If the season changed, the season transition is staged; the missed season set is in the Memento Shop |
| Stopped in the middle of a block | On return, the single quest bubble shows the half-finished project (`docs/07` §3.7) |
| Never used a system (e.g. terrain painting) | The system stays unlocked; the introduction hint is repeated once more at the next AS celebration; then it goes quiet |
| The week changed | The featured theme changes; the old one is on the theme shelf |
| Device date was set back | Suggestions and the merchant do not refresh; no other effect |

### 3.7 End-of-block natural pause

A short pause plays on every AS increase and every project completion (`docs/06` §3.11). At block ends, additionally:

| Item | Content |
|---|---|
| Island Diary frame (1.1) | Automatic frame from the overview angle (without showing the player) |
| Next goal | The entry silhouette of the next block (e.g. the Animal Corner box) |
| Not included | "Come back tomorrow" calls, countdowns, login reward promises, offers |

### 3.8 Safeguards for non-reading players

| System | Textless safeguard |
|---|---|
| Research | Icons that come alive at branch tips; cost as a jar picture |
| Terrain | Texture renders; step icons |
| Friendship path | Pictured strip with 5 slots |
| Blueprint | Thumbnail + emblem |
| Market | Two-pan scale picture; dots and jar |
| Sample islands | Diorama shelf |
| Specialization | Two ghost silhouettes + recipe renders |
| Zone | Painting + emblem + music change |
| Theme | Card with two pictograms |
| Diary (1.1) | Photo strip + slider |
| Blueprint code, export | Behind the parent gate (deliberately text-based) |

## 4. Data

The block number is not stored; it is derived from AS. The unlock schedule is content data (schema `docs/47`):

```json
{
  "id": "progression.unlock.schedule_01",
  "ver": 1,
  "entries": [
    { "as": 8, "unlock": "ui.tab.world", "intro": "intro.world_tab_01" },
    { "as": 9, "unlock": "bld.nature.pier_01", "intro": "intro.pier_01" },
    { "as": 9, "unlock": "tool.terrain.paint_01", "intro": "intro.terrain_paint_01" },
    { "as": 14, "unlock": "tool.terrain.height_01", "intro": "intro.terrain_height_01" },
    { "as": 17, "unlock": "bld.community.square_01", "intro": "intro.weekly_theme_01" }
  ],
  "journeyBlocks": [
    { "id": "O1", "asFrom": 1, "asTo": 7 },
    { "id": "O2", "asFrom": 7, "asTo": 10 },
    { "id": "O3", "asFrom": 10, "asTo": 11 },
    { "id": "O4", "asFrom": 11, "asTo": 14 },
    { "id": "O5", "asFrom": 14, "asTo": 15 },
    { "id": "O6", "asFrom": 15, "asTo": 16 },
    { "id": "O7", "asFrom": 16, "asTo": 17 }
  ]
}
```

System introduction (same `TutorialStep` schema; `docs/61` §4):

```json
{
  "id": "intro.terrain_height_01",
  "startWhen": { "type": "as", "gte": 14 },
  "doneWhen": { "type": "command_count", "command": "terrain_set_height", "gte": 1 },
  "reveals": ["tool.terrain.height"],
  "hints": [
    { "afterIdleSec": 0, "kind": "icon_self_demo", "target": "tool.terrain.height" },
    { "afterIdleSec": 6, "kind": "ghost_finger", "gesture": "tap", "target": "terrain_cell_near_character" }
  ],
  "remindOnceAtNextAsUp": true,
  "skippable": true
}
```

Player state:

```json
{
  "intros": {
    "intro.world_tab_01": "done",
    "intro.terrain_paint_01": "skipped",
    "intro.terrain_height_01": "active"
  },
  "friendship": { "pet.cat.tabby_01": { "progress": 3, "of": 5 } },
  "lastSeenMaxDate": "2026-10-04"
}
```

`friendship.progress` only increases; no date or consecutive-day information is kept.

## 5. Failure modes

| Case | Cause | Prevention | Detection | Recovery |
|---|---|---|---|---|
| O1–O4 consumed in one session | No timers | Effort and threshold brakes; at most 3 new systems per block | Simulator "early consumption" alarm | Threshold and cost tuning |
| Grind wall in the middle of a block | CP rate drops | Multiple CP sources | Gap between unlocks > 15 min | CP value and pool tuning |
| Many systems unlock at once | An AS increase skips two thresholds | Introduction queue; >= 5 min between introductions | UI test | Extra introductions are queued |
| The friendship path is taken as "consecutive" | Ambiguous picture | Slots never empty; the counter is a total | T-A and T-B observation | Slot animation is strengthened |
| No material for special parts when rebuilding a Blueprint | Storehouse empty | Missing items shown as pictures; "where to find it" | Insufficient resources result | Camera goes to the source; the Blueprint waits as a draft |
| Elevation editing breaks the ground under a building | A building footprint needs flat ground | Validator: cells under a building cannot be changed; "flatten" suggestion | Invalid command | One-tap fix |
| Elevation cuts an NPC path | Neighbor difference > 1 | WARNING state; ramp suggestion | Pathfinding dirty region | Suggest a ramp |
| Accidentally selling everything at the Market | Child's tap | Sales in steps of 1–5; undo; bulk sale asks for confirmation | — | Undo |
| A sample island opens with missing content | Version difference | Validation at build time | CI | Remap |
| Regret over a specialization choice | Assumed to be irreversible | "Can be changed later" pictogram; change for Coins | Playtest | — |
| Zone labels create performance pressure | The player fills them for a badge | No zone bonus; badges only ask for variety (`docs/63`) | — | — |
| The weekly theme is taken as "missed" | The week changed | Theme shelf | Playtest | — |
| The Diary looks empty (1.1) | The player always skipped the "Wow!" moments | A frame is taken even on a skipped moment; automatic end-of-block frames | Frame count < 6 | The Diary section still opens; missing frames are not generated from the current island image (honesty) |
| The World tab feels empty | Online expectation | Sample islands + theme + Blueprint code | T-D exit question | The number of sample islands is increased |
| The child gets stuck at the Blueprint code gate | Text-based gate | The card and Blueprint are already stored on the device | — | With a parent |
| The unlock schedule changes in the move to 1.5 | Online systems are added | Online features are tied to parental consent, not to AS | — | — |

## 6. Tests and acceptance criteria

- **Simulator:** the active profile finishes O5 (AS 15) in 13 hours (day 7) +-15% and O7 (AS 17) in ~26 hours +-20% of cumulative play; the casual profile produces no "48 hours without progress" alarm in any block.
- **No calendar:** no reward field tied to consecutive days, streaks or the last login date in saves or content (schema scan). `friendship.progress` only increases (property-based test).
- **Absence:** a bot that skips 30 days in the middle of O3 continues from the same state on return; friendship paths, drafts and the Blueprint shelf are byte-identical.
- **Unlock schedule:** for every row in §3.4, the bot verifies that the system is unlocked at the stated AS and locked one AS below.
- **Introduction pattern:** for every `intro.*`, the hint ladder, skipping and the "stays silently unlocked if never tapped" scenario.
- **New systems per block:** the number of systems introduced in each block is <= 3 (counted automatically from the schedule data; for O2, the ones that come with research are counted separately because they depend on player choice).
- **Textless:** the first use of the O2–O7 systems is completed by the bot and the T-B test with the `empty` language pack (except those behind the parent gate).
- **Half-finished project:** at the end of every block, the bot's state contains at least 1 half-finished project candidate (`docs/07` §3.3.2).
- **Offline:** 0 network calls throughout O1–O7 (airplane mode test).
- **Playtest (beta):** >= 60% of players return for the 3rd session; >= 80% of those who return head toward a task within 30 s of launch.

## 7. Dependencies

| Depends on | Reason |
|---|---|
| `docs/61` | O1 and the hint ladder |
| `docs/06`, `docs/07` | Loops, half-finished projects, return flow |
| `docs/09`, `docs/10`, `docs/11` | Parcels, building AS requirements, upgrades and specialization |
| `docs/14` | Editor tiers, Blueprints |
| `docs/17` | Terrain painting and elevation |
| `docs/21` | Friendship paths |
| `docs/24` | Market, simulator profiles |
| `docs/26` | Notebook, discovery pages |
| `docs/28` | Weekly theme, seasons |
| `docs/29`, `docs/30` | Sample islands, Blueprint codes; 1.5+ friends and visits |
| `docs/63` | Island Diary, zone badges |
| `docs/02` | "Wow!" moments |
| `docs/10`, `docs/65` | 1.0 building list; research tree |

## 8. New constants (proposed)

AS requirements are to be verified against `docs/10`, `docs/11`, `docs/14`; durations with the economy simulator.

| Name | Value | Description |
|---|---|---|
| Session blocks | O1–O7; AS boundaries 7, 10, 11, 14, 15, 16, 17 | Derived from plan G1–G7 and the §3.2 curve |
| Cumulative time targets | 1, 3, 4, 10, 13, 19, 26 hours | Block ends (`docs/24` §3.4; lifetime curve) |
| Plan curve interpretation | "active" profile, cumulative time; "1 day" = 4 hours (AS 11), "3 days" = 7 hours (AS 13), "7 days" = 13 hours (AS 15) | `docs/24` §3.4 |
| End-of-block parcel counts | 6, 8, 9, 12, 12, 13, 14 | Plan: 1 hour 6, 1 day 9, 7 days 12 (`docs/09` §3.4) |
| `journey.new_systems_per_block_max` | 3 | Introduction density |
| `intro.min_gap_play_min` | 5 | Play time between two system introductions |
| `intro.remind_once` | A single reminder at the next AS celebration | For an unused system |
| Unlock AS values | §3.4 table | Building AS values `docs/10`, levels `docs/11`; the rest are proposals |
| `journal.visible_as` | 17 | 1.1 (IL10): the level at which the Diary section appears in the Notebook |
| Friendship path example | Cat: 5 fish in total | Plan example; other paths in `docs/21` |
| 1.0 building set | 16 buildings (§3.4) | Closed at G0: `docs/10` §3.2 list |
| Import gate | Blueprint code import is behind the parent gate | From plan §5.4 "export/import"; read together with §5.3 "Blueprint code import/export in the World tab" |
| `lastSeenMaxDate` | Furthest device date seen | Protection against setting the date back |
| Beta criterion | Return to the 3rd session >= 60%; >= 80% of returners head toward a task within 30 s | Tracking criterion |
