# Incident response playbook

> Scope: 1.5 online. 1.0 is offline; its only incident class is local save corruption. Roles: incident owner (a named person) + backup. A short incident record (time, impact, cause, fix) is kept for every incident under `docs/kararlar/`; it contains no personal data.

## 0. Common steps

1. **Detect**: user reports, Functions error rate; no Crashlytics (nothing is collected) -> store reviews, support email, SLA/alerting dashboard.
2. **Classify**: S1 (data breach, child safety, lost money), S2 (purchase or save service outage), S3 (partial failure).
3. **Contain**: first switch the feature off with a remote flag (`config/flags`: `social.discovery`, `social.publish_paused`, `sync.enabled`, `iap.server_verify`). Offline play is not affected.
4. **Communicate**: support page and parent email templates for S1/S2 (plain language).
5. **Fix, verify, close**: root cause, fix, regression test, incident record; add a rule/CI check if needed.

## 1. Save corruption (local or cloud)

| Symptom | Response |
|---|---|
| Local save cannot be read | Automatic on the client: moves the corrupt file to the `corrupt/` quarantine, recovers from the last good snapshot + journal, failing that from the daily backup, then from a named backup (`docs/39`). The player sees only a summary screen |
| Cloud save validation (checksum/schema) fails | The server does not promote the file out of `incoming/`; the client gets `rejected`; the local save remains authoritative. If the error rate rises, `sync.enabled=false` |
| Mass corruption (faulty release) | Halt the release (pull it back with `config/minVersion` or ship a fix release), run the restore script from the last 3 versions in `saves/*/history`, query the affected profiles, notify parents |
| Conflict-copy bloat | `conflict/` has a 30-day TTL; if the counter is high, look for a protocol bug |
| Accidental deletion | 30-day undo window; after the window, only from backup (60 days) |

Rule: the cloud never silently overwrites a local save; restores always require player confirmation.

## 2. Purchase outage

| Symptom | Response |
|---|---|
| Server-side verification is down | `iap.server_verify` is switched off; the local entitlement cache stays valid, pending purchases are queued and processed when service returns (idempotent `txId`) |
| Store notification (Apple/Google) is delayed | The transaction is queried again; entitlement is granted only once verified; the "restore" path stays open |
| Duplicate entitlement / Pearl ledger inconsistency | `pearlLedger` is immutable; corrections are made with a reversing entry; the calculation is re-run; affected users are listed |
| Refund / revoke | `entitlements` are closed on the store notification; the local cache reconciles at startup |
| Forged receipt attempt | Reject, lower `trust`, flag the `purchases` record |

The player must lose nothing during an outage: purchased content comes back from the store account via "restore".

## 3. Security breach (secret leak, unauthorized access)

1. **Leak**: rotate and revoke the affected key immediately; scan the access logs for the service account/key; clean up Git history if needed (the key is already revoked). `node scripts/check-backend-security.mjs` is the gate; no merges while CI is red.
2. **Open access caused by a rules bug**: close the affected path with `if false` (emergency deploy), determine the exposure window from Firestore audit logs, list the documents that were accessed.
3. **Moderator account compromised**: remove the `moderator` claim, revoke sessions, review the actions taken via `auditLog`, reverse wrong decisions.
4. **Data breach notification**: if the breach affects personal data
   - notify the competent authority within 72 hours (GDPR Art. 33: the supervisory authority; KVKK: the Board, as soon as possible and within 72 hours),
   - if the risk is high, notify the affected parents directly (Art. 34): what happened, which data, what to do, contact details,
   - keep a record (incident, impact, measures).
   The texts are lawyer-approved templates. Data that is never collected (name, location, photos) limits the impact of an incident.
5. **Afterwards**: root cause analysis, add a rules test and a scan pattern, update the policy if required.

## 4. Child safety incident (illegal content, threats)

1. "Escalate to legal report" from the tool; the content is hidden immediately (P0, 24 hours).
2. Evidence is stored securely (review images + decisions; access limited to the incident owner); the deletion TTL is suspended for this content.
3. Report to the competent authorities under applicable law, through the lawyer.
4. The profile's online access is disabled (enforcement step 3 / illegal-content row); parents are notified with the lawyer's template.
5. Moderator wellbeing: never leave the incident to one person; a support path is defined.

## 5. Service outage (Firebase/Google)

- The app works offline; an outage affects only sync and social features. The client silently stays offline via `capabilities()`; no error screen.
- Status page / store page note; after the outage, the sync queue is processed in order (idempotent).
- Cost spike: on a budget alert, rate limits are tightened and public surfaces are switched off.

## 6. Drills

Before the 1.5 gate: run one save-recovery drill, one rules emergency-shutdown drill and one tabletop breach-notification drill; write the results into the incident record. Repeat yearly.
