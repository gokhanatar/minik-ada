# Parallel agent working rules (code)

This repository (`minik`) is a monorepo in which several agents work at the same time, **each in its own git worktree**. This file holds the shared rules; the task's own instructions take precedence over it.

## Read first
- `docs/00-master-plan.md` §1 (locked decisions K0–K20) — these override everything. In short: 1.0 is fully offline (no server/account); **no timers/waits at all**; target age 4+, the game is playable without reading; 1.0 is Turkish-only but i18n is complete; **emoji / keyboard symbols / icon fonts are forbidden**; art is entirely procedural geometry (`packages/geo`); creativity first (basic building parts are free); Pearls (İnci) only via `wallet.*`.
- The `docs/NN-*.md` files relevant to your task (listed in the task). If you do something that contradicts the docs, state it in your report with the rationale.

## Repository layout and layers
- `packages/schema` (Zod schemas; leaf) · `packages/core` (pure game logic) · `packages/content` (definitions + compiler + ContentDb) · `packages/geo` (procedural geometry) · `packages/render` (Babylon view) · `packages/input` (gesture machine) · `packages/platform` (Capacitor/web) · `packages/testkit` (test infrastructure, integration tests) · `apps/game` (composition root) · `tools/*` · `assets/src/*.geo.ts` (recipes).
- Allowed dependency directions are in `.dependency-cruiser.cjs` (`docs/46` §3.2). `pnpm lint` catches violations.
- **core rules:** `Date`, `performance`, `Math.random`, `Math.sin` (for trig use `shared/fixed.ts` Q14), timers, DOM and IO are forbidden. State and command payloads are **integers** only (Zod `int()`); there is no floating point in state. State changes only through commands; a command handler is a pure `validate` + `apply` (returns a new root; no mutation). Systems do not import each other: if you need to change another system's branch, emit a **derived command** (`derived`). Every undoable command returns an **inverse command** (`inverse`) that undoes its own effect. Examples: `packages/core/src/systems/placement/index.ts`, `economy`, `progression`.
- **Adding a new system:** `packages/core/src/systems/<name>/index.ts` exports a handler array; add **one line** to the `SYSTEMS` list in `systems/index.ts`; expose the public API with **one line** of export at the end of `packages/core/src/index.ts`.
- **Save schema:** `packages/schema/src/save-root.ts`. Branches whose system is not written yet are in the `Pending` state (loose object array); tighten **only your own** branch. Since 1.0 is not released, changing the shape is allowed, but `pnpm test` (including the save crash tests) must stay green.
- **Content:** `packages/content/defs/<prefix>/<id>.json`; ID format `area.category.name_nn`. Validator: `packages/content/src/compiler/validate.ts`. `pnpm content:build` must be clean. Rule files: `packages/content/rules/`.
- **Geometry:** recipes in `assets/src/<id>.geo.ts`, importing the kit by relative path (`../../packages/geo/src/index`); the existing 20 decor items are examples. Scripts that generate content definitions from recipes live in `tools/content-gen/src/` (example `gen-decor.ts`).
- **Tests:** Vitest; `**/src/**/*.test.ts`. Integration tests with real content live in `packages/testkit` (helpers: `loadRepoContent`, `newGameStore`, `fundStore` — `packages/testkit/src/content-fixture.ts`).

## Code style
- TypeScript strict (`exactOptionalPropertyTypes`, `noUncheckedIndexedAccess`). Comments are in Turkish, sparse, and explain "why". Follow the idiom of the surrounding code.
- **No emoji and no decorative Unicode symbols** in code, content, or SVG/HTML (arrows included; write `->`). `node scripts/check-symbols.mjs` must be clean.
- User-visible text is not embedded in code (use an i18n key).

## Working in a worktree
1. First step: `pnpm install` at the repository root.
2. Before finishing, all of these must be green at the repository root: `pnpm typecheck`, `pnpm lint`, `pnpm test`, `pnpm content:build` (if you touched content/schema).
3. **Commit your work on this worktree's branch** (`git add -A` + `git commit`), message in Turkish, ending with `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`. **Do not push, do not merge, do not switch to the main branch.**
4. In your report: branch name (`git branch --show-current`), commit summary, changes you made to shared files (`systems/index.ts`, `core/src/index.ts`, `save-root.ts`, `apps/game/src/bootstrap.ts`, `package.json`/`pnpm-lock.yaml`), open items.

## Ownership (to avoid conflicts)
Write only to the folders assigned to you in your task. In shared files (list above), make only the smallest necessary addition; do not reorganize, reformat or move files in another agent's area.

## Adding a game feature (apps/game/src/features, panels/registry, locale fragments)
Thanks to the composition seam (docs/66 İP-00), parallel agents add features without touching shared files such as `bootstrap.ts`, `App.svelte` and `ui.json`. Write to your own files; add only **one line** to shared lists.

- **Game feature:** `apps/game/src/features/<name>/index.ts` registers itself:
  `registerFeature({ id: "<name>", mount(ctx) { ... }, dispose() { ... } })` (`app/context.ts`). Then add one line to `apps/game/src/app/features.ts`: `import "../features/<name>";`. Registration order = setup order; `mount` is called after UI, audio and services are set up, and if it throws, only that feature drops out (`feature_failed` log). Example: `features/world-clock` (`world.sync`).
- **`GameContext` (`ctx`):** `store`, `content`, `scene`, `engine`, `canvas`, `uiHost`, `rig`, `island`, `objects`, `placement`, `audio`, `i18n`, `ui` (controller), `uiHandle`, `services` (`save`, `entitlements`, `visit`, `photo`), `loop`, `interactions`, `log`, `dev`, `params`. Do not rebuild or reassign the singletons; if you need a new singleton, put it in your feature, not in bootstrap.
- **Loop hooks (`app/loop.ts`):** `ctx.loop.onFrame((dt, nowMs) => ...)` every frame (dt in seconds, at most 0.1); `ctx.loop.onSimTick((tick) => ...)` at a fixed 4 Hz (`SIM_HZ`). Both return an unsubscribe function; call it in `dispose`. The repository's game clock is `ctx.loop.playMs` (play time; background time is not counted). Do not set up timers (`setTimeout`/`setInterval`) in a hook.
- **Object tap (`app/interactions.ts`):** `ctx.interactions.registerTapHandler(byPrefix("bld"), (t) => { ctx.ui.open("building", { uid: t.uid }); return true; })`. The predicate is `byPrefix(...)` (ID prefix), `byTag(...)` (definition tag) or your own `(t) => boolean`. `true` consumes the tap (the object is not selected); `false` passes it to the next handler / to selection. Called only on a single tap on an unselected object, when there is no ghost and no visit/photo/compare mode. Do not touch `scene/placement-controller.ts`.
- **Panel:** `packages/ui/src/panels/<name>/<Name>Panel.svelte` (props: `PanelProps` = `{ id, args, close }`; model `useModel()`), plus one line `registerPanel({ id: "<name>", component: <Name>Panel })` in `packages/ui/src/panels/index.ts`. For a full-screen frameless layer use `layer: "overlay"` (the overlay gives its own tappable elements `pointer-events: auto`). Open/close only through the controller: in the game `ctx.ui.open("<name>", args)` / `ctx.ui.close("<name>")`, in the UI `m.deps.controller.open(...)`. An unregistered ID does not open and lands in the `open_unwired` log. Example: `panels/me`.
- **Controller (`AppController`):** generic command `ctx.ui.dispatch({ type, payload })` -> `{ ok } | { ok: false, code }` (the result becomes a `command` event); `ctx.ui.onEvent(fn)` (`panel.opened`, `panel.closed`, `command`, `custom`); cross-feature notification `ctx.ui.emit(name, data)`; HUD button `ctx.ui.hudSlots.add({ id, area: "top" | "side", icon, labelKey, order?, press })` (returns an unsubscribe function). The UI package does not know content IDs: panel arguments arrive as data.
- **Locale fragments:** write new strings to `locales/tr/ui/<name>.json` (and, for content names, `locales/tr/content/<name>.json`), and translator notes to `locales/tr/notes/<name>.json`; do not edit the old `ui.json` / `content.json` / `notes.json`. The loader (game, `i18n:check`, `i18n:pseudo`) merges the old single file and the fragments by name; if the same key appears in two files, `pnpm i18n:check` fails. Every key must have a note (`context`, `maxLen`).
- **Tests:** `apps/*/src/**/*.test.ts` also runs in Vitest; test only pure modules that do not import Babylon/Svelte (examples `app/app.test.ts`, `packages/ui/src/panels/panels.test.ts`).
