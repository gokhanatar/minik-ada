# 04 — Target Audience

> Scope: 1.0 is the main subject (Turkish only, Turkey first; iOS + Android). In 1.1–1.2 the audience grows with additional language packs. In the online era (1.5+) a parent account and consent flow are added; the age-tier definitions do not change.

## 1. Purpose and principles

**Target: everyone 4+.** The same game, with the same systems and the same pieces, serves three age tiers: 4–7, 8–14, 15+. There is no separate "kids' edition".

Principles:

- **Very low floor, very high ceiling, no walls.** A 4-year-old makes something in the first minute; an adult builds a work that takes weeks; moving between tiers is unrestricted.
- **Age is never asked (K14).** 1.0 has no age screen; everyone is protected as if they were a child. Tier differences are handled not by **age-based locks** but by the **tier** and settings the player chooses.
- **Not childish; simple and elegant.** The visual language attracts children without putting adults off.
- **The fourth stakeholder is the parent.** Parents do not play, but they make the download, purchase and trust decisions.
- For each tier, **needs**, **barriers** and **success criteria** are written separately and validated by a separate playtest.

## 2. Decisions

| Decision | Effect on the audience |
|---|---|
| K14 | 4+; no data collection; external links and purchases behind the parent gate; age is never asked |
| K18 | Non-readers can play; text-free build test |
| K19 | Icons are the primary language; child icon-recognition test gate |
| K20 | The same system is "lego" for a child and a "design tool" for an adult |
| K15 | Waiting is meaningless for a child; no selling of time to adults |
| K2 | One-handed portrait use |
| K17 | 1.0 is Turkish |
| K10, K12 | No chat, no accounts, no strangers |
| plan §4.11 | Three tiers: Easy Build, Free Build, Master Build |
| plan §5.4 | Rules for playing without reading, 64 dp core buttons |

## 3. Rules and flows

### 3.1 Tier 4–7 (no reading, one finger, Easy Build)

**Who:** Preschoolers and children just starting to read. Usually a parent's phone or the family tablet. Sessions of 5–15 minutes; often with an adult nearby.

#### Needs

| Need | Design that addresses it |
|---|---|
| Understand without reading | Icons first; tutorial = ghost finger + the character performing the action + the object's hint animation; optional voice guidance |
| Instant results | Every confirmation produces an instant result; no counters or clocks |
| Unable to do it wrong | Easy Build: magnet snapping only, automatic supports; everything can be undone; no failure screen |
| Large, easy targets | 64 dp core buttons; wide magnet radius; "tap to pick up, tap to drop" option |
| Leave their own mark | An emblem (3 pictograms) replaces a name; flags, signs and T-shirt prints via the Drawing Board |
| Joy of repetition | Unboxing, rotating and placing respond with sound and squash-and-stretch every time |
| Familiar things | Animals, houses, gardens, boats; an object's icon = the in-world object itself |
| Playing together | Understandable while a parent sits alongside; turning the device to show something (overview, photo mode) |

#### Barriers

| Barrier | Risk | Solution | Document |
|---|---|---|---|
| Cannot read | Does not understand the quest, the cost or the error | Illustrated requests and quests; 1–5 dots, a filling jar; missing materials as faded outlines; status pictograms | `docs/27`, `docs/14` |
| Two-finger gestures are hard | Cannot rotate or zoom the camera | A button equivalent for every two-finger gesture (zoom in, zoom out, rotate) | `docs/18`, `docs/19` |
| Low drag precision | Cannot put an object where they want | Tap to pick up, tap to drop; wide magnet; one-tap fix (`fixes[]`) | `docs/19` |
| Abstract numbers and money | "Why can't I get it?" | Requirements are laid out as pictures; if sufficient, the confirm button bounces, otherwise it sleeps; tapping a missing item moves the camera to its source | `docs/24` |
| Short attention span | Drops off in long chains | Each step 30–90 s; no menu lock longer than 3 s; every step can be skipped | `docs/61` |
| Accidental deletion | Their work is lost | Separate store and delete; deleting a creation with >= 10 pieces, a building or a blueprint asks for confirmation; Recycle Bin | `docs/14` |
| Accidental purchases, external links | Parental trust is broken | No shop button on the main HUD; parent gate (written or arithmetic) | `docs/25`, `docs/42` |
| Harsh error feedback | Gets scared and quits | No "wrong" sound; a soft "nope" chime + a solution animation | `docs/34` |
| Menu depth | Gets lost | New players see only the Build and Me buttons; progressive unlocking | `docs/61` |
| Narrow, tall phone screen | Small fingers, large device | One-handed layout; all tools in the lower half; side panel on tablets | `docs/44` |

#### Success criteria

| Criterion | Target | Method |
|---|---|---|
| First building without help | >= 4 of 5 children | Ages 4–6 playtest, text-free build |
| First outfit change without help | >= 4 of 5 children | same |
| First Easy Build creation without help | >= 4 of 5 children | same |
| Building something recognizable in 10 minutes and giving it a name or emblem | >= 4 of 5 children | G5 criterion (a) |
| Icon recognition ("what happens if you press this?") | >= 4 of 5 children for each icon | Icon quality gate |
| Passing the parent gate | 0 of 5 children | Playtest |
| Asking an adult for help in the first 15 minutes | <= 2 times (median) | Observation (§8) |
| Asking for "again" at the end of the session | >= 4 of 5 children | Observation |

### 3.2 Tier 8–14 (creative editor, collections)

**Who:** Children and teens who read and have gaming experience. Their own device or a family device. Sessions of 15–40 minutes. Strong drive for mastery, collecting and "showing off".

#### Needs

| Need | Design that addresses it |
|---|---|
| Mastery and "I made this" | Free Build: free positioning, rotation, scale, duplicate, mirror, group, shape handles; Animate |
| Collecting and completing | Island Notebook pages; conditional discoveries; seed, fish and record collections |
| Speed | Tutorial can be skipped; draw-and-drag paths and fences; duplicate; rebuilding from a blueprint |
| Their own rules | Zone tagging and naming; themes are not forced; Inspiration cards (unscored) |
| Showing off | Their own works in the Museum (1.1); portfolio in the Notebook; Island Diary (1.1); photo mode; blueprint code |
| Humor | Funny accessories; silly machines with Animate; emotes |
| Exploration | Night- and weather-dependent discoveries; exploration markers on parcels; Discovery Balloon (1.1) |

#### Barriers

| Barrier | Risk | Solution | Document |
|---|---|---|---|
| Impatience | Skips the tutorial, then gets lost | Every step can be skipped but hint animations remain; tutorial replay in Settings (S); tapping a locked item shows a picture of what unlocks it | `docs/61` |
| External sharing is behind the parent gate | Disappointment | Inward-facing showcase (Notebook; 1.1: Museum, Diary); side-by-side showing; sharing the blueprint code together with a parent | `docs/30` |
| "Kids' game" perception (12–14) | Rejects it | Simple, elegant visual language; deep editor; Master Build is not age-locked | `docs/35` |
| Pocket money and purchase requests | Friction with parents | Piece variety is sold, abilities are not; free players can build a beautiful island; no time-limited offers | `docs/25` |
| Burning through it in one session | "Finished" in 3 days | Effort and threshold pacing; a meaningful unlock every 5–10 minutes; deep collections | `docs/06`, `docs/24` |
| Comparison pressure | "Mine is bad" | No scores, stars or rankings; the health indicator never says "bad" | `docs/14` |
| Trying inappropriate names or shapes | Moderation risk | In 1.0 content never leaves the device; names pass a local filter; word picker under default child protection (free-text names only once relaxed via the parent gate) | `docs/33` |
| Editor complexity | Overwhelmed by the number of tools | Advanced tools unlocked progressively through research; new players see 6 buttons | `docs/14` |

#### Success criteria

| Criterion | Target | Method |
|---|---|---|
| Second creation without guidance | >= 6 of 8 players | Vertical slice criterion (plan §10.1) |
| First named creation within the first 30 minutes | >= 7 of 8 players | Ages 7–10 playtest |
| Switching to Free Build voluntarily (in the first 2 sessions after it unlocks) | >= 5 of 8 players | Observation + local event log (§8) |
| Completing at least 1 collection page in the first week | >= 50% of beta players | Local ring buffer, beta file |
| Returning for a third session | >= 60% of beta players | Beta file (§8) |
| Showing their own creation when asked "Did you make this?" | >= 7 of 8 players | Playtest exit question |

### 3.3 Tier 15+ ("cozy" and decor players)

**Who:** Young adults and adults. They want to relax, arrange things and build something beautiful. Sessions of 5–20 minutes (short breaks during the day) or 45+ minutes (evening project). Their own device, one hand.

#### Needs

| Need | Design that addresses it |
|---|---|
| Relaxation | No timers, streaks or notifications; layered calm music; ambient life |
| Aesthetic control | Master Build: precision nudge, symmetry, array and radial duplication, guide lines, floor cross-section, palette management |
| Theme zones | Zone tagging; themes emerge from pieces; per-parcel theme application |
| Deep projects | Nested modules; 150 pieces (1.0), 300 (1.2); Free Workshop; Master Works (2.0; `docs/63`) |
| Photography | Photo mode: free camera, FOV, time of day and lighting, filters, frames, tilt-shift |
| Respectful monetization | Direct prices, content lists, permanent ownership; no ads |
| Suits short sessions | Launch <= 5 s; autosave; natural stopping point at session end; "where you left off" bubble |
| One hand | Portrait; all tools within the thumb arc; left- and right-handed layouts |

#### Barriers

| Barrier | Risk | Solution | Document |
|---|---|---|---|
| "Kids' game" prejudice | Does not download, or quits within the first 5 minutes | Adult-made islands in store screenshots; clean UI; hinting at editor depth in the first session (locked tool silhouettes) | `docs/64`, `docs/61` |
| Tutorial impatience | Wants to skip every step | Every step can be skipped; labels on by default (adults read quickly) | `docs/61` |
| Precision on touch | Pieces do not sit exactly right | Nudge arrows (1 sub-unit), magnet detail, alignment guides, zoom down to 3 m | `docs/14`, `docs/18` |
| Easy Build feels slow | Gets bored | Free tier switching; Free and Master Build unlock through research and player choice, no age locks | `docs/14` |
| Content ceiling | Gap after AS 25 in 1.0 | Endgame systems, weekly creative theme, conditional discoveries | `docs/63` |
| Parent gate friction | Adults hit the gate on every purchase | The gate is a single step; "don't ask again this session" option in Settings (behind the gate) (§8) | `docs/25` |
| Online expectations | Looks for friends' islands, cloud saves | Honest status in the World tab; `.minik` export; blueprint code | `docs/29`, `docs/41` |
| Editor density on small screens | Toolbars take over the space | Contextual ring; half-height bottom sheet; smallest target 320x568 dp | `docs/14`, `docs/44` |

#### Success criteria

| Criterion | Target | Method |
|---|---|---|
| A work that is **not** in the catalog within 30 minutes | >= 6 of 8 adults | G5 criterion (b) |
| Two players' works for the same Inspiration card are clearly different | >= 80% of pairs in the judges' assessment | G5 criterion (c) |
| Reaching at least 1 advanced tool (symmetry, array, guides) in the first week | >= 40% of beta adults | Local ring buffer (§8) |
| D1 and D7 retention | D1 >= 40%, D7 >= 15% | G13, store metrics |
| Self-assessment "this game is for me" | >= 6 of 8 adults | Playtest exit question |
| First photo and share card | >= 70% in the first session | Playtest |

### 3.4 Parent (decision maker)

| Topic | Content |
|---|---|
| Need | Trust (no ads, no strangers, no data), spending control, being able to see what the child does, creative and calm content |
| Barrier | Trust not coming across on the store page; the "free game = trap" prejudice; device sharing; not knowing about backups |
| Design that addresses it | Clear trust statement in the store text; parent gate; monthly spending limit setting (default 250 TRY); "Adan bu cihazda saklanır" ("Your island is stored on this device") notice and export in Settings; parent dashboard (time, spending summary; S) |
| Success criterion | >= 4 of 5 parents say "I'd let my child play this" after a 2-minute review; pass the parent gate on the first try; find how to back up without help |

### 3.5 One system, three tiers

| System | 4–7 | 8–14 | 15+ |
|---|---|---|---|
| Creation Editor | Easy Build: magnet snapping, 6 buttons | Free Build: position, rotation, scale, handles | Master Build: symmetry, array, guides, modules |
| Naming | Emblem (3 pictograms) | Emblem + short name (word picker under default protection) | Free-text name (24 characters, local filter; only once relaxed via the parent gate) |
| Quests | Illustrated bubble, progress ring | Same + Notebook list | Same; mostly their own projects |
| Quantity display | Dots and jars | Dots + small numbers | Numbers |
| Camera | Zoom and rotate with buttons | Gestures | Gestures + photo mode free camera |
| Character | Preset outfit sets, color circles | Slot-by-slot selection, their own prints | Saved outfits, palette |
| Collections | Animals, "new" sparkle | Page completion | Rare conditional discoveries |
| Economy | Illustrated cost; "enough" or "not enough" | Saving Coins (Sikke), Market | Yields, Storehouse, balance |
| Photo | One-button guided shot | Poses, filters, frames | Free camera, FOV, lighting |
| Session | 5–15 min | 15–40 min | 5–20 min or 45+ min |

### 3.6 Tier and setting defaults

Because age is never asked, defaults are chosen for the **youngest player**; more advanced tiers come through the player's own action.

| Setting | Default | Who changes it | Note |
|---|---|---|---|
| Editor tier | Easy Build | Player (button unlocked via research) | Switching back is unrestricted |
| Show labels | On | Player | The layout is complete without labels too |
| Voice guidance | Off; one-tap choice on first launch (speaker icon) | Player | Everything is understandable when off |
| Tap to pick up, tap to drop | Off; suggested after 2 failed drags (§8) | Player | The suggestion is accepted with one tap |
| Camera buttons (zoom, rotate) | Visible | Player can hide them | Mandatory alternative for ages 4–6 |
| Parent gate (purchases, external sharing, export/import, store links) | Always on | Cannot be turned off | K14 |
| Kid Mode restrictions (word picker, share sheet, export/import; break suggestion) | On; not a separate mode but the default state (closed in G0: see `docs/01` §5.2 row 15) | Parent (behind the gate) relaxes them one by one | Relaxations stay on the device and reset with one tap; free-text name entry is enabled this way |
| Monthly spending limit | 250 TRY | Parent | — |
| Haptics | On | Player | — |
| Reduced motion | Follows the system setting | Player | — |

### 3.7 Tier transition flow

```
Easy Build (default)
  -> the "Serbest el" ("Free hand") research in the Library is completed OR the player taps the tier button in the editor (visible after the research)
Free Build
  -> the "Usta aletleri" ("Master tools") research branch is completed
Master Build
From any tier, the player can step down one tier with a single tap inside the editor; the choice is remembered per creation.
```

Rule: the tier changes **tool visibility**; it does not change the piece catalog, the budget or the save format. A work made in Master Build can be opened in Easy Build (tools hidden, the work stays intact). Research names and costs: `docs/14`, `docs/11`. Full definition of the tree: `docs/65`.

### 3.8 Market and device assumptions (1.0)

| Topic | Assumption |
|---|---|
| Language and region | Turkish; Turkey first; regional pricing |
| Device (4–7) | Family tablet or a parent's mid-range Android phone; the low-memory tier matters |
| Device (8–14) | Mostly mid-range Android |
| Device (15+) | Mixed; higher iPhone share |
| Connectivity | Offline play is assumed (car, school, holidays) |
| Store listing | Designed to comply with Kids Category / "Designed for Families" rules; the formal listing decision is made before release (plan §15 question 6) |

### 3.9 Playtest protocols

| Test | Participants | Build | Duration | Measured |
|---|---|---|---|---|
| T-A | Ages 4–6, 5 children, accompanied by a parent | Text-free (`empty`) | 15 min | §3.1 criteria; every icon they get stuck on is recorded |
| T-B | Ages 7–10, 5 children | Turkish | 30 min | §3.2 criteria |
| T-C | Ages 11–14, 3 players | Turkish | 30 min | "Kids' game" perception, tier switching |
| T-D | 15+, 8 players (at least 3 with decor-game experience) | Turkish | 30 min | §3.3 criteria |
| T-E | 5 parents | Turkish | 10 min | §3.4 criteria; parent area |

Rules: the observer does not guide; in child tests the only instruction is "do whatever you want"; help requests are counted and answered after waiting 20 s; the session screen recording and touch trace are kept locally on the device and taken with parental consent; no personal data is kept (only the age band and participant code).

## 4. Data

Tiers are **not stored** at runtime (no age information is collected). What is stored are the settings the player chooses (schema: `docs/47` `Player.settings`):

```json
{
  "settings": {
    "editorTier": "easy",
    "showLabels": true,
    "voiceGuide": false,
    "tapToPickPlace": false,
    "cameraButtons": true,
    "relaxations": [],
    "monthlySpendLimit": 250,
    "haptics": true,
    "reducedMotion": "system",
    "handedness": "right"
  }
}
```

Playtest record (in the repository under `playtests/`; contains no personal data):

```json
{
  "sessionId": "playtest.t_a.s03",
  "protocol": "T-A",
  "ageBand": "4-6",
  "build": { "version": "0.8.0", "locale": "empty" },
  "minutes": 15,
  "results": {
    "firstBuildingUnaided": true,
    "firstOutfitUnaided": true,
    "firstEasyCreationUnaided": false,
    "helpRequests": 3,
    "parentGatePassed": false,
    "stuckIcons": ["ui.action.confirm_01", "ui.action.rotate_01"]
  },
  "notes": "Thought the confirm button was part of the object; tapped the camera twice."
}
```

## 5. Failure cases

| Case | Cause | Prevention | Detection | Recovery |
|---|---|---|---|---|
| A child gets lost in Free or Master Build | Accidental tap on the tier button, or an older sibling's setting | The tier is remembered per creation; the way back to Easy Build is always visible | Only invalid placement attempts in the editor for 30 s | The editor bounces the "Back to Easy Build" icon (one tap) |
| An adult finds the game childish | Only big buttons and simple steps in the first minutes | Every step can be skipped; depth is hinted at with silhouettes | T-D exit question | Store screenshots and the first-10-minutes flow are reviewed |
| A child passes the parent gate | The gate is too easy or predictable | Written and arithmetic gate; a different question every time | Pass count > 0 in the T-A test | Gate difficulty is increased; release is blocked |
| An adult is frustrated by the parent gate | Gate on every purchase | "Don't ask again this session" (behind the gate) | T-E and support requests | The setting default is reviewed; the gate is not removed |
| A child cannot understand an icon | Abstract concept (undo, group) | The icon animates the action; long press shows a preview | Recognition test < 4/5 | The icon is redesigned; not shipped until it passes |
| A sibling ruins a work on a shared device | Single profile | Undo, Recycle Bin, daily automatic backups (last 7), named instant backups | Support request | Restore from Settings (`docs/39`) |
| An adult cannot enter a free-text name under default protection | Default protection | One-by-one relaxation in the parent area (free-text name); the word picker is rich anyway | Number of taps on the lock pictogram on the name screen | The lock pictogram leads to the parent area |
| A reading child turns labels off and gets lost | Curiosity | The layout is complete without labels; the setting comes back with one tap | — | — |
| An 11–14-year-old skips the whole tutorial and cannot find the editor | Speed | The editor gate always gives a hint on the first tap on the Workshop; the first creation quest stays in the bubble | No creation in the first 45 minutes | The quest bubble points to the Workshop; no pressure |
| No children can be found for testing | Access | Plan §15 question 6 is closed in Phase 0 | G0 | Partnership with a kindergarten or family network; G8 is not passed without testing |

## 6. Tests and acceptance criteria

- The T-A, T-B and T-D tests are run at least once each at the vertical slice (G8) and before beta (G12); T-C and T-E at least once before beta.
- Plan-derived rows in the §3.1, §3.2 and §3.3 success-criteria tables (first building, outfit, Easy Build, second creation without guidance, original work in 30 minutes, distinctiveness) are **gate conditions**; proposed rows (§8) are tracked and reported.
- In the text-free build, the T-A scenario is also completed by a bot.
- Layout sweep: 6 screen sizes x 5 language packs x 150% text scale; 0 overflows.
- Core buttons 64 dp, other targets >= 48x48 dp, spacing >= 8 dp (automated measurement).
- Every two-finger gesture has a one-finger or button equivalent (checklist, `docs/19`).
- The app has no screen that asks for age, date of birth or name (verified by network monitoring and a screen inventory).
- After a tier change, the save differs at byte level only in the `settings.editorTier` field.

## 7. Dependencies

| Depends on | Why |
|---|---|
| `docs/05` | Player types (motivation axis; this document covers the age and skill axis) |
| `docs/14` | Tiers and tool unlocking |
| `docs/19`, `docs/18` | Gesture alternatives, camera buttons |
| `docs/25`, `docs/42` | Parent gate, spending limit |
| `docs/33` | Name filter, word picker |
| `docs/44` | Accessibility settings |
| `docs/49`, `docs/50` | Playtest and QA processes |
| `docs/61`, `docs/62` | First-session and first-week flows |
| `docs/64` | Store listing and age rating |

## 8. New constants (proposed)

| Name | Value | Description |
|---|---|---|
| Age tier boundaries | 4–7, 8–14, 15+ | Same as the plan; test bands split as 4–6, 7–10, 11–14, 15+ |
| `audience.t_a.help_requests_max` | 2 (median, first 15 min) | Upper limit on help requests for ages 4–6; tracking criterion |
| `audience.t_b.free_tier_adopt` | >= 5 of 8 | Voluntary switch to Free Build |
| `audience.beta.collection_page_week1` | >= 50% | First-week collection criterion for the 8–14 tier |
| `audience.beta.third_session_return` | >= 60% | Returning for a third session |
| `audience.beta.advanced_tool_week1` | >= 40% | Advanced-tool criterion for the 15+ tier |
| `audience.first_card_session1` | >= 70% | Creating a share card in the first session (not sharing it) |
| `settings.childMode` default | Plan value accepted in G0: no separate `childMode` key | Protection is the default state (K14); parental relaxations are kept one by one in `settings.relaxations[]`, stay on the device and reset with one tap |
| "Don't ask again this session" | Behind the parent gate, for the session | Reduces adult friction; store policy compliance is verified in `docs/25` and `docs/64` |
| `input.tap_pick_place.suggest_after_fails` | 2 | Tap-to-pick-up suggestion after failed drags |
| `editor.tier.stuck_hint_sec` | 30 | Play time before the back-to-Easy-Build hint |
| Playtest protocols | T-A ... T-E | Participant counts and durations in §3.9 |
| Help response delay | 20 s | How long the observer waits during a playtest |
| Research names | "Serbest el" ("Free hand"), "Usta aletleri" ("Master tools") | Working names; finalized in `docs/65` |

Because no data leaves the device in 1.0, tracking criteria are measured only from the beta feedback file and playtests (plan §7.9).
