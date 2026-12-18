# 01 — Executive Summary

> Scope: 1.0 (a fully offline launch) is the main subject. 1.1–1.4 (offline content updates), online (1.5+) and 2.0 appear only as summary lines; details live in the relevant documents.

## 1. Purpose and principles

This document is the one-page entry point to the 64-chapter production set. A reader should come away in 10 minutes knowing: what the game is, who it is for, why it is different, what is and is not in 1.0, how it makes money, how it is built, which gates it must pass, and what the biggest risks are.

Principles:

- This file does not **make** decisions; it **summarizes** them. Every line traces back to a K item or a section in `docs/00-master-plan.md`.
- Numbers come from the plan. A number that is not in the plan is not given here, which is why §8 is nearly empty.
- If the summary and a detail document conflict, the **master plan** wins, not the detail document. The conflict is added to the §5.2 table and closed at gate G0.

Core goal statement: **"Bana ait minik bir dünya."** ("A tiny world of my own.")

## 2. Decisions

The key decisions that define the product (full list: master plan §1).

| Decision | Summary | Product impact |
|---|---|---|
| K0 | 1.0 is fully offline; no server, accounts, cloud save or friends | Ships without an operations or moderation burden |
| K1 | TypeScript + Babylon.js + Svelte 5 + Capacitor; Godot 4 as fallback | Contingent on the Phase 1 spike gate |
| K2 | Portrait-locked on phones; portrait and landscape on tablets | One-handed play, bottom-sheet UI |
| K3 | A single progression axis: Island Level (AS 1–40); 10 Affinities. Lifetime progression (plan §3.2): a fast first session, AS 40 hard and prestigious (~2 years active, ~4–5 years casual); pacing slows through novelty, not waiting | No second XP bar |
| K4 | Coins (Sikke), Inspiration, Pearls, 10 materials, a temporary event token | Every currency has exactly one purpose |
| K5 | Free, no ads; permanent bundles at direct prices | No loot boxes, no FOMO, no pay-to-win |
| K6 | Modular parts + connection graph + budget; baking | Broad creativity at bounded technical cost |
| K7 | No real-time physics; support = reachability to the ground | Deterministic and serializable |
| K8 | Integer fixed-point coordinates | Eliminates the NaN, drift and save-corruption class of bugs |
| K9 | Command pattern | Undo, save, sync and analytics share one mechanism |
| K12 | No backend and no data-collecting SDK in 1.0; StoreKit 2 / Play Billing | Zero data collection |
| K13 | Fully procedural geometry and icons | Scales without artists |
| K14 | Target age 4+; everyone is protected as if they were a child | Parent trust |
| K15 | No timers at all | No waiting, no speed-ups, no selling time |
| K16 | Day/night is not tied to the real clock; 40-minute cycle + Sky Dial | No clock-based penalties |
| K17 | 1.0 is Turkish-only; the i18n infrastructure is complete | A new language = a language pack folder |
| K18 | The entire game is playable without reading text | Playable at ages 4–6 |
| K19 | Emoji, Unicode symbols, icon fonts and stock icons are banned | Icons are the game's primary language |
| K20 | Creativity first: basic parts are unlimited and free | Wins over any other decision it conflicts with |

## 3. Rules and flows

### 3.1 Product identity

| Field | Value |
|---|---|
| Working title / code name | Minik Ada ("Little Island") / `minik` |
| Genre | Creative island building, cozy life sim, collection |
| Platform | iOS (iPhone XR and later, iOS 16+), Android 10+ (4 GB RAM; reduced profile at 3 GB), tablets |
| Orientation | Portrait-locked on phones; portrait and landscape on tablets |
| Age | 4+ |
| Language (1.0) | Turkish |
| Price | Free to download, no ads |
| Connectivity | Not required in 1.0; only store purchases and restores use the network |
| Data | No data leaves the device |

### 3.2 The game in one paragraph

The player arrives on an empty island with a message in a bottle. They dress their character, build the buildings that come out of the box, and expand the island parcel by parcel in the direction they choose. They place ready-made decor and then do the thing that truly sets the game apart: they build their own objects from parts, give them a name or emblem, and put them on the island. The island responds: residents arrive and use the creations, Liveliness Points (CP) rise, and new parts, tools and areas unlock. Nothing waits, nothing breaks, nothing is missed.

### 3.3 Loops

| Loop | Duration | Steps | Document |
|---|---|---|---|
| Core | 30 s – 5 min | LIVE -> BUILD/CREATE -> COME ALIVE -> UNLOCK | `docs/06` |
| Meta | days – weeks | PROJECT -> SHARE -> DISCOVER -> new project idea | `docs/07` |
| Endgame | months and beyond | Master Works (2.0), conditional discoveries, season archive, Island Diary (1.1) | `docs/63` |

### 3.4 Differentiators

| Differentiator | Common practice in the genre | Minik Ada |
|---|---|---|
| Player creation | Ready-made catalog only | Your own objects built from parts; naming, Blueprints, share codes |
| Waiting | Construction and crafting timers, paid speed-ups | Zero timers (K15) |
| Reading | Written quests and tutorials | Fully playable start to finish in the text-free build (K18) |
| Revenue | Ads, loot boxes, time-limited passes | Directly priced, permanent, non-consumable products (K5) |
| Child safety | Accounts, chat, data collection | No accounts, no chat, no data (K12, K14) |
| Island shape | Fixed map | The player picks the parcels; no two islands are alike |
| Visual production | Art team | Procedural geometry kit; icons are renders of the actual models (K13, K19) |

### 3.5 Target audience summary

Three tiers live in the same game (details in `docs/04`): ages 4–7 (no reading, one finger, Easy Build), 8–14 (creative editor, collection), 15+ (deep editor, themed zones). The fourth stakeholder is the parent, who makes the purchase decision and holds the trust. Each of the ten player types has at least one source of progression (`docs/05`).

### 3.6 Release scope

| Release | Content summary | Condition |
|---|---|---|
| Vertical slice | 1 character (30 parts), 16x16 island + 2 parcels, 5 buildings, editor core, photo mode, first 30 minutes | Gate G8 |
| 1.0 | 22 parcels (a 48x48 = 36-parcel area allocated up front), 16 buildings, AS 1–25, full character slots, three-tier editor (150 parts), Free Workshop, Drawing Board, Animate, Blueprints + offline Blueprint codes, terrain painting + elevation, day/night, 8 NPC types, 3 animals, Island Notebook, quests, store (non-consumable bundles + Founder's Pack), photo mode + share card, bundled sample islands, 1 bundled seasonal event, child protection on by default (relaxed one setting at a time behind the parent gate), export/import backup | G12 (MVP DoD), G13 (soft launch) |
| 1.1–1.2 | Remaining 8 buildings, AS cap 28/32, 26/30 parcels, L6–7, 300 parts, house interiors, Island Diary, Museum, living artwork, Discovery Balloon, seasonal packs, Festival Pass, orbit clip, first additional languages | Store update |
| 1.3–1.4 | AS cap 36/40 (~year 1, ~month 18), 33/36 parcels, new collection books, second season cycle, new part families, "Ada Ustası" ("Island Master") title (AS 40) | Store update |
| 1.5 | Account linking, cloud save, friends, read-only visits, reactions, CDN content, Pearl sales | Separate decision gate: 1.0 metrics |
| 1.6 | Submission-based weekly challenge, discovery shelves, Island Club | Moderation operations |
| 2.0 | Second island and biomes, world map, Master Works, 96x96, Blueprint marketplace (Coins) | Chunk streaming + server-side validation |

**Deliberately absent** from 1.0: servers, accounts, cloud save, friend lists, live visits, chat, notifications, ads, consumable products (Pearl packs), subscriptions, product analytics upload, video clips.

### 3.7 Revenue model summary

| Item | 1.0 | Later |
|---|---|---|
| Directly priced permanent bundles (themed decor, outfit sets, building skins, animals, creative part packs, island themes) | Yes | Expands |
| Founder's Pack (one-time) | Yes | Yes |
| Festival Pass (never expires) | No | 1.1–1.2 |
| Pearl sales | No (Pearls are earned only) | 1.5 |
| Island Club | No | 1.6 |

What is sold is **variety**, not **power**. All core buildings, all editor tools, all parcels, the basic part families and 2 themes are free. Every purchase sits behind the parent gate; there is no store button on the main HUD. Details: `docs/25`.

### 3.8 Production summary

| Topic | Value |
|---|---|
| Team | 1 person (product owner) + Claude Code; no art team |
| Timeline (1.0) | About 8 months; 14 phases (0–13), each ending in a gate (G0–G13) that must be passed before moving on |
| Most critical gates | G1 (technology spike), G2 (style sign-off), G5 (editor playtest), G8 (vertical slice) |
| Fixed costs (1.0) | Apple Developer $99/year, Google Play $25, domain name; server and SDK costs are 0 |
| Working rule | Doc -> schema -> failing test -> implementation -> preview verification -> budget test -> ADR |
| Change rule | A locked decision changes only through an ADR; scope is added only by removing something else |

### 3.9 Success criteria

| Stage | Criterion | Source |
|---|---|---|
| G1 | >= 30 fps on the minimum device, < 450 MB, no memory growth over 20 minutes, startup <= 5 s | plan §11.1 |
| G5 | A 4–6-year-old builds something recognizable unaided within 10 minutes; an adult produces an object not in the catalog within 30 minutes; two players' creations for the same Inspiration card are clearly different | plan §4.11 |
| G8 | Unprompted second creation in >= 6 of 8 playtests; >= 4 of 5 children complete their first building, an outfit change and their first Easy Build creation in the text-free build; 0 errors in the soak test; 0 data loss | plan §10.1 |
| G12 | MVP DoD; crash-free sessions >= 99.5% | plan §16 |
| G13 | D1 >= 40%, D7 >= 15%, crash-free >= 99.5% | plan §11.1 |

### 3.10 Document map

| Group | Files |
|---|---|
| Vision and audience | 01–07 |
| Island, buildings, character | 08–13 |
| Creative editor and placement | 14–17 |
| Camera and input | 18–19 |
| Creatures and crafting | 20–22 |
| Economy and revenue | 23–25 |
| Content systems | 26–28 |
| Social, sharing, UGC | 29–33 |
| Presentation | 34–36 |
| Technical | 37–48 |
| Quality | 49–51 |
| Scope and roadmap | 52–55 |
| Risk and analysis | 56–60 |
| Player journey | 61–63 |
| Release | 64 |

## 4. Data

This document has no runtime data of its own. The following record is proposed as the single source of truth for product identity, the store asset pipeline and release notes (schema: `docs/47`, store pipeline: `docs/64`).

```json
{
  "productId": "app.minik.ada_01",
  "codeName": "minik",
  "displayNameKey": "app.store.title",
  "ageRating": "4+",
  "orientation": { "phone": "portrait", "tablet": ["portrait", "landscape"] },
  "locales": ["tr"],
  "network": { "requiredForPlay": false, "usedFor": ["iap", "iap_restore"] },
  "dataCollection": "none",
  "minDevice": { "ios": "16.0", "android": "10", "ramGbMin": 3 },
  "asCap": { "1.0": 25, "design": 40 },
  "flags": ["online_off", "notifications_off", "analytics_local_only"]
}
```

## 5. Failure cases

### 5.1 Biggest product-level risks

| Risk | Cause | Prevention | Detection | Recovery |
|---|---|---|---|---|
| iOS WebView memory ceiling | WKWebView process limit, GC | Strict budgets, pooling, baking | G1 measurement report | Fall back to Godot 4 (loss <= 2 weeks) |
| Most players find the editor hard | 3D placement is hard on touchscreens | Easy Build by default, 6 buttons, Inspiration cards | G5 playtest | Editor redesign before slice polish |
| Children do not understand the icons | Text-free UI | Icon quality gates, icon dictionary (`docs/35` §3.14) | Recognition test with ages 4–6 (>= 4 of 5 children) | Icon redesign |
| Procedural art looks cold | Geometry generated from code | Style validator, bevels, asymmetry | G2 product-owner sign-off | Outside help for animation only |
| Device loss = island loss | No server | OS backup, `.minik` export, gentle backup prompt | Support requests | Import |
| Content consumed in a single session | No timers | Effort- and threshold-based pacing, economy simulator | Simulator "unlock interval" report | Tune thresholds and costs (store update) |
| Ad-free revenue falls short | Small audience, low ARPDAU | Founder's Pack, bundle variety | Soft launch | Bring Island Club forward; never sell power |
| Scope creep | 64 chapters, one person | Gates, add-one-remove-one rule | Weekly risk list | Defer to the release map |
| No remote fixes | No remote config in 1.0 | Beta and simulator | Store dashboards | Expedited store review |

Full table: `docs/56`.

### 5.2 Conflicts and gaps found in the master plan (closed at G0)

| # | Location | Conflict / gap | G0 decision |
|---|---|---|---|
| 1 | §3.2 time curve "3 days: friend code/visit" and §3.16 "G5 friend visit, reactions" vs. K0 | No friends or visits in 1.0 | Closed at G0: friends, visits, reactions, cloud save and accounts move to 1.5; 1.0 equivalent: Blueprint code import at AS 8, all sample islands at AS 14 (days 3–7 for the active profile; `docs/62`) |
| 2 | §3.16 "G7 first weekly challenge" vs. §3.11 | Submission-based challenges are 1.6 | Closed at G0: submission-based weekly challenge in 1.6; 1.0 has a bundled, non-submission weekly creative theme (first theme by day 7 at the latest, from the World tab until AS 15; Square theme board at AS 17) |
| 3 | §3.2 "30 days AS 27", "6 months AS 40" vs. §10.2 "1.0: AS 1–25" | The 1.0 cap is reached before day 30 | Updated by product decision (lifetime progression): AS cap 1.0 = 25, 1.1 = 28, 1.2 = 32, 1.3 = 36, 1.4 = 40; parcel cap 22 / 26 / 30 / 33 / 36; time curve 7 days AS 15, 30 days AS 20, 90 days AS 25 and 22 parcels, 1 year AS 33–34, 2 years AS 40; CP keeps accumulating past the cap and is applied retroactively when the cap rises; after AS 40, CP flows into Island Notebook milestones |
| 4 | §3.2 "6 months: Master Works", §4.11 "Master Works in 1.1–1.2", §10.2 "2.0: Master Works" | Three different releases | Closed at G0: Master Works in 2.0 |
| 5 | §8 "MVP content target: 24 buildings x 5 levels" vs. §10.2 "1.0: 16 buildings" | Building count | Closed at G0: 1.0 = 16 buildings (House, Workshop, Storehouse, Master's Hut, Garden, Grove & Quarry, Animal Corner, Pier, Library, Laboratory, Observatory, Music Studio, Sports Field, Cafe, Market, Square); 1.1: Tailor, Harbor, Museum, Art Studio; 1.2: Greenhouse, Photo Studio, Beach & Pool, Playground (`docs/10`) |
| 6 | §3.16 "one sentence + ghost finger" vs. K18 and §5.4 "no sentences" | Tutorial text | Closed at G0: no sentences (K18); optional voice guidance (`docs/61`) (this file is consistent) |
| 7 | §3.16 "45–60: ready when you return" vs. K15 | The "ready when you return" mechanic is banned | Closed at G0: no "ready when you return" (K15); interpreted as "silhouette of the next goal" (this file is consistent) |
| 8 | §5.3 "World tab appears at AS 8" vs. §3.16 "45–60 min (AS 7) sample island tour" | The tab does not exist yet | Closed at G0: at minutes 45–60 a one-time invitation object leads to a tour of one sample island (skippable; `docs/61`); the World tab appears at AS 8; all sample islands and Blueprint code export at AS 14 (`docs/62`) |
| 9 | §3.2 "3 hours: Library + research" vs. §3.16 "45–60 min: builds the Library" | Timing | Closed at G0: Library L1 at minute 60 (AS 7); hour 3 (AS 10) = first research branch (this file is consistent) |
| 10 | §7.3 `BuildingState{level, spec, timer}` vs. K15 | The `timer` field | Closed at G0: `BuildingState{level, spec}`; no `timer` field (`docs/47`) |
| 11 | §12 and §14 "public discovery in 1.2" vs. §10.2 "1.6" | Release | Closed at G0: public discovery in 1.6 |
| 12 | §13 item 4 "Island Diary: S (post-MVP)" vs. §3.16 G7 and §5.3 Notebook | Island Diary release | Closed at G0: Island Diary in 1.1 |
| 13 | §3.2 time curve | Does not state which player profile it is for | Closed at G0: the "active" profile (~3x30 min/day), cumulative play time (`docs/62` §8) |
| 14 | §11.1 "about 8 months" vs. §15 "about 9 months to MVP" | Timeline | Closed at G0: 1.0 takes about 8 months (Phases 0–13) |
| 15 | §3.9 and K14 | Default and scope of the "Kid Mode" switch are undefined | Closed at G0: Kid Mode is not a separate mode but the default state; 1.0 does not ask for age; an adult who passes the parent gate relaxes settings one at a time (free-text names, share page, export/import); relaxations stay on the device and reset with a single tap (`docs/04`) |
| 16 | §12 "2 mini-games in the MVP (fishing, rhythm)" vs. §3.3 Discovery Balloon mini-game | Number of mini-games | Closed at G0: 1.0 has 2 mini-games (fishing: Pier, rhythm: Music Studio); Discovery Balloon in 1.1 (with the Harbor) |

## 6. Tests and acceptance criteria

- Every number in this file appears with the same value in the master plan (manual cross-reading + G0 conflict scan).
- The §3.6 table matches `docs/52`, `docs/54` and `docs/55` row by row.
- Every row in the §5.2 table is in the "closed" or "ADR opened" state when G0 closes.
- The file contains no emoji or decorative Unicode symbols (the banned-character lint also runs on docs).
- A newly onboarded developer can correctly answer these five questions from this file alone: is the game online, are there timers, what is sold, who plays it, which gate decides the technology.

## 7. Dependencies

| Depends on | Why |
|---|---|
| `docs/00-master-plan.md` | All decisions and numbers |
| `docs/02`–`docs/07` | Vision, audience, loops |
| `docs/25` | Revenue model |
| `docs/52`–`docs/55` | Scope and roadmap |
| `docs/56` | Risks |
| `docs/64` | Release checklist |

## 8. New constants (proposed)

| Name | Value | Rationale |
|---|---|---|
| `productId` | `app.minik.ada_01` | Key for the product identity record; the store bundle ID is finalized in `docs/64` |

No other new numbers or names are introduced in this file.
