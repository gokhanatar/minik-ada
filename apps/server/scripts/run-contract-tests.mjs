// Contract test of the client (packages/services-firebase) + server functions, with the local emulator:
// `pnpm --filter @minik/server test:contract`. NEVER CONNECTS TO A REAL PROJECT (project `demo-minik`, no deploy).
// First the functions are bundled (build:functions), then the Auth+Functions+Firestore+Storage emulator starts up
// and the contract test runs with `MINIK_FIREBASE_EMULATOR=1`. Requires Java 21+.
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
  console.error("Java 21+ bulunamadi. JAVA_HOME ayarla. Sozlesme testi atlandi.");
  process.exit(2);
}
if (chosen !== "java") {
  const home = dirname(dirname(chosen));
  env.JAVA_HOME = home;
  env.PATH = `${join(home, "bin")}${process.platform === "win32" ? ";" : ":"}${env.PATH}`;
}

// Parameter/secret values the emulator asks for: fake test values only (gitignored; never committed).
writeFileSync(
  join(root, "functions", ".env.demo-minik"),
  ["MINIK_BUNDLE_ID=app.minik.test", "MINIK_ANDROID_PACKAGE=app.minik.test", "MINIK_APPLE_ISSUER_ID=test-issuer", "MINIK_APPLE_KEY_ID=test-key", `MINIK_APPLE_ROOT_SHA256=${"00".repeat(32)}`, "MINIK_APPLE_ENV=sandbox", "MINIK_EMULATOR_FAKE_STORE=1", ""].join(String.fromCharCode(10)),
);
writeFileSync(join(root, "functions", ".secret.local"), ["MINIK_APPLE_PRIVATE_KEY=test", "MINIK_CONSENT_WEBHOOK_SECRET=test-webhook", "MINIK_DELETE_LINK_SECRET=test-delete", ""].join(String.fromCharCode(10)));

const q = (x) => `"${x}"`;
const build = spawnSync("node scripts/build-functions.mjs", { cwd: root, env, stdio: "inherit", shell: true });
if (build.status !== 0) process.exit(build.status ?? 1);

const bin = join(root, "node_modules", ".bin", process.platform === "win32" ? "firebase.cmd" : "firebase");
const inner = "node scripts/contract-inner.mjs";
const full = [q(bin), "emulators:exec", "--only", "auth,functions,firestore,storage", "--project", "demo-minik", "--config", "firebase.json", q(inner)].join(" ");
const emuEnv = emulatorEnv(env, { bin, cwd: root, only: ["firestore", "storage"] });
const r = spawnSync(full, { cwd: root, env: emuEnv, stdio: "inherit", shell: true });
process.exit(r.status ?? 1);
