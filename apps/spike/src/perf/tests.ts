import type { World } from "../world";
import { FrameRecorder, jsHeapMb, type FrameSummary } from "./recorder";

export type TestId = "p2" | "p4";

export interface TestResult {
  id: TestId;
  durationS: number;
  all: FrameSummary;
  lastFiveMin: FrameSummary;
  histogram: Record<string, number>;
  memory: Array<{ tSec: number; mb: number }>;
  memorySlopeMbPer10Min: number | null;
  edits: number;
  chunkRebuildAvgMs: number;
  chunkRebuildMaxMs: number;
}

/** Sabit kamera yolu (P2/P4): yörünge + yakınlaş/uzaklaş + hedef kayması. */
export function applyCameraPath(world: World, tSec: number): void {
  const c = world.camera;
  c.alpha = Math.PI / 4 + tSec * 0.05;
  c.beta = ((50 + 12 * Math.sin(tSec * 0.05)) * Math.PI) / 180;
  c.radius = 70 + 45 * Math.sin(tSec * 0.08);
  c.target.set(Math.cos(tSec * 0.03) * 8, 0, Math.sin(tSec * 0.03) * 8);
}

function slope(points: Array<{ tSec: number; mb: number }>): number | null {
  // Isınma sonrası (ilk 2 dk atlanır) doğrusal regresyon eğimi, MB / 10 dk.
  const pts = points.filter((p) => p.tSec >= 120);
  if (pts.length < 3) return null;
  const n = pts.length;
  const mx = pts.reduce((a, p) => a + p.tSec, 0) / n;
  const my = pts.reduce((a, p) => a + p.mb, 0) / n;
  let num = 0;
  let den = 0;
  for (const p of pts) {
    num += (p.tSec - mx) * (p.mb - my);
    den += (p.tSec - mx) ** 2;
  }
  return den === 0 ? 0 : (num / den) * 600;
}

export class TestRunner {
  private recorder = new FrameRecorder();
  private running: { id: TestId; start: number; durationS: number; nextEdit: number; edits: number; rebuildStart: number } | null = null;
  private resolve: ((r: TestResult) => void) | null = null;

  constructor(private readonly world: World) {}

  get active(): { id: TestId; elapsedS: number; durationS: number } | null {
    if (!this.running) return null;
    return { id: this.running.id, elapsedS: (performance.now() - this.running.start) / 1000, durationS: this.running.durationS };
  }

  start(id: TestId, durationS: number): Promise<TestResult> {
    this.recorder.reset();
    const now = performance.now();
    this.running = { id, start: now, durationS, nextEdit: now + 2000, edits: 0, rebuildStart: this.world.chunks.rebuildTimesMs.length };
    this.world.camera.detachControl();
    return new Promise((res) => (this.resolve = res));
  }

  /** Her kare çağrılır. */
  frame(now: number): void {
    const r = this.running;
    if (!r) return;
    const t = (now - r.start) / 1000;
    this.recorder.tick(now);
    applyCameraPath(this.world, t);
    if (r.id === "p4" && now >= r.nextEdit) {
      // Dakikada 30 yerleştir/sil (docs/37 P4).
      if (r.edits % 2 === 0) this.world.addRandomObject();
      else this.world.removeRandomObject();
      r.edits++;
      r.nextEdit += 2000;
    }
    if (t >= r.durationS) this.finish(now);
  }

  private finish(now: number): void {
    const r = this.running!;
    this.running = null;
    this.world.camera.attachControl(this.world.engine.getRenderingCanvas()!, true);
    const rebuilds = this.world.chunks.rebuildTimesMs.slice(r.rebuildStart);
    const memory = this.recorder.memory.map((m) => ({ tSec: (m.t - r.start) / 1000, mb: m.mb }));
    const result: TestResult = {
      id: r.id,
      durationS: (now - r.start) / 1000,
      all: this.recorder.summary(),
      lastFiveMin: this.recorder.tail(5 * 60 * 1000),
      histogram: this.recorder.histogram(),
      memory,
      memorySlopeMbPer10Min: slope(memory),
      edits: r.edits,
      chunkRebuildAvgMs: rebuilds.length ? rebuilds.reduce((a, b) => a + b, 0) / rebuilds.length : 0,
      chunkRebuildMaxMs: rebuilds.length ? Math.max(...rebuilds) : 0,
    };
    this.resolve?.(result);
    this.resolve = null;
  }
}

export function currentHeapMb(): number | null {
  return jsHeapMb();
}
