import { describe, expect, it } from "vitest";
import { ICONS } from "./icons/index.ts";
import { runGates } from "./quality/gates.ts";

const report = runGates(ICONS);

describe("kalite kapıları", () => {
  it("tüm kapılar geçer", () => {
    expect(report.failures).toEqual([]);
    expect(report.pass).toBe(true);
  });

  it.each(report.icons.map((i) => [i.id, i] as const))("%s: Q1-Q9 hatasız", (_id, i) => {
    expect(i.errors).toEqual([]);
    expect(i.legibility.hull24).toBeGreaterThanOrEqual(0.3);
    expect(i.grammar.shapes).toBeGreaterThanOrEqual(2);
    expect(i.grammar.shapes).toBeLessThanOrEqual(7);
  });

  it("ayırt edilebilirlik matrisi eşiklerin altında", () => {
    for (const p of report.topPairs) if (!p.mirrorPair) expect(p.sim).toBeLessThanOrEqual(p.limit);
    expect(report.pairFailures).toEqual([]);
  });

  it("durum piktogramları renksiz (gri) görünümde de şekille ayrışır", () => {
    const states = ICONS.filter((r) => r.state);
    expect(states.length).toBe(10);
    expect(report.stateShape.length).toBeGreaterThan(0);
    for (const p of report.stateShape) expect(p.pass).toBe(true);
  });
});
