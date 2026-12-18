import { expect, test } from "@playwright/test";
import { openGame, waitFrames, watch, type MinikHandle } from "./helpers/game";
import { snap, writeReport } from "./helpers/screenshot";

/**
 * 5000-object benchmark (docs/66 İP-17 item 6; docs/37 §3.14 S-5K): developer `setBench(5000)`
 * synthetic island (not written to the save). Measured: 5 s average fps after merging finishes, frame time
 * percentiles, JS heap (Chromium `performance.memory`), draw call and chunk counters.
 * On a software renderer (SwiftShader) fps does not represent device values; the report is for tracking trends.
 * The threshold is only at the "no crash, frames keep flowing" level; the device threshold (min 30 fps) is in device testing.
 */
const N = 5000;
const SAMPLE_MS = 5000;

test("kıyas 5000 nesne: fps ve bellek raporu", async ({ page, baseURL }, info) => {
  test.setTimeout(480_000);
  const s = watch(page, baseURL);
  await openGame(page);
  const heap = () => page.evaluate(() => (performance as unknown as { memory?: { usedJSHeapSize: number } }).memory?.usedJSHeapSize ?? 0);
  const heapBefore = await heap();

  await page.evaluate((n) => (window as unknown as { __minik: MinikHandle }).__minik.setBench(n), N);
  const t0 = Date.now();
  await expect
    .poll(() => page.evaluate(() => (window as unknown as { __minik: MinikHandle }).__minik.objects.stats().pending), { timeout: 300_000, intervals: [500] })
    .toBe(0);
  const buildMs = Date.now() - t0;
  await waitFrames(page, 10);

  const sample = await page.evaluate(
    (ms) =>
      new Promise<{ frames: number; ms: number; p50: number; p95: number; max: number }>((done) => {
        const times: number[] = [];
        const start = performance.now();
        let last = start;
        const step = (now: number) => {
          times.push(now - last);
          last = now;
          if (now - start < ms) requestAnimationFrame(step);
          else {
            const sorted = [...times].sort((a, b) => a - b);
            const q = (p: number) => sorted[Math.min(sorted.length - 1, Math.floor(sorted.length * p))] ?? 0;
            done({ frames: times.length, ms: now - start, p50: q(0.5), p95: q(0.95), max: sorted[sorted.length - 1] ?? 0 });
          }
        };
        requestAnimationFrame(step);
      }),
    SAMPLE_MS,
  );
  const stats = await page.evaluate(() => {
    const m = (window as unknown as { __minik: MinikHandle }).__minik;
    const st = m.objects.stats();
    return { objects: st.objects, chunks: st.chunks, shownMeshes: st.shownMeshes, triangles: Math.round(m.scene.getActiveIndices() / 3), meshes: m.scene.meshes.length };
  });
  const heapAfter = await heap();
  await snap(page, "kiyas-5000", { group: "kiyas", info });

  const report = {
    n: N,
    renderer: "chromium + SwiftShader (WebGL)",
    buildMs,
    fps: Math.round((sample.frames / sample.ms) * 1000 * 10) / 10,
    frameMs: { p50: round(sample.p50), p95: round(sample.p95), max: round(sample.max) },
    heapMB: { before: mb(heapBefore), after: mb(heapAfter), delta: mb(heapAfter - heapBefore) },
    ...stats,
  };
  const file = writeReport("bench-5000", report);
  console.log(`kıyas 5000: ${JSON.stringify(report)} -> ${file}`);
  info.annotations.push({ type: "kıyas", description: JSON.stringify(report) });

  expect(stats.objects).toBe(N);
  expect(sample.frames).toBeGreaterThan(1);
  await page.evaluate(() => (window as unknown as { __minik: MinikHandle }).__minik.setBench(null));
  expect(s.errors, s.errors.join("\n")).toEqual([]);
});

const round = (x: number) => Math.round(x * 10) / 10;
const mb = (b: number) => Math.round((b / 1048576) * 10) / 10;
