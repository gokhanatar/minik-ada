// İzin denetimi (docs/66 kapı listesi "Android assembleDebug + izin denetimi"): birleşmiş manifestte
// yalnızca izinli üç izin bulunmalı. Kütüphane yeni izin sokarsa derleme sonrası bu betik düşer.
import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const ALLOWED = new Set(["android.permission.INTERNET", "com.android.vending.BILLING", "android.permission.VIBRATE"]);
const variant = process.argv[2] ?? "debug";
const root = join(dirname(fileURLToPath(import.meta.url)), "..", "android", "app", "build", "intermediates");

function find(dir, depth = 0) {
  if (!existsSync(dir) || depth > 6) return [];
  const out = [];
  for (const n of readdirSync(dir)) {
    const p = join(dir, n);
    if (statSync(p).isDirectory()) out.push(...find(p, depth + 1));
    else if (n === "AndroidManifest.xml" && p.toLowerCase().includes(variant) && p.includes("merged_manifest")) out.push(p);
  }
  return out;
}

const manifests = find(root);
if (manifests.length === 0) {
  console.error(`birleşmiş manifest bulunamadı (${variant}); önce assemble${variant[0].toUpperCase()}${variant.slice(1)} çalıştır`);
  process.exit(1);
}
const xml = readFileSync(manifests[0], "utf8");
const found = new Set();
for (const m of xml.matchAll(/<uses-permission(?:-sdk-23)?\s[^>]*android:name="([^"]+)"/g)) found.add(m[1]);
// androidx.core'un uygulamaya özel imza izni (<paket>.DYNAMIC_RECEIVER_NOT_EXPORTED_PERMISSION):
// kullanıcıya gösterilmez, başka uygulamaya yetki vermez; kaldırılırsa API < 33'te dışa kapalı alıcılar
// bozulur. Yalnızca bu tam ad muaftır.
const isAppPrivate = (p) => /^[a-z0-9_.]+\.DYNAMIC_RECEIVER_NOT_EXPORTED_PERMISSION$/.test(p);
const extra = [...found].filter((p) => !ALLOWED.has(p) && !isAppPrivate(p));
const missing = [...ALLOWED].filter((p) => !found.has(p));
console.log(`izinler (${manifests[0].slice(root.length + 1)}): ${[...found].sort().join(", ")}`);
if (extra.length || missing.length) {
  if (extra.length) console.error(`izin listesi dışı: ${extra.join(", ")}`);
  if (missing.length) console.error(`eksik: ${missing.join(", ")}`);
  process.exit(1);
}
console.log("izin denetimi: geçti");
