# 28 — Events
> Scope: 1.0 = event framework (embedded pack), embedded yearly calendar, 1 seasonal event (Harvest Festival), weekly creative theme (offline), Memento Shop. 1.1-1.2 = the other season and festival packs (via store updates), Festival Pass. Online (1.5) = the same pack format from a CDN; server-side delivery of event rewards. 1.6 = weekly challenge with submissions and discovery shelves (docs/29, 32). 2.0 = season archive, event island.

## 1. Purpose and principles

Events give the island a sense of "what changed this week": the season turns, new decorations arrive, a small story plays out. They do not tie the player to a calendar; they delight when they arrive and make the player miss nothing when they do not.

Principles:

1. **An event is data.** One event = one pack (`Event` record + quests + shop + assets). The code does not know event names (plan §3.11).
2. **Cannot be missed.** Event items come back in the Memento Shop and the following year; an unfinished chain can be completed later. There is no countdown, no "last day" warning and no missed reward.
3. **Serverless (K0).** In 1.0-1.x, packs ship inside the app and open according to the device's local date. In the online era only the place the pack comes from changes (`RemoteContentService`).
4. **No timers (K15).** An event window is a calendar range, not an in-game wait. Nothing inside an event waits; token nodes refresh with Effort Points (EP).
5. **No rankings or scores.** The weekly theme is a suggestion; there is no right answer, judging or comparison (plan §4.11).
6. **Measured rewards.** Events give no power; they give cosmetics, decor, small amounts of Pearls and Coins (Sikke). A player who skips an event does not fall behind in progression.
7. **Within the mobile budget.** The seasonal look does not exceed the particle and draw budgets (plan §7.6).

## 2. Decisions

| Decision | Outcome |
|---|---|
| Plan §3.11 | Event = `{id, pencere, tema, görevZinciri, jeton, dükkan, geçiciDekor, fotoGörevi, koleksiyonSayfası}` (window, theme, quest chain, token, shop, temporary decor, photo quest, collection page). Template types: season, festival, creative week. Missed items come back the following year and in the Memento Shop. |
| Plan §3.11 | Weekly creative theme (1.0, offline): a suggestion from an embedded list + photo quest; no submission, reward is local. Online: **weekly showcase** (B5, ADR 0010; no competition/score/ranking, §3.7.1). |
| K0, K12 | No network in 1.0; packs are inside the app; new ones arrive with store updates. |
| K4 | The event token is temporary; whatever remains at the end of the event is converted to Coins. |
| K5 | The Festival Pass (1.1-1.2) is a non-expiring, non-consumable product (docs/25 §3.12). |
| K15, K16 | No waiting; day/night- and weather-dependent event steps can be satisfied on demand with the Sky Dial. |
| Plan §7.5 | The only effect of changing the clock is the event window; this is accepted. |
| Plan §10.2 | 1.0: 1 embedded seasonal event. |

## 3. Rules and flows

### 3.1 Event types (templates)

| Template | Window | Content | 1.0 |
|---|---|---|---|
| `season` | 5-6 weeks | Island seasonal look, 8-step chain, token, 12-item shop, photo quest, collection page, special guest NPC (1.1+) | 1 (Harvest Festival; no guest) |
| `festival` | 2 weeks | Theme area (music, sports, science, food, space, nature), 5-step chain, 8-item shop, mini-game or event spot | 1.1+ |
| `creative_week` | 1 week | Weekly creative theme (§3.7); not a pack, an embedded list | Yes |

At most **1 season + 1 festival** can be active at the same time (the validator rejects calendar overlaps). The weekly theme is independent of these.

### 3.2 Event pack schema

A pack is a folder produced by the content pipeline: `content/events/<eventId>/` (event.json + quests + shop assets + localization keys). It is packaged with a manifest + hash (plan §8). Fields:

| Field | Type | Required | Description |
|---|---|---|---|
| `id` | ID | yes | `event.<template>.<name>`; permanent |
| `ver` | integer | yes | Pack version |
| `template` | `season` / `festival` | yes | |
| `window` | `{start: "AA-GG", end: "AA-GG", recurs: "yearly"}` | yes | Local date (MM-DD), both ends inclusive; may span the year boundary (e.g. 12-10 -> 01-20) |
| `minAs` | integer | yes | Lowest Island Level (AS) at which the event appears (>= 5 so as not to interrupt the tutorial) |
| `theme` | `{seasonLook, musicLayer, skyPreset?, particles?}` | no | Island look pack; does not touch progression |
| `token` | `{id, nameKey, iconAsset}` | yes | Event token (`cur.event.<name>`) |
| `tokenNodes` | `[{nodeAsset, count, maxCharges, yield, regenCost}]` | no | Temporary token nodes that appear on the island (refreshed with EP) |
| `questChain` | `[questId]` | yes | Ordered chain; quests use the docs/27 condition language |
| `photoQuest` | `questId` | no | The chain's photo step (may also be inside the chain) |
| `shop` | `[{asset, price, giftCopies}]` | yes | Shop priced in tokens |
| `stall` | `{asset}` | yes | Event stall placed on the island (gateway to the shop and the chain) |
| `tempDecor` | `[asset]` | no | Island decorations that remove themselves outside the window (objects the player placed are not included) |
| `guest` | `npcId` | no | Special guest NPC (docs/20) |
| `collectionPage` | `pageId` | yes | Event page (docs/26) |
| `endConversion` | `{sikkePerToken: "r5(5*g(AS))"}` | yes | Conversion of remaining tokens (docs/24) |
| `memoryShop` | `{sikkePerToken: "r5(8*g(AS))"}` | yes | Memento Shop pricing rule |
| `ticket` | `purchaseId` | no | Festival Pass (1.1+) |
| `firstYear` | year | yes | Year of first release; in later years, old items + a new page |

Example (abridged):

```json
{
  "id": "event.season.harvest",
  "ver": 1,
  "template": "season",
  "window": { "start": "09-20", "end": "10-31", "recurs": "yearly" },
  "minAs": 5,
  "theme": { "seasonLook": "look.autumn", "musicLayer": "music.layer.harvest", "particles": "vfx.leaves.fall" },
  "token": { "id": "cur.event.harvest", "nameKey": "item.cur.event.harvest.name", "iconAsset": "icon.token.acorn" },
  "tokenNodes": [{ "nodeAsset": "node.event.leafpile_01", "count": 3, "maxCharges": 3, "yield": 1, "regenCost": 10 }],
  "questChain": ["quest.event.harvest_01", "quest.event.harvest_02", "quest.event.harvest_03", "quest.event.harvest_04",
                 "quest.event.harvest_05", "quest.event.harvest_06", "quest.event.harvest_07", "quest.event.harvest_08"],
  "photoQuest": "quest.event.harvest_05",
  "stall": { "asset": "deco.event.harvest_stall_01" },
  "shop": [{ "asset": "deco.event.pumpkin_01", "price": 10, "giftCopies": 1 }],
  "tempDecor": ["deco.event.shore_leaves_01"],
  "guest": "npc.guest.harvester",
  "collectionPage": "col.event.harvest_01",
  "endConversion": { "sikkePerToken": "r5(5*g(AS))" },
  "memoryShop": { "sikkePerToken": "r5(8*g(AS))" },
  "firstYear": 2027
}
```

Validator rules (`pnpm content:build`):
1. Total `shop` price <= chain tokens + the tokens the `gundelik` (casual) profile can collect from nodes within the window (simulator event run).
2. Every condition in the chain uses systems reachable by a player at the `minAs` level; a step that needs a higher-level system offers an alternative via `any`.
3. All shop and reward assets are `collectionPage` entries or a page reward; none is `source: "iap"`.
4. No calendar overlap; window at least 14 days.
5. A pack cannot contain time fields (countdown, daily limit, streak).

### 3.3 Event lifecycle

Instance key: `eventId@year` (the year in which the window **starts**). Progress is stored under this key.

```
NONE --(local date inside the window and AS >= minAs)--> ACTIVE
ACTIVE --(local date outside the window; processed on the next launch/return to foreground)--> ENDED
ENDED --(end processing completed)--> MEMENTO
MEMENTO --(next year's window)--> new instance ACTIVE (the old instance stays MEMENTO)
```

**On becoming ACTIVE** (once): the seasonal look turns on (the player sees that "the season changed the island overnight", plan §3.15-19); the stall arrives in the inventory as a ready copy and the quest bubble suggests placing it; token nodes appear on empty cells on the island; (in 1.1+ packs) the special guest arrives; the chain's first quest becomes ACTIVE.

**ENDED processing** (a single, idempotent command; `EndEventCommand{instance}`):
1. Remaining tokens -> Coins (`r5(5 * g(AS))` per token). The player gets an illustrated summary card: "palamutların Sikke oldu" ("your acorns became Coins").
2. Token nodes and `tempDecor` are removed. Event objects the player **placed themselves** and the stall remain (the stall turns into a "memento" decor; the shop function moves to the Memento Shop).
3. The seasonal look fades out.
4. Unfinished chain steps are **not deleted**: they stay in the Notebook as a "memento chain" and can be completed on demand; instead of token rewards, their Coin equivalent (`token * r5(5 * g(AS))`) is given; Pearl and cosmetic rewards are given as is.
5. Shop items not bought drop into the Memento Shop (§3.8).

**Date rules**
1. The window is evaluated against the device's **local calendar date** (a time zone change causes at most a one-day shift; accepted).
2. The check runs only at launch and on return to foreground; if midnight passes during play, the event does not change in that session (nothing is pulled away from the player).
3. If the clock is set back: an instance that has become ENDED/MEMENTO does not become ACTIVE again (the instance key is latched); token conversion is never done twice. If the clock is set forward and the event ends early, the result is the same: nothing is lost, the tokens are simply converted to Coins.
4. Opening a future event early by setting the clock forward is possible; accepted (plan §7.5). Single-player, no rankings.
5. If an event is first seen on the last day of its window, it still opens; the next day it moves to MEMENTO and everything stays reachable through the Memento Shop/memento chain. Hence no "minimum duration guarantee" is needed.
6. Airplane mode changes nothing (no network is used).

**Seasonal look setting:** in Settings, "Mevsim görünümü: Otomatik / Kapalı / Seç" ("Seasonal look: Automatic / Off / Choose") (for countries without winter and for the southern hemisphere, plan §13-24; "Seç" ("Choose") in 1.1). When off, the rest of the event still works.

### 3.4 Embedded yearly calendar

The calendar is the file `content/events/calendar.json`; it is embedded in the app. A slot whose pack is not present in that release is silently skipped (an empty event, not an error).

| Slot | ID | Template | Window (local date) | Pack release |
|---|---|---|---|---|
| Winter Festival | `event.season.winter` | season | December 10 - January 20 | 1.1 |
| Sports Week | `event.festival.sports` | festival | February 10 - February 24 | 1.2 |
| Spring Festival | `event.season.spring` | season | March 20 - April 30 | 1.1 |
| Music Festival | `event.festival.music` | festival | May 10 - May 24 | 1.2 |
| Summer Festival | `event.season.summer` | season | June 15 - July 31 | 1.2 |
| Space and Science Week | `event.festival.science` | festival | August 10 - August 24 | 1.2 |
| **Harvest Festival** | `event.season.harvest` | season | September 20 - October 31 | **1.0** |
| Food Festival | `event.festival.food` | festival | November 10 - November 24 | 1.2 |
| Weekly creative theme | (list) | creative_week | Every week | 1.0 |

Why the Harvest Festival was chosen for 1.0: it is the first seasonal window after the estimated general release date (summer 2027). If the release date slips, the 1.0 event is replaced with the first seasonal slot after release (the design template is the same; only the theme and assets change).

### 3.5 Harvest Festival (1.0 seasonal event, full design)

**Summary**

| Field | Value |
|---|---|
| ID | `event.season.harvest` |
| Window | September 20 - October 31 (42 days) |
| Lowest AS | 5 |
| Token | Acorn (`cur.event.harvest`) |
| Special guest | None (G0: special guest NPCs in 1.1; 8 NPC types in 1.0). The chain's requests come from residents and visitors on the island |
| Chain | 8 steps, 160 acorns + 15 Pearls in total |
| Shop | 12 items, 300 acorns in total |
| Page | `col.event.harvest_01`: 12 entries -> 60 Liveliness Points (CP) + 5 Pearls + Oak Leaf Crown |
| Seasonal look | The tree and shrub palette shifts to orange-red tones, drifting leaf particles, warm fog tint, music layer |

**Seasonal look budget:** leaf particles <= 40 on min-spec devices, <= 80 on mid-range, <= 120 on flagship (within the total particle budget); the palette change is done by switching a row in the palette atlas (no extra textures or materials); leaf clusters on the shore (`tempDecor`) at most 6 objects, instanced.

**Token sources**

| Source | Amount | Rule |
|---|---|---|
| Quest chain | 160 | Once |
| Leaf pile nodes | Unlimited, through effort | 3 nodes on the island; each has 3 charges, 1 acorn per charge; charge cost 10 EP (event-specific pool; same as the docs/24 §3.8 model). Tapping makes the leaves fly |
| Event requests | 3 per request | Use the normal request slots; event requests occupy at most 1 slot |

Reachability: the whole shop costs 300 acorns; the chain gives 160; the remaining 140 need about 1,400 EP (about 2 hours of net play at 12 EP/min). The `gundelik` (casual) profile plays about 590 min within the window; the margin is sufficient. The simulator event run verifies this (docs/24 A14).

**Quest chain** (`quest.event.harvest_01..08`; conditions in the docs/27 language; all can also be completed later as a memento chain)

| # | Name | Condition | Reward (acorns) |
|---|---|---|---|
| 1 | "Şenlik tezgahını kur" ("Set up the festival stall") | `placed{asset: deco.event.harvest_stall_01}` (`onStart`: ready copy of the stall) | 10 |
| 2 | "On palamut topla" ("Collect ten acorns") | `event_token{event: event.season.harvest, qty: 10}` | 15 |
| 3 | "Üç sonbahar süsü yerleştir" ("Place three autumn decorations") | `place{tag: event.harvest, count: 3, distinct: true}` | 20 |
| 4 | "Hasatçıya sıcak bir şey ikram et" ("Offer the harvester something warm") | `any[deliver{food: any, qty: 2, to: npc.guest.harvester}, deliver{res: fiber, qty: 6, to: npc.guest.harvester}]` | 20 |
| 5 | "Yaprakların altında fotoğraf çek" ("Take a photo under the leaves") | `photo_take{count: 1, subjectTag: autumn}` (if the seasonal look is off, a photo with any event object) | 15 + `cp.photo` |
| 6 | "Sonbahar kılığına gir" ("Dress up for autumn") | `any[wearing{tag: event.harvest}, customize{slot: any, count: 1}]` | 20 |
| 7 | "Hasatçının üç isteği" ("The harvester's three requests") | `request_complete{npc: npc.guest.harvester, count: 3}` | 25 |
| 8 | "Hasat sofrası" ("Harvest table") | `all[placed{tag: event.harvest, count: 6, distinct: true}, placed{tag: table, count: 1}]` | 35 + 15 Pearls + "Hasat" ("Harvest") sticker |

Chain total: 160 acorns. The second path of step 4 is for a player without a Cafe (AS 5).

**Shop** (opens when the stall is tapped; an item = recipe + 1 gift copy; further copies need materials)

| # | ID | Item | Type / size (S/M/L) | Acorns | Copy materials |
|---|---|---|---|---|---|
| 1 | `deco.event.pumpkin_01` | Pumpkin | Decor S | 10 | 2 fiber |
| 2 | `deco.event.haybale_01` | Hay bale (can be sat on) | Decor S | 10 | 3 fiber |
| 3 | `deco.event.leafpile_01` | Leaf pile (leaves fly when tapped) | Decor S | 15 | 2 fiber |
| 4 | `deco.event.applebasket_01` | Apple basket | Decor S | 15 | 1 plank + 1 fiber |
| 5 | `deco.event.mushroomstool_01` | Mushroom stool | Decor S | 20 | 2 plank |
| 6 | `deco.event.scarecrow_01` | Scarecrow (Animate: sway) | Decor M | 25 | 2 plank + 1 fabric |
| 7 | `deco.event.lanternpumpkin_01` | Lantern pumpkin (gives light at night) | Decor S | 25 | 2 fiber + 1 metal |
| 8 | `char.hat.woolcap_01` | Wool beanie | Hat | 25 | - |
| 9 | `deco.event.autumntree_01` | Autumn tree | Decor M | 30 | 3 wood |
| 10 | `char.top.knitsweater_01` | Knit sweater | Top | 30 | - |
| 11 | `deco.event.harvestcart_01` | Harvest cart | Decor L | 40 | 4 plank + 1 metal |
| 12 | `paint.ground.dryleaves_01` | Dry leaves ground | Ground paint | 55 | - |

Total 300 acorns. Purchases can be undone (the command is reversed; acorns refunded). Event decor gives CP under the normal CP rules (it is free content). Prices are kept to one or two digits; acorn amounts are shown as 1-5 dots, and anything more as a filling jar (K18).

**UI**
- An event adds no new button to the HUD. Entry points: the stall on the island (tap -> shop and chain card), the quest bubble (ring in the event color), the event page in the Notebook, the World tab (AS 8+).
- The acorn counter is visible only while the event is ACTIVE, and only on the stall screen and under the quest bubble.
- There is **no** countdown and no "x days left" text. The calendar picture in the World tab shows which season it is; when the event ends, a single calm summary card appears.
- The player can remove the event from the bubble and the look with "Gizle" ("Hide"); progress pauses, nothing is lost.

**End and after**
- Remaining acorns are converted to Coins (§3.3).
- The 12 items and the page stay in the Memento Shop; the page reward can also be claimed later.
- The following year: the same 12 items are in the shop again (owned ones are marked) + the new year's additional items and a new page (`col.event.harvest_02`). The first year's page is frozen (docs/26 §3.8).

### 3.6 Festival Pass hook (1.1-1.2)

If the pack carries a `ticket` field, the event has a second reward track (cosmetic only). Track progress is measured by the total tokens earned (not spent). The pass does not expire: it can be activated from the Notebook archive even after the event has become MEMENTO; in that case track points come from weekly theme and memento chain rewards (docs/25 §3.12). 1.0 has no pass; the schema field is ready.

### 3.7 Weekly creative theme (1.0, offline)

- Location: World tab (AS 8) -> "Bu haftanın teması" ("This week's theme") card. A large theme picture + 3 sample silhouettes (for inspiration; not models to copy).
- Selection: `haftaİndeksi = floor(local days elapsed since 1970-01-05 / 7) mod 52` (weeks start on Monday). Everyone sees the same theme in the same week (the same calendar as the challenge in the online era).
- Flow: the player makes whatever they like (a creation, an area layout, an outfit...) -> takes it in photo mode -> marks it with the "Bu haftanın temasına ekle" ("Add to this week's theme") button. **There is no validation**: the game does not decide whether the photo fits the theme.
- Reward (once per theme): theme sticker (sticks into the Theme Album) + `r5(30 * g(AS))` Coins + 25 CP from the `cp.photo` channel (within the quota of 3 per AS; if the quota is full, no CP is given, the other rewards are).
- **Theme Album:** the themes of every week so far stay in the album and can **always** be done (with the same reward). Future weeks' themes are not visible. There is no missed week, no streak, no "you're late".
- The photo is added to the album (from 1.1, to the Island Diary) with the theme tag; there is no submission, no required sharing and no comparison.
- Online (B5, ADR 0010): the same list of 52 themes is the topic of the **weekly showcase** (§3.7.1); the local flow (reward, album) keeps working as is, and submitting to the showcase does not change the reward.

#### 3.7.1 Weekly showcase (online, `online.challenge` flag)

ADR 0010 item 5: **there is no competition**. There are no scores, rankings, vote counts, "most" or "winner"; the only reaction is a preset sticker (docs/29 §3.10) and it is never shown as a number anywhere (the owner only receives the sticker TYPES received). Same for every age.

| Topic | Rule |
|---|---|
| Location | World > Theme tab > "Haftalık vitrin" ("Weekly showcase") (if the online layer is installed; otherwise a "Yakında" ("Coming soon") placeholder) |
| Submission | For that week's theme: your own **published** Blueprint (`showcaseSubmit`) or an in-game **photo** ("send to showcase" in photo review; not the camera, a raw capture, ≤ 640 px JPEG, no metadata). At most 3 per week, 3 per day (rate limit) |
| Week | Server time, UTC Monday (`weekOfMs`; same epoch/`mod 52` as the offline theme). The server does not know theme keys: the client resolves them with `weeklyThemeOfWeek(week)` |
| Approval | Blueprint: the Blueprint must already be approved; the friends audience is published immediately, `public` goes through human review. Photo: **always human review** (no automatic image classifier); visible only to the owner until a decision is made |
| Audience | Friends (approved); in the adult band, `public` (verified adults only, human-approved, opt-in); under-13 and 13-17 cannot see `public`, they only see their approved friends' content and curated "child-appropriate" content |
| Under 13 | Within the scope of verified parental permission (`publishPlans`) + parent gate (`share`); no photo/Blueprint name (emblem only) |
| Archive | When the week changes the old showcase goes to the **archive** (readable; no new reactions). Archive + TTL: end of week + 52 weeks (+ 7 days margin), then deleted (docs/33 §3.11) |
| Withdraw | The owner removes it instantly; if the Blueprint is withdrawn, the linked item is removed too; if the Blueprint is hidden due to a report, the item shows "under review" to the owner and is invisible to others |
| Server-authoritative | consent (`publishPlans`), account age (7 days), rate/weekly limit, audience, schema/EXIF/size, blocks, archive. The client only requests |


**Embedded theme list (52)**

| # | Theme | # | Theme | # | Theme | # | Theme |
|---|---|---|---|---|---|---|---|
| 1 | Minik bir kafe (A tiny cafe) | 14 | Oyun parkı (Playground) | 27 | Balıkçı kulübesi (Fisherman's hut) | 40 | Kar olmayan kış (A winter without snow) |
| 2 | En yüksek kule (The tallest tower) | 15 | Çiçek bahçesi (Flower garden) | 28 | Tren istasyonu (Train station) | 41 | Işıklar sokağı (Street of lights) |
| 3 | Bir köprü (A bridge) | 16 | Korsan koyu (Pirate cove) | 29 | Yel değirmeni (Windmill) | 42 | Hayvan oteli (Animal hotel) |
| 4 | Ağaç ev (Tree house) | 17 | Uzay üssü (Space base) | 30 | Kitap köşesi (Book corner) | 43 | Su parkı (Water park) |
| 5 | Deniz feneri (Lighthouse) | 18 | Pazar yeri (Marketplace) | 31 | Müzik sahnesi (Music stage) | 44 | Şato kapısı (Castle gate) |
| 6 | Piknik alanı (Picnic area) | 19 | Gizli bahçe (Secret garden) | 32 | Spor günü (Sports day) | 45 | Dondurma arabası (Ice cream cart) |
| 7 | Hayvan köşesi (Animal corner) | 20 | Kamp ateşi (Campfire) | 33 | Bilim fuarı (Science fair) | 46 | Sessiz köşe (Quiet corner) |
| 8 | Renkli sokak (Colorful street) | 21 | Robot arkadaş (Robot friend) | 34 | Masal evi (Fairy-tale house) | 47 | Dev bir şey (Something giant) |
| 9 | Liman (Harbor) | 22 | Çay bahçesi (Tea garden) | 35 | Balon şenliği (Balloon festival) | 48 | Minicik bir şey (Something tiny) |
| 10 | Bir heykel (A statue) | 23 | Tek renkli dünya (One-color world) | 36 | Taş bahçesi (Stone garden) | 49 | Dönen bir şey (Something that spins) |
| 11 | Sahil partisi (Beach party) | 24 | Gelecekten bir ev (A house from the future) | 37 | Çiftlik (Farm) | 50 | Kendi bayrağın (Your own flag) |
| 12 | Gece bahçesi (Night garden) | 25 | Eski bir köy (An old village) | 38 | Şeker adası (Candy island) | 51 | Arkadaşına hediye (A gift for a friend) |
| 13 | Kapı ve pencere (Door and window) | 26 | Bulutların üstünde (Above the clouds) | 39 | Deniz altı (Under the sea) | 52 | Adanın kalbi (The heart of the island) |

Each theme is presented with an illustrated card; text is secondary. Themes use the same format as Inspiration cards (docs/14) and the same sticker mechanic.

### 3.8 Memento Shop

Purpose: to remove the "I missed it" feeling once an event ends (plan §13-25).

| Rule | Value |
|---|---|
| Unlock | When the first event instance moves to the MEMENTO state |
| Location | The "memento" stall on the island (the decor the event stall turns into) and World tab -> Mementos; for a player without the stall, from the silhouettes on the event page in the Notebook |
| Content | The unbought shop items of all past event instances. **All are always listed**; there is no rotating shelf, limited stock or daily item |
| Price | Coins: `jetonFiyatı * r5(8 * g(AS))` (token price; 1.6 times the conversion rate). Example, AS 12: Pumpkin 10 acorns -> 10 x 60 = 600 Coins |
| Pearls | The Memento Shop does not ask for Pearls and does not ask for real money |
| Memento chain | Unfinished event quests stay in the Notebook; rewards per §3.3 rule 4 |
| Page | The event collection page can be completed with Memento Shop purchases; its reward is the same |
| Player who never took part | A player who starts after the event window also sees the past event in the Memento Shop (if the pack is in the app) and can get everything; the chain is open to them too as a "memento chain" |
| Following year | When the same event returns, old items can be bought again with tokens; the Memento Shop price does not change |

Economy note: the Memento Shop is a Coin sink (docs/24 §3.11); scaling the price with `g(AS)` keeps a late player from draining an old event in a few minutes, but leaves no player out.

## 4. Data

Schemas in docs/47 (`Event`, `EventState`, `EventCalendar`). Pack example in §3.2.

Calendar:

```json
{
  "ver": 1,
  "rules": { "maxSeason": 1, "maxFestival": 1, "minWindowDays": 14 },
  "slots": [
    { "event": "event.season.harvest", "start": "09-20", "end": "10-31" },
    { "event": "event.season.winter", "start": "12-10", "end": "01-20" }
  ],
  "weeklyThemes": { "epochMonday": "1970-01-05", "list": ["theme.weekly.cafe_01", "theme.weekly.tower_01"] }
}
```

Player state:

```json
{
  "events": {
    "event.season.harvest@2027": {
      "state": "active",
      "tokens": 42,
      "tokensEarnedTotal": 97,
      "nodes": [{ "uid": "n1", "charges": 2 }, { "uid": "n2", "charges": 0 }, { "uid": "n3", "charges": 3 }],
      "acc": 6,
      "shopOwned": ["deco.event.pumpkin_01", "char.hat.woolcap_01"],
      "hidden": false,
      "converted": false
    }
  },
  "memoryShop": { "owned": [] },
  "weeklyThemes": { "done": ["theme.weekly.cafe_01"], "firstSeenWeek": 3004 },
  "settings": { "seasonLook": "auto" }
}
```

Commands: `StartEventCommand{instance}`, `EndEventCommand{instance}`, `BuyEventItemCommand{instance, asset}`, `BuyMemoryItemCommand{asset}`, `MarkWeeklyThemeCommand{themeId, photoId}`. Service: `RemoteContentService.listEventPackages()` (1.0: local implementation, embedded manifest; 1.5: CDN). The date is read from the injected clock service (plan §7.2); the core system never reads the clock directly.

## 5. Failure cases

| Case | Cause | Prevention | Detection | Recovery |
|---|---|---|---|---|
| No pack for a calendar slot | Pack not embedded in that release | An empty slot is a valid state | Load | The slot is skipped; no error shown |
| Pack corrupt / hash mismatch | File corruption | Manifest hash check | Load | The event does not open; diagnostic log; the game continues normally |
| Missing asset in a pack | Content error | Content validator | Build | At runtime the item is hidden, placeholder; the page does not count that entry |
| Clock set back | User | Instance key latch; `converted` flag | Date < last seen date | The state does not revert; conversion is not repeated |
| Clock set forward, event ended early | User | - | - | Tokens are converted; items are in the Memento Shop; nothing lost |
| Window closed while the game was open | Midnight | Check only at launch/foreground | - | The event stays open for the session |
| App closed during token conversion | Lifecycle | Single atomic command | Command log | On launch the command is either fully applied or not at all; it is retried |
| Stall does not fit on the island | Full island | Stall is 2x2; even when "stored", the shop opens from the Notebook | - | There is always a path that does not need the stall |
| No empty cell for a token node | Full island | Nodes have a footprint of 1; if none is found, a ready copy goes to the inventory | Start | The player places it wherever they like |
| Event for a player with AS < `minAs` | New player | `minAs` | - | Starts on reaching the AS if the window is still open; otherwise the Memento Shop |
| Seasonal look hurt performance | Min-spec device | Particle budget; quality profile | Frame time monitoring | The look is scaled down in steps (particles first, then fog) |
| Two seasons at the same time | Calendar error | Validator | Build | Cannot ship |
| Weekly theme index repeated at year boundary | Week 53 | Epoch-based continuous index | Unit test | - |
| Next year's pack updated, old instance in save | Version | Instance key includes the year; pages are frozen | Migration test | The old instance is kept as MEMENTO |
| Offline-era event rewards in 1.5 | Moving to the server | `integrity` plausibility: Pearls <= what the event can give | Server check | Clamp to the limit |

## 6. Tests and acceptance criteria

1. Lifecycle: with an injected clock, NONE -> ACTIVE -> ENDED -> MEMENTO -> next year; every transition is idempotent; in a property test that moves the clock forward/back at random, token conversion happens at most once and no owned item is lost.
2. QA bot: the Harvest Festival chain is completed end to end with an AS 5 player (the path without a Cafe) and an AS 12 player; all 12 shop items are bought; the page is completed.
3. Simulator event run (docs/24 A14): the `gundelik` (casual) profile can buy the whole shop in the 42-day window; the `aktif` (active) profile does not finish within the first 10 days (single-session drain check: the marathon bot gets <= 60% of the shop on day one).
4. End: when outside the window, remaining tokens are converted to Coins; placed objects stay in place; `tempDecor` is removed; an unfinished chain can be completed in the Notebook.
5. Memento Shop: with a save that never saw the event, the 12 items are listed and can be bought with Coins; the page reward can be claimed.
6. Weekly theme: the index formula is continuous across year boundaries; same week, same theme; past themes can be done in the album; future themes are not visible; marking requires no validation.
7. No countdown: the event UI has no component showing remaining days/hours (lint + Playwright text scan).
8. Airplane mode: the event works in all its flows; network request count 0.
9. Performance: with the seasonal look on, 30 fps on the min-spec device and the particle budget holds (synthetic island with 1,000 objects).
10. Text-free build: in testing with ages 4-6, a child can tap the stall, buy an item and place it.
11. Content validator: the §3.2 rules; calendar overlap; pack schema.
12. Contract test: `RemoteContentService` delivers the same pack with a fake CDN implementation (1.5 preparation, plan §7.10).

## 7. Dependencies

docs/24 (token conversion, `g(AS)`, EP pool, simulator), docs/27 (condition language, quest bubble), docs/26 (event page, frozen page), docs/25 (Festival Pass), docs/20 (requests; special guest in 1.1), docs/22 (delivered food), docs/31 (photo mode, Island Diary), docs/14 (shared format with Inspiration cards), docs/35 and 37 (seasonal look, particle budget), docs/41 (offline), docs/46 (`RemoteContentService`, clock service), docs/47 (schemas), docs/48 (packaging), docs/29 and 32 (1.6 challenge with submissions).

## 8. New constants (proposed)

Economy-related ones are to be validated with the simulator.

| Constant | Value |
|---|---|
| Template windows | season 5-6 weeks; festival 2 weeks; at least 14 days |
| Concurrency | at most 1 season + 1 festival |
| Event `minAs` | >= 5 |
| Yearly calendar slots and dates | §3.4 |
| Harvest Festival window | September 20 - October 31 |
| Chain | 8 steps; 160 acorns + 15 Pearls |
| Shop | 12 items; 300 acorns |
| Token nodes | 3 nodes, 3 charges, yield 1, 10 EP/charge |
| Guest request tokens | 3 |
| Event page reward | 60 CP + 5 Pearls + Oak Leaf Crown |
| Token -> Coins | `r5(5 * g(AS))` |
| Memento Shop price | `r5(8 * g(AS))` Coins per token |
| Seasonal particle budget | 40 / 80 / 120 |
| Weekly theme | 52 themes; reward `r5(30 * g(AS))` Coins + sticker + `cp.photo` |
| Week index epoch | 1970-01-05 (Monday) |

Conflicts and gaps with the plan (G0 status): (1) Closed in G0: the Square is a 1.0 building (AS 17, docs/10). Since the event can start at AS 5, it is set up with a **stall** object that does not depend on the building; once the Square is built, the stall can be attached to it. (2) The plan says "missed items come back the following year and in the Memento Shop" but does not say what currency the Memento Shop uses; Coins were chosen here to avoid adding a new currency. (3) The plan leaves the weekly theme reward as "local"; here it is tied to the `cp.photo` channel and the AS quota. (4) Which season the 1.0 event will be depends on the release date; the Harvest Festival is an assumption. (5) The plan's §9 edge case "event ending in airplane mode" is solved here by the local date check; the accepted behavior for "time zone/device date consistency" (§13-49) is written in §3.3.
