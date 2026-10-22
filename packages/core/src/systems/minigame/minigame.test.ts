import { describe, expect, it } from "vitest";
import { emptyContent } from "../../ports";
import { createProfile } from "../../state/profile";
import { Store } from "../../state/store";
import { createRegistry } from "../index";
import { candidates, FISH, NIGHT_ZONES, RECORD_COUNT, recordId, SHELLS } from "./catches";

const newStore = () =>
  new Store(
    createRegistry(),
    createProfile({ playerId: "5b1c2a9e-0f3d-4a7b-9c11-2e8f6d4a1b70", deviceId: "0a1b2c3d-4e5f-4a6b-8c7d-9e0f1a2b3c4d", createdAt: 1, seed: 5, contentVersion: "1.0.0", appBuild: 1, manifestHash: "t" }),
    { dev: true, content: emptyContent },
  );

describe("balık ve kabuk tablosu", () => {
  it("her gün evresi, hava ve mevsimde en az iki aday var (kaçırma yok)", () => {
    for (const ph of ["sunrise", "day", "sunset", "night"] as const)
      for (const w of ["clear", "rain", "snow", "fog"] as const)
        for (let se = 0; se < 4; se++) {
          expect(candidates(FISH, ph, w, se).length).toBeGreaterThanOrEqual(2);
          expect(candidates(SHELLS, ph, w, se).length).toBeGreaterThanOrEqual(2);
        }
  });

  it("koşul adayı değiştirir: gece yağmurunda gündüz balığı yok, karda kar balığı var", () => {
    const night = candidates(FISH, "night", "rain", 0).map((d) => d.id);
    expect(night).toContain("item.sea.fish_06");
    expect(night).not.toContain("item.sea.fish_03");
    expect(candidates(FISH, "day", "snow", 3).map((d) => d.id)).toContain("item.sea.fish_08");
    expect(candidates(FISH, "day", "clear", 1).map((d) => d.id)).not.toContain("item.sea.fish_08");
  });

  it("tablo kimlikleri benzersiz; 12 plak, gece plakları 6 bölgeye bağlı", () => {
    const ids = [...FISH, ...SHELLS].map((d) => d.id);
    expect(new Set(ids).size).toBe(12);
    expect(RECORD_COUNT).toBe(12);
    expect(recordId(11)).toBe("item.music.record_12");
    expect(NIGHT_ZONES).toHaveLength(6);
  });
});

describe("mini oyun komutları", () => {
  it("bina yokken tur ve stüdyo komutları reddedilir; yük şeması korunur", () => {
    const s = newStore();
    expect(s.dispatch({ type: "minigame.reel", payload: { kind: "fish", uid: 1 } }).ok).toBe(false);
    expect(s.dispatch({ type: "minigame.reel", payload: { kind: "boot", uid: 1 } }).ok).toBe(false);
    expect(s.dispatch({ type: "minigame.rhythm", payload: { pattern: 0, uid: 1 } }).ok).toBe(false);
    expect(s.dispatch({ type: "minigame.rhythm", payload: { pattern: 12, uid: 1 } }).ok).toBe(false);
    expect(s.dispatch({ type: "minigame.setAudio", payload: { base: -1, zone: -1, phase: 1, event: 1 } }).ok).toBe(false);
  });
});
