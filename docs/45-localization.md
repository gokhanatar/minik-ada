# 45 — Localization

> Scope: 1.0 — ships in Turkish only; the full i18n infrastructure (language pack, ICU, font manager, line breaking, RTL, pseudo-locales, validator) works and is tested in CI. 1.1–1.2 — the first additional languages as language packs (English + others based on market data). 1.5+ — language packs downloaded from a CDN (same format). 2.0 — no change.

## 1. Purpose and principles

Goal (plan §5.5): adding a new language = dropping in a `locales/<kod>/` (`<code>`) folder. Code, layout, icons and the build script do not change.

1. **No text in code.** A raw text string in a UI component or in `core` is a build error.
2. **No sentence concatenation.** Each sentence is one key and one ICU message; variables are named placeholders.
3. **Language is data.** Text direction, font, line height, line breaking, number/date formats and search normalization live in `locale.config.json`; there is no `if (lang === ...)` in code.
4. **No dependence on text.** The game is played without text (K18); text is a secondary label. The translation volume is small and the game can still be completed with the `empty` pack.
5. **Continuous proof.** Four pseudo-locales are tested on every build; the infrastructure does not rot even though 1.0 ships with a single language.
6. **Locale-sensitive operations come from the platform.** Case mapping, collation, numbers, dates, plurals and segmentation via `Intl`; our own tables only where `Intl` does not cover it (search folding, Turkish suffix harmony).

## 2. Decisions

| Decision | Outcome |
|---|---|
| K17 Languages | 1.0 Turkish only; infrastructure complete; CJK/Arabic fonts, line breaking and layout ready and in CI |
| K18 Text-free playability | the `empty` pack is a first-class test language; the layout is complete even with the label area collapsed |
| K19 Icon rule | emoji/symbol characters are banned in language files; icons are not localized (only an RTL mirroring flag) |
| K14 Child protection | voice guidance lives in the language pack; the parent area is deliberately text-based |
| K12 No backend | in 1.0 all language packs ship inside the app; no downloads |
| Plan §5.5 | pack structure, ICU MessageFormat, font stacks, layout rules, pseudo-locales, validator |
| Plan §13 items 93, 94 | Turkish İ/ı and search normalization; CJK/Arabic font coverage and subset loading |

## 3. Rules and flows

### 3.1 Language pack folder structure

```
locales/
  tr/
    locale.config.json      all behavior settings for the language (§3.2)
    ui.json                 UI text (button labels, titles, parent area, error messages)
    content.json            content names and descriptions (item.*, building.*, quest.*, npc.* ...)
    notes.json              translator notes: per-key context, maxLen, screenshot, doNotTranslate
    voice/
      manifest.json         voice guidance: key -> file, duration, text equivalent
      *.m4a                 recordings (format: docs/34)
    fonts/
      fonts.json            font files for this language, weights, unicode ranges, hash
      *.woff2
    wordlists/
      name_picker.json      Kid Mode word picker lists (adjective + noun)
      blocklist.bin         local name filter (docs/33)
    store/
      listing.json          store copy (name, short/long description, keywords)
      screenshots.json      caption keys for screenshot scenarios
  pseudo-long/  pseudo-rtl/  pseudo-cjk/  empty/     test only; never shipped
```

Rules:
- The folder name is a BCP 47 tag (`tr`, `en`, `pt-BR`, `zh-Hans`, `zh-Hant`, `ar`, `ja`, `ko`). Pseudo-locales use the names `pseudo-*` and `empty`; they are not packaged while the `includeTestLocales` build flag is off.
- `ui.json` and `content.json` are flat key-value dictionaries (no nested objects). A value is always an ICU message string.
- Packs are lazy-loaded: at launch only the core slice of the selected language's `locale.config.json` + `ui.json`; `content.json` in category slices (when the catalog opens). The language switches instantly in game; no restart.
- The reference language is `tr`: the source of truth for the key set. If another language is missing a key, the runtime fallback chain is: requested language -> `fallbackLocale` (config) -> `tr` -> an **empty string** instead of the key itself (the UI keeps working with icons) + a diagnostic log entry.
- Language selection: on first launch the device language is matched against the pack list (simple prefix matching if `Intl.LocaleMatcher` is unavailable); `tr` if nothing matches. Because 1.0 has a single pack, the language picker does not appear in Settings (it appears only when there are 2+ packs).

### 3.2 `locale.config.json` fields

| Field | Type | Description | `tr` value |
|---|---|---|---|
| `code` | string | BCP 47 tag | `"tr"` |
| `nameNative` | string | the language's own name (in the language picker; not translated) | `"Türkçe"` |
| `direction` | `"ltr"` \| `"rtl"` | text direction | `"ltr"` |
| `script` | enum | `latin, cyrillic, greek, hans, hant, jpan, kore, arab, hebr, thai, deva` | `"latin"` |
| `fallbackLocale` | string \| null | intermediate language for missing keys | `null` |
| `fontStack` | object | role -> list of font families (`body`, `heading`, `numeric`, `world`) | §3.5 |
| `fontScale` | number | base font size multiplier for the script | `1.0` |
| `lineHeight` | object | role -> line height factor (`body`, `heading`, `label`) | `1.30 / 1.20 / 1.20` |
| `letterSpacing` | number (em) | letter spacing; must be 0 for connected scripts | `0` |
| `lineBreak` | enum | `word` (at spaces), `segmenter` (languages without spaces), `keep-all` (Korean words are not split) | `"word"` |
| `lineBreakStrictness` | enum | CSS `line-break`: `auto, loose, normal, strict` | `"auto"` |
| `hyphenation` | enum | `none, manual` (soft hyphens only if the translator inserts them) | `"none"` |
| `expansionAllowance` | number | expected expansion allowance in the layout test | `1.0` (reference) |
| `number` | object | `Intl.NumberFormat` options + `numberingSystem` | `{ "numberingSystem": "latn" }` |
| `date` | object | `Intl.DateTimeFormat` presets (`short`, `long`) | `{ "short": { "day": "numeric", "month": "short" } }` |
| `pluralRule` | `"intl"` | plural categories come from `Intl.PluralRules`; no hand-made table | `"intl"` |
| `collation` | object | `Intl.Collator` options | `{ "sensitivity": "base", "numeric": true }` |
| `caseLocale` | string | locale used for case mapping | `"tr"` |
| `search` | object | normalization pipeline steps and folding table (§3.12) | §3.12 |
| `affixRules` | string \| null | name of the runtime suffix rule module (§3.4) | `"tr-vowel-harmony"` |
| `graphemeLimitFactor` | number | multiplier on name length limits (0.5 for CJK) | `1.0` |
| `ime` | bool | composition events are expected during text input | `false` |
| `quotes` | array | opening/closing quotation marks | `["“", "”"]` |
| `listFormat` | object | `Intl.ListFormat` options | `{ "style": "long", "type": "conjunction" }` |
| `voice` | object | `available` (bool), `defaultOn` (bool) | `{ "available": true, "defaultOn": true }` |
| `mirrorIcons` | bool | RTL mirroring rules are applied (§3.9) | `false` |
| `minAppVersion` | string | minimum app version the pack requires | `"1.0.0"` |
| `packVersion` | string | pack semver | `"1.0.0"` |

An unknown field is a validator error; a missing required field makes the pack unloadable (fallback to `tr`).

### 3.3 Key naming

Format: `area.screen.element[.state]` — lowercase, ASCII, dot separators, underscores within words.

| Prefix | File | Example | Note |
|---|---|---|---|
| `ui.<screen>.<element>` | ui.json | `ui.build.catalog_title` | UI text |
| `ui.icon.<iconId>` | ui.json | `ui.icon.edit.duplicate` | the icon's secondary label (`docs/35` `labelKey`); target at most 14 graphemes |
| `ui.parent.<screen>.<element>` | ui.json | `ui.parent.gate.question` | parent area (text-based) |
| `ui.error.<code>` | ui.json | `ui.error.save_write_fail` | error message; each also has a pictogram |
| `item.<id>.name` / `.desc` | content.json | `item.deco.garden.bench_01.name` | derived from the content ID (plan §8) |
| `building.<id>.name`, `building.<id>.level_<n>.name` | content.json | `building.core.home.workshop_01.level_3.name` | |
| `quest.<id>.title` / `.step_<n>` | content.json | | quests are pictorial; text is secondary |
| `npc.<id>.name`, `npc.<id>.line_<n>` | content.json | | resident stories |
| `affinity.<id>.name`, `collection.<id>.name`, `theme.<id>.name`, `recipe.<id>.name` | content.json | | |
| `card.<template>.<line>` | ui.json | `card.island_welcome.title` | share card templates |
| `voice.<context>.<element>` | voice/manifest.json | `voice.tutorial.place_home` | voice guidance |
| `store.<field>` | store/listing.json | `store.short_description` | store |
| `a11y.<screen>.<element>` | ui.json | `a11y.build.ring_rotate` | screen reader label (`docs/44`) |

Rules:
- Once published, a key is never renamed; if the meaning changes, a new key is created (so a stale translation does not remain wrong).
- Even if the same Turkish word appears in two places, it gets two keys (it may be translated differently in another language). Sharing keys is allowed only for fewer than 20 truly common elements under `ui.common.*`.
- Keys are not built by string concatenation in code; exception: the `item.<id>.name` pattern derived from the content ID, through a single helper function.
- Every key must have a `notes.json` entry: `context` (where, what for), `maxLen` (graphemes), `screenshot` (path to the image produced by automation), and an optional `doNotTranslate` list of placeholders.

### 3.4 Using ICU MessageFormat

Runtime: an ICU MessageFormat parser + compiled message cache inside `packages/i18n`. Messages are parsed and validated when the pack is built; at runtime only formatting happens.

| Construct | Usage | Example (`tr`) |
|---|---|---|
| Simple placeholder | named variable | `"Burası {islandName}"` ("This is {islandName}") |
| `plural` | form depends on a number; categories come from the language | `"{count, plural, one {# parça desteksiz kaldı} other {# parça desteksiz kaldı}}"` ("# part(s) left unsupported") |
| `selectordinal` | ordinal numbers | `"{n, selectordinal, other {#. parsel}}"` ("#th parcel") |
| `select` | limited options (kind, state) | `"{kind, select, building {Bina hazır} creation {Yaratım hazır} other {Hazır}}"` ("Building ready" / "Creation ready" / "Ready") |
| `number` | number format | `"{amount, number, integer}"` |
| `date` | date | `"{day, date, short}"` (only in the Island Diary and the backup list) |
| Nested | plural + select | allowed; at most 2 levels |

Rules:
- In Turkish a noun stays singular after a number, so `one` and `other` can be identical. `plural` is still written: the same key needs different categories in other languages (Arabic 6, Russian 4, Japanese 1).
- The `other` branch is mandatory for every `plural` and `select`.
- Placeholder names are the same in all languages; the translator may change their order but not their names.
- No HTML, newline characters or formatting tags inside messages. If emphasis is needed, two separate keys and the layout are used.
- Text containing digits is secondary in the child UI (quantities are shown with dots/jars; plan §5.4).
- The game has no duration, counter or countdown text (K15); no `duration` formatter is defined.

**Player input and suffixes (a Turkish special case):** a name the player wrote (island name, Creation name) is never placed where it would take a suffix inside a sentence. Suffix harmony (Gökhan'ın / Ece'nin / Umut'un / Gül'ün, i.e. "Gökhan's / Ece's / Umut's / Gül's") can only be handled reliably by rules; it cannot be solved through translation.

| Approach | Rule |
|---|---|
| 1. Suffix-free template (default) | The variable sits in a position that needs no suffix: after a colon, a dash, or on its own line. `"Benim yaptığım: {creationName}"` ("Made by me: {creationName}"), `"{islandName}"` + on the next line `"Hoş geldin!"` ("Welcome!") |
| 2. `affix` formatter (only when needed) | `"{playerName, affix, gen} adası"` ("{playerName}'s island"); the module selected by `locale.config.affixRules` produces the suffix. The module is part of the runtime; language packs carry no code |

The `tr-vowel-harmony` module: the name is separated with an apostrophe; the suffix is chosen by the last vowel. Supported cases: `gen` (-ın/-in/-un/-ün; after a vowel -nın/-nin/-nun/-nün), `dat` (-a/-e; after a vowel -ya/-ye), `loc` (-da/-de/-ta/-te), `abl` (-dan/-den/-tan/-ten), `acc` (-ı/-i/-u/-ü; after a vowel -yı/-yi/-yu/-yü). If no last vowel can be found (the name is only digits, only consonants, a non-Latin script or only an emblem), the message falls back to its suffix-free `other` branch: `"{playerName, affix, gen {{value} adası} other {Ada sahibi: {value}}}"` ("{value}'s island" / "Island owner: {value}"). Other languages use `affixRules: null` and always take the `other` branch; if a new language needs a suffix module, that is code work and the only known exception to the "code does not change" goal (avoided with approach 1).

### 3.5 Font stacks

Criteria: open license (SIL OFL 1.1 or Apache 2.0), rounded and friendly character (consistent with the clay-toy identity; `docs/35`), variable weight or at least 2 weights (regular equivalent to 600, bold 800), readable on screen at 13 sp. The entries below are proposals; each font's license, glyph coverage and file size are confirmed by the validator's `font-coverage` step when that language pack is added.

| Script | Primary proposal | Fallback candidate | License | Coverage note |
|---|---|---|---|---|
| Latin (including Turkish) — body | Nunito (variable, 200–1000) | Quicksand | OFL | full Latin Extended-A; Turkish glyphs present |
| Latin — headings and 3D world text | Baloo 2 (700–800) | Fredoka | OFL | chunky, toy-like character; Turkish glyphs present |
| Cyrillic | Nunito (Cyrillic subset) | Comfortaa | OFL | same family, consistent look |
| Greek | Comfortaa | M PLUS Rounded 1c | OFL | Nunito has no Greek |
| Japanese | M PLUS Rounded 1c | Zen Maru Gothic | OFL | kana + common kanji; system font for missing kanji |
| Korean | NanumSquareRound | Jua (headings only, single weight) | OFL | KS X 1001 Hangul, 2,350 syllables |
| Simplified Chinese | Resource Han Rounded CN | Noto Sans SC (not rounded; last resort) | OFL | Source Han derivative with rounded terminals |
| Traditional Chinese | jf open huninn | Resource Han Rounded TW | OFL | rounded; Taiwan common character set |
| Arabic | Baloo Bhaijaan 2 | Tajawal | OFL | same Baloo family as Latin; joining forms and harakat |
| Hebrew | Varela Round | Rubik | OFL | |
| Thai | Mitr | Itim | OFL | tall lines for tone marks |
| Devanagari | Baloo 2 (Devanagari set) | Hind | OFL | HarfBuzz shaping for conjuncts |

Roles: `body` (body text, labels), `heading` (headings), `numeric` (digits; the tabular-figures feature `tnum` is enabled if present, otherwise the digit area is centered in a fixed-width box), `world` (plaques and signs in the 3D world; baked into textures).

Stack order (CSS `font-family`): pack font -> the same script's fallback candidate (if in the pack) -> system rounded font (`ui-rounded`) -> `system-ui` -> `sans-serif`. Free player input (Creation name, island name) always goes through the full stack: a character missing from the pack font falls back to the system font, and no "tofu" box appears.

**Turkish glyph coverage (1.0 gate):** every weight of the pack fonts must contain and correctly draw these glyphs: `ç Ç ğ Ğ ı I i İ ö Ö ş Ş ü Ü â Â î Î û Û` + apostrophe (U+2019 and U+0027) + quotation marks + `%` + Turkish lira sign (U+20BA; only in store prices, where it may appear in the localized price string returned by the store). Additional checks:
- `ş` and `Ş` must be drawn with a **cedilla** (U+015F / U+015E), not a comma; they must not be confused with the Romanian comma-below form (U+0219).
- The `fi` ligature swallows the dot of `i` in Turkish and causes confusion with `ı`: for `tr`, `font-feature-settings: "liga" 0` or the font's `locl` feature is verified.
- The dot of `İ` and the breve of `Ğ` must not be clipped within the line height: headings have at least 0.12 em of top padding.
- Case conversion: §3.11.

**Loading:**
- Fonts are declared in `fonts/fonts.json` and loaded with the `FontFace` API. When the language changes, the old text stays visible until the new font is ready (no blank screen); if it fails to load within 3 s, the game continues with the system font and a diagnostic log entry is written.
- First launch: for `tr`, the body + heading subset is in the app bundle and ready before the first frame (no text flicker).
- 3D world text: drawn with the same font onto a 2D canvas and baked into a texture (the browser's text engine; complex scripts are shaped correctly). Texture atlas budget in `docs/38`.
- Memory: at most one script's pack fonts + the Latin core stay loaded at once; the old ones are released when the language changes.

### 3.6 CJK subsetting strategy

Full CJK fonts are 4–16 MB; they fit neither in the app bundle nor in memory. Three layers:

| Layer | Contents | When it loads | Target size (woff2) |
|---|---|---|---|
| Core subset | every character that **appears** in that language's `ui.json` + `content.json` + `store` text + digits, punctuation, full-width forms + all kana (Japanese) + basic Latin | when the language is selected, before the text | <= 400 KB / weight |
| Common character slices | common characters sliced by usage frequency (zh-Hans: Table of General Standard Chinese Characters level 1, 3,500; zh-Hant: common 4,808; ja: Jōyō 2,136 + common in names; ko: 2,350 syllables), 300–500 characters per slice, declared via `unicode-range` | when the player opens a text input field, or an imported Blueprint/island name contains that character; only the slice needed | <= 150 KB per slice; <= 3 MB total |
| System fallback | everything else | always | 0 |

Rules:
- The core subset is produced at build time (`pnpm i18n:build`): the character set is extracted from the text, the font is subsetted and written to `fonts.json` with its hash. When the text changes, the subset is regenerated; the validator treats "a character in the text that is not in the subset" as an error.
- Only one weight is mandatory for the core (body); the heading weight comes from the variable font or from a second file, without synthetic bolding. Synthetic bold/italic is banned (`font-synthesis: none`).
- Simplified Chinese, Traditional Chinese and Japanese draw the same Unicode code points differently (Han unification). For the correct form, the `lang` attribute on the root element is set from the language pack and each language uses its own font; the three languages are not served from a single "pan-CJK" file.
- No CJK font ships in the 1.0 bundle. For the `pseudo-cjk` test, a fixed 200-character test subset is used in the build environment (not in the release bundle).
- 1.5+: slices are downloaded from the CDN via a manifest; in 1.0–1.x the language pack arrives with a store update and the slices are inside the app (size budget: <= 4 MB per language).

### 3.7 Line breaking

| Mode (`lineBreak`) | Languages | Behavior |
|---|---|---|
| `word` | Latin, Cyrillic, Greek, Arabic, Hebrew, Devanagari | breaks at spaces; if a word does not fit the box, first auto-shrink, then break at a grapheme boundary with `overflow-wrap: anywhere` (never overflow) |
| `segmenter` | Chinese, Japanese, Thai | segment boundaries found with `Intl.Segmenter` (`granularity: "word"`); CSS `line-break` strictness from the config; characters forbidden at line start/end (kinsoku) per browser rules |
| `keep-all` | Korean | `word-break: keep-all`: no breaks inside a word (eojeol), breaks at spaces |

Additional rules:
- A label is at most 2 lines (plan §5.5). If it does not fit, in order: (1) the font size shrinks step by step, down to 85% of the role size; (2) it wraps to 2 lines; (3) if it still does not fit, it is a validator `maxLen` violation — at runtime, as a last resort, truncate with an ellipsis + show the full text in a bubble on press-and-hold.
- Units that must not be split (number + unit, currency sign + amount, name + apostrophe + suffix) are joined with a no-break space (U+00A0) or a word joiner; this is noted in the translator notes.
- For Thai and CJK, if `Intl.Segmenter` is unavailable (capability check, §5) the pack is considered "unsupported" and does not appear in the language list; it is available on the 1.0 minimum platforms (iOS 16, current-2 WebView).
- No hyphenation (`hyphens: manual`). For long Turkish compound words the translator may insert a soft hyphen (U+00AD).
- Placeholder values (player name) may break at a grapheme boundary; never in the middle of an emoji/composite grapheme (`Intl.Segmenter` grapheme mode).

### 3.8 Line height and scale per script

Latin body base: 16 sp / line height 1.30. Other scripts are tuned with `fontScale` and `lineHeight` to match the same visual weight; the layout flexes with these factors (no fixed-height text boxes).

| Script | `fontScale` | `lineHeight` body | `lineHeight` heading | `expansionAllowance` | Note |
|---|---|---|---|---|---|
| Latin (tr, en) | 1.00 | 1.30 | 1.20 | tr 1.00, en 0.90 | 0.12 em top padding for İ and Ğ |
| Latin (de, fi, nl) | 1.00 | 1.30 | 1.20 | 1.40 | long compound words |
| Latin (fr, es, it, pt) | 1.00 | 1.30 | 1.20 | 1.25 | |
| Cyrillic | 1.00 | 1.30 | 1.20 | 1.30 | |
| Greek | 1.00 | 1.35 | 1.25 | 1.30 | accented capitals |
| Chinese (Hans, Hant) | 1.00 | 1.50 | 1.35 | 0.70 | short but tall lines; minimum size 14 sp |
| Japanese | 1.00 | 1.50 | 1.35 | 0.90 | kana lengthens text |
| Korean | 1.00 | 1.50 | 1.35 | 0.90 | |
| Arabic | 1.10 | 1.60 | 1.45 | 1.10 | harakat and descenders; letter spacing 0 |
| Hebrew | 1.05 | 1.40 | 1.30 | 1.00 | |
| Thai | 1.05 | 1.65 | 1.50 | 1.15 | stacked tone marks |
| Devanagari | 1.05 | 1.60 | 1.45 | 1.20 | headline and lower matras |

Rules: for connected and complex scripts (`arab`, `deva`, `thai`), `letterSpacing` must be 0 (checked by the validator). In CJK the minimum font size is 14 sp; the label role is raised from 13 sp to 14 sp. The text scale setting (85%–150%; `docs/44`) is multiplied by these factors.

### 3.9 RTL mirroring rules

Layout is written with CSS logical properties (`margin-inline-start`, `padding-inline-end`, `inset-inline-start`, `text-align: start`). A style using physical `left/right` is a lint error (exception list: 3D canvas, photo mode output frame). The `dir` attribute on the root element comes from `locale.config.direction`.

| Element | In RTL | Rationale |
|---|---|---|
| Screen layout, column order, scroll direction, bottom button order | mirrored (automatically) | reading direction |
| Back / forward arrows, `icon.nav.back`, page turning, list progress direction | mirrored | they indicate direction |
| Undo / redo (`icon.act.undo`, `icon.act.redo`) | mirrored; **their positions** swap too | time flows in reading direction |
| Progress bar, slider, switch | fill direction mirrored | |
| Position of confirm and cancel buttons | mirrored (confirm at the end of the reading direction) | `docs/35` §3.10 |
| Left/right hand layout setting | not mirrored | physical hand; independent of language direction (`docs/44`) |
| Rotation icons (`icon.edit.rotate`, `icon.cam.turn`), anything indicating clockwise | not mirrored | physical rotation direction is universal; must match the actual rotation in 3D |
| Media controls (play, skip) | not mirrored | universal convention |
| Object icons (renders), currency, materials, characters, map/island images | not mirrored | images of real objects |
| Gesture ghosts | the hand is not mirrored (depends on the left/right hand setting); the motion direction follows the real direction the tutorial shows | |
| 3D world, camera, placement | not mirrored | |
| Checkmark, magnifier, lock, gear | not mirrored | they do not indicate direction |
| Light direction (top-left in icons) | stays top-left in mirrored icons too | `docs/35` §3.9 |
| Numbers, phone/code sequences, Blueprint codes | always LTR (isolated with `dir="ltr"`) | |
| Player input (names) | direction detected from content (`dir="auto"`); isolated from its surroundings with `bdi` | corruption of mixed-direction text |

The per-icon `mirrorInRtl` flag lives in the icon dictionary (`docs/35` §4.3); default `false`. Validator: an icon tagged with the "indicates direction" class must have the flag set to `true`.

Placeholder isolation: the ICU runtime wraps every variable value in Unicode directional isolate marks (FSI ... PDI), so an LTR name or number inside an RTL sentence does not break the order.

### 3.10 Locale-sensitive operations

| Operation | Method | Note |
|---|---|---|
| Number | `Intl.NumberFormat(code, config.number)` | tr: `1.234,5`; in tr the percent sign comes first (`%50`), produced by `Intl` |
| Money (real price) | the localized price string returned by the store is shown as is | we never format prices ourselves |
| Date | `Intl.DateTimeFormat`; only in the Island Diary, the backup list and the parent panel | no time/duration text in game (K15) |
| Plural | `Intl.PluralRules` | used by ICU `plural` |
| Collation | `Intl.Collator(code, config.collation)` | catalog and list sorting; tr: ç, ğ, ı, ö, ş, ü in the right place |
| List joining | `Intl.ListFormat` | "odun, taş ve lif" ("wood, stone and fiber") |
| Length limit | grapheme count (`Intl.Segmenter`, `granularity: "grapheme"`) x `graphemeLimitFactor` | Creation name 24 graphemes (plan §3.12); not bytes |
| Text input | IME composition: validation, filtering and length truncation do not run between `compositionstart` and `compositionend` | CJK typing is not interrupted |
| Case mapping | `toLocaleUpperCase(caseLocale)` / `toLocaleLowerCase(caseLocale)` | §3.11 |

The `Intl` capability check runs at launch (§5). If locale data is missing (some locales on old Android WebViews), that language is hidden from the list; the capabilities needed for `tr` and the pseudo-locales exist on the minimum platform and are verified in the spike.

### 3.11 Turkish case mapping

| Conversion | Correct (`tr`) | Locale-unaware (wrong) |
|---|---|---|
| `i` -> upper | `İ` (U+0130) | `I` |
| `ı` -> upper | `I` | `I` |
| `I` -> lower | `ı` (U+0131) | `i` |
| `İ` -> lower | `i` | `i` + U+0307 (combining dot) |

Rules:
- Locale-unaware `toUpperCase()` / `toLowerCase()` in code on user-visible or searched text is a lint error; the `i18n.upper(text)` and `i18n.lower(text)` helpers call with `caseLocale`.
- CSS `text-transform: uppercase | capitalize` is banned (lint). Rationale: whether the WebView converts correctly according to the `lang` attribute depends on its version, and all-caps text is harder for children to read. If an uppercase look is needed, the text is written that way in the language file.
- IDs, keys, file names, Blueprint codes and hashes are always locale-unaware and ASCII; using locale-aware conversion on them is also an error (the inverse of bugs like `"ID".toLowerCase()` on a phone whose device language is Turkish). Rule: **displayed text is locale-aware, machine text is locale-unaware**.
- Case conversion is not used for comparison; use `Intl.Collator` (`sensitivity: "base"`) or the §3.12 search key.
- Test: a round-trip table for the string `"ISIK ılık İĞNE iğne"` is a unit test; the result is the same with device language `tr`, `en`, `az` and `lt`.

### 3.12 Search normalization

Search works on the localized name + language-independent tags (plan §5.3, §5.5). In the child UI search is secondary (finding by picture); the search box appears in the Free/Master tiers and in the parent area.

**Normalization pipeline** (`locale.config.search`; the same pipeline is used both when building the index and for queries):

| Step | Operation | `tr` |
|---|---|---|
| 1 | Unicode NFKC | yes |
| 2 | locale-aware lowercase (`caseLocale`) | `I` -> `ı`, `İ` -> `i` |
| 3 | strip remaining combining marks (U+0300–U+036F) | leftover U+0307 is removed |
| 4 | turn punctuation and apostrophes into spaces | `Gökhan'ın` -> `gökhan ın` |
| 5 | collapse spaces to one, trim | |
| 6 | segment | at spaces (`Intl.Segmenter` in `segmenter` mode) |
| 7 | produce the **folding key** (table) | `ı`->`i`, `ğ`->`g`, `ş`->`s`, `ç`->`c`, `ö`->`o`, `ü`->`u`, `â`->`a`, `î`->`i`, `û`->`u` |

Two keys are stored for each word: the **full key** (output of steps 1–6) and the **folded key** (step 7). Match order and score:

| Priority | Match | Example (query -> finds) |
|---|---|---|
| 1 | full key, word-start prefix | `ışı` -> "Işık" ("Light"), "ışıldak" ("searchlight") |
| 2 | folded key, word-start prefix | `isik` -> "Işık"; `cicek` -> "Çiçek" ("Flower"); `agac` -> "Ağaç" ("Tree") |
| 3 | tag match (language-independent tag + the tag's local synonyms) | `oturak` ("seat") -> bench, chair (tag `seat`) |
| 4 | substring within a word (folded) | `fener` ("lantern") -> "Deniz Feneri" ("Lighthouse") |
| 5 (1.2) | typo tolerance: edit distance 1 (words of 4+ letters) | plan §13 item 39; `docs/57` 1.2 |

Rules:
- `ı` and `i` are **different** letters in the full key (priority 1 ranks the correct result first); they merge in the folded key (a user without Turkish characters on the keyboard, or who misspells, still finds it).
- Search runs once the query is at least 2 graphemes; results are sorted by score, not with `Intl.Collator`; on a tie, "recently used" and "owned" come first.
- CJK: character matching instead of step 7 (each character is one segment; a 2-character n-gram index); in Japanese, hiragana-katakana folding with `search.kanaFold: true`.
- Arabic: harakat and elongation (tatweel) are stripped; alef forms are merged (in the table).
- The index is rebuilt when the language changes (Web Worker; target <= 50 ms for 2,000 items). Creation names given by the player are indexed as written, with the active language's pipeline.
- Tag synonyms are kept in `content.json` under the `tag.<tag>.synonyms` key as a comma-separated list.

### 3.13 Pseudo-locales

Never shipped; generated automatically from the `tr` source on every build (`pnpm i18n:pseudo`), never edited by hand.

| Pack | Generation rule | What it proves |
|---|---|---|
| `pseudo-long` | every letter is replaced with an accented look-alike (a -> á, o -> ö, c -> ç ...), the text is lengthened by 40% by repeating vowels, and square brackets are added at the start and end (so truncation is visible); placeholders and ICU syntax are preserved | expansion allowance, truncation, accented glyphs fitting the line height, text hard-coded in code (shows up without brackets) |
| `pseudo-rtl` | `direction: rtl`; every word is mapped to letters from the Hebrew/Arabic ranges; numbers stay LTR | layout mirroring, direction isolation, icon mirroring flags, leaked physical `left/right` |
| `pseudo-cjk` | every word is replaced with 1–3 Chinese characters from the 200-character test set; spaces are removed; `lineBreak: segmenter`, `lineHeight 1.5`, CJK test font | line breaking without spaces, tall lines, subset loading, `unicode-range`, IME flag |
| `empty` | every value is an empty string; `voice.available: false` | text-free build (K18): the game completes with icons, empty labels do not break the layout |

In developer builds you can switch instantly from the debug menu. Playwright layout scan: 6 screen sizes x 5 packs (`tr` + 4 pseudo) x text scale 150% (plan §9).

### 3.14 Validator (`pnpm i18n:check`)

Runs in CI on every build, for every pack. H = breaks the build, U = warning.

| Code | Check | Level |
|---|---|---|
| L01 | Missing key (present in the reference `tr`, absent in the pack) | H in a shipped language, H in a pseudo-locale |
| L02 | Extra key (present in the pack, absent in the reference) | U (H in a release candidate) |
| L03 | ICU syntax error | H |
| L04 | Placeholder mismatch (name or type differs from the reference) | H |
| L05 | No `other` branch in `plural`/`select`; a plural category the language requires is missing | H |
| L06 | `maxLen` exceeded (graphemes) | H |
| L07 | Missing glyph in the font (is every character of the text in the pack font or the core subset?) | H |
| L08 | Banned characters: emoji, decorative symbol ranges, control characters (K19) | H |
| L09 | Missing `notes.json` entry (context, maxLen) | H |
| L10 | `locale.config.json` schema error, unknown field, inconsistency (e.g. `mirrorIcons: false` with `direction: rtl`; non-zero `letterSpacing` for a complex script) | H |
| L11 | Raw text in code (UI components and `core`) | H (lint) |
| L12 | Key used in code but missing from the reference; key in the reference but used nowhere | H / U |
| L13 | Locale-unaware case conversion, CSS `text-transform`, physical `left/right` | H (lint) |
| L14 | Voice guidance: file in the manifest missing, duration limit exceeded (`docs/34`), `voice.*` key without a text equivalent | H |
| L15 | Every item with a content ID has an `item.<id>.name` key (shared with the content validator) | H |
| L16 | Value identical to the translation source (possibly untranslated; outside `doNotTranslate`) | U |
| L17 | Leading/trailing spaces, double spaces, wrong quotation marks instead of typographic ones | U |
| L18 | An icon that must be mirrored is missing its `mirrorInRtl` flag | H |
| L19 | Kid Mode word picker lists: empty list, duplicate word, word caught by the local filter | H |
| L20 | Pack size budget (text <= 300 KB, core fonts <= 800 KB, audio <= 6 MB) | U |

### 3.15 Steps for adding a new language

1. Copy `locales/tr/` -> `locales/<kod>/`; translate `ui.json`, `content.json`, `store/listing.json` (the translator gets `notes.json` and the automated screenshots).
2. Fill in `locale.config.json`: `code`, `nameNative`, `direction`, `script`, factors from the §3.8 table, `lineBreak`, `caseLocale`, the `search` table, `affixRules: null`.
3. Put the script's fonts under `fonts/` (§3.5); `pnpm i18n:build` produces the core subset and `fonts.json`.
4. Fill in `wordlists/`: word picker lists and the local name filter (`docs/33`).
5. Record voice guidance or leave `voice.available: false` (the game works fully with icons).
6. Run `pnpm i18n:check` (L01–L20) and the layout scan (6 screens x text scale 150%) with this pack.
7. Review: a native speaker reads the first 60 minutes and the parent area on a device; cultural appropriateness checklist (plan §13 item 92).
8. Store: run the `store/` copy and the screenshot automation in this language.
9. Add the pack to the app (1.0–1.x: store update; 1.5+: CDN manifest). The language picker appears automatically.

Known cases that require code changes (the honest limits of the goal): (a) for a new **script**, a `script` enum value and §3.8 defaults are added; (b) an `affixRules` module for a language that needs suffix harmony; (c) a locale not supported by `Intl`. 1.0 DoD criterion (plan §16): when a trial Latin-script language pack folder is added, the game opens in that language without any code change.

### 3.16 Store copy and screenshots

`store/listing.json` fields: `name` (30), `subtitle` (30, App Store), `shortDescription` (80, Play), `fullDescription` (4,000), `keywords` (100, App Store), `whatsNew` (release notes). Limits are enforced by the validator. The screenshot automation (Playwright) runs the `screenshots.json` scenarios with the language pack; store images are never produced by hand (plan §13 item 98).

## 4. Data

Schemas are in `docs/47`; examples:

**`locales/tr/locale.config.json`**
```json
{
  "code": "tr",
  "nameNative": "Türkçe",
  "direction": "ltr",
  "script": "latin",
  "fallbackLocale": null,
  "fontStack": {
    "body": ["Nunito", "ui-rounded", "system-ui", "sans-serif"],
    "heading": ["Baloo 2", "Nunito", "ui-rounded", "system-ui", "sans-serif"],
    "numeric": ["Nunito", "system-ui", "sans-serif"],
    "world": ["Baloo 2", "Nunito", "sans-serif"]
  },
  "fontScale": 1.0,
  "lineHeight": { "body": 1.3, "heading": 1.2, "label": 1.2 },
  "letterSpacing": 0,
  "lineBreak": "word",
  "lineBreakStrictness": "auto",
  "hyphenation": "none",
  "expansionAllowance": 1.0,
  "number": { "numberingSystem": "latn" },
  "date": { "short": { "day": "numeric", "month": "short" }, "long": { "day": "numeric", "month": "long", "year": "numeric" } },
  "pluralRule": "intl",
  "collation": { "sensitivity": "base", "numeric": true },
  "caseLocale": "tr",
  "search": {
    "steps": ["nfkc", "lower", "stripMarks", "punctToSpace", "collapse", "segment", "fold"],
    "fold": { "ı": "i", "ğ": "g", "ş": "s", "ç": "c", "ö": "o", "ü": "u", "â": "a", "î": "i", "û": "u" },
    "minQueryGraphemes": 2
  },
  "affixRules": "tr-vowel-harmony",
  "graphemeLimitFactor": 1.0,
  "ime": false,
  "quotes": ["“", "”"],
  "listFormat": { "style": "long", "type": "conjunction" },
  "voice": { "available": true, "defaultOn": true },
  "mirrorIcons": false,
  "minAppVersion": "1.0.0",
  "packVersion": "1.0.0"
}
```

**`ui.json` (excerpt)**
```json
{
  "ui.icon.edit.duplicate": "Çoğalt",
  "ui.editor.unsupported_banner": "{count, plural, one {# parça desteksiz kaldı} other {# parça desteksiz kaldı}}",
  "card.creation.title": "Benim yaptığım: {creationName}",
  "ui.world.plan_missing": "{count, plural, one {# parça eksik} other {# parça eksik}}: {source}"
}
```

English meaning of the Turkish sample strings above (not part of the file): "Çoğalt" = "Duplicate"; "# parça desteksiz kaldı" = "# part(s) left unsupported"; "Benim yaptığım: {creationName}" = "Made by me: {creationName}"; "# parça eksik: {source}" = "# part(s) missing: {source}".

**`notes.json` (excerpt)**
```json
{
  "ui.editor.unsupported_banner": {
    "context": "Top banner in the editor for parts that become detached when a part is deleted. A pictogram sits next to it.",
    "maxLen": 36,
    "screenshot": "shots/editor_unsupported_banner.png",
    "placeholders": { "count": "number of unsupported parts (1-150)" }
  }
}
```

**`fonts/fonts.json` (excerpt)**
```json
{
  "families": [
    { "family": "Nunito", "role": ["body", "numeric"], "file": "nunito-var.tr.woff2", "weight": "400 900",
      "unicodeRange": "U+0000-00FF, U+011E-011F, U+0130-0131, U+015E-015F, U+2010-2027, U+20BA",
      "hash": "sha256-...", "license": "OFL-1.1", "features": { "liga": 0, "tnum": 1 } }
  ],
  "coreSubset": true,
  "slices": []
}
```

Stored in player state: `Player.settings.locale` (BCP 47 or `"auto"`), `settings.voiceGuide` (bool), `settings.showLabels` (bool). No localized text is stored in the save; only IDs and the names the player wrote themselves (as written, NFC).

## 5. Failure cases

| Case | Cause | Prevention | Detection | Recovery |
|---|---|---|---|---|
| Missing key | translation fell behind | L01 | runtime fallback counter | fallback chain; last resort an empty string (the icon is enough) |
| Broken ICU message | translator deleted a brace | L03, L04 | build | pack rejected; formatting error at runtime -> reference language message |
| Missing glyph ("tofu") | character not in the subset | L07 | font coverage test | fallback to the system font (end of the stack) |
| Font failed to load | file corrupt/missing | hash check | `FontFace` error, 3 s timeout | system font; diagnostic log entry |
| Text overflow | long translation | `maxLen`, `pseudo-long` scan | Playwright layout scan | auto-shrink -> 2 lines -> truncation + full text on press-and-hold |
| İ/ı bug | locale-unaware conversion | L13 lint, helper functions | unit test (4 device languages) | build fails |
| Broken order in RTL | no direction isolation | FSI/PDI wrapping, `bdi` | `pseudo-rtl` visual regression | — |
| Direction icon not mirrored | missing flag | L18 | `pseudo-rtl` scan | build fails |
| `Intl.Segmenter` or locale data missing | old WebView | capability check at launch (`Intl.Segmenter`, `PluralRules`, `Collator`, `ListFormat`, `supportedLocalesOf` for the requested locale) | diagnostics | that language is hidden from the list; fallback to code point counting for grapheme counts (only for length limits) |
| IME composition interrupted | validation ran on every keystroke | no validation between composition events | `pseudo-cjk` + manual test | — |
| Language pack newer than the app | `minAppVersion` not satisfied | version field | loader | pack not loaded; the previous language stays |
| Wrong suffix harmony | unexpected name form | `affix` only when needed; `other` branch mandatory | unit test (table of 200 names) | suffix-free template |
| Voice recording missing | file missing | L14 | runtime | skipped silently; the visual cue is already there |
| Search returns nothing | folding table incomplete | table test | search unit tests | tag matching and picture categories are always available |
| CJK slice failed to load | file missing | hash | `FontFace` error | system font |

## 6. Tests and acceptance criteria

- `pnpm i18n:check` L01–L20: 0 errors in `tr` and the four pseudo-locales.
- Layout scan: 6 screens x 5 packs x text scale 150% -> 0 overflows, 0 truncations, 0 overlaps (plan §9, §16).
- Text-free build (`empty`): the first-60-min bot + human test complete (`docs/44`).
- Turkish case mapping: round-trip table; same result with device language `tr`, `en`, `az`, `lt`.
- Search: 60-query golden table (ı/i, ğ/g, ş/s, names with apostrophes, uppercase input, tag synonyms) at 100%.
- Suffix harmony: table of 200 names (ending in a vowel, ending in a voiceless consonant, ending in a digit, non-Latin) — 0 wrong suffixes; the suffix-free branch when ambiguous.
- Turkish glyph coverage: every glyph in the §3.5 list is rendered in every weight; compared with a reference image; `fi` ligature off.
- `pseudo-rtl`: the list of icons that must be mirrored matches the mirrored ones exactly; numbers are LTR.
- `pseudo-cjk`: a 40-character label without spaces breaks correctly into 2 lines; characters outside the test subset fall back to the system font.
- Language switch: in-game `tr` -> `pseudo-long` -> `tr` without restart, <= 500 ms, no persistent memory growth (`docs/38`).
- 1.0 DoD: when a trial language pack folder is added, the game opens in that language without any code change.
- 0 emoji/symbols in source and language files (L08).

## 7. Dependencies

- `docs/44` (text-free playability, text scale, screen reader labels `a11y.*`).
- `docs/35` (icon `labelKey`, `mirrorInRtl`, font sizes, the all-caps ban).
- `docs/34` (voice guidance format, duration limits, murmur language — needs no translation).
- `docs/33`, `docs/32` (name filter, word picker); `docs/30` (share card templates).
- `docs/46` (`packages/i18n`, lint rules), `docs/47` (schemas), `docs/48` (content ID -> name key).
- `docs/49`, `docs/50` (layout scan, pseudo-locales); `docs/38` (font and texture memory); `docs/64` (store copy).

## 8. New constants (proposed)

| Constant | Value | Note |
|---|---|---|
| Font proposals | §3.5 table | license and coverage verified with `font-coverage` when a language is added |
| Per-script `fontScale`, `lineHeight`, `expansionAllowance` | §3.8 table | plan: German/Finnish +40%, CJK short and tall |
| Auto-shrink lower bound | 85% of the role size | the plan only says "lower bound" |
| CJK minimum font size | 14 sp | |
| Heading top padding (İ, Ğ) | 0.12 em | |
| Font load timeout | 3 s | |
| CJK core subset | <= 400 KB / weight | |
| CJK slice size | 300–500 characters, <= 150 KB; total <= 3 MB | |
| Per-language pack budget | text <= 300 KB, core fonts <= 800 KB, audio <= 6 MB, CJK language total <= 4 MB | |
| `pseudo-cjk` test set | 200 characters | |
| `ui.icon.*` label target | <= 14 graphemes | |
| `ui.common.*` key limit | < 20 | |
| ICU nesting depth limit | 2 | |
| Search: minimum query length | 2 graphemes | |
| Search index build target | 2,000 items <= 50 ms (worker) | |
| Typo tolerance | edit distance 1, 4+ letters (1.2; `docs/57` item 39) | |
| Language switch time | <= 500 ms | |
| Store copy limits | 30 / 30 / 80 / 4,000 / 100 | store rules; confirm the current values before release |
| `affix` cases | gen, dat, loc, abl, acc | `tr` only |
