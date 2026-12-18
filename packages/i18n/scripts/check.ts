import { hasErrors, PackLoader, TEST_LOCALES, validatePack, type Issue } from "../src/index";
import { contentNameKeys, fragmentConflicts, fsSource, readNotes } from "./fs-source";

/**
 * `pnpm i18n:check` (docs/45 §3.14): reference `tr` + every locale in the folder + four pseudo-locales.
 * Flag: `--release` treats extra keys as errors.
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
    // Validate the raw files anyway, so the reason a pack failed to load shows up as L10/L03.
    all.push(...validatePack({ code, config: await source.read(code, "locale.config"), ui: await source.read(code, "ui"), content: await source.read(code, "content") }, reference, { release }));
    continue;
  }
  all.push(...validatePack({ code, config: res.pack.config, ui: res.pack.ui, content: res.pack.content }, reference, { release, requiredContentKeys: required }));
}

// Sharded files (`ui/*.json`): if the same key is in two shards, one silently overwrites the other.
let conflicts = 0;
for (const code of source.codes()) {
  for (const c of fragmentConflicts(code)) {
    conflicts++;
    console.error(`H PARCA [${code}] ${c.key}: birden çok dosyada (${c.names.join(", ")})`);
  }
}

for (const i of all) console[i.level === "error" ? "error" : "warn"](`${i.level === "error" ? "H" : "U"} ${i.code} [${i.locale}]${i.key ? ` ${i.key}` : ""}: ${i.message}`);
const errors = all.filter((i) => i.level === "error").length + conflicts;
console.log(`i18n:check: ${codes.length} paket, ${errors} hata, ${all.length - errors + conflicts} uyarı`);
if (hasErrors(all) || conflicts > 0) process.exit(1);
