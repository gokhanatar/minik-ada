// icons/no-symbol-chars (docs/46 §3.9, K19): kaynakta, içerikte ve dil paketlerinde
// emoji ve süs amaçlı Unicode sembolleri yasaktır. İkonlar yalnızca prosedürel üretilir.
import { readdirSync, readFileSync, statSync } from "node:fs";
import { extname, join } from "node:path";

const ROOTS = ["packages", "apps", "tools", "locales", "assets"];
const EXT = new Set([".ts", ".js", ".mjs", ".cjs", ".svelte", ".json", ".html", ".css"]);
const SKIP = /(node_modules|dist|android|ios|coverage|\.vite)/;

// Emoji ve piktografik semboller; oklar, kutu çizimi, geometrik şekiller, dingbat'ler.
const FORBIDDEN =
  /[\u{1F000}-\u{1FAFF}\u{2190}-\u{21FF}\u{2300}-\u{23FF}\u{2460}-\u{24FF}\u{2500}-\u{27BF}\u{2900}-\u{297F}\u{2B00}-\u{2BFF}]|\u{FE0F}/u;

function* walk(dir) {
  let entries;
  try {
    entries = readdirSync(dir);
  } catch {
    return;
  }
  for (const name of entries) {
    const p = join(dir, name);
    if (SKIP.test(p)) continue;
    const st = statSync(p);
    if (st.isDirectory()) yield* walk(p);
    else if (EXT.has(extname(name))) yield p;
  }
}

let errors = 0;
for (const root of ROOTS) {
  for (const file of walk(root)) {
    const lines = readFileSync(file, "utf8").split("\n");
    lines.forEach((line, i) => {
      const m = line.match(FORBIDDEN);
      if (m) {
        errors++;
        const cp = m[0].codePointAt(0).toString(16).toUpperCase();
        console.error(`${file}:${i + 1}: yasak sembol U+${cp} (K19)`);
      }
    });
  }
}
if (errors > 0) {
  console.error(`\nicons/no-symbol-chars: ${errors} ihlal.`);
  process.exit(1);
}
console.log("icons/no-symbol-chars: temiz");
