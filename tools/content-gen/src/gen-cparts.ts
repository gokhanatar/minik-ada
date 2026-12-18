/**
 * Character part content generator (docs/13 §3.13, §3.14): the 120 parts of 1.0 (18 of the 19 slots, all except skin,
 * are filled; skin is a 12-tone color channel). Each part is a recipe family + a parameter set;
 * the `covers` / `needs` / `occupies` masks are derived from geometry (@minik/character deriveMasks).
 * Output: `packages/content/defs/cpart/<id>.json`.
 * Colors are palette indices (ColorIx = row * 16 + column; 0..63 are paintable).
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
/** Face slots (eyebrows, eyes, face detail): relief stuck to the front of the head; a frame is mandatory in the schema. */
const decal = (frames: string[], params: Record<string, number>): FitDef => anchor(frames, "decal", params);
const HAT: Pick<Spec, "compress" | "rigid"> = { compress: ["hair"], rigid: true };
const FACE3 = ["noseBridge", "ear_l", "ear_r"];

const SPECS: Spec[] = [
  // hair x14: short (4), bob/medium (3), long (3), tied up (3), curly (1)
  { name: "crop", slot: "hair", tags: ["short"], colors: [hairIx(2)], fit: vol("hair.short", { top: 6, side: 4, back: 4, edge: 3, front: 266, bangScallop: 3, bangCount: 3, sideY: 242, backY: 204 }) },
  { name: "buzz", slot: "hair", tags: ["short"], colors: [hairIx(5)], fit: vol("hair.short", { top: 3, side: 2, back: 2, edge: 2, front: 272, sideY: 246, backY: 208 }) },
  { name: "sidepart", slot: "hair", tags: ["short"], colors: [hairIx(0)], fit: vol("hair.short", { top: 8, side: 4, back: 4, edge: 3, front: 268, sideY: 240, backY: 204, part: -4 }) },
  { name: "quiff", slot: "hair", tags: ["short"], colors: [hairIx(7)], fit: vol("hair.short", { top: 11, side: 3, back: 4, edge: 3, front: 270, bangScallop: 2, bangCount: 2, sideY: 244, backY: 206 }) },
  { name: "bob", slot: "hair", tags: ["bob"], colors: [hairIx(0)], fit: vol("hair.bob", { top: 7, side: 8, back: 8, edge: 4, front: 255, bangScallop: 2, bangCount: 5, sideY: 206, backY: 198, coverEars: 1 }) },
  { name: "mid", slot: "hair", tags: ["bob"], colors: [hairIx(3)], fit: vol("hair.bob", { top: 7, side: 7, back: 9, edge: 4, front: 266, sideY: 214, backY: 196, coverEars: 1, part: 3 }) },
  { name: "fringe", slot: "hair", tags: ["bob"], colors: [hairIx(6)], fit: vol("hair.bob", { top: 7, side: 6, back: 7, edge: 4, front: 253, bangScallop: 1, bangCount: 8, sideY: 222, backY: 200 }) },
  { name: "long", slot: "hair", tags: ["long"], colors: [hairIx(4)], fit: vol("hair.long", { top: 7, side: 8, back: 8, edge: 4, front: 262, sideY: 202, backY: 196, coverEars: 1, part: 3, flap: 40 }) },
  { name: "straight", slot: "hair", tags: ["long"], colors: [hairIx(1)], fit: vol("hair.long", { top: 6, side: 7, back: 8, edge: 4, front: 256, bangScallop: 2, bangCount: 6, sideY: 202, backY: 196, coverEars: 1, flap: 44 }) },
  { name: "wavy", slot: "hair", tags: ["long"], colors: [hairIx(2)], fit: vol("hair.long", { top: 8, side: 9, back: 9, edge: 4, front: 264, sideY: 202, backY: 196, coverEars: 1, part: -3, curl: 2, flap: 36 }) },
  { name: "ponytail", slot: "hair", tags: ["tied"], colors: [hairIx(3)], fit: vol("hair.tied", { top: 5, side: 4, back: 4, edge: 3, front: 265, bangScallop: 2, bangCount: 4, sideY: 238, backY: 202, ponytail: 1 }) },
  { name: "bun", slot: "hair", tags: ["tied"], colors: [hairIx(6)], fit: vol("hair.tied", { top: 5, side: 4, back: 4, edge: 3, front: 267, sideY: 238, backY: 204, bun: 1 }) },
  { name: "braid", slot: "hair", tags: ["tied"], colors: [hairIx(4)], fit: vol("hair.tied", { top: 5, side: 4, back: 4, edge: 3, front: 266, sideY: 238, backY: 202, part: 4, ponytail: 1, braid: 1 }) },
  { name: "curly", slot: "hair", tags: ["curly"], colors: [hairIx(1)], fit: vol("hair.curly", { top: 12, side: 10, back: 11, edge: 5, front: 264, bangScallop: 3, bangCount: 6, sideY: 216, backY: 200, coverEars: 1, curl: 4 }) },
  // beard/mustache x5 (color follows the hair by default)
  { name: "stubble", slot: "beard", tags: ["beard"], colors: [hairIx(2)], fit: vol("beard.full", { t: 7, topY: 214, wrap: -4 }) },
  { name: "short", slot: "beard", tags: ["beard"], colors: [hairIx(2)], fit: vol("beard.full", { t: 24, topY: 216, wrap: -6 }) },
  { name: "long", slot: "beard", tags: ["beard"], colors: [hairIx(2)], fit: vol("beard.full", { t: 34, topY: 216, wrap: -2, chin: 5 }) },
  { name: "mustache", slot: "beard", tags: ["mustache"], colors: [hairIx(2)], fit: vol("beard.mustache", { mustache: 1, t: 22, half: 12 }) },
  { name: "handlebar", slot: "beard", tags: ["mustache"], colors: [hairIx(2)], fit: vol("beard.mustache", { mustache: 1, t: 20, half: 16, curl: 3 }) },
  // eyebrows x5 (color follows the hair by default)
  { name: "thin", slot: "brow", tags: ["brow"], colors: [hairIx(2)], fit: decal(["forehead"], { len: 14, t: 7, arch: 2 }) },
  { name: "thick", slot: "brow", tags: ["brow"], colors: [hairIx(2)], fit: decal(["forehead"], { len: 15, t: 18, arch: 1 }) },
  { name: "arched", slot: "brow", tags: ["brow"], colors: [hairIx(2)], fit: decal(["forehead"], { len: 15, t: 10, arch: 4, lift: 1 }) },
  { name: "straight", slot: "brow", tags: ["brow"], colors: [hairIx(2)], fit: decal(["forehead"], { len: 14, t: 11, arch: 0 }) },
  { name: "short", slot: "brow", tags: ["brow"], colors: [hairIx(2)], fit: decal(["forehead"], { len: 9, t: 13, arch: 1, tilt: -2, lift: 1 }) },
  // eyes x7
  { name: "dot", slot: "eyes", tags: ["eyes"], colors: [hairIx(0)], fit: decal(["noseBridge"], { rx: 49, ry: 63 }) },
  { name: "oval", slot: "eyes", tags: ["eyes"], colors: [hairIx(0)], fit: decal(["noseBridge"], { rx: 42, ry: 72 }) },
  { name: "almond", slot: "eyes", tags: ["eyes"], colors: [hairIx(0)], fit: decal(["noseBridge"], { rx: 62, ry: 46, tilt: 10 }) },
  { name: "lash", slot: "eyes", tags: ["eyes"], colors: [hairIx(0)], fit: decal(["noseBridge"], { rx: 50, ry: 62, lash: 1 }) },
  { name: "sleepy", slot: "eyes", tags: ["eyes"], colors: [hairIx(0)], fit: decal(["noseBridge"], { rx: 55, ry: 50, lid: 1 }) },
  { name: "big", slot: "eyes", tags: ["eyes"], colors: [hairIx(0)], fit: decal(["noseBridge"], { rx: 62, ry: 78 }) },
  { name: "crescent", slot: "eyes", tags: ["eyes"], colors: [hairIx(0)], fit: decal(["noseBridge"], { rx: 55, ry: 50, arc: 1 }) },
  // face detail x5
  { name: "freckles", slot: "face", tags: ["face"], colors: [t("clay", 3)], fit: decal(["noseBridge"], { kind: 0 }) },
  { name: "blush", slot: "face", tags: ["face"], colors: [t("coral", 2)], fit: decal(["noseBridge"], { kind: 1 }) },
  { name: "mole", slot: "face", tags: ["face"], colors: [t("clay", 4)], fit: decal(["noseBridge"], { kind: 2 }) },
  { name: "bandage", slot: "face", tags: ["face"], colors: [t("apricot", 1), t("apricot", 2)], fit: decal(["noseBridge"], { kind: 3 }) },
  { name: "paint", slot: "face", tags: ["face"], colors: [t("sky", 2), t("coral", 2)], fit: decal(["noseBridge"], { kind: 4 }) },
  // top x16: t-shirt (5), shirt (3), sweater (3), tank top (2), dress (3)
  { name: "tee", slot: "top", tags: ["tee"], colors: [t("coral", 2), t("pebble", 1)], fit: shell({ neck: 0, neckDepth: 4, sleeve: 20, sleeveEase: 2, hemY: 90, hemEase: 1, cuff: 1 }) },
  { name: "stripe", slot: "top", tags: ["tee", "long"], colors: [t("sky", 2), t("pebble", 1)], fit: shell({ neck: 0, neckDepth: 3, sleeve: 64, sleeveEase: 1, hemY: 92, hemEase: 1, stripes: 1 }) },
  { name: "vtee", slot: "top", tags: ["tee"], colors: [t("grass", 2)], fit: shell({ neck: 1, neckDepth: 12, sleeve: 18, sleeveEase: 2, hemY: 90, hemEase: 1 }) },
  { name: "longtee", slot: "top", tags: ["tee", "long"], colors: [t("lagoon", 2), t("lagoon", 3)], fit: shell({ neck: 0, neckDepth: 4, sleeve: 62, sleeveEase: 1, hemY: 92, hemEase: 1, cuff: 1 }) },
  { name: "ringer", slot: "top", tags: ["tee"], colors: [t("pebble", 1), t("coral", 3)], fit: shell({ neck: 0, neckDepth: 3, sleeve: 22, sleeveEase: 2, hemY: 90, hemEase: 1, cuff: 1 }) },
  { name: "shirt", slot: "top", tags: ["shirt"], colors: [t("mint", 2), t("mint", 1), t("clay", 3)], fit: shell({ neck: 4, neckDepth: 8, sleeve: 34, sleeveEase: 2, hemY: 90, hemEase: 1, hemShape: 1, placket: 1, pocket: 1 }) },
  { name: "polo", slot: "top", tags: ["shirt"], colors: [t("honey", 2), t("honey", 1), t("pebble", 1)], fit: shell({ neck: 4, neckDepth: 5, sleeve: 20, sleeveEase: 2, hemY: 90, hemEase: 1, placket: 1 }) },
  { name: "flannel", slot: "top", tags: ["shirt", "long"], colors: [t("coral", 3), t("clay", 4), t("pebble", 1)], fit: shell({ neck: 4, neckDepth: 8, sleeve: 62, sleeveEase: 2, hemY: 90, hemEase: 1, hemShape: 1, placket: 1, stripes: 1 }) },
  { name: "sweater", slot: "top", tags: ["knit"], colors: [t("lavender", 2), t("lavender", 3)], fit: shell({ neck: 3, sleeve: 64, sleeveEase: 2, hemY: 94, hemEase: 2, ease: 1, cuff: 1 }) },
  { name: "crewknit", slot: "top", tags: ["knit"], colors: [t("sprout", 2), t("sprout", 3)], fit: shell({ neck: 0, neckDepth: 2, sleeve: 64, sleeveEase: 2, hemY: 94, hemEase: 2, ease: 1, cuff: 1, stripes: 1 }) },
  { name: "boatknit", slot: "top", tags: ["knit"], colors: [t("apricot", 2), t("apricot", 3)], fit: shell({ neck: 2, neckDepth: 2, sleeve: 50, sleeveEase: 2, hemY: 94, hemEase: 2, ease: 1, cuff: 1 }) },
  { name: "tank", slot: "top", tags: ["tank"], colors: [t("honey", 2)], fit: shell({ neck: 5, neckDepth: 14, sleeve: 0, hemY: 92, hemEase: 1 }) },
  { name: "sporttank", slot: "top", tags: ["tank"], colors: [t("sky", 3), t("pebble", 1)], fit: shell({ neck: 5, neckDepth: 10, sleeve: 0, hemY: 92, hemEase: 1, stripes: 1 }) },
  { name: "dress", slot: "top", tags: ["dress"], colors: [t("lilac", 2), t("lilac", 1)], hides: ["bottom"], fit: shell({ neck: 2, neckDepth: 3, sleeve: 8, sleeveEase: 2, skirt: 1, skirtLen: 19, skirtFlare: 10, cuff: 1 }) },
  { name: "sundress", slot: "top", tags: ["dress"], colors: [t("honey", 2), t("coral", 2)], hides: ["bottom"], fit: shell({ neck: 5, neckDepth: 8, sleeve: 0, skirt: 1, skirtLen: 17, skirtFlare: 12, cuff: 1 }) },
  { name: "pinafore", slot: "top", tags: ["dress"], colors: [t("sky", 3), t("pebble", 1)], hides: ["bottom"], fit: shell({ neck: 0, neckDepth: 4, sleeve: 22, sleeveEase: 2, skirt: 1, skirtLen: 20, skirtFlare: 10, pocket: 1 }) },
  // jacket x8: jacket/cardigan (4), hoodie (2), apron (2)
  { name: "cardigan", slot: "jacket", tags: ["jacket"], colors: [t("lavender", 3), t("lavender", 4)], fit: shell({ sleeve: 62, hemY: 90, ease: 0, open: 1, pocket: 1 }) },
  { name: "blazer", slot: "jacket", tags: ["jacket"], colors: [t("lagoon", 3), t("lagoon", 4)], fit: shell({ sleeve: 64, hemY: 86, ease: 0, open: 1 }) },
  { name: "denim", slot: "jacket", tags: ["jacket"], colors: [t("sky", 3), t("sky", 4)], fit: shell({ sleeve: 60, hemY: 92, ease: 0, open: 1, pocket: 1 }) },
  { name: "vest", slot: "jacket", tags: ["jacket"], colors: [t("clay", 3), t("clay", 4)], fit: shell({ sleeve: 0, hemY: 90, ease: 0, open: 1 }) },
  { name: "hoodie", slot: "jacket", tags: ["hood"], colors: [t("grass", 2), t("grass", 3)], fit: shell({ sleeve: 64, hemY: 88, ease: 0, open: 0, hood: 1, pocket: 1 }) },
  { name: "ziphood", slot: "jacket", tags: ["hood"], colors: [t("coral", 3), t("coral", 4)], fit: shell({ sleeve: 64, hemY: 90, ease: 0, open: 1, hood: 1 }) },
  { name: "apron", slot: "jacket", tags: ["apron"], colors: [t("pebble", 1), t("coral", 3)], fit: shell({ hemY: 86, ease: 0, apron: 1, pocket: 1 }) },
  { name: "smock", slot: "jacket", tags: ["apron"], colors: [t("honey", 1), t("clay", 3)], fit: shell({ hemY: 90, ease: 0, apron: 1 }) },
  // bottom x12: trousers (5), shorts (3), skirt (4)
  { name: "pants", slot: "bottom", tags: ["pants"], colors: [t("sky", 3), t("sky", 4), t("clay", 4)], fit: shell({ waistY: 108, legLen: 68, legEase: 2, belt: 1 }) },
  { name: "wide", slot: "bottom", tags: ["pants"], colors: [t("sprout", 3)], fit: shell({ waistY: 108, legLen: 66, legEase: 3, hemEase: 3 }) },
  { name: "capri", slot: "bottom", tags: ["pants"], colors: [t("clay", 2), t("clay", 1)], fit: shell({ waistY: 108, legLen: 54, legEase: 2, cuff: 1 }) },
  { name: "slim", slot: "bottom", tags: ["pants"], colors: [t("pebble", 4)], fit: shell({ waistY: 108, legLen: 68, legEase: 1 }) },
  { name: "cargo", slot: "bottom", tags: ["pants"], colors: [t("grass", 3), t("grass", 4), t("clay", 4)], fit: shell({ waistY: 108, legLen: 66, legEase: 3, belt: 1, cuff: 1 }) },
  { name: "shorts", slot: "bottom", tags: ["shorts"], colors: [t("apricot", 2), t("apricot", 1)], fit: shell({ waistY: 108, legLen: 24, legEase: 3, cuff: 1 }) },
  { name: "bermuda", slot: "bottom", tags: ["shorts"], colors: [t("lagoon", 3)], fit: shell({ waistY: 108, legLen: 36, legEase: 3 }) },
  { name: "sport", slot: "bottom", tags: ["shorts"], colors: [t("coral", 3), t("pebble", 1)], fit: shell({ waistY: 108, legLen: 20, legEase: 3, cuff: 1 }) },
  { name: "skirt", slot: "bottom", tags: ["skirt"], colors: [t("coral", 3), t("coral", 1)], fit: shell({ waistY: 108, skirt: 1, skirtLen: 18, skirtFlare: 10, cuff: 1 }) },
  { name: "mini", slot: "bottom", tags: ["skirt"], colors: [t("lilac", 3)], fit: shell({ waistY: 108, skirt: 1, skirtLen: 13, skirtFlare: 8 }) },
  { name: "long", slot: "bottom", tags: ["skirt"], colors: [t("mint", 3), t("mint", 2)], fit: shell({ waistY: 108, skirt: 1, skirtLen: 21, skirtFlare: 12, cuff: 1 }) },
  { name: "pleat", slot: "bottom", tags: ["skirt"], colors: [t("lagoon", 3), t("lagoon", 2)], fit: shell({ waistY: 108, skirt: 1, skirtLen: 17, skirtFlare: 16, cuff: 1 }) },
  // shoes x8: sneakers (3), boots (3), sandals/slippers (2)
  { name: "sneaker", slot: "shoes", tags: ["sport"], colors: [t("coral", 2), t("pebble", 1), t("pebble", 1)], fit: shell({ shaftY: 17, soleT: 2, ease: 1, toeCap: 1, laces: 1 }) },
  { name: "hightop", slot: "shoes", tags: ["sport"], colors: [t("sky", 2), t("pebble", 1), t("pebble", 1)], fit: shell({ shaftY: 24, soleT: 2, ease: 1, toeCap: 1, laces: 1 }) },
  { name: "runner", slot: "shoes", tags: ["sport"], colors: [t("grass", 2), t("pebble", 1)], fit: shell({ shaftY: 15, soleT: 3, ease: 1 }) },
  { name: "boot", slot: "shoes", tags: ["boot"], colors: [t("clay", 3), t("clay", 4), t("honey", 2)], fit: shell({ shaftY: 36, soleT: 3, ease: 2, fold: 1 }) },
  { name: "rainboot", slot: "shoes", tags: ["boot"], colors: [t("honey", 2), t("honey", 3)], fit: shell({ shaftY: 30, soleT: 2, ease: 2 }) },
  { name: "tallboot", slot: "shoes", tags: ["boot"], colors: [t("pebble", 4), t("pebble", 3)], fit: shell({ shaftY: 42, soleT: 3, ease: 2 }) },
  { name: "sandal", slot: "shoes", tags: ["sandal"], colors: [t("honey", 3), t("clay", 3)], fit: shell({ shaftY: 16, soleT: 2, ease: 1, sandal: 1 }) },
  { name: "slipper", slot: "shoes", tags: ["sandal"], colors: [t("lilac", 2), t("lilac", 3)], fit: shell({ shaftY: 14, soleT: 1, ease: 1, sandal: 1 }) },
  // hat x10: A headband (2), B cap/hard hat (3), C beanie (2), D wide-brimmed (3)
  { name: "band", slot: "hat", tags: ["band"], colors: [t("coral", 2), t("coral", 3)], ...HAT, fit: anchor(["headTop", "ear_l", "ear_r"], "seat", { cls: 0, depth: 20, bandTilt: -18, bandHalf: 4, bow: 1 }) },
  { name: "hairband", slot: "hat", tags: ["band"], colors: [t("sky", 2), t("sky", 3)], ...HAT, fit: anchor(["headTop", "ear_l", "ear_r"], "seat", { cls: 0, depth: 20, bandTilt: -10, bandHalf: 3, bow: 0 }) },
  { name: "cap", slot: "hat", tags: ["cap"], colors: [t("sky", 2), t("pebble", 1)], ...HAT, fit: anchor(["headTop", "forehead"], "seat", { cls: 1, depth: 32, tilt: 8, visor: 24 }) },
  { name: "sportcap", slot: "hat", tags: ["cap"], colors: [t("coral", 3), t("pebble", 1)], ...HAT, fit: anchor(["headTop", "forehead"], "seat", { cls: 1, depth: 30, tilt: 10, visor: 28 }) },
  { name: "hardhat", slot: "hat", tags: ["cap"], colors: [t("honey", 2), t("honey", 3)], ...HAT, fit: anchor(["headTop", "forehead"], "seat", { cls: 1, depth: 38, tilt: 4, visor: 10 }) },
  { name: "beanie", slot: "hat", tags: ["beanie"], colors: [t("grass", 2), t("pebble", 1)], ...HAT, fit: anchor(["headTop", "forehead"], "seat", { cls: 2, depth: 50, tilt: -4, cuff: 10, pom: 1 }) },
  { name: "slouch", slot: "hat", tags: ["beanie"], colors: [t("lavender", 3), t("lavender", 2)], ...HAT, fit: anchor(["headTop", "forehead"], "seat", { cls: 2, depth: 44, tilt: -2, cuff: 0, pom: 0 }) },
  { name: "straw", slot: "hat", tags: ["summer"], colors: [t("honey", 2), t("coral", 3)], ...HAT, fit: anchor(["headTop", "forehead"], "seat", { cls: 3, depth: 40, tilt: 4, crownH: 34, brimW: 24, brimDroop: 3 }) },
  { name: "sunhat", slot: "hat", tags: ["summer"], colors: [t("pebble", 1), t("sky", 3)], ...HAT, fit: anchor(["headTop", "forehead"], "seat", { cls: 3, depth: 40, tilt: 2, crownH: 30, brimW: 30, brimDroop: 4 }) },
  { name: "bucket", slot: "hat", tags: ["summer"], colors: [t("sprout", 3), t("sprout", 4)], ...HAT, fit: anchor(["headTop", "forehead"], "seat", { cls: 3, depth: 42, tilt: 0, crownH: 26, brimW: 14, brimDroop: 6 }) },
  // glasses x6
  { name: "round", slot: "glasses", tags: ["round"], colors: [t("pebble", 4)], rigid: true, fit: anchor(FACE3, "three_point", { shape: 0, lensR: 10, rim: 12 }) },
  { name: "square", slot: "glasses", tags: ["square"], colors: [t("sky", 4)], rigid: true, fit: anchor(FACE3, "three_point", { shape: 1, lensR: 9, rim: 16 }) },
  { name: "sun", slot: "glasses", tags: ["sun"], colors: [t("coral", 3), t("pebble", 4)], rigid: true, fit: anchor(FACE3, "three_point", { shape: 2, lensR: 10, rim: 14 }) },
  { name: "lab", slot: "glasses", tags: ["square"], colors: [t("lagoon", 2)], rigid: true, fit: anchor(FACE3, "three_point", { shape: 1, lensR: 12, rim: 22 }) },
  { name: "monocle", slot: "glasses", tags: ["round"], colors: [t("honey", 3)], rigid: true, fit: anchor(["noseBridge", "ear_r"], "three_point", { shape: 4, lensR: 10, rim: 12 }) },
  { name: "heart", slot: "glasses", tags: ["fun"], colors: [t("coral", 2)], rigid: true, fit: anchor(FACE3, "three_point", { shape: 3, lensR: 10, rim: 14 }) },
  // earrings x4
  { name: "hoop", slot: "earring", tags: ["earring"], colors: [t("honey", 2)], rigid: true, fit: anchor(["ear_l", "ear_r"], "lobe", { kind: 0, size: 10 }) },
  { name: "stud", slot: "earring", tags: ["earring"], colors: [t("lagoon", 2)], rigid: true, fit: anchor(["ear_l", "ear_r"], "lobe", { kind: 1, size: 10 }) },
  { name: "drop", slot: "earring", tags: ["earring"], colors: [t("lilac", 2), t("honey", 2)], rigid: true, fit: anchor(["ear_l", "ear_r"], "lobe", { kind: 2, size: 10 }) },
  { name: "star", slot: "earring", tags: ["earring"], colors: [t("honey", 1)], rigid: true, fit: anchor(["ear_l", "ear_r"], "lobe", { kind: 3, size: 10 }) },
  // necklace x4: chain + pendant (2), scarf (2)
  { name: "chain", slot: "necklace", tags: ["chain"], colors: [t("coral", 2), t("honey", 2)], fit: anchor(["neck"], "drape", { drop: 20, thick: 8, pendant: 1 }) },
  { name: "locket", slot: "necklace", tags: ["chain"], colors: [t("honey", 2), t("pebble", 3)], fit: anchor(["neck"], "drape", { drop: 30, thick: 7, pendant: 2 }) },
  { name: "scarf", slot: "necklace", tags: ["scarf"], colors: [t("sky", 2), t("sky", 3)], fit: anchor(["neck"], "drape", { drop: 10, thick: 26, tails: 1 }) },
  { name: "bandana", slot: "necklace", tags: ["scarf"], colors: [t("coral", 3), t("coral", 2)], fit: anchor(["neck"], "drape", { drop: 14, thick: 18, tails: 1 }) },
  // bracelet/watch x4
  { name: "watch", slot: "wrist", tags: ["watch"], colors: [t("pebble", 1), t("clay", 3)], rigid: true, fit: anchor(["wrist_l"], "ring", { side: 0, face: 1 }) },
  { name: "sportwatch", slot: "wrist", tags: ["watch"], colors: [t("lagoon", 2), t("pebble", 4)], rigid: true, fit: anchor(["wrist_r"], "ring", { side: 1, face: 1, band: 13 }) },
  { name: "bangle", slot: "wrist", tags: ["bracelet"], colors: [t("honey", 2), t("honey", 3)], rigid: true, fit: anchor(["wrist_l"], "ring", { side: 0, face: 0, band: 14 }) },
  { name: "beads", slot: "wrist", tags: ["bracelet"], colors: [t("coral", 2), t("sky", 2)], rigid: true, fit: anchor(["wrist_l", "wrist_r"], "ring", { side: 2, face: 0, band: 8, beads: 1 }) },
  // bag x3
  { name: "cross", slot: "bag", tags: ["cross"], colors: [t("honey", 3), t("clay", 4), t("honey", 2)], fit: anchor(["shoulder_r", "waist"], "geodesic", { kind: 0, strapW: 6 }) },
  { name: "belt", slot: "bag", tags: ["belt"], colors: [t("mint", 3), t("mint", 4), t("pebble", 1)], fit: anchor(["waist"], "ring", { kind: 1, beltY: 100, strapW: 6 }) },
  { name: "satchel", slot: "bag", tags: ["cross"], colors: [t("lagoon", 3), t("lagoon", 4), t("honey", 2)], fit: anchor(["shoulder_r", "waist"], "geodesic", { kind: 0, strapW: 7, pw: 20, ph: 16, pd: 6 }) },
  // mask x3
  { name: "snout", slot: "mask", tags: ["mask"], colors: [t("apricot", 1), t("clay", 4), t("pebble", 4)], rigid: true, fit: anchor(FACE3, "face", { shape: 0 }) },
  { name: "eye", slot: "mask", tags: ["mask"], colors: [t("lagoon", 4)], rigid: true, fit: anchor(FACE3, "face", { shape: 1 }) },
  { name: "beak", slot: "mask", tags: ["mask"], colors: [t("honey", 2), t("pebble", 4)], rigid: true, fit: anchor(FACE3, "face", { shape: 2 }) },
  // back x3
  { name: "backpack", slot: "back", tags: ["backpack"], colors: [t("coral", 3), t("clay", 4), t("honey", 2)], rigid: true, fit: anchor(["back", "shoulder_l", "shoulder_r"], "patch", { kind: 0, w: 26, d: 10 }) },
  { name: "cape", slot: "back", tags: ["cape"], colors: [t("lilac", 3), t("honey", 2)], fit: anchor(["back", "shoulder_l", "shoulder_r"], "drape", { kind: 1, len: 84 }) },
  { name: "wings", slot: "back", tags: ["wings"], colors: [t("pebble", 1), t("sky", 1)], rigid: true, fit: anchor(["back"], "patch", { kind: 2 }) },
  // effect x3
  { name: "sparkle", slot: "effect", tags: ["effect"], colors: [t("honey", 1)], fit: anchor(["headTop"], "aura", { kind: 0 }) },
  { name: "dust", slot: "effect", tags: ["effect"], colors: [t("clay", 1), t("pebble", 2)], fit: anchor(["foot_l", "foot_r"], "aura", { kind: 1 }) },
  { name: "halo", slot: "effect", tags: ["effect"], colors: [t("honey", 1)], fit: anchor(["headTop"], "aura", { kind: 2 }) },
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
