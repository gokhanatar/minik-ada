// Ajan çalışma klasörleri: oluşturur (yoksa) ve bağımlılıkları SIRAYLA kurar (paralel pnpm kurulumu ortak depoda takılır).
// Kullanım: node scripts/agent-worktree.mjs <klasör>:<dal>[:<taban>] ...   (taban varsayılanı master)
import { existsSync } from "node:fs";
import { spawnSync } from "node:child_process";

const run = (cmd, cwd) => spawnSync(cmd, { shell: true, cwd, encoding: "utf8" });
for (const arg of process.argv.slice(2)) {
  const [dir, branch, base = "master"] = arg.split(":");
  const path = `.claude/worktrees/${dir}`;
  if (!existsSync(path)) {
    const r = run(`git worktree add -q -B ${branch} ${path} ${base}`);
    if (r.status !== 0) {
      console.log(`FAIL ${dir}: ${r.stderr.trim()}`);
      continue;
    }
  }
  const i = run("pnpm install --prefer-offline", path);
  const ok = existsSync(`${path}/node_modules/.bin/vitest`);
  console.log(`${ok && i.status === 0 ? "OK  " : "FAIL"} ${dir} (${branch})`);
}
