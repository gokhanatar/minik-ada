# Minik Ada

A cute, pastel, miniature island that kids build piece by piece. Minik Ada ("Little Island") is a mobile game for ages 4+. It is playable without reading, has no ads, and version 1.0 runs fully offline.

## Status

In active development. The game, the content system and the optional online layer (parent-approved sharing, visitor book, weekly showcase) are in the codebase. Design and planning documents live in `docs/`.

## Tech stack

- **Language:** TypeScript (strict), pnpm workspace
- **3D rendering:** Babylon.js with procedural geometry (no stock art, no emoji)
- **UI:** Svelte
- **Mobile:** Capacitor (iOS + Android)
- **Backend (optional):** Firebase Functions + Firestore; 1.0 is offline
- **Validation:** Zod schemas; save format built on MessagePack + fflate
- **Testing:** Vitest, fast-check (property-based tests), Playwright (end-to-end)

## Repository layout

```
apps/
  game      The game itself (Babylon.js + Svelte + Capacitor)
  server    Firebase Functions backend
  admin     Moderation tool
  spike     Technology prototype
packages/
  core      Game logic, saves and state (environment-agnostic)
  schema    Zod data schemas
  content   Game content definitions and compiler
  render    3D scene and rendering
  geo       Procedural geometry
  character Character generation
  ui        Svelte UI components
  i18n      Language packs (ICU message format)
  audio, input, platform, services, services-firebase, testkit
tools/
  content-gen, econ-sim, geo-studio, icon-forge
docs/       Master plan and a 60+ chapter production design document
```

Layer rules are enforced with `dependency-cruiser`: the `core` package cannot depend on the browser or the platform.

## Getting started

```sh
pnpm install
pnpm content:build
pnpm --filter @minik/game dev
```

## Checks

```sh
pnpm typecheck      # type checking
pnpm lint           # ESLint + layer rules + symbol and icon checks
pnpm test           # unit and property-based tests
pnpm i18n:check     # language pack checks
pnpm e2e:smoke      # Playwright smoke test
```

CI (`.github/workflows/ci.yml`) runs all of these on every push, plus the scope lock check, the SDK scan and the backend security scan.

## Key decisions

- 1.0 is fully offline: no accounts, no cloud saves, no data collection. The online layer turns on only with parental consent and child-safety protections.
- No timers: building, upgrades, crafting and research happen instantly.
- The whole game is understandable through icons, animation and sound; all visuals are generated from procedural geometry.
- 1.0 ships in Turkish only; the i18n infrastructure is ready from day one (a new language is a new folder).
- Payments: iOS StoreKit 2 and Google Play Billing; non-consumable products only, behind a parental gate.
- No analytics, ad or crash-reporting SDKs (enforced in CI).

## Documentation

- `docs/00-master-plan.md`: locked decisions, system skeleton, technical architecture, phases
- `docs/01-executive-summary.md` to `docs/66-1.0-work-packages.md`: detailed production design for every system
- `docs/adr/`: architecture decision records
- `docs/backend/` and `docs/store/`: backend compliance and store release documents
