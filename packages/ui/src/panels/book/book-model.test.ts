import { describe, expect, it } from "vitest";
import { actionIcon, refIcon } from "./icons";
import { claimPageCmd, dots, hideQuestCmd, pinQuestCmd, ratio, sortCategories } from "./model";
import { ICONS } from "../../icons/lexicon";
import { cleanCode, readLevelUp } from "../world/model";

describe("Defter ve Dünya modeli", () => {
  it("halka oranı ve adet noktaları", () => {
    expect(ratio(1, 4)).toBe(0.25);
    expect(ratio(9, 4)).toBe(1);
    expect(ratio(1, 0)).toBe(0);
    expect(dots(3)).toBe(3);
    expect(dots(6)).toBeNull();
  });

  it("kategori sırası sabit, bilinmeyen sona", () => {
    expect(sortCategories([{ kind: "x" }, { kind: "pet" }, { kind: "decor" }]).map((c) => c.kind)).toEqual(["decor", "pet", "x"]);
  });

  it("komut yükleri çekirdek şemasına uyar", () => {
    expect(pinQuestCmd(null)).toEqual({ type: "quest.pin", payload: { quest: null } });
    expect(hideQuestCmd("qst.a", true).payload).toEqual({ quest: "qst.a", hidden: true });
    expect(claimPageCmd("col.a").type).toBe("collection.claimPage");
  });

  it("her hedef türü ve ön ek için eylem ikonu sözlükte", () => {
    for (const t of ["place", "craft", "gather", "build", "upgrade", "unlock_parcel", "photo_take", "visit_island", "sell", "bilinmeyen"]) expect(ICONS.has(actionIcon(t)), t).toBe(true);
    for (const r of ["npc.a", "pet.a", "deco.a"]) expect(ICONS.has(refIcon(r)), r).toBe(true);
    for (const id of ["icon.world.sample", "icon.world.levelup", "icon.book.gift", "icon.world.home"]) expect(ICONS.has(id), id).toBe(true);
  });

  it("plan kodu boşlukları atılır; kutlama argümanı savunmacı okunur", () => {
    expect(cleanCode(" MNK1-AB\n CD  ")).toBe("MNK1-ABCD");
    expect(readLevelUp({ level: 8, unlocks: [{ ref: "a", icon: "world" }, { x: 1 }, { ref: "b" }] })).toEqual({ level: 8, unlocks: [{ ref: "a", icon: "world" }, { ref: "b", icon: null }] });
    expect(readLevelUp({})).toEqual({ level: 1, unlocks: [] });
  });
});
