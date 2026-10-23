// Emulator alt sureci icin ortam. Emulatorler yalniz yerel (127.0.0.1) konusur; dis ag gerekmez.
//
// Sorun (vekil sunuculu ortam, ornek: bulut oturumu): firebase-tools `apiv2` istemcisi HTTPS_PROXY/HTTP_PROXY
// varsa HER istegi vekile gonderir ve NO_PROXY'yi dikkate almaz. Emulatorler arasi yerel istekler
// (ornek: Functions -> Firestore tetikleyici kaydi) vekile gider; vekil reddeder ("request blocked",
// "socket hang up"), emulator kapanir. Ayrica JAVA_TOOL_OPTIONS varsa JVM stderr'e "Picked up ..." yazar;
// Storage kural calisma zamani bunu hata sayar ve kurallar degerlendirilemez.
//
// Cozum: jar indirmesi (tek dis ag isi) gerekiyorsa once vekille yapilir; emulatorun kendisi vekilsiz ve
// JAVA_TOOL_OPTIONS olmadan kosar.
import { spawnSync } from "node:child_process";
import { existsSync, readdirSync } from "node:fs";
import { homedir } from "node:os";
import { join } from "node:path";

const PROXY_VARS = ["HTTPS_PROXY", "https_proxy", "HTTP_PROXY", "http_proxy", "ALL_PROXY", "all_proxy"];
const JARS = { firestore: "cloud-firestore-emulator-", storage: "cloud-storage-rules-runtime-" };

function hasJar(prefix) {
  const dir = join(homedir(), ".cache", "firebase", "emulators");
  return existsSync(dir) && readdirSync(dir).some((f) => f.startsWith(prefix) && f.endsWith(".jar"));
}

/**
 * @param {NodeJS.ProcessEnv} env  temel ortam (Java ayarlari yapilmis)
 * @param {{ bin: string; cwd: string; only: string[] }} o  firebase ikilisi, calisma klasoru, emulatorler
 * @returns {NodeJS.ProcessEnv} emulator icin ortam
 */
export function emulatorEnv(env, o) {
  const proxied = PROXY_VARS.some((k) => env[k]);
  if (proxied) {
    for (const name of o.only) {
      const prefix = JARS[name];
      if (!prefix || hasJar(prefix)) continue;
      const r = spawnSync(`"${o.bin}" setup:emulators:${name}`, { cwd: o.cwd, env, stdio: "inherit", shell: true });
      if (r.status !== 0) process.exit(r.status ?? 1);
    }
  }
  const out = { ...env };
  for (const k of PROXY_VARS) delete out[k];
  delete out.JAVA_TOOL_OPTIONS;
  const local = "localhost,127.0.0.1,::1";
  out.NO_PROXY = out.NO_PROXY ? `${local},${out.NO_PROXY}` : local;
  out.no_proxy = out.NO_PROXY;
  return out;
}
