import type { ContentDb } from "@minik/content";
import { validateDefs } from "@minik/content/compiler";
import { EventDef, type Collection, type Currency, type Quest } from "@minik/schema";
import { beforeAll, describe, expect, it } from "vitest";
import { loadRepoContent } from "./content-fixture";

/** Event content (docs/28 §3.2, §3.5, §3.7, §6-11): the Harvest Festival bundle and the weekly theme list. */

let content: ContentDb;
beforeAll(() => {
  content = loadRepoContent();
});

const EVT = "evt.season.harvest_01";

describe("Hasat Şenliği paketi", () => {
  it("şemadan geçer; pencere 42 gün, AS 5, jeton Palamut, 8 adımlı zincir, 12 ürünlü dükkân", () => {
    const e = EventDef.parse(content.get(EVT));
    expect(e.template).toBe("season");
    expect(e.window).toEqual({ startMonth: 9, startDay: 20, days: 42, repeatYearly: true });
    expect(e.minAs).toBe(5);
    expect(e.questChain).toHaveLength(8);
    expect(e.shop).toHaveLength(12);
    expect(e.shop.reduce((a, s) => a + s.price, 0)).toBe(300);
    expect(e.shop.every((s) => s.giftCopies === 1)).toBe(true);
    const cur = content.get<Currency>(e.token!.currency)!;
    expect(cur).toMatchObject({ role: "event", expiresWithEvent: EVT, convertOnExpire: { to: "cur.soft.sikke_01", rateNum: 5, rateDen: 1 }, hudVisible: "event_only", purchasable: false });
  });

  it("zincir toplamı 160 palamut + 15 İnci; görevler season türünde ve sıralı; foto görevi zincirde", () => {
    const e = content.get<EventDef>(EVT)!;
    let tokens = 0;
    let pearls = 0;
    e.questChain.forEach((id, i) => {
      const q = content.get<Quest>(id)!;
      expect(q.kind, id).toBe("season");
      if (i > 0) expect(q.unlock).toEqual({ type: "quest_done", id: e.questChain[i - 1] });
      for (const r of [...q.rewards, ...q.steps.flatMap((s) => s.rewards ?? [])]) {
        if (r.kind === "currency" && r.id === e.token!.currency) tokens += r.n;
        if (r.kind === "currency" && r.id === "cur.premium.inci_01") pearls += r.n;
      }
    });
    expect(tokens).toBe(160);
    expect(pearls).toBe(15);
    expect(e.questChain).toContain(e.photoQuest);
    expect(content.get<Quest>(e.photoQuest!)!.steps[0]!.objectives[0]!.type).toBe("photo_take");
  });

  it("dükkân ürünleri ve tezgah koleksiyon sayfasında; sayfa 60 CP + 5 İnci; hiçbiri ücretli değil", () => {
    const e = content.get<EventDef>(EVT)!;
    const page = content.get<Collection>(e.collectionPage!)!;
    const refs = page.entries.map((x) => x.ref);
    for (const s of [...e.shop.map((x) => x.id), e.stall!]) {
      expect(refs, s).toContain(s);
      expect(content.get<{ origin: string; recipe: string }>(s)!.origin).toBe("event");
    }
    expect(page.rewards).toEqual([{ kind: "cp", n: 60 }, { kind: "currency", id: "cur.premium.inci_01", n: 5 }]);
    // A token node grants event tokens.
    for (const n of e.tokenNodes ?? []) expect(content.get<{ gather?: { res: string } }>(n.id)!.gather?.res).toBe(e.token!.currency);
  });

  it("haftalık tema listesi 52 benzersiz tema", () => {
    const w = content.withPrefix("evt").map((id) => content.get<EventDef>(id)!).find((d) => d.template === "creative_week")!;
    expect(w.weeklyThemes).toHaveLength(52);
    expect(new Set(w.weeklyThemes!.map((t) => t.key)).size).toBe(52);
  });
});

describe("etkinlik doğrulayıcısı", () => {
  const base = { ver: 1, since: "1.0.0", pack: "evt_x", origin: "event" };
  const tok = (id: string, ev: string) => ({ ...base, id, tags: ["currency"], nameKey: `${id}.name`, role: "event", module: "wallet", purchasable: false, expiresWithEvent: ev, convertOnExpire: { to: "cur.soft.sikke_01", rateNum: 5, rateDen: 1 }, hudVisible: "event_only" });
  const evt = (id: string, token: string, extra: Record<string, unknown> = {}) => ({
    ...base,
    id,
    tags: ["event"],
    nameKey: `${id}.name`,
    template: "season",
    window: { startMonth: 9, startDay: 20, days: 42, repeatYearly: true },
    minAs: 5,
    firstYear: 2027,
    token: { currency: token },
    questChain: ["qst.season.harvest_01"],
    stall: "deco.event.stall_01",
    shop: [{ id: "deco.event.pumpkin_01", price: 10, giftCopies: 1 }],
    collectionPage: "col.event.harvest_01",
    memoryShop: { rateNum: 8, rateDen: 1 },
    ...extra,
  });

  it("takvim çakışması, kısa pencere, düşük AS, eksik jeton bağı ve çözülmeyen atıf reddedilir", () => {
    const sources = [
      ...["cur.soft.sikke_01", "cur.premium.inci_01"].map((id) => ({ file: `${id}.json`, data: content.get(id) })),
      ...[EVT, "cur.event.harvest_01", "col.event.harvest_01", "deco.event.stall_01", "rcp.deco.stall_01", "deco.event.pumpkin_01", "rcp.deco.pumpkin_01", "res.raw.fiber_01"].map((id) => ({ file: `${id}.json`, data: content.get(id) })),
      ...[1, 2, 3, 4, 5, 6, 7, 8].map((n) => ({ file: `qst.season.harvest_0${n}.json`, data: content.get(`qst.season.harvest_0${n}`) })),
      { file: "cur.event.other_01.json", data: tok("cur.event.other_01", "evt.season.other_01") },
      { file: "evt.season.other_01.json", data: evt("evt.season.other_01", "cur.event.other_01", { window: { startMonth: 10, startDay: 1, days: 10, repeatYearly: true }, minAs: 3 }) },
      { file: "evt.season.ghost_01.json", data: evt("evt.season.ghost_01", "cur.event.harvest_01", { window: { startMonth: 3, startDay: 1, days: 20, repeatYearly: true }, stall: "deco.event.missing_01" }) },
    ];
    const rules = new Set(validateDefs(sources).issues.map((i) => `${i.rule}:${i.id}`));
    expect(rules.has("V-V07:evt.season.other_01") || rules.has("V-V07:evt.season.harvest_01")).toBe(true);
    expect(rules.has("V-V02:evt.season.other_01")).toBe(true);
    expect(rules.has("V-V01:evt.season.other_01")).toBe(true);
    expect(rules.has("V-V03:evt.season.ghost_01")).toBe(true);
    expect(rules.has("V-R02:evt.season.ghost_01")).toBe(true);
  });
});
