/** Frame time and memory recorder (docs/37 §3.15 P2-P5). Does not allocate per frame. */
export class FrameRecorder {
  private readonly frames: Float32Array;
  private readonly stamps: Float32Array;
  private count = 0;
  private last = 0;
  readonly memory: Array<{ t: number; mb: number }> = [];
  private lastMemSample = 0;

  constructor(maxFrames = 60 * 60 * 25) {
    this.frames = new Float32Array(maxFrames);
    this.stamps = new Float32Array(maxFrames);
  }

  reset(): void {
    this.count = 0;
    this.last = 0;
    this.memory.length = 0;
    this.lastMemSample = 0;
  }

  tick(now: number): void {
    if (this.last > 0 && this.count < this.frames.length) {
      this.frames[this.count] = now - this.last;
      this.stamps[this.count] = now;
      this.count++;
    }
    this.last = now;
    if (now - this.lastMemSample > 5000) {
      this.lastMemSample = now;
      const mb = jsHeapMb();
      if (mb !== null) this.memory.push({ t: now, mb });
    }
  }

  get frameCount(): number {
    return this.count;
  }

  summary(fromMs = 0): FrameSummary {
    const sel: number[] = [];
    for (let i = 0; i < this.count; i++) if (this.stamps[i]! >= fromMs) sel.push(this.frames[i]!);
    return summarize(sel);
  }

  /** Frames within the last `windowMs` (P5 warm-up criterion). */
  tail(windowMs: number): FrameSummary {
    const end = this.count > 0 ? this.stamps[this.count - 1]! : 0;
    return this.summary(end - windowMs);
  }

  histogram(): Record<string, number> {
    const buckets = [8, 12, 17, 25, 34, 41, 50, 67, 100, Number.POSITIVE_INFINITY];
    const out: Record<string, number> = {};
    for (const b of buckets) out[b === Number.POSITIVE_INFINITY ? ">100" : `<=${b}`] = 0;
    for (let i = 0; i < this.count; i++) {
      const f = this.frames[i]!;
      const b = buckets.find((x) => f <= x)!;
      out[b === Number.POSITIVE_INFINITY ? ">100" : `<=${b}`]!++;
    }
    return out;
  }
}

export interface FrameSummary {
  frames: number;
  avgFps: number;
  avgMs: number;
  p95Ms: number;
  p99Ms: number;
  maxMs: number;
}

function summarize(ms: number[]): FrameSummary {
  if (ms.length === 0) return { frames: 0, avgFps: 0, avgMs: 0, p95Ms: 0, p99Ms: 0, maxMs: 0 };
  const sorted = [...ms].sort((a, b) => a - b);
  const sum = ms.reduce((a, b) => a + b, 0);
  const q = (p: number) => sorted[Math.min(sorted.length - 1, Math.floor(sorted.length * p))]!;
  const avgMs = sum / ms.length;
  return {
    frames: ms.length,
    avgFps: 1000 / avgMs,
    avgMs,
    p95Ms: q(0.95),
    p99Ms: q(0.99),
    maxMs: sorted[sorted.length - 1]!,
  };
}

export function jsHeapMb(): number | null {
  const mem = (performance as unknown as { memory?: { usedJSHeapSize: number } }).memory;
  return mem ? mem.usedJSHeapSize / (1024 * 1024) : null;
}
