import { describe, expect, it } from "vitest";
import { profileFixture } from "./profile.fixture";
import { AGE_GATE_KEY, ageGateStore, decideGate, resultFromAge, resultFromBirthYear, wheelAges, type KeyValueStore } from "./age-gate";
import { buildProfile } from "./profile";

const mem = (): KeyValueStore & { data: Map<string, string> } => {
  const data = new Map<string, string>();
  return { data, getItem: (k) => data.get(k) ?? null, setItem: (k, v) => void data.set(k, v), removeItem: (k) => void data.delete(k) };
};

describe("yaş ekranı: karar", () => {
  it("cihazda bant yoksa ilk kullanımda gerekli; varsa yeniden sorulmaz", () => {
    expect(decideGate("mixed", null)).toEqual({ need: true, reason: "first_use" });
    const d = decideGate("mixed", { v: 1, band: "13_15", country: "DE" });
    expect(d).toMatchObject({ need: false, reason: "stored", band: "13_15", rules: { consent: "parent", nick: "closed" } });
  });
  it("kids kipinde ekran atlanır ve herkes under_13 (kayıtlı bant yok sayılır)", () => {
    expect(decideGate("kids", null)).toMatchObject({ need: false, reason: "kids_mode", band: "under_13", rules: { consent: "parent", nick: "closed", publicAllowed: false } });
    expect(decideGate("kids", { v: 1, band: "adult", country: "US" })).toMatchObject({ need: false, band: "under_13", rules: { consent: "parent" } });
  });
  it("yetişkin: kendi onayı, serbest takma ad; ülkeye bakmaz", () => {
    expect(decideGate("mixed", { v: 1, band: "adult", country: null })).toMatchObject({ band: "adult", rules: { consent: "self", nick: "free", publicAllowed: true } });
  });
});

describe("yaş ekranı: sonuç yalnızca bant", () => {
  it("yaş sayısı ve doğum yılı banda çevrilir; yaş/yıl sonuçta yok; ülke yerel ayardan", () => {
    expect(resultFromAge(12, "tr-TR")).toEqual({ v: 1, band: "under_13", country: "TR" });
    expect(resultFromAge(13, "de-DE")).toEqual({ v: 1, band: "13_15", country: "DE" });
    expect(resultFromAge(17, undefined)).toEqual({ v: 1, band: "16_17", country: null });
    expect(resultFromAge(40, "en")).toEqual({ v: 1, band: "adult", country: null });
    expect(resultFromAge(3.5, "tr-TR")).toBeNull();
    expect(resultFromAge(-1, "tr-TR")).toBeNull();
    expect(resultFromBirthYear(2013, 2026, "tr-TR")).toEqual({ v: 1, band: "under_13", country: "TR" });
    expect(resultFromBirthYear(2030, 2026, "tr-TR")).toBeNull();
    expect(Object.keys(resultFromAge(15, "tr-TR")!).sort()).toEqual(["band", "country", "v"]);
  });
  it("tekerlek: 4..99 artan, ön seçim/ipucu yok", () => {
    const a = wheelAges();
    expect(a[0]).toBe(4);
    expect(a[a.length - 1]).toBe(99);
    expect(a).toHaveLength(96);
    expect([...a].sort((x, y) => x - y)).toEqual(a);
  });
  it("depolama: yalnızca bant+ülke yazılır; bozuk/yok depolama güvenli; yazma/okuma fırlatmaz", () => {
    const m = mem();
    const s = ageGateStore(m);
    expect(s.read()).toBeNull();
    s.write({ v: 1, band: "16_17", country: "DE" });
    expect(JSON.parse(m.data.get(AGE_GATE_KEY)!)).toEqual({ v: 1, band: "16_17", country: "DE" });
    expect(ageGateStore(m).read()).toEqual({ v: 1, band: "16_17", country: "DE" });
    m.data.set(AGE_GATE_KEY, "{bozuk");
    expect(ageGateStore(m).read()).toBeNull();
    m.data.set(AGE_GATE_KEY, JSON.stringify({ v: 1, band: "adult", country: "TR", birth: "2000-01-01" }));
    expect(ageGateStore(m).read()).toEqual({ v: 1, band: "adult", country: "TR" });
    s.clear();
    expect(m.data.has(AGE_GATE_KEY)).toBe(false);
    const broken: KeyValueStore = {
      getItem: () => {
        throw new Error("x");
      },
      setItem: () => {
        throw new Error("x");
      },
      removeItem: () => {
        throw new Error("x");
      },
    };
    const b = ageGateStore(broken);
    expect(() => b.write({ v: 1, band: "adult", country: null })).not.toThrow();
    expect(b.read()).toEqual({ v: 1, band: "adult", country: null }); // in memory for the session
    expect(() => b.clear()).not.toThrow();
    expect(ageGateStore(null).read()).toBeNull();
  });
});

describe("sunucu profili alanları", () => {
  const { content, src } = profileFixture();
  it("yalnızca bant (+ kaba ülke) ve kapalı küme takma ad gider; gerçek ad/doğum tarihi alanı yok", () => {
    const p = buildProfile({ mode: "mixed", gate: { v: 1, band: "13_15", country: "DE" }, src, content })!;
    expect(p).toMatchObject({ ageBand: "13_15", country: "DE", emblem: [1, 2, 3] });
    expect(p.nick.adjId).toMatch(/^nick\.adj\./);
    expect(p.nick.nounId).toMatch(/^nick\.noun\./);
    expect(Object.keys(p).sort()).toEqual(["ageBand", "country", "emblem", "nick"]);
  });
  it("serbest metin yalnızca yetişkinde; 13 altı ve 13-17'de gitmez; yaş ekranı yoksa under_13", () => {
    const withText = { ...src, displayText: "  Deniz Kaptan  " };
    expect(buildProfile({ mode: "mixed", gate: { v: 1, band: "adult", country: null }, src: withText, content })!.nickText).toBe("Deniz Kaptan");
    for (const band of ["under_13", "13_15", "16_17"] as const) expect(buildProfile({ mode: "mixed", gate: { v: 1, band, country: null }, src: withText, content })).not.toHaveProperty("nickText");
    expect(buildProfile({ mode: "mixed", gate: null, src: withText, content })).toMatchObject({ ageBand: "under_13" });
  });
  it("kids kipinde beyan edilen bant ve ülke gönderilmez: under_13, serbest metin yok", () => {
    const p = buildProfile({ mode: "kids", gate: { v: 1, band: "adult", country: "US" }, src: { ...src, displayText: "Deniz" }, content })!;
    expect(p.ageBand).toBe("under_13");
    expect(p).not.toHaveProperty("country");
    expect(p).not.toHaveProperty("nickText");
  });
  it("emblem yoksa kimlikten türetilir (kararlı); kelime seçici yoksa null", () => {
    const a = buildProfile({ mode: "mixed", gate: null, src: { playerId: "p-1" }, content })!;
    expect(buildProfile({ mode: "mixed", gate: null, src: { playerId: "p-1" }, content })).toEqual(a);
    expect(a.emblem.every((n) => n >= 0 && n < 12)).toBe(true);
    expect(buildProfile({ mode: "mixed", gate: null, src: { playerId: "p-1" }, content: { rule: () => undefined } })).toBeNull();
  });
});
