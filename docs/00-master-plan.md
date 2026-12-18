# MİNİK ADA (working title / code name: `minik`) — Master Production Plan

Source: `D:\opus55 deneme\yeni 98.txt` (a 111-section brief). This file is the **master system plan**: locked decisions, the design skeleton of every system, technical architecture, production pipeline, phases and gates. The first job after approval (Phase 0) is to expand this plan into the full 64-section production documentation (`docs/`); code starts only in Phase 1.

---

## 0. Context

- **Request:** A cute, pastel mobile game with an isometric/diorama feel, in which the player builds their own tiny island, customizes their character and makes their own objects from ready-made parts; ad-free and able to grow for years. The brief says "plan first, no code".
- **State of the folder:** Only the brief file exists; no code, repo or visuals. The **reference image** mentioned in the brief **is not in the folder** -> the visual direction was derived from the brief's list of adjectives (§6). If images arrive, only `docs/35` is updated.
- **Production reality (assumption):** Team = 1 person (the product owner) + Claude Code. No art team. The plan is built around this reality: everything must be producible as text/code and automatically verifiable.
- **North-star sentence:** "Bana ait minik bir dünya." ("A tiny world of my own.")

---

## 1. Locked Decisions

| # | Topic | Decision | Rationale (short) |
|---|---|---|---|
| K1 | Engine/stack | **TypeScript + Babylon.js (WebGPU, WebGL2 fallback) + Svelte 5 UI + Capacitor** | §7.1 comparison. If the Phase 1 spike fails, the fallback is Godot 4 |
| K2 | Orientation | **Locked to portrait on phones**, portrait+landscape on tablets | One hand, bottom-sheet UI, portrait share content. Photo mode output ratio is device-independent (9:16, 1:1, 4:5, 16:9) |
| K3 | Progression axis | **A single level: Island Level (AS 1–40)**. No "player level"; instead a 10-strand **Affinity** trace | Two XP bars are confusing; affinities do not create class locks |
| K4 | Currencies | **Coins (Sikke)** (soft), **Inspiration** (earned by playing, the unlock unit), **Pearls** (premium, small amounts earnable), 10 materials, event token (temporary) | Each has a single purpose (§3.8) |
| K5 | Revenue model | Free download, ad-free; **directly priced permanent packs** + a non-expiring Festival Pass (1.1–1.2) + (1.6, online) an optional Island Club membership | No loot boxes, no FOMO, no selling power (§3.9) |
| K6 | Creation format | **Modular parts + connection graph + budget**; no free-form meshes. A finished creation is **baked** into a single mesh | The "I can make anything" feeling at a bounded technical cost |
| K7 | Physics | No real-time physics. **Support = reachability of the ground in the connection graph** | Deterministic, cheap, saveable |
| K8 | Coordinates | **Integer fixed point** (1 cell = 16 units), angles as 1° integers, scale in 0.25 steps | Eliminates the whole class of NaN/drift/z-fighting/save corruption bugs at the root |
| K9 | State management | **Command pattern**: every change is a `Command` -> undo/redo, the save log, the sync op-log and analytics use the same mechanism | Single source of truth, no giant GameManager |
| K0 | **Release strategy** | **For now the game is offline only: NO own server, accounts, cloud saves, friends/visits or subscriptions.** 1.0 and all 1.x updates are offline. The online layer (1.5+) exists **only as a plan**: it has no schedule and is not implemented; it starts with a separate decision after launch. The architecture is built ready for it from day one (§7.10), but not a single line of online code is written | Prove the game first; child safety and store approval are easy; no operations/moderation load |
| K10 | Social (1.5+) | **Asynchronous, read-only visits**, preset reactions, no free chat. 1.0 has only external sharing (photo/card/Blueprint code) | Child safety + moderation cost |
| K11 | Authority model | 1.0: everything **on the device**; purchases via store receipts (non-consumable products, restored through the store). 1.5+: Pearls, entitlements, event rewards and published UGC become server-authoritative | Fully playable offline; the areas to migrate later live in a separate module |
| K12 | Backend | **1.0: none, and no third-party data-collecting SDKs either.** Only store billing: **StoreKit 2 on iOS, Google Play Billing on Android** (a thin native Capacitor plugin, a single `Iap` interface). Crash data: the stores' own dashboards (App Store Connect, Play Vitals) + an on-device diagnostic log. Online target: **Firebase** (Auth, Firestore, Cloud Storage, Cloud Functions, Hosting/CDN) | Zero servers, zero data collection -> child safety and store approval are easy |
| K13 | Art production | **Fully procedural geometry**: parametric models, clothing, LODs and **icons** are generated from code with our own TypeScript geometry kit (`packages/geo`); a single palette-atlas material. No ready-made kits/stock assets | "Everything in the world is geometry": consistent style, perfectly fitting parts, scaling without artists (§6.1, §3.5.1, §8) |
| K14 | Age and store | **Target 4+.** The game is **designed to comply** with Apple Kids Category and Google Families rules: no data collection, external links and purchases behind a parent gate, no ads. 1.0 does not ask for age — **everyone is protected as if they were a child**. "Kid Mode" is not a separate mode, it is **the default state**; an adult who passes the parent gate can relax settings one by one (free-text naming, share sheet, export/import); relaxations stay on the device and reset with a single tap | A child who cannot read or write must be able to play too; parental trust = acceptance |
| K18 | Text-free playability | **The whole game can be played without reading text.** Every function is conveyed with an original icon + animation + sound; text is only a secondary label (§5.4) | Ages 4–6 cannot read; it also lowers the localization load |
| K19 | Icon rule | **Emoji, keyboard/Unicode symbols, icon fonts and stock icons are FORBIDDEN.** All icons are generated procedurally from the game's own geometry language; object icons are renders of the real model (§6.1) | Makeshift icons = cheap feel; icons are the main language in this game |
| K20 | **Creativity first** | Creativity is locked behind neither money nor grind: **basic building parts are unlimited and free**, the color palette is complete from day one, experimenting in the Free Workshop is free. The same system is "lego" for a 4-year-old and a "design tool" for an adult (§4.11). Progression only adds *variety* and *tools*; it never grants or withholds permission | The game's reason to exist; if any other decision conflicts with this, this wins |
| K15 | Timers | **None at all.** Construction, upgrades, crafting, research and expeditions happen **instantly** (2–4 s celebration animation). No waiting, speed-ups, time skips, "ready when you come back" mechanics, construction slots or notifications. Pacing is built only through **effort and progression**: gathering materials, Liveliness thresholds, research, recipes. *Exempt:* safety delays (the 3 min undo window for Pearl spending, the 30 s wait after 3 wrong answers at the parent gate, the 30-day undo window for online account deletion) do not count as gameplay timers | Waiting is meaningless for a child; without selling time the economy stays honest |
| K16 | Day/night | Not tied to the real clock; a 40 min cycle + free choice with the **Sky Dial** once unlocked | Nobody is penalized because of their clock |
| K17 | Languages | **1.0 is Turkish only, top to bottom.** But the i18n infrastructure is complete from day one (§5.5): a new language = adding a language pack folder; code/layout do not change. Font, line-breaking and layout support for writing systems such as Chinese/Japanese/Korean/Arabic is ready and tested in CI | Text is never embedded in code; adding a language later does not require a rewrite |

---

## 2. Vision and Loops

**Core fantasy:** I have a toy box; with the parts inside I build my own tiny world, and that world comes alive.

**Design pillars (every feature is tested against them):**
1. **My world** — no two islands are ever the same (parcel choice, free placement, creations).
2. **Progression unlocks freedom** — levels grant *new parts/tools/areas*, not numbers.
3. **Toy feel** — sound+haptics+squash on every touch; objects "come out of the box".
4. **No punishment** — no hunger/decay/missed rewards/broken streaks.
5. **Mobile budget from day one** — every system has a numeric budget.
6. **Extends through data** — new content = data + assets, not code.

**Target audience:** **Everyone 4+.** Three tiers in the same game: 4–7 (plays without reading, with one finger, with Easy Build) · 8–14 (creative editor, collections) · 15+ "cozy/decor" players (deep editor, themed zones). Not childish; simple and elegant. Player types: decorator, collector, builder, explorer, completionist, social, character customizer, casual, creative, optimizer — at least one progression source for each (§3.3 Liveliness sources).

**Core loop (30 s–5 min):** `LIVE (do an activity -> Inspiration + materials) -> BUILD/CREATE (place, combine) -> COME ALIVE (the island reacts: visitors, Liveliness) -> UNLOCK (new parts/parcels/recipes)`.
The brief's 10-step chain is linear and long; instead, a two-ring structure:
**Meta loop (day–week):** `PROJECT (themed zone, large structure) -> SHARE (photo, Blueprint, challenge) -> EXPLORE (other people's islands, seasons) -> new project idea`.
The reason to come back is not "I have to" but "my unfinished project and what changed on my island".

---

## 3. Game Systems

### 3.1 Island and Expansion
- **Grid:** 1 cell = 1 m. The island consists of **parcels** (8×8 cells). Start with 4 parcels (16×16). The 48×48 island area (36 parcels) is available from 1.0 on; **the cap on unlockable parcels depends on AS**: 1.0 (AS 25) 22 parcels, 1.1 (AS 28) 26, 1.2 (AS 32) 30, 1.3 (AS 36) 33, 1.4 (AS 40) 36 parcels; v2.0 96×96 + additional islands.
- **Owning documents for the day cycle and the Sky Dial:** `docs/08` (cycle, phases, weather) and `docs/10` Observatory (Sky Dial UI).
- **Parcel choice belongs to the player:** any neighboring parcel on the border can be unlocked -> the island's shape is personal (long, L, ring...). Some parcels show a **discovery marker** (wreckage, rocks, ancient stone): unlocking it grants a discovery/recipe.
- **Unlock requirement:** AS threshold + Coins + 1–2 materials; every 5th parcel has a "milestone project" (e.g. repair the bridge). Cost `P(n) = 200 · 1.35^n` (risk of a grind wall for n > 18; the piecewise formula in `docs/24` §8 is tested in the simulator and the winner is locked with an ADR).
- **Zones (Home/Nature/Sports...) are not fixed:** the player tags and names an area; there is no zone bonus (to avoid creating optimization pressure); only music/ambience/visitor behavior changes.
- **Terrain:** per-cell height level {-1 water, 0, 1, 2, 3} + a ground paint layer (grass, sand, stone, path, snow...). Cliff/ramp edges are automatic (a marching-squares-like pattern set) -> impossible geometry cannot be produced. Rule: if the neighboring cell difference is ≤1, a walkable ramp can be placed; building footprints need flat ground (automatic "flatten" suggestion).
- **Themes** (tropical, forest, winter...): a data pack that swaps the ground/tree/water/sky asset set; it does not touch placement or progression; can be applied per parcel.

### 3.2 Progression: Island Level and Affinities
- **Lifetime progression principle:** This is not a game that is "finished in 2 days and deleted" but one played for years. The first session is generous and fast (an unlock every 5–10 minutes), then progression **slows down gradually**; **AS 40 is a hard and prestigious goal**: about **2 years** for an active player (~1.5 hours a day), 4–6 years for a casual player (~30 min a day). But the slowness comes from **novelty, not grind**: in the late game CP comes only from *new* things (a creation type made for the first time, a new collection entry, a new discovery, new seasonal content, Master Works); repeating the same thing adds almost nothing to CP. So only a player who has seen the content that arrives over the years and has really created a lot reaches AS 40. While leveling is slow the player is never idle: creativity (K20), collections, seasons and discoveries are always open regardless of level.
- **Liveliness Points (CP)** -> Island Level. The threshold formula has two regions: `CP(n) = 50 · n^1.8` (n ≤ 20; fast start) and `CP(n) = 50 · n^1.8 · 1.10^(n−20)` (n > 20; prestigious late game). The exact coefficients are locked in the economy simulator so as to hit the curve below. CP sources are deliberately many: building/upgrading buildings, placing **unique** objects (copy spam gives no CP, the first 3 copies give diminishing returns), completing creations, discoveries, collection pages, visitor requests, photo quests. After AS 20, a "novelty multiplier": repeated source types (the same request type, the same recipe, a similar creation) give a small fraction (20%) of CP; new types give full CP. **Late-content CP scale:** CP values of content arriving with 1.1–1.4 are scaled by release (new buildings/collections/discoveries give CP proportional to threshold growth); this keeps AS 40 reachable without exploding the content count.
- **Affinities (10):** curious, creative, sporty, musical, explorer, collector, builder, gourmet, scientist, artist. Each has levels 1–10 from the related activity; a level -> animations, dialogue, cosmetics, quests specific to that area. They all rise together; the "top 3" become badges on the character card. No locks, no resets.
- **Research (Library):** a branching tree where Inspiration is spent; it unlocks **creative tools and part families** (mirror, symmetry, free rotation, curved parts...). It unlocks possibilities, not power. Building a building needs no research; L3/L5 upgrades require a node from **any branch the player chooses** (no area-to-branch link). The full definition of the tree (branches, tiers, Inspiration costs) is in `docs/65-research-tree.md`.
- **Time curve (target; "active" profile = ~3×30 min a day; the first rows are cumulative play time, 30 days and beyond are calendar time; the casual profile (~30 min a day) is ~3 times slower in the early game, and the gap closes in the late game because both are bounded by content flow; verified with the economy simulator):**

| Time | What the player has |
|---|---|
| 10 min | Character's first outfit set, House L1, Garden L1, 12+ decor, AS 3 |
| 30 min | Workshop L1, first upgrade, first parcel (5th), first **own creation** named, first photo, AS 5 |
| 1 hour | Cafe L1, first visitor NPC, crafting, Library L1, 6 parcels, AS 7 |
| 3 hours | First research branch, 8 buildings, terrain painting, AS 10 |
| 1 day | Day/night discoveries, first pet, saving Blueprints, 9 parcels, AS 11 |
| 3 days | Market, buildings at L3, Blueprint code import/export, AS 13 |
| 7 days | Terrain height editing and all sample islands embedded in the app (AS 14; offline browsing, no internet needed), first specialization (L4), first weekly creative theme (embedded), 12 parcels, AS 15 |
| 30 days | 16 parcels, 2nd theme, most advanced editor tools, all 16 buildings unlocked (most built), AS 20 |
| 90 days | 22 parcels, 16 buildings, most 1.0 buildings at L4–L5, AS 25 (1.0 cap; CP accumulates past the cap and is applied with the new release) |
| 6 months (1.1) | 26 parcels, first 1.1 buildings, ~40% of collections, AS 28–29 |
| 1 year (1.2–1.3) | 30–33 parcels, a full seasonal cycle, all 1.0 buildings at L5, AS 33–34 |
| 18 months (1.3–1.4) | Most buildings at L6–L7, ~75% of collections, AS 37 |
| 2 years (1.4) | **AS 40**: 36 parcels, all buildings at L7, the content of two seasonal cycles; the "Ada Ustası" ("Island Master") title. Master Works and the second island come with 2.0 |

### 3.3 Buildings
Every building carries a **function**; there are no pure-decor buildings (decor is a separate catalog anyway). 6 areas, 24 core buildings:

| Area | Building | Reason to exist |
|---|---|---|
| Home | House | Wardrobe, outfit slots, sleep (advances the day), interior (v1.2) |
| Home | Workshop | Crafting + the gateway to the **Creation Editor**, Blueprint shelf |
| Home | Storehouse | Material capacities |
| Home | Master's Hut | Master NPCs: building exterior cladding, milestone projects (bridge repair etc.), help with bulk moving/rearranging |
| Nature | Garden | Plants/fiber/flowers, seed collection |
| Nature | Grove & Quarry | Wood, stone, metal, crystal (tap to gather; resource nodes refresh **not with time but with play**: they fill as you do other activities/gathering) |
| Nature | Greenhouse | Rare plants, out-of-season flowers |
| Nature | Animal Corner | Pet friendship, pet cosmetics |
| Nature | Pier | Fish/seashell collection, mini-game |
| Knowledge | Library | Research tree, reading activity |
| Knowledge | Laboratory | Processed material (glass; the 10th material), surface effects, color palettes (paint/alloy is not a material; in 1.1 it is an L4+ surface effect) |
| Knowledge | Observatory | Night discoveries, Sky Dial (time/weather selection) |
| Knowledge | Museum | Collection exhibit -> CP, attracts visitors |
| Art | Art Studio | Pattern/material finishes for the editor |
| Art | Music Studio | Island music layers, record collection |
| Art | Photo Studio | Poses, filters, frames |
| Art | Tailor | Clothing crafting, recoloring |
| Movement | Sports Field | Modular (football/basketball/tennis surfaces), unlocks emotes/animations |
| Movement | Beach & Pool | Relaxation activities, summer content |
| Movement | Playground | Child NPCs, mini-game |
| Community | Cafe | Visitor requests -> Coins; recipe collection |
| Community | Market | Rotating merchant, selling surplus materials (inflation valve) |
| Community | Square | Events, creative challenge board |
| Community | Harbor | Friend visits (1.5+), **Discovery Balloon** (short expedition mini-game -> materials/discoveries; no waiting), v2.0 world map |

**Release breakdown (definitive list; same as `docs/10`):** the 16 buildings in 1.0: House, Workshop, Storehouse, Master's Hut, Garden, Grove & Quarry, Animal Corner, Pier, Library, Laboratory, Observatory, Music Studio, Sports Field, Cafe, Market, Square. 1.1: Tailor, Harbor (with the Discovery Balloon), Museum, Art Studio. 1.2: Greenhouse, Photo Studio, Beach & Pool, Playground. There are 2 mini-games in 1.0: fishing (Pier) and rhythm (Music Studio). At the start, NPCs enter through the **Arrival Point** on the shore (a landing stone); once the Harbor is built it moves there. Island resident stories: 3 residents × 5 steps in 1.0; the remaining residents in 1.1–1.2.

**Relationship network:** Nature -> raw materials -> Workshop/Laboratory/Tailor -> parts/decor/clothing -> placement/creation -> CP -> AS -> parcels + buildings. Activity buildings -> Inspiration + Affinity -> Library research -> new tools/parts. Community -> Coins + request quests. Museum/collections -> permanent CP.

### 3.4 Upgrade System
- 5 levels (+ L6–7 in v1.1; every building can reach L7 by AS 40 at the latest, `docs/24`). Every level **changes the silhouette** (L1 stall -> L3 roofed shop -> L5 building with a garden and lights) and unlocks at least one **new action**. "Numbers-only" upgrades are forbidden (the content validator errors if `unlocks` is empty).
- Cost `base · 1.6^(L-1)` (Coins + materials) + AS/research requirement. **No duration:** once confirmed, the building moves to the new level instantly with an "unboxing again" animation (2–4 s, skippable).
- **Specialization at L4:** one of 2 options (e.g. Cafe -> Patisserie | Tea Garden); the look + recipe set change; can be switched on demand for Coins.
- **Preview** before upgrading: the new silhouette is shown as a ghost over the building (the child sees what it will turn into), missing materials as pictures.
- Exterior cladding (theme skin) is a cosmetic independent of level.
- Example — **Workshop:** L1 workbench (basic crafting, 40-part creations) · L2 tool wall (copy/mirror, 80 parts) · L3 roofed workshop (80 parts, Blueprint shelf 10, grouping/templates) · L4 specialization Carpenter | Blacksmith (part family, 120 parts) · L5 master workshop (150 parts, 30 Blueprints, symmetry mode). **House** outfit slots by level: 2/4/6/8/10. The table for all 24 buildings is in `docs/10-11`.

### 3.5 Character, Customization, Life
- **Proportions:** 2.5 heads tall, round, simple face (dot eyes + expression texture). A single skeleton (shared rig); all clothing is fitted to it.
- **Slot system:** hair, beard/mustache, eyebrows, eyes, facial detail, skin, top, jacket, bottom, shoes, hat, glasses, earrings, necklace, bracelet/watch, bag, mask, back, effect. Every piece: `slot`, `hidesSlots[]` (hat -> hair variant), `colorChannels[1..3]` (coloring with a palette mask -> one mesh × unlimited colors), `rigVersion`.
- At runtime the selected pieces are **merged into a single skinned mesh + a single material** (1–2 draw calls). Thousands of combinations = data, not technical load.
- Animation/poses/emotes/idle/walk: data-defined clip sets; thanks to the shared rig they work with every outfit.
- **Life system (light):** when idle, the character goes to nearby interaction points (reads, sits, eats, does sports...). If the player taps an object, the character does that activity. Instead of the brief's 7 meters, **a single resource: Inspiration** (capped; earned only by doing activities, no refilling over time) + Affinity XP by activity type. No decaying/punishing meters.
- **Personality:** the highest affinities choose the idle behavior and dialogue tone; it drifts over time.

#### 3.5.1 "Perfect fit" system (procedural dressing)
Goal: whatever combination of hair + hat + glasses + jacket + bag is chosen, **nothing clips through, floats or slides.** This is achieved not by fitting hand-modeled pieces after the fact but by **generating pieces from the body's measurements**.
- **Body proxy:** the character is a parametric geometry definition (head = superellipsoid, torso/limbs = capsules with profile curves). All measurements (`kafaYarıçapı, boyunÇevresi, omuzGenişliği, bilekÇapı…` — head radius, neck circumference, shoulder width, wrist diameter…) are in a single table; everything is derived from this table.
- **Layer shells:** clothing is generated as an **offset shell** of the body surface. Fixed layer order and thicknesses: skin 0 -> underwear +1 -> top/bottom +2 -> jacket +4 -> accessories +6 (sub-units). An upper layer is always outside the one below -> interpenetration is **impossible by construction**. The skin area under clothing is masked (not drawn) -> no "poke-through".
- **Cut = profile curve:** t-shirt, jacket, skirt, trousers; defined on the shell by collar/sleeve/hem length/looseness curves (a parameter set). A new garment = new parameters + color channel + pattern, not modeling a new mesh.
- **Anchor frames:** frames on the skeleton computed from measurements: `başÜstü, alın, burunKöprüsü, kulak_S/D, boyun, omuz_S/D, sırt, bel, bilek_S/D, el_S/D, ayak_S/D` (top of head, forehead, nose bridge, ear L/R, neck, shoulder L/R, back, waist, wrist L/R, hand L/R, foot L/R). An accessory declares which frame it sits on and with which contact curve: glasses = nose bridge + two ear points (the temples are **generated** to pass through these three points), hat = an inner diameter sitting on the head ellipsoid, necklace = a curve laid over the neck + chest shell, watch = wrist diameter, bag strap = a geodesic curve on the shell from shoulder to waist.
- **Coverage rules:** each piece declares `kaplar` ("covers", a region bitmask) and `ister` ("requires", must stay visible). Conflicts are **not forbidden, they are resolved**: when a hat is worn, the hair is **clipped** by the hat's inner surface and switches to a variant tucked underneath (generated automatically); with a hood, earrings are hidden; long hair does not fall in front of a backpack (the hair volume is pushed off the back frame).
- **Deformation:** skin weights of clothing and accessories are **transferred automatically** from the body proxy (nearest surface) -> however the body bends, the shell bends the same way; rigid accessories (glasses, hat, watch) are bound rigidly to a single bone.
- **Automatic fit test (CI gate):** **pairwise combination coverage** across slots × 20 key poses (walk extremes, sitting, waving, bending, sleeping…) -> the smallest distance between layers is measured; negative (interpenetrating) or a gap >2 sub-units (floating) -> error. For every piece an automatic **contact sheet image** (8 angles × 4 poses) is generated and approved by eye.
- Pet accessories use the same system (each species has its own proxy and frames).

### 3.6 NPCs
- Types: visitor, merchant, master, artist, scientist, musician, explorer, child (these 8 in 1.0), special guest (events; 1.1). Unlock: the related building + AS.
- **Cheap simulation model:** NPC = `{programSatırı, hedefEtkileşimNoktası, durum}` (schedule row, target interaction point, state). At most **8** animated NPCs on screen; the rest are data only. Pathfinding: A* on the cell grid, dirty-region refresh when placement changes, path cache. Off-camera NPCs are not simulated; when they enter view, their position is **computed** from the schedule time. Tick at 4 Hz, animation blending on the render side.
- Requests = mini quests (e.g. "deniz manzaralı bir bank isterim" ("I'd like a bench with a sea view")) -> Coins/recipes/friendship. No penalty for declining.
- Appearance: the same as the character piece system + seeded random variation.

### 3.7 Pets
- Cat, dog, bird, rabbit, turtle, duck; fantasy ones later. **No gambling:** every animal comes through a specific, visible friendship path (e.g. not 3 days in a row but leaving fish 5 times *in total* -> cat). Animals in the store are directly priced; you know what you are buying.
- They follow, interact with objects, sleep, play; cosmetics can be attached. No mandatory care, no sulking or running away. 3 active animals on the island at the same time (performance).

### 3.8 Resources and Economy
| Unit | Source | Spending | Cap |
|---|---|---|---|
| Coins | requests, sales, quests, discoveries | construction, upgrades, parcels, catalog | none (valves: rising costs, rotating Market items, theme finishes) |
| Inspiration | activities (read, play music, do sports, explore…) | research, special recipes | 100 -> 300 (Library) |
| Pearls | 1.0: **earned only** (achievements, collection pages, events). 1.5+: purchasable | special cosmetics catalog (cosmetics only) | none; local in 1.0, server-authoritative in 1.5 |
| Raw (wood, stone, fiber, metal, crystal, clay) | gather on the island, Discovery Balloon | crafting, construction | Storehouse level |
| Processed (plank, brick, fabric, glass) | Workshop/Laboratory | advanced buildings/parts | Storehouse |
| Event token | event quests | event shop | whatever remains at the end of the event is converted to Coins |

- **Decor and building parts are "owned recipes":** a recipe is unlocked once, and each copy costs materials. **Exception (K20): basic building parts** (block, panel, cylinder, sphere, wedge, arch, roof, post and the basic architectural family) **cost no materials and are unlimited** — the only limit is the technical budget. Materials are for special part families, furniture, decor and buildings. "Recipe + materials" instead of thousands of stock counts in the inventory -> the class of inflation and duplication bugs shrinks. A removed object refunds 100% of its materials (so as not to punish creativity).
- Conversion: materials -> Coins (Market, low rate); Coins -> materials (Market shelf; stock refreshes with play — not "daily", K15); **no Pearls -> Coins** (to cut off pay-to-progress). Since there are no timers, there is no such thing as time skips/speed-ups; progression cannot be bought with money.
- **Timer-free pacing:** the only things that slow progression are effort and thresholds -> (1) gathering materials takes action, and resource nodes refresh with play; (2) every building/upgrade carries an AS + research requirement; (3) the storage cap limits stockpiling; (4) CP comes only from *variety*. The simulator checks both extremes together, "finishing everything in one session" and the "grind wall": the target is a meaningful unlock every 5–10 minutes.
- **Economy simulator (`tools/econ-sim`)**: 5 profiles (new, casual ~30 min/day, active 3×30 min, paying, non-paying) × 180 days Monte Carlo + a long run (active 730 days, casual 1,825 days; with release caps and the content calendar); outputs: AS curve, bottleneck resource, accumulation/inflation, a "no progress for 48 hours" alarm. No content is locked until the balance numbers come out of this tool.

### 3.9 Revenue Model (ad-free)
**Comparison:** *One-time paid* -> honest, but weak on reach and on funding live content. *Subscription alone* -> heavy for the casual player. *Season pass (time-limited)* -> FOMO. *Loot boxes* -> unacceptable with a child audience. **Choice: hybrid, transparent, permanent.**
- **Free:** all core buildings, all editor tools, all parcels, all basic part families, 2 themes, the free set of every season, visiting/sharing. A free player can build a beautiful island — part *variety* is sold, *capability* is not.
- **Directly priced permanent packs:** themed decor pack, outfit set, building finish, animal, creative part pack, island theme. The real-money price is visible and the content is fully listed.
- **Festival Pass:** seasonal reward track; **once bought it never expires**, and old passes can be bought from the archive.
- **Founder's Pack:** a one-time, good-value starter.
- **Island Club (optional, after online launches):** cloud Blueprint slots ×3, outfit slots ×3, monthly Pearls, 1 exclusive set per month, photo frames. No gameplay power; what you earned stays when you cancel. The Island Club is only part of the online plan; the offline game has no subscription and everything bought is permanent.
- **1.0 rule (serverless):** everything sold is a **non-consumable** product -> the store's own "restore purchases" flow is enough, no server validation is needed. Consumable products (Pearl packs) and subscriptions **do not exist** in 1.0; they open when a server arrives. Piracy risk is accepted (single-player, no competition).
- **Child protection:** a parent gate before every purchase (mandatory in Kid Mode); the store cannot be entered with a single tap (no glowing store button on the main HUD); a monthly spending limit setting; a 3 min undo window after purchase (for Pearl spending); no "az kaldı!" ("almost gone!") countdown offers.

### 3.10 Collections, Quests, Story
- **Island Notebook:** furniture, decor, clothing, hair, animals, buildings, materials, themes, music, discoveries, achievements, your own creations. Completing a page gives: CP + a few Pearls + a page-specific cosmetic. The creations page is the player's own portfolio.
- **Quest UX:** a **single** quest bubble on the HUD (the most relevant quest) + a list in the Notebook. Types: tutorial, story (island residents), building, collection, discovery, crafting, social, creative challenge, seasonal. Daily: "3 suggestions, if you like" — nothing is lost when skipped, no streaks, they do not pile up.
- **Story frame:** you arrive at an empty island with a message in a bottle; every new building attracts a resident, and each resident has a small 5-step story (3 residents in 1.0; within the 60-quest target). It does not steer the sandbox; it adds color.
- **Achievements:** creativity/discovery focused; no "gather 10,000 times" kind (the highest counter threshold equals ≤30 days of casual play in the simulator).

### 3.11 Events (Live-Ops) and Creative Challenge
- An event = a **data pack**: `{id, pencere, tema, görevZinciri, jeton, dükkân, geçiciDekor, fotoGörevi, koleksiyonSayfası}` (window, theme, quest chain, token, shop, temporary decor, photo quest, collection page). **1.0–1.x: packs ship inside the app** and open according to the device date (the yearly calendar is embedded in advance; new ones arrive with store updates). 1.5+: the same pack format downloads from a CDN — the code does not change, only the `RemoteContentService` implementation does. Template types: season, festival (music/sports/science/food/space/nature), creative week.
- Missed event items come back the following year and in the "Memento Shop" (Anı Dükkânı).
- **Weekly creative theme** (1.0, offline): a weekly suggestion from the embedded theme list + photo quest; no submission, local reward.
- **Weekly challenge** (online, 1.6): a theme is given, the player submits a photo of a creation/zone. **No rankings.** Discovery shelves: new, hot, cozy, funny, beautiful, unusual (by reaction type). The participation reward is the same for everyone; those featured in the showcase only get a badge.

### 3.12 Social, UGC, Safety
> **In 1.0, no part of this section that needs a server exists.** The "social" in 1.0: photo/share card (system share sheet) + **offline Blueprint code** (a 2–4 KB Blueprint -> text code/QR/file; the recipient imports it on their own device, with schema + budget validation done locally) + **sample islands** embedded in the app (the first user of the read-only visit mode). Name/title text passes through a local filter (on-device word list); a word picker in Kid Mode. The design below is the target for 1.5+, and the data models are built for it already.
- Friends: code/link/QR. A visit = a read-only tour of a **snapshot** of the island (the host does not have to be online). A visitor can: walk around, take photos, leave a preset reaction (8 stickers), save a Blueprint if it is published.
- Privacy default: the island is **friends only**; being public is an explicit choice. Kid Mode: public is off, adding friends requires parental approval.
- **Free-text surfaces exist in only 3 places:** island name, creation name (24 chars), description (80 chars, v1.1). Pipeline: client pre-filter -> server filter (profanity, hate, sexual content, personal data: phone/email/URL patterns, impersonation) -> **visible only to the owner until approved** -> report -> human review queue. No free text in Kid Mode: a **word picker** (adjective + noun lists).
- **Visual UGC risk:** inappropriate shapes/writing can be made with parts -> the public gallery only after reports + automatic review; automatic hiding once a report threshold is crossed; account age + rate limits for publishing.
- Blocking, reporting, withdrawing a publication, account/data deletion (from inside the app), the KVKK/GDPR/COPPA compliance list is in `docs/33`.

### 3.13 Photo / Video / Sharing
- Photo mode: free camera (orbit, height, FOV), hide UI, time/light selection, pose/emote, filter, frame, title + caption, watermark on/off, output ratio selection. Sense of depth: cheap tilt-shift (screen-space vertical blur) — no real DoF.
- **Share cards** are automatic from templates: "Gökhan'ın Adasına Hoş Geldin" ("Welcome to Gökhan's Island"), "Benim yaptığım: Rüya Fenerim" ("Made by me: My Dream Lighthouse"). No cropping needed; the system share sheet (Instagram/TikTok/X/Facebook/WhatsApp/Discord all from here).
- Video: in v1.1 a 6–10 s **automatic orbit clip** (camera path templates); recorded with a native plugin (screen recording API), with a WebView `MediaRecorder` fallback. Risk: §14.
- Deep link (1.5+): a shared card -> an island visit link. In 1.0 the card has only the game name and the emblem; no link/URL (K14: no external links on surfaces the child sees).
- QR: only **displayed** (Blueprint code/island card); in 1.0 there is no QR scanning and no camera permission — import by typing the code or via a file.

### 3.14 Endgame
The answer to "I've unlocked everything" is not inflating numbers: **Master Works** (2.0; multi-stage monument projects you design yourself; large part budget), the season archive, collection rarities (discoveries conditional on night/weather/season), a second island and biomes (2.0), the weekly challenge (1.6), Blueprint publishing and followers (1.6), themed zone badges, the **Island Diary** (1.1; a photo archive of the island over time — a sense of attachment). AS cap per release: 1.0: 25 · 1.1: 28 · 1.2: 32 · 1.3: 36 · 1.4: 40 (all offline content updates). For a player who reaches the cap: CP keeps accumulating (applied retroactively when the cap rises in a new release). After AS 40: no levels; CP flows into "Island Notebook" milestones (cosmetic titles and badges), the weekly creative theme, conditional discoveries, collection completion, the Free Workshop. No prestige/reset.

### 3.15 21 "Vay!" ("Wow!") Moments (numbers 15, 20 and 21 are 1.1+/1.5+/2.0)
1 the letter from the bottle and the island's first light · 2 the character looking in the mirror at the first outfit change · 3 the first building's "unboxing" animation · 4 the silhouette changing at the first upgrade · 5 the fog curtain lifting and a new parcel opening · 6 naming your first own creation and its plaque being nailed on · 7 the first sunset (the music layer changes) · 8 the night lights coming on one by one · 9 the first visitor arriving by boat · 10 the first pet following you · 11 the first rain and puddles · 12 the first rare discovery (fireflies) · 13 seeing the whole island when zooming out · 14 the first share card · 15 finding the sticker a friend left · 16 rebuilding your first Blueprint with a single tap · 17 choosing a specialization · 18 turning time with the Sky Dial · 19 the season changing the island overnight · 20 seeing day 1 and day 30 side by side in the Island Diary · 21 the opening ceremony of the first Master Work.

### 3.16 First 60 Minutes and First 7 Days
| Minute | What the player does | Learns | Unlocked/reward | Reason to continue |
|---|---|---|---|---|
| 0–5 | Taps the bottle (first touch), walks ashore (tap-to-go), picks hair+color+top, unboxes the House | tapping, camera pinch, place-and-confirm | House L1, 5 decor | the island is empty, the urge to fill it |
| 5–10 | Builds the Garden, places/rotates 3 decor, gathers wood and stone | ghost, valid/invalid color+icon, undo | AS 2–3, Coins | the first upgrade is visible |
| 10–20 | House L2 (instant), builds the Workshop, first crafting (bench) | upgrades, recipes | AS 4, Workshop | the "your own object" hint |
| 20–30 | **First creation**: a sign/gazebo from 6–10 parts; names it; first photo (guided), first parcel | editor basics, snap, the Blueprint concept | 5th parcel, AS 5, photo mode | the new area is empty |
| 30–45 | Cafe, first visitor and request, introduction of the 3 daily suggestions | NPCs, requests | AS 6–7, Coin flow | the request's reward is a recipe |
| 45–60 | Builds the Library, picks the first research, tours one of the sample islands (via a one-time invitation object — the World tab appears at AS 8; the first "social" feeling, skippable); the silhouette and missing items of the next parcel become visible | research, other islands, the next goal | AS 7, silhouette of the next goal | an unfinished project |
Rule: no wall-of-text tutorial; every step is **finger ghost + the character showing it in person + optional voice guidance** (no sentences, K18), every step can be skipped, and no menu lock blocks the screen for longer than 3 s.

**7 days (no login-streak obligation; progresses as "session n"):** G1 (day 1) basics+creation · G2 research, terrain painting, day/night discovery · G3 pet, save/copy Blueprint · G4 Market, height editing · G5 sample island tour, Blueprint code import/export (friend visits and reactions 1.5+) · G6 specialization, themed zone tag · G7 first weekly creative theme (embedded; the submission challenge in 1.6, the Island Diary in 1.1). Systems unlock by **AS**, not by calendar; a player who does not log in for 3 days misses nothing.

---

## 4. Creative Editor and Placement (the most critical system)

### 4.1 Two layers
- **Island placement mode:** objects/buildings/creations are placed on the island. Simple; most players live here.
- **Creation Editor (Workshop):** a custom object is built from parts in an isolated scene -> named -> becomes a `Creation` -> baked -> placed on the island as a single object -> saved/shared as a Blueprint.

### 4.2 Object space definition (mandatory in every asset's metadata)
`footprint` (cell mask) · `collision` (1–4 AABB/OBB, integer) · `visualBounds` · `interactionPoints[]` (sit, use...) · `placementRule` (`ground | surface | wall | water | ceiling | free`; field values in English, `docs/47`) · `height` · `layer` (ground covering 0, rug 1, object 2, hanging 3) · `rotation` (step: 90 | 45 | 15 | 1; axes: yaw / yaw+90° pitch-roll) · `scaleClass` · `sockets[]` (type, position, normal) · `selfSupported` (intentionally floating things such as balloons, clouds, hanging lanterns) · `overlapClass`.

### 4.3 Placement validator
A pure function: `validate(state, candidate) → {status, reasons[], fixes[]}`. States and behavior:

| State | Meaning | Confirmable? | Visual: color + **original animated pictogram** (§6.1; understandable without text, color-blind safe) |
|---|---|---|---|
| VALID | no problem | yes | green base glow; the object "settles" slightly |
| WARNING | allowed but careful (NPC path narrows, budget at 90%) | yes | yellow; a squeezed tiny walking figure / filling box pictogram |
| OVERLAPPING | soft overlap (decor-decor, allowed class) | yes | yellow; two nested shapes pictogram |
| INTERSECTING | hard overlap | no | red; two blocks colliding and bouncing back; the overlapping volume is shown hatched |
| OCCUPIED | cell is occupied | no | red; occupied cells hatched on the ground |
| RESERVED | construction/parcel border/NPC entry point | no | red; fence pictogram on the ground |
| BLOCKED | covers a building's door/interaction point | no | red; a figure that cannot reach the door + a broken path from the door to the object |
| OUTSIDE_ISLAND | outside an open parcel | no | red; island edge + fog pictogram, the border line glows |
| FLOATING | touches no surface | no | purple; a dashed line from under the object to the ground + "put down" button (a block gliding down) |
| UNSUPPORTED | touches something but has no chain connected to the ground | no | purple; the broken connection point blinks + "add support" (post) / "put down" buttons |

Each state also has its own **sound and haptic pattern**; a child who cannot read understands "why it won't work" through image+sound, and the one-tap fix button shows what it will do by animating it.

- The **overlap matrix** `overlapClass × overlapClass` is a data file (`overlap-matrix.json`): plant-plant free, decor-decor free up to 40% of volume, solid-solid forbidden. "Controlled interpenetration" is achieved this way. The full list of island classes is in `docs/16`, the editor classes (`structure`, `ghost`) in `docs/15`; the enum is defined in one place in `docs/47`.
- An invalid candidate is **never written to state**; it stays a ghost and returns to its old place on cancel.
- `fixes[]` are one-tap solutions (shift to the nearest valid position, put down, rotate).

### 4.4 Connection / support (hybrid, physics-free)
- Parts join through **sockets** (type compatibility: flat-flat, edge-edge, post-hole...). Socket snap is a magnet with a 12 px screen radius.
- A creation = a **connection graph** (node: part, edge: socket pair or surface contact). Contact = ≥10% surface overlap of bounding boxes or a socket match.
- **Support rule:** BFS from the parts touching the ground; an unreachable part is UNSUPPORTED. Cantilevers/overhangs are free (no stress calculation) — creativity first.
- Island pieces that break off when a part is deleted: **do not fall, do not vanish** -> they become purple ghosts, with a banner: "3 parça desteksiz kaldı: [Geri al] [Yere indir] [Destek ekle]" ("3 parts are unsupported: [Undo] [Put down] [Add support]"). "Finish" is disabled until resolved; it can be saved as a draft.
- Incremental validation: only the changed component is traversed again (<1 ms for 150 parts).

### 4.5 Snap and grid hybrid
Priority order: socket -> surface (seat on top) -> alignment guide (neighboring edge/center) -> grid (1, 1/2, 1/4 cell) -> free (1/16 cell resolution). Angle: 90 -> 45 -> 15 -> 1°. A single "magnet" button in the toolbar: short tap toggles, long press for details. Free position is also on an integer sub-grid (K8).

### 4.6 Scale classes
| Class | Range | Applies to | Why |
|---|---|---|---|
| FREE | 0.25–3.0 (per axis, 0.25 steps) | primitive parts (block, panel, cylinder, sphere, wedge) | single color/palette; textures do not distort |
| LIMITED | 0.75–1.5 (uniform) | plants, rocks, small decor | variety; texture density and identity are preserved |
| FIXED | 1.0 | buildings, furniture (with interaction points), characters, animals, doors/windows | animation, interaction, balance, object identity |
Negative/0/NaN scale is impossible in the schema (enum steps). Collision and footprint are recomputed with scale; the footprint is rounded up.

### 4.7 Editor functions
Move, rotate, scale, duplicate, mirror, group/ungroup, multi-select (lasso + tap to add), align/distribute, height handle, layer order, copy/paste, delete, color/material (palette + Art Studio finishes), lock, hide, symmetry mode (X/Z), templates, save as Blueprint. Advanced tools unlock **gradually** through research (a new player sees 6 buttons).

### 4.8 Budgets and "Creation Health"
- Parts per creation: 40 -> 80 -> 150 (MVP) -> 300 (v1.2). Size box: 8×8×12 cells (Master Work: 16×16×20).
- Island budget: **Detail Points** (each object's `cost`: triangle+draw weight). Grows with AS: 300 -> 3,000 placed-object equivalents. The meter is always visible, yellow at 90%.
- **Health meter** (green/yellow, never says "bad"): part count, unsupported parts, excessive interpenetration (z-fight risk: coplanar surface detection -> an automatic 1-unit offset suggestion), complexity. Information and one-tap fixes only; no score/penalty.

### 4.9 Baking and Blueprints
- On "Finish", parts are merged per material, interior faces are culled, LOD1 (simplified) and a shadow proxy are generated (Web Worker). On the island a creation = 1–2 draw calls; copies of the same creation are **instanced**.
- The source (part list) is always kept; it is reopened for editing.
- **Blueprint:** `{formatVer, contentVer, name, parts[{assetId, assetVer, pos, rot, scale, colors, group}], graph, budget, thumb, hash}` -> MessagePack + deflate; 150 parts ≈ 2–4 KB. Share code/QR/link.
- **Backward compatibility:** asset IDs are **never reused and never deleted**. A removed asset becomes `deprecated` + a `remap` table (the replacing asset and the conversion). Loader order: same version -> remap -> **legacy mesh that preserves the appearance** -> gray placeholder + "legacy part" label. No silent deletion.
- To build someone else's Blueprint you must own the parts' recipes; missing ones are listed ("3 parça eksik: Kütüphane araştırması" ("3 parts missing: Library research")).

### 4.10 Undo / redo / accident prevention
- Every user gesture is **a single compound command** (moving 20 objects = 1 undo). History: 100 steps per session, 200 in the editor; kept across mode changes; the last 20 steps are saved when the app closes.
- Delete -> **Recycle Bin** (7 days, 200 items). Deleting a creation with ≥10 parts, a building or a Blueprint asks for confirmation. A deleted Blueprint goes to the bin. Exception: building construction/upgrades/specialization cannot be undone and Coins are not refunded; the confirmation step before building is the safeguard for this (docs/46 §3.3).
- Bulk operations such as "clear zone": preview + an automatic safety snapshot.
- Daily automatic island backup (last 7) -> restore from Settings.

### 4.11 Creativity layers: for children and adults alike
**Principle:** a very low floor (a 4-year-old makes something in the first minute), a very high ceiling (an adult builds a work that takes weeks), no walls (the same system, the same parts; free switching between tiers, no age-based locks).

**Three tiers, one editor**
| Tier | For whom | What they see |
|---|---|---|
| **Easy Build** | 4+ / first time | Large parts, magnet-only attaching, 6 buttons, automatic support; nothing can be done "wrong" |
| **Free Build** | 7+ / getting used to it | Free position, rotation, scale, color/pattern, duplicate, mirror, group, shape handles |
| **Master Build** | curious / adult | Fine nudge, symmetry (axis + N-fold radial), array/radial/along-a-path duplication, custom guide lines, nested modules, floor section, palette management |

**Systems that grow creativity (1.0)**
- **Free toy box:** basic parts are unlimited (K20). The "I ran out of materials, I can't build" moment never happens in the creative editor.
- **Free Workshop:** a **free** sandbox with every unlocked part and decor; when a finished work moves to the island, materials are asked only for special parts, missing items are shown as pictures, and the draft is never lost.
- **Shape handles (procedural parts):** because parts are recipes, not fixed models, the player changes their shape: stretch, taper, bend/curve, corner roundness, roof pitch, arch span, step count. Every handle is in a safe range and stepped (K8); the result is still a single baked mesh. Many shapes from few parts -> both creativity and performance.
- **Freedom of color and pattern:** the full palette is open from day one; 1–3 color channels on every part; patterns (stripe, dot, check, wave) are parametric; save your own palette; pick colors with the eyedropper.
- **Drawing Board:** finger drawing (64×64, palette colors, thick round brush, symmetry and stamp helpers) -> becomes a flag, sign, painting, rug or t-shirt print. The "name" of a child who cannot read can be an emblem they drew themselves. Drawings stay in the save as small palette-indexed data (a few hundred bytes).
- **Animate:** attach a preset behavior to a part — spin, sway, bounce, blink, make sound, toggle on tap, emit particles. Windmills, carousels, music boxes and houses with opening doors are born this way. At most 8 moving parts per creation (performance); moving parts are kept separate when baking.
- **Open and change:** most of the ready-made objects in the catalog are built from the same parts -> they can be opened in the editor, taken apart, changed and saved as your own version. A ready-made object is both a product and a **lesson**.
- **Nested modules:** a creation can be part of another creation (window module -> house -> street). When a module changes, the works that use it are updated (optional); instanced in rendering -> large works are cheap.
- **Inspiration cards (illustrated, unscored):** "bir köprü" ("a bridge"), "en yüksek kule" ("the tallest tower"), a random trio ("kırmızı + tekerlek + kuş" ("red + wheel + bird")). No right answer, time, score or comparison; once you build it, the card sticks into the notebook.
- **Living Creations (1.1):** creations placed on the island are assigned seating/light/sound points; island residents and animals **use them and react** (an NPC sits on the bench the child made). Your own works are exhibited in the Museum (1.1); a portfolio in the Island Notebook (1.0).
- **Magic support parts:** self-supporting parts such as balloons, clouds, rope and magnet stones -> "floating" ideas can be made without breaking the support rule.
- **Terrain and zone creativity:** paint, height, water and plant brushes; themes are not forced, they emerge from parts.
- **Creativity in the character:** free color on every piece, prints you drew yourself, saved outfits; the same for pets.
- **Safety net:** generous undo (§4.10 limits: 100 steps per session, 200 in the editor), automatic draft saving, 200 local Blueprint slots (not tied to money), recycle bin. Experimenting is free and reversible.

**Arriving in 1.1–1.2:** **Melody Box** (a pentatonic grid sequencer — whatever you press sounds nice; connects to the island music and music box parts) · **Stage mode** (pose characters, residents and animals to make a multi-panel illustrated story/comic page) · **Rule blocks** (illustrated "when -> do": on tap/at night/when someone approaches -> spin/turn on light/play sound; text-free, simple 2-block logic) · a **pattern generator** for fabric/wallpaper (kaleidoscope symmetry) · Living Creations · larger budgets. **Master Works in 2.0.**

**Deliberately absent:** scoring, stars, "you can do better", comparison with others, time pressure, quests that make creating mandatory (there are suggestions, no obligations), restricting creativity by selling parts/tools.

**Criterion:** in play tests (a) a child aged 4–6 builds something recognizable without help within 10 minutes and gives it a name/emblem; (b) an adult produces a work that is **not** in the ready-made catalog within 30 minutes; (c) works made by two players for the same Inspiration card are clearly different.

---

## 5. Camera, Input, UI/UX

### 5.1 Camera
- Perspective, **narrow FOV (25°)** -> an isometric/miniature feel, but with natural depth and orbit. Default pitch 40°, yaw 45°.
- Zoom: distance to target 3 m (part precision) <-> "whole island" + 15% based on island size. Pitch 15°–80°; the target point is clamped to the island bounding box; camera height ≥ terrain + 0.5 m (cannot go underground).
- Smoothing: critically damped spring (position 0.12 s, zoom 0.10 s), inertia on release; inertia is off in the "reduced motion" setting.
- One-finger drag = pan · pinch = zoom · two-finger twist = yaw (optional soft snap at 15°) · two-finger vertical = pitch · double tap = focus · compass button = reset · overview button. Cinematic/orbit camera in photo mode.
- Walls/trees between the selected object and the camera are **faded** (the camera does not get stuck).

### 5.2 Gesture conflict resolution (state machine)
- **Rule 1:** To move an object you must first **select** it (tap). A drag on an unselected object is always the camera -> accidental moves are impossible.
- **Rule 2:** A drag on a selected object starts after an 8 px threshold + 120 ms.
- **Rule 3:** The moment a second finger lands, the active object gesture is **cancelled** (the object returns to its old place) and the camera gesture takes over.
- **Rule 4:** Long press (350 ms) = quick pick-up-and-move shortcut (confirmed with haptics).
- **Rule 5:** The finger must not cover the object: the dragged object is shown 48 px above the finger + automatic panning near the edges.
- Minimum touch target **48×48 dp**, with ≥8 dp between targets. Left/right-handed layout setting (toolbar side).

### 5.3 Information architecture
Instead of the brief's 11 tabs, **4 bottom buttons + context**:
- **Island (HUD):** AS + Coins/Inspiration at the top (Pearls only in the store), a single quest bubble on the left, 4 buttons at the bottom.
- **Kur** ("Build": placement + catalog + inventory in one place; switch to the Workshop editor)
- **Ben** ("Me": character, wardrobe, affinities, animals)
- **Defter** ("Notebook": quests, collections, achievements, Island Diary)
- **Dünya** ("World") — in 1.0: sample islands + Blueprint code import/export + weekly theme (appears at AS 8). Friends/visits/challenge/map sub-tabs are **ready behind a feature flag, turned off**; they open in 1.5
- Camera (photo mode) corner button; Store and Settings from the profile menu; Crafting opens by tapping the relevant building (not a separate tab).
- Progressive disclosure: a new player sees only **Kur** and **Ben**.
- **Build mode UX:** bottom sheet (half height, draggable) -> category strip, search, filters (theme, color, size, type, owned, new), favorites, recently used. A **context ring** on the selected object: rotate, duplicate, height, scale (if allowed), color, store, delete + confirm/cancel (original icons, §6.1). Undo/redo is always at the top left.
- **Inventory scale:** virtualized list, tag-based index, automatic thumbnails; search over the localized name + tags.
- Safe area: CSS `env(safe-area-inset-*)`; the whole layout is flexible; smallest target 320×568 dp; text scale 85%–150%; overflow test is automated (§9).
- Notifications: **none at all in 1.0** (no timers -> nothing to notify about; notification permission is never requested). If they come in the online era: optional, from the parent area, at most 1 per day. No "we miss you" guilt notifications.
- Accessibility: scalable UI/text, color-blind-safe state icons, high contrast, reduced motion/effects, haptics setting, separate audio sliders, screen reader labels (menus), fully playable with one hand, tap-to-open alternatives instead of long press.

### 5.4 Playable without reading (4+ design rules)
**Test criterion:** in a build with all text stripped (the "text-free build"), the first 60 minutes and all core flows must be completable.
- **Icon first, text second.** Every button has an original icon (§6.1); labels are optional ("Etiketleri göster" ("Show labels") — default: on, but the layout is complete without labels too).
- **Show, don't tell:** tutorial = finger ghost + the character doing the action in person + the object's hint animation. No sentences. Optional **voice guidance** (short, recorded voice; part of the language pack, Turkish in 1.0) — everything is understandable with it off as well.
- **Illustrated requests and quests:** NPC speech bubble = a render of the requested object + quantity dots + a picture of the reward. Quest bubble = a picture of the goal + a progress ring.
- **Quantity without reading numbers:** a row of 1–5 dots/pieces; for larger values a filling bar/jar. On the cost screen the required materials are lined up as pictures; those you have are **filled and bright**, the missing ones are **faded outlines**; tapping a missing one moves the camera to where it can be found. If there is enough, the confirm button comes alive (bounces); if not, it sleeps. Numbers still appear as small secondary information.
- **No waiting:** no counters/clocks are shown anywhere; every confirmation gives an instant result (the child never waits wondering "why didn't it work?").
- **Finding by picture instead of search:** category = picture, filter = color circles + size silhouettes, "recently used" and "favorite" shelves at the top.
- **Naming without reading:** a creation's name = an **emblem** chosen by the player (3 pictograms: e.g. sea + tower + star) + optional text. The emblem can stand in for the name everywhere (plaque, notebook, share card).
- **Motor skills (ages 4–6):** core buttons **64 dp**; every two-finger gesture has a one-finger/button equivalent (zoom in/out, rotate buttons); a "tap-pick, tap-drop" option instead of dragging; a wide magnet radius; a wrong tap costs nothing (everything can be undone).
- **Easy Build mode (the default start):** in the editor, only "lego-like" stacking/side-by-side attaching with the socket magnet; free position, scale and angle tools are hidden. The part budget and support warnings are the same but all illustrated. Advanced tools open through research and at the player's request — the depth for adults is still there.
- **No failure screen:** instead of a "wrong" sound, a soft "didn't work" tone + an animation showing what to do.
- **Parent area:** settings, purchases, external sharing, export/import, store links -> behind the **parent gate** (a written/arithmetic gate; this part is deliberately text-based). The HUD the child sees has no store, prices or external links.
- **Culture-independent symbols:** a color+shape+motion trio for confirm/cancel (not color alone or a hand sign alone); no icons that contain letters.

### 5.5 Localization infrastructure (1.0 Turkish; ready for any language)
**Goal:** adding a new language = dropping in a `locales/<code>/` folder. Code, layout, icons and build scripts do not change.
- **Language pack structure:** `locales/tr/{ui.json, content.json, voice/, locale.config.json}`. `locale.config`: writing direction (ltr/rtl), font stack, line-height factor, line-breaking mode, number/date format, search normalization rule. Packs are lazy-loaded; the language changes instantly in-game (no restart).
- **Message format:** ICU MessageFormat (plural, gender, select, number/date placeholders). Sentences are **never assembled from fragments** (syntax differs between languages); variables are named placeholders. Key rule: `alan.ekran.öğe` (area.screen.item) — content names are `item.<id>.name`.
- **Ban on embedding text in code:** a lint rule makes a raw text string in UI components and in core a build error; every key has a translator note (`context`, maximum length, screenshot link).
- **Writing systems and fonts:** a font stack with the same "round, friendly" character is defined for each script family: Latin (full glyph coverage including Turkish: ğ, ş, ı, İ) · Cyrillic · Greek · **Chinese (Simplified/Traditional) · Japanese · Korean** · Arabic/Hebrew (RTL) · Thai/Devanagari (complex shaping). Fonts come with the language pack (since CJK fonts are large, they load only when that language is selected and are **subset** to the characters the game uses; free input such as the player name falls back cleanly to the system font). Text is drawn with the browser text engine (HarfBuzz) -> joined/complex scripts are shaped correctly; text in the 3D world (plaques, signs) is printed onto textures by the same engine.
- **Layout rules:** no fixed-width text boxes; every label can grow/shrink, at most 2 lines + an auto-shrink lower bound; a +40% expansion margin for languages like German/Finnish, shorter but **taller** lines for CJK (line height per script); CSS logical properties (`inline-start/end`) -> the layout mirrors itself in RTL, directional icons (forward/back) are mirrored, universal ones are not. Line breaking in languages without spaces uses `Intl.Segmenter` + language-specific rules; Korean words are not split.
- **Locale-aware operations:** casing with the `tr` rule (i/İ, ı/I), sorting with `Intl.Collator`, numbers/dates with `Intl`, plurals with `Intl.PluralRules`. Name length limits count **graphemes**, not bytes. IME composition is supported for keyboard input (Chinese/Japanese/Korean typing).
- **Search:** per-language normalization (Turkish ı/i, accent folding, character matching for CJK) + language-independent tags.
- **Audio:** voice guidance and character voices are in the language pack; characters speak a "babble language", not words -> no voice-over translation is needed.
- **Thanks to not depending on text (§5.4)** the volume of text to translate is small; adding a language is cheap.
- **Pseudo-languages tested continuously in CI** (not shipped, they prove the infrastructure): `pseudo-long` (40% longer, accented) · `pseudo-rtl` (mirrored) · `pseudo-cjk` (filled with Chinese characters, with a CJK font) · `empty` (text-free build). Validator: missing/extra keys, placeholder mismatches, ICU syntax, maximum length overruns, missing glyphs in the font.
- **Store side:** store texts/screenshots are also produced from the language pack (screenshot automation).

---

## 6. Art and Audio Direction

- **Identity: "A toy box of clay and paper."** Rounded bevels (a feel of min 4 cm radius), slight asymmetry, matte surfaces, a thin light-colored rim light. A **palette atlas** instead of textures: a single 256×256 gradient texture, all objects look up their color via UVs -> a single material family, recoloring for free.
- **Palette:** 12 main pastel hues × 4 values; a saturation cap; UI on a cream background + a single accent color (coral). Interactive objects are one step more saturated (readability).
- **Lighting:** a single directional sun + hemispheric ambient; soft shadows (single cascade, fitted to the island bounds); a contact shadow blob under small objects. A color curve (LUT) + fog tint for the 4 phases of the day. Post: light vignette, optional tilt-shift; no bloom (min-spec device).
- **Proportions:** character 1.2 m (2.5 heads), door 1.6 m, 1 cell = 1 m; objects 15% "chubby".
- **Animation:** squash & stretch, 0.2–0.35 s, elastic finish; a little "pop" bounce on placement; buildings unbox.
- **VFX:** paper confetti, soft dust clouds, sparkles; ≤300 particles on screen.
- **Liveliness details:** swaying leaves (vertex shader), water waves, flocks of birds, waving characters, sleeping animals, lights coming on in the evening, rain/puddles.
- **Audio:** 7 buses (music, ambience, UI, build, character, environment, event), separate sliders. **Layered music:** base loop + zone layer (by tagged zone) + time-of-day layer + event layer; silence and variation in between (prevents repetition fatigue). Every placement makes a sound by material (wood "tick", stone "thock") — toy feel. The player picks layers in the Music Studio.

### 6.1 Icon and symbol system (the game's main language)
**Forbidden:** emoji, keyboard/Unicode symbols, icon fonts, stock icon packs. Lint rule: emoji/symbol Unicode ranges in source and content files break the build; no mark in the UI may be drawn with a raw character.
- **Three icon families, one geometry language:**
  1. **Object icons** (items, materials, buildings, clothing, animals, currencies): a **render** of the real 3D model with fixed lighting/angle. The icon and the object in the world are exactly the same thing -> the child recognizes it.
  2. **Action icons** (rotate, duplicate, upgrade, mirror, group, undo, store, delete, camera, magnet…): vector pictograms **drawn from code** with `tools/icon-forge`. Shared rules: 48-unit grid, a single corner-radius family, two-tone fill + light rim light (the 2D counterpart of the in-game "clay toy" look), fixed stroke width, composition from 12 basic shapes (rounded box, capsule, ring, arc, drop, arrow shaft…). Every icon is a small **shape recipe** -> style drift is impossible, and a new icon takes minutes at the same quality.
  3. **State pictograms** (invalid placement reasons, construction, ready, new, locked, missing): short-loop **animated** scenes (2–4 shapes).
- **An action icon animates its action:** the "rotate" icon spins when tapped, a second shape pops out of "duplicate", the shape grows and gains a floor in "upgrade". Long-pressing plays the icon's action as a small preview (instead of a written tooltip).
- **Locked/how to unlock:** a locked item is shown as a silhouette; tapping it shows a picture of what unlocks it (building/research icon).
- **Quality gates (every icon, automated + human):** legibility renders at 24/32/48/64 px · **silhouette test** (recognizable in a single-color fill) · **distinctiveness matrix** (the similarity score of every icon pair in the set is below the threshold) · color-blindness simulation (3 types) · light/dark backgrounds · **child recognition test**: ≥4 out of 5 children aged 4–6 correctly show "what happens when you press this?"; an icon that fails is redesigned.
- **Icon dictionary:** `docs/35` §3.14 — one icon per concept; the same concept cannot be shown with two different icons, and different concepts cannot share an icon (the validator checks this).

---

## 7. Technical Architecture

### 7.1 Technology choice
| Criterion | Unity 6 (URP) | Godot 4 | **Web: Babylon.js + Capacitor** |
|---|---|---|---|
| 3D/rendering | most mature on mobile | adequate, weaker on mobile | WebGPU/WebGL2; full instancing, KTX2, glTF; sufficient for stylized low-poly |
| Touch | good | good | Pointer Events; gestures written by hand (full control) |
| Memory | most predictable | good | **riskiest:** iOS WKWebView process limit, GC pauses -> a strict budget + pooling are mandatory |
| Native APIs (IAP, sharing, notifications) | mature plugins | weak plugins | mature Capacitor plugins (Share, Filesystem, Haptics); a thin native plugin wrapping StoreKit 2 / Play Billing for billing |
| UI, localization, RTL, text scale, safe area | laborious | moderate | **strongest** (DOM/CSS) |
| Hot content updates | Addressables | PCK | **easiest** (CDN + manifest) |
| Persistence | file | file | WebView storage is **unreliable** -> a native filesystem plugin is mandatory |
| Production loop with this team (Claude Code writes -> runs -> screenshots -> tests) | editor-bound, blind | text-based, moderate | **fully closed loop** (browser preview + Playwright) |
| Cost/license | fee above a revenue threshold | free | free |

**Recommendation: the web stack.** The heavy load of this game is not physics/high poly counts; it is many simple static objects + rich UI + data-driven content — with instancing and baking, WebGPU/WebGL2 can carry this. The real deciding factor: it is the only option where every line can be verified automatically with this team. **Honest cost:** the iOS memory ceiling, GC, video recording, thermal heating. That is why the decision depends on the **Phase 1 spike gate**; if it fails we switch to Godot 4 (the loss at that point is ≤2 weeks; data schemas, content, tools and backend stay as they are).

Stack (1.0): TypeScript (strict) · Vite · Babylon.js · Svelte 5 · Capacitor (iOS/Android) · Zod (schemas) · MessagePack · Vitest + Playwright · StoreKit 2 (iOS) + Google Play Billing (Android) native plugin · ICU MessageFormat + `Intl` · our own geometry kit (`packages/geo`) + icon generator -> glTF/meshopt/KTX2 + SVG. **Added in the online era:** Firebase (Auth · Firestore · Cloud Storage · Cloud Functions · Hosting/CDN · App Check).

### 7.2 Layers (one-way dependency direction)
```
ui (Svelte)  ─┐
render (Babylon) ─┼──► core (pure TS, knows no DOM/Babylon) ◄── services (sync, analytics, iap, moderation)
input ────────┘            ▲                                      │
                       content (JSON + Zod schemas)           platform (Capacitor interfaces + web fakes)
```
- **core/**: `state` (immutable snapshot + structural sharing), `commands` (the only write path), `systems` (island, placement, creation, building, progression, economy, crafting, quest, life, npc, pet, collection, time), `validators`, `events` (typed event bus). Deterministic: time and randomness are injected from outside -> headless tests and simulation.
- **render/**: a "view" subscribed to state events; contains no game rules. Chunk manager, instancing pool, baker (worker), camera, VFX.
- **ui/**: only reads selectors, only sends commands.
- **platform/**: `Storage, Iap, Share, Haptics, Notifications, Lifecycle, DeviceInfo` interfaces; with the web fake implementations the game is fully playable in the browser.
- Rules (enforced by lint): core -> depends on nothing; systems do not call each other, they talk through commands/events; circular imports are a CI error; content IDs cannot appear in code as strings (except tests/tutorial).

### 7.3 Data models (summary; full schemas in `docs/47`)
- **Content (read-only, versioned):** `Item`, `Decoration`, `Building{levels[BuildingLevel], specializations}`, `CharacterPart`, `Recipe`, `Resource`, `Currency`, `Quest`, `Event`, `Pet`, `NPC`, `Collection`, `Theme`, `Purchase`. Common fields: `id` (permanent, `ad.kategori.isim` (domain.category.name)), `ver`, `tags[]`, `unlock{}`, `nameKey`, `deprecated?`, `remapTo?`.
- **Player state:** `Player{id, settings}` · `Wallet{currencies, entitlements}` (the only write path; the module that becomes server-authoritative in 1.5) · `Character{parts, colors, outfits[], affinities}` · `Inventory{recipes, materials}` · `Island{parcels, terrain, zones[IslandZone], objects[IslandObject], level, cp}` · `IslandObject{uid, assetId|creationId, pos, rot, scale, colors, state}` · `BuildingState{level, spec}` (no timer field, K15) · `WorldState{dayPhase, weather, actors[{kind: player|npc|pet, id, pos, activity}]}` · `Creation{id, name, emblem, nameStatus, parts, graph, bakedHash}` · `Blueprint` · `QuestState` · `CollectionState` · `PetState` · `Friend` · `Visit` · `PurchaseRecord`. Full schemas in `docs/47`.
- Relationships: IslandObject -> (Item | Building | Creation); Creation -> Parts (Items); Blueprint = a portable snapshot of a Creation; Recipe -> Resource inputs -> Item output; Quest/Event -> condition expressions (a small, data-defined condition language: `{type:"place", tag:"bench", count:1}`).

### 7.4 Save system
- **Format:** `{saveVersion, contentVersion, createdAt, deviceId, seq, checksum, payload}`; payload is MessagePack + deflate. The schema is validated with Zod.
- **Writing:** a command log (append-only, on every command) + periodic full snapshots (60 s / going to background / important events). Atomic: temp file -> flush -> rename. **The last 3 snapshots + 7 daily backups** are kept.
- **Launch:** checksum + schema check on the newest snapshot -> replay forward from the log -> if corrupt, the previous one -> if that is corrupt too, the daily backup -> (1.5+: cloud) -> if none exists, a recovery screen (support code + raw file export). A corrupt **single object** is quarantined and the island still loads.
- **Native storage plugin (Phase 2):** Capacitor Filesystem does not provide fsync, atomic rename or free-space queries; a thin native `Storage` plugin that provides these three is in Phase 2 scope.
- **Android OS backup** is limited to 25 MB: only the latest snapshot + profile + entitlement cache are backed up; Blueprints and backup history move via the export file (everything is in the iCloud backup).
- **Migration:** a chain of pure `migrations[n→n+1]` functions; a golden file test for each; saves from old versions are kept in CI forever and loaded on every build. An old app that sees a newer version's save: read-only warning + update (it never overwrites).
- Storage: Capacitor Filesystem (app data directory) — WebView IndexedDB is a cache only. Low disk: a space check before writing, empty the thumbnail cache, an explicit warning to the user; if a save is skipped, a persistent icon on the HUD.

### 7.5 Local profile and backup (1.0) -> cloud, accounts (1.5+)
**1.0 (serverless):**
- The game runs **fully offline**; the network is used only for store purchases/restores and crash reports, and its absence breaks nothing.
- **Local profile:** on first launch a `playerId` (UUID v4) + `deviceId` are generated; no account screen. This ID is the key that will be linked to an account in 1.5.
- **Device change / loss protection (without our own server):** (a) save files are included in the operating system backup (iCloud device backup, Android Auto Backup); (b) Settings -> **"Adamı dışa aktar / içe aktar"** ("Export / import my island"): a single file (`.minik`, signed + checksum) via the system share sheet to Files/Drive/email; on import, version + schema + budget validation, and the current island is backed up automatically. (c) An explicit note in Settings: "Adan bu cihazda saklanır." ("Your island is stored on this device.")
- **Purchases (two platforms, one interface):** the `Iap` interface -> **StoreKit 2** on iOS (`Product`, `Transaction.currentEntitlements`, signed/verified transactions, a `Transaction.updates` listener, Ask to Buy/pending transaction support) · **Google Play Billing** on Android (current Billing Library; `queryProductDetails`, `queryPurchases`, the mandatory **acknowledge within 3 days**, pending purchase state). Entitlements are re-read from the store on every launch + a local cache (offline access; **no expiry** — an offline player is not penalized, it refreshes silently when online). A "Restore purchases" button. No double delivery (products are non-consumable, ownership is binary). Product IDs use the same naming in both stores and are bound to the `Purchase` record in the content definition. A fake `Iap` implementation in the web/development environment.
- **Cheating:** since the game is single-player and unranked, the goal in 1.0 is *not to block but to prevent corruption*: schema + plausibility validation runs on load (impossible state -> quarantine). Since there are no timers, changing the clock gains nothing (only the seasonal event window is affected; accepted). An `integrity` field is kept in the save so that in 1.5 the server can run plausibility checks on saves from the offline era and accept them.

**1.5+ target design (already prepared in the schema, not implemented):**
- **Needs online:** buying/spending Pearls, visits, publishing, delivering event rewards (quest progress accumulates offline). Everything else keeps working offline.
- **Sync:** `(deviceId, seq)` per device; the latest snapshot + a version vector on the server. Normal flow on a single device: upload forward. **Conflict** (two devices diverged): no automatic merging -> two cards side by side (AS, play time, last change, thumbnail) -> the player chooses; the unchosen one is kept as a backup for 30 days. **Never a silent overwrite.**
- Server-authoritative fields (Pearls, entitlements) ignore the value in the client save.
- **Account:** start as a guest (anonymous identity) -> link with a parent account on request (parent gate + consent) -> device transfer, purchase restore (StoreKit 2 / Play Billing), account deletion (in-app, 30-day undo), data export. The account prompt comes at the earliest after the first creation, framed as "adanı güvene al" ("keep your island safe").
- **Cheating/security:** save HMAC (makes tampering harder, not a guarantee); server plausibility checks (maximum resources/objects by AS, timestamp consistency); when consumable products arrive, purchases are validated in Cloud Functions (App Store Server API / Play Developer API), with idempotent delivery; published Blueprints are re-validated on the server (budget, schema); rate limits on endpoints; Firestore/Storage Security Rules on every collection + App Check; no sensitive data is kept (an age band instead of a date of birth).

### 7.6 Performance budgets
| Item | Min-spec device | Mid-range | Flagship |
|---|---|---|---|
| FPS | 30 locked | 60 (adaptive) | 60 |
| Draw calls | ≤120 | ≤180 | ≤250 |
| Visible triangles | ≤150k | ≤300k | ≤500k |
| Texture memory | ≤96 MB | ≤160 MB | ≤256 MB |
| Total process memory | ≤450 MB | ≤650 MB | ≤900 MB |
| Shadows | blob shadow | 1 cascade 1024 | 1 cascade 2048 |
| Skinned characters | 6 | 10 | 12 |
| Particles | 100 | 200 | 300 |
| DOM nodes (UI) | ≤1200, nothing rendered outside the open panel | | |
| Cold start -> playable island | ≤5 s | ≤3.5 s | ≤2.5 s |
| JS per frame | ≤8 ms | ≤6 ms | ≤4 ms |

**Device matrix:** min iOS 16 / iPhone XR (A12, 3 GB) · min Android 10, 4 GB RAM, WebView ≥ current-2 · low-memory tier: 3 GB Android (reduced profile) · mid-range (SD 7 series / iPhone 13) · flagship · tablet (iPad 9, Android tablet). Unsupported device: a clear message at launch, not a crash.

Techniques: thin-instance instancing (same mesh+material), static chunk merging, palette atlas, KTX2 compression, LOD0/1/imposter, frustum + coarse chunk culling, object/vector pools (target of 0 allocations per frame), off-thread baking and pathfinding, lazy asset loading + LRU eviction, automatic quality profile selection + stepwise downgrade on thermal/FPS drops, stopping rendering in the background, flushing caches on memory pressure events.

### 7.7 Large islands (100 -> 10,000+ logical objects)
- **Spatial partitioning:** parcel = chunk (8×8). Each chunk: object list, static merged mesh, instancing buffers, dirty flag. Spatial queries: cell grid hash.
- **Representation tiers:** near = full objects + animation · mid = chunk-merged LOD1, no animation, no interaction points · far/overview = a baked low-detail mesh per chunk (whole island ≤36 draws).
- Logical object ≠ render object: state holds 10,000+ records (integers, ~40 bytes/object); render instantiates only visible chunks. An edit dirties only the relevant chunk; re-merging runs in a worker, spread across the frame budget.
- Simulation: only interactions/NPCs in visible + neighboring chunks are active.
- Targets: 100/500 -> everything full · 1,000 -> 60 fps on mid-range devices · 5,000 -> 30 fps on min-spec devices (spike criterion) · 10,000+ -> a v2.0 target, with far-chunk streaming.
- Loading: terrain + far representation first (≤1.5 s), then the chunks near the camera, then the rest; placeholder = a soft "box" silhouette; instead of a loading screen, the island itself appears.

### 7.8 Error handling principle
Every system has defined failure states and fallbacks; **a single corrupt item cannot bring the game down.** Missing asset -> placeholder + telemetry · invalid object -> quarantine · corrupt Blueprint -> partial load + report · sync error -> continue locally + silent retry (exponential backoff) + status icon · purchase pending -> "processing" state, reconciliation at launch, no double delivery · network timeout -> offline mode · save error -> retry + persistent warning · insufficient resources -> list of missing items + where to find them · memory pressure -> lower quality + flush caches · partial load -> resume where it left off. The full table (CAUSE/PREVENTION/DETECTION/RECOVERY) for 28 failure surfaces is in `docs/56`.

### 7.9 Analytics and monitoring
- Event naming rule: `alan_nesne_eylem` (area_object_action; snake_case, no past tense): `tutorial_step_complete`, `build_object_place`, `creation_finish`, `save_write_fail`, `iap_purchase_start`. Common fields: session, version, AS, device tier. No personal data, no free text, anonymous ID; in the online era the event stream is sent only from profiles verified through the parent gate and with parental consent, never from child profiles.
- Funnel dashboards (in the online era): tutorial, first creation, first share, purchase. Crashes/performance: store dashboards + on-device diagnostics in 1.0; a third-party crash SDK is not the default in any release (child policies; changes only via an ADR). Every system provides `diagnostics()` (support code screen).
- **1.0:** **no data leaves** the device (no Sentry/PostHog). Crashes are monitored through the store dashboards (App Store Connect, Play Vitals); in addition, the on-device diagnostic log can be exported manually from the parent area (for support). Product analytics events are written through the same `Analytics` interface to a **local ring buffer** (readable from the debug menu and the beta feedback file); network sending starts in the online era, if an implementation that complies with child policies is plugged in, and with parental consent. Event names and the schema are already fixed.

### 7.10 Preparing for the online layer (work done in 1.0 so that 1.5 does not pay for it)
Principle: **the assumption "there is no online" will not be embedded anywhere in the 1.0 code; only the service implementation will be "empty/local".**

| Preparation | State in 1.0 | To do in 1.5 |
|---|---|---|
| Service interfaces: `AccountService`, `SyncService`, `SocialService`, `EntitlementService`, `RemoteContentService`, `ModerationService`, `Analytics` | `Local*/Null*` implementations; UI and core know only the interface | plug in `Firebase*` implementations (Auth, Firestore, Storage, Functions), change the DI registration |
| Identity | local `playerId` + `deviceId` | link the guest identity to an account (same `playerId`) |
| Save format | `deviceId`, `seq`, command log, version vector field, `integrity` — all being written | upload the same file; add the conflict screen UI |
| Island snapshot | the `.minik` export file = **exactly the visit payload** (`IslandSnapshot`) | put/get the same payload on the server |
| Read-only visit mode | **written and in use**: "tour" the embedded sample islands + imported snapshots | only the transport layer is added |
| Blueprint sharing | offline code/QR/file; import validator | the same validator also runs on the server (core is pure TS -> runs as is in Cloud Functions) |
| Wallet module | Pearls and entitlements isolated in the `wallet` module, single write path | the module is switched to a server-authoritative implementation, the rest of core does not change |
| Data models | `Friend`, `Visit`, `Reaction`, `nameStatus`, `visibility` defined in the schema, empty | filled in |
| Content delivery | manifest + hashed pack format, packs inside the app | the same manifest from a CDN |
| Feature flags | build-time + a local config file (`flags.json`) | remote config feeds the same keys |
| UI | disabled sub-tabs in the World tab, account/privacy settings rows behind a flag | turn on the flag |
| Moderation | local filter + `nameStatus: local_ok` | server filter + review queue |
| Tests | sync/conflict contract tests against a fake (in-memory) server **already written** | the real backend passes the same contract tests |
| Docs | `docs/40-cloud-sync`, `docs/29-social`, a server schema draft written as an ADR | implemented |

Left out of scope (**will not be written** in 1.0): Firebase project, Cloud Functions, Auth flows, Security Rules, moderation queue, CDN, server monitoring.

**Firebase mapping (target design, already reflected in the data model):** Firestore = small, queried documents (`players/{id}` profile + entitlements, `friends`, `visits`, `reactions`, published Blueprint metadata) · **Cloud Storage = large binary files** (`.minik` island snapshots, Blueprint files, share thumbnails) — the island state is **not squeezed** into a Firestore document (1 MB document limit, read cost) · Cloud Functions = validation (Blueprints, purchases, plausibility), moderation pipeline · Hosting/CDN = content packs · App Check = blocking fake clients. Since our save format is already a single binary file + small metadata, this split is ready in the 1.0 architecture.

**Non-negotiable child protection requirements when going online (1.5 design contract):** online features are **off** by default and can be enabled only through the parent gate + verifiable parental consent · the account belongs to the parent; the child profile appears with a nickname + emblem, no real name/photo/location · friendship only through **side-by-side QR pairing** or a code entered by the parent; no requests can come from strangers · never any free text or chat; communication only through preset stickers · visits are read-only, the visitor cannot reach the host · public discovery is closed to child profiles (they neither see nor publish) · no shared content becomes visible to others without passing pre-moderation · data minimization + one-tap deletion from the parent panel · when online is turned off, the game keeps working completely.

---

## 8. Content and Art Production Pipeline

**Adding a new object = 1 definition file + 1 asset; no code.**
```
content/items/deco.garden.bench_01.json   ← name key, category, tags, footprint, collision,
                                             sockets, placementRule, rotation, scaleClass, overlapClass,
                                             interactionPoints, unlock, price/recipe, cost (detail points)
assets/src/deco.garden.bench_01.geo.ts    ← parametric geometry recipe (with packages/geo)
```
**Geometry kit (`packages/geo`, pure TypeScript, deterministic):** rounded box, capsule, superellipsoid, lathe (revolving a profile curve), sweep along a curve, extrusion, offset shell, composition + clipping instead of booleans, a bevel on every edge; palette UV assignment; sockets/collision/footprint come out of the recipe **automatically**. The same recipe produces LOD0/LOD1/imposter with a `detay` (detail) parameter (LODs are not separate modeling but a coarse version of the same formula -> always consistent). Recipes build parameter families: a single "bench" recipe -> 12 benches with length/leg/backrest/color variants. **Geo Studio** (an internal tool that runs in the browser): previews a recipe live, with parameter sliders, contact sheet and icon output.

The `pnpm content:build` pipeline (a single command, also runs in CI):
1. **Generate:** geometry recipe -> glTF (LOD0, LOD1), pivot at bottom-center, scale 1 cell = 1 m, palette UVs.
2. **Derive:** automatic suggestions for collision boxes and footprint from the mesh (can be overridden by hand in the definition).
3. **Compress:** Draco/meshopt + KTX2.
4. **Thumbnails:** headless render, fixed light/angle, 256 px, transparent background -> packed into atlases. Color variants are tinted at runtime. No icons are drawn by hand.
5. **Validate:** schema, unique IDs, missing localization keys, triangle budget (small ≤300, medium ≤800, large ≤2,000, building ≤6,000), socket consistency, upgrades with empty `unlocks`, referential integrity, remap cycles.
6. **Package:** content pack + manifest (hashed). **1.0: all packs ship inside the app**, new content arrives with store updates. 1.5+: the same manifest downloads from a CDN as a diff.

Naming: `alan.kategori.isim_nn` (area.category.name_nn; lowercase, ASCII), files named the same as the ID; localization key `item.<id>.name`. Versioning: content semver, `ver` in every definition.
No ready-made kits are used; an original procedural set from day one. **Character:** body proxy, skeleton, clothing shells and accessories are generated from code with the §3.5.1 system. **Animation:** pose keys are defined as data (joint angles + easing curves), walk/idle cycles are procedural (phase-based); previewed in Geo Studio. Quality gate: style validator (off-palette colors, min bevel radius, proportion table, triangle budget) + contact sheet approval. Risk: the "alive" feel of animation may be hard to get from code -> evaluated at G6; if needed, outside help for animation only.
1.0 content target (free content): 16 buildings × 5 levels (the remaining 8 buildings in 1.1–1.2), 60 building parts (primitive + architectural), 180 decor, 120 character pieces, 3 animals, 2 themes, 40 recipes, 60 quests, 1 event pack. Paid packs are **on top of** these numbers (about +20% production load; `docs/25` catalog).

---

## 9. Testing, QA, Debugging

- **Unit (Vitest):** all `core` systems, the validator, the connection graph, economy formulas, migrations. Target: core line coverage ≥85%.
- **Property-based (fast-check):** random command sequences -> invariants: no NaN, no out-of-bounds objects, no invalid state saved, undo∘do = identity, save->load->save byte-identical, resources cannot go negative.
- **Integration:** scenario scripts with a headless game loop (first-60-minutes bot).
- **UI (Playwright):** critical flows; visual regression; **layout scan**: 6 screen sizes × 5 language packs (Turkish, pseudo-long, pseudo-rtl, pseudo-cjk, empty) × 150% text scale -> automatic detection of overflow/clipping/overlap.
- **Save/sync:** process-kill injection at every write step; corrupt bytes; full disk; two-device conflict; old<->new version.
- **Performance:** automatic frame time + memory with synthetic islands (100/500/1k/5k/10k); 30 min leak test; a budget overrun breaks CI.
- **Content QA bots:** place every object at every supported rotation · scale every scalable at the extremes · load every Blueprint · save-load every island state · simulate low memory / offline / network drop / half-finished purchase.
- **Edge scenarios:** a save with 1 million objects (the loader rejects it, must not crash) · connection drop during save · app closing while editing a creation / during an upgrade animation · device rotation during placement (tablet) · deleting a grouped structure · importing an old Blueprint · offline visit · old app version · insufficient storage · low memory · delayed purchase response · cloud-local conflict · clock set back · event ending in airplane mode.
- **Text-free build test:** all text keys empty -> the first-60-minutes bot + a human test must complete; every screen that still depends on text counts as a bug.
- **Icon tests:** §6.1 quality gates automated (legibility renders, silhouette, distinctiveness matrix, color blindness) + forbidden character lint + icon dictionary consistency.
- **Fit tests:** §3.5.1 pairwise combinations × 20 poses, interpenetration/gap measurement; every new piece is tested in CI against all existing pieces.
- **Child play tests:** separate sessions for ages 4–6 (with a parent, 5 children) and 7–10; criteria: first building without help, first outfit change, first Easy Build creation; every icon they get stuck on is recorded.
- **Purchases:** sandbox; cancel, pending, refund, restore, double tap, family sharing (iOS only; Google Play does not add in-app products to the family library).
- **Devices:** the 6 physical device classes in the matrix (D1–D6, `docs/50`), a checklist for every release candidate. Accessibility and localization checklists.
- **Debugging tools (hidden menu in developer builds):** object inspector, coordinate display, collision/footprint/socket/connection graph visualizer, FPS/memory/draws/active objects display, save validator, Blueprint validator, resource generator, time slider, quest debugger, synthetic island generator, network/memory fault injector, economy simulator (CLI).

---

## 10. Scope

### 10.1 Vertical slice (proves the fun)
1 character (30 pieces) · 16×16 island + 2 unlockable parcels · 5 buildings (House, Garden, Workshop, Cafe, Storehouse), House and Workshop L1–3 · 4 raw + 2 processed materials, Coins, Inspiration · 8 recipes · 40 decor · camera + gesture state machine · placement validator · **Creation Editor core** (25 part types, socket snap, support graph, undo/redo, baking, naming) · save/load (atomic + migration skeleton) · photo mode + 1 share card · 1 visitor NPC · first 30 minutes flow · debug menu.
Also in the slice: the perfect fit system (proven on 30 pieces), the first 40 icons of the icon system, the Easy Build + Free Build tiers, free basic parts, shape handles (stretch/bend/taper), color+pattern, Animate (3 behaviors), Drawing Board, text-free build. The §4.11 criteria are part of the slice's success criteria.
**Success criterion:** in ≥6 of 8 play tests the player makes their second creation without guidance; **≥4 out of 5 children aged 4–6 complete the first building, an outfit change and the first Easy Build creation without help in the text-free build**; 0 interpenetrations in the fit test; 30 fps on the min-spec device; 0 data loss.

### 10.2 Release map
| Release | Content | Why / dependency |
|---|---|---|
| **1.0 — Launch (fully offline)** | 36 parcels, 16 buildings, AS 1–25, full character slots, **the 1.0 list of the §4.11 creativity layers** (three tiers, free basic parts, Free Workshop, shape handles, color/pattern, Drawing Board, Animate, modules, open-and-change, Inspiration cards; 150 parts), save/rebuild Blueprints + **offline Blueprint code**, terrain painting + height, day/night, 8 NPC types, 3 animals, collection notebook, quests, local profile, **export/import backup**, store (non-consumable packs + Founder's), photo mode + share card, embedded sample islands (visit mode), 1 embedded seasonal event, **Turkish only + complete i18n infrastructure (§5.5)**, iOS (StoreKit 2) + Android (Play Billing), timer-free economy, Kid Mode, accessibility foundation, **all of the §7.10 preparations** | Carries the core fantasy on its own; no server, no operations |
| **1.1–1.2 (offline content updates)** | the remaining 8 buildings, L6–7, 300 parts, house interior, new season packs, Festival Pass (non-consumable), orbit clip, first additional languages (as language packs: English + by market data); AS cap 28 (1.1) and 32 (1.2) | Via store updates; prioritized by market data |
| **1.3–1.4 (offline; ~year 1 and ~month 18)** | AS cap 36 and 40, 33 and 36 parcels, new collection books, the second seasonal cycle, new part families, the "Ada Ustası" ("Island Master") title | The final steps of lifetime progression; the content flow supports reaching AS 40 in ~2 years |
| **1.5 — Online launch (plan only; unscheduled, by separate decision)** | account linking, cloud save + conflict screen, friends, read-only visits, reactions, CDN content, remote config, product analytics, Pearl sales | Decision gate: do the 1.0 metrics (retention, revenue) justify continuing? |
| **1.6** | weekly challenge (with submissions), public discovery shelves, Island Club | Moderation operations must mature |
| **2.0** | Second island/biomes, world map, Master Works, 96×96, Blueprint market (Coins), cooperative building permission (friends only) | Chunk streaming + server validation |
| **Long term** | Creator packs (community designers), season archive, tablet/desktop version, mod-like theme tools | — |

### 10.3 Priority matrix (criteria: Value 1–5, Complexity 1–5, Risk 1–5; priority = Value×2 − Complexity − Risk, without breaking dependency order)
| Feature | D | K | R | MVP | Dependency |
|---|---|---|---|---|---|
| Save system + command core | 5 | 3 | 4 | 1.0 | — |
| Camera + gesture machine | 5 | 3 | 3 | 1.0 | — |
| Placement + validator | 5 | 4 | 3 | 1.0 | core, camera |
| Creation Editor + support graph | 5 | 5 | 5 | 1.0 | placement |
| Baking + chunk rendering | 4 | 4 | 4 | 1.0 | editor |
| Character slot system | 5 | 4 | 3 | 1.0 | content pipeline |
| Buildings + upgrades + progression | 4 | 3 | 2 | 1.0 | economy |
| Economy + crafting + simulator | 4 | 3 | 3 | 1.0 | content schemas |
| Photo mode + share card | 4 | 2 | 1 | 1.0 | camera |
| Save/rebuild Blueprints | 4 | 3 | 3 | 1.0 | editor, save |
| Terrain editing | 3 | 4 | 3 | 1.0 (painting first) | chunks |
| NPCs + requests | 3 | 3 | 2 | 1.0 | pathfinding |
| Pets | 3 | 2 | 1 | 1.0 (3 of them) | NPCs |
| Export/import backup + OS backup | 4 | 2 | 2 | 1.0 | save |
| Store + IAP (non-consumable, serverless) | 4 | 2 | 3 | 1.0 | entitlement interface |
| Visit mode (local) + sample islands | 3 | 2 | 1 | 1.0 | chunk rendering, snapshots |
| Offline Blueprint code | 3 | 2 | 2 | 1.0 | Blueprints, validator |
| Service interfaces + contract tests (§7.10) | 2 (now) / 5 (later) | 2 | 1 | 1.0 | core |
| Event framework (embedded pack) | 3 | 3 | 2 | 1.0 (1 event) | quests, content pipeline |
| Cloud save + accounts | 4 | 4 | 4 | 1.5 | backend |
| Visits + friends + reactions (online) | 4 | 4 | 4 | 1.5 | cloud, moderation |
| Weekly challenge (with submissions) | 4 | 3 | 4 | 1.6 | visits, UGC |
| Public discovery | 3 | 4 | 5 | 1.6 | moderation operations |
| Video clip | 3 | 4 | 4 | 1.1 | photo mode, native plugin |
| Multiple islands / map | 3 | 4 | 3 | 2.0 | chunk streaming |

(Column letters: D = Değer (Value), K = Karmaşıklık (Complexity), R = Risk.)

### 10.4 Feature tree (root branches; full depth in `docs/59`)
```
GAME
├─ Player: Character(slots, color, outfit slots) · Affinities · Life/Inspiration · Pets · Account/Settings
├─ Island: Parcels · Terrain(height, paint, water) · Buildings(level, specialization, finish) · Decor · Zones · Theme · Time/Weather
├─ Creation: Parts · Socket/Snap · Support graph · Editor tools · Budget/Health · Baking · Blueprints · Naming
├─ Progression: CP/AS · Research · Quests · Collections · Achievements · Discoveries · Master Works
├─ Economy: Currencies · Materials · Crafting · Market · Store · Entitlements
├─ Living things: NPCs(schedule, requests, stories) · Ambient life
├─ Social: Friends · Visits · Reactions · Challenge · Discovery shelves · Moderation · Safety/Kid Mode
├─ Presentation: Camera · Photo/Video · Share cards · Audio · VFX
├─ Live operations: Event packs · Content CDN · Remote config · Analytics
└─ Foundation: Command core · Save/Migration · Sync · Platform · Content pipeline · Debug/QA tools
```
### 10.5 Dependency graph
```
Content schemas ─► Command core ─► Save ─► Cloud sync ─► Account ─► Store/IAP
                        │                                  └─► Visits ─► Reactions ─► Challenge ─► Discovery
                        ├─► Island/Parcels ─► Placement ─► Buildings ─► Upgrades ─► Progression(CP/AS) ─► Quests/Collections
                        │                     └─► Creation Editor ─► Baking ─► Blueprints ─► Sharing
                        ├─► Economy ─► Crafting ─► Research
                        └─► Character ─► Life/Inspiration ─► Affinity ;  Pathfinding ─► NPCs ─► Pets
Camera ─► Input machine ─► (Placement, Editor, Photo mode) ;  Chunk rendering ─► (Terrain, Large island, LOD)
```

---

## 11. Production Process

### 11.1 Phases and gates (durations are rough estimates for one person + Claude Code)
| Phase | Work | Output | Gate (no moving on until passed) |
|---|---|---|---|
| **0 — Documentation** (1 wk) | Expand this plan into the 64-section production documentation; write the schemas; 100+ items in full form; close the §15 questions | `docs/00…64`, `content/schemas` draft | **G0:** the cross-document contradiction scan is clean, no open questions left |
| **1 — Technology spike** (1 wk) | Empty Babylon+Capacitor shell; synthetic 3,000 objects + 10 baked creations + 8 skinned characters; real device measurement | measurement report | **G1:** ≥30 fps on the min-spec device, <450 MB, no memory growth over 20 min, launch ≤5 s. If it fails -> Godot 4 |
| **2 — Foundation** (3 wk) | Repo, CI, core skeleton, commands/events, schema+content compiler, save (atomic+migration), platform interfaces, debug menu; **geometry kit + Geo Studio + icon generator + style validator**, the first 20 objects and 40 icons | a core that runs headless + proof of the visual language | **G2:** property-based tests green; save kill tests green; **icon quality gates and style approval** (no content production until the product owner says "this is beautiful") |
| **3 — Camera + input + island** (2 wk) | Terrain/parcel rendering, camera, gesture machine, chunk manager | a navigable island | **G3:** gesture conflict test list at 100%, 60 fps on mid-range |
| **4 — Placement** (2 wk) | Validator, ghost, snap, ring menu, undo/redo, recycle bin | decor placement | **G4:** QA bot "every object × every rotation" clean |
| **5 — Creation Editor** (6 wk) | Sockets, support graph, three tiers, tools, budget, baking, naming/emblem, Blueprints; shape handles, color/pattern, Animate, Drawing Board, Free Workshop, nested modules, open-and-change, Inspiration cards | make your own object | **G5:** the §4.11 criteria (child 10 min, adult 30 min, distinctness) hold |
| **6 — Character + life** (4 wk) | Body proxy, layer shells, anchor frames, coverage rules, weight transfer, procedural animation, wardrobe, activities, Inspiration | a perfectly fitting customizable character | **G6:** fit test (pairwise combinations × 20 poses) 0 errors; contact sheets approved; animation quality decision |
| **7 — Buildings + economy + progression** (3 wk) | Buildings/upgrades, resources, crafting, CP/AS, research, simulator | a playable loop | **G7:** the simulator hits the target curve within ±15% |
| **8 — Vertical slice polish** (2 wk) | Photo mode, share card, NPC, first 30 min, audio, VFX | **Vertical slice** | **G8:** §10.1 success criterion. If it fails, content is not scaled up; the core is redesigned |
| **9 — MVP content + systems** (6 wk) | Remaining buildings, terrain editing, day/night, pets, quests/collections, content production | content complete | **G9:** content validator 0 errors; budget tests green |
| **10 — Store + backup + online preparation** (2 wk) | StoreKit 2 + Play Billing native plugin, non-consumable IAP + restore (sandbox/test accounts in both stores), entitlement cache, export/import, OS backup, Kid Mode + parent gate, local visit mode + sample islands, Blueprint code, §7.10 interfaces and fake-server contract tests | an offline game ready for sale | **G10:** purchase edge scenarios green; import tests with corrupt/old/new files green; full playthrough test in airplane mode; contract tests green |
| **11 — Optimization + accessibility + localization** (2 wk) | Device matrix, quality profiles, layout scan (Turkish + pseudo-languages), final proofread of Turkish text and audio | release candidate | **G11:** all budgets hold on all tiers |
| **12 — QA + closed beta** (3 wk) | TestFlight/closed testing, 50–200 players, crashes <0.5% of sessions | beta report | **G12:** MVP DoD (§16) |
| **13 — Soft launch** | 1–2 countries, metric monitoring, economy tuning | 1.0 | G13: D1 ≥40%, D7 ≥15%, crash-free ≥99.5% -> general release |
| **14 — Online layer (1.5)** — *after release, separate decision* | Backend setup, account linking, sync + conflict UI, friends/visits/reactions, CDN, moderation pipeline, Pearl sales | 1.5 | G14: contract tests green against the real backend; offline-era saves upgrade without issues; closed beta |
Total ≈ 8 months (1.0, offline). The online layer ≈ 8–10 weeks after release.

### 11.2 Working setup
- **Repo (single):**
```
minik/
  docs/                 00-64 production docs + decisions (ADR)
  packages/core/        pure game logic
  packages/content/     schemas + definitions + compiler
  packages/geo/         procedural geometry kit (primitives, shell, lathe, sweep, dressing)
  packages/render/      Babylon view
  packages/ui/          Svelte
  packages/input/       gesture state machine, touch/pointer abstraction
  packages/i18n/        ICU runtime, language pack loader, font manager, validator
  locales/              tr/ (shipped) + pseudo-long/ pseudo-rtl/ pseudo-cjk/ empty/ (test only)
  packages/platform/    Capacitor + web fakes
  packages/services/    service interfaces + Local/Null implementations (Firebase implementations go here in the online era)
  packages/testkit/     fake (in-memory) server + sync/social contract tests
  apps/game/            Vite entry + Capacitor (ios/, android/)
  apps/server/          (empty in 1.0; only the schema draft in docs — filled in 1.5)
  tools/                econ-sim, thumb-baker, icon-forge, geo-studio, fit-tester, synth-island, save-inspector
  tests/e2e/            Playwright
```
- **Every unit of work:** doc section -> schema/type -> failing test -> implementation -> verification in the browser preview (screenshot) -> budget test -> ADR (if a decision changed). One system per branch; the main branch always works.
- **CI:** type checking, lint (layer rules), unit + property tests, content validator, migration golden files, Playwright, performance budget, package size.
- **Weekly rhythm:** Monday goal · a playable build every day · Friday on-device play + metrics log + risk list update.
- **Change rule:** a locked decision (§1) changes only through an ADR; scope is added only by removing something.
- **Fixed costs (1.0):** Apple Developer $99/year, Google Play $25, a domain name (privacy policy page); **server and SDK cost 0**. 1 Android + 1 iPhone test device in the min-spec class.

### 11.3 Post-release strategy
Month 1: bug/balance patches, market data (store metrics, reviews, store crash dashboards) · months 2–3: 1.1–1.2 offline content (buildings, season pack, theme packs) + **the online decision gate** · months 4–6: 1.5 online launch (accounts, cloud, visits) -> 1.6 challenge + discovery + club · year 1: 1.3 (AS 36); content ~1,500 objects · month 18: 1.4 (AS 40) · year 2 and beyond: 2.0 second island, creator packs, archive; ~3,000+ objects. Release order: 1.0 -> 1.1 -> 1.2 -> 1.3 -> 1.4 -> 2.0 (the online layer is independent of this order, by separate decision). Cadence (1.0–1.x): a store update every 3–4 weeks; (1.5+): weekly challenge, a content drop every 2 weeks (CDN), a season every 6–8 weeks.

---

## 12. Challenges to Assumptions (problem points in the brief -> proposal)

| Idea in the brief | Problem | Proposal / trade-off |
|---|---|---|
| Separate island level + player level | two bars, unclear purpose | A single AS + Affinities (K3) |
| 7 life meters | conflicts with the "not a chore" goal, crowded UI | A single Inspiration + Affinity XP by activity type |
| Premium currency + child audience | price obfuscation, accidental spending | Pearls have a limited role; the main sale is packs priced in real money; no Pearls->Coins |
| Free scaling of decorative objects | breaks textures/identity/collision | 3 scale classes, stepped |
| "Unsupported objects should fall" option | physics cost + ruins the player's work | Ghost + one-tap fix; never moves anything by itself |
| Terrain editing early | the most expensive interaction with chunks/pathfinding/footprints | Painting first, height at AS 14, 5 discrete levels |
| Weather/light/sky editing | endless combinations to test | Preset sets (Sky Dial), free sliders only in photo mode |
| Build permission while visiting | griefing, sync, moderation | To 2.0, friends only + a separate "shared parcel" + full undo |
| Selling Blueprints | real-money economy, fraud | Coins only and in 2.0; sharing is free in the MVP |
| Public discovery + children | the biggest moderation risk | To 1.6; a friends circle before that (1.5) |
| Integration with 7 social platforms (the brief's 6 + generic) | SDK load, privacy | System share sheet only |
| Video/replay clips | fragile in a WebView | Photos first; clips in 1.1 with a native plugin, otherwise a "screen recording guide" |
| 10,000+ objects | expensive on min-spec devices | Detail Points budget + baking + far representation; 10k is a 2.0 target |
| Day/night tied to the real clock | clock penalty | In-game cycle + free choice |
| Season pass | FOMO | A pass that never expires |
| Manual save button | the player thinks "if I don't save it's lost" | Autosave + a "Take a snapshot backup" button (named backup) |
| Layer ordering (a 2D concept) | unclear meaning in 3D | 4 fixed placement layers + a height handle |
| Free rotation on every axis | impossible orientations, footprint computation | Yaw is free; pitch/roll only at 90° on primitive parts |
| Too many confusing mini-games | scope explosion | 2 mini-games in the MVP (fishing, rhythm); the others are activity animations |
| Capacitor/web | memory, GC, save reliability | Spike gate + native files + strict budget + fallback plan |

---

## 13. 100 Items Not in the Brief
Format: **item** — why · stage [M=MVP, S=post-MVP, G=future]. The full five-field version (technical + player impact) is in `docs/57`.

**Design**
1. Island shape customization (parcel choice) — the cheapest source of originality · M
2. Diminishing CP for copy spam — stops the optimizer from making the island ugly · M
3. 100% refund on removal — rearranging must carry no penalty · M
4. Island Diary (photo archive over time) — engagement, sharing · S (1.1)
5. Separate "Store" (return to inventory) from "delete" — accident prevention · M
6. Layout presets/backup layouts (2 slots) — courage to experiment · S
7. Visitor NPCs react to creations — creations are valued · S (1.1, Living Creation)
8. Assign interaction points to creations (can be sat on, gives light) — the creation becomes functional · S (1.1, Living Creation)
9. Save a part color palette — theme consistency · M
10. Eyedropper tool (copy color/part from an object) — speed · M
11. Zone/plant brush (scatter flowers/grass) — dense decor counts as one object · M (§4.11)
12. Line-drag placement for paths/fences — placing them one by one is a chore · M
13. Automatic corner joins for fences/walls/paths — visual unity · M
14. Automatic transitions for water edge/shore — terrain beauty · M
15. Night budget for light-emitting objects — performance + atmosphere · M
16. "Inspiration board": sample creations — fear of the blank page · M
17. A "where to find it" link for a missing part — prevents getting stuck · M
18. Unfinished project reminder (in-game, not a notification) — healthy return · M
19. A natural stop at session end (project-finished celebration + silhouette of the next goal; no "you must continue" pressure) — prevents burnout · M
20. A gentle break suggestion in long sessions (Kid Mode) — health · S
21. Parent panel: time, spending, social summary — trust · S
22. Multiple outfit slots for the character + quick change · M
23. Building door direction and NPC access validation — the BLOCKED state comes from here · M
24. Player choice of seasonal appearance (hemisphere difference) — countries with no winter · S
25. Event endings that create no sense of loss (Memento Shop) · S

**UX / input**
26. Finger occlusion compensation (offset dragging) · M
27. Edge auto-scroll · M
28. Precision mode: nudge arrows (1 sub-unit) · M
29. Selection cycling (tap-tap on stacked objects) · M
30. "Step inside" group editing · S
31. Height cross-section/floor view (hide upper floors) · M
32. X-ray: see behind an object · S
33. Scale reference in the editor (character silhouette) · M
34. One-handed mode (all tools within the thumb arc) · M
35. Haptic language (separate patterns for snap, invalid, confirm) · M
36. A short label that shows what Undo undid · M
37. Empty-state screens (guidance when the inventory is empty) · M
38. A playable partial island while loading · M
39. Search: typo tolerance + tag synonyms · S
40. New-content badges gathered in one place (no dot inflation) · M
41. A calm indicator for offline/sync state · M
42. A "explain everything to me" tutorial replay in Settings · S
43. Side panel layout for tablets · S
44. Basic support for external keyboard/mouse/gamepad (tablet, accessibility) · G
45. Compliance with system text size and dark mode · M

**Technical**
46. Integer coordinates (K8) · M
47. Deterministic core + injected clock/RNG · M
48. The "burn through it in one session" risk in a timer-free design — pacing is controlled with effort/thresholds and checked with the simulator · M
49. Consistency of the seasonal event window when the time zone/device date changes · M
50. App background/foreground lifecycle (WebGL context loss recovery) · M
51. WebView version fragmentation (Android) — capability check at launch · M
52. Pooling and zero allocation per frame against GC pauses · M
53. Heat/thermal throttling: adaptive quality + 30 fps saver mode · M
54. Battery saver mode detection · S
55. Content manifest + delta download + integrity hash · M
56. Core content inside the app (first session without network) · M
57. Remote config + feature flags + emergency kill switch · M
58. Forced update / minimum version gate (gentle) · M
59. Save size growth monitoring and compression · M
60. Command log compaction (pruning after a snapshot) · M
61. Quarantine for corrupt objects · M
62. Bake cache (by hash) — the same creation is not baked again · M
63. Thumbnail cache disk quota + LRU · M
64. Off-screen high-resolution render for the share card · M
65. Deep link / universal link routing · S
66. Server schema migration discipline + rollback · M
67. Idempotent server operations (request key) · M
68. Server cost budget per player (storage, egress traffic) · M
69. Redundant region/backup and disaster recovery drill · S
70. Schedule for dependency updates and WebView/OS beta testing · S

**Economy / revenue**
71. Regional pricing (TR included) · M
72. Entitlement revocation rule on refund/chargeback (gentle on placed items) · M
73. Family Sharing (iOS only) and multi-device entitlement consistency · M
74. Gift sending (pack to a friend) — social revenue, fraud risk · G
75. Internal rule banning price anchoring/deceptive discounts · M
76. Free content ratio target (≥50% free in every season) · S
77. Inflation monitoring dashboard (average Coins/AS) · S
78. Revenue target that does not depend on whales; monthly spending limit in the parent area (default 250 TL) · M
79. Offline access to purchased content (entitlement cache, no expiry) · M
80. Tax/invoice and store commission model (small business program) · M

**Social / safety / legal**
81. No age question in 1.0 (K14); parental consent flow in the online era (parent verification instead of an age band) · S (1.5)
82. KVKK/GDPR/COPPA data inventory, retention periods, deletion flow · M
83. Privacy labels (App Store) and data safety form (Play) · M
84. Moderation of inappropriate shapes/text made with parts (visual UGC) · S
85. Complaint/takedown process for imitations and creations with brand/copyright content · S
86. Moderation queue tool + SLA + appeal · S
87. Protection against mass-report abuse (brigading) · S
88. Visit links must be unguessable and revocable · S
89. Rate limit for reaction spam · S
90. Support channel + in-app support code + FAQ · M

**Content / operations / QA**
91. Overflow testing with pseudo-localization · M
92. Cultural appropriateness review (gesture, symbol, color) · S
93. Turkish upper/lower case (İ/ı) and search normalization · M
94. Font coverage (CJK/Arabic) and subset loading · S
95. Golden save file archive (from every release) · M
96. Beta player feedback button (with screenshot) · M
97. Release notes / "what changed" screen · S
98. Store assets pipeline (screenshot automation, multilingual) · M
99. Community management and content creator kit (press images) · S
100. Plan if the game shuts down: offline mode guarantee + island export · G
101. Style consistency check for AI-assisted content production (palette/proportion validator) · M
102. Accessibility statement and screen reader test list · S
103. Cross-release comparison dashboard for performance regressions · M
104. Incident response handbook (save corruption, purchase outage) · S

---

## 14. Biggest Risks

- **Risks of launching offline:** (a) device loss/wipe = island loss -> OS backup + export + clear information + a gentle weekly "make a backup" suggestion; (b) server-less IAP is open to piracy -> accepted; (c) no remote kill switch/balance tuning -> every fix needs a store update, so pre-1.0 beta and the economy simulator are more critical; (d) no product analytics -> decision data is limited to store metrics + store crash dashboards + beta/child playtests; (e) accepting offline saves at the online transition -> `integrity` + plausibility check + contract tests from now on.
- **Risks of 4+ and procedural art:** (a) children do not understand the icons -> child recognition test gate, icon dictionary; (b) procedural models look "cold/mechanical" -> style validator + product owner style approval at G2 + bevel/asymmetry/color rules; (c) complexity of the clothing system -> proof with 30 pieces in the vertical slice, no content scale-up without it; (d) a 4-year-old and an adult using the same editor -> Easy Build by default, depth in tiers; (e) code-driven animation feels lifeless -> G6 decision.
- **Technical:** (1) iOS WebView memory ceiling -> budget + spike gate + Godot fallback. (2) Save corruption -> atomic writes, 3 snapshots, golden file tests. (3) Sync conflicts (1.5) -> no automatic merge, the player chooses. (4) Blueprint backward compatibility -> persistent ID + remap + legacy mesh. (5) Android WebView fragmentation -> capability check + device matrix.
- **Game design:** (1) Most players find the editor hard -> two layers, start with 6 buttons, Inspiration board, templates; G5 playtest. (2) Conflict between progression and freedom -> progression unlocks parts/tools, it does not force placement. (3) Endgame void -> Master Works + challenges + seasons. (4) Scope explosion -> gates + the "add-remove" rule. (5) The "it's mine" feeling does not come in the first 10 min -> the first creation at minute 20–30, not mandatory but guided.
- **Performance:** dense islands (Detail Points + baking), GC stutter (pooling), shadow cost (single cascade/blob), heating (adaptive quality), chunk re-merge stutter (worker + frame budget).
- **Economy:** Coin inflation (valves + simulator), ad-free revenue not being enough (measure ARPDAU in soft launch; if the target is missed, the club is moved earlier, never pay-to-win), bottleneck material (simulator alarm), the premium feeling alienating free players (free ratio target), refund/abuse.
- **UX:** gesture conflicts, editor density on small screens, menu depth, notification fatigue, players who skip the tutorial getting lost.
- **Social/UGC:** inappropriate shapes/names, reaching children, moderation workload (one person!), imitation/copyright, reaction harassment. This is why public surfaces were postponed to 1.6, and all of them can be turned off with a flag.

---

## 15. Questions to Answer Before Coding (work proceeds with the defaults; finalized in Phase 0)

1. Where is the reference visual? — *Default: the §6 direction.*
2. Is the team really 1 person + Claude Code; is there an outsourcing budget for art/audio? — *Default: no; a one-time freelance artist is recommended for the character rig.*
3. Test devices — **On hand: iPhone 13 mini** (A15, 4 GB; §7.6 "mid" tier, enough for iOS measurements). **Missing:** no Android device (Android is a launch platform; WebView behavior differs from iOS) and no min-tier device. The G1 gate needs a min-device measurement -> before Phase 1, **an affordable Android with 4 GB RAM** (Galaxy A series class, Android 13+) must be obtained; if there is no iPhone XR-class min iOS device, the iOS min measurement is postponed to Phase 11. The iOS build needs macOS/Xcode: **the product owner has a Mac.** Working setup: development on Windows (the web stack runs in the browser, daily work happens here); the Mac only for iOS builds and installing on the iPhone. Code moves between the two machines through a private git remote; on the Mac `git pull` -> `npx cap sync ios` -> run from Xcode. Later, the same steps can move to a cloud macOS pipeline (GitHub Actions + fastlane -> TestFlight). **Decision (product owner):** iOS and Android are **developed in parallel** (single codebase, both Capacitor projects kept current on every build); Android device testing is left to the end. So the G1 gate is passed for now with the iPhone 13 mini + measurement in a desktop browser with CPU/GPU throttling; the Android min-device measurement is done in Phase 11 (accepted risk: the Android WebView performance difference is seen late -> mitigation: regular smoke tests in the Android emulator, 20% margin in budgets).
4. ~~Apple/Google developer accounts~~ — **Ready** (confirmed by the product owner).
5. ~~Target market~~ — **Decided:** 1.0 Turkish only, iOS + Android; other languages later through language packs.
6. Will it be listed officially under Kids Category / "Families" in the stores, or only as a general 4+ game that follows their rules? — *Default: design to comply, decide on the listing before release.* Is there access to 5 children aged 4–6 for child playtests?
7. Game name and brand (domain name, store name availability)? — *Working title: Minik Ada.*
8. What will the decision criterion for the online layer be (at which download/retention/revenue threshold does 1.5 start)? — *Default: evaluation 2–3 months after release.*
9. Who will do moderation? — *Not needed in 1.0; must be answered before 1.5.*
10. Is there schedule pressure (target release date)? — *Default: ~8 months to 1.0 (§11.1).*

---

## 16. MVP Definition of Done and Release Checklist

**1.0 DoD (Definition of Done):** every feature in the §10.2 1.0 row works and is documented · **full playthrough from start to end in airplane mode** (except purchases) · the first 60 min flow validated by bot + 8 human tests · all budgets (§7.6) on the min device · a synthetic island with 5,000 objects at 30 fps on the min device · crash-free sessions ≥99.5% (beta) · save kill/corruption tests 100% · export -> import on another device validated (iOS<->Android included) · restore from OS backup validated · save migration from 2 releases back validated · content validator 0 errors · layout scan 0 overflows (Turkish + pseudo-long/rtl/cjk) · **when a test language pack folder is added, the game opens in that language with no code change** · 0 timers/waits in the game · purchase + restore edge scenarios green · Kid Mode + parent gate + "delete my data" work · economy simulator on the target curve in 5 profiles · **every row of the §7.10 table in place + fake-server contract tests green** · **text-free build test passes** · **all icons passed the §6.1 quality gates, 0 emoji/symbol characters in the source** · **fit test 0 errors (all pieces)** · **the 4–6 age playtest criterion holds** · **the §4.11 creativity criteria (a, b, c) hold** · no data leaving the device verified by network monitoring · all P0/P1 bugs closed.

**Release-ready list (1.0):** privacy policy + terms of use + data inventory (almost empty: stays on device) · store privacy forms · age rating questionnaires · IAP products approved + regional pricing · Kids Category / Families policy checklist (parent gates, no external links, no data collection) · routine for monitoring store crash dashboards · support email + FAQ + support code · store visuals/video (Turkish) · rehearsal of the fast patch process (store expedited review) · soft launch metric thresholds (G13) · 1.1 content calendar ready. *(Extra list for 1.5: remote config + emergency kill switch, server backup drill, incident response handbook, moderation SLA.)*

---

## 17. First Steps After Approval and Verification

1. Open the `D:\opus55 deneme\minik\` repo (git init), copy this plan as `docs/00-master-plan.md`.
2. **Phase 0:** `docs/01…64` + `docs/65-research-tree.md` — the 64 headings in section 110 of the brief, in order (65: the document that owns the Library research tree); each section in the "decision / rules / data / error states / test" pattern. The full level tables of the 24 buildings, all Zod schemas, the 28 error surface tables and the five-field version of the 104 items are here.
3. **G0 verification:** cross-document contradiction scan (currency names, level thresholds, budgets from a single source table), closing the §15 questions.
4. **Phase 1 spike** -> measurement report -> the G1 decision (web or Godot) is written as an ADR.
5. The verification of every later phase is the gate criterion in §11.1: headless tests (`pnpm test`), content validator (`pnpm content:build`), Playwright flows + screenshots in the browser preview, synthetic island performance run, real device checklist.
