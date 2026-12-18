import { describe, expect, it } from "vitest";
import { cameraPosition, type Bounds } from "../camera/rig";
import { DAY_POS_MAX, PHASE_DAY_POS, phaseOfDayPos, photoLight } from "./light";
import { clampPhotoPose, defaultPhotoPose, PHOTO_LIMITS, PHOTO_PRESETS, photoDMax, PhotoRig, presetPose } from "./photo-rig";
import { applyColorAndVignette, applyPost, applyTiltShift, filterDef, filterMatrix, PHOTO_FILTERS, TILT_DEFAULT, tiltMaxRadius, tiltWeight, vignetteFactor } from "./post";
import { coverCrop, frameFov, frameRect, outputSize, PHOTO_RATIO_LIST, pickCaptureSize, ratioValue, tilePlan } from "./ratio";

const B: Bounds = { minX: -16, maxX: 16, minZ: -16, maxZ: 16, radius: 24 };

describe("çıktı oranı ve boyutu (docs/31 §3.10)", () => {
  it("tablodaki piksel değerleri birebir (PHO-C03)", () => {
    expect(PHOTO_RATIO_LIST.map((r) => outputSize(r))).toEqual([
      { w: 1080, h: 1920 },
      { w: 1080, h: 1080 },
      { w: 1080, h: 1350 },
      { w: 1920, h: 1080 },
    ]);
    expect(PHOTO_RATIO_LIST.map((r) => outputSize(r, "high", "min"))).toEqual([
      { w: 1440, h: 2560 },
      { w: 1440, h: 1440 },
      { w: 1440, h: 1800 },
      { w: 2560, h: 1440 },
    ]);
    expect(outputSize("9:16", "high", "flagship")).toEqual({ w: 2160, h: 3840 });
    expect(outputSize("4:5", "high", "mid")).toEqual({ w: 2160, h: 2700 });
  });

  it("kadraj maskesi ekrana sığar, oranı korur, ortalanır", () => {
    for (const r of PHOTO_RATIO_LIST) {
      for (const [w, h] of [[390, 844], [844, 390], [1000, 1000]] as const) {
        const f = frameRect(w, h, r, 12);
        expect(f.w / f.h).toBeCloseTo(ratioValue(r), 6);
        expect(f.x).toBeGreaterThanOrEqual(12 - 1e-9);
        expect(f.y).toBeGreaterThanOrEqual(12 - 1e-9);
        expect(f.x + f.w).toBeLessThanOrEqual(w - 12 + 1e-9);
        expect(f.y + f.h).toBeLessThanOrEqual(h - 12 + 1e-9);
        expect(f.x * 2 + f.w).toBeCloseTo(w, 6);
        // Fully filled on at least one axis.
        expect(Math.min(Math.abs(f.w - (w - 24)), Math.abs(f.h - (h - 24)))).toBeLessThan(1e-6);
      }
    }
  });

  it("kapla kırpması hedef oranında, kaynağın içinde, ortalanmış", () => {
    const c = coverCrop(1080, 1920, 1080, 1080);
    expect(c).toEqual({ x: 0, y: 420, w: 1080, h: 1080 });
    const d = coverCrop(1920, 1080, 1080, 1920);
    expect(d.w / d.h).toBeCloseTo(1080 / 1920, 6);
    expect(d.h).toBe(1080);
    expect(d.x).toBeCloseTo((1920 - d.w) / 2, 6);
  });

  it("kadraj FOV'u: kadraj ekran yüksekliğinde ise aynı, kısaysa daralır", () => {
    expect(frameFov(25, 800, 800)).toBeCloseTo(25, 9);
    expect(frameFov(25, 800, 400)).toBeLessThan(25);
    const t = Math.tan((frameFov(40, 1000, 500) * Math.PI) / 360);
    expect(t).toBeCloseTo(Math.tan((40 * Math.PI) / 360) / 2, 9);
  });

  it("karo planı hedefi tam kaplar, örtüşmez (her oran x kademe)", () => {
    for (const r of PHOTO_RATIO_LIST) {
      for (const [tier, dev, T] of [["standard", "mid", 2048], ["high", "min", 1024], ["high", "flagship", 2048]] as const) {
        const s = outputSize(r, tier, dev);
        const tiles = tilePlan(s.w, s.h, T);
        expect(tiles.length).toBe(Math.ceil(s.w / T) * Math.ceil(s.h / T));
        expect(tiles.reduce((n, t) => n + t.w * t.h, 0)).toBe(s.w * s.h);
        for (let i = 0; i < tiles.length; i++) {
          const a = tiles[i]!;
          expect(a.x + a.w).toBeLessThanOrEqual(s.w);
          expect(a.y + a.h).toBeLessThanOrEqual(s.h);
          for (let j = i + 1; j < tiles.length; j++) {
            const b = tiles[j]!;
            expect(a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h).toBe(false);
          }
        }
      }
    }
    expect(tilePlan(1440, 2560, 1024).length).toBe(6);
  });

  it("düşüş merdiveni: sığmayan Yüksek kademe Standart'a, o da sığmazsa küçültülür", () => {
    expect(pickCaptureSize("9:16", "high", "flagship", 4096)).toEqual({ w: 2160, h: 3840 });
    expect(pickCaptureSize("9:16", "high", "flagship", 2048)).toEqual({ w: 1080, h: 1920 });
    const s = pickCaptureSize("9:16", "standard", "mid", 1024)!;
    expect(Math.max(s.w, s.h)).toBeLessThanOrEqual(1024);
  });
});

describe("foto kamerası sınırları (docs/31 §3.2)", () => {
  it("FOV, eğim, ufuk, yükseklik, mesafe ve hedef kıstırılır", () => {
    const p = { ...defaultPhotoPose(B), fov: 90, tilt: 120, roll: -40, lift: 99, dist: 0.1, tx: 500, tz: -500 };
    clampPhotoPose(p, B, 9 / 16);
    expect(p.fov).toBe(50);
    expect(p.tilt).toBe(88);
    expect(p.roll).toBe(-15);
    expect(p.lift).toBe(20);
    expect(p.dist).toBe(PHOTO_LIMITS.dMin);
    expect(p.tx).toBe(B.maxX + 4);
    expect(p.tz).toBe(B.minZ - 4);
    const q = { ...defaultPhotoPose(B), fov: 1, tilt: -10, dist: 1e6 };
    clampPhotoPose(q, B, 9 / 16);
    expect(q.fov).toBe(15);
    expect(q.tilt).toBeGreaterThanOrEqual(5);
    expect(q.dist).toBeCloseTo(photoDMax(B, 15, 9 / 16), 6);
  });

  it("kamera arazi ve su yüzeyinin 0.3 m altına inemez (eğim yükseltilir)", () => {
    const terrain = (x: number) => (x > 0 ? 3 : -1);
    const p = { ...defaultPhotoPose(B), tilt: 5, dist: 10, yaw: 90, tx: 0, tz: 0 };
    clampPhotoPose(p, B, 1, terrain);
    const c = cameraPosition(p, { x: 0, y: 0, z: 0 });
    expect(c.y).toBeGreaterThanOrEqual(Math.max(terrain(c.x), 0) + 0.3 - 1e-9);
    expect(p.tilt).toBeGreaterThan(5);
  });

  it("ufuk eğimi 0°'da mıknatıs; düzelt varsayılana döner", () => {
    const rig = new PhotoRig(B);
    rig.setRoll(1.5);
    expect(rig.desired.roll).toBe(0);
    rig.rollStep(1);
    rig.rollStep(1);
    expect(rig.desired.roll).toBe(2);
    rig.rollStep(-1);
    expect(rig.desired.roll).toBe(0);
    rig.fovStep(1);
    rig.straighten();
    expect(rig.desired.fov).toBe(25);
  });

  it("girişte oyun pozundan başlar; ön ayar uçuşu 0.4 sn'de biter; tüm ön ayarlar sınır içinde", () => {
    const rig = new PhotoRig(B);
    rig.enter({ tx: 3, ty: 0, tz: -2, yaw: 30, tilt: 50, dist: 20 });
    expect(rig.current).toMatchObject({ tx: 3, tz: -2, yaw: 30, tilt: 50, dist: 20, fov: 25, roll: 0 });
    rig.preset("photo.preset.top_down_01");
    for (let i = 0; i < 30; i++) rig.update(1 / 60);
    expect(rig.flying).toBe(false);
    expect(rig.desired.tilt).toBe(88);
    for (const id of PHOTO_PRESETS) {
      const p = presetPose(id, rig.desired, B, 9 / 16, { x: 2, y: 1, z: 2, r: 1 });
      const q = clampPhotoPose({ ...p }, B, 9 / 16);
      expect(q.fov).toBeGreaterThanOrEqual(15);
      expect(q.tilt).toBeLessThanOrEqual(88);
      expect([q.tx, q.tz, q.dist].every(Number.isFinite)).toBe(true);
    }
  });

  it("anlık poz istenene yaklaşır ve settle ile oturur", () => {
    const rig = new PhotoRig(B);
    rig.zoom(2);
    rig.yaw(0.5);
    for (let i = 0; i < 200; i++) rig.update(1 / 60);
    expect(rig.current.dist).toBeCloseTo(rig.desired.dist, 2);
    rig.tilt(-40);
    rig.settle();
    expect(rig.current.tilt).toBe(rig.desired.tilt);
  });
});

describe("foto ışığı (docs/31 §3.3)", () => {
  it("dört evre düğmesi kendi evresine düşer; ara değerler sınırlı", () => {
    for (const [ph, m] of Object.entries(PHASE_DAY_POS)) expect(phaseOfDayPos(m)).toBe(ph);
    for (let m = 0; m <= DAY_POS_MAX; m += 37) {
      const l = photoLight(m, 210);
      expect(Math.hypot(l.sunDir.x, l.sunDir.y, l.sunDir.z)).toBeCloseTo(1, 6);
      expect(l.sunDir.y).toBeLessThan(0);
      expect(l.sunIntensity).toBeGreaterThan(0);
      expect(l.sunIntensity).toBeLessThanOrEqual(0.7);
    }
    expect(photoLight(720, 0).sunIntensity).toBeGreaterThan(photoLight(1380, 0).sunIntensity);
    expect(photoLight(1380, 0, "clear", "auto").lampsOn).toBe(true);
    expect(photoLight(720, 0, "clear", "auto").lampsOn).toBe(false);
    expect(photoLight(720, 0, "fog").fogDensity).toBeGreaterThan(0);
  });

  it("güneş yönü 15° adıma yuvarlanır", () => {
    expect(photoLight(720, 7).sunDir).toEqual(photoLight(720, 0).sunDir);
    expect(photoLight(720, 8).sunDir).toEqual(photoLight(720, 15).sunDir);
  });
});

describe("post işlemleri (docs/31 §3.6-3.7)", () => {
  const solid = (w: number, h: number, f: (x: number, y: number) => number) => {
    const px = new Uint8ClampedArray(w * h * 4);
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const v = f(x, y);
      px.set([v, v, v, 255], (y * w + x) * 4);
    }
    return px;
  };

  it("filtresiz ve şiddet 0 kimliktir; şiddet 10'luk adıma yuvarlanır", () => {
    const id = [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0];
    expect([...filterMatrix(filterDef("photo.filter.none_01"))].map((v) => +v.toFixed(6))).toEqual(id);
    expect([...filterMatrix(filterDef("photo.filter.warm_01"), 0)].map((v) => +v.toFixed(6))).toEqual(id);
    expect([...filterMatrix(filterDef("photo.filter.warm_01"), 74)]).toEqual([...filterMatrix(filterDef("photo.filter.warm_01"), 70)]);
    expect(PHOTO_FILTERS).toHaveLength(5);
  });

  it("sıcak filtre kırmızıyı artırır, mavi azaltır; serin tersi", () => {
    const px = solid(1, 1, () => 128);
    applyColorAndVignette(px, 1, 1, filterMatrix(filterDef("photo.filter.warm_01")), 0);
    expect(px[0]!).toBeGreaterThan(px[2]!);
    const q = solid(1, 1, () => 128);
    applyColorAndVignette(q, 1, 1, filterMatrix(filterDef("photo.filter.cool_01")), 0);
    expect(q[2]!).toBeGreaterThan(q[0]!);
  });

  it("vinyet: merkez değişmez, köşe kararır, şiddet 0 etkisiz", () => {
    expect(vignetteFactor(100, 0.5, 0.5, 9 / 16)).toBe(1);
    expect(vignetteFactor(100, 0, 0, 9 / 16)).toBeCloseTo(0.4, 6);
    expect(vignetteFactor(0, 0, 0, 1)).toBe(1);
  });

  it("tilt-shift: bant içi keskin, bant dışı bulanık; kapalıyken ve azaltılmış efektte dokunmaz", () => {
    const t = { ...TILT_DEFAULT, on: true, strength: 100 };
    expect(tiltWeight(t, 0.55)).toBe(0);
    expect(tiltWeight(t, 0.02)).toBeGreaterThan(0.9);
    expect(tiltMaxRadius(t, 1080, 1920)).toBeCloseTo(0.024 * 1080, 6);
    expect(tiltMaxRadius({ ...t, strength: 100 }, 4000, 4000, 32)).toBe(32);
    const w = 40;
    const h = 100;
    const stripes = () => solid(w, h, (x) => (x % 2 ? 255 : 0));
    const a = stripes();
    applyTiltShift(a, w, h, { ...t, strength: 100 }, h, 0, 1080);
    // The band center row (y=55) is unchanged; the top row is averaged.
    expect(a[(55 * w + 10) * 4]).toBe(0);
    expect(a[(55 * w + 11) * 4]).toBe(255);
    expect(Math.abs(a[(1 * w + 10) * 4]! - 128)).toBeLessThan(40);
    const b = stripes();
    applyPost(b, w, h, { filter: filterDef("photo.filter.none_01"), filterStrength: 100, vignette: 0, tilt: { ...t, strength: 100 }, reducedEffects: true });
    expect(b).toEqual(stripes());
    const c = stripes();
    applyTiltShift(c, w, h, TILT_DEFAULT);
    expect(c).toEqual(stripes());
  });
});
