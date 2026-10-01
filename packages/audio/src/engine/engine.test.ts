import { describe, expect, it } from "vitest";
import { busGain, DEFAULT_VOLUME, dbToGain, type VolumeSettings } from "../buses";
import { FakeAudioContext, type FakeGain } from "../testing/fake-audio";
import { AudioEngine } from "./engine";

function setup(volume: VolumeSettings = DEFAULT_VOLUME) {
  const fake = new FakeAudioContext();
  const engine = new AudioEngine({ createContext: () => fake.asAudioContext(), volume });
  return { fake, engine };
}

/** Bir veri yolunun giriş düğümü (gain) — sahte bağlamdaki canlı düğümlerden bulunur. */
function busInput(engine: AudioEngine, bus: Parameters<AudioEngine["busInput"]>[0]): FakeGain {
  return engine.busInput(bus) as unknown as FakeGain;
}

describe("ses motoru", () => {
  it("kilit açılmadan sessiz: bağlam bile kurulmaz, play hiçbir şey yapmaz", () => {
    const { fake, engine } = setup();
    expect(engine.status).toBe("locked");
    expect(engine.play("ui.tap")).toBeNull();
    expect(fake.created).toBe(0);
  });

  it("ilk dokunuşta kilit açılır (iOS): resume + sessiz tampon", async () => {
    const { fake, engine } = setup();
    const target = new EventTarget();
    engine.attachUnlock(target);
    target.dispatchEvent(new Event("pointerdown"));
    await Promise.resolve();
    await Promise.resolve();
    expect(fake.resumeCalls).toBe(1);
    expect(engine.status).toBe("running");
    // Sonraki dokunuşlar çalışan bağlamda yeniden denemez.
    target.dispatchEvent(new Event("pointerdown"));
    await Promise.resolve();
    expect(fake.resumeCalls).toBe(1);
  });

  it("çalınan her ses bitince düğümleri tamamen bırakılır (sızıntı yok)", async () => {
    const { fake, engine } = setup();
    await engine.unlock();
    fake.advance(0.2);
    const baseline = fake.live.size;
    expect(baseline).toBeGreaterThan(7);
    for (let i = 0; i < 200; i++) {
      engine.play(i % 3 === 0 ? "build.place" : i % 3 === 1 ? "state.blocked" : "char.murmur", { material: "wood", variant: i % 4, voiceSeed: i, syllables: 5 });
      fake.advance(0.05);
    }
    fake.advance(5);
    expect(fake.live.size).toBe(baseline);
    expect(engine.activeVoices).toBe(0);
  });

  it("kesilen (öncelik) sesler de düğümlerini bırakır", async () => {
    const { fake, engine } = setup();
    await engine.unlock();
    fake.advance(0.2);
    const baseline = fake.live.size;
    const mats = ["wood", "stone", "metal", "glass", "clay", "paper"] as const;
    for (let i = 0; i < 30; i++) engine.play("build.place", { material: mats[i % 6]!, variant: i % 4 });
    expect(engine.activeVoices).toBeLessThanOrEqual(4);
    fake.advance(3);
    expect(fake.live.size).toBe(baseline);
  });

  it("saniyede azami ses sınırı yığılmayı keser", async () => {
    const fake = new FakeAudioContext();
    const engine = new AudioEngine({ createContext: () => fake.asAudioContext(), pool: { maxPerSecond: 10 } });
    await engine.unlock();
    let played = 0;
    for (let i = 0; i < 50; i++) {
      if (engine.play("ui.select", {}) !== null) played++;
      fake.advance(0.065);
      if (fake.currentTime > 1) break;
    }
    expect(played).toBeLessThanOrEqual(10);
    expect(engine.droppedVoices).toBeGreaterThan(0);
  });

  it("ayarlar veri yolu kazançlarına yansır; yol 0 ise ses çalmaz", async () => {
    const { fake, engine } = setup();
    await engine.unlock();
    const v: VolumeSettings = { master: 80, mono: false, levels: { ...DEFAULT_VOLUME.levels, build: 50, ui: 0 } };
    engine.setVolume(v);
    expect(busInput(engine, "build").gain.value).toBeCloseTo(busGain(v, "build"), 10);
    expect(busInput(engine, "music").gain.value).toBeCloseTo(busGain(v, "music"), 10);
    expect(engine.play("ui.tap")).toBeNull();
    expect(engine.play("build.place", { material: "wood" })).not.toBeNull();
    fake.advance(1);
  });

  it("arka plana geçişte askıya alır, dönüşte sürdürür; askıdayken ses yok", async () => {
    const { fake, engine } = setup();
    await engine.unlock();
    const doc = Object.assign(new EventTarget(), { hidden: false, defaultView: null }) as unknown as Document;
    engine.attachLifecycle(doc);
    (doc as unknown as { hidden: boolean }).hidden = true;
    doc.dispatchEvent(new Event("visibilitychange"));
    await Promise.resolve();
    expect(fake.state).toBe("suspended");
    expect(engine.play("ui.tap")).toBeNull();
    (doc as unknown as { hidden: boolean }).hidden = false;
    doc.dispatchEvent(new Event("visibilitychange"));
    await Promise.resolve();
    expect(fake.state).toBe("running");
    expect(engine.play("ui.tap")).not.toBeNull();
  });

  it("50 kez arka plan/ön plan: ses geri geliyor, durum tutarlı", async () => {
    const { fake, engine } = setup();
    await engine.unlock();
    for (let i = 0; i < 50; i++) {
      await engine.suspend();
      await engine.resume();
    }
    expect(fake.state).toBe("running");
    expect(engine.status).toBe("running");
  });

  it("kısma: mırıltı müziği -4 dB indirir, ambiyansa dokunmaz", async () => {
    const { engine } = setup();
    await engine.unlock();
    engine.duck("murmur", 1);
    expect(engine.busLevel("music")).toBeCloseTo(busGain(DEFAULT_VOLUME, "music") * dbToGain(-4), 10);
    expect(engine.busLevel("ambience")).toBeCloseTo(busGain(DEFAULT_VOLUME, "ambience"), 10);
    engine.unduck("murmur");
    expect(engine.busLevel("music")).toBeCloseTo(busGain(DEFAULT_VOLUME, "music"), 10);
  });

  it("kapatınca bağlam kapanır ve sabit düğümler bırakılır", async () => {
    const { fake, engine } = setup();
    await engine.unlock();
    engine.play("build.place", { material: "stone" });
    engine.dispose();
    fake.advance(2);
    expect(fake.state).toBe("closed");
    expect(fake.live.size).toBe(0);
    expect(engine.status).toBe("closed");
  });
});
