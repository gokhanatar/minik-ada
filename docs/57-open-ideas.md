# 57 — Items Not in the Brief (Missing Ideas)

> Scope: 1.0 | 1.1-1.2 | online (1.5+) | 2.0 and long term — each item's stage is on its own row.

## 1. Purpose and principles

- Section 105 of the brief asks for at least 100 design, technical, UX, economy, social, performance, content, revenue, accessibility, security and QA topics that the brief does not mention explicitly, with five fields written for each: **(1) what it is, (2) why it matters, (3) stage, (4) technical impact, (5) player impact.**
- All 104 items in plan §13 are expanded here with the five fields; the numbers match the plan (1-104).
- Items that conflict with decisions the plan locked later (K0 offline 1.0, K15 no timers, K14 4+, K12 serverless) have been **updated**; the changes are listed in a single table in §3.1.
- Items 105-120 are added in this file. Criterion: each must be a real risk, opportunity or missing system; no item is added just to fill the count.
- Stage notation: **version** (1.0, 1.1, 1.2, 1.5, 1.6, 2.0, UV = long term) + the brief's class (**M** = MVP, **S** = post-MVP, **G** = future). 1.0 = M; 1.1-1.6 = S; 2.0 and UV = G.
- If an item is the subject of another document, it is only summarized here with a reference to that document.

## 2. Decisions

| Decision | Effect on this list |
|---|---|
| K0, K12 | Items that need a server (41, 55, 57, 58, 65-69, 81, 84-89) moved to 1.5 or later; their 1.0 counterparts (UI, schema field, local version) are written separately. |
| K14 | The age question (81) was removed from 1.0; items related to the parent gate and Kid Mode were pulled into 1.0 (the spending limit of 21, 78). |
| K15 | No item relies on timers; 48 addresses the timer-free design's own risk. 20 (break suggestion) is not a game timer. |
| K17 | 93 (Turkish letter rules) is 1.0; 94 (CJK/Arabic fonts) is 1.0 as infrastructure, the real pack when the language is added. |
| K13, K19 | 101 (style consistency check) is a mandatory gate for 1.0; new items 109-112 address the side effects of procedural generation. |
| K20 | 3, 9, 10, 16 are the items that keep creativity free and penalty-free; none of them is sold. |

## 3. Rules and flows

### 3.1 Items that conflict with plan decisions and were updated

| # | As in plan §13 | Conflict | Updated version |
|---|---|---|---|
| 4 | Island Diary, S | Plan §3.16 says "Island Diary first page" on day 7 | 1.1 (S). In 1.0 its counterpart in the day-7 flow is photo mode and the Notebook's Creations page |
| 7, 8 | NPC reactions and interaction point assignment, S | Plan §4.11 counts the "living work" in the 1.0 list | 1.1 (S), feature YR19. In 1.0 the interaction points of ready-made objects work |
| 20 | Break suggestion, Kid Mode, S | In 1.0 everyone is under Kid Mode protection | 1.1; for everyone, can be turned off from the parent area; shows no timer |
| 21 | Parent panel: time, spending, social summary, S | The social summary needs a server; plan §3.9 puts the spending limit in 1.0 | Split into three: spending limit 1.0; local time summary 1.1; social summary 1.5 |
| 41 | Offline/sync status indicator, M | No sync in 1.0 | 1.0: a **save status** indicator only; sync indicator 1.5 |
| 55 | Manifest + delta download + hash, M | No downloads in 1.0 | 1.0: manifest + hash (packs inside the app); delta download 1.5 |
| 57 | Remote config + flags + kill switch, M | No server in 1.0 | 1.0: local flags (`flags.json`); remote config and kill switch 1.5 |
| 58 | Forced update / minimum version gate, M | No remote version information | 1.0: an old app that sees a newer save shows a read-only warning; version check on import. Minimum version gate 1.5 |
| 65 | Deep links, S | Visit links need a server | 1.5 |
| 66, 67, 68 | Server schema migration, idempotent operations, cost budget, M | No server in 1.0 | 1.5. In 1.0 only preparation: ADR draft, `opId` in commands, contract tests |
| 69 | Redundant region and disaster recovery, S | - | 1.5 (G14 exit criterion) |
| 73 | Family sharing, S | Plan §9 counts family sharing in the 1.0 purchase tests | 1.0 (iOS only; Google Play does not add in-app products to the family library) |
| 76 | Share of free content, S | 1.0 has 1 embedded event | A content validator rule from 1.0 onward |
| 77 | Inflation monitoring dashboard, S | No live data | 1.0: simulator output; live dashboard 1.5 (if analytics is turned on) |
| 78 | Spending cap warning, S | Plan §3.9 counts the monthly spending limit setting in 1.0 | 1.0: monthly spending limit; revenue distribution monitoring 1.5 |
| 79 | "Time-limited" entitlement cache, M | 1.0 products are non-consumable | 1.0: the cache has no expiry and is refreshed from the store on every launch; a time-limited cache only for membership (1.6) |
| 81 | Collecting the age band, M | K14: no age question in 1.0 | 1.5 (in the account flow, by the parent) |
| 82 | Data inventory, M | No data leaves the device in 1.0 | 1.0: the inventory is nearly empty but written down; it grows in 1.5 |
| 84-89 | UGC moderation, reports, queue, brigading, links, reaction rate limit, S | - | Versions clarified: 86, 88, 89 = 1.5; 84, 85, 87 = 1.6 |
| 96 | Beta feedback button, M | No network sending | 1.0: the button produces a file; sent manually through the system share sheet behind the parent gate |
| 100 | Plan if the game shuts down, G | Offline mode is already 1.0 itself | Guarantee 1.0; shutdown process UV (`docs/55` §3.7) |
| 104 | Incident response handbook, S | - | 1.0: patch process and save corruption section; server section 1.5 |

### 3.2 Design (1-25)

| # | Item | What it is | Why it matters | Stage | Technical impact | Player impact |
|---|---|---|---|---|---|---|
| 1 | Island shape customization | Any neighboring parcel on the border can be unlocked; the island can be long, L-shaped, ring-shaped | The cheapest source of uniqueness: two islands with the same content look different | 1.0 (M) | The island boundary is not convex; the camera bounding box, chunk list and shore transitions are computed for an arbitrary parcel set | "My island doesn't look like anyone else's" |
| 2 | Diminishing CP for copy spam | The first placement of an object gives full CP, the next 3 copies diminishing, after that 0 | Stops the optimizer player from uglifying the island with 50 identical benches | 1.0 (M) | CP calculation needs a per-object-type counter; rule in the simulator | Variety is rewarded; copies are not forbidden, they just give no points |
| 3 | 100% refund on removal | A removed object returns all its materials | If rearranging is punished, players avoid experimenting | 1.0 (M) | The remove command is the exact inverse of placement; duplication loop test (H12) | Try, break, rebuild without fear |
| 4 | Island Diary (updated) | An archive of photos of the island automatically taken from the same angle over time; day 1 and day 30 side by side | Attachment and sharing; also valuable for the endgame | 1.1 (S) | Off-screen low-res render; disk quota; thumbnail directory in the save | A sense of "look how far I've come" |
| 5 | Separating stash from delete | "Stash" (Sakla) returns the object to the inventory; "delete" sends it to the Recycle Bin | Accident prevention; two different intents, two different icons | 1.0 (M) | Two commands; Creations are stashed as Blueprints | No accidental loss |
| 6 | Layout presets | 2 backup layout slots for the island: save the current layout, try another one, switch back | Courage for big rearrangements | 1.1 (S) | Snapshot of the island object list; material accounting must stay consistent across slot changes | "My winter layout" and "my summer layout" |
| 7 | Visitor NPCs reacting to Creations (updated) | Residents stop in front of the player's Creation, look at it, cheer | The Creation is appreciated; desire to create again | 1.1 (S) | Creation tag in NPC target selection; reaction clips | What they made gets noticed |
| 8 | Assigning interaction points to Creations (updated) | A seat, light or sound point is added to a Creation; residents use it | The Creation stops being decor and gains a function | 1.1 (S) | `interactionPoints` in the Creation schema; reachability check in pathfinding; kept separate during baking | An NPC sits on the bench the child made |
| 9 | Saving part color palettes | The player names and saves a chosen set of colors | Theme consistency; speed | 1.0 (M) | Palette list in the save; small data | The same colors ready in every Creation |
| 10 | Eyedropper tool | Tap an object to pick up its color or part type | Speed; "one just like this" | 1.0 (M) | Selection ray + color channel read | Copying without searching menus |
| 11 | Zone brush | Scatters small plants such as flowers/grass with a brush | Placing dense decor one by one is tedious; also a single "scatter" record instead of thousands of objects | 1.1 (S) | Scatter = seeded procedural distribution, counts as a single object; instanced | A field of flowers in one drag |
| 12 | Line-drag for paths/fences | Automatic run between start and end points | Placing them one by one is tedious | 1.0 (M) | A single compound command (single undo); validation along the line | Quick paths and fences |
| 13 | Automatic corner joins | Fences/walls/paths pick a corner, T or end piece based on neighbors | Visual coherence; no hunting for corner pieces by hand | 1.0 (M) | Variant selection from a neighbor mask; updated when a neighbor changes | Fences that look right |
| 14 | Automatic water-edge and shore transitions | Automatic edge patterns between ground paint and water | Terrain beauty; no impossible geometry | 1.0 (M) | Marching-squares-like pattern set; chunk regeneration | Natural-looking shores |
| 15 | Night budget for light-emitting objects | A separate budget for objects that light up at night | Real light sources are expensive on mobile; atmosphere is valuable | 1.0 (M) | Fake lighting with emissive + blob; cap on visible lights | Lights coming on one by one at night, without stutter |
| 16 | Inspiration board | Sample Creations: look, open, modify | Fear of the blank page | 1.0 (M) | Embedded Blueprint files; together with open-and-modify | "Oh, you can do that too" |
| 17 | "Where to find it" for missing items | Tapping a missing material or part moves the camera to its source or shows a picture of what unlocks it | Prevents getting stuck; understood without reading | 1.0 (M) | Source attribution in content; camera focus command | Knowing what to do |
| 18 | Unfinished project reminder | When the game opens, a draft Creation or unfinished zone appears as a small picture on the HUD; not a notification | A healthy reason to return; without timers or notifications | 1.0 (M) | Draft list in the save; a single suggestion on launch | Picking up where they left off |
| 19 | Natural end-of-session stopping point | When a project is finished: a celebration and the silhouette of the next goal; no "you must keep going" pressure | Prevents burnout; also a good end point for parents | 1.0 (M) | "Next goal" selector from the quest system | Leaving on a good note |
| 20 | Gentle break suggestion (updated) | In a long uninterrupted session the character yawns and sits; a small illustrated suggestion. No timer is shown and the game does not lock | Children's health; parental trust | 1.1 (S) | Local session-time counter; threshold setting in the parent area | A reminder that does not force |
| 21 | Parent area and panel (updated) | 1.0: spending limit, free-text permission, external sharing, export/import. 1.1: local time summary. 1.5: social summary, data deletion | Trust = acceptance | 1.0 / 1.1 / 1.5 | Settings screen behind the parent gate; server data in 1.5 | The parent stays in control; invisible on the child's HUD |
| 22 | Multiple outfit slots and quick swap | Saved outfit combinations | The main action of the character customizer player type | 1.0 (M) | Part + color list in the save; single-mesh recombination | Changing look with one tap |
| 23 | Building door direction and access validation | Every building has a door cell; if it is blocked, placement is `BLOCKED` | If NPCs and the character cannot reach a building, its function breaks | 1.0 (M) | Reachability query in the placement validator; incremental path check | Seeing the reason through a figure-can't-reach-the-door pictogram |
| 24 | Player choice of seasonal look | The seasonal look can be chosen independently of the device date (hemisphere, climate differences) | Countries without winter; the southern hemisphere | 1.2 (S) | The theme/season layer is already data; an extra setting on the Sky Dial | Playing in the season they want |
| 25 | Event endings that do not create a sense of loss | Missed event items come back the next year and in the Keepsake Shop | Seasonal content without FOMO | 1.2 (S) | Event pack archive; token -> Coins (Sikke) conversion | No "I missed it" anxiety |

### 3.3 UX and input (26-45)

| # | Item | What it is | Why it matters | Stage | Technical impact | Player impact |
|---|---|---|---|---|---|---|
| 26 | Finger occlusion compensation | The dragged object is shown 48 px above the finger | The finger covers the object and the target | 1.0 (M) | Offset in the input -> world transform; the offset shrinks near the screen edge | Seeing what they are placing |
| 27 | Edge auto-scroll | The camera pans when a drag approaches the screen edge | No releasing and re-grabbing to move something far away | 1.0 (M) | Camera and object gestures running concurrently | Long-distance moves in one motion |
| 28 | Precision mode: nudge arrows | Arrows that move the selected part by 1 sub-unit | Finger precision is limited | 1.0 (M) | Exact thanks to the integer sub-grid | Millimeter-precise alignment |
| 29 | Selection cycling | On stacked objects, tapping the same spot again selects the next one | Reaching the object behind | 1.0 (M) | Keeping the ray hit list ordered | Being able to select hidden objects |
| 30 | "Enter" group editing | Double-tapping a group edits only that group's contents | Fixing the inside without breaking the group | 1.2 (S) | Selection scope stack; undo scope | Fine work on big structures |
| 31 | Height section / floor view | Hides everything above a given height | Reaching the lower floors of multi-story Creations | 1.0 (M) | Clipping plane; selection only on visible parts | Seeing interiors |
| 32 | X-ray | Makes whatever is in front of the selected object semi-transparent | Places whose back cannot be seen | 1.2 (S) | Fading material variant; same mechanism as camera fading | Objects never get lost |
| 33 | Scale reference in the editor | A character silhouette stands in the editor scene | The sense of size is lost in an isolated scene | 1.0 (M) | A single static mesh | "My door is small for my character" |
| 34 | One-handed mode | All tools within the thumb arc; left/right-hand setting | The phone is held in portrait, one-handed (K2) | 1.0 (M) | Toolbar layout is parameterized | Comfortable use |
| 35 | Haptic language | Separate patterns for snap, invalid, confirm | Feeling without looking; a third channel for children who do not read | 1.0 (M) | `Haptics` interface; pattern table as data; can be turned off | The "it snapped in" feeling |
| 36 | Showing what undo undid | When undo is pressed, a short illustrated label (e.g. the object's thumbnail + the action icon) | Players do not trust undo if they do not know what was undone | 1.0 (M) | Human-readable summary of commands (icon + object) | Undoing with confidence |
| 37 | Empty state screens | An empty inventory, empty Notebook page, empty Blueprint shelf give guidance | An empty screen is mistaken for "broken" | 1.0 (M) | An empty-state slot in every list component | Knowing what to do |
| 38 | Playable partial island while loading | Terrain + far representation first, then nearby chunks | The island appears instead of a loading screen | 1.0 (M) | Progressive chunk instantiation; placeholders | Starting to play immediately |
| 39 | Search: typo tolerance and synonyms | Fuzzy matching + tag synonyms | For adults; as the catalog grows | 1.2 (S) | Per-language normalization; a small local index | Finding what they look for |
| 40 | Collecting new-content badges in one place | "New" markers on a single shelf | Red-dot fatigue everywhere | 1.0 (M) | "Seen" state in the save | A calm interface |
| 41 | Save status indicator (updated) | 1.0: a persistent, calm icon if saving fails; no indicator when it succeeds. 1.5: sync status | Players must not be left unaware of a save problem | 1.0 (M) / 1.5 | Status selector from the save system | Trust |
| 42 | "Explain everything to me" | Replaying tutorial steps from Settings | Players returning after a long break | 1.2 (S) | Tutorial steps must be re-triggerable | Remembering what was forgotten |
| 43 | Side-panel layout for tablets | Catalog on the side on wide screens | On tablets the bottom sheet wastes space | 1.1 (S) | Responsive layout breakpoint; layout sweep | Comfortable tablet use |
| 44 | External keyboard, mouse, gamepad | Basic support | Tablets, accessibility, prerequisite for a desktop version | UV (G) | Input abstraction: actions independent of gestures | Playing on different devices |
| 45 | System text size and dark mode compatibility | Respecting the system text scale (85%-150%); the UI does not break when the system is in dark mode | Accessibility; store review | 1.0 (M) | Layout sweep at 150% scale; color tokens | Readable text |

### 3.4 Technical (46-70)

| # | Item | What it is | Why it matters | Stage | Technical impact | Player impact |
|---|---|---|---|---|---|---|
| 46 | Integer coordinates | 1 cell = 16 units; angle 1°; scale in 0.25 steps | Eliminates the whole class of NaN, drift, z-fighting and save corruption | 1.0 (M) | All state is integer; floating point only in rendering | Objects stay where they are |
| 47 | Deterministic core | Time and randomness are injected from outside | Headless tests, simulation, replay | 1.0 (M) | `Clock` and `Rng` interfaces; a direct clock/random call in core is a lint error | Fewer bugs |
| 48 | "Consuming everything in one session" in a timer-free design | With no waiting, everything can be unlocked back to back | Pacing rests on effort and thresholds alone | 1.0 (M) | The simulator checks both extremes together (consuming, grinding) | A meaningful unlock every 5-10 minutes |
| 49 | Event consistency across time zone/device date changes | Event windows, daily suggestions, weekly theme look at the device date | Travel and date manipulation must not create inconsistencies | 1.0 (M) | Local date + monotonic day counter | A penalty-free, consistent calendar |
| 50 | Lifecycle and graphics context recovery | Background/foreground, context loss | The most common cause of "it broke" on mobile | 1.0 (M) | All GPU resources can be rebuilt; rendering stops in the background and a save is triggered | The game is intact on return |
| 51 | WebView version fragmentation | On Android the WebView version varies by device | The game may not open at all on some devices | 1.0 (M) | Capability check on launch; WebGL2 fallback | A clear message instead of a crash |
| 52 | Pooling and zero allocations per frame | Object/vector pools | A GC pause means a frame stutter | 1.0 (M) | Allocation lint/measurement on hot paths | Smoothness |
| 53 | Thermals: adaptive quality | Gradual quality reduction based on FPS and heat; 30 fps saver mode | Thermal throttling in long sessions | 1.0 (M) | Quality profile state machine | A phone that does not overheat |
| 54 | Battery saver mode detection | 30 fps and low effects in system saver mode | Battery and heat | 1.1 (S) | `DeviceInfo` interface | Longer battery life |
| 55 | Content manifest and integrity (updated) | 1.0: hashed manifest, packs inside the app. 1.5: delta download from a CDN | Detecting corrupt packs; in 1.5, switching without code changes | 1.0 (M) / 1.5 | `RemoteContentService` interface | Never seeing corrupt content |
| 56 | Core content inside the app | The first session needs no network | 1.0 is fully offline | 1.0 (M) | App size budget | Download and play |
| 57 | Feature flags (updated) | 1.0: build time + local `flags.json`. 1.5: remote config and kill switch | Keeping disabled features without deleting them; emergency response in 1.5 | 1.0 (M) / 1.5 | Flag selector; the content validator checks flag references | Never seeing half-finished features |
| 58 | Version compatibility (updated) | 1.0: an old app that sees a newer save does not overwrite it and suggests updating. 1.5: minimum version gate | Prevents an old version from corrupting the save | 1.0 (M) / 1.5 | `saveVersion` check | The save is safe |
| 59 | Save size monitoring and compression | MessagePack + deflate; size diagnostics | Write time and disk use on large islands | 1.0 (M) | Size alarm | Fast saves |
| 60 | Command log compaction | The log is pruned after a snapshot | The log does not grow forever | 1.0 (M) | Pruning must be atomic | Indirect |
| 61 | Corrupt object quarantine | A single object that fails schema/plausibility is set aside and the island loads | A single corrupt item cannot crash the game | 1.0 (M) | Quarantine list in the save; diagnostics event | The island opens; the corrupt object is not lost, just set aside |
| 62 | Bake cache | The baked mesh is stored under the hash of the Creation's contents | The same Creation is not baked again; launch gets faster | 1.0 (M) | Disk cache + LRU | Fast loading |
| 63 | Thumbnail cache quota | Disk quota + LRU | Thousands of thumbnails fill the disk | 1.0 (M) | First to be evicted on low disk | Indirect |
| 64 | Off-screen render for share cards | High resolution independent of screen resolution | Crisp images on social media | 1.0 (M) | Off-screen target; peak memory check | Beautiful share images |
| 65 | Deep links (updated) | Shared card -> island visit | Sharing leads back into the game | 1.5 (S) | Universal link routing; parent gate | Seeing an island via a link |
| 66 | Server schema migration discipline (updated) | Firestore document versions, reversible migrations | The server counterpart of the client save discipline | 1.5 (S) | ADR draft in 1.0 | Indirect |
| 67 | Idempotent operations (updated) | Every request carries a key; resending has no double effect | Double delivery, double spending | 1.5 (S); `opId` field in commands in 1.0 | Key table in Cloud Functions | No double charges |
| 68 | Server cost per player (updated) | Storage and egress budget | Input to the online decision gate | 1.5 (S) | Snapshot size, visit cache | Indirect (the game's sustainability) |
| 69 | Backup and disaster recovery drill (updated) | Rehearsing a restore of server data | An untested backup is not a backup | 1.5 (S) | G14 exit criterion | Trust in cloud saves |
| 70 | Dependency and OS beta test schedule | Babylon, Capacitor, WebView, iOS/Android betas | A new OS version can break the game | 1.1 (S), then continuous | Version pinning; visual regression | A game that works after OS updates |

### 3.5 Economy and revenue (71-80)

| # | Item | What it is | Why it matters | Stage | Technical impact | Player impact |
|---|---|---|---|---|---|---|
| 71 | Regional pricing | Store price tiers per country | The 1.0 market is Turkey; purchasing power and exchange rates | 1.0 (M) | Prices are read from the store, never hard-coded | Fair prices |
| 72 | Entitlements on refund | A refunded product's entitlement is revoked; placed items are not removed, but new copies cannot be placed | Limits abuse without breaking the player's island | 1.0 (M) | Entitlements are re-read from the store; "unentitled" flag on the object | The island does not break |
| 73 | Family sharing (updated) | Store family sharing for non-consumable products (iOS only) | Family devices; parental expectations | 1.0 (M) | Per-product setting; test scenario | Content unlocked for siblings too |
| 74 | Gifting | Gifting a pack to a friend | Social revenue; fraud and child safety risk | UV (G), default: not done | Server, refund chain | - |
| 75 | Ban on deceptive pricing | Fake "discounts", anchor prices, timed offers are banned by internal rule | Child audience; store policies; trust | 1.0 (M) | Content validator: no timer/old-price field in the `Purchase` definition | An honest store |
| 76 | Share of free content (updated) | >= 50% free in every season and every content release | Free players do not feel left out | 1.0 (M) | Content validator report | A beautiful island without paying |
| 77 | Inflation monitoring (updated) | 1.0: average Coins/AS curve in the simulator. 1.5: live dashboard | Inflation builds up unnoticed | 1.0 (M) / 1.5 | Simulator output; analytics in 1.5 | Meaningful Coins |
| 78 | Spending limit (updated) | 1.0: monthly spending limit in the parent area. 1.5: monitoring revenue dependence on a small number of players | Child protection; healthy revenue | 1.0 (M) / 1.5 | Local spending log; the purchase button closes at the limit | Parental trust |
| 79 | Offline access to purchased content (updated) | Entitlements in a local cache; available with no network | Offline play | 1.0 (M) | The cache has no expiry; refreshed from the store on launch; time-limited for membership (1.6) | Purchased content even on a plane |
| 80 | Tax, invoicing, store commission | Small business program, tax forms, bank details | Required before IAP is turned on | 1.0 (M) | None (business process) | Indirect |

### 3.6 Social, security, legal (81-90)

| # | Item | What it is | Why it matters | Stage | Technical impact | Player impact |
|---|---|---|---|---|---|---|
| 81 | Age band and parental consent (updated) | When linking an account, the parent picks the age band and gives verifiable consent. No age question in 1.0 | Legal prerequisite for online features | 1.5 (S) | No date of birth is stored, only the band | Safe online play for children |
| 82 | Data inventory, retention, deletion (updated) | What data, where, how long, how it is deleted | KVKK/GDPR/COPPA; store forms | 1.0 (M, nearly empty) / 1.5 | 1.0: local "delete my data"; 1.5: server deletion | Control stays with the player/parent |
| 83 | Privacy labels and data safety form | App Store privacy labels, Play data safety form | Release requirement | 1.0 (M) | Verified with network monitoring (D24) | Transparency |
| 84 | Visual UGC moderation (updated) | Inappropriate shapes or text made with parts/the Drawing Board | Word filters do not catch images | 1.6 (S); in 1.0 external sharing is behind the parent gate | Reports + automatic hiding + human review | A safe gallery |
| 85 | Impersonation, trademark, copyright complaint process (updated) | Takedown request flow | Legal obligation | 1.6 (S) | A separate type in the review queue | - |
| 86 | Moderation queue tool, SLA, appeals (updated) | Review tool, response time, appeal path | One-person team; must be measurable | 1.5 (S) | Admin tool; queue age measurement | Appealing an unfair hide |
| 87 | Abuse of mass reporting (updated) | Taking content down through organized reporting | Automatic hiding turned into a weapon | 1.6 (S) | Report weighting, rate limits | Protection from unfair removal |
| 88 | Visit links (updated) | Unguessable and revocable | If a link leaks, it must be possible to shut it | 1.5 (S) | Random token; revocation list | The owner stays in control |
| 89 | Reaction rate limit (updated) | Limit on leaving stickers | Spam and harassment | 1.5 (S) | Server counters | A calm island |
| 90 | Support channel, support code, FAQ | Email + in-app support code (diagnostics summary) | With no server, support is possible only through a code the player provides | 1.0 (M) | Every system's `diagnostics()` output; in the parent area | Problems can be solved |

### 3.7 Content, operations, QA (91-104)

| # | Item | What it is | Why it matters | Stage | Technical impact | Player impact |
|---|---|---|---|---|---|---|
| 91 | Overflow tests with pseudo-locales | `pseudo-long`, `pseudo-rtl`, `pseudo-cjk`, `empty` | Infrastructure cannot be proven with a single language | 1.0 (M) | CI layout sweep | A UI that does not overflow |
| 92 | Cultural appropriateness review | Meanings of gestures, symbols, colors | Wrong meanings in new markets | 1.1 (S), for every new language | Market notes in the icon dictionary | Nothing feels foreign |
| 93 | Turkish letter rules | i/İ, ı/I case conversion; search normalization | Default conversions are wrong for Turkish | 1.0 (M) | Conversion with the `tr` locale; lint | Correct search and sorting |
| 94 | Font coverage and subset loading | CJK/Arabic fonts are large; loaded only when that language is selected, and subsetted | App size | 1.0 infrastructure (M); real pack when the language is added | Font manager; missing glyph validator | Fast launch |
| 95 | Golden save file archive | Sample saves from every version in CI | A migration bug is data loss | 1.0 (M) | Permanent files in the repo | An island that is not lost on update |
| 96 | Beta feedback button (updated) | Produces a file with a screenshot + diagnostics summary; sent manually via the system share sheet | The most valuable data when there is no analytics | 1.0 (M) | No network sending; parent gate | Being heard |
| 97 | Release notes screen | An illustrated "what's new" card | Updates get noticed | 1.1 (S) | Content data | Discovering what's new |
| 98 | Store assets pipeline | Screenshot automation from the language pack | Manual screenshots for every release are unsustainable | 1.0 (M) | Playwright scenarios | Indirect |
| 99 | Community management and press kit | Press images, content creator kit | Promotion | 1.1 (S) | None | Indirect |
| 100 | Plan if the game shuts down (updated) | Offline mode guarantee + island export; server shutdown process | Protects the player's effort | 1.0 (guarantee) / UV (process) | `docs/55` §3.7 | The island always stays with the player |
| 101 | Style consistency check | Validator for off-palette colors, minimum bevel, proportion table, triangle budget | Style drift in content produced with code and AI assistance | 1.0 (M) | Gate in the content compiler | Consistent look |
| 102 | Accessibility statement and screen reader test list | An explicit list of what is supported; screen reader labels for menus | An honest statement; store accessibility fields | 1.1 (S) | Labeling is cheap thanks to the DOM-based UI | Informed choice |
| 103 | Performance benchmark dashboard | Frame time, memory and launch comparison across versions | Slow regressions go unnoticed | 1.0 (M) | Time series of CI measurements | A game that does not slow down over time |
| 104 | Incident response handbook (updated) | 1.0: patch/communication steps for save corruption and purchase problems. 1.5: server incidents | In a panic you do not decide, you execute | 1.0 (M, partial) / 1.5 | None | Fast resolution |

### 3.8 Items added in this file (105-120)

| # | Item | What it is | Why it matters | Stage | Technical impact | Player impact |
|---|---|---|---|---|---|---|
| 105 | Monotonic day counter | If the device date is set back, the "day" does not advance; the last seen date is authoritative | Daily limits (Coins -> materials), daily suggestions, the weekly theme and the Recycle Bin's 7 days depend on the device date; even without timers the date can be manipulated | 1.0 (M) | `lastSeenDay` in the save; a single helper function | A consistent calendar; no penalty |
| 106 | Parent gate design | A randomly generated written/arithmetic question; what is behind the gate is stated clearly; a new question after a wrong answer | Store policies require that a child cannot pass the gate; a bad design wears adults out | 1.0 (M) | A single component; every external surface (purchases, sharing, links, export/import, settings) goes through the same component; enforced by lint | A child cannot purchase by accident |
| 107 | Multiple local profiles | 3 separate islands on the same device (siblings); profile selection by emblem | The reality of family devices; siblings sharing one island undo each other's work | 1.1 (S) | Save directory per profile; purchases shared at the device/store account level | Everyone has their own island |
| 108 | Blueprint code as an offline UGC channel | Content moves between devices through the Blueprint code, QR and `.minik`; names and Drawing Board drawings come along too | UGC circulates even without a server; it needs filtering and the parent gate | 1.0 (M) | Names on import go through the local filter; import is behind the parent gate; budget/schema validation | Safe sharing |
| 109 | Generation determinism | The same recipe must produce a bit-identical mesh on iOS and Android | The bake cache hash, the Blueprint hash and golden tests depend on it; floating-point differences create silent inconsistencies | 1.0 (M) | Recipe inputs are integers; outputs are quantized; golden hash test on both platforms | Indirect: the same look on every device |
| 110 | Recipe versioning and appearance preservation | If a part's recipe changes, the appearance of old Creations must not change | The principle "the player's work never changes silently" extends to recipes in procedural content | 1.0 (M) | `ver` in the recipe; a change that alters appearance is a new version; the old version is kept as legacy | The work stays as they left it |
| 111 | App size budget | Since all content ships embedded, the size grows with every release | Cellular downloads and low-storage devices; decisive for Path B | 1.0 (M) | Runtime generation from recipes + disk cache; size test in CI | Fast download |
| 112 | First-launch generation time | Shader compilation and mesh generation can lengthen the first launch | Cold launch budget (<= 5 s on the min device) | 1.0 (M) | Core set pre-generated; the rest lazy; progressive loading | Playing right away |
| 113 | Producing voice guidance | Short, recorded Turkish voice lines (part of the language pack) | A second channel for children who do not read; the audio source is unclear for a one-person team | 1.0 (M) | Limited number of lines; audio files in the language pack; everything understandable when it is off | A voice that accompanies the child |
| 114 | Drawing Board drawings leaving the device | A drawing shows up as a flag/T-shirt in photos and on the share card | Visual UGC can leave the device even in 1.0 | 1.0 (M) | External sharing only through the parent gate; watermark option on the card | Safe sharing |
| 115 | Store review notes and demo path | Explains to the reviewer how to verify the parent gate, purchases and that no data is collected | In Kids Category / Families reviews, the reason for rejection is often a flow that was not understood | 1.0 (M) | None (documentation) | Indirect |
| 116 | Volunteer beta panel | A small group with parental consent regularly sends the diagnostics file | The only source of retention and stuck-point data when there is no analytics | 1.0 (M) | File format of item 96 | Indirect |
| 117 | `rigVersion` migration | If body proxy measurements change, saved outfits and all parts are regenerated | Since body measurements come from a single table, a change affects everything | 1.1 (S), at the first measurement change | Regeneration is automatic since parts are generated from measurements; the fit test runs again | Clothes do not break |
| 118 | Store positioning | Listing in the Kids Category may reduce adult discovery; not listing may reduce child-parent trust | Plan §15 question 6; target audience 4+ everyone | 1.0 (M), decision before release | `docs/64` contains the checklist for both options | Reaching the right audience |
| 119 | Disk budget | 200 Blueprints + 7 days of backups + 3 snapshots + thumbnail and bake caches | Saving can fail on low-storage devices | 1.0 (M) | Per-item quota; eviction order on low disk | The save is always written |
| 120 | Overflow past the AS cap | In 1.0, the CP of a player who reaches AS 25 is kept and counted in 1.1 | A sense of lost progress at the cap | 1.0 (M) | Overflow CP field in the save | Effort is not wasted |

### 3.9 Summary by stage

| Stage | Item count | Items |
|---|---|---|
| 1.0 (M) | 85 | 1-3, 5, 9, 10, 12-19, 21-23, 26-29, 31, 33-38, 40, 41, 45-53, 55-64, 71-73, 75-80, 82, 83, 90, 91, 93-96, 98, 100, 101, 103-106, 108-116, 118-120 |
| 1.1 (S) | 15 | 4, 6, 7, 8, 11, 20, 43, 54, 70, 92, 97, 99, 102, 107, 117 |
| 1.2 (S) | 6 | 24, 25, 30, 32, 39, 42 |
| 1.5 (S) | 9 | 65, 66, 67, 68, 69, 81, 86, 88, 89 |
| 1.6 (S) | 3 | 84, 85, 87 |
| UV (G) | 2 | 44, 74 |
| Spanning multiple stages (counted above under their first stage) | - | 21, 41, 55, 57, 58, 77, 78, 82, 100, 104 |

## 4. Data

Item record (for the G0 conflict scan and mapping to the `docs/59` feature file):

```json
{
  "no": 105,
  "title": "Monotonic day counter",
  "area": "technical",
  "stage": ["1.0"],
  "briefClass": "M",
  "source": "docs/57",
  "updatedFromPlan": false,
  "features": ["TM01", "IL02", "IL07", "YL05"],
  "docs": ["39", "28"],
  "risks": ["CD-06"]
}
```

Save fields introduced by the items (authoritative schema in `docs/47`):

| Field | Item | Type |
|---|---|---|
| `lastSeenDay` | 105 | integer (day number) |
| `overflowCp` | 120 | integer |
| `palettes[]` | 9 | palette index lists |
| `seenBadges` | 40 | ID set |
| `drafts[]` | 18 | draft Creation references |
| `quarantine[]` | 61 | corrupt object records |
| `spendLimit`, `spendLog[]` | 78 | local; parent area |
| `opId` (in commands) | 67 | unique ID |

## 5. Failure cases

| Case | Cause | Prevention | Detection | Recovery |
|---|---|---|---|---|
| An item conflicts with a decision | The decision was locked later | §3.1 update table; G0 scan | The item's stage does not match the version of the `docs/59` feature | The item is updated; ADR note for plan §13 |
| An item has no counterpart in any document | Orphan idea | Every item's `docs` field is filled | Script: empty `docs` | Assigned to the relevant system document or marked "won't do" |
| Filler item | Added to complete the count | Addition criterion (§1) | Review: no answer to "what is lost without this" | The item is removed |
| The same topic in two items | Overlap (e.g. 7 and 8; 55 and 56) | Overlapping items reference each other | Review | Merge, or write down the boundary |
| An item pulled into 1.0 inflated the scope | The stage was moved earlier in an update (73, 76, 78) | Only items already 1.0 elsewhere in the plan were moved earlier | `docs/52` feature count | Add-remove rule |

## 6. Tests and acceptance criteria

- Every plan item 1-104 appears in this file with the five fields (count: 25 + 20 + 25 + 10 + 10 + 14 = 104).
- For every item 105-120, the answer to "what is lost without this" is written in the "Why it matters" column.
- Every item with stage 1.0 can be linked to a feature in `docs/52` or to a DoD row in `docs/52` §6.1.
- No item that needs a server is at stage 1.0 (K0).
- No item that involves timers, notifications or an age question is at stage 1.0 (K15, K14).
- Every update in §3.1 is compared with plan §13 in the G0 conflict scan and approved by the product owner.

## 7. Dependencies

- `docs/00` §13 (source list), §1 (decisions).
- `docs/52`, `docs/54`, `docs/55` (version counterparts of the stages), `docs/59` (feature IDs), `docs/56` (related risks).
- Design details of the items: `docs/14`-`docs/19` (editor, input), `docs/37`-`docs/41` (performance, saves, offline), `docs/24`, `docs/25` (economy, revenue), `docs/33`, `docs/42` (moderation, security), `docs/45` (localization), `docs/48` (content pipeline), `docs/64` (store).

## 8. New constants (proposal)

| Constant | Value | Note |
|---|---|---|
| Copy CP yield | 1st copy 100%; 2nd-4th copies 50%, 25%, 10%; after that 0 | Plan: "diminishing returns for the first 3 copies"; rates validated with the simulator |
| Layout preset slots | 2 | Plan item 6 |
| Break suggestion threshold | 45 minutes of uninterrupted session; 20-90 min or off from the parent area | Item 20 |
| Island Diary capture frequency | on every AS increase + 1 every 7 game days; 512 px | Item 4; disk quota in `docs/38` |
| Multiple local profiles | 3 | Item 107 |
| Parent gate | two-digit addition/multiplication or a number sequence given in words; a new question every time it is shown | Item 106; validated against store policy |
| Voice guidance line count | <= 60 short lines | Item 113 |
| Disk quotas | thumbnail cache <= 64 MB; bake cache <= 96 MB; Island Diary <= 32 MB | Item 119; validated against `docs/38` |
| Eviction order on low disk | thumbnails -> bake cache -> old daily backups (at least 2 remain) | Saves and Blueprints are never touched |
| Spending limit default | not off: the parent is asked on the first purchase | Item 78 |
