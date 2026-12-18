import { createProfile, rampValid, TerrainEdit, terrainOf } from "@minik/core";
import type { Island } from "@minik/schema";
import fc from "fast-check";
import { describe, expect, it } from "vitest";
import { buildChunkGeometry, type Buf } from "./terrain-mesh";

/**
 * Watertightness check (divergence theorem): the area-weighted normal sum of the surface open at the
 * seabed must be (0, number of unlocked cells, 0). A missing/duplicate wall, a hole or a flipped face
 * breaks the x/z component; a missing top surface breaks y.
 */

const baseIsland = (): Island => {
  const r = createProfile({ playerId: "5b1c2a9e-0f3d-4a7b-9c11-2e8f6d4a1b70", deviceId: "0a1b2c3d-4e5f-4a6b-8c7d-9e0f1a2b3c4d", createdAt: 1, seed: 1, contentVersion: "1", appBuild: 1, manifestHash: "t" });
  // L-shaped island: the inner corner and edges next to locked neighbors are tested too.
  return { ...r.islands[0]!, parcels: [...r.islands[0]!.parcels, { px: 1, pz: 0, order: 4 }] };
};

function vectorArea(island: Island): { x: number; y: number; z: number; tris: number; degenerate: number } {
  const t = terrainOf(island);
  const acc = { x: 0, y: 0, z: 0, tris: 0, degenerate: 0 };
  for (const p of island.parcels) {
    const b: Buf = buildChunkGeometry(t, p.px, p.pz);
    for (let i = 0; i < b.pos.length; i += 9) {
      const [ax, ay, az, bx, by, bz, cx, cy, cz] = b.pos.slice(i, i + 9) as [number, number, number, number, number, number, number, number, number];
      const e1 = [bx - ax, by - ay, bz - az];
      const e2 = [cx - ax, cy - ay, cz - az];
      // Front-face rule (left-handed): outward area vector = -cross / 2.
      const nx = -(e1[1]! * e2[2]! - e1[2]! * e2[1]!) / 2;
      const ny = -(e1[2]! * e2[0]! - e1[0]! * e2[2]!) / 2;
      const nz = -(e1[0]! * e2[1]! - e1[1]! * e2[0]!) / 2;
      if (Math.hypot(nx, ny, nz) < 1e-9) acc.degenerate++;
      // The stored normal must point the same way as the geometry.
      const sn = b.nrm.slice(i, i + 3);
      if (sn[0]! * nx + sn[1]! * ny + sn[2]! * nz <= 0) acc.degenerate++;
      acc.x += nx;
      acc.y += ny;
      acc.z += nz;
      acc.tris++;
    }
  }
  return acc;
}

const openCells = (island: Island) => island.parcels.length * 64;

function expectClosed(island: Island, label: string): void {
  const v = vectorArea(island);
  expect(v.degenerate, label).toBe(0);
  expect(Math.abs(v.x), label).toBeLessThan(1e-6);
  expect(Math.abs(v.z), label).toBeLessThan(1e-6);
  expect(Math.abs(v.y - openCells(island)), label).toBeLessThan(1e-6);
}

describe("arazi mesh'i", () => {
  it("düz ada: kapalı yüzey, chunk başına üçgen bütçesi içinde", () => {
    const island = baseIsland();
    expectClosed(island, "düz");
    const t = terrainOf(island);
    for (const p of island.parcels) expect(buildChunkGeometry(t, p.px, p.pz).pos.length / 9).toBeLessThanOrEqual(1500);
  });

  it("625 çeyrek komşuluk birleşimi (2x2 hücre x 5 seviye) deliksiz", () => {
    const levels = [-1, 0, 1, 2, 3];
    for (const a of levels) {
      for (const b of levels) {
        for (const c of levels) {
          for (const d of levels) {
            const island = baseIsland();
            const e = new TerrainEdit(island);
            // At a parcel corner: the chunk boundary is tested too.
            e.setLevel(-1, -1, a);
            e.setLevel(0, -1, b);
            e.setLevel(-1, 0, c);
            e.setLevel(0, 0, d);
            expectClosed({ ...island, terrain: e.commit().terrain }, `${a},${b},${c},${d}`);
          }
        }
      }
    }
  }, 300_000);

  it("özellik: rastgele seviye + geçerli rampa + boya birleşimleri deliksiz", () => {
    const cell = fc.tuple(fc.integer({ min: -9, max: 16 }), fc.integer({ min: -9, max: 8 }));
    fc.assert(
      fc.property(
        fc.array(fc.tuple(cell, fc.integer({ min: -1, max: 3 })), { maxLength: 60 }),
        fc.array(fc.tuple(cell, fc.integer({ min: 1, max: 4 })), { maxLength: 30 }),
        fc.array(fc.tuple(cell, fc.integer({ min: 0, max: 7 }), fc.integer({ min: 0, max: 4 })), { maxLength: 30 }),
        (lv, ramps, paints) => {
          const island = baseIsland();
          const e = new TerrainEdit(island);
          for (const [[x, z], h] of lv) if (e.open(x, z)) e.setLevel(x, z, h);
          for (const [[x, z], b, o] of paints) if (e.open(x, z)) e.setPaint(x, z, b | ((e.level(x, z) < 0 ? 0 : o) << 4));
          for (const [[x, z], r] of ramps) if (e.open(x, z) && rampValid(e, x, z, r)) e.setRamp(x, z, r);
          // A ramp placed later can invalidate an earlier one; filter out invalid ones (as the commands do).
          for (const [[x, z]] of ramps) if (e.open(x, z) && e.ramp(x, z) && !rampValid(e, x, z, e.ramp(x, z))) e.setRamp(x, z, 0);
          expectClosed({ ...island, terrain: e.commit().terrain }, "rastgele");
        },
      ),
      { numRuns: 150 },
    );
  }, 20_000);
});
