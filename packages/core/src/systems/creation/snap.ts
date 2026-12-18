import type { Creation, SaveRoot } from "@minik/schema";
import type { ContentLookup } from "../../ports";
import { compatible, creationIndex, defOfRef, moduleDef, partDef, PLACEHOLDER_DEF, socketCompat, type PartDef, type V3 } from "./defs";
import { angleOf, boundsIssue, partGeom, polyContains, socketOffset, socketsMate, tiltV, type PartXf } from "./geom";
import { graphFor } from "./model";

/**
 * Snap engine (docs/15 §3.10, plan §4.5): socket -> surface -> alignment guide -> grid
 * (1, 1/2, 1/4 cell) -> free (1 U). Angle: magnet step (90/45/15/1), never finer than the part's
 * `rotation.step`. Pure: screen radii (dp) are converted to U on the UI side and passed in
 * `radius`. The result is directly a `creation.addPart` / `transformParts` payload;
 * if there is a `socketPair` it goes into the command's `link` field.
 */

export interface Magnet {
  socket: boolean;
  surface: boolean;
  guides: boolean;
  /** Grid step in U: 16 (1 cell), 8, 4; 0 = off. */
  grid: 0 | 4 | 8 | 16;
  angle: 1 | 15 | 45 | 90;
}

export const MAGNET_EASY: Magnet = { socket: true, surface: false, guides: false, grid: 16, angle: 90 };
export const MAGNET_DEFAULT: Magnet = { socket: true, surface: true, guides: true, grid: 4, angle: 15 };

export type SnapKind = "socket" | "surface" | "guide" | "grid" | "free";

export interface SnapInput {
  root: SaveRoot;
  content: ContentLookup;
  creation: Creation;
  /** What is dragged: a new part (ref), a module instance (module) or an existing part (pid). */
  part: { ref: string } | { module: number } | { pid: number };
  raw: PartXf;
  handles?: Readonly<Record<string, number>>;
  magnet: Magnet;
  /** Capture radii in U (default socket 12, guide 8). */
  radius?: { socket?: number; guide?: number };
  /** The selection being moved (no snapping to itself). */
  exclude?: readonly number[];
  /** Hysteresis: a socket pair captured in the previous frame is not released until 1.5 x radius. */
  sticky?: { s: number; pid: number; t: number };
}

export interface SnapResult {
  transform: PartXf;
  kind: SnapKind;
  socketPair?: { s: number; pid: number; t: number };
}

const mod360 = (a: number) => ((a % 360) + 360) % 360;
const angDiff = (a: number, b: number) => {
  const d = mod360(a - b);
  return Math.min(d, 360 - d);
};
export const snapAngle = (yaw: number, step: number) => mod360(Math.floor((mod360(yaw) + step / 2) / step) * step);
const cheb = (a: V3, b: V3) => Math.max(Math.abs(a[0] - b[0]), Math.abs(a[1] - b[1]), Math.abs(a[2] - b[2]));
const roundTo = (v: number, g: number) => Math.floor((v + g / 2) / g) * g;

export function snapPart(input: SnapInput): SnapResult {
  const { root, content, creation, magnet } = input;
  const byId = creationIndex(root);
  const ex = new Set(input.exclude ?? []);
  let def: PartDef;
  let handles = input.handles;
  if ("pid" in input.part) {
    const pid = input.part.pid;
    const t = creation.parts.find((x) => x[0] === pid);
    def = (t && defOfRef(root, content, t[1], t[14], byId)) || PLACEHOLDER_DEF;
    handles ??= creation.partExtra[String(pid)]?.handles;
    ex.add(pid);
  } else if ("module" in input.part) {
    const m = byId.get(input.part.module);
    def = (m && moduleDef(m)) || PLACEHOLDER_DEF;
  } else def = partDef(content, input.part.ref) ?? PLACEHOLDER_DEF;

  const graph = graphFor(root, content, creation, byId);
  const tilt = def.tiltable ? input.raw.tilt : 0;
  const scale = input.raw.scale;
  const step = Math.max(def.step, magnet.angle);
  const yaw0 = snapAngle(input.raw.yaw, step);
  const Rs = input.radius?.socket ?? 12;
  const Rg = input.radius?.guide ?? 8;
  const raw = input.raw.pos;
  const others = [...graph.geoms.values()].filter((g) => !ex.has(g.pid)).sort((a, b) => a.pid - b.pid);

  // 1) Soket
  if (magnet.socket && def.sockets.length > 0) {
    const table = socketCompat(content);
    const used = new Map<string, number>();
    for (const e of creation.edges) {
      used.set(`${e[0]}:${e[1]}`, (used.get(`${e[0]}:${e[1]}`) ?? 0) + 1);
      used.set(`${e[2]}:${e[3]}`, (used.get(`${e[2]}:${e[3]}`) ?? 0) + 1);
    }
    const yawOf = new Map(creation.parts.map((t) => [t[0], t[5]]));
    const rawGeom = partGeom(0, def, { pos: raw, yaw: yaw0, tilt, scale }, handles);
    let best: { score: number; pid: number; t: number; s: number; xf: PartXf } | null = null;
    for (const tg of others) {
      const [x0, y0, z0, x1, y1, z1] = tg.aabb;
      const dist = Math.max(x0 - raw[0], raw[0] - x1, y0 - raw[1], raw[1] - y1, z0 - raw[2], raw[2] - z1, 0);
      if (dist > 48) continue;
      for (const ts of tg.sockets) {
        if (ts.disabled || (used.get(`${tg.pid}:${ts.ix}`) ?? 0) >= ts.capacity) continue;
        for (let si = 0; si < def.sockets.length; si++) {
          const sd = def.sockets[si]!;
          if (!compatible(table, sd.type, ts.type)) continue;
          const n = tiltV(tilt, sd.normal);
          let yaw: number;
          if (ts.ny !== 0) {
            if (n[1] !== -ts.ny) continue;
            const ty = yawOf.get(tg.pid) ?? 0;
            const r = ts.rollStep === 0 ? 0 : Math.max(ts.rollStep, step);
            yaw = r === 0 ? ty : mod360(ty + Math.floor((angDiffSigned(yaw0, ty) + r / 2) / r) * r);
          } else {
            if (n[1] !== 0) continue;
            yaw = mod360(ts.ang + 180 - angleOf(n[0], n[2]));
          }
          if (yaw % def.step !== 0) continue;
          const off = socketOffset(def, { pos: [0, 0, 0], yaw, tilt, scale }, si, handles);
          if (!off) continue;
          const pos: V3 = [ts.pos[0] - off.pos[0], ts.pos[1] - off.pos[1], ts.pos[2] - off.pos[2]];
          const d = cheb(rawGeom.sockets[si]!.pos, ts.pos);
          const isSticky = input.sticky?.pid === tg.pid && input.sticky.t === ts.ix && input.sticky.s === si;
          if (d > (isSticky ? Math.floor((3 * Rs) / 2) : Rs)) continue;
          const xf: PartXf = { pos, yaw, tilt, scale };
          const g = partGeom(0, def, xf, handles);
          if (boundsIssue(g, creation.box) || !socketsMate(table, g.sockets[si], ts)) continue;
          const score = isSticky ? -1 : 3 * d + Math.floor((Rs * angDiff(yaw, yaw0)) / 90);
          if (!best || score < best.score || (score === best.score && (tg.pid < best.pid || (tg.pid === best.pid && (ts.ix < best.t || (ts.ix === best.t && si < best.s)))))) {
            best = { score, pid: tg.pid, t: ts.ix, s: si, xf };
          }
        }
      }
    }
    if (best) return { transform: best.xf, kind: "socket", socketPair: { s: best.s, pid: best.pid, t: best.t } };
  }

  let kind: SnapKind = "free";
  const pos: V3 = [raw[0], raw[1], raw[2]];
  // 2) Surface: seat on top of the highest box under the pivot (otherwise the ground).
  let surfaced = false;
  if (magnet.surface) {
    let top = -1;
    for (const g of others) for (const b of g.boxes) if (b.y1 > top && polyContains(b.poly, 2 * raw[0], 2 * raw[2])) top = b.y1;
    pos[1] = Math.max(0, top);
    if (top >= 0) {
      surfaced = true;
      kind = "surface";
    }
  }
  // 3) Alignment guide (X, Z): edge/center alignment, nearest 16 neighbors.
  const caught = [false, false];
  if (magnet.guides && others.length > 0) {
    const g = partGeom(0, def, { pos, yaw: yaw0, tilt, scale }, handles);
    const center = (a: number, b: number) => Math.floor((a + b) / 2);
    const near = [...others]
      .map((o) => ({ o, d: cheb([center(o.aabb[0], o.aabb[3]), center(o.aabb[1], o.aabb[4]), center(o.aabb[2], o.aabb[5])], pos) }))
      .sort((a, b) => a.d - b.d || a.o.pid - b.o.pid)
      .slice(0, 16);
    for (const [ai, k] of [
      [0, 0],
      [1, 2],
    ] as const) {
      const mine = [g.aabb[k], center(g.aabb[k], g.aabb[k + 3]!), g.aabb[k + 3]!];
      let bestD: number | null = null;
      for (const { o } of near) {
        for (const tv of [o.aabb[k], center(o.aabb[k], o.aabb[k + 3]!), o.aabb[k + 3]!]) {
          for (const mv of mine) {
            const d = tv - mv;
            if (Math.abs(d) <= Rg && (bestD === null || Math.abs(d) < Math.abs(bestD))) bestD = d;
          }
        }
      }
      if (bestD !== null) {
        pos[k] += bestD;
        caught[ai] = true;
        if (kind === "free") kind = "guide";
      }
    }
  }
  // 4) Grid: on the remaining axes the part's AABB lower edge snaps to the grid (the parity rule follows on its own).
  if (magnet.grid > 0) {
    const g = partGeom(0, def, { pos, yaw: yaw0, tilt, scale }, handles);
    let any = false;
    for (const [ai, k] of [
      [0, 0],
      [1, 2],
    ] as const) {
      if (caught[ai]) continue;
      const shift = roundTo(g.aabb[k], magnet.grid) - g.aabb[k];
      pos[k] += shift;
      any = true;
    }
    if (!surfaced && magnet.surface === false) {
      pos[1] += roundTo(g.aabb[1], magnet.grid) - g.aabb[1];
      pos[1] = Math.max(0, pos[1]);
    }
    if (any && kind === "free") kind = "grid";
  }
  return { transform: { pos, yaw: yaw0, tilt, scale }, kind };
}

/** a - b, in the range (-180, 180]. */
function angDiffSigned(a: number, b: number): number {
  const d = mod360(a - b);
  return d > 180 ? d - 360 : d;
}
