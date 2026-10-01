import { footprintCells, type PlacementStatus } from "@minik/core";
import type { Spatial } from "@minik/schema";
import { describe, expect, it } from "vitest";
import { decodeCellKey, ghostMotion, patternPixels, selectionPulse, toneOf, TONE_HEX, type GhostTone } from "./ghost-style";

describe("hayalet durum dili", () => {
  it("10 durum 4 ton grubuna düşer (docs/35 §3.12)", () => {
    const map: Record<PlacementStatus, GhostTone> = {
      VALID: "valid",
      WARNING: "warn",
      OVERLAPPING: "warn",
      INTERSECTING: "block",
      OCCUPIED: "block",
      RESERVED: "block",
      BLOCKED: "block",
      OUTSIDE_ISLAND: "block",
      FLOATING: "float",
      UNSUPPORTED: "float",
    };
    for (const [s, t] of Object.entries(map)) expect(toneOf(s as PlacementStatus)).toBe(t);
    expect(TONE_HEX.block).toBe("#D9483F");
  });

  it("renk tek taşıyıcı değil: her tonun deseni (alfa) farklı", () => {
    const tones: GhostTone[] = ["valid", "warn", "block", "float"];
    const alphas = tones.map((t) => {
      const px = patternPixels(t, 32);
      const a: number[] = [];
      for (let i = 3; i < px.length; i += 4) a.push(px[i]!);
      return a.join(",");
    });
    expect(new Set(alphas).size).toBe(4);
  });

  it("her ton grubunun ayrı hareketi var; azaltılmış harekette hareket yok", () => {
    expect(ghostMotion("valid", 0.25).sy).toBeCloseTo(0.94);
    expect(ghostMotion("valid", 1).sy).toBe(1);
    expect(ghostMotion("warn", 0.45).s).not.toBe(1);
    expect(ghostMotion("block", 0.03).dx).not.toBe(0);
    expect(ghostMotion("float", 0.4).dy).toBeGreaterThan(0);
    for (const t of ["valid", "warn", "block", "float"] as const) expect(ghostMotion(t, 0.3, true)).toEqual({ dx: 0, dy: 0, sy: 1, s: 1 });
    expect(selectionPulse(0.3)).toBeGreaterThan(selectionPulse(0.9));
  });

  it("core hücre anahtarı çözümü footprintCells ile eşleşir", () => {
    const sp: Spatial = {
      footprint: { w: 2, d: 1, origin: [0, 0] },
      collision: [{ min: [0, 0, 0], size: [32, 8, 16] }],
      visualBounds: { min: [0, 0, 0], size: [32, 8, 16] },
      height: 8,
      placementRule: "ground",
      layer: 2,
      rotation: { step: 90, axes: "yaw" },
      scaleClass: "FIXED",
      overlapClass: "deco",
      cost: 1,
    };
    const cells = footprintCells(sp, { pos: [-48, 0, 32], yaw: 0, scale: [4, 4, 4] }).map(decodeCellKey);
    expect(cells).toEqual([
      [-3, 2],
      [-2, 2],
    ]);
  });
});
