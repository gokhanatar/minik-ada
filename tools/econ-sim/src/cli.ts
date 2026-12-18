import { mkdirSync, writeFileSync } from "node:fs";
import { availableParallelism } from "node:os";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { evaluate } from "./alarms";
import type { Catalog } from "./catalog";
import { cloneConfig, DEFAULT_CONFIG, type SimConfig } from "./config";
import { renderJson, renderMarkdown } from "./report";
import { scenarios, simulate, type RunCounts } from "./sim";
import { staticAudit } from "./statics";

/**
 * `pnpm --filter @minik/econ-sim sim [--hizli | --tam] [--runs N] [--isci N] [--tarih YYYY-MM-DD] [--cikti folder] [--yalniz a,b]`
 * -> docs/sim/rapor-<tarih>.md + .json. Exit code: 2 if there is a red alarm (CI gate, docs/24 G7).
 */

const MODES: Record<string, (cfg: SimConfig) => RunCounts> = {
  hizli: () => ({ mc: 20, policy: 8, long: 6, maraton: 10, frozen: 3 }),
  standart: () => ({ mc: 100, policy: 40, long: 30, maraton: 50, frozen: 10 }),
  tam: (cfg) => ({ ...cfg.runs }),
};

/** Number of meaningful unlock events in the 1.0 content (the denominator of the A4 share). */
export function unlockTotal10(cfg: SimConfig, cat: Catalog): number {
  const cap = cfg.versions[0]!.asCap;
  const b10 = cat.buildings.filter((b) => b.vIx === 0);
  const levels = b10.reduce((s, b) => s + b.levels.filter((l) => l.L <= 5).length, 0);
  const parcels = cfg.parcels.filter((p) => p.total <= cfg.versions[0]!.parcelCap).length;
  const kts = cfg.milestones.filter((m) => m.total <= cfg.versions[0]!.parcelCap).length;
  const research = cat.research.filter((r) => r.vIx === 0).length;
  const recipes = cat.recipes.filter((r) => r.kind !== "process").length + cat.decor.filter((d) => d.vIx === 0 && (d.source === "as" || d.source === "request")).length;
  const pages = cat.pages.filter((p) => p.vIx === 0).length;
  const disc = cat.disc.filter((x) => x.vIx === 0).length;
  const granular = cat.granular.filter((g) => g.minCap <= cap).length;
  return granular + cap - 1 + levels + parcels + kts + research + recipes + pages + 3 + disc + 3;
}

function arg(name: string): string | undefined {
  const i = process.argv.indexOf(`--${name}`);
  return i >= 0 ? process.argv[i + 1] : undefined;
}

function today(): string {
  const d = new Date();
  const p = (n: number): string => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
}

/** `--ayar '{"as":{"lateGrowth":1.09}}'`: deep merge into the config (for experiments; permanent values live in config.ts). */
function mergeDeep(dst: Record<string, unknown>, src: Record<string, unknown>): void {
  for (const [k, v] of Object.entries(src)) {
    const cur = dst[k];
    if (v && typeof v === "object" && !Array.isArray(v) && cur && typeof cur === "object" && !Array.isArray(cur)) mergeDeep(cur as Record<string, unknown>, v as Record<string, unknown>);
    else dst[k] = v;
  }
}

async function main(): Promise<void> {
  const cfg = cloneConfig(DEFAULT_CONFIG);
  const patch = arg("ayar");
  if (patch) mergeDeep(cfg as unknown as Record<string, unknown>, JSON.parse(patch) as Record<string, unknown>);
  const seed = arg("tohum");
  if (seed) cfg.seed = Number(seed);
  const mode = process.argv.includes("--tam") ? "tam" : process.argv.includes("--hizli") ? "hizli" : "standart";
  let counts = MODES[mode]!(cfg);
  const runsArg = arg("runs");
  if (runsArg) {
    const n = Number(runsArg);
    counts = { mc: n, policy: n, long: n, maraton: n, frozen: n };
  }
  const workers = Number(arg("isci") ?? Math.max(1, Math.min(8, availableParallelism() - 1)));
  const only = arg("yalniz") ? new Set(arg("yalniz")!.split(",")) : undefined;
  const list = scenarios(cfg, counts, only);
  const date = arg("tarih") ?? today();
  const here = dirname(fileURLToPath(import.meta.url));
  const outDir = arg("cikti") ?? join(here, "..", "..", "..", "docs", "sim");
  const total = list.reduce((s, x) => s + x.runs, 0);
  process.stdout.write(`econ-sim: ${list.length} senaryo, ${total} koşu, mod ${mode}, ${workers} işçi\n`);
  let lastPct = -1;
  const sim = await simulate(cfg, list, {
    workers,
    onProgress: (done, all) => {
      const p = Math.floor((done / all) * 20);
      if (p !== lastPct) {
        lastPct = p;
        process.stdout.write(`  ${done}/${all}\n`);
      }
    },
  });
  const run = sim.cfg;
  const statics = staticAudit(run, sim.cat, sim.content);
  const alarms = evaluate({ cfg: run, cat: sim.cat, aggs: sim.aggs, statics, harvestOnly: sim.harvestOnly, unlockTotal10: unlockTotal10(run, sim.cat) });
  const runs = Object.fromEntries(list.map((s) => [s.key, s.runs]));
  const inp = { cfg: run, date, aggs: sim.aggs, alarms, statics, harvestOnly: sim.harvestOnly, runs, elapsedMs: sim.elapsedMs, contentVersion: sim.content.version, workers, mode };
  mkdirSync(outDir, { recursive: true });
  const md = join(outDir, `rapor-${date}.md`);
  const js = join(outDir, `rapor-${date}.json`);
  writeFileSync(md, renderMarkdown(inp) + "\n", "utf8");
  writeFileSync(js, JSON.stringify(renderJson(inp), (_, v) => (typeof v === "number" && !Number.isFinite(v) ? null : v), 1) + "\n", "utf8");
  const red = alarms.filter((a) => a.durum === "kirmizi");
  process.stdout.write(`rapor: ${md}\njson: ${js}\n`);
  for (const a of alarms) process.stdout.write(`  ${a.code.padEnd(4)} ${a.durum.padEnd(10)} ${a.ad}\n`);
  process.stdout.write(`${red.length} kırmızı alarm (${(sim.elapsedMs / 1000).toFixed(1)} sn)\n`);
  if (process.argv.includes("--kapi")) process.exitCode = red.length > 0 ? 2 : 0;
}

main().catch((e: unknown) => {
  process.stderr.write(`${e instanceof Error ? (e.stack ?? e.message) : String(e)}\n`);
  process.exitCode = 1;
});
