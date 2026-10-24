#!/usr/bin/env node
// Kapsam kilidi denetleyicisi (docs/52 §4, docs/64): docs/store/kapsam-kilidi-1.0.json dosyasını repo gerçeğiyle karşılaştırır.
// - içerik sayıları packages/content/defs altındaki tanım dosyalarından sayılır
// - kesilen özellikler var olan bir ADR'ye, biten özellikler var olan bir kanıt dosyasına dayanmalı
// - flagsOff bayrakları apps/game/flags.json içinde gerçekten kapalı olmalı
// - saveVersion ve contentVersion kaynakla uyuşmalı
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const read = (p) => readFileSync(join(root, p), "utf8");
const errors = [];
const err = (m) => errors.push(m);

const lock = JSON.parse(read("docs/store/kapsam-kilidi-1.0.json"));

// Tanım klasörü -> kilit alanı.
const DEF_DIRS = {
  buildings: "bld",
  parts: "part",
  decor: "deco",
  characterParts: "cpart",
  pets: "pet",
  recipes: "rcp",
  quests: "qst",
  events: "evt",
  npcs: "npc",
  collections: "col",
  research: "research",
};
for (const [field, dir] of Object.entries(DEF_DIRS)) {
  const p = join(root, "packages/content/defs", dir);
  const n = existsSync(p) ? readdirSync(p).filter((f) => f.endsWith(".json")).length : 0;
  if (lock.content?.[field] === undefined) err(`content.${field} kilitte yok`);
  else if (lock.content[field] !== n) err(`content.${field}: kilit ${lock.content[field]}, depo ${n} (defs/${dir})`);
}
for (const k of Object.keys(lock.content ?? {})) if (!(k in DEF_DIRS)) err(`content.${k}: bilinmeyen alan`);

// Sürümler.
const saveVersion = /export const SAVE_VERSION = (\d+)/.exec(read("packages/schema/src/save-root.ts"))?.[1];
if (Number(saveVersion) !== lock.saveVersion) err(`saveVersion: kilit ${lock.saveVersion}, kaynak ${saveVersion}`);
const appVersion = JSON.parse(read("apps/game/package.json")).version;
if (appVersion !== lock.release) err(`release: kilit ${lock.release}, apps/game/package.json ${appVersion}`);
if (!/^\d+\.\d+\.\d+$/.test(lock.contentVersion ?? "")) err("contentVersion biçimi geçersiz");

// Özellik durumları.
const STATUS = new Set(["planned", "in_progress", "done", "cut"]);
const ids = new Set();
for (const f of lock.features ?? []) {
  if (ids.has(f.id)) err(`özellik tekrarı: ${f.id}`);
  ids.add(f.id);
  if (!STATUS.has(f.status)) err(`${f.id}: geçersiz status ${f.status}`);
  if (f.status === "planned" || f.status === "in_progress") err(`${f.id}: kilitte ${f.status} kalamaz (done ya da cut olmalı)`);
  if (f.status === "done") {
    if (!f.evidence) err(`${f.id}: done için kanıt dosyası yok`);
    else if (!existsSync(join(root, f.evidence))) err(`${f.id}: kanıt dosyası yok: ${f.evidence}`);
  }
  if (f.status === "cut") {
    if (!f.movedTo) err(`${f.id}: cut için movedTo yok`);
    if (!f.adr) err(`${f.id}: cut için ADR yok`);
    else if (!existsSync(join(root, f.adr))) err(`${f.id}: ADR yok: ${f.adr}`);
  }
}

// ADR listesi: kilitte anılanlar var olmalı; depodaki her ADR kilitte anılmalı.
for (const a of lock.adr ?? []) if (!existsSync(join(root, a))) err(`ADR yok: ${a}`);
const onDisk = readdirSync(join(root, "docs/adr")).filter((f) => /^\d{4}-.*\.md$/.test(f)).map((f) => `docs/adr/${f}`);
for (const a of onDisk) if (!(lock.adr ?? []).includes(a)) err(`ADR kilitte anılmamış: ${a}`);

// Kapalı bayraklar.
const flags = JSON.parse(read("apps/game/flags.json"));
for (const k of lock.flagsOff ?? []) {
  if (!(k in flags)) err(`flagsOff: bayrak yok: ${k}`);
  else if (flags[k] !== false) err(`flagsOff: bayrak açık: ${k}`);
}
for (const [k, v] of Object.entries(flags)) if (v === false && !(lock.flagsOff ?? []).includes(k)) err(`kapalı bayrak kilitte yok: ${k}`);
for (const [k, v] of Object.entries(flags)) if (v === true && /^(online|shop\.(pearlPacks|club))/.test(k)) err(`1.0 kapsamında açık olmaması gereken bayrak: ${k}`);

// Çevrimiçi katman: kurulu olabilir ama kapalı ve deploy edilmez (ÜS kararı).
const ol = lock.onlineLayer;
if (!ol) err("onlineLayer kilitte yok");
else {
  if (ol.status !== "installed_disabled" || ol.deployed !== false) err("onlineLayer: durum installed_disabled ve deployed false olmalı");
  for (const k of ol.flags ?? []) if (flags[k] !== false) err(`onlineLayer: bayrak kapalı olmalı: ${k}`);
  const wf = join(root, ".github/workflows");
  for (const f of existsSync(wf) ? readdirSync(wf) : []) {
    if (/firebase\s+deploy|firebase-tools|FirebaseExtended/i.test(readFileSync(join(wf, f), "utf8"))) err(`deploy adımı bulundu: .github/workflows/${f}`);
  }
}

// "Yakında" yer tutucuları (docs/64): görünür ama ağ/hesap kodu içermez; SDK ve ağ API'si yasak.
const SOON_FILES = ["packages/ui/src/soon.ts", "packages/ui/src/components/SoonButton.svelte"];
const NET = /\b(fetch|XMLHttpRequest|WebSocket|EventSource|sendBeacon|navigator\.onLine)\b|firebase|services-firebase|@capacitor/i;
for (const f of SOON_FILES) {
  if (!existsSync(join(root, f))) err(`yakında yer tutucusu dosyası yok: ${f}`);
  else {
    const code = read(f).replace(/\/\*[\s\S]*?\*\//g, "").replace(/(^|\s)\/\/.*$/gm, "");
    const m = NET.exec(code);
    if (m) err(`yakında yer tutucusu ağ kodu içeremez: ${f} (${m[0]})`);
  }
}

if (errors.length) {
  console.error(`check-scope: ${errors.length} sorun`);
  for (const e of errors) console.error("  " + e);
  process.exit(1);
}
console.log(`check-scope: tamam (${lock.features.length} özellik, ${Object.keys(lock.content).length} içerik sayısı, ${lock.flagsOff.length} kapalı bayrak, ${onDisk.length} ADR)`);
