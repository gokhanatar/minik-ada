import type { DomainEvent } from "@minik/core";
import { describe, expect, it } from "vitest";
import type { DuckKind } from "../buses";
import type { CueId, CueParams } from "../synth/cues";
import { AudioDirector, BURST_MAX, PlacementLadder, resourceMaterial, STATUS_CUE, StatusGate, VariantCycler, type AudioSink, type PlayRequest } from "./director";

interface Played {
  id: CueId;
  params: CueParams;
  opts: PlayRequest | undefined;
}

function harness(defs: Record<string, { material?: string; sizeClass?: string; kind?: string }> = {}) {
  const played: Played[] = [];
  const ducks: Array<[DuckKind, number]> = [];
  const sink: AudioSink = {
    play: (id, params, opts) => played.push({ id, params, opts }),
    duck: (k, h) => ducks.push([k, h]),
  };
  let now = 0;
  const uidRefs = new Map<number, string>();
  const d = new AudioDirector(sink, { ref: (r) => defs[r], refOfUid: (u) => uidRefs.get(u) }, () => now);
  return {
    d,
    played,
    ducks,
    uidRefs,
    at(t: number) {
      now = t;
    },
    ids: () => played.map((p) => p.id),
  };
}

const placed = (ref: string, uid = 1): DomainEvent => ({ type: "island.objectPlaced", data: { uid, ref, island: 0 } });
const DEFS = {
  "deco.prop.crate_01": { material: "wood", sizeClass: "small" },
  "deco.nature.rock_01": { material: "stone", sizeClass: "small" },
  "deco.water.well_01": { material: "stone", sizeClass: "large" },
  "bld.home.house_01": { material: "wood", sizeClass: "large", kind: "building" },
};

describe("olay -> ses eşlemesi", () => {
  it("tahta nesne yerleştirme -> malzemeli 'bırak' sesi (malzeme, boyut, varyant, dizi basamağı)", () => {
    const h = harness(DEFS);
    h.d.handleTx([placed("deco.prop.crate_01"), { type: "economy.spent", data: { id: "res.raw.wood_01", n: 2 } }, { type: "progression.cpGained", data: { n: 2, cp: 2 } }], "player");
    expect(h.played).toEqual([{ id: "build.place", params: { material: "wood", size: "small", variant: 0, ladderStep: 1 }, opts: undefined }]);
  });

  it("bina boyutu 'building', bilinmeyen nesne 'toy' malzemesi", () => {
    const h = harness(DEFS);
    h.d.handleTx([placed("bld.home.house_01")], "player");
    h.at(5);
    h.d.handleTx([placed("unknown.thing_01")], "player");
    expect(h.played[0]!.params).toMatchObject({ material: "wood", size: "building" });
    expect(h.played[1]!.params).toMatchObject({ material: "toy", size: "medium" });
  });

  it("art arda 5 yerleştirme -> tırmanan dizi 1..5; 1.5 sn ara verilince sıfırlanır", () => {
    const h = harness(DEFS);
    [0, 0.5, 1.0, 1.4, 2.0].forEach((t) => {
      h.at(t);
      h.d.handleTx([placed("deco.nature.rock_01")], "player");
    });
    expect(h.played.map((p) => p.params.ladderStep)).toEqual([1, 2, 3, 4, 5]);
    h.at(4);
    h.d.handleTx([placed("deco.nature.rock_01")], "player");
    expect(h.played[5]!.params.ladderStep).toBe(1);
  });

  it("varyantlar sırayla döner; art arda aynı varyant yok", () => {
    const h = harness(DEFS);
    for (let i = 0; i < 6; i++) {
      h.at(i * 3);
      h.d.handleTx([placed("deco.prop.crate_01")], "player");
    }
    expect(h.played.map((p) => p.params.variant)).toEqual([0, 1, 2, 3, 0, 1]);
  });

  it("yeniden oynatma ve içe aktarma kökenli olaylar sessiz", () => {
    const h = harness(DEFS);
    h.d.handleTx([placed("deco.prop.crate_01")], "replay");
    h.d.handleTx([placed("deco.prop.crate_01")], "import");
    h.d.handleTx([{ type: "progression.levelUp", data: { n: 2, cp: 10 } }], "replay");
    expect(h.played).toHaveLength(0);
    expect(h.ducks).toHaveLength(0);
  });

  it("geri al / yinele: yalnız 'vup'; nesne ve iade sesleri çalmaz", () => {
    const h = harness(DEFS);
    h.d.handleTx([{ type: "island.objectsRemoved", data: { uids: [1], island: 0, mode: "undo" } }, { type: "economy.granted", data: { id: "res.raw.wood_01", n: 2 } }], "player", "undo");
    h.d.handleTx([placed("deco.prop.crate_01")], "player", "redo");
    expect(h.ids()).toEqual(["build.undo", "build.redo"]);
  });

  it("sakla -> kutu sesi, sil -> puf; iade edilen malzeme ödül sesi çalmaz", () => {
    const h = harness(DEFS);
    h.d.handleTx([{ type: "island.objectsRemoved", data: { uids: [1], island: 0, mode: "store" } }, { type: "economy.granted", data: { id: "res.raw.wood_01", n: 2 } }], "player");
    h.d.handleTx([{ type: "island.objectsRemoved", data: { uids: [2], island: 0, mode: "trash" } }], "player");
    expect(h.ids()).toEqual(["build.store", "build.trash"]);
  });

  it("toplama: odun / taş ayrı sesler; para kazanımı yükselen ödül dizisi", () => {
    const h = harness();
    h.d.handleTx([{ type: "economy.granted", data: { id: "res.raw.wood_01", n: 3 } }], "player");
    h.d.handleTx([{ type: "economy.granted", data: { id: "res.raw.stone_01", n: 3 } }], "player");
    h.d.handleTx([{ type: "economy.granted", data: { id: "res.raw.clay_01", n: 3 } }], "player");
    h.d.handleTx([{ type: "economy.granted", data: { id: "cur.soft.sikke_01", n: 100 } }], "debug");
    expect(h.ids()).toEqual(["env.gather_wood", "env.gather_stone", "env.gather", "ui.reward"]);
    expect(h.played[2]!.params.material).toBe("clay");
    expect(h.played[3]!.params.amount).toBe(100);
    expect(resourceMaterial("res.proc.plank_01")).toBe("wood_gather");
    expect(resourceMaterial("res.proc.brick_01")).toBe("stone_gather");
    expect(resourceMaterial("res.proc.cloth_01")).toBe("fabric");
  });

  it("seviye atlama -> kutlama + kâğıt konfeti + müzik kısma", () => {
    const h = harness();
    h.d.handleTx([{ type: "progression.cpGained", data: { n: 5, cp: 10 } }, { type: "progression.levelUp", data: { n: 2, cp: 10 } }], "player");
    expect(h.ids()).toEqual(["event.level_up", "event.confetti"]);
    expect(h.played[1]!.opts?.delay).toBeGreaterThan(0);
    expect(h.ducks[0]![0]).toBe("celebration");
  });

  it("taşıma -> nesnenin malzemesiyle 'bırak'", () => {
    const h = harness(DEFS);
    h.uidRefs.set(7, "deco.nature.rock_01");
    h.d.handleTx([{ type: "island.objectsMoved", data: { uids: [7], island: 0 } }], "player");
    expect(h.played[0]).toMatchObject({ id: "build.place", params: { material: "stone" } });
  });

  it("toplu işlem: en çok 6 ses, 40 ms arayla + kapanış sesi", () => {
    const h = harness(DEFS);
    h.d.handleTx(Array.from({ length: 20 }, (_x, i) => placed("deco.prop.crate_01", i + 1)), "player");
    const places = h.played.filter((p) => p.id === "build.place");
    expect(places).toHaveLength(BURST_MAX);
    expect(places.map((p) => p.opts?.delay)).toEqual([0, 0.04, 0.08, 0.12, 0.16, 0.2].map((x) => expect.closeTo(x, 6)));
    expect(h.played[h.played.length - 1]!.id).toBe("ui.confirm");
  });

  it("bilinmeyen olaylar sessiz", () => {
    const h = harness();
    h.d.handleTx([{ type: "wallet.pearlsSpent", data: { n: 1 } }, { type: "economy.spent", data: { id: "cur.soft.sikke_01", n: 5 } }], "player");
    expect(h.played).toHaveLength(0);
  });
});

describe("doğrulayıcı durum sesleri", () => {
  it("10 durumun her biri ayrı ses olayına eşlenir", () => {
    expect(new Set(Object.values(STATUS_CUE)).size).toBe(10);
  });

  it("durum değiştiğinde bir kez; aynı durumda yinelenmez; 1.2 sn kuralı; onay denemesinde yeniden", () => {
    const h = harness();
    h.at(0);
    h.d.ghostStatus("VALID");
    h.at(0.1);
    h.d.ghostStatus("VALID");
    h.at(0.2);
    h.d.ghostStatus("INTERSECTING");
    h.at(0.4);
    h.d.ghostStatus("INTERSECTING");
    h.at(0.5);
    h.d.ghostStatus("VALID");
    h.at(0.6);
    h.d.ghostStatus("INTERSECTING");
    expect(h.ids()).toEqual(["state.valid", "state.intersecting"]);
    h.at(2.0);
    h.d.ghostStatus("INTERSECTING", true);
    expect(h.ids()).toEqual(["state.valid", "state.intersecting", "state.intersecting"]);
  });

  it("reddedilen komut: durum kodu -> durum sesi; diğerleri -> yumuşak 'olmadı'", () => {
    const h = harness();
    h.d.rejected("OCCUPIED");
    h.d.rejected("budget_full");
    expect(h.ids()).toEqual(["state.occupied", "ui.denied"]);
  });

  it("kapı / dizi / varyant yardımcıları", () => {
    const g = new StatusGate();
    expect(g.pass("FLOATING", 0)).toBe(true);
    expect(g.pass("FLOATING", 5)).toBe(false);
    const l = new PlacementLadder();
    expect([0, 1, 2, 3, 4, 5, 6, 7, 8, 9].map((i) => l.next(i * 0.2))).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 8, 8]);
    const v = new VariantCycler();
    expect([v.take("a"), v.take("a"), v.take("b"), v.take("a")]).toEqual([0, 1, 0, 2]);
  });

  it("mırıltı müziği kısar ve karakter yolunda çalar", () => {
    const h = harness();
    h.d.murmur(184467, "greet", 5, 1, "child");
    expect(h.played[0]).toMatchObject({ id: "char.murmur", params: { voiceSeed: 184467, emotion: "greet", voiceKind: "child" } });
    expect(h.ducks[0]![0]).toBe("murmur");
  });
});
