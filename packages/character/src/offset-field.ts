import { LAYER } from "./body-table";
import { lerp, smoothstep, vec, type RV3, type V3 } from "./math";
import { SEGMENTS, segGrid, type SegDef, type SegId } from "./segments";

/**
 * Ofset alanı (docs/13 §3.3): her bölütün ızgara düğümlerinde, yığma sırasıyla her katmanın dış
 * yüzeyinin tenden normal yönündeki uzaklığı. Yığma kuralı:
 *
 *   G_k(n) = kaplıyorsa  genişlet(G_{k-1})(n) + kalınlık + bolluk(n),  değilse G_{k-1}(n)
 *
 * "genişlet" 3x3 en büyük değerdir: alt giysinin kenarı yakınında üst katman önceden kalkar,
 * böylece üstteki kabuk alttakinin kenarını hiçbir yerde kesemez. "Kaplıyor" bilgisi hücre
 * düzeyindedir (kesim çokgeni üreten her hücrenin dört düğümü), dolayısıyla bir giysinin her
 * köşesinin çift doğrusal ofseti en az alt katmanın ofseti + kalınlıktır (M1 >= 0 yapı gereği).
 */

export type FieldFn = (s: SegDef, u: number, v: number, p: RV3) => number;

export interface ShellLayer {
  /** Parça kimliği ya da "underwear". */
  readonly key: string;
  /** Yığma sırası (küçük = içte). Aynı sıradaki katmanlar tek katman sayılır. */
  readonly order: number;
  readonly thick: number;
  /** Bölüt başına kapsama alanı (ab, >= 0 içeride). */
  readonly field: (s: SegDef) => FieldFn | null;
  readonly ease?: FieldFn;
  /** Üstteki (daha büyük sıralı) bir katmanın kapladığı düğümde bolluk tavanı. */
  readonly easeUnder?: { readonly order: number; readonly max: number };
  /** Opak mı (alt katman hücrelerini maskeleyebilir). */
  readonly opaque: boolean;
}

interface SegField {
  readonly s: SegDef;
  readonly rows: number[];
  readonly cols: number;
  /** Düğüm konumları ve normalleri (dinlenme). */
  readonly pos: V3[];
  /** Sıra -> düğüm değerleri. */
  readonly G: Map<number, Float64Array>;
  /** Sıra -> düğüm kapsama (hücre tabanlı). */
  readonly cov: Map<number, Uint8Array>;
  /** Sıra -> düğüm alanı değeri (birleşim). */
  readonly f: Map<number, Float64Array>;
}

export class OffsetField {
  readonly orders: number[];
  private readonly segs = new Map<SegId, SegField>();
  readonly layers: readonly ShellLayer[];

  constructor(layers: readonly ShellLayer[], detail: 0 | 1 = 0) {
    this.layers = layers;
    this.orders = [...new Set(layers.map((l) => l.order))].sort((a, b) => a - b);
    for (const s of SEGMENTS) this.segs.set(s.id, this.buildSeg(s, detail));
  }

  grid(id: SegId): { rows: number[]; cols: number } {
    const sf = this.segs.get(id)!;
    return { rows: sf.rows, cols: sf.cols };
  }

  private buildSeg(s: SegDef, detail: 0 | 1): SegField {
    const { rows, cols } = segGrid(s, detail);
    const R = rows.length;
    const N = R * cols;
    const pos: V3[] = [];
    for (let r = 0; r < R; r++) for (let c = 0; c < cols; c++) pos.push(s.point(rows[r]!, c / cols));
    const G = new Map<number, Float64Array>();
    const cov = new Map<number, Uint8Array>();
    const fmap = new Map<number, Float64Array>();
    // 1) her sıra için alan ve hücre tabanlı kapsama
    for (const ord of this.orders) {
      const fl = this.layers.filter((l) => l.order === ord);
      const fns = fl.map((l) => l.field(s)).filter((x): x is FieldFn => x !== null);
      const fv = new Float64Array(N).fill(-1e9);
      if (fns.length) {
        for (let r = 0; r < R; r++) {
          for (let c = 0; c < cols; c++) {
            const i = r * cols + c;
            let m = -1e9;
            for (const fn of fns) m = Math.max(m, fn(s, rows[r]!, c / cols, pos[i]!));
            fv[i] = m;
          }
        }
      }
      fmap.set(ord, fv);
      const cv = new Uint8Array(N);
      if (fns.length) {
        for (let r = 0; r < R - 1; r++) {
          for (let c = 0; c < cols; c++) {
            const c1 = (c + 1) % cols;
            const ids = [r * cols + c, r * cols + c1, (r + 1) * cols + c1, (r + 1) * cols + c];
            if (ids.some((i) => fv[i]! >= 0)) for (const i of ids) cv[i] = 1;
          }
        }
        uniformPoles(s, cv, R, cols, (a, b) => Math.max(a, b));
      }
      cov.set(ord, cv);
    }
    // 2) yığma
    let prev = new Float64Array(N);
    for (const ord of this.orders) {
      const fl = this.layers.filter((l) => l.order === ord);
      const cv = cov.get(ord)!;
      const dil = dilate(prev, R, cols, s);
      const cur = new Float64Array(prev);
      for (let i = 0; i < N; i++) {
        if (!cv[i]) continue;
        const r = Math.floor(i / cols), c = i % cols;
        const u = rows[r]!, v = c / cols;
        let t = 0;
        for (const l of fl) {
          if (!l.field(s)) continue;
          let e = l.ease ? Math.max(0, l.ease(s, u, v, pos[i]!)) : 0;
          if (l.easeUnder) {
            for (const o2 of this.orders) {
              if (o2 >= l.easeUnder.order && cov.get(o2)![i]) {
                e = Math.min(e, l.easeUnder.max);
                break;
              }
            }
          }
          e = bendAndInnerLimit(s, u, pos[i]!, dil[i]!, l.thick, e);
          t = Math.max(t, l.thick + e);
        }
        cur[i] = dil[i]! + t;
      }
      uniformPoles(s, cur, R, cols, (a, b) => Math.max(a, b));
      G.set(ord, cur);
      prev = cur;
    }
    return { s, rows, cols, pos, G, cov, f: fmap };
  }

  /** Verilen sıraya kadar (dahil) yığılmış ofset; sıra yoksa altındaki en yakın. */
  at(id: SegId, order: number, u: number, v: number): number {
    const sf = this.segs.get(id)!;
    let arr: Float64Array | null = null;
    for (const o of this.orders) if (o <= order) arr = sf.G.get(o)!;
    if (!arr) return 0;
    return bilinear(arr, sf.rows, sf.cols, u, v);
  }

  /** Verilen sıranın altındaki (kesin küçük) en dış ofset. */
  below(id: SegId, order: number, u: number, v: number): number {
    return this.at(id, order - 1e-6, u, v);
  }

  /** En dış giysi yüzeyi (etkin yüzey ofseti). */
  top(id: SegId, u: number, v: number): number {
    return this.at(id, Infinity, u, v);
  }

  /**
   * Hücre (r, c), `above` sırasından büyük opak katmanlarca tamamen kapanıyor mu: hücrenin
   * 9 örneğinin her biri bir katmanın alanında en az `margin` içeride.
   */
  covered(id: SegId, r: number, c: number, above: number, margin: number = LAYER.maskOverlap): boolean {
    const sf = this.segs.get(id)!;
    const ls = this.layers.filter((l) => l.order > above && l.opaque);
    if (!ls.length) return false;
    const fns = ls.map((l) => l.field(sf.s)).filter((x): x is FieldFn => x !== null);
    if (!fns.length) return false;
    const u0 = sf.rows[r]!, u1 = sf.rows[r + 1]!;
    const v0 = c / sf.cols, v1 = (c + 1) / sf.cols;
    for (const fu of [0, 0.5, 1]) {
      for (const fv of [0, 0.5, 1]) {
        const u = u0 + (u1 - u0) * fu, v = (v0 + (v1 - v0) * fv) % 1;
        const p = sf.s.point(u, v);
        let ok = false;
        for (const fn of fns) {
          if (fn(sf.s, u, v, p) >= margin) {
            ok = true;
            break;
          }
        }
        if (!ok) return false;
      }
    }
    return true;
  }

  /** Bir sıranın birleşik kapsama alanı (ham). */
  fieldAt(id: SegId, order: number, u: number, v: number, p: V3): number {
    const sf = this.segs.get(id)!;
    let m = -1e9;
    for (const l of this.layers) {
      if (l.order !== order) continue;
      const fn = l.field(sf.s);
      if (fn) m = Math.max(m, fn(sf.s, u, v, p));
    }
    return m;
  }
}

function uniformPoles(s: SegDef, a: Uint8Array | Float64Array, R: number, cols: number, op: (x: number, y: number) => number): void {
  for (const [enabled, r] of [
    [s.poleStart, 0],
    [s.poleEnd, R - 1],
  ] as const) {
    if (!enabled) continue;
    let m = a[r * cols]!;
    for (let c = 1; c < cols; c++) m = op(m, a[r * cols + c]!);
    for (let c = 0; c < cols; c++) a[r * cols + c] = m;
  }
}

function dilate(src: Float64Array, R: number, cols: number, s: SegDef): Float64Array {
  const out = new Float64Array(src.length);
  for (let r = 0; r < R; r++) {
    for (let c = 0; c < cols; c++) {
      let m = -Infinity;
      for (let dr = -1; dr <= 1; dr++) {
        const rr = r + dr;
        if (rr < 0 || rr >= R) continue;
        for (let dc = -1; dc <= 1; dc++) m = Math.max(m, src[rr * cols + ((c + dc + cols) % cols)]!);
      }
      out[r * cols + c] = m;
    }
  }
  uniformPoles(s, out, R, cols, (a, b) => Math.max(a, b));
  return out;
}

export function bilinear(arr: Float64Array, rows: readonly number[], cols: number, u: number, v: number): number {
  const R = rows.length;
  let r: number;
  if (u >= rows[R - 1]!) r = R - 2;
  else {
    let lo = 0, hi = R - 1;
    while (hi - lo > 1) {
      const m = (lo + hi) >> 1;
      if (rows[m]! <= u) lo = m;
      else hi = m;
    }
    r = lo;
  }
  const u0 = rows[r]!, u1 = rows[r + 1]!;
  const fu = u1 > u0 ? Math.min(1, Math.max(0, (u - u0) / (u1 - u0))) : 0;
  const vv = (((v % 1) + 1) % 1) * cols;
  const c0 = Math.floor(vv) % cols, c1 = (c0 + 1) % cols;
  const fv = vv - Math.floor(vv);
  const a = arr[r * cols + c0]! * (1 - fv) + arr[r * cols + c1]! * fv;
  const b = arr[(r + 1) * cols + c0]! * (1 - fv) + arr[(r + 1) * cols + c1]! * fv;
  return a * (1 - fu) + b * fu;
}

/**
 * Büküm inceltmesi (dirsek/diz iç bandında bolluk sıfır) ve iç bacak sınırı (uyluk iç yüzünde
 * toplam ofset <= 4 ab; docs/13 §3.3 kural 3-4).
 */
function bendAndInnerLimit(s: SegDef, u: number, p: RV3, below: number, thick: number, ease: number): number {
  if (s.kind !== "limb") return ease;
  const a = s.axial(u);
  const isArm = s.id.startsWith("upperArm") || s.id.startsWith("foreArm");
  const joint = s.id.startsWith("upperArm") || s.id.startsWith("thigh") ? s.length : 0;
  const nearJoint = Math.abs(a - joint) <= 8;
  if (nearJoint) {
    // dirsek içi önde (+z), diz içi arkada (-z)
    const inner = isArm ? p[2] > 2 : p[2] < -2;
    if (inner) ease = 0;
  }
  if (s.id.startsWith("thigh") || s.id.startsWith("shin")) {
    const toward: V3 = [-s.side, 0, 0];
    const axisP = s.axisPoint(u);
    const dir = vec.norm(vec.sub(p, axisP));
    const k = smoothstep(0.2, 0.75, vec.dot(dir, toward));
    if (k > 0) ease = lerp(ease, Math.min(ease, Math.max(0, LAYER.innerThighMax - below - thick)), k);
  }
  return ease;
}
