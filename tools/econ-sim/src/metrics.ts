import { CHANNELS, type SimConfig } from "./config";
import type { RunResult } from "./runner";
import { BLOCK_UNITS } from "./state";

/** Monte Carlo summaries: median, p10/p90 and merged distributions. */

export function pct(values: ArrayLike<number>, p: number): number {
  const a = Array.from(values).filter((x) => Number.isFinite(x));
  if (a.length === 0) return NaN;
  a.sort((x, y) => x - y);
  const i = (a.length - 1) * p;
  const lo = Math.floor(i);
  const hi = Math.ceil(i);
  return a[lo]! + (a[hi]! - a[lo]!) * (i - lo);
}

export const median = (v: ArrayLike<number>): number => pct(v, 0.5);

export interface Band {
  p10: number;
  p25: number;
  p50: number;
  p75: number;
  p90: number;
}

export function band(v: ArrayLike<number>): Band {
  return { p10: pct(v, 0.1), p25: pct(v, 0.25), p50: pct(v, 0.5), p75: pct(v, 0.75), p90: pct(v, 0.9) };
}

export interface Agg {
  key: string;
  profile: string;
  policy: string;
  runs: number;
  days: number;
  /** End-of-day AS band (every day). */
  asDay: Band[];
  hoursDay: number[];
  sikkeDay: number[];
  parcelsDay: number[];
  pagesDay: number[];
  researchDay: number[];
  l3Day: number[];
  l4Day: number[];
  l5Day: number[];
  asAtHours: Band[];
  parcelsAtHours: number[];
  pagesAtHours: number[];
  minuteAs: Band[];
  /** Unlock interval p50/p90 (min) by AS band and sample count; exhausted days excluded. */
  intervals: { band: string; n: number; p50: number; p90: number }[];
  a2: { runsWithViolation: number; windows: number; firstDay: number };
  /** Number of days with content exhausted below the cap (median) and its distribution per release. */
  droughtDays: number;
  droughtByVersion: number[];
  blockedShare: number;
  blockedByUnit: Record<string, number>;
  noGoalShare: number;
  ilhamCapShare: number;
  inflatedShare: number;
  harvestCapShare: number;
  sikkeBlockedSec: number;
  channelShare: Record<string, number>;
  cpByChannel: Record<string, number>;
  novelty21: { novel: number; repeat: number };
  walletAtAs: number[];
  sikkeIn: Record<string, number>;
  sikkeOut: Record<string, number>;
  achievementDay: number[][];
  eventShop: number[];
  capDay: number[];
  capDays: number[];
  as40Day: Band;
  as40Reached: number;
  unlockCount: number;
  unlockRate: number;
  final: Record<string, number>;
}

const bandsOf = (runs: RunResult[], len: number, get: (r: RunResult, i: number) => number): Band[] => {
  const out: Band[] = [];
  const col = new Array<number>(runs.length);
  for (let i = 0; i < len; i++) {
    for (let k = 0; k < runs.length; k++) col[k] = get(runs[k]!, i);
    out.push(band(col));
  }
  return out;
};

const medsOf = (runs: RunResult[], len: number, get: (r: RunResult, i: number) => number): number[] => bandsOf(runs, len, get).map((b) => b.p50);

export function aggregate(cfg: SimConfig, key: string, runs: RunResult[]): Agg {
  const r0 = runs[0]!;
  const D = r0.days;
  const n = runs.length;
  // Unlock intervals (docs/24 §3.12 A3 bands: AS < 10, 10-19, 20+).
  const bands = cfg.alarms.a3.map(([upTo], i) => ({ upTo, lo: i === 0 ? 0 : cfg.alarms.a3[i - 1]![0], vals: [] as number[] }));
  for (const r of runs) {
    for (let i = 0; i < r.intervalSec.length; i++) {
      if (r.intervalExhausted[i]) continue;
      const as = r.intervalAs[i]!;
      const b = bands.find((x) => as >= x.lo && as < x.upTo);
      if (b) b.vals.push(r.intervalSec[i]! / 60);
    }
  }
  // 48-hour window (A2): 0 unlocks over 2 consecutive days with at least 2 sessions; exhausted days excluded.
  let runsWithViolation = 0;
  let windows = 0;
  const firstDays: number[] = [];
  for (const r of runs) {
    let first = -1;
    let c = 0;
    for (let d = 0; d + 1 < r.days; d++) {
      const sess = r.sessionsByDay[d]! + r.sessionsByDay[d + 1]!;
      const unl = r.unlocksByDay[d]! + r.unlocksByDay[d + 1]!;
      const ex = r.exhaustedByDay[d]! > 0 && r.exhaustedByDay[d + 1]! > 0;
      if (sess >= 2 && unl === 0 && !ex) {
        c++;
        if (first < 0) first = d;
      }
    }
    if (c > 0) {
      runsWithViolation++;
      firstDays.push(first);
    }
    windows += c;
  }
  const sum = (f: (r: RunResult) => number): number => runs.reduce((s, r) => s + f(r), 0);
  const totalHours = sum((r) => r.final.netHours);
  const blocked = sum((r) => r.blockedSec);
  const byUnit: Record<string, number> = {};
  BLOCK_UNITS.forEach((u, i) => {
    byUnit[u] = blocked > 0 ? sum((r) => r.blockedByUnit[i] ?? 0) / blocked : 0;
  });
  const cpTot: Record<string, number> = {};
  let cpAll = 0;
  CHANNELS.forEach((c, i) => {
    cpTot[c] = sum((r) => r.cpByChannel[i] ?? 0) / n;
    cpAll += cpTot[c]!;
  });
  const share: Record<string, number> = {};
  for (const c of CHANNELS) share[c] = cpAll > 0 ? cpTot[c]! / cpAll : 0;
  const mergeRec = (get: (r: RunResult) => Record<string, number>): Record<string, number> => {
    const out: Record<string, number> = {};
    for (const r of runs) for (const [k, v] of Object.entries(get(r))) out[k] = (out[k] ?? 0) + v / n;
    return out;
  };
  const walletAtAs: number[] = [];
  for (let a = 0; a <= cfg.as.max; a++) walletAtAs.push(median(runs.map((r) => (r.walletAtAs[a] ?? -1) >= 0 ? r.walletAtAs[a]! : NaN)));
  const achievementDay = cfg.achievements.map((a, ai) => a.tiers.map((_, k) => median(runs.map((r) => {
    const d = r.achievementDay[ai]?.[k] ?? -1;
    return d < 0 ? Infinity : d;
  }))));
  const as40 = runs.map((r) => (r.as40Day < 0 ? NaN : r.as40Day));
  return {
    key,
    profile: r0.profile,
    policy: r0.policy,
    runs: n,
    days: D,
    asDay: bandsOf(runs, D, (r, i) => r.asByDay[i]!),
    hoursDay: medsOf(runs, D, (r, i) => r.hoursByDay[i]!),
    sikkeDay: medsOf(runs, D, (r, i) => r.sikkeByDay[i]!),
    parcelsDay: medsOf(runs, D, (r, i) => r.parcelsByDay[i]!),
    pagesDay: medsOf(runs, D, (r, i) => r.pagesByDay[i]!),
    researchDay: medsOf(runs, D, (r, i) => r.researchByDay[i]!),
    l3Day: medsOf(runs, D, (r, i) => r.l3ByDay[i]!),
    l4Day: medsOf(runs, D, (r, i) => r.l4ByDay[i]!),
    l5Day: medsOf(runs, D, (r, i) => r.l5ByDay[i]!),
    asAtHours: bandsOf(runs, cfg.targets.length, (r, i) => (r.asAtHours[i]! < 0 ? NaN : r.asAtHours[i]!)),
    parcelsAtHours: medsOf(runs, cfg.parcelTargets.length, (r, i) => (r.parcelsAtHours[i]! < 0 ? NaN : r.parcelsAtHours[i]!)),
    pagesAtHours: medsOf(runs, cfg.pageTargets.length, (r, i) => (r.pagesAtHours[i]! < 0 ? NaN : r.pagesAtHours[i]!)),
    minuteAs: r0.minuteAs.length > 0 ? bandsOf(runs, 60, (r, i) => r.minuteAs[i] ?? NaN) : [],
    intervals: bands.map((b, i) => ({ band: i === 0 ? `AS < ${b.upTo}` : Number.isFinite(b.upTo) ? `AS ${b.lo}-${b.upTo - 1}` : `AS ${b.lo}+`, n: b.vals.length, p50: median(b.vals), p90: pct(b.vals, 0.9) })),
    a2: { runsWithViolation, windows, firstDay: median(firstDays) },
    droughtDays: median(runs.map((r) => r.exhaustedByDay.reduce((s, v) => s + (v === 2 ? 1 : 0), 0))),
    droughtByVersion: cfg.versions.map((v, i) => {
      const end = cfg.versions[i + 1]?.day ?? Infinity;
      return median(runs.map((r) => r.exhaustedByDay.reduce((s, x, d) => s + (x === 2 && d >= v.day && d < end ? 1 : 0), 0)));
    }),
    blockedShare: totalHours > 0 ? blocked / 3600 / totalHours : 0,
    blockedByUnit: byUnit,
    noGoalShare: totalHours > 0 ? sum((r) => r.noGoalSec) / 3600 / totalHours : 0,
    ilhamCapShare: median(runs.map((r) => r.ilhamCapShare)),
    inflatedShare: median(runs.map((r) => r.inflatedShare)),
    harvestCapShare: median(runs.map((r) => r.harvestCapShare)),
    sikkeBlockedSec: median(runs.map((r) => r.minuteSikkeBlocked)),
    channelShare: share,
    cpByChannel: cpTot,
    novelty21: { novel: sum((r) => r.cpNovel21) / n, repeat: sum((r) => r.cpRepeat21) / n },
    walletAtAs,
    sikkeIn: mergeRec((r) => r.sikkeIn),
    sikkeOut: mergeRec((r) => r.sikkeOut),
    achievementDay,
    eventShop: runs.map((r) => r.eventShopAtEnd[0] ?? NaN),
    capDay: cfg.versions.map((_, v) => median(runs.map((r) => (r.capDay[v]! < 0 ? NaN : r.capDay[v]!)))),
    capDays: cfg.versions.map((_, v) => median(runs.map((r) => r.capDays[v]!))),
    as40Day: band(as40),
    as40Reached: as40.filter((x) => Number.isFinite(x)).length / n,
    unlockCount: median(runs.map((r) => r.unlockCount)),
    unlockRate: median(runs.map((r) => (r.unlocksFirst2h > 0 ? r.unlocksLast2h / r.unlocksFirst2h : NaN))),
    final: Object.fromEntries(Object.keys(r0.final).map((k) => [k, median(runs.map((r) => (r.final as Record<string, number>)[k]!))])),
  };
}
