import { type Policy, type Profile, type SimConfig } from "./config";
import { type Catalog } from "./catalog";
import { grantPaidPack, harvest, refreshUnlocks, setVersion, updateEvent } from "./engine";
import { hasReachableNewGoal, step } from "./policy";
import { charges, createState, OWNER_GARDEN, OWNER_ISKELE, OWNER_KORU, type SimState } from "./state";

/**
 * A single run: executes the policy over calendar days with the profile's session pattern and
 * collects daily/checkpoint samples. The clock is never read; time is only action durations.
 */

export interface RunOptions {
  profile: Profile;
  policy: Policy;
  days: number;
  seed: number;
  /** Freeze the release calendar at 1.0 (A8: AS 25 with 1.0 content). */
  frozen?: boolean;
  minuteSamples?: boolean;
  /** Diagnostics: the final state when the run ends. */
  onState?: (s: SimState) => void;
}

export interface RunResult {
  profile: string;
  policy: string;
  days: number;
  asByDay: Uint8Array;
  cpByDay: Float64Array;
  epByDay: Float64Array;
  hoursByDay: Float64Array;
  sikkeByDay: Float64Array;
  parcelsByDay: Uint8Array;
  pagesByDay: Uint16Array;
  researchByDay: Uint8Array;
  l3ByDay: Uint8Array;
  l4ByDay: Uint8Array;
  l5ByDay: Uint8Array;
  builtByDay: Uint8Array;
  sessionsByDay: Uint8Array;
  unlocksByDay: Uint16Array;
  exhaustedByDay: Uint8Array;
  asAtHours: number[];
  parcelsAtHours: number[];
  pagesAtHours: number[];
  minuteAs: number[];
  minuteSikkeBlocked: number;
  /** Unlock intervals (s), the AS at which each interval started, and whether that day was exhausted. */
  intervalSec: Float64Array;
  intervalAs: Uint8Array;
  intervalExhausted: Uint8Array;
  unlockCount: number;
  unlocksFirst2h: number;
  unlocksLast2h: number;
  noGoalSec: number;
  blockedSec: number;
  blockedByUnit: number[];
  ilhamCapShare: number;
  inflatedShare: number;
  harvestCapShare: number;
  cpByChannel: number[];
  cpNovel21: number;
  cpRepeat21: number;
  walletAtAs: number[];
  sikkeIn: Record<string, number>;
  sikkeOut: Record<string, number>;
  achievementDay: number[][];
  eventShopAtEnd: number[];
  capDay: number[];
  capDays: number[];
  as40Day: number;
  final: { as: number; cp: number; sikke: number; parcels: number; pages: number; research: number; discoveries: number; inci: number; netHours: number; unique: number; creations: number; ep: number };
}

function sessionsFor(s: SimState, day: number): number[] {
  const p = s.profile;
  if (day === 0) return p.firstDay;
  if (p.daily.length === 0) return [];
  return s.rng.chance(p.participation) ? p.daily : [];
}

function l1Count(s: SimState, minLevel: number): number {
  let n = 0;
  for (const b of s.cat.buildings) if (b.vIx === 0 && s.bld[b.ix]! >= minLevel) n++;
  return n;
}

/**
 * Whether no new types are left: 1 = at the release cap and exhausted (docs/24 §3.12: not counted for A2/A3, A15),
 * 2 = below the cap but the release content is exhausted ("content drought"; reported in A15), 0 = no.
 */
function exhausted(s: SimState): number {
  if (hasReachableNewGoal(s)) return 0;
  return s.as >= s.asCap ? 1 : 2;
}

export function runOnce(cfg: SimConfig, cat: Catalog, opt: RunOptions): RunResult {
  const s = createState(cfg, cat, opt.policy, opt.profile, opt.seed);
  const D = opt.days;
  const r: RunResult = {
    profile: opt.profile.id,
    policy: opt.policy.id,
    days: D,
    asByDay: new Uint8Array(D),
    cpByDay: new Float64Array(D),
    epByDay: new Float64Array(D),
    hoursByDay: new Float64Array(D),
    sikkeByDay: new Float64Array(D),
    parcelsByDay: new Uint8Array(D),
    pagesByDay: new Uint16Array(D),
    researchByDay: new Uint8Array(D),
    l3ByDay: new Uint8Array(D),
    l4ByDay: new Uint8Array(D),
    l5ByDay: new Uint8Array(D),
    builtByDay: new Uint8Array(D),
    sessionsByDay: new Uint8Array(D),
    unlocksByDay: new Uint16Array(D),
    exhaustedByDay: new Uint8Array(D),
    asAtHours: cfg.targets.map(() => -1),
    parcelsAtHours: cfg.parcelTargets.map(() => -1),
    pagesAtHours: cfg.pageTargets.map(() => -1),
    minuteAs: [],
    minuteSikkeBlocked: 0,
    intervalSec: new Float64Array(0),
    intervalAs: new Uint8Array(0),
    intervalExhausted: new Uint8Array(0),
    unlockCount: 0,
    unlocksFirst2h: 0,
    unlocksLast2h: 0,
    noGoalSec: 0,
    blockedSec: 0,
    blockedByUnit: [],
    ilhamCapShare: 0,
    inflatedShare: 0,
    harvestCapShare: 0,
    cpByChannel: [],
    cpNovel21: 0,
    cpRepeat21: 0,
    walletAtAs: [],
    sikkeIn: {},
    sikkeOut: {},
    achievementDay: [],
    eventShopAtEnd: [],
    capDay: cfg.versions.map(() => -1),
    capDays: cfg.versions.map(() => 0),
    as40Day: -1,
    final: { as: 1, cp: 0, sikke: 0, parcels: 0, pages: 0, research: 0, discoveries: 0, inci: 0, netHours: 0, unique: 0, creations: 0, ep: 0 },
  };
  let ti = 0;
  let pi = 0;
  let gi = 0;
  const checkpoints = (): void => {
    const h = s.t / 3600;
    while (ti < cfg.targets.length && h >= cfg.targets[ti]!.hours) r.asAtHours[ti++] = s.as;
    while (pi < cfg.parcelTargets.length && h >= cfg.parcelTargets[pi]!.hours) r.parcelsAtHours[pi++] = s.parcels;
    while (gi < cfg.pageTargets.length && h >= cfg.pageTargets[gi]!.hours) r.pagesAtHours[gi++] = s.pagesClaimed;
  };
  let logCursor = 0;
  let nextMinute = 60;
  for (let day = 0; day < D; day++) {
    s.day = day;
    if (!opt.frozen) {
      let v = 0;
      for (let i = 0; i < cfg.versions.length; i++) if (day >= cfg.versions[i]!.day) v = i;
      if (v > s.vIx) setVersion(s, v);
    }
    updateEvent(s);
    if (!opt.frozen && s.vIx > 0) refreshUnlocks(s); // release content drips (daily)
    if (opt.profile.pays && day % cfg.paid.everyDays === 0) grantPaidPack(s, day === 0 ? cfg.paid.founderDecor : cfg.paid.monthlyDecor);
    const sessions = sessionsFor(s, day);
    s.dailyLeft = sessions.length > 0 ? cfg.income.dailyCount : 0;
    for (const minutes of sessions) {
      const j = cfg.sessionJitter;
      const end = s.t + minutes * 60 * (1 - j + 2 * j * s.rng.f());
      while (s.t < end) {
        step(s);
        checkpoints();
        if (opt.minuteSamples) {
          while (s.t >= nextMinute && r.minuteAs.length < 60) {
            r.minuteAs.push(s.as);
            nextMinute += 60;
          }
        }
      }
    }
    // End-of-day samples.
    r.asByDay[day] = s.as;
    r.cpByDay[day] = s.cp;
    r.epByDay[day] = s.ep;
    r.hoursByDay[day] = s.t / 3600;
    r.sikkeByDay[day] = s.sikke;
    r.parcelsByDay[day] = s.parcels;
    r.pagesByDay[day] = s.pagesClaimed;
    r.researchByDay[day] = s.researchDone;
    r.l3ByDay[day] = l1Count(s, 3);
    r.l4ByDay[day] = l1Count(s, 4);
    r.l5ByDay[day] = l1Count(s, 5);
    r.builtByDay[day] = l1Count(s, 1);
    r.sessionsByDay[day] = sessions.length;
    r.unlocksByDay[day] = s.log.length - logCursor;
    logCursor = s.log.length;
    r.exhaustedByDay[day] = sessions.length > 0 ? exhausted(s) : day > 0 ? r.exhaustedByDay[day - 1]! : 0;
    // Achievement thresholds (docs/26 §3.6): day resolution is enough.
    const counters: Record<string, number> = { uniqueDecor: s.uniqueDecorTotal, creations: s.creations, partTypes: s.partTypesUsed, discoveries: s.discoveries, recipes: s.recipesDistinct, requests: s.stats.requests, photos: s.stats.photos, parcels: s.parcels };
    cfg.achievements.forEach((a, ai) => {
      a.tiers.forEach((tier, k) => {
        if (s.stats.achievementDay[ai]![k] === -1 && (counters[a.counter] ?? 0) >= tier) s.stats.achievementDay[ai]![k] = day;
      });
    });
    const vc = cfg.versions[s.vIx]!;
    if (s.as >= vc.asCap && r.capDay[s.vIx] === -1) r.capDay[s.vIx] = day;
    if (s.as >= vc.asCap) r.capDays[s.vIx]!++;
    if (s.as >= cfg.as.max && r.as40Day === -1) r.as40Day = day;
  }
  // Unlock intervals (events in the same frame count as a single unlock).
  const times: number[] = [];
  const ases: number[] = [];
  const days: number[] = [];
  for (const e of s.log) {
    if (times.length > 0 && e.t - times[times.length - 1]! < 1) continue;
    times.push(e.t);
    ases.push(e.as);
    days.push(e.day);
  }
  const n = Math.max(0, times.length - 1);
  r.intervalSec = new Float64Array(n);
  r.intervalAs = new Uint8Array(n);
  r.intervalExhausted = new Uint8Array(n);
  for (let i = 0; i < n; i++) {
    r.intervalSec[i] = times[i + 1]! - times[i]!;
    r.intervalAs[i] = ases[i]!;
    r.intervalExhausted[i] = (r.exhaustedByDay[days[i + 1]!] ?? 0) > 0 ? 1 : 0;
  }
  r.unlockCount = times.length;
  const last = s.t;
  for (const t of times) {
    if (t <= 7200) r.unlocksFirst2h++;
    if (t >= last - 7200) r.unlocksLast2h++;
  }
  r.noGoalSec = s.stats.noGoalSec;
  r.blockedSec = s.stats.blockedSec;
  r.blockedByUnit = s.stats.blockedByUnit;
  r.minuteSikkeBlocked = s.stats.blockedByUnit[0]!;
  r.ilhamCapShare = s.t > 0 ? s.stats.ilhamCapSec / s.t : 0;
  r.inflatedShare = s.stats.ratioSec > 0 ? s.stats.inflatedSec / s.stats.ratioSec : 0;
  r.harvestCapShare = s.stats.harvestAttempts > 0 ? s.stats.harvestCapHits / s.stats.harvestAttempts : 0;
  r.cpByChannel = s.stats.cpCh;
  r.cpNovel21 = s.stats.cpNovel21;
  r.cpRepeat21 = s.stats.cpRepeat21;
  r.walletAtAs = s.stats.walletAtAs;
  r.sikkeIn = s.stats.sikkeIn;
  r.sikkeOut = s.stats.sikkeOut;
  r.achievementDay = s.stats.achievementDay;
  r.eventShopAtEnd = [...s.event.shopAtEnd, ...(s.event.active ? [s.event.shop] : [])];
  r.final = {
    as: s.as,
    cp: s.cp,
    sikke: s.sikke,
    parcels: s.parcels,
    pages: s.pagesClaimed,
    research: s.researchDone,
    discoveries: s.discoveries,
    inci: s.inci,
    netHours: s.t / 3600,
    ep: s.ep,
    unique: s.uniqueDecorTotal,
    creations: s.creations,
  };
  opt.onState?.(s);
  return r;
}

/**
 * docs/24 §3.13 last row, §6 item 3: a player who only gathers extracts at most
 * `1 / (1 - max_r sum 1/T)` times the full stock in charges. Measured with late-game nodes (Garden/Grove/Pier L5).
 */
export function harvestOnlyCheck(cfg: SimConfig, cat: Catalog, policy: Policy, profile: Profile): { initial: number; harvested: number; factor: number } {
  const s = createState(cfg, cat, policy, profile, 1);
  const set = (id: string, L: number): void => {
    s.bld[cat.bIx[id]!] = L;
  };
  set("depo", 5);
  set("bahce", 5);
  set("koru", 5);
  set("iskele", 5);
  const nd = cfg.nodes;
  const fill = (m: number, owner: number, spec: { count: number; max: number; y: number } | null | undefined): void => {
    if (!spec) return;
    for (let i = 0; i < spec.count; i++) s.nodes[m]!.push({ max: spec.max, ch: spec.max, y: spec.y, owner });
  };
  fill(2, OWNER_GARDEN, nd.bahce[5]);
  const k5 = nd.koru[5];
  if (k5) {
    fill(0, OWNER_KORU, k5.odun);
    fill(1, OWNER_KORU, k5.tas);
    fill(4, OWNER_KORU, k5.metal);
    fill(5, OWNER_KORU, k5.kristal);
  }
  fill(3, OWNER_ISKELE, nd.iskele[5]);
  let initial = 0;
  for (let m = 0; m < 6; m++) initial += charges(s, m);
  let harvested = 0;
  for (let guard = 0; guard < 100000; guard++) {
    let any = false;
    for (let m = 0; m < 6; m++) {
      if (charges(s, m) === 0) continue;
      s.mats[m] = 0; // keep the cap out of the way: only regeneration is measured
      const before = charges(s, m);
      harvest(s, m, 1);
      if (charges(s, m) < before) {
        harvested++;
        any = true;
      }
    }
    if (!any) break;
  }
  return { initial, harvested, factor: initial > 0 ? harvested / initial : 0 };
}
