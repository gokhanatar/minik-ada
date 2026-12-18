/**
 * Frame meter (pure): the total time of the last N frames (dt), game JS time (input, camera, objects,
 * sim; excluding `scene.render`) and `scene.render` JS time are kept in a ring buffer; percentiles are
 * computed on demand. No per-frame allocation (docs/00 §7.6 "JS per frame" budget).
 */
export class FrameMeter {
  private readonly dt: Float64Array;
  private readonly js: Float64Array;
  private readonly rd: Float64Array;
  private n = 0;
  private head = 0;

  constructor(readonly capacity = 240) {
    this.dt = new Float64Array(capacity);
    this.js = new Float64Array(capacity);
    this.rd = new Float64Array(capacity);
  }

  push(dtMs: number, jsMs: number, renderMs = 0): void {
    this.dt[this.head] = dtMs;
    this.js[this.head] = jsMs;
    this.rd[this.head] = renderMs;
    this.head = (this.head + 1) % this.capacity;
    if (this.n < this.capacity) this.n++;
  }

  get count(): number {
    return this.n;
  }

  reset(): void {
    this.n = 0;
    this.head = 0;
  }

  /** Average fps (from the sum of frame times). */
  fps(): number {
    const sum = this.sum(this.dt);
    return sum > 0 ? (this.n / sum) * 1000 : 0;
  }

  dtPercentile(p: number): number {
    return percentile(this.dt, this.n, p);
  }

  jsPercentile(p: number): number {
    return percentile(this.js, this.n, p);
  }

  renderPercentile(p: number): number {
    return percentile(this.rd, this.n, p);
  }

  jsMean(): number {
    return this.n === 0 ? 0 : this.sum(this.js) / this.n;
  }

  renderMean(): number {
    return this.n === 0 ? 0 : this.sum(this.rd) / this.n;
  }

  private sum(a: Float64Array): number {
    let s = 0;
    for (let i = 0; i < this.n; i++) s += a[i]!;
    return s;
  }
}

function percentile(a: Float64Array, n: number, p: number): number {
  if (n === 0) return 0;
  const s = Array.from(a.subarray(0, n)).sort((x, y) => x - y);
  return s[Math.min(n - 1, Math.floor(n * p))]!;
}
