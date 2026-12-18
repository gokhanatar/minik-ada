import type { AxisDir } from "./derive";
import type { Vec3 } from "./math";
import { addMark, bounds, type Mesh } from "./mesh";
import { BEVEL_FAMILY, BEVEL_MIN, U_PER_M } from "./quality";

/**
 * Structure part helpers (docs/14 §3.6, §3.22; docs/15 §3.7). Parts sit on the 1 cell = 1 m = 16 U
 * grid; dimensions are integers in U in the recipe parameters.
 */

/** Shape handle kinds (docs/47 `Handle.kind`). */
export type HandleKind = "length" | "width" | "height" | "bend" | "taper" | "round" | "pitch" | "span" | "steps";
export const HANDLE_KINDS: readonly HandleKind[] = ["length", "width", "height", "bend", "taper", "round", "pitch", "span", "steps"];

/** Part socket types: docs/15 §3.7.2 (compatibility table `content/rules/socket-compat.json`) + hinge. */
export const PART_SOCKET_TYPES = ["flat", "edge", "peg", "hole", "rail", "frame", "insert", "ridge", "eave", "hang", "hook", "axle", "hub", "magic", "hinge"] as const;
export type PartSocketType = (typeof PART_SOCKET_TYPES)[number];

/** U -> m. */
export const um = (u: number): number => u / U_PER_M;

/** FREE scale: quarter step q = 1..12 (0.25..3.0), per axis (docs/15 §3.12). Scale is a recipe parameter; bevels are not stretched. */
export const FREE_Q = { min: 1, max: 12, step: 1, default: 4 } as const;
/** LIMITED scale: uniform q = 3..6 (0.75..1.5). */
export const LIMITED_Q = { min: 3, max: 6, step: 1, default: 4 } as const;

/**
 * Corner roundness tier (docs/14 R, docs/35 §3.6): 0..3 = P1..P4, 4 = fully round.
 * A value exceeding half the short edge is clamped inside `roundedBox`. "Fully round" is kept 1 cm short
 * of the half edge: a flat face patch remains, and LOD1 does not fall below the coarse proxy (12 triangles).
 */
export function roundRadius(step: number, shortEdge: number): number {
  const s = Math.max(0, Math.min(4, Math.round(step)));
  if (s === 4) return Math.max(BEVEL_MIN, shortEdge / 2 - 0.01);
  return BEVEL_FAMILY[s]!;
}

export interface PartSocket {
  readonly id: string;
  readonly type: PartSocketType;
  /** In the mesh space built by the recipe (m); pivot normalization carries it along with the markers. */
  readonly pos: Vec3;
  readonly normal: AxisDir;
}

/** Adds sockets as mesh markers (must be called after transforms; does not rotate the normal text). */
export function withSockets(m: Mesh, list: readonly PartSocket[]): Mesh {
  let out = m;
  for (const s of list) out = addMark(out, { kind: "socket", id: s.id, pos: s.pos, data: { type: s.type, normal: s.normal } });
  return out;
}

const AXIS_OF: Readonly<Record<AxisDir, [0 | 1 | 2, 1 | -1]>> = {
  "+x": [0, 1],
  "-x": [0, -1],
  "+y": [1, 1],
  "-y": [1, -1],
  "+z": [2, 1],
  "-z": [2, -1],
};

/** Whether the socket is on the bounding box face in the normal's direction (tolerance half a U)? */
export function socketOnHull(b: { min: Vec3; max: Vec3 }, s: { pos: Vec3; normal: AxisDir }, tol = 0.5 / U_PER_M): boolean {
  const [a, sg] = AXIS_OF[s.normal];
  const face = sg > 0 ? b.max[a] : b.min[a];
  if (Math.abs(s.pos[a] - face) > tol) return false;
  for (let k = 0; k < 3; k++) if (s.pos[k]! < b.min[k]! - tol || s.pos[k]! > b.max[k]! + tol) return false;
  return true;
}

/**
 * Sockets at the bounding box face centers (for round bodies: since the polygonal approximation does not reach the analytic
 * extreme point, the position is taken from the measured box). On side faces the height is the box middle.
 */
export function faceCenterSockets(m: Mesh, spec: Partial<Record<AxisDir, PartSocketType>>, ids: Partial<Record<AxisDir, string>> = {}): PartSocket[] {
  const b = bounds(m);
  const c: Vec3 = [(b.min[0] + b.max[0]) / 2, (b.min[1] + b.max[1]) / 2, (b.min[2] + b.max[2]) / 2];
  const name: Record<AxisDir, string> = { "+y": "top", "-y": "bottom", "+x": "e", "-x": "w", "+z": "s", "-z": "n" };
  const out: PartSocket[] = [];
  for (const [n, type] of Object.entries(spec) as [AxisDir, PartSocketType][]) {
    const [a, sg] = AXIS_OF[n];
    const pos: [number, number, number] = [c[0], c[1], c[2]];
    pos[a] = sg > 0 ? b.max[a] : b.min[a];
    out.push({ id: ids[n] ?? name[n], type, pos, normal: n });
  }
  return out;
}

/**
 * Drops socket markers that were pulled off the bounding box surface (after deformations such as bend).
 */
export function keepHullSockets(m: Mesh): Mesh {
  const b = bounds(m);
  return {
    ...m,
    marks: m.marks.filter((k) => k.kind !== "socket" || socketOnHull(b, { pos: k.pos, normal: k.data?.["normal"] as AxisDir })),
  };
}

/**
 * Adds only the sockets that remain on the bounding box surface. On variable-shape parts (bent
 * panel, partial arc) when a face is pulled off the box surface, the socket attached to it drops too.
 */
export function withHullSockets(m: Mesh, list: readonly PartSocket[]): Mesh {
  const b = bounds(m);
  return withSockets(
    m,
    list.filter((s) => socketOnHull(b, s)),
  );
}

/**
 * Cell-center positions along a length (m, centered). For a length shorter than 1 cell only the center;
 * if the count exceeds `maxN` the spacing grows (at most `maxN` points). For grid sockets on long faces (docs/15 §3.7.1).
 */
export function cellCenters(lenM: number, maxN = 4): number[] {
  const cells = Math.floor(lenM + 1e-9);
  if (cells < 2) return [0];
  const step = cells > maxN ? Math.ceil(cells / maxN) : 1;
  const n = Math.floor((cells - 1) / step) + 1;
  const span = (n - 1) * step;
  return Array.from({ length: n }, (_, i) => -span / 2 + i * step);
}

/**
 * Cell grid sockets on the six faces of a box-shaped part (at most 4 per face; only the center on a
 * 1-cell face). `types[direction] = null` skips that face. Base y = 0, x/z centered.
 */
export function boxGridSockets(w: number, h: number, d: number, types: Partial<Record<AxisDir, PartSocketType | null>> = {}): PartSocket[] {
  const t = (k: AxisDir): PartSocketType | null => (types[k] === undefined ? "flat" : types[k]!);
  const out: PartSocket[] = [];
  const face = (n: AxisDir, id: string, pts: Vec3[]) => {
    const type = t(n);
    if (!type) return;
    pts.forEach((pos, i) => out.push({ id: i === 0 ? id : `${id}${i}`, type, pos, normal: n }));
  };
  const xs = cellCenters(w, 2), ys = cellCenters(h, 2).map((y) => y + h / 2), zs = cellCenters(d, 2);
  face("+y", "top", xs.flatMap((x) => zs.map((z): Vec3 => [x, h, z])));
  face("-y", "bottom", xs.flatMap((x) => zs.map((z): Vec3 => [x, 0, z])));
  face("+x", "e", ys.flatMap((y) => zs.map((z): Vec3 => [w / 2, y, z])));
  face("-x", "w", ys.flatMap((y) => zs.map((z): Vec3 => [-w / 2, y, z])));
  face("+z", "s", xs.flatMap((x) => ys.map((y): Vec3 => [x, y, d / 2])));
  face("-z", "n", xs.flatMap((x) => ys.map((y): Vec3 => [x, y, -d / 2])));
  return out;
}

/** Sockets at the six face centers of a box-shaped part (w x h x d, base y = 0, x/z centered). */
export function boxSockets(
  w: number,
  h: number,
  d: number,
  types: Partial<Record<AxisDir, PartSocketType | null>> = {},
  prefix = "",
): PartSocket[] {
  const t = (k: AxisDir): PartSocketType | null => (types[k] === undefined ? "flat" : types[k]!);
  const list: [AxisDir, string, Vec3][] = [
    ["+y", "top", [0, h, 0]],
    ["-y", "bottom", [0, 0, 0]],
    ["+x", "e", [w / 2, h / 2, 0]],
    ["-x", "w", [-w / 2, h / 2, 0]],
    ["+z", "s", [0, h / 2, d / 2]],
    ["-z", "n", [0, h / 2, -d / 2]],
  ];
  const out: PartSocket[] = [];
  for (const [n, id, pos] of list) {
    const type = t(n);
    if (type) out.push({ id: prefix + id, type, pos, normal: n });
  }
  return out;
}
