import { describe, expect, it } from "vitest";
import { emptyContent } from "../../ports";
import { createProfile } from "../../state/profile";
import { Store } from "../../state/store";
import { createRegistry } from "../index";
import { quest } from "../../index";

const { OBJECTIVE_EVENT_MAP } = quest;

const newStore = () =>
  new Store(
    createRegistry(),
    createProfile({ playerId: "5b1c2a9e-0f3d-4a7b-9c11-2e8f6d4a1b70", deviceId: "0a1b2c3d-4e5f-4a6b-8c7d-9e0f1a2b3c4d", createdAt: 1, seed: 5, contentVersion: "1.0.0", appBuild: 1, manifestHash: "t" }),
    { dev: true, content: emptyContent },
  );

describe("foto kayıt komutları", () => {
  it("photo.record: görevin beklediği olayı yayar, sayacı artırır, geri al yığınına girmez", () => {
    const s = newStore();
    const before = s.getRoot().undo.length;
    const r = s.dispatch({ type: "photo.record", payload: { kind: "island", ratio: "9:16", subjects: ["bench", "character", "bench"] } });
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    const ev = r.events.find((e) => e.type === "photo.taken");
    expect(ev?.data).toEqual({ kind: "island", ratio: "9:16", subjects: ["bench", "character"] });
    expect(OBJECTIVE_EVENT_MAP.photo_take.events).toContain("photo.taken");
    expect(s.getRoot().collections.counters?.["photo_take"]).toBe(1);
    expect(s.getRoot().undo.length).toBe(before);
  });

  it("sharecard.record: sharecard.created olayı ve sayaç", () => {
    const s = newStore();
    const r = s.dispatch({ type: "sharecard.record", payload: { template: "share.card.island_welcome_01", ratio: "1:1" } });
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.events.map((e) => e.type)).toContain("sharecard.created");
    expect(OBJECTIVE_EVENT_MAP.share_card.events).toContain("sharecard.created");
    s.dispatch({ type: "sharecard.record", payload: { template: "share.card.emblem_only_01", ratio: "16:9" } });
    expect(s.getRoot().collections.counters?.["share_card"]).toBe(2);
  });

  it("geçersiz yük reddedilir (oran, şablon kimliği, etiket biçimi)", () => {
    const s = newStore();
    expect(s.dispatch({ type: "photo.record", payload: { kind: "island", ratio: "3:2" } }).ok).toBe(false);
    expect(s.dispatch({ type: "photo.record", payload: { kind: "island", ratio: "1:1", subjects: ["Bad Tag"] } }).ok).toBe(false);
    expect(s.dispatch({ type: "sharecard.record", payload: { template: "deco.seat.bench_01", ratio: "1:1" } }).ok).toBe(false);
  });
});
