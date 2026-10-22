// Arka uç güvenlik denetimi (docs/33 §3.9, docs/40 §3.7, docs/42).
// 1) Güvenlik Kuralları: açık erişim yok, sunucu-yalnız koleksiyonlara istemci yazamaz,
//    kodda kullanılan her koleksiyonun kuralı var.
// 2) Tüm depoda basit desenli secret taraması (gitleaks benzeri).
// apps/server henüz yoksa kural denetimi uyarıyla atlanır; secret taraması her zaman çalışır.
import { execFileSync } from "node:child_process";
import { existsSync, readFileSync, readdirSync, statSync } from "node:fs";
import { extname, join, relative, sep } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = join(fileURLToPath(import.meta.url), "..", "..");
const SELF = relative(ROOT, fileURLToPath(import.meta.url)).split(sep).join("/");

let errors = 0;
const warnings = [];
const fail = (msg) => {
  errors++;
  console.error(`HATA: ${msg}`);
};
const warn = (msg) => warnings.push(msg);

// ---------------------------------------------------------------- dosya listesi
function listFiles() {
  try {
    const out = execFileSync("git", ["ls-files", "-z", "--cached", "--others", "--exclude-standard"], { cwd: ROOT, maxBuffer: 256 * 1024 * 1024 });
    return out.toString("utf8").split("\0").filter(Boolean);
  } catch {
    const acc = [];
    const walk = (dir) => {
      for (const name of readdirSync(join(ROOT, dir))) {
        if (name === "node_modules" || name === ".git" || name === "dist") continue;
        const rel = dir ? `${dir}/${name}` : name;
        if (statSync(join(ROOT, rel)).isDirectory()) walk(rel);
        else acc.push(rel);
      }
    };
    walk("");
    return acc;
  }
}
const files = listFiles().filter((f) => existsSync(join(ROOT, f)) && !f.startsWith(".claude/"));
const read = (f) => readFileSync(join(ROOT, f), "utf8");

// ---------------------------------------------------------------- kural ayrıştırma
/** Yalnızca sunucunun yazabileceği yollar (herhangi bir düzeyde bu ad geçerse). */
const FIRESTORE_SERVER_ONLY = [
  "entitlements", "pearlLedger", "moderationQueue", "wallet", "purchases",
  "reports", "decisions", "sanctions", "appeals", "auditLog", "idempotency", "pairings", "parentCodes", "visits",
];
/** Storage'da yalnızca en üst düzey yol adı olarak denetlenir (pending/ ve saves/incoming sahibine açık). */
const STORAGE_SERVER_ONLY = ["snapshots", "review", "exports", "plans"];
const WRITE_METHODS = new Set(["write", "create", "update", "delete"]);

function stripComments(src) {
  return src.replace(/\/\*[\s\S]*?\*\//g, (m) => m.replace(/[^\n]/g, " ")).replace(/\/\/[^\n]*/g, "");
}

/** Basit ayrıştırıcı: match yığınını süslü parantez derinliğiyle izler, allow ifadelerini toplar. */
export function parseRules(src) {
  const text = stripComments(src);
  const stack = []; // { path, depth }
  const matches = new Set();
  const allows = [];
  let depth = 0;
  const re = /match\s+(\S+?)\s*\{(?=\s|$)|allow\s+([\w,\s]+?)\s*(?::\s*if\s+([^;]+?))?\s*;|\{|\}/g;
  let m;
  while ((m = re.exec(text))) {
    if (m[1] !== undefined) {
      depth++;
      stack.push({ path: m[1], depth });
      matches.add(fullPath(stack));
    } else if (m[2] !== undefined) {
      allows.push({
        path: fullPath(stack),
        methods: m[2].split(",").map((s) => s.trim()).filter(Boolean),
        cond: (m[3] ?? "true").trim(),
      });
    } else if (m[0] === "{") depth++;
    else {
      if (stack.length && stack[stack.length - 1].depth === depth) stack.pop();
      depth--;
    }
  }
  return { matches, allows };
}
const fullPath = (stack) => "/" + stack.map((s) => s.path.replace(/^\/|\/$/g, "")).filter(Boolean).join("/");
const segments = (p) => p.split("/").filter(Boolean).map((s) => s.replace(/^\{|\}$/g, "").replace(/=\*\*$/, ""));
const isFalse = (cond) => /^false$/.test(cond.replace(/\s+/g, ""));
const isOpenCond = (cond) => /^true$/.test(cond.replace(/[\s()]+/g, "")) || /^request\.auth\s*!=\s*null$/.test(cond.trim());

function checkRules(file, kind) {
  const { matches, allows } = parseRules(read(file));
  for (const a of allows) {
    const where = `${file}: ${a.path}`;
    const writes = a.methods.some((x) => WRITE_METHODS.has(x));
    if (/^true$/.test(a.cond.replace(/[\s()]+/g, ""))) fail(`${where}: "allow ${a.methods.join(", ")}: if true" yasak (açık erişim)`);
    else if (writes && isOpenCond(a.cond)) fail(`${where}: yazma yalnızca "oturum açık" koşuluna bağlı (açık koleksiyon)`);
    if (/\{(document|path)=\*\*\}/.test(a.path) && !isFalse(a.cond)) fail(`${where}: joker yol yalnızca "if false" olabilir`);
    const segs = segments(a.path);
    const serverOnly =
      kind === "firestore"
        ? segs.some((s) => FIRESTORE_SERVER_ONLY.includes(s))
        : STORAGE_SERVER_ONLY.includes(segs.find((s) => !["b", "o", "bucket"].includes(s) && s !== "") ?? "");
    if (serverOnly && a.methods.some((x) => WRITE_METHODS.has(x)) && !isFalse(a.cond)) {
      fail(`${where}: sunucu-yalnız yola istemci yazımı açık (${a.methods.join(", ")}: if ${a.cond})`);
    }
    if (serverOnly && a.methods.some((x) => x === "read" || x === "get" || x === "list") && !isFalse(a.cond) && !/moderator/.test(a.cond)) {
      if (segs.some((s) => ["moderationQueue", "reports", "decisions", "sanctions", "appeals", "auditLog", "review"].includes(s))) {
        fail(`${where}: moderasyon verisi okuması "moderator" talebine bağlı değil`);
      }
    }
  }
  return { matches };
}

function collectionNamesInCode(dirs) {
  const names = new Set();
  const re = /\b(?:collection|collectionGroup|doc)\s*\(\s*(?:[A-Za-z_.]+\s*,\s*)?["'`]([A-Za-z][\w-]*)(?:\/|["'`])/g;
  for (const f of files) {
    if (!dirs.some((d) => f.startsWith(d)) || ![".ts", ".js", ".mjs"].includes(extname(f)) || /\.test\.|\/(dist|lib)\//.test(f)) continue;
    const src = read(f);
    let m;
    while ((m = re.exec(src))) names.add(m[1]);
  }
  return names;
}

function runRulesAudit() {
  const hasServer = existsSync(join(ROOT, "apps/server"));
  const ruleFiles = files.filter((f) => /(^|\/)(firestore|storage)\.rules$/.test(f));
  if (!hasServer && ruleFiles.length === 0) {
    warn("apps/server yok; Güvenlik Kuralları denetimi atlandı.");
    return;
  }
  if (ruleFiles.length === 0) {
    fail("apps/server var ama firestore.rules / storage.rules bulunamadı");
    return;
  }
  const fsFile = ruleFiles.find((f) => f.endsWith("firestore.rules"));
  const stFile = ruleFiles.find((f) => f.endsWith("storage.rules"));
  if (!fsFile) fail("firestore.rules bulunamadı");
  if (!stFile) fail("storage.rules bulunamadı");
  if (fsFile) {
    const { matches } = checkRules(fsFile, "firestore");
    const known = new Set([...matches].flatMap((p) => segments(p)));
    for (const required of ["entitlements", "pearlLedger", "moderationQueue"]) {
      if (!known.has(required)) fail(`${fsFile}: "${required}" için kural yok (açıkça yazma kapalı olmalı)`);
    }
    const used = collectionNamesInCode(["apps/server/", "packages/services-firebase/"]);
    for (const c of used) if (!known.has(c)) fail(`${fsFile}: kodda kullanılan koleksiyon "${c}" için kural yok`);
    if (![...matches].some((p) => /\{(document|path)=\*\*\}/.test(p))) warn(`${fsFile}: açık varsayılan-ret (match /{document=**} ... if false) yok`);
  }
  if (stFile) checkRules(stFile, "storage");
}

// ---------------------------------------------------------------- secret taraması
const TEXT_EXT = new Set([
  ".ts", ".js", ".mjs", ".cjs", ".svelte", ".json", ".md", ".html", ".css", ".yml", ".yaml", ".env", ".rules", ".txt", ".kt", ".java", ".gradle",
  ".swift", ".plist", ".xml", ".properties", ".sh", "",
]);
const SKIP_FILE = /(^|\/)(pnpm-lock\.yaml|package-lock\.json)$|\.(png|jpg|webp|mp3|ogg|wav|ttf|woff2?|zip|jar|keystore)$/i;

const PATTERNS = [
  { name: "Google/Firebase API anahtarı", re: /AIza[0-9A-Za-z_-]{35}/ },
  { name: "özel anahtar bloğu", re: /-----BEGIN (?:RSA |EC |OPENSSH |DSA )?PRIVATE KEY-----/ },
  { name: "servis hesabı JSON", re: /"type"\s*:\s*"service_account"/ },
  { name: "AWS erişim anahtarı", re: /\bAKIA[0-9A-Z]{16}\b/ },
  { name: "GitHub belirteci", re: /\bgh[pousr]_[A-Za-z0-9]{36,}\b/ },
  { name: "Slack belirteci", re: /\bxox[baprs]-[A-Za-z0-9-]{10,}/ },
  { name: "Stripe canlı anahtar", re: /\b[sr]k_live_[A-Za-z0-9]{16,}/ },
  { name: "Anthropic/OpenAI anahtarı", re: /\bsk-(?:ant-)?[A-Za-z0-9_-]{32,}/ },
  { name: "Firebase CI belirteci", re: /\b1\/\/[0-9A-Za-z_-]{40,}/ },
  {
    name: "gömülü gizli değer",
    re: /\b(?:secret|passw(?:or)?d|api[_-]?key|private[_-]?key|auth[_-]?token)\b["']?\s*[:=]\s*["'][A-Za-z0-9/+_=-]{24,}["']/i,
    allow: /(example|placeholder|changeme|your[_-]|xxxx|test|fake|dummy|emulator)/i,
  },
];

const FORBIDDEN_FILES = [
  { re: /(^|\/)(serviceAccount|service-account|firebase-adminsdk)[^/]*\.json$/i, why: "servis hesabı anahtar dosyası" },
  { re: /(^|\/)\.env(\.(?!example|sample)[^/]+)?$/, why: ".env dosyası (yalnızca .env.example izinli)" },
  { re: /\.(pem|p12|pfx|jks)$/i, why: "özel anahtar/sertifika dosyası" },
  { re: /(^|\/)\.runtimeconfig\.json$/, why: "Functions çalışma zamanı yapılandırması" },
];

function runSecretScan() {
  let scanned = 0;
  for (const f of files) {
    if (f === SELF) continue;
    for (const ff of FORBIDDEN_FILES) if (ff.re.test(f)) fail(`${f}: ${ff.why} depoda olmamalı`);
    if (SKIP_FILE.test(f) || !TEXT_EXT.has(extname(f).toLowerCase())) continue;
    let src;
    try {
      if (statSync(join(ROOT, f)).size > 2_000_000) continue;
      src = read(f);
    } catch {
      continue;
    }
    scanned++;
    const lines = src.split("\n");
    lines.forEach((line, i) => {
      if (line.includes("gitleaks:allow")) return;
      for (const p of PATTERNS) {
        if (p.re.test(line) && !(p.allow && p.allow.test(line))) fail(`${f}:${i + 1}: olası secret (${p.name})`);
      }
    });
  }
  return scanned;
}

// ---------------------------------------------------------------- çalıştır
if (process.argv[1] === fileURLToPath(import.meta.url)) {
  runRulesAudit();
  const scanned = runSecretScan();
  for (const w of warnings) console.warn(`UYARI: ${w}`);
  if (errors > 0) {
    console.error(`check-backend-security: ${errors} sorun`);
    process.exit(1);
  }
  console.log(`check-backend-security: temiz (${scanned} dosya tarandı)`);
}
