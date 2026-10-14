import { gatherNodes, idIndex, pathing, storageCap, type ContentLookup } from "@minik/core";
import type { SaveRoot, Spatial } from "@minik/schema";

/**
 * Dünya etkileşim noktaları ve toplama düğümleri (docs/12 §3.4–3.5, docs/23 §3.3–3.4). Saf
 * okumalar: konumlar metre, yön (fx, fz) birim vektör (core yaw: x' = x cos + z sin).
 */

export interface WorldPoint {
  uid: number;
  ref: string;
  id: string;
  kind: string;
  animKey: string;
  x: number;
  /** Nokta yüksekliği (m, nesne tabanına göre). */
  y: number;
  z: number;
  fx: number;
  fz: number;
}

const U = 16;
const DEG = Math.PI / 180;
/** Oturma sınıfı: kök noktaya oturur (diğerleri ayakta oynar). */
export const SEATED = new Set(["sit", "rest", "sleep"]);

function spatialOf(root: SaveRoot, content: ContentLookup, uid: number, ref: string): Spatial | undefined {
  const def = content.get<{ spatial?: Spatial; levels?: { spatial?: Spatial }[] }>(ref);
  if (!def) return undefined;
  if (def.spatial) return def.spatial;
  const st = root.buildings.find((b) => b.objectUid === uid);
  return st ? def.levels?.[st.level - 1]?.spatial : undefined;
}

/** Oyuncuya açık etkileşim noktaları; `uid` verilirse yalnızca o nesnenin. */
export function playerPoints(root: SaveRoot, content: ContentLookup, uid?: number, islandIx = 0): WorldPoint[] {
  const island = root.islands[islandIx];
  if (!island) return [];
  const out: WorldPoint[] = [];
  for (const o of island.objects) {
    if (uid !== undefined && o[0] !== uid) continue;
    const ref = root.idTable[o[1]];
    if (!ref) continue;
    const ips = spatialOf(root, content, o[0], ref)?.interactionPoints;
    if (!ips) continue;
    const a = o[5] * DEG;
    const c = Math.cos(a);
    const s = Math.sin(a);
    for (const ip of ips) {
      if (!ip.for.includes("player")) continue;
      const [px, py, pz] = ip.pos;
      const b = (o[5] + ip.yaw) * DEG;
      out.push({
        uid: o[0],
        ref,
        id: ip.id,
        kind: ip.kind,
        animKey: ip.animKey,
        x: (o[2] + px * c + pz * s) / U,
        y: (o[3] + py) / U,
        z: (o[4] + pz * c - px * s) / U,
        fx: Math.sin(b),
        fz: Math.cos(b),
      });
    }
  }
  return out;
}

/** Nesnenin ayak izi hücreleri (yoksa boş). */
export function footprintOf(root: SaveRoot, content: ContentLookup, uid: number): Array<[number, number]> {
  return pathing.islandFootprints(root, content).find((f) => f.uid === uid)?.cells ?? [];
}

/** Nesne pivotu (m). */
export function pivotOf(root: SaveRoot, uid: number, islandIx = 0): { x: number; z: number } | null {
  const o = root.islands[islandIx]?.objects.find((t) => t[0] === uid);
  return o ? { x: o[2] / U, z: o[4] / U } : null;
}

export type GatherCheck = { ok: true; res: string } | { ok: false; why: "not_a_node" | "empty" | "storage_full"; res?: string };

/** Dekor toplama düğümü ön denetimi (docs/23 §3.4 adım 2): şarj var mı, depo dolu mu. */
export function gatherCheck(root: SaveRoot, content: ContentLookup, uid: number, islandIx = 0): GatherCheck {
  const n = gatherNodes(root, content, islandIx).find((x) => x.uid === uid && x.key === String(uid));
  if (!n) return { ok: false, why: "not_a_node" };
  if (Math.min(root.inventory.nodes[n.key] ?? 0, n.max) <= 0) return { ok: false, why: "empty", res: n.res };
  const ix = idIndex(root, n.res);
  const have = ix < 0 ? 0 : (root.inventory.materials[String(ix)] ?? 0);
  if (have >= storageCap(root, content, n.res)) return { ok: false, why: "storage_full", res: n.res };
  return { ok: true, res: n.res };
}

/** Dekor tanımı toplama düğümü mü (bina düğümleri bina panelinden toplanır). */
export function isDecorNode(content: ContentLookup, ref: string): boolean {
  return !!content.get<{ gather?: unknown }>(ref)?.gather;
}

/** Dekor tanımında oyuncu etkileşim noktası var mı (binalar kendi paneline gider). */
export function hasPlayerPoints(content: ContentLookup, ref: string): boolean {
  return !!content.get<{ spatial?: Spatial }>(ref)?.spatial?.interactionPoints?.some((p) => p.for.includes("player"));
}

/** Para birimi / malzeme miktarı (idTable dizini üzerinden). */
export function amountOf(root: SaveRoot, id: string): number {
  const ix = idIndex(root, id);
  if (ix < 0) return 0;
  return id.startsWith("cur.") ? (root.wallet.currencies[String(ix)] ?? 0) : (root.inventory.materials[String(ix)] ?? 0);
}

/** Malzeme / para kimliği -> HUD ikon kimliği (`res.raw.wood_01` -> `res.wood`). */
export function iconIdOf(id: string): string {
  const [dom, , name] = id.split(".");
  const base = (name ?? "").replace(/_\d+$/, "");
  return dom === "cur" ? `cur.${base}` : `res.${base}`;
}
