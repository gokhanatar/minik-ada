# 11 — Upgrade System

> Scope: **1.0** L1-L5 tables for 16 buildings and L4 specializations, upgrade flow, preview, cost rules. **1.1** tables for 4 buildings + L6-7 for all buildings (content 1.1-1.2; gates spread across AS 28-40, the last L7s at the 1.4 cap). **1.2** tables for 4 buildings + House interior. **2.0** Square Master Work pedestal, Harbor world map. The tables for all 24 buildings are in this file; building IDs and lot rules are in `docs/10`.

## 1. Purpose and principles

An upgrade is a **visible transformation** of a building on the island, and it lets the player **do** something new.

1. **Every level changes the silhouette.** It is noticeable from a distance (even as a flat single-color fill).
2. **Every level unlocks at least one new action.** A level that only raises capacity/numbers is forbidden; the content validator breaks the build.
3. **No duration.** Confirm -> "re-opening from the box" animation (2-4 s, skippable) -> new level (K15).
4. **See it first.** Before confirming, the new silhouette stands over the building as a ghost; missing items are illustrated.
5. **Choices create no regret.** The L4 specialization can be changed; a recipe or part, once unlocked, is permanent.
6. **Pacing comes from effort and thresholds.** Island Level (AS) + research + materials; it cannot be skipped with money.

## 2. Decisions

| Decision | Outcome |
|---|---|
| Plan 3.4 | 5 levels (+ L6-7 from 1.1 onward; every building reaches L7 by AS 40 at the latest); silhouette + new action mandatory; cost `base * 1.6^(L-1)` (Coins (Sikke) + materials) + AS/research; a 2-option specialization at L4, changeable for Coins; ghost preview; exterior skin independent of level |
| Plan 3.4 Workshop example | L1 workbench (40 parts) / L2 tool wall (copy, mirror, 80 parts) / L3 roofed workshop (Blueprint shelf 10, grouping, template) / L4 Carpenter or Blacksmith / L5 master workshop (150 parts, 30 Blueprints, symmetry) — applied exactly |
| Plan 3.8 | The Library raises the Inspiration cap from 100 to 300; the Storehouse sets material caps |
| Plan 3.2 | 3 days: buildings at L3 (AS 13); 7 days: first specialization L4 (AS 15); 30 days: AS 20, 14 buildings; 90 days: AS 25, most 1.0 buildings at L4-L5; 1 year: all 1.0 buildings at L5 (AS 33-34); 18 months: most buildings at L6-L7 (AS 37); 2 years: all buildings at L7 (AS 40) |
| Plan 10.2, 3.14 | 1.0 AS cap 25 -> the L5 gate of 1.0 buildings is at most AS 25; version caps 1.1: 28, 1.2: 32, 1.3: 36, 1.4: 40 -> all gates of 1.1 buildings <= 28, of 1.2 buildings <= 32, L6-L7 <= 40 |
| K15 | No duration column |
| K20 | Upgrades never restrict creative possibilities; they only add variety and tools |
| K4 | Cost is only Coins + the 10 materials; Pearls and Inspiration are not used for upgrades |

## 3. Rules and flows

### 3.1 Level invariants (content validator rules)

For every `BuildingLevel` record:

| # | Rule | On violation |
|---|---|---|
| D1 | `silhouetteId` differs from the previous level | error |
| D2 | `newActions` has at least 1 item | error |
| D3 | `unlocks` is not empty (recipe, tool, part family, decor, collection or system) | error |
| D4 | Lot and door are the same as L1 (`docs/10` 3.4) | error |
| D5 | Coins = `yuvarla10(base * 1.6^(L-1))` (round to the nearest 10) | error |
| D6 | AS gate is greater than or equal to the previous level's | error |
| D7 | Every material in the cost has a source at that AS gate (3.3) | error |
| D8 | Every material amount is less than or equal to the Storehouse cap reachable at that AS | error |
| D9 | Exactly 2 specializations at L4; each with its own silhouette, at least 1 action, at least 1 recipe/family set | error |
| D10 | L5 carries a silhouette variant for both specializations | error |
| D11 | Silhouette triangle count <= 6,000; silhouette test (distinguishable from the previous level as a single-color fill, similarity score below the threshold) | error |
| D12 | The new action's icon is registered in the icon dictionary | error |

7 silhouettes are produced per building: L1, L2, L3, L4-A, L4-B, L5-A, L5-B. 112 in total for 1.0, 168 across 24 buildings.

### 3.2 Coin cost

`Sikke(L) = yuvarla10(base * 1.6^(L-1))` (Coins at level L, rounded to the nearest 10). L1 is the construction cost.

| Building | base | L1 | L2 | L3 | L4 | L5 | Total |
|---|---|---|---|---|---|---|---|
| House | 100 | free | 160 | 260 | 410 | 660 | 1,490 |
| Garden | 80 | free | 130 | 200 | 330 | 520 | 1,180 |
| Workshop | 150 | 150 | 240 | 380 | 610 | 980 | 2,360 |
| Storehouse | 200 | 200 | 320 | 510 | 820 | 1,310 | 3,160 |
| Café | 300 | 300 | 480 | 770 | 1,230 | 1,970 | 4,750 |
| Library | 400 | 400 | 640 | 1,020 | 1,640 | 2,620 | 6,320 |
| Grove & Quarry | 500 | 500 | 800 | 1,280 | 2,050 | 3,280 | 7,910 |
| Pier | 700 | 700 | 1,120 | 1,790 | 2,870 | 4,590 | 11,070 |
| Master's Hut | 900 | 900 | 1,440 | 2,300 | 3,690 | 5,900 | 14,230 |
| Animal Corner | 1,100 | 1,100 | 1,760 | 2,820 | 4,510 | 7,210 | 17,400 |
| Observatory | 1,400 | 1,400 | 2,240 | 3,580 | 5,730 | 9,180 | 22,130 |
| Market | 1,700 | 1,700 | 2,720 | 4,350 | 6,960 | 11,140 | 26,870 |
| Laboratory | 2,000 | 2,000 | 3,200 | 5,120 | 8,190 | 13,110 | 31,620 |
| Music Studio | 2,400 | 2,400 | 3,840 | 6,140 | 9,830 | 15,730 | 37,940 |
| Sports Field | 2,800 | 2,800 | 4,480 | 7,170 | 11,470 | 18,350 | 44,270 |
| Square | 3,200 | 3,200 | 5,120 | 8,190 | 13,110 | 20,970 | 50,590 |
| **1.0 total** | | | | | | | **283,290** |
| Tailor (1.1) | 800 | 800 | 1,280 | 2,050 | 3,280 | 5,240 | 12,650 |
| Harbor (1.1) | 1,500 | 1,500 | 2,400 | 3,840 | 6,140 | 9,830 | 23,710 |
| Museum (1.1) | 1,800 | 1,800 | 2,880 | 4,610 | 7,370 | 11,800 | 28,460 |
| Art Studio (1.1) | 2,400 | 2,400 | 3,840 | 6,140 | 9,830 | 15,730 | 37,940 |
| Photo Studio (1.2) | 2,800 | 2,800 | 4,480 | 7,170 | 11,470 | 18,350 | 44,270 |
| Greenhouse (1.2) | 3,400 | 3,400 | 5,440 | 8,700 | 13,930 | 22,280 | 53,750 |
| Beach & Pool (1.2) | 3,800 | 3,800 | 6,080 | 9,730 | 15,560 | 24,900 | 60,070 |
| Playground (1.2) | 4,200 | 4,200 | 6,720 | 10,750 | 17,200 | 27,530 | 66,400 |

House and Garden L1 are free in the tutorial (the player has no Coins yet); `base` is only used for the L2+ calculation.

### 3.3 Material rules

**AS at which each material first becomes available** (source of the D7 check; details in `docs/23`):

| Material | First source | AS |
|---|---|---|
| wood, stone, fiber | wild resource nodes on the island; Garden (fiber) | 1 |
| clay | beach/shore wild resource node; Grove & Quarry L2 | 1 (regular: 10) |
| planks | Workshop L1 (wood -> planks) | 3 |
| fabric, brick | Workshop L2 (fiber -> fabric, clay -> brick) | 5 |
| metal | Grove & Quarry L1 | 7 |
| crystal | Grove & Quarry L3; rocky-area discoveries | 13 |
| glass | Laboratory L1 (stone + crystal -> glass) | 14 |

**Storehouse caps** (source of the D8 check; the authoritative table is docs/24 §3.9, repeated here verbatim):

| Storehouse | AS | Common raw (per type) | Rare raw (per type) | Processed (per type) |
|---|---|---|---|---|
| none | — | 30 | 10 | 15 |
| L1 | 4 | 60 | 20 | 30 |
| L2 | 7 | 100 | 35 | 50 |
| L3 | 12 | 160 | 60 | 80 |
| L4 | 18 | 250 (specialization group +80) | 100 | 125 |
| L5 | 23 | 400 (specialization group +80) | 160 | 200 |

"Reachable cap" for D8: the highest Storehouse level that can be built at an AS less than or equal to the cost's AS gate.

**Amount tiers** (starting point for the values in the tables; L1..L5):

| Class | base | Primary | Secondary | Processed | Special (crystal/glass) |
|---|---|---|---|---|---|
| Small | <= 500 | 6, 10, 16, 24, 36 | 4, 6, 10, 16, 24 | from L3: 6, 10, 16 | L5: 8 |
| Medium | 700-2,000 | 9, 15, 24, 36, 54 | 6, 9, 15, 24, 36 | from L2: 4, 8, 14, 22 | L4: 6, L5: 12 |
| Large | >= 2,400 | 12, 20, 32, 48, 72 | 8, 12, 20, 32, 48 | from L1: 4, 8, 14, 22, 34 | L3: 6, L4: 10, L5: 16 |

The values in the tables are derived from these tiers and hand-adjusted to each building's identity; the values in 3.7 are binding.

### 3.4 AS and research gates

- Each level's AS gate is in the 3.7 tables.
- **Research rule (uniform):** **building a building (L1) never requires research**; it has only an AS gate. L3 requires at least one tier **II** node from **any branch**; L5 requires at least one tier **IV** node from any branch. L2 and L4 require no research.
- The branch is free: the gate is passed whichever branch the player researches; there is no link between the building's domain and the branch (e.g. upgrading the Observatory does not require the Editor branch). A branch's tier is at most the Library's level (Library L2 -> tier II can be researched) (`docs/65` §3.5).
- The Inspiration cost of tier nodes and the whole tree are defined in `docs/65`; this file only sets the requirement.
- A **tool** is never locked by both a building level and research at the same time. Tools unlocked by the Workshop (copy, mirror, grouping, template, symmetry) are not in the research tree; research unlocks the others (free rotation, curved parts, array duplication, etc., `docs/14`).

### 3.5 Upgrade flow

```
PANEL -> PREVIEW -> (something missing) MISSING -> PREVIEW
                 -> (all set) CONFIRM -> COMMIT -> ANIM -> PANEL(L+1)
```

| Step | What happens |
|---|---|
| PANEL | Upgrade button in the building panel. It bounces if the requirements are met, otherwise it sleeps (it can still be tapped) |
| PREVIEW | The camera frames the building. The new silhouette appears over the building as a **ghost**, alternating with the current building every 1.5 s. A card at the bottom: icons of the new actions (press and hold to animate the action), capacity change (dots/bar), cost pictures |
| MISSING | Missing materials appear as faded outlines; tapping one moves the camera to its source. Missing AS: AS badge + the remaining Liveliness bar. Missing research: Library icon; tapping it opens the Library panel |
| CONFIRM | Confirm button. At L4, the specialization choice comes first (3.6) |
| COMMIT | `building.upgrade {id, expectedLevel, spec?}` is atomic: requirements are re-checked, the cost is deducted, the level goes up, unlocks are granted, an event is published |
| ANIM | The building folds into a box, the box shakes, the new building opens; confetti, a material-specific sound; new action icons appear one by one in the panel. 2-4 s, skippable with a tap |

Rules:
- The building is not unusable during an upgrade; everything is available as soon as the animation ends (or is skipped).
- Levels cannot be skipped (no going from L2 to L4).
- A STORED building cannot be upgraded (the preview needs the building's place on the island).
- Residents inside the building and characters interacting with it step out in front of the door during the animation.
- Undo: an upgrade **does not go on the undo stack** (it is an economy command). The two-step flow (PREVIEW + CONFIRM) prevents accidental confirmation; there is no downgrading.
- The Liveliness Points (CP) granted by an upgrade are in `docs/06` §3.6 and §8 (`cp.building_upgrade`); the exact value is in `docs/24`.

### 3.6 Specialization (L4)

| Rule | Value |
|---|---|
| When it is chosen | On confirming L4; the two options side by side as ghosts + action icons. L4 cannot be reached without choosing |
| Cost of the choice | Included in the L4 cost (no extra cost) |
| What changes | silhouette (L4 and L5 variants), the active action set, the visible recipe/family set, the resident's outfit |
| What does not change | level, capacity, lot, exterior skin, counters |
| Switching | from the building panel, at any time; costs **half of the L4 Coins cost**, no materials; instant, animated |
| Permanence | recipes, part families and collection entries unlocked under a specialization are **permanent**; they stay usable even if the specialization changes. Only the actions the building offers and its appearance change |
| World effect | specializations grant no bonus/penalty; the two options are equivalent in power and different in content |
| Criterion | in playtests, the pick rate of the two options should stay within 30%-70%; a pair outside that range is redesigned |

### 3.7 Building tables

Columns: **AS / research**, **Silhouette** (visual evolution), **New action**, **Capacity**, **Recipes / unlocks**, **Cost** (C = Coins). There is no duration column (K15).

#### House

| L | AS / research | Silhouette | New action | Capacity | Recipes / unlocks | Cost |
|---|---|---|---|---|---|---|
| 1 | 1 | Single-room hut with a flat roof, one window | Wardrobe (change clothes); sleep (advances to the next time of day) | outfit slots 2 | 5 starter decor items | free |
| 2 | 2 | Gable roof, chimney, porch in front | Save an outfit and switch with one tap; sit on the porch | slots 4 | decor: mailbox, doormat | 160 C; wood 10, stone 6 |
| 3 | 9 / Building Parts II | Two stories, balcony | Host a guest (invite a resident home: friendship + Inspiration); look at the island from the balcony (overview shortcut) | slots 6; guests 1 | decor: balcony planter; face/hair editing at the mirror from home | 260 C; wood 16, stone 10, planks 6 |
| 4 | 15 | A: wide house with a veranda and a swing. B: house with an attic tower | A Garden House: breakfast on the veranda (2 guests, gourmet XP); pets sleep on the veranda. B Tower House: photo viewpoint from the tower window; mannequin display | slots 8; A guests 2; B mannequins 2 | A: veranda furniture family. B: tower/roof part family | 410 C; wood 24, brick 10, fabric 8 |
| 5 | 21 / Building Parts IV | Big house: lit windows, garden fence, entrance lantern (specialization variants) | House gathering (3 residents + pets gather; large Inspiration); windows light up on their own at night | slots 10; guests 3 | decor: garden lantern; in 1.2 the interior entrance is through this door | 660 C; planks 16, brick 16, glass 8 |

#### Workshop

| L | AS / research | Silhouette | New action | Capacity | Recipes / unlocks | Cost |
|---|---|---|---|---|---|---|
| 1 | 3 | Open workbench under an awning | Crafting; Creation Editor; Free Workshop; Drawing Board | 40 parts per Creation | planks; decor: bench, stool | 150 C; wood 8, stone 6 |
| 2 | 5 | Workbench + tool wall at the back, half roof | Copy and mirror in the editor | 80 parts | fabric, brick; decor: table, shelf | 240 C; wood 10, stone 6, fiber 6 |
| 3 | 10 / Building Parts II | Roofed workshop with a door and chimney | Save Blueprints and the Blueprint shelf; grouping and templates in the editor | 80 parts; Blueprint shelf 10 | decor: workbench; nested module saving | 380 C; wood 16, stone 10, planks 6 |
| 4 | 17 | A: wooden workshop with stacked logs and a saw bench. B: forge with an anvil, bellows and stone chimney | A Carpenter: produce the carved/lattice/curved wooden part family. B Blacksmith: produce the wrought-iron/chain/gear metal part family. Both: "open and modify" (take apart a ready-made object) | 120 parts; Blueprint shelf 20 | A: wooden furniture recipes. B: metal decor and lantern recipes | 610 C; planks 10, brick 10, metal 16 |
| 5 | 22 / Building Parts IV | Two-story master workshop, crane arm, sign (specialization variants) | Symmetry mode (X/Z) | 150 parts; Blueprint shelf 30 | decor: master's chest; Animate behavior slots 8 | 980 C; planks 16, brick 16, metal 24, crystal 8 |

Note: the "Blueprint shelf" is the quick-access shelf in the Build menu; the local Blueprint storage slots (200) are independent of the Workshop level (plan 4.11).

#### Storehouse

| L | AS / research | Silhouette | New action | Capacity | Recipes / unlocks | Cost |
|---|---|---|---|---|---|---|
| 1 | 4 | Pile of crates under a tarp | View storage (illustrated material shelves) | raw 60, processed 20 | decor: crate | 200 C; wood 10, stone 6 |
| 2 | 7 | Wooden shed with shelves | Bulk stash (select an area -> move the decor inside it to the inventory) | raw 100, processed 40 | processed material shelf view | 320 C; wood 16, stone 10, planks 4 |
| 3 | 12 / Building Parts II | Roofed barn, winch crane | Set shelf (save a frequently used decor set and bring it to the Build strip with one tap) | raw 160, processed 70; sets 3 | decor: barrel | 510 C; stone 16, planks 8, metal 10 |
| 4 | 18 | A: cool pantry with hanging dried goods. B: stone-walled mine store, mine cart | A Pantry: cap +80 for the fiber/wood/clay group; delivery point for the Café (storage access from the Café). B Mine Store: cap +80 for the stone/metal/crystal group; direct delivery from storage to milestone projects | raw 240, processed 110; sets 5 | A: pantry shelf decor family. B: mine cart and rail decor family | 820 C; brick 12, planks 12, metal 16 |
| 5 | 23 / Building Parts IV | Large barn, roof lantern, full crates visible outside | Overflow chest (materials gathered while at the cap are not lost; empty the chest) | raw 350, processed 160; overflow 20; sets 8 | the crates outside show stock fullness | 1,310 C; brick 20, metal 24, glass 8 |

#### Master's Hut

| L | AS / research | Silhouette | New action | Capacity | Recipes / unlocks | Cost |
|---|---|---|---|---|---|---|
| 1 | 10 / Building Parts I | Drafting table under a tent awning | Run milestone projects (`docs/09`) | masters 1 | decor: wheelbarrow; KT1 | 900 C; wood 14, stone 10 |
| 2 | 12 | Tool shed, tools hanging on the wall | Apply building exterior skins | masters 1; free skins 3 | decor: ladder; KT2 | 1,440 C; stone 16, planks 6, metal 6 |
| 3 | 15 / Building Parts II | Two-section hut with scaffolding | Bulk move (select an area -> move/rotate all objects together) | masters 2 | decor: scaffold tower; KT3, KT4 | 2,300 C; stone 24, planks 10, metal 12 |
| 4 | 20 | A: with a stone-carving courtyard. B: timber-framed, with a pergola | A Stonemason: arch/wall/column part family; "flatten area" bulk terrain help. B Woodwright: arbor/pergola/scaffold part family; bridge variants | masters 2 | A: stone skin set. B: wooden skin set; KT5 | 3,690 C; brick 16, planks 16, metal 20 |
| 5 | 24 / Building Parts IV | Masters' guild with flags, small tower | Rearrange (backup layout: save the island layout to a slot and recall it) | masters 3; layout slots 2 | KT6 | 5,900 C; brick 24, metal 30, crystal 12 |

#### Garden

| L | AS / research | Silhouette | New action | Capacity | Recipes / unlocks | Cost |
|---|---|---|---|---|---|---|
| 1 | 1 | Two soil beds, a small sign | Gather (fiber, flowers); the seed collection begins | beds 2 | decor: pot | free |
| 2 | 4 | Fenced garden, scarecrow | Choose seeds (a bed's crop); **plant brush** (`docs/16` 3.8) | beds 4; scatter types 3 | decor: hedge, scarecrow | 130 C; wood 10, fiber 6 |
| 3 | 9 / Nature II | Garden with an arbor, a well | Water (a watered bed yields double at the next gather) | beds 6; scatter types 5 | decor: well; rare seeds | 200 C; wood 16, stone 10, planks 6 |
| 4 | 16 | A: arched rose walk, colorful beds. B: rows of vegetable beds, poles and netting | A Flower Garden: grow flowers with color variants; butterfly ambience. B Vegetable Patch: grow vegetable/fruit types (unlocks types for the Café recipe collection) | beds 7; scatter types 7 | A: flower decor family (6 colors). B: vegetable patch decor family | 330 C; stone 24, planks 10, clay 16 |
| 5 | 21 / Nature IV | Large garden: arbor, beehive, night lanterns | Crossbreed (discover a new color variant from two flower types -> collection) | beds 8; scatter types 8 | decor: beehive | 520 C; planks 16, brick 16, glass 8 |

#### Grove & Quarry

| L | AS / research | Silhouette | New action | Capacity | Recipes / unlocks | Cost |
|---|---|---|---|---|---|---|
| 1 | 7 / Nature I | Three trees, a cluster of rocks, a stump | Chop wood, break stone, dig a metal vein | trees 3, rocks 2, metal 1 | metal; decor: stump stool | 500 C; wood 12, stone 10 |
| 2 | 10 | Chopping block, wheelbarrow, clay pit | Plant saplings (create movable wild resource nodes on the island); dig clay | trees 4, rocks 3, metal 1, clay 1; saplings 3 | regular clay; decor: woodpile | 800 C; wood 16, stone 12, fiber 8 |
| 3 | 13 / Nature II | Terraced quarry, a winch | Dig a crystal vein | trees 5, rocks 4, metal 2, clay 1, crystal 1 | crystal; decor: rock pile | 1,280 C; stone 20, planks 8, metal 8 |
| 4 | 19 | A: dense grove of tall trees, mushroom-covered stumps. B: tunnel entrance, mine cart on rails | A Forest Grove: grow rare tree species (tree decor recipes); gather mushrooms. B Mine: search for veins (short tap-and-listen interaction, crystal/metal) | A trees 8, rocks 4. B rocks 6, metal 3, crystal 2 | A: 4 tree decor items. B: mining lamp, mine cart decor | 2,050 C; planks 12, brick 10, metal 16 |
| 5 | 23 / Nature IV | Large grove-quarry with a water wheel (specialization variants) | Master strike (optional rhythmic gathering; a successful strike gives extra materials) | total resource nodes 14; saplings 6 | decor: water wheel ornament | 3,280 C; planks 18, metal 24, crystal 8 |

#### Animal Corner

| L | AS / research | Silhouette | New action | Capacity | Recipes / unlocks | Cost |
|---|---|---|---|---|---|---|
| 1 | 11 / Nature I | Corner with a low fence, food bowl | Friendship path (leave food/toys); call the first pet | active pets 1 | decor: bird feeder | 1,100 C; wood 14, fiber 10 |
| 2 | 13 | Small doghouse, water bowl | Play (throw a ball, dangle a string) | active pets 2 | the 2nd pet's friendship path | 1,760 C; wood 18, fiber 14, planks 6 |
| 3 | 16 / Nature II | Play area with tunnels and climbing | Equip pet cosmetics | active pets 3; cosmetic slots 2 | decor: pet bed; the 3rd pet's friendship path | 2,820 C; stone 20, planks 12, fabric 8 |
| 4 | 20 | A: aviary tower, perches. B: obstacle course, ramp | A Bird House: release the flock (flock flight over the island). B Paw Park: teach tricks (new pet animations) | active pets 3; cosmetic slots 3 | A: bird decor family. B: obstacle course decor family | 4,510 C; planks 16, fabric 14, brick 14 |
| 5 | 24 / Nature IV | Animal garden with a fountain, night lamps | Stroll with a pet (the pet leads you to a hidden discovery) | active pets 3; cosmetic slots 4 | pet discoveries collection page | 7,210 C; brick 22, fabric 20, glass 12 |

The active pet cap is 3 (plan 3.7, performance); L4 and L5 grow behavior and content, not the count.

#### Pier

| L | AS / research | Silhouette | New action | Capacity | Recipes / unlocks | Cost |
|---|---|---|---|---|---|---|
| 1 | 9 / Nature I | Short wooden pier with one bollard | Fish (mini-game); collect shells | fish species 6 | decor: pier plank path | 700 C; wood 14, fiber 8 |
| 2 | 11 | Small hut at the end | Choose bait (species depends on bait) | species 12 | decor: fishing net rack | 1,120 C; wood 18, fiber 10, planks 6 |
| 3 | 14 / Nature II | Long pier, lantern post | Night fishing (night species) | species 18 | decor: buoy | 1,790 C; planks 12, metal 10, fabric 6 |
| 4 | 19 | A: shelter with a rowboat and drying nets. B: diving platform, ladder | A Fisher's Shelter: go out by boat (open-water species). B Diving Pier: dive (underwater shell and oyster collection) | species 22 | A: boat and net decor family. B: coral and starfish decor family | 2,870 C; planks 18, metal 16, fabric 12 |
| 5 | 24 / Nature IV | Large pier with an aquarium pool | Put in the aquarium (display caught species) | species 24; aquarium 8 | aquarium exhibit collection page | 4,590 C; planks 24, metal 22, glass 12 |

#### Library

| L | AS / research | Silhouette | New action | Capacity | Recipes / unlocks | Cost |
|---|---|---|---|---|---|---|
| 1 | 6 | Shelf and armchair under an awning | Read (Inspiration); do research | Inspiration cap 120; research tier I | decor: stack of books | 400 C; wood 12, stone 8 |
| 2 | 9 | Single-room stone library | Listen to a story (a resident tells an illustrated story) | Inspiration cap 160; tier II | resident stories shelf | 640 C; wood 14, stone 10, planks 4 |
| 3 | 13 / Knowledge II | Two stories, small dome | Draw an Inspiration card (illustrated build suggestion) | Inspiration cap 200; tier III | decor: reading armchair; Inspiration card deck | 1,020 C; stone 16, planks 8, brick 6 |
| 4 | 18 | A: archive with a map room and scroll shelves. B: arched, open-air reading courtyard | A Archive: look at the map (shows the reward of discovery-marked parcels in advance; discovery hints). B Reading Garden: read together (with residents; friendship) | Inspiration cap 250; tier IV | A: map and globe decor family. B: open-air reading furniture | 1,640 C; brick 14, planks 12, fabric 8 |
| 5 | 23 / Knowledge IV | Large library with a tower | Your own book (an illustrated book from your Creation portfolio; displayed on the shelf) | Inspiration cap 300; tier V | the whole 1.0 Research Tree (`docs/65`) | 2,620 C; brick 20, planks 18, glass 10 |

#### Laboratory

| L | AS / research | Silhouette | New action | Capacity | Recipes / unlocks | Cost |
|---|---|---|---|---|---|---|
| 1 | 14 / Knowledge I | Experiment bench, alembic, small chimney | Produce glass | surface effects 0 | glass; decor: test flasks | 2,000 C; stone 18, metal 10, crystal 4 |
| 2 | 16 | Small domed laboratory | Mix surface effects (metallic, pearlescent, matte/glossy) | effects 3 | effects are used in the editor and in decor | 3,200 C; brick 8, metal 14, crystal 6 |
| 3 | 18 / Knowledge II | Building with pipes and twin chimneys | Run an experiment (combine 3 materials -> discovery card) | effects 5; experiments 12 | decor: glass dome lamp; glowing glass part | 5,120 C; brick 12, metal 18, glass 8 |
| 4 | 21 | A: alchemy house with colored flasks and a cauldron. B: workshop with gears and antenna arms | A Alchemy Workshop: produce colored glass and glowing surfaces. B Mechanics Lab: produce mechanism parts (gear, spring, lever) | effects 7; experiments 20 | A: stained glass part family. B: 3 new behaviors for Animate | 8,190 C; brick 18, metal 24, glass 12 |
| 5 | 25 / Knowledge IV | Institute with an observation tower | Produce mirror and chrome surfaces; experiment notebook (all discovery cards) | effects 9; experiments 30 | experiments collection page | 13,110 C; brick 26, glass 20, crystal 14 |

The color palette is complete from day one (K20); the Laboratory unlocks **surface effects**, not colors.

#### Observatory

| L | AS / research | Silhouette | New action | Capacity | Recipes / unlocks | Cost |
|---|---|---|---|---|---|---|
| 1 | 12 / Knowledge I | Telescope on a platform | Sky Dial: choose the time of day; look at the stars (night discovery) | phases 4 | decor: garden telescope | 1,400 C; stone 16, metal 8 |
| 2 | 14 | Small dome | Sky Dial: choose the weather (clear, cloudy, rain) | weather presets 3 | rain puddle discoveries | 2,240 C; stone 20, metal 10, planks 6 |
| 3 | 17 / Knowledge II | Rotating dome with a slit opening | Join constellations (connect the dots) | constellations 12 | decor: star lantern | 3,580 C; brick 10, metal 16, glass 6 |
| 4 | 20 | A: hemispherical planetarium. B: station with a wind rose and a measuring balloon | A Star House: choose a night sky preset (comet, northern lights). B Weather Station: choose a weather event (snow, fog, rainbow) | A sky presets 4. B weather presets 6 | A: star decor family. B: wind rose and pinwheel decor family | 5,730 C; brick 16, metal 22, glass 10 |
| 5 | 24 / Knowledge IV | Twin domes, a beam of light at night | Summon a sky event (meteor shower: rare night discoveries appear) | constellations 24 | sky discoveries collection page | 9,180 C; brick 24, glass 16, crystal 12 |

#### Music Studio

| L | AS / research | Silhouette | New action | Capacity | Recipes / unlocks | Cost |
|---|---|---|---|---|---|---|
| 1 | 15 / Art I | Small stage, a drum | Rhythm game; choose an island music layer | layers 2 | decor: music box | 2,400 C; wood 20, planks 6, fabric 4 |
| 2 | 17 | Studio hut with speakers | Play records (record collection) | layers 4; records 8 | record collection page | 3,840 C; planks 10, fabric 8, metal 12 |
| 3 | 19 / Art II | Glass front, roof antenna | Play together (residents accompany you); assign a music layer to a zone | layers 6; records 16 | decor: wind chime | 6,140 C; planks 14, fabric 12, metal 20, glass 6 |
| 4 | 22 | A: open-air stage with light poles. B: soundproof recording room, microphone tower | A Concert Stage: give a mini concert (residents and visitors gather). B Recording Room: record sounds (a new sound set for the Animate "make a sound" behavior) | layers 7; records 20 | A: stage and lighting decor family. B: instrument decor family | 9,830 C; planks 22, fabric 18, metal 28, glass 10 |
| 5 | 25 / Art IV | Lit-up music house, a music-note sculpture on the roof | Record an island song (save the layer arrangement with an emblem, recall it with one tap) | layers 8; song slots 3; records 24 | in 1.1 the Melody Box is linked to this building | 15,730 C; planks 34, fabric 26, glass 16, crystal 12 |

#### Sports Field

| L | AS / research | Silhouette | New action | Capacity | Recipes / unlocks | Cost |
|---|---|---|---|---|---|---|
| 1 | 16 / Movement I | Grass field, one goal | Play ball | emotes 2 | decor: goal | 2,800 C; wood 20, fiber 16, fabric 4 |
| 2 | 18 | Lined field, a bleacher bench | Change the field surface (football, basketball) | surfaces 2; emotes 4 | decor: basketball hoop | 4,480 C; planks 10, metal 12, fabric 8 |
| 3 | 20 / Movement II | Field with floodlight poles, a scoreboard sign | Play together (residents join; no score table) | surfaces 3 (tennis); emotes 6 | walk animation 1 | 7,170 C; planks 14, metal 20, brick 12 |
| 4 | 22 | A: field surrounded by a running track. B: open gym with a trampoline and balance equipment | A Athletics Track: run (running and walking animation set). B Gymnastics Hall: jump and balance (acrobatic emote set) | emotes 10 | A: track and hurdle decor family. B: gymnastics equipment decor family | 11,470 C; brick 22, metal 30, fabric 18 |
| 5 | 25 / Movement IV | Mini stadium, flag poles | Build a course (place sports stations on the island, run the course) | emotes 12; stations 6 | sports station decor family | 18,350 C; brick 34, metal 40, glass 16 |

#### Café

| L | AS / research | Silhouette | New action | Capacity | Recipes / unlocks | Cost |
|---|---|---|---|---|---|---|
| 1 | 5 | Counter with a parasol | Take requests (visitor request -> Coins) | simultaneous requests 1; recipes 4; seats 2 | decor: garden table | 300 C; wood 10, fiber 6 |
| 2 | 8 | Kiosk with an awning, two tables | Prepare a treat (choose a recipe, serve it to a visitor) | requests 2; recipes 8; seats 4 | decor: parasol | 480 C; wood 12, stone 8, fabric 4 |
| 3 | 13 / Community II | Roofed shop, display window | Menu of the day (the recipe in the display window decides the visitor type) | requests 3; recipes 14; seats 6 | decor: chair | 770 C; planks 8, brick 6, fabric 6 |
| 4 | 18 | A: with an oven chimney and a cake display. B: garden with an arbor and a samovar | A Patisserie: decorate a cake (illustrated decorating interaction). B Tea Garden: tea service (long seating, resident chats) | requests 3; recipes 20; seats 8 | A: cake and display decor family. B: arbor and samovar decor family | 1,230 C; planks 12, brick 12, fabric 10 |
| 5 | 23 / Community IV | Café with a garden and string lights | Special-day table (celebrate a resident's story step) | requests 4; recipes 24; seats 8 | the recipe collection page can be completed | 1,970 C; brick 18, fabric 16, glass 8 |

#### Market

| L | AS / research | Silhouette | New action | Capacity | Recipes / unlocks | Cost |
|---|---|---|---|---|---|---|
| 1 | 13 / Community I | Single stall, scales | Sell surplus materials | sale type: raw | — (the action itself) | 1,700 C; wood 16, fiber 12 |
| 2 | 15 | Two stalls, colorful awning | Buy from the merchant (rotating shelf; refresh rule `docs/24`) | shelf 3 | decor: stall awning; 6 Market-only decor items in rotation | 2,720 C; stone 16, planks 8, fabric 6 |
| 3 | 17 / Community II | Covered bazaar, arched entrance | Place an order (buy the raw material you want with Coins; limit `docs/24`) | shelf 6; sale: processed too | theme skin shelf | 4,350 C; planks 12, fabric 10, brick 10 |
| 4 | 21 | A: shop full of old things, hanging lanterns. B: exchange counter with boards and crates | A Antique Shop: buy old things (rare decor recipes, collection items). B Material Exchange: trade (convert a raw material into another raw material) | shelf 8 | A: antique decor family. B: crate and scales decor family | 6,960 C; planks 18, fabric 16, brick 16 |
| 5 | 24 / Community IV | Market with a clock tower | Hold a market (three merchants come at once; the event token shop opens here) | shelf 9; merchants 3 | Keepsake Shop shelf | 11,140 C; brick 24, fabric 22, glass 12 |

#### Square

| L | AS / research | Silhouette | New action | Capacity | Recipes / unlocks | Cost |
|---|---|---|---|---|---|---|
| 1 | 17 / Community I | Paved area, notice board | Look at the weekly creative theme (Inspiration card + photo quest); start an event | boards 1 | event frame | 3,200 C; stone 40, brick 8 |
| 2 | 19 | Fountain in the middle, benches | Event shop (spend tokens) | shop shelf 6 | decor: square fountain | 5,120 C; stone 48, brick 12, metal 12 |
| 3 | 21 / Community II | Stage, pennant poles | Exhibit a Creation (place your own Creation on a pedestal; residents come and react) | pedestals 3 | exhibition reactions | 8,190 C; brick 20, planks 14, fabric 12 |
| 4 | 23 | A: area with tents and string lights. B: open gallery with sculpture pedestals and frames | A Festival Ground: decorate (seasonal decorations are set up in the square with one tap). B Art Square: hang pictures (display Drawing Board drawings in frames) | A pedestals 3. B pedestals 6, frames 6 | A: festival decor family. B: pedestal and frame decor family | 13,110 C; brick 28, fabric 22, metal 24, glass 10 |
| 5 | 25 / Community IV | Large square with a monument pedestal, clock post | Start an island celebration (at any time: all residents gather, music, confetti) | pedestals A 4 / B 8 | in 2.0, the Master Work pedestal | 20,970 C; brick 40, fabric 28, glass 20, crystal 16 |

#### Tailor (1.1)

| L | AS / research | Silhouette | New action | Capacity | Recipes / unlocks | Cost |
|---|---|---|---|---|---|---|
| 1 | 9 / Art I | Sewing bench, bolts of fabric | Sew clothes | clothing recipes 6 | basic top/bottom recipes | 800 C; wood 12, fiber 14 |
| 2 | 11 | Small shop with a mannequin | Apply a print (print a Drawing Board drawing on clothes) | recipes 12; print slots 4 | printed T-shirt family | 1,280 C; planks 6, fabric 6, fiber 16 |
| 3 | 14 / Art II | Two stories, display window | Change the cut (sleeve length, skirt length, fit) | recipes 20; prints 8 | jacket and skirt families | 2,050 C; planks 10, fabric 12, metal 8 |
| 4 | 19 | A: hat blocks, a display with feathers. B: courtyard with dye vats and hanging fabric | A Hatter: sew hats and accessories. B Fabric Dye House: produce patterned fabric (checkered, polka dot; for clothes and furnishings) | recipes 28 | A: hat/bag family. B: patterned rug and cushion family | 3,280 C; planks 14, fabric 20, brick 12 |
| 5 | 23 / Art IV | Fashion house, rotating display | Fashion show (residents wear the clothes you designed) | recipes 36; prints 12 | the clothing collection page can be completed | 5,240 C; brick 20, fabric 28, glass 12 |

#### Harbor (1.1)

| L | AS / research | Silhouette | New action | Capacity | Recipes / unlocks | Cost |
|---|---|---|---|---|---|---|
| 1 | 12 / Community I | Quay, a moored rowboat, a small balloon with a basket | Discovery Balloon trip (no-wait mini-game -> materials, discoveries) | routes 1 | the Arrival Point is linked to the quay | 1,500 C; wood 18, stone 14 |
| 2 | 14 | Harbor hut, flag pole | Set sail to sample islands (visit the bundled islands from here) | routes 1; sample island list | souvenir stamp collection | 2,400 C; stone 20, planks 8, metal 8 |
| 3 | 17 / Community II | Long quay, a lighthouse at the end | Choose a route (coast, open sea, above the clouds) | routes 3 | route-specific discoveries | 3,840 C; planks 14, brick 10, metal 14 |
| 4 | 21 | A: large balloon tower, rope winch. B: quay for multi-masted sailboats | A Balloon Station: long trip (2 new routes, rare materials). B Sailboat Quay: invite guests (special guest visitors) | A routes 5. B guest types 4 | A: balloon and cloud part family. B: sailor decor family | 6,140 C; planks 20, brick 16, fabric 14 |
| 5 | 25 / Community IV | Large harbor, customs tower | Message in a bottle (export / import a Blueprint code with an illustrated card; behind the parent gate) | stamps 24 | in 1.5 friend visits, in 2.0 the world map, come from this building | 9,830 C; brick 24, metal 30, glass 12 |

#### Museum (1.1)

| L | AS / research | Silhouette | New action | Capacity | Recipes / unlocks | Cost |
|---|---|---|---|---|---|---|
| 1 | 13 / Knowledge I | Single hall, stepped entrance | Exhibit a collection (place it in a display case -> permanent Liveliness Points) | display cases 6 | decor: exhibit pedestal | 1,800 C; stone 20, planks 6 |
| 2 | 15 | Columned entrance | Exhibit your own Creation | display cases 12; pedestals 2 | decor: info plaque (with emblem) | 2,880 C; stone 26, brick 8, planks 8 |
| 3 | 18 / Knowledge II | Two-winged building | Exhibition tour (a guide resident shows visitors around) | display cases 20; pedestals 3 | visitor type: curious traveler | 4,610 C; brick 14, metal 10, glass 6 |
| 4 | 22 | A: skeleton arch, fossil courtyard. B: gallery with skylights | A Natural History: assemble fossils (piece matching; discovery collection). B Art Gallery: arrange an exhibition (place drawings and Creations in a wall/pedestal layout) | A display cases 26. B pedestals 6, frames 8 | A: fossil and shell decor family. B: gallery furniture | 7,370 C; brick 20, glass 10, fabric 12 |
| 5 | 25 / Knowledge IV | Large domed museum | Night museum (special night lighting and night discovery) | display cases 32 | museum collection page | 11,800 C; brick 28, glass 18, crystal 12 |

#### Art Studio (1.1)

| L | AS / research | Silhouette | New action | Capacity | Recipes / unlocks | Cost |
|---|---|---|---|---|---|---|
| 1 | 15 / Art I | Easel under an awning | Paint a pattern (produce a new parametric pattern) | patterns +4 | decor: easel | 2,400 C; wood 20, clay 12, fabric 4 |
| 2 | 17 | Workshop with wide windows | Produce a surface texture (wood grain, weave, mosaic) | textures 3 | textures in the editor | 3,840 C; planks 10, clay 16, fabric 8 |
| 3 | 19 / Art II | Studio with a glass roof | Make a stamp (your own stamp for the Drawing Board) | textures 6; stamps 8 | stamp sets | 6,140 C; planks 14, brick 12, glass 6 |
| 4 | 22 | A: with a kiln and pottery shelves. B: with scaffolding and large wall panels | A Ceramics Workshop: throw pottery (clay -> pottery/tiles; glaze effects). B Mural Workshop: make a large picture (combine a 2x2 board into one picture) | textures 8; stamps 12 | A: ceramic decor and tile family. B: wall panel and panel frame family | 9,830 C; planks 22, brick 20, glass 10 |
| 5 | 25 / Art IV | Art house with a sculpture garden | Mix textures (derive a new one from two textures) | textures 12; stamps 16 | in 1.2 the pattern generator is in this building | 15,730 C; brick 30, glass 16, crystal 12 |

#### Photo Studio (1.2)

| L | AS / research | Silhouette | New action | Capacity | Recipes / unlocks | Cost |
|---|---|---|---|---|---|---|
| 1 | 16 / Art I | Backdrop curtain, tripod | Choose a pose (studio poses in photo mode) | poses +6 | decor: tripod | 2,800 C; wood 20, fabric 6, metal 8 |
| 2 | 18 | Small studio, light umbrella | Choose filters and frames | filters +6; frames +6 | share card templates 2 | 4,480 C; planks 10, fabric 10, glass 4 |
| 3 | 20 / Art II | Studio with light poles | Take a portrait (character card with a chosen backdrop) | backdrops 8; poses +12 | character card templates | 7,170 C; planks 14, metal 18, glass 8 |
| 4 | 23 | A: portrait hall with multiple backdrops. B: hide hut, long lens | A Portrait Studio: group pose (with residents and animals). B Nature Photographer: close-up shot (animal and discovery photo quests) | A group poses 6. B photo quests 12 | A: studio decor family. B: nature photography collection page | 11,470 C; brick 20, fabric 18, glass 12 |
| 5 | 26 / Art IV | Studio with a small curtained cinema front | Choose a clip template (camera paths for the orbit clip) | camera paths 8 | open-air screen decor | 18,350 C; brick 30, glass 20, crystal 14 |

#### Greenhouse (1.2)

| L | AS / research | Silhouette | New action | Capacity | Recipes / unlocks | Cost |
|---|---|---|---|---|---|---|
| 1 | 18 / Nature I | Low glass tunnel | Grow rare plants | beds 2; rare species 4 | decor: glass dome pot | 3,400 C; planks 8, metal 10, glass 8 |
| 2 | 20 | Glass house with a gable roof | Bloom out-of-season flowers | beds 3; species 8 | seasonal flowers in every theme | 5,440 C; planks 12, metal 14, glass 12 |
| 3 | 22 / Nature II | Domed greenhouse | Choose a climate room (tropical, arid, humid) | beds 4; species 14 | plant decor specific to the climate group | 8,700 C; brick 14, metal 20, glass 18 |
| 4 | 25 | A: tall palm dome. B: half-buried, dim cellar | A Botanical Garden: grow giant plants (large plant decor). B Mushroom and Fern Cellar: grow plants that glow at night | beds 5; species 20 | A: giant plant family. B: glowing plant family (gives light) | 13,930 C; brick 22, metal 28, glass 26 |
| 5 | 28 / Nature IV | Multi-domed palm house | Seed bank (use every plant in the collection as a scatter type) | beds 6; species 24 | all seeds in the plant brush | 22,280 C; brick 32, glass 36, crystal 16 |

#### Beach & Pool (1.2)

| L | AS / research | Silhouette | New action | Capacity | Recipes / unlocks | Cost |
|---|---|---|---|---|---|---|
| 1 | 19 / Movement I | Sand beach, two sun loungers, a parasol | Rest (Inspiration); build a sandcastle (Easy Build sand parts) | sun loungers 2 | sand part family | 3,800 C; wood 24, fiber 20, fabric 8 |
| 2 | 21 | Wooden platform, changing cabin | Swim (swimming animation set) | sun loungers 4 | swimsuit clothing family; decor: life ring | 6,080 C; stone 30, planks 12, fabric 12 |
| 3 | 23 / Movement II | Pool, diving board | Jump and slide (water slide) | sun loungers 4; pools 1 | poolside decor family | 9,730 C; brick 16, planks 16, glass 8 |
| 4 | 26 | A: hut with surfboard racks. B: garden with a hot pool and hammocks | A Surf Club: surf (wave interaction, surf emote set). B Spa Garden: rest in the hot pool (the strongest Inspiration activity) | sun loungers 6 | A: surf decor family. B: spa decor family | 15,560 C; brick 24, fabric 22, glass 12 |
| 5 | 29 / Movement IV | Beach club, pier with string lights | Beach get-together (residents gather, music, sunset photo spot) | sun loungers 6 | summer collection page | 24,900 C; brick 34, glass 20, crystal 14 |

#### Playground (1.2)

| L | AS / research | Silhouette | New action | Capacity | Recipes / unlocks | Cost |
|---|---|---|---|---|---|---|
| 1 | 20 / Movement I | Swing, sandpit | Swing; child residents come | child residents 1 | decor: sand bucket | 4,200 C; wood 24, metal 10, fabric 6 |
| 2 | 22 | Slide, seesaw | Hide and seek (mini-game) | child residents 2 | decor: seesaw | 6,720 C; planks 12, metal 16, fabric 10 |
| 3 | 24 / Movement II | Climbing tower, net | Climb and slide (course) | child residents 2; equipment 5 | decor: climbing net | 10,750 C; planks 18, metal 24, brick 12 |
| 4 | 27 | A: tree house, rope bridges. B: carousel, small Ferris wheel | A Adventure Park: cross the rope bridge (tree house discoveries). B Funfair Corner: ride the carousel | child residents 3; equipment 7 | A: tree house part family. B: funfair part family | 17,200 C; planks 26, metal 32, fabric 20 |
| 5 | 30 / Movement IV | Large park, entrance arch with flags | Your own toy (attach an Animated Creation of yours to the park; child residents use it) | toy slots 3 | play collection page | 27,530 C; brick 34, metal 44, glass 16 |

### 3.8 Decor recipes in building unlocks (1.0)

Breakdown of the "building level unlock: 44" row in `docs/16` 3.2:

| Building | Count | Building | Count |
|---|---|---|---|
| House | 4 | Library | 2 |
| Workshop | 6 | Laboratory | 2 |
| Storehouse | 2 | Observatory | 2 |
| Master's Hut | 3 | Music Studio | 2 |
| Garden | 5 | Sports Field | 2 |
| Grove & Quarry | 4 | Café | 3 |
| Animal Corner | 2 | Market | 1 |
| Pier | 3 | Square | 1 |

Total 44. Items written with "decor:" in the tables count toward this number; specialization families are counted separately (family = a group of parts or decor, in the `docs/16` and `docs/14` catalogs).

### 3.9 L6–7 (1.1+, draft rule)

- The same invariants (3.1) apply. Coins: `base * 1.6^5` (x10.49) and `base * 1.6^6` (x16.78).
- AS gates spread over the 28–40 range: `L6 = min(max(aç+18, 28), 38)`, `L7 = min(max(aç+22, 32), 40)` (`aç` = the building's unlock AS) (`docs/24` §3.3). With the version caps: 1.1 (AS 28) buildings with aç <= 10 reach L6; 1.2 (AS 32) aç <= 14 L6, aç <= 10 L7; 1.3 (AS 36) aç <= 18 L6, aç <= 14 L7; 1.4 (AS 40) all buildings L7.
- L6–7 deepen the specialization (one new action per specialization); they add no new specialization.
- Their tables are written in the 1.1 content document and added to this file.

## 4. Data

```json
{
  "buildingId": "building.cafe",
  "level": 3,
  "silhouetteId": "sil.cafe.l3",
  "requires": { "as": 13, "research": { "branch": "yasam", "tier": 2 } },
  "cost": { "sikke": 770, "materials": { "res.plank": 8, "res.brick": 6, "res.cloth": 6 } },
  "newActions": ["action.cafe.daily_menu"],
  "capacity": { "requests": 3, "recipes": 14, "seats": 6 },
  "unlocks": [
    { "type": "recipe", "id": "deco.seat.cafe_chair_01" },
    { "type": "system", "id": "cafe.menu" }
  ],
  "interactionPoints": [ { "type": "sıra", "count": 3 }, { "type": "otur", "count": 6 } ]
}
```

```json
{
  "id": "spec.cafe.patisserie",
  "buildingId": "building.cafe",
  "nameKey": "spec.cafe.patisserie.name",
  "silhouettes": { "4": "sil.cafe.l4a", "5": "sil.cafe.l5a" },
  "actions": ["action.cafe.decorate_cake"],
  "unlocks": [ { "type": "family", "id": "family.deco.patisserie" } ],
  "respecCost": { "sikke": 615 }
}
```

- `respecCost.sikke` = L4 Coins / 2 (the validator computes it).
- Player state is the `buildings` record in `docs/10` 4: `level`, `spec`, `specsUnlocked[]`.
- Commands: `building.upgrade {id, expectedLevel, spec?}`, `building.specialize` (within L4), `building.respecialize {id, spec}`.
- `expectedLevel` makes the command idempotent: if the current level does not match the expected one, it is rejected.
- Unlocks (`unlocks`) are granted one by one while the command is processed, and each one is safe against the "already exists" state (granting again creates no duplicates).

## 5. Error cases

| Error | Cause | Prevention | Detection | Recovery |
|---|---|---|---|---|
| "Number-only" level | content error | D2, D3 | CI | the build breaks |
| Double upgrade | double tap | `expectedLevel` | command rejected | the level goes up once, the cost is deducted once |
| Cost deducted, level not raised | interruption | single atomic command | log replay | all or nothing |
| Closed during the animation | the player left | state is in the command | load | the building is at the new level; the animation does not repeat |
| Missing silhouette | content missing | D1, D10 | CI; runtime | the previous silhouette + a diagnostic log entry; the actions still unlock |
| Upgrade request without requirements | UI/state race, tampered client | re-check in the command | command rejected | nothing is spent; the preview shows what is missing |
| Material above the Storehouse cap | balance error | D8 | CI | the build breaks |
| A material with no source is required | balance error | D7 | CI | the build breaks |
| Unknown specialization ID | version difference | IDs are never deleted | load | `spec` is kept, the building is drawn with the generic L4 silhouette (A), actions are hidden |
| Not enough Coins to switch specialization | — | the button sleeps, the cost is pictured | command | nothing changes |
| Unlock already exists | unlocked from another source | unlocks are idempotent | — | skipped silently, no duplicate |
| Level out of range | corrupted save | schema 1..5 (1..7 in 1.1–1.2) | load | clamped to the nearest valid level, diagnostic log entry |
| Capacity drop | slot count dropped after a specialization change | capacity is kept independent of specialization; for the dependent ones (pedestal count), the surplus is kept | command | surplus items stay in place, new ones cannot be added; nothing is deleted |
| Upgrade on a STORED building | UI error | button hidden | command rejected | "place it on the island first" pictogram |

## 6. Tests and acceptance criteria

- Content validator D1–D12: 0 errors for the 16 buildings of 1.0 x 5 levels x 2 specializations.
- Formula test: the 3.2 table is generated exactly from the formula.
- Material test: D7 and D8 for every cost row.
- Silhouette test: each building's 7 silhouettes are distinguishable from each other in a single-color fill (similarity score below the threshold); icon renders at 24/32/48/64 px are readable.
- Property-based: random upgrade/specialize/switch specialization/store/place sequences -> the level never decreases; an unlocked recipe is never lost; resources never go negative; total spending = the tables.
- Kill test: the process is killed at every step of the `building.upgrade` write.
- Closing the app during the upgrade animation (plan 9 edge scenario).
- Economy simulator: 3 days -> at least 3 buildings at L3; 7 days -> the first L4; 90 days -> at least 10 of the 1.0 buildings at L5, all at L4+ (within +-15% of the target curve). Long horizon: 1 year -> all 1.0 buildings at L5; 18 months -> most buildings at L6+; 2 years -> all at L7. The "no progress for 48 hours" alarm is not triggered by upgrades.
- Playtest: pick rate within specialization pairs 30%–70%.
- No-text build: the upgrade and the specialization choice are completed without reading text; the child answers "what will it turn into" from the ghost (at least 4 of 5 children).
- Performance: the upgrade animation drops no frames on the minimum device (the new silhouette is ready before the animation).

## 7. Dependencies

`docs/06` and `docs/24` (Liveliness Points rewards), `docs/09` (milestone projects), `docs/10` (building ID, lot, panel), `docs/12` (Affinity, Inspiration cap), `docs/14` (editor tools, part families, Blueprint shelf), `docs/16` (decor recipes, plant brush), `docs/20` (residents, requests), `docs/21` (animals), `docs/22` (crafting recipes), `docs/23` (material sources, Storehouse cap), `docs/24` (balance, Market rules, simulator), `docs/26` (collection pages), `docs/28` (events), `docs/31` (photo mode sets), `docs/34` (music layers), `docs/47` (schema), `docs/48` (silhouette recipes, validator).

## 8. New constants (proposal)

All are validated with the economy simulator.

| Constant | Value | Note |
|---|---|---|
| Building `base` values | 3.2 table (80..4,200) | they rise in unlock order |
| Coins rounding | to 10 | |
| House and Garden L1 | free | tutorial |
| Material quantity tiers | small / medium / large (3.3) | |
| First-access AS of materials | 3.3 table | to be reconciled with `docs/23` |
| Storehouse caps | 30/10, 60/20, 100/40, 160/70, 240/110, 350/160 | |
| Storehouse specialization group | +80 | |
| Overflow chest | 20 | |
| Inspiration cap steps | 100 (no Library), 120, 160, 200, 250, 300 | G0: same as docs/24 §3.6 |
| Level AS gates | 3.7 tables | for 1.0 buildings L5 <= AS 25 |
| Research rule | L1: none; L3: II in any branch; L5: IV in any branch; tier <= Library level | 6 branches x 5 tiers; no domain-branch link (`docs/65` §3.5) |
| Specialization pairs | 24 pairs (3.7) | |
| Specialization switch cost | L4 Coins / 2, no materials | |
| Specialization pick balance | 30%–70% | playtest criterion |
| Silhouette count | 7 per building | 1.0: 112 |
| Preview alternation interval | 1.5 s | |
| Workshop intermediate values | L4: 120 parts, Blueprint shelf 20 | closed in G0: part budget L1–L5 40/80/80/120/150, Blueprint shelf L3 10, L5 30 (this file is consistent) |
| Outfit slots | 2, 4, 6, 8, 10 | closed in G0: House L1–L5 2/4/6/8/10 (this file is consistent) |
| Active pets | 1, 2, 3, 3, 3 | plan cap 3 |
| Café capacities | requests 1–4, recipes 4–24 | to be reconciled with the plan's "40 recipes" target |
| 1.1–1.2 building AS gates | 1.1 buildings <= 25, 1.2 buildings include values between 26 and 30 | Product decision (plan §3.14): the AS cap is 25 in 1.0, 28 in 1.1, 32 in 1.2, 36 in 1.3, 40 in 1.4; the tables fit within these caps |
| L6–L7 gate formula | L6 min(max(aç+18,28),38); L7 min(max(aç+22,32),40) | `docs/24` §8 |
| L6–7 multipliers | 10.49 and 16.78 | continuation of the formula |
