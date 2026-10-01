import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { buildContent } from "./build.ts";
import { validateDefs } from "./validate.ts";

const base = (id: string) => ({ id, ver: 1, since: "1.0.0", pack: "core", tags: ["t"], nameKey: `item.${id}.name`, origin: "base" });
const spatial = {
  footprint: { w: 1, d: 1 },
  collision: [{ min: [-8, 0, -8], size: [16, 16, 16] }],
  visualBounds: { min: [-8, 0, -8], size: [16, 16, 16] },
  height: 16,
  placementRule: "ground",
  layer: 2,
  rotation: { step: 90, axes: "yaw" },
  scaleClass: "FIXED",
  overlapClass: "deco",
  cost: 1,
};

describe("içerik doğrulayıcı", () => {
  it("depodaki temel içerik temiz derlenir", () => {
    const r = buildContent(join(import.meta.dirname, "..", "..", "defs"), "1.0.0");
    expect(r.issues).toEqual([]);
    expect(r.output?.manifest.packs[0]?.count).toBeGreaterThanOrEqual(13);
  });

  it("kuralları yakalar", () => {
    const defs = [
      { file: "deco.garden.bench_01.json", data: { ...base("deco.garden.bench_01"), kind: "decoration", category: "garden", colorChannels: 1, defaultColors: [1], material: "wood", sizeClass: "small", spatial, recipe: "rcp.deco.missing_01", cpValue: 4, timer: 5 } },
      { file: "part.basic.block_01.json", data: { ...base("part.basic.block_01"), kind: "part", category: "basic", free: true, recipe: "rcp.deco.missing_01", colorChannels: 1, defaultColors: [], material: "clay", sizeClass: "small", spatial: { ...spatial, scaleClass: "FREE", interactionPoints: [{ id: "a", kind: "sit", pos: [0, 0, 0], yaw: 0, animKey: "x", for: ["player"] }] } } },
      { file: "wrong_name.json", data: { ...base("cur.soft.sikke_01"), role: "soft", module: "wallet", purchasable: true, hudVisible: "always" } },
    ];
    const rules = new Set(validateDefs(defs).issues.map((i) => i.rule));
    for (const r of ["V-T01", "V-R01", "V-P02", "V-P04", "V-P06", "V-S02", "V-E05"]) expect(rules, r).toContain(r);
  });
});
