import { describe, expect, it } from "vitest";
import { actionGlyph, covered, craftCmd, firstMissing, pips, skinCmd, splitAction, upgradeBlocked, upgradeCmd, type UpgradeView } from "./model";

const up = (over: Partial<UpgradeView> = {}): UpgradeView => ({ to: 2, ready: true, cost: [], gates: [], newActions: [], capacity: [], needsSpec: false, specs: [], ...over });

describe("bina paneli modeli", () => {
  it("nokta: eksik azaltılmaz, tam dolu hepsi dolu, üst sınır 8", () => {
    expect(pips(0, 5)).toEqual({ total: 5, filled: 0 });
    expect(pips(5, 5)).toEqual({ total: 5, filled: 5 });
    expect(pips(1, 100)).toEqual({ total: 8, filled: 1 });
    expect(pips(99, 100)).toEqual({ total: 8, filled: 7 });
    expect(pips(3, 0).filled).toBe(pips(3, 0).total);
  });

  it("yükseltme engeli: şart, maliyet, uzmanlık sırasıyla", () => {
    expect(upgradeBlocked(up(), null)).toBeNull();
    expect(upgradeBlocked(up({ gates: [{ kind: "other" }] }), null)).toBe("gates");
    expect(upgradeBlocked(up({ cost: [{ id: "a", kind: "material", need: 2, have: 1 }] }), null)).toBe("cost");
    expect(upgradeBlocked(up({ needsSpec: true }), null)).toBe("spec");
    expect(upgradeBlocked(up({ needsSpec: true }), "x")).toBeNull();
  });

  it("ilk eksik satır ve karşılanma", () => {
    const a = { id: "a", kind: "material" as const, need: 1, have: 1 };
    const b = { id: "b", kind: "coin" as const, need: 5, have: 2 };
    expect(covered(a)).toBe(true);
    expect(firstMissing([a, b])).toBe(b);
    expect(firstMissing([a])).toBeNull();
  });

  it("komut kalıpları ve eylem ayrıştırma", () => {
    expect(upgradeCmd("bld.x", 3, "smith")).toEqual({ type: "building.upgrade", payload: { id: "bld.x", expectedLevel: 3, spec: "smith" } });
    expect(upgradeCmd("bld.x", 1)).toEqual({ type: "building.upgrade", payload: { id: "bld.x", expectedLevel: 1 } });
    expect(craftCmd("r", 5).payload).toEqual({ recipe: "r", qty: 5 });
    expect(skinCmd("b", null).payload).toEqual({ id: "b", skin: null });
    expect(splitAction("carpenter.carve_parts")).toEqual({ spec: "carpenter", action: "carve_parts" });
    expect(splitAction("craft")).toEqual({ spec: null, action: "craft" });
    expect(actionGlyph("craft")).toBe("craft");
    expect(actionGlyph("fishing")).toBe("sparkle");
  });
});
