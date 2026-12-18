import type { Island } from "@minik/schema";
import type { ImportReport } from "../save/snapshot-import";
import type { IslandSnapshot, SnapshotName } from "../save/snapshot-island";
import { deepFreeze } from "../shared/invariants";

/**
 * Read-only visit view model (docs/29 §3.3, docs/46 §3.6 "visit mode is a separate read-only
 * store instance"). Produces render input from a snapshot; there is no command pipeline and it does not touch
 * player state. IDs are given as resolved text (the view does not know the ID table).
 */

export interface VisitObject {
  uid: number;
  id: string;
  pos: readonly [number, number, number];
  yaw: number;
  tilt: number;
  scale: readonly [number, number, number];
  colors: readonly [number, number, number];
}

export interface VisitView {
  /** Same shape as the input of the current island view (`IslandView.build`). */
  island: Island;
  objects: readonly VisitObject[];
  buildings: readonly { uid: number; id: string; level: number }[];
  residents: readonly string[];
  name: SnapshotName;
  owner: { emblem: readonly [number, number, number]; nameText?: string };
  level: number;
  phase: string | null;
  contentVersion: string;
  quarantined: number;
  legacyParts: number;
}

export function buildVisitView(snap: IslandSnapshot, report?: ImportReport): VisitView {
  const s = snap.island;
  const island: Island = {
    id: 1,
    kind: s.kind,
    name: s.name,
    visibility: "private",
    level: s.level,
    cp: 0,
    parcels: s.parcels.map((p) => ({ px: p.px, pz: p.pz, order: p.order })),
    terrain: s.terrain,
    zones: s.zones,
    objects: s.objects,
    objectExtra: s.objectExtra,
    activePets: [],
    detail: s.detail,
    uniqueSeen: [],
  };
  const objects: VisitObject[] = s.objects.map((o) => ({
    uid: o[0],
    id: snap.ids[o[1]]!,
    pos: [o[2], o[3], o[4]],
    yaw: o[5],
    tilt: o[6],
    scale: [o[7], o[8], o[9]],
    colors: [o[10], o[11], o[12]],
  }));
  const view: VisitView = {
    island,
    objects,
    buildings: snap.buildings.map((b) => ({ uid: b.objectUid, id: snap.ids[b.ref]!, level: b.level })),
    residents: snap.residents.map((r) => snap.ids[r.ref]!),
    name: s.name,
    owner: { emblem: snap.owner.emblem, ...(snap.owner.nameText !== undefined ? { nameText: snap.owner.nameText } : {}) },
    level: s.level,
    phase: snap.clock.phaseOverride ?? null,
    contentVersion: snap.contentVer,
    quarantined: report?.quarantined ?? 0,
    legacyParts: report?.legacyParts ?? 0,
  };
  return deepFreeze(view);
}
