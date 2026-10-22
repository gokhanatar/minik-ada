import { createProfile, TRASH_MAX, TRASH_WARN } from "@minik/core";
import { describe, expect, it } from "vitest";
import { restoreErrorKey, selectTrash } from "./model";

const base = createProfile({ playerId: "00000000-0000-4000-8000-000000000001", deviceId: "00000000-0000-4000-8000-000000000002", createdAt: 1, seed: 9, contentVersion: "1.0.0", appBuild: 1, manifestHash: "t" });
const withTrash = (trash: unknown[]) => ({ ...base, trash: trash as typeof base.trash });

describe("kutu görünümü", () => {
  it("türe göre geri getirme komutu; yeniden eskiye", () => {
    const v = selectTrash(
      withTrash([
        { uid: 5, at: 1, kind: "creation", data: { name: "Ev", emblem: [1, 2, 3] } },
        { uid: 6, at: 2, kind: "drawing", data: {} },
        { uid: 7, at: 3, kind: "islandObject", data: { ref: "deco.prop.crate_01", tuple: [] } },
        { uid: 8, at: 4, kind: "mystery", data: null },
      ]),
    );
    expect(v.items.map((i) => i.uid)).toEqual([8, 7, 6, 5]);
    expect(v.items[0]!.restore).toBeNull();
    expect(v.items[1]!.restore).toEqual({ type: "trash.restore", payload: { uid: 7, island: 0 } });
    expect(v.items[1]!.thumbRef).toBe("deco.prop.crate_01");
    expect(v.items[2]!.restore).toEqual({ type: "drawing.untrash", payload: { id: 6 } });
    expect(v.items[3]).toMatchObject({ kind: "creation", thumbRef: "-5", emblem: [1, 2, 3], name: "Ev" });
    expect(v.warn).toBe(false);
  });

  it("rozet dolulukta sarıya döner", () => {
    const mk = (n: number) => withTrash(Array.from({ length: n }, (_, i) => ({ uid: i + 1, at: i, kind: "drawing", data: {} })));
    expect(selectTrash(mk(TRASH_WARN - 1)).warn).toBe(false);
    expect(selectTrash(mk(TRASH_WARN)).warn).toBe(true);
    expect(selectTrash(mk(TRASH_MAX)).max).toBe(TRASH_MAX);
  });

  it("hata anahtarları", () => {
    expect(restoreErrorKey("not_in_trash")).toBe("ui.trash.error.gone");
    expect(restoreErrorKey("BLOCKED")).toBe("ui.trash.error.blocked");
  });
});
