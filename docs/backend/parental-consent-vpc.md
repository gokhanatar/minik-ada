# Verifiable parental consent (VPC) flow (1.5)

> Design + provider-agnostic code (B2). Scope: 1.5 (online launch, behind `VITE_ONLINE`). 1.0 has no accounts and no consent. Sources: `docs/29` §3.6, `docs/33` §3.9 condition 1, §4 `ConsentRecord`, `docs/adr/0010-mixed-audience.md` (mixed audience). The choice of method and provider is a decision for the product owner and legal review; the code does not depend on either.

## 1. Principle

- The account always **belongs to the parent**. The child does not create an account and does not provide an email address.
- Everything online is off by default. No social/cloud document can be written without `ConsentRecord.state == granted` (Security Rules `hasConsent()` + Functions entry point).
- The consent method gives reasonable assurance that the parent is **not a child**. **A credit card is not required**; a card is accepted as a store age gate but is not imposed as the only path (it excludes families without a card and collects extra sensitive data).

## 2. Methods (tiered)

| Tier | Method | Sufficient when | Note |
|---|---|---|---|
| A | Email plus: a link to the parent's email; then, 48 hours later, a second confirmation email with a revoke link | Only for uses where data is **not disclosed** externally: cloud save (visible to the owner only) | COPPA "email plus" is for internal use only; not sufficient if there is disclosure |
| B | Device parental gate + an operating-system family sharing approval signal (Apple "Ask to Buy"/Screen Time, Google Family Link) | Friends / visits key | If a platform signal exists, it is recorded as the method; if not, falls back to C |
| C | **Knowledge-based check** without an identity document: email code to the parent account + short multiple-choice questions written for parents (ones a child cannot answer, requiring adult knowledge) | Friends / visits key | Answers are not stored; only pass/fail and the timestamp |
| D | Video call or ID photo | **Not used** | Violates data minimization; only if a lawyer deems it mandatory |
| E | Small-amount card transaction | An alternative only if the parent **chooses** it | After the transaction, card data is not kept on the server (it stays with the payment provider) |

Decision: for friends and visits (which involve disclosure), **B or C is mandatory**; A alone is not sufficient. For cloud save alone, A is sufficient. Each consent key is separate (`docs/33` §3.9).

## 3. Flow (mixed audience: who gives consent)

The **server** decides who gives consent (`consentRequest`): age band + country threshold (§9). The client only requests.

```
An online feature is opened for the FIRST TIME (real flow; not "Yakında" / "Coming soon")
  -> Neutral age screen (only the band is written to the device; skipped in kids mode)   [§9]
  -> Parent area -> "Çevrim içi izinler" ("Online permissions") (behind the parent gate)
  -> Scopes are selected (all start off; stickers/Blueprints cannot be selected while friends is off)
  -> Client: guest identity -> accountLink (profile: band, nickname IDs, emblem) -> profileActivate -> consentRequest
  A) band that needs parental permission (under 13; 13-17 depending on the country threshold):
       Server: VpcProvider.start(...) -> session; ConsentRecord = pending_verification
       Parent verifies on the provider page (fake in the emulator: scenario via `parentContact` prefix)
       Provider -> consentWebhook (HMAC) or client polls consentGet -> granted (or none)
  B) band that gives its own consent (adult; 13-17 past the threshold):
       Single screen: scopes + "Onaylıyorum" ("I agree") -> granted directly (method: self_adult / self_teen)
  -> Toggle permission scopes: consentScopes (turning off is free; anything beyond what was verified needs new verification)
  -> Revoke: consentRevoke (at any time; writes close immediately, the game continues locally)
  -> capabilities() is updated; online opens
```

The profile document (age band, nickname **IDs**, emblem) is created **before** the VPC session; no other data is written until consent arrives; if consent is denied it stays `none`, and a `pending` record is purged after 7 days. This order is confirmed in legal review (§11). Every step is idempotent; an interrupted flow stays `pending`; while `pending`, no online write is enabled.

## 4. ConsentRecord

| Field | Description |
|---|---|
| `playerId` | The approved child profile |
| `scope` | `cloud_save`, `friends_visits` (separate records) |
| `state` | wire state: `none`, `pending_verification`, `granted`, `reconsent_required`, `revoked` (docs/33 §4). `pending_verification` expires after 7 days -> `none` |
| `method` | `email_plus`, `platform_family`, `knowledge_check`, `card_micro` (VPC); `self_adult`, `self_teen` (the person's own consent); `emulator` (emulator/test only); `vpc_denied` (denial record). Values are fixed after legal review |
| `grantedAt`, `revokedAt` | Timestamps |
| `policyVersion` | Policy version at the time of consent |

Server-only extra fields (not in the wire response): `approved` (the verified maximum scope; `consentScopes` toggles within it), `vpcSessionId`/`vpcExpiresAt`/`vpcUrl` (pending session), `requested` (scopes requested from the parent). Writer: the server only. Retention: 3 years after account deletion (to be confirmed by a lawyer). The parent's email is not duplicated in the record; it is linked by `uid`.

## 5. Re-consent and revocation

- If the policy or the data inventory **changes materially**, `policyVersion` is incremented; the old consent becomes `expired`, online writes close, local play continues. The parent is notified.
- Revocation: via the panel or the email link. Effect: `state: revoked`; online writes close immediately; server data is deleted after 30 days (`age-band-deletion-export.md`); the game runs fully offline (`docs/33` §3.9 condition 9).
- If the parent's email bounces, consent becomes `expired` after 14 days.

## 6. Abuse prevention

- The parental gate requires adult knowledge; it is meant to stop a child getting through alone and does not count as authorization. The real assurance is the email/platform signal.
- Maximum number of profiles from the same email: 4. Consent attempts: 5 per hour per email (`app-check-rate-limits.md`).
- Method C questions are drawn at random from a pool; a wrong answer triggers a 1-hour wait.

## 7. Acceptance tests

| Code | Test |
|---|---|
| MOD-C01 | Writes to `players/*`, `islands/*` from an account without consent are rejected (rules test) |
| VPC-01 | While `pending`, `capabilities()` has online off |
| VPC-02 | After revocation, writes are rejected and local play works without issues |
| VPC-03 | `expired` when the policy version is incremented |
| VPC-04 | `friends_visits` cannot be enabled with A alone |

## 8. Provider interface and options

The code is provider-agnostic: handlers only look at the `VpcProvider` interface (`apps/server/src/vpc/provider.ts`).

```ts
interface VpcProvider {
  readonly id: string;
  start(req: { uid, playerId, features, policyVersion, parentContact? }): Promise<VpcSession>; // {id, method, expiresAt, url|null}
  status(sessionId): Promise<"pending" | "approved" | "denied" | "expired">;                    // poll if the webhook is late
  verifyWebhook(rawBody, signatureHex): ConsentWebhookBody | null;                              // HMAC-SHA256, constant-time
}
```

| Implementation | File | Use |
|---|---|---|
| `EmulatorVpcProvider` | `vpc/emulator.ts` | Emulator and tests. **No real verification.** Scenario via the `parentContact` prefix: `approve*` approves, `deny*` denies, `expire*` expires, anything else waits (resolve manually with `resolve()`). Selected only in a `demo-*` emulator project |
| `ExternalVpcProvider` | `vpc/external.ts` | **Empty adapter skeleton** for the real provider. Until a choice is made, `start/status` return `vpc_unavailable`; webhook signature verification is ready. Credentials come from Secret Manager (`MINIK_CONSENT_WEBHOOK_SECRET`, `MINIK_VPC_API_URL`); not in the repo |

The webhook body is the single contract (`ConsentWebhookBody`, `packages/schema/src/account-wire.ts`): `{uid, playerId, sessionId?, outcome: approved|denied, features, method, policyVersion}`, `x-minik-signature` = HMAC-SHA256(secret, raw body).

**Provider options (the product owner decides, with legal review):**

| Option | Method accepted under COPPA | Pros | Cons |
|---|---|---|---|
| Card verification (small-amount transaction) | Yes ("monetary transaction" method) | Widespread, easy to verify | Excludes families without a card; dependency on a payment provider; must be an alternative at the parent's request (§2 tier E) |
| Government ID verification (document/selfie) | Yes ("government-issued ID" method) | Strong assurance | Sensitive data, against data minimization; only if a lawyer deems it mandatory (§2 tier D) |
| Knowledge-based check | Yes ("knowledge-based authentication") | No sensitive document; answers not stored | Requires a provider/license; limited country coverage |
| Video call / signed form | Yes | — | Costly, does not scale |
| Email plus | Only if data is not disclosed externally | Cheap | **Not sufficient** for friends/visits (§2) |

A platform signal (Apple Ask to Buy / Google Family Link) is additional assurance and does not count as VPC on its own. The chosen method is recorded in the `ConsentRecord.method` value and in the `docs/store/gizlilik-*.md` labels.

## 9. Age band and country threshold (ADR 0010)

Single source: `packages/schema/src/age-policy.ts` (same code for client, server and fake server).

| Band | Consent | Nickname | Public |
|---|---|---|---|
| `under_13` | always parental permission (VPC) | closed set (word picker) | none |
| `13_15`, `16_17` | country threshold (below): parent if the band's **youngest** age is below the threshold, otherwise self | closed set | none |
| `adult` | self (single screen, scopes) | free text + server name filter | verified adult |

**Country table** (`CONSENT_AGE_BY_COUNTRY`; coarse country code `accountLink.profile.country`, from the locale region; if absent the default is **18**, conservative): TR 18; US 13 (COPPA); GB/CA/AU 13; EU (GDPR Art. 8): AT 14, BE 13, BG 14, HR 16, CY 14, CZ 15, DK 13, EE 13, FI 13, FR 15, DE 16, GR 15, HU 16, IE 16, IT 14, LV 13, LT 14, LU 16, MT 13, NL 16, PL 16, PT 13, RO 16, SK 16, SI 16, ES 14, SE 13. **These values are design input, not legal opinion; legal review finalizes them (U-08, C-01).**

**Audience mode** (`audienceMode`): `mixed` (default) | `kids` (Kids Category: the age screen is skipped, everyone is `under_13`). Single parser `parseAudienceMode`; client `VITE_AUDIENCE_MODE`, server `MINIK_AUDIENCE_MODE`. An unrecognized value counts as `kids` (a typo never downgrades to a less protective mode). In `kids` mode the server records the profile as `under_13` regardless of what was declared, an `ab` claim becomes `under_13`, and a free-text nickname is rejected.

**Neutral age screen:** when an online feature is opened for the first time (never in the default "Yakında" / "Coming soon" build), with no steering (no default age and no hint), an age number wheel (4..99; large digits + counting dots, for a child who cannot read). Only `{band, country}` is written to the device; age/date of birth/year is not stored. Changing it is behind the parent gate; once the server profile exists it is locked locally (`band_locked`; delete/recreate the profile).

## 10. Server-authoritative checks

| Check | Where |
|---|---|
| Consent mode (`parent`/`self`) is derived on the server from band + country | `consentRequest`, `consentScopes` (`client-api.ts`) |
| `granted` only via webhook/polling (parent) or own consent (adult) | `consentGrant`, `consentReconcile` (`account.ts`) |
| No social call without consent: friendship, visits, stickers, visibility, analytics | `eligible()`/`hasConsent()`/`consent_required` (handlers) + Security Rules `consent()` |
| `reactions` cannot be created from the client (only `stickerLeave`) | `firestore.rules` |
| `public` only with an `ab == adult` claim + verified adult | rules + `visibilitySet` |
| `requestId` idempotency (social calls that create documents) | `idempotent()` (`pairing*`, `parentCode*`, `visitRecord`, `stickerLeave`, `report`) |
| An adult's free-text nickname is not sent to an under-13 viewer | `cardOf()` (including friend/request/block lists) |
| **Every** friendship needs individual parental approval (B3): `friendsVisit` consent on the approving side; VPC-verified consent on the side that needs a parent (the person's own `self_*` consent does not count); re-check on activation (`approvedBy`, counter-approval, block) | `friendResolve` (`consent_required`, `parent_approval_required`, `request_invalid`) + `firestore.rules` (`friends`/`friendRequests` writes closed; a profile without consent cannot read requests) |
| When consent is revoked, pending requests are dropped, parent codes become unusable, cloud backup closes | `consentRevoke`; `backupList`/`backupRestore` require `cloudSave` consent; `storage.rules` reads of `history/` and `conflict/` |
| Data rights do not depend on consent (review, export, deletion) | `dataSummary`, `exportData`, `accountDelete`, `deletionCancel` only require profile ownership |

## 11. Open items

- **Provider choice** (product owner) and wiring up `ExternalVpcProvider`: contents of `start/status`, mapping of provider events.
- **Legal review:** country table values; creating the profile document (band, nickname IDs, emblem) before VPC; adding the `country` field to the data inventory; whether adult <-> child friendships are allowed (product + legal); verification of an adult's `adultVerified` (public) status.
- `purchaseVerify` works without consent too (decision B1: the store transaction is behind the parent gate, and the record under `purchases/` holds the transaction ID + product; it is not social/publishing). Whether to add a consent requirement for under-13s is a legal + product decision.
- Server-side flow for changing the age band (today: delete/recreate the profile).
- Collecting the real parent identity (Apple/Google/email link) is native plugin work; the emulator uses a fake Google identity (`parent-identity.ts`).
