import { drawing, type FlatMotion, type FlatPart } from "@minik/core";
import { defineRecipe, roundedBox, type Recipe } from "@minik/geo";
import { describe, expect, it } from "vitest";
import { bakedTransfer, CreationBaker } from "./bake";
import { applyMatrix, mulMatrix, trsMatrix } from "./instances";
import { easeOpen, invRigid, motionMatrix, nodeMatrix, phaseOf, previewMatrix, REDUCED_SLOW, type NodeFrame } from "./motion-math";
import { buildPrintAtlas, mergeOverlays, paletteRgb, patternMask, patternOverlay, patternPeriodU, PRINT_ATLAS_PX, PRINT_SLOTS, printQuad } from "./overlay";
import { printStamp } from "./library";

const cube: Recipe = defineRecipe({
  id: "part.test.cube_01",
  kitVer: 1,
  sizeClass: "small",
  tags: ["test"],
  params: { qx: { min: 1, max: 16, step: 1, default: 4 }, qy: { min: 1, max: 16, step: 1, default: 4 }, qz: { min: 1, max: 16, step: 1, default: 4 } },
  handles: {},
  build(g, p) {
    return g.stand(g.paint(roundedBox([p.qx / 4, p.qy / 4, p.qz / 4], 0.05, { detail: 2 }), g.color("coral", 2)), [0, 0, 0]);
  },
});
const recipes = { recipe: (id: string) => (id === cube.id ? cube : undefined) };
const part = (o: Partial<FlatPart> = {}): FlatPart => ({
  recipeId: cube.id,
  params: {},
  transform: { pos: [0, 0, 0], yaw: 0, tilt: 0, scale: [4, 4, 4] },
  colors: [1],
  moving: false,
  placeholder: false,
  path: [1],
  ...o,
});

/** A drawing whose top-left corner is red (color 5) and the rest transparent. */
function dot(color = 5, x = 0, y = 0): string {
  const px = drawing.blankPixels();
  px[y * 64 + x] = color;
  return drawing.encodeDrawing(px)!;
}

describe("baskı atlası", () => {
  it("çizim pikselleri karoya yazılır, saydam yer alfa 0", () => {
    const a = buildPrintAtlas([dot(5, 0, 0)])!;
    expect(a.rgba.length).toBe(PRINT_ATLAS_PX * PRINT_ATLAS_PX * 4);
    expect(a.slots.get(dot(5, 0, 0))).toBe(0);
    const [r, g, b] = paletteRgb(5);
    expect([a.rgba[0], a.rgba[1], a.rgba[2], a.rgba[3]]).toEqual([r, g, b, 255]);
    expect(a.rgba[4 + 3]).toBe(0);
  });

  it("ikinci çizim ikinci karoya (x = 64) oturur; en çok 8 karo; boş girdi null", () => {
    const d0 = dot(5, 0, 0);
    const d1 = dot(9, 1, 0);
    const a = buildPrintAtlas([d0, d1, d0])!;
    expect(a.slots.size).toBe(2);
    expect(a.slots.get(d1)).toBe(1);
    const o = 64 * 4;
    expect(a.rgba[o + 4 + 3]).toBe(255);
    const many = Array.from({ length: 12 }, (_, i) => dot(i + 1, i, 0));
    expect(buildPrintAtlas(many)!.slots.size).toBe(PRINT_SLOTS);
    expect(buildPrintAtlas([])).toBeNull();
  });
});

describe("baskı levhası ve desen", () => {
  const local = new CreationBaker(recipes).partMesh(part(), 0);

  it("levha parçanın ön (-Z) yüzünde, kare ve karo UV'sinde", () => {
    const q = printQuad(local, 5)!;
    expect(q.indices.length).toBe(6);
    const zs = [q.positions[2]!, q.positions[5]!, q.positions[8]!, q.positions[11]!];
    for (const z of zs) expect(z).toBeLessThan(-0.49);
    expect(q.normals[2]).toBe(-1);
    const w = q.positions[6]! - q.positions[0]!;
    const h = q.positions[4]! - q.positions[1]!;
    expect(w).toBeCloseTo(h, 5);
    // Tile 5: column 1, row 1.
    for (let i = 0; i < 4; i++) {
      expect(q.uvs[i * 2]!).toBeGreaterThanOrEqual(0.25);
      expect(q.uvs[i * 2]!).toBeLessThanOrEqual(0.5);
      expect(q.uvs[i * 2 + 1]!).toBeGreaterThanOrEqual(0.25);
      expect(q.uvs[i * 2 + 1]!).toBeLessThanOrEqual(0.5);
    }
  });

  it("desen: her üçgen ayrı köşe, yüzeyin biraz dışında, periyoda göre UV, köşe rengi desen rengi", () => {
    const o = patternOverlay(local, { kind: 3, ch: 0, color: 20, size: 1, angle: 0 }, [1], 1)!;
    expect(o.indices.length).toBe(local.indices.length);
    expect(o.positions.length).toBe(local.indices.length * 3);
    const [r, g, b] = paletteRgb(20);
    expect(o.colors[0]).toBeCloseTo(r / 255, 5);
    expect(o.colors[1]).toBeCloseTo(g / 255, 5);
    expect(o.colors[2]).toBeCloseTo(b / 255, 5);
    expect(o.colors[3]).toBe(1);
    // Period 2 U = 0.125 m: UV difference between two neighboring vertices = position difference / 0.125.
    let seen = false;
    for (let t = 0; t < o.indices.length && !seen; t += 3) {
      const du = Math.abs(o.uvs[(t + 1) * 2]! - o.uvs[t * 2]!);
      const dx = Math.hypot(o.positions[(t + 1) * 3]! - o.positions[t * 3]!, o.positions[(t + 1) * 3 + 1]! - o.positions[t * 3 + 1]!, o.positions[(t + 1) * 3 + 2]! - o.positions[t * 3 + 2]!);
      if (dx > 0.2 && du > 0) {
        expect(du).toBeLessThanOrEqual(dx / 0.125 + 1e-3);
        seen = true;
      }
    }
    expect(seen).toBe(true);
    expect(patternPeriodU(1)).toBe(2);
    expect(patternPeriodU(4)).toBe(16);
  });

  it("açı UV'yi döndürür; olmayan kanal ve boş mesh null", () => {
    const a = patternOverlay(local, { kind: 1, ch: 0, color: 20, size: 2, angle: 0 }, [1], 1)!;
    const b = patternOverlay(local, { kind: 1, ch: 0, color: 20, size: 2, angle: 2 }, [1], 1)!;
    expect(Array.from(a.uvs)).not.toEqual(Array.from(b.uvs));
    // On a multi-channel part, channel 1 wants another cell: the cube is single-cell (channel 0).
    expect(patternOverlay(local, { kind: 1, ch: 1, color: 20, size: 2, angle: 0 }, [1, 9], 2)).toBeNull();
    expect(patternOverlay({ ...local, indices: new Uint32Array(0) }, { kind: 1, ch: 0, color: 20, size: 2, angle: 0 }, [1], 1)).toBeNull();
  });

  it("maske: çizgi yarı dolu, tüm türlerde hem dolu hem boş piksel var", () => {
    const cover = (k: number) => {
      const m = patternMask(k);
      let on = 0;
      for (let i = 3; i < m.length; i += 4) if (m[i] === 255) on++;
      return on / (m.length / 4);
    };
    expect(cover(1)).toBeCloseTo(0.5, 1);
    for (const k of [1, 2, 3, 4]) {
      expect(cover(k)).toBeGreaterThan(0.1);
      expect(cover(k)).toBeLessThan(0.9);
    }
  });

  it("yerleştirme yaw'ı core yönündedir ve birleştirme indeksleri öteler", () => {
    const q = printQuad(local, 0)!;
    const m = mergeOverlays([
      { geo: q, pos: [0, 0, 0], yaw: 0 },
      { geo: q, pos: [1, 0, 0], yaw: 90 },
    ])!;
    expect(m.indices.length).toBe(12);
    expect(m.indices[6]).toBe(4);
    // core yaw 90: (x, z) -> (z, -x)
    expect(m.positions[12]!).toBeCloseTo(1 + q.positions[2]!, 5);
    expect(m.positions[14]!).toBeCloseTo(-q.positions[0]!, 5);
    expect(mergeOverlays([])).toBeNull();
  });
});

describe("pişirmede bindirmeler", () => {
  const d = dot();
  it("statik parça: baskı + desen bindirmesi ve atlas; üçgen sayısı pişmişte ayrı", () => {
    const baker = new CreationBaker(recipes);
    const b = baker.bake({ pivot: [0, 0, 0], parts: [part({ drawing: d, pattern: { kind: 2, ch: 0, color: 20, size: 2, angle: 0 } })] }, "k");
    expect(b.atlas?.length).toBe(PRINT_ATLAS_PX * PRINT_ATLAS_PX * 4);
    expect(b.overlay.print?.indices.length).toBe(6);
    expect(b.overlay.patterns.map((p) => p.kind)).toEqual([2]);
    expect(b.tris.overlay).toBeGreaterThan(2);
    expect(bakedTransfer(b)).toContain(b.atlas!.buffer);
    const plain = baker.bake({ pivot: [0, 0, 0], parts: [part()] }, "p");
    expect(plain.atlas).toBeNull();
    expect(plain.overlay).toEqual({ print: null, patterns: [] });
  });

  it("hareketli parçanın bindirmeleri düğümle gelir ve hareket/pivot bilgisi taşınır", () => {
    const motion: FlatMotion[] = [{ kind: "toggle", trigger: "tap", speed: 2, amp: 2 }];
    const baker = new CreationBaker(recipes);
    const b = baker.bake({ pivot: [0, 0, 0], parts: [part({ moving: true, motion, drawing: d, path: [3] })] }, "m");
    expect(b.overlay.print).toBeNull();
    expect(b.moving[0]!.overlay.print).not.toBeNull();
    expect(b.moving[0]!.motion).toEqual(motion);
    expect(b.moving[0]!.hinge[0]).toBeCloseTo(-0.5, 1);
    expect(b.moving[0]!.pivot[1]).toBeCloseTo(0, 3);
  });

  it("baskı imzası: çizim verisi değişince anahtar değişir, baskısız yaratım boş imza alır", () => {
    const base = { id: 1, partExtra: { "1": { drawingId: 7 } } } as never;
    const none = { id: 2, partExtra: {} } as never;
    const r1 = { drawings: [{ id: 7, data: "AAA" }] } as never;
    const r2 = { drawings: [{ id: 7, data: "AAB" }] } as never;
    expect(printStamp(base, r1)).not.toBe(printStamp(base, r2));
    expect(printStamp(none, r1)).toBe("");
  });
});

describe("Canlandır matematiği", () => {
  const frame: NodeFrame = { pos: [1, 0, 0], yaw: 0, pivot: [0, 0, 0, 0.5], hinge: [-0.5, 0] };
  const m = (kind: FlatMotion["kind"], speed = 2, amp = 2): FlatMotion => ({ kind, trigger: kind === "toggle" ? "tap" : "always", speed, amp });
  const apply = (mat: Float32Array, p: [number, number, number]) => applyMatrix(mat, 0, p);

  it("dön: pivot sabit, uzak nokta zamanla yaw döner (orta hız 60 derece/sn)", () => {
    const out = new Float32Array(16);
    expect(motionMatrix(out, 0, m("spin"), frame, 1, 0, false)).toBe(true);
    const p = apply(out, [1, 0, 0]);
    // Babylon yaw 60: (1,0,0) -> (cos60, 0, -sin60)
    expect(p[0]).toBeCloseTo(Math.cos(Math.PI / 3), 4);
    expect(p[2]).toBeCloseTo(-Math.sin(Math.PI / 3), 4);
    expect(apply(out, [0, 0.7, 0])[0]).toBeCloseTo(0, 5);
  });

  it("azaltılmış hareket: dön 1/4 hız, zıpla ve yanıp sön kapalı, sallan yarı genlik", () => {
    const a = new Float32Array(16);
    const b = new Float32Array(16);
    motionMatrix(a, 0, m("spin"), frame, 4, 0, false);
    motionMatrix(b, 0, m("spin"), frame, 4 * REDUCED_SLOW, 0, false);
    const reduced = new Float32Array(16);
    motionMatrix(reduced, 0, m("spin"), frame, 4, 0, true);
    expect(Array.from(reduced)).toEqual(Array.from(b));
    expect(motionMatrix(a, 0, m("bounce"), frame, 0.5, 0, true)).toBe(false);
    expect(motionMatrix(a, 0, m("blink"), frame, 0.5, 0, true)).toBe(false);
    expect(motionMatrix(a, 0, m("bounce"), frame, 0.5, 0, false)).toBe(true);
  });

  it("zıpla yalnızca +Y; yanıp sön ölçeği 0..1; toggle kapalıyken hareketsiz, açıkken menteşede döner", () => {
    const o = new Float32Array(16);
    motionMatrix(o, 0, m("bounce", 2, 3), frame, 0.5, 0, false);
    const up = apply(o, [0, 0, 0]);
    expect(up[0]).toBeCloseTo(0);
    expect(up[1]).toBeGreaterThan(0);
    expect(up[1]).toBeLessThanOrEqual(8 / 16 + 1e-6);
    for (const t of [0, 0.3, 0.6, 1.1]) {
      motionMatrix(o, 0, m("blink"), frame, t, 0, false);
      expect(o[0]).toBeGreaterThan(0);
      expect(o[0]).toBeLessThanOrEqual(1.0001);
    }
    expect(motionMatrix(o, 0, m("toggle"), frame, 1, 0, false)).toBe(false);
    motionMatrix(o, 0, m("toggle", 2, 2), frame, 1, 1, false);
    // The hinge stays fixed, the other end turns 90 degrees.
    expect(apply(o, [-0.5, 0, 0])[0]).toBeCloseTo(-0.5, 5);
    expect(apply(o, [0.5, 0, 0])[2]).toBeCloseTo(-1, 4);
  });

  it("düğüm matrisi = davranış * düğüm; davranışsızken yalnızca düğüm", () => {
    const out = new Float32Array(16);
    expect(nodeMatrix(out, 0, [], frame, 3, 0, false)).toBe(false);
    expect(apply(out, [0, 0, 0])).toEqual([1, 0, 0]);
    expect(nodeMatrix(out, 0, [m("bounce")], frame, 0.5, 0, false)).toBe(true);
    expect(apply(out, [0, 0, 0])[0]).toBeCloseTo(1);
    expect(apply(out, [0, 0, 0])[1]).toBeGreaterThan(0);
  });

  it("katı ters ve editör ön dönüşümü: köşe dünya koordinatındayken aynı sonucu verir", () => {
    const f: NodeFrame = { pos: [2, 1, 3], yaw: 90, pivot: [0, 0, 0, 0.5], hinge: [-0.5, 0] };
    const nm = new Float32Array(16);
    trsMatrix(nm, 0, f.pos, f.yaw);
    const inv = new Float32Array(16);
    invRigid(inv, 0, nm);
    const id = new Float32Array(16);
    mulMatrix(id, 0, nm, 0, inv, 0);
    const p0 = applyMatrix(id, 0, [0.3, 0.4, 0.5]);
    expect(p0[0]).toBeCloseTo(0.3, 5);
    expect(p0[1]).toBeCloseTo(0.4, 5);
    expect(p0[2]).toBeCloseTo(0.5, 5);
    const local = [0.5, 0.2, 0.1] as [number, number, number];
    const world = applyMatrix(nm, 0, local);
    const full = new Float32Array(16);
    nodeMatrix(full, 0, [m("spin")], f, 0.7, 0, false);
    const expected = applyMatrix(full, 0, local);
    const pre = new Float32Array(16);
    previewMatrix(pre, 0, [m("spin")], f, 0.7, 0, false);
    const got = applyMatrix(pre, 0, world);
    expect(got[0]).toBeCloseTo(expected[0], 4);
    expect(got[1]).toBeCloseTo(expected[1], 4);
    expect(got[2]).toBeCloseTo(expected[2], 4);
  });

  it("aç/kapa yumuşatması 0.3 sn'de varır; azaltılmışta anında; faz kayması kararlı", () => {
    expect(easeOpen(0, 1, 0.15, false)).toBeCloseTo(0.5);
    expect(easeOpen(0.9, 1, 0.15, false)).toBe(1);
    expect(easeOpen(1, 0, 0.1, false)).toBeCloseTo(1 - 0.1 / 0.3);
    expect(easeOpen(0, 1, 0.01, true)).toBe(1);
    expect(phaseOf(5)).toBe(phaseOf(5));
    expect(phaseOf(5)).not.toBe(phaseOf(6));
  });
});
