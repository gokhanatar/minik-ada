import { describe, expect, it } from "vitest";
import { MemoryDb } from "./memory";

describe("bellek ici Db: gercek Firestore gibi `undefined` degeri reddeder", () => {
  it("set / update / islem icinde, ic ice nesne ve dizide", async () => {
    const db = new MemoryDb();
    await expect(db.set("a/1", { x: undefined })).rejects.toThrow(/firestore_undefined/);
    await expect(db.set("a/1", { x: { y: [1, undefined] } })).rejects.toThrow(/firestore_undefined:a\/1:x\.y\[1\]/);
    await db.set("a/1", { x: 1, y: null });
    await expect(db.update("a/1", { x: undefined })).rejects.toThrow(/firestore_undefined/);
    await expect(db.runTransaction(async (tx) => void tx.set("a/2", { v: undefined }))).rejects.toThrow(/firestore_undefined/);
    await expect(db.runTransaction(async (tx) => void tx.update("a/1", { v: undefined }))).rejects.toThrow(/firestore_undefined/);
    expect(await db.get("a/2")).toBeUndefined();
    await db.runTransaction(async (tx) => void tx.set("a/3", { v: null, n: 0, s: "" }));
    expect(await db.get("a/3")).toEqual({ v: null, n: 0, s: "" });
  });
});
