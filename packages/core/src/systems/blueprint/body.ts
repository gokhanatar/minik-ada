import type { Creation, CreationPartTuple, PlanBody, PlanPartRow, SaveRoot, SocketEdge } from "@minik/schema";
import type { ContentLookup } from "../../ports";
import { encodePayload } from "../../save/codec";
import { sha256, toHex } from "../../save/hash";

/**
 * Creation -> portable blueprint body (docs/14 §3.18.2). Canonical: parts in (y, z, x, ID, ...)
 * order, groups renumbered by first appearance, modules laid out children-first (post-order),
 * the asset table in first-appearance order. Same creation -> same bytes; decode -> build -> encode
 * is byte-identical (for parts with equal keys the final tiebreaker is pid; on build, pid is body order).
 * Lock/hidden flags are reset in shared code; legacy/placeholder flags are preserved.
 */

export const FORMAT_VER = 1;
const KEEP_FLAGS = 8 | 16;

interface CanonRow {
  key: string;
  /** Asset ID (empty for modules) and module key (hash of the child module). */
  id: string;
  mod: string | null;
  t: CreationPartTuple;
  handles: Array<[string, number]>;
  behaviors: Array<[string, number, Array<[string, number]>]>;
  drawing: string | null;
  pattern: [number, number, number, number, number] | null;
}

interface CanonBody {
  rows: CanonRow[];
  edges: SocketEdge[];
  hash: string;
  modules: string[];
}

const pad = (n: number, w = 6) => String(n + 100000).padStart(w, "0");

function defVer(content: ContentLookup, id: string): number {
  return content.get<{ ver?: number }>(id)?.ver ?? 1;
}

export interface BodyContext {
  root: SaveRoot;
  content: ContentLookup;
  byId: Map<number, Creation>;
  memo: Map<number, CanonBody>;
}

function canonBody(ctx: BodyContext, c: Creation, depth: number): CanonBody | null {
  const hit = ctx.memo.get(c.id);
  if (hit) return hit;
  if (depth > 4) return null;
  const rows: CanonRow[] = [];
  for (const t of c.parts) {
    let id = "";
    let mod: string | null = null;
    if (t[1] < 0) {
      const m = ctx.byId.get(-t[1]);
      const mb = m ? canonBody(ctx, m, depth + 1) : null;
      if (!mb) return null;
      mod = mb.hash;
    } else id = ctx.root.idTable[t[1]] ?? "";
    const e = c.partExtra[String(t[0])];
    const handles = Object.entries(e?.handles ?? {}).sort((a, b) => (a[0] < b[0] ? -1 : a[0] > b[0] ? 1 : 0));
    const behaviors = (e?.behaviors ?? []).map((b) => [ctx.root.idTable[b.defIx] ?? "", b.trigger === "tap" ? 1 : 0, Object.entries(b.params).sort((x, y) => (x[0] < y[0] ? -1 : 1))] as [string, number, Array<[string, number]>]);
    behaviors.sort((a, b) => (a[0] < b[0] ? -1 : a[0] > b[0] ? 1 : 0));
    const drawing = e?.drawingId !== undefined ? (ctx.root.drawings.find((d) => d.id === e.drawingId)?.data ?? null) : null;
    const pt = e?.pattern;
    const pattern: CanonRow["pattern"] = pt ? [pt.kind, pt.ch, pt.color, pt.size, pt.angle] : null;
    const extraKey = JSON.stringify(pattern ? [handles, behaviors, drawing, pattern] : [handles, behaviors, drawing]);
    const nums = [t[3], t[4], t[2]].map((v) => pad(v)).join(",");
    const rest = [t[5], t[6], t[7], t[8], t[9], t[10], t[11], t[12], t[14] & KEEP_FLAGS].map((v) => pad(v)).join(",");
    rows.push({ key: `${nums}|${mod === null ? "a" + id : "m" + mod}|${rest}|${extraKey}`, id, mod, t, handles, behaviors, drawing, pattern });
  }
  rows.sort((a, b) => (a.key < b.key ? -1 : a.key > b.key ? 1 : a.t[0] - b.t[0]));
  const ixOf = new Map(rows.map((r, i) => [r.t[0], i]));
  const edges: SocketEdge[] = [];
  for (const e of c.edges) {
    const a = ixOf.get(e[0]);
    const b = ixOf.get(e[2]);
    if (a === undefined || b === undefined) continue;
    edges.push(a < b || (a === b && e[1] <= e[3]) ? [a, e[1], b, e[3]] : [b, e[3], a, e[1]]);
  }
  edges.sort((x, y) => x[0] - y[0] || x[1] - y[1] || x[2] - y[2] || x[3] - y[3]);
  const groups = new Map<number, number>();
  for (const r of rows) if (r.t[13] !== 0 && !groups.has(r.t[13])) groups.set(r.t[13], groups.size + 1);
  const sig = rows.map((r) => [r.key, r.t[13] === 0 ? 0 : groups.get(r.t[13])!]);
  const modules = [...new Set(rows.filter((r) => r.mod !== null).map((r) => r.mod!))];
  const hash = toHex(sha256(encodePayload([sig, edges]))).slice(0, 32);
  const out: CanonBody = { rows, edges, hash, modules };
  ctx.memo.set(c.id, out);
  return out;
}

/** Blueprint body of the creation; null for an unresolvable module or excessive depth. */
export function creationToBody(root: SaveRoot, content: ContentLookup, c: Creation): PlanBody | null {
  const byId = new Map(root.creations.map((x) => [x.id, x]));
  const ctx: BodyContext = { root, content, byId, memo: new Map() };
  const top = canonBody(ctx, c, 0);
  if (!top) return null;
  const byHash = new Map<string, CanonBody>();
  for (const b of ctx.memo.values()) byHash.set(b.hash, b);
  // Children-first module order: module i references only modules with smaller indices.
  const order: string[] = [];
  const visit = (b: CanonBody) => {
    for (const h of b.modules) {
      if (order.includes(h)) continue;
      visit(byHash.get(h)!);
      order.push(h);
    }
  };
  visit(top);
  const bodies = [top, ...order.map((h) => byHash.get(h)!)];
  const assets: Array<[string, number]> = [];
  const assetIx = new Map<string, number>();
  const asset = (id: string) => {
    let i = assetIx.get(id);
    if (i === undefined) {
      i = assets.length;
      assetIx.set(id, i);
      assets.push([id, defVer(content, id)]);
    }
    return i;
  };
  for (const b of bodies) for (const r of b.rows) if (r.mod === null) asset(r.id);
  for (const b of bodies) for (const r of b.rows) for (const bh of r.behaviors) asset(bh[0]);
  const drawings: string[][] = [];
  const drawIx = new Map<string, number>();
  for (const b of bodies) {
    for (const r of b.rows) {
      if (r.drawing === null || drawIx.has(r.drawing) || drawings.length >= 8) continue;
      drawIx.set(r.drawing, drawings.length);
      const chunks: string[] = [];
      for (let i = 0; i < r.drawing.length; i += 256) chunks.push(r.drawing.slice(i, i + 256));
      drawings.push(chunks);
    }
  }
  const toRows = (b: CanonBody): PlanPartRow[] => {
    const groups = new Map<number, number>();
    return b.rows.map((r) => {
      const t = r.t;
      const g = t[13] === 0 ? 0 : (groups.get(t[13]) ?? groups.set(t[13], groups.size + 1).get(t[13])!);
      const ref = r.mod === null ? assetIx.get(r.id)! : -(order.indexOf(r.mod) + 1);
      const row: PlanPartRow = [ref, t[2], t[3], t[4], t[5], t[6], t[7], t[8], t[9], t[10], t[11], t[12], g, t[14] & KEEP_FLAGS];
      const d = r.drawing === null ? -1 : (drawIx.get(r.drawing) ?? -1);
      if (r.handles.length > 0 || r.behaviors.length > 0 || d >= 0 || r.pattern) {
        const beh = r.behaviors.map(([id, trig, params]) => [assetIx.get(id)!, trig, params] as [number, number, Array<[string, number]>]);
        row[14] = r.pattern ? [r.handles, beh, d, r.pattern] : [r.handles, beh, d];
      }
      return row;
    });
  };
  const emblem = c.emblem ? (c.emblem.map((i) => root.idTable[i] ?? "") as [string, string, string]) : null;
  return [
    FORMAT_VER,
    root.meta.contentVersion,
    c.name !== undefined && c.nameStatus === "local_ok" ? c.name : null,
    emblem && emblem.every((e) => e.length > 0) ? emblem : null,
    assets,
    toRows(top),
    order.map((h) => [toRows(byHash.get(h)!), byHash.get(h)!.edges] as [PlanPartRow[], SocketEdge[]]),
    top.edges,
    drawings,
    c.fromAsset !== undefined ? (root.idTable[c.fromAsset] ?? null) : null,
  ];
}

/** Content hash: assets + parts + modules + edges + drawings (excluding name/emblem), first 16 bytes of SHA-256. */
export function bodyHash(body: PlanBody): string {
  return toHex(sha256(encodePayload([body[4], body[5], body[6], body[7], body[8]]))).slice(0, 32);
}

/** All rows in the body (modules included). */
export function allRows(body: PlanBody): PlanPartRow[] {
  return [...body[5], ...body[6].flatMap((m) => m[0])];
}
