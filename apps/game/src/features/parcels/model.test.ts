import { describe, expect, it } from "vitest";
import { fundStore, loadRepoContent, newGameStore } from "../../../../../packages/testkit/src/content-fixture";
import { card, frontierParcels, isTap, openDiscoveries, parcelAt, parcelCenter } from "./model";

function withLevel(store: ReturnType<typeof newGameStore>, level: number) {
  const r = store.getRoot();
  store.reset({ ...r, islands: r.islands.map((i, k) => (k === 0 ? { ...i, level } : i)) });
}

describe("parsel açma modeli (docs/09 §3.5)", () => {
  it("başlangıçta 8 sınır parseli; kart Sikke + malzeme ve AS rozeti gösterir", () => {
    const content = loadRepoContent();
    const store = newGameStore(content);
    const f = frontierParcels(store.getRoot(), content);
    expect(f).toHaveLength(8);
    const c = card(store.getRoot(), content, f[0]!.px, f[0]!.pz)!;
    expect(c.cost[0]!.id).toBe("cur.soft.sikke_01");
    expect(c.cost.length).toBeGreaterThan(1);
    expect(c.as).toBe(4);
    expect(c.ready).toBe(false);
    expect(f.filter((p) => p.discovery).length).toBeGreaterThanOrEqual(1);
  });

  it("şartlar tamamsa açılır; sınır büyür, keşif işareti açık parselde belirir ve 1 kez alınır", () => {
    const content = loadRepoContent();
    const store = newGameStore(content);
    fundStore(store, 2000);
    withLevel(store, 6);
    const f = frontierParcels(store.getRoot(), content);
    const target = f.find((p) => p.discovery) ?? f[0]!;
    expect(card(store.getRoot(), content, target.px, target.pz)!.ready).toBe(true);
    const r = store.dispatch({ type: "island.unlockParcel", payload: { island: 0, px: target.px, pz: target.pz, expected: 4 } });
    expect(r.ok).toBe(true);
    expect(store.getRoot().islands[0]!.parcels).toHaveLength(5);
    expect(frontierParcels(store.getRoot(), content).some((p) => p.px === target.px && p.pz === target.pz)).toBe(false);
    // Çift dokunuş koruması.
    const again = store.dispatch({ type: "island.unlockParcel", payload: { island: 0, px: f[1]!.px, pz: f[1]!.pz, expected: 4 } });
    expect(again.ok).toBe(false);
    if (target.discovery) {
      expect(openDiscoveries(store.getRoot(), content)).toEqual([{ px: target.px, pz: target.pz, kind: target.discovery }]);
      const c = store.dispatch({ type: "island.claimDiscovery", payload: { island: 0, px: target.px, pz: target.pz } });
      expect(c.ok).toBe(true);
      if (c.ok) expect(c.events.some((e) => e.type === "economy.granted")).toBe(true);
      expect(openDiscoveries(store.getRoot(), content)).toEqual([]);
    }
  });

  it("koordinat yardımcıları ve dokunuş eşiği", () => {
    expect(parcelAt(-0.5, 7.9)).toEqual([-1, 0]);
    expect(parcelCenter(0, 0)).toEqual({ x: 4, z: 4 });
    expect(isTap({ x: 0, y: 0, t: 0 }, { x: 5, y: 5, t: 200 })).toBe(true);
    expect(isTap({ x: 0, y: 0, t: 0 }, { x: 40, y: 0, t: 200 })).toBe(false);
  });
});
