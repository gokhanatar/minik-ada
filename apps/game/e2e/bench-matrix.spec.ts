import { mkdirSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { expect, test, type Page } from "@playwright/test";
import { hideDebugPanel, waitFrames, watch } from "./helpers/game";
import { RESULTS, writeReport } from "./helpers/screenshot";

/**
 * Large-island benchmark matrix (product rule: "no matter how big the island grows, it must not be a problem";
 * docs/00 §7.6-7.7, docs/37, docs/38). Synthetic fully built 36-parcel island (`setBench`), object count
 * 100..10000, three views: close-up, overview, sweep (the camera travels across the whole island).
 * Measured: draw calls, visible triangles, JS time per frame, memory, merge/startup time.
 * Report: `e2e-results/bench-matrix-<label>.json` and `.md` (label: MINIK_BENCH_LABEL, default "run").
 * On a software renderer (SwiftShader) fps does not represent device values; draw calls, triangles and JS ms
 * are representative. Thresholds protect the budget (docs/00 §7.6 min device); frame time is for trends only.
 */

const COUNTS = (process.env["MINIK_BENCH_COUNTS"] ?? "100,500,1000,3000,5000,10000").split(",").map(Number);
const LABEL = process.env["MINIK_BENCH_LABEL"] ?? "run";
/** Device tier (min/mid/top): the budget controller narrows accordingly; adaptive quality is off for the whole benchmark. */
const TIER = process.env["MINIK_BENCH_TIER"] ?? "min";
const NO_TIER = process.env["MINIK_BENCH_NO_TIER"] === "1";
const SAMPLE_FRAMES = 40;
const SAMPLE_MAX_MS = 12_000;

interface Handle {
  perf: { meter: { reset(): void; fps(): number; jsMean(): number; jsPercentile(p: number): number; renderMean(): number; renderPercentile(p: number): number; dtPercentile(p: number): number; count: number }; drawCalls(): number };
  rig: { desired: { tx: number; tz: number; dist: number }; mode: string; toggleOverview(): void; bounds: { minX: number; maxX: number; minZ: number; maxZ: number } };
  scene: { getActiveIndices(): number; meshes: unknown[]; getActiveMeshes(): { length: number; data: Array<{ name: string }> } };
  objects: { stats(): { objects: number; chunks: number; shownMeshes: number; pending: number; maxRebuildMs: number; rebuilds: number; maxCollectMs?: number; maxApplyMs?: number; maxFarMs?: number; lodScale?: number; farRegions?: number; offThread?: boolean } };
  setBench(n: number | null): void;
}

interface View {
  view: string;
  drawCalls: number;
  tris: number;
  jsMeanMs: number;
  jsP95Ms: number;
  jsMaxMs: number;
  renderMeanMs: number;
  /** Active mesh distribution (by name prefix): diagnostics. */
  kinds: Record<string, number>;
  fps: number;
}

interface Row {
  n: number;
  buildMs: number;
  maxRebuildMs: number;
  rebuilds: number;
  chunks: number;
  lodScale: number | null;
  slices: { collect: number; apply: number; far: number } | null;
  farRegions: number | null;
  offThread: boolean | null;
  heapMB: number;
  views: View[];
}

const heap = (page: Page) => page.evaluate(() => (performance as unknown as { memory?: { usedJSHeapSize: number } }).memory?.usedJSHeapSize ?? 0);
const mb = (b: number) => Math.round((b / 1048576) * 10) / 10;
const r1 = (x: number) => Math.round(x * 10) / 10;

async function sample(page: Page, view: string, sweep: boolean): Promise<View> {
  return page.evaluate(
    ({ view: v, sweep: sw, frames, maxMs }) =>
      new Promise<View>((done) => {
        const m = (window as unknown as { __minik: Handle }).__minik;
        m.perf.meter.reset();
        const b = m.rig.bounds;
        const t0 = performance.now();
        let n = 0;
        let calls = 0;
        let jsMax = 0;
        const start = { x: m.rig.desired.tx, z: m.rig.desired.tz };
        const step = () => {
          n++;
          if (sw) {
            const k = Math.min(1, n / frames);
            m.rig.desired.tx = b.minX + (b.maxX - b.minX) * k;
            m.rig.desired.tz = b.minZ + (b.maxZ - b.minZ) * (0.5 + 0.5 * Math.sin(k * 6));
          }
          calls = Math.max(calls, m.perf.drawCalls());
          if (n < frames && performance.now() - t0 < maxMs) requestAnimationFrame(step);
          else {
            jsMax = m.perf.meter.jsPercentile(0.999);
            if (sw) {
              m.rig.desired.tx = start.x;
              m.rig.desired.tz = start.z;
            }
            done({
              view: v,
              drawCalls: calls,
              tris: Math.round(m.scene.getActiveIndices() / 3),
              jsMeanMs: Math.round(m.perf.meter.jsMean() * 10) / 10,
              jsP95Ms: Math.round(m.perf.meter.jsPercentile(0.95) * 10) / 10,
              jsMaxMs: Math.round(jsMax * 10) / 10,
              renderMeanMs: Math.round(m.perf.meter.renderMean() * 10) / 10,
              kinds: (() => {
                const k: Record<string, number> = {};
                const act = m.scene.getActiveMeshes();
                for (let i = 0; i < act.length; i++) {
                  const key = (act.data[i]?.name ?? "?").replace(/[0-9_:,.-]+.*$/, "");
                  k[key] = (k[key] ?? 0) + 1;
                }
                return k;
              })(),
              fps: Math.round(m.perf.meter.fps() * 10) / 10,
            });
          }
        };
        requestAnimationFrame(step);
      }),
    { view, sweep, frames: SAMPLE_FRAMES, maxMs: SAMPLE_MAX_MS },
  );
}

test.use({ viewport: { width: 640, height: 400 } });

test("büyük ada kıyas matrisi", async ({ page, baseURL }) => {
  test.setTimeout(1_500_000);
  const s = watch(page, baseURL);
  const t0 = Date.now();
  await page.goto(NO_TIER ? "/?engine=webgl" : `/?engine=webgl&adaptive=0&tier=${TIER}`);
  const ready = await page.waitForFunction(() => ("__minik" in window ? performance.now() : 0), null, { timeout: 120_000 });
  const bootMs = Math.round((await ready.jsonValue()) as number);
  await expect(page.locator(".minik-ui")).toBeVisible();
  await hideDebugPanel(page);
  await waitFrames(page, 10);
  const loadWallMs = Date.now() - t0;

  const rows: Row[] = [];
  for (const n of COUNTS) {
    const tb = Date.now();
    await page.evaluate((c) => (window as unknown as { __minik: Handle }).__minik.setBench(c), n);
    await expect
      .poll(() => page.evaluate(() => (window as unknown as { __minik: Handle }).__minik.objects.stats().pending), { timeout: 600_000, intervals: [250] })
      .toBe(0);
    const buildMs = Date.now() - tb;
    // Settle: the LOD scale settles and new jobs triggered by the plan finish (so a cold start does not leak into the measurement).
    await waitFrames(page, 60);
    await expect
      .poll(() => page.evaluate(() => (window as unknown as { __minik: Handle }).__minik.objects.stats().pending), { timeout: 600_000, intervals: [250] })
      .toBe(0);
    await waitFrames(page, 30);
    const st = await page.evaluate(() => (window as unknown as { __minik: Handle }).__minik.objects.stats());
    const views: View[] = [];
    views.push(await sample(page, "yakin", false));
    views.push(await sample(page, "supurme", true));
    await page.evaluate(() => {
      const m = (window as unknown as { __minik: Handle }).__minik;
      if (m.rig.mode !== "overview") m.rig.toggleOverview();
    });
    await waitFrames(page, 30);
    await expect
      .poll(() => page.evaluate(() => (window as unknown as { __minik: Handle }).__minik.objects.stats().pending), { timeout: 600_000, intervals: [250] })
      .toBe(0);
    views.push(await sample(page, "genel", false));
    await page.evaluate(() => {
      const m = (window as unknown as { __minik: Handle }).__minik;
      if (m.rig.mode === "overview") m.rig.toggleOverview();
    });
    const st2 = await page.evaluate(() => (window as unknown as { __minik: Handle }).__minik.objects.stats());
    rows.push({ n, buildMs, maxRebuildMs: r1(st.maxRebuildMs), rebuilds: st.rebuilds, chunks: st.chunks, lodScale: st.lodScale ?? null, slices: st2.maxCollectMs === undefined ? null : { collect: r1(st2.maxCollectMs), apply: r1(st2.maxApplyMs ?? 0), far: r1(st2.maxFarMs ?? 0) }, farRegions: st.farRegions ?? null, offThread: st.offThread ?? null, heapMB: mb(await heap(page)), views });
    console.log(`kiyas n=${n}: ${JSON.stringify(rows[rows.length - 1])}`);
  }
  await page.evaluate(() => (window as unknown as { __minik: Handle }).__minik.setBench(null));

  const report = { label: LABEL, renderer: "chromium + SwiftShader (WebGL)", bootMs, loadWallMs, rows };
  const file = writeReport(`bench-matrix-${LABEL}`, report);
  const md = [
    `Etiket: ${LABEL} | katman: ${NO_TIER ? "yok" : TIER} | acilis (sayfa -> oynanabilir): ${bootMs} ms`,
    "",
    "| nesne | birlestirme sn | en uzun birlestirme ms | bellek MB | gorunum | cizim | ucgen | JS ort ms | JS p95 ms | JS maks ms | render JS ort ms | dilim toplama/uygulama/uzak ms |",
    "|---|---|---|---|---|---|---|---|---|---|---|---|",
    ...rows.flatMap((r) => r.views.map((v) => `| ${r.n} | ${r1(r.buildMs / 1000)} | ${r.maxRebuildMs} | ${r.heapMB} | ${v.view} | ${v.drawCalls} | ${v.tris} | ${v.jsMeanMs} | ${v.jsP95Ms} | ${v.jsMaxMs} | ${v.renderMeanMs} | ${r.slices ? `${r.slices.collect}/${r.slices.apply}/${r.slices.far}` : "-"} |`)),
  ].join("\n");
  const mdFile = join(RESULTS, `bench-matrix-${LABEL}.md`);
  mkdirSync(dirname(mdFile), { recursive: true });
  writeFileSync(mdFile, md, "utf8");
  console.log(`${md}\n-> ${file}`);

  const top = rows[rows.length - 1]!;
  expect(top.views.length).toBe(3);
  // Budget gate (docs/00 §7.6 min device): draw calls and visible triangles, independent of object count.
  // On a software renderer these are deterministic counters; frame time only goes into the report.
  if (!NO_TIER && TIER === "min" && process.env["MINIK_BENCH_ASSERT"] !== "0") {
    for (const r of rows) {
      expect(r.farRegions ?? 0, `${r.n} nesne: uzak katman bölgesi`).toBeLessThanOrEqual(36);
      for (const v of r.views) {
        expect(v.drawCalls, `${r.n} nesne, ${v.view}: çizim çağrısı`).toBeLessThanOrEqual(120);
        expect(v.tris, `${r.n} nesne, ${v.view}: görünür üçgen`).toBeLessThanOrEqual(150_000);
      }
    }
  }
  expect(s.errors, s.errors.join("\n")).toEqual([]);
});
