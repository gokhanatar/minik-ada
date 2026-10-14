import { describe, expect, it } from "vitest";
import type { Mesh as GeoMesh } from "@minik/geo";
import { frameBounds, THUMB_FILL } from "./framing";
import { LruCache } from "./lru";
import { ThumbnailService, type ThumbRendererLike, type ThumbResolver } from "./thumbnail-service";

describe("LRU önbellek", () => {
  it("erişilen sona taşınır, en eski düşer, onEvict çağrılır", () => {
    const ev: string[] = [];
    const c = new LruCache<string, number>(2, (k) => ev.push(k));
    c.set("a", 1);
    c.set("b", 2);
    expect(c.get("a")).toBe(1);
    c.set("c", 3);
    expect(c.has("b")).toBe(false);
    expect(c.keys()).toEqual(["a", "c"]);
    expect(ev).toEqual(["b"]);
    c.set("a", 9);
    expect(ev).toEqual(["b", "a"]);
    expect(c.peek("a")).toBe(9);
    expect(c.hits).toBe(1);
    expect(c.get("zz")).toBeUndefined();
    expect(c.misses).toBe(1);
    c.clear();
    expect(c.size).toBe(0);
  });
});

describe("küçük resim çerçevesi", () => {
  it("birim küp %82'ye sığar ve hedef ortadadır", () => {
    const f = frameBounds([-0.5, 0, -0.5], [0.5, 1, 0.5]);
    expect(f.position[1]).toBeGreaterThan(f.target[1]);
    expect(f.position[0]).toBeLessThan(0);
    expect(f.position[2]).toBeLessThan(0);
    let max = 0;
    for (let i = 0; i < 8; i++) {
      const q = [i & 1 ? 0.5 : -0.5, i & 2 ? 1 : 0, i & 4 ? 0.5 : -0.5];
      const d = [q[0]! - f.target[0], q[1]! - f.target[1], q[2]! - f.target[2]];
      const r = Math.abs(d[0]! * f.right[0] + d[1]! * f.right[1] + d[2]! * f.right[2]);
      const u = Math.abs(d[0]! * f.up[0] + d[1]! * f.up[1] + d[2]! * f.up[2]);
      max = Math.max(max, r, u);
    }
    expect(max / f.half).toBeCloseTo(THUMB_FILL, 2);
  });
});

const mesh = (n: number): GeoMesh => ({ positions: new Float32Array(3 * n), normals: new Float32Array(3 * n), uvs: new Float32Array(2 * n), indices: new Uint32Array([0, 1, 2]), marks: [], bevelMin: Infinity });

function fakeResolver(table: Record<string, string | null>, pending = new Set<string>()): ThumbResolver {
  return {
    keyOf: (ref: string) => (ref in table ? table[ref]! : null),
    resolve: (ref: string) => (ref in table && table[ref] && !pending.has(ref) ? { key: table[ref]!, mesh: mesh(3) } : null),
    pending: (ref: string) => pending.has(ref),
  } as unknown as ThumbResolver;
}

describe("küçük resim servisi", () => {
  it("ıska -> null + kuyruk; pump -> URL, onChange bir kez; isabet yeniden çizmez", () => {
    let readyAfter = 1;
    const calls: string[] = [];
    const renderer: ThumbRendererLike = {
      capture(key) {
        if (readyAfter-- > 0) return null;
        calls.push(key);
        return `data:${key}`;
      },
    };
    const svc = new ThumbnailService({ resolver: fakeResolver({ "deco.a": "deco.a", "deco.b": "deco.b", bad: null }), renderer: () => renderer, perPump: 4 });
    let changes = 0;
    svc.onChange(() => changes++);
    expect(svc.url("deco.a", 128)).toBeNull();
    expect(svc.url("deco.a", 64)).toBeNull();
    expect(svc.url("deco.b", 64)).toBeNull();
    expect(svc.url("bad", 64)).toBeNull();
    expect(svc.pendingCount).toBe(2);
    expect(svc.pump()).toBe(0);
    expect(svc.pump()).toBe(2);
    expect(changes).toBe(1);
    expect(svc.url("deco.a", 128)).toBe("data:deco.a");
    expect(svc.pump()).toBe(0);
    expect(calls).toEqual(["deco.a", "deco.b"]);
  });

  it("anahtar değişince (yaratım yeniden pişti) yeni resim; LRU sınırı uygulanır", () => {
    const table: Record<string, string | null> = { "-1": "-1#h1", "deco.x": "deco.x" };
    const svc = new ThumbnailService({ resolver: fakeResolver(table), renderer: () => ({ capture: (k) => `u:${k}` }), max: 1 });
    svc.url("-1", 64);
    svc.pump();
    expect(svc.url("-1", 64)).toBe("u:-1#h1");
    table["-1"] = "-1#h2";
    expect(svc.url("-1", 64)).toBeNull();
    svc.pump();
    expect(svc.url("-1", 64)).toBe("u:-1#h2");
    svc.url("deco.x", 64);
    svc.pump();
    expect(svc.cache.size).toBe(1);
    expect(svc.cache.has("-1#h2")).toBe(false);
  });

  it("pişmeyi bekleyen yaratım kuyrukta kalır; kalıcı hata yeniden denenmez; çizicisiz hep null", () => {
    const pending = new Set(["-2"]);
    let n = 0;
    const svc = new ThumbnailService({
      resolver: fakeResolver({ "-2": "-2#a", "deco.f": "deco.f" }, pending),
      renderer: () => ({
        capture: (k) => {
          n++;
          return k === "deco.f" ? false : `u:${k}`;
        },
      }),
    });
    svc.url("-2", 64);
    svc.url("deco.f", 64);
    svc.pump();
    expect(svc.pendingCount).toBe(1);
    pending.clear();
    svc.pump();
    expect(svc.url("-2", 64)).toBe("u:-2#a");
    expect(svc.url("deco.f", 64)).toBeNull();
    svc.pump();
    expect(n).toBe(2);

    const none = new ThumbnailService({ resolver: fakeResolver({ "deco.a": "deco.a" }), renderer: () => null });
    none.url("deco.a", 64);
    none.pump();
    expect(none.url("deco.a", 64)).toBeNull();
    expect(none.pendingCount).toBe(0);
  });
});
