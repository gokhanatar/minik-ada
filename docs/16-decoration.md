# 16 — Decoration

> Scope: **1.0** 180 decor items in 13 categories, the `overlapClass` matrix, line-drag placement (paths, fences, walls, bridges), automatic corner joining, the plant brush (8 scatter kinds), placing on surfaces, the night light budget. **1.1–1.2** seasonal packs, house interior decor, new scatter kinds. **1.5+** no change (decor is entirely local). **2.0** biome sets.

## 1. Purpose and principles

Decor is the set of objects whose job is "making the island the player's own": plants, paths, fences, lights, furniture, ornaments. It is not a building (`docs/10`), not a Creation part (`docs/14`), and not terrain (`docs/17`).

1. **Themes come from parts, not from code.** There is no "Japanese garden" mode; there are stone lanterns + gravel + bamboo.
2. **Controlled interpenetration.** A bush leans against a fence, a pot sits on a table, flowers overlap; two cabinets do not interpenetrate. The rule is set by the `overlapClass` matrix, not by code.
3. **Placing items one by one is not a chore.** Linear decor is drawn; dense plants are painted with a brush.
4. **Rearranging is penalty-free.** Moving is free, removal refunds 100%.
5. **Decor is alive.** It can be sat on, gives light, sways; residents and animals use it.
6. **Every copy is visible in the budget.** Detail Points and the night light budget are always shown; the player never runs into a limit as a surprise.

## 2. Decisions

| Decision | Result |
|---|---|
| Plan 3.8 | Decor is an "owned recipe": the recipe is unlocked once, every copy consumes materials; removing refunds 100% |
| Plan 3.2 | Only **unique** decor gives Liveliness Points (CP); diminishing returns for the first 3 copies (table in `docs/06` §3.6) |
| Plan 4.2 | Every decor item must have a spatial definition: `footprint, collision, visualBounds, interactionPoints, placementRule, height, layer, rotation, scaleClass, sockets, selfSupported, overlapClass` |
| Plan 4.3 | The overlap matrix is a data file: plant-plant free, decor-decor up to 40%, solid-solid forbidden |
| Plan 4.6 | Scale classes: plants/rocks/small decor LIMITED (0.75–1.5), interactive furniture FIXED |
| Plan 13 items 12, 13 | Line-drag for paths/fences; automatic corner joining for fences/walls/paths (1.0) |
| Plan 13 item 11 and 4.11 | Plant brush: dense decor counts as a single object. Closed at G0: zone/plant brush is 1.0 (this file is consistent) |
| Plan 13 item 15 | Night budget for light-emitting objects |
| Plan 8 | MVP content target 180 decor items; triangle budget small <= 300, medium <= 800, large <= 2,000 |
| K13, K19 | All decor is procedural; icon = render of the model |
| K15 | Crafting and placement are instant |

## 3. Rules and flows

### 3.1 Categories and default spatial definition

| # | Category | ID prefix | Placement rule | Layer | Rotation step | Scale class | `overlapClass` | Size class |
|---|---|---|---|---|---|---|---|---|
| 1 | Plants (trees, bushes, flowers, pots) | `deco.plant.` | `ground` | 2 | 15 | LIMITED | `plant` | small/medium |
| 2 | Rocks and nature (rocks, logs, mushrooms) | `deco.nature.` | `ground` | 2 | 15 | LIMITED | `deco` (large rocks `solid`) | small/medium |
| 3 | Paths and ground cover | `deco.path.` | `ground` | 0 | 90 | FIXED | `flat` | small |
| 4 | Fences, walls, gates | `deco.fence.` | `edge` or `ground` | edge / 2 | 90 | FIXED | `linear` | small |
| 5 | Lighting | `deco.light.` | `ground` / `surface` / `ceiling` | 2 / 3 | 45 | FIXED | `deco` or `hanging` | small/medium |
| 6 | Seating (benches, chairs, cushions, hammocks) | `deco.seat.` | `ground` | 2 | 45 | FIXED | `deco` | medium |
| 7 | Tables and surfaces (tables, counters, shelves) | `deco.table.` | `ground` | 2 | 45 | FIXED | `solid` | medium |
| 8 | Rugs and covers | `deco.rug.` | `ground` | 1 | 15 | LIMITED | `flat` | small |
| 9 | Water and bridges (fountains, wells, bridges, water lilies) | `deco.water.`, `deco.bridge.` | `ground` / `water` | 2 | 90 | FIXED | `solid` / `linear` | medium/large |
| 10 | Statues, signs, flags | `deco.statue.`, `deco.sign.` | `ground` | 2 | 15 | LIMITED (signs FIXED) | `deco` | medium/large |
| 11 | Small props (baskets, book stacks, balls) | `deco.prop.` | `ground` / `surface` | 2 | 15 | LIMITED | `small` | small |
| 12 | Interactive and play (swings, hoops, music boxes) | `deco.play.` | `ground` | 2 | 45 | FIXED | `solid` | medium/large |
| 13 | Seasonal and event | `deco.season.` | mixed | mixed | mixed | mixed | mixed | mixed |

The table holds defaults; every definition writes its own values. The content validator lists definitions that deviate from their category default as warnings (not errors).

### 3.2 1.0 catalog: distribution of the 180 decor items

**By category:**

| # | Category | Count | Content summary |
|---|---|---|---|
| 1 | Plants | 34 | 10 trees, 8 bushes, 10 flower clusters, 6 pots |
| 2 | Rocks and nature | 12 | 5 rocks, 3 logs/branches, 2 mushrooms, 2 sand/seashell clusters |
| 3 | Paths and ground cover | 14 | 8 path families (stone, wood, gravel, brick, marble, sand, stepping stone, pier plank), 6 tiles/flooring |
| 4 | Fences, walls, gates | 14 | 6 fences, 4 low walls, 2 hedges, 2 garden gates |
| 5 | Lighting | 14 | 5 street/garden lamps, 3 lanterns, 3 hanging lights, 2 candles/oil lamps, 1 campfire |
| 6 | Seating | 16 | 5 benches, 4 chairs/stools, 3 cushions/poufs, 2 hammocks/deck chairs, 2 swing seats |
| 7 | Tables and surfaces | 10 | 4 tables, 2 counters, 2 shelves, 2 coffee tables |
| 8 | Rugs and covers | 8 | 5 rugs, 2 kilims, 1 picnic blanket |
| 9 | Water and bridges | 10 | 3 fountains, 1 well, 3 bridge families, 3 water ornaments (water lily, reeds, water stone) |
| 10 | Statues, signs, flags | 14 | 5 statues, 4 signs, 3 flag/pennant poles, 2 arches |
| 11 | Small props | 16 | basket, barrel, chest, book stack, ball, toy, teapot, watering can, etc. |
| 12 | Interactive and play | 10 | swing, seesaw, basketball hoop, goal, music box, wind chime, kite pole, bird feeder, mailbox, telescope |
| 13 | Seasonal and event | 8 | the set of 1 embedded seasonal event |
| | **Total** | **180** | |

A "family" (e.g. stone path, wooden fence) is a single catalog entry; end, corner and T pieces are automatic join variants and are not counted separately.

**By unlock source (every decor item is tied to exactly one source):**

| Source | Count | Note |
|---|---|---|
| Starting set (first 10 min) | 14 | includes the House's 5 decor items; plan curve "12+" |
| Island Level (AS) reward (AS 2–25) | 48 | 2 per level |
| Building level unlock | 44 | the "recipes/unlocks" in the `docs/11` tables |
| Research (Library) | 20 | per family; full definition of the tree in `docs/65` |
| Discovery and milestones | 14 | `docs/09` 3.7, 3.8 |
| Resident requests and stories | 18 | `docs/20`, `docs/27` |
| Collection page reward | 8 | `docs/26` |
| Market (traveling merchant) | 6 | only with Coins (Sikke) |
| Seasonal event | 8 | with tokens; if missed, Memento Shop |
| **Total** | **180** | |

**By theme tag:** neutral 96, tropical 44, forest 40. **By size class:** small 92, medium 66, large 22. **Carrying interaction points:** 52. **Light-emitting:** 22 (14 lighting + 8 from other categories).

Assumption: the 180 are the **free core catalog**; decor from store packs is outside this number (`docs/25`).

### 3.3 The `overlapClass` matrix

Classes:

| Class | Members |
|---|---|
| `building` | buildings and their lots, landmarks |
| `solid` | tables, counters, shelves, large rocks, fountains, play equipment, the default for baked Creations |
| `linear` | fences, walls, hedges, bridges |
| `deco` | benches, lamps, statues, signs, medium ornaments |
| `small` | small props |
| `plant` | trees, bushes, flowers, pots |
| `flat` | ground cover (layer 0), rugs/covers (layer 1) |
| `hanging` | hanging objects (layer 3) |
| `fx` | effects only: firefly nests, smoke, sparkles (no collision) |

The matrix applies when the **collision boxes** of two objects intersect. Values: `DENY` (INTERSECTING, not confirmed), a number (overlap is allowed up to at most this percentage of the smaller object's collision volume; OVERLAPPING, confirmed), `FREE` (unlimited; VALID).

| | building | solid | linear | deco | small | plant | flat | hanging | fx |
|---|---|---|---|---|---|---|---|---|---|
| **building** | DENY | DENY | DENY | DENY | DENY | DENY | DENY | DENY | FREE |
| **solid** | DENY | DENY | DENY | 15 | 25 | 25 | FREE | 10 | FREE |
| **linear** | DENY | DENY | JOIN | 25 | 40 | 40 | FREE | 25 | FREE |
| **deco** | DENY | 15 | 25 | 40 | 60 | 60 | FREE | 40 | FREE |
| **small** | DENY | 25 | 40 | 60 | 60 | FREE | FREE | 60 | FREE |
| **plant** | DENY | 25 | 40 | 60 | FREE | FREE | FREE | FREE | FREE |
| **flat** | DENY | FREE | FREE | FREE | FREE | FREE | LAYER | FREE | FREE |
| **hanging** | DENY | 10 | 25 | 40 | 60 | FREE | FREE | 40 | FREE |
| **fx** | FREE | FREE | FREE | FREE | FREE | FREE | FREE | FREE | FREE |

Special values:
- `JOIN`: linear pieces in the same `joinGroup` join at the seam (3.6); a different group or an intersection outside the seam is DENY.
- `LAYER`: layer 0 with layer 0 in the same cell is DENY (OCCUPIED); layer 1 with layer 1 at most 3 stacked, with an automatic 1-unit height difference; layer 0 with layer 1 is FREE.

Calculation rules:
- Overlap = intersecting volume / collision volume of the smaller object, integer percentage, rounded down. For multi-box objects, box intersections are summed (double counting is not corrected; by definition the boxes do not overlap).
- If an object overlaps several neighbors, each pair is checked separately; in addition the **total** overlap cannot exceed 80% (so an object is not fully buried).
- The matrix is symmetric; the content validator checks symmetry.
- The **approach cell** of an object with an interaction point must stay empty regardless of overlap; if it is covered, BLOCKED.
- Coplanar surface detection (z-fighting risk) runs even when overlap is allowed; a "nudge by 1 unit" fix is suggested (`docs/15`).
- Matrix file: `content/rules/overlap-matrix.json` (the same file as in `docs/15`). The `overlapClass` enum is defined in one place in `docs/47` (these 9 island classes + the editor classes `structure`, `ghost` from `docs/15`). Class names do not appear in code.

### 3.4 Placement rules

| `placementRule` | Where | Extra condition |
|---|---|---|
| `ground` | land cell on an unlocked parcel | footprint flat (`docs/17` 3.8); not a ramp |
| `ground` + `lineType: "edge"` | cell edge (fence, wall) | edge empty; at least one of the two adjacent cells is land |
| `surface` | another object's `surfaceArea` | host object is FIXED or `solid`; at most 2 levels of nesting (table -> tray -> cup) |
| `water` | water cell | water lily, reeds, water stone |
| `water` + `spanToLand: true` | water cells + both ends on land (bridge) | ends on land at the same height (3.6) |
| `ceiling` | in the air, `selfSupported` or socketed to a pole/tree | at least 12 units above the ground |
| `wall` | building or Creation wall socket | in 1.0 only inside Creations and in building exterior cladding slots |

The values are in English and can only be `ground | surface | wall | water | ceiling | free` (G0 decision; single spelling in `docs/47`). Edge and bridge placement are not separate values; they are expressed with the `lineType: "edge"` and `spanToLand: true` flags.

An object placed on a surface is a child of its host: when the host moves it moves too, when the host is stored it is stored too, and when the host is removed each is refunded separately.

### 3.5 Line-drag placement

Linear decor (paths, fences, walls, hedges, bridges) is placed in **drawing mode**.

**Entering the mode:** selecting a family with `linePlace: true` from the catalog opens drawing mode. At the top is a mode indicator (a drawing pencil pictogram) with an exit button next to it. In this mode a one-finger drag draws and two fingers control the camera (tool mode rule, `docs/19`). A single tap places a single piece.

**Two drawing types:**

| Type | Unit | Members | Finger trace |
|---|---|---|---|
| Cell drawing | cell | paths, hedges, thick walls, bridges | the cells the finger passes over, 4-connected (a diagonal jump inserts a cell in between) |
| Edge drawing | cell edge | fences, low walls, railings | between the corner points closest to the finger, corner to corner |

**Steps:**
1. Finger down: the starting cell/corner is highlighted.
2. Drag: every unit passed is added to the ghost. Gaps between samples are filled with Bresenham.
3. **Rewind:** if the finger goes back from the last added unit to the one before it, the last unit is removed from the ghost (no eraser needed).
4. **Straightening aid:** if the trace has deviated by less than 1 cell from a single axis since the start, it snaps to a straight line (when snapping is on).
5. Live cost on the ghost: material picture + dot row/bar; units covered by the materials on hand are filled, units not covered are faded outlines.
6. Invalid units are shown in red with a reason pictogram.
7. Finger up: confirmation bar (confirm / cancel). In the child setting, the "place on release" option is on by default (no confirmation wait; undone with a single undo).
8. Confirm: valid units with sufficient materials are placed with a single compound command (`island.line.place`). The number of skipped units is reported with a short animation.

**Limits and rules:**
- A drawing is at most 64 units.
- Path cell drawing: valid on ramp cells (follows the slope); invalid on water cells (needs a bridge); invalid on a building lot.
- Edge drawing: if the two sides are at different heights, the fence sits on the edge of the higher cell; valid on a building lot edge (a lot perimeter can be fenced); invalid on the edge in front of a door (BLOCKED).
- A drawing that passes over existing pieces of the same family skips that unit (no double placement) and charges nothing.
- A path drawing that passes over a different family: the "replace" option (the old piece is refunded, the new one is placed) is turned on with a toggle button in drawing mode; when off, it skips.
- **Erase by drawing:** in drawing mode, with the eraser button on, the same gesture removes pieces of the same family (100% refund); a single command.
- Gate: a garden gate piece is placed by tapping a unit on the fence; that edge becomes passable.
- Access: if the drawing cuts off access from the Arrival Point to a building door or interaction point, the last unit that cuts it off becomes BLOCKED and an "add a gate" fix is suggested.

### 3.6 Automatic corner joining

Every linear family has a `joinGroup` ID. Adjacent pieces in the same group join; different groups do not join (they stand side by side).

**Cell-type families (paths, hedges, thick walls):** each piece looks at 4 neighbors (N, E, S, W; same `joinGroup`, same height or connected by a ramp). The 4-bit mask reduces the 16 states to 6 shapes:

| Shape | Neighbor count | Mask example | Rotations |
|---|---|---|---|
| Single | 0 | 0000 | — |
| End | 1 | 1000 | 4 |
| Straight | 2, opposite | 1010 | 2 |
| Corner | 2, adjacent | 1100 | 4 |
| T | 3 | 1110 | 4 |
| Cross | 4 | 1111 | — |

Extra rule for paths: in a filled area of 2x2 or wider, the inner corners are filled (the corner bits of the 8-neighbor mask), so a wide path looks like a single surface rather than a "grid".

**Edge-type families (fences, low walls, railings):** joining is resolved **at the corner point**. At most 4 edge pieces connect to each corner point:

| Pieces at the corner | Post | Description |
|---|---|---|
| 1 | end post | where the fence ends |
| 2, opposite | intermediate post (every unit or every 2 units depending on the family) | continues straight |
| 2, adjacent | corner post | 90-degree turn |
| 3 | T post | |
| 4 | cross post | |

A panel piece fills the space between two posts; the panel length is fixed at 16 units. Between two adjacent edges with a height difference, the panel does not join; two end posts are placed.

**Bridges:** cell type, straight only; the end pieces stand on land cells (feet), the middle pieces are on water cells. Length 2–8 cells. The two end land cells must be at the same height. A bridge provides a walkable surface (`docs/17` 3.7). The bridge family is unlocked with KT1 (`docs/09`).

**General rules:**
- Joining is **derived**, not written to the save: the save only records "this family is on this cell/edge". The appearance is computed identically from adjacency on every load.
- When a piece is added/removed, only it and at most 8 neighbors are recomputed.
- Variant pieces are parameters of a single recipe (`packages/geo`); the content validator generates the 6 (cell) or 5 (edge) shapes of every family and checks for seam gaps.
- Color: one color channel per family, placed with the color selected while drawing; neighbors of different colors still join.
- Detail Points: linear pieces are merged into a single mesh per chunk; the cost is computed per chunk per family, not per unit (`docs/37`).

### 3.7 Single decor placement (summary)

The flow and gesture rules belong to `docs/15` and `docs/19`. Decor-specific rules:
- A decor item selected from the catalog appears as a ghost on the nearest valid cell at the camera center.
- "Place repeatedly" lock: after confirmation, a new ghost of the same decor item stays under the finger (for planting flowers); it ends with the exit button.
- For LIMITED-scale decor, the scale handle ranges from 0.75 to 1.5 in steps of 0.25 (4 values); the footprint is rounded up.
- The rotation step is the value in the definition; with snapping off it is 1 degree (only for decor whose step is 15).
- Color: every decor item has 1–3 color channels; the full palette is open from day one (K20).
- "Open and modify": decor with `editable: true` can be opened into its parts in the Workshop (`docs/14`).

### 3.8 Plant brush (scatter layer)

Dense, small ground vegetation is not made of individual objects; it is **scatter data** written to cells.

| Rule | Value |
|---|---|
| Unlock | Garden L2 (`docs/11`) |
| 1.0 scatter kinds | short grass, tall grass, daisy, tulip, clover, mushroom cluster, gravel sprinkle, fallen leaves (8) |
| Kind unlocks | 3 kinds together with the brush; the rest through Garden levels and the seed collection (`docs/11`, `docs/26`) |
| Cell data | kind (4 bits) + density (2 bits: sparse, medium, dense) + color variant (2 bits) |
| Per cell | 1 kind |
| Brush size | 1, 3x3, 5x5 (rounded corners) |
| Gesture | tool mode: one finger paints, two fingers control the camera; the eraser uses the same brush |
| Cost | consumes no materials |
| Where | land cells, any height; valid on ramps; on water only kinds tagged `su` (water) (1.1) |
| Collision | none; does not affect walkability |
| With objects | **hidden**, not deleted, under the footprint of a layer 2 object and under layer 0 cover |
| Distribution | positions within the cell are deterministic via `hash(cx, cz, kind)`; not written to the save |
| Instances per density | sparse 3, medium 6, dense 10 |
| Render | a single instanced draw per kind per chunk; wind sway in the vertex shader |
| Detail Points | a fixed 1 point per chunk + kind ("dense decor counts as a single object") |
| Liveliness Points | the first use of each scatter kind on the island counts as a unique object; later uses give no points |
| Distant view | density halves at medium distance; far away only a ground tint difference |
| Theme | the look changes with the theme (in tropical, tulip -> tropical flower look); the data is the same |

Command: `island.scatter.stroke` (a single undo per stroke; at most 256 cells).

### 3.9 Recipe, cost, refund

| Case | Rule |
|---|---|
| Unlocking a recipe | from the sources in 3.2; unlocked once, permanent |
| Placing a copy | consumes the materials in the recipe; does not consume Coins (except ready-made decor bought from the Market) |
| Free decor | the 14 decor items of the starting set need no materials (no "I have no materials" in the first 10 minutes) |
| Moving, rotating, recoloring | free |
| Storing | free; the object stays in the inventory as "ready to place", and placing it again is free |
| Removal | 100% of the materials refunded; if the Storehouse cap is full, the overflow goes to the Storehouse overflow chest (L5) or is recorded as temporary over-cap surplus; nothing is lost |
| Line-drag | recipe cost per unit; path and fence units are low-cost (1 material) |
| Free Workshop | decor is tried for free; the cost is charged when it is moved to the island (`docs/14`) |

Example recipe sizes (verified with the simulator): small 2–4 material units, medium 6–12, large 16–30; linear unit 1; rug 3 cloth.

### 3.10 Interactive decor

- Interaction types: `otur` (sit), `uzan` (lie down), `kullan` (use), `oyna` (play), `bak` (look), `dinle` (listen), `ışık_aç_kapa` (toggle light), `besle` (feed).
- Every interaction point: position, direction, approach cell, animation set, the Affinity it gives (if any) and Inspiration (`docs/12`).
- A point is used by one character at a time; multi-point items such as benches take 2–3 people.
- Residents and animals use suitable points when idle (`docs/20`, `docs/21`). Being "used" is a decor item's reason to exist; interactive decor that is never used is a design bug (listed in content review).
- Affinity XP also comes from decor: basketball hoop sporty, music box musical, telescope explorer, book stack curious.

### 3.11 Night light budget

| Item | Min device | Mid | Flagship |
|---|---|---|---|
| Real point lights (on screen) | 0 | 4 | 8 |
| Glowing surfaces (emissive) + ground light blobs | unlimited (part of the mesh) | unlimited | unlimited |

- Every light-emitting decor item is **always** drawn with a glowing surface + a soft light blob on the ground (a transparent blob above layer 0); the look is consistent regardless of the device.
- Real lights are assigned to the N decor items closest to the camera and brightest; transitions are smoothed over 0.3 s.
- In the evening phase the lights turn on **one by one** (a 0–2 s delay derived from position): the "night lights turning on one by one" moment.
- The player can turn each light off and on by tapping it (the state is saved).

### 3.12 Seasonal and event decor

- Event decor **stays on the island** when the event ends; so does the recipe. No item is lost.
- A missed set comes back in the Memento Shop and the following year (`docs/28`).
- Seasonal decor is not a theme; it can be placed in any theme.

## 4. Data

Schema owner: `docs/47`. Example definitions:

```json
{
  "id": "deco.seat.bench_01",
  "ver": 1,
  "category": "seat",
  "tags": ["bank", "bahce", "notr", "ahsap"],
  "nameKey": "item.deco.seat.bench_01.name",
  "footprint": { "w": 2, "d": 1, "mask": "11" },
  "collision": [ { "min": [0, 0, 2], "max": [32, 14, 14] } ],
  "visualBounds": { "min": [-1, 0, 0], "max": [33, 16, 16] },
  "height": 16,
  "layer": 2,
  "placementRule": "ground",
  "rotation": { "step": 45, "axes": "yaw" },
  "scaleClass": "FIXED",
  "overlapClass": "deco",
  "selfSupported": false,
  "sockets": [],
  "surfaceArea": null,
  "interactionPoints": [
    { "type": "otur", "pos": [8, 8, 8], "dir": 180, "approach": [0, -1], "affinity": null },
    { "type": "otur", "pos": [24, 8, 8], "dir": 180, "approach": [1, -1], "affinity": null }
  ],
  "colorChannels": 2,
  "light": null,
  "editable": true,
  "cost": 3,
  "sizeClass": "orta",
  "recipe": { "res.plank": 4, "res.metal": 1 },
  "unlock": { "type": "building", "id": "building.workshop", "level": 1 }
}
```

```json
{
  "id": "deco.fence.wood_01",
  "category": "fence",
  "placementRule": "ground",
  "overlapClass": "linear",
  "linePlace": true,
  "lineType": "edge",
  "joinGroup": "fence.wood",
  "joinShapes": ["end", "mid", "corner", "tee", "cross"],
  "midPostEvery": 2,
  "colorChannels": 1,
  "recipe": { "res.wood": 1 },
  "walkBlocks": true,
  "cost": 1
}
```

```json
{
  "id": "scatter.daisy",
  "kind": "scatter",
  "densityCounts": [3, 6, 10],
  "colorVariants": 4,
  "windSway": 2,
  "unlock": { "type": "building", "id": "building.garden", "level": 2 }
}
```

- In the island save, single decor is an `IslandObject`; linear decor is per chunk `lines: { joinGroupIndex -> cell/edge bit set + color }`; scatter is 64 bytes per chunk.
- `overlap-matrix.json`: `{ "classes": [...], "matrix": [[...]], "totalCapPercent": 80 }`.
- Commands: `island.object.*` (`docs/08`), `island.line.place|erase|replace`, `island.scatter.stroke`, `island.light.toggle`.

## 5. Failure modes

| Failure | Cause | Prevention | Detection | Recovery |
|---|---|---|---|---|
| Undefined class in the matrix | a new class was added, the matrix was not updated | content validator: every class pair defined, symmetric | CI | the build breaks; at runtime an unknown class counts as `solid` |
| Missing join shape | the shape is missing from the family recipe | the validator generates the 6/5 shapes | CI; missing variant at runtime | drawn with the "straight" shape, diagnostics entry |
| Materials run out mid-drawing | long drawing | live cost indicator | command check | the covered units are placed, the rest stays a faded ghost; missing items shown as pictures |
| Drawing cuts off access | a fence closed off a door | unit-by-unit BLOCKED check | validator | the cutting unit is not placed; "add a gate" suggestion |
| Orphaned surface object | host corrupt/missing | child and host in a single command | load scan | the child is moved down to the ground; stored if it does not fit |
| Bridge end in the air | terrain changed (imported save) | `docs/17` T9 | load | the bridge is stored, an info line |
| Scatter cell on a locked parcel | corrupt save | the brush is limited to unlocked parcels | load | the cell is cleared |
| Light count exceeds the budget | dense lighting | real light assignment is dynamic | frame time monitoring | the real light count drops one step; glowing surfaces remain |
| Refund exceeds the Storehouse cap | bulk removal | overflow rule (3.9) | command | the surplus is not lost, it is kept as temporary surplus; until spent, new gathering cannot exceed the cap |
| Missing decor asset | version mismatch | remap | load | legacy mesh or a gray placeholder |
| A scaled decor item collides with a neighbor | scale handle | scale changes also go through the validator | validator | the scale stays at the previous value, the ghost turns red |
| Rug stack exceeds 3 | repeated placement | LAYER rule | validator | OCCUPIED; "move elsewhere" fix |

## 6. Tests and acceptance criteria

- Content QA bot: each of the 180 decor items is placed at every rotation step it supports and (if scalable) at the extreme scales; collision, footprint and interaction approach cell are consistent.
- Matrix: unit test of the expected state (VALID / OVERLAPPING / INTERSECTING) for every pair of the 9x9; symmetry; the 80% total rule.
- Joining: visual regression frames for 16 masks (cell) and 5 corner states (edge) for every family; seam gap 0.
- Line-drag: golden gesture recordings (straight, L, zigzag, rewind, 64 limit, over water, over a lot) -> expected piece set; a single undo reverts all of it.
- Property-based: random drawing/erasing sequences -> the join appearance depends only on adjacency (same final state = same appearance); resource totals are conserved (place + remove = start).
- Scatter: 36 chunks x 8 kinds at dense density -> 30 fps on the min device; draw call increase <= number of kinds per chunk.
- Lights: night scene with 60 light-emitting decor items -> the budget table holds; the real light assignment does not flicker.
- Refund: random place/remove -> no material is lost or duplicated.
- Textless build: in the child test, fence drawing and the flower brush are used without help.
- Acceptance (theme criterion): at least 6 clearly distinct theme zones can be built with the 1.0 catalog alone (internal review: seaside holiday corner, forest camp, rock garden, flower garden, playground, night light garden).

## 7. Dependencies

`docs/06` (Liveliness Points, copy rule), `docs/08` (layers, indexes), `docs/09` (discovery and project unlocks), `docs/11` (building level unlocks), `docs/14` (open and modify, Free Workshop), `docs/15` (validator, snap, support), `docs/17` (terrain, walkability, water), `docs/19` (tool mode gestures), `docs/20` and `docs/21` (interaction use), `docs/22` and `docs/23` (recipes and materials), `docs/25` (pack decor), `docs/28` (event decor), `docs/35` (art direction), `docs/37` (Detail Points, lights), `docs/47` (schema), `docs/48` (content pipeline).

## 8. New constants (proposed)

| Constant | Value | Note |
|---|---|---|
| Category count and distribution | 13 categories; 34/12/14/14/14/16/10/8/10/14/16/10/8 | total 180 |
| Unlock source distribution | 14/48/44/20/14/18/8/6/8 | verified with the simulator |
| Theme tag distribution | neutral 96, tropical 44, forest 40 | |
| Size distribution | small 92, medium 66, large 22 | |
| `overlapClass` classes | 9 classes (3.3) | enum in one place in `docs/47` (+ `docs/15` `structure`, `ghost`); matrix in `overlap-matrix.json` |
| Matrix values | 3.3 table | the plan's three values (plants free, decor 40%, solids forbidden) are preserved |
| Total overlap cap | 80% | |
| Drawing limit | 64 units | |
| Straightening threshold | 1 cell | |
| Cell join shapes | 6 (single, end, straight, corner, T, cross) | |
| Edge join shapes | 5 post types | |
| Bridge length | 2–8 cells | |
| Scatter kinds | 8 | not included in the 180 |
| Scatter densities | 3 / 6 / 10 instances | |
| Scatter Detail Points | 1 per chunk + kind | |
| Surface nesting depth | 2 | |
| Minimum height of hanging objects | 12 units | |
| Real light budget | 0 / 4 / 8 | verified by performance testing |
| Light turn-on delay | 0–2 s | |
| Free starting decor | 14 | |
| Recipe sizes | small 2–4, medium 6–12, large 16–30, linear 1 | verified with the simulator |
| Plant brush unlock | Garden L2 | closed at G0: zone/plant brush is 1.0 |
