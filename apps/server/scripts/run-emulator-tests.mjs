// Rules tests with the emulator suite: `pnpm --filter @minik/server test:emulator`.
// Requires Java 21+ (Firestore/Storage emulator). If missing, the Android Studio JBR is tried. NEVER CONNECTS TO A REAL PROJECT:
// the project ID is `minik-test` (emulator only); the network is used only for the emulator jar download.
import { spawnSync } from "node:child_process";
import { existsSync } from "node:fs";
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

const env = { ...process.env };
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
  console.error("Java 21+ bulunamadi. JAVA_HOME ayarla (ornek: D:/install/android-studio/jbr). Emulator testleri atlandi.");
  process.exit(2);
}
if (chosen !== "java") {
  const home = dirname(dirname(chosen));
  env.JAVA_HOME = home;
  env.PATH = `${join(home, "bin")}${process.platform === "win32" ? ";" : ":"}${env.PATH}`;
}

const bin = join(root, "node_modules", ".bin", process.platform === "win32" ? "firebase.cmd" : "firebase");
// The path may contain spaces (Windows): a single command string, every part quoted.
const q = (x) => `"${x}"`;
const inner = "pnpm exec vitest run -c vitest.emulator.config.ts";
const cmd = [q(bin), "emulators:exec", "--only", "firestore,storage", "--project", "minik-test", "--config", "firebase.json", q(inner)].join(" ");
const r = spawnSync(cmd, { cwd: root, env: emulatorEnv(env, { bin, cwd: root, only: ["firestore", "storage"] }), stdio: "inherit", shell: true });
process.exit(r.status ?? 1);
