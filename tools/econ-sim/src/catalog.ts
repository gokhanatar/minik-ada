import { MATS, type Cost, type Mat, type SimConfig } from "./config";
import type { SimContent } from "./content";
import { asThresholds, gScale, l6Gate, l7Gate, recipePrice, round10, upgradeSikke } from "./formulas";
import { hash32 } from "./rng";

/**
 * Yapılandırma + içerik -> dizinli dünya kataloğu (binalar, dekorlar, tarifler, araştırma,
 * keşifler, sayfalar, görevler, sürümler). Katalog koşudan bağımsızdır ve sabit tohumla
 * üretilir; Monte Carlo yalnızca oyuncu davranışını değiştirir.
 */

export const MI = Object.fromEntries(MATS.map((m, i) => [m, i])) as Record<Mat, number>;
export const N_MATS = MATS.length;
export type Pairs = [number, number][];

export const toPairs = (cost: Cost): Pairs => {
  const out: Pairs = [];
  for (const m of MATS) {
    const q = cost[m];
    if (q && q > 0) out.push([MI[m], q]);
  }
  return out;
};

/** Malzeme grubu: 0 yaygın ham, 1 nadir ham, 2 işlenmiş (docs/24 §3.9). */
export const matGroup = (ix: number): 0 | 1 | 2 => (ix <= 3 ? 0 : ix <= 5 ? 1 : 2);

/** İlk erişim AS'si (docs/23 §8 ve docs/11 §3.3'ün büyüğü; dekor malzemesi seçerken). */
export const MAT_FIRST_AS = [1, 1, 1, 5, 8, 13, 4, 6, 6, 14];

export interface GatherSpec {
  mat: number;
  slots: number;
  max: number;
  y: number;
}

export interface BLevel {
  L: number;
  as: number;
  tier: number;
  sikke: number;
  mats: Pairs;
  cp: number;
  since: number;
  /** Bu seviyedeki kaynak noktaları (içerikten; yoksa docs/23 tablosundan). */
  gather: GatherSpec[];
  /** Değerler içerik paketinden mi geldi. */
  fromContent: boolean;
}

/** Simülatör bina kimliği -> içerik kimliği. */
export const BUILDING_CONTENT_ID: Record<string, string> = {
  ev: "bld.home.house_01",
  bahce: "bld.nature.garden_01",
  atolye: "bld.home.workshop_01",
  depo: "bld.home.storage_01",
  kafe: "bld.community.cafe_01",
  kutuphane: "bld.knowledge.library_01",
  koru: "bld.nature.grove_quarry_01",
  iskele: "bld.nature.pier_01",
  usta: "bld.home.master_hut_01",
  hayvan: "bld.nature.pet_corner_01",
  gozlem: "bld.knowledge.observatory_01",
  pazar: "bld.community.market_01",
  lab: "bld.knowledge.lab_01",
  muzik: "bld.art.music_studio_01",
  spor: "bld.motion.sports_field_01",
  meydan: "bld.community.plaza_01",
};

export interface BDef {
  ix: number;
  id: string;
  ad: string;
  acilis: number;
  vIx: number;
  levels: BLevel[];
}

export type DecorSource = "start" | "as" | "building" | "research" | "discovery" | "request" | "page" | "market" | "event" | "craft" | "lateBuy" | "lateFree" | "paid";

export interface DDef {
  ix: number;
  id: string;
  size: 0 | 1 | 2;
  cp: number;
  cost: Pairs;
  coin: number;
  source: DecorSource;
  gateAs: number;
  price: number;
  vIx: number;
  craft: number;
  content: boolean;
  seat: boolean;
  /** Doğal kaynak noktası taşıyan dekor (içerik `gather`; ör. ağaç, kaya). */
  gather: GatherSpec | null;
  /** Sürüm içeriğinin damla günü (`versions[].drip`); yoksa sürüm yayın gününden itibaren hepsi açık. */
  avail?: number;
}

export interface CDef {
  ix: number;
  id: string;
  kind: "process" | "item" | "wear" | "food" | "special";
  station: number;
  stationLevel: number;
  inputs: Pairs;
  outMat: number;
  outN: number;
  as: number;
  unlock: string;
  ilham: number;
  research: number;
  decor: number;
  isPart: boolean;
  /** Sayfa grubu: 0 = El İşleri (24), 1 = Dikiş/Deney/Mutfak (16). */
  pageGroup: 0 | 1;
}

export interface RDef {
  ix: number;
  id: string;
  tier: number;
  minAs: number;
  cost: number;
  requires: number;
  vIx: number;
  decor: number[];
  partTypes: number;
  recipes: number[];
}

export type DiscCat = "marker" | "night" | "dayWeather" | "hidden" | "season" | "late";

export interface XDef {
  ix: number;
  /** Damla günü (`versions[].drip`). */
  avail?: number;
  cat: DiscCat;
  gateAs: number;
  /** marker: kaçıncı işaretli parsel (0 tabanlı). */
  markerSeq: number;
  /** 0 koşulsuz, 1 gün evresi (Gözlemevi L1 ile her an), 2 hava (Gözlemevi L2 ile her an). */
  needsCondition: 0 | 1 | 2;
  vIx: number;
  cp: number;
  mats: Pairs;
  nodes: { mat: number; count: number; max: number; y: number }[];
  decor: number[];
  partTypes: number;
  recipe: number;
}

export type PageKind = "decor" | "char" | "pet" | "bld" | "mat" | "theme" | "record" | "disc" | "fish" | "seed" | "recipe" | "card" | "lateDecor" | "lateDisc";

export interface PDef {
  ix: number;
  kind: PageKind;
  need: number;
  arg: number;
  vIx: number;
  cp: number;
  inci: number;
}

export interface QDef {
  ix: number;
  /** Damla günü (`versions[].drip`). */
  avail?: number;
  as: number;
  sikke: number;
  k: number;
  inci: number;
  ilham: number;
  onStart: Pairs;
  /** Ödül malzemesi (alınınca verilir). */
  rewardMats: Pairs;
  /** Öğretici anlatım süresi (sn). */
  wait: number;
  vIx: number;
  actions: number;
}

export interface Catalog {
  thr: number[];
  scale: number[];
  versions: SimConfig["versions"];
  buildings: BDef[];
  bIx: Record<string, number>;
  decor: DDef[];
  recipes: CDef[];
  research: RDef[];
  disc: XDef[];
  pages: PDef[];
  quests: QDef[];
  /** Sürüm başına eklenen parça türü, yaratım ailesi (yenilik sınıfı) ve istek türü. */
  partTypesByVersion: number[];
  familiesByVersion: number[];
  requestTypesByVersion: number[];
  paidDecor: number[];
  eventDecor: number[];
  pageRewardDecor: number[];
  requestDecor: number[];
  marketDecor: number[];
  /** `binaId:seviye` -> o seviyenin açtığı dekor dizinleri. */
  levelDecor: Map<string, number[]>;
  /** Ara açılımlar (EP eşiği artan sırada; `minCap`: görünmesi için gereken sürüm AS tavanı). */
  granular: { ep: number; minCap: number }[];
}

/** "odun 3, tas 2" biçimli maliyet metni. */
export function parseCost(text: string): Cost {
  const out: Cost = {};
  for (const part of text.split(",")) {
    const [k, v] = part.trim().split(" ");
    if (k && v) out[k as Mat] = Number(v);
  }
  return out;
}

/** Sabit tohumlu karıştırma (katalog her koşuda aynı). */
const h = (a: number, b: number): number => hash32(0x5eed ^ a, b);

function versionIndexForGate(cfg: SimConfig, gate: number, minV: number): number {
  for (let v = minV; v < cfg.versions.length; v++) if (cfg.versions[v]!.asCap >= gate) return v;
  return cfg.versions.length - 1;
}

/** Geç sürüm CP ölçeği (plan §3.2; docs/24 §8 açık karar 9). */
export function lateScale(cfg: SimConfig, thr: readonly number[]): number[] {
  const step = (n: number): number => thr[n]! - thr[n - 1]!;
  return cfg.versions.map((v, i) => {
    if (i === 0 || cfg.cp.lateScaleMode === "yok") return 1;
    if (cfg.cp.lateScaleMode === "sabit") return cfg.cp.lateScaleFixed[v.id] ?? 1;
    return (step(v.asCap) / step(cfg.versions[0]!.asCap)) * (cfg.cp.lateBoost[v.id] ?? 1);
  });
}

function capFor(cfg: SimConfig, ix: number, depoLevel: number): number {
  const g = matGroup(ix);
  const arr = g === 0 ? cfg.storage.common : g === 1 ? cfg.storage.rare : cfg.storage.refined;
  return arr[depoLevel] ?? arr[arr.length - 1]!;
}

export function buildCatalog(cfg: SimConfig, content: SimContent): Catalog {
  const thr = asThresholds(cfg);
  const scale = lateScale(cfg, thr);
  const vIxOf = (id: string): number => Math.max(0, cfg.versions.findIndex((v) => v.id === id));

  // --- Binalar (docs/11 §3.7; L6/L7 docs/11 §3.9). İçerikte tanımlı binalar içerikten okunur. ---
  const fallbackGather = (id: string, L: number): GatherSpec[] => {
    const nd = cfg.nodes;
    if (id === "bahce") {
      const s = nd.bahce[L];
      return s ? [{ mat: MI.lif, slots: s.count, max: s.max, y: s.y }] : [];
    }
    if (id === "iskele") {
      const s = nd.iskele[L];
      return s ? [{ mat: MI.kil, slots: s.count, max: s.max, y: s.y }] : [];
    }
    if (id === "koru") {
      const s = nd.koru[L];
      return s ? Object.entries(s).filter(([, v]) => v).map(([m, v]) => ({ mat: MI[m as Mat], slots: v!.count, max: v!.max, y: v!.y })) : [];
    }
    return [];
  };
  const buildings: BDef[] = cfg.buildings.map((b, ix) => {
    const vIx = vIxOf(b.surum);
    const cb = cfg.useContent ? content.buildings.find((x) => x.id === BUILDING_CONTENT_ID[b.id]) : undefined;
    const levels: BLevel[] = b.levels.map((l, i) => {
      const L = i + 1;
      const cl = cb?.levels[i];
      // docs/11 §3.4 tek biçim: L1 araştırma istemez; L3 kademe II; L5 kademe IV.
      const tier = cl ? cl.tier : L === 3 ? 2 : L === 5 ? 4 : 0;
      const as = cl ? cl.as : l.as;
      const since = versionIndexForGate(cfg, as, vIx);
      const cpBase = cl && cl.cp > 0 ? cl.cp : L === 1 ? cfg.cp.buildingPlace : cfg.cp.upgrade[L]!;
      const mats = cl ? toPairs(cl.mats) : toPairs(l.mats);
      const gather = cl && cl.gather.length > 0 ? cl.gather.map((g) => ({ mat: MI[g.mat], slots: g.slots, max: g.max, y: g.y })) : fallbackGather(b.id, L);
      const rawSikke = cl ? cl.sikke : l.sikke;
      // Yükseltme bedeli kapı AS'sine göre ölçeklenir: eski binanın geç seviyesi, açıldığı AS'nin fiyatında kalmasın (docs/24 §3.5, A5).
      const sikke = L >= 3 && rawSikke > 0 ? round10(rawSikke * Math.pow(gScale(cfg, as) / gScale(cfg, Math.min(as, b.acilis)), cfg.building.priceBeta)) : rawSikke;
      return { L, as, tier, sikke, mats, cp: Math.round(cpBase * scale[since]!), since, gather, fromContent: !!cl };
    });
    for (const L of [6, 7]) {
      const gate = L === 6 ? l6Gate(cfg, b.acilis) : l7Gate(cfg, b.acilis);
      const since = versionIndexForGate(cfg, gate, Math.max(1, vIx));
      const f = L === 6 ? cfg.building.l6MatFactor : cfg.building.l7MatFactor;
      const mats: Pairs = levels[4]!.mats.map(([m, q]) => [m, Math.min(Math.round(q * f), Math.floor(capFor(cfg, m, 5) * cfg.storage.maxCostShare))]);
      levels.push({ L, as: gate, tier: L === 7 ? cfg.building.l7ResearchTier : 0, sikke: upgradeSikke(cfg, b.base, L), mats, cp: Math.round(cfg.cp.upgrade[L]! * scale[since]!), since, gather: levels[4]!.gather, fromContent: false });
    }
    return { ix, id: b.id, ad: b.ad, acilis: b.acilis, vIx, levels };
  });
  const bIx = Object.fromEntries(buildings.map((b) => [b.id, b.ix])) as Record<string, number>;

  // --- Tarifler (docs/22 §3.6) ---
  const recipes: CDef[] = cfg.craftRecipes.map((rc, ix) => {
    const isPart = rc.kind === "special" && rc.size === null;
    const group: 0 | 1 = rc.kind === "process" || (rc.kind === "item" && rc.station === "atolye") || (isPart && rc.station === "atolye") ? 0 : 1;
    return {
      ix,
      id: rc.id,
      kind: rc.kind,
      station: bIx[rc.station] ?? -1,
      stationLevel: rc.stationLevel,
      inputs: toPairs(rc.inputs),
      outMat: rc.out ? MI[rc.out.mat] : -1,
      outN: rc.out?.n ?? 0,
      as: rc.as,
      unlock: rc.unlock,
      ilham: rc.ilham ?? 0,
      research: rc.researchId ? cfg.research.findIndex((x) => x.id === rc.researchId) : -1,
      decor: -1,
      isPart,
      pageGroup: group,
    };
  });

  // İçerikteki istasyon tarifleri girdileri geçersiz kılar (`rcp.process.*` <-> `recipe.process.*`).
  if (cfg.useContent) {
    for (const cr of content.recipes) {
      const rc = recipes.find((x) => x.id === cr.id.replace(/^rcp\./, "recipe."));
      if (!rc) continue;
      rc.inputs = toPairs(cr.inputs);
      rc.stationLevel = cr.stationLevel;
    }
  }

  // --- Dekor kataloğu (docs/16 §3.2) ---
  const decor: DDef[] = [];
  const addDecor = (d: Omit<DDef, "ix">): number => {
    decor.push({ ...d, ix: decor.length });
    return decor.length - 1;
  };
  const sizeCp = (size: 0 | 1 | 2, vIx: number): number => Math.round(cfg.cp.placeUnique[size]! * scale[vIx]!);
  const naturalOf = (id: string): GatherSpec | null => {
    const n = cfg.useContent ? content.natural.find((x) => x.id === id) : undefined;
    return n ? { mat: MI[n.gather.mat], slots: 1, max: n.gather.max, y: n.gather.y } : null;
  };

  // İçerikteki dekorlar: yalnızca odun/taş/lif isteyenler başlangıç seti (docs/16 "başlangıç 14").
  const assigned: Record<string, number> = {};
  const bump = (k: string): void => {
    assigned[k] = (assigned[k] ?? 0) + 1;
  };
  const sizeUsed = [0, 0, 0];
  const basicOnly = content.decor.filter((d) => Object.keys(d.inputs).every((m) => m === "odun" || m === "tas" || m === "lif"));
  const startIds = new Set(basicOnly.slice(0, cfg.catalog.bySource.start).map((d) => d.id));
  let extraAs = 2;
  for (const d of content.decor) {
    const mats = Object.keys(d.inputs) as Mat[];
    let gateAs = 1;
    let source: DecorSource = "start";
    if (!startIds.has(d.id)) {
      source = "as";
      gateAs = mats.includes("metal") ? 8 : mats.includes("kil") ? 5 : extraAs++;
    }
    bump(source);
    sizeUsed[d.sizeClass]!++;
    const cp = cfg.cp.useContentCpValue ? d.cpValue : sizeCp(d.sizeClass, 0);
    addDecor({ id: d.id, size: d.sizeClass, cp, cost: toPairs(d.inputs), coin: d.coin, source, gateAs, price: 0, vIx: 0, craft: -1, content: true, seat: d.category === "seat", gather: naturalOf(d.id) });
  }

  // docs/22 item tarifleri: istasyonda üretilen dekorlar.
  const craftSourceBucket: Record<string, string> = { building: "building", as: "as", quest: "request", request: "request", research: "research", discovery: "discovery", ilham: "as" };
  for (const rc of recipes) {
    const def = cfg.craftRecipes[rc.ix]!;
    const isDecor = rc.kind === "item" || (rc.kind === "special" && def.size !== null && def.size !== undefined);
    if (!isDecor) continue;
    const size = (def.size ?? 0) as 0 | 1 | 2;
    bump(craftSourceBucket[rc.unlock] ?? "as");
    sizeUsed[size]!++;
    const seat = /bench|stool|hammock|swing/.test(rc.id);
    rc.decor = addDecor({ id: rc.id.replace("recipe.", "deco.craft."), size, cp: sizeCp(size, 0), cost: rc.inputs, coin: 0, source: "craft", gateAs: rc.as, price: 0, vIx: 0, craft: rc.ix, content: false, seat, gather: null });
  }

  // Sentetik dekorlar: kalan kaynak ve boyut adetleri.
  const remain = { ...cfg.catalog.bySource } as Record<string, number>;
  for (const [k, n] of Object.entries(assigned)) remain[k] = Math.max(0, (remain[k] ?? 0) - n);
  const sizePool: (0 | 1 | 2)[] = [];
  cfg.catalog.bySize.forEach((n, s) => {
    for (let i = 0; i < Math.max(0, n - sizeUsed[s]!); i++) sizePool.push(s as 0 | 1 | 2);
  });
  for (let i = sizePool.length - 1; i > 0; i--) {
    const j = h(1, i) % (i + 1);
    [sizePool[i], sizePool[j]] = [sizePool[j]!, sizePool[i]!];
  }
  let sizeCursor = 0;
  const nextSize = (): 0 | 1 | 2 => sizePool[sizeCursor++ % Math.max(1, sizePool.length)] ?? 0;
  // _vIx: `cfg.catalog.lateUnitPow` ile geç sürüm birim ölçeği henüz bağlı değil (docs/24 "Bilinen açık"); ölçümler ölçeksizdir.
  const synthCost = (size: 0 | 1 | 2, gateAs: number, salt: number, _vIx = 0): Pairs => {
    const [lo, hi] = cfg.catalog.copyUnits[size]!;
    const units = lo + (h(2, salt) % (hi - lo + 1));
    const avail = MAT_FIRST_AS.map((a, i) => (a <= gateAs ? i : -1)).filter((i) => i >= 0);
    // Yaygın malzeme daha olası: ağırlık yaygın 3, nadir 1, işlenmiş 2.
    const weighted: number[] = [];
    for (const i of avail) for (let k = 0; k < (matGroup(i) === 0 ? 3 : matGroup(i) === 1 ? 1 : 2); k++) weighted.push(i);
    const a = weighted[h(3, salt) % weighted.length]!;
    const b = weighted[h(4, salt) % weighted.length]!;
    if (a === b || units < 3) return [[a, units]];
    const qa = Math.ceil(units * 0.6);
    const out: Pairs = [
      [a, qa],
      [b, units - qa],
    ];
    return out.sort((x, y) => x[0] - y[0]);
  };
  let salt = 100;
  const synth = (source: DecorSource, gateAs: number, vIx = 0, priceAs = -1): number => {
    const size = nextSize();
    salt++;
    const price = priceAs >= 0 ? recipePrice(cfg, priceAs, cfg.catalog.rarityBySize[size]!) : 0;
    return addDecor({ id: `deco.sim.${source}_${String(salt).padStart(4, "0")}`, size, cp: sizeCp(size, vIx), cost: synthCost(size, gateAs, salt, vIx), coin: 0, source, gateAs, price, vIx, craft: -1, content: false, seat: h(5, salt) % 6 === 0, gather: null });
  };

  // AS ödülü (docs/16 §3.2 "Ada Seviyesi ödülü"): AS atlayınca bedelsiz açılır; kalan adet AS 2..25 arasına yayılır.
  const nAs = remain["as"] ?? 0;
  for (let i = 0; i < nAs; i++) {
    const gate = 2 + Math.floor((i * 24) / Math.max(1, nAs));
    synth("as", gate);
  }
  // Bina seviyesi açılımları (docs/11 §3.8).
  const levelDecor = new Map<string, number[]>();
  const byBld = { ...cfg.catalog.byBuilding };
  for (const rc of recipes) {
    if (rc.decor < 0 || rc.unlock !== "building") continue;
    const st = buildings[rc.station]?.id;
    if (st && byBld[st]) byBld[st] = Math.max(0, byBld[st]! - 1);
  }
  for (const [bid, n] of Object.entries(byBld)) {
    const b = buildings[bIx[bid] ?? -1];
    if (!b) continue;
    for (let k = 0; k < n; k++) {
      const L = Math.min(5, 1 + Math.floor((k * 5) / n));
      const ix = synth("building", b.levels[L - 1]!.as);
      const key = `${bid}:${L}`;
      levelDecor.set(key, [...(levelDecor.get(key) ?? []), ix]);
    }
  }
  // Araştırma düğümleri ve dekorları.
  const research: RDef[] = cfg.research.map((rd, ix) => ({ ix, id: rd.id, tier: rd.tier, minAs: rd.minAs, cost: rd.cost, requires: -1, vIx: vIxOf(rd.surum), decor: [], partTypes: rd.partTypes, recipes: [] }));
  cfg.research.forEach((rd, ix) => {
    const node = research[ix]!;
    const cr = cfg.useContent ? content.research.find((x) => x.id === rd.id) : undefined;
    if (cr) {
      node.tier = cr.tier;
      node.minAs = cr.minAs;
      node.cost = cr.cost;
    }
    if (rd.requires) node.requires = cfg.research.findIndex((x) => x.id === rd.requires);
    for (let k = 0; k < rd.decor; k++) node.decor.push(synth("research", rd.minAs, node.vIx));
    for (const rid of rd.recipes) {
      const rcx = recipes.findIndex((x) => x.id === rid);
      if (rcx >= 0) node.recipes.push(rcx);
    }
  });

  // İstek/öykü, sayfa, Pazar, etkinlik dekorları.
  const requestDecor: number[] = [];
  const nReq = remain["request"] ?? 0;
  for (let i = 0; i < nReq; i++) requestDecor.push(synth("request", 5 + Math.floor((i * 15) / Math.max(1, nReq))));
  const pageRewardDecor: number[] = [];
  for (let i = 0; i < (remain["page"] ?? 0); i++) pageRewardDecor.push(synth("page", 3));
  const marketDecor: number[] = [];
  for (let i = 0; i < (remain["market"] ?? 0); i++) {
    const ix = synth("market", 15);
    decor[ix]!.price = recipePrice(cfg, 15, cfg.market.merchantPriceN);
    marketDecor.push(ix);
  }
  const eventDecor: number[] = [];
  for (let i = 0; i < (remain["event"] ?? 0); i++) eventDecor.push(synth("event", cfg.event.minAs));

  // --- Keşifler (docs/09 §3.8, docs/63 §3.3) ---
  const disc: XDef[] = [];
  const addDisc = (x: Omit<XDef, "ix">): number => {
    disc.push({ ...x, ix: disc.length });
    return disc.length - 1;
  };
  const dcp = (vIx: number): number => Math.round(cfg.cp.discovery * scale[vIx]!);
  // İşaret türü sırası enkaz/kayalık/antik dönüşümlü (docs/09 §3.8 adetleri 4/3/3).
  const markerTypes = ["wreck", "rocks", "antique", "wreck", "rocks", "antique", "wreck", "antique", "rocks", "wreck"];
  const typeOrder: Record<string, number> = { wreck: 0, rocks: 0, antique: 0 };
  let discDecorLeft = remain["discovery"] ?? 0;
  const takeDiscDecor = (n: number, gate: number): number[] => {
    const out: number[] = [];
    for (let i = 0; i < n && discDecorLeft > 0; i++, discDecorLeft--) out.push(synth("discovery", gate));
    return out;
  };
  const gazebo = recipes.findIndex((x) => x.id === "recipe.workshop.gazebo_01");
  const raincoat = recipes.findIndex((x) => x.id === "recipe.tailor.raincoat_01");
  markerTypes.forEach((t, seq) => {
    const k = typeOrder[t]!++;
    const x: Omit<XDef, "ix"> = { cat: "marker", gateAs: 1, markerSeq: seq, needsCondition: 0, vIx: 0, cp: dcp(0), mats: [], nodes: [], decor: [], partTypes: 0, recipe: -1 };
    if (t === "wreck") {
      x.mats = [[MI.tahta, 6]]; // docs/23 §3.3 enkaz 6 tahta
      x.decor = takeDiscDecor(k === 0 ? 3 : k < 3 ? 1 : 0, 6);
      if (k === 3) x.partTypes = 2;
      if (k === 0) x.recipe = gazebo; // docs/22 #18 Çardak (enkaz işareti)
    } else if (t === "rocks") {
      x.mats = [
        [MI.tas, 8],
        [MI.metal, 2],
      ]; // docs/23 §3.3 kayalık
      x.nodes = k === 0 ? [{ mat: MI.metal, count: 2, max: cfg.nodes.vein.max, y: 1 }] : [{ mat: MI.kristal, count: k === 1 ? 1 : 2, max: 2, y: 1 }];
      if (k === 2) x.decor = takeDiscDecor(1, 10);
    } else {
      x.mats = [[MI.kristal, 3]]; // docs/23 §3.3 antik taş
      if (k === 0) x.partTypes = 3;
      else x.decor = takeDiscDecor(1, 10);
    }
    addDisc(x);
  });
  const condDisc = (cat: DiscCat, gates: number[], cond: 0 | 1 | 2, crystal: number): void => {
    gates.forEach((g, i) => {
      addDisc({ cat, gateAs: g, markerSeq: -1, needsCondition: cond, vIx: 0, cp: dcp(0), mats: crystal ? [[MI.kristal, crystal]] : [], nodes: [], decor: [], partTypes: 0, recipe: cat === "dayWeather" && i === 0 ? raincoat : -1 });
    });
  };
  condDisc("night", cfg.discoveries.phaseNight, 1, cfg.discoveries.nightCrystal);
  condDisc("dayWeather", cfg.discoveries.dayWeather, 2, 0);
  condDisc("hidden", cfg.discoveries.hidden, 0, 0);
  for (const x of disc) if (x.cat === "hidden" && discDecorLeft > 0) x.decor.push(...takeDiscDecor(1, x.gateAs));
  for (let i = 0; i < cfg.discoveries.season; i++) addDisc({ cat: "season", gateAs: cfg.event.minAs, markerSeq: -1, needsCondition: 0, vIx: 0, cp: dcp(0), mats: [], nodes: [], decor: [], partTypes: 0, recipe: -1 });

  // --- Sürüm içeriği (1.1+; adetler VARSAYIM) ---
  const partTypesByVersion: number[] = [];
  const familiesByVersion: number[] = [];
  const requestTypesByVersion: number[] = [];
  cfg.versions.forEach((v, vIx) => {
    if (vIx === 0) {
      partTypesByVersion.push(0);
      familiesByVersion.push(0);
      requestTypesByVersion.push(cfg.requests.types10);
      return;
    }
    const prevCap = cfg.versions[vIx - 1]!.asCap;
    const lo = Math.max(1, prevCap - cfg.catalog.lateGateBack);
    for (let i = 0; i < v.decor; i++) {
      const gate = lo + Math.floor((i * (v.asCap - lo + 1)) / Math.max(1, v.decor));
      const buy = h(7, vIx * 1000 + i) % 1000 < cfg.catalog.lateBuyShare * 1000;
      const ix = synth(buy ? "lateBuy" : "lateFree", gate, vIx, buy ? gate : -1);
      decor[ix]!.avail = v.day + Math.floor((i * v.drip) / Math.max(1, v.decor));
    }
    for (let i = 0; i < v.discoveries; i++) {
      const gate = lo + Math.floor((i * (v.asCap - lo + 1)) / Math.max(1, v.discoveries));
      addDisc({ cat: "late", gateAs: gate, markerSeq: -1, needsCondition: (i % 3) as 0 | 1 | 2, vIx, cp: dcp(vIx), mats: [], nodes: [], decor: [], partTypes: 0, recipe: -1, avail: v.day + Math.floor((i * v.drip) / Math.max(1, v.discoveries)) });
    }
    partTypesByVersion.push(v.partTypes);
    familiesByVersion.push(Math.max(1, Math.round(v.partTypes / 5)));
    requestTypesByVersion.push(v.requestTypes);
  });

  // --- Sayfalar (docs/26 §3.4) ---
  const pages: PDef[] = [];
  const pg = cfg.pages;
  const pcp = (vIx: number): number => Math.round(cfg.cp.page * scale[vIx]!);
  const inciEach = Math.round(pg.inci / 43);
  const addPage = (kind: PageKind, need: number, arg = 0, vIx = 0): void => {
    pages.push({ ix: pages.length, kind, need, arg, vIx, cp: pcp(vIx), inci: vIx === 0 ? inciEach : 0 });
  };
  for (let k = 0; k < pg.decorPages; k++) addPage("decor", pg.decorPerPage * (k + 1));
  for (let k = 0; k < pg.charPages; k++) addPage("char", pg.charPerPage * (k + 1));
  addPage("pet", pg.pets);
  pg.bldSets.forEach((_, i) => addPage("bld", 4, i));
  addPage("mat", pg.materials);
  addPage("theme", pg.theme);
  addPage("record", pg.records[0]!, 0);
  addPage("record", pg.records[0]! + pg.records[1]!, 1);
  for (let i = 0; i < 4; i++) addPage("disc", 10, i);
  addPage("fish", pg.fish);
  addPage("seed", pg.seeds);
  addPage("recipe", pg.recipes[0]!, 0);
  addPage("recipe", pg.recipes[1]!, 1);
  addPage("card", pg.cards);
  cfg.versions.forEach((v, vIx) => {
    if (vIx === 0) return;
    const perPage = pg.lateDecorPerPage;
    const decorPages = Math.floor(v.decor / perPage);
    for (let k = 0; k < decorPages; k++) addPage("lateDecor", perPage * (k + 1), vIx, vIx);
    const per = Math.max(1, Math.ceil(v.discoveries / Math.max(1, v.extraPages)));
    for (let k = 0; k < v.extraPages; k++) addPage("lateDisc", Math.min(v.discoveries, per * (k + 1)), vIx, vIx);
  });

  // --- Görevler (docs/27) ---
  const quests: QDef[] = [];
  let qSalt = 1;
  const kOf = (): number => {
    const x = (h(9, qSalt++) % 1000) / 1000;
    const [a, b] = cfg.quests.kWeights;
    return x < a! ? 1 : x < a! + b! ? 2 : 3;
  };
  const actions = (): number => {
    const [lo, hi] = cfg.quests.actionsToComplete;
    return lo! + (h(10, qSalt++) % (hi! - lo! + 1));
  };
  // docs/27 §3.7 görev tablosu (1.0, 60 görev).
  cfg.quests.list.forEach((row, i) => {
    const [as, sikke, inci, ilham, onStart, rewardMats, wait] = row as [number, number, number?, number?, string?, string?, number?];
    const tutorial = i < cfg.quests.tutorialCount;
    quests.push({ ix: quests.length, as, sikke, k: 0, inci: inci ?? 0, ilham: ilham ?? 0, onStart: onStart ? toPairs(parseCost(onStart)) : [], rewardMats: rewardMats ? toPairs(parseCost(rewardMats)) : [], wait: wait ?? 0, vIx: 0, actions: tutorial ? 2 : actions() });
  });
  cfg.versions.forEach((v, vIx) => {
    if (vIx === 0) return;
    const lo = vIx <= 2 ? 9 : Math.max(1, cfg.versions[vIx - 1]!.asCap - cfg.catalog.lateGateBack);
    for (let i = 0; i < v.quests; i++) quests.push({ ix: quests.length, as: lo + Math.floor((i * (v.asCap - lo + 1)) / Math.max(1, v.quests)), sikke: 0, k: kOf(), inci: 0, ilham: 0, onStart: [], rewardMats: [], wait: 0, vIx, actions: actions() });
  });

  // --- Ücretli paket dekorları (docs/24 §3.14: CP 0) ---
  const paidDecor: number[] = [];
  const nPaid = cfg.paid.founderDecor + cfg.paid.monthlyDecor * 24;
  for (let i = 0; i < nPaid; i++) {
    const ix = synth("paid", 1);
    decor[ix]!.cp = 0;
    paidDecor.push(ix);
  }

  return {
    thr,
    scale,
    versions: cfg.versions,
    buildings,
    bIx,
    decor,
    recipes,
    research,
    disc,
    pages,
    quests,
    partTypesByVersion,
    familiesByVersion,
    requestTypesByVersion,
    paidDecor,
    eventDecor,
    pageRewardDecor,
    requestDecor,
    marketDecor,
    levelDecor,
    granular: granularSteps(cfg),
  };
}

/** Ara açılım yolu: `refPath` üzerinde AS'nin doğrusal enterpolasyonu (EP -> AS). */
export function refAs(path: readonly (readonly [number, number])[], ep: number): number {
  for (let i = 1; i < path.length; i++) {
    const [e1, a1] = path[i]!;
    if (ep <= e1) {
      const [e0, a0] = path[i - 1]!;
      return a0 + ((a1 - a0) * (ep - e0)) / Math.max(1, e1 - e0);
    }
  }
  return path[path.length - 1]![1];
}

/** Ara açılım dizisi: `epPerStep` aralıklarıyla artan EP eşikleri; sürüm kapısı yoldan (AS tavanı, tam sayıya yukarı yuvarlı). */
export function granularSteps(cfg: SimConfig): { ep: number; minCap: number }[] {
  const g = cfg.granular;
  const out: { ep: number; minCap: number }[] = [];
  if (!g.enabled) return out;
  const end = g.refPath[g.refPath.length - 1]![0];
  let ep = 0;
  for (;;) {
    const as = refAs(g.refPath, ep);
    const per = g.epPerStep.find(([upTo]) => as < upTo)?.[1] ?? g.epPerStep[g.epPerStep.length - 1]![1];
    ep += per;
    if (ep > end) break;
    out.push({ ep, minCap: Math.max(2, Math.ceil(refAs(g.refPath, ep))) });
  }
  return out;
}

/** Bir bina seviyesinin açtığı sentetik dekorlar. */
export function decorForLevel(cat: Catalog, bix: number, level: number): number[] {
  return cat.levelDecor.get(`${cat.buildings[bix]!.id}:${level}`) ?? [];
}

/** Depo seviyesine göre malzeme tavanı (docs/24 §3.9). */
export function storageCap(cfg: SimConfig, ix: number, depoLevel: number, spec: number): number {
  const base = capFor(cfg, ix, depoLevel);
  // Depo L4 uzmanlığı A (Kiler): odun/lif/kil +80 (docs/11 Depo L4).
  if (depoLevel >= 4 && spec === 0 && (ix === 0 || ix === 2 || ix === 3)) return base + cfg.storage.specBonus;
  return base;
}

/** docs/24 §3.1 statik CP arzı (sürüm başına) ve kanal dökümü. */
export function staticSupply(cfg: SimConfig, cat: Catalog): { byVersion: number[]; byChannel: Record<string, number>[] } {
  const nv = cfg.versions.length;
  const byVersion = new Array<number>(nv).fill(0);
  const byChannel: Record<string, number>[] = Array.from({ length: nv }, () => ({}));
  const add = (v: number, ch: string, n: number): void => {
    byVersion[v]! += n;
    byChannel[v]![ch] = (byChannel[v]![ch] ?? 0) + n;
  };
  for (const b of cat.buildings) for (const l of b.levels) add(l.since, l.L === 1 ? "cp.building.place" : "cp.building.upgrade", l.cp);
  for (const d of cat.decor) {
    if (d.source === "paid") continue;
    add(d.vIx, "cp.place.unique", d.cp);
    // docs/24 §3.1 arz tablosu varsayımı: kopyalar benzersizin %75'i.
    add(d.vIx, "cp.place.copy", Math.floor(d.cp * 0.5) + Math.floor(d.cp * 0.25));
  }
  for (const x of cat.disc) add(x.vIx, "cp.discovery", x.cp);
  for (const p of cat.pages) add(p.vIx, "cp.collection.page", p.cp);
  add(0, "cp.part.first", basePartTypes(cfg, cat) * cfg.cp.partFirst);
  cat.partTypesByVersion.forEach((n, v) => {
    if (n) add(v, "cp.part.first", Math.round(n * cfg.cp.partFirst * cat.scale[v]!));
  });
  // docs/24 §3.1: yaratım 10 tam + 20 yarım + 20 düşük (1.0).
  add(0, "cp.creation.finish", 10 * 48 + 20 * 24 + 20 * 10);
  for (let v = 0; v < nv; v++) {
    const capPrev = v === 0 ? 1 : cfg.versions[v - 1]!.asCap;
    const levels = cfg.versions[v]!.asCap - capPrev;
    const lateLevels = Math.max(0, cfg.versions[v]!.asCap - Math.max(capPrev, cfg.cp.novelty.fromAs - 1));
    const earlyLevels = levels - lateLevels;
    const rq = cfg.cp.request;
    const ph = cfg.cp.photo;
    const rf = cfg.cp.novelty.repeatFactor;
    add(v, "cp.request", earlyLevels * rq.quota * rq.cp + lateLevels * rq.quota * Math.max(1, Math.floor(rq.cp * rf)));
    add(v, "cp.photo", earlyLevels * ph.quota * ph.cp + lateLevels * ph.quota * Math.max(1, Math.floor(ph.cp * rf)));
  }
  const museumVer = cat.buildings[cat.bIx["muze"] ?? -1]?.vIx ?? 1;
  add(museumVer, "cp.museum", Math.round((cfg.cp.museum.slots[5] ?? 0) * cfg.cp.museum.cp * cat.scale[museumVer]!));
  return { byVersion, byChannel };
}

/** 1.0'da erişilebilen parça türü sayısı (docs/24 §3.1 "60 parça türü" ile kıyaslanır). */
export function basePartTypes(cfg: SimConfig, cat: Catalog): number {
  const cap10 = cfg.versions[0]!.parcelCap;
  return (
    cfg.creation.basicParts +
    cat.research.filter((r) => r.vIx === 0).reduce((s, r) => s + r.partTypes, 0) +
    cat.recipes.filter((r) => r.isPart).length +
    cfg.milestones.filter((m) => m.total <= cap10).reduce((s, m) => s + m.partTypes, 0) +
    cat.disc.filter((x) => x.vIx === 0).reduce((s, x) => s + x.partTypes, 0)
  );
}
