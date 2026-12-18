import { describe, expect, it } from "vitest";
import { MAX_SUBJECTS, subjectsInFrame, subjectTagsOf, type ProjectorLike, type SubjectTarget } from "./subjects";

// Simple screen: x,z world -> pixels (1 m = 10 px, depth fixed at 1); z < 0 is behind the camera.
const proj: ProjectorLike = {
  project: (x, _y, z) => (z < 0 ? null : { x: x * 10, y: z * 10, depth: 1 }),
  pxPerM: () => 10,
};
const frame = { x: 0, y: 0, w: 200, h: 200 };
const tgt = (uid: number, x: number, z: number, radius: number, tags: string[]): SubjectTarget => ({ uid, cx: x, cy: 0, cz: z, radius, tags });

describe("foto konu etiketleri", () => {
  it("etiketleri süzer: biçim, konu olmayanlar, tekil, sıralı", () => {
    expect(subjectTagsOf(["variant", "Bad", "tree", "wood", "plant", "tree", "9x"])).toEqual(["plant", "tree"]);
    expect(subjectTagsOf(undefined)).toEqual([]);
  });

  it("yalnızca kadraj içindeki ve yeterince büyük nesneler sayılır", () => {
    const list = [
      tgt(1, 10, 10, 2, ["bench"]), // 20 px radius: area ~1257 > 2% x 40000 = 800
      tgt(2, 10, 12, 0.5, ["lamp"]), // too small (area ~78)
      tgt(3, 50, 10, 3, ["tree"]), // outside the frame (x = 500)
      tgt(4, 10, -5, 3, ["flower"]), // behind the camera
    ];
    expect(subjectsInFrame(list, proj, frame)).toEqual(["bench"]);
  });

  it("sıra belirleyici: ekran alanı büyükten küçüğe, eşitlikte uid; girdi sırası etkisiz", () => {
    const a = tgt(7, 5, 5, 2, ["rock"]);
    const b = tgt(3, 8, 5, 3, ["tree"]);
    const c = tgt(2, 12, 5, 2, ["bush"]);
    const r1 = subjectsInFrame([a, b, c], proj, frame);
    const r2 = subjectsInFrame([c, b, a], proj, frame);
    expect(r1).toEqual(["tree", "bush", "rock"]);
    expect(r2).toEqual(r1);
  });

  it("nesne başına etiketler eklenir (baskınlık sayımı); en çok 32", () => {
    const many = Array.from({ length: 40 }, (_, i) => tgt(i + 1, 5 + (i % 10), 5, 2, ["tree", "plant"]));
    const out = subjectsInFrame(many, proj, frame);
    expect(out).toHaveLength(MAX_SUBJECTS);
    expect(out.filter((x) => x === "tree")).toHaveLength(16);
  });

  it("etiketsiz nesne ve boş sahne boş verir", () => {
    expect(subjectsInFrame([], proj, frame)).toEqual([]);
    expect(subjectsInFrame([tgt(1, 5, 5, 3, ["variant"])], proj, frame)).toEqual([]);
  });
});
