import { mount } from "svelte";
import Hud from "./hud/Hud.svelte";
import { atomicWriteProbe, exportResults, intlCapabilities } from "./perf/probes";
import { jsHeapMb } from "./perf/recorder";
import { TestRunner, type TestId, type TestResult } from "./perf/tests";
import { createWorld, readParams } from "./world";

const params = readParams();
const canvas = document.getElementById("scene") as HTMLCanvasElement;
const logLines: string[] = [];
const log = (s: string) => {
  logLines.unshift(s);
  logLines.length = Math.min(logLines.length, 30);
  console.log(s);
};

const results: { params: typeof params; device: Record<string, unknown>; startup: Record<string, unknown>; tests: TestResult[]; probes: Record<string, unknown> } = {
  params,
  device: {},
  startup: {},
  tests: [],
  probes: {},
};

async function main() {
  const tWorld0 = performance.now();
  const world = await createWorld(canvas, params);
  const tWorld1 = performance.now();
  const runner = new TestRunner(world);
  (window as unknown as Record<string, unknown>)["__spike"] = { world, runner, results };

  results.device = {
    userAgent: navigator.userAgent,
    backend: world.backend,
    gpu: world.gpu,
    dpr: window.devicePixelRatio,
    renderScale: 1 / world.engine.getHardwareScalingLevel(),
    screen: `${screen.width}x${screen.height}`,
    cores: navigator.hardwareConcurrency,
  };
  const bakes = world.creations.map((c) => c.bakeMs);
  results.startup = {
    worldBuildMs: tWorld1 - tWorld0,
    catalogTypes: world.catalog.length,
    catalogTrisMin: Math.min(...world.catalog.map((t) => t.tris)),
    catalogTrisMax: Math.max(...world.catalog.map((t) => t.tris)),
    creationParts: world.creations[0]?.parts ?? 0,
    creationTris: world.creations[0]?.tris ?? 0,
    creationTrisLod1: world.creations[0]?.trisLod1 ?? 0,
    catalogTrisLod1Max: Math.max(...world.catalog.map((t) => t.trisLod1)),
    creationBakeAvgMs: bakes.length ? bakes.reduce((a, b) => a + b, 0) / bakes.length : 0,
    creationBakeMaxMs: bakes.length ? Math.max(...bakes) : 0,
    ...world.chunks.stats(),
  };

  let firstFrameLogged = false;
  let fps = 0;
  let frameMs = 0;
  let last = performance.now();
  const start = performance.now();

  world.engine.runRenderLoop(() => {
    const now = performance.now();
    const dt = now - last;
    last = now;
    frameMs = frameMs * 0.9 + dt * 0.1;
    fps = 1000 / Math.max(1, frameMs);
    runner.frame(now);
    world.chunks.flush(2);
    world.updateLod();
    const t = (now - start) / 1000;
    for (const ch of world.characters) ch.update(t);
    world.scene.render();
    if (!firstFrameLogged) {
      firstFrameLogged = true;
      // P1 web side: from page start to the first playable frame (native process start is measured separately with Xcode/adb).
      results.startup["firstFrameMs"] = performance.now();
      log(`ilk kare ${performance.now().toFixed(0)} ms · dünya ${(tWorld1 - tWorld0).toFixed(0)} ms`);
    }
  });
  window.addEventListener("resize", () => world.engine.resize());

  const run = async (id: TestId) => {
    if (runner.active) return;
    const q = new URLSearchParams(location.search);
    const duration = Number(q.get(id)) || (id === "p2" ? 300 : 1200);
    log(`${id} başladı (${duration} sn)`);
    const r = await runner.start(id, duration);
    results.tests.push(r);
    log(
      `${id}: ort ${r.all.avgFps.toFixed(1)} fps, p95 ${r.all.p95Ms.toFixed(1)} ms` +
        (id === "p4" ? `, son 5 dk ${r.lastFiveMin.avgFps.toFixed(1)} fps, eğim ${r.memorySlopeMbPer10Min?.toFixed(2) ?? "-"} MB/10dk` : ""),
    );
  };

  mount(Hud, {
    target: document.getElementById("hud")!,
    props: {
      read: () => {
        const a = runner.active;
        return {
          fps,
          frameMs,
          drawCalls: world.instrumentation.drawCallsCounter.current,
          tris: world.scene.getActiveIndices() / 3,
          heapMb: jsHeapMb(),
          ...world.chunks.stats(),
          backend: world.backend,
          test: a ? `${a.id} ${a.elapsedS.toFixed(0)}/${a.durationS} sn` : "",
        };
      },
      onRun: (id: "p2" | "p4") => void run(id),
      onExport: async () => log(`kaydedildi: ${await exportResults(results)}`),
      onProbe: async () => {
        results.probes["intl"] = intlCapabilities();
        results.probes["atomicWrite1MB"] = await atomicWriteProbe();
        log(`Intl.Segmenter: ${String((results.probes["intl"] as Record<string, boolean>)["Segmenter"])}`);
        log(`1 MB yaz+adlandır: ${(results.probes["atomicWrite1MB"] as { ms: number }).ms.toFixed(0)} ms`);
      },
      log: () => [...logLines],
    },
  });

  const auto = new URLSearchParams(location.search).get("autorun");
  if (auto === "p2" || auto === "p4") void run(auto);
}

main().catch((e) => {
  document.body.insertAdjacentHTML("beforeend", `<pre style="position:fixed;bottom:0;left:0;right:0;background:#fff;color:#a00;padding:8px;white-space:pre-wrap">${String(e?.stack ?? e)}</pre>`);
});
