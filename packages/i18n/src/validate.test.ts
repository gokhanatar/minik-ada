import { describe, expect, it } from "vitest";
import { contentNameKeys, fsSource, readNotes } from "../scripts/fs-source";
import { TEST_LOCALES } from "./config";
import { PackLoader } from "./loader";
import { validatePack, type Issue } from "./validate";

const codes = (issues: Issue[]) => issues.filter((i) => i.level === "error").map((i) => `${i.code}:${i.key ?? ""}`);

async function trPack() {
  const loader = new PackLoader({ source: fsSource(), appVersion: "1.0.0", includeTestLocales: true });
  const res = await loader.load("tr");
  if (!res.ok) throw new Error(res.detail);
  return { loader, pack: res.pack };
}

describe("doğrulayıcı (docs/45 §3.14)", () => {
  it("L01–L06, L08, L10 hatalarını yakalar", async () => {
    const { pack } = await trPack();
    const ref = {
      ui: { "ui.a": "Merhaba {name}", "ui.b": "{n, plural, one {# taş} other {# taş}}", "ui.icon.x": "Kısa", "ui.c": "Düz" },
      content: {},
      notes: { "ui.c": { context: "x", maxLen: 3 } },
    };
    const bad = {
      code: "de",
      config: { ...pack.config, code: "de", direction: "rtl" },
      ui: {
        "ui.a": "Hallo {nme}",
        "ui.b": "{n, plural, one {# Stein}}",
        "ui.icon.x": "Ein sehr langes Etikett",
        "ui.c": "Gerade",
        "ui.extra": "fazla",
        "ui.bad": "{oops",
        "ui.sym": `Kur ${String.fromCodePoint(0x2605)}`,
      },
      content: {},
    };
    const out = codes(validatePack(bad, ref));
    expect(out).toContain("L10:");
    expect(out).toContain("L04:ui.a");
    expect(out).toContain("L05:ui.b");
    expect(out).toContain("L06:ui.icon.x");
    expect(out).toContain("L06:ui.c");
    expect(out).toContain("L03:ui.bad");
    expect(out).toContain("L08:ui.sym");
    expect(validatePack(bad, ref).some((i) => i.code === "L02" && i.level === "warn")).toBe(true);
    expect(validatePack(bad, ref, { release: true }).some((i) => i.code === "L02" && i.level === "error")).toBe(true);
    const missing = { ...bad, ui: {} };
    expect(codes(validatePack(missing, ref))).toContain("L01:ui.a");
  });

  it("depodaki tr paketi temiz: notlar tam, her içerik tanımının ad anahtarı var (L09, L15)", async () => {
    const { pack } = await trPack();
    const notes = readNotes("tr");
    expect(notes).toBeDefined();
    const ref = { ui: pack.ui, content: pack.content, notes: notes! };
    const required = contentNameKeys();
    expect(required.length).toBeGreaterThanOrEqual(53);
    const issues = validatePack({ code: "tr", config: pack.config, ui: pack.ui, content: pack.content }, ref, { requiredContentKeys: required });
    expect(codes(issues)).toEqual([]);
  }, 300_000);

  it("dört sahte dil tr'den üretilir ve doğrulayıcıdan hatasız geçer", async () => {
    const { loader, pack } = await trPack();
    const ref = { ui: pack.ui, content: pack.content, notes: readNotes("tr")! };
    const required = contentNameKeys();
    for (const code of TEST_LOCALES) {
      const res = await loader.load(code);
      expect(res.ok).toBe(true);
      if (!res.ok) continue;
      const issues = validatePack({ code, config: res.pack.config, ui: res.pack.ui, content: res.pack.content }, ref, { requiredContentKeys: required });
      expect(codes(issues), code).toEqual([]);
    }
  }, 300_000);

  it("core geri al etiket anahtarları tr'de var", async () => {
    const { pack } = await trPack();
    for (const k of ["undo.place", "undo.remove", "undo.move", "undo.restore", "undo.economy.grant", "undo.economy.spend"]) expect(pack.ui[k], k).toBeTruthy();
  });
});
