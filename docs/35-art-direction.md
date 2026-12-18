# 35 — Art Direction

> Scope: 1.0 — visual identity, palette, lighting, proportions, bevel rules, style validator, the entire icon system, icon lexicon, UI style. 1.1–1.2 — new theme palettes, Melody Box/Scene mode/Rule blocks icons. 1.5+ — icons for online concepts (an ID range reserved in the lexicon). 2.0 — biome palettes.

## 1. Purpose and principles

This document sets the rules for everything visible in the game. The team has no artist (plan §0); so the word "beautiful" is translated here into measurable rules. If code cannot measure a rule, that rule does not belong in this document.

Principles:

1. **One geometric language.** 3D objects, 2D icons and UI components share the same three things: rounded corners, two-tone fill, a light rim light. A child sees the bench in the world, the bench icon in the catalog and the box on the "store" button as members of the same family.
2. **Recipes, not drawings.** No visual is drawn by hand. Every model is a `packages/geo` recipe and every action icon is a `tools/icon-forge` recipe (K13). If a recipe breaks the rules, the build breaks.
3. **Icons are the primary language.** The game is played without text (K18). Icons are not "decoration"; they are the interface itself. Emoji, keyboard/Unicode symbols, icon fonts and stock icons are banned (K19).
4. **The four-year-old test.** If at least 4 out of 5 children aged 4–6 do not interpret an icon correctly, that icon does not ship (§3.13).
5. **Simple and elegant, not childish.** A saturation ceiling, a single accent color, plenty of whitespace. Not a garish toy shop, but a calm toy box made of clay and paper.
6. **Beauty within budget.** The cost of every visual decision fits the `docs/37` and `docs/38` budgets: one material family, one palette texture, no bloom.

## 2. Decisions

| Decision | Outcome in this document |
|---|---|
| K13 Procedural geometry | All models, LODs and icons are generated from recipes; the style validator measures the recipe output |
| K19 Icon rule | Three icon families, a banned-character lint, the icon lexicon (§3.14) |
| K18 Text-free playability | Every interface concept has a single icon; the icon depicts the action |
| K14 Target 4+ | Core icons on 64 dp buttons; child recognition test gate |
| K16 Day/night | Light and color curve table for the 4 day phases (§3.4) |
| K20 Creativity first | Full palette open from day one; the palette is the player's paint palette (§3.2) |
| K8 Integer coordinates | Proportion table in cells and sub-units (§3.5) |
| K2 Portrait orientation | UI components are dimensioned for a portrait phone (§3.15) |
| Plan §6 | Identity "clay and paper toy box", 12 hues x 4 values, cream background + coral accent |
| Plan §6.1 | 48-unit grid, 12 basic shapes, a single corner-radius family, quality gates |

Note: closed at G0: the icon lexicon is §3.14 of this document (plan §6.1); its machine-readable form is the `content/icons/lexicon.json` file.

## 3. Rules and flows

### 3.1 Visual identity: "clay and paper toy box"

| Property | Rule | Why |
|---|---|---|
| Material feel | Surfaces are matte clay; thin sheets (leaves, flags, signs, roof tiles) are thick paper/cardboard | Two material families are enough; neither is shiny |
| Gloss | Roughness 0.85–1.0; no specular reflection. Exception classes: water, glass, crystal, metal accents (roughness 0.35–0.6) | Shiny surfaces create noise on a small screen |
| Texture | No pattern textures. Color comes only from the palette atlas. Parametric patterns (stripes, dots, checks, waves) are generated in the shader | One material family, recoloring for free |
| Corners | No sharp edges; every edge is beveled (§3.6) | Toy feel, soft light breakup |
| Rim light | Top edges look light because of the bevel face normals; in addition, a fresnel-like rim light at 0.12 strength in the shader | The plan's "thin light-colored rim light" rule; separates the silhouette from the background |
| Asymmetry | Seeded deviation on organic objects (trees, rocks, bushes, clouds): +/- 4% in size, +/- 3° in tilt. No deviation on architecture and furniture | "Handmade" feel; risk of mechanical coldness (plan §14) |
| Chunkiness | Objects are 15% thicker than real proportions: legs, posts, stems, trunks | Miniature toy proportions, readable on a small screen |
| Minimum thickness | No part is thinner than 0.06 m (paper class 0.03 m) | Thin geometry shimmers at a distance |
| Silhouette | Every object is recognizable as a 64 px single-color silhouette; at most 3 hue families per object | Readability, palette discipline |
| Face | Dot eyes + expression texture on characters and animals; no nose, eyelashes or teeth | Plan §3.5; works with every outfit |
| Sense of scale | Narrow FOV (25°), slight vignette, optional tilt-shift (`docs/18`, `docs/31`) | Tabletop diorama |

Banned: realistic textures, noise textures, black outlines, pure black (#000000), pure white (#FFFFFF), neon colors, metallic chrome, lens flare, bloom, motion blur.

### 3.2 Palette

**Structure:** 12 hues x 4 values = 48 world colors. Values: D1 light (lit face, rim light), D2 base, D3 shadow (underside, second tone), D4 deep (recesses, dark accents). The same palette is the player's paint palette (K20: fully open from day one).

**Limits (checked by the style validator):**
- HSV saturation ceiling 0.65 (world colors). Ceiling for the interactive object band 0.73.
- HSV brightness floor 0.45 (for D4); no pure black or pure white.
- CIELAB L difference of at least 9 between D1–D2 and D2–D3; at least 12 between D3–D4.
- CIEDE2000 difference of at least 12 between the D2 values of neighboring hues.

**World palette (proposed; verified with the style validator and a color-blindness simulation, finalized at the G2 style approval):**

| # | Hue (ID) | D1 light | D2 base | D3 shadow | D4 deep | Typical use |
|---|---|---|---|---|---|---|
| 01 | Coral `coral` | #FFD9D0 | #FF9E8A | #E2705F | #A84A42 | roofs, flowers, accents |
| 02 | Apricot `apricot` | #FFE3C7 | #FFBE85 | #E8975A | #A66A40 | brick, tiles, fruit |
| 03 | Honey `honey` | #FFF1C2 | #FFD978 | #E0B354 | #9A7A3A | light, straw, sand |
| 04 | Sprout `sprout` | #EAF4C4 | #C7E07E | #9BBF4F | #688536 | young leaves, grass tips |
| 05 | Grass `grass` | #D3F0CC | #95D68F | #5FB066 | #3B7A47 | grass, tree canopies |
| 06 | Mint `mint` | #CFF3E4 | #8CDDBF | #55B797 | #337E69 | paint, fabric, greenhouse |
| 07 | Lagoon `lagoon` | #CDEFF2 | #84D5DE | #4BAEBB | #347985 | water, glass |
| 08 | Sky `sky` | #D3E6FB | #93C2F2 | #5B95D6 | #3B659C | sky, fabric, shadow tint |
| 09 | Lavender `lavender` | #E1DCFA | #B3A8EE | #8678CF | #574C96 | night, crystal, flowers |
| 10 | Lilac `lilac` | #F6D9EF | #E6A3D6 | #C071AF | #84477A | flowers, fabric, candy |
| 11 | Clay `clay` | #F3E2D3 | #D9B79A | #B0886A | #755641 | wood, soil, flowerpots |
| 12 | Pebble `pebble` | #F1EDE6 | #CFC8BD | #9A938A | #5E5952 | stone, metal, concrete |

**Auxiliary colors (outside the 48, in a separate region of the atlas):**

| Group | ID | HEX | Use |
|---|---|---|---|
| Interface | `ui.cream` | #FBF5EA | interface background |
| Interface | `ui.paper` | #FFFDF8 | cards, bottom sheets |
| Interface | `ui.line` | #E9DFCF | dividers, inactive borders |
| Interface | `ui.ink` | #4A3F3A | text, icon strokes (instead of pure black) |
| Interface | `ui.ink_soft` | #8C7F77 | secondary text, inactive icons |
| Interface | `ui.accent` | #E2705F | the single accent (Coral D3) |
| Interface | `ui.accent_soft` | #FFD9D0 | accent background (Coral D1) |
| Signal | `signal.valid` | #4FB86A | valid placement, confirm |
| Signal | `signal.warn` | #F2B632 | warning, soft collision |
| Signal | `signal.block` | #D9483F | blocked (hard collision, occupied, reserved, closed, off-island) |
| Signal | `signal.float` | #8E63D9 | floating / unsupported |
| Skin | `skin.01`–`skin.08` | #FCE3D1, #F6CFB4, #EAB894, #D9A078, #C0835C, #9F6845, #7C4F34, #5A3826 | character skin tones |
| Hair | `hair.01`–`hair.08` | #2F2A2A, #5B4034, #8A5A3C, #B9804C, #E2B872, #F3E1B5, #C8553D, #B9B4AE | natural hair tones; the 48 palette colors can also be chosen |
| Emissive | `emit.warm`, `emit.cool`, `emit.pink`, `emit.green` | #FFE9A8, #CFEBFF, #FFCCE3, #CFF7C9 | lit windows at night, lanterns, crystals |

The signal colors are a deliberate exception to the saturation ceiling; they are used only on ghosts, status pictograms and confirm/cancel buttons, never on world objects. `signal.block` and `ui.accent` are from the same hue family; to keep them apart, a blocked state is never conveyed by color alone (always shape + motion; §3.12), and the accent color is never used on a ghost.

**Interactive object band:** objects that react when tapped (buildings, resource nodes, furniture with an interaction point, NPCs) use a one-step more saturated version of the same hue: saturation +0.08, brightness unchanged. This is not a separate palette but a separate band in the atlas; if a recipe says `interactive: true`, the UV gets a vertical offset.

**Palette atlas layout** (a single texture, 256x256, 16x16 cells, each cell 16 px; 2 px bleed margin inside each cell, UVs point at the cell center; linear filtering, no mips):

| Region | Cell range (x, y) | Content |
|---|---|---|
| A | x 0–11, y 0–3 | 12 hues x 4 values, flat cells (row 0 = D1 ... row 3 = D4) |
| B | x 0–11, y 4–7 | the interactive band of the 12 hues (same layout, saturated) |
| C | x 0–11, y 8–11 | a continuous vertical ramp for the 12 hues (D1 -> D4; 16 px wide, 64 px tall): water depth, leaf base-to-tip, sky gradient |
| D | x 0–11, y 12–15 | theme override band: the 12x4 re-tinted by the active theme (snow, autumn, desert); for the default theme a copy of A |
| E | x 12–15, y 0–3 | skin 8 + hair 8 |
| F | x 12–15, y 4–5 | interface neutrals 7 + 1 empty |
| G | x 12–15, y 6 | signal colors 4 |
| H | x 12–15, y 7 | emissive colors 4 (the shader treats this row as emissive) |
| I | x 12–15, y 8–15 | reserved (future themes, event palettes) |

Rules:
- Recipes never write colors; they write IDs such as `palette("grass", 2)`; the compiler converts them to UVs. If a HEX value appears in a recipe, the style validator raises an error.
- Channels painted by the player (1–3 `colorChannel`) are stored in vertex data as a channel number; the color is read from a per-instance attribute (`docs/37` §3.4). Unlimited recoloring without changing the atlas.
- A theme change rewrites only region D (a 48-pixel update); nature assets point at D, player structures at A. This way a theme never disturbs the colors the player painted.
- The atlas file is not in the source tree; it is generated at build time from `content/style/palette.json`.

### 3.3 Light and shadow

| Element | Rule |
|---|---|
| Key light | A single directional sun/moon. Default direction: azimuth 315° (from behind the camera's left), elevation 50°. Shadows always fall toward the front right; as the camera rotates, the light stays fixed to the world |
| Ambient | Hemisphere light: sky color (top) + ground color (bottom). Ambient/sun ratio 0.55 during the day |
| Shadow color | Shadows are not black; they shift 35% toward Sky D4 |
| Shadow map | By profile: blob shadows / 1 cascade 1024 / 1 cascade 2048 (`docs/37`). The cascade is fitted to the island bounding box; PCF 3x3 filtering |
| Contact blob | Small objects and all characters: a soft elliptical blob under the base (an instanced quad), opacity 0.28, radius = footprint x 0.6. In the blob shadow profile this is the only shadow |
| Ambient occlusion | No real-time SSAO. Per-vertex occlusion is computed at bake time (creations and merged chunk meshes), strength 0.35 |
| Rim light | View-angle-dependent lighting at 0.12 strength in the shader, color = the hue's D1 value |
| Night lights | Light-emitting objects are not real light sources: an emissive palette cell + a fake light blob on the ground (an additive quad). Concurrent blob limit in `docs/37` |
| Post | Color curve (LUT, 16x16x16), vignette 0.18, optional tilt-shift (photo mode and the flagship profile only). No bloom, SSAO, SSR or motion blur |

### 3.4 Day phases

A 40-minute cycle (K16). Transitions between phases are a 45 s linear blend (light direction, colors, LUT weight). When a phase is chosen with the Sky Dial, the same transition plays in 2 s.

| Phase | Duration (`docs/08` §3.12) | Sun elevation / azimuth | Sun color | Sky top / horizon | Ambient ground | Fog | Sun strength | Emissive objects |
|---|---|---|---|---|---|---|---|---|
| Dawn `dawn` | 5 min | 18° / 100° | #FFD7B0 | #BFD9F2 / #FFE2CF | #E8D9C8 | #FFE9DA | 0.85 | turning off (one by one over 30 s) |
| Day `day` | 18 min | 50° / 315° | #FFF6E6 | #9CCBF5 / #E3F2FB | #DCE8D2 | #EAF4FB | 1.00 | off |
| Dusk `dusk` | 5 min | 14° / 250° | #FFB78F | #8FA6E0 / #FFC9A8 | #E3C9BE | #FFD6C2 | 0.80 | turning on (one by one, "Wow!" moment 8) |
| Night `night` | 12 min | 38° / 320° (moon) | #BFD0FF | #2E3A6B / #5A5C99 | #4B4F73 | #4A4F80 | 0.45 | on |

Night rule: the game always stays playable. The night LUT lowers brightness by at most 35%; the placement ghost, the selection ring and the interface are not affected by the night curve. At night, the darkest pixel of a world object cannot go below sRGB 40 (the validator measures it in a reference scene).

Weather (rain, snow, fog) modifies the phase table with multipliers: sun strength x 0.7, saturation x 0.85, fog density x 2. Details in `docs/08`, `docs/17`.

### 3.5 Proportion table

1 cell = 1 m = 16 sub-units (K8). All values are stored as ranges in the style validator's `proportions` rule.

| Element | Size | Tolerance |
|---|---|---|
| Character height | 1.20 m (2.5 heads) | fixed |
| Character head height | 0.48 m | fixed |
| Character shoulder width | 0.46 m | fixed |
| Child NPC height | 0.95 m (2.2 heads) | fixed |
| Door (opening) | 1.60 m height, 0.80 m width | +/- 0.10 |
| Floor height | 2.00 m | +/- 0.20 |
| Wall thickness | 0.25 m | 0.20–0.30 |
| Window sill height | 0.70 m | +/- 0.10 |
| Seat height | 0.35 m | +/- 0.05 |
| Table height | 0.55 m | +/- 0.05 |
| Counter height | 0.65 m | +/- 0.05 |
| Fence | 0.55 m | 0.45–0.70 |
| Street lamp | 1.90 m | 1.60–2.20 |
| Small tree / large tree | 1.8 m / 3.6 m | 1.4–2.4 / 3.0–4.5 |
| Bush | 0.6 m | 0.4–0.9 |
| Cat / dog / rabbit shoulder height | 0.30 / 0.40 / 0.25 m | +/- 0.05 |
| Building L1 roof height | at most 3.0 m | — |
| Building L5 roof height | at most 7.0 m | — |
| Smallest holdable object | bounding box with 0.25 m edges | lower bound |
| Chunkiness | thin limbs x 1.15 relative to real proportions | 1.10–1.25 |
| Head-body emphasis (animals) | the head is at least 45% of the body volume | lower bound |

Silhouette rule: each level of a building must have a silhouette area at least 20% larger than the previous one, or a different roofline (plan §3.4 "the silhouette changes"); this is a `docs/11` content rule, and its measurement is defined here: IoU <= 0.80 on the front-view binary mask.

### 3.6 Bevels and roundness

| Family | Radius | Use |
|---|---|---|
| P1 | 0.04 m | small object edges, paper edges (lower bound; plan "min 4 cm") |
| P2 | 0.08 m | furniture, structure parts, character accessories |
| P3 | 0.16 m | building bodies, large blocks, rocks |
| P4 | 0.32 m | very large masses, terrain edges, island shoreline |

- Selection rule: `r = nearest family value( clamp( short edge x 0.18, 0.04, 0.32 ) )`.
- On scaled primitive parts (FREE class), the bevel radius does not grow with the scale; the recipe is re-evaluated and the radius is picked from the family.
- Bevel segment count: LOD0 = 3, LOD1 = 1 (a single chamfer face), imposter = 0.
- Cylinder and sphere circumference segments: 10 at LOD0 if the diameter < 0.5 m, otherwise 16; LOD1 = 8.
- The inner corner (recess) radius is half of the outer corner.
- The player's "corner roundness" handle (plan §4.11) steps only through P1–P4 and "fully round".

### 3.7 Style validator (measurable rules)

Runs in step 5 of `pnpm content:build` and in Geo Studio. Level: H = breaks the build, U = warning (flagged on the contact sheet).

| Code | Rule | Measurement | Threshold | Level |
|---|---|---|---|---|
| S01 | No off-palette colors | every vertex UV is in a valid atlas cell | 100% | H |
| S02 | No raw HEX in recipes | source scan | 0 | H |
| S03 | Hue family count | distinct hues on the object (excluding player channels) | <= 3 (buildings <= 4) | H |
| S04 | Saturation ceiling | HSV S during atlas generation | <= 0.65 (interactive <= 0.73) | H |
| S05 | Minimum bevel | unbeveled convex edge length / total | 0 | H |
| S06 | Bevel family | the radius used is in the P1–P4 set | 100% | H |
| S07 | Minimum thickness | thinnest cross-section | >= 0.06 m (paper class >= 0.03) | H |
| S08 | Proportion table | §3.5 ranges (tagged dimensions) | within range | H |
| S09 | Triangle budget | LOD0 triangle count | small <= 300, medium <= 800, large <= 2,000, building <= 6,000 | H |
| S10 | LOD1 ratio | LOD1 / LOD0 triangles | <= 0.40 | H |
| S11 | Silhouette readability | filled area / bounding box on a 64 px binary mask | 0.25–0.85 | U |
| S12 | Pivot | bottom center, y = 0 | exact | H |
| S13 | Footprint fit | the mesh base is inside the declared footprint | overflow <= 1 sub-unit | H |
| S14 | Coplanar faces | two overlapping faces on the same plane | 0 | H |
| S15 | Degenerate triangles / NaN | area < 1e-6 or non-finite value | 0 | H |
| S16 | Normal consistency | inward-facing faces | 0 | H |
| S17 | Asymmetry limit | organic deviation | size <= 4%, tilt <= 3° | U |
| S18 | Interactive band | band B used if `interactionPoints` is non-empty | mandatory | H |
| S19 | Emissive area | surface pointing at emissive cells / total surface | <= 12% | U |
| S20 | Level silhouette difference | front-mask IoU of consecutive building levels | <= 0.80 | H |
| S21 | Night readability | darkest object pixel in the reference night scene | >= sRGB 40 | U |
| S22 | Material class | roughness within the allowed range | per class | H |
| S23 | Icon-model match | the object icon was generated from the current mesh hash | equal | H |

Human gate: for every new recipe family an automatic contact sheet (8 angles x 2 phases x silhouette) is generated; at G2 the product owner approves the first 20 objects. Approved sheets become visual regression references (pixel difference > 2% -> review).

### 3.8 Icon system: three families

| Family | For | How it is generated | Output | Example |
|---|---|---|---|---|
| 1. Object icon | items, materials, buildings, outfits, animals, currencies, parts | a render of the actual model with fixed lighting/angle (`tools/thumb-baker`) | 256 px PNG atlas (128 and 64 px downscales) | bench, wood, Coins |
| 2. Action icon | verbs, tools, navigation, settings, categories | `tools/icon-forge` shape recipe | SVG + animation definition | rotate, duplicate, Build |
| 3. Status pictogram | why/in what state something is | icon-forge, a looping scene of 2–4 shapes | SVG + loop definition; stamped onto a quad in the world | INTERSECTING, locked, new |

Family 1 render rule: camera pitch 35°, yaw 35° (front-left-top of the object), orthographic, the object fitted to 82% of the frame, lighting at the §3.3 daytime values, transparent background, a contact blob underneath, a 2 px cream outer halo. Currency and material icons are also renders of real 3D models (Coins = a thick clay coin, Inspiration = a glowing drop, Pearls = a pearl inside an open oyster). Color variants are not tinted at runtime; when the player's color changes, the thumbnail is rebaked and cached (`docs/38`).

Selection rule: if the concept is a **thing**, family 1; if it is an **action**, family 2; if it is a **state**, family 3. If a family 2 icon needs an object inside it, the object's **motif** (§3.9 motif table) is used, not the real render.

### 3.9 Action icon drawing grammar

**Grid (unit = 1/48 of the grid):**

| Zone | Size | Rule |
|---|---|---|
| Canvas | 48 x 48 | the icon's bounding box |
| Safe area | 40 x 40 (4-unit margin) | no shape may leave it (during animation it may extend to the canvas edge) |
| Key shapes | circle diameter 36, square 32 x 32, landscape 40 x 28, portrait 28 x 40 | the main mass sits in one of these; optical weight is equalized |
| Alignment | all coordinates and sizes are multiples of 1 unit; centers may sit on 0.5 units | no blur at 24 px |
| Optical center | the mass centroid deviates from the canvas center by at most 1.5 units | does not look off-center inside a button |

**12 basic shapes (no other shapes; the code name is used in recipes):**

| # | Shape | Code | Parameters | Typical role |
|---|---|---|---|---|
| 1 | Rounded box | `rbox` | width, height, corner radius | block, paper, panel, body |
| 2 | Capsule | `capsule` | length, thickness, angle | line, arm, handle, rod |
| 3 | Disc | `disc` | diameter | head, dot, button, sun |
| 4 | Ring | `ring` | outer diameter, thickness | hoop, lens, target |
| 5 | Arc | `arc` | radius, angle range, thickness (rounded ends) | rotation, smile, ripple |
| 6 | Drop | `drop` | height, width, angle | water, flame, pin, location |
| 7 | Arrow | `arrow` | shaft length, thickness, head width, curvature | direction, motion |
| 8 | Wedge | `wedge` | base, height, corner radius (rounded triangle) | roof, mountain, arrowhead, play |
| 9 | Leaf | `leaf` | length, width, angle (a lens from two arcs) | leaf, eye, feather, wing |
| 10 | Burst | `burst` | lobe count 4–8, outer diameter, inner diameter (rounded lobes) | sparkle, flower, gear, star |
| 11 | Wave | `wave` | length, amplitude, period, thickness | water, sound, fabric, wind |
| 12 | Dome | `dome` | diameter, cut ratio (truncated circle) | hill, hat, bowl, body |

**Composition operations:** stacking (z order), mask clipping (one shape stays inside another), knockout (leaving a 2-unit cream gap around a shape for an "in front" feel), repetition (linear/radial arrays). Creating new free-form shapes through boolean unions is banned.

**Stroke, fill, rim light:**

| Rule | Value |
|---|---|
| Fill | every shape is two-tone: base tone (palette D2) + shadow tone (D3). The shadow covers the bottom 35% of the shape, and the dividing line is tilted 12° from horizontal (light from the top left) |
| Rim light | an arc 1.5 units thick in the D1 tone along the top-left inner edge of the shape; 25–30% of the perimeter; rounded ends |
| Stroke width | a single width: 4 units (`capsule`, `arc`, `ring`, `arrow` shaft, `wave`). Rounded ends and joins. No second width |
| Outer outline | none. Separation comes from tone difference and a 2-unit gap |
| Smallest detail | 3 units (1.5 px at 24 px). Smaller details are hidden automatically in the 24 px render (`minSize` field) |
| Minimum gap between shapes | 2 units |
| Shape count | 2–7 shapes per icon; a recipe with more than 7 is rejected |
| Color | at most 2 hue families per icon + `ui.ink` + `ui.paper`. The primary object is in a clay tone or the concept's natural color; an arrow indicating direction/motion is always `ui.accent` |
| Direction | actions flow left to right (mirroring rule for RTL languages: `docs/45` §3.9). Light always comes from the top left; light is not mirrored in mirrored icons |
| Banned | conveying meaning with letters, digits, punctuation or hand gestures (thumbs up etc.), culture-specific symbols (including the heart; for favorites, the `icon.act.favorite` star-flower is used), gradients, transparency (except for states), oblique perspective |

**Corner radius family (icons):** 2, 4, 8, 12 units and "fully round". For `rbox`, chosen by the short edge: <= 8 units -> 2; <= 16 -> 4; <= 28 -> 8; larger -> 12. A `wedge` corner is always 2 or 4.

**Shared motifs (referred to by name in the lexicon; each is a fixed recipe):**

| Motif | Recipe |
|---|---|
| Block | `rbox` 20 x 20, corner 4, clay tone, two-tone + rim light. The game's "structure part" symbol |
| Small block | `rbox` 12 x 12, corner 2 |
| Figure | `disc` diameter 12 (head, neutral skin tone: clay D1) + below it a `dome` diameter 18, cut 0.55 (body, coral). No face |
| Hand | `rbox` 12 x 12 corner 4 (palm) + an upright `capsule` 14 x 6 on top (index finger) + a `capsule` 8 x 5 at the side (thumb); cream fill, `ui.ink_soft` shadow. Same as the tutorial finger ghost |
| Paper | `rbox` 26 x 32, corner 4, `ui.paper` + pebble shadow |
| Island | `dome` diameter 36, cut 0.35, inverted (lower mass, clay) + on top an `rbox` 36 x 8 corner 4 (grass) |
| House | `rbox` 24 x 18 corner 4 (body, clay D1) + on top a `wedge` base 30, height 14 (roof, coral) + `rbox` 6 x 9 corner 2 (door) |
| Box | `rbox` 28 x 20 corner 4 (toy box, apricot) + on top an `rbox` 32 x 6 corner 2 (lid) |
| Sparkle | `burst` 4 lobes, outer diameter 10, inner diameter 3, honey tone |
| Motion trail | 2–3 `capsule` 6 x 2, arranged opposite to the direction of motion, `ui.ink_soft` |

### 3.10 Confirm, cancel and culture-neutral symbols

Plan §5.4: confirm/cancel is conveyed by the color + shape + motion triad.

| Concept | Color | Button form | Inner shape | Motion | Position |
|---|---|---|---|---|---|
| Confirm | `signal.valid` | circle, diameter 64 dp | a short + a long `capsule` (an angled hook) | hops vertically twice like a nod; if there are enough resources, a light hop every 2 s | at the end of the reading direction (LTR: right) |
| Cancel | `ui.ink_soft` background, `signal.block` inner shape | rounded square, 48 dp | two crossed `capsule`s | shakes horizontally twice | at the start of the reading direction (LTR: left) |

Confirm is always larger than cancel. In the "sleeping" state (missing resources), confirm loses 60% saturation, tilts 4° to the side and does not move.

### 3.11 Animated icon rules

Every action icon is a state machine. The first frame is always the static icon itself; the icon is complete even if the animation does not play.

| State | Trigger | Behavior | Duration |
|---|---|---|---|
| `idle` | default | static | — |
| `press` | finger down | the whole icon squashes to 0.92, springs back on release | 80 ms down, 220 ms back |
| `act` | tap completed | the icon animates the action once (rotate rotates, duplicate pops out the second shape) | 300–600 ms |
| `hold` | 350 ms press-and-hold | the action plays in a loop + an enlarged version in a 96 dp preview bubble above the button; if voice guidance is on, the concept's name is spoken (`docs/34`) | 1.2 s loop |
| `attention` | the system suggests it (tutorial, enough resources) | a 6-unit hop + soft landing every 2 s | 400 ms |
| `sleep` | unavailable | saturation -60%, tilted 4°, motionless; on tap a "why" pictogram (missing/locked) appears | — |
| `on` / `off` | toggle buttons | a 200 ms transition between two static poses; in the "on" pose the icon is filled and highlighted, in "off" it is faded without outline + there is no crossing `capsule` (a slash only for established concepts such as "sound off") | 200 ms |

Rules:
- Animation only changes shape parameters and transforms (position, rotation, scale, opacity); it cannot add new shape types. At most 4 shapes move at the same time.
- Curves: entry "elastic finish" (8% overshoot), exit cubic ease. Duration limit: `act` <= 600 ms; no icon animation blocks input.
- Animation **shows** the icon's meaning, it does not decorate it: if the concept has no motion (e.g. a category), `act` is just 1 hop.
- With the reduced motion setting (`docs/44`): `press` becomes an opacity change; `act` is a crossfade between two frames (start and end pose); `attention` does not hop, a highlight ring appears; the `hold` preview bubble shows two static frames.
- Runtime: SVG nodes + Web Animations; no per-frame JS. At most 6 icons animating on screen at once (`docs/37` DOM budget).
- Blinking: no icon blinks faster than twice per second.

### 3.12 Status pictograms

A status pictogram is a **scene**: 2–4 shapes, a 1.2–2.0 s loop. In the world it sits above the object as a 72 dp quad, in the interface as a 32–48 dp badge. A pictogram in the world has a 2-unit cream outer halo and a `ui.paper` disc behind it (readable on any background). Each state's sound and haptic pattern are mapped in `docs/34` §3.7.

**The placement validator's 10 states** (plan §4.3; ghost color + ground marker + pictogram together):

| State | Ghost color | Ground marker | Pictogram scene (shapes and loop) |
|---|---|---|---|
| VALID | `signal.valid` | base glow (soft ring) | No pictogram; the object "settles" once: squashes to 0.94 and back, a `ring` expands and fades at the base |
| WARNING (path narrowing) | `signal.warn` | narrow-passage cells dotted | A Figure between two Blocks; the blocks move 2 units closer, the Figure hunches its shoulders (the `dome` width shrinks), then opens up. Loop 1.6 s |
| WARNING (budget 90%) | `signal.warn` | — | Box motif, a Small block drops in from above; the box's fill line (masked `rbox`) has risen to the brim and the lid trembles 2 units. Loop 1.6 s |
| OVERLAPPING | `signal.warn` | overlapping area dotted | A `disc` (mint) and an `rbox` (honey) half overlapping; the intersection in a light tone; both move 2 units closer and apart. Loop 1.8 s |
| INTERSECTING | `signal.block` | intersecting volume cross-hatched | Two Blocks come from opposite sides, collide in the middle (both squash to 0.85), 3 `capsule` impact marks appear between them, they bounce back. Loop 1.4 s |
| OCCUPIED | `signal.block` | occupied cells hatched | A Block sitting on a ground square (`rbox` 28 x 8); a second Block drops from above, touches the first and hops back up. Loop 1.4 s |
| RESERVED | `signal.block` | a fence around the reserved cell | Three upright `capsule`s (stakes) + two horizontal `capsule`s (rails) = fence; a dotted square ground behind it; the fence sways 1 unit left-right. Loop 2.0 s |
| BLOCKED | `signal.block` | dashed line from the door to the object | House motif (door visible) + a Block in front of the door + a Figure walks to the door, bumps into the Block, steps back; the dashed `capsule` path between the door and the Figure blinks. Loop 1.8 s |
| OUTSIDE_ISLAND | `signal.block` | the island boundary line glows | The edge of the Island motif + a Block outside the edge; no ground under the Block, two `wave`s (fog) drift around it; when the Block is pushed toward the edge it slides back. Loop 1.8 s |
| FLOATING | `signal.float` | a ring at the object's projection | A Block in the air; a 3-segment dashed vertical line from it down to a ground line (`capsule` 28 x 4); the Block hovers 2 units up and down. Next to it the fix button `icon.fix.drop` |
| UNSUPPORTED | `signal.float` | a blinking dot at the broken connection point | A Block on the ground + a second Block (purple) beside it with a 3-unit gap; a `disc` diameter 5 blinks in the gap (1.5 Hz); the second Block trembles slightly. Fix buttons `icon.fix.support`, `icon.fix.drop` |

Color-blindness safeguard: red states are distinguished by the direction of motion (collision, bounce back), purple states by vertical hovering, yellow states by moving closer and apart; the three groups are distinguishable in grayscale too. Ground markers: hatched (red), dotted (yellow), dashed (purple), solid glow (green).

**General status pictograms** are defined in the lexicon with `icon.st.*` IDs (§3.14 group M).

### 3.13 Icon quality gates

An icon cannot enter the lexicon as `approved` until it passes all of the following.

| Gate | Method | Threshold | Automated? |
|---|---|---|---|
| Q1 Readability render | raster at 24, 32, 48, 64 px; details below `minSize` hidden at 24 px | at 24 px the main mass area is >= 30% of the canvas; the thinnest visible line >= 1.5 px | yes |
| Q2 Silhouette test | single-color fill binary mask; compare with the silhouettes of the other icons in the lexicon | silhouette IoU with the nearest neighbor <= 0.70 (centroids aligned, 32 x 32) | yes |
| Q3 Distinctiveness matrix | for every icon pair, similarity = 0.6 x silhouette IoU + 0.4 x (1 - orientation histogram distance); also measured against the mirrored version | <= 0.62 for all pairs; <= 0.50 for pairs **shown together on the same screen** (`coOccurs` list) | yes |
| Q4 Color blindness | protanopia, deuteranopia, tritanopia simulation + grayscale | CIEDE2000 >= 15 between the two main tones within an icon; status color pairs >= 20; Q3 passes again in grayscale | yes |
| Q5 Background | render on cream, paper, dark theme, day world, night world | icon-background contrast >= 3:1 (main mass) | yes |
| Q6 Grammar | §3.9 rules: shape count, grid alignment, corner family, single stroke width, banned shapes | 0 violations | yes |
| Q7 Lexicon consistency | one concept = one icon; one icon = one concept; unused/undefined IDs | 0 violations | yes |
| Q8 Animation | first frame = static icon; duration and moving-shape limits; a reduced-motion counterpart exists | 0 violations | yes |
| Q9 Banned characters | emoji/symbol Unicode ranges in source, content and language files | 0 | yes (lint) |
| Q10 Child recognition test | the protocol below | >= 4 of 5 children correct | human |
| Q11 Product owner approval | contact sheet (4 sizes x 5 backgrounds x animation strip) | approval | human |

**Child recognition test protocol (Q10):**

1. Participants: 5 children aged 4–6 who cannot read and have not seen the game before; a parent present. A session lasts at most 15 minutes, at most 20 icons. No personal data is recorded; only age (years) and the answer code.
2. Setting: a test build on a real device (`empty` language pack, voice guidance off). The icon is shown in its real context (toolbar, ring menu), not on its own as a card.
3. Two question types:
   - **Guess:** "What happens when you press this?" The child explains in words or shows with their hands.
   - **Find:** "I want to rotate this, which one would you press?" (chooses from 4–6 icons.)
4. The observer gives no hints and does not correct; the answer is coded: D (correct), Y (close: right family but a different action), H (wrong), B (blank). Hesitation > 5 s is noted separately.
5. The static icon is asked first; if the answer is H/B, the child taps the icon, the `act` animation plays and the question is repeated. Passing on the static icon is class "A", passing with the animation is class "B".
6. Pass: >= 4 of 5 children answer D on the guess or find question. Core icons (`core: true` in the lexicon, about 40) must pass in class A; the others may pass with B.
7. A failing icon is redesigned and retested with **different** 5 children (learning effect). For a concept that fails two rounds, the flow is questioned rather than the icon (is the concept suitable for 4-year-olds, should the tool move to the Free/Master tier).
8. Tier exemption: icons that appear only in the Master Build tier (`tier: master`) are tested with 5 children aged 7–10 + 3 adults using the same protocol.
9. Records: the icon ID, recipe version, round and result distribution are entered in the `docs/50` test log; the `childTest` field in the lexicon is updated.

### 3.14 Icon lexicon (1.0)

Rules:
- Each row is one concept, one icon. ID format `icon.area.name`. An ID is never reused.
- "Family" column: 1 = object render, 2 = action icon, 3 = status pictogram.
- Shape names in recipes are the 12 shapes and the motifs in §3.9. An "Arrow" is always `ui.accent`.
- The Animation column describes the `act` state; `hold` is a loop of the same motion.
- Core icons (Ç) are used on 64 dp buttons and must pass Q10 in class A.
- Machine form: `content/icons/lexicon.json` (§4.3). Any difference between this table and the file is a validator error.

**A. Main navigation and HUD**

| # | ID | Concept | Family | Shape recipe | Animation |
|---|---|---|---|---|---|
| 1 | `icon.nav.build` (Ç) | Build | 2 | A Block on the Island motif; a Small block in the air above the Block | The Small block drops and lands on the Block with a "pop" (squash 0.9) |
| 2 | `icon.nav.me` (Ç) | Me | 2 | A Figure big enough to fill the canvas (head diameter 16, body diameter 28); a `dome` of hair on the head | The Figure waves: a `capsule` arm comes out from the side of the body and waves twice |
| 3 | `icon.nav.book` (Ç) | Notebook (Island Notebook) | 2 | Two `rbox` 17 x 28 side by side with a 2-unit spine gap in the middle (an open notebook, paper tone); a Sparkle on the left page, a `leaf` on the right page | The right page turns to the left (its width shrinks to 0 and reopens) |
| 4 | `icon.nav.world` (Ç) | World | 2 | Three small Island motifs (diameter 14) in a triangle; two `wave`s between them | The islands rise and fall slightly in turn (like a wave) |
| 5 | `icon.hud.photo` (Ç) | Photo mode | 2 | `rbox` 36 x 26 corner 8 (body, sky tone) + a `ring` diameter 18 in the middle + a `disc` diameter 8 inside it (lens) + an `rbox` 8 x 4 at the top left (shutter) | The lens closes to 0.8 and opens, the canvas flashes cream for 80 ms |
| 6 | `icon.hud.profile` | Profile menu | 2 | A head-and-shoulders cutout of a Figure inside a `ring` diameter 38 (mask-clipped) | The ring expands to 1.08 once |
| 7 | `icon.hud.quest` (Ç) | Quest bubble | 2 | `rbox` 36 x 28 corner 12 (bubble, paper) + a `wedge` tail at the bottom left + a `ring` progress ring inside (the goal image is placed inside at runtime) | The bubble swells and settles; the progress `arc` fills |
| 8 | `icon.hud.level` (Ç) | Island Level | 2 | Island motif + a `capsule` pole and a `wedge` flag (coral) on top; 3 `disc` step dots below | The flag waves (the `wedge` tip moves 2 units) |
| 9 | `icon.hud.cp` | Liveliness Points | 2 | A pair of `leaf`s (a sprout) coming out of a `capsule` stem + a Sparkle at the top | The leaves open (angle 20° -> 45°), the Sparkle spins |
| 10 | `icon.hud.detail_budget` | Detail Points gauge | 2 | Box motif; inside, a masked `rbox` showing the fill level (grass; honey at 90%) | The fill line flows to the new value |
| 11 | `icon.nav.shop` | Store (parent area) | 2 | `rbox` 32 x 20 counter + three `dome` awning slices on top (alternating coral/paper) | The awning slices puff up in turn |
| 12 | `icon.nav.settings` | Settings | 2 | `burst` 8 lobes, outer diameter 34, inner diameter 22 (gear, pebble) + a `disc` diameter 10 hole in the middle | The gear rotates 45° |
| 13 | `icon.nav.parent_gate` | Parent gate | 2 | A large Figure (head 12) + a small Figure beside it (head 8); an `rbox` 40 x 6 door threshold in front of them | The large Figure takes a step forward, the small one stays put |
| 14 | `icon.nav.back` | Back (previous screen) | 2 | A single Arrow pointing left, straight shaft 22, head 14 | The arrow slides 4 units left and back |
| 15 | `icon.nav.close` | Close panel | 2 | `rbox` 32 x 20 corner 8 (bottom sheet, paper) + a short Arrow pointing down above it | The sheet slides 6 units down |
| 16 | `icon.nav.island_home` | Return to the island | 2 | Island motif + a small version of the House motif on top (width 16) | The house hops slightly |
| 17 | `icon.nav.workshop_editor` (Ç) | Enter the Creation Editor | 2 | `rbox` 36 x 8 workbench + a Block on it and an `rbox` hammer head with a `capsule` handle leaning against it | The hammer strikes the Block once, a Sparkle pops out |

**B. Basic actions**

| # | ID | Concept | Family | Shape recipe | Animation |
|---|---|---|---|---|---|
| 18 | `icon.act.confirm` (Ç) | Confirm | 2 | `signal.valid` `disc` diameter 40 + inside, a short `capsule` (10) and a long `capsule` (20) joined at a corner, paper tone | Hops vertically twice (a nod) |
| 19 | `icon.act.cancel` (Ç) | Cancel | 2 | `rbox` 36 x 36 corner 12 (`ui.line`) + two crossed `capsule`s 22 inside (`signal.block`) | Shakes horizontally twice |
| 20 | `icon.act.undo` (Ç) | Undo | 2 | `arc` radius 14, 270° (opening counterclockwise) + a `wedge` arrowhead at its end pointing left-down; a Small block in the middle | The arc winds back, the Small block slides 4 units left |
| 21 | `icon.act.redo` (Ç) | Redo | 2 | The mirror of #20 (arc clockwise, arrowhead on the right) + a Small block in the middle | The arc winds forward, the Small block slides right |
| 22 | `icon.act.delete` (Ç) | Delete | 2 | A Block split into three pieces (three Small blocks with 3-unit gaps) + a `wave` dust cloud below | The pieces scatter outward, shrink and fade |
| 23 | `icon.act.stash` (Ç) | Stash (put in inventory) | 2 | Box motif (lid open, tilted 30°) + a Block above it + a short Arrow pointing down | The Block drops into the box, the lid closes |
| 24 | `icon.act.recycle_bin` | Recycle Bin | 2 | `rbox` 24 x 26 corner 4 (basket, pebble) with a wide mouth `rbox` 30 x 5 on top + three upright `capsule` grooves on the body + the corner of a Small block sticking out | The basket wobbles, the Small block peeks up |
| 25 | `icon.act.restore` | Restore (from the bin) | 2 | The #24 basket + a Block rising out of it + an Arrow pointing up | The Block comes out of the basket and lands on the right |
| 26 | `icon.act.what_is_this` | What is this (press-and-hold hint) | 2 | Hand motif + two concentric `arc`s at the fingertip (ripple) | The rings expand and fade |
| 27 | `icon.act.more` | More tools | 2 | Three `disc`s diameter 8 in a horizontal row (clay, coral, mint) | The dots hop in turn |
| 28 | `icon.act.search` | Search | 2 | `ring` diameter 24 thickness 4 + a 45° `capsule` handle 14 at the bottom right | The magnifier draws a small circle |
| 29 | `icon.act.filter` | Filter | 2 | Three horizontal `capsule`s (40, 28, 16) stacked, centered (a funnel) | A `disc` drops from above, filters through the lines and shrinks |
| 30 | `icon.act.favorite` (Ç) | Favorite | 2 | `burst` 5 lobes, outer diameter 36, inner diameter 18 (star-flower, honey) | Filled when on; on tap it grows to 1.2 and settles, scattering 3 Sparkles |
| 31 | `icon.act.recent` | Recently used | 2 | Three Blocks staggered one behind another (the back one faded, the front one filled) + a short `arc` curling to the left | The blocks swap order toward the front |
| 32 | `icon.act.share` | Share externally (parent-gated) | 2 | Paper motif (a small Island motif inside) + an Arrow going out to the top right | The paper flies 6 units to the top right |
| 33 | `icon.act.snapshot_backup` | Take a snapshot backup | 2 | Island motif + a faded second copy of the same island behind it (offset 4 units) | The copy separates from the island and settles behind |
| 34 | `icon.act.export` | Export my island | 2 | A small Island motif inside the Box motif + an Arrow going out of the box to the right | The box slides right |
| 35 | `icon.act.import` | Import | 2 | Box motif + an Arrow entering the box from the left + a small Island motif above the box | The island rises out of the box |
| 36 | `icon.act.play_preview` | Preview / play | 2 | `wedge` pointing right, base 26, corner 4 (coral) | The wedge is pushed 3 units right and back |
| 37 | `icon.act.skip` | Skip (tutorial, animation) | 2 | Two `wedge`s pointing right one after the other + an upright `capsule` on the right | The wedges slide right |
| 38 | `icon.act.repeat_help` | Show again | 2 | Hand motif + a 300° `arc` around it with an arrowhead | The arc goes around once |

**C. Placement and editing tools**

| # | ID | Concept | Family | Shape recipe | Animation |
|---|---|---|---|---|---|
| 39 | `icon.edit.move` (Ç) | Move | 2 | Block + four short arrowheads (`wedge`) pointing in four directions, 3 units away from the Block | The Block slides 5 units right and back |
| 40 | `icon.edit.rotate` (Ç) | Rotate | 2 | Block + a 250° `arc` radius 19 around it with an arrowhead at its end | The Block and the arc rotate 90° together |
| 41 | `icon.edit.scale` | Scale | 2 | A Small block at the bottom left + the faded outline of a Block growing from the same corner + a diagonal double-headed Arrow | The Small block grows into the Block and shrinks back |
| 42 | `icon.edit.duplicate` (Ç) | Duplicate | 2 | Block + a second Block behind it offset 6 units to the top right (D1 tone) | The second Block comes out of the first and slides into place |
| 43 | `icon.edit.mirror` | Mirror | 2 | A row of upright dashed `capsule`s in the middle (mirror axis) + a `wedge` on the left (pointing left) + its mirror on the right (faded) | The left wedge flips over the axis |
| 44 | `icon.edit.group` | Group | 2 | Two Small blocks + a `disc` side by side; a dashed `rbox` frame 38 x 30 with rounded corners around them | The three shapes move closer, the frame closes |
| 45 | `icon.edit.ungroup` | Ungroup | 2 | The #44 frame split into two parts (6-unit gap in the middle) + the shapes shifted outward | The shapes spread outward |
| 46 | `icon.edit.lasso` | Lasso multi-select | 2 | A dashed closed ring-like loop (8 `capsule` segments) with two Small blocks inside + a `capsule` rope end hanging from the loop | The loop is drawn closed |
| 47 | `icon.edit.add_select` | Add to selection | 2 | A Small block + a second Small block beside it + `ring` segments enclosing both; above the second block, an upright and a horizontal `capsule` (a plus shape, not crossed diagonally) | The second block enters the ring |
| 48 | `icon.edit.align` | Align | 2 | An upright `capsule` 36 on the left (alignment line, `ui.ink_soft`) + three horizontal `rbox`es leaning against it (lengths 28, 18, 22) | The blocks slide left and settle on the line |
| 49 | `icon.edit.distribute` | Distribute evenly | 2 | Three Small blocks in a row; two equal short double-headed Arrows between them | The middle block slides to the center |
| 50 | `icon.edit.height` (Ç) | Height | 2 | Block + an `rbox` 30 x 4 ground below it + a vertical double-headed Arrow on the left | The Block rises 6 units and comes back down |
| 51 | `icon.edit.layer` | Placement layer | 2 | Three `rbox` 30 x 8 corner 4 stacked and staggered (grass, rug, object tones) | The middle slab slides out and moves to the top |
| 52 | `icon.edit.copy` | Copy | 2 | Block + Hand motif above it (holding) + a faded trace of the Block on the ground | The hand lifts a copy of the Block |
| 53 | `icon.edit.paste` | Paste | 2 | Hand motif + a Block below it + a short Arrow pointing down + a dotted square on the ground | The hand drops the Block onto the square |
| 54 | `icon.edit.color` (Ç) | Color | 2 | `drop` height 30 (coral) + three `disc`s diameter 8 below it (mint, honey, sky) | The drop falls, the dots light up in turn |
| 55 | `icon.edit.pattern` | Pattern | 2 | `rbox` 32 x 32 corner 8, split into four: striped (`capsule`s), dotted (`disc`s), checked, wavy (`wave`) | The quadrants are highlighted in turn |
| 56 | `icon.edit.surface` | Surface finish (Art Studio) | 2 | Block + an `rbox` cover (different tone) pulled halfway over it, its end a curled `arc` | The cover wraps the whole Block |
| 57 | `icon.edit.eyedropper` | Eyedropper | 2 | A 45° `capsule` tube 26 x 8 + a `wedge` tip at its end + a `disc` bulb on top; a small `drop` under the tip | The drop is drawn into the tube, the tube takes on that color |
| 58 | `icon.edit.lock` | Lock | 2 | `rbox` 24 x 18 corner 4 (body, honey) + a 180° `arc` radius 8 on top (shackle) + a `disc` diameter 5 on the body | The shackle drops and closes |
| 59 | `icon.edit.hide` | Hide / show | 2 | A horizontal `leaf` 36 x 20 (eye) + a `disc` diameter 10 in the middle; in the closed pose a downward `arc` replaces the `leaf` | The eye closes/opens |
| 60 | `icon.edit.symmetry` | Symmetry mode | 2 | A straight upright `capsule` 36 in the middle + a Small block appearing on each side at the same time (equal distance) | Both blocks slide outward from the axis at the same time |
| 61 | `icon.edit.radial_symmetry` | Radial symmetry | 2 | A `disc` diameter 6 in the middle + 6 Small blocks arranged radially around it (diameter 30) | The blocks appear in turn |
| 62 | `icon.edit.array` | Array duplicate | 2 | Four Small blocks evenly spaced in a row, fading from left to right + an Arrow pointing right below | The blocks pop out from left to right in turn |
| 63 | `icon.edit.path_array` | Duplicate along a path | 2 | A `wave` of length 40 (path, `ui.ink_soft`) + four evenly spaced `disc`s diameter 7 on it | The dots slide along the path |
| 64 | `icon.edit.guides` | Guide lines | 2 | One vertical and one horizontal row of dashed `capsule`s intersecting + the corner of a Small block at the intersection | The lines slide toward the block and align |
| 65 | `icon.edit.magnet` (Ç) | Magnet (snap) | 2 | `arc` 180° radius 14 thickness 8 (horseshoe, coral) with two `rbox` 8 x 6 (pebble) at its ends + a Small block in front of the ends | The Small block is pulled to the magnet and sticks |
| 66 | `icon.edit.grid` | Grid step | 2 | A 3 x 3 dot grid of `disc`s diameter 4 + a Small block sitting on one dot | The block jumps to a neighboring dot |
| 67 | `icon.edit.angle_snap` | Angle step | 2 | Two `capsule`s meeting at a corner (horizontal and 45°) + an `arc` between them | The slanted capsule steps 45° -> 90° |
| 68 | `icon.edit.nudge` | Fine nudge | 2 | Block + a single short arrowhead on its right + a faded trace of the Block 2 units to the left | The Block slides 2 units right |
| 69 | `icon.edit.line_place` | Line-drag placement | 2 | Hand motif + four Small blocks left behind it (a fence/path row) | The hand slides right, the blocks appear in turn |
| 70 | `icon.edit.template` | Templates | 2 | Paper motif + a dashed Block outline on it | The outline fills in and becomes a Block |
| 71 | `icon.edit.save_plan` | Save as Blueprint | 2 | Paper motif (sky D1) + a line-only version of the House motif on it (with `capsule`s) + a curled `leaf` in the corner | The lines are drawn in turn |
| 72 | `icon.edit.finish` (Ç) | Finish (bake) | 2 | Three Small blocks (different tones) in a merged pile + a `ring` around it + a Sparkle on top | The blocks fuse into one tone, the ring closes |
| 73 | `icon.edit.name_emblem` | Name / emblem | 2 | `rbox` 36 x 16 corner 4 (plaque, clay) + three `disc` slots diameter 8 inside (emblem places) + `disc` nails diameter 3 in two corners | The slots fill in turn |
| 74 | `icon.edit.open_modify` | Open and modify | 2 | The House motif's roof lifted 6 units + two Small blocks visible in between | The roof lifts, the blocks separate |
| 75 | `icon.edit.module` | Module (nested creation) | 2 | A Small block inside a Block (nested, 3-unit margin) + a `disc` inside the Small block | Grows from the inside out in turn |
| 76 | `icon.edit.section` | Floor section | 2 | Three `rbox` 30 x 8 stacked (floors); the top one faded and lifted 5 units + a vertical Arrow at the side | The top floor rises and fades |
| 77 | `icon.edit.scale_ref` | Scale reference | 2 | Figure + a dashed upright `capsule` of the same height beside it and a Block next to that | The Figure walks next to the Block |
| 78 | `icon.edit.health` | Creation Health | 2 | A pile of blocks (2 Small blocks) + a pair of `leaf`s on top (green; a single leaf when yellow) | The leaf opens |
| 79 | `icon.edit.free_atelier` | Free Workshop | 2 | Box motif with the lid fully open + a Small block, a `disc` and a `wedge` spilling out | The shapes pop out of the box |
| 80 | `icon.edit.inspiration_card` | Inspiration card | 2 | Paper motif tilted 15° + three emblem slots inside (`disc`, `wedge`, `leaf`) | The card turns, the slots change |
| 81 | `icon.fix.drop` (Ç) | Drop to the ground | 2 | A Block in the air + an `rbox` 30 x 4 ground below + an Arrow pointing down | The Block glides down to the ground |
| 82 | `icon.fix.support` | Add support | 2 | A Block in the air + an upright `capsule` 8 x 16 below it (post, clay) + a ground `rbox` | The post rises from the ground and touches the Block |
| 83 | `icon.fix.nearest` | Move to the nearest valid spot | 2 | A faded Block (on hatched ground) + a green ground square on its right + a curved Arrow between them | The Block arcs over to the green square |
| 84 | `icon.fix.flatten` | Flatten the ground | 2 | Two stepped `rbox`es (uneven ground) + a horizontal `capsule` trowel on top | The steps settle to a single level |

**D. Build tiers, shape handles, Animate, Drawing Board**

| # | ID | Concept | Family | Shape recipe | Animation |
|---|---|---|---|---|---|
| 85 | `icon.tier.easy` (Ç) | Easy Build | 2 | Two large Blocks stacked; two `disc` studs under the top one and on top of the bottom one (snap studs) | The top Block settles, "pop" |
| 86 | `icon.tier.free` | Free Build | 2 | A Block tilted 20° + a `disc` beside it + a `wedge` on top; freely placed | The shapes drift slightly in different directions |
| 87 | `icon.tier.master` | Master Build | 2 | The #86 composition + a `capsule` ruler below (5 short `capsule` notches on it) + an `arc` protractor in the corner | The ruler slides, the notches light up |
| 88 | `icon.shape.stretch` | Stretch | 2 | `rbox` 16 x 12 + a faded extension of the same height on its right + outward-pointing arrowheads at both ends | The box stretches 16 -> 30 |
| 89 | `icon.shape.thin` | Thin | 2 | `rbox` 30 x 18 + two inward-pointing arrowheads at the top and bottom | Height thins 18 -> 8 |
| 90 | `icon.shape.bend` | Bend / curve | 2 | A straight `capsule` 32 (faded) + an `arc` of the same length above it | The straight rod bends into an arc |
| 91 | `icon.shape.round` | Corner roundness | 2 | `rbox` 28 x 28 corner 2; a growing `arc` radius 12 and a `disc` handle at its top right corner | Corner radius grows 2 -> 12 |
| 92 | `icon.shape.roof_pitch` | Roof pitch | 2 | `rbox` 30 x 10 body + a `wedge` (low) on top + a `disc` handle at the apex and a vertical double-headed Arrow | Wedge height changes 8 -> 18 |
| 93 | `icon.shape.arch_span` | Arch span | 2 | `arc` 180° radius 12 thickness 6 (arch, clay) on two `rbox` piers + a horizontal double-headed Arrow | The piers spread, the arc widens |
| 94 | `icon.shape.steps` | Step count | 2 | A three-step `rbox` staircase + a faded fourth step at the top right | The fourth step appears |
| 95 | `icon.anim.animate` | Animate | 2 | Block + two Motion trails around it + a small `burst` 6 lobes (wind-up key head) with a `capsule` stem on top | The key turns, the Block hops |
| 96 | `icon.anim.spin` | Spin | 2 | `burst` 4 lobes, outer diameter 30 (pinwheel; alternating coral/mint) + a `disc` in the middle | The pinwheel spins a full turn |
| 97 | `icon.anim.swing` | Sway | 2 | A horizontal `capsule` at the top + two upright `capsule` ropes hanging from it + an `rbox` 18 x 6 seat on the ropes | The seat swings like a pendulum |
| 98 | `icon.anim.bounce` | Bounce | 2 | `disc` diameter 18 (ball, coral) + an `rbox` 28 x 4 ground below + an `arc` trail under the ball | The ball bounces and squashes when it hits the ground |
| 99 | `icon.anim.blink` | Blink | 2 | `disc` diameter 18 (honey) + 6 short `capsule` rays around it | The rays and the disc go off/on at 1 Hz |
| 100 | `icon.anim.sound` | Make sound | 2 | `dome` diameter 22 (bell, honey) + a `disc` diameter 5 clapper below + `arc` sound rings on both sides | The bell swings, the rings spread |
| 101 | `icon.anim.toggle` | Open/close on tap | 2 | `rbox` 22 x 28 door frame + an `rbox` door leaf swung open on its hinge (narrowed) inside + a small Hand motif | The leaf opens and closes |
| 102 | `icon.anim.particles` | Emit particles | 2 | A Small block at the bottom + 5 `disc`s fanned out above it (different sizes, different tones) | The dots scatter upward and fade |
| 103 | `icon.paint.board` | Drawing Board | 2 | `rbox` 34 x 28 corner 4 (board, paper) + two slanted `capsule` easel legs below + a `wave` brush stroke on the board | The brush stroke is drawn |
| 104 | `icon.paint.brush` | Brush | 2 | A 45° `capsule` handle 20 x 5 (clay) + a `drop` bristle tip (coral) | The brush leaves a short stroke |
| 105 | `icon.paint.eraser` | Eraser | 2 | An `rbox` 24 x 14 corner 4 tilted 30°, two-colored (lilac/paper) + a fading `capsule` trail below | The eraser wipes the trail |
| 106 | `icon.paint.fill` | Fill | 2 | A tilted `rbox` 20 x 18 bucket + a `drop` pouring from its mouth + a `dome` puddle spreading below | The puddle grows |
| 107 | `icon.paint.stamp` | Stamp | 2 | An upright `capsule` handle + an `rbox` 22 x 8 stamp base + a `burst` 5 lobes print below | The stamp comes down, the print remains |

**E. Terrain and island**

| # | ID | Concept | Family | Shape recipe | Animation |
|---|---|---|---|---|---|
| 108 | `icon.terrain.paint` | Ground paint | 2 | `rbox` 36 x 10 ground, half grass and half sand tone + an `rbox` roller with a `capsule` handle on top | The roller slides, the tone spreads |
| 109 | `icon.terrain.raise` | Raise | 2 | A two-step `rbox` ground + an up Arrow above the high step | The step rises 6 units |
| 110 | `icon.terrain.lower` | Lower | 2 | The #109 ground + a down Arrow above the low step | The step sinks 6 units |
| 111 | `icon.terrain.water` | Water | 2 | A pit in the middle of an `rbox` ground (masked) + two `wave`s inside (lagoon) | The waves slide |
| 112 | `icon.terrain.plant_brush` | Plant brush | 2 | A `capsule` handle + a bunch of three `leaf`s at its end + two small `burst` flowers on the ground | The brush passes, the flowers bloom |
| 113 | `icon.zone.tag` | Tag a zone | 2 | A dashed `rbox` 34 x 20 area on the ground + a `capsule` pole and an `rbox` 12 x 8 pennant at its corner | The area is drawn, the pennant is planted |
| 114 | `icon.parcel.open` (Ç) | Unlock parcel | 2 | Island motif + an empty dashed square of the same size on its right + two `wave`s of fog above it | The fog pulls back, the square fills with grass |
| 115 | `icon.parcel.discovery` | Discovery marker | 3 | A `wedge` rock between fog `wave`s + a Sparkle above it | The Sparkle blinks (1 Hz) |
| 116 | `icon.theme.island` | Island theme | 2 | Island motif split vertically in two: left grass + a `dome` tree, right snow tone + a `wedge` pine | The dividing line slides left and right |
| 117 | `icon.time.dial` | Sky Dial | 2 | `ring` diameter 38 (dial) in four quadrants: `disc` sun, `dome` horizon sun, `arc` crescent, `dome` horizon + a `capsule` hand in the middle | The hand turns a quarter turn |
| 118 | `icon.time.weather` | Weather | 2 | A cloud made of three merged `dome`s (paper) + three slanted `drop`s below | The drops fall |
| 119 | `icon.travel.balloon` | Discovery Balloon | 2 | `disc` diameter 26 balloon (coral/paper segments) + two `capsule` ropes below + an `rbox` 10 x 8 basket | The balloon rises 4 units and sways |

**F. Camera and photo mode**

| # | ID | Concept | Family | Shape recipe | Animation |
|---|---|---|---|---|---|
| 120 | `icon.cam.zoom_in` (Ç) | Zoom in | 2 | The #28 magnifier + a Small block growing inside the lens | The block grows 1.0 -> 1.5 |
| 121 | `icon.cam.zoom_out` (Ç) | Zoom out | 2 | Magnifier + a shrunken Island motif inside the lens | The island shrinks 1.0 -> 0.6 |
| 122 | `icon.cam.turn` (Ç) | Turn the camera (left/right direction variants) | 2 | Island motif + a 200° `arc` below it giving the impression of a horizontal ellipse, with an arrowhead at its end | The island shifts as if rotating 45° in the direction of the arc |
| 123 | `icon.cam.tilt` | Tilt | 2 | Island motif + a vertical double-headed 90° `arc` on its right | The island flattens and rises (height scale) |
| 124 | `icon.cam.reset` | Reset camera (compass) | 2 | `ring` diameter 36 + two opposite `wedge` needles inside (coral/pebble) | The needle wobbles and stops pointing up |
| 125 | `icon.cam.overview` | Overview | 2 | A small Island motif + four corner `arc` segments around it (frame corners) | The corners close in and settle on the island |
| 126 | `icon.cam.focus` | Focus on selection | 2 | `ring` diameter 30 + four short `capsule` crosshair notches + a Small block in the middle | The ring narrows and settles on the block |
| 127 | `icon.photo.shutter` (Ç) | Shoot | 2 | `ring` diameter 40 thickness 4 + a `disc` diameter 26 inside (paper) | The disc squashes to 0.85, the canvas flashes |
| 128 | `icon.photo.hide_ui` | Hide the interface | 2 | `rbox` 28 x 38 corner 8 (phone frame) + two faded `capsule`s and a `disc` inside (interface elements) | The elements fade and disappear |
| 129 | `icon.photo.pose` | Pose | 2 | Figure, one arm a raised `capsule`, the other an `arc` on the hip | The Figure switches between two poses |
| 130 | `icon.photo.emote` | Emote | 2 | A large Figure head (`disc` diameter 22) + two `disc` eyes + an `arc` smile + a Sparkle above | The smile widens, the head hops |
| 131 | `icon.photo.filter` | Filter | 2 | Three `disc`s diameter 20 overlapping in a triangle (coral, honey, sky; light tone at the intersections) | The discs rotate and swap places |
| 132 | `icon.photo.frame` | Frame | 2 | `rbox` 36 x 30 corner 4 with a thick edge (clay), hollow + a small Island motif inside | The frame edge thickens/thins |
| 133 | `icon.photo.caption` | Caption text | 2 | A small #132 frame + two horizontal `capsule`s below it (lengths 24 and 16, `ui.ink_soft`) | The capsules are drawn left to right |
| 134 | `icon.photo.watermark` | Watermark | 2 | Frame + a small Island motif stamp in the bottom right corner (faded) | The stamp appears and fades |
| 135 | `icon.photo.ratio` | Output ratio | 2 | Two nested `rbox`es: portrait 20 x 34 and landscape 34 x 20 (outlines intersect) | Portrait and landscape are highlighted in turn |
| 136 | `icon.photo.light` | Light / time of day | 2 | `disc` diameter 16 sun + 8 `capsule` rays + a `dome` horizon below | The sun sinks to the horizon, the rays shorten |
| 137 | `icon.photo.tilt_shift` | Depth (miniature) | 2 | Three horizontal bands: top and bottom `rbox` in a faded/blurred tone, the middle band sharp + a small House motif in the middle | The sharp band slides up and down |
| 138 | `icon.photo.orbit` | Orbit camera | 2 | Island motif + a full ellipse-like `ring` around it (two `arc`s) + a `disc` diameter 6 camera dot on it | The dot travels around the orbit |
| 139 | `icon.photo.fov` | Field of view | 2 | A `disc` diameter 8 on the left + two `capsule`s opening from it (V) + an `arc` between them | The V angle narrows and widens |
| 140 | `icon.photo.card` | Share card | 2 | Paper motif + Island motif in the top half + a `capsule` title in the bottom half + a Sparkle in the corner | The card straightens, the Sparkle spins |

**G. Character, wardrobe, affinities, animals**

| # | ID | Concept | Family | Shape recipe | Animation |
|---|---|---|---|---|---|
| 141 | `icon.slot.hair` (Ç) | Hair | 2 | Head `disc` diameter 26 + an overflowing `dome` hair mass on top and a side `leaf` lock | The hair puffs up and settles |
| 142 | `icon.slot.facial_hair` | Beard / mustache | 2 | Lower half of a head `disc` + an inverted `dome` beard below + two `leaf` mustache halves above | The mustache tips curl |
| 143 | `icon.slot.brow` | Brows | 2 | Two `arc` brows (thick) + two `disc` eye dots below them | The brows rise and fall |
| 144 | `icon.slot.eyes` | Eyes | 2 | Two `disc`s diameter 12 (`ui.ink`) + a `disc` diameter 4 highlight in each | The eyes blink |
| 145 | `icon.slot.face_detail` | Face detail | 2 | Head `disc` + a pink `disc` diameter 7 on each cheek + three `disc` freckles diameter 2 across the nose | The cheeks glow |
| 146 | `icon.slot.skin` | Skin | 2 | Head `disc` diameter 22 + a row of four `disc` skin tones diameter 8 below | The head is painted in each tone in turn |
| 147 | `icon.slot.top` (Ç) | Top | 2 | `rbox` 22 x 22 body + `rbox` 10 x 8 arms angled 30° to both sides + an `arc` collar on top | The arms rise and fall |
| 148 | `icon.slot.jacket` | Jacket | 2 | The #147 shape, longer + an upright `capsule` opening in the middle and two `wedge` lapels | The front opens and closes |
| 149 | `icon.slot.bottom` | Bottoms | 2 | `rbox` 24 x 8 waist + two upright `rbox` 10 x 22 legs below | The legs take a step |
| 150 | `icon.slot.shoes` | Shoes | 2 | `rbox` 16 x 10 + a `dome` toe at the front + a `capsule` sole below; a faded second shoe behind | The shoe taps the ground |
| 151 | `icon.slot.hat` (Ç) | Hat | 2 | `dome` crown diameter 24 + a `capsule` 38 x 5 brim below + an `rbox` band | The hat is tossed up and lands |
| 152 | `icon.slot.glasses` | Glasses | 2 | Two `ring`s diameter 15 + an `arc` bridge between them + short `capsule` temples at the sides | The glasses slide down onto the nose |
| 153 | `icon.slot.earring` | Earring | 2 | A side-view `leaf` ear + a `ring` diameter 8 below + a `drop` pendant | The earring dangles |
| 154 | `icon.slot.necklace` | Necklace | 2 | A 200° `arc` radius 15 chain hanging down + a `drop` stone at its end | The stone swings |
| 155 | `icon.slot.wrist` | Bracelet / watch | 2 | `ring` diameter 26 thickness 5 (band) + an `rbox` 12 x 12 corner 4 face on top (no hands, a `disc` inside) | The band rotates |
| 156 | `icon.slot.bag` | Bag | 2 | `rbox` 26 x 20 corner 8 + an `arc` handle on top + an `rbox` 12 x 6 flap at the front | The flap opens |
| 157 | `icon.slot.mask` | Mask | 2 | A horizontal `leaf` 36 x 18 + two `leaf` eye holes inside + `capsule` strings at the sides | The mask moves toward the face |
| 158 | `icon.slot.back` | Back | 2 | Two symmetric `leaf` wings + a `capsule` in the middle | The wings flap |
| 159 | `icon.slot.effect` | Effect | 2 | A small Figure + three Sparkles in a circle around it | The Sparkles orbit |
| 160 | `icon.me.wardrobe` | Wardrobe / saved outfits | 2 | An `arc` hanger hook + a `wedge` hanger body (wide, flat) + a faded #147 top below | The hanger swings |
| 161 | `icon.me.affinities` | Affinities | 2 | Figure head + five `disc` badges (different tones) arranged in a semicircle around it | The badges light up in turn |
| 162 | `icon.me.pets` | Animals | 2 | `disc` head + two `wedge` ears + two `disc` eyes + a `dome` snout (a generic animal face; not a species) | The ears twitch |
| 163 | `icon.aff.curious` | Affinity: curious | 2 | Magnifier (#28) + a `disc` eye inside the lens | The magnifier looks left and right |
| 164 | `icon.aff.creative` | Affinity: creative | 2 | `dome` bulb glass + an `rbox` socket below + a Sparkle inside | The Sparkle lights up |
| 165 | `icon.aff.sporty` | Affinity: sporty | 2 | `disc` ball diameter 24 + two `arc` seams on it + a Motion trail below | The ball bounces |
| 166 | `icon.aff.musical` | Affinity: musical | 2 | `disc` diameter 12 note head + an upright `capsule` stem + a `leaf` flag; a second small note beside it | The notes rise in turn |
| 167 | `icon.aff.explorer` | Affinity: explorer | 2 | A small compass (#124) + a `wedge` mountain behind it | The needle turns |
| 168 | `icon.aff.collector` | Affinity: collector | 2 | `rbox` 36 x 26 shelf frame + 3 different shapes (`disc`, `wedge`, `leaf`) in slots inside | An empty slot fills |
| 169 | `icon.aff.builder` | Affinity: builder | 2 | A pyramid of three Small blocks + a hammer beside it (`capsule` + `rbox`) | The top block settles |
| 170 | `icon.aff.gourmet` | Affinity: gourmet | 2 | An inverted `dome` bowl + three `wave`s of steam above + a `capsule` spoon beside it | The steam rises |
| 171 | `icon.aff.scientist` | Affinity: scientist | 2 | A `wedge` flask body (wide base) + an `rbox` neck + a fill mask inside (mint) + two `disc` bubbles | The bubbles rise |
| 172 | `icon.aff.artist` | Affinity: artist | 2 | `dome` palette (with a `disc` thumb hole) + three `disc` paint blobs on it + a small Brush (#104) | The brush touches a paint blob |

**H. Catalog categories and filters**

| # | ID | Concept | Family | Shape recipe | Animation |
|---|---|---|---|---|---|
| 173 | `icon.cat.buildings` (Ç) | Buildings | 2 | House motif, sized to fill the canvas + an `rbox` window beside the door | The roof hops |
| 174 | `icon.cat.parts` (Ç) | Structure parts | 2 | A trio of Block + `disc` diameter 14 + `wedge`, in a triangle | The three hop in turn |
| 175 | `icon.cat.furniture` | Furniture | 2 | `rbox` 30 x 8 seat + an `rbox` 30 x 14 backrest behind + two `capsule` legs | The seat flexes |
| 176 | `icon.cat.decor` | Decor | 2 | An inverted `dome` flowerpot (clay) + a pair of `leaf`s coming out of it + a Sparkle beside it | The leaves sway |
| 177 | `icon.cat.plants` | Plants and trees | 2 | `capsule` trunk (clay) + three merged `disc`s on top as the crown (grass) | The crown sways |
| 178 | `icon.cat.lights` | Lights | 2 | Upright `capsule` post + a `dome` cap on top + a `disc` light below it (honey) + a faded `dome` light patch on the ground | The light turns on |
| 179 | `icon.cat.paths_fences` | Path and fence | 2 | A row of three `rbox` 10 x 8 stepping stones in the bottom half + a three-post fence in the top half | The stones appear in turn |
| 180 | `icon.cat.my_creations` (Ç) | My Creations | 2 | A merged three-shape pile (as in #72) + a plaque below it (#73 small) | The plaque is nailed on (drops 2 units) |
| 181 | `icon.cat.plans` | My Blueprints | 2 | Two Paper motifs stacked and staggered, the line version of the House on the front one | The back paper moves to the front |
| 182 | `icon.cat.materials` | Materials | 2 | Three stacks: `capsule` log (clay), `rbox` stone (pebble), `leaf` fiber (sprout) | The stacks hop in turn |
| 183 | `icon.filter.color` | By color | 2 | Four `disc`s diameter 12, 2 x 2 (coral, honey, mint, sky) | The discs grow in turn |
| 184 | `icon.filter.size` | By size | 2 | Three Block silhouettes, small, medium and large, on the same baseline | They hop in turn from left to right |
| 185 | `icon.filter.owned` | Owned | 2 | Box motif closed + a small check mark in front of it (two `capsule`s, green) | The check mark is drawn |
| 186 | `icon.filter.theme` | By theme | 2 | Three `dome` hills side by side, different tones (grass, snow tone pebble D1, honey sand) | The hills rise in turn |

**I. Economy, progression, buildings**

| # | ID | Concept | Family | Shape recipe | Animation |
|---|---|---|---|---|---|
| 187 | `icon.cur.sikke` (Ç) | Coins (Sikke) | 1 | Model render: a thick clay coin (honey tone) with an embossed island silhouette on its face | Spins on its edge when earned in the interface |
| 188 | `icon.cur.ilham` (Ç) | Inspiration | 1 | Model render: a drop-shaped stone glowing from inside (lavender, glowing core) | The core glows like a pulse |
| 189 | `icon.cur.inci` | Pearls | 1 | Model render: a pearl inside a half-open oyster (paper tone, lilac reflection) | The shell opens |
| 190 | `icon.cur.event_token` | Event token | 1 | Model render: the token model defined by the event pack (round, with a hole in the middle) | Spins |
| 191 | `icon.res.*` (10 items) | Materials: wood, stone, fiber, metal, crystal, clay, plank, brick, fabric, glass | 1 | Each one is a render of its own 3D model (log stack, stone pile, fiber bundle, ingot, crystal cluster, lump of clay, plank, row of bricks, bolt of fabric, glass pane) | Hops when collected |
| 192 | `icon.prog.research` | Research | 2 | Notebook (#3 small) + three `disc`s branching upward above it (a tree: one root, two branches; `capsule` links) | The branches grow in turn |
| 193 | `icon.prog.recipe` | Recipe | 2 | Paper motif + a `disc` + an `rbox` inside it + an Arrow pointing right + a Block (inputs -> output, small) | The inputs pass through the Arrow and become a Block |
| 194 | `icon.prog.craft` (Ç) | Craft (make) | 2 | Hammer (`capsule` handle + `rbox` head, tilted 35°) + a Block below it + a Sparkle beside it | The hammer strikes, a Sparkle comes out |
| 195 | `icon.prog.upgrade` (Ç) | Upgrade | 2 | Small House motif + a larger, faded House silhouette behind it + an up Arrow | The small house grows and adds a floor |
| 196 | `icon.prog.specialize` | Specialization choice | 2 | A single `capsule` trunk at the bottom, splitting into two `capsule` branches above; a different shape at the tip of each branch (`disc`, `wedge`) | The branches glow in turn |
| 197 | `icon.prog.skin` | Building skin | 2 | House motif split vertically in two, the two halves in different tones with different roofs (`wedge` / `dome`) | The dividing line slides |
| 198 | `icon.prog.storage` | Storage capacity | 2 | A stack of three Box motifs (2 at the bottom, 1 on top) + a `capsule` fill bar beside it | The bar fills |
| 199 | `icon.prog.gather` (Ç) | Gather | 2 | Hand motif (palm up, turned 180°) + a `disc` and a `leaf` falling above it | The shapes fall into the palm |
| 200 | `icon.prog.sell` | Sell (Market) | 2 | Small block + an Arrow pointing right + a `disc` coin (honey) | The block slides right and turns into a coin |
| 201 | `icon.prog.buy_store` | Buy (parent area) | 2 | Awning (#11 small) + a Box motif below it + an `rbox` price tag on a `capsule` string | The tag swings |
| 202 | `icon.prog.request` | Visitor request | 2 | Figure + a quest bubble beside it (#7 small) with an empty `ring` slot inside | The bubble puffs up |
| 203 | `icon.prog.milestone` | Milestone project | 2 | An `arc` bridge (clay) between two Island motifs + one piece of the bridge missing (dashed) | The missing piece settles into place |
| 265 | `icon.research.yapi` | Research branch: Structure Parts (docs/65) | 2 | Block motif + a Small block on top of it (two blocks stacked) | The top block settles into place |
| 266 | `icon.research.editor` | Research branch: Editor Tools | 2 | Block + a `burst` 6 lobes outer 14 inner 6 (gear) at the top right | The gear turns a quarter turn |
| 267 | `icon.research.renk` | Research branch: Color/Pattern | 2 | `rbox` 28 x 20 corner 4 with three `disc`s diameter 6 (dots) on it + a `drop` 18 x 12 (coral) in front | The drop falls, the dots appear |
| 268 | `icon.research.arazi` | Research branch: Terrain | 2 | Island motif + a `wedge` base 14, height 8 (hill) on top | The hill rises |
| 269 | `icon.research.doga` | Research branch: Nature/Craft | 2 | Two `leaf`s 18 x 9 (V-shaped) + a `capsule` 4 x 10 upright stem + a Small block beside it | The leaves open |
| 270 | `icon.research.yasam` | Research branch: Life/Residents | 2 | Figure + a second Figure at 75% scale beside it + an `arc` (smile) above them | The second figure comes closer |

**J. Notebook and World**

| # | ID | Concept | Family | Shape recipe | Animation |
|---|---|---|---|---|---|
| 204 | `icon.book.quests` | Quests | 2 | Paper motif + three `ring`s diameter 6 one below the other inside it with `capsule` lines beside them (the first ring a filled `disc`) | The second ring fills |
| 205 | `icon.book.collection` | Collection | 2 | A 2 x 3 grid of slots (`rbox` 10 x 10), four filled with different shapes, two empty and dashed | An empty slot fills |
| 206 | `icon.book.achievements` | Achievements | 2 | `burst` 8 lobes, outer diameter 28 (badge, honey) + two `wedge` ribbon ends below it (coral) | The badge turns |
| 207 | `icon.book.journal` | Island Diary | 2 | Three `rbox` 24 x 20 photos stacked and slightly rotated (paper edges), the Island motif on the top one | The photos fan out |
| 208 | `icon.book.discoveries` | Discoveries | 2 | Magnifier + a Sparkle inside the lens + a `leaf` outside | The Sparkle lights up |
| 209 | `icon.book.daily` | 3 daily suggestions | 2 | Three small Paper motifs in a fan, each with a different `disc` color | The cards open |
| 210 | `icon.book.weekly_theme` | Weekly creative theme | 2 | Paper motif + a Brush (#104) and a Block inside it + a `dome` pin head on top (pinned to a board) | The pin goes in |
| 211 | `icon.world.sample_islands` | Sample islands | 2 | Island motif + a small House motif on it + a `ring` display glass around it (dome: `dome` outline) | The dome shines |
| 212 | `icon.world.visit` | Tour an island (read-only) | 2 | Island motif + a Figure walking on it + two footprint `disc`s behind the Figure | The Figure moves on, the footprints appear |
| 213 | `icon.world.plan_code` | Blueprint code (export/import) | 2 | Paper motif + a 4 x 4 pattern of small `rbox` squares inside it (an abstraction of the code; some filled) | The squares fill in turn |
| 214 | `icon.world.scan` | Scan a code | 2 | Four corner `arc` pieces (viewfinder) + a small #213 square pattern inside + a horizontal `capsule` scan line | The line scans up and down |
| 215 | `icon.world.rebuild_plan` | Rebuild a Blueprint | 2 | Paper motif (Blueprint) + an Arrow from it to the right + a small House motif | The line house fills in and becomes a real house |

**K. Settings and accessibility**

| # | ID | Concept | Family | Shape recipe | Animation |
|---|---|---|---|---|---|
| 216 | `icon.set.music` | Music volume | 2 | Note (#166 single note, large) + two `arc` sound rings on its right | The rings spread |
| 217 | `icon.set.ambience` | Ambience volume | 2 | `leaf` + two `wave`s (wind) below it | The leaf is blown about |
| 218 | `icon.set.sfx` | Effects volume | 2 | A `wedge` + `rbox` speaker cone (horizontal) + two `arc`s on its right | The cone vibrates |
| 219 | `icon.set.voice_guide` | Voice guidance | 2 | Figure head in side view (`disc` + `arc` mouth opening) + three `arc`s coming out of the mouth | The rings come out in turn |
| 220 | `icon.set.haptics` | Vibration | 2 | `rbox` 20 x 34 corner 8 phone + two `arc` vibration lines on each side | The phone shakes horizontally |
| 221 | `icon.set.labels` | Show labels | 2 | `disc` diameter 18 button + a `capsule` 26 x 5 below it (label line) | The capsule appears/disappears |
| 222 | `icon.set.text_size` | Text size | 2 | Three `capsule`s one below the other: 14 x 3, 24 x 5, 34 x 7 (small to large) | The lines thicken in turn |
| 223 | `icon.set.contrast` | High contrast | 2 | `disc` diameter 34 split vertically in two: left `ui.ink`, right `ui.paper` + a `ring` around it | The halves swap places |
| 224 | `icon.set.reduced_motion` | Reduced motion | 2 | Block + three Motion trails behind it; a horizontal `capsule` across the trails (stopper) | The trails fade, the Block stops |
| 225 | `icon.set.reduced_fx` | Reduced effects | 2 | Three Sparkles; two faded, one filled | Two fade out |
| 226 | `icon.set.hand_side` | Left / right hand layout | 2 | Phone (#220 body) + an upright toolbar of three `disc`s along one edge + a small Hand motif on that side | The bar and the Hand move to the opposite edge |
| 227 | `icon.set.language` | Language | 2 | Two speech bubbles stacked and offset (`rbox` corner 8 + `wedge` tail); a `wave` in one, three `disc`s in the other | The bubbles swap places |
| 228 | `icon.set.quality` | Graphics quality | 2 | Block in two halves: left half rough (corner 2, one tone), right half smooth (corner 8, two tones + rim light) | The dividing line slides |
| 229 | `icon.set.tap_mode` | Tap to pick up, tap to drop | 2 | Hand motif + a Small block below it + a dotted square on the right + two `disc`s between them (two taps) | The hand taps the block, then the square |
| 230 | `icon.set.color_assist` | Color blindness assist | 2 | Three `disc`s diameter 14: a different pattern inside each (hatched `capsule`s, `disc` dots, plain) | The patterns appear in turn |
| 231 | `icon.set.restore_purchases` | Restore purchases | 2 | Awning (#11 small) + a 300° `arc` with an arrowhead below it + a Box motif in the middle | The arc turns, the box appears |
| 232 | `icon.set.child_mode` | Kid Mode | 2 | Small Figure + a `dome` protective dome outline around it (`arc` 180°) | The dome closes |
| 233 | `icon.set.spend_limit` | Spending limit | 2 | A stack of three `disc` coins + a horizontal `capsule` ceiling line above it | The stack touches the ceiling and stops |
| 234 | `icon.set.delete_data` | Delete my data | 2 | Faded Island motif + an Eraser (#105 small) passing over it | The eraser wipes the island (opacity drops) |
| 235 | `icon.set.restore_backup` | Restore from backup | 2 | A faded second Island (the copy in #33) + an Arrow from it forward + a filled Island | The copy comes forward and fills in |
| 236 | `icon.set.support_code` | Support | 2 | Figure + a `ring` life buoy beside it (four `arc` slices, alternating coral/paper) | The buoy slides toward the Figure |
| 237 | `icon.set.diagnostics_export` | Export diagnostics log | 2 | Paper motif + a `wave` (pulse line) inside it + an Arrow to the top right | The wave is drawn |

**L. Tutorial gesture ghosts**

| # | ID | Concept | Family | Shape recipe | Animation (loop) |
|---|---|---|---|---|---|
| 238 | `icon.gest.tap` (Ç) | Tap | 2 | Hand motif + a `ring` diameter 10 at the fingertip | The hand comes down, the ring expands and fades; 1.2 s |
| 239 | `icon.gest.drag` (Ç) | Drag | 2 | Hand motif + a `capsule` trail stretching back from the fingertip (fading) | The hand slides right, the trail lengthens; 1.4 s |
| 240 | `icon.gest.pinch` | Pinch (zoom) | 2 | Two `disc` fingertips diameter 8 + a double-headed Arrow between them | The dots open and close; 1.4 s |
| 241 | `icon.gest.twist` | Two-finger rotate | 2 | Two `disc` fingertips facing each other + two `arc` rotation arrows between them | The dots rotate 45° around the center; 1.4 s |
| 242 | `icon.gest.long_press` | Press and hold | 2 | Hand motif + a filling `arc` at the fingertip (0 -> 360°) | The arc fills, the ring glows when full; 1.0 s |
| 243 | `icon.gest.double_tap` | Double tap | 2 | Hand motif + two nested `ring`s at the fingertip | The hand comes down twice; 1.2 s |
| 244 | `icon.gest.two_finger_tilt` | Two-finger vertical (tilt) | 2 | Two `disc` fingertips side by side + a vertical double-headed Arrow above them | The dots slide up and down together; 1.4 s |

**M. General status pictograms** (placement states are in §3.12)

| # | ID | Concept | Family | Scene | Loop |
|---|---|---|---|---|---|
| 245 | `icon.st.new` | New | 3 | Large Sparkle (`burst` 4 lobes, outer diameter 20, coral) + two small `disc`s around it | The Sparkle turns, the dots blink; 1.6 s |
| 246 | `icon.st.locked` | Locked | 3 | A lock (#58 small) over a faded silhouette of the object; on tap, the icon of what unlocks it appears beside it | The lock shakes once; on tap |
| 247 | `icon.st.missing` | Missing material | 3 | Dashed outline version of the material icon (no fill) + an empty `ring` below it | The outline breathes (opacity 0.5–0.9); 2.0 s |
| 248 | `icon.st.enough` | Enough (ready) | 3 | Material icon filled and bright + a green `disc` diameter 8 in the corner | The dot hops once |
| 249 | `icon.st.unboxing` | Unboxing (build/upgrade celebration) | 3 | Box motif with the lid opening + a Block rising out of it + two Sparkles | One time, a small version of the 2–4 s animation |
| 250 | `icon.st.loading` | Loading / preparing | 3 | Three Small blocks stack up one after another and scatter (no counter, clock or hourglass) | 1.2 s |
| 251 | `icon.st.save_warning` | Save failed | 3 | Island motif + a Box motif on it whose lid will not close (the lid shakes with a 3-unit gap) + a honey-tone `disc` warning dot | 1.6 s |
| 252 | `icon.st.storage_low` | Storage full (device) | 3 | Phone (#220 body) with a fill mask full to the brim + a Small block that cannot get in from the top | The block touches and bounces back; 1.6 s |
| 253 | `icon.st.no_network` | No connection (store only) | 3 | Three concentric `arc`s 90° (a wave opening upward) + a `disc` below; the top two arcs faded and dashed | The arcs try to light up from bottom to top, then fade; 2.0 s |
| 254 | `icon.st.purchase_pending` | Purchase processing | 3 | Box motif + two `arc`s turning around it | The arcs turn; 1.2 s |
| 255 | `icon.st.owned` | You own it | 3 | Green `disc` diameter 14 + a short+long `capsule` check mark inside it (small badge) | Static; 1 hop on first appearance |
| 256 | `icon.st.legacy_part` | Legacy part | 3 | Block in a faded pebble tone + a `leaf` (dried, clay) in its corner | Static |
| 257 | `icon.st.quarantine` | Unrepairable object set aside | 3 | Box motif closed + a bandage on it: two crossed `capsule`s (paper tone) | The bandage sticks on; one time |
| 258 | `icon.st.budget_full` | Budget full | 3 | The §3.12 WARNING (budget) scene with the fill full + a Small block that cannot get into the box | 1.6 s |
| 259 | `icon.st.unsupported_parts` | Unsupported parts present (header strip) | 3 | The §3.12 UNSUPPORTED scene + a row of dots beside it (count, 1–5) | 1.6 s |
| 260 | `icon.st.draft` | Draft (unfinished creation) | 3 | A pile of blocks, one block a dashed outline | The outline breathes; 2.0 s |
| 261 | `icon.st.half_project` | Half-finished project reminder | 3 | House motif with half its roof a dashed outline + a small Hand motif beside it | The hand points at the roof; 2.0 s |
| 262 | `icon.st.path_to_source` | Where to find it (the camera goes there) | 3 | Missing outline (#247 small) + a dashed `capsule` path coming out of it + a `drop` location pin at its end | The path dots light up in turn; 1.6 s |
| 263 | `icon.st.read_only` | Read-only (visited island) | 3 | `leaf` eye (#59) + a faded Hand motif below it with a horizontal `capsule` over it | Static |
| 264 | `icon.st.update_needed` | Update required | 3 | Box motif + a new Box coming down from above (D1 tone) + a down Arrow | The new box comes down; 1.6 s |

Total: 270 rows (265–270: research branches, docs/65 §3.7; node icons are a family 1 render or the existing action icon of the tool they unlock); `icon.res.*` contains 10 object icons. The ID spaces `icon.social.*` and `icon.sync.*` are reserved for online concepts (friend, reaction stickers, account, sync status); they are not defined in 1.0.

Clusters that appear together (Q3 `coOccurs`, strict threshold 0.50): {18, 19} · {20, 21} · {39, 40, 41, 42, 50, 54, 23, 22} (contextual ring) · {88–94} (shape handles) · {96–102} (Animate) · {120, 121, 122, 124, 125} · {1, 2, 3, 4, 5} · {216, 217, 218, 219} · {81, 82, 83} · {109, 110}.

Known close pairs (separated in design, watched closely in testing): 20/21 (direction + block shift), 33/235 (arrow direction), 34/35 (arrow direction and island position), 109/110, 120/121, 42/52 (duplicate: two blocks; copy: hand), 22/45.

### 3.15 UI style

**Background and accent:** the interface background is `ui.cream`, surfaces are `ui.paper`, and the single accent is `ui.accent`. A screen has at most one primary button in the accent color. Signal colors only report state; they are not decoration.

| Component | Rule |
|---|---|
| Spacing scale | based on 4 dp: 4, 8, 12, 16, 24, 32 |
| Corner radius family (UI) | 8, 12, 16, 24 dp and pill (fully round). Card 16, bottom sheet top corners 24, button pill or 16, badge pill |
| Shadow | one type: y 2 dp, blur 8 dp, color `ui.ink` 12%; no nested shadows |
| Rim light | a 1 dp `#FFFFFF` 60% inner line on the top edge of surfaces (the counterpart of the rim light in 3D) |
| Icon button | core 64 dp, standard 48 dp (minimum), >= 8 dp between them. Background a `ui.paper` circle; 0.92 squash while pressed. The icon fills 62% of the button area |
| Primary button | pill, height 56 dp, background `ui.accent`, content `ui.paper`; icon + optional label |
| Secondary button | pill, background `ui.paper`, border `ui.line` 1.5 dp, content `ui.ink` |
| Label | below the icon, at most 2 lines, centered; when "Show labels" is off the layout does not change (no label space is reserved, the icon stays in the same place; `docs/44`) |
| Bottom sheet | half height, draggable; a 36 x 4 dp handle at the top (`ui.line`); the background is not dimmed (the world stays visible), only an 8% cream veil |
| Contextual ring | at most 8 buttons (48 dp) on an arc of radius 88 dp around the selected object; confirm and cancel stand apart below the ring (§3.10) |
| Card | `ui.paper`, corner 16, inner padding 12; square thumbnail on top, label below |
| Catalog grid | cell 88 dp (phone: 3–4 columns); selected cell has a 2 dp `ui.accent` ring + 1.04 scale |
| Badge | pill, height 20 dp; the "new" badge is `icon.st.new`; a count badge shows at most 5 dots (digits are secondary) |
| Quantity display | 1–5: a row of dots; > 5: a filling jar/bar; small secondary digits (plan §5.4) |
| Progress | ring (quest) or pill bar (budget, storage); no countdown timer (K15) |
| Slider | track 8 dp, handle a 32 dp circle, touch area 48 dp |
| Toggle | pill 56 x 32 dp; when on: `signal.valid` + handle on the right + icon in its `on` pose |
| Bubble (NPC, hint) | `ui.paper`, corner 16, `wedge` tail; content is pictorial (object render + dot count + reward picture) |
| Notification strip | pill at the top, 3 s, `ui.paper`; status pictogram + an optional 1 line |
| Parent area | text-based on purpose; background `ui.paper`, header strip pebble D2; visually separate from the child interface (fewer colors, always a label beside the icon) |
| Typeface | `docs/45` §3.5; heading 22/28 sp, body 16/22 sp, label 13/16 sp (size/line, Latin). No all-caps text |
| Motion | UI transitions 200–350 ms, elastic ending; bottom sheet opening 280 ms |

**Dark appearance ("night paper"):** in system dark mode the interface background is `#2E2A33`, surface `#3A3540`, text `#F3ECE2`, accent `#FF9E8A` (Coral D2). Icons use the same recipe, and the background plate becomes the dark surface; the Q5 gate covers the dark background. The world render is not affected by dark mode.

**High contrast mode:** `ui.ink` -> `#2B2320`, button border 2 dp `ui.ink`, icon line thickness 4 -> 5 units, hatched patterns instead of faded states (`docs/44`).

## 4. Data

Schemas are defined in `docs/47`; this section gives the fields and examples.

### 4.1 Palette (`content/style/palette.json`)
```json
{
  "ver": 1,
  "tones": [
    { "id": "coral", "values": ["#FFD9D0", "#FF9E8A", "#E2705F", "#A84A42"], "atlasCol": 0 },
    { "id": "apricot", "values": ["#FFE3C7", "#FFBE85", "#E8975A", "#A66A40"], "atlasCol": 1 }
  ],
  "interactiveBoost": { "saturation": 0.08 },
  "limits": { "maxSaturation": 0.65, "maxSaturationInteractive": 0.73, "minValue": 0.45 },
  "ui": { "cream": "#FBF5EA", "paper": "#FFFDF8", "ink": "#4A3F3A", "accent": "#E2705F" },
  "signal": { "valid": "#4FB86A", "warn": "#F2B632", "block": "#D9483F", "float": "#8E63D9" }
}
```

### 4.2 Day phase (`content/style/day_phases.json`)
```json
{
  "id": "style.phase.dusk_01",
  "durationSec": 300,
  "sun": { "elevationDeg": 14, "azimuthDeg": 250, "color": "#FFB78F", "intensity": 0.8 },
  "sky": { "top": "#8FA6E0", "horizon": "#FFC9A8" },
  "ambientGround": "#E3C9BE",
  "fog": { "color": "#FFD6C2", "density": 0.012 },
  "lut": "lut.dusk_01",
  "emissive": "turning_on",
  "blendSec": 45
}
```

### 4.3 Icon recipe and lexicon entry
```json
{
  "id": "icon.edit.duplicate",
  "family": 2,
  "concept": "duplicate",
  "core": true,
  "tier": "easy",
  "mirrorInRtl": false,
  "coOccurs": ["icon.edit.move", "icon.edit.rotate", "icon.act.stash", "icon.act.delete"],
  "shapes": [
    { "k": "rbox", "id": "back", "x": 20, "y": 8, "w": 20, "h": 20, "r": 4, "tone": ["clay", 1], "minSize": 0 },
    { "k": "rbox", "id": "front", "x": 8, "y": 20, "w": 20, "h": 20, "r": 4, "tone": ["clay", 2], "rim": true }
  ],
  "anim": {
    "act": { "durMs": 420, "tracks": [ { "target": "back", "prop": "translate", "from": [-12, 12], "to": [0, 0], "ease": "elasticOut" } ] },
    "reduced": { "frames": ["start", "end"], "crossfadeMs": 150 }
  },
  "childTest": { "round": 0, "result": null, "class": null },
  "status": "draft",
  "voiceKey": "voice.icon.edit.duplicate",
  "labelKey": "ui.icon.edit.duplicate"
}
```
Fields: `family` (1|2|3) · `core` · `tier` (easy|free|master|parent) · `mirrorInRtl` · `coOccurs[]` · `shapes[]` (only the 12 shape codes) · `anim` · `childTest` · `status` (draft|auto_pass|approved) · `voiceKey`, `labelKey` (`docs/45`). Family 1 entries have `assetId` instead of `shapes`.

### 4.4 Style rules (`content/style/rules.json`)
S01–S23 thresholds, proportion table ranges, bevel family, icon grammar constants (grid 48, line 4, corner family, shape limit 7, Q thresholds). The validator reads its constants from this file, not from code.

## 5. Failure cases

| Case | Cause | Prevention | Detection | Recovery |
|---|---|---|---|---|
| Off-palette color | a HEX value was written into a recipe | the recipe API accepts only palette IDs | S01, S02 | the build breaks |
| Atlas UV overflow | a UV pointing at the cell edge, the filter bleeds the neighboring color | cell center + 2 px overflow margin | atlas bleed test (reference render diff) | the atlas is regenerated |
| Missing recipe for an icon | a new interface element was not added to the lexicon | the UI component takes the icon ID from the type; a missing ID is a type error | Q7 | placeholder at runtime: a dashed `ui.line` circle (not emoji or text) + a diagnostics log entry |
| Two concepts with the same icon | a copied recipe | recipe hash comparison | Q7, Q3 | the build breaks |
| Icon not readable at small size | too much detail | `minSize` field, shape limit 7 | Q1 | the detail is hidden automatically; if it still fails, redesign |
| Child test failed | the concept is abstract | telling it with motion, reusing motifs | Q10 | redesign; if two rounds fail, the flow changes (§3.13 step 7) |
| Object icon does not match the model | the model changed, the thumbnail is old | the thumbnail is tied to the mesh hash | S23 | re-bake |
| Object not visible at night | dark tone + night LUT | night brightness floor | S21 | LUT adjustment, tone D3 -> D2 |
| Theme change spoils the player's color | nature and the player use the same band | D band separation | theme transition regression render | `themed: true` fix in the recipe |
| Procedural model looks "cold" | no variation, a single tone | asymmetry rule, two tones + rim light | G2 human approval | recipe family revision |
| Forbidden character | an emoji/symbol got into text | lint | Q9 | the build breaks |
| SVG animation stutters on a low-end device | too many simultaneous icons | simultaneously animating icons <= 6 | `docs/37` frame time test | the extra ones stay static except on `press` |
| A color-blind user cannot tell states apart | color only | shape + motion + background pattern | Q4 grayscale | pictogram revision |

## 6. Tests and acceptance criteria

- Style validator S01–S23: 0 H errors across all content (`pnpm content:build`).
- Icon gates Q1–Q9 automatic, on every build; every ID in the lexicon has a recipe, and there is no unused recipe.
- Q10: in the vertical slice the first 40 icons (core set) passed in class A; in 1.0 all `tier: easy` icons passed.
- Visual regression: 20 reference scenes x 4 day phases x 3 quality profiles; a pixel difference > 2% goes to review.
- Atlas test: for the 48 tones + helpers, CIEDE2000 <= 1 between the rendered color and the defined HEX.
- Contact sheets: generated for every recipe family and every icon; product owner approval recorded at G2.
- Text-free build: with the `empty` language pack, every button on every screen has an icon (an element that falls back to text = error; `docs/44`).
- 0 emoji/symbol characters in the source (plan §16 DoD).
- Day phase: S21 holds in the night reference scene; the placement ghost has contrast >= 3:1 in all four phases.

## 7. Dependencies

- `docs/48` content pipeline (geometry kit, thumb-baker, icon-forge, Geo Studio, validator step).
- `docs/36` animation (squash & stretch curves, unboxing); `docs/34` audio (pictogram sounds, icon name voice-over).
- `docs/37`, `docs/38` (shadow, texture and DOM budgets per profile; thumbnail cache).
- `docs/44` accessibility (high contrast, reduced motion, color blindness, labels); `docs/45` (RTL mirroring, typeface, `labelKey`).
- `docs/14`, `docs/15` (editor tools and validator states: the source of the icon concepts); `docs/18`, `docs/31` (camera, photo mode).
- `docs/12`, `docs/13` (character proportions, slot list); `docs/10`, `docs/11` (building silhouette rule).
- `docs/47` (palette, recipe and lexicon schemas); `docs/49`, `docs/50` (visual regression, child test records).

## 8. New constants (proposed)

All are verified at the G2 style approval and by the related tests; colors are not locked before they pass the style validator + color blindness simulation.

| Constant | Value | Note |
|---|---|---|
| 48 palette HEX values | §3.2 table | to be measured: L difference, CIEDE2000, saturation |
| Saturation ceiling | 0.65 (interactive 0.73) | the plan only says "ceiling" |
| Interactive band boost | saturation +0.08 | the plan says "one tone more saturated" |
| Signal colors | #4FB86A, #F2B632, #D9483F, #8E63D9 | exception to the ceiling |
| Interface neutrals | #FBF5EA, #FFFDF8, #E9DFCF, #4A3F3A, #8C7F77 | |
| Accent color | #E2705F (Coral D3) | contrast with white content about 3.1:1; it carries icons, not text |
| 8 skin + 8 hair tones | §3.2 | |
| Atlas layout | 16 x 16 cells, regions A–I | |
| Day phase durations | 5 / 18 / 5 / 12 min | 40 min total (K16) |
| Phase transition time | 45 s (2 s with the Sky Dial) | |
| Sun directions and colors | §3.4 table | |
| Night brightness floor | darkest object pixel >= sRGB 40; LUT at most -35% | |
| Contact patch | opacity 0.28, radius footprint x 0.6 | |
| Rim light strength | 0.12 | |
| Corner occlusion strength | 0.35 | |
| Vignette | 0.18 | |
| Bevel family | 0.04 / 0.08 / 0.16 / 0.32 m; factor 0.18 | the plan only says "min 4 cm" |
| Bevel segments | LOD0 3, LOD1 1 | |
| Min thickness | 0.06 m (paper 0.03) | |
| Asymmetry limit | size 4%, tilt 3° | |
| Proportion table values | §3.5 | plan: character 1.2 m, door 1.6 m, chubbiness 15% |
| Tone family limit | object 3, building 4 | |
| LOD1 / LOD0 triangle ratio | <= 0.40 | |
| Building level silhouette IoU | <= 0.80 | |
| Family 1 render angle | pitch 35°, yaw 35°, fill 82% | |
| Icon safe area | 40 x 40 (4-unit margin) | plan: 48-unit grid |
| Icon line thickness | 4 units (5 in high contrast) | |
| Icon corner family | 2 / 4 / 8 / 12 units | |
| Icon shape count | 2–7 | |
| Shadow tone ratio | bottom 35%, tilted 12° | |
| Rim light (icon) | 1.5 units, 25–30% of the perimeter | |
| List of 12 basic shapes | §3.9 | the plan gives 6 examples |
| Animation durations | press 80/220 ms, act <= 600 ms, hold 1.2 s, long press 350 ms | 350 ms is the same as plan §5.2 |
| Simultaneously animating icons | <= 6 | |
| Blink upper limit | 2 Hz | |
| Q2 silhouette IoU | <= 0.70 | |
| Q3 similarity | <= 0.62; <= 0.50 for items that appear together | |
| Q4 color difference | within an icon >= 15, state pairs >= 20 (CIEDE2000) | |
| Q5 contrast | >= 3:1 | |
| Child test | session <= 15 min, <= 20 icons; core set about 40 icons in class A | plan: >= 4 out of 5 children |
| UI measurements | §3.15 table (radius 8/12/16/24, ring radius 88 dp, catalog cell 88 dp) | plan: 48/64 dp target |
| Dark appearance colors | #2E2A33, #3A3540, #F3ECE2, #FF9E8A | |
| Visual regression threshold | 2% pixel difference | |
