import { describe, expect, it } from "vitest";
import {
  AGE_BANDS,
  bandFromAge,
  bandFromBirthYear,
  consentAgeFor,
  consentModeFor,
  countryFromLocale,
  effectiveBand,
  nickModeFor,
  parseAgeGateResult,
  parseAudienceMode,
  rulesFor,
} from "./age-policy";

describe("yaş bandı hesabı", () => {
  it("sınırlar: 12 -> under_13, 13 -> 13_15, 15 -> 13_15, 16 -> 16_17, 17 -> 16_17, 18 -> adult", () => {
    expect([4, 12, 13, 15, 16, 17, 18, 80].map(bandFromAge)).toEqual(["under_13", "under_13", "13_15", "13_15", "16_17", "16_17", "adult", "adult"]);
  });
  it("geçersiz yaş null", () => {
    for (const bad of [-1, 121, 12.5, Number.NaN, Number.POSITIVE_INFINITY]) expect(bandFromAge(bad)).toBeNull();
  });
  it("doğum yılı muhafazakâr: alt sınır yaş alınır", () => {
    // In 2026 someone born in 2013 is 12 or 13 -> 12 (under_13).
    expect(bandFromBirthYear(2013, 2026)).toBe("under_13");
    expect(bandFromBirthYear(2012, 2026)).toBe("13_15"); // en az 13
    expect(bandFromBirthYear(2008, 2026)).toBe("16_17"); // en az 17
    expect(bandFromBirthYear(2007, 2026)).toBe("adult"); // lower bound 18
  });
  it("doğum yılı geleceğe ya da tam sayı değilse null; bu yıl doğan under_13", () => {
    expect(bandFromBirthYear(2027, 2026)).toBeNull();
    expect(bandFromBirthYear(2000.5, 2026)).toBeNull();
    expect(bandFromBirthYear(2026, 2026)).toBe("under_13");
  });
});

describe("ülke bazlı ebeveyn izni eşiği", () => {
  it("bilinmeyen ya da boş ülke en muhafazakâr (18)", () => {
    expect(consentAgeFor(null)).toBe(18);
    expect(consentAgeFor(undefined)).toBe(18);
    expect(consentAgeFor("ZZ")).toBe(18);
  });
  it("TR 18, US 13, DE 16, FR 15", () => {
    expect([consentAgeFor("TR"), consentAgeFor("US"), consentAgeFor("DE"), consentAgeFor("FR"), consentAgeFor("de")]).toEqual([18, 13, 16, 15, 16]);
  });
  it("13 altı her ülkede ebeveyn; yetişkin her ülkede kendisi", () => {
    for (const c of [null, "TR", "US", "DE", "ZZ"]) {
      expect(consentModeFor("under_13", c)).toBe("parent");
      expect(consentModeFor("adult", c)).toBe("self");
    }
  });
  it("13-17: bantın en genç yaşı eşiğin altındaysa ebeveyn", () => {
    expect(consentModeFor("13_15", "TR")).toBe("parent");
    expect(consentModeFor("16_17", "TR")).toBe("parent");
    expect(consentModeFor("13_15", "DE")).toBe("parent");
    expect(consentModeFor("16_17", "DE")).toBe("self");
    expect(consentModeFor("13_15", "US")).toBe("self");
    expect(consentModeFor("13_15", "FR")).toBe("parent"); // 13 < 15
    expect(consentModeFor("13_15", null)).toBe("parent");
    expect(consentModeFor("16_17", null)).toBe("parent");
  });
  it("yerel ayardan ülke: bölge yoksa uydurulmaz", () => {
    expect(countryFromLocale("tr-TR")).toBe("TR");
    expect(countryFromLocale("en_gb")).toBe("GB");
    expect(countryFromLocale("tr")).toBeNull();
    expect(countryFromLocale("")).toBeNull();
    expect(countryFromLocale(null)).toBeNull();
    expect(countryFromLocale("zh-Hant-TW")).toBeNull();
  });
});

describe("kitle kipi", () => {
  it("varsayılan mixed; kids; tanınmayan değer kids (güvenli taraf)", () => {
    expect([parseAudienceMode(undefined), parseAudienceMode(""), parseAudienceMode("mixed"), parseAudienceMode(" MIXED ")]).toEqual(["mixed", "mixed", "mixed", "mixed"]);
    expect([parseAudienceMode("kids"), parseAudienceMode("Kids"), parseAudienceMode("kid"), parseAudienceMode(1)]).toEqual(["kids", "kids", "kids", "kids"]);
  });
  it("kids kipinde herkes under_13 kurallarına tabi: ebeveyn izni, kapalı takma ad, public yok", () => {
    for (const b of AGE_BANDS) {
      expect(effectiveBand("kids", b)).toBe("under_13");
      expect(rulesFor("kids", b, "US")).toMatchObject({ band: "under_13", consent: "parent", nick: "closed", publicAllowed: false });
    }
  });
  it("mixed kipinde bant korunur; yalnızca yetişkinde serbest takma ad ve public", () => {
    expect(rulesFor("mixed", "adult", "TR")).toMatchObject({ band: "adult", consent: "self", nick: "free", publicAllowed: true });
    expect(rulesFor("mixed", "13_15", "US")).toMatchObject({ consent: "self", nick: "closed", publicAllowed: false });
    expect(nickModeFor("16_17")).toBe("closed");
  });
});

describe("yaş ekranı sonucu", () => {
  it("yalnızca bant ve kaba ülke; doğum tarihi/yaş alanı olmaz", () => {
    expect(parseAgeGateResult({ v: 1, band: "13_15", country: "DE" })).toEqual({ v: 1, band: "13_15", country: "DE" });
    expect(parseAgeGateResult({ v: 1, band: "adult", country: "xx", birth: 1999 })).toEqual({ v: 1, band: "adult", country: null });
    expect(parseAgeGateResult({ v: 2, band: "adult" })).toBeNull();
    expect(parseAgeGateResult({ v: 1, band: "toddler" })).toBeNull();
    expect(parseAgeGateResult(null)).toBeNull();
  });
});
