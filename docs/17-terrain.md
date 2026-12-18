# 17 — Terrain

> Scope: **1.0** 5 height levels, automatic edge patterns, ramps, 12 paints (8 base + 4 over), water and shore transitions, walkability grid, terrain tools (paint at Island Level (AS) 9, height at AS 14, water at KT2). **1.1–1.2** new paints and theme skins. **2.0** 96x96 area, per-biome edge sets.

## 1. Purpose and principles

Terrain is the island's ground: height, paint and water. The player shapes it with a brush; the system makes **impossible geometry impossible to produce**.

1. **Discrete, small state space.** Per cell: 5 heights, 4 ramp directions, 2 paint layers. Every combination has a valid appearance.
2. **Edges are automatic.** The player only says "raise/lower/paint"; cliff faces, corners, shores and paint transitions are derived from the neighborhood.
3. **Free and undoable.** Terrain editing costs no materials (K20); every brush stroke is a single undo step.
4. **No silent breakage.** If an edit would invalidate an object, a ramp or access, it is either rejected or its result is shown in the preview and applied in a single compound command.
5. **Themes change appearance, not data.** Paint and height IDs are theme-independent.

## 2. Decisions

| Decision | Outcome |
|---|---|
| Plan 3.1 | Per-cell height {-1 water, 0, 1, 2, 3} + ground paint; edges from an automatic pattern set; a ramp can be placed if the neighbor difference is 1; building footprints need flat ground, with an automatic "flatten" suggestion |
| Plan 12 | Painting first, height at AS 14, 5 discrete levels |
| Plan 13 item 14 | Water edge/shore transitions are automatic (1.0) |
| K8 | Heights are integer units; 1 level = 8 units |
| K13 | The terrain mesh and edge pieces are generated procedurally; no textures, palette atlas |
| K7 | No physics; walkability is a grid query |
| K20 | Terrain tools are free |

## 3. Rules and flows

### 3.1 Height levels

| Level | World height | Meaning | Walkable | Objects can be placed |
|---|---|---|---|---|
| -1 | -8 units (floor); water surface -4 units | water | no (yes on top of a bridge/pier) | only water cells with `placementRule: "water"` and shore-rule (`shore: true`) |
| 0 | 0 | sea-level land | yes | yes |
| 1 | 8 units (0.5 m) | low bank | yes | yes |
| 2 | 16 units (1.0 m) | bank | yes | yes |
| 3 | 24 units (1.5 m) | hill | yes | yes |

- Height is **per cell** (terrace logic); slope within a cell exists only on ramps.
- The difference between neighboring cells is unrestricted (0..4 levels). The difference is drawn as a cliff face.
- Highest cliff: between -1 and 3, 28 units (from the water surface).

### 3.2 Automatic edge patterns

Method: **quarter-cell pattern.** Each cell is split into 4 quarters (NW, NE, SW, SE). Each quarter looks at three neighbors that are **lower** than its own cell: the two edge neighbors (A, B) and the corner neighbor between them (C).

| Pattern | A lower | B lower | C lower | Piece drawn |
|---|---|---|---|---|
| Q0 interior | no | no | no | flat top surface |
| Q1 edge | yes | no | — | straight cliff edge toward A |
| Q1' edge | no | yes | — | straight cliff edge toward B |
| Q2 outer corner | yes | yes | — | rounded outer corner |
| Q3 inner corner | no | no | yes | concave corner (only the corner neighbor is lower) |

5 patterns x 4 rotations; plus 3 **edge profiles** depending on the type of the "lower" neighbor:

| Profile | When | Appearance |
|---|---|---|
| Cliff | neighbor is land and difference >= 1 | vertical face with the top edge rounded at a 4-unit radius; face height = difference x 8 units |
| Beach | cell at height 0, neighbor is water, cell's base paint is sand or gravel | gentle slope down into the water, foam strip |
| Shore bank | cell at height 0 and paint not sand/gravel, or cell at height >= 1 and neighbor is water | low vertical bank (height 0) or cliff down to the water |

Rules:
- The **higher cell** owns the cliff face; the lower cell stays flat.
- Face height is computed per edge. At an outer corner, if the two edges' differences are not equal, the corner piece uses the larger difference, and a 4-unit filler step is added at the bottom end of the edge with the smaller difference (no gaps or cracks).
- Pieces are parametric (`packages/geo`): one recipe, with `height` and `profile` parameters. No separate models.
- The cliff face color comes from the theme (tropical: light sandstone; forest: dark soil/rock).
- At the outermost edge of the area and at the border of an unopened parcel, the neighbor counts as "sea" (level -1).
- Content validator: generates meshes for all 5^4 = 625 quarter-neighborhood combinations; a hole (open edge), flipped face or degenerate triangle is an error.

### 3.3 Ramps

A ramp is a walkable slope between two neighboring levels. It is a cell property (`ramp`), not a separate object.

| Rule | Value |
|---|---|
| Storage | the ramp cell's `h` value is the **lower** level; `ramp` is the exit direction (N/E/S/W) |
| Validity | the neighbor in the exit direction is `h + 1` and not a ramp/water; the neighbor in the opposite direction is `h`, not water, and not a ramp going up in the same direction |
| Difference | exactly 1 level. A 2-level climb needs a flat landing cell in between |
| Width | side-by-side ramps in the same direction merge (no wall is drawn between them) |
| Slope | 8 units over 1 cell: about 27 degrees |
| Water | no ramp between -1 and 0; the descent into water is visual via the beach profile and is not walkable |
| Can be placed on top | only layer 0 path paving and scatter; anything else is `TERRAIN_SLOPE` |
| Side faces | the open sides of a ramp are closed automatically with triangle faces |

Ramp tool: the player makes a short drag from the lower cell toward the upper cell; the direction is taken from the drag. At an invalid spot the ghost is red, with a "difference is not 1" pictogram (a broken staircase shape instead of two steps + an X).

### 3.4 Paint layers

Two layers, per cell:

| Layer | Role | Per cell | 1.0 paints |
|---|---|---|---|
| Base (`base`) | the ground itself; required on every cell | 1 | grass, dry grass, sand, soil, rock ground, gravel, moss, snow (8) |
| Over (`over`) | a thin layer laid over the base; optional | 0 or 1 | trail (dirt path), flower cover, leaf cover, pebble scatter (4) |

- Paint IDs use the form `paint.base.grass`, `paint.over.path`.
- All 12 paints unlock together when the paint tool opens (AS 9); paint is not locked behind progression (K20). Themes add new **skins**; no new IDs are needed.
- On a water cell (`h = -1`) the base paint is the color of the water floor (sand/gravel/rock); there is no over paint.
- Cliff faces are not painted; their color comes from the theme.

**Transitions (automatic):**
- Base paints have a **priority order** (highest to lowest): snow, moss, grass, dry grass, soil, gravel, sand, rock ground. A higher-priority paint bleeds 4 units into the edge of a neighboring lower-priority cell.
- Transitions are corner-based: each corner point looks at the paint of its 4 neighboring cells, and the same quarter patterns (interior, edge, outer corner, inner corner) are applied with a soft-edged mask.
- Over paint is drawn on top of the base with its own mask; a trail joins neighboring trails (4-neighbor bitmask, 16 states -> 6 shapes: single, end, straight, corner, T, cross), with rounded edges.
- Paint does not bleed between cells at different heights (the cliff cuts it).
- Implementation: in the chunk terrain mesh each cell is subdivided 2x2; vertex colors come from the palette atlas; the transition mask is a vertex weight. No textures are used.

**Gameplay effect of paint:**
- There are only two effects: (1) choosing the shore profile (sand/gravel -> beach), (2) pathfinding preference (trail and path paving cost 0.6; everything else 1.0). No effect on speed, production or score.
- Footstep sounds change with the paint (`docs/34`).

### 3.5 Water

| Rule | Value |
|---|---|
| Definition | a cell with `h = -1`; also, everything outside the area and unopened parcels count as sea |
| Surface | a single plane at -4 units; in-island ponds and the sea are on the same plane (one draw call) |
| Floor | -8 units; the base paint is visible (shallow-water transparency) |
| Depth | one level; no deep water |
| Flow | none; waves and foam are visual only (vertex shader) |
| Shore transition | the profiles in 3.2; the foam strip is drawn on the water-side cell edge |
| Water brush | unlocked by the KT2 Pınar ("Spring") project (`docs/09`): turns a height-0 cell into -1 and vice versa |
| Lowering path | the height tool does not go below 0; turning into water is a separate tool (so no lake is dug by accident) |
| Smallest water | 1 cell (puddle) is allowed |
| On top | bridge and pier objects provide a walkable surface on a water cell (`docs/16` 3.6) |
| Theme | water tint comes from the theme; the winter skin may show an ice **appearance**, walkability does not change |

Before the water brush unlocks, in-island water comes only from parcel templates (pond, cove).

### 3.6 Terrain tools

| Tool | Unlock | Brush sizes | What one stroke does |
|---|---|---|---|
| Paint | AS 9 | 1, 3x3, 5x5 (rounded corners) | applies the selected paint; base and over are separate tabs |
| Paint eraser | AS 9 | same | removes over paint |
| Raise / Lower | AS 14 | 1, 3x3, 5x5 | changes every cell in the stroke by **at most 1 level** (a cell does not change twice in the same stroke) |
| Flatten | AS 14 | 3x3, 5x5 | levels to the height of the stroke's first cell |
| Ramp | AS 14 | single cell, drag direction | 3.3 |
| Water brush | KT2 | 1, 3x3 | 0 <-> -1 |
| Eyedropper | AS 9 | single cell | picks the cell's paint and height |

- Extra options that come from research (path, bridge, shore and retaining-wall decor families, 7x7 brush, new over paints in 1.1) are in the Terrain branch of `docs/65`; the AS and KT2 gates above do not change (K20).
- In tool mode a one-finger drag is the brush; the camera uses two fingers. The mode indicator is always visible and the exit button is fixed (`docs/19` tool mode rule).
- Preview: the affected cells under the finger get a lit outline; invalid ones are red hatched with a reason pictogram.
- When a stroke ends, a single compound command: `island.terrain.stroke`.
- A stroke changes at most 256 cells; the excess is not applied and the brush stops with haptic feedback.
- Terrain tools have no Detail Points cost.

### 3.7 Walkability

`navGrid` is derived per cell:

| Condition | Walkable |
|---|---|
| `h >= 0`, no collision on the cell that blocks walking | yes |
| `h = -1`, with a bridge/pier walking surface on top | yes (surface height 0) |
| `h = -1`, no surface | no |
| Building lot (except the cell in front of the door) | no |
| Cell of a solid or linear (cell-type wall) object | no |
| Decor/small/plant/ground/hanging class | yes (no if the decor's collision covers more than 60% of the cell) |

Moving to a neighboring cell:

| Situation | Passable |
|---|---|
| Both cells at the same height, no edge object (fence/wall) in between | yes |
| An edge object in between | no (yes if a gate piece is open) |
| Height difference of 1 and the lower cell is a ramp going up in that direction | yes |
| Entering a ramp cell from the side | no |
| Height difference, no ramp | no |
| Diagonal move | only if both orthogonal neighbors are passable (no corner cutting) |

- Pathfinding cost: flat 1.0, trail/path 0.6, ramp 1.4.
- `navGrid` is recomputed only in the dirty region; access components (connected walkable clusters) are kept with a union-find structure.
- The player character and residents use the same grid (`docs/20`).

### 3.8 Relationship with objects

- A layer 2 object can be placed if all cells in its footprint are at **the same height** and have no ramp. For a building, the cell in front of the door must also be at the same height.
- Exception for LIMITED/small decor: a single-cell footprint is valid at any height (it is a single cell anyway).
- An object's world `y` value is derived from the height of its footprint cells; it is not stored separately in the save (an extra offset set with the height handle is stored).
- During terrain editing, if the **entire** footprint changes in the same direction in the same stroke, the object stays on the terrain and rises/falls with it. A partial change is rejected (3.9 T3).
- An edge object (fence) sits on the edge of the higher of the two cells on either side.

### 3.9 Invalid states

Validator for terrain commands: `validateTerrain(state, stroke) -> {cells[{status, reason, fix}]}`. Invalid cells are **removed** from the stroke; the rest are applied. If no valid cell remains, no command is created.

| Code | State | Reason | Visual | One-tap fix |
|---|---|---|---|---|
| T1 `TERRAIN_OUTSIDE` | cell is not in an open parcel | boundary | red; island edge + fog pictogram | none |
| T2 `TERRAIN_UNDER_BUILDING` | building lot or the cell in front of the door | buildings need flat ground | red; building silhouette + ground line | "move building" (move ghost) |
| T3 `TERRAIN_SPLITS_OBJECT` | only part of an object footprint changes | the object would sit on uneven ground | red; block split in two | "extend brush to footprint" |
| T4 `TERRAIN_WATER_UNDER_OBJECT` | a layer 0–2 object on a cell to be turned into water | the object cannot fall into water | red; block sinking into water | "store object" |
| T5 `TERRAIN_RANGE` | above level 3, or below 0 with the height tool | boundary | yellow; ceiling line pictogram | none (the stroke has no effect on that cell) |
| T6 `TERRAIN_BLOCKS_ACCESS` | a building door or interaction point becomes unreachable from the Arrival Point | access rule | red; figure that cannot reach the door | "add ramp" (shortest valid ramp suggestion) |
| T7 `TERRAIN_ARRIVAL` | the Arrival Point cell, or an edit that stops it being on the shore | the anchor is protected | red; boat mast pictogram | "move Arrival Point" |
| T8 `TERRAIN_SHORE_BUILDING` | a shore building's land/water cell requirement breaks | shore rule | red; pier + wave | "move building" |
| T9 `TERRAIN_BRIDGE_END` | the land cell under a bridge/pier end becomes water or changes height | bridges need support | red; broken bridge | "store bridge" |
| T10 `TERRAIN_SLOPE` | placing an object on a ramp cell (placement side) | no objects on slopes | red; sliding block | "shift to nearest flat cell" |
| T11 `RAMP_INVALID` | ramp requirement not met (3.3) | difference is not 1 or neighbor unsuitable | red; broken staircase | "add landing" (if possible) |

**States that change as a consequence (not rejected):**
- If an edit invalidates an existing ramp: the ramp is removed **in the same command**; in the preview the ramp appears faded and crossed out. If removing the ramp would cause T6, the stroke is rejected on that cell.
- If the character, a resident or an animal is on an edited cell: after the command it walks to the nearest walkable cell (no teleporting; a 1 s step animation).
- The scatter layer is hidden on a cell turned into water; the data is not deleted; it comes back if the cell becomes land again.
- Over paint is deleted on a cell turned into water (part of the command; restored with undo).

**The "flatten" suggestion on the placement side (plan 3.1):** if a building/object footprint is not flat, the validator returns `fixes: [flatten]` instead of INTERSECTING. The fix brings the footprint and the cell in front of the door to the **majority** level of the footprint (the lower one on a tie); this fix can be used even if the height tool is not yet unlocked. The fix itself goes through the terrain validator; if it fails, the suggestion is not shown.

### 3.10 Rendering and budget (summary; details in `docs/37`)

- 1 terrain mesh per chunk (top surface + cliff + shore) and a shared water plane.
- Chunk terrain triangle target: <= 1,500 (LOD0), <= 300 (LOD1); in the overview it is included in the chunk's baked mesh.
- Terrain editing dirties only the changed chunk and, if on the border, its neighbor; rebuilding runs in a worker, at most 1 chunk swap per frame.
- The brush preview does not rebuild the mesh; it draws a separate thin overlay.

## 4. Data

Cell, 16 bits:

| Bits | Field | Range |
|---|---|---|
| 0–2 | `h + 1` | 0..4 |
| 3–5 | `ramp` | 0 none, 1 N, 2 E, 3 S, 4 W |
| 6–9 | `base` | 0..15 |
| 10–13 | `over` | 0 none, 1..15 |
| 14–15 | reserved | 0 |

Chunk = 64 cells = 128 bytes raw; RLE + deflate in the save. 36 chunks, worst case 4.6 KB.

```json
{
  "terrain": {
    "encoding": "u16-rle",
    "paintTable": ["paint.base.grass", "paint.base.drygrass", "paint.base.sand", "paint.base.soil", "paint.base.rock", "paint.base.gravel", "paint.base.moss", "paint.base.snow"],
    "overTable": [null, "paint.over.path", "paint.over.flowers", "paint.over.leaves", "paint.over.pebbles"],
    "chunks": { "0,0": "<base64>" }
  }
}
```

- `paintTable` is stored in the save; the index -> ID mapping stays version-independent (adding a new paint does not break old saves).
- Command: `island.terrain.stroke { tool, param, cells: <rle>, removedRamps: [...], movedActors: [...] }`. For undo, the previous cell values are stored with the command.
- Paint content definition: `{ id, layer, priority, walkCost, shoreProfile, footstep, nameKey, iconRecipe }`; theme definition: `{ themeId, paintSkins: { paintId: paletteIndex[] }, cliffSkin, waterTint }`.

## 5. Failure cases

| Failure | Cause | Prevention | Detection | Recovery |
|---|---|---|---|---|
| Invalid cell value | corrupt save (h out of range, unknown paint index) | bounded bit fields; schema | load check | h set to 0, paint set to grass; chunk flagged, diagnostic log |
| Invalid ramp loaded | rule change, corrupt save | command check | load scan | ramp removed; if access breaks, the "no path" flow in 08 |
| Object on uneven ground | save from an older version | 3.8 | load scan | the object's footprint is flattened automatically; if it cannot be flattened, the object is stored |
| Missing edge pattern | pattern generation bug | 625-combination CI test | hole check during mesh generation | closed with a flat filler piece, error log |
| Chunk rebuild stall | large stroke, many chunks | stroke capped at 256 cells; 1 chunk per frame | frame time monitoring | rebuild is queued; old mesh stays visible |
| Object left underwater | imported save | T4 | load | object stored, info line |
| Broken access | imported/old save | T6 | load access scan | the building works; "no path" pictogram + suggestion |
| Unknown ID in the paint table | content removed | IDs are never deleted (deprecated + remap) | load | remap; otherwise grass |
| Worker crash | memory pressure | work units kept small | timeout | low-priority rebuild on the main thread |

## 6. Tests and acceptance criteria

- Pattern coverage: 625 quarter neighborhoods x 3 profiles -> closed mesh, no flipped faces, no degenerate triangles.
- Property-based: random stroke sequences -> no layer 2 object on uneven ground; all ramps valid; Arrival Point on the shore; every building door reachable; undo(do) = identity.
- Ramp table: expected validity for 4 directions x neighbor height combinations.
- Walkability: pathfinding results on golden maps are stable; no corner cutting; no entering ramps from the side.
- Paint transitions: a visual regression frame for every pair of the 8 base paints; consistent priority order.
- Performance: continuous painting with a 5x5 brush at 30 fps on the min-spec device; a single chunk rebuild in the worker <= 12 ms.
- Save: terrain -> save -> load is byte-identical; 36 chunks <= 5 KB.
- Invalid states: a unit test + visual state frame for each of T1–T11.
- Text-free build: in child testing the paint tool is used without help; the reason for an invalid stroke is understood from the pictogram.
- Theme: the same terrain is drawn in two themes with the same cell data, differing only in appearance.

## 7. Dependencies

`docs/08` (coordinates, parcels, Arrival Point, theme), `docs/09` (template terrain, KT2), `docs/10` (building lots, shore buildings), `docs/15` (placement validator, `fixes`), `docs/16` (path paving, bridges, scatter), `docs/19` (tool mode gestures), `docs/20` (pathfinding), `docs/34` (footstep sounds), `docs/35` (palette, theme skins), `docs/37` (chunk budget), `docs/47` (schema).

## 8. New constants (proposed)

| Constant | Value | Note |
|---|---|---|
| Height step | 8 units (0.5 m) | character 1.2 m; 1 level is a knee-high bank |
| Water surface / floor | -4 / -8 units | |
| Cliff top edge radius | 4 units | art direction bevel rule |
| Edge patterns | 5 quarter patterns x 4 rotations x 3 profiles | |
| Ramp difference | exactly 1 level; slope about 27 degrees | |
| Paints | 8 base + 4 over | 4-bit fields grow up to 16 |
| Base priority order | snow, moss, grass, dry grass, soil, gravel, sand, rock ground | |
| Paint bleed | 4 units | |
| Pathfinding costs | flat 1.0, trail/path 0.6, ramp 1.4 | |
| Decor walk threshold | not walkable if collision covers more than 60% of the cell | |
| Paint tool | AS 9 | plan curve "3 hours" |
| Height, flatten, ramp | AS 14 | plan 12 |
| Water brush | KT2 (14th parcel overall, AS 16) | |
| Brush sizes | 1, 3x3, 5x5 | |
| Stroke limit | 256 cells | |
| Terrain triangle budget | 1,500 (LOD0), 300 (LOD1) per chunk | validated by performance testing |
| Flatten suggestion level | majority in the footprint, lower on a tie | |
