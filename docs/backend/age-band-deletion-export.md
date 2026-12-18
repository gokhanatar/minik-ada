# Age band, account deletion and data export (1.5)

## 1. Age band (no date of birth is stored)

- Date of birth is **never** requested, stored or derived anywhere.
- When a profile is created, a neutral choice follows the parent gate: **child** (default) or **adult**. The choice does not ask for an age; the screen shows the question "Bu profili kim kullanacak?" ("Who will use this profile?") and two illustrated options.
- Stored: `players/{playerId}.ageBand`, only `child` | `adult`. A single bit.
- Safe default: `child` when in doubt. An `adult` profile can only be selected after passing the parent gate and may be used by the account owner (an adult).
- Even an `adult` profile sits under the account owner's parent account; public surfaces can be opened only for `adult` (`docs/33` §3.9 condition 6) and are closed in 1.5.
- Changing the band: only through the parent gate; a change from `child` -> `adult` shows a new consent and policy; `adult` -> `child` takes effect immediately and public content becomes hidden.
- Moderators see the age band only as `child`/`adult`.
- The store age rating is independent of this (`docs/store/`).

## 2. Account and profile deletion (30 days)

| Action | Immediately | Within 30 days | Afterwards |
|---|---|---|---|
| Turn off online features | Online writes stop | Server data can be restored | Permanent deletion on day 30 |
| Delete a child profile | Hidden from others; friendships are severed; publications are withdrawn | Parent can choose "Geri al" ("Undo") | Permanent deletion; including backups, within 60 days at most |
| Delete the account | All profiles handled the same way; Auth record disabled | Undo window | Auth record and all data are deleted |
| Delete immediately and permanently | Parent waives the 30-day window; confirmation email | - | Permanent deletion within 72 hours |

Steps:
1. Parent gate + re-authentication (email link).
2. The screen states what will be deleted (island, blueprints, cloud save, friendships, stickers) and **what will not be deleted** (purchases are tied to the store account; the verification record is kept for the legal retention period with its link to the person severed). Recommendation: export first.
3. The `deleteProfile` / `deleteAccount` Function writes `accounts/{uid}.deletion{requestedAt, effectiveAt = +30g}` and hides all content.
4. A scheduled (daily) job deletes the records whose `effectiveAt` has passed, following the `deletionManifest` list. Every Firestore collection and Storage path is defined in this list; a collection missing from the list breaks the CI rules test.
5. After deletion: queries return 0 documents (MOD-C06). Data drops out of backups within 60 days at most. Local device data is deleted separately via "Verilerimi sil" ("Delete my data").
6. Retained in anonymized form: the purchase verification record (`playerId` is deleted), moderation `decisions` (no content summary; identity removed; legal retention period for severe violations).
7. The parent receives a deletion-completed email; the email address is then deleted as well.

## 3. Data export

- Trigger: "Verilerimi indir" ("Download my data") in the parent dashboard (parent gate + re-authentication).
- The `exportData` Function (callable, rate limit: 2 per account per day) produces `exports/{uid}/{requestId}.zip`.
- Contents: the save file (`.minik`, which can also be opened locally) + a readable dump (`profile.json`, `consents.json`, `friends.json` with pseudonymous IDs only, `plans.json`, summaries in `sanctions.json`).
- Not exported: data belonging to other users (a pseudonym instead of the friend's identity), moderator notes, the identity of reporters, internal security fields (`trust`).
- Delivery: a Storage signed link valid for 7 days; the package is deleted after download. The link is sent only to the account email.
- Turnaround: at most 30 days from the request (target: minutes).
- Format: JSON + `.minik` (common, machine-readable; GDPR Art. 20 portability).
