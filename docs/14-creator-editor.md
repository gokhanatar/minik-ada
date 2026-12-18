# 14 — Creative Editor

> Scope: **1.0** — three tiers (Easy / Free / Master Build), free basic pieces, Free Workshop, shape handles, color/patterns, Drawing Board, Animate, nested modules, open-and-modify, Inspiration cards, naming + emblem, budgets (150 pieces), Creation Health, baking, save/rebuild Blueprints, offline blueprint code, undo/redo, Recycle Bin, 60 building pieces. **1.1-1.2** — Living Creation (assigning interaction points, NPCs using creations), 300 pieces, Melody Box, Stage mode, Rule blocks, pattern generator, X-ray, description text. **1.5+** — blueprint publishing (same validator on the server), cloud blueprint slots. **2.0** — Master Works (16x16x20 bounding box), Blueprint marketplace.

This document expands §4 and §4.11 of the plan into implementable detail. Space, collision, socket, support and snap rules are in docs/15 and are not repeated here.

---

## 1. Purpose and principles

From ready-made pieces, the player builds an object that is **not** in the catalog, gives it a name/emblem and places it on their island as a single object. The same editor is "lego" for a 4-year-old and a "design tool" for an adult.

| # | Principle | Consequence in the editor |
|---|---|---|
| 1 | Low floor | The first piece is in the scene within the first 10 seconds; in Easy Build nothing can be done "wrong" |
| 2 | High ceiling | With Master Build, works that take weeks can be built; tools multiply each other (symmetry x array x module) |
| 3 | No walls | Tiers differ only in what is shown; the same creation opens in all three tiers and no data is lost |
| 4 | Experimenting is free | No action in the editor spends materials; materials are required only when placing on the island, and only for special pieces |
| 5 | Everything is reversible | Undo, automatic draft, Recycle Bin; destructive actions ask for confirmation |
| 6 | No judgment | No scores, stars, "you can do better", comparisons or timers. The health indicator is only ever green/yellow |
| 7 | The only limits are technical | Budget, bounding box, support rule; these are illustrated and always visible |
| 8 | Wordless | Every tool is understood through an icon + animation + sound (K18); an emblem is enough instead of a name |

**Criterion (plan §4.11):** (a) a 4-6-year-old child builds something recognizable in 10 minutes without help and gives it a name/emblem; (b) an adult produces, in 30 minutes, a work that is not in the ready-made catalog; (c) the works two players make for the same Inspiration card are clearly different.

---

## 2. Decisions

| Decision | What it means in the editor |
|---|---|
| K6 | Creation = piece list + connection graph + budget; bakes into a single mesh on "Bitir" ("Finish") (§3.17) |
| K7, K8 | Physics-free support, integer space (docs/15) |
| K9 | Every change in the editor is a command; undo/redo, draft saving and analytics are fed from the same journal (§3.20) |
| K13 | Pieces are recipes; shape handles are recipe parameters (§3.6) |
| K15 | No step makes the player wait, baking included; baking finishes behind the celebration animation (2-4 s) |
| K18 | All tools are usable in the text-free build; emblem instead of a name (§3.14) |
| K19 | Tool icons are `tools/icon-forge` recipes; no emoji/symbols |
| K20 | Basic pieces are unlimited and free; the palette is complete from day one; progression only adds variety and tools |
| Plan §4.1 | Two layers: island placement mode (docs/16) and the Creation Editor (this document) |
| Plan §4.7-4.10 | Tools, budgets, baking, Blueprints, undo |
| Plan §4.11 | Three tiers and creativity systems |
| Plan §3.4 (Workshop) | L1 40 pieces, L2 copy/mirror + 80 pieces, L3 Blueprint shelf of 10 + grouping/templates, L4 specialization, L5 150 pieces + 30 Blueprints + symmetry |
| Plan §3.8 | Basic pieces spend no materials; a removed object refunds 100% of its materials |
| Plan §3.12 | Offline blueprint code; names pass the local filter; word picker in Kid Mode |

---

## 3. Rules and flows

### 3.1 Session types

| Type (`session.kind`) | Entry | Scene | Cost | Exit |
|---|---|---|---|---|
| `workshop` (Workshop editor) | Workshop building, Build -> "Yarat" ("Create"), "edit" on a placed creation | A single creation, 8x8x12-cell bounding box | None | "Bitir" ("Finish") -> bake -> place on the island |
| `sandbox` (Free Workshop) | Workshop building -> trial board | 16x16-cell persistent trial area; at most 8 drafts side by side; **every** unlocked piece and decoration can be used | None | Select a draft and "move to island" -> `workshop` Finish flow |
| `module` | "Edit as module" from inside a creation | The module's own scene | None | Return to the parent creation |
| `remix` (open-and-modify) | "Open" on a catalog object | A copy of the object's source Blueprint | None | Save as your own version |

All of these are the same editor; the only differences are the input data, the scene size and the exit action. 1.0 implementation (Free Workshop): the "Serbest atölye" ("Free workshop") action in the Workshop panel (AS 3) opens the editor with `context: "free"`; an icon marker appears on screen, Finish gives no reward and does not put a ghost on the island, and the creation stays in the Blueprint. "Move to island" = reopen the creation in the island context and press Finish (the rules apply at that point). The separate 16x16 trial area and 8 side-by-side drafts come in a later release.

**Cost rule (one sentence):** building in the editor is always free; **each time a copy** of a creation is placed on the island, the material total of the special pieces (§3.22, "with materials" column) and decorations inside it is deducted; basic pieces cost 0; a copy removed from the island refunds 100% of its materials.

If materials are missing, the Finish flow does not stop: the creation is saved and goes onto the Blueprint shelf; on the placement screen the required materials are laid out as pictures (those on hand filled, missing ones as faded outlines; tapping a missing one moves the camera to its source; docs/23).

### 3.2 Editor scene

| Element | Definition |
|---|---|
| Floor | 8x8-cell light cream board; the grid is visible only while the magnet grid is on |
| Bounding box | 128 x 128 x 192 U (8x8x12 cells). Edges are faint lines that appear when a piece approaches. A candidate that sticks out gets OUTSIDE_ISLAND |
| Scale reference | A character silhouette (1.2 m) in the board's corner; tap to hide/show |
| Lighting | Fixed studio lighting (daytime); the Sky Dial has no effect. A "night preview" button shows light-emitting pieces |
| Camera | Editor mode (docs/18 §3.7) |
| Working plane | The floor by default; while a piece is selected, that piece's base height; changed with the height handle |
| Floor cross-section (Master) | Horizontal clipping plane; pieces above it are hidden (view only) |

### 3.3 Three tiers

The tier is a three-position switch above the toolbar (three growing shapes: one block, three blocks, a geared block). It can be changed freely; there are no age, level or payment locks. The Master position appears as a silhouette until the first Master tool is unlocked, and tapping it shows a picture of what unlocks that tool. The selected tier is a player setting (tied to the player, not to the creation).

| | Easy Build | Free Build | Master Build |
|---|---|---|---|
| Default | first launch | - | - |
| Piece box | 16 large preset sizes (§3.22 "K" column), large illustrated tiles | all unlocked pieces, family strip | same + modules + saved templates |
| Position | socket magnet only + 1-cell grid | free (1 U) + all snap stages | same + precision nudge + numeric grid selection |
| Rotation | yaw only, 90° | yaw 90/45/15 | yaw 1° + tilt (6 orientations) |
| Scale / shape | none (preset sizes) | axis scale + shape handles | same |
| Support | sets it on the ground automatically when dropped | ghost + fix buttons | same |
| Toolbar | 6 tools | 12 tools (2 rows or scrolling) | Free + "Master drawer" |
| Button size | 64 dp | 56 dp | 48 dp |
| Budget / health | illustrated jar | jar + health badge | same + detail panel |

**The 6 tools of Easy Build:** Piece box, Paint, Turn, Delete, Undo (redo appears next to it only when there is an undone step), Idea (Inspiration card). Frame buttons do not count as tools: Finish, Back, tier switch. Layout at 320 dp width: 4 in the bottom strip (Piece box, Paint, Turn, Delete), Undo at the top left, Idea at the top right.

Tier downgrade rule: when a creation built in Free/Master is opened in Easy Build, no piece changes; freely positioned pieces stay in place, and only **new** actions follow Easy rules.

### 3.4 Tool catalog

"Tier" column: K = Easy (Kolay), S = Free (Serbest), U = Master (Usta). "Unlock" column: **V** = default (Workshop L1), **A2/A3/A5** = Workshop level (plan §3.4), **AR** = Library research (unlocks possibilities, not power; tree in `docs/65`). AR name -> node: "free rotation" ("serbest döndürme") `research.editor.serbest_dondurme_01` (the first Master tool; unlocks the Master position) · "animation" ("canlandırma") `research.editor.canlandirma_01` · "precision tools" ("hassas araçlar") `research.editor.hassas_01` · "duplication tools" ("çoğaltma araçları") `research.editor.cogaltma_01` · "modules" ("modüller") `research.editor.modul_01` · "radial symmetry" ("dairesel simetri") `research.editor.dairesel_simetri_01` · "color mastery" ("renk ustalığı") `research.renk.ustalik_01` · "curved pieces" ("kavisli parçalar") `research.yapi.kavisli_01` · "magic pieces" ("sihirli parçalar") `research.yapi.sihirli_01`. A locked tool appears as a silhouette; tapping it shows a picture of the building/research that unlocks it.

| Tool | Tier | Unlock | Touch interaction | One-finger / tap alternative |
|---|---|---|---|---|
| Add piece | K, S, U | V | Tap a tile in the piece box: the piece enters the scene (Easy: snaps to the most suitable free socket of the last selected piece; Free: as a ghost in the center of the screen on the working plane). Drag the tile: it moves into the scene with the finger | tapping is enough |
| Move | K, S, U | V | Tap a piece (select) -> drag (8 dp + 120 ms, docs/19). Long press (350 ms) = pick up and move without selecting | "tap to pick up, tap to drop": "move" button on the selected piece -> tap the target |
| Turn | K, S, U | V | Each tap on the button rotates yaw +90° (Easy). Free: drag the ring around the selected piece; the angle settles on the magnet step | buttons: +step / -step |
| Tilt | U | AR "free rotation" | Cube button above the ring: each tap moves to the next orientation (6 orientations); the cube shows which face is up | same |
| Height | S, U | V | Drag the vertical arrow handle above the piece; the working plane rises with it; surface and grid snap also work vertically | up/down arrow buttons (step = magnet grid) |
| Scale | S, U | V | Three axis handles on a FREE piece (cubes at the ends); drag -> 0.25 steps. A single corner handle on LIMITED | +/- buttons, axis selector |
| Shape handles | S, U | V (stretch, bend, taper); the rest come with piece families | Colored diamond handles while a piece is selected; each is one parameter; dragging changes it step by step, with a haptic per step | tap a handle -> step buttons in the bottom strip |
| Paint (color) | K, S, U | V | Button -> palette strip; tap a color -> applied to the selected piece. With no selection, "paint bucket" mode: every tapped piece is painted | same |
| Pattern | S, U | V | Second tab of the paint panel; pattern tile -> scale and angle steps | same |
| Eyedropper | S, U | V | Button -> tap a piece: its color + pattern are loaded into the brush. Long press: the piece type + shape are taken too ("one more of these") | same |
| Drawing Board | K, S, U | V | "Brush" button on a piece with a paintable surface -> full-screen board (§3.8) | same |
| Animate | K, S, U | V (spin, sway, bounce); the remaining 4 behaviors via AR "animation" | "Spring" button on the selected piece -> behavior tiles; tap = attach; the preview plays immediately | same |
| Delete | K, S, U | V | Trash button while selected; or drag the piece to the trash can in the bottom strip. The piece comes back via undo (it does not go to the Recycle Bin) | same |
| Undo / Redo | K, S, U | V | Tap = 1 step. Hold = illustrated strip of the latest steps; tap a picture = undo back to there. In every tier, redo appears only when there is an undone step (HUD space budget 15%) | same |
| Idea (Inspiration card) | K, S, U | V | Button -> a card flips (§3.13) | same |
| Magnet | S, U | V | Short tap: toggle all on/off. Long press: details (socket, surface, guide, grid 1 / 1/2 / 1/4, angle 90/45/15/1) | the details panel can also be opened by tapping (double button) |
| Duplicate | S, U (in Easy, on the contextual ring) | A2 | Button while selected: the copy appears as a ghost 1 cell away, easy for the finger to grab, and becomes selected | same |
| Copy / Paste | S, U | A2 | Copy -> clipboard (for the session, across creations); paste -> ghost in the center of the screen | same |
| Mirror | S, U | A2 | Button while selected -> pick an axis (X / Z / Y pictogram) -> the selection is replaced by its mirror image. Hold = produce a mirrored copy | same |
| Multi-select | S, U | A3 | "Add" mode button: every tapped piece is added to/removed from the selection. Lasso: long press on empty space and drag -> freehand line; the pieces inside are selected | the "add" mode is the one-finger alternative |
| Group / Ungroup | S, U | A3 | Button in a multi-selection. Tap a group = the whole group; double tap = "enter" (single-piece selection; everything outside fades) | "enter" button on the ring to enter a group |
| Align / Distribute | S, U | A3 | Button in a multi-selection -> 6 align + 2 distribute pictograms; tap = apply | same |
| Lock | S, U | V | Lock button on the ring; a locked piece cannot be selected/moved and carries a faint lock badge. Unlocking: the "locked" list or a long press | list |
| Hide | S, U | V | Eye button on the ring; a hidden piece is not drawn but still counts in the budget and the support graph. A "show all" button is always visible | same |
| Template | S, U | A3 | "Save selection as template" -> template shelf of the piece box (at most 40). Template = flat copy (not a module) | same |
| Save as Blueprint | K, S, U | V (save), A3 (Blueprint shelf of 10), A5 (30) | Part of the Finish flow; also "save only" in the menu | same |
| Symmetry (axis) | U | A5 | Button -> choose a mirror plane (X / Z); the plane is visible in the scene and draggable. While on, every add/move/paint is also applied to the twin | same |
| Symmetry (N-fold radial) | U | AR "radial symmetry" | N = 2..12 steps in the same panel; the center axis is draggable | +/- for N |
| Precision nudge | U | AR "precision tools" | While selected, a 6-direction arrow pad in the screen corner; each tap = 1 U; hold = repeat | it is itself the alternative |
| Array duplicate | U | AR "duplication tools" | Button while selected -> count (2..24) and spacing handle; drag the arrow handle = direction and spacing | +/- for the count |
| Radial duplicate | U | AR "duplication tools" | Center point + count (2..24) + angle range (total 15..360) | +/- |
| Duplicate along a path | U | AR "duplication tools" | Draw a line with your finger on the ground/working plane -> the line is smoothed -> copies are laid out at equal spacing (count 2..24); a "follow path" toggle turns yaw to the tangent | tap to place points (3..8 points) |
| Custom guide | U | AR "precision tools" | Drag a guide plane out of the edge ruler (X, Y or Z); at most 8; joins snap stage 3 | guide button -> axis -> +/- for position |
| Make / edit module | U | AR "modules" | "Make module" in a multi-selection; double tap a module instance = edit the module (§3.10) | "edit" on the ring |
| Floor cross-section | U | AR "precision tools" | Vertical slider at the screen edge; sets the clipping height | +/- |
| Palette management | U | AR "color mastery" | Third tab of the paint panel: saved palettes, "pull the creation's colors into a palette", "replace color" (map one color to another across the whole creation) | same |
| Assign interaction point | S, U | 1.1 (Living Creation) | §3.12 | same |

Every tool button, when held, plays its action as a small preview (plan §6.1); there are no written tooltips.

**Progressive display:** a new player sees only the V tools and Easy Build (6 buttons). A newly unlocked tool arrives on the relevant tier's toolbar with a one-time "unboxing" animation; dot badges are gathered in a single place (docs/46 UI rule).

### 3.5 Selection model and the contextual ring

- A tap selects; a tap on empty space deselects. With overlapping pieces, a second tap on the same point arriving **after** 300 ms moves to the one underneath (selection cycling); a second tap within 300 ms counts as "focus" (docs/19).
- A **contextual ring** appears around the selected piece (buttons 56 dp; 64 dp in Easy):

| Tier | Buttons on the ring (clockwise) |
|---|---|
| Easy | Turn, Paint, (after A2) Duplicate, Delete |
| Free | Turn, Height, Scale, Shape, Paint, Duplicate, Lock/Hide (one button, submenu), Delete |
| Master | Free + Tilt, Module, Precision nudge |

- The ring is placed outside the piece's screen projection; if it does not fit at the screen edge, the arc slides to the opposite side. The ring is hidden while the finger is dragging.
- On a ghost (a not-yet-confirmed candidate), only the confirm and cancel buttons and the state pictogram are shown.

### 3.6 Shape handles

Pieces are recipes; a handle changes one recipe parameter. Parameters are stored as `shape: uint8[<=6]`; each piece's `shapeParams` schema says which index means what. The result is always a single baked mesh; collision, footprint and sockets are re-derived from the recipe with the new parameter (docs/15 §3.1).

**Parameter dictionary**

| Code | Meaning | Range | Step | Stored as | Handle appearance |
|---|---|---|---|---|---|
| L | length | 4..96 U (0.25..6 cells) | 4 U | step count 1..24 | arrow-diamond at the end |
| W | width | 4..96 U | 4 U | 1..24 | arrow-diamond at the side |
| H | height | 4..96 U | 4 U | 1..24 | arrow-diamond on top |
| T | thickness | 1, 2, 4, 8 U | enum | 0..3 | double-line diamond |
| R | corner roundness | 0..4 steps (0 = minimum chamfer only, 4 = fully round) | 1 | 0..4 | quarter circle at the corner |
| B | bend angle | 0..90° | 15° | 0..6 | arc in the middle |
| A | arc angle | 15..180° (ring and pipe: 15..360°) | 15° | 1..24 | dot at the arc's end |
| RAD | radius | 8..64 U | 8 U | 1..8 | line from the center |
| TP | taper (top section / bottom section) | 0, 25, 50, 75, 100% | 25% | 0..4 | inward-pointing double arrow on top |
| HO | hole ratio (inner diameter / outer diameter) | 0, 25, 50, 75% | 25% | 0..3 | ring in the middle |
| SEG | section (slice) angle | 90, 180, 270, 360° | 90° | 0..3 | pie slice |
| N | count (steps, slats, fingers) | 2..12 | 1 | 2..12 | row of dots |
| S | slope | 15..60° | 15° | 1..4 | slanted line |
| O | eave overhang | 0..8 U | 2 U | 0..4 | short arrow at the edge |
| AP | apex offset | 0, 25, 50% | 25% | 0..2 | diamond at the apex |
| K, K2 | kind (piece-specific enum; K2 if a second enum is needed) | 2..4 options depending on the piece | - | 0..3 | small shape tiles |
| OP | opening position | 4 U .. L - OW - 4 U | 4 U | step | diamond in the middle of the opening |
| OW | opening width | 8..32 U | 4 U | 2..8 | arrow at the edge of the opening |

**Handles per family** (full per-piece list in §3.22)

| Family | Scale class | Handles | Dependent constraint |
|---|---|---|---|
| A Primitive | FREE (axis scale = "stretch/thin") | R, TP, HO, SEG, B (panel), AP (wedge) | with TP and HO together, wall thickness >= 1 U |
| B Curved | FREE (non-uniform scale only on the axis perpendicular to the arc plane) | A, RAD, T | arc length (A x RAD) <= 192 U |
| C Wall | FIXED | L, H, T, OP, OW, K (opening shape: square / arched / round) | OP + OW <= L - 4 U; opening height <= H - 8 U |
| D Roof | FIXED | L, W, S, O, K (end shape) | apex height = (W/2) x tan(S) <= 96 U; if exceeded, S is pulled back |
| E Post and beam | FIXED | H or L, T (diameter: 2, 3, 4, 6, 8 U), K (cap: none / round / square) ; for an arch, L (span 16..96 U, 8 U step), H, K (semicircle / pointed / flat) | arch rise <= H |
| F Floor and platform | FIXED | L, W, T; for stairs H + N; for a ramp H | step height H / N: 2..6 U; if outside, N is pulled to the nearest valid value |
| G Opening | FIXED | K (2 widths: 16 / 32 U), K2 (leaf shape) | must match the size of the `frame` socket it is attached to |
| H Fence | FIXED | L, H, N (slats) | - |
| I Ornament | LIMITED or FIXED | per piece: L, W (sign, flag), RAD + N (wheel), H (chimney) | - |
| J Magic | LIMITED | none (L on the rope) | - |

Rules:
- While a handle is dragged, the value changes step by step; each step gives a light haptic and a short "tick". Invalid combinations are not allowed: the dependent parameter is pulled to the **nearest valid value** and the pulled handle flashes once (no error message).
- One handle drag = a single command on release (§3.20).
- Connected pieces do not move when a shape changes. Pieces that would lose their connection are previewed in purple during the drag (docs/15 §3.13, case 13).
- Easy Build has no handles; pieces come in preset sizes. A preset size is a fixed `shape` + `scale` value for a piece (`content/editor/easy-presets.json`).
- A minimum chamfer is always kept (art rule, docs/35); R = 0 means "minimal chamfer", not "sharp".

### 3.7 Color and patterns

- **Palette:** the full palette is unlocked from day one (K20). A color is stored as `paletteIndex: uint8`; the palette definition is in docs/35 (plan: 12 tones x 4 values). Off-palette colors cannot be stored.
- **Channels:** each piece has 1-3 color channels (`colorChannels`); e.g. a wall with a window: wall, frame. `colors: [i0, i1, i2]`.
- **Paint panel:** the last 8 colors at the top, below them a grid of 12 tone columns x 4 values (cells 48 dp; in Easy, the 12 tones in a single row with the value automatically set to middle; cells 64 dp). If there are several channels, a channel selector on the left of the panel (a small render showing the piece's channel region).
- **Patterns** (parametric; no textures are generated, computed in the palette-atlas shader; docs/35):

| Field | Values |
|---|---|
| `type` | `none`, `stripe`, `dot`, `check`, `wave` |
| `ch` | the channel the pattern applies to (0..2) |
| `color2` | second color (palette index) |
| `size` | 1..4 (pattern period: 2, 4, 8, 16 U) |
| `angle` | 0, 45, 90, 135° |

  At most 1 pattern per piece. The pattern is bound to the piece's local space, not world space (when the piece rotates, the pattern rotates too).
- **Own palette:** a saved 8-color palette; at most 12 palettes per player (default in Free; multiple palettes and bulk color mapping via Master "palette management").
- **Eyedropper:** §3.4.
- **Finishes:** material looks unlocked by the Laboratory (1.0, surface effects) and the Art Studio (1.1) (matte clay, glossy, wood grain, knit) are applied to a piece as `finish: uint8`; list in docs/13 and docs/35.

### 3.8 Drawing Board

Finger drawing; the result becomes a flag, sign, painting, rug, panel face or T-shirt print (character side in docs/13).

**Data format (`Paint`)**

| Field | Type | Description |
|---|---|---|
| `id` | short ID | unique within the player state |
| `w`, `h` | 64, 64 | fixed |
| `pal` | `uint8[1..15]` | palette indices used in this drawing (local palette) |
| `px` | byte array | 4096 pixels, 4-bit local index per pixel (0 = transparent, 1..15 = `pal[i-1]`); row-major; RLE (`[uzunluk, değer]` i.e. [length, value] pairs) + deflate |
| `sym` | 0..3 | symmetry used while drawing (for re-editing convenience only) |
| `hash` | 8 bytes | content hash; an identical drawing is stored only once |

Size: 2048 bytes raw; a typical child's drawing is 150-600 bytes after RLE + deflate (plan: "a few hundred bytes"). Upper limit 2.5 KB; a drawing over the limit is saved (not rejected) but increases the code size when included in a blueprint code (§3.18).

**Tools**

| Tool | Detail |
|---|---|
| Brush | round, 3 thicknesses: 3 / 5 / 9 pixels (5 and 9 in Easy). The line between finger samples is filled with Bresenham (no gaps); coalesced pointer events are used (docs/19) |
| Eraser | transparent version of the brush, same 3 thicknesses |
| Bucket | 4-connected flood fill |
| Stamp | 24 preset shapes (circle, star, heart, triangle, drop, leaf ...) + emblem pictograms; 3 sizes; stamped where tapped |
| Symmetry | none / vertical mirror / horizontal mirror / 4-way |
| Color | full palette; at most 15 colors per drawing. When a 16th color is chosen, the tile of the least-used color flashes and "replace this" is suggested |
| Undo / redo | inside the board, 30 strokes; on leaving the board, a **single** command is written to the editor |
| Clear | asks for confirmation (trash can animation), can be undone |

**Canvas:** square on screen, side >= 288 dp (>= 4.5 dp per pixel); no pixel grid is drawn, the drawing is displayed slightly smoothed (how: docs/35). If the surface is not square (flag 3:2), the unused strips of the canvas are dimmed.

**Limits:** 200 drawings per player; at most 8 distinct drawings per creation (packed into a single 256x256 atlas at bake time). Deleting a drawing sends it to the Recycle Bin.

**Safety note:** drawings are free visual UGC (letters can be drawn). In 1.0 they leave the device only via export / blueprint code / photo behind the parent gate (docs/33).

### 3.9 Animate

A preset behavior is attached to a piece or group. The unit a behavior is attached to is a **motion node**; all pieces in the node are baked as a single rigid unit.

| Behavior | Parameters | Default | Limit |
|---|---|---|---|
| `spin` | axis (local X/Y/Z), speed (slow 20 / medium 60 / fast 180 °/s), direction | Y, medium | pivot: the `axle`-`hub` socket if present, otherwise the node center |
| `sway` | axis, amplitude (5 / 15 / 30°), tempo (0.25 / 0.5 / 1 Hz) | Z, 15°, 0.5 Hz | pivot: the node's base or a `hook` socket (from the top if hanging) |
| `bounce` | height (2 / 4 / 8 U), tempo (0.5 / 1 / 2 Hz) | 4 U, 1 Hz | squash-stretch 10%; +Y only |
| `blink` | mode (steady light / slow pulse 0.5 Hz / pulse 1 Hz), color channel | slow pulse | maximum frequency 1 Hz (photosensitivity); counts toward the night light budget (docs/37) |
| `sound` | sound (library of 12: bell, whistle, drum, water, bird ...), trigger: on tap | bell | no continuous loops; sound <= 2 s; at most 4 creation sounds at the same time across the island |
| `toggle` (toggle on tap) | motion type (hinge 90° / slide 1 cell / lift 1 cell), axis | hinge | two states; the state is not saved (starts closed on every launch); transition 0.3 s |
| `emit` (particles) | type (confetti, sparkle, smoke, bubbles, leaves), rate (low / medium) | sparkle | <= 12 live particles per emitter; total budget in docs/37 |

**Triggers (1.0):** `always` and `tap` (on tap; a character's or the player's touch on the island). `sound` and `toggle` are `tap` only. Rule blocks (when night falls, when someone approaches) are 1.1-1.2.

**Limits and rules**
- At most **8 motion nodes** per creation (plan). At most 2 behaviors per node (e.g. spin + particles).
- No motion node inside a motion node (1.0).
- The support graph, collision and footprint are computed from the **rest pose**; the volume swept by the motion does not take part in collisions (visual interpenetration is accepted).
- `visualBounds` is expanded to cover the volume swept by the motion (for culling and fading).
- Animation time is not stored in the save; it is derived from the game clock (deterministic). Animation stops at the far representation (docs/37).
- "Reduced motion" setting: `spin` and `sway` speed drops to 1/4, `bounce` and `emit` are turned off, `blink` becomes a steady light.
- The preview plays immediately in the editor; a "stop" button freezes all motion (editing convenience).

### 3.10 Nested modules

A creation can be part of another creation (window module -> house -> street).

| Rule | Value |
|---|---|
| What a module is | A `Creation` marked `kind: "module"`; it has its own piece list, graph and baked mesh |
| Instance | An entry in the parent creation's `parts[]`: `{ module: creationId, rev, pos, rot }`. Scale FIXED, tilt 0, yaw 1° |
| Nesting depth | at most 3 (street -> house -> window) |
| Cycles | forbidden; checked with DFS on the dependency graph at "make module" and "paste" time |
| External sockets | At most 16 of the module's free sockets are marked `exported`; in the parent creation, the module attaches through these sockets |
| Collision | The module's <= 4 boxes produced at bake time (docs/15) |
| In the support graph | A module instance is a single node |
| Budget | §3.15: 1 as a node, its inner piece count as expanded pieces |
| Color override | At most 3 "color remaps" per instance (`remap: [[eski, yeni], ...]`, i.e. [[old, new], ...]): the same window module can be used in different colors; no separate bake is needed (palette shifting is an instance attribute) |
| Updates | When a module is edited and Finish is pressed, the creations that use it are listed (with thumbnails). Options: "update all" / "only the ones I select" / "none" (the old `rev` stays). Default: update all. Updated parent creations are re-validated; if any is left with unsupported pieces, that parent creation is left at the old `rev` and marked with a badge |
| Deletion | A module in use cannot be deleted; option "embed into users" (instances are expanded into flat pieces, if the budget allows) |
| Rendering | Instances of the same module are instanced; they are **not** embedded into the parent creation's baked mesh |
| Blueprint | A Blueprint carries the source of the modules it uses inside it (self-contained; §3.18) |

In the editor: double tap a module instance (or "edit" on the ring) -> `session.kind = module`; the parent creation is visible around it as a faint ghost; "back" returns to the parent creation. Edits inside a module have a separate undo stack.

### 3.11 Open and modify

If a catalog object's definition has a `sourcePlan` (those built from building pieces; target: at least half of the 180 decorations, docs/16), an "open" button appears on the object.

1. "Open" -> the `sourcePlan` is copied and the editor opens with `session.kind = remix`. The original catalog object does not change.
2. The player takes it apart, changes it, paints it.
3. "Finish" -> a new `Creation` (`derivedFrom: assetId`). The suggested name/emblem is the original object's emblem; it can be changed.
4. The original object's interaction points come to the copy as suggestions (§3.12); if their pieces were deleted, the suggestion is dropped.
5. Cost: the §3.1 rule (special pieces + special pieces from the original object's recipe that remain in the copy). The original object's recipe must be unlocked; if not, the "open" button is a silhouette.
6. It enters the Island Notebook as a creation page; it does **not** replace the original object on the collection page.

A ready-made object is both a product and a lesson: objects with a `sourcePlan` are kept at <= 40 pieces so they can be opened within the Workshop L1 budget (content validator rule).

### 3.12 Living Creation (assigning interaction points; 1.1)

Sit, light and sound points are assigned to a creation (1.1); residents and animals use them (docs/20, docs/21).

| Point type | Assignment | Condition |
|---|---|---|
| `sit` | "Sit" button -> tap flat top surfaces; a character silhouette sits there | surface height 4..12 U, area >= 8x8 U, 16 U of clearance above; 1 free approach cell in front |
| `light` | A piece with the `blink` behavior is automatically a light point | night light budget |
| `sound` | A piece with the `sound` behavior | - |
| `look` | automatic: 1 "admire" point in front of every creation | approach cell free |

At most 4 assigned points per creation. A creation with points enters the `solid` class on the island (docs/15 §3.6) and takes part in the BLOCKED check. If nothing is assigned, the creation is just decor; the absence is not reported.

### 3.13 Inspiration cards

Illustrated, unscored idea cards. **Name clash warning:** "Inspiration card" has nothing to do with the Inspiration currency; drawing a card does not spend Inspiration, and completing one does not give Inspiration.

| Type | Example | Generation |
|---|---|---|
| Subject | "a bridge", "a birdhouse" | 40 fixed cards (`content/editor/cards.json`), each a single pictogram scene |
| Superlative | "the tallest tower", "the longest bridge", "the most colorful thing" | 12 fixed cards; no measurement, no comparison |
| Random triple | "red + wheel + bird" | 3 lists: color (12 tones) x piece (24 pictograms) x subject (24 pictograms); seeded random; the core RNG is injected |

- The "Idea" button flips a card; "another card" is unlimited and free. The same card does not come up twice in a row (the last 5 cards are excluded).
- Once chosen, the card stays as a small badge in the editor's corner; it forces the player into nothing and no validation is done.
- On Finish, an "I made this for the card" option (one tap on the card badge): the card **sticks** to the Inspiration page of the Island Notebook together with the creation's thumbnail. Multiple creations can stick to the same card.
- No right answer, timer, score or extra reward. CP comes only from the "creation completed" rule itself (docs/06 §3.6, docs/27).
- The weekly creative theme (plan §3.11) is presented as an Inspiration card; its only difference is that it also appears on the Square board.

### 3.14 Naming and emblem

The last step of the Finish flow; it can be skipped (skipping leaves the automatic emblem).

**Emblem (wordless name)**
- 3 pictograms + background color. Dictionary: 96 pictograms, 8 categories x 12 (nature, water, sky, structures, animals, food, play, emotions); icon dictionary in docs/35 §3.14.
- Picker: three empty slots + a category strip; tap = put into the next slot; tap a slot = empty it.
- Automatic suggestion: the creation's dominant color becomes the background; 3 pictograms are suggested based on the most-used piece family and the attached Inspiration card. A child can confirm without choosing anything.
- Option: a Drawing Board drawing instead of an emblem (`emblem.paintId`).
- The emblem can stand in for the name everywhere: nameplate, Island Notebook, Blueprint shelf, share card.

**Written name (optional)**
- At most 24 graphemes (not bytes; plan §5.5). Leading/trailing whitespace is trimmed; consecutive spaces collapse to one; no line breaks.
- Local filter (docs/33): if it passes, `nameStatus: "local_ok"`. If it fails, the name is **not saved**, the field shakes gently and the emblem remains; no error text (pictogram: a hand over a pencil).
- Kid Mode (the default state, unless relaxed through the parent gate): no free text; **word picker** (adjective list + noun list; docs/33).
- Searchable: Blueprint shelf and Island Notebook search runs on the name + the emblem pictograms' tags (docs/45 normalization).
- Localization: player names are not translated; the automatically generated placeholder name (`creation.default_name` + sequence) comes from the language pack.

**Nameplate:** on confirmation, the nameplate is "pinned" to the creation's base ("Wow!" moment 6); the setting for showing/hiding the nameplate on the island is per creation.

### 3.15 Budgets

| Budget | Value | Source |
|---|---|---|
| Piece (node) count | Workshop L1 40, L2 80, L3 80, L4 120, L5 150; v1.2 300 | plan (closed in G0: L1 40 / L2 80 / L3 80 / L4 120 / L5 150) |
| Expanded pieces (with modules expanded) | 4 times the node budget (L5: 600) | proposed |
| Bounding box | 8x8x12 cells; Master Work 16x16x20 (2.0) | plan |
| Motion nodes | 8 | plan |
| Module depth | 3 | proposed |
| Distinct drawings | 8 / creation | proposed |
| Interaction points | 4 / creation (1.1, Living Creation) | proposed |
| Baked triangles (LOD0) | 12,000 (at the L5 budget); proportional to the budget: 80 x piece budget | proposed; validated with docs/37 |
| Local Blueprint slots | 200 (not tied to money) | plan §4.11 |
| Blueprint shelf (quick access) | L3 10, L5 30 | plan §3.4 |
| Drafts | 8 (Free Workshop) + 1 automatic draft per creation | proposed |
| Templates | 40 | proposed |

**Island side:** the `cost` (Detail Points) of every baked creation is computed at bake time: `cost = ceil(LOD0 üçgen / 400) + 2 x çizim çağrısı sayısı + 3 x hareket düğümü` (i.e. ceil(LOD0 triangles / 400) + 2 x draw call count + 3 x motion nodes) (proposed; tuned with the docs/37 synthetic island run). The island budget and indicator are in docs/08.

**Display:** the piece budget is a filling jar next to the toolbar; the small blocks inside are the piece count. At 90% the jar turns yellow and wobbles slightly (WARNING `BUDGET_90`). At 100% the new piece's ghost plays a "does not fit in the jar" animation; the add command is rejected, nothing else is blocked. If the Workshop can be upgraded, a "bigger jar" silhouette appears next to the jar (tap for the Workshop upgrade preview).

An **imported** Blueprint that exceeds the budget: it is saved, opened and edited; only new pieces cannot be added, and pieces must be removed to Finish (or the Workshop upgraded).

### 3.16 Creation Health

A single badge on the toolbar: a green leaf or a yellow leaf. There is no red; nothing is called "bad"; there is no score. Tapping it opens an illustrated detail panel; each row has a one-tap fix.

| Criterion | Yellow condition | Fix |
|---|---|---|
| Piece count | >= 90% of the budget | "show what can be merged": highlights pairs of adjacent primitives of the same color on the same plane; if the player wants, turns them into a single piece (stretched with a shape handle) |
| Unsupported pieces | >= 1 orphan | docs/15 §3.8.4 buttons |
| Duplicates in the same place | >= 2 pieces with exactly the same transform | delete the extras |
| Coplanar faces (z-fighting risk) | faces of two pieces overlap on the same plane with non-opposite normals and different colors | "offset by 1 unit": moves the smaller piece 1 U along its normal |
| Excessive interpenetration | >= 90% of a piece's volume is inside other pieces | "show hidden pieces": highlights them; suggests deletion |
| Complexity | estimated LOD0 triangles >= 90% of the budget | highlights the 3 most expensive pieces (usually R = 4 or stairs with many steps); "simplify": lowers R by 1 |
| Size | a piece is closer than 1 cell to the bounding box | information only |

Rules: scanning is incremental (neighbors of the changed piece). The badge changes color at most once per second (no flicker). A yellow badge does **not** block Finish; only unsupported pieces do (and that is a validation rule, not health).

### 3.17 Finish flow and baking

#### 3.17.1 Finish flow

```
1. Precondition: >= 1 piece; no orphan pieces; within the piece and expanded-piece budgets.
   If not met, the Finish button sleeps; on tap, the blocker's pictogram plays and the camera focuses on the blocker.
2. Naming/emblem (§3.14) - can be skipped.
3. Command: creation.commit -> Creation record (new rev), the draft closes.
4. The bake job is sent to the worker; an "unboxing" celebration on screen (2-4 s, can be skipped).
5. When baking ends: thumbnail + entry on the Blueprint shelf + placement ghost on the island (or the cost screen if it came from the Free Workshop).
6. If baking finishes after the celebration: the creation is placed on the island with a soft box silhouette and swapped in place when the mesh arrives.
```

**If a creation with copies on the island was edited:** for the new `rev`, every copy goes through the docs/15 validator. If all are valid, all are updated. If some are invalid (the footprint grew), an illustrated choice appears: "keep the ones that do not fit as they were" (default; those copies stay bound to the old `rev`) or "store the ones that do not fit" (to the inventory). No copy is silently moved or deleted.

#### 3.17.2 Baking algorithm

In the worker, deterministic (same input -> byte-identical output). Input: piece list (modules are baked separately and enter by reference), content version, `bakerVersion`.

| # | Step | Detail |
|---|---|---|
| 1 | Cache | `bakedHash = hash(kanonik kaynak + kullanılan varlıkların assetVer'leri + bakerVersion)` (i.e. hash of the canonical source + the assetVer of the assets used + bakerVersion). If it is on disk, baking is skipped |
| 2 | Piece geometry | For each piece the recipe is called with `(shape, scale)` -> LOD0 and LOD1 mesh (piece geometry cache: key `assetId, assetVer, shape, scale`). Scale is a recipe parameter (the chamfer is not stretched) |
| 3 | Transform | The piece transform is applied (the render side may use floating point; vertices are quantized in step 8) |
| 4 | Cluster | Cluster key = (motion node ID or `static`) x (material class: opaque / emissive / transparent). Module instances do not enter the cluster |
| 5 | Socket cap culling | In joined socket pairs, the recipe's faces tagged `capFace` are dropped if both sides overlap exactly (cheap and exact) |
| 6 | Buried face culling | For the static cluster, an occupancy voxel grid at 2 U resolution (64 x 64 x 96) is filled from the pieces' collision boxes. For each triangle: rays in 26 directions from a point pushed 1 U outward from the centroid; if all hit filled voxels, the triangle is dropped. Conservative (keeps when in doubt). Faces adjacent to motion nodes are not dropped |
| 7 | Coplanar resolution | In the remaining pairs of coplanar overlapping faces, the face with the lower piece index wins; the other is pulled 1/8 U inward along its normal (deterministic; no visual popping) |
| 8 | Welding and quantization | Vertices are snapped to a 1/8 U grid; vertices with the same position + normal + color attributes are welded. Position int16, normal octahedral 2 bytes, palette UV 2 bytes, pattern attribute 4 bytes, drawing UV 2 bytes |
| 9 | Drawing atlas | The drawings used (<= 8) are packed into a 256x256 atlas (palette-indexed) |
| 10 | LOD1 | Steps 3-8 are repeated with the pieces' LOD1 recipes; in addition, pieces with a bounding sphere radius < 3 U are dropped; target <= 25% of the LOD0 triangles. Motion nodes are merged into the static cluster in LOD1 (no animation at a distance) |
| 11 | Shadow proxy | The occupancy voxel grid is reduced to 8 U, greedy box merging gives <= 24 boxes (<= 288 triangles). On the min device, a blob shadow: footprint ellipse + height |
| 12 | Spatial derivation | Footprint = union of the pieces' footprints (rounded up to the cell). Collision: greedy <= 4 AABBs from the occupancy voxels (conservative superset). `visualBounds`, `height`, `surfaces[]` (flat top surfaces, area >= 1 cell), `overlapClass` (docs/15 §3.6), `cost` |
| 13 | Thumbnail | Headless render on the main thread, 256 px, fixed light/angle (docs/48) |
| 14 | Write | To the cache under the `bakedHash` key; LRU disk quota in docs/38 |

Result: a creation on the island = static opaque cluster 1 draw call (+1 if there is emissive/transparent) + 1 per motion node + 1 per distinct module (instanced). Copies of the same creation are instanced.

| Measurement | Target (min device, worker) |
|---|---|
| 40 pieces | <= 150 ms |
| 150 pieces | <= 600 ms |
| 300 pieces (v1.2) | <= 1,500 ms |
| Main thread stall | 0 (transferable buffer handoff only) |
| Worker peak memory | <= 48 MB |

The baked mesh is **not kept in the save file**; the source is always stored (plan §4.9). If there is no cache (new device, cleanup), the creation bakes lazily on first appearance; until then a box silhouette is shown.

### 3.18 Blueprint: save, rebuild, blueprint code

#### 3.18.1 What a Blueprint is

A Blueprint is a portable, self-contained snapshot of a `Creation`. 200 slots locally; on the shelf (quick access on the Build page), 10 Blueprints can be pinned at L3 and 30 at L5.

| Action | Behavior |
|---|---|
| Save | Finish always produces a Blueprint; there is also "save only" (the draft as a Blueprint) |
| Rebuild | Tap the Blueprint -> ghost on the island -> confirm. Cost §3.1. "Wow!" moment 16 |
| Duplicate | The Blueprint's copy becomes a new `Creation` (edited independently) |
| Favorite | Not a star but a "pin" pictogram; pins it to the shelf |
| Delete | To the Recycle Bin (§3.21). Copies on the island are not affected (their source is in the `Creation` record) |
| Share | Blueprint code (§3.18.3); behind the parent gate |

#### 3.18.2 Blueprint format

Canonical structure (logical fields; full schema in docs/47):

```
Blueprint {
  formatVer   : 1
  contentVer  : "1.0.0"            // content version it was produced with
  name        : string | null       // <= 24 graphemes; null if it did not pass the filter
  emblem      : { icons:[a,b,c], bg } | { paintIdx }
  assets      : [ [assetId, assetVer], ... ]      // local table; pieces refer by index
  parts       : [ Part, ... ]
  modules     : [ Blueprint-gövdesi, ... ]        // embedded module sources (Blueprint bodies, without name/emblem)
  paints      : [ Paint, ... ]
  motion      : [ { node, parts:[i..], behaviors:[...] } ]
  points      : [ { kind, part, pos } ]           // interaction points
  graph       : [ [a, sa, b, sb], ... ]           // socket edges only
  budget      : { parts, flatParts, tris }
  derivedFrom : assetId | null
  hash        : 16 bytes
}
Part = [ assetIdx | -(modülIdx+1), x, y, z, yaw, tilt, qx, qy, qz, shape[], colors[], pattern|0, finish, paintIdx|-1, group, flags ]
```

- **Encoding:** no field names; positional MessagePack arrays. Pieces in canonical order (y, z, x, assetIdx ascending) -> the same creation produces the same bytes. Then deflate (level 9).
- **Size:** ~18-24 bytes raw per piece. 150 flat pieces: ~3.2 KB raw, ~1.6-2.6 KB after deflate. Each drawing +150-600 bytes. The plan's "150 pieces about 2-4 KB" target holds for Blueprints with no or few drawings.
- **`thumb`:** in the local Blueprint record, a reference to the thumbnail cache file; it **does not go into the blueprint code**, the importing device regenerates it (a 256 px PNG alone exceeds 10 KB).
- **`hash`:** first 16 bytes of the SHA-256 of the canonical bytes. Purpose: deduplication and corruption detection; it is not a security signature (no server in 1.0).
- **`flags` bits:** 0 locked, 1 hidden, 2 nameplate hidden. Lock/hidden are editor state; they are reset in a shared code.

#### 3.18.3 Offline blueprint code

Envelope: `"MNK1"` (4-byte magic) + `formatVer` (1) + flags (1) + compressed body + CRC32 (4).

| Carrier | Condition | Format |
|---|---|---|
| QR | envelope <= 2,200 bytes | single QR, binary mode, error correction M. On screen, side >= 240 dp. Display only; QR scanning and camera permission are not in 1.0 (import is by text code or file) |
| Text code | any size | `MINIK1-` + base64url. For copy-paste, not for typing by hand |
| File | any size | `.minikplan` (the envelope itself), via the system share sheet |

If the envelope exceeds 2,200 bytes, the QR option is dimmed and file/text is suggested (no multi-QR in 1.0).

**Child protection:** export and import are behind the parent gate (plan §5.4). The UI the child sees has only the "Blueprint shelf".

**Import validation (in order; stops at the first error, no partial load):**

| # | Check | Result on error |
|---|---|---|
| 1 | Size: envelope <= 64 KB | reject |
| 2 | Magic + CRC32 | reject (broken code pictogram) |
| 3 | `formatVer`: is it known; if newer, "update the game" | reject, update pictogram |
| 4 | Decompression: output <= 512 KB (compression bomb protection) | reject |
| 5 | MessagePack: depth <= 8, array length <= 4,096, string <= 64 bytes | reject |
| 6 | Schema (Zod) + docs/15 step 0 (integer, range, step) | reject |
| 7 | Asset resolution: same version -> `remap` -> legacy mesh -> gray placeholder (§3.19) | continue with placeholder |
| 8 | Absolute caps: pieces <= 300, expanded <= 1,200, module depth <= 3, drawings <= 8, motion <= 8, bounding box | reject |
| 9 | Name: local filter; if it fails, the name is dropped, the emblem stays | continue |
| 10 | The graph is rebuilt, support is validated; if there are orphans, the Blueprint enters as a "draft" | continue |
| 11 | `hash` is recomputed; if the same Blueprint already exists, "you already have this" | go to the existing Blueprint |
| 12 | Slots: if 200 are full, it does not suggest deleting the oldest **unpinned** Blueprint; "make room" screen | hold |

To build: the recipes of the pieces must be unlocked for the player; missing ones are listed with pictures ("3 pieces missing" + picture of the building/research that unlocks them). A Blueprint that exceeds the player's Workshop budget is saved but cannot be built; the jar silhouette shows which Workshop level is required. Free basic pieces are always unlocked, so Blueprints with basic pieces only can be built by everyone.

### 3.19 Backward compatibility

- Asset IDs are never reused or deleted. A removed asset becomes `deprecated`; `remapTo: { assetId, shape?, scale?, offset?, yaw? }` gives its replacement and the transform.
- **Loader order** (for each piece): (1) same `assetId` + same `assetVer` -> direct. (2) same `assetId`, new `assetVer` -> the asset's `verMigrations[]` chain converts the shape parameters. (3) `deprecated` + `remapTo` -> the replacement (chain at most 4 steps; a cycle is an error in the content validator). (4) **legacy mesh**: the last recipe of the removed asset stays under `content/legacy/`; the look is preserved exactly, the piece cannot be edited (it can be moved, deleted). (5) gray soft box placeholder + "legacy piece" badge (pictogram: a block inside a clock).
- No silent deletion: every piece that falls to step 4 or 5 is written to the Blueprint's "legacy" counter; it is badged in the editor.
- If `formatVer` increases, a chain of pure functions `blueprintMigrations[n -> n+1]`; golden Blueprint files from every version are kept in CI forever and loaded in every build (docs/49).
- If an old socket edge drops for an asset whose socket definition changed: docs/15 §3.13 case 17 (the baked copy on the island is not touched).
- A recipe change changes the baked look (`assetVer` increases -> `bakedHash` changes -> rebakes). A recipe fix that visibly changes the look is done with a new `assetId`; the old one becomes `deprecated` + legacy mesh (rule in docs/48).

### 3.20 Undo / redo and command grouping

**Stacks**

| Stack | Depth | Persistence |
|---|---|---|
| Island (placement mode) | 100 steps / session | last 20 when the app closes |
| Editor (per open creation) | 200 steps | last 20 together with the draft |
| Module editing | 200 steps, separate | last 20 with the module draft |
| Drawing Board | 30 strokes | collapses into a single command when the board closes |

The stack is kept even when the mode changes (plan §4.10). Closed in G0: undo is 100 steps per session and 200 in the editor (not "unlimited"); the last 20 steps are kept when the app closes. These depths are **not made to feel like a limit** to the player: no counter is shown, the oldest step drops silently.

**Editor commands** (`creation.*`): `part.add`, `part.remove`, `part.transform`, `part.setShape`, `part.setScale`, `part.setColor`, `part.setPattern`, `part.setFinish`, `part.setPaint`, `part.setFlags`, `group.make`, `group.dissolve`, `module.make`, `module.embed`, `motion.set`, `motion.clear`, `point.set`, `point.clear`, `meta.rename`, `meta.setEmblem`. On the island side: `creation.commit`, `creation.delete`, `plan.delete`, `plan.import`.

**Grouping rule: one user gesture = one compound command.**

| Gesture | Contents of the compound command | Undo result |
|---|---|---|
| Drag and drop (1 or 20 pieces) | N x `part.transform` | all back to their old place |
| Handle drag (shape/scale/height/rotation) | a single `setShape`/`setScale`/`transform` at release; intermediate values are not written | the value before the drag |
| Duplicate, mirrored copy | N x `part.add` | the copies go away |
| Array / radial / path duplication | all copies | the whole array goes away |
| Action with symmetry on | original + twin(s) | all together |
| Paint on a multi-selection | N x `setColor` | all to the old color |
| Paint bucket mode | each tap a separate command | a single piece |
| Delete group | N x `part.remove` + `group.dissolve` | the group comes back |
| Fix button (drop to ground, add support) | all related changes | before the fix |
| Drawing Board session | a single `part.setPaint` (+ new `Paint` record) | the previous drawing |
| Precision nudge | consecutive nudges within 600 ms on the same selection merge | before the nudge sequence |
| Color mapping (palette management) | all affected pieces | the old colors |
| Module update propagation | `rev` change of all parent creations | all to the old `rev` |
| Paste template | all pieces + socket edges | all go away |

**Not on the stack:** selection, camera, tier change, magnet setting, opening a panel, the "show all" state of hide/show, stopping the Animate preview.

**Rules**
- A new command empties the redo stack.
- The validator runs after undo/redo; undo is never rejected (the old state was already valid or marked as orphan).
- Each command stores its inverse as a **diff** (not a copy of the whole creation); memory target <= 1 MB for 200 steps.
- What undo undid is shown with a short animation: the affected pieces glow for 0.2 s, and a small icon of the action appears above the button (plan item 36).
- The illustrated strip that opens on long press shows the last 12 steps.
- Invariant (property-based test): `undo(do(s)) = s`; `redo(undo(do(s))) = do(s)`.

### 3.21 Recycle Bin, draft and accident prevention

| Protection | Rule |
|---|---|
| Piece deletion (editor) | Comes back with undo; does not go to the Recycle Bin |
| Deleting a creation / Blueprint / module / drawing / saved palette / template | **Recycle Bin**: 7 days, 200 items (plan §4.10). Sits in the bin with thumbnail + emblem; "bring back" is one tap |
| Those that ask for confirmation | creation with >= 10 pieces, Blueprint, module in use, board "clear". Confirmation = two illustrated buttons (the object going to the bin / the object staying in place) |
| Permanent deletion from the bin | only "empty the bin" from the parent area |
| Duration | A countdown is **not shown** (spirit of K15). Cleanup is done only at cold start: an item is discarded if its age is >= 7 days (device clock). If the device clock is behind the last seen time, no cleanup is done at that launch |
| 200 limit | When full, the oldest item drops; before it drops, the bin badge turns yellow |
| Automatic draft | On every command, to the command log (docs/39); additionally a draft snapshot every 10 s and on going to the background. If the editor crashes or the app closes, a "where you left off" card (thumbnail of the creation) at the next launch |
| Leaving the editor | "Go back" asks nothing and deletes nothing: the draft is kept. "Discard and delete" is a separate, confirmed action |
| Bulk operations | Operations such as "delete all", "map colors" are previewed first; an automatic safety snapshot is taken before they are applied |
| Unfinished project reminder | In-game (not a notification): the silhouette of the unfinished creation above the Workshop (plan item 18) |

### 3.22 1.0 building pieces: 60 pieces, 10 families

Columns: **B** = free basic piece (bedelsiz; K20; spends no material), **M** = special piece with material cost (malzemeli; the recipe is unlocked once, every copy requires material; quantities in docs/22, validated with econ-sim), **K** = available as a preset size in Easy Build (Kolay; 16 of them), **D** = in the vertical slice (dikey dilim; 25 of them). Unlock: V = at the start, the others by the related research/building.

**A - Primitive (`part.prim.*`), FREE, yaw + tilt, 10 pieces, all B, V**

| ID | Name | Handles | K | D |
|---|---|---|---|---|
| `part.prim.block_01` | block | R | K (single and 1x2 long) | D |
| `part.prim.panel_01` | panel | R, B | K | D |
| `part.prim.cylinder_01` | cylinder | TP, HO, SEG | K | D |
| `part.prim.sphere_01` | sphere | SEG | | D |
| `part.prim.wedge_01` | wedge | AP, R | K | D |
| `part.prim.dome_01` | dome (hemisphere) | HO | K | D |
| `part.prim.cone_01` | cone | TP | | D |
| `part.prim.pyramid_01` | pyramid | TP | | |
| `part.prim.ring_01` | ring | A, T | | |
| `part.prim.capsule_01` | capsule | - | | D |

**B - Curved (`part.curve.*`), FREE, yaw + tilt, 6 pieces, all B, unlock: research "curved pieces"**

| ID | Name | Handles |
|---|---|---|
| `part.curve.panel_01` | curved panel | A, RAD, T |
| `part.curve.pipe_01` | pipe | A, RAD, T |
| `part.curve.elbow_01` | elbow | A, T |
| `part.curve.corner_01` | rounded corner (quarter cylinder) | RAD |
| `part.curve.halfpipe_01` | half cylinder (trough) | HO, L |
| `part.curve.barrel_01` | barrel body | TP (bulge), HO |

**C - Wall (`part.wall.*`), FIXED, yaw 1°, 6 pieces, all B, V**

| ID | Name | Handles | K | D |
|---|---|---|---|---|
| `part.wall.plain_01` | wall | L, H, T | K | D |
| `part.wall.half_01` | half wall | L, H, T | | D |
| `part.wall.window_01` | wall with window | L, H, T, OP, OW, K | K | D |
| `part.wall.door_01` | wall with door opening | L, H, T, OP, OW, K | K | D |
| `part.wall.corner_01` | corner wall | L, W, H, T | | |
| `part.wall.parapet_01` | parapet wall | L, H, N | | |

**D - Roof (`part.roof.*`), FIXED, yaw 1°, 7 pieces, all B, V**

| ID | Name | Handles | K | D |
|---|---|---|---|---|
| `part.roof.gable_01` | gable roof | L, W, S, O | K | D |
| `part.roof.shed_01` | single-pitch roof | L, W, S, O | | D |
| `part.roof.hip_01` | hip roof corner | W, S, O | | |
| `part.roof.cone_01` | conical roof | RAD, S, O | K | D |
| `part.roof.dome_01` | dome roof | RAD, K | | |
| `part.roof.flat_01` | flat roof / eave | L, W, T, O | | |
| `part.roof.ridge_01` | ridge and finial | L, K | | |

**E - Post and beam (`part.post.*`), FIXED, yaw 1°, 6 pieces, all B, V**

| ID | Name | Handles | K | D |
|---|---|---|---|---|
| `part.post.round_01` | post | H, T, K | K | D |
| `part.post.square_01` | square column | H, T, K | | |
| `part.post.beam_01` | beam | L, T | | D |
| `part.post.brace_01` | brace (diagonal) | L, S | | |
| `part.post.arch_01` | arch | L, H, T, K | K | D |
| `part.post.base_01` | plinth | L, W, H, R | | D |

**F - Floor and platform (`part.floor.*`), FIXED, yaw 1°, 5 pieces, all B, V**

| ID | Name | Handles | K | D |
|---|---|---|---|---|
| `part.floor.platform_01` | platform | L, W, T, R | K | D |
| `part.floor.stairs_01` | stairs | W, H, N | K | D |
| `part.floor.ramp_01` | ramp | L, W, H | | D |
| `part.floor.step_01` | stepping stone | RAD, T | | |
| `part.floor.balcony_01` | cantilever floor | L, W, T, N | | |

**G - Opening (`part.open.*`), FIXED, yaw 90° (sits in the frame), 6 pieces, all M, unlock: Workshop L2**

| ID | Name | Handles | Note |
|---|---|---|---|
| `part.open.door_01` | door | K (width), K2 (leaf) | hinge ready for the `toggle` behavior |
| `part.open.door_double_01` | double door | K2 | |
| `part.open.window_square_01` | square window | K (width), K2 (mullions) | glass: transparent cluster |
| `part.open.window_round_01` | round window | K2 | |
| `part.open.shutter_01` | shutter | K (width) | `toggle` |
| `part.open.awning_01` | awning | L, S | pattern channel |

**H - Fence and railing (`part.fence.*`), FIXED, yaw 1°, 4 pieces, all M, unlock: Workshop L2**

| ID | Name | Handles |
|---|---|---|
| `part.fence.panel_01` | fence section | L, H, N |
| `part.fence.post_01` | fence post | H, K |
| `part.fence.gate_01` | garden gate | L, H |
| `part.fence.chain_01` | chain / rope | L |

**I - Ornament and detail (`part.trim.*`), 6 pieces, all M**

| ID | Name | Scale | Handles | Unlock | K | D |
|---|---|---|---|---|---|---|
| `part.trim.sign_01` | signboard | FIXED | L, W, K | V | K | D |
| `part.trim.flag_01` | flag | FIXED | L, W, K | V | K | D |
| `part.trim.lantern_01` | lantern head | LIMITED | - | Workshop L2 | | |
| `part.trim.planter_01` | planter box | FIXED | L, W, H | Workshop L2 | | |
| `part.trim.wheel_01` | wheel | FIXED | RAD, N, T | Workshop L2 + `research.yapi.mekanik_01` (docs/22 #22) | | |
| `part.trim.chimney_01` | chimney | FIXED | H, T, K | Workshop L3 | | |

The sign and flag are M, but because they are needed in the first creation flow (plan §3.16: "a sign/gazebo from 6-10 pieces") they come unlocked together with the starting stock; their costs are tuned in the simulator with the condition "never a blocker in the first 30 minutes".

**J - Magic support (`part.magic.*`), LIMITED, `selfSupported`, 4 pieces, all B**

| ID | Name | Unlock | Note | D |
|---|---|---|---|---|
| `part.magic.balloon_01` | balloon | V | `hang` socket underneath; `sway` ready | D |
| `part.magic.cloud_01` | cloud | research "magic pieces" | top `flat`, bottom `hang` | |
| `part.magic.magnet_01` | magnet stone | research "magic pieces" | `magic` sockets on all 6 faces | |
| `part.magic.rope_01` | rope | V | scale FIXED, handle L; both ends `hook` / `hang`; not `selfSupported`, it is a connector | |

Count: 10 + 6 + 6 + 7 + 6 + 5 + 6 + 4 + 6 + 4 = **60**. Free: A, B, C, D, E, F, J = 44. With material cost: G, H, I = 16. Easy Build preset sizes: 16 (block, long block, panel, cylinder, wedge, dome, wall, wall with window, wall with door, gable roof, conical roof, post, arch, platform, stairs, sign + flag as two options on the same tile). Vertical slice: 25.

Note: `part.magic.rope_01` is listed in the "magic support" family but is not a root itself (stated in the table above); the family's `selfSupported` pieces number 3.

---

## 4. Data

Full Zod schemas in docs/47; save layout in docs/39.

**Creation (player state)**
```json
{
  "id": "cr_8f3a",
  "rev": 3,
  "kind": "creation",
  "name": "Rüya Fenerim",
  "nameStatus": "local_ok",
  "emblem": { "icons": ["sea.wave", "build.tower", "sky.star"], "bg": 22 },
  "parts": [
    { "asset": "part.post.base_01", "assetVer": 1, "pos": [64, 0, 64], "rot": { "yaw": 0, "tilt": 0 },
      "scale": [4, 4, 4], "shape": [8, 8, 2, 1], "colors": [9], "pattern": null, "finish": 0,
      "paint": null, "group": 0, "flags": 0 },
    { "asset": "part.prim.cylinder_01", "assetVer": 1, "pos": [64, 8, 64], "rot": { "yaw": 0, "tilt": 0 },
      "scale": [6, 12, 6], "shape": [1, 0, 3], "colors": [41],
      "pattern": { "type": "stripe", "ch": 0, "color2": 3, "size": 3, "angle": 0 },
      "finish": 0, "paint": null, "group": 0, "flags": 0 },
    { "asset": "part.roof.cone_01", "assetVer": 1, "pos": [64, 56, 64], "rot": { "yaw": 0, "tilt": 0 },
      "scale": [4, 4, 4], "shape": [3, 3, 1], "colors": [12], "pattern": null, "finish": 0,
      "paint": null, "group": 0, "flags": 0 }
  ],
  "graph": { "edges": [[0, "top", 1, "base"], [1, "top", 2, "eave"]] },
  "motion": [ { "node": 1, "parts": [2], "behaviors": [ { "type": "blink", "mode": "slow", "ch": 0, "trigger": "always" } ] } ],
  "points": [],
  "derivedFrom": null,
  "cardId": "card.topic.lighthouse_01",
  "bakedHash": "b3f1c2...",
  "cost": 9,
  "createdAt": 0,
  "updatedAt": 0
}
```

(Sample value: "Rüya Fenerim" ("My Dream Lighthouse") is a player-given creation name.)

**Drawing**
```json
{ "id": "pt_02c1", "w": 64, "h": 64, "pal": [3, 17, 41], "px": "<RLE+deflate, base64>", "sym": 1, "hash": "9a0e..." }
```

**Editor session / draft**
```json
{ "creationId": "cr_8f3a", "kind": "workshop", "tier": "easy", "undo": ["...last 20 compound commands..."],
  "magnet": { "socket": true, "surface": true, "guides": true, "grid": 16, "angle": 90 },
  "symmetry": null, "cardId": null, "camera": { "yaw": 45, "tilt": 40, "dist": 9 } }
```

**Inspiration card (content)**
```json
{ "id": "card.topic.bridge_01", "type": "topic", "scene": "icon.scene.bridge", "tags": ["bridge", "water"] }
{ "id": "card.trio", "type": "trio", "lists": { "color": "cards.colors", "part": "cards.parts", "topic": "cards.topics" } }
```

**Piece definition extension (content; `space` block in docs/15)**
```json
{
  "id": "part.floor.stairs_01", "ver": 1, "family": "floor", "free": true,
  "colorChannels": 2, "paintSurface": null,
  "shapeParams": [
    { "code": "W", "min": 1, "max": 24, "default": 8 },
    { "code": "H", "min": 1, "max": 24, "default": 8 },
    { "code": "N", "min": 2, "max": 12, "default": 4, "constraint": "stepRise" }
  ],
  "easyPresets": [ { "shape": [8, 8, 4], "scale": [4, 4, 4] } ],
  "tris": { "lod0": 96, "lod1": 24 },
  "unlock": { "type": "default" }
}
```

**Recycle Bin entry**
```json
{ "kind": "plan", "payloadRef": "trash/pl_77.bin", "thumbRef": "thumb/pl_77.png", "deletedAt": 0, "emblem": { "icons": ["a","b","c"], "bg": 4 } }
```

**Content files:** `content/editor/easy-presets.json`, `content/editor/cards.json`, `content/editor/emblem-icons.json`, `content/editor/stamps.json`, `content/editor/behaviors.json`, `content/editor/tools.json` (tool -> tier, unlock condition, icon recipe).

---

## 5. Error cases

| Error | Cause | Prevention | Detection | Recovery |
|---|---|---|---|---|
| Bake failed / timed out | Worker crashed, memory pressure | Budgets; worker memory cap; input validated | 5 s timeout; worker `error` event | Retry once; if it still fails, the creation stays as an unbaked box silhouette and is retried at the next launch; the source is safe |
| Baked cache corrupt/missing | Disk cleanup, partial write | Atomic write; hashed file name | Size + hash on load | Lazy rebake |
| Editor crashed / app closed | Any cause | Command log + 10 s draft | Unclosed session at launch | "Where you left off" card; the last 20 undo steps remain |
| Broken blueprint code | Incomplete paste, corrupt file (QR scanning is not in 1.0) | CRC32 | §3.18.3 step 2 | Clear pictogram; nothing is written |
| Malicious Blueprint (huge size, deep nesting) | Hand-made file | Caps in steps 1, 4, 5, 8 | Import validator | Reject; code to the diagnostic log |
| Missing asset | Old/new version difference | IDs are never deleted; remap | Step 7 | Legacy mesh or gray placeholder + badge |
| Blueprint from a newer version | The friend's game is newer | `formatVer` | Step 3 | "Update the game" pictogram; the code stays on the clipboard |
| Blueprint over budget | Someone else's Workshop is higher | Absolute cap is separate | At build time | Save but do not build; the required Workshop level shown with pictures |
| Module cycle | B inside A, A inside B | DFS on "make module"/paste | DFS on load too | The instance that creates the cycle is quarantined; the parent creation opens |
| A module update broke a parent creation | Footprint/socket changed | Validation before propagation | §3.10 | That parent creation stays at the old `rev`, badge |
| Invalid shape combination | Dependent constraint | The handle pulls to the nearest valid value | Schema + recipe precondition | If invalid on load, default parameter + badge |
| Drawing wants a 16th color | 4-bit limit | Guidance in the picker | - | Suggestion to replace the least-used color |
| Name did not pass the filter | Inappropriate/personal data pattern | Client filter | docs/33 | The name is not saved, the emblem stays |
| Finish with orphan pieces | - | The button sleeps | Precondition | Blocker pictogram + camera focus |
| Undo stack corrupted | Version migration | Stack is version-tagged | On load | The stack is emptied (the creation is not affected) |
| Recycle Bin emptied early | Device clock moved forward | Cleanup only at cold start; skip if the clock went backward | - | It is still in the daily island backup (docs/39) |
| Disk full (draft/cache cannot be written) | Storage | Space check before writing | docs/39 | Thumbnail/baked cache is cleared; the draft has priority; persistent icon in the HUD |
| No worker / not supported | Old WebView | Capability check at launch | - | Sliced baking on the main thread (<= 4 ms per frame) |
| Bake result differs between devices | Floating point order | Step 8 quantization; fixed operation order | CI: byte-equality test on two platforms | Increase `bakerVersion` |
| A single corrupt piece | Corrupt save | Schema | On load | That piece is quarantined; the rest of the creation loads; support is recomputed |

---

## 6. Tests and acceptance criteria

**Unit**
- The `do` / `undo` pair of every command; every row in the compound command grouping table.
- Shape parameters: all parameter extremes of the 60 pieces produce the recipe without errors; dependent constraints pull to the nearest valid value.
- Blueprint encoding: canonical order; same creation -> same bytes; encode -> decode -> encode is byte-identical.
- At least 1 rejected sample for each of the 12 steps of the import validator.
- Drawing RLE: lossless round trip; 15-color limit.
- The 7 criteria of Creation Health: below/above the threshold.

**Property-based**
- Random command sequences: `undo o do = kimlik` (i.e. identity); the budget is never exceeded; in a saved creation an orphan piece is never found without the `orphan` mark.
- Random creations: baking is deterministic (two runs byte-identical); baked triangles <= source triangles; LOD1 <= 25% of LOD0; collision boxes cover all piece boxes.
- Random byte arrays are given as a blueprint code: never crashes, never writes partially.

**Bot / integration**
- "Load every Blueprint" (plan §9): all golden Blueprints + all catalog objects with a `sourcePlan`.
- 60 pieces x every rotation class x scale extremes are placed in the editor.
- Process kill after every editor command: the draft is complete at launch.
- Golden Blueprints from old versions are loaded in every build (backward compatibility).

**UI (Playwright)**
- The toolbars of the three tiers do not overflow on 6 screen sizes; Easy Build fits at 320 dp with 64 dp buttons.
- In the text-free build: the first creation flow (add piece, paint, rotate, Finish, emblem) is completed.
- Layout sweep: name field 24 graphemes + pseudo-long.

**Performance**
- §3.17.2 bake time table; docs/15 §6 validation times; 30 fps on the min device in the editor with 150 pieces + 8 motion nodes.
- Memory of a 200-step undo stack <= 1 MB.

**Playtest (G5 gate; plan §4.11)**
- (a) Ages 4-6: >= 4 of 5 children build something recognizable without help in 10 minutes in the text-free build and give it an emblem.
- (b) An adult makes a work that is not in the catalog in 30 minutes (>= 6 of 8 people).
- (c) Two players' works for the same Inspiration card are clearly different (5 cards x 2 players; 3 independent observers answer no to "are they the same?").
- No player experiences a loss that cannot be undone during the test.

---

## 7. Dependencies

| Document | Relationship |
|---|---|
| docs/15 | Space definition, validator, socket, snap, support graph |
| docs/16 | Island placement mode, decor catalog, objects with a `sourcePlan` |
| docs/18, docs/19 | Editor camera, gestures, touch targets, haptics |
| docs/10, docs/11, docs/65 | Workshop levels, research nodes (tool/family unlocks; full tree definition in docs/65) |
| docs/13 | T-shirt print, finishes |
| docs/22, docs/23, docs/24 | Special piece recipes and material costs, econ-sim |
| docs/26 | Island Notebook: creation page, Inspiration page |
| docs/20, docs/21 | NPCs and animals that use interaction points |
| docs/30, docs/31 | Share card, blueprint code share sheet |
| docs/33 | Name filter, word picker, visual UGC risk |
| docs/35 | Palette, pattern shader, minimum chamfer, emblem and icon language |
| docs/37, docs/38 | Triangle/draw call budgets, baked cache quota |
| docs/39 | Command log, draft, daily backup |
| docs/47 | Full schemas |
| docs/48 | Piece recipes, content validator, legacy mesh folder |
| docs/49 | Golden Blueprint files, property-based tests |

---

## 8. New constants (proposed)

Economy-related ones (E) are validated with `tools/econ-sim`, performance-related ones (P) with the synthetic island run, usability-related ones (U) with the G5 playtest.

| Constant | Value | Type | Note |
|---|---|---|---|
| Piece budget Workshop L3 / L4 | 80 / 120 | E | Plan value accepted in G0: L1 40 / L2 80 / L3 80 / L4 120 / L5 150 (this file is consistent) |
| Expanded piece multiplier | 4x | P | large works with modules |
| Baked LOD0 triangle cap | 80 x piece budget (L5: 12,000) | P | |
| LOD1 ratio | <= 25% | P | |
| Shadow proxy | <= 24 boxes | P | |
| `cost` formula | `ceil(tri/400) + 2 x çizim + 3 x hareket` (i.e. + 2 x draw calls + 3 x motion nodes) | P | Detail Points |
| Bake time targets | 150 / 600 / 1,500 ms | P | 40 / 150 / 300 pieces |
| Bake timeout | 5 s | P | |
| Occupancy voxel | 2 U (culling), 8 U (shadow) | P | |
| Buried face ray count | 26 directions | P | |
| Vertex quantum | 1/8 U | P | |
| Module: depth / external sockets / color remaps | 3 / 16 / 3 | U | |
| Behaviors per motion node | 2 | U | |
| Behavior speed/amplitude steps | §3.9 table | U | |
| `blink` max frequency | 1 Hz | accessibility | photosensitivity |
| Creation sound concurrency | 4 | P | with docs/34 |
| Particles per emitter | 12 | P | |
| Interaction points / creation | 4 | U | |
| Drawing: colors / brush thicknesses / stamps | 15 / 3-5-9 px / 24 | U | |
| Drawing: per player / per creation / max size | 200 / 8 / 2.5 KB | P | |
| Board undo | 30 strokes | U | |
| Canvas minimum side | 288 dp | U | |
| Saved palettes | 12 x 8 colors | U | |
| Pattern: types / sizes / angles | 5 / 4 / 4 | U | |
| Inspiration card deck | 40 subjects + 12 superlatives + 12x24x24 triples | U | |
| Card repeat exclusion | last 5 | U | |
| Emblem dictionary | 96 pictograms, 8 categories | U | with the icon dictionary (docs/35 §3.14) |
| Draft count (Free Workshop) | 8 | U | |
| Template shelf | 40 | U | |
| Draft snapshot interval | 10 s | P | with docs/39 |
| Precision nudge merge window | 600 ms | U | |
| Undo strip | last 12 steps | U | |
| Array / radial / path count | 2..24 | U | |
| Radial symmetry N | 2..12 | U | |
| Custom guides | 8 | U | |
| Blueprint envelope: QR threshold | 2,200 bytes | technical | QR version 40-M capacity is 2,331 bytes |
| Blueprint import caps | 64 KB envelope, 512 KB decompressed, depth 8, array 4,096 | security | |
| Absolute Blueprint cap | 300 pieces, 1,200 expanded | technical | consistent with v1.2 |
| `remap` chain length | 4 | technical | |
| `sourcePlan` piece cap | 40 | U | so it can be opened at Workshop L1 |
| Family distribution of the 60 pieces | 10 / 6 / 6 / 7 / 6 / 5 / 6 / 4 / 6 / 4 | content | the plan had only the total |
| Free / material-cost split | 44 / 16 | E | with K20 |
| Easy Build preset sizes | 16 | U | |
| Piece unlock sources | §3.22 tables | E | in the simulator with the target "an unlock every 5-10 minutes" |
| Shape parameter ranges | §3.6 dictionary | U | |
| Easy / Free / Master button size | 64 / 56 / 48 dp | U | with docs/19 |
