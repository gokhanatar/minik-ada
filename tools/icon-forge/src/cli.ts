// icon-forge CLI: tüm ikonları üretir, kalite kapılarını çalıştırır, kapı hatasında 1 ile çıkar.
import { mkdirSync, writeFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { ICONS } from "./icons/index.ts";
import { lexiconOf, writeIconFiles } from "./output/files.ts";
import { previewHtml } from "./output/preview.ts";
import { testCardsHtml } from "./output/testcards.ts";
import { runGates } from "./quality/gates.ts";

const here = dirname(fileURLToPath(import.meta.url));
const outDir = resolve(process.argv[2] ?? join(here, "..", "..", "..", "assets", "icons"));
mkdirSync(outDir, { recursive: true });

const t0 = Date.now();
const report = runGates(ICONS);
writeIconFiles(outDir, ICONS);
const failing = new Set(report.icons.filter((i) => i.errors.length).map((i) => i.id));
writeFileSync(join(outDir, "lexicon.json"), JSON.stringify({ ver: 1, icons: lexiconOf(ICONS, (id) => !failing.has(id)) }, null, 2) + "\n");
writeFileSync(join(outDir, "quality-report.json"), JSON.stringify(report, null, 2) + "\n");
const stamp = new Date().toISOString().slice(0, 16).replace("T", " ");
writeFileSync(join(outDir, "preview.html"), previewHtml(ICONS, report, stamp));
writeFileSync(join(outDir, "test-cards.html"), testCardsHtml(ICONS));

const top = report.topPairs.filter((p) => !p.mirrorPair).slice(0, 5);
console.log(`icon-forge: ${ICONS.length} ikon -> ${outDir} (${Date.now() - t0} ms)`);
console.log("en benzer 5 çift:");
for (const p of top) console.log(`  ${p.sim.toFixed(3)}  ${p.a} ~ ${p.b}  (IoU ${p.iou.toFixed(3)}, sınır ${p.limit}, ${p.vision})`);
if (!report.pass) {
  console.error(`\nkalite kapıları: ${report.failures.length} hata`);
  for (const f of report.failures) console.error(`  ${f}`);
  process.exit(1);
}
console.log("kalite kapıları: hepsi geçti");
