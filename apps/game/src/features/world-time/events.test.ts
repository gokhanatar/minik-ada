import { world } from "@minik/core";
import type { EventDef } from "@minik/schema";
import { describe, expect, it } from "vitest";
import { loadRepoContent, newGameStore } from "../../../../../packages/testkit/src/content-fixture";
import { choosePlaces, deviceDate, runPendingEvents } from "./events";
import { lampPoints } from "./lamps";

describe("takvim etkinlikleri ve gece fenerleri", () => {
  it("cihaz tarihi ve geliştirici geçersiz kılması", () => {
    expect(deviceDate(new Date(2026, 9, 3), null)).toEqual({ year: 2026, month: 10, day: 3 });
    expect(deviceDate(new Date(2026, 9, 3), "2027-10-01")).toEqual({ year: 2027, month: 10, day: 1 });
  });

  it("mevsim etkinliği tarihinde açılır, dekorlar adaya konur; pencere bitince kalkar", () => {
    const content = loadRepoContent();
    const store = newGameStore(content);
    const r0 = store.getRoot();
    store.reset({ ...r0, islands: r0.islands.map((i, k) => (k === 0 ? { ...i, level: 6 } : i)) });
    const def = content.get<EventDef>("evt.season.harvest_01")!;
    const places = choosePlaces(store.getRoot(), content, def);
    expect(places.length).toBe(3);
    const before = store.getRoot().islands[0]!.objects.length;
    expect(runPendingEvents(store, content, { year: 2027, month: 10, day: 1 })).toContain("event.open");
    const objs = store.getRoot().islands[0]!.objects;
    expect(objs.length).toBe(before + 3);
    // Not reopened on the same day.
    expect(runPendingEvents(store, content, { year: 2027, month: 10, day: 2 })).toEqual([]);
    expect(runPendingEvents(store, content, { year: 2027, month: 12, day: 15 })).toContain("event.close");
    expect(store.getRoot().islands[0]!.objects.length).toBe(before);
  });

  it("pencere dışında komut yok", () => {
    const content = loadRepoContent();
    const store = newGameStore(content);
    expect(runPendingEvents(store, content, { year: 2026, month: 10, day: 3 })).toEqual([]);
  });

  it("ışık veren nesneler fener noktası olur", () => {
    const content = loadRepoContent();
    const store = newGameStore(content);
    const r = store.dispatch({ type: "economy.grant", payload: { id: "cur.soft.sikke_01", n: 500, reason: "t" } }, "system");
    expect(r.ok).toBe(true);
    for (const id of ["res.raw.wood_01", "res.raw.stone_01", "res.raw.metal_01", "res.raw.fiber_01"]) store.dispatch({ type: "economy.grant", payload: { id, n: 50, reason: "t" } }, "system");
    const p = store.dispatch({ type: "island.placeObject", payload: { ref: "deco.light.lantern_01", pos: [-40, 0, -40], yaw: 0 } });
    expect(p.ok, p.ok ? "" : p.code).toBe(true);
    const pts = lampPoints(store.getRoot(), (id) => content.get(id));
    expect(pts).toHaveLength(1);
    expect(pts[0]!.x).toBeCloseTo(-2.5);
    expect(pts[0]!.y).toBeGreaterThan(pts[0]!.ground);
  });

  it("gök durumu oyun saatine göre gün batımı ve geceye geçer", () => {
    const store = newGameStore(loadRepoContent());
    expect(world.skyState(store.getRoot(), 24 * 60_000).phase).toBe("sunset");
    expect(world.skyState(store.getRoot(), 30 * 60_000).phase).toBe("night");
  });
});
