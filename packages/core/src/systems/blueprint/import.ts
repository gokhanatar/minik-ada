import type { PlanBody, PlanPartRow, SaveRoot } from "@minik/schema";
import { reject, type Reject } from "../../commands/types";
import type { ContentLookup } from "../../ports";
import { rotY } from "../../shared/fixed";
import { allRows, bodyHash, FORMAT_VER } from "./body";
import { decodePlanCode } from "./codec";

/**
 * Blueprint import validation (docs/14 §3.18.3, docs/30 §3.6). The order is fixed, it stops at the first error,
 * no partial writes: carrier limit -> prefix/version -> CRC -> inflate cap -> MessagePack
 * limits -> schema -> versions -> range -> asset resolution (same version -> remap -> legacy mesh ->
 * placeholder; no asset drops the blueprint for being "unknown") -> absolute caps -> structure ->
 * name filter (if it fails the name is dropped, the emblem stays) -> hash -> "you already have this" -> slot.
 * The support graph is recomputed on build (creation.fromPlan); a blueprint with orphans opens as a draft.
 */

export const PLAN_SLOTS = 200;
export const ABS_PARTS = 300;
export const ABS_FLAT = 1200;
export const ABS_MOVING = 8;
export const ABS_DEPTH = 3;
const MAX_BOX: readonly [number, number, number] = [256, 320, 256];
const LEGACY = 8;
const PLACEHOLDER = 16;

export interface ImportResult {
  body: PlanBody;
  hash: string;
  legacy: number;
  nameDropped: boolean;
}

function semver(v: string): number[] {
  return v.split(".").map((x) => Number(x) | 0);
}
function newer(a: string, b: string): boolean {
  const x = semver(a);
  const y = semver(b);
  for (let i = 0; i < 3; i++) if ((x[i] ?? 0) !== (y[i] ?? 0)) return (x[i] ?? 0) > (y[i] ?? 0);
  return false;
}

/** Structure: indices, module order, depth, inflated and moving counts. */
export function bodyStructure(body: PlanBody): Reject | { flat: number; moving: number; depth: number } {
  const [, , , , assets, parts, modules, edges, drawings] = body;
  const stats: Array<{ flat: number; moving: number; depth: number }> = [];
  const check = (rows: readonly PlanPartRow[], es: ReadonlyArray<readonly number[]>, limit: number) => {
    let flat = 0;
    let moving = 0;
    let depth = 1;
    for (const r of rows) {
      if (r[0] >= 0) {
        if (r[0] >= assets.length) return reject("bad_graph", "asset_index");
        flat += 1;
      } else {
        const m = -r[0] - 1;
        if (m >= limit) return reject("bad_graph", "module_order");
        flat += stats[m]!.flat;
        moving += stats[m]!.moving;
        depth = Math.max(depth, stats[m]!.depth + 1);
      }
      const x = r[14];
      if (x) {
        if (x[2] >= drawings.length) return reject("bad_drawing", "index");
        for (const b of x[1]) if (b[0] >= assets.length) return reject("bad_graph", "behavior_index");
        if (x[1].length > 0) moving += 1;
      }
    }
    for (const e of es) if (e[0]! >= rows.length || e[2]! >= rows.length || e[0] === e[2]) return reject("bad_graph", "edge_index");
    return { flat, moving, depth };
  };
  for (let i = 0; i < modules.length; i++) {
    const s = check(modules[i]![0], modules[i]![1], i);
    if ("ok" in s) return s;
    stats.push(s);
  }
  return check(parts, edges, modules.length);
}

interface Resolved {
  id: string;
  ver: number;
  status: "ok" | "remap" | "legacy" | "placeholder";
  offset: [number, number, number];
  yawAdd: number;
  scaleQ?: [number, number, number];
}

interface RemapDef {
  ver?: number;
  deprecated?: boolean;
  legacyMesh?: boolean;
  remapTo?: { id: string; transform?: { offset?: number[]; yawAdd?: number; scaleQ?: number[] } };
}

/** Asset resolution (plan §4.9, docs/14 §3.19): remap chain of at most 4 steps. */
export function resolveAsset(content: ContentLookup, id: string, ver: number): Resolved {
  const out: Resolved = { id, ver, status: "ok", offset: [0, 0, 0], yawAdd: 0 };
  let def = content.get<RemapDef>(id);
  if (!def) return { ...out, status: "placeholder" };
  let steps = 0;
  while (def.deprecated) {
    if (def.remapTo && steps < 4) {
      const t = def.remapTo.transform;
      if (t?.offset) for (let k = 0; k < 3; k++) out.offset[k] = out.offset[k]! + (t.offset[k] ?? 0);
      if (t?.yawAdd) out.yawAdd = (out.yawAdd + t.yawAdd) % 360;
      if (t?.scaleQ && t.scaleQ.length === 3 && t.scaleQ.every((q) => Number.isInteger(q) && q >= 1 && q <= 12)) out.scaleQ = [t.scaleQ[0]!, t.scaleQ[1]!, t.scaleQ[2]!];
      out.id = def.remapTo.id;
      out.status = "remap";
      steps++;
      const next = content.get<RemapDef>(out.id);
      if (!next) return { ...out, status: "placeholder" };
      def = next;
      continue;
    }
    if (def.legacyMesh) return { ...out, ver: def.ver ?? ver, status: "legacy" };
    return { ...out, id, ver, status: "placeholder", offset: [0, 0, 0], yawAdd: 0 };
  }
  return { ...out, ver: def.ver ?? ver };
}

function remapRows(rows: readonly PlanPartRow[], resolved: readonly Resolved[]): { rows: PlanPartRow[]; legacy: number } {
  let legacy = 0;
  const out = rows.map((r) => {
    if (r[0] < 0) return r;
    const res = resolved[r[0]]!;
    if (res.status === "ok") return r;
    const n: PlanPartRow = [...r];
    if (res.status === "remap" || res.status === "legacy") {
      const [ox, oz] = rotY(res.offset[0], res.offset[2], r[4]);
      n[1] = r[1] + ox;
      n[2] = r[2] + res.offset[1];
      n[3] = r[3] + oz;
      n[4] = (r[4] + res.yawAdd) % 360;
      if (res.scaleQ) [n[6], n[7], n[8]] = res.scaleQ;
    }
    if (res.status === "legacy") n[13] = r[13] | LEGACY;
    if (res.status === "placeholder") n[13] = r[13] | PLACEHOLDER;
    if (n[13] & (LEGACY | PLACEHOLDER)) legacy++;
    return n;
  });
  return { rows: out, legacy };
}

/** Text code -> validated body with resolved assets. */
export function importPlan(root: SaveRoot, content: ContentLookup, code: string, filterName: (name: string) => string | null): ImportResult | Reject {
  const dec = decodePlanCode(code);
  if (!dec.ok) return reject(dec.code, ...(dec.detail ? [dec.detail] : []));
  let body = dec.body;
  if (body[0] > FORMAT_VER) return reject("newer_format", String(body[0]));
  if (newer(body[1], root.meta.contentVersion)) return reject("newer_content", body[1]);
  for (const r of allRows(body)) {
    if (r[1] < 0 || r[2] < 0 || r[3] < 0 || r[1] > MAX_BOX[0] || r[2] > MAX_BOX[1] || r[3] > MAX_BOX[2]) return reject("out_of_range", "pos");
  }
  const st = bodyStructure(body);
  if ("ok" in st) return st;
  if (st.flat > ABS_FLAT || st.moving > ABS_MOVING || st.depth > ABS_DEPTH || body[5].length > ABS_PARTS) return reject("over_budget");

  const resolved = body[4].map(([id, ver]) => resolveAsset(content, id, ver));
  const top = remapRows(body[5], resolved);
  let legacy = top.legacy;
  const modules = body[6].map((m) => {
    const rr = remapRows(m[0], resolved);
    legacy += rr.legacy;
    return [rr.rows, m[1]] as typeof m;
  });
  const assets = body[4].map(([id, ver], i) => {
    const r = resolved[i]!;
    return r.status === "placeholder" ? ([id, ver] as [string, number]) : ([r.id, r.ver] as [string, number]);
  });
  for (const r of [...top.rows, ...modules.flatMap((m) => m[0])]) {
    if (r[1] < 0 || r[2] < 0 || r[3] < 0) return reject("out_of_range", "remap_pos");
  }
  let nameDropped = false;
  let name = body[2];
  if (name !== null) {
    const ok = filterName(name);
    if (ok === null) nameDropped = true;
    name = ok;
  }
  body = [body[0], body[1], name, body[3], assets, top.rows, modules, body[7], body[8], body[9]];
  return { body, hash: bodyHash(body), legacy, nameDropped };
}

/** Recipes missing for building (docs/14 §3.18.3): free basic parts are always unlocked. */
export function missingRecipes(root: SaveRoot, content: ContentLookup, body: PlanBody): string[] {
  const missing = new Set<string>();
  const owned = new Set(root.inventory.recipes);
  for (const r of allRows(body)) {
    if (r[0] < 0 || r[13] & (LEGACY | PLACEHOLDER)) continue;
    const id = body[4][r[0]]![0];
    const def = content.get<{ free?: boolean; recipe?: string }>(id);
    if (!def || def.free || !def.recipe) continue;
    const ix = root.idTable.indexOf(def.recipe);
    if (ix < 0 || !owned.has(ix)) missing.add(id);
  }
  return [...missing].sort();
}
