import { ContentId, count, Emblem, GameMs, int, IslandObjectTuple, Meta, NameStatus, Parcel, TerrainChunk, Uid, type SaveRoot } from "@minik/schema";
import { z } from "zod";

/**
 * Island snapshot `IslandSnapshot` (docs/47 §4.2.14, docs/41 §4.2 `SNAP`): the visit payload,
 * the visible section of a `.minik` file and the format of embedded sample islands. Pure; knows no content.
 *
 * Privacy: no player/device ID, currency, inventory, quests, settings or local tags. Top-level
 * objects are strict (field allowlist; an unknown field is a schema error, docs/41 §4.2).
 * Field order is fixed: MessagePack keys are written in this order (byte-identical rewrite).
 */

export const SNAPSHOT_FORMAT = 1;

/** Docs/41 §8 absolute caps (import step 9). */
export const SNAPSHOT_LIMITS = {
  objects: 20_000,
  parcels: 144,
  creations: 1_000,
  drawings: 60,
  blueprints: 200,
  buildings: 2_000,
} as const;

const Loose = z.array(z.looseObject({}));
const NameText = z.string().max(64);

/** A name is carried as text only if it passed the filter; otherwise as an emblem (docs/32 §3.6). */
export const SHOWN_NAME: ReadonlySet<string> = new Set(["local_ok", "approved"]);

export const SnapshotName = z.strictObject({ text: NameText.optional(), emblem: Emblem, status: NameStatus });

export const SnapshotParcel = z.strictObject({
  px: Parcel.shape.px,
  pz: Parcel.shape.pz,
  order: count(),
  theme: int().min(0).optional(),
});

export const SnapshotIsland = z.strictObject({
  kind: z.enum(["home", "second", "seasonal"]),
  name: SnapshotName,
  level: int().min(1).max(40),
  parcels: z.array(SnapshotParcel).max(SNAPSHOT_LIMITS.parcels),
  terrain: z.array(TerrainChunk).max(SNAPSHOT_LIMITS.parcels),
  zones: Loose,
  objects: z.array(IslandObjectTuple),
  objectExtra: z.record(z.string(), z.looseObject({})),
  detail: z.strictObject({ used: count(), cap: count() }),
});

export const SnapshotBuilding = z.strictObject({
  objectUid: Uid,
  ref: int().min(0),
  level: int().min(1).max(7),
  spec: z.string().max(64).optional(),
  skin: int().min(0).optional(),
});

export const SnapshotResident = z.strictObject({ ref: int().min(0) });

export const SnapshotClock = z.strictObject({
  cycleMs: Meta.shape.clock.shape.cycleMs,
  dayCount: count(),
  phaseOverride: z.string().max(32).optional(),
  weatherOverride: z.string().max(32).optional(),
});

export const IslandSnapshot = z.strictObject({
  formatVer: int().min(1),
  contentVer: z.string().max(16),
  saveVersion: int().min(1),
  owner: z.strictObject({ emblem: Emblem, nameText: NameText.optional(), nameStatus: NameStatus }),
  /** Embedded ID table; `objects[i][1]`, `buildings[].ref`, `residents[].ref`, `parcels[].theme` index into it. */
  ids: z.array(ContentId).max(65_536),
  island: SnapshotIsland,
  buildings: z.array(SnapshotBuilding).max(SNAPSHOT_LIMITS.buildings),
  creations: Loose,
  drawings: Loose,
  character: z.looseObject({}),
  pets: Loose,
  residents: z.array(SnapshotResident).max(64),
  clock: SnapshotClock,
  stats: z.strictObject({ level: int().min(1).max(40), objects: count(), playTimeMs: GameMs }),
  publishablePlans: z.array(z.string().max(64)).max(SNAPSHOT_LIMITS.blueprints),
});
export type IslandSnapshot = z.infer<typeof IslandSnapshot>;
export type SnapshotName = z.infer<typeof SnapshotName>;

export interface DeriveOptions {
  /** false: drawings come through empty (docs/32 §3.8). */
  includeDrawings?: boolean;
  islandIx?: number;
}

const PRIVATE_KEYS = new Set(["name", "label", "labels", "text", "playerId", "deviceId"]);

/** Strips name/tag/ID fields from loose branches (local tags never leave the device, docs/32 §3.1). */
function scrub(list: readonly Record<string, unknown>[]): Record<string, unknown>[] {
  return list.map((o) => Object.fromEntries(Object.entries(o).filter(([k]) => !PRIVATE_KEYS.has(k))));
}

function shownName(n: { text?: string | undefined; emblem: readonly [number, number, number]; status: string }): SnapshotName {
  const show = n.text !== undefined && SHOWN_NAME.has(n.status);
  return { ...(show ? { text: n.text! } : {}), emblem: [n.emblem[0], n.emblem[1], n.emblem[2]], status: n.status as SnapshotName["status"] };
}

/** `deriveSnapshot(state, {includeDrawings})` (docs/41 §3.10): saf, belirleyici. */
export function deriveSnapshot(root: SaveRoot, opts: DeriveOptions = {}): IslandSnapshot {
  const isl = root.islands[opts.islandIx ?? 0];
  if (!isl) throw new Error("ada yok");

  const uids = new Set(isl.objects.map((o) => o[0]));
  const buildings = root.buildings.filter((b) => uids.has(b.objectUid));
  const residents = root.npcs.filter((n) => n.met && !n.visit);
  const used = new Set<number>();
  for (const o of isl.objects) used.add(o[1]);
  for (const b of buildings) used.add(b.defIx);
  for (const n of residents) used.add(n.defIx);
  for (const p of isl.parcels) if (p.theme !== undefined) used.add(p.theme);

  const map = new Map<number, number>();
  const ids: string[] = [];
  for (const ix of [...used].sort((a, b) => a - b)) {
    const id = root.idTable[ix];
    if (id === undefined) continue;
    map.set(ix, ids.length);
    ids.push(id);
  }

  const objects: IslandObjectTuple[] = [];
  for (const o of isl.objects) {
    const ref = map.get(o[1]);
    if (ref === undefined) continue;
    const t = [...o] as IslandObjectTuple;
    t[1] = ref;
    objects.push(t);
  }
  const keptUids = new Set(objects.map((o) => String(o[0])));
  const objectExtra = Object.fromEntries(Object.entries(isl.objectExtra).filter(([k]) => keptUids.has(k)));
  const owner = root.player.displayName ? shownName({ text: root.player.displayName.text, emblem: root.player.displayName.emblem, status: root.player.displayName.status }) : shownName(isl.name);
  const c = root.meta.clock;

  return {
    formatVer: SNAPSHOT_FORMAT,
    contentVer: root.meta.contentVersion,
    saveVersion: root.meta.saveVersion,
    owner: { emblem: owner.emblem, ...(owner.text !== undefined ? { nameText: owner.text } : {}), nameStatus: owner.status },
    ids,
    island: {
      kind: isl.kind,
      name: shownName(isl.name),
      level: isl.level,
      parcels: isl.parcels.map((p) => {
        const theme = p.theme === undefined ? undefined : map.get(p.theme);
        return { px: p.px, pz: p.pz, order: p.order, ...(theme !== undefined ? { theme } : {}) };
      }),
      terrain: isl.terrain.map((c) => ({ px: c.px, pz: c.pz, height: c.height, paint: c.paint, ...(c.ramps ? { ramps: [...c.ramps] } : {}) })),
      zones: scrub(isl.zones),
      objects,
      objectExtra,
      detail: { used: isl.detail.used, cap: isl.detail.cap },
    },
    buildings: buildings.map((b) => ({
      objectUid: b.objectUid,
      ref: map.get(b.defIx)!,
      level: b.level,
      ...(b.spec !== undefined ? { spec: b.spec } : {}),
      ...(b.skin !== undefined ? { skin: b.skin } : {}),
    })),
    // Filled in once the creation and pet formats are finalized in their systems (report: open items).
    creations: [],
    drawings: opts.includeDrawings ? scrub(root.drawings) : [],
    character: {},
    pets: [],
    residents: residents.map((n) => ({ ref: map.get(n.defIx)! })),
    clock: {
      cycleMs: c.cycleMs,
      dayCount: c.dayCount,
      ...(c.phaseOverride !== undefined ? { phaseOverride: c.phaseOverride } : {}),
      ...(c.weatherOverride !== undefined ? { weatherOverride: c.weatherOverride } : {}),
    },
    stats: { level: isl.level, objects: objects.length, playTimeMs: root.meta.playTimeMs },
    publishablePlans: [],
  };
}

/**
 * Private section of the full backup (`PRIV`, docs/41 §4.2): the save's persistent root with what
 * does not go into the file removed (device ID, entitlement cache, purchase records, undo, Recycle Bin).
 * Island data is duplicated with `SNAP`: `PRIV` is the single source of truth for restore, so the
 * ID table comes back losslessly without remapping (a deliberate deviation from docs/41, reported).
 *
 * Version vector (docs/40 §3.4): `vv[deviceId] = seq` if there were local changes since the last sync.
 */
export function derivePrivate(root: SaveRoot): Record<string, unknown> {
  const { deviceId, ...meta } = root.meta;
  const changed = root.meta.sync.lastUploadedSeq !== root.meta.seq;
  const vector = changed ? { ...root.meta.sync.vector, [deviceId]: root.meta.seq } : root.meta.sync.vector;
  return {
    ...root,
    meta: { ...meta, sync: { ...meta.sync, vector } },
    wallet: { ...root.wallet, entitlements: [] },
    purchases: [],
    trash: [],
    undo: [],
  };
}
