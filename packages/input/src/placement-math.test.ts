import { describe, expect, it } from "vitest";
import { angleDelta, directionYaw, LineBuilder, snapDirection, snapToGrid, snapYaw, wrapDeg, yawTicks } from "./placement-math";

const S = 16;
/** Core `rotY` formula (docs/15 §3.2.1; same as render coords.ts): x' = x cos + z sin, z' = z cos - x sin. */
const rotY = (x: number, z: number, deg: number): [number, number] => {
  const r = (deg * Math.PI) / 180;
  return [x * Math.cos(r) + z * Math.sin(r), z * Math.cos(r) - x * Math.sin(r)];
};
const at = (pieces: ReadonlyArray<{ x: number; z: number }>) => pieces.map((p) => [p.x, p.z]);

describe("dizi kipi: çizgi örnekleme ve eksen kilidi (docs/16 §3.5)", () => {
  it("başlangıçta tek parça; adım altında parça eklenmez, her ayak izi adımında bir parça", () => {
    const b = new LineBuilder({ x: 8, z: 8 }, { spacing: S, diagonal: false, max: 64 });
    expect(at(b.pieces())).toEqual([[8, 8]]);
    expect(at(b.update({ x: 13, z: 9 }))).toEqual([[8, 8]]);
    expect(at(b.update({ x: 8 + 3 * S + 2, z: 10 }))).toEqual([[8, 8], [24, 8], [40, 8], [56, 8]]);
  });

  it("90 derece yumuşak kilit: eksenden küçük sapma yok sayılır, yön yaw'ı eksene bakar", () => {
    const b = new LineBuilder({ x: 8, z: 8 }, { spacing: S, diagonal: false, max: 64 });
    const out = b.update({ x: 8 + 4 * S, z: 8 + 9 });
    expect(out.every((p) => p.z === 8)).toBe(true);
    expect(out).toHaveLength(5);
    expect(new Set(out.map((p) => p.yaw))).toEqual(new Set([0]));
    const n = new LineBuilder({ x: 8, z: 8 }, { spacing: S, diagonal: false, max: 64 }).update({ x: 10, z: 8 + 2 * S });
    expect(at(n)).toEqual([[8, 8], [8, 24], [8, 40]]);
    expect(n[1]!.yaw).toBe(270); // north
  });

  it("45 derece kilidi yalnızca çapraza izinli tanımda; çapraz adım her eksende bir aralık", () => {
    const d = new LineBuilder({ x: 8, z: 8 }, { spacing: S, diagonal: true, max: 64 }).update({ x: 8 + 2 * S + 3, z: 8 + 2 * S - 2 });
    expect(at(d)).toEqual([[8, 8], [24, 24], [40, 40]]);
    expect(d[1]!.yaw).toBe(315);
    const f = new LineBuilder({ x: 8, z: 8 }, { spacing: S, diagonal: false, max: 64 }).update({ x: 8 + 2 * S + 3, z: 8 + S });
    expect(f.every((p) => p.yaw === null || p.yaw % 90 === 0)).toBe(true);
  });

  it("köşe: parmak yön değiştirince son parçadan L şeklinde devam eder; geri dönünce bacak geri alınır", () => {
    const b = new LineBuilder({ x: 8, z: 8 }, { spacing: S, diagonal: false, max: 64 });
    b.update({ x: 8 + 3 * S, z: 8 });
    const l = b.update({ x: 8 + 3 * S + 1, z: 8 + 2 * S });
    expect(at(l)).toEqual([[8, 8], [24, 8], [40, 8], [56, 8], [56, 24], [56, 40]]);
    expect(b.legCount).toBe(2);
    expect(l[5]!.yaw).toBe(270);
    // Back to the corner: the second leg is removed.
    const back = b.update({ x: 8 + 3 * S, z: 8 + 2 });
    expect(at(back)).toEqual([[8, 8], [24, 8], [40, 8], [56, 8]]);
    expect(b.legCount).toBe(1);
    // Rewind: coming back along the same axis removes pieces (no eraser needed).
    expect(at(b.update({ x: 8 + S, z: 8 }))).toEqual([[8, 8], [24, 8]]);
  });

  it("kapalı kare aynı noktaya ikinci parça koymaz; üst sınır batchMax'ı aşmaz", () => {
    const b = new LineBuilder({ x: 8, z: 8 }, { spacing: S, diagonal: false, max: 64 });
    b.update({ x: 8 + 2 * S, z: 8 });
    b.update({ x: 8 + 2 * S, z: 8 + 2 * S });
    b.update({ x: 8, z: 8 + 2 * S });
    const sq = b.update({ x: 8, z: 8 });
    const keys = sq.map((p) => `${p.x},${p.z}`);
    expect(new Set(keys).size).toBe(keys.length);
    expect(sq).toHaveLength(8);
    const long = new LineBuilder({ x: 8, z: 8 }, { spacing: S, diagonal: false, max: 64 }).update({ x: 8 + 500 * S, z: 8 });
    expect(long).toHaveLength(64);
  });

  it("uzun aralık (aralıklı lamba) ve ızgaraya yaslama", () => {
    const b = new LineBuilder({ x: 8, z: 8 }, { spacing: 64, diagonal: true, max: 64 });
    expect(at(b.update({ x: 8 + 150, z: 8 }))).toEqual([[8, 8], [72, 8], [136, 8]]);
    expect(snapToGrid(37, 1)).toBe(40);
    expect(snapToGrid(-3, 1)).toBe(-8);
    expect(snapToGrid(37, 2)).toBe(32);
  });

  it("yön yaw'ı core rotY ile tutarlı: yerel +x yönü bacak yönüne döner", () => {
    for (const [dx, dz] of [[1, 0], [0, 1], [-1, 0], [0, -1], [1, 1], [-1, 1], [-1, -1], [1, -1]] as const) {
      const yaw = directionYaw(dx, dz);
      const [x, z] = rotY(16384, 0, yaw);
      const len = Math.hypot(dx, dz);
      expect(Math.round((x / 16384) * len) + 0, `${dx},${dz}`).toBe(dx);
      expect(Math.round((z / 16384) * len) + 0, `${dx},${dz}`).toBe(dz);
    }
    expect(snapDirection(10, 3, false)).toEqual([1, 0]);
    expect(snapDirection(10, 9, true)).toEqual([1, 1]);
  });
});

describe("döndürme snap matematiği (plan §4.5)", () => {
  it("adım 90 / 45 / 15: en yakın kata oturur; sonuç her zaman adımın katı ve 0..359", () => {
    expect(snapYaw(44, 90)).toBe(0);
    expect(snapYaw(46, 90)).toBe(90);
    expect(snapYaw(-30, 90)).toBe(0);
    expect(snapYaw(-50, 90)).toBe(270);
    expect(snapYaw(359, 90)).toBe(0);
    expect(snapYaw(22, 45)).toBe(0);
    expect(snapYaw(23, 45)).toBe(45);
    expect(snapYaw(37, 15)).toBe(30);
    expect(snapYaw(725, 15)).toBe(0);
    for (let raw = -720; raw <= 720; raw += 7) {
      for (const step of [90, 45, 15, 1]) {
        const y = snapYaw(raw, step);
        expect(y % step).toBe(0);
        expect(y).toBeGreaterThanOrEqual(0);
        expect(y).toBeLessThan(360);
      }
    }
  });

  it("adım 1: 15'in katlarına 4 derece içinde yumuşak yapışır, dışında serbest", () => {
    expect(snapYaw(28, 1)).toBe(30);
    expect(snapYaw(34, 1)).toBe(30);
    expect(snapYaw(35, 1)).toBe(35);
    expect(snapYaw(-2, 1)).toBe(0);
    expect(snapYaw(23.4, 1)).toBe(23);
  });

  it("titreşim tıkları: geçilen her 15 derece sınırında bir tık, yön fark etmez", () => {
    expect(yawTicks(0, 14)).toBe(0);
    expect(yawTicks(14, 16)).toBe(1);
    expect(yawTicks(0, 90)).toBe(6);
    expect(yawTicks(10, -10)).toBe(1);
    expect(angleDelta(350, 10)).toBe(20);
    expect(angleDelta(10, 350)).toBe(-20);
    expect(wrapDeg(-90)).toBe(270);
  });
});
