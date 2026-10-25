// Cevrim ici katman e2e (B3), yerel emulatorle: `pnpm --filter @minik/server test:e2e-online`.
// Tarayici (Playwright) -> oyun (VITE_ONLINE=1, VITE_FIREBASE_EMULATOR=1) -> Auth+Functions+Firestore+Storage emulatoru.
// "Obur taraf" hesaplari yerel aktor sunucusundan (packages/services-firebase/src/testing/e2e-actors.ts) kurulur.
// GERCEK PROJEYE BAGLANMAZ (proje `demo-minik`, deploy yok). Java 21+ gerekir.
import { spawnSync } from "node:child_process";
import { existsSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { emulatorEnv } from "./emulator-env.mjs";

const here = dirname(fileURLToPath(import.meta.url));
const root = join(here, "..");

function javaMajor(javaBin) {
  const r = spawnSync(javaBin, ["-version"], { encoding: "utf8" });
  const m = /version "(\d+)/.exec((r.stderr ?? "") + (r.stdout ?? ""));
  return m ? Number(m[1]) : 0;
}

const env = { ...process.env, MINIK_FIREBASE_EMULATOR: "1", MINIK_FIREBASE_PROJECT: "demo-minik", NO_UPDATE_NOTIFIER: "1", CI: "true", FUNCTIONS_DISCOVERY_TIMEOUT: "120" };
const candidates = [env.JAVA_HOME ? join(env.JAVA_HOME, "bin", "java") : "java", "D:/install/android-studio/jbr/bin/java"];
let chosen = null;
for (const c of candidates) {
  if (c !== "java" && !existsSync(c) && !existsSync(c + ".exe")) continue;
  if (javaMajor(c) >= 21) {
    chosen = c;
    break;
  }
}
if (!chosen) {
  console.error("Java 21+ bulunamadi. JAVA_HOME ayarla. Cevrim ici e2e atlandi.");
  process.exit(2);
}
if (chosen !== "java") {
  const home = dirname(dirname(chosen));
  env.JAVA_HOME = home;
  env.PATH = `${join(home, "bin")}${process.platform === "win32" ? ";" : ":"}${env.PATH}`;
}

// Emulatorun istedigi parametre/gizli degerler: yalniz sahte test degerleri (gitignore'da; depoya girmez). `run-contract-tests.mjs` ile ayni.
writeFileSync(
  join(root, "functions", ".env.demo-minik"),
  ["MINIK_BUNDLE_ID=app.minik.test", "MINIK_ANDROID_PACKAGE=app.minik.test", "MINIK_APPLE_ISSUER_ID=test-issuer", "MINIK_APPLE_KEY_ID=test-key", `MINIK_APPLE_ROOT_SHA256=${"00".repeat(32)}`, "MINIK_APPLE_ENV=sandbox", "MINIK_EMULATOR_FAKE_STORE=1", ""].join(String.fromCharCode(10)),
);
writeFileSync(join(root, "functions", ".secret.local"), ["MINIK_APPLE_PRIVATE_KEY=test", "MINIK_CONSENT_WEBHOOK_SECRET=test-webhook", "MINIK_DELETE_LINK_SECRET=test-delete", ""].join(String.fromCharCode(10)));

const q = (x) => `"${x}"`;
const build = spawnSync("node scripts/build-functions.mjs", { cwd: root, env, stdio: "inherit", shell: true });
if (build.status !== 0) process.exit(build.status ?? 1);

const bin = join(root, "node_modules", ".bin", process.platform === "win32" ? "firebase.cmd" : "firebase");
// Emulator icinde: Playwright (cevrim ici yapilandirmasi) `MINIK_FIREBASE_EMULATOR=1` ile aktor sunucusunu da baslatir.
// Gelistirme: MINIK_E2E_GREP="yedek" yalniz eslesen senaryolari kosar (bosluk/tirnak sorunu olmasin diye ortam degiskeniyle).
const inner = "pnpm --filter @minik/game exec playwright test -c playwright.online.config.ts";
const full = [q(bin), "emulators:exec", "--only", "auth,functions,firestore,storage", "--project", "demo-minik", "--config", "firebase.json", q(inner)].join(" ");
const emuEnv = emulatorEnv(env, { bin, cwd: root, only: ["firestore", "storage"] });
const r = spawnSync(full, { cwd: root, env: emuEnv, stdio: "inherit", shell: true });
process.exit(r.status ?? 1);
