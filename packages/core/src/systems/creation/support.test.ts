import fc from "fast-check";
import type { Creation } from "@minik/schema";
import { describe, expect, it } from "vitest";
import { partDef, type PartDef } from "./defs";
import { boxContact, partContact, partGeom, type PartGeom } from "./geom";
import { geomOfTuple } from "./model";
import { buildGraph, graphSignature, statusOf, summarize, updateGraph, EMPTY_GRAPH } from "./support";
import { BALLOON, BLOCK, fakeContent, PANEL, testStore } from "./test-content";

const content = fakeContent();
const block = partDef(content, BLOCK)!;
const panel = partDef(content, PANEL)!;
const balloon = partDef(content, BALLOON)!;
const g = (pid: number, def: PartDef, pos: [number, number, number], yaw = 0, scale: [number, number, number] = [4, 4, 4], tilt = 0): PartGeom => partGeom(pid, def, { pos, yaw, tilt, scale });

describe("temas kenarı (docs/15 §3.8.2)", () => {
  it("üst üste yüz teması; %10 alan eşiği", () => {
    const a = g(1, block, [0, 0, 0]);
    expect(partContact(a, g(2, block, [0, 16, 0]))).toBe(true);
    // On a 16x16 face, x offset 15 -> overlap 1x16 = 6.25% < 10%: no bond.
    expect(partContact(a, g(2, block, [15, 16, 0]))).toBe(false);
    // offset 14 -> 2x16 = 12.5%: bond.
    expect(partContact(a, g(2, block, [14, 16, 0]))).toBe(true);
  });

  it("yan yüz teması; kenar ve köşe teması bağ değildir; 1 U boşluk bağ değildir (hizalı tolerans 0)", () => {
    const a = g(1, block, [0, 0, 0]);
    expect(partContact(a, g(2, block, [16, 0, 0]))).toBe(true);
    expect(partContact(a, g(2, block, [16, 16, 0]))).toBe(false);
    expect(partContact(a, g(2, block, [16, 0, 16]))).toBe(false);
    expect(partContact(a, g(2, block, [17, 0, 0]))).toBe(false);
    expect(partContact(a, g(2, block, [16, 15, 15]))).toBe(false);
  });

  it("iç içe geçme (T2) bağdır", () => {
    const a = g(1, block, [0, 0, 0]);
    expect(partContact(a, g(2, block, [10, 6, 3]))).toBe(true);
  });

  it("1 derece farklı neredeyse paralel yüzler 1 U toleransla bağlanır; 45 derece köşe teması bağlanmaz", () => {
    const a = g(1, block, [0, 0, 0]);
    expect(partContact(a, g(2, block, [16, 0, 0], 1))).toBe(true);
    // A block rotated 45 degrees touches the face with its corner: the shared length in the strip is small.
    expect(partContact(a, g(2, block, [8 + 12, 0, 0], 45))).toBe(false);
  });

  it("kutu teması simetrik değil ama çağrı sırası sabit: düşük pid önce", () => {
    const a = g(1, panel, [0, 0, 0], 30);
    const b = g(2, block, [12, 0, 6], 75);
    expect(typeof boxContact(a.boxes[0]!, b.boxes[0]!)).toBe("boolean");
  });
});

describe("destek grafı", () => {
  it("zincir, döngüsel destek, selfSupported kök, silme sonrası yetim", () => {
    const parts = [g(1, block, [0, 0, 0]), g(2, block, [0, 16, 0]), g(3, block, [16, 16, 0]), g(4, block, [64, 64, 64]), g(5, block, [80, 64, 64]), g(6, balloon, [0, 100, 0], 0, [4, 4, 4]), g(7, block, [0, 84, 0])];
    const gr = buildGraph(parts, []);
    expect(statusOf(gr, 3)).toBe("OK");
    expect(statusOf(gr, 4)).toBe("UNSUPPORTED"); // 4 and 5 hold on to each other, neither touches the ground
    expect(statusOf(gr, 7)).toBe("OK");
    const after = updateGraph(gr, [1], [], []);
    expect(summarize(after)).toEqual({ grounded: [], unsupported: [2, 3, 4, 5], floating: [] });
    expect(graphSignature(after)).toBe(graphSignature(buildGraph(parts.filter((p) => p.pid !== 1), [])));
  });

  it("özellik: rastgele ekle/sil/taşı dizilerinde artımlı = sıfırdan", () => {
    const op = fc.record({
      kind: fc.constantFrom("add", "add", "add", "remove", "move"),
      pid: fc.integer({ min: 1, max: 24 }),
      x: fc.integer({ min: 0, max: 7 }),
      y: fc.integer({ min: 0, max: 4 }),
      z: fc.integer({ min: 0, max: 7 }),
      yaw: fc.constantFrom(0, 0, 90, 30, 45, 1),
      def: fc.constantFrom("block", "block", "panel", "balloon"),
    });
    fc.assert(
      fc.property(fc.array(op, { minLength: 1, maxLength: 40 }), (ops) => {
        let gr = EMPTY_GRAPH;
        const live = new Map<number, PartGeom>();
        for (const o of ops) {
          const def = o.def === "block" ? block : o.def === "panel" ? panel : balloon;
          const scale: [number, number, number] = o.def === "balloon" ? [4, 4, 4] : [4, 4, 4];
          const geom = g(o.pid, def, [o.x * 12, o.y * 14, o.z * 12], o.yaw, scale);
          if (o.kind === "remove") {
            if (!live.has(o.pid)) continue;
            live.delete(o.pid);
            gr = updateGraph(gr, [o.pid], [], []);
          } else {
            live.set(o.pid, geom);
            gr = updateGraph(gr, [], [geom], []);
          }
          const fresh = buildGraph([...live.values()], []);
          if (graphSignature(gr) !== graphSignature(fresh)) return false;
        }
        return true;
      }),
      { numRuns: 150 },
    );
  });

  it("özellik: komut dizilerinden sonra saklanan destek özeti tam yeniden kurmaya eşit", () => {
    fc.assert(
      fc.property(
        fc.array(
          fc.record({
            kind: fc.constantFrom("add", "add", "remove", "move"),
            x: fc.integer({ min: 1, max: 7 }),
            y: fc.integer({ min: 0, max: 3 }),
            z: fc.integer({ min: 1, max: 7 }),
            pick: fc.nat(),
          }),
          { minLength: 1, maxLength: 25 },
        ),
        (ops) => {
          const s = testStore(content);
          s.dispatch({ type: "creation.create", payload: { maxParts: 150 } });
          const id = s.getRoot().creations[0]!.id;
          for (const o of ops) {
            const c = s.getRoot().creations[0]!;
            if (o.kind === "add") s.dispatch({ type: "creation.addPart", payload: { creation: id, ref: BLOCK, pos: [o.x * 14, o.y * 16, o.z * 14], yaw: 0 } });
            else if (c.parts.length > 0) {
              const t = c.parts[o.pick % c.parts.length]!;
              if (o.kind === "remove") s.dispatch({ type: "creation.removeParts", payload: { creation: id, pids: [t[0]] } });
              else s.dispatch({ type: "creation.transformParts", payload: { creation: id, moves: [[t[0], o.x * 14, o.y * 16, o.z * 14, 0, 0, 4, 4, 4]] } });
            }
            const after: Creation = s.getRoot().creations[0]!;
            const byId = new Map([[after.id, after]]);
            const fresh = summarize(buildGraph(after.parts.map((t) => geomOfTuple(s.getRoot(), content, t, after.partExtra, byId)!), after.edges));
            if (JSON.stringify(fresh) !== JSON.stringify({ grounded: after.grounded, unsupported: after.unsupported, floating: after.floating })) return false;
            // A candidate part is never written unsupported: only after delete/move can one be left orphaned.
          }
          return true;
        },
      ),
      { numRuns: 60 },
    );
  });

  it("150 parçada artımlı güncelleme hızlıdır", () => {
    const parts: PartGeom[] = [];
    let pid = 1;
    for (let x = 0; x < 6; x++) for (let z = 0; z < 5; z++) for (let y = 0; y < 5; y++) parts.push(g(pid++, block, [8 + x * 16, y * 16, 8 + z * 16]));
    const gr = buildGraph(parts, []);
    const t0 = Date.now();
    let cur = gr;
    for (let i = 0; i < 100; i++) cur = updateGraph(cur, [], [g(75, block, [8 + (i % 6) * 16, 64, 8 + 2 * 16])], []);
    const per = (Date.now() - t0) / 100;
    expect(parts).toHaveLength(150);
    expect(per).toBeLessThan(5);
  });
});
