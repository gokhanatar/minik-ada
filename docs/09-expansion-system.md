# 09 — Expansion System

> Scope: **1.0** 4 starting + 32 openable parcels (the 36-parcel area is ready from the start; 1.0 parcel cap 22, Island Level (AS) cap 25), 10 parcels with discovery markers, 6 milestone projects (KT, from Turkish "kilometre taşı"), 8 parcel templates. **1.1–1.4** parcel cap 26 / 30 / 33 / 36 (AS 28 / 32 / 36 / 40), new templates and discovery rewards (the area does not grow). **2.0** 96x96 area (144 slots), second island.

## 1. Purpose and principles

Expansion is the island's physical growth and the most visible progression reward in the game ("the fog lifting").

1. **The player chooses the order.** Every parcel on the frontier can be opened; cost depends on the **opening order**, not on location. So there is no "cheapest route" to optimize.
2. **No surprise boxes.** The terrain and discovery marker of a parcel are visible as a silhouette before it is opened.
3. **Instant.** After confirmation, a skippable 2–4 s animation; no waiting (K15).
4. **Irreversible but harmless.** An opened parcel cannot be closed; opening has no negative consequence.
5. **Every 5th opening is a project.** Instead of paying a number, the player does a small shared job; the island gains a permanent landmark and a new capability.

## 2. Decisions

| Decision | Outcome |
|---|---|
| Plan 3.1 | Parcel 8x8; 4 starting; 1.0 cap 22 (1.1: 26, 1.2: 30, 1.3: 33, 1.4: 36; the 36-parcel area is ready from the start); the player picks the adjacent parcel; discovery markers; opening requires AS + Coins (Sikke) + 1–2 materials; a milestone project every 5th parcel; `P(n) = 200 * 1.35^n` |
| K15 | No timers; project steps are completed through effort |
| K3 | The only gate is Island Level (AS); there is no second level |
| Plan 3.2 time curve | 30 min: 5th parcel; 1 hour: 6; 1 day: 9; 7 days: 12; 30 days: 16; 90 days: 22 (1.0 cap); 6 months: 26 (1.1); 1 year: 30–33 (1.2–1.3); 2 years: 36 (1.4). Lifetime progression: the last parcels open over years |
| Plan 3.3 | Milestone projects are run by the Master's Hut |
| K14, K18 | The opening flow is understandable without text; it involves no purchase (parcels are never sold for real money) |

## 3. Rules and flows

### 3.1 Definitions

- `n`: opening sequence number, **starting at 0**. `n = 0` is the first purchased parcel (5th parcel in total). `n = 31` is the last parcel (36th in total).
- `total = n + 5`.
- **Frontier:** an unopened parcel inside the area (`px, pz` -3..2) that is **edge**-adjacent to an open parcel. Corner adjacency is not enough.

### 3.2 Parcel state machine

```
SEA -> FRONTIER -> SELECTED -> OPENING -> OPEN
          ^            |
          +--(cancel)--+
```

| Transition | Condition | Result |
|---|---|---|
| SEA -> FRONTIER | an edge neighbor became OPEN | fog thins, silhouette becomes visible |
| FRONTIER -> SELECTED | the player tapped it | camera turns to the parcel; the cost card opens (3.4) |
| SELECTED -> OPENING | all requirements met, confirmed | the `island.parcel.open` command is processed (atomic); animation starts |
| OPENING -> OPEN | animation finished or skipped | parcel is usable |

`OPENING` is a visual state only; state becomes `OPEN` together with the command. If the app closes during the animation, the parcel loads as open.

### 3.3 Opening requirements

All four are required:
1. The parcel is FRONTIER.
2. `AS >= asGate(total)`.
3. `Coins >= P(n)` and the materials in the table.
4. If `total` is a milestone (9, 14, 19, 24, 29, 34): the corresponding project must be complete (3.7). In these rows the materials are paid in the project steps; Coins `P(n)` are still paid.

**The AS gate is a lower bound.** Early in the game the gate is the deciding factor; late in the game Coins are.

### 3.4 Cost table (36 parcels)

Rounding rule: below 1,000 to the nearest 10; below 10,000 to 50; below 100,000 to 500; above that to 5,000.

| Total parcels | n | AS gate | Coins `P(n)` | Materials | Note |
|---|---|---|---|---|---|
| 1–4 | — | 1 | 0 | — | starting |
| 5 | 0 | 4 | 200 | stone 2, fiber 2 | inside the tutorial (min 20–30) |
| 6 | 1 | 6 | 270 | stone 3, fiber 2 | |
| 7 | 2 | 8 | 690 | stone 4, fiber 4 | |
| 8 | 3 | 9 | 1,100 | stone 5, fiber 6 | |
| 9 | 4 | 11 | 1,650 | project KT1 | milestone |
| 10 | 5 | 12 | 2,450 | stone 8, planks 2 | |
| 11 | 6 | 13 | 3,450 | wood 8, clay 5 | |
| 12 | 7 | 14 | 4,600 | stone 10, planks 3 | |
| 13 | 8 | 15 | 5,950 | metal 5, planks 4 | |
| 14 | 9 | 16 | 7,500 | project KT2 | milestone |
| 15 | 10 | 18 | 9,250 | wood 12, brick 4 | |
| 16 | 11 | 19 | 11,000 | stone 24, metal 10 | |
| 17 | 12 | 20 | 13,000 | fiber 24, fabric 6 | |
| 18 | 13 | 21 | 15,000 | metal 14, brick 8 | |
| 19 | 14 | 22 | 16,500 | project KT3 | milestone |
| 20 | 15 | 23 | 18,000 | crystal 6, planks 12 | |
| 21 | 16 | 24 | 24,500 | stone 36, brick 12 | |
| 22 | 17 | 25 | 33,000 | metal 20, fabric 10 | 1.0 parcel cap (AS 25); after it Liveliness Points (CP) accumulate and are applied retroactively when the cap rises |
| 23 | 18 | 26 | 44,500 | crystal 8, glass 6 | |
| 24 | 19 | 27 | 51,000 | project KT4 | milestone |
| 25 | 20 | 27 | 58,500 | wood 48, brick 16 | |
| 26 | 21 | 28 | 67,500 | stone 48, glass 8 | 1.1 parcel cap (AS 28) |
| 27 | 22 | 30 | 77,500 | metal 28, fabric 14 | |
| 28 | 23 | 31 | 89,000 | crystal 12, planks 24 | |
| 29 | 24 | 31 | 105,000 | project KT5 | milestone |
| 30 | 25 | 32 | 120,000 | clay 40, glass 10 | 1.2 parcel cap (AS 32) |
| 31 | 26 | 33 | 135,000 | metal 36, brick 20 | |
| 32 | 27 | 34 | 155,000 | crystal 16, fabric 18 | |
| 33 | 28 | 35 | 180,000 | planks 40, glass 12 | 1.3 parcel cap (AS 36) |
| 34 | 29 | 37 | 205,000 | project KT6 | milestone |
| 35 | 30 | 38 | 235,000 | brick 30, crystal 18 | |
| 36 | 31 | 40 | 275,000 | glass 16, crystal 20 | 1.4 parcel cap (AS 40); last parcel: "island complete" ceremony |

Total Coins: 1,966,110 (piecewise curve plus the n = 2..14 override; plain `200 * 1.35^n` would have been 8,467,130; the piecewise curve without the override was 1,924,630). Material amounts never exceed the Storehouse cap reachable at that AS (`docs/11` 3.3).

**Simulator warning:** with the plain `200 * 1.35^n` formula, the last 8 parcels were about 90% of the total cost and 30 times the sum of all levels of all 16 buildings (about 283,000 Coins). The piecewise curve was therefore applied (`docs/24` §8 item 4; content `rules/parcels.json` and simulator `parcel.useCandidate`): `P(n) = 200 * 1.35^n` (n <= 18), then `P(18) * 1.15^(n-18)`; last parcel 275,000. The table is computed with this curve; **exception (parsel1b, 2026-10-25):** in rows n = 2..14 the Coins are higher than the formula (`rules/parcels.json` `formula.overrides`; 270 and 18,000 are formula values) and in rows 5-15 the wood/stone cost was lowered (below). Rationale: in the simulator wood and stone are the binding units, while Coins become plentiful between AS 4 and 20 (wallet ~15,000 on day 1, ~100,000 on day 20; `docs/24` §3.12 A5); shifting the parcel cost from wood to Coins leaves wood for requests and buildings (A11) and makes parcels a new Coin sink. Row 5's Coins (200) did not change because they are tied to the tutorial flow, and row 6's (270) because they are tied to the first-hour budget (`docs/24` §3.5 manual calculation).

### 3.5 Opening flow (player's view)

1. In build mode or the overview, tap a frontier parcel.
2. The camera frames the parcel; under the fog the terrain silhouette, the discovery marker (if any) and the parcel's template icon are visible.
3. Cost card: Coin jar + material pictures (owned ones filled and bright, missing ones a faded outline) + AS badge. Tapping a missing item takes the camera to its source (`docs/19`).
4. If all requirements are met, the confirm button bounces. Tap -> command.
5. Animation (2–4 s, skippable): the fog lifts, land rises from the sea, shore foam, a single "opening" sound, confetti.
6. The camera pulls back; the new parcel is empty and usable immediately.

The card never shows a counter, a timer or real money.

### 3.6 Parcel templates

The starting terrain of an opened parcel comes from a template. The template is **known before opening** (silhouette).

| Template | Contents | Weight |
|---|---|---|
| `parcel.flat` Flatland | height 0, grass | 8 |
| `parcel.meadow` Meadow | grass + flower scatter, 1 fiber bush | 5 |
| `parcel.grove` Grove | 4–6 wild tree resource nodes | 5 |
| `parcel.rocks` Rocky | 3–4 rock resource nodes, gravel base paint | 4 |
| `parcel.beach` Beach | sand, gentle shore on the outer edge | 4 |
| `parcel.hill` Hillock | height 1 between 3x3 and 4x5, with 2x2 at height 2 in the middle | 3 |
| `parcel.pond` Pond | 4–8 cells of water, surrounded by moss paint | 2 |
| `parcel.cove` Cove | 2x3 water inlet from the outer edge, sand | 1 |

Rules:
- Selection: weighted and deterministic via `hash(islandSeed, px, pz)`. `islandSeed` is generated on first launch (`docs/39`).
- Parcels with a discovery marker get a template that fits the marker type (3.8).
- All template contents can be edited afterwards: resource nodes can be moved/removed; height and water can be changed after AS 14 and KT2.
- Template height and water exist even before the player has unlocked those tools; for a player who wants to place a building, the placement validator suggests the "flatten" fix (`docs/17` 3.9).
- A template never cuts off access to the Arrival Point (template validator: every template has at least 2 walkable passage cells on each of its four edges).

### 3.7 Milestone projects

At every 5th opening (total 9, 14, 19, 24, 29, 34) the parcel opens by **completing a project**. The project is tracked from the Master's Hut panel and from the project marker above frontier parcels.

**General structure (every project has 3 steps, no timers):**
1. **Gather and deliver:** materials are delivered to the Master's Hut (partial delivery allowed, delivered items cannot be taken back, progress is saved).
2. **Make a part:** 1 project-specific component is crafted in the Workshop (the recipe unlocks when the project starts).
3. **Build together:** the player meets the master next to the landmark for a 3-tap shared assembly interaction, followed by a 3–4 s ceremony animation (skippable).

When the project is done, the player picks **any frontier parcel**; `P(n)` Coins are paid, the parcel opens and the landmark is placed on it (it can later be moved or stored, but not deleted).

| Project | Total parcels | AS | Master's Hut | Material delivery | Workshop component | Landmark (footprint) | Capability unlocked |
|---|---|---|---|---|---|---|---|
| KT1 Old Bridge | 9 | 11 | L1 | wood 6, stone 14, fiber 10, planks 2 | bridge beam (planks 2) | stone arch bridge (2x4) | `deco.bridge.*` bridge family; walking across water |
| KT2 Spring | 14 | 16 | L2 | stone 30, metal 12, brick 10 | spring spout | stone spring basin (3x3) | terrain **water brush** (`docs/17`), pond decorations |
| KT3 Old Lighthouse | 19 | 19 | L3 | metal 24, glass 8, planks 20 | lighthouse lens | lighthouse (3x3, tall) | rotating light beam at night; "lighthouse" lighting family |
| KT4 Windmill | 24 | 21 | L3 | planks 36, fabric 20, metal 24 | sail shaft | windmill (3x3) | mill/sail/gear part family; "turn with the wind" behavior for Animate |
| KT5 Ancient Arch | 29 | 23 | L4 | stone 60, brick 30, crystal 14 | keystone | ancient stone arch (4x2) | ancient stone part family; discovery entry |
| KT6 Lookout Tower | 34 | 25 | L5 | planks 50, metal 40, glass 20, crystal 16 | tower telescope | lookout tower (3x3, tallest) | "bird's-eye tour" camera path (`docs/18`); high vantage point for photo mode |

Rules:
- A project becomes visible as soon as the previous parcel opens (e.g. the KT1 card when the 8th parcel opens). The AS gate is not required to start; delivery can be done early. The AS gate is required for the opening.
- During a project the player is not held back from anything else; the single quest bubble shows the project only if the player has selected it.
- Landmarks are not "just decor": each unlocks the permanent capability listed in the table and carries an interaction point (cross the bridge, drink from the spring, climb the lighthouse, watch the mill, walk under the arch, climb the tower).
- Landmarks are unique; they cannot be duplicated or saved as a Blueprint. Their families (bridge, lighthouse, etc.) can be duplicated as normal decor/parts.
- Liveliness Points rewards are granted by the rules in `docs/06` §3.6; values in `docs/24`.

### 3.8 Parcels with discovery markers

**10** of the 32 openable parcels have a discovery marker. The marker is visible as a silhouette under the fog.

**Distribution (deterministic, via `islandSeed`):**

| Ring | Definition | Parcel count | Marker count |
|---|---|---|---|
| Inner ring, edge neighbors | edge-adjacent to the starting block | 8 | 2 |
| Inner ring, corners | corner-adjacent to the starting block | 4 | 1 |
| Outer ring | the outermost row of the area | 20 | 7 |

Constraints: two markers of the same type cannot be edge neighbors; the 2 markers on the inner-ring edge neighbors are of different types (the player sees variety early).

**Types and rewards.** The reward depends on **how many discoveries of that type have been made so far**, not on the parcel's location; so every player gets the same rewards in the same order and there is no location luck.

| Type | Count | Template | Discovery action | 1st discovery | 2nd discovery | 3rd discovery | 4th discovery |
|---|---|---|---|---|---|---|---|
| Wreck | 4 | beach or cove | dig the sand with 3 taps | barrel, crate, anchor decor recipes | rope and net fence family | ship lantern lighting family | helm and flagpole part family |
| Rocky | 3 | rocky | break the rock with 3 taps | permanent metal vein (2 resource nodes) | permanent crystal vein (1 node) | crystal vein (2 nodes) + cave mouth decor | — |
| Ancient stone | 3 | hillock or flatland | clear the moss with 3 taps | ancient column part family | mosaic ground cover family | "mysterious statue" interactive decor | — |

Rules:
- Each discovery also adds an entry to the Island Notebook discovery page (`docs/26`); Liveliness Points per `docs/06` §3.6 (once per discovery).
- The discovery object stays on the map once the parcel opens; the player performs the discovery action whenever they like. It cannot be missed and has no time limit.
- After discovery, the remains turn into a decor item that can be moved and stored.
- A marked parcel costs the same as an unmarked one.
- The Library "Archive" specialization (`docs/11`) shows the rewards of marked parcels as pictures before they are opened.

### 3.9 Interaction with shore buildings

If the water cells of a building with shore rules sit in the sea of an unopened parcel (`docs/10` 3.4) and the player wants to open that parcel: a "move first" pictogram appears on the cost card; one tap puts the building into a move ghost at the nearest valid shore. The command is not processed until the building is moved (RESERVED).

### 3.10 Last parcel

When the 36th parcel opens: "island complete" ceremony (all residents wave, overview tour), and the island map page in the Island Notebook is completed. The expansion panel does not close; a distant island silhouette is shown beyond the fog for the 2.0 area (visual only).

## 4. Data

```json
{
  "expansion": {
    "islandSeed": 928374611,
    "openedCount": 9,
    "milestones": {
      "kt1": { "state": "DONE", "delivered": { "res.wood": 20, "res.stone": 16, "res.plank": 6 }, "component": true, "landmarkUid": 2210 },
      "kt2": { "state": "ACTIVE", "delivered": { "res.stone": 12 }, "component": false, "landmarkUid": null }
    },
    "discoveries": [
      { "px": 1, "pz": 0, "kind": "wreck", "order": 1, "state": "CLAIMED" },
      { "px": -2, "pz": 1, "kind": "rocks", "order": null, "state": "HIDDEN" }
    ]
  }
}
```

Content definition (read-only, `content/expansion/`):

```json
{
  "id": "expansion.table_v1",
  "formula": { "base": 200, "growth": 1.35 },
  "rows": [ { "total": 5, "as": 4, "sikke": 200, "materials": { "res.wood": 6, "res.stone": 4 } } ],
  "milestones": [ { "id": "kt1", "total": 9, "as": 11, "needs": { "building.master_hut": 1 }, "deliver": { "res.wood": 20, "res.stone": 16, "res.plank": 6 }, "componentRecipe": "recipe.kt1.beam", "landmark": "landmark.old_bridge", "unlocks": ["family.deco.bridge"] } ]
}
```

- The `sikke` values in the table are generated from the formula; the content validator compares the table against the formula + rounding rule, and any deviation is an error.
- `discoveries[].order` is assigned when the discovery action is performed (which discovery of that type it is).
- `milestones.*.state`: `LOCKED -> VISIBLE -> ACTIVE -> READY -> DONE`. `READY`: all three steps done, waiting for parcel selection.
- Commands: `island.parcel.open {px, pz}`, `expansion.milestone.deliver {id, res, qty}`, `expansion.milestone.assemble {id}`, `expansion.discovery.claim {px, pz}`.

## 5. Failure cases

| Failure | Cause | Prevention | Detection | Recovery |
|---|---|---|---|---|
| Request to open a non-frontier parcel | UI/state race | re-check inside the command | command rejected | card closes, nothing is spent |
| Insufficient resources | missing Coins/materials | confirm button stays idle; missing items shown as pictures | command check | list of missing items + "where to find it" |
| Double opening from a double tap | rapid repeated confirmation | command is idempotent: sent with the expected `openedCount` value | expected sequence mismatch | second command rejected, only one parcel opens |
| App closed during animation | the player left the app | state is written in the command | load | parcel is open, animation is not replayed |
| Template not found | missing content | content validator | load | opened with `parcel.flat`, diagnostic log entry |
| Invalid template object | content/version bug | templates pass the placement validator in CI | validation on opening | invalid object skipped, parcel opens |
| Project component recipe missing | content version difference | referential integrity check | project panel | component step counts as auto-completed, logged |
| Landmark does not fit | chosen parcel is not full but the template blocks it | free-space search when the parcel opens | placement check | landmark goes to inventory, the player places it |
| Discovery order conflict | corrupt save | `order` is assigned only by command | consistency scan on load | order recalculated; rewards already given are not given again |
| `openedCount` does not match parcel count | corrupt save | single write path | load | count re-derived from `OPEN` parcels |
| Storehouse cap below the cost | balance bug | content validator rule (cost <= reachable cap) | CI | content error; build fails |

## 6. Tests and acceptance criteria

- Table test: all 32 rows match the formula + rounding rule exactly (with `formula.overrides` for n = 2..14); AS gates and Coins are non-decreasing.
- Property-based: random opening order -> open parcels always form a single edge-connected component; `openedCount == number of OPEN`.
- Distribution test: 10,000 random `islandSeed` values -> every island has exactly 10 markers (4/3/3), ring distribution 2/1/7, constraints hold.
- Template test: 8 templates x 4 rotations -> access preserved; all template objects pass the placement validator.
- Project test: for each project, three steps, partial delivery, app close/reopen, completion; the reward is granted exactly once.
- Kill test: the process is killed at every step of the `island.parcel.open` write -> either nothing was spent or the parcel is open.
- Economy simulator (status 2026-10-25, parsel1b: closed; `docs/sim/rapor-2026-10-25-parsel.md`): in the `aktif` profile the parcel count is within +-15% of the target curve (30 min: 5, 1 hour: 6, 1 day: 9, 7 days: 12, 30 days: 16, 90 days: 22, 6 months: 26; in the long-horizon run 1 year: 30–33, 2 years: 36; `docs/24` §3.12).
- Text-free build: a bot opens the first parcel and KT1 without reading.
- Acceptance: the parcel opening animation plays without dropped frames on the min-spec device (chunk build is ready in a worker before the animation starts).

**Simulator result (2026-10-25, parsel1b; `aktif` median total parcels, `standart`).** The former "Known gap" is closed:

| Row | Target | Before | After | Deviation (after) |
|---|---|---|---|---|
| 30 min | 5 | 4 (-20%) | 5 | 0% |
| 1 hour | 6 | 4 (-33%) | 6 | 0% |
| 1 day | 9 | 6 (-33%) | 8 | -11% |
| 7 days | 12 | 8 (-33%) | 11 | -8% |
| 30 days | 16 | 13 (-19%) | 18 | +13% |
| 90 days | 22 | 25 (+14%) | 25 | +14% |
| 6 months | 26 | 27 (+4%) | 27 | +4% |

16 of 17 alarms are green (only A5 is red, time with ratio > 3 went from 84% to 81%). What changed: (1) in rows 5-8, 10-13 and 15 the wood/stone cost dropped by half or more, rows 5-8 use no wood (stone + fiber), and Coins for n = 2..14 rose to 1.2-2.9 times the formula (table in 3.4); (2) the KT1 delivery is wood 6, stone 14, fiber 10, planks 2 + component planks 2 instead of wood 20, stone 16, planks 6 + component planks 4; (3) the bot behaves like a player: a "new space" value for the first 3 parcels, and priority on building/upgrading the Master's Hut once the KT1 card and the Master's Hut blocker become visible (`config.policy.parcelBoost`, `ktBoost`, `ustaBoost`; VARSAYIM (assumption)). Root cause: in the simulator each raw unit equals ~64 s of play time (wood = stone = fiber); parcel cost is time. In the first hour, time goes to items that grow AS (A13: p25 AS 7 at minute 60), so the raw cost of the 5th and 6th parcels was reduced to 4-5 units. On days 1-7 the wallet stays around 15,000 Coins, and Coins only become binding once the price exceeds the wallet: holding day 7 and day 30 with Coins broke A2/A8 (below). Tried and dropped: Coins up to 40,000 for n = 2..17 (day 30 becomes 17 but A2 and A8 go red), bot boost for all KTs (A15 red: 1.2 content drought 88 -> 235 days), bot boost for all parcels (A4 and A8 red), no Master boost (day 7 = 8). Within the band but at the edge: day 1 -11%, day 30 +13%, day 90 +14% (target unchanged).

## 7. Dependencies

`docs/06` and `docs/24` (Liveliness Points rewards), `docs/08` (parcels, coordinates), `docs/10` and `docs/11` (Master's Hut, Workshop, Storehouse cap), `docs/16` (unlocked decor families), `docs/17` (template terrain, water brush), `docs/18` (camera paths), `docs/22` (project component recipes), `docs/23` (resource nodes), `docs/24` (Coin balance, simulator), `docs/26` (discovery page), `docs/61` (first parcel flow).

## 8. New constants (proposed)

All are validated with the economy simulator.

| Constant | Value | Note |
|---|---|---|
| Start of `n` | 0 (5th parcel in total) | first parcel 200 Coins |
| Rounding steps | 10 / 50 / 500 / 5,000 | readable prices |
| AS gates | table in 3.4 (4..40) | fits the 1.0 AS cap of 25; parcel cap 1.0 22 / 1.1 26 / 1.2 30 / 1.3 33 / 1.4 36 (AS 25 / 28 / 32 / 36 / 40; plan §3.1) |
| Parcel materials | table in 3.4 | consistent with the Storehouse cap |
| Milestone rows | total 9, 14, 19, 24, 29, 34 | "every 5th opening"; matches the 9/14 stops on the plan curve; KT4 and later are 1.1–1.4 (KT4 1.1, KT5 1.2, KT6 1.4) |
| Project names and rewards | KT1..KT6 (3.7) | landmark + capability |
| Project step count | 3 (delivery, component, assembly) | |
| Discovery marker count | 10 (wreck 4, rocky 3, ancient stone 3) | |
| Ring distribution | 2 / 1 / 7 | early visibility |
| Discovery action | 3 taps | |
| Parcel templates | 8, weights 8/5/5/4/4/3/2/1 | |
| Template passage guarantee | at least 2 walkable cells per edge | |
| Piecewise curve | 1.35 for `n <= 18`, 1.15 for `n > 18` (last parcel 275,000, total 1,966,110; n = 2..14 `formula.overrides`) | Applied (eco2): content and simulator use this curve; the `n <= 15` / 1.18 candidate was rejected (`config.parcel.candidate`) |
