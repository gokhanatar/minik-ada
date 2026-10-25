// run-contract-tests.mjs tarafindan emulatorun icinde cagrilir: sozlesme testlerini depo kokunde kosar.
// Senkron (SyncService) + hesap/onay + sosyal + satin alma (tel sozlesmesi) ayni emulatorde.
import { spawnSync } from "node:child_process";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const repo = join(dirname(fileURLToPath(import.meta.url)), "..", "..", "..");
const files = ["packages/services-firebase/src/sync.contract.test.ts", "packages/services-firebase/src/wire.backend.contract.test.ts"];
// Gelistirme: MINIK_CONTRACT_FILTER="SOC-W12" yalniz eslesen testleri kosar.
const filter = process.env.MINIK_CONTRACT_FILTER ? ` -t "${process.env.MINIK_CONTRACT_FILTER}"` : "";
const r = spawnSync(`pnpm exec vitest run ${files.join(" ")}${filter}`, { cwd: repo, env: process.env, stdio: "inherit", shell: true });
process.exit(r.status ?? 1);
