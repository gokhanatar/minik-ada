# 07 — Meta Loop

> Scope: in 1.0 the meta loop runs fully offline (SHARE = photos, cards, Blueprint codes, inward-facing showcase; DISCOVER = bundled sample islands, weekly creative theme, seasons, conditional discoveries). 1.5+: friends' islands and reactions are added to DISCOVER and SHARE. 1.6: submission-based challenges and discovery shelves. 2.0: second island, Master Works.

## 1. Purpose and principles

The meta loop is the cycle the player returns to on a scale of days and weeks:

```
PROJECT (themed zone, large build)
  -> SHARE (photo, Blueprint, challenge)
    -> DISCOVER (other people's islands, seasons)
      -> new project idea
        -> PROJECT ...
```

**The reason to come back is not "I have to", but "my unfinished project, and what has changed on my island".**

Principles:

- **No accumulated rewards.** Nothing is produced, filled up or prepared while the player is away (K15: no "ready when you return" mechanic). What awaits them on return is their own unfinished work and changes in how the world looks.
- **Nothing to miss.** No streaks, daily login rewards or time-limited offers. A player who stays away for 3 days misses nothing; systems unlock by Island Level (AS), not by the calendar.
- **Sharing is unrewarded.** External sharing sits behind the parent gate and grants no Liveliness Points (CP), Coins (Sikke), Pearls or cosmetics. Children are not encouraged to share.
- **The project belongs to the player.** The game suggests projects; it does not impose them. The player pins their own goal.
- **No notifications (1.0).** The return hook lives inside the app, not outside it.

## 2. Decisions

| Decision | Effect on the meta loop |
|---|---|
| K0, K10 | In 1.0, social = external sharing (photos, cards, Blueprint codes) + bundled sample islands |
| K15 | No accumulated rewards on return; no waiting |
| K16 | Day/night is not tied to the real clock; on return, the time of day resumes where it left off |
| K14 | External sharing and export/import sit behind the parent gate |
| K5 | The Festival Pass never expires; no FOMO |
| plan §3.10 | Daily "3 suggestions, if you like": skipping them loses nothing, no streaks, they do not accumulate |
| plan §3.11 | Weekly creative theme (1.0, offline): a suggestion from a bundled list + a photo quest; no submission, reward is local. Missed event items return the following year and in the Memory Shop |
| plan §5.3 | No notifications at all in 1.0; notification permission is never requested |
| plan §13 items 18, 19 | Unfinished-project reminder (in-game); natural stopping point at session end |
| plan §3.14 | Island Diary: a photo archive of the island over time |

## 3. Rules and flows

### 3.1 Four phases and their release equivalents

| Phase | What the player does | 1.0 | 1.5+ | 1.6 and 2.0 |
|---|---|---|---|---|
| PROJECT | Works toward a multi-session goal | Themed zone, large creation, building set, collection page, milestone project | Same | Master Works, second island |
| SHARE | Shows what they made | Inward-facing showcase (Museum, Notebook, Diary); side-by-side showing; photos and share cards; Blueprint codes (QR, text, file) | Island open to friends (read-only); deep-linked card | Challenge submissions; Blueprint publishing |
| DISCOVER | Sees other ideas | Bundled sample islands; weekly creative theme; Inspiration cards; seasonal event; conditional discoveries; imported Blueprints and islands | Friends' islands; stickers left by visitors | Discovery shelves; biomes |
| New project idea | Derives a goal from what they saw | Inspiration pin (§3.6); weekly theme card; locked silhouettes | Same + Blueprints published by friends | Same |

### 3.2 Project

**Definition:** a goal that does not finish within a single core-loop turn, is chosen by the player, and has a visible completion marker.

| Project type | Example | Typical duration (played) | Completion marker | Release |
|---|---|---|---|---|
| Large creation | A lighthouse of 80–150 parts | 30 min – 3 hours | "Finish" + plaque | 1.0 |
| Themed zone | An area tagged as a Japanese garden | 1–5 hours | Zone badge (`docs/63`) or the player saying "done" | 1.0 |
| Building track | Raising the Workshop to L5 | 2–10 hours | L5 silhouette | 1.0 |
| Collection page | The fish page | 1–6 hours | Page complete | 1.0 |
| Milestone project | Repairing the bridge (every 5th parcel) | 30–90 min | Repair ceremony | 1.0 |
| Resident story | A resident's 5-step story | 1–3 hours | The story's final scene | 1.0 |
| Weekly theme piece | "Minik bir kafe" ("A tiny cafe") | 20–60 min | Theme photo quest | 1.0 |
| Island layout | Rearranging the island | Open-ended | The player's call; a Diary frame | 1.0 |
| Master Work | Multi-stage monument | 5–20 hours | Opening ceremony | `docs/63` |

Rule: projects are **not time-limited**. No project, including the weekly theme, has an end date (§3.5.2).

### 3.3 Project tracking

#### 3.3.1 Pin

The player **pins** any goal they want; the pinned goal is shown in the single quest balloon on the HUD (`docs/06` §3.5, priority 2).

| Rule | Value |
|---|---|
| Pinnable items | Locked silhouette (building, level, parcel, recipe, research), collection page, draft creation, Blueprint, resident story, weekly theme, Inspiration card |
| How | Long-press the item or tap the pin icon in its details; the icon animates the pin being pushed in |
| At the same time | At most 3 pins; the balloon shows 1, tapping the balloon cycles to the next |
| Completion | When the goal is completed the pin drops off by itself and a short celebration plays |
| Removing | Tapping the pin again removes it; no cost |
| Without reading | The pin shows a picture of the goal and a progress ring; missing items are shown as pictures |

#### 3.3.2 Unfinished-project detection

Even if the player pins nothing, the system derives "unfinished project" candidates. This list is used only for the return balloon and suggestions; it never pressures the player.

| Candidate | Condition | Shown in the balloon |
|---|---|---|
| Draft creation | Editor exited without pressing "Finish", >= 3 parts | Thumbnail of the draft |
| Draft with an unsupported-part warning | Contains an UNSUPPORTED part | Draft + broken-connection pictogram |
| Unlock missing a single item | Only 1 item missing for an upgrade or parcel | Silhouette + picture of the missing item |
| Nearly complete page | Collection page >= 60% and < 100% | The page's silhouette cells |
| Ongoing resident story | At steps 1–4 | Resident's face + picture of the next request |
| Started milestone | At least one project part delivered | Project silhouette |
| Tagged but sparse zone | Zone tag exists, < 5 objects inside | Zone icon |
| Previewed but unconfirmed upgrade | Preview opened in the last session, not confirmed, resources now sufficient | New silhouette |

Ordering: pinned items first; then "most recently touched"; then "closest to completion".

### 3.4 SHARE

There are three rings; protection increases from the inside out.

| Ring | What | Visible to | Gate | Reward |
|---|---|---|---|---|
| Inward-facing | Plaque and emblem; Museum exhibit (1.1); creations page in the Notebook; Island Diary (1.1) | The player themself; residents react | None | Museum exhibits grant CP (as a collection, not as sharing) |
| Side by side | Showing the device to the person next to you: overview camera, Diary frame sequence, photo mode | The person in the room | None | None |
| External | Photos, share cards (system share sheet); Blueprint codes (text, QR, file); `.minik` island file | The person or app the player chooses | Parent gate | **None** |

Rules:

- Taking photos and **creating** cards is ungated; the card is saved to the in-game album on the device. The gate applies only at the moment something leaves the device (system share sheet, saving to the photo gallery, file export).
- Photo quests are completed by taking the photo; no quest can be defined with a sharing condition (the condition language has no `share` type).
- In 1.0 the card carries only the game name and the emblem; no links, URLs or store links (G0); island visit links are 1.5+.
- The person receiving a Blueprint code imports it on their own device; schema and budget validation run locally; missing recipes are listed as pictures.
- There are no like, view or follower counters in the game (1.0).

Details: `docs/30`, `docs/31`.

### 3.5 DISCOVER

#### 3.5.1 Bundled sample islands (1.0)

| Rule | Value |
|---|---|
| What | Read-only, explorable island snapshots shipped with the app (`IslandSnapshot`; the first user of visit mode) |
| Count | 6 (§8) |
| Unlocking | The first island via a one-time invitation in the first session (`docs/61`); the World tab appears at AS 8; the remaining islands unlock progressively with AS |
| Allowed during a visit | Exploring, taking photos, saving the Blueprints of marked creations, leaving an Inspiration pin |
| Not allowed during a visit | Editing, gathering, earning resources or CP |
| Variety | Each island shows a different style: a simple island made by a child, a decor-heavy island, an island with one large creation, an island with themed zones, a night island, a winter-themed island |
| Honesty | Sample islands are built only from content reachable for free in 1.0; on an island that contains content above the player's AS, the lock silhouette of those objects is explained |
| Revisiting | Unrestricted; each island has 2–3 hidden discoveries (for the explorer) |

#### 3.5.2 Weekly creative theme (1.0)

| Rule | Value |
|---|---|
| Source | Bundled theme list (52 themes; §8) |
| Selection | Based on the week-of-year number of the device date, the next theme on the list becomes "featured" |
| Presentation | An illustrated theme card on the Square board and in the World tab (e.g. cup + roof = "minik bir kafe" ("a tiny cafe")) |
| Participation | The player builds a creation or zone and takes the theme photo quest. No submission, no judging |
| Reward | The theme card is stuck into the Notebook; photo quest CP. The same for everyone |
| Missing it | **Not possible.** Past themes stay on the "theme shelf"; the player can pick and do any old theme at any time and get its card |
| Clock manipulation | No gain (each theme's card is granted once; all of them are reachable on the shelf anyway) |
| Unlocking | Appears at AS 8 together with the World tab (plan §5.3); the guided first introduction via the Square board targets AS 18 (plan §3.2: day 7; `docs/62`) |

#### 3.5.3 Other discovery sources

| Source | What it provides | Document |
|---|---|---|
| Inspiration cards | Illustrated, unscored ideas: "a bridge", "the tallest tower", a random trio | `docs/14` |
| Seasonal event | Bundled pack; unlocks by device date; missed items return the following year and in the Memory Shop | `docs/28` |
| Conditional discoveries | Rare finds conditioned on night, weather or season | `docs/63`, `docs/26` |
| Open and modify | Taking a ready-made object apart in the editor to see how it was made | `docs/14` |
| Imported Blueprint | Someone else's Blueprint code | `docs/30` |
| The Market's rotating merchant | Different recipes | `docs/24` |

### 3.6 New project idea: the Inspiration pin

A one-step bridge that turns something discovered into a project.

| Step | What happens |
|---|---|
| 1 | The player taps an object or zone on a sample island (1.5+: on a friend's island) |
| 2 | An "Inspiration pin" icon appears in the context ring (pin + spark geometry, not pin + light bulb; no letters or symbols) |
| 3 | On tap, a thumbnail of that frame is stuck into the Notebook as an Inspiration card and pinned |
| 4 | If the object is a marked creation, "save its Blueprint" is also offered; missing recipes are listed as pictures |
| 5 | When the player returns to their own island, the quest balloon shows this card |

Rule: an Inspiration pin carries only a **picture** (not a Blueprint); it is a tool for inspiration, not copying. A card has no completion condition; the player marks it "I made it" themself or removes it. Once marked, the card sits in the Notebook next to a photo of the player's own piece.

### 3.7 Return flow ("what has changed on my island")

The flow from app launch to the first action.

```
1. Cold start <= 5 s (min device): terrain and the distant representation first, then nearby chunks. The island itself appears instead of a loading screen.
2. The camera is where it was left. The character waves at the player (single clip, non-blocking).
3. World changes, if any, are staged (table below); none blocks input for more than 3 s.
4. The single quest balloon shows "where you left off": the pin; if none, the strongest unfinished-project candidate; if none, the first of the 3 suggestions.
5. The player is free.
```

Things that **may change** on return (none of them is a reward or a resource):

| Change | Condition | Presentation |
|---|---|---|
| Time of day | The cycle resumes where it left off (does not advance with the real clock) | — |
| Weather | Seeded pick at session start | Cloud shadows or rain |
| Residents' positions and activities | Computed from the schedule row | Different residents in different places |
| Visitor | A new visitor may arrive at session start (if there is a Cafe) | Boat |
| 3 suggestions | Refreshed if the device date changed; they do not accumulate | In the Notebook |
| Featured weekly theme | If the week changed | New card on the Square board |
| Seasonal event | A window opened or closed | Season-change "Wow!" moment (`docs/02` 19) |
| Market merchant | Wares rotate if the device date changed | New wares on the stall |
| Backup suggestion | At most once a week, gently | Small marker on the settings icon; no window opens |

**Not** present on return: a "you earned this while you were away" screen; accumulated production; filled resource nodes (the effort counter does not advance outside a session); daily login rewards; streak counters; "we missed you" messages; offer windows; any mandatory window other than release notes.

Launch rule: **at most 1 balloon, 0 mandatory windows.** The only exceptions: the post-update "what's new" screen (S) and the save recovery screen (error state).

### 3.8 Rhythms

| Rhythm | What repeats | Mandatory? | If missed |
|---|---|---|---|
| Session | 3–8 core-loop turns + a natural stopping point | — | — |
| Day (device date) | 3 suggestions refresh; the Market merchant rotates; the daily Coins -> materials limit resets | No | Nothing; suggestions do not accumulate |
| Week | The featured creative theme changes | No | The theme stays on the shelf |
| Season (6–8 weeks) | Bundled event window | No | The following year and the Memory Shop |
| Release (3–4 weeks, 1.0–1.x) | New content via store updates | No | — |
| Play day | Island Diary "day n" label; automatic daily island backup (last 7) | — | — |

Note: the "day" and "week" rhythms read the device date, but none of them creates **waiting** or **loss**, so they do not conflict with K15. Turning the clock back only affects suggestion and merchant rotation; the gain is negligible (for the daily Coins -> materials limit, `docs/24` has a date rollback guard: the latest date ever seen is stored).

### 3.9 Healthy return: bans and their alternatives

| Ban (dark pattern) | Why | Alternative |
|---|---|---|
| Login streaks, 7-day calendars | "I have to log in" | 3 suggestions, if you like |
| Accumulated rewards and a "collect" button | A back door for waiting mechanics | On return, only your own unfinished work |
| Time-limited offers, countdowns | FOMO | Permanent products |
| Missable event rewards | Sense of loss | Memory Shop, theme shelf |
| Notifications and guilt messages | Attention exploitation | No notifications in 1.0 |
| Sharing rewards | Pushes children outward | Sharing is unrewarded |
| Social comparison, leaderboards | Toxicity | Discovery shelves by reaction type (1.6) |
| A world that fades or decays | Punishment | Nothing ever decreases |
| Prompts to extend the session | Burnout | Natural stopping point; break suggestion in Kid Mode (S) |

### 3.10 Project lifecycle (state machine)

```
FIKIR        (Inspiration card, theme card, locked silhouette, the player's own idea)
  -> pin      -> IGNELI
  -> start directly -> SUREN
IGNELI
  -> first related command -> SUREN
  -> pin removed           -> FIKIR (the card stays in the Notebook)
SUREN
  -> session closes   -> YARIM      (unfinished-project candidate; enters the return balloon)
  -> completion marker -> BITTI
YARIM
  -> related command  -> SUREN
  -> 30 play days untouched -> UYKUDA (drops out of the balloon; stays in the Notebook; never deleted)
BITTI
  -> celebration + Diary frame (with player confirmation) -> optional GOSTERILDI (photo, Museum, Blueprint)
```

State names: `FIKIR` = idea, `IGNELI` = pinned, `SUREN` = in progress, `YARIM` = unfinished, `UYKUDA` = dormant, `BITTI` = done, `GOSTERILDI` = shown.

`UYKUDA` is not a penalty: the draft and progress remain exactly as they were; the balloon simply makes room for another candidate.

## 4. Data

Pins and project trail (player state; schema `docs/47`):

```json
{
  "pins": [
    { "kind": "building_level", "ref": "bld.home.workshop_01", "level": 3, "pinnedAtPlayDay": 4 },
    { "kind": "creation_draft", "ref": "creation.draft.7f3a", "pinnedAtPlayDay": 5 },
    { "kind": "inspiration_card", "ref": "card.pin.0012", "pinnedAtPlayDay": 5 }
  ],
  "projects": {
    "creation.draft.7f3a": { "state": "YARIM", "lastTouchedPlayDay": 5, "progress": 0.4 },
    "collection.page.fish_01": { "state": "SUREN", "lastTouchedPlayDay": 6, "progress": 0.7 }
  },
  "playDays": 6
}
```

Inspiration pin card:

```json
{
  "id": "card.pin.0012",
  "source": { "kind": "sample_island", "islandId": "sample.island.winter_06" },
  "thumb": "thumb/pin_0012.webp",
  "doneByPlayer": false,
  "ownPhoto": null
}
```

Weekly theme definition (content):

```json
{
  "id": "theme.weekly.tiny_cafe_07",
  "ver": 1,
  "weekIndex": 7,
  "cardPictograms": ["icon.obj.cup_01", "icon.obj.roof_01"],
  "nameKey": "theme.weekly.tiny_cafe_07.name",
  "photoQuest": { "type": "photo_take", "tagAny": ["cafe", "table", "cup"], "count": 1 },
  "reward": { "defterCard": "card.theme.tiny_cafe_07" }
}
```

Return context (computed on every launch; not stored):

```json
{
  "returnContext": {
    "balloon": { "kind": "pin", "ref": "creation.draft.7f3a" },
    "worldChanges": ["weather:rain", "visitor:npc.visitor.sailor_02", "weekly_theme:theme.weekly.tiny_cafe_07"],
    "blockingWindows": 0
  }
}
```

Notes: `playDays` is the number of distinct device days on which the player played; they need not be consecutive and are not tied to any reward. It is used only for Island Diary labels and the `UYKUDA` transition.

## 5. Failure cases

| Case | Cause | Prevention | Detection | Recovery |
|---|---|---|---|---|
| On return the player does not know what to do | Long break, no pin | Unfinished-project detection; a single balloon | > 30 s from launch to first command | The balloon is simplified; the character walks toward the unfinished project |
| The balloon keeps showing the same unfinished project and the player is not interested | Candidate ordering | Long-pressing the balloon gives "not now" (pushes the candidate back 3 sessions) | The same candidate untouched across 3 launches | Move on to the next candidate |
| Chain of windows at launch | Backup suggestion + release notes + event at the same time | Launch rule: 1 balloon, 0 mandatory windows; everything else waits as a marker | UI test | — |
| Feeling of having missed the weekly theme | The player cannot see "last week's" card | Theme shelf | Playtest | — |
| Clock turned back to refresh suggestions and the merchant | Device date manipulation | The latest date ever seen is stored; no refresh on a date that goes backwards | Date < latest seen | Refresh happens on the next forward date |
| A child gets stuck at the parent gate when sharing | The gate is text-based | The card is first saved to the in-game album; the child never loses their work | — | Share together with a parent |
| Imported Blueprint is corrupt or outdated | Version mismatch | Schema + budget validation; remap; legacy mesh | Import validator | Partial load + list of missing items; no silent deletion |
| A sample island snapshot does not open in a new release | Content changed | Sample islands are loaded and validated in every release as part of the content build | CI | Remap or re-save the island |
| The Inspiration pin thumbnail cache fills up | Disk quota | Kept outside the LRU quota; <= 40 KB per card; at most 100 cards | Quota check | Drop the thumbnails of the oldest cards marked "made" (the card stays) |
| False-positive project candidates | The player left the draft on purpose | "Not now"; `UYKUDA` | — | — |
| After a long break the season change skips two seasons | 4 months away | Only the current season is staged; the free set of the skipped season is in the Memory Shop | — | — |
| Not enough space during export | Disk full | Space check before writing | Error code | Clear warning; the island is unaffected |

## 6. Tests and acceptance criteria

- **Absence scenario:** a bot plays for 1 hour; the device date is moved 30 days forward; on relaunch, inventory, CP, collection, friendship, Inspiration and resource node charges are byte-identical. Only the items in the §3.7 table change.
- **Launch rule:** across all combinations (backup suggestion, event start, week change), the number of mandatory windows at launch is 0 and the number of balloons is <= 1 (UI test).
- **Launch time:** <= 5 s from cold start to a playable island on the min device.
- **Unrewarded sharing:** the only state difference before and after the share command is the album entry and the local event log (property-based test).
- **Quest validator:** the condition language has no `share`, `login_streak` or `days_in_row` condition types.
- **Theme shelf:** each of the 52 themes can be selected independently of the week number and its card obtained.
- **Date rollback:** when the device date is turned back, suggestions, the merchant and the daily limit are not refreshed.
- **Pin:** 3-pin limit; the pin drops when the goal is completed; the only state difference from removing a pin is `pins`.
- **Unfinished project:** a unit test for each of the 8 candidate types; a test for the ordering rule.
- **Playtest:** of 8 players who reach a second session, >= 6 turn to their previous work or start something new within 30 s of launch; none asks "what did I miss".
- **Text-free:** the return balloon, pin, theme card and Inspiration pin are understandable with the `empty` language pack (T-A protocol, `docs/04`).

## 7. Dependencies

| Depends on | Why |
|---|---|
| `docs/06` | Core loop; guidance selector |
| `docs/27` | Single quest balloon, 3 suggestions, condition language |
| `docs/28` | Seasonal event, weekly theme pack, Memory Shop |
| `docs/29` | Sample islands, visit mode, 1.5+ social |
| `docs/30`, `docs/31` | Share card, Blueprint codes, photo mode |
| `docs/26` | Island Notebook |
| `docs/39`, `docs/41` | Backup, export/import, offline |
| `docs/25`, `docs/42` | Parent gate |
| `docs/63` | Master Works, Island Diary, zone badges |
| `docs/62` | Establishing the meta loop over the first 7 sessions |

## 8. New constants (proposed)

| Name | Value | Description |
|---|---|---|
| `meta.pins.max` | 3 | Goals pinned at the same time |
| `meta.half_project.draft_min_parts` | 3 | Minimum parts for a draft to count as an unfinished project |
| `meta.half_project.collection_min` | 0.6 | Completion ratio for a page to become a candidate |
| `meta.half_project.sparse_zone_max` | 5 | Sparse-zone threshold (objects) |
| `meta.project.dormant_play_days` | 30 | `UYKUDA` transition (play days; not a penalty) |
| `meta.balloon.not_now_sessions` | 3 | Number of sessions a candidate is pushed back after "not now" |
| `meta.return.first_action_target_sec` | 30 | Target time from launch to first command |
| `meta.return.max_balloons` / `max_blocking_windows` | 1 / 0 | Launch rule |
| `sample_islands.count` | 6 | Number of bundled sample islands (1.0) |
| `sample_islands.hidden_discoveries` | 2–3 / island | For the explorer |
| `weekly_theme.count` | 52 | Bundled theme list |
| `weekly_theme.visible_as` | 8 | Together with the World tab (plan §5.3) |
| `weekly_theme.guided_as` | 18 | Guided first introduction; derived from the plan §3.2 "7 days" row |
| Theme shelf | All past themes are always selectable | Implementation of the "nothing to miss" rule |
| Inspiration pin | Illustrated card from a sample island or a friend's island | New feature; to be validated against `docs/29` and `docs/14` |
| `inspiration_pin.max_cards` / `thumb_max_kb` | 100 / 40 | Storage budget |
| `playDays` | Number of distinct device days played | Not a streak; not tied to rewards |
| `backup.nudge.max_per_week` | 1 | Plan §14 "gentle weekly backup suggestion" |
| Project states | `FIKIR`, `IGNELI`, `SUREN`, `YARIM`, `UYKUDA`, `BITTI`, `GOSTERILDI` | Project lifecycle |
| In-game album | Where cards are stored on the device, ungated | To be validated against `docs/31` |

Storage and launch-time impacts are verified by the `docs/37` and `docs/38` budget tests.
