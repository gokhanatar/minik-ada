import { describe, expect, it } from "vitest";
import { applyOutfitCmd, colorCmd, equipCmd, isMeSource, levelPips, nextSaveIndex, petModeCmd, saveOutfitCmd, withChannel } from "./me-model";

describe("Ben paneli modeli", () => {
  it("komut yükleri core sistemlerinin biçiminde", () => {
    expect(equipCmd("hat", null)).toEqual({ type: "character.equip", payload: { slot: "hat", part: null } });
    expect(colorCmd("top", [1, 2])).toEqual({ type: "character.setColor", payload: { slot: "top", colors: [1, 2] } });
    expect(saveOutfitCmd(1, 4)).toEqual({ type: "character.saveOutfit", payload: { index: 1, maxSlots: 4 } });
    expect(applyOutfitCmd(0)).toEqual({ type: "character.applyOutfit", payload: { index: 0 } });
    expect(petModeCmd(7, "rest")).toEqual({ type: "pet.setActive", payload: { uid: 7, active: false } });
    expect(petModeCmd(7, "follow")).toEqual({ type: "pet.setActive", payload: { uid: 7, active: true, mode: "follow" } });
  });

  it("renk kanalı: yalnızca seçili kanal değişir", () => {
    const ch = [
      { ix: 3, options: [] },
      { ix: 9, options: [] },
    ];
    expect(withChannel(ch, 1, 20)).toEqual([3, 20]);
  });

  it("kayıt hedefi: ilk boş yuva; geçerli kıyafet kayıtlıysa ya da hepsi doluysa null", () => {
    expect(nextSaveIndex([{ index: 0, thumb: "a", current: false }, { index: 1, thumb: null, current: false }])).toBe(1);
    expect(nextSaveIndex([{ index: 0, thumb: "a", current: true }, { index: 1, thumb: null, current: false }])).toBeNull();
    expect(nextSaveIndex([{ index: 0, thumb: "a", current: false }])).toBeNull();
  });

  it("seviye pipleri ve kaynak denetimi", () => {
    expect(levelPips(3).filter(Boolean)).toHaveLength(3);
    expect(levelPips(3)).toHaveLength(10);
    expect(isMeSource(null)).toBe(false);
    expect(isMeSource({ view() {}, subscribe() {}, thumb() {}, onThumb() {} })).toBe(true);
  });
});
