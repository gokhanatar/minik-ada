# 23 — Resources
> Scope: 1.0 = 10 materials, 3 currencies, event token, natural and building resource nodes, Storehouse. 1.1-1.2 = Discovery Balloon (Harbor) and Greenhouse resources, L6-L7 yields. Online (1.5+) = Pearls become server-authoritative. 2.0 = second island/biome materials (new `Resource` records; no code changes).

## 1. Purpose and principles

This document defines every unit and material in the game one by one: where it comes from, what it is spent on, what its cap is, and how it appears and is gathered on the island. Numerical balance (formulas, thresholds, the Effort Points (EP) model) lives in docs/24; this document holds only per-record values and the gathering flow.

Principles:

1. **Few units, clear purpose.** 3 currencies + 10 materials + a temporary event token. Adding a new unit requires an ADR.
2. **Recipes, not stock.** The inventory does not hold "thousands of item counts"; it holds owned recipes and the stock of the 10 materials (plan §3.8). A copy of a decoration is produced from materials at placement time, and removing it refunds 100% of its materials.
3. **Gathering is an action, not a wait.** Resource nodes do not refill with the clock; they refill as the player does other things (docs/24 §3.8).
4. **Creativity costs no materials.** Basic building pieces cost no resources (K20). Materials are for special piece families, furniture, decor, clothing and buildings.
5. **Understandable without reading.** Each material's icon is a render of its in-world model (K19). Quantities of 1-5 are shown as dots; larger amounts as a filling jar.
6. **Nothing is lost.** When the Storehouse is full, gathering does not start and spends no charge; refunds may exceed the cap.

## 2. Decisions

| Decision | Outcome |
|---|---|
| K4 | Coins (Sikke), Inspiration, Pearls, 10 materials, event token. No other units. |
| K15 | No resource refills over time; regeneration is driven by Effort Points (EP). |
| K19 | Icons are model renders; no emoji/symbols for materials. |
| K20 | Basic pieces are free and unlimited. |
| Plan §3.8 | 6 raw (wood, stone, fiber, metal, crystal, clay), 4 refined (plank, brick, cloth, glass). 100% refund on removal. |

## 3. Rules and flows

### 3.1 Currencies (summary; balance in docs/24)

| ID | Name | Purpose | Source | Spending | Cap | HUD |
|---|---|---|---|---|---|---|
| `cur.soft.sikke` | Coins | Growth: buildings, upgrades, parcels, catalog | Requests, quests, exploration, Market sales | docs/24 §3.5 | None | Always at the top |
| `cur.play.ilham` | Inspiration | Unlocks: research, special recipes | Activities (only by playing) | docs/24 §3.6 | 100 -> 300 (Library) | Always at the top |
| `cur.premium.inci` | Pearls | Cosmetic catalog only | 1.0: achievements, pages, events | docs/25 §3.6 | None | Only in the shop and on the Notebook reward screen |
| `cur.event.<etkinlik>` | Event token | Event shop | Event quests and nodes | docs/28 | None; converted to Coins when the event ends | Only during the event, below the quest bubble |

### 3.2 The ten materials

The base value `v` is the input to the Market buy/sell formulas (docs/24 §3.10). The "Cap" column is the Storehouse L0 -> L5 range (full table in docs/24 §3.9).

| # | ID | Name | Group | First access | Source | Use | Cap (L0 -> L5) | v |
|---|---|---|---|---|---|---|---|---|
| 1 | `res.raw.wood` | Wood | Common raw | Island Level (AS) 1 | Natural trees; Grove (AS 8) | Plank production; fences, hammocks, cookies; early building construction | 30 -> 400 | 2 |
| 2 | `res.raw.stone` | Stone | Common raw | AS 1 | Natural rocks; Quarry (AS 8) | Path tiles, brick and glass production, building foundations | 30 -> 400 | 2 |
| 3 | `res.raw.fiber` | Fiber | Common raw | AS 2 | Garden beds; shore reeds | Cloth production; flower pots, birdhouses; Cafe recipes; hats | 30 -> 400 | 2 |
| 4 | `res.raw.clay` | Clay | Common raw | AS 5 | Shore clay beds; Pier (AS 9) | Brick production; flower pots, pottery decor | 30 -> 400 | 3 |
| 5 | `res.raw.metal` | Metal | Rare raw | AS 8 | Quarry metal vein | Lanterns, doors, wheels, mailboxes; buildings L3+ | 10 -> 160 | 6 |
| 6 | `res.raw.crystal` | Crystal | Rare raw | AS 12 | Night explorations (Observatory); parcels with an ancient-stone marker; Quarry L3 crystal vein (AS 13) | Glass production; light-up decor; buildings L4+ | 10 -> 160 | 15 |
| 7 | `res.refined.plank` | Plank | Refined | AS 4 | Workshop L1: 2 wood -> 1 plank | Furniture, special pieces, building construction/upgrade | 15 -> 200 | 5 |
| 8 | `res.refined.brick` | Brick | Refined | AS 6 | Workshop L2: 2 clay + 1 stone -> 1 brick | Well, arch and wall families; buildings L2+ | 15 -> 200 | 8 |
| 9 | `res.refined.cloth` | Cloth | Refined | AS 6 | Workshop L2 (1.1: Tailor L1): 3 fiber -> 1 cloth | Clothing, hammocks, covers, flags; building ornaments | 15 -> 200 | 7 |
| 10 | `res.refined.glass` | Glass | Refined | AS 14 | Laboratory L1: 3 stone + 1 crystal -> 2 glass | Windows, lamps, glass panels; buildings L3+ | 15 -> 200 | 20 |

Notes:
- In 1.0 the Laboratory produces glass (the 10th material) and surface effects. Paint and alloy are **not materials** (G0 decision): in 1.1 they are Laboratory L4+ surface effects (no stock). K4's "10 materials" limit is preserved.
- Fish, seashells, seeds, records, insects and the like are **collection entries** (docs/26); no stock count is kept and they appear in no recipe.

### 3.3 Resource nodes

Resource node = an object that yields material when tapped. Fields: `resource`, `maxCharges`, `yield`, `owner` (nature | building). Regeneration follows the pool model (docs/24 §3.8): as EP accumulates, 1 charge is added to the emptiest node of that type. Charge cost `T`: wood 6, stone 6, fiber 6, clay 8, metal 10, crystal 16 EP.

**Natural nodes** (island objects; can be moved and stored, cannot be deleted)

| ID | Name | Material | Max charges | Yield | Where |
|---|---|---|---|---|---|
| `node.nature.tree_01` | Tree | Wood | 4 | 1 | 3 at start; 0-2 on new parcels depending on the seed |
| `node.nature.rock_01` | Rock | Stone | 4 | 1 | 2 at start; 0-2 on new parcels |
| `node.nature.reed_01` | Reed clump | Fiber | 3 | 1 | 0-1 on parcels that touch the shore |
| `node.nature.claybank_01` | Clay bed | Clay | 3 | 1 | 1 guaranteed on the first purchased parcel; 0-1 on shore parcels |

Natural node generation per parcel is deterministic: `seed = hash(playerId, parselKoordinatı)`. Rule: the first 8 purchased parcels together contain at least 4 trees, 3 rocks and 2 clay beds (guaranteed by the generator; docs/09).

**Building nodes** (interaction points of a building; they cannot be moved separately; if the building is stored, charges are preserved but cannot be gathered)

Garden (fiber):

| Level | Bed count | Max charges / bed | Yield |
|---|---|---|---|
| L1 | 3 | 4 | 1 |
| L2 | 4 | 4 | 1 |
| L3 | 5 | 4 | 2 |
| L4 | 6 | 5 | 2 |
| L5 | 6 | 5 | 3 |

Grove and Quarry:

| Level | Tree (5 charges) | Stone face (5 charges) | Metal vein (3 charges) | Crystal vein (2 charges) | Yield wood/stone | Yield metal | Yield crystal |
|---|---|---|---|---|---|---|---|
| L1 | 3 | 2 | 1 | 0 | 1 | 1 | - |
| L2 | 4 | 3 | 2 | 0 | 2 | 1 | - |
| L3 | 4 | 3 | 2 | 1 | 2 | 1 | 1 |
| L4 | 5 | 4 | 3 | 1 | 2 | 2 | 1 |
| L5 | 6 | 4 | 3 | 2 | 3 | 2 | 1 |

Pier (clay): L1 has 2 shore clay beds (3 charges, yield 1); yield 2 at L3; 3 beds at L5.

**Exploration materials** (not nodes; one-off): night exploration 2 crystal; ancient-stone marker 3 crystal; wreck marker 6 plank; rocky-outcrop marker 8 stone + 2 metal. These may exceed the Storehouse cap.

**What yield means.** The node count only sets the buffer size (how many taps can accumulate); the flow rate is set by `yield / T`. Expected flow (simulator input, 12 EP/min in active play):

| Material | Charges/min | Yield range | Units/min |
|---|---|---|---|
| Wood, stone, fiber | 2.0 | 1-3 | 2-6 |
| Clay | 1.5 | 1-2 | 1.5-3 |
| Metal | 1.2 | 1-2 | 1.2-2.4 |
| Crystal | 0.75 | 1 | 0.75 |

### 3.4 Gathering flow

1. The player taps a node that has charges. A charged node glows and sways gently (bundles of wood hanging like fruit on a tree, a shiny crack in a rock); an uncharged node stays still. There is **no** counter, clock or "x minutes left" text.
2. Pre-checks: (a) charges > 0, (b) the Storehouse cap for that material is not full. If the cap is full, gathering does not start: a full-jar pictogram + a soft "nope" chime; tapping it moves the camera to the Storehouse (or, if there is none, to the Storehouse silhouette in the Build catalog).
3. The character walks to the node (instantly if close), plays a 0.6-0.9 s gathering animation, and the material icon flies in an arc to the HUD. This is action feedback, not a wait; with the reduced-motion setting it drops to 0.2 s.
4. `HarvestCommand{nodeUid}`: charges -1, stock +yield (clamped to the cap; overflow is not granted, which is why step 2 checks "does it fit" before the cap is reached: a gather that does not fit is not started), EP +1.
5. **Batch gathering:** consecutive taps on nodes of the same type are queued, up to 5; the character visits them in order. Holding on a node gathers all of its charges in sequence (each charge is a separate command with its own EP).
6. When charges reach 0, the node switches to its "empty" look (bare branches, dull rock). Tapping it plays a hint animation: a tiny figure doing another activity -> the node refilling (wordless message: "do other things and it will refill").
7. Gathering can be undone (the command is reversed: stock -yield, charges +1, EP -1) only within the last 100 steps and if stock is sufficient.

### 3.5 Spending, refunds, missing materials

1. **Cost screen:** required materials are laid out as pictures; those on hand are filled and bright, missing ones are faded outlines (plan §5.4). Numbers are secondary.
2. **Tap a missing item:** the camera goes to the nearest charged node of that material. If there is no charged node, it goes to the nearest empty node and plays the hint from 3.4-6. If the material is refined, it shows the relevant station (Workshop, Laboratory). If the material is not yet unlocked, it shows the silhouette of the building that unlocks it and its AS badge.
3. **Refund:** when an object is removed with "delete", 100% of its materials return to stock (refined materials as refined). "Store" does not refund; the object waits in the inventory as a ready copy. Buildings cannot be removed, only moved/stored.
4. **Refunds and the cap:** refunds may exceed the cap (docs/24 §3.9-2).
5. **No Coin refunds:** Coins spent on recipe purchases, parcels, and building construction/upgrades are not returned. The undo window covers only reversible commands; building construction/upgrade cannot be undone (docs/46 §3.3), and there is no Coin refund either.
6. **Recycle Bin:** a deleted object stays in the bin for 7 days / 200 items (plan §4.10). Restoring from the bin spends the refunded materials again; if there are not enough, the object comes back free as a "ready copy" (the player must always be able to recover something deleted by accident), and the previously refunded materials are deducted from stock (never below 0).

### 3.6 Inventory model

| Section | Contents | Count |
|---|---|---|
| Recipes | Owned catalog and crafting recipes | ID set |
| Materials | Stock of the 10 materials | Integer |
| Ready copies | Stored objects, gift copies (quest/bundle), items returned from the bin | `assetId -> count` (small) |
| Blueprints | 200 local blueprint slots | docs/14 |
| Cosmetics | Owned character/pet parts | ID set |

A ready copy spends no materials when placed; if removed with "delete" it refunds no materials (closing the gift-copy refund exploit); it can only be taken back with "store". This distinction is kept in the `IslandObject.state.paid: bool` field (whether it was produced from materials).

## 4. Data

Schemas are in docs/47 (`Resource`, `Currency`, `ResourceNode`). Examples:

```json
{
  "id": "res.refined.glass",
  "ver": 1,
  "group": "refined",
  "nameKey": "item.res.refined.glass.name",
  "tags": ["material", "refined"],
  "baseValue": 20,
  "storageGroup": "refined",
  "unlock": { "type": "build", "building": "bld.knowledge.lab", "level": 1 },
  "whereToFind": [{ "type": "station", "building": "bld.knowledge.lab" }],
  "iconAsset": "res.refined.glass"
}
```

```json
{
  "id": "node.nature.tree_01",
  "ver": 1,
  "resource": "res.raw.wood",
  "maxCharges": 4,
  "yield": 1,
  "owner": "nature",
  "placementRule": "ground",
  "footprint": [[1]],
  "canStore": true,
  "canDelete": false,
  "states": { "charged": "anim.node.tree.ripe", "empty": "anim.node.tree.bare" }
}
```

A node in the island state: `IslandObject{uid, assetId: "node.nature.tree_01", pos, rot, state: {charges: 3}}`. Building nodes live in `BuildingState.nodes[{slot, charges}]`.

## 5. Failure cases

| Case | Cause | Prevention | Detection | Recovery |
|---|---|---|---|---|
| Charges above the maximum | Level downgrade (cannot happen), corrupt save, content update | Clamp on load | Schema + sanity check | `min(charges, maxCharges)` |
| All nodes stored, material cannot be found | Player moved the trees into the inventory | The missing-material hint also points to the node in the inventory | - | "Tap a missing item" opens the stored-items shelf of the Build catalog |
| Unknown material ID in the save | Older/newer version | IDs are never deleted, `remapTo` | Load | Remap; otherwise the stock goes to quarantine and the game still opens |
| App closed during gathering | Lifecycle | Command is atomic; the animation is visual only | Command journal | If the command was written, the stock counts as granted; if not, the charge remains |
| Negative stock after a refund | Bin-restore calculation | Clamp-to-0 rule (3.5-6) | Invariant test | Write to the log |
| Natural node generation found no space on the parcel | Terrain/water | The generator only picks flat, empty cells; guarantee count | Content QA bot: does the guarantee hold across 1,000 seeds | The node is given to the player's ready copies |
| Storehouse is full and the player does not notice | Child user | Full-jar pictogram on every attempt | Local analytics: `harvest_blocked_full` | The hint shows a Storehouse upgrade or a spending suggestion |

## 6. Tests and acceptance criteria

1. For each material: the source -> stock -> spend -> refund round trip is byte-identical (property-based test).
2. Cap: gathering cannot exceed the cap; refunds and rewards can; gathering is blocked after an overflow.
3. Regeneration: docs/24 §3.8 invariants; charges do not change while the app is closed; charges do not change when the clock is moved forward/back.
4. Generator: the first-8-parcels guarantee holds for 1,000 random `playerId` values.
5. "Tap a missing item" goes to the correct target for every material and every state (charged, empty, stored, locked, refined) (Playwright).
6. Text-free build: in a 4-6-year-old playtest, at least 4 of 5 children understand from the hint that the empty tree "will refill when you do something else" and move on to another action.
7. Simulator A6 (bottleneck) and A7 (Storehouse waste) are green.
8. Content validator: every material ID in each `Recipe`/building cost is one of the 10 records in this file; `whereToFind` is not empty.

## 7. Dependencies

docs/24 (formulas, caps, EP), docs/22 (refining recipes), docs/10-11 (building nodes and levels), docs/09 (parcel generator, exploration markers), docs/16 (removal/storage), docs/19 (tap flow), docs/26 (collection entries), docs/28 (event token), docs/47 (schemas).

## 8. New constants (proposed)

All of them will be validated with the economy simulator.

| Constant | Value |
|---|---|
| Material base values `v` | wood 2, stone 2, fiber 2, clay 3, metal 6, crystal 15, plank 5, brick 8, cloth 7, glass 20 |
| First-access AS values | wood/stone 1, fiber 2, plank 4, clay 5, brick/cloth 6, metal 8, crystal 11, glass 13 |
| Refining ratios | 2 wood -> 1 plank; 2 clay + 1 stone -> 1 brick; 3 fiber -> 1 cloth; 3 stone + 1 crystal -> 2 glass |
| Natural node charges | tree 4, rock 4, reed 3, clay bed 3; yield 1 |
| Starting nodes | 3 trees, 2 rocks |
| Parcel guarantee | at least 4 trees, 3 rocks, 2 clay beds across the first 8 purchased parcels |
| Garden / Grove and Quarry / Pier node tables | §3.3 |
| Exploration materials | night 2 crystal; ancient stone 3 crystal; wreck 6 plank; rocky outcrop 8 stone + 2 metal |
| Batch gathering queue | 5 |
| Gathering animation | 0.6-0.9 s (0.2 s with reduced motion) |

Plan gaps: (1) Closed in G0: paint/alloy are not materials; in 1.1 they are Laboratory L4+ surface effects. (2) Closed in G0: the Harbor (with the Discovery Balloon) is a 1.1 building; there is no Discovery Balloon resource in 1.0. (3) Crystal coming only from exploration between AS 12-13 constrains glass production; to be monitored with simulator A6.
