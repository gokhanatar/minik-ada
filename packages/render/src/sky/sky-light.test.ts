import { describe, expect, it } from "vitest";
import { lampLevel, lampThreshold, mixLook, particleRate, PHASE_KEYS, skyLook } from "./sky-light";

describe("gök ışığı (docs/35 §3.4)", () => {
  it("güneş yönü aşağı bakar ve birimdir; gün batımında güneş alçak", () => {
    for (const p of ["sunrise", "day", "sunset", "night"] as const) {
      const l = skyLook(p, 512);
      expect(l.sunDir.y).toBeLessThan(0);
      expect(Math.hypot(l.sunDir.x, l.sunDir.y, l.sunDir.z)).toBeCloseTo(1, 6);
    }
    expect(-skyLook("sunset", 512).sunDir.y).toBeLessThan(-skyLook("day", 512).sunDir.y);
  });

  it("gece daha karanlık, fenerler açık; gündüz fenerler kapalı", () => {
    const day = skyLook("day", 512);
    const night = skyLook("night", 512);
    expect(night.sunIntensity).toBeLessThan(day.sunIntensity);
    expect(night.lamps).toBe(1);
    expect(day.lamps).toBe(0);
    const lum = (c: readonly number[]) => c[0]! + c[1]! + c[2]!;
    expect(lum(night.clearColor)).toBeLessThan(lum(day.clearColor));
    // Night rule: the hemisphere light keeps the game playable.
    expect(night.hemiIntensity).toBeGreaterThanOrEqual(0.5);
  });

  it("gün batımında fenerler tek tek yanar, gün doğumunda söner", () => {
    expect(lampLevel("sunset", 0)).toBe(0);
    expect(lampLevel("sunset", 1023)).toBe(1);
    expect(lampLevel("sunrise", 0)).toBe(1);
    expect(lampLevel("sunrise", 1023)).toBe(0);
    const th = [lampThreshold(1, 2), lampThreshold(3.5, -2), lampThreshold(-7, 4)];
    for (const t of th) {
      expect(t).toBeGreaterThan(0);
      expect(t).toBeLessThan(1);
    }
    expect(lampThreshold(1, 2)).toBe(th[0]);
  });

  it("hava güneşi x0.7 kısar ve sisi koyulaştırır", () => {
    const clear = skyLook("day", 512, "clear");
    const rain = skyLook("day", 512, "rain");
    const fog = skyLook("day", 512, "fog");
    expect(rain.sunIntensity).toBeCloseTo(clear.sunIntensity * 0.7, 6);
    expect(rain.fogDensity).toBeCloseTo(clear.fogDensity * 2, 6);
    expect(fog.fogDensity).toBeGreaterThan(rain.fogDensity);
  });

  it("karışım uçlarda kaynak/hedefe eşit", () => {
    const a = skyLook("day", 512);
    const b = skyLook("night", 512);
    expect(mixLook(a, b, 0).sunIntensity).toBeCloseTo(a.sunIntensity);
    mixLook(a, b, 1).clearColor.forEach((c, i) => expect(c).toBeCloseTo(b.clearColor[i]!, 9));
    const mid = mixLook(a, b, 0.5).sunIntensity;
    expect(mid).toBeGreaterThan(b.sunIntensity);
    expect(mid).toBeLessThan(a.sunIntensity);
  });

  it("parçacık oranı azaltılmış efekt/harekete uyar", () => {
    expect(particleRate("clear", false, false)).toBe(0);
    expect(particleRate("fog", false, false)).toBe(0);
    expect(particleRate("rain", false, false)).toBe(1);
    expect(particleRate("snow", false, true)).toBe(0.5);
    expect(particleRate("rain", true, false)).toBeLessThanOrEqual(0.25);
  });

  it("tablo dört evreyi kapsar", () => {
    expect(Object.keys(PHASE_KEYS).sort()).toEqual(["day", "night", "sunrise", "sunset"]);
  });
});
