import { describe, expect, it } from "vitest";
import { createProfile } from "../../state/profile";
import { Store } from "../../state/store";
import { createRegistry } from "..";
import { TRASH_AGE_MS, TRASH_MAX } from "../../shared/trash";

const DAY = 24 * 60 * 60 * 1000;

function store(entries = 0): Store {
  const root = createProfile({ playerId: "00000000-0000-4000-8000-000000000001", deviceId: "00000000-0000-4000-8000-000000000002", createdAt: 1, seed: 9, contentVersion: "1.0.0", appBuild: 1, manifestHash: "t" });
  const trash = Array.from({ length: entries }, (_, i) => ({ uid: 1000 + i, at: i, kind: "junk", data: null, wall: 1_000 + i }));
  return new Store(createRegistry(), { ...root, trash }, { dev: true });
}
const must = (r: ReturnType<Store["dispatch"]>) => {
  if (!r.ok) throw new Error(`${r.code} ${r.reasons.join(",")}`);
  return r;
};

describe("kutu: dolunca en eskiyi düşür", () => {
  it("201. silme reddedilmez; en eski öğe düşer, yenisi kutuya girer", () => {
    const s = store(TRASH_MAX);
    must(s.dispatch({ type: "drawing.create", payload: {} }));
    const id = s.getRoot().drawings[0]!.id;
    must(s.dispatch({ type: "drawing.delete", payload: { id } }));
    const t = s.getRoot().trash;
    expect(t).toHaveLength(TRASH_MAX);
    expect(t[0]!.uid).toBe(1001);
    expect(t[TRASH_MAX - 1]!.kind).toBe("drawing");
    must(s.dispatch({ type: "drawing.untrash", payload: { id } }));
    expect(s.getRoot().drawings).toHaveLength(1);
  });
});

describe("kutu: 7 gün temizliği (cihaz saati)", () => {
  it("eski öğeler atılır, yeniler kalır; damgasız öğeye damga vurulur", () => {
    const s = store(0);
    const root = s.getRoot();
    const now = 100 * DAY;
    const s2 = new Store(createRegistry(), { ...root, trash: [
      { uid: 1, at: 0, kind: "x", data: null, wall: now - TRASH_AGE_MS },
      { uid: 2, at: 0, kind: "x", data: null, wall: now - TRASH_AGE_MS + 1 },
      { uid: 3, at: 0, kind: "x", data: null },
    ] }, { dev: true });
    must(s2.dispatch({ type: "trash.sweep", payload: { nowMs: now } }));
    const t = s2.getRoot().trash;
    expect(t.map((e) => e.uid)).toEqual([2, 3]);
    expect(t[1]!.wall).toBe(now);
    expect(s2.getRoot().meta.lastSeenAt).toBe(now);
  });

  it("saat geri alınmışsa o açılışta temizlik yapılmaz; son görülen geri düşmez", () => {
    const now = 100 * DAY;
    const s = store(0);
    const s2 = new Store(createRegistry(), { ...s.getRoot(), meta: { ...s.getRoot().meta, lastSeenAt: now }, trash: [{ uid: 1, at: 0, kind: "x", data: null, wall: 1 }] }, { dev: true });
    must(s2.dispatch({ type: "trash.sweep", payload: { nowMs: now - DAY } }));
    expect(s2.getRoot().trash).toHaveLength(1);
    expect(s2.getRoot().meta.lastSeenAt).toBe(now);
    must(s2.dispatch({ type: "trash.sweep", payload: { nowMs: now } }));
    expect(s2.getRoot().trash).toHaveLength(0);
  });

  it("boşalt: kutu tamamen temizlenir", () => {
    const s = store(5);
    must(s.dispatch({ type: "trash.empty", payload: {} }));
    expect(s.getRoot().trash).toHaveLength(0);
  });
});
