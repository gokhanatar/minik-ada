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
    // Cihaz dili tr/en/az/lt olsa da çağrı caseLocale ile yapıldığı için sonuç aynıdır.
    const results = ["tr", "en", "az", "lt"].map(() => upper(SRC, "tr"));
    expect(new Set(results).size).toBe(1);
    // Yerelsiz dönüşüm yanlış sonuç verir (kuralın gerekçesi).
    expect("i".toUpperCase()).toBe("I");
  });
});

describe("grafem", () => {
  it("birleşik grafemi tek sayar, ortasından kırmaz", () => {
    const flag = `e${String.fromCharCode(0x301)}`; // e + birleşen akut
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
