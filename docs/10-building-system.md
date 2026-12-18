# 10 — Building System

> Scope: **1.0** 16 buildings (L1–L5, including specialization), the building lifecycle, lot and door rules, the shore rule, interaction points, the building panel, 3 free exterior skins. **1.1** 4 buildings (Tailor, Harbor, Museum, Art Studio) + L6–7 (L6 gates from Island Level (AS) 28, L7 from AS 32; `docs/24` §3.3). **1.2** 4 buildings (Greenhouse, Photo Studio, Beach & Pool, Playground) + House interior. **1.5+** the Harbor's friend-visit gate. **2.0** Harbor world map, Square Master Work plinth.

## 1. Purpose and principles

A building is a unique structure that brings **function** to the island. This document defines the identity of the 24 buildings (purpose, unlock, lot, interaction, Affinity) and the rules shared by all buildings. Level tables, costs and specialization details are in `docs/11`.

1. **No purely decorative buildings.** Every building carries at least one system (crafting, research, collection, requests, events).
2. **Every building is unique.** The island holds at most one of each building; buildings cannot be duplicated.
3. **Built instantly.** After confirmation, an "unboxing" animation plays (2–4 s, skippable); no construction slots, no workers, no waiting (K15).
4. **A building is never lost.** It can be moved, stored and placed again; its level and specialization are never lost in any operation.
5. **The player chooses the layout.** A building's position has no numeric effect (no adjacency bonus).
6. **Understandable without text.** The building panel consists of picture action buttons (K18).

## 2. Decisions

| Decision | Result |
|---|---|
| Plan 3.3 | 6 areas, 24 core buildings; a reason-to-exist table for each building |
| Plan 10.2 | 16 buildings in 1.0; the remaining 8 in 1.1–1.2 |
| Plan 3.4 | 5 levels, a 2-option specialization at L4, the exterior skin is a cosmetic independent of level |
| Plan 3.2 | Every building/upgrade carries an AS + research requirement |
| Plan 4.2, 4.6 | Building scale class FIXED; a space definition is mandatory |
| Plan 4.3 | A placement that blocks a door/interaction point is BLOCKED |
| Plan 8 | Building triangle budget <= 6,000 |
| K15 | No durations, construction slots or speed-ups |
| K13 | Building silhouettes are procedural recipes; level and specialization are recipe parameters |
| K3 | Building activities grant Affinity XP; there is no player level |

## 3. Rules and flows

### 3.1 Release distribution and rationale

**Selection criteria (the 16 buildings in 1.0):**
1. Buildings named in the plan 3.2 time curve and in the first 60 minutes.
2. Buildings that carry a system from the 1.0 scope line (research, day/night, animals, events, inflation valve, milestone projects).
3. Each of the 10 materials must have a source in 1.0.
4. Each of the 10 Affinities must have at least one building source in 1.0.
5. Each of the 6 areas must be represented by at least one building in 1.0.
6. The MVP's 2 mini-games (fishing, rhythm) must be tied to a building.

| # | Building | Area | Release | Rationale |
|---|---|---|---|---|
| 1 | House | Home | 1.0 | First building; wardrobe, sleep |
| 2 | Workshop | Home | 1.0 | Gate to crafting and the Creation Editor; the core of the game |
| 3 | Storehouse | Home | 1.0 | Material cap; the stockpile brake in timer-free pacing |
| 4 | Master's Hut | Home | 1.0 | Milestone projects (`docs/09`), bulk move, exterior skins |
| 5 | Garden | Nature | 1.0 | Fiber source, seed collection, plant brush |
| 6 | Grove & Quarry | Nature | 1.0 | Source of wood, stone, metal, crystal, clay |
| 7 | Animal Corner | Nature | 1.0 | Friendship path for the 3 animals in 1.0 |
| 8 | Pier | Nature | 1.0 | Fishing mini-game; the cat's friendship needs fish |
| 9 | Library | Knowledge | 1.0 | Research tree, Inspiration cap |
| 10 | Laboratory | Knowledge | 1.0 | Glass production (the 10th material), special surface effects |
| 11 | Observatory | Knowledge | 1.0 | Sky Dial; day/night is in 1.0 scope |
| 12 | Music Studio | Art | 1.0 | Rhythm mini-game, island music layers; musical Affinity |
| 13 | Sports Field | Movement | 1.0 | The only 1.0 building in the Movement area; sporty Affinity, emotes |
| 14 | Café | Community | 1.0 | Visitor requests, Coins (Sikke) flow |
| 15 | Market | Community | 1.0 | Inflation valve, selling surplus materials |
| 16 | Square | Community | 1.0 | Built-in seasonal event and weekly creative theme board |
| 17 | Tailor | Art | 1.1 | In 1.0, cloth is produced in the Workshop and clothes are worn from the House wardrobe; clothing crafting is extra depth |
| 18 | Harbor | Community | 1.1 | Its main function is friend visits (1.5); in 1.1 it arrives with the Discovery Balloon and stays ready for 1.5. In 1.0, sample islands are visited from the World tab |
| 19 | Museum | Knowledge | 1.1 | In 1.0, collections live in the Island Notebook; the Museum adds the exhibit layer and becomes meaningful once the collection grows |
| 20 | Art Studio | Art | 1.1 | In 1.0, patterns are built into the editor and the Drawing Board is in the Workshop; the studio adds extra coatings and stamp sets |
| 21 | Greenhouse | Nature | 1.2 | An extension of the Garden; the rare plant collection is late-game content |
| 22 | Photo Studio | Art | 1.2 | Photo mode ships in 1.0 with basic poses/filters; the studio adds extra sets and the templates for the 1.1 orbit clip |
| 23 | Beach & Pool | Movement | 1.2 | Meaningful together with the summer season pack; needs a swimming animation set |
| 24 | Playground | Movement | 1.2 | Child residents (the child NPC type exists in 1.0) and an extra mini-game; the MVP is limited to 2 mini-games |

Rationale for the 1.1 and 1.2 order: 1.1 buildings deepen existing systems (clothing, collections, editor, discovery) and need no new animation set; 1.2 buildings need new animation sets (swimming, playground) and a new resident type.

### 3.2 Unlock order

Unlock requirement: AS threshold + research (if any). Rule: **every building that unlocks at AS 7 or later requires the tier I research of its area** (`docs/11` 3.4). The first six buildings require no research (the Library does not exist yet).

| AS | 1.0 building | Research | Plan curve equivalent |
|---|---|---|---|
| 1 | House | — | min 0–5 |
| 1 | Garden | — | min 5–10 |
| 3 | Workshop | — | min 10–20 |
| 4 | Storehouse | — | vertical slice |
| 5 | Café | — | min 30–45 |
| 6 | Library | — | min 45–60 |
| 7 | Grove & Quarry | Nature I | 3 hours |
| 9 | Pier | Nature I | 3 hours (8th building) |
| 10 | Master's Hut | Construction I | before KT1 |
| 11 | Animal Corner | Nature I | 1 day (first animal) |
| 12 | Observatory | Knowledge I | 1 day (day/night discoveries) |
| 13 | Market | Community I | 3 days |
| 14 | Laboratory | Knowledge I | 3–7 days |
| 15 | Music Studio | Art I | 7 days |
| 16 | Sports Field | Movement I | 7–30 days (~day 11) |
| 17 | Square | Community I | 7–30 days (~day 16; the first weekly theme comes on day 7 from the World tab, AS 8) |

1.1–1.2 buildings (when the AS cap rises; the 1.1 cap is AS 28, the 1.2 cap is AS 32 — all unlock and L5 gates fit within these caps, `docs/11` §3.7): Tailor AS 9, Harbor AS 12, Museum AS 13, Art Studio AS 15, Photo Studio AS 16, Greenhouse AS 18, Beach & Pool AS 19, Playground AS 20. If an existing player already meets the AS requirement when they get the update, the building can be built immediately.

A locked building appears in the catalog as a **silhouette**; tapping it shows a picture of what unlocks it (AS badge, research icon).

### 3.3 Building lifecycle

```
LOCKED -> AVAILABLE -> PLACING -> PLACED(L1..L5, spec) <-> STORED
                          |            ^
                          +--(cancel)  +-- upgrade / specialize (docs/11)
```

| State | Meaning |
|---|---|
| LOCKED | AS or research requirement not met; silhouette |
| AVAILABLE | requirements met, not built yet |
| PLACING | ghost on the island; cost not paid yet |
| PLACED | on the island; level and specialization recorded |
| STORED | in the inventory; level and specialization are kept; its functions pause |

Build flow:
1. Build -> Buildings shelf -> tap the building. The ghost appears at the nearest valid spot to the camera center.
2. Drag/rotate (90 degree steps). Validity is shown with color + pictogram (`docs/15`).
3. The bottom card shows the cost as pictures (owned items solid, missing ones faded). Tap a missing item -> go to its source.
4. Confirm -> `building.build` command (atomic: cost is deducted + building PLACED at L1).
5. "Unboxing" animation (2–4 s, skippable); the resident arrives by boat (on first build, `docs/20`).

Building and upgrading cannot be undone (no Coin refund; docs/46 §3.3); that is why the confirmation in step 4 is the last gate. Placing a STORED building again is free. A building **cannot be deleted**: the "delete" action works as "store" for buildings and asks for confirmation (the counterpart of the building delete confirmation in plan 4.10).

While STORED: the building's residents go on standby, its recipes cannot be used, and the Storehouse and Library cap contributions are **kept** (storing is not punished; owned materials/Inspiration are not lost).

### 3.4 Lot, door and placement rules

| Rule | Value |
|---|---|
| Lot (footprint) | rectangular cell mask; **does not change from L1 to L5**. L1 uses part of the lot; the rest is the yard |
| Reserved height | the lot column is `reserved` up to the L5 height; overhangs/hanging objects cannot extend into it. So an upgrade never fails with "no room" |
| Ground | the whole lot and the door-front cell are at the same height, without ramps, on land. If not, the "flatten" fix applies (`docs/17` 3.9) |
| Rotation | 90 degree steps |
| Scale | FIXED |
| `overlapClass` | `building` (overlaps only with `fx`) |
| Door | 1 cell on one edge of the lot; the **door-front cell** (outside the lot) must be empty and walkable, `reserved` |
| Access | there must be a walkable path from the door front to the Arrival Point; otherwise BLOCKED |
| Inside the lot | the player cannot place objects inside the lot (OCCUPIED). A fence can be drawn along the lot edge (except the door edge) |
| Lot ground | the building's own yard paving is drawn; the terrain paint below is preserved and shows again when the building moves |
| Parcel boundary | a lot can span several parcels (all must be unlocked) |
| Moving | free and instant; residents and animals walk to the new location |

**Shore rule** (`placementRule: "water"` + `shore: true`; Pier, Harbor, Beach & Pool): the lot consists of two cell sets.

| Set | Requirement |
|---|---|
| Land cells | on an unlocked parcel, height 0, flat |
| Water cells | inland water (`h = -1`) **or** the sea of a locked parcel **or** the sea strip (`docs/08` 3.1) |

If water cells are in the sea of a locked parcel and that parcel is about to be unlocked, the "move it first" flow runs (`docs/09` 3.9).

### 3.5 Interaction points

The interaction points of every building level are written in its definition. Types:

| Type | Used by | What happens |
|---|---|---|
| `kapı` (door) | player | opens the building panel; the character walks to the door |
| `çalış` (work) | player, resident | building-specific activity animation (work at the bench, read, play) |
| `otur` (sit) | player, resident, visitor | sitting; Inspiration (small) |
| `izle` (watch) | player, resident | looking/listening |
| `topla` (gather) | player | resource node (Garden bed, Grove tree); refill in `docs/23` |
| `sıra` (queue) | visitor | where a visitor with a request stands |
| `sakin` (resident) | resident | the main stop of the building's resident |
| `hayvan` (animal) | animal | sleep/play spot |

Rules:
- Tapping a building opens the panel **immediately**; the character walks to the door in the background. The activity plays when the character reaches the point (at most 3 s; for long distances the character speeds up, it never teleports).
- The number of points grows with level; the increase is reflected in the "capacity" column of the `docs/11` tables.
- Only one character uses a given point at a time.
- The cap on animated residents on screen (8) applies to the whole island, not per building (`docs/20`).

### 3.6 Affinity XP

Each building activity grants XP to one or two Affinities. Amounts and the level curve are in `docs/12`. The Affinity mapping of each building is in the cards in 3.9. 1.0 coverage:

| Affinity | 1.0 building sources |
|---|---|
| curious | Library, Animal Corner, Garden |
| creative | Workshop, Square |
| sporty | Sports Field |
| musical | Music Studio, Square |
| explorer | Grove & Quarry, Pier, Observatory |
| collector | Pier, Market, Storehouse |
| builder | Workshop, Master's Hut |
| gourmet | Café, Garden |
| scientist | Laboratory, Library, Observatory |
| artist | House (outfits), Workshop (Drawing Board) |

Decor interactions also grant Affinity XP (`docs/16` 3.10); buildings are not the only source.

### 3.7 Building panel

Tapping a building opens a half-height sheet from the bottom:

| Region | Contents |
|---|---|
| Header | building render + level dots (5 dots, filled ones are the level) + specialization badge |
| Action strip | a large picture button (64 dp) for every action available at that level; locked actions show a silhouette + the level dot that unlocks them |
| Upgrade button | top right; tapping it opens the preview (`docs/11` 3.5). Bounces when all requirements are met |
| Resident | the building's resident and their story step (request bubble, if any) |
| Secondary | move, store, exterior skin (after Master's Hut L2) |

The panel never blocks any action for longer than 3 s. Sub-screens such as crafting, research and the wardrobe open from the panel (no separate tabs, plan 5.3).

### 3.8 Exterior skins

- Skin = color palette + surface pattern + 1 ornament set. It **does not change the silhouette** and is independent of level and specialization.
- Unlocked with Master's Hut L2. 3 free skins in 1.0: default, wood, stone. Others are store packs or event rewards (`docs/25`).
- Applying one is free and instant; chosen per building; an "apply to all buildings" shortcut.
- Every skin must work with every level and specialization silhouette (content validator: a 7 silhouettes x skin image frame is generated).

### 3.9 Building cards

Notation: **Lot** = width x depth (cells). **Points** = interaction points at L1 -> at L5. Level contents and costs are in `docs/11` 3.7.

#### Home

**House** (`building.home`)

| Field | Value |
|---|---|
| Purpose | Wardrobe and outfit slots; sleep (advances the time of day); hosting guests; interior in 1.2 |
| Unlock | AS 1; free in the tutorial |
| Lot / placement | 4x4; ground; door at the middle of the south edge |
| Points | door 1, sit 1 -> door 1, sit 4, watch 1 (balcony), animal 1 |
| Affinity | artist (saving outfits), curious (guests) |
| Resident | the player themselves; attracts no resident |
| L4 pair | Garden House (Bahçeli Ev) / Tower House (Kule Ev) |

**Workshop** (`building.workshop`)

| Field | Value |
|---|---|
| Purpose | Crafting (plank, cloth, brick and decor recipes); entry to the Creation Editor and the Free Workshop; Drawing Board; Blueprint shelf |
| Unlock | AS 3 |
| Lot / placement | 4x3; ground; door south |
| Points | door 1, work 1 -> door 1, work 3, resident 1 |
| Affinity | creative (finishing Creations), builder (crafting), artist (Drawing Board) |
| Resident | Master Carpenter (Usta Marangoz) |
| L4 pair | Carpenter (Marangoz) / Blacksmith (Demirci) |

**Storehouse** (`building.storage`)

| Field | Value |
|---|---|
| Purpose | Raw and processed material caps; bulk storage; set shelf |
| Unlock | AS 4 |
| Lot / placement | 3x3; ground; door south |
| Points | door 1 -> door 1, work 1, resident 1 |
| Affinity | collector (arranging shelves) |
| Resident | Storekeeper (Ambarcı) |
| L4 pair | Pantry (Kiler) / Ore Store (Maden Ambarı) |

**Master's Hut** (`building.master_hut`)

| Field | Value |
|---|---|
| Purpose | Milestone projects; building exterior skins; help with bulk moves and rearranging |
| Unlock | AS 10 + Construction I |
| Lot / placement | 3x3; ground; door south |
| Points | door 1, resident 1 -> door 1, work 2, resident 3 |
| Affinity | builder |
| Resident | Master (Usta) (3 masters at L5) |
| L4 pair | Stonemason (Taş Ustası) / Woodwright (Ahşap Ustası) |

#### Nature

**Garden** (`building.garden`)

| Field | Value |
|---|---|
| Purpose | Fiber and flowers; seed collection; plant brush and scatter types |
| Unlock | AS 1; free in the tutorial |
| Lot / placement | 4x4; ground; no door (entered from all four sides; 1 entry cell on the south edge counts for access) |
| Points | gather 2, work 1 -> gather 8, work 2, sit 2, resident 1 |
| Affinity | gourmet, curious |
| Resident | Gardener (Bahçıvan) |
| L4 pair | Flower Garden (Çiçek Bahçesi) / Vegetable Patch (Sebze Bostanı) |

**Grove & Quarry** (`building.grove_quarry`)

| Field | Value |
|---|---|
| Purpose | Wood, stone, metal, clay, crystal (tap-to-gather; resource nodes refill through play) |
| Unlock | AS 7 + Nature I |
| Lot / placement | 5x4; ground; entrance south |
| Points | gather 6, work 1 -> gather 14, work 2, resident 1 |
| Affinity | explorer |
| Resident | Woodcutter-Stonecutter (Oduncu-Taşçı) |
| L4 pair | Forest Grove (Orman Korusu) / Mine (Maden Ocağı) |

**Animal Corner** (`building.pet_corner`)

| Field | Value |
|---|---|
| Purpose | Pet friendship paths; choosing the active animal; pet cosmetics |
| Unlock | AS 11 + Nature I |
| Lot / placement | 4x4; ground; door south |
| Points | door 1, animal 1, work 1 -> door 1, animal 3, work 2, sit 1, resident 1 |
| Affinity | curious |
| Resident | Animal Friend (Hayvan Dostu) |
| L4 pair | Bird House (Kuş Evi) / Paw Park (Pati Parkı) |

**Pier** (`building.pier`)

| Field | Value |
|---|---|
| Purpose | Fishing mini-game; fish and seashell collection |
| Unlock | AS 9 + Nature I |
| Lot / placement | 2x5 (2x1 land + 2x4 water); shore; entrance at the land end |
| Points | work 1 (fishing rod) -> work 2, sit 2, watch 1, resident 1 |
| Affinity | explorer, collector |
| Resident | Fisher (Balıkçı) |
| L4 pair | Fishing Shelter (Balıkçı Barınağı) / Diving Pier (Dalış İskelesi) |

**Greenhouse** (`building.greenhouse`) — 1.2

| Field | Value |
|---|---|
| Purpose | Rare plants; out-of-season flowers; seed bank |
| Unlock | AS 18 + Nature I; Garden L3 |
| Lot / placement | 4x3; ground; door south |
| Points | door 1, gather 2 -> door 1, gather 6, work 1, resident 1 |
| Affinity | scientist, curious |
| Resident | Botanist (Botanikçi) |
| L4 pair | Botanical Garden (Botanik Bahçesi) / Mushroom and Fern Cellar (Mantar ve Eğrelti Mahzeni) |

#### Knowledge

**Library** (`building.library`)

| Field | Value |
|---|---|
| Purpose | Research tree; reading activity (Inspiration); Inspiration cap 100 -> 300; Inspiration cards |
| Unlock | AS 6 |
| Lot / placement | 4x4; ground; door south |
| Points | door 1, sit 1, work 1 -> door 1, sit 4, work 2, watch 1, resident 1 |
| Affinity | curious, scientist |
| Resident | Librarian (Kütüphaneci) |
| L4 pair | Archive (Arşiv) / Reading Garden (Okuma Bahçesi) |

The full definition of the tree is in `docs/65`.

**Laboratory** (`building.lab`)

| Field | Value |
|---|---|
| Purpose | Glass production; special surface effects (metallic, pearlescent, glowing); experiment discoveries |
| Unlock | AS 14 + Knowledge I |
| Lot / placement | 4x3; ground; door south |
| Points | door 1, work 1 -> door 1, work 3, watch 1, resident 1 |
| Affinity | scientist |
| Resident | Scientist (Bilimci) |
| L4 pair | Alchemy Workshop (Simya Atölyesi) / Mechanics Lab (Mekanik Laboratuvarı) |

**Observatory** (`building.observatory`)

| Field | Value |
|---|---|
| Purpose | Sky Dial (time of day and weather selection); night discoveries; constellation collection |
| Unlock | AS 12 + Knowledge I |
| Lot / placement | 3x3; ground; door south |
| Points | door 1, watch 1 -> door 1, watch 2, work 1, sit 1, resident 1 |
| Affinity | explorer, scientist |
| Resident | Astronomer (Gökbilimci) |
| L4 pair | Star House (Yıldız Evi) / Weather Station (Hava İstasyonu) |

**Museum** (`building.museum`) — 1.1

| Field | Value |
|---|---|
| Purpose | Collection exhibit -> permanent Liveliness Points (CP); exhibiting your own Creations; attracts visitors |
| Unlock | AS 13 + Knowledge I |
| Lot / placement | 5x4; ground; door south |
| Points | door 1, watch 2 -> door 1, watch 8, sit 2, resident 1 |
| Affinity | collector |
| Resident | Museum Guide (Müze Rehberi) |
| L4 pair | Natural History (Doğa Tarihi) / Art Gallery (Sanat Galerisi) |

#### Art

**Music Studio** (`building.music_studio`)

| Field | Value |
|---|---|
| Purpose | Rhythm mini-game; choosing island music layers; record collection; Melody Box in 1.1 |
| Unlock | AS 15 + Art I |
| Lot / placement | 3x3; ground; door south |
| Points | door 1, work 1 -> door 1, work 3, watch 2, resident 1 |
| Affinity | musical |
| Resident | Musician (Müzisyen) |
| L4 pair | Concert Stage (Konser Sahnesi) / Recording Room (Kayıt Odası) |

**Art Studio** (`building.art_studio`) — 1.1

| Field | Value |
|---|---|
| Purpose | Extra patterns and surface coatings for the editor; Drawing Board stamp sets; pattern generator in 1.2 |
| Unlock | AS 15 + Art I |
| Lot / placement | 3x3; ground; door south |
| Points | door 1, work 1 -> door 1, work 3, watch 1, resident 1 |
| Affinity | artist |
| Resident | Painter (Ressam) |
| L4 pair | Ceramics Workshop (Seramik Atölyesi) / Mural Workshop (Duvar Resmi Atölyesi) |

**Photo Studio** (`building.photo_studio`) — 1.2

| Field | Value |
|---|---|
| Purpose | Pose, filter and frame sets for photo mode; portraits; orbit clip templates |
| Unlock | AS 16 + Art I |
| Lot / placement | 3x3; ground; door south |
| Points | door 1, work 1 -> door 1, work 2, watch 2, resident 1 |
| Affinity | artist, creative |
| Resident | Photographer (Fotoğrafçı) |
| L4 pair | Portrait Studio (Portre Stüdyosu) / Nature Photographer (Doğa Fotoğrafçısı) |

**Tailor** (`building.tailor`) — 1.1

| Field | Value |
|---|---|
| Purpose | Clothing crafting; applying prints (a Drawing Board drawing); changing cuts |
| Unlock | AS 9 + Art I |
| Lot / placement | 3x3; ground; door south |
| Points | door 1, work 1 -> door 1, work 2, watch 1, resident 1 |
| Affinity | artist, creative |
| Resident | Tailor (Terzi) |
| L4 pair | Hatter (Şapkacı) / Dye House (Kumaş Boyahanesi) |

#### Movement

**Sports Field** (`building.sports_field`)

| Field | Value |
|---|---|
| Purpose | Sports activities; field surface (football, basketball, tennis); emote and animation sets |
| Unlock | AS 16 + Movement I |
| Lot / placement | 6x4; ground; no door, entrance at the middle of the south edge |
| Points | work 2 -> work 6, sit 4, watch 2, resident 1 |
| Affinity | sporty |
| Resident | Coach (Antrenör) |
| L4 pair | Running Track (Atletizm Pisti) / Gym Hall (Jimnastik Salonu) |

**Beach & Pool** (`building.beach_pool`) — 1.2

| Field | Value |
|---|---|
| Purpose | Relaxation activities (Inspiration); swimming; summer content |
| Unlock | AS 19 + Movement I |
| Lot / placement | 6x5 (6x4 land + 6x1 water); shore; entrance on the land side |
| Points | sit 2, work 1 -> sit 6, work 4, watch 1, resident 1 |
| Affinity | sporty, gourmet |
| Resident | Lifeguard (Cankurtaran) |
| L4 pair | Surf Club (Sörf Kulübü) / Spa Garden (Spa Bahçesi) |

**Playground** (`building.playground`) — 1.2

| Field | Value |
|---|---|
| Purpose | Child residents; mini-game; residents who use the player's moving Creations |
| Unlock | AS 20 + Movement I |
| Lot / placement | 5x4; ground; no door, entrance south |
| Points | work 2 -> work 6, sit 2, resident 3 |
| Affinity | sporty, curious |
| Resident | child residents (2–3) |
| L4 pair | Adventure Park (Macera Parkı) / Funfair Corner (Lunapark Köşesi) |

#### Community

**Café** (`building.cafe`)

| Field | Value |
|---|---|
| Purpose | Visitor requests -> Coins; recipe collection; treats |
| Unlock | AS 5 |
| Lot / placement | 4x3; ground; door south |
| Points | door 1, queue 1, sit 2 -> door 1, queue 4, sit 8, work 1, resident 1 |
| Affinity | gourmet |
| Resident | Café Keeper (Kafeci) |
| L4 pair | Bakery (Pastane) / Tea Garden (Çay Bahçesi) |

**Market** (`building.market`)

| Field | Value |
|---|---|
| Purpose | Selling surplus materials (inflation valve); rotating trader; limited material purchases |
| Unlock | AS 13 + Community I |
| Lot / placement | 4x4; ground; no door, entrance south |
| Points | work 1, resident 1 -> work 3, resident 3, watch 2 |
| Affinity | collector |
| Resident | Trader (Tüccar) (3 traders at L5) |
| L4 pair | Antique Shop (Antikacı) / Material Exchange (Malzeme Borsası) |

**Square** (`building.plaza`)

| Field | Value |
|---|---|
| Purpose | Event hub; weekly creative theme board; Creation display plinths; Master Work plinth in 2.0 |
| Unlock | AS 17 + Community I |
| Lot / placement | 6x6; ground; no door, entered from all four edges (at least one edge must be accessible) |
| Points | watch 2, resident 1 -> watch 6, sit 6, work 2, resident 2 |
| Affinity | creative, musical |
| Resident | Square Crier (Meydan Çığırtkanı) |
| L4 pair | Festival Ground (Festival Alanı) / Art Square (Sanat Meydanı) |
| Note | The Square lot is an exception: the inside of the lot is **walkable** (open space); no objects can be placed except display plinths |

**Harbor** (`building.harbor`) — 1.1

| Field | Value |
|---|---|
| Purpose | Discovery Balloon (wait-free Discovery trip mini-game); departure to sample islands; friend visits in 1.5; world map in 2.0 |
| Unlock | AS 12 + Community I |
| Lot / placement | 3x6 (3x2 land + 3x4 water); shore; entrance on the land side |
| Points | work 1, resident 1 -> work 2, sit 2, watch 1, resident 2 |
| Affinity | explorer |
| Resident | Harbor Master (Liman Reisi) |
| L4 pair | Balloon Station (Balon İstasyonu) / Sailboat Quay (Yelkenli Rıhtımı) |
| Note | Once built, the Arrival Point is tied to the Harbor quay (`docs/08` 3.6) |

### 3.10 Lot summary

| Building | Lot | Cells | Building | Lot | Cells |
|---|---|---|---|---|---|
| House | 4x4 | 16 | Music Studio | 3x3 | 9 |
| Workshop | 4x3 | 12 | Sports Field | 6x4 | 24 |
| Storehouse | 3x3 | 9 | Café | 4x3 | 12 |
| Master's Hut | 3x3 | 9 | Market | 4x4 | 16 |
| Garden | 4x4 | 16 | Square | 6x6 | 36 |
| Grove & Quarry | 5x4 | 20 | Tailor | 3x3 | 9 |
| Animal Corner | 4x4 | 16 | Harbor | 3x6 | 18 |
| Pier | 2x5 | 10 | Museum | 5x4 | 20 |
| Library | 4x4 | 16 | Art Studio | 3x3 | 9 |
| Laboratory | 4x3 | 12 | Photo Studio | 3x3 | 9 |
| Observatory | 3x3 | 9 | Greenhouse | 4x3 | 12 |
| | | | Beach & Pool | 6x5 | 30 |
| | | | Playground | 5x4 | 20 |

The 16 buildings of 1.0 total 242 cells (10.5% of the 48x48 area; the first six buildings fit into the initial 16x16 area with 81 cells). All 24 buildings total 369 cells.

## 4. Data

Content definition (summary; full schema in `docs/47`):

```json
{
  "id": "building.cafe",
  "ver": 1,
  "area": "topluluk",
  "release": "1.0",
  "nameKey": "building.cafe.name",
  "unlock": { "as": 5, "research": null },
  "footprint": { "w": 4, "d": 3, "land": "1111/1111/1111", "water": null },
  "placementRule": "ground",
  "rotation": { "step": 90 },
  "scaleClass": "FIXED",
  "overlapClass": "building",
  "reservedHeight": 64,
  "door": { "edge": "S", "offset": 1 },
  "lotWalkable": false,
  "affinities": ["gurme"],
  "residentNpc": "npc.resident.cafe_keeper",
  "baseCost": 300,
  "levels": [ "BuildingLevel records from docs/11 3.7" ],
  "specializations": [ "spec.cafe.patisserie", "spec.cafe.tea_garden" ],
  "skins": ["skin.default", "skin.wood", "skin.stone"]
}
```

Player state:

```json
{
  "buildings": {
    "building.cafe": { "state": "PLACED", "uid": 1207, "level": 3, "spec": null, "specsUnlocked": [], "skin": "skin.default", "counters": { "requestsServed": 41 } }
  }
}
```

- Position and rotation live in the `IslandObject` record (via `uid`); building state is kept separately so that it is preserved while STORED.
- Closed in G0: there is no timer/`timer` field in `BuildingState{level, spec}` (K15).
- Commands: `building.build {id, pos, yaw}`, `building.upgrade`, `building.specialize`, `building.respecialize` (`docs/11`), `building.skin.set {id, skin}`, `island.object.transform`, `island.object.store`.

## 5. Failure cases

| Failure | Cause | Prevention | Detection | Recovery |
|---|---|---|---|---|
| Same building twice | double tap, corrupt save | `building.build` is idempotent (rejected if the building is already PLACED/STORED) | command check; load scan | the second copy is removed and the paid cost refunded |
| Lot not flat | uneven terrain | validator `fixes: [flatten]` | placement | one-tap flatten; otherwise another spot |
| Door unreachable | fence, object, cliff | BLOCKED check | placement; access scan on load | the building keeps working; "no path" pictogram + suggestion |
| Shore requirement broken | imported/old save | `docs/17` T8 | load | the building is set to STORED, with an info line |
| Cost deducted, building not placed | interruption | single atomic command | save journal | the command either fully exists or not at all |
| App closed during the animation | player quit | state is written in the command | load | the building is built; the animation does not replay |
| Missing level silhouette | content error | validator requires 7 silhouettes | CI; runtime | the silhouette of a lower level + a diagnostic record |
| Unknown building ID | release rolled back | IDs are never deleted | load | the save is kept, the building is hidden; it comes back when the app is updated |
| Unknown skin | pack missing | entitlement check | load | default skin; the selection is kept in the save |
| Built without meeting requirements | tampered save | AS/research check inside the command | plausibility check | the building stays (no punishment), a note in the `integrity` field |
| Resident cannot reach the door | layout changed | pathfinding dirty-region refresh | resident fails to find a path in 3 attempts | the resident is placed at the building's door front (while out of view) |

## 6. Tests and acceptance criteria

- Content validator: required fields on each of the 24 buildings; lot/door consistent; exactly 16 buildings tagged 1.0; every area has >= 1 building in 1.0; every Affinity has >= 1 building in 1.0; every material has a 1.0 source.
- QA bot: every building x 4 rotations x every level silhouette is placed; collision stays within `reservedHeight`; interaction points are inside the lot or at the door front.
- Shore: 12 golden shore layouts for Pier/Harbor/Beach (inland pond, sea strip, sea of a locked parcel) -> expected validity.
- Property-based: random build/move/store/re-place -> level and specialization are kept; at most 1 of each building; cost is deducted only on first build.
- Kill test: the process is killed at every step of the `building.build` write -> consistent state.
- Access: after every build, every door is reachable from the Arrival Point.
- First-60-minutes bot: House, Garden, Workshop, Café and Library are built in the plan 3.16 order and on time.
- Performance: 16 buildings at L5 on the same screen stay within budget on the min device (building <= 6,000 triangles, LOD1 <= 1,200).
- Textless build: the building panel and the build flow are completed without text; in the child test the first building is built without help (plan 10.1 criterion).

## 7. Dependencies

`docs/06` and `docs/24` (Liveliness Points), `docs/08` (island, Arrival Point), `docs/09` (milestone projects, parcel-shore interaction), `docs/11` (levels, costs, specialization), `docs/12` (Affinity XP, Inspiration), `docs/14` (Workshop editor), `docs/15` (placement validator), `docs/17` (flat ground, shore), `docs/20` (residents), `docs/21` (animals), `docs/22` and `docs/23` (crafting, resources), `docs/24` (balance), `docs/25` (skin packs), `docs/26` (collections), `docs/28` (events), `docs/47` (schema), `docs/48` (silhouette recipes), `docs/61` (first 60 minutes).

## 8. New constants (proposal)

| Constant | Value | Note |
|---|---|---|
| 1.0 building list | table 3.1 (16) | with the selection criteria |
| 1.1 / 1.2 building list | Tailor, Harbor, Museum, Art Studio / Greenhouse, Photo Studio, Beach & Pool, Playground | |
| Unlock AS values | table 3.2 | validated with the simulator |
| L1 research rule | Building requires no research; L3/L5 require tier II/IV in any branch | Closed in G0: no area-branch binding, `docs/11` §3.4, `docs/65` §3.5 |
| Lot sizes | table 3.10 | 242 cells total (1.0) |
| Fixed lot | same lot for L1–L5 + `reservedHeight` | so that upgrades never hit a placement error |
| Shore rule | land + water cell sets; a water cell may be in the sea strip | |
| Building uniqueness | 1 of each building | |
| Building delete | mapped to "store" | so that no level is lost |
| Interaction point types | 8 types (3.5) | |
| Building IDs | `building.home` ... `building.harbor` (3.9) | |
| Resident names | 3.9 cards | reconciled with `docs/20` |
| Free skins | default, wood, stone | |
| Building LOD1 triangles | <= 1,200 | |
| Walk-to-activity cap | 3 s | |
