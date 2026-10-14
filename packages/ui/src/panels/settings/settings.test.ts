import { createProfile, createRegistry, Store } from "@minik/core";
import { describe, expect, it } from "vitest";
import { groupCode, portOf, selectSettingsData, setCmd, textScalePatch, tierCmd, toggleRelaxation, volumePatch } from "./model";

const newStore = () =>
  new Store(
    createRegistry(),
    createProfile({
      playerId: "5b1c2a9e-0f3d-4a7b-9c11-2e8f6d4a1b70",
      deviceId: "0a1b2c3d-4e5f-4a6b-8c7d-9e0f1a2b3c4d",
      createdAt: 1,
      seed: 7,
      contentVersion: "1.0.0",
      appBuild: 1,
      manifestHash: "core",
    }),
    { dev: true },
  );

describe("ayarlar paneli modeli (İP-02)", () => {
  it("yeni profil: Çocuk Modu, varsayılan harcama sınırı, ses dalları dolu", () => {
    const s = selectSettingsData(newStore().getRoot());
    expect(s.relaxations).toEqual([]);
    expect(s.spendLimit).toBe(250);
    expect(s.volume.master).toBe(100);
    expect(s.textScale).toBeGreaterThanOrEqual(85);
  });

  it("her ayar settings.set ile kayda yazılır: ses, metin ölçeği, anahtarlar, el, titreşim, kademe", () => {
    const st = newStore();
    const run = (cmd: { type: string; payload: unknown }) => {
      const r = st.dispatch(cmd);
      expect(r.ok, JSON.stringify(cmd)).toBe(true);
    };
    run(setCmd(volumePatch(st.getRoot(), "music", 35)));
    run(setCmd(textScalePatch(147)));
    run(setCmd({ labels: false, highContrast: true, reducedMotion: true, reducedEffects: true, handed: "left", haptics: 0 }));
    run(tierCmd("free"));
    const s = selectSettingsData(st.getRoot());
    expect(s.volume.music).toBe(35);
    expect(s.volume.ui).toBe(selectSettingsData(newStore().getRoot()).volume.ui);
    expect(s.textScale).toBe(145);
    expect([s.labels, s.highContrast, s.reducedMotion, s.reducedEffects, s.handed, s.haptics]).toEqual([false, true, true, true, "left", 0]);
    expect(s.tier).toBe("free");
  });

  it("metin ölçeği %85-150 aralığına ve 5'lik adıma sıkışır", () => {
    expect(textScalePatch(10)).toEqual({ textScale: 85 });
    expect(textScalePatch(999)).toEqual({ textScale: 150 });
    expect(textScalePatch(112)).toEqual({ textScale: 110 });
  });

  it("gevşetme kapısız reddedilir (gate_required), sıkılaştırma kapı istemez", () => {
    const st = newStore();
    const r = st.dispatch(setCmd({ relaxations: toggleRelaxation([], "shareSheet", true) }));
    expect(r.ok ? "ok" : r.code).toBe("gate_required");
    expect(st.dispatch({ type: "settings.set", payload: { set: { relaxations: ["shareSheet"] }, gate: "settings" } }).ok).toBe(true);
    expect(st.dispatch(setCmd({ relaxations: toggleRelaxation(["shareSheet"], "shareSheet", false) })).ok).toBe(true);
    expect(selectSettingsData(st.getRoot()).relaxations).toEqual([]);
  });

  it("destek kodu 4'lü gruplanır; port argümandan yapısal okunur", () => {
    expect(groupCode("ABCD1234WXYZ")).toBe("ABCD 1234 WXYZ");
    expect(portOf({})).toBeNull();
    expect(portOf({ port: { setLocale: () => 0, setGated: () => 0, gate: {} } })).not.toBeNull();
  });
});
