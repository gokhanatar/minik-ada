import type { Gather, SaveRoot } from "@minik/schema";
import type { ContentLookup } from "../../ports";
import { idIndex } from "../../shared/id-table";

/**
 * Resource node and storage cap reads (docs/23 §3.3, docs/24 §3.8–3.9). Pure; writes no state.
 */

interface LevelLike {
  capacity?: Record<string, number>;
  gather?: (Gather & { slots: number })[];
}
interface DefLike {
  gather?: Gather;
  levels?: LevelLike[];
}

export interface NodeRef {
  /** `Inventory.nodes` key: decor `uid`, building `uid#kaynak#k` (uid#resource#k). */
  key: string;
  uid: number;
  /** Order within the same object (tiebreaker after uid). */
  ord: number;
  res: string;
  yield: number;
  max: number;
  regen: number;
}

const MAX_SAFE = Number.MAX_SAFE_INTEGER;

/** Material stock (the economy system's branch; only read here). */
export function stock(root: SaveRoot, id: string): number {
  const ix = idIndex(root, id);
  return ix < 0 ? 0 : root.inventory.materials[String(ix)] ?? 0;
}

/**
 * Storage cap: `Resource.caps[depoSeviyesi]` (storehouse level) + specialization group bonus. The storehouse level and bonus are read
 * from the `capacity` field of building levels (`storage.level`, `capBonus.<specialization>.<resource>`).
 */
export function storageCap(root: SaveRoot, content: ContentLookup, resId: string): number {
  const caps = content.get<{ caps?: number[] }>(resId)?.caps;
  if (!caps || caps.length === 0) return MAX_SAFE;
  let level = 0;
  let bonus = 0;
  for (const b of root.buildings) {
    const cap = content.get<DefLike>(root.idTable[b.defIx] ?? "")?.levels?.[b.level - 1]?.capacity;
    if (!cap) continue;
    level = Math.max(level, cap["storage.level"] ?? 0);
    bonus += cap[`capBonus.${b.spec ?? ""}.${resId}`] ?? 0;
  }
  return caps[Math.min(level, caps.length - 1)]! + bonus;
}

const nodeCache = new WeakMap<ContentLookup, WeakMap<readonly unknown[], WeakMap<readonly unknown[], NodeRef[]>>>();

/** Resource nodes on the island (by uid, then order within the object). Nodes in inventory/storage are not listed. */
export function gatherNodes(root: SaveRoot, content: ContentLookup, islandIx = 0): NodeRef[] {
  const island = root.islands[islandIx];
  if (!island) return [];
  let byObjects = nodeCache.get(content);
  if (!byObjects) nodeCache.set(content, (byObjects = new WeakMap()));
  let byBuildings = byObjects.get(island.objects);
  if (!byBuildings) byObjects.set(island.objects, (byBuildings = new WeakMap()));
  const cached = byBuildings.get(root.buildings);
  if (cached) return cached;

  const out: NodeRef[] = [];
  for (const o of island.objects) {
    const ref = o[1] >= 0 ? root.idTable[o[1]] : undefined;
    if (!ref) continue;
    const def = content.get<DefLike>(ref);
    if (!def) continue;
    const uid = o[0];
    if (def.gather) {
      out.push({ key: String(uid), uid, ord: 0, ...def.gather });
      continue;
    }
    if (!def.levels) continue;
    const st = root.buildings.find((b) => b.objectUid === uid);
    const lv = st ? def.levels[st.level - 1] : undefined;
    let ord = 0;
    for (const g of lv?.gather ?? []) {
      for (let k = 0; k < g.slots; k++) out.push({ key: `${uid}#${g.res}#${k}`, uid, ord: ord++, res: g.res, yield: g.yield, max: g.max, regen: g.regen });
    }
  }
  byBuildings.set(root.buildings, out);
  return out;
}

/** The node's charge; clamped if a content update lowered the max (docs/23 §5). A new node starts empty. */
export function charge(root: SaveRoot, n: NodeRef): number {
  return Math.min(root.inventory.nodes[n.key] ?? 0, n.max);
}

export interface EffortDelta {
  total: number;
  work: number;
  acc: [string, number][];
  nodes: [string, number][];
}

/**
 * Effort Points and pool model (docs/24 §3.8): for each type `acc[r] += e`; while `acc >= T`, 1 charge goes to
 * the emptiest node of that type (smallest uid on ties). If there is no node to fill, at most 1 charge is held.
 * Gathering does not replenish its own type. A type with no node on the island accumulates nothing (T is read from the node in content).
 */
export function applyEffort(root: SaveRoot, content: ContentLookup, islandIx: number, e: number, cat: string, harvested?: string): { root: SaveRoot; delta: EffortDelta } {
  const inv = root.inventory;
  const effort = inv.effort ?? { total: 0, work: 0, acc: {} };
  const delta: EffortDelta = { total: e, work: cat === "activity" ? 0 : e, acc: [], nodes: [] };
  if (e <= 0) return { root, delta: { total: 0, work: 0, acc: [], nodes: [] } };
  const nodes: Record<string, number> = { ...inv.nodes };
  const acc: Record<string, number> = { ...effort.acc };

  const byRes = new Map<string, NodeRef[]>();
  for (const n of gatherNodes(root, content, islandIx)) {
    const list = byRes.get(n.res);
    if (list) list.push(n);
    else byRes.set(n.res, [n]);
  }
  const touched = new Map<string, number>();
  for (const res of [...byRes.keys()].sort()) {
    if (cat === "harvest" && res === harvested) continue;
    const list = byRes.get(res)!;
    const T = Math.min(...list.map((n) => n.regen));
    const before = acc[res] ?? 0;
    let a = before + e;
    while (a >= T) {
      let pick: NodeRef | undefined;
      let pickCharge = 0;
      for (const n of list) {
        const c = Math.min(nodes[n.key] ?? 0, n.max);
        if (c >= n.max) continue;
        if (!pick || c < pickCharge) {
          pick = n;
          pickCharge = c;
        }
      }
      if (!pick) {
        a = T;
        break;
      }
      if (!touched.has(pick.key)) touched.set(pick.key, nodes[pick.key] ?? 0);
      nodes[pick.key] = pickCharge + 1;
      a -= T;
    }
    if (a !== before) {
      if (a === 0) delete acc[res];
      else acc[res] = a;
      delta.acc.push([res, a - before]);
    }
  }
  for (const [key, was] of touched) delta.nodes.push([key, nodes[key]! - was]);
  const r: SaveRoot = {
    ...root,
    inventory: { ...inv, nodes, effort: { ...effort, total: effort.total + delta.total, work: effort.work + delta.work, acc } },
  };
  return { root: r, delta };
}
