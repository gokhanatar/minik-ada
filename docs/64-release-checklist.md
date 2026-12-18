# 64 — Release Checklist and Traceability

> Scope: 1.0 (App Store + Google Play release; full list) | 1.1–1.2 (sections repeated with every update) | online (1.5+) (additional list, §3.11) | 2.0 (not applicable).

## 1. Purpose and principles

- This file brings two things together:
  1. **Store release checklist:** every task required to ship 1.0 on the App Store and Google Play, with its owner and evidence.
  2. **Traceability:** which document covers each of sections 1–111 of the brief and the A–O deliverables in section 111.
- The game's store positioning is three sentences, and every form answer derives from it: **no data leaves the device; no ads; purchases, external links and external sharing are behind the parent gate.**
- Every declaration in the forms is verified **by measurement** (network monitoring, permission list, binary scan); it is never filled in on the basis of "it should be so".
- Store policies change. The policy items in this file are based on information as of the time of writing; **every item is re-read from the current policy text before submission** (§3.2 item O-10). In case of conflict, the current policy prevails and this file is corrected.
- Ownership: account, contract, tax, bank, legal text, pricing and submission decisions belong to the **Product Owner (ÜS)**; builds, automation and verification are done by **Claude Code (CC)**.

## 2. Decisions

| Decision | Effect on the store release |
|---|---|
| K0, K12 | "No data collected" in the privacy forms. No third-party SDKs (analytics, crash, ads, social). Crash data only from the store dashboards. |
| K5, K11 | 1.0 products are **non-consumable** only. No subscriptions or consumables. No server verification; entitlements are read from the store. |
| K12 | iOS: StoreKit 2. Android: Google Play Billing. The same product IDs in both stores. |
| K14 | Target 4+. The game is **designed to comply** with Kids Category and Families rules; whether it is formally listed in that category is a pre-release decision (plan §15 question 6). Age is never asked. |
| K15 | No notification permission is requested; no notification capability is added to the app. |
| K17 | Store texts, screenshots and the app are Turkish only. |
| K18, K19 | The app icon and store visuals are also produced from the game's own geometry language; no emoji/stock images. |
| K2 | Phone screenshots in portrait; tablet in portrait + landscape. |

## 3. Rules and flows

### 3.1 Timeline

| When | Task |
|---|---|
| Phase 0 | Game name and trademark research; domain name (for the privacy policy page) |
| Before Phase 1 | Min-spec test devices (1 Android, 1 iPhone) |
| Start of Phase 9 | Developer accounts, agreements, tax and bank details (approvals can take a long time) |
| Phase 10 | App records, product setup, test accounts, sandbox scenarios (G10) |
| Phase 11 | Store visuals automation, texts, privacy form drafts |
| Phase 12 | TestFlight and Play closed testing (50–200 players); hotfix rehearsal; review notes |
| Phase 13 | Soft launch submission; metrics monitoring; general release |

### 3.2 Shared preparation (both stores)

| # | Task | Evidence | Owner |
|---|---|---|---|
| O-01 | Game name finalized; name availability and trademark conflicts researched in both stores (working title: Minik Ada; the code name `minik` does not change) | Search record | ÜS |
| O-02 | Domain name and static pages: privacy policy, terms of use, support | Live URLs | ÜS |
| O-03 | Privacy policy (Turkish): what data is kept on the device, that it does not leave the device, that purchases are processed by the store, a section on children, contact | Text + URL | ÜS |
| O-04 | Data inventory (almost empty): save file, settings, local diagnostics log, local spending record — all on the device | `docs/42` appendix | CC |
| O-05 | Need for a KVKK (Turkish personal data protection law) privacy notice assessed (is there processing that makes us a data controller); retention rule for messages arriving via the support email | Written assessment | ÜS |
| O-06 | Support email, FAQ page, in-app support code screen (in the parent area) | Working address; screen | Shared |
| O-07 | Network monitoring: 60 minutes of play behind a proxy; 0 requests other than store endpoints (DoD D24) | Monitoring record | CC |
| O-08 | Binary scan: no analytics, ads, social or crash SDKs in the app; no advertising ID access | Dependency list + scan output | CC |
| O-09 | Minimal permission list (§3.8) | Manifest files | CC |
| O-10 | Current policy reading: App Store Review Guidelines (kids, privacy, in-app purchase sections), Google Play Families policies, data safety guidelines; note any differences with this file | Dated reading note | ÜS |
| O-11 | App icon and store visuals produced from the game's geometry language; icon legible at all sizes | Visuals | CC |
| O-12 | Screenshot automation: Playwright scenarios, from the language pack (Turkish) | Command + output folder | CC |
| O-13 | Version numbering: marketing version (1.0.0) and build number rule; the same in both stores | `docs/48` | CC |
| O-14 | Decision on release countries (Turkish UI only): soft launch country and general release country list | Decision record | ÜS |
| O-15 | Regional price tiers selected; no deceptive discounts/anchoring | Price table | ÜS |
| O-16 | Hotfix rehearsal: end-to-end submission with a small fix; how to request an expedited review is written down | Rehearsal record | Shared |
| O-17 | DoD (`docs/52` §6.1) D01–D25 complete | G12 report | Shared |
| O-18 | Soft launch metric thresholds (G13) and monitoring routine written down: store dashboards twice a week (downloads, retention, crashes, rating, reviews) | Routine | ÜS |
| O-19 | 1.1 content calendar ready (`docs/54`) | Calendar | ÜS |
| O-20 | Scope lock file for the release candidate build filled in (`docs/52` §4) | File | CC |

### 3.3 App Store (iOS)

**Account and agreements**

| # | Task | Note | Owner |
|---|---|---|---|
| A-01 | Apple Developer Program membership (99 USD/year) | Individual or organization; the seller name appears in the store | ÜS |
| A-02 | Paid Applications agreement, tax forms, bank details | In-app purchases cannot go on sale without this | ÜS |
| A-03 | Assessment of applying to the Small Business Program (commission) | `docs/57` item 80 | ÜS |
| A-04 | Trader declaration if distributing in the EU (Digital Services Act) | Depends on the O-14 decision | ÜS |

**App record and build**

| # | Task | Note | Owner |
|---|---|---|---|
| A-10 | Bundle ID, app record, primary language Turkish | - | Shared |
| A-11 | Minimum iOS 16; devices: iPhone + iPad; portrait only on phones, portrait + landscape on iPad | K2; plan §7.6 | CC |
| A-12 | Build with the Xcode/SDK version Apple requires at submission time | Verified | CC |
| A-13 | Privacy manifest: no tracking, no collected data types; the "required reason API" categories in use (file timestamp, disk space, user defaults, etc.) are declared with reasons; the manifests of Capacitor and its plugins are checked | A missing declaration blocks submission | CC |
| A-14 | Encryption declaration: only the operating system's standard encryption and hash/signature use for authentication -> exemption declaration | The `.minik` signature and the save checksum are assessed under this | ÜS |
| A-15 | Permission description strings only for permissions actually used (§3.8) | No unused permission keys may be present | CC |
| A-16 | Save file location: a directory **included** in device backups; caches (thumbnails, bakes) in a non-backed-up directory | DoD D09 | CC |
| A-17 | App size within budget | `docs/37` | CC |

**Store page**

| # | Task | Note | Owner |
|---|---|---|---|
| A-20 | Name (<= 30 characters), subtitle (<= 30), promotional text, description, keywords — Turkish | Texts sourced from the language pack | ÜS |
| A-21 | Screenshots: the iPhone and iPad sizes Apple requires at that time; portrait | Automation (O-12) | CC |
| A-22 | Category: primary Games; subcategories (proposed: Simulation, Family) | - | ÜS |
| A-23 | **Kids Category decision** (§3.5): age band selection if listed | Plan §15 question 6 | ÜS |
| A-24 | Age rating questionnaire (§3.6) | Target: 4+ | ÜS |
| A-25 | App privacy declaration: "Data Not Collected" | Proven by O-07, O-08 | ÜS |
| A-26 | Privacy policy URL, support URL | O-02 | ÜS |
| A-27 | Review notes (§3.9) | - | Shared |
| A-28 | Copyright/content rights declaration: no third-party content (all assets procedural, original); font licenses on file | K13 | ÜS |

**StoreKit 2 product setup**

| # | Task | Note | Owner |
|---|---|---|---|
| A-30 | Products are of the **non-consumable** type in App Store Connect; IDs match the list in §3.7 | A deleted product ID cannot be reused; IDs must be chosen correctly from the start | Shared |
| A-31 | Display name, description (Turkish), price tier and review screenshot for each product | Contents are fully listed | ÜS |
| A-32 | Family Sharing setting decided per product (proposed: on) | It may not be possible to turn it off once on; the decision is made deliberately | ÜS |
| A-33 | The first products are submitted for review together with the first app version | - | ÜS |
| A-34 | Local StoreKit configuration file (Xcode): for automated and manual tests; scenarios with "Ask to Buy" and error injection on | `Iap` plugin test | CC |
| A-35 | App: `Product` query, entitlements via `Transaction.currentEntitlements`, a `Transaction.updates` listener at app launch, verified transaction check, entitlement removal after revocation, a "Restore purchases" button | Plan §7.5 | CC |
| A-36 | Prices are shown in the localized format read from the store; no hard-coded prices | - | CC |

**Test accounts (iOS)**

| # | Task | Note | Owner |
|---|---|---|---|
| A-40 | At least 3 sandbox test accounts: (1) normal, (2) child account scenario with "Ask to Buy" on, (3) clean account (restore test) | No real payment details are entered | ÜS |
| A-41 | TestFlight: internal test group (team) + external test group (50–200 players); beta review for external testing | Phase 12 | ÜS |
| A-42 | iOS column of the §3.10 scenario matrix green | G10 | CC |

### 3.4 Google Play (Android)

**Account**

| # | Task | Note | Owner |
|---|---|---|---|
| G-01 | Play Console developer account (25 USD, one-time); identity verification | - | ÜS |
| G-02 | Payments profile, tax and bank details | Required for selling in-app products | ÜS |
| G-03 | Closed-testing requirement before production for new personal accounts (information as of writing: at least 12 testers, 14 consecutive days) planned | Combined with Phase 12; current requirement verified | ÜS |
| G-04 | Conditions of the reduced service fee program assessed | - | ÜS |

**App record and build**

| # | Task | Note | Owner |
|---|---|---|---|
| G-10 | Application ID, Play App Signing, upload key backed up in a safe place | Losing the key blocks publishing updates | ÜS |
| G-11 | Android App Bundle format | - | CC |
| G-12 | Minimum Android 10 (API 29); target API level as required by Play at submission time | Verified | CC |
| G-13 | 16 KB memory page size compatibility (every dependency with a native library is checked) | Native billing plugin and Capacitor | CC |
| G-14 | Minimum WebView version and capability check at launch; a clear message on unsupported devices | Plan §7.6 | CC |
| G-15 | Exclusions in the device catalog: RAM < 3 GB and unsupported graphics capabilities | - | Shared |
| G-16 | Auto Backup rules: **only** the latest snapshot, profile and entitlement cache go into the backup; blueprints and backup history travel via the export file; caches, daily backups and thumbnails are excluded; total size below Android's per-app backup limit (§8) | DoD D09; if the limit is exceeded, no backup is taken at all | CC |
| G-17 | No advertising ID permission in the manifest; "advertising ID not used" declaration | - | CC |
| G-18 | Network security: cleartext traffic disabled | - | CC |

**Store page and declarations**

| # | Task | Note | Owner |
|---|---|---|---|
| G-20 | Title (<= 30 characters), short description (<= 80), full description — Turkish | - | ÜS |
| G-21 | 512 px icon, 1024x500 feature graphic, phone and tablet screenshots | Automation | CC |
| G-22 | App category: Game; genre (proposed: Simulation) | - | ÜS |
| G-23 | **Target audience and content** declaration: target age groups (§3.5 decision) | Selecting children makes the Families policies mandatory | ÜS |
| G-24 | **Data safety form:** no data collected or shared; consistent answers to the encryption-in-transit and data deletion questions | Proven by O-07, O-08 | ÜS |
| G-25 | **Content rating questionnaire** (IARC) (§3.6) | Target: lowest age rating | ÜS |
| G-26 | Ads declaration: contains no ads | - | ÜS |
| G-27 | Privacy policy URL | O-02 | ÜS |
| G-28 | App access declaration: no login required; how to pass the parent gate is in the review notes | §3.9 | ÜS |
| G-29 | Other declarations (news, health, finance, government apps, etc.): marked as not applicable | - | ÜS |

**Play Billing product setup**

| # | Task | Note | Owner |
|---|---|---|---|
| G-30 | Products defined as **one-time products**; non-consumable behavior: purchases are **not consumed**, only acknowledged | IDs identical to §3.7 | Shared |
| G-31 | Name, description (Turkish) and price for each product; products active | - | ÜS |
| G-32 | App: the currently supported Billing Library; `queryProductDetails`, purchase flow, **acknowledge within 3 days**, pending purchase support enabled, `queryPurchases` at launch and on returning to the foreground, signature check | Plan §7.5 | CC |
| G-33 | Entitlement after refund/cancellation: if the product is missing from the `queryPurchases` result, the entitlement is removed | Serverless; delay accepted | CC |
| G-34 | Family sharing note: Play Family Library does not cover in-app products; family sharing tests are done on iOS only | The "family sharing" scenario in plan §9 is iOS-specific | - |

**Test accounts and tracks (Android)**

| # | Task | Note | Owner |
|---|---|---|---|
| G-40 | License tester list (at least 3 accounts) | No charges with test cards | ÜS |
| G-41 | Internal test track (team) -> closed test (50–200 players; also satisfies the G-03 requirement) -> production (staged rollout) | - | ÜS |
| G-42 | Scenarios with test cards: always approves, always declines, slow approval, slow decline | Pending purchase test | CC |
| G-43 | Android column of the §3.10 scenario matrix green | G10 | CC |
| G-44 | Pre-launch report (Play's automated device testing) warnings reviewed | - | CC |

### 3.5 Kids Category / Families policy checklist

In either case (listed or not), the game complies with all of the items below. Options for the listing decision:

| Option | App Store | Google Play | Pros | Cons |
|---|---|---|---|---|
| S1 — formally a kids category | Kids Category + age band | Target audience: includes child age groups; Families program | Parental trust; kids' showcases | Adult discovery may drop; category rules are binding on every update |
| S2 — compliant general game (plan default) | Games category, 4+ | Target audience: mixed (children + adults); "13+ only" is **not** selected; a declaration that includes children still brings the Families rules | Wide discovery; "not childish" positioning | Does not appear in kids' showcases |

Note: on Google Play, if child age groups are included in the target audience declaration, the Families policies apply. Since the game is designed for 4+ and has a visual language that appeals to children, declaring the target audience as adults only would not be an accurate declaration. The decision is the ÜS's; the default recommendation is in §8.

| # | Requirement | How the game meets it | Verification |
|---|---|---|---|
| F-01 | No personal data is collected from or transmitted about children | No data leaves the device (K12) | O-07 network monitoring |
| F-02 | No third-party analytics or ad SDKs | No SDKs at all | O-08 scan |
| F-03 | No ads | K5 | O-08; declaration |
| F-04 | Advertising ID and device identifiers are not used | Local `playerId` is a random UUID; never leaves the device | Code scan; permission list |
| F-05 | Purchases are behind the parent gate | The shop is reached from the profile menu, after the gate; no shop button or prices on the HUD | Playwright: 0 ungated purchase paths (DoD D16) |
| F-06 | External links (web, store page, email) are behind the parent gate | All external links are in the parent area | Lint: the single component that opens external links goes through the gate component |
| F-07 | External sharing (system share sheet) is behind the parent gate | Share card, blueprint code, `.minik` export | Same |
| F-08 | The parent gate cannot be passed by a child and is different every time | A randomly generated written/arithmetic question (`docs/57` item 106) | 0 children pass the gate in the child playtest |
| F-09 | A privacy policy exists, includes a section on children and is reachable from within the app (behind the gate) | O-03 | Link test |
| F-10 | Age-appropriate content: no violence, horror, gambling or inappropriate language | By design; no loot boxes | Rating questionnaires |
| F-11 | User content is not shown to others in-game (1.0) | No in-game sharing/gallery; embedded sample islands are made by the team | Design |
| F-12 | Free text off by default | Kid Mode default: word picker and emblem; free text is enabled through the gate and passes the local filter | Test |
| F-13 | No social features, chat or contact with strangers (1.0) | K0, K10 | Design |
| F-14 | No location, camera, microphone or contacts permission is requested | §3.8 | Manifest files |
| F-15 | No notifications | K15 | Capability not added |
| F-16 | No purchase pressure: no countdown offers, no "almost gone", no purchase prompts aimed at children | Plan §3.9; content validator rule | Content validator |
| F-17 | Monthly spending limit setting | Parent area | Test |
| F-18 | A way to delete data | "Verilerimi sil" ("Delete my data", local) in the parent area | DoD D16 |
| F-19 | Store page and visuals are child-appropriate and not misleading | Real gameplay images | Review |
| F-20 | No gambling-like mechanics; no sale of random rewards | Animals and packs are direct, with known contents | Content validator |
| F-21 | Imported content (blueprint code, `.minik`) is controlled | Parent gate + schema/budget validation + name filter | Fuzz tests |

### 3.6 Age rating questionnaires

Both questionnaires are answered from the same facts. The answer table is attached to the submission record.

| Question area | 1.0 answer | Basis |
|---|---|---|
| Violence (cartoon, realistic) | None | Design |
| Horror, blood, sexual content, nudity | None | Design |
| Crude language | None (name filter; free text off by default) | `docs/33` |
| Alcohol, tobacco, drugs | None | Content validator tag check (e.g. Cafe recipes) |
| Gambling, simulated gambling, chance-based rewards | None | K5 |
| In-app purchases | Yes (non-consumable digital content) | K5 |
| Purchases with random contents (loot boxes) | None | K5 |
| User-to-user communication | None | K0 |
| In-game sharing of user content | None (export only via the operating system share sheet) | K10 |
| Location sharing | None | - |
| Personal data sharing | None | K12 |
| Unrestricted web access | None (the only external links are in the parent area) | F-06 |
| Ads | None | K5 |
| Parental controls | Yes (parent gate, spending limit) | K14 |

Expected result: App Store **4+**; Google Play **lowest age rating** (IARC). If the result differs, the answer that caused it is investigated; if the answer is correct, the expectation is corrected, not the game.

### 3.7 Product catalog and IDs

ID rule: content ID `iap.<tür>.<isim>_nn` (lowercase, ASCII, dots and underscores) = `Purchase.id`; store product ID `Purchase.productId` = **identical** to the content ID (`iap.<tür>.<isim>_nn`) and the same in both stores (`docs/47` §4.1.15). Neither ID is ever reused.

| Type | ID pattern | Example in 1.0 | Contents |
|---|---|---|---|
| Founder's Pack | `iap.pack.founder_01` | 1 product | One-time, good-value starter set |
| Theme decor pack | `iap.deco.<ad>_01` | 2 products | Decor and furniture recipes for a theme |
| Outfit set | `iap.outfit.<ad>_01` | 2 products | Set of character parts |
| Building skin | `iap.skin.<ad>_01` | 1 product | Set of exterior skins |
| Pet | `iap.pet.<ad>_01` | 1 product | Directly priced, clear what you get |
| Creative piece pack | `iap.parts.<ad>_01` | 1 product | Special piece family (basic pieces are never sold, K20) |
| Island theme | `iap.theme.<ad>_01` | 1 product | Ground/tree/water/sky set |
| Festival Pass (1.1–1.2) | `iap.ticket.<sezon>_01` | - | Non-consumable, does not expire |
| Pearls pack (1.5) | `iap.pearl.<boyut>_01` | - | Consumable; server-verified |
| Island Club (1.6) | `iap.club.monthly_01` | - | Subscription |

Record to keep for each product: content ID, store product ID (`productId`), type, contents list (asset IDs), name and description keys, price tier, status in both stores, family sharing (iOS), review screenshot.

### 3.8 Permission and capability list

| Platform | Requested | Why | Not requested (proven) |
|---|---|---|---|
| iOS | **Add-only** Photos permission (optional; requested at that moment if "save to device" is chosen in photo mode) | Saving a photo to the gallery | Camera, microphone, location, contacts, calendar, Bluetooth, tracking permission (ATT), notifications, photo reading |
| iOS capabilities | In-App Purchase | K5 | Push notifications, iCloud container, Game Center, associated domains (in 1.5) |
| Android | `INTERNET` (billing and WebView only), `com.android.vending.BILLING`, `VIBRATE` | Purchases, haptics | Camera, microphone, location, contacts, storage, advertising ID, notifications, background service |

**QR note:** the blueprint code is only **displayed** as a QR code (visible on the card). In 1.0 there is no QR reading (from the camera or an image) and no camera permission (G0 decision): the player pastes the code as text or opens it from a file.

### 3.9 Review notes (same content for both stores)

1. The game requires no account or login; it works fully offline.
2. No data is sent from the device; there are no third-party SDKs. The network is used only for store billing.
3. Parent gate: where it appears (shop, external links, sharing, export/import, parent area) and how to pass it (answer the written/arithmetic question on screen).
4. How to reach the shop: profile menu -> parent gate -> Shop. There is intentionally no shop button on the main screen.
5. Purchase testing: the product list and where the restore button is.
6. The game is designed to be played without reading; the small amount of text is not a deficiency.
7. Sharing happens only through the operating system share sheet; there is no in-game gallery of user content.
8. Contact email.

**"Yakında" ("Coming soon") placeholders (build setting).** Entry points for features that need a server appear as "Yakında" buttons in the development build (the World sub-row, Parent area "Diğer" ("Other"), photo review). The store submission build is produced with `VITE_SOON_FEATURES=0`: Apple 2.1 placeholder risk and Kids review (details in `docs/store/review-notes.md`). Checks: `scripts/check-scope.mjs` looks for network/SDK code in placeholder files; `scripts/check-bundle.mjs` verifies that firebase does not end up in the initial bundle.

### 3.10 Purchase scenario matrix

| # | Scenario | Expected | iOS tool | Android tool |
|---|---|---|---|---|
| T-01 | Successful purchase | Content unlocks immediately; entitlement written to the cache | Sandbox account | License tester, approving test card |
| T-02 | User cancellation | Nothing changes; no error screen | Sandbox | Closing the purchase dialog |
| T-03 | Payment declined | Calm "nope" state | Error injection in the StoreKit configuration file | Declining test card |
| T-04 | Pending purchase (parental approval / delayed payment) | "Processing" state; content unlocks when approved; closes when declined | "Ask to Buy" scenario | Slow approving/declining test card |
| T-05 | App closes during a purchase | Reconciliation at launch; content unlocks; no double delivery | `Transaction.updates` | `queryPurchases` + acknowledge |
| T-06 | Purchase succeeds, response delayed / network drops | Reconciliation on returning to the foreground | Network cut | Network cut |
| T-07 | Restore (clean install, same store account) | All products come back | Clean sandbox account | Uninstall and reinstall |
| T-08 | Refund | Entitlement removed; placed items are not removed, new copies cannot be placed | Refund in the Xcode transaction manager | Refund + cancel from Play Console |
| T-09 | Double tap | Single purchase flow | - | - |
| T-10 | Family Sharing | Content unlocked for the family member | Family group sandbox | Not applicable (G-34) |
| T-11 | Offline launch (airplane mode) | Previously purchased content unlocked; shop screen shows a calm "no connection" state | - | - |
| T-12 | If acknowledge is not done | Risk of automatic refund within 3 days; acknowledge is always verified in testing | Not applicable | Log check |
| T-13 | Spending limit reached | Purchase button sleeps; redirects to the parent area | - | - |
| T-14 | Wrong answer at the parent gate | Purchase dialog does not open; new question | - | - |
| T-15 | Product not found in the store (product disabled) | Product card is hidden; no crash | Configuration | Disabling the product |
| T-16 | Device change (iOS -> iOS, Android -> Android) | Content comes back via restore | - | - |
| T-17 | Platform change (iOS <-> Android) | Purchases do **not** transfer (separate store accounts); the island transfers via `.minik`; clear information for the player | - | - |

### 3.11 Additional list for the online era (1.5+)

| # | Task |
|---|---|
| E-01 | Privacy forms updated: collected data types (account ID, age band, game content), purpose, sharing, deletion |
| E-02 | Verifiable parental consent flow reviewed legally |
| E-03 | Age rating questionnaires updated: sharing of user content, user-to-user interaction (preset stickers) |
| E-04 | In-app account deletion + a web page for deletion requests |
| E-05 | Remote config and kill switch drill |
| E-06 | Server backup restore drill |
| E-07 | Incident response handbook |
| E-08 | Moderation SLA, report and appeal flow, compliance with store UGC policies (reporting, blocking, filtering) |
| E-09 | Server verification of consumables (Pearls): App Store Server API, Play Developer API; idempotent delivery |
| E-10 | Subscription (1.6): store subscription rules, cancellation and management link, price transparency |
| E-11 | Associated domains / app links (deep links) |
| E-12 | App Check and Security Rules tests |

### 3.12 Traceability: brief sections 1–111 -> documents

The primary document is in bold; secondary ones next to it. The Plan column is the `docs/00` section number.

| Brief | Topic | Document | Plan |
|---|---|---|---|
| 1 | Core concept | **02**, 12, 13, 08 | §0, §2 |
| 2 | "This is my world" principle | **03** | §2 |
| 3 | Island progression | **09**, 08, 07, 24 | §3.1, §3.2 |
| 4 | Buildings / activities | **10** | §3.3 |
| 5 | Upgrade system | **11** | §3.4 |
| 6 | Creative building system | **14** | §4 |
| 7 | Shape/object editor (and camera) | **14**, 18 | §4.7, §5.1 |
| 8 | Object physical logic | **15** | §4.2, §4.3 |
| 9 | Connections / floating | **15** | §4.4 |
| 10 | Creative freedom and rules | **14**, 03 | §4.11 |
| 11 | Decoration | **16** | §3.8 |
| 12 | Landscaping | **17** | §3.1 |
| 13 | Day/night | **17**, 35, 26 | K16, §6 |
| 14 | Character life system | **12** | §3.5 |
| 15 | Personality | **12**, 05 | §3.2 |
| 16 | NPCs | **20** | §3.6 |
| 17 | Pets | **21** | §3.7 |
| 18 | Resource system | **23** | §3.8 |
| 19 | Economy (ad-free revenue) | **25**, 24 | §3.9 |
| 20 | Ad-free design | **25**, 24, 58 | K5, K15 |
| 21 | Collections | **26** | §3.10 |
| 22 | Blueprints | **14**, 47, 30 | §4.9 |
| 23 | Sharing | **30**, 31 | §3.13 |
| 24 | Social island visits | **29** | §3.12 |
| 25 | Social safety | **33**, 42, 29 | §3.12, §7.10 |
| 26 | User-generated content | **32**, 33 | §3.12 |
| 27 | Quest system | **27** | §3.10 |
| 28 | Story | **27**, 20 | §3.10 |
| 29 | Events | **28** | §3.11 |
| 30 | Creative challenges | **28**, 29 | §3.11 |
| 31 | Photo / video | **31** | §3.13 |
| 32 | Camera | **18** | §5.1 |
| 33 | Mobile input | **19** | §5.2, K2 |
| 34 | Accessibility | **44** | §5.3, §5.4 |
| 35 | Audio | **34** | §6 |
| 36 | Visual system | **35**, 36 | §6 |
| 37 | Performance | **37** | §7.6 |
| 38 | Large island performance | **37**, 38 | §7.7 |
| 39 | Save system | **39** | §7.4 |
| 40 | Offline mode | **41**, 40 | §7.5 |
| 41 | Account system | **40**, 42 | §7.5 |
| 42 | Anti-cheat / save security | **42** | §7.5 |
| 43 | Content pipeline | **48**, 47 | §8 |
| 44 | Modular architecture | **46** | §7.2 |
| 45 | Error handling | **46**, 56 and §5 of every document | §7.8 |
| 46 | UI/UX, information architecture | **19**, 61, 44 | §5.3 |
| 47 | First-time experience | **61** | §3.16 |
| 48 | Discovery, progressive unlocking | **07**, 62 | §3.16 |
| 49 | Player retention | **07**, 62, 63 | §2 |
| 50 | Notification system | **41**, 58 (KK-02) | §5.3, K15 |
| 51 | Inventory | **16**, 23, 19 | §5.3 |
| 52 | Build mode UX | **19**, 16, 14 | §5.3 |
| 53 | Undo / redo | **14**, 46 | §4.10, K9 |
| 54 | Accident prevention | **14**, 39 | §4.10 |
| 55 | Grid + freeform hybrid | **15** | §4.5 |
| 56 | Object rotation | **15** | §4.2 |
| 57 | Scaling | **15** | §4.6 |
| 58 | Player-created shapes | **14**, 15 | K6, §4.8 |
| 59 | Custom naming | **32**, 33 | §3.12, §5.4 |
| 60 | Creation quality system | **14** | §4.8 |
| 61 | Island themes | **08**, 35 | §3.1 |
| 62 | Multiple island zones | **08** | §3.1 |
| 63 | World map | **55**, 08 | §10.2 |
| 64 | Crafting | **22** | §3.8 |
| 65 | Exploration system | **26**, 08 | §3.14 |
| 66 | Achievements | **26**, 27 | §3.10 |
| 67 | Daily/weekly system | **27**, 28 | §3.10, §3.11 |
| 68 | Analytics | **43** | §7.9 |
| 69 | Crash monitoring | **43**, 51 | §7.9 |
| 70 | Testing | **49** | §9 |
| 71 | Mobile device matrix | **37**, 50 | §7.6 |
| 72 | Memory management | **38** | §7.6 |
| 73 | Loading | **37**, 38 | §7.7 |
| 74 | Localization | **45** | §5.5, K17 |
| 75 | Safe area / UI scaling | **19**, 44, 45 | §5.3 |
| 76 | Shop | **25** | §3.9 |
| 77 | Premium system | **25** | §3.9 |
| 78 | Child-friendly design | **04**, 44, 42 | K14, §5.4 |
| 79 | Emotional design | **36**, 35, 02 | §6 |
| 80 | "Toy box" philosophy | **02**, 03 | §2 |
| 81 | Core loop | **06** | §2 |
| 82 | Player motivations | **05** | §2 |
| 83 | MVP | **52**, 54, 55 | §10.2 |
| 84 | Development phases | **60**, 55 | §11.1 |
| 85 | Vertical slice | **53** | §10.1 |
| 86 | Technical architecture, technology choice | **46**, 58 | §7.1 |
| 87 | Data architecture | **47** | §7.3 |
| 88 | Save format | **39**, 47 | §7.4 |
| 89 | Backward compatibility | **39**, 14, 48 | §4.9, §7.4 |
| 90 | Error prevention (failure surfaces) | **56** | §7.8 |
| 91 | Security | **42** | §7.5 |
| 92 | Accessibility + family | **44**, 42, 33 | §5.4, §7.10 |
| 93 | Product strategy | **55**, 54 | §11.3 |
| 94 | Content production | **48** | §8 |
| 95 | Art pipeline | **48**, 35 | §8, §6.1 |
| 96 | Icon / thumbnail system | **48**, 35 | §6.1, §8 |
| 97 | Debugging tools | **51** | §9 |
| 98 | QA tools | **50** | §9 |
| 99 | Economy simulation | **24**, 51 | §3.8 |
| 100 | Player psychology | **05**, 07 | §2 |
| 101 | "Wow" moments | **02**, 61, 62 | §3.15 |
| 102 | First 60 minutes | **61** | §3.16 |
| 103 | First 7 days | **62** | §3.16 |
| 104 | Long-term endgame | **63** | §3.14 |
| 105 | What I haven't thought of (100+ items) | **57** | §13 |
| 106 | Challenge my assumptions | **58** | §12 |
| 107 | Priority matrix | **59** | §10.3 |
| 108 | Full feature tree | **59** | §10.4 |
| 109 | Full dependency graph | **60** | §10.5 |
| 110 | Production documentation (64 sections) | **01–64** | §17 |
| 111 | Final requirement (A–O) | **64** (§3.13) | §16 |

Secondary document assignments are verified by the authors of the other documents in the G0 scan; the primary assignments map one-to-one to the 64 headings in section 110 of the brief.

### 3.13 A–O deliverables in section 111 of the brief

| Letter | Requested | Where it is covered |
|---|---|---|
| A | Final game vision | `docs/01`, `docs/02`, `docs/03`; plan §0, §2 |
| B | MVP scope | `docs/52` §3; plan §10.2 |
| C | Full system architecture | `docs/46`, `docs/47`, `docs/60`; plan §7 |
| D | Full development roadmap | `docs/60` §3.4 (phases), `docs/54`, `docs/55`; plan §11 |
| E | Biggest technical risks | `docs/56` §3.3 |
| F | Biggest game design risks | `docs/56` §3.4 |
| G | Biggest performance risks | `docs/56` §3.5; `docs/37` |
| H | Biggest economy risks | `docs/56` §3.6; `docs/24` |
| I | Biggest UX risks | `docs/56` §3.7 |
| J | Biggest social/UGC risks | `docs/56` §3.8; `docs/33` |
| K | 100+ additional ideas | `docs/57` (120 items) |
| L | Questions to answer before coding | Plan §15; status table §3.14 |
| M | Recommended technology stack and rationale | `docs/46`; plan §7.1; `docs/58` İ20, KK-07, KK-08 |
| N | MVP "Done" definition | `docs/52` §6.1 |
| O | Production readiness checklist | This file §3.2–§3.11 |

### 3.14 Questions to answer before coding (L) — status

| # | Question (plan §15) | Status | Default | Deadline |
|---|---|---|---|---|
| 1 | Where is the reference art? | Open | `docs/35` direction | G2 (style approval) |
| 2 | Team and outsourcing budget | Open | 1 person + Claude Code; possible external help for animation only (G6) | Phase 0 |
| 3 | Test devices | Open | 1 Android + 1 iPhone, min spec | Before Phase 1 (spike prerequisite) |
| 4 | Developer accounts, company/tax | Open | - | Start of Phase 9 |
| 5 | Target market and language | **Closed** | 1.0 Turkish only, iOS + Android | - |
| 6 | Kids Category / Families listing; access to child testers | Open | Design for compliance; listing decision before release (§3.5, recommendation in §8) | Listing: Phase 11; child access: Phase 5 |
| 7 | Game name and trademark | Open | Working title Minik Ada | Phase 0 (O-01) |
| 8 | Decision criteria for the online layer | Answered with a proposal | `docs/54` §3.4 (Ç1–Ç9) | Approval in Phase 0 |
| 9 | Who will do moderation | Open | Not needed in 1.0 | 1.5 entry gate |
| 10 | Schedule pressure | Closed in G0 | About 8 months (1.0, Phases 0–13) | Phase 0 |

## 4. Data

Submission record (filled in for every store submission and committed to version control):

```json
{
  "release": "1.0.0",
  "build": 142,
  "store": "app_store",
  "submittedAt": "2027-06-01",
  "locales": ["tr"],
  "countries": ["TR"],
  "ageRating": "4+",
  "kidsCategory": { "listed": false, "ageBand": null },
  "privacy": { "dataCollected": false, "tracking": false, "thirdPartySdks": [] },
  "permissions": ["photo_library_add"],
  "products": ["iap.pack.founder_01", "iap.deco.garden_party_01"],
  "evidence": {
    "networkTrace": "evidence/1.0.0/network-60min.har",
    "sdkScan": "evidence/1.0.0/sdk-scan.txt",
    "iapMatrix": "evidence/1.0.0/iap-matrix.md",
    "dod": "evidence/1.0.0/g12-report.md",
    "policyReadAt": "2027-05-20"
  },
  "reviewNotesVersion": 3,
  "result": null
}
```

The date and build number in the example only illustrate the format. Content schema for the product definition is `Purchase` (`docs/47`):

```json
{
  "id": "iap.pack.founder_01", "ver": 1, "since": "1.0.0", "pack": "core", "tags": ["iap", "bundle"],
  "nameKey": "iap.pack.founder_01.name", "origin": "paid",
  "productId": "iap.pack.founder_01",
  "type": "non_consumable", "section": "bundle", "oneTime": true, "priceTier": "tier_5",
  "parentGate": true, "refundPolicy": "keep_placed",
  "grants": [ { "kind": "recipe", "id": "rcp.deco.founder_fountain_01" },
              { "kind": "item", "id": "part.founder.arch_01" },
              { "kind": "cpart", "id": "cpart.hat.founder_01" } ]
}
```

The IDs in `grants` must exist in the content validator; `parentGate` must always be `true` (the validator rejects `false`). There is **no** price field: prices are read from the store. Family sharing (A-32) is a store console setting, not a field in the content definition.

## 5. Failure cases

| Case | Cause | Prevention | Detection | Recovery |
|---|---|---|---|---|
| Review rejection: parent gate not understood | The reviewer could not reach the shop | Review notes (§3.9) | Rejection message | Notes are clarified; a short video if needed |
| Review rejection: privacy declaration does not match behavior | A dependency made a network request | O-07, O-08 | Rejection message; network monitoring | The dependency is removed; monitoring is repeated |
| Privacy manifest missing/wrong | An API used by a plugin was not declared | A-13 check | Automatic warning during submission | The declaration is added |
| Products "not ready to submit" | Paid Applications agreement, tax or bank details missing; product metadata missing | A-02, A-31, G-02, G-31 done early | Store console status | The missing items are completed |
| Product ID typed differently in the two stores | Manual entry error | IDs come from a single file; the content validator compares them with the store export | Product not found in sandbox (T-15) | The wrong ID is left unused; a new one is created; the `productId` mapping is updated |
| Automatic refund on Android after 3 days | Purchase not acknowledged | G-32; T-12 | Order status | Patch; affected players can buy again |
| Island missing after restoring from backup (Android) | Backup size limit exceeded or wrong rules | G-16; size test | DoD D09 | The backup set is reduced; players are advised to export |
| Island missing after restoring from backup (iOS) | Save in a non-backed-up directory | A-16 | DoD D09 | Directory fixed + migration |
| Upload key lost (Android) | Key not backed up | G-10 | - | Request a key reset from Play support |
| Play closed-testing requirement extended the schedule | Account opened late | G-03 early planning | - | Closed testing is merged with the beta |
| Age rating came out higher than expected | A wrong answer in a questionnaire, or real content | §3.6 table | Questionnaire result | If the answer was correct, the content is fixed; if wrong, the questionnaire is refilled |
| Policy changed | Store announcement | O-10 | Console warning, email | This file is updated; patch if needed |
| Store visuals differ from the game | Old screenshots | O-12 automation | Review | Regeneration |
| Post-release P0 | - | Closed beta | Store dashboards, reviews, support | Hotfix process (O-16); staged rollout halted (Android) |
| Family Sharing turned on/off by mistake | Irreversible setting | A-32 deliberate decision | - | Decision record; permanent for the product |

## 6. Tests and acceptance criteria

- No submission is made until every row in §3.2, §3.3 and §3.4 is marked "done + evidence" or "not applicable + reason".
- All of F-01–F-21 in §3.5 are met regardless of the listing decision.
- The entire §3.10 scenario matrix is green in both stores (except not-applicable cells).
- Automated checks in CI: the permission list equals the expected set; no forbidden SDKs in the dependency list; external link/share/purchase calls only from the parent gate component; `parentGate: true` in `Purchase` definitions; `productId` values match both store exports.
- Network monitoring (60 min) is repeated for every release candidate.
- Traceability: each of the 111 rows in §3.12 has at least one document; each of the 15 letters in §3.13 is covered; in the G0 scan, every referenced document must exist and contain the relevant heading.
- The hotfix rehearsal has been done end to end at least once before release.

## 7. Dependencies

- `docs/00` §16 (release readiness list), §15 (questions), §11.1 (Phases 10–13).
- `docs/52` (DoD), `docs/25` (monetization model, products), `docs/42` (security, privacy, data inventory), `docs/33` (moderation), `docs/41` (offline, backups), `docs/39` (save location), `docs/43` (diagnostics), `docs/45` (store texts, language pack), `docs/47` (`Purchase` schema), `docs/48` (versioning, store asset pipeline), `docs/50` (purchase tests).
- `docs/54` (gates for the 1.5 additional list), `docs/56` (MH risks), `docs/57` (items 71–83, 106, 115, 118).
- `docs/01`–`docs/63` (targets of the traceability table).

## 8. New constants (proposed)

| Constant | Value | Note |
|---|---|---|
| Checklist IDs | O-01–O-20 (shared), A-01–A-42 (App Store), G-01–G-44 (Play), F-01–F-21 (kids policies), T-01–T-17 (purchases), E-01–E-12 (online) | - |
| Product ID pattern | `iap.<tür>.<isim>_nn` | Consistent with the plan's ID format |
| 1.0 product count | 9 (1 Founder's, 2 decor, 2 outfits, 1 skin, 1 pet, 1 piece pack, 1 theme) | Finalized with `docs/25` |
| Recommendation for the listing decision | S2 (compliant general game, 4+); child age groups included in the Play target audience declaration | Plan default; decision by the ÜS |
| Sandbox / license test accounts | >= 3 per store | - |
| Closed beta size | 50–200 players | Plan Phase 12 |
| Data included in the operating system backup | <= 20 MB (assuming a 25 MB Android per-app backup limit; the current limit is verified) | G-16; latest snapshot + profile + entitlement cache (blueprints via the export file) |
| Network monitoring duration | 60 minutes of play | DoD D24 |
| Store dashboard monitoring | twice a week; daily in release week | O-18 |
| Policy reading freshness | at most 14 days before submission | O-10 |
| Soft launch country | Turkey | Because of K17; a second country makes no sense with a Turkish-only UI |

**Gaps relative to the plan (G0 status):**

1. The plan defines the soft launch as "1–2 countries"; since 1.0 is Turkish only, in practice a single country (Turkey) remains. Which countries the general release covers (Turkey only, or all countries with the Turkish UI) is undefined (O-14).
2. Closed in G0: family sharing is iOS only; the scenario is for iOS only (G-34).
3. Closed in G0: QR is display-only; no QR reading or camera permission in 1.0; import by typing/pasting the code or via a file (§3.8).
4. Closed in G0: Android OS backup (25 MB) holds only the latest snapshot + profile + entitlement cache; blueprints and backup history travel via the export file (G-16).
5. In cross-platform moves (iOS <-> Android) the island transfers via `.minik` but purchases do not; the plan does not say this explicitly. Clear information for the player is needed (T-17).
6. The G13 thresholds (D1, D7) can only be read from the store dashboards; dashboards may not show data for small samples (`docs/54` §5).
7. There is no separate document among the 64 headings for section 46 of the brief (UI/UX, information architecture); the topic is spread across `docs/19`, `docs/61` and `docs/44`. G0 must verify that the information architecture is fully written in a single place (proposed: `docs/19`).
8. Closed in G0: the day cycle and the Sky Dial are owned by `docs/08` (+ `docs/10` Observatory).
