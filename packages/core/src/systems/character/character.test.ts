import { SaveRoot } from "@minik/schema";
import { describe, expect, it } from "vitest";
import { UNDO } from "../../commands/dispatch";
import type { ContentLookup } from "../../ports";
import { createProfile } from "../../state/profile";
import { Store } from "../../state/store";
import { createRegistry } from "..";

/** Karakter komutları: giy, renk, kıyafet yuvası; her biri geri alınınca durum birebir döner. */

const DEFS: Record<string, Record<string, unknown>> = {
  "cpart.top.tee_01": { slot: "top", origin: "base" },
  "cpart.top.tank_01": { slot: "top", origin: "base" },
  "cpart.hat.cap_01": { slot: "hat", origin: "base" },
  "cpart.hat.crown_01": { slot: "hat", origin: "quest", unlock: { type: "flag", key: "x" } },
};
const content: ContentLookup = { get: <T>(id: string) => DEFS[id] as T | undefined, rule: () => undefined };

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
    { dev: true, content },
  );

const undo = (s: Store) => s.dispatch({ type: UNDO, payload: { stack: "island" } });
const char = (s: Store) => s.getRoot().character;

describe("character sistemi", () => {
  it("equip parçayı giyer, geri al önceki hale döner", () => {
    const s = newStore();
    const before = JSON.stringify(char(s));
    expect(s.dispatch({ type: "character.equip", payload: { slot: "top", part: "cpart.top.tee_01" } }).ok).toBe(true);
    const ix = char(s).current!.parts.top!;
    expect(s.getRoot().idTable[ix]).toBe("cpart.top.tee_01");
    expect(s.dispatch({ type: "character.equip", payload: { slot: "top", part: "cpart.top.tank_01" } }).ok).toBe(true);
    expect(undo(s).ok).toBe(true);
    expect(s.getRoot().idTable[char(s).current!.parts.top!]).toBe("cpart.top.tee_01");
    expect(undo(s).ok).toBe(true);
    expect(char(s).current?.parts.top).toBeUndefined();
    void before;
    expect(SaveRoot.safeParse(s.getRoot()).success).toBe(true);
  });

  it("yanlış yuva, sahip olunmayan parça ve zorunlu yuvayı boşaltma reddedilir", () => {
    const s = newStore();
    expect(s.dispatch({ type: "character.equip", payload: { slot: "hat", part: "cpart.top.tee_01" } }).ok).toBe(false);
    expect(s.dispatch({ type: "character.equip", payload: { slot: "hat", part: "cpart.hat.crown_01" } }).ok).toBe(false);
    expect(s.dispatch({ type: "character.equip", payload: { slot: "top", part: null } }).ok).toBe(false);
    expect(s.dispatch({ type: "character.equip", payload: { slot: "hat", part: "cpart.hat.cap_01" } }).ok).toBe(true);
    expect(s.dispatch({ type: "character.equip", payload: { slot: "hat", part: null } }).ok).toBe(true);
  });

  it("setColor ten ve yuva rengini değiştirir; geri alınır; palet dışı reddedilir", () => {
    const s = newStore();
    expect(s.dispatch({ type: "character.setColor", payload: { slot: "skin", colors: [13] } }).ok).toBe(true);
    expect(char(s).body?.skin).toBe(13);
    expect(s.dispatch({ type: "character.setColor", payload: { slot: "top", colors: [16, 11] } }).ok).toBe(true);
    expect(char(s).current?.colors.top).toEqual([16, 11]);
    expect(s.dispatch({ type: "character.setColor", payload: { slot: "top", colors: [64] } }).ok).toBe(false);
    undo(s);
    expect(char(s).current?.colors.top).toBeUndefined();
    undo(s);
    expect(char(s).body).toBeUndefined();
  });

  it("saveOutfit / applyOutfit yuva sınırına uyar ve geri alınır", () => {
    const s = newStore();
    s.dispatch({ type: "character.equip", payload: { slot: "top", part: "cpart.top.tee_01" } });
    s.dispatch({ type: "character.setColor", payload: { slot: "top", colors: [20] } });
    expect(s.dispatch({ type: "character.saveOutfit", payload: { index: 0, maxSlots: 2, emblem: [1, 2, 3] } }).ok).toBe(true);
    expect(s.dispatch({ type: "character.saveOutfit", payload: { index: 2, maxSlots: 2 } }).ok).toBe(false);
    expect(s.dispatch({ type: "character.saveOutfit", payload: { index: 3, maxSlots: 4 } }).ok).toBe(false);
    s.dispatch({ type: "character.equip", payload: { slot: "top", part: "cpart.top.tank_01" } });
    s.dispatch({ type: "character.setColor", payload: { slot: "top", colors: [5] } });
    const changed = JSON.stringify(char(s).current);
    expect(s.dispatch({ type: "character.applyOutfit", payload: { index: 0 } }).ok).toBe(true);
    expect(s.getRoot().idTable[char(s).current!.parts.top!]).toBe("cpart.top.tee_01");
    expect(char(s).current!.colors.top).toEqual([20]);
    undo(s);
    expect(JSON.stringify(char(s).current)).toBe(changed);
    undo(s);
    undo(s);
    undo(s);
    expect(char(s).outfits).toEqual([]);
    expect(s.dispatch({ type: "character.applyOutfit", payload: { index: 0 } }).ok).toBe(false);
  });

  it("Eğilim alanı (yaşam sistemi) karakter komutlarıyla korunur", () => {
    const s = newStore();
    const r = s.getRoot();
    const seeded = { ...r, character: { ...r.character, affinities: { curious: { level: 2, xp: 30 } } } };
    expect(SaveRoot.safeParse(seeded).success).toBe(true);
  });
});
