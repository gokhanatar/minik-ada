import { describe, expect, it } from "vitest";
import { avatarKey, avatarOutfit, DEFAULT_LOOK } from "./avatar-outfit";

const part = (id: string, slot: string) => ({ id, slot, layer: 2, covers: 0, needs: 0, hidesSlots: [], fit: { kind: "shell", cut: {} }, colorChannels: 1, defaultColors: [1] });
const DEFS: Record<string, unknown> = Object.fromEntries(
  [
    ...Object.entries(DEFAULT_LOOK).map(([s, id]) => [id!, part(id!, s)]),
    ["cpart.top.dress_01", part("cpart.top.dress_01", "top")],
    ["cpart.hat.cap_01", part("cpart.hat.cap_01", "hat")],
  ] as [string, unknown][],
);
const content = { get: <T,>(id: string) => DEFS[id] as T | undefined };

describe("avatar outfit", () => {
  it("ilk profil: varsayılan görünüm", () => {
    const o = avatarOutfit({}, [], content);
    expect(Object.keys(o.parts).sort()).toEqual(["bottom", "hair", "shoes", "top"]);
    expect(o.skin).toBeUndefined();
  });

  it("kayıttaki parçalar idTable'dan; zorunlu yuva boşsa varsayılanla dolar; bilinmeyen atlanır", () => {
    const idTable = ["x", "cpart.top.dress_01", "cpart.hat.cap_01", "cpart.nope_01"];
    const o = avatarOutfit({ body: { skin: 13 }, current: { parts: { top: 1, hat: 2, bag: 3 }, colors: { top: [4, 5] } } }, idTable, content);
    expect(o.parts.top?.id).toBe("cpart.top.dress_01");
    expect(o.parts.hat?.id).toBe("cpart.hat.cap_01");
    expect(o.parts.bottom?.id).toBe(DEFAULT_LOOK.bottom);
    expect(o.parts.bag).toBeUndefined();
    expect(o.parts.hair).toBeUndefined();
    expect(o.colors?.top).toEqual([4, 5]);
    expect(o.skin).toBe(13);
  });

  it("yuvası uyuşmayan parça giyilmez", () => {
    const o = avatarOutfit({ current: { parts: { hat: 0 }, colors: {} } }, ["cpart.top.dress_01"], content);
    expect(o.parts.hat).toBeUndefined();
  });

  it("anahtar değişince yeniden derlenir", () => {
    const a = avatarKey({ current: { parts: { top: 1 }, colors: {} } });
    expect(avatarKey({ current: { parts: { top: 1 }, colors: {} } })).toBe(a);
    expect(avatarKey({ current: { parts: { top: 2 }, colors: {} } })).not.toBe(a);
    expect(avatarKey({ body: { skin: 3 }, current: { parts: { top: 1 }, colors: {} } })).not.toBe(a);
  });
});
