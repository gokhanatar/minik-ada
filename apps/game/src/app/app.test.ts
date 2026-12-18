import { describe, expect, it } from "vitest";
import type { Intent } from "@minik/input";
import { byPrefix, byTag, Interactions, type TapTarget } from "./interactions";
import { GameLoop, SIM_STEP_MS } from "./loop";

const tap = (target: "object" | "ground" | "selected" = "object", double = false): Intent => ({ type: "tap", at: { x: 10, y: 20 }, target, double });

describe("GameLoop", () => {
  it("kare kancası her karede, sim tiki 4 Hz; yetişme sınırlı; oyun saati kare başına en çok 250 ms", () => {
    const loop = new GameLoop();
    let frames = 0;
    const ticks: number[] = [];
    loop.onFrame(() => frames++);
    const off = loop.onSimTick((t) => ticks.push(t));
    for (let i = 0; i < 10; i++) loop.frame(0.05, i * 50);
    expect(frames).toBe(10);
    expect(ticks).toEqual([1, 2]);
    loop.frame(60, 0); // return from background: at most 4 ticks
    expect(ticks.length).toBe(6);
    expect(loop.playMs).toBe(10 * 50 + 250);
    off();
    loop.frame(SIM_STEP_MS / 1000, 0);
    expect(ticks.length).toBe(6);
    loop.resumePlayAt(100_000);
    expect(loop.playMs).toBe(100_000);
  });

  it("gerçek kare süresi en çok 250 ms; onFrame dt'si 0.1 sn'de kırpılır", () => {
    const loop = new GameLoop();
    const seen: number[] = [];
    loop.onFrame((dt) => seen.push(dt));
    loop.frame(0.05, 0);
    expect(loop.frameElapsedMs).toBeCloseTo(50, 6);
    loop.frame(0.2, 0);
    expect(loop.frameElapsedMs).toBeCloseTo(200, 6);
    loop.frame(5, 0);
    expect(loop.frameElapsedMs).toBe(250);
    expect(seen.map((x) => +x.toFixed(3))).toEqual([0.05, 0.1, 0.1]);
  });

  it("hatalı kanca döngüyü durdurmaz", () => {
    const errors: string[] = [];
    const loop = new GameLoop((where) => errors.push(where));
    let ok = 0;
    loop.onFrame(() => {
      throw new Error("x");
    });
    loop.onFrame(() => ok++);
    loop.frame(0.016, 0);
    expect(ok).toBe(1);
    expect(errors).toEqual(["frame"]);
  });
});

describe("Interactions", () => {
  const make = (blocked = false, ref = "bld.art.music_studio_01") =>
    new Interactions({ pick: () => ({ uid: 7, ref }), tagsOf: () => ["building"], blocked: () => blocked });

  it("ön eke/etikete göre ilk tüketen işleyici; tüketmeyen seçime bırakır", () => {
    const it0 = make();
    const seen: TapTarget[] = [];
    it0.registerTapHandler(byPrefix("gat"), () => true);
    it0.registerTapHandler(byTag("building"), (t) => (seen.push(t), false));
    expect(it0.handleIntent(tap())).toBe(false);
    const off = it0.registerTapHandler(byPrefix("bld"), () => true);
    expect(it0.handleIntent(tap())).toBe(true);
    expect(seen[0]).toMatchObject({ uid: 7, ref: "bld.art.music_studio_01", prefix: "bld", tags: ["building"], at: { x: 10, y: 20 } });
    off();
    expect(it0.handleIntent(tap())).toBe(false);
  });

  it("zemin, seçili nesne, çift dokunuş ve kilitli durumda yönlendirme yok", () => {
    const open = make();
    open.registerTapHandler(() => true, () => true);
    expect(open.handleIntent(tap("ground"))).toBe(false);
    expect(open.handleIntent(tap("selected"))).toBe(false);
    expect(open.handleIntent(tap("object", true))).toBe(false);
    const locked = make(true);
    locked.registerTapHandler(() => true, () => true);
    expect(locked.handleIntent(tap())).toBe(false);
  });
});
