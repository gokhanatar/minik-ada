import { describe, expect, it } from "vitest";
import { emptyContent } from "../../ports";
import { createProfile } from "../../state/profile";
import { Store } from "../../state/store";
import { createRegistry } from "../index";
import { quest } from "../../index";
import { dominantSubject, photoNoveltyKey } from "./index";

const { OBJECTIVE_EVENT_MAP } = quest;

const newStore = () =>
  new Store(
    createRegistry(),
    createProfile({ playerId: "5b1c2a9e-0f3d-4a7b-9c11-2e8f6d4a1b70", deviceId: "0a1b2c3d-4e5f-4a6b-8c7d-9e0f1a2b3c4d", createdAt: 1, seed: 5, contentVersion: "1.0.0", appBuild: 1, manifestHash: "t" }),
    { dev: true, content: emptyContent },
  );

describe("foto kayıt komutları", () => {
  it("photo.record: görevin beklediği olayı yayar, sayacı artırır, geri al yığınına girmez", () => {
    const s = newStore();
    const before = s.getRoot().undo.length;
    const r = s.dispatch({ type: "photo.record", payload: { kind: "island", ratio: "9:16", subjects: ["bench", "character", "bench"] } });
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    const ev = r.events.find((e) => e.type === "photo.taken");
    expect(ev?.data).toEqual({ kind: "island", ratio: "9:16", subjects: ["bench", "character"] });
    expect(OBJECTIVE_EVENT_MAP.photo_take.events).toContain("photo.taken");
    expect(s.getRoot().collections.counters?.["photo_take"]).toBe(1);
    expect(s.getRoot().undo.length).toBe(before);
  });

  it("sharecard.record: sharecard.created olayı ve sayaç", () => {
    const s = newStore();
    const r = s.dispatch({ type: "sharecard.record", payload: { template: "share.card.island_welcome_01", ratio: "1:1" } });
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.events.map((e) => e.type)).toContain("sharecard.created");
    expect(OBJECTIVE_EVENT_MAP.share_card.events).toContain("sharecard.created");
    s.dispatch({ type: "sharecard.record", payload: { template: "share.card.emblem_only_01", ratio: "16:9" } });
    expect(s.getRoot().collections.counters?.["share_card"]).toBe(2);
  });

  it("geçersiz yük reddedilir (oran, şablon kimliği, etiket biçimi)", () => {
    const s = newStore();
    expect(s.dispatch({ type: "photo.record", payload: { kind: "island", ratio: "3:2" } }).ok).toBe(false);
    expect(s.dispatch({ type: "photo.record", payload: { kind: "island", ratio: "1:1", subjects: ["Bad Tag"] } }).ok).toBe(false);
    expect(s.dispatch({ type: "sharecard.record", payload: { template: "deco.seat.bench_01", ratio: "1:1" } }).ok).toBe(false);
  });
});

describe("foto CP (docs/24 §3.1 cp.photo, AS kotası 3)", () => {
  const shoot = (s: ReturnType<typeof newStore>, kind: "island" | "visit" | "atelier" = "island") =>
    s.dispatch({ type: "photo.record", payload: { kind, ratio: "1:1", subjects: [] } });
  const cp = (s: ReturnType<typeof newStore>) => s.getRoot().islands[0]!.cp;

  it("AS başına ilk 3 kare 30 CP verir, 4. ve sonrası vermez", () => {
    const s = newStore();
    const gains: number[] = [];
    for (let i = 0; i < 5; i++) {
      const b = cp(s);
      expect(shoot(s).ok).toBe(true);
      gains.push(cp(s) - b);
    }
    expect(gains).toEqual([30, 30, 30, 0, 0]);
    expect(s.getRoot().collections.counters?.["photo_take"]).toBe(5);
  });

  it("AS değişince kota sıfırlanır (tamsayı yuva anahtarları)", () => {
    const s = newStore();
    for (let i = 0; i < 3; i++) shoot(s);
    const r = s.getRoot();
    s.reset({ ...r, islands: r.islands.map((i, k) => (k === 0 ? { ...i, level: i.level + 1 } : i)) });
    const b = cp(s);
    shoot(s);
    expect(cp(s) - b).toBe(30);
  });

  it("Serbest Atölye karesi (atelier) CP vermez ve kota harcamaz", () => {
    const s = newStore();
    shoot(s, "atelier");
    expect(cp(s)).toBe(0);
    for (let i = 0; i < 3; i++) shoot(s);
    expect(cp(s)).toBe(90);
  });

  it("foto komutu geri al yığınına girmez", () => {
    const s = newStore();
    const before = s.getRoot().undo.length;
    shoot(s);
    expect(s.getRoot().undo.length).toBe(before);
  });
});

describe("foto yenilik çarpanı (docs/24 §3.2 kural 8, AS 21+)", () => {
  const atLevel = (level: number) => {
    const s = newStore();
    const r = s.getRoot();
    s.reset({ ...r, islands: r.islands.map((i, k) => (k === 0 ? { ...i, level } : i)) });
    return s;
  };
  const cp = (s: ReturnType<typeof newStore>) => s.getRoot().islands[0]!.cp;
  const shoot = (s: ReturnType<typeof newStore>, subjects: string[], taskKey?: number, kind: "island" | "atelier" = "island") => {
    const b = cp(s);
    const r = s.dispatch({ type: "photo.record", payload: { kind, ratio: "1:1", subjects, ...(taskKey !== undefined ? { taskKey } : {}) } });
    expect(r.ok).toBe(true);
    return cp(s) - b;
  };

  it("baskın etiket: en sık, eşitlikte sözlük sırasında ilki; boşsa yok", () => {
    expect(dominantSubject(["tree", "bench", "tree"])).toBe("tree");
    expect(dominantSubject(["tree", "bench"])).toBe("bench");
    expect(dominantSubject([])).toBeNull();
    expect(photoNoveltyKey({ subjects: [] })).toBeNull();
    expect(photoNoveltyKey({ subjects: [], taskKey: 7 })).not.toBe(photoNoveltyKey({ subjects: [], taskKey: 8 }));
    expect(photoNoveltyKey({ subjects: ["bench"], taskKey: 7 })).toBe(photoNoveltyKey({ subjects: ["tree"], taskKey: 7 }));
  });

  it("AS 21 öncesi aynı anahtar tekrar da tam CP verir", () => {
    const s = atLevel(20);
    expect([shoot(s, ["bench"]), shoot(s, ["bench"])]).toEqual([30, 30]);
  });

  it("AS 21+: yeni anahtar 30, tekrar eden anahtar 4 CP (alt sınır 1, %15 aşağı yuvarlama)", () => {
    const s = atLevel(21);
    expect(shoot(s, ["bench"])).toBe(30);
    expect(shoot(s, ["bench"])).toBe(4);
    expect(shoot(s, ["tree", "tree", "bench"])).toBe(30);
    // Kota dolu: CP yok.
    expect(shoot(s, ["flower"])).toBe(0);
  });

  it("taskKey etiketten önce gelir; farklı görev yeni sayılır", () => {
    const s = atLevel(25);
    expect(shoot(s, ["bench"], 3)).toBe(30);
    expect(shoot(s, ["tree"], 3)).toBe(4);
    expect(shoot(s, ["tree"], 4)).toBe(30);
  });

  it("anahtar sonraki AS'de de hatırlanır; kota dolu kare anahtarı yakmaz; atelier etkilemez", () => {
    const s = atLevel(21);
    shoot(s, [], 1);
    shoot(s, [], 2);
    shoot(s, [], 3);
    expect(shoot(s, [], 9)).toBe(0);
    const r = s.getRoot();
    s.reset({ ...r, islands: r.islands.map((i, k) => (k === 0 ? { ...i, level: 22 } : i)) });
    expect(shoot(s, [], 9)).toBe(30);
    expect(shoot(s, [], 1)).toBe(4);
    expect(shoot(s, [], 77, "atelier")).toBe(0);
    expect(shoot(s, [], 77)).toBe(30);
  });

  it("anahtarsız kare (konu yok, görev yok) her zaman yenidir", () => {
    const s = atLevel(21);
    expect([shoot(s, []), shoot(s, [])]).toEqual([30, 30]);
  });
});
