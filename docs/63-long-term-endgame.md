# 63 — Long Term and Endgame

> Scope: 1.0 (Island Level (AS) cap 25): conditional discoveries, theme zone badges, weekly creative theme, embedded seasonal event and Keepsake Shop, Free Workshop, Inspiration cards, Blueprint code. 1.1-1.4: AS 26-40 (cap 1.1: 28, 1.2: 32, 1.3: 36, 1.4: 40; plan §3.14; 1.3 ~year 1, 1.4 ~month 18, all offline), Island Diary (1.1, IL10), season archive, Diary clip; Island Notebook milestones after AS 40 and the "Ada Ustası" ("Island Master") title (1.4). 1.5+: friend visits. 1.6: submission-based challenges, Blueprint publishing and followers. 2.0: second island and biomes, Master Works (G0 decision; §2 version note).

## 1. Purpose and principles

This document answers one question: **"What happens when the player has unlocked almost everything?"**

The answer is not making numbers bigger. The endgame is the player turning, with the tools in hand, toward big projects **of their own choosing**, rare moments and the island's memory.

Principles:

- **No prestige and no resets.** The player's world is never wiped, and "start over" is never rewarded (Pillar 1).
- **No infinite counters.** After AS 40 there are no levels, "infinite tiers" or growing multipliers.
- **Endgame content is creativity.** The biggest endgame system (Master Works) is not ready-made content but a monument the player designs.
- **Rarity = conditions, not probability.** Rare discoveries are not low-chance random drops but the meeting of specific, visible conditions. No gambling.
- **Nothing is missable.** Seasonal content goes into the archive and the Keepsake Shop.
- **No timers (K15).** Multi-stage projects progress through effort, not waiting.
- **No power.** Endgame rewards are cosmetics, memories and possibilities.

## 2. Decisions

| Decision | Effect on the endgame |
|---|---|
| plan §3.14 | Master Works, season archive, collection rarities (night, weather, season conditioned), second island and biomes, weekly challenge, Blueprint publishing and followers, theme zone badges, Island Diary. No prestige and no resets |
| plan §4.8 | Master Work size box 16x16x20 cells (normal Creation 8x8x12) |
| K3 | AS 1-40 single axis |
| plan §10.2, §3.1, §3.14 | AS cap 1.0: 25, 1.1: 28, 1.2: 32, 1.3: 36, 1.4: 40; parcel cap 22 / 26 / 30 / 33 / 36. CP accumulates past the cap and is applied retroactively when the cap rises. No levels after AS 40; CP flows into Island Notebook milestones (cosmetic titles and badges); AS 40 = "Ada Ustası". 2.0: second island, Master Works, 96x96 |
| plan §3.2 | Lifetime progression: AS 40 in ~2 years for an active player, ~4-5 years for a casual player; in the late game CP comes only from new things (novelty multiplier, `docs/24` §3.2) |
| K15, K16 | No timers; conditional discoveries do not depend on real-world time and are reachable via the Sky Dial |
| K20 | Basic parts are free in Master Works too |
| K6, plan §4.9 | Baking; nested modules are instanced |
| plan §3.11 | Missed event items return the next year and in the Keepsake Shop |
| plan §3.10 | Achievements focus on creativity and discovery; the highest counter threshold is <= 30 days of casual play |
| plan §3.1 | No zone bonus |
| K10 | Blueprint publishing and challenges in 1.6; no rankings |

**Master Works version note.** Closed at G0: Master Works are **2.0** (plan §3.2, §3.14, §4.11, §10.2 now agree; consistent with `docs/54`, `docs/55`, `docs/59` YR25). This document defines the system independently of version; there is no staged "first Master Work" release in 1.2 (though one could be opened with a new ADR; `docs/01` §5.2 row 4).

## 3. Rules and flows

### 3.1 When the endgame begins

| Version | AS cap | Reaching the cap on the active profile (target) | State at that point |
|---|---|---|---|
| 1.0 | 25 | Around day 90 (plan §3.2) | 22 parcels (1.0 cap); all 16 buildings can reach L5; most of the 1.0 nodes of the research tree are unlocked (`docs/65`); CP accumulates past the cap and is applied retroactively in 1.1 |
| 1.1 | 28 | Around month 5-6 (plan §3.2: AS 28-29 at 6 months) | 26 parcels; 4 new buildings (Tailor, Harbor, Museum, Art Studio), Island Diary, Discovery Balloon, living work; first L6s |
| 1.2 | 32 | Around month 10 (`docs/24` §3.4) | 30 parcels; 300 parts, all 24 buildings; first L7s |
| 1.3 | 36 | Around month 16 (plan §3.2: AS 33-34 at 1 year) | 33 parcels; new collection books, second seasonal cycle; all 1.0 buildings at L5, most at L6 |
| 1.4 | 40 | Around year 2 (plan §3.2); year 4-5 on the casual profile | 36 parcels; all buildings at L7; ~75% or more of the collections; the "Ada Ustası" title; after that, §3.9 |
| 2.0 | 40 (does not rise, K3) | — | Second island, Master Works, season archive |

The endgame is not a single moment: as the AS cap approaches, AS-driven unlocks in the UNLOCK phase become sparse and the meta loop (`docs/07`) gains weight. The systems below fill that gap.

| System | What it offers | Need it serves | Version |
|---|---|---|---|
| Master Works | A multi-stage monument you design yourself | Mastery, ownership, a big project | 2.0 |
| Conditional discoveries | Rarities conditioned on night, weather, season | Discovery, collection | 1.0 |
| Island Diary | A photo archive of the island over time | Attachment, memories | 1.1 (IL10; clip included) |
| Theme zone badges | Zones gaining an identity | Decor, expression | 1.0 |
| Weekly creative theme | A weekly idea | Surprise, creativity | 1.0 |
| Season archive and Keepsake Shop | Content from past seasons | Collection, nothing lost | 1.0 (shop), 1.1+ (archive) |
| Free Workshop and Inspiration cards | Free, endless experimentation | Creativity | 1.0 |
| Blueprint code -> Blueprint publishing | Giving your work to someone else | Showing off | 1.0 (code), 1.6 (publishing) |
| Submission-based challenges, discovery shelves | Other people's works | Social discovery | 1.6 |
| Second island and biomes | A new blank canvas | A fresh-start feeling (without a reset) | 2.0 |

### 3.2 Master Works

#### 3.2.1 Definition

**Master Work:** a monument-scale Creation designed by the player, growing through five stages and unveiled with a ceremony when completed.

| Property | Normal Creation | Master Work |
|---|---|---|
| Size box | 8x8x12 cells | 16x16x20 cells |
| Part budget | 150 (1.0), 300 (1.2) | Grows with the stage: 120 -> 600 (§8) |
| Moving parts (Animate) | 8 | 16 |
| Build location | Isolated scene in the Workshop | On the island, in place (Master Site) + isolated scene option |
| Stages | One | 5 |
| Completion | "Finish" + plaque | Unveiling ceremony + large plaque + a double page in the Notebook |
| Function | Interaction points | Interaction points + Master Core function + gathering point |
| Materials | Basic parts free; special parts cost materials | Same + stage contributions (effort delivered to the Master) |

The game does not say what to build. Tower, bridge, ship, palace, giant treehouse, carousel: the form is entirely the player's. Optional "Master cards" (illustrated Inspiration cards) offer ideas; following them is not required, and nothing is scored.

#### 3.2.2 Unlocking

| Condition | Value |
|---|---|
| AS | First Master Work: AS 25. Subsequent ones (on the AS 40 axis): 28, 31, 34, 37, 40 (§8) |
| Building | Master's Hut L5 |
| Space | At least 6x6 cells of empty, flat ground on the island (or ground that can be flattened with the "flatten" suggestion) |
| Concurrency | 1 active site at a time |
| Requirement | None. A Master Work is never required for any AS, building or collection requirement |

Introduction (text-free): the master of the Master's Hut unrolls a large scroll at the door; on it is an empty pedestal and, instead of a question, an **empty five-step silhouette**. When the player taps it, the Master Site tool opens.

#### 3.2.3 Master Site (construction site)

| Rule | Value |
|---|---|
| Marking | The player drags a rectangle on the ground: at least 6x6, at most 16x16 cells |
| State | The marked cells become RESERVED; a low construction fence goes around them with flagged stakes at the corners (visual only; fixed Detail Points cost) |
| Ground | The area must be a single height level; if not, "flatten" is one tap |
| Moving | The site moves with the work inside it in a single command (if the target area is valid) |
| Resizing | Free, as long as it is not smaller than the work's bounding box |
| Cancel | The site is removed; the work goes to the Workshop shelf as a draft; no contribution is lost (§3.2.11) |
| Editing | Tapping the area brings the camera down to the site and opens the editor **in place**: the island stays visible in the background (other chunks at LOD1) |

#### 3.2.4 Stages

| Stage | Name | Part budget (cumulative) | Height limit (cells) | Monument part family unlocked | End-of-stage presentation |
|---|---|---|---|---|---|
| 1 | Foundation | 120 | 4 | Large pedestal, wide step, foundation stone | The foundation stone settles into place; the master strikes with a hammer |
| 2 | Frame | 240 | 8 | Large column, large arch, beam, tall pole | Scaffolding appears; residents come to look |
| 3 | Body | 360 | 12 | Large wall panel, dome segment, large window, stained-glass panel | Scaffolding comes halfway down; the first light comes on |
| 4 | Crown | 480 | 16 | Spire, dome top, tower cap, flagpole, wheel and bell (Animate 16) | Scaffolding comes off; a cover is draped over |
| 5 | Unveiling | 600 | 20 | Ornament set: ribbon, string of lanterns, large plaque, **Master Core** socket | Unveiling ceremony (§3.2.9) |

Rules:

- Stages add **budget and variety**; they never forbid any part, tool or form (K20). Every basic part can be used in stage 1 too; only the total part count and height are limited.
- Stage limits are for technical and presentation purposes: the work stands **baked and visible on the island at every stage**; the player lives with their half-built monument.
- The player does not have to fill a stage's budget. Condition for passing a stage: the stage contribution has been delivered (§3.2.6) **and** the player has tapped the "next stage" icon. A work can reach stage 5 with just 10 parts.
- In the Free Workshop a Master Work draft can be tried for free with the **full budget** (600 parts, 20 cells); moving it to the island is staged. An adult player can design everything in advance and "build" it stage by stage.
- Parts placed in an earlier stage can always be edited.

#### 3.2.5 Master Core

Every Master Work gets a **core**: a single special part that is the heart of the work. The core gives the finished work a "living function". The functions are ambience and cosmetic; they grant no power, production or bonuses.

| Core | Domain | Appearance | Living function |
|---|---|---|---|
| Hearth | Home | Large hearth with a warm light | Warm light halo at night; residents gather around it in the evening |
| Sprout | Nature | Giant glowing sapling | Leaf color follows the season; attracts butterflies and birds |
| Globe | Knowledge | Rotating celestial globe | Shows the current time of day; the Sky Dial preset can also be chosen by tapping the work |
| Bell | Art | Large bell or organ pipe | A short melody when the time of day changes; a special layer in the island music (chosen in the Music Studio) |
| Torch | Movement | Flameless glowing torch or wind vane | Turns with the wind; residents play sports and games around it |
| Fountain | Community | Fountain spraying water | Water sound ambience; a meeting point for visitors; pets drink water |

Rules: each core can be used once per player (6 cores = at most 6 Master Works); the core attaches via a socket anywhere on the work; its color and scale class are LIMITED (0.75-1.5); the core is attached in stage 5 but chosen in stage 1 (the master keeps the chosen core waiting in a chest at the edge of the site: a visible goal).

#### 3.2.6 Stage contributions (effort)

To pass a stage, a **contribution** is delivered to the Master. A contribution is not a wait: if the materials are ready, delivery is instant.

| Stage | Coins | Materials (proposal) | Memento item (optional) |
|---|---|---|---|
| 1 Foundation | 2,000 | Stone 40, brick 20 | 1 Notebook item to bury in the foundation |
| 2 Frame | 3,000 | Wood 40, metal 20 | — |
| 3 Body | 4,500 | Brick 40, glass 20 | — |
| 4 Crown | 6,750 | Alloy 20, fabric 20, crystal 10 | — |
| 5 Unveiling | 10,000 | Paint 20, fabric 30 | Emblem to stamp on the plaque |

Rules:

- Contribution items are laid out as pictures; items in hand are filled and shiny, missing ones are faded outlines; tapping a missing one moves the camera to its source.
- A contribution can be delivered **piece by piece**; every delivered item changes something visible on the site (a pile of stones, a scaffold pole).
- **Memento item:** the player picks an item from their Notebook (the thumbnail of their first Creation, their first fish, a photo). The item is **not consumed**; it is placed in the foundation as a small capsule and appears behind the plaque during the unveiling ceremony. It is optional.
- Contributions are the endgame **sink** for Coins and processed materials (inflation prevention).
- If a Master Work is removed or cancelled, the delivered contributions are **not refunded but not lost either**: stage progress belongs to the player and stays valid for a work rebuilt with the same core (§3.2.11).

#### 3.2.7 State machine

```
LOCKED
  -> AS and Master's Hut conditions met
AVAILABLE
  -> the player picks a core and marks the Master Site
SITE_PLACED (stage 1 active)
  -> the player builds (BUILDING_n); the work is baked on every "save and exit"
BUILDING_n
  -> stage contribution complete               -> STAGE_READY_n
  -> site cancelled                            -> SHELVED (draft on the shelf; progress kept)
STAGE_READY_n
  -> the player taps "next stage"              -> stage presentation (2-4 s, skippable) -> BUILDING_n+1
  -> if n = 5                                  -> CEREMONY
CEREMONY
  -> the ceremony plays or is skipped          -> COMPLETE
COMPLETE
  -> the player wants to edit                  -> EDITING (work open; completion and rewards kept)
EDITING
  -> save                                      -> COMPLETE
SHELVED
  -> place again                               -> BUILDING_n (from the same stage)
```

Invariants: the stage number never goes back; there is no transition from `COMPLETE` back to `LOCKED`; ceremony rewards are granted once per ID; if the work is deleted it goes to the Recycle Bin and asks for confirmation.

#### 3.2.8 Baking and performance

| Rule | Value |
|---|---|
| Bake unit | The work is baked split into 4x4-cell columns (at most 16 sections); only a changed section is re-baked |
| Draw calls | A completed work: <= 8 at close range, <= 2 at mid range, part of the chunk representation at far range |
| LOD | LOD0, LOD1 and a shadow proxy; a single simplified mesh in the overview |
| Modules | Nested modules are instanced; the 600-part limit counts parts with module **instances expanded** |
| Moving parts | At most 16; kept separate in baking |
| Detail Points | Fixed cap per work (§8); deducted from the island budget |
| Night lighting | At most 6 light-emitting parts per work count as real lights; the rest are just glowing surfaces |
| Memory | Baking runs in a worker; on the min device, if the memory cap is not exceeded during baking it proceeds, otherwise it bakes section by section sequentially |
| In-place editing | Surrounding chunks drop to LOD1; NPC simulation only in neighboring chunks |

All values are validated with Phase 1 spike measurements and the `docs/37` budget tests; if they do not hold on the min device, the part budget is reduced to 480 (§8).

#### 3.2.9 Unveiling ceremony ("Wow!" 21)

**Trigger:** stage 5 contribution complete + core attached + the player taps the "unveil" icon (ribbon and scissors geometry). The ceremony starts when the player chooses; it never starts on its own.

**Preparation (player-controlled):** if the Sky Dial is unlocked, the player can choose the time of day for the ceremony. Since stage 4 the work has been covered by a large fabric sheet (the sheet is generated procedurally from the work's bounding box).

| Time (s) | Visuals | Sound | Haptics |
|---|---|---|---|
| 0.0 | The site fence folds inward and disappears; the camera frames the work and the square | Music drops to a single drum beat; wind | Single medium |
| 0.8 | Residents and pets arrive from four directions and form a semicircle (at most 8 animated; the rest static) | Crowd murmur rises | — |
| 2.0 | The character holds the cover's rope; the rope tightens | Rope tightening; murmur falls silent | Rising |
| 3.0 | **Input released.** The cover is pulled; the fabric ripples and falls; the work is revealed | Fabric "whoosh"; all music layers come in at once (the fullest the island has sounded so far) | Single strong |
| 4.0 | The core comes alive: the hearth lights, the bell rings, the fountain sprays, the globe spins | Core-specific sound (bell, water, flame hum) | Core-specific pattern |
| 5.0 | Paper confetti (within the particle budget); residents jump and clap; pets run | Applause, a chorus of happy murmurs | Light sequence |
| 6.0-11.0 | The camera makes one full orbit around the work; if the player taps, they take control | The music plays the main theme in full | — |
| 11.0 | The large plaque drops and is fixed with four strikes; the emblem is stamped; the memento capsule glows briefly behind the plaque | Four hammer strikes, stamp, final chord | Four sharp + strong |
| 12.0 | An Island Diary frame is captured; a double page opens and closes in the Notebook | Shutter; page | — |

Rules:

- Input is blocked for 3 s; after that it can be skipped or watched freely (`docs/02` §3.5).
- Reduced motion: no orbit; crossfades between three fixed angles.
- After the ceremony, photo mode is **offered** to the player directly (the button pulses once); external sharing is still behind the parent gate and unrewarded.
- The ceremony can be rewatched as many times as desired from the double page in the Notebook (the full presentation, not the short one).
- If the app closes during the ceremony, the work counts as `COMPLETE` and the rewards have been granted; the ceremony is marked as watchable from the Notebook on the next launch (it does not replay on its own).

#### 3.2.10 Functions and rewards of a completed work

| Topic | Content |
|---|---|
| Living work | At most 8 interaction points (sit, look, use); a gathering point for residents and visitors; core function |
| Sound | Core ambience when approaching the work; the player can assign a zone music layer if they like |
| CP | Permanent CP per stage and on completion (§8) |
| Notebook | Double page: the work's render, Diary frames of the 5 stages, memento capsule, ceremony |
| Badge | A "Master" badge on the character card (with the core icon); separate for each core |
| Cosmetic | 1 core-specific clothing item and 1 emote (e.g. Bell: a bell-ringing emote) |
| Resident story | The closing scene of the master's story |
| Blueprint | The work is saved as a "Master Blueprint" (§3.2.11) |

Rewards include no power, production increase, capacity or currency multiplier.

#### 3.2.11 Leaving unfinished, cancelling, Blueprints

| Case | Rule |
|---|---|
| Leaving unfinished | No penalty. The site and the work stay on the island. It becomes an unfinished-project candidate for `docs/07`; if untouched for 30 played days it drops from the bubble but stays on the island |
| Cancelling the site | The work becomes `SHELVED`: the draft goes to a separate "Master shelf" on the Workshop shelf; stage progress and core choice are kept |
| Rebuilding the work from scratch | The player can delete every part and build from zero on the same site; stage progress is kept (contributions are not asked for again) |
| Changing the core | On an unfinished work it can be changed for Coins; on a completed work it cannot (badge identity) |
| Master Blueprint | The format is the same as a normal Blueprint; size is about 10-16 KB at 600 parts. It does not fit in a single QR: shared as a file or a multi-frame QR (`docs/30`) |
| Building someone else's Master Blueprint | The recipient must have Master Works unlocked and the corresponding core unused; stage contributions are still required; missing recipes are listed with pictures |
| Copying | A completed Master Work **cannot be duplicated** on the island (every work is unique); a scaled-down "model" version (LIMITED scale, no interactions) can be built as a normal Creation |

### 3.3 Conditional discoveries (collection rarities)

**Definition:** discoveries that appear only when specific world conditions meet.

| Condition axis | Values | How the player reaches them |
|---|---|---|
| Time of day | Day, sunset, night, dawn | The cycle (40 min) or the Sky Dial |
| Weather | Clear, cloudy, rain, fog (snow in the winter theme) | Seeded change or a Sky Dial preset |
| Season | Event window | Device date; if missed, the next year. Not counted toward 100% |
| Place | Zone tag, ground type, water's edge, height level | The player's island layout |
| Proximity | Proximity to objects with specific tags (e.g. >= 5 plants, a lantern, a pond) | The player's placement |
| Action | The character standing, sitting, fishing there | The player |

Examples:

| Discovery | Condition |
|---|---|
| Fireflies | Night + >= 5 plants on the same parcel + character on the parcel |
| Rainbow | Transition from rain to clear + daytime + camera in the overview |
| Moon fish | Night + fishing at the Pier |
| Fog flower | Dawn + fog + grass at height 2 or 3 |
| Sea sparkle | Night + a lantern at the water's edge |
| Shooting star | Night + an observation activity at the Observatory |
| Rain frog | Rain + pond (water cells >= 4) |
| Sunset bird | Sunset + the character at the island's highest point |

Rules:

- **No randomness.** When the conditions are met, the discovery appears on the next simulation step; there is no "luck".
- **Hints are visible.** The Notebook holds each discovery's silhouette and condition pictograms (moon, drop, bush, lantern). No discovery is without a hint.
- **Assistance.** If the player has met all the conditions but has not gone to the relevant place 3 times, the character looks in that direction while idle.
- **No real-time requirement.** Every phase and weather condition can be selected with the Sky Dial (Observatory, AS 15).
- **Count (1.0):** 24 conditional discoveries (§8): 12 time-of-day, 8 weather, 4 seasonal. Seasonal discoveries are on a separate, optional page.
- **Reward:** discovery CP, a Notebook cell, a recipe or cosmetic for some. When a page is completed: CP + a few Pearls + a page-specific cosmetic.
- Sometimes the discovery is not an "object" but a **moment** (a rainbow); an automatic photo of that moment goes into the Notebook.

### 3.4 Season archive and Keepsake Shop

| Topic | Rule |
|---|---|
| Archive | Every past seasonal event's Notebook page, free set, music layer, photo frames and quest chain are kept in the archive |
| Access | After the event ends, the free set is available in the Keepsake Shop for Coins; paid packs stay permanently in the store at the same price |
| Replay | A past event's quest chain can be started from the archive "as a memory"; its rewards are the same; there is no time limit |
| Appearance | A past season's look can be applied per parcel as a theme (S; also used for the hemisphere difference) |
| Festival Pass (1.1-1.2, `docs/54` IL12; non-consumable) | Once purchased it never expires; old passes can be bought from the archive |
| 100% | Seasonal pages do not count toward the main Notebook completion percentage |
| 1.0 | Since there is a single embedded seasonal event, the archive becomes meaningful in 1.1; the Keepsake Shop mechanism is ready in 1.0 |

Details: `docs/28`.

### 3.5 Island Diary

**Definition:** a photo archive of the island over time. The carrier of the player's sense of attachment to their own effort.

#### 3.5.1 Frame sources

| Source | When | Is the player asked |
|---|---|---|
| First frame | On first launch, after the fog lifts | No |
| AS increase | At every AS | No |
| Parcel unlock | At every parcel | No |
| Flagged "Wow!" moments | Those marked "Diary frame: yes" in `docs/02` §3.7 | No |
| Big change | The number of placed objects has grown by 25% since the last automatic frame (at least 20 objects) | No |
| Project completion | Creation, milestone, Master Work stage | No |
| Manual | "Add to Diary" icon in photo mode | Initiated by the player |

#### 3.5.2 Capture and storage

| Rule | Value |
|---|---|
| Angle (automatic frames) | Overview camera, yaw 45 degrees, the whole island + 15%; the current time of day and weather |
| Resolution | 768x768, lossy compression, <= 90 KB per frame |
| Capture | Off-screen render; spread across the frame budget; the player does not notice |
| Cap | 240 frames (about 20 MB) |
| Thinning at the cap | Starting from the oldest period, every second **automatic** frame is dropped; the first frame, manual additions, flagged moments and project completions are kept |
| Label | Played-day number (`playDays`) and AS; in the text-free view, a growing island silhouette under the frame strip |
| Backup | Optionally included in the `.minik` export file; included in the OS backup |
| Disk pressure | Thinned **after** the thumbnail cache and only after asking the user; no silent deletion |

#### 3.5.3 Views

| View | What it does | Version |
|---|---|---|
| Strip | Frames in chronological order; tap to enlarge | 1.1 |
| Side by side | Two frames with a slider in the middle ("Wow!" 20) | 1.1 |
| Quick sequence | All frames as a 6 s time-lapse | 1.1 |
| "Then and now" card | Share card template (parent gate) | 1.1 |
| Clip | Export of the quick sequence as video | 1.1 (same infrastructure as the orbit clip, SN13) |
| Master Work page | Frames of the 5 stages side by side | 2.0 (Master Works) |

The Island Diary arrives with 1.1 (`docs/54` IL10); the Diary section appears in the Notebook at AS 17 (`docs/62`); frames accumulate from the moment 1.1 is installed, and no past frames are generated for 1.0 saves.

### 3.6 Theme zone badges

The player tags an area as a zone (AS 16). When the zone's contents reach a certain variety, the zone earns a **badge**. The badge is the zone's identity; it is not a bonus.

| Rule | Value |
|---|---|
| Badge condition | Within the zone, >= 12 **unique** object types from the same theme tag family and >= 3 different categories (ground, plant, structure or furniture, light, water) |
| Theme families | Data-defined tag sets: Japanese garden, beach, forest, science, sports, music, candy, space, pirate, medieval village, future city. New family = data (not code) |
| Original zone badge | A zone that fits no family but contains >= 20 unique object types or >= 3 of the player's own Creations gets an "original" badge with the player's own emblem. No theme is imposed |
| Reward | A badge sign that can be placed at the zone entrance (cosmetic); a zone page stamp in the Notebook; the zone's photo frame |
| Not included | CP, Coins, production, visitor bonus (plan: no zone bonus) |
| Losing it | Once earned, the badge is not revoked even if the zone changes |
| Count | 1 badge per family per player; unlimited original badges |
| Spam protection | Uniqueness requirement: copies of the same object do not count |

The badge condition is illustrated in the Notebook: a 12-slot ring around the family icon; every new type in the zone fills a slot.

### 3.7 Weekly theme, challenges, Blueprint publishing

| System | 1.0 | 1.6 |
|---|---|---|
| Weekly creative theme | 52 embedded themes; no submissions; theme shelf (`docs/07` §3.5.2) | Submission-based challenge: a photo is submitted; **no rankings**; discovery shelves (new, hot, cozy, funny, beautiful, unusual); the participation reward is the same for everyone; works that reach the showcase get only a badge |
| Blueprint | Offline Blueprint code (text, QR, file) | Blueprint publishing and followers; a published Blueprint is revalidated on the server |
| Master Work | — | The ceremony of a completed Master Work can be watched as a "memory" during a friend visit (evaluated together with 1.5+) |

Details: `docs/28`, `docs/29`, `docs/32`.

### 3.8 Second island and biomes (2.0 summary)

| Topic | Rule |
|---|---|
| Purpose | To give the joy of "starting over" **without a reset**: a new blank canvas, but all recipes, tools and Blueprints come with the player |
| Travel | Harbor and Discovery Balloon; world map |
| Biome | Data pack: ground, tree, water, sky set + biome-specific resources and discoveries |
| Progression | The second island has **no** separate AS (K3: single axis). CP is collected in a single pool |
| Shared | Inventory, recipes, research, Notebook, character, Blueprints |
| Separate | Parcels, terrain, layout, resident distribution, zone tags, Detail Points budget |
| Master Works | At most 3 completed Master Works per island (§8) |

Details: `docs/55`, `docs/08`.

### 3.9 Liveliness Points after the AS cap

| Rule | Description |
|---|---|
| Accumulation | CP keeps accumulating and being saved at the cap; sources keep showing CP particles |
| Display | The AS bar stays "full and shiny"; the Notebook shows total CP and the source breakdown. No fake "next level" bar is shown |
| When the cap rises | When a new version raises the cap, accumulated CP counts **in full**; the AS levels the player has earned are not lost |
| Presentation | Earned AS celebrations are queued and the player opens each one with their own tap; none plays on its own or is forced back to back |
| Meaning | For a player at the cap, CP is not a "goal" but a record of the island's liveliness; no endgame system requires CP |
| AS 40 ("Ada Ustası") | A player who reaches AS 40 receives the "Ada Ustası" ("Island Master") title (character card badge + Notebook page). There are no levels after AS 40 |
| Island Notebook milestones (1.4) | CP after AS 40 flows into a finite sequence of milestones in the Notebook (§8 `postcap.*`): each milestone grants only a cosmetic title or badge. Milestones appear as illustrated rings; a filling ring, not a counter. After the last milestone CP is only recorded |
| Novelty | In the late game CP comes only from new things (novelty multiplier, `docs/24` §3.2); milestones advance through new content, not grinding |

### 3.10 Endgame by player type

| Type (`docs/05`) | What they do in the endgame |
|---|---|
| Creative | Master Works; Free Workshop; module library; weekly theme |
| Decorator | Theme zone badges; seasonal looks; rebuilding the island layout |
| Collector | Conditional discoveries; season archive; Museum exhibit |
| Explorer | All conditional discoveries; hidden discoveries on sample islands; biomes (2.0) |
| Completionist | Notebook 100%; 6 Master Works with all cores; all badges |
| Builder | All buildings at max level; milestone projects; Master Work stages |
| Social | Diary and "then and now" cards; Blueprint code; 1.5+ visits; 1.6 challenges |
| Character customizer | Core cosmetics; seasonal outfits; posed photo collection |
| Casual | Seasonal changes; weekly theme; watching the growth in the Diary |
| Optimizer | Gathering Master Work contributions by the shortest route; Storehouse and Market balance; the full research tree |

### 3.11 Version matrix

| System | 1.0 | 1.1-1.2 | 1.5 | 1.6 | 2.0 |
|---|---|---|---|---|---|
| Conditional discoveries | 24 | + with seasonal packs | — | — | + biome discoveries |
| Island Diary | None (Notebook Creations page) | Strip, side by side, quick sequence, card, clip | — | — | + a diary per island |
| Zone badges | Yes | + new families | — | — | — |
| Weekly theme | No submissions | Same | Same | Submission-based challenge | — |
| Keepsake Shop and archive | Shop | Archive | — | — | — |
| Master Works | None | None | — | — | Full system |
| Blueprint | Code | Same | — | Publishing, followers | Blueprint market (Coins) |
| Second island | None | None | — | — | Yes |
| AS cap | 25 | 1.1: 28; 1.2: 32 (1.3: 36; 1.4: 40) | — | — | 40 (does not rise) |
| Post-AS 40 milestones | None | 1.4 | — | — | Same |

### 3.12 Why there is no prestige

| What prestige promises | Its counterpart in this game |
|---|---|
| The freshness of "starting over" | Second island (2.0); empty ground in the Free Workshop; layout presets (S) |
| A long-term goal | Master Works; conditional discoveries |
| A status marker | Master badges; zone badges; the Notebook |
| An economy reset | Not needed: Master Work contributions and the Market act as sinks |

Prestige rewards wiping the world the player built; it directly contradicts the "a tiny world of my own" fantasy.

## 4. Data

Master Work content definition (added to the schema in `docs/47` as `MasterWork`):

```json
{
  "id": "masterwork.def.core_01",
  "ver": 1,
  "bounds": { "x": 16, "z": 16, "y": 20 },
  "stages": [
    { "n": 1, "partBudget": 120, "maxHeight": 4, "unlockFamilies": ["part.monument.base"], "contribution": { "coin": 2000, "materials": { "res.raw.stone_01": 40, "res.proc.brick_01": 20 } }, "cp": 300 },
    { "n": 2, "partBudget": 240, "maxHeight": 8, "unlockFamilies": ["part.monument.frame"], "contribution": { "coin": 3000, "materials": { "res.proc.plank_01": 40, "res.raw.metal_01": 20 } }, "cp": 300 },
    { "n": 3, "partBudget": 360, "maxHeight": 12, "unlockFamilies": ["part.monument.body"], "contribution": { "coin": 4500, "materials": { "res.proc.brick_01": 40, "res.proc.glass_01": 20 } }, "cp": 300 },
    { "n": 4, "partBudget": 480, "maxHeight": 16, "unlockFamilies": ["part.monument.crown"], "contribution": { "coin": 6750, "materials": { "res.proc.alloy_01": 20, "res.proc.fabric_01": 20, "res.raw.crystal_01": 10 } }, "cp": 300 },
    { "n": 5, "partBudget": 600, "maxHeight": 20, "unlockFamilies": ["part.monument.finish"], "contribution": { "coin": 10000, "materials": { "res.proc.paint_01": 20, "res.proc.fabric_01": 30 } }, "cp": 300 }
  ],
  "completionCp": 1000,
  "animatedPartsMax": 16,
  "interactionPointsMax": 8,
  "detailCostCap": 400,
  "cores": ["core.home.hearth_01", "core.nature.sprout_01", "core.knowledge.globe_01", "core.art.bell_01", "core.motion.torch_01", "core.community.fountain_01"],
  "unlockAs": [25, 28, 31, 34, 37, 40],
  "requires": { "building": "bld.home.master_hut_01", "level": 5 },
  "ceremony": "wow.master.ceremony_21"
}
```

Master Work player state:

```json
{
  "masterWorks": [
    {
      "uid": "mw.0001",
      "coreId": "core.art.bell_01",
      "state": "BUILDING_3",
      "stage": 3,
      "site": { "pos": [128, 0, 256], "size": [12, 12], "rot": 0 },
      "creationId": "creation.mw.0001",
      "contributed": { "3": { "coin": 4500, "materials": { "res.proc.brick_01": 25, "res.proc.glass_01": 20 } } },
      "memoryCapsule": { "kind": "creation_thumb", "ref": "creation.0007" },
      "cpGranted": ["stage:1", "stage:2"],
      "ceremonySeen": false,
      "journalFrames": ["jf.0041", "jf.0058"]
    }
  ],
  "usedCores": ["core.art.bell_01"]
}
```

Conditional discovery definition (condition language shared with `docs/27`):

```json
{
  "id": "discovery.night.firefly_01",
  "ver": 1,
  "when": { "all": [
    { "type": "day_phase", "is": "night" },
    { "type": "parcel_tag_count", "tag": "plant", "gte": 5 },
    { "type": "character_in", "scope": "same_parcel" }
  ] },
  "hintPictograms": ["icon.state.moon_01", "icon.obj.bush_01"],
  "assistAfterMisses": 3,
  "random": false,
  "reward": { "cp": 50, "defterCell": "collection.discovery.night_01#3" },
  "countsForCompletion": true
}
```

Island Diary frame:

```json
{
  "id": "jf.0041",
  "source": "masterwork_stage",
  "playDay": 63,
  "as": 25,
  "dayPhase": "sunset",
  "weather": "clear",
  "file": "journal/jf_0041.webp",
  "bytes": 84210,
  "protected": true
}
```

Zone badge definition:

```json
{
  "id": "badge.zone.japanese_garden_01",
  "ver": 1,
  "family": "theme.japanese",
  "requires": { "uniqueAssetsWithTag": 12, "categoriesMin": 3 },
  "reward": { "sign": "deco.sign.badge_japanese_01", "photoFrame": "frame.zone.japanese_01" },
  "cp": 0
}
```

AS cap fields: `island.level` is clamped to the cap; `island.cp` accumulates without limit; `pendingAsCelebrations` is filled when the cap rises.

## 5. Failure cases

| Case | Cause | Prevention | Detection | Recovery |
|---|---|---|---|---|
| Master Work baking exceeds memory on the min device | 600 parts | Section-by-section baking; budget validated with a spike | Memory pressure event | Sequential baking; lower quality; a failed section is shown temporarily with its source parts; the work is not lost |
| The app closes during baking | Background | The source part list is always in the save; the baked mesh is a cache | `bakedHash` mismatch on load | Re-bake |
| A stage contribution delivery is interrupted | App closed | Each item is a separate command | Command log | Resumes from the item it stopped at; no double deduction |
| The Master Site becomes invalid | The player wants to change the terrain under the site | Terrain commands are rejected on RESERVED cells; "move the site" suggestion | Validator | One tap: move |
| The work exceeds the stage budget | A 600-part draft from the Free Workshop, stage 2 on the island | When moved to the island, only as many parts as the stage budget allows are placed; the rest are faded ghosts as "pending parts" | Budget check | Pending parts place themselves as the stages advance |
| Unsupported part at a stage transition | A lower part was deleted | Purple ghost + one-tap fix | UNSUPPORTED | The stage transition is closed until resolved; saving the draft remains open |
| App closed during the ceremony | Background | Rewards are granted **before** the ceremony | `ceremonySeen = false`, state `COMPLETE` | Watchable from the Notebook; does not replay on its own |
| NPC count exceeds the budget during the ceremony | Many residents | At most 8 animated; the rest static | — | — |
| Core already used when importing a Master Blueprint | The player has spent that core | Pre-import check | Validator | The player is asked to pick another unused core, or the Blueprint is converted to a normal Creation model |
| A Master Blueprint does not fit in a QR | Size | File or multi-frame QR | Size check | — |
| An old-version Master Blueprint | A part was removed | Permanent ID + remap + legacy mesh | Loader | Partial load + report; no silent deletion |
| A conditional discovery never triggers | Condition unreachable (e.g. a pond cannot be made) | Content validator: a bot proves every condition is reachable for free in 1.0 | Bot scenario | The condition is relaxed |
| A discovery feels like "luck" | The player does not notice the condition | Condition pictograms; character assistance | Playtest | The hint is strengthened |
| Seasonal discovery by changing the clock | Device date | Accepted (single-player); the seasonal page does not count toward 100% | — | — |
| Diary storage fills up | 240 frames | Cap + thinning | Disk check | Protected frames remain; the user is asked |
| A Diary frame is corrupt | Partial write | Atomic writes; frame metadata kept separately | File check on load | The frame is shown with a "missing" placeholder; others are unaffected |
| Stacking objects for a badge | The player thinks the badge is a "reward" | No CP; uniqueness requirement | — | — |
| The player feels "it's over" at the cap | Version cap (1.0: AS 25) | §3.1 systems; no fake bar at the cap | Beta exit interviews | The next version's content schedule (1.1 cap AS 28); Master Works remain in 2.0 |
| A "no goals" feeling after AS 40 | Levels have run out | Island Notebook milestones (§3.9), conditional discoveries, seasons | Beta exit interviews | The milestone list is extended via data (cosmetics only) |
| 5 ASs unlock at once when the cap rises | Accumulated CP | Celebration queue, opened by the player's tap | — | — |
| A completed Master Work is deleted | Accident | Confirmation + Recycle Bin (7 days, 200 items) | — | Restore; if it also drops out of the bin, it is rebuilt from the Blueprint on the Master shelf, with stage progress and the badge kept |
| The item in the memento capsule was deleted | The player deleted that Creation | The capsule keeps a copy of the thumbnail | — | The capsule's appearance is preserved |

## 6. Tests and acceptance criteria

- **Master Work state machine:** property-based test; in random command sequences the stage never goes back; rewards once per ID; editing after `COMPLETE` does not change rewards.
- **Master Work performance:** a synthetic work with 600 parts, 16 moving parts and 6 lights at 30 fps on the min device; draw calls <= 8 at close range; frame time within budget during baking; the memory cap is not exceeded.
- **Five-stage bot:** the bot completes all 5 stages; process-kill injection at every stage; 0 loss.
- **Minimal work:** a 10-part work reaches stage 5 and the ceremony (filling the budget is not required).
- **Free Workshop:** a 600-part draft is built without requiring any materials (basic parts only).
- **Ceremony:** input blocking <= 3 s; skipping and watching in full produce the same state; a reduced-motion alternative exists; 0 network calls during the ceremony.
- **Timer scan:** no duration fields in Master Work, discovery, badge and Diary definitions.
- **Conditional discoveries:** for each discovery a bot sets up the conditions using only free 1.0 tools and obtains the discovery; `random: false` is verified; every phase and weather condition is reachable with the Sky Dial.
- **Diary:** at the 240-frame cap, thinning does not delete protected frames; total size <= 22 MB; off-screen capture does not push frame time out of budget.
- **Badges:** for each family, a bot proves at least one reachable combination; badge CP is 0.
- **AS cap:** CP accumulates at the cap; `island.level` does not change; in a test build where the cap is raised (25 -> 28 -> 32 -> 36 -> 40), celebrations are queued and do not play on their own.
- **After AS 40:** CP beyond AS 40 only unlocks milestones; milestones grant only cosmetics (Coins, materials, Inspiration, power 0); after the 10th milestone CP is only recorded, and no new counter or level appears.
- **Absence:** a bot that skips 90 days at Master Work stage 3 continues from the same state.
- **No-text:** Master Work unlocking, contribution delivery, stage transition, ceremony and the Diary are completed with the `empty` language pack.
- **Playtest (in the Master Works version):** >= 4 of 6 endgame players start their first Master Work unguided; works made by two players with the same core are clearly different.
- **Simulator:** Master Work contributions require 2-5 hours of effort per stage on the active profile; "no progress in 48 hours" alarm 0.

## 7. Dependencies

| Depends on | Why |
|---|---|
| `docs/14`, `docs/15` | Editor, budget, support graph, baking, Blueprints, nested modules |
| `docs/37`, `docs/38` | Master Work performance and memory budget |
| `docs/10`, `docs/20` | Master's Hut, master NPC, resident gathering |
| `docs/24`, `docs/23` | Contribution costs, sink effect, simulator |
| `docs/26` | Notebook, discovery pages, badge page |
| `docs/27` | Condition language |
| `docs/28` | Seasonal event, Keepsake Shop, archive, weekly theme |
| `docs/29`, `docs/30`, `docs/32` | Visits, Blueprint code, publishing |
| `docs/31` | Photo mode, off-screen render, card templates |
| `docs/34`, `docs/36` | Ceremony music and animation |
| `docs/39` | Saving and backing up Diary files |
| `docs/02` | "Wow!" 20 and 21 |
| `docs/05`, `docs/06`, `docs/07` | Types, CP, meta loop |
| `docs/55` | 2.0 roadmap |
| `docs/47` | `MasterWork`, `Discovery`, `JournalFrame`, `ZoneBadge` schemas |

## 8. New constants (proposal)

Performance values will be validated with the Phase 1 spike and the `docs/37` budget tests, and economy values with the economy simulator.

| Name | Value | Description |
|---|---|---|
| Master Works version | 2.0 | Closed at G0 (§2 note) |
| `masterwork.stages` | 5 (Foundation, Frame, Body, Crown, Unveiling) | — |
| `masterwork.part_budget` | 120, 240, 360, 480, 600 | Cumulative; cap 480 if it does not hold on the min device |
| `masterwork.max_height` | 4, 8, 12, 16, 20 cells | Plan box 16x16x20 |
| `masterwork.animated_parts_max` | 16 | 8 for a normal Creation |
| `masterwork.interaction_points_max` | 8 | — |
| `masterwork.lights_real_max` | 6 | Night light budget |
| `masterwork.bake_section` | 4x4-cell column, at most 16 sections | Incremental baking |
| `masterwork.draw_calls_near_max` | 8 | — |
| `masterwork.detail_cost_cap` | 400 Detail Points | Per work |
| `masterwork.site_size` | 6x6 – 16x16 cells | Master Site |
| `masterwork.concurrent_max` | 1 | Active site |
| `masterwork.per_island_max` | 3 | 2.0 |
| `masterwork.unlock_as` | 25, 28, 31, 34, 37, 40 | 6 works |
| Master Cores | Hearth, Sprout, Globe, Bell, Torch, Fountain | 1 per domain |
| `masterwork.contribution.coin` | `2000 * 1.5^(n-1)` | 2,000, 3,000, 4,500, 6,750, 10,000 |
| Stage materials | §3.2.6 table | Finalized by `docs/24` |
| `masterwork.cp` | Stage 300, completion 1,000 | Total 2,500 (about half an AS around AS 25; with the new threshold curve, `docs/24` §3.3) |
| Memento capsule | A non-consumed Notebook item placed in the foundation | Optional |
| `ceremony.total_sec` / `block_sec` | 12 / 3 | — |
| `ceremony.npc_animated_max` | 8 | Plan NPC limit |
| `discovery.conditional.count_1_0` | 24 (12 phase, 8 weather, 4 season) | — |
| `discovery.assist_after_misses` | 3 | Character assistance |
| `journal.frame_px` / `frame_max_kb` | 768 / 90 | — |
| `journal.max_frames` | 240 | About 20 MB |
| `journal.big_change` | +25% objects and at least 20 objects | Automatic frame trigger |
| `journal.visible_as` | 18 | 1.1 (IL10); same as `docs/62` |
| `badge.zone.unique_min` / `categories_min` | 12 / 3 | Theme badge |
| `badge.zone.original` | 20 unique types or 3 of the player's own Creations | Original zone badge |
| Theme families (1.0) | 11 families | Data-defined |
| `as_cap` | 1.0: 25; 1.1: 28; 1.2: 32; 1.3: 36; 1.4: 40; 2.0: 40 | Product decision: same as plan §3.1, §3.14 |
| `postcap.milestones` | 10 milestones; the first at the AS 40 threshold + 25,000 CP, then every +25,000 CP | After AS 40; a finite list (no infinite counter) |
| `postcap.rewards` | Titles at milestones 3, 6, 10; badges at the others; all cosmetic | The "Ada Ustası" title is granted separately at AS 40 |
| `pendingAsCelebrations` | Celebration queue when the cap rises | Opened by the player's tap |
| Reaching the 1.0 cap | Around day 90 on the active profile; AS 40 around year 2 | Product decision: plan §3.2 "90 days: AS 25", "2 years: AS 40"; validated with the simulator |
| Master shelf | A separate shelf in the Workshop for `SHELVED` works | — |
| Model | A non-interactive, scaled-down copy of a completed Master Work | Instead of duplication |
