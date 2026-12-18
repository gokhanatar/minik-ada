import fc from "fast-check";
import { describe, expect, it } from "vitest";
import type { Store } from "../../state/store";
import { mergeBoxes, snapAngle, snapPart, type Magnet } from ".";
import { BLOCK, fakeContent, PLATFORM, POST, testStore } from "./test-content";

const content = fakeContent();
const OFF: Magnet = { socket: false, surface: false, guides: false, grid: 0, angle: 1 };

function setup(): { s: Store; id: number } {
  const s = testStore(content);
  s.dispatch({ type: "creation.create", payload: { maxParts: 150 } });
  const id = s.getRoot().creations[0]!.id;
  return { s, id };
}
const add = (s: Store, creation: number, ref: string, pos: [number, number, number], yaw = 0) => {
  const r = s.dispatch({ type: "creation.addPart", payload: { creation, ref, pos, yaw } });
  if (!r.ok) throw new Error(r.code);
};
const snap = (s: Store, id: number, ref: string, pos: [number, number, number], magnet: Partial<Magnet>, extra: Record<string, unknown> = {}) =>
  snapPart({ root: s.getRoot(), content, creation: s.getRoot().creations[0]!, part: { ref }, raw: { pos, yaw: 0, tilt: 0, scale: [4, 4, 4] }, magnet: { ...OFF, ...magnet }, ...extra });

describe("snap motoru (docs/15 §3.10)", () => {
  it("soket: yakın uyumlu soket parçayı tam oturtur; sonuç doğrudan addPart yüküdür", () => {
    const { s, id } = setup();
    add(s, id, BLOCK, [64, 0, 64]);
    const r = snap(s, id, BLOCK, [67, 20, 62], { socket: true });
    expect(r.kind).toBe("socket");
    expect(r.transform.pos).toEqual([64, 16, 64]);
    expect(r.socketPair).toEqual({ s: 1, pid: 1, t: 0 });
    const ok = s.dispatch({ type: "creation.addPart", payload: { creation: id, ref: BLOCK, pos: r.transform.pos, yaw: r.transform.yaw, link: [r.socketPair!.s, r.socketPair!.pid, r.socketPair!.t] } });
    expect(ok.ok).toBe(true);
    expect(s.getRoot().creations[0]!.edges).toEqual([[1, 0, 2, 1]]);
  });

  it("soket yarıçap dışında yakalamaz; histerezis 1.5 x yarıçapa kadar tutar", () => {
    const { s, id } = setup();
    add(s, id, BLOCK, [64, 0, 64]);
    expect(snap(s, id, BLOCK, [64, 36, 64], { socket: true }).kind).toBe("free");
    const sticky = snap(s, id, BLOCK, [64, 33, 64], { socket: true }, { sticky: { s: 1, pid: 1, t: 0 } });
    expect(sticky.kind).toBe("socket");
  });

  it("pim-delik: yatay soket yaw'ı belirler; uyumsuz tip yakalanmaz", () => {
    const { s, id } = setup();
    add(s, id, POST, [52, 0, 52]);
    const r = snap(s, id, PLATFORM, [60, 34, 60], { socket: true });
    expect(r.kind).toBe("socket");
    expect(r.transform.pos).toEqual([64, 32, 64]);
  });

  it("yüzey: pivotun altındaki en üst yüzeye oturur", () => {
    const { s, id } = setup();
    add(s, id, PLATFORM, [64, 0, 64]);
    const r = snap(s, id, BLOCK, [60, 30, 70], { surface: true });
    expect(r.kind).toBe("surface");
    expect(r.transform.pos).toEqual([60, 4, 70]);
  });

  it("kılavuz: komşunun kenarına 8 U içinde hizalar", () => {
    const { s, id } = setup();
    add(s, id, BLOCK, [64, 0, 64]);
    const r = snap(s, id, BLOCK, [87, 0, 30], { guides: true });
    expect(r.kind).toBe("guide");
    expect(r.transform.pos[0]).toBe(80); // the left edge aligns to the neighbor's right edge (72)
  });

  it("ızgara: AABB alt kenarı adıma oturur (parite kendiliğinden); 1/4 hücre", () => {
    const { s, id } = setup();
    const r = snap(s, id, BLOCK, [37, 0, 51], { grid: 16 });
    expect(r.kind).toBe("grid");
    expect(r.transform.pos).toEqual([40, 0, 56]);
    const q = snap(s, id, BLOCK, [37, 0, 51], { grid: 4 });
    expect(q.transform.pos).toEqual([36, 0, 52]);
  });

  it("serbest: tamsayı konum aynen; açı adımı parçanın adımından ince olamaz", () => {
    const { s, id } = setup();
    expect(snap(s, id, BLOCK, [33, 5, 41], {}).transform.pos).toEqual([33, 5, 41]);
    expect(snapAngle(37, 15)).toBe(30);
    expect(snapAngle(38, 15)).toBe(45);
    expect(snapAngle(359, 90)).toBe(0);
    const r = snapPart({ root: s.getRoot(), content, creation: s.getRoot().creations[0]!, part: { ref: PLATFORM }, raw: { pos: [64, 0, 64], yaw: 50, tilt: 0, scale: [4, 4, 4] }, magnet: OFF });
    expect(r.transform.yaw).toBe(90);
  });
});

describe("çarpışma kutusu birleştirme", () => {
  it("özellik: en çok 4 kutu, her girdi kutusu bir çıktı kutusunun içinde, belirleyici", () => {
    const box = fc.tuple(fc.integer({ min: 0, max: 100 }), fc.integer({ min: 0, max: 100 }), fc.integer({ min: 0, max: 100 }), fc.integer({ min: 1, max: 30 }), fc.integer({ min: 1, max: 30 }), fc.integer({ min: 1, max: 30 }));
    fc.assert(
      fc.property(fc.array(box, { minLength: 1, maxLength: 40 }), (raw) => {
        const boxes = raw.map(([x, y, z, w, h, d]) => [x, y, z, x + w, y + h, z + d] as [number, number, number, number, number, number]);
        const out = mergeBoxes(boxes, 4);
        if (out.length > 4 || out.length < 1) return false;
        if (JSON.stringify(out) !== JSON.stringify(mergeBoxes(boxes, 4))) return false;
        return boxes.every((b) => out.some((o) => o[0] <= b[0] && o[1] <= b[1] && o[2] <= b[2] && o[3] >= b[3] && o[4] >= b[4] && o[5] >= b[5]));
      }),
      { numRuns: 200 },
    );
  });
});
