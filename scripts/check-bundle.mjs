#!/usr/bin/env node
// Initial bundle gate (docs/37 §3.12): gzip total of entry + statically imported + modulepreload JS <= 1.5 MB.
// Usage: node scripts/check-bundle.mjs [dist-folder] [--limit-mb=1.5]
import { existsSync, readFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { gzipSync } from "node:zlib";
import { fileURLToPath } from "node:url";

const here = dirname(fileURLToPath(import.meta.url));
const args = process.argv.slice(2);
const limitArg = args.find((a) => a.startsWith("--limit-mb="));
const limitBytes = Math.round(Number(limitArg ? limitArg.slice(11) : "1.5") * 1024 * 1024);
const distDir = resolve(args.find((a) => !a.startsWith("--")) ?? join(here, "..", "apps", "game", "dist"));
const htmlPath = join(distDir, "index.html");
if (!existsSync(htmlPath)) {
  console.error(`check-bundle: ${htmlPath} yok; önce build çalıştırın.`);
  process.exit(2);
}

const html = readFileSync(htmlPath, "utf8");
const roots = new Set();
for (const m of html.matchAll(/<script\b[^>]*\bsrc="([^"]+)"/g)) roots.add(m[1]);
for (const m of html.matchAll(/<link\b[^>]*\brel="modulepreload"[^>]*\bhref="([^"]+)"/g)) roots.add(m[1]);
for (const m of html.matchAll(/<link\b[^>]*\bhref="([^"]+)"[^>]*\brel="modulepreload"/g)) roots.add(m[1]);

const toFile = (ref, from) => (ref.startsWith("/") ? join(distDir, ref) : resolve(dirname(from), ref));
const seen = new Map();
const queue = [...roots].map((r) => toFile(r, htmlPath)).filter((f) => f.endsWith(".js"));
while (queue.length > 0) {
  const file = queue.pop();
  if (seen.has(file) || !existsSync(file)) continue;
  const code = readFileSync(file);
  seen.set(file, gzipSync(code).length);
  const text = code.toString("utf8");
  // Static imports only: `from"./x.js"` and `import"./x.js"`; `import("./x.js")` is dynamic and not counted.
  for (const m of text.matchAll(/(?:\bfrom\s*|\bimport\s*)["'](\.{1,2}\/[^"']+\.js)["']/g)) queue.push(resolve(dirname(file), m[1]));
}

let total = 0;
const rows = [...seen.entries()].sort((a, b) => b[1] - a[1]);
for (const [, size] of rows) total += size;
for (const [file, size] of rows.slice(0, 8)) console.log(`  ${(size / 1024).toFixed(1).padStart(9)} KB gzip  ${file.slice(distDir.length + 1)}`);
const mb = (b) => (b / 1024 / 1024).toFixed(2);
console.log(`check-bundle: ilk paket ${rows.length} dosya, gzip ${mb(total)} MB (sınır ${mb(limitBytes)} MB)`);
if (total > limitBytes) {
  console.error("check-bundle: KIRMIZI, ilk paket sınırı aşıldı (docs/37 §3.12).");
  process.exit(1);
}

// The default build has NO online layer (K12; B2): the Firebase SDK and the age screen storage key must not appear in any file.
// Skipped in a `VITE_ONLINE=1` build (--allow-online). This is build-level proof that the age screen NEVER appears in the default build.
if (!args.includes("--allow-online")) {
  const { readdirSync } = await import("node:fs");
  const assets = join(distDir, "assets");
  const bad = [];
  if (existsSync(assets)) {
    for (const f of readdirSync(assets)) {
      if (!f.endsWith(".js")) continue;
      const t = readFileSync(join(assets, f), "utf8");
      if (/firebaseapp|firestore\.googleapis|minik\.online\.agegate/i.test(t)) bad.push(f);
    }
  }
  if (bad.length > 0) {
    console.error(`check-bundle: KIRMIZI, varsayılan derlemede çevrim içi katman izi var: ${bad.join(", ")}`);
    process.exit(1);
  }
  console.log("check-bundle: çevrim içi katman yok (firebase, yaş ekranı anahtarı)");
}
console.log("check-bundle: yeşil");
