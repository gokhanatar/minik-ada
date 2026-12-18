// Environment for the emulator subprocess. The emulators talk only locally (127.0.0.1); no external network needed.
//
// Problem (proxied environment, e.g. a cloud session): for the firebase-tools `apiv2` client, if HTTPS_PROXY/HTTP_PROXY
// is set, it sends EVERY request to the proxy and ignores NO_PROXY. Local requests between emulators
// (e.g. Functions -> Firestore trigger registration) go to the proxy; the proxy rejects them ("request blocked",
// "socket hang up"), the emulator shuts down. Also, if JAVA_TOOL_OPTIONS is set, the JVM writes "Picked up ..." to stderr;
// the Storage rules runtime treats this as an error and the rules cannot be evaluated.
//
// Fix: if the jar download (the only external network task) is needed, do it first through the proxy; the emulator itself runs without a proxy and
// runs without JAVA_TOOL_OPTIONS.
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
 * @param {NodeJS.ProcessEnv} env  base environment (Java settings applied)
 * @param {{ bin: string; cwd: string; only: string[] }} o  firebase binary, working directory, emulators
 * @returns {NodeJS.ProcessEnv} environment for the emulator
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
