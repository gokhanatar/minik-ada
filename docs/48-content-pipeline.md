# 48 — Content Pipeline

> Scope: 1.0 = geometry kit (`packages/geo`), recipe format, the 6 steps of the `pnpm content:build` pipeline, automatic derivation (collision, footprint, sockets, LOD, thumbnails, icons), validator, manifest, Geo Studio; all packs ship inside the app. 1.1–1.2 = new packs via store updates; the pipeline does not change. Online (1.5+) = the same manifest and packs are downloaded as deltas from a CDN (`RemoteContentService`). 2.0 = biome packs, external recipe validation for community designer packs.

## 1. Purpose and principles

1. **New object = 1 definition file + 1 recipe; no code** (plan §8).
2. **Everything in the world is geometry (decision K13):** models, clothing, LODs and icons are generated from code. No ready-made kits, stock assets or hand-drawn icons.
3. **Deterministic:** same recipe + same parameters + same kit version -> byte-identical output. Builds are machine-independent.
4. **Derive, don't hand-write:** collision, footprint, sockets, LOD, thumbnails and Detail Points are derived automatically from the recipe; manual overrides are possible but are the exception and require a rationale.
5. **Content that fails the validator cannot enter a pack.** No warnings; it either errors or passes.
6. **A single material family:** palette atlas + color channels. No per-object textures.
7. **Human sign-off only for looks:** everything numeric is automatic; the question "is this pretty" is put to a human via the contact sheet.

## 2. Decisions

| Decision | Counterpart in the pipeline |
|---|---|
| K13 | `packages/geo`; recipes in `assets/src/*.geo.ts` |
| K19 | object icon = render of the model; action icon = `tools/icon-forge` shape recipe; forbidden-character scan (V-I01) |
| K8 | derived spatial data in the kit output (collision, sockets, footprint) is rounded to integer `U` units |
| K6 | baking uses the same kit's merge and interior-face culling functions (at runtime) |
| K20 | the basic part family is `free: true`; the validator prevents recipes/costs in this family (V-E01) |
| K15 | duration fields are forbidden in definitions (V-S07) |
| K17, K18 | every definition's `nameKey` must exist in `locales/tr` (V-L01); it must be unnecessary in the textless build |
| Plan §4.9 | ID permanence, `deprecated`, `remapTo`, legacy mesh (§3.10) |
| Plan §8 | pipeline steps, triangle budgets, MVP content target |

## 3. Rules and flows

### 3.1 Pipeline overview

```
content/defs/**/<id>.json  --+
assets/src/<recipe>.geo.ts --+--> [1 GENERATE] --> [2 DERIVE] --> [3 COMPRESS] --> [4 THUMBNAIL/ICON]
locales/*/content.json -----+                                                        |
                                                  [6 PACKAGE] <-- [5 VALIDATE] <-----+
                                                       |
                                  dist/content/<pack>/{defs.mpk, meshes.bin, atlas_*.ktx2, thumbs_*.ktx2}
                                  dist/content/manifest.json
```

| Step | Input | Output | Incremental cache key |
|---|---|---|---|
| 1 Generate | recipe + parameter set + kit version | LOD0, LOD1, impostor, shadow proxy (raw buffers) | hash(recipe source, parameters, kit version) |
| 2 Derive | LOD0 + recipe marks | `spatial` proposal: footprint, collision, visual bounds, height, sockets, `cost` | step 1 hash |
| 3 Compress | buffers | meshopt-compressed binary pack; palette and thumbnail atlases as KTX2 | buffer hash |
| 4 Thumbnail / icon | LOD0 + fixed scene | 256 px thumbnail, atlas; action icons as SVG + atlas | step 1 hash + scene version |
| 5 Validate | definitions + derived data + language packs | error report (must be empty) | — (always runs) |
| 6 Package | everything that is valid | pack files + `manifest.json` | — |

`pnpm content:build` runs all steps; `pnpm content:build --only <id>` builds a single object (Geo Studio calls this); `pnpm content:check` runs step 5 only. Target: cold full build <= `CONTENT_BUILD_COLD_MIN`, incremental single object <= `CONTENT_BUILD_INCR_S`.

### 3.2 Geometry kit API draft (`packages/geo`)

Pure TypeScript, deterministic, dependency-free. All angle and measurement inputs may be floating point inside the kit; **spatial metadata leaving the kit** is rounded to integer `U`. Unit: 1.0 = 1 m = 16 U.

Core types:

```ts
interface Mesh { positions: Float32Array; normals: Float32Array; uvs: Float32Array; indices: Uint32Array;
                 groups: MeshGroup[]; marks: Mark[]; }
interface MeshGroup { start: number; count: number; channel: 0 | 1 | 2 | 3; rigid?: string; moving?: boolean; }
                 // channel 0 = fixed palette color, 1..3 = player-paintable channel
interface Mark { kind: "socket" | "interaction" | "surface" | "door" | "collision" | "light" | "anchor";
                 id: string; pos: Vec3; normal?: Vec3; yaw?: number; data?: Record<string, number | string>; }
interface Profile { points: Vec2[]; closed: boolean; }              // 2D curve (input to lathe/sweep/extrude)
interface Path { points: Vec3[]; frames?: "auto" | "fixedUp"; }     // 3D path
interface BuildCtx { detail: 0 | 1 | 2;     // 0 = LOD0 (full), 1 = LOD1, 2 = impostor/shadow proxy
                     params: Record<string, number>; seed: number; bevel: number; palette: PaletteRef; }
```

Primitive shapes:

| Function | Signature (draft) | Note |
|---|---|---|
| `roundedBox` | `(size: Vec3, radius: number, opts?) -> Mesh` | bevel on every edge; `radius >= BEVEL_MIN` required |
| `capsule` | `(radius, height, opts?) -> Mesh` | limbs, poles |
| `cylinder` | `(rTop, rBottom, height, opts?) -> Mesh` | includes cones and frustums; beveled edges |
| `sphere` | `(radius, opts?) -> Mesh` | |
| `superellipsoid` | `(radii: Vec3, e1, e2, opts?) -> Mesh` | heads, "chubby" bodies |
| `wedge` | `(size: Vec3, slope, opts?) -> Mesh` | wedges, roof pieces |
| `arch` | `(span, rise, thickness, depth, opts?) -> Mesh` | arches |
| `torus` | `(R, r, arcDeg?, opts?) -> Mesh` | rings, handles |
| `plate` | `(outline: Profile, thickness, opts?) -> Mesh` | panels, rugs, leaves |

Generative operations:

| Function | Signature (draft) | Note |
|---|---|---|
| `lathe` | `(profile: Profile, opts: { segments?, arcDeg?, capStart?, capEnd? }) -> Mesh` | the profile revolves around the y axis; vases, lantern bodies, mushrooms |
| `sweep` | `(section: Profile, path: Path, opts: { scaleAlong?: Curve, twistDeg?, caps? }) -> Mesh` | fence wire, handles, bag straps, pipes |
| `extrude` | `(outline: Profile, depth, opts: { bevel?, taper? }) -> Mesh` | signs, cross-section parts; no letter-like shapes (K19) |
| `offsetShell` | `(base: Surface, thickness, region: RegionMask, cut: CutCurves) -> Mesh` | clothing shell; offset outward from the body proxy surface; trimmed with collar/sleeve/hem curves |
| `bevel` | `(mesh, radius, opts: { segments? }) -> Mesh` | built into primitives; applied to edges that remain sharp in compounds |
| `clip` | `(mesh, plane | volume) -> Mesh` | clipping instead of booleans (e.g. clipping hair against the inner surface of a hat) |
| `compose` | `(...parts: Placed[]) -> Mesh` | merge; no booleans, parts overlap, interior-face culling is a separate step |
| `cullInterior` | `(mesh) -> Mesh` | culls fully enclosed faces (also used in baking) |
| `array` / `radial` / `alongPath` | `(mesh, n, step | path) -> Mesh` | fence posts, steps, wheels |
| `mirror` | `(mesh, axis) -> Mesh` | |
| `deform.bend` / `taper` / `twist` | `(mesh, amount, axis) -> Mesh` | counterparts of shape handles |
| `asym` | `(mesh, amount, seed) -> Mesh` | slight asymmetry (clay-toy feel); capped amplitude, seeded |

Painting and marking:

| Function | Signature (draft) | Note |
|---|---|---|
| `paint` | `(mesh, colorRef: PaletteRef | ChannelRef) -> Mesh` | maps UVs to a cell in the palette atlas; channels 1–3 are tinted at runtime |
| `pattern` | `(mesh, slot) -> Mesh` | pattern UV set (second UV for parametric patterns) |
| `markSocket` | `(mesh, id, type, pos, normal) -> Mesh` | manual mark; suppresses/complements automatic inference |
| `markInteraction` | `(mesh, id, kind, pos, yaw, animKey) -> Mesh` | sit/use point |
| `markSurface` | `(mesh, aabb) -> Mesh` | surface that objects can be placed on |
| `markDoor` / `markLight` / `markAnchor` | — | building door, light source, character attachment frame |
| `markCollision` | `(mesh, boxes[]) -> Mesh` | overrides automatic collision |
| `movingGroup` | `(mesh, id, pivot, axis) -> Mesh` | moving sub-part kept separate for Animate |

Helpers: `profile.line/arc/bezier/round`, `path.line/arc/spline`, `curve.ease`, `weld`, `recomputeNormals(smoothDeg)`, `triCount`, `bounds`, `hash`.

Kit rules:

| Rule | Description |
|---|---|
| Determinism | `Math.random`, clocks and environment queries are forbidden; randomness comes only from `ctx.seed` |
| Pivot | every recipe's output is at the base center (y = 0 base, x/z centered); the kit enforces this with `normalizePivot` |
| Scale | 1 cell = 1 m; objects follow the 15% "chubby" proportion table (docs/35) |
| No booleans | composition + clipping + interior-face culling instead of CSG (robustness and speed) |
| Bevel mandatory | primitives cannot be generated without a bevel; `radius < BEVEL_MIN` is an error |
| Detail | each primitive picks its own segment count based on `ctx.detail`; recipes **do not write** segment counts |
| Winding and normals | counter-clockwise winding, outward normals; the kit verifies every output |
| Independence | the kit knows nothing about Babylon types; output is flat buffers. At runtime, baking, shape handles and character dressing use the same kit |

Character extensions (details in docs/12): `bodyProxy(measures) -> Surface + Skeleton + AnchorFrames`, `offsetShell` (above), `transferWeights(shell, proxy)`, `fitToAnchors(part, frames, contact)`, `compressUnder(hair, hatInner)`.

### 3.3 Recipe file format

File: `assets/src/<recipeId>.geo.ts`. The recipe ID is either the same as the definition ID or a family name (`deco.garden.bench` -> variants `_01.._12` use the same recipe with different `params`).

```ts
// assets/src/deco.garden.bench.geo.ts  (draft)
export default defineRecipe({
  id: "deco.garden.bench",
  kitVer: 1,
  sizeClass: "small",                    // triangle budget class
  material: "wood",
  params: {                              // each parameter: integer-stepped range
    lengthU:  { min: 24, max: 64, step: 8, default: 32 },   // U
    legs:     { min: 2,  max: 3,  step: 1, default: 2 },
    backrest: { min: 0,  max: 1,  step: 1, default: 1 },
    round:    { min: 1,  max: 4,  step: 1, default: 2 }
  },
  channels: [ { name: "body", default: "wood_mid" }, { name: "accent", default: "cream" } ],
  handles: ["lengthU"],                   // parameters exposed to the player as shape handles
  build(g, p, ctx) {
    const seat = g.paint(g.roundedBox([p.lengthU / 16, 0.12, 0.7], p.round / 16), ctx.ch(1));
    const legs = g.array(g.paint(g.capsule(0.06, 0.4), ctx.ch(2)), p.legs, /* ... */);
    const back = p.backrest ? g.paint(g.roundedBox([p.lengthU / 16, 0.5, 0.1], p.round / 16), ctx.ch(1)) : null;
    let m = g.compose(seat.at([0, 0.4, 0]), legs, back?.at([0, 0.75, 0.3]));
    m = g.markInteraction(m, "seat_l", "sit", [-0.5, 0.5, 0], 180, "sit_bench");
    m = g.markInteraction(m, "seat_r", "sit", [ 0.5, 0.5, 0], 180, "sit_bench");
    return m;
  },
  overrides: { /* optional: collision, footprint, sockets; each requires a "reason" */ }
});
```

Format rules:

| Field | Required | Rule |
|---|---|---|
| `id` | yes | same as the file name; the definition's `geo.recipe` points to it |
| `kitVer` | yes | major version of the kit; if the kit has a breaking change, old recipes are built with the old kit behavior or migrated |
| `sizeClass` | yes | `small` <= 300, `medium` <= 800, `large` <= 2,000, `building` <= 6,000 triangles (LOD0) |
| `params` | no | all integer-stepped; `default` within the range and on a step |
| `channels` | yes | 0..3 paintable channels; must equal `colorChannels` in the definition |
| `handles` | no | a subset of `params`; one-to-one with `handles[]` in the definition |
| `build` | yes | pure; must return a valid mesh for every value of `ctx.detail` |
| `overrides` | no | every override carries a `reason` text; it is reported |
| `lod` | no | `{ lod1Ratio?, imposter?: "auto" \| "none" }` |
| `anim` | no | ambient animation parameters (sway amplitude, vertex weight) |

Forbidden in recipes: file reads, network, global state, content ID strings (references to other definitions are made in the definition JSON), user-facing text.

Building recipes take `stage` (level) and `spec` parameters; the silhouette must be **different** for every `stage` (V-B03 measures silhouette difference).

### 3.4 Automatic collision / footprint / socket inference (step 2)

Input: LOD0 mesh + marks. Output in integer `U`. If `spatial` has been hand-written in the definition JSON, the compiler produces a **diff report**; if the difference is above the threshold and there is no `overrides.reason`, it is an error (V-P02).

Visual bounds and height:

| Output | Method |
|---|---|
| `visualBounds` | AABB of the vertices; min rounded down, max rounded up to `U`; ambient animation amplitude is added |
| `height` | `visualBounds.size.y` |

Collision (1–4 boxes):

| Step | Work |
|---|---|
| 1 | The mesh is voxelized at 2 U resolution (filled/empty) |
| 2 | A single AABB is tried; if the "emptiness ratio" (empty voxels within the box volume) is <= `COLL_EMPTY_MAX`, done |
| 3 | Otherwise it is split along the axis plane that yields the largest gap; step 2 for each piece; at most 4 boxes |
| 4 | If the ratio still does not hold with 4 boxes: the best 4 boxes are taken and the report notes "coarse collision" (not an error) |
| 5 | Collision boxes are inset by `COLL_INSET_U` from the visual bounds (so bevels and chubby edges do not feel like they "collide" on contact) |
| 6 | For definitions with `rotation.step < 90`, the box is stored as an OBB (rotates with yaw); for 90-step ones, an AABB |
| 7 | For `overlapClass: "flat"` (rugs, paths), the height is fixed at 1 U |

Footprint:

| Step | Work |
|---|---|
| 1 | The xz projection of the collision boxes is taken |
| 2 | It is fitted to the 16 U cell grid; a cell is filled if >= `FOOTPRINT_CELL_FILL` of it is covered |
| 3 | `w`, `d` = bounding rectangle of the filled cells; if the rectangle is not completely filled, a `mask` is written (L-shaped building) |
| 4 | If no cell is filled (very small object), `w = d = 1`, and it is an error unless `placementRule` is "free" or "surface" |
| 5 | The pivot is aligned to the cell center (odd size) or the cell edge (even size); the compiler validates the pivot accordingly |

Sockets:

| Source | Method |
|---|---|
| Flat face socket (`flat`) | coplanar face clusters whose normal is within +/- 1 degree of an axis and whose area is >= `SOCKET_FACE_MIN_U2` are found; one socket at the center of each cluster. If the face is larger than `2x` cells, grid sockets at 16 U intervals (at most `SOCKETS_MAX`) |
| Edge socket (`edge`) | midpoints of long edges on panel/plate-class primitives |
| Post/hole (`post`/`hole`) | ends of `capsule`/`cylinder`; the recipe assigns the gender with `markSocket` |
| Hinge, rail, hanger | manual `markSocket` only |
| Filter | sockets enclosed by other geometry (unreachable) are dropped; those within `SOCKET_MERGE_U` of each other are merged |
| Scale | on `FREE` parts, socket positions are recomputed with scale at runtime (docs/47 §3.6); grid sockets are regenerated after scaling |

Other derived values: `cost` (Detail Points) = `ceil((triLOD0 / COST_TRI_UNIT) + drawWeight)`; moving groups and lights add extra weight; `surfaces` = upward-facing flat faces with an area >= a quarter of a cell (only for `sizeClass` medium and above); `sizeClass` validation.

### 3.5 LOD generation

LODs are not modeled separately; the same recipe runs again with `ctx.detail` (plan §8).

| Level | `detail` | How | Target | Use |
|---|---|---|---|---|
| LOD0 | 0 | full segment count, full bevel (2–3 segments) | class budget | nearby chunks |
| LOD1 | 1 | half the segment count, single-segment bevel, sub-parts below `LOD_DROP_U` (buttons, handles) are not generated | <= 35% of LOD0 | mid distance; chunk merged mesh |
| Proxy | 2 | rounded coarse volume from the collision boxes, single-channel average color | <= 24 triangles | shadow proxy; input for distant-chunk baking |
| Impostor | — | only buildings and `large`: an 8-direction small-texture billboard, packed into the atlas | 2 triangles | overview |

Rules: the LOD1 silhouette may deviate from LOD0 by at most `LOD_SILHOUETTE_DIFF_PCT` of screen area (measured as a 256 px render difference, V-G06). LOD switching is based on screen coverage, not distance (docs/37). For player creations, LOD1 is assembled during baking from the parts' LOD1s; no separate simplification algorithm is run. A part whose shape-handle value changes is regenerated at runtime with the same recipe (worker), and the result is cached by `özet(reçete, parametre)` (hash(recipe, parameters)).

### 3.6 Thumbnail and icon generation (step 4)

Object thumbnails (`tools/thumb-baker`):

| Topic | Rule |
|---|---|
| Scene | headless render (Babylon, headless Chromium); a single fixed sun + hemispheric ambient; the game's daytime LUT; no ground, only a soft contact-shadow blob |
| Camera | yaw 45, pitch 35, FOV 25 (same feel as the game camera); fit to the object's bounding sphere + 8% margin |
| Output | 256 px square, transparent background, premultiplied alpha; packed into 1024 px atlases (16 cells), KTX2 |
| Small sizes | 64 px and 128 px atlases are downsampled from 256; legibility report at 24/32/48 px |
| Color variant | thumbnails are generated **channel-masked** (channels 1–3 as separate mask layers); the tint is applied at runtime. No separate image per color |
| Parameter variant | with the shape handle at its default value; for instances the player has changed, a runtime thumbnail (same camera rule, 128 px, LRU cache) |
| Player creation | 256 px at runtime when finished; the in-Blueprint thumbnail is 64x64 palette-indexed (docs/47) |
| Building | a separate thumbnail for every level and specialization; used in the upgrade preview |
| Character part | on a neutral mannequin, with a fixed framing per slot type (head, torso, feet, full body) |
| Materials and currencies | they have recipes; their icons are model renders too (K19) |

Action and status icons (`tools/icon-forge`):

| Topic | Rule |
|---|---|
| Source | `assets/icons/<iconKey>.icon.ts`: a composition of 12 basic shapes (48-unit grid, a single corner-radius family, two-tone fill + light edge highlight, fixed stroke width) |
| Output | SVG (for the UI) + 24/32/48/64 px raster atlas (for quality gates) + animation definition (animating the action on tap; looping for status pictograms) |
| Dictionary | every `iconKey` maps to a single concept in the icon dictionary (`docs/35` §3.14); the compiler checks the match against the dictionary (V-I03) |
| Forbidden | letters, digits, emoji, Unicode symbols, importing external SVGs |

Contact sheet (human sign-off): for every new/changed object, a single PNG with 8 angles x (LOD0, LOD1) + 3 color variants + a character silhouette next to it (scale reference); for character parts, 8 angles x 4 poses (plan §3.5.1). Written under `dist/contact-sheets/` and attached to the merge request. The hash of an approved sheet goes into `content/approved.json`; an unapproved hash is an error on a release candidate (V-G09).

### 3.7 Validator rule list (step 5)

Each rule: ID, condition, fix hint. All are error level. Report format: `rule | definition ID | field path | found | expected`.

**Schema and IDs (S)**

| Rule | Condition |
|---|---|
| V-S01 | every definition passes its own Zod schema (docs/47) |
| V-S02 | the `id` format matches the regular expression; file name = `id` |
| V-S03 | `id` is unique across all packs; it has **not been reused** from the archive of previously published and removed IDs (`content/id-ledger.json`) |
| V-S04 | a published ID cannot be deleted from the ledger (only `deprecated`) |
| V-S05 | `ver` has not decreased relative to the ledger; it is an error if the content changed but `ver` did not increase (hash comparison) |
| V-S06 | `tags` are lowercase ASCII, 1..16 of them, registered in the tag dictionary |
| V-S07 | no definition has a `timer`, `cooldown`, `finishAt`, `readyAt` or `duration` field (in the sense of a gameplay wait) |
| V-S08 | no unknown fields (`strict` on the content side; the opposite of `passthrough` in player state) |

**Referential integrity (R)**

| Rule | Condition |
|---|---|
| V-R01 | every reference (`recipe`, `unlock`, `unlocks`, `inputs`, `output`, `entries`, `grants`, `questChain`, `resident`, `story`, `behaviors`, `skins`) points to an existing definition |
| V-R02 | the `remapTo` chain is acyclic, <= 4 steps, and ends at a live definition |
| V-R03 | a `deprecated` definition has a `remapTo` or `legacyMesh` field |
| V-R04 | no live definition references a `deprecated` definition (recipe output, reward, collection entry) |
| V-R05 | the `geo.recipe` file exists; `params` are within the recipe's range and step |
| V-R06 | the unlock graph is reachable: every definition can be unlocked from the starting state by some command sequence (no circular locks) |
| V-R07 | every recipe output is made from materials obtainable by at least one path |

**Spatial and placement (P)**

| Rule | Condition |
|---|---|
| V-P01 | required `spatial` fields are filled; all values are integers |
| V-P02 | the difference between hand-written and derived `spatial` is within the threshold, or there is an `overrides.reason` |
| V-P03 | 1..4 collision boxes; each inside `visualBounds`; volume > 0 |
| V-P04 | pivot at the base center: `visualBounds.min.y = 0`, x/z centering matches footprint parity |
| V-P05 | `scaleClass` rules: no interaction points except on `FIXED`; `LIMITED` only in the plant/rock/small decor categories; `FREE` only for the primitive family |
| V-P06 | a definition with an interaction point is `FIXED` |
| V-P07 | `rotation.axes = "yaw+tilt"` only on primitive parts |
| V-P08 | socket consistency: `normal` is a unit axis; position on the collision surface (+/- 1 U); no duplicate `id`; type in the dictionary |
| V-P09 | interaction point is reachable: a 1-cell empty approach area is defined in front of it, and the point is not inside a collision box |
| V-P10 | `door` is mandatory for buildings; the door is on the footprint edge and faces outward |
| V-P11 | `placementRule` matches `layer` (ground cover 0, rug 1, object 2, hanging 3) |
| V-P12 | `selfSupported` only on definitions tagged "magic support" |
| V-P13 | `overlapClass` is defined in the overlap matrix |
| V-P14 | footprint <= 8x8 cells (single parcel); buildings <= 6x6 |
| V-P15 | for `linear` decor, the corner, end, T and cross junction pieces can be generated by the recipe |

**Geometry and style (G)**

| Rule | Condition |
|---|---|
| V-G01 | triangle budget: class cap (LOD0); LOD1 <= 35% |
| V-G02 | all colors from the palette atlas; no UVs outside the palette |
| V-G03 | smallest bevel radius >= `BEVEL_MIN` |
| V-G04 | proportion table: door 1.6 m, seat height, table height and step height within range (docs/35) |
| V-G05 | mesh soundness: no degenerate triangles, no NaN, normal length 1, consistent winding, open edges only in the `plate` class |
| V-G06 | LOD1 silhouette deviation <= threshold |
| V-G07 | determinism: two builds with the same input are byte-identical |
| V-G08 | z-fighting risk: no coplanar overlapping faces within the same recipe |
| V-G09 | contact sheet approved (on a release candidate) |
| V-G10 | number of paintable channels = `colorChannels` in the definition; each channel's surface area >= 5% (no invisible channels) |
| V-G11 | number of moving groups <= 2 (on ready-made objects); pivot and axis defined |
| V-G12 | interactive definitions use a palette row one step more saturated (readability rule, plan §6) |

**Buildings and upgrades (B)**

| Rule | Condition |
|---|---|
| V-B01 | every `BuildingLevel.unlocks` is filled and contains at least one `action` or `tool`/`family`/`feature` ("numbers-only" upgrades are forbidden) |
| V-B02 | number of levels is 5 (1.0); `level` fields are consecutive 1..n |
| V-B03 | consecutive levels have different silhouettes: 4-direction silhouette difference >= `SILHOUETTE_MIN_DIFF_PCT` |
| V-B04 | specialization has exactly 2 options, only at L4; both have different recipe sets and looks |
| V-B05 | the cost curve is within +/- 10% of the formula `base x 1,6^(L-1)` (deviations are in a justified exception list) |
| V-B06 | the footprint does not shrink with level |
| V-B07 | every building has at least one interaction point and one function (`role`); no purely decorative buildings |

**Economy (E)**

| Rule | Condition |
|---|---|
| V-E01 | a `free: true` definition has no `recipe` and no cost; `free` only in the basic family list |
| V-E02 | every placeable definition that is not `free` has a recipe |
| V-E03 | no recipe/reward/shop entry converts Pearls -> Coins |
| V-E04 | Pearl costs only on definitions of cosmetic origin |
| V-E05 | no currencies in `Purchase.grants` (1.0: no consumable products); `type = non_consumable` |
| V-E06 | sell rate < buy rate (no infinite loop at the Market); no recipe chain produces net Coins (arbitrage scan) |
| V-E07 | no paid pack contains an editor tool, parcel, core building or basic part family (abilities are not sold) |
| V-E08 | recipe inputs are 1..4 types; quantities do not exceed the Storehouse L1 cap (first recipes) and never exceed the highest Storehouse cap |
| V-E09 | achievement/goal counters are below `OBJECTIVE_MAX_COUNT` |

**Quests, conditions, events (Q)**

| Rule | Condition |
|---|---|
| V-Q01 | condition/goal `type` values are in the dictionary; depth and child count are within limits |
| V-Q02 | no condition tied to real time (outside `Event.window`); no construct expressing "consecutive days" |
| V-Q03 | every quest's `picture` field is filled and its goal can be conveyed with a picture (textless play) |
| V-Q04 | quest rewards and the unlock chain create no dead ends (a quest does not require its own reward as a prerequisite) |
| V-Q05 | event windows follow the calendar's overlap rules; every event item can return via `memoryShop` |
| V-Q06 | pet friendship paths contain no randomness; steps are cumulative counters |

**Character (C)**

| Rule | Condition |
|---|---|
| V-C01 | `slot`, `layer`, `covers` and `needs` are consistent: parts in the same slot have layers of the same class |
| V-C02 | `rigVersion` is compatible with the current skeleton |
| V-C03 | frames used by `fit.kind = anchor` parts are defined on the body proxy |
| V-C04 | the fit test has passed for this part (full test nightly; a fast subset during builds): no interpenetration, gap <= 2 sub-units |
| V-C05 | `hidesSlots` and `compressSlots` do not form cycles |

**Localization and icons (L, I)**

| Rule | Condition |
|---|---|
| V-L01 | every `nameKey`/`descKey` exists in `locales/tr/content.json`; no extra (orphan) keys |
| V-L02 | placeholder and ICU syntax consistent across all packs; maximum length not exceeded |
| V-L03 | the translator note (`context`) is filled on every key |
| V-I01 | no characters from emoji/symbol Unicode ranges in definition, recipe, language pack or icon sources |
| V-I02 | a thumbnail was generated for every definition; no empty/single-color/cropped thumbnails (alpha coverage ratio within range) |
| V-I03 | every `iconKey` is in the icon dictionary; one concept maps to one icon, one icon maps to one concept |
| V-I04 | icon pair similarity scores are below the threshold (distinguishability matrix); the silhouette test passes |

**Manifest and packs (M)**

| Rule | Condition |
|---|---|
| V-M01 | the hash of every pack file is in the manifest; the manifest schema is valid |
| V-M02 | the pack dependency graph is acyclic; `core` depends on no pack |
| V-M03 | pack size within budget; total in-app content <= `CONTENT_TOTAL_MAX_MB` |
| V-M04 | `contentVersion` has increased relative to the previous release according to semver rules |
| V-M05 | MVP content target counters (informational report; a threshold on release candidates) |

### 3.8 Naming and directories

| Thing | Rule | Example |
|---|---|---|
| Definition ID | `domain.category.name_nn`, lowercase ASCII (docs/47 §3.2) | `deco.garden.bench_01` |
| Definition file | `content/defs/<type>/<id>.json` | `content/defs/decos/deco.garden.bench_01.json` |
| Recipe file | `assets/src/<recipeId>.geo.ts` (family name, no number) | `assets/src/deco.garden.bench.geo.ts` |
| Action icon | `assets/icons/<iconKey>.icon.ts`; `iconKey` = `act_<action>` / `st_<state>` | `act_rotate`, `st_unsupported` |
| Localization key | `item.<id>.name`, `item.<id>.desc`; buildings `bld.<...>.name`; general rule `domain.screen.element` | `item.deco.garden.bench_01.name` |
| Animation key | `<action>_<context>` | `sit_bench`, `craft` |
| Tag | lowercase ASCII, singular English noun; in the tag dictionary along with its synonyms | `bench`, `seat`, `sea_view` |
| Pack | `core`, `evt_<name>`, `iap_<name>`, `thm_<name>` | `evt_spring` |
| Compiled mesh key | `<id>@<ver>#<lod>` | `deco.garden.bench_01@2#0` |
| Number | `_nn` two digits; variants consecutive; gaps allowed, numbers never reused | `_01`, `_02` |
| Version | content semver (`contentVersion`); integer `ver` per definition | `1.0.0`, `ver: 2` |

Directory summary:

```
content/defs/{items,decos,buildings,cparts,recipes,resources,currencies,research,quests,events,pets,npcs,collections,themes,purchases,behaviors,patterns,emblems,cards,discoveries,achievements,examples}/
content/rules/overlap-matrix.json (docs/15, docs/16)
content/tables/{tag-dictionary.json, socket-types.json, palette.json, proportions.json, limits.json}
content/id-ledger.json          all published IDs + ver + first/last release (append-only)
content/approved.json           approved contact sheet hashes
assets/src/                     recipes, character (body proxy, cuts), animation pose data
assets/icons/                   action/status icon recipes
```

### 3.9 Manifest and packs

Pack = a set of definitions + meshes + atlases loaded together. In 1.0 all packs are inside the app; the format is CDN-ready.

```json
{
  "manifestVer": 1,
  "contentVersion": "1.0.0",
  "minAppBuild": 100,
  "builtAt": "2026-01-15",
  "kitVer": 1,
  "packs": [
    { "id": "core", "ver": "1.0.0", "requires": [], "bundled": true, "load": "boot",
      "files": [
        { "path": "core/defs.mpk",        "bytes": 412330, "hash": "b3:5d1f0c9a2e7744b1", "kind": "defs" },
        { "path": "core/meshes_a.bin",    "bytes": 2841120, "hash": "b3:91ab3f20c7d1e055", "kind": "mesh" },
        { "path": "core/atlas_palette.ktx2", "bytes": 43690, "hash": "b3:02c4e6a8b0d2f416", "kind": "atlas" },
        { "path": "core/thumbs_00.ktx2",  "bytes": 699050, "hash": "b3:7e6d5c4b3a291807", "kind": "thumb" }
      ] },
    { "id": "evt_spring", "ver": "1.0.0", "requires": ["core"], "bundled": true, "load": "lazy",
      "window": { "startMonth": 3, "startDay": 20, "days": 28 },
      "files": [ { "path": "evt_spring/defs.mpk", "bytes": 18022, "hash": "b3:aa10bb20cc30dd40", "kind": "defs" } ] }
  ],
  "index": { "deco.garden.bench_01": { "pack": "core", "mesh": "core/meshes_a.bin", "off": 120448, "len": 3312, "thumb": [0, 17] } },
  "remap": { "deco.garden.bench_00": { "to": "deco.garden.bench_01", "transform": { "yawAdd": 0 } } },
  "legacy": ["deco.old.crate_01"],
  "hash": "b3:hash-of-the-manifest-itself"
}
```

| Field | Rule |
|---|---|
| `hash` | first 8 bytes of BLAKE3 in hex, prefixed with `b3:`; file names carry no hash, integrity is checked from the manifest |
| `load` | `boot` (at launch), `lazy` (on first need), `event` (when the window opens) |
| `index` | definition ID -> pack, mesh offset, thumbnail atlas cell; lazy loading uses this |
| `minAppBuild` | a pack is not loaded if it requires a newer app (a gentle update gate in 1.5) |
| `remap` / `legacy` | §3.10 |
| Load error | a file whose hash does not match is not loaded; the affected objects are drawn with a placeholder and logged to diagnostics; the game continues |
| Mesh pack | LOD0 + LOD1 + proxy per definition; meshopt; offset table for lazy reads |
| Memory | mesh and thumbnail atlases are evicted via LRU (docs/38); definitions (`defs.mpk`) are always in memory |
| Delta (1.5) | the client compares the local manifest with the remote manifest and downloads only files whose hash changed; the old pack is used until the download finishes |

### 3.10 Versioning, remap and backward compatibility

| Change | What to do | `ver` | `contentVersion` |
|---|---|---|---|
| New definition | add; write to the ledger | 1 | minor |
| Visual fix (same silhouette) | change the recipe | +1 | patch |
| Socket/collision/footprint change | `ver` +1; a `compat` note on the definition (old socket ID -> new) | +1 | minor |
| Shape handle range narrowed | old values are clamped to the nearest allowed value (on load) | +1 | minor |
| Removing a definition | **never deleted**: `deprecated: true` + `remapTo` (replacement + transform) or `legacyMesh: true` | +1 | minor |
| Changing an ID | forbidden; new ID + old one `deprecated` + `remapTo` | — | minor |
| Breaking schema change | content schema version + `minAppBuild` | — | major |

Loader resolution order (plan §4.9): same ID and compatible `ver` -> `compat` mapping -> `remapTo` (transform applied; no notice to the player, the look is close) -> **legacy mesh** (look preserved, not in the catalog, "legacy part" label) -> grey placeholder + "legacy part" label (only if the pack file is missing/corrupt). There is no silent deletion. Legacy meshes are kept in the `legacy` pack and are never removed from it.

### 3.11 Adding a new object — step by step

Example: a new garden bench variant.

| # | Step | Command / location | Output |
|---|---|---|---|
| 1 | Pick an ID; verify it is free in the ledger | `pnpm content:new deco garden bench` | `deco.garden.bench_02` skeleton files |
| 2 | Does a recipe exist? If so, only provide a parameter set; if not, write `assets/src/deco.garden.bench.geo.ts` | Live preview in Geo Studio | recipe |
| 3 | Tune the parameters in Geo Studio; check scale against the character silhouette next to it; assign color channels | `pnpm geo:studio` | parameter set |
| 4 | Review the derived data (collision, footprint and socket overlays are visible in Geo Studio); add `markInteraction`, `markSurface` if needed | Geo Studio | marks |
| 5 | Fill in the definition JSON: `category`, `tags`, `recipe`, `cpValue`, `unlock`, `origin`, `material`, `theme` | `content/defs/decos/deco.garden.bench_02.json` | definition |
| 6 | Add the recipe (decor spends material for every copy) | `content/defs/recipes/rcp.deco.bench_02.json` | recipe |
| 7 | Add the localization key + translator note | `locales/tr/content.json` | name |
| 8 | If needed, add to a collection page and to the tag dictionary | `content/defs/collections/...`, `content/tables/tag-dictionary.json` | — |
| 9 | Build and validate | `pnpm content:build --only deco.garden.bench_02` | 0 errors; thumbnail; contact sheet |
| 10 | Approve the contact sheet | `pnpm content:approve deco.garden.bench_02` | `approved.json` is updated |
| 11 | Try it in game: debug menu -> "give resources/recipe" -> place; turn on the collision/footprint/socket visualizers (docs/51) | browser preview | screenshot |
| 12 | QA bot subset: this object x every rotation, scale, save-load | `pnpm qa:object deco.garden.bench_02` | green |
| 13 | Merge request: definition + recipe/parameters + language key + ledger + contact sheet image | — | CI green |

Cases that require code changes (**not** a new object, but a new capability): a new socket type, a new interaction kind (`kind`), a new condition/goal type, a new Animate behavior, a new shape handle type. These go through the docs/46 ADR process.

Minimum files per type:

| Type | Definition | Recipe | Extras |
|---|---|---|---|
| Decor / part | 1 | 0–1 (0 if a family recipe exists) | recipe (none if the part is `free`), name key |
| Building | 1 (with 5 levels inside) | 1 (with `stage`, `spec` parameters) | resident NPC, recipes, story quests |
| Character part | 1 | 0–1 (a cut parameter is often enough) | fit test, contact sheet (8 angles x 4 poses) |
| Animal | 1 | 1 + species proxy | friendship path, animation set |
| Theme | 1 | ground/tree/water/sky recipe variants | LUT, ambience |
| Event | 1 + quests + shop definitions | decor recipes | pack `evt_<name>` |
| Quest / recipe / collection | 1 | — | name key, picture reference |

### 3.12 Geo Studio

An internal tool that runs in the browser (`tools/geo-studio`, `pnpm geo:studio`). Development only; not packaged into the game.

| Panel | Function |
|---|---|
| Recipe list | search, tag/type filter, "changed/unapproved" markers |
| Live preview | regeneration in <= 1 s when a file is saved; the game's lighting, LUT and camera; day/sunset/night toggle |
| Parameter sliders | every parameter in the recipe; step and range from the recipe; "save as variant" -> definition JSON skeleton |
| Color channels | palette picker; 3 random harmonious combinations; color-blindness simulation |
| LOD view | LOD0 / LOD1 / proxy / impostor side by side; triangle counts; silhouette difference percentage |
| Derived overlays | collision boxes, footprint cells, sockets (type color + normal arrow), interaction points (approach area), surfaces, pivot |
| Scale reference | character silhouette, 1 m grid, door-height line |
| Style checker | live results for off-palette colors, minimum bevel, proportion table, triangle budget (the G rules of step 5) |
| Contact sheet | generated with one click; the approve button writes to `approved.json` |
| Thumbnail / icon | 256/128/64/48/32/24 px preview; on light and dark backgrounds; silhouette test |
| Character mode | part on the body proxy; slot combination picker; 20 key poses; layer distance heat map (interpenetration red, gaps blue) |
| Animation mode | pose keys and procedural walk/idle loop preview; speed and phase sliders |
| Building mode | levels 1..5 and specializations side by side; preview of the "unboxing" transition animation |
| Placement sandbox | place, rotate and socket-join the object on a small fake island piece (with the game's validator) |
| Export | glTF (for review), contact sheet PNG, validator report |

## 4. Data

Schemas in docs/47. The pipeline's own files:

ID ledger entry:

```json
{ "id": "deco.garden.bench_01", "firstContent": "1.0.0", "lastVer": 2, "status": "live",
  "hashes": { "def": "b3:1a2b3c4d5e6f7081", "geo": "b3:90a1b2c3d4e5f607" } }
```

Validator report line:

```json
{ "rule": "V-B01", "id": "bld.home.depot_01", "path": "levels[2].unlocks", "found": "[]",
  "expected": "at least one action/tool/family/feature", "hint": "define a new action for L3 or merge the level" }
```

Derivation diff report:

```json
{ "id": "deco.garden.bench_02", "field": "spatial.collision[0].size", "manual": [32, 8, 12], "derived": [40, 8, 12],
  "deltaU": 8, "threshold": 2, "override": null, "result": "error:V-P02" }
```

Tag dictionary entry (for search synonyms):

```json
{ "tag": "bench", "synonyms": { "tr": ["bank", "oturak", "sıra"] }, "group": "seating" }
```

## 5. Failure cases

| Case | Cause | Prevention | Detection | Recovery |
|---|---|---|---|---|
| Recipe throws an exception / produces NaN | bad parameter, division by zero | parameter ranges; kit input checks | step 1, V-G05 | the build stops for that definition; other definitions still build; report |
| Non-deterministic output | forbidden API, unordered map iteration | kit rules, lint | V-G07 (build twice, compare) | merge is blocked |
| Triangle budget exceeded | too many segments, too many sub-parts | `ctx.detail`, class cap | V-G01 | the recipe is simplified or the class is raised (with a rationale) |
| Derived collision is coarse | concave shape | splitting into 4 boxes | report info | manual `markCollision`; `reason` |
| Wrong/missing sockets | complex surface | `markSocket` | Geo Studio overlay; QA bot (part x part snapping) | manual mark |
| ID reuse | an old ID was forgotten | ledger | V-S03 | new number |
| Broken reference | definition deleted/renamed | ledger + `deprecated` | V-R01, V-R04 | add a remap |
| Unlock dead end | circular `unlock` | graph scan | V-R06 | fix the condition |
| Missing localization | key forgotten | skeleton generator | V-L01 | add the key |
| Thumbnail empty/cropped | bounds calculation, camera | alpha coverage check | V-I02 | fix bounds/scale |
| Unapproved visual change | recipe changed | approval hash | V-G09 (release candidate) | approve the contact sheet |
| Corrupt pack at runtime | disk corruption, half-finished update | hash check | on manifest load | placeholder + diagnostics; the in-app pack is re-extracted (local copy) |
| Definition missing at runtime | old save, removed pack | ID permanence | `ContentDb` resolution | §3.10 order |
| Action icon not in the dictionary | new action | dictionary gate | V-I03 | add it to the dictionary and include it in the child recognition test |
| Fit test failed | new part collides with an old part | coverage rules | V-C04 | fix the cut/frame; the content is not merged |
| Build time exceeded | full regeneration | incremental cache | CI time measurement | review the cache keys |

## 6. Tests and acceptance criteria

- Kit unit tests: triangle count, bounds, closedness, normal and winding validation for every primitive and operation; valid output for `detail` 0/1/2.
- Determinism: all recipes are built twice and the outputs are byte-identical (CI).
- Derivation accuracy: on 20 reference objects, the difference between the manually approved `spatial` and the derived one is <= 2 U (golden data).
- Validator test: at least one deliberately broken sample definition per rule; tests that the rule catches it ("validating the validator").
- The manifest and sample JSON in this document pass the schema test.
- Incremental build: changing a single recipe regenerates only the affected definitions (cache hit counter).
- "New object" acceptance test (G9): for an object added via the §3.11 steps, the `packages/*/src` diff is empty.
- G2 gate: the first 20 objects and 40 icons pass through the pipeline; the style validator and icon quality gates are green; product owner style sign-off.
- G9 gate: content validator 0 errors; MVP content counters on target (1.0: 16 buildings x 5 levels, 60 building parts, 180 decor items, 120 character parts, 3 animals, 2 themes, 40 recipes, 60 quests, 1 event pack; 24 buildings are completed in 1.2, §7 item 3).
- Remap test: golden saves and Blueprints produced with old-version content load with current content; 0 silent deletions (docs/39 golden files).
- Performance: cold full build and incremental build time targets (§8).

## 7. Dependencies

docs/47 (definition schemas), docs/46 (package boundaries, CI), docs/35 (palette, proportion table, style), docs/36 (animation data), docs/12–13 (body proxy, dressing), docs/14–15 (socket types, overlap matrix), docs/37–38 (LOD switching, atlas and mesh memory), docs/39 (the save side of remapping), docs/45 (language packs), docs/49–51 (QA bots, visualizers), `docs/35` §3.14 (icon dictionary).

Conflicts/gaps with the plan (G0 status):

| # | Topic | Resolution |
|---|---|---|
| 1 | Plan §8 step 3 says "Draco/meshopt" | a single choice: meshopt (small, fast decoder); Draco is not used |
| 2 | The plan's example has one object = one `.geo.ts`; in the same place "a single bench recipe -> 12 benches" | the recipe is kept under the family name; the definition provides `geo.params` |
| 3 | 1.0 content target | Closed in G0: 16 buildings x 5 levels, 60 building parts, 180 decor items, 120 character parts, 3 animals, 2 themes, 40 recipes, 60 quests, 1 event pack; paid packs on top (+20%); the remaining 8 buildings in 1.1-1.2. V-M05 threshold 16 buildings |
| 4 | The plan does not define how style sign-off is recorded | `content/approved.json` hash ledger + V-G09 |
| 5 | Nothing enforces the "IDs are never reused" rule | `content/id-ledger.json` + V-S03/V-S04 |
| 6 | Impostors are only mentioned by name | 8-direction for buildings and the `large` class; chunk baking is enough for the others |
| 7 | Color-variant thumbnails are "tinted at runtime", but how for multi-channel objects | channel-masked thumbnails |

## 8. New constants (proposal)

| Name | Value | Description |
|---|---|---|
| `BEVEL_MIN` | 0.04 m (about 0.64 U) | plan §6 "a feel of at least 4 cm radius" |
| `COLL_EMPTY_MAX` | 25% | cap on the empty ratio inside a collision box |
| `COLL_INSET_U` | 1 | collision inset from the visual bounds |
| `COLL_VOXEL_U` | 2 | voxel resolution |
| `FOOTPRINT_CELL_FILL` | 25% | ratio at which a cell counts as filled |
| `SOCKET_FACE_MIN_U2` | 64 (a square with a half-cell edge) | minimum area for a flat face socket |
| `SOCKET_MERGE_U` | 2 | merging nearby sockets |
| `COST_TRI_UNIT` | 150 | triangles per Detail Point; validated with economy/performance measurements |
| `LOD1_RATIO_MAX` | 35% | LOD1 triangle ratio |
| `LOD_DROP_U` | 2 | sub-part size dropped in LOD1 |
| `LOD_SILHOUETTE_DIFF_PCT` | 6% | cap on LOD1 silhouette deviation |
| `SILHOUETTE_MIN_DIFF_PCT` | 12% | minimum silhouette difference between building levels |
| `PROXY_TRI_MAX` | 24 | shadow proxy |
| `THUMB_PX` | 256 (+128, 64) | plan §8 |
| `THUMB_ATLAS_PX` | 1024 (16 cells) | thumbnail atlas |
| `THUMB_PAD_PCT` | 8% | framing margin |
| `THUMB_CAM` | yaw 45, pitch 35, FOV 25 | thumbnail camera |
| `CONTENT_BUILD_COLD_MIN` | 10 min | cold full build target (MVP content) |
| `CONTENT_BUILD_INCR_S` | 5 s | single-object incremental |
| `CONTENT_TOTAL_MAX_MB` | 90 | total in-app content |
| `PACK_EVENT_MAX_MB` | 6 | event pack cap |
| `MANIFEST_HASH` | BLAKE3, first 8 bytes | file hash |
| `TAG_DICTIONARY_MAX` | 400 | tag dictionary size |
| Moving groups on a ready-made object | <= 2 | separate from the limit of 8 on player creations |
