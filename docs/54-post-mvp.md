# 54 — Post-MVP: 1.0.x, 1.1, 1.2, 1.5, 1.6

> Scope: 1.0.x patches | 1.1–1.2 (offline content; 1.3–1.4 only as a summary row in §3.1) | 1.5 (online launch) | 1.6 (challenges, discovery, club). 2.0 and the long term: `docs/55`.

## 1. Purpose and principles

- This document defines, for every release after 1.0, **what it contains, what it depends on, and which decision gate it must pass to start and to ship**.
- Every release has two gates: an **entry gate** (is this release worth the effort?) and an **exit gate** (can it ship?). No branch is opened for a release until its entry gate is passed.
- 1.1–1.2 are offline: no server; content arrives through store updates. The online layer is **a separate decision** (plan §11.1 Phase 14) and may never be built if 1.0's success does not justify it; the game is complete in that case too.
- A new release takes nothing away from existing players: no content is deleted, no free feature becomes paid, and save data is always migrated forward (migration chain, `docs/39`).
- K15 and K20 apply to every release: no timers; creativity is never locked behind money or grinding.
- After online launches, the game still works completely with online turned off (plan §7.10 contract).
- **Intermediate-unlock authoring load (docs/24 §3.12, eco4).** Every content release brings small "new selectable things" (colors, patterns, decor variants, part types; `unlock: progress_gte`) that unlock at progress-score steps (Effort Points + CP / 5). Count required for the simulator's A2/A3 green: 1.0 = 858 (met by real content: 947 variant unlocks), 1.1 = 445, 1.2 = 1,383, 1.3 = 1,260, 1.4 = 3,126 (total 7,072). If a release bundle does not meet this count, A2/A3 turn red; more than one variant may be counted per step (1.0 averages 1.1).

## 2. Decisions

| Decision | Effect on these releases |
|---|---|
| K0 | 1.1–1.2 are serverless. 1.5 opens the online layer; the architecture is ready in 1.0. |
| K5 | Festival Pass in the 1.1–1.2 content releases (default allocation 1.2), as **non-consumable and non-expiring**. Island Club in 1.6, optional. |
| K10 | The 1.5 visit is asynchronous and read-only; communication is limited to 8 preset stickers. There is no free chat in any release. |
| K11 | In 1.5, Pearls, entitlements, event rewards and published UGC become server-authoritative; the `wallet` module swaps its implementation. |
| K12 | Firebase in 1.5 (Auth, Firestore, Cloud Storage, Cloud Functions, Hosting/CDN, App Check). |
| K14 | Online features are off by default; they are turned on only through the parent gate + verifiable parental consent. |
| K17 | Additional languages ship as language packs from 1.1 onward; no code changes. |

## 3. Rules and flows

### 3.1 Release summary

| Release | Type | Target time (after the 1.0 launch) | Goal in one sentence |
|---|---|---|---|
| 1.0.x | Patch | 0–4 weeks | Bug and balance fixes; collecting market data |
| 1.1 | Offline content | Weeks 6–9 | Island Level (AS) cap 28 and 26 parcels, 4 buildings (Tailor, Harbor, Museum, Art Studio), Island Diary, Living Creation, video, first additional language |
| 1.2 | Offline content | Weeks 11–14 | AS cap 32 and 30 parcels, the remaining 4 buildings (Greenhouse, Photo Studio, Beach & Pool, Playground), L6–7, 300 parts, house interior, Festival Pass, adult creation tools |
| 1.3 | Offline content | ~Month 12 | AS cap 36 and 33 parcels, new collection books, start of the second season cycle, new part families (plan §10.2; details in `docs/55`) |
| 1.4 | Offline content | ~Month 18 | AS cap 40 and 36 parcels, "Ada Ustası" ("Island Master") title, Island Notebook milestones after AS 40 (`docs/63` §3.9) |
| 1.5 | Online launch | Months 4–6 (subject to the decision gate) | Account, cloud save, friends, visits, reactions, CDN, Pearls sales |
| 1.6 | Online expansion | 6–10 weeks after 1.5 | Submission-based challenges, discovery shelves, Island Club |

Cadence (plan §11.3): during 1.0–1.x, a store update every 3–4 weeks; after 1.5, a weekly challenge, a content drop every 2 weeks (CDN), a season every 6–8 weeks.

### 3.2 1.0.x — the first month

| Work | Detail |
|---|---|
| Hotfix | Expedited store review for P0/P1 (must be rehearsed before launch, `docs/64`) |
| Balance | The economy simulator is rerun with real feedback; only content data changes (not code) |
| Data sources | Store metrics (downloads, retention, revenue, rating), store crash dashboards, reviews, support emails, diagnostic files sent manually by the beta group |
| Not done | New features. The first month is fixes only |

**Exit gate (1.0.x -> 1.1 work):** open P0/P1 = 0; crash-free sessions >= 99.5%; 0 save-loss reports in the last 14 days.

### 3.3 1.1 and 1.2 — offline content updates

**Entry gate (shared by both):** G13 passed (general release done) and the 1.0.x exit gate met. Content order may change based on market data; the allocation below is the default.

**1.1 content**

| ID | Feature | Why now | Dependency |
|---|---|---|---|
| EK07 (expansion) | AS cap 25 -> 28, parcel cap 22 -> 26; stored overflow CP is applied retroactively | Lifetime curve (plan §3.2): an active player reaches the 1.0 cap around day 90; 1.1 lands before that | - |
| BN05 (first 4) | Tailor, Harbor (with the Discovery Balloon), Museum, Art Studio | The Harbor brings the Discovery Balloon, and the NPC Arrival Point moves from the landing stone on the shore to the Harbor; the Art Studio brings editor textures; Tailor and Museum per `docs/10`. Paint/alloy in 1.1 is a Laboratory L4+ surface effect (the Laboratory ships in 1.0) | BN01 |
| IL11 | Discovery Balloon (short exploration mini-game with no waiting) | New material/discovery source | Harbor |
| IL10 | Island Diary | Engagement; the highest-scoring 1.1 feature (P = 5) | SN04, TM02 |
| YR19 | Living Creation (a sit/light/sound point on a creation; residents use it) | Gives creations a function on the island; feeds criterion S1 (desire to create again) | YR05, CN01 |
| YR20 | Melody Box | Creative depth for the Music Studio | SN06, YR12 |
| SN13 | Orbit clip (6–10 s) | Shareable video; native plugin, falling back to a "screen recording guide" | SN04 |
| MG07 | First additional language: English (language pack) | Market expansion; real proof of the infrastructure | TM07 |
| MG08 | Multiple local profiles | Siblings sharing one device (`docs/57` item 107) | TM02, MG03 |
| IL14 | 1 new season pack | Built-in event calendar | IL06 |
| CN05 | 1 new animal | Collection | CN04 |
| - | Layout presets (2 slots); the plant brush ships in 1.0 (`docs/57` item 11) | `docs/57` item 6 | YL01 |
| - | Items cut from 1.0 (if any) | `docs/52` §3.5 list A | - |
| Content | +60 decor, +30 character parts, +10 recipes, +15 quests, 1 paid theme pack | - | Content pipeline |

**1.2 content**

| ID | Feature | Why now | Dependency |
|---|---|---|---|
| EK07 (expansion) | AS cap 28 -> 32, parcel cap 26 -> 30 | Targets at 6 months (AS 28–29) and ~month 10 on the time curve; AS 36 / 40 in 1.3 / 1.4 | - |
| BN05 (remaining 4) | Greenhouse, Photo Studio, Beach & Pool, Playground | Completes the 24 core buildings; the Photo Studio brings pose/filter variety | BN01 |
| BN06 | L6–7 | Late-game depth; each level again brings a silhouette + a new action | BN02 |
| BN07 | House interior | A second scene for the decorator player type | BN01, SN01, YL01 |
| YR24 | 300-part budget | Large works by adult players; baking time and memory must be measured on the min device | YR05, TM12 |
| YR21 | Scene mode | Illustrated story/comic page; sharing content | SN04, KR04, CN01 |
| YR22 | Rule blocks (text-free, 2 blocks) | The next step up from Animate | YR12 |
| YR23 | Pattern generator | Fabric/wallpaper | YR10 |
| IL12 | Festival Pass (non-consumable, never expires) | Seasonal revenue; no FOMO | IL06, MG01 |
| IL13 | Memento Shop | Must be ready before the first anniversary of the first built-in event | IL06 |
| IL14 | 1 new season pack | - | IL06 |
| MG07 | Second additional language (based on market data) | - | TM07 |
| - | Season look selection, X-ray, "step inside" group editing, search tolerance, tutorial replay | `docs/57` items 24, 32, 30, 39, 42 | - |
| Content | +80 decor, +40 character parts, +15 recipes, +20 quests, 1 paid theme pack, 1 creative parts pack | - | Content pipeline |

**Exit gate (the same for every offline content release):**

| # | Criterion |
|---|---|
| 1 | Content validator 0 errors; fit test 0 errors (new parts tested against all existing ones) |
| 2 | Golden save files from all previous releases load |
| 3 | Budget tests green on all device tiers; app size within budget (`docs/37`) |
| 4 | Layout sweep 0 overflows (including the new language, if any) |
| 5 | Economy simulator on the target curve in 5 profiles with the new content |
| 6 | New icons passed the quality gates |
| 7 | New products for sale approved in both stores, sandbox tests green |
| 8 | Additional for YR24: baking a 300-part creation on the min device stays within the time and memory limits in §8 |
| 9 | Additional for a new language: a final read by at least 1 native speaker of that language |

### 3.4 1.5 — online launch

**Entry decision gate (online decision gate)** — the answer to plan §15 question 8. Phase 14 does not start until all are met. Thresholds are proposals (§8); the product owner finalizes them in Phase 0.

| # | Condition | Source |
|---|---|---|
| Ç1 | At least 60 days since the 1.0 general release | Calendar |
| Ç2 | G13 thresholds still hold: D1 >= 40%, D7 >= 15%; additionally D30 >= 6% | Store dashboards |
| Ç3 | Crash-free sessions >= 99.5%; store rating >= 4.3 | Store dashboards |
| Ç4 | Average monthly net revenue over the last 3 months is at least 3x the projected monthly online operating cost (Firebase + moderation labor) | Store revenue report + §8 cost model |
| Ç5 | Player demand: cloud save/friends/visits are among the 3 most frequent requests in reviews and support messages | Review scan |
| Ç6 | Moderation owner and backup assigned; SLA written down (plan §15 question 9) | Product owner |
| Ç7 | Parental consent method chosen and legally reviewed; online versions of the data inventory, privacy policy and store forms drafted | `docs/42`, `docs/64` |
| Ç8 | Fake-server contract tests green on the current 1.x codebase | CI |
| Ç9 | At least 2 offline content releases shipped to production without issues (team cadence proven) | Release history |

If the gate is not passed: the offline content cadence continues (1.3, 1.4) and the decision is re-evaluated after 90 days. If Ç2–Ç4 fail in both evaluations, the online layer is shelved; the game continues as an offline product.

**1.5 content**

| ID | Feature | Ready in 1.0 | Done in 1.5 |
|---|---|---|---|
| CV01 | Account linking | `AccountService` interface, local `playerId` | The guest identity is linked to a parent account (parent gate + consent); age band; account deletion (30-day undo) |
| CV02 | Cloud save and conflict screen | `deviceId`, `seq`, version vector, `integrity` in the save; contract tests | Firestore metadata + Cloud Storage `.minik`; two-card conflict screen; the unselected save is kept as a backup for 30 days |
| CV03 | Friends | `Friend` schema empty | Side-by-side QR pairing or a code entered by the parent; no requests from strangers |
| CV04 | Online read-only visit | Visit mode and `IslandSnapshot` in use | Transport layer only |
| CV05 | Reactions (8 stickers) | `Reaction` schema empty | Rate limiting; finding stickers on the host's island |
| CV06 | CDN content delivery | Manifest + hashed bundle format | `RemoteContentService` implementation; delta downloads |
| CV07 | Remote config, kill switch | `flags.json` keys | The same keys are fed remotely |
| CV08 | Product analytics | Event names and schema fixed; local ring buffer | First-party; the event stream comes only from profiles verified through the parent gate and with parental consent, never from child profiles; not done if the policy does not allow it |
| CV09 | Pearls sales | `wallet` module isolated | Consumable product; verification in Cloud Functions; idempotent delivery; 3-minute undo window |
| CV10 | Moderation pipeline | Local filter, `nameStatus: local_ok` | Server filter, visible only to the owner until approved, reporting, review queue |
| CV11 | Deep links | The card shows only the game name + emblem; no link/URL | Share card -> island visit link (unguessable, revocable) |
| CV16 | Parent dashboard | Parent area, spending limit | Time, spending, social summary; one-tap data deletion |

**The non-negotiable child-safety requirements for 1.5** are the contract in plan §7.10; this file does not repeat them; `docs/29`, `docs/33` and `docs/42` detail them.

**Accepting offline-era saves (migration flow):**

1. The player (parent) turns on online features and links an account.
2. The client uploads the local save; the server applies the `integrity` field + a plausibility check (maximum resources/objects for the AS).
3. A save that passes becomes the first cloud snapshot. Pearls balance: Pearls **earned** during the offline era are accepted up to the plausibility ceiling (§8).
4. A save that fails is **neither rejected nor deleted**: the island is stored in the cloud, only the server-authoritative fields (Pearls) are clamped to the ceiling, and the player sees a calm explanation.
5. No step changes the local save; if online is turned off, the player continues with the same local save.

**Launch order (staged, behind flags):**

| Stage | Turned on | Condition to advance |
|---|---|---|
| A | CV06, CV07 (CDN, remote config) — invisible to players | 2 weeks without issues; kill-switch drill done |
| B | CV01, CV02 (account, cloud save) — closed beta | Conflict scenarios green on real devices; 0 data loss |
| C | CV01, CV02 general; CV16 | Support load manageable |
| D | CV03, CV04, CV05, CV10, CV11 — closed beta, then general | Moderation SLA held for 2 weeks |
| E | CV09 (Pearls sales) | Purchase verification and refund scenarios green |
| F | CV08 (analytics) | Policy and parental consent flow approved |

**Exit gate (G14):** contract tests green against the real backend; offline-era saves migrate without issues; closed beta complete; the game works completely with online turned off (airplane-mode test repeated); Security Rules tests green; server backup restore drill done; incident response playbook written; cost per player within the §8 budget.

### 3.5 1.6 — challenges, discovery, club

**Entry gate:**

| # | Condition |
|---|---|
| 1 | At least 6 weeks since the 1.5 general release |
| 2 | Moderation SLA held over the last 4 weeks; the review queue is not backing up |
| 3 | Verified violation rate in content published within friend circles below the §8 threshold |
| 4 | Server cost per player within budget |
| 5 | For the Island Club: Pearls sales and cloud save ran 4 weeks without issues; subscription store rules and the cancellation flow reviewed |

**Content**

| ID | Feature | Rule |
|---|---|---|
| CV12 | Weekly challenge (submission-based) | A theme is given; a creation/area photo is submitted. No ranking. The participation reward is the same for everyone; entries featured in the showcase get only a badge. The local weekly theme in 1.0 (IL07) uses the same theme list |
| CV13 | Public discovery shelves | Shelves: new, hot, cozy, funny, beautiful, unusual (by reaction type). Closed to child profiles (they neither see nor publish). Publishing requires account age + rate limiting; automatic hiding at the report threshold |
| CV14 | Island Club (optional membership) | Cloud Blueprint slots x3, outfit slots x3, monthly Pearls, 1 exclusive set per month, photo frames. No gameplay power; earned items stay after cancellation. The 200 local Blueprint slots stay free |

**Exit gate:** 0 instances of inappropriate content reaching a public surface during the closed beta; discovery shelves can be turned off with a single flag and a shutdown drill has been done; membership purchase, renewal, cancellation, refund and Family Sharing (iOS only) scenarios green; tested that a child profile cannot reach the discovery surface by any path.

### 3.6 Invariant rules across releases

| Rule | Check |
|---|---|
| Asset IDs are never deleted or reused | Content validator |
| Old Blueprints open (same version -> remap -> legacy mesh -> gray placeholder) | "Load every Blueprint" bot in every release |
| Save data migrates forward; an old app never overwrites a newer save | Golden file tests |
| Nothing free becomes paid | Content validator: an existing definition with an added `price` raises an error |
| At least half of every season's content is free | Content validator (`docs/57` item 76) |
| New content requires no code | In a content-only release, the `packages/core` diff must be empty |
| The game is complete with online turned off | Airplane-mode test in every online release |

## 4. Data

Release definition (a production-management file; not game content):

```json
{
  "release": "1.1.0",
  "type": "offline_content",
  "entryGate": ["G13", "patch_exit"],
  "exitGate": ["content_validator", "golden_saves", "budgets", "layout_sweep", "econ_sim", "icon_gates", "iap_sandbox"],
  "saveVersion": 2,
  "contentVersion": "1.1.0",
  "asCap": 28,
  "parcelCap": 26,
  "features": ["BN05a", "IL10", "IL11", "YR19", "YR20", "SN13", "MG07", "MG08"],
  "flagsOn": ["journal", "video.orbitClip", "profiles.multi"],
  "migrations": ["save_1_to_2"]
}
```

Online decision gate record:

```json
{
  "gate": "online_go_no_go",
  "evaluatedAt": "2027-05-15",
  "criteria": {
    "daysSinceLaunch": 74, "d1": 0.43, "d7": 0.17, "d30": 0.07,
    "crashFree": 0.997, "rating": 4.5,
    "revenueToCostRatio": 3.4, "topRequests": ["bulut kayıt", "arkadaş ziyareti", "daha çok bina"],
    "moderationOwner": true, "parentalConsentReviewed": true, "contractTestsGreen": true, "offlineReleasesShipped": 2
  },
  "decision": "go",
  "adr": "docs/adr/0021-cevrim-ici-karar.md"
}
```

The numbers in the example only illustrate the format; they are not real values. For the online data models (`Friend`, `Visit`, `Reaction`) see `docs/47`; for sync, `docs/40`.

## 5. Failure cases

| Case | Cause | Prevention | Detection | Recovery |
|---|---|---|---|---|
| A content release corrupted an old save | Missing/faulty migration step | Golden file test in every release | CI; post-release save-loss reports | Hotfix; the player restores from the last 3 snapshots and the daily backup |
| A new part clips into an old outfit | The fit test skipped a new x old combination | Every new part is tested against all existing parts | CI fit test | The part is not pulled from release; the recipe is fixed and regenerated |
| App size exceeded the cellular download limit | Bundled content grows with every release | Size budget in CI | Bundle size test | Raise the share generated from recipes at runtime; CDN in 1.5 |
| AS cap expanded, balance broke | New thresholds added without the simulator | Exit gate item 5 | Simulator alarm | Thresholds retuned with data |
| Online decision gate inconclusive | Store dashboards do not report D1/D7 with a sufficient sample | Fallback metric for Ç2: diagnostic files from the volunteer beta group | "Insufficient data" on the dashboard | Decision postponed 30 days; Ç4 and Ç5 weighted more heavily |
| Wave of save conflicts at the 1.5 launch | Multi-device players linked at the same time | No automatic merging; two cards | Conflict screen impression count | The unselected save is kept for 30 days; restore via support code |
| Offline save failed the plausibility check | Tampered or faulty save | The `integrity` field has been written since 1.0 | Server check | The island is accepted; only Pearls are clamped to the ceiling (§3.4 step 4) |
| Moderation queue backed up | One-person team | Public surface postponed to 1.6; rate limiting | Queue age exceeded the SLA | Publishing flag temporarily turned off; pending content stays visible only to its owner |
| Server cost exceeded the budget | Snapshot size, egress traffic | Per-player budget; thumbnail separate, island binary on demand | Billing alert | Increase the visit cache lifetime; snapshot compression; last resort: a daily visit limit |
| Offline gameplay broke in an online release | A screen waits for a server response | UI and core know only the interface; tested with `Null*` implementations | Airplane-mode test | Release blocker |
| Festival Pass created a FOMO perception | Design language ("last chance") | Countdown offers are banned; old passes stay in the archive | Review scan | Copy/screen fixed |
| Overflow in an additional language | Long text | Pseudo-locales in CI | Layout sweep | Translation shortened, or the auto-shrink lower bound kicks in |

## 6. Tests and acceptance criteria

- For each release, the exit gate tables in §3.3, §3.4 and §3.5 are the acceptance criteria.
- Continuous tests independent of the release: golden save archive (from every release), "load every Blueprint" bot, fit test, budget tests, layout sweep, economy simulator.
- Additional test suites for 1.5: sync contract tests (real backend), conflict scenarios (two-device divergence, old/new version), Security Rules unit tests, rate-limit tests, purchase verification (cancellation, refund, delayed response, double delivery), child-profile access tests (discovery, friend requests, no free-text surface), kill-switch drill.
- Content-only release test: it must be possible to ship a release while the `packages/core` and `packages/render` diffs are empty (for new buildings, decor, outfits, quests, events).
- A decision gate does not count as passed without a written record (§4) and an ADR.

## 7. Dependencies

- `docs/00` §7.10, §10.2, §11.1 (Phase 14), §11.3.
- `docs/52` (1.0 scope, cuts), `docs/55` (2.0 and beyond, content strategy), `docs/59`, `docs/60`.
- `docs/25` (revenue model: Festival Pass, Pearls, Island Club), `docs/28` (events), `docs/29`, `docs/32`, `docs/33` (social, UGC, moderation), `docs/40` (cloud sync), `docs/42` (security), `docs/43` (analytics), `docs/45` (additional languages).
- `docs/64` (updating the store forms for the online era).

## 8. New constants (proposed)

| Constant | Value | Note |
|---|---|---|
| AS cap | 1.0: 25; 1.1: 28; 1.2: 32; 1.3: 36; 1.4: 40 | Product decision (plan §3.14, §10.2); parcel cap 1.0: 22, 1.1: 26, 1.2: 30, 1.3: 33, 1.4: 36 |
| 1.3 / 1.4 target time | ~month 12 / ~month 18 | Plan §10.2 |
| 1.1 / 1.2 building allocation | 1.1: Tailor, Harbor (with the Discovery Balloon), Museum, Art Studio; 1.2: Greenhouse, Photo Studio, Beach & Pool, Playground | Plan value accepted at G0; matches `docs/52` §8 and `docs/10` |
| 1.1 content increase | +60 decor, +30 character parts, +10 recipes, +15 quests | - |
| 1.2 content increase | +80 decor, +40 character parts, +15 recipes, +20 quests | - |
| 300-part baking limit (min device) | <= 1.5 s, peak additional memory <= 40 MB | Verified by a spike |
| Online decision: minimum wait | 60 days | Ç1 |
| Online decision: D30 | >= 6% | Ç2; D1 and D7 from plan G13 |
| Online decision: store rating | >= 4.3 | Ç3 |
| Online decision: revenue/cost ratio | >= 3 | Ç4 |
| Online decision: shipped offline releases | >= 2 | Ç9 |
| Re-evaluation if the gate is not passed | 90 days; shelved after 2 negative evaluations | - |
| Maximum Pearls accepted from the offline era | 100% of the total Pearls earnable in 1.0–1.2 (computed from content) | Anything above is clamped to the ceiling |
| Retention of the unselected save in a conflict | 30 days | Plan §7.5 |
| Violation-rate threshold for 1.6 | < 0.5% of published content are verified violations | Measured during the friend-circle period |
| 1.6 minimum wait | 6 weeks after the 1.5 general release | - |
| Server cost budget | <= USD 0.02 per monthly active player | `docs/57` item 68; verified against Firebase pricing in Phase 14 |
| Number of local profiles | 3 | `docs/57` item 107 |

**Contradictions in the plan that affect this file (closed at G0):**

1. K5 says "(v1.2) optional Island Club"; §3.9 says "after online launches"; §10.2 puts the Island Club in 1.6. Closed at G0: Island Club in 1.6 (membership includes cloud slots and monthly Pearls; requires a server) (this file is consistent).
2. Plan §12 and §14 say public discovery was postponed "to 1.2"; §10.2 says 1.6. Closed at G0: public discovery in 1.6; the submission-based weekly challenge in 1.6 (this file is consistent).
3. Plan §3.12 mentions the description field as "80 chars, v1.1"; a free-text surface that needs a server filter belongs to the online era. Closed at G0: the description field is tied to the online era (1.5) (this file is consistent).
4. Plan §4.11 lists Master Works among "what arrives in 1.1–1.2"; §10.2 puts Master Works in 2.0. Closed at G0: Master Works in 2.0 (`docs/55`); 1.2 brings only the 300-part budget (this file is consistent).
5. The G13 thresholds (D1, D7) can be read only from store dashboards without product analytics; the dashboards cover only users who opted in to sharing and may show no data for small samples. Closed at G0: nothing is sent in 1.0; the fallback metric is in §5 (this file is consistent).
