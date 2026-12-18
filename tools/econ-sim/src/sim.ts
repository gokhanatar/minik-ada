import { fork } from "node:child_process";
import { fileURLToPath } from "node:url";
import { cloneConfig, type SimConfig } from "./config";
import { buildCatalog, type Catalog } from "./catalog";
import { loadContent, type SimContent } from "./content";
import { aggregate, type Agg } from "./metrics";
import { runSeed } from "./rng";
import { harvestOnlyCheck, runOnce, type RunResult } from "./runner";

/**
 * Run matrix (docs/24 §3.12): 5 profiles x balanced policy, 180-day Monte Carlo; the other policies on the active
 * profile, marathon, long horizon (active 730, casual 1,825 days) and a frozen run with 1.0 content only.
 * Results are merged in run order: the number of workers does not change the result.
 */

export interface Scenario {
  key: string;
  profile: string;
  policy: string;
  days: number;
  runs: number;
  /** The same label gives the same random sequence (shared for the paying/non-paying comparison). */
  seedTag: string;
  frozen?: boolean;
  eventDay0?: boolean;
  minute?: boolean;
}

export interface RunCounts {
  mc: number;
  policy: number;
  long: number;
  maraton: number;
  frozen: number;
}

export function scenarios(cfg: SimConfig, n: RunCounts, only?: Set<string>): Scenario[] {
  const H = cfg.horizon;
  const list: Scenario[] = [
    { key: "yeni", profile: "yeni", policy: "dengeli", days: 1, runs: n.mc, seedTag: "yeni", minute: true },
    { key: "gundelik", profile: "gundelik", policy: "dengeli", days: H.mc, runs: n.mc, seedTag: "gundelik" },
    { key: "aktif", profile: "aktif", policy: "dengeli", days: H.mc, runs: n.mc, seedTag: "aktif" },
    { key: "odeyen", profile: "odeyen", policy: "dengeli", days: H.mc, runs: n.mc, seedTag: "aktif-odeme" },
    { key: "odemeyen", profile: "odemeyen", policy: "dengeli", days: H.mc, runs: n.mc, seedTag: "aktif-odeme" },
    ...["dekorator", "insaatci", "koleksiyoncu", "eniyileyici", "minimal", "gorevsiz"].map((p) => ({ key: `pol:${p}`, profile: "aktif", policy: p, days: H.mc, runs: n.policy, seedTag: `pol-${p}` })),
    { key: "maraton", profile: "maraton", policy: "eniyileyici", days: 1, runs: n.maraton, seedTag: "maraton" },
    { key: "maraton:etkinlik", profile: "maraton", policy: "eniyileyici", days: 1, runs: n.maraton, seedTag: "maraton-ev", eventDay0: true },
    { key: "uzun:aktif", profile: "aktif", policy: "dengeli", days: H.aktifLong, runs: n.long, seedTag: "uzun-aktif" },
    { key: "uzun:gundelik", profile: "gundelik", policy: "dengeli", days: H.gundelikLong, runs: n.long, seedTag: "uzun-gundelik" },
    { key: "uzun:gundelik30", profile: "gundelik30", policy: "dengeli", days: H.gundelikLong, runs: Math.max(1, Math.ceil(n.long / 2)), seedTag: "uzun-gundelik30" },
    { key: "donuk:dengeli", profile: "aktif", policy: "dengeli", days: H.frozen, runs: n.frozen, seedTag: "donuk-dengeli", frozen: true },
    { key: "donuk:insaatci", profile: "aktif", policy: "insaatci", days: H.frozen, runs: n.frozen, seedTag: "donuk-insaatci", frozen: true },
  ];
  return list.filter((s) => s.runs > 0 && (!only || only.has(s.key)));
}

/** Config that starts the event on day 0 (A14 marathon check). */
function configFor(cfg: SimConfig, sc: Scenario): SimConfig {
  if (!sc.eventDay0) return cfg;
  const c = cloneConfig(cfg);
  c.event.startDay = 0;
  return c;
}

export function runTask(cfg: SimConfig, cat: Catalog, catEvent: Catalog | null, sc: Scenario, run: number): RunResult {
  const profile = cfg.profiles.find((p) => p.id === sc.profile);
  const policy = cfg.policies.find((p) => p.id === sc.policy);
  if (!profile || !policy) throw new Error(`bilinmeyen profil/politika: ${sc.profile}/${sc.policy}`);
  const c = configFor(cfg, sc);
  return runOnce(c, sc.eventDay0 && catEvent ? catEvent : cat, { profile, policy, days: sc.days, seed: runSeed(cfg.seed, sc.seedTag, run), frozen: sc.frozen ?? false, minuteSamples: sc.minute ?? false });
}

export interface SimOutput {
  aggs: Record<string, Agg>;
  runs: Record<string, RunResult[]>;
  harvestOnly: { initial: number; harvested: number; factor: number };
  cat: Catalog;
  content: SimContent;
  /** The config used in runs, merged with content. */
  cfg: SimConfig;
  elapsedMs: number;
}

export interface SimOptions {
  workers?: number;
  keepRuns?: boolean;
  onProgress?: (done: number, total: number) => void;
}

/** Thresholds of achievements defined in content take precedence over the config (docs/26 §3.6). */
export function withContent(base: SimConfig, content: SimContent): SimConfig {
  if (!base.useContent) return base;
  const cfg = cloneConfig(base);
  for (const a of cfg.achievements) {
    const c = a.content ? content.achievements.find((x) => x.id === a.content) : undefined;
    if (c && c.tiers.length === a.tiers.length) a.tiers = c.tiers;
  }
  return cfg;
}

export async function simulate(base: SimConfig, list: Scenario[], opt: SimOptions = {}): Promise<SimOutput> {
  const t0 = Date.now();
  const content = loadContent();
  const cfg = withContent(base, content);
  const cat = buildCatalog(cfg, content);
  const catEvent = list.some((s) => s.eventDay0) ? buildCatalog(configFor(cfg, { ...list[0]!, eventDay0: true }), content) : null;
  const tasks: { s: number; run: number }[] = [];
  list.forEach((sc, s) => {
    for (let run = 0; run < sc.runs; run++) tasks.push({ s, run });
  });
  // Dispatch long runs first (load balancing).
  tasks.sort((a, b) => list[b.s]!.days - list[a.s]!.days || a.s - b.s || a.run - b.run);
  const results: RunResult[][] = list.map((sc) => new Array<RunResult>(sc.runs));
  let done = 0;
  const workers = Math.max(1, Math.min(opt.workers ?? 1, tasks.length));
  if (workers <= 1) {
    for (const t of tasks) {
      results[t.s]![t.run] = runTask(cfg, cat, catEvent, list[t.s]!, t.run);
      opt.onProgress?.(++done, tasks.length);
    }
  } else {
    await new Promise<void>((resolve, reject) => {
      const file = fileURLToPath(new URL("./worker.ts", import.meta.url));
      let next = 0;
      let alive = workers;
      for (let w = 0; w < workers; w++) {
        const child = fork(file, [], { serialization: "advanced", execArgv: process.execArgv });
        const feed = (): void => {
          if (next >= tasks.length) {
            child.send({ type: "bitir" });
            return;
          }
          const t = tasks[next++]!;
          child.send({ type: "kos", s: t.s, run: t.run });
        };
        child.on("message", (m: { type: string; s?: number; run?: number; result?: RunResult; error?: string }) => {
          if (m.type === "hazir") feed();
          else if (m.type === "sonuc" && m.s !== undefined && m.run !== undefined && m.result) {
            results[m.s]![m.run] = m.result;
            opt.onProgress?.(++done, tasks.length);
            feed();
          } else if (m.type === "hata") reject(new Error(m.error));
        });
        child.on("exit", (code) => {
          if (code !== 0) reject(new Error(`işçi çıkış kodu ${code}`));
          if (--alive === 0) resolve();
        });
        child.send({ type: "kur", cfg, list });
      }
    });
  }
  const aggs: Record<string, Agg> = {};
  list.forEach((sc, s) => {
    aggs[sc.key] = aggregate(cfg, sc.key, results[s]!);
  });
  const dengeli = cfg.policies.find((p) => p.id === "dengeli")!;
  const aktif = cfg.profiles.find((p) => p.id === "aktif")!;
  const out: SimOutput = { aggs, runs: {}, harvestOnly: harvestOnlyCheck(cfg, cat, dengeli, aktif), cat, content, cfg, elapsedMs: Date.now() - t0 };
  if (opt.keepRuns) list.forEach((sc, s) => (out.runs[sc.key] = results[s]!));
  return out;
}
