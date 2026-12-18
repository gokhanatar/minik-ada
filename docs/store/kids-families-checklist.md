# Kids Category / Families checklist (1.0)

> Scope: 1.0. Source: `docs/64` §3.5 (F-01–F-21). The game meets every item regardless of the listing decision (S1 official kids category / S2 compliant general-audience game). The Status column is filled in again for every release candidate.

Status values: `done` (evidence exists), `partial` (code exists, evidence missing), `pending` (not coded yet), `ÜS` (product owner decision).

| # | Requirement | How the game meets it | Verification / evidence | Status |
|---|---|---|---|---|
| F-01 | No personal data is collected from or transmitted about children | No server; no data leaves the device | `apps/game/e2e/network.spec.ts` (0 external requests) + 60-min proxy monitoring | partial (e2e exists; proxy monitoring at release candidate) |
| F-02 | No third-party analytics or ad SDKs | None in the dependency list | `pnpm ls -r` + binary scan (O-08) | partial |
| F-03 | No ads | K5 | Declaration + O-08 | done |
| F-04 | No advertising ID / device identifier | Random `playerId`/`deviceId`, stored on device | Code scan; no AD_ID in the Android manifest | partial |
| F-05 | Purchases behind the parent gate | `ParentGate` + store in the parent area; no prices in the HUD | Playwright: 0 ungated purchase paths (DoD D16) | pending (store screen is in work package (İP) scope) |
| F-06 | External links behind the gate | All external links are in the parent area | Lint rule + e2e (0 external requests) | partial |
| F-07 | External sharing behind the gate | Photo mode sharing goes through `gate-dialog` | `apps/game/src/photo/gate-dialog.ts`; e2e scenario to be added | partial |
| F-08 | Parent gate cannot be passed by a child and differs every time | Random written/arithmetic question | `packages/platform` unit tests; child playtest | partial |
| F-09 | Privacy policy; children's section; reachable from inside the app | `docs/store/privacy-policy.md` §8 | Link test (parent area) | partial (text is a draft) |
| F-10 | Age-appropriate content | By design; no loot boxes | Rating questionnaires (`docs/64` §3.6) | done |
| F-11 | User content is not shown to others | No in-game gallery; sample islands are made by the team | By design | done |
| F-12 | Free text off by default | Kid Mode is the default | Setting default test | partial |
| F-13 | No social features / chat | K0, K10 | By design | done |
| F-14 | No location, camera, microphone or contacts permission | `docs/64` §3.8 | iOS Info.plist + Android manifest audit | pending (native projects) |
| F-15 | No notifications | K15 | Capability not added | done |
| F-16 | No purchase pressure | No timed offers; content validator rule | `pnpm content:build` | partial |
| F-17 | Monthly spending limit | `settings.monthlySpendLimit` (relaxed via the parent gate) | `packages/core` settings tests | partial (UI pending) |
| F-18 | A way to delete data | `data.wipe` command; button in the parent area | Unit test + e2e | partial (UI pending) |
| F-19 | Store images are appropriate and not misleading | Real gameplay images (Playwright screenshot helpers) | `apps/game/e2e/helpers/screenshot.ts` | partial |
| F-20 | No gambling-like mechanics | Product contents are known up front | Content validator | done |
| F-21 | Imported content is moderated | Gate + schema/budget validation + name filter | Fuzz tests (`packages/core` snapshot-import) | partial |

## Listing decision (ÜS)

| Option | Recommendation | Rationale |
|---|---|---|
| S1 — Kids Category / Families program | - | Category rules are binding on every update; adult discovery drops |
| S2 — Compliant general-audience game, 4+; Play target audience includes children's age groups | **Recommended** (`docs/64` §8) | Broad discovery; the Families rules still apply and the game meets all of them |

## Final check before submission

1. Every row is `done` or "not applicable" with a rationale.
2. The network-counter e2e test and the 60-min proxy monitoring are green on the same release-candidate build.
3. The privacy policy URL is live and opens from inside the app (behind the gate).
