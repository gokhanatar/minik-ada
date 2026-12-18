import { int, PlanBody, type Creation, type CreationPartTuple, type PartExtra, type PlanPartRow, type SaveRoot, type SocketEdge } from "@minik/schema";
import { z } from "zod";
import { reject, type Command, type Ctx, type DomainEvent, type Reject } from "../../commands/types";
import { internId } from "../../shared/id-table";
import { FLAG } from "./defs";
import { canonEdge, runEdit } from "./edit";
import { ABS_MAX_FLAT, ABS_MAX_PARTS, canonCreation, CREATIONS_MAX, EDITOR_BOX, FLAT_FACTOR, isReject, makeHandler, MAX_MOVING, MODULE_DEPTH_MAX, putCreation, withExtra } from "./model";
import { finishedCopy } from "./commands";
import { checkName } from "./naming";

/**
 * Building a creation from a blueprint body (docs/14 §3.18.1 "rebuild", "duplicate"). `blueprint.build`
 * produces this as a derived command (systems do not import each other). Embedded modules are built first
 * as finished creations (from small index to large), then the parent creation. If `finish` is requested
 * (building onto the island) orphan parts are rejected; when building into the editor the creation opens as a draft (with purple ghosts).
 */

const FromPlan = z.object({
  body: PlanBody,
  maxParts: int().min(1).max(ABS_MAX_PARTS),
  tier: z.enum(["easy", "free", "master"]).default("free"),
  finish: z.boolean().default(false),
  box: z.tuple([int().min(16).max(256), int().min(16).max(320), int().min(16).max(256)]).default(EDITOR_BOX),
});
type FromPlan = z.infer<typeof FromPlan>;

interface BodyStats {
  depth: number;
  flat: number;
  moving: number;
}

/** Body structure: indices, module order (references to smaller indices only), depth, inflated count. */
export function planStructureIssue(body: PlanBody): Reject | BodyStats {
  const [, , , , assets, parts, modules, edges, drawings] = body;
  const stats: BodyStats[] = [];
  const check = (rows: readonly PlanPartRow[], es: ReadonlyArray<readonly number[]>, limit: number): Reject | BodyStats => {
    let depth = 1;
    let flat = 0;
    let moving = 0;
    for (const row of rows) {
      const ref = row[0];
      if (ref >= 0) {
        if (ref >= assets.length) return reject("bad_graph", "asset_index");
        flat += 1;
      } else {
        const m = -ref - 1;
        if (m >= limit) return reject("bad_graph", "module_order");
        const s = stats[m]!;
        depth = Math.max(depth, 1 + s.depth);
        flat += s.flat;
        moving += s.moving;
      }
      const extra = row[14];
      if (extra) {
        for (const b of extra[1]) if (b[0] >= assets.length) return reject("bad_graph", "behavior_index");
        if (extra[2] >= drawings.length) return reject("bad_drawing", "index");
        if (extra[1].length > 0) moving += 1;
        if (ref < 0 && (extra[0].length > 0 || extra[1].length > 0)) return reject("bad_graph", "module_extra");
      }
    }
    for (const e of es) if (e[0]! >= rows.length || e[2]! >= rows.length || e[0] === e[2]) return reject("bad_graph", "edge_index");
    return { depth, flat, moving };
  };
  for (let i = 0; i < modules.length; i++) {
    const m = modules[i]!;
    const s = check(m[0], m[1], i);
    if (isReject(s)) return s;
    if (m[0].length === 0) return reject("bad_graph", "empty_module");
    stats.push(s);
  }
  const top = check(parts, edges, modules.length);
  if (isReject(top)) return top;
  if (top.depth > MODULE_DEPTH_MAX) return reject("over_budget", "module_depth");
  if (top.flat > ABS_MAX_FLAT) return reject("over_budget", "flat");
  if (top.moving > MAX_MOVING) return reject("over_budget", "moving");
  for (const d of drawings) if (d.join("").length > 4096 || !/^[A-Za-z0-9+/_=-]*$/.test(d.join(""))) return reject("bad_drawing", "data");
  return top;
}

function insertCreation(root: SaveRoot, c: Creation): SaveRoot {
  const list = [...root.creations];
  let i = list.length;
  while (i > 0 && list[i - 1]!.id > c.id) i--;
  list.splice(i, 0, c);
  return { ...root, creations: list };
}

function build(root0: SaveRoot, p: FromPlan, ctx: Ctx): { root: SaveRoot; created: number[]; events: DomainEvent[] } | Reject {
  const [, , name, emblem, assets, parts, modules, edges, drawings, derivedFrom] = p.body;
  const st = planStructureIssue(p.body);
  if (isReject(st)) return st;
  if (parts.length === 0) return reject("empty");
  if (parts.length > p.maxParts) return reject("over_budget", String(p.maxParts));
  if (st.flat > Math.min(FLAT_FACTOR * p.maxParts, ABS_MAX_FLAT)) return reject("over_budget", "flat");
  if (root0.creations.length + modules.length + 1 > CREATIONS_MAX) return reject("creations_full");

  let r = root0;
  const created: number[] = [];
  const events: DomainEvent[] = [];
  const moduleIds: number[] = [];

  const one = (rows: readonly PlanPartRow[], es: ReadonlyArray<readonly [number, number, number, number]>, isRoot: boolean): Reject | Creation => {
    const id = r.meta.nextUid;
    r = { ...r, meta: { ...r.meta, nextUid: id + 1 } };
    const tuples: CreationPartTuple[] = [];
    let extra: Record<string, PartExtra> = {};
    rows.forEach((row, i) => {
      const pid = i + 1;
      let ref: number;
      if (row[0] >= 0) {
        const it = internId(r, assets[row[0]]![0]);
        r = it.root;
        ref = it.ix;
      } else ref = -moduleIds[-row[0] - 1]!;
      const x = row[14];
      let flags = row[13] & (FLAG.legacy | FLAG.placeholder);
      if (x) {
        const e: PartExtra = {};
        if (x[0].length > 0) e.handles = Object.fromEntries(x[0]);
        if (x[1].length > 0) {
          e.behaviors = x[1].map(([a, trig, params]) => {
            const it = internId(r, assets[a]![0]);
            r = it.root;
            return { defIx: it.ix, trigger: trig === 1 ? "tap" : "always", params: Object.fromEntries(params) };
          });
          flags |= FLAG.moving;
        }
        if (x[3]) e.pattern = { kind: x[3][0], ch: x[3][1], color: x[3][2], size: x[3][3], angle: x[3][4] };
        if (x[2] >= 0) {
          const data = drawings[x[2]]!.join("");
          const d = r.drawings.find((dr) => dr.data === data);
          if (d) e.drawingId = d.id;
        }
        extra = withExtra(extra, pid, e);
      }
      tuples.push([pid, ref, row[1], row[2], row[3], row[4], row[5], row[6], row[7], row[8], row[9], row[10], row[11], row[12], flags]);
    });
    const meta: Record<string, unknown> = {};
    if (isRoot) {
      if (name !== null) {
        const chk = checkName(name, ctx.content);
        if (chk.ok) {
          meta["name"] = chk.name;
          meta["nameStatus"] = "local_ok";
        } else meta["nameStatus"] = "local_blocked";
      }
      if (emblem && emblem.every((e) => e.startsWith("emb."))) {
        meta["emblem"] = emblem.map((e) => {
          const it = internId(r, e);
          r = it.root;
          return it.ix;
        });
      }
      if (derivedFrom) {
        const it = internId(r, derivedFrom);
        r = it.root;
        meta["fromAsset"] = it.ix;
      }
    }
    const base = canonCreation({
      id,
      rev: 0,
      nameStatus: "local_ok",
      ...meta,
      visibility: "private",
      publish: null,
      state: "draft",
      tier: p.tier,
      maxParts: isRoot ? p.maxParts : Math.min(ABS_MAX_PARTS, Math.max(p.maxParts, rows.length)),
      box: p.box,
      nextPid: rows.length + 1,
      parts: [],
      partExtra: {},
      edges: [],
      grounded: [],
      unsupported: [],
      floating: [],
      createdAtPlayMs: ctx.now,
    });
    r = insertCreation(r, base);
    const ix = r.creations.findIndex((c) => c.id === id);
    const mapped: SocketEdge[] = es.map((e) => canonEdge([e[0] + 1, e[1], e[2] + 1, e[3]]));
    const pids = tuples.map((t) => t[0]);
    // An invalid socket edge is silently dropped and contact is recomputed (docs/15 §3.13 case 17).
    const res = runEdit(r, ctx, base, { parts: tuples, extra, edges: mapped, changed: pids, removed: [], mustSupport: [] });
    if (isReject(res)) return res;
    let c = res.creation;
    const orphans = c.unsupported.length + c.floating.length;
    if (!isRoot || p.finish) {
      if (orphans > 0) return reject(isRoot ? "UNSUPPORTED" : "module_unsupported", ...[...c.unsupported, ...c.floating].map(String));
      r = putCreation(r, ix, c);
      c = finishedCopy(r, ctx, c, 1);
    }
    r = putCreation(r, ix, c);
    created.push(id);
    events.push({ type: "creation.created", data: { creation: id } });
    return c;
  };

  for (const m of modules) {
    const c = one(m[0], m[1], false);
    if (isReject(c)) return c;
    moduleIds.push(c.id);
  }
  const top = one(parts, edges, true);
  if (isReject(top)) return top;
  if (p.finish) events.push({ type: "creation.readyToPlace", data: { creation: top.id } });
  return { root: r, created, events };
}

export const creationFromPlan = makeHandler({
  type: "creation.fromPlan",
  schema: FromPlan,
  labelKey: "undo.creation.fromPlan",
  stack: "editor",
  plan(root, p, ctx) {
    const res = build(root, p, ctx);
    if (isReject(res)) return res;
    const inverse: Command[] = [...res.created].reverse().map((id) => ({ type: "creation.delete", payload: { creation: id, mode: "undo" } }));
    return { root: res.root, events: res.events, inverse };
  },
});

