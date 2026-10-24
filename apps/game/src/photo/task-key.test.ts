import { createProfile, event, quest } from "@minik/core";
import type { SaveRoot } from "@minik/schema";
import { describe, expect, it } from "vitest";
import { photoTaskKey, THEME_KEY_BASE } from "./task-key";

const date = { year: 2026, month: 10, day: 24 };
const themes = { id: "evt.weekly.themes_01", template: "creative_week", weeklyThemes: [{ key: "a", picture: "p.a" }, { key: "b", picture: "p.b" }, { key: "c", picture: "p.c" }] };
const photoQuest = { id: "qst.test.photo_01", steps: [{ id: "s", objectives: [{ type: "photo_take", count: 2 }] }] };
const otherQuest = { id: "qst.test.place_01", steps: [{ id: "s", objectives: [{ type: "place", count: 1 }] }] };
const defs = new Map<string, unknown>([themes, photoQuest, otherQuest].map((d) => [d.id, d]));
const content = {
  get: <T,>(id: string) => defs.get(id) as T | undefined,
  withPrefix: (p: string) => [...defs.keys()].filter((k) => k.startsWith(`${p}.`)).sort(),
  rule: () => undefined,
};
const base = (): SaveRoot => createProfile({ playerId: "5b1c2a9e-0f3d-4a7b-9c11-2e8f6d4a1b70", deviceId: "0a1b2c3d-4e5f-4a6b-8c7d-9e0f1a2b3c4d", createdAt: 0, seed: 1, contentVersion: "1.0.0", appBuild: 1, manifestHash: "t" });
const withActive = (id: string, progress: number[]): SaveRoot => {
  const r = base();
  return { ...r, quests: { ...quest.questsOf(r), active: [{ id, step: 0, status: "active", progress, startedSeq: 1, lastSeq: 1 }] } };
};

describe("foto yenilik anahtarı (taskKey)", () => {
  it("görev yok: bu haftanın temasının yuvası (görev aralığından ayrı)", () => {
    const slot = event.weeklyTheme(content, date)!.slot;
    expect(photoTaskKey(base(), content, date)).toBe(THEME_KEY_BASE + slot);
  });

  it("açık foto görevi temadan önce gelir; anahtar içerik listesindeki sıradır", () => {
    const ix = content.withPrefix("qst").indexOf(photoQuest.id);
    expect(photoTaskKey(withActive(photoQuest.id, [0]), content, date)).toBe(ix);
  });

  it("foto hedefi dolmuşsa ya da görev foto görevi değilse tema kullanılır", () => {
    const slot = event.weeklyTheme(content, date)!.slot;
    expect(photoTaskKey(withActive(photoQuest.id, [2]), content, date)).toBe(THEME_KEY_BASE + slot);
    expect(photoTaskKey(withActive(otherQuest.id, [0]), content, date)).toBe(THEME_KEY_BASE + slot);
  });

  it("tema tanımı da görev de yoksa anahtar verilmez", () => {
    const empty = { get: () => undefined, withPrefix: () => [], rule: () => undefined };
    expect(photoTaskKey(base(), empty, date)).toBeUndefined();
  });

  it("haftalar arası tema anahtarı değişir (yeni hafta = yeni anahtar)", () => {
    const k1 = photoTaskKey(base(), content, date);
    const k2 = photoTaskKey(base(), content, { year: 2026, month: 10, day: 31 });
    expect(k1).not.toBe(k2);
  });
});
