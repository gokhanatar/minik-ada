import type { Creation, CreationPartTuple, PartExtra, SaveRoot, Spatial } from "@minik/schema";
import type { ZodType } from "zod";
import type { Applied, CommandHandler, Ctx, Reject, UndoStack } from "../../commands/types";
import type { ContentLookup } from "../../ports";
import { creationIndex, defOfRef, FLAG, type PartDef } from "./defs";
import { partGeom, type PartGeom, type PartXf } from "./geom";
import { buildGraph, type SupportGraph } from "./support";

/** Creation record helpers: canonical key order, graph cache, command skeleton. */

export const EDITOR_BOX: [number, number, number] = [128, 192, 128];
export const MAX_MOVING = 8;
export const MODULE_DEPTH_MAX = 3;
export const FLAT_FACTOR = 4;
export const ABS_MAX_PARTS = 300;
export const ABS_MAX_FLAT = 1200;
export const CREATIONS_MAX = 1000;
export const NAME_MAX_GRAPHEMES = 24;

/** Field indices of a part record. */
export const T = { pid: 0, ref: 1, x: 2, y: 3, z: 4, yaw: 5, tilt: 6, sx: 7, sy: 8, sz: 9, c0: 10, c1: 11, c2: 12, group: 13, flags: 14 } as const;

export const isReject = (x: unknown): x is Reject => typeof x === "object" && x !== null && (x as Reject).ok === false;

export function findCreation(root: SaveRoot, id: number): { c: Creation; ix: number } | undefined {
  const ix = root.creations.findIndex((c) => c.id === id);
  return ix < 0 ? undefined : { c: root.creations[ix]!, ix };
}

export function putCreation(root: SaveRoot, ix: number, c: Creation): SaveRoot {
  return { ...root, creations: root.creations.map((x, i) => (i === ix ? c : x)) };
}

const CREATION_KEYS = [
  "id",
  "rev",
  "name",
  "emblem",
  "emblemPaint",
  "nameStatus",
  "visibility",
  "publish",
  "state",
  "tier",
  "maxParts",
  "box",
  "nextPid",
  "parts",
  "partExtra",
  "edges",
  "grounded",
  "unsupported",
  "floating",
  "space",
  "bakedHash",
  "fromAsset",
  "createdAtPlayMs",
] as const;

/** Rebuilds in schema declaration order (byte-identical save, docs/39 §3.2.1); undefined fields are not written. */
export function canonCreation(c: Creation | Record<string, unknown>): Creation {
  const src = c as Record<string, unknown>;
  const out: Record<string, unknown> = {};
  for (const k of CREATION_KEYS) if (src[k] !== undefined) out[k] = src[k];
  for (const k of Object.keys(src).sort()) if (!(k in out) && src[k] !== undefined && !(CREATION_KEYS as readonly string[]).includes(k)) out[k] = src[k];
  return out as Creation;
}

const sortedMap = (m: Readonly<Record<string, number>>): Record<string, number> => {
  const out: Record<string, number> = {};
  for (const k of Object.keys(m).sort()) out[k] = m[k]!;
  return out;
};

/** Canonical form of a part attachment; undefined if empty. */
export function canonExtra(e: PartExtra | undefined): PartExtra | undefined {
  if (!e) return undefined;
  const out: Record<string, unknown> = {};
  if (e.handles && Object.keys(e.handles).length > 0) out["handles"] = sortedMap(e.handles);
  if (e.behaviors && e.behaviors.length > 0) {
    out["behaviors"] = [...e.behaviors].sort((a, b) => a.defIx - b.defIx).map((b) => ({ defIx: b.defIx, trigger: b.trigger, params: sortedMap(b.params) }));
  }
  if (e.drawingId !== undefined) out["drawingId"] = e.drawingId;
  if (e.pattern) out["pattern"] = { kind: e.pattern.kind, ch: e.pattern.ch, color: e.pattern.color, size: e.pattern.size, angle: e.pattern.angle };
  return Object.keys(out).length > 0 ? (out as PartExtra) : undefined;
}

export function withExtra(extra: Readonly<Record<string, PartExtra>>, pid: number, e: PartExtra | undefined): Record<string, PartExtra> {
  const out: Record<string, PartExtra> = {};
  for (const [k, v] of Object.entries(extra)) if (k !== String(pid)) out[k] = v;
  const c = canonExtra(e);
  if (c) out[String(pid)] = c;
  return out;
}

export const xfOf = (t: CreationPartTuple): PartXf => ({ pos: [t[2], t[3], t[4]], yaw: t[5], tilt: t[6], scale: [t[7], t[8], t[9]] });

export function sortParts(parts: CreationPartTuple[]): CreationPartTuple[] {
  return [...parts].sort((a, b) => a[0] - b[0]);
}

export function geomOfTuple(root: SaveRoot, content: ContentLookup, t: CreationPartTuple, extra: Readonly<Record<string, PartExtra>>, byId: Map<number, Creation>): PartGeom | null {
  const def = defOfRef(root, content, t[1], t[14], byId);
  return def ? partGeom(t[0], def, xfOf(t), extra[String(t[0])]?.handles) : null;
}

interface Entry {
  graph: SupportGraph;
  extra: object;
  edges: object;
  mods: Array<[number, Spatial | undefined]>;
}
const graphCache = new WeakMap<object, Entry>();

export const moduleIds = (c: Creation): number[] => [...new Set(c.parts.filter((t) => t[1] < 0).map((t) => -t[1]))].sort((a, b) => a - b);

export function storeGraph(c: Creation, g: SupportGraph, byId: Map<number, Creation>): void {
  graphCache.set(c.parts, { graph: g, extra: c.partExtra, edges: c.edges, mods: moduleIds(c).map((id) => [id, byId.get(id)?.space]) });
}

/** Support graph of the creation (derived, never saved); built in full if not in the cache. */
export function graphFor(root: SaveRoot, content: ContentLookup, c: Creation, byId: Map<number, Creation> = creationIndex(root)): SupportGraph {
  const e = graphCache.get(c.parts);
  if (e && e.extra === c.partExtra && e.edges === c.edges && e.mods.every(([id, sp]) => byId.get(id)?.space === sp)) return e.graph;
  const geoms: PartGeom[] = [];
  for (const t of c.parts) {
    const g = geomOfTuple(root, content, t, c.partExtra, byId);
    if (g) geoms.push(g);
  }
  const graph = buildGraph(geoms, c.edges);
  storeGraph(c, graph, byId);
  return graph;
}

/** Edit that does not change geometry: the old graph is carried over to the new record. */
export function carryGraph(root: SaveRoot, content: ContentLookup, from: Creation, to: Creation): void {
  const byId = creationIndex(root);
  storeGraph(to, graphFor(root, content, from, byId), byId);
}

/** Numeric check of a transform (docs/15 §3.4.2 step 0). */
export function xfIssue(def: PartDef, xf: PartXf): string | null {
  if (xf.yaw % def.step !== 0) return "bad_yaw";
  if (xf.tilt !== 0 && !def.tiltable) return "bad_tilt";
  const [a, b, c] = xf.scale;
  if (def.scaleClass === "FIXED" && (a !== 4 || b !== 4 || c !== 4)) return "scale_fixed";
  if (def.scaleClass === "LIMITED" && (a !== b || b !== c || a < 3 || a > 6)) return "scale_limited";
  return null;
}

/** Inflated part count: a module instance counts as many as its inner parts (docs/14 §3.15). */
export function flatCount(c: Creation, byId: Map<number, Creation>, depth = 0): number {
  if (depth > MODULE_DEPTH_MAX + 1) return Infinity;
  let n = 0;
  for (const t of c.parts) {
    if (t[1] < 0) {
      const m = byId.get(-t[1]);
      n += m ? flatCount(m, byId, depth + 1) : 1;
    } else n += 1;
  }
  return n;
}

/** Moving part count (including inside modules; performance limit 8). */
export function movingCount(c: Creation, byId: Map<number, Creation>, depth = 0): number {
  if (depth > MODULE_DEPTH_MAX + 1) return Infinity;
  let n = 0;
  for (const t of c.parts) {
    if (t[1] < 0) {
      const m = byId.get(-t[1]);
      if (m) n += movingCount(m, byId, depth + 1);
    } else if (t[14] & FLAG.moving) n += 1;
  }
  return n;
}

/** Command skeleton: `plan` runs once in validate, and the result is carried to apply for the same payload object. */
export function makeHandler<P extends object>(spec: {
  type: string;
  schema: ZodType<P>;
  labelKey: string;
  stack?: UndoStack;
  undoable?: boolean;
  plan: (root: SaveRoot, p: P, ctx: Ctx) => Applied | Reject;
}): CommandHandler<P> {
  const memo = new WeakMap<object, { root: SaveRoot; out: Applied }>();
  const h: CommandHandler<P> = {
    type: spec.type,
    schema: spec.schema,
    undoable: spec.undoable ?? true,
    important: false,
    labelKey: spec.labelKey,
    validate(root, p, ctx) {
      const out = spec.plan(root, p, ctx);
      if (isReject(out)) return out;
      memo.set(p, { root, out });
      return null;
    },
    apply(root, p, ctx) {
      const m = memo.get(p);
      if (m && m.root === root) {
        memo.delete(p);
        return m.out;
      }
      const out = spec.plan(root, p, ctx);
      if (isReject(out)) throw new Error(`${spec.type}: ${out.code}`);
      return out;
    },
  };
  if (spec.stack) h.stack = spec.stack;
  return h;
}
