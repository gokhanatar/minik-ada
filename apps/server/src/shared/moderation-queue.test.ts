import { describe, expect, it } from "vitest";
import { slaInfo } from "../../../admin/src/lib/sla";
import { buildQueueDoc, kindFor, normalizePriority, priorityFor, QUEUE_PRIORITIES } from "./moderation-queue";

describe("moderationQueue sozlesmesi", () => {
  it("oncelik: agir P0, sikayet P1/P2, gonderim P2, ad bekleme P3", () => {
    expect(priorityFor("severe_report", false)).toBe("P0");
    expect(priorityFor("reports", true)).toBe("P1");
    expect(priorityFor("reports", false)).toBe("P2");
    expect(priorityFor("public_submit", false)).toBe("P2");
    expect(priorityFor("name_pending", false)).toBe("P3");
  });
  it("eski high/normal degerleri P1/P2'ye normalize olur", () => {
    expect(normalizePriority("high")).toBe("P1");
    expect(normalizePriority("normal")).toBe("P2");
    expect(normalizePriority("P3")).toBe("P3");
  });
  it("kind eslemesi", () => {
    expect(kindFor("plan", "public_submit")).toBe("plan");
    expect(kindFor("island", "name_pending")).toBe("islandName");
    expect(kindFor("island", "public_submit")).toBe("snapshot");
  });
  it("buildQueueDoc yonetici aracinin bekledigi tum alanlari uretir ve SLA hesaplanabilir", () => {
    const d = buildQueueDoc({ targetType: "island", targetId: "a:2", ownerId: "a", reason: "reports", high: true, ownerAgeBand: "adult", audience: "public", nowMs: 1000, reportCount: 2, reportCategories: ["offensive"] });
    expect(d).toMatchObject({ kind: "snapshot", status: "reported", priority: "P1", state: "open", enqueuedAt: 1000, priorSanctions: 0, reportCount: 2 });
    expect(QUEUE_PRIORITIES).toContain(d.priority);
    expect(slaInfo(d.priority, d.enqueuedAt, 1000).state).toBe("ok");
  });
});
