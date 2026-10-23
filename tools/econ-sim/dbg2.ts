import { buildCatalog } from "./src/catalog";
import { DEFAULT_CONFIG } from "./src/config";
import { loadContent } from "./src/content";
import { withContent } from "./src/sim";
import { runOnce } from "./src/runner";
import { runSeed } from "./src/rng";
const content = loadContent();
const cfg = withContent(DEFAULT_CONFIG, content);
const cat = buildCatalog(cfg, content);
const pid = process.argv[2] ?? "aktif";
const days = Number(process.argv[3] ?? 120);
const prof = cfg.profiles.find((p) => p.id === pid)!;
const pol = cfg.policies.find((p) => p.id === (process.argv[4] ?? "dengeli"))!;
const r = runOnce(cfg, cat, { profile: prof, policy: pol, days, seed: runSeed(cfg.seed, pid, 0) });
for (let d = 0; d < days; d++) {
  console.log(`d${String(d + 1).padStart(3)} AS${String(r.asByDay[d]).padStart(2)} cp${String(Math.round(r.cpByDay[d]!)).padStart(6)} h${r.hoursByDay[d]!.toFixed(1).padStart(6)} unl${String(r.unlocksByDay[d]).padStart(3)} ex${r.exhaustedByDay[d]} sess${r.sessionsByDay[d]} sk${Math.round(r.sikkeByDay[d]!)} parc${r.parcelsByDay[d]} pg${r.pagesByDay[d]} res${r.researchByDay[d]} L3:${r.l3ByDay[d]} L4:${r.l4ByDay[d]} L5:${r.l5ByDay[d]}`);
}
console.log(r.cpByChannel.map((x) => Math.round(x)).join(" "));
console.log(JSON.stringify(r.sikkeIn), JSON.stringify(r.sikkeOut));
