import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { makePseudoPack, PackLoader, TEST_LOCALES } from "../src/index";
import { fsSource, REPO_ROOT } from "./fs-source";

/**
 * `pnpm i18n:pseudo` (docs/45 §3.13): `tr`'den dört sahte dil paketi üretir. Varsayılan çıktı
 * derleme klasörüdür (yayına ve depoya girmez); `--out <klasör>` ile başka yere yazılır.
 * Oyun geliştirici derlemesinde aynı üreteci çalışma zamanında kullanır.
 */

const outArg = process.argv.indexOf("--out");
const outDir = outArg > 0 && process.argv[outArg + 1] ? process.argv[outArg + 1]! : join(REPO_ROOT, "packages", "i18n", "dist", "locales");
const loader = new PackLoader({ source: fsSource(), appVersion: "1.0.0", includeTestLocales: false });
const ref = await loader.load("tr");
if (!ref.ok) {
  console.error(`tr yüklenemedi: ${ref.code} ${ref.detail}`);
  process.exit(1);
}
for (const code of TEST_LOCALES) {
  const pack = makePseudoPack(code, ref.pack);
  const dir = join(outDir, code);
  mkdirSync(dir, { recursive: true });
  writeFileSync(join(dir, "locale.config.json"), JSON.stringify(pack.config, null, 2) + "\n");
  writeFileSync(join(dir, "ui.json"), JSON.stringify(pack.ui, null, 2) + "\n");
  writeFileSync(join(dir, "content.json"), JSON.stringify(pack.content, null, 2) + "\n");
  console.log(`${code}: ${Object.keys(pack.ui).length + Object.keys(pack.content).length} anahtar -> ${dir}`);
}
