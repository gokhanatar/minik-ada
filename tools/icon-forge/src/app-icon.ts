// App icon and splash screen generator: the island emblem is built with the icon-forge geometry language (docs/35 §3.9 grid,
// motifs and palette) and rasterized with resvg to every platform size. The outputs overwrite the resource files under
// apps/game/android and apps/game/ios; the script is deterministic.
import { mkdirSync, writeFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { ada, clay, ev, part } from "./grammar/motifs.ts";
import { TONES, UI } from "./grammar/palette.ts";
import { capsule, disc } from "./grammar/shapes.ts";
import { pngSvg } from "./quality/raster.ts";
import type { Recipe } from "./recipe.ts";
import { renderSvg } from "./render/svg.ts";

const here = dirname(fileURLToPath(import.meta.url));
const game = resolve(process.argv[2] ?? join(here, "..", "..", "..", "apps", "game"));

/** Island emblem: an island, house, tree and sun on a lagoon disc. */
const [soil, grass] = ada("", 24, 30, 34);
const [wall, roof, door] = ev("", 19, 22.5, 0.7);
export const emblem: Recipe = {
  id: "icon.app.emblem",
  concept: "app_emblem",
  label: "Uygulama amblemi",
  family: 1,
  core: false,
  coOccurs: [],
  source: "yeni",
  maxFamilies: 5,
  parts: [
    part("sea", disc({ d: 44 }).at(24, 24), clay("lagoon", 1)),
    part("sun", disc({ d: 8 }).at(35, 10), clay("honey", 2), { gap: 1.5 }),
    soil,
    grass,
    part("trunk", capsule({ len: 9, angle: 90 }).at(34, 26.5), clay("clay", 3)),
    part("crown", disc({ d: 11 }).at(34, 20.5), clay("grass", 2), { gap: 1.5 }),
    wall,
    roof,
    door,
  ],
  anim: { kind: "act", durMs: 0, parts: [] },
};

/** Places the emblem in a `size`-pixel square with a `pad` fraction of margin at the edges, on the given background. */
function composeSvg(size: number, pad: number, bg: string | null, w = size, h = size): string {
  const inner = renderSvg(emblem, { size: 512, bare: true });
  const box = Math.min(w, h) * (1 - 2 * pad);
  const x = (w - box) / 2;
  const y = (h - box) / 2;
  const nested = inner.replace(/^<svg /, `<svg x="${x}" y="${y}" width="${box}" height="${box}" `);
  const rect = bg ? `<rect width="${w}" height="${h}" fill="${bg}"/>` : "";
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}" width="${w}" height="${h}">${rect}${nested}</svg>`;
}

function write(rel: string, data: Uint8Array | string): void {
  const p = join(game, rel);
  mkdirSync(dirname(p), { recursive: true });
  writeFileSync(p, data);
}

function png(size: number, pad: number, bg: string | null, w = size, h = size): Uint8Array {
  return pngSvg(composeSvg(size, pad, bg, w, h), w);
}

// Background: the icon square background is paper cream, the splash screen is cream (docs/35 §3.2 UI).
const ICON_BG = UI.cream;
const SPLASH_BG = UI.cream;
let n = 0;

// iOS: a single 1024 icon (Xcode 14+ single size), no transparency.
write("ios/App/App/Assets.xcassets/AppIcon.appiconset/AppIcon-512@2x.png", png(1024, 0.06, ICON_BG));
n++;
// iOS splash: a 2732 square with the emblem centered; LaunchScreen.storyboard crops it with aspectFill.
const splash = png(2732, 0.37, SPLASH_BG);
for (const f of ["splash-2732x2732.png", "splash-2732x2732-1.png", "splash-2732x2732-2.png"]) {
  write(`ios/App/App/Assets.xcassets/Splash.imageset/${f}`, splash);
  n++;
}

// Android: legacy (square + round) and the adaptive foreground (108 dp, safe zone 66 dp).
const DENSITY = { mdpi: 1, hdpi: 1.5, xhdpi: 2, xxhdpi: 3, xxxhdpi: 4 } as const;
const res = "android/app/src/main/res";
for (const [d, k] of Object.entries(DENSITY)) {
  const legacy = Math.round(48 * k);
  write(`${res}/mipmap-${d}/ic_launcher.png`, png(legacy, 0.04, ICON_BG));
  write(`${res}/mipmap-${d}/ic_launcher_round.png`, pngSvg(roundSvg(legacy), legacy));
  write(`${res}/mipmap-${d}/ic_launcher_foreground.png`, png(Math.round(108 * k), 0.2, null));
  n += 3;
}
const SPLASH_PX: Record<string, [number, number]> = {
  "drawable": [480, 320],
  "drawable-land-mdpi": [480, 320],
  "drawable-land-hdpi": [800, 480],
  "drawable-land-xhdpi": [1280, 720],
  "drawable-land-xxhdpi": [1600, 960],
  "drawable-land-xxxhdpi": [1920, 1280],
  "drawable-port-mdpi": [320, 480],
  "drawable-port-hdpi": [480, 800],
  "drawable-port-xhdpi": [720, 1280],
  "drawable-port-xxhdpi": [960, 1600],
  "drawable-port-xxxhdpi": [1280, 1920],
};
for (const [dir, [w, h]] of Object.entries(SPLASH_PX)) {
  write(`${res}/${dir}/splash.png`, png(Math.min(w, h), 0.3, SPLASH_BG, w, h));
  n++;
}
write(
  `${res}/values/ic_launcher_background.xml`,
  `<?xml version="1.0" encoding="utf-8"?>\n<!-- tools/icon-forge/src/app-icon.ts üretir -->\n<resources>\n    <color name="ic_launcher_background">${ICON_BG}</color>\n    <color name="splash_background">${SPLASH_BG}</color>\n</resources>\n`,
);
// Source SVG (for store graphics and review).
write("native-assets/app-emblem.svg", composeSvg(1024, 0.06, ICON_BG) + "\n");

function roundSvg(size: number): string {
  const inner = composeSvg(size, 0.08, null);
  return inner.replace(/(<svg [^>]*>)/, `$1<circle cx="${size / 2}" cy="${size / 2}" r="${size / 2}" fill="${ICON_BG}"/>`);
}

console.log(`app-icon: ${n} görsel -> ${game} (ana renk ${TONES.lagoon[0]})`);
