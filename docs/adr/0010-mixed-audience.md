# ADR 0010 — Mixed audience: children and adults in the same game

Status: accepted (2026-10-25). Related: plan §0 and §1 (4+ everyone), docs/04 (Segment A/B/C), docs/42 §3.10, docs/29, docs/40, plan §15 question 6.

## Context
The game is played by children (4-7, 8-14) and adults (15+ "cozy/decor"). The Kids Category / a children-only listing imposes child restrictions on every user (which breaks the adult experience). The online layer (1.5+) needs different rules by age.

## Decision
1. **Store (recommendation; the final call is the product owner's):** App Store general category, age rating 4+, not the Kids Category. Google Play target audience "mixed" (children + adults): the Families policy applies.
2. **1.0 offline:** no age question. Purchases and external links sit behind the parent gate at every age (docs/42 §3.2). No data collection.
3. **Neutral age screen:** shown only the first time an online feature is opened. Non-leading (no default age, no hint such as "pick 13+"); the result is stored on the device as an age band, never a date of birth. Changing it sits behind the parent gate.
4. **Online behavior by age band** (server bands in `apps/server/src/config.ts`):

| Band | Consent | Text | Sharing / publishing | Discover / showcase |
|---|---|---|---|---|
| Under 13 | Verifiable parental consent (VPC) required | No free text; preset stickers; closed-set nicknames | Parent gate + moderation | Approved content only; submission with parental consent |
| 13-17 | Parental consent per local rules (KVKK/GDPR-K age threshold varies by country) | Default protection on; parent can relax it | Moderation | Approved content |
| Adult | Own consent | Free nickname (name filter + moderation) | Moderation | Full |

5. **No leaderboards:** instead of a weekly "race", a weekly theme showcase (no scores/rankings; reactions are preset stickers only). Same at every age.
6. **Single switch:** if the listing selects the Kids Category, `audienceMode = "kids"` applies the under-13 rules to every user (the age screen is skipped).

## Consequences
- The adult experience is preserved; child protection lives in the online layer, is age-based and server-authoritative.
- The age screen appears only on first online use, so the offline game stays simple.
- Legal review (docs/33 §3.10) finalizes the age thresholds per country.
