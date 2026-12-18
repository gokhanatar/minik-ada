import { describe, expect, it } from "vitest";
import { DEFAULT_LOD } from "../objects/lod";
import { chunkKey } from "../objects/coords";
import { pickRegionSize, regionOfChunk, MAX_REGIONS } from "../objects/regions";
import { AdaptiveQuality, QUALITY_LEVELS } from "./adaptive";
import { DRAW_CAP, estimateDrawCalls, TRI_CAP } from "./estimate";
import { aabbVisible, extractPlanes, makePlanes } from "./frustum";
import { BUDGET_MIN, costAt, LodScaleController, MIN_SCALE, planLodScale, type LodCandidate } from "./lod-budget";
import { FrameMeter } from "./frame-meter";

/** LH projection in Babylon row-vector layout (90 degrees, aspect 1) x identity view (camera at origin, looking +z). */
function proj90(): number[] {
  const n = 0.1;
  const f = 1000;
  return [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, f / (f - n), 1, 0, 0, (-n * f) / (f - n), 0];
}

describe("görüş ayıklama", () => {
  const planes = extractPlanes(proj90(), makePlanes());
  it("önündeki kutu görünür, yanındaki ve arkasındaki elenir", () => {
    expect(aabbVisible(planes, -1, -1, 9, 1, 1, 11)).toBe(true);
    expect(aabbVisible(planes, 99, -1, 9, 101, 1, 11)).toBe(false);
    expect(aabbVisible(planes, -1, 99, 9, 1, 101, 11)).toBe(false);
    expect(aabbVisible(planes, -1, -1, -12, 1, 1, -9)).toBe(false);
  });
  it("kısmen görünen kutu görünür; pay kenardaki kutuyu kurtarır", () => {
    expect(aabbVisible(planes, 8, -1, 9, 14, 1, 11)).toBe(true);
    expect(aabbVisible(planes, 12, -1, 9, 14, 1, 11)).toBe(false);
    expect(aabbVisible(planes, 12, -1, 9, 14, 1, 11, 3)).toBe(true);
  });
});

/** 6x6 parcels, 280 objects each: LOD0 ~160, LOD1 ~60, far ~8 triangles/object. */
function island(camX: number, camZ: number, camY = 15): LodCandidate[] {
  const out: LodCandidate[] = [];
  for (let px = -3; px < 3; px++) {
    for (let pz = -3; pz < 3; pz++) {
      const d = Math.hypot((px + 0.5) * 8 - camX, camY, (pz + 0.5) * 8 - camZ);
      out.push({ d, visible: true, tris: [280 * 160, 280 * 60, 280 * 8], extraDraws: 1, extraTris: 800 });
    }
  }
  return out;
}

describe("üçgen ve çizim bütçesi denetleyicisi", () => {
  it("boş ada bütçe altındadır, ölçek 1 kalır", () => {
    const p = planLodScale([], BUDGET_MIN, DEFAULT_LOD);
    expect(p.scale).toBe(1);
    expect(p.over).toBe(false);
  });

  it("yoğun ada: ölçek daralır ve bütçe karşılanır", () => {
    const c = island(0, 0);
    const full = costAt(c, DEFAULT_LOD, 1);
    expect(full.tris).toBeGreaterThan(BUDGET_MIN.tris);
    const p = planLodScale(c, BUDGET_MIN, DEFAULT_LOD);
    expect(p.scale).toBeLessThan(1);
    expect(p.scale).toBeGreaterThanOrEqual(MIN_SCALE);
    expect(p.tris).toBeLessThanOrEqual(BUDGET_MIN.tris);
    expect(p.draws).toBeLessThanOrEqual(BUDGET_MIN.draws);
    expect(p.over).toBe(false);
  });

  it("maliyet ölçekle tekdüze artar (ikili aramanın dayanağı)", () => {
    const c = island(0, 0);
    let prev = -1;
    for (let s = MIN_SCALE; s <= 1.0001; s += 0.05) {
      const k = costAt(c, DEFAULT_LOD, s).tris;
      expect(k).toBeGreaterThanOrEqual(prev);
      prev = k;
    }
  });

  it("görünmeyen chunk bütçeye girmez", () => {
    const c = island(0, 0).map((x) => ({ ...x, visible: false }));
    expect(costAt(c, DEFAULT_LOD, 1)).toEqual({ tris: 0, draws: 0 });
  });

  it("denetleyici: bütçe aşılırken hemen düşer, boşalınca yavaş artar", () => {
    const k = new LodScaleController(0.05);
    expect(k.update(0.43)).toBeCloseTo(0.4);
    expect(k.update(1)).toBeCloseTo(0.45);
    expect(k.update(1)).toBeCloseTo(0.5);
    expect(k.update(0.3)).toBeCloseTo(0.3);
    expect(k.update(1, 0.33)).toBeCloseTo(0.3);
    expect(k.update(0.01)).toBeCloseTo(MIN_SCALE);
  });

  it("denetleyici: küçük dalgalanma ölçeği oynatmaz (kuantizasyon)", () => {
    const k = new LodScaleController(0.05);
    k.update(0.62);
    const s = k.scale;
    for (const t of [0.63, 0.61, 0.64, 0.62, 0.6]) expect(k.update(t)).toBe(s);
  });
});

describe("çizim çağrısı tahmini ve bölgeler", () => {
  it("genel bakış: tüm ada <= 36 uzak çizim, ayrıntılı chunk yok", () => {
    const n = estimateDrawCalls({ detailChunks: 0, detailParcels: 0, farRegions: 36 });
    expect(n).toBeLessThanOrEqual(36);
    expect(n).toBeLessThanOrEqual(DRAW_CAP.min);
  });

  it("ada ne kadar büyürse büyüsün bölge sayısı sınırlı", () => {
    for (const side of [6, 10, 24, 64, 120]) {
      const keys: number[] = [];
      for (let x = 0; x < side; x++) for (let z = 0; z < side; z++) keys.push(chunkKey(x - Math.floor(side / 2), z - Math.floor(side / 2)));
      const size = pickRegionSize(keys);
      const regions = new Set(keys.map((k) => regionOfChunk(k, size)));
      expect(regions.size).toBeLessThanOrEqual(MAX_REGIONS);
    }
  });

  it("yakın görünüm bütçesi: min cihaz çizim ve üçgen tavanı altında", () => {
    const c = island(0, 0);
    const p = planLodScale(c, BUDGET_MIN, DEFAULT_LOD);
    const draws = estimateDrawCalls({ detailChunks: p.draws, detailParcels: 0, farRegions: 36, actors: 20 });
    expect(draws).toBeLessThanOrEqual(DRAW_CAP.min);
    expect(p.tris).toBeLessThanOrEqual(TRI_CAP.min);
  });
});

describe("uyarlamalı kalite", () => {
  const feed = (q: AdaptiveQuality, ms: number, seconds: number) => {
    let changed: number | null = null;
    for (let t = 0; t < seconds * 1000; t += ms) {
      const r = q.push(ms);
      if (r !== null) changed = r;
    }
    return changed;
  };

  it("akıcı oyunda kademe değişmez", () => {
    const q = new AdaptiveQuality();
    expect(feed(q, 16.7, 30)).toBeNull();
    expect(q.level).toBe(0);
  });

  it("düşük fps kademeli düşürür ve son kademede durur", () => {
    const q = new AdaptiveQuality();
    feed(q, 50, 60);
    expect(q.level).toBe(QUALITY_LEVELS.length - 1);
    expect(q.current.lodCap).toBeLessThan(1);
    expect(q.current.shadows).toBe(false);
  });

  it("kademeler arası bekleme: tek saniyede birden çok kademe düşmez", () => {
    const q = new AdaptiveQuality();
    feed(q, 50, 1.2);
    expect(q.level).toBeLessThanOrEqual(1);
  });

  it("uzun süre rahat kalınca bir kademe toparlanır", () => {
    const q = new AdaptiveQuality();
    feed(q, 50, 5);
    const low = q.level;
    expect(low).toBeGreaterThan(0);
    feed(q, 16.7, 60);
    expect(q.level).toBeLessThan(low);
  });

  it("arka plan duraklarını (>250 ms) yok sayar", () => {
    const q = new AdaptiveQuality();
    for (let i = 0; i < 100; i++) expect(q.push(1000)).toBeNull();
    expect(q.level).toBe(0);
  });
});

describe("kare ölçeri", () => {
  it("yüzdelik ve ortalama", () => {
    const m = new FrameMeter(10);
    for (let i = 1; i <= 10; i++) m.push(i, i / 2, 1);
    expect(m.count).toBe(10);
    expect(m.dtPercentile(0.5)).toBe(6);
    expect(m.jsMean()).toBeCloseTo(2.75);
    expect(m.renderMean()).toBe(1);
    m.push(100, 1, 1);
    expect(m.count).toBe(10);
    expect(m.dtPercentile(0.99)).toBe(100);
    m.reset();
    expect(m.count).toBe(0);
  });
});
