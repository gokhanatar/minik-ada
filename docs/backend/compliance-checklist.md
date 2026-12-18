# KVKK / GDPR / COPPA compliance checklist

> This is a design input, not legal advice. KVKK is the Turkish Personal Data Protection Law (Law No. 6698). Gate: legal review before 1.5 (`docs/33` §3.10). Status column: Designed (document/rule exists), Coded (B2/B3: code + tests exist, behind `VITE_ONLINE`), To be coded (1.5), Legal (awaiting legal opinion).

## 1. General principles

| # | Requirement | Legal basis | How we meet it | Status |
|---|---|---|---|---|
| U-01 | Data minimization | COPPA; GDPR Art. 5(1)(c), 25; KVKK Art. 4 | `data-inventory.md` is the definitive list; no date of birth, name, photo or location | Designed |
| U-02 | Purpose limitation | GDPR Art. 5(1)(b); KVKK Art. 4 | Purpose column for every field; a new field requires an ADR | Designed |
| U-03 | Storage limitation | COPPA written retention policy; GDPR Art. 5(1)(e); KVKK Art. 7 | Retention periods in the inventory (`docs/33` §3.11.1 table); primary: scheduled `cleanupDaily` + `processDeletionsHourly` (visits 30 d, stickers 180 d, reports/decisions 1 year, showcase week + 52 weeks, conflict backup 30 d, deleted account 30 d + at most 60 d, orphaned-file sweep); fallback: Firestore TTL (`expireAt`, `firestore.indexes.json`) + Storage lifecycle (`storage-lifecycle.json`); emulator test with time advance (`retention.test.ts`), `retention.test.ts` (config ↔ constant match) | Coded (not deployed; the lifecycle rule is applied to the bucket MANUALLY; 3-year retention of consent records: Legal) |
| U-04 | Transparency / notice | COPPA; GDPR Art. 12-14; KVKK Art. 10 | Plain-Turkish privacy policy + illustrated summary for children; direct notice to the parent | Designed |
| U-05 | Security | COPPA; GDPR Art. 32; KVKK Art. 12 | Security Rules, App Check, rate limiting, access logging, secret scanning | To be coded |
| U-06 | Records of processing | GDPR Art. 30; KVKK VERBIS (data controller registry) assessment | `data-inventory.md` is the single source | Designed |
| U-07 | Data breach notification | GDPR Art. 33-34 (72 hours); KVKK Art. 12(5) (as soon as possible; 72 hours in practice) | Breach section of `incident-response.md` | Designed |
| U-08 | International transfer | GDPR Chapter V; KVKK Art. 9 | Firestore/Storage in the EU region (europe-west); a data processing agreement (DPA) is signed | Legal |
| U-09 | Processor agreements | GDPR Art. 28; KVKK Art. 12 | Google Cloud DPA; no other third-party SDKs | Legal |
| U-10 | No third-party SDKs (ads/analytics/social) | COPPA; Kids/Families policies | Package scan in CI; `docs/store/kids-families-checklist.md` | Designed |

## 2. Child-specific

| # | Requirement | COPPA (under 13) | GDPR Art. 8 (13-16, by country) | KVKK (cautious: guardian consent under 18) | How we meet it | Status |
|---|---|---|---|---|---|---|
| C-01 | Verifiable parental consent | Yes | Reasonable efforts | Explicit consent, guardian | `parental-consent-vpc.md`; `ConsentRecord`; `VpcProvider` interface + emulator implementation + real provider skeleton (B2) | Coded (provider choice and method: Legal) |
| C-02 | No data without consent | Yes | Yes | Yes | Rules `consent()`; `hasConsent()` at the Functions entry point; no social/publishing/analytics call goes through for an under-13 user without consent (ACC-W17, `age-consent.test.ts`, rules tests) | Coded |
| C-03 | Separate consent for disclosure to third parties | Yes | Yes | Yes | "Arkadaşlar ve ziyaret" ("Friends and visits") is a separate toggle | Designed |
| C-04 | Parent's right to review, delete and stop collection | Yes | Art. 15, 17, 18 | Art. 11 | Parent panel (Çevrim içi -> Verilerim / Online -> My Data): review with `dataSummary`, download/share a zip with `exportData`, stop online features, delete with `accountDelete` (4-digit number + fresh gate, 30-day undo, `deletionCancel`); contract RGT-W01..W05 (3 backends), rules tests, `online-ebeveyn.spec.ts` (B3) | Coded (fast deletion via an email confirmation link: server ready, email sending is Legal/Ops) |
| C-05 | Withdrawal of consent | At any time | Art. 7(3) | At any time | Panel (Verilerim -> Çevrim içini durdur / My Data -> Stop online) and the permissions panel's "Onayı geri çek" ("Withdraw consent"): `consentRevoke`; on withdrawal, pending friend requests are dropped, backup listing/restore (Storage rule + handler) and social calls are closed, cloud sync stops, local play continues; withdrawal via email link: To be coded | Coded (panel); email link To be coded |
| C-06 | Not asking a child for more information than necessary | Yes | Yes | Yes | No free text, chat or photos; nickname = adjective + noun from a closed set | Designed |
| C-07 | Ban on behavioral advertising / profiling | Yes | Art. 22, 8 | Yes | No ads and no tracking | Designed |
| C-08 | Child-friendly language | - | Art. 12(1) | Art. 10 | Illustrated summary; understandable without reading | Designed |
| C-09 | Age band, no date of birth | Neutral age screen | - | Data minimization | `age-band-deletion-export.md`; neutral (non-leading) screen, shown only on first online use; only the band (+ coarse country) is stored on device (B2) | Coded |
| C-10 | Public surfaces closed to children | Yes | Yes | Yes | `visibility == public` only when `ageBand == adult` (rule + `ab` claim + `visibilitySet`) | Coded |
| C-11 | Parental consent age by country | 13 (COPPA) | Art. 8: 13-16 by country | TR: cautious 18 | `age-policy.ts` `CONSENT_AGE_BY_COUNTRY`; unknown country 18; `consentModeFor` on the server | Coded; values: Legal |
| C-12 | Kids Category / mixed-audience mode | Yes | Yes | Yes | `audienceMode` (`VITE_AUDIENCE_MODE`, `MINIK_AUDIENCE_MODE`): `kids` applies under-13 rules to everyone; an unrecognized value means `kids` | Coded; store decision: product owner |
| C-13 | No free text on child surfaces (nickname) | Yes | Yes | Yes | Closed set for under 13 and 13-17; adults get free text + server-side name filter; an adult's nickname is not sent to an under-13 viewer | Coded |
| C-14 | Every friendship individually requires verifiable parental consent (whatever the other party's band) | Yes (disclosure) | Reasonable efforts | Cautious | `friendResolve`: `friendsVisit` consent on the approving side (`consent_required`), VPC-verified consent on the side that needs a parent (`parent_approval_required`), re-check on activation; in `firestore.rules`, writes to `friends`/`friendRequests` are closed and reads without consent are closed; SOC-W17..W22, `parent-area.test.ts`, rules tests | Coded; allowing adult ↔ under-13 relationships: Legal |
| C-16 | Showcase/Discover: children's content does not reach strangers; photos are not camera photos, carry no metadata and are human-approved; no scores/rankings | Yes | Yes | Yes | `canSee`/`discoverList` server-side decision + Firestore/Storage rules; curation only for `public` adult content; `inspectShowcasePhoto` (EXIF/IPTC/comment ban); SHW-W01..W09, DSC-W01..W02, rules tests (B5) | Coded; legal/store opinion on photos: Legal |
| C-15 | Report / block is easy for a child, no note field (under 13) | - | - | - | "Bir şey yanlış" ("Something's wrong") panel in the visit HUD and on incoming stickers (preset categories + block, no gate); the server does not store the note based on the effective band, `kids` mode included; only the parent area can remove blocks | Coded |

## 3. Data subject rights

| Right | GDPR | KVKK | How we meet it | Time limit |
|---|---|---|---|---|
| Access / copy | Art. 15, 20 | Art. 11(b) | `exportData` Function; `.minik` + readable dump | At most 30 days from the request; target: immediate |
| Rectification | Art. 16 | Art. 11(d) | Profile nickname/emblem can be changed in the app | Immediate |
| Erasure | Art. 17 | Art. 7, 11(e) | Deletion with a 30-day undo window; immediate deletion option | 30 days (at most 60 days including backups) |
| Restriction / objection | Art. 18, 21 | Art. 11(f) | Online toggles; consent withdrawal | Immediate |
| Objection to automated decisions | Art. 22 | Art. 11(g) | Human-reviewed appeal for every rejection | 72 hours (P2) |

## 4. Moderation-related

| # | Requirement | How we meet it |
|---|---|---|
| M-01 | Rejected name text is not stored; only a digest and category | `docs/33` §3.4 rule 5; `text` in the queue is deleted on decision |
| M-02 | Moderators see minimal data (email, parent identity, device info and friend list are not visible) | The admin tool does not read these fields; the rules do not put them into the queue document |
| M-03 | Every decision is an immutable record | `decisions`, `auditLog` are written only by the server |
| M-04 | Illegal child-safety content: remove, preserve evidence securely, report to the competent authorities | `incident-response.md` §4; verified by a lawyer |
| M-05 | Every enforcement action on a child profile is notified to the parent | The enforcement Function generates a notification |

## 5. Pre-gate check (1.5)

1. Legal review ADR written (methods for U-08, U-09, C-01).
2. DPAs signed; data region EU.
3. `pnpm lint`, `node scripts/check-backend-security.mjs` clean.
4. Deletion test: 0 documents in a query after deletion (MOD-C06).
5. Rules test rejecting writes without consent (MOD-C01).
6. Privacy policy and store privacy labels updated to reflect the online reality (`docs/store/gizlilik-*.md`).
