# Production doc writing rules (Phase 0)

## Sources (in order of precedence)
1. `docs/00-master-plan.md` — **the single source of truth.** Locked decisions (K0–K20), names, numbers and scope come from here. Nothing that contradicts it is written.
2. `D:\opus55 deneme\yeni 98.txt` — the original brief (111 sections). Consult it for detailed requests the plan does not cover; if it conflicts with the plan, **the plan wins** (offline 1.0, no timers, 4+, Turkish only, Firebase, StoreKit 2 / Play Billing, procedural art, no emoji, etc.).

## Task
The master plan is a summary. Each doc expands its own topic into **implementable detail**: a developer must be able to build the system by reading that file alone. Restating the plan is not enough; fill in the missing rules, tables, numbers and edge cases.

## Template for every file
```
# NN — Title
> Scope: 1.0 | 1.1–1.2 | online (1.5+) | 2.0 — which part ships when
## 1. Purpose and principles
## 2. Decisions            (citing the relevant K items in the plan)
## 3. Rules and flows      (step by step; tables; state machines)
## 4. Data                 (fields, sample JSON, schema reference: docs/47)
## 5. Failure cases        (cause / prevention / detection / recovery)
## 6. Tests and acceptance criteria
## 7. Dependencies         (which docs/systems it relies on)
## 8. New constants (proposed)  (every number/name not in the plan that this file introduces — as a table)
```
A heading that does not fit the topic may be filled with the single line "Not applicable"; the heading is not deleted.

## Language and format
- Originally written in Turkish: plain and precise. No filler sentences. Prefer tables and lists.
- **Do not use emoji or decorative Unicode symbols** (the spirit of K19 applies to docs as well). Write `->` for arrows.
- Use the plan's names exactly: Coins (Sikke), Inspiration (İlham), Pearls (İnci), Liveliness Points (CP), Island Level (AS), Affinity (Eğilim), parcel (parsel), Creation (Yaratım), Blueprint (Plan), Easy/Free/Master Build (Kolay/Serbest/Usta Yapı), Free Workshop (Serbest Atölye), Drawing Board (Resim Tahtası), Animate (Canlandır), Island Notebook (Ada Defteri), Sky Dial (Gök Kadranı), Discovery Balloon (Keşif Balonu), Master Works (Usta İşleri), Island Diary (Ada Günlüğü), parent gate (ebeveyn kapısı).
- ID format: `alan.kategori.isim_nn`. Code/field names in English, descriptions in Turkish (originally).
- Reference another doc as `docs/NN`. Do not rewrite another doc's topic; reference it.
- When inventing a number, state that it will be validated with the economy simulator and list it in §8.
- Do not write code (sample data/schemas/pseudocode are allowed); this phase is docs only.
- Length: as long as the topic needs; typically 250–700 lines. Critical systems may be longer.

## File names (64 sections)
01-executive-summary, 02-core-fantasy, 03-design-pillars, 04-target-audience, 05-player-types, 06-core-loop, 07-meta-loop, 08-island-system, 09-expansion-system, 10-building-system, 11-upgrade-system, 12-character-system, 13-customization, 14-creator-editor, 15-object-physics-connections, 16-decoration, 17-terrain, 18-camera, 19-touch-controls, 20-npcs, 21-pets, 22-crafting, 23-resources, 24-economy, 25-monetization, 26-collections, 27-quests, 28-events, 29-social, 30-sharing, 31-photo-mode, 32-ugc, 33-moderation, 34-audio, 35-art-direction, 36-animation, 37-performance, 38-memory, 39-save-system, 40-cloud-sync, 41-offline, 42-security, 43-analytics, 44-accessibility, 45-localization, 46-architecture, 47-data-models, 48-content-pipeline, 49-testing, 50-qa, 51-debug-tools, 52-mvp, 53-vertical-slice, 54-post-mvp, 55-long-term-roadmap, 56-risks, 57-open-ideas, 58-assumption-challenges, 59-feature-matrix, 60-dependency-graph, 61-first-60-minutes, 62-first-7-days, 63-long-term-endgame, 64-release-checklist (all `.md`, under `D:\opus55 deneme\minik\docs\`).

## Delivery
Write only the files assigned to you. Do not touch any other file and do not run git commands. When done, give a one-paragraph report: the files you wrote, their line counts, contradictions/gaps you found in the plan, and the most important new constants you put in §8.
