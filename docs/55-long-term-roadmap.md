# 55 — Long-Term Roadmap

> Scope: 2.0 | long term (year 2 and beyond) | content strategy for 1 month, 3 months, 6 months, 1 year and 2 years after launch. For 1.0 see `docs/52`; for 1.0.x–1.6, `docs/54`.

## 1. Purpose and principles

- Answers the question in section 93 of the brief: **what is in the game 1 month, 3 months, 6 months, 1 year and 2 years after launch, who produces it, and which decision gets it there?**
- The roadmap is not a promise but **a gated plan**: each step depends on the measured outcome of the previous one. Dates are targets; gate criteria are binding.
- The growth axis is variety, not numbers: new part families, new tools, new areas. There is no "growing the numbers forever" (plan §3.14); the Island Level (AS) cap of 40 does not rise in 2.0 either. Lifetime progression (plan §3.2): AS 40 takes ~2 years for an active player and ~4–5 years for a casual player; late AS levels are fed only by new content (novelty), so every content update must bring a new *kind* of thing (`docs/24` §3.1 per-release Liveliness Points (CP) supply).
- It must be sustainable by one person + Claude Code: content scales through recipe families (1 recipe -> many variants), with no hand modeling (K13).
- The roadmap holds even if the online layer never opens: §3.2 defines the two paths separately.
- Two permanent guarantees to the player: **the island always stays on the device and exportable**; **purchased content keeps working even if the server shuts down**.

## 2. Decisions

| Decision | Long-term effect |
|---|---|
| K0 | Two long-term paths: online launched (A) and stayed offline (B). Both are complete products. |
| K3 | The AS cap is spread across releases (1.0: 25, 1.1: 28, 1.2: 32, 1.3: 36, 1.4: 40; plan §3.14) and stays at 40; AS 40 = "Ada Ustası" ("Island Master"), followed by Island Notebook milestones (cosmetic). Endgame progression comes from Master Works, collection rarities, the season archive and a second island. |
| K5 | Revenue: permanent packs, non-expiring Festival Passes, (on path A) Pearls and the Island Club. Never loot boxes, FOMO or pay-for-power. |
| K6 | No free-form mesh in 2.0 either. Theme tools (long term) are limited to recipe parameters. |
| K10 | Co-building only with friends, on a separate "shared parcel", with full undo (2.0). A stranger can never change someone else's island. |
| K13 | Creator packs (community designers) do not upload free-form models; designers build with the game's part and recipe system. |
| K15 | No timers in the long term either. |
| K20 | Basic parts stay free in new releases too; new tools are not sold, they unlock through research. |

## 3. Rules and flows

### 3.1 Timeline and content strategy

"Object" = a placeable or wearable content definition (structure part + decor + character part + animal cosmetic). Building level looks and color variants do not count.

| Time | Release state | Object count (target) | Content focus | Production cadence | Revenue focus | Operations load |
|---|---|---|---|---|---|---|
| Launch day | 1.0 | 360 | 16 buildings, AS 25, 2 themes, 1 event | - | Founder's Pack + permanent packs | None (serverless) |
| 1 month | 1.0.x | 360 | No new content; bug and balance patches; market data | Patches as needed | Same | Support email, store reviews |
| 3 months | 1.1 live, 1.2 live or about to ship | 590 | All 24 buildings, AS cap 32, house interior, 300 parts, 2 new season packs, Island Diary, video, 1–2 additional languages | A store update every 3–4 weeks | + 2 theme packs, 1 creative parts pack, Festival Pass | Same + final translation reads; **online decision gate** |
| 6 months | A: 1.5 live, 1.6 on the way. B: 1.2.x content updates (1.3 ~month 12, 1.4 ~month 18; plan §10.2) | 850 | A: account, cloud, friends, visits, reactions. B: 2 more season packs, theme area badges, new animals | A: a content drop every 2 weeks (CDN). B: a store update every 3–4 weeks | A: + Pearls. B: packs | A: moderation, server monitoring. B: unchanged |
| 1 year | 2.0 (+ 1.3 content: AS cap 36, 33 parcels; plan §10.2) | 1,500 | Second island and biomes, 96x96, Master Works, start of the season archive; on path A, the Blueprint marketplace and the shared parcel | A: weekly challenge, a drop every 2 weeks, a season every 6–8 weeks | A: + Island Club, island theme packs | A: moderation mature; incident response playbook drilled |
| 2 years | 2.x (1.4 content at ~month 18: AS cap 40, 36 parcels, "Ada Ustası") | 3,000+ | Active players reach AS 40; creator packs, full season archive, theme tools, tablet/desktop layout, fantasy animals | Same cadence; part of content production handled by community designers | + creator packs (revenue-share decision in §3.5) | Community management, designer contracts |

**"Why the player comes back" for each time slice**

| Time | New player | Playing since 1.0 |
|---|---|---|
| 1 month | A clean, bug-free first experience | Unfinished projects; conditional discoveries; notebook pages |
| 3 months | 24 buildings, a richer catalog | AS cap raised; house interior; 300 parts; the first month and today side by side in the Island Diary |
| 6 months | A: pairing with a friend and touring their island | A: finding the sticker a friend left; the safety of the cloud. B: season packs, new animals |
| 1 year | Two islands, biomes | Master Works: a multi-stage monument project; last year's season in the Memento Shop |
| 2 years | Community designer packs | Full season archive; building their own island theme with the theme tools |

### 3.2 Two paths

The online decision gate (`docs/54` §3.4) is evaluated around month 3. Depending on the outcome:

| Topic | Path A — online launched | Path B — stayed offline |
|---|---|---|
| Month 6 | 1.5, then 1.6 | 1.3, 1.4 (content) |
| 2.0 content | Second island, 96x96, Master Works, world map, Blueprint marketplace (Coins), shared parcel | Second island, 96x96, Master Works, world map. No Blueprint marketplace and no shared parcel; Blueprint codes and sample island packs continue |
| Content delivery | CDN drop | Store update; the app size budget is decisive (§3.6) |
| Weekly theme | Submission-based challenge + discovery shelves | Local weekly theme (the theme list grows with every update) |
| Sample islands | Friend and discovery islands | New bundled sample islands in every update; a curated selection from `.minik` files that players submit voluntarily (manually, with parental permission) |
| Revenue | Packs + passes + Pearls + club | Packs + passes |
| Operations | Server, moderation, incident response | None |
| Decision data | Product analytics (with parental consent) | Store dashboards + beta group |

Switching from path B to path A is re-evaluated every 90 days; the architectural groundwork (plan §7.10) always keeps this switch open.

### 3.3 2.0

**Entry gate**

| # | Condition |
|---|---|
| 1 | 1.2 live and all 24 buildings done; the last release's exit gate is clean |
| 2 | Chunk streaming spike passed: a synthetic island with 10,000 logical objects, 30 fps on the min device, memory <= 450 MB, frame hitches while loading distant chunks within the §8 limit |
| 3 | Save format extended for multiple islands and migration golden files ready |
| 4 | Endgame data: the share of players reaching AS 40 and their engagement (A: analytics; B: beta group + reviews) justifies 2.0's endgame content |
| 5 | Path A only: moderation SLA held over the last 8 weeks; server validation for the Blueprint marketplace (budget, schema) running in production |

**Content**

| ID | Feature | Definition | Dependency |
|---|---|---|---|
| GL02 | 96x96 main island and chunk streaming | Parcel cap 36 -> 144; distant chunks load on demand; the whole-island overview uses a baked low-detail mesh | TM12 |
| GL01 | Second island, biomes, world map | The first island stays home. The second island opens in a different biome (proposal in §8); travel between islands goes through the Harbor; inventory and recipes are shared, the Detail Points budget is per island | GL02 |
| YR25 | Master Works | Multi-stage, player-designed monument projects. Size box 16x16x20, extended part budget, a stage-by-stage opening ceremony. Not prestige or a reset | YR24, YR14 |
| GL03 | Blueprint marketplace (A) | Coins only; no real money and no Pearls. A published Blueprint is revalidated on the server. Child profiles cannot publish; they can only take from a parent-approved list | CV10, YR07 |
| GL04 | Co-building (A) | Friends only; on a separate "shared parcel", not on the main island; every contribution is in the command log; the host can fully undo; not real-time, turn-based/asynchronous | CV02, CV03 |
| GL06 (start) | Season archive | Collects the looks and items of past seasons in one place; the permanent form of the Memento Shop | IL13 |

**Exit gate:** budget tests for a 10,000-object island green on all tiers; two-island save kill/corruption tests at 100%; direct save migration from 1.0 to 2.0 verified; abuse scenarios on the shared parcel (mass deletion, inappropriate builds) can be undone; Blueprints outside the budget or schema cannot be published on the Blueprint marketplace; the economy simulator raises no inflation alarm on the two-island profile.

### 3.4 After 2.0 (year 2 and beyond)

| ID | Feature | Entry condition | Risk |
|---|---|---|---|
| GL05 | Creator packs (community designers) | Blueprint marketplace ran 6 months without issues; designer contract and copyright assignment template ready; the style validator can check external contributions automatically | Copyright, revenue-share accounting, quality |
| GL06 | Season archive (full) | At least 4 season packs shipped | Low |
| GL07 | Tablet/desktop version | Code is ready thanks to the web stack; side-panel layout (`docs/57` item 43) and keyboard/mouse support (item 44) done | Store/distribution channel decision |
| GL08 | Theme tools (mod-like) | The theme pack format has stayed stable for 2 years | Visual UGC moderation; sharing only on path A |
| CN05 | Fantasy animals | Body proxy and frames for each species passed the fit test | Low |
| GL09 | Gift sending (candidate) | Path A only; fraud and child-safety review positive | High; default decision: not built |
| - | New biomes and event islands | 2.0 second-island flow proven | Medium |
| - | Additional languages | Language pack; market data | Low |

### 3.5 Summary of long-term decision gates

| Decision | When | Criterion | If negative |
|---|---|---|---|
| General release (G13) | End of soft launch | D1 >= 40%, D7 >= 15%, crash-free >= 99.5% | Economy/tutorial tuning; re-measure |
| Online layer | Month 3; then every 90 days | `docs/54` §3.4 (Ç1–Ç9) | Path B |
| 1.6 (public surface) | >= 6 weeks after 1.5 | `docs/54` §3.5 | Stay within friend circles |
| 2.0 | Months 9–12 | §3.3 entry gate | 1.x content cadence continues |
| Creator packs | Around month 18 | §3.4 | Content continues with in-house production |
| Revenue-share model (creator packs) | At the GL05 entry gate | Legal + accounting review | Fixed-fee contract |
| Moving to sustain / maintenance mode | Every 6 months | Monthly net revenue below fixed costs (store accounts, domain; on A, the server) for 6 consecutive months | §3.7 shutdown plan |

### 3.6 Content production capacity

Target: 590 objects at month 3, 1,500 at year 1, 3,000+ at year 2.

| Period | Required net increase | Objects per month | New recipe families required (per month) | Note |
|---|---|---|---|---|
| Months 0–3 | 230 | ~77 | ~7 | On average 1 recipe family ~ 11 variants |
| Months 3–12 | 910 | ~100 | ~9 | + second-island biome set |
| Months 12–24 | 1,500 | ~125 | ~8 in-house + community contributions | In-house load drops if creator packs open |

The pipeline for one recipe family (plan §8): recipe authoring -> Geo Studio preview -> automatic LOD, collision, footprint, thumbnail -> style validator -> contact sheet approval -> content validator. Variant generation is a parameter change.

**Content mix in each release (target share)**

| Type | Share |
|---|---|
| Free, unlocked by playing | >= 50% (in season content too) |
| Paid permanent pack | <= 35% |
| Festival Pass / event shop | <= 15% |
| Creative tool or basic part | 0% for sale (K20) |

**App size (decisive for path B):** because content is bundled, the size grows with every release. Mitigation order: (1) generating recipes at runtime with a disk cache (a recipe is a few KB, a generated glTF tens of KB); (2) splitting out-of-season event packs as on-demand store resources (App Store On-Demand Resources / Play Asset Delivery — without our own server, using the store's own infrastructure); (3) a compression profile for audio files. Budget in §8.

### 3.7 If the game shuts down / moves to maintenance mode

| Case | Action |
|---|---|
| Path B | The game is already serverless; it keeps working as long as it stays in the store. In the last release, all paid content keeps working for those who bought it |
| Path A, server shutting down | In-game announcement at least 90 days ahead (a calm card in the parent area and at startup). Final update: all services fall back to the `Local*/Null*` implementations; everyone with a cloud save downloads their last snapshot to the device; the Pearls balance stays spendable locally; Island Club renewal stops and earned items stay; friends' islands can be downloaded as local sample islands for those who want them |
| Removal from the store | First, a "new purchases closed, restore open" period for the duration in §8 |
| Data | All player data on the server is deleted within the period in §8 after shutdown; a deletion record is kept |

## 4. Data

Roadmap record (production management):

```json
{
  "milestone": "y1_release_2_0",
  "targetMonth": 12,
  "path": ["A", "B"],
  "entryGate": ["offline_24_buildings", "chunk_streaming_spike", "multi_island_save_migration", "endgame_evidence"],
  "entryGateOnlyA": ["moderation_sla_8w", "blueprint_server_validation"],
  "features": { "both": ["GL01", "GL02", "YR25", "GL06"], "onlyA": ["GL03", "GL04"] },
  "contentTarget": { "objects": 1500, "recipeFamiliesPerMonth": 9 },
  "asCap": 40
}
```

Save extension for multiple islands (draft; the final schema is in `docs/47`, migration in `docs/39`):

```json
{
  "saveVersion": 5,
  "player": { "id": "p_local_01", "homeIslandId": "isl_home" },
  "islands": [
    { "id": "isl_home", "biome": "theme.tropical", "parcels": 144, "detailBudget": 3000 },
    { "id": "isl_second", "biome": "theme.forest", "parcels": 4, "detailBudget": 1200 }
  ],
  "sharedInventory": true
}
```

A 1.0 save has a single `Island`; the 2.0 migration turns it into `islands[0]`. For this reason, island state in the 1.0 schema is not embedded in `Player`; it is kept separately under its own ID (plan §7.3 already does this).

## 5. Failure cases

| Case | Cause | Prevention | Detection | Recovery |
|---|---|---|---|---|
| Content cadence slips | One-person team; recipe family target too high | Scaling through recipe families; content mix per release planned ahead | Object increase per release below 70% of target | Cadence moves from 3–4 weeks to 5–6 weeks; quality is protected, not the object target |
| Endgame gap (after AS 40) | 2.0 is late | Conditional discoveries, notebook pages, weekly theme, season packs in 1.x | "Nothing left to do" in reviews | A single-island version of Master Works ships separately before 2.0 (it does not depend on GL02) |
| Style drift | Hundreds of recipes over 2 years; external contributions | Style validator on every build; contact sheet approval | Validator warnings; side-by-side old/new comparison page | The recipe is fixed; all variants are regenerated |
| Older devices fall behind | Content and islands grew | Budget tests on the min device; Detail Points cap per device tier | Budget test red | Quality profile; the min device definition is raised only through an ADR, and existing players' islands keep opening |
| App size limit exceeded (path B) | Bundled content | §3.6 mitigation order | Bundle size test | Raise the share generated at runtime |
| Online cost exceeds revenue (path A) | Usage grew, revenue did not | Per-player cost budget | Monthly bill/revenue ratio | Cache lifetimes; daily visit limit; last resort an orderly return to path B (§3.7) |
| Copyright infringement in community designer content | External contribution | Contract + copyright declaration; production only with the game's part system | Report | The pack is pulled from sale; buyers keep the content (look-preserving legacy) or get a refund |
| Abuse on the shared parcel | A friend mass-deleted | Full undo; safety snapshot | Host's use of undo | One-tap return to the previous state; the friend's permission is revoked |
| A roadmap promise cannot be kept | A date was announced | No date promises in the game or in the store; "what's next" shows only what is about to ship | - | - |

## 6. Tests and acceptance criteria

- For each milestone, the gate criteria in §3.3 and §3.5 are the acceptance criteria; a gate does not count as passed without a gate record and an ADR.
- Permanent guarantee tests (every release): the 1.0 golden save opens in the current release; 1.0 Blueprints open; purchased content works in airplane mode; an export file is imported if it was produced by the previous major release.
- Content mix test: the content validator reports the free/paid ratio per release; if the free share is below 50%, the build warns, and for a season pack it fails.
- For 2.0: a synthetic 10,000-object island run, two-island save tests, a memory leak test across island switches (20 switches).
- Path A shutdown drill: in the staging environment all services are switched to the `Null*` implementations; the game must work completely (once a year).

## 7. Dependencies

- `docs/00` §3.14, §7.7, §10.2, §11.3.
- `docs/54` (1.x and online gates), `docs/59` (GL, CV IDs), `docs/60` (G nodes).
- `docs/63` (endgame design: Master Works, archive), `docs/08`, `docs/09` (island, expansion), `docs/37`, `docs/38` (large island, memory), `docs/39`, `docs/47` (multi-island save), `docs/48` (content pipeline), `docs/25` (revenue), `docs/33` (moderation).

## 8. New constants (proposed)

| Constant | Value | Note |
|---|---|---|
| Object count targets | launch 360; 3 months 590; 6 months 850; 1 year 1,500; 2 years 3,000+ | 1 year and 2 years from plan §11.3; the others are derived |
| Average variants per recipe family | 11 | Plan §8 example: 1 bench recipe -> 12 benches |
| Monthly recipe family target | 7–9 | §3.6 |
| 2.0 parcel cap | 144 (96x96 cells) | Plan: 96x96 |
| Second island size | 4 parcels at start, cap 64 parcels | Verified with the simulator |
| Second island starting Detail Points | 1,200 | Verified against `docs/37` |
| First second-island biome | Forest (if the main island starts tropical) | Theme packs in `docs/08` |
| Frame hitch while loading distant chunks | <= 16 ms single frame, at most 1 per second | Verified by a spike |
| Free content share | >= 50% | `docs/57` item 76 |
| App size budget | download size <= 200 MB | Easy cellular download; store limits verified before launch |
| Re-evaluating path B -> A | Every 90 days | Shared with `docs/54` |
| Maintenance mode evaluation | Every 6 months; net revenue < fixed costs for 6 consecutive months | - |
| Server shutdown announcement | >= 90 days ahead | - |
| Restore period before removal from the store | >= 180 days | - |
| Server data deletion after shutdown | <= 30 days | `docs/42` |
| Shared parcel size | 2 parcels (16x8 cells) | Verified in the 2.0 design |
| AS cap (permanent) | 40 | K3; does not rise in 2.0 |

**Gaps relative to the plan (G0 status):**

1. The plan gives "object" counts (1,500, 3,000+) without defining an object. This file fixed the definition in §3.1 (structure part + decor + character part + animal cosmetic).
2. The plan does not say what 2.0 becomes if the online layer never opens. This file defined path B.
3. Updated by product decision: plan §3.2 now says "2 years: AS 40 (1.4); Master Works and the second island with 2.0"; AS 40 arrives at ~year 2, not at month 6, so the need for bridge content at month 6 shrinks (the §5 "endgame gap" still applies after AS 40). Open contradiction: plan §11.3 puts 2.0 at year 1, while §10.2 puts 1.3 at ~year 1 and 1.4 at ~month 18; the order of the 1.x and 2.0 release numbers needs a product decision.
4. The game shutdown plan appears in the plan only as item 100; it is expanded here in §3.7.
