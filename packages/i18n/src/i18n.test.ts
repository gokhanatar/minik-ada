import { describe, expect, it } from "vitest";
import { I18n } from "./i18n";
import { matchLocale, memorySource, PackLoader } from "./loader";

const TR_CONFIG = {
  code: "tr",
  nameNative: "Türkçe",
  direction: "ltr",
  script: "latin",
  fallbackLocale: null,
  fontStack: { body: ["Nunito"], heading: ["Baloo 2"], numeric: ["Nunito"], world: ["Baloo 2"] },
  fontScale: 1,
  lineHeight: { body: 1.3, heading: 1.2, label: 1.2 },
  letterSpacing: 0,
  lineBreak: "word",
  lineBreakStrictness: "auto",
  hyphenation: "none",
  expansionAllowance: 1,
  number: { numberingSystem: "latn" },
  date: { short: { day: "numeric", month: "short" } },
  pluralRule: "intl",
  collation: { sensitivity: "base", numeric: true },
  caseLocale: "tr",
  search: { steps: ["nfkc", "lower"], fold: { ı: "i" }, minQueryGraphemes: 2 },
  affixRules: null,
  graphemeLimitFactor: 1,
  ime: false,
  quotes: ["“", "”"],
  listFormat: { style: "long", type: "conjunction" },
  voice: { available: true, defaultOn: true },
  mirrorIcons: false,
  minAppVersion: "1.0.0",
  packVersion: "1.0.0",
};

const TR_UI = {
  "ui.hello": "Merhaba {name}",
  "ui.count": "{count, plural, one {# parça} other {# parça}}",
  "ui.only_tr": "Yalnız Türkçe",
  "ui.broken": "{a, plural, one {x}",
};

function makeLoader(extra: Record<string, Record<string, unknown>> = {}, includeTestLocales = true) {
  return new PackLoader({
    source: memorySource({ tr: { "locale.config": TR_CONFIG, ui: TR_UI, content: { "item.x.name": "Bank" } }, ...extra }),
    appVersion: "1.0.0",
    includeTestLocales,
  });
}

describe("I18n", () => {
  it("t() ICU biçimler ve yer tutucuyu yön yalıtımıyla sarar", async () => {
    const i = await I18n.create({ loader: makeLoader(), locale: "tr" });
    expect(i.t("ui.hello", { name: "Ece" })).toBe(`Merhaba ${String.fromCharCode(0x2068)}Ece${String.fromCharCode(0x2069)}`);
    expect(i.t("ui.count", { count: 3 })).toBe("3 parça");
    expect(i.t("item.x.name")).toBe("Bank");
  });

  it("eksik anahtar: geri düşüş zinciri, sonunda boş dizgi + tanılama", async () => {
    const logs: string[] = [];
    const en = { ...TR_CONFIG, code: "en", caseLocale: "en", fallbackLocale: null, nameNative: "English" };
    const loader = makeLoader({ en: { "locale.config": en, ui: { "ui.hello": "Hello {name}" }, content: {} } });
    const i = await I18n.create({ loader, locale: "en", log: (_s, ev) => logs.push(ev) });
    expect(i.locale).toBe("en");
    expect(i.t("ui.only_tr")).toBe("Yalnız Türkçe");
    expect(i.t("ui.nope")).toBe("");
    expect(logs.filter((l) => l === "missing_key")).toHaveLength(2);
    expect(i.missingCount).toBe(2);
  });

  it("bozuk mesaj çökmez; referansa düşer", async () => {
    const i = await I18n.create({ loader: makeLoader(), locale: "tr" });
    expect(i.t("ui.broken", { a: 1 })).toBe("");
  });

  it("dil anında değişir ve dinleyiciler haberdar olur; yüklenemeyen dil öncekini korur", async () => {
    const i = await I18n.create({ loader: makeLoader(), locale: "tr" });
    let n = 0;
    i.onChange(() => n++);
    expect(await i.setLocale("pseudo-rtl")).toBe(true);
    expect(i.dir).toBe("rtl");
    expect(i.t("ui.only_tr")).not.toBe("Yalnız Türkçe");
    expect(await i.setLocale("xx")).toBe(false);
    expect(i.locale).toBe("pseudo-rtl");
    expect(await i.setLocale("tr")).toBe(true);
    expect(i.t("ui.only_tr")).toBe("Yalnız Türkçe");
    expect(n).toBe(2);
  });

  it("Intl sarmalayıcıları dil yapılandırmasını kullanır", async () => {
    const i = await I18n.create({ loader: makeLoader(), locale: "tr" });
    expect(i.number(1234.5)).toBe("1.234,5");
    expect(i.plural(1)).toBe("one");
    expect(i.plural(5)).toBe("other");
    expect(i.sort(["şeker", "su", "çay", "cam"], (x) => x)).toEqual(["cam", "çay", "su", "şeker"]);
    expect(i.list(["odun", "taş", "lif"])).toBe("odun, taş ve lif");
    expect(i.upper("iğne")).toBe("İĞNE");
    expect(i.graphemeLimit(24)).toBe(24);
  });

  it("sahte diller yalnızca açıkken listelenir", () => {
    expect(makeLoader({}, true).available()).toEqual(["tr", "pseudo-long", "pseudo-rtl", "pseudo-cjk", "empty"]);
    expect(makeLoader({}, false).available()).toEqual(["tr"]);
  });

  it("uygulamadan yeni paket ve bozuk yapılandırma yüklenmez", async () => {
    const loader = makeLoader({
      de: { "locale.config": { ...TR_CONFIG, code: "de", minAppVersion: "9.0.0" }, ui: {}, content: {} },
      ar: { "locale.config": { ...TR_CONFIG, code: "ar", direction: "rtl" }, ui: {}, content: {} },
      fr: { "locale.config": { ...TR_CONFIG, code: "fr", unknownField: 1 }, ui: {}, content: {} },
    });
    expect((await loader.load("de")).ok).toBe(false);
    const ar = await loader.load("ar");
    expect(ar.ok === false && ar.code).toBe("config_invalid");
    const fr = await loader.load("fr");
    expect(fr.ok === false && fr.code).toBe("config_invalid");
  });
});

describe("matchLocale", () => {
  it("tam eşleşme, sonra önek, yoksa tr", () => {
    expect(matchLocale(["pt-BR"], ["tr", "pt-BR", "pt"])).toBe("pt-BR");
    expect(matchLocale(["en-GB"], ["tr", "en"])).toBe("en");
    expect(matchLocale(["ja-JP"], ["tr", "en"])).toBe("tr");
    expect(matchLocale(["pseudo-long"], ["tr", "pseudo-long"])).toBe("tr");
  });
});
