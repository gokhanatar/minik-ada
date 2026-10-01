import type { Gather, SaveRoot } from "@minik/schema";
import type { ContentLookup } from "../../ports";
import { idIndex } from "../../shared/id-table";

/**
 * Kaynak noktaları ve depo tavanı okumaları (docs/23 §3.3, docs/24 §3.8–3.9). Saf; durum yazmaz.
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
  /** `Inventory.nodes` anahtarı: dekor `uid`, bina `uid#kaynak#k`. */
  key: string;
  uid: number;
  /** Aynı nesnedeki sıra (eşitlik bozmada uid'den sonra). */
  ord: number;
  res: string;
  yield: number;
  max: number;
  regen: number;
}

const MAX_SAFE = Number.MAX_SAFE_INTEGER;

/** Malzeme stoğu (economy sisteminin dalı; burada yalnızca okunur). */
export function stock(root: SaveRoot, id: string): number {
  const ix = idIndex(root, id);
  return ix < 0 ? 0 : root.inventory.materials[String(ix)] ?? 0;
}

/**
 * Depo tavanı: `Resource.caps[depoSeviyesi]` + uzmanlık grubu eki. Depo seviyesi ve ek, bina
 * seviyelerinin `capacity` alanından okunur (`storage.level`, `capBonus.<uzmanlık>.<kaynak>`).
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

/** Adadaki kaynak noktaları (uid, sonra nesne içi sıra). Envanterdeki/saklı nokta listede yoktur. */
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

/** Noktanın şarjı; içerik güncellemesiyle azami düşmüşse kıstırılır (docs/23 §5). Yeni nokta boş başlar. */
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
 * Emek Puanı ve havuz modeli (docs/24 §3.8): her tür için `acc[r] += e`; `acc >= T` oldukça o türün
 * en boş noktasına (eşitlikte en küçük uid) 1 şarj. Dolacak nokta yoksa en çok 1 şarj bekletilir.
 * Toplama kendi türünü yenilemez. Adada noktası olmayan tür birikim almaz (T içerikte noktadan okunur).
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
