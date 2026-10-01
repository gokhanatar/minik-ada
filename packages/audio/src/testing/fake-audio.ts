/**
 * Testler için en küçük sahte WebAudio bağlamı: düğüm yaşamını sayar (sızıntı testi),
 * kaynakların bitişini `advance` ile tetikler. Ses üretmez.
 */

export class FakeParam {
  value: number;
  readonly events: Array<[string, number, number]> = [];
  constructor(v = 0) {
    this.value = v;
  }
  setValueAtTime(v: number, t: number): this {
    this.value = v;
    this.events.push(["set", v, t]);
    return this;
  }
  linearRampToValueAtTime(v: number, t: number): this {
    this.value = v;
    this.events.push(["lin", v, t]);
    return this;
  }
  exponentialRampToValueAtTime(v: number, t: number): this {
    if (!(v > 0)) throw new RangeError("exponential ramp hedefi pozitif olmalı");
    this.value = v;
    this.events.push(["exp", v, t]);
    return this;
  }
  setTargetAtTime(v: number, t: number, c: number): this {
    this.value = v;
    this.events.push(["target", v, t + c]);
    return this;
  }
  cancelScheduledValues(t: number): this {
    this.events.push(["cancel", 0, t]);
    return this;
  }
}

export class FakeNode {
  readonly outputs = new Set<unknown>();
  constructor(
    readonly ctx: FakeAudioContext,
    readonly kind: string,
    counted = true,
  ) {
    if (counted) {
      ctx.created++;
      ctx.live.add(this);
    }
  }
  connect<T>(dest: T): T {
    this.outputs.add(dest);
    return dest;
  }
  disconnect(): void {
    this.outputs.clear();
    this.ctx.live.delete(this);
  }
}

export class FakeGain extends FakeNode {
  readonly gain = new FakeParam(1);
}

export class FakeBiquad extends FakeNode {
  type = "lowpass";
  readonly frequency = new FakeParam(350);
  readonly Q = new FakeParam(1);
  readonly gain = new FakeParam(0);
}

export class FakePanner extends FakeNode {
  readonly pan = new FakeParam(0);
}

export class FakeCompressor extends FakeNode {
  readonly threshold = new FakeParam(-24);
  readonly knee = new FakeParam(30);
  readonly ratio = new FakeParam(12);
  readonly attack = new FakeParam(0.003);
  readonly release = new FakeParam(0.25);
}

export class FakeSource extends FakeNode {
  onended: (() => void) | null = null;
  startAt: number | null = null;
  stopAt = Number.POSITIVE_INFINITY;
  ended = false;
  start(t = 0): void {
    if (this.startAt !== null) throw new Error("InvalidStateError: start iki kez");
    this.startAt = t;
    this.ctx.sources.add(this);
  }
  stop(t = 0): void {
    if (this.startAt === null) throw new Error("InvalidStateError: start'tan önce stop");
    this.stopAt = t;
  }
}

export class FakeOscillator extends FakeSource {
  type = "sine";
  readonly frequency = new FakeParam(440);
  readonly detune = new FakeParam(0);
}

export class FakeBufferSource extends FakeSource {
  buffer: unknown = null;
  loop = false;
  readonly playbackRate = new FakeParam(1);
}

export class FakeAudioContext {
  currentTime = 0;
  readonly sampleRate = 8000;
  state: "suspended" | "running" | "closed" = "suspended";
  onstatechange: (() => void) | null = null;
  created = 0;
  readonly live = new Set<FakeNode>();
  readonly sources = new Set<FakeSource>();
  readonly destination = new FakeNode(this, "destination", false);
  resumeCalls = 0;

  createGain(): FakeGain {
    return new FakeGain(this, "gain");
  }
  createBiquadFilter(): FakeBiquad {
    return new FakeBiquad(this, "biquad");
  }
  createStereoPanner(): FakePanner {
    return new FakePanner(this, "panner");
  }
  createDynamicsCompressor(): FakeCompressor {
    return new FakeCompressor(this, "compressor");
  }
  createOscillator(): FakeOscillator {
    return new FakeOscillator(this, "osc");
  }
  createBufferSource(): FakeBufferSource {
    return new FakeBufferSource(this, "buffer");
  }
  createBuffer(channels: number, length: number, sampleRate: number): { numberOfChannels: number; length: number; sampleRate: number; getChannelData(i: number): Float32Array } {
    const data = Array.from({ length: channels }, () => new Float32Array(length));
    return { numberOfChannels: channels, length, sampleRate, getChannelData: (i: number) => data[i]! };
  }
  private setState(s: FakeAudioContext["state"]): void {
    if (this.state === s) return;
    this.state = s;
    this.onstatechange?.();
  }
  resume(): Promise<void> {
    this.resumeCalls++;
    if (this.state !== "closed") this.setState("running");
    return Promise.resolve();
  }
  suspend(): Promise<void> {
    if (this.state !== "closed") this.setState("suspended");
    return Promise.resolve();
  }
  close(): Promise<void> {
    this.setState("closed");
    return Promise.resolve();
  }
  /** Saati ilerletir; bitiş zamanı gelen kaynakların `onended`ini çağırır. */
  advance(dt: number): void {
    this.currentTime += dt;
    for (const s of [...this.sources]) {
      if (!s.ended && s.stopAt <= this.currentTime) {
        s.ended = true;
        this.sources.delete(s);
        s.onended?.();
      }
    }
  }
  asAudioContext(): AudioContext {
    return this as unknown as AudioContext;
  }
}
