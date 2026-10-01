import { hasErrors, PackLoader, TEST_LOCALES, validatePack, type Issue } from "../src/index";
import { contentNameKeys, fsSource, readNotes } from "./fs-source";

/**
 * `pnpm i18n:check` (docs/45 §3.14): referans `tr` + klasördeki her dil + dört sahte dil.
 * Bayrak: `--release` fazla anahtarı hata sayar.
 */

const release = process.argv.includes("--release");
const source = fsSource();
const loader = new PackLoader({ source, appVersion: "1.0.0", includeTestLocales: true });
const ref = await loader.load("tr");
if (!ref.ok) {
  console.error(`tr yüklenemedi: ${ref.code} ${ref.detail}`);
  process.exit(1);
}
const notes = readNotes("tr");
const reference = notes ? { ui: ref.pack.ui, content: ref.pack.content, notes } : { ui: ref.pack.ui, content: ref.pack.content };
const required = contentNameKeys();

const all: Issue[] = [];
const codes = [...new Set([...source.codes(), ...TEST_LOCALES])];
for (const code of codes) {
  if (code === "tr") {
    all.push(...validatePack({ code, config: await source.read(code, "locale.config"), ui: ref.pack.ui, content: ref.pack.content }, reference, { release, requiredContentKeys: required }));
    continue;
  }
  const res = await loader.load(code);
  if (!res.ok) {
    // Ham dosyaları yine de doğrula: neden yüklenemediği L10/L03 olarak görünsün.
    all.push(...validatePack({ code, config: await source.read(code, "locale.config"), ui: await source.read(code, "ui"), content: await source.read(code, "content") }, reference, { release }));
    continue;
  }
  all.push(...validatePack({ code, config: res.pack.config, ui: res.pack.ui, content: res.pack.content }, reference, { release, requiredContentKeys: required }));
}

for (const i of all) console[i.level === "error" ? "error" : "warn"](`${i.level === "error" ? "H" : "U"} ${i.code} [${i.locale}]${i.key ? ` ${i.key}` : ""}: ${i.message}`);
const errors = all.filter((i) => i.level === "error").length;
console.log(`i18n:check: ${codes.length} paket, ${errors} hata, ${all.length - errors} uyarı`);
if (hasErrors(all)) process.exit(1);
