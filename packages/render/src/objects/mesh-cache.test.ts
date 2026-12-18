import { describe, expect, it } from "vitest";
import { meshCacheKey, MeshCache } from "./mesh-cache";

describe("mesh önbelleği anahtarı", () => {
  it("parametre sırası anahtarı değiştirmez; boş ve yok aynı", () => {
    expect(meshCacheKey("deco.seat.bench_01", { arms: 1, lengthU: 24 }, 0)).toBe(meshCacheKey("deco.seat.bench_01", { lengthU: 24, arms: 1 }, 0));
    expect(meshCacheKey("r.a.b_01", {}, 1)).toBe(meshCacheKey("r.a.b_01", undefined, 1));
  });

  it("ayrıntı, parametre değeri ve reçete ayrı anahtar üretir", () => {
    const base = meshCacheKey("deco.seat.bench_01", { lengthU: 24 }, 0);
    expect(meshCacheKey("deco.seat.bench_01", { lengthU: 24 }, 1)).not.toBe(base);
    expect(meshCacheKey("deco.seat.bench_01", { lengthU: 26 }, 0)).not.toBe(base);
    expect(meshCacheKey("deco.seat.chair_01", { lengthU: 24 }, 0)).not.toBe(base);
  });

  it("aynı anahtar bir kez üretilir; LRU en eskiyi atar", () => {
    const c = new MeshCache<number>(2);
    let made = 0;
    const make = () => ++made;
    expect(c.get("a", make)).toBe(1);
    expect(c.get("a", make)).toBe(1);
    c.get("b", make);
    c.get("a", make); // a is the newest
    c.get("c", make); // b is evicted
    expect(c.has("a")).toBe(true);
    expect(c.has("b")).toBe(false);
    expect(c.size).toBe(2);
    expect(c.hits).toBe(2);
    expect(c.misses).toBe(3);
  });
});
