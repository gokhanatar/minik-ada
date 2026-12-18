# 52 — MVP (1.0) Scope and Definition of "Done"

> Scope: 1.0 — this file defines 1.0 only. See `docs/54` for 1.1–1.2, 1.5 and 1.6; `docs/55` for 2.0 and the long term.

## 1. Goal and principles

- MVP = **1.0 = the game sold in the store, running fully offline** (K0). It is not a "prototype"; the vertical slice (`docs/53`) is the proof, 1.0 is the product.
- 1.0 must carry the core fantasy ("a tiny world of my own") on its own: build an island, dress your character, create your own objects, share a photo. If any of these is missing, 1.0 does not ship.
- Every feature gets the five fields required by section 83 of the brief: **why it exists, dependencies, development complexity, player value, mandatory or not**.
- Complexity (K) and player value (D) scores are assigned using the `docs/59` §3.1 criteria and match the values in that file.
- Scope can only be added by removing something (plan §11.2). The cut order is fixed in advance in §3.5; when the schedule gets tight it is applied, not debated.
- What is **not** in 1.0 is also part of the scope (§3.4): deliberately not doing something is better than doing it halfway.

## 2. Decisions

| Decision | Effect on 1.0 scope |
|---|---|
| K0 | No server, account, cloud save, friends or online visits. Instead: OS backup, `.minik` export/import, Blueprint codes, bundled sample islands. |
| K1 | Stack: TypeScript + Babylon.js + Svelte 5 + Capacitor. If G1 fails, Godot 4; the scope list does not change. |
| K3 | Island Level (AS) 1–25 (the 1.0 cap). No player level. |
| K4, K11 | Coins (Sikke), Inspiration, Pearls (earned only), 10 materials, event tokens. Pearls and entitlements are isolated in the `wallet` module. |
| K5, K12 | Store: non-consumable products + Founder's Pack only. StoreKit 2 and Play Billing. No third-party SDKs that collect data. |
| K13, K19 | All models and icons are generated from code. No ready-made kits, emoji or icon fonts. |
| K14, K18 | Target age 4+. The game is playable without reading. Age is not asked; everyone is protected as if they were a child. |
| K15 | Zero timers and zero notifications in the game. |
| K16 | 40-minute day/night cycle + Sky Dial. |
| K17 | Turkish only; the i18n infrastructure is complete. |
| K20 | Basic building parts are free and unlimited; the full palette is available from day one; Free Workshop is free. |

## 3. Rules and flows

### 3.1 1.0 content quantities

| Item | Quantity | Source |
|---|---|---|
| Parcels | 4 at start, 1.0 cap 22 (AS 25); island area of 48x48 cells = 36 parcels prepared up front (1.1: 26, 1.2: 30, 1.3: 33, 1.4: 36) | plan §3.1 |
| Island Level | AS 1–25 | plan §10.2 |
| Buildings | 16 buildings x 5 levels (specialization at L4) | plan §10.2; final list in §8 (same as `docs/10`) |
| Building parts | 60 (primitive + architectural) | plan §8 |
| Decor | 180 | plan §8 |
| Character parts | 120 (all 19 slots filled) | plan §8 |
| Animals | 3 | plan §10.2 |
| Themes | 2 | plan §3.9 |
| Recipes | 40 | plan §8 |
| Quests | 60 | plan §8 |
| Events | 1 bundled seasonal event + weekly creative theme list | plan §3.11 |
| NPC types | 8 | plan §10.2 |
| Creation budget | 40 -> 80 -> 150 parts; size box 8x8x12 | plan §4.8 |
| Local Blueprint slots | 200 | plan §4.11 |
| Sample islands | the number proposed in §8 | plan §3.12 |
| Languages | Turkish (shipped) + 4 pseudo-languages (testing only) | plan §5.5 |
| Mini-games | 2 (fishing, rhythm) | plan §12 |

### 3.2 Feature list (five fields)

Columns: **Why it exists** | **Dependencies** (feature ID, `docs/59`) | **K** = development complexity 1–5 | **D** = player value 1–5 + one sentence | **Mandatory** = Yes / No (with the cut order number, §3.5).

**Foundation**

| ID | Feature | Why it exists | Dependencies | K | D and player value | Mandatory |
|---|---|---|---|---|---|---|
| TM01 | Command core, immutable state, event bus, integer coordinates | The single write path for every change: undo, save journal, analytics and future sync all come from the same mechanism (K9). Eliminates the NaN/drift class of bugs at the root (K8). | - | 3 | 5 — Invisible to the player; the source of the feeling that "nothing gets lost, everything can be undone". | Yes |
| TM02 | Save system | The player must never lose their island. Atomic writes, last 3 snapshots, command journal, migration chain, single-object quarantine. | TM01, TM03, TM04 | 3 | 5 — The guarantee for an island built over months. | Yes |
| TM03 | Content schemas, compiler, validator | New content = data + assets, not code (pillar 6). Broken content is caught at build time. | - | 3 | 4 — Indirect: regular content updates and never seeing broken items. | Yes |
| TM04 | Platform interfaces and web fakes | The game must be fully playable in the browser so automated tests and a fast development loop work. | - | 2 | 2 — Indirect: fewer bugs. | Yes |
| TM05 | Geometry kit and Geo Studio | There is no art team (K13). All models, LODs, collision boxes and icons are generated from recipes. | TM03 | 5 | 5 — The game's whole look and the "perfect fit" of parts come from here. | Yes |
| TM06 | Icon system | Icons are this game's main language (K18, K19). A child who cannot read plays with icons alone. | TM05 | 3 | 5 — Every button, request and state is conveyed with icons. | Yes |
| TM07 | i18n infrastructure, Turkish pack, pseudo-languages | Text is not embedded in code; adding a language later does not require a rewrite (K17). | TM03 | 3 | 3 — In 1.0 the Turkish player sees properly laid-out text; prerequisite for future languages. | Yes |
| TM08 | Service interfaces, Local/Null implementations, contract tests | 1.0 code must not hard-code an "offline only" assumption (plan §7.10). Lowers the cost of 1.5 starting today. | TM01 | 2 | 2 — Zero in 1.0; in 1.5, accounts, cloud and visits arrive without trouble. | Yes |
| TM09 | Feature flags (local) | Closed sub-tabs on the World tab and experimental features stay off without being deleted from the code. | TM01 | 1 | 2 — Indirect. | Yes |
| TM10 | Debug menu, QA bots, synthetic island generator | Measurement tools for the gates (G2, G4, G9). Brief sections 97–98: mandatory for production quality. | TM01, TM12 | 3 | 1 — Internal use only. | Yes |
| TM11 | Local analytics buffer, diagnostics log, support code | Because no data leaves the device (K12), support and beta feedback rely only on logs the player exports manually. | TM01, TM04 | 2 | 2 — Players who hit a problem can be helped. | Yes |
| TM12 | Chunk rendering, instancing, LOD, quality profiles | The target of 30 fps with 5,000 objects on the min device cannot be met any other way. | TM04, TM05 | 4 | 4 — Smoothness on a busy island; a phone that does not overheat. | Yes |
| TM13 | Lifecycle, graphics context recovery, capability check | A game returning from the background must not open to a black screen; an unsupported device should see a clear message instead of crashing. | TM04, TM12 | 2 | 2 — The game never looks "broken". | Yes |

**Presentation**

| ID | Feature | Why it exists | Dependencies | K | D and player value | Mandatory |
|---|---|---|---|---|---|---|
| SN01 | Camera | The source of the miniature/diorama feel (narrow FOV); zoom from part precision out to the whole island. | TM12 | 3 | 5 — Used every second. | Yes |
| SN02 | Gesture state machine | Makes accidental object moves while rotating the camera impossible (plan §5.2). | SN01, TM04 | 3 | 5 — The feeling that "the game listens to me". | Yes |
| SN03 | HUD and information architecture | 4 buttons instead of 11 tabs; a new player only sees Build and Me. | TM06, TM07 | 3 | 5 — Reaching everything without getting lost. | Yes |
| SN04 | Photo mode | The game should naturally produce shareable content; no cropping needed. | SN01 | 2 | 4 — Showing the island at its best. | Yes |
| SN05 | Share card and system share sheet | Sharing to every platform without a single SDK; 1.0's only "social" surface. | SN04, TM04 | 2 | 4 — The way to say "I made this". | Yes |
| SN06 | Audio system | Toy feel (pillar 3): every placement sounds according to its material; layered music prevents repetition fatigue. | TM03, TM04 | 3 | 4 — Satisfying touches; also a second channel of communication for children who cannot read. | Yes |
| SN07 | VFX and liveliness details | The island must look "alive": leaves, water, birds, confetti. | TM12 | 2 | 3 — A world worth watching even when idle. | Yes |
| SN08 | Day/night cycle | Atmosphere + night discoveries + photo lighting; not tied to real time (K16). | TM12 | 2 | 3 — Sunsets and lights turning on one by one. | Yes |
| SN09 | Sky Dial | Nobody is penalized for their clock: the player picks the time (K16). | SN08, BN01 | 1 | 3 — Playing and taking photos in the light they want. | Yes |
| SN10 | Accessibility foundation | Text scale, color-blind-safe state icons, high contrast, reduced motion, handedness layout, single-finger equivalents. | SN03 | 2 | 3 — More people can play; also needed for the motor skills of ages 4–6. | Yes |
| SN11 | Text-free playability | K18: ages 4–6 cannot read. Picture requests, dot/jar quantity display, audio guidance, `empty` build. | TM06, SN03, SN06 | 3 | 5 — A child who cannot read plays alone. | Yes |
| SN12 | First 60 minutes tutorial flow | Teaching without walls of text, through the finger ghost and the character demonstrating in person (`docs/61`). | YL01, YR03, KR03, BN02, SN11 | 3 | 5 — Frequent rewards and a first Creation in the first session. | Yes |

**Island**

| ID | Feature | Why it exists | Dependencies | K | D and player value | Mandatory |
|---|---|---|---|---|---|---|
| AD01 | Island and parcel model, terrain appearance | The game's stage. | TM01, TM12 | 3 | 5 — "My island". | Yes |
| AD02 | Parcel expansion, discovery markers, milestone projects | Progress unlocks freedom: the player picks which neighboring parcel opens, so each island's shape is personal. | AD01, EK01, EK07 | 2 | 4 — The fog lifting and new empty space. | Yes |
| AD03 | Terrain painting | Theme zones start from the ground; a cheap and safe first terrain tool. | AD01 | 2 | 3 — Paths, beaches, a snowy corner. | Yes |
| AD04 | Terrain height, water, automatic edges | A flat island is monotonous; 5 discrete levels give hills and ponds without producing impossible geometry. | AD03, KR07, YL01 | 4 | 3 — A house on the hill, a garden with a pond. | Yes (cut candidate 3, via ADR) |
| AD05 | Zone tagging | Theme zones are not hard-coded; the player names an area and the music/ambience changes. | AD01, SN06 | 2 | 2 — "This is my Japanese garden". | No (3) |
| AD06 | Themes (2 themes) | Changes the ground/tree/water/sky set; does not affect progression. | AD01, TM03 | 2 | 3 — Choosing between tropical and forest. | Yes |
| AD07 | Weather presets | Atmosphere and photo variety; rain as a "wow" moment. | SN08 | 2 | 2 — The first rain and puddles. | No (1) |

**Placement**

| ID | Feature | Why it exists | Dependencies | K | D and player value | Mandatory |
|---|---|---|---|---|---|---|
| YL01 | Placement validator, ghost, overlap matrix | An invalid candidate is never written to state; the player understands "why it won't go" through color + pictogram + sound. | TM01, AD01, SN02 | 4 | 5 — Placement itself. | Yes |
| YL02 | Snap and grid hybrid | A rigid grid stifles creativity, total freedom makes alignment hard; the priority order combines the two. | YL01 | 3 | 5 — Parts "clicking" into place. | Yes |
| YL03 | Build mode: catalog, inventory, context ring | Finding thousands of objects by picture; all actions in a single ring on the selected object. | YL01, SN03 | 3 | 5 — How fast you find what you want. | Yes |
| YL04 | Undo / redo | Brief section 53: mandatory. Experimenting must be free. | TM01 | 2 | 5 — No fear of making mistakes. | Yes |
| YL05 | Recycle Bin, store/delete, confirmations | A large Creation must not vanish with a single wrong tap. | YL04, TM02 | 2 | 4 — Deleted things come back. | Yes |
| YL06 | Line-drag placement, automatic corners | Placing paths and fences one by one is a chore. | YL02 | 3 | 4 — A fence in one drag. | Yes |
| YL07 | Multi-select, groups, align/distribute | Moving whole areas and tidy arrangements. | YL03 | 3 | 3 — Moving 20 objects in one go. | No (5) |
| YL08 | Detail Points budget and indicator | An honest performance limit; includes the light budget. | YL01, TM12 | 2 | 3 — Understanding why the island is "full". | Yes |
| YL09 | Daily island backup, named snapshot backup | The last resort against "clear area" regret and a corrupt save. | TM02 | 1 | 4 — Being able to go back to yesterday's island. | Yes |

**Creation**

| ID | Feature | Why it exists | Dependencies | K | D and player value | Mandatory |
|---|---|---|---|---|---|---|
| YR01 | Creation Editor core | The game's reason to exist (K20): building your own objects beyond the ready-made ones. | YL01, YL02, YL04 | 5 | 5 — "This lantern wasn't in the game, I made it". | Yes |
| YR02 | Support graph | An unconnected part must not float; deterministic, without physics. A detached part does not fall or disappear, it becomes a ghost. | YR01 | 3 | 5 — The structure feels "real" and your work does not break. | Yes |
| YR03 | Three tiers | Low floor, high ceiling, no walls: the same editor is "Lego" for a 4-year-old and a "design tool" for an adult. | YR01, YR02 | 3 | 5 — Everyone starts at their own level. | Yes |
| YR04 | Free basic parts | The "I ran out of materials, I can't build" moment must never happen in the editor (K20). | TM05, YR01 | 2 | 5 — An unlimited toy box. | Yes |
| YR05 | Baking and cache | A 150-part Creation must be 1–2 draw calls on the island; otherwise the budget does not hold. | YR01, TM12 | 4 | 4 — A smooth island even with many Creations. | Yes |
| YR06 | Naming, emblem, local filter, word picker | Naming is ownership; a child who cannot read names with an emblem. The filter keeps inappropriate names off the share card. | YR01, TM06 | 2 | 4 — A name fixed to the plaque. | Yes |
| YR07 | Save Blueprint / rebuild | Duplicating, moving and storing a Creation; backward compatibility (remap, legacy mesh). | YR05, TM02 | 3 | 4 — Rebuild with a single tap. | Yes |
| YR08 | Offline Blueprint code | Sharing without a server: a 2–4 KB Blueprint as a text code / QR (display only; scanning and camera permission are not in 1.0) / file. | YR07 | 2 | 3 — Giving your Creation to a friend. | Yes |
| YR09 | Shape handles | Because parts are recipes, their shape can change; many shapes from few parts helps both creativity and performance. | TM05, YR01 | 4 | 4 — Stretch, bend, round. | Yes (cut candidate 5, via ADR: fewer handle types) |
| YR10 | Color, pattern, palette, eyedropper | Full palette from day one (K20). Theme consistency and speed. | YR01 | 2 | 5 — Painting every part any color you want. | Yes |
| YR11 | Drawing Board | The signature of a child who cannot read; flags, signs, T-shirt prints. | YR10 | 3 | 4 — Seeing your own drawing in the world. | Yes |
| YR12 | Animate | Windmill, carousel, music box: movement turns a Creation into a toy. | YR05 | 3 | 4 — The thing you made spins and makes sounds. | Yes |
| YR13 | Free Workshop | Experimenting must be free; materials are only required when moving to the island, and only for special parts. | YR01 | 2 | 4 — A risk-free sandbox. | Yes |
| YR14 | Nested modules | Window -> house -> street; large works stay instanced and cheap. | YR05, YR07 | 4 | 3 — Big projects for adult players. | Yes (cut candidate 1, via ADR) |
| YR15 | Open and modify | A ready-made object is both a product and a lesson. | YR01, TM05 | 3 | 3 — Taking apart the catalog bench and making your own version. | Yes (cut candidate 4, via ADR) |
| YR16 | Inspiration cards and Inspiration board | Against blank-page fear; no scores, no time limits. | YR01 | 2 | 3 — An idea at the "what should I make" moment. | Yes |
| YR17 | Creation Health indicator | Budget, unsupported parts, coplanar faces; information only, with one-tap fixes. | YR02 | 2 | 3 — Seeing a problem and fixing it immediately. | No (10) |
| YR18 | Master Build tools | Adult depth: symmetry, arrays, guides, floor section, nudge arrows. | YR03 | 4 | 3 — Works that take weeks. | Yes (cut candidate 2, via ADR: arrays and along-path duplication move to 1.1) |

**Character**

| ID | Feature | Why it exists | Dependencies | K | D and player value | Mandatory |
|---|---|---|---|---|---|---|
| KR01 | Slot system, single-mesh merging | Thousands of combinations must be data, not a technical burden. | TM03, TM05 | 4 | 5 — The character being "me". | Yes |
| KR02 | Full fitting system | No combination may interpenetrate, float or slide; parts are generated from body measurements. | TM05, KR01 | 5 | 5 — Every outfit sits right. | Yes |
| KR03 | Wardrobe, outfit slots, color channels | Fast changes; one mesh x unlimited colors. | KR01, SN03 | 2 | 5 — The first reward of the first 5 minutes. | Yes |
| KR04 | Procedural animation, poses, emotes | The character never "stands still"; photo mode needs poses. | KR02 | 4 | 4 — A character that waves and looks in the mirror. | Yes |
| KR05 | Life system and Inspiration | A single positive resource instead of 7 meters; no draining/punishing meters. | KR04, KR07 | 3 | 4 — The character uses the island. | Yes |
| KR06 | Affinities and personality | Personalization without a second XP bar; no class locks. | KR05 | 2 | 3 — The character takes shape from how you play. | Yes |
| KR07 | Tap-to-go movement, pathfinding | What the first tap teaches; also the foundation for NPCs and animals. | AD01 | 3 | 4 — Walking around the island. | Yes |

**Buildings**

| ID | Feature | Why it exists | Dependencies | K | D and player value | Mandatory |
|---|---|---|---|---|---|---|
| BN01 | Building system (16 buildings) | Every building has a function; there are no purely decorative buildings. | YL01, TM03 | 3 | 4 — The island's "things to do". | Yes |
| BN02 | Upgrades L1–5, preview, unboxing | An upgrade changes the silhouette and unlocks at least one new action; no build time. | BN01, EK01 | 3 | 4 — The world visibly growing. | Yes |
| BN03 | Specialization (L4) | No two islands alike: the same building goes in different directions. | BN02 | 2 | 3 — A meaningful choice. | No (9) |
| BN04 | Exterior skins | Cosmetic, independent of level; fits the theme zone; sellable content. | BN01 | 2 | 2 — Matching a building to its theme. | No (2) |

**Economy and progression**

| ID | Feature | Why it exists | Dependencies | K | D and player value | Mandatory |
|---|---|---|---|---|---|---|
| EK01 | Currencies, materials, wallet module | Every unit has a single purpose; Pearls and entitlements are in an isolated module (moved to the server in 1.5). | TM01, TM03 | 3 | 4 — An understandable economy. | Yes |
| EK02 | Resource gathering | Timer-free pacing: materials come from effort, resource nodes refresh as you play. | EK01, AD01, KR07 | 2 | 4 — Tap-to-collect satisfaction. | Yes |
| EK03 | Crafting | Material -> furniture/decor/clothing; instant, no waiting. | EK01, BN01 | 2 | 4 — "I made this". | Yes |
| EK04 | Storehouse capacity | Limits endless stockpiling (a pacing brake). | EK01, BN01 | 1 | 2 — Indirect. | Yes |
| EK05 | Research tree | Unlocks possibilities, not power: creative tools and part families. The full tree is defined in `docs/65`. | EK01, KR05, BN01 | 3 | 4 — The joy of unlocking a new tool. | Yes |
| EK06 | Market | Inflation valve: selling surplus materials, a returning merchant. | EK01, BN01, CN01 | 2 | 3 — Making use of the surplus. | Yes |
| EK07 | Liveliness Points (CP) and Island Level | A single progression axis; its source is variety, not copies. | EK01, BN02 | 2 | 5 — "My island is growing". | Yes |
| EK08 | Economy simulator | Content is not locked until the balance numbers come out of this tool. | TM03, EK01 | 3 | 2 — Indirect: neither walls nor gaps. | Yes |

**Creatures**

| ID | Feature | Why it exists | Dependencies | K | D and player value | Mandatory |
|---|---|---|---|---|---|---|
| CN01 | NPC core | The island must react (the loop's "CANLAN" ("COME ALIVE") step); cheap simulation. | KR01, KR07 | 3 | 3 — The first visitor arriving by boat. | Yes |
| CN02 | NPC requests | A Coins source and a guided mini-quest; no penalty for declining. | CN01, IL01 | 2 | 3 — Small, illustrated goals. | Yes |
| CN03 | Resident stories | A light story that colors the sandbox without directing it. | CN02 | 2 | 3 — Getting attached to residents. | No (11) |
| CN04 | Pets (3) | A visible friendship path without gambling; no mandatory care. | CN01 | 2 | 3 — A cat that follows you around. | Yes |

**Content systems**

| ID | Feature | Why it exists | Dependencies | K | D and player value | Mandatory |
|---|---|---|---|---|---|---|
| IL01 | Quest system | A single bubble in the HUD; data-defined condition language; 60 quests. | TM01, TM03 | 3 | 4 — The answer to "what should I do now". | Yes |
| IL02 | 3 daily suggestions | Optional; nothing lost if skipped, no streaks, no accumulation. | IL01 | 1 | 2 — Ideas for a short session. | No (6) |
| IL03 | Island Notebook | Progression for collectors and completionists; the Creations page is a portfolio. | TM03, EK07 | 2 | 4 — Pages filling up. | Yes |
| IL04 | Achievements | Focused on creativity/exploration; no grinding. | IL01 | 1 | 2 — Small recognitions. | No (7) |
| IL05 | Discoveries | Rarities tied to night/weather, parcels with discovery markers. | SN08, IL03 | 2 | 3 — Finding the fireflies. | No (8) |
| IL06 | Event framework + 1 bundled event | An event is a data pack; in 1.5 the same pack is downloaded from the CDN. | IL01, TM03 | 3 | 3 — The season changing the island. | Yes |
| IL07 | Weekly creative theme (local) | A weekly suggestion with local rewards and no submission; the offline ancestor of the 1.6 challenge. | IL06, SN04 | 1 | 3 — A new build idea every week. | No (12) |
| IL08 | Mini-games (fishing, rhythm) | A game layer on the Pier and Music Studio activities; scope capped at 2. | BN01, KR05 | 3 | 3 — A short break from building. | No (4) |
| IL09 | Sample islands and local visit mode | The first feeling of "other islands"; the first user of the read-only visit mode (1.5 only adds a transport layer). | TM12, MG05 | 2 | 3 — Inspiration and "how did they make that" curiosity. | Yes |

**Store, safety, backup**

| ID | Feature | Why it exists | Dependencies | K | D and player value | Mandatory |
|---|---|---|---|---|---|---|
| MG01 | `Iap` plugin, entitlement cache, restore | Ad-free revenue; serverless verification (non-consumables, re-read from the store). | TM04 | 2 | 4 — What you bought comes back on every device. | Yes |
| MG02 | Store screen, bundles, Founder's Pack | Part variety is sold, abilities are not; price and contents are clear. | MG01, MG03, EK01 | 2 | 3 — Transparent shopping. | Yes |
| MG03 | Parent gate and parent area | Purchases, external links, external sharing and export/import must not be in front of the child (K14). | SN03 | 2 | 4 — Parental trust; store approval. | Yes |
| MG04 | Kid Mode (not a separate mode, the default state) | Everyone is protected as if they were a child: a word picker instead of free text, a monthly spending limit. Free text can only be enabled through the parent gate; relaxations stay on the device and are reset with a single tap. | MG03, YR06 | 2 | 4 — A safe default. | Yes |
| MG05 | Export/import and OS backup | The only protection against device loss while there is no server. | TM02 | 2 | 4 — Moving the island to a new phone. | Yes |
| MG06 | "Delete my data" and privacy screen | A store and regulatory requirement; trust. | TM02, MG03 | 1 | 2 — Control stays with the player. | Yes |

### 3.3 Summary numbers

| Measure | Value |
|---|---|
| 1.0 feature count | 97 |
| Mandatory (cannot be cut) | 80 |
| Mandatory but a cut candidate via ADR | 5 (YR14, YR18 partial, AD04, YR15, YR09 partial) |
| Not mandatory (cut order fixed) | 12 |
| Features with R = 5 | 2 (YR01, KR02) |

### 3.4 Deliberately not in 1.0

| Not included | Why | When |
|---|---|---|
| Accounts, cloud save, friends, online visits, reactions | K0 | 1.5 |
| Selling Pearls, subscriptions, consumables | Require server verification (K11) | 1.5 / 1.6 |
| Challenges with submissions, public discovery | Moderation operations | 1.6 |
| Notifications | K15: nothing to notify about; no permission is requested | Candidate for the online era |
| Timers, construction slots, speed-ups | K15 | Never |
| Third-party analytics/crash SDKs | K12; plan §7.9 | Not the default in any release (by ADR). The 1.5+ event stream only from profiles verified through the parent gate and with parental consent; never from child profiles |
| Age question | K14 | 1.5 (age band in the account flow) |
| English and other languages | K17 | 1.1–1.2 |
| Remaining 8 buildings, L6–7, house interiors, 300 parts | Scope | 1.1–1.2 |
| Video clips | Fragile in WebView | 1.1 |
| Island Diary, Living Creation, Discovery Balloon | Post-MVP in plan §13; closed as 1.1 at G0 (§8) | 1.1 |
| Ezgi Kutusu (Melody Box), Stage mode, rule blocks, pattern generator | Plan §4.11 | 1.1–1.2 |
| Festival Pass (non-consumable, does not expire) | Plan §10.2; the Anı Dükkânı (Memento Shop) mechanism is in 1.0 (docs/28) | 1.1–1.2 |
| Second island, world map, Master Works, Blueprint market, co-building | Chunk streaming + server | 2.0 |
| Loot boxes, ads, selling power, Pearls -> Coins conversion | K5 | Never |
| Free chat | K10 | Never |

### 3.5 Cut order

Trigger: a gate date on the critical path slipping by more than 1 week (`docs/60` §8), or total 1.0 complexity exceeding 260 (`docs/59` §8).

**A. Non-mandatory features (the product owner decides, no ADR needed; cut in order)**

| Order | Feature | What happens in 1.0 if cut | Where it goes |
|---|---|---|---|
| 1 | AD07 Weather presets | Weather is always clear; the Sky Dial only picks the time | 1.1 |
| 2 | BN04 Exterior skins | Buildings only have their level appearance | 1.1 (as sellable content) |
| 3 | AD05 Zone tagging | The music layer only changes with time of day | 1.1 |
| 4 | IL08 Mini-games | Fishing and rhythm become activity animations only | 1.1 |
| 5 | YL07 Multi-select, groups, align | Single-object moves only; the group tool in the editor stays | 1.1 |
| 6 | IL02 3 daily suggestions | A single quest bubble only | 1.1 |
| 7 | IL04 Achievements | The achievements page is hidden in the Notebook | 1.1 |
| 8 | IL05 Conditional discoveries | Only parcels with discovery markers remain | 1.1 |
| 9 | BN03 Specialization | L4 has a single path; the choice is added in 1.1 (the `spec` field in the save schema stays empty) | 1.1 |
| 10 | YR17 Creation Health indicator | The budget bar and the unsupported-part banner remain; no coplanar warning | 1.1 |
| 11 | CN03 Resident stories | Residents only give requests | 1.1 |
| 12 | IL07 Weekly creative theme | Inspiration cards do the same job | 1.1 |

**B. Features named in the plan's 1.0 row (cutting requires an ADR)**

| Order | Feature | Reduced form |
|---|---|---|
| 1 | YR14 Nested modules | Not in 1.0; copying as a Blueprint remains |
| 2 | YR18 Master Build tools | Symmetry, nudge arrows and floor section remain; array/radial/along-path duplication and custom guides in 1.1 |
| 3 | AD04 Terrain height | Painting and water only; height in 1.1 |
| 4 | YR15 Open and modify | Only the sample Creations on the Inspiration board can be opened |
| 5 | YR09 Shape handles | Only stretch and corner rounding; bend, roof pitch, arch opening and step count in 1.1 |

**C. Never cut under any circumstances:** TM01, TM02, TM05, TM06, SN01, SN02, SN11, YL01, YL04, YR01–YR06, YR10, KR01–KR03, EK07, MG01, MG03, MG05. If one of these is not ready, the feature is not cut; **the release date slips**.

## 4. Data

1.0 scope is tracked in the feature file in `docs/59` §4 with the `release: "1.0"` and `mandatory` fields. For a release candidate, the scope lock goes into version control in the format below; every row must be filled in by G12.

```json
{
  "release": "1.0.0",
  "frozenAt": "G9",
  "saveVersion": 1,
  "contentVersion": "1.0.0",
  "features": [
    { "id": "YR05", "status": "done", "gate": "G5", "evidence": "tests/e2e/creation-bake.spec.ts" },
    { "id": "AD07", "status": "cut", "movedTo": "1.1", "adr": null }
  ],
  "content": {
    "buildings": 16, "parts": 60, "decor": 180, "characterParts": 120,
    "pets": 3, "themes": 2, "recipes": 40, "quests": 60, "events": 1
  },
  "flagsOff": ["online.account", "online.sync", "online.friends", "online.visit", "online.challenge", "online.publicDiscovery", "shop.pearlPacks", "shop.club", "world.map"]
}
```

`status` values: `planned`, `in_progress`, `done`, `cut`. See `docs/47` for data schemas.

## 5. Failure cases

| Case | Cause | Prevention | Detection | Recovery |
|---|---|---|---|---|
| Scope creep | A chain of "small additions" | Add-remove rule; the 1.0 row count and total K are tracked | Count increase in the weekly review | The §3.5 A list is applied |
| Growing content without passing a gate | Schedule pressure | Gate rule (plan §11.1) | The next phase's branch opened with no gate report | The branch is frozen |
| G8 fails (the slice is not fun) | A core assumption is wrong | The slice is tested before content | `docs/53` §3.4 criteria | Content is not scaled up; the core is redesigned (`docs/53` §3.9) |
| A DoD item cannot be measured | The item is written in words with no test | Every item in §6 has a measurement method | G12 audit | A test is written; an item without a test does not count as "done" |
| A mandatory feature is not ready | Estimation error | The §3.5 C list is fixed in advance | Critical path slip | The release date slips; the feature does not ship half-done |
| A cut feature leaves traces | The code was cut, but a UI entry or content reference remains | Cut = turning off the flag + content validator | Content validator: a definition referencing a disabled flag fails | The reference is removed or a flag condition is added |
| A 1.0 player hits the AS 25 cap early | The time curve predicts AS 25 on day 90 (1.0 cap is 25; lifetime curve); fast players get there sooner | "Day the cap is reached" output in the simulator; overflow CP is kept (§8); the novelty multiplier after AS 20 cuts off grinding | Simulator: the active profile reaches the cap in < 75 days | The 1.1 schedule is pulled forward, or the AS 21–25 thresholds / supply of new types are rebalanced (no waits are added, K15) |

## 6. Testing and acceptance criteria

### 6.1 1.0 Definition of Done (DoD)

The measurable form of the definition in plan §16. No row counts as done without "evidence".

| # | Criterion | Measurement method | Threshold |
|---|---|---|---|
| D01 | Every feature on the 1.0 feature list works and is documented | `status: done` or `cut` in the scope lock file | 100% |
| D02 | Full playthrough from start to finish in airplane mode | Manual scenario + Playwright run with no network | 0 blockers apart from purchases |
| D03 | First 60 minutes flow verified | Headless bot + 8 human tests | Bot 100%; 0 sticking points for humans (P0/P1) |
| D04 | All budgets on the min device | `docs/37` budget tests on a real device | Plan §7.6 table |
| D05 | Synthetic island with 5,000 objects | Synthetic island run, min device | >= 30 fps |
| D06 | Crash-free sessions | Closed beta, store dashboards | >= 99.5% |
| D07 | Save durability | Process kill at every write step, corrupt bytes, full disk | 100% pass, 0 data loss |
| D08 | Export -> import on another device | Manual tests iOS -> Android and Android -> iOS | Island, character, Blueprints and progress (excluding purchases) complete |
| D09 | Restore from OS backup | Wipe and reinstall with iCloud device backup and Android Auto Backup | The island comes back |
| D10 | Save migration | Golden files from 2 versions back | Load, and re-write byte-identical |
| D11 | Content validator | `pnpm content:build` | 0 errors |
| D12 | Layout sweep | 6 screens x 5 language packs x 150% text scale | 0 overflow/clipping/overlap |
| D13 | Proof of adding a language pack | A trial language folder is added | The game opens in that language with no code changes |
| D14 | No timers | Code scan + UI scan (counter/clock components). K15 exemptions: the 3-minute undo window for spending Pearls, the 30 s wait after 3 wrong answers at the parent gate, and the 30-day undo window for online account deletion are safety delays and are exempt from this test | 0 |
| D15 | Purchase edge cases | Sandbox in both stores: cancel, pending, refund, restore, double tap, Family Sharing (iOS only) | All green |
| D16 | Kid Mode, parent gate, "delete my data" | Manual scenario + Playwright | Works; 0 ungated paths to purchases/external links |
| D17 | Economy simulator | 5 profiles x 180 days + long-horizon run (`docs/24` §3.12) | Target curve +-15%; 0 "no progress for 48 hours" alarms; A1–A17 green |
| D18 | Online readiness | Every row of the plan §7.10 table + fake server contract tests | All green |
| D19 | Text-free build | First-60-minutes bot with the `empty` language pack + human test | Completes |
| D20 | Icon quality gates | Legibility, silhouette, distinctiveness, color blindness, child recognition | All icons pass; 0 emoji/symbol characters in source |
| D21 | Fitting test | Pairwise combinations x 20 poses, all parts | 0 errors |
| D22 | Ages 4–6 playtest | `docs/53` §3.5 protocol, repeated with the 1.0 build | >= 4 of 5 children |
| D23 | Creativity criteria | Plan §4.11 (a), (b), (c) | All three met |
| D24 | No data leaves the device | 60 min of play under network monitoring (proxy) | 0 requests apart from store endpoints |
| D25 | Bug status | Bug tracker | Open P0/P1 = 0 |

### 6.2 Severity levels

| Level | Definition | For 1.0 |
|---|---|---|
| P0 | Data loss, crash, purchase bug, child-safety violation, progression-blocking bug | Release blocker |
| P1 | Wrong behavior in the main flow; a workaround exists but the player cannot find it | Release blocker |
| P2 | Bug in a secondary flow; visual glitch | May wait for a 1.0.x patch (up to the number in §8) |
| P3 | Polish | Queued |

## 7. Dependencies

- `docs/00` §10.2, §16 (source scope and DoD).
- `docs/59` (IDs, scores), `docs/60` (order and critical path).
- `docs/53` (slice and playtest protocol), `docs/54` (releases that cut features move to).
- `docs/49`, `docs/50` (test and QA details), `docs/64` (release checklist).
- Feature design details: the relevant system document in `docs/08`–`docs/45`.

## 8. New constants (proposed)

| Constant | Value | Note |
|---|---|---|
| 16 buildings for 1.0 (final) | Ev (House), Atölye (Workshop), Depo (Storehouse), Usta Kulübesi (Master's Hut), Bahçe (Garden), Koru ve Taş Ocağı (Grove and Quarry), Hayvan Köşesi (Animal Corner), İskele (Pier), Kütüphane (Library), Laboratuvar (Laboratory), Gözlemevi (Observatory), Müzik Stüdyosu (Music Studio), Spor Sahası (Sports Field), Kafe (Cafe), Pazar (Market), Meydan (Square) | The plan value was accepted at G0; same as `docs/10`. In 1.0 the Laboratory produces glass (the 10th material) + surface effects |
| 8 buildings left for 1.1–1.2 (final) | 1.1: Terzi (Tailor), Liman (Harbor; with the Discovery Balloon), Müze (Museum), Sanat Stüdyosu (Art Studio); 1.2: Sera (Greenhouse), Foto Stüdyosu (Photo Studio), Plaj ve Havuz (Beach and Pool), Oyun Parkı (Playground) | The plan value was accepted at G0; `docs/54` |
| Number of bundled sample islands | 6 | Enough variety to appeal to at least one of each player type; size budget in `docs/37` |
| CP overflow beyond the AS cap | Kept; counts toward AS in the next release | A 1.0 player loses no progress at the cap |
| Simulator output: day the cap is reached | Product decision (plan §3.2): the active profile reaches AS 25 (the cap) and 22 parcels on day 90; AS 40 around year 2; the casual profile reaches AS 40 in 4–5 years | Verified with the simulator |
| Number of P2s that may stay open in 1.0 | <= 15 | For the release decision |
| Scope lock point | G9 | No features are added to 1.0 after this |
| Cut trigger | Gate slip on the critical path > 1 week, or total K > 260 | Shared with `docs/59`, `docs/60` |

**Contradictions found in the plan that affect this file (closed at G0):**

1. Plan §8 says "MVP content target: 24 buildings x 5 levels"; the 1.0 row in §10.2 says "16 buildings". Closed at G0: 16 buildings in 1.0, the remaining 8 in 1.1–1.2; content target 16 buildings x 5 levels, 60 building parts, 180 decor items, 120 character parts, 3 animals, 2 themes, 40 recipes, 60 quests, 1 event pack (this file is consistent).
2. The time curve (plan §3.2) versus the 1.0 cap. Updated by product decision (lifetime progression): the time curve gives AS 20 and 16 parcels on day 30, AS 25 and 22 parcels on day 90 (1.0 cap: AS 25, 22 parcels); overflow CP is kept and applied retroactively when the cap rises; 1.1 = AS 28 / 26 parcels, 1.2 = AS 32 / 30, 1.3 = AS 36 / 33, 1.4 = AS 40 / 36.
3. Plan §4.11 counts "Living Creation" in the 1.0 list; §13 items 7–8 say "post-MVP". Closed at G0: Living Creation is 1.1 (YR19; this file is consistent).
4. Plan §3.16 (day 7) says "Island Diary first page"; §13 item 4 says "post-MVP". Closed at G0: Island Diary is 1.1 (IL10; this file is consistent).
5. Plan §3.2 (day 3) and §3.16 (day 5) say "friend code/visits, reactions". Closed at G0: friends/visits/reactions are 1.5; in 1.0 their counterparts are sample islands and Blueprint codes (this file is consistent).
6. Plan §10.2 counts "Kid Mode" in 1.0; K14 says "age is not asked". Closed at G0: Kid Mode is not a separate mode but the default state; an adult who passes the parent gate relaxes it item by item (free-text names, share sheet, export/import); relaxations stay on the device and are reset with a single tap; age is not asked in 1.0 (this file is consistent).
7. Plan §7.3 includes `timer` in `BuildingState{level, spec, timer}`. Closed at G0: `BuildingState{level, spec}`; the `timer` field was removed from the plan and from `docs/47`.
