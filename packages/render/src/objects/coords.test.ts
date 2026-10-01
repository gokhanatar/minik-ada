import { footprintCells, rotY } from "@minik/core";
import { CELL_U, PARCEL_CELLS, type Spatial } from "@minik/schema";
import { describe, expect, it } from "vitest";
import { applyXform, chunkCenter, chunkCoords, chunkKey, chunkOfU, CHUNK_M, M_PER_U, xformOf } from "./coords";

const cube: Spatial = {
  footprint: { w: 1, d: 1, origin: [0, 0] },
  collision: [{ min: [0, 0, 0], size: [16, 16, 16] }],
  visualBounds: { min: [0, 0, 0], size: [16, 16, 16] },
  height: 16,
  placementRule: "ground",
  layer: 2,
  rotation: { step: 15, axes: "yaw" },
  scaleClass: "FIXED",
  overlapClass: "deco",
  cost: 1,
};

const coreParcel = (u: number) => Math.floor(Math.floor(u / CELL_U) / PARCEL_CELLS);

describe("chunk ataması", () => {
  it("anahtar gidiş-dönüş, negatif parseller dahil", () => {
    for (const [px, pz] of [[0, 0], [-1, -1], [-6, 5], [5, -6], [11, -12]] as const) {
      expect(chunkCoords(chunkKey(px, pz))).toEqual([px, pz]);
    }
  });

  it("core'un hücre -> parsel kuralıyla birebir (sınırlarda dahil)", () => {
    for (const u of [-385, -384, -129, -128, -127, -1, 0, 1, 127, 128, 129, 383]) {
      for (const w of [-200, -1, 0, 64, 300]) {
        expect(chunkCoords(chunkOfU(u, w))).toEqual([coreParcel(u), coreParcel(w)]);
      }
    }
  });

  it("pivotun hücresi chunk'ın parselinde; ada görünümünün parsel kapsamı [px*8, px*8+8) m", () => {
    for (const [x, z] of [[24, -40], [-8, -8], [130, 2], [-129, 255]] as const) {
      const key = footprintCells(cube, { pos: [x, 0, z], yaw: 0, scale: [4, 4, 4] })[0]!;
      const cx = Math.floor(key / 65536) - 32768;
      const cz = (key % 65536) - 32768;
      const [px, pz] = chunkCoords(chunkOfU(x, z));
      expect([Math.floor(cx / PARCEL_CELLS), Math.floor(cz / PARCEL_CELLS)]).toEqual([px, pz]);
      const xm = x * M_PER_U;
      const zm = z * M_PER_U;
      expect(xm >= px * CHUNK_M && xm < (px + 1) * CHUNK_M).toBe(true);
      expect(zm >= pz * CHUNK_M && zm < (pz + 1) * CHUNK_M).toBe(true);
    }
    expect(chunkCenter(chunkKey(-1, 0))).toEqual([-4, 4]);
  });
});

describe("dönüşüm (U -> m, yaw)", () => {
  it("yaw 90: kuzey (+Z) doğuya (+X) döner (yukarıdan saat yönü)", () => {
    const xf = xformOf({ pos: [16, 0, 0], yaw: 90, scale: [4, 4, 4] });
    const [x, y, z] = applyXform(xf, 0, 0, 1);
    expect(x).toBeCloseTo(2);
    expect(y).toBeCloseTo(0);
    expect(z).toBeCloseTo(0);
  });

  it("core rotY (Q14) ile 1 U içinde aynı; ölçek önce uygulanır", () => {
    for (let yaw = 0; yaw < 360; yaw += 15) {
      for (const [lx, lz] of [[16, 0], [0, 16], [-24, 40], [7, -3]] as const) {
        const xf = xformOf({ pos: [32, 8, -48], yaw, scale: [8, 4, 2] });
        const [x, , z] = applyXform(xf, lx * M_PER_U, 0, lz * M_PER_U);
        const [rx, rz] = rotY(Math.floor((lx * 8) / 4), Math.floor((lz * 2) / 4), yaw);
        expect(Math.abs(x / M_PER_U - (rx + 32))).toBeLessThanOrEqual(1);
        expect(Math.abs(z / M_PER_U - (rz - 48))).toBeLessThanOrEqual(1);
      }
    }
  });
});
