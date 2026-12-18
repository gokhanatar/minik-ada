# 53 — Vertical Slice

> Scope: pre-1.0 — the output of Phase 8 and the subject of gate G8. The slice is not released in the store; it is the proof of 1.0's core.

## 1. Goal and principles

- The vertical slice answers a single question: **"Is this game's core fun, and can a 4-year-old and an adult both create something with the same editor?"** If the answer is "no", content is not scaled up; the core is redesigned (plan §11.1, G8).
- The slice is **narrow but full-depth**: little content, but every layer (input, validation, save, render, audio, icons, text-free flow) is at production quality. There is no placeholder art, no placeholder icon and no "we'll fix it later" entry.
- No core assumption that has not been tested in the slice moves on to Phase 9. Core assumptions: the full fitting system, the warmth of procedural art, children understanding the icons, first Creation with Easy Build, timer-free pacing, WebView performance.
- The criteria are written **before** the playtest and are not changed after it.
- Playtests follow child-safety rules: parent present, written consent, no personal data collected (the spirit of K12 and K14 applies to tests too).

## 2. Decisions

| Decision | Effect on the slice |
|---|---|
| K1 | The slice runs on the real target stack and on a real device (browser preview is not an acceptance criterion). |
| K13 | 30 character parts, 40 decor items, 25 part types, 5 buildings: all from the geometry kit. |
| K15 | Zero timers in the slice too. |
| K18, K19 | The slice is playable with the `empty` language pack (text-free build); the first 40 icons have passed the quality gates. |
| K20 | In the slice, basic parts are free, the palette is complete, and Easy Build is the default. |
| K0 | No network and no store in the slice. |

## 3. Rules and flows

### 3.1 Slice content

Expansion of plan §10.1. The "Not in the slice" column lists what is in 1.0 but deliberately left out of the slice.

| Area | In the slice | Not in the slice (stays for 1.0) |
|---|---|---|
| Character | 1 character; 30 parts (breakdown in §3.2); full fitting system proven on these 30 parts; wardrobe; walk, idle, 6 activity clips, 4 poses | Remaining 90 parts; Affinity badges; saved outfit slots |
| Island | 16x16 cells (4 parcels) + 2 unlockable parcels; one theme; flat terrain; fixed daylight + sunset transition (one-off, in the tutorial) | 22-parcel cap (island area of 36 parcels prepared up front); terrain painting and height; day/night cycle; Sky Dial; second theme |
| Building | 5 buildings: House, Garden, Workshop, Cafe, Storehouse. House and Workshop L1–3; the rest L1 | Remaining 11 buildings; L4–5; specialization |
| Resource | 4 raw (wood, stone, fiber, clay) + 2 processed (plank, fabric); Coins (Sikke); Inspiration | Metal, crystal, brick, glass; Pearls; event token |
| Crafting | 8 recipes | 32 recipes |
| Decor | 40 decor items | 140 decor items |
| Placement | The validator's 10 states; ghost; snap; context ring; undo/redo; Recycle Bin | Line-drag; multi-select; Detail Points indicator |
| Creation Editor | 25 part types; socket snap; support graph; Easy Build + Free Build; free basic parts; shape handles (stretch, bend, taper); color + pattern; Animate (3 behaviors: spin, sway, make sound); Drawing Board; baking; naming + emblem; budget 40 -> 80 parts | Master Build; Free Workshop; modules; open and modify; Inspiration cards; Blueprints and Blueprint codes; 150 parts |
| Camera and input | Full camera; gesture state machine (5 rules); single-finger equivalents | Cinematic camera paths |
| Save | Atomic writes, 3 snapshots, command log, migration skeleton (at least 1 real migration step) | Export/import; OS backup verification |
| Presentation | Photo mode; 1 share card template; audio (UI, build, character buses + 1 music loop + time-of-day layer); basic VFX | The full layered music; filter and frame variants |
| Creatures | 1 visitor NPC, 1 picture request | Other NPC types; animals |
| Flow | First 30 minutes (the first 4 rows of plan §3.16) | Minutes 30–60; quest system (the slice only has tutorial steps) |
| Icons | First 40 icons (§3.3) | The rest of the icon vocabulary |
| Tools | Debug menu; synthetic island generator; fitting test tool; playtest recorder (§4) | - |
| Store, parent gate | None (Kid Mode protection applies in the slice as the default state; the slice has no external links and no purchase surface; the share card is only saved to the device) | Phase 10 |

### 3.2 Breakdown of the 30 character parts

Goal: cover every hard case of the fitting system at least once.

| Slot | Count | Hard case |
|---|---|---|
| Hair | 5 (short, medium, long, bun, curly) | Clipping under a hat; long hair + backpack |
| Eyebrows, eyes, face detail | 3 | Overlap with glasses |
| Beard/mustache | 1 | No mask (in the slice), clearance from the necklace |
| Top | 4 (T-shirt, shirt, sweater, hoodie) | Hood + hiding earrings; under a jacket |
| Jacket | 2 | Layer +4; over the necklace |
| Bottom | 3 (trousers, shorts, skirt) | Skirt + sitting pose |
| Shoes | 2 | Foot frame |
| Hat | 3 (beanie, wide-brimmed, cap) | Fitting to the head ellipsoid; hair clipping |
| Glasses | 2 | Nose bridge + two ear points |
| Earring | 1 | Hood coverage rule |
| Necklace | 1 | Neck + chest shell curve |
| Bracelet/watch | 1 | Wrist diameter |
| Bag | 1 (shoulder strap) | Geodesic curve from shoulder to waist |
| Back | 1 (backpack) | Pushing out the hair volume |
| Total | 30 | Pairwise combination coverage x 20 poses |

### 3.3 First 40 icons

| Family | Count | Contents |
|---|---|---|
| Action icons | 18 | confirm, cancel, undo, redo, rotate, duplicate, delete, store, upgrade, color, magnet, height, scale, camera, compass, overview, collect, crafting |
| Navigation | 4 | Build, Me, Notebook, profile menu |
| State pictograms (animated) | 10 | the validator's 8 not-allowed/warning states + locked + new |
| Fix buttons | 4 | drop to ground, add support, snap to nearest valid spot, undo (banner) |
| Quantity and progress | 4 | dot row, jar, progress ring, missing (faded outline) |

Object icons (decor, material, building, clothing) are not included in this count; they are renders of the actual model.

### 3.4 Success criteria (G8)

G8 is not passed until all of them are met. The criteria come from plan §10.1 and §4.11; the measurement method is defined in this file.

| # | Criterion | Measurement | Threshold |
|---|---|---|---|
| S1 | Unprompted second Creation | General playtest (§3.6): after the first Creation in the tutorial, with no hints given, the player returns to the editor of their own accord and finishes a second Creation | >= 6 of 8 sessions |
| S2 | Unassisted core flow at ages 4–6 | Child playtest (§3.5), **text-free build**: first building, outfit change, first Easy Build Creation | >= 4 of 5 children complete all three unassisted |
| S3 | Child creativity (plan §4.11 a) | A 4–6-year-old builds something recognizable in 10 minutes unassisted and gives it a name or emblem | >= 4 of 5 children |
| S4 | Adult creativity (plan §4.11 b) | An adult produces a piece in 30 minutes that is not in the ready-made catalog | >= 3 of 4 adults |
| S5 | Diversity (plan §4.11 c) | Pieces made by two players for the same Inspiration card are clearly different | §3.8 diversity measure; >= 75% of all pairs |
| S6 | Fitting test | Pairwise combinations x 20 poses, 30 parts | 0 interpenetrations, 0 floating parts |
| S7 | Performance | Slice island + 10 baked Creations + 1 NPC on the min device | Stable 30 fps; memory <= 450 MB; no memory growth over 20 min |
| S8 | Data loss | All playtest sessions + process-kill tests | 0 |
| S9 | Text-free build | First-30-minutes bot with the `empty` pack | Completes |
| S10 | Icon recognition | §3.5 icon recognition step, action family of the 40 icons | For each icon, >= 4 of 5 children point to the right answer; an icon that fails is redesigned |
| S11 | Style sign-off | The product owner plays the slice on a real device | "This is beautiful" sign-off (the G2 style sign-off repeated at slice scale) |
| S12 | Gesture safety | Number of accidental object moves across all sessions | 0 (an object moving during a camera gesture) |

**Secondary observations (not a gate; input for decisions):** time until the first Creation; the answer to "would you like to play again?" at the end of the session; the 5 most common sticking points; tools never used; behaviors in the first 10 minutes that show a sense of "mine" (naming, taking a photo, showing it to someone).

### 3.5 Child playtest protocol (ages 4–6 and 7–10)

**Participants**

| Group | Count | Condition |
|---|---|---|
| Ages 4–6 | 5 children (2 backups) | Cannot read or is just learning; at least 2 are 4 years old; have not seen the game before |
| Ages 7–10 | 5 children | Separate sessions; contributes to criterion S1 (`docs/50` §3.5.1 group B) |

Each child takes part only once (the learning effect skews results). The developer's own child may take part, but may be at most 1 of the 5-person core group.

**Consent and safety**

1. Written consent from the parent (purpose, duration, what is recorded, the right to stop at any time).
2. The parent stays in the room for the whole session, sitting behind the child, and is asked not to help.
3. Recording: **screen recording + overhead footage of hand movements** only. No face, name or voice recording is kept. In notes, a child appears only as code `C1`...`C5`.
4. A session lasts at most 25 minutes (ages 4–6) or 30 minutes (ages 7–10). If the child gets bored or restless, the session ends; that is a result, not a failure.
5. The child is not told it is a "test": "Yeni bir oyun yapıyoruz, oynayıp bize göstermeni istiyoruz. Yanlış yok." ("We are making a new game, and we'd like you to play it and show us. There are no wrong answers.")
6. The device is in airplane mode; the build sends no data.

**Setting:** a quiet room, a table, a chair suited to the child's height, one phone + one tablet of the min device class (whichever the child picks), sound on.

**Flow (ages 4–6, text-free build)**

| Step | Duration | What the observer does | Measured |
|---|---|---|---|
| 0 Warm-up | 2 min | Hands over the device and says one sentence; explains nothing about the game | - |
| 1 Opening | 3 min | Watches | Time to tap the bottle; discovering tap-to-go unaided |
| 2 Outfit | 3 min | Watches | Whether hair + color + top are chosen unassisted |
| 3 First building | 3 min | Watches | Placing and confirming the House; understanding the pictogram in an invalid state |
| 4 Free placement | 3 min | Watches | Placing/rotating 3 decor items; use of undo |
| 5 Easy Build | 8 min | Asks "Bir şey yapmak ister misin?" ("Would you like to make something?") without saying what to make | Unassisted recognizable Creation; giving it a name or emblem |
| 6 Icon recognition | 3 min | Shows the icons one by one: "Buna basınca ne olur?" ("What happens when you press this?") The child says or shows | Right/wrong for each icon |
| 7 Wrap-up | 1 min | "En çok neyi sevdin? Neyi sevmedin?" ("What did you like most? What didn't you like?") | Free answer |

**Assistance levels (the level of assistance is recorded):**

| Level | Definition | Counts for S2/S3? |
|---|---|---|
| 0 | No assistance | Yes |
| 1 | Encouragement ("istediğini dene", "try whatever you like") — gives no content information | Yes |
| 2 | Direction ("şuraya bakmayı dene", "try looking over there") | No |
| 3 | Demonstration (the observer or parent touches the screen) | No |

If a step shows no progress for 60 seconds, level 1 is given; at 120 seconds, level 2; at 180 seconds, level 3, and the step is marked "assisted". If the child is close to tears or bored, the time limit is not waited out.

**"Recognizable Creation" criterion:** the child says or shows what they made ("ev" (house), "kule" (tower), "araba" (car)), and an adult who did not watch the session looks at a screenshot of the Creation and marks the right answer out of 4 options. At least 3 parts must have been used.

**Differences for ages 7–10:** normal (Turkish text) build; whether they move up to the Free Build tier; step 5 lasts 15 min; no icon recognition step; extra question: "Bunu arkadaşına nasıl anlatırdın?" ("How would you explain this to a friend?")

### 3.6 General (adult and teen) playtest protocol

**Participants:** 8 sessions. 4 adults (at least 2 play "cozy/decor" games, at least 1 does not play mobile games) + 4 people aged 7–14. Nobody who took part in development counts.

**Rule:** the observer does not talk, and answers questions with "sence?" ("what do you think?"). Thinking aloud is requested (adults). Recording: screen + audio (adults, with consent); no face recording.

| Step | Duration | Task | Measured |
|---|---|---|---|
| 1 Free first session | 30 min | No task is given: "İstediğin gibi oyna" ("Play however you like") | How far the first-30-minutes flow gets; sticking points; time to first Creation |
| 2 Break | 5 min | Short chat away from the game | - |
| 3 Return | 15 min | "İstersen devam et" ("Carry on if you like") | **S1:** whether they return to the editor of their own accord and finish a second Creation |
| 4 Guided Creation | 30 min (adults only) | An Inspiration card is given (e.g. "bir köprü", "a bridge"); no other guidance | **S4:** a piece not in the catalog; **S5:** diversity |
| 5 Interview | 10 min | §3.7 questions | Qualitative |

**Definition of "unprompted" for S1:** in step 3 there is no quest bubble, finger ghost or hint on screen pointing to the editor (the tutorial is silent at this point in the build); the observer does not mention the editor. The player goes to the Workshop on their own and presses "Bitir" ("Finish").

**Definition of "a piece not in the catalog" for S4:** at least 12 parts; an object that no ready-made decor item could replace on its own (two people who did not watch the session look at the catalog thumbnails and say "there is no ready-made version of this").

### 3.7 Interview questions (adults)

1. How would you describe the game to a friend in one sentence?
2. Which moment did you enjoy most?
3. Where did you think "I don't know what to do"?
4. Did you feel ownership of what you made; would you have wanted to show it to someone?
5. When something "didn't work", did you understand why?
6. Did you feel you had to wait for something, or that something was pressuring you?
7. If you opened it again tomorrow, what would you do first?
8. Who do you think this game was made for?

If answers to question 8 lean towards "for small children", that is a risk (plan §2: "not childish; simple and elegant"); it is logged in the `docs/56` TS-07 entry.

### 3.8 Diversity measure (S5)

Two Creations count as "clearly different" if they exceed the threshold on at least two of the four features below. The calculation runs automatically from the Creation's part list (tool: the comparison script in `tools/synth-island`).

| Feature | Calculation | Threshold |
|---|---|---|
| Part type set | Jaccard distance (part types used) | >= 0.4 |
| Bounding box proportions | Difference in width/depth/height ratios | >= 30% on at least one axis |
| Color distribution | Distance between palette histograms | >= 0.3 |
| Part count | Ratio | >= 1.5x |

In addition, a person who did not watch the sessions sees the two screenshots side by side and answers "did the same person make these?"; if this contradicts the automatic measure, the human judgment wins.

### 3.9 Evaluating results and deciding

| Outcome | Decision |
|---|---|
| S1–S12 all met | G8 passed; Phase 9 starts |
| Only S10 (icons) or S12 (gestures) not met | The icon/gesture rule in question is fixed; only that step is repeated with 3 **new** children from the same age group; Phase 9 content work may start in parallel |
| S6, S7, S8 (technical) not met | Phase 9 does not start; a technical fix + the automated test turning green is enough (the human test is not repeated) |
| S2 or S3 (children) not met | Easy Build and the tutorial are redesigned; full repeat with 5 new children; at most 2 repeat rounds |
| S1 or S4 (core fun) not met | **Core redesign.** Content is not scaled up. The editor's first 5 minutes, the reward rhythm and the "why should I create?" question are addressed; recovery paths in §5 |
| S11 (style) not met | The style validator rules (bevel, asymmetry, palette) are updated; existing recipes are regenerated (no manual fixes) |
| S1/S2/S3/S4 still not met after 2 repeat rounds | Product decision: narrow the scope to a "decoration + character" game with the editor secondary, or stop the project. The decision is written as an ADR |

## 4. Data

The playtest recorder dumps the events written to the local `Analytics` ring buffer (plan §7.9) in the slice build into a single file at the end of the session. The file is taken off the device **manually** (by cable or via the share sheet); nothing is sent over the network.

```json
{
  "sessionCode": "C3",
  "group": "age_4_6",
  "build": "slice-0.8.2",
  "locale": "empty",
  "device": "min-android",
  "durationSec": 1420,
  "steps": [
    { "id": "first_building", "startSec": 310, "endSec": 395, "assistLevel": 0, "invalidAttempts": 2 },
    { "id": "first_creation", "startSec": 760, "endSec": 1240, "assistLevel": 1, "parts": 7, "named": "emblem" }
  ],
  "iconRecognition": [
    { "icon": "action.rotate", "correct": true },
    { "icon": "action.duplicate", "correct": false, "said": "iki tane" }
  ],
  "accidentalMoves": 0,
  "stuckPoints": [
    { "atSec": 512, "screen": "build.catalog", "note": "did not scroll the category strip" }
  ]
}
```

- There is no identity field other than `sessionCode`. Age is a group, not an exact value.
- `assistLevel` is marked by the observer during the session with a hidden button in the debug menu.
- Event names follow the plan §7.9 rule (`tutorial_step_complete`, `creation_finish`); the file is a per-session summary derived from them. Schema details in `docs/43`, data models in `docs/47`. (`"said": "iki tane"` is the child's verbatim answer, "two of them".)

## 5. Failure cases

| Case | Cause | Prevention | Detection | Recovery |
|---|---|---|---|---|
| Child cannot attach a part in Easy Build | Magnet radius too small; the part is hidden under the finger | Wide magnet; drag with a 48 px offset; "tap-to-pick, tap-to-drop" option as default | High invalid-attempt count in step 5 | Radius and offset constants are increased; repeat with 3 new children |
| Child does not understand the "didn't work" state | Pictogram is abstract | State pictogram + sound + fix button trio | The same invalid attempt repeated 3 times | Pictogram is redesigned; the fix button is suggested automatically |
| Adult does not return to the editor (S1) | The Creation has no counterpart on the island; weak sense of reward | Plaque for the first Creation, NPC reaction to the Creation, Inspiration board | Editor opened 0 times in step 3 | (a) Creation completion CP and its celebration are strengthened; (b) visitor requests can be fulfilled with a Creation; (c) the editor entry is brought forward in Build mode |
| Pieces look alike (S5) | Part set too narrow, or the tutorial pushes a single result | 25 part types; two different examples shown in the tutorial | §3.8 measure | More part variety and handles; the tutorial example is removed |
| Interpenetration in the fitting test | Shell thickness or coverage rule missing | Parts generated from body measurements | CI fitting test | Recipe/rule fixed; all parts regenerated |
| 30 fps not held on the min device | Draw calls after baking, or GC | Budget tests in every phase | Slice performance run | Quality profile lowered; if that fails, return to decision G1 (Godot fallback) |
| Procedural models found "cold" | Excessive symmetry, sharp edges | Style validator | S11; interview questions 2 and 8 | Bevel, asymmetry and chubbiness rules updated |
| Data loss during a session | Save bug | Atomic writes | End-of-session save validator | P0; blocks G8 |
| Not enough children found | No access (plan §15 question 6) | Participant list prepared in Phase 5 | Approved participants < 5 at the end of Phase 7 | Kindergarten/acquaintance network; if none found, G8 is postponed, the criteria are not relaxed |
| Parent helped | Reflex | Request at the start; parent sits behind the child | Overhead footage | That step counts as "assisted" |
| Observer bias | The developer is testing their own game | Assistance levels and time thresholds written in advance; recognizability is judged by someone who did not watch the session | - | A suspect session is repeated with a backup participant |

## 6. Testing and acceptance criteria

- All of the S1–S12 criteria in §3.4 are G8's acceptance criteria.
- Before a playtest, the automated prerequisites must be green: property-based tests, save kill tests, fitting test, `empty` build bot, min device performance run. No human test is run while the prerequisites are red (no participants are wasted).
- For every session, the following are archived: the session file (§4), the screen recording, the observation form, at least 1 Creation screenshot.
- G8 report: criteria table (met/not met + evidence), list of sticking points (prioritized), icon recognition matrix, decision (§3.9).
- D22 and D23 in the 1.0 DoD (`docs/52` §6.1) repeat the same protocol with the 1.0 build and **new** participants.

## 7. Dependencies

- `docs/00` §4.11, §10.1, §11.1 (criteria and gate).
- `docs/14`, `docs/15` (editor and connections), `docs/12`, `docs/13` (character, fitting), `docs/18`, `docs/19` (camera, input), `docs/39` (save), `docs/31` (photo mode).
- `docs/61` (first 60 minutes flow; the slice uses its first 30 minutes).
- `docs/49`, `docs/50` (automated prerequisites), `docs/51` (playtest recorder).
- `docs/52` (D22, D23), `docs/56` (risks coming out of the slice).

## 8. New constants (proposed)

| Constant | Value | Note |
|---|---|---|
| Slice character part breakdown | §3.2 table (30 parts, 14 slot groups) | Final list in `docs/13` |
| Slice icon breakdown | 18 action + 4 navigation + 10 state + 4 fix + 4 quantity = 40 | `docs/35` §3.14 icon vocabulary |
| Child session length | Ages 4–6 <= 25 min; ages 7–10 <= 30 min | Same as `docs/50` §3.5.1 |
| General session length | 90 min (adults), 50 min (teens; no step 4) | - |
| Assistance time thresholds | 60 / 120 / 180 s | Level 1 / 2 / 3 |
| Levels counted as unassisted | 0 and 1 | - |
| Recognizable Creation | >= 3 parts + 4-option blind matching | - |
| Piece not in the catalog | >= 12 parts + two-person blind confirmation | - |
| Diversity thresholds | Jaccard >= 0.4; ratio difference >= 30%; color distance >= 0.3; part count >= 1.5x; >= 2 of the 4 features | Tuned with slice data |
| S5 threshold | >= 75% of pairs different | - |
| Repeat round limit | at most 2 | After that, a product decision |
| Partial repeat participant count | 3 new children | Only for S10/S12 |
| Slice Creation budget | 40 -> 80 parts (Workshop L1–L2); the L3 Blueprint shelf is closed in the slice | Consistent with plan §3.4 |
