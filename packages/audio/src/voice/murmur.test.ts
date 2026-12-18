import { describe, expect, it } from "vitest";
import { EMOTIONS, FORBIDDEN_SEQUENCES, isForbidden, murmurRecipe, planMurmur, SYLLABLES, syllableCount, voiceFromSeed } from "./murmur";

describe("mırıltı dili", () => {
  it("40 hecelik banka, hepsi ünsüz + ünlü", () => {
    expect(SYLLABLES).toHaveLength(40);
    expect(new Set(SYLLABLES).size).toBe(40);
    for (const s of SYLLABLES) expect(s).toMatch(/^[bdmnlpty][aeiou]$/);
  });

  it("ses kimliği voiceSeed'den deterministik; aralıklar docs/34 ile uyumlu", () => {
    expect(voiceFromSeed(184467)).toEqual(voiceFromSeed(184467));
    expect(voiceFromSeed(1)).not.toEqual(voiceFromSeed(2));
    for (let s = 0; s < 200; s++) {
      const v = voiceFromSeed(s);
      expect(v.speed).toBeGreaterThanOrEqual(0.9);
      expect(v.speed).toBeLessThanOrEqual(1.2);
    }
    // Child NPC is high, master (elder) is low.
    expect(voiceFromSeed(5, "child").base).toBeGreaterThan(voiceFromSeed(5, "adult").base);
    expect(voiceFromSeed(5, "adult").base).toBeGreaterThan(voiceFromSeed(5, "elder").base);
  });

  it("tümce: 3-9 hece (şaşkınlık 1, vedalaşma 2); hece 90-140 ms; tümce en çok 1.6 sn", () => {
    expect(syllableCount("greet", 1)).toBe(3);
    expect(syllableCount("greet", 20)).toBe(9);
    expect(syllableCount("surprise", 6)).toBe(1);
    expect(syllableCount("bye", 6)).toBe(2);
    for (let seed = 0; seed < 100; seed++) {
      const v = voiceFromSeed(seed);
      const plan = planMurmur(v, "greet", 9, seed);
      expect(plan).toHaveLength(9);
      for (const s of plan) {
        expect(s.dur).toBeGreaterThanOrEqual(0.09);
        expect(s.dur).toBeLessThanOrEqual(0.14);
      }
      const last = plan[plan.length - 1]!;
      expect(last.start + last.dur).toBeLessThanOrEqual(1.6);
    }
  });

  it("aynı karakter + aynı satır = aynı mırıltı", () => {
    const v = voiceFromSeed(77);
    expect(planMurmur(v, "joy", 6, 3)).toEqual(planMurmur(v, "joy", 6, 3));
    expect(planMurmur(v, "joy", 6, 3)).not.toEqual(planMurmur(v, "joy", 6, 4));
    expect(murmurRecipe(planMurmur(v, "joy", 6, 3), v)).toEqual(murmurRecipe(planMurmur(v, "joy", 6, 3), v));
  });

  it("gerçek sözcük önleme: yasaklı dizi ve art arda aynı hece hiç üretilmez", () => {
    expect(isForbidden("bokata")).toBe(true);
    expect(isForbidden("lemibo")).toBe(false);
    expect(FORBIDDEN_SEQUENCES.length).toBeGreaterThan(20);
    for (let seed = 0; seed < 3000; seed++) {
      const plan = planMurmur(voiceFromSeed(seed), EMOTIONS[seed % EMOTIONS.length]!, 9, seed * 7 + 1);
      const text = plan.map((s) => s.syl).join("");
      expect(isForbidden(text), text).toBe(false);
      for (let i = 1; i < plan.length; i++) expect(plan[i]!.syl).not.toBe(plan[i - 1]!.syl);
    }
  });

  it("duygu ezgisi: soru sonu yükselir, vedalaşma ve teşekkür iner, şaşkınlık yüksek tek hece", () => {
    const v = voiceFromSeed(10);
    const q = planMurmur(v, "question", 5, 1);
    expect(q[q.length - 1]!.to).toBeGreaterThan(q[0]!.pitch * 1.2);
    const bye = planMurmur(v, "bye", 5, 1);
    expect(bye[1]!.pitch).toBeLessThan(bye[0]!.pitch);
    const th = planMurmur(v, "thanks", 6, 1);
    expect(th[th.length - 1]!.pitch).toBeLessThan(th[0]!.pitch);
    const sur = planMurmur(v, "surprise", 5, 1);
    expect(sur).toHaveLength(1);
    expect(sur[0]!.pitch).toBeGreaterThan(v.base * 1.3);
  });
});
