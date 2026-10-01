import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { ICONS, iconEntry, resolveIconId } from "./lexicon";
import { iconSvg } from "./render";

const here = dirname(fileURLToPath(import.meta.url));
const trUi = JSON.parse(readFileSync(join(here, "..", "..", "..", "..", "locales", "tr", "ui.json"), "utf8")) as Record<string, string>;

const TASK_CONCEPTS = ["confirm", "cancel", "undo", "redo", "rotate", "duplicate", "delete", "store", "move", "raise", "color", "build", "me", "book", "world", "sikke", "ilham", "inci"];
const STATUSES = ["VALID", "WARNING", "OVERLAPPING", "UNSUPPORTED", "FLOATING", "BLOCKED", "INTERSECTING", "OCCUPIED", "RESERVED", "OUTSIDE_ISLAND"];

describe("ikon sözlüğü ve geometrik yedek", () => {
  it("görevdeki her kavram ve 10 yerleştirme durumu çözülür", () => {
    for (const c of [...TASK_CONCEPTS, ...STATUSES]) expect(iconEntry(c), c).toBeDefined();
    expect(resolveIconId("cat.plants")).toBe("icon.cat.plants");
  });

  it("her etiket anahtarı tr paketinde var", () => {
    for (const e of ICONS.values()) if (e.labelKey) expect(trUi[e.labelKey], `${e.id} -> ${e.labelKey}`).toBeTruthy();
  });

  it("yedek SVG yalnızca temel şekillerden oluşur: metin, harf, emoji, ikon fontu yok", () => {
    for (const id of ICONS.keys()) {
      const svg = iconSvg(id, null);
      expect(svg.startsWith("<svg")).toBe(true);
      expect(svg).not.toMatch(/<text|<tspan|<foreignObject|<image|font-family/);
      expect(svg).not.toMatch(/[\u{1F000}-\u{1FAFF}\u{2190}-\u{21FF}\u{2300}-\u{23FF}\u{2460}-\u{24FF}\u{2500}-\u{27BF}]/u);
      const n = ICONS.get(id)!.shapes.length;
      expect(n, id).toBeGreaterThanOrEqual(1);
      expect(n, id).toBeLessThanOrEqual(7);
    }
  });

  it("yön bildiren geri al/yinele RTL'de aynalanır; döndür aynalanmaz (docs/45 §3.9)", () => {
    expect(iconEntry("undo")!.mirrorInRtl).toBe(true);
    expect(iconEntry("redo")!.mirrorInRtl).toBe(true);
    expect(iconEntry("rotate")!.mirrorInRtl).toBe(false);
    expect(iconEntry("confirm")!.mirrorInRtl).toBe(false);
  });

  it("sprite varsa ve kimliği içeriyorsa <use> kullanılır, yoksa yedek", () => {
    const sprite = { url: "/icons/sprite.svg", symbol: (id: string) => (id === "icon.act.confirm" ? "act-confirm" : null) };
    expect(iconSvg("confirm", sprite)).toContain('href="/icons/sprite.svg#act-confirm"');
    expect(iconSvg("cancel", sprite)).not.toContain("<use");
  });
});
