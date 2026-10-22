import { describe, expect, it } from "vitest";
import { bubblePlace, economyWays, MAX_WAYS, registerEconomyHelp, trimWays, type HelpWay } from "./model";

describe("trimWays", () => {
  it("yinelenenleri atar ve sınırlar", () => {
    const ways: HelpWay[] = [{ kind: "gather", ref: "a" }, { kind: "gather", ref: "a" }];
    for (let i = 0; i < 10; i++) ways.push({ kind: "craft", ref: `b${i}` });
    const t = trimWays(ways);
    expect(t).toHaveLength(MAX_WAYS);
    expect(t.filter((w) => w.kind === "gather")).toHaveLength(1);
  });
});

describe("bubblePlace", () => {
  const view = { w: 400, h: 800 };
  it("altta yer varsa çapanın altına ortalar", () => {
    const p = bubblePlace({ x: 180, y: 100, w: 40, h: 40 }, { w: 200, h: 100 }, view);
    expect(p.below).toBe(true);
    expect(p.top).toBe(148);
    expect(p.left).toBe(100);
  });
  it("altta yer yoksa üste alır", () => {
    const p = bubblePlace({ x: 180, y: 700, w: 40, h: 40 }, { w: 200, h: 100 }, view);
    expect(p.below).toBe(false);
    expect(p.top).toBe(592);
  });
  it("kenara taşmaz ve ok çapayı gösterir", () => {
    const p = bubblePlace({ x: 0, y: 100, w: 40, h: 40 }, { w: 200, h: 100 }, view);
    expect(p.left).toBe(8);
    expect(p.arrow).toBe(14);
  });
});

describe("kayıt", () => {
  it("kaynak yokken boş döner", () => {
    registerEconomyHelp(null);
    expect(economyWays("x")).toEqual([]);
    registerEconomyHelp({ ways: () => [{ kind: "npc" }] });
    expect(economyWays("x")).toHaveLength(1);
    registerEconomyHelp(null);
  });
});
