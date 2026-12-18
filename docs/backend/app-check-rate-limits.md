# App Check and rate-limit policy

> Source: `docs/42`, `docs/33` §3.6. Nothing is deployed; this policy is applied when writing Functions and rules.

## 1. App Check

| Topic | Decision |
|---|---|
| Provider | iOS: App Attest (fallback DeviceCheck). Android: Play Integrity. Web (admin tool only, internal): reCAPTCHA Enterprise |
| Enforcement | `enforceAppCheck: true` for Firestore, Storage and **all** callable Functions. Exceptions: none |
| Token consumption | High-value endpoints (purchase verification, account deletion, export, consent) use `consumeAppCheckToken: true` (replay protection) |
| Additional check | Reject at Functions entry if `request.app` is missing; additionally check Auth and `ConsentRecord` |
| Failure behavior | App Check fails: the client shows online features as `unavailable`; local gameplay is unaffected |
| Emulator | Debug token only in the local/CI emulator; never in a production build. The debug token is never committed to the repo (secret scanning) |
| Monitoring | App Check metrics weekly; on a new release the order is `unenforced` -> monitoring -> `enforced` |

## 2. Rate limits

Server-side, per user (`uid`/`playerId`) and per device where needed; counters in `rateLimits/{key}` (TTL). On overrun a `resource-exhausted` error; on the client a "try again shortly" pictogram.

| Action | Limit |
|---|---|
| Blueprint publishing | Account age >= 7 days; 5 per day |
| Snapshot publishing | 1 per 10 minutes |
| Name change (published content) | 3 per day per content item |
| Resubmission after a rejected name | 3 rejections / 24 hours -> free text disabled for 24 hours |
| Report | 10 per day per profile |
| Pairing token generation | 10 per hour per profile |
| Parent code attempt | 5 per hour per account; 1-hour lockout after 5 wrong attempts |
| Consent (verifiable parental consent, VPC) attempt | 5 per hour per email |
| Cloud save upload | 2 per minute per device; size cap via ticket |
| Purchase verification | 5 per minute per profile |
| Data export | 2 per day per account |
| Account deletion request | 3 per day per account |
| Public submission (1.6) | Account age >= 14 days; 3 per week |
| Stickers | `docs/29` §3.10 |

## 3. Abuse

- A profile that exceeds several rate limits in a short time has its `trust` value lowered; lower `trust` reduces the weight of its publishing and reports.
- Consecutive App Check failures or a suspicious pattern: temporary (1-hour) online lockout for that uid; visible in the moderator tool.
- All limits are set through remote config (`config/flags`); the defaults are this table.
- Budget protection: a `maxInstances` cap for Functions and project budget alerts (50%/90%/100%); on overrun, public surfaces are shut off (`docs/40` cost section).

## 4. Security Rules principles (summary)

1. Default deny: `match /{document=**} { allow read, write: if false; }`.
2. `entitlements`, `pearlLedger`, `moderationQueue`, `purchases`, `reports`, `decisions`, `sanctions`, `appeals`, `auditLog`: the client cannot write; reads are closed or allowed only when `request.auth.token.moderator == true`.
3. `players/{playerId}/**` only when `ownerUid == request.auth.uid` and `hasConsent()`.
4. Storage: client writes to `snapshots`, `review`, `plans`, `exports` are closed; only `moderator` reads `review`.
5. No rule uses `if true`. Check: `node scripts/check-backend-security.mjs` (CI).
