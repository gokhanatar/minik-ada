// Full verification: runs all gates in order, prints only a short summary.
// Usage: node scripts/verify-all.mjs [--push]  (--push: pushes to origin/master if all are green)
import { spawnSync } from "node:child_process";

const steps = [
  ["install", "pnpm install --prefer-offline"],
  ["content", "pnpm content:build"],
  ["typecheck", "pnpm typecheck"],
  ["test", "pnpm test -- --testTimeout=300000 --hookTimeout=300000 --maxWorkers=" + (process.env.VITEST_MAX_WORKERS ?? 3)],
  ["lint", "pnpm lint"],
  ["i18n", "pnpm i18n:check"],
  ["scope", "node scripts/check-scope.mjs"],
  ["sdk", "node scripts/check-sdk.mjs"],
  ["security", "node scripts/check-backend-security.mjs"],
];

const pick = (out, re) => out.split("\n").filter((l) => re.test(l)).slice(0, 8);
let ok = true;
for (const [name, cmd] of steps) {
  const r = spawnSync(cmd, { shell: true, encoding: "utf8", maxBuffer: 1 << 28 });
  const out = `${r.stdout ?? ""}\n${r.stderr ?? ""}`;
  const pass = r.status === 0;
  ok &&= pass;
  const detail =
    name === "test" ? pick(out, /Test Files|Tests |FAIL/) : pass ? [] : pick(out, /error|Error|FAIL|hata|sorun|violation|V-[A-Z]/);
  console.log(`${pass ? "OK  " : "FAIL"} ${name}${detail.length ? "\n  " + detail.join("\n  ") : ""}`);
}
console.log(ok ? "VERIFY: GREEN" : "VERIFY: RED");
if (ok && process.argv.includes("--push")) {
  const p = spawnSync("git push -q origin master", { shell: true, encoding: "utf8" });
  console.log(p.status === 0 ? "PUSH: OK" : `PUSH: FAIL ${p.stderr}`);
}
process.exit(ok ? 0 : 1);
