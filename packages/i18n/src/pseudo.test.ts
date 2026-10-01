import { describe, expect, it } from "vitest";
import type { LocaleConfig } from "./config";
import { configConsistency } from "./config";
import { parseMessage, placeholders } from "./icu";
import { CJK_TEST_SET, makePseudoPack, stretch, toCjk, toRtlLetters } from "./pseudo";
import { graphemeLength } from "./text";

const ref = {
  code: "tr",
  config: { code: "tr", direction: "ltr", script: "latin", mirrorIcons: false, letterSpacing: 0, lineBreak: "word", caseLocale: "tr", voice: { available: true, defaultOn: true } } as unknown as LocaleConfig,
  ui: {
    "ui.a": "Kur",
    "ui.b": "Merhaba {name}",
    "ui.c": "{count, plural, one {# parça kaldı} other {# parça kaldı}}",
    "ui.empty": "",
  },
  content: { "item.x.name": "Çam ağacı" },
};

describe("sahte diller (docs/45 §3.13)", () => {
  it("pseudo-long: %40+ uzun, aksanlı, köşeli ayraçlı; yer tutucular korunur", () => {
    const p = makePseudoPack("pseudo-long", ref);
    expect(p.ui["ui.a"]!.startsWith("[")).toBe(true);
    expect(p.ui["ui.a"]!.endsWith("]")).toBe(true);
    expect(graphemeLength(stretch("Sokak lambası"))).toBeGreaterThanOrEqual(Math.ceil("Sokak lambası".length * 1.4));
    for (const k of ["ui.b", "ui.c"]) {
      const a = parseMessage(ref.ui[k as "ui.b"]);
      const b = parseMessage(p.ui[k]!);
      expect(a.ok && b.ok).toBe(true);
      if (a.ok && b.ok) expect([...placeholders(b.ast)]).toEqual([...placeholders(a.ast)]);
    }
    expect(p.ui["ui.empty"]).toBe("");
    expect(p.config.expansionAllowance).toBe(1.4);
  });

  it("pseudo-rtl: yön rtl, ikon aynalama açık, harfler İbrani aralığında, rakam aynı", () => {
    const p = makePseudoPack("pseudo-rtl", ref);
    expect(p.config.direction).toBe("rtl");
    expect(p.config.mirrorIcons).toBe(true);
    expect(configConsistency(p.config)).toEqual([]);
    expect(toRtlLetters("Ada 12")).toMatch(/^[א-ת]{3} 12$/);
    expect(p.ui["ui.b"]).toContain("{name}");
  });

  it("pseudo-cjk: boşluksuz, test kümesinden karakterler, segmenter kipi", () => {
    const p = makePseudoPack("pseudo-cjk", ref);
    expect(CJK_TEST_SET).toHaveLength(200);
    const s = toCjk("Çam ağacı");
    expect(s).not.toMatch(/\s/);
    for (const ch of s) expect(CJK_TEST_SET).toContain(ch);
    expect(p.config.lineBreak).toBe("segmenter");
    expect(p.config.lineHeight.body).toBe(1.5);
    expect(configConsistency(p.config)).toEqual([]);
    expect(toCjk("Çam ağacı")).toBe(s);
  });

  it("empty: her değer boş, sesli yönlendirme kapalı", () => {
    const p = makePseudoPack("empty", ref);
    expect(Object.values(p.ui).every((v) => v === "")).toBe(true);
    expect(Object.values(p.content).every((v) => v === "")).toBe(true);
    expect(p.config.voice.available).toBe(false);
  });
});
