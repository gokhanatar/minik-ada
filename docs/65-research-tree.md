# 65 — Research Tree (Library)
> Scope: 1.0 = 6 branches, tier I–V nodes (Library L1–L5), text-free tree view, building gate mapping | 1.1–1.2 = tier VI (1.1) and VII (1.2) nodes (Library L6–L7) | online (1.5+) = no change (research is entirely local) | 2.0 = new nodes for the second island and Master Works are added with this schema

## 1. Purpose and principles

This document **owns** the Library research tree: branches, nodes, IDs, Inspiration costs, prerequisites, releases and the text-free presentation of the tree are defined here. Other documents reference a node by its ID; they do not restate the tree.

Principles:

1. **It unlocks possibilities, not power (plan §3.2).** A node adds a new tool, part family, decor family, recipe or option. It never grants a numerical advantage (yield, speed, discount, capacity).
2. **It only adds, never restricts (K20).** The basic building parts (44 free parts), the full color palette, the defaults of the Easy/Free Build tools, the Free Workshop, the Island Level (AS) gates of the terrain tools and the 12 ground paints are not tied to any node. A node locks nothing and takes nothing back; an unopened node only means "a variety not yet added".
3. **Instant (K15).** Once confirmed, research completes in the same frame; the 2–4 s celebration animation can be skipped. There is no duration, queue, "researching" state or speed-up.
4. **Inspiration only.** The cost is Inspiration; research cannot be paid for with Coins (Sikke), materials or Pearls, and nodes cannot be skipped with Pearls (docs/24 §3.6, §3.14).
5. **Understandable without reading (K18).** The tree is text-free: each node is shown with a picture of what it unlocks, the cost with the Inspiration jar, and requirements with the AS badge and the Library silhouette.
6. **Choice is free, order is soft.** There is no order between branches; within a branch there is a tier order. Everything can eventually be unlocked; there is no wrong choice and no reset is needed.

## 2. Decisions

| Decision | Outcome in this file |
|---|---|
| Plan §3.2 | A branching tree in the Library where Inspiration is spent; unlocks creative tools and part families; the full definition is in this file |
| Plan §3.2 time curve (lifetime progression decision) | 1 hour: Library L1 (AS 6–7, first node); 3 hours: first research branch (tier I–II nodes of one branch, AS 9–10); 30 days (AS 20): most of the advanced editor tools (tier IV, AS 18); everything with tier V at AS 23 (~day 60). Tier VI at AS 28 (1.1 cap), VII at AS 32 (1.2 cap) |
| Plan §3.8 | Inspiration cap 100 -> 300 (Library); steps in docs/24 §3.6: no Library 100, L1 120, L2 160, L3 200, L4 250, L5 300 |
| Plan §3.4, docs/11 §3.4 | Building a building needs no research; L3 and L5 need a tier II and tier IV node in any branch; tier <= Library level. No area-to-branch link (§3.5) |
| Plan §4.7, §4.11 | Advanced editor tools unlock gradually through research; a new player sees 6 buttons; free switching between tiers, no age lock |
| K15 | Research is instant |
| K18, K19 | The tree is text-free; icons are procedural, dictionary in docs/35 §3.14 |
| K20 | No node restricts existing creativity; it only adds |
| docs/11 §3.4 | A tool is never locked by both building level and research at the same time: copy, mirror, grouping, templates and axis symmetry are in the Workshop (docs/14 §3.4); they are not in this tree |

## 3. Rules and flows

### 3.1 Tier, Library level, AS, cost

| Tier | Library level | Earliest AS | Inspiration cost | Inspiration cap at that Library level | Release |
|---|---|---|---|---|---|
| I | L1 | 6 | 20 | 120 | 1.0 |
| II | L2 | 9 | 40 | 160 | 1.0 |
| III | L3 | 13 | 70 | 200 | 1.0 |
| IV | L4 | 18 | 110 | 250 | 1.0 |
| V | L5 | 23 | 160 | 300 | 1.0 |
| VI | L6 | 28 | 220 | 300 | 1.1 |
| VII | L7 | 32 | 280 | 300 | 1.2 |

- Library level AS values are from docs/11 §3.7 (L1 6, L2 9, L3 13, L4 18, L5 23); L6–L7 follow the docs/11 §3.9 gate rule (Library unlock at AS 6 -> L6 AS 28, L7 AS 32; since the release caps are 1.1 = 28 and 1.2 = 32, tier VI is reachable in 1.1 and VII in 1.2).
- Tier costs match docs/24 §3.6. Validator rule: a node's cost cannot exceed the Inspiration cap at the Library level where the node can be unlocked (holds on every row).
- **Prerequisites:** (a) the node's `minAs` value, (b) Library level >= tier, (c) the nodes in the `requires` list (the backbone node of the previous tier in the same branch). There are no prerequisites in other branches.

### 3.2 Research flow

```
LOCKED -> (requirements met) AVAILABLE -> (tap) PREVIEW -> (confirm) UNLOCKED
                                           -> (back) AVAILABLE
```

| Step | What happens |
|---|---|
| LOCKED | The node is a silhouette. On tap, the missing requirements appear as pictures: AS badge + remaining Liveliness bar, Library silhouette + level dots, the glowing line of the linked previous node |
| AVAILABLE | The node pulses gently; below it, the Inspiration jar cost (1–5 dots or a filling jar, docs/19 quantity rule). If Inspiration is not enough, the jar is a faded outline; the node can still be previewed |
| PREVIEW | The thing to be unlocked is animated: for a tool, the action icon plays its action; for a part/decor family, the renders rotate in turn; for a recipe, an input -> output picture |
| UNLOCKED | `research.unlock {id}` command: requirements are re-checked, Inspiration is deducted, the unlocks are granted, Effort Points (EP) 3 are written (docs/24 §3.8). Celebration 2–4 s (a leaf opens from the branch tip, the unlocked thing flies to the relevant shelf); skippable. A new tool arrives on the toolbar of the relevant tier with a one-time "unboxing" (docs/14 §3.4) |

Rules:
- Research cannot be undone (docs/46 non-undoable commands), but there is nothing to undo either: an unlock changes nothing, it only adds.
- When Inspiration is at the cap, the tree is highlighted when the Library panel opens (docs/12 §3.6 cap behavior).
- While the Library is STORED the tree cannot be opened, but unlocked nodes remain valid (docs/10 §3.3).
- Paid packs do not unlock nodes and do not reduce node costs (docs/24 §3.14).

### 3.3 Branches

| Branch | Code | What it adds | Backbone node count (1.0) | Total nodes |
|---|---|---|---|---|
| Building Parts | `yapi` | building part families, special part recipes, architectural decor | 5 | 8 |
| Editor Tools | `editor` | Free/Master Build tools, Animate behaviors | 5 | 8 |
| Color/Pattern | `renk` | pattern varieties, Drawing Board stamps, palette management | 5 | 7 |
| Terrain | `arazi` | path/fence/bridge/shore families, brush conveniences, new over paints (1.1) | 5 | 7 |
| Nature/Crafting | `doga` | plant and garden decor families, nature recipes | 5 | 7 |
| Life/Residents | `yasam` | interactive decor families used by residents and animals, festive decorations | 5 | 7 |

There is one "backbone node" per tier in each branch, and it is the prerequisite of the next tier. A "side node" is an extra option attached to the backbone; it is not a prerequisite for anything.

### 3.4 Node tables

Columns: **K** tier, **O/Y** backbone/side (omurga/yan), **AS** earliest AS, **İ** Inspiration cost, **Prerequisite** a node in the same branch, **Release**, **Unlocks** (reference), **Editor tier** (the tier where the unlocked tool appears; K Easy (Kolay), S Free (Serbest), U Master (Usta)).

**Branch 1 — Building Parts (`yapi`)**

| ID | K | O/Y | AS | İ | Prerequisite | Release | Unlocks | Editor tier |
|---|---|---|---|---|---|---|---|---|
| `research.yapi.kavisli_01` | I | O | 6 | 20 | — | 1.0 | Curved part family `part.curve.*` (6 parts, free; docs/14 §3.22 B) | S, U |
| `research.yapi.mekanik_01` | II | O | 9 | 40 | `kavisli_01` | 1.0 | Wheel recipe `recipe.part.wheel_01` (Workshop L2; with Animate "spin"; docs/22 #22) | S, U |
| `research.yapi.sihirli_01` | II | Y | 9 | 40 | `kavisli_01` | 1.0 | Magic support parts: cloud `part.magic.cloud_01`, magnet stone `part.magic.magnet_01` (free, `selfSupported`; docs/14 §3.22 J) | K, S, U |
| `research.yapi.suslu_01` | III | O | 13 | 70 | `mekanik_01` | 1.0 | Ornate Brick Arch recipe `recipe.part.brickarch_01` (arch span handle; docs/22 #23) | S, U |
| `research.yapi.mimari_01` | IV | O | 18 | 110 | `suslu_01` | 1.0 | Architectural ornament decor family: column, cornice (2 decor; docs/16 "Research" source) | — |
| `research.yapi.kule_01` | V | O | 23 | 160 | `mimari_01` | 1.0 | Roof ornament decor family: weathervane (1 decor, 3 color channels) | — |
| `research.yapi.kule_02` | VI | O | 28 | 220 | `kule_01` | 1.1 | Tower and dome part family II (parts that ship with the 1.1 content pack; within the 300-part budget) | S, U |
| `research.yapi.icmekan_01` | VII | O | 32 | 280 | `kule_02` | 1.2 | Interior building parts: mezzanine, stairwell (with the House interior in 1.2) | S, U |

**Branch 2 — Editor Tools (`editor`)**

| ID | K | O/Y | AS | İ | Prerequisite | Release | Unlocks | Editor tier |
|---|---|---|---|---|---|---|---|---|
| `research.editor.canlandirma_01` | I | O | 6 | 20 | — | 1.0 | The remaining 4 Animate behaviors: blink, make sound, toggle on tap, emit particles (spin, sway, bounce are on from the start; docs/14 §3.4) | K, S, U |
| `research.editor.serbest_dondurme_01` | II | O | 9 | 40 | `canlandirma_01` | 1.0 | Tilt (6 poses) + 1° yaw step. **This is the first Master tool: it unlocks the Master Build position** (§3.6) | U |
| `research.editor.hassas_01` | III | O | 13 | 70 | `serbest_dondurme_01` | 1.0 | Fine nudge (1 U), custom guides (max 8), floor section (docs/14 §3.4) | U |
| `research.editor.cogaltma_01` | III | Y | 13 | 70 | `serbest_dondurme_01` | 1.0 | Array duplicate, radial duplicate, duplicate along a path (count 2..24) | U |
| `research.editor.modul_01` | IV | O | 18 | 110 | `hassas_01` | 1.0 | Make / edit module; nested modules (max depth 3; docs/14 §3.10) | U |
| `research.editor.dairesel_simetri_01` | V | O | 23 | 160 | `modul_01` | 1.0 | N-fold radial symmetry (N = 2..12). With this node all of 1.0's advanced editor tools are unlocked (axis symmetry is Workshop L5, AS 22) | U |
| `research.editor.ezgi_01` | VI | O | 28 | 220 | `dairesel_simetri_01` | 1.1 | Extra sound palettes for the Melody Box: bell, marimba, kalimba (the Melody Box itself ships free with release 1.1) | S, U |
| `research.editor.kural_01` | VII | O | 32 | 280 | `ezgi_01` | 1.2 | Extra trigger/action blocks for rule blocks: "when the weather changes", "when an animal approaches", "change color" (the basic 2-block set ships free with release 1.2) | S, U |

**Branch 3 — Color/Pattern (`renk`)**

The full palette, 1–3 color channels, basic patterns (stripe, dot, check, wave), saving your own palette and the eyedropper are available from day one (K20, plan §4.11). This branch only adds variety.

| ID | K | O/Y | AS | İ | Prerequisite | Release | Unlocks | Editor tier |
|---|---|---|---|---|---|---|---|---|
| `research.renk.desen_01` | I | O | 6 | 20 | — | 1.0 | Pattern variety I: zigzag, plaid, star scatter | S, U |
| `research.renk.damga_01` | II | O | 9 | 40 | `desen_01` | 1.0 | Drawing Board stamp set II (12 stamps) + thin round brush | K, S, U |
| `research.renk.desen_02` | III | O | 13 | 70 | `damga_01` | 1.0 | Pattern variety II: fish scale, honeycomb, flower scatter; 15° steps for pattern angle | S, U |
| `research.renk.ustalik_01` | IV | O | 18 | 110 | `desen_02` | 1.0 | Palette management tab: "pull the creation's colors into the palette", "swap color" (map one color to another across the whole creation); docs/14 §3.4 "color mastery" | U |
| `research.renk.desen_03` | V | O | 23 | 160 | `ustalik_01` | 1.0 | Pattern variety III: mosaic, lace, pinwheel | S, U |
| `research.renk.kaleydoskop_01` | VI | O | 28 | 220 | `desen_03` | 1.1 | 6-fold and 8-fold kaleidoscope modes for the pattern generator (the 4-fold mode ships free with the pattern generator) | S, U |
| `research.renk.tekrar_01` | VII | O | 32 | 280 | `kaleydoskop_01` | 1.2 | Half-drop and mirror repeat patterns for fabric and wallpaper patterns | S, U |

**Branch 4 — Terrain (`arazi`)**

Terrain tools unlock by AS and are not tied to this branch: paint, paint eraser, eyedropper at AS 9; height, flatten, ramp at AS 14; water brush at KT2 (docs/17 §3.6). All 12 ground paints unlock together at AS 9. This branch adds linear and shore decor families and brush conveniences.

| ID | K | O/Y | AS | İ | Prerequisite | Release | Unlocks | Editor tier |
|---|---|---|---|---|---|---|---|---|
| `research.arazi.yol_01` | I | O | 6 | 20 | — | 1.0 | Path and fence family I: gravel path, stick fence (2 decor families; line-drag, docs/16 §3.5) | — |
| `research.arazi.kopru_01` | II | O | 9 | 40 | `yol_01` | 1.0 | Wooden bridge family (`placementRule: "water"` + `spanToLand: true`; docs/16 §3.4) | — |
| `research.arazi.kiyi_01` | III | O | 13 | 70 | `kopru_01` | 1.0 | Shore ornaments: rock cluster, reed cluster (2 decor) | — |
| `research.arazi.teras_01` | IV | O | 18 | 110 | `kiyi_01` | 1.0 | Retaining wall family: stone wall that sits on a height edge (1 decor family; line-drag) | — |
| `research.arazi.genis_firca_01` | V | O | 23 | 160 | `teras_01` | 1.0 | 7x7 brush size for the paint, paint eraser and flatten tools (the 256-cell per-stroke limit is kept; docs/17 §3.6) | — |
| `research.arazi.ust_boya_01` | VI | O | 28 | 220 | `genis_firca_01` | 1.1 | New over paints: tile paving, leaf carpet (docs/17 scope "1.1–1.2 new paints") | — |
| `research.arazi.dere_01` | VII | O | 32 | 280 | `ust_boya_01` | 1.2 | Stream and waterfall decor family (water flow that sits on a cliff edge; water cell rules in docs/17) | — |

**Branch 5 — Nature/Crafting (`doga`)**

| ID | K | O/Y | AS | İ | Prerequisite | Release | Unlocks | Editor tier |
|---|---|---|---|---|---|---|---|---|
| `research.doga.cicek_01` | I | O | 6 | 20 | — | 1.0 | Flower and shrub decor family: lavender shrub, wild rose (2 decor) | — |
| `research.doga.fener_01` | II | O | 9 | 40 | `cicek_01` | 1.0 | Garden Lantern recipe `recipe.workshop.lantern_01` (Workshop L2; gives light at night; docs/22 #15) | — |
| `research.doga.meyve_01` | III | O | 13 | 70 | `fener_01` | 1.0 | Fruit tree decor (1 decor, appearance changes with the season) | — |
| `research.doga.teleskop_01` | IV | O | 18 | 110 | `meyve_01` | 1.0 | Garden Telescope recipe `recipe.lab.telescope_01` (Laboratory L3; docs/22 #34) | — |
| `research.doga.kristal_01` | V | O | 23 | 160 | `teleskop_01` | 1.0 | Glowing crystal cluster decor (1 decor; night light budget in docs/16) | — |
| `research.doga.kumas_01` | VI | O | 28 | 220 | `kristal_01` | 1.1 | Tailor (1.1) patterned fabric recipes (3) | — |
| `research.doga.sera_01` | VII | O | 32 | 280 | `kumas_01` | 1.2 | Greenhouse (1.2) out-of-season flower bed family (3 decor) | — |

**Branch 6 — Life/Residents (`yasam`)**

| ID | K | O/Y | AS | İ | Prerequisite | Release | Unlocks | Editor tier |
|---|---|---|---|---|---|---|---|---|
| `research.yasam.bulusma_01` | I | O | 6 | 20 | — | 1.0 | Picnic table (1 decor; 4 seating points, used by residents) | — |
| `research.yasam.istek_01` | II | O | 9 | 40 | `bulusma_01` | 1.0 | Name sign with emblem (1 decor; placed in front of a resident's house, the emblem is printed on it) | — |
| `research.yasam.oyun_01` | III | O | 13 | 70 | `istek_01` | 1.0 | Hopscotch stones (1 decor; child residents and the character play on it) | — |
| `research.yasam.hayvan_01` | IV | O | 18 | 110 | `oyun_01` | 1.0 | Cat scratching tower (1 decor; animal interaction point, docs/21) | — |
| `research.yasam.senlik_01` | V | O | 23 | 160 | `hayvan_01` | 1.0 | Bunting (1 decor; takes a Drawing Board print, line-drag) | — |
| `research.yasam.yasayan_01` | VI | O | 28 | 220 | `senlik_01` | 1.1 | Extra point types for Living Creations: dance, play, sleep (seating/light/sound points ship free with Living Creations in 1.1; docs/14 §3.12) | S, U |
| `research.yasam.sahne_01` | VII | O | 32 | 280 | `yasayan_01` | 1.2 | Extra pose sets for stage mode (12 poses) | — |

**Counts (1.0):** 32 nodes (6 branches x 5 backbone + 2 side). Inspiration total: backbone 6 x 470 = 2,820 + side 40 + 70 = **2,930 Inspiration**. Decor unlocked by research: 20 (yapi 3, arazi 6, doga 6, yasam 5; including the lantern and telescope recipes) = the docs/16 §3.2 "Research" row. Building parts unlocked by research: 8 (curved 6, magic 2), special part recipes 2 (wheel, ornate arch), decor recipes 2 (lantern, telescope). 1.1–1.2: 12 nodes (6 x VI + 6 x VII), 3,000 Inspiration.

### 3.5 Building gate (docs/11 §3.4)

There is **no link** between a building's area and a research branch (decision G0). Rule:
- Building it (L1): needs no research.
- L3: at least one tier II node must be unlocked **in any branch**.
- L5: at least one tier IV node must be unlocked in any branch.

So the player researches the branch that interests them (K20: freedom of choice); for example, building or upgrading the Observatory does not require the Editor branch. 1.1–1.2 buildings use the same rule.

Check: tier II can be unlocked at AS 9 and IV at AS 18; in the docs/11 tables the earliest L3 is AS 9 (House, Garden) and the earliest L5 is AS 21 (House, Garden), so no upgrade gate comes before the Library. Each gate is passed with a single 40–110 Inspiration node in the branch the player chose.

### 3.6 Easy Build -> Free Build -> Master Build transition

The tier switch is free; there is no age, level or payment lock (docs/14 §3.3). Research **does not lock** tiers; it **adds tools** to the tiers' toolbars.

| Tier | When it appears | Which nodes add what | What exists without nodes |
|---|---|---|---|
| Easy Build | Start (default) | `editor.canlandirma_01` (4 behaviors), `yapi.sihirli_01` (cloud, magnet stone), `renk.damga_01` (stamps) also appear in Easy | 6 tools: Parts box, Paint, Rotate, Delete, Undo, Idea; 16 preset sizes; Animate (spin, sway, bounce); Drawing Board |
| Free Build | The switch is on from the start; introduced at AS 10 (docs/62) | `yapi.kavisli_01`, `yapi.mekanik_01`, `yapi.suslu_01`, `renk.desen_01..03`, `renk.damga_01` add to the parts box and the paint panel | Free position, rotation 90/45/15, scale, shape handles (stretch, bend, taper), color, basic patterns, eyedropper, lock, hide; Workshop L2: duplicate, copy/paste, mirror; Workshop L3: multi-select, group, align, template |
| Master Build | When `editor.serbest_dondurme_01` is unlocked (tier II, AS 9 ~ hour 3); before that, the switch's Master position is a silhouette and shows this node's picture on tap | II `serbest_dondurme_01` (tilt, 1° yaw) -> III `hassas_01` (fine nudge, guides, floor section) and `cogaltma_01` (array/radial/path duplicate) -> IV `modul_01` (modules) -> V `dairesel_simetri_01`; also IV `renk.ustalik_01` (palette management) | Everything in Free Build; Workshop L5 axis symmetry (AS 22) |

Transition tree (backbone, left to right in the text-free view):

```
KOLAY -- (switch) -- SERBEST -- editor II: serbest_dondurme_01 --> USTA position unlocks
  |                     |                         |
  | canlandirma_01 (I)  | kavisli_01 (I)          +- III hassas_01 -- IV modul_01 -- V dairesel_simetri_01
  | sihirli_01 (II)     | desen_01..03            +- III cogaltma_01
  | damga_01 (II)       | mekanik_01, suslu_01    +- IV renk.ustalik_01
```

K20 check: (a) no node removes a tool from a tier; (b) when a creation built in Master is opened in Easy, its parts do not change (docs/14 tier downgrade rule); (c) if someone else's Blueprint contains parts from a node that is not unlocked, the Blueprint can still be visited and saved; only the missing parts are shown as pictures (plan §4.9); Blueprints made of free basic parts can be built by anyone; (d) the Free Workshop is free with everything that is unlocked.

### 3.7 Visual presentation (text-free tree)

| Element | Appearance | Icon (docs/35 §3.14) |
|---|---|---|
| Panel entry | Tap the Library -> building panel -> research button | `icon.prog.research` |
| Tree | A trunk in the middle (Library silhouette); 6 branches fan upward from the trunk; a branch icon at the base of each branch; tiers run bottom to top along the branch (I at the bottom). A side node splits off the backbone on a short stem | branch icons `icon.research.yapi`, `.editor`, `.renk`, `.arazi`, `.doga`, `.yasam` |
| Node | A picture of what it unlocks inside a round leaf: for a part/decor/recipe, the object's render (family 1); for a tool, its existing action icon (e.g. `icon.edit.array`, `icon.edit.nudge`, `icon.edit.section`, `icon.edit.module`, `icon.edit.symmetry`, `icon.anim.animate`, `icon.edit.pattern`) | family 1 or family 2 |
| Locked node | Faded silhouette + `icon.st.locked`; missing requirements shown as pictures on tap | `icon.st.locked` |
| Cost | Inspiration jar below the node; costs 20–280 shown as the jar's fill ratio, the number is secondary | `icon.cur.ilham` |
| AS requirement | AS badge + remaining Liveliness bar | AS flag (docs/44) |
| Library level requirement | Small Library silhouette + 1–7 dots | `icon.prog.upgrade` |
| Connection | Unlocked line is solid and bright; locked line is dashed | — |
| Unlock moment | The leaf opens, and the picture inside flies to the relevant shelf (parts box, catalog, toolbar, recipe) | — |

- Labels are secondary (if "Show labels" is on, the node name appears in small type); the tree is complete without labels (text-free build test).
- Long-pressing a node plays the action of the tool it will unlock as a small preview (plan §6.1).
- Touch targets are at least 48 dp (the 64 dp button rule in Easy Build applies to panel buttons); the tree cannot be zoomed and fits on one screen; at 320 dp width the branches wrap onto two rows.

## 4. Data

Schema `docs/47` §4.1.8 (`Research`). Definition file: `content/defs/research/<id>.json`. Player state: `SaveRoot.research.done: number[]` (list of defIx).

```json
{
  "id": "research.editor.serbest_dondurme_01",
  "ver": 1, "since": "1.0.0", "pack": "core", "tags": ["research", "tool"],
  "nameKey": "research.editor.serbest_dondurme_01.name",
  "origin": "base",
  "branch": "editor", "tier": 2, "minAs": 9,
  "requires": ["research.editor.canlandirma_01"],
  "cost": { "inspire": 40 },
  "unlocks": [ { "kind": "tool", "key": "tilt" }, { "kind": "tool", "key": "yaw_1deg" }, { "kind": "feature", "key": "editor_tier_master" } ],
  "editorTier": "master",
  "icon": "icon.edit.rotate"
}
```

```json
{
  "id": "research.doga.fener_01",
  "ver": 1, "since": "1.0.0", "pack": "core", "tags": ["research", "recipe"],
  "nameKey": "research.doga.fener_01.name", "origin": "base",
  "branch": "doga", "tier": 2, "minAs": 9,
  "requires": ["research.doga.cicek_01"],
  "cost": { "inspire": 40 },
  "unlocks": [ { "kind": "recipe", "id": "recipe.workshop.lantern_01" } ]
}
```

Building gate format (docs/11 §4): `"requires": { "as": 13, "research": { "branch": "yasam", "tier": 2 } }`.

Validator rules (`pnpm content:build`):

| Code | Rule |
|---|---|
| R01 | ID format `research.<branch>.<name>_nn`; `branch` matches the branch in the ID |
| R02 | `cost.inspire` = the tier cost (§3.1) and <= the Inspiration cap at the tier's Library level |
| R03 | `minAs` >= the AS of the tier's Library level |
| R04 | `requires` only a lower-tier node in the same branch; no cycles |
| R05 | Each branch has exactly one backbone node in every tier I–V for 1.0 |
| R06 | `unlocks` cannot be empty; `kind` only from the docs/47 `Unlock` types (`tool`, `family`, `recipe`, `item`, `feature`); numerical gains (`yield`, `discount`, `capacity`, `speed`) are forbidden |
| R07 | A tool cannot be in both a Workshop level's and a node's `unlocks` list (docs/11 §3.4) |
| R08 | The basic free parts (docs/14 §3.22 A, C, D, E, F; balloon and rope from J) cannot appear in any `unlocks` list (K20: they are available from the start) |
| R09 | The total of 1.0 decor unlocks equals the docs/16 §3.2 "Research" row (20) |

## 5. Failure cases

| Case | Cause | Prevention | Detection | Recovery |
|---|---|---|---|---|
| Node ID removed from content | content update | IDs are never deleted; `deprecated` + `remapTo` (docs/48) | load | remap; otherwise the `done` entry is kept and the unlocks stay valid |
| Node unlocked but its unlock missing | old save; an unlock was added to the node in a new release | on load, unlocks are re-derived from the `done` list (not written to the save) | load | derivation |
| Confirm without enough Inspiration | UI race | cost re-checked inside the command | command rejected | the confirm button dims; the jar fades |
| Cap drop (Library STORED) | the player stored the Library | the cap contribution is kept (docs/10 §3.3) | — | — |
| Save with skipped tier order | corruption or editing | `requires` check | plausibility check (docs/42) | the node stays unlocked (no penalty), `integrity` note |
| Unopened family in someone else's Blueprint | Blueprint code import | missing items listed as pictures | import validator | the Blueprint can be visited and saved; the missing parts can be built once unlocked |
| Building gate deadlock | no tier node in the mapped branch | R05 | content validator | the build fails |

## 6. Tests and acceptance criteria

- Content validator R01–R09: 0 errors on every build.
- Unit: for every node, the `research.unlock` requirement check (AS, Library level, `requires`, Inspiration), Inspiration deduction, granting of unlocks; rejection of a second unlock; not entering the undo stack.
- Property-based: in random command sequences `done` only grows; Inspiration never goes negative; no node unlock removes an existing tool/part (the tool set before and after an unlock is in a subset relation).
- Bot: at AS 6 the tier I node of every branch can be unlocked; the whole 1.0 tree can be unlocked at AS 23; every building gate is passed with a single node in the mapped branch.
- Simulator (docs/24): the active profile has unlocked the I–II nodes of at least one branch by hour 3 (AS 10), the `editor` branch up to tier IV by day 30 (AS 20), and everything by ~day 60 (AS 23); the whole 1.0 tree (2,930 Inspiration) can be unlocked when the casual profile reaches AS 23 (long-horizon run; `docs/24` §3.4 casual target); the time-at-Inspiration-cap alarm (docs/12 §3.6) does not trigger.
- Text-free build: >= 4 out of 5 children aged 4–6 unlock a node in the tree and find the unlocked part in the editor (docs/50 play session protocol).
- Text-free build: an adult recognizes the first Master tool (`serbest_dondurme_01`) from its silhouette in the tree, unlocks it and switches to the Master position.
- K20 test: with a save that has never done any research, the default tools of Easy and Free Build, the 44 free parts, the full palette and the Free Workshop all work completely.
- K15 test: the result of `research.unlock` is in the state in the same frame; there is no waiting state.

## 7. Dependencies

| Document | Why |
|---|---|
| docs/10 | Library building, STORED rule |
| docs/11 | Library level AS values, building gate rule (§3.5 mapping), L6–L7 gate |
| docs/12 | Inspiration source, cap behavior |
| docs/14 | Editor tiers and tool catalog, part families (§3.22) |
| docs/16 | Decor families, line-drag, the 20 decor from the "Research" source |
| docs/17 | AS gates of the terrain tools, brush rules |
| docs/22 | Recipes unlocked by research |
| docs/24 | Inspiration economy: caps, tier costs, EP, simulator |
| docs/35 | Icon dictionary (§3.14), action icons |
| docs/46, docs/47 | `research.unlock` command, `Research` schema |
| docs/61, docs/62 | First research (minutes 45–60), first branch (hour 3), Master position (AS 9) |

## 8. New constants (proposed)

All are to be validated with the economy simulator.

| Name | Value | Note |
|---|---|---|
| Branch count / codes | 6: `yapi`, `editor`, `renk`, `arazi`, `doga`, `yasam` | |
| Tier -> Library level -> AS | I–VII -> L1–L7 -> 6, 9, 13, 18, 23, 28, 32 | docs/11; VI/VII = 1.1/1.2 cap |
| Tier costs | 20 / 40 / 70 / 110 / 160 / 220 / 280 | docs/24 §3.6 |
| 1.0 node count | 32 (30 backbone + 2 side) | |
| 1.0 Inspiration total | 2,930 | |
| 1.1–1.2 node count / Inspiration | 12 / 3,000 | |
| 1.0 decor unlocked by research | 20 | same as docs/16 |
| 1.0 building parts unlocked by research | 8 (curved 6, magic 2) | docs/14 §3.22 |
| Building gate mapping | §3.5 | "tier X" = any node of tier X in the branch |
| First Master tool | `research.editor.serbest_dondurme_01`, tier II, AS 9 | unlocks the Master Build position |
| Wide brush | 7x7 (paint, eraser, flatten) | within the docs/17 256-cell limit |
| Stamp set II | 12 stamps | |
| Tree screen | single screen, no zoom; node >= 48 dp | |
