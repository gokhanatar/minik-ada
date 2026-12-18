# 24 — Economy
> Scope: 1.0 = this entire file (AS 1-25, 16 buildings, timer-free economy, simulator). 1.1-1.4 = rows AS 26-40 (cap 1.1: 28, 1.2: 32, 1.3: 36, 1.4: 40), L6-L7, the remaining 8 buildings; after AS 40, Island Notebook milestones. Online (1.5+) = Pearls and entitlements become server-authoritative (same rules; only the implementation of the `wallet` module changes). 2.0 = Master Works economy, second island.

## 1. Purpose and principles

This document sets up all of the game's numerical balance in one place: Liveliness Points (CP) sources, Island Level (AS) thresholds, the flows of Coins (Sikke), Inspiration and Pearls, resource node regeneration, storage caps, inflation valves, and the economy simulator that validates all of them.

Principles:

1. **No clock, only effort (K15).** No value refills with real time and no operation waits. Pacing is set only by four brakes: (a) gathering materials takes actions, (b) AS and research thresholds, (c) the storage cap, (d) CP comes only from variety; after AS 20, only from *novelty* (novelty multiplier, §3.2). **Lifetime progression (plan §3.2):** the first session is fast, then the curve slows; AS 40 takes ~2 years for the active profile and ~4-5 years for the casual profile. Slowness is never achieved through waiting/durations.
2. **Creativity is free (K20).** Basic building parts cost no units; everything in the Free Workshop is free. The economy prices *variety and tool unlocks*, not creativity.
3. **No punishment.** CP and AS never go down. A removed object refunds 100% of its materials. Gathering does not consume charges while storage is full.
4. **Money does not buy progression.** There is no Pearls -> Coins conversion; paid content gives no CP (§3.14). The AS curve is the same for paying and non-paying players.
5. **Every number goes through the simulator.** Every constant in this file that is not in the plan is listed in §8, and content is not locked until it is validated with `tools/econ-sim` (G7: target curve +-15%).
6. **Single source table.** Other documents (docs/09, 10, 11, 20, 22, 23, 26, 27, 28) refer to the formulas here when they state costs and rewards; they do not copy numbers.

## 2. Decisions

| Decision | Outcome in this file |
|---|---|
| K3 | AS is the single progression axis. The threshold (cumulative CP) has two regions: `50 * n^1.8` (n <= 20), `50 * n^1.8 * 1.097^(n-20)` (n > 20); plan §3.2. For the first-hour curve the AS 6 and 7 thresholds are 6% and 10% lower (§3.3). Affinity XP is not covered in this file (docs/12). |
| K4 | Coins (soft), Inspiration (unlocks), Pearls (premium, earned only in 1.0), 10 materials, event tokens. Each unit has a single purpose (§3.5-3.7). |
| K5 | The revenue model brings no power into the economy; details in docs/25. |
| K9 | Every economic change is a `Command`; the wallet and stock change through a single write path. |
| K11 | In 1.0 all values live on the device; Pearls and entitlements are isolated in the `wallet` module (docs/46). |
| K15 | No timers. Plan §3.8: Coins -> materials is the Market shelf, and stock refreshes as you play (not "daily"; closed in G0). In this file the shelf is tied to **Effort Points** (EP), not calendar days (§3.10). The 3-minute undo window on Pearl spending is a safety delay and does not violate K15. |
| K20 | Basic building parts: cost 0, unlimited stock, CP only once per type (§3.1). |

## 3. Rules and flows

### 3.1 CP source table

CP is cumulative and monotonic (it only goes up). Each row is a "channel"; the channel ID is used verbatim in the save and in simulator output.

| Channel | Action | CP | Yield rule |
|---|---|---|---|
| `cp.building.place` | Building a building type for the first time | 85 | Once per building type. Moving/storing/re-placing gives 0. |
| `cp.building.upgrade` | Upgrade L2 / L3 / L4 / L5 | 100 / 95 / 105 / 280 | Once per level. Changing specialization gives 0. (L6 / L7, 1.1: 330 / 400) |
| `cp.place.unique` | Placing a catalog object (decor, furniture, special part) on the island for the first time | small 15 / medium 20 / large 30 | Size class from the footprint: 1 cell = small, 2-4 = medium, 5+ = large. Peak rule (§3.2). |
| `cp.place.copy` | 2nd and 3rd copy of the same object | 50% and 25% of the base CP | 0 from the 4th copy on. Rounded down. |
| `cp.part.first` | Using a building part type in a finished Creation for the first time | 5 | **Not a separate reward; it is the `5*yeniTür` (new types) term in the `cp.creation.finish` formula** (counted once, no double counting). Once per part type. Basic (free) parts included; copies 0. Tracked as the "part type" row in channel share reports. |
| `cp.creation.finish` | Completing a Creation ("Finish") | `65 + 5*min(yeniTur,10) + 10*[parca >= 10]` (65-125; `yeniTur` = new part types, `parca` = parts); the new part type CP is inside this formula | Sequence multiplier, copy check and the AS 21+ novelty multiplier (§3.2). At least 3 parts. 0 in the Free Workshop context (§3.2 rule 7). |
| `cp.discovery` | Discovery (parcel marker, night/weather discovery, hidden object) | 30 | Once per discovery ID. |
| `cp.collection.page` | Completing an Island Notebook page | 60 | Once per page (docs/26). |
| `cp.request` | Completing a visitor request | 15 | AS quota: the first 6 requests in each AS give CP (§3.2). |
| `cp.photo` | Photo quest (the photo quest in the quest bubble, weekly theme) | 30 | AS quota: the first 3 frames saved in each AS (core: `photo.record`, `kind` `island`/`visit`; an `atelier` frame does not count). |
| `cp.museum` | Displaying a unique item in the Museum | 10 | Once per item; display slots 6/10/14/18/24 by Museum level. |

What gives **no** CP (deliberately): placing a basic part directly on the island, terrain painting/height, moving, rotating, changing colors, changing outfits, buying/selling at the Market, paid pack content, quest rewards (quests give CP only indirectly through the channels above), and everything in the Free Workshop.

**1.0 CP supply (target budget, validated by the simulator):**

| Channel | Calculation | CP |
|---|---|---|
| Buildings (16 buildings, per the docs/11 level gates) | 16 buildings at L5 (16 * 1,070) | 17,120 |
| Unique objects | 180 objects, average 19 | 3,420 |
| Copies | 75% of unique | 2,565 |
| Part types (the `5*yeniTür` term of the Creation formula) | 60 * 5 | 300 |
| Creations (excluding the part type term) | 10 full + 20 half + 20 low | 1,440 |
| Discoveries | 40 * 30 | 1,200 |
| Collection pages | 43 * 60 | 2,580 |
| Requests | 24 AS * 6 * 15 | 2,160 |
| Photos | 24 AS * 3 * 30 | 2,160 |
| Museum | 1.1 building; not in 1.0 | 0 |
| Novelty multiplier reduction | AS 21-25 requests (450 -> 60) and photos (450 -> 60), assuming repeated types (§3.2 rule 8) | -780 |
| **Total** | | **32,165** |

AS 25 threshold 26,079 CP -> coverage ratio 1.23. Rule: **coverage ratio >= 1.2** (each version's cap should ask for at most 83% of the total CP supply up to that version; no player type should be stuck with a single channel) and **single-channel share <= 55%** (the building share here is 53%). The old 1.6 rule belonged to the old threshold curve; with the lifetime progression decision (plan §3.2), AS levels near the cap deliberately require seeing most of the content.

**CP supply target per version (1.1-1.4; validated by the simulator).** Late AS levels are fed only by new content; each version must bring enough *new-type* CP to meet its own cap threshold at a coverage ratio of 1.2:

| Version | AS cap | Cap threshold (CP) | Cumulative supply target (x1.2) | New CP the version must add |
|---|---|---|---|---|
| 1.0 | 25 | 26,079 | 32,165 (table above) | - |
| 1.1 | 28 | 42,219 | 51,800 | ~19,600 |
| 1.2 | 32 | 77,753 | 96,400 | ~44,600 |
| 1.3 | 36 | 139,194 | 174,500 | ~78,100 |
| 1.4 | 40 | 243,675 | 308,800 | ~134,300 |

Sources: L6/L7 (24 buildings x 960 = 23,040), 1.1-1.2 buildings, new collection books and pages, a second season cycle, new part families (`cp.part.first`), new discoveries, the Museum. With today's channel values the 1.2-1.4 targets cannot be met by content count; the CP values of late-version content are tuned in the simulator against this table (§8, open decision 9).

### 3.2 Diminishing returns rules

1. **Peak rule.** A `peakCount` is kept in the save for every `assetId`. A placement counts as "new" only when the number of live copies on the island exceeds `peakCount`; at that moment `peakCount` increases and CP/EP is granted. Remove-and-replace, store-and-place and moving give nothing. This single rule stops both copy spam and the "remove-place" exploit.
2. **Copy yield.** `peakCount` 1 -> full, 2 -> 50%, 3 -> 25%, 4+ -> 0.
3. **Creation sequence multiplier.** By the order of CP-granting Creations: Creations 1-10 100%, 11-30 50%, 31 and beyond 20%. Minimum 5 CP.
4. **Creation copy check.** If the hash of a Creation's part multiset (`assetId` + count, independent of position) matches a Creation that already received CP, it gets 0 CP. Editing an existing Creation gives no CP; "save as your own version" is a new Creation, but 0 if the hash is the same.
5. **AS quota.** Repeatable channels (`cp.request`, `cp.photo`) give CP a limited number of times per AS (6 and 3). The quota resets when the AS goes up; it has nothing to do with the calendar. Once the quota is full, the action still gives Coins/rewards, just no CP.
6. **Paid content.** Every asset tagged `source: "iap"` has a CP value of 0 and does not count toward collection pages (§3.14).
7. **Free Workshop.** Nothing done there produces or consumes CP/EP/materials; the rules apply once the Creation is moved to the island and the "Finish" command runs in the island context. Core: `context` in the `creation.finish` payload (`"island"` by default | `"free"`); if `"free"`, no reward command is produced and the Creation is not considered evaluated (the reward comes when it is finished on the island). Photo: `photo.record` with `kind: "atelier"` gives no CP and uses no quota.
8. **Novelty multiplier (AS 21 and beyond; plan §3.2).** After the player passes AS 20, each CP event is assigned a *source type* key: `cp.request` -> request type (`requestTypeId`); `cp.photo` -> photo quest / theme ID; `cp.creation.finish` -> Creation similarity class (dominant part family + size class); `cp.place.copy` -> always counted as a repeat. If the key has already received CP in the save (including before AS 20), the event gives **15% of the base CP** (rounded down, minimum 1); a new key gives full CP. Core implementation (Creations): class key = dominant part family (content `family`) + size class (<10 / <25 / 25+ parts); every CP-granting Creation writes its class to `uniqueSeen`; if `level >= 21` and the class has been seen, `max(1, floor(CP * 15 / 100))`, after the sequence multiplier. Photos: the optional integer `taskKey` in the `photo.record` payload (content index of the weekly theme / quest ID) is the key; otherwise the dominant subject tag in the frame (most frequent; on a tie, the first in dictionary order). If neither exists, the frame is always new. When a quota row (3 per AS) gives CP, the key is written to `uniqueSeen`; if `level >= 21` and the key has been seen, `max(1, floor(30 * 15 / 100))` = 4 CP, a new key 30 CP. A Free Workshop frame (`atelier`) does not burn the key. Channels that are one-time by nature (`cp.building.*`, `cp.place.unique`, `cp.part.first`, `cp.discovery`, `cp.collection.page`, `cp.museum`) are always new and unaffected by the multiplier. The multiplier is applied multiplicatively with the other rules (copy, sequence, quota). So in the late game, levels come from novelty, not grinding; there are no timers (K15).

### 3.3 AS threshold table (1-40)

`CP(n) = round(50 * n^1.8)` (2 <= n <= 20, with x0.94 for AS 6 and x0.90 for AS 7: the first-hour curve, A13); `CP(n) = round(50 * n^1.8 * 1.097^(n-20))` (n > 20); AS 1 = 0 CP. The formula is plan §3.2; the coefficients are locked in the simulator. `g(AS) = 1.18^(AS-1)` is the Coin scale multiplier (§3.5). "Parcel cap" is the total number of parcels one can own at that AS (including the 4 starting ones) and is derived from the AS gates in docs/09 §3.4. Closed in G0: building unlock AS levels and the 16 buildings in 1.0 are in docs/10 §3.2; level gates are the tables in docs/11 §3.7; the "Unlocks" column below is compiled from them.

L6/L7 gates (1.1+, proposed; `aç` = the AS at which the building unlocks): `L6 = min(max(aç+18, 28), 38)`, `L7 = min(max(aç+22, 32), 40)` — upper bound: every L7 is reachable at AS 40 (plan §3.4). Distribution across version caps (the cap at which a gate first becomes reachable; which update brings the L6–L7 content is in docs/54): 1.1 (AS 28) buildings with aç <= 10 get L6; 1.2 (AS 32) aç <= 14 L6, aç <= 10 L7; 1.3 (AS 36) aç <= 18 L6, aç <= 14 L7; 1.4 (AS 40) all L7.

| AS | Cumulative CP | Delta | g(AS) | Parcel cap | Unlocks |
|---|---|---|---|---|---|
| 1 | 0 | - | 1.00 | 4 | House (free), Garden; fiber; starting decor set (5 recipes), Kur ("Build") and Ben ("Me") buttons, natural tree and rock nodes |
| 2 | 174 | 174 | 1.18 | 4 | House L2; 6 decor recipes |
| 3 | 361 | 187 | 1.39 | 4 | Workshop (crafting, Free Workshop); planks; 8 decor recipes; Defter ("Notebook") button |
| 4 | 606 | 245 | 1.64 | 5 | Storehouse; Creation Editor (Easy Build, 40 parts); Garden L2; first parcel (5th) |
| 5 | 906 | 300 | 1.94 | 5 | Café (visitors, requests); Workshop L2 (copy/mirror, 80 parts; brick, fabric); clay beds; photo mode; fence/path line placement |
| 6 | 1,182 | 276 | 2.29 | 6 | Library L1 (research tier I, Inspiration cap 120; `docs/65`); 3 daily suggestions |
| 7 | 1,494 | 312 | 2.70 | 6 | Grove & Quarry (metal); Storehouse L2 |
| 8 | 2,111 | 617 | 3.19 | 7 | Café L2; Dünya ("World") button (sample islands, Blueprint codes, weekly theme) |
| 9 | 2,610 | 499 | 3.76 | 8 | Pier (fishing mini-game); House L3, Garden L3; Library L2 (tier II); terrain painting |
| 10 | 3,155 | 545 | 4.44 | 8 | Master's Hut; Workshop L3 (Blueprint shelf 10); Grove & Quarry L2 |
| 11 | 3,745 | 590 | 5.23 | 9 | Animal Corner (first pet path); Pier L2 |
| 12 | 4,380 | 635 | 6.18 | 10 | Observatory (Sky Dial, night discoveries); Storehouse L3; Master's Hut L2 |
| 13 | 5,059 | 679 | 7.29 | 11 | Market; Café L3, Library L3 (tier III), Grove & Quarry L3 (crystal vein); Animal Corner L2 |
| 14 | 5,781 | 722 | 8.60 | 12 | Laboratory (glass); terrain height editing; Pier L3; Observatory L2 |
| 15 | 6,545 | 764 | 10.15 | 13 | Music Studio (rhythm mini-game); House L4 (first specialization); Master's Hut L3; Market L2 |
| 16 | 7,352 | 807 | 11.97 | 14 | Sports Field; zone labeling (docs/08); Garden L4; Animal Corner L3; Laboratory L2 |
| 17 | 8,199 | 847 | 14.13 | 14 | Square (weekly creative theme); Workshop L4 (120 parts); Observatory L3; Music Studio L2; Market L3 |
| 18 | 9,088 | 889 | 16.67 | 15 | L4: Storehouse, Café, Library (tier IV); Laboratory L3; Sports Field L2 |
| 19 | 10,017 | 929 | 19.67 | 16 | L4: Grove & Quarry, Pier; Music Studio L3; Square L2 |
| 20 | 10,986 | 969 | 23.21 | 17 | L4: Master's Hut, Animal Corner, Observatory; Sports Field L3 |
| 21 | 13,157 | 2,171 | 27.39 | 18 | L5: House, Garden; L4: Laboratory, Market; Square L3 |
| 22 | 15,694 | 2,537 | 32.32 | 19 | Workshop L5 (150 parts, Blueprints 30, symmetry); L4: Music Studio, Sports Field |
| 23 | 18,651 | 2,957 | 38.14 | 20 | L5: Storehouse, Grove & Quarry, Café, Library (Inspiration 300, tier V); Square L4 |
| 24 | 22,089 | 3,438 | 45.01 | 21 | L5: Master's Hut, Animal Corner, Pier, Observatory, Market |
| 25 | 26,079 | 3,990 | 53.11 | 22 | L5: Laboratory, Music Studio, Sports Field, Square (all 16 buildings at L5). **1.0 AS and parcel cap.** |
| 26 | 30,702 | 4,623 | 62.67 | 23 | (1.1+) the 1.1-1.2 buildings can be built at their docs/10 §3.2 AS levels (Tailor 9 ... Playground 20); Photo Studio L5 (1.2) |
| 27 | 36,047 | 5,345 | 73.95 | 25 | - |
| 28 | 42,219 | 6,172 | 87.26 | 26 | Greenhouse L5 (1.2); L6 (aç <= 10: House, Garden, Workshop, Storehouse, Café, Library (tier VI), Grove & Quarry, Pier, Master's Hut, Tailor). **1.1 AS and parcel cap.** |
| 29 | 49,334 | 7,115 | 102.97 | 26 | Beach & Pool L5 (1.2); L6 (aç 11) |
| 30 | 57,525 | 8,191 | 121.50 | 27 | Playground L5 (1.2); all 24 buildings can reach L5; L6 (aç 12) |
| 31 | 66,941 | 9,416 | 143.37 | 29 | L6 (aç 13) |
| 32 | 77,753 | 10,812 | 169.18 | 30 | L6 (aç 14); L7 (aç <= 10; Library tier VII). **1.2 AS and parcel cap.** |
| 33 | 90,153 | 12,400 | 199.63 | 31 | L6 (aç 15); L7 (aç 11) |
| 34 | 104,358 | 14,205 | 235.56 | 32 | L6 (aç 16); L7 (aç 12) |
| 35 | 120,612 | 16,254 | 277.96 | 33 | L6 (aç 17); L7 (aç 13) |
| 36 | 139,194 | 18,582 | 328.00 | 33 | L6 (aç 18); L7 (aç 14). **1.3 AS and parcel cap.** |
| 37 | 160,415 | 21,221 | 387.04 | 34 | L6 (aç 19); L7 (aç 15) |
| 38 | 184,629 | 24,214 | 456.70 | 35 | L6 (aç 20); L7 (aç 16) |
| 39 | 212,233 | 27,604 | 538.91 | 35 | L7 (aç 17) |
| 40 | 243,675 | 31,442 | 635.91 | 36 | L7 (aç 18-20): all buildings at L7; last parcel. **1.4 AS and parcel cap**; "Ada Ustası" ("Island Master") title. No levels after this (last paragraph of §3.3); Master Works in 2.0 |

The unlock AS levels of the 8 buildings coming in 1.1-1.2 match docs/10 §3.2: Tailor 9, Harbor 12, Museum 13, Art Studio 15, Photo Studio 16, Greenhouse 18, Beach & Pool 19, Playground 20. All of them unlock at AS <= 20 and fit within the 1.1/1.2 caps; all 24 buildings can reach L5 at AS 30 (docs/11).

**At a version cap (for every version; AS 25 in 1.0):** CP keeps accumulating (raw CP is kept in the save; AS is derived). When a new version is installed, the player rises with a celebration to the AS that corresponds to their accumulated CP (without exceeding the new cap). At the cap, the visible bar shows the "next parcel" goal.

**After AS 40 (1.4+):** there are no levels (no prestige/reset). CP keeps accumulating and flows into Island Notebook **milestones**: every milestone above the AS 40 threshold gives only a cosmetic title and badge (no Coins, materials, Inspiration or power); the list of milestones and their thresholds is in docs/26 and docs/63. Reaching AS 40 grants the "Ada Ustası" ("Island Master") title.

### 3.4 Reference time curve

The plan's time curve (§3.2) mixes two different scales (minutes/hours = net play time; days = calendar). The simulator's target is defined in net play time. Reference player = **active** profile: 4 hours total on day 1, 3 x 30 min on following days. `t(day) = 4 + 1.5 * (day - 1)` hours.

| Plan row | Net play time | Target AS | Cumulative CP | CP/hour in this interval |
|---|---|---|---|---|
| 10 min | 0.17 h | 3 | 361 | 2,166 |
| 30 min | 0.5 h | 5 | 906 | 1,635 |
| 1 hour | 1 h | 7 | 1,494 | 1,176 |
| 3 hours | 3 h | 10 | 3,155 | 830 |
| 1 day | 4 h | 11 | 3,745 | 590 |
| 3 days | 7 h | 13 | 5,059 | 438 |
| 7 days | 13 h | 15 | 6,545 | 248 |
| 30 days | 47.5 h | 20 | 10,986 | 129 |
| 90 days | 137.5 h | 25 (1.0 cap; CP accumulates after it) | 26,079 | 168 |
| 6 months (180 days) | 272.5 h | 28-29 (1.1-1.2) | 42,219-49,334 | 120-172 |
| 1 year (365 days) | 550 h | 33-34 (1.2-1.3) | 90,153-104,358 | 173-198 |
| 18 months (547 days) | 823 h | 37 (1.3-1.4) | 160,415 | 205-257 |
| 2 years (730 days) | 1,097.5 h | 40 (1.4; "Ada Ustası") | 243,675 | 303 |

Note: the plan §3.2 rows are authoritative (product decision: lifetime progression; 1 hour Library L1, 3 hours first research branch, 1 day AS 11, 3 days AS 13, 7 days AS 15, 30 days AS 20, 90 days AS 25, 6 months AS 28-29, 1 year AS 33-34, 18 months AS 37, 2 years AS 40). The increase from 30 days -> 90 days (129 -> 172 CP/h) and after 6 months depends on the threshold's 1.10 growth after AS 20 and on the arrival of version content (new types); on these rows and on the 1 day -> 3 days interval the simulator acceptance band is +-20%, +-15% on the others. The 90-day and later rows are measured with the long-horizon run (§3.12). Release schedule assumption (simulator): 1.1 and 1.2 within the first 90 days after launch (docs/54), 1.3 ~month 12, 1.4 ~month 18 (plan §10.2); with this schedule the active player hits the 1.2 cap (AS 32) around month 10 and the 1.3 cap (AS 36) around month 16, and until the next version (~2 months) their progress is limited by the arrival of content (A15).

**Casual profile target (plan §3.2: ~2.5x slower; AS 40 in 4-5 years).** The `gundelik` (casual) profile (2 x 10 min, on 70% of days) plays an average of ~14 min/day net, ~85 h per year. In the early game it is limited by net time and follows the active profile's net-time curve (docs/62 §3.5); in the late game the gap is expected to close because the active player is limited by the version cap and novelty. The binding acceptance criterion is the AS 40 endpoint (A16); the intermediate rows are tracked in the long-horizon run:

| Target | Plan target (active schedule x 2.5) | Net-time estimate (same CP/h as the active curve) |
|---|---|---|
| AS 15 | ~week 2.5 | ~week 8 |
| AS 20 | ~month 2.5 | ~month 6-7 |
| AS 25 (1.0 cap) | ~month 7.5 | ~1.1-1.6 years |
| AS 28-29 | ~month 15 | ~2.2-3.2 years |
| AS 33-34 | ~year 2.5 | ~4.5-6.5 years |
| AS 37 | ~year 3.75 | - |
| AS 40 | year 4-5 (month 48-60) | ~9-13 years |

These two columns contradict each other: with a 2 x 10 min profile, the 4-5 year target only holds if CP per hour in the late game rises to ~2.5x the active average (many accumulated new types). The simulator measures this; if it does not hold, the profile definition or the target needs a new decision (§8 open decision 10). The A16 alarm checks only the year 4-5 endpoint.

**First-hour manual calculation (consistency check before the simulator):**

| Moment | CP items | Total | Target |
|---|---|---|---|
| 10 min | House 120 + Garden 120 + 12 small decor 180 | 420 | 361 (AS 3) |
| 30 min | + Workshop 120 + House L2 150 + 6 decor 100 + first Creation 45 + part types 30 + first photo 30 + parcel discovery 30 | 925 | 906 (AS 5) |
| 60 min | + Café 120 + Library 120 + Garden L2 150 + 10 decor 190 + 3 requests 45 + 2 discoveries 60 + Storehouse 120 | 1,730 | 1,494 (AS 7) |

### 3.5 Coins: scale, sources, sinks

**Scale multiplier.** `g(AS) = 1.18^(AS-1)`. All Coin rewards and AS-indexed prices grow with this multiplier; the result is rounded to a multiple of 5 (`r5`). Rationale: parcel cost is exponential (`P(n) = 200 * 1.35^n`, plan §3.1); if income does not grow on the same order, a grinding wall appears.

**Starting gift:** 200 Coins + wood 28, stone 22, fiber 16. It is the `onStart` reward of the first tutorial quest (`qst.tutorial.house_01`); without it a new player would have no materials and no resource nodes (dead end). Tutorial chain order: House, Garden, 3 decor, House L2, gathering (wood 1 + stone 1), Workshop, bench. Chain rewards are 80 / 90 / 100 / 130 / 100 / 150 / 150 Coins (800 total) and +6 wood on some steps; the Storehouse and Café quests give +6 wood.

**Source table**

| Source | Formula | Rate limit | Target share |
|---|---|---|---|
| Visitor request | `r5((40 + 12 * AS + 4 * max(0, AS - 10)^2) * z)`, z = difficulty 1 / 1.5 / 2 (core `coinReward`; in the late game it keeps Coin income up with parcel/building prices) | A new request arrives every 20 EP; at most 3 pending requests | 55% |
| Quest reward | `r5(30 * g(AS_görev) * k)` (`AS_görev` = the quest's AS), k = 1 / 2 / 3 / 5 (docs/27) | Number of quests | 18% |
| Discovery | `r5(60 * g(AS))` | Number of discoveries | 7% |
| Market sale | per unit `ceil(v * g(AS) * 0.25)` (v: base value from docs/23) | Material stock | 10% |
| Daily suggestion | `r5(15 * g(AS))` | 3 suggestions | 4% |
| Event token conversion | at the end of an event, per token `r5(5 * g(AS))` | Remaining tokens | 3% |
| Mini-game (fishing, rhythm) | only on a first find (new fish species / new record) `r5(10 * g(AS))`; repeat rounds give no Coins | A round consumes one Inspiration charge (§3.6) | 3% |

**Sink table**

| Sink | Formula | Note | Target share |
|---|---|---|---|
| Parcel | `P(n) = 200 * 1.35^n` (n <= 18), then `P(18) * 1.15^(n-18)` (piecewise curve, §8 item 4 accepted; last parcel 275,000); for n = 2..14 Coins are higher than the formula (parsel1b, docs/09 §3.4: wood/stone cost shifted to Coins) | + 1-2 materials + AS cap; a milestone project every 5th parcel (docs/09) | 50% |
| Building construction | `r5(150 * g(aç))` + materials | House is free | 12% |
| Building upgrade | `base * 1.6^(L-1)`, `base = r5(200 * g(aç))` | + materials + AS gate + research requirement (docs/11) | 10% |
| Catalog recipe | `r5(80 * g(AS_şart) * n)` (`AS_şart` = required AS), n = rarity 1 / 1.5 / 2.5 | A recipe is bought once; copies consume materials | 13% |
| Market purchase | per unit `ceil(v * g(AS) * 2)` | Shelf stock refreshes with EP (§3.10) | 8% |
| Building exterior skins (free sets) | `r5(500 * g(AS))` | Master's Hut | 4% |
| Changing specialization | `r5(2000 * g(AS))` | First choice is free | 1% |
| Memento Shop | docs/28 | Past event items | 2% |

Example values (with g from the §3.3 table): request reward AS 5 = 60, AS 12 = 225, AS 18 = 665, AS 25 = 2,385. Parcel: n=1 270, n=5 2,450 (formula 895), n=10 9,250 (formula 4,020), n=18 44,365 (n=2..14 `formula.overrides`, docs/09 §3.4, parsel1b). Requests needed per parcel: 4.5 at AS 5; 10.9 at AS 12 (previously 4.0); 13.9 at AS 18 (previously 6.0); 18.6 at AS 25. Acceptable within the 1.0 range; for n > 18 see §8 item 4 (simulator candidate).

**First-hour Coin budget (manual calculation):** spending = Garden 180 + Workshop 260 + House L2 320 + first parcel 270 + Storehouse 310 + Café 375 + Library 450 = 2,165. Income = starting 200 + tutorial quests (7 quests, 800 Coins total; 1,000 with the chain's `onStart` 200) + building quests 400 + 3 discoveries 330 + 5 requests 400 = 2,130. Difference -35: in the first hour Coins are very close to the target, i.e. scarce; building quests and request rewards keep the order working (A13 borderline, §3.12).

**Cap:** Coins have no cap (plan §3.8). Display: abbreviated above 10,000 ("12,3 B", "2,9 Mn" — Turkish abbreviations for thousand and million); for children the primary display is a filling purse pictogram (docs/19, plan §5.4).

### 3.6 Inspiration

| Field | Rule |
|---|---|
| Cap | No Library 100; L1 120; L2 160; L3 200; L4 250; L5 300 |
| Source | Activities (read, play music, do sports, explore, rest...). Per use `2 + floor(ilgiliEğilimSeviyesi / 3)` (2-5) Inspiration (`ilgiliEğilimSeviyesi` = level of the related Affinity) |
| Rate brake | **Inspiration freshness:** a shared pool of 6 charges. Each activity consumes 1 charge. A charge refills for every 10 EP from non-activity actions (§3.8). With 0 charges the activity can still be played (animation, Affinity XP) but gives no Inspiration |
| Repetition | If the same interaction point is used twice in a row, Inspiration is halved (rounded down) and no EP is given |
| At the cap | While Inspiration is at the cap, activities consume no charge; overflow Inspiration is not granted, and nothing is lost |
| Spending | Research nodes: 20 / 40 / 70 / 140 / 200 / 240 / 290 for tiers 1-7 (tiers I-V in 1.0, VI in 1.1, VII in 1.2; Library L1-L5 = tiers I-V; full tree definition in `docs/65`). Special recipes: 20-40 (docs/22) |
| Rule | A node's cost cannot exceed the Inspiration cap at the AS where that node can be unlocked (validator) |
| Conversion | Inspiration cannot be converted into any other unit and cannot be bought |

### 3.7 Pearls (1.0: earned only)

| Source (1.0) | Amount | Total supply (approx.) |
|---|---|---|
| Achievement | 1-5 | 108 (36 achievements) |
| Collection page | 2-5 | 136 (43 pages) |
| End of a story chain | 5 | 15 (3 residents) |
| Seasonal event page | 5 + chain end 15 | 20 |
| **Total** | | **279** |

Spending: only the Pearl cosmetics catalog (docs/25 §3.6): 12 products, priced 10-35, 240 Pearls in total. Rule: **catalog total <= 1.0 supply**; a player who completes everything can buy the whole catalog. After a Pearl purchase, a 3-minute "undo" button appears (the only exception: it is a time window; it does not make gameplay wait, it only limits the right to undo). There is no Pearls -> Coins, Pearls -> materials or Pearls -> Inspiration conversion.

### 3.8 Effort Points (EP) and the "refresh as you play" formula

Resource nodes, Inspiration freshness, request arrival, the Market shelf and the Memento Shop shelf refresh through **Effort Points**, not the clock. EP is a counter of the player's meaningful actions; in the save it is a single monotonic integer (`effort`).

**EP table**

| Action | EP | Category | Condition |
|---|---|---|---|
| Gathering 1 charge from a resource node | 1 | `harvest(r)` | No gathering and no EP if storage is full |
| Placing an object | 1 | `place` | Only a placement that exceeds the peak rule (§3.2) |
| Processing recipe (per unit) | 1 | `craft` | |
| Item/outfit/food recipe | 2 | `craft` | |
| Inspiration-granting activity (consumes a charge) | 2 | `activity` | 0 for the same point twice in a row |
| Mini-game round | 3 | `activity` | |
| Completing a visitor request | 3 | `request` | |
| Discovery | 3 | `discover` | |
| Unlocking research | 3 | `research` | |
| Completing a CP-granting Creation | 5 | `create` | 1 for a Creation that gives no CP |
| Building / upgrading a building | 5 | `build` | |
| Opening a parcel | 5 | `expand` | |
| Photo counted for a quest | 2 | `photo` | 0 for photos outside the quota |

What gives no EP: moving, rotating, colors, terrain painting/height, changing outfits, browsing menus, the Free Workshop, buying/selling.

**Pool model.** For each raw material type `r` there is a regeneration pool: `acc[r]` (accumulated EP) and `T[r]` (EP cost of 1 charge). Charges are distributed to individual nodes.

```
olay: eylem(EP = e, kategori = c, kaynakTürü = r_a veya yok)
  effort += e
  her ham malzeme türü r için:
      eğer c == harvest ve r == r_a: atla          // a type cannot regenerate itself
      acc[r] += e
      döngü: acc[r] >= T[r] iken
          n = r türünden, şarjı < azami olan noktalar içinde en az şarjlı (eşitlikte en küçük uid)
          n yoksa: acc[r] = T[r]; döngüden çık      // at most 1 charge is held back, no accumulation
          n.şarj += 1; acc[r] -= T[r]
  ilhamTazeliği: c != activity ise accIlham += e; her 5 EP'de 1 şarj (tavan 6, fazlası birikmez)
  istek: accIstek += e; her 20 EP'de boş yuva varsa 1 yeni istek (yoksa accIstek 20'de tutulur)
  pazarRafı: her 150 EP'de raf yenilenir (§3.10)
```

English reading of the pseudo-code above:

```
event: action(EP = e, category = c, resourceType = r_a or none)
  effort += e
  for each raw material type r:
      if c == harvest and r == r_a: skip          // a type cannot regenerate itself
      acc[r] += e
      loop while acc[r] >= T[r]:
          n = among nodes of type r with charge < max, the one with the fewest charges (ties: smallest uid)
          if no n: acc[r] = T[r]; exit loop          // at most 1 charge is held back, no accumulation
          n.charge += 1; acc[r] -= T[r]
  inspirationFreshness: if c != activity then accInspiration += e; 1 charge per 5 EP (cap 6, no overflow)
  request: accRequest += e; every 20 EP, 1 new request if a slot is free (otherwise accRequest is held at 20)
  marketShelf: the shelf refreshes every 150 EP (§3.10)
```

**Charge costs and the exploit bound**

| Type | T (EP / charge) | Yield per charge |
|---|---|---|
| wood | 6 | 1-3 (docs/23) |
| stone | 6 | 1-3 |
| fiber | 6 | 1-3 |
| clay | 8 | 1-2 |
| metal | 10 | 1-2 |
| crystal | 16 | 1 |

Convergence condition (checked by the validator at build time): for a player who only gathers, the total charges one gathering action produces in the other types must be less than 1: `max_r( sum_{s != r} 1/T[s] ) < 1`. With the values above the largest sum is 0.725 (when gathering crystal: 1/6 + 1/6 + 1/6 + 1/8 + 1/10). Result: a "gather only" loop dies out geometrically; a player starting from full stock can extract at most `1 / (1 - 0.725) = 3.6` times the charges, and then has to do something else. This is what sets the pace: **to gather, you have to build, produce and explore.**

**Invariants:** `acc[r]` never exceeds `T[r]`; a node's charge never leaves `[0, max]`; no counter advances while the app is closed (the clock is never read); a node that is stored/in inventory receives no charges but keeps the ones it has.

### 3.9 Storage caps

Materials are in three groups: common raw (wood, stone, fiber, clay), rare raw (metal, crystal), processed (planks, brick, fabric, glass). The cap is per material.

| Storehouse | AS gate | Common raw | Rare raw | Processed |
|---|---|---|---|---|
| None (L0) | 1 | 30 | 10 | 15 |
| L1 | 4 | 60 | 20 | 30 |
| L2 | 7 | 100 | 35 | 50 |
| L3 | 12 | 160 | 60 | 80 |
| L4 | 18 | 250 (specialty group +80) | 100 | 125 |
| L5 | 23 | 400 (specialty group +80) | 160 | 200 |

This table is the authoritative source for storage caps; docs/11 repeats the same values (G0 decision). "Specialty group": the material group chosen by the Storehouse L4 specialization (docs/11).

Rules:
1. At the cap, gathering/processing does not start; no charges or inputs are consumed; visual: a full jar pictogram + a hint pointing to the Storehouse building (docs/23 §5).
2. Refunds (removal, undo) **can exceed** the cap; the overflow stays in stock, and new intake is closed until it falls below the cap. The player never loses materials from a refund.
3. Materials received as quest/request rewards can also exceed the cap.
4. **60% rule (content validator):** any single cost row (the amount of a single material required for a building, upgrade, recipe or parcel) cannot exceed 60% of the storage cap at the AS where that content unlocks. Content that exceeds it breaks the build (the "impossible progression" class is closed statically).
5. Building material budget guideline (docs/10-11 use this band): construction totals `8 + 2 * aç` units, 1-2 materials; upgrade to L totals `12 * L * (1 + aç/10)` units, 2-3 materials.

### 3.10 Conversions and the Market

| Conversion | Allowed via | Rate |
|---|---|---|
| Materials -> Coins | Market (AS 13) | `ceil(v * g(AS) * 0.25)` |
| Coins -> materials | Market shelf | `ceil(v * g(AS) * 2)`; buy/sell spread 8x |
| Raw -> processed | Crafting (docs/22) | Recipe |
| Event tokens -> Coins | Only when the event ends, automatically | `r5(5 * g(AS))` |
| Pearls -> anything | **None** | - |
| Coins -> Inspiration / Pearls | **None** | - |
| Processed -> raw | **None** | - |

**Market shelf.** The shelf refreshes every 150 EP (not per calendar day). On the shelf: 20 units of each common raw material, 6 of rare raw, 10 of processed + 3 special products from the rotating merchant (decor recipe, color variant, skin; `r5(80 * g(AS) * 2.5)`). Unbought stock does not accumulate. Selling has no limit, but the sell price is low (a valve).

**Cosmetic packs (eco4, A5 sink).** The shelf (Market L3 "order") has 4 more processed items: Paint pack, Pattern stencil, Seed pack, Flower pack (`res.proc.paint_01`, `pattern_01`, `seedpack_01`, `petal_01`; `sellCoin` 5, 48 units per cycle, Storehouse cap 12-120). The purchase price scales with AS at the usual material rate (`ceil(5 * g(AS) * 2)` = `10 g(AS)`); each pack turns into one copy of a decor item via its `rcp.cosm.*` recipe (station Market L3, `craft.make`) and is consumed (sign, rug, daisy bed, flower). If the copy is removed, the pack is refunded under the usual rule (plan §3.8); a refunded pack is reused or sold at the Market at the `0.25` rate, so the Coin sink is ~87% of the purchase price. Can be bought repeatedly and is purely cosmetic: it gives no Coins/materials/CP/Inspiration (copy placement CP follows the usual copy rule, no CP beyond the first type), there is no pay-to-win advantage (A9), and no penalty for children (buying is not required and locks no goal). Collection: `col.material.cosmetic_01` is a reward-free page (the V-K09 limit of 43 rewarded pages is preserved). Simulator bot model: `cosmetics` (config.ts).

### 3.11 Inflation valves

| # | Valve | Mechanism |
|---|---|---|
| 1 | Exponential parcel cost | `1.35^n`; the largest Coin sink |
| 2 | AS-indexed prices | Catalog, Market and skin prices grow with `g(AS)`; old Coins melt away on new content |
| 3 | Buy/sell spread | 8x; a material buy-sell loop loses 87.5% per round |
| 4 | Income rate cap | Requests are tied to EP (20 EP / request, 3 slots); Coin production is limited by effort |
| 5 | Storage cap | Stockpiling is limited; surplus materials only turn into Coins at a low rate |
| 6 | Rotating merchant | High-priced, purely cosmetic products that change with each shelf refresh |
| 7 | Building skins and specialization changes | Optional, repeatable cosmetic sink |
| 8 | One-way units | Pearls and Inspiration convert into nothing; tokens convert only at the end, at a low rate |
| 9 | CP quotas | Repeatable actions give limited CP per AS; you cannot grind your way up in level |
| 10 | Peak rule | Remove-and-replace and copy spam produce neither CP nor EP |

Tracking metric: `wallet / cheapest open Coin goal`. Healthy band 0.3-3. Simulator alarm §3.12 A5.

### 3.12 Economy simulator (`tools/econ-sim`)

**Definition.** A CLI that runs the economy, progression, crafting, quest and resource systems of `packages/core` headless (without render/UI). Instead of a player, a **policy** (a decision-making bot) produces commands. Clock and RNG are injected (K9, plan §7.2); the same seed gives the same result. The simulator does **not** carry its own copy of the rules: it uses the real `core` code and the real content pack.

**Inputs**

| Input | Source |
|---|---|
| Content pack | `packages/content` build (building, recipe, quest, collection, event, purchase definitions) |
| Economy constants | `content/economy/econ.constants.json` (§4) |
| Profile definition | `tools/econ-sim/profiles/*.json` |
| Policy | `tools/econ-sim/policies/*.ts` |
| Action time model | `action-times.json`: mean duration and deviation (s) of each command; updated from playtests |
| Run settings | seed list, run count (default 500), horizon (default 180-day Monte Carlo; **long-horizon run** `aktif` 730 days, `gundelik` 1,825 days, run count 100) |
| Release calendar | on the long horizon, the day content packs go live: 1.1 and 1.2 within the first 90 days (docs/54), 1.3 at 365, 1.4 at 547 (plan §10.2); each release brings its own AS/parcel cap |

**5 profiles (plan §3.8)**

| Profile | Session pattern | Participation | Purpose |
|---|---|---|---|
| `yeni` (new) | Single session, 60 min, output at minute resolution | - | First 10/30/60 min targets; tutorial economy |
| `gundelik` (casual) | 2 x 10 min per day | 70% of days | Grind wall; achievement threshold ceiling; AS 40 in 4-5 years (§3.4) |
| `aktif` (active) | Day 1 4 h; then 3 x 30 min | 90% | Reference curve (§3.4); AS 40 in ~2 years |
| `odeyen` (paying) | `aktif` + Founder's Pack on day 1, then 1 pack per month | 90% | Pay-advantage check |
| `odemeyen` (non-paying) | `aktif`, no purchases | 90% | Comparison baseline for `odeyen` |

Each profile is run separately with these policies: `dengeli` (balanced; default), `dekorator` (decorator; placement and Creation first), `insaatci` (builder; building/upgrade first), `koleksiyoncu` (collector), `eniyileyici` (optimizer; greedy choice of highest CP/effort), `minimal` (ages 4-6: only places, gathers, follows the quest bubble), `gorevsiz` (no-quest; never claims a quest reward; proves that quests lock nothing, docs/27), `maraton` (marathon; a single uninterrupted 8 hours, greedy).

**Outputs** (CSV per run + aggregate JSON + HTML report)

1. AS curve: median, p10, p90 by net time and calendar day; day of reaching the release cap and number of days spent at the cap.
2. CP share by channel; split of AS 21+ CP into new type / repeat (with novelty multiplier).
3. Coins: wallet, cumulative income/expense, source and sink shares, `wallet / cheapest goal` ratio.
4. Materials: stock, rate of hitting the cap, **bottleneck resource** (the unit that blocks the cheapest open goal the longest).
5. Unlock interval distribution (net time between two "meaningful unlocks"; definition §3.13).
6. Milestone times (each building, each parcel, first Creation, first animal, L4, L5).
7. Inspiration: share of time spent at the cap, research completion curve.
8. Pearl supply and catalog coverage ratio.
9. Static audit report (convergence condition, 60% rule, Inspiration cap rule, dead end).

**Alarm thresholds** (any one breaks CI; gate G7)

| Code | Alarm | Threshold |
|---|---|---|
| A1 | Curve deviation | `aktif/dengeli` median AS outside +-15% of target at the §3.4 checkpoints (+-20% for rows banded in the §3.4 note); 90 days and beyond in the long-horizon run |
| A2 | No progress for 48 hours | In any profile, 0 meaningful unlocks (§3.13) in a 48-hour calendar window with at least 2 sessions played. An AS increase is not required: in late game an AS takes months, unlocks come from new types. If the player is at the release cap and has consumed all new types of that release, the window does not count; A15 applies instead |
| A3 | Grind wall | Unlock interval p90: > 10 min for AS < 10; > 20 min for AS 10-19; > 45 min net time for AS 20+ (not counted at the cap with new types exhausted) |
| A4 | Single-session burn-through | Any of the §3.13 limits |
| A5 | Inflation | Median `wallet / cheapest open Coin goal` > 3 for more than 20% of played time; or median wallet per AS grows faster than `g(AS)` over 5 consecutive AS |
| A6 | Bottleneck | A single unit is the bottleneck for more than 40% of blocked time |
| A7 | Storage waste | More than 25% of gathering attempts hit the cap |
| A8 | Channel dependency | Share of a single CP channel > 55%; or the `dekorator`/`minimal` policy cannot reach AS 13 in 30 days, or `dengeli`/`insaatci` cannot reach AS 25 with 1.0 content |
| A9 | Pay advantage | Median AS difference between `odeyen` and `odemeyen` > 1% on any day |
| A10 | Inspiration pile-up | Inspiration at the cap for more than 50% of played time |
| A11 | Achievement grind | Any achievement counter fills later than 30 days in the `gundelik` profile |
| A12 | Dead end (static) | A state where no open goal can be met is reachable; or a violation of the 60% rule / convergence condition / Inspiration cap rule |
| A13 | First hour | `yeni` profile below AS 3 / 5 / 7 (p25) at 10 / 30 / 60 min, or time blocked by Coins > 2 min |
| A14 | Event access | `gundelik` profile cannot get the whole shop within the event window; or `maraton` gets more than 60% of the shop on the first day (docs/28) |
| A15 | Release cap balance | On the long horizon `aktif/dengeli` reaches a release's cap in less than 30 days after that release ships and stays at the cap for > 120 days until the next release; or a release's new CP supply is below 85% of the §3.1 release supply table |
| A16 | Lifetime target | `aktif/dengeli` reaches AS 40 before month 20 or after month 28; `gundelik/dengeli` reaches AS 40 before month 42 or after month 60 |
| A17 | Leveling by grinding | In the `eniyileyici` policy, > 10% of CP earned at AS 21+ comes from repeat (novelty-multiplied) events; this means the novelty multiplier is not working |

**Simulator status (2026-10-25 eco4 + parsel1b, `standart` mode, seed 20261001; report `docs/sim/rapor-2026-10-25-parsel.md`, previous `docs/sim/rapor-2026-10-25.md`).** 16 of 17 alarms green; only A5 is red (root cause and numbers in "Known gap"). Closed in this round:

- **A3 (grind wall) and A2 (no progress for 48 hours): intermediate unlocks.** The root cause was two separate things. (1) Unlock density: in eco3, meaningful unlocks were only rare events such as building, research, recipe, AS level-up; color, pattern, decor variant and part type did not count as unlocks. Now at every progress point step (`P = Effort Points + 0.2 x CP`; 20 points for AS < 10, 22 for 10-19, 25 for 20-36, 14 for 37+) a small unlock ("a new selectable thing") arrives; the step's release gate is mapped with `granular.refPath` (it does not open before the release with that AS cap ships, it is not tied to AS: cosmetic, grants no power). Total 7,072 steps (~3.9 / day over 5 years): 1.0 = 858, 1.1 = 445, 1.2 = 1,383, 1.3 = 1,260, 1.4 = 3,126. Why not CP alone: a material-gathering session gives 0 CP (CP/hour swings between 230 and 1,300; a 20-minute window can bring 0 CP); Effort Points rise with every action; counting the two together keeps the interval proportional to play time. Measurement: A3 active AS < 10 / 10-19 / 20+ p90 12.6 / 23.1 / 88.6 -> 6.8 / 6.2 / 9.6 min (casual 13.7 / 21.3 / 35.2 -> 6.9 / 6.6 / 7.9). (2) False "open but slow goal" window: at AS 39-40 the casual bot chose only low-CP "grind" goals (copy, Creation) and never completed the single new-thing goal (parcel milestone, ~3 h of materials); because the goal counted as "open", exhausted days entered the window (long casual run: 875 windows). When the bot is at the release cap or at AS >= 38, among goals with CP value < 30 it now heads for the cheapest new-thing goal (`policy.grindValue`, `chaseFromAs`; a child following the open project). Measurement: A2 casual 100% -> 1% of runs (22.4 -> 0.0 windows), active 91% -> 0%, long casual 100% -> 7% (875 -> 0.1).
- **Data counterpart (content).** The 858 steps of 1.0 were distributed over decor variants in the real content: of the 1,124 variants in `defs/deco`, each family's first variant (177) is open from the start, the remaining 947 are locked with `unlock: { type: "progress_gte", value }` (thresholds 1-20,285, at most 1.1 variants / step; generator `tools/econ-sim/src/gen-unlock-steps.ts`, its output is deterministic). New condition `progress_gte` (total Effort Points + floor(CP / 5), docs/47); core placement rejects a locked variant with `locked` (`placement`); compiler V-U01: only on a variant and with a threshold not above 20,304 (AS 25). Content count unchanged (no new decor definition). **Authoring load (release content):** each of the 1.1+ releases must bring the step count above (445 / 1,383 / 1,260 / 3,126) as variants, colors, patterns or part types; the real content does not have this volume yet (docs/54).
- **A5: Market cosmetic sink (partial).** 4 cosmetic materials and their recipes were added (§3.10); the simulator bot spends 7% of the Coins it earns on these packs (casual too). Ratio > 3 time 90% -> 84%, consecutive AS 8 -> 8: stays red (reason below).

Before -> after (active/balanced, `standart`): A2 red -> green, A3 red -> green, A5 red -> red (90% -> 84%); A1, A4, A6-A17 stayed green (A16: active month 21.3, casual month 50.1; A15 1.2 drought 91 -> 99.5 days; A10 Inspiration at cap 26% -> 31%; A4 last/first 2 h rate 0.17 -> 0.31).

**Previous round (2026-10-24 eco3, report `docs/sim/rapor-2026-10-24.md`).** 14 of 17 alarms green, 3 red (A2, A3, A5). At the start of the round 5 were red (A2, A3, A4, A5, A13). Closed in this round:

- **A4 (root cause: the simulator's charge cost).** The simulator took the wood/stone/fiber `T` as 5; the content nodes (`packages/content/defs`) and the §3.8 table say 6. The simulator was set to 6: marathon AS 16 -> 13, last/first 2 h unlock rate 0.81 -> 0.17, consumed unlocks 20% -> 9%. So measurements were ~20% faster than the game; now they match the game. Side effect (outside alarms): parcel count on day 1 7 -> 6, on day 30 17 -> 13 (docs/09 §6 target 9 and 16; outside +-15%; closed with parsel1b, below); A3 active AS < 10 and 10-19 p90 10.6/20.5 -> 12.6/23.1 min.
- **A13 (first-hour curve).** AS 6 and 7 thresholds lowered by 6% and 10% (core `AS_THRESHOLDS`, §3.3 table): minute 60 p25 AS 6 -> 7; minutes 10 and 30 unchanged, AS 8+ thresholds unchanged. Why the threshold: at minute 60 CP was ~1,560 (target 1,660); the first hour is limited by wood (starting wood +20 -> minute 30 AS 6, A1 red) and very sensitive to Creation CP (base 85 -> 52%, 100 -> 89% of runs at AS 7), but Creation CP changes the whole game.
- **A16/A15 margin.** `catalog.lateGateBack` 6 -> 8 (AS gate range of 1.1+ content [previous cap - 8, new cap]): casual AS 40 month 57.5 -> 47.7 (upper limit 60), 1.2 content drought 117 -> 91 days (limit 120), casual A2 windows 30 -> 22.

Before -> after (active/balanced, `standart`): A2 casual 18.7 -> 22.4 windows/run (red); A3 active 10.6 / 20.5 / 93.6 -> 12.6 / 23.1 / 88.6 min (red); A4 AS 16 / 0.81 -> 13 / 0.17 (green); A5 92% -> 90%, consecutive 8 -> 8 (red); A13 minute 60 p25 AS 6 -> 7 (green). A1, A6-A12, A14-A17 stayed green (A16: active month 21.2, casual month 47.7).

**Tuning knobs** (`tools/econ-sim/src/config.ts`, no effect by default; experiments via `--ayar '{...}'`): `income.mul` (Coin multiplier per source: gorev/kesif/oneri/pazar, i.e. quest/discovery/suggestion/market), `market.botBuysRefined` (bot buys planks/brick/fabric/glass from the Market shelf), `building.priceBeta` (ties L3+ upgrade cost to the gate AS with `(g(kapı)/g(aç))^beta`), `building.l6Gate`/`l7Gate` (L6/L7 gate formula), `pages.lateDecorPerPage`, `as.early` (AS threshold multipliers). With eco4: `granular` (intermediate unlocks: `cpWeight`, `epPerStep`, `refPath`), `cosmetics` (Market cosmetic sink: `share`, `reserveMul`, `horizonSec`, `products`, `perCycle`, `unitBase`, `minPazarLevel`), `policy` (`grindValue`, `chaseFromAs`).

#### Known gap

Only one alarm has not closed: **A5 Inflation** (ratio > 3 time 84%; 81% after parsel1b (slightly better, not closed), target <= 20%; consecutive AS where the wallet grows faster than g(AS): 8 (AS 3-10), target < 5). `standart`, active/balanced.

| Cause | Number |
|---|---|
| The "cheapest open Coin goal" is most often an old upgrade waiting for materials; the wallet stays at multiples of it. The largest share of ratio > 3 time comes from these stale goals (active, 5 runs): Storehouse L2 (320 Coins, wood 16 + stone 10 + planks 4) ~860 min, Garden L3 ~430 min, House L4 ~365 min, Observatory L4 ~210 min. These goals wait not because of Coins but because of wood (AS 11-15) and brick/planks; the bot ranks them low | Wallet at AS 4 / 7 / 10 / 13 / 16 / 19 / 22: 735 / 2,380 / 7,831 / 14,968 / 26,020 / 51,712 / 112,584 Coins; cheapest open goal 150-3,800 |
| The ratio depends not only on scale but on composition. Growing the sink (bringing the wallet down to 3 times the cheapest goal) makes Coins the binding unit and breaks A6 / A8 / A16 / A15: A5 and A6 sit on the same curve | Experiment table below |
| 8 consecutive AS (3-10): the wallet grows >1.18 times per AS; the first-hour budget (§3.5) is deliberately close to Coins, but there is no sink at AS 4-10 (Market at AS 13) | AS 5 -> 6 ratio 1.20 (1,230 -> 1,480); a single ~100-Coin spending chain would break it; the 270-Coin 6th parcel (AS 6) is taken only after 1 hour in the bot's priority |

eco4 experiment table (active/balanced 180 days, 30-100 runs, same seed; "Coin share" is A6's unit share, threshold 40%):

| Setting | Ratio > 3 time | A6 Coin share | Side effect |
|---|---|---|---|
| No sink (eco3) | 90-99% | 0% | - |
| Cosmetics, no budget (reserve only) | 17-18% | 61-69% | casual reaches AS 40 in 5 years in only 6% of runs (A16), frozen AS 24 (A8), 1.2 drought 201-240 days (A15), A6 red |
| Cosmetics, 60% of income | 29-30% | 59% | A6 red |
| Cosmetics, 35% of income | 48-50% | 32-36% | frozen AS 24 (A8), casual AS 40 3% (A16) |
| Cosmetics, 15% of income | 71% | - | frozen balanced AS 24 (A8) |
| **Cosmetics, 7% of income (eco4 default)** | **84%** | **6%** | 16 alarms green |
| Bot that moves stale goals forward by age (`ageBoost`, reverted), no sink | 27-35% | 18-20% | frozen AS 22 (A8), active does not reach AS 40 (A16), A4, A10, A11, A14, A15 red |
| Income x0.5 (requests) + cosmetics | 17-24% | 43-69% | A6 red |
| Parcel table: less wood in early rows (docs/09 §3.4 rows 5-8) | - | - | day 1 parcels 6 -> 8, but casual reaches Good Neighbor 12 requests on day 38 (A11 red); the simulator was insensitive to the Coin formula and the AS gate (parcel counts did not change). **Solved: parsel1b (below)** |

eco4 second round: material bottleneck knob (path a; active/balanced `standart`, same seed; baseline: 84% / consecutive 8). The real blocker of the stale goals was measured: shares of ratio > 3 time: Storehouse L2 (wood 16) ~570-860 min, Garden L3 (planks 6, wood 16) ~250-430 min, House L4 (brick 10) ~310 min; AS range 2-19 100%, AS 20+ partly. Tried:

| Knob | Ratio > 3 | Consecutive AS | Other alarms |
|---|---|---|---|
| L2-L4 building cost: brick/planks x0.7 | 75% | 8 | A8 red (frozen AS 24) |
| L2-L4 wood x0.5, brick/planks x0.6, fabric x0.7 | 60% | 8 | A2, A8 red (casual/frozen edge values) |
| L2-L4 wood x0.4 (+ stone x0.8) | 57% | 4 | A1 (curve too fast), A8, A15 red |
| Planks recipe 2 wood -> 2 planks (docs/22 #1) | 89% | **4** | only A5 red; but 4 `craft.test` tests and docs/22 change |
| Brick recipe 2 clay + 1 stone -> 2 brick | 84% | 8 | A15 red |
| Grove wood yield +1 (every level) | 87% | 4 | A8, A11 red (at the noise edge) |
| Parcel rows 5-8 less wood + planks x2 | 89% | 4 | day 1 parcels 8, A11 (Good Neighbor 12 requests > day 30) red |
| **Parsel1b (below): parcel cost from wood to Coins + bot steering** | **81%** | 8 | 16 alarms green (all except A5); 5 parcel checkpoints in band |

Reading: material cost and supply bring ratio > 3 time down from at most 90% to 57%, and every attempt breaks one of the curve/edge alarms (A1, A2, A8, A15); getting the ratio to <= 20% needs the wallet to drop to 3 times the cheapest open goal, that is, Coins must be binding (which breaks A6). No single knob is enough; doubling the planks recipe output closes the consecutive-AS criterion (4 < 5) and leaves the other alarms green, but does not close the ratio share; it was not applied so as not to change game content (docs/22, `craft.test`) without closing A5. Parcel counts, with the same knob (rows 5-8 wood), only pull day 1 up to 8; days 7 and 30 stayed dependent on the Master's Hut/KT1 and bot priority.

Conclusion: A5 and A6 pull the same knob; the ratio cannot be brought to <= 3 unless the Coin unit alone is binding, because the old, low-priced upgrades in the open goal list (waiting for wood/brick) stay very cheap relative to the wallet. The fix is a product decision: (a) the upgrades at AS 10-19 waiting for wood/brick get completed quickly (number of resource nodes: Garden/Grove L2-L3; share of wood in the first 3 hours), or (b) the A5 criterion limits "cheapest open goal" to goals whose materials are ready (threshold unchanged, definition changes). The cosmetic sink is ready as data and modeled in the simulator; raising its share does not close A5 and breaks A6 / A8 / A16.

**Parcel counts (parsel1b, 2026-10-25): docs/09 §6 targets met.** The previous "gap outside alarms" (docs/09 §6 "Known gap"): 30 min 4, 1 hour 4, 1 day 6, 7 days 8, 30 days 13. Root-cause measurement: (a) because the bot's parcel goal gives no CP, its value (`ub + 30` = 90) stays below building/upgrade goals (CP 100-300); even with lower raw cost the 5th parcel opens at ~minute 128, and without support KT1 does not finish by day 7; (b) a raw unit (wood = stone = fiber) is ~64 s of play time; a parcel cost of 10-20 units means 10-20 minutes of gathering, and in the first hour that time goes to AS (A13); (c) the bot did not build the Master's Hut (AS 10) even in 6 hours, and KT1 (wood 20 + planks 10 = ~40 wood) was not completed in 13 hours; (d) Coins pile up to around ~15,000 on days 1-10, so a Coin price only binds when it exceeds the wallet. Applied:

| Knob | Value | Reason |
|---|---|---|
| Raw cost (rows 5-8, 10-13, 15) | rows 5-8 without wood (stone + fiber), 5th parcel stone 2 + fiber 2; rows 10-15 halved | 1 hour / 1 day counts; A13 minute 60 AS 7 |
| Coins n = 2..14 | 690 / 1,100 / 1,650 / 2,450 / 3,450 / 4,600 / 5,950 / 7,500 / 9,250 / 11,000 / 13,000 / 15,000 / 16,500 (formula 360-13,500) | leaves wood and stone to requests/buildings; protects A11 (when Coins bind, the bot fulfills requests); mid-game Coin sink |
| KT1 delivery | wood 6, stone 14, fiber 10, planks 2 + component planks 2 (before: wood 20, stone 16, planks 6 + planks 4) | day 7 |
| Bot (VARSAYIM, assumption) | `policy.parcelBoost` 100 (first 3 parcels), `ktBoost` 300 (KT1 only), `ustaBoost` 1500 (when the Master's Hut level is not enough for a KT) | bot acts like a player: pull of new area, visible KT card, removing the "Master's Hut required" block |

Before -> after (`aktif`): 30 min 4 -> 5, 1 hour 4 -> 6, 1 day 6 -> 8, 7 days 8 -> 11, 30 days 13 -> 18, 90 days 25 -> 25, 6 months 27 -> 27 (target 5 / 6 / 9 / 12 / 16 / 22 / 26). Knobs tried and dropped (same seed, alarm breakage):

| Knob | Parcels (30 min / 1 h / 1 d / 7 d / 30 d) | Broken |
|---|---|---|
| Raw cost only (no bot support, Coin formula) | 5 / 5 / 8 / 8 / 18 | A5, A8, A11 red (casual 9 requests on day 30) |
| + bot support for all parcels (not limited to first 3) and all KTs | 5 / 6 / 8 / 12 / 19 | A4 (marathon AS 16, last/first 2 h 1.04), A8, A11, A15 |
| KT support 200 only, for all KTs (not limited to KT1) | 5 / 5 / 8 / 10 / 19 | A8, A11, A15 (1.2 content drought 88 -> 235 days: parcels reach the AS gate early, the bot waits) |
| Coins n = 2..17 plateau 16,000-44,000 | 5 / 6 / 8 / 11 / 17 | A2 (active: 48-hour window without unlocks in 10-26% of runs), A8 (frozen AS 24.5) |
| Coins n = 2..14 full scale (800-17,500; ~1.3 times the chosen values) | 5 / 6 / 8 / 11 / 18 | A8 (frozen balanced AS 24.5 < 25) |
| Raw cost + Coins 60,000 (n >= 9) | 5 / 6 / 8 / 11 / 14 | on day 30 Coins only bind at a price above the wallet (wallet ~100,000 on day 20) |

Reading: day 30 (47.5 h) is limited by the AS gate (19th parcel at AS 22); to reach the target of 16, Coins or materials must be binding, but when Coins bind (60,000) it drops to 14. Solution 18 (upper band 18.4). Day 1 is 8 (lower band 7.65): the 9th parcel is KT1, and KT1 finishes only around hour ~7. These are fine-tuning topics for future content tuning (KT1 component, rows 11-15); alarm thresholds and docs/09 targets did not change.

Gaps outside alarms (2026-10-23):

- **Core CP sources: Creation and Photo closed (2026-10-24).** `creation.finish` now produces CP and EP through derived commands (`packages/core/src/systems/creation/rewards.ts`): `65 + 5*min(yeniTür,10) + 10*[parça >= 10]` (yeniTür = new part types, parça = parts; at least 3 parts), order multiplier 1-10 100% / 11-30 50% / 31+ 20% (floor 5), identical part multiset 0 CP, a single evaluation per Creation (an open-finish loop gives no second reward), a new part type counts only as `5*yeniTür` in the formula (the separate `cp.part.first` reward was removed, removing double counting), the AS 21+ novelty multiplier applies (class = dominant family + size), `creation.finish.context = "free"` gives no reward, EP 5 (a Creation that gives no CP: 1, once). State is kept in `uniqueSeen` key ranges; undo takes the CP back. Discovery (30 CP + 3 EP) was already wired in `expansion`. The "eco2 bridge" in `economy-loop.test.ts` was removed; the bot finishes a Creation once decor is done. `cp.photo`: the first 3 shots saved at each AS give 30 CP (`photo.record`; slot key `AS*4 + order`, the quota resets by itself when AS changes; `atelier` does not count). **Open:** no novelty multiplier (AS 21+) for photos, because the record does not keep a photo quest/theme ID; there is no finish entry from the Free Workshop in the game yet (the editor session takes `context`; once the entry is added it sends `"free"`). Simulator: the separate `cp.part.first` yield was removed (`engine.creation`). Measurement after (2026-10-24, `standart`, same seed): still 5 red (A2, A3, A4, A5, A13), no new red. Changed: A3 active AS < 10 p90 14.9 -> 10.6 min (threshold 10); A4 last/first 2 h rate 0.71 -> 0.81; A5 ratio > 3 time 89% -> 92%; A16 casual AS 40 median month 43.7 -> 55.5 (green, upper limit 60; with double counting gone and type CP and the photo quota weighing more, the casual profile slowed down; must be watched); A17 repeat share 8% -> 7%.
- **`catalog.lateUnitPow` is not wired.** The unit-cost scale of late-release decor (the fourth parameter of `synthCost`) is not applied; measurements are unscaled. If it is wired, A15 and A8 must be measured again.
- The release content drip (`versions[].drip`, `avail`) works in the simulator; it is the most natural tuning point for the A2 fix.

Static audit finding (not an alarm): coverage ratio 1.0 = 1.15 and 1.1 = 1.16 (< 1.2). The release CP supply targets (§3.1) were computed with the old thresholds; they must be recomputed when the thresholds change.

### 3.13 "Single-session burn-through" and "grind wall" checks

**Meaningful unlock** = one of these events: AS increase, **intermediate unlock** (new color, pattern, decor variant or part type at a progress point step; §3.12), new building, upgrade, parcel, research node, new recipe, collection page, first animal friendship, story step, new discovery, new part family, Island Notebook milestone (after AS 40).

**Grind wall (A3, A2).** Target rhythm (plan §3.8): a meaningful unlock every 5-10 minutes. Thresholds are in the alarm table. When a wall is found, the report gives: the AS of the wall, the blocking unit, the costs of the goals open at that moment, and the suggested fix order (1. lower the material budget, 2. lower `T[r]`, 3. move the AS gate earlier, 4. raise the reward).

**Single-session burn-through (A4).** The `maraton/eniyileyici` policy in a single 8-hour session:

| Metric | Limit | Rationale |
|---|---|---|
| AS reached | <= 15 | The reference player is at AS 15 after 13 hours (7 days, §3.4); a greedy bot must not exceed that in 8 hours |
| Unlock events consumed | <= 45% of the 1.0 total | Half of the content must not be finished on the first day |
| Moments with no open goal | 0 | The bot must never fall into a "nothing to do" state |
| Unlock rate, first 2 hours vs last 2 hours | last / first <= 0.5 | The brake must be working (the curve flattens) |
| Materials earned by the gathering loop alone | not more than full-charge stock x 3.6 | Runtime check of the convergence condition |

The two checks work against each other: when the valves are tightened A3 fires, when loosened A4 fires. Content is locked only when both are green together.

### 3.14 Paying / non-paying separation

1. Paid pack content (`source: "iap"`): CP 0, does not count toward reward-bearing collection pages, its own "pack page" gives only a stamp (docs/26).
2. Copies of paid decor and special parts carry **the same material cost as their free equivalents**; at purchase time 2 gift copies of each object are given (so the child does not have a "I bought it but I can't place it" moment).
3. Paid content gives EP by the same rule as other objects (peak rule).
4. No paid product gives Coins, materials, Inspiration, storage capacity, charges, AS or research.
5. Alarm A9 proves on every build that this rule is not broken.

### 3.15 Income and spending map (verified in game)

`packages/testkit/src/economy-loop.test.ts` proves, starting from a new profile, with player commands only and with real content, that these paths fire. Power is not sold for money; there is no Pearls -> Coins; basic parts are free; nothing arrives with the clock.

| Direction | Path | Command / source | In test |
|---|---|---|---|
| Income | Starting gift (Coins + raw materials) | `qst.tutorial.house_01` `onStart` | yes |
| Income | Tutorial and building quests (Coins, some give wood) | `quest.claim` | yes |
| Income | Gathering (tree, rock, Garden fiber) | `gather.collect`; Effort Points refill the charge | yes |
| Income | Crafting (planks, bench, brick, fabric) | `craft.make` | yes |
| Income | Visitor/resident request (Coins + 3 EP) | `npc.offerRequest`, `npc.completeRequest` | yes |
| Income | Market sale | `market.sell` | yes |
| Income | Daily suggestion | `quest.refreshDaily`, `quest.takeDaily` | yes |
| Income | Activity (Inspiration) | `life.doActivity` | yes |
| Income | Discovery (Coins, CP, 3 EP) | `island.claimDiscovery` | code path, in expansion tests |
| Income | Event token, collection page | `event.*`, `collection.claimPage` | in event/collection tests |
| Spending | Building construction and upgrade | `building.build`, `building.upgrade` | yes |
| Spending | Decor (recipe: materials + small Coin amount) | `island.placeObject` | yes |
| Spending | Parcel | `island.unlockParcel` | yes |
| Spending | Research (Inspiration) | `research.unlock` | yes |
| Spending | Market purchase, rotating merchant recipe | `market.buy` | yes |
| Spending | Market cosmetic pack (bought repeatedly, consumed by recipe) | `market.buy` + `craft.make` (`rcp.cosm.*`) | `res.proc.paint_01` etc.; `economy-loop` Market purchase path |

Effort Points sources (matched with the §3.8 table): building construction/upgrade 5, crafting, activity, research 3, **new-type decor placement 1, request completion 3, discovery 3, parcel unlock 5** (the last four were added in this release; before that only the first four existed).

Balance changes (per the docs/sim report): Request reward was `r5((20 + 6 AS) z)`, now `r5((40 + 12 AS) z)`; `g(AS)` base 1.20 -> 1.18 (simulator only); mini-game round `r5(10 g)` -> `r5(3 g)`; event token 5 -> 3; daily suggestion 15 -> 8; Inspiration refresh 5 EP -> 10 EP; research tier IV/V 110/160 -> 140/200 (VI/VII 240/290); `lateGrowth` 1.10 -> 1.0985 -> 1.097 (eco2 round 2: so the casual AS 40 target does not fall below month 42, A16; together with core `progression.ts`); request arrival 15 EP -> 20 EP (A5); upper achievement tiers: zanaatkar (craftsman) 24 -> 15, iyi_komsu (good neighbor) 50 -> 44, ada_buyuten (island grower) 11 -> 9. Decor `cpValue`: the first 20 hand-written decor items were corrected to 15 / 20 by size class (docs/24 §3.1).

## 4. Data

Schemas are in docs/47 (`Currency`, `Resource`, `EconomyConstants`, `Wallet`, `ProgressionState`). Fields this file adds:

**`content/economy/econ.constants.json` (example)**
```json
{
  "ver": "1.0.0",
  "as": { "base": 50, "exp": 1.8, "lateFrom": 20, "lateGrowth": 1.10, "visibleCap": 25, "hardCap": 40,
          "versionCaps": { "1.0": 25, "1.1": 28, "1.2": 32, "1.3": 36, "1.4": 40 },
          "parcelCaps": { "1.0": 22, "1.1": 26, "1.2": 30, "1.3": 33, "1.4": 36 } },
  "sikkeScale": { "base": 1.18, "round": 5, "startWallet": 200 },
  "cp": {
    "building.place": 120,
    "building.upgrade": { "2": 150, "3": 200, "4": 260, "5": 340, "6": 430, "7": 530 },
    "place.unique": { "small": 15, "medium": 20, "large": 30 },
    "place.copyFactor": [1, 0.5, 0.25],
    "part.first": 5,
    "creation": { "base": 30, "perNewType": 3, "newTypeCap": 10, "bigBonus": 10, "bigAt": 10, "minParts": 3,
                  "orderFactor": [[10, 1], [30, 0.5], [null, 0.2]], "floor": 5 },
    "discovery": 30, "collection.page": 60,
    "request": { "cp": 15, "perAsQuota": 6 },
    "photo": { "cp": 30, "perAsQuota": 3 },
    "museum": { "cp": 10, "slotsByLevel": [6, 10, 14, 18, 24] },
    "novelty": { "fromAs": 21, "repeatFactor": 0.2, "minCp": 1 }
  },
  "effort": {
    "ep": { "harvest": 1, "place": 1, "craft.process": 1, "craft.item": 2, "activity": 2, "minigame": 3,
            "request": 3, "discover": 3, "research": 3, "create": 5, "create.noCp": 1, "build": 5, "expand": 5, "photo": 2 },
    "regenCost": { "res.raw.wood": 6, "res.raw.stone": 6, "res.raw.fiber": 6,
                   "res.raw.clay": 8, "res.raw.metal": 10, "res.raw.crystal": 16 },
    "ilham": { "charges": 6, "regenCost": 5 },
    "request": { "spawnCost": 15, "slots": 3 },
    "marketShelf": { "refreshCost": 150 }
  },
  "ilham": { "capByLibraryLevel": [100, 120, 160, 200, 250, 300], "perUseBase": 4, "researchTierCost": [20, 40, 70, 110, 160, 220, 280] },
  "storage": { "common": [30, 60, 100, 160, 250, 400], "rare": [10, 20, 35, 60, 100, 160], "refined": [15, 30, 50, 80, 125, 200],
               "maxCostShareOfCap": 0.6 },
  "market": { "sellFactor": 0.25, "buyFactor": 2.0 },
  "parcel": { "base": 200, "growth": 1.35 },
  "building": { "placeBase": 150, "upgradeBase": 200, "upgradeGrowth": 1.6 }
}
```

**Player state (economy-related fields)**
```json
{
  "progression": { "cp": 4380, "cpByChannel": { "cp.building.place": 1320 }, "quota": { "as": 12, "request": 4, "photo": 1 },
                   "creationCpCount": 7, "creationHashes": ["a1f3..."], "partsUsed": ["part.basic.block_01"],
                   "noveltyKeys": ["req.type.bench_view_01", "photo.theme.lights_01"] },
  "peakCount": { "deco.garden.bench_01": 3 },
  "effort": { "total": 1842, "acc": { "res.raw.wood": 4, "res.raw.crystal": 11 }, "accIlham": 2, "ilhamCharges": 5,
              "accRequest": 9, "accShelf": 92 },
  "wallet": { "cur.soft.sikke": 1250, "cur.play.ilham": 64, "cur.premium.inci": 12 },
  "materials": { "res.raw.wood": 41, "res.refined.plank": 12 }
}
```

AS is not stored in the save; it is derived from `cp` (single source of truth). Plausibility limits for the `integrity` field (plan §7.5): `cp <= sum(cpByChannel)`, no channel may exceed its own theoretical cap, `peakCount >= live copies`.

## 5. Error states

| State | Cause | Prevention | Detection | Recovery |
|---|---|---|---|---|
| Negative balance / stock | Two concurrent spending commands, faulty refund | Single write path; sufficiency check before the command; integers | Property-based test invariant; load validation | Clamp to 0, write to the diagnostic log, reject the command |
| CP channel exceeded its theoretical cap | Save tampering, bug | Per-channel cap | Plausibility check on load | Clip the channel to the cap; the island loads (no quarantine) |
| Stock above storage cap | Refund/reward (legitimate) or import | Rule 3.9-2 | - | Not an error; intake stays closed |
| Cost does not fit in storage | Content error | 60% rule at build time | A12 | Cannot ship; at runtime the cost is clipped to the cap and logged |
| No open goal can be met | Balance error | A12 static, A3 dynamic | In game: counter of 0 unlocks in 20 min net time (local analytics) | The quest bubble shows the cheapest goal and where the missing material is; if the Market is open, it suggests a purchase |
| EP counter overflow / corrupt `acc` | Corrupt save | `acc[r] <= T[r]` clamp | Load | Set `acc` values to 0; charges are kept |
| `g(AS)` overflow | Very large number | Coins are checked against the 53-bit safe integer limit; at AS <= 40 the largest price is on the order of 12 million | Unit test | - |
| Paid content gave CP | Missing `source` tag | Content validator: every asset in `Purchase.contents` must have `source: "iap"` | A9 | Build breaks |
| Simulator and game give different results | Copy of the rules | The simulator uses `core` | "Bot session" golden file test: the same command sequence produces the same state in the game and in the simulator | - |
| CP accumulated across a release transition (1.0 -> 1.1 ... 1.3 -> 1.4) | Release cap | Raw CP is stored | Transition test | One-time level celebration on launch (does not exceed the new cap); the unlocks in between are shown in order (skippable) |
| CP after AS 40 | No level | Raw CP is stored; milestone list | Unit test | CP flows into milestones; if a milestone definition is missing, CP is still stored |

## 6. Tests and acceptance criteria

1. Unit: `CP(n)` (two regions, the n = 20/21 boundary), `g(AS)`, `P(n)`, rounding, copy multiplier, order multiplier, quota reset, novelty multiplier (AS 20 / 21 boundary, key matching), level gate formula, release cap clipping; a golden file produced byte-identical to the §3.3 table.
2. Property-based: in random command sequences CP never decreases; balance/stock never goes negative; `acc[r] <= T[r]`; a remove-and-replace sequence produces no CP/EP; `undo(do(x)) = identity` on economic fields.
3. Convergence: a bot that only gathers drops to 0 charges in finitely many steps; total gathered charges <= 3.6 x starting charges.
4. Clock independence: the same command sequence, replayed with the system clock moved randomly forward/back, produces the same economic state (except the event window, docs/28).
5. Simulator: 5 profiles x 8 policies x 500 runs (180 days) and the long-horizon run (`aktif` 730, `gundelik` 1,825 days), all of A1-A17 green (G7). Status (2026-10-25, eco4): 16/17 green (A5 red); the root cause and the fixes tried are under the §3.12 "Known gap" heading.
6. Content validator: 60% rule, Inspiration cap rule, Pearl catalog <= supply, coverage ratio >= 1.2 (at every release cap), channel share <= 55%.
7. Playtest: at least 6 of 8 players do not fall into a "I have no materials/money, I don't know what to do" state for longer than 2 minutes in the first hour.
8. Textless build: cost and reward screens are understandable without reading numbers (plan §5.4).

## 7. Dependencies

docs/09 (parcel cost and cap), docs/10-11 (building and upgrade costs, unlock AS values), docs/12 (Affinity, activities), docs/20 (visitor requests), docs/22 (recipes), docs/23 (materials, resource nodes), docs/25 (Pearl catalog, paid content), docs/26 (page rewards), docs/27 (quest rewards), docs/28 (tokens), docs/39 (save fields), docs/42 (`integrity`), docs/47 (schemas), docs/49 and 51 (CI and tooling side of the simulator).

## 8. New constants (proposal)

All of them will be validated with the economy simulator.

| Constant | Value | Note |
|---|---|---|
| CP values | §3.1 table | Building 120; upgrade 150/200/260/340; object 15/20/30; part 5; Creation 30-70; discovery 30; page 60; request 15; photo 30; museum 10 |
| Copy multiplier | 1 / 0.5 / 0.25 / 0 | Plan: "diminishing yield for the first 3 copies" |
| Creation order multiplier | 1 up to 10; 0.5 up to 30; then 0.2 | |
| AS quotas | request 6, photo 3 | Tied to AS instead of the calendar |
| Novelty multiplier | at AS 21+, a repeated source type gives 15% of base CP (floor 1); a new type 100% | Plan §3.2 "small part"; type keys §3.2 rule 8 |
| Coverage ratio | >= 1.2 (every release cap) | Instead of the old 1.6; lifetime progression decision |
| Release CP supply target | 1.1 ~19,900; 1.2 ~44,600; 1.3 ~78,100; 1.4 ~134,300 new CP | §3.1 |
| `g(AS)` | 1.18^(AS-1) | Scale for all Coin rewards/prices |
| Starting wallet | 200 Coins | |
| Request reward base | 30 | z = 1 / 1.5 / 2 |
| Building construction / upgrade base | 150 / 200 x g(aç) | Upgrade `1.6^(L-1)` is the plan's formula |
| Level gate formula | L6 min(max(aç+18,28),38); L7 min(max(aç+22,32),40) | L1-L5 gates are the docs/11 §3.7 tables (G0); L7 lower bound 34 -> 32 (so L7 falls within the 1.2 cap) |
| Release content AS gate | 1.1+ decor/discovery/quest gates are spread evenly over [previous cap - 8, new cap] | Simulator assumption (`catalog.lateGateBack`); at 6, casual AS 40 at month 57.5 (borderline), at 8, month 47.7 |
| Parcel cap table | §3.3 | Derived from the docs/09 §3.4 AS gates; 22 / 26 / 30 / 33 / 36 = AS 25 / 28 / 32 / 36 / 40 (plan §3.1) |
| Unlock AS of the 24 buildings and the 16 buildings in 1.0 | §3.3 | Closed in G0: same as docs/10 §3.2 |
| EP table and `T[r]` | §3.8 | 6/6/6/8/10/16 (until 2026-10-24 the simulator used 5 for wood/stone/fiber; aligned with content) |
| Inspiration refresh | 6 charges, 5 EP/charge | |
| Request arrival | 20 EP, 3 slots | eco2 round 2: 15 -> 20 (curbs A5 inflation) |
| Market shelf | 150 EP; spread 0.25 / 2.0 | |
| Storage caps | §3.9 | 60% rule |
| Inspiration caps | 100/120/160/200/250/300 | Plan: 100 -> 300 |
| Research tier cost | 20/40/70/110/160/220/280 | |
| Pearl supply / catalog | 279 / 240 | |
| Simulator alarm thresholds | A1-A17 | |
| Long-horizon run | `aktif` 730 days, `gundelik` 1,825 days, 100 runs; release days 1.1/1.2 <= 90, 1.3 365, 1.4 547 | In addition to the 180-day Monte Carlo in plan §3.8 |
| Marathon limits | AS <= 15, unlocks <= 45% | |

**Conflicts with the plan and gaps (G0 status)**

1. **AS cap.** Updated by product decision (lifetime progression): AS cap 1.0 = 25, 1.1 = 28, 1.2 = 32, 1.3 = 36, 1.4 = 40; parcel cap 22 / 26 / 30 / 33 / 36 (plan §3.1, §3.14, §10.2); the 48x48 island area is ready from the start; CP accumulates beyond the cap and is applied retroactively when the cap rises; after AS 40, CP flows into Island Notebook milestones (§3.3).
2. **Level content.** Closed in G0: 1.0 content target 16 buildings x 5 levels; in the docs/11 tables all 16 buildings reach L5 at AS 25; the remaining 8 buildings are in 1.1-1.2.
3. **Time curve.** Updated by product decision: plan §3.2 (1 day AS 11; 3 days AS 13; 7 days AS 15, 12 parcels; 30 days AS 20, 16 parcels; 90 days AS 25, 22 parcels; 6 months AS 28-29; 1 year AS 33-34; 18 months AS 37; 2 years AS 40); two-region threshold `CP(n)`; §3.3-3.4 follow this.
4. **Parcel cost scale.** Closed in G0: `P(n) = 200 * 1.35^n` stays in the plan. A piecewise formula lowering the growth factor to 1.20 for n > 18 (and the docs/09 §8 candidate curve) is a CANDIDATE to be tested in the simulator; the winner is locked by an ADR.
5. **Upgrade formula scale.** Closed in G0: the plan formula (A) `base * 1.6^(L-1)` is binding; option B (`200 * g(AS_kapı(L))`) is only a simulator candidate.
6. **"Daily limited" conversion.** Closed in G0: plan §3.8 "Market shelf; stock refreshes as you play"; this file is consistent (EP-based shelf, §3.10).
7. **"Permanent CP" wording.** Closed in G0: all CP is permanent (CP never drops); the Museum is in 1.1.
8. **CP as a quest reward.** Closed in G0: quests do not give CP directly (consistent with the plan §3.2 list of CP sources).
9. **Late-release CP supply (open decision).** With the new threshold curve, AS 40 = 243,675 CP; the 1.0 supply is ~32,000. 1.1-1.4 must bring ~277,000 new CP in total (§3.1 release supply table). With today's channel values (building L6/L7 total 23,040; page 60, discovery 30, object 15-30) this supply cannot be met by content count alone. Options: (a) scale the CP values of late-release content by release, (b) lower the `lateGrowth` factor (the plan formula changes), (c) grow release content volume. A simulator + product owner decision is needed; until then (a) is assumed.
10. **Casual profile target (open decision).** The plan says "~2.5 times slower, 4-5 years"; the casual profile in plan §3.8 (2 x 10 min) plays ~1/6 of the active net time. The net time limit conflicts with this target (§3.4 casual table). Depending on the simulator result, a decision on the profile definition or the target is needed.
11. **Simulator horizon.** Plan §3.8 says "180-day Monte Carlo"; for the 2-year and 4-5-year targets, a long-horizon run (§3.12) was added in this file; the plan text stays at 180 days.
