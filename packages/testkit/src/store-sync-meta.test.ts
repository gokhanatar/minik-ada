import { describe, expect, it } from "vitest";
import { fundStore, loadRepoContent, newGameStore } from "./content-fixture";

describe("Store.setSyncMeta: bulut senkron onayı", () => {
  it("yalnızca meta.sync değişir; içerik, seq ve oturum durumu (yinele yığını) korunur; dinleyiciler haberdar olur", () => {
    const content = loadRepoContent();
    const store = newGameStore(content);
    fundStore(store, 10);
    const before = store.getRoot();
    const session = store.getState().session;
    let notified = 0;
    store.subscribe(() => notified++);
    const sync = { vector: { [before.meta.deviceId]: before.meta.seq }, lastUploadedSeq: before.meta.seq };
    store.setSyncMeta(sync);
    const after = store.getRoot();
    expect(after.meta.sync).toEqual(sync);
    expect(after.meta.seq).toBe(before.meta.seq);
    expect(after.wallet).toBe(before.wallet);
    expect(after.islands).toBe(before.islands);
    expect(store.getState().session).toBe(session);
    expect(notified).toBe(1);
  });
});
