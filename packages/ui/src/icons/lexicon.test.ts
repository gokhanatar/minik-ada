import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { ICONS, iconEntry, resolveIconId } from "./lexicon";
import { iconSvg, parseSprite } from "./render";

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

  it("sprite: ikon yerinde çizilir, iç kimlikler örnek başına benzersiz; sprite'ta olmayan yedeğe düşer", () => {
    const text =
      '<svg><defs><style>.mi-act-confirm.is-act .a{animation:k 1s}</style></defs>' +
      '<symbol id="icon.act.confirm" viewBox="0 0 48 48" class="mi mi-act-confirm"><defs><path id="act-confirm-g" d="M0 0Z"/><clipPath id="act-confirm-g-sh"><path d="M0 0Z"/></clipPath></defs><use href="#act-confirm-g" clip-path="url(#act-confirm-g-sh)"/></symbol></svg>';
    const sprite = parseSprite(text, new Map([["icon.act.confirm", false]]))!;
    expect(sprite.css).toContain("is-act");
    const a = iconSvg("confirm", sprite, 1);
    const b = iconSvg("confirm", sprite, 2);
    expect(a).toContain('class="mi-svg mi mi-act-confirm"');
    expect(a).toContain('id="act-confirm-g-i1"');
    expect(a).toContain('href="#act-confirm-g-i1"');
    expect(a).toContain("url(#act-confirm-g-sh-i1)");
    expect(b).toContain('id="act-confirm-g-i2"');
    expect(iconSvg("cancel", sprite)).not.toContain("mi-act-confirm");
    expect(sprite.mirrorInRtl("icon.act.cancel")).toBeNull();
  });

  it("depodaki sprite sözlüğü: her kimlik çözülür, durumlar eşleşir, etiketleri tr'de var", () => {
    const lexPath = join(here, "..", "..", "..", "..", "assets", "icons", "lexicon.json");
    let lex: { icons: { id: string; labelKey: string }[] };
    try {
      lex = JSON.parse(readFileSync(lexPath, "utf8")) as typeof lex;
    } catch {
      return; // sprite not generated yet: the geometric fallback is enough
    }
    const ids = new Set(lex.icons.map((i) => i.id));
    for (const s of STATUSES) expect(ids.has(resolveIconId(s)), s).toBe(true);
    for (const i of lex.icons) expect(trUi[i.labelKey], i.labelKey).toBeTruthy();
  });
});
