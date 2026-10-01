import { readdirSync, readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { ICONS } from "./icons/index.ts";
import { rasterSvg } from "./quality/raster.ts";
import { noText } from "./quality/rules.ts";
import { frameRecipe } from "./render/frames.ts";
import { renderSvg } from "./render/svg.ts";

const here = dirname(fileURLToPath(import.meta.url));

function wellFormed(svg: string): boolean {
  const stack: string[] = [];
  const re = /<(\/?)([a-zA-Z][\w:-]*)([^>]*?)(\/?)>/g;
  for (const m of svg.replace(/<style>[\s\S]*?<\/style>/g, "").matchAll(re)) {
    const close = m[1];
    const name = m[2] as string;
    const self = m[4];
    if (self) continue;
    if (close) {
      if (stack.pop() !== name) return false;
    } else stack.push(name);
  }
  return stack.length === 0;
}

describe("reçeteler", () => {
  it("en az 40 ikon var", () => {
    expect(ICONS.length).toBeGreaterThanOrEqual(40);
  });

  it.each(ICONS.map((r) => [r.id, r] as const))("%s geçerli SVG üretir", (_id, r) => {
    for (const anim of [false, true]) {
      const svg = renderSvg(r, { anim });
      expect(svg.startsWith('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 48 48"')).toBe(true);
      expect(wellFormed(svg)).toBe(true);
      expect(noText(svg)).toEqual([]);
    }
    const ras = rasterSvg(renderSvg(r, { size: 48 }), 48);
    let ink = 0;
    for (let i = 3; i < ras.px.length; i += 4) if ((ras.px[i] ?? 0) > 128) ink++;
    expect(ink).toBeGreaterThan(48 * 48 * 0.1);
    expect(renderSvg(r)).toBe(renderSvg(r));
  });

  it("animasyonun ilk karesi statik ikonun kendisidir", () => {
    for (const r of ICONS) {
      expect(renderSvg(frameRecipe(r, 0), { prefix: "f" })).toBe(renderSvg({ ...r, parts: r.parts.filter((p) => !p.hidden) }, { prefix: "f" }));
    }
  });

  it("animasyon stili azaltılmış hareket karşılığı taşır", () => {
    for (const r of ICONS) expect(renderSvg(r, { anim: true })).toContain("prefers-reduced-motion");
  });

  it("ikon reçetelerinde ham HEX renk yok (S02)", () => {
    const dir = join(here, "icons");
    for (const f of readdirSync(dir)) {
      const src = readFileSync(join(dir, f), "utf8");
      expect(src, f).not.toMatch(/#[0-9a-fA-F]{6}\b/);
    }
  });
});
