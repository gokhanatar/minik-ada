import type { ContentDb } from "@minik/content";
import { collection, type Store } from "@minik/core";
import { beforeAll, describe, expect, it } from "vitest";
import { loadRepoContent, newGameStore } from "./content-fixture";

/** Ada Defteri 1.0 içeriği (docs/26 §3.4, §3.6): sayfa/başarım toplamları, tek sahiplik, yeni tetikleyiciler. */

let content: ContentDb;
beforeAll(() => {
  content = loadRepoContent();
});

type PageDef = { kind: string; origin: string; frozen: boolean; dynamic?: string; entries: { ref: string }[]; rewards: { kind: string; n?: number }[] };
const pages = () => content.withPrefix("col").map((id) => ({ id, d: content.get<PageDef>(id)! }));
const found = (s: Store, id: string) => {
  const r = s.getRoot();
  return (r.collections.found ?? []).includes(r.idTable.indexOf(id));
};
const achCount = (s: Store, id: string) => collection.achievementProgress(s.getRoot(), content, id)!.count;

describe("Defter 1.0 içeriği", () => {
  it("43 ödüllü sayfa, 36 başarım kademesi (12 aile)", () => {
    const paid = pages().filter(({ d }) => d.origin === "base" && d.frozen && !d.dynamic && d.rewards.length > 0);
    expect(paid).toHaveLength(43);
    const achs = content.withPrefix("ach");
    expect(achs).toHaveLength(12);
    expect(achs.flatMap((id) => content.get<{ tiers: unknown[] }>(id)!.tiers)).toHaveLength(36);
  });

  it("14 kategori sekmesi: her tür bir sayfa taşır", () => {
    const kinds = new Set(pages().filter(({ d }) => d.origin === "base").map(({ d }) => d.kind));
    for (const k of ["furniture", "decor", "clothing", "hair", "pet", "building", "material", "theme", "music", "discovery", "sea", "seed", "recipe", "card", "creation"]) expect(kinds.has(k), k).toBe(true);
  });

  it("120 karakter parçası ve 16 parça tarifi tam bir sayfada", () => {
    const owner = new Map<string, number>();
    for (const { d } of pages()) for (const e of d.entries) owner.set(e.ref, (owner.get(e.ref) ?? 0) + 1);
    for (const id of content.withPrefix("cpart")) expect(owner.get(id), id).toBe(1);
    for (const id of content.withPrefix("rcp").filter((r) => r.startsWith("rcp.part."))) expect(owner.get(id), id).toBe(1);
    for (const id of content.withPrefix("pet")) expect(owner.get(id), id).toBe(1);
  });

  it("her sayfa 24 girdiyi aşmaz", () => {
    for (const { id, d } of pages()) expect(d.entries.length, id).toBeLessThanOrEqual(24);
  });
});

describe("yeni tetikleyiciler", () => {
  it("parça giymek girdiyi işaretler ve Şık sayacına yuva ekler; aynı yuva ikinci kez sayılmaz", () => {
    const s = newGameStore(content);
    expect(found(s, "cpart.hat.beanie_01")).toBe(false);
    expect(s.dispatch({ type: "character.equip", payload: { slot: "hat", part: "cpart.hat.beanie_01" } }).ok).toBe(true);
    expect(found(s, "cpart.hat.beanie_01")).toBe(true);
    expect(achCount(s, "ach.style.dresser_01")).toBe(1);
    s.dispatch({ type: "character.equip", payload: { slot: "hat", part: "cpart.hat.band_01" } });
    expect(achCount(s, "ach.style.dresser_01")).toBe(1);
    s.dispatch({ type: "character.equip", payload: { slot: "glasses", part: "cpart.glasses.heart_01" } });
    expect(achCount(s, "ach.style.dresser_01")).toBe(2);
  });

  it("geri al, giyişin işaretini ve yuva sayacını geri alır", () => {
    const s = newGameStore(content);
    s.dispatch({ type: "character.equip", payload: { slot: "hat", part: "cpart.hat.beanie_01" } });
    expect(s.dispatch({ type: "history.undo", payload: {} }).ok).toBe(true);
    expect(found(s, "cpart.hat.beanie_01")).toBe(false);
    expect(achCount(s, "ach.style.dresser_01")).toBe(0);
  });

  it("fotoğraf konuları farklı sayılır", () => {
    const s = newGameStore(content);
    s.dispatch({ type: "photo.record", payload: { kind: "island", ratio: "1:1", subjects: ["bench", "night"] } });
    s.dispatch({ type: "photo.record", payload: { kind: "island", ratio: "1:1", subjects: ["bench"] } });
    expect(achCount(s, "ach.photo.photographer_01")).toBe(2);
  });

  it("zemin boyası temayı işaretler (taban katman, kimliği olan boya)", () => {
    const s = newGameStore(content);
    const ev = collection.collectionReaction(
      s.getRoot(),
      [{ type: "terrain.paintApplied", data: { island: 0, layer: "base", paint: "paint.base.sand" } }],
      { content } as never,
    );
    expect(ev).toEqual([{ type: "collection.mark", payload: { ids: ["item.theme.sand_01"] } }]);
  });

  it("parsel keşfi türün kaçıncı keşfi olduğuna göre girdi seçer", () => {
    const s = newGameStore(content);
    const ev = collection.collectionReaction(
      s.getRoot(),
      [
        { type: "island.discoveryFound", data: { island: 0, px: 1, pz: 1, kind: "wreck", order: 2 } },
        { type: "island.discoveryFound", data: { island: 0, px: 2, pz: 1, kind: "ancient", order: 1 } },
      ],
      { content } as never,
    );
    expect(ev).toEqual([{ type: "collection.mark", payload: { ids: ["item.disc.wreck_02", "item.disc.ancient_01"] } }]);
  });

  it("küçük içerik olayları (plak, balık, tohum, kart) girdiyi işaretler; tanımsız kimlik işaretlenmez", () => {
    const s = newGameStore(content);
    const ev = collection.collectionReaction(
      s.getRoot(),
      [
        { type: "record.found", data: { id: "item.music.morning_01" } },
        { type: "minigame.caught", data: { id: "item.sea.sardine_01" } },
        { type: "seed.found", data: { id: "item.seed.tulip_01" } },
        { type: "card.finished", data: { id: "item.card.kite_01" } },
        { type: "minigame.caught", data: { id: "item.sea.ghost_01" } },
      ],
      { content } as never,
    );
    expect(ev).toEqual([{ type: "collection.mark", payload: { ids: ["item.music.morning_01", "item.sea.sardine_01", "item.seed.tulip_01", "item.card.kite_01"] } }]);
  });

  it("plan kaydı sayaçtır; yaratım bitişi gerçek olay verisiyle (creation) portfolyoya girer", () => {
    const s = newGameStore(content);
    const ev = collection.collectionReaction(s.getRoot(), [{ type: "blueprint.saved", data: { blueprint: 5, creation: 3 } }, { type: "creation.finished", data: { creation: 3, rev: 1 } }], { content } as never);
    expect(ev).toContainEqual({ type: "collection.count", payload: { key: "blueprint_save", n: 1 } });
    expect(ev).toContainEqual({ type: "collection.portfolio", payload: { op: "add", uid: 3, finished: 1 } });
  });

  it("Ada Büyüten parseli adadan okur", () => {
    const s = newGameStore(content);
    expect(achCount(s, "ach.island.grower_01")).toBe(s.getRoot().islands[0]!.parcels.length);
  });
});
