/**
 * Bina içerik üreteci (docs/48 §3.4): her bina reçetesinin her seviyesi için `geo`
 * (`{recipe, params: {stage}}`) ve `spatial` alanını geometriden türetir ve
 * `packages/content/defs/bld/<id>.json` içindeki seviye kayıtlarına yazar. Diğer alanlar
 * (maliyet, açılımlar, kapasite, uzmanlıklar ...) korunur. Tanım dosyası yoksa uyarı verip geçer:
 * bina tanımlarını içerik yazarı oluşturur, üreteç yalnızca geometri alanlarını tazeler.
 */
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { Building } from "@minik/schema";
import { applyBuildingGeo, ASSETS_DIR, BUILDING_IDS, loadBuildingRecipes } from "./bld-lib";

const bldDir = join(ASSETS_DIR, "..", "..", "packages", "content", "defs", "bld");

async function main(): Promise<void> {
  const recipes = await loadBuildingRecipes();
  let written = 0;
  for (const id of BUILDING_IDS) {
    const recipe = recipes.get(id);
    if (!recipe) {
      console.warn(`atlandı (reçete yok): ${id}`);
      continue;
    }
    const path = join(bldDir, `${id}.json`);
    if (!existsSync(path)) {
      console.warn(`atlandı (tanım yok, oluşturulmaz): ${path}`);
      continue;
    }
    const def = JSON.parse(readFileSync(path, "utf8")) as Record<string, unknown>;
    const out = applyBuildingGeo(def, recipe);
    for (const w of out.warnings) console.warn(w);
    if (out.updated.length === 0) continue;
    const check = Building.safeParse(out.def);
    if (!check.success) {
      // şemayı bozan sonuç yazılmaz; içerik derleyicisi zaten aynı hatayı verirdi
      console.warn(`yazılmadı (şema): ${id}: ${check.error.issues.slice(0, 3).map((i) => `${i.path.join(".")} ${i.message}`).join("; ")}`);
      continue;
    }
    writeFileSync(path, JSON.stringify(out.def, null, 2) + "\n");
    written++;
    console.log(`${id}: seviye ${out.updated.join(", ")} güncellendi`);
  }
  console.log(`content-gen: ${written} bina tanımı güncellendi`);
}

await main();
