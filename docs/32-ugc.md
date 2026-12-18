# 32 — User-Generated Content (UGC)

> Scope: **1.0** = inventory of UGC surfaces, input modes (emblem, word picker, keyboard), local filter, `nameStatus`, Drawing Board data; no content goes to a server. **1.1** = description field (80 chars, local). **Online (1.5)** = server pipeline for shared text and drawings (the pipeline itself is in docs/33). **1.6** = visual UGC moderation on public surfaces.

---

## 1. Purpose and principles

A game being "cute" does not make its UGC safe. This file enumerates everything a player produces that someone else might see, and fixes for each item whether it can leave the device and which checks it must pass.

1. **The surface inventory is a closed list.** Every place where the player can enter free-form data appears in the table in this file. Adding a new surface that is not in the table requires an ADR.
2. **Emblem first.** The default identity of everything nameable is its emblem; text is an optional second layer (K18).
3. **Naming without typing is possible.** The word picker produces a readable name even with the keyboard disabled.
4. **Local labels and shareable names are separate.** Labels that never leave the device are lightly regulated; those that can leave carry a `nameStatus`.
5. **The filter rejects; it does not teach.** A rejected text never indicates which word was the problem (to make it harder to map the filter by trial and error); rejected text is never stored anywhere.
6. **Visual UGC is as serious as text.** Text and shapes can be produced with pieces, ground paint and the Drawing Board; the online design assumes this.
7. **Creativity first (K20).** Moderation does not restrict content that stays on the device. Restrictions kick in only at the moment content becomes visible to someone else.

---

## 2. Decisions

| Decision | Consequence in this file |
|---|---|
| K0 | No server filter in 1.0; `nameStatus` is at most `local_ok`. |
| K10 | No free chat; communication uses preset stickers (docs/29). |
| K14 | In 1.0 everyone is protected as a child: keyboard input is off by default and is enabled from the parent area. |
| K17 | Name length is measured in graphemes; filter lists are part of the language pack; search normalization is language-specific. |
| K18 | Name = emblem (3 pictograms) + optional text. |
| K19 | Emoji and symbol characters are not accepted in names; emblem pictograms are the game's own icons. |
| K20 | The Drawing Board, colors, patterns and shape handles are unrestricted; moderation applies only at publication time. |
| Plan §3.12 | Shareable free text exists in only 3 places: island name, creation name (24), description (80, v1.1). Pipeline: client pre-filter -> server filter -> visible only to the owner until approved -> report -> human review. |
| Plan §4.11 | Drawing Board: 64x64, palette colors, thick round brush, symmetry and stamps; data is a few hundred bytes. |
| Plan §7.10 | Moderation row: in 1.0 local filter + `nameStatus: local_ok`; in 1.5 server filter + review queue. |

---

## 3. Rules and flows

### 3.1 Surface inventory

**A. Shareable text surfaces** (can leave the device; carry a `nameStatus`)

| Surface | Length | 1.0 | 1.1 | 1.5+ | Where it appears |
|---|---|---|---|---|---|
| Island name | 24 graphemes | yes | yes | server pipeline | share card, `.minik` header, visit card |
| Creation name (= blueprint name) | 24 graphemes | yes | yes | server pipeline | nameplate, card, blueprint envelope, published blueprint |
| Description | 80 graphemes | no | yes (local only) | server pipeline; not on child profiles | published blueprint card |

**B. Local-only labels** (never enter any export payload; **absent** from `IslandSnapshot`, blueprint envelopes and cards)

| Surface | Length | Note |
|---|---|---|
| Zone name (tagged area) | 16 graphemes | plan §3.1; visitors do not see the zone name, they hear the zone's ambience |
| Outfit set name | 16 graphemes | — |
| Saved palette name | 16 graphemes | — |
| Named backup name | 24 graphemes | plan §12 "Anlık yedek al" ("Take an instant backup") |
| Pet name | 16 graphemes | the pet appears unnamed in snapshots |
| Melody name (1.1, Melody Box) | 16 graphemes | — |

Local labels also pass the local filter (they can leave via screenshots), but they carry no `nameStatus` and are not sent to the server in 1.5. They live in the `private` section of the full save backup (docs/41 §4.2).

**C. Non-free-text selections**

| Surface | How |
|---|---|
| Photo title / caption | a preset sentence, name, word picker or emblem is **selected** (docs/31 §3.8) |
| Nickname (1.5 child profile) | word picker IDs (docs/29 §3.7) |
| Communication | 8 preset stickers (docs/29 §3.10) |
| Quest/request responses | none (illustrated, no choices) |

**D. Visual and other UGC**

| Surface | Data | How it leaves the device |
|---|---|---|
| Creation (piece arrangement) | connection graph | photo, blueprint envelope, `.minik`, (1.5) snapshot |
| Island layout | object list | photo, `.minik`, (1.5) snapshot |
| Ground paint and height | cell data | photo, `.minik`, (1.5) snapshot |
| Drawing Board drawing | 64x64 palette indices | photo, blueprint envelope, `.minik`; (1.5) **not included by default** in snapshots (see §3.8) |
| Emblem | 3 pictograms + background | everywhere |
| Character appearance + print | part IDs + drawing reference | photo, (1.5) snapshot |
| Pattern parameters | numbers | no risk (parametric) |
| Animate behaviors | preset behavior IDs + preset sound IDs | no risk (closed set; no voice recording) |
| Melody (1.1) | pentatonic grid notes | no risk |
| Rule blocks (1.2) | illustrated 2-block logic | no risk (closed set, no text) |
| Stage mode page (1.2) | pose + frame sequence | like a photo; speech bubbles contain pictograms only |
| Photo | pixels | share sheet; (B5) weekly showcase submission: IN-GAME raw capture ONLY, ≤ 640 px JPEG, no metadata, always human-reviewed (docs/28 §3.7.1) |

Microphone input, camera footage, importing images from the device and free voice recording are **not UGC inputs in any version.** The camera is only for scanning QR codes (1.5+; 1.0 has no camera permission, docs/30).

### 3.2 Input modes

| Mode | Who uses it | 1.0 default | Output |
|---|---|---|---|
| Emblem | everyone | on, mandatory | `emblem` |
| Word picker | children who can read, anyone who does not want a keyboard | on | `picker` (word IDs) |
| Keyboard | players who can type | **off**; enabled in Parent area -> "Klavyeyle yazma" ("Typing with the keyboard") toggle (docs/33 §3.2) | `text` |

Naming screen flow:

```
Creation "Bitir" ("Finish") -> Pick an emblem (3 pictograms; "random" die; cannot be skipped, but comes pre-filled by default)
   -> [optional] "Yazı ekle" ("Add text")
        -> keyboard off: word picker
        -> keyboard on: choice of [word picker | keyboard]
   -> nameplate is pinned ("Wow!" moment 6)
```

The emblem is always present; if there is no text, `nameStatus = emblem_only`.

### 3.3 Emblem

| Rule | Value |
|---|---|
| Structure | ordered 3 pictograms + background color (one of 12 palette tones) |
| Pictogram set | 120 pictograms, 8 categories x 15: nature, water, sky, structures, objects, animals, food, play |
| ID | `emblem.glyph.<isim>_nn` |
| Repetition | the same pictogram may appear more than once in an emblem |
| Variety | 120^3 x 12 = about 20.7 million |
| Production | `tools/icon-forge`; plan §6.1 quality gates (silhouette, distinguishability, child recognition) |
| Use | nameplate, Island Notebook, share card, blueprint envelope, visit card, sticker sender marker |

**Pictogram set safety rules** (content validator + human review):

1. Excluded from the set: letters, digits, hand/finger signs, human body parts, weapons, religious/political/national symbols, currency symbols, brand-like marks.
2. A **pair blocklist** is kept for pairs that are harmless alone but can read as inappropriate side by side (`content/emblem/pair_blocklist.json`); the picker does not offer these sequences, and if such a sequence arrives on import, the third pictogram is replaced with the default.
3. Adding a new pictogram requires a cultural review (docs/33 §3.8).
4. Pictogram IDs are never deleted or reused (plan §4.9 ID rule).

### 3.4 Word picker

| Rule | Value |
|---|---|
| Structure | 1 adjective + 1 noun; two scrolling strips, with a picture next to each word |
| Pool | 96 adjectives x 160 nouns = 15,360 names |
| ID | `nick.adj.<isim>_nn`, `nick.noun.<isim>_nn` |
| Storage | an **ID pair**, not text; each device displays it in its own language |
| Display pattern | ICU key in the language pack: Turkish `{adj} {noun}`; in languages that require gender/number agreement between adjective and noun, `select` picks the adjective form by noun class |
| Random | the "die" button generates a random pair |
| Pool rule | no adjective-noun pair may produce an inappropriate meaning: in CI all 15,360 pairs are run through the local filter and a hand-curated pair blocklist |
| Where it is used | island name, creation name, photo title, (1.5) nickname |

A name produced with the word picker gets `nameStatus = picker_ok` and needs no server approval (closed, pre-vetted set).

### 3.5 Local filter

Pure function (`core/validators/textFilter`): `check(text, locale, surface) -> { verdict: "ok" | "blocked", category? }`. It uses no network; in 1.5 the same function becomes the client pre-filter and the first layer of the server filter.

**Stage 1 — format check**

| Check | Rule |
|---|---|
| Length | grapheme count may not exceed the surface limit; at least 1 letter |
| Allowed characters | letters of the active language's script, digits, space, apostrophe, hyphen |
| Forbidden characters | emoji and symbol ranges, control characters, zero-width characters, bidi override characters, mixed scripts (e.g. Latin + Cyrillic in the same word) |
| Whitespace | leading/trailing whitespace is trimmed; consecutive spaces collapse to one |
| Digits | total digit count <= 4 (to block fragments of phone numbers) |

**Stage 2 — normalization** (for the filter only; the displayed text does not change)

1. Unicode NFKC.
2. Locale-aware lowercasing (Turkish: İ -> i, I -> ı).
3. Skeleton folding: ı -> i, ğ -> g, ş -> s, ç -> c, ö -> o, ü -> u; accents are dropped.
4. Look-alike character mapping: 0 -> o, 1 -> i, 3 -> e, 4 -> a, 5 -> s, 7 -> t, @ -> a, $ -> s.
5. Repeated-letter collapsing: two forms are produced (repeats to one, repeats to two).
6. Separator-free form: a joined string with spaces and punctuation removed.

Result: for each name, a word list + a joined string, each in both collapsing forms.

**Stage 3 — matching**

| List type | Matching | Use |
|---|---|---|
| `exact` | word is exactly equal | short and ambiguous terms |
| `stem` | word starts with the stem (Turkish suffixation) | most profanity and insults |
| `anywhere` | anywhere in the joined string | severe terms, attempts to split with separators |
| `allow` | word is exactly equal -> cancels earlier matches | false-positive protection |

False-positive example and mandatory test: the game's own currency **Sikke** and its derivatives are on the `allow` list; in CI all `nameKey` texts in the content, the word picker pool and the preset caption sentences are run through the filter — if any of the game's own words returns `blocked`, the build breaks.

**Stage 4 — personal data and contact patterns** (language-independent, `filter.common`)

| Pattern | Example trigger |
|---|---|
| Link | `http`, `www`, dot + 2–6-letter extension, word patterns ending in `com`, `net`, `org`, `tr` |
| Email | `@` (already a disallowed character) and "at/et" + domain-name patterns |
| Phone | digit limit (stage 1) + spelled-out number sequences ("bes uc iki ...", i.e. "five three two ...": 5 or more consecutive number words) |
| Contact solicitation | social network and messaging app names; patterns such as "numara" ("number"), "ekle" ("add"), "yaz bana" ("text me"), "dm" |
| Impersonation | "admin", "moderator", "yetkili" ("official/authorized"), "resmi" ("official"), "destek" ("support"), game name + "ekibi" ("team") |

**Categories:** `profanity`, `sexual`, `hate`, `threat`, `drugs`, `pii`, `contact`, `impersonation`. In 1.0 the category is written only to the diagnostics log and to an analytics event (`ugc_name_block`, category only; never the text).

**List format and distribution**

| Rule | Value |
|---|---|
| Source | `tools/filter-src/<kod>.txt` (in the repository, plain text; never shipped in the app) |
| Compiled | `locales/<kod>/filter.bin` + `locales/common/filter.bin`; entries are stored as salted 64-bit hashes (a child who unpacks the app cannot read a profanity list) |
| Matching | every prefix (3..n) of a word is hashed and looked up in the `stem` set; every n-gram of the joined string (by the length buckets in the list) is looked up in the `anywhere` set |
| Size (tr) | about 3,000 stems/patterns + 1,500 common |
| Updates | 1.0–1.x: store update; 1.5+: via `RemoteContentService` (docs/41) |
| Time budget | <= 2 ms per name (min-spec device) |
| New language | a language cannot ship until `filter.bin` is added to its language pack (i18n validator) |

**Rejection experience:** the input field shakes gently, a soft "nope" chime, a "try another name" pictogram + a die button (suggestion from the word picker). The rejected word is never shown. After 5 rejections in a row: the keyboard closes and the word picker opens (not a penalty; guidance).

**Limits of the filter (honest note):** a local list does not understand context; it can be bypassed with creative spelling and occasionally blocks innocent words. In 1.0 this is acceptable because text stays only on the device and leaving the device goes through the parent gate. In 1.5 the local filter is only the **first** layer.

### 3.6 `nameStatus`

```
emblem_only -> picker_ok        (text added, word picker)
emblem_only -> local_ok         (text added, keyboard, filter ok)
(keyboard, filter blocked)      not saved; previous state remains

1.5+ (when publishing/visibility is enabled):
local_ok -> pending             (publish request)
pending  -> approved | rejected
rejected -> local_ok            (name changed and passed the local filter)
approved -> rejected            (report + review)
picker_ok, emblem_only          no server approval needed
any      -> re-evaluated        (name changed)
```

**Blueprint name, online (B4):** for under-13 and 13-17, a published blueprint has NO free-text name (emblem only; the server rejects with `name_not_allowed`); an adult's free-text name passes the server filter and goes to human review (`pending` -> `approved | rejected`). In the `planList` response sent to a friend, the free-text name is delivered only to adult viewers. A word picker name (`picker_ok`) does not go into the blueprint envelope (`creationToBody` carries only a `local_ok` name).

**Display matrix**

| `nameStatus` | Owner's device | Card / blueprint envelope / `.minik` header (1.0 export) | Visitor, friend (1.5) | Public (1.6) |
|---|---|---|---|---|
| `emblem_only` | emblem | emblem | emblem | emblem |
| `picker_ok` | text + emblem | text + emblem | text (in the visitor's language) + emblem | text + emblem |
| `local_ok` | text + emblem | text + emblem (after the parent gate) | emblem | emblem |
| `pending` | text + emblem | text + emblem | emblem | emblem |
| `approved` | text + emblem | text + emblem | text + emblem | text + emblem |
| `rejected` | text + emblem + a gentle "pick a new name" suggestion | emblem | emblem | emblem |

Additional rules:

- If the **receiving device** has keyboard input off (the Kid Mode default), every incoming free text (`local_ok`, `approved`) is replaced with the emblem; only `picker_ok` is shown as text.
- Imported blueprint/island names pass the local filter **again** on the receiving device (the sender's `nameStatus` value is not trusted); if they fail, the name is dropped and the emblem remains.
- A `rejected` name is not forcibly deleted from the owner's device (the device is theirs); only the emblem goes out.

### 3.7 Search and sorting

- Creation and blueprint names can be searched locally: steps 1–3 of stage 2 normalization (including Turkish ı/i folding) + `Intl.Collator` sorting.
- Word picker names are translated from their IDs into the current language and then searched.
- Search by emblem: filtering by picking pictograms (text-free search).
- 1.5+: there is **no** server-side name search (text search opens an impersonation and harassment surface). B5 Explore browses only by **closed category** (homes, nature, lights, ornaments, paths; icon = catalog category): no search box, tags or free text; order carries no meaning (no scores/rankings/votes, ADR 0010). The category is chosen in the upload metadata (`category`) and validated by the server (unknown -> `decor`).

### 3.8 Drawing Board

**1.0 rules**

| Rule | Value |
|---|---|
| Canvas | 64x64, palette-indexed (12 tones x 4 values + transparent) |
| Tools | thick round brush (diameter 3 / 5 / 8 px), fill, eraser, symmetry (vertical / four-way), stamps (40 preset shapes), undo |
| Storage | run-length-encoded palette indices; typically 150–600 bytes, cap 4,096 bytes |
| Drawings per save | at most 60 |
| Use | flags, signs, paintings, rugs, T-shirt prints, "my own mark" instead of a nameplate emblem |
| Leaving the device (1.0) | only behind the parent gate: photo, blueprint envelope, `.minik` |
| Moderation (1.0) | none; the drawing stays on the device |

**Risk in the online era (1.5+)**

| # | Risk | Why it is serious |
|---|---|---|
| R1 | Writing text with the brush | Bypasses the text filter entirely. With a thick brush on a 64 px width, 4–8 legible characters fit per drawing; three signs side by side can carry a phone number or a username. |
| R2 | Inappropriate drawings | Sexual content, violence; 64x64 resolution is enough to be recognizable. |
| R3 | Hate symbols | Simple geometric symbols are easy to draw at low resolution. |
| R4 | Targeted bullying | A drawing demeaning a friend's name/character; harmful even within a friend circle. |
| R5 | Copyrighted/branded images | Logo and character imitations. |
| R6 | Volume | Drawing is cheap and fast; a one-person operation that relies on human review cannot keep up. |

**Design decision (fixed for 1.5):**

1. **Default: drawings are not included in the published snapshot.** When deriving the `snapshot` section, the server drops drawing references; visitors see the drawn object **plain** (the carrier's flat base color + a soft pattern in the drawing's dominant color). The owner keeps seeing their drawing on their own island. This rule is the same for child and adult profiles.
2. **"Stamp-only" drawings** (containing no freehand brush strokes; `strokes: 0` in the data) can be published after passing automated checks: the stamp set is closed and pre-vetted. The risk of writing text by arranging stamps is reduced by keeping no letter-like shapes in the stamp set and by limiting stamps per drawing to 24.
3. **Publishing freehand drawings** is enabled by a separate decision and a separate flag (`ugc.drawings_publish`); if enabled, the conditions are:
   - each drawing is identified by a content hash; approved hashes are kept on an allowlist and rejected ones on a blocklist; a perceptual hash for near-duplicates;
   - automated pre-screening: a letter/digit-like shape detector (simple template matching for 64x64), known symbol templates;
   - every drawing that passes pre-screening goes to **human review**; it is shown plain until approved;
   - published drawings per profile <= 8, new submissions per day <= 3;
   - on child profiles this option is tied to a parent toggle and is off by default.
4. **On public surfaces (1.6)** freehand drawings are never auto-approved under any condition.
5. The visitor's device has a "don't show drawings" parent setting (default: don't show).

How 1.0 prepares for this: the `Drawing` record already carries the `strokes` counter and the content hash; the `IslandSnapshot` derivation function takes an `includeDrawings` parameter, and sample islands are tested to look correct with this parameter set to `false`.

### 3.9 Visual UGC made with pieces and ground

| Risk | Example | Online consequence |
|---|---|---|
| Text with blocks | spelling out letters with blocks on the ground | bypasses the text filter |
| Text/shapes with ground paint | writing with paths on grass | same |
| Inappropriate sculpture | anatomical shapes made of pieces | visual |
| Symbol | a hate symbol made of blocks | visual |

Mitigations:

- **1.0:** none (stays on the device). Photo and file export are behind the parent gate.
- **1.5 (friend circle):** reliable automatic detection is not possible; the risk is managed by friendships being made face to face and approved by parents, and by the report button (docs/33 §3.5). For each published snapshot, the server generates and stores **review images** (top-down + 4 directions, 512 px); if a report comes in, the reviewer can decide without opening the island.
- **1.6 (public):** automatic text detection on the review images (letter arrangements in the top-down image) + mandatory human review; nothing reaches the shelf until approved (docs/33 §3.4).
- The bake hash (`bakedHash`) prevents the same creation from being reviewed again (approval/rejection is cached by hash).

### 3.10 Description field (1.1, 80 graphemes)

- In 1.1, local only: it appears on the creation's Island Notebook page and does **not** enter export payloads (the blueprint envelope schema has no such field).
- If the keyboard toggle is off, the field is not offered at all (a word picker makes no sense for an 80-grapheme description).
- 1.5+: sent to the server only in blueprints published by a verified `adult` profile, and the full pipeline applies. On child profiles the description is never published.

### 3.11 Online pipeline (summary; details in docs/33)

```
client local filter (this file §3.5)
  -> upload (pending field)
  -> server filter: same core function + extended list + context rules
  -> automatic decision: approved | rejected | needs_review
  -> needs_review -> human queue
  -> visible only to the owner until approved
  -> live: report -> threshold -> automatic hiding -> review
```

---

## 4. Data

```json
{
  "Name": {
    "kind": "emblem | picker | text",
    "emblem": { "glyphs": ["emblem.glyph.wave_01", "emblem.glyph.tower_01", "emblem.glyph.star_01"], "bg": 7 },
    "picker": { "adjId": "nick.adj.dreamy_01", "nounId": "nick.noun.lighthouse_01" },
    "text": "Rüya Fenerim",
    "nameStatus": "emblem_only | picker_ok | local_ok | pending | approved | rejected",
    "filterVer": 3
  },
  "LocalLabel": { "text": "Arka bahçe", "filterVer": 3 },
  "Drawing": {
    "id": "dr_0007",
    "w": 64, "h": 64,
    "rle": "<base64>",
    "strokes": 14,
    "stamps": 2,
    "contentHash": "9c1e44a0b7d2f310",
    "usedBy": ["obj_00412", "outfit_02"]
  },
  "FilterVerdict": { "verdict": "blocked", "category": "contact" }
}
```

(Sample values: "Rüya Fenerim" ("My Dream Lighthouse"), "Arka bahçe" ("Backyard").)

- `Name.text` is populated only when `kind: "text"`; with `picker` no text is stored.
- `filterVer`: the list version the name was checked against. When the list is updated, `local_ok` names are re-checked in the background at launch; a name that no longer passes is **not deleted**: its `nameStatus` falls back to `emblem_only` display behavior and the owner gets a gentle "pick a new name" suggestion.
- `Drawing.contentHash`: the first 8 bytes of SHA-256 over `rle`.
- Schemas: docs/47.

---

## 5. Failure cases

| Case | Cause | Prevention | Detection | Recovery |
|---|---|---|---|---|
| Innocent name blocked | stem matching (false positive) | `allow` list; game dictionary CI test; beta feedback | `ugc_name_block` rate in beta | list update; die suggestion to the player |
| Inappropriate name got through | creative spelling | normalization + `anywhere` | 1.0: no detection (local); 1.5: server + reports | 1.5: `rejected`, emblem shown externally |
| Filter file missing/corrupt | packaging error | build validation, hash | load error at launch | keyboard mode is disabled; emblem + word picker only; diagnostics log |
| Language pack without a filter | new language prepared incompletely | i18n validator breaks the build | CI | — |
| Grapheme counting error | combining characters | `Intl.Segmenter` | unit test | — |
| Forbidden character in an imported name | tampered envelope | format check | import step 13 (docs/30) | name is dropped |
| Unknown pictogram in an emblem | newer content | permanent IDs | schema | unknown pictogram replaced with the default |
| Corrupt drawing data | tampering, corruption | cap + index range | decode error | drawing falls back to an empty canvas; object appears plain; quarantine record |
| Drawing count cap | 60 reached | counter indicator | command validator | illustrated choice: "delete a drawing or draw over one" |
| Old name fails after a list update | `filterVer` increased | — | launch scan | gentle fallback described in the §4 note |
| Inappropriate word picker pair | pool error | scan of all 15,360 pairs in CI | CI | — |
| On a device with the keyboard enabled, a child typed personal data | a parent enabled the toggle | `pii`/`contact` patterns; export gate | local filter | rejection; the parent area clearly states what the keyboard toggle means |

---

## 6. Tests and acceptance criteria

**Unit**

- Normalization: Turkish İ/ı, accents, look-alike characters, repeated letters, separator examples (a table test of at least 200 rows).
- At least 50 "should block" and 50 "should pass" examples per category (`tools/filter-src/tests/`).
- Game dictionary test: all localization values, word picker pairs, preset captions -> 0 `blocked`.
- Personal data patterns: phone (digits and spelled out), email, link, social network name examples.
- `nameStatus` state machine: all transitions; the 6 x 4 cells of the display matrix + the receiving-Kid-Mode row.
- Drawing RLE round trip; cap; corrupt data.
- `deriveSnapshot(includeDrawings: false)` output contains no drawing data bytes.

**Property-based**

- Random Unicode strings: the filter never throws, <= 2 ms.
- Random valid name -> save -> load -> name and `nameStatus` are equal.

**Contract (`UGC-Cxx`)**

| ID | Criterion |
|---|---|
| UGC-C01 | `blocked` text is never written to any persistent store (save, journal, analytics, diagnostics) |
| UGC-C02 | Local labels are absent from the `IslandSnapshot`, blueprint envelope and card layers |
| UGC-C03 | The client and the (fake) server give the same local filter verdict for the same input (same `core` code) |
| UGC-C04 | A `picker_ok` name resolves in every language pack (no missing IDs) |
| UGC-C05 | With the receiving keyboard off, externally sourced free text is never rendered on any screen |
| UGC-C06 | With default settings, a published snapshot contains no freehand drawings |

**Playtests**

- Ages 4–6: at least 4 of 5 children give their creation an emblem without help (plan §4.11 criterion a).
- Ages 7–10: naming with the word picker <= 30 s.

**Acceptance criteria (1.0)**

1. The inventory table and the text input components in the code match one-to-one (lint: the `TextInput` component may only be used with surface IDs listed in the table).
2. False-positive rate in beta (innocent names among blocked names; manual sample) <= 5%.
3. The filter time budget holds on the min-spec device.
4. No plain-text profanity list in the app package (package scan).
5. The keyboard is off by default; enabling it requires the parent gate.

---

## 7. Dependencies

| Document | Relationship |
|---|---|
| docs/33 | server pipeline, review queue, reports, Kid Mode/parent settings |
| docs/29 | nickname, stickers, name display during visits |
| docs/30 | name/emblem on cards and blueprint envelopes, import name check |
| docs/31 | photo title selection |
| docs/14 | Drawing Board tool, naming step, nameplate |
| docs/41 | `snapshot` / `private` split, `deriveSnapshot` |
| docs/45 | grapheme counting, locale-aware lowercasing, search normalization, language pack structure |
| docs/35, plan §6.1 | production and quality gates of emblem pictograms |
| docs/43 | `ugc_*` events (text-free) |
| docs/47 | `Name`, `Drawing` schemas |

---

## 8. New constants (proposed)

| Constant | Value | Note |
|---|---|---|
| Local label length | 16 graphemes (backup name 24) | validated by the layout sweep |
| Emblem pictogram set | 120 (8 x 15) | reconciled with the icon production load (docs/48) |
| Emblem background colors | 12 | main palette tones |
| Word picker pool | 96 adjectives x 160 nouns | validated with child playtests; translation load of 256 words per language |
| Digit limit (in names) | 4 | — |
| Spelled-out number sequence threshold | 5 consecutive number words | — |
| Filter list size | tr about 3,000 + 1,500 common | — |
| Filter time budget | <= 2 ms / name | measured on the min-spec device |
| Mode switch after consecutive rejections | 5 | — |
| False-positive target | <= 5% | beta sample |
| Drawing Board brush diameters | 3 / 5 / 8 px | reconciled with docs/14 |
| Stamp count | 40 | — |
| Drawing data cap | 4,096 bytes | — |
| Drawings per save | 60 | save size budget (docs/39) |
| Stamps in a "stamp-only" drawing | <= 24 | 1.5 |
| Published freehand drawings (if enabled) | 8 per profile, 3 submissions per day | 1.5+, separate decision |
| Review images | top-down + 4 directions, 512 px | 1.5 |
