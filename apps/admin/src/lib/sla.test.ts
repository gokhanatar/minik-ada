import { describe, expect, it } from "vitest";
import { capacityTripped, formatRemaining, slaInfo, thresholdView } from "./sla";
import type { QueueItem } from "./types";

const H = 3_600_000;

describe("slaInfo", () => {
  it("P0 24 saatte ihlal olur", () => {
    expect(slaInfo("P0", 0, 1 * H).state).toBe("ok");
    expect(slaInfo("P0", 0, 23 * H).state).toBe("warn");
    expect(slaInfo("P0", 0, 25 * H).state).toBe("breach");
  });
  it("P2 72 saat", () => {
    expect(slaInfo("P2", 0, 50 * H).state).toBe("ok");
    expect(slaInfo("P2", 0, 73 * H).state).toBe("breach");
  });
});

describe("formatRemaining", () => {
  it("gecikmeyi ayırt eder", () => {
    expect(formatRemaining(2 * H + 5 * 60_000)).toBe("2 sa 5 dk kaldı");
    expect(formatRemaining(-30 * 60_000)).toBe("30 dk gecikti");
  });
});

describe("thresholdView", () => {
  it("herkese açıkta 3 ağırlık gerekir", () => {
    expect(thresholdView("public", [1, 1], false).wouldAutoHide).toBe(false);
    expect(thresholdView("public", [1, 1, 1], false).wouldAutoHide).toBe(true);
    expect(thresholdView("friends", [0.25], false).wouldAutoHide).toBe(false);
  });
  it("ağır kategori tek şikâyette gizler", () => {
    expect(thresholdView("public", [1], true).wouldAutoHide).toBe(true);
  });
});

describe("capacityTripped", () => {
  const item = (priority: QueueItem["priority"], enqueuedAt: number): QueueItem => ({
    id: "a",
    targetType: "plan",
    targetId: "p",
    reason: "public_submit",
    createdAt: enqueuedAt,
    state: "open",
    kind: "plan",
    status: "needs_review",
    priority,
    enqueuedAt,
    ownerId: "o",
    ownerAgeBand: "adult",
    priorSanctions: 0,
    audience: "public",
    reportCount: 0,
    reportCategories: [],
  });
  it("eski P3 sigortayı atar", () => {
    expect(capacityTripped([item("P3", 0)], 73 * H)).toBe(true);
    expect(capacityTripped([item("P3", 0)], 10 * H)).toBe(false);
  });
});
