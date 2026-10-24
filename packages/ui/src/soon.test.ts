import { describe, expect, it } from "vitest";
import { SOON_FEATURES, soonVisible } from "./soon";
import { iconEntry } from "./icons/lexicon";

describe("yakında yer tutucuları", () => {
  it("varsayılan açık", () => {
    expect(soonVisible({})).toBe(true);
    expect(soonVisible({ VITE_SOON_FEATURES: "1" })).toBe(true);
  });
  it('VITE_SOON_FEATURES="0" hepsini gizler', () => {
    expect(soonVisible({ VITE_SOON_FEATURES: "0" })).toBe(false);
    expect(soonVisible({ VITE_SOON_FEATURES: " 0 " })).toBe(false);
  });
  it("gerçek çevrim içi katman (VITE_ONLINE=1) yer tutucuları kaldırır", () => {
    expect(soonVisible({ VITE_ONLINE: "1" })).toBe(false);
    expect(soonVisible({ VITE_ONLINE: "0" })).toBe(true);
  });
  it("her özelliğin ikonu sözlükte ve kimlikleri benzersiz", () => {
    const ids = new Set<string>();
    for (const f of SOON_FEATURES) {
      expect(iconEntry(f.icon), f.icon).toBeDefined();
      expect(ids.has(f.id)).toBe(false);
      ids.add(f.id);
    }
    expect(iconEntry("icon.world.soon")).toBeDefined();
  });
});
