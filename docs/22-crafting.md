# 22 — Crafting
> Scope: 1.0 = 3 stations (Workshop, Laboratory, Cafe; special recipes and clothing recipes go through the Workshop), 40 recipes, instant production. 1.1-1.2 = Tailor (clothing recipes are also wired there), Art Studio and Greenhouse recipes, L6-L7 recipes; alloy is not a material: in 1.1 it is a Laboratory L4+ surface effect. Online (1.5+) = no change (crafting is fully local). 2.0 = multi-stage project recipes for Master Works.

## 1. Purpose and principles

Crafting is the link that turns gathered material into something the player puts on their island: raw -> refined -> item/part/clothing. Its purpose is not to make players wait but **to let them discover how something new is made**.

Principles:

1. **Instant (decision K15).** When "Yap" ("Make") is pressed, the result arrives with a skippable 2-4 s celebration animation. There are no queues, slots, timers or speed-ups.
2. **A recipe is learned once.** The first production of an item recipe at a station marks the recipe as "learned"; further copies are produced from the Build catalog, from materials, at the moment of placement (no need to return to the station).
3. **It does not lock creativity (K20).** Basic building parts need no recipe. Crafting only produces special parts, furniture, decor, clothing and food.
4. **Told through pictures (K18).** Recipe card = output picture + input pictures + filled/faded state. Text is secondary.
5. **Reversible.** A wrong craft costs nothing.
6. **Data-defined.** A new recipe = one `Recipe` record; no code changes.

## 2. Decisions

| Decision | Outcome |
|---|---|
| K15 | Crafting time is 0; only a celebration animation. |
| K20 | Basic part families are outside recipes and free. |
| K9 | `CraftCommand` is the single write path; undo uses the same mechanism. |
| K18, K19 | Recipe cards read without text; icons are model renders. |
| Plan §3.8 | Decor and building parts are "owned recipes"; every copy spends material; removal refunds 100%. |
| Plan §8 | 1.0 content target: 40 recipes. |

## 3. Rules and flows

### 3.1 Recipe types

| Type | Output | Where the output goes | Repeat | Example |
|---|---|---|---|---|
| `process` | Refined material | Stock (subject to the storage cap) | Unlimited, batch production | 2 wood -> 1 plank |
| `item` | Decor, furniture, special building part | First production: 1 ready copy + recipe learned. Further copies from the Build catalog | Material per copy | Ahşap Bank ("Wooden Bench") |
| `wear` | Character part (clothing, accessory) | Wardrobe; one-time | Once (ownership is binary) | Hasır Şapka ("Straw Hat") |
| `food` | Food (consumed in requests and events) | "Tray" stock: at most 5 per recipe | Unlimited | Bitki Çayı ("Herbal Tea") |

The "40 recipes" figure counts these station-produced records. The other decor in the Build catalog (the rest of the 180) needs no recipe station: it is unlocked by Island Level (AS), quests, discovery or Coins (Sikke), and placed for the amount of material given by `copyCost` in the object definition (docs/16). Both use the same `Recipe` schema; the difference is whether the `station` field is set.

### 3.2 Stations

| Station | Unlock | Recipe types | Level effect |
|---|---|---|---|
| Workshop | AS 3 | `process` (plank, brick, cloth), `item`, `wear` (1.0) | L1 basics; L2 brick, cloth, door/wheel; L3 large furniture, parts that need glass; L4 specialization (Carpenter or Blacksmith) part family; L5 master recipes (1.1) |
| Tailor (1.1) | AS 9 | `wear`, `process` (cloth) | L1-L3 clothing tiers; recoloring is free |
| Laboratory | AS 14 | `process` (glass), `item` (glazed, lit); surface effects | L1 glass; L2 stained glass; L3 instrument decor |
| Cafe | AS 5 | `food` | L1-L3 food tiers; L4 specialization (Bakery or Tea Garden) |

Crafting is not a separate tab: it opens when the player taps the building (plan §5.3). If a special part is missing in the editor, a "where to get it" link opens the recipe card at the relevant station.

### 3.3 How recipes unlock

| `unlock.type` | Meaning | Appearance (while locked) |
|---|---|---|
| `as` | AS threshold | Silhouette + AS badge |
| `building` | Station level | Silhouette + building-level pictogram |
| `research` | Library node (IDs in `docs/65`) | Silhouette + book pictogram |
| `quest` | Quest reward | Silhouette + quest-bubble pictogram |
| `discovery` | Discovery reward | Silhouette + magnifying-glass pictogram |
| `request` | Visitor request reward | Silhouette + visitor face |
| `ilham` | Learned by spending Inspiration (special recipe) | Silhouette + Inspiration icon and amount dots |
| `event` | Event shop/chain | Silhouette + event emblem |

Tapping a locked recipe shows a picture of what unlocks it and offers to go there (plan §6.1). Multiple conditions can be combined with `all` (e.g. `building` + `as`).

### 3.4 Production flow

1. The player taps a station -> bottom sheet: recipe grid (output renders). Order: craftable -> missing inputs -> locked. The "Yeni" ("New") badge is gathered in one place.
2. Recipe card: output (large, rotating preview), inputs (picture + quantity dots; owned ones filled, missing ones faded), the Inspiration icon if there is an Inspiration cost. For `process` and `food`, a quantity picker: 1 / 5 / "en çok" ("max") (based on stock and cap).
3. Pre-checks: is the recipe unlocked, are materials sufficient, does the output fit under the cap (`process`: storage; `food`: tray of 5), does the player already own the `wear`. If there is a problem, the "Yap" button goes dormant; tapping a missing input runs the "tap the missing item" flow from docs/23 §3.5.
4. "Yap" -> `CraftCommand{recipeId, qty}` is applied immediately (stock decreases, output is granted, Effort Points (EP) are written). Then a 2-4 s animation: the character works at the bench and the output "comes out of the box". A tap skips it. Reduced motion: 0.5 s.
5. First production of an `item`: the recipe becomes `learned`, 1 ready copy goes into the inventory, and the screen offers "Yerleştir" ("Place"; switches to Build mode with a ghost) and "Sonra" ("Later") buttons. The first placement grants Liveliness Points (CP) (docs/24 §3.1).
6. Further `item` copies: can be produced either at the station or from the Build catalog. From the catalog: select the object -> ghost -> `copyCost` is deducted on confirmation. If materials are short, the ghost can still be moved around; the confirm button goes dormant and pictures of the missing materials appear.
7. Undo: the last `CraftCommand` is reversed if its output is still on hand (in stock/inventory/tray, not spent); inputs are refunded and EP is taken back. A learned recipe stays learned.

### 3.5 Cost and reward rules

1. The sum of a recipe's inputs may not exceed 60% of the storage cap at the AS where the recipe unlocks (docs/24 §3.9-4).
2. EP: `process` 1 per unit, all others 2 per production (docs/24 §3.8).
3. CP: crafting itself grants no CP; CP comes from the first placement of the output on the island. `wear` and `food` grant no CP; they are collection entries (docs/26).
4. Recipes with an Inspiration cost (`ilham`) charge the cost **once** at learning time; copies only spend material.
5. The copy cost of an `item` recipe equals the recipe's input list (`copyCost = inputs`), excluding Inspiration.
6. Specialization (L4) recipes: when the specialization is changed, learned recipes and placed objects stay; only producing new copies is closed for the other specialization's recipes.
7. Batch production is a single command (a single undo step).

### 3.6 1.0 recipe table (40 recipes)

Abbreviations: Od wood, Ta stone, Li fiber, Ki clay, Me metal, Kr crystal, Th plank, Tu brick, Ku cloth, Ca glass. Size: K small, O medium, B large (first-placement CP 15/20/30). "AS" is the earliest level at which the recipe can be produced.

**Processing (4)**

| # | ID | Name | Station | Input -> output | AS | Unlock |
|---|---|---|---|---|---|---|
| 1 | `recipe.process.plank_01` | Tahta (Plank) | Workshop L1 | 2 Od -> 1 Th | 4 | `building` |
| 2 | `recipe.process.brick_01` | Tuğla (Brick) | Workshop L2 | 2 Ki + 1 Ta -> 1 Tu | 6 | `building` |
| 3 | `recipe.process.cloth_01` | Kumaş (Cloth) | Workshop L2 (1.1: Tailor L1) | 3 Li -> 1 Ku | 6 | `building` |
| 4 | `recipe.process.glass_01` | Cam (Glass) | Laboratory L1 | 3 Ta + 1 Kr -> 2 Ca | 14 | `building` |

**Workshop: furniture and decor (14)**

| # | ID | Name | Level | Input | Size | AS | Unlock |
|---|---|---|---|---|---|---|---|
| 5 | `recipe.workshop.bench_01` | Ahşap Bank (Wooden Bench) | L1 | 3 Th | O | 4 | `quest` (tutorial) |
| 6 | `recipe.workshop.table_01` | Bahçe Masası (Garden Table) | L1 | 4 Th + 1 Ta | O | 4 | `building` |
| 7 | `recipe.workshop.stool_01` | Tabure (Stool) | L1 | 2 Th | K | 4 | `building` |
| 8 | `recipe.workshop.fence_01` | Çit Parçası (Fence Section) | L1 | 1 Th + 1 Od | K | 5 | `as` |
| 9 | `recipe.workshop.pathtile_01` | Taş Yol Karosu (Stone Path Tile) | L1 | 2 Ta | K | 5 | `as` |
| 10 | `recipe.workshop.pot_01` | Saksı (Flower Pot) | L1 | 2 Ki + 1 Li | K | 5 | `as` |
| 11 | `recipe.workshop.picnicrug_01` | Piknik Örtüsü (Picnic Blanket) | L2 | 2 Ku | O | 6 | `building` |
| 12 | `recipe.workshop.hammock_01` | Hamak (Hammock) | L2 | 2 Ku + 2 Od | O | 7 | `as` |
| 13 | `recipe.workshop.birdhouse_01` | Kuş Evi (Birdhouse) | L2 | 2 Th + 1 Li | K | 7 | `request` (first visitor request) |
| 14 | `recipe.workshop.mailbox_01` | Posta Kutusu (Mailbox) | L2 | 2 Th + 1 Me | K | 8 | `as` |
| 15 | `recipe.workshop.lantern_01` | Bahçe Feneri (Garden Lantern) | L2 | 2 Me + 1 Th | K | 9 | `research` (`research.doga.fener_01`) |
| 16 | `recipe.workshop.well_01` | Tuğla Kuyu (Brick Well) | L2 | 6 Tu + 2 Th + 1 Me | B | 9 | `as` |
| 17 | `recipe.workshop.swing_01` | Salıncak (Swing) | L3 | 4 Th + 2 Me + 1 Ku | O | 12 | `building` |
| 18 | `recipe.workshop.gazebo_01` | Çardak (Gazebo) | L3 | 8 Th + 2 Ku | B | 13 | `discovery` (wreck marker) |

**Workshop: special building parts (6)** — Used in the Creation Editor; free in the Free Workshop, but each copy costs material when moved to the island.

| # | ID | Name | Level | Input | AS | Unlock | Note |
|---|---|---|---|---|---|---|---|
| 19 | `recipe.part.stairs_01` | Merdiven Modülü (Stair Module) | L2 | 3 Th | 7 | `as` | Step-count handle |
| 20 | `recipe.part.flagcloth_01` | Bayrak Bezi (Flag Cloth) | L2 | 2 Ku + 1 Od | 7 | `as` | Takes a Drawing Board print |
| 21 | `recipe.part.door_01` | Ahşap Kapı (Wooden Door) | L2 | 3 Th + 1 Me | 8 | `as` | Animate: open/close |
| 22 | `recipe.part.wheel_01` | Tekerlek (Wheel) | L2 | 2 Th + 1 Me | 9 | `research` (`research.yapi.mekanik_01`) | Animate: spin |
| 23 | `recipe.part.brickarch_01` | Süslü Tuğla Kemer (Ornate Brick Arch) | L3 | 4 Tu | 12 | `research` (`research.yapi.suslu_01`) | Arch-span handle |
| 24 | `recipe.part.roundwindow_01` | Yuvarlak Pencere (Round Window) | L3 | 1 Th + 1 Ca | 14 | `building` | Glows at night |

**Workshop: clothing (6)** — Produced at the Workshop in 1.0; once the Tailor (1.1) is built, the same recipes can also be produced there (the Level column is the Workshop level).

| # | ID | Name | Level | Input | AS | Unlock | Slot |
|---|---|---|---|---|---|---|---|
| 25 | `recipe.tailor.strawhat_01` | Hasır Şapka (Straw Hat) | L1 | 2 Li + 1 Ku | 9 | `building` | hat |
| 26 | `recipe.tailor.overalls_01` | Bahçıvan Tulumu (Gardener's Overalls) | L1 | 4 Ku | 9 | `building` | top + bottom |
| 27 | `recipe.tailor.scarf_01` | Atkı (Scarf) | L1 | 2 Ku | 10 | `as` | necklace |
| 28 | `recipe.tailor.totebag_01` | Bez Çanta (Tote Bag) | L2 | 3 Ku + 1 Me | 11 | `building` | bag |
| 29 | `recipe.tailor.raincoat_01` | Yağmurluk (Raincoat) | L2 | 5 Ku | 12 | `discovery` (first rain) | jacket |
| 30 | `recipe.tailor.explorervest_01` | Kaşif Yeleği (Explorer's Vest) | L3 | 4 Ku + 2 Me | 15 | `quest` (story) | jacket |

**Laboratory (4)**

| # | ID | Name | Level | Input | Size | AS | Unlock |
|---|---|---|---|---|---|---|---|
| 31 | `recipe.lab.globelamp_01` | Cam Fanus Lamba (Glass Globe Lamp) | L1 | 2 Ca + 1 Me | K | 14 | `building` |
| 32 | `recipe.lab.stainedpanel_01` | Renkli Cam Pano (Stained Glass Panel) (part) | L2 | 3 Ca + 1 Kr | - | 15 | `building` |
| 33 | `recipe.lab.crystallantern_01` | Kristal Fener (Crystal Lantern) | L2 | 2 Kr + 1 Ca + 1 Me | K | 16 | `ilham` (40) |
| 34 | `recipe.lab.telescope_01` | Bahçe Teleskobu (Garden Telescope) | L3 | 3 Me + 2 Ca + 2 Th | O | 19 | `research` (`research.doga.teleskop_01`) |

**Cafe (4)**

| # | ID | Name | Level | Input | AS | Unlock |
|---|---|---|---|---|---|---|
| 35 | `recipe.cafe.herbtea_01` | Bitki Çayı (Herbal Tea) | L1 | 2 Li | 6 | `building` |
| 36 | `recipe.cafe.salad_01` | Bahçe Salatası (Garden Salad) | L1 | 4 Li | 7 | `as` |
| 37 | `recipe.cafe.cookie_01` | Fırın Kurabiyesi (Baked Cookies) | L2 | 3 Li + 1 Od | 8 | `building` |
| 38 | `recipe.cafe.picnicbasket_01` | Piknik Sepeti (Picnic Basket) | L3 | 4 Li + 1 Ku + 1 Th | 12 | `building` |

**Special recipes (2)** — Learned with Inspiration.

| # | ID | Name | Station | Input | Size | AS | Unlock |
|---|---|---|---|---|---|---|---|
| 39 | `recipe.special.photoframe_01` | Anı Çerçevesi (Memory Frame) | Workshop L2 | 2 Th + 1 Ku | K | 10 | `ilham` (20); shows the selected photo |
| 40 | `recipe.special.musicbox_01` | Müzik Kutusu (Music Box) | Workshop L3 | 3 Th + 2 Me | K | 16 | `ilham` (30) + Music Studio built; Animate: sound |

Distribution check: 16 recipes between AS 4-7, 15 recipes between AS 8-12, 9 recipes between AS 13-19. The player sees at least one new recipe every 1-2 AS. In 1.0 there are no new recipes between AS 20-25; that range is fed by upgrades, specializations and catalog decor (deliberate; L5 master recipes arrive in 1.1).

Material usage count (number of recipes; validator lower bound 2): Od 5, Ta 4, Li 8, Ki 2, Me 12, Kr 3, Th 18, Tu 2, Ku 13, Ca 5. Clay and brick have little direct use; their main sinks are building construction/upgrades and catalog decor (docs/10-11, 16).

### 3.7 Food (`food`) rules

- Food is delivered only in visitor requests and event quests (docs/20, 28). The character has no hunger; not eating makes nothing worse.
- The tray cap is 5 per recipe. Production does not start while the cap is full.
- If the character eats the food itself (event): 1 unit is consumed, granting "gurme" ("gourmet") Affinity XP and Inspiration (if there is a freshness charge).
- The first production of each food is recorded on the "tarifler" ("recipes") page of the Island Notebook (docs/26).

## 4. Data

Schema in docs/47 (`Recipe`). Example:

```json
{
  "id": "recipe.workshop.bench_01",
  "ver": 1,
  "kind": "item",
  "station": { "building": "bld.home.workshop", "minLevel": 1 },
  "inputs": [{ "res": "res.refined.plank", "qty": 3 }],
  "ilhamCost": 0,
  "output": { "asset": "deco.garden.bench_01", "qty": 1 },
  "unlock": { "all": [{ "type": "quest", "quest": "quest.tutorial.craft_bench_01" }] },
  "tags": ["furniture", "seat", "wood"],
  "nameKey": "item.recipe.workshop.bench_01.name",
  "celebration": "anim.craft.unbox_small"
}
```

```json
{
  "id": "recipe.process.glass_01",
  "ver": 1,
  "kind": "process",
  "station": { "building": "bld.knowledge.lab", "minLevel": 1 },
  "inputs": [{ "res": "res.raw.stone", "qty": 3 }, { "res": "res.raw.crystal", "qty": 1 }],
  "output": { "res": "res.refined.glass", "qty": 2 },
  "unlock": { "all": [{ "type": "building", "building": "bld.knowledge.lab", "level": 1 }] },
  "batch": [1, 5, "max"]
}
```

Player state: `Inventory.recipes: { [recipeId]: { learned: bool, craftedCount: int } }`, `Inventory.foodTray: { [assetId]: int }`. `craftedCount` feeds collection and quest conditions (the `craft` condition in docs/27).

Command: `CraftCommand{recipeId, qty}` -> event `craft.done{recipeId, qty, firstTime}`. Analytics event: `craft_recipe_make` (local ring buffer, plan §7.9).

## 5. Failure cases

| Case | Cause | Prevention | Detection | Recovery |
|---|---|---|---|---|
| Insufficient material | Player's stock | "Yap" goes dormant; missing items shown as pictures | Command pre-check | Tap the missing item -> go to the source |
| Output does not fit in storage | Cap | Quantity picker is limited by the cap | Pre-check | Full-jar pictogram; Storehouse hint |
| App closed during the animation | Lifecycle | The command is written **before** the animation | Command log | On launch the output is already on hand; the animation is not played |
| Recipe's output asset missing/corrupt | Content error | Content validator: referential integrity | Build | Recipe is hidden in the list and logged to the diagnostics log; the game does not crash |
| Station level drops below the recipe | Cannot happen (levels never drop) | - | - | - |
| Same `wear` produced twice | Double tap | Command is idempotent: rejects if already owned | Pre-check | No material is deducted |
| A learned recipe's ID was removed | Content update | IDs are never deleted; `deprecated` + `remapTo` | Load | Remap; otherwise only existing copies are kept as a "legacy recipe" |
| Undo while the output has been spent | Output was used as input to another recipe | Undo pre-check | - | The undo step is skipped; short illustrated explanation (used-part pictogram) |
| Inspiration cost exceeds the cap | Content error | Validator (docs/24 §3.6) | Build | Cannot ship |

## 6. Tests and acceptance criteria

1. For every recipe: pre-check, production, stock delta, undo round trip (property-based; `undo(craft) = identity`).
2. Content validator: across all 40 recipes, input/output IDs are valid, the 60% rule holds, the earliest AS is consistent with the station level gate (recipe AS >= the AS at which the station can reach that level), and every material appears in at least 2 recipes.
3. QA bot "craft every recipe": in the headless game, all 40 recipes are produced with a resource generator, and the outputs are placed/worn.
4. No timers: 0 ticks in game logic between the command and the output appearing in stock (the animation lives in the render layer).
5. Textless build: in the age 4-6 test, the "make the bench" step is completed without help (vertical slice criterion).
6. Simulator: the recipe unlock rhythm does not trigger A3, and material demand does not trigger A6.
7. Batch production: the "en çok" ("max") option respects stock and cap at the same time; a single undo step.

## 7. Dependencies

docs/23 (materials), docs/24 (cap, EP, Inspiration), docs/10-11 (station levels, specialization), docs/14 (use of special parts in the editor, Free Workshop), docs/16 (catalog decor and `copyCost`), docs/13 (clothing slots), docs/20 (requests, food delivery), docs/26 (recipe collection), docs/27 (crafting quests), docs/47 (`Recipe` schema).

## 8. New constants (proposal)

All are to be validated with the economy simulator.

| Constant | Value |
|---|---|
| Recipe types | `process`, `item`, `wear`, `food` |
| Inputs, station levels and AS of the 40 recipes | §3.6 |
| Batch production steps | 1 / 5 / max |
| Food tray cap | 5 per recipe |
| Celebration animation | 2-4 s, skippable; 0.5 s with reduced motion |
| Special recipe Inspiration costs | 20 / 30 / 40 |
| Recipe distribution target | at least 1 new recipe every 1-2 AS (AS 4-19) |

Plan gaps: (1) The plan says "every copy spends material" but does not define how producing at a station relates to placing from the catalog; this document introduces the rule "first production teaches, copies come from the catalog". (2) The relationship between the 40 recipes and the 180 decor items was unclear; 40 is interpreted as station recipes, and the remaining decor items are catalog records with a `copyCost`. (3) There is no separate food material for Cafe dishes (10-material limit); dishes are fiber-based.
