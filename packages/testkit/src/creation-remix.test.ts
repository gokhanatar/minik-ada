import { bakedHashOf, flattenCreation, MOTION_ID } from "@minik/core";
import { PlanBody, type Creation } from "@minik/schema";
import { describe, expect, it } from "vitest";
import { fundStore, loadRepoContent, newGameStore } from "./content-fixture";

/** İP-11 kesinti kaldırma: aç ve değiştir (sourcePlan), desen, baskı karması, Canlandır parametreleri. */

const content = loadRepoContent();
const withPlan = content.withPrefix("deco").filter((id) => (content.get<{ sourcePlan?: unknown }>(id)?.sourcePlan ?? null) !== null);

type TestStore = ReturnType<typeof newGameStore>;

const must = (r: { ok: boolean }) => {
  if (!r.ok) throw new Error(JSON.stringify(r));
  return r;
};

describe("katalog nesnesinden aç ve değiştir", () => {
  it("en az 10 hazır dekorun kaynak planı var ve geçerli plan gövdesi", () => {
    expect(withPlan.length).toBeGreaterThanOrEqual(10);
    for (const id of withPlan) {
      const def = content.get<{ sourcePlan: unknown; openable?: boolean }>(id)!;
      const body = PlanBody.parse(def.sourcePlan);
      expect(def.openable, id).toBe(true);
      expect(body[5].length, id).toBeGreaterThan(0);
      expect(body[5].length, id).toBeLessThanOrEqual(40);
      expect(body[9], id).toBe(id);
    }
  });

  it.each(withPlan)("%s: yaratım olarak kurulur, bitirilebilir (destek tamam) ve kaynağı bellidir", (id) => {
    const store = newGameStore(content);
    fundStore(store, 500);
    const body = PlanBody.parse(content.get<{ sourcePlan: unknown }>(id)!.sourcePlan);
    const before = store.getRoot().creations.length;
    must(store.dispatch({ type: "creation.fromPlan", payload: { body, maxParts: 40, tier: "free", finish: true } }));
    const root = store.getRoot();
    expect(root.creations.length).toBe(before + 1);
    const c = root.creations[root.creations.length - 1]!;
    expect(c.state).toBe("finished");
    expect(c.parts.length).toBe(body[5].length);
    expect(root.idTable[c.fromAsset ?? -1]).toBe(id);
    expect(c.unsupported).toEqual([]);
    expect(c.floating).toEqual([]);
  });

  it("taslak olarak açılır, değiştirilir ve kendi sürümü olarak kaydedilir; özgün tanım değişmez", () => {
    const store = newGameStore(content);
    fundStore(store, 500);
    const id = "deco.seat.bench_01";
    const original = JSON.stringify(content.get(id));
    const body = PlanBody.parse(content.get<{ sourcePlan: unknown }>(id)!.sourcePlan);
    must(store.dispatch({ type: "creation.fromPlan", payload: { body, maxParts: 40, tier: "free", finish: false } }));
    const draft = store.getRoot().creations[store.getRoot().creations.length - 1]!;
    expect(draft.state).toBe("draft");
    const first = draft.parts[0]!;
    must(store.dispatch({ type: "creation.setColor", payload: { creation: draft.id, items: [[first[0], 0, 20]] } }));
    must(store.dispatch({ type: "creation.removeParts", payload: { creation: draft.id, pids: [draft.parts[draft.parts.length - 1]![0]] } }));
    must(store.dispatch({ type: "creation.finish", payload: { creation: draft.id } }));
    const done = store.getRoot().creations.find((c) => c.id === draft.id)!;
    expect(done.state).toBe("finished");
    expect(done.parts.length).toBe(body[5].length - 1);
    expect(JSON.stringify(content.get(id))).toBe(original);
  });
});

function draftWithBlock(): { store: TestStore; creation: number; pid: number } {
  const store = newGameStore(content);
  fundStore(store, 500);
  must(store.dispatch({ type: "creation.create", payload: { maxParts: 40 } }));
  const creation = store.getRoot().creations[store.getRoot().creations.length - 1]!.id;
  must(store.dispatch({ type: "creation.addPart", payload: { creation, ref: "part.prim.block_01", pos: [64, 0, 64], yaw: 0 } }));
  const pid = store.getRoot().creations.find((c) => c.id === creation)!.parts[0]![0];
  return { store, creation, pid };
}
const cr = (store: TestStore, id: number): Creation => store.getRoot().creations.find((c) => c.id === id)!;

describe("creation.setPattern", () => {
  const pat = { kind: 1, ch: 0, color: 20, size: 2, angle: 1 };

  it("deseni yazar, geri al kaldırır, yinele geri getirir", () => {
    const { store, creation, pid } = draftWithBlock();
    must(store.dispatch({ type: "creation.setPattern", payload: { creation, pid, pattern: pat } }));
    expect(cr(store, creation).partExtra[String(pid)]?.pattern).toEqual(pat);
    must(store.dispatch({ type: "history.undo", payload: { stack: "editor" } }));
    expect(cr(store, creation).partExtra[String(pid)]).toBeUndefined();
    must(store.dispatch({ type: "history.redo", payload: { stack: "editor" } }));
    expect(cr(store, creation).partExtra[String(pid)]?.pattern).toEqual(pat);
  });

  it("aynı deseni, olmayan kanalı ve olmayan parçayı reddeder; null deseni kaldırır", () => {
    const { store, creation, pid } = draftWithBlock();
    expect(store.dispatch({ type: "creation.setPattern", payload: { creation, pid, pattern: null } }).ok).toBe(false);
    expect(store.dispatch({ type: "creation.setPattern", payload: { creation, pid, pattern: { ...pat, ch: 2 } } }).ok).toBe(false);
    expect(store.dispatch({ type: "creation.setPattern", payload: { creation, pid: 999, pattern: pat } }).ok).toBe(false);
    must(store.dispatch({ type: "creation.setPattern", payload: { creation, pid, pattern: pat } }));
    expect(store.dispatch({ type: "creation.setPattern", payload: { creation, pid, pattern: pat } }).ok).toBe(false);
    must(store.dispatch({ type: "creation.setPattern", payload: { creation, pid, pattern: null } }));
    expect(cr(store, creation).partExtra[String(pid)]).toBeUndefined();
  });

  it("pişirme girdisine geçer ve karmayı değiştirir", () => {
    const { store, creation, pid } = draftWithBlock();
    const h0 = bakedHashOf(store.getRoot(), content, cr(store, creation));
    must(store.dispatch({ type: "creation.setPattern", payload: { creation, pid, pattern: pat } }));
    const c = cr(store, creation);
    expect(bakedHashOf(store.getRoot(), content, c)).not.toBe(h0);
    expect(flattenCreation(store.getRoot(), content, c).parts[0]!.pattern).toEqual(pat);
  });

  it("plan gövdesi desen bilgisini taşır (kaydet, yeniden kur)", () => {
    const { store, creation, pid } = draftWithBlock();
    must(store.dispatch({ type: "creation.setPattern", payload: { creation, pid, pattern: pat } }));
    must(store.dispatch({ type: "creation.finish", payload: { creation } }));
    must(store.dispatch({ type: "blueprint.save", payload: { creation } }));
    const bp = store.getRoot().blueprints[0]!;
    expect(bp.body[5][0]![14]?.[3]).toEqual([1, 0, 20, 2, 1]);
    must(store.dispatch({ type: "blueprint.build", payload: { blueprint: bp.id, maxParts: 40, tier: "free", target: "editor" } }));
    const rebuilt = store.getRoot().creations[store.getRoot().creations.length - 1]!;
    expect(rebuilt.id).not.toBe(creation);
    expect(rebuilt.partExtra["1"]?.pattern).toEqual(pat);
  });
});

describe("baskı karması ve Canlandır parametreleri", () => {
  it("çizim pikseli değişince pişirme karması değişir", () => {
    const { store, creation, pid } = draftWithBlock();
    must(store.dispatch({ type: "drawing.create", payload: {} }));
    const d = store.getRoot().drawings[0]!;
    must(store.dispatch({ type: "drawing.stroke", payload: { id: d.id, color: 5, size: 5, points: [[10, 10], [30, 30]] } }));
    must(store.dispatch({ type: "drawing.attach", payload: { drawing: d.id, target: { kind: "part", creation, pid } } }));
    const h1 = bakedHashOf(store.getRoot(), content, cr(store, creation));
    must(store.dispatch({ type: "drawing.stroke", payload: { id: d.id, color: 9, size: 5, points: [[40, 10], [50, 50]] } }));
    const h2 = bakedHashOf(store.getRoot(), content, cr(store, creation));
    expect(h2).not.toBe(h1);
    const fp = flattenCreation(store.getRoot(), content, cr(store, creation)).parts[0]!;
    expect(fp.drawing).toBe(store.getRoot().drawings[0]!.data);
  });

  it("hareket çözülür: hız ve genlik 1..3, aç/kapa yalnızca dokununca", () => {
    const { store, creation, pid } = draftWithBlock();
    must(store.dispatch({ type: "creation.attachBehavior", payload: { creation, pid, behavior: MOTION_ID.spin, trigger: "always", params: { speed: 3, amp: 1 } } }));
    expect(flattenCreation(store.getRoot(), content, cr(store, creation)).parts[0]!.motion).toEqual([{ kind: "spin", trigger: "always", speed: 3, amp: 1 }]);
    expect(store.dispatch({ type: "creation.attachBehavior", payload: { creation, pid, behavior: MOTION_ID.sway, trigger: "always", params: { speed: 4 } } }).ok).toBe(false);
    expect(store.dispatch({ type: "creation.attachBehavior", payload: { creation, pid, behavior: MOTION_ID.toggle, trigger: "always", params: {} } }).ok).toBe(false);
    must(store.dispatch({ type: "creation.attachBehavior", payload: { creation, pid, behavior: MOTION_ID.toggle, trigger: "tap", params: {} } }));
    expect(cr(store, creation).partExtra[String(pid)]?.behaviors?.length).toBe(2);
  });
});
