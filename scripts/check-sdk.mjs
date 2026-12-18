#!/usr/bin/env node
// Checks that the dependency tree has no analytics / ads / crash reporting SDK (K12, docs/42, docs/64 O-10).
// Scope: only what goes into the apps/game production bundle (transitive closure from the lock file, source imports, native projects).
import { readFileSync, readdirSync, existsSync, statSync } from "node:fs";
import { dirname, join, relative } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");

const BANNED = [
  "firebase", "crashlytics", "sentry", "posthog", "amplitude", "mixpanel", "segment", "bugsnag", "datadog", "newrelic",
  "appsflyer", "adjust", "singular", "branch-sdk", "flurry", "onesignal", "braze", "clevertap", "instabug", "raygun", "rollbar", "logrocket", "fullstory", "hotjar", "heap-analytics",
  "admob", "google-mobile-ads", "play-services-ads", "applovin", "unity-ads", "unityads", "ironsource", "mopub", "chartboost", "vungle", "adcolony", "startapp", "inmobi", "pangle",
  "facebook", "fbsdk", "react-native-fbsdk", "google-analytics", "gtag", "ga4", "googletagmanager", "play-services-analytics", "play-services-measurement", "appcenter", "capacitor-firebase",
];

// Name component must be an exact match bounded by separators (/ @ . _ -): does not catch accidental substrings.
const re = new RegExp(`(^|[/@._-])(${BANNED.join("|")})($|[/@._-])`, "i");
// Known harmless names (with justification) are written here.
const ALLOW = new Set([]);

const hits = [];
const flag = (where, name) => {
  if (ALLOW.has(name)) return;
  if (re.test(name)) hits.push(`${where}: ${name}`);
};

// Production bundle = apps/game and the packages it links from the workspace via dependencies (transitive).
// The online layer (apps/server, packages/services-firebase) is installed in 1.0 but off and not deployed;
// so it is excluded from the check. But it is separately verified that apps/game does not depend on or import them.
const EXCLUDED = ["apps/server", "packages/services-firebase"];
const isExcluded = (p) => EXCLUDED.some((e) => p === e || p.startsWith(e + "/"));

const lockText = existsSync(join(root, "pnpm-lock.yaml")) ? readFileSync(join(root, "pnpm-lock.yaml"), "utf8").split(/\r?\n/) : [];
const unq = (x) => x.replace(/^'|'$/g, "");

// Lock file: importers and snapshots sections.
const importers = {}; // path -> { name: version } (only dependencies + optionalDependencies)
const snapshots = {}; // "name@version" -> { name: version }
{
  let sect = "";
  let cur = null;
  let group = "";
  let depName = "";
  for (const line of lockText) {
    if (/^[a-z]/.test(line)) {
      sect = line.replace(":", "").trim();
      cur = null;
      continue;
    }
    if (sect === "importers") {
      let m;
      if ((m = /^ {2}(\S.*):$/.exec(line))) {
        cur = importers[unq(m[1])] = {};
        group = "";
      } else if ((m = /^ {4}(\w+):$/.exec(line))) group = m[1];
      else if ((m = /^ {6}(\S.*):$/.exec(line))) depName = unq(m[1]);
      else if ((m = /^ {8}version: (.+)$/.exec(line)) && cur && (group === "dependencies" || group === "optionalDependencies")) cur[depName] = m[1];
    } else if (sect === "snapshots") {
      let m;
      if ((m = /^ {2}(\S.*):( \{\})?$/.exec(line))) {
        cur = snapshots[unq(m[1])] = {};
        group = "";
      } else if ((m = /^ {4}(\w+):$/.exec(line))) group = m[1];
      else if ((m = /^ {6}(\S.*): (\S+)$/.exec(line)) && cur && (group === "dependencies" || group === "optionalDependencies")) cur[unq(m[1])] = m[2];
    }
  }
}

// Production closure: workspace paths and lock packages.
const prodWorkspaces = new Set();
const prodPackages = new Map(); // "name@version" -> source
const queue = ["apps/game"];
const snapQueue = [];
while (queue.length) {
  const w = queue.pop();
  if (prodWorkspaces.has(w)) continue;
  prodWorkspaces.add(w);
  for (const [name, ver] of Object.entries(importers[w] ?? {})) {
    if (ver.startsWith("link:")) {
      const target = join(w, ver.slice(5)).split("\\").join("/").replace(/\/+$/, "");
      const norm = target.split("/").reduce((a, seg) => (seg === ".." ? (a.pop(), a) : seg === "." ? a : (a.push(seg), a)), []).join("/");
      if (isExcluded(norm)) hits.push(`apps/game üretim kapanışı hariç tutulan katmana bağlı: ${w} -> ${norm}`);
      else queue.push(norm);
    } else {
      flag(`${w} (kilit)`, name);
      snapQueue.push(`${name}@${ver}`);
    }
  }
}
if (!importers["apps/game"]) hits.push("pnpm-lock.yaml: apps/game kaydı okunamadı; ayrıştırıcı kırık olabilir");
while (snapQueue.length) {
  const key = snapQueue.pop();
  if (prodPackages.has(key)) continue;
  prodPackages.set(key, true);
  const deps = snapshots[key];
  if (!deps) continue;
  for (const [name, ver] of Object.entries(deps)) {
    flag(`${key} (geçişli)`, name);
    snapQueue.push(`${name}@${ver}`);
  }
}

function walk(dir, out) {
  for (const n of readdirSync(dir)) {
    if (["node_modules", ".git", ".claude", "dist", "build", "Pods", ".gradle", "e2e-results"].includes(n)) continue;
    const p = join(dir, n);
    if (statSync(p).isDirectory()) walk(p, out);
    else out.push(p);
  }
  return out;
}

const IMPORT_RE = /(?:from\s+|import\s*\(\s*|require\s*\(\s*|import\s+)["']([^"']+)["']/g;
for (const f of walk(root, [])) {
  const rel = relative(root, f).split("\\").join("/");
  if (isExcluded(rel)) continue;
  const owner = /^(apps|packages)\/[^/]+/.exec(rel)?.[0];
  const inProd = owner !== undefined && prodWorkspaces.has(owner);
  // 2) package.json declarations of production workspaces.
  if (inProd && /^(apps|packages)\/[^/]+\/package\.json$/.test(rel)) {
    const j = JSON.parse(readFileSync(f, "utf8"));
    for (const k of ["dependencies", "optionalDependencies", "peerDependencies"]) {
      for (const [n, v] of Object.entries(j[k] ?? {})) {
        flag(rel, n);
        if (isExcluded(n.replace("@minik/", "packages/")) || /services-firebase|@minik\/server/.test(n) || String(v).includes("services-firebase")) hits.push(`${rel}: hariç tutulan çevrimiçi katmana bağımlılık: ${n}`);
      }
    }
  }
  // 3) Native projects: Gradle, SPM, Podfile, manifest (apps/game).
  if (inProd && /(^|\/)(build\.gradle(\.kts)?|settings\.gradle(\.kts)?|variables\.gradle|Package\.swift|Podfile|AndroidManifest\.xml)$/.test(rel)) {
    const text = readFileSync(f, "utf8");
    for (const token of text.match(/[A-Za-z0-9_.@/:-]{4,}/g) ?? []) {
      // The AD_ID permission may appear in the manifest only with the removal marker (tools:node="remove").
      if (token === "com.google.android.gms.permission.AD_ID" && /tools:node="remove"/.test(text)) continue;
      flag(rel, token);
    }
  }
  // 4) Source imports: forbidden SDK or excluded layer (apps/game and production packages; tests not included).
  if (inProd && /\.(ts|svelte|js|mjs)$/.test(rel) && !/\.test\.ts$|\/e2e\/|\/scripts\//.test(rel)) {
    const text = readFileSync(f, "utf8");
    for (const m of text.matchAll(IMPORT_RE)) {
      const spec = m[1];
      // Dynamic loading region inside features/online: depcruise enforces only the dynamic import; it is tree-shaken from the default build.
      const dynZone = /^apps\/game\/src\/features\/online\/(compose|config|qr|sources|host|parent-identity)\.ts$/.test(rel.replace(/\\/g, "/"));
      if (!dynZone && /services-firebase|apps\/server|@minik\/server/.test(spec)) hits.push(`${rel}: hariç tutulan çevrimiçi katmanı içe aktarıyor: ${spec}`);
      else if (!spec.startsWith(".")) flag(rel, spec);
    }
  }
}
console.log(`check-sdk: üretim kapanışı ${prodWorkspaces.size} çalışma alanı paketi, ${prodPackages.size} kilit paketi`);

if (hits.length) {
  console.error(`check-sdk: yasaklı analitik/reklam/çökme SDK'sı bulundu (${hits.length}):`);
  for (const h of [...new Set(hits)]) console.error("  " + h);
  process.exit(1);
}
console.log("check-sdk: temiz (analitik, reklam ve çökme SDK'sı yok)");
