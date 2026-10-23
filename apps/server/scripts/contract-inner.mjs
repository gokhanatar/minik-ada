// run-contract-tests.mjs tarafindan emulatorun icinde cagrilir: sozlesme testini depo kokunde kosar.
import { spawnSync } from "node:child_process";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const repo = join(dirname(fileURLToPath(import.meta.url)), "..", "..", "..");
const r = spawnSync("pnpm exec vitest run packages/services-firebase/src/sync.contract.test.ts", { cwd: repo, env: process.env, stdio: "inherit", shell: true });
process.exit(r.status ?? 1);
