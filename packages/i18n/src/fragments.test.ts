import { describe, expect, it } from "vitest";
import { fragmentConflicts, fsSource, readNotes } from "../scripts/fs-source";
import { I18n } from "./i18n";
import { globSource, PackLoader } from "./loader";
import { duplicateKeys, mergeParts } from "./pack";

describe("parçalı dil dosyaları", () => {
  it("mergeParts: eski tek dosya + parçalar; nesne olmayan parça doğrulamaya kalır", () => {
    expect(mergeParts([])).toBeUndefined();
    expect(mergeParts([undefined, { a: "1" }])).toEqual({ a: "1" });
    expect(mergeParts([{ a: "1" }, { b: "2" }])).toEqual({ a: "1", b: "2" });
    expect(mergeParts([{ a: "1" }, ["x"]])).toEqual(["x"]);
    expect([...duplicateKeys([{ name: "ui.json", data: { a: "1" } }, { name: "ui/x.json", data: { a: "2", b: "3" } }])]).toEqual([["a", ["ui.json", "ui/x.json"]]]);
  });

  it("globSource: ui.json + ui/*.json ve content/*.json birleşir", async () => {
    const mod = (v: unknown) => async () => ({ default: v });
    const src = globSource({
      "/r/locales/xx/locale.config.json": mod({}),
      "/r/locales/xx/ui/b.json": mod({ "ui.b": "B" }),
      "/r/locales/xx/ui.json": mod({ "ui.a": "A" }),
      "/r/locales/xx/content/deco.json": mod({ "deco.x.name": "X" }),
      "/r/locales/xx/notes/b.json": mod({ "ui.b": { context: "c", maxLen: 4 } }),
    });
    expect(src.codes()).toEqual(["xx"]);
    expect(await src.read("xx", "ui")).toEqual({ "ui.a": "A", "ui.b": "B" });
    expect(await src.read("xx", "content")).toEqual({ "deco.x.name": "X" });
    expect(await src.read("xx", "notes")).toEqual({ "ui.b": { context: "c", maxLen: 4 } });
    expect(await src.read("xx", "fonts")).toBeUndefined();
  });

  it("gerçek locales/tr: ui/demo.json anahtarı çözülür, eski ui.json ve notlar korunur, çakışma yok", async () => {
    const loader = new PackLoader({ source: fsSource(), appVersion: "1.0.0", includeTestLocales: true });
    const i18n = await I18n.create({ loader, locale: "tr" });
    expect(i18n.t("ui.demo.fragment")).toBe("Parça dosyası");
    expect(i18n.t("ui.icon.nav.me")).toBe("Ben");
    const notes = readNotes("tr");
    expect(notes?.["ui.demo.fragment"]?.maxLen).toBeGreaterThan(0);
    expect(notes?.["ui.icon.nav.me"]).toBeDefined();
    expect(fragmentConflicts("tr")).toEqual([]);
    // The pseudo-locale is generated from the sharded reference.
    const pseudo = await loader.load("pseudo-long");
    expect(pseudo.ok && pseudo.pack.ui["ui.demo.fragment"]).toBeTruthy();
  });
});
