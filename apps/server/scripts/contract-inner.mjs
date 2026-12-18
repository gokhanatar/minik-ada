// Called inside the emulator by run-contract-tests.mjs: runs the contract tests at the repo root.
// Sync (SyncService) + account/consent + social + purchases (wire contract) on the same emulator.
import { spawnSync } from "node:child_process";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const repo = join(dirname(fileURLToPath(import.meta.url)), "..", "..", "..");
const files = ["packages/services-firebase/src/sync.contract.test.ts", "packages/services-firebase/src/wire.backend.contract.test.ts"];
// Development: MINIK_CONTRACT_FILTER="SOC-W12" runs only matching tests.
const filter = process.env.MINIK_CONTRACT_FILTER ? ` -t "${process.env.MINIK_CONTRACT_FILTER}"` : "";
const r = spawnSync(`pnpm exec vitest run ${files.join(" ")}${filter}`, { cwd: repo, env: process.env, stdio: "inherit", shell: true });
process.exit(r.status ?? 1);
