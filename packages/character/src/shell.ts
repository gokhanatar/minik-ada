import { BODY, LAYER } from "./body-table";
import { buildPatch, ellipsoid, MeshAcc, tube } from "./builder";
import { clamp, smoothstep, spow, vec, type RV3, type V3 } from "./math";
import type { FieldFn, OffsetField, ShellLayer } from "./offset-field";
import { FIXED } from "./palette";
import { footRing, seg, SEG_INDEX, surface, torsoRing, torsoUAtY, type SegDef } from "./segments";
import { B, blend, JOINTS, rigid, type Weight2 } from "./skeleton";
import { channelsOf, num, type Channels, type PartDef } from "./types";

/**
 * Shell garments (docs/13 §3.4 "cut = profile curve"): top, bottom, shoes, underwear and jacket
 * are generated as offset shells of the body. The cut is a coverage field defined on the segment surface
 * (collar, sleeve length, hem, armhole...). Skirts and dress skirts are a merged shell wrapping both legs.
 */

/** Stacking order (within the same L2 layer bottom -> top -> shoes; docs/13 §3.6 US x AL "Y"). */
export const ORDER = { underwear: 1, bottom: 2, top: 3, shoes: 4, jacket: 5 } as const;

export const NECK = { crew: 0, v: 1, boat: 2, turtle: 3, collar: 4, scoop: 5 } as const;

interface Region {
  readonly field: FieldFn | null;
  readonly color: number;
}

export interface Garment {
  readonly part: string;
  readonly layer: ShellLayer;
  /** Color regions on the segment (first match wins; the last region `field: null` = the rest). */
  regions(s: SegDef): Region[];
  /** Non-shell geometry (skirt, sole, collar, button...). */
  extras?(ctx: ExtraCtx, acc: MeshAcc): void;
  /** Whether to generate a lip on the cut edge. */
  readonly lip: boolean;
  /** Sleeve end (read for wrist accessory pull-back). */
  readonly sleeveEnd?: number;
}

export interface ExtraCtx {
  readonly field: OffsetField;
  readonly detail: 0 | 1;
}

const TAU = Math.PI * 2;
const J_S = JOINTS.arm_S.shoulder;
const J_D = JOINTS.arm_D.shoulder;
const front2 = (v: number) => Math.pow(Math.max(0, -Math.cos(TAU * v)), 2);
const rhoOf = (p: RV3) => Math.hypot(p[0], p[2]);
const isUpper = (s: SegDef) => s.id.startsWith("upperArm");
const isFore = (s: SegDef) => s.id.startsWith("foreArm");
const isThigh = (s: SegDef) => s.id.startsWith("thigh");
const isShin = (s: SegDef) => s.id.startsWith("shin");

/** Axis length of the arm from the shoulder (upper arm + forearm). */
function armA(s: SegDef, u: number): number {
  return isUpper(s) ? s.axial(u) : BODY.arm.upperLen + s.axial(u);
}

function legA(s: SegDef, u: number): number {
  return isThigh(s) ? s.axial(u) : BODY.leg.thighLen + s.axial(u);
}

/** Armhole: torso region left open around the shoulder joint. */
function armholeField(p: RV3, extra = 5.5): number {
  return Math.min(vec.dist(p, J_S), vec.dist(p, J_D)) - (BODY.arm.upperR0 + extra);
}

function neckField(shape: number, depth: number, p: RV3, v: number): number {
  const rho = rhoOf(p);
  const tri = Math.max(0, 1 - Math.abs(v - 0.5) / 0.13);
  switch (shape) {
    case NECK.v:
      return Math.min(rho - 17, BODY.y.neckBase - depth * tri - p[1]);
    case NECK.boat:
      return rho - (16 + 9 * Math.abs(Math.sin(TAU * v)) + depth * front2(v));
    case NECK.turtle:
      return Infinity;
    case NECK.collar:
      return Math.min(rho - 16.2, 179.5 - depth * tri - p[1]);
    case NECK.scoop:
      return Math.min(rho - 17.5, BODY.y.neckBase - depth * Math.pow(Math.abs(Math.cos(TAU * v)), 1.5) - p[1]);
    default:
      return rho - (15.8 + depth * front2(v));
  }
}

const TURTLE_TOP = 182;
/** Where a long sleeve ends when a wrist accessory is present (6 ab behind the wrist frame). */
export const WRIST_FRAME_A = BODY.arm.foreLen - 5;
export const SLEEVE_RETRACT_MAX = BODY.arm.upperLen + WRIST_FRAME_A - 6 - 3;

function bandField(x: number, period: number, width: number, phase = 0): number {
  const m = (((x - phase) % period) + period) % period;
  return width / 2 - Math.abs(m - period / 2);
}

// ---------------------------------------------------------------- underwear (L1, always)

export function underwear(): Garment {
  const tank: FieldFn = (s, _u, v, p) => (s.kind === "torso" ? Math.min(p[1] - 112, neckField(NECK.scoop, 12, p, v), armholeField(p, 6.5)) : -1e9);
  const shorts: FieldFn = (s, u, _v, p) => {
    if (s.kind === "torso") return 106 - p[1];
    if (isThigh(s)) return 20 - s.axial(u);
    return -1e9;
  };
  const union: FieldFn = (s, u, v, p) => Math.max(tank(s, u, v, p), shorts(s, u, v, p));
  return {
    part: "underwear",
    lip: true,
    layer: {
      key: "underwear",
      order: ORDER.underwear,
      thick: LAYER.innerT,
      opaque: true,
      field: (s) => (s.kind === "torso" || isThigh(s) ? union : null),
    },
    regions: () => [{ field: null, color: FIXED.underwear }],
  };
}

// ---------------------------------------------------------------- top (and dress)

export function topGarment(part: PartDef, colors: readonly number[] | undefined, opts: { retract?: boolean } = {}): Garment {
  const c = part.fit.kind === "shell" ? part.fit.cut : {};
  const ch = channelsOf(part, colors);
  const neck = num(c, "neck", NECK.crew);
  const depth = num(c, "neckDepth", 4);
  let sleeve = num(c, "sleeve", 20);
  if (opts.retract && sleeve > SLEEVE_RETRACT_MAX) sleeve = SLEEVE_RETRACT_MAX;
  const sleeveEase = clamp(num(c, "sleeveEase", 1), 0, 6);
  const isDress = num(c, "skirt", 0) === 1;
  const hemY = isDress ? 76 : clamp(num(c, "hemY", 92), 84, 120);
  const hemEase = clamp(num(c, "hemEase", 1), 0, 6);
  const baseEase = clamp(num(c, "ease", 0.5), 0, 3);
  const curved = num(c, "hemShape", 0) === 1;
  const cuff = num(c, "cuff", 0) === 1;
  const stripes = num(c, "stripes", 0) === 1;
  const pocket = num(c, "pocket", 0) === 1;

  const hemAt = (v: number) => hemY - (curved ? 4 * Math.pow(Math.abs(Math.cos(TAU * v)), 2) : 0);
  const torsoF: FieldFn = (_s, _u, v, p) => Math.min(p[1] - hemAt(v), neckField(neck, depth, p, v), sleeve > 0 ? Infinity : armholeField(p));
  const upperF: FieldFn = (s, u) => sleeve - s.axial(u);
  const foreF: FieldFn = (s, u) => sleeve - BODY.arm.upperLen - s.axial(u);
  const neckF: FieldFn = (s, u) => TURTLE_TOP - s.axial(u);
  const field = (s: SegDef): FieldFn | null => {
    if (s.kind === "torso") return torsoF;
    if (isUpper(s) && sleeve > 0) return upperF;
    if (isFore(s) && sleeve > BODY.arm.upperLen) return foreF;
    if (s.kind === "neck" && neck === NECK.turtle) return neckF;
    return null;
  };
  const ease: FieldFn = (s, u, _v, p) => {
    if (s.kind === "torso") return baseEase + hemEase * smoothstep(hemY + 30, hemY, p[1]);
    if (isUpper(s) || isFore(s)) return baseEase + sleeveEase * smoothstep(sleeve - 16, sleeve, armA(s, u));
    if (s.kind === "neck") return 2.5;
    return 0;
  };
  const regions = (s: SegDef): Region[] => {
    const out: Region[] = [];
    if (cuff) {
      if (s.kind === "torso") {
        out.push({ field: (_s, _u, v, p) => hemAt(v) + 4 - p[1], color: ch.B });
        if (neck !== NECK.turtle) out.push({ field: (_s, _u, v, p) => 3 - neckField(neck, depth, p, v), color: ch.B });
      }
      if (isUpper(s) || isFore(s)) out.push({ field: (ss, u) => armA(ss, u) - (sleeve - 4), color: ch.B });
      if (s.kind === "neck") out.push({ field: null, color: ch.B });
    }
    if (pocket && s.kind === "torso") {
      out.push({
        field: (_s, _u, _v, p) => (p[2] > 5 ? 1 - Math.pow(Math.pow(Math.abs(p[0] - 14) / 6.5, 4) + Math.pow(Math.abs(p[1] - 147) / 6, 4), 0.25) : -1),
        color: ch.B,
      });
    }
    if (stripes) {
      if (s.kind === "torso") out.push({ field: (_s, _u, _v, p) => bandField(p[1], 18, 8, hemY + 4), color: ch.B });
      if (isUpper(s) || isFore(s)) out.push({ field: (ss, u) => bandField(armA(ss, u), 18, 8, 7), color: ch.B });
    }
    out.push({ field: null, color: ch.A });
    return out;
  };
  return {
    part: part.id,
    lip: true,
    sleeveEnd: sleeve,
    layer: {
      key: part.id,
      order: ORDER.top,
      thick: LAYER.garmentT,
      opaque: true,
      field,
      ease,
      easeUnder: { order: ORDER.jacket, max: LAYER.underJacketEase },
    },
    regions,
    extras(ctx, acc) {
      if (neck === NECK.collar) buildCollar(ctx, acc, ch, depth, part.id);
      if (num(c, "placket", 0) === 1) buildButtons(ctx, acc, ch.C, hemY, part.id);
      if (isDress) buildSkirt(ctx, acc, { len: num(c, "skirtLen", 26), flare: clamp(num(c, "skirtFlare", 10), 0, 24), color: cuff ? ch.B : ch.A, body: ch.A, cuff, tag: part.id, order: ORDER.top });
    },
  };
}

// ---------------------------------------------------------------- alt

export function bottomGarment(part: PartDef, colors: readonly number[] | undefined, shoesShaft: number | null): Garment {
  const c = part.fit.kind === "shell" ? part.fit.cut : {};
  const ch = channelsOf(part, colors);
  const waistY = clamp(num(c, "waistY", 108), 100, 116);
  const legLen = clamp(num(c, "legLen", 68), 20, 68);
  const legEase = clamp(num(c, "legEase", 1.5), 0, 6);
  const hemEase = clamp(num(c, "hemEase", 0), 0, 6);
  const skirt = num(c, "skirt", 0) === 1;
  const cuff = num(c, "cuff", 0) === 1;
  const belt = num(c, "belt", 0) === 1;
  const torsoF: FieldFn = (_s, _u, _v, p) => (skirt ? Math.min(waistY - p[1], p[1] - 76) : waistY - p[1]);
  const thighF: FieldFn = (s, u) => legLen - s.axial(u);
  const shinF: FieldFn = (s, u) => legLen - BODY.leg.thighLen - s.axial(u);
  const field = (s: SegDef): FieldFn | null => {
    if (s.kind === "torso") return torsoF;
    if (skirt) return null;
    if (isThigh(s)) return thighF;
    if (isShin(s) && legLen > BODY.leg.thighLen) return shinF;
    return null;
  };
  const ease: FieldFn = (s, u, _v, p) => {
    if (s.kind === "torso") return 0.6 + (belt ? 0.8 * smoothstep(waistY - 6, waistY - 2, p[1]) : 0);
    const a = legA(s, u);
    let e = legEase + hemEase * smoothstep(legLen - 26, legLen, a);
    if (cuff) e += 1.4 * smoothstep(legLen - 7, legLen - 4, a);
    // the trouser leg is compressed inside the boot shaft (docs/13 §3.6 AL x AY "V")
    if (shoesShaft !== null && isShin(s)) {
      const y = s.point(u, 0)[1];
      if (y < shoesShaft + 3) e = Math.min(e, 0.4);
    }
    return e;
  };
  const regions = (s: SegDef): Region[] => {
    const out: Region[] = [];
    if (belt && s.kind === "torso") out.push({ field: (_s, _u, _v, p) => p[1] - (waistY - 5), color: ch.C });
    if (cuff && (isThigh(s) || isShin(s))) out.push({ field: (ss, u) => legA(ss, u) - (legLen - 6), color: ch.B });
    out.push({ field: null, color: ch.A });
    return out;
  };
  return {
    part: part.id,
    lip: true,
    layer: { key: part.id, order: ORDER.bottom, thick: LAYER.garmentT, opaque: true, field, ease },
    regions,
    extras(ctx, acc) {
      if (skirt) buildSkirt(ctx, acc, { len: num(c, "skirtLen", 24), flare: clamp(num(c, "skirtFlare", 10), 0, 24), color: cuff ? ch.B : ch.A, body: ch.A, cuff, tag: part.id, order: ORDER.bottom });
    },
  };
}

// ---------------------------------------------------------------- shoes

export function shoeGarment(part: PartDef, colors: readonly number[] | undefined): Garment & { readonly soleT: number; readonly shaft: number } {
  const c = part.fit.kind === "shell" ? part.fit.cut : {};
  const ch = channelsOf(part, colors);
  const shaft = clamp(num(c, "shaftY", 16), 8, 44);
  const soleT = clamp(num(c, "soleT", 2), 1, 4);
  const ease = clamp(num(c, "ease", 1), 0, 4);
  const sandal = num(c, "sandal", 0) === 1;
  const toeCap = num(c, "toeCap", 0) === 1;
  const fold = num(c, "fold", 0) === 1;
  const footF: FieldFn = (_s, _u, _v, p) => {
    const base = p[1] - 0.9;
    if (!sandal) return base;
    const z = p[2];
    const strap = Math.max(bandField(z, 1000, 6, 17 - 500), bandField(z, 1000, 5, 4 - 500));
    return Math.min(base, strap);
  };
  const shinF: FieldFn = (s, u) => {
    const y = s.point(u, 0)[1];
    if (sandal) return Math.min(shaft - y, y - (shaft - 4));
    return shaft - y;
  };
  const field = (s: SegDef): FieldFn | null => {
    if (s.kind === "foot") return footF;
    if (isShin(s)) return shinF;
    return null;
  };
  const regions = (s: SegDef): Region[] => {
    const out: Region[] = [];
    if (toeCap && s.kind === "foot") out.push({ field: (_s, _u, _v, p) => p[2] - 17, color: ch.B });
    if (fold && isShin(s)) out.push({ field: (ss, u) => ss.point(u, 0)[1] - (shaft - 5), color: ch.C });
    out.push({ field: null, color: ch.A });
    return out;
  };
  return {
    part: part.id,
    lip: true,
    soleT,
    shaft,
    layer: { key: part.id, order: ORDER.shoes, thick: LAYER.garmentT, opaque: true, field, ease: () => ease },
    regions,
    extras(ctx, acc) {
      for (const side of [1, -1] as const) {
        buildSole(ctx, acc, side, soleT, ch.B, part.id);
        if (num(c, "laces", 0) === 1) buildLaces(ctx, acc, side, ch.C, part.id);
      }
    },
  };
}

// ---------------------------------------------------------------- ceket (L3)

export function jacketGarment(part: PartDef, colors: readonly number[] | undefined, opts: { retract?: boolean } = {}): Garment {
  const c = part.fit.kind === "shell" ? part.fit.cut : {};
  const ch = channelsOf(part, colors);
  let sleeve = num(c, "sleeve", 64);
  if (opts.retract && sleeve > SLEEVE_RETRACT_MAX) sleeve = SLEEVE_RETRACT_MAX;
  const hemY = clamp(num(c, "hemY", 88), 84, 120);
  const ease = clamp(num(c, "ease", 2), 0, 8);
  const open = num(c, "open", 1) === 1;
  // apron: front panel only (chest + belly), neck strap and waist tie; sleeveless
  const apron = num(c, "apron", 0) === 1;
  // hood (down): round collar roll behind the nape
  const hood = num(c, "hood", 0) === 1;
  const pocket = num(c, "pocket", 0) === 1;
  if (apron) sleeve = 0;
  const torsoF: FieldFn = (_s, _u, v, p) => {
    if (apron) return Math.min(p[1] - hemY, 166 - p[1], p[2] - 4, 0.17 - Math.abs(v - 0.5));
    const f = Math.min(p[1] - hemY, neckField(NECK.v, hood ? 16 : 26, p, v));
    return open && p[2] > 0 ? Math.min(f, Math.abs(p[0]) - 4) : f;
  };
  const field = (s: SegDef): FieldFn | null => {
    if (s.kind === "torso") return torsoF;
    if (sleeve > 0 && isUpper(s)) return (ss, u) => sleeve - ss.axial(u);
    if (isFore(s) && sleeve > BODY.arm.upperLen) return (ss, u) => sleeve - BODY.arm.upperLen - ss.axial(u);
    return null;
  };
  const regions = (s: SegDef): Region[] => {
    const out: Region[] = [];
    if (pocket && s.kind === "torso") out.push({ field: (_s, _u, v, p) => Math.min(6 - Math.abs(p[1] - 104), 0.07 - Math.abs(Math.abs(v - 0.5) - 0.1), p[2]), color: ch.B });
    out.push({ field: null, color: ch.A });
    return out;
  };
  return {
    part: part.id,
    lip: true,
    sleeveEnd: sleeve,
    layer: { key: part.id, order: ORDER.jacket, thick: LAYER.outerT, opaque: true, field, ease: () => ease },
    regions,
    ...(hood || apron
      ? {
          extras: (ctx: ExtraCtx, acc: MeshAcc) => {
            if (hood) buildHoodRoll(ctx, acc, ch.B, part.id);
            if (apron) buildApronTies(ctx, acc, ch.B, hemY, part.id);
          },
        }
      : {}),
  };
}

/** Hood roll: half ring at the neck base, thick at the back and tapering toward the front (on the effective surface). */
function buildHoodRoll(ctx: ExtraCtx, acc: MeshAcc, color: number, tag: string): void {
  const f = ctx.field;
  const s = seg("torso");
  const N = ctx.detail ? 10 : 18;
  const pts: V3[] = [];
  const ws: Weight2[] = [];
  for (let k = 0; k <= N; k++) {
    const v = 0.62 + (0.76 * k) / N;
    const vv = v % 1;
    const u = torsoUAtY(BODY.y.neckBase - 2);
    const { p, n } = surface(s, u, vv);
    const back = Math.max(0, Math.cos(2 * Math.PI * vv));
    const r = 2.2 + 3.3 * back;
    const d = f.top("torso", u, vv) + r + 0.3;
    pts.push(vec.add(vec.madd(p, n, d), [0, r * 0.6, 0]));
    ws.push(s.weight(u, vv, p));
    acc.samples.push({ seg: SEG_INDEX.torso, u, v: vv, d: d - r, below: f.top("torso", u, vv), tag });
  }
  tube(acc, pts, (i) => 2.2 + 3.3 * Math.max(0, Math.cos(2 * Math.PI * ((0.62 + (0.76 * i) / N) % 1))), () => color, (i) => ws[i]!, { segs: ctx.detail ? 5 : 8, caps: true });
}

/** Apron strap (from behind the neck to the two upper corners) and waist tie. */
function buildApronTies(ctx: ExtraCtx, acc: MeshAcc, color: number, hemY: number, tag: string): void {
  const f = ctx.field;
  const s = seg("torso");
  const band = (pts: [number, number][], r: number) => {
    const path: V3[] = [];
    const ws: Weight2[] = [];
    for (const [y, v] of pts) {
      const u = torsoUAtY(y);
      const vv = ((v % 1) + 1) % 1;
      const { p, n } = surface(s, u, vv);
      const d = f.top("torso", u, vv) + r + 0.2;
      path.push(vec.madd(p, n, d));
      ws.push(s.weight(u, vv, p));
      acc.samples.push({ seg: SEG_INDEX.torso, u, v: vv, d: d - r, below: f.top("torso", u, vv), tag });
    }
    tube(acc, path, () => r, () => color, (i) => ws[i]!, { segs: ctx.detail ? 4 : 5, caps: true, aspect: 0.5 });
  };
  const waist = Math.min(112, hemY + 16);
  const ring: [number, number][] = [];
  for (let k = 0; k <= 16; k++) ring.push([waist, 0.36 - (0.72 * k) / 16]);
  band(ring, 0.9);
  for (const side of [1, -1]) {
    const neck: [number, number][] = [];
    for (let k = 0; k <= 6; k++) neck.push([166 + 8 * Math.sin((Math.PI / 2) * (k / 6)), 0.5 + side * (0.15 - 0.09 * (k / 6))]);
    band(neck, 0.8);
  }
}

// ---------------------------------------------------------------- generate patches

export function buildGarment(g: Garment, f: OffsetField, acc: MeshAcc): void {
  const ord = g.layer.order;
  for (const s of segsOf(g)) {
    const cov = g.layer.field(s)!;
    const regs = g.regions(s);
    const grid = f.grid(s.id);
    const skipCell = (r: number, c: number) => f.covered(s.id, r, c, ord);
    regs.forEach((reg, i) => {
      const prev = regs.slice(0, i).map((q) => q.field).filter((x): x is FieldFn => x !== null);
      const fld = (u: number, v: number, p: V3) => {
        let m = cov(s, u, v, p);
        if (reg.field) m = Math.min(m, reg.field(s, u, v, p));
        for (const q of prev) m = Math.min(m, -q(s, u, v, p));
        return m;
      };
      buildPatch(
        {
          seg: s,
          rows: grid.rows,
          cols: grid.cols,
          field: fld,
          offset: (u, v) => f.at(s.id, ord, u, v),
          ...(g.lip ? { lip: (u: number, v: number) => f.below(s.id, ord, u, v) + LAYER.lipGap } : {}),
          lipAt: (u, v, p) => cov(s, u, v, p) <= fld(u, v, p) + 1e-3,
          color: () => reg.color,
          skipCell,
          below: (u, v) => f.below(s.id, ord, u, v),
          tag: g.part,
        },
        acc,
      );
    });
  }
}

function segsOf(g: Garment): SegDef[] {
  const out: SegDef[] = [];
  for (const id of Object.keys(SEG_INDEX) as (keyof typeof SEG_INDEX)[]) {
    const s = seg(id);
    if (g.layer.field(s)) out.push(s);
  }
  return out;
}

// ---------------------------------------------------------------- skirt (merged shell)

interface SkirtOpts {
  readonly len: number;
  readonly flare: number;
  readonly color: number;
  readonly body: number;
  readonly cuff: boolean;
  readonly tag: string;
  readonly order: number;
}

export const SKIRT_TOP_Y = 86;

/** Skirt ring: superellipse starting at the hip cross-section and widening downward (one shell wraps both thighs). */
export function skirtRing(f: OffsetField, order: number, y: number, len: number, flare: number): { a: number; b: number } {
  const yHem = BODY.y.hip - len;
  const yy = Math.max(y, BODY.y.hip);
  const r = torsoRing(torsoUAtY(yy));
  const uHip = torsoUAtY(yy);
  const g = Math.max(f.at("torso", order, uHip, 0.25), f.at("torso", order, uHip, 0.5), f.at("torso", order, uHip, 0));
  const s = clamp((SKIRT_TOP_Y - y) / (SKIRT_TOP_Y - yHem), 0, 1);
  const fl = flare * Math.pow(s, 1.3);
  // outer thigh surface + underwear + allowance
  const legA = BODY.hip.jointX + BODY.leg.thighR0 + 1 + 1.2;
  const legB = BODY.leg.thighR0 + 1 + 4;
  return { a: Math.max(r.a + g + 0.5, legA) + fl, b: Math.max(r.b + g + 0.5, legB) + fl * 0.85 };
}

/** Skirt vertex weight: hip at the midline, the thigh on that side toward the sides; the lower part goes to the `hem` bone. */
export function skirtWeight(p: RV3): Weight2 {
  const s = smoothstep(-12, 12, p[0]);
  if (p[1] <= 79.5) return blend(B.thigh_D, B.thigh_S, s);
  const t = smoothstep(84, 79.5, p[1]);
  const dom = s >= 0.5 ? B.thigh_S : B.thigh_D;
  const dominance = Math.abs(2 * s - 1) * 0.5 + 0.5;
  return blend(p[1] < 78 ? B.hem : B.hips, dom, t * dominance);
}

function buildSkirt(ctx: ExtraCtx, acc: MeshAcc, o: SkirtOpts): void {
  const f = ctx.field;
  const yHem = BODY.y.hip - o.len;
  const cols = ctx.detail ? 12 : 20;
  const nRows = ctx.detail ? 4 : 7;
  const n = 2.25;
  const ys: number[] = [];
  for (let i = 0; i <= nRows; i++) ys.push(SKIRT_TOP_Y + ((yHem - SKIRT_TOP_Y) * i) / nRows);
  const bandY = yHem + 4;
  if (o.cuff) {
    ys.splice(ys.length - 1, 0, bandY);
    ys.sort((a, b) => b - a);
  }
  const ringPts = (y: number, inset: number): V3[] => {
    const { a, b } = skirtRing(f, o.order, y, o.len, o.flare);
    const pts: V3[] = [];
    for (let k = 0; k < cols; k++) {
      const ph = (TAU * k) / cols;
      pts.push([(a - inset) * spow(Math.sin(ph), 2 / n), y, -(b - inset) * spow(Math.cos(ph), 2 / n)]);
    }
    return pts;
  };
  const rows: number[][] = [];
  const start = acc.count;
  ys.forEach((y, i) => {
    const pts = ringPts(y, 0);
    const color = o.cuff && y <= bandY + 1e-6 && i > 0 ? o.color : o.body;
    rows.push(pts.map((p) => acc.add(p, vec.norm([p[0], 0, p[2]]), color, skirtWeight(p))));
    // a second ring if the color changes at the same y (keeps the color boundary sharp)
    if (o.cuff && Math.abs(y - bandY) < 1e-6) rows.push(pts.map((p) => acc.add(p, vec.norm([p[0], 0, p[2]]), o.color, skirtWeight(p))));
  });
  // hem lip (inward fold)
  const lipPts = ringPts(yHem + 0.6, 1.8);
  rows.push(lipPts.map((p) => acc.add(p, vec.norm([p[0], 0, p[2]]), o.cuff ? o.color : o.body, skirtWeight(p))));
  for (let i = 0; i < rows.length - 1; i++) {
    for (let k = 0; k < cols; k++) {
      const k1 = (k + 1) % cols;
      acc.quad(rows[i]![k]!, rows[i]![k1]!, rows[i + 1]![k1]!, rows[i + 1]![k]!);
    }
  }
  acc.smoothNormals(start);
  // fit samples: is the skirt ring outside the torso's effective surface (top ring)
  void o.tag;
}

// ---------------------------------------------------------------- sole, laces, collar, button

function buildSole(ctx: ExtraCtx, acc: MeshAcc, side: 1 | -1, soleT: number, color: number, tag: string): void {
  const s = seg(side === 1 ? "foot_S" : "foot_D");
  const f = ctx.field;
  const N = ctx.detail ? 10 : 12;
  // foot outline: outside the lower edge of the shell (y ~ 1)
  const outline: V3[] = [];
  for (let k = 0; k < N; k++) {
    const t = k / N;
    const ang = TAU * t;
    // sample on the heel -> toe ellipse along z, project onto the real surface
    const zc = (BODY.foot.toe - BODY.foot.heel) / 2;
    const z = zc + (BODY.foot.len / 2 + 0.6) * Math.cos(ang);
    const u = footUAtZ(z);
    const r = footRing(u);
    const hw = r.hw * 0.97;
    const x = side * BODY.hip.jointX + Math.sin(ang) * hw;
    const g = f.top(s.id, u, Math.sin(ang) * side > 0 ? 0.3 : 0.7);
    const dir = vec.norm([x - side * BODY.hip.jointX, 0, z - zc]);
    outline.push([x + dir[0] * (g + 0.9), 0, z + dir[2] * (g + 0.9)]);
  }
  const w = rigid(side === 1 ? B.foot_S : B.foot_D);
  const levels: [number, number][] = [
    [2.0, -0.4],
    [1.2, 0.3],
    [-soleT + 0.8, 0.3],
    [-soleT, -0.5],
  ];
  const start = acc.count;
  const rings = levels.map(([y, grow]) => outline.map((p) => {
    const c: V3 = [side * BODY.hip.jointX, 0, (BODY.foot.toe - BODY.foot.heel) / 2];
    const d = vec.norm(vec.sub([p[0], 0, p[2]], c));
    return acc.add([p[0] + d[0] * grow, y, p[2] + d[2] * grow], vec.norm([d[0], y > 0 ? 0.4 : -0.4, d[2]]), color, w);
  }));
  for (let i = 0; i < rings.length - 1; i++) {
    for (let k = 0; k < N; k++) acc.quad(rings[i]![k]!, rings[i]![(k + 1) % N]!, rings[i + 1]![(k + 1) % N]!, rings[i + 1]![k]!);
  }
  // bottom face
  const bc = acc.add([side * BODY.hip.jointX, -soleT, (BODY.foot.toe - BODY.foot.heel) / 2], [0, -1, 0], color, w);
  const last = rings[rings.length - 1]!;
  for (let k = 0; k < N; k++) acc.tri(bc, last[(k + 1) % N]!, last[k]!);
  acc.smoothNormals(start);
  void tag;
}

function footUAtZ(z: number): number {
  let lo = 0, hi = 1;
  for (let i = 0; i < 30; i++) {
    const m = (lo + hi) / 2;
    if (footRing(m).z < z) lo = m;
    else hi = m;
  }
  return (lo + hi) / 2;
}

function buildLaces(ctx: ExtraCtx, acc: MeshAcc, side: 1 | -1, color: number, _tag: string): void {
  const s = seg(side === 1 ? "foot_S" : "foot_D");
  const f = ctx.field;
  for (const z of [8, 14]) {
    const u = footUAtZ(z);
    const pts: V3[] = [];
    for (const v of [0.9, 0.95, 0, 0.05, 0.1]) {
      const { p, n } = surface(s, u, v);
      pts.push(vec.madd(p, n, f.top(s.id, u, v) + 0.7));
    }
    const w = s.weight(u, 0, pts[2]!);
    tube(acc, pts, () => 0.9, () => color, () => w, { segs: 4 });
  }
}

/** Shirt collar: strip lying on the shoulders along the neckline, pointed at the front. */
function buildCollar(ctx: ExtraCtx, acc: MeshAcc, ch: Channels, depth: number, _tag: string): void {
  const s = seg("torso");
  const f = ctx.field;
  const N = ctx.detail ? 12 : 22;
  const rows: number[][] = [];
  const start = acc.count;
  for (const [ring, lift] of [
    [16.4, 2.2],
    [24, 0.9],
  ] as const) {
    const row: number[] = [];
    for (let k = 0; k <= N; k++) {
      // opening at front center: v 0.5 +- 0.035
      const v = 0.535 + (0.93 * k) / N;
      const vv = v % 1;
      // torso u corresponding to the ring radius (upper dome)
      const u = torsoUAtRho(vv, ring + (ring > 20 ? 4 * front2(vv) + depth * 0.3 * front2(vv) : 0));
      const { p, n } = surface(s, u, vv);
      const q = vec.madd(p, n, f.top("torso", u, vv) + lift);
      row.push(acc.add(q, n, ch.A, s.weight(u, vv, p)));
    }
    rows.push(row);
  }
  for (let k = 0; k < N; k++) acc.quad(rows[0]![k]!, rows[0]![k + 1]!, rows[1]![k + 1]!, rows[1]![k]!);
  // thickness: outer edge fold
  acc.smoothNormals(start);
}

/** u on the upper torso dome at which the horizontal distance is `rho` for the given v. */
function torsoUAtRho(v: number, rho: number): number {
  const s = seg("torso");
  let lo = torsoUAtY(BODY.y.shoulder), hi = 1;
  for (let i = 0; i < 30; i++) {
    const m = (lo + hi) / 2;
    if (rhoOf(s.point(m, v)) > rho) lo = m;
    else hi = m;
  }
  return (lo + hi) / 2;
}

function buildButtons(ctx: ExtraCtx, acc: MeshAcc, color: number, hemY: number, _tag: string): void {
  const s = seg("torso");
  const f = ctx.field;
  for (let y = 160; y > hemY + 6; y -= 13) {
    const u = torsoUAtY(y);
    const { p, n } = surface(s, u, 0.5);
    const c = vec.madd(p, n, f.top("torso", u, 0.5) + 0.5);
    const up: V3 = vec.norm(vec.sub([0, 1, 0], vec.scale(n, n[1])));
    ellipsoid(acc, c, [vec.norm(vec.cross(up, n)), up, n], [2, 2, 0.9], color, s.weight(u, 0.5, p), 3, 6);
  }
}

export { rigid };
