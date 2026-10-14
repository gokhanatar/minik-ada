import { BODY } from "./body-table";
import { headFront, type EyeStyle } from "./body";
import { ellipsoid, MeshAcc, slab, tube } from "./builder";
import { clamp, vec, type RV3, type V3 } from "./math";
import { B, rigid } from "./skeleton";
import { channelsOf, num, paramsOf, type PartDef } from "./types";

/**
 * Yüz yuvaları (docs/13 §3.5 "kaş, göz, yüz detayı"): kafa ön yüzüne yapışık ince kabartmalar.
 * Tek materyal ve dokusuz çizim (docs/35 §3.1 "nokta göz") olduğu için çıkartma yerine yüzeyden
 * 0,1..0,6 ab önde duran düz geometri kullanılır; kafaya rijit, temas ve hacim üretmez.
 */

const H = BODY.head;

function frameAt(n: RV3): { n: V3; up: V3; side: V3 } {
  const nn = vec.norm(n);
  const up = vec.norm(vec.sub([0, 1, 0], vec.scale(nn, nn[1])));
  const side = vec.norm(vec.cross(up, nn));
  return { n: nn, up, side };
}

/** Göz parçası -> ten derleyicisinin göz biçimi. Parametreler onda bir ab. */
export function eyeStyleOf(part: PartDef): EyeStyle {
  const p = paramsOf(part.fit);
  return {
    rx: clamp(num(p, "rx", 49), 30, 70) / 10,
    ry: clamp(num(p, "ry", 63), 20, 80) / 10,
    tilt: clamp(num(p, "tilt", 0), -20, 20),
    shine: num(p, "shine", 1) === 1,
    lash: num(p, "lash", 0) === 1,
    lid: num(p, "lid", 0) === 1,
    arc: num(p, "arc", 0) === 1,
    color: channelsOf(part, undefined).A,
  };
}

/** Kaş: göz üstünde, yüzeyi izleyen kısa yay. */
export function buildBrows(part: PartDef, color: number, detail: 0 | 1, acc: MeshAcc): void {
  const p = paramsOf(part.fit);
  const len = clamp(num(p, "len", 14), 8, 20);
  const t = clamp(num(p, "t", 12), 6, 24) / 10;
  const arch = clamp(num(p, "arch", 2), -2, 5);
  const tilt = clamp(num(p, "tilt", 0), -4, 4);
  const lift = clamp(num(p, "lift", 0), -3, 4);
  const w = rigid(B.head);
  const N = detail ? 3 : 5;
  for (const side of [1, -1] as const) {
    const pts: V3[] = [];
    for (let i = 0; i <= N; i++) {
      const s = i / N;
      const x = side * (H.eyeX - len / 2 + len * s);
      // iç uç (burun tarafı) tilt kadar aşağı/yukarı; ortası arch kadar kabarık
      const y = H.browY + lift + arch * Math.sin(Math.PI * s) + tilt * (1 - s) - tilt / 2;
      const q = headFront(x, y);
      pts.push(vec.madd(q.p, q.n, 0.3 + t * 0.4));
    }
    tube(acc, pts, (i) => (i === 0 || i === N ? t * 0.75 : t), () => color, () => w, { segs: 4, caps: true, aspect: 0.55 });
  }
}

/** Yüz detayı: çil, allık, ben, yara bandı, yanak boyası (`kind` 0..4). */
export function buildFaceDetail(part: PartDef, colors: readonly number[] | undefined, detail: 0 | 1, acc: MeshAcc): void {
  const p = paramsOf(part.fit);
  const ch = channelsOf(part, colors);
  const kind = clamp(num(p, "kind", 0), 0, 4);
  const w = rigid(B.head);
  const lo = detail === 1;
  const dot = (x: number, y: number, r: number, color: number, d = 0.25) => {
    const q = headFront(x, y);
    const f = frameAt(q.n);
    ellipsoid(acc, vec.madd(q.p, f.n, d), [f.side, f.up, f.n], [r, r, 0.45], color, w, 2, lo ? 5 : 7);
  };
  if (kind === 0) {
    // çil: iki yanakta küçük nokta kümeleri
    const spots: [number, number][] = [[28, 230], [33, 227], [38, 231], [31, 233], [36, 226]];
    for (const side of [1, -1]) for (const [x, y] of spots) dot(side * x, y, 0.9, ch.A);
  } else if (kind === 1) {
    for (const side of [1, -1]) {
      const q = headFront(side * 35, 225);
      const f = frameAt(q.n);
      ellipsoid(acc, vec.madd(q.p, f.n, 0.2), [f.side, f.up, f.n], [7.2, 4.6, 0.8], ch.A, w, 2, lo ? 6 : 10);
    }
  } else if (kind === 2) {
    dot(-30, 218, 1.3, ch.A, 0.3);
  } else if (kind === 3) {
    // yara bandı: yanakta çapraz duran yuvarlatılmış levha + iki delik sırası
    const q = headFront(-32, 228);
    const f = frameAt(q.n);
    const ang = 0.5;
    const ax = vec.norm(vec.add(vec.scale(f.side, Math.cos(ang)), vec.scale(f.up, Math.sin(ang))));
    const ay = vec.norm(vec.cross(f.n, ax));
    const c = vec.madd(q.p, f.n, 0.5);
    const outline: V3[] = [];
    const M = lo ? 8 : 12;
    for (let k = 0; k < M; k++) {
      const a = (2 * Math.PI * k) / M;
      outline.push(vec.add(c, vec.add(vec.scale(ax, Math.sign(Math.cos(a)) * Math.pow(Math.abs(Math.cos(a)), 0.4) * 7), vec.scale(ay, Math.sign(Math.sin(a)) * Math.pow(Math.abs(Math.sin(a)), 0.4) * 2.6))));
    }
    slab(acc, outline, f.n, 0.6, ch.A, w);
    ellipsoid(acc, vec.madd(c, f.n, 0.35), [ax, ay, f.n], [2.2, 1.9, 0.3], ch.B, w, 2, 6);
  } else {
    // yanak boyası: her yanakta iki yatay şerit
    for (const side of [1, -1]) {
      for (const [y, c] of [[229, ch.A], [224, ch.B]] as const) {
        const pts: V3[] = [];
        for (let i = 0; i <= 4; i++) {
          const q = headFront(side * (27 + 3 * i), y - 0.6 * i);
          pts.push(vec.madd(q.p, q.n, 0.45));
        }
        tube(acc, pts, () => 1.2, () => c, () => w, { segs: 4, caps: true, aspect: 0.4 });
      }
    }
  }
}
