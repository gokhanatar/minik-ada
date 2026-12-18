import fc from "fast-check";
import { describe, expect, it } from "vitest";
import { findPath, lineOfSight } from "./astar";
import { PathCache } from "./cache";
import { cellIx, COST, createGrid, diagCost, DIRS, setCost, type NavGrid } from "./grid";
import { componentOf, reachable, stillConnected } from "./reach";

/** 1.0 grid (48 x 48, cells -24..23); map rows: "." grass, "#" blocked, "p" small plant. */
function gridFrom(rows: string[], x0 = -24, z0 = -24): NavGrid {
  const g = createGrid();
  for (let i = 0; i < g.cost.length; i++) setCost(g, i, COST.GRASS);
  rows.forEach((row, z) => {
    for (let x = 0; x < row.length; x++) {
      const ch = row[x];
      const ix = cellIx(g, x0 + x, z0 + z);
      if (ch === "#") setCost(g, ix, COST.BLOCKED);
      if (ch === "p") setCost(g, ix, COST.PLANT);
    }
  });
  return g;
}

const C = (x: number, z: number) => [x - 24, z - 24] as const;

/** Reference: Dijkstra (same neighborhood and cost rule). */
function dijkstra(g: NavGrid, from: number, to: number): number {
  const dist = new Map<number, number>([[from, 0]]);
  const done = new Set<number>();
  for (;;) {
    let cur = -1;
    let best = Infinity;
    for (const [k, d] of dist) if (!done.has(k) && d < best) [cur, best] = [k, d];
    if (cur < 0) return -1;
    if (cur === to) return best;
    done.add(cur);
    const cx = cur % g.w;
    const cz = Math.floor(cur / g.w);
    DIRS.forEach(([dx, dz], d) => {
      const nx = cx + dx;
      const nz = cz + dz;
      if (nx < 0 || nz < 0 || nx >= g.w || nz >= g.h) return;
      const n = nz * g.w + nx;
      const c = g.cost[n]!;
      if (c === 0) return;
      if (d >= 4 && (g.cost[cz * g.w + nx] === 0 || g.cost[nz * g.w + cx] === 0)) return;
      const nd = best + (d >= 4 ? diagCost(c) : c);
      if (nd < (dist.get(n) ?? Infinity)) dist.set(n, nd);
    });
  }
}

describe("A* yol bulma", () => {
  it("açık alanda düz ve çapraz adım maliyeti tamsayıdır", () => {
    const g = gridFrom([]);
    const p = findPath(g, C(0, 0), C(5, 0))!;
    expect(p.cost).toBe(5 * 16);
    expect(p.lengthU).toBe(5 * 16);
    expect(p.cells[0]).toEqual([...C(0, 0)]);
    expect(p.cells[p.cells.length - 1]).toEqual([...C(5, 0)]);
    const d = findPath(g, C(0, 0), C(3, 3))!;
    expect(d.cost).toBe(3 * 23);
    expect(d.lengthU).toBe(3 * 23);
    expect(d.waypoints).toEqual([[...C(0, 0)], [...C(3, 3)]]);
  });

  it("engelin çevresinden dolaşır; köşe kesme yok", () => {
    // (1,0) and (0,1) blocked: the (0,0) -> (1,1) diagonal cannot cut the corner.
    const g = gridFrom([".#..", "#...", "...."]);
    const p = findPath(g, C(0, 0), C(1, 1));
    expect(p).toBeNull();
    const g2 = gridFrom([".#..", "....", "...."]);
    const p2 = findPath(g2, C(0, 0), C(2, 0))!;
    for (let i = 1; i < p2.cells.length; i++) {
      const [ax, az] = p2.cells[i - 1]!;
      const [bx, bz] = p2.cells[i]!;
      if (ax !== bx && az !== bz) {
        expect(cellIx(g2, bx, az)).toBeGreaterThanOrEqual(0);
        expect(g2.cost[cellIx(g2, bx, az)]).toBeGreaterThan(0);
        expect(g2.cost[cellIx(g2, ax, bz)]).toBeGreaterThan(0);
      }
    }
    expect(p2.ix.some((i) => g2.cost[i] === 0)).toBe(false);
  });

  it("duvardaki tek açıklıktan geçer; en kısa yol başvuruyla aynı maliyette", () => {
    const wall = ["....#....", "....#....", ".........", "....#....", "....#...."];
    const g = gridFrom(wall);
    const p = findPath(g, C(0, 0), C(8, 4))!;
    expect(p.cells.some(([x, z]) => x === C(4, 2)[0] && z === C(4, 2)[1])).toBe(true);
    expect(p.cost).toBe(dijkstra(g, cellIx(g, ...C(0, 0)), cellIx(g, ...C(8, 4))));
  });

  it("küçük bitki (maliyet 24) yolu pahalandırır, kısa çimen yolu tercih edilir", () => {
    const g = gridFrom(["ppppp", ".....", "....."]);
    const p = findPath(g, C(0, 0), C(4, 0))!;
    expect(p.cost).toBeLessThan(4 * 24);
    expect(p.cost).toBe(dijkstra(g, cellIx(g, ...C(0, 0)), cellIx(g, ...C(4, 0))));
  });

  it("ulaşılamaz hedef null; kapalı hedef null; erişilebilirlik sorgusu tutarlı", () => {
    const ring = ["#####", "#...#", "#...#", "#####"];
    const g = gridFrom(ring);
    expect(findPath(g, C(2, 1), C(10, 10))).toBeNull();
    expect(reachable(g, C(2, 1), C(10, 10))).toBe(false);
    expect(reachable(g, C(1, 1), C(3, 2))).toBe(true);
    expect(findPath(g, C(10, 10), C(0, 0))).toBeNull();
    expect(componentOf(g, C(0, 0))).toBe(-1);
    // An NPC left in a cell that became blocked can get out (the start may be blocked).
    setCost(g, cellIx(g, ...C(10, 10)), COST.BLOCKED);
    expect(findPath(g, C(10, 10), C(12, 10))).not.toBeNull();
  });

  it("varsayımsal kapatma: tek geçidi kapatmak bağlantıyı koparır", () => {
    const g = gridFrom(["..#..", "..#..", ".....", "..#..", "..#.."]);
    for (let z = 5; z < 48; z++) setCost(g, cellIx(g, ...C(2, z)), COST.BLOCKED);
    const gate = new Set([cellIx(g, ...C(2, 2))]);
    expect(stillConnected(g, new Set(), [[C(0, 0), C(4, 4)]])).toBe(true);
    expect(stillConnected(g, gate, [[C(0, 0), C(4, 4)]])).toBe(false);
  });

  it("görüş hattı: duvar arkası görünmez, düzleştirilmiş ara noktalar görüş hattıyla bağlı", () => {
    const g = gridFrom(["..........", "....#.....", "....#.....", "....#.....", ".........."]);
    expect(lineOfSight(g, C(0, 2), C(8, 2))).toBe(false);
    expect(lineOfSight(g, C(0, 0), C(9, 0))).toBe(true);
    const p = findPath(g, C(0, 2), C(8, 2))!;
    expect(p.waypoints.length).toBeGreaterThanOrEqual(3);
    for (let i = 1; i < p.waypoints.length; i++) expect(lineOfSight(g, p.waypoints[i - 1]!, p.waypoints[i]!)).toBe(true);
  });

  it("özellik: rastgele haritalarda maliyet Dijkstra ile aynı, yol hep yürünebilir hücrelerden", () => {
    fc.assert(
      fc.property(fc.array(fc.array(fc.constantFrom(".", ".", ".", "#", "p"), { minLength: 10, maxLength: 10 }), { minLength: 10, maxLength: 10 }), fc.nat(99), fc.nat(99), (rows, a, b) => {
        const g = gridFrom(rows.map((r) => r.join("")));
        const from = C(a % 10, Math.floor(a / 10));
        const to = C(b % 10, Math.floor(b / 10));
        setCost(g, cellIx(g, ...from), COST.GRASS);
        const p = findPath(g, from, to);
        const ref = g.cost[cellIx(g, ...to)] === 0 ? -1 : dijkstra(g, cellIx(g, ...from), cellIx(g, ...to));
        if (ref < 0) return p === null;
        return p !== null && p.cost === ref && p.ix.every((i) => g.cost[i]! > 0);
      }),
      { numRuns: 150 },
    );
  });

  it("belirleyici: aynı girdi aynı yolu verir", () => {
    const g = gridFrom(["....#....", ".........", "....#...."]);
    expect(findPath(g, C(0, 0), C(8, 2))).toEqual(findPath(g, C(0, 0), C(8, 2)));
  });
});

describe("yol önbelleği", () => {
  it("tekrar sorgu isabet; yolun geçtiği parsel değişince geçersiz; ilgisiz parsel geçersiz kılmaz", () => {
    const g = gridFrom([]);
    const cache = new PathCache(g);
    const a = cache.find(C(0, 0), C(6, 0));
    expect(cache.find(C(0, 0), C(6, 0))).toBe(a);
    expect(cache.hits).toBe(1);
    setCost(g, cellIx(g, ...C(30, 30)), COST.BLOCKED); // another parcel
    expect(cache.find(C(0, 0), C(6, 0))).toBe(a);
    expect(cache.hits).toBe(2);
    setCost(g, cellIx(g, ...C(3, 0)), COST.BLOCKED); // on the path
    const b = cache.find(C(0, 0), C(6, 0))!;
    expect(b).not.toBe(a);
    expect(b.ix.includes(cellIx(g, ...C(3, 0)))).toBe(false);
  });

  it("ulaşılamaz sonuç herhangi bir değişimle yeniden denenir; LRU sınırı korunur", () => {
    const g = gridFrom(["..#..", "..#..", "..#..", "..#..", "..#..", "..#..", "..#..", "..#..", "..#..", "..#.."]);
    for (let z = 10; z < 48; z++) setCost(g, cellIx(g, ...C(2, z)), COST.BLOCKED);
    const cache = new PathCache(g, 4);
    expect(cache.find(C(0, 0), C(4, 0))).toBeNull();
    setCost(g, cellIx(g, ...C(2, 40)), COST.GRASS);
    expect(cache.find(C(0, 0), C(4, 0))).not.toBeNull();
    for (let i = 0; i < 10; i++) cache.find(C(0, i), C(1, i));
    expect(cache.size).toBeLessThanOrEqual(4);
  });
});

describe("performans", () => {
  it("48 x 48 ızgarada 1.000 sorgu", () => {
    const g = createGrid();
    let s = 12345;
    const rnd = (n: number) => {
      s = (Math.imul(s, 1103515245) + 12345) >>> 0;
      return s % n;
    };
    for (let i = 0; i < g.cost.length; i++) setCost(g, i, rnd(100) < 22 ? COST.BLOCKED : rnd(10) === 0 ? COST.PLANT : COST.GRASS);
    const pairs: Array<[[number, number], [number, number]]> = [];
    for (let i = 0; i < 1000; i++) pairs.push([[rnd(48) - 24, rnd(48) - 24], [rnd(48) - 24, rnd(48) - 24]]);
    let found = 0;
    const t0 = Date.now();
    for (const [a, b] of pairs) if (findPath(g, a, b)) found++;
    const ms = Date.now() - t0;
    expect(found).toBeGreaterThan(300);
    // Budget on a minimum-spec device is <= 0.5 ms per request (docs/20 §3.9); generous margin for the CI machine.
    expect(ms).toBeLessThan(3000);
  });
});
