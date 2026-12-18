import { describe, expect, it } from "vitest";
import { createProfile } from "../state/profile";
import { Store } from "../state/store";
import { createRegistry, economyBalance } from "../systems";
import { AS_THRESHOLDS, levelForCp } from "../shared/progression";
import { BATCH, REDO, UNDO } from "./dispatch";

const SIKKE = "cur.soft.sikke_01";
const WOOD = "res.raw.wood_01";
const PEARL = "cur.premium.inci_01";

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

const grant = (id: string, n: number) => ({ type: "economy.grant", payload: { id, n, reason: "test" } });
const spend = (id: string, n: number) => ({ type: "economy.spend", payload: { id, n, reason: "test" } });

describe("işlem hattı", () => {
  it("reddedilen komut durumu ve seq'i değiştirmez", () => {
    const s = newStore();
    const before = s.getState();
    const r = s.dispatch(spend(SIKKE, 5));
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.code).toBe("insufficient");
    expect(s.getState()).toBe(before);
  });

  it("bilinmeyen komut ve bozuk yük reddedilir", () => {
    const s = newStore();
    expect(s.dispatch({ type: "nope.nope", payload: {} }).ok).toBe(false);
    const bad = s.dispatch({ type: "economy.grant", payload: { id: SIKKE, n: 1.5, reason: "x" } });
    expect(bad.ok === false && bad.code).toBe("bad_payload");
  });

  it("toplu komut atomiktir: biri reddedilirse hiçbiri uygulanmaz", () => {
    const s = newStore();
    const r = s.dispatch({ type: BATCH, payload: { commands: [grant(SIKKE, 10), spend(WOOD, 1)] } });
    expect(r.ok).toBe(false);
    expect(economyBalance(s.getRoot(), SIKKE)).toBe(0);
    expect(s.getRoot().meta.seq).toBe(0);
  });

  it("20 komutluk toplu işlem tek geri al adımıdır", () => {
    const s = newStore();
    const commands = Array.from({ length: 20 }, (_, i) => grant(i % 2 ? SIKKE : WOOD, i + 1));
    expect(s.dispatch({ type: BATCH, payload: { commands } }).ok).toBe(true);
    expect(s.getRoot().undo).toHaveLength(1);
    expect(s.getRoot().meta.seq).toBe(1);
    expect(s.dispatch({ type: UNDO, payload: { stack: "island" } }).ok).toBe(true);
    expect(economyBalance(s.getRoot(), SIKKE)).toBe(0);
    expect(economyBalance(s.getRoot(), WOOD)).toBe(0);
    expect(s.dispatch({ type: REDO, payload: { stack: "island" } }).ok).toBe(true);
    expect(economyBalance(s.getRoot(), SIKKE)).toBe(2 + 4 + 6 + 8 + 10 + 12 + 14 + 16 + 18 + 20);
  });

  it("ters komut geçersizse geri al durur, yığın bozulmaz", () => {
    const s = newStore();
    s.dispatch(grant(SIKKE, 10)); // stack: [grant]; inverse is spend(10)
    s.dispatch(spend(SIKKE, 10), "system"); // a system spend also goes on the stack; separate gesture
    s.dispatch({ type: UNDO, payload: { stack: "island" } }); // undo the spend -> 10
    s.dispatch(spend(SIKKE, 7), "replay"); // replay does not write to the stack -> balance 3
    const undoBefore = s.getRoot().undo.length;
    const r = s.dispatch({ type: UNDO, payload: { stack: "island" } }); // grant tersi spend(10) > 3
    expect(r.ok === false && r.code).toBe("undo_blocked");
    expect(s.getRoot().undo.length).toBe(undoBefore);
    expect(economyBalance(s.getRoot(), SIKKE)).toBe(3);
  });

  it("İnci yalnızca wallet.* ile değişir, geri al yığınına girmez", () => {
    const s = newStore();
    expect(s.dispatch(grant(PEARL, 5)).ok).toBe(false);
    expect(s.dispatch({ type: "wallet.earnPearls", payload: { id: PEARL, n: 5, reason: "ach" } }).ok).toBe(true);
    expect(s.dispatch({ type: "wallet.spendPearls", payload: { id: PEARL, n: 3, reason: "shop" } }).ok).toBe(true);
    expect(s.getRoot().undo).toHaveLength(0);
    expect(s.getRoot().wallet.pendingUndo).toBeDefined();
    expect(s.getRoot().meta.integrity.spent[PEARL]).toBe(3);
  });

  it("olaylar işlemden sonra teslim edilir; abone hatası diğerlerini durdurmaz", () => {
    const s = newStore();
    const seen: string[] = [];
    s.events.subscribe(() => {
      throw new Error("bozuk abone");
    });
    s.events.subscribe((e) => seen.push(e.type));
    s.dispatch(grant(SIKKE, 1));
    expect(seen).toEqual(["economy.granted"]);
  });

  it("dev kipte durum dondurulur", () => {
    const s = newStore();
    s.dispatch(grant(SIKKE, 1));
    expect(Object.isFrozen(s.getRoot().wallet.currencies)).toBe(true);
  });
});

describe("Ada Seviyesi eşikleri", () => {
  it("artan ve iki bölgeli", () => {
    for (let n = 3; n <= 40; n++) expect(AS_THRESHOLDS[n]!).toBeGreaterThan(AS_THRESHOLDS[n - 1]!);
    expect(levelForCp(0)).toBe(1);
    expect(levelForCp(AS_THRESHOLDS[25]!)).toBe(25);
    expect(levelForCp(AS_THRESHOLDS[30]!, 25)).toBe(25);
    expect(AS_THRESHOLDS[40]! / AS_THRESHOLDS[20]!).toBeGreaterThan(10);
  });
});
