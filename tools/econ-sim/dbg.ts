import { buildCatalog } from "./src/catalog";
import { DEFAULT_CONFIG } from "./src/config";
import { loadContent } from "./src/content";
import { createState } from "./src/state";
import { step } from "./src/policy";
import { withContent } from "./src/sim";
const content = loadContent();
const cfg = withContent(DEFAULT_CONFIG, content);
const cat = buildCatalog(cfg, content);
const prof = cfg.profiles.find((p) => p.id === "yeni")!;
const pol = cfg.policies.find((p) => p.id === "dengeli")!;
const s = createState(cfg, cat, pol, prof, Number(process.argv[2] ?? 7));
s.trace = [];
const until = Number(process.argv[3] ?? 600);
let lastAs = 1;
while (s.t < until) {
  const n = s.trace.length;
  const cp0 = s.cp;
  step(s);
  const last = s.trace[s.trace.length - 1] ?? "";
  console.log(`${s.t.toFixed(0).padStart(5)}s AS${s.as} cp${s.cp}(+${s.cp - cp0}) sk${s.sikke} ep${s.ep} ${last.slice(0, 60)}`);
}
