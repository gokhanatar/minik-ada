# 59 — Feature Matrix and Feature Tree

> Scope: 1.0 | 1.1–1.2 | online (1.5+) | 2.0 — features of all releases are scored in a single table; the tree covers all releases, and every leaf carries a release tag.

## 1. Purpose and principles

- This file is the game's **single feature inventory**. Every feature has a permanent ID (`TM01`, `YR05` ...); `docs/52`, `docs/54`, `docs/55` and `docs/60` use the same IDs.
- Ordering is done not with subjective words such as "best" or "most important" but with the **explicit criteria** in §3.1.
- The rows of the plan's §10.3 table are split into sub-features here. The value of a combined row is the highest of its sub-rows (e.g. the plan's "Save system + command core" D5 K3 R4 = the highest values of TM01 and TM02). No score from the plan has been changed.
- A score determines order only **within the same dependency layer**. Dependency order (`docs/60`) overrides score: a low-scoring foundation (e.g. TM05) is built before a high-scoring leaf (e.g. YR04).
- Scope addition rule (plan §11.2): a new row can be added to the 1.0 column of this table only by removing a row.

## 2. Decisions

| Decision | Effect on this file |
|---|---|
| K0 | Every feature that needs a server is 1.5 or later; the 1.0 column contains only its interface and fake implementation (TM08). |
| K3 | There is no "player level" feature; there are EK07 (Liveliness Points (CP) / Island Level (AS)) and KR06 (Affinity). |
| K5, K11, K12 | The 1.0 store sells only non-consumable products (MG01, MG02). Pearls sales are CV09. |
| K6, K7, K8 | Creation features (YR) are built on pieces + a connection graph + a budget; there is no physics feature. |
| K13, K19 | The geometry kit (TM05) and the icon system (TM06) are separate features and are dependencies of every content-producing feature. |
| K14, K18 | Text-free playability (SN11), the parent gate (MG03) and Kid Mode (MG04) are mandatory in 1.0. |
| K15 | Timers, construction slots, speed-ups and notification features are **not** in the table. CV15 (notifications) stands only as a candidate for the online era. |
| K17 | i18n infrastructure (TM07) is 1.0; additional languages (MG07) are 1.1–1.2. |
| K20 | YR04 (free basic pieces) and YR10 (full palette) are the highest-scoring creation features; in no release may they be tied to money or level. |

## 3. Rules and flows

### 3.1 Scoring criteria

**Player value (D)**

| D | Criterion (at least one is met) |
|---|---|
| 5 | The core fantasy ("a tiny world of my own") cannot exist without it; or every player touches it in the first 60 minutes. |
| 4 | At least 3 of the 10 player types use it weekly; or it prevents data loss/loss of trust. |
| 3 | A main source of progression or expression for 1–2 player types. |
| 2 | Comfort or infrastructure; the player feels it indirectly. |
| 1 | Internal use only (development, operations). |

**Technical complexity (K)** — rough workload for one person + Claude Code

| K | Criterion |
|---|---|
| 1 | <= 3 days, one layer. |
| 2 | About 1 week, one layer. |
| 3 | 2–3 weeks, or touches two layers (core + render / core + ui). |
| 4 | 4–5 weeks, or touches three layers, or requires native code. |
| 5 | >= 6 weeks, or requires a new tool/algorithm family. |

**Risk (R)**

| R | Criterion |
|---|---|
| 1 | Known pattern; automated tests cover it fully. |
| 2 | Minor device/feel uncertainty; failure only lowers quality. |
| 3 | Validation depends on real devices, the store sandbox or human testing. |
| 4 | Failure means data loss, store rejection or redesigning a system. |
| 5 | An unproven core assumption of the product, or a child safety/moderation surface. |

**Priority score:** `P = 2 x D - K - R` (range -8 ... +8).

### 3.2 Implementation order rule

1. The one with the lower dependency layer in `docs/60` §3.3 goes first.
2. Within the same layer, the one with the higher P goes first.
3. If P is equal, the one with the higher R goes first (kill risk early; this is why gates G1, G5, G6 and G8 come early).
4. For a feature with R = 5, regardless of P, no content is grown on top of it until its own gate is passed (YR01, KR02).
5. A 1.0 feature with P < 0 is built only if it is a mandatory dependency or is named in the plan's 1.0 row; otherwise it slips to the next release.

### 3.3 Priority matrix

Columns: D, K, R, P = score, Release (1.0 rows are the MVP; the rest are post-MVP), Dependencies (feature IDs).

**Foundation (TM)**

| ID | Feature | D | K | R | P | Release | Dependencies |
|---|---|---|---|---|---|---|---|
| TM01 | Command core, immutable state, event bus, integer coordinates | 5 | 3 | 3 | 4 | 1.0 | - |
| TM02 | Save system (atomic writes, snapshots, journal, migration chain, quarantine) | 5 | 3 | 4 | 3 | 1.0 | TM01, TM03, TM04 |
| TM03 | Content schemas, content compiler and validator | 4 | 3 | 2 | 3 | 1.0 | - |
| TM04 | Platform interfaces and web fakes | 2 | 2 | 2 | 0 | 1.0 | - |
| TM05 | Geometry kit and Geo Studio | 5 | 5 | 4 | 1 | 1.0 | TM03 |
| TM06 | Icon system (icon generator, thumbnails, quality gates, icon dictionary) | 5 | 3 | 3 | 4 | 1.0 | TM05 |
| TM07 | i18n infrastructure, Turkish pack, pseudo-locales | 3 | 3 | 2 | 1 | 1.0 | TM03 |
| TM08 | Service interfaces, Local/Null implementations, fake-server contract tests | 2 (5 in 1.5) | 2 | 1 | 1 (7 in 1.5) | 1.0 | TM01 |
| TM09 | Feature flags (compile-time + `flags.json`) | 2 | 1 | 1 | 2 | 1.0 | TM01 |
| TM10 | Debug menu, QA bots, synthetic island generator | 1 | 3 | 1 | -2 | 1.0 | TM01, TM12 |
| TM11 | Local analytics buffer, diagnostics log, support code | 2 | 2 | 1 | 1 | 1.0 | TM01, TM04 |
| TM12 | Chunk rendering, instancing, LOD, quality profiles | 4 | 4 | 4 | 0 | 1.0 | TM04, TM05 |
| TM13 | Lifecycle, graphics context recovery, startup capability check | 2 | 2 | 3 | -1 | 1.0 | TM04, TM12 |

TM10 and TM13 have negative scores but are mandatory dependencies under rule 5 (gates G2 and G4 rely on the QA bots; gate G1 relies on context recovery).

**Presentation (SN)**

| ID | Feature | D | K | R | P | Release | Dependencies |
|---|---|---|---|---|---|---|---|
| SN01 | Camera (narrow FOV, bounds, smoothing, fading) | 5 | 3 | 3 | 4 | 1.0 | TM12 |
| SN02 | Gesture state machine and touch controls | 5 | 3 | 3 | 4 | 1.0 | SN01, TM04 |
| SN03 | HUD and information architecture (4 bottom buttons, progressive unlocking, safe area) | 5 | 3 | 2 | 5 | 1.0 | TM06, TM07 |
| SN04 | Photo mode | 4 | 2 | 1 | 5 | 1.0 | SN01 (time/light selection is added when SN08 lands) |
| SN05 | Share card and system share sheet | 4 | 2 | 1 | 5 | 1.0 | SN04, TM04 (connected to the parent gate MG03 in Phase 10) |
| SN06 | Audio system (7 buses, layered music, material sounds) | 4 | 3 | 2 | 3 | 1.0 | TM03, TM04 |
| SN07 | VFX and liveliness details | 3 | 2 | 2 | 2 | 1.0 | TM12 |
| SN08 | Day/night cycle (40 min, 4 phases) | 3 | 2 | 2 | 2 | 1.0 | TM12 |
| SN09 | Sky Dial | 3 | 1 | 1 | 4 | 1.0 | SN08, BN01 |
| SN10 | Accessibility foundation | 3 | 2 | 2 | 2 | 1.0 | SN03 |
| SN11 | Text-free playability (illustrated requests, quantity display, voice guidance, `empty` build) | 5 | 3 | 4 | 3 | 1.0 | TM06, SN03, SN06 |
| SN12 | First-60-minutes tutorial flow | 5 | 3 | 3 | 4 | 1.0 | YL01, YR03, KR03, BN02, SN11 |
| SN13 | Orbit clip (6–10 s video) | 3 | 4 | 4 | -2 | 1.1 | SN04, TM04 |

**Island (AD)**

| ID | Feature | D | K | R | P | Release | Dependencies |
|---|---|---|---|---|---|---|---|
| AD01 | Island and parcel model, terrain rendering | 5 | 3 | 2 | 5 | 1.0 | TM01, TM12 |
| AD02 | Parcel expansion (36 parcels; parcel cap 1.0 = 22, 1.1 = 26, 1.2 = 30, 1.3 = 33, 1.4 = 36), exploration markers, milestone projects | 4 | 2 | 2 | 4 | 1.0 | AD01, EK01, EK07 |
| AD03 | Terrain painting | 3 | 2 | 2 | 2 | 1.0 | AD01 |
| AD04 | Terrain height, water, automatic edge patterns | 3 | 4 | 3 | -1 | 1.0 | AD03, KR07, YL01 |
| AD05 | Zone tagging and naming | 2 | 2 | 1 | 1 | 1.0 | AD01, SN06 |
| AD06 | Themes (2 themes, per parcel) | 3 | 2 | 2 | 2 | 1.0 | AD01, TM03 |
| AD07 | Weather presets (rain, puddles) | 2 | 2 | 2 | 0 | 1.0 | SN08 |

**Placement (YL)**

| ID | Feature | D | K | R | P | Release | Dependencies |
|---|---|---|---|---|---|---|---|
| YL01 | Placement validator, ghost, collision matrix, one-tap fixes | 5 | 4 | 3 | 3 | 1.0 | TM01, AD01, SN02 |
| YL02 | Snap and grid hybrid | 5 | 3 | 3 | 4 | 1.0 | YL01 |
| YL03 | Build mode: catalog, inventory, contextual ring | 5 | 3 | 2 | 5 | 1.0 | YL01, SN03 |
| YL04 | Undo / redo | 5 | 2 | 2 | 6 | 1.0 | TM01 |
| YL05 | Recycle Bin, store/delete distinction, destructive-action confirmations | 4 | 2 | 1 | 5 | 1.0 | YL04, TM02 |
| YL06 | Draw-and-drag placement, automatic corner joins | 4 | 3 | 2 | 3 | 1.0 | YL02 |
| YL07 | Multi-select, grouping, align/distribute | 3 | 3 | 2 | 1 | 1.0 | YL03 |
| YL08 | Detail Points budget and indicator | 3 | 2 | 2 | 2 | 1.0 | YL01, TM12 |
| YL09 | Daily island backup, named instant backup | 4 | 1 | 2 | 5 | 1.0 | TM02 |

**Creation (YR)**

| ID | Feature | D | K | R | P | Release | Dependencies |
|---|---|---|---|---|---|---|---|
| YR01 | Creation Editor core (isolated scene, piece catalog, socket snap) | 5 | 5 | 5 | 0 | 1.0 | YL01, YL02, YL04 |
| YR02 | Support graph and unsupported-piece flow | 5 | 3 | 4 | 3 | 1.0 | YR01 |
| YR03 | Three tiers: Easy / Free / Master Build | 5 | 3 | 4 | 3 | 1.0 | YR01, YR02 |
| YR04 | Free basic pieces (60 building pieces) | 5 | 2 | 2 | 6 | 1.0 | TM05, YR01 |
| YR05 | Baking and bake cache | 4 | 4 | 4 | 0 | 1.0 | YR01, TM12 |
| YR06 | Naming, emblem, local filter, word picker | 4 | 2 | 3 | 3 | 1.0 | YR01, TM06 |
| YR07 | Save / rebuild blueprints (200 local slots) | 4 | 3 | 3 | 2 | 1.0 | YR05, TM02 |
| YR08 | Offline blueprint code (text, QR, file) | 3 | 2 | 2 | 2 | 1.0 | YR07 |
| YR09 | Shape handles | 4 | 4 | 3 | 1 | 1.0 | TM05, YR01 |
| YR10 | Color, patterns, palette saving, eyedropper | 5 | 2 | 2 | 6 | 1.0 | YR01 |
| YR11 | Drawing Board | 4 | 3 | 2 | 3 | 1.0 | YR10 |
| YR12 | Animate | 4 | 3 | 3 | 2 | 1.0 | YR05 |
| YR13 | Free Workshop | 4 | 2 | 2 | 4 | 1.0 | YR01 (the material step when moving to the island is connected when EK01 lands) |
| YR14 | Nested modules | 3 | 4 | 4 | -2 | 1.0 | YR05, YR07 |
| YR15 | Open and modify | 3 | 3 | 3 | 0 | 1.0 | YR01, TM05 |
| YR16 | Inspiration cards and Inspiration board | 3 | 2 | 1 | 3 | 1.0 | YR01 (pinning to the Notebook is connected when IL03 lands) |
| YR17 | Creation Health indicator | 3 | 2 | 2 | 2 | 1.0 | YR02 |
| YR18 | Master Build tools (symmetry, array, guides, floor cross-section, nudge arrows) | 3 | 4 | 3 | -1 | 1.0 | YR03 (unlock condition connected with EK05 in Phase 7) |
| YR19 | Living Creation (assigning interaction points to a creation, NPC use) | 4 | 3 | 3 | 2 | 1.1 | YR05, CN01 |
| YR20 | Melody Box | 3 | 3 | 2 | 1 | 1.1 | SN06, YR12 |
| YR21 | Stage mode | 3 | 4 | 3 | -1 | 1.2 | SN04, KR04, CN01 |
| YR22 | Rule blocks | 3 | 4 | 4 | -2 | 1.2 | YR12 |
| YR23 | Pattern generator | 2 | 3 | 2 | -1 | 1.2 | YR10 |
| YR24 | 300-piece budget | 3 | 3 | 4 | -1 | 1.2 | YR05, TM12 |
| YR25 | Master Works | 4 | 4 | 3 | 1 | 2.0 | YR24, YR14 |

Although YR14 has a negative score, it is named in the plan's 1.0 row; it is the first candidate in the cut order in `docs/52` §3.5.

**Character (KR)**

| ID | Feature | D | K | R | P | Release | Dependencies |
|---|---|---|---|---|---|---|---|
| KR01 | Slot system, single-mesh merging | 5 | 4 | 3 | 3 | 1.0 | TM03, TM05 |
| KR02 | Full fit system (body proxy, layer shells, frames, fit test) | 5 | 5 | 5 | 0 | 1.0 | TM05, KR01 |
| KR03 | Wardrobe, outfit slots, color channels | 5 | 2 | 2 | 6 | 1.0 | KR01, SN03 |
| KR04 | Procedural animation, poses, emotes | 4 | 4 | 4 | 0 | 1.0 | KR02 |
| KR05 | Life system and Inspiration | 4 | 3 | 2 | 3 | 1.0 | KR04, KR07 (the Inspiration counter is connected to the wallet with EK01) |
| KR06 | Affinities (10) and personality | 3 | 2 | 1 | 3 | 1.0 | KR05 |
| KR07 | Tap-to-move and pathfinding | 4 | 3 | 2 | 3 | 1.0 | AD01 |

**Buildings (BN)**

| ID | Feature | D | K | R | P | Release | Dependencies |
|---|---|---|---|---|---|---|---|
| BN01 | Building system (16 buildings, functions, interaction points, door access) | 4 | 3 | 2 | 3 | 1.0 | YL01, TM03 |
| BN02 | Upgrades L1–5, silhouette preview, unboxing | 4 | 3 | 2 | 3 | 1.0 | BN01, EK01 |
| BN03 | Specialization (L4) | 3 | 2 | 2 | 2 | 1.0 | BN02 |
| BN04 | Exterior skins | 2 | 2 | 1 | 1 | 1.0 | BN01 |
| BN05 | The remaining 8 buildings | 3 | 3 | 2 | 1 | 1.1–1.2 | BN01 |
| BN06 | L6–7 | 2 | 3 | 2 | -1 | 1.1 | BN02 |
| BN07 | House interior | 4 | 4 | 3 | 1 | 1.2 | BN01, SN01, YL01 |

**Economy and progression (EK)**

| ID | Feature | D | K | R | P | Release | Dependencies |
|---|---|---|---|---|---|---|---|
| EK01 | Currencies, materials, wallet module | 4 | 3 | 3 | 2 | 1.0 | TM01, TM03 |
| EK02 | Resource gathering (tap to gather, regeneration through play) | 4 | 2 | 2 | 4 | 1.0 | EK01, AD01, KR07 |
| EK03 | Crafting (40 recipes, instant) | 4 | 2 | 2 | 4 | 1.0 | EK01, BN01 |
| EK04 | Storehouse capacity | 2 | 1 | 1 | 2 | 1.0 | EK01, BN01 |
| EK05 | Research tree | 4 | 3 | 2 | 3 | 1.0 | EK01, KR05, BN01 |
| EK06 | Market | 3 | 2 | 2 | 2 | 1.0 | EK01, BN01, CN01 |
| EK07 | Liveliness Points and Island Level (AS 1–25; two-zone threshold, novelty multiplier after AS 20; cap of 28/32/36/40 in 1.1–1.4) | 5 | 2 | 3 | 5 | 1.0 | EK01, BN02 |
| EK08 | Economy simulator | 2 | 3 | 2 | -1 | 1.0 | TM03, EK01 |

EK08 has a negative score but is the G7 gate itself; it is mandatory.

**Living things (CN)**

| ID | Feature | D | K | R | P | Release | Dependencies |
|---|---|---|---|---|---|---|---|
| CN01 | NPC core (schedule line, 8 types, 8 on screen) | 3 | 3 | 2 | 1 | 1.0 | KR01, KR07 |
| CN02 | NPC requests | 3 | 2 | 2 | 2 | 1.0 | CN01, IL01 |
| CN03 | Resident stories and story frame | 3 | 2 | 1 | 3 | 1.0 | CN02 |
| CN04 | Pets (3) | 3 | 2 | 1 | 3 | 1.0 | CN01 |
| CN05 | Additional animals and fantasy creatures | 3 | 2 | 1 | 3 | 1.1+ | CN04, KR02 |

**Content systems (IL)**

| ID | Feature | D | K | R | P | Release | Dependencies |
|---|---|---|---|---|---|---|---|
| IL01 | Quest system (condition language, single bubble, 60 quests) | 4 | 3 | 2 | 3 | 1.0 | TM01, TM03 |
| IL02 | 3 daily suggestions | 2 | 1 | 1 | 2 | 1.0 | IL01 |
| IL03 | Island Notebook (collections) | 4 | 2 | 1 | 5 | 1.0 | TM03, EK07 |
| IL04 | Achievements | 2 | 1 | 1 | 2 | 1.0 | IL01 |
| IL05 | Discoveries (night/weather-dependent, exploration markers) | 3 | 2 | 2 | 2 | 1.0 | SN08, IL03 |
| IL06 | Event framework and 1 embedded seasonal event | 3 | 3 | 2 | 1 | 1.0 | IL01, TM03 |
| IL07 | Weekly creative theme (local) | 3 | 1 | 1 | 4 | 1.0 | IL06, SN04 |
| IL08 | Mini-games (fishing, rhythm) | 3 | 3 | 2 | 1 | 1.0 | BN01, KR05 |
| IL09 | Sample islands and local visit mode | 3 | 2 | 1 | 3 | 1.0 | TM12, MG05 |
| IL10 | Island Diary | 4 | 2 | 1 | 5 | 1.1 | SN04, TM02 |
| IL11 | Discovery Balloon | 3 | 3 | 2 | 1 | 1.1 | BN05, EK02 |
| IL12 | Festival Pass (non-consumable, no expiry) | 3 | 3 | 2 | 1 | 1.1–1.2 | IL06, MG01 |
| IL13 | Memento Shop | 3 | 2 | 1 | 3 | 1.2 | IL06 |
| IL14 | New season packs | 3 | 2 | 1 | 3 | 1.1–1.2 | IL06 |

**Store, safety, backup (MG)**

| ID | Feature | D | K | R | P | Release | Dependencies |
|---|---|---|---|---|---|---|---|
| MG01 | `Iap` plugin (StoreKit 2, Play Billing), entitlement cache, restore | 4 | 2 | 3 | 3 | 1.0 | TM04 |
| MG02 | Shop screen, non-consumable packs, Founder's Pack | 3 | 2 | 2 | 2 | 1.0 | MG01, MG03, EK01 |
| MG03 | Parent gate and parent area | 4 | 2 | 4 | 2 | 1.0 | SN03 |
| MG04 | Kid Mode (default protection, word picker, spending limit) | 4 | 2 | 3 | 3 | 1.0 | MG03, YR06 |
| MG05 | Export/import (`.minik`) and operating system backup | 4 | 2 | 2 | 4 | 1.0 | TM02 |
| MG06 | "Verilerimi sil" ("Delete my data") and privacy screen | 2 | 1 | 2 | 1 | 1.0 | TM02, MG03 |
| MG07 | Additional languages (language packs) | 3 | 2 | 2 | 2 | 1.1–1.2 | TM07 |
| MG08 | Multiple local profiles (siblings on the same device) | 3 | 3 | 3 | 0 | 1.1 | TM02, MG03 |

**Online (CV)**

| ID | Feature | D | K | R | P | Release | Dependencies |
|---|---|---|---|---|---|---|---|
| CV01 | Account linking (parent account) | 4 | 4 | 4 | 0 | 1.5 | TM08, MG03 |
| CV02 | Cloud save and conflict screen | 4 | 4 | 4 | 0 | 1.5 | CV01, TM02 |
| CV03 | Friends (side-by-side QR, parent code) | 4 | 3 | 4 | 1 | 1.5 | CV01 |
| CV04 | Online read-only visits | 4 | 4 | 4 | 0 | 1.5 | CV02, CV03, IL09 |
| CV05 | Reactions (8 stickers) | 3 | 2 | 3 | 1 | 1.5 | CV04 |
| CV06 | CDN content delivery | 3 | 3 | 3 | 0 | 1.5 | TM03, TM08 |
| CV07 | Remote config and kill switch | 2 | 2 | 2 | 0 | 1.5 | TM09 |
| CV08 | Product analytics (parent-consented, first-party) | 2 | 3 | 4 | -3 | 1.5 | TM11, CV01 |
| CV09 | Pearls sales (consumable, server-verified) | 3 | 3 | 4 | -1 | 1.5 | CV01, MG01 |
| CV10 | Moderation pipeline (server filter, review queue, reports) | 2 | 4 | 5 | -5 | 1.5 | CV01 |
| CV11 | Deep links | 2 | 2 | 2 | 0 | 1.5 | CV04 |
| CV12 | Weekly challenge (with submissions) | 4 | 3 | 4 | 1 | 1.6 | CV04, CV10, IL07 |
| CV13 | Public discovery shelves | 3 | 4 | 5 | -3 | 1.6 | CV12, CV10 |
| CV14 | Island Club | 3 | 3 | 3 | 0 | 1.6 | CV09, CV02 |
| CV15 | Notifications (optional, at most 1 per day) | 1 | 2 | 3 | -3 | 1.5+ (candidate) | CV01, MG03 |
| CV16 | Parent dashboard (time, spending, social summary) | 3 | 3 | 3 | 0 | 1.5 | CV01, MG03 |

CV10 is the lowest-scoring feature but is a prerequisite for CV03, CV04, CV12 and CV13: it shows the true cost of the online layer (`docs/54` §3.4 decision gate).

**Future (GL)**

| ID | Feature | D | K | R | P | Release | Dependencies |
|---|---|---|---|---|---|---|---|
| GL01 | Second island, biomes, world map | 3 | 4 | 3 | -1 | 2.0 | GL02 |
| GL02 | 96x96 island and chunk streaming (10,000+ objects) | 3 | 4 | 4 | -2 | 2.0 | TM12 |
| GL03 | Blueprint marketplace (Coins only) | 3 | 3 | 4 | -1 | 2.0 | CV10, YR07 |
| GL04 | Co-building (shared parcel, friends only) | 3 | 5 | 5 | -4 | 2.0 | CV02, CV03 |
| GL05 | Creator packs (community designers) | 3 | 3 | 4 | -1 | Long term | CV10, GL03 |
| GL06 | Season archive | 3 | 2 | 1 | 3 | Long term | IL13 |
| GL07 | Tablet/desktop version | 2 | 3 | 2 | -1 | Long term | TM04 |
| GL08 | Theme tools (mod-like) | 3 | 4 | 4 | -2 | Long term | AD06, TM05 |
| GL09 | Gift sending | 2 | 3 | 5 | -4 | Long term (candidate) | CV03, CV09 |

### 3.4 Implementation order derived from scores (1.0)

Layers are taken from `docs/60` §3.3. Within each layer, features are listed in descending P order.

| Layer | Phase | Order |
|---|---|---|
| 0 | 1–2 | TM01, TM03, TM04 |
| 1 | 2 | TM02, TM09, TM05, TM07, TM08, TM11 |
| 2 | 2–3 | TM06, TM12, TM13, TM10 |
| 3 | 3 | AD01, SN03, SN01, SN02, KR07 |
| 4 | 4 | YL04, YL03, YL05, YL09, YL02, YL01, YL06, YL08, YL07 |
| 5 | 5 | YR04, YR10, YR13, YR02, YR03, YR06, YR11, YR16, YR17, YR09, YR01, YR05 |
| 6 | 5 | YR07, YR12, YR15, YR18, YR14 |
| 7 | 6 | KR03, KR01, KR02, KR04, KR05, KR06 |
| 8 | 7 | EK07, EK02, EK03, BN01, BN02, EK05, EK01, EK04, BN03, BN04, EK08 |
| 9 | 8 | SN04, SN05, SN12, SN11, SN06, CN01, SN07 |
| 10 | 9 | IL03, IL07, AD02, IL01, CN03, CN04, AD03, AD06, SN09, SN08, CN02, IL02, IL04, IL05, IL06, IL08, EK06, AD05, AD07, AD04 |
| 11 | 10 | MG05, MG01, IL09, MG04, MG03, MG02, YR08, MG06 |
| 12 | 11 | SN10 (remaining accessibility work) |

Note: TM08's interfaces are written in layer 1; the fake-server contract tests are completed in layer 11 (Phase 10). In layer 5, YR01 and YR05 have the lowest scores but are in practice the first to be written because the others depend on them; the order is read with the "dependencies first" rule. In layer 8, EK01 is a dependency of the others.

### 3.5 Feature tree (full depth)

Format: indentation = hierarchy; square brackets = feature ID and release. Leaves without an ID are sub-tasks of their parent feature.

```
GAME
- 1 Player
  - 1.1 Character
    - 1.1.1 Body: 2.5 heads tall, shared skeleton, body proxy [KR02, 1.0]
    - 1.1.2 Slots [KR01, 1.0]
      - face: hair, beard/moustache, eyebrows, eyes, face detail, skin
      - clothing: top, jacket, bottom, shoes
      - accessories: hat, glasses, earrings, necklace, bracelet/watch, bag, mask, back, effect
    - 1.1.3 Full fit [KR02, 1.0]
      - layer shells (skin 0, inner +1, top/bottom +2, jacket +4, accessory +6)
      - attachment frames (top of head, forehead, nose bridge, ear, neck, shoulder, back, waist, wrist, hand, foot)
      - coverage rules (covers / requires, hair clipping, earring hiding)
      - weight transfer
      - fit test (pairwise combinations x 20 poses), contact sheet
    - 1.1.4 Color and print: 1–3 color channels, Drawing Board print [KR03, YR11, 1.0]
    - 1.1.5 Wardrobe and outfit slots, quick change [KR03, 1.0]
    - 1.1.6 Animation: walk, idle, poses, emotes, activity clips [KR04, 1.0]
  - 1.2 Affinities (10 tracks, levels 1–10, top 3 badges) [KR06, 1.0]
    - personality: idle behavior, dialogue tone
  - 1.3 Life
    - tap-to-move, pathfinding [KR07, 1.0]
    - activity points (read, sit, eat, sport, play music, garden, craft, sleep) [KR05, 1.0]
    - Inspiration (cap 100 -> 300) [KR05, 1.0]
  - 1.4 Animals
    - 3 animals, friendship path, following, cosmetics [CN04, 1.0]
    - additional animals, fantasy creatures [CN05, 1.1+]
  - 1.5 Profile and settings
    - local profile (playerId, deviceId) [TM02, 1.0]
    - multiple local profiles [MG08, 1.1]
    - account linking [CV01, 1.5]
    - settings: sound, haptics, accessibility, handedness, show labels [SN10, 1.0]
- 2 Island
  - 2.1 Parcels
    - 8x8 parcels, 4 at start, cap 36 (22 in 1.0, 26 in 1.1, 30 in 1.2, 33 in 1.3, 36 in 1.4) [AD01, AD02, 1.0]
    - free choice of neighbor, fog curtain
    - exploration markers, milestone projects [AD02, 1.0]
    - 96x96 and additional islands [GL02, GL01, 2.0]
  - 2.2 Terrain
    - ground paint (grass, sand, stone, path, snow) [AD03, 1.0]
    - height {-1, 0, 1, 2, 3}, ramps, automatic edges [AD04, 1.0]
    - water, shore transitions [AD04, 1.0]
    - zone/plant brush [1.0, docs/57 item 11]
  - 2.3 Buildings
    - 16 buildings [BN01, 1.0]; the remaining 8 buildings [BN05, 1.1–1.2]
    - upgrades L1–5 [BN02, 1.0]; L6–7 [BN06, 1.1]
    - specialization L4 [BN03, 1.0]
    - exterior skins [BN04, 1.0]
    - interior (House) [BN07, 1.2]
    - door orientation and access validation [BN01, 1.0]
  - 2.4 Decor
    - catalog (180 decorations), recipe + material model [YL03, EK03, 1.0]
    - path/fence/wall draw-and-drag, automatic corners [YL06, 1.0]
    - light-emitting objects and night budget [YL08, 1.0]
  - 2.5 Zones: tag, name, music/ambience layer [AD05, 1.0]
  - 2.6 Themes: 2 themes, per parcel [AD06, 1.0]; additional themes [1.1+]; theme tools [GL08]
  - 2.7 Time and weather
    - day/night 40 min, 4 phases [SN08, 1.0]
    - Sky Dial [SN09, 1.0]
    - weather presets [AD07, 1.0]
    - season look selection [1.2, docs/57 item 24]
  - 2.8 Placement
    - validator (10 states), collision matrix, fixes [YL01, 1.0]
    - snap priority: socket, surface, guide, grid, free [YL02, 1.0]
    - contextual ring: rotate, duplicate, height, scale, color, store, delete [YL03, 1.0]
    - multi-select, group, align/distribute [YL07, 1.0]
    - Detail Points [YL08, 1.0]
- 3 Creation
  - 3.1 Pieces
    - basic pieces, free (60) [YR04, 1.0]
    - special piece families (research, specialization, packs) [EK05, BN03, MG02, 1.0]
    - self-supporting pieces (balloon, cloud, rope, magnet stone) [YR02, 1.0]
  - 3.2 Assembly
    - socket types and magnet (12 px) [YR01, 1.0]
    - surface contact (>= 10%) [YR02, 1.0]
    - support graph, unsupported-piece ghost, one-tap fix [YR02, 1.0]
  - 3.3 Tiers [YR03, 1.0]
    - Easy Build (6 buttons, magnet only)
    - Free Build (position, rotation, scale, color, duplicate, mirror, group, handles)
    - Master Build (nudge arrows, symmetry, array, guides, floor cross-section, palette management) [YR18, 1.0]
  - 3.4 Shape and appearance
    - shape handles [YR09, 1.0]
    - color channels, parametric patterns, palette, eyedropper [YR10, 1.0]
    - Drawing Board [YR11, 1.0]
    - pattern generator [YR23, 1.2]
  - 3.5 Behavior
    - Animate (at most 8 moving pieces) [YR12, 1.0]
    - Living Creation [YR19, 1.1]
    - Melody Box [YR20, 1.1]
    - Rule blocks [YR22, 1.2]
  - 3.6 Budget and health
    - piece budget 40 -> 80 -> 150 [YR01, 1.0]; 300 [YR24, 1.2]
    - bounding box 8x8x12 [YR01, 1.0]; 16x16x20 [YR25, 2.0]
    - Creation Health [YR17, 1.0]
  - 3.7 Finishing
    - baking, LOD1, shadow proxy, cache [YR05, 1.0]
    - naming, emblem, nameplate [YR06, 1.0]
  - 3.8 Blueprints
    - save / rebuild, 200 slots [YR07, 1.0]
    - blueprint code, QR, file [YR08, 1.0]
    - backward compatibility: remap, legacy mesh [YR07, 1.0]
    - publishing [CV12, 1.6]; marketplace [GL03, 2.0]
  - 3.9 Supporting features
    - Free Workshop [YR13, 1.0]
    - nested modules [YR14, 1.0]
    - open and modify [YR15, 1.0]
    - Inspiration cards, Inspiration board [YR16, 1.0]
    - Stage mode [YR21, 1.2]
    - Master Works [YR25, 2.0]
  - 3.10 Safety net
    - undo / redo (100 / 200 steps) [YL04, 1.0]
    - Recycle Bin [YL05, 1.0]
    - automatic draft save [TM02, 1.0]
- 4 Progression
  - 4.1 Liveliness Points and Island Level [EK07, 1.0]
  - 4.2 Research tree [EK05, 1.0]
  - 4.3 Quests [IL01, 1.0]
    - tutorial, story, building, collection, exploration, crafting, creative, seasonal
    - 3 daily suggestions [IL02, 1.0]
    - social quests [1.5]
  - 4.4 Island Notebook [IL03, 1.0]
    - pages: furniture, decor, clothing, hair, animals, buildings, materials, themes, music, discoveries, achievements, creations
  - 4.5 Achievements [IL04, 1.0]
  - 4.6 Discoveries [IL05, 1.0]
  - 4.7 Island Diary [IL10, 1.1]
  - 4.8 Master Works [YR25, 2.0]
- 5 Economy
  - 5.1 Currencies: Coins, Inspiration, Pearls (earned only in 1.0), event token [EK01, 1.0]
  - 5.2 Materials: 6 raw, 4 refined; Storehouse cap [EK01, EK04, 1.0]
  - 5.3 Gathering [EK02, 1.0]; Discovery Balloon [IL11, 1.1]
  - 5.4 Crafting [EK03, 1.0]
  - 5.5 Market [EK06, 1.0]
  - 5.6 Shop
    - non-consumable packs, Founder's Pack [MG02, 1.0]
    - Festival Pass [IL12, 1.1–1.2]
    - Pearls sales [CV09, 1.5]
    - Island Club [CV14, 1.6]
  - 5.7 Entitlements: read from the store, local cache, restore [MG01, 1.0]
  - 5.8 Simulator [EK08, 1.0]
- 6 Living things
  - 6.1 NPCs [CN01, 1.0]
    - schedule line, target point, 4 Hz tick, 8 on screen
    - types (1.0: 8 types)
  - 6.2 Requests [CN02, 1.0]
  - 6.3 Resident stories [CN03, 1.0]
  - 6.4 Ambient life: flocks of birds, leaves, water [SN07, 1.0]
- 7 Social
  - 7.1 External sharing: photo, card, blueprint code [SN05, YR08, 1.0]
  - 7.2 Sample islands and local visit mode [IL09, 1.0]
  - 7.3 Friends [CV03, 1.5]
  - 7.4 Online visits [CV04, 1.5]
  - 7.5 Reactions [CV05, 1.5]
  - 7.6 Challenges [IL07 local, 1.0; CV12 with submissions, 1.6]
  - 7.7 Discovery shelves [CV13, 1.6]
  - 7.8 Moderation: local filter [YR06, 1.0]; server pipeline [CV10, 1.5]
  - 7.9 Safety: parent gate [MG03], Kid Mode [MG04], data deletion [MG06] (1.0); parent dashboard [CV16, 1.5]
  - 7.10 Co-building [GL04, 2.0]
- 8 Presentation
  - 8.1 Camera [SN01, 1.0]
  - 8.2 Input [SN02, 1.0]
  - 8.3 UI: HUD, Build, Me, Notebook, World [SN03, 1.0]
  - 8.4 Text-free playability [SN11, 1.0]
  - 8.5 Photo mode [SN04, 1.0]; orbit clip [SN13, 1.1]
  - 8.6 Share cards [SN05, 1.0]
  - 8.7 Audio [SN06, 1.0]
  - 8.8 VFX [SN07, 1.0]
  - 8.9 Accessibility [SN10, 1.0]
  - 8.10 Tutorial [SN12, 1.0]
- 9 Live operations
  - 9.1 Event packs (embedded) [IL06, 1.0]; season packs [IL14]; Memento Shop [IL13]
  - 9.2 Content delivery: in-app manifest [TM03, 1.0]; CDN [CV06, 1.5]
  - 9.3 Flags: local [TM09, 1.0]; remote [CV07, 1.5]
  - 9.4 Analytics: local buffer [TM11, 1.0]; product analytics [CV08, 1.5]
  - 9.5 Notifications [CV15, candidate]
- 10 Foundation
  - 10.1 Command core [TM01]
  - 10.2 Save and migration [TM02]; backups [YL09, MG05]
  - 10.3 Sync: interface + contract test [TM08, 1.0]; cloud [CV02, 1.5]
  - 10.4 Platform [TM04], lifecycle [TM13]
  - 10.5 Content pipeline [TM03], geometry kit [TM05], icon system [TM06]
  - 10.6 Localization [TM07]; additional languages [MG07]
  - 10.7 Rendering infrastructure [TM12]
  - 10.8 Debug and QA tools [TM10], simulator [EK08]
```

## 4. Data

The matrix is also kept outside the document as a machine-readable file (for the G0 contradiction scan and the `docs/60` graph validation). The schema is not within the scope of `docs/47`; this is a production-management file.

```json
{
  "id": "YR05",
  "name": "Baking and bake cache",
  "group": "YR",
  "value": 4,
  "complexity": 4,
  "risk": 4,
  "release": "1.0",
  "mandatory": true,
  "dependsOn": ["YR01", "TM12"],
  "docs": ["14", "37"],
  "gate": "G5"
}
```

Derived fields are not written to the file; they are computed by a script: `priority = 2*value - complexity - risk`. The `layer` field is the phase layer from `docs/60` §3.3; the script checks that no feature's layer is lower than the layers of its dependencies.

## 5. Failure cases

| Case | Cause | Prevention | Detection | Recovery |
|---|---|---|---|---|
| Dependency cycle | A backward dependency was written when adding a new row | Dependencies may only point to a lower layer | The graph script fails during topological sorting | The edge in the cycle is turned into an event/interface (`docs/60` §3.4) |
| Score drift | Different D/K/R for the same feature in two documents | This file is the single source; others refer to it by ID | G0 scan: field comparison with `docs/52` | This file is authoritative; the other is corrected |
| Orphan feature | In the tree but not in the matrix (or vice versa) | An ID is mandatory on every leaf | Script: ID set in the tree = ID set in the matrix | The missing row is added, or the leaf is attached to its parent feature |
| Release conflict | Feature is 1.0, its dependency is 1.1 | The dependency's release is checked when adding a row | Script: `release(dep) <= release(feature)` | The feature moves later, or the dependency moves earlier (ADR) |
| Scope creep | A row was added to 1.0 with none removed | Add-remove rule | 1.0 row count and total K are tracked (§8) | The cut order is applied (`docs/52` §3.5) |

## 6. Tests and acceptance criteria

- The D, K and R values of every row in the matrix can be justified by a criterion sentence in §3.1 (10 random rows are questioned in review).
- Graph script: no cycles, no orphans, no release conflicts.
- Each of the 25 rows in plan §10.3 maps to one or more rows in this table, and their values are not exceeded.
- Every feature in the 1.0 column appears in `docs/52` §3.2 with five fields; every feature outside 1.0 is assigned to a release in `docs/54` or `docs/55`.
- All 1.0 leaves in the tree match the 1.0 row of plan §10.2.

## 7. Dependencies

- `docs/00` §10.3, §10.4 (source table and root branches).
- `docs/52` (five-field description of the 1.0 rows), `docs/54`, `docs/55` (later releases).
- `docs/60` (layers and graph).
- `docs/56` (risk records for rows with R = 4–5).

## 8. New constants (proposed)

| Constant | Value | Note |
|---|---|---|
| Feature ID format | two-letter group + two digits (`YR05`) | For production management only; not to be confused with the content ID format (`alan.kategori.isim_nn`) |
| Group codes | TM, SN, AD, YL, YR, KR, BN, EK, CN, IL, MG, CV, GL | - |
| Priority formula | `P = 2D - K - R` | Same as plan §10.3 |
| 1.0 feature count | 97 | Baseline for the add-remove rule |
| 1.0 total complexity | Sum of K over 1.0 rows = 247 | Scope creep alarm: if the total exceeds 260, the cut order kicks in |
| Gate-mandatory R threshold | R = 5 | YR01, KR02: no content is grown until the gate is passed |
| The 16 buildings in 1.0 | House, Workshop, Storehouse, Master's Hut, Garden, Grove and Quarry, Animal Corner, Pier, Library, Laboratory, Observatory, Music Studio, Sports Field, Cafe, Market, Square | Closed in G0: the final list matches `docs/10`; 1.1: Tailor, Harbor, Museum, Art Studio; 1.2: Greenhouse, Photo Studio, Beach and Pool, Playground |
| MG08 (multiple local profiles) | 1.1 | Not in the plan; `docs/57` item 107 |
