# 33 — Moderation and Child Safety

> Scope: **1.0** = no server moderation; Kid Mode (the default protection profile), parental settings, local filter (docs/32), local "delete my data", the `ModerationService` interface + `LocalModerationService`, contract tests. **Online (1.5)** = server filter, pre-moderation pipeline, reporting, review queue, consent record, parent dashboard, deletion flow, legal compliance (COPPA / GDPR-K / KVKK, the Turkish Personal Data Protection Law). **1.6** = pre-publication human review for public surfaces and operational capacity rules.

---

## 1. Purpose and principles

1. **Shrink the need for moderation by design.** The cheapest moderation is a surface that does not exist: no chat, free text limited to three surfaces, friendships made face to face, discovery closed to children.
2. **Protected by default.** 1.0 does not ask for age; everyone is protected as a child (K14). Relaxing protection requires an adult action.
3. **Check before it is visible.** In the online era, everything that will be visible to others is checked before it becomes visible. The "publish first, remove if reported" model is not used on any surface where children are present.
4. **Do not trust the client.** Protection rules are enforced on the server (Security Rules + Cloud Functions); the client only adapts the UI.
5. **Data minimization.** Data that is not collected cannot leak, does not need deleting and does not require consent.
6. **Can be shut off.** Every online surface has a remote kill switch; when it is off, the game works completely.
7. **Operational reality.** The team is one person. If the review load a surface requires cannot be met, that surface is not opened; if the queue overflows, the surface pauses automatically.
8. **Gentle sanctions.** Sanctions target the content, not the child. The offline part of the game is never restricted by any sanction.

---

## 2. Decisions

| Decision | Outcome in this file |
|---|---|
| K0 | No review queue, reporting or server filter in 1.0. |
| K10 | No free chat; the moderation surface is limited to names, drawings, creation/island images and sticker abuse. |
| K11 | Published UGC is server-authoritative: the server decides `nameStatus` and visibility. |
| K12 | No third-party data-collecting SDKs in 1.0. Processors in 1.5: Firebase (Auth, Firestore, Storage, Functions, App Check). |
| K14 | Design compliant with Kids Category / Google Families rules; parent gates; everyone is protected as a child. |
| Plan §3.12 | Pipeline: client pre-filter -> server filter -> visible only to the owner until approved -> reporting -> human review. Blocking, reporting, withdrawing a publication and account/data deletion from inside the app. |
| Plan §7.5 | No sensitive data is stored: an age band instead of a date of birth. Account deletion from inside the app, 30-day undo. |
| Plan §7.10 | "Non-negotiable child-safety requirements when going online" is the 1.5 design contract (see §3.9). |
| Plan §13 | Items 81–89: age band and consent flow, data inventory, privacy forms, visual UGC, impersonation/copyright, queue + SLA + appeals, protection against mass reporting, revocable links, reaction rate limit. |
| Plan §15 question 9 | "Who will do the moderation?" 1.5 does not start until this is answered before 1.5 (see §3.14). |

---

## 3. Rules and flows

### 3.1 Scope line

| Item | 1.0 | 1.5 | 1.6 |
|---|---|---|---|
| Kid Mode + parental settings | yes | yes (online switches added) | yes |
| Local text filter | yes | yes (first layer) | yes |
| Server text filter | no | yes | yes |
| Snapshot pre-moderation | no | automatic | automatic + human (public) |
| Report button | no | yes (friend circle) | yes (public) |
| Review queue and tool | no | yes | yes |
| Consent record (`ConsentRecord`) | no | yes | yes |
| Parent dashboard (summary, switches, deletion) | local settings | full | full |
| "Delete my data" | local (deletes everything on the device) | local + server | local + server |
| Sanction ladder | no | yes | yes |
| Legal request process (copyright, impersonation) | support email | process + records | process + records |

### 3.2 Kid Mode and parental settings (1.0)

"Kid Mode" is not a single switch but **the default protection profile**: the sum of the default values of the settings below. All the settings are in the Parent area (behind the parent gate, docs/42 §3.3).

| Setting | Default | Changeable? | Effect |
|---|---|---|---|
| Keyboard typing | off | yes | while off, names are only emblem + word picker (docs/32 §3.2) |
| Show text from outside | off | yes (if the keyboard is on) | while off, imported name/title text is replaced by an emblem |
| Show drawings from outside | off | yes | Drawing Board drawings in imported Blueprints/islands appear plain |
| External sharing | parent gate every time | no | docs/30 |
| Import (Blueprint, island) | parent gate every time | no | docs/30, docs/41 |
| Store access | only from the Parent area | no | no store, prices or external links in the child HUD (plan §5.4) |
| Parent gate before purchase | on | **depends on the store listing** (below) | docs/25 |
| Monthly spending limit | 250 TL (options: off / 100 / 250 / 500 / custom; docs/25 §3.9) | yes | docs/25 |
| Gentle break suggestion | off (post-MVP) | yes | plan §13 item 20 |
| Export diagnostic log | only on request | — | docs/43 §3.8 |
| Delete my data | — | — | §3.12 |

**"An adult uses this device" shortcut:** turns on the keyboard, outside text and outside drawings together. Whether it also removes the purchase gate depends on the store listing decision: if the game is listed in the Apple Kids Category or Google's "Designed for Families" program, the purchase and external-link gates **cannot be removed**; in that case the shortcut does not affect the gate (build flag `child_mode.purchase_gate_locked = true`). The decision is in plan §15 question 6; default: locked.

In 1.0, Kid Mode has no server side; parental relaxations are stored in the save under `Player.settings.relaxations` (docs/47; empty array = default Kid Mode).

### 3.3 The `ModerationService` interface

```
interface ModerationService {
  capabilities(): { serverFilter: boolean, preCheck: boolean, reporting: boolean, appeals: boolean }
  checkText(input: { text: string, locale: LocaleId, surface: TextSurfaceId }): FilterVerdict   // synchronous, local core filter
  submit(items: ReviewSubmission[]): Promise<Result<ReviewTicket[]>>
  getStatus(refs: ContentRef[]): Promise<Result<ContentStatus[]>>
  report(input: ReportInput): Promise<Result<void>>
  withdraw(ref: ContentRef): Promise<Result<void>>
  appeal(ticketId: string): Promise<Result<void>>
  onStatusChange(listener: (s: ContentStatus) => void): Unsubscribe
}

type ContentRef =
  | { kind: "name", ownerId: PlayerId, surface: "island" | "creation" | "description", targetId: string }
  | { kind: "drawing", ownerId: PlayerId, contentHash: string }
  | { kind: "snapshot", ownerId: PlayerId, snapshotVer: number }
  | { kind: "plan", planId: string }
  | { kind: "photo", submissionId: string }
type ContentStatus = { ref: ContentRef, status: "local_ok" | "pending" | "approved" | "rejected" | "hidden", reasonCategory?: Category }
type ReportInput = { ref: ContentRef, category: ReportCategory, context: "visit" | "plan_shelf" | "discovery" }
```

**`LocalModerationService` behavior (1.0)**

| Method | Behavior |
|---|---|
| `capabilities()` | all `false` |
| `checkText` | calls the docs/32 §3.5 filter; always works |
| `submit` | `{ok:false, error:{code:"unavailable"}}`; the caller leaves `nameStatus` at `local_ok` |
| `getStatus` | returns the status in the local save as is (`local_ok`, `picker_ok`, `emblem_only`); no network |
| `report`, `withdraw`, `appeal` | `unavailable` |
| `onStatusChange` | subscribes, emits no events |

Rule: `checkText` is the only synchronous and the only "always available" method of the interface; the UI uses it directly on keyboard input.

### 3.4 Pre-moderation pipeline (1.5 target)

**Content type x audience -> check level**

| Content | Friend circle (1.5) | Public (1.6, adult profiles only) |
|---|---|---|
| Word-picker name, emblem | no check (closed set) | no check |
| Free-text name | server filter; human if ambiguous | server filter + human |
| Description (80 chars) | not available on child profiles; for adults, server filter + human | server filter + human |
| Snapshot (layout, creations) | automatic: schema, budget, plausibility, generating moderation images; human only on report | automatic + text detection in moderation images + **human, before publication** |
| Drawing Board: stamps only | automatic | automatic + human |
| Drawing Board: free drawing | not published (docs/32 §3.8) | not published; if opened, human, before publication |
| Blueprint | automatic (docs/30 §3.6 pipeline) + name rules | automatic + human |
| Weekly showcase photo (B5) | format/EXIF/size check (automatic) + **human, before publication** (no image classifier); under 13: parental permission + gate | same; `public` additionally requires a verified adult |
| Weekly showcase Blueprint (B5) | the Blueprint is already approved; live immediately for the friend audience | `public` human review |
| Sticker | no check (closed set); rate limit | same |

**Content state machine (server)**

```
uploaded -> auto_check
auto_check -> approved                 (closed set / filter clean / audience that needs no human)
auto_check -> rejected                 (definite filter rejection, schema/budget violation)
auto_check -> needs_review -> approved | rejected
approved -> reported -> hidden -> approved | rejected     (report threshold or severe category)
approved -> withdrawn                  (withdrawn by the owner)
rejected -> appealed -> approved | rejected (final)
```

Rules:

1. Content that is not `approved` is visible only to its owner. Visitors see the last `approved` version.
2. Server filter = the `core` local filter (the same code) + an extended list kept on the server + context rules (island name combined with nickname, variation attempts after repeated rejections).
3. The decision for a given content digest (name text normalization digest, `bakedHash`, `contentHash`) is cached; the same content is never reviewed twice.
4. The rejection reason is shown to the owner as a **category pictogram**; no free-form explanation is written.
5. The text of a rejected name is not stored on the server; only the normalization digest and the category are stored.
6. The entire pipeline runs in Cloud Functions; the client writes to the `pending/` area and cannot write to the paths where `approved` content lives (docs/40 §3.7).

### 3.5 Reporting flow (1.5 target)

- Report button: in the visit HUD and on the Blueprint/island card; a "something's wrong" pictogram rather than a flag. On tap, 4 illustrated options: **hurtful / inappropriate image-text**, **it bothers me**, **impersonating someone else**, **something else**.
- On a child profile, reporting does **not** require the parent gate (a child's ability to ask for help is never blocked). After a report, a "tell a grown-up too" pictogram appears on screen and a summary lands in the parent dashboard.
- Immediate effect of a report: the reported content is hidden **from the reporter's view** right away.
- There is no free-text description field (child profile); on an adult profile, an optional 200-character note goes only to the reviewer.

**Thresholds**

| Context | Automatic hiding condition |
|---|---|
| Friend circle | 1 report -> queue (priority); the content is not hidden from other friends, unless the category is severe |
| Public | 3 different trusted reporters within 24 hours **or** 1 report in a severe category |
| Severe categories | sexual content, hate symbols, child safety, exposure of personal data |

**Mass reporting (brigading) protection**

| Rule | Value |
|---|---|
| Reports per profile | 10 per day |
| New account weight | report weight 0.5 if account age < 7 days |
| Accuracy score | weight 0.25 if the approval rate of the last 20 reports is < 20% |
| Reports from the same friend cluster | count as a single report |
| After automatic hiding | the review SLA is pulled in to the severe-category time; if unjustified, the content is restored and the reporters' accuracy score drops |

**UI (B3):** on a visited island, a "something's wrong" button in the HUD (only during a remote visit), and the same button next to an incoming sticker in the Visit panel; the panel offers two illustrated categories (`offensive`, `bothering`) + **block**; the other two categories (`impersonation`, `other`) remain in the server schema. On a child profile there is no parent gate and no note field; for adults an optional 200-character note appears (the client sends it only for the adult band; the server checks the effective band, including `kids` mode, and does not store the note for under-13s). The blocked list and unblocking are only in the Parent area (docs/29 §3.8).

**Blueprint publishing, implementation note (B4):** Blueprints in the friend circle: unnamed ones (under 13, 13-17, or an adult Blueprint with the name turned off) are automatically `approved`; an adult's free-text name or a `public` audience becomes `pending` and opens a `moderationQueue/plan_<id>` item (`name_pending` P3 / `public_submit` P2). The moderator decision is made with `moderationDecide` (`approve` -> `approved`, `reject` -> `rejected`, `severe` -> `hidden`); the owner sees the status under World > Blueprints (no notification), and the rejection reason is a category pictogram. When the owner withdraws, the open item is deleted. Rule tests: an unapproved (pending/rejected/hidden) Blueprint is visible to friends neither in the document nor in the file; an under-13 cannot upload a publication without the `publishPlans` permission; the client cannot write the publication document/queue.

### 3.6 Rate limits and publishing requirements (1.5 target)

| Action | Limit |
|---|---|
| Blueprint publishing | account age >= 7 days; 5 per day |
| Snapshot publishing | together with sync; at most once per 10 minutes (server-side coalescing) |
| Name change (on published content) | 3 per day per content item |
| Resubmission after a rejected name | after 3 rejections / 24 hours, free-text submission disabled for 24 hours (the word picker stays available) |
| Stickers | docs/29 §3.10 |
| Pairing token generation | 10 per hour per profile |
| Public submission (1.6) | account age >= 14 days; 3 per week |

### 3.7 Review queue and sanctions (1.5 target)

**Queue tool** (internal web tool; Firebase Auth custom claim `moderator`):

- Item card: content type, moderation images (docs/32 §3.9), name text (only for the duration of the review), automatic filter finding, report categories, the owner's age band, number of previous sanctions.
- Not shown: email, parent identity, device information, friend list.
- Actions: approve / reject (choose a category) / severe violation / escalate to legal notice.
- Every decision produces a `ModerationDecision` record (who, when, which rule); records are immutable.

**SLA**

| Priority | Scope | Target |
|---|---|---|
| P0 | child safety, exposure of personal data | 24 hours; the content is already hidden |
| P1 | severe-category reports, automatically hidden items | 24 hours |
| P2 | other reports, appeals | 72 hours |
| P3 | pre-publication review (1.6) | 48 hours; the content is not visible yet anyway |

**Capacity fuse:** if pending items > 200 **or** the oldest P3 item is > 72 hours old, the `social.publish_paused` flag is turned on automatically: new public submissions are not accepted (the player sees a "try again shortly" pictogram), existing content is unaffected. If the P0/P1 SLA is missed twice in a row, public surfaces are shut off entirely (`social.discovery = false`) and the decision is reviewed.

**Sanction ladder** (per profile; resets after 90 days)

| Step | Trigger | Outcome |
|---|---|---|
| 0 | first rejection | content rejection only |
| 1 | 3 rejections / 30 days | free text and publishing disabled for 7 days |
| 2 | a new rejection after step 1 | publishing disabled for 30 days; email summary to the parent |
| 3 | severe violation, or repetition after step 2 | online features disabled; notification to the parent; right of appeal |
| — | illegal content | immediate removal, online access for the account disabled, legal notice process (§3.13) |

No step affects the offline part of the game, purchased content or the local save. Every sanction on a child profile is reported to the parent.

**Appeal:** once per rejection and per sanction; on a child profile, the appeal is made from the parent area. The second review must be done by a different person; if that is not possible in a one-person operation, appeals are re-evaluated after being held for 48 hours (cooling-off period).

### 3.8 Cultural review (closed sets)

Stickers, emblem pictograms, the word-picker pool, stamps and preset title phrases go through the following check before release:

1. Each item on its own: is the meaning of the gesture/symbol/color harmless in the target markets (plan §13 item 92).
2. Pairs/triples: do they read inappropriately when placed side by side (generating a block list).
3. When a new language is added, the word pool is rechecked in that language.
4. The result is kept as a short record under `docs/kararlar/`.

### 3.9 Non-negotiable child-safety requirements when going online

The nine requirements in plan §7.10; for each, the rule, where it is enforced and the acceptance test:

| # | Requirement | Rule | Enforcement point | Acceptance test |
|---|---|---|---|---|
| 1 | Off by default; parent gate + verifiable consent | No social/cloud document can be written without `ConsentRecord.state == granted` | Security Rules (`hasConsent()`), check at Functions entry, `capabilities()` on the client | MOD-C01, rule test: write without consent rejected |
| 2 | The account belongs to the parent; the child appears with a nickname + emblem; no real name/photo/location | these fields **do not exist** in the child profile schema; the nickname is an ID pair | schema (docs/40 §4), docs/29 §3.7 | schema test; no free-text field in the profile document |
| 3 | Friendship only via side-by-side QR or parent code; no requests from strangers | no search/suggestion endpoint; the `friends` document is written only by the pairing Function | docs/29 §3.8; Security Rules (`friends` closed to client writes) | SOC-C05–C09 |
| 4 | No free text or chat; communication only via preset stickers | the `reactions` document holds only `stickerId` (closed set) + cell | schema + rule: `stickerId in allowedStickers` | rule test: a write with a free-form field is rejected |
| 5 | Visits are read-only; the visitor cannot reach the host | the visitor writes only to `reactions` and its own `visits` record | docs/29 §3.3; Security Rules | rule test: writing to someone else's `islands`/`saves` path is rejected |
| 6 | Public discovery is closed to child profiles (they neither see nor publish) | `visibility == "public"` only for `ageBand == "adult"`; shelf queries return `denied` for child profiles | docs/29 §3.11; Functions + Rules | SOC-C12 + rule tests |
| 7 | No shared content is visible to others before passing pre-moderation | §3.4 pipeline; the client cannot write to `approved` paths | Functions; Storage Rules | SOC-C15, MOD-C03 |
| 8 | Data minimization + one-tap deletion from the parent dashboard | no field outside the §3.11 inventory is collected; §3.12 deletion | schema review; deletion Function | MOD-C06: 0 documents in queries after deletion |
| 9 | The game works completely with online turned off | no game system depends on an online service | docs/41 §3.1 airplane-mode guarantee | G10/G14: full gameplay test after consent is revoked |

### 3.10 Legal compliance list (finalized with a legal review before 1.5)

This list is a design input, not a legal opinion. Before 1.5 starts, it is reviewed by a lawyer experienced in children's data; the review output is written up as an ADR.

| Requirement | COPPA (US, under 13) | GDPR (EU; Art. 8 child consent, 13–16 depending on member state) | KVKK (Turkey) | Design counterpart |
|---|---|---|---|---|
| Direct, understandable notice | direct notice to the parent | Art. 12–14; child-appropriate language | Art. 10 duty to inform | docs/29 §3.6 step 2; privacy policy in plain Turkish; illustrated summary for the child |
| Parental consent | verifiable parental consent (VPC) | reasonable efforts to obtain parental consent | explicit consent; parental consent for minors (cautious assumption: under 18) | the account always belongs to the parent; VPC step; `ConsentRecord` |
| Separate consent for disclosure to third parties | required | purpose limitation | explicit consent/conditions for transfers | "friends and visits" is a separate switch; cloud save can be turned on on its own |
| Data minimization | may not require more than is needed to participate | Art. 5(1)(c), Art. 25 | Art. 4 proportionality | §3.11; no date of birth/name/photo/location collected |
| Parent's right of access and deletion | review, delete, stop further collection | Art. 15, 17 | Art. 11 | parent dashboard: export, delete, switch off |
| Retention limit | written retention policy, delete when the purpose ends | Art. 5(1)(e) | duty to delete/destroy/anonymize | §3.11 retention periods; automatic deletion jobs |
| Security | reasonable security; written program | Art. 32 | Art. 12 | docs/42; Security Rules, App Check, access log |
| Withdrawal of consent | at any time | Art. 7(3) | at any time | docs/29 §3.6; email link + dashboard |
| Impact assessment | — | Art. 35 DPIA (children's data; most likely required) | — | DPIA document before 1.5 |
| Processor agreement | service provider responsibility | Art. 28 | data processor relationship | Firebase data processing terms; list of processors in the privacy policy |
| Data location / international transfer | — | Chapter V | Art. 9 | Firebase region: EU; the Art. 9 mechanism for transfers from Turkey is determined with the lawyer |
| Records / inventory | — | Art. 30 records of processing | assessment of the VERBİS (Data Controllers Registry) obligation | the data inventory (§3.11) is the single source |
| Behavioral advertising / profiling | prohibited | should be avoided for children | — | no ads, no profiling, no recommendation algorithm |
| Breach notification | — | 72 hours | 72 hours (Board decision) | incident response playbook (plan §13 item 104) |

**Open legal questions (closed at the 1.5 gate)**

1. VPC method and provider (docs/29 §3.6 step 5).
2. Age threshold and level of proof for parental consent in Turkey.
3. Firebase region and the mechanism for transfers from Turkey abroad.
4. Whether a VERBİS registration obligation arises.
5. Additional platform obligations for 1.6 public surfaces (notice-and-action rules of the EU Digital Services Act, content/hosting provider obligations in Turkey).
6. Age-appropriate design rules for children if the UK market is opened.

**Store policies** (Apple Kids Category, Google Families): the compliance list is in docs/42 §3.10.

### 3.11 Data inventory and retention

**1.0:** no data leaves the device. Kept on the device: save, backups, album, diagnostic log, local analytics ring buffer (docs/43), entitlement cache. What the stores collect themselves (purchase records, crash data) is subject to the store's privacy terms and is stated in the privacy policy.

**1.5 target inventory** (nothing beyond this is collected; adding a new field requires an ADR + a privacy policy update + re-consent if needed)

| Data | Purpose | Where | Retention |
|---|---|---|---|
| Parent email, identity provider ID | account, consent, notifications | Firebase Auth | until the account is deleted |
| Consent record (method, time, policy version) | legal proof | Firestore `consent` | after account deletion, for a period set by the lawyer (proposed: 3 years) |
| Age band | protection rules | Firestore profile | until the account is deleted |
| `playerId`, `deviceId`s | sync | Firestore | until the account is deleted; unused devices drop off after 180 days |
| Nickname IDs, emblem | social appearance | Firestore profile | until the account is deleted |
| Save file (full) | cloud backup | Storage `saves/` | current + 3 previous; conflict copy 30 days |
| Published snapshot + moderation images | visits, review | Storage `snapshots/`, `review/` | 30 days after visibility is turned off; moderation images decision + 90 days |
| Friend list | visits | Firestore | immediately when the friendship ends |
| Visit records | rate limiting, abuse | Firestore | 30 days |
| Stickers | gameplay | Firestore | until collected/expired; at most 180 days |
| Reports and decisions | safety, appeals | Firestore (server only) | 1 year; legal period for severe violations |
| Purchase verification records | entitlements, refunds | Firestore (server only) | legal retention period |
| Product analytics (aggregated) | product decisions | docs/43 §3.9 | 14 months |

**B5 additions:**

| Data | Purpose | Where | Retention |
|---|---|---|---|
| Showcase entry (`showcaseEntries`: week, type, status, audience) + reaction IDs (`stickers`, one preset sticker per viewer per entry, counts not shown) | weekly theme showcase | Firestore | publication week + 52 weeks (+ 7-day margin); reactions at most 180 days |
| Showcase photo (≤ 192 KB JPEG, **raw in-game capture**, no metadata) | showcase | Storage `showcase/{id}/photo.jpg` | same lifetime as the entry; upload inbox 24 hours |
| Curation markers (`curated`, `kidSafe`), category | Discover | `publishedBlueprints` / `showcaseEntries` | for the duration of publication |

**Not collected (definitive list):** real name, date of birth, **camera** photos (only in-game screen captures go to the showcase, B5), voice, location, contacts, advertising ID, IP-based location records, device fingerprint, free-text messages, browsing history.

#### 3.11.1 Retention implementation (U-03, B5)

The table lives in code in the `RETENTION` / `DELETION` constants of `apps/server/src/config.ts`. **Primary** cleanup is the scheduled `cleanupDaily` (every day at 03:30 Istanbul time) + the hourly `processDeletionsHourly`; **safety nets**: Firestore TTL (`expireAt`, `apps/server/firestore.indexes.json` `fieldOverrides[].ttl`; the `FirestoreDb` driver converts numeric ms to a Timestamp on write, period + 7-day margin) and a Storage lifecycle rule (`apps/server/storage-lifecycle.json`; applied MANUALLY with `gcloud storage buckets update gs://<bucket> --lifecycle-file=...`; nothing is deployed from this repo). Emulator test with time advancement: `apps/server/emulator-tests/retention.test.ts`.

| Data | Period | Key / mechanism |
|---|---|---|
| Visit records | 30 days | `visits.createdAtMs`; TTL |
| Stickers (+ inbox row) | at most 180 days | `reactions.createdAtMs`; the inbox row is deleted in the same pass; TTL |
| Showcase entry + its reactions + photo | end of week + 52 weeks | `showcaseEntries.expireAt`; the listing also hides expired ones |
| Reports | 1 year | `reports.createdAtMs`; TTL |
| Decision records (decided queue items, decisions, closed appeals, audit log) | 1 year | `moderationQueue.enqueuedAt` (state=decided), `moderationDecisions.at`, `appeals.createdAt` (open ones stay), `auditLog.at`; TTL |
| Conflict backups | 30 days | `saves/*/conflict/`; Storage lifecycle |
| Upload inboxes (save, Blueprint, showcase photo) | 24 hours | `*/incoming/`, `plans-incoming/`, `showcase-incoming/` |
| Moderation images | 90 days | `review/` |
| Data download package | 7 days | `exports/` |
| Deleted account/profile data | 30-day undo + permanent deletion (at the latest after 60 days, backups included) | `processDeletionsHourly` -> `purgePlayer` (Blueprint and showcase files are collected BEFORE the documents are deleted; including stickers left on other people's entries); a pending deletion older than 60 days raises the `stuckDeletions` alarm; orphan file scan (`saves/`, `snapshots/`, `plans/`, `showcase/`) |
| Idempotency, rate limits, pairing/parent codes | 24 hours / 1 day / 1 day | TTL |

`purchases` (legal retention) is not deleted; only `playerId` is cleared. **Open (Legal):** the proposed "3 years after account deletion" for the consent record is not implemented yet; for now `purgePlayer` deletes the consent record together with the profile. Once the legal opinion arrives, it moves to a separate retention collection.

### 3.12 Deletion flows

**1.0 — "Delete my data"** (Parent area):

1. Parent gate.
2. An illustrated + written summary of what will be deleted: island, character, Blueprints, album, backups, settings. Purchases are not deleted (they are tied to the store account; they come back via "restore").
3. Suggestion: "Export my island first" (docs/41).
4. Confirmation: typing the 4-digit number shown on screen.
5. The entire app data directory, caches and files covered by backups are deleted; a new `playerId`/`deviceId` is generated; the first-launch flow starts.
6. An informational note about the old copy in the operating system backup: it is overwritten by the next backup.

**1.5 — deletion from the parent dashboard:**

| Option | Effect |
|---|---|
| Turn off online features | §3.9 requirement 9; server data is deleted after 30 days |
| Delete the child profile | profile, friendships, stickers, snapshot, cloud save: **immediately** invisible to others; 30-day undo window; then permanent deletion (within 60 days at the latest, backups included) |
| Delete the account | all profiles + the Auth record; the same 30-day window |
| Delete immediately and permanently | waives the 30-day window; with a confirmation email; permanent within 72 hours |
| Download my data | save file (`.minik`) + a readable dump of the profile and consent summary |

**Parent dashboard data rights (B3, compliance C-04, C-05):** Parent area -> Online -> **My data**:

| Right | Implementation |
|---|---|
| Review data | `dataSummary`: profile card, consent record and **counts** only (friends, pending requests, blocked, visits, stickers, reports, Blueprints, backups); no one else's data. Works even if consent has been withdrawn |
| Export | `exportData({requestId})`: a zip (README, `data.json`, `save/current.minik`) is written to Storage; the client downloads and shares/saves it (the `.minik` opens via "import"). At most 2 distinct requests per day; a retry with the same `requestId` does not use up quota |
| Stop online | `consentRevoke` + cloud sync stops + listeners close; backup list/restore closes (the Storage rule requires `cloudSave` consent); local gameplay continues; server data is deleted after 30 days |
| Delete the account | typing the 4-digit number on screen + a **fresh** parent gate (the parent area token above is not enough) + `accountDelete({requestId})`; all profiles are hidden from others immediately, **30-day undo window** (`executeAfter`), then permanent deletion. While a deletion is pending, a second request returns the SAME window (it is not extended). The dashboard shows the permanent deletion **date** (no countdown); "undo deletion" calls `deletionCancel({requestId})`. Immediate/permanent deletion cannot be shortened from the client (only via the email confirmation link) |

K15: the 30-day undo window is a **safety delay** (like the 30 s wait at the parent gate and the 3-minute Pearls undo window), not a gameplay timer, and is exempt from the K15 "0 timers" criterion; it is not shown in the child HUD, and in the parent area it is shown as a date, not as a countdown.

Deletion is a Cloud Function job; the deletion step for every collection and Storage path is defined in the `deletionManifest` list. If a new collection is added without being added to the list, a CI rule test breaks.

### 3.13 Legal requests, copyright and impersonation

- **Copyright/trademark/impersonation complaints:** support email + web form (on the privacy policy page). The content is reviewed within 72 hours; if the complaint is justified it is removed, the owner receives a category notice, and there is a right of appeal.
- **Illegal content concerning child safety:** immediate removal, secure preservation of evidence, notification to the competent authorities under applicable law. The process is written in the incident response playbook; it is verified with a lawyer before 1.5.
- **Requests from official authorities:** only through a lawyer; the data held is already minimal.

### 3.14 Operations decision (1.5 gate)

For 1.5 to start, the following need written answers (plan §15 question 9):

| Question | Minimum acceptable answer |
|---|---|
| Who does the reviewing? | at least 1 named person + a backup; or a contracted service |
| Weekly time allotted? | capacity model: in 1.5 only reports and ambiguous names (low expected volume); in 1.6, pre-publication review at 30–60 s per item |
| Reviewer wellbeing? | the probability of encountering severe content is low but not zero; an escalation path is defined |
| Kill switch: who, how? | remote config switches (docs/40 §3.10); can be turned off by phone within 10 minutes |
| Cost? | within the server cost budget per player (plan §13 item 68) |

If there is no answer: 1.5 opens with **cloud save** only (social switches stay off); cloud save requires no moderation.

---

## 4. Data

```json
{
  "GuardianSettings": {
    "typing": false,
    "showExternalText": false,
    "showExternalDrawings": false,
    "purchaseGate": true,
    "monthlySpendLimit": 250,
    "breakReminder": false
  },
  "ConsentRecord": {
    "profileId": "p_7f3c…",
    "accountUid": "fb_…",
    "state": "none | pending_verification | granted | reconsent_required | revoked",
    "method": "vpc_provider_card",
    "policyVersion": "2027-01",
    "ageBand": "under_13",
    "features": { "cloudSave": true, "friendsVisit": false, "receiveStickers": false, "publishPlans": false },
    "grantedAt": 0,
    "revokedAt": null
  },
  "Report": {
    "reportId": "rp_…",
    "ref": { "kind": "snapshot", "ownerId": "p_…", "snapshotVer": 12 },
    "category": "offensive | bothering | impersonation | other",
    "context": "visit",
    "reporterId": "p_…",
    "weight": 1.0,
    "at": 0
  },
  "ModerationItem": {
    "itemId": "mi_…",
    "ref": { "kind": "name", "ownerId": "p_…", "surface": "creation", "targetId": "cr_0012" },
    "state": "auto_check | needs_review | approved | rejected | hidden | appealed | withdrawn",
    "priority": "P1",
    "autoFindings": [{ "rule": "stem", "category": "profanity" }],
    "contentDigest": "a41c…",
    "ownerAgeBand": "13_15",
    "createdAt": 0,
    "dueAt": 0
  },
  "ModerationDecision": {
    "itemId": "mi_…", "by": "mod_01", "action": "reject", "category": "contact", "ruleRef": "33-3.4", "at": 0
  },
  "Sanction": { "profileId": "p_…", "step": 1, "until": 0, "reason": "three_rejects_30d" }
}
```

- `GuardianSettings` is in the save in 1.0 (parental relaxations in `Player.settings.relaxations`; empty = default Kid Mode). The others are schema only in 1.0 (docs/47); there is no data.
- The `ConsentRecord.method` values are fixed after the legal review. B2 code: VPC methods in `docs/backend/parental-consent-vpc.md` §4; a person's own consent is `self_adult` / `self_teen`; rejection is `vpc_denied`.
- **Mixed audience (ADR 0010):** who gives consent is determined on the server from the age band + the country threshold (`age-policy.ts`): under 13 always requires verifiable parental consent (VPC); an adult gives their own consent on a single screen; 13-17 depends on the country threshold. `audienceMode = "kids"` applies the under-13 rules to everyone. Wire contract: `consentRequest` (VPC session `session`), `consentScopes` (scope on/off), `ConsentWebhookBody` (`account-wire.ts`).
- Additional server-only record fields (not in the wire response): `approved` (verified maximum scope), the pending VPC session (`vpcSessionId`, `vpcExpiresAt`, `vpcUrl`), `requested`. The parent's email is never written to any document.
- `moderationCheck` single wire contract (B2): request `{kind: "name", text, locale?}`, response `{status: approved | rejected | pending, category | null}` (`account-wire.ts`; client and server share the same schema). Nickname: closed set for under-13 and 13-17; an adult's free text (`accountLink.profile.nickText`) goes through the server name filter.
- `Report.reporterId` is never shown to the reported party.

---

## 5. Failure cases

| Case | Cause | Prevention | Detection | Recovery |
|---|---|---|---|---|
| Protection setting missing/corrupt in the save | corruption, old version | schema defaults | load validation | falls back to the **most protective** defaults |
| A parental setting changed outside the gate | bug | setting commands require a gate token | command validator | command rejected; diagnostic log |
| "Delete my data" interrupted | process killed | a deletion marker file is written first | marker file at launch | deletion completes from where it stopped |
| Server filter unreachable (1.5) | network | — | `offline`/`timeout` | content stays `pending`, visible only to its owner; the game continues |
| Queue overflowed (1.6) | volume | capacity fuse | queue metrics | `social.publish_paused` |
| False rejection | filter/human error | `allow` list, second review | appeal rate | appeal -> approval; rule/list fix |
| False approval (inappropriate content live) | the filter missed it | multi-layer pipeline | report | hide -> review -> reject; digest added to the block list |
| Mass unjustified reports | brigading | weighting rules | report clustering | content restored; reporter weight lowered |
| Consent revoked but data remained | deletion job failed | `deletionManifest` + retries | daily reconciliation job: count of remaining documents for `revoked` profiles | alarm + manual completion; 60-day cap |
| Age band misdeclared | the parent chose `adult` | VPC + rule: the declaration is the parent's responsibility | reports, review signals | profile moved to the child band, public content turned off, parent notified |
| A reviewer saw personal data | tool bug | field restrictions in the tool | access log audit | access log + tool fix |
| Emergency | wave of serious abuse | kill switches | monitoring | social surfaces shut off; the game continues locally |

---

## 6. Tests and acceptance criteria

**Contract tests (`MOD-Cxx`)** — `LocalModerationService`, `FakeModerationService` (fake server), and the real backend in 1.5.

| ID | Criterion |
|---|---|
| MOD-C01 | While consent is not `granted`, `submit`/`report` return `consent_required` (fake/real) or `unavailable` (local) |
| MOD-C02 | `checkText` is synchronous in every implementation and gives the same verdict for the same input |
| MOD-C03 | Content that is not `approved` is returned to no profile other than its owner |
| MOD-C04 | When the same content digest is submitted a second time, the cached decision is returned and no new queue item is created |
| MOD-C05 | After a report, the content does not appear in the reporter's queries |
| MOD-C06 | After profile deletion, 0 documents/files on every path in `deletionManifest` |
| MOD-C07 | For a child profile, `visibility: public` and discovery read requests return `denied` |
| MOD-C08 | While a sanction is active, publishing requests return `denied`; local game commands are unaffected |
| MOD-C09 | While `social.publish_paused` is on, public submissions return `unavailable`; the friend circle works |

**Security Rules tests (1.5, emulator):** for every requirement in the §3.9 table, at least one "should be denied" and one "should be allowed" test.

**Unit (1.0)**

- Protection setting corrupt/missing -> most protective defaults.
- Parental setting commands are rejected without a gate token.
- "Delete my data": process-kill injection at every step -> deletion completes on relaunch, no half-finished state remains.

**Playwright (1.0)**

- In the default build, the child HUD has no store, prices, external links or keyboard input.
- After "Delete my data", the first-launch flow runs; the old island is inaccessible.

**Acceptance criteria (1.0)**

1. Kid Mode defaults match the table exactly; every setting is behind the gate.
2. "Delete my data" works (plan §16 DoD).
3. MOD-C01–C02 green on the local implementation, MOD-C01–C09 green on the fake server.
4. The Kids Category / Families checklist (docs/42 §3.10) fully ticked.

**Acceptance criteria (1.5, G14)**

1. The tests for the nine requirements in §3.9 are green on the real backend.
2. The legal review ADR is written; the open questions in §3.10 are closed.
3. The DPIA document is complete.
4. Deletion drill: create a test profile -> fill it -> delete it -> 0 residue.
5. Kill-switch drill: social surfaces off on all clients within 10 minutes at most after the switch is flipped.
6. The §3.14 operations questions answered in writing.

---

## 7. Dependencies

| Document | Relationship |
|---|---|
| docs/32 | local filter, `nameStatus`, UGC surface inventory, drawing risk |
| docs/29 | consent flow, friendships, visits, stickers, discovery closed to children |
| docs/40 | Firestore/Storage structure, Security Rules, remote config, deletion jobs |
| docs/42 | parent gate, store policy compliance list, rate-limit infrastructure, App Check |
| docs/30 | validation of published Blueprints |
| docs/25 | purchase gate, spending limit |
| docs/43 | analytics consent and data inventory |
| docs/41 | airplane-mode guarantee (requirement 9), export |
| docs/64 | release checklist: privacy policy, store forms |
| docs/47 | `GuardianSettings`, `ConsentRecord`, `Report`, `ModerationItem` schemas |

---

## 8. New constants (proposed)

| Constant | Value | Note |
|---|---|---|
| Purchase gate lock | `child_mode.purchase_gate_locked = true` | finalized with the store listing decision (plan §15 question 6) |
| "Delete my data" confirmation code | 4 digits | — |
| Public automatic hiding | 3 trusted reporters within 24 hours, or 1 in a severe category | 1.6 |
| Reports per profile | 10 per day | 1.5 |
| New account report weight | 0.5 (account age < 7 days) | 1.5 |
| Low-accuracy weight | 0.25 (approval < 20% over the last 20) | 1.5 |
| Blueprint publishing | account age >= 7 days, 5 per day | 1.5; same as docs/30 |
| Public submission | account age >= 14 days, 3 per week | 1.6 |
| Wait after rejections | 3 rejections / 24 hours -> 24 hours | 1.5 |
| SLA | P0/P1 24 hours, P2 72 hours, P3 48 hours | 1.5; verified against operational capacity |
| Capacity fuse | queue > 200 or oldest P3 > 72 hours | 1.6 |
| Sanction window | 90 days | 1.5 |
| Sanction durations | 7 days / 30 days | 1.5 |
| Deletion undo window | 30 days (plan §7.5); permanent deletion by day 60 at the latest | 1.5 |
| "Delete immediately" period | 72 hours | 1.5 |
| Retention: visit records | 30 days | 1.5 |
| Retention: stickers | at most 180 days | 1.5 |
| Retention: reports/decisions | 1 year | subject to legal review |
| Retention: consent record | 3 years after account deletion (proposed) | subject to legal review |
| Retention: aggregated analytics | 14 months | docs/43 |
| Unused device record | 180 days | docs/40 |
| Kill-switch propagation time | <= 10 min | docs/40 remote config |
