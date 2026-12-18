import { PALETTE_SLOTS, savedPalettes } from "@minik/core";
import { describe, expect, it } from "vitest";
import { fundStore, loadRepoContent, newGameStore } from "./content-fixture";

/** My own palette (docs/14 §3.7): save, delete, undo; 12 slots; 8 colors. */

const setup = () => {
  const store = newGameStore(loadRepoContent());
  fundStore(store);
  return store;
};

describe("palette komutları", () => {
  it("kaydet ve sil editör yığınında geri alınır", () => {
    const store = setup();
    expect(store.dispatch({ type: "palette.save", payload: { colors: [1, 5, 9] } }).ok).toBe(true);
    expect(store.dispatch({ type: "palette.save", payload: { colors: [2] } }).ok).toBe(true);
    expect(savedPalettes(store.getRoot())).toEqual([[1, 5, 9], [2]]);
    expect(store.dispatch({ type: "palette.delete", payload: { index: 0 } }).ok).toBe(true);
    expect(savedPalettes(store.getRoot())).toEqual([[2]]);
    expect(store.dispatch({ type: "history.undo", payload: { stack: "editor" } }).ok).toBe(true);
    expect(savedPalettes(store.getRoot())).toEqual([[1, 5, 9], [2]]);
    expect(store.dispatch({ type: "history.undo", payload: { stack: "editor" } }).ok).toBe(true);
    expect(savedPalettes(store.getRoot())).toEqual([[1, 5, 9]]);
  });

  it("aynı palet ikinci kez, 9 renk ve 13. palet reddedilir", () => {
    const store = setup();
    expect(store.dispatch({ type: "palette.save", payload: { colors: [3, 4] } }).ok).toBe(true);
    expect(store.dispatch({ type: "palette.save", payload: { colors: [3, 4] } }).ok).toBe(false);
    expect(store.dispatch({ type: "palette.save", payload: { colors: [0, 1, 2, 3, 4, 5, 6, 7, 8] } }).ok).toBe(false);
    for (let i = 1; i < PALETTE_SLOTS; i++) expect(store.dispatch({ type: "palette.save", payload: { colors: [i + 10] } }).ok).toBe(true);
    const full = store.dispatch({ type: "palette.save", payload: { colors: [99] } });
    expect(full.ok).toBe(false);
    expect(savedPalettes(store.getRoot())).toHaveLength(PALETTE_SLOTS);
  });

  it("var olmayan palet silinemez", () => {
    const store = setup();
    expect(store.dispatch({ type: "palette.delete", payload: { index: 3 } }).ok).toBe(false);
  });
});
