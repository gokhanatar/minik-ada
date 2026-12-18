import { CHANNELS, type Policy, type Profile, type SimConfig } from "./config";
import { MI, N_MATS, parseCost, storageCap, toPairs, type Catalog } from "./catalog";
import { SimRng } from "./rng";

/** Node owner: natural, Garden bed (seed collection), Grove/Quarry, Pier, discovery vein. */
export const OWNER_NATURE = 0;
export const OWNER_GARDEN = 1;
export const OWNER_KORU = 2;
export const OWNER_ISKELE = 3;
export const OWNER_VEIN = 4;

/** Resource node (docs/23 §3.3). */
export interface Node {
  max: number;
  ch: number;
  y: number;
  owner: number;
}

export interface OpenRequest {
  kind: number;
  z: number;
  type: number;
  event: boolean;
}

export type UnlockKind = "as" | "bina" | "seviye" | "parsel" | "arastirma" | "tarif" | "sayfa" | "hayvan" | "kesif" | "aile" | "proje" | "hikaye" | "ara";

export interface UnlockEvent {
  t: number;
  day: number;
  as: number;
  kind: UnlockKind;
}

export const BLOCK_UNITS = ["sikke", "ilham", "odun", "tas", "lif", "kil", "metal", "kristal", "tahta", "tugla", "kumas", "cam"] as const;
export const UNIT_SIKKE = 0;
export const UNIT_ILHAM = 1;
export const unitOfMat = (m: number): number => 2 + m;

export interface SimStats {
  harvestAttempts: number;
  harvestCapHits: number;
  harvestOnlyUnits: number;
  blockedSec: number;
  blockedByUnit: number[];
  noGoalSec: number;
  ilhamCapSec: number;
  inflatedSec: number;
  ratioSec: number;
  sikkeIn: Record<string, number>;
  sikkeOut: Record<string, number>;
  cpCh: number[];
  cpNovel21: number;
  cpRepeat21: number;
  walletAtAs: number[];
  achievementDay: number[][];
  requests: number;
  photos: number;
  actions: number;
  refunds: number;
}

export interface SimState {
  cfg: SimConfig;
  cat: Catalog;
  rng: SimRng;
  policy: Policy;
  profile: Profile;
  /** Net play time (s) and calendar day. */
  t: number;
  day: number;
  vIx: number;
  asCap: number;
  parcelCap: number;
  cp: number;
  as: number;
  sikke: number;
  ilham: number;
  inci: number;
  mats: number[];
  matSeen: boolean[];
  bld: number[];
  parcels: number;
  ktDone: boolean[];
  research: Uint8Array;
  maxTier: number;
  researchDone: number;
  /** Decor state: 0 locked, 1 purchasable, 2 known. */
  dState: Uint8Array;
  dPeak: Uint8Array;
  /** Live copies on the island and live copies produced with materials (refundable; docs/23 §3.6). */
  dLive: Uint8Array;
  dLivePaid: Uint8Array;
  dReady: Uint16Array;
  knownUnplaced: number[];
  buyable: number[];
  uniqueDecor10: number;
  uniqueDecorByV: number[];
  uniqueDecorTotal: number;
  seatPlaced: boolean;
  recipeLearned: Uint8Array;
  recipeUnlocked: Uint8Array;
  /** Recipes unlocked by discovery whose station is not yet sufficient. */
  pendingRecipes: number[];
  recipesByGroup: [number, number];
  recipesDistinct: number;
  partTypesAvail: number;
  partTypes10: number;
  partTypesUsed: number;
  families: number;
  creations: number;
  creationClasses: Set<number>;
  discState: Uint8Array;
  discByCat: Record<string, number>;
  discByV: number[];
  discoveries: number;
  markersRevealed: number;
  pages: Uint8Array;
  pagesClaimed: number;
  quests: Uint8Array;
  questOpenAct: Int32Array;
  storyEnds: number;
  dailyLeft: number;
  dailyAct: number;
  reqQueue: OpenRequest[];
  reqQuotaUsed: number;
  photoQuotaUsed: number;
  reqServed: number;
  reqTypes: number;
  reqDecorNext: number;
  nodes: Node[][];
  acc: number[];
  accIlham: number;
  ilhamCharges: number;
  accReq: number;
  accShelf: number;
  ep: number;
  shelf: number[];
  /** Cosmetic units left in this shelf cycle. */
  cosLeft: number;
  /** Cosmetic budget: the `share` fraction of earned Coins accumulates here, and purchases are deducted from it. */
  cosBudget: number;
  noveltyKeys: Set<string>;
  photoWeeksUsed: number;
  activities: number;
  charParts: number;
  pets: number;
  fishCaught: number;
  fishSpecies: number;
  records: number;
  seeds: number;
  cards: number;
  museum: number;
  event: { active: boolean; tokens: number; acc: number; charges: number; chainStep: number; chainAcc: number; shop: number; windowIx: number; shopAtEnd: number[] };
  paidOwned: number;
  pageRewardNext: number;
  log: UnlockEvent[];
  /** Intermediate unlock cursor (index into `cat.granular`). */
  granularIx: number;
  stats: SimStats;
  /** Materials reserved for the bot's current goal (side actions do not eat into them). */
  reserve: [number, number][];
  /** Debug trace (only tools fill it). */
  trace?: string[];
  /** When several AS levels are gained in the same frame, unlock events are written one by one. */
  lastActionSec: number;
}

/** Initial state (docs/24 §3.5 200 Coins; House and Garden L1 free; docs/23 starting nodes). */
export function createState(cfg: SimConfig, cat: Catalog, policy: Policy, profile: Profile, seed: number): SimState {
  const nb = cat.buildings.length;
  const nodes: Node[][] = Array.from({ length: 6 }, () => []);
  const st = cfg.nodes;
  for (let i = 0; i < st.startTrees.count; i++) nodes[MI.odun]!.push({ max: st.startTrees.max, ch: st.startTrees.max, y: st.startTrees.y, owner: OWNER_NATURE });
  for (let i = 0; i < st.startRocks.count; i++) nodes[MI.tas]!.push({ max: st.startRocks.max, ch: st.startRocks.max, y: st.startRocks.y, owner: OWNER_NATURE });
  const s: SimState = {
    cfg,
    cat,
    rng: new SimRng(seed),
    policy,
    profile,
    t: 0,
    day: 0,
    vIx: 0,
    asCap: cfg.versions[0]!.asCap,
    parcelCap: cfg.versions[0]!.parcelCap,
    cp: 0,
    as: 1,
    sikke: cfg.sikke.start,
    ilham: 0,
    inci: 0,
    mats: new Array<number>(N_MATS).fill(0),
    matSeen: new Array<boolean>(N_MATS).fill(false),
    bld: new Array<number>(nb).fill(0),
    parcels: cfg.parcel.start,
    ktDone: cfg.milestones.map(() => false),
    research: new Uint8Array(cat.research.length),
    maxTier: 0,
    researchDone: 0,
    dState: new Uint8Array(cat.decor.length),
    dPeak: new Uint8Array(cat.decor.length),
    dLive: new Uint8Array(cat.decor.length),
    dLivePaid: new Uint8Array(cat.decor.length),
    dReady: new Uint16Array(cat.decor.length),
    knownUnplaced: [],
    buyable: [],
    uniqueDecor10: 0,
    uniqueDecorByV: cfg.versions.map(() => 0),
    uniqueDecorTotal: 0,
    seatPlaced: false,
    recipeLearned: new Uint8Array(cat.recipes.length),
    recipeUnlocked: new Uint8Array(cat.recipes.length),
    pendingRecipes: [],
    recipesByGroup: [0, 0],
    recipesDistinct: 0,
    partTypesAvail: cfg.creation.basicParts,
    partTypes10: cfg.creation.basicParts,
    partTypesUsed: 0,
    families: cfg.creation.basicFamilies,
    creations: 0,
    creationClasses: new Set(),
    discState: new Uint8Array(cat.disc.length),
    discByCat: {},
    discByV: cfg.versions.map(() => 0),
    discoveries: 0,
    markersRevealed: 0,
    pages: new Uint8Array(cat.pages.length),
    pagesClaimed: 0,
    quests: new Uint8Array(cat.quests.length),
    questOpenAct: new Int32Array(cat.quests.length),
    storyEnds: 0,
    dailyLeft: 0,
    dailyAct: 0,
    reqQueue: [],
    reqQuotaUsed: 0,
    photoQuotaUsed: 0,
    reqServed: 0,
    reqTypes: cat.requestTypesByVersion[0] ?? 1,
    reqDecorNext: 0,
    nodes,
    acc: new Array<number>(6).fill(0),
    accIlham: 0,
    ilhamCharges: cfg.effort.ilhamCharges,
    accReq: 0,
    accShelf: 0,
    ep: 0,
    shelf: new Array<number>(N_MATS).fill(0),
    cosLeft: 0,
    cosBudget: 0,
    noveltyKeys: new Set(),
    granularIx: 0,
    photoWeeksUsed: 0,
    activities: 0,
    charParts: cfg.pages.charStart,
    pets: 0,
    fishCaught: 0,
    fishSpecies: 0,
    records: 0,
    seeds: 0,
    cards: 0,
    museum: 0,
    event: { active: false, tokens: 0, acc: 0, charges: 0, chainStep: 0, chainAcc: 0, shop: 0, windowIx: -1, shopAtEnd: [] },
    paidOwned: 0,
    pageRewardNext: 0,
    log: [],
    stats: {
      harvestAttempts: 0,
      harvestCapHits: 0,
      harvestOnlyUnits: 0,
      blockedSec: 0,
      blockedByUnit: new Array<number>(12).fill(0),
      noGoalSec: 0,
      ilhamCapSec: 0,
      inflatedSec: 0,
      ratioSec: 0,
      sikkeIn: {},
      sikkeOut: {},
      cpCh: new Array<number>(CHANNELS.length).fill(0),
      cpNovel21: 0,
      cpRepeat21: 0,
      walletAtAs: new Array<number>(cfg.as.max + 1).fill(-1),
      achievementDay: cfg.achievements.map((a) => a.tiers.map(() => -1)),
      requests: 0,
      photos: 0,
      actions: 0,
      refunds: 0,
    },
    reserve: [],
    lastActionSec: 0,
  };
  s.stats.walletAtAs[1] = s.sikke;
  // qst.tutorial.house_01 onStart: starting materials gift.
  for (const [m, q] of toPairs(parseCost(cfg.start.mats))) {
    s.mats[m]! += q;
    s.matSeen[m] = true;
  }
  return s;
}

/** Building level (0 if absent). */
export const lvl = (s: SimState, id: string): number => s.bld[s.cat.bIx[id] ?? -1] ?? 0;

export function cap(s: SimState, m: number): number {
  const di = s.cat.bIx["depo"]!;
  return storageCap(s.cfg, m, s.bld[di]!, 0);
}

export function ilhamCap(s: SimState): number {
  const arr = s.cfg.ilham.capByLibrary;
  return arr[lvl(s, "kutuphane")] ?? arr[arr.length - 1]!;
}

export function requestSlots(s: SimState): number {
  const arr = s.cfg.requests.slotsByKafe;
  return arr[lvl(s, "kafe")] ?? arr[arr.length - 1]!;
}

export function charges(s: SimState, m: number): number {
  let n = 0;
  for (const nd of s.nodes[m]!) n += nd.ch;
  return n;
}

/** Average yield (weighted); 0 if there are no nodes. */
export function avgYield(s: SimState, m: number): number {
  const list = s.nodes[m]!;
  if (list.length === 0) return 0;
  let y = 0;
  for (const nd of list) y += nd.y;
  return y / list.length;
}
