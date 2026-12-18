# 26 — Collections
> Scope: 1.0 = the collection section of the Island Notebook (14 categories, 43 rewarded pages), 36 achievements, the Creations portfolio. 1.1-1.4 = Museum exhibit (1.1), extra pages for new content, seasonal pages, Festival Pass pages, new collection books (1.3-1.4; new Liveliness Points (CP) supply for late Island Levels (AS), `docs/24` §3.1), Island Notebook milestones after AS 40 and the "Ada Ustası" ("Island Master") title (1.4; defined in `docs/63` §3.9). Online (1.5+) = server-side delivery of Pearls rewards; viewing other players' showcases (docs/29). 2.0 = biome collections, Master Works page, season archive.

## 1. Purpose and principles

The Island Notebook is an illustrated record of everything the player finds, makes and earns. It gives the collector and completionist player types a source of progression, and shows every other player the answer to "what else is out there".

Principles:

1. **Visible path, no gambling.** How to earn each entry is clear from a silhouette + condition pictogram. There are no random drops, rarity rolls or duplicate cards.
2. **Nothing is missable.** No entry is ever lost for good. Event entries come back through the Keepsake Shop and the following year (docs/28).
3. **A completed page stays complete.** New content is not added to an existing page; it opens a new page. No update leaves a page that a player completed half-finished.
4. **No grinding.** Pages ask for variety, not quantity. The highest achievement counter fits within 30 days of a casual player (docs/24 A11).
5. **Rewards are measured and cosmetic.** Page = 60 CP + a few Pearls + a page-specific cosmetic. Collections grant no power.
6. **Sticker-book feel (K18).** Entries are stickers that are renders of the real model; the book can be browsed without reading.

## 2. Decisions

| Decision | Outcome |
|---|---|
| Plan §3.10 | Categories: furniture, decor, clothing, hair, pets, buildings, materials, themes, music, discovery, achievements, your own Creations. Completing a page grants CP + a few Pearls + a page-specific cosmetic. |
| Plan §3.7 | No gambling in the pet collection; every pet has a visible friendship path. |
| K4 | In 1.0 Pearls are earn-only; their main sources are achievements and pages. |
| K15 | No timed/daily entries in collections; time-of-day and weather-conditioned entries can be produced on demand with the Sky Dial (K16). |
| K19 | Stickers are model renders; category icons are procedural. |
| docs/24 §3.14 | Paid pack contents do not count toward rewarded pages. |

## 3. Rules and flows

### 3.1 Notebook structure

The bottom button **Notebook** (appears at AS 3) has four sections: Quests (docs/27), Collection (this file), Achievements (this file §3.6), Island Diary (1.1; docs/31, 63). The collection section opens like a book:

1. **Cover page:** category tabs (illustrated, 14 of them) + a filling ring on each tab.
2. **Page:** a grid with 8-24 sticker slots. An earned entry is a colored sticker; an unearned entry is a silhouette.
3. **Entry detail:** tap for a large render, the name (secondary), a "where/how" pictogram; for owned objects, "Show on island" and "Place" shortcuts.
4. **Page reward strip:** reward images at the bottom of the page (CP leaf, Pearls, render of the cosmetic); on completion the "Claim" button comes alive.

The "New" badge shows only as a single dot on the Notebook button; inside, the relevant tab and sticker glow (no dot inflation, plan §13-40).

### 3.2 Entry earning rule

| Category | When the entry is recorded | Silhouette hint |
|---|---|---|
| Furniture, Decor | The object's **first placement** on the island (including ready-made copies) | Pictogram of what unlocks the recipe (AS badge, station, research, quest, discovery, Market) |
| Clothing, Hair and Face | When the part is **acquired** (starter parts come pre-recorded) | Workshop clothing recipe (1.1: Tailor), quest, discovery, Pearls catalog |
| Pets | When the friendship path is completed | Illustrated path steps (e.g. 5 fishing spots) |
| Buildings | When the building is first built | AS badge |
| Materials | When the material first enters storage | Resource node/station |
| Themes | When a theme/ground paint is first applied | Research or AS |
| Music | When a record is found | Discovery, request, rhythm mini-game |
| Discovery | When the discovery event happens | Condition pictogram: moon (night), drop (rain), sunrise, magnifier (hidden), parcel marker |
| Sea | When a fish is caught / a shell is collected | Time of day + weather + bait pictogram |
| Seeds | When a seed is found | Garden level + condition pictogram |
| Recipes | First production of the recipe | Station |
| Inspiration Cards | When the card's subject is built and "Finish" is pressed (the player marks the card themselves; no verification) | Card image |
| Creations | Every completed Creation is added to the portfolio | - |

Rules:
1. An entry is recorded once; it stays recorded even if the object is later removed or stored.
2. `source: "iap"` assets do not appear on rewarded pages; every paid pack has an unrewarded "pack page" (stamp only, no CP/Pearls).
3. All conditional entries are deterministic: when the condition is met, the entry **definitely** appears. In the fishing mini-game, which fish comes is determined by conditions (time of day, weather, bait); catching depends on skill, and a fish that gets away comes back under the same condition.
4. Time-of-day and weather conditions are the player's choice via the Sky Dial (Observatory, AS 12); before the Dial unlocks they occur naturally within the 40-minute cycle (K16). No entry depends on real-world time.
5. Retroactive: even if a page is added later, entries whose condition was met in the past are recorded from the save's counters (`peakCount`, `recipes.craftedCount`, owned parts).

### 3.3 Page completion flow

1. The last entry is recorded -> the Notebook button gets a dot, short sticker animation on the HUD (1 s, does not pause the game).
2. The player opens the page -> the page glows, the reward strip comes alive -> "Claim".
3. `ClaimCollectionPageCommand{pageId}`: CP +60 (`cp.collection.page`), Pearls +n, the cosmetic is added to the wardrobe/catalog. The command is idempotent.
4. Celebration (2-3 s, skippable): a gold corner stamp on the page; the cosmetic "comes out of the box". If an AS level-up happened, the level celebration follows.
5. The reward can wait unclaimed; there is no time limit. An unclaimed reward is signaled by the dot on the Notebook button; there are no other reminders.

### 3.4 1.0 page table (43 rewarded pages)

Each page: 60 CP + the amount in the Pearls column + a special reward. Total: 2,580 CP, 136 Pearls. ID format `col.<kategori>.<isim>_01`.

| # | Category | Page | Entries | Pearls | Page-specific reward |
|---|---|---|---|---|---|
| 1 | Furniture | Seating | 12 | 3 | Swing bench (decor recipe) |
| 2 | Furniture | Tables and Counters | 12 | 3 | Folding counter |
| 3 | Furniture | Garden Furniture | 12 | 3 | Vine arbor |
| 4 | Furniture | Lighting | 12 | 3 | Firefly jar (light-emitting decor) |
| 5 | Furniture | Play and Leisure | 12 | 3 | Seesaw (Animate-ready) |
| 6 | Decor | Flowers | 12 | 3 | Rainbow flower bed |
| 7 | Decor | Trees and Shrubs | 12 | 3 | Animal topiary |
| 8 | Decor | Rocks and Water | 12 | 3 | Small waterfall stone |
| 9 | Decor | Fences and Walls | 12 | 3 | Ivy-covered gate arch |
| 10 | Decor | Paths and Ground | 12 | 3 | Mosaic path tile |
| 11 | Decor | Signs and Flags | 12 | 3 | Pinwheel (Animate: spin) |
| 12 | Decor | Statues and Ornaments | 12 | 3 | Pedestal (for displaying your own Creation) |
| 13 | Decor | Beach | 12 | 3 | Sandcastle |
| 14 | Decor | Street | 12 | 3 | Fountain |
| 15 | Decor | Rugs and Covers | 12 | 3 | Patchwork kilim |
| 16 | Clothing | Tops | 12 | 3 | Striped sweater |
| 17 | Clothing | Bottoms | 12 | 3 | Patched trousers |
| 18 | Clothing | Jackets | 12 | 3 | Cape |
| 19 | Clothing | Shoes | 12 | 3 | Shiny boots |
| 20 | Clothing | Hats | 12 | 3 | Crown |
| 21 | Clothing | Glasses and Masks | 12 | 3 | Star glasses |
| 22 | Clothing | Accessories | 12 | 3 | Seashell necklace |
| 23 | Clothing | Bags and Backs | 12 | 3 | Kite (back slot) |
| 24 | Hair and Face | Hair | 12 | 3 | Braided hair |
| 25 | Hair and Face | Face | 12 | 3 | Freckle pattern (face detail) |
| 26 | Pets | Friends | 3 | 5 | Pet bed (decor; pets sleep in it) |
| 27 | Buildings | Founding (House, Garden, Workshop, Storehouse) | 4 | 2 | Island flagpole (takes a Drawing Board print) |
| 28 | Buildings | Neighborhood (Café, Library, Grove and Quarry, Animal Corner) | 4 | 3 | Signpost |
| 29 | Buildings | Curiosity (Pier, Observatory, Master's Hut, Laboratory) | 4 | 3 | Sundial (decor; does not tell time, its shadow follows the Sky Dial) |
| 30 | Buildings | Festivity (Market, Square, Music Studio, Sports Field) | 4 | 4 | Square fountain (large decor) |
| 31 | Materials | Materials | 10 | 2 | Material chest (decor) |
| - | Materials | Cosmetic materials (Paint pack, Pattern stencil, Seed pack, Flower pack; eco4, `col.material.cosmetic_01`) | 4 | - | **Unrewarded page** (the 43 rewarded pages and the 136 Pearls total are preserved, V-K09; every `res` must be on exactly one page). Market cosmetic sink: docs/24 §3.10 |
| 32 | Themes | Themes and Grounds (2 island themes + 6 ground paints) | 8 | 2 | Special ground paint: flowery grass |
| 33 | Music | Daytime Records | 6 | 4 | Gramophone (Animate: sound) |
| 34 | Music | Night Records | 6 | 4 | Island music layer: lullaby |
| 35 | Discovery | Parcel Secrets | 10 | 4 | Ancient column (decor) |
| 36 | Discovery | Night | 10 | 4 | Firefly effect (character effect) |
| 37 | Discovery | Weather and Day | 10 | 4 | Rainbow arch (self-supporting part) |
| 38 | Discovery | Hidden Things | 10 | 4 | Treasure chest (decor, opens on tap) |
| 39 | Sea | Fish and Shells (8 fish + 4 shells) | 12 | 4 | Fishbowl (decor) |
| 40 | Seeds | Seeds | 8 | 2 | Giant sunflower |
| 41 | Recipes | Handicrafts (processing 4 + Workshop 14 + parts 6) | 24 | 3 | Tool board (decor) |
| 42 | Recipes | Sewing, Experiments and Kitchen (clothing 6 + Laboratory 4 + Café 4 + special 2) | 16 | 3 | Apron (clothing) |
| 43 | Inspiration Cards | First Deck | 12 | 4 | Gold emblem frame |

Checks: furniture 60 + decor 120 = 180 catalog objects (plan §8); clothing 96 + hair and face 24 = 120 character parts; buildings 16; recipes 40. Page-specific reward objects are a small set **in addition** to the 180/120 targets (28 decor items/parts, 12 character parts/effects, 1 ground paint, 1 music layer, 1 emblem frame) and are themselves not entries on any page (so there is no circular requirement).

Page difficulty distribution (simulator target, `aktif` profile): first page (Founding) within the first 30 minutes; 5 pages on day one; 12 pages by day 7 (AS 15); 22 pages by day 30 (AS 20); 43 pages at the end of 1.0 content (~day 90, AS 25; lifetime curve, `docs/24` §3.4).

**Known gap (simulator 2026-10-23, `aktif` median completed pages).** The measurement is above target: 30 min 3 (target 1), 1 day 9 (5), 7 days 20 (12), 30 days 38 (22), 90 days 53 (43). This is not an alarm (A11 green), but page rewards (136 Pearls, recipes) flow earlier than targeted. Cause: the simulator derives page entries from counters (decor pages from the unique decor count, clothing pages from 10 starters + 4 parts per AS; `config.pages`); this mapping is an ASSUMPTION and may be more generous than the real in-game page conditions. Possible fix: measure the in-game page conditions with playtests and correct the simulator mapping; if pages still complete early, increase the decor/clothing page size (12).

### 3.5 Creations portfolio

- Every Creation the player completes is added to a portfolio page with its emblem and name (8 Creations per page, unlimited pages). The thumbnail is generated during baking.
- On tap: "Show on island", "Edit", "Save as Blueprint", "Make share card" (external sharing is behind the parent gate).
- The portfolio is **unrewarded**: CP comes from completing the Creation (docs/24); the portfolio only displays. There are no scores, stars or rankings (plan §4.11).
- Milestone stamps (unrewarded, celebration only): 1st, 5th, 10th, 25th, 50th Creation.
- A deleted Creation leaves the portfolio (it returns if restored from the Recycle Bin); achievement counters do not decrease.

### 3.6 Achievements (36)

12 families x 3 tiers. Pearls: 1 / 3 / 5 per tier (9 per family; 108 total). Achievements grant no CP. Counters count "distinct", not "how many times". ID: `ach.<aile>.<kademe>`.

| # | Family | Condition | Tier thresholds |
|---|---|---|---|
| 1 | Placer | Place distinct catalog objects | 10 / 30 / 60 |
| 2 | Architect | Complete Creations | 1 / 4 / 10 |
| 3 | Parts Master | Use distinct part types | 8 / 20 / 35 |
| 4 | Explorer | Make discoveries | 3 / 8 / 15 |
| 5 | Crafter | Produce distinct recipes | 5 / 10 / 12 |
| 6 | Good Neighbor | Complete visitor requests | 5 / 9 / 12 |
| 7 | Photographer | Take photos with distinct subject tags (time of day, weather, zone, pet...) | 3 / 8 / 15 |
| 8 | Stylish | Wear parts in distinct slots | 5 / 10 / 15 |
| 9 | Painter | Use Drawing Board drawings | 1 / 3 / 8 |
| 10 | Animator | Use distinct Animate behaviors | 1 / 3 / 6 |
| 11 | Planner | Save Blueprints | 1 / 3 / 8 |
| 12 | Island Grower | Total parcels | 4 / 6 / 7 |

Rules: an achievement notification is a one-line sticker animation; the reward is claimed from the Notebook; there are no hidden achievements (all are visible as silhouettes); there are no social/online achievements in 1.0; no achievement requires spending real money, daily logins or time. Top-tier thresholds are chosen to be reachable by the `gundelik` (casual) profile within 30 days (A11).

### 3.7 Museum exhibit (1.1)

- Museum (1.1; AS 13, docs/10) exhibit slots: L1 6, L2 10, L3 14, L4 18, L5 24.
- What can go in a slot: anything that is a collection entry (fish, shell, seed, record, discovery item) and the player's own Creations (plan §4.11 "living work").
- Each unique exhibit item grants 10 CP once (`cp.museum`); swapping an item does not take CP back, and putting the same item back does not grant it again.
- Exhibited items attract visitor NPCs (docs/20): the number of filled slots increases visitor variety, not income rate.

### 3.8 Cross-version rules

1. The entry list of a published page **does not change**. New content arrives under a new page ID (`col.deco.flowers_02`).
2. If an asset becomes `deprecated`, its slot on the page is bound to the `remapTo` asset; a recorded entry stays recorded.
3. Event pages (docs/28) are visible outside the event window too; missing entries are marked with the Keepsake Shop pictogram.
4. When Pearls become server-authoritative in 1.5, page rewards claimed during the offline period are accepted with a plausibility check: `alınan İnci <= alınmış sayfaların İnci toplamı` (Pearls claimed <= the Pearls total of claimed pages).

## 4. Data

Schemas in docs/47 (`Collection`, `CollectionState`, `Achievement`).

```json
{
  "id": "col.discovery.night_01",
  "ver": 1,
  "category": "discovery",
  "nameKey": "item.col.discovery.night_01.name",
  "entries": [
    { "ref": "disc.night.fireflies_01", "hint": { "icons": ["time.night", "zone.garden"] } },
    { "ref": "disc.night.shootingstar_01", "hint": { "icons": ["time.night", "bld.knowledge.observatory"] } }
  ],
  "entryRule": "discovery",
  "reward": { "cpChannel": "cp.collection.page", "inci": 4, "grants": ["cos.effect.fireflies_01"] },
  "rewarded": true,
  "frozen": true
}
```

```json
{
  "id": "ach.architect",
  "ver": 1,
  "counter": { "type": "creation_finish", "distinct": false },
  "tiers": [{ "at": 1, "inci": 1 }, { "at": 4, "inci": 3 }, { "at": 10, "inci": 5 }],
  "iconAsset": "icon.ach.architect"
}
```

Player state:

```json
{
  "collections": {
    "entries": { "disc.night.fireflies_01": true, "deco.garden.bench_01": true },
    "pagesClaimed": ["col.building.founding_01"],
    "museum": { "slots": ["fish.reef.clown_01", "creation:7f3a"], "cpGranted": ["fish.reef.clown_01"] }
  },
  "achievements": { "ach.architect": { "count": 5, "claimedTier": 1 } }
}
```

Derivation rule: "is the page complete" is not stored in the save; it is computed from `entries`. Only `pagesClaimed` (reward claimed) is stored.

## 5. Failure cases

| Case | Cause | Prevention | Detection | Recovery |
|---|---|---|---|---|
| Reward claimed twice | Double tap, partial save | Idempotent command; `pagesClaimed` set | Property-based test | Second call has no effect |
| Undefined asset on a page | Content error | Content validator: referential integrity | Build | Cannot ship; at runtime the slot is hidden and the page does not count the missing slot |
| Unearnable entry | Condition unreachable (e.g. a building not in 1.0) | Validator: every entry's unlock path is reachable within 1.0 content | QA bot "earn every entry" | Cannot ship |
| Circular requirement | A page reward is an entry on its own page | Validator: reward assets cannot be entries on any page | Build | - |
| Entry recorded but asset removed | Update | `remapTo` | Load | Stays recorded; sticker shows a "legacy" look |
| Pearls exceed plausible limit | Save tampering | - | Load plausibility check | Clamp to the limit (in 1.0, log only) |
| Retroactive recording missed | New page added | Post-load "collection rescan" step | Migration test | The scan runs once on every version upgrade |
| Creation in a Museum slot deleted | Player | - | Slot empties | CP already granted stays; the slot shows empty |
| Sticker image failed to load | Missing thumbnail | Thumbnail atlas is generated in the content pipeline | Missing asset event | Neutral card placeholder; the game does not crash |

## 6. Tests and acceptance criteria

1. Content validator: every entry on the 43 pages is valid, reachable and on exactly one page; reward assets are not entries; Pearls total 136; achievement Pearls total 108; the entry lists of `frozen` pages are byte-identical to the previous version (golden file).
2. QA bot "earn every entry": in a headless game all 43 pages are completed and rewards claimed; CP channel total 2,580.
3. Idempotency: repeated `Claim` commands in random order yield the same final state.
4. Retroactive scan: when an old-version save is loaded, entries earned in the past are recorded (golden save file).
5. Gambling check: the collection system **does not call** the RNG interface (lint: RNG dependency forbidden inside `core/systems/collection`).
6. Simulator: the page completion curve meets the §3.4 target; A11 green (2026-10-23: the top tiers of the 8 modeled families are reached within 30 days on the casual profile; the thresholds are the table above). For the page curve, see the "Known gap" note.
7. No-text build: in the 4-6 age test, a child can tap a silhouette and go to the place shown in the hint image.
8. Performance: 43 pages x at most 24 stickers, virtualized grid; Notebook opens in <= 300 ms on the min device; the DOM node budget (plan §7.6) is not exceeded.

## 7. Dependencies

docs/24 (CP channel, Pearls supply), docs/25 (Pearls catalog, pack pages), docs/27 (collection quests, `collection_page` condition), docs/28 (event pages, Keepsake Shop), docs/14 (Creations, Inspiration cards), docs/16 and 13 (catalog and character parts), docs/20 (Museum visitors), docs/21 (friendship paths), docs/31 and 63 (Island Diary), docs/47 (schemas), docs/48 (thumbnail pipeline).

## 8. New constants (proposal)

| Constant | Value | Note |
|---|---|---|
| Rewarded page count (1.0) | 43 | §3.4 |
| Page CP | 60 | docs/24 |
| Page Pearls | 2 / 3 / 4 / 5 | Total 136; validated with the simulator |
| Achievements | 12 families x 3 tiers; Pearls 1 / 3 / 5 | Total 108; thresholds validated with A11 |
| Collection entry counts | Sea 12 (8 fish + 4 shells), Seeds 8, Records 12, Discovery 40, Inspiration cards 12 | New small content sets |
| Page-specific reward set | 43 objects/cosmetics | In addition to the 180/120 targets |
| Museum slots | 6 / 10 / 14 / 18 / 24 | Same as docs/24 |
| Portfolio | 8 Creations per page; stamps 1/5/10/25/50 | Unrewarded |
| Notebook open budget | <= 300 ms (min device) | |

Plan gaps: (1) The plan gives no page count or entry counts; here they are derived from the 1.0 content targets (180 decor, 120 parts, 16 buildings, 40 recipes). (2) Fish/shell, seed and record counts are not in the plan; they are added as new small content sets and must be entered into the content budget (docs/48). (3) The plan lists "achievements" as a collection category; here they are set up as a separate section with a separate reward (Pearls only) and are not counted as rewarded pages. (4) The plan does not address the risk of pages becoming incomplete with new content; the "frozen page" rule was introduced.
