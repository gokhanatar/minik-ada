import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { DEFAULT_VOLUME } from "../buses";
import { AudioEngine } from "../engine/engine";
import { FakeAudioContext } from "../testing/fake-audio";
import { MusicPlayer } from "./player";

/** Bağlam saati ile zamanlayıcıyı birlikte ilerlet (25 ms adımlarla). */
function run(fake: FakeAudioContext, seconds: number, stallAt = -1, stall = 0): void {
  const steps = Math.round(seconds / 0.025);
  for (let i = 0; i < steps; i++) {
    fake.advance(i === stallAt ? stall : 0.025);
    vi.advanceTimersByTime(25);
  }
}

describe("müzik çalıcı", () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });
  afterEach(() => {
    vi.useRealTimers();
  });

  async function setup() {
    const fake = new FakeAudioContext();
    const engine = new AudioEngine({ createContext: () => fake.asAudioContext() });
    await engine.unlock();
    fake.advance(0.1);
    const baseline = fake.live.size;
    const player = new MusicPlayer(engine, { seed: 42, context: { zone: "home", phase: "day", activity: null, editor: false } });
    return { fake, engine, player, baseline };
  }

  it("çalar, 12 nota sınırını aşmaz, durunca düğümleri bırakır", async () => {
    const { fake, player, baseline } = await setup();
    player.start();
    expect(player.running).toBe(true);
    let maxSources = 0;
    for (let s = 0; s < 40; s++) {
      run(fake, 1);
      maxSources = Math.max(maxSources, fake.sources.size);
    }
    expect(player.stats.played).toBeGreaterThan(20);
    // Not başına en çok 3 kaynak (ton + FM/vibrato yok sayılırsa) * 12 nota.
    expect(maxSources).toBeLessThanOrEqual(12 * 3);
    player.dispose();
    run(fake, 10);
    expect(fake.live.size).toBe(baseline);
  });

  it("müzik yolu 0 iken planlama yapmaz (CPU 0), açılınca sürer", async () => {
    const { fake, engine, player } = await setup();
    engine.setVolume({ ...DEFAULT_VOLUME, levels: { ...DEFAULT_VOLUME.levels, music: 0 } });
    player.start();
    expect(player.running).toBe(false);
    run(fake, 3);
    expect(player.stats.played).toBe(0);
    engine.setVolume(DEFAULT_VOLUME);
    player.refresh();
    expect(player.running).toBe(true);
    run(fake, 6);
    expect(player.stats.played).toBeGreaterThan(0);
  });

  it("arka planda (askı) durur, dönünce sürer", async () => {
    const { fake, engine, player } = await setup();
    player.start();
    run(fake, 2);
    await engine.suspend();
    expect(player.running).toBe(false);
    const before = player.stats.played;
    run(fake, 3);
    expect(player.stats.played).toBe(before);
    await engine.resume();
    expect(player.running).toBe(true);
  });

  it("300 ms takılmada nota atlanmaz; 600 ms takılmada temiz yeniden eşitleme", async () => {
    const { fake, player } = await setup();
    player.start();
    run(fake, 5, 40, 0.3);
    expect(player.stats.resyncs).toBe(0);
    run(fake, 5, 40, 0.6);
    expect(player.stats.resyncs).toBe(1);
  });
});
