import { ColorIx, ContentId, Creation, CreationPartTuple, Deg, int, NameStatus, PartExtra, ScaleQ, SocketEdge, Spatial, Tilt, U, Uid, type SaveRoot } from "@minik/schema";
import { z } from "zod";
import { reject, type Applied, type Command, type Ctx, type DomainEvent, type Reject, type UndoStack } from "../../commands/types";
import { freeTextAllowed } from "../../shared/child-mode";
import { internId } from "../../shared/id-table";
import { capTrash } from "../../shared/trash";
import { isPickerPair, parsePickerText, pickerPool, pickerText } from "../../shared/word-picker";
import { finishRewards } from "./rewards";
import { creationIndex, defOfRef, FLAG, moduleDef, partDef, type PartDef } from "./defs";
import { canonEdge, runEdit, sortEdges } from "./edit";
import { partGeom } from "./geom";
import {
  ABS_MAX_FLAT,
  ABS_MAX_PARTS,
  canonCreation,
  carryGraph,
  CREATIONS_MAX,
  EDITOR_BOX,
  findCreation,
  FLAT_FACTOR,
  flatCount,
  graphFor,
  isReject,
  makeHandler,
  MAX_MOVING,
  MODULE_DEPTH_MAX,
  movingCount,
  putCreation,
  sortParts,
  withExtra,
  xfOf,
} from "./model";
import { embedIssue, moduleDepth, usersOf } from "./modules";
import { MOTION_PARAM, MOTION_TRIGGER, motionKindOf } from "./motion";
import { checkName } from "./naming";
import { bakedHashOf, creationSpace } from "./space";
import { buildGraph, summarize } from "./support";

/**
 * Creation Editor commands (docs/14 §3.20, docs/46 §3.7 `creation`). All are on the `editor` undo
 * stack, atomic and have inverse commands. Editing happens only in a draft (opened with `reopen`).
 * `mode: "undo"` is used only on the inverse command path (no support requirement or budget check:
 * undo is never refused, docs/14 §3.20).
 */

const EDITOR: UndoStack = "editor";
const Pid = int().min(1).max(65535);
const Sock = int().min(0).max(31);
const Vec = z.tuple([U, U, U]);
const Scale3 = z.tuple([ScaleQ, ScaleQ, ScaleQ]);
const Colors = z.tuple([ColorIx, ColorIx, ColorIx]);
const ParamKey = z.string().regex(/^[A-Za-z][A-Za-z0-9_]{0,15}$/);
const Mode = z.enum(["normal", "undo"]).default("normal");
const Move = z.tuple([Pid, U, U, U, Deg, Tilt, ScaleQ, ScaleQ, ScaleQ]);
type Move = z.infer<typeof Move>;

const ev = (type: string, data: unknown): DomainEvent => ({ type, data });
const cmd = (type: string, payload: unknown): Command => ({ type, payload });
const ok = (root: SaveRoot, events: DomainEvent[], inverse: Command[], derived?: Command[]): Applied => (derived ? { root, events, inverse, derived } : { root, events, inverse });

function editable(root: SaveRoot, id: number) {
  const f = findCreation(root, id);
  if (!f) return reject("unknown_creation", String(id));
  if (f.c.state !== "draft") return reject("not_draft", String(id));
  return f;
}

function pidsExist(c: Creation, pids: readonly number[]): Reject | null {
  if (new Set(pids).size !== pids.length) return reject("duplicate_pid");
  const have = new Set(c.parts.map((t) => t[0]));
  for (const p of pids) if (!have.has(p)) return reject("unknown_pid", String(p));
  return null;
}

function partBudget(c: Creation, adding: number): Reject | null {
  if (c.parts.length + adding > Math.min(c.maxParts, ABS_MAX_PARTS)) return reject("budget_full", String(c.maxParts));
  return null;
}

function flatBudget(c: Creation, byId: Map<number, Creation>, adding: number): Reject | null {
  const max = Math.min(FLAT_FACTOR * c.maxParts, ABS_MAX_FLAT);
  if (flatCount(c, byId) + adding > max) return reject("flat_budget_full", String(max));
  return null;
}

const maxGroup = (c: Creation) => c.parts.reduce((m, t) => Math.max(m, t[13]), 0);

// --- creation.create ---------------------------------------------------------------

const Create = z.object({
  maxParts: int().min(1).max(ABS_MAX_PARTS),
  tier: z.enum(["easy", "free", "master"]).default("free"),
  box: z.tuple([int().min(16).max(256), int().min(16).max(320), int().min(16).max(256)]).default(EDITOR_BOX),
  mode: Mode,
  record: Creation.optional(),
});

function insertCreation(root: SaveRoot, c: Creation): SaveRoot {
  const list = [...root.creations];
  let i = list.length;
  while (i > 0 && list[i - 1]!.id > c.id) i--;
  list.splice(i, 0, c);
  return { ...root, creations: list };
}

export const creationCreate = makeHandler({
  type: "creation.create",
  schema: Create,
  labelKey: "undo.creation.create",
  stack: EDITOR,
  plan(root, p, ctx) {
    if (root.creations.length >= CREATIONS_MAX) return reject("creations_full");
    if (p.mode === "undo") {
      if (!p.record) return reject("bad_payload", "record");
      if (root.creations.some((c) => c.id === p.record!.id)) return reject("duplicate_creation");
      const c = canonCreation(p.record);
      return ok(insertCreation(root, c), [ev("creation.created", { creation: c.id })], [cmd("creation.delete", { creation: c.id, mode: "undo" })]);
    }
    const id = root.meta.nextUid;
    const c = canonCreation({
      id,
      rev: 0,
      nameStatus: "local_ok",
      visibility: "private",
      publish: null,
      state: "draft",
      tier: p.tier,
      maxParts: p.maxParts,
      box: p.box,
      nextPid: 1,
      parts: [],
      partExtra: {},
      edges: [],
      grounded: [],
      unsupported: [],
      floating: [],
      createdAtPlayMs: ctx.now,
    });
    const r = insertCreation({ ...root, meta: { ...root.meta, nextUid: id + 1 } }, c);
    return ok(r, [ev("creation.created", { creation: id })], [cmd("creation.delete", { creation: id, mode: "undo" })]);
  },
});

// --- creation.addPart --------------------------------------------------------------

const AddPart = z.object({
  creation: Uid,
  ref: ContentId.optional(),
  module: Uid.optional(),
  pos: Vec,
  yaw: Deg,
  tilt: Tilt.default(0),
  scale: Scale3.default([4, 4, 4]),
  colors: Colors.optional(),
  group: int().min(0).max(65535).default(0),
  /** Socket pair found by snap: [own socket, target pid, target socket]. */
  link: z.tuple([Sock, Pid, Sock]).optional(),
});

export const creationAddPart = makeHandler({
  type: "creation.addPart",
  schema: AddPart,
  labelKey: "undo.creation.addPart",
  stack: EDITOR,
  plan(root, p, ctx) {
    const f = editable(root, p.creation);
    if (isReject(f)) return f;
    const { c, ix } = f;
    if ((p.ref === undefined) === (p.module === undefined)) return reject("bad_payload", "ref_or_module");
    const byId = creationIndex(root);
    const budget = partBudget(c, 1);
    if (budget) return budget;
    let r = root;
    let ref: number;
    let def: PartDef | null;
    let flat = 1;
    if (p.module !== undefined) {
      const issue = embedIssue(byId, c.id, p.module);
      if (issue) return reject(issue, String(p.module));
      const m = byId.get(p.module)!;
      def = moduleDef(m);
      ref = -p.module;
      flat = flatCount(m, byId);
      if (movingCount(c, byId) + movingCount(m, byId) > MAX_MOVING) return reject("moving_full", String(MAX_MOVING));
    } else {
      def = partDef(ctx.content, p.ref!);
      if (!def) return reject("unknown_ref", p.ref!);
      const it = internId(r, p.ref!);
      r = it.root;
      ref = it.ix;
    }
    if (!def) return reject("unknown_module");
    const fb = flatBudget(c, byId, flat);
    if (fb) return fb;
    const pid = c.nextPid;
    if (pid > 65535) return reject("pid_exhausted");
    const dc = def.defaultColors;
    const col = p.colors ?? [dc[0] ?? 0, dc[1] ?? 0, dc[2] ?? 0];
    const tuple: CreationPartTuple = [pid, ref, p.pos[0], p.pos[1], p.pos[2], p.yaw, p.tilt, p.scale[0], p.scale[1], p.scale[2], col[0], col[1], col[2], p.group, 0];
    const link: SocketEdge[] = p.link ? [canonEdge([pid, p.link[0], p.link[1], p.link[2]])] : [];
    const res = runEdit(r, ctx, c, { parts: [...c.parts, tuple], extra: c.partExtra, edges: [...c.edges, ...link], changed: [pid], removed: [], mustSupport: [pid], required: link, nextPid: pid + 1 });
    if (isReject(res)) return res;
    return ok(putCreation(r, ix, res.creation), [ev("creation.partsChanged", { creation: c.id, added: [pid] })], [cmd("creation.removeParts", { creation: c.id, pids: [pid], nextPid: c.nextPid })]);
  },
});

// --- creation.removeParts / insertParts ----------------------------------------------

const RemoveParts = z.object({ creation: Uid, pids: z.array(Pid).min(1).max(ABS_MAX_PARTS), nextPid: int().min(1).max(65536).optional() });

export const creationRemoveParts = makeHandler({
  type: "creation.removeParts",
  schema: RemoveParts,
  labelKey: "undo.creation.removeParts",
  stack: EDITOR,
  plan(root, p, ctx) {
    const f = editable(root, p.creation);
    if (isReject(f)) return f;
    const { c, ix } = f;
    const bad = pidsExist(c, p.pids);
    if (bad) return bad;
    const rm = new Set(p.pids);
    const keep = c.parts.filter((t) => !rm.has(t[0]));
    if (p.nextPid !== undefined && keep.some((t) => t[0] >= p.nextPid!)) return reject("bad_next_pid");
    const removedParts = c.parts.filter((t) => rm.has(t[0]));
    const removedExtra: Record<string, PartExtra> = {};
    const extra: Record<string, PartExtra> = {};
    for (const [k, v] of Object.entries(c.partExtra)) (rm.has(Number(k)) ? removedExtra : extra)[k] = v;
    const touching = (e: SocketEdge) => rm.has(e[0]) || rm.has(e[2]);
    const res = runEdit(root, ctx, c, { parts: keep, extra, edges: c.edges.filter((e) => !touching(e)), changed: [], removed: p.pids, mustSupport: [], nextPid: p.nextPid ?? c.nextPid });
    if (isReject(res)) return res;
    const orphans = [...res.creation.unsupported, ...res.creation.floating].filter((x) => !c.unsupported.includes(x) && !c.floating.includes(x));
    return ok(
      putCreation(root, ix, res.creation),
      [ev("creation.partsChanged", { creation: c.id, removed: p.pids, orphaned: orphans })],
      [cmd("creation.insertParts", { creation: c.id, parts: removedParts, extra: removedExtra, edges: c.edges.filter(touching), nextPid: c.nextPid })],
    );
  },
});

const InsertParts = z.object({
  creation: Uid,
  parts: z.array(CreationPartTuple).min(1).max(ABS_MAX_PARTS),
  extra: z.record(z.string().regex(/^[1-9][0-9]*$/), PartExtra).default({}),
  edges: z.array(SocketEdge).max(1200).default([]),
  nextPid: int().min(1).max(65536).optional(),
});

/** Inverse command path (inverse of delete) and template paste: puts records back as is. */
export const creationInsertParts = makeHandler({
  type: "creation.insertParts",
  schema: InsertParts,
  labelKey: "undo.creation.insertParts",
  stack: EDITOR,
  plan(root, p, ctx) {
    const f = editable(root, p.creation);
    if (isReject(f)) return f;
    const { c, ix } = f;
    const have = new Set(c.parts.map((t) => t[0]));
    const ids = p.parts.map((t) => t[0]);
    if (new Set(ids).size !== ids.length || ids.some((x) => have.has(x))) return reject("duplicate_pid");
    if (c.parts.length + p.parts.length > ABS_MAX_PARTS) return reject("budget_full", String(ABS_MAX_PARTS));
    for (const k of Object.keys(p.extra)) if (!ids.includes(Number(k))) return reject("bad_extra", k);
    const byId = creationIndex(root);
    for (const t of p.parts) {
      if (t[1] >= 0 && t[1] >= root.idTable.length) return reject("bad_ref", String(t[1]));
      if (t[1] < 0) {
        const issue = embedIssue(byId, c.id, -t[1]);
        if (issue) return reject(issue, String(-t[1]));
      }
    }
    const merged: Creation = { ...c, parts: sortParts([...c.parts, ...p.parts]) };
    if (flatCount(merged, byId) > ABS_MAX_FLAT) return reject("flat_budget_full");
    const extra: Record<string, PartExtra> = { ...c.partExtra };
    for (const [k, v] of Object.entries(p.extra)) Object.assign(extra, withExtra({}, Number(k), v));
    const maxPid = Math.max(...ids);
    const nextPid = p.nextPid ?? Math.max(c.nextPid, maxPid + 1);
    if (nextPid <= maxPid || merged.parts.some((t) => t[0] >= nextPid)) return reject("bad_next_pid");
    const res = runEdit(root, ctx, c, { parts: merged.parts, extra: withExtra(extra, 0, undefined), edges: [...c.edges, ...p.edges], changed: ids, removed: [], mustSupport: [], nextPid });
    if (isReject(res)) return res;
    return ok(putCreation(root, ix, res.creation), [ev("creation.partsChanged", { creation: c.id, added: ids })], [cmd("creation.removeParts", { creation: c.id, pids: ids, nextPid: c.nextPid })]);
  },
});

// --- creation.transformParts ---------------------------------------------------------

const TransformParts = z.object({
  creation: Uid,
  /** Mutlak hedefler: [pid, x, y, z, yaw, tilt, sx, sy, sz]. */
  moves: z.array(Move).min(1).max(ABS_MAX_PARTS),
  link: z.tuple([Pid, Sock, Pid, Sock]).optional(),
  addEdges: z.array(SocketEdge).max(1200).default([]),
  mode: Mode,
});

function applyMoves(c: Creation, moves: readonly Move[]): { parts: CreationPartTuple[]; back: Move[] } {
  const target = new Map(moves.map((m) => [m[0], m]));
  const back: Move[] = [];
  const parts = c.parts.map((t) => {
    const m = target.get(t[0]);
    if (!m) return t;
    back.push([t[0], t[2], t[3], t[4], t[5], t[6], t[7], t[8], t[9]]);
    const n: CreationPartTuple = [...t];
    for (let k = 1; k <= 8; k++) n[k + 1] = m[k]!;
    return n;
  });
  return { parts, back };
}

function moduleXfIssue(c: Creation, moves: readonly Move[]): Reject | null {
  const byPid = new Map(c.parts.map((t) => [t[0], t]));
  for (const m of moves) if (byPid.get(m[0])![1] < 0 && (m[5] !== 0 || m[6] !== 4 || m[7] !== 4 || m[8] !== 4)) return reject("INVALID_INPUT", "module_fixed", String(m[0]));
  return null;
}

export const creationTransformParts = makeHandler({
  type: "creation.transformParts",
  schema: TransformParts,
  labelKey: "undo.creation.transformParts",
  stack: EDITOR,
  plan(root, p, ctx) {
    const f = editable(root, p.creation);
    if (isReject(f)) return f;
    const { c, ix } = f;
    const pids = p.moves.map((m) => m[0]);
    const bad = pidsExist(c, pids) ?? moduleXfIssue(c, p.moves);
    if (bad) return bad;
    if (p.link && !pids.includes(p.link[0])) return reject("bad_link", "moving_end");
    const { parts, back } = applyMoves(c, p.moves);
    const link: SocketEdge[] = p.link ? [canonEdge(p.link)] : [];
    const res = runEdit(root, ctx, c, { parts, extra: c.partExtra, edges: [...c.edges, ...p.addEdges, ...link], changed: pids, removed: [], mustSupport: p.mode === "normal" ? pids : [], required: link });
    if (isReject(res)) return res;
    return ok(putCreation(root, ix, res.creation), [ev("creation.partsChanged", { creation: c.id, moved: pids })], [cmd("creation.transformParts", { creation: c.id, moves: back, addEdges: res.dropped, mode: "undo" })]);
  },
});

// --- creation.duplicateParts / mirrorParts -------------------------------------------

function copyPlan(root: SaveRoot, ctx: Ctx, c: Creation, ix: number, srcPids: readonly number[], xform: (t: CreationPartTuple) => CreationPartTuple, event: string): Applied | Reject {
  const byId = creationIndex(root);
  const budget = partBudget(c, srcPids.length);
  if (budget) return budget;
  const src = c.parts.filter((t) => srcPids.includes(t[0]));
  let flat = 0;
  let moving = 0;
  for (const t of src) {
    if (t[1] < 0) {
      const m = byId.get(-t[1]);
      flat += m ? flatCount(m, byId) : 1;
      moving += m ? movingCount(m, byId) : 0;
    } else {
      flat += 1;
      if (t[14] & FLAG.moving) moving += 1;
    }
  }
  const fb = flatBudget(c, byId, flat);
  if (fb) return fb;
  if (movingCount(c, byId) + moving > MAX_MOVING) return reject("moving_full", String(MAX_MOVING));
  if (c.nextPid + src.length > 65536) return reject("pid_exhausted");
  const pidMap = new Map<number, number>();
  src.forEach((t, i) => pidMap.set(t[0], c.nextPid + i));
  let g = maxGroup(c);
  const groupMap = new Map<number, number>();
  for (const t of src) if (t[13] !== 0 && !groupMap.has(t[13])) groupMap.set(t[13], ++g);
  const copies: CreationPartTuple[] = src.map((t) => {
    const n = xform(t);
    n[0] = pidMap.get(t[0])!;
    n[13] = t[13] === 0 ? 0 : groupMap.get(t[13])!;
    return n;
  });
  let extra = c.partExtra;
  for (const t of src) {
    const e = c.partExtra[String(t[0])];
    if (e) extra = withExtra(extra, pidMap.get(t[0])!, e);
  }
  const internal = c.edges.filter((e) => pidMap.has(e[0]) && pidMap.has(e[2])).map((e) => canonEdge([pidMap.get(e[0])!, e[1], pidMap.get(e[2])!, e[3]]));
  const ids = copies.map((t) => t[0]);
  const res = runEdit(root, ctx, c, { parts: [...c.parts, ...copies], extra, edges: [...c.edges, ...internal], changed: ids, removed: [], mustSupport: ids, nextPid: c.nextPid + src.length });
  if (isReject(res)) return res;
  return ok(putCreation(root, ix, res.creation), [ev(event, { creation: c.id, added: ids })], [cmd("creation.removeParts", { creation: c.id, pids: ids, nextPid: c.nextPid })]);
}

const DuplicateParts = z.object({ creation: Uid, pids: z.array(Pid).min(1).max(ABS_MAX_PARTS), offset: Vec.default([16, 0, 0]) });

export const creationDuplicateParts = makeHandler({
  type: "creation.duplicateParts",
  schema: DuplicateParts,
  labelKey: "undo.creation.duplicateParts",
  stack: EDITOR,
  plan(root, p, ctx) {
    const f = editable(root, p.creation);
    if (isReject(f)) return f;
    const bad = pidsExist(f.c, p.pids);
    if (bad) return bad;
    const [dx, dy, dz] = p.offset;
    return copyPlan(root, ctx, f.c, f.ix, p.pids, (t) => {
      const n: CreationPartTuple = [...t];
      n[2] += dx;
      n[3] += dy;
      n[4] += dz;
      return n;
    }, "creation.partsChanged");
  },
});

const MirrorParts = z.object({ creation: Uid, pids: z.array(Pid).min(1).max(ABS_MAX_PARTS), axis: z.enum(["x", "z"]), copy: z.boolean().default(false) });

export const creationMirrorParts = makeHandler({
  type: "creation.mirrorParts",
  schema: MirrorParts,
  labelKey: "undo.creation.mirrorParts",
  stack: EDITOR,
  plan(root, p, ctx) {
    const f = editable(root, p.creation);
    if (isReject(f)) return f;
    const { c, ix } = f;
    const bad = pidsExist(c, p.pids);
    if (bad) return bad;
    // The mirror plane passes through the selection's AABB center; the sum (min + max) is used so positions stay integers.
    const graph = graphFor(root, ctx.content, c);
    let lo = Infinity;
    let hi = -Infinity;
    const k = p.axis === "x" ? 0 : 2;
    for (const pid of p.pids) {
      const g = graph.geoms.get(pid);
      if (!g) return reject("unknown_module");
      lo = Math.min(lo, g.aabb[k]);
      hi = Math.max(hi, g.aabb[k + 3]!);
    }
    const sum = lo + hi;
    const mirror = (t: CreationPartTuple): CreationPartTuple => {
      const n: CreationPartTuple = [...t];
      if (p.axis === "x") {
        n[2] = sum - t[2];
        n[5] = (360 - t[5]) % 360;
      } else {
        n[4] = sum - t[4];
        n[5] = (540 - t[5]) % 360;
      }
      return n;
    };
    if (p.copy) return copyPlan(root, ctx, c, ix, p.pids, mirror, "creation.partsChanged");
    const moves: Move[] = c.parts.filter((t) => p.pids.includes(t[0])).map((t) => {
      const n = mirror(t);
      return [n[0], n[2], n[3], n[4], n[5], n[6], n[7], n[8], n[9]];
    });
    const { parts, back } = applyMoves(c, moves);
    const res = runEdit(root, ctx, c, { parts, extra: c.partExtra, edges: c.edges, changed: p.pids, removed: [], mustSupport: p.pids });
    if (isReject(res)) return res;
    return ok(putCreation(root, ix, res.creation), [ev("creation.partsChanged", { creation: c.id, moved: p.pids })], [cmd("creation.transformParts", { creation: c.id, moves: back, addEdges: res.dropped, mode: "undo" })]);
  },
});

// --- gruplar ------------------------------------------------------------------------

function setGroupsPlan(root: SaveRoot, ctx: Ctx, id: number, items: ReadonlyArray<readonly [number, number]>): Applied | Reject {
  const f = editable(root, id);
  if (isReject(f)) return f;
  const { c, ix } = f;
  const bad = pidsExist(
    c,
    items.map((i) => i[0]),
  );
  if (bad) return bad;
  const m = new Map(items.map((i) => [i[0], i[1]]));
  const back: Array<[number, number]> = [];
  const parts = c.parts.map((t) => {
    const g = m.get(t[0]);
    if (g === undefined) return t;
    back.push([t[0], t[13]]);
    const n: CreationPartTuple = [...t];
    n[13] = g;
    return n;
  });
  const nc = canonCreation({ ...c, parts });
  carryGraph(root, ctx.content, c, nc);
  return ok(putCreation(root, ix, nc), [ev("creation.groupsChanged", { creation: id })], [cmd("creation.setGroups", { creation: id, items: back })]);
}

const SetGroups = z.object({ creation: Uid, items: z.array(z.tuple([Pid, int().min(0).max(65535)])).min(1).max(ABS_MAX_PARTS) });
export const creationSetGroups = makeHandler({
  type: "creation.setGroups",
  schema: SetGroups,
  labelKey: "undo.creation.group",
  stack: EDITOR,
  plan: (root, p, ctx) => setGroupsPlan(root, ctx, p.creation, p.items),
});

const Group = z.object({ creation: Uid, pids: z.array(Pid).min(2).max(ABS_MAX_PARTS) });
export const creationGroup = makeHandler({
  type: "creation.group",
  schema: Group,
  labelKey: "undo.creation.group",
  stack: EDITOR,
  plan(root, p, ctx) {
    const f = findCreation(root, p.creation);
    if (!f) return reject("unknown_creation");
    const g = maxGroup(f.c) + 1;
    if (g > 65535) return reject("groups_full");
    return setGroupsPlan(
      root,
      ctx,
      p.creation,
      p.pids.map((pid) => [pid, g] as const),
    );
  },
});

const Ungroup = z.object({ creation: Uid, group: int().min(1).max(65535) });
export const creationUngroup = makeHandler({
  type: "creation.ungroup",
  schema: Ungroup,
  labelKey: "undo.creation.ungroup",
  stack: EDITOR,
  plan(root, p, ctx) {
    const f = findCreation(root, p.creation);
    if (!f) return reject("unknown_creation");
    const items = f.c.parts.filter((t) => t[13] === p.group).map((t) => [t[0], 0] as const);
    if (items.length === 0) return reject("unknown_group", String(p.group));
    return setGroupsPlan(root, ctx, p.creation, items);
  },
});

// --- creation.setColor ---------------------------------------------------------------

const SetColor = z.object({ creation: Uid, items: z.array(z.tuple([Pid, int().min(0).max(2), ColorIx])).min(1).max(900) });

export const creationSetColor = makeHandler({
  type: "creation.setColor",
  schema: SetColor,
  labelKey: "undo.creation.setColor",
  stack: EDITOR,
  plan(root, p, ctx) {
    const f = editable(root, p.creation);
    if (isReject(f)) return f;
    const { c, ix } = f;
    const byId = creationIndex(root);
    const byPid = new Map(c.parts.map((t) => [t[0], [...t] as CreationPartTuple]));
    const back: Array<[number, number, number]> = [];
    for (const [pid, ch, color] of p.items) {
      const t = byPid.get(pid);
      if (!t) return reject("unknown_pid", String(pid));
      if (t[1] < 0) return reject("module_color", String(pid));
      const def = defOfRef(root, ctx.content, t[1], t[14], byId);
      if (!def || ch >= Math.max(1, def.colorChannels)) return reject("bad_channel", String(pid));
      back.push([pid, ch, t[10 + ch]!]);
      t[10 + ch] = color;
    }
    const nc = canonCreation({ ...c, parts: c.parts.map((t) => byPid.get(t[0])!) });
    carryGraph(root, ctx.content, c, nc);
    return ok(putCreation(root, ix, nc), [ev("creation.colorsChanged", { creation: c.id })], [cmd("creation.setColor", { creation: c.id, items: back.reverse() })]);
  },
});

// --- creation.setHandle --------------------------------------------------------------

const SetHandle = z.object({
  creation: Uid,
  pid: Pid,
  handle: ParamKey,
  /** null: revert to default (remove from the record). */
  value: int().nullable(),
  addEdges: z.array(SocketEdge).max(1200).default([]),
  mode: Mode,
});

export const creationSetHandle = makeHandler({
  type: "creation.setHandle",
  schema: SetHandle,
  labelKey: "undo.creation.setHandle",
  stack: EDITOR,
  plan(root, p, ctx) {
    const f = editable(root, p.creation);
    if (isReject(f)) return f;
    const { c, ix } = f;
    const t = c.parts.find((x) => x[0] === p.pid);
    if (!t) return reject("unknown_pid", String(p.pid));
    if (t[1] < 0) return reject("module_handle");
    if (t[14] & (FLAG.legacy | FLAG.placeholder)) return reject("legacy_part");
    const def = defOfRef(root, ctx.content, t[1], t[14], creationIndex(root));
    const hd = def?.handles.find((h) => h.id === p.handle);
    if (!hd) return reject("unknown_handle", p.handle);
    if (p.value !== null && (p.value < hd.min || p.value > hd.max || (p.value - hd.min) % hd.step !== 0)) return reject("bad_handle_value", String(p.value));
    const old = c.partExtra[String(p.pid)];
    const handles: Record<string, number> = { ...(old?.handles ?? {}) };
    const before = handles[p.handle];
    if (p.value === null) delete handles[p.handle];
    else handles[p.handle] = p.value;
    const extra = withExtra(c.partExtra, p.pid, { ...(old ?? {}), handles });
    const res = runEdit(root, ctx, c, { parts: c.parts, extra, edges: [...c.edges, ...p.addEdges], changed: [p.pid], removed: [], mustSupport: p.mode === "normal" ? [p.pid] : [] });
    if (isReject(res)) return res;
    return ok(
      putCreation(root, ix, res.creation),
      [ev("creation.partsChanged", { creation: c.id, reshaped: [p.pid] })],
      [cmd("creation.setHandle", { creation: c.id, pid: p.pid, handle: p.handle, value: before ?? null, addEdges: res.dropped, mode: "undo" })],
    );
  },
});

// --- Animate -----------------------------------------------------------------------

const Attach = z.object({
  creation: Uid,
  pid: Pid,
  behavior: ContentId,
  trigger: z.enum(["always", "tap"]).default("always"),
  params: z.record(ParamKey, int()).default({}),
});
const Detach = z.object({ creation: Uid, pid: Pid, behavior: ContentId });

interface BehaviorDef {
  triggers?: string[];
  params?: Record<string, { min: number; max: number }>;
}

export const creationAttachBehavior = makeHandler({
  type: "creation.attachBehavior",
  schema: Attach,
  labelKey: "undo.creation.attachBehavior",
  stack: EDITOR,
  plan(root, p, ctx) {
    const f = editable(root, p.creation);
    if (isReject(f)) return f;
    const { c, ix } = f;
    const t = c.parts.find((x) => x[0] === p.pid);
    if (!t) return reject("unknown_pid", String(p.pid));
    if (t[1] < 0) return reject("module_behavior");
    if (!p.behavior.startsWith("beh.")) return reject("unknown_behavior", p.behavior);
    const bdef = ctx.content.get<BehaviorDef>(p.behavior);
    if (bdef?.triggers && !bdef.triggers.includes(p.trigger)) return reject("bad_trigger", p.trigger);
    for (const [k, v] of Object.entries(p.params)) {
      const rng = bdef?.params?.[k];
      if (bdef?.params && (!rng || v < rng.min || v > rng.max)) return reject("bad_param", k);
    }
    const mk = motionKindOf(p.behavior);
    if (mk) {
      // Preset motions: speed and amplitude 1..3; open/close only on tap.
      if (MOTION_TRIGGER[mk] === "tap" && p.trigger !== "tap") return reject("bad_trigger", p.trigger);
      for (const [k, v] of Object.entries(p.params)) if ((k !== "speed" && k !== "amp") || v < MOTION_PARAM.min || v > MOTION_PARAM.max) return reject("bad_param", k);
    }
    const byId = creationIndex(root);
    const wasMoving = (t[14] & FLAG.moving) !== 0;
    if (!wasMoving && movingCount(c, byId) + 1 > MAX_MOVING) return reject("moving_full", String(MAX_MOVING));
    const { root: r, ix: defIx } = internId(root, p.behavior);
    const old = c.partExtra[String(p.pid)];
    const list = old?.behaviors ?? [];
    const existing = list.find((b) => b.defIx === defIx);
    if (!existing && list.length >= 2) return reject("behaviors_full");
    const behaviors = [...list.filter((b) => b.defIx !== defIx), { defIx, trigger: p.trigger, params: p.params }];
    const extra = withExtra(c.partExtra, p.pid, { ...(old ?? {}), behaviors });
    const parts = c.parts.map((x) => (x[0] === p.pid ? ([...x.slice(0, 14), x[14] | FLAG.moving] as CreationPartTuple) : x));
    const nc = canonCreation({ ...c, parts, partExtra: extra });
    carryGraph(r, ctx.content, c, nc);
    const inverse = existing
      ? cmd("creation.attachBehavior", { creation: c.id, pid: p.pid, behavior: p.behavior, trigger: existing.trigger, params: existing.params })
      : cmd("creation.detachBehavior", { creation: c.id, pid: p.pid, behavior: p.behavior });
    return ok(putCreation(r, ix, nc), [ev("creation.behaviorChanged", { creation: c.id, pid: p.pid })], [inverse]);
  },
});

export const creationDetachBehavior = makeHandler({
  type: "creation.detachBehavior",
  schema: Detach,
  labelKey: "undo.creation.detachBehavior",
  stack: EDITOR,
  plan(root, p, ctx) {
    const f = editable(root, p.creation);
    if (isReject(f)) return f;
    const { c, ix } = f;
    const defIx = root.idTable.indexOf(p.behavior);
    const old = c.partExtra[String(p.pid)];
    const existing = old?.behaviors?.find((b) => b.defIx === defIx);
    if (defIx < 0 || !old || !existing) return reject("not_attached", p.behavior);
    const rest = old.behaviors!.filter((b) => b.defIx !== defIx);
    const { behaviors: _drop, ...others } = old;
    const extra = withExtra(c.partExtra, p.pid, rest.length > 0 ? { ...others, behaviors: rest } : others);
    const parts = c.parts.map((x) => (x[0] === p.pid && rest.length === 0 ? ([...x.slice(0, 14), x[14] & ~FLAG.moving] as CreationPartTuple) : x));
    const nc = canonCreation({ ...c, parts, partExtra: extra });
    carryGraph(root, ctx.content, c, nc);
    return ok(
      putCreation(root, ix, nc),
      [ev("creation.behaviorChanged", { creation: c.id, pid: p.pid })],
      [cmd("creation.attachBehavior", { creation: c.id, pid: p.pid, behavior: p.behavior, trigger: existing.trigger, params: existing.params })],
    );
  },
});

// --- creation.setPattern ----------------------------------------------------------

const PatternSpec = z.object({
  kind: int().min(1).max(4),
  ch: int().min(0).max(2).default(0),
  color: ColorIx,
  size: int().min(1).max(4).default(2),
  angle: int().min(0).max(3).default(0),
});
const SetPattern = z.object({ creation: Uid, pid: Pid, /** null: remove the pattern. */ pattern: PatternSpec.nullable() });

/** Part pattern (docs/14 §3.7): parametric; does not change geometry, at most 1 per part. */
export const creationSetPattern = makeHandler({
  type: "creation.setPattern",
  schema: SetPattern,
  labelKey: "undo.creation.setPattern",
  stack: EDITOR,
  plan(root, p, ctx) {
    const f = editable(root, p.creation);
    if (isReject(f)) return f;
    const { c, ix } = f;
    const t = c.parts.find((x) => x[0] === p.pid);
    if (!t) return reject("unknown_pid", String(p.pid));
    if (t[1] < 0) return reject("module_pattern");
    const def = defOfRef(root, ctx.content, t[1], t[14], creationIndex(root));
    if (!def) return reject("unknown_def");
    if (p.pattern && p.pattern.ch >= Math.max(1, def.colorChannels)) return reject("bad_channel", String(p.pid));
    const old = c.partExtra[String(p.pid)];
    const before = old?.pattern;
    const same = before && p.pattern && before.kind === p.pattern.kind && before.ch === p.pattern.ch && before.color === p.pattern.color && before.size === p.pattern.size && before.angle === p.pattern.angle;
    if (same || (!before && !p.pattern)) return reject("no_change");
    const { pattern: _drop, ...others } = old ?? {};
    const extra = withExtra(c.partExtra, p.pid, p.pattern ? { ...others, pattern: p.pattern } : others);
    const nc = canonCreation({ ...c, partExtra: extra });
    carryGraph(root, ctx.content, c, nc);
    return ok(
      putCreation(root, ix, nc),
      [ev("creation.patternChanged", { creation: c.id, pid: p.pid })],
      [cmd("creation.setPattern", { creation: c.id, pid: p.pid, pattern: before ? { kind: before.kind, ch: before.ch, color: before.color, size: before.size, angle: before.angle } : null })],
    );
  },
});

// --- creation.finish / reopen --------------------------------------------------------

/** `context`: "free" = finishing from the Free Workshop (no CP/EP, docs/24 §3.2 rule 7); defaults to "island". */
const Finish = z.object({ creation: Uid, mode: Mode, rev: int().min(0).optional(), context: z.enum(["island", "free"]).default("island") });

/** Finish preconditions (docs/14 §3.17.1): >= 1 part, no orphans, within budgets. With a full rebuild. */
export function finishIssue(root: SaveRoot, ctx: Ctx, c: Creation): Reject | null {
  if (c.parts.length === 0) return reject("empty");
  const byId = creationIndex(root);
  if (c.parts.length > c.maxParts) return reject("over_budget", String(c.maxParts));
  if (flatCount(c, byId) > Math.min(FLAT_FACTOR * c.maxParts, ABS_MAX_FLAT)) return reject("flat_over_budget");
  if (movingCount(c, byId) > MAX_MOVING) return reject("moving_full");
  if (moduleDepth(byId, c.id) > MODULE_DEPTH_MAX) return reject("module_depth");
  const geoms = [];
  for (const t of c.parts) {
    const def = defOfRef(root, ctx.content, t[1], t[14], byId);
    if (!def) return reject("unknown_module", String(-t[1]));
    geoms.push(partGeom(t[0], def, xfOf(t), c.partExtra[String(t[0])]?.handles));
  }
  const s = summarize(buildGraph(geoms, c.edges));
  const orphans = [...s.unsupported, ...s.floating].sort((a, b) => a - b);
  if (orphans.length > 0) return reject("UNSUPPORTED", ...orphans.map(String));
  return null;
}

export function finishedCopy(root: SaveRoot, ctx: Ctx, c: Creation, rev: number): Creation {
  const sp = creationSpace(root, ctx.content, c)!;
  const graph = graphFor(root, ctx.content, c);
  const s = summarize(graph);
  return canonCreation({ ...c, state: "finished", rev, space: sp.spatial, bakedHash: bakedHashOf(root, ctx.content, c), grounded: s.grounded, unsupported: s.unsupported, floating: s.floating });
}

export const creationFinish = makeHandler({
  type: "creation.finish",
  schema: Finish,
  labelKey: "undo.creation.finish",
  stack: EDITOR,
  plan(root, p, ctx) {
    const f = editable(root, p.creation);
    if (isReject(f)) return f;
    const { c, ix } = f;
    const bad = finishIssue(root, ctx, c);
    if (bad) return bad;
    const rev = p.mode === "undo" && p.rev !== undefined ? p.rev : c.rev + 1;
    const nc = finishedCopy(root, ctx, c, rev);
    carryGraph(root, ctx.content, c, nc);
    return ok(
      putCreation(root, ix, nc),
      [ev("creation.finished", { creation: c.id, rev })],
      [cmd("creation.reopen", { creation: c.id, mode: "undo", rev: c.rev, space: c.space ?? null, bakedHash: c.bakedHash ?? null })],
      // Reward (docs/24 §3.1): a finish returned to via undo brings no new reward (CP already comes back through the inverse command).
      p.mode === "undo" ? undefined : finishRewards(root, nc, ctx.content, p.context),
    );
  },
});

const Reopen = z.object({ creation: Uid, mode: Mode, rev: int().min(0).optional(), space: Spatial.nullable().optional(), bakedHash: z.string().nullable().optional() });

export const creationReopen = makeHandler({
  type: "creation.reopen",
  schema: Reopen,
  labelKey: "undo.creation.reopen",
  stack: EDITOR,
  plan(root, p, ctx) {
    const f = findCreation(root, p.creation);
    if (!f) return reject("unknown_creation");
    const { c, ix } = f;
    if (c.state !== "finished") return reject("not_finished");
    const next: Record<string, unknown> = { ...c, state: "draft" };
    if (p.mode === "undo") {
      if (p.rev !== undefined) next["rev"] = p.rev;
      if (p.space !== undefined) next["space"] = p.space ?? undefined;
      if (p.bakedHash !== undefined) next["bakedHash"] = p.bakedHash ?? undefined;
    }
    const nc = canonCreation(next);
    carryGraph(root, ctx.content, c, nc);
    return ok(putCreation(root, ix, nc), [ev("creation.reopened", { creation: c.id })], [cmd("creation.finish", { creation: c.id, mode: "undo", rev: c.rev })]);
  },
});

// --- creation.rename -----------------------------------------------------------------

const Rename = z.object({
  creation: Uid,
  name: z.string().max(200).nullable().optional(),
  /** Result of the app's local filter (ModerationService); the name is written only with local_ok. */
  nameStatus: NameStatus.optional(),
  /** Word picker (Kid Mode, docs/32 §3.4): adjective + noun IDs; the ID pair is stored as the name. */
  picker: z.tuple([ContentId, ContentId]).optional(),
  /** Inverse command only: restores the previous name (the Kid Mode keyboard lock does not block undo). */
  restore: z.literal(1).optional(),
  emblem: z.tuple([ContentId, ContentId, ContentId]).nullable().optional(),
  emblemPaint: Uid.nullable().optional(),
});

export const creationRename = makeHandler({
  type: "creation.rename",
  schema: Rename,
  labelKey: "undo.creation.rename",
  stack: EDITOR,
  plan(root, p, ctx) {
    const f = findCreation(root, p.creation);
    if (!f) return reject("unknown_creation");
    const { c, ix } = f;
    if (p.name === undefined && p.picker === undefined && p.emblem === undefined && p.emblemPaint === undefined && p.nameStatus === undefined) return reject("bad_payload", "empty");
    if (p.picker !== undefined && p.name !== undefined) return reject("bad_payload", "name_and_picker");
    const next: Record<string, unknown> = { ...c };
    let r = root;
    // A restored word-picker name is revalidated through the picker path.
    const restoredPicker = p.restore === 1 && p.nameStatus === "picker_ok" && typeof p.name === "string" ? parsePickerText(p.name) : null;
    const picker = p.picker ?? restoredPicker;
    if (picker) {
      if (!isPickerPair(pickerPool(ctx.content), picker[0], picker[1])) return reject("bad_picker");
      next["name"] = pickerText(picker[0], picker[1]);
      next["nameStatus"] = "picker_ok";
    } else if (p.name !== undefined) {
      if (p.name === null) {
        next["name"] = undefined;
        if (p.nameStatus) next["nameStatus"] = p.nameStatus;
      } else {
        // Kid Mode (K14): keyboard names only with a parental relaxation (even if the UI is bypassed).
        if (p.restore !== 1 && !freeTextAllowed(root)) return reject("free_text_locked");
        if ((p.nameStatus ?? "local_ok") !== "local_ok") return reject("name_blocked");
        const chk = checkName(p.name, ctx.content);
        if (!chk.ok) return reject(chk.code);
        next["name"] = chk.name;
        next["nameStatus"] = "local_ok";
      }
    } else if (p.nameStatus) next["nameStatus"] = p.nameStatus;
    if (p.emblem !== undefined) {
      if (p.emblem === null) next["emblem"] = undefined;
      else {
        const ixs: number[] = [];
        for (const id of p.emblem) {
          if (!id.startsWith("emb.")) return reject("bad_emblem", id);
          const it = internId(r, id);
          r = it.root;
          ixs.push(it.ix);
        }
        next["emblem"] = ixs;
      }
    }
    if (p.emblemPaint !== undefined) {
      if (p.emblemPaint !== null && !root.drawings.some((d) => d.id === p.emblemPaint)) return reject("unknown_drawing", String(p.emblemPaint));
      next["emblemPaint"] = p.emblemPaint ?? undefined;
    }
    const nc = canonCreation(next);
    carryGraph(r, ctx.content, c, nc);
    const oldEmblem = c.emblem ? (c.emblem.map((i) => root.idTable[i]) as [string, string, string]) : null;
    return ok(
      putCreation(r, ix, nc),
      [ev("creation.renamed", { creation: c.id })],
      [cmd("creation.rename", { creation: c.id, name: c.name ?? null, nameStatus: c.nameStatus, restore: 1, emblem: oldEmblem, emblemPaint: c.emblemPaint ?? null })],
    );
  },
});

// --- creation.delete / untrash -------------------------------------------------------

const Delete = z.object({ creation: Uid, mode: z.enum(["trash", "undo"]).default("trash") });

export const creationDelete = makeHandler({
  type: "creation.delete",
  schema: Delete,
  labelKey: "undo.creation.delete",
  stack: EDITOR,
  plan(root, p, ctx) {
    const f = findCreation(root, p.creation);
    if (!f) return reject("unknown_creation");
    const { c } = f;
    if (root.islands.some((isl) => isl.objects.some((o) => o[1] === -c.id))) return reject("in_use_island");
    const users = usersOf(creationIndex(root), c.id);
    if (users.length > 0) return reject("in_use_module", ...users.map(String));
    let r: SaveRoot = { ...root, creations: root.creations.filter((x) => x.id !== c.id) };
    if (p.mode === "trash") {
      r = { ...r, trash: capTrash([...r.trash, { uid: c.id, at: ctx.now, kind: "creation", data: c }]) };
      return ok(r, [ev("creation.deleted", { creation: c.id, mode: "trash" })], [cmd("creation.untrash", { creation: c.id })]);
    }
    return ok(r, [ev("creation.deleted", { creation: c.id, mode: "undo" })], [cmd("creation.create", { maxParts: c.maxParts, mode: "undo", record: c })]);
  },
});

const Untrash = z.object({ creation: Uid });
export const creationUntrash = makeHandler({
  type: "creation.untrash",
  schema: Untrash,
  labelKey: "undo.creation.untrash",
  stack: EDITOR,
  plan(root, p) {
    const e = root.trash.find((t) => t.uid === p.creation && t.kind === "creation");
    if (!e) return reject("not_in_trash");
    const parsed = Creation.safeParse(e.data);
    if (!parsed.success) return reject("bad_trash_entry");
    if (root.creations.some((x) => x.id === p.creation)) return reject("duplicate_creation");
    if (root.creations.length >= CREATIONS_MAX) return reject("creations_full");
    const c = canonCreation(parsed.data);
    const byId = creationIndex(root);
    for (const t of c.parts) if (t[1] < 0 && !byId.has(-t[1])) return reject("missing_module", String(-t[1]));
    const r = insertCreation({ ...root, trash: root.trash.filter((t) => t !== e) }, c);
    return ok(r, [ev("creation.created", { creation: c.id })], [cmd("creation.delete", { creation: c.id, mode: "trash" })]);
  },
});

export const editHandlers = [
  creationCreate,
  creationAddPart,
  creationRemoveParts,
  creationInsertParts,
  creationTransformParts,
  creationDuplicateParts,
  creationMirrorParts,
  creationGroup,
  creationUngroup,
  creationSetGroups,
  creationSetColor,
  creationSetHandle,
  creationAttachBehavior,
  creationDetachBehavior,
  creationSetPattern,
  creationFinish,
  creationReopen,
  creationRename,
  creationDelete,
  creationUntrash,
];

export { sortEdges };
