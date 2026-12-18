# Work package İP-17 QA report (e2e, overflow scan, 5000-object benchmark)

Run: `pnpm e2e` (Playwright 1.63, Chromium + SwiftShader software WebGL, single worker). Raw output is under `apps/game/e2e-results/` (not in git).

## Summary of results
- Smoke test (startup, island render, 0 console errors, place/undo decor): passed.
- Text-free startup (`empty` locale): passed.
- Trial locale folder: passed.
- Network counter: 3854 requests, all local, 0 external requests.
- Overflow scan: 4 locales x 2 viewports x 2 text scales x 3 states ran. Findings below (fixes are separate work).

## 5000-object benchmark (software renderer; fps is not representative of devices)
| Metric | Value |
| --- | --- |
| Objects | 5000 |
| Setup time | 29.5 s |
| Chunks | 36 |
| Triangles | 1,394,288 |
| Meshes | 106 |
| Heap | 154.1 -> 226.9 MB (+72.8 MB) |
| fps (SwiftShader) | 0.1 (frame 16.2 s) |

The real-device fps budget (docs/37 §3.14) cannot be measured with this run; the numbers are for tracking trends. The memory growth (+73 MB) can be used for budget checks.

## Overflow findings (counts: total findings across the scale/viewport/state rows)
| Locale | clipping | off-screen | overlap |
| --- | --- | --- | --- |
| tr | 6 | 0 | 41 |
| pseudo-long | 14 | 0 | 46 |
| pseudo-rtl | 12 | 0 | 45 |
| pseudo-cjk | 6 | 0 | 36 |

Recurring findings (including tr):
1. While the build sheet is open (`section.sheet.half`), the top-right HUD side buttons (`div.hud-slots.side`: "Genel bakış" (Overview), "Arazi" (Terrain), "Geri al" (Undo)) overlap the sheet handle, the category (`div.cat`), close (`div.close`) and the first tile. Seen at 320x568 and on tablet; worse at 150% scale.
2. At 150% text scale the resource amount (`span.amount > span.num`, "50.000") is clipped vertically (26 px > 23 px). In idle, build and placement states, on both phone and tablet.
3. Extra clipping in the pseudo-long and pseudo-rtl locales (2-3 elements at 150% scale; in rtl also 1 element at 85% scale).

Screenshots: `apps/game/e2e-results/screens/tasma/`.

## Environment notes
- The WebAudio device error in headless Chromium ("AudioContext encountered an error from the audio device") is not a game error; it is filtered in `e2e/helpers/game.ts`.
- The full suite takes about 45 min on the software renderer.
