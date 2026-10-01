import { mkdirSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { buildContent } from "./build.ts";

const here = dirname(fileURLToPath(import.meta.url));
const pkgRoot = join(here, "..", "..");
const CONTENT_VERSION = "1.0.0";

const res = buildContent(join(pkgRoot, "defs"), CONTENT_VERSION);
if (!res.ok || !res.output) {
  for (const i of res.issues) console.error(`${i.rule} ${i.file}${i.id ? ` (${i.id})` : ""}: ${i.message}`);
  console.error(`\ncontent:build: ${res.issues.length} hata`);
  process.exit(1);
}
const out = join(pkgRoot, "dist");
mkdirSync(out, { recursive: true });
for (const [name, body] of Object.entries(res.output.packs)) writeFileSync(join(out, `${name}.pack.json`), JSON.stringify(body));
writeFileSync(join(out, "manifest.json"), JSON.stringify(res.output.manifest, null, 2));
console.log(`content:build: ${res.output.manifest.packs.map((p) => `${p.name}=${p.count}`).join(", ")}`);
