import { SaveRoot, type Creation } from "@minik/schema";
import { describe, expect, it } from "vitest";
import type { Store } from "../../state/store";
import { decodePayload, encodePayload } from "../../save/codec";
import { creationHealth, creationSpace, creationSupport, flattenCreation } from ".";
import { BALLOON, BLOCK, fakeContent, FLAG_PART, PANEL, PLATFORM, POST, testStore } from "./test-content";

type V = [number, number, number];

const content = fakeContent();
const cr = (s: Store, id: number): Creation => s.getRoot().creations.find((c) => c.id === id)!;
const create = (s: Store, maxParts = 150): number => {
  const r = s.dispatch({ type: "creation.create", payload: { maxParts } });
  if (!r.ok) throw new Error(r.code);
  return s.getRoot().creations[s.getRoot().creations.length - 1]!.id;
};
const add = (s: Store, creation: number, ref: string, pos: V, extra: Record<string, unknown> = {}) => s.dispatch({ type: "creation.addPart", payload: { creation, ref, pos, yaw: 0, ...extra } });
const must = (r: ReturnType<Store["dispatch"]>) => {
  if (!r.ok) throw new Error(`${r.code} ${r.reasons.join(",")}`);
  return r;
};
const undo = (s: Store) => s.dispatch({ type: "history.undo", payload: { stack: "editor" } });
const redo = (s: Store) => s.dispatch({ type: "history.redo", payload: { stack: "editor" } });

describe("yaratım: ekleme, destek, bütçe", () => {
  it("zemindeki parça desteklidir; üst üste yığın; havadaki parça FLOATING ile reddedilir", () => {
    const s = testStore(content);
    const id = create(s);
    must(add(s, id, BLOCK, [64, 0, 64]));
    must(add(s, id, BLOCK, [64, 16, 64]));
    expect(cr(s, id).grounded).toEqual([1]);
    expect(cr(s, id).unsupported).toEqual([]);
    const before = s.getState();
    const r = add(s, id, BLOCK, [20, 60, 20]);
    expect(r.ok === false && r.code).toBe("FLOATING");
    expect(s.getState()).toBe(before);
  });

  it("yalnızca kenarından değen parça bağlı değildir; yüz teması bağdır", () => {
    const s = testStore(content);
    const id = create(s);
    must(add(s, id, BLOCK, [64, 0, 64]));
    // Diagonal neighbor, one floor up: edge contact only -> degree 0 -> FLOATING.
    const corner = add(s, id, BLOCK, [80, 16, 80]);
    expect(corner.ok === false && corner.code).toBe("FLOATING");
    // Cantilever side by side with the block above (face contact): valid.
    must(add(s, id, BLOCK, [64, 16, 64]));
    must(add(s, id, BLOCK, [80, 16, 64]));
    expect(cr(s, id).parts).toHaveLength(3);
  });

  it("silmede kopan parçalar düşmez: yerinde kalır, UNSUPPORTED işaretlenir; Bitir reddedilir; geri al döndürür", () => {
    const s = testStore(content);
    const id = create(s);
    must(add(s, id, BLOCK, [64, 0, 64]));
    must(add(s, id, BLOCK, [64, 16, 64]));
    must(add(s, id, BLOCK, [80, 16, 64]));
    must(s.dispatch({ type: "creation.removeParts", payload: { creation: id, pids: [1] } }));
    const c = cr(s, id);
    expect(c.parts.map((t) => t[0])).toEqual([2, 3]);
    expect(c.parts.map((t) => [t[2], t[3], t[4]])).toEqual([
      [64, 16, 64],
      [80, 16, 64],
    ]);
    expect(c.unsupported).toEqual([2, 3]);
    expect(creationSupport(s.getRoot(), content, c).get(2)).toBe("UNSUPPORTED");
    const f = s.dispatch({ type: "creation.finish", payload: { creation: id } });
    expect(f.ok === false && f.code).toBe("UNSUPPORTED");
    must(undo(s));
    expect(cr(s, id).unsupported).toEqual([]);
    must(s.dispatch({ type: "creation.finish", payload: { creation: id } }));
    expect(cr(s, id).state).toBe("finished");
  });

  it("selfSupported balon köktür; ona asılan parça desteklidir", () => {
    const s = testStore(content);
    const id = create(s);
    must(add(s, id, BALLOON, [64, 100, 64]));
    must(add(s, id, BLOCK, [64, 84, 64]));
    expect(cr(s, id).unsupported).toEqual([]);
    expect(cr(s, id).grounded).toEqual([]);
  });

  it("parça bütçesi maxParts ile; boyut kutusu dışı OUTSIDE_ISLAND; zemin altı INTERSECTING", () => {
    const s = testStore(content);
    const id = create(s, 2);
    must(add(s, id, BLOCK, [8, 0, 8]));
    must(add(s, id, BLOCK, [24, 0, 8]));
    const r = add(s, id, BLOCK, [40, 0, 8]);
    expect(r.ok === false && r.code).toBe("budget_full");
    const s2 = testStore(content);
    const id2 = create(s2);
    const out = add(s2, id2, BLOCK, [125, 0, 64]);
    expect(out.ok === false && out.code).toBe("OUTSIDE_ISLAND");
    const low = add(s2, id2, BLOCK, [64, -4, 64]);
    expect(low.ok === false && low.code).toBe("INTERSECTING");
  });

  it("sayısal denetim: FIXED ölçek, tilt yalnız ilkel parçada, yaw adımı", () => {
    const s = testStore(content);
    const id = create(s);
    expect((add(s, id, POST, [64, 0, 64], { scale: [5, 5, 5] }) as { code?: string }).code).toBe("INVALID_INPUT");
    expect((add(s, id, POST, [64, 0, 64], { tilt: 2 }) as { code?: string }).code).toBe("INVALID_INPUT");
    expect((add(s, id, PLATFORM, [64, 0, 64], { yaw: 45 }) as { code?: string }).code).toBe("INVALID_INPUT");
    must(add(s, id, BLOCK, [64, 0, 64], { tilt: 2, scale: [4, 8, 4] }));
  });
});

describe("yaratım: düzenleme komutları ve geri al", () => {
  it("toplu mutlak taşıma tek adım; geri al/yinele; destek şartı taşınan parçaya", () => {
    const s = testStore(content);
    const id = create(s);
    must(add(s, id, BLOCK, [16, 0, 16]));
    must(add(s, id, BLOCK, [16, 16, 16]));
    must(
      s.dispatch({
        type: "creation.transformParts",
        payload: {
          creation: id,
          moves: [
            [1, 48, 0, 48, 90, 0, 4, 4, 4],
            [2, 48, 16, 48, 90, 0, 4, 4, 4],
          ],
        },
      }),
    );
    expect(cr(s, id).parts.map((t) => [t[2], t[5]])).toEqual([
      [48, 90],
      [48, 90],
    ]);
    const bad = s.dispatch({ type: "creation.transformParts", payload: { creation: id, moves: [[2, 100, 60, 100, 0, 0, 4, 4, 4]] } });
    expect(bad.ok === false && bad.code).toBe("FLOATING");
    must(undo(s));
    expect(cr(s, id).parts.map((t) => t[2])).toEqual([16, 16]);
    must(redo(s));
    expect(cr(s, id).parts.map((t) => t[2])).toEqual([48, 48]);
  });

  it("undo(do(s)) = s: rastgele olmayan uzun dizi tamamen geri alınınca yaratım ilk haline döner", () => {
    const s = testStore(content);
    const id = create(s);
    const initial = JSON.stringify(cr(s, id));
    const steps: Array<() => unknown> = [
      () => must(add(s, id, BLOCK, [64, 0, 64])),
      () => must(add(s, id, POST, [80, 0, 64])),
      () => must(add(s, id, PANEL, [64, 16, 64])),
      () => must(s.dispatch({ type: "creation.setColor", payload: { creation: id, items: [[1, 0, 40], [3, 1, 12]] } })),
      () => must(s.dispatch({ type: "creation.setHandle", payload: { creation: id, pid: 2, handle: "H", value: 64 } })),
      () => must(s.dispatch({ type: "creation.group", payload: { creation: id, pids: [1, 3] } })),
      () => must(s.dispatch({ type: "creation.attachBehavior", payload: { creation: id, pid: 3, behavior: "beh.motion.spin_01", params: { speed: 1 } } })),
      () => must(s.dispatch({ type: "creation.duplicateParts", payload: { creation: id, pids: [1], offset: [-16, 0, 0] } })),
      () => must(s.dispatch({ type: "creation.mirrorParts", payload: { creation: id, pids: [1, 4], axis: "x", copy: true } })),
      () => must(s.dispatch({ type: "creation.removeParts", payload: { creation: id, pids: [1] } })),
      () => must(s.dispatch({ type: "creation.rename", payload: { creation: id, name: "  Rüya   Fenerim ", emblem: ["emb.nature.sea_01", "emb.build.tower_01", "emb.sky.star_01"] } })),
      () => must(s.dispatch({ type: "creation.ungroup", payload: { creation: id, group: 1 } })),
    ];
    const snaps: string[] = [initial];
    for (const st of steps) {
      st();
      snaps.push(JSON.stringify(cr(s, id)));
    }
    expect(cr(s, id).name).toBe("Rüya Fenerim");
    for (let i = steps.length - 1; i >= 0; i--) {
      must(undo(s));
      expect(JSON.stringify(cr(s, id))).toBe(snaps[i]);
    }
    for (let i = 1; i <= steps.length; i++) {
      must(redo(s));
      expect(JSON.stringify(cr(s, id))).toBe(snaps[i]);
    }
  });

  it("şekil tutamacı: aralık ve adım; uzayan direk üst soketini taşır", () => {
    const s = testStore(content);
    const id = create(s);
    must(add(s, id, POST, [64, 0, 64]));
    expect((s.dispatch({ type: "creation.setHandle", payload: { creation: id, pid: 1, handle: "H", value: 30 } }) as { code?: string }).code).toBe("bad_handle_value");
    expect((s.dispatch({ type: "creation.setHandle", payload: { creation: id, pid: 1, handle: "H", value: 100 } }) as { code?: string }).code).toBe("bad_handle_value");
    expect((s.dispatch({ type: "creation.setHandle", payload: { creation: id, pid: 1, handle: "X", value: 4 } }) as { code?: string }).code).toBe("unknown_handle");
    must(s.dispatch({ type: "creation.setHandle", payload: { creation: id, pid: 1, handle: "H", value: 64 } }));
    expect(cr(s, id).partExtra["1"]).toEqual({ handles: { H: 64 } });
    // Block on top of a 64 U tall post: contact.
    must(add(s, id, BLOCK, [64, 64, 64]));
    must(s.dispatch({ type: "creation.setHandle", payload: { creation: id, pid: 1, handle: "H", value: null } }));
    expect(cr(s, id).partExtra["1"]).toBeUndefined();
    expect(cr(s, id).floating).toEqual([2]);
  });

  it("Canlandır: hareketli parça sınırı 8; ayır bayrağı temizler", () => {
    const s = testStore(content);
    const id = create(s);
    for (let i = 0; i < 9; i++) must(add(s, id, BLOCK, [8 + i * 13, 0, 8]));
    for (let pid = 1; pid <= 8; pid++) must(s.dispatch({ type: "creation.attachBehavior", payload: { creation: id, pid, behavior: "beh.motion.spin_01" } }));
    const r = s.dispatch({ type: "creation.attachBehavior", payload: { creation: id, pid: 9, behavior: "beh.motion.spin_01" } });
    expect(r.ok === false && r.code).toBe("moving_full");
    expect((s.dispatch({ type: "creation.attachBehavior", payload: { creation: id, pid: 1, behavior: "beh.motion.spin_01", params: { speed: 9 } } }) as { code?: string }).code).toBe("bad_param");
    must(s.dispatch({ type: "creation.detachBehavior", payload: { creation: id, pid: 1, behavior: "beh.motion.spin_01" } }));
    expect(cr(s, id).parts[0]![14] & 4).toBe(0);
    must(s.dispatch({ type: "creation.attachBehavior", payload: { creation: id, pid: 9, behavior: "beh.motion.spin_01" } }));
  });

  it("soket bağlantısı: direk pimi platform deliğine; uzaklaşınca kenar düşer, geri al geri getirir", () => {
    const s = testStore(content);
    const id = create(s);
    must(add(s, id, POST, [52, 0, 52]));
    // Platform delik soketi (index 1) (-12, 0, -12); direk tepesi (pid 1, soket 0) (52, 32, 52).
    must(add(s, id, PLATFORM, [64, 32, 64], { link: [1, 1, 0] }));
    expect(cr(s, id).edges).toEqual([[1, 0, 2, 1]]);
    const bad = add(s, id, PLATFORM, [100, 32, 100], { link: [1, 1, 0] });
    expect(bad.ok === false && bad.code).toBe("bad_link");
    must(s.dispatch({ type: "creation.transformParts", payload: { creation: id, moves: [[2, 64, 28, 64, 0, 0, 4, 4, 4]] } }));
    expect(cr(s, id).edges).toEqual([]);
    must(undo(s));
    expect(cr(s, id).edges).toEqual([[1, 0, 2, 1]]);
  });

  it("aynala: X ekseninde seçim AABB merkezine göre; kopyalı aynala yeni pid'ler", () => {
    const s = testStore(content);
    const id = create(s);
    must(add(s, id, BLOCK, [40, 0, 64]));
    must(add(s, id, BLOCK, [72, 0, 64]));
    must(s.dispatch({ type: "creation.mirrorParts", payload: { creation: id, pids: [1, 2], axis: "x" } }));
    const c = cr(s, id);
    const p1 = c.parts.find((t) => t[0] === 1)!;
    const p2 = c.parts.find((t) => t[0] === 2)!;
    expect(p1[2] + p2[2]).toBe(40 + 72);
    must(add(s, id, BLOCK, [40, 0, 100], { yaw: 30 }));
    must(s.dispatch({ type: "creation.mirrorParts", payload: { creation: id, pids: [3], axis: "x", copy: true } }));
    expect(cr(s, id).parts.find((t) => t[0] === 4)!.slice(2, 6)).toEqual([40, 0, 100, 330]);
  });

  it("finish uzay tanımı üretir; reopen taslağa döner; Bitir boş yaratımda reddedilir", () => {
    const s = testStore(content);
    const id = create(s);
    expect((s.dispatch({ type: "creation.finish", payload: { creation: id } }) as { code?: string }).code).toBe("empty");
    must(add(s, id, BLOCK, [48, 0, 48]));
    must(add(s, id, BLOCK, [64, 0, 48]));
    must(add(s, id, BLOCK, [48, 0, 64]));
    must(add(s, id, BLOCK, [64, 0, 64]));
    must(add(s, id, BLOCK, [56, 16, 56]));
    must(s.dispatch({ type: "creation.finish", payload: { creation: id } }));
    const c = cr(s, id);
    expect(c.rev).toBe(1);
    expect(c.space!.footprint).toEqual({ w: 2, d: 2, origin: [-16, -16] });
    expect(c.space!.collision.length).toBeGreaterThanOrEqual(1);
    expect(c.space!.collision.length).toBeLessThanOrEqual(4);
    expect(c.space!.overlapClass).toBe("solid");
    expect(c.space!.height).toBe(32);
    const edit = add(s, id, BLOCK, [80, 0, 80]);
    expect(edit.ok === false && edit.code).toBe("not_draft");
    must(s.dispatch({ type: "creation.reopen", payload: { creation: id } }));
    expect(cr(s, id).state).toBe("draft");
    expect(cr(s, id).space).toEqual(c.space);
    must(undo(s));
    must(undo(s));
    expect(cr(s, id).state).toBe("draft");
    expect(cr(s, id).space).toBeUndefined();
    expect(cr(s, id).rev).toBe(0);
  });

  it("ad: 24 grafem; 25 reddedilir; yerel filtre kancası; local_blocked durumu yazılmaz", () => {
    const s = testStore(fakeContent({ "name-filter": { blocked: ["kötü"] } }));
    const id = create(s);
    must(s.dispatch({ type: "creation.rename", payload: { creation: id, name: "a".repeat(24) } }));
    expect((s.dispatch({ type: "creation.rename", payload: { creation: id, name: "a".repeat(25) } }) as { code?: string }).code).toBe("too_long");
    // Combining marks count as one grapheme.
    must(s.dispatch({ type: "creation.rename", payload: { creation: id, name: "é".repeat(24) } }));
    expect((s.dispatch({ type: "creation.rename", payload: { creation: id, name: "Çok KÖTÜ ad" } }) as { code?: string }).code).toBe("name_blocked");
    expect((s.dispatch({ type: "creation.rename", payload: { creation: id, name: "iyi", nameStatus: "local_blocked" } }) as { code?: string }).code).toBe("name_blocked");
    expect((s.dispatch({ type: "creation.rename", payload: { creation: id, name: "a\nb" } }) as { code?: string }).code).toBe("bad_char");
    expect((s.dispatch({ type: "creation.rename", payload: { creation: id, emblem: ["deco.prop.crate_01", "emb.aa.bb_01", "emb.aa.cc_01"] } }) as { code?: string }).code).toBe("bad_emblem");
  });

  it("sil: çöp kutusuna; geri getir; adada veya modül olarak kullanılan reddedilir", () => {
    const s = testStore(content);
    const a = create(s);
    must(add(s, a, BLOCK, [64, 0, 64]));
    must(s.dispatch({ type: "creation.finish", payload: { creation: a } }));
    const b = create(s);
    must(s.dispatch({ type: "creation.addPart", payload: { creation: b, module: a, pos: [64, 0, 64], yaw: 0 } }));
    expect((s.dispatch({ type: "creation.delete", payload: { creation: a } }) as { code?: string }).code).toBe("in_use_module");
    must(s.dispatch({ type: "creation.delete", payload: { creation: b } }));
    expect(s.getRoot().trash.map((t) => t.kind)).toEqual(["creation"]);
    expect(s.getRoot().creations.map((c) => c.id)).toEqual([a]);
    must(s.dispatch({ type: "creation.untrash", payload: { creation: b } }));
    expect(s.getRoot().creations.map((c) => c.id)).toEqual([a, b]);
    must(undo(s));
    expect(s.getRoot().trash).toHaveLength(1);
  });
});

describe("modüller", () => {
  it("derinlik <= 3, döngü yok; modül örneği tek düğüm; açılmış parça bütçesi", () => {
    const s = testStore(content);
    const leaf = create(s);
    must(add(s, leaf, BLOCK, [64, 0, 64]));
    must(add(s, leaf, BLOCK, [64, 16, 64]));
    must(s.dispatch({ type: "creation.finish", payload: { creation: leaf } }));
    const mid = create(s);
    must(s.dispatch({ type: "creation.addPart", payload: { creation: mid, module: leaf, pos: [40, 0, 40], yaw: 90 } }));
    must(s.dispatch({ type: "creation.addPart", payload: { creation: mid, module: leaf, pos: [80, 0, 40], yaw: 0 } }));
    must(s.dispatch({ type: "creation.finish", payload: { creation: mid } }));
    const top = create(s, 4);
    must(s.dispatch({ type: "creation.addPart", payload: { creation: top, module: mid, pos: [64, 0, 64], yaw: 0 } }));
    const tooDeep = create(s);
    must(s.dispatch({ type: "creation.finish", payload: { creation: top } }));
    const deep = s.dispatch({ type: "creation.addPart", payload: { creation: tooDeep, module: top, pos: [64, 0, 64], yaw: 0 } });
    expect(deep.ok === false && deep.code).toBe("module_depth");
    // Cycle: opening the leaf and putting the parent creation inside it.
    must(s.dispatch({ type: "creation.reopen", payload: { creation: leaf } }));
    const cyc = s.dispatch({ type: "creation.addPart", payload: { creation: leaf, module: top, pos: [20, 0, 20], yaw: 0 } });
    expect(cyc.ok === false && cyc.code).toBe("module_cycle");
    // Inflated part budget: top (maxParts 4) -> 4 x 4 = 16; mid inflates to 4 parts.
    const flat = flattenCreation(s.getRoot(), content, cr(s, top));
    expect(flat.parts).toHaveLength(4);
    expect(flat.parts.every((p) => p.recipeId === BLOCK)).toBe(true);
    expect(flat.parts.map((p) => p.path.length)).toEqual([3, 3, 3, 3]);
    const notFinished = s.dispatch({ type: "creation.addPart", payload: { creation: tooDeep, module: leaf, pos: [64, 0, 64], yaw: 0 } });
    expect(notFinished.ok === false && notFinished.code).toBe("module_not_finished");
  });
});

describe("pişirme girdisi ve sağlık", () => {
  it("flattenCreation pivota göre parça listesi; tutamaç parametreleri", () => {
    const s = testStore(content);
    const id = create(s);
    must(add(s, id, POST, [60, 0, 64]));
    must(add(s, id, BLOCK, [70, 0, 64], { colors: [11, 0, 0] }));
    const f = flattenCreation(s.getRoot(), content, cr(s, id));
    expect(f.pivot).toEqual([68, 0, 64]);
    expect(f.parts[0]).toMatchObject({ recipeId: POST, params: { H: 32 }, transform: { pos: [-8, 0, 0], yaw: 0, tilt: 0, scale: [4, 4, 4] }, colors: [7] });
    expect(f.parts[1]!.colors).toEqual([11]);
    const sp = creationSpace(s.getRoot(), content, cr(s, id))!;
    expect(sp.spatial.footprint.w).toBe(2);
    expect(sp.spatial.overlapClass).toBe("deco");
  });

  it("sağlık: yeşil; birebir kopya, eş düzlem, gömülü parça sarı; Bitir'i engellemez", () => {
    const s = testStore(content);
    const id = create(s);
    must(add(s, id, BLOCK, [64, 0, 64]));
    expect(creationHealth(s.getRoot(), content, cr(s, id)).level).toBe("green");
    must(add(s, id, BLOCK, [64, 0, 64]));
    let h = creationHealth(s.getRoot(), content, cr(s, id));
    expect(h.duplicates.pairs).toEqual([[1, 2]]);
    expect(h.level).toBe("yellow");
    must(s.dispatch({ type: "creation.removeParts", payload: { creation: id, pids: [2] } }));
    must(add(s, id, BLOCK, [72, 0, 64], { colors: [20, 0, 0] }));
    h = creationHealth(s.getRoot(), content, cr(s, id));
    expect(h.coplanar.pairs).toEqual([[1, 3]]);
    must(add(s, id, BLOCK, [64, 4, 64], { scale: [2, 2, 2] }));
    h = creationHealth(s.getRoot(), content, cr(s, id));
    expect(h.buried.pids).toContain(4);
    must(s.dispatch({ type: "creation.finish", payload: { creation: id } }));
  });

  it("bütçenin %90'ında parça sayısı uyarısı", () => {
    const s = testStore(content);
    const id = create(s, 10);
    for (let i = 0; i < 9; i++) must(add(s, id, BLOCK, [8 + i * 13, 0, 8]));
    expect(creationHealth(s.getRoot(), content, cr(s, id)).parts.warn).toBe(true);
  });
});

describe("kayıt bayt-eşitliği", () => {
  it("yaratım komutları sonrası kodla -> çöz -> şema -> kodla bayt-eşit", () => {
    const s = testStore(content);
    const id = create(s);
    must(add(s, id, BLOCK, [64, 0, 64]));
    must(add(s, id, PANEL, [64, 16, 64], { yaw: 15 }));
    must(add(s, id, FLAG_PART, [64, 48, 64]));
    must(s.dispatch({ type: "creation.setHandle", payload: { creation: id, pid: 1, handle: "R", value: 3 } }));
    must(s.dispatch({ type: "creation.attachBehavior", payload: { creation: id, pid: 3, behavior: "beh.motion.spin_01", trigger: "tap", params: { speed: 2 } } }));
    must(s.dispatch({ type: "creation.rename", payload: { creation: id, name: "Kule", emblem: ["emb.nature.sea_01", "emb.build.tower_01", "emb.sky.star_01"] } }));
    must(s.dispatch({ type: "creation.finish", payload: { creation: id } }));
    const bytes = encodePayload(s.getRoot());
    const parsed = SaveRoot.parse(decodePayload(bytes));
    expect(encodePayload(parsed)).toEqual(bytes);
  });
});

describe("yaratım: Bitir ödülü (docs/24 §3.1-3.2, §3.8)", () => {
  const cp = (s: Store) => s.getRoot().islands[0]!.cp;
  const effort = (s: Store) => s.getRoot().inventory.effort?.total ?? 0;
  const build = (s: Store, n: number, ref = BLOCK): number => {
    const id = create(s);
    for (let i = 0; i < n; i++) must(add(s, id, ref, [8 + (i % 7) * 16, Math.floor(i / 7) * 16, 64]));
    return id;
  };
  const finish = (s: Store, id: number) => must(s.dispatch({ type: "creation.finish", payload: { creation: id } }));

  it("3 parçalı ilk yaratım: 65 + yeni tür 5 CP (tür tek sayılır), 5 EP", () => {
    const s = testStore(content);
    const before = cp(s);
    finish(s, build(s, 3));
    expect(cp(s) - before).toBe(65 + 5);
    expect(effort(s)).toBe(5);
  });

  it("3 parçadan azı CP vermez, 1 EP verir; yeniden bitirme ikinci ödül getirmez", () => {
    const s = testStore(content);
    const id = build(s, 2);
    finish(s, id);
    expect(cp(s)).toBe(0);
    expect(effort(s)).toBe(1);
    must(s.dispatch({ type: "creation.reopen", payload: { creation: id } }));
    finish(s, id);
    expect(effort(s)).toBe(1);
  });

  it("aynı parça çoklu kümesi 0 CP; düzenleyip yeniden bitirme CP vermez", () => {
    const s = testStore(content);
    finish(s, build(s, 3));
    const c1 = cp(s);
    const second = build(s, 3);
    finish(s, second);
    // no first-seen part type CP: the type was already seen, same multiset
    expect(cp(s)).toBe(c1);
    must(s.dispatch({ type: "creation.reopen", payload: { creation: second } }));
    must(add(s, second, BLOCK, [8, 16, 64]));
    finish(s, second);
    expect(cp(s)).toBe(c1);
  });

  it("farklı çoklu küme tam taban CP verir; 10+ parça +10; geri al CP'yi geri alır", () => {
    const s = testStore(content);
    finish(s, build(s, 3));
    const c1 = cp(s);
    finish(s, build(s, 10));
    expect(cp(s) - c1).toBe(65 + 10);
    const c2 = cp(s);
    must(undo(s));
    expect(cp(s)).toBe(c1);
    must(redo(s));
    expect(cp(s)).toBe(c2);
  });

  it("sıra çarpanı: 11. yaratımdan itibaren %50", () => {
    const s = testStore(content);
    const gains: number[] = [];
    for (let k = 0; k < 12; k++) {
      const before = cp(s);
      finish(s, build(s, 3 + k));
      gains.push(cp(s) - before);
    }
    expect(gains[0]).toBe(70);
    expect(gains[9]).toBe(75);
    expect(gains[10]).toBe(37);
  });

  it("çift sayım yok: her yeni tür toplamda 5 CP; ikinci türle 65 + 10", () => {
    const s = testStore(content);
    const id = create(s);
    must(add(s, id, BLOCK, [8, 0, 64]));
    must(add(s, id, BLOCK, [24, 0, 64]));
    must(add(s, id, POST, [64, 0, 8]));
    const before = cp(s);
    finish(s, id);
    expect(cp(s) - before).toBe(65 + 5 * 2);
    // Types seen: new multiset, no new type -> base only.
    const b2 = cp(s);
    finish(s, build(s, 4));
    expect(cp(s) - b2).toBe(65);
  });

  it("Serbest Atölye bağlamı CP ve EP vermez; adada bitirince ödül gelir (kural 7)", () => {
    const s = testStore(content);
    const id = build(s, 3);
    must(s.dispatch({ type: "creation.finish", payload: { creation: id, context: "free" } }));
    expect(cp(s)).toBe(0);
    expect(effort(s)).toBe(0);
    must(s.dispatch({ type: "creation.reopen", payload: { creation: id } }));
    finish(s, id);
    expect(cp(s)).toBe(70);
    expect(effort(s)).toBe(5);
  });

  describe("yenilik çarpanı (kural 8, AS 21+)", () => {
    const atLevel = (s: Store, level: number): void => {
      const r = s.getRoot();
      s.reset({ ...r, islands: r.islands.map((i, k) => (k === 0 ? { ...i, level } : i)) });
    };
    const withFamily = {
      get: <T>(id: string) => (id === PANEL ? ({ ...(content.get(id) as object), family: "wall" } as T) : content.get<T>(id)),
      rule: content.rule,
    };

    it("AS 20'de aynı sınıf tam CP; AS 21'de tekrar sınıf taban CP'nin %15'i (aşağı yuvarlama)", () => {
      const s = testStore(content);
      finish(s, build(s, 3));
      atLevel(s, 20);
      const b = cp(s);
      finish(s, build(s, 4));
      expect(cp(s) - b).toBe(65);
      atLevel(s, 21);
      const b2 = cp(s);
      finish(s, build(s, 5));
      expect(cp(s) - b2).toBe(Math.floor((65 * 15) / 100));
    });

    it("AS 21'de yeni sınıf (başka aile / boyut sınıfı) tam CP verir; 10+ parça farklı boyut sınıfıdır", () => {
      const s = testStore(withFamily);
      finish(s, build(s, 3));
      atLevel(s, 21);
      const b = cp(s);
      finish(s, build(s, 12));
      expect(cp(s) - b).toBe(65 + 10 + 0);
    });

    it("geri al çarpanlı CP'yi de geri alır", () => {
      const s = testStore(content);
      finish(s, build(s, 3));
      atLevel(s, 21);
      const b = cp(s);
      finish(s, build(s, 4));
      expect(cp(s)).toBe(b + 9);
      must(undo(s));
      expect(cp(s)).toBe(b);
    });
  });
});
