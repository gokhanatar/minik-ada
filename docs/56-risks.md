# 56 — Risks and Known Failure Surfaces

> Scope: 1.0 (all technical, design, performance, economy and UX risks, and 40 failure surfaces) | 1.1–1.2 (content growth risks) | online (1.5+) (sync, social/UGC risks; labeled "1.5") | 2.0 (large island, shared building).

## 1. Purpose and principles

- Two separate lists are kept:
  - **Risk register (§3):** uncertainties that could happen but have not happened yet and that threaten the product or the schedule. Each with probability, impact, mitigation, owner and trigger.
  - **Failure surface list (§5):** classes of failure the software will certainly encounter. Each with CAUSE / PREVENTION / DETECTION / RECOVERY (brief section 90). All 28 surfaces listed in the brief + 12 surfaces specific to this project.
- Order of priority: **make it impossible by construction > detect it automatically > recover gracefully.** "We will be careful" is not a measure.
- A single broken item cannot bring the game down (plan §7.8). Recovery always protects the player's effort: there is no silent deletion, no silent overwrite, no silent move.
- The risk register is live: it is updated on the weekly rhythm (Friday) and added to gate reports.
- Ownership is written as it really is: the team is the Product Owner + Claude Code. Every risk that needs a human decision, accounts, money, law, a physical device or human testing belongs to the Product Owner.

## 2. Decisions

| Decision | Which risk/failure class it eliminates at the root | Which new risk it introduces |
|---|---|---|
| K0 (offline 1.0) | Sync, accounts, moderation, server cost, online contact with children (in 1.0) | Device loss = island loss; no remote fixes; no product analytics (§3.9) |
| K1 (web stack) | Editor-blind development; UI/localization effort | iOS WebView memory ceiling, GC pauses, video recording, WebView fragmentation |
| K6 (parts + graph + budget) | Unlimited meshes, performance collapse | The "I can build anything" feeling stays limited |
| K7 (no-physics support) | Physics instability, loss of determinism | Freedom of cantilevers/overhangs is found "unrealistic" |
| K8 (integer coordinates) | NaN, drift, negative scale, corrupt coordinates, most of z-fighting | 1/16-cell resolution limit |
| K9 (command pattern) | Double write paths, stale state, undo inconsistency | Command log growth |
| K11, K12 (non-consumable products, no SDK) | Double delivery, server validation errors, data leaks | Piracy; scarcity of decision data |
| K13 (procedural art) | Style inconsistency, parts that do not fit, artist bottleneck | Cold/mechanical look; complexity of the fitting system; lifeless animation |
| K14, K18, K19 (4+, text-free, original icons) | Reading barrier; accidental purchase; store rejection | Icons not being understood; adults perceiving it as a "kids' game" |
| K15 (no timers) | Clock cheating, notification fatigue, selling time | Content consumed in a single session; weak reasons to return |
| K17 (Turkish) | Translation cost | Small first market |

## 3. Rules and flows

### 3.1 Scoring

| Scale | 1 | 2 | 3 | 4 | 5 |
|---|---|---|---|---|---|
| Probability (O) | < 10% | 10–25% | 25–50% | 50–75% | > 75% |
| Impact (E) | Loss of polish | A feature is delayed/shrunk | A phase slips >= 2 weeks, or a quality problem visible after release | Release slips >= 1 month, store rejection, or the revenue model collapses | Data loss, a child safety breach, or the project stops |

`Puan = O x E` (Score = Probability x Impact). 15 and above is **red** (handled one by one in the gate report), 8–14 **yellow**, 7 and below **green**.

### 3.2 Process

1. Every risk carries an ID (`TK`, `TS`, `PF`, `EK`, `UX`, `SU`, `CD`, `PS`, `UR`, `MH` + sequence number).
2. Every risk has a **trigger**: when it is observed, the risk is considered to have materialized and the recovery plan starts.
3. Weekly review: O and E are updated; for red risks, the mitigation work done that week is written down.
4. Gate reports: the risks tied to that gate (last column) are marked "closed / ongoing / materialized".
5. Adding a new risk is free; a risk is never deleted, it is marked "closed".

Owner abbreviations: **ÜS** = Product Owner, **CC** = Claude Code (implementation and automated verification), **Shared** = implementation by CC, decision by ÜS.

### 3.3 Technical risks

| ID | Risk | O | E | Score | Mitigation | Owner | Trigger / gate |
|---|---|---|---|---|---|---|---|
| TK-01 | The iOS WKWebView process memory ceiling is exceeded and the game is killed by the system | 3 | 5 | 15 | Strict memory budget (<= 450 MB), pooling, LRU asset unloading, cache flush on memory pressure events; Phase 1 spike; fallback: Godot 4 | Shared | G1: memory growth over 20 min or > 450 MB |
| TK-02 | Save corruption (partial write, corrupt bytes) | 2 | 5 | 10 | Atomic write (temp file -> flush -> rename), checksum, last 3 snapshots, 7-day backup, single-object quarantine, process-kill tests | CC | G2; any data loss report |
| TK-03 | Save migration corrupts an old save | 2 | 5 | 10 | Pure function chain, golden file test for every step, save archive from every version in CI | CC | Golden file test red |
| TK-04 | Blueprint backward compatibility breaks (asset changed/removed) | 3 | 3 | 9 | Permanent IDs, `deprecated` + `remap`, appearance-preserving legacy mesh, "load every Blueprint" bot | CC | Bot red |
| TK-05 | Android WebView version fragmentation: no WebGPU, WebGL2 bugs, old `Intl` | 4 | 3 | 12 | Capability check at startup, WebGL2 fallback, minimum WebView version, device matrix, clear message on unsupported devices | Shared | A device in the device matrix that does not start |
| TK-06 | Black screen after graphics context loss (going to background, memory pressure) | 3 | 3 | 9 | Context lost/restored events; all GPU resources can be rebuilt from recipe/cache | CC | Background/foreground cycle test |
| TK-07 | GC pauses cause frame hitches | 4 | 3 | 12 | Zero-allocation-per-frame target, object/vector pools, moving work to a worker | CC | Spikes > 50 ms in the frame time distribution |
| TK-08 | WebView storage (IndexedDB) is wiped | 3 | 4 | 12 | Saves only in Capacitor Filesystem; IndexedDB only as a cache | CC | - (by construction) |
| TK-09 | Procedural generation gives different results across platforms (floating point), the bake hash does not match | 3 | 3 | 9 | Recipe inputs are integers; generation output is quantized; golden hash tests on both platforms | CC | iOS/Android hash difference |
| TK-10 | The StoreKit 2 / Play Billing native plugin misbehaves in edge cases (pending, refund, Ask to Buy) | 3 | 4 | 12 | Single `Iap` interface, entitlements re-read from the store on every launch, sandbox edge scenarios, automated tests with a fake `Iap` | Shared | G10 |
| TK-11 | Video clip recording does not work in the WebView | 4 | 2 | 8 | Photo first; clip in 1.1 with a native plugin; if that fails, a "screen recording guide" | CC | 1.1 exit gate |
| TK-12 | App size grows (all content embedded) | 3 | 3 | 9 | Runtime generation from recipes + disk cache; size budget in CI | CC | Package size test |
| TK-13 | Generation/compilation time on first launch is long (shaders, meshes) | 3 | 3 | 9 | Pre-generated core set; lazy generation; progressive loading (terrain + far representation first) | CC | Cold start > 5 s (min device) |
| TK-14 | The web stack decision turns out wrong and a move to Godot is needed | 2 | 4 | 8 | Spike gate in Phase 1; core is pure TS and data schemas are portable; loss <= 2 weeks | ÜS | G1 fails |
| TK-15 | Saves from the offline period cannot be accepted by the server in 1.5 | 2 | 4 | 8 | `integrity` field and version vector written since 1.0; fake server contract tests | CC | 1.5 closed beta |
| TK-16 | Sync conflicts cause data loss (1.5) | 3 | 5 | 15 | No automatic merge; two cards, the player chooses; the unchosen one is kept as a backup for 30 days | CC | 1.5; conflict tests |
| TK-17 | A dependency update (Babylon, Capacitor, OS beta) breaks things | 3 | 2 | 6 | Versions pinned; test schedule during the OS beta period; visual regression | CC | New OS beta |
| TK-18 | Command log and save size grow | 2 | 2 | 4 | Log pruning after snapshots; size monitoring | CC | Save > §8 limit |

### 3.4 Game design risks

| ID | Risk | O | E | Score | Mitigation | Owner | Trigger / gate |
|---|---|---|---|---|---|---|---|
| TS-01 | Most players find the Creation Editor hard | 3 | 5 | 15 | Three tiers, Easy Build as default, 6 buttons, Inspiration board, open and modify; G5 and G8 playtests | Shared | G5, G8 (S1–S4) |
| TS-02 | Progress conflicts with freedom (the player makes ugly layouts "to unlock") | 2 | 4 | 8 | Liveliness Points (CP) come from variety, diminishing returns on copies, no zone bonus, progress only unlocks parts/tools | ÜS | Simulator: the most efficient strategy is placing copies |
| TS-03 | Endgame void | 3 | 3 | 9 | Conditional discoveries, notebook, weekly theme, seasons; Master Works and a second island in 2.0 | ÜS | Reviews from players who reach the Island Level (AS) cap |
| TS-04 | Scope explosion | 4 | 4 | 16 | Gates, add-remove rule, predetermined cut order (`docs/52` §3.5), scope lock at G9 | ÜS | Total 1.0 complexity > 260 |
| TS-05 | The "this is mine" feeling does not come in the first 10 minutes | 3 | 4 | 12 | Outfit choice in the first minutes, parcel and placement freedom, first Creation guided at minute 20–30 | Shared | G8 interview question 4 |
| TS-06 | In a timer-free design, content is consumed in a single session | 3 | 4 | 12 | Pacing through effort and thresholds: gather action, AS + research requirement, storehouse cap, CP from variety; the simulator checks the "finish in one session" extreme | Shared | G7 simulator; beta session lengths |
| TS-07 | Adult players perceive the game as a "little kids' game" | 3 | 3 | 9 | "Not childish; simple and elegant" art direction; Master Build depth; adult works in store images; Kids Category listing decision (plan §15 question 6) | ÜS | G8 interview question 8 |
| TS-08 | Without timers and notifications, reasons to return stay weak | 3 | 4 | 12 | Unfinished project reminder (in-game), silhouette of the next goal, conditional discoveries, embedded season calendar, Island Diary (1.1) | ÜS | G13: D7 < 15% |
| TS-09 | Free basic parts make the material economy meaningless | 2 | 3 | 6 | Materials for special part families, furniture, decor and buildings; material demand tracked in the simulator | CC | Simulator: material stock flat at the cap |
| TS-10 | An unsupported part not falling (being a ghost) feels strange to the player | 2 | 2 | 4 | Purple ghost + banner + one-tap fix; self-supporting "magic" parts | CC | G5 observations |
| TS-11 | Mini-games grow the scope or stay weak | 2 | 2 | 4 | Limited to 2; 4th in the cut order | ÜS | - |
| TS-12 | The story frame starts to steer the sandbox | 1 | 2 | 2 | Stories have 5 steps, optional; no quest requires a Creation | ÜS | - |

### 3.5 Performance risks

| ID | Risk | O | E | Score | Mitigation | Owner | Trigger / gate |
|---|---|---|---|---|---|---|---|
| PF-01 | Dense islands drop below 30 fps on the min device | 3 | 4 | 12 | Detail Points budget, baking, thin instances, chunk merging, far representation; synthetic island tests in CI | CC | < 30 fps at 5,000 objects |
| PF-02 | Chunk re-merging causes hitches during editing | 3 | 3 | 9 | Merging in a worker, spread over the frame budget, only dirty chunks | CC | Frames > 33 ms while editing |
| PF-03 | Baking takes long (150 parts; 300 in 1.2) | 3 | 3 | 9 | Worker; hashed bake cache; progress animation inside the 2–4 s celebration | CC | Baking > §8 limit |
| PF-04 | Shadow cost | 3 | 2 | 6 | Blob shadows on the min device; a single cascade fitted to the island bounds | CC | Budget test |
| PF-05 | Heating and thermal throttling (long session) | 4 | 3 | 12 | Adaptive quality, 30 fps power-saving mode, stop rendering in the background | CC | FPS drop in a 30 min run |
| PF-06 | Memory leak (long session, mode switches) | 3 | 4 | 12 | 30 min leak test in CI; resource counting on editor/island/photo switches; single-owner view lifetime | CC | Memory growth over 20 min |
| PF-07 | Single-mesh merged character + 8 NPCs + 3 animals exceed the skeleton budget | 2 | 3 | 6 | 6 skinned characters on the min device; the rest as frozen pose/imposter | CC | Budget test |
| PF-08 | DOM-based UI eats frame time (large catalog) | 3 | 3 | 9 | Virtualized list; <= 1,200 DOM nodes; closed panels are not rendered | CC | Frame drops while scrolling the catalog |
| PF-09 | Night lights (light-emitting objects) exceed the budget | 3 | 2 | 6 | Lights are not real light sources but emissive + blob; night light budget | CC | Night scene budget test |
| PF-10 | 10,000+ objects (2.0) | 3 | 3 | 9 | Far chunk streaming; spike at the 2.0 entry gate | CC | `docs/55` §3.3 |

### 3.6 Economy risks

| ID | Risk | O | E | Score | Mitigation | Owner | Trigger / gate |
|---|---|---|---|---|---|---|---|
| EK-01 | Coins (Sikke) inflation | 3 | 3 | 9 | Rising costs, rotating Market goods, theme skins; simulator accumulation output | CC | Simulator: average Coins/AS curve at 150% of target |
| EK-02 | Ad-free revenue is not enough | 3 | 4 | 12 | Revenue measurement in the soft launch; fixed costs low (server 0); if the target is missed, the content pack rhythm and (if online is opened) the club are brought forward; **never sell power** | ÜS | Revenue 3 months after G13 |
| EK-03 | A bottleneck material locks progress | 3 | 3 | 9 | Simulator bottleneck resource output and a "no progress for 48 hours" alarm; Coins -> material (daily limited) | CC | G7 |
| EK-04 | Content for sale alienates free players | 2 | 4 | 8 | Free share >= 50%; abilities and tools are not sold; the shop is not in the HUD | ÜS | "Pay-to-play" complaints in reviews |
| EK-05 | Refund / abuse (buy, use, refund) | 3 | 2 | 6 | Entitlements re-read from the store; items already placed with refunded content are not removed, but no new copy can be placed | CC | Refund rate |
| EK-06 | Serverless IAP is open to piracy | 4 | 2 | 8 | Accepted (single-player, no competition). Verified transactions on iOS, signature check on Android | ÜS | - |
| EK-07 | Grind wall (progress too slow in the late game) | 3 | 3 | 9 | Target: a meaningful unlock every 5–10 minutes; the simulator checks the upper end | CC | G7, beta |
| EK-08 | A 1.0 player reaches the AS cap before 1.1 | 4 | 2 | 8 | Overflow CP is stored; conditional discoveries and the notebook continue; 1.1 schedule; after AS 20 a novelty multiplier stops grinding | ÜS | Simulator: time to cap < 75 days (target ~day 90, `docs/24` §3.4) |
| EK-09 | Regional pricing and exchange rate volatility (Turkey) | 4 | 2 | 8 | Store price tiers are reviewed every three months; ban on deceptive discounts | ÜS | Exchange rate change > 20% |
| EK-10 | Pearls (İnci) (earned only) find nowhere to be spent in 1.0, or pile up and make their sale in 1.5 meaningless | 2 | 3 | 6 | The Pearls catalog is full in 1.0; total earnable Pearls are computed from content and capped | CC | Simulator Pearls accumulation |

### 3.7 UX risks

| ID | Risk | O | E | Score | Mitigation | Owner | Trigger / gate |
|---|---|---|---|---|---|---|---|
| UX-01 | Gesture conflict: camera movement and object moving get mixed up | 3 | 4 | 12 | Gesture state machine (5 rules): select first, threshold + delay, a second finger cancels | CC | G3 gesture test list; G8 S12 |
| UX-02 | The editor is crowded on small screens | 4 | 3 | 12 | Progressive unlocking; 320x568 dp smallest target; layout scan; contextual ring | CC | Layout scan; G5 |
| UX-03 | Menu depth, getting lost | 2 | 3 | 6 | 4 bottom buttons; crafting opens from the building; at most the depth in §8 | CC | G8 sticking points |
| UX-04 | A player who skips the tutorial gets lost | 3 | 3 | 9 | The single quest bubble always shows the next step; "bana her şeyi açıkla" ("explain everything to me") (1.2); empty state screens | CC | G8 |
| UX-05 | The finger covers the object | 4 | 2 | 8 | Drag with a 48 px offset; edge auto-scroll | CC | G4 |
| UX-06 | The reason for an invalid placement is not understood | 3 | 3 | 9 | Per-state color + animated pictogram + sound + haptics + one-tap fix | CC | G4, G8 |
| UX-07 | The inventory becomes unusable with thousands of objects | 3 | 3 | 9 | Picture categories, color/size filter, favorites and recently used shelves, virtualization | CC | 1.2 content scale |
| UX-08 | Notification fatigue | 1 | 2 | 2 | No notifications in 1.0; optional in the online period, at most 1 per day | ÜS | - |
| UX-09 | New content badges pile up (dot inflation) | 3 | 2 | 6 | Badges are gathered in one place | CC | - |
| UX-10 | Tablet landscape layout broken | 3 | 2 | 6 | Flexible layout; the layout scan includes tablet sizes; side panel 1.1+ | CC | Layout scan |
| UX-11 | The parent gate wears out adults, or children get past it easily | 3 | 3 | 9 | Randomly generated written/arithmetic question; a new question instead of a wait after a wrong attempt; staying open briefly within a session only in the parent area | Shared | A child gets past the gate in child tests |

### 3.8 Social and UGC risks

In 1.0 only SU-01, SU-02 and SU-03 apply; the others are for 1.5+ and are the reason public surfaces are postponed to 1.6.

| ID | Risk | O | E | Score | Mitigation | Owner | Trigger / gate |
|---|---|---|---|---|---|---|---|
| SU-01 | An inappropriate name (island, Creation) gets out through a share card | 3 | 3 | 9 | Local word filter; word picker in Kid Mode (no free text); external sharing behind the parent gate | CC | Filter test list |
| SU-02 | An inappropriate shape/text is made with parts or the Drawing Board and shared | 3 | 3 | 9 | In 1.0 only the system share sheet (parent gate); no public in-game surface | ÜS | - |
| SU-03 | Harmful/inappropriate content comes in through a Blueprint code/QR or a `.minik` file | 2 | 3 | 6 | Schema + budget + version validation on import; incoming names pass the local filter; import behind the parent gate | CC | Import fuzz tests |
| SU-04 | A stranger adult reaches a child (1.5) | 2 | 5 | 10 | Friendship only by side-by-side QR or a parent code; no free text and no chat; visitors cannot reach the host | ÜS | 1.5 safety review |
| SU-05 | Moderation workload exceeds one person (1.5–1.6) | 4 | 4 | 16 | Public surfaces in 1.6 and can be switched off by a flag; visible only to the owner until approved; rate limit; account age requirement | ÜS | Queue age exceeds the SLA |
| SU-06 | Creations with imitation, brand and copyrighted content (1.6) | 3 | 3 | 9 | Complaint/takedown process; brand list in the name filter | ÜS | Takedown request |
| SU-07 | Reaction harassment/spam (1.5) | 2 | 2 | 4 | Rate limit; blocking; only 8 ready-made stickers | CC | - |
| SU-08 | Abuse through mass reporting (1.6) | 2 | 3 | 6 | Report weight by account age; human review and appeal after automatic hiding | ÜS | - |
| SU-09 | A visit link leaks (1.5) | 2 | 3 | 6 | Unguessable, revocable link; default visibility friends only | CC | - |
| SU-10 | Griefing on a shared parcel (2.0) | 3 | 3 | 9 | Friends only, separate parcels, full undo | CC | - |

### 3.9 Risks of the offline launch

| ID | Risk | O | E | Score | Mitigation | Owner | Trigger / gate |
|---|---|---|---|---|---|---|---|
| CD-01 | Device loss, damage or deleting the app = island loss | 4 | 5 | 20 | The save is included in the operating system backup; `.minik` export/import; clear information in Settings ("Adan bu cihazda saklanır" ("Your island is stored on this device")); a gentle weekly "yedek al" ("make a backup") suggestion (in-game, points to the parent area) | Shared | DoD D08, D09; loss report |
| CD-02 | No remote kill switch or balance tuning; every fix needs a store update | 4 | 3 | 12 | Closed beta; economy simulator; expedited review rehearsal; risky features behind local flags with a safe default | Shared | P0 after release |
| CD-03 | No product analytics; decisions are made with little data | 5 | 3 | 15 | Store metrics, store crash dashboards, closed beta, child and adult playtests, voluntary diagnostics file | ÜS | "Not enough data" at G13 and at the online decision gate |
| CD-04 | Serverless IAP piracy | 4 | 2 | 8 | Accepted (see EK-06) | ÜS | - |
| CD-05 | Accepting offline saves at the move to online | 2 | 4 | 8 | `integrity` + plausibility check + contract tests (see TK-15) | CC | 1.5 |
| CD-06 | Abuse of event windows, daily limits and the weekly theme by changing the device date | 4 | 1 | 4 | Since there are no timers, the gain is small; accepted. Monotonic day counter for a date set back (it never goes back from the latest date seen) | CC | - |
| CD-07 | Crash data shows up late and incomplete in store dashboards | 4 | 2 | 8 | On-device diagnostics log; beta group; `diagnostics()` output of every system and a support code | CC | No dashboard data |
| CD-08 | OS backup is off or the quota is full; the player thinks they have a backup | 3 | 4 | 12 | The date of the last successful export is shown in Settings; the OS backup is not relied on, export is suggested | CC | - |
| CD-09 | Siblings sharing the same device spoil a single island | 3 | 2 | 6 | 1.0: named snapshot backups; 1.1: multiple local profiles | ÜS | Reviews |
| CD-10 | When the embedded event calendar ends (if no new version ships), there are no events left | 2 | 2 | 4 | The calendar loops yearly; Memento Shop (1.2) | CC | - |

### 3.10 4+ and procedural art risks

| ID | Risk | O | E | Score | Mitigation | Owner | Trigger / gate |
|---|---|---|---|---|---|---|---|
| PS-01 | Children do not understand the icons | 3 | 4 | 12 | Child recognition test gate (>= 4 of 5 children), icon dictionary (one concept, one icon), the action icon acts out the action | Shared | G2, G8 S10 |
| PS-02 | Procedural models look cold/mechanical | 3 | 4 | 12 | Style validator (bevel, asymmetry, chubbiness, palette); Product Owner style approval at G2 | ÜS | G2, G8 S11 |
| PS-03 | The fitting (full fit) system is more complex than estimated | 4 | 4 | 16 | Proof with 30 parts in the vertical slice; content is not grown without proof; only one R = 5 work item at a time | CC | G6 |
| PS-04 | A 4-year-old and an adult cannot meet in the same editor | 3 | 4 | 12 | Easy Build as default; depth is progressive; the two groups are tested separately | Shared | G5, G8 |
| PS-05 | Animation from code stays lifeless | 3 | 3 | 9 | Squash and stretch, phase-based loops; evaluation at G6; if needed, outside help for animation only | ÜS | G6 |
| PS-06 | In the text-free build, some flows stay dependent on text | 3 | 3 | 9 | `empty` language pack in CI; the first-60-minutes bot runs text-free | CC | DoD D19 |
| PS-07 | Not enough participants are found for the child playtest | 3 | 3 | 9 | Participant list in Phase 5; backup participants | ÜS | < 5 approved children at the end of Phase 7 |
| PS-08 | Voice guidance recordings cannot be produced or are of low quality | 3 | 2 | 6 | Guidance is optional; everything must be understandable when it is off; number of short sentences limited | ÜS | Phase 8 |
| PS-09 | The emoji/symbol ban is broken in content production | 2 | 2 | 4 | Lint: forbidden Unicode ranges break the build | CC | CI |
| PS-10 | The motor skills of 4–6-year-olds are not enough for two-finger gestures | 4 | 2 | 8 | A one-finger/button equivalent for every two-finger gesture; 64 dp core buttons; tap-to-pick, tap-to-drop | CC | G8 |
| PS-11 | A recipe update changes the appearance of old Creations | 3 | 3 | 9 | `ver` in the recipe; a change that alters appearance counts as a new version, the old version stays as legacy | CC | Visual regression test |

### 3.11 Production, store and legal risks

| ID | Risk | O | E | Score | Mitigation | Owner | Trigger / gate |
|---|---|---|---|---|---|---|---|
| UR-01 | One-person team: illness, burnout, schedule slip | 3 | 4 | 12 | Gates; weekly rhythm; the main branch always works; knowledge recorded in docs and ADRs | ÜS | Gate deviation > 2 weeks |
| UR-02 | Lack of test devices (min class) | 3 | 4 | 12 | 1 Android + 1 iPhone min-class device before the spike (plan §15 question 3) | ÜS | G1 cannot be done |
| UR-03 | Silent errors in AI-generated code/content | 3 | 3 | 9 | Failing test -> implementation order; property-based tests; content and style validators; verification with screenshots in the browser preview | Shared | CI |
| MH-01 | Store rejection (Kids Category / Families policies) | 3 | 4 | 12 | `docs/64` checklist; no data collection; parent gates; review notes | ÜS | Review result |
| MH-02 | Developer account, tax and agreements not ready | 3 | 4 | 12 | Started in Phase 9 (plan §15 question 4); the paid apps agreement is required for IAP | ÜS | No account at the start of Phase 10 |
| MH-03 | Game name/trademark conflict | 3 | 3 | 9 | Name and domain research in Phase 0 (plan §15 question 7); code name `minik` everywhere | ÜS | - |
| MH-04 | Policy change (store, children's data legislation) | 3 | 3 | 9 | Collecting no data is the safest position; reading the current policy before release | ÜS | Policy announcement |
| MH-05 | Play's closed testing requirement for new developer accounts lengthens the schedule | 3 | 2 | 6 | Closed testing merged with Phase 12; account opened early | ÜS | - |

### 3.12 Highest-scoring risks (red)

| Rank | ID | Score | Summary | Gate |
|---|---|---|---|---|
| 1 | CD-01 | 20 | Device loss = island loss | D08, D09 |
| 2 | TS-04 | 16 | Scope explosion | G9 |
| 3 | PS-03 | 16 | Complexity of the fitting system | G6 |
| 4 | SU-05 | 16 | Moderation workload (1.5+) | Online decision gate |
| 5 | TK-01 | 15 | iOS WebView memory ceiling | G1 |
| 6 | TS-01 | 15 | Editor found hard | G5, G8 |
| 7 | CD-03 | 15 | No product analytics | G13 |
| 8 | TK-16 | 15 | Sync conflict (1.5) | G14 |

Headings required by section 111 of the brief: biggest technical risks §3.3, game design §3.4, performance §3.5, economy §3.6, UX §3.7, social/UGC §3.8.

## 4. Data

Risk register (file updated weekly):

```json
{
  "id": "PS-03",
  "category": "procedural_art",
  "title": "Complexity of the fitting system",
  "probability": 4,
  "impact": 4,
  "score": 16,
  "owner": "claude_code",
  "mitigation": ["proof with 30 parts in the slice", "single R5 work item rule"],
  "trigger": "G6 fit test does not get down to 0 errors",
  "gate": "G6",
  "status": "open",
  "history": [{ "date": "2026-10-02", "probability": 4, "impact": 4, "note": "first entry" }]
}
```

Diagnostics record of failure surface events (local ring buffer; no network sending; field names follow the plan §7.9 rule):

```json
{
  "event": "save_object_quarantine",
  "surface": "H11",
  "session": "anon",
  "build": "1.0.0",
  "as": 12,
  "deviceTier": "min",
  "detail": { "reason": "scale_out_of_enum", "uid": 4821, "assetId": "deco.garden.bench_01" }
}
```

`detail` contains no free text and no personal data. Schema in `docs/43`; quarantine area in `docs/39`, `docs/47`.

## 5. Failure states

### 5.1 The 28 failure surfaces in section 90 of the brief

| # | Surface | CAUSE | PREVENTION | DETECTION | RECOVERY |
|---|---|---|---|---|---|
| H01 | Clipping (interpenetration) | Objects overlap as solids; clothing goes into the body or into other clothing; the camera goes inside a wall | The validator does not write an `INTERSECTING` candidate to state; the collision matrix allows controlled interpenetration through `overlapClass` (decor-decor <= 40%). Clothing is an offset shell of the body surface; layer order is fixed; skin is masked. Obstacles between the camera and the selected object are faded | QA bot "every object x every rotation"; CI fit test (pairwise combinations x 20 poses, negative distance = failure); collision scan on load | On load, an object overlapping as a solid is not quarantined; it is left **in a warning state** and "en yakın geçerli konuma kaydır" ("move to the nearest valid position") is suggested; a faulty clothing part falls back to the default part + diagnostics |
| H02 | Z-fighting | Two coplanar surfaces are drawn at the same depth | The integer sub-grid (K8) keeps surfaces apart; 4 fixed layers for floor covering, rug, object and hanging items; inner and coplanar faces are culled during baking; near/far planes tight to the island for the narrow FOV | Creation Health: coplanar face detection; visual regression tests | One-tap suggestion "1 birim ötele" ("offset by 1 unit"); automatic culling during baking |
| H03 | Floating objects | The part touches no surface; the support below was deleted; the terrain was lowered | `FLOATING` and `UNSUPPORTED` candidates cannot be confirmed; support = reachability in the ground connection graph; intentional flying parts are `selfSupported` | Incremental support validation (only the changed component); full scan on load | Detached parts do not fall and do not disappear: purple ghost + banner ("Geri al / Yere indir / Destek ekle" ("Undo / Put on ground / Add support")). On a terrain change, objects on top are set on the new height or the operation is blocked in the preview |
| H04 | Broken snapping | Socket types do not match; the snap target jitters (switches back and forth between two candidates); socket position wrong on a scaled part | Socket type table is data; fixed priority order (socket -> surface -> guide -> grid -> free); hysteresis (threshold for switching to a new target); sockets are generated from the recipe and recomputed with scale | Content validator: socket consistency; QA bot tries every socket pair; property-based test: the snap result is always on the sub-grid | The magnet can be turned off; if snapping fails, the candidate stays a ghost in a free position and is not written to state |
| H05 | Impossible rotations | With free pitch/roll, the footprint and interaction point become meaningless | Rotation step and axes in asset metadata; yaw free, pitch/roll 90° only on primitive parts; angle is an integer in 1° steps | Schema: a disallowed axis field is rejected; QA bot | On load, an invalid angle is rounded to the nearest allowed step + diagnostics; the object does not go to quarantine |
| H06 | Negative scale | A mirror operation done with negative scale; tampered save | Scale is an enum step (0.25–3.0); negative and 0 do not exist in the schema. Mirroring is a separate `mirror` flag, not the sign of the scale | Zod schema validation on load and on import | Object with invalid scale goes to quarantine; the island loads |
| H07 | NaN transforms | Floating-point division, normalizing a zero-length vector | Only integer fixed-point in state (K8); floating point only on the render side and never written back to state | Property-based test invariant "no NaN"; integer check before a command is applied | The command is rejected (not written to state); if NaN is seen on the render side, the view is rebuilt from state |
| H08 | Corrupted coordinates | Corrupt save, overflow, position outside the island, unit difference from an old version | Coordinate range limited in the schema; position checked against the island bounding box on every command; unit conversion in migrations covered by golden tests | Plausibility scan on load (is it inside an open parcel); checksum | An object outside the island is moved to the Recycle Bin with the label "kurtarılan" ("recovered"); a calm notice to the player |
| H09 | Giant object scaling | No scale limit, or successive scaling accumulates | Scale classes (FREE 0.25–3.0, LIMITED 0.75–1.5, FIXED 1.0); scale is an absolute value, multipliers do not accumulate; Creation size box 8x8x12 | Schema; budget: collision and footprint are recomputed with scale and rounded up | An out-of-range value is clamped to the nearest limit + diagnostics |
| H10 | Infinite zoom (in/out) | No limit on the pinch gesture; distance goes to 0 or to infinity | Distance clamped between 3 m and "whole island + 15%"; tilt 15°–80°; target inside the island bounding box; camera height >= terrain + 0.5 m | Camera unit tests; gesture fuzz test | The compass button resets the camera; if an invalid camera state is loaded, it returns to the default |
| H11 | Invalid save data | Partial write, disk error, manual tampering, out-of-schema field | Atomic write; checksum; Zod schema; plausibility check | Checksum + schema + plausibility at startup | Order: newest snapshot -> roll forward from the log -> the one before -> daily backup -> recovery screen (support code + raw file export). A single corrupt object goes to quarantine |
| H12 | Duplicated items | Double tap, partial operation, resource duplication through undo/redo, repeated import | The only write path is a command; commands are atomic (resource deduction + object addition together). The inventory is a "recipe + material" model with few stock counts; purchases are non-consumable and ownership is binary | Property-based invariant: `undo(do(x)) = x`; resource totals are preserved; duplication loop test with 100% refund on removal | The plausibility check clamps an impossible amount to the cap; on an object `uid` collision, the second one gets a new `uid` |
| H13 | Race conditions | Two async jobs writing to the same state (worker result, autosave, lifecycle event) | State changes only on the main thread, in order, through the command queue; workers return a **result**, not state, and the result carries a version tag | Counter of results with stale version tags; deterministic replay tests | A stale result is discarded and the job is re-queued |
| H14 | Async conflicts | The Creation changes while baking runs; an object is deleted while its asset loads; two panels request the same resource | Every async job carries a cancellation token + the target's version; on completion it checks whether the target is still the same | Cancelled/stale job counter; fault injector | The old job is cancelled, the new one starts; a placeholder is shown |
| H15 | Cloud conflicts — 1.5 | Two devices sync with diverged saves | Per device `(deviceId, seq)`; version vector; no automatic merge | Server version vector comparison | Two cards side by side (AS, play time, last change, thumbnail); the player chooses; the unchosen one is kept as a backup for 30 days. Never a silent overwrite |
| H16 | Memory leaks | Unreleased GPU resources, a growing cache, listeners not removed | Single-owner resource lifetime; counting on mode switches; LRU-capped caches; pooling | 30 min leak test in CI; live resource counters in the debug menu | On a memory pressure event, cache flush and quality reduction; as a last resort, rebuilding the view from state |
| H17 | Retain cycles | Their counterpart in the web stack: views kept alive by closures and event subscriptions; two-way references between a Svelte component and a Babylon object; strong reference cycles in a native plugin | Subscriptions use the "subscribe -> return a cancel function" pattern and are tied to the component lifetime; render objects are given to the UI by ID, not by reference; weak references in native plugins | Test of live view/subscription counts after a mode switch; heap snapshot comparison | A counter deviation is an error in development builds; in release, bulk cleanup on mode switches |
| H18 | Object reference errors | Reference by `uid` to a deleted object (group member, quest target, NPC target, module reference) | References by `uid`/ID; the delete command clears linked references in the same command; if a module is deleted, the works that use it keep the baked copy | Reference integrity check on load and after every command (every command in development builds, on load in release) | A dangling reference is dropped; the NPC picks a new target; the quest condition is re-evaluated |
| H19 | Stale UI | The UI keeps a local copy; misses events | The UI only reads selectors and holds no state; every panel is built from state when opened | Playwright: UI value after a command = selector value | The panel is rebuilt |
| H20 | Stale inventory | Material counts, entitlements or the recipe list go stale in a cache; the catalog is not updated after a purchase | The inventory is derived from a single source (state); an entitlement change emits an event; the store `Transaction.updates` / `queryPurchases` result is bound to the same event | Test: catalog after purchase/refund/restore | Entitlements are re-read from the store at startup and on returning to the foreground |
| H21 | Race conditions during placement | Autosave, a second finger, going to background, chunk re-merging or an AS increase while a drag is in progress | The candidate is not written to state; it is a ghost; confirmation is a single command and validation is done **again** at the moment of confirmation; a second finger cancels the active gesture; a lifecycle event cancels the ghost | Gesture state machine test list; "X during placement" scenarios (device rotation, background, low memory) | The ghost is cancelled, the object stays in its old place; the player loses nothing |
| H22 | Animation state errors | A new request in the middle of a transition; an object is removed while the character is at its interaction point; the app closes during an upgrade animation | State (logic) and view (animation) are separate: the command is applied immediately, animation is only presentation; every clip can be interrupted and has a defined return to a neutral pose | Animation state machine tests; "close during animation" scenario | At startup the view is built from state (the building is already at the new level); the character is moved to the nearest walkable cell |
| H23 | Missing assets | Package missing/corrupt; ID removed; old Blueprint in a new version | IDs are never deleted; `deprecated` + `remap`; manifest hash; content validator reference integrity | Loader: unresolved ID counter; "load every Blueprint" bot | Order: same version -> remap -> appearance-preserving legacy mesh -> gray placeholder + "miras parça" ("legacy part") label. No silent deletion |
| H24 | Missing localization | Key added, no translation; placeholder mismatch; glyph missing in the font | Ban on embedding text in code (lint); validator: missing/extra keys, placeholders, ICU syntax, maximum length, missing glyphs | CI validator; layout scan (5 language packs) | At runtime a missing key falls back to Turkish; if that is missing too, the icon stands alone (the interface is complete without text); a visible marker in development builds |
| H25 | Incorrect safe areas | Notch, Dynamic Island, home indicator, rounded corners; WebView `viewport-fit` missing | CSS `env(safe-area-inset-*)`; the whole layout is flexible; bottom buttons above the indicator | Layout scan: 6 screen sizes + device frame masks; real device checklist | "Edge margin" slider in Settings (accessibility) |
| H26 | Device rotation issues | Orientation change on a phone; rotation in the middle of a drag on a tablet | Phone locked to portrait (K2); on tablets, rotation cancels the active gesture, the layout is recomputed, the camera target is kept | Scenario: "device rotation during placement (tablet)" | Ghost cancelled; panel state kept |
| H27 | Interrupted purchases | Network outage, app closing, Ask to Buy / pending payment, delayed response | Products are non-consumable; ownership is read from the store; `Transaction.updates` listener; acknowledge within 3 days on Play | Reconciliation at startup and on returning to the foreground; sandbox edge scenarios | "İşleniyor" ("Processing") state; content unlocks when confirmation arrives; no double delivery; "Satın alımları geri yükle" ("Restore purchases") button |
| H28 | Interrupted saves | App/device shutting down, full disk, the operating system kills the process | Temp file -> flush -> rename; command log is append-only; space check before writing | Process-kill injection at every write step (CI); detection of a partial temp file at startup | The partial temp file is discarded; the last valid snapshot + the log is rolled forward; at most the last few commands are lost. On low disk the thumbnail cache is flushed, persistent HUD icon |

### 5.2 Additional failure surfaces specific to this project

| # | Surface | CAUSE | PREVENTION | DETECTION | RECOVERY |
|---|---|---|---|---|---|
| H29 | Graphics context loss | Background, memory pressure, driver | All GPU resources can be rebuilt | Context events; background/foreground cycle test | The view is rebuilt from state; the player sees a loading animation |
| H30 | Bake worker failure | Not enough memory; the worker crashes; timeout | Part budget; memory cap in the worker | Timeout; error event | The Creation is shown from its part list (unbaked); retry; the source is always kept |
| H31 | Corrupt/malicious Blueprint code or `.minik` file | Manual editing, partial copying, out-of-budget content | Schema + budget + version + hash validation; size cap; decompressed size limit against decompression bombs | Import validator; fuzz tests | Reject + show the reason with pictures; for a partly valid Blueprint, "partial load + report"; the current island is backed up automatically before import |
| H32 | Device date/time zone change | The player changes the date; travel | No timers; the date is used only for event windows, the daily suggestion and the weekly theme | Monotonic day counter: flag if the date goes back from the last seen date | The window is computed from the last seen date; no penalty |
| H33 | Low disk | Device full | Space check before writing; disk budget (Blueprint slots, backups, thumbnail cache) | Write error | Flush the thumbnail cache, reduce old daily backups, clear warning; persistent HUD icon if a save is skipped |
| H34 | Memory pressure | System warning | Budget; LRU | Lifecycle event | Lower quality, flush cache, release far chunks |
| H35 | Fit error (new part x old part) | New clothing collides with an old accessory | Parts are generated from body measurements; coverage rules | CI: a new part is tested against all existing parts | The part is not released; on an unresolvable collision at runtime, the lower-priority part is hidden |
| H36 | Missing or ambiguous icon | No icon for a new concept; the same icon for two concepts | Icon dictionary validator | CI | The build breaks; in release, a neutral "unknown" pictogram (single, defined) instead of the missing icon |
| H37 | Remap cycle or broken remap | A `remapTo` chain loops back to itself or points to a non-existent ID | Content validator | CI | The build breaks |
| H38 | Stale entitlement cache (offline) | A refunded product is still unlocked while offline | Re-reading from the store at startup and on foreground | Entitlement difference | Updated when online; placed items are not removed, no new copy can be placed |
| H39 | Local name filter leak | New forms of swearing, spelling tricks | Normalization (Turkish ı/i, look-alike characters, spaces/dots); word picker in Kid Mode | Filter test list | The filter list is refreshed with updates; name reset from the parent area |
| H40 | Unsupported device | Old WebView, little memory, no WebGL2 | Store device exclusion; capability check at startup | Check fails | Clear message (icon + short text), not a crash |

## 6. Test and acceptance criteria

- For each of H01–H40 there is at least one automated test or a defined manual scenario; the mapping is kept in `docs/49` and `docs/50`. A failure surface without a test is not accepted at G12.
- Property-based invariants (plan §9): no NaN, no out-of-bounds objects, no invalid state saved, `undo(do(x)) = x`, save -> load -> save byte-identical, resources can never be negative.
- Fault injector scenarios (debug menu): process kill, corrupt bytes, full disk, memory pressure, context loss, delayed purchase response, worker crash, corrupt Blueprint code.
- Risk register: every gate report states the status of the risks tied to that gate; a gate is not passed until the mitigation work for open red risks is done.
- Release criterion: for every open red risk (score >= 15) there is either proof of mitigation or written acceptance by the Product Owner (ADR).
- Diagnostics: every recovery path of the H surfaces writes an event to the local diagnostics log; the support code screen shows the latest events, in the number set in §8.

## 7. Dependencies

- `docs/00` §7.8, §9, §14 (principles, testing, risk headings).
- `docs/15` (validator, support graph, scale and rotation rules), `docs/18`, `docs/19` (camera, gestures), `docs/12`, `docs/13` (fitting), `docs/37`, `docs/38` (performance, memory), `docs/39`, `docs/40`, `docs/41` (save, sync, offline), `docs/42` (security), `docs/24`, `docs/25` (economy, revenue), `docs/33` (moderation), `docs/45` (localization).
- `docs/49`, `docs/50`, `docs/51` (testing, QA, fault injector).
- `docs/52` (cut order), `docs/53` (G8 criteria), `docs/54` (online decision gate), `docs/64` (store risks).

## 8. New constants (proposal)

| Constant | Value | Note |
|---|---|---|
| Risk score thresholds | red >= 15; yellow 8–14; green <= 7 | - |
| Risk ID prefixes | TK, TS, PF, EK, UX, SU, CD, PS, UR, MH | Here the EK prefix means "economy risk"; the EK feature IDs in `docs/59` have two digits and no hyphen (`EK01`), risk IDs have a hyphen (`EK-01`) |
| Failure surface ID | H01–H40 | H01–H28 in the brief's order |
| Allowed decor-decor overlap | <= 40% of volume | Plan §4.3 |
| Snap hysteresis | 4 px of extra approach to switch to a new target | Magnet radius 12 px (plan) |
| Save size alarm | snapshot > 2 MB | 10,000 objects x ~40 bytes + Creations; verified against `docs/39` |
| Import size cap | Blueprint code <= 16 KB; `.minik` <= 8 MB; decompressed size <= 32 MB | Decompression bomb protection |
| Bake timeout | 3 s for 150 parts (min device) | If exceeded, unbaked display |
| Stale worker result | discarded if the version tag does not match | - |
| Number of events on the support code screen | last 50 diagnostics events | - |
| Maximum menu depth | 3 levels (bottom button -> panel -> detail) | - |
| Monotonic day counter | if the date goes back, the last seen date is used | - |
| Weekly "yedek al" ("make a backup") suggestion | after 7 game days have passed and the island has changed since the last export; can be skipped; leads to the parent area | It is not a notification |
