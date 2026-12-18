import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { emblemId, editorPortOf, jarOf, PICT_CATEGORIES, PICTOGRAMS, pictOfEmblem, toneColorIx, toneOfColorIx, TONE_COUNT } from "./model";
import { PICT_SHAPES, pictShapes } from "./pict";

/** İP-10: the pure parts of the editor panel contract (without Svelte). */

const ui = JSON.parse(readFileSync(join(__dirname, "..", "..", "..", "..", "..", "locales", "tr", "ui", "editor.json"), "utf8")) as Record<string, string>;

describe("bütçe kavanozu", () => {
  it("%90'da sarı, %100'de dolu; boşken sakin", () => {
    expect(jarOf(0, 40)).toEqual({ fill: 0, state: "calm" });
    expect(jarOf(35, 40).state).toBe("calm");
    expect(jarOf(36, 40).state).toBe("warn");
    expect(jarOf(40, 40)).toEqual({ fill: 1, state: "full" });
    expect(jarOf(99, 40).fill).toBe(1);
    expect(jarOf(3, 0).fill).toBe(1);
  });
});

describe("palet", () => {
  it("renk indeksi ton * 4 + 1 (ana değer) ve geri çözülür", () => {
    for (let t = 0; t < TONE_COUNT; t++) expect(toneOfColorIx(toneColorIx(t))).toBe(t);
    expect(toneColorIx(2)).toBe(9);
  });
});

describe("amblem sözlüğü", () => {
  it("8 kategori x 3 piktogram, hepsi benzersiz ve çizilebilir", () => {
    expect(PICT_CATEGORIES).toHaveLength(8);
    expect(PICTOGRAMS).toHaveLength(24);
    expect(new Set(PICTOGRAMS).size).toBe(24);
    for (const name of PICTOGRAMS) expect(PICT_SHAPES[name]?.length).toBeGreaterThan(0);
    expect(pictShapes("bilinmeyen")).toHaveLength(1);
  });

  it("kimlik çekirdeğin beklediği emb. önekiyle başlar ve geri çözülür", () => {
    for (const name of PICTOGRAMS) {
      const id = emblemId(name);
      expect(id.startsWith("emb.")).toBe(true);
      expect(pictOfEmblem(id)).toBe(name);
    }
    expect(pictOfEmblem("emb.nature.bilinmeyen_01")).toBeNull();
  });

  it("her piktogram ve kategorinin Türkçe etiketi var", () => {
    for (const name of PICTOGRAMS) expect(ui[`ui.editor.pict.${name}`], name).toBeTruthy();
    for (const c of PICT_CATEGORIES) expect(ui[`ui.editor.emblem.category.${c.id}`], c.id).toBeTruthy();
  });
});

describe("port", () => {
  it("yalnızca tam port kabul edilir", () => {
    expect(editorPortOf({})).toBeNull();
    expect(editorPortOf({ port: { subscribe: () => () => {} } })).toBeNull();
    const full = { subscribe: () => () => {}, tapShelf: () => {} };
    expect(editorPortOf({ port: full })).toBe(full);
  });
});
