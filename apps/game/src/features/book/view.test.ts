import type { ContentDb } from "@minik/content";
import { AS_THRESHOLDS, collection, quest, type Store } from "@minik/core";
import type { Collection } from "@minik/schema";
import { beforeAll, describe, expect, it } from "vitest";
import { loadRepoContent, newFreshStore } from "../../../../../packages/testkit/src/content-fixture";
import { bubbleView, buildBookView, questRewards, rewardViews } from "./view";

let content: ContentDb;
beforeAll(() => {
  content = loadRepoContent();
}, 120_000);

const run = (s: Store, type: string, payload: unknown = {}) => {
  const r = s.dispatch({ type, payload });
  if (!r.ok) throw new Error(`${type}: ${r.code} ${r.reasons.join(",")}`);
  return r;
};
const boot = (): Store => {
  const s = newFreshStore(content);
  // Quest unlocks come from the reaction rule: the tutorial starts after the first command.
  run(s, "economy.grant", { id: "cur.soft.sikke_01", n: 10, reason: "test" });
  return s;
};
const boostAs = (s: Store, as: number) => {
  const need = AS_THRESHOLDS[as]! - s.getRoot().islands[0]!.cp;
  if (need > 0) run(s, "progression.grantCp", { n: need, reason: "test" });
};

describe("Defter görünümü", () => {
  it("yeni oyun: balonda ilk öğretici, satırlar resimli, günlük raf yok, nokta yok", () => {
    const s = boot();
    const b = bubbleView(s.getRoot(), content);
    expect(b?.card.id).toBe("qst.tutorial.house_01");
    expect(b?.reason).toBe("tutorial");
    expect(b?.card.rows[0]).toMatchObject({ ref: "bld.home.house_01", action: "build", n: 0, of: 1 });
    expect(b?.card.rewards.length).toBeGreaterThan(0);
    const v = buildBookView(s.getRoot(), content);
    expect(v.quests.map((q) => q.id)).toContain("qst.tutorial.house_01");
    expect(v.daily).toBeNull();
    expect(v.dot).toBe(false);
    expect(v.categories.length).toBeGreaterThanOrEqual(3);
    for (const c of v.categories) expect(c.total).toBeGreaterThan(0);
    expect(v.achievements.length).toBeGreaterThan(0);
    expect(v.portfolio).toMatchObject({ finished: 0, stamps: [], marks: [1, 5, 10, 25, 50] });
  });

  it("sabitlenen görev balona çıkar, bırakınca dönmez; gizleme yalnızca yaratıcı/günlük", () => {
    const s = boot();
    run(s, "quest.pin", { quest: "qst.tutorial.house_01" });
    expect(bubbleView(s.getRoot(), content)?.reason).toBe("pinned");
    expect(buildBookView(s.getRoot(), content).quests.find((q) => q.id === "qst.tutorial.house_01")).toMatchObject({ pinned: true, canHide: false });
    run(s, "quest.pin", { quest: null });
    expect(bubbleView(s.getRoot(), content)?.reason).toBe("tutorial");
    expect(s.dispatch({ type: "quest.hide", payload: { quest: "qst.tutorial.house_01", hidden: true } }).ok).toBe(false);
  });

  it("AS 6: günlük 3 öneri oturum başında yenilenir, alınan öneri 'alındı' görünür", () => {
    const s = boot();
    boostAs(s, 6);
    expect(s.dispatch({ type: "quest.refreshDaily", payload: {} }).ok).toBe(true);
    const again = s.dispatch({ type: "quest.refreshDaily", payload: {} });
    expect(again.ok).toBe(false);
    const daily = buildBookView(s.getRoot(), content).daily!;
    expect(daily.length).toBeGreaterThan(0);
    expect(daily.length).toBeLessThanOrEqual(quest.DAILY_OFFERS);
    expect(daily.every((d) => !d.taken)).toBe(true);
    run(s, "quest.takeDaily", { quest: daily[0]!.id });
    const after = buildBookView(s.getRoot(), content);
    expect(after.daily![0]!.taken).toBe(true);
    const card = after.quests.find((q) => q.id === daily[0]!.id)!;
    expect(card.canHide).toBe(true);
    run(s, "quest.hide", { quest: card.id, hidden: true });
    expect(buildBookView(s.getRoot(), content).quests.find((q) => q.id === card.id)?.hidden).toBe(true);
  });

  it("koleksiyon: sayfa tamamlanınca nokta yanar, teslimden sonra söner ve damgalanır", () => {
    const s = boot();
    const pageId = content.withPrefix("col").find((id) => {
      const d = content.get<Collection>(id)!;
      return d.frozen && !d.dynamic && d.entries.length > 0 && d.entries.length <= 24;
    })!;
    const def = content.get<Collection>(pageId)!;
    for (let i = 0; i < def.entries.length; i += 20) run(s, "collection.mark", { ids: def.entries.slice(i, i + 20).map((e) => e.ref) });
    const v = buildBookView(s.getRoot(), content);
    const page = v.categories.flatMap((c) => c.pages).find((p) => p.id === pageId)!;
    expect(page).toMatchObject({ complete: true, claimable: true, claimed: false });
    expect(v.dot).toBe(true);
    run(s, "collection.claimPage", { page: pageId });
    const v2 = buildBookView(s.getRoot(), content);
    expect(v2.categories.flatMap((c) => c.pages).find((p) => p.id === pageId)).toMatchObject({ claimed: true, claimable: false });
    expect(v2.dot).toBe(collection.ledgerBadge(s.getRoot(), content).dot);
  });

  it("ödül sırası: tarif > kozmetik > İnci > Sikke > CP; ilgisiz ödül türü atlanır", () => {
    const r = rewardViews([
      { kind: "cp", n: 10 },
      { kind: "currency", id: "cur.soft.sikke_01", n: 5 },
      { kind: "currency", id: "cur.premium.inci_01", n: 2 },
      { kind: "cpart", id: "cpart.hair.bob_01" },
      { kind: "recipe", id: "rcp.deco.bench_01" },
      { kind: "affinity_xp", affinity: "builder", n: 3 } as never,
    ]);
    expect(r.map((x) => x.ref)).toEqual(["rcp.deco.bench_01", "cpart.hair.bob_01", "cur.premium.inci_01", "cur.soft.sikke_01", "cp"]);
    for (const id of content.withPrefix("qst")) expect(Array.isArray(questRewards(content.get(id)!)), id).toBe(true);
  });
});
