import { describe, expect, it } from "vitest";
import {
  BONE_COUNT,
  CLIPS,
  compileClip,
  compileOutfit,
  deriveMasks,
  FIT_POSES,
  headsTall,
  locomotion,
  pairwise,
  resolveOutfit,
  runFit,
  sampleClip,
  slotValues,
  TRI_CAP,
  WALK,
  type PartDef,
  type Slot,
} from "./index";

/**
 * Character system tests (docs/13 §6): fit test (CI gate), determinism, weight
 * sum, bone index limit, mask derivation equality, matrix completeness, animation sampler.
 */

const defs = import.meta.glob<PartDef>("../../content/defs/cpart/*.json", { eager: true, import: "default" });
const PARTS: PartDef[] = Object.values(defs).sort((a, b) => a.id.localeCompare(b.id));
const by = (id: string) => PARTS.find((p) => p.id === id)!;
/** Geometry slots: the 18 slots other than skin (docs/13 §6.1 pairwise coverage). */
const SLOTS: Slot[] = ["hair", "beard", "brow", "eyes", "face", "top", "jacket", "bottom", "shoes", "hat", "glasses", "earring", "necklace", "wrist", "bag", "mask", "back", "effect"];

/** Non-content sample parts for generator coverage: jacket (L3), necklace and watch (L4). */
const FIXTURES: PartDef[] = [
  {
    id: "cpart.jacket.open_99",
    slot: "jacket",
    layer: 4,
    covers: 0,
    needs: 0,
    hidesSlots: [],
    fit: { kind: "shell", cut: { sleeve: 60, hemY: 90, ease: 0, open: 1 } },
    colorChannels: 1,
    defaultColors: [24],
  },
  { id: "cpart.necklace.chain_99", slot: "necklace", layer: 6, covers: 0, needs: 0, hidesSlots: [], fit: { kind: "anchor", frames: ["neck"], contact: "drape", params: { drop: 20 } }, colorChannels: 2, defaultColors: [2, 34] },
  { id: "cpart.wrist.watch_99", slot: "wrist", layer: 6, covers: 0, needs: 0, hidesSlots: [], rigid: true, fit: { kind: "anchor", frames: ["wrist_l"], contact: "ring", params: { side: 0 } }, colorChannels: 2, defaultColors: [11, 58] },
].map((p) => ({ ...p, ...deriveMasks(p as PartDef) }) as PartDef);

describe("beden ve içerik", () => {
  it("oran 2,5 kafa (tolerans 0,05) ve 120 parça (docs/13 §3.14 slot dağılımı)", () => {
    expect(Math.abs(headsTall() - 2.48)).toBeLessThan(0.05);
    expect(PARTS).toHaveLength(120);
    const count = (s: Slot) => PARTS.filter((p) => p.slot === s).length;
    expect(Object.fromEntries(SLOTS.map((s) => [s, count(s)]))).toEqual({
      hair: 14, beard: 5, brow: 5, eyes: 7, face: 5, top: 16, jacket: 8, bottom: 12, shoes: 8,
      hat: 10, glasses: 6, earring: 4, necklace: 4, wrist: 4, bag: 3, mask: 3, back: 3, effect: 3,
    });
  });

  it("içerikteki kapsama maskeleri geometriden türetilenle aynı", () => {
    for (const p of PARTS) {
      const m = deriveMasks(p);
      expect({ id: p.id, covers: p.covers, needs: p.needs, occupies: p.occupies ?? 0 }).toEqual({ id: p.id, ...m });
    }
  });

  it("matris tamlığı: hiçbir parça çifti tanımsız çakışma üretmez", () => {
    const all = [...PARTS, ...FIXTURES];
    for (const a of all) {
      for (const b of all) {
        if (a.slot === b.slot) continue;
        const r = resolveOutfit({ [a.slot]: a, [b.slot]: b });
        expect(r.undefinedConflicts.map((x) => `${a.id} x ${b.id} (${x.action})`)).toEqual([]);
      }
    }
  });
});

describe("derleyici", () => {
  const heavy = { hair: by("cpart.hair.long_01"), top: by("cpart.top.sweater_01"), bottom: by("cpart.bottom.wide_01"), shoes: by("cpart.shoes.boot_01"), hat: by("cpart.hat.straw_01"), glasses: by("cpart.glasses.sun_01"), bag: by("cpart.bag.cross_01") };

  it("belirleyici (M9): aynı girdi aynı mesh özeti", () => {
    expect(compileOutfit({ parts: heavy }).hash).toBe(compileOutfit({ parts: heavy }).hash);
  }, 60_000);

  it("her parça tek başına: ağırlık toplamı 1, en çok 2 etki, kemik indeksi sınırda, NaN yok", () => {
    for (const p of [...PARTS, ...FIXTURES]) {
      const parts: Partial<Record<Slot, PartDef>> = { top: by("cpart.top.tee_01"), bottom: by("cpart.bottom.pants_01"), [p.slot]: p };
      const m = compileOutfit({ parts });
      expect(m.tris).toBeLessThanOrEqual(TRI_CAP);
      for (let i = 0; i < m.verts; i++) {
        const w0 = m.boneWeights[i * 2]!, w1 = m.boneWeights[i * 2 + 1]!;
        expect(Math.abs(w0 + w1 - 1)).toBeLessThan(1e-5);
        expect(m.boneIndices[i * 2]!).toBeLessThan(BONE_COUNT);
        expect(m.boneIndices[i * 2 + 1]!).toBeLessThan(BONE_COUNT);
      }
      for (const x of m.positions) expect(Number.isFinite(x)).toBe(true);
      for (const ix of m.indices) expect(ix).toBeLessThan(m.verts);
    }
  }, 300_000);

  it("elbise alt yuvayı gizler (seçim kayıtlı kalır)", () => {
    const r = resolveOutfit({ top: by("cpart.top.dress_01"), bottom: by("cpart.bottom.pants_01") });
    expect(r.hidden).toContain("bottom");
    expect(r.parts.bottom).toBeUndefined();
  });
});

describe("otomatik oturma testi (CI kapısı)", () => {
  // 18 slots x 120 parts: ~260 combinations x 20 poses; split into three parts for the time budget
  const combos = pairwise(slotValues(PARTS, SLOTS));
  it("ikili kapsama kümesi: her yuva çiftinin her parça çifti en az bir kez (beklenen 240..340)", () => {
    expect(combos.length).toBeGreaterThanOrEqual(240);
    expect(combos.length).toBeLessThanOrEqual(340);
  });
  const CHUNKS = 3;
  for (let k = 0; k < CHUNKS; k++) {
    it(
      `ikili kombinasyon kapsaması x 20 anahtar poz (${k + 1}/${CHUNKS}): 0 hata, üçgen tavanı`,
      () => {
        const n = Math.ceil(combos.length / CHUNKS);
        const r = runFit(combos.slice(k * n, (k + 1) * n));
        expect(r.failures.slice(0, 10)).toEqual([]);
        expect(r.maxTris).toBeLessThanOrEqual(TRI_CAP);
      },
      900_000,
    );
  }

  it(
    "ceket, kolye ve saat üreteçleri + ikincil kemik uçları (M7): 0 hata",
    () => {
      const [jacket, necklace, watch] = FIXTURES as [PartDef, PartDef, PartDef];
      const combos: Partial<Record<Slot, PartDef>>[] = [
        { hair: by("cpart.hair.long_01"), top: by("cpart.top.tee_01"), bottom: by("cpart.bottom.pants_01"), jacket, necklace, wrist: watch, bag: by("cpart.bag.cross_01") },
        { hair: by("cpart.hair.ponytail_01"), top: by("cpart.top.dress_01"), jacket, necklace, wrist: watch, hat: by("cpart.hat.cap_01") },
      ];
      const r = runFit(combos, { secondary: true });
      expect(r.failures.slice(0, 10)).toEqual([]);
    },
    900_000,
  );
});

describe("animasyon", () => {
  it("döngü kliplerinde ilk ve son anahtar eşit; örnekleyici sonlu", () => {
    for (const c of CLIPS) {
      if (c.loop === "cycle") expect(c.keys[c.keys.length - 1]!.t).toBe(c.durationMs);
      const cc = compileClip(c);
      for (const t of [0, c.durationMs / 3, c.durationMs]) {
        const p = sampleClip(cc, t);
        for (const x of p.rot) expect(Number.isFinite(x)).toBe(true);
      }
    }
  });

  it("yürüyüş üreteci faz 0 ve 1'de aynı pozu verir", () => {
    const a = locomotion(0, WALK), b = locomotion(1, WALK);
    for (let i = 0; i < a.rot.length; i++) expect(a.rot[i]).toBeCloseTo(b.rot[i]!, 9);
  });

  it("20 oturma pozu tanımlı", () => {
    expect(FIT_POSES).toHaveLength(20);
    expect(new Set(FIT_POSES.map((p) => p.id)).size).toBe(20);
  });
});
