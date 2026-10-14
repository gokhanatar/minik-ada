import { terrainOf } from "@minik/core";
import { describe, expect, it } from "vitest";
import { loadRepoContent, newGameStore } from "../../../../../packages/testkit/src/content-fixture";
import { brushCells, clampSize, dominantSkip, lineCells, rayGround, Stroke, strokeCommand, toolNeed } from "./brush";

describe("arazi fırçası (docs/17 §3.6)", () => {
  it("fırça boyutları: 1, 3x3, köşesiz 5x5", () => {
    expect(brushCells(0, 0, 1)).toEqual([[0, 0]]);
    expect(brushCells(2, 2, 3)).toHaveLength(9);
    const five = brushCells(0, 0, 5);
    expect(five).toHaveLength(21);
    expect(five.some(([x, z]) => x === 2 && z === 2)).toBe(false);
  });

  it("hızlı sürüklemede ara hücreler doldurulur; darbe 256 hücrede durur", () => {
    expect(lineCells(0, 0, 4, 0)).toHaveLength(5);
    const s = new Stroke();
    for (let x = 0; x < 40; x++) s.add(brushCells(x * 5, 0, 5));
    expect(s.size).toBe(256);
    expect(s.full).toBe(true);
  });

  it("araç kapıları ve boyut sınırları", () => {
    expect(toolNeed("paint")).toBe(9);
    expect(toolNeed("raise")).toBe(14);
    expect(toolNeed("water")).toBe(16);
    expect(clampSize("water", 5)).toBe(3);
    expect(clampSize("flatten", 1)).toBe(3);
  });

  it("baskın atlama nedeni", () => {
    expect(dominantSkip([{ code: "A", cells: [[0, 0]] }, { code: "B", cells: [[0, 0], [1, 1]] }])).toBe("B");
    expect(dominantSkip(undefined)).toBeNull();
  });

  it("ışın araziye iner (düz zeminde y=0 düzlemi)", () => {
    const g = rayGround({ x: 0, y: 10, z: 0 }, { x: 0, y: -1, z: 0 }, () => 0)!;
    expect(g.x).toBeCloseTo(0);
    const h = rayGround({ x: -10, y: 10, z: 0 }, { x: Math.SQRT1_2, y: -Math.SQRT1_2, z: 0 }, (x) => (x > -1 ? 1 : 0))!;
    expect(h.x).toBeGreaterThan(-1.2);
    expect(h.x).toBeLessThan(0.2);
  });

  it("darbe komutları depoda uygulanır ve tek adımda geri alınır (debug menüsü olmadan)", () => {
    const content = loadRepoContent();
    const store = newGameStore(content);
    const cells = brushCells(-4, -4, 3);
    const before = store.getRoot().islands[0]!.terrain;
    for (const tool of ["paint", "path", "raise"] as const) {
      const cmd = strokeCommand(tool, cells, { paint: 2, firstLevel: 0 })!;
      const r = store.dispatch(cmd, "system");
      expect(r.ok, `${tool}: ${r.ok ? "" : r.code}`).toBe(true);
    }
    expect(terrainOf(store.getRoot().islands[0]!).level(-4, -4)).toBe(1);
    for (let i = 0; i < 3; i++) expect(store.dispatch({ type: "history.undo", payload: { stack: "island" } }).ok).toBe(true);
    const t = terrainOf(store.getRoot().islands[0]!);
    expect(t.level(-4, -4)).toBe(0);
    expect(JSON.stringify(store.getRoot().islands[0]!.terrain)).toBe(JSON.stringify(before));
  });

  it("oyuncu kökenli darbe AS kapısına takılır", () => {
    const store = newGameStore(loadRepoContent());
    const r = store.dispatch(strokeCommand("raise", [[-4, -4]], { paint: 0, firstLevel: 0 })!, "player");
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.code).toBe("TERRAIN_LOCKED");
  });
});
