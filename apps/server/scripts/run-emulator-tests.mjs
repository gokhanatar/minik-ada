// Emulator suite ile kural testleri: `pnpm --filter @minik/server test:emulator`.
// Java 21+ gerekir (Firestore/Storage emulatoru). Yoksa Android Studio JBR denenir. GERCEK PROJEYE BAGLANMAZ:
// proje kimligi `minik-test` (yalnizca emulator), ag yalnizca emulator jar indirmesi icindir.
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
// Yolda bosluk olabilir (Windows): tek komut dizesi, her parca tirnakli.
const q = (x) => `"${x}"`;
const inner = "pnpm exec vitest run -c vitest.emulator.config.ts";
const cmd = [q(bin), "emulators:exec", "--only", "firestore,storage", "--project", "minik-test", "--config", "firebase.json", q(inner)].join(" ");
const r = spawnSync(cmd, { cwd: root, env: emulatorEnv(env, { bin, cwd: root, only: ["firestore", "storage"] }), stdio: "inherit", shell: true });
process.exit(r.status ?? 1);
