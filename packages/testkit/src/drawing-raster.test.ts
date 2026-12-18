import { drawing } from "@minik/core";
import { describe, expect, it } from "vitest";

/** Pure rasterization for the Drawing Board (docs/14 §3.8): brush, symmetry, stamp, bucket, compression. */

const { blankPixels, decodeDrawing, encodeDrawing, floodFill, rasterStroke, mirrorPoints, colorsOf, DRAWING_SIZE: N } = drawing;
const at = (px: Int16Array, x: number, y: number) => px[y * N + x]!;
const painted = (px: Int16Array) => px.reduce((n, v) => n + (v >= 0 ? 1 : 0), 0);

describe("rasterleştirme", () => {
  it("yuvarlak fırça: 3 kare 3x3, 5 ve 9 köşesiz disk; girdi değişmez", () => {
    const src = blankPixels();
    const p3 = rasterStroke(src, { color: 7, size: 3, points: [[10, 10]], sym: 0 });
    expect(painted(p3)).toBe(9);
    const p5 = rasterStroke(src, { color: 7, size: 5, points: [[10, 10]], sym: 0 });
    expect(painted(p5)).toBe(21);
    expect(at(p5, 12, 12)).toBe(-1);
    expect(at(p5, 12, 10)).toBe(7);
    const p9 = rasterStroke(src, { color: 7, size: 9, points: [[30, 30]], sym: 0 });
    expect(at(p9, 34, 30)).toBe(7);
    expect(at(p9, 34, 34)).toBe(-1);
    expect(painted(src)).toBe(0);
  });

  it("seyrek örnekler Bresenham ile boşluksuz birleşir; kenarda kırpılır", () => {
    const px = rasterStroke(blankPixels(), { color: 2, size: 3, points: [[0, 5], [63, 5]], sym: 0 });
    for (let x = 0; x < N; x++) expect(at(px, x, 5)).toBe(2);
    const diag = rasterStroke(blankPixels(), { color: 2, size: 3, points: [[0, 0], [63, 40]], sym: 0 });
    for (let x = 0; x < N; x++) {
      let hit = false;
      for (let y = 0; y < N; y++) hit ||= at(diag, x, y) === 2;
      expect(hit).toBe(true);
    }
  });

  it("simetri: dikey ayna x'i, yatay ayna y'yi, dörtlü ikisini birden yansıtır", () => {
    expect(mirrorPoints([[3, 4]], 0)).toEqual([[[3, 4]]]);
    expect(mirrorPoints([[3, 4]], 1)).toEqual([[[3, 4]], [[60, 4]]]);
    expect(mirrorPoints([[3, 4]], 2)).toEqual([[[3, 4]], [[3, 59]]]);
    expect(mirrorPoints([[3, 4]], 3)).toEqual([[[3, 4]], [[60, 4]], [[3, 59]], [[60, 59]]]);
    const px = rasterStroke(blankPixels(), { color: 1, size: 3, points: [[5, 5]], sym: 3 });
    for (const [x, y] of [[5, 5], [58, 5], [5, 58], [58, 58]] as const) expect(at(px, x, y)).toBe(1);
    expect(painted(px)).toBe(36);
  });

  it("damga her noktaya basılır; silgi saydam yapar", () => {
    const px = rasterStroke(blankPixels(), { color: 4, size: 5, points: [[32, 32]], sym: 0, stamp: { shape: 0, size: 1 } });
    expect(at(px, 32, 32)).toBe(4);
    expect(at(px, 39, 32)).toBe(4);
    expect(at(px, 40, 32)).toBe(-1);
    const erased = rasterStroke(px, { color: null, size: 9, points: [[32, 32]], sym: 0 });
    expect(at(erased, 32, 32)).toBe(-1);
    expect(at(erased, 39, 32)).toBe(4);
    for (let shape = 0; shape < drawing.STAMPS.length; shape++) {
      const s = rasterStroke(blankPixels(), { color: 9, size: 5, points: [[32, 32]], sym: 0, stamp: { shape, size: 2 } });
      expect(painted(s)).toBeGreaterThan(10);
    }
  });

  it("kova 4 komşuludur: çapraz boşluktan sızmaz", () => {
    let px = blankPixels();
    // Closed square frame.
    px = rasterStroke(px, { color: 1, size: 3, points: [[10, 10], [30, 10], [30, 30], [10, 30], [10, 10]], sym: 0 });
    const inside = floodFill(px, 20, 20, 5);
    expect(at(inside, 20, 20)).toBe(5);
    expect(at(inside, 2, 2)).toBe(-1);
    const outside = floodFill(px, 2, 2, 6);
    expect(at(outside, 20, 20)).toBe(-1);
    expect(at(outside, 63, 63)).toBe(6);
    // Two pixels touching only at a corner are separate regions.
    const d = blankPixels();
    d[0] = 3;
    d[N + 1] = 3;
    expect(at(floodFill(d, 0, 0, 8), 1, 1)).toBe(3);
  });
});

describe("sıkıştırma", () => {
  it("boş tuval birkaç düzine bayt; gidiş-dönüş eşit ve kanonik", () => {
    const empty = encodeDrawing(blankPixels())!;
    expect(empty.length).toBeLessThan(64);
    expect(decodeDrawing(empty)).toEqual(blankPixels());
    expect(encodeDrawing(decodeDrawing(empty)!)).toBe(empty);
  });

  it("tipik çocuk çizimi birkaç yüz bayt; en kötü durum (gürültü) şema sınırına sığar", () => {
    let px = blankPixels();
    px = rasterStroke(px, { color: 12, size: 5, points: [[8, 50], [20, 30], [32, 12], [44, 30], [56, 50], [8, 50]], sym: 0 });
    px = floodFill(px, 32, 40, 40);
    px = rasterStroke(px, { color: 3, size: 3, points: [[20, 20]], sym: 1, stamp: { shape: 4, size: 0 } });
    const data = encodeDrawing(px)!;
    expect(data.length).toBeLessThan(600);
    expect(decodeDrawing(data)).toEqual(px);

    const noise = blankPixels();
    let seed = 7;
    for (let i = 0; i < noise.length; i++) {
      seed = (seed * 1103515245 + 12345) >>> 0;
      noise[i] = (seed >>> 16) % 16 === 0 ? -1 : (seed >>> 16) % 15;
    }
    const big = encodeDrawing(noise)!;
    expect(big.length).toBeLessThanOrEqual(4096);
    expect(decodeDrawing(big)).toEqual(noise);
  });

  it("16. renk kodlanmaz; bozuk/kanonik olmayan veri null", () => {
    const px = blankPixels();
    for (let c = 0; c < 15; c++) px[c] = c * 10;
    expect(colorsOf(px)).toHaveLength(15);
    expect(encodeDrawing(px)).not.toBeNull();
    px[20] = 200;
    expect(encodeDrawing(px)).toBeNull();
    expect(decodeDrawing("")).toBeNull();
    expect(decodeDrawing("AAAA")).toBeNull();
    expect(decodeDrawing("not base64!")).toBeNull();
    const ok = encodeDrawing(blankPixels())!;
    expect(decodeDrawing(ok.slice(0, -4))).toBeNull();
  });
});
