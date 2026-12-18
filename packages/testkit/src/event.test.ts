import type { ContentDb } from "@minik/content";
import { AS_THRESHOLDS, conditions, createProfile, createRegistry, economyBalance, event, quest, Store, type Command, type TxRecord } from "@minik/core";
import { SaveRoot } from "@minik/schema";
import fc from "fast-check";
import { beforeAll, describe, expect, it } from "vitest";
import { loadRepoContent, newGameStore, TEST_DEVICE, TEST_PLAYER } from "./content-fixture";

/**
 * The event system with real content (docs/28 §6): lifecycle (NONE -> ACTIVE -> MEMORY -> next
 * year), latch and single conversion, shop + undo, Memory Shop, memory chain token conversion, temporary
 * token nodes, weekly theme, replay.
 */

let content: ContentDb;
beforeAll(() => {
  content = loadRepoContent();
});

const EVT = "evt.season.harvest_01";
const TOKEN = "cur.event.harvest_01";
const SIKKE = "cur.soft.sikke_01";
const PUMPKIN = "deco.event.pumpkin_01";
const LEAFPILE = "deco.event.leafpile_01";
const STALL = "deco.event.stall_01";

const d = (year: number, month: number, day: number) => ({ year, month, day });
const IN_2027 = d(2027, 9, 25);
const AFTER_2027 = d(2027, 11, 2);
const IN_2028 = d(2028, 10, 1);

const run = (s: Store, type: string, payload: unknown = {}, origin: "player" | "system" = "player") => {
  const r = s.dispatch({ type, payload }, origin);
  if (!r.ok) throw new Error(`${type}: ${r.code} ${r.reasons.join(",")}`);
  return r;
};
const fail = (s: Store, type: string, payload: unknown) => {
  const r = s.dispatch({ type, payload });
  expect(r.ok, type).toBe(false);
  return r.ok ? "" : r.code;
};
const reachAs = (s: Store, as: number) => {
  const need = AS_THRESHOLDS[as]! - s.getRoot().islands[0]!.cp;
  if (need > 0) run(s, "progression.grantCp", { n: need, reason: "test" });
};
const bal = (s: Store, id: string) => economyBalance(s.getRoot(), id);
const grant = (s: Store, id: string, n: number) => run(s, "economy.grant", { id, n, reason: "test" }, "system");
const learned = (s: Store, rcp: string) => s.getRoot().inventory.recipes.includes(s.getRoot().idTable.indexOf(rcp));
const instances = (s: Store) => event.eventsOf(s.getRoot()).instances;
const active = (s: Store) => conditions.evalCondition(s.getRoot(), { type: "event_active", id: EVT }, content);
const undo = (s: Store) => s.dispatch({ type: "history.undo", payload: { stack: "island" } });
const as5 = () => {
  const s = newGameStore(content);
  reachAs(s, 5);
  return s;
};

describe("Hasat Şenliği yaşam döngüsü", () => {
  it("AS 5 altında ve pencere dışında açılmaz; pencerede AS 5 ile ETKİN olur, ilk görev açılır", () => {
    const s = newGameStore(content);
    expect(fail(s, "event.open", { event: EVT, date: IN_2027 })).toBe("locked");
    reachAs(s, 5);
    expect(fail(s, "event.open", { event: EVT, date: d(2027, 9, 19) })).toBe("out_of_window");
    expect(fail(s, "event.open", { event: EVT, date: d(2026, 9, 25) })).toBe("out_of_window"); // firstYear 2027
    expect(event.pendingCommands(s.getRoot(), content, IN_2027).map((c) => c.type)).toEqual(["event.open"]);
    run(s, "event.open", { event: EVT, date: IN_2027 });
    expect(instances(s)).toEqual([{ defIx: s.getRoot().idTable.indexOf(EVT), year: 2027, state: "active", shop: [], converted: false }]);
    expect(active(s)).toBe(true);
    expect(event.eventStatus(s.getRoot(), content, IN_2027)[0]).toMatchObject({ id: EVT, state: "active", year: 2027, inWindow: true, look: "autumn" });
    // The chain's first quest opened; onStart granted the workbench recipe.
    expect(quest.questsOf(s.getRoot()).active.some((e) => e.id === "qst.season.harvest_01")).toBe(true);
    expect(learned(s, "rcp.deco.stall_01")).toBe(true);
    expect(fail(s, "event.open", { event: EVT, date: d(2027, 10, 3) })).toBe("already_opened");
    expect(event.pendingCommands(s.getRoot(), content, d(2027, 10, 3))).toEqual([]);
    expect(SaveRoot.safeParse(s.getRoot()).success).toBe(true);
  });

  it("bitiş: kalan jeton r5(5*g(AS)) kuruyla Sikke'ye bir kez çevrilir; örnek mandallı", () => {
    const s = as5();
    run(s, "event.open", { event: EVT, date: IN_2027 });
    grant(s, TOKEN, 42);
    expect(fail(s, "event.close", { event: EVT, date: d(2027, 10, 31) })).toBe("still_open");
    const coin0 = bal(s, SIKKE);
    expect(event.pendingCommands(s.getRoot(), content, AFTER_2027).map((c) => c.type)).toEqual(["event.close"]);
    run(s, "event.close", { event: EVT, date: AFTER_2027 });
    const rate = event.r5g(5, 5);
    expect(bal(s, TOKEN)).toBe(0);
    expect(bal(s, SIKKE) - coin0).toBe(42 * rate);
    expect(instances(s)[0]).toMatchObject({ state: "memory", converted: true, tokensConverted: 42 });
    expect(active(s)).toBe(false);
    expect(conditions.evalCondition(s.getRoot(), { type: "event_active", id: EVT, memory: true }, content)).toBe(true);
    // A second close and reopening after rolling the clock back are rejected; the conversion does not repeat.
    expect(fail(s, "event.close", { event: EVT, date: AFTER_2027 })).toBe("already_closed");
    expect(fail(s, "event.open", { event: EVT, date: IN_2027 })).toBe("already_opened");
    expect(event.pendingCommands(s.getRoot(), content, IN_2027)).toEqual([]);
    expect(bal(s, SIKKE) - coin0).toBe(42 * rate);
  });

  it("sonraki yıl yeni örnek ETKİN olur, eski örnek ANI kalır", () => {
    const s = as5();
    run(s, "event.open", { event: EVT, date: IN_2027 });
    run(s, "event.close", { event: EVT, date: AFTER_2027 });
    expect(event.pendingCommands(s.getRoot(), content, IN_2028).map((c) => c.type)).toEqual(["event.open"]);
    run(s, "event.open", { event: EVT, date: IN_2028 });
    expect(instances(s).map((i) => [i.year, i.state])).toEqual([
      [2027, "memory"],
      [2028, "active"],
    ]);
  });

  it("saat ileri/geri rastgele oynatılınca çevrim en çok bir kez yapılır, sahip olunan eşya kaybolmaz", () => {
    fc.assert(
      fc.property(fc.array(fc.tuple(fc.integer({ min: 2027, max: 2029 }), fc.integer({ min: 1, max: 12 }), fc.integer({ min: 1, max: 28 })), { minLength: 1, maxLength: 12 }), (dates) => {
        const s = as5();
        grant(s, TOKEN, 0 + 1); // tokens arriving while no event is active stay untouched
        let conversions = 0;
        let bought = false;
        for (const [y, m, dd] of dates) {
          for (const c of event.pendingCommands(s.getRoot(), content, d(y, m, dd))) {
            const r = s.dispatch(c, "system");
            if (!r.ok) return false;
            if (r.events.some((e) => e.type === "event.closed" && (e.data as { tokens: number }).tokens > 0)) conversions++;
          }
          if (!bought && event.activeInstance(s.getRoot(), EVT) && bal(s, TOKEN) >= 10) {
            run(s, "event.buy", { event: EVT, item: PUMPKIN });
            bought = true;
          }
        }
        const years = instances(s).map((i) => i.year);
        if (new Set(years).size !== years.length) return false;
        if (bought && !learned(s, "rcp.deco.pumpkin_01")) return false;
        return conversions <= instances(s).length;
      }),
      { numRuns: 40 },
    );
  });
});

describe("etkinlik dükkânı ve Anı Dükkânı", () => {
  it("jetonla alım: tarif + hediye kopya; sahip olunan ikinci kez alınmaz; geri al palamutu iade eder", () => {
    const s = as5();
    expect(fail(s, "event.buy", { event: EVT, item: PUMPKIN })).toBe("not_active");
    run(s, "event.open", { event: EVT, date: IN_2027 });
    expect(fail(s, "event.buy", { event: EVT, item: PUMPKIN })).toBe("insufficient");
    grant(s, TOKEN, 30);
    run(s, "event.buy", { event: EVT, item: PUMPKIN });
    expect(bal(s, TOKEN)).toBe(20);
    expect(learned(s, "rcp.deco.pumpkin_01")).toBe(true);
    const ix = s.getRoot().idTable.indexOf(PUMPKIN);
    expect(s.getRoot().inventory.copies?.[String(ix)]).toBe(1);
    expect(instances(s)[0]!.shop).toEqual([ix]);
    expect(fail(s, "event.buy", { event: EVT, item: PUMPKIN })).toBe("owned");
    expect(fail(s, "event.buy", { event: EVT, item: "deco.prop.crate_01" })).toBe("not_in_shop");
    expect(event.shopView(s.getRoot(), content, EVT).find((i) => i.id === PUMPKIN)).toMatchObject({ price: 10, owned: true });
    expect(undo(s).ok).toBe(true);
    expect(bal(s, TOKEN)).toBe(30);
    expect(learned(s, "rcp.deco.pumpkin_01")).toBe(false);
    expect(instances(s)[0]!.shop).toEqual([]);
  });

  it("Anı Dükkânı: ANI'dan sonra alınmamış ürünler Sikke ile (jeton fiyatı x r5(8*g(AS))); İnci istemez", () => {
    const s = as5();
    run(s, "event.open", { event: EVT, date: IN_2027 });
    grant(s, TOKEN, 10);
    run(s, "event.buy", { event: EVT, item: PUMPKIN });
    expect(fail(s, "event.buyMemory", { event: EVT, item: LEAFPILE })).toBe("no_memory");
    run(s, "event.close", { event: EVT, date: AFTER_2027 });
    reachAs(s, 12);
    const list = event.memoryShopView(s.getRoot(), content);
    expect(list).toHaveLength(11);
    expect(list.every((i) => i.currency === SIKKE)).toBe(true);
    expect(list.find((i) => i.id === LEAFPILE)!.price).toBe(15 * 60);
    grant(s, SIKKE, 2000);
    const before = bal(s, SIKKE);
    run(s, "event.buyMemory", { event: EVT, item: LEAFPILE });
    expect(before - bal(s, SIKKE)).toBe(900);
    expect(learned(s, "rcp.deco.leafpile_01")).toBe(true);
    expect(event.memoryShopView(s.getRoot(), content)).toHaveLength(10);
    expect(fail(s, "event.buyMemory", { event: EVT, item: PUMPKIN })).toBe("owned");
    expect(undo(s).ok).toBe(true);
    expect(bal(s, SIKKE)).toBe(before);
    expect(event.memoryShopView(s.getRoot(), content)).toHaveLength(11);
  });

  it("etkinliği hiç görmemiş kayıt: pencereden sonra ANI örneği; 12 ürün Anı Dükkânı'nda; anı zinciri AS 5'te açılır", () => {
    const s = newGameStore(content);
    expect(event.pendingCommands(s.getRoot(), content, d(2027, 12, 5)).map((c) => c.type)).toEqual(["event.close"]);
    for (const c of event.pendingCommands(s.getRoot(), content, d(2027, 12, 5))) run(s, c.type, c.payload, "system");
    expect(instances(s)).toMatchObject([{ year: 2027, state: "memory", converted: true }]);
    expect(event.memoryShopView(s.getRoot(), content)).toHaveLength(12);
    expect(quest.questsOf(s.getRoot()).active.some((e) => e.id === "qst.season.harvest_01")).toBe(false);
    reachAs(s, 5);
    expect(quest.questsOf(s.getRoot()).active.some((e) => e.id === "qst.season.harvest_01")).toBe(true);
  });
});

describe("anı zinciri ve jeton noktaları", () => {
  it("ETKİN iken zincir ödülü jeton; ANI iken gelen jeton aynı işlemde Sikke'ye çevrilir", () => {
    const s = as5();
    run(s, "event.open", { event: EVT, date: IN_2027 });
    run(s, "island.placeObject", { ref: STALL, pos: [0, 0, 0], yaw: 0 });
    expect(quest.questsOf(s.getRoot()).active.find((e) => e.id === "qst.season.harvest_01")?.status).toBe("claimable");
    run(s, "quest.claim", { quest: "qst.season.harvest_01" });
    expect(bal(s, TOKEN)).toBe(10);
    run(s, "event.close", { event: EVT, date: AFTER_2027 });
    expect(bal(s, TOKEN)).toBe(0);
    const coin = bal(s, SIKKE);
    grant(s, TOKEN, 3);
    expect(bal(s, TOKEN)).toBe(0);
    expect(bal(s, SIKKE) - coin).toBe(3 * event.r5g(5, 5));
  });

  it("açılış jeton noktalarını bedelsiz koyar; bitişte yalnızca onlar kalkar, oyuncunun nesnesi ve tezgah kalır", () => {
    const s = as5();
    grant(s, "res.raw.fiber_01", 10);
    const fiber = bal(s, "res.raw.fiber_01");
    expect(fail(s, "event.open", { event: EVT, date: IN_2027, place: [{ ref: PUMPKIN, pos: [0, 0, 0], yaw: 0 }] })).toBe("bad_place");
    const nodes = [
      { ref: LEAFPILE, pos: [32, 0, 32], yaw: 0 },
      { ref: LEAFPILE, pos: [-32, 0, 32], yaw: 0 },
      { ref: LEAFPILE, pos: [32, 0, -32], yaw: 0 },
    ];
    run(s, "event.open", { event: EVT, date: IN_2027, place: nodes });
    const placed = instances(s)[0]!.placed!;
    expect(placed).toHaveLength(3);
    const objs = () => s.getRoot().islands[0]!.objects.map((o) => o[0]);
    for (const u of placed) expect(objs()).toContain(u);
    expect(bal(s, "res.raw.fiber_01")).toBe(fiber); // free of charge
    // A token node is a resource node refreshed with EP: tapping it grants acorns.
    run(s, "gather.collect", { uid: placed[0] });
    expect(bal(s, TOKEN)).toBe(1);
    run(s, "island.placeObject", { ref: STALL, pos: [0, 0, 0], yaw: 0 });
    const stallUid = objs().find((u) => !placed.includes(u))!;
    run(s, "event.close", { event: EVT, date: AFTER_2027 });
    for (const u of placed) expect(objs()).not.toContain(u);
    expect(objs()).toContain(stallUid);
    expect(instances(s)[0]!.placed).toBeUndefined();
  });
});

describe("haftalık yaratıcı tema", () => {
  it("aynı hafta aynı tema; işaretleme doğrulama istemez, tema başına bir ödül; gelecek temalar kapalı", () => {
    const s = newGameStore(content);
    const now = d(2026, 10, 2);
    const t = event.weeklyTheme(content, now)!;
    expect(t).toBeDefined();
    expect(event.weeklyTheme(content, d(2026, 10, 4))!.key).toBe(t.key); // Sunday, same week
    expect(event.weeklyTheme(content, d(2026, 10, 5))!.key).not.toBe(t.key);
    const album = event.themeAlbum(s.getRoot(), content, now);
    expect(album.find((a) => a.current)?.key).toBe(t.key);
    const coin = bal(s, SIKKE);
    const cp = s.getRoot().islands[0]!.cp;
    run(s, "event.markTheme", { key: t.key, date: now });
    expect(bal(s, SIKKE) - coin).toBe(event.r5g(1, 30));
    expect(s.getRoot().islands[0]!.cp - cp).toBe(25);
    expect(fail(s, "event.markTheme", { key: t.key, date: now })).toBe("already_marked");
    const future = event.weeklyTheme(content, d(2026, 10, 19))!.key;
    expect(fail(s, "event.markTheme", { key: future, date: now })).toBe("future_theme");
    expect(fail(s, "event.markTheme", { key: "nope", date: now })).toBe("unknown_theme");
    // No missed weeks: two weeks later the themes of past weeks are in the album and can be made.
    const later = d(2026, 10, 19);
    expect(event.themeAlbum(s.getRoot(), content, later).map((a) => a.key)).toContain(event.weeklyTheme(content, d(2026, 10, 12))!.key);
    run(s, "event.markTheme", { key: event.weeklyTheme(content, d(2026, 10, 12))!.key, date: later });
    // After one year, all 52 themes are in the album.
    expect(event.themeAlbum(s.getRoot(), content, d(2027, 11, 1))).toHaveLength(52);
  });
});

describe("yeniden oynatma", () => {
  it("günlükte yalnızca kök komut; etkinlik akışı bayt-eşit yeniden üretilir", () => {
    const profile = () => createProfile({ playerId: TEST_PLAYER, deviceId: TEST_DEVICE, createdAt: 1_790_000_000_000, seed: 7, contentVersion: "1.0.0", appBuild: 1, manifestHash: "test" });
    const a = new Store(createRegistry(), profile(), { dev: true, content });
    const records: TxRecord[] = [];
    a.onCommit((r) => records.push(r));
    const script: Command[] = [
      { type: "progression.grantCp", payload: { n: AS_THRESHOLDS[5]!, reason: "test" } },
      { type: "event.open", payload: { event: EVT, date: IN_2027, place: [{ ref: LEAFPILE, pos: [32, 0, 32], yaw: 0 }] } },
      { type: "economy.grant", payload: { id: TOKEN, n: 25, reason: "test" } },
      { type: "event.buy", payload: { event: EVT, item: PUMPKIN } },
      { type: "event.markTheme", payload: { key: event.weeklyTheme(content, IN_2027)!.key, date: IN_2027 } },
      { type: "event.close", payload: { event: EVT, date: AFTER_2027 } },
      { type: "economy.grant", payload: { id: TOKEN, n: 2, reason: "test" } },
    ];
    for (const c of script) {
      const r = a.dispatch(c);
      expect(r.ok, `${c.type} ${r.ok ? "" : r.code}`).toBe(true);
    }
    const b = new Store(createRegistry(), profile(), { dev: true, content });
    for (const rec of records) expect(b.replay(rec).ok, `seq ${rec.seq}`).toBe(true);
    expect(JSON.stringify(b.getRoot())).toBe(JSON.stringify(a.getRoot()));
    expect(SaveRoot.safeParse(a.getRoot()).success).toBe(true);
  });
});
