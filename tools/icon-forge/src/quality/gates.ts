// Runs all quality gates and produces a report.
import type { Vision } from "../grammar/color.ts";
import type { Recipe } from "../recipe.ts";
import { renderSvg } from "../render/svg.ts";
import { colorBlind, contrast, statePairs, type ColorBlind, type Contrast, type StatePair } from "./colorq.ts";
import { coOccur, isMirrorPair, matrix, Q2_MAX_IOU, Q3_MAX, Q3_MAX_COOCCUR, type PairScore } from "./distinct.ts";
import { legibility, type Legibility } from "./legibility.ts";
import { animation, grammar, lexicon, noText, type RuleResult } from "./rules.ts";

export interface IconReport {
  id: string;
  label: string;
  legibility: Legibility;
  grammar: RuleResult;
  anim: string[];
  text: string[];
  colorBlind: ColorBlind;
  contrast: Contrast;
  nearest: PairScore | null;
  errors: string[];
}

export interface PairReport extends PairScore {
  limit: number;
  coOccurs: boolean;
  mirrorPair: boolean;
  vision: Vision;
  pass: boolean;
}

export interface GateReport {
  generatedFor: number;
  icons: IconReport[];
  lexicon: string[];
  topPairs: PairReport[];
  pairFailures: PairReport[];
  statePairs: StatePair[];
  stateShape: PairReport[];
  pass: boolean;
  failures: string[];
}

const VISIONS_Q3: readonly Vision[] = ["normal", "protan", "deutan", "tritan", "gray"];

export function runGates(icons: readonly Recipe[]): GateReport {
  const byId = new Map(icons.map((r) => [r.id, r]));
  const failures: string[] = [];

  // Q3: a matrix per vision mode; the worst (highest) similarity per pair
  const worst = new Map<string, PairReport>();
  for (const v of VISIONS_Q3) {
    for (const p of matrix(icons, v).pairs) {
      const ra = byId.get(p.a) as Recipe;
      const rb = byId.get(p.b) as Recipe;
      const co = coOccur(ra, rb);
      // Mirror pair (undo / redo): the direction is the meaning itself; exempt from the threshold, the score is reported.
      const mirrorPair = isMirrorPair(ra, rb);
      const limit = co ? Q3_MAX_COOCCUR : Q3_MAX;
      const key = `${p.a}|${p.b}`;
      const prev = worst.get(key);
      if (!prev || p.sim > prev.sim) worst.set(key, { ...p, limit, coOccurs: co, mirrorPair, vision: v, pass: mirrorPair || (p.sim <= limit && p.iou <= Q2_MAX_IOU) });
    }
  }
  const pairs = [...worst.values()].sort((a, b) => b.sim - a.sim);
  const pairFailures = pairs.filter((p) => !p.pass);
  for (const p of pairFailures) failures.push(`Q2/Q3 ${p.a} ~ ${p.b}: benzerlik ${p.sim.toFixed(3)} (sınır ${p.limit}), IoU ${p.iou.toFixed(3)} [${p.vision}]`);

  // Status pictograms: colorless (gray) shape separation
  const states = icons.filter((r) => r.state);
  const stateIds = new Set(states.map((r) => r.id));
  const stateShape = pairs.filter((p) => stateIds.has(p.a) && stateIds.has(p.b));

  const lex = lexicon(icons);
  for (const e of lex) failures.push(`Q7 ${e}`);

  const reports: IconReport[] = icons.map((r) => {
    const leg = legibility(r);
    const gram = grammar(r);
    const an = animation(r);
    const txt = noText(renderSvg(r, { anim: true }));
    const cb = colorBlind(r);
    const ct = contrast(r);
    const mine = pairs.filter((p) => p.a === r.id || p.b === r.id);
    const nearest = mine[0] ?? null;
    const errors: string[] = [
      ...leg.fails.map((f) => `Q1 ${f}`),
      ...gram.errors.map((f) => `Q6 ${f}`),
      ...an.map((f) => `Q8 ${f}`),
      ...txt.map((f) => `Q9 ${f}`),
    ];
    if (!cb.pass) {
      for (const pr of cb.pairs) if (pr.min < 15) errors.push(`Q4 ${pr.a}/${pr.b} boşluksuz değiyor, renk körü simülasyonunda fark ${pr.min.toFixed(1)} < 15`);
    }
    if (!ct.pass) {
      for (const [bg, v] of Object.entries(ct.bg)) if (!v.pass) errors.push(`Q5 ${bg}: karşıtlık ${v.contrast.toFixed(2)}, medyan fark ${v.medianDeltaE.toFixed(1)}`);
    }
    for (const e of errors) failures.push(`${r.id}: ${e}`);
    return { id: r.id, label: r.label, legibility: leg, grammar: gram, anim: an, text: txt, colorBlind: cb, contrast: ct, nearest, errors };
  });

  return {
    generatedFor: icons.length,
    icons: reports,
    lexicon: lex,
    topPairs: pairs.slice(0, 12),
    pairFailures,
    statePairs: statePairs(),
    stateShape: stateShape.slice(0, 10),
    pass: failures.length === 0,
    failures,
  };
}
