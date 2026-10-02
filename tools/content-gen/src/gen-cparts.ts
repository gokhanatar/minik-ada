/**
 * Karakter parçası içerik üreteci (docs/13 §3.13, §3.14): dikey dilimin 30 parçası. Her parça bir
 * reçete ailesi + parametre setidir; `covers` / `needs` / `occupies` maskeleri geometriden
 * türetilir (@minik/character deriveMasks). Çıktı: `packages/content/defs/cpart/<id>.json`.
 * Renkler palet dizinidir (ColorIx = satır * 16 + sütun; 0..63 boyanabilir).
 */
import { mkdirSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { deriveMasks, hairIx, RIG_VERSION, SLOT_INFO, toneIx, type FitDef, type Slot } from "@minik/character";

const here = dirname(fileURLToPath(import.meta.url));
const outDir = join(here, "..", "..", "..", "packages", "content", "defs", "cpart");

interface Spec {
  name: string;
  slot: Slot;
  tags: string[];
  fit: FitDef;
  colors: number[];
  hides?: Slot[];
  compress?: Slot[];
  rigid?: boolean;
}

const t = toneIx;
const shell = (cut: Record<string, number>): FitDef => ({ kind: "shell", cut });
const vol = (recipe: string, params: Record<string, number>): FitDef => ({ kind: "volume", recipe, params });
const anchor = (frames: string[], contact: string, params: Record<string, number>): FitDef => ({ kind: "anchor", frames, contact, params });

const SPECS: Spec[] = [
  // saç x6 (kısa, küt, uzun, at kuyruğu, topuz, kıvırcık)
  { name: "crop", slot: "hair", tags: ["short"], colors: [hairIx(2)], fit: vol("hair.short", { top: 6, side: 4, back: 4, edge: 3, front: 266, bangScallop: 3, bangCount: 3, sideY: 242, backY: 204 }) },
  { name: "bob", slot: "hair", tags: ["bob"], colors: [hairIx(0)], fit: vol("hair.bob", { top: 7, side: 8, back: 8, edge: 4, front: 255, bangScallop: 2, bangCount: 5, sideY: 206, backY: 198, coverEars: 1 }) },
  { name: "long", slot: "hair", tags: ["long"], colors: [hairIx(4)], fit: vol("hair.long", { top: 7, side: 8, back: 8, edge: 4, front: 262, sideY: 202, backY: 196, coverEars: 1, part: 3, flap: 40 }) },
  { name: "ponytail", slot: "hair", tags: ["tied"], colors: [hairIx(3)], fit: vol("hair.tied", { top: 5, side: 4, back: 4, edge: 3, front: 265, bangScallop: 2, bangCount: 4, sideY: 238, backY: 202, ponytail: 1 }) },
  { name: "bun", slot: "hair", tags: ["tied"], colors: [hairIx(6)], fit: vol("hair.tied", { top: 5, side: 4, back: 4, edge: 3, front: 267, sideY: 238, backY: 204, bun: 1 }) },
  { name: "curly", slot: "hair", tags: ["curly"], colors: [hairIx(1)], fit: vol("hair.curly", { top: 12, side: 10, back: 11, edge: 5, front: 264, bangScallop: 3, bangCount: 6, sideY: 216, backY: 200, coverEars: 1, curl: 4 }) },
  // üst x6
  { name: "tee", slot: "top", tags: ["tee"], colors: [t("coral", 2), t("pebble", 1)], fit: shell({ neck: 0, neckDepth: 4, sleeve: 20, sleeveEase: 2, hemY: 90, hemEase: 1, cuff: 1 }) },
  { name: "stripe", slot: "top", tags: ["tee", "long"], colors: [t("sky", 2), t("pebble", 1)], fit: shell({ neck: 0, neckDepth: 3, sleeve: 64, sleeveEase: 1, hemY: 92, hemEase: 1, stripes: 1 }) },
  { name: "shirt", slot: "top", tags: ["shirt"], colors: [t("mint", 2), t("mint", 1), t("clay", 3)], fit: shell({ neck: 4, neckDepth: 8, sleeve: 34, sleeveEase: 2, hemY: 90, hemEase: 1, hemShape: 1, placket: 1, pocket: 1 }) },
  { name: "sweater", slot: "top", tags: ["knit"], colors: [t("lavender", 2), t("lavender", 3)], fit: shell({ neck: 3, sleeve: 64, sleeveEase: 2, hemY: 94, hemEase: 2, ease: 1, cuff: 1 }) },
  { name: "tank", slot: "top", tags: ["tank"], colors: [t("honey", 2)], fit: shell({ neck: 5, neckDepth: 14, sleeve: 0, hemY: 92, hemEase: 1 }) },
  { name: "dress", slot: "top", tags: ["dress"], colors: [t("lilac", 2), t("lilac", 1)], hides: ["bottom"], fit: shell({ neck: 2, neckDepth: 3, sleeve: 8, sleeveEase: 2, skirt: 1, skirtLen: 19, skirtFlare: 10, cuff: 1 }) },
  // alt x5
  { name: "pants", slot: "bottom", tags: ["pants"], colors: [t("sky", 3), t("sky", 4), t("clay", 4)], fit: shell({ waistY: 108, legLen: 68, legEase: 2, belt: 1 }) },
  { name: "wide", slot: "bottom", tags: ["pants"], colors: [t("sprout", 3)], fit: shell({ waistY: 108, legLen: 66, legEase: 3, hemEase: 4 }) },
  { name: "shorts", slot: "bottom", tags: ["shorts"], colors: [t("apricot", 2), t("apricot", 1)], fit: shell({ waistY: 108, legLen: 24, legEase: 3, cuff: 1 }) },
  { name: "capri", slot: "bottom", tags: ["pants"], colors: [t("clay", 2), t("clay", 1)], fit: shell({ waistY: 108, legLen: 54, legEase: 2, cuff: 1 }) },
  { name: "skirt", slot: "bottom", tags: ["skirt"], colors: [t("coral", 3), t("coral", 1)], fit: shell({ waistY: 108, skirt: 1, skirtLen: 18, skirtFlare: 10, cuff: 1 }) },
  // ayakkabı x4
  { name: "sneaker", slot: "shoes", tags: ["sport"], colors: [t("coral", 2), t("pebble", 1), t("pebble", 1)], fit: shell({ shaftY: 17, soleT: 2, ease: 1, toeCap: 1, laces: 1 }) },
  { name: "boot", slot: "shoes", tags: ["boot"], colors: [t("clay", 3), t("clay", 4), t("honey", 2)], fit: shell({ shaftY: 36, soleT: 3, ease: 2, fold: 1 }) },
  { name: "sandal", slot: "shoes", tags: ["sandal"], colors: [t("honey", 3), t("clay", 3)], fit: shell({ shaftY: 16, soleT: 2, ease: 1, sandal: 1 }) },
  { name: "rainboot", slot: "shoes", tags: ["boot"], colors: [t("honey", 2), t("honey", 3)], fit: shell({ shaftY: 30, soleT: 2, ease: 2 }) },
  // şapka x4 (A bant, B kep, C bere, D geniş kenarlı)
  { name: "band", slot: "hat", tags: ["band"], colors: [t("coral", 2), t("coral", 3)], compress: ["hair"], rigid: true, fit: anchor(["headTop", "ear_l", "ear_r"], "seat", { cls: 0, depth: 20, bandTilt: -18, bandHalf: 4, bow: 1 }) },
  { name: "cap", slot: "hat", tags: ["cap"], colors: [t("sky", 2), t("pebble", 1)], compress: ["hair"], rigid: true, fit: anchor(["headTop", "forehead"], "seat", { cls: 1, depth: 32, tilt: 8, visor: 24 }) },
  { name: "beanie", slot: "hat", tags: ["beanie"], colors: [t("grass", 2), t("pebble", 1)], compress: ["hair"], rigid: true, fit: anchor(["headTop", "forehead"], "seat", { cls: 2, depth: 50, tilt: -4, cuff: 10, pom: 1 }) },
  { name: "straw", slot: "hat", tags: ["summer"], colors: [t("honey", 2), t("coral", 3)], compress: ["hair"], rigid: true, fit: anchor(["headTop", "forehead"], "seat", { cls: 3, depth: 40, tilt: 4, crownH: 34, brimW: 24, brimDroop: 3 }) },
  // gözlük x3
  { name: "round", slot: "glasses", tags: ["round"], colors: [t("pebble", 4)], rigid: true, fit: anchor(["noseBridge", "ear_l", "ear_r"], "three_point", { shape: 0, lensR: 10, rim: 12 }) },
  { name: "square", slot: "glasses", tags: ["square"], colors: [t("sky", 4)], rigid: true, fit: anchor(["noseBridge", "ear_l", "ear_r"], "three_point", { shape: 1, lensR: 9, rim: 16 }) },
  { name: "sun", slot: "glasses", tags: ["sun"], colors: [t("coral", 3), t("pebble", 4)], rigid: true, fit: anchor(["noseBridge", "ear_l", "ear_r"], "three_point", { shape: 2, lensR: 10, rim: 14 }) },
  // çanta x2
  { name: "cross", slot: "bag", tags: ["cross"], colors: [t("honey", 3), t("clay", 4), t("honey", 2)], fit: anchor(["shoulder_r", "waist"], "geodesic", { kind: 0, strapW: 6 }) },
  { name: "belt", slot: "bag", tags: ["belt"], colors: [t("mint", 3), t("mint", 4), t("pebble", 1)], fit: anchor(["waist"], "ring", { kind: 1, beltY: 100, strapW: 6 }) },
];

function main(): void {
  mkdirSync(outDir, { recursive: true });
  for (const f of readdirSync(outDir)) if (f.endsWith(".json")) rmSync(join(outDir, f));
  for (const sp of SPECS) {
    const id = `cpart.${sp.slot}.${sp.name}_01`;
    const base = {
      id,
      slot: sp.slot,
      layer: SLOT_INFO[sp.slot].layer,
      hidesSlots: sp.hides ?? [],
      fit: sp.fit,
      colorChannels: sp.colors.length as 1 | 2 | 3,
      defaultColors: sp.colors,
    };
    const m = deriveMasks(base);
    const def = {
      id,
      ver: 1,
      since: "1.0.0",
      pack: "core",
      tags: [sp.slot, ...sp.tags],
      nameKey: `${id}.name`,
      origin: "base",
      slot: sp.slot,
      layer: base.layer,
      covers: m.covers,
      needs: m.needs,
      ...(m.occupies ? { occupies: m.occupies } : {}),
      hidesSlots: base.hidesSlots,
      ...(sp.compress ? { compressSlots: sp.compress } : {}),
      fit: sp.fit,
      ...(sp.rigid ? { rigid: true } : {}),
      colorChannels: base.colorChannels,
      defaultColors: sp.colors,
      rigVersion: RIG_VERSION,
      for: ["player", "npc"],
    };
    writeFileSync(join(outDir, `${id}.json`), JSON.stringify(def, null, 2) + "\n");
  }
  console.log(`content-gen: ${SPECS.length} karakter parçası`);
}

main();
