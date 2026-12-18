import { expansion, type ContentLookup } from "@minik/core";
import { PARCEL_CELLS, type SaveRoot } from "@minik/schema";

/**
 * Parcel unlock view model (docs/09 §3.2-3.5, §3.8): pure reads. Cost depends on order, not on
 * position; the card shows Coins + materials + an AS badge and the pending milestone.
 */

const SIKKE = "cur.soft.sikke_01";

export interface CostLine {
  id: string;
  need: number;
  have: number;
}

export interface FrontierParcel {
  px: number;
  pz: number;
  /** Discovery kind key (silhouette under the fog), otherwise null. */
  discovery: string | null;
  /** Whether all requirements are met (the outline pulses). */
  ready: boolean;
  /** Whether the AS gate has been passed. */
  asOk: boolean;
}

export interface Card {
  px: number;
  pz: number;
  cost: CostLine[];
  as: number;
  level: number;
  milestone: string | null;
  discovery: string | null;
  ready: boolean;
  error: string | null;
}

export interface OpenDiscovery {
  px: number;
  pz: number;
  kind: string;
}

function balance(root: SaveRoot, id: string): number {
  const ix = root.idTable.indexOf(id);
  if (ix < 0) return 0;
  const table = id.startsWith("cur.") ? root.wallet.currencies : root.inventory.materials;
  return table[String(ix)] ?? 0;
}

function kindOf(rules: expansion.ParcelRules, defIx: number | undefined): string | null {
  return defIx === undefined ? null : (rules.discovery.kinds[defIx]?.key ?? null);
}

export function frontierParcels(root: SaveRoot, content: ContentLookup, islandIx = 0): FrontierParcel[] {
  const rules = expansion.parcelRules(content);
  const island = root.islands[islandIx];
  if (!rules || !island || island.parcels.length >= Math.min(rules.cap, expansion.PARCEL_MAX)) return [];
  const marks = expansion.discoveryMarks(expansion.islandSeed(root), rules);
  const c = card(root, content, 0, 0, islandIx);
  return expansion.frontier(root, rules, islandIx).map(([px, pz]) => ({
    px,
    pz,
    discovery: kindOf(rules, marks.get(`${px},${pz}`)),
    ready: c?.ready ?? false,
    asOk: c ? c.level >= c.as : false,
  }));
}

/** Card for the selected border parcel; null if there is no rule or no next row. */
export function card(root: SaveRoot, content: ContentLookup, px: number, pz: number, islandIx = 0): Card | null {
  const rules = expansion.parcelRules(content);
  const island = root.islands[islandIx];
  if (!rules || !island) return null;
  const row = expansion.nextRow(root, rules, islandIx);
  if (!row) return null;
  const cost: CostLine[] = [...(row.sikke > 0 ? [{ id: SIKKE, n: row.sikke }] : []), ...(row.materials ?? [])].map((m) => ({ id: m.id, need: m.n, have: balance(root, m.id) }));
  const milestone = row.milestone && expansion.milestoneStatus(root, rules, row.milestone, islandIx) !== "READY" ? row.milestone : null;
  const marks = expansion.discoveryMarks(expansion.islandSeed(root), rules);
  return {
    px,
    pz,
    cost,
    as: row.as,
    level: island.level,
    milestone,
    discovery: kindOf(rules, marks.get(`${px},${pz}`)),
    ready: island.level >= row.as && !milestone && cost.every((l) => l.have >= l.need),
    error: null,
  };
}

/** Markers on open parcels that have not been discovered yet. */
export function openDiscoveries(root: SaveRoot, content: ContentLookup, islandIx = 0): OpenDiscovery[] {
  const rules = expansion.parcelRules(content);
  const island = root.islands[islandIx];
  if (!rules || !island) return [];
  return island.parcels.filter((p) => p.discovery && !p.discovery.found).map((p) => ({ px: p.px, pz: p.pz, kind: kindOf(rules, p.discovery!.defIx) ?? "" }));
}

/** Which parcel a world point (m) is in. */
export const parcelAt = (x: number, z: number): [number, number] => [Math.floor(x / PARCEL_CELLS), Math.floor(z / PARCEL_CELLS)];

/** Parcel center (m). */
export const parcelCenter = (px: number, pz: number): { x: number; z: number } => ({ x: (px + 0.5) * PARCEL_CELLS, z: (pz + 0.5) * PARCEL_CELLS });

/** How many taps the discovery action takes (docs/09 §3.8: dig/break/clear, 3 taps). */
export const DISCOVERY_TAPS = 3;

/** Whether a tap is a "click" on screen (not a drag). */
export function isTap(down: { x: number; y: number; t: number }, up: { x: number; y: number; t: number }): boolean {
  return Math.hypot(up.x - down.x, up.y - down.y) < 12 && up.t - down.t < 600;
}
