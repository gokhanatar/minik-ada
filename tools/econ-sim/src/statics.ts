import { AS_THRESHOLDS } from "@minik/core";
import { MATS, type SimConfig } from "./config";
import { matGroup, staticSupply, toPairs, type Catalog, type Pairs } from "./catalog";
import type { SimContent } from "./content";
import { asThresholds, convergenceSum, parcelPrice, round10 } from "./formulas";

/**
 * Static checks (docs/24 §3.12 output 9, A12; docs/11 D5/D7/D8; docs/09 table test;
 * docs/65 R02; consistency with the content pack). No run needed.
 */

export interface Finding {
  rule: string;
  ok: boolean;
  detail: string;
}

/** Golden values from the docs/24 §3.3 table. */
const GOLDEN_AS: Record<number, number> = { 2: 174, 5: 906, 10: 3155, 15: 6545, 20: 10986, 21: 13157, 25: 26079, 28: 42219, 32: 77753, 36: 139194, 40: 243675 };
/** docs/09 §3.4 Coins column (n = 0..31; n = 2..14 `formula.overrides`, the wood/stone cost was shifted to Coins). */
const GOLDEN_PARCEL = [200, 270, 690, 1100, 1650, 2450, 3450, 4600, 5950, 7500, 9250, 11000, 13000, 15000, 16500, 18000, 24500, 33000, 44500, 51000, 58500, 67500, 77500, 89000, 105000, 120000, 135000, 155000, 180000, 205000, 235000, 275000];
/** docs/11 §3.3 AS at which a material is first reachable (D7). */
const D7_FIRST: Record<string, number> = { odun: 1, tas: 1, lif: 1, kil: 1, tahta: 3, kumas: 5, tugla: 5, metal: 7, kristal: 13, cam: 14 };

export interface StaticReport {
  findings: Finding[];
  supply: { version: string; newCp: number; targetNew: number; cumulative: number; threshold: number; coverage: number; topChannel: string; topShare: number }[];
  thresholds: number[];
}

function depoLevelAt(cfg: SimConfig, cat: Catalog, as: number): number {
  const depo = cat.buildings[cat.bIx["depo"]!]!;
  let lv = 0;
  for (const l of depo.levels) if (l.L <= 5 && l.as <= as) lv = l.L;
  return lv;
}

function capAt(cfg: SimConfig, cat: Catalog, m: number, as: number): number {
  const lv = depoLevelAt(cfg, cat, as);
  const g = matGroup(m);
  const arr = g === 0 ? cfg.storage.common : g === 1 ? cfg.storage.rare : cfg.storage.refined;
  return arr[lv]!;
}

function libLevelAt(cat: Catalog, as: number): number {
  const lib = cat.buildings[cat.bIx["kutuphane"]!]!;
  let lv = 0;
  for (const l of lib.levels) if (l.as <= as) lv = l.L;
  return lv;
}

export function staticAudit(cfg: SimConfig, cat: Catalog, content: SimContent): StaticReport {
  const f: Finding[] = [];
  const add = (rule: string, ok: boolean, detail: string): void => {
    f.push({ rule, ok, detail });
  };

  // AS thresholds: against core and against the docs/24 §3.3 table.
  const thr = asThresholds(cfg);
  const coreDiff = thr.filter((v, i) => v !== AS_THRESHOLDS[i]).length;
  add("AS eşikleri = @minik/core", coreDiff === 0, coreDiff === 0 ? "40 eşik core `AS_THRESHOLDS` ile aynı" : `${coreDiff} eşik core'dan farklı (yapılandırma değiştirilmiş)`);
  const golden = Object.entries(GOLDEN_AS).filter(([n, v]) => thr[Number(n)] !== v);
  add("AS eşikleri = docs/24 §3.3", golden.length === 0, golden.length === 0 ? "altın değerler tutuyor" : `farklı: ${golden.map(([n, v]) => `AS ${n} ${thr[Number(n)]} != ${v}`).join(", ")}`);

  // docs/09 table test.
  const pdiff: string[] = [];
  GOLDEN_PARCEL.forEach((v, n) => {
    const p = parcelPrice(cfg, n);
    if (p !== v) pdiff.push(`n=${n}: ${p} != ${v}`);
  });
  add("Parsel fiyatı = docs/09 §3.4", pdiff.length === 0, pdiff.length === 0 ? "32 satır formül + yuvarlama ile birebir" : pdiff.slice(0, 6).join("; "));

  // docs/11 D5.
  const d5: string[] = [];
  for (const b of cfg.buildings) {
    b.levels.forEach((l, i) => {
      const L = i + 1;
      if (l.sikke === 0) return;
      const exp = round10(b.base * Math.pow(cfg.building.growth, L - 1));
      if (exp !== l.sikke) d5.push(`${b.id} L${L}: ${l.sikke} != ${exp}`);
    });
  }
  add("D5 Sikke(L) = yuvarla10(base*1.6^(L-1))", d5.length === 0, d5.length === 0 ? "24 bina x 5 seviye tutarlı" : d5.slice(0, 8).join("; "));

  // The 60% rule (docs/24 §3.9 rule 4) and D7.
  const v60: string[] = [];
  const vd7: string[] = [];
  const check = (label: string, as: number, cost: Pairs): void => {
    for (const [m, q] of cost) {
      const capv = capAt(cfg, cat, m, as);
      if (q > capv * cfg.storage.maxCostShare + 1e-9) v60.push(`${label} ${MATS[m]} ${q} > %60 x ${capv} (AS ${as})`);
      const first = D7_FIRST[MATS[m]!] ?? 1;
      if (first > as) vd7.push(`${label} ${MATS[m]} (ilk erişim AS ${first} > ${as})`);
    }
  };
  for (const b of cat.buildings) for (const l of b.levels) if (l.L <= 5) check(`${b.id} L${l.L}`, l.as, l.mats);
  for (const row of cfg.parcels) check(`parsel ${row.total}`, row.as, toPairs(row.mats));
  for (const m of cfg.milestones) check(`KT${m.kt}`, m.as, toPairs(m.deliver));
  for (const r of cat.recipes) check(r.id, r.as, r.inputs);
  add("%60 kuralı (docs/24 §3.9-4)", v60.length === 0, v60.length === 0 ? "bütün maliyet satırları depo tavanının %60'ı içinde" : `${v60.length} ihlal: ${v60.slice(0, 8).join("; ")}`);
  add("D7 malzeme kaynağı (docs/11 §3.3)", vd7.length === 0, vd7.length === 0 ? "her maliyet malzemesinin kapı AS'sinde kaynağı var" : `${vd7.length} ihlal: ${vd7.slice(0, 8).join("; ")}`);

  // Convergence condition (docs/24 §3.8).
  const conv = convergenceSum(cfg);
  add("Yakınsama şartı max_r sum 1/T < 1", conv < 1, `en büyük toplam ${conv.toFixed(3)}; yalnızca toplama tavanı ${(1 / (1 - Math.min(conv, 0.999))).toFixed(2)} x stok`);

  // Inspiration cap rule (docs/24 §3.6, docs/65 R02).
  const ri: string[] = [];
  for (const r of cat.research) {
    const capv = cfg.ilham.capByLibrary[r.tier] ?? 300;
    if (r.cost > capv) ri.push(`${r.id} ${r.cost} > ${capv}`);
  }
  for (const r of cat.recipes) if (r.ilham > 0) {
    const capv = cfg.ilham.capByLibrary[libLevelAt(cat, r.as)] ?? 100;
    if (r.ilham > capv) ri.push(`${r.id} ${r.ilham} > ${capv}`);
  }
  add("İlham tavanı kuralı", ri.length === 0, ri.length === 0 ? "her düğüm/özel tarif bedeli açıldığı seviyedeki tavanın altında" : ri.join("; "));

  // Pearls supply >= catalog (docs/24 §3.7).
  const inci = cfg.inci;
  const supplyInci = inci.achievements + inci.pages + inci.story + inci.event;
  add("İnci arzı >= katalog (docs/24 §3.7)", supplyInci >= inci.catalog, `arz ${supplyInci}, katalog ${inci.catalog}`);

  // Quest distribution and tutorial total (docs/27 §3.7).
  const q10 = cat.quests.filter((q) => q.vIx === 0);
  const bandBad = cfg.quests.byBand.filter(([lo, hi, n]) => q10.filter((q) => q.as >= lo && q.as <= hi).length !== n);
  add("Görev dağılımı 20/22/17/1 (docs/27)", bandBad.length === 0 && q10.length === 60, `${q10.length} görev; ${bandBad.length === 0 ? "bantlar tutuyor" : `farklı bant: ${bandBad.map(([lo, hi]) => `${lo}-${hi}`).join(", ")}`}`);
  const tut = q10.slice(0, cfg.quests.tutorialCount).reduce((s, q) => s + q.sikke, 0);
  add("Öğretici Sikke toplamı 800 (+200 başlangıç)", tut === 800 && cfg.sikke.start === 200, `${tut} + ${cfg.sikke.start}`);

  // Consistency with the content pack.
  const cpBad = content.decor.filter((d) => d.cpValue !== cfg.cp.placeUnique[d.sizeClass]);
  add("İçerik `cpValue` = docs/24 boyut CP'si", cpBad.length === 0, cpBad.length === 0 ? "tutarlı" : `${cpBad.length}/${content.decor.length} dekor farklı (ör. ${cpBad.slice(0, 3).map((d) => `${d.id} ${d.cpValue} != ${cfg.cp.placeUnique[d.sizeClass]}`).join(", ")}); simülatör docs/24 değerini kullandı`);
  const sizeBad = content.decor.filter((d) => {
    const exp = d.footprintCells <= 1 ? 0 : d.footprintCells <= 4 ? 1 : 2;
    return exp !== d.sizeClass;
  });
  add("İçerik `sizeClass` = ayak izi kuralı (docs/24 §3.1)", sizeBad.length === 0, sizeBad.length === 0 ? "tutarlı" : `${sizeBad.length} dekor: 1 hücre = küçük kuralına uymuyor (ör. ${sizeBad.slice(0, 3).map((d) => d.id).join(", ")})`);
  const coinBad = content.decor.filter((d) => d.coin > 0);
  add("Kopya yalnızca malzeme harcar (plan §3.8)", coinBad.length === 0, coinBad.length === 0 ? "tutarlı" : `${coinBad.length} içerik tarifi kopya başına Sikke (\`coin\`) istiyor; simülatör içerikteki değeri uyguladı`);
  const matBad = content.materials.filter((m) => {
    const g = matGroup(MATS.indexOf(m.mat));
    const arr = g === 0 ? cfg.storage.common : g === 1 ? cfg.storage.rare : cfg.storage.refined;
    return m.caps.some((c, i) => c !== arr[i]) || m.sellCoin !== cfg.baseValue[m.mat];
  });
  add("İçerik malzeme tavanı/değeri = docs/23-24", matBad.length === 0, matBad.length === 0 ? `${content.materials.length} malzeme tutarlı` : matBad.map((m) => m.id).join(", "));

  // CP supply (docs/24 §3.1 release table, coverage ratio, channel share).
  const sup = staticSupply(cfg, cat);
  let cum = 0;
  const supply = cfg.versions.map((v, i) => {
    cum += sup.byVersion[i]!;
    const prevTarget = i === 0 ? 0 : cfg.supplyTarget[cfg.versions[i - 1]!.id];
    const targetNew = cfg.supplyTarget[v.id] - prevTarget;
    // The docs/24 §3.1 "building" channel is build + upgrade.
    const merged: Record<string, number> = {};
    for (const [k, val] of Object.entries(sup.byChannel[i]!)) {
      const key = k.startsWith("cp.building") ? "cp.building.*" : k;
      merged[key] = (merged[key] ?? 0) + val;
    }
    const chans = Object.entries(merged).sort((a, b) => b[1] - a[1]);
    const top = chans[0] ?? ["-", 0];
    return { version: v.id, newCp: sup.byVersion[i]!, targetNew, cumulative: cum, threshold: thr[v.asCap]!, coverage: cum / thr[v.asCap]!, topChannel: top[0], topShare: sup.byVersion[i]! > 0 ? top[1] / sup.byVersion[i]! : 0 };
  });
  for (const s of supply) add(`Kapsama oranı ${s.version} >= ${cfg.coverageMin}`, s.coverage >= cfg.coverageMin, `kümülatif arz ${Math.round(s.cumulative)} / eşik ${s.threshold} = ${s.coverage.toFixed(2)}`);
  const s10 = supply[0]!;
  add("Tek kanal payı <= %55 (1.0 arzı)", s10.topShare <= cfg.channelShareMax, `${s10.topChannel} %${(s10.topShare * 100).toFixed(0)}`);
  return { findings: f, supply, thresholds: thr };
}
