/** `pnpm --filter @minik/content-gen audit`: proportion report (docs/35 §3.5). Exit code 1 on errors. */
import { readdirSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import type { Recipe } from "@minik/geo";
import { auditAll, formatReport } from "./proportions";

const here = dirname(fileURLToPath(import.meta.url));
const assetsDir = join(here, "..", "..", "..", "assets", "src");

const recipes: Recipe[] = [];
for (const f of readdirSync(assetsDir).filter((n) => /^(deco|part|bld)\..+\.geo\.ts$/.test(n)).sort()) {
  recipes.push(((await import(pathToFileURL(join(assetsDir, f)).href)) as { default: Recipe }).default);
}
const findings = auditAll(recipes);
console.log(formatReport(findings, process.argv.includes("--all")));
if (findings.some((f) => !f.ok && f.level === "error")) process.exit(1);
