import { BODY } from "./body-table";
import { buildPatch, MeshAcc } from "./builder";
import { clamp, smoothstep } from "./math";
import { seg, segGrid } from "./segments";
import { num, paramsOf, type PartDef } from "./types";

/**
 * Sakal / bıyık (docs/13 §3.5, L1 kabuğu): kafa ızgarasında çene çizgisi alanı (kulak altı ->
 * çene -> kulak altı) ya da burun altı yayı; kalınlık 0,6..8 ab, çeneye doğru kalınlaşır.
 * Ağız çizgisinin altında (sakal) veya üstünde (bıyık) kalır; ağzı örtmez.
 */

export interface BeardStyle {
  readonly mustache: boolean;
  /** Kalınlık (ab). */
  readonly t: number;
  /** Çene ucundaki ek kalınlık (uzun sakal). */
  readonly chin: number;
  /** Sakal üst sınırı (y). */
  readonly topY: number;
  /** Yanlara sarma: favori hattının z sınırı (küçük = kulağa kadar). */
  readonly wrap: number;
  /** Bıyık yarı genişliği ve uç kıvrımı. */
  readonly half: number;
  readonly curl: number;
}

export function beardStyleOf(part: PartDef): BeardStyle {
  const p = paramsOf(part.fit);
  return {
    mustache: num(p, "mustache", 0) === 1,
    t: clamp(num(p, "t", 25), 6, 60) / 10,
    chin: clamp(num(p, "chin", 0), 0, 6),
    topY: clamp(num(p, "topY", 216), 204, 218),
    wrap: clamp(num(p, "wrap", -6), -14, 20),
    half: clamp(num(p, "half", 12), 8, 18),
    curl: clamp(num(p, "curl", 0), 0, 4),
  };
}

export function beardField(st: BeardStyle): (p: readonly number[]) => number {
  if (st.mustache) {
    return (p) => {
      const x = Math.abs(p[0]!);
      // uçlar kıvrımla hafifçe yukarı
      const lift = st.curl * smoothstep(st.half - 5, st.half, x);
      return Math.min(229.5 + lift - p[1]!, p[1]! - (223.6 + lift * 0.8), st.half - x, p[2]! - 30);
    };
  }
  return (p) => Math.min(st.topY - p[1]!, p[2]! - st.wrap, p[1]! - (BODY.y.headBase + 3));
}

export function buildBeard(part: PartDef, color: number, detail: 0 | 1, acc: MeshAcc): void {
  const st = beardStyleOf(part);
  const s = seg("head");
  const g = segGrid(s, detail);
  // ince ızgara: bıyık dar bir şerit olduğundan kafa ızgarası sıklaştırılır
  const R = detail ? 28 : 48;
  const rows = Array.from({ length: R + 1 }, (_, i) => i / R);
  const field = beardField(st);
  buildPatch(
    {
      seg: s,
      rows: st.mustache ? rows : g.rows,
      cols: st.mustache ? (detail ? 48 : 72) : g.cols,
      field: (_u, _v, p) => field(p),
      offset: (u, v) => {
        const p = s.point(u, v);
        const edge = smoothstep(0, st.mustache ? 1.5 : 4, field(p));
        const chin = st.chin * smoothstep(212, 198, p[1]) * Math.max(0, p[2] / BODY.head.az);
        return 0.25 + (st.t + chin) * (0.35 + 0.65 * edge);
      },
      lip: () => 0,
      color: () => color,
      below: () => 0,
      tag: part.id,
    },
    acc,
  );
}
