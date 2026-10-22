/**
 * Dekor varyantları (seçenek aileleri): her çekirdek dekorun parametre ızgarasından ve renk kanalından
 * 6-8 seçenek üretir. Seçenek ayrı bir tanımdır (`variantOf` = ailenin kökü) ama aynı reçeteyi ve aynı
 * tarifi kullanır: `geo.params` yalnız sapmaları taşır, tarif kökünkidir (malzeme bedeli aynı), CP vermez.
 * Katalogda kökün karosu altında "seçenek" olarak, Ada Defteri'nde aile kimliğiyle sayılır.
 *
 * Çıktı: `packages/content/defs/deco/*.json` (varyant tanımları; her çalıştırmada baştan üretilir) ve
 * `locales/tr/content/variants.json` + `locales/tr/notes/variants.json`. Önce `gen-decor` çalışmış olmalı.
 */
import { existsSync, mkdirSync, readdirSync, readFileSync, unlinkSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { dominantTones, validateRecipe, type Recipe } from "@minik/geo";
import { cellsOf, derivedSpatial, pointsFromMarks, SIZE_BY_CELLS } from "./spatial";
import { composeName, planVariants } from "./variants/plan";

const here = dirname(fileURLToPath(import.meta.url));
const root = join(here, "..", "..", "..");
const assetsDir = join(root, "assets", "src");
const decoDir = join(root, "packages", "content", "defs", "deco");
const localesDir = join(root, "locales", "tr");

type Json = Record<string, any>; // eslint-disable-line @typescript-eslint/no-explicit-any

/** Aile başına seçenek: en az 6; şekil/ton hamlesi zengin ailede 8. */
const MIN_OPTIONS = 6;
const RICH_OPTIONS = 8;

/** Ad tablosu: tüm `item.*.name` anahtarları (tek dosya + parçalar; üretilen varyant parçası hariç). */
function loadNames(): Map<string, string> {
  const out = new Map<string, string>();
  const read = (p: string) => {
    for (const [k, v] of Object.entries(JSON.parse(readFileSync(p, "utf8")) as Record<string, string>)) out.set(k, v);
  };
  read(join(localesDir, "content.json"));
  const sub = join(localesDir, "content");
  if (existsSync(sub)) for (const n of readdirSync(sub).filter((x) => x.endsWith(".json") && x !== "variants.json")) read(join(sub, n));
  return out;
}

const pretty = (v: unknown): string => JSON.stringify(v, null, 2) + "\n";

function clearOldVariants(): number {
  let n = 0;
  for (const f of readdirSync(decoDir).filter((x) => x.endsWith(".json"))) {
    const p = join(decoDir, f);
    if ((JSON.parse(readFileSync(p, "utf8")) as Json)["variantOf"]) {
      unlinkSync(p);
      n++;
    }
  }
  return n;
}

async function main(): Promise<void> {
  const only = process.env["ONLY"]; // hata ayıklama: yalnız bu alt dizeyi taşıyan aileler (yerel dosyalar ve ad parçası yazılmaz)
  const names = loadNames();
  const removed = only ? 0 : clearOldVariants();
  const bases: Json[] = readdirSync(decoDir)
    .filter((x) => x.endsWith(".json"))
    .sort()
    .map((f) => JSON.parse(readFileSync(join(decoDir, f), "utf8")) as Json)
    .filter((d) => d["pack"] === "core" && d["origin"] === "base" && !d["variantOf"] && !d["gather"] && (!only || String(d["id"]).includes(only)));

  const nameOut: Record<string, string> = {};
  const noteOut: Record<string, { context: string; maxLen: number }> = {};
  const report: string[] = [];
  let total = 0;

  for (const base of bases) {
    const id = base["id"] as string;
    const recipeId = base["geo"].recipe as string;
    const file = join(assetsDir, `${recipeId}.geo.ts`);
    if (!existsSync(file)) continue;
    const recipe = ((await import(pathToFileURL(file).href)) as { default: Recipe }).default;
    const baseName = names.get(base["nameKey"] as string);
    if (!baseName) throw new Error(`taban adı yok: ${base["nameKey"]}`);
    const [dom, cat, nm] = id.split(".") as [string, string, string];
    const stem = nm.replace(/_\d+$/, "");

    const plan = planVariants(recipe, String(base["material"]), String(base["category"]));
    const target = plan.singles >= 4 ? RICH_OPTIONS : MIN_OPTIONS;
    const used = new Set<string>([baseName.toLocaleLowerCase("tr")]);
    const fpd = base["spatial"].footprint as { w: number; d: number; mask?: string[] };
    const rootCells = fpd.mask ? fpd.mask.join("").replace(/0/g, "").length : fpd.w * fpd.d;
    // Kökün sınıfı hücre kuralından geldiyse seçenek de yeniden sınıflanır; elle verilmişse köke uyar.
    const sizeFromCells = base["sizeClass"] === SIZE_BY_CELLS(rootCells)[0];
    let n = 1;
    let made = 0;

    for (const c of plan.candidates()) {
      if (made >= target) break;
      const label = composeName(c.labels, baseName);
      if (!label || used.has(label.toLocaleLowerCase("tr"))) continue;
      const v = validateRecipe(recipe, { params: c.params });
      if (!v.ok) {
        report.push(`atlandı ${id} ${JSON.stringify(c.params)}: ${v.issues.filter((i) => i.level === "error").map((i) => i.rule).join(",")}`);
        continue;
      }
      const meta = v.meta;
      const mesh = v.lods[0].mesh;
      const baked = dominantTones(mesh, 1);
      const shown = c.color !== undefined ? [c.color] : baked;
      n++;
      const vid = `${dom}.${cat}.${stem}_${String(n).padStart(2, "0")}`;
      const d = derivedSpatial(recipe, meta);
      const bs = base["spatial"] as Json;
      const ips = pointsFromMarks(meta.marks);
      const baseIps = (bs["interactionPoints"] ?? []) as Json[];
      // Kök noktaların kimlik / anim / aktör alanları korunur (sayı aynıysa); konum geometriden.
      const points = ips.length
        ? ips.map((p, i) => (baseIps.length === ips.length ? { ...p, id: baseIps[i]!["id"], animKey: baseIps[i]!["animKey"], for: baseIps[i]!["for"] } : p))
        : baseIps;
      const spatial: Json = {
        footprint: d.footprint,
        collision: d.collision,
        visualBounds: d.visualBounds,
        height: d.height,
        placementRule: bs["placementRule"],
        layer: bs["layer"],
        rotation: bs["rotation"],
        scaleClass: bs["scaleClass"],
        overlapClass: bs["overlapClass"],
        sockets: d.sockets,
        ...(points.length ? { interactionPoints: points } : {}),
        ...(bs["light"] ? { light: bs["light"] } : {}),
        cost: d.cost,
      };
      const lin = base["linear"] as Json | undefined;
      const def: Json = {
        id: vid,
        ver: 1,
        since: "1.0.0",
        pack: "core",
        tags: [...new Set([...(base["tags"] as string[]), "variant"])].slice(0, 16),
        nameKey: `item.${vid}.name`,
        origin: "base",
        kind: "decoration",
        category: base["category"],
        geo: { recipe: recipeId, ...(Object.keys(c.params).length ? { params: c.params } : {}) },
        recipe: base["recipe"],
        variantOf: id,
        cpValue: 0,
        ...(base["theme"] ? { theme: base["theme"] } : {}),
        ...(base["family"] ? { family: base["family"] } : {}),
        ...(lin ? { linear: { ...lin, pieceLenU: lin["kind"] === "path" || lin["kind"] === "hedge" ? 16 : d.visualBounds.size[0] } } : {}),
        ...(base["line"] ? { line: base["line"] } : {}),
        material: base["material"],
        sizeClass: sizeFromCells ? SIZE_BY_CELLS(cellsOf(meta.footprint))[0] : base["sizeClass"],
        colorChannels: 1,
        defaultColors: shown,
        ...(c.color !== undefined ? { bakedColors: baked } : {}),
        spatial,
      };
      writeFileSync(join(decoDir, `${vid}.json`), pretty(def));
      nameOut[`item.${vid}.name`] = label;
      noteOut[`item.${vid}.name`] = { context: `İçerik adı: katalog karosunun altında ve ekran okuyucuda; en çok 2 satır. Dekor seçeneği (${base["category"]}): "${baseName}" ailesinin bir çeşidi.`, maxLen: 20 };
      used.add(label.toLocaleLowerCase("tr"));
      made++;
      total++;
    }
    report.push(`${id}: ${made} seçenek (${plan.singles} tek hamle)${made < MIN_OPTIONS ? "  EKSIK" : ""}`);
  }

  if (!only) {
    mkdirSync(join(localesDir, "content"), { recursive: true });
    mkdirSync(join(localesDir, "notes"), { recursive: true });
    writeFileSync(join(localesDir, "content", "variants.json"), pretty(nameOut));
    writeFileSync(join(localesDir, "notes", "variants.json"), pretty(noteOut));
  } else console.log(JSON.stringify(nameOut, null, 1));
  console.log(report.filter((r) => r.includes("EKSIK") || r.startsWith("atlandı")).join("\n"));
  console.log(`content-gen variants: ${bases.length} aile, ${total} seçenek (önceki ${removed} silindi)`);
}

await main();
