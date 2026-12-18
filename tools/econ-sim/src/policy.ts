import { type Pairs } from "./catalog";
import {
  activity,
  buildOrUpgrade,
  buyRecipe,
  claimableQuests,
  claimQuest,
  conditionMet,
  craftProcess,
  creation,
  discover,
  doDaily,
  doMilestone,
  doResearch,
  eventHarvest,
  eventShopBuy,
  fulfillRequest,
  harvest,
  idle,
  ilhamPerUse,
  learnRecipe,
  marketBuy,
  minigame,
  museumExhibit,
  museumItems,
  museumSlots,
  nextParcel,
  openParcel,
  parcelCost,
  photo,
  place,
  placePaid,
  rawUnitSec,
  refundFor,
  requestCost,
  sellSurplus,
  unitBuyPrice,
  buyCosmetic,
  cosmeticPrice,
} from "./engine";
import { copyCp, creationCp, requestSikke } from "./formulas";
import { avgYield, cap, charges, ilhamCap, lvl, UNIT_ILHAM, UNIT_SIKKE, unitOfMat, type SimState } from "./state";

/**
 * Decision-making bot (docs/24 §3.12 "policy"). At each step it lists the open goals, scores them
 * (policy weight x value / (duration + acquisition time)) and either does the best affordable goal
 * or acquires the missing unit for the best goal (gathering, crafting, requests...). Time spent in
 * acquisition steps is charged to the missing unit as "blocked time" (bottleneck, A6).
 */

export type GoalKind = "build" | "parcel" | "kt" | "research" | "buyPlace" | "learn" | "place" | "copy" | "creation" | "photo" | "discovery" | "request" | "minigame" | "museum" | "paid" | "eventNode";

interface Goal {
  kind: GoalKind;
  ref: number;
  sikke: number;
  ilham: number;
  mats: Pairs;
  value: number;
  time: number;
  w: number;
  unlock: boolean;
  acq: number;
  unit: number;
  score: number;
}

interface Est {
  secPerEp: number;
  raw: number[];
  ref: number[];
  sikke: number;
  ilham: number;
}

const ECON = new Set(["atolye", "depo", "kafe", "kutuphane", "koru", "iskele", "lab", "pazar", "usta"]);
const NONE: Pairs = [];
/** Processing recipe of a refined material (same as the catalog order). */
const PROCESS_OF: Record<number, string> = { 6: "recipe.process.plank_01", 7: "recipe.process.brick_01", 8: "recipe.process.cloth_01", 9: "recipe.process.glass_01" };

export function estimates(s: SimState): Est {
  const secPerEp = s.ep > 50 ? Math.min(10, Math.max(2, s.t / s.ep)) : 4;
  const raw: number[] = [];
  const pazar = lvl(s, "pazar");
  const as = s.as;
  const sikke = lvl(s, "kafe") >= 1 ? (22 + 15 * secPerEp * 0.5) / Math.max(1, requestSikke(s.cfg, as, 1.35)) : 3;
  for (let m = 0; m < 6; m++) {
    let t = rawUnitSec(s, m, secPerEp);
    if (pazar >= 2) t = Math.min(t, unitBuyPrice(s, m) * sikke + 1);
    raw.push(t);
  }
  const ref: number[] = [];
  for (let m = 6; m < 10; m++) {
    const rc = s.cat.recipes.find((r) => r.id === PROCESS_OF[m]);
    if (!rc || !s.recipeUnlocked[rc.ix]) {
      ref.push(pazar >= 2 ? unitBuyPrice(s, m) * sikke + 1 : Infinity);
      continue;
    }
    let t = s.cfg.times.craftUnit;
    for (const [i, q] of rc.inputs) t += q * raw[i]!;
    t /= rc.outN;
    if (s.cfg.market.botBuysRefined && pazar >= 2 && s.policy.w.market > 0 && s.shelf[m]! > 0) t = Math.min(t, unitBuyPrice(s, m) * sikke + 1);
    ref.push(t);
  }
  const ilham = (s.cfg.activity.sec + s.cfg.effort.ilhamRegen * secPerEp) / ilhamPerUse(s);
  return { secPerEp, raw, ref, sikke, ilham };
}

const unitSec = (est: Est, m: number): number => (m < 6 ? est.raw[m]! : est.ref[m - 6]!);

/** Acquisition time of the shortfalls and the largest missing unit. Infinity if the cost exceeds the cap. */
export function acquisition(s: SimState, g: Goal, est: Est): void {
  let total = 0;
  let worst = -1;
  let worstT = 0;
  for (const [m, q] of g.mats) {
    if (q > cap(s, m) && s.mats[m]! < q) {
      g.acq = Infinity;
      return;
    }
    const miss = q - s.mats[m]!;
    if (miss <= 0) continue;
    const t = miss * unitSec(est, m);
    if (!Number.isFinite(t)) {
      g.acq = Infinity;
      return;
    }
    total += t;
    if (t > worstT) {
      worstT = t;
      worst = unitOfMat(m);
    }
  }
  const ms = g.sikke - s.sikke;
  if (ms > 0) {
    const t = ms * est.sikke;
    total += t;
    if (t > worstT) {
      worstT = t;
      worst = UNIT_SIKKE;
    }
  }
  const mi = g.ilham - s.ilham;
  if (mi > 0) {
    if (g.ilham > ilhamCap(s)) {
      g.acq = Infinity;
      return;
    }
    const t = mi * est.ilham;
    total += t;
    if (t > worstT) worst = UNIT_ILHAM;
  }
  g.acq = total;
  g.unit = worst;
}

/** Open goals (the docs/24 §3.13 "cheapest open goal" metric comes from here too). */
export function enumerateGoals(s: SimState): Goal[] {
  const out: Goal[] = [];
  const p = s.policy;
  const w = p.w;
  const ub = p.unlockBonus;
  const cat = s.cat;
  const T = s.cfg.times;
  const add = (kind: GoalKind, ref: number, sikke: number, ilham: number, mats: Pairs, value: number, time: number, weight: number, unlock: boolean): void => {
    if (weight <= 0 || value <= 0) return;
    out.push({ kind, ref, sikke, ilham, mats, value, time, w: weight, unlock, acq: 0, unit: -1, score: 0 });
  };

  // If the next parcel is a milestone and the Master's Hut is not enough, the player sees the blocker (KT card "Master's Hut required") and builds/upgrades it.
  const np = nextParcel(s);
  const ktRow = np.row?.kt && s.parcels < s.parcelCap && !s.ktDone[np.row.kt - 1] ? s.cfg.milestones[np.row.kt - 1]! : undefined;
  const ustaBlock = ktRow !== undefined && lvl(s, "usta") < ktRow.ustaLevel;
  // Buildings and upgrades.
  for (const b of cat.buildings) {
    const L = s.bld[b.ix]! + 1;
    const lv = b.levels[L - 1];
    if (!lv || s.vIx < b.vIx || s.vIx < lv.since || s.as < lv.as) continue;
    if (lv.tier > 0 && s.maxTier < lv.tier) continue;
    let econ = ECON.has(b.id) ? 1.5 : 1;
    // If stock has hit the cap, the Storehouse gets priority (docs/23 §3.4: no gathering with full storage).
    if (b.id === "depo" && s.mats.some((v, m) => v >= cap(s, m) * 0.9)) econ += 2.5;
    const block = ustaBlock && b.id === "usta" && L <= ktRow!.ustaLevel ? s.cfg.policy.ustaBoost : 0;
    add("build", b.ix, lv.sikke, 0, lv.mats, lv.cp + ub * econ + block, L === 1 ? T.build : T.upgrade, L === 1 ? w.build : w.upgrade, true);
  }
  // Parcels and milestones (docs/09 §3.3, §3.7).
  if (np.row && s.parcels < s.parcelCap) {
    const kt = np.row.kt;
    if (kt && !s.ktDone[kt - 1]) {
      const m = s.cfg.milestones[kt - 1]!;
      if (lvl(s, "usta") >= m.ustaLevel) {
        const mats = [...parcelCost({ mats: m.deliver }), ...parcelCost({ mats: m.component })];
        add("kt", kt - 1, 0, 0, merge(mats), ub * 0.5 + (m.partTypes > 0 ? ub * 0.5 : 0) + 10 + (kt <= s.cfg.policy.ktBoostN ? s.cfg.policy.ktBoost : 0), T.parcel * 2, w.parcel, true);
      }
    } else if (s.as >= np.row.as) {
      add("parcel", np.n, np.price, 0, parcelCost(np.row), ub + 30 + (np.n < s.cfg.policy.parcelBoostN ? s.cfg.policy.parcelBoost : 0), T.parcel, w.parcel, true);
    }
  }
  // Research (docs/65 §3.1 prerequisites).
  const lib = lvl(s, "kutuphane");
  for (const r of cat.research) {
    if (s.research[r.ix] || r.tier > lib || s.as < r.minAs || s.vIx < r.vIx) continue;
    if (r.requires >= 0 && !s.research[r.requires]) continue;
    let gate = 0;
    if (r.tier >= 2 && s.maxTier < 2) gate += 80;
    if (r.tier >= 4 && s.maxTier < 4) gate += 80;
    if (r.tier >= 6 && s.maxTier < 6) gate += 60;
    add("research", r.ix, 0, r.cost, NONE, ub + r.decor.length * 10 + r.partTypes * 5 + gate, T.research, w.research, true);
  }
  // Purchasable catalog recipes: the cheapest few.
  let nb = 0;
  for (const d of s.buyable) {
    if (nb++ >= 10) break;
    const def = cat.decor[d]!;
    add("buyPlace", d, def.price + def.coin, 0, def.cost, def.cp + ub, T.buyRecipe + T.place, w.buyRecipe, true);
  }
  // Station recipes (first production).
  for (const rc of cat.recipes) {
    if (!s.recipeUnlocked[rc.ix] || s.recipeLearned[rc.ix] || rc.kind === "process") continue;
    let value: number;
    if (rc.decor >= 0) value = cat.decor[rc.decor]!.cp + ub;
    else if (rc.isPart) value = ub * 0.6 + s.cfg.cp.partFirst;
    else value = ub * 0.5;
    add("learn", rc.ix, 0, rc.ilham, rc.inputs, value, T.craftBase + T.craftUnit + (rc.decor >= 0 ? T.place : 0), w.learn, true);
  }
  // Known but unplaced decor.
  let nk = 0;
  for (const d of s.knownUnplaced) {
    if (nk++ >= 24) break;
    const def = cat.decor[d]!;
    const ready = s.dReady[d]! > 0;
    add("place", d, ready ? 0 : def.coin, 0, ready ? NONE : def.cost, def.cp + 2, T.place, w.decor, false);
  }
  // 2nd and 3rd copies.
  const copyW = w.copy * p.copyProb;
  if (copyW > 0) {
    let nc = 0;
    for (const d of cat.decor) {
      const pk = s.dPeak[d.ix]!;
      if (pk === 0 || pk >= 3 || d.source === "paid") continue;
      if (nc++ >= 8) break;
      let v = copyCp(s.cfg, d.cp, pk);
      if (s.as >= s.cfg.cp.novelty.fromAs) v = Math.max(1, Math.floor(v * s.cfg.cp.novelty.repeatFactor));
      add("copy", d.ix, d.coin, 0, d.cost, v, T.place, copyW, false);
    }
  }
  // Creation (docs/24 §3.1).
  if (w.creation > 0 && s.as >= s.cfg.creation.fromAs && lvl(s, "atolye") >= 1) {
    const newT = Math.min(Math.max(0, s.partTypesAvail - s.partTypesUsed), 4);
    const parts = (p.creationParts[0] + p.creationParts[1]) / 2;
    let v = creationCp(s.cfg, newT, parts, s.creations + 1);
    if (s.as >= s.cfg.cp.novelty.fromAs) {
      const total = s.families * 3;
      const unused = Math.max(0, total - s.creationClasses.size);
      v = v * (unused / Math.max(1, total)) + v * s.cfg.cp.novelty.repeatFactor * (1 - unused / Math.max(1, total));
    }
    add("creation", 0, 0, 0, NONE, v, (p.creationSec[0] + p.creationSec[1]) / 2, w.creation, false);
  }
  // Photo quest (AS quota).
  if (s.as >= s.cfg.photo.fromAs && s.photoQuotaUsed < s.cfg.cp.photo.quota) add("photo", 0, 0, 0, NONE, s.cfg.cp.photo.cp, s.cfg.photo.sec, w.photo, false);
  // Discoveries.
  const [slo, shi] = s.cfg.discoveries.setupSec;
  for (const x of cat.disc) {
    if (s.discState[x.ix] !== 1 || !conditionMet(s, x.needsCondition)) continue;
    add("discovery", x.ix, 0, 0, NONE, x.cp + ub, (slo + shi) / 2, w.discovery, true);
  }
  // Visitor requests.
  for (let i = 0; i < s.reqQueue.length; i++) {
    const r = s.reqQueue[i]!;
    const quota = s.reqQuotaUsed < s.cfg.cp.request.quota ? s.cfg.cp.request.cp : 0;
    add("request", i, 0, 0, requestCost(s, r), quota + 8 + (r.event && s.event.active ? 5 : 0), s.cfg.requests.kinds[r.kind]!.sec, w.request, false);
  }
  // Minigames (spend Inspiration charge).
  if (s.ilhamCharges > 0) {
    if (lvl(s, "iskele") >= 1 && s.as >= s.cfg.minigame.fishFromAs) {
      const v = (s.fishSpecies < s.cfg.pages.fish ? 10 : 0) + (Math.min(3, lvl(s, "hayvan")) > s.pets ? 8 : 0) + 3;
      add("minigame", 1, 0, 0, NONE, v, s.cfg.minigame.sec, w.minigame, false);
    }
    if (lvl(s, "muzik") >= 1) add("minigame", 0, 0, 0, NONE, (s.records < 12 ? 10 : 0) + 3, s.cfg.minigame.sec, w.minigame, false);
  }
  // Museum (1.1).
  if (lvl(s, "muze") >= 1 && s.museum < museumSlots(s) && museumItems(s) > s.museum) {
    add("museum", 0, 0, 0, NONE, Math.round(s.cfg.cp.museum.cp * s.cat.scale[s.cat.buildings[s.cat.bIx["muze"]!]!.vIx]!), 15, w.museum, false);
  }
  // Paid pack gift copies (paying profile only).
  if (s.profile.pays) {
    for (const d of cat.paidDecor) if (s.dReady[d]! > 0) {
      add("paid", d, 0, 0, NONE, 6, T.place, 1, false);
      break;
    }
  }
  // Event nodes (docs/28 §3.5).
  if (s.event.active && s.event.charges > 0 && s.event.shop < s.cfg.event.shopItems) add("eventNode", 0, 0, 0, NONE, 8, T.harvest * 3, 1, false);
  return out;
}

/** Whether there is an acquirable (not blocked by cap/source) new-type goal (A2/A15 exhaustion definition). */
export function hasReachableNewGoal(s: SimState): boolean {
  const est = estimates(s);
  for (const g of enumerateGoals(s)) {
    if (!(g.unlock || g.kind === "place" || g.kind === "learn")) continue;
    acquisition(s, g, est);
    if (Number.isFinite(g.acq)) return true;
  }
  return false;
}

function merge(p: Pairs): Pairs {
  const m = new Map<number, number>();
  for (const [k, v] of p) m.set(k, (m.get(k) ?? 0) + v);
  return [...m.entries()].sort((a, b) => a[0] - b[0]);
}

function execute(s: SimState, g: Goal): number {
  switch (g.kind) {
    case "build":
      return buildOrUpgrade(s, g.ref);
    case "parcel":
      return openParcel(s);
    case "kt":
      return doMilestone(s, g.ref);
    case "research":
      return doResearch(s, g.ref);
    case "buyPlace":
      return buyRecipe(s, g.ref) + place(s, g.ref);
    case "learn": {
      let sec = learnRecipe(s, g.ref);
      const d = s.cat.recipes[g.ref]!.decor;
      if (d >= 0 && s.dReady[d]! > 0) sec += place(s, d);
      return sec;
    }
    case "place":
    case "copy":
      return place(s, g.ref);
    case "creation":
      return creation(s);
    case "photo":
      return photo(s);
    case "discovery":
      return discover(s, g.ref);
    case "request":
      return fulfillRequest(s, g.ref);
    case "minigame":
      return minigame(s, g.ref === 1);
    case "museum":
      return museumExhibit(s);
    case "paid":
      return placePaid(s, g.ref);
    case "eventNode":
      return eventHarvest(s, 3);
  }
}

/** Makes one move; returns its duration. */
export function step(s: SimState): number {
  const p = s.policy;
  // Free and quick jobs: claiming rewards, suggestions, the event shop, selling overflow stock.
  if (p.quests) {
    const q = claimableQuests(s);
    if (q.length > 0) return claimQuest(s, q[0]!);
    if (s.dailyLeft > 0 && s.as >= s.cfg.income.dailyFromAs && s.stats.actions - s.dailyAct >= 8) return doDaily(s);
  }
  const ev = s.cfg.event;
  if (s.event.active && s.event.shop < ev.shopItems && s.event.tokens >= Math.round(ev.shopTotal / ev.shopItems)) return eventShopBuy(s);
  if (p.w.market > 0 && lvl(s, "pazar") >= 1) {
    for (let m = 0; m < 6; m++) if (s.mats[m]! >= cap(s, m) * 0.95 && charges(s, m) > 0) return sellSurplus(s);
  }

  const goals = enumerateGoals(s);
  const est = estimates(s);
  let bestAll: Goal | null = null;
  let cheapestSikke = Infinity;
  for (const g of goals) {
    acquisition(s, g, est);
    if (!Number.isFinite(g.acq)) continue;
    g.score = (g.w * g.value) / (g.time + g.acq + 1);
    if (g.sikke > 0 && g.sikke < cheapestSikke) cheapestSikke = g.sikke;
    if (!bestAll || g.score > bestAll.score) bestAll = g;
  }
  // At the release cap CP is useless: the bot stops grinding (low-CP goals) and turns to the cheapest goal that unlocks something new (a child following the open project).
  if (bestAll && !bestAll.unlock && (s.as >= s.asCap || s.as >= s.cfg.policy.chaseFromAs) && bestAll.value < s.cfg.policy.grindValue) {
    let pick: Goal | null = null;
    for (const g of goals) if (g.unlock && Number.isFinite(g.acq) && (!pick || g.acq < pick.acq)) pick = g;
    if (pick) {
      pick.score = bestAll.score * 2;
      bestAll = pick;
    }
  }
  // Among affordable goals, those that do not eat into the best goal's needs (resource reservation).
  let bestAff: Goal | null = null;
  for (const g of goals) {
    if (g.acq !== 0 || !Number.isFinite(g.score)) continue;
    if (bestAll && g !== bestAll && bestAll.acq > 0 && conflicts(s, g, bestAll)) continue;
    // A Creation whose CP is exhausted is not chosen as filler work (its EP is far lower than gathering).
    if (g.kind === "creation" && g !== bestAll && g.value < 25) continue;
    if (!bestAff || g.score > bestAff.score) bestAff = g;
  }
  // Market cosmetic bundle: buy if the wallet keeps enough for the goals (a consumable, repeatable sink).
  const cos = s.cfg.cosmetics;
  if (cos.enabled && p.w.market > 0 && s.cosLeft > 0 && lvl(s, "pazar") >= cos.minPazarLevel) {
    const price = cosmeticPrice(s);
    // The Coins of near goals (materials ready within `horizonSec`) stay in the wallet; a distant goal does not hold the wallet.
    let near = 0;
    for (const g of goals) if (g.unlock && Number.isFinite(g.acq) && g.acq <= cos.horizonSec && g.sikke > near) near = g.sikke;
    const reserve = Math.max(Number.isFinite(cheapestSikke) ? cheapestSikke * cos.reserveMul : 0, near);
    const n = Math.min(s.cosLeft, Math.floor(s.cosBudget / price), Math.floor((s.sikke - reserve) / price));
    if (n >= 1) return buyCosmetic(s, n);
  }
  const before = s.t;
  let blockedUnit = -1;
  let sec: number;
  if (bestAff && (!bestAll || bestAff.score >= 0.6 * bestAll.score)) {
    s.reserve = [];
    sec = execute(s, bestAff);
    s.trace?.push(`do ${bestAff.kind}:${bestAff.ref}`);
  } else if (bestAll) {
    blockedUnit = bestAll.unit;
    s.reserve = bestAll.mats;
    sec = acquire(s, bestAll, est);
    s.trace?.push(`acq ${bestAll.kind}:${bestAll.ref} unit ${bestAll.unit} mats ${s.mats.join(",")} ch ${[0, 1, 2].map((m) => charges(s, m)).join("/")}`);
  } else {
    s.reserve = [];
    sec = genericEp(s, -1, false);
  }
  // Inflation metric (docs/24 §3.11): wallet / cheapest open Coin goal.
  const dt = s.t - before;
  if (Number.isFinite(cheapestSikke)) {
    s.stats.ratioSec += dt;
    if (s.sikke / cheapestSikke > s.cfg.alarms.a5.ratio) s.stats.inflatedSec += dt;
  }
  if (blockedUnit >= 0) {
    s.stats.blockedSec += dt;
    s.stats.blockedByUnit[blockedUnit]! += dt;
  }
  return sec;
}

/** If `a` is done, do the materials/Coins/Inspiration reserved for `target` decrease? */
function conflicts(s: SimState, a: Goal, target: Goal): boolean {
  if (a.sikke > 0 && target.sikke > 0 && s.sikke - a.sikke < target.sikke) return true;
  if (a.ilham > 0 && target.ilham > 0 && s.ilham - a.ilham < target.ilham) return true;
  for (const [m, q] of a.mats) {
    for (const [tm, tq] of target.mats) if (tm === m && s.mats[m]! - q < tq) return true;
  }
  return false;
}

function acquire(s: SimState, g: Goal, est: Est): number {
  // Try the missing components from largest to smallest acquisition time.
  const comps: [number, number][] = [];
  for (const [m, q] of g.mats) {
    const miss = q - s.mats[m]!;
    if (miss > 0) comps.push([unitOfMat(m), miss * unitSec(est, m)]);
  }
  if (g.sikke > s.sikke) comps.push([UNIT_SIKKE, (g.sikke - s.sikke) * est.sikke]);
  if (g.ilham > s.ilham) comps.push([UNIT_ILHAM, (g.ilham - s.ilham) * est.ilham]);
  comps.sort((a, b) => b[1] - a[1]);
  for (const [unit] of comps) {
    const sec = acquireUnit(s, g, unit);
    if (sec > 0) return sec;
  }
  return genericEp(s, -1, false);
}

function acquireUnit(s: SimState, g: Goal, unit: number): number {
  if (unit === UNIT_SIKKE) {
    let best = -1;
    let bestZ = 0;
    for (let i = 0; i < s.reqQueue.length; i++) {
      const r = s.reqQueue[i]!;
      if (safe(s, requestCost(s, r)) && r.z > bestZ) {
        best = i;
        bestZ = r.z;
      }
    }
    if (best >= 0) return fulfillRequest(s, best);
    if (s.ilhamCharges > 0 && lvl(s, "iskele") >= 1 && s.as >= s.cfg.minigame.fishFromAs) return minigame(s, true);
    if (s.ilhamCharges > 0 && lvl(s, "muzik") >= 1) return minigame(s, false);
    if (s.policy.quests && s.dailyLeft > 0 && s.as >= s.cfg.income.dailyFromAs) return doDaily(s);
    if (s.policy.w.market > 0 && lvl(s, "pazar") >= 1) {
      for (let m = 0; m < 10; m++) if (s.mats[m]! >= cap(s, m) * 0.5 && !g.mats.some(([x]) => x === m)) return sellSurplus(s, true);
    }
    return genericEp(s, -1, false);
  }
  if (unit === UNIT_ILHAM) {
    if (s.ilhamCharges > 0) return activity(s);
    return genericEp(s, -1, true);
  }
  const m = unit - 2;
  return acquireMat(s, m, g, 0);
}

function acquireMat(s: SimState, m: number, g: Goal, depth: number): number {
  const need = (g.mats.find(([x]) => x === m)?.[1] ?? 0) - s.mats[m]!;
  if (m < 6) {
    if (charges(s, m) > 0 && s.mats[m]! + Math.max(1, avgYield(s, m)) <= cap(s, m)) {
      const k = Math.min(5, Math.max(1, Math.ceil(need / Math.max(1, avgYield(s, m)))));
      return harvest(s, m, k);
    }
    if (s.policy.w.market > 0 && lvl(s, "pazar") >= 2 && s.shelf[m]! > 0) {
      const price = unitBuyPrice(s, m);
      if (s.sikke >= price * Math.max(1, need) + g.sikke) return marketBuy(s, m, Math.max(1, need));
    }
    return genericEp(s, m, false);
  }
  if (s.cfg.market.botBuysRefined && s.policy.w.market > 0 && lvl(s, "pazar") >= 2 && s.shelf[m]! > 0) {
    const price = unitBuyPrice(s, m);
    const n = Math.min(Math.max(1, need), s.shelf[m]!);
    if (s.sikke >= price * n + g.sikke) return marketBuy(s, m, n);
  }
  const rc = s.cat.recipes.find((r) => r.id === PROCESS_OF[m]);
  if (!rc || !s.recipeUnlocked[rc.ix] || depth > 1) return genericEp(s, -1, false);
  let qty = Math.ceil(Math.max(1, need) / rc.outN);
  for (const [i, q] of rc.inputs) qty = Math.min(qty, Math.floor(s.mats[i]! / q));
  qty = Math.min(qty, Math.floor((cap(s, m) - s.mats[m]!) / rc.outN));
  if (qty >= 1) return craftProcess(s, rc.ix, qty);
  // Input missing: acquire the input with the largest shortfall.
  let worst = -1;
  let worstMiss = 0;
  for (const [i, q] of rc.inputs) {
    const miss = q * Math.ceil(Math.max(1, need) / rc.outN) - s.mats[i]!;
    if (miss > worstMiss) {
      worstMiss = miss;
      worst = i;
    }
  }
  if (worst < 0) return genericEp(s, -1, false);
  const sub: Goal = { ...g, mats: [[worst, s.mats[worst]! + worstMiss]] };
  return acquireMat(s, worst, sub, depth + 1);
}

/** Affordable, and does not eat into the materials reserved for the goal. */
function safe(s: SimState, cost: Pairs): boolean {
  for (const [m, q] of cost) {
    if (s.mats[m]! < q) return false;
    for (const [rm, rq] of s.reserve) if (rm === m && s.mats[m]! - q < rq) return false;
  }
  return true;
}

/** The most efficient action that does not contribute to the goal directly but produces EP (fills nodes). */
export function genericEp(s: SimState, excludeRaw: number, noActivity: boolean): number {
  let best = -1;
  let bestFill = Infinity;
  for (let m = 0; m < 6; m++) {
    if (m === excludeRaw || charges(s, m) === 0) continue;
    const c = cap(s, m);
    if (s.mats[m]! + Math.max(1, avgYield(s, m)) > c) continue;
    const fill = s.mats[m]! / c;
    if (fill < bestFill) {
      bestFill = fill;
      best = m;
    }
  }
  if (best >= 0) return harvest(s, best, Math.min(5, charges(s, best)));
  if (!noActivity && s.ilhamCharges > 0 && s.ilham < ilhamCap(s)) return activity(s);
  for (let i = 0; i < s.reqQueue.length; i++) if (safe(s, requestCost(s, s.reqQueue[i]!))) return fulfillRequest(s, i);
  for (const rc of s.cat.recipes) {
    if (rc.kind !== "process" || !s.recipeUnlocked[rc.ix]) continue;
    if (s.mats[rc.outMat]! + rc.outN * 2 > cap(s, rc.outMat) * 0.8) continue;
    if (safe(s, rc.inputs.map(([i, q]) => [i, q * 2] as [number, number])) && rc.inputs.every(([i, q]) => s.mats[i]! >= q * 4)) return craftProcess(s, rc.ix, 2);
  }
  if (s.event.active && s.event.charges > 0) return eventHarvest(s, Math.min(3, s.event.charges));
  if (!noActivity && s.ilhamCharges > 0 && lvl(s, "iskele") >= 1 && s.as >= s.cfg.minigame.fishFromAs) return minigame(s, true);
  // If there is plenty, place a cheap copy (EP 1, docs/24 §3.8 peak rule).
  for (const d of s.cat.decor) {
    if (s.dPeak[d.ix] === 0 || d.source === "paid" || d.coin > s.sikke) continue;
    if (safe(s, d.cost) && d.cost.every(([i, q]) => s.mats[i]! >= q && s.mats[i]! >= cap(s, i) * 0.6)) return place(s, d.ix);
  }
  // Creation is free (K20): it grants EP even when it grants no CP.
  if (s.policy.w.creation > 0 && s.as >= s.cfg.creation.fromAs && lvl(s, "atolye") >= 1) return creation(s);
  // Last resort: remove a placed decor item and get its materials back (docs/24 §1 principle 3, 100% refund).
  if (excludeRaw >= 0) {
    const sec = refundFor(s, excludeRaw);
    if (sec > 0) return sec;
  }
  return idle(s, 30);
}
