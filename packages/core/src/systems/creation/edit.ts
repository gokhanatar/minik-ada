import type { Creation, CreationPartTuple, PartExtra, SaveRoot, SocketEdge } from "@minik/schema";
import { reject, type Ctx, type Reject } from "../../commands/types";
import { creationIndex, defOfRef, socketCompat } from "./defs";
import { boundsIssue, partGeom, socketsMate, type PartGeom } from "./geom";
import { canonCreation, graphFor, storeGraph, xfIssue, xfOf } from "./model";
import { statusOf, summarize, updateGraph, type SupportGraph } from "./support";

/**
 * Shared editing pipeline: new part list -> geometry + bounds check -> geometric revalidation of
 * socket edges -> incremental support -> support requirement for candidate parts.
 * A candidate (added/moved) part cannot be left unsupported (an invalid candidate is not written to state, plan §4.3);
 * other parts may be left unsupported (purple ghost after delete/move, docs/15 §3.8.4).
 */

export interface EditSpec {
  parts: CreationPartTuple[];
  extra: Record<string, PartExtra>;
  /** Proposed socket edges (may be non-canonical). */
  edges: SocketEdge[];
  changed: number[];
  removed: number[];
  mustSupport: number[];
  /** Edges that must be valid (snap connection); rejected if they fail. */
  required?: SocketEdge[];
  nextPid?: number;
}

export interface EditOk {
  creation: Creation;
  /** Old edges dropped because geometry changed (the inverse command adds them back). */
  dropped: SocketEdge[];
  graph: SupportGraph;
}

export function canonEdge(e: SocketEdge): SocketEdge {
  return e[0] < e[2] || (e[0] === e[2] && e[1] <= e[3]) ? [e[0], e[1], e[2], e[3]] : [e[2], e[3], e[0], e[1]];
}
const ek = (e: SocketEdge) => `${e[0]}:${e[1]}:${e[2]}:${e[3]}`;
export const sortEdges = (es: SocketEdge[]): SocketEdge[] => [...es].sort((a, b) => a[0] - b[0] || a[1] - b[1] || a[2] - b[2] || a[3] - b[3]);

export function runEdit(root: SaveRoot, ctx: Ctx, c: Creation, spec: EditSpec): EditOk | Reject {
  const byId = creationIndex(root);
  const g0 = graphFor(root, ctx.content, c, byId);
  const byPid = new Map(spec.parts.map((t) => [t[0], t]));
  if (byPid.size !== spec.parts.length) return reject("duplicate_pid");
  const changedGeoms: PartGeom[] = [];
  for (const pid of spec.changed) {
    const t = byPid.get(pid);
    if (!t) return reject("unknown_pid", String(pid));
    const def = defOfRef(root, ctx.content, t[1], t[14], byId);
    if (!def) return reject("unknown_module", String(-t[1]));
    const bad = xfIssue(def, xfOf(t));
    if (bad) return reject("INVALID_INPUT", bad, String(pid));
    const g = partGeom(pid, def, xfOf(t), spec.extra[String(pid)]?.handles);
    const out = boundsIssue(g, c.box);
    if (out) return reject(out === "IN_TERRAIN" ? "INTERSECTING" : "OUTSIDE_ISLAND", out, String(pid));
    changedGeoms.push(g);
  }
  const geomOf = (pid: number): PartGeom | undefined => changedGeoms.find((g) => g.pid === pid) ?? (spec.removed.includes(pid) ? undefined : g0.geoms.get(pid));

  // Socket edges: edges touching a changed endpoint, or new ones, are revalidated geometrically.
  const table = socketCompat(ctx.content);
  const changed = new Set(spec.changed);
  const old = new Set(c.edges.map(ek));
  const required = new Set((spec.required ?? []).map((e) => ek(canonEdge(e))));
  const proposed = sortEdges([...new Map(spec.edges.map((e) => canonEdge(e)).map((e) => [ek(e), e])).values()]);
  // Existing unchanged edges fill capacity first, then new ones.
  proposed.sort((a, b) => Number(!old.has(ek(a))) - Number(!old.has(ek(b))));
  const used = new Map<string, number>();
  const kept: SocketEdge[] = [];
  const dropped: SocketEdge[] = [];
  for (const e of proposed) {
    const key = ek(e);
    const ga = byPid.has(e[0]) ? geomOf(e[0]) : undefined;
    const gb = byPid.has(e[2]) ? geomOf(e[2]) : undefined;
    let ok = !!ga && !!gb && e[0] !== e[2];
    if (ok && (changed.has(e[0]) || changed.has(e[2]) || !old.has(key))) ok = socketsMate(table, ga!.sockets[e[1]], gb!.sockets[e[3]]);
    if (ok) {
      for (const [p, s, g] of [
        [e[0], e[1], ga!],
        [e[2], e[3], gb!],
      ] as const) {
        const u = `${p}:${s}`;
        const n = (used.get(u) ?? 0) + 1;
        if (n > (g.sockets[s]?.capacity ?? 1)) ok = false;
      }
    }
    if (ok) {
      used.set(`${e[0]}:${e[1]}`, (used.get(`${e[0]}:${e[1]}`) ?? 0) + 1);
      used.set(`${e[2]}:${e[3]}`, (used.get(`${e[2]}:${e[3]}`) ?? 0) + 1);
      kept.push(e);
    } else if (required.has(key)) {
      return reject("bad_link", key);
    } else if (old.has(key)) dropped.push(e);
  }
  const edges = sortEdges(kept);

  const g1 = updateGraph(g0, spec.removed, changedGeoms, edges);
  for (const pid of spec.mustSupport) {
    const st = statusOf(g1, pid);
    if (st !== "OK") return reject(st, "NO_PATH_TO_GROUND", String(pid));
  }
  const s = summarize(g1);
  const creation = canonCreation({
    ...c,
    nextPid: spec.nextPid ?? c.nextPid,
    parts: spec.parts,
    partExtra: spec.extra,
    edges,
    grounded: s.grounded,
    unsupported: s.unsupported,
    floating: s.floating,
  });
  storeGraph(creation, g1, byId);
  return { creation, dropped: sortEdges(dropped), graph: g1 };
}
