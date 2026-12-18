// 12 basic shapes (docs/35 §3.9). Each generator builds in local coordinates around the anchor (0,0).
import {
  I,
  about,
  apply,
  arcSegs,
  bbox,
  circleContour,
  mul,
  polar,
  rotateM,
  roundedPolygon,
  scaleM,
  smoothThrough,
  transformPath,
  translate,
  type BBox,
  type Contour,
  type Mat,
  type Path,
  type Pt,
  type Seg,
} from "./geom.ts";
import { STROKE, radiusFor } from "./grid.ts";

export const SHAPE_KINDS = ["rbox", "capsule", "disc", "ring", "arc", "drop", "arrow", "wedge", "leaf", "burst", "wave", "dome"] as const;
export type ShapeKind = (typeof SHAPE_KINDS)[number];

export class Shape {
  readonly kind: ShapeKind;
  readonly params: Readonly<Record<string, number>>;
  readonly local: Path;
  readonly m: Mat;
  /** Stroke width for line-type shapes (Q6 single stroke width check). */
  readonly stroke: number | null;

  constructor(kind: ShapeKind, params: Record<string, number>, local: Path, m: Mat = I, stroke: number | null = null) {
    this.kind = kind;
    this.params = params;
    this.local = local;
    this.m = m;
    this.stroke = stroke;
  }

  private with(m: Mat): Shape {
    return new Shape(this.kind, this.params, this.local, m, this.stroke);
  }

  get path(): Path {
    return transformPath(this.local, this.m);
  }
  get anchor(): Pt {
    return apply(this.m, [0, 0]);
  }
  get box(): BBox {
    return bbox(this.path);
  }
  /** Moves the anchor to the point (x, y). */
  at(x: number, y: number): Shape {
    const a = this.anchor;
    return this.with(mul(translate(x - a[0], y - a[1]), this.m));
  }
  move(dx: number, dy: number): Shape {
    return this.with(mul(translate(dx, dy), this.m));
  }
  /** Rotates around the anchor (or the given point); degrees, clockwise positive. */
  rot(deg: number, ox?: number, oy?: number): Shape {
    const a = this.anchor;
    return this.with(mul(about(rotateM(deg), ox ?? a[0], oy ?? a[1]), this.m));
  }
  /** Mirrors across the vertical axis (along the x axis). */
  flipX(ox?: number): Shape {
    const a = this.anchor;
    return this.with(mul(about(scaleM(-1, 1), ox ?? a[0], a[1]), this.m));
  }
  flipY(oy?: number): Shape {
    const a = this.anchor;
    return this.with(mul(about(scaleM(1, -1), a[0], oy ?? a[1]), this.m));
  }
  scale(s: number): Shape {
    const a = this.anchor;
    return this.with(mul(about(scaleM(s), a[0], a[1]), this.m));
  }
  /** Applies an affine transform in absolute coordinates (for an animation frame). */
  transform(m: Mat): Shape {
    return this.with(mul(m, this.m));
  }
}

function centerLocal(path: Path): Path {
  const b = bbox(path);
  return transformPath(path, translate(-(b.x0 + b.x1) / 2, -(b.y0 + b.y1) / 2));
}

// 1. Rounded box
export function rbox(o: { w: number; h: number; r?: number | "full" }): Shape {
  const r = o.r === "full" ? Math.min(o.w, o.h) / 2 : (o.r ?? radiusFor(Math.min(o.w, o.h)));
  const hw = o.w / 2;
  const hh = o.h / 2;
  const c = roundedPolygon(
    [
      [-hw, -hh],
      [hw, -hh],
      [hw, hh],
      [-hw, hh],
    ],
    r,
  );
  return new Shape("rbox", { w: o.w, h: o.h, r: o.r === "full" ? -1 : r }, [c]);
}

// 2. Capsule
export function capsule(o: { len: number; t?: number; angle?: number }): Shape {
  const t = o.t ?? STROKE;
  const s = rbox({ w: o.len, h: t, r: "full" });
  const shp = new Shape("capsule", { len: o.len, t, angle: o.angle ?? 0 }, s.local, I, t);
  return o.angle ? shp.rot(o.angle) : shp;
}

// 3. Circle
export function disc(o: { d: number }): Shape {
  return new Shape("disc", { d: o.d }, [circleContour(0, 0, o.d / 2)]);
}

// 4. Ring
export function ring(o: { d: number; t?: number }): Shape {
  const t = o.t ?? STROKE;
  return new Shape("ring", { d: o.d, t }, [circleContour(0, 0, o.d / 2), circleContour(0, 0, o.d / 2 - t, true)], I, t);
}

function bandContour(r: number, a0: number, a1: number, t: number): Contour {
  const s = Math.min(a0, a1);
  const e = Math.max(a0, a1);
  const ro = r + t / 2;
  const ri = r - t / 2;
  const pe = polar(0, 0, r, e);
  const ps = polar(0, 0, r, s);
  const segs: Seg[] = [
    ...arcSegs(0, 0, ro, s, e),
    ...arcSegs(pe[0], pe[1], t / 2, e, e + 180),
    ...arcSegs(0, 0, ri, e, s),
    ...arcSegs(ps[0], ps[1], t / 2, s + 180, s + 360),
  ];
  return { start: polar(0, 0, ro, s), segs, hole: false };
}

// 5. Arc (anchor = circle center)
export function arc(o: { r: number; a0: number; a1: number; t?: number }): Shape {
  const t = o.t ?? STROKE;
  return new Shape("arc", { r: o.r, a0: o.a0, a1: o.a1, t }, [bandContour(o.r, o.a0, o.a1, t)], I, t);
}

// 6. Drop (tip up; rotates with angle)
export function drop(o: { h: number; w: number; angle?: number }): Shape {
  const rho = o.w / 2;
  const cy = o.h / 2 - rho;
  const tip: Pt = [0, -o.h / 2];
  const D = cy - tip[1];
  const beta = Math.acos(rho / D) * (180 / Math.PI);
  // Tangent points: direction from center to tip -90 degrees
  const aR = -90 + beta;
  const aL = -90 - beta;
  const pR = polar(0, cy, rho, aR);
  const pL = polar(0, cy, rho, aL);
  // Small rounding at the tip
  const rt = Math.min(1.5, rho * 0.4);
  const phi = Math.asin(rho / D);
  const dT = rt / Math.tan(phi);
  const hC = rt / Math.sin(phi);
  const fc: Pt = [0, tip[1] + hC];
  const ul: Pt = [(pL[0] - tip[0]) / Math.hypot(pL[0] - tip[0], pL[1] - tip[1]), (pL[1] - tip[1]) / Math.hypot(pL[0] - tip[0], pL[1] - tip[1])];
  const t1: Pt = [tip[0] + ul[0] * dT, tip[1] + ul[1] * dT];
  const t2: Pt = [-t1[0], t1[1]];
  const f0 = (Math.atan2(t1[1] - fc[1], t1[0] - fc[0]) * 180) / Math.PI;
  const f1 = (Math.atan2(t2[1] - fc[1], t2[0] - fc[0]) * 180) / Math.PI;
  const segs: Seg[] = [...arcSegs(fc[0], fc[1], rt, f0, f1 < f0 ? f1 + 360 : f1), { k: "L", p: pR }, ...arcSegs(0, cy, rho, aR, aL + 360), { k: "L", p: t1 }];
  const local = centerLocal([{ start: t1, segs, hole: false }]);
  const s = new Shape("drop", { h: o.h, w: o.w, angle: o.angle ?? 0 }, local);
  return o.angle ? s.rot(o.angle) : s;
}

// 7. Arrow (points right; shaft + rounded triangle head)
export function arrow(o: { len: number; t?: number; head?: number; angle?: number; both?: boolean }): Shape {
  const t = o.t ?? STROKE;
  const head = o.head ?? 12;
  const hl = head * 0.78;
  const x1 = o.len / 2;
  const x0 = -o.len / 2;
  const headPoly = roundedPolygon(
    [
      [x1, 0],
      [x1 - hl, head / 2],
      [x1 - hl, -head / 2],
    ],
    2,
  );
  const bodyEnd = x1 - hl * 0.55;
  const bodyStart = o.both ? x0 + hl * 0.55 : x0;
  const body = roundedPolygon(
    [
      [bodyStart, -t / 2],
      [bodyEnd, -t / 2],
      [bodyEnd, t / 2],
      [bodyStart, t / 2],
    ],
    o.both ? 0 : [t / 2, 0, 0, t / 2],
  );
  const contours = [body, headPoly];
  if (o.both) {
    contours.push(
      roundedPolygon(
        [
          [x0, 0],
          [x0 + hl, -head / 2],
          [x0 + hl, head / 2],
        ],
        2,
      ),
    );
  }
  const s = new Shape("arrow", { len: o.len, t, head, angle: o.angle ?? 0, both: o.both ? 1 : 0 }, contours, I, t);
  return o.angle ? s.rot(o.angle) : s;
}

// 8. Wedge (rounded triangle, tip up)
export function wedge(o: { base: number; h: number; r?: 2 | 4; angle?: number }): Shape {
  const r = o.r ?? 2;
  const c = roundedPolygon(
    [
      [0, -o.h / 2],
      [o.base / 2, o.h / 2],
      [-o.base / 2, o.h / 2],
    ],
    r,
  );
  const s = new Shape("wedge", { base: o.base, h: o.h, r, angle: o.angle ?? 0 }, [c]);
  return o.angle ? s.rot(o.angle) : s;
}

// 9. Leaf (lens made of two arcs, horizontal)
export function leaf(o: { len: number; w: number; angle?: number }): Shape {
  const c = o.len / 2;
  const sg = o.w / 2;
  const R = (c * c + sg * sg) / (2 * sg);
  const k = R - sg;
  const deg = 180 / Math.PI;
  const aL = Math.atan2(-k, -c) * deg;
  const aR = Math.atan2(-k, c) * deg;
  const bR = Math.atan2(k, c) * deg;
  const bL = Math.atan2(k, -c) * deg;
  const segs: Seg[] = [...arcSegs(0, k, R, aL, aR), ...arcSegs(0, -k, R, bR, bL)];
  const s = new Shape("leaf", { len: o.len, w: o.w, angle: o.angle ?? 0 }, [{ start: [-c, 0], segs, hole: false }]);
  return o.angle ? s.rot(o.angle) : s;
}

// 10. Flower / sparkle / gear (round lobes)
export function burst(o: { n: number; d: number; di: number; profile?: "round" | "star" | "gear"; spin?: number }): Shape {
  const ro = o.d / 2;
  const ri = o.di / 2;
  const prof = o.profile ?? "round";
  const per = 36;
  const pts: Pt[] = [];
  const total = o.n * per;
  for (let i = 0; i < total; i++) {
    const th = (i / total) * Math.PI * 2;
    const c = Math.cos(o.n * th);
    let g: number;
    if (prof === "star") g = ((1 + c) / 2) ** 2.6;
    else if (prof === "gear") {
      const x = Math.max(0, Math.min(1, (c + 0.25) / 0.6));
      g = x * x * (3 - 2 * x);
    } else g = Math.sqrt((1 + c) / 2);
    const r = ri + (ro - ri) * g;
    const a = th - Math.PI / 2 + ((o.spin ?? 0) * Math.PI) / 180;
    pts.push([r * Math.cos(a), r * Math.sin(a)]);
  }
  const segs = smoothThrough(pts, true);
  return new Shape("burst", { n: o.n, d: o.d, di: o.di }, [{ start: pts[0] as Pt, segs, hole: false }]);
}

// 11. Wave (sine center line, round caps)
export function wave(o: { len: number; amp: number; periods: number; t?: number; phase?: number }): Shape {
  const t = o.t ?? STROKE;
  const N = Math.max(12, Math.round(o.periods * 16));
  const ph = ((o.phase ?? 0) * Math.PI) / 180;
  const cl: Pt[] = [];
  const nr: Pt[] = [];
  for (let i = 0; i <= N; i++) {
    const u = i / N;
    const x = -o.len / 2 + u * o.len;
    const w = 2 * Math.PI * o.periods;
    const y = o.amp * Math.sin(w * u + ph);
    const dy = (o.amp * w * Math.cos(w * u + ph)) / o.len;
    const l = Math.hypot(1, dy);
    cl.push([x, y]);
    nr.push([-dy / l, 1 / l]);
  }
  const up = cl.map((p, i): Pt => [p[0] - (nr[i] as Pt)[0] * (t / 2), p[1] - (nr[i] as Pt)[1] * (t / 2)]);
  const lo = cl.map((p, i): Pt => [p[0] + (nr[i] as Pt)[0] * (t / 2), p[1] + (nr[i] as Pt)[1] * (t / 2)]).reverse();
  const deg = 180 / Math.PI;
  const endC = cl[N] as Pt;
  const endN = nr[N] as Pt;
  const stC = cl[0] as Pt;
  const stN = nr[0] as Pt;
  const aEnd = Math.atan2(-endN[1], -endN[0]) * deg;
  const aSt = Math.atan2(stN[1], stN[0]) * deg;
  const segs: Seg[] = [
    ...smoothThrough(up, false),
    ...arcSegs(endC[0], endC[1], t / 2, aEnd, aEnd + 180),
    ...smoothThrough(lo, false),
    ...arcSegs(stC[0], stC[1], t / 2, aSt, aSt + 180),
  ];
  return new Shape("wave", { len: o.len, amp: o.amp, periods: o.periods, t }, centerLocal([{ start: up[0] as Pt, segs, hole: false }]), I, t);
}

// 12. Dome (the cut circle that remains on top; cut = visible height / diameter)
export function dome(o: { d: number; cut: number; corner?: number }): Shape {
  const R = o.d / 2;
  const yc = -R + o.cut * o.d;
  const rho = Math.min(o.corner ?? 2, (o.cut * o.d) / 3);
  const deg = 180 / Math.PI;
  const fy = yc - rho;
  const fx = Math.sqrt(Math.max(0, (R - rho) ** 2 - fy ** 2));
  const phiR = Math.atan2(fy, fx) * deg;
  const phiL = Math.atan2(fy, -fx) * deg;
  const segs: Seg[] = [
    ...arcSegs(-fx, fy, rho, 90, phiL < 90 ? phiL + 360 : phiL),
    ...arcSegs(0, 0, R, phiL, phiR + (phiR < phiL ? 360 : 0)),
    ...arcSegs(fx, fy, rho, phiR, 90),
    { k: "L", p: [-fx, yc] },
  ];
  const local = centerLocal([{ start: [-fx, yc], segs, hole: false }]);
  return new Shape("dome", { d: o.d, cut: o.cut }, local);
}

/** Capsule between two center points (round ends). */
export function seg(a: Pt, b: Pt, t: number = STROKE): Shape {
  const dx = b[0] - a[0];
  const dy = b[1] - a[1];
  const L = Math.hypot(dx, dy);
  const ang = (Math.atan2(dy, dx) * 180) / Math.PI;
  const c = capsule({ len: L + t, t });
  return new Shape("capsule", { len: L + t, t, angle: Math.round(ang) }, c.local, I, t).rot(ang).at((a[0] + b[0]) / 2, (a[1] + b[1]) / 2);
}

/** Arc + a wedge at its end showing direction (arrowhead). The arrowhead is at the arc's a1 end, facing the direction of travel. */
export function arcArrowHead(o: { cx: number; cy: number; r: number; at: number; dir: 1 | -1; base?: number; h?: number }): Shape {
  const base = o.base ?? 12;
  const h = o.h ?? 10;
  const p = polar(o.cx, o.cy, o.r, o.at);
  // Tangent direction: angle + 90 when advancing clockwise
  const tangent = o.at + 90 * o.dir;
  // The wedge points up (-90); turn it to the tangent
  return wedge({ base, h, r: 2 })
    .at(p[0], p[1])
    .rot(tangent + 90)
    .move((Math.cos((tangent * Math.PI) / 180) * h) / 2.6, (Math.sin((tangent * Math.PI) / 180) * h) / 2.6);
}
