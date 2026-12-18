# 15 — Object Physics and Connections

> Scope: **1.0** — object spatial definition, integer coordinate system, placement validator (10 states), sockets/snap, connection graph, support BFS, scale and rotation classes. **1.1-1.2** — the same algorithms for 300-part Creations (only the constants grow), X-ray aid. **1.5+** — the same validator re-runs in Cloud Functions for a published Blueprint (core is pure TS, the code does not change). **2.0** — Master Work size box 16x16x20, shared parcel.

---

## 1. Purpose and principles

This document is the single source for the questions "what is an object in space, where can it be placed, what does it hold on to". The island placement mode (docs/16) and the Creation Editor (docs/14) use the same core.

| # | Principle | Consequence |
|---|---|---|
| 1 | No real-time physics (K7) | Nothing falls, topples or gets pushed. Support = reachability of the ground in the graph |
| 2 | Integer space (K8) | Position, angle, scale and shape parameters are integers. NaN, drift, z-fighting and save drift are impossible in the schema |
| 3 | The validator is a pure function | `validate(state, candidate)` has no side effects; the UI, the QA bot, import and (1.5+) the server call the same function |
| 4 | An invalid candidate is not written to state | It stays as a ghost; on cancel it returns to its old place |
| 5 | No automatic moving | The system never moves an object without the player's confirmation; it only **suggests** a one-tap fix |
| 6 | Creativity first (K20) | Cantilevers/overhangs are free, there is no stress calculation, parts may interpenetrate in the editor. Rules exist only for technical stability, budget and save integrity |
| 7 | Deterministic | The same input gives the same result on every device (fixed-point trigonometry, ordered traversal) |
| 8 | Incremental | During a drag, only the changed component is recomputed |

**Out of scope** for this document: terrain rules (docs/17), building door/access definitions (docs/10), decor catalog rules (docs/16), gesture thresholds (docs/19), editor tools (docs/14), baking (docs/14 §3.17).

---

## 2. Decisions

| Decision | Counterpart in this document |
|---|---|
| K6 | Creation = modular parts + connection graph + budget. No free-form meshes |
| K7 | Support = reachability of the ground in the connection graph (§3.8) |
| K8 | 1 cell = 16 units, angle as integer 1°, scale in 0.25 steps (§3.2) |
| K9 | Every placement/move is a `Command`; the validator runs before the command is applied |
| K15 | Validation and fixes are instant; no waiting |
| K18 | Each of the 10 states is understood without text: color + animated pictogram + sound + haptics (docs/19 §3.10) |
| K20 | The support rule does not limit creativity: `selfSupported` magic parts, free cantilevers |
| Plan §4.2 | Mandatory fields of the object spatial definition (§3.1) |
| Plan §4.3 | State table, overlap matrix, `fixes[]` (§3.4-3.6) |
| Plan §4.4 | Sockets, contact >= 10%, BFS, purple ghost, incremental validation (§3.7-3.9) |
| Plan §4.5 | Snap priority order (§3.10) |
| Plan §4.6 | FREE / LIMITED / FIXED scale classes (§3.12) |
| Plan §12 | Yaw is free; pitch/roll only on primitive parts, in 90° steps (§3.11) |

---

## 3. Rules and flows

### 3.1 Object spatial definition (mandatory in every asset's metadata)

The definition is the `space` block in `content/items/<id>.json`. It is derived automatically from the procedural recipe (`packages/geo`); it can be overridden by hand in the definition. All lengths are integers in **units (U)**.

| Field | Type | Required | Meaning | Rule |
|---|---|---|---|---|
| `footprint` | `{w, d, mask}` | yes | Cell footprint on the ground. `w`,`d` in cells; `mask` is a row-major bit string (1 = filled) | Defined for yaw = 0. If `mask` is empty, a full rectangle |
| `occupiesCells` | bool | yes | Whether it is written to the cell occupancy grid | If true, `rotation.step = 90` is mandatory (content validator) |
| `collision` | `Box[1..4]` | yes | Solid volume. `Box = {min:[x,y,z], max:[x,y,z]}` in local space | Integer coordinates; in the FREE/LIMITED classes a multiple of 4 U (so they remain integers after scaling) |
| `visualBounds` | `Box` | yes | Visual bounds (including eaves, leaves) | Encloses the union of `collision`; picking, fading and camera focus use it |
| `interactionPoints[]` | `{id, kind, pos, facing, approach[]}` | no | sit, use, entry, light, sound | `approach` = offsets of the cells where the character stands; the BLOCKED check uses it |
| `placementRule` | enum | yes | `ground` \| `surface` \| `wall` \| `water` \| `ceiling` \| `free` | §3.3 |
| `height` | int (U) | yes | From the pivot plane to the highest point | Consistent with the max Y of `collision` |
| `layer` | 0..3 | yes | 0 ground cover, 1 rug, 2 object, 3 hanging | OCCUPIED is checked only within the same layer |
| `rotation` | `{step, axes}` | yes | `step` = 90 \| 45 \| 15 \| 1; `axes` = `yaw` \| `yaw+tilt` | §3.11 |
| `scaleClass` | enum | yes | `FREE` \| `LIMITED` \| `FIXED` | §3.12 |
| `sockets[]` | `Socket[0..32]` | no | Connection points | §3.7 |
| `surfaces[]` | `{box, normal}` | no | Surfaces objects can be placed on (table top, shelf, flat roof) | The `surface` rule sits on these |
| `selfSupported` | bool | yes | Deliberate fliers such as balloons, clouds, magnet stones | If true, counts as a support root (§3.8) |
| `overlapClass` | enum | yes | Island classes from docs/16 §3.3 (`building`, `solid`, `linear`, `deco`, `small`, `plant`, `flat`, `hanging`, `fx`) + editor classes `structure`, `ghost`; the enum is defined in one place in docs/47 | §3.6 (summary); full island matrix in docs/16 §3.3; matrix file `overlap-matrix.json` |
| `pivot` | fixed | - | Always bottom-center | Cannot be changed; enforced by the content pipeline |
| `paramSpace` | bool | no | Whether the part has shape handles | If true, the `space` block is re-derived from the recipe for `(shape, scale)` and cached |

**Pivot and parity rule:** the pivot is at the bottom center. On an axis where the footprint is an odd number of cells, the pivot sits at a cell center (coordinate mod 16 = 8); for an even number of cells it sits on a cell boundary (mod 16 = 0). Grid snapping applies this parity itself.

**Derived cache:** world-space boxes, cell lists and socket positions are cached under the key `(assetId, assetVer, shape[], scale[], rot)` (LRU, 512 entries). The validator reads from this cache throughout a drag.

### 3.2 Integer coordinate system (K8)

#### 3.2.1 Units

| Quantity | Representation | Range | Note |
|---|---|---|---|
| Length | unit (U), int | 1 cell = 16 U = 1 m; 1 U = 6.25 cm | Finest position resolution = 1/16 cell |
| Island position x, z | int | 1.0: -384..383 (cells -24..23); 2.0: -768..767 | Origin at the area center (docs/08 §3.1) |
| Height y | int | -64 .. 1023 | 0 = terrain level 0. Terrain level height in docs/17 (`terrain.levelHeightU`) |
| Editor position | int | x, z: 0..127; y: 0..191 | Size box 8x8x12 cells |
| Yaw | int degrees | 0 .. 359 | Around the Y axis, clockwise positive when viewed from above |
| Tilt | enum 0..5 | §3.11 | Which local axis faces world up |
| Scale | quarter steps, int | q = 1..12 -> actual = q / 4 (0.25..3.0) | Zero, negative and fractional values do not exist in the schema |
| Shape parameter | uint8 | at most 6 per part | Meanings in docs/14 §3.6 |
| Color | palette index uint8 | docs/35 | RGB is not stored |

Axes: +X east, +Y up, +Z north (yaw 0 = +Z; docs/08 §3.1).

#### 3.2.2 Why integers

- Save -> load -> save is byte-identical (property test invariant).
- Equality comparison is safe; there is no "almost touching" case.
- The command log produces the same result on two devices (prerequisite for 1.5 sync).
- The schema **cannot express** NaN / infinity / negative scale / giant scale (Zod: `int().min().max()` + enum).

#### 3.2.3 Fixed-point trigonometry

If yaw is not a multiple of 90, rotated corners are not integers. Rule: everything **stored** is an integer; **derived** quantities are computed with Q14 fixed point.

```
SIN_Q14[d] = round(sin(d degrees) x 16384),  d = 0..359   (compile-time table, 360 x int16)
COS_Q14[d] = SIN_Q14[(d + 90) mod 360]

rotY(x, z, d):
  x' = (x x COS_Q14[d] + z x SIN_Q14[d] + 8192) >> 14
  z' = (z x COS_Q14[d] - x x SIN_Q14[d] + 8192) >> 14
```

- If d is a multiple of 90, the table values are exactly -16384 / 0 / 16384; the result is **exact** (no rounding).
- Product upper bound: |coordinate| < 2^12, Q14 multiplier 2^14, the product of two products (in the SAT cross-section) < 2^52. JavaScript `Number` holds exact integers up to 2^53, so there is no overflow. `Math.sin` is **forbidden** in core (lint rule); only the render layer uses floating point.
- For half-unit centers (boxes of odd length), the validator internally uses a **double-resolution (D2) space**: all coordinates are multiplied by 2, comparisons are done in D2, and results are returned in U.

#### 3.2.4 Transform composition

A part's world transform, in order: `scale (q/4) -> tilt (axis permutation, exact) -> yaw (Q14) -> translation (exact)`.

In nested modules (docs/14 §3.10), sub-part transforms are **not stored**; only the module instance's transform is stored. The world transform is derived in Q14 as `module.transform o subPart.transform`. In 1.0, module instances have FIXED scale and tilt = 0; so the composition is only two yaws + two translations (the yaw sum mod 360 is an integer, so no drift accumulates).

### 3.3 Placement rules (`placementRule`)

| Rule | Required contact | How Y is determined | Example |
|---|---|---|---|
| `ground` | The base is in full contact with the terrain; all cells under the footprint are at the same height level and not water | terrain height | building, bench, tree |
| `surface` | The base is in contact with a `surfaces[]` surface or the terrain | the surface's Y | vase, book, flower pot |
| `wall` | The back face is in contact with a vertical `flat` socket or a wall surface | chosen by the player (height handle) | painting, wall sconce, window box |
| `water` | All footprint cells are water (level -1) | water surface | water lily, rowboat, pier leg |
| `ceiling` | The top face is in contact with the underside of a surface above or a `hang` socket | the surface above | chandelier, hanging lantern |
| `free` | No contact requirement; the support rule (§3.8) applies | chosen by the player | structure parts (editor), magic parts |

Several rules can be listed as `placementRule: ["ground", "surface"]`; the first one satisfied applies. Closed at G0: `placementRule` values are in English (`ground|surface|wall|water|ceiling|free`); Turkish values (`zemin`, `yüzey`, `duvar`, `su`, `asılı`, `serbest`) are not used in content files; the single spelling is in docs/47. The `edge` and `bridge` values that docs/16 uses for line-drag rules are outside these six values.

### 3.4 Placement validator

#### 3.4.1 Signature

```
validate(state, candidate, ctx) -> { status, reasons[], fixes[] }

candidate = { assetId | creationId, pos:[x,y,z], rot:{yaw,tilt}, scale:[qx,qy,qz], shape:[..],
              movingUids:[..] }          // existing objects being moved; collisions with themselves do not count
ctx       = { scope: "island" | "creation", tier, budgets }
reasons[] = [{ code, status, otherUid?, cells?, volume? }]   // all are reported
fixes[]   = [{ kind, transform, previewAnim }]               // at most 3, in priority order
```

`status` is the **most severe** state in `reasons[]`. Severity order (most to least severe):

`OUTSIDE_ISLAND > RESERVED > OCCUPIED > INTERSECTING > BLOCKED > FLOATING > UNSUPPORTED > OVERLAPPING > WARNING > VALID`

The UI plays only the pictogram of the most severe state; the other reasons are highlighted secondarily (hatched cells, a blinking object).

#### 3.4.2 Step order (no short-circuiting; every step adds its reasons)

| # | Step | What it does | State it can produce | Complexity |
|---|---|---|---|---|
| 0 | Numeric check | Integer? In range? A multiple of `rotation.step`? Is the `scaleClass` allowed? Are shape parameters on a defined step? | reject (`INVALID_INPUT`; not a state, cannot come from the UI, a quarantine reason on import) | O(1) |
| 1 | Derive | World boxes, cell list and sockets from the cache | - | O(1) amortized; O(b + s) the first time |
| 2 | Bounds | Are the footprint cells on unlocked parcels; in the editor, inside the size box | OUTSIDE_ISLAND | O(c) |
| 3 | Reserved area | Do the cells intersect `reservedMask` | RESERVED | O(c) |
| 4 | Surface suitability | Is `placementRule` satisfied | FLOATING (`WRONG_SURFACE`, `GROUND_UNEVEN`, `NO_CONTACT`) | O(c) |
| 5 | Cell occupancy | If `occupiesCells`, is there an occupied cell in the same layer | OCCUPIED | O(c) |
| 6 | Volume overlap | Broad phase: spatial hash; narrow phase: yaw-OBB SAT; the result comes from the overlap matrix | INTERSECTING, OVERLAPPING | O(k x b^2) |
| 7 | Access | Does the candidate cover the `approach` cell of an interaction/entry point; if not, does a bounded flood fill show that access is cut off | BLOCKED, WARNING (`PATH_NARROW`) | O(p) + O(F), F <= 256 cells |
| 8 | Support | §3.8; skipped if `selfSupported` | FLOATING, UNSUPPORTED | O(k) contact queries + O(component) |
| 9 | Warnings | Budget >= 90%, light budget, an exact copy in the same place | WARNING | O(1) |
| 10 | Fix generation | §3.5 if the state is not VALID/WARNING/OVERLAPPING | - | bounded (<= 120 candidate evaluations) |

Symbols: c = number of footprint cells (<= 64), b = number of boxes (<= 4), k = number of neighbors returned by the broad phase (typically <= 12), p = number of nearby interaction points, s = number of sockets (<= 32).

Total: **O(c + k x b^2 + F)**; independent of the number of objects. Target timing in §6.

#### 3.4.3 Call frequency

- During a drag, the validator is called only when the candidate's **quantized transform changes** (even if the finger moves every frame, movement smaller than 1 U produces no call).
- The flood part of step 7 and step 10 are **skipped** during a drag; they run when the finger pauses for 80 ms or is released.
- At confirmation time (release / confirm button), the validator runs in full; only this result accepts/rejects the command.

#### 3.4.4 Broad phase

- Island: cell grid hash (key = cell x, z). Every object is registered in the cells covered by its `collision` AABB. Query = union of the cells covered by the candidate's AABB.
- Editor: a uniform 3D grid of 16 U (8 x 8 x 12 = 768 cells), `Int16Array` linked lists.
- A chunk (parcel) boundary is not a special case; the hash is single and island-wide.

#### 3.4.5 Narrow phase: yaw-OBB SAT

Because tilt is only an axis permutation, every collision box in world space is a box **whose vertical axis is aligned with Y and which is rotated only by yaw**. Therefore:

1. Y ranges do not intersect -> separate.
2. 2D SAT in the XZ plane, 4 axes (two edge normals of each of the two rectangles). All projections are Q14 integers.
3. If they intersect: area of the intersection polygon (Sutherland-Hodgman, at most 8 vertices) x Y overlap = `V_intersection`.
4. Ratio `r = V_intersection / min(V_a, V_b)`; the overlap matrix looks at this ratio.

Contact tolerance: 0 U (exact) if the yaw difference of the two boxes is a multiple of 90; otherwise 1 U (rounding margin).

### 3.5 One-tap fixes (`fixes[]`)

| `kind` | What it does | When it is suggested | Search limit |
|---|---|---|---|
| `nudgeToValid` | Shifts to the nearest valid position | INTERSECTING, OCCUPIED, RESERVED, BLOCKED, OUTSIDE_ISLAND | Spiral, half-cell steps, radius <= 3 cells, <= 120 candidates |
| `dropToGround` | Lowers vertically onto the first surface/terrain below | FLOATING, UNSUPPORTED | A single vertical scan |
| `raiseToSurface` | Raises a buried object onto the surface above it | INTERSECTING (buried in terrain or in the object below) | A single vertical scan |
| `addSupport` | Adds a `part.post.round_01` from the bottom face to the ground/the surface below (H parameter equal to the gap; several stacked if the gap > 96 U) | UNSUPPORTED, FLOATING (only `scope: creation`) | If the vertical column is empty |
| `rotate90` | Tries the other 3 orientations and suggests the first valid one | OCCUPIED, BLOCKED, INTERSECTING | 3 candidates |
| `flatten` | Flattens the ground under the footprint (docs/17 command; if terrain editing is unlocked) | FLOATING + `GROUND_UNEVEN` | docs/17 |
| `undo` | Undoes the last command | UNSUPPORTED arising after a deletion | - |

Rules:
- Every fix is a transform that has **passed its own validation**; an invalid fix does not enter the list.
- The fix button acts out what it will do (a block gliding down, a block sliding sideways). Tapping it writes a single compound command (undoable).
- If no fix is found, the list is empty; the UI offers only "cancel".
- In Easy Build, `dropToGround` is applied **automatically** on release (FLOATING is never seen); this counts as part of the player's release gesture and does not violate principle 5.

### 3.6 Exact definitions of the ten states

Below, `A` = candidate, `B` = another existing object.

| State | Exact condition | Confirm | `reasons.code` examples |
|---|---|---|---|
| VALID | No reason was produced | yes | - |
| WARNING | Only informational reasons: budget >= 90% (parts or Detail Points), NPC path width dropped to 1 cell, light budget full (the light is placed dimmed), a copy at the exact same transform | yes | `BUDGET_90`, `PATH_NARROW`, `LIGHT_BUDGET`, `DUPLICATE_IN_PLACE` |
| OVERLAPPING | With a pair that is `LIMIT(p)` in the overlap matrix, 0 < r <= p, **or** with a pair that is `FREE` in the matrix, r > 0. In the editor: the intersection ratio of two parts r >= 0.5 (information only) | yes | `SOFT_OVERLAP` |
| INTERSECTING | Intersection depth > 1 U with a pair that is `DENY` in the matrix, **or** r > p for a `LIMIT(p)` pair, **or** A is buried > 1 U in the terrain | no | `HARD_OVERLAP`, `OVER_LIMIT`, `IN_TERRAIN` |
| OCCUPIED | A is `occupiesCells` and one of A's cells is the same as a cell of another `occupiesCells` object in the same `layer` | no | `CELL_TAKEN` |
| RESERVED | One of A's cells is in `reservedMask`: milestone project area, NPC arrival point (Arrival Point: the landing stone on the shore; the Harbor moves there in 1.1), discovery marker (not yet opened), shore transition strip, cell temporarily reserved by the tutorial | no | `MILESTONE_AREA`, `NPC_ENTRY`, `DISCOVERY_MARK`, `SHORE` |
| BLOCKED | A covers **all** of a building's `entry` cells or an object's `interactionPoints[].approach` cells; **or** a bounded flood fill shows that point is cut off from the main walkable component | no | `ENTRY_COVERED`, `POINT_COVERED`, `REGION_SEALED` |
| OUTSIDE_ISLAND | At least one of A's footprint cells is outside an unlocked parcel; in the editor, one of the `collision` boxes is outside the size box | no | `OUT_OF_PARCEL`, `OUT_OF_BOX` |
| FLOATING | A is not `selfSupported` and has **no** contact at all: no terrain, no surface, no socket, no other object. Also: the surface type required by `placementRule` is missing (wrong surface, uneven ground) | no | `NO_CONTACT`, `WRONG_SURFACE`, `GROUND_UNEVEN` |
| UNSUPPORTED | A touches at least one object but there is no path in the connection graph to the ground root (or a `selfSupported` root) | no | `NO_PATH_TO_GROUND` |

Distinction notes:
- **FLOATING vs. UNSUPPORTED:** degree 0 (no neighbors at all) = FLOATING; degree >= 1 but no path to a root = UNSUPPORTED. Their fixes differ (FLOATING only gets "drop to ground", UNSUPPORTED also gets "add support").
- **OCCUPIED vs. INTERSECTING:** OCCUPIED is cell-based (objects that sit on the grid: buildings, ground cover, rugs, paths). INTERSECTING is volume-based (freely positioned objects). A candidate can get both; the severity order puts OCCUPIED first because its visual (hatched cells) is more readable.
- **BLOCKED vs. WARNING(PATH_NARROW):** if access is cut off completely, BLOCKED; if it only narrows, WARNING.
- In the editor scope (`scope: creation`), OCCUPIED, RESERVED and BLOCKED are not produced; INTERSECTING is produced only for going below the ground plane (`IN_TERRAIN`).

**Overlap matrix** (`content/rules/overlap-matrix.json`, symmetric; values: `FREE`, `LIMIT(p)`, `DENY`; the table below is a summary, the full matrix of the 9 island classes is in docs/16 §3.3; `structure` and `ghost` are used only in the editor; the `overlapClass` enum is defined in one place in docs/47):

| | solid | deco | plant | flat | structure | ghost |
|---|---|---|---|---|---|---|
| **solid** | DENY | DENY | DENY | FREE | DENY | FREE |
| **deco** | DENY | LIMIT(0.40) | LIMIT(0.40) | FREE | LIMIT(0.40) | FREE |
| **plant** | DENY | LIMIT(0.40) | FREE | FREE | LIMIT(0.40) | FREE |
| **flat** | FREE | FREE | FREE | (cell rule) | FREE | FREE |
| **structure** | DENY | LIMIT(0.40) | LIMIT(0.40) | FREE | FREE (in the editor) / DENY (on the island, between two separate Creations) | FREE |
| **ghost** | FREE | FREE | FREE | FREE | FREE | FREE |

- `DENY` pairs have a contact margin of up to 1 U (two buildings standing flush side by side are not INTERSECTING).
- A baked Creation is a single object on the island; its `overlapClass` is determined at baking as `deco` (if it has no interaction points) or `solid` (if its footprint is >= 2x2 cells or it has a seating point).
- Characters, NPCs and animals are not in the matrix; pathfinding routes them around objects (docs/20).

### 3.7 Sockets

#### 3.7.1 Socket fields

| Field | Type | Meaning |
|---|---|---|
| `id` | short string | Unique within the part (`top`, `e0`, `peg_a`) |
| `type` | enum | Table below |
| `pos` | [x, y, z] int | Local space, U |
| `normal` | enum | `+x, -x, +y, -y, +z, -z` (local). No oblique normals |
| `up` | enum | Rotation reference around the normal (roll zero) |
| `size` | `S` \| `M` \| `L` \| `any` | Must be equal for compatibility, or one of them `any` |
| `rollStep` | 90 \| 45 \| 15 \| 0 | Allowed rotation step around the normal once joined; 0 = fixed |
| `capacity` | 1 \| n | How many parts can connect to the same socket (n for `flat`, 1 for `peg`) |
| `exported` | bool | Whether the socket is exposed outside the module (docs/14 §3.10) |

On parametric parts, sockets are generated from the recipe: `flat` at the center of each flat face and at grid points 1 cell apart; `edge` at the midpoint of each edge. The upper limit per part is 32; if exceeded, the grid is thinned out (2-cell spacing). Where there is no socket, surface snap (§3.10) takes over.

#### 3.7.2 Socket types

| Type | What | Typical parts |
|---|---|---|
| `flat` | Flat face | block, panel, platform, wall face |
| `edge` | Edge midpoint | panel, wall, roof edge |
| `peg` | Pin / post tip | post, column, fence post |
| `hole` | Hole / slot | plinth, platform corner, wheel hub slot |
| `rail` | Side-end joint | wall end, fence piece, railing |
| `frame` | Opening frame | the opening of a wall with a window/door |
| `insert` | Fits into a frame | door, window, shutter |
| `ridge` | Wall top / roof seating line | wall top edge, beam |
| `eave` | The lower edge on which a roof sits | roof parts |
| `hang` | Hanging point (faces down) | under a beam, under an arch, under a cloud |
| `hook` | Hanging end (faces up) | rope, lantern cap, flag |
| `axle` | Axle end | post tip, beam end |
| `hub` | Hub | wheel, propeller, carousel platform |
| `magic` | Universal | magnet stone |

#### 3.7.3 Compatibility table (`content/rules/socket-compat.json`; X = compatible)

| | flat | edge | peg | hole | rail | frame | insert | ridge | eave | hang | hook | axle | hub | magic |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| flat | X | X | X | | | | | X | | | | | | X |
| edge | X | X | | | X | | | X | X | | | | | X |
| peg | X | | | X | | | | | | | | | | X |
| hole | | | X | | | | | | | | | X | | X |
| rail | | X | | | X | | | | | | | | | X |
| frame | | | | | | | X | | | | | | | X |
| insert | | | | | | X | | | | | | | | X |
| ridge | X | X | | | | | | | X | | | | | X |
| eave | | X | | | | | | X | | | | | | X |
| hang | | | | | | | | | | | X | | | X |
| hook | | | | | | | | | | X | | | | X |
| axle | | | | X | | | | | | | | | X | X |
| hub | | | | | | | | | | | | X | | X |
| magic | X | X | X | X | X | X | X | X | X | X | X | X | X | X |

Additional compatibility conditions (all must hold):
1. The type pair is X in the table.
2. `size` equal, or one of them `any`.
3. After joining, the normals face each other (A.normal = -B.normal, in world space).
4. The target socket's `capacity` is not full.
5. After joining, the candidate's orientation can be expressed as `{yaw, tilt}` (§3.11). If it cannot, the socket candidate is discarded.

An `axle`-`hub` joint provides the default pivot and axis for the Animate "spin" behavior (docs/14 §3.9).

### 3.8 Connection graph and support

#### 3.8.1 Structure

```
Node   : a part or a module instance (a group is not a node; a group is only a selection concept)
G      : the ground pseudo-node (index 0)
Edge   : { a, b, kind: "socket" | "contact", sa?, sb? }
```

- A **socket edge** is the player's intent; it is stored explicitly (`graph` in the Blueprint format).
- A **contact edge** is derived from geometry; it is not stored and is recomputed on load.
- Memory: adjacency list `Int16Array` (at most 16 edges per part; excess contact edges are ignored, and the support result does not change because the connection already exists), `supported` bit set, `componentId: Int16Array`.

#### 3.8.2 Contact edge definition

There **is** a contact edge between two parts A and B if one of the following is true:

| # | Condition | Detail |
|---|---|---|
| T1 | Face contact | Between a box of A and a box of B, the gap along a separating axis is <= tolerance (0 or 1 U, §3.4.5) **and** the overlap area in the plane perpendicular to that axis is >= 10% of the smaller face's area |
| T2 | Volumetric intersection | Intersection depth >= 1 U (the parts interpenetrate). Allowed in the editor and counts as a connection |
| T3 | Socket match | If an explicit socket edge already exists, contact is not searched for |

Parts that touch only **edge to edge** or **corner to corner** (area = 0) are **not** connected. This prevents the look of "a block hanging on by its corner in mid-air"; the solution is to push it 1 U in (T2) or to use a socket.

Ground contact (G edge): the bottom face of one of the part's boxes is at y = ground plane (in the editor y = 0; on the island the terrain or a `surfaces[]` surface) and the overlap area is > 0.

#### 3.8.3 Support rule

```
roots = { G } U { p | p.selfSupported }
BFS(roots) -> every reached part gets supported = true
unreached: degree 0 -> FLOATING, degree >= 1 -> UNSUPPORTED
```

- There is **no** stress, weight or moment calculation. A one-sided cantilever of 10 cells is valid.
- A `selfSupported` part is a root; everything connected to it is supported (a basket hanging from a balloon). There is no limit; abuse is not considered a design problem (creativity first).
- Support is independent of Animate motion; it is computed on the **rest pose**.

#### 3.8.4 After deletion and moving

1. The command is applied (deletion is always accepted; the validator does not reject deletions).
2. The affected component is traversed again.
3. Parts left without support **do not fall, disappear or move**; they switch to the purple ghost look (`state: "orphan"`).
4. Banner: number of unsupported parts (dot row) + three buttons: `undo`, `dropToGround` (lower each straight down), `addSupport` (a post under the lowest part).
5. While there are orphan parts, "Finish" is disabled; draft autosave keeps running.
6. On the island: objects on top of a surface (a vase on a table) move together with their parent during a move (move chain, depth <= 4). If the parent is **deleted**, the children become orphans and the same banner appears; additional fix: "store all" (into the inventory).

### 3.9 Incremental validation

| Event | Work | Cost |
|---|---|---|
| Part added | Neighbors from the broad phase -> contact edges -> if one of the neighbors is supported, the part is supported; if an orphan component got connected to a root through this part, that component is marked via BFS | O(k) + O(connected component) |
| Part deleted | For the part's former neighbors: is there another path to a root? A single BFS within the former component | O(former component) |
| Part moved / rotated / scaled / reshaped | delete + add (a single compound operation; no result is published to the UI in between) | sum of the above |
| Multi-selection moved | Edges within the selection are kept; only edges crossing the selection boundary are recomputed | O(k at the selection boundary) |
| During a drag | The candidate is **not written** to the graph; a "what if the candidate were added" query is made (is one of the neighbors supported) | O(k) |
| Load / import | Full rebuild: all contacts + a single BFS | O(n x k) |

Target: a single change on 150 parts < 1 ms (plan §4.4); on 300 parts < 2 ms. Full rebuild on 150 parts < 8 ms.

BFS is deterministic: neighbors are visited in ascending node index order (same input -> same `componentId`).

### 3.10 Snap priority algorithm

Input: the finger's screen position, the dragged part, the magnet setting (`magnet: {socket, surface, guides, grid, angle}`), the tier. Output: a single candidate transform + which stage captured it (for visuals and haptics).

| Order | Stage | Capture condition | Degrees of freedom it fixes | Visual |
|---|---|---|---|---|
| 1 | Socket | Screen distance of a compatible socket pair <= `R_socket` (12 dp; Easy Build 28 dp) | 6 degrees of freedom (position + orientation) | the two socket points merge, a ring glows |
| 2 | Surface | The finger ray hits a `surfaces[]` surface, a `flat` face or the terrain | Y (the base sits on the surface); X, Z are left to later stages | base footprint on the surface |
| 3 | Alignment guide | Screen distance between an edge/center of the candidate's AABB and an edge/center of a neighbor <= 8 dp | X or Z per axis (or Y in the editor) | thin guide line |
| 4 | Grid | Magnet grid step: 1 cell (16 U), 1/2 (8 U), 1/4 (4 U) | Remaining axes | the ground grid appears |
| 5 | Free | None | 1 U resolution | - |

Angle snap works separately: during rotation the target angle is rounded to the magnet's angle step (90 -> 45 -> 15 -> 1) and cannot be finer than the part's `rotation.step`.

**Algorithm:**

```
1. raw = fingerRay -> intersection with the working plane (finger offset applied, docs/19)
2. if magnet.socket:
     candidates = free sockets of parts within 3 cells around raw, from the broad phase
     for each compatible pair (draggedSocket s, targetSocket t):
        T = transform that seats s onto t (normals facing, roll to the nearest allowed step)
        d = screenDistance(project(t.pos), project(s.pos @ raw))
        score = d + 4 dp x (requiredYawDifference / 90) + (1000 if t faces away from the camera)
     pair with the lowest score; if score <= R_socket -> return T (stage = socket)
3. y = magnet.surface ? Y of the topmost surface hit by the ray : current working height
4. (x, z) = raw.xz
   if magnet.guides: edge/center alignments for the nearest 16 neighbors; per axis capture the nearest if <= 8 dp
   uncaptured axes: magnet.grid ? round to the grid (with the parity rule) : round to 1 U
5. return { pos:[x,y,z], rot: current, stage }
```

**Hysteresis:** once a socket is captured, it is not released until the finger moves `1.5 x R_socket` away from the capture point (prevents jitter). The exit threshold for guides is 12 dp.

**Ties:** if two socket pairs have equal scores, the target with the lower part index wins, then the lower socket index (deterministic).

**Sloped surface rule:** on a sloped surface such as a roof there are no sockets, because the socket normal would not be axis-aligned; the part sits via the surface stage **standing upright** (a chimney does not tilt on a roof). The part's base is seated on the surface at its lowest contact point; the remaining gap is closed by volumetric intersection (T2): the part is sunk 2 U into the surface.

**Easy Build differences:** only stages 1 and 4 (1 cell) are active; if no socket is found, the part sits on the grid and `dropToGround` is applied automatically on release. A part added by tapping in the catalog attaches to the free compatible socket of the last selected part that is closest to the camera ("tap-to-add").

**Magnet off:** stages 1-4 are skipped; a free position is still on the 1 U grid (K8).

### 3.11 Rotation classes

Orientation is stored as `rot = {yaw, tilt}`.

| `tilt` | Local axis facing world up | Meaning |
|---|---|---|
| 0 | +Y | normal stance |
| 1 | -Y | upside down |
| 2 | +X | lying on its right side |
| 3 | -X | lying on its left side |
| 4 | +Z | lying on its back |
| 5 | -Z | lying face down |

Each tilt is a fixed 3x3 matrix with elements -1/0/1 (table in `core/space/tilt.ts`); applying it is exact. Yaw is applied after tilt. This way all orientations in which "one local axis is vertical" can be expressed; an oblique orientation (e.g. tilted 30°) **cannot be expressed** -> an impossible orientation class does not exist in the schema.

| Class (`rotation`) | Yaw step | Tilt | Members |
|---|---|---|---|
| `{step: 90, axes: "yaw"}` | 90 | only 0 | buildings, everything that is `occupiesCells`, wall-hung items, doors/windows |
| `{step: 45, axes: "yaw"}` | 45 | 0 | furniture with interaction points |
| `{step: 15, axes: "yaw"}` | 15 | 0 | small decor, lanterns, signs |
| `{step: 1, axes: "yaw"}` | 1 | 0 | plants, rocks, architectural structure parts |
| `{step: 1, axes: "yaw+tilt"}` | 1 | 0..5 | primitive parts (family A) and the curved family (B) |

Rules:
- The finest step the player can use = `max(the asset's step, the unlocked tool step)`. 1° and tilt are unlocked with the Master Build tools (docs/14 §3.4); before they are unlocked, the UI offers 15° even if the asset supports 1°.
- The footprint mask is rotated only in multiples of 90. For a freely yawed object that is not `occupiesCells`, cell coverage (for the OUTSIDE_ISLAND and RESERVED checks) is a **conservative rasterization** of the rotated rectangle: every cell whose area intersects the rectangle is included.
- When tilt changes, `footprint`, `height`, `surfaces[]` and socket normals are re-derived with the permutation matrix.

### 3.12 Scale classes

| Class | Range | Representation | Members | Shape handles |
|---|---|---|---|---|
| FREE | 0.25..3.0, per axis, 0.25 steps | `scale: [qx, qy, qz]`, q = 1..12 | primitive parts (block, panel, cylinder, sphere, wedge ...) | yes (roundness, taper, cross-section ...) |
| LIMITED | 0.75..1.5, uniform | `scale: [q, q, q]`, q = 3..6 | plants, rocks, small decor | no |
| FIXED | 1.0 | `scale: [4, 4, 4]` | buildings, furniture with interaction points, characters, animals, doors/windows, architectural structure parts, module instances | yes on architectural parts: size changes **by parameter**, not by scale |

Rules:
- Collision box after scaling = local box x q / 4. For FREE/LIMITED assets, local box coordinates must be multiples of 4 U (content validator) -> the result is an integer.
- The footprint is recomputed with scale and rounded **up** (cells).
- Socket positions are scaled; a socket's `size` is not affected by scale (S/M/L belongs to the part's base size). On a FREE part, if q != 4 on any axis, the `peg`/`hole` sockets on faces perpendicular to that axis are disabled; `flat`/`edge` remain.
- The purpose of LIMITED is variety; texture density is not an issue (there are no textures in the palette atlas), but the range is narrow to preserve silhouette identity.
- Bevel radius does not scale: the geometry kit **regenerates** the recipe at the scaled size (no stretched bevels). That is why scale is a recipe parameter, not a mesh transform.

### 3.13 Edge cases

| # | Case | Behavior |
|---|---|---|
| 1 | A multi-cell object crossing a parcel boundary | OUTSIDE_ISLAND; `nudgeToValid` pushes it inside |
| 2 | An object sitting on the shared edge of two parcels | Valid; the object is registered in the chunk containing its pivot, the hash covers both parcels |
| 3 | The terrain under an object was raised/lowered | The docs/17 command first runs this document's validator for the affected objects; if any object would become invalid, the terrain command lists them in the preview (move/store) and is not applied without confirmation |
| 4 | The edited Creation has copies on the island and the new footprint does not fit | docs/14 §3.17: conflicting copies stay on the old version or are stored; no silent overflow |
| 5 | An exact copy at the same transform (not moved after duplicate) | WARNING `DUPLICATE_IN_PLACE`; Creation Health suggests "two parts in the same place" |
| 6 | Two nearly parallel faces with a 1° yaw difference | T1 is not satisfied (area overlap is computed within the 1 U tolerance; usually it is satisfied). If not satisfied, UNSUPPORTED + an "align" fix (match the yaw to the neighbor) |
| 7 | A socket was captured but the result is outside the size box | The socket candidate is discarded (bounds pre-check after T in step 2) |
| 8 | The target socket's capacity filled up during the drag (impossible, single player) | Defensive: re-checked at confirmation time |
| 9 | Circular support (A holds on to B, B holds on to A; neither touches the ground) | BFS cannot reach a root -> both UNSUPPORTED |
| 10 | A `selfSupported` part was deleted and 12 parts hang from it | §3.8.4: 12 orphans, banner |
| 11 | Only part of a multi-selection is invalid | The selection counts as a single candidate; the state is that of the most severe member; invalid members are highlighted separately |
| 12 | Scaling up buries the part in a neighbor | Allowed in the editor (T2, counts as a connection); on the island the overlap matrix applies |
| 13 | A shape handle reduced the socket count and a connected part lost its socket | The socket edge drops; a contact edge is searched for; if none, the part becomes an orphan (banner). While the handle is dragged, parts that would become orphans are previewed in purple |
| 14 | A `ground` object on a water cell | FLOATING `WRONG_SURFACE`; fix: the nearest land |
| 15 | Flood search with a very large footprint (6x6 building) | The flood upper limit is 256 cells; if the limit is exceeded, it is treated as "reachable" (does not produce a false BLOCKED) |
| 16 | Out-of-range / non-integer values in an imported Blueprint | Step 0 rejects; the Blueprint is quarantined, no partial load (docs/14 §3.18) |
| 17 | A socket ID in an old save that no longer exists | The socket edge is dropped, the contact edge is recomputed; if the part becomes an orphan the Creation reverts to "draft" state, and its baked copy on the island is left untouched |
| 18 | A layer 2 object under a layer 3 (hanging) object | Different layer -> no OCCUPIED; volume overlap still follows the matrix |
| 19 | The device rotated during placement (tablet) | The ghost transform is preserved in world space; the gesture is canceled (docs/19) |
| 20 | Corrupt save with 1 million objects | The loader rejects it at the object count cap (docs/39); the validator is never called |

---

## 4. Data

Full Zod schemas in docs/47. The examples here pin down the format.

**Asset spatial definition (content):**
```json
{
  "id": "part.wall.window_01",
  "ver": 1,
  "space": {
    "footprint": { "w": 2, "d": 1, "mask": "" },
    "occupiesCells": false,
    "collision": [
      { "min": [-16, 0, -2], "max": [16, 12, 2] },
      { "min": [-16, 12, -2], "max": [-6, 28, 2] },
      { "min": [6, 12, -2], "max": [16, 28, 2] },
      { "min": [-16, 28, -2], "max": [16, 32, 2] }
    ],
    "visualBounds": { "min": [-16, 0, -3], "max": [16, 32, 3] },
    "interactionPoints": [],
    "placementRule": ["free"],
    "height": 32,
    "layer": 2,
    "rotation": { "step": 1, "axes": "yaw" },
    "scaleClass": "FIXED",
    "sockets": [
      { "id": "base", "type": "flat", "pos": [0, 0, 0], "normal": "-y", "up": "+z", "size": "M", "rollStep": 90, "capacity": 1 },
      { "id": "top", "type": "ridge", "pos": [0, 32, 0], "normal": "+y", "up": "+z", "size": "M", "rollStep": 90, "capacity": 4 },
      { "id": "e0", "type": "rail", "pos": [-16, 16, 0], "normal": "-x", "up": "+y", "size": "M", "rollStep": 0, "capacity": 1 },
      { "id": "e1", "type": "rail", "pos": [16, 16, 0], "normal": "+x", "up": "+y", "size": "M", "rollStep": 0, "capacity": 1 },
      { "id": "win", "type": "frame", "pos": [0, 20, 0], "normal": "+z", "up": "+y", "size": "M", "rollStep": 0, "capacity": 1 }
    ],
    "surfaces": [],
    "selfSupported": false,
    "overlapClass": "structure",
    "paramSpace": true
  }
}
```

**Placed object (player state):**
```json
{ "uid": 1042, "assetId": "deco.garden.bench_01", "pos": [200, 0, 136],
  "rot": { "yaw": 90, "tilt": 0 }, "scale": [4, 4, 4], "colors": [17],
  "supportUid": 0, "state": "placed" }
```
`state`: `placed` | `orphan` (unsupported ghost) | `quarantined` (found invalid on load; docs/39).

**Validator output:**
```json
{
  "status": "UNSUPPORTED",
  "reasons": [
    { "code": "NO_PATH_TO_GROUND", "status": "UNSUPPORTED", "otherUid": 17 },
    { "code": "BUDGET_90", "status": "WARNING" }
  ],
  "fixes": [
    { "kind": "addSupport", "transform": { "pos": [48, 0, 64] }, "previewAnim": "fix.add_post" },
    { "kind": "dropToGround", "transform": { "pos": [48, 0, 64] }, "previewAnim": "fix.drop" }
  ]
}
```

**Connection graph (only socket edges are stored):**
```json
{ "edges": [ [0, "top", 1, "base"], [1, "e1", 2, "e0"] ] }
```
Each edge is `[partIndex, socketId, partIndex, socketId]`. Contact edges are not stored.

**Rule files:** `content/rules/overlap-matrix.json`, `content/rules/socket-compat.json`, `content/rules/reason-codes.json` (each reason code -> state, pictogram ID, sound, haptic pattern).

---

## 5. Failure modes

| Failure | Cause | Prevention | Detection | Recovery |
|---|---|---|---|---|
| NaN / fractional coordinate | Floating point leaked into core | Lint ban on `Math.sin/cos/sqrt` in core; schema `int()` | Property test invariant; step 0 on load | Object quarantined; the island loads |
| Negative / zero / giant scale | Corrupt save, manual editing | Enum q = 1..12 | Schema | Quarantine; placeholder displayed with q = 4 |
| Impossible orientation | An old version used a different representation | No representation outside `{yaw, tilt}`; migration | Schema | Migration maps to the nearest tilt, writes a report |
| z-fighting (coplanar faces) | Two faces on the same plane | Snap on by default; Creation Health warning; deterministic layer offset at baking (docs/14) | Health scan | Suggest a 1 U offset |
| A floating object got into the save | The validator was skipped | The only write path is a command; the command validates before applying | Full validation on load | `state: orphan`, banner |
| Snap jitter | Flipping between two candidates | Hysteresis (1.5x), deterministic tie rule | Gesture test list | - |
| False BLOCKED | Flood limit, missing `approach` | Treat as "reachable" when the limit is exceeded; the content validator says `approach` cannot be empty | QA bot: place every building on an empty island | - |
| The validator exceeds the frame budget | Giant multi-box object, dense area | Boxes <= 4, neighbor limit, calls only on quantization change | Performance test, frame time counter | Steps 7-10 are deferred during a drag |
| Graph and geometry diverged | Incremental update bug | In developer builds, compare with a full rebuild every N commands | On a difference, diagnostics log + error | The full rebuild result is authoritative |
| Inconsistent socket definition (one-way compatibility) | Content error | Content validator: compatibility table symmetric; every `peg` size has at least one `hole` counterpart | `pnpm content:build` | The build breaks |
| Stale cache (asset version changed) | No `assetVer` in the key | The key includes `assetVer` | - | The cache is flushed on version change |
| A fix moved to an invalid position | The fix was not validated | Every fix goes through its own validation | Property test: after `apply(fix)` the state is confirmable | The fix drops from the list |
| Blueprint published with orphan parts (1.5+) | The client skipped it | The same validator on the server | Cloud Function | Publishing is rejected |

---

## 6. Tests and acceptance criteria

**Unit (Vitest):**
- For each of the 10 states, at least 3 positive, 3 negative and 2 boundary cases (including tolerance 0 U and 1 U).
- All cells of the overlap matrix (docs/16 §3.3 + editor classes); the 196 cells of the compatibility table (including symmetry).
- Q14 table: 0/90/180/270 exact; all 360 entries equal to `round(sin)`.
- Tilt matrices: all 6 x 4 (yaw in 90s) = 24 orientations are distinct and orthonormal.
- Snap: capture/release thresholds per stage; hysteresis; tie rule.
- Support: chain, cycle, `selfSupported` root, orphans after deletion, corner-to-corner contact not counting as a connection.

**Property-based (fast-check):**
- After random sequences of 10,000 commands: no FLOATING/UNSUPPORTED/INTERSECTING/OCCUPIED/OUTSIDE_ISLAND objects in state (except those marked `orphan`).
- Incremental graph = fully rebuilt graph (after every command).
- `validate` is pure: the same input gives the same output on two calls; state does not change.
- Whenever a `fix` is applied, the result is in a confirmable state.
- Save -> load -> save is byte-identical (all transform fields).
- Rotate 4 x 90 = identity; tilt sequences are closed.

**QA bot (G4 gate):** every asset x every supported rotation x every allowed scale extreme: place on an empty island -> VALID; place on top of itself -> expected state; at a parcel edge -> OUTSIDE_ISLAND.

**Performance (min device, plan §7.6):**

| Measurement | Target |
|---|---|
| `validate` median (island, 3,000 objects) | <= 0.3 ms |
| `validate` p99 | <= 1.0 ms |
| Incremental support, 150 parts | < 1 ms |
| Incremental support, 300 parts | < 2 ms |
| Full graph build, 150 parts | < 8 ms |
| Snap computation (16 neighbors, 32 sockets) | <= 0.5 ms |
| Allocations per frame during a drag | 0 (pooled) |

**Acceptance:** the tests above are green; the collision/footprint/socket/graph visualizer works in the debug menu (docs/51); in the age 4-6 playtest, no child gets stuck on "why won't it work" for longer than 10 s (pictogram + fix button are enough).

---

## 7. Dependencies

| Document | Relationship |
|---|---|
| docs/14 | Editor tools, shape parameters, baking, Blueprint format; uses this document's graph and validator |
| docs/16 | Island placement mode UX, catalog |
| docs/17 | Terrain height levels, flatten command, water |
| docs/10 | Building `entry` points, footprints |
| docs/18 | Working plane ray; obstruction fading uses `visualBounds` |
| docs/19 | Gesture thresholds, finger offset, haptic patterns |
| docs/20 | Pathfinding; the `PATH_NARROW` and BLOCKED flood share the walkability grid |
| docs/35 | State colors, pictograms, purple ghost look |
| docs/39 | Quarantine, load validation |
| docs/47 | Full schemas |
| docs/48 | Content validator rules (box count, multiples of 4 U, socket consistency) |
| docs/51 | Collision/socket/graph visualizer |

---

## 8. New constants (proposed)

All are verified with the G3-G5 playtests and performance measurements; none relate to the economy.

| Constant | Value | Where | Note |
|---|---|---|---|
| `TEMAS_TOLERANSI_HIZALI` | 0 U | §3.4.5 | yaw difference is a multiple of 90 |
| `TEMAS_TOLERANSI_SERBEST` | 1 U | §3.4.5 | Q14 rounding margin |
| `TEMAS_ALAN_ORANI` | 10% | §3.8.2 | from the plan |
| `KESISIM_BAG_DERINLIGI` | >= 1 U | §3.8.2 T2 | not in the plan: interpenetration also counts as a connection |
| `DENY_DOKUNMA_PAYI` | 1 U | §3.6 | objects standing flush side by side |
| `R_socket` | 12 dp | §3.10 | from the plan ("12 px" -> interpreted as dp) |
| `R_socket_kolay` | 28 dp | §3.10 | "wide magnet radius" in the plan |
| `SNAP_HISTEREZIS` | 1.5x | §3.10 | |
| `R_kilavuz` / exit | 8 dp / 12 dp | §3.10 | |
| `KILAVUZ_KOMSU_SINIRI` | 16 | §3.10 | |
| `SOKET_UST_SINIRI` | 32 / part | §3.7 | |
| `KENAR_UST_SINIRI` | 16 / part | §3.8.1 | |
| `KUTU_UST_SINIRI` | 4 / asset | §3.1 | from the plan |
| `NUDGE_ARAMA` | radius 3 cells, <= 120 candidates | §3.5 | |
| `ERISIM_TASMA_SINIRI` | 256 cells | §3.4.2 | |
| `TASIMA_ZINCIRI_DERINLIGI` | 4 | §3.8.4 | |
| `EGIK_YUZEY_GOMME` | 2 U | §3.10 | |
| `EDITOR_BILGI_KESISIM` | r >= 0.5 | §3.6 | information only |
| `TUREV_ONBELLEK` | 512 entries | §3.1 | |
| `ORPHAN_DUZELTME_DURMA` | 80 ms | §3.4.3 | heavy steps run when the finger pauses |
| Socket types | 14 types | §3.7.2 | the plan had 3 examples |
| `overlapClass` | 6 classes (summary table); enum in one place in docs/47: the 9 island classes of docs/16 + `structure`, `ghost` | §3.6 | the plan had 3 examples; closed at G0: enum in docs/47, matrix in `overlap-matrix.json` |
| `tilt` encoding | 0..5 | §3.11 | instead of pitch/roll |
| Reason codes | `BUDGET_90`, `PATH_NARROW`, `LIGHT_BUDGET`, `DUPLICATE_IN_PLACE`, `SOFT_OVERLAP`, `HARD_OVERLAP`, `OVER_LIMIT`, `IN_TERRAIN`, `CELL_TAKEN`, `MILESTONE_AREA`, `NPC_ENTRY`, `DISCOVERY_MARK`, `SHORE`, `ENTRY_COVERED`, `POINT_COVERED`, `REGION_SEALED`, `OUT_OF_PARCEL`, `OUT_OF_BOX`, `NO_CONTACT`, `WRONG_SURFACE`, `GROUND_UNEVEN`, `NO_PATH_TO_GROUND` | §3.6 | |
