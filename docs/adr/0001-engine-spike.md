# ADR 0001 — Engine spike (Phase 1, gate G1)

> Status: **Draft — awaiting device measurements.** The Decision section is filled in after the iPhone 13 mini measurement. By the product owner's decision, the Android measurement was deferred to Phase 11 (plan §15, question 3).

## Context

Decision K1 (TypeScript + Babylon.js + Capacitor) is validated by this spike; if it fails, we fall back to Godot 4. Protocol: `docs/37` §3.15 (P1–P5).

## Spike app

`apps/spike/` — Vite + TypeScript + Babylon.js 9.28 (WebGPU, WebGL2 fallback) + Svelte 5 HUD + Capacitor 8 (iOS and Android projects generated).

Content: 48×48 island, 36 chunks; 3,000 objects drawn from 60 procedural object types (Zipf distribution); 10 baked creations of 150 parts each; 8 characters with 7-bone skeletons (procedural walk); a single material using a palette atlas; directional sun + 1-cascade shadow (1024); a mock inventory with 48 tiles (≈200 DOM nodes); a 1 MB atomic write test; an `Intl` capability check.

URL parameters: `engine=auto|webgpu|webgl`, `objects`, `creations`, `chars`, `shadow=0|1024|2048`, `threshold` (instancing threshold), `region`, `lodr` (LOD distance, m), `dpr` (maximum resolution ratio), `p2`/`p4` (test duration, s), `autorun=p2|p4`.

Tests from the HUD: **P2 FPS** (5-min fixed camera path), **P4 20 dk** ("20 min": camera path + 30 place/delete operations per minute), **Ölçümler** ("Measurements"), **Dışa aktar** ("Export": JSON; on iOS, to the Documents folder).

## Architecture findings from the spike (desktop, Intel HD 630, Chrome)

| Finding | Measurement | Outcome / recommendation |
|---|---|---|
| Thin-instance groups per region | 134 groups -> 299–369 draw calls, poor frustum culling (group bounds as large as the region) | **Default: all objects are merged per chunk** (36 chunk meshes). Instancing will be retried later only for a single very frequent type (grass, fences). The "6 copies per chunk" threshold in `docs/37` is harmful at this scale. |
| Thin instances on shared geometry | Buffer size error on WebGPU | Every instancing group must own its geometry (rule goes into `docs/46`). |
| Global LOD switch | 500–700k triangles in close-up view | **Per-chunk distance LOD** (< 30 m from camera -> LOD0). Procedural LOD (same recipe, `detail=0.4`) preserves the silhouette. |
| Shadow map draws the whole island | Triangles ×2–3 with shadows | **Shadow casters are limited each frame to nearby meshes in view**; distant chunks cast no shadows. The light frustum narrows and shadows get sharper. |
| Resulting budget (shadow 1024, 3,000 objects) | 25–56 draw calls, 110–200k triangles, 60 fps (vsync), p95 16.9 ms | Within the §7.6 "medium" budget. In the overview, 189k triangles exceeds the "min" budget (150k) -> **LOD2 (very coarse) is required**. |
| Chunk re-merge (main thread) | avg 7.4 ms, max 14 ms | Expect 3–5× on mobile -> stutter. **Must move to a worker** (the plan already calls for this). |
| Baking a 150-part creation | 14–19 ms | Should run in a worker; borderline acceptable on the main thread. |
| Bundle size | single file 6.6 MB (gzip 1.46 MB) | Root `@babylonjs/core` import. **Must be reduced with subpath imports**; directly affects P1 cold start. |

Desktop measurements only indicate architectural direction; the G1 decision is made on device measurements.

## iPhone 13 mini measurement steps (on a Mac)

1. `git pull`
2. `pnpm install`
3. `pnpm --filter @minik/spike cap:sync`
4. `npx cap open ios` (inside apps/spike) → select the signing team in Xcode → run on the iPhone with the **Release** scheme.
5. Device conditions per `docs/37` §3.15: battery ≥ 50%, not charging, no case, brightness 50%, rested for 10 min.
6. P1: fully close the app and cold-start it 5 times; note the "ilk kare" ("first frame") value in the HUD (for native process start, use Xcode Instruments → App Launch).
7. Run P2 and P4 from the HUD; for P3 memory, use Xcode Instruments → Allocations/VM Tracker (including the WebContent process).
8. Tap "Ölçümler" ("Measurements"), then "Dışa aktar" ("Export"); the JSON file is in Files → the Minik Spike folder.
9. For the `?engine=webgl` comparison, reload from Safari Web Inspector via `location.search`.

## P1–P5 results

| # | Criterion | Threshold | iPhone 13 mini | Result |
|---|---|---|---|---|
| P1 | Cold start | ≤ 5 s | — | pending |
| P2 | Stable FPS | avg ≥ 30, p95 ≤ 41 ms | — | pending |
| P3 | Memory | < 450 MB | — | pending |
| P4 | 20-min endurance | drift ≤ 1 MB/10 min, 0 terminations | — | pending |
| P5 | Thermal | last 5 min ≥ 27 fps | — | pending |

## Decision

Pending.
