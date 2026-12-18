// Path geometry: line + cubic Bezier contours, affine transform, sampling, serialization.
export type Pt = readonly [number, number];
export type Seg = { k: "L"; p: Pt } | { k: "C"; c1: Pt; c2: Pt; p: Pt };
export interface Contour {
  start: Pt;
  segs: Seg[];
  hole: boolean;
}
export type Path = Contour[];
/** Affine matrix [a, b, c, d, e, f]: x' = a x + c y + e, y' = b x + d y + f */
export type Mat = readonly [number, number, number, number, number, number];

const RAD = Math.PI / 180;

export const I: Mat = [1, 0, 0, 1, 0, 0];

export function mul(m: Mat, n: Mat): Mat {
  // m * n (n is applied first)
  return [
    m[0] * n[0] + m[2] * n[1],
    m[1] * n[0] + m[3] * n[1],
    m[0] * n[2] + m[2] * n[3],
    m[1] * n[2] + m[3] * n[3],
    m[0] * n[4] + m[2] * n[5] + m[4],
    m[1] * n[4] + m[3] * n[5] + m[5],
  ];
}

export const translate = (x: number, y: number): Mat => [1, 0, 0, 1, x, y];
export const scaleM = (sx: number, sy = sx): Mat => [sx, 0, 0, sy, 0, 0];
export function rotateM(deg: number): Mat {
  const c = Math.cos(deg * RAD);
  const s = Math.sin(deg * RAD);
  return [c, s, -s, c, 0, 0];
}
export function about(m: Mat, x: number, y: number): Mat {
  return mul(translate(x, y), mul(m, translate(-x, -y)));
}

export function apply(m: Mat, p: Pt): Pt {
  return [m[0] * p[0] + m[2] * p[1] + m[4], m[1] * p[0] + m[3] * p[1] + m[5]];
}

export function transformPath(path: Path, m: Mat): Path {
  return path.map((c) => ({
    start: apply(m, c.start),
    hole: c.hole,
    segs: c.segs.map((s): Seg => (s.k === "L" ? { k: "L", p: apply(m, s.p) } : { k: "C", c1: apply(m, s.c1), c2: apply(m, s.c2), p: apply(m, s.p) })),
  }));
}

export function polar(cx: number, cy: number, r: number, deg: number): Pt {
  return [cx + r * Math.cos(deg * RAD), cy + r * Math.sin(deg * RAD)];
}

/** Converts a circular arc into cubic segments (each piece <= 90 degrees). Screen coordinates: positive angle is clockwise. */
export function arcSegs(cx: number, cy: number, r: number, a0: number, a1: number): Seg[] {
  const sweep = a1 - a0;
  const n = Math.max(1, Math.ceil(Math.abs(sweep) / 90 - 1e-9));
  const step = sweep / n;
  const k = (4 / 3) * Math.tan((step * RAD) / 4);
  const out: Seg[] = [];
  for (let i = 0; i < n; i++) {
    const s = a0 + step * i;
    const e = s + step;
    const p0 = polar(cx, cy, r, s);
    const p3 = polar(cx, cy, r, e);
    const c1: Pt = [p0[0] - k * r * Math.sin(s * RAD), p0[1] + k * r * Math.cos(s * RAD)];
    const c2: Pt = [p3[0] + k * r * Math.sin(e * RAD), p3[1] - k * r * Math.cos(e * RAD)];
    out.push({ k: "C", c1, c2, p: p3 });
  }
  return out;
}

export function circleContour(cx: number, cy: number, r: number, hole = false): Contour {
  return { start: polar(cx, cy, r, -90), segs: arcSegs(cx, cy, r, -90, 270), hole };
}

function sub(a: Pt, b: Pt): Pt {
  return [a[0] - b[0], a[1] - b[1]];
}
function len(a: Pt): number {
  return Math.hypot(a[0], a[1]);
}
function norm(a: Pt): Pt {
  const l = len(a) || 1;
  return [a[0] / l, a[1] / l];
}

/**
 * Polygon with rounded corners. Radius per corner; 0 = sharp.
 * The radius is shortened if the edge length is not enough.
 */
export function roundedPolygon(pts: readonly Pt[], radii: number | readonly number[], hole = false): Contour {
  const n = pts.length;
  const at = (i: number): Pt => pts[((i % n) + n) % n] as Pt;
  const rad = (i: number): number => (typeof radii === "number" ? radii : (radii[i] ?? 0));
  interface Corner {
    t1: Pt;
    t2: Pt;
    arc: Seg[];
  }
  const corners: Corner[] = [];
  for (let i = 0; i < n; i++) {
    const p = at(i);
    const a = at(i - 1);
    const b = at(i + 1);
    const u = norm(sub(a, p));
    const v = norm(sub(b, p));
    const cos = Math.max(-1, Math.min(1, u[0] * v[0] + u[1] * v[1]));
    const theta = Math.acos(cos);
    let r = rad(i);
    if (r <= 0 || theta < 1e-3 || Math.PI - theta < 1e-3) {
      corners.push({ t1: p, t2: p, arc: [] });
      continue;
    }
    let d = r / Math.tan(theta / 2);
    const maxD = Math.min(len(sub(a, p)), len(sub(b, p))) * 0.5;
    if (d > maxD) {
      d = maxD;
      r = d * Math.tan(theta / 2);
    }
    const t1: Pt = [p[0] + u[0] * d, p[1] + u[1] * d];
    const t2: Pt = [p[0] + v[0] * d, p[1] + v[1] * d];
    const bis = norm([u[0] + v[0], u[1] + v[1]]);
    const h = r / Math.sin(theta / 2);
    const c: Pt = [p[0] + bis[0] * h, p[1] + bis[1] * h];
    const a0 = Math.atan2(t1[1] - c[1], t1[0] - c[0]) / RAD;
    let a1 = Math.atan2(t2[1] - c[1], t2[0] - c[0]) / RAD;
    let sw = a1 - a0;
    while (sw > 180) sw -= 360;
    while (sw < -180) sw += 360;
    a1 = a0 + sw;
    corners.push({ t1, t2, arc: arcSegs(c[0], c[1], r, a0, a1) });
  }
  const c0 = corners[0] as Corner;
  const segs: Seg[] = [...c0.arc];
  for (let i = 1; i <= n; i++) {
    const c = corners[i % n] as Corner;
    segs.push({ k: "L", p: c.t1 });
    if (i < n) segs.push(...c.arc);
  }
  return { start: c0.t1, segs, hole };
}

/** Smooth closed/open cubic contour pieces from points via Catmull-Rom. */
export function smoothThrough(pts: readonly Pt[], closed: boolean): Seg[] {
  const n = pts.length;
  const at = (i: number): Pt => {
    if (closed) return pts[((i % n) + n) % n] as Pt;
    return pts[Math.max(0, Math.min(n - 1, i))] as Pt;
  };
  const segs: Seg[] = [];
  const last = closed ? n : n - 1;
  for (let i = 0; i < last; i++) {
    const p0 = at(i - 1);
    const p1 = at(i);
    const p2 = at(i + 1);
    const p3 = at(i + 2);
    segs.push({
      k: "C",
      c1: [p1[0] + (p2[0] - p0[0]) / 6, p1[1] + (p2[1] - p0[1]) / 6],
      c2: [p2[0] - (p3[0] - p1[0]) / 6, p2[1] - (p3[1] - p1[1]) / 6],
      p: p2,
    });
  }
  return segs;
}

function cubicAt(p0: Pt, c1: Pt, c2: Pt, p3: Pt, t: number): Pt {
  const u = 1 - t;
  const a = u * u * u;
  const b = 3 * u * u * t;
  const c = 3 * u * t * t;
  const d = t * t * t;
  return [a * p0[0] + b * c1[0] + c * c2[0] + d * p3[0], a * p0[1] + b * c1[1] + c * c2[1] + d * p3[1]];
}

/** Flattens contours into polygons (12 pieces per cubic). */
export function flatten(path: Path, steps = 12): Pt[][] {
  return path.map((c) => {
    const out: Pt[] = [c.start];
    let cur = c.start;
    for (const s of c.segs) {
      if (s.k === "L") out.push(s.p);
      else for (let i = 1; i <= steps; i++) out.push(cubicAt(cur, s.c1, s.c2, s.p, i / steps));
      cur = s.p;
    }
    return out;
  });
}

export function signedArea(poly: readonly Pt[]): number {
  let a = 0;
  for (let i = 0; i < poly.length; i++) {
    const p = poly[i] as Pt;
    const q = poly[(i + 1) % poly.length] as Pt;
    a += p[0] * q[1] - q[0] * p[1];
  }
  return a / 2;
}

export interface BBox {
  x0: number;
  y0: number;
  x1: number;
  y1: number;
}

export function bbox(path: Path): BBox {
  let x0 = Infinity;
  let y0 = Infinity;
  let x1 = -Infinity;
  let y1 = -Infinity;
  for (const poly of flatten(path)) {
    for (const p of poly) {
      x0 = Math.min(x0, p[0]);
      y0 = Math.min(y0, p[1]);
      x1 = Math.max(x1, p[0]);
      y1 = Math.max(y1, p[1]);
    }
  }
  return { x0, y0, x1, y1 };
}

export function unionBox(a: BBox, b: BBox): BBox {
  return { x0: Math.min(a.x0, b.x0), y0: Math.min(a.y0, b.y0), x1: Math.max(a.x1, b.x1), y1: Math.max(a.y1, b.y1) };
}

/** Approximate area: outer contours minus holes. */
export function area(path: Path): number {
  let a = 0;
  for (const poly of flatten(orient(path))) a += signedArea(poly);
  return Math.abs(a);
}

function reverseContour(c: Contour): Contour {
  const pts: Pt[] = [c.start];
  for (const s of c.segs) pts.push(s.p);
  const segs: Seg[] = [];
  for (let i = c.segs.length - 1; i >= 0; i--) {
    const s = c.segs[i] as Seg;
    const to = pts[i] as Pt;
    segs.push(s.k === "L" ? { k: "L", p: to } : { k: "C", c1: s.c2, c2: s.c1, p: to });
  }
  return { start: pts[pts.length - 1] as Pt, segs, hole: c.hole };
}

/** Outer contours clockwise (positive area), holes the opposite way: the nonzero union works correctly. */
export function orient(path: Path): Path {
  return path.map((c) => {
    const poly = flatten([c])[0] ?? [];
    const a = signedArea(poly);
    const wantPositive = !c.hole;
    return a > 0 === wantPositive ? c : reverseContour(c);
  });
}

function fmt(v: number): string {
  const r = Math.round(v * 100) / 100;
  return (Object.is(r, -0) ? 0 : r).toString();
}

export function toD(path: Path): string {
  const parts: string[] = [];
  for (const c of orient(path)) {
    parts.push(`M${fmt(c.start[0])} ${fmt(c.start[1])}`);
    for (const s of c.segs) {
      if (s.k === "L") parts.push(`L${fmt(s.p[0])} ${fmt(s.p[1])}`);
      else parts.push(`C${fmt(s.c1[0])} ${fmt(s.c1[1])} ${fmt(s.c2[0])} ${fmt(s.c2[1])} ${fmt(s.p[0])} ${fmt(s.p[1])}`);
    }
    parts.push("Z");
  }
  return parts.join("");
}

/** For an open stroke (not a contour): writes the first contour without Z. */
export function toOpenD(path: Path): string {
  const parts: string[] = [];
  for (const c of path) {
    parts.push(`M${fmt(c.start[0])} ${fmt(c.start[1])}`);
    for (const s of c.segs) {
      if (s.k === "L") parts.push(`L${fmt(s.p[0])} ${fmt(s.p[1])}`);
      else parts.push(`C${fmt(s.c1[0])} ${fmt(s.c1[1])} ${fmt(s.c2[0])} ${fmt(s.c2[1])} ${fmt(s.p[0])} ${fmt(s.p[1])}`);
    }
  }
  return parts.join("");
}

export { fmt };
