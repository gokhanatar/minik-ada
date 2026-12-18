import { fundStore, loadRepoContent, newGameStore } from "@minik/testkit";
import { describe, expect, it } from "vitest";
import { drawIdea, EditorSession, kolayShelf, workshopMaxParts } from "./session";

/** İP-10 acceptance: the Easy Build session works with real content and core commands. */

const content = loadRepoContent();
const open = (maxParts = 40, opts: { cameraPos?: () => [number, number, number] } = {}) => {
  const store = newGameStore(content);
  fundStore(store);
  const s = EditorSession.open({ store, content, maxParts, ...opts });
  if (!s) throw new Error("oturum açılamadı");
  return { store, s };
};

describe("Kolay Yapı rafı ve bütçe", () => {
  it("raf yalnızca bedelsiz hazır boyları listeler", () => {
    const shelf = kolayShelf(content);
    expect(shelf.length).toBeGreaterThanOrEqual(12);
    for (const it of shelf) expect(content.get<{ free?: boolean }>(it.ref)?.free).toBe(true);
    expect(shelf.map((s) => s.key)).toContain("block");
  });

  it("bütçe Atölye seviyesinden gelir", () => {
    expect(workshopMaxParts(content, 1)).toBe(40);
    expect(workshopMaxParts(content, 2)).toBe(80);
    expect(workshopMaxParts(content, 5)).toBe(150);
  });
});

describe("Kolay Yapı oturumu", () => {
  it("yeni taslak açar; ikinci açılış aynı taslağa devam eder", () => {
    const { store, s } = open();
    const c = s.creation();
    expect(c.state).toBe("draft");
    expect(c.maxParts).toBe(40);
    const again = EditorSession.open({ store, content, maxParts: 40 })!;
    expect(again.id).toBe(s.id);
    expect(store.getRoot().creations).toHaveLength(1);
  });

  it("dokun-ekle: ilk parça zemine, ikinci üstüne takılır; yetim yok", () => {
    const { s } = open();
    expect(s.tapAdd("block")).toBe(true);
    expect(s.creation().parts[0]![3]).toBe(0);
    expect(s.tapAdd("block")).toBe(true);
    const c = s.creation();
    expect(c.parts).toHaveLength(2);
    expect(c.edges.length).toBeGreaterThan(0);
    expect(s.orphans()).toEqual([]);
    expect(s.view().canFinish).toBe(true);
    expect(s.selected).toBe(c.parts[1]![0]);
  });

  it("sürükle-bırak: soket yakalar, yakalamazsa zemine iner", () => {
    const { s } = open();
    s.tapAdd("block");
    const first = s.creation().parts[0]!;
    // Drop near the top of the first block: socket magnet.
    const near = s.previewAt({ key: "block" }, s.rawOf({ point: [first[2], 16, first[4]], normal: [0, 1, 0] }))!;
    expect(near.kind).toBe("socket");
    expect(near.xf.pos[1]).toBe(16);
    // A part dropped far away in the air falls to the ground.
    const far = s.previewAt({ key: "block" }, [20, 80, 20])!;
    expect(far.kind).not.toBe("socket");
    expect(far.xf.pos[1]).toBe(0);
    expect(s.addAt("block", far)).toBe(true);
    expect(s.orphans()).toEqual([]);
  });

  it("geri al / yinele: yalnızca bu oturumun adımları", () => {
    const { s } = open();
    expect(s.view().canUndo).toBe(false);
    s.tapAdd("block");
    s.tapAdd("block");
    expect(s.view().canUndo).toBe(true);
    expect(s.undo()).toBe(true);
    expect(s.creation().parts).toHaveLength(1);
    expect(s.view().canRedo).toBe(true);
    expect(s.redo()).toBe(true);
    expect(s.creation().parts).toHaveLength(2);
    s.undo();
    s.undo();
    expect(s.view().canUndo).toBe(false);
    expect(s.undo()).toBe(false);
    expect(s.creation().state).toBe("draft");
  });

  it("bütçe dolunca yeni parça sığmaz: kayıt değişmez, nudge artar", () => {
    const { s } = open(2);
    expect(s.tapAdd("block")).toBe(true);
    expect(s.tapAdd("block")).toBe(true);
    const n = s.view().nudge;
    expect(s.tapAdd("block")).toBe(false);
    expect(s.creation().parts).toHaveLength(2);
    expect(s.view().nudge).toBe(n + 1);
    expect(s.isFull()).toBe(true);
  });

  it("çevir ve boya seçili parçaya uygulanır; renk önce seçilirse sonraki parça o renkle gelir", () => {
    const { s } = open();
    s.paint(9);
    s.tapAdd("block");
    expect(s.creation().parts[0]![10]).toBe(9);
    expect(s.rotate()).toBe(true);
    expect(s.creation().parts[0]![5]).toBe(90);
    expect(s.paint(21)).toBe(true);
    expect(s.creation().parts[0]![10]).toBe(21);
    expect(s.view().color).toBe(21);
  });

  it("alttaki parça silinince üstteki mor (yetim); yere indir ve destek ekle düzeltir", () => {
    const { s } = open();
    s.tapAdd("block");
    s.tapAdd("block");
    const [bottom, top] = s.creation().parts;
    s.select(bottom![0]);
    expect(s.remove()).toBe(true);
    expect(s.orphans()).toEqual([top![0]]);
    expect(s.view().canFinish).toBe(false);
    expect(s.view().blocked).toBe("orphan");
    expect(s.dropToGround()).toBe(true);
    expect(s.orphans()).toEqual([]);
    // Add support: lift an orphan block into the air, add a pillar.
    const { s: s2 } = open();
    s2.tapAdd("block");
    s2.tapAdd("block");
    s2.select(s2.creation().parts[0]![0]);
    s2.remove();
    expect(s2.orphans()).toHaveLength(1);
    expect(s2.addSupport()).toBe(true);
    expect(s2.orphans()).toEqual([]);
  });

  it("Bitir: boşken uyur; bitince amblem yazılır ve yaratım biter", () => {
    const { store, s } = open();
    expect(s.view().blocked).toBe("empty");
    expect(s.finish(null)).toBeNull();
    for (let i = 0; i < 4; i++) s.tapAdd("block");
    const id = s.finish(["sun", "house", "heart"]);
    expect(id).toBe(s.id);
    const c = store.getRoot().creations.find((x) => x.id === id)!;
    expect(c.state).toBe("finished");
    expect(c.emblem).toHaveLength(3);
    expect(c.space).toBeDefined();
  });

  it("Bitir amblem seçilmediyse öneriyle tamamlanır", () => {
    const { store, s } = open();
    s.tapAdd("wall");
    s.tapAdd("gable");
    expect(s.suggest()).toHaveLength(3);
    expect(new Set(s.suggest()).size).toBe(3);
    expect(s.finish(null)).toBe(s.id);
    expect(store.getRoot().creations[0]!.emblem).toHaveLength(3);
  });

  it("Bitir bağlamı: Serbest Atölye'de CP/EP yok, adada var (docs/24 §3.2 kural 7)", () => {
    const run = (context?: "island" | "free") => {
      const store = newGameStore(content);
      fundStore(store);
      const s = EditorSession.open({ store, content, maxParts: 40, ...(context ? { context } : {}) })!;
      for (let i = 0; i < 4; i++) s.tapAdd("block");
      expect(s.finish(null)).toBe(s.id);
      return store.getRoot().islands[0]!.cp;
    };
    const base = run("free");
    expect(run()).toBeGreaterThan(base);
  });

  it("Serbest Atölye: görünüm işareti, malzeme ve CP değişmez; adada yeniden açıp bitirince ödül gelir", () => {
    const store = newGameStore(content);
    fundStore(store);
    const before = store.getRoot();
    const s = EditorSession.open({ store, content, maxParts: 40, context: "free" })!;
    expect(s.free).toBe(true);
    expect(s.view().free).toBe(true);
    for (let i = 0; i < 4; i++) s.tapAdd("block");
    expect(s.finish(null)).toBe(s.id);
    const after = store.getRoot();
    expect(after.islands[0]!.cp).toBe(before.islands[0]!.cp);
    expect(after.inventory).toEqual(before.inventory);
    // Moving to the island: reopening and finishing in the island context applies the rules.
    const isle = EditorSession.open({ store, content, maxParts: 40 }, { creation: s.id })!;
    expect(isle.free).toBe(false);
    expect(isle.view().free).toBe(false);
    expect(isle.finish(null)).toBe(s.id);
    expect(store.getRoot().islands[0]!.cp).toBeGreaterThan(before.islands[0]!.cp);
  });

  it("bitmiş yaratım yeniden açılır (creation.reopen)", () => {
    const { store, s } = open();
    s.tapAdd("block");
    s.finish(null);
    const again = EditorSession.open({ store, content, maxParts: 40 }, { creation: s.id })!;
    expect(again.id).toBe(s.id);
    expect(again.creation().state).toBe("draft");
  });
});

describe("İlham kartı", () => {
  it("tohumlu ve belirleyici; son kartlar art arda gelmez", () => {
    const keys = ["block", "wall", "gable", "post"];
    expect(drawIdea(7, 0, keys, [])).toEqual(drawIdea(7, 0, keys, []));
    const a = drawIdea(7, 1, keys, []);
    const again = drawIdea(7, 1, keys, [`${a.tone}/${a.part}/${a.topic}`]);
    expect(`${again.tone}/${again.part}/${again.topic}`).not.toBe(`${a.tone}/${a.part}/${a.topic}`);
  });

  it("oturumdan kart çekmek kayda dokunmaz", () => {
    const { store, s } = open();
    const before = store.getRoot();
    const card = s.drawIdea();
    expect(s.view().idea).toEqual(card);
    expect(store.getRoot()).toBe(before);
  });
});
