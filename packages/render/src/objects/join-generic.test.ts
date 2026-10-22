import { bounds, roundedBox, type Mesh } from "@minik/geo";
import { describe, expect, it } from "vitest";
import { JOIN_CORNER, JOIN_TEE } from "./autojoin";
import { clipHalfX, genericJoin } from "./join-generic";

const piece = (): Mesh => roundedBox([1, 0.5, 0.1]);

describe("genel birleşim", () => {
  it("yarım kol yalnızca +x tarafında kalır", () => {
    const b = bounds(clipHalfX(piece(), true));
    expect(b.min[0]).toBeGreaterThanOrEqual(-1e-6);
    expect(b.max[0]).toBeCloseTo(0.5, 5);
  });

  it("köşe +x ve +z kollu, T üç kollu", () => {
    const c = bounds(genericJoin(piece(), JOIN_CORNER));
    expect(c.min[0]).toBeGreaterThanOrEqual(-0.06);
    expect(c.max[0]).toBeCloseTo(0.5, 4);
    expect(c.max[2]).toBeCloseTo(0.5, 4);
    expect(c.min[2]).toBeGreaterThanOrEqual(-0.06);
    const t = bounds(genericJoin(piece(), JOIN_TEE));
    expect(t.min[0]).toBeCloseTo(-0.5, 4);
    expect(t.max[2]).toBeCloseTo(0.5, 4);
    expect(t.min[2]).toBeGreaterThanOrEqual(-0.06);
  });
});
