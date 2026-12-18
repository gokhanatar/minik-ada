# 25 — Revenue Model
> Scope: 1.0 = non-consumable products only, StoreKit 2 + Google Play Billing, serverless; 10 products + the Pearls cosmetic catalog (Pearls are earned only). 1.1-1.2 = Festival Pass (non-consumable, non-expiring), animal and island theme packs. Online (1.5) = Pearls sales (consumable, server-verified). 1.6 = Island Club (subscription). 2.0 = Blueprint marketplace (Coins (Sikke) only; no real money).

## 1. Purpose and principles

An ad-free, child-safe and honest revenue model: the player always sees what they are buying and how many lira they pay; what they buy is permanent; if they do not buy, they lose nothing.

Principles:

1. **Variety is sold, capability is not.** All core buildings, all editor tools, all parcels, every basic part family and the full color palette are free (K20). Money buys only additional cosmetic variety.
2. **Money does not buy progress.** No product grants Coins, materials, Inspiration, Liveliness Points (CP), Island Level (AS), storage or charges. Paid content grants no CP (docs/24 §3.14). Since there are no timers, there can be no booster product (K15).
3. **Real-money price, full content list.** Every product page shows the local price from the store and a picture of every item it contains. No surprise boxes.
4. **Permanent and restorable.** Everything sold in 1.0 is a non-consumable product; the store's "restore purchases" flow is enough (K11).
5. **A child cannot reach the store on their own.** The HUD has no store button, prices or offer bubbles; the store is behind the parent gate (K14).
6. **No FOMO.** No countdowns, "last chance", time-limited discounts or missed offers. Event items come back in the Memento Shop (docs/28).

## 2. Decisions

| Decision | Outcome |
|---|---|
| K5 | Free download, no ads; directly priced permanent packs + a Festival Pass that never expires + an optional Island Club. No loot boxes, FOMO or pay-for-power. |
| K11 | 1.0: entitlements on the device, receipts from the store; no server verification. 1.5+: Pearls and entitlements are server-authoritative. |
| K12 | iOS StoreKit 2, Android Google Play Billing; a thin native Capacitor plugin; a single `Iap` interface; no third-party SDK. |
| K14 | Compliance with Apple Kids Category and Google Families rules: purchases and external links are behind the parent gate. |
| K15 | No time/boost products. |
| K20 | Creativity is never locked behind money. |
| Plan §3.9 | No consumables and no subscriptions in 1.0; piracy risk is accepted. |

## 3. Rules and flows

### 3.1 Free / paid boundary

| Area | Free (always) | Paid (optional) |
|---|---|---|
| Buildings | All 24 core buildings, all levels and specializations | Building exterior skin sets (cosmetic only) |
| Editor | All three tiers, all tools, shape handles, Animate, Drawing Board, Free Workshop, 200 Blueprint slots | None. Tools are never sold |
| Parts | All basic and architectural families (free, unlimited); special families unlocked by playing | Additional ornamental part families (e.g. arch and dome ornaments); variety of form, not function |
| Color/pattern | Full palette, all parametric patterns | None |
| Island | All parcels, terrain tools, 2 island themes | Additional island themes (1.1+) |
| Decor | 180 catalog decor items; the free set of every seasonal event | Theme decor packs (12 objects each) |
| Character | All slots, 120 parts, all colors, your own print | Outfit sets (6 parts) |
| Animals | 3 animals, via the friendship path | Additional animals (1.1+), directly priced, with what you get made clear |
| Collection | All rewarded pages | Pack pages (no reward, stamp only) |
| Sharing | Photo mode, all aspect ratios, cards, Blueprint code | Additional photo frames (inside packs) |
| Event | Quest chain, the entire token shop | Festival Pass (1.1+): an additional cosmetic reward track |

Ratio rule: **at least 50%** of the content added in every release and every season **is free** (by object count). In 1.0, paid content is produced **in addition to** the MVP content targets in plan §8 (about 42 decor items, 23 character parts, 8 special parts, 2 skin sets); the free targets are not cut.

### 3.2 Product types

| Type | Store type | Release | Ownership | Restore |
|---|---|---|---|---|
| Permanent pack (decor, outfit, skin, parts) | Non-consumable | 1.0 | Binary (owned/not owned) | Store |
| Founder's Pack | Non-consumable | 1.0 | Binary | Store |
| Festival Pass | Non-consumable (a separate product per event) | 1.1-1.2 | Binary; never expires | Store |
| Animal, island theme | Non-consumable | 1.1-1.2 | Binary | Store |
| Pearls pack | Consumable | 1.5 | Balance (server) | Server |
| Island Club | Auto-renewable subscription | 1.6 | Time-limited entitlement (server) | Store + server |

### 3.3 1.0 product catalog

The product ID is the same in both stores and is the `id` of the `Purchase` record in content. The price tier is the proposed TRY shelf price; the screen **always shows the localized price from the store** (`displayPrice`); no price is hard-coded.

| # | ID | Name | Contents (all listed with pictures on the product page) | Tier | TRY |
|---|---|---|---|---|---|
| 1 | `iap.pack.founder_01` | Kurucu Paketi ("Founder's Pack") | 6 exclusive decor items (founder's monument, twin lantern, flowered arch, bench, signpost, compass stone) + 1 outfit set (5 parts) + 1 skin for the House + founder emblem frame + 2 photo frames | K6 | 149.99 |
| 2 | `iap.deco.garden_party_01` | Bahçe Şenliği ("Garden Party") | 12 decor items: bunting, long table, chairs, lemonade stand, flower crates, paper lanterns | K4 | 79.99 |
| 3 | `iap.deco.seaside_01` | Sahil Kasabası ("Seaside Town") | 12 decor items: deck chair, umbrella, boat, fishing-net post, lighthouse lamp, mooring bollard, swim ring | K4 | 79.99 |
| 4 | `iap.deco.evening_lights_01` | Işıklı Akşam ("Evening Lights") | 12 decor items (light-emitting): string lights, lamp posts, candle jars, illuminated arch | K4 | 79.99 |
| 5 | `iap.outfit.explorer_01` | Kaşif Seti ("Explorer Set") | 6 character parts: hat, jacket, trousers, boots, backpack, binoculars necklace | K2 | 49.99 |
| 6 | `iap.outfit.gardener_01` | Bahçıvan Seti ("Gardener Set") | 6 parts: straw hat, apron, overalls, rubber boots, glove bracelet, watering bag | K2 | 49.99 |
| 7 | `iap.outfit.starry_01` | Yıldızlı Gece Seti ("Starry Night Set") | 6 parts: cape, star crown, pajama top/bottom, slippers, moon necklace | K2 | 49.99 |
| 8 | `iap.skin.pastel_town_01` | Pastel Kasaba Kaplaması ("Pastel Town Skin") | Exterior skin for 8 buildings (House, Workshop, Storehouse, Cafe, Library, Laboratory, Market, Square) | K3 | 59.99 |
| 9 | `iap.skin.wood_cabin_01` | Ahşap Kulübe Kaplaması ("Wooden Cabin Skin") | Exterior skin for the same 8 buildings | K3 | 59.99 |
| 10 | `iap.parts.arches_01` | Kemerler ve Kubbeler ("Arches and Domes") | 8 special ornamental parts (Creation Editor): pointed arch, onion dome, balustrade, ornate column capital and similar | K3 | 59.99 |

Rules:
1. **No overlap:** no object appears in two products; 1.0 has no "all-in-one" bundle (this eliminates, in a serverless setup, the problem of "paying again for a part you already own").
2. **The Founder's Pack is "one-time", not time-limited:** it is bought once, never leaves the store and has no countdown.
3. In decor and parts packs, **2 gift copies** of each object go into the inventory at the moment of purchase; further copies require the same materials as their free equivalents (docs/24 §3.14).
4. Paid special parts **can be tried** in the Free Workshop without buying (the "Try" preview on the store page, a read-only scene); they cannot be saved to a Blueprint.
5. If someone else's Blueprint contains paid parts, the import is not rejected: the missing parts are listed and a neutral placeholder replaces each one; there is **no** button leading to the store (no sales pressure in the child flow; the parent can enter the store from the profile menu).
6. The number of products is capped at 10 in 1.0; the storefront fits on one screen.

### 3.4 Price tiers (TRY, proposed)

| Tier | TRY | Use |
|---|---|---|
| K1 | 29.99 | Small add-on (1.1+: a single photo frame set) |
| K2 | 49.99 | Outfit set |
| K3 | 59.99 | Building skin, parts pack |
| K4 | 79.99 | Theme decor pack; animal (1.1+) |
| K5 | 99.99 | Island theme, Festival Pass (1.1+) |
| K6 | 149.99 | Founder's Pack |
| K7 | 199.99 | (reserved; not used in 1.0) |

The tiers are verified before launch against the App Store and Play price tables, including VAT and store commission (small business program, plan §13-80). Other countries: the store's automatic regional equivalent; manual adjustment only with soft-launch data. **Discount rule:** struck-through prices, "x% off" badges and fake anchor prices are banned (plan §13-75). If a price changes, only the new price is shown.

### 3.5 Store access and the parent gate

**Access path (the only path):** Island HUD -> profile button -> profile menu -> "Ebeveyn alanı" ("Parent area") -> parent gate -> Store. The HUD, the Build catalog, quest bubbles and the Notebook contain no button, badge, glow or locked "paid" object silhouette leading to the store. The Build catalog shows paid objects only after they are purchased.

**Parent gate flow**

```
CLOSED
  -> (tap Parent area) QUESTION
QUESTION: a randomly generated multiplication written out in words (single definition: docs/42 §3.3)
      e.g. "On üç çarpı yedi kaç eder?" ("What is thirteen times seven?")
      - numbers in words, answer entered on the on-screen number pad (no preset options)
      - a new question every time it opens
  -> correct: OPEN
  -> wrong: QUESTION (new question); 3 wrong in a row: 30 s safety delay, then CLOSED (back to the island)
OPEN: store, purchase, restore, consent to external sharing, export/import, the protected section of settings
  -> leaving the store/parent area, the app going to the background, or 1 completed purchase: CLOSED
```

Rules:
1. The gate is deliberately **text-based** (plan §5.4); this is how it stops a child who cannot read. This screen is exempt from the text-free build test.
2. The gate is asked again on every store entry and **before every purchase** (one opening = at most one purchase).
3. There is no in-game wait or countdown; after 3 wrong answers the gate closes for 30 s and the player returns to the island (a safety delay, not a game timer; no counter appears in the child HUD; docs/42 §3.3).
4. The gate answer is never stored anywhere; the attempt count is only a local diagnostic counter.
5. The gate does **not replace** the operating system's own purchase confirmation (Face ID, password, Ask to Buy); it is added in front of it.
6. The gate is always mandatory: Kid Mode is not a separate mode but the default state, and the purchase gate is not among the settings that can be relaxed (1.0 does not ask for age; everyone is protected as if they were a child, K14).

### 3.6 Pearls cosmetic catalog (1.0: with earned Pearls only)

The catalog opens from the "Ödüller" ("Rewards") page of the Notebook (not the store; it involves no real money, so no parent gate is needed). Total 240 Pearls; 1.0 supply is 279 (docs/24 §3.7).

| # | ID | Product | Pearls |
|---|---|---|---|
| 1 | `cos.effect.sparkle_steps_01` | Sparkly footprints effect | 35 |
| 2 | `cos.effect.leaf_trail_01` | Leaf trail effect | 30 |
| 3 | `cos.emote.cartwheel_01` | Cartwheel move (emote) | 25 |
| 4 | `cos.emote.bow_01` | Curtsy (emote) | 25 |
| 5 | `cos.pose.star_01` | Star pose (photo) | 20 |
| 6 | `cos.pose.thinker_01` | Thinker pose (photo) | 20 |
| 7 | `cos.frame.photo_gold_01` | Gold photo frame | 20 |
| 8 | `cos.frame.emblem_shell_01` | Seashell emblem frame | 15 |
| 9 | `cos.pet.bowtie_01` | Animal bow tie | 15 |
| 10 | `cos.pet.flowercrown_01` | Animal flower crown | 15 |
| 11 | `cos.idle.stretch_01` | Stretching idle animation | 10 |
| 12 | `cos.walk.skip_01` | Skipping walk | 10 |

Spending flow: tap the product -> preview (live on the character) -> "Al" ("Get") -> Pearls are deducted -> an "Geri al" ("Undo") button on screen for 3 minutes (if tapped, the Pearls are refunded and the product is taken back). Pearls cannot be converted into anything.

### 3.7 Purchase flow (technical)

Single interface: `Iap{ loadProducts(ids), purchase(id), restore(), currentEntitlements(), onUpdate(cb) }`. A fake implementation in the web/development environment (plan §7.5).

| Step | iOS (StoreKit 2) | Android (Play Billing) |
|---|---|---|
| Load products | `Product.products(for:)` | `queryProductDetailsAsync` |
| Purchase | `product.purchase()` | `launchBillingFlow` |
| Result | `.success(verified)` / `.pending` / `.userCancelled` | `PurchasesUpdatedListener`: `OK` / `PENDING` / `USER_CANCELED` / error |
| Verification | `VerificationResult` (signed transaction, on device) | No signature check (serverless); `purchaseState == PURCHASED` |
| After delivery | `transaction.finish()` | `acknowledgePurchase` (mandatory within 3 days; otherwise automatic refund) |
| Read entitlements | `Transaction.currentEntitlements` | `queryPurchasesAsync(INAPP)` |
| Background updates | `Transaction.updates` listener (started at app launch) | `queryPurchasesAsync` at launch and on return to foreground |
| Refund/revocation | Transaction with `revocationDate` set | The product drops out of the `queryPurchases` result |
| Pending | Ask to Buy -> `.pending` | `PENDING` (cash/parental approval) |

**Server verification (only with `VITE_ONLINE`, 1.5):** after local delivery, the `proof` is submitted from memory to `purchaseVerify`; the verdict is `confirmed` (the transaction is finished) / `retry` (the local entitlement is kept, the transaction is not finished and is resubmitted later) / `denied` (the entitlement is not granted or is revoked). Details and wire format: docs/42 §3.5.4. The default (offline) build has no such step.

**State machine (per product)**

```
NONE -> (Purchase) GATE -> LOADING_PRODUCT -> STORE_SHEET
STORE_SHEET -> cancel: NONE
            -> pending: PENDING ("waiting for parental approval" card; the game continues normally)
            -> success: VERIFIED -> DELIVER (write entitlement, grant gift copies) -> ACK (finish/acknowledge) -> OWNED
            -> error: ERROR (calm message, note that no money was charged, retry)
PENDING -> (approval arrives at launch/in the listener) VERIFIED ...
        -> (declined/expired) NONE
OWNED -> (refund/revocation detected) REVOKED
```

Rules:
1. **Idempotent delivery:** delivery means adding the product ID to the `entitlements` set; gift copies are granted once, guarded by the `grantedGifts[productId] = true` flag. A second delivery changes nothing (double taps, delayed responses and relaunches are safe).
2. **Acknowledgement order:** first local delivery and save (atomic write), then `finish`/`acknowledge`. If acknowledgement fails, it is retried on every launch; on Android it is completed before the 3-day window ends.
3. **Launch reconciliation:** on every launch and on return to the foreground, entitlements are read from the store; anything missing locally is delivered, and anything no longer in the store (refunded) is revoked. If the store is unreachable, the local cache stays valid.
4. **The entitlement cache never expires:** an offline player can always use the content they bought. Revocation relies only on a **positive** refund/revocation signal from the store; "unreachable" is never a reason to revoke.
5. **Restore button:** in the parent area, always visible; after `restore()`, the result list is shown with pictures.
6. **No network:** the store page shows a "connection required" card; the rest of the game is unaffected.

### 3.8 Refunds, Family Sharing, multiple devices

| Topic | Rule |
|---|---|
| Refund / chargeback | The entitlement is removed. **Placed objects and worn parts stay where they are** (with a "legacy" tag); no new copies can be made, and an outfit that is taken off cannot be worn again. Gift copies are not taken from the inventory. The player's island is never broken. |
| Family Sharing (iOS only) | Enabled on all non-consumable products. A shared entitlement arrives in `currentEntitlements`; the same rules apply. Not available on Android (Google Play does not add in-app products to the family library). |
| Multiple devices | Same store account -> same entitlements via restore. Island saves are a separate topic (docs/39, 41). |
| iOS <-> Android | Entitlements do not move between stores (1.0). On `.minik` import, paid objects are kept as "legacy"; new copies require ownership in that store. Solved by account linking in 1.5. |
| Piracy | Accepted (single-player, no leaderboards). No countermeasures; only in 1.5 does the server rebuild entitlements from receipts. |

### 3.9 Monthly spending limit and parent information

1. A "Monthly spending limit" setting in the parent area: Off / 100 / 250 / 500 TL / custom. Default: **250 TL** (shown to the parent on the first store entry, with a prompt to change it).
2. Local ledger: per calendar month, the sum of the store prices of purchases made from this app. If a purchase would exceed the limit, the "Purchase" button is disabled and the way to change the limit is shown (again behind the gate).
3. Parent area summary: purchases (date, product, price), this month's total, restore, a "turn off purchases completely" switch (when on, the store becomes view-only).
4. Post-purchase screen: what was bought, with pictures, "where to find it" (Build catalog/wardrobe shelf), and a note that the receipt goes to the store account. The celebration aimed at the child is modest; there is no "buy more" suggestion.

### 3.10 Dark pattern ban list

None of the following may appear in the game; they are items on the QA checklist (docs/64).

| # | Banned |
|---|---|
| 1 | Loot boxes, surprise boxes, wheels, scratch cards, any product whose contents are not known before purchase |
| 2 | Countdown offers, "last x hours", "almost gone" counters, fake stock limits |
| 3 | Struck-through prices, fake discount percentages, anchor prices |
| 4 | Intermediate currencies that hide the real-money price (in 1.0 no real-money product is priced in Pearls) |
| 5 | Selling time skips, boosts, energy, lives or waits (there are no timers) |
| 6 | Selling Coins, materials, Inspiration, CP, AS, storage capacity, tools or editor capabilities |
| 7 | A store button in the HUD, glowing offer bubbles, an offer window that pops up at launch |
| 8 | Sales language aimed at the child: the character/animal being sad, "your friend has it" comparisons, NPCs asking for products |
| 9 | Showing unpurchased paid objects as locked in the catalog and sending the player to the store on tap |
| 10 | One-tap purchase; purchase without the parent gate; disabling the gate with "don't ask again" |
| 11 | Login streaks, streak-break penalties, "lost if you don't log in today" rewards |
| 12 | Sales or re-engagement via notifications (1.0 has no notifications at all) |
| 13 | Fear of loss: expiring passes, disappearing event items, earnings deleted on cancellation |
| 14 | Windows that are hard to close, small/hidden close buttons, copy that shames the "no" button |
| 15 | Putting up a progress wall and selling the way past it (checked by economy simulator A3 and A9) |
| 16 | Separate visual status rankings for payers, spending badges |
| 17 | Personalized pricing or behavior-based offers (no data is collected in 1.0) |
| 18 | Hidden renewal, hard cancellation, surprise charges at the end of a trial for subscriptions (for 1.6) |

### 3.11 Revenue model comparison

| Model | Pros | Cons | 4+ / child fit | In this game |
|---|---|---|---|---|
| Ads | No payment required | Data collection, uncontrolled content, interrupts flow | Incompatible | **None** (brief and K5) |
| One-time paid app | Most honest, simplest | Low reach; cannot fund ongoing content; no trial | Compatible | No; free + Founder's Pack instead |
| Directly priced permanent packs | Transparent, permanent, serverless, restorable | Revenue tied to content production speed | Compatible (with the gate) | **1.0 main model** |
| One-time "Founder" pack | Good value, early-supporter feeling | One time only | Compatible | **1.0** |
| Time-limited season pass | High revenue | FOMO, "I missed it" pressure, anxiety in children | Problematic | No |
| Non-expiring Festival Pass | Seasonal revenue without pressure; old passes in the archive | Low conversion because there is no urgency | Compatible | **1.1-1.2** |
| Consumable premium currency (Pearls pack) | Flexible pricing | Price obfuscation, accidental spending, server verification required | Risky | **1.5**, limited role: cosmetics only; no Pearls -> Coins |
| Subscription | Predictable revenue, covers cloud costs | Heavy for casual players; cancellation anxiety | With care | **1.6**, optional Island Club; no gameplay power |
| Loot box / gacha | Highest revenue | Gambling mechanic; regulation and ethics | Unacceptable | **Never** |
| Boosters / energy | Common | Requires timers; impossible under K15 | Incompatible | **Never** |
| Selling power/progress | High revenue | Pay-to-win; breaks K20 | Incompatible | **Never** |

### 3.12 Offline-era additions (1.1-1.2)

**Festival Pass** (`iap.ticket.<event>_nn`, non-consumable, K5):
- Every seasonal event has two reward tracks: the free track (everyone) and the pass track (additional cosmetic rewards only). Progress points come from the same event token earnings (docs/28).
- The pass **never expires**: even after the event window closes, the pass track can be activated from the "Archive", and the player progresses whenever they like, at their own pace (for an archived pass, progress points come from the weekly creative theme and Memento Shop quests).
- Old passes can be bought from the archive indefinitely, at the same price.
- The full list of rewards on the pass track is visible before purchase.

**Animal and island theme packs:** non-consumable, directly priced; a paid animal does not require the friendship path, it arrives directly; there is no mandatory care.

### 3.13 Online-era additions (1.5+)

**Pearls sales (1.5).** Consumable product; purchases are verified in Cloud Functions (App Store Server API / Play Developer API), idempotent delivery (request key), server-authoritative balance (`wallet` module, plan §7.10).

| Product (proposed) | Pearls | TRY |
|---|---|---|
| `iap.inci.small_01` | 80 | 29.99 |
| `iap.inci.medium_01` | 200 | 69.99 |
| `iap.inci.large_01` | 450 | 149.99 |

Safeguards: Pearls are spent only in the cosmetic catalog; there is no Pearls -> Coins/materials/Inspiration conversion; every Pearls-priced product shows its approximate TL equivalent next to it; 3-minute undo on Pearls spending; the monthly spending limit also counts Pearls packs; earning Pearls by playing continues; quantity anchors such as a "big pack bonus" are capped at 15%. The local Pearls balance earned during the offline era is migrated to the server after a plausibility check when the account is linked (ceiling: the total 1.0-1.2 supply).

**Island Club (1.6).** Auto-renewing monthly subscription; tied to the parent account.

| Content | Note |
|---|---|
| Cloud Blueprint slots x3 | The 200 local slots remain for everyone |
| Outfit slots x3 | |
| Monthly Pearls | Proposed: 150 |
| 1 exclusive set per month | Stays even after the membership ends |
| Photo frames | Stay |

Rules: no gameplay power; on cancellation everything earned stays, only the extra slots become read-only (their contents are not deleted, but cannot be edited); cancellation goes to the store's subscription page in one tap; if a free trial is offered, its end date and price are shown clearly before purchase. Decision gate: if 1.0 revenue data is below target, the Club may be brought forward; selling power is never on the table under any condition (plan §14).

### 3.14 Monitoring (without data collection)

In 1.0 no data leaves the device (K12). Revenue monitoring sources: App Store Connect and Play Console sales reports, per-product conversion. In-game purchase funnel events (`iap_store_open`, `iap_gate_pass`, `iap_purchase_start`, `iap_purchase_complete`, `iap_purchase_fail`) are written only to the local ring buffer (plan §7.9). Soft-launch targets and decision thresholds are in docs/64.

## 4. Data

Schemas are in docs/47 (`Purchase`, `PurchaseRecord`, `Wallet.entitlements`; there is no `Player.entitlements`). Sample content record:

```json
{
  "id": "iap.deco.seaside_01",
  "ver": 1,
  "kind": "nonConsumable",
  "storeProductId": "iap.deco.seaside_01",
  "priceTier": "K4",
  "nameKey": "item.iap.deco.seaside_01.name",
  "contents": [
    { "asset": "deco.seaside.lounger_01", "giftCopies": 2 },
    { "asset": "deco.seaside.umbrella_01", "giftCopies": 2 }
  ],
  "familyShareable": true,
  "availableFrom": "1.0.0",
  "neverExpires": true
}
```

Player state:

```json
{
  "entitlements": {
    "owned": ["iap.pack.founder_01"],
    "revoked": [],
    "grantedGifts": { "iap.pack.founder_01": true },
    "lastStoreSyncAt": "2027-07-14T09:12:00Z",
    "pending": []
  },
  "purchaseLedger": [
    { "productId": "iap.pack.founder_01", "at": "2027-07-14T09:11:40Z", "price": 149.99, "currency": "TRY", "store": "ios", "txId": "2000000123456789" }
  ],
  "parental": { "monthlyLimit": 250, "purchasesEnabled": true }
}
```

Content validator rules: every asset in `contents` is tagged `source: "iap"`; no asset appears in two `Purchase` records; a `Purchase` record cannot contain a Coins/materials/Inspiration/CP field (the schema does not define them); `storeProductId == id`; every product's store listing text and screenshot exist in the language pack.

## 5. Failure cases

| Case | Cause | Prevention | Detection | Recovery |
|---|---|---|---|---|
| Purchase succeeded, response delayed/app closed | Network, lifecycle | `Transaction.updates` listener; launch reconciliation | Undelivered transaction at launch | Deliver + acknowledge; "your purchase has arrived" card |
| Double tap / double delivery | User | Button disabled while the transaction runs; idempotent delivery | - | The second call has no effect |
| Pending transaction (Ask to Buy) | Parental approval | "Pending" card; the game flows on | Listener | Delivered when approved; the card disappears when declined |
| Android acknowledge failed | Network | Retry on every launch | `isAcknowledged == false` | If not completed within 3 days, Play refunds; the entitlement is revoked (objects become "legacy") |
| Product list failed to load | Network, store | The last cached product info is shown **without prices** | Timeout | "Connection required" card; purchase button disabled |
| Product missing in the store / ID mismatch | Configuration | Pre-release checklist; ID-matching test in CI | `loadProducts` returns incomplete | The product is hidden from the storefront, diagnostic log |
| Refund detected | User/store | - | Reconciliation | §3.8 rule; calm info card (in the parent area) |
| Entitlement cache corrupted | File corruption | The cache uses the same atomic write as the save | Schema | Reread from the store; if unreachable, the last good backup |
| Monthly limit ledger bypassed by changing the clock | Device clock | - | - | Accepted (the operating system's confirmation is the real protection) |
| Purchase triggered without passing the gate | Code bug | `Iap.purchase` can only be called with a `ParentGateToken` (enforced at the type level) | Unit test, lint | - |
| StoreKit verification `unverified` | Tampered transaction | Unverified transactions are never delivered | `VerificationResult` | Calm error; support code |
| Family Sharing entitlement withdrawn | Leaving the family | - | Reconciliation | Same as the refund rule |

## 6. Tests and acceptance criteria

1. In both stores with sandbox/test accounts: success, cancel, pending (approved and declined), refund, restore, double tap, killing the app during purchase, airplane mode, delayed response, Family Sharing (iOS only) (G10).
2. Headless contract tests with a fake `Iap`: every transition of the state machine; an idempotent-delivery property-based test (random repetition/order yields the same final state).
3. Parent gate: question generation random per the docs/42 §3.3 rule; closes for 30 s after 3 wrong answers; at most one purchase per opening; `purchase` does not compile without a gate token.
4. Access check (Playwright): 0 links to the store on the HUD, Build, Notebook, quest bubble and World screens; no unpurchased paid asset appears in any catalog list.
5. Simulator A9: AS difference between paying and non-paying profiles <= 1%.
6. Content validator: §4 rules; free ratio >= 50%.
7. Dark pattern checklist (§3.10) ticked off item by item by hand on the release candidate; automated part: no countdown component, struck-through price style or `discount` field in the source (lint).
8. Kids Category / Families policy list: no external links, no data collection, purchases behind the gate (docs/64).
9. Island integrity after a refund: placed paid objects stay in place, the save schema is valid.
10. Price display: the price string on screen is always the store's `displayPrice`; no overflow in pseudo-locale language packs.

## 7. Dependencies

docs/24 (Pearls supply, pay-advantage check), docs/13 and 16 (paid assets appearing in the catalog), docs/26 (pack pages), docs/28 (Festival Pass, Memento Shop), docs/39 (save, atomic writes), docs/42 (security, piracy acceptance), docs/44 (parent area accessibility), docs/46 (`Iap` interface, `wallet` module), docs/47 (schemas), docs/64 (release checklist, store forms).

## 8. New constants (proposed)

| Constant | Value | Note |
|---|---|---|
| 1.0 product count | 10 | §3.3 |
| Price tiers K1-K7 | 29.99 / 49.99 / 59.99 / 79.99 / 99.99 / 149.99 / 199.99 TL | Verified against store tables before launch |
| Pack sizes | decor 12, outfit 6, skin 8 buildings, parts 8 | |
| Gift copies | 2 per object | Verified with simulator A9 |
| Paid additional content (1.0) | about 42 decor items, 23 character parts, 8 parts, 2 skin sets | On top of the MVP targets |
| Free ratio | >= 50% | Plan §13-76 |
| Parent gate | docs/42 §3.3 (written multiplication, 30 s after 3 wrong); 1 purchase per opening | single definition in docs/42 |
| Monthly limit default | 250 TL; options 100 / 250 / 500 / custom | |
| Pearls catalog | 12 products, 10-35 Pearls, total 240 | Verified with the simulator |
| Pearls packs (1.5) | 80 / 200 / 450 Pearls; 29.99 / 69.99 / 149.99 TL | |
| Island Club monthly Pearls | 150 | |

Contradictions and gaps relative to the plan (G0 status): (1) Closed at G0: Island Club in 1.6. (2) Closed at G0: the entitlement cache never expires; it is refreshed silently while online. (3) Closed at G0: paid packs are in addition to the 1.0 content target (about +20%). (4) Closed at G0: the 3-minute undo window on Pearls spending and the 30 s wait after 3 wrong answers at the parent gate are safety delays; they do not violate the K15 "0 timers" rule. (5) Since the 1.0 content target is "3 animals, 2 themes", paid animal and theme packs were left to 1.1.
