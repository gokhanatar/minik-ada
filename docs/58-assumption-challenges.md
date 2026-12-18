# 58 — Challenges to Assumptions

> Scope: 1.0 | 1.1–1.2 | online (1.5+) | 2.0 — the version each challenge affects is on its own row; decisions the product owner made later are recorded in §3.3 as "accepted decisions".

## 1. Purpose and principles

- Section 106 of the brief asks us not to agree with the concept blindly: we look for ideas that could be bad, conflicting systems, unnecessary complexity, expensive features, and systems that could wear players out, hurt performance or the economy, create moderation problems, or be hard on mobile and on the web stack; for each one we write **a better alternative and its trade-off**.
- Rule: **an idea is never cut just because it is hard.** In every challenge the idea is either (a) kept in a changed form, (b) tied to a later version, or (c) replaced with something else that meets the same need. Items marked "never" are flagged explicitly, and the rationale is player safety or an honest economy.
- Every challenge has a **re-evaluation condition**: which data or gate result would change this decision.
- Three lists are kept:
  - §3.2 — the 20 rows of the plan's §12 table, with rationale and trade-offs.
  - §3.3 — decisions the product owner made later (offline launch, no timers, 4+, Turkish, Firebase and others). These are no longer challenges but **accepted decisions**; this section records which assumption of the brief they change and what they cost.
  - §3.4 — challenges that remain open against the plan's own decisions. The plan is questioned too.

## 2. Decisions

| Decision | Where in this file |
|---|---|
| K0 (offline 1.0) | §3.3 KK-01 |
| K15 (no timers) | §3.3 KK-02 |
| K14 (4+), K18 (text-free), K19 (icon rule) | §3.3 KK-03, KK-04, KK-05 |
| K17 (Turkish only) | §3.3 KK-06 |
| K12 (backend: none in 1.0, target Firebase; StoreKit 2 / Play Billing) | §3.3 KK-07, KK-08 |
| K13 (procedural art) | §3.3 KK-09 |
| K20 (creativity first) | §3.3 KK-10 |
| K3, K4, K5, K6, K7, K8, K10, K16 | outcome of the related challenges in §3.2 |
| K1 (web stack) | §3.2 İ20 and §3.4 Aİ-01 |

## 3. Rules and flows

### 3.1 Challenge types (brief section 106)

| Code | Type |
|---|---|
| A | Idea that could be bad |
| B | Conflicting systems |
| C | Unnecessary complexity |
| D | Expensive feature |
| E | Could wear the player out |
| F | Hurts performance |
| G | Hurts the economy |
| H | Moderation problem |
| I | Hard on mobile |
| J | Hard on the Capacitor/web stack |

### 3.2 Challenges to the brief (expanding plan §12)

ID prefixes used in this document: İ = challenge to the brief, KK = accepted decision, Aİ = open challenge (to the plan).

Each row: idea in the brief and its section | type | problem | proposal | **gained** | **lost** | re-evaluation.

| ID | Idea in the brief (section) | Type | Problem | Proposal | Gained | Lost | Re-evaluation |
|---|---|---|---|---|---|---|---|
| İ01 | Separate island level + player level (3) | B, C | Two XP bars fill at the same time; it becomes unclear which unlocks what; two counters mean nothing to a child who cannot read | A single level: Island Level (AS 1–40). Instead of a player level, 10 Affinity tracks: earned through activities, no locks and no resets (K3) | One clear progression; Affinities give personality without creating class locks | The "my character got stronger" feeling; two separate reward rhythms | If players find progression "slow" or "one-dimensional" at G8, Affinity rewards are enriched; a second level bar does not come back |
| İ02 | 7 life meters: happiness, energy, inspiration, creativity, knowledge, fitness, social bond (14) | B, E | Contradicts the brief's own goal ("no chores"); 7 bars fill the HUD; a draining meter is a punishment | A single resource: Inspiration (capped; earned only through activities; does not fill or drain over time) + Affinity XP by activity type | Clean HUD; no punishment; every activity still matters | Life-sim depth | If life-sim players want depth, the Affinity tracks expand; no meter is added |
| İ03 | Premium currency (18, 19) + child audience | A, G | An intermediate currency hides the real price; children spend it by accident; Pearls -> progression conversion is pay-to-progress | A narrow role for Pearls: only the special cosmetics catalog. The main sale is permanent packs priced in real money. No Pearls -> Coins (Sikke). In 1.0 Pearls are earned only (K4, K5) | Price transparency; no power selling; easier store approval | The revenue flexibility of a premium currency (selling small packs) | Pearl sales open in 1.5 (with server validation); if revenue falls short the club is brought forward, conversion is not opened |
| İ04 | Free scaling of decorative objects (1, 57) | F, I | Texel density, object identity, collision and footprint break; a giant object eats the budget | 3 scale classes: FREE 0.25–3.0 (primitive parts), LIMITED 0.75–1.5 (plants, rocks, small decor), FIXED 1.0 (buildings, interactive furniture, characters). Stepped (0.25) | Scale lives in creativity; nothing breaks | Giant/tiny furniture jokes | If players want furniture scaling, the LIMITED class expands (data change) |
| İ05 | Option "unsupported objects drop to the nearest valid spot" (9) | E, F | Physics cost; worse: it changes the layout the player built on its own | An unsupported part does not fall or disappear: purple ghost + banner + one-tap fix (undo, lower to ground, add support). Never moved automatically (K7) | Deterministic, cheap; the player's work is never broken | The fun of "collapsing" | If there is demand for collapsing, it is evaluated as a separate "toy mode" (without writing to persistent state) |
| İ06 | Terrain editing early and unrestricted (12) | D, F | The most expensive interaction because of chunks, pathfinding and footprints; free height produces impossible geometry | Painting first; height at AS 14; 5 discrete levels {-1, 0, 1, 2, 3}; edges use an automatic tile set | Safe terrain; no impossible geometry | Sculpture-like freeform terrain | Additional levels are evaluated in 2.0 together with chunk streaming |
| İ07 | Editing weather, light, sky (12) | C, D | Infinite combinations cannot be tested; an ugly result puts the player off | Preset sets (Sky Dial); the free slider only in photo mode | Every preset is beautiful and tested | Fully free atmosphere | Expands with theme tools (long term) |
| İ08 | Building permission while visiting (24) | H, D | Griefing, simultaneous-edit sync, moderation | To 2.0; friends only; a separate "shared parcel", not the home island; full undo (K10) | Safety; simple sync | Early co-building | When the online layer matures (`docs/55` §3.3) |
| İ09 | Selling Blueprints (22) | G, H | Real-money economy, fraud, trading between children | Sharing is free; a marketplace only with Coins and in 2.0 | Clean economy; no legal risk | Income for creators | Creator packs (long term) open an income path for contracted designers |
| İ10 | Public discovery + child audience (24, 30) | H | The biggest moderation risk; a one-person team | Friend circle first (1.5); public shelves in 1.6; closed to child profiles; can be switched off by a flag | Controlled risk | Early viral discovery | `docs/54` §3.5 entry gate |
| İ11 | 7 social platforms (6 in the brief + generic share) integrated separately (23) | C, D | Each platform SDK collects data, adds size and conflicts with child policies | Only the system share sheet; every platform through it | Zero SDKs; zero data sharing | Platform-specific formats (e.g. story stickers) | No SDKs even in the online era; output ratios (9:16, 1:1, 4:5, 16:9) cover the need |
| İ12 | Video/replay clip (31) | J | Recording in a WebView is fragile; memory and heat | Photos first; a 6–10 s orbit clip in 1.1 with a native plugin; failing that, a "screen recording guide" | Lower 1.0 risk | Video sharing in 1.0 | 1.1 launch gate |
| İ13 | 10,000+ objects (38) | F | Expensive on the min-spec device | Detail Points budget + baking + distant representation; 5,000 objects at 30 fps on the min-spec device (spike criterion); 10,000+ is a 2.0 target | An honest limit; smoothness | Unlimited density in 1.0 | 2.0 chunk streaming spike |
| İ14 | Possibility of tying day/night to the real clock (13) | E | A player who only plays at night never sees daytime content | 40-minute in-game cycle + free choice with the Sky Dial (K16) | No clock penalty; the desired light for photos | The "real-time world" feeling | Unchanged |
| İ15 | Season pass (19, 77) | A, E | A time-limited pass creates FOMO; incompatible with a child audience | Festival Pass: once purchased it does not expire; old passes are archived | Pressure-free revenue | Conversion driven by urgency | Unchanged (K5) |
| İ16 | Manual save button (39) | E | The player thinks "if I don't save, it's lost"; a burden for a child | Autosave + "Take a snapshot backup" (named backup) | Trust; deliberate backups are possible | The sense of control from a "Save" habit | Unchanged |
| İ17 | Layer ordering (7) | C | A 2D concept; unclear in 3D | 4 fixed placement layers (ground cover, rug, object, hanging) + height handle | Understandable; prevents z-fighting | Arbitrary draw order | Unchanged |
| İ18 | Free rotation on every axis (56) | F, I | Impossible orientations; footprint calculation; interaction points lose meaning | Yaw free (steps 90, 45, 15, 1); pitch/roll 90° on primitive parts only | Full creativity with primitive parts; ready-made objects do not break | Tipped-over furniture | If players ask for it, enabled per object through data |
| İ19 | Many mini-games (4) | D | Scope explosion; each mini-game is a separate design and test effort | 2 mini-games in 1.0 (fishing, rhythm); other activities are animations | Focus | Gameplay depth across activity variety | If data says "activities are shallow", a new mini-game through the activity template |
| İ20 | Capacitor/web stack (86) | J | iOS WebView memory ceiling, GC pauses, unreliable persistence, video recording | The web stack is chosen but tied to the Phase 1 spike gate; saves on the native file system; tight budget; Godot 4 as fallback | A fully closed development loop; the strongest UI/localization | Memory predictability | Godot 4 if G1 fails |

**Additional challenges to the brief that are not in plan §12**

| ID | Idea in the brief (section) | Type | Problem | Proposal | Gained | Lost | Re-evaluation |
|---|---|---|---|---|---|---|---|
| İ21 | 11 main navigation areas (46) | C, I | 11 tabs do not fit on a portrait phone; overwhelms new players | 4 bottom buttons (Kur ("Build"), Ben ("Me"), Defter ("Notebook"), Dünya ("World")) + contextual; a new player sees only Kur and Ben | Simplicity; gradual reveal | Reaching everything in one tap | G8 sticking points |
| İ22 | 10-step linear core loop (81) | C | Long and linear; forces every player type down one path | Two rings: core (LIVE -> BUILD/CREATE -> COME ALIVE -> UNLOCK) and meta (PROJECT -> SHARE -> EXPLORE) | Every player type finds its own entry point | - | Unchanged |
| İ23 | Fixed zones: home, nature, sports... (62) | B | Risk of contradicting the brief's "don't impose a fixed layout" warning; zone bonuses create optimization pressure | Zone = the player's label; no bonus; only music/ambience/visitor behavior changes | Free placement | The "puzzle" a zone bonus provides | Unchanged |
| İ24 | Pet collection (17) | A | Collections easily slide into gambling (boxes, luck) | Every animal is visible, through a defined friendship path; those in the store have a direct price | No gambling; predictable | The thrill of surprise | Surprise comes from conditional discoveries (without gambling) |
| İ25 | Inventory of thousands of objects (51) | C, G | Stock counts produce inflation and duplication bugs | An "owned recipe + materials" model; recipes instead of stock counts; basic parts are free | Small bug surface; simple inventory | The "I have 300 chairs in storage" hoarding | Unchanged |
| İ26 | Free text input by the user: names, descriptions (59) | H | Free text = moderation | Only 3 surfaces (island name, Creation name 24 characters, description 80 characters — description only in the online era); a word picker in Kid Mode; naming with an emblem | Safe default; a child who cannot read can still name things | Free expression | Free text can be enabled through the parent gate |
| İ27 | Possibility of a prestige system (104) | A, E | A reset erases the player's work; contradicts "a world that belongs to me" | No prestige. Endgame: Master Works, collection rarities, season archive, second island, Island Diary | The sense of attachment is preserved | A replay loop | Unchanged |

### 3.3 Accepted decisions (decisions the product owner made later)

These decisions deliberately change an assumption of the brief and are now locked. They are closed to debate; they change only through an ADR. The purpose here is to keep their cost and compensation visible.

| ID | Decision | Assumption in the brief (section) | Rationale | Gained | Lost | Compensation in the plan | Condition for reopening |
|---|---|---|---|---|---|---|---|
| KK-01 | **K0 — 1.0 is fully offline**: no server, account, cloud save, friends or visits | Cloud save, sync, accounts, friend visits, online discovery from day one (24, 39, 40, 41) | Prove the game first; a one-person team cannot carry the operations and moderation load; a game that collects no data has an easier store approval | Zero server cost; zero data responsibility; a game that works everywhere; a shorter schedule | Risk of losing the island if the device is lost; friend visits; remote fixes; product analytics | OS backup + `.minik` export/import; Blueprint codes; bundled sample islands; architectural preparation (plan §7.10); contract tests | Online decision gate (`docs/54` §3.4) |
| KK-02 | **K15 — no timers at all**: construction, upgrades, crafting, research and discovery are instant | Define construction and upgrade durations; time-based progression; "building complete" notifications (3, 5, 20, 50) | Waiting means nothing to a 4-year-old; without selling time the economy stays honest; no notification permission or pressure needed | Instant gratification; no speed-up sales; clock cheating is pointless; no notifications | The natural pacing waiting provides and a reason to come back; the "it's ready when you return" moment | Pacing through effort and thresholds: gathering actions, AS + research requirements, storage cap, CP from variety; the simulator checks both extremes; unfinished-project reminder | Unchanged. If retention is weak, the answer is content and project depth, not waiting |
| KK-03 | **K14 — target 4+**: compliant with Kids Category and Families rules; no age question; everyone is protected as if they were a child | "Wide age range, not childish"; child accounts and age-based defaults (25, 78, 92) | A child who cannot read must also be able to play; parental trust is a precondition for acceptance; not asking age means not collecting data | Parental trust; store approval; a single protection level (no two modes to test) | Risk of adults seeing it as a "kids' game"; parent gate friction for adults too | An art direction that is "not childish; simple and elegant"; Master Build depth; free text unlocked through the parent gate | Store listing decision (plan §15 question 6) before release; the protection level does not change |
| KK-04 | **K18 — the entire game is playable without reading** | Text-based tutorial and UI (46, 47) | Ages 4–6 cannot read; it also lowers the localization load | Universal clarity; cheap translation | Cost of designing an icon + animation + sound for every function; difficulty explaining complex rules | Text-free build test; voice guidance; picture requests; dot/jar quantity display | Unchanged; text stays as a secondary label |
| KK-05 | **K19 — emoji, Unicode symbols, icon fonts and stock icons are banned** | Automatic thumbnail/icon system (96) | Icons are the primary language of this game; makeshift icons feel cheap | One geometric language; icon = the real object | Cost of the icon production tool and quality gates | `tools/icon-forge`; shape recipes; lint | Unchanged |
| KK-06 | **K17 — 1.0 is Turkish only**, with complete i18n infrastructure | Multilingual launch (74) | A flawless launch in one language; translation and multilingual store load are deferred; the infrastructure is proven with pseudo-locales | Focus; low cost | Small first market; narrow choice of countries for a soft launch | Language pack = adding a folder; text-free playability reduces translation volume; English in 1.1 | Market data (1.1–1.2) |
| KK-07 | **K12 — no backend and no data-collecting SDK in 1.0; Firebase as the online target** | Analytics, crash reporting, server validation from day one (42, 68, 69, 91) | Zero data collection simplifies child safety and store approval. Firebase: a managed service for a one-person team; Auth, Firestore, Storage, Functions, CDN under one roof | No operations; fast setup in 1.5 | Analytics and remote crash data; dependency on Firebase; Firestore document limits | Store crash dashboards; on-device diagnostics; service interfaces (the implementation can change); island state in Cloud Storage, not Firestore | A provider change affects only the `services` package; the decision is confirmed by ADR at the start of 1.5 |
| KK-08 | **Billing: StoreKit 2 + Google Play Billing, a thin native plugin, a single `Iap` interface; only non-consumable products in 1.0** | Premium currency, subscriptions, server-validated purchases (19, 42, 77) | Non-consumables are validated without a server (the store's restore flow); third-party purchase SDKs collect data | Serverless sales; double delivery is impossible | No consumable or subscription revenue in 1.0; piracy risk | Pearl sales in 1.5, Island Club in 1.6; piracy is accepted (single player) | Online decision gate |
| KK-09 | **K13 — fully procedural art**, no ready-made kits or stock assets | Artist/designer content pipeline: models, textures, LODs, collision, pivots, thumbnails (94, 95) | The team is 1 person + Claude Code; no art team; everything must be generatable from code and automatically verifiable | Consistent style; perfectly fitting parts; scaling without artists; LODs, collision and icons are automatic | Risk of looking cold/mechanical; investment in the geometry kit; risk to liveliness in animation | Style validator; G2 style approval; G6 animation decision (external help for animation only, if needed) | G2, G6, G8 |
| KK-10 | **K20 — creativity first**: basic parts are free and unlimited; full palette; the Free Workshop is free | Progression + resource economy cover everything; creative packs can be sold (18, 19) | The game's reason to exist; if creativity is locked behind money or grinding, the core fantasy breaks | No "I ran out of materials" moment; children and adults create right away | Basic parts as an economy and revenue source | Materials and sales: for special part families, furniture, decor and themes | Unchanged; if it conflicts with other decisions, this one wins |
| KK-11 | **K2 — portrait-locked on phones** | Define the landscape/portrait strategy explicitly (33) | One hand; bottom sheet UI; portrait share content | Consistent layout; a single test matrix | Wide landscape view | Photo mode output ratio is independent of the device; landscape exists on tablets | Unchanged |
| KK-12 | **K10 — social is asynchronous and read-only; no free chat** | Possibility of limited chat; reactions; likes (24, 25) | Child safety; moderation cost | Safe communication (8 preset stickers) | The social bond of chat | Stickers; side-by-side QR pairing | Unchanged |

### 3.4 Open challenges to the plan's own decisions

Counter-arguments that must be monitored despite the accepted decisions. Each is tied to a risk (`docs/56`); the "evidence that would change our mind" is written down.

| ID | Decision | Counter-argument | Evidence that would change our mind | Related risk | What to do then |
|---|---|---|---|---|---|
| Aİ-01 | K1 web stack | A game engine is more predictable in memory; a WebView may not carry this kind of 3D game on the min-spec device | G1: < 30 fps, > 450 MB, or memory growth over 20 min | TK-01, TK-14 | Switch to Godot 4 (loss <= 2 weeks) |
| Aİ-02 | K15 no timers | Waiting is the main reason players return in cozy games; without it D7 may drop and content runs out fast | G13: D7 < 15%; simulator: the active profile reaches the 1.0 AS cap in < 75 days (target ~day 90) | TS-06, TS-08 | Project depth and conditional discoveries are increased; no timers are added |
| Aİ-03 | K0 offline | Without cloud saves, the first news of a lost island will hurt the store rating | Loss reports in reviews and support messages | CD-01 | The export prompt is strengthened; the online gate is brought forward (cloud save only) |
| Aİ-04 | K12 no analytics | Without data, economy and tutorial tuning is done blind | "Insufficient data" at G13 | CD-03 | The volunteer beta panel is enlarged; parent-consented analytics in 1.5 |
| Aİ-05 | K13 procedural art | Code-generated models may not reach the warmth of handmade ones | G2 style approval cannot be obtained; "cold" in G8 interviews | PS-02, PS-05 | Style rules are updated; external help for animation only |
| Aİ-06 | K14 4+ and a single editor | A 4-year-old and an adult may not meet in the same tool; too simple for one, too complex for the other | G8: S2/S3 or S4 does not hold | PS-04, TS-01, TS-07 | The gap between tiers is widened; the single editor is kept |
| Aİ-07 | K17 Turkish only | The first market may not meet the revenue target; soft launch data comes from one country | Revenue after G13; download count | EK-02 | English is brought forward to 1.1 (language pack) |
| Aİ-08 | K20 free basic parts | The material economy may lose its meaning; there may be no parts left to sell | Simulator: materials permanently at the cap; no interest in paid part packs | TS-09, EK-02 | Special part families are enriched; basic parts stay free |
| Aİ-09 | K3 single level | The AS cap (25 in 1.0) fills early | Simulator day of reaching the cap | EK-08 | Overflow CP is kept; 1.1 is brought forward |
| Aİ-10 | K5 permanent packs | Revenue without ads and without FOMO may not be sustainable | 3 months of revenue data | EK-02 | Content pack cadence; the club if online has opened; never power selling |

### 3.5 Rule for adding challenges

1. A new challenge is labeled with a type (§3.1) and a brief section or K number.
2. The "Lost" column cannot be left empty: every decision has a cost; "-" is used only when something is truly free.
3. The re-evaluation condition must be measurable (gate, simulator output, store metric).
4. An accepted decision (§3.3) changes only through an ADR; the ADR updates the row in this file.

## 4. Data

Challenge record (for decision traceability; stored in the ADR directory):

```json
{
  "id": "KK-02",
  "kind": "accepted_decision",
  "planDecision": "K15",
  "briefSections": [3, 5, 20, 50],
  "briefAssumption": "Construction and upgrade durations; time-based progression; completion notifications",
  "decision": "No timers; every action is instant",
  "gained": ["instant gratification", "no selling of time", "no notifications"],
  "lost": ["the natural pacing of waiting", "the it's-ready-when-you-return moment"],
  "compensation": ["pacing through effort and thresholds", "simulator check of both extremes", "unfinished-project reminder"],
  "reopenWhen": null,
  "relatedRisks": ["TS-06", "TS-08"],
  "adr": "docs/adr/0003-zamanlayici-yok.md"
}
```

`kind` values: `brief_challenge` (İ), `accepted_decision` (KK), `open_challenge` (Aİ).

Concrete consequences of these decisions in the data model (must be consistent with `docs/47`):

| Decision | What must / must not be in the schema |
|---|---|
| KK-02 | No `timer`, `finishAt`, `queue` or `speedup` field in any state object. Closed in G0: plan §7.3 `BuildingState{level, spec}` |
| KK-01 | `Friend`, `Visit`, `Reaction`, `visibility`, `nameStatus` fields are defined but empty; `deviceId`, `seq`, a version vector and `integrity` are written |
| KK-03 | No date-of-birth or age field in `Player`; only an age band in 1.5 |
| İ03 | No Pearls -> Coins conversion command in the `wallet` module |
| İ04 | The `scale` field is an enum step; negative values and 0 do not exist in the schema |
| İ25 | `Inventory{recipes, materials}` + `Wallet{currencies, entitlements}` (plan §7.3); no object stock counter |
| İ01 | No `level`/`xp` in `Player`; `Island.level`, `Island.cp`, `Character.affinities` exist |

## 5. Failure cases

| Case | Cause | Prevention | Detection | Recovery |
|---|---|---|---|---|
| An accepted decision is violated in a document | Another document followed the brief directly (e.g. wrote a construction duration table) | Writing rule: the plan overrides the brief; the schema consequences in §4 | G0 conflict scan: keywords `timer`, "süre" (duration), "bildirim" (notification), "oyuncu seviyesi" (player level), "yaş" (age) | The document in question is fixed |
| A challenge's alternative does not meet the brief's need | The idea was removed with nothing in its place | Rule: don't remove; transform/defer/replace | Review: "Proposal" filled in on every İ row | The alternative is written or the idea is tied to a later version |
| The re-evaluation condition cannot be measured | No analytics | Conditions are tied to gates, simulator output and store metrics | The condition has no data source | A data source is added (beta panel, playtest) |
| A decision changed silently | No ADR written | Change rule (plan §11.2) | Difference between documents and code/schema | An ADR is written or the change is reverted |
| An open challenge materialized but there is no plan | "What to do" in §3.4 is empty | An action on every Aİ row | Risk trigger (`docs/56`) | The action on the row is carried out |
| Something marked "never" comes up under revenue pressure | The revenue target was missed | The banned list is written down: ads, loot boxes, power selling, time selling, Pearls -> Coins, free chat, FOMO countdowns | These items in roadmap proposals | Rejected; alternatives are in the EK-02 mitigation list |

## 6. Tests and acceptance criteria

- All 20 rows of plan §12 appear in §3.2 as İ01–İ20; each has problem, proposal, gained, lost and re-evaluation filled in.
- The product owner's five decisions (offline launch, no timers, 4+, Turkish, Firebase) are separate rows in §3.3 (KK-01, KK-02, KK-03, KK-06, KK-07).
- G0 scan: no document contains a timer/duration table, a notification flow (for 1.0), a player level, an age question (for 1.0), a third-party analytics SDK (for 1.0), a Pearls -> Coins conversion or free chat.
- The schema consequences in §4 are compared automatically with the `docs/47` schemas (list of banned field names).
- Every open challenge in §3.4 is tied to at least one risk in `docs/56`, and that risk's trigger is measured at a gate.
- Content validator rules enforce the bans in this file: no countdown/old-price field in a `Purchase` definition; no upgrade with empty `unlocks`; no emoji/symbol characters.

## 7. Dependencies

- `docs/00` §1 (decisions), §12 (source table), §3.9 (revenue model comparison), §7.1 (technology comparison).
- `docs/56` (risks), `docs/54` (online decision gate), `docs/52` (what is not in 1.0).
- Design counterparts of the challenges: `docs/07` (progression), `docs/12` (life, Affinity), `docs/15` (scale, rotation, support), `docs/17` (terrain), `docs/24`, `docs/25` (economy, revenue), `docs/29`, `docs/33` (social, moderation), `docs/31` (photo/video), `docs/39` (save), `docs/46` (architecture), `docs/47` (schemas).

## 8. New constants (proposed)

| Constant | Value | Note |
|---|---|---|
| Challenge IDs | İ01–İ27 (to the brief), KK-01–KK-12 (accepted decisions), Aİ-01–Aİ-10 (open challenges) | - |
| Banned field names (schema scan) | `timer`, `finishAt`, `queue`, `speedup`, `birthDate`, `age`, `playerLevel`, `playerXp` | G0 and CI |
| Banned list (in no version) | ads, loot boxes, power selling, time selling, Pearls -> Coins, free chat, countdown offers, streak penalties | K5, K10, K15 |
| Height editing unlock | AS 14 | Plan §12 |
| Mini-game count (1.0) | 2 | Plan §12 |
| Free text surfaces | island name, Creation name (24 characters), description (80 characters; in the online era) | Plan §3.12; lengths counted in graphemes |

**Conflicts with the plan (G0 status):**

1. Closed in G0: public discovery is 1.6 (consistent with İ10).
2. Closed in G0: no timer field in `BuildingState{level, spec}` (§4).
3. Closed in G0: no Sentry/PostHog in 1.0, nothing sent at all (K12); in 1.5+ the event stream comes only from profiles verified through the parent gate and with parental consent (KK-07).
4. Closed in G0: the minute 45–60 reward in plan §3.16 is "the silhouette of the next goal"; there is no "it's ready when you return" (`docs/61`).
5. Closed in G0: Kid Mode is not a separate mode but the default state; in 1.0 everyone is under this protection, and it is relaxed setting by setting through the parent gate (KK-03).
