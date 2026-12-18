# Moderation SLA

> Source: `docs/33` §3.5-§3.7. Tool: `apps/admin`. The SLA clock starts at `moderationQueue.enqueuedAt`. The tool's SLA indicator applies this table through `apps/admin/src/lib/sla.ts` (warning: last 25% of the window; breach: when the window expires).

| Priority | Scope | Target | Note |
|---|---|---|---|
| P0 | Child safety, exposure of personal data | 24 hours | Content is already hidden; reviewed first |
| P1 | Severe-category reports, auto-hidden content | 24 hours | |
| P2 | Other reports, appeals | 72 hours | On appeal, the second review is done by a different person; 48-hour cool-down when only one person is available |
| P3 | Pre-publication review (1.6) | 48 hours | Content is not visible yet |

## Thresholds (auto-hide)

| Context | Condition |
|---|---|
| Friend circle | 1 report -> queue; hide if severe category |
| Public | 3 weighted reports within 24 hours, or 1 in a severe category |
| Weights | New account (< 7 days) 0.5; accuracy score < 20%: 0.25; the same friend cluster counts as a single report |

## Capacity safeguard

- Pending > 200 **or** oldest P3 > 72 hours -> `social.publish_paused` is turned on (no new public submissions are accepted). The tool shows this as a red banner at the top of the queue.
- If the P0/P1 SLA is missed **twice in a row**, public surfaces are shut down (`social.discovery = false`) and the decision is reviewed.
- None of this affects the offline game, purchased content or local save data.

## Operation

1. At the start of each day, the queue is ordered "by remaining time" (the tool sorts it this way).
2. Decisions are made only through a Function (`moderationDecide`, `moderationBlockUser`, `moderationResolveAppeal`); every decision writes a `decisions` record and an `auditLog` record.
3. The rejection reason reaches the owner as a category pictogram; no free-text explanation is written.
4. Moderators do not see email, parent identity, device information or friend lists.
5. Reviewer wellbeing: rotating duties after exposure to severe content; image blur on by default (1.5 tool improvement); an "escalate to legal report" action in the tool for suspected child-safety content.

## Measurement

| Metric | Target |
|---|---|
| P0/P1 closed within SLA | 100% |
| P2 closed within SLA | >= 95% |
| Decision reversal rate after appeal | Tracked weekly; if > 15%, the filter/rules are reviewed |
| Auto-hidden content later found to be wrongly hidden | Tracked weekly; reporter weights are updated |

The weekly summary report is generated from `auditLog`; it contains no personal data.

## Operations gate

Online does not open for 1.5 until at least 1 named moderator + 1 backup and the weekly time allocated to moderation are in writing (`docs/33` §3.14).
