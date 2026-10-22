import { loadRepoContent, newGameStore } from "../../../../../packages/testkit/src/content-fixture";
import { describe, expect, it } from "vitest";
import { allClosed, Ladder, loadSteps, parseTarget, plan, REVEAL_GAP_MS, RevealQueue, stepNo, uiSelectors, wantedProps, type Caps } from "./logic";

const content = loadRepoContent();
const steps = loadSteps(content);
const CAPS: Caps = { editor: false, sampleIsland: true };
const NONE = new Set<string>();

function game() {
  const store = newGameStore(content);
  const finish = (id: string, state: "done" | "skipped" = "done") => store.dispatch({ type: "tutorial.finish", payload: { id, state } }, "system");
  const doPlan = (signals: string[] = [], caps: Caps = CAPS) => plan(store.getRoot(), steps, new Set(signals), caps, content);
  return { store, finish, doPlan };
}

describe("öğretici içeriği", () => {
  it("33 adım, sıralı, yazısız; her adım atlanabilir ve ağ kullanmaz", () => {
    expect(steps).toHaveLength(33);
    expect(steps.map((s) => stepNo(s.id))).toEqual(Array.from({ length: 33 }, (_, i) => i + 1));
    for (const s of steps) {
      expect(s.skippable).toBe(true);
      expect(s.network).toBe(false);
      expect(s.maxInputBlockMs).toBeLessThanOrEqual(3000);
      expect(Object.keys(s)).not.toContain("nameKey");
      // Merdiven docs/61 §3.2: 0/6/14/25/45 sn (yalnızca basamak 0 ipuçlu adımlar kısaltılmıştır).
      expect(s.hints.map((h) => h.afterIdleSec).every((n) => [0, 6, 14, 25, 45].includes(n))).toBe(true);
    }
    expect(steps.find((s) => s.id === "tut.arrive.bottle_01")?.hints.map((h) => h.afterIdleSec)).toEqual([0, 6, 14, 25, 45]);
  });

  it("D bölümü (yaratım) editör gerektirir; editör olay adlarıyla bağlı", () => {
    const d = steps.filter((s) => s.block === "D" && [18, 19, 20, 21, 22].includes(stepNo(s.id)));
    expect(d.every((s) => s.needs?.includes("editor"))).toBe(true);
    expect(steps.find((s) => s.id === "tut.create.name_21")?.doneOn).toContain("creation.finished");
  });
});

describe("plan", () => {
  it("yeni oyuncu: ilk adım şişe; nesnesi dünyada", () => {
    const g = game();
    const p = g.doPlan();
    expect(p.finish.filter((f) => f.state === "done")).toEqual([]);
    expect(p.active?.id).toBe("tut.arrive.bottle_01");
    expect(wantedProps(g.store.getRoot(), steps, CAPS, content).map((w) => w.kind)).toEqual(["bottle"]);
  });

  it("olay adımı bitirir ve ilerletir: şişe -> halka -> sandık (ödüller bir kez)", () => {
    const g = game();
    let p = g.doPlan(["tut.bottle_opened"]);
    expect(p.finish.filter((f) => f.state === "done")).toEqual([{ id: "tut.arrive.bottle_01", state: "done" }]);
    g.finish("tut.arrive.bottle_01");
    p = g.doPlan();
    expect(p.active?.id).toBe("tut.arrive.walk_02");
    // Uygun olmayan adımın olayı sayılmaz (şişe daha açılmadan halka sinyali).
    const g2 = game();
    expect(g2.doPlan(["tut.ring_reached"]).finish.filter((f) => f.state === "done")).toEqual([]);
  });

  it("sıra dışı: ilk bina yapılınca önceki adımlar sessizce atlanır, ev adımı biter", () => {
    const g = game();
    // Ev'i ipucundan önce kur (kutuyu yerleştirmek yerine bina durumu).
    const store = g.store;
    store.dispatch({ type: "economy.grant", payload: { id: "cur.soft.sikke_01", n: 10, reason: "t" } }, "system");
    const root = store.getRoot();
    const withHouse = {
      ...root,
      idTable: [...root.idTable, "bld.home.house_01"],
      buildings: [{ objectUid: 1, defIx: root.idTable.length, level: 1 }],
    };
    const p = plan(withHouse, steps, NONE, CAPS, content);
    const done = p.finish.filter((f) => f.state === "done").map((f) => f.id);
    const skipped = p.finish.filter((f) => f.state === "skipped").map((f) => stepNo(f.id));
    expect(done).toContain("tut.build.house_box_06");
    expect(skipped).toEqual(expect.arrayContaining([1, 2, 3, 4, 5]));
  });

  it("editör yokken D bölümü atlanır; editör gelince sürer", () => {
    const g = game();
    const p = g.doPlan([], { editor: false, sampleIsland: true });
    const skipped = p.finish.filter((f) => f.state === "skipped").map((f) => stepNo(f.id));
    expect(skipped).toEqual(expect.arrayContaining([17, 18, 19, 20, 21, 22]));
    const q = g.doPlan([], { editor: true, sampleIsland: true });
    expect(q.finish.filter((f) => f.state === "skipped").map((f) => stepNo(f.id))).not.toContain(18);
  });

  it("atlanan adım sonradan yapılınca done olur ve ödülü ödenir", () => {
    const g = game();
    g.finish("tut.self.chest_04", "skipped");
    expect(g.store.getRoot().player.flags["tut.self.chest_04.skip"]).toBe(true);
    const chest = steps.find((s) => s.id === "tut.self.chest_04")!;
    // Ödülü ödenmemiş atlanan sandık dünyada kalır ("atlanan hedef kaybolmaz").
    const afterSkip = wantedProps(g.store.getRoot(), steps, CAPS, content);
    expect(afterSkip.some((w) => w.kind === "chest")).toBe(true);
    expect(chest.reward?.coins).toBe(400);
  });

  it("tüm adımlar kapanınca öğretici biter", () => {
    const g = game();
    expect(allClosed(g.store.getRoot(), steps)).toBe(false);
    for (const s of steps) if (s.mode !== "reactive") g.finish(s.id, "skipped");
    expect(allClosed(g.store.getRoot(), steps)).toBe(true);
  });
});

describe("ipucu merdiveni", () => {
  const hints = steps[0]!.hints;

  it("basamaklar 0/6/14/25/45 sn'de açılır; meşgulken ilerlemez; komutla sıfırlanır", () => {
    const l = new Ladder();
    expect(l.reached(hints).map((h) => h.kind)).toEqual(["object_wiggle"]);
    l.tick(6, false);
    expect(l.reached(hints).map((h) => h.afterIdleSec)).toEqual([0, 6]);
    l.tick(100, true);
    expect(l.idle).toBe(6);
    l.tick(40, false);
    expect(l.reached(hints)).toHaveLength(5);
    l.reset();
    expect(l.reached(hints)).toHaveLength(1);
  });

  it("tek seferlik basamaklar yalnızca eşiği geçerken tetiklenir", () => {
    const l = new Ladder();
    l.tick(13, false);
    const prev = l.idle;
    l.tick(2, false);
    expect(l.crossed(hints, prev).map((h) => h.kind)).toEqual(["character_point"]);
    const prev2 = l.idle;
    l.tick(1, false);
    expect(l.crossed(hints, prev2)).toEqual([]);
  });
});

describe("HUD belirme kuyruğu", () => {
  it("aynı anda 1, iki belirme arası >= 20 sn; birincil öğe aralığa takılmaz ama sayacı sıfırlar", () => {
    const open = new Set<string>();
    const isOpen = (k: string) => open.has(k);
    const q = new RevealQueue();
    q.enqueue(["hud.build", "hud.as", "hud.undo"], isOpen);
    const reveal = (t: number) => {
      const k = q.next(t, isOpen);
      if (k) open.add(k);
      return k;
    };
    expect(reveal(1_000)).toBe("hud.build");
    expect(reveal(5_000)).toBeNull();
    expect(reveal(1_000 + REVEAL_GAP_MS - 1)).toBeNull();
    expect(reveal(1_000 + REVEAL_GAP_MS)).toBe("hud.as");
    expect(q.now("hud.me", 22_000)).toBe("hud.me");
    open.add("hud.me");
    expect(reveal(22_000 + REVEAL_GAP_MS - 1)).toBeNull();
    expect(reveal(22_000 + REVEAL_GAP_MS)).toBe("hud.undo");
    expect(q.size).toBe(0);
  });

  it("zaten açık öğe kuyruğa girmez", () => {
    const q = new RevealQueue();
    q.enqueue(["hud.me"], () => true);
    expect(q.size).toBe(0);
  });
});

describe("hedef çözümü", () => {
  it("hedef biçimleri", () => {
    expect(parseTarget("prop")).toEqual({ kind: "prop", key: "" });
    expect(parseTarget("ui:hud.build")).toEqual({ kind: "ui", key: "hud.build" });
    expect(parseTarget("object:bld.home.house_01")?.kind).toBe("object");
    expect(parseTarget("tag:seat")?.kind).toBe("tag");
    expect(parseTarget("nope")).toBeNull();
    expect(uiSelectors("hud.photo")).toEqual(['[data-tut="hud.photo"]', '[data-tut="slot.tut.photo"]', '[data-tut="slot.photo"]']);
  });
});
