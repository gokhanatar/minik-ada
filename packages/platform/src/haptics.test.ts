import { describe, expect, it } from "vitest";
import { FakeHaptics, HAPTIC_RATE_TICK, HAPTIC_RATE_TOTAL, HapticsPlayer, isValidPattern, toVibration, WebVibrateHaptics } from "./haptics";

describe("titreşim dili (docs/19 §3.10)", () => {
  it("desen biçimi: darbe ile başlar/biter, aralar tamsayı ms", () => {
    expect(isValidPattern(["light", 40, "light"])).toBe(true);
    expect(isValidPattern(["medium"])).toBe(true);
    expect(isValidPattern([])).toBe(false);
    expect(isValidPattern(["light", 40])).toBe(false);
    expect(isValidPattern([40, "light", 40])).toBe(false);
    expect(isValidPattern(["light", 2.5, "light"])).toBe(false);
  });

  it("web: deseni tek vibrate süre dizisine çevirir", () => {
    const calls: (number | number[])[] = [];
    const web = new WebVibrateHaptics({ vibrate: (p) => (calls.push(p), true) });
    expect(web.isAvailable()).toBe(true);
    void web.play(["light", 120, "heavy"]);
    expect(calls).toEqual([toVibration(["light", 120, "heavy"])]);
    expect(toVibration(["light", 120, "heavy"])).toEqual([12, 120, 40]);
    expect(new WebVibrateHaptics({}).isAvailable()).toBe(false);
  });

  it("ayar: kapalı hiç, hafif yalnızca temel olaylar, tam hepsi", async () => {
    const be = new FakeHaptics();
    const h = new HapticsPlayer(be, () => 0);
    h.setLevel("off");
    expect(await h.play(["medium"], { essential: true })).toBe(false);
    h.setLevel("light");
    expect(await h.play(["light"])).toBe(false);
    expect(await h.play(["medium"], { essential: true })).toBe(true);
    h.setLevel("full");
    expect(await h.play(["light"])).toBe(true);
    expect(be.played.length).toBe(2);
  });

  it("hız sınırı: 20 darbe/sn ve 12 tık/sn; pencere kayınca yeniden çalar", async () => {
    let t = 0;
    const be = new FakeHaptics();
    const h = new HapticsPlayer(be, () => t);
    let ok = 0;
    for (let i = 0; i < 30; i++) if (await h.play(["select"])) ok++;
    expect(ok).toBe(HAPTIC_RATE_TICK);
    for (let i = 0; i < 30; i++) if (await h.play(["light"])) ok++;
    expect(ok).toBe(HAPTIC_RATE_TOTAL);
    t = 1000;
    expect(await h.play(["light", 40, "light"])).toBe(true);
  });

  it("desteklenmeyen cihaz ve arka uç hatası sessizce atlanır", async () => {
    expect(await new HapticsPlayer(new FakeHaptics(false)).play(["light"])).toBe(false);
    const failing = { isAvailable: () => true, play: () => Promise.reject(new Error("x")) };
    expect(await new HapticsPlayer(failing).play(["light"])).toBe(false);
  });
});
