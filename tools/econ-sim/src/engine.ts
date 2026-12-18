import { CHANNELS, MATS, type Channel } from "./config";
import { decorForLevel, MI, N_MATS, type Pairs } from "./catalog";
import {
  buyPrice,
  copyCp,
  creationCp,
  dailySikke,
  discoverySikke,
  gScale,
  levelFor,
  minigameSikke,
  novelty,
  parcelPrice,
  questSikke,
  r5,
  requestSikke,
  sellPrice,
} from "./formulas";
import { avgYield, cap, ilhamCap, lvl, OWNER_NATURE, OWNER_VEIN, requestSlots, type OpenRequest, type SimState, type UnlockKind } from "./state";

/**
 * Action engine: the simulator's implementation of the docs/24 rules (EP pool, CP channels, diminishing returns, quota,
 * novelty multiplier, storage cap). Each action returns its duration and advances `s.t`.
 * Time flows only through actions (K15): no counter refills with the clock.
 */

const CH = Object.fromEntries(CHANNELS.map((c, i) => [c, i])) as Record<Channel, number>;
const RAWS = [0, 1, 2, 3, 4, 5];
const regenT = (s: SimState, m: number): number => s.cfg.effort.regenCost[MATS[m]!] ?? 6;
const baseValue = (s: SimState, m: number): number => s.cfg.baseValue[MATS[m]!];

// ---------------------------------------------------------------- time

/** Action duration: mean x jitter + the policy's free play share (non-economic time). */
/** Action duration multiplier (depends on AS; config `times.pace`). */
export function paceAt(s: SimState): number {
  const [a0, p0] = s.cfg.times.pace.from;
  const [a1, p1] = s.cfg.times.pace.to;
  if (s.as <= a0) return p0;
  if (s.as >= a1) return p1;
  return p0 + ((p1 - p0) * (s.as - a0)) / (a1 - a0);
}

export function spend(s: SimState, base: number): number {
  const j = s.cfg.times.jitter;
  const d = base * (1 - j / 2 + j * s.rng.f()) + s.cfg.times.overhead;
  const fp = s.policy.freePlay;
  const total = (d * paceAt(s)) / (1 - fp);
  if (s.ilham >= ilhamCap(s)) s.stats.ilhamCapSec += total;
  s.t += total;
  s.stats.actions++;
  s.lastActionSec = total;
  return total;
}

// ---------------------------------------------------------------- units

export function earn(s: SimState, n0: number, reason: string, exempt = false): void {
  const mul = exempt ? undefined : s.cfg.income.mul[reason];
  const n = mul === undefined ? n0 : Math.max(0, r5(n0 * mul));
  if (n <= 0) return;
  s.sikke += n;
  s.cosBudget += n * s.cfg.cosmetics.share;
  s.stats.sikkeIn[reason] = (s.stats.sikkeIn[reason] ?? 0) + n;
}

export function pay(s: SimState, n: number, reason: string): void {
  if (n <= 0) return;
  s.sikke -= n;
  s.stats.sikkeOut[reason] = (s.stats.sikkeOut[reason] ?? 0) + n;
}

export function hasMats(s: SimState, cost: Pairs, mult = 1): boolean {
  for (const [m, q] of cost) if (s.mats[m]! < q * mult) return false;
  return true;
}

export function payMats(s: SimState, cost: Pairs, mult = 1): void {
  for (const [m, q] of cost) s.mats[m]! -= q * mult;
}

/** Reward materials may exceed the cap (docs/24 §3.9 rule 3). */
export function giveMats(s: SimState, cost: Pairs): void {
  for (const [m, q] of cost) {
    s.mats[m]! += q;
    s.matSeen[m] = true;
  }
}

export function logUnlock(s: SimState, kind: UnlockKind): void {
  s.log.push({ t: s.t, day: s.day, as: s.as, kind });
}

// ---------------------------------------------------------------- CP and AS

/** Grants CP; if `key` is given and AS >= 21, the novelty multiplier applies (docs/24 §3.2 rule 8). */
export function grantCp(s: SimState, ch: Channel, base: number, key: string | null, forceRepeat = false): number {
  if (base <= 0) return 0;
  const late = s.as >= s.cfg.cp.novelty.fromAs;
  let repeat = forceRepeat;
  if (key !== null) {
    if (s.noveltyKeys.has(key)) repeat = true;
    else s.noveltyKeys.add(key);
  }
  const n = late ? novelty(s.cfg, base, repeat) : base;
  s.cp += n;
  s.stats.cpCh[CH[ch]]! += n;
  if (late) {
    if (repeat) s.stats.cpRepeat21 += n;
    else s.stats.cpNovel21 += n;
  }
  recomputeAs(s);
  drainGranular(s);
  return n;
}

/** Intermediate unlocks: writes an unlock event if the EP threshold has been passed and the release AS cap allows it (one event per frame). */
export function drainGranular(s: SimState): void {
  const g = s.cat.granular;
  const p = s.ep + s.cfg.granular.cpWeight * s.cp;
  while (s.granularIx < g.length && p >= g[s.granularIx]!.ep && g[s.granularIx]!.minCap <= s.asCap) {
    s.granularIx++;
    if (s.t > 0) logUnlock(s, "ara");
  }
}

export function recomputeAs(s: SimState): void {
  const next = levelFor(s.cp, s.asCap, s.cat.thr);
  if (next <= s.as) return;
  while (s.as < next) {
    s.as++;
    logUnlock(s, "as");
    if (s.stats.walletAtAs[s.as] === -1) s.stats.walletAtAs[s.as] = s.sikke;
    // docs/24 §3.2 rule 5: the quota resets on reaching a new AS.
    s.reqQuotaUsed = 0;
    s.photoQuotaUsed = 0;
    if (s.as <= s.cfg.versions[0]!.asCap) s.charParts += s.cfg.pages.charPerAs;
  }
  refreshUnlocks(s);
}

// ---------------------------------------------------------------- unlocks

function makeKnown(s: SimState, d: number): void {
  if (s.dState[d] === 2) return;
  s.dState[d] = 2;
  if (s.dPeak[d] === 0) s.knownUnplaced.push(d);
}

function makeBuyable(s: SimState, d: number): void {
  if (s.dState[d] !== 0) return;
  s.dState[d] = 1;
  s.buyable.push(d);
}

/** Scans lock states when AS, release, buildings or research change. */
export function refreshUnlocks(s: SimState): void {
  const cat = s.cat;
  const pazar = lvl(s, "pazar");
  for (const d of cat.decor) {
    if (s.dState[d.ix] !== 0) continue;
    switch (d.source) {
      case "start":
        makeKnown(s, d.ix);
        break;
      case "as":
        if (s.as >= d.gateAs) {
          makeKnown(s, d.ix);
          if (s.t > 0) logUnlock(s, "tarif");
        }
        break;
      case "lateBuy":
        if (s.vIx >= d.vIx && s.day >= (d.avail ?? 0) && s.as >= d.gateAs) makeBuyable(s, d.ix);
        break;
      case "lateFree":
        if (s.vIx >= d.vIx && s.day >= (d.avail ?? 0) && s.as >= d.gateAs) {
          // New release decor enters the catalog: that is a "new recipe" unlock (docs/24 §3.13).
          if (s.dState[d.ix] !== 2 && s.t > 0) logUnlock(s, "tarif");
          makeKnown(s, d.ix);
        }
        break;
      case "market":
        if (pazar >= 2 && s.as >= d.gateAs) makeBuyable(s, d.ix);
        break;
      default:
        break;
    }
  }
  // Recipes: station level + AS + special requirement (docs/22 §3.3).
  for (const rc of cat.recipes) {
    if (s.recipeUnlocked[rc.ix]) continue;
    if (rc.station >= 0 && s.bld[rc.station]! < rc.stationLevel) continue;
    if (s.as < rc.as) continue;
    if (rc.unlock === "research" && (rc.research < 0 || !s.research[rc.research])) continue;
    if (rc.unlock === "discovery") continue; // unlocked by discovery
    if (rc.unlock === "request" && s.reqServed < 1) continue;
    if (rc.ix >= 0 && rc.id === "recipe.special.musicbox_01" && lvl(s, "muzik") < 1) continue;
    s.recipeUnlocked[rc.ix] = 1;
  }
  releasePendingRecipes(s);
  // Quests.
  for (const q of cat.quests) if (s.quests[q.ix] === 0 && s.as >= q.as && s.vIx >= q.vIx && s.day >= (q.avail ?? 0)) {
    s.quests[q.ix] = 1;
    s.questOpenAct[q.ix] = s.stats.actions;
    // docs/27 §3.2: onStart materials are granted when the quest activates (to a player without the quest too).
    giveMats(s, q.onStart);
  }
  // Discoveries.
  for (const x of cat.disc) {
    if (s.discState[x.ix] !== 0) continue;
    if (x.cat === "marker") {
      if (s.markersRevealed > x.markerSeq) s.discState[x.ix] = 1;
    } else if (x.cat === "season") {
      if (s.event.active && s.as >= x.gateAs) s.discState[x.ix] = 1;
    } else if (s.as >= x.gateAs && s.vIx >= x.vIx && s.day >= (x.avail ?? 0)) s.discState[x.ix] = 1;
  }
}

// ---------------------------------------------------------------- EP pool (docs/24 §3.8)

type EpCat = "harvest" | "place" | "craft" | "activity" | "request" | "discover" | "research" | "create" | "build" | "expand" | "photo";

function regen(s: SimState, r: number): void {
  const T = regenT(s, r);
  const list = s.nodes[r]!;
  while (s.acc[r]! >= T) {
    let best = -1;
    for (let i = 0; i < list.length; i++) {
      const nd = list[i]!;
      if (nd.ch < nd.max && (best < 0 || nd.ch < list[best]!.ch)) best = i;
    }
    if (best < 0) {
      s.acc[r] = T; // at most 1 charge is held
      return;
    }
    list[best]!.ch++;
    s.acc[r]! -= T;
  }
}

export function addEp(s: SimState, e: number, cat: EpCat, harvested = -1): void {
  if (e <= 0) return;
  const eff = s.cfg.effort;
  s.ep += e;
  drainGranular(s);
  for (const r of RAWS) {
    if (cat === "harvest" && r === harvested) continue; // a type cannot refill itself
    if (s.nodes[r]!.length === 0) continue; // core applyEffort: a type without nodes accumulates nothing
    s.acc[r]! += e;
    regen(s, r);
  }
  if (cat !== "activity") {
    s.accIlham += e;
    while (s.accIlham >= eff.ilhamRegen && s.ilhamCharges < eff.ilhamCharges) {
      s.ilhamCharges++;
      s.accIlham -= eff.ilhamRegen;
    }
    if (s.ilhamCharges >= eff.ilhamCharges) s.accIlham = Math.min(s.accIlham, eff.ilhamRegen);
  }
  s.accReq += e;
  const slots = requestSlots(s);
  while (s.accReq >= eff.requestSpawn) {
    if (s.reqQueue.length >= slots) {
      s.accReq = eff.requestSpawn;
      break;
    }
    spawnRequest(s);
    s.accReq -= eff.requestSpawn;
  }
  if (lvl(s, "pazar") >= Math.min(2, s.cfg.cosmetics.enabled ? s.cfg.cosmetics.minPazarLevel : 2)) {
    s.accShelf += e;
    while (s.accShelf >= eff.shelfRefresh) {
      refreshShelf(s);
      s.accShelf -= eff.shelfRefresh;
    }
  }
  if (s.event.active) {
    const ev = s.cfg.event;
    s.event.acc += e;
    while (s.event.acc >= ev.nodeRegen) {
      s.event.acc -= ev.nodeRegen;
      if (s.event.charges < ev.nodes * ev.nodeCharges) s.event.charges++;
      else {
        s.event.acc = Math.min(s.event.acc, ev.nodeRegen);
        break;
      }
    }
    s.event.chainAcc += e;
    while (s.event.chainAcc >= ev.chainEpPerStep && s.event.chainStep < ev.chainSteps) {
      s.event.chainAcc -= ev.chainEpPerStep;
      s.event.chainStep++;
      s.event.tokens += Math.round(ev.chain / ev.chainSteps);
    }
  }
}

function refreshShelf(s: SimState): void {
  const sh = s.cfg.market.shelf;
  for (let m = 0; m < N_MATS; m++) s.shelf[m] = m <= 3 ? sh.common : m <= 5 ? sh.rare : sh.refined;
  s.cosLeft = s.cfg.cosmetics.products * s.cfg.cosmetics.perCycle;
}

/** Unit price of a cosmetic bundle (by AS; at least 5). */
export const cosmeticPrice = (s: SimState): number => Math.max(5, r5(s.cfg.cosmetics.unitBase * gScale(s.cfg, s.as)));

/** Buy and use a cosmetic bundle: `n` units in one visit (consumed; no CP, EP = crafting). */
export function buyCosmetic(s: SimState, n: number): number {
  const price = cosmeticPrice(s);
  s.cosLeft -= n;
  s.cosBudget -= price * n;
  pay(s, price * n, "kozmetik");
  addEp(s, s.cfg.effort.ep.craftItem * n, "craft");
  return spend(s, s.cfg.times.market + s.cfg.times.craftUnit * n);
}

// ---------------------------------------------------------------- requests (docs/20 §3.5)

function spawnRequest(s: SimState): void {
  const kinds = s.cfg.requests.kinds;
  const pairs = kinds.map((k, i) => [i, k.w] as const);
  let kind = s.rng.weighted(pairs);
  if (kinds[kind]!.id === "foto" && s.as < s.cfg.photo.fromAs) kind = kinds.findIndex((k) => k.id === "etkinlik");
  if (kinds[kind]!.id === "yerlestir" && s.uniqueDecorTotal === 0) kind = 0;
  const z = s.rng.weighted(s.cfg.income.zWeights);
  const type = s.rng.int(0, Math.max(0, s.reqTypes - 1));
  const event = s.event.active && !s.reqQueue.some((r) => r.event) && s.rng.chance(0.34);
  s.reqQueue.push({ kind, z, type, event });
}

/** Material cost of the request (for affordability and policy). */
export function requestCost(s: SimState, r: OpenRequest): Pairs {
  const id = s.cfg.requests.kinds[r.kind]!.id;
  if (id === "malzeme") {
    let best = 0;
    for (const m of [0, 1, 2, 3]) if (s.mats[m]! > s.mats[best]!) best = m;
    return [[best, Math.round(s.cfg.requests.kinds[r.kind]!.mats * r.z)]];
  }
  if (id === "yemek") return [[MI.lif, 2 * Math.ceil(r.z)]];
  if (id === "yerlestir") {
    const d = cheapestPlaced(s);
    return d >= 0 ? s.cat.decor[d]!.cost : [[MI.odun, 2]];
  }
  return [];
}

function cheapestPlaced(s: SimState): number {
  let best = -1;
  let bestU = Infinity;
  for (const d of s.cat.decor) {
    if (s.dPeak[d.ix] === 0 || d.source === "paid") continue;
    let u = 0;
    for (const [, q] of d.cost) u += q;
    if (u < bestU) {
      bestU = u;
      best = d.ix;
    }
    if (u <= 2) break;
  }
  return best;
}

export function fulfillRequest(s: SimState, qi: number): number {
  const r = s.reqQueue[qi]!;
  const k = s.cfg.requests.kinds[r.kind]!;
  const cost = requestCost(s, r);
  payMats(s, cost);
  s.reqQueue.splice(qi, 1);
  const sec = spend(s, k.sec);
  if (k.id === "yerlestir") {
    const d = cheapestPlaced(s);
    if (d >= 0) {
      const peak = s.dPeak[d]!;
      s.dLive[d]!++;
      s.dLivePaid[d]!++;
      if (s.dLive[d]! > peak) {
        if (peak < 3) grantCp(s, "cp.place.copy", copyCp(s.cfg, s.cat.decor[d]!.cp, peak), null, true);
        s.dPeak[d] = peak + 1;
        addEp(s, s.cfg.effort.ep.place, "place");
      }
    }
  }
  earn(s, requestSikke(s.cfg, s.as, r.z), "istek");
  if (s.reqQuotaUsed < s.cfg.cp.request.quota) {
    s.reqQuotaUsed++;
    grantCp(s, "cp.request", s.cfg.cp.request.cp, `req:${r.type}`);
  }
  addEp(s, s.cfg.effort.ep.request, "request");
  s.reqServed++;
  s.stats.requests++;
  if (r.event && s.event.active) s.event.tokens += s.cfg.event.requestTokens;
  if (s.reqServed % s.cfg.requests.recipeEvery === 0) {
    const list = s.cat.requestDecor;
    while (s.reqDecorNext < list.length) {
      const d = list[s.reqDecorNext]!;
      if (s.cat.decor[d]!.gateAs > s.as) break;
      s.reqDecorNext++;
      if (s.dState[d] !== 2) {
        makeKnown(s, d);
        logUnlock(s, "tarif");
        break;
      }
    }
  }
  if (s.reqServed === 1) refreshUnlocks(s);
  return sec;
}

// ---------------------------------------------------------------- gathering and crafting

export function harvest(s: SimState, m: number, k: number): number {
  let sec = 0;
  const c = cap(s, m);
  for (let i = 0; i < k; i++) {
    let best = -1;
    const list = s.nodes[m]!;
    for (let j = 0; j < list.length; j++) {
      const nd = list[j]!;
      if (nd.ch > 0 && (best < 0 || nd.y > list[best]!.y)) best = j;
    }
    if (best < 0) break;
    const nd = list[best]!;
    s.stats.harvestAttempts++;
    if (s.mats[m]! + nd.y > c) {
      // docs/23 §3.4: a gather that does not fit is not started; no charge is spent.
      s.stats.harvestCapHits++;
      sec += spend(s, s.cfg.times.harvest * 0.5);
      break;
    }
    nd.ch--;
    s.mats[m]! += nd.y;
    s.matSeen[m] = true;
    if (nd.owner === buildingOwner(s.cat.bIx["bahce"]!) && lvl(s, "bahce") >= 2 && s.seeds < s.cfg.pages.seeds && s.rng.chance(s.cfg.pages.seedChance)) s.seeds++;
    sec += spend(s, s.cfg.times.harvest);
    addEp(s, s.cfg.effort.ep.harvest, "harvest", m);
  }
  return sec;
}

export function craftProcess(s: SimState, rc: number, qty: number): number {
  const r = s.cat.recipes[rc]!;
  payMats(s, r.inputs, qty);
  s.mats[r.outMat]! += r.outN * qty;
  s.matSeen[r.outMat] = true;
  markLearned(s, rc);
  const sec = spend(s, s.cfg.times.craftBase + s.cfg.times.craftUnit * qty);
  addEp(s, s.cfg.effort.ep.craftProcess * qty, "craft");
  return sec;
}

function markLearned(s: SimState, rc: number): void {
  if (s.recipeLearned[rc]) return;
  s.recipeLearned[rc] = 1;
  s.recipesDistinct++;
  const g = s.cat.recipes[rc]!.pageGroup;
  s.recipesByGroup[g]++;
}

/** First production at a station: the recipe is learned, a ready copy arrives (docs/22 §3.4 step 5). */
export function learnRecipe(s: SimState, rc: number): number {
  const r = s.cat.recipes[rc]!;
  payMats(s, r.inputs);
  if (r.ilham > 0) s.ilham -= r.ilham;
  markLearned(s, rc);
  logUnlock(s, "tarif");
  if (r.kind === "wear") s.charParts++;
  if (r.isPart) {
    s.partTypesAvail++;
    s.partTypes10++;
  }
  if (r.decor >= 0) {
    makeKnown(s, r.decor);
    s.dReady[r.decor]!++;
  }
  const sec = spend(s, s.cfg.times.craftBase + s.cfg.times.craftUnit);
  addEp(s, s.cfg.effort.ep.craftItem, "craft");
  return sec;
}

// ---------------------------------------------------------------- placement (docs/24 §3.2 peak rule)

export function place(s: SimState, d: number): number {
  const def = s.cat.decor[d]!;
  if (s.dReady[d]! > 0) s.dReady[d]!--;
  else {
    payMats(s, def.cost);
    pay(s, def.coin, "kopya");
    s.dLivePaid[d]!++;
  }
  s.dLive[d]!++;
  const peak = s.dPeak[d]!;
  if (s.dLive[d]! <= peak) {
    // Peak rule: remove-and-replace / placing again grants no CP or EP (docs/24 §3.2 rule 1).
    return spend(s, s.cfg.times.place);
  }
  if (peak === 0) {
    grantCp(s, "cp.place.unique", def.cp, null);
    const i = s.knownUnplaced.indexOf(d);
    if (i >= 0) s.knownUnplaced.splice(i, 1);
    if (def.source !== "paid") {
      s.uniqueDecorTotal++;
      s.uniqueDecorByV[def.vIx]!++;
      if (def.vIx === 0) s.uniqueDecor10++;
    }
    if (def.seat) s.seatPlaced = true;
  }
  // Decor carrying `gather` in content (tree, rock) adds a resource node to the island (docs/23 §3.3).
  if (def.gather) s.nodes[def.gather.mat]!.push({ max: def.gather.max, ch: newCharge(s, def.gather.max), y: def.gather.y, owner: OWNER_NATURE });
  if (peak > 0 && peak < 3) {
    // docs/24 §3.2 rule 8: a copy always counts as a repeat.
    grantCp(s, "cp.place.copy", copyCp(s.cfg, def.cp, peak), null, true);
  }
  s.dPeak[d] = peak + 1;
  const sec = spend(s, s.cfg.times.place);
  addEp(s, s.cfg.effort.ep.place, "place");
  checkPages(s);
  return sec;
}

/** Delete a copy produced with materials: 100% of the materials are refunded (docs/23 §3.5); CP is not taken back. */
export function refundFor(s: SimState, m: number): number {
  let best = -1;
  let bestQ = 0;
  for (const d of s.cat.decor) {
    if (s.dLivePaid[d.ix] === 0) continue;
    for (const [i, q] of d.cost) if (i === m && q > bestQ) {
      bestQ = q;
      best = d.ix;
    }
  }
  if (best < 0) return 0;
  const def = s.cat.decor[best]!;
  s.dLivePaid[best]!--;
  s.dLive[best]!--;
  for (const [i, q] of def.cost) s.mats[i]! += q;
  s.stats.refunds++;
  return spend(s, s.cfg.times.place);
}

export function buyRecipe(s: SimState, d: number): number {
  const def = s.cat.decor[d]!;
  pay(s, def.price, "tarif");
  const i = s.buyable.indexOf(d);
  if (i >= 0) s.buyable.splice(i, 1);
  s.dState[d] = 0;
  makeKnown(s, d);
  logUnlock(s, "tarif");
  return spend(s, s.cfg.times.buyRecipe);
}

// ---------------------------------------------------------------- buildings

export function buildOrUpgrade(s: SimState, b: number): number {
  const def = s.cat.buildings[b]!;
  const L = s.bld[b]! + 1;
  const lv = def.levels[L - 1]!;
  pay(s, lv.sikke, L === 1 ? "bina" : "yukseltme");
  payMats(s, lv.mats);
  s.bld[b] = L;
  logUnlock(s, L === 1 ? "bina" : "seviye");
  const sec = spend(s, L === 1 ? s.cfg.times.build : s.cfg.times.upgrade);
  addEp(s, s.cfg.effort.ep.build, "build");
  applyBuilding(s, b, L);
  grantCp(s, L === 1 ? "cp.building.place" : "cp.building.upgrade", lv.cp, null);
  refreshUnlocks(s);
  checkPages(s);
  return sec;
}

/** Starting charge of a new node: core `gather` starts a new node empty (configurable). */
export const newCharge = (s: SimState, max: number): number => (s.cfg.nodes.newFull ? max : 0);

/** Rebuilds building nodes by level; existing charges are kept. */
function setNodes(s: SimState, m: number, owner: number, count: number, max: number, y: number): void {
  const list = s.nodes[m]!;
  const own = list.filter((n) => n.owner === owner);
  const rest = list.filter((n) => n.owner !== owner);
  const next = [];
  for (let i = 0; i < count; i++) {
    const prev = own[i];
    next.push({ max, ch: prev ? Math.min(prev.ch, max) : newCharge(s, max), y, owner });
  }
  s.nodes[m] = [...rest, ...next];
}

/** Owner of building nodes: building index + 10 (separate from natural/vein nodes). */
export const buildingOwner = (b: number): number => 10 + b;

function applyBuilding(s: SimState, b: number, L: number): void {
  const def = s.cat.buildings[b]!;
  const lv = def.levels[L - 1]!;
  for (const g of lv.gather) setNodes(s, g.mat, buildingOwner(b), g.slots, g.max, g.y);
  if (def.id === "hayvan") checkPets(s);
  for (const d of decorForLevel(s.cat, b, L)) makeKnown(s, d);
}

export function checkPets(s: SimState): void {
  // docs/21 example: leave 5 fish in total -> cat; as many friendship paths as the Animal Corner level (active pets 1/2/3).
  const hv = Math.min(3, lvl(s, "hayvan"));
  while (s.pets < hv && s.fishCaught >= 5 * (s.pets + 1)) {
    s.pets++;
    logUnlock(s, "hayvan");
  }
}

// ---------------------------------------------------------------- parcels (docs/09)

export function nextParcel(s: SimState): { n: number; row: (typeof s.cfg.parcels)[number] | undefined; price: number } {
  const n = s.parcels - s.cfg.parcel.start;
  return { n, row: s.cfg.parcels[n], price: parcelPrice(s.cfg, n) };
}

/** Unlock orders of the marked parcels (0-based n); 10 of the 32 parcels (docs/09 §3.8). ASSUMPTION. */
const MARKER_OPENINGS = [1, 3, 6, 9, 12, 15, 18, 21, 25, 29];

export function openParcel(s: SimState): number {
  const { n, row, price } = nextParcel(s);
  if (!row) return 0;
  pay(s, price, "parsel");
  payMats(s, toCost(row.mats));
  s.parcels++;
  logUnlock(s, "parsel");
  const sec = spend(s, s.cfg.times.parcel);
  addEp(s, s.cfg.effort.ep.expand, "expand");
  addParcelNodes(s, n);
  if (MARKER_OPENINGS.includes(n)) {
    s.markersRevealed++;
    refreshUnlocks(s);
  }
  return sec;
}

function toCost(c: Partial<Record<string, number>>): Pairs {
  const out: Pairs = [];
  for (const [k, v] of Object.entries(c)) if (v) out.push([MI[k as keyof typeof MI], v]);
  return out;
}

export const parcelCost = (row: { mats: Partial<Record<string, number>> }): Pairs => toCost(row.mats);

function addParcelNodes(s: SimState, n: number): void {
  const t = s.cfg.parcelTemplates;
  const nd = s.cfg.nodes;
  const tpl = s.rng.weighted(Object.entries(t.weights) as [string, number][]);
  const push = (m: number, spec: { max: number; y: number }, count: number): void => {
    for (let i = 0; i < count; i++) s.nodes[m]!.push({ max: spec.max, ch: newCharge(s, spec.max), y: spec.y, owner: OWNER_NATURE });
  };
  if (tpl === "grove") push(MI.odun, nd.tree, s.rng.int(4, 6));
  else if (tpl === "rocks") push(MI.tas, nd.rock, s.rng.int(3, 4));
  else if (tpl === "meadow") push(MI.lif, nd.reed, 1);
  else {
    push(MI.odun, nd.tree, s.rng.int(0, 2));
    push(MI.tas, nd.rock, s.rng.int(0, 2));
  }
  const coastal = s.rng.chance(t.coastal) || tpl === "beach" || tpl === "cove";
  if (coastal) {
    push(MI.lif, nd.reed, s.rng.int(0, 1));
    push(MI.kil, nd.claybank, s.rng.int(0, 1));
  }
  // docs/23 §3.3: a clay bed is guaranteed on the first parcel; 4 trees, 3 rocks and 2 clay beds in the first 8 parcels.
  const natural = (m: number): number => s.nodes[m]!.filter((x) => x.owner === OWNER_NATURE).length;
  if (n === 0 && natural(MI.kil) === 0) push(MI.kil, nd.claybank, 1);
  if (n === t.guarantee.by - 1) {
    const g = t.guarantee;
    push(MI.odun, nd.tree, Math.max(0, g.trees + nd.startTrees.count - natural(MI.odun)));
    push(MI.tas, nd.rock, Math.max(0, g.rocks + nd.startRocks.count - natural(MI.tas)));
    push(MI.kil, nd.claybank, Math.max(0, g.claybanks - natural(MI.kil)));
  }
}

export function doMilestone(s: SimState, k: number): number {
  const m = s.cfg.milestones[k]!;
  payMats(s, toCost(m.deliver));
  payMats(s, toCost(m.component));
  s.ktDone[k] = true;
  logUnlock(s, "proje");
  if (m.partTypes > 0) {
    s.partTypesAvail += m.partTypes;
    if (m.total <= s.cfg.versions[0]!.parcelCap) s.partTypes10 += m.partTypes;
    s.families++;
    logUnlock(s, "aile");
  }
  return spend(s, s.cfg.times.parcel * 2);
}

// ---------------------------------------------------------------- research (docs/65)

export function doResearch(s: SimState, r: number): number {
  const node = s.cat.research[r]!;
  s.ilham -= node.cost;
  s.research[r] = 1;
  s.researchDone++;
  s.maxTier = Math.max(s.maxTier, node.tier);
  logUnlock(s, "arastirma");
  if (node.partTypes > 0) {
    s.partTypesAvail += node.partTypes;
    if (node.vIx === 0) s.partTypes10 += node.partTypes;
    s.families++;
  }
  for (const d of node.decor) makeKnown(s, d);
  const sec = spend(s, s.cfg.times.research);
  addEp(s, s.cfg.effort.ep.research, "research");
  refreshUnlocks(s);
  return sec;
}

// ---------------------------------------------------------------- discovery

/** Condition: night is 12 min of a 40-minute cycle (docs/61 §8), weather 20% rain; Observatory L1/L2 provides it at any time (docs/63 §3.3). */
export function conditionMet(s: SimState, need: 0 | 1 | 2): boolean {
  if (need === 0) return true;
  const gz = lvl(s, "gozlem");
  const d = s.cfg.discoveries;
  if (need === 1) return gz >= 1 || s.t % d.dayCycleSec >= d.nightFromSec;
  return gz >= 2 || Math.floor(s.t / d.rainEverySec) % d.rainOneIn === 0;
}

export function discover(s: SimState, x: number): number {
  const def = s.cat.disc[x]!;
  s.discState[x] = 2;
  s.discoveries++;
  s.discByCat[def.cat] = (s.discByCat[def.cat] ?? 0) + 1;
  s.discByV[def.vIx]!++;
  logUnlock(s, "kesif");
  const [lo, hi] = s.cfg.discoveries.setupSec;
  const sec = spend(s, s.rng.range(lo, hi));
  earn(s, discoverySikke(s.cfg, s.as), "kesif");
  giveMats(s, def.mats);
  for (const nd of def.nodes) for (let i = 0; i < nd.count; i++) s.nodes[nd.mat]!.push({ max: nd.max, ch: newCharge(s, nd.max), y: nd.y, owner: OWNER_VEIN });
  for (const d of def.decor) makeKnown(s, d);
  if (def.partTypes > 0) {
    s.partTypesAvail += def.partTypes;
    if (def.vIx === 0) s.partTypes10 += def.partTypes;
    s.families++;
    logUnlock(s, "aile");
  }
  if (def.recipe >= 0 && !s.recipeUnlocked[def.recipe]) s.pendingRecipes.push(def.recipe);
  addEp(s, s.cfg.effort.ep.discover, "discover");
  grantCp(s, "cp.discovery", def.cp, null);
  refreshUnlocks(s);
  checkPages(s);
  return sec;
}

/** Recipes unlocked by discovery open once the station level and AS suffice. */
function releasePendingRecipes(s: SimState): void {
  if (s.pendingRecipes.length === 0) return;
  const keep: number[] = [];
  for (const rc of s.pendingRecipes) {
    const r = s.cat.recipes[rc]!;
    if (s.bld[r.station]! >= r.stationLevel && s.as >= r.as) s.recipeUnlocked[rc] = 1;
    else keep.push(rc);
  }
  s.pendingRecipes = keep;
}

// ---------------------------------------------------------------- Creation, photo, event

export function creation(s: SimState): number {
  const p = s.policy;
  const parts = s.rng.int(p.creationParts[0], p.creationParts[1]);
  const remaining = Math.max(0, s.partTypesAvail - s.partTypesUsed);
  const [nlo, nhi] = s.cfg.creation.newTypes;
  const newTypes = Math.min(remaining, s.rng.int(nlo, nhi), parts);
  const sec = spend(s, s.rng.range(p.creationSec[0], p.creationSec[1]));
  const order = s.creations + 1;
  const base = creationCp(s.cfg, newTypes, parts, order);
  // docs/24 §3.2 rule 8: similarity class = dominant family + size class.
  const sizeClass = parts < 10 ? 0 : parts < 25 ? 1 : 2;
  const cls = s.rng.int(0, Math.max(0, s.families - 1)) * 3 + sizeClass;
  const got = grantCp(s, "cp.creation.finish", base, `cre:${cls}`);
  s.creationClasses.add(cls);
  // New-type CP exists only in the finish formula (5 * newTypes); there is no separate cp.part.first reward (no double counting).
  s.partTypesUsed += newTypes;
  if (got > 0) s.creations++;
  addEp(s, got > 0 ? s.cfg.effort.ep.create : s.cfg.effort.ep.createNoCp, "create");
  return sec;
}

/** Weekly theme album: unused themes of past weeks count as new keys (docs/28 §3.6). */
export function photo(s: SimState): number {
  const sec = spend(s, s.cfg.photo.sec);
  const week = Math.floor(s.day / 7);
  let key: string;
  if (s.photoWeeksUsed <= week) {
    key = `photo:${s.photoWeeksUsed}`;
    s.photoWeeksUsed++;
  } else key = `photo:${week}`;
  if (s.photoQuotaUsed < s.cfg.cp.photo.quota) {
    s.photoQuotaUsed++;
    grantCp(s, "cp.photo", s.cfg.cp.photo.cp, key);
  }
  s.stats.photos++;
  addEp(s, s.cfg.effort.ep.photo, "photo");
  return sec;
}

/** Interaction point types that grant Inspiration: House, Garden, seats, building activities (ASSUMPTION). */
export function activityPoints(s: SimState): number {
  let n = 0;
  if (lvl(s, "ev") >= 1) n++;
  if (lvl(s, "bahce") >= 1) n++;
  if (s.seatPlaced) n++;
  if (lvl(s, "ev") >= 2) n++;
  for (const id of ["kutuphane", "muzik", "spor", "plaj", "park", "hayvan"]) if (lvl(s, id) >= 1) n++;
  return n;
}

export function ilhamPerUse(s: SimState): number {
  const eg = Math.min(10, 1 + Math.floor(s.activities / s.cfg.ilham.egilimPerLevel));
  return s.cfg.ilham.perUseBase + Math.floor(eg / 3);
}

export function activity(s: SimState): number {
  const sec = spend(s, s.cfg.activity.sec);
  const alternate = activityPoints(s) >= 2;
  if (s.ilhamCharges > 0 && s.ilham < ilhamCap(s)) {
    s.ilhamCharges--;
    let gain = ilhamPerUse(s);
    if (!alternate) gain = Math.floor(gain / 2);
    s.ilham = Math.min(ilhamCap(s), s.ilham + gain);
    if (alternate) addEp(s, s.cfg.effort.ep.activity, "activity");
  }
  s.activities++;
  if (lvl(s, "kutuphane") >= 3 && s.cards < s.cfg.pages.cards && s.rng.chance(s.cfg.pages.cardChance)) s.cards++;
  return sec;
}

export function minigame(s: SimState, fishing: boolean): number {
  const sec = spend(s, s.cfg.minigame.sec);
  s.ilhamCharges--;
  s.ilham = Math.min(ilhamCap(s), s.ilham + ilhamPerUse(s));
  // Coins only on the first find (new fish species / new record); a repeat round grants no Coins (docs/24 §3.5).
  let first = false;
  if (fishing) {
    s.fishCaught++;
    const speciesCap = Math.min(s.cfg.pages.fish, [0, 6, 12, 18, 22, 24][lvl(s, "iskele")] ?? 24);
    if (s.fishSpecies < speciesCap && s.rng.chance(0.5)) {
      s.fishSpecies++;
      first = true;
    }
    checkPets(s);
  } else {
    const recCap = [0, 0, 8, 16, 20, 24][lvl(s, "muzik")] ?? 24;
    if (s.records < Math.min(recCap, 12) && s.rng.chance(0.5)) {
      s.records++;
      first = true;
    }
  }
  if (first) earn(s, minigameSikke(s.cfg, s.as), "minioyun");
  addEp(s, s.cfg.effort.ep.minigame, "activity");
  checkPages(s);
  return sec;
}

export function museumExhibit(s: SimState): number {
  s.museum++;
  const v = s.cat.buildings[s.cat.bIx["muze"]!]!.vIx;
  grantCp(s, "cp.museum", Math.round(s.cfg.cp.museum.cp * s.cat.scale[v]!), null);
  addEp(s, s.cfg.effort.ep.place, "place");
  return spend(s, 15);
}

export const museumSlots = (s: SimState): number => s.cfg.cp.museum.slots[lvl(s, "muze")] ?? 0;
export const museumItems = (s: SimState): number => s.fishSpecies + s.records + s.discoveries;

// ---------------------------------------------------------------- Market (docs/24 §3.10)

export function sellSurplus(s: SimState, force = false): number {
  const pz = lvl(s, "pazar");
  let got = 0;
  for (let m = 0; m < N_MATS; m++) {
    if (m >= 6 && pz < 3) continue;
    const c = cap(s, m);
    const hi = force ? 0.5 : 0.85;
    if (s.mats[m]! >= c * hi) {
      const sell = s.mats[m]! - Math.floor(c * (force ? 0.35 : 0.6));
      if (sell <= 0) continue;
      s.mats[m]! -= sell;
      got += sell * sellPrice(s.cfg, baseValue(s, m), s.as);
    }
  }
  earn(s, got, "pazar");
  return spend(s, s.cfg.times.market);
}

export function marketBuy(s: SimState, m: number, qty: number): number {
  const v = baseValue(s, m);
  const n = Math.min(qty, s.shelf[m]!, Math.floor(s.sikke / buyPrice(s.cfg, v, s.as)));
  if (n > 0) {
    s.shelf[m]! -= n;
    s.mats[m]! += n;
    pay(s, n * buyPrice(s.cfg, v, s.as), "pazar");
  }
  return spend(s, s.cfg.times.market);
}

export const unitBuyPrice = (s: SimState, m: number): number => buyPrice(s.cfg, baseValue(s, m), s.as);

// ---------------------------------------------------------------- quests, suggestions, pages

export function claimableQuests(s: SimState): number[] {
  const out: number[] = [];
  for (const q of s.cat.quests) if (s.quests[q.ix] === 1 && s.stats.actions - s.questOpenAct[q.ix]! >= q.actions) out.push(q.ix);
  return out;
}

export function claimQuest(s: SimState, q: number): number {
  const def = s.cat.quests[q]!;
  s.quests[q] = 2;
  earn(s, def.sikke > 0 || def.k === 0 ? def.sikke : questSikke(s.cfg, def.as, def.k), "gorev", q < s.cfg.quests.tutorialCount);
  if (def.ilham > 0) s.ilham = Math.min(ilhamCap(s), s.ilham + def.ilham);
  giveMats(s, def.rewardMats);
  s.t += def.wait; // tutorial narration: no other action happens during the same time
  if (def.inci > 0) {
    s.inci += def.inci;
    s.storyEnds++;
    logUnlock(s, "hikaye");
  }
  return spend(s, s.cfg.times.claim);
}

export function doDaily(s: SimState): number {
  s.dailyLeft--;
  s.dailyAct = s.stats.actions;
  earn(s, dailySikke(s.cfg, s.as), "oneri");
  return spend(s, 20);
}

/** Page condition; once complete, the reward is claimed immediately (docs/26 §3.3). */
export function checkPages(s: SimState): void {
  const cat = s.cat;
  for (const p of cat.pages) {
    if (s.pages[p.ix]) continue;
    if (p.vIx > s.vIx) continue;
    if (pageProgress(s, p.kind, p.arg) < p.need) continue;
    s.pages[p.ix] = 1;
    s.pagesClaimed++;
    s.inci += p.inci;
    logUnlock(s, "sayfa");
    if (s.pageRewardNext < cat.pageRewardDecor.length) makeKnown(s, cat.pageRewardDecor[s.pageRewardNext++]!);
    s.t += s.cfg.times.claim;
    grantCp(s, "cp.collection.page", p.cp, null);
  }
}

export function pageProgress(s: SimState, kind: string, arg: number): number {
  switch (kind) {
    case "decor":
      return s.uniqueDecor10;
    case "char":
      return s.charParts;
    case "pet":
      return s.pets;
    case "bld": {
      const set = s.cfg.pages.bldSets[arg] ?? [];
      return set.filter((id) => lvl(s, id) >= 1).length;
    }
    case "mat":
      return s.matSeen.filter(Boolean).length;
    case "theme":
      return 1 + (s.as >= 9 ? 6 : 0) + (s.as >= 20 ? 1 : 0);
    case "record":
      return s.records;
    case "disc": {
      const cats = ["marker", "night", "dayWeather", "hidden"];
      return s.discByCat[cats[arg]!] ?? 0;
    }
    case "fish":
      return s.fishSpecies;
    case "seed":
      return s.seeds;
    case "recipe":
      return s.recipesByGroup[arg as 0 | 1];
    case "card":
      return s.cards;
    case "lateDecor":
      return s.uniqueDecorByV[arg] ?? 0;
    case "lateDisc":
      return s.discByV[arg] ?? 0;
    default:
      return 0;
  }
}

// ---------------------------------------------------------------- release, event, paid pack

export function setVersion(s: SimState, vIx: number): void {
  while (s.vIx < vIx) {
    s.vIx++;
    const v = s.cfg.versions[s.vIx]!;
    s.asCap = v.asCap;
    s.parcelCap = v.parcelCap;
    s.partTypesAvail += s.cat.partTypesByVersion[s.vIx] ?? 0;
    s.families += s.cat.familiesByVersion[s.vIx] ?? 0;
    s.reqTypes += s.cat.requestTypesByVersion[s.vIx] ?? 0;
  }
  // docs/24 §3.3: when the cap rises, accumulated CP is applied retroactively.
  recomputeAs(s);
  drainGranular(s);
  refreshUnlocks(s);
}

export function updateEvent(s: SimState): void {
  const ev = s.cfg.event;
  const yearDay = ((s.day - ev.startDay) % 365 + 365) % 365;
  const windowIx = Math.floor((s.day - ev.startDay) / 365);
  const inWindow = s.day >= ev.startDay && yearDay < ev.length;
  if (inWindow && !s.event.active && s.as >= ev.minAs) {
    s.event.active = true;
    s.event.windowIx = windowIx;
    s.event.charges = ev.nodes * ev.nodeCharges;
    s.event.chainStep = 0;
    s.event.chainAcc = 0;
    refreshUnlocks(s);
  } else if (!inWindow && s.event.active) {
    // docs/28 §3.4: leftover tokens are converted into Coins.
    earn(s, s.event.tokens * r5(ev.length > 0 ? s.cfg.income.eventToken * gScale(s.cfg, s.as) : 0), "jeton");
    s.event.tokens = 0;
    s.event.shopAtEnd.push(s.event.shop);
    s.event.shop = 0;
    s.event.active = false;
  }
}

export function eventHarvest(s: SimState, k: number): number {
  let sec = 0;
  for (let i = 0; i < k && s.event.charges > 0; i++) {
    s.event.charges--;
    s.event.tokens++;
    sec += spend(s, s.cfg.times.harvest);
    addEp(s, s.cfg.effort.ep.harvest, "harvest", -1);
  }
  return sec;
}

export function eventShopBuy(s: SimState): number {
  const ev = s.cfg.event;
  const price = Math.round(ev.shopTotal / ev.shopItems);
  s.event.tokens -= price;
  const item = s.event.shop++;
  const list = s.cat.eventDecor;
  if (s.event.windowIx === 0 && item < list.length) makeKnown(s, list[item]!);
  return spend(s, s.cfg.times.buyRecipe);
}

export function grantPaidPack(s: SimState, n: number): void {
  const list = s.cat.paidDecor;
  for (let i = 0; i < n && s.paidOwned < list.length; i++) {
    const d = list[s.paidOwned++]!;
    s.dState[d] = 2;
    s.dReady[d]! += s.cfg.paid.giftCopies;
  }
}

/**
 * Placing the gift copy of paid decor: CP 0 and EP 0 (core `placement`: without `cpValue`, markUnique/gather.effort
 * is not derived); the placement time is inside the free play share, so no net time or random sequence is spent.
 * This way the trajectories of paying and non-paying players are exactly identical (A9).
 */
export function placePaid(s: SimState, d: number): number {
  s.dReady[d]!--;
  s.dPeak[d]!++;
  s.dLive[d]!++;
  return 0;
}

export function idle(s: SimState, sec: number): number {
  const t = spend(s, sec);
  s.stats.noGoalSec += t;
  return t;
}

/** Estimated time (s) to acquire one unit of a raw material; Infinity if there is no node. */
export function rawUnitSec(s: SimState, m: number, secPerEp: number): number {
  const y = avgYield(s, m);
  if (y <= 0) return Infinity;
  const T = regenT(s, m);
  return (s.cfg.times.harvest + T * secPerEp) / y;
}
