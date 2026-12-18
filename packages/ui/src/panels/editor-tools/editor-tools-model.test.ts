import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { GLYPH_IDS, GLYPHS, piePath } from "./glyphs";
import { fillOf, FREE_TOOLS, HANDLE_KINDS, handleGlyph, INSTANT_TOOLS, MASTER_TOOLS, STEPS, toolsOfTier, toolsPortOf, boardPortOf, YAW_STEPS } from "./model";

/** İP-11: the pure parts of the tool contract (without Svelte). */

const root = join(__dirname, "..", "..", "..", "..", "..", "locales", "tr");
const ui = JSON.parse(readFileSync(join(root, "ui", "editor-tools.json"), "utf8")) as Record<string, string>;
const notes = JSON.parse(readFileSync(join(root, "notes", "editor-tools.json"), "utf8")) as Record<string, { context: string; maxLen: number }>;

describe("kademe ve araç görünürlüğü", () => {
  it("Kolay hiçbir ileri araç göstermez; Serbest 13; Usta 16", () => {
    expect(toolsOfTier("easy")).toEqual([]);
    expect(toolsOfTier("free")).toHaveLength(13);
    expect(toolsOfTier("master")).toHaveLength(16);
    for (const id of MASTER_TOOLS) expect(toolsOfTier("free")).not.toContain(id);
    for (const id of FREE_TOOLS) expect(toolsOfTier("master")).toContain(id);
  });

  it("anında araçlar listede; adım listeleri kademeyle büyür", () => {
    for (const id of INSTANT_TOOLS) expect(FREE_TOOLS).toContain(id);
    expect(STEPS.free.length).toBeLessThan(STEPS.master.length);
    expect(YAW_STEPS.master).toContain(1);
    expect(YAW_STEPS.free).not.toContain(1);
  });
});

describe("piktogramlar ve etiketler", () => {
  it("her araç ve tutamaç türü bir piktograma sahip", () => {
    for (const id of [...FREE_TOOLS, ...MASTER_TOOLS]) expect(GLYPHS[id], id).toBeTruthy();
    for (const k of HANDLE_KINDS) expect(GLYPHS[k], k).toBeTruthy();
    for (let i = 0; i < 8; i++) expect(GLYPHS[`st-${i}`]).toBeTruthy();
    for (let i = 0; i < 4; i++) expect(GLYPHS[`sym-${i}`]).toBeTruthy();
    for (const t of ["easy", "free", "master"]) expect(GLYPHS[`tier-${t}`]).toBeTruthy();
    expect(GLYPH_IDS.length).toBeGreaterThan(50);
  });

  it("piktogramlarda emoji ve süs sembolü yok (yalnızca ASCII)", () => {
    for (const [id, svg] of Object.entries(GLYPHS)) expect(/^[\x20-\x7e]+$/.test(svg), id).toBe(true);
  });

  it("her araç için erişilebilir ad ve her anahtar için not var", () => {
    for (const id of [...FREE_TOOLS, ...MASTER_TOOLS]) expect(ui[`ui.tools.tool.${id}`], id).toBeTruthy();
    for (const t of ["easy", "free", "master"]) expect(ui[`ui.tools.tier.${t}`]).toBeTruthy();
    for (const k of HANDLE_KINDS) expect(ui[`ui.tools.handle.${k}`], k).toBeTruthy();
    for (const k of ["spin", "sway", "bounce", "blink", "toggle"]) expect(ui[`ui.tools.motion.${k}`]).toBeTruthy();
    for (const key of Object.keys(ui)) {
      expect(notes[key]?.context, key).toBeTruthy();
      expect(notes[key]!.maxLen).toBeGreaterThanOrEqual(ui[key]!.length);
    }
    for (let i = 0; i < 8; i++) expect(ui[`ui.board.stamp.${i}`]).toBeTruthy();
    for (let i = 0; i < 4; i++) expect(ui[`ui.board.sym.${i}`]).toBeTruthy();
  });

  it("açı pastası ve doluluk hesapları", () => {
    expect(piePath(90)).toContain("A9 9 0 0 1");
    expect(piePath(270)).toContain("A9 9 0 1 1");
    expect(fillOf(20, 8, 96)).toBeCloseTo(12 / 88);
    expect(fillOf(5, 5, 5)).toBe(1);
    expect(handleGlyph("nope")).toBe("length");
    expect(handleGlyph("round")).toBe("round");
  });
});

describe("port tanıma", () => {
  it("geçersiz değerler null döner", () => {
    expect(toolsPortOf(undefined)).toBeNull();
    expect(toolsPortOf({ subscribe() {} })).toBeNull();
    expect(boardPortOf({})).toBeNull();
    expect(boardPortOf({ port: { subscribe() {}, confirm() {} } })).not.toBeNull();
  });
});
