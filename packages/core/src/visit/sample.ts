import { ContentId, Deg, Emblem, int, ScaleQ, U, type IslandObjectTuple } from "@minik/schema";
import { z } from "zod";
import { SNAPSHOT_FORMAT, type IslandSnapshot } from "../save/snapshot-island";
import { encodeMinik } from "../save/snapshot-minik";

/**
 * Embedded sample island source (`packages/content/islands/<id>.json`, docs/29 §3.2). Written by hand,
 * validated in the content compiler; at runtime it is converted to an `IslandSnapshot` and a `.minik` container
 * and passes through the SAME validator (`importIsland`) as player files.
 */

/** At most 200 KB per island (docs/29 §3.2). */
export const SAMPLE_ISLAND_MAX_BYTES = 200 * 1024;

export const SampleObject = z.strictObject({
  ref: ContentId,
  pos: z.tuple([U, U, U]),
  yaw: Deg.default(0),
  scale: ScaleQ.default(4),
  colors: z.array(int().min(0).max(255)).max(3).default([]),
});

export const SampleIsland = z.strictObject({
  id: z.string().regex(/^sample\.island\.[a-z][a-z0-9_]{1,31}_[0-9]{2}$/),
  formatVer: int().min(1),
  since: z.string(),
  nameKey: z.string(),
  emblem: Emblem,
  level: int().min(1).max(40),
  parcels: z.array(z.tuple([int().min(-6).max(5), int().min(-6).max(5)])).min(1).max(144),
  phase: z.string().max(32).optional(),
  objects: z.array(SampleObject).max(2_000),
});
export type SampleIsland = z.infer<typeof SampleIsland>;

/** Deterministic: the ID table is alphabetical, uids are 1..n in source order. */
export function sampleToSnapshot(src: SampleIsland, o: { contentVersion: string; saveVersion: number }): IslandSnapshot {
  const ids = [...new Set(src.objects.map((x) => x.ref))].sort();
  const ix = new Map(ids.map((id, i) => [id, i]));
  const objects: IslandObjectTuple[] = src.objects.map((x, i) => {
    const s = x.scale;
    const c = x.colors;
    return [i + 1, ix.get(x.ref)!, x.pos[0], x.pos[1], x.pos[2], x.yaw, 0, s, s, s, c[0] ?? 0, c[1] ?? 0, c[2] ?? 0, 0];
  });
  return {
    formatVer: SNAPSHOT_FORMAT,
    contentVer: o.contentVersion,
    saveVersion: o.saveVersion,
    owner: { emblem: src.emblem, nameStatus: "local_ok" },
    ids,
    island: {
      kind: "home",
      name: { emblem: src.emblem, status: "local_ok" },
      level: src.level,
      parcels: src.parcels.map(([px, pz], order) => ({ px, pz, order })),
      terrain: [],
      zones: [],
      objects,
      objectExtra: {},
      detail: { used: 0, cap: 300 },
    },
    buildings: [],
    creations: [],
    drawings: [],
    character: {},
    pets: [],
    residents: [],
    clock: { cycleMs: 0, dayCount: 0, ...(src.phase !== undefined ? { phaseOverride: src.phase } : {}) },
    stats: { level: src.level, objects: objects.length, playTimeMs: 0 },
    publishablePlans: [],
  };
}

/** `.minik` (`island_snapshot`) bytes of the sample island; header timestamp 0 (deterministic). */
export function sampleToMinik(raw: unknown, o: { contentVersion: string; saveVersion: number }): { ok: true; bytes: Uint8Array; id: string } | { ok: false; detail: string } {
  const parsed = SampleIsland.safeParse(raw);
  if (!parsed.success) return { ok: false, detail: parsed.error.issues.slice(0, 3).map((i) => `${i.path.join(".")}: ${i.message}`).join("; ") };
  const snap = sampleToSnapshot(parsed.data, o);
  const bytes = encodeMinik({
    kind: "island_snapshot",
    header: {
      kind: "island_snapshot",
      saveVersion: o.saveVersion,
      contentVersion: o.contentVersion,
      appVersion: "sample",
      platform: "build",
      exportedAt: 0,
      island: { name: snap.island.name },
      as: snap.island.level,
      playTimeSec: 0,
      objectCount: snap.island.objects.length,
    },
    snap,
  });
  return { ok: true, bytes, id: parsed.data.id };
}
