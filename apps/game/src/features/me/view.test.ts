import { createProfile, createRegistry, Store } from "@minik/core";
import { describe, expect, it } from "vitest";
import { createMeSource } from "./source";
import { buildMeView, lookKey, outfitInput, outfitSlotCount, type ContentLike } from "./view";

// Real part and animal definitions (JSON); no Babylon/Svelte.
const defs = import.meta.glob<Record<string, unknown>>(["../../../../../packages/content/defs/cpart/*.json", "../../../../../packages/content/defs/pet/*.json"], { eager: true, import: "default" });
const byId = new Map(Object.values(defs).map((d) => [d["id"] as string, d]));
const content: ContentLike & { rule: () => undefined } = {
  get: <T,>(id: string) => byId.get(id) as T | undefined,
  withPrefix: (p: string) => [...byId.keys()].filter((k) => k.startsWith(`${p}.`)).sort(),
  rule: () => undefined,
};

const profile = () =>
  createProfile({ playerId: "5b1c2a9e-0f3d-4a7b-9c11-2e8f6d4a1b70", deviceId: "0a1b2c3d-4e5f-4a6b-8c7d-9e0f1a2b3c4d", createdAt: 1_790_000_000_000, seed: 11, contentVersion: "1.0.0", appBuild: 1, manifestHash: "test" });

function newStore(): Store {
  return new Store(createRegistry(), profile(), { dev: true, content });
}

describe("Ben paneli görünümü", () => {
  it("yeni profil: başlangıç görünümü, zorunlu yuvalar boş karosuz, 2 kıyafet yuvası, 10 eğilim", () => {
    const s = newStore();
    const v = buildMeView(s.getRoot(), content);
    expect(v.slots.map((x) => x.slot).slice(0, 4)).toEqual(["hair", "top", "bottom", "shoes"]);
    expect(v.slots.find((x) => x.slot === "top")).toMatchObject({ required: true, equipped: "cpart.top.tee_01" });
    expect(v.slots.find((x) => x.slot === "hat")).toMatchObject({ required: false, equipped: null, channels: [] });
    expect(v.slots.find((x) => x.slot === "top")!.channels).toHaveLength(2);
    expect(v.outfits).toEqual([
      { index: 0, thumb: null, current: false },
      { index: 1, thumb: null, current: false },
    ]);
    expect(outfitSlotCount(s.getRoot())).toBe(2);
    expect(v.affinities).toHaveLength(10);
    expect(v.affinities.every((a) => a.level === 1 && a.fill === 0)).toBe(true);
    expect(v.mirror.startsWith("look:")).toBe(true);
  });

  it("equip/setColor/saveOutfit/applyOutfit kayda yazılır; görünüm ve kayıtlı kök korunur", () => {
    const s = newStore();
    const run = (type: string, payload: unknown) => {
      const r = s.dispatch({ type, payload });
      expect(r.ok, `${type} ${r.ok ? "" : r.code}`).toBe(true);
    };
    run("character.equip", { slot: "hat", part: "cpart.hat.cap_01" });
    run("character.setColor", { slot: "hat", colors: [5, 11] });
    run("character.setColor", { slot: "skin", colors: [28] });
    let v = buildMeView(s.getRoot(), content);
    expect(v.slots.find((x) => x.slot === "hat")).toMatchObject({ equipped: "cpart.hat.cap_01" });
    expect(v.slots.find((x) => x.slot === "hat")!.channels.map((c) => c.ix)).toEqual([5, 11]);
    expect(v.skin.ix).toBe(28);
    run("character.saveOutfit", { index: 0, maxSlots: v.outfits.length });
    v = buildMeView(s.getRoot(), content);
    expect(v.outfits[0]).toMatchObject({ current: true });
    expect(v.outfits[0]!.thumb).toBe(v.mirror);
    run("character.equip", { slot: "hat", part: null });
    v = buildMeView(s.getRoot(), content);
    expect(v.outfits[0]!.current).toBe(false);
    run("character.applyOutfit", { index: 0 });
    v = buildMeView(s.getRoot(), content);
    expect(v.outfits[0]!.current).toBe(true);
    // "Reopen": a new store from the persistent root yields the same view.
    const reopened = new Store(createRegistry(), structuredClone(s.getRoot()), { dev: true, content });
    expect(buildMeView(reopened.getRoot(), content)).toEqual(v);
  });

  it("görünüm imzası renk ve parçaya duyarlı; derleyici girdisi zorunlu yuvaları doldurur", () => {
    const s = newStore();
    const a = outfitInput(s.getRoot(), content);
    expect(a.parts.top?.id).toBe("cpart.top.tee_01");
    s.dispatch({ type: "character.setColor", payload: { slot: "top", colors: [3] } });
    expect(lookKey(outfitInput(s.getRoot(), content))).not.toBe(lookKey(a));
  });

  it("kaynak: yalnızca değişen görünüm abonelere gider, son abone gidince depodan ayrılır", () => {
    let n = 0;
    let fire = () => {};
    let subs = 0;
    const src = createMeSource({
      compute: () => buildMeView(profile(), content),
      subscribe: (fn) => {
        subs++;
        fire = fn;
        return () => subs--;
      },
      thumb: () => null,
      onThumb: () => () => {},
    });
    const off = src.subscribe(() => n++);
    expect(n).toBe(1);
    fire();
    expect(n).toBe(1);
    off();
    expect(subs).toBe(0);
  });
});
