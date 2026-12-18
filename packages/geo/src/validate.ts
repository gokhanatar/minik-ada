import { v3, type Vec3 } from "./math";
import { bounds, triCount, type Mesh } from "./mesh";
import { cellRegion, uvToCell } from "./palette";
import { BEVEL_MIN, LOD1_RATIO_MAX, U_PER_M } from "./quality";
import { buildRecipe, PROPORTIONS, runRecipe, TRI_BUDGET, type BuildResult, type Derived, type Recipe } from "./recipe";

export type IssueLevel = "error" | "warn";

export interface StyleIssue {
  /** docs/35 §3.7 rule code (S01..) or mesh soundness (G05). */
  readonly rule: string;
  readonly level: IssueLevel;
  readonly message: string;
  readonly found?: string;
  readonly expected?: string;
}

const MAX_TONES = 3;
const EMIT_AREA_MAX = 0.12;
const MIN_OBJECT_M = 0.25;
const NORMAL_LEN_TOL = 1e-3;
const DEGENERATE_AREA = 1e-8;

function issue(rule: string, level: IssueLevel, message: string, found?: string, expected?: string): StyleIssue {
  const o: { rule: string; level: IssueLevel; message: string; found?: string; expected?: string } = { rule, level, message };
  if (found !== undefined) o.found = found;
  if (expected !== undefined) o.expected = expected;
  return o;
}

/** Mesh soundness (V-G05 / S15 / S16): NaN, index bounds, degenerate triangles, normal length, winding. */
export function checkMesh(m: Mesh, label = "LOD0"): StyleIssue[] {
  const out: StyleIssue[] = [];
  const P = m.positions, N = m.normals, T = m.uvs, I = m.indices;
  const nv = P.length / 3;
  if (N.length !== P.length || T.length !== nv * 2) out.push(issue("G05", "error", `${label}: tampon boyları tutarsız`));
  if (I.length % 3 !== 0) out.push(issue("G05", "error", `${label}: indeks sayısı 3'ün katı değil`));
  let bad = 0;
  for (const arr of [P, N, T]) for (let i = 0; i < arr.length; i++) if (!Number.isFinite(arr[i]!)) bad++;
  if (bad) out.push(issue("S15", "error", `${label}: sonlu olmayan değer`, String(bad), "0"));
  let oob = 0;
  for (let i = 0; i < I.length; i++) if (I[i]! >= nv) oob++;
  if (oob) {
    out.push(issue("G05", "error", `${label}: indeks sınır dışı`, String(oob), "0"));
    return out;
  }
  let badLen = 0;
  for (let i = 0; i < nv; i++) {
    const l = Math.hypot(N[i * 3]!, N[i * 3 + 1]!, N[i * 3 + 2]!);
    if (Math.abs(l - 1) > NORMAL_LEN_TOL) badLen++;
  }
  if (badLen) out.push(issue("S16", "error", `${label}: birim olmayan normal`, String(badLen), "0"));
  let degen = 0, flipped = 0;
  for (let t = 0; t < I.length; t += 3) {
    const a = I[t]! * 3, b = I[t + 1]! * 3, c = I[t + 2]! * 3;
    const pa: Vec3 = [P[a]!, P[a + 1]!, P[a + 2]!];
    const fn = v3.cross(v3.sub([P[b]!, P[b + 1]!, P[b + 2]!], pa), v3.sub([P[c]!, P[c + 1]!, P[c + 2]!], pa));
    if (v3.len(fn) / 2 < DEGENERATE_AREA) {
      degen++;
      continue;
    }
    const ns: Vec3 = [N[a]! + N[b]! + N[c]!, N[a + 1]! + N[b + 1]! + N[c + 1]!, N[a + 2]! + N[b + 2]! + N[c + 2]!];
    if (v3.dot(fn, ns) <= 0) flipped++;
  }
  if (degen) out.push(issue("S15", "error", `${label}: dejenere üçgen`, String(degen), "0"));
  if (flipped) out.push(issue("S16", "error", `${label}: sarımı normale ters üçgen`, String(flipped), "0"));
  return out;
}

function paletteIssues(recipe: Recipe, m: Mesh): StyleIssue[] {
  const out: StyleIssue[] = [];
  const T = m.uvs, P = m.positions, I = m.indices;
  const nv = T.length / 2;
  const cells: ({ cx: number; cy: number } | null)[] = [];
  let offPalette = 0, wrongBand = 0;
  const tones = new Set<number>();
  for (let i = 0; i < nv; i++) {
    const c = uvToCell(T[i * 2]!, T[i * 2 + 1]!);
    cells.push(c);
    if (!c) {
      offPalette++;
      continue;
    }
    const reg = cellRegion(c.cx, c.cy);
    if (reg !== "A" && reg !== "B" && reg !== "D" && reg !== "H") {
      offPalette++;
      continue;
    }
    if (reg !== "H") tones.add(c.cx);
    if (recipe.interactive && (reg === "A" || reg === "D")) wrongBand++;
    if (!recipe.interactive && reg === "B") wrongBand++;
  }
  if (offPalette) out.push(issue("S01", "error", "palet dışı ya da hücre merkezinde olmayan UV", String(offPalette), "0"));
  if (wrongBand) {
    out.push(
      issue("S18", "error", recipe.interactive ? "etkileşimli nesne B bandı dışında renk kullanıyor" : "etkileşimsiz nesne B bandı kullanıyor", String(wrongBand), "0"),
    );
  }
  // docs/35 S03: a building may use up to 4 hue families
  const maxTones = recipe.sizeClass === "building" ? MAX_TONES + 1 : MAX_TONES;
  if (tones.size > maxTones) out.push(issue("S03", "error", "ton ailesi sayısı fazla", String(tones.size), `<= ${maxTones}`));
  // lit area ratio
  let total = 0, emit = 0;
  for (let t = 0; t < I.length; t += 3) {
    const a = I[t]!, b = I[t + 1]!, c = I[t + 2]!;
    const pa: Vec3 = [P[a * 3]!, P[a * 3 + 1]!, P[a * 3 + 2]!];
    const area = v3.len(v3.cross(v3.sub([P[b * 3]!, P[b * 3 + 1]!, P[b * 3 + 2]!], pa), v3.sub([P[c * 3]!, P[c * 3 + 1]!, P[c * 3 + 2]!], pa))) / 2;
    total += area;
    const ca = cells[a];
    if (ca && cellRegion(ca.cx, ca.cy) === "H") emit += area;
  }
  if (total > 0 && emit / total > EMIT_AREA_MAX) {
    out.push(issue("S19", "warn", "ışıklı yüzey oranı yüksek", `${((100 * emit) / total).toFixed(1)}%`, `<= ${EMIT_AREA_MAX * 100}%`));
  }
  return out;
}

function proportionIssues(recipe: Recipe, m: Mesh): StyleIssue[] {
  const out: StyleIssue[] = [];
  const b = bounds(m);
  const height = b.max[1] - b.min[1];
  const maxDim = Math.max(b.max[0] - b.min[0], height, b.max[2] - b.min[2]);
  if (maxDim < MIN_OBJECT_M) out.push(issue("S08", "error", "nesne en küçük tutulabilir boyutun altında", maxDim.toFixed(3), `>= ${MIN_OBJECT_M}`));
  for (const key of recipe.proportions) {
    const rule = PROPORTIONS[key];
    let value: number | undefined;
    if (rule.measure === "height") value = height;
    else {
      const kind = rule.measure === "sit" ? "interaction" : "surface";
      const mk = m.marks.find((k) => k.kind === kind && (rule.measure !== "sit" || k.data?.["kind"] === "sit"));
      value = mk?.pos[1];
    }
    if (value === undefined) {
      out.push(issue("S08", "error", `oran "${key}" için ölçü işareti yok`, "yok", rule.measure));
      continue;
    }
    if (value < rule.min - 1e-6 || value > rule.max + 1e-6) {
      out.push(issue("S08", "error", `oran "${key}" aralık dışı`, value.toFixed(3), `${rule.min}..${rule.max}`));
    }
  }
  return out;
}

function spatialIssues(meta: Derived): StyleIssue[] {
  const out: StyleIssue[] = [];
  const n = meta.collision.length;
  if (n < 1 || n > 4) out.push(issue("P03", "error", "çarpışma kutusu sayısı", String(n), "1..4"));
  for (const c of meta.collision) {
    for (let a = 0; a < 3; a++) {
      if (!(c.max[a]! > c.min[a]!)) out.push(issue("P03", "error", "çarpışma kutusu hacimsiz"));
      if (c.min[a]! < meta.visualBounds.min[a]! || c.max[a]! > meta.visualBounds.max[a]!) {
        out.push(issue("P03", "error", "çarpışma kutusu görsel sınır dışında"));
      }
      if (!Number.isInteger(c.min[a]!) || !Number.isInteger(c.max[a]!)) out.push(issue("P01", "error", "çarpışma tamsayı değil"));
    }
  }
  if (!meta.footprint.parityOk) out.push(issue("S13", "warn", "ayak izi pivot paritesine oturmadı"));
  if (meta.collisionCoarse) out.push(issue("P03", "warn", "kaba çarpışma (4 kutuda boşluk oranı tutmadı)"));
  return out;
}

export interface ValidateInput {
  readonly lods: readonly [BuildResult, BuildResult, BuildResult];
  readonly meta: Derived;
  /** Recipe source text (S02 raw HEX scan); skipped if not given. */
  readonly source?: string;
}

/** Style validator (docs/35 §3.7, docs/48 §3.7 G rules). An empty error list = pass. */
export function validateBuilt(recipe: Recipe, input: ValidateInput): StyleIssue[] {
  const [l0, l1, l2] = input.lods;
  const out: StyleIssue[] = [];
  out.push(...checkMesh(l0.mesh, "LOD0"), ...checkMesh(l1.mesh, "LOD1"), ...checkMesh(l2.mesh, "LOD2"));
  const budget = TRI_BUDGET[recipe.sizeClass];
  const t0 = triCount(l0.mesh), t1 = triCount(l1.mesh), t2 = triCount(l2.mesh);
  if (t0 > budget) out.push(issue("S09", "error", `üçgen bütçesi (${recipe.sizeClass})`, String(t0), `<= ${budget}`));
  if (t0 === 0) out.push(issue("S09", "error", "boş mesh"));
  if (!(t1 < t0)) out.push(issue("S10", "error", "LOD1 üçgeni LOD0'dan az değil", String(t1), `< ${t0}`));
  else if (t1 / t0 > LOD1_RATIO_MAX) out.push(issue("S10", "error", "LOD1 / LOD0 oranı", (t1 / t0).toFixed(2), `<= ${LOD1_RATIO_MAX}`));
  if (t2 > t1) out.push(issue("S10", "error", "LOD2 üçgeni LOD1'den fazla", String(t2), `<= ${t1}`));
  if (l0.mesh.bevelMin < BEVEL_MIN - 1e-9) out.push(issue("S05", "error", "pah yarıçapı alt sınırın altında", l0.mesh.bevelMin.toFixed(3), `>= ${BEVEL_MIN}`));
  for (const l of input.lods) out.push(...paletteIssues(recipe, l.mesh).map((i) => (l.detail === 0 ? i : { ...i, message: `LOD${l.detail}: ${i.message}` })));
  out.push(...proportionIssues(recipe, l0.mesh));
  const b = bounds(l0.mesh);
  const cx = ((b.min[0] + b.max[0]) / 2) * U_PER_M, cz = ((b.min[2] + b.max[2]) / 2) * U_PER_M;
  if (Math.abs(b.min[1]) > 1e-5 || Math.abs(cx) > 0.5 || Math.abs(cz) > 0.5) {
    out.push(issue("S12", "error", "pivot taban merkezinde değil", `y=${b.min[1].toFixed(4)} x=${cx.toFixed(2)}U z=${cz.toFixed(2)}U`, "0"));
  }
  if (input.source !== undefined && /#[0-9a-fA-F]{6}\b/.test(input.source)) out.push(issue("S02", "error", "reçetede ham HEX renk"));
  out.push(...spatialIssues(input.meta));
  return out;
}

export interface Validation {
  readonly ok: boolean;
  readonly issues: readonly StyleIssue[];
  readonly lods: readonly [BuildResult, BuildResult, BuildResult];
  readonly meta: Derived;
}

/** Generates the recipe at three detail levels and validates it. */
export function validateRecipe(recipe: Recipe, opts: { params?: Readonly<Record<string, number>>; source?: string } = {}): Validation {
  const out0 = buildRecipe(recipe, opts.params ?? {}, 0);
  const lods = [out0, runRecipe(recipe, opts.params ?? {}, 1), runRecipe(recipe, opts.params ?? {}, 2)] as const;
  const input: ValidateInput = opts.source !== undefined ? { lods, meta: out0.meta, source: opts.source } : { lods, meta: out0.meta };
  const issues = validateBuilt(recipe, input);
  return { ok: !issues.some((i) => i.level === "error"), issues, lods, meta: out0.meta };
}
