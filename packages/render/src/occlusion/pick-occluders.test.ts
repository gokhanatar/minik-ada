import { describe, expect, it } from "vitest";
import { pickOccluders, segmentHitsBox, type Candidate } from "./pick-occluders";

const box = (x: number, z: number, w = 2, h = 4): Candidate["box"] => ({ min: [x - w / 2, 0, z - w / 2], max: [x + w / 2, h, z + w / 2] });

describe("engel seçimi", () => {
  it("doğru parçası kutuyu keser ya da ıskalar", () => {
    expect(segmentHitsBox([0, 5, 10], [0, 1, 0], box(0, 5))).toBe(true);
    expect(segmentHitsBox([20, 5, 10], [20, 1, 0], box(0, 5))).toBe(false);
    expect(segmentHitsBox([0, 5, 10], [0, 1, 0], box(0, -5))).toBe(false);
  });

  it("aradaki nesne engeldir, arkadaki ve destek olan değil", () => {
    const subject = [0, 1, 0] as const;
    const samples = [subject, [0.4, 1, 0], [-0.4, 1, 0], [0, 1, 0.4], [0, 1, -0.4]] as const;
    const cands: Candidate[] = [
      { uid: 1, box: box(0, 6, 2, 8) },
      { uid: 2, box: box(0, -6) },
      { uid: 3, box: { min: [-2, 0, -2], max: [2, 1.5, 2] } },
      { uid: 4, box: box(30, 6, 2, 8) },
    ];
    expect(pickOccluders([0, 8, 14], samples, cands)).toEqual([1]);
  });

  it("en çok altı engel, kameraya yakından uzağa", () => {
    const samples = [[0, 1, 0]] as const;
    const cands: Candidate[] = Array.from({ length: 9 }, (_, i) => ({ uid: i, box: box(0, 3 + i * 3, 2, 30) }));
    const out = pickOccluders([0, 1, 40], samples, cands);
    expect(out).toHaveLength(6);
    expect(out[0]).toBe(8);
  });
});
