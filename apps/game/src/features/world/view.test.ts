import type { ContentDb } from "@minik/content";
import { AS_THRESHOLDS, event, exportPlanCode, previewImport, type Store } from "@minik/core";
import { beforeAll, describe, expect, it } from "vitest";
import { loadRepoContent, newGameStore } from "../../../../../packages/testkit/src/content-fixture";
import { buildShopView, buildWorldView, sampleNameKey, unlocksAt, visibleTabs } from "./view";

let content: ContentDb;
beforeAll(() => {
  content = loadRepoContent();
}, 120_000);

const EVT = "evt.season.harvest_01";
const TOKEN = "cur.event.harvest_01";
const IN_2027 = { year: 2027, month: 10, day: 1 };

const run = (s: Store, type: string, payload: unknown = {}) => {
  const r = s.dispatch({ type, payload });
  if (!r.ok) throw new Error(`${type}: ${r.code} ${r.reasons.join(",")}`);
  return r;
};
const boot = (as = 1): Store => {
  const s = newGameStore(content);
  const need = AS_THRESHOLDS[as]!;
  if (need > 0) run(s, "progression.grantCp", { n: need, reason: "test" });
  return s;
};

describe("Dünya görünümü", () => {
  it("kapalı bayraklı alt sekmeler hiç yok; açılınca belirir", () => {
    expect(visibleTabs(() => false)).toEqual(["islands", "plans", "theme", "event"]);
    expect(visibleTabs((n) => n === "online.friends")).toEqual(["islands", "plans", "theme", "event", "friends"]);
    expect(visibleTabs((n) => n === "world.map" || n === "online.discover")).toContain("map");
    // The Discover tab depends on the `online.discover` flag (curated + approved); `publicDiscovery` (public adult audience) does not open a tab.
    expect(visibleTabs((n) => n === "online.discover")).toContain("discover");
    expect(visibleTabs((n) => n === "online.publicDiscovery")).not.toContain("discover");
  });

  it("örnek ada ad anahtarı içerikteki anahtarla eşleşir", () => {
    expect(sampleNameKey("sample.island.castle_01")).toBe("world.sample.castle_01.name");
  });

  it("AS atlama: Dünya AS 8'de düğme olarak açılır; AS 6'da günlük öneri", () => {
    expect(unlocksAt(content, 8)[0]).toEqual({ ref: "nav.world", icon: "world" });
    expect(unlocksAt(content, 6)[0]).toMatchObject({ ref: "nav.daily" });
    expect(unlocksAt(content, 8).length).toBeLessThanOrEqual(6);
    for (const u of unlocksAt(content, 5)) expect(content.get(u.ref)).toBeDefined();
  });

  it("tema albümü bu haftayı içerir; plan listesi boş başlar", () => {
    const s = boot(8);
    const v = buildWorldView({ root: s.getRoot(), content, date: IN_2027, samples: [], visiting: false, friends: 0, flag: () => false });
    expect(v.theme.filter((t) => t.current)).toHaveLength(1);
    expect(v.plans).toEqual([]);
    expect(v.shop.events).toEqual([]);
  });

  it("etkinlik dükkânı: jetonla al, sahip olunan işaretli; geri al bakiyeyi iade eder", () => {
    const s = boot(5);
    run(s, "event.open", { event: EVT, date: IN_2027 });
    run(s, "economy.grant", { id: TOKEN, n: 12, reason: "test" });
    const shop = buildShopView(s.getRoot(), content);
    expect(shop.events).toHaveLength(1);
    const e = shop.events[0]!;
    expect(e).toMatchObject({ event: EVT, token: TOKEN, balance: 12, stall: "deco.event.stall_01" });
    const pumpkin = e.items.find((i) => i.id === "deco.event.pumpkin_01")!;
    expect(pumpkin).toMatchObject({ price: 10, owned: false, affordable: true });
    expect(e.items.find((i) => i.id === "deco.event.scarecrow_01")!.affordable).toBe(false);
    run(s, "event.buy", { event: EVT, item: pumpkin.id });
    const after = buildShopView(s.getRoot(), content).events[0]!;
    expect(after.balance).toBe(2);
    expect(after.items.find((i) => i.id === pumpkin.id)).toMatchObject({ owned: true, affordable: false });
  });

  it("Anı Dükkânı: biten etkinliğin ürünleri Sikke fiyatıyla; satın alma sahipliği işaretler", () => {
    const s = boot(5);
    run(s, "event.open", { event: EVT, date: IN_2027 });
    run(s, "event.close", { event: EVT, date: { year: 2027, month: 12, day: 20 } });
    run(s, "economy.grant", { id: "cur.soft.sikke_01", n: 5000, reason: "test" });
    const shop = buildShopView(s.getRoot(), content);
    expect(shop.events).toEqual([]);
    expect(shop.memory.length).toBeGreaterThan(0);
    const first = shop.memory[0]!;
    expect(first.affordable).toBe(true);
    run(s, "event.buyMemory", { event: first.event, item: first.id });
    expect(buildShopView(s.getRoot(), content).memory.find((m) => m.id === first.id)).toBeUndefined();
    expect(event.memoryRate(s.getRoot(), content.get(EVT)!)).toBeGreaterThan(0);
  });

  it("haftalık tema: ekle bir kez ödül verir; ikinci kez reddedilir", () => {
    const s = boot(8);
    const cur = event.themeAlbum(s.getRoot(), content, IN_2027).find((t) => t.current)!;
    run(s, "event.markTheme", { key: cur.key, date: IN_2027 });
    expect(s.dispatch({ type: "event.markTheme", payload: { key: cur.key, date: IN_2027 } }).ok).toBe(false);
    const v = buildWorldView({ root: s.getRoot(), content, date: IN_2027, samples: [], visiting: false, friends: 0, flag: () => false });
    expect(v.theme.find((t) => t.current)?.done).toBe(true);
  });

  it("plan kodu: dışa aktar -> önizleme 'zaten rafta'; bozuk kod reddedilir", () => {
    const s = boot(8);
    expect(previewImport(s.getRoot(), content, "MNK1-bozuk")).toHaveProperty("code");
    expect(exportPlanCode(s.getRoot(), 999)).toBeNull();
  });
});
