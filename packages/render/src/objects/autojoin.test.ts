import { describe, expect, it } from "vitest";
import { JOIN_E, JOIN_N, JOIN_S, JOIN_W, JoinGrid, joinOffset, joinShape, rotateMask } from "./autojoin";

const E = JOIN_E;
const N = JOIN_N;
const W = JOIN_W;
const S = JOIN_S;

/** Rotate canonical arms by yaw (render/core formula: local +x -> (cos, -sin), local +z -> (sin, cos)). */
function armsAt(canon: number, yaw: number): number {
  const r = (yaw * Math.PI) / 180;
  let m = 0;
  const dirs: Array<[number, number, number]> = [
    [E, 1, 0],
    [N, 0, 1],
    [W, -1, 0],
    [S, 0, -1],
  ];
  for (const [bit, x, z] of dirs) {
    if (!(canon & bit)) continue;
    const wx = Math.round(x * Math.cos(r) + z * Math.sin(r));
    const wz = Math.round(z * Math.cos(r) - x * Math.sin(r));
    m |= wx === 1 ? E : wx === -1 ? W : wz === 1 ? N : S;
  }
  return m;
}

const CANON = [0, E, E | W, E | N, E | W | N, E | N | W | S];

describe("otomatik köşe birleşimi: komşuluk maskesi tablosu (docs/16 §3.6)", () => {
  it("16 maske 6 şekle iner; tablo", () => {
    const table: Record<number, [number, number | null]> = {
      0: [0, null],
      [E]: [1, 0],
      [S]: [1, 90],
      [W]: [1, 180],
      [N]: [1, 270],
      [E | W]: [2, 0],
      [N | S]: [2, 90],
      [E | N]: [3, 0],
      [E | S]: [3, 90],
      [S | W]: [3, 180],
      [W | N]: [3, 270],
      [E | W | N]: [4, 0],
      [E | S | N]: [4, 90],
      [E | W | S]: [4, 180],
      [W | N | S]: [4, 270],
      [E | N | W | S]: [5, 0],
    };
    for (let m = 0; m < 16; m++) {
      const j = joinShape(m);
      expect([j.shape, j.yaw], `maske ${m}`).toEqual(table[m]);
    }
  });

  it("şekil + yaw ile döndürülen kanonik kollar tam olarak maskeyi verir (geometri ile tutarlı)", () => {
    for (let m = 1; m < 16; m++) {
      const j = joinShape(m);
      expect(armsAt(CANON[j.shape]!, j.yaw!), `maske ${m}`).toBe(m);
      expect(rotateMask(CANON[j.shape]!, j.yaw!)).toBe(m);
    }
  });

  it("ızgara: aynı aile + aynı yükseklik birleşir; farklı aile, yükseklik veya hücre dışı konum birleşmez", () => {
    const fence = (cx: number, cz: number, y = 0, family = "fence", yaw = 0) => ({ family, x: cx * 16 + 8, y, z: cz * 16 + 8, yaw });
    const g = new JoinGrid([fence(0, 0), fence(1, 0), fence(0, 1), fence(-1, 0, 8), fence(0, -1, 0, "wall")]);
    expect(g.mask(fence(0, 0))).toBe(E | N);
    expect(g.resolve(fence(0, 0))).toEqual({ shape: 3, yaw: 0 });
    expect(g.resolve(fence(1, 0, 0, "fence", 90))).toEqual({ shape: 1, yaw: 180 });
    // A single piece keeps the yaw from its record.
    expect(g.resolve(fence(5, 5, 0, "fence", 90))).toEqual({ shape: 0, yaw: 90 });
    // A freely positioned (not at a cell center) or tilted piece does not join.
    expect(g.mask({ family: "fence", x: 4, y: 0, z: 8, yaw: 0 })).toBe(0);
    expect(g.mask({ family: "fence", x: 8, y: 0, z: 8, yaw: 45 })).toBe(0);
  });

  it("pivot düzeltmesi: kollu şekilde kol ucu yarım parça boyuna oturur, simetrik eksende kayma yok", () => {
    // Corner (+x, +z arms): normalized box [-0.29, 0.29]; the arm tip must reach 0.5.
    expect(joinOffset(3, { min: [-0.29, 0, -0.29], max: [0.29, 1, 0.29] }, 0.5)).toEqual([0.5 - 0.29, 0.5 - 0.29]);
    // T (+x, -x, +z): x is symmetric, only z shifts.
    const [dx, dz] = joinOffset(4, { min: [-0.5, 0, -0.29], max: [0.5, 1, 0.29] }, 0.5);
    expect(dx).toBe(0);
    expect(dz).toBeCloseTo(0.21, 9);
    expect(joinOffset(0, { min: [-1, 0, -1], max: [2, 1, 2] }, 0.5)).toEqual([0, 0]);
    expect(joinOffset(5, { min: [-0.5, 0, -0.5], max: [0.5, 1, 0.5] }, 0.5)).toEqual([0, 0]);
  });
});
