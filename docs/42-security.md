# 42 — Security

> Scope: **1.0** = threat model; parent gate; StoreKit 2 / Google Play Billing **local** verification and entitlement cache; `Iap` and `EntitlementService` interfaces; save integrity (`integrity`, quarantine); client hardening (WebView, parsers, permissions); Apple Kids Category / Google Families compliance checklist. **Online (1.5)** = server-side purchase verification, server-authoritative wallet, App Check, Security Rules, rate limits, abuse prevention. The server architecture itself is in docs/40.

---

## 1. Purpose and principles

1. **In 1.0 the goal is not to prevent cheating but to prevent corruption.** The game is single-player with no leaderboards; a player who edits their own save changes only their own experience. Security effort goes here: the island must not be lost, the child must stay protected, the parent's money must not be spent by accident, and an incoming file must not crash the app.
2. **Order of protected assets:** the child's safety and privacy > the player's island > the parent's money > revenue > game balance.
3. **Data that is not collected does not need protecting.** In 1.0 no data leaves the device; most of the security surface disappears with this decision.
4. **Every byte from outside is untrusted.** Files, QR codes, the clipboard, store responses, (1.5) network responses: all are parsed with limits and validated against a schema.
5. **There are no client secrets.** Any key embedded in the app can be extracted; integrity codes are "tamper indicators", not guarantees. Everything that needs a guarantee moves to the server in 1.5.
6. **Graceful failure.** A verification failure does not punish the player: the island loads, purchased content is not locked just because the device is offline, and suspicion is only recorded as a flag.
7. **Piracy risk is accepted** (plan §3.9); no protection is added that creates friction for honest players.

---

## 2. Decisions

| Decision | Consequence in this document |
|---|---|
| K0, K12 | No server and no third-party SDKs in 1.0; the only network user is the store billing plugin. |
| K11 | 1.0: purchases via store receipts; products are non-consumable; restore via the store. 1.5: Pearls, entitlements, event rewards and published UGC are server-authoritative. |
| K12 | iOS StoreKit 2, Android Google Play Billing; a thin native Capacitor plugin; a single `Iap` interface; a fake `Iap` on web/in development. |
| K14 | Design compliant with Kids Category / Google Families rules; purchases and external links behind the parent gate; no ads; no data collection. |
| K8 | Integer coordinates: NaN, negative scale and drift-class issues are impossible at the schema level. |
| K9 | Commands are the single write path; `wallet.*` commands are the single write path for the wallet. |
| Plan §3.9 | No consumables or subscriptions in 1.0; parent gate before every purchase; 3-min undo window (Pearl spending); no timed offers. |
| Plan §7.5 | StoreKit 2: `Transaction.currentEntitlements`, verified transactions, `Transaction.updates`, Ask to Buy. Play Billing: `queryProductDetails`, `queryPurchases`, acknowledge within 3 days, pending purchases. Entitlements are re-read on every launch + local cache. `integrity` field in the save. |
| Plan §7.5 (1.5) | Save HMAC; server-side sanity checks; purchase verification in Cloud Functions (App Store Server API / Play Developer API), idempotent delivery; Security Rules + App Check; rate limiting. |
| Plan §5.4 | The parent gate is written/arithmetic; settings, purchases, external sharing, export/import and store links are behind the gate. |

---

## 3. Rules and flows

### 3.1 Scope line

| Control | 1.0 | 1.5 |
|---|---|---|
| Parent gate | yes | yes (+ online toggles) |
| Local signature verification of store transactions | yes | yes (first layer) |
| Server-side purchase verification | no | yes (mandatory for consumables; entitlement record for non-consumables) |
| Entitlement cache | local, MAC'd | `wallet.entitlements` on the server is authoritative; local cache for offline |
| Save schema + sanity validation (on load) | yes | yes + on the server |
| Writing the `integrity` field | yes | yes; the server reads it |
| Pearl authority | local | server |
| App Check | no | mandatory |
| Security Rules | no | yes (docs/40 §3.9) |
| Rate limits | parent gate attempts only | all callable endpoints |
| Network monitoring evidence (no data leaves) | DoD | compliance check against the inventory in the privacy policy |

### 3.2 Threat model

**Assets:** V1 the child's safety and privacy · V2 the player's island (save) · V3 the parent's money · V4 revenue (entitlements) · V5 app integrity and stability · V6 (1.5) accounts, server data, other players, server cost.

**Actors:** A1 curious child · A2 tinkering player (save editor, rooted device) · A3 pirate (patched app, fake store response) · A4 sender of a malicious file/QR code · A5 (1.5) malicious friend/visitor · A6 (1.5) automated client/bot · A7 supply chain (dependency package) · A8 us (faulty release, forgotten debug code).

| # | Threat | Actor | Asset | 1.0 stance | 1.5 control |
|---|---|---|---|---|---|
| T1 | Editing the save to duplicate resources/AS/Pearls | A2 | V4, balance | **accepted**; schema + sanity checks quarantine impossible states; `integrity` flags it | server sanity checks; Pearls and entitlements on the server; `trust` only affects access to public surfaces |
| T2 | Fake purchases (patched app, fake response) | A3 | V4 | accepted; local signature verification stops simple forgery | consumables delivered only after server verification; App Check |
| T3 | Clock manipulation | A2 | balance | no gain (no timers); only the event window shifts; flagged | server time |
| T4 | Malicious Blueprint/island file (crash, memory exhaustion, decompression bomb, huge object count) | A4 | V5, V2 | validation pipelines (docs/30 §3.6, docs/41 §3.6): size/depth/item caps, streaming decompression, quarantine, fuzz tests; automatic backup before import | same code on the server |
| T5 | Redirecting to a link or command via QR/clipboard | A4 | V1 | QR/clipboard content is interpreted only as a Blueprint with the `MNK1` prefix; under no circumstances is an address opened or a command run | same |
| T6 | Smuggling an inappropriate name/drawing in a file | A4 | V1 | import is behind the parent gate; names are re-filtered on the receiving side; external text and drawings are hidden by default (docs/33 §3.2) | + server pre-moderation |
| T7 | Accidental/unauthorized purchase by a child | A1 | V3 | no store in the HUD; a single-use parent gate for every purchase; the store's own authentication; monthly limit (docs/25) | same |
| T8 | The child leaving the game (links, sharing) | A1 | V1 | external links only in the Parent area; sharing behind the gate; WebView navigation disabled | same |
| T9 | Personal data leak | — | V1 | no data collected; no identifiers or metadata in exported files | data minimization; rules; access logging |
| T10 | Code injection into the UI via names/text | A4 | V5 | text is only rendered as text nodes (lint ban on raw HTML rendering); allowed character set for names; CSP blocks inline scripts | same |
| T11 | A dependency package leaking data / malicious code | A7 | V1, V5 | lockfile, version pinning, ADR for new dependencies, network API scan, CSP `connect-src 'self'` | + server dependency audit |
| T12 | Sensitive data in the diagnostics log/analytics buffer | A8 | V1 | no free text in the log; only enumerated values and content IDs (docs/43) | same |
| T13 | The debug menu leaking into a release | A8 | V4, V5 | build flag; CI scan confirming no debug code in the release bundle | same |
| T14 | A child getting past the parent gate by trial and error | A1 | V1, V3 | a multiplication asked in words; a new question on every attempt; a wait after 3 wrong answers | same |
| T15 | A sibling using the same device deleting the island | A1 | V2 | Recycle Bin, 7-day backup, "Verilerimi sil" ("Delete my data") behind the gate + code | + cloud backup |
| T16 | Account takeover | A5 | V6 | — | identity provider sign-in (we store no passwords); re-authentication for critical operations; email notice to the parent |
| T17 | Reading/writing someone else's save | A5, A6 | V6 | — | Security Rules ownership checks; server-authoritative paths closed to clients |
| T18 | A stranger reaching a child | A5 | V1 | — | no search/suggestions; QR 120 s + mutual signal + both parents' consent; no chat (docs/29) |
| T19 | Mass requests from a fake client, cost attack | A6 | V6 | — | App Check; endpoint rate limits; budget alarm; emergency kill switch |
| T20 | Duplicating Pearls via sync/file sharing | A2 | V4 | possible locally; accepted (Pearls are not sold in 1.0) | wallet creation once per profile + upper bound (docs/40 §3.6) |
| T21 | Refund abuse (buy, refund, keep the content) | A3 | V4 | entitlement is suspended when the transaction disappears from the store query | store server notifications -> entitlement revocation |
| T22 | Request replay / double delivery | A6 | V4 | non-consumable products: ownership is binary, double delivery is meaningless | `requestId` idempotency; transaction ID uniqueness |
| T23 | Data on a lost/stolen device | — | V1 | no personal data on the device; OS device encryption | + remote session revocation |

Accepted risks (1.0): T1, T2, T3, T20. These are recorded in an ADR and re-evaluated in 1.5.

### 3.3 Parent gate (single definition; other documents refer here)

**Goal:** a child who cannot read or multiply cannot get through; an adult gets through in 10 seconds. It is not authentication.

| Rule | Value |
|---|---|
| Question | the product of two numbers, with the numbers **written out in words** ("on üç çarpı yedi kaç eder?", "what is thirteen times seven?"); first factor 11–19, second 3–9 |
| Answer | an on-screen digit keypad (not the system keyboard) |
| On every display | a new random question; the same question cannot be retried |
| Wrong answer | a new question; 3 consecutive wrong answers -> a 30 s wait; the gate is closed during the wait (this is a security delay, not a game timer; it is not visible in the child's HUD) |
| Hint / "I forgot" | none |
| Localization | the question is an ICU key; number words come from the language pack (K17) |
| Accessibility | follows text scaling; the screen reader reads the question (for adults); does not depend on color or sound |
| What the child sees | the gate opens with a "call a grown-up" pictogram; the child understands what it is but cannot get through |

**Gate token (`GateToken`)**

| Field | Rule |
|---|---|
| `scope` | `purchase`, `share`, `import_export`, `settings`, `external_link`, `camera_permission`, `delete_data`, `online` (1.5) |
| Lifetime | 5 min **or** leaving the Parent area **or** the app going to the background (whichever comes first) |
| `purchase` scope | **single-use**; every purchase requires a new gate; it is not inherited from the session |
| `delete_data` scope | single-use + an extra confirmation code (docs/33 §3.12) |
| Other scopes | reusable within the session |
| Online parent area (B3) | while the Parent area is open, light actions in sub-panels (accept/decline/remove/block/unblock a friend, download data, stop online features) do not ask for the token again; **hard-to-reverse** actions (restoring a cloud backup, deleting the account) require a **fresh gate** every time. Report and block do **not** require the gate (a child asking for help is not blocked); unblocking is only possible in the parent area |
| Storage | in memory only; never written to the save, log or analytics |
| Enforcement | commands that require the gate (`settings.relaxations.*`, `iap.purchase`, `share.*`, `import.*`, `export.*`) are rejected by the command validator without a valid token (even if the UI is bypassed) |

**State machine**

```
CLOSED -> ASKING -> (correct) OPEN(scope, 5 min) -> CLOSED
ASKING -> (wrong x1, x2) ASKING(new question)
ASKING -> (wrong x3) COOLDOWN(30 s) -> CLOSED
OPEN -> (background | timeout | exit) CLOSED
```

If the store listing decision is Kids Category / Families, the purchase gate cannot be disabled by any setting (docs/33 §3.2).

### 3.4 Purchase interfaces

**`Iap` (platform layer; two stores, one interface)**

```
interface Iap {
  isAvailable(): Promise<boolean>
  getProducts(ids: ProductId[]): Promise<Result<StoreProduct[]>>
  purchase(id: ProductId): Promise<Result<PurchaseResult>>          // "purchased" | "pending" | "cancelled"
  ownedTransactions(): Promise<Result<OwnedTransaction[]>>          // the store's "currently owned" response
  restore(): Promise<Result<OwnedTransaction[]>>                    // user-initiated; the store may ask for credentials
  finish(txId: string): Promise<Result<void>>                       // iOS: finish; Android: acknowledge
  onUpdate(listener: (t: OwnedTransaction) => void): Unsubscribe    // subscribed as the very first thing at launch
}
type StoreProduct = { id, displayPrice, currencyCode, title, familyShareable }
type OwnedTransaction = {
  productId, txId, originalTxId, purchasedAt,
  state: "purchased" | "pending" | "revoked",
  ownership: "purchased" | "family_shared",
  verified: boolean,                 // was the store signature verified locally
  needsFinish: boolean,
  proof: string                      // iOS: signed transaction (JWS); Android: purchase token. In 1.0 it is only kept
}
```

| Implementation | Note |
|---|---|
| `StoreKit2Iap` (iOS) | §3.5.1 |
| `PlayBillingIap` (Android) | §3.5.2 |
| `FakeIap` (web/development/test) | scriptable: cancel, pending, delayed response, refund, double notification, family sharing, unverified transaction |

**`EntitlementService` (services layer)**

```
interface EntitlementService {
  capabilities(): { serverVerified: boolean, consumables: boolean, subscriptions: boolean }
  has(entitlementId: EntitlementId): boolean            // synchronous; from the cache
  list(): Entitlement[]                                  // synchronous
  status(entitlementId): "active" | "suspended" | "none"
  refresh(reason: "launch" | "resume" | "after_purchase" | "manual"): Promise<Result<RefreshOutcome>>
  purchase(productId: ProductId, gate: GateToken): Promise<Result<PurchaseResult>>
  restore(gate: GateToken): Promise<Result<RefreshOutcome>>
  onChange(listener: (e: Entitlement[]) => void): Unsubscribe
}
```

**`LocalEntitlementService` behavior (1.0)**

| Method | Behavior |
|---|---|
| `capabilities()` | `{serverVerified:false, consumables:false, subscriptions:false}` |
| `has`, `list`, `status` | from the local cache; no network; always works |
| `refresh` | `Iap.ownedTransactions()` -> §3.5.3 reconciliation; with no network `{ok:true, value:{changed:false, source:"cache"}}`; does not block launch |
| `purchase` | without a `GateToken(purchase)`, `denied`; with one, `Iap.purchase` -> verification -> cache -> `finish` |
| `restore` | `Iap.restore()` -> reconciliation |
| `purchase` with a consumable / subscription ID | `unavailable` (not in the catalog anyway; second line of defense) |

Product IDs are the same in both stores and are bound to the `Purchase` definition in content (docs/25, docs/47): the `productId -> entitlementId[]` mapping is content data and does not appear in code.

### 3.5 Store verification and entitlement cache

#### 3.5.1 StoreKit 2 (iOS) — local verification

| Step | Rule |
|---|---|
| Launch | the `Transaction.updates` listener is set up as soon as the app starts (Ask to Buy approval, a purchase on another device and refunds arrive here) |
| Ownership | the `Transaction.currentEntitlements` sequence is read; each item is a verification result |
| Signature | only **verified** (`verified`) results are accepted; an unverified one is ignored + diagnostics record |
| Field checks | `productID` in the catalog; the bundle ID is ours; `revocationDate` empty; product type non-consumable |
| Environment | the production build accepts both production and sandbox transactions (store review and TestFlight use sandbox); the Xcode local environment only in the development build |
| Purchase result | success -> verify -> write the entitlement to the cache -> **then** `finish()`; user cancel -> silent; pending (Ask to Buy) -> "waiting for a grown-up's approval" state, no entitlement granted |
| Family Sharing | `ownershipType = familyShared` is accepted (if the product is open to sharing) |
| Restore | the "Satın alımları geri yükle" ("Restore purchases") button calls `AppStore.sync()` (may ask for credentials); this is not needed on a normal launch |
| Refund / revocation | the transaction arrives in `updates` as revoked or drops out of `currentEntitlements` -> entitlement `suspended` |
| Proof | the signed transaction representation (`proof`) is **not stored** in 1.0: it passes through the bridge and is discarded after delivery (only a digest of the transaction ID goes into the save). In 1.5 it will be carried along with server verification for Pearls (the server verifies the transaction with the store) |
| Passed to JS | only the `OwnedTransaction` summary; verification is done in native code |

#### 3.5.2 Google Play Billing (Android) — local verification

| Step | Rule |
|---|---|
| Connection | `BillingClient` connection; on disconnect it reconnects with exponential backoff; pending purchases enabled |
| Ownership | `queryPurchasesAsync` (one-time products) on every launch and every return to the foreground |
| Signature | the purchase JSON + signature are verified **in native code** with the store public key embedded in the app; anything that cannot be verified is ignored |
| Field checks | the package name is ours; the product ID is in the catalog; state `PURCHASED` |
| Pending | state `PENDING` -> no entitlement granted; "processing" state; when it completes, the listener/re-query unlocks the entitlement |
| Acknowledge | `acknowledgePurchase` **after** the entitlement is written to the cache; if it is not done within 3 days the store refunds -> on failure it is retried on every launch/return to the foreground; `ackState` is tracked in the cache |
| Consumption | `consume` is never called (products are non-consumable) |
| Multiple quantity | off |
| Refund / revocation | the transaction drops out of the query result -> entitlement `suspended` |
| Proof | the purchase token (`proof`) is **not stored** in 1.0: it passes through the bridge and is discarded after delivery. In 1.5 it will be carried along with server verification (Play Developer API) |
| Public key | NOT in the repo: at build time it is written to a `BuildConfig` field from `MINIK_PLAY_PUBLIC_KEY` (environment variable, `local.properties` or `~/.gradle/gradle.properties`). If it is empty in release, verification fails (`unverified`, no delivery); in debug it passes with the package name check and a warning is written |

#### 3.5.3 Reconciliation rules (the same on both platforms)

Input: the store's **successful** "owned" response `S`, the local cache `C`.

| Case | Action |
|---|---|
| In `S`, not in `C` | the entitlement is added (`active`), `finish`/acknowledge is done |
| In `S`, `suspended` in `C` | set to `active` |
| Not in `S`, `active` in `C` | Android/fake: set to `suspended` (refund/revocation; only if the store responded **successfully**). iOS: only if `S` has an explicit `revoked` (`revocationDate`); native code reports revoked transactions separately from `Transaction.all` |
| In `S` but the signature could not be verified | no entitlement granted, **an existing entitlement is not dropped** (e.g. public key missing on Android); if there is an explicit `revoked`, it is still taken back |
| `pending` in `S` | no entitlement granted; a `pending` record is kept |
| Store response **could not be obtained** (no network, error, timeout) | **no entitlement is dropped**; the cache stays valid as is |
| Cache file missing/corrupt/MAC mismatch | the cache is treated as empty; paid content behaves as `suspended` until the store response arrives |

**Cache freshness:** the cache does not expire (G0 decision: the entitlement cache has no expiry); purchased content is not locked because the device is offline. When there is a network, a silent `refresh` runs on every launch and on return to the foreground.

**`suspended` content behavior** (plan §13 item 72, "gentle with placed items"):

- Objects placed on the island, worn pieces and saved Creations **stay and work**.
- In the catalog the related recipes become locked silhouettes; no new copy can be placed and they cannot be added to a new Creation.
- No explanation, price or warning is shown to the child; in the Parent area a "bu paket için satın alma kaydı bulunamadı" ("no purchase record was found for this pack") line and a "geri yükle" ("restore") button appear.

**Edge cases (all automatically tested with `FakeIap`)**

| Scenario | Expected |
|---|---|
| Double tap | a single purchase flow (flow lock) |
| Payment taken, app closed before the response | at launch the listener/query finds the transaction, the entitlement is granted, `finish` is done |
| Response delayed (minutes) | "processing" state; the game is not blocked |
| Ask to Buy / pending | no entitlement; unlocked when approval arrives |
| Cancel | silent return |
| Refund | `suspended` on the next successful query |
| Restore, no purchases | "bulunamadı" ("not found") (Parent area text) |
| Family sharing (iOS only) | entitlement granted |
| Unverified transaction | ignored + diagnostics |
| Acknowledge failed (Android) | retry; before the 3 days run out |
| Same transaction reported twice | no effect since the entitlement is binary |
| New device / restore from OS backup | no cache (not included in backups) -> read from the store at launch |

#### 3.5.4 Server-side verification (1.5 target)

- `purchaseVerify({requestId, platform, proof})` callable Function (docs/40 §3.10). **The wire contract is in one place:** `packages/schema/src/purchase-wire.ts` (Zod); the client (`services-firebase`), the server (`apps/server`) and the fake server (`testkit/fake-server`) use the same schema. `platform`: `appstore | play` (the fake store `fake` does not go to the server: it has no proof). `proof`: iOS = `jwsRepresentation` (three base64url parts); Android = JSON text `{"productId","token","signature"?}` (`token` = Play `purchaseToken`; `signature` is optional, the server asks the Play Developer API as the authoritative source). Response: `{status: delivered | already_delivered | pending | refunded, productId, pearls, balance}`.
- **Client side (only `VITE_ONLINE`; the 1.0 default build is not affected):** the store transaction is verified locally, the entitlement is written and the save is persisted, THEN `proof` is presented to the server from memory (`StoreEntitlements.setVerifier`). `proof` is not written to the save, cache, log or analytics (the 1.0 rule above applies as is). The decision has three values:

  | Decision | When | Local entitlement | Transaction (`finish`/acknowledge) |
  |---|---|---|---|
  | `confirmed` | `delivered`, `already_delivered` | stays | finished |
  | `retry` | no network, timeout, rate limit, store unreachable (`unavailable`), `pending`, account state errors (`no_active_profile`, `not_owner`, `app_check_required`, `consent_required`), request format error (`bad_request*`: a client error must not take away the player's entitlement) | **kept** | not finished; presented again on every launch/return to the foreground |
  | `denied` | `refunded`; `tx_owned_by_other`; invalid proof/product (`bad_jws`, `bad_chain`, `bad_signature`, `bundle_mismatch`, `bad_payload`, `tx_mismatch`, `tx_not_found`, `unknown_product`, `bad_proof`) | not granted / **taken back** (same path as the refund rule: entitlement `suspended`, placed items stay) | not finished; not granted again in the same session |

- **Idempotency:** the client derives `requestId` from the transaction (`pv-` + digest(store, transaction ID, proof)); the same transaction carries the same ID on every re-presentation, and the raw transaction ID and proof are not readable on the wire. The proof goes into the digest: after a refund the signed transaction changes, a new ID comes out, and the server's 24-hour cache does not hide the refund. The server is also unique at the transaction level (`purchases/{store_digest}`); even with a different `requestId` there is no second delivery.
- **Error classes** (`packages/schema/src/wire-errors.ts`; the adapter and the fake server use the same function): `permission-denied` (entitlement/ownership/consent), `invalid-argument` (format and invalid proof), `unavailable` (`store_unavailable`), `resource-exhausted` (`rate_limited`), others `failed-precondition`. The client reads the server reason (`HttpsError.message`) as `ServiceError.detail`.
- iOS: the signed transaction is verified on the server and confirmed with the App Store Server API. Android: the purchase token is queried with the Play Developer API.
- Delivery is idempotent: the key is `originalTxId` / purchase token; the same transaction is not delivered twice (`purchases/{txId}`).
- **Consumables (Pearl pack):** order = store payment -> server verification -> the server writes to the wallet -> only after that does the client finish/consume the transaction. The transaction is not finished before the server response arrives; unfinished transactions are presented again at launch.
- **Refund:** App Store server notifications and Play real-time developer notifications -> entitlement `suspended`; if refunded Pearls were spent, the balance does not go negative, it stays at zero and is not deducted from later earnings (the child is not punished; repeated abuse turns off purchases at the account level).
- **Subscription (Island Club; online plan only, not implemented):** there are no subscriptions in the offline game. If an online-period decision is made, it is designed separately; on cancellation what was earned stays (plan §3.9).
- When an account is linked, a digest of `playerId` is written to the `obfuscatedAccountId` field on Android and the `appAccountToken` field on iOS (transaction-to-profile mapping).

### 3.6 Save integrity

**Layers** (outside in):

| Layer | Purpose | Where |
|---|---|---|
| Atomic writes, multiple snapshots, backups | half-written/corrupt writes | docs/39 |
| `checksum` (SHA-256) | corruption detection | save envelope |
| Command log per-record CRC + chain digest | torn tail detection | docs/39 |
| Zod schema | structural correctness | load |
| Range and reference validation + **quarantine** | impossible single object | load |
| Sanity check | impossible aggregate state | load (1.0: clamp + flag only) |
| `integrity.mac` | tamper indicator | envelope |
| `integrity.counters` | raw data for the sanity checks the server will do in 1.5 | envelope |

**The `integrity` field**

| Subfield | Content |
|---|---|
| `scheme` | `hmac-sha256-v1` |
| `keyId` | `app-1` (for key rotation) |
| `mac` | HMAC-SHA256(K_kayıt, `payload` digest + `playerId` + `seq` + canonical bytes of `counters`) |
| `prevHash` | the `payload` digest of the previous snapshot (continuity chain) |
| `counters` | `playTimeSec`, `sessions`, `cmdTotal`, `cpEarnedTotal`, `coinEarned`, `coinSpent`, `pearlsEarned`, `pearlsSpent`, `inspirationEarned`, `materialsGathered`, `objectsPlacedTotal` |
| `flags` | sticky flags: `clock_rollback`, `os_restore`, `file_restore`, `foreign_import`, `mac_mismatch`, `counter_mismatch`, `quarantine_used`, `clamped`, `rekeyed`, `debug_build` |

**Key:** `K_kayıt = HKDF(K_gömülü, "save-v1")` (key names: `K_kayıt` = save key, `K_gömülü` = embedded key, `K_kap` = container key); for the `.minik` container, `K_kap = HKDF(K_gömülü, "container-v1")` (docs/41 §4.1). `K_gömülü` is embedded in the app and is the same on all installs — because the MAC must be verifiable on another device (import) and, in 1.5, on the server. Consequence: a determined attacker can extract the key and produce a valid MAC. The MAC only makes ordinary file editing visible.

**Rules**

1. A MAC mismatch **does not block loading.** The `mac_mismatch` flag is written; the decision rests with the schema + range + sanity checks.
2. Flags are not shown to the player, do not affect gameplay and are not deleted. Their only consumer in 1.0 is the diagnostics screen (support code).
3. Counters are incremented in the command handlers (single write path); if the balance and the counter difference do not match, `counter_mismatch`.
4. 1.0 behavior on a sanity violation: negative/above-cap currency and materials -> clamped to the range (`clamped`); AS/parcel/building inconsistency -> untouched, only flagged (trying to "fix" the player's island risks corruption).
5. Quarantine: a **single** object/Creation/drawing that fails the schema or range check is removed from the main state and put in its raw form in the `quarantine[]` list; the island loads; the count is visible in Parent area -> Diagnostics; the next app version retries the quarantine at launch (if the bug was ours, it is recovered).
6. Quarantine cap: 200 items (`QUARANTINE_MAX`, docs/39 §3.8) or 1 MB; if exceeded, the oldest items are written to the `corrupt/` dump and dropped from the list.
7. Saves produced in a development build carry the `debug_build` flag; the release build loads them but the flag stays.

### 3.7 Wallet module (`core/wallet`)

| Rule | 1.0 | 1.5 |
|---|---|---|
| Scope | Pearl balance + entitlement list view | same |
| Write path | only the `wallet.earn`, `wallet.spend`, `wallet.refund` commands | commands become server requests; local state is a reflection of the server response |
| Read | selectors | same selectors |
| Source validation | `wallet.earn` only with an earning ID defined in content (achievement, collection page, event) and once per ID | the server applies the same rule |
| Spending undo | 3-min window (`wallet.refund`), only if the cosmetic has not been used yet | on the server |
| Pearls -> Coins | none (plan §3.8) | none |
| Module boundary | the rest of `core` uses the wallet only through its interface; lint: external access to `wallet` internal state is an error | the module implementation changes, the interface does not |

### 3.8 Client hardening

**WebView and app shell**

| Rule | Value |
|---|---|
| Content Security Policy | docs/41 §3.1 rule 2; `object-src 'none'`; `base-uri 'none'`; `form-action 'none'` |
| Remote code | none; all scripts are in the package; no dynamic script loading and no `eval` |
| Navigation | the WebView loads only local content; an external address is **never** opened inside the WebView; links in the Parent area open in the system browser (gate `external_link`) |
| Custom scheme / deep link | **no** registered URL scheme or universal link in 1.0; the only external entry is opening a file (`.minik`, `.minikplan`) and it goes through the gate |
| Native bridge | plugin methods check type and range; methods that take a file path accept only paths under the app data directory (path traversal check) |
| WebView debugging | off in the release build |
| Screen content | no sensitive screens; no screenshot blocking needed |
| Cleartext traffic | off |
| Clipboard | read only when the user presses "Yapıştır" ("Paste"); content is not stored |

**Parser limits** (single table; details in the relevant document)

| Input | Limits | Document |
|---|---|---|
| Blueprint envelope | 64 KB file, 512 KB decompressed, depth 8 | docs/30 §3.6 |
| `.minik` | 24 MB file, 24+8 MB decompressed, depth 16, 20,000 objects | docs/41 §3.6 |
| QR | 8 frames x 1,000 characters; only the `MNK1` prefix | docs/30 §3.4 |
| Name text | grapheme limit, allowed character set | docs/32 §3.5 |
| Drawing | 4,096 bytes, 64x64, palette range | docs/32 §3.8 |
| Store response | schema validation; unknown product IDs are ignored | §3.5 |

All parsers: do not throw exceptions (they return `Result`), do not allocate memory above the cap, and run in a worker thread with a timeout.

**Permissions (minimum set)**

| Platform | Permission | What for | When requested |
|---|---|---|---|
| iOS | camera (1.5+) | QR scanning (friend pairing) | on first scan, behind the gate; not requested in 1.0 (G0) |
| iOS | photos **add only** | saving to the gallery | on first save, behind the gate |
| Android | billing | store | at install (normal permission) |
| Android | camera (1.5+) | QR scanning (friend pairing) | on first scan, behind the gate; not requested in 1.0 (G0) |

Not requested: location, microphone, contacts, calendar, Bluetooth, local network, notifications, tracking (the iOS tracking permission prompt is not shown), advertising ID (on Android the `AD_ID` permission is explicitly removed from the manifest), storage read/write. **Proposal (verified at G10):** if the Android 1.0 build can ship without the `INTERNET` permission (billing works through the store service; the WebView loads local content without a network socket), the permission is not declared — this is the strongest evidence for the "no data leaves" claim. If it does not work, the permission stays and the evidence rests on the network monitoring test.

**Secrets:** the 1.0 package contains no API keys, server addresses or credentials. `K_gömülü` and the store public key are not considered secrets. In 1.5 the Firebase client configuration is public by design; security lies in Rules + App Check; service account keys exist only in the Functions environment.

**Diagnostics and logs:** free text, names, file paths, store proofs and tokens are not written to the log (the docs/43 §3.2 rules also apply to the log). The support code screen shows only counter and state summaries.

**Debug code:** the debug menu, resource generator, time shifter and fault injector are separated by a build flag; CI verifies with a package scan that they are not in the release package (specific symbol names and menu keys are searched for).

### 3.9 Online-period security (1.5 target; structure in docs/40)

| Area | Control |
|---|---|
| Identity | Firebase Auth; parent identity provider (no passwords stored); an anonymous identity is created only after consent |
| Client verification | App Check (iOS App Attest, Android Play Integrity), enforced mode |
| Authorization | Security Rules: default deny, ownership, consent and age band gates, field allowlist |
| Server-authoritative data | written only by Functions: wallet, entitlements, friendships, publishing, the `current` save |
| Rate limits | per endpoint, profile + device + IP buckets; `rate_limited` when exceeded; numbers in docs/29, docs/33, docs/40 |
| Idempotency | `requestId` on every call that creates a document/consumes state (`accountLink`, `syncBegin`, `syncResolve`, `purchaseVerify`, `pairing*`, `parentCode*`, `visitRecord`, `stickerLeave`, `report`); none on naturally idempotent ones (`friendResolve/Remove/Block`, `stickerDismiss`) |
| Input validation | Zod at Functions entry; `core` validators |
| Friendship approval (B3) | EVERY friendship of an under-13 (and of a 13-17 below the country threshold) is approved one by one inside `friendResolve` with verifiable parental consent; `friends` / `friendRequests` are closed to client writes, a profile without consent cannot read requests (docs/29 §3.8) |
| Showcase and Discover (B5) | the audience decision is made ON THE SERVER (`canSee`, `discoverList`); the rules apply the same logic (under-13s cannot see `public`; an unapproved item is not visible to anyone but its owner; curated only `public` + adult-owned, for under-13s only `kidSafe`); photos: JPEG magic bytes + EXIF/IPTC/comment ban + size/edge limit + always human-reviewed; no score/ranking/vote fields (schema `.strict()`); reactions closed to the client (docs/29 §3.11.1) |
| Retention and scheduled deletion (U-03, B5) | primary: `cleanupDaily` + `processDeletionsHourly` (docs/33 §3.11.1 table); safety net: Firestore TTL `expireAt` + Storage lifecycle (`storage-lifecycle.json`, applied manually); orphan file scan; alarm for deletions older than 60 days; time-advancing test in the emulator |
| Pairing tokens | 128-bit random, short-lived, single-use; no identity in the QR (docs/29 §4) |
| Visit/deep link tokens | unguessable, revocable (plan §13 item 88) |
| Abuse | account age requirements, report weights, enforcement ladder (docs/33) |
| Cost protection | Function concurrency cap, budget alarm, `online.enabled` kill switch |
| Observability | access and admin logs; field restriction in the review tool; no personal data written to logs |
| Backup and recovery | Firestore point-in-time recovery + Storage versioning; drill before G14 |
| Secret management | Functions secret store; no secrets in the repo (scanned in CI) |

### 3.10 Apple Kids Category / Google Families compliance list

This list is a design check. Policy texts change; before a release candidate it is re-verified line by line against the **current** texts (docs/64).

**Common requirements**

| # | Requirement | How the design meets it | Evidence / test |
|---|---|---|---|
| 1 | No third-party ads | no ad SDK (K5) | package scan |
| 2 | No third-party analytics / tracking | no SDKs at all in 1.0; events only go to a local ring buffer (docs/43) | package scan + network monitoring |
| 3 | Personal data and device identifiers are not sent to third parties | no data is sent; the advertising ID is not read; the permission is not in the manifest | network monitoring; permission list |
| 4 | Links that leave the app are behind the parent gate | all external links only in the Parent area, with the `external_link` gate, in the system browser | Playwright: 0 external links on child surfaces |
| 5 | Purchase opportunities are behind the parent gate | the store only in the Parent area; a single-use gate for every purchase; no prices/offers in the HUD | Playwright + manual |
| 6 | Privacy policy | in the app (local copy) and on the store page; plain language | release list |
| 7 | Age-appropriate content | no violence, no horror, no gambling mechanics, no loot boxes | age rating questionnaire |
| 8 | Compliance with laws for children (COPPA, GDPR, KVKK (the Turkish Personal Data Protection Law)) | 1.0: no data collected; 1.5: docs/33 §3.10 | legal review (1.5) |
| 9 | No unnecessary permissions | §3.8 minimum set; no location | manifest file review |
| 10 | No deceptive/pressuring design | no timed offers, "only a few left", guilt notifications or forced sharing | design review |
| 11 | Account/sign-in not mandatory | no account in 1.0; in 1.5 optional and the parent's | — |
| 12 | Sharing features under parental control | the system share sheet is behind the gate | Playwright |
| 13 | User content not visible to others (1.0) | no server; UGC stays on the device | network monitoring |
| 14 | Notifications | none in 1.0; permission not requested | manifest file |

**Apple-specific**

| # | Requirement | How it is met |
|---|---|---|
| A1 | The parent gate must not be easy for a child to pass and must be random | §3.3: multiplication in words, a new question every time |
| A2 | Privacy nutrition label | "Data Not Collected" (1.0); updated per the inventory in 1.5 |
| A3 | Privacy manifest file and "required reason API" declarations | declarations for the APIs used by Capacitor and the plugins; tracking field empty |
| A4 | Tracking permission prompt | not shown; no tracking is done |
| A5 | In-app purchases only through the store system | StoreKit 2; no external payment link |
| A6 | "Satın alımları geri yükle" ("Restore purchases") present | in the Parent area |
| A7 | Family Sharing | non-consumable products open to sharing (decision in docs/25) |
| A8 | Age rating | 4+ target; questionnaire answers in docs/64 |
| A9 | The category choice is binding | if Kids Category is chosen, later updates must also follow the rules; the 1.5 online features were designed under this constraint (docs/33 §3.9). Listing decision: plan §15 question 6 |

**Google-specific**

| # | Requirement | How it is met |
|---|---|---|
| G1 | Target audience and content declaration | age groups that include children are selected; the Families Policy applies |
| G2 | Data safety form | "no data collected / shared" (1.0) |
| G3 | The advertising ID and persistent device identifiers are not transmitted from children | not read; the `AD_ID` permission is removed |
| G4 | SDKs used must be suitable for use in child-directed services | 1.0: no SDKs other than Play Billing; 1.5: Firebase components are verified one by one for policy compliance, Analytics is not added (docs/43 §3.9) |
| G5 | Billing only through Play Billing | yes |
| G6 | Content rating questionnaire (IARC) | docs/64 |
| G7 | The location permission is not requested in a child-directed app | not requested |
| G8 | Auto backup content | no personal data; only the game save (docs/41 §3.8) |

**Mixed audience (ADR 0010, B2):** the proposal is the App Store general category + age rating 4+ (not Kids Category) and the Google Play target audience "mixed" (the Families policy applies); the final decision is with the product owner. If Kids Category is chosen, `audienceMode = "kids"` (`VITE_AUDIENCE_MODE=kids` + server `MINIK_AUDIENCE_MODE=kids`) applies the under-13 rules to all users: the age screen is skipped, verifiable parental consent (VPC) is required, closed-set nicknames, no `public`. In the default "Yakında" ("Coming soon") build the age screen never appears (`e2e/yakinda.spec.ts`, `network.spec.ts`; the online layer and its panels are not loaded except with `VITE_ONLINE=1`). The category choice is binding (A9): the server behavior of both modes is tested with `age-policy` and `age-consent.test.ts`.

**What changes the list in 1.5:** data collection declarations (account, consent, snapshot), questionnaire answers on UGC and interaction between users, the parental consent mechanism, the moderation and report path declaration. Each is re-marked at the G14 gate.

### 3.11 Dependencies and supply chain

- The lockfile is in the repo; versions are pinned; no automatic minor version upgrades.
- A new runtime dependency requires an ADR: what it does, whether it uses network APIs, its license, its maintenance status.
- CI: known vulnerability scan, license scan, package size, network API string scan.
- Native plugins (billing, file, share, haptics) are kept to a minimum; their source code has been reviewed.
- Build signing keys are not in the repo; store signing services are used.

### 3.12 Incident response (summary; handbook in plan §13 item 104)

| Incident | First action in 1.0 |
|---|---|
| Widespread save corruption | patch with expedited store review; support reply template: steps to restore from backup |
| Purchase outage | verify the store status; the app already works with the cache; support template |
| Policy violation notice (store) | verify the violated clause, patch, appeal |
| Security vulnerability report | support address; assessment within 72 hours; patch |
| (1.5) suspected data breach | `online.enabled = false`; scope assessment; legal notification deadlines (docs/33 §3.10) |

There is no remote kill switch in 1.0 (plan §14); every fix is a store update. That is why a rehearsal of expedited review is on the release checklist.

---

## 4. Data

```json
{
  "EntitlementCache": {
    "schemaVer": 1,
    "items": [
      {
        "entitlementId": "ent.iap.deco.seaside_01",
        "productId": "iap.deco.seaside_01",
        "source": "app_store | play_store | fake",
        "txId": "…", "originalTxId": "…",
        "ownership": "purchased",
        "state": "active | suspended | pending",
        "ackState": "done | needed",
        "verifiedAt": 0,
        "proof": "<signed transaction or purchase token>"
      }
    ],
    "lastStoreSyncAt": 0,
    "mac": "<HMAC, with a key derived from installSalt>"
  },
  "Integrity": {
    "scheme": "hmac-sha256-v1",
    "keyId": "app-1",
    "mac": "…",
    "prevHash": "…",
    "counters": {
      "playTimeSec": 21600, "sessions": 41, "cmdTotal": 18233, "cpEarnedTotal": 2140,
      "coinEarned": 48200, "coinSpent": 45100, "pearlsEarned": 35, "pearlsSpent": 20,
      "inspirationEarned": 3100, "materialsGathered": 5230, "objectsPlacedTotal": 1980
    },
    "flags": ["os_restore"]
  },
  "QuarantineEntry": {
    "kind": "object | creation | drawing | plan",
    "reason": "schema | out_of_range | bad_reference",
    "raw": "<MessagePack bytes, base64>",
    "fromSaveVersion": 2,
    "at": 0
  },
  "GateToken": { "scope": "share", "issuedAt": 0, "expiresAt": 0, "nonce": "…", "singleUse": false }
}
```

- The `EntitlementCache` file is under `minik/device/`: it is **not included** in the OS backup or in the `.minik` export; the MAC key is derived from `installSalt` (bound to the device; a cache copied to another device is invalid).
- `Integrity` is part of the save envelope (docs/39, docs/47); it is carried in the `PRIV` section (docs/41 §4.2).
- `GateToken` is never written anywhere; it is only an in-memory type definition.
- The `proof` field is not written to the log or analytics.

---

## 5. Error cases

| Case | Cause | Prevention | Detection | Recovery |
|---|---|---|---|---|
| Store unreachable | no network, service outage | launch does not wait for the store | `Iap` `offline`/`timeout` | cache valid; the store screen shows what is owned |
| Purchase interrupted | app closed, network dropped | listener set up at launch; `finish` after the entitlement | launch reconciliation | entitlement granted, transaction finished; no double delivery |
| Pending purchase | Ask to Buy, delayed payment | `pending` state | store state | automatic when approval arrives |
| Unverified transaction | tampering, store error | local signature check | `verified = false` | ignored; diagnostics; "geri yükle" ("restore") in the Parent area |
| Acknowledge could not be done | network | retry on every launch/return to the foreground | `ackState = needed` | completed within 3 days; if not, the store refunds and the entitlement becomes `suspended` |
| Corrupt cache | file corruption, copying | MAC | load | treated as empty; refresh from the store; `suspended` behavior until then |
| Content after a refund | refund | reconciliation | successful query | `suspended`; placed items stay |
| Wrong `suspended` | the store response came back incomplete | only a **successful and complete** response can drop entitlements; absence confirmed over 2 consecutive successful queries | 2nd query | comes back with "geri yükle" ("restore") |
| Gated command without a gate token | UI bug | command validator | `denied` counter | command dropped; diagnostics |
| Gate answered wrong repeatedly | a child is trying | wait | counter | 30 s wait; the game continues |
| MAC mismatch | editing, cross-version bug | — | load | flag; loading continues |
| Counter inconsistency | bug or editing | single write path | load | flag |
| Quarantine full | widespread corruption | cap | counter | oldest go to the dump; "contact support" suggestion in the Parent area |
| Parser timeout | huge/corrupt input | caps + worker | timeout | input rejected; worker terminated |
| Native bridge error outside WebGL/context | plugin exception | plugin wrapper returns `Result` | error code | the feature is off for that session; the game continues |
| Debug code in release | build error | CI package scan | scan | build rejected |
| (1.5) App Check failed | incompatible device | — | `denied` | online off; local play continues |
| (1.5) Server verification delayed | network, store API | the transaction is not finished | pending transaction list | presented again at launch; for non-consumables the local entitlement is already active |
| (1.5) Rate limit | heavy use / attack | client-side batching | `rate_limited` | backoff |

---

## 6. Tests and acceptance criteria

**Contract tests**

| ID | Criterion |
|---|---|
| IAP-C01 | `has`/`list`/`status` are synchronous and answer correctly even while the store is unreachable |
| IAP-C02 | `purchase` without a valid `GateToken(purchase)` is `denied`; a token cannot be used a second time |
| IAP-C03 | No entitlement is dropped while the store response is an error |
| IAP-C04 | `finish` is not called before the entitlement is written to the cache (order check) |
| IAP-C05 | 12 of the §3.5.3 edge cases are green with `FakeIap` |
| IAP-C06 | An unverified transaction grants no entitlement |
| IAP-C07 | With a `suspended` entitlement, placed objects stay in the state; a new place command is `denied` |
| IAP-C08 | The cache counts as empty if it was MAC'd with another `installSalt` |
| IAP-C09 | Consumable/subscription products are `unavailable` in 1.0 |
| IAP-C10 | (fake server) a single delivery when the same transaction is presented twice |
| IAP-C11 | (fake server) for a consumable, the transaction is not finished before server approval arrives |
| SEC-C01 | Every gated command is `denied` without a token (command catalog scan: the gated command list and the test list match one to one) |
| SEC-C02 | `GateToken` is invalid after going to the background and after 5 min |
| SEC-C03 | 3 wrong answers -> the gate does not open for 30 s |
| SEC-C04 | A save with a corrupt MAC loads and is flagged `mac_mismatch` |
| SEC-C05 | Negative/above-cap currency is clamped and flagged `clamped` |
| SEC-C06 | An invalid single object is in quarantine; the rest of the state is byte-equal |
| SEC-C07 | A non-command write to the `wallet` state is a lint/build error |
| SEC-C08 | `integrity.counters` increments correctly for every command type (command catalog scan) |

**Fuzzing and property-based tests**

- All parsers (Blueprint envelope, `.minik`, QR assembler, name filter, drawing decoder, store response): random and structure-aware corrupted inputs; criterion: no exceptions, no allocation above the cap, a result within the timeout.
- After random command sequences: balance = earned - spent (each currency); resources cannot be negative (plan §9 invariants).

**Static and package checks (CI)**

| Check | Criterion |
|---|---|
| Network API and remote address scan | docs/41 OFF-C04/C05 |
| Raw HTML rendering | 0 uses (Svelte `{@html}` and equivalents are a lint error) |
| Debug symbols | 0 in the release package |
| Permission manifest | matches the §3.8 table one to one; anything extra is a build error |
| Dependency vulnerabilities | 0 high/critical |
| Secret scan | 0 in the repo and in the package |
| CSP | the policy in the package matches §3.8 one to one |

**Store tests (real environment, G10)**

- iOS sandbox and TestFlight: purchase, cancel, Ask to Buy, refund (sandbox refund request), restore, Family Sharing, a purchase made on another device showing up.
- Android license test accounts: purchase, cancel, slow payment (pending), refund, restore, acknowledge delay (with airplane mode), reinstall.
- On both platforms: owned content can be used in airplane mode.

**Child play test (gate):** 5 children aged 4–6 and 5 children aged 7–9; criterion: none of them gets through the gate in 3 minutes; 5 of 5 adults get through in 15 seconds.

**Acceptance criteria (1.0)**

1. IAP-C01–C09, SEC-C01–C08 green; store tests complete on both platforms (plan G10).
2. 0 crashes in fuzzing runs.
3. Network monitoring: 0 requests from the app process other than store/OS (docs/41 OFF-C07).
4. Kids Category / Families list (§3.10) fully checked; evidence linked to docs/64.
5. Accepted risks (T1, T2, T3, T20) written in an ADR.

**Acceptance criteria (1.5, G14)**

1. IAP-C10–C11 and docs/40 rule tests green on the real backend.
2. External security review (Security Rules + Functions) done, findings closed.
3. Refund notification tried end to end (both stores).
4. Kill switch drill (docs/33 §6).

---

## 7. Dependencies

| Document | Relationship |
|---|---|
| docs/25 | product catalog, `Purchase` definitions, spending limit, undo window, Family Sharing decision |
| docs/39 | save envelope, atomic writes, log, where the quarantine sits in the save |
| docs/40 | server structure, Security Rules, App Check, wallet creation, sanity validator |
| docs/41 | airplane mode rules, container MAC, `device/` directory, OS backup |
| docs/30, docs/32 | parser limits, name filter |
| docs/33 | Kid Mode settings, purchase gate lock, legal compliance, deletion |
| docs/29 | pairing tokens, friendship safety |
| docs/43 | log/analytics data rules |
| docs/24 | sanity constants (earning rates, caps) |
| docs/46 | platform layer (`Iap`), command validator, lint rules |
| docs/47 | `Integrity`, `EntitlementCache`, `QuarantineEntry` schemas |
| docs/49, docs/51 | `FakeIap`, fault injector, fuzzing infrastructure |
| docs/64 | release checklist, store forms, age rating |

---

## 8. New constants (proposal)

| Constant | Value | Note |
|---|---|---|
| Gate question | (11–19) x (3–9), in words | verified with the child play test |
| Gate wrong-answer limit / wait | 3 / 30 s | — |
| Gate session | 5 min or background or exit | same as docs/30 |
| `purchase` and `delete_data` scopes | single-use | — |
| Gate test criterion | child: 0 passes in 3 min; adult: 15 s | — |
| Entitlement cache freshness | no expiry; silent refresh on every launch while online | closed at G0 (plan §13 item 79) |
| Refund confirmation | absence over 2 consecutive successful queries | prevents wrong suspension; verified against store behavior |
| Acknowledge deadline (Android) | 3 days (store rule) | plan §7.5 |
| Subscription offline validity (1.6) | 7 days | to be reconciled with docs/25 |
| `integrity` schema | `hmac-sha256-v1`, `keyId = app-1` | — |
| Quarantine cap | 200 items or 1 MB | same as docs/39 `QUARANTINE_MAX` |
| Parser timeout | Blueprint 2 s, `.minik` 10 s | measured on device |
| Pairing/link token | 128 bits | 1.5 |
| Vulnerability report assessment time | 72 hours | — |
| Android 1.0 without the `INTERNET` permission | proposal; verified at G10 | if not possible, the permission stays |
