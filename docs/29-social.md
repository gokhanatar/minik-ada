# 29 — Social

> Scope: **1.0** = serverless; bundled sample islands + read-only visit mode + browsing an imported snapshot + the `SocialService` interface and `LocalSocialService`. **1.1–1.2** = no changes (new sample islands may arrive as content). **Online (1.5)** = parental consent, child profiles, side-by-side QR friendship, remote read-only visits, 8 preset stickers. **1.6** = submission-based challenges and public discovery (closed to child profiles). **2.0** = a shared parcel for friends (mentioned in this file only as a boundary).

---

## 1. Purpose and principles

The social layer's job is to give the player the feeling that "other people are building too, and mine is worth seeing". It is not there to create competition, chat or follower pressure.

1. **A hard line.** In 1.0 not a single byte reaches another player over the network. Everything under the "1.5 target design" headings in this file is a design contract; in 1.0 only the interface, the data schema and the contract tests exist.
2. **Visits are always read-only.** A visitor cannot make any persistent change on the host's island and cannot reach the host directly (no messages, requests or calls).
3. **Asynchronous.** A visit means browsing the island's snapshot (`IslandSnapshot`, docs/41); the host does not need to be online, and "online now" is never shown.
4. **Communication = preset stickers.** Free text and chat do not exist in any release.
5. **No strangers.** Friendships are formed only through physical proximity (side-by-side QR) or a code entered by a parent. There is no search, no suggestions, no "friend of a friend" list.
6. **Off by default.** No online feature turns on without the parent gate + verifiable parental consent; when switched off, the game works in full.
7. **No penalties, no counters.** Visit counts, follower counts and like rankings are never shown. Stickers appear as small objects found on the island, not as numbers.
8. **The same code path.** The local visit mode in 1.0 and the remote visit in 1.5 use the same `VisitSession` code; the only difference is where the snapshot comes from.

---

## 2. Decisions

| Decision | Consequence in this file |
|---|---|
| K0 | No server, accounts, friends or remote visits in 1.0. `SocialService` = `LocalSocialService`. |
| K10 | Asynchronous, read-only visits; preset reactions; no free chat. In 1.0 only external sharing (docs/30). |
| K11 | In 1.5, published UGC and sticker records are server-authoritative; the client only sends requests. |
| K12 | The online target is Firebase: friend/visit/reaction documents in Firestore, snapshots in Cloud Storage (docs/40). |
| K14 | 1.0 does not ask for age; everyone is protected as a child. In the online era the account belongs to the parent. |
| K15 | No waiting during visits, no "come back tomorrow" mechanic, no time-limited rewards. |
| K18 | The visit, add-friend and leave-sticker flows can be completed without text (except the parent area, which is deliberately text-based). |
| K19 | Stickers are not emoji; they are original pictograms produced with `tools/icon-forge`. |
| Plan §3.12 | Privacy default: the island is visible to friends only. Being public is an explicit choice; child profiles do not have that choice. |
| Plan §7.10 | The service interface, the `Friend/Visit/Reaction/visibility` schemas, the disabled World sub-tabs and the fake-server contract tests are written in 1.0. |

---

## 3. Rules and flows

### 3.1 Scope line

| Feature | 1.0 | 1.5 | 1.6 | 2.0 |
|---|---|---|---|---|
| Browsing bundled sample islands | yes | yes | yes | yes |
| Browsing an imported `.minik` snapshot | yes (import behind the parent gate) | yes | yes | yes |
| Read-only visit mode (`VisitSession`) | yes | yes (a transport layer is added) | yes | yes |
| Taking photos during a visit | yes | yes | yes | yes |
| Saving a published Blueprint during a visit | yes (Blueprints on sample islands) | yes | yes | yes |
| Friend list | no (empty schema) | yes | yes | yes |
| Side-by-side QR friendship | no | yes | yes | yes |
| Friendship via parent code | no | yes | yes | yes |
| Leaving / finding stickers | no | yes | yes | yes |
| Online parental consent flow | no | yes | yes | yes |
| Weekly theme showcase (not a contest: no scores/rankings, docs/28 §3.7.1) | no (local theme, docs/28) | yes (B5, `online.challenge`; children: with friends + curated) | yes (`public` audience for verified adults) | yes |
| Discover (approved only; no search, browse by category) | no | yes (B5, `online.discover`: under-13 sees only curated "suitable for children" content + friends' Blueprints) | yes (`public` approved + curated) | yes |
| Shared parcel (building permission for friends) | no | no | no | yes |

In 1.0 the World tab (appears at AS 8) shows three items: **Sample Islands**, **Blueprint code import/export** (docs/30), **Weekly theme** (docs/28). The Friends, Visit, Challenge and Map sub-tabs are written as components; because the `social.friends`, `social.visit_remote`, `social.challenge` and `world.map` flags are off, they are never added to the DOM (not even shown as locked silhouettes; a child is never promised something they cannot reach).

### 3.2 Sample islands (1.0)

| Rule | Value |
|---|---|
| Count | 6 bundled islands (in the content pack, `content/world/samples/`) |
| Format | `.minik` container, `kind: "island_snapshot"` (docs/41 §4.2); the same loader as the player's save |
| Size | at most 200 KB per island |
| Content rule | Uses **free content only**. A sample island containing parts from a paid bundle fails the content validator (no selling to children through a showcase). |
| Variety | The 6 islands show 6 different island shapes and 6 different dominant Affinities: a small starter island (AS 6 level), a garden island, a music island, a science island, a seaside town, a Master-level showcase island |
| Saveable Blueprints | 2–3 Blueprints per island are `publishable: true`; the visitor can save them to their Blueprint shelf |
| First encounter | a boat docking at the shore during minutes 45–60 of the first 60 minutes (docs/61); tapping it goes to the first sample island; skippable. This moment is independent of the World tab (the tab appears at AS 8). |
| Reward | first visit: explorer Affinity XP + an Island Notebook discovery entry. No reward for repeat visits (so it does not become a grinding surface). |
| Updates | new sample islands only via store updates (1.0–1.x); in 1.5 the same format via `RemoteContentService` (docs/41). |

### 3.3 Read-only visit mode (`VisitSession`)

**State machine**

```
IDLE
  -> LOADING        (source: sample | imported | remote)
LOADING
  -> VALIDATING     (container + schema + budget; the same validator as docs/41 §3.6)
VALIDATING
  -> REJECTED       (reason pictogram + go back)
  -> ENTERING       (boat animation, 2–4 s, skippable)
ENTERING -> ACTIVE
ACTIVE
  -> PHOTO          (photo mode, docs/31)
  -> PLAN_PREVIEW   (published Blueprint card)
  -> STICKER_PICK   (only for remote + if permitted)
  -> LEAVING
LEAVING -> IDLE     (the player's own island is re-instantiated)
```

**Rules**

1. `VisitSession` is a state tree **separate** from the player state. The player's `Island` state stays in memory while the render side is released (chunks and baked meshes are left to the LRU). The only things written to the player's save during a visit are the visit record (`Visit`) and saved Blueprints.
2. The set of valid commands during a visit is a closed list: `visit.move`, `visit.emote`, `visit.photo`, `visit.save_plan`, `visit.leave_sticker`, `visit.exit`. Every other command is rejected with `denied` on the command path (the UI has no button for them anyway; this is the second line of defense).
3. The Build button, catalog, inventory and undo/redo are hidden. On the HUD: go back (boat icon), camera, sticker (remote only), Blueprints (if any).
4. The visitor's character walks around the island and can use interaction points (sits down, swings on a swing). No resources are gathered, no CP/Inspiration/Coins are earned, quests do not progress (one exception: the "visit a sample island" tutorial step).
5. The host's character appears with its snapshot appearance as a resident performing idle behavior. Residents and animals in the snapshot roam using the cheap simulation model (docs/20); they do not make requests.
6. Time of day: starts at the phase recorded in the snapshot; the visitor can use the Sky Dial only in photo mode.
7. Budget: the visited island is processed according to the budget of the visitor's **device tier**. If its Detail Points exceed the device cap, the distant representation layer kicks in earlier (docs/37); the visit is not rejected.
8. Missing assets (newer content version, a bundle the visitor does not own): the visitor **sees** them even without the entitlement (seeing requires no entitlement; the asset pack is bundled in the app). An asset that does not exist in the app at all -> remap -> legacy mesh -> gray placeholder (the plan §4.9 order).
9. If the snapshot's `contentVersion` is newer than the app: REJECTED, "update" pictogram (the store link only in the parent area).
10. Leaving a visit is possible at any time with a single tap. If the app goes to the background, the visit session may be dropped from memory; on return the player opens on their own island (nothing is lost, because a visit has no persistent state).
11. Local labels (zone names, outfit set names, backup names; docs/32 §3.1) are not in the snapshot; the visitor cannot see them.

**Text visible during a visit:** the island name and creation names appear as text only if their `nameStatus` is acceptable (docs/32 §3.6); otherwise the emblem is shown. If the visitor's device is in Kid Mode, text is always replaced by the emblem.

### 3.4 Browsing an imported snapshot (1.0)

When a `.minik` file is imported (docs/41 §3.5), the parent sees two options: **Visit** and **Restore to this device**. If "Visit" is chosen, only the file's `snapshot` section is read and `VisitSession` starts with the `imported` source. The file is added to the "Visited islands" shelf (at most 12 islands, the oldest drops off; the shelf is not part of the save, it lives in the cache directory).

This flow is the serverless "I saw my friend's island" experience of 1.0 and a full rehearsal of the 1.5 remote visit.

### 3.5 `SocialService` interface

Common types (same as docs/46): `Result<T> = { ok: true, value: T } | { ok: false, error: ServiceError }`, `ServiceError = { code, retryable, detail? }`, the `code` set: `unavailable | offline | timeout | denied | invalid | conflict | rate_limited | not_found | consent_required | internal`.

```
interface SocialService {
  capabilities(): SocialCapabilities            // synchronous, never fails
  // Sample and imported islands (works in 1.0)
  listSampleIslands(): Promise<Result<IslandCard[]>>
  listVisitedImports(): Promise<Result<IslandCard[]>>
  openSnapshot(ref: SnapshotRef): Promise<Result<IslandSnapshotHandle>>
  // Friendship (1.5)
  listFriends(): Promise<Result<Friend[]>>
  createPairingToken(): Promise<Result<PairingToken>>
  redeemPairingToken(payload: string): Promise<Result<PairingPreview>>
  confirmPairing(pairingId: string, confirmGlyphs: EmblemGlyphId[]): Promise<Result<FriendRequest>>
  createParentCode(): Promise<Result<ParentCode>>
  redeemParentCode(code: string): Promise<Result<FriendRequest>>
  listPendingRequests(): Promise<Result<FriendRequest[]>>
  resolveRequest(requestId: string, decision: "approve" | "decline"): Promise<Result<void>>
  removeFriend(friendId: PlayerId): Promise<Result<void>>
  blockPlayer(playerId: PlayerId): Promise<Result<void>>
  // Visits and stickers (1.5)
  getFriendIsland(friendId: PlayerId): Promise<Result<IslandCard>>
  recordVisit(target: SnapshotRef): Promise<Result<Visit>>
  leaveSticker(input: StickerInput): Promise<Result<Reaction>>
  listReceivedStickers(sinceCursor?: string): Promise<Result<Page<Reaction>>>
  dismissSticker(reactionId: string): Promise<Result<void>>
  // Visibility (1.5)
  getVisibility(): Promise<Result<IslandVisibility>>
  setVisibility(v: IslandVisibility): Promise<Result<void>>
  // Blueprint publishing (1.5, B4; docs/30 §3.9.1)
  publishPlan(input: { file: Uint8Array }): Promise<Result<{ planId: string }>>
  listPublishedPlans(): Promise<Result<PublishedPlan[]>>     // your own publications: pending / published / rejected
  listFriendPlans(): Promise<Result<PublishedPlan[]>>        // friends' APPROVED Blueprints only
  unpublishPlan(planId: string): Promise<Result<void>>
  // Events
  onChange(listener: (e: SocialEvent) => void): Unsubscribe
}

type SocialCapabilities = {
  samples: boolean; imports: boolean;
  friends: boolean; visitRemote: boolean; stickers: boolean;
  challenge: boolean; discovery: boolean   // B5: challenge = weekly showcase (online + friends consent), discovery = Discover (any granted consent)
}
type SnapshotRef =
  | { source: "sample", id: ContentId }
  | { source: "imported", localId: string }
  | { source: "remote", ownerId: PlayerId, snapshotVer: number }
```

**`LocalSocialService` behavior (1.0)**

| Method | Behavior |
|---|---|
| `capabilities()` | `{samples:true, imports:true, friends:false, visitRemote:false, stickers:false, challenge:false, discovery:false}` |
| `listSampleIslands` | 6 cards from the content manifest; no network; always `ok` |
| `listVisitedImports` | the cards on the cache shelf |
| `openSnapshot(sample / imported)` | reads the file, runs it through the docs/41 validator, returns an `IslandSnapshotHandle` |
| `openSnapshot(remote)` | `{ok:false, error:{code:"unavailable", retryable:false}}` |
| `listFriends`, `listPendingRequests`, `listReceivedStickers` | `{ok:true, value: []}` (empty list; the UI draws the empty state) |
| all remote methods that change state | `{ok:false, error:{code:"unavailable", retryable:false}}`; resolves **immediately**, never hangs, never throws |
| `recordVisit(sample / imported)` | writes a local `Visit` record (via a command), `ok` |
| `getVisibility` | `{ok:true, value:"private"}` |
| `setVisibility` | `unavailable` |
| `onChange` | subscribes; never emits an event |

UI rule: no component asks "are we online"; components only read `capabilities()`. While `friends:false`, the Friends sub-tab is never built.

### 3.6 Turning on online features: the parental consent flow (1.5 target)

The only entry point is **Parent area -> Online features**. The child's HUD has no button, badge or nudge leading to these features.

| Step | Screen | Rule |
|---|---|---|
| 1 | Parent gate | docs/42 §3.3. No next step until it is passed. |
| 2 | Direct notice | On a single screen, in plain Turkish: what data is collected (nickname IDs, emblem, island snapshot, friend list, stickers), what for, who sees it, how long it is kept, how it is deleted. Link to the privacy policy. "Kabul ediyorum" ("I agree") is not pre-checked. |
| 3 | Age band declaration | The parent selects the child's age band: `under_13`, `13_15`, `16_17`, `adult`. No date of birth is collected. Choosing `adult` means "this profile is mine" and still requires the verification in step 5. |
| 4 | Parent account | Firebase Auth: Sign in with Apple / Sign in with Google / email link. The account **belongs to the parent**. The guest (anonymous) identity is linked to this account; `playerId` does not change (docs/40 §3.2). |
| 5 | Verifiable parental consent (VPC) | Method: a card verification transaction through a certified VPC provider, or an equivalent accepted method. The "email plus" method is **not enough** (content will be shown to third parties). The method is finalized by a legal review before 1.5 (docs/33 §3.10). |
| 6 | Feature toggles | Each one separate, all off by default: (a) cloud save, (b) friends and visits, (c) receiving stickers, (d) Blueprint publishing (to friends only). While (b) is off, (c) and (d) cannot be selected. |
| 7 | Child profile | Nickname via the word picker (adjective + noun, docs/32 §3.4) + emblem (3 pictograms). There is **no** field for real name, photo, location or date of birth. |
| 8 | Consent record | A `ConsentRecord` is written (docs/33 §4); a summary + a one-tap revocation link is sent to the parent's email. |
| 9 | Done | An "Çevrim içi: açık" ("Online: on") row and the state of each toggle in the parent area. On the child's side, the Friends sub-tab appears in the World tab. |

**Mixed audience (ADR 0010, code B2):** step 3 (age band declaration) and step 5 (VPC) above vary by age band; details in `docs/backend/parental-consent-vpc.md` §3 and §9.

- **Neutral age screen:** shown the first time an online feature is turned on (the real flow; not on the "Yakında" ("Coming soon") placeholder). Non-leading: no default age and no hint; an age number wheel (large digits + counting dots for 4+ children). Only the age band (+ coarse country) is written to the device; no date of birth is kept. Skipped if `audienceMode = "kids"`. Changing it is behind the parent gate.
- **Under 13:** step 5 is mandatory (VPC). **Adult:** their own consent instead of step 5, on a single screen with scopes (`self_adult`). **13-17:** one or the other depending on the country threshold.
- Step 4 (parent account) order: guest identity -> profile (`accountLink`) -> `consentRequest`; the parent identity is linked afterwards.

**Consent state machine**

```
none -> pending_verification -> granted -> revoked
granted -> reconsent_required   (the policy version changed materially)
reconsent_required -> granted | revoked
```

- If `pending_verification` is not completed within 7 days, the record is deleted and returns to `none`.
- While `revoked` or `reconsent_required`, all online capabilities drop out of `capabilities()`; the game continues in full locally; the snapshot on the server is closed to visitors.
- Revocation can be done in two places: the parent area (in the app) and the link in the email (even if the app has been deleted).
- Consent is tied to the **profile**, not the person; one parent account can hold several child profiles (at most 4), each with its own consent and its own toggles.

### 3.7 Child profile (1.5 target)

| Field | Rule |
|---|---|
| Nickname | two IDs from the word picker (`adjId`, `nounId`); no free text; the server stores IDs, not text, and every client displays them in its own language |
| Emblem | 3 pictograms + background color (docs/32 §3.3) |
| Character appearance | the character in the snapshot; there is no concept of a profile photo |
| Visibility | approved friends only; the `public` option does not exist for child profiles, neither in the UI nor in the rules |
| Searchability | none; the profile appears in no list, shelf or search |
| Uniqueness | nicknames are not unique (uniqueness pressure produces numbers/suffixes); friends recognize each other by emblem + nickname + character |
| Changing | nickname/emblem changes are behind the parent gate, at most 3 times in 30 days (to limit impersonation and confusion) |

### 3.8 Friendship (1.5 target)

**Path A — side-by-side QR pairing**

| Step | Device A | Device B |
|---|---|---|
| 1 | Friends -> "Add friend" -> shows a QR code (`PairingToken`, valid for 120 s, single-use) | Friends -> "Add friend" -> "Scan" (camera permission is requested on first use, behind the parent gate) |
| 2 | waits | the QR is read -> `redeemPairingToken` -> A's emblem + nickname + character appear |
| 3 | B's emblem + nickname appear; a 3-pictogram **pairing mark** appears on screen | the same 3 pictograms appear |
| 4 | the child selects, in order, the 3 pictograms shown on B's screen on their own screen (`confirmPairing`) | waits |
| 5 | the `FriendRequest` becomes `pending_parent` for both sides | same |
| 6 | parent gate -> approval (immediately or later, from "pending friendships" in the parent area) | same |
| 7 | once both parents approve, `Friend` is `active` on both sides | same |

- Proof of "side by side": the 120 s window + the requirement to pick the mark shown on the other screen. Location, Bluetooth and nearby-device scanning are **not used** (so that no location data is produced).
- Even if a screenshot of the QR code is sent to someone else, it is invalid after 120 s, and step 4 requires seeing the other screen.
- If one parent declines, the request silently drops on both sides; no "declined" notice reaches the other side (it only disappears from the pending list after 14 days).
- The parent can choose "ask me every time for side-by-side pairings" (default) or "accept side-by-side pairings without approval". The second option is offered only for the `13_15` band and above.

**Path B — parent code**

- Parent area -> "Create friend code": an 8-character code (31-letter alphabet with confusable characters removed), valid for 48 hours, single-use.
- The other parent enters the code in their own parent area -> the other profile's emblem + nickname appear -> they approve -> an approval request lands with the code owner's parent -> they approve as well.
- The code is generated and entered only in the parent area; the child UI has no code field.
- Wrong code attempts: 5 per hour per profile; if exceeded, locked for 1 hour.

**Common rules**

| Rule | Value |
|---|---|
| Friend cap | 50 (child profile), 100 (verified adult) |
| Pending request cap | 10 |
| Removing a friend | one-sided, immediate, no notice to the other side; removed from both sides |
| Blocking | removal + permanently prevents re-pairing with the same profile; can only be lifted from the parent area |
| Friend list visibility | only to its owner; no friend can see another friend's list |
| Shown on a friend card | emblem, nickname, character, island thumbnail. **Not shown:** last seen, online status, AS, play time, purchases |

**Parental approval, one by one and on the server (B3, ADR 0010)**

- **EVERY friendship of an under-13 player** (whatever the other side's band, adults included) is approved **one by one** by their parent; approval of one request does not carry over to another. For 13-17 below the local age of consent, the same rule applies (`consentModeFor` ≠ `self`); above it, the person's own consent is enough. The rule lives in one place: `friendResolve` (`apps/server/src/handlers/social.ts`) + `firestore.rules` (`friends` / `friendRequests` are closed to client writes; an unconsented profile cannot even read a pending request).
- `friendResolve` order: (1) if the approving side's profile has no `friendsVisit` consent, `consent_required`; (2) on a side that needs parental permission, the consent record must be VPC-verified (a person's own `self_*` consent does not count as parental permission), otherwise `parent_approval_required`; (3) once both sides have approved, the activation step checks the conditions **again**: is the other side's consent still `granted`, is the `approvedBy` record of the side needing a parent the owner's account, is there a block; if not, it does not activate. Declining is always allowed and silent.
- When consent is withdrawn (`consentRevoke`), that profile's pending requests silently drop and its open parent codes become unusable; existing friendships are not deleted (they continue if consent is given again).
- **Adult ↔ under 13:** an adult cannot form a friendship alone (the child's parent also approves); the adult's **free-text nickname** is never sent to the child on any surface (the card's `nickText` goes only to adult viewers); the adult can leave stickers on the child's island, but **only from the preset set** (index `0..7`; the schema has no free field). Whether this relationship should be allowed at all is still a product + legal decision (`backend/parental-consent-vpc.md` §11).
- **Parent area (Parent area -> Online -> Friendships):** pending requests (the other profile's emblem + nickname IDs; which side's parent has approved), accept/decline; **remove / block** an existing friend; the **blocked** list and unblocking (only here). Cards come from the server (`friendRequestList`, `friendList`, `blockList`, `blockRemove`); the card of a pending request cannot be read under the Security Rules. The child's own Friends screen has **no** accept/decline/remove buttons; only a "büyüğün onayı bekleniyor" ("waiting for a grown-up's approval") indicator appears. Gate: not asked again while the parent area token is valid.
- **Report / block (B3):** on a visited island (a "something is wrong" button on the HUD, only during a visit) and on a received sticker; two preset categories (`offensive` hurtful/inappropriate, `bothering` is bothering me) + **block**. No parent gate for children (asking for help is never blocked); no note field for under-13s and teens, an optional 200 characters for adults (in `kids` mode the server also treats an adult declaration as under 13). A report on a received sticker targets the sender **profile** and removes the sticker from the reporter's view; an island report targets `owner:version`. After sending, "büyüğüne de söyle" ("tell a grown-up too") is shown; the report count increases in the parent's **Verilerim** ("My data") summary.

**Friendship state machine**

```
(none) -> paired_unconfirmed -> pending_parent -> active -> removed
                    |                 |             \-> blocked
                    \-> expired       \-> declined (silent) -> (none)
```

### 3.9 Remote visits and privacy (1.5 target)

| Visibility | Who can browse | Offered to |
|---|---|---|
| `private` | nobody | default for everyone (also once online is turned on) |
| `friends` | `active` friends | selectable once the parent turns on the "friends and visits" toggle |
| `public` | everyone (discovery shelves, 1.6) | verified `adult` profiles only; no such option for child profiles |

- What is published is not the island itself but its **snapshot**: when a sync completes successfully (docs/40 §3.4) and visibility is `friends`/`public`, the server derives the `snapshot` section from the full save, runs it through pre-screening (docs/33 §3.4) and puts it under `snapshots/{playerId}/`.
- A snapshot that has not passed pre-screening is **invisible** to others; visitors see the last approved version. If there is no approved version at all, the island card shows a "not ready yet" pictogram.
- The host cannot say "update now" and cannot see visitor counts; only the "your island is open to your friends" state and the thumbnail of the last publication are shown.
- There are no visit links (1.5). A visit starts only from a friend card. Deep links come in 1.6, only for `public` islands, with an unguessable, revocable token (docs/30 §3.9).
- The visit record (`Visit`) is **not shown** to the host as "who, when". The host only finds the stickers that were left.
- A friend's island while offline: if the last downloaded snapshot is cached (at most 5 islands, LRU), it can be browsed; leaving stickers is disabled (not queued; nothing is sent retroactively when back online).

### 3.10 Preset stickers (1.5 target)

| ID | Meaning | Discovery shelf mapping (1.6) |
|---|---|---|
| `social.sticker.heart_01` | love it | warm |
| `social.sticker.cozy_01` | so cozy | cozy |
| `social.sticker.funny_01` | made me laugh | funny |
| `social.sticker.beautiful_01` | so beautiful | beautiful |
| `social.sticker.unusual_01` | never seen anything like it | unusual |
| `social.sticker.clap_01` | great work | warm |
| `social.sticker.star_01` | brilliant idea | beautiful |
| `social.sticker.wave_01` | dropped by to say hi | (no shelf effect) |

Rules:

1. The set is closed; no negative, sarcastic or ambiguous stickers are added. New stickers arrive via content updates and after passing the docs/33 §3.8 cultural review.
2. A sticker is left at a **place**: the visitor taps an object or the ground, and the sticker is attached there as a small paper figure (`cell` + optional `targetUid`). The host finds it when they return to their island ("Wow!" moment 15).
3. At most 3 stickers per visit; at most 3 from the same visitor to the same island within 24 hours (server limit; no in-game counter is shown; when the limit is reached the sticker button goes to sleep).
4. Stickers stored per island: 40. When full, the oldest drops. The host collects a sticker by tapping it (it is stuck onto the Island Notebook's "received greetings" page, at most 200) or leaves it.
5. A sticker shows the host **who** it came from via the emblem. Stickers from a blocked profile are deleted.
6. Stickers grant no rewards (no Coins/CP/Pearls). Tying social behavior to currency produces reaction farming.
7. If the parent turns off the "receive stickers" toggle, incoming stickers are rejected on the server; on the sender's side it looks normal (the rejection is not reported).
8. Stickers are a pictogram + a short animation + a sound; they carry no text.

**Guestbook screen (B4, `online.guestbook`, behind `VITE_ONLINE` + `online.visit`):** the "Ziyaretçi defteri" ("Guestbook") entry in the World bottom row (replaces the "Yakında" ("Coming soon") placeholder in the online layer) lists the stickers left on the island: sticker pictogram + preset label, SENDER (friend card: emblem + closed-set nickname; an adult's free-text name to an adult viewer; a free-text name never goes to an under-13 viewer; a sender whose friendship has ended has no card, only a silhouette), date (newest first), **remove** (no parent gate needed) and **report** (the B3 report panel, no gate; a reported sticker is removed from the guestbook). Only the owner can read the guestbook (the `players/{p}/inbox` rule, tested on the emulator); there are no rewards, text or counters. If the receive-stickers permission (`receiveStickers`) is off, the guestbook shows only a hint.

### 3.11 Closed to discovery (1.6 target; the rule is fixed now)

| Rule | Enforcement point |
|---|---|
| Child profiles are **invisible** on discovery shelves | server: the shelf query returns only documents with `ageBand == "adult"` and `visibility == "public"`; the Security Rules reject a child profile writing `public` |
| Child profiles **cannot see** discovery shelves | client: `capabilities().discovery == false`; server: the shelf endpoint returns `denied` to a child profile (the client is not trusted) |
| Child profiles submit to the showcase only **with parental permission** (ADR 0010 item 5 / B5) | server: `consent_required` without the `publishPlans` scope; `public_not_allowed` for a `public` audience; photos always go to human review (docs/28 §3.7.1) |
| In the showcase and in Discover, child profiles see only their approved friends' content and curated "suitable for children" content | the server's `showcaseList`/`discoverList` decide the audience; the rules (Firestore + Storage) enforce the same |
| Child profiles play the weekly theme locally | docs/28; the reward is local, submitting to the showcase does not change the reward |
| A child profile cannot enter an adult profile's public island | there is no path because the shelf is closed; a direct `remote` request is also `denied` |

#### 3.11.1 Weekly showcase and Discover — the B5 implementation (ADR 0010; `capabilities().challenge` / `discovery` are now real)

The rule table is above; with B5 the following server endpoints and checks exist (all require App Check + an active profile; the **server** decides the audience):

| Endpoint | Check |
|---|---|
| `showcaseSubmit({requestId, planId, audience?})` | `publishPlans` consent; the Blueprint is the caller's own and `approved`; `public` only for a verified adult + a public Blueprint; the same Blueprint once per week; at most 3 per week; 3 per day |
| `showcase-incoming/{p}/{id}.jpg` (Storage) + `showcasePhotoPublish` | rule: owner + `publishPlans` + ≤ 192 KB + `image/jpeg` + name + audience metadata; trigger: account age, `public` verification, rate/weekly limit, JPEG format + **no EXIF/IPTC/comments** + edges 64-1024 px; the decision is ALWAYS `pending` (human) |
| `showcaseList({scope: week \| archive \| mine})` | `friendsVisit` consent (except for one's own entries); visibility via `canSee`: the owner; approved + no block + (active friend \| `public` and the viewer is an adult \| curated and (adult \| suitable for children)); an entry is invisible if its linked Blueprint is not published |
| `showcaseReact({requestId, entryId, sticker})` | preset sticker 0..7; only on this week's visible entries belonging to someone else; one per entry (can be changed); silent `rejected` if the owner has `receiveStickers` off; `archived` in the archive |
| `showcaseRemove({entryId})` | owner only; the document, reactions, file and any open review record are deleted |
| `discoverList({category?})` | active consent; under 13/13-17: curated + `kidSafe` + approved friends' Blueprints; adult: curated + `public` approved + friends; **no search/free text** (closed categories: home, nature, lights, ornaments, paths); at most 60 entries; names only for adult viewers |
| `moderationCurate` | moderators only; only approved and `public` (adult-owned) Blueprints/showcase entries; a child's friends-audience content CANNOT be curated (`not_public`) |

No response/document carries a field such as `rank`, `score`, `votes`, `likes` or `count` (schemas are `.strict()`, checked by the contract and rules tests). The read paths apply the same audience logic through the `publishedBlueprints`/`showcaseEntries` rules + the `plans/…` and `showcase/…` Storage rules (defense in depth).

**Put on shelf:** `SocialService.fetchPlanFile(planId)` reads from the publication path (Storage rule); the Blueprint goes through the **local import pipeline** (`blueprint.import`, with the source emblem: `origin.from`) behind the parent gate (`import_export`); it returns with the local validator's rejection / `slots_full` / `duplicate` code. On a friend's island (Visit panel), friends' Blueprints, Discover and the showcase all use the same flow.

### 3.12 Turning online off

When the parent turns off any toggle:

- Client: the corresponding capability drops out of `capabilities()` and the sub-tab disappears. The local friend cache is deleted.
- Server: visibility becomes `private`; the snapshot is closed to visitors (the file is kept for 30 days, then deleted; immediately if "delete everything" is chosen).
- Game: saves, progress, Blueprints and creations are unaffected. Collected stickers stay in the Island Notebook.

### 3.13 Notifications

None in 1.0. In 1.5 there is still **no** "your friend visited" push notification; stickers are found on the island when the game is opened. If the notification decision changes in the future, the plan §5.3 limits apply (optional, from the parent area, at most 1 per day).

---

## 4. Data

Full schemas in docs/47. The following are **defined and empty** in 1.0.

```json
{
  "Friend": {
    "friendId": "p_7f3c…",
    "since": 0,
    "method": "qr | parent_code",
    "status": "pending_parent | active | removed | blocked",
    "profile": {
      "nick": { "adjId": "nick.adj.sunny_01", "nounId": "nick.noun.otter_01" },
      "emblem": { "glyphs": ["emblem.glyph.wave_01", "emblem.glyph.tower_01", "emblem.glyph.star_01"], "bg": 7 }
    },
    "islandCard": { "snapshotVer": 0, "thumbRef": null }
  },
  "Visit": {
    "visitId": "v_01",
    "target": { "source": "sample", "id": "world.sample.garden_01" },
    "at": 0,
    "savedPlanIds": [],
    "stickersLeft": 0
  },
  "Reaction": {
    "reactionId": "r_01",
    "stickerId": "social.sticker.cozy_01",
    "fromId": "p_…",
    "fromEmblem": { "glyphs": ["…", "…", "…"], "bg": 3 },
    "cell": { "x": 212, "z": 96 },
    "targetUid": null,
    "at": 0,
    "state": "placed | collected"
  },
  "IslandVisibility": "private | friends | public",
  "SocialState": {
    "friends": [],
    "visits": [],
    "receivedStickers": [],
    "collectedStickers": [],
    "visibility": "private",
    "sampleVisited": ["world.sample.starter_01"]
  }
}
```

**Sample island manifest row**

```json
{
  "id": "world.sample.garden_01",
  "ver": 1,
  "nameKey": "world.sample.garden_01.name",
  "file": "samples/world.sample.garden_01.minik",
  "sha256": "…",
  "as": 14,
  "affinity": "creative",
  "plans": ["plan.sample.trellis_01", "plan.sample.pond_bridge_01"],
  "order": 2
}
```

**Pairing token (QR content, 1.5)**

```json
{ "v": 1, "t": "pair", "pid": "kJ3…(random pairing document ID)", "tok": "…(single-use token)", "exp": 0 }
```

The QR code contains **no** player ID, nickname or emblem; it contains only the ID of the short-lived pairing document on the server (`pid`) and the single-use token (`tok`; the server stores only its digest). `exp` is a ms timestamp; validity on the server is 120 s.

**Wire contract (docs/40 §3.10; `packages/schema/src/social-wire.ts`)**

| Call | Request | Response |
|---|---|---|
| `pairingCreate` | `{}` | `{pairingId, token, expiresAt}` (the QR content is generated from this) |
| `pairingRedeem` | `{pairingId, token}` | `{host: {nick, emblem, snapshotVer, thumbPath}, mark: [0..11 ×3]}` |
| `pairingConfirm` | `{pairingId, mark}` | `{requestId, fromPlayerId}` |
| `parentCodeCreate` | `{}` | `{code (8 chars), expiresAt}` |
| `parentCodeRedeem` | `{code}` | `{requestId, host}` |
| `friendResolve` | `{requestId, approve}` | `{state}` |
| `friendRemove` / `friendBlock` | `{friendId, block}` / `{friendId}` | `{}` |
| `visitRecord` | `{hostId, snapshotVer}` | `{}` |
| `stickerLeave` | `{hostId, sticker (0..7), cell, targetUid?}` | `{id}` |
| `stickerDismiss` | `{reactionId}` | `{}` |
| `report` | `{targetType: island\|plan\|profile, targetId, category: offensive\|bothering\|impersonation\|other, note?}` | `{id}` |

- `confirmGlyphs: string[]` in the service interface are the pictogram indices of the pairing mark: decimal number strings (`"0"`..`"11"`), exactly 3 of them. The `redeemPairingToken` preview (`host`, `mark`) is returned to the UI; the ID of the profile that entered the code is the request's `fromPlayerId`.
- A sticker is left at a place (§3.10 item 2): `cell` is mandatory (ground cell 0..65535), plus `targetUid` if it is left on an object. A UI without location selection sends `cell: 0`.
- Pending requests are in `friendRequests/{id}` documents (readable only by the two profiles involved); the client runs two separate queries for `fromPlayerId == me` and `toPlayerId == me` and lists the `pending_parent` ones for which its own parental approval (`parentOk`) has not yet been given. `players/{p}/friends` holds only `active` friends.
- Quota: at most 3 stickers per day from the same visitor to the same island (server); exceeding the quota gives `rejected` (`failed-precondition`). The sticker operation processes the document itself (`viaCallable`); the Firestore trigger does not count it a second time.
- The report categories are the four illustrated options of docs/33 §3.5 (the `hurtful | inappropriate` names in §4 were an old draft).

`Visit.at` and `Friend.since` are written from the device clock in 1.0 and replaced with a server timestamp in 1.5.

---

## 5. Failure cases

| Case | Cause | Prevention | Detection | Recovery |
|---|---|---|---|---|
| Sample island file corrupt | pack corruption | sha256 at build + a load test of every sample island in CI | hash at startup, container validation on load | that card is hidden, the others work; entry in the diagnostic log |
| Imported snapshot over budget | tampered/newer-version file | the validator's absolute caps | VALIDATING | REJECTED + reason pictogram; player state untouched |
| Memory pressure during a visit | large island + min device | the player's own island render is released; distant representation kicks in early | memory pressure event | the quality tier drops; if that is not enough, the visit ends gently and the player's own island opens |
| App killed during a visit | OS | a visit has no persistent state | no `VisitSession` at startup | opens on the player's own island |
| Forbidden command during a visit | bug/tampering | closed command list | `denied` counter on the command path | the command is dropped; diagnostic log |
| QR expired (1.5) | 120 s passed | a melting ring on screen (a numberless time indicator; a security timeout, not a game timer) | `redeemPairingToken` -> `not_found` | one-tap "show again" |
| Wrong pairing mark selected | the child tapped the wrong pictogram | 3 pictograms, large targets | `confirmPairing` -> `invalid` | 2 more attempts; then the token is revoked and it starts over |
| Parental approval never came | the parent is busy | pending list in the parent area | `pending_parent` > 14 days | drops silently |
| Sticker could not be sent | no network / rate limit | the button sleeps based on `capabilities` + a local counter | `offline` / `rate_limited` | the sticker is not left and not queued; a soft "that didn't work" sound |
| No snapshot for a friend | no approved version yet | — | `not_found` | the card shows a "not ready yet" pictogram |
| Consent revoked while the client is offline | revoked via the email link | the server side shuts it off immediately | `consent_required` on the next connection | the client drops its capabilities and deletes the local friend cache |
| Request from a blocked profile | re-pairing attempt | block list on the server | `redeem*` -> `denied` | a neutral "that didn't work" to both sides |
| Service `unavailable` (1.0) | by design | the UI only reads `capabilities()` | contract test | the corresponding surface is never built |

---

## 6. Tests and acceptance criteria

**Contract tests (`packages/testkit`, `SOC-Cxx`)** — each runs against three implementations: `LocalSocialService`, `FakeSocialService` with a fake server, and in 1.5 `FirebaseSocialService` (emulator).

| ID | Criterion |
|---|---|
| SOC-C01 | `capabilities()` returns synchronously and never throws under any condition |
| SOC-C02 | If a capability is `false`, the corresponding method returns `unavailable` within 50 ms; no promise is left hanging |
| SOC-C03 | `listFriends` returns `ok` + an empty list when the capability is absent |
| SOC-C04 | `openSnapshot(sample)` is `ok` for all 6 sample islands |
| SOC-C05 | A pairing token is single-use; a second `redeem` gives `not_found` (fake/real server only) |
| SOC-C06 | An expired token gives `not_found` |
| SOC-C07 | `Friend.status` never becomes `active` without both parents' approval |
| SOC-C08 | After `removeFriend`, there is no record in either side's list |
| SOC-C09 | `redeem*` with a `blocked` profile is always `denied` |
| SOC-C10 | The 4th sticker in a visit gives `rate_limited` |
| SOC-C11 | A friend's `getFriendIsland` on a `visibility: private` island -> `denied` |
| SOC-C12 | A child profile's `setVisibility("public")` -> `denied` |
| SOC-C13 | Once consent is `revoked`, all remote methods return `consent_required` |
| SOC-C14 | The snapshot of a non-friend profile is `denied` |
| SOC-C15 | A snapshot that has not passed pre-screening is not returned to a friend; the last approved version is returned |

**Unit / property tests**

- Random command sequences inside `VisitSession`: the hash of the player's `Island` state is equal before and after the visit (fast-check invariant).
- Every command outside the visit command set is `denied`.
- A sample island that uses paid content fails the content validator.
- The validator fails if a local label field is found in a snapshot.

**Playwright**

- No World tab before AS 8; 3 items at AS 8; disabled sub-tabs are absent from the DOM.
- In the text-free build: tap the boat -> sample island -> browse -> photo -> save Blueprint -> go back completes.
- All 6 sample islands open in airplane mode.

**Acceptance criteria (1.0)**

1. The 6 sample islands can be browsed on the min device at 30 fps and within budget; loading including the entry animation <= 4 s.
2. The player's save is byte-identical before and after a visit (apart from the visit record and saved Blueprints).
3. An island exported on iOS opens with "Visit" on Android, and vice versa.
4. SOC-C01–C04 green with `LocalSocialService`; SOC-C05–C15 green with `FakeSocialService`.
5. 0 requests leave the social layer in network monitoring.

**Acceptance criteria (1.5, G14)**

1. SOC-C01–C15 green against the real backend.
2. 0 social documents written to the server for an unconsented profile (Security Rules test).
3. Rules tests green showing that every request from a child profile to the discovery/publishing endpoints returns `denied`.
4. At least 4 of 5 children aged 4–6 complete the side-by-side QR pairing unaided (excluding the parental approval step).

---

## 7. Dependencies

| Document | Relationship |
|---|---|
| docs/41 | `.minik` container, `IslandSnapshot`, import validator, `RemoteContentService` |
| docs/40 | account linking, Firestore collections (`friends`, `pairings`, `reactions`, `islands`), Security Rules |
| docs/33 | pre-screening pipeline, Kid Mode matrix, consent record, legal compliance list, reporting/blocking |
| docs/32 | nickname word picker, emblem, `nameStatus`, local labels |
| docs/30 | Blueprint codes, share card, deep links |
| docs/31 | photo mode during visits |
| docs/42 | parent gate, rate limits, pairing token security |
| docs/28 | weekly theme (1.0), weekly showcase (B5; §3.7.1) |
| docs/20, docs/37 | resident simulation during visits, budget and distant representation |
| docs/46, docs/47 | service registration (DI), `ServiceError`, schemas |
| docs/61 | where the first sample island visit sits within the first 60 minutes |

---

## 8. New constants (proposed)

| Constant | Value | Note |
|---|---|---|
| Number of bundled sample islands | 6 | based on content production load; finalized at G9 |
| Sample island file cap | 200 KB | verified against the package size budget (docs/37) |
| Saveable Blueprints per sample island | 2–3 | — |
| Visited imported islands shelf | 12 islands, LRU | cache directory, not backed up |
| Offline cache of friends' islands | 5 islands, LRU | 1.5 |
| Visit entry animation | 2–4 s, skippable | same as the plan K15 celebration range |
| Pairing token lifetime | 120 s | 1.5; verified with child playtests |
| Pairing mark | 3 pictograms, 3 attempts | 1.5 |
| Parent code | 8 characters, 31-letter alphabet, 48 hours, single-use | 1.5 |
| Parent code attempt limit | 5 / hour, then a 1-hour lock | 1.5 |
| Friend cap | 50 child / 100 adult | 1.5; verified against the server cost budget |
| Pending request cap | 10; drops after 14 days | 1.5 |
| Child profiles per account | 4 | 1.5 |
| Nickname/emblem changes | 3 in 30 days | 1.5 |
| Sticker set | 8 | plan §3.12 |
| Stickers per visit | 3 | 1.5 |
| Stickers to the same island in 24 hours | 3 | 1.5, server limit |
| Stickers stored on an island | 40 | 1.5 |
| Stickers collected in the Notebook | 200 | 1.5 |
| Consent verification waiting period | 7 days | 1.5 |
| Retention of a closed snapshot | 30 days | 1.5; docs/33 retention table |
| Age bands | `under_13`, `13_15`, `16_17`, `adult` | 1.5; finalized with the legal review |
