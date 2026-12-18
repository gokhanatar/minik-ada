import { describe, expect, it } from "vitest";
import { createProfile } from "../../state/profile";
import { createRegistry } from "..";
import { Store } from "../../state/store";

function store() {
  const root = createProfile({ playerId: "5b1c2a9e-0f3d-4a7b-9c11-2e8f6d4a1b70", deviceId: "0a1b2c3d-4e5f-4a6b-8c7d-9e0f1a2b3c4d", createdAt: 0, seed: 1, contentVersion: "1.0.0", appBuild: 1, manifestHash: "t" });
  return new Store(createRegistry(), root, { dev: true });
}

const coins = (s: Store) => s.getRoot().wallet.currencies[String(s.getRoot().idTable.indexOf("cur.soft.sikke_01"))] ?? 0;

const STEP = "tut.arrive.bottle_01";

describe("tutorial komutları", () => {
  it("bayrak yazar; aynı değer etkisiz; anahtar kümesi sınırlı", () => {
    const s = store();
    expect(s.dispatch({ type: "tutorial.flag", payload: { key: "hud.me", value: true } }).ok).toBe(true);
    expect(s.getRoot().player.flags["hud.me"]).toBe(true);
    const seq = s.getRoot().meta.seq;
    expect(s.dispatch({ type: "tutorial.flag", payload: { key: "hud.me", value: true } }).ok).toBe(true);
    expect(s.getRoot().player.flags).toEqual({ "tut.on": true, "hud.me": true });
    expect(seq).toBeGreaterThan(0);
    // Flags cannot be written to settings or other branches.
    expect(s.dispatch({ type: "tutorial.flag", payload: { key: "player.admin", value: true } }).ok).toBe(false);
  });

  it("adım bitince ödül bir kez verilir; geri al yığınına girmez", () => {
    const s = store();
    const r = s.dispatch({ type: "tutorial.finish", payload: { id: STEP, state: "done", cp: 50 } });
    expect(r.ok).toBe(true);
    expect(s.getRoot().islands[0]!.cp).toBe(50);
    expect(s.getRoot().player.flags[`${STEP}.done`]).toBe(true);
    s.dispatch({ type: "tutorial.finish", payload: { id: STEP, state: "done", cp: 50 } });
    expect(s.getRoot().islands[0]!.cp).toBe(50);
    expect(s.getRoot().undo).toHaveLength(0);
  });

  it("sandık Sikkesi; atlanan adım sonradan yapılınca ödülünü alır", () => {
    const s = store();
    const id = "tut.self.chest_04";
    s.dispatch({ type: "tutorial.finish", payload: { id, state: "skipped", coins: 400 } });
    expect(coins(s)).toBe(0);
    s.dispatch({ type: "tutorial.finish", payload: { id, state: "done", coins: 400 } });
    expect(coins(s)).toBe(400);
    // After `done`, `skipped` is rejected (a step does not go back).
    expect(s.dispatch({ type: "tutorial.finish", payload: { id, state: "skipped" } }).ok).toBe(false);
  });
});
