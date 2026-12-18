# docs/store — Store release documents (draft)

> Scope: 1.0 (App Store + Google Play, Turkish only). Sources: `docs/64` (release checklist), `docs/42` (privacy), `docs/25` (revenue model), `docs/45` §3.16 (store copy limits).

Every document in this folder is a **draft**. Legal texts, prices and submission decisions belong to the Product Owner (ÜS). Before submission, every claim is re-verified by measurement (network-counter e2e test, SDK scan, permission list) and compared against the current store policy text (`docs/64` O-10).

| File | Contents | `docs/64` item |
|---|---|---|
| `privacy-policy.md` | Privacy policy draft (Turkish; data stays on the device) | O-03, F-09 |
| `data-inventory.md` | Every piece of data kept on the device, where it lives, how long it is kept, how it is deleted | O-04 |
| `privacy-labels.md` | Answers for the App Store privacy label and the Google Play Data safety form | A-25, G-24, G-17, G-26 |
| `kids-families-checklist.md` | Kids Category / Families compliance checklist and its evidence | §3.5 F-01–F-21 |
| `review-notes.md` | Notes for the reviewer (both stores) | §3.9, A-27, G-28 |
| `faq.md` | Frequently asked questions for parents | O-06 |
| `store-listing.md` | Name, subtitle, short/long description, keywords, release notes | A-20, G-20 |

Measurement evidence: `apps/game/e2e/network.spec.ts` (0 outbound requests during the session), `apps/game/e2e/smoke.spec.ts` (0 errors in the console). Evidence output is written under `apps/game/e2e-results/` (not under version control).
