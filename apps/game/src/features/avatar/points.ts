import { gatherNodes, idIndex, pathing, storageCap, type ContentLookup } from "@minik/core";
import type { SaveRoot, Spatial } from "@minik/schema";

/**
 * World interaction points and gather nodes (docs/12 §3.4-3.5, docs/23 §3.3-3.4). Pure
 * reads: positions in meters, direction (fx, fz) a unit vector (core yaw: x' = x cos + z sin).
 */

export interface WorldPoint {
  uid: number;
  ref: string;
  id: string;
  kind: string;
  animKey: string;
  x: number;
  /** Point height (m, relative to the object base). */
  y: number;
  z: number;
  fx: number;
  fz: number;
}

const U = 16;
const DEG = Math.PI / 180;
/** Sitting class: sits at the root point (the others play standing). */
export const SEATED = new Set(["sit", "rest", "sleep"]);

function spatialOf(root: SaveRoot, content: ContentLookup, uid: number, ref: string): Spatial | undefined {
  const def = content.get<{ spatial?: Spatial; levels?: { spatial?: Spatial }[] }>(ref);
  if (!def) return undefined;
  if (def.spatial) return def.spatial;
  const st = root.buildings.find((b) => b.objectUid === uid);
  return st ? def.levels?.[st.level - 1]?.spatial : undefined;
}

/** Interaction points open to the player; if `uid` is given, only that object's. */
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

/** Footprint cells of the object (empty if none). */
export function footprintOf(root: SaveRoot, content: ContentLookup, uid: number): Array<[number, number]> {
  return pathing.islandFootprints(root, content).find((f) => f.uid === uid)?.cells ?? [];
}

/** Object pivot (m). */
export function pivotOf(root: SaveRoot, uid: number, islandIx = 0): { x: number; z: number } | null {
  const o = root.islands[islandIx]?.objects.find((t) => t[0] === uid);
  return o ? { x: o[2] / U, z: o[4] / U } : null;
}

export type GatherCheck = { ok: true; res: string } | { ok: false; why: "not_a_node" | "empty" | "storage_full"; res?: string };

/** Pre-check for a decor gather node (docs/23 §3.4 step 2): is there a charge, is storage full. */
export function gatherCheck(root: SaveRoot, content: ContentLookup, uid: number, islandIx = 0): GatherCheck {
  const n = gatherNodes(root, content, islandIx).find((x) => x.uid === uid && x.key === String(uid));
  if (!n) return { ok: false, why: "not_a_node" };
  if (Math.min(root.inventory.nodes[n.key] ?? 0, n.max) <= 0) return { ok: false, why: "empty", res: n.res };
  const ix = idIndex(root, n.res);
  const have = ix < 0 ? 0 : (root.inventory.materials[String(ix)] ?? 0);
  if (have >= storageCap(root, content, n.res)) return { ok: false, why: "storage_full", res: n.res };
  return { ok: true, res: n.res };
}

/** Whether the decor definition is a gather node (building nodes are gathered from the building panel). */
export function isDecorNode(content: ContentLookup, ref: string): boolean {
  return !!content.get<{ gather?: unknown }>(ref)?.gather;
}

/** Whether the decor definition has a player interaction point (buildings go to their own panel). */
export function hasPlayerPoints(content: ContentLookup, ref: string): boolean {
  return !!content.get<{ spatial?: Spatial }>(ref)?.spatial?.interactionPoints?.some((p) => p.for.includes("player"));
}

/** Currency / material amount (via the idTable index). */
export function amountOf(root: SaveRoot, id: string): number {
  const ix = idIndex(root, id);
  if (ix < 0) return 0;
  return id.startsWith("cur.") ? (root.wallet.currencies[String(ix)] ?? 0) : (root.inventory.materials[String(ix)] ?? 0);
}

/** Material / currency ID -> HUD icon ID (`res.raw.wood_01` -> `res.wood`). */
export function iconIdOf(id: string): string {
  const [dom, , name] = id.split(".");
  const base = (name ?? "").replace(/_\d+$/, "");
  return dom === "cur" ? `cur.${base}` : `res.${base}`;
}
