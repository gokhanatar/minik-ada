import { drawing } from "@minik/core";
import { fundStore, loadRepoContent, newGameStore } from "@minik/testkit";
import { describe, expect, it } from "vitest";
import { EditorSession } from "../editor/session";
import { BoardSession } from "./board";
import { EditorTools, fullShelf, MOTION_ID, mirrorTuple, onPlane, rotateAround, scaleStep } from "./tools";

/** İP-11 acceptance: Free/Master tools work with real content and core commands. */

const content = loadRepoContent();

function open(tier: "easy" | "free" | "master" = "free") {
  const store = newGameStore(content);
  fundStore(store);
  if (tier !== "easy") store.dispatch({ type: "settings.set", payload: { set: {}, tier } });
  const s = EditorSession.open({ store, content, maxParts: 80 });
  if (!s) throw new Error("oturum açılamadı");
  const reopened: number[] = [];
  const boards: number[] = [];
  const t = new EditorTools({ store, content, session: s, reopen: (id) => reopened.push(id), openBoard: (pid) => boards.push(pid) });
  return { store, s, t, reopened, boards };
}

/** Adds blocks one at a time on the ground (cells with no edge neighbor: no orphans/collisions). */
function addBlocks(s: EditorSession, n: number): number[] {
  const out: number[] = [];
  const key = s.shelf.find((x) => x.ref === "part.prim.block_01")!.key;
  for (let i = 0; i < n; i++) {
    const p = s.previewAt({ key }, [24 + (i % 4) * 32, 0, 24 + Math.floor(i / 4) * 32])!;
    const before = s.creation().nextPid;
    if (s.addAt(key, p)) out.push(before);
  }
  return out;
}

describe("saf yardımcılar", () => {
  it("ayna kutu merkezine göre; konum ve yaw aynalanır, iki kez aynalamak özgününe döner", () => {
    const t: [number, number, number, number, number, number, number, number, number, number, number, number, number, number, number] = [1, 0, 24, 0, 40, 90, 0, 4, 4, 4, 1, 1, 1, 0, 0];
    const m = mirrorTuple(t, "x", [128, 192, 128]);
    expect(m[2]).toBe(104);
    expect(m[5]).toBe(270);
    expect(mirrorTuple(m, "x", [128, 192, 128])).toEqual(t);
    expect(mirrorTuple(t, "z", [128, 192, 128])[4]).toBe(88);
    expect(onPlane([1, 0, 64, 0, 0, 0, 0, 4, 4, 4, 0, 0, 0, 0, 0], "x", [128, 192, 128])).toBe(true);
    expect(onPlane(t, "x", [128, 192, 128])).toBe(false);
  });

  it("döndürme çevresinde tamsayı kalır; 4 x 90 derece özgününe döner", () => {
    let p: [number, number] = [40, 20];
    for (let i = 0; i < 4; i++) p = rotateAround(p[0], p[1], 64, 64, 90);
    expect(p).toEqual([40, 20]);
  });

  it("ölçek sınıfları: FIXED değişmez, LIMITED tekdüze 3..6, FREE eksen eksen 1..12", () => {
    expect(scaleStep("FIXED", [4, 4, 4], "all", 1)).toBeNull();
    expect(scaleStep("LIMITED", [6, 6, 6], "all", 1)).toBeNull();
    expect(scaleStep("LIMITED", [4, 4, 4], "all", 1)).toEqual([5, 5, 5]);
    expect(scaleStep("FREE", [4, 4, 4], "x", 1)).toEqual([5, 4, 4]);
    expect(scaleStep("FREE", [12, 4, 4], "x", 1)).toBeNull();
  });
});

describe("kademe", () => {
  it("Serbest rafı tabela dahil tüm bedelsiz parçaları listeler; Kolay'a dönüş 16 boya iner", () => {
    const { t, s, store } = open("free");
    expect(s.shelf.length).toBe(fullShelf(content).length);
    // The sign is a special part: it enters the shelf once its recipe is learned.
    expect(s.shelf.map((x) => x.ref)).not.toContain("part.trim.sign_01");
    store.dispatch({ type: "craft.adjust", payload: { recipe: "rcp.part.trim_sign_01", copies: 0, learn: 1 } });
    t.applyTier("free");
    expect(s.shelf.map((x) => x.ref)).toContain("part.trim.sign_01");
    expect(s.groundNew).toBe(false);
    t.applyTier("easy");
    expect(s.shelf.length).toBeLessThanOrEqual(16);
    expect(s.groundNew).toBe(true);
  });

  it("Kolay kademede ileri durum sıfırlanır", () => {
    const { t } = open("master");
    t.setSym("x");
    t.setCut(40);
    t.applyTier("easy");
    expect(t.sym).toBe("off");
    expect(t.cut).toBe(100);
  });
});

describe("Serbest araçlar", () => {
  it("konum: seçili parça adım kadar kayar, tek geri al ile döner", () => {
    const { s, t } = open();
    const [pid] = addBlocks(s, 1);
    s.select(pid!);
    t.setStep(16);
    const before = s.creation().parts.find((x) => x[0] === pid)![2];
    expect(t.nudge("x", 1)).toBe(true);
    expect(s.creation().parts.find((x) => x[0] === pid)![2]).toBe(before + 16);
    expect(s.view().canUndo).toBe(true);
    s.undo();
    expect(s.creation().parts.find((x) => x[0] === pid)![2]).toBe(before);
  });

  it("konum: kutu dışına çıkan hareket reddedilir ve nudge artar", () => {
    const { s, t } = open();
    const [pid] = addBlocks(s, 1);
    s.select(pid!);
    t.setStep(16);
    const n = s.nudge;
    expect(t.nudge("y", -1)).toBe(false);
    expect(s.nudge).toBe(n + 1);
  });

  it("döndürme: 45 derecelik adım yaw'a eklenir", () => {
    const { s, t } = open();
    const [pid] = addBlocks(s, 1);
    s.select(pid!);
    t.setYawStep(45);
    expect(t.rotate(1)).toBe(true);
    expect(s.creation().parts.find((x) => x[0] === pid)![5]).toBe(45);
    expect(t.rotate(-1)).toBe(true);
    expect(s.creation().parts.find((x) => x[0] === pid)![5]).toBe(0);
  });

  it("ölçek: FREE blok büyür, FIXED duvar değişmez", () => {
    const { s, t } = open();
    const [pid] = addBlocks(s, 1);
    s.select(pid!);
    expect(t.scaleClass()).toBe("FREE");
    expect(t.scale(1)).toBe(true);
    expect(s.creation().parts.find((x) => x[0] === pid)![7]).toBe(5);
    s.addAt("part.wall.plain_01", s.previewAt({ key: "part.wall.plain_01" }, [100, 0, 100])!);
    const wall = s.creation().parts[s.creation().parts.length - 1]!;
    s.select(wall[0]);
    expect(t.scaleClass()).toBe("FIXED");
    expect(t.scale(1)).toBe(false);
  });

  it("çoğalt: yeni parça seçilir; ikiz yeri doluysa komşu hücreye", () => {
    const { s, t } = open();
    const [pid] = addBlocks(s, 1);
    s.select(pid!);
    expect(t.duplicate()).toBe(true);
    expect(s.creation().parts).toHaveLength(2);
    expect(s.selected).not.toBe(pid);
  });

  it("aynala: aynalı kopya kutu düzleminin öbür yanına gelir", () => {
    const { s, t } = open();
    const [pid] = addBlocks(s, 1);
    s.select(pid!);
    const x = s.creation().parts.find((p) => p[0] === pid)![2];
    expect(t.mirror("x", true)).toBe(true);
    const copy = s.creation().parts[s.creation().parts.length - 1]!;
    expect(copy[2]).toBe(128 - x);
    expect(s.creation().parts).toHaveLength(2);
  });

  it("grupla: çoklu seçim gruplanır; grup tek parça gibi taşınır; çözülünce ayrılır", () => {
    const { s, t } = open();
    const [a, b] = addBlocks(s, 2);
    s.select(null);
    t.setMulti(true);
    s.select(a!);
    t.observe();
    s.select(b!);
    t.observe();
    expect(t.multi.size).toBe(2);
    expect(t.canGroup()).toBe(true);
    expect(t.group()).toBe(true);
    expect(t.multi.size).toBe(0);
    s.select(a!);
    expect(t.targets().sort()).toEqual([a, b].sort());
    t.setStep(16);
    const ax = s.creation().parts.find((p) => p[0] === a)![2];
    const bx = s.creation().parts.find((p) => p[0] === b)![2];
    expect(t.nudge("x", 1)).toBe(true);
    expect(s.creation().parts.find((p) => p[0] === a)![2]).toBe(ax + 16);
    expect(s.creation().parts.find((p) => p[0] === b)![2]).toBe(bx + 16);
    expect(t.ungroup()).toBe(true);
    expect(t.targets()).toEqual([a]);
  });

  it("renk: seçili parça boyanır, kayıtlı paletle kaydedilir ve silinir (geri alınabilir)", () => {
    const { store, s, t } = open();
    const [pid] = addBlocks(s, 1);
    s.select(pid!);
    expect(t.paint(21)).toBe(true);
    expect(s.creation().parts.find((p) => p[0] === pid)![10]).toBe(21);
    t.mineAdd(21);
    t.mineAdd(5);
    expect(t.savePalette()).toBe(true);
    expect(store.getRoot().palettes).toHaveLength(1);
    expect(t.view().saved[0]).toEqual([21, 5]);
    t.mine = [];
    t.loadPalette(0);
    expect(t.mine).toEqual([21, 5]);
    expect(t.deletePalette(0)).toBe(true);
    expect(store.getRoot().palettes).toHaveLength(0);
    s.undo();
    expect(store.getRoot().palettes).toHaveLength(1);
  });

  it("damlalık: dokunulan parçanın rengi çalışma rengi olur", () => {
    const { s, t } = open();
    const [a, b] = addBlocks(s, 2);
    s.select(a!);
    t.paint(33);
    s.select(null);
    t.setDropper(true);
    s.select(a!);
    t.observe();
    expect(s.pendingColor).toBe(33);
    expect(t.mine).toContain(33);
    expect(t.dropper).toBe(false);
    void b;
  });

  it("şekil tutamaçları: uzat ve köşe yuvarlaklığı komutla değişir", () => {
    const { s, t } = open();
    s.addAt("part.floor.platform_01", s.previewAt({ key: "part.floor.platform_01" }, [40, 0, 40])!);
    const pid = s.creation().parts[0]![0];
    s.select(pid);
    const hs = t.handleViews();
    expect(hs.map((h) => h.kind)).toEqual(expect.arrayContaining(["length", "round"]));
    const len = hs.find((h) => h.kind === "length")!;
    expect(t.handle(len.id, 1)).toBe(true);
    expect(s.creation().partExtra[String(pid)]?.handles?.[len.id]).toBeDefined();
    const round = hs.find((h) => h.kind === "round")!;
    expect(t.handle(round.id, 1)).toBe(true);
  });
});

describe("Desen", () => {
  it("desen verilir, ayarlanır (boy, açı), geri alınır; yalnızca bir desen", () => {
    const { s, t, store } = open();
    const [pid] = addBlocks(s, 1);
    s.select(null);
    expect(t.canPattern()).toBe(false);
    s.select(pid!);
    expect(t.canPattern()).toBe(true);
    expect(t.setPattern({ kind: 2 })).toBe(true);
    const cur = () => t.patternOf(pid!)!;
    expect(cur()).toMatchObject({ kind: 2, ch: 0, size: 2, angle: 0 });
    expect(cur().color).not.toBe(store.getRoot().creations.find((c) => c.id === s.id)!.parts[0]![10]);
    expect(t.patternStep("size", 1)).toBe(true);
    expect(cur().size).toBe(3);
    expect(t.patternStep("angle", -1)).toBe(true);
    expect(cur().angle).toBe(3);
    expect(t.setPattern({ kind: 4 })).toBe(true);
    expect(cur()).toMatchObject({ kind: 4, size: 3, angle: 3 });
    expect(t.view().pattern?.kind).toBe(4);
    expect(t.setPattern(null)).toBe(true);
    expect(t.patternOf(pid!)).toBeNull();
    // No channel: on a single-channel part, ch 1 silently drops to 0 (not rejected).
    expect(t.setPattern({ kind: 1, ch: 2 })).toBe(true);
    expect(cur().ch).toBe(0);
  });

  it("çoklu seçimde hepsine aynı desen; aynı değer tekrarında hata vermez", () => {
    const { s, t } = open();
    const pids = addBlocks(s, 3);
    s.select(pids[0]!);
    t.setMulti(true);
    s.select(pids[1]!);
    expect(t.setPattern({ kind: 3 })).toBe(true);
    for (const pid of t.targets()) expect(t.patternOf(pid)?.kind).toBe(3);
    expect(t.setPattern({ kind: 3 })).toBe(false);
  });
});

describe("Canlandır", () => {
  it("dön takılır, sallan onun yerine geçer, tekrar dokununca çıkar", () => {
    const { s, t } = open();
    const [pid] = addBlocks(s, 1);
    s.select(pid!);
    expect(t.toggleMotion("spin")).toBe(true);
    expect(t.motionsOf(pid!)).toEqual(["spin"]);
    expect(t.movingCount()).toBe(1);
    expect(t.toggleMotion("sway")).toBe(true);
    expect(t.motionsOf(pid!)).toEqual(["sway"]);
    expect(t.toggleMotion("sway")).toBe(true);
    expect(t.motionsOf(pid!)).toEqual([]);
    expect(t.movingCount()).toBe(0);
    expect(MOTION_ID.bounce).toBe("beh.motion.bounce_01");
  });

  it("yanıp sön ve aç/kapa takılır: aç/kapa dokunmayla, hız ve genlik 1..3 arası adımlanır, yer değiştirince korunur", () => {
    const { s, t, store } = open();
    const [pid] = addBlocks(s, 1);
    s.select(pid!);
    expect(t.toggleMotion("toggle")).toBe(true);
    expect(t.motionsOf(pid!)).toEqual(["toggle"]);
    expect(store.getRoot().creations.find((c) => c.id === s.id)!.partExtra[String(pid)]?.behaviors?.[0]?.trigger).toBe("tap");
    expect(t.motionParams(pid!)).toEqual({ speed: 2, amp: 2 });
    expect(t.setMotionParam("amp", 1)).toBe(true);
    expect(t.setMotionParam("amp", 1)).toBe(false);
    expect(t.motionParams(pid!)).toEqual({ speed: 2, amp: 3 });
    expect(t.setMotionParam("speed", -1)).toBe(true);
    expect(t.setMotionParam("speed", -1)).toBe(false);
    // Switching to another motion carries over speed/amplitude; the trigger reverts to the kind's rule.
    expect(t.toggleMotion("blink")).toBe(true);
    expect(t.motionsOf(pid!)).toEqual(["blink"]);
    expect(t.motionParams(pid!)).toEqual({ speed: 1, amp: 3 });
    expect(t.motionsFull(pid!)[0]!.trigger).toBe("always");
  });

  it("en çok 8 hareketli parça: dokuzuncu reddedilir", () => {
    const { s, t } = open();
    const pids = addBlocks(s, 9);
    for (let i = 0; i < 8; i++) {
      s.select(pids[i]!);
      expect(t.toggleMotion("bounce")).toBe(true);
    }
    s.select(pids[8]!);
    const n = s.nudge;
    expect(t.toggleMotion("bounce")).toBe(false);
    expect(s.nudge).toBe(n + 1);
    expect(t.movingCount()).toBe(8);
  });
});

describe("Usta araçları", () => {
  it("simetri: editörden eklenen parçanın ikizi eklenir; araç hareketi ikizi de taşır", () => {
    const { s, t } = open("master");
    t.setSym("x");
    const [pid] = addBlocks(s, 1);
    t.onStore();
    expect(s.creation().parts).toHaveLength(2);
    const [a, b] = s.creation().parts;
    expect(a![2] + b![2]).toBe(128);
    s.select(pid!);
    t.setStep(16);
    expect(t.nudge("x", 1)).toBe(true);
    const [a2, b2] = s.creation().parts;
    expect(a2![2] + b2![2]).toBe(128);
    // A single undo reverts the motion (together with its twin).
    s.undo();
    const [a3, b3] = s.creation().parts;
    expect(a3![2] + b3![2]).toBe(128);
    expect(a3![2]).toBe(a![2]);
  });

  it("simetri yalnızca Usta kademesinde", () => {
    const { t } = open("free");
    t.setSym("x");
    expect(t.sym).toBe("off");
  });

  it("kat kesiti sınırları", () => {
    const { t } = open("master");
    t.setCut(-5);
    expect(t.cut).toBe(0);
    t.setCut(140);
    expect(t.cut).toBe(100);
  });
});

describe("Resim Tahtası", () => {
  it("çizim tabelaya basılır (tek geri al), vazgeç hiçbir şey yazmaz", () => {
    const { store, s, t } = open();
    store.dispatch({ type: "craft.adjust", payload: { recipe: "rcp.part.trim_sign_01", copies: 0, learn: 1 } });
    t.applyTier("free");
    s.addAt("part.trim.sign_01", s.previewAt({ key: "part.trim.sign_01" }, [40, 0, 40])!);
    const pid = s.creation().parts[0]![0];
    s.select(pid);
    expect(t.canPrint()).toBe(true);
    t.openBoard();
    const target = { creation: s.id, pid };
    // Cancel: the session is discarded, the save does not change.
    const before = store.getRoot();
    const b0 = new BoardSession(store, target, null);
    b0.color = 9;
    b0.stroke([[10, 10], [30, 30]], true);
    expect(store.getRoot()).toBe(before);
    // OK.
    const b = new BoardSession(store, target, null);
    b.color = 9;
    b.sym = 1;
    b.stroke([[10, 10], [30, 10]], true);
    expect(b.view().canUndo).toBe(true);
    expect(b.commit()).toBe(true);
    const root = store.getRoot();
    expect(root.drawings).toHaveLength(1);
    const c = root.creations.find((x) => x.id === s.id)!;
    expect(c.partExtra[String(pid)]?.drawingId).toBe(root.drawings[0]!.id);
    expect(t.printPixels(pid)).not.toBeNull();
    expect(t.view().print).not.toBeNull();
    s.undo();
    expect(store.getRoot().drawings).toHaveLength(0);
    expect(store.getRoot().creations.find((x) => x.id === s.id)!.partExtra[String(pid)]?.drawingId).toBeUndefined();
  });

  it("tahta içi geri al, simetri, damga, kova, silgi", () => {
    const { store, s } = open();
    const b = new BoardSession(store, { creation: s.id, pid: 1 }, null);
    b.color = 9;
    b.stroke([[5, 5]], true);
    expect(b.pixels[5 * 64 + 5]).toBe(9);
    b.sym = 1;
    b.stroke([[10, 20]], true);
    expect(b.pixels[20 * 64 + 10]).toBe(9);
    expect(b.pixels[20 * 64 + 53]).toBe(9);
    b.undo();
    expect(b.pixels[20 * 64 + 10]).toBe(-1);
    b.sym = 0;
    b.tool = "stamp";
    b.stamp = 4;
    b.stroke([[32, 32]], true);
    expect(b.pixels[32 * 64 + 32]).toBe(9);
    b.tool = "eraser";
    b.size = 2;
    b.stroke([[32, 32]], true);
    expect(b.pixels[32 * 64 + 32]).toBe(-1);
    b.tool = "fill";
    b.color = 21;
    b.stroke([[60, 60]], true);
    expect(b.pixels[60 * 64 + 60]).toBe(21);
    expect(b.view().usedColors).toBeGreaterThan(1);
    b.clear();
    expect(b.isEmpty()).toBe(true);
    expect(b.commit()).toBe(true);
    expect(store.getRoot().drawings).toHaveLength(0);
  });

  it("sayısal olmayan nokta vuruşa girmez (Bresenham sonsuz döngüsü yok)", () => {
    const { store, s } = open();
    const b = new BoardSession(store, { creation: s.id, pid: 1 }, null);
    b.color = 9;
    b.stroke([[Number.NaN, 5], [10, Number.POSITIVE_INFINITY]], true);
    expect(b.isEmpty()).toBe(true);
    b.stroke([[4, 4], [Number.NaN, 5], [8, 8]], true);
    expect(b.pixels[4 * 64 + 4]).toBe(9);
    expect(b.pixels[8 * 64 + 8]).toBe(9);
  });

  it("16. renk reddedilir: en çok 15 renk", () => {
    const { store, s } = open();
    const b = new BoardSession(store, { creation: s.id, pid: 1 }, null);
    for (let c = 0; c < 15; c++) {
      b.color = c;
      b.stroke([[c * 4, 2]], true);
    }
    expect(b.view().usedColors).toBe(15);
    b.color = 40;
    b.stroke([[2, 30]], true);
    expect(b.view().usedColors).toBe(15);
    expect(b.pixels[30 * 64 + 2]).toBe(-1);
    expect(drawing.colorsOf(b.pixels)).toHaveLength(15);
  });
});

describe("plan rafı ve aç-ve-değiştir", () => {
  it("kaydet, sil, yeniden kur: yeni taslak açılır, özgün taslak durur", () => {
    const { store, s, t, reopened } = open();
    addBlocks(s, 3);
    expect(t.view().canSavePlan).toBe(true);
    expect(t.savePlan()).toBe(true);
    expect(store.getRoot().blueprints).toHaveLength(1);
    expect(t.view().plans).toHaveLength(1);
    const planId = store.getRoot().blueprints[0]!.id;
    expect(t.deletePlan(planId)).toBe(true);
    expect(store.getRoot().blueprints).toHaveLength(0);
    // Blueprint shelf operations are on the island stack: deletion is undone from there.
    expect(store.dispatch({ type: "history.undo", payload: { stack: "island" } }).ok).toBe(true);
    expect(store.getRoot().blueprints).toHaveLength(1);
    const before = store.getRoot().creations.length;
    expect(t.buildPlan(planId)).toBe(true);
    expect(store.getRoot().creations.length).toBe(before + 1);
    const made = store.getRoot().creations[store.getRoot().creations.length - 1]!;
    expect(made.parts).toHaveLength(3);
    expect(made.state).toBe("draft");
    expect(reopened).toEqual([made.id]);
  });

  it("bitmiş yaratım listede görünür; aç editörü o yaratıma yönlendirir; modül olarak eklenir", () => {
    const { store, s, t, reopened } = open("master");
    addBlocks(s, 2);
    expect(s.finish(null)).toBe(s.id);
    // Open a new draft.
    const s2 = EditorSession.open({ store, content, maxParts: 80 })!;
    expect(s2.id).not.toBe(s.id);
    const t2 = new EditorTools({ store, content, session: s2, reopen: (id) => reopened.push(id), openBoard: () => undefined });
    expect(t2.view().creations.map((c) => c.id)).toContain(s.id);
    t2.openCreation(s.id);
    expect(reopened).toContain(s.id);
    expect(t2.addModule(s.id)).toBe(true);
    expect(s2.creation().parts.some((p) => p[1] === -s.id)).toBe(true);
    void t;
  });
});
