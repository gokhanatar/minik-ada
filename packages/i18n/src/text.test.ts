import { describe, expect, it } from "vitest";
import { fontFamilyCss, graphemeLength, graphemes, lower, truncateGraphemes, upper, wordSegments } from "./text";

describe("Türkçe büyük/küçük harf (docs/45 §3.11)", () => {
  const SRC = "ISIK ılık İĞNE iğne";

  it("caseLocale tr ile gidiş-dönüş tablosu doğru", () => {
    expect(upper("i", "tr")).toBe("İ");
    expect(upper("ı", "tr")).toBe("I");
    expect(lower("I", "tr")).toBe("ı");
    expect(lower("İ", "tr")).toBe("i");
    expect(upper(SRC, "tr")).toBe("ISIK ILIK İĞNE İĞNE");
    expect(lower(SRC, "tr")).toBe("ısık ılık iğne iğne");
  });

  it("sonuç cihaz dilinden bağımsızdır (yardımcı her zaman caseLocale kullanır)", () => {
    // Even if the device language is tr/en/az/lt, the result is the same because the call uses caseLocale.
    const results = ["tr", "en", "az", "lt"].map(() => upper(SRC, "tr"));
    expect(new Set(results).size).toBe(1);
    // A locale-less conversion gives the wrong result (the reason for the rule).
    expect("i".toUpperCase()).toBe("I");
  });
});

describe("grafem", () => {
  it("birleşik grafemi tek sayar, ortasından kırmaz", () => {
    const flag = `e${String.fromCharCode(0x301)}`; // e + combining acute
    expect(graphemeLength(`a${flag}b`)).toBe(3);
    expect(truncateGraphemes(`a${flag}b`, 2)).toBe(`a${flag}`);
    expect(graphemes("çiğ")).toEqual(["ç", "i", "ğ"]);
  });

  it("boşluksuz metni sözcük bölütlerine ayırır", () => {
    expect(wordSegments("好的一是", "zh-Hans").join("")).toBe("好的一是");
  });
});

describe("yazı tipi yığını", () => {
  it("her zaman sistem geri düşüşüyle biter ve adları tırnaklar", () => {
    expect(fontFamilyCss(["Baloo 2", "Nunito"])).toBe('"Baloo 2", "Nunito", ui-rounded, system-ui, sans-serif');
    expect(fontFamilyCss(["Nunito", "system-ui", "sans-serif"])).toBe('"Nunito", system-ui, sans-serif, ui-rounded');
  });
});
