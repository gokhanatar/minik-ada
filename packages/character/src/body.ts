import { BODY, HEAD_EXP } from "./body-table";
import { buildPatch, ellipsoid, MeshAcc, tube } from "./builder";
import { clamp, vec, type RV3, type V3 } from "./math";
import { FIXED, skinOrder } from "./palette";
import { HEAD_CENTER, headUV, SEGMENTS, segGrid, surface, seg, type SegDef } from "./segments";
import { B, JOINTS, rigid } from "./skeleton";

/**
 * Ten (L0): bütün bölütler + kulaklar + yüz (nokta göz, parıltı, gülümseme, allık). Yüz dokusu
 * yerine küçük kabartma geometri kullanılır (tek materyal, doku yok; docs/35 §3.1 "nokta göz").
 */

/** Kafa önündeki (x, y) noktasının yüzey konumu ve dışa normali (örtük süperelipsoid). */
export function headFront(x: number, y: number, back = false): { p: V3; n: V3 } {
  const H = BODY.head;
  const n = HEAD_EXP;
  const yy = y - HEAD_CENTER[1];
  const s = 1 - Math.pow(Math.abs(x) / H.ax, n) - Math.pow(Math.abs(yy) / H.ay, n);
  const z = H.az * Math.pow(Math.max(0, s), 1 / n) * (back ? -1 : 1);
  const g: V3 = [
    (Math.sign(x) * Math.pow(Math.abs(x) / H.ax, n - 1)) / H.ax,
    (Math.sign(yy) * Math.pow(Math.abs(yy) / H.ay, n - 1)) / H.ay,
    (Math.sign(z) * Math.pow(Math.abs(z) / H.az, n - 1)) / H.az,
  ];
  return { p: [x, y, z], n: vec.norm(g) };
}

/** Yüzeyde yerel çerçeve: normal, yukarı (y'ye en yakın teğet), yan. */
function frameAt(n: RV3): { n: V3; up: V3; side: V3 } {
  const nn = vec.norm(n);
  const up = vec.norm(vec.sub([0, 1, 0], vec.scale(nn, nn[1])));
  const side = vec.norm(vec.cross(up, nn));
  return { n: nn, up, side };
}

export interface SkinOptions {
  readonly skin: number;
  readonly detail: 0 | 1;
  /** Bölüt hücresi tamamen örtülü mü (maskeleme). */
  readonly covered?: (s: SegDef, r: number, c: number) => boolean;
  /** Kulak gizli mi (saç EAR kaplıyor). */
  readonly hideEars?: boolean;
}

export function buildSkin(opt: SkinOptions, acc: MeshAcc): void {
  for (const s of SEGMENTS) {
    const g = segGrid(s, opt.detail);
    const skipCell = opt.covered ? (r: number, c: number) => opt.covered!(s, r, c) : undefined;
    buildPatch(
      {
        seg: s,
        rows: g.rows,
        cols: g.cols,
        field: () => 1,
        offset: () => 0,
        color: () => opt.skin,
        ...(skipCell ? { skipCell } : {}),
        tag: `skin.${s.id}`,
      },
      acc,
    );
  }
  buildThumbs(opt, acc);
  if (!opt.hideEars) buildEars(opt, acc);
  buildFace(opt, acc);
}

function buildThumbs(opt: SkinOptions, acc: MeshAcc): void {
  for (const side of [1, -1] as const) {
    const s = seg(side === 1 ? "hand_S" : "hand_D");
    const d = s.dir!;
    const j = s.joint!;
    const front: V3 = [0, 0, 1];
    const c = vec.add(vec.madd(j, d, 7.5), vec.scale(front, 9.2));
    const ax = vec.norm(vec.add(vec.scale(d, 0.85), vec.scale(front, 0.5)));
    const side2 = vec.norm(vec.cross(ax, front));
    const up = vec.norm(vec.cross(side2, ax));
    ellipsoid(acc, c, [up, ax, side2], [4.6, 6.6, 4.2], opt.skin, rigid(side === 1 ? B.hand_S : B.hand_D), opt.detail ? 4 : 6, opt.detail ? 6 : 8);
  }
}

function buildEars(opt: SkinOptions, acc: MeshAcc): void {
  const H = BODY.head;
  for (const side of [1, -1] as const) {
    const target: V3 = [side * H.ax, H.earY, H.earZ];
    const [u, v] = headUV(target);
    const { p, n } = surface(seg("head"), u, v);
    const f = frameAt(n);
    const c = vec.madd(p, f.n, 1.6);
    const back = vec.norm(vec.cross(f.n, f.up));
    // hafif geriye yatık yarım disk
    const up = vec.norm(vec.add(f.up, vec.scale(back, side * 0.18)));
    ellipsoid(acc, c, [f.n, up, vec.norm(vec.cross(f.n, up))], [H.earT * 0.8, H.earR * 0.95, H.earR * 0.68], opt.skin, rigid(B.head), opt.detail ? 4 : 6, opt.detail ? 6 : 10);
  }
}

function buildFace(opt: SkinOptions, acc: MeshAcc): void {
  const H = BODY.head;
  const w = rigid(B.head);
  const lo = opt.detail === 1;
  for (const side of [1, -1] as const) {
    // göz: koyu, dikey oval; üstte küçük parıltı
    const e = headFront(side * H.eyeX, H.eyeY);
    const f = frameAt(e.n);
    ellipsoid(acc, vec.madd(e.p, f.n, 0.15), [f.side, f.up, f.n], [4.9, 6.3, 1.7], FIXED.eye, w, lo ? 4 : 6, lo ? 6 : 10);
    if (!lo) {
      const hp = vec.add(vec.add(vec.madd(e.p, f.n, 1.75), vec.scale(f.up, 2.3)), vec.scale(f.side, side * 1.5));
      ellipsoid(acc, hp, [f.side, f.up, f.n], [1.5, 1.6, 0.5], FIXED.eyeShine, w, 4, 6);
    }
    // allık
    const ck = headFront(side * 35, 225);
    const fc = frameAt(ck.n);
    const blush = skinOrder(opt.skin) >= 4 ? FIXED.blushDark : FIXED.blushLight;
    ellipsoid(acc, vec.madd(ck.p, fc.n, -0.35), [fc.side, fc.up, fc.n], [5.6, 3.6, 0.9], blush, w, lo ? 3 : 4, lo ? 6 : 10);
  }
  // gülümseme: kafa önüne oturan ince yay
  const pts: V3[] = [];
  const N = lo ? 4 : 8;
  for (let i = 0; i <= N; i++) {
    const t = i / N;
    const x = -5.5 + 11 * t;
    const y = 222 - 2.6 * (1 - Math.pow((x / 5.5), 2));
    const q = headFront(x, y);
    pts.push(vec.madd(q.p, q.n, 0.35));
  }
  tube(acc, pts, (i) => (i === 0 || i === N ? 0.9 : 1.15), () => FIXED.mouth, () => w, { segs: lo ? 4 : 6, caps: true });
}

/** Kafa yüzeyinde (u, v) adresli normal ofset noktası. */
export function headAt(u: number, v: number, d: number): V3 {
  const { p, n } = surface(seg("head"), clamp(u, 0, 1), ((v % 1) + 1) % 1);
  return vec.madd(p, n, d);
}

export { JOINTS };
