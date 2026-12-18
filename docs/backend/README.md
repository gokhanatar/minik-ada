# Backend, child protection and compliance documents

> Status: design and infrastructure. The Firebase project is **not deployed**; 1.0 is fully offline (`docs/00-master-plan.md` K0). This folder locks the rules to be applied when online features open in 1.5. Source designs: `docs/33` (moderation, child protection), `docs/40` (cloud), `docs/42` (security).
> These documents are not legal advice. Before 1.5, a lawyer experienced in children's data reviews them; the output becomes an ADR (`docs/33` §3.10).

| Document | Topic |
|---|---|
| `data-inventory.md` | Every collection and field: purpose, retention period, deletion |
| `compliance-checklist.md` | KVKK / GDPR / COPPA checklist |
| `parental-consent-vpc.md` | Verifiable parental consent (VPC) flow, 1.5 |
| `age-band-deletion-export.md` | Age band, 30-day account deletion, data export |
| `incident-response.md` | Save corruption, purchase outage, breach playbook |
| `moderation-sla.md` | Priorities, SLA, capacity safeguard, measurement |
| `app-check-rate-limits.md` | App Check and rate-limit policy |

Related code: `apps/admin` (moderation tool), `scripts/check-backend-security.mjs` (rules and secret scan; runs in CI).
