// Builds the Functions bundle: (1) content pack `functions/content-pack.json`, (2) `functions/lib/index.js` with esbuild.
// Does NOT deploy. @minik/core and @minik/schema are bundled in; firebase-* and google-auth-library stay external
// (installed from functions/package.json).
import { build } from "esbuild";
import { mkdirSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const here = dirname(fileURLToPath(import.meta.url));
const server = join(here, "..");
const content = join(server, "..", "..", "packages", "content");

const KEEP = ["ver", "deprecated", "remapTo", "legacyMesh", "free", "recipe", "productId", "type", "giftCopies"];

function packContent() {
  const defs = {};
  for (const dir of readdirSync(join(content, "defs"), { withFileTypes: true })) {
    if (!dir.isDirectory()) continue;
    for (const f of readdirSync(join(content, "defs", dir.name))) {
      if (!f.endsWith(".json")) continue;
      const d = JSON.parse(readFileSync(join(content, "defs", dir.name, f), "utf8"));
      if (typeof d.id !== "string") continue;
      defs[d.id] = Object.fromEntries(KEEP.filter((k) => k in d).map((k) => [k, d[k]]));
    }
  }
  const rules = {};
  for (const f of readdirSync(join(content, "rules"))) {
    if (f.endsWith(".json")) rules[f.slice(0, -5)] = JSON.parse(readFileSync(join(content, "rules", f), "utf8"));
  }
  const cli = readFileSync(join(content, "src", "compiler", "cli.ts"), "utf8");
  const version = /CONTENT_VERSION\s*=\s*"([^"]+)"/.exec(cli)?.[1] ?? "1.0.0";
  return { version, defs, rules };
}

mkdirSync(join(server, "functions", "lib"), { recursive: true });
const pack = packContent();
writeFileSync(join(server, "functions", "content-pack.json"), JSON.stringify(pack));

await build({
  entryPoints: [join(server, "src", "functions", "index.ts")],
  outfile: join(server, "functions", "lib", "index.js"),
  bundle: true,
  platform: "node",
  format: "cjs",
  target: "node22",
  sourcemap: true,
  external: ["firebase-admin", "firebase-admin/*", "firebase-functions", "firebase-functions/*", "google-auth-library"],
  logLevel: "info",
});
console.log(`functions: ${Object.keys(pack.defs).length} tanim, icerik surumu ${pack.version}`);
