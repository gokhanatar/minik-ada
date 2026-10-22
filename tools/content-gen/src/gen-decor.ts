/**
 * Dekor içerik üreteci (docs/48 §3.4): her geometri reçetesini kurar, uzay tanımını
 * (footprint, çarpışma, görsel sınır, yükseklik, soketler, Detay Puanı) geometriden türetir ve
 * elle verilen oyun alanlarıyla birleştirip `packages/content/defs/deco/<id>.json` yazar.
 * Elle yazılmış bir tanım varsa oyun alanları korunur; yalnızca türetilen `spatial` yenilenir.
 * Ayrıca her dekorun tarifini (`rcp.*`) üretir.
 */
import { existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { buildRecipe, dominantTones, type Recipe } from "@minik/geo";
import { WAVE_DECOR, type DecorSpec } from "./decor/index";
import { cellsOf, derivedSpatial, pointsFromMarks, SIZE_BY_CELLS } from "./spatial";

const here = dirname(fileURLToPath(import.meta.url));
const root = join(here, "..", "..", "..");
const assetsDir = join(root, "assets", "src");
const decoDir = join(root, "packages", "content", "defs", "deco");
const rcpDir = join(root, "packages", "content", "defs", "rcp");

type Overlap = "solid" | "linear" | "deco" | "small" | "plant" | "flat" | "hanging";
interface Game {
  /** Etkinlik dekoru (docs/28): tanım ve tarif `origin: "event"`, paket etkinliğin paketi. */
  event?: string;
  /** Kaynak noktası (docs/23 §3.3); etkinlik jeton noktası da budur (docs/28 §3.5). */
  gather?: { res: string; yield: number; max: number; regen: number };
  category: string;
  overlap: Overlap;
  material: "wood" | "stone" | "metal" | "fabric" | "glass" | "clay" | "plant" | "paper";
  step: 90 | 45 | 15;
  cp: number;
  inputs: Array<[string, number]>;
  coin: number;
  colors: number[];
  theme?: string[];
  linear?: "fence" | "wall" | "path" | "hedge";
  family?: string;
  placement?: "ground" | "surface" | "water" | "ceiling";
  layer?: 0 | 1 | 2 | 3;
  scale?: "LIMITED" | "FIXED";
  /** İP-16 dalgası: CP ve boyut sınıfı docs/24 §3.1 ayak izi kuralından türetilir. */
  sizeRule?: boolean;
  /** Dizi kipi aralığı (U); doğrusal olmayan dizilebilir dekor (docs/16 §3.5). */
  line?: number;
  /** Etkileşim noktaları (docs/12 §3.5); oturma kökü noktaya iner. */
  points?: Array<{ id: string; kind: "sit"; pos: [number, number, number]; yaw: number; animKey: string; for: Array<"player" | "npc"> }>;
}

// Oyun alanları (docs/16 kategorileri, docs/22 tarif bandı). Sayılar ekonomi simülatörüyle kesinleşir.
const GAME: Record<string, Game> = {
  "deco.fence.picket_01": { category: "fence", overlap: "linear", material: "wood", step: 90, cp: 2, inputs: [["res.raw.wood_01", 2]], coin: 4, colors: [1], linear: "fence" },
  "deco.light.lantern_01": { category: "light", overlap: "small", material: "metal", step: 15, cp: 4, inputs: [["res.raw.metal_01", 1], ["res.raw.wood_01", 1]], coin: 10, colors: [1], line: 32 },
  "deco.light.street_lamp_01": { category: "light", overlap: "deco", material: "metal", step: 15, cp: 5, inputs: [["res.raw.metal_01", 2], ["res.raw.stone_01", 1]], coin: 15, colors: [1], line: 64 },
  "deco.nature.mushroom_01": { category: "nature", overlap: "plant", material: "plant", step: 15, cp: 2, inputs: [["res.raw.fiber_01", 1]], coin: 2, colors: [1], theme: ["forest"], line: 16 },
  "deco.nature.rock_01": { category: "nature", overlap: "solid", material: "stone", step: 15, cp: 2, inputs: [["res.raw.stone_01", 2]], coin: 2, colors: [1] },
  "deco.nature.stump_01": { category: "nature", overlap: "deco", material: "wood", step: 15, cp: 2, inputs: [["res.raw.wood_01", 2]], coin: 2, colors: [1], theme: ["forest"] },
  "deco.plant.bush_01": { category: "plant", overlap: "plant", material: "plant", step: 15, cp: 2, inputs: [["res.raw.fiber_01", 2]], coin: 3, colors: [1], line: 16 },
  "deco.plant.flower_01": { category: "plant", overlap: "plant", material: "plant", step: 15, cp: 2, inputs: [["res.raw.fiber_01", 1]], coin: 2, colors: [1], line: 16 },
  "deco.plant.pine_tree_01": { category: "plant", overlap: "plant", material: "plant", step: 15, cp: 3, inputs: [["res.raw.wood_01", 1], ["res.raw.fiber_01", 1]], coin: 5, colors: [1], theme: ["forest"] },
  "deco.plant.pot_01": { category: "plant", overlap: "small", material: "clay", step: 15, cp: 3, inputs: [["res.raw.clay_01", 2], ["res.raw.fiber_01", 1]], coin: 5, colors: [1], line: 16 },
  "deco.plant.round_tree_01": { category: "plant", overlap: "plant", material: "plant", step: 15, cp: 3, inputs: [["res.raw.wood_01", 1], ["res.raw.fiber_01", 1]], coin: 5, colors: [1] },
  "deco.play.mailbox_01": { category: "play", overlap: "deco", material: "metal", step: 15, cp: 3, inputs: [["res.raw.metal_01", 1], ["res.raw.wood_01", 1]], coin: 8, colors: [1] },
  "deco.prop.barrel_01": { category: "prop", overlap: "deco", material: "wood", step: 15, cp: 2, inputs: [["res.raw.wood_01", 3]], coin: 4, colors: [1] },
  "deco.prop.crate_01": { category: "prop", overlap: "deco", material: "wood", step: 15, cp: 2, inputs: [["res.raw.wood_01", 2]], coin: 3, colors: [1] },
  "deco.prop.umbrella_01": { category: "prop", overlap: "deco", material: "fabric", step: 15, cp: 4, inputs: [["res.raw.fiber_01", 3], ["res.raw.wood_01", 1]], coin: 8, colors: [1], theme: ["beach"] },
  "deco.seat.bench_01": { category: "seat", overlap: "deco", material: "wood", step: 15, cp: 4, inputs: [["res.raw.wood_01", 4]], coin: 10, colors: [1], theme: ["park", "cozy"], points: [{ id: "p0", kind: "sit", pos: [-5, 7, 0], yaw: 0, animKey: "sit", for: ["player", "npc"] }, { id: "p1", kind: "sit", pos: [5, 7, 0], yaw: 0, animKey: "sit", for: ["player", "npc"] }] },
  "deco.seat.chair_01": { category: "seat", overlap: "deco", material: "wood", step: 15, cp: 3, inputs: [["res.raw.wood_01", 3]], coin: 8, colors: [1], theme: ["cozy"], points: [{ id: "p0", kind: "sit", pos: [0, 3, 0], yaw: 0, animKey: "sit", for: ["player", "npc"] }] },
  "deco.sign.signpost_01": { category: "sign", overlap: "deco", material: "wood", step: 15, cp: 2, inputs: [["res.raw.wood_01", 2]], coin: 3, colors: [1] },
  "deco.table.table_01": { category: "table", overlap: "solid", material: "wood", step: 15, cp: 4, inputs: [["res.raw.wood_01", 4]], coin: 10, colors: [1], theme: ["cozy"] },
  "deco.water.well_01": { category: "water", overlap: "solid", material: "stone", step: 90, cp: 6, inputs: [["res.raw.stone_01", 6], ["res.raw.wood_01", 2]], coin: 25, colors: [1] },
  // Hasat Şenliği (docs/28 §3.5): tarif = sonraki kopyaların malzemesi (Sikke yok); tezgah bedelsiz.
  "deco.event.stall_01": { event: "harvest", category: "stall", overlap: "solid", material: "wood", step: 90, cp: 3, inputs: [], coin: 0, colors: [1] },
  "deco.event.pumpkin_01": { event: "harvest", category: "harvest", overlap: "small", material: "plant", step: 15, cp: 2, inputs: [["res.raw.fiber_01", 2]], coin: 0, colors: [1] },
  "deco.event.haybale_01": { event: "harvest", category: "harvest", overlap: "deco", material: "plant", step: 15, cp: 2, inputs: [["res.raw.fiber_01", 3]], coin: 0, colors: [1] },
  "deco.event.leafpile_01": {
    event: "harvest", category: "harvest", overlap: "small", material: "plant", step: 15, cp: 2, inputs: [["res.raw.fiber_01", 2]], coin: 0, colors: [1],
    gather: { res: "cur.event.harvest_01", yield: 1, max: 3, regen: 10 },
  },
  "deco.event.applebasket_01": { event: "harvest", category: "harvest", overlap: "small", material: "wood", step: 15, cp: 3, inputs: [["res.proc.plank_01", 1], ["res.raw.fiber_01", 1]], coin: 0, colors: [1] },
  "deco.event.mushroomstool_01": { event: "harvest", category: "harvest", overlap: "deco", material: "plant", step: 15, cp: 3, inputs: [["res.proc.plank_01", 2]], coin: 0, colors: [1] },
  "deco.event.scarecrow_01": { event: "harvest", category: "harvest", overlap: "deco", material: "fabric", step: 15, cp: 4, inputs: [["res.proc.plank_01", 2], ["res.proc.cloth_01", 1]], coin: 0, colors: [1] },
  "deco.event.lanternpumpkin_01": { event: "harvest", category: "harvest", overlap: "small", material: "plant", step: 15, cp: 4, inputs: [["res.raw.fiber_01", 2], ["res.raw.metal_01", 1]], coin: 0, colors: [1] },
  "deco.event.cornsheaf_01": { event: "harvest", category: "harvest", overlap: "plant", material: "plant", step: 15, cp: 3, inputs: [["res.raw.fiber_01", 3]], coin: 0, colors: [1] },
  "deco.event.autumntree_01": { event: "harvest", category: "harvest", overlap: "plant", material: "plant", step: 15, cp: 4, inputs: [["res.raw.wood_01", 3]], coin: 0, colors: [1] },
  "deco.event.harvesttable_01": { event: "harvest", category: "harvest", overlap: "solid", material: "wood", step: 15, cp: 4, inputs: [["res.proc.plank_01", 3]], coin: 0, colors: [1] },
  "deco.event.harvestcart_01": { event: "harvest", category: "harvest", overlap: "solid", material: "wood", step: 15, cp: 6, inputs: [["res.proc.plank_01", 4], ["res.raw.metal_01", 1]], coin: 0, colors: [1] },
  "deco.event.leafrug_01": { event: "harvest", category: "harvest", overlap: "flat", material: "plant", step: 15, cp: 5, inputs: [["res.raw.fiber_01", 3]], coin: 0, colors: [1] },
};

// İP-16 dekor dalgası (tools/content-gen/src/decor/*): kopya yalnızca malzeme harcar (plan §3.8, simülatör
// statik bulgusu); CP yer tutucu değil, docs/24 §3.1 `cp.place.unique` boyut değeri.
for (const [id, d] of Object.entries(WAVE_DECOR) as [string, DecorSpec][]) {
  if (GAME[id]) throw new Error(`dekor iki kez tanımlı: ${id}`);
  GAME[id] = {
    category: d.category, overlap: d.overlap, material: d.material, step: d.step, cp: 0, inputs: d.inputs, coin: 0, colors: d.colors ?? [1],
    ...(d.theme ? { theme: d.theme } : {}), ...(d.linear ? { linear: d.linear } : {}), ...(d.family ? { family: d.family } : {}), ...(d.line ? { line: d.line } : {}),
    ...(d.placement ? { placement: d.placement } : {}), ...(d.layer !== undefined ? { layer: d.layer } : {}), ...(d.scale ? { scale: d.scale } : {}),
    sizeRule: true,
  };
}

/** docs/16 §3.5: çit ve alçak duvar kenar çizimi, yol ve çalı çit hücre çizimi. */
const LINE_TYPE: Record<string, "edge" | "cell"> = { fence: "edge", wall: "edge", path: "cell", hedge: "cell" };

function handPoints(hand: NonNullable<Game["points"]>, marks: Parameters<typeof pointsFromMarks>[0]): NonNullable<Game["points"]> {
  const derived = pointsFromMarks(marks).filter((p) => p.kind === "sit");
  if (derived.length !== hand.length) return hand;
  return hand.map((h, i) => ({ ...h, pos: derived[i]!.pos as [number, number, number], yaw: derived[i]!.yaw }));
}

async function main(): Promise<void> {
  mkdirSync(decoDir, { recursive: true });
  mkdirSync(rcpDir, { recursive: true });
  const files = readdirSync(assetsDir).filter((n) => n.endsWith(".geo.ts")).sort();
  let n = 0;
  for (const file of files) {
    const mod = (await import(pathToFileURL(join(assetsDir, file)).href)) as { default: Recipe };
    const recipe = mod.default;
    const game = GAME[recipe.id];
    if (!game) {
      console.warn(`atlandı (oyun alanı yok): ${recipe.id}`);
      continue;
    }
    const built = buildRecipe(recipe);
    const meta = built.meta;
    // Kanal rengi reçetenin gerçek baskın tonudur (render yeniden renklendirmede bu sütunu boyar);
    // elle verilen (varsayılan [1] dışı) renkler korunur.
    const colors = game.colors.length === 1 && game.colors[0] === 1 ? dominantTones(built.mesh, 1) : game.colors;
    const fp = meta.footprint;
    const d = derivedSpatial(recipe, meta);
    // Anahtar sırası eski çıktıyla aynı (tanım dosyası farkı küçük kalır).
    const spatial = {
      footprint: d.footprint,
      collision: d.collision,
      visualBounds: d.visualBounds,
      height: d.height,
      placementRule: game.placement ?? "ground",
      layer: game.layer ?? 2,
      rotation: { step: game.step, axes: "yaw" },
      scaleClass: game.scale ?? (game.overlap === "plant" || game.category === "nature" ? "LIMITED" : "FIXED"),
      overlapClass: game.overlap,
      sockets: d.sockets,
      // Elle yazılmış noktaların kimlik / anim / aktör alanları korunur; konum işaretten gelir (oturma yüksekliği tutarlı).
      ...(game.points ? { interactionPoints: handPoints(game.points, meta.marks) } : {}),
      cost: d.cost,
    };
    if (game.sizeRule) {
      // Etkileşim ve ışık işaretleri geometriden gelir (docs/16 §3.10-3.11); yalnızca dalga tanımlarına yazılır.
      const ips = pointsFromMarks(meta.marks);
      if (ips.length) Object.assign(spatial, { interactionPoints: ips });
      if (meta.marks.some((k) => k.kind === "light")) Object.assign(spatial, { light: { color: 0, radiusU: 48, nightOnly: true } });
    }
    const sized = SIZE_BY_CELLS(cellsOf(fp));
    const [dom, cat, name] = recipe.id.split(".") as [string, string, string];
    void dom;
    const rcpId = `rcp.deco.${name}`;
    const path = join(decoDir, `${recipe.id}.json`);
    const prev = existsSync(path) ? (JSON.parse(readFileSync(path, "utf8")) as Record<string, unknown>) : {};
    const def = {
      id: recipe.id,
      ver: 1,
      since: "1.0.0",
      pack: game.event ? `evt_${game.event}` : "core",
      tags: [...new Set([cat, ...recipe.tags, ...(game.linear ? ["line", LINE_TYPE[game.linear]!] : []), ...(game.family ? [game.family] : [])])].slice(0, 16),
      nameKey: `item.${recipe.id}.name`,
      origin: game.event ? "event" : "base",
      kind: "decoration",
      category: game.category,
      geo: { recipe: recipe.id },
      recipe: rcpId,
      cpValue: game.cp,
      ...(game.gather ? { gather: game.gather } : {}),
      ...(game.theme ? { theme: game.theme } : {}),
      ...(game.family ? { family: game.family } : {}),
      ...(game.linear ? { linear: { kind: game.linear, autoCorner: true, pieceLenU: game.linear === "path" || game.linear === "hedge" ? 16 : spatial.visualBounds.size[0] } } : {}),
      ...(game.line ? { line: { spacingU: game.line } } : {}),
      material: game.material,
      sizeClass: recipe.sizeClass === "building" ? "large" : recipe.sizeClass,
      ...prev,
      colorChannels: colors.length,
      defaultColors: colors,
      ...(game.sizeRule ? { cpValue: sized[1], sizeClass: sized[0] } : {}),
      spatial,
    };
    writeFileSync(path, JSON.stringify(def, null, 2) + "\n");
    const rcp = {
      id: rcpId,
      ver: 1,
      since: "1.0.0",
      pack: game.event ? `evt_${game.event}` : "core",
      tags: ["craft", game.category, ...(game.linear ? ["line"] : [])],
      nameKey: `item.${rcpId}.name`,
      origin: game.event ? "event" : "base",
      station: "none",
      inputs: game.inputs.map(([id, k]) => ({ id, n: k })),
      ...(game.coin ? { coin: game.coin } : {}),
      output: { kind: "placeable", id: recipe.id, n: 1 },
      consume: "per_copy",
      refund: 100,
    };
    writeFileSync(join(rcpDir, `${rcpId}.json`), JSON.stringify(rcp, null, 2) + "\n");
    n++;
  }
  console.log(`content-gen: ${n} dekor + ${n} tarif`);
}

await main();
