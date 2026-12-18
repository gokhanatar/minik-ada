# 08 — Island System

> Scope: **1.0** grid, parcel/chunk model, starting island, object layers, occupancy indexes, Arrival Point, zone labels, 2 themes. **1.1–1.2** additional themes, backup layout slots. **1.5+** moving the island snapshot to the server as a visit payload (the format is ready in 1.0). **2.0** 96x96 area, second island.

## 1. Purpose and principles

The island is the player's single, persistent world. This document defines the island's **spatial model** (coordinates, parcels, layers, occupancy), its **starting state** and the island-level rules (zones, themes, access). Expansion is covered in `docs/09`, terrain in `docs/17`, decor in `docs/16`, buildings in `docs/10`, and the placement validator in `docs/15`.

Principles:
1. **One grid, integers only.** Every position, angle and scale is an integer (K8). Floating point never enters state.
2. **The island belongs to the player.** Parcel order, layout, zones and themes are the player's choice; the system only guards technical validity.
3. **No bonuses.** Zones, themes and adjacency grant no numerical advantage (no optimization pressure).
4. **Parcel = chunk.** The gameplay-rule unit and the render/memory unit are the same; any edit dirties at most the neighboring chunks.
5. **One bad cell does not take down the island.** An invalid save entry is quarantined and the island still loads.

## 2. Decisions

| Decision | Outcome in this document |
|---|---|
| K8 | 1 cell = 16 units; all positions are integers in units; angles are integer degrees (1-degree steps) |
| K7 | No physics on the island; support and access are graph queries |
| K9 | Everything that changes the island is an `island.*` command; no direct state writes |
| K15 | Opening a parcel, moving a building and changing a theme are instant |
| K16 | Time of day is island state, not tied to the real clock. This document owns the day cycle and the Sky Dial rule (§3.12; G0); UI in `docs/10` Observatory, visuals in `docs/35`, audio in `docs/34` |
| K20 | Island editing tools (move, rotate, store, zone, theme) are free |
| Plan 3.1 | Parcel 8x8, 4 starting parcels; the 48x48 island area (36 parcels) is ready from 1.0; openable parcel cap: 1.0 22 (Island Level (AS) 25), 1.1 26 (AS 28), 1.2 30 (AS 32), 1.3 33 (AS 36), 1.4 36 (AS 40); no zone bonus, themes per parcel |
| Plan 7.7 | Parcel = chunk; a logical object record is about 40 bytes |

## 3. Rules and flows

### 3.1 Coordinate system

| Concept | Definition |
|---|---|
| Unit | Smallest length. 16 units = 1 cell = 1 m |
| Cell `(cx, cz)` | Signed integer. 1.0 area: `cx, cz` -24..23 (48x48) |
| Parcel `(px, pz)` | `px = floor(cx / 8)`. 1.0 area: -3..2 (6x6 = 36 slots) |
| Height level | -1..3 per cell; 1 level = 8 units = 0.5 m (`docs/17`) |
| World position | `(x, y, z)` in units; `x = cx*16 + alt`, `alt` (sub-cell offset) 0..15 |
| Direction | `yaw` 0..359 degrees; 0 = +z (north), increasing clockwise |
| Edge `(cx, cz, side)` | The north (`N`) or west (`W`) edge of a cell; for edge objects such as fences (`docs/16`) |
| Vertex `(vx, vz)` | The point shared by four cells; `vx` -24..24 |

- The origin (0,0) is the **center** of the area. Rationale: when the area grows to -48..47 in 2.0, coordinates in existing saves do not change and no migration is needed.
- Starting parcels: `(-1,-1), (0,-1), (-1,0), (0,0)` -> cells -8..7.
- **Sea strip:** an 8-cell-wide ring outside the area (`cx` -32..31). Only the **water cells** of objects with shore rules can be here (`docs/10` 3.4); nothing else can be placed.

### 3.2 Parcel states (summary; flow in `docs/09`)

| State | Meaning | Appearance |
|---|---|---|
| `SEA` | Inside the area, not opened, not adjacent to the border | Sea + fog |
| `FRONTIER` | Edge-adjacent to an open parcel, can be opened | Sea + light fog; terrain silhouette and discovery marker (if any) are visible |
| `OPEN` | Open | Full terrain |

Unopened parcels are sea. The island can be L-shaped, a ring or a long strip; an unopened parcel in the middle of a ring is also sea.

### 3.3 Cell contents

Each open cell carries the following (packed into 16 bits, `docs/17` 4):

| Field | Value |
|---|---|
| `h` | height -1..3 |
| `ramp` | none / N / E / S / W |
| `base` | base paint (16 possible) |
| `over` | overlay paint (none + 15 possible) |

Separate indexes: scatter layer (plant brush, `docs/16` 3.8), zone ID, occupancy.

### 3.4 Placement layers and occupancy

| Layer | Contents | Occupancy unit | Count per cell |
|---|---|---|---|
| 0 ground cover | path, tile, flooring | cell | 1 |
| 1 rug/cover | rug, kilim, picnic blanket | cell | up to 3 (stacked, automatic 1-unit height offset) |
| 2 object | building, decor, Creation, resource node | cell + collision box | per the `overlapClass` matrix (`docs/16` 3.3) |
| 3 hanging | hanging lantern, pennant, cloud | collision box | per the matrix |
| edge | fence, low wall, railing | cell edge | 1 per edge |

Indexes (all derived from state, never written to the save, rebuilt on load):
- `cellIndex[layer][cell] -> uid[]`
- `edgeIndex[edge] -> uid`
- `reserved[cell] -> reason` (building lot, space in front of a door, Arrival Point, interaction approach cell)
- `navGrid[cell] -> walkable?` (`docs/17` 3.7)

An index inconsistency is a bug; in developer builds `rebuild == incremental` is checked after every command.

### 3.5 Starting island (`island.start_01`)

Everyone starts with the same island (the tutorial must be deterministic); divergence starts from the first parcel.

| Item | Value |
|---|---|
| Size | 16x16 cells, all at height 0 |
| Paint | grass; a 2-cell-wide sand band along the south edge |
| Arrival Point | middle of the south shore, cells `(-1,-8)` and `(0,-8)` |
| Bottle | in shallow water in front of the Arrival Point (tutorial object; after the first tap it becomes decor: `deco.story.bottle_01`) |
| Wild resource nodes | 3 trees, 2 rocks, 1 fiber bush (in the northern half; regrowth rule in `docs/23`) |
| Suggested house spot | 4x4 ghost centered on `(-2,-1)` (the player can put it elsewhere) |
| Theme | `theme.tropic` |

### 3.6 Arrival Point

Where residents and visitors enter the island and where the player arrives with the bottle: the **landing stone** on the shore (initially the NPC entry point).

- ID `island.arrival`; 2x1 land cells, must be **shore cells** (land, edge-adjacent to water or sea).
- Its cells are `reserved` (RESERVED); no object can be placed on them, the terrain can be painted but its height cannot be changed.
- Movable (free); cannot be deleted or stored.
- **Access anchor:** access checks on the island (building doors, interaction points) search for a walkable path from the Arrival Point. Without a path, placement returns BLOCKED and terrain editing returns `TERRAIN_BLOCKS_ACCESS` (`docs/17` 3.9).
- In 1.1, once the Harbor is built, the Arrival Point (landing stone) moves to the Harbor pier and is removed as a separate object (`docs/10`).

### 3.7 Object operations (island placement mode)

| Operation | Command | Cost | Note |
|---|---|---|---|
| Place | `island.object.place` | recipe materials (except basic pieces; building rules in `docs/16`, `docs/10`) | the validator must return VALID/WARNING/OVERLAPPING |
| Move / rotate | `island.object.transform` | none | everything can be moved, buildings included |
| Duplicate | `island.object.duplicate` | materials for the copy | buildings cannot be duplicated |
| Store | `island.object.store` | none | returns it to inventory; materials are not refunded, the object is kept |
| Remove | `island.object.remove` | 100% of materials refunded | goes to the Recycle Bin (7 days, 200 items) |
| Group move | `island.group.transform` | none | unlocked by Master's Hut L3 (`docs/11`) |

With multi-select, one gesture = one compound command (undo is a single step).

### 3.8 Zones

Zones are labels the player puts on the island. **They have no numerical effect.**

| Rule | Value |
|---|---|
| Unlock | AS 16 |
| Definition | a set of cells (painted with a brush; rectangle-drag shortcut) |
| Smallest zone | 9 cells |
| Maximum zones | 12 |
| Overlap | a cell belongs to at most 1 zone; new painting overwrites the old |
| Name | **not free text**: a 3-pictogram emblem + adjective + noun from a word picker (two lists) |
| Kind (ambience preset) | home, nature, shore, sports, science, art, music, bazaar, play, quiet (10) |
| Effect | zone music layer and ambient sound (`docs/34`), residents' idle behavior weights (`docs/20`), photo mode caption suggestion |
| Visibility | a thin outline only in the zone tool and the overview; invisible in normal play |

The zone kind does not constrain placement: a bookshelf can go in a "sports" zone. Themed areas emerge from content, not from code.

### 3.9 Themes

A theme is a data pack that changes the **visual set** for ground, trees, rocks, water and sky.

| Rule | Value |
|---|---|
| 1.0 themes | `theme.tropic` (starting), `theme.forest` (AS 20) |
| Unit of application | parcel (`parcel.themeId`); "apply to whole island" shortcut |
| Cost | none, instant, reversible |
| What changes | paint appearances, wild tree/rock models, cliff face material, water tint, scatter appearances |
| Island-wide | sky and fog tint: the majority theme across parcels (on a tie, the starting parcel's theme) |
| What does not change | height, paint IDs, objects, progression, Liveliness Points (CP) |
| Parcel border | a 1-cell blend band between two themes (vertex color mix) |

Paint IDs are semantic (`paint.grass`) and the theme supplies the look; the player's painting is not lost when the theme changes.

### 3.10 Island budget

- The **Detail Points** budget and its measurement are covered in `docs/37`. The rule in this document: every `island.object.place` command goes through the budget check; WARNING at 90%, placement rejected at 100% (placeholder: "box full" pictogram).
- Logical object cap (1.0): 6,000 records. The loader rejects anything above 20,000 (corrupt/tampered save).

### 3.11 Overview

The overview button frames the whole island (`docs/18`). In the overview: a low-detail mesh per chunk, zone outlines, silhouettes of openable parcels, and the marker of the next milestone project.

### 3.12 Day cycle, weather and the Sky Dial (owned by this document)

Decision G0: this document owns the day cycle, the phases, the weather and the Sky Dial rule; the Sky Dial UI lives in `docs/10` Observatory, visual values in `docs/35` §3.4, audio layers in `docs/34`, and the snapshot schema in `docs/47` `WorldState{dayPhase, weather, actors[]}`.

| Rule | Value |
|---|---|
| Cycle | 40 min (K16); not tied to the real clock; advances only during play time (does not advance while the app is closed) |
| Phases and durations | sunrise `dawn` 5 min -> daytime `day` 18 min -> sunset `dusk` 5 min -> night `night` 12 min |
| Phase transition | 45 s blend; 2 s when chosen with the Sky Dial |
| Weather states | `clear`, `rain`, `snow` (only in the winter look), `fog` |
| Natural weather | chosen at the start of each game day with the seeded RNG (`meta.rng`); deterministic and reproducible from the save |
| Sky Dial | unlocked with Observatory L1 (AS 12); free choice among phase and weather presets, instant; the choice is stored as `meta.clock.phaseOverride` / `weatherOverride`, and a "natural flow" button clears it. The free slider exists only in photo mode (plan §12) |
| Sleep (House) | advances the day to the next sunrise (plan §3.3) |
| Conditional discoveries | depend on phase and weather; every condition is reachable with the Sky Dial (docs/63) |
| Night rule | the game is playable in every phase; night brightness floor in `docs/35` §3.4 |

## 4. Data

Schema owner: `docs/47`. Fields from this document:

```json
{
  "island": {
    "id": "island.home",
    "fieldVer": 1,
    "name": "island name (with nameStatus)",
    "parcels": [
      { "px": -1, "pz": -1, "state": "OPEN", "openSeq": 0, "themeId": "theme.tropic", "template": "parcel.start_sw", "mark": null }
    ],
    "terrain": { "encoding": "u16-rle", "chunks": { "-1,-1": "<base64>" } },
    "scatter": { "chunks": {} },
    "zones": [
      { "id": 1, "kind": "kiyi", "emblem": ["icon.sea", "icon.bench", "icon.star"], "nameWords": ["adj.sakin", "noun.koy"], "cells": "<rle-bitset>" }
    ],
    "arrival": { "cx": -1, "cz": -8, "dir": "S" },
    "objects": [
      { "uid": 1042, "assetId": "deco.garden.bench_01", "pos": [-40, 0, 12], "yaw": 90, "scale": [4, 4, 4], "colors": [17, 3], "layer": 2, "state": {} }
    ],
    "level": 7,
    "cp": 1630
  }
}
```

- `scale` is the integer form of 0.25 steps (4 = 1.0).
- `openSeq`: the order in which the parcel was opened (0..35); the source for cost and milestone calculations.
- `objects[].uid`: unique within the island, never reused.
- `IslandSnapshot` (export and visit payload) = a read-only copy of this structure + baked summaries of the Creations used.

Commands: `island.parcel.open`, `island.object.place|transform|duplicate|store|remove`, `island.group.transform`, `island.terrain.*` (`docs/17`), `island.zone.create|paint|rename|delete`, `island.theme.set`, `island.arrival.move`.

## 5. Failure cases

| Failure | Cause | Prevention | Detection | Recovery |
|---|---|---|---|---|
| Out-of-area coordinate | corrupt save, faulty import | commands are range-checked; bounded integer types | range check on load | object quarantined, island loads, diagnostic log entry |
| Object on an unopened parcel | migration bug, hand-edited save | placement validator OUTSIDE_ISLAND | load scan | object moved to inventory (stored), one-line notice to the player |
| Index inconsistency | incremental update bug | single update path; double check in developer builds | `rebuild != incremental` | indexes rebuilt; error log entry |
| Invalid Arrival Point | shore changed, corrupt save | terrain commands protect the Arrival Point cells | shore check on load | moved to the nearest valid shore cell |
| Building without access | save from an old version, rule change | placement and terrain checks | access scan on load | building keeps working; "no path" pictogram above it + one-tap "suggest ramp/path" |
| Unknown theme | missing pack | theme ID in the content validator | load | drawn with `theme.tropic`, ID preserved in the save |
| Zone cell on a closed parcel | corrupt save | zone brush limited to open parcels | load | cell dropped from the zone; if the zone falls below 9 cells it is not deleted and stays valid until edited |
| Object cap exceeded | tampered save | command check | count on load | above 20,000 is rejected, recovery screen (`docs/39`) |
| Missing asset | content version mismatch | remap table | load | legacy mesh or gray placeholder, "legacy piece" label |

## 6. Tests and acceptance criteria

- Property-based: random `island.*` command sequences -> no object outside the area or on an unopened parcel; `cellIndex` equals a full rebuild; undo(do) = identity.
- Save: island -> save -> load -> save is byte-identical.
- Coordinates: all positions are integers; a save containing NaN/decimals fails the schema.
- Starting island golden file: `island.start_01` produces the same byte sequence in every build.
- Arrival Point: on the shore and reachable after every terrain/placement command.
- Zones: 12 zones of 200 cells each -> overview frame time within budget (`docs/37`).
- Themes: two themes alternating across 36 parcels -> chunk rebuilds are spread across the frame budget, no hitching (at most 1 chunk per frame).
- Synthetic island (100/500/1,000/5,000 objects) index build: under 50 ms at 5,000 objects (min-spec device).
- Acceptance: in a text-free build, creating a zone and changing the theme can be completed without reading.

## 7. Dependencies

`docs/09` (parcel opening), `docs/10` (building lot, shore rule), `docs/15` (placement validator, support), `docs/16` (decor, edge objects, scatter), `docs/17` (terrain), `docs/18` (camera bounds, overview), `docs/20` (resident entry, pathfinding), `docs/23` (resource nodes), `docs/34` (zone music), `docs/37` (Detail Points, chunks), `docs/39` (save), `docs/47` (schema).

## 8. New constants (proposed)

| Constant | Value | Note |
|---|---|---|
| Coordinate origin | area center; 1.0 cell range -24..23 | so the 2.0 growth needs no migration |
| Height step | 8 units (0.5 m) | ramp slope about 27 degrees; shared with `docs/17` |
| Sea strip width | 8 cells | for the water cells of shore buildings |
| Arrival Point | `island.arrival`, 2x1, shore required | access anchor |
| Starting resource nodes | 3 trees, 2 rocks, 1 fiber bush | validated with the economy simulator |
| Zone unlock | AS 16 | corresponds to the plan's "G6" row |
| Zone limits | at most 12 zones, smallest 9 cells, 10 kinds | |
| Zone name | emblem + word picker | to avoid opening a free-text surface (plan 3.12) |
| Second theme | `theme.forest`, AS 20 | "day 30" on the plan curve |
| Stacked rugs | at most 3 | 1-unit offset against z-fighting |
| Logical object cap | 6,000 (1.0); loader rejects at 20,000 | validated with the simulator and performance tests |
| Starting template | `island.start_01` | the same for everyone |
