import { int, TerrainChunk, type SaveRoot } from "@minik/schema";
import { z } from "zod";
import type { Command, CommandHandler, Ctx, Reject } from "../../commands/types";
import { reject } from "../../commands/types";
import { decodeChunk, LEVEL_MAX, LEVEL_WATER, majorityLevel, PAINT_BASE_IDS, PAINT_OVER_IDS, RAMP_W, terrainOf } from "../../shared/terrain";
import { writeChunks, type ChunkBefore } from "./encode";
import { cellKey, occupancy } from "./occupancy";
import { planLevels, planPaint, planRamp, type Plan } from "./rules";

/**
 * Terrain (docs/17): paint, level, flatten, ramp. All free (K20), atomic and
 * undoable; one stroke is one command = one undo step. The inverse command writes back the previous
 * values of the changed chunks as is (`terrain.restore`), so undo(do) = identity.
 *
 * Tool gates (docs/17 §3.6) apply only to player-originated commands: paint AS 9,
 * height/ramp AS 14, water AS 16 (KT2 proxy). `terrain.flatten` is placement's "flatten"
 * fix; it is usable even if the height tool is not unlocked.
 */

export const TERRAIN_UNLOCK = { paint: 9, height: 14, water: 16 } as const;
/** A stroke is at most 256 cells (docs/17 §3.6). */
export const STROKE_MAX = 256;

const CellI = int().min(-64).max(63);
const Cells = z.array(z.tuple([CellI, CellI])).min(1).max(STROKE_MAX);
const IslandIx = int().min(0).max(7).default(0);

const Paint = z.object({
  island: IslandIx,
  cells: Cells,
  layer: z.enum(["base", "over"]),
  /** Base: PAINT_BASE_IDS index; top: PAINT_OVER_IDS index (0 = erase). */
  paint: int().min(0).max(15),
});
type Paint = z.infer<typeof Paint>;

const SetLevel = z
  .object({
    island: IslandIx,
    cells: Cells,
    /** Absolute target. -1 only turns a level 0 cell into water (water brush, docs/17 §3.5). */
    level: int().min(LEVEL_WATER).max(LEVEL_MAX).optional(),
    /** Raise/lower: at most 1 level per cell; no effect on water cells or below 0. */
    delta: z.union([z.literal(1), z.literal(-1)]).optional(),
  })
  .refine((p) => (p.level === undefined) !== (p.delta === undefined), { message: "level xor delta" });
type SetLevel = z.infer<typeof SetLevel>;

const Flatten = z.object({
  island: IslandIx,
  cells: Cells,
  /** Otherwise the cells' majority level (the lower on ties). */
  level: int().min(0).max(LEVEL_MAX).optional(),
});
type Flatten = z.infer<typeof Flatten>;

const SetRamp = z.object({
  island: IslandIx,
  cell: z.tuple([CellI, CellI]),
  /** 0 remove, 1 north K, 2 east D, 3 south G, 4 west B (exit direction). */
  dir: int().min(0).max(RAMP_W),
});
type SetRamp = z.infer<typeof SetRamp>;

const Restore = z.object({
  island: IslandIx,
  chunks: z
    .array(z.object({ px: int().min(-6).max(5), pz: int().min(-6).max(5), chunk: TerrainChunk.nullable() }))
    .min(1)
    .max(64),
});
type Restore = z.infer<typeof Restore>;

function withIsland(root: SaveRoot, ix: number, fn: (i: SaveRoot["islands"][number]) => SaveRoot["islands"][number]): SaveRoot {
  return { ...root, islands: root.islands.map((isl, k) => (k === ix ? fn(isl) : isl)) };
}

function gate(root: SaveRoot, ix: number, ctx: Ctx, need: number): Reject | null {
  if (ctx.meta.origin !== "player") return null;
  const level = root.islands[ix]!.level;
  return level < need ? reject("TERRAIN_LOCKED", String(need)) : null;
}

/** If no cell changes, no command is produced; the reasons are the codes of the skipped cells. */
function emptyPlan(plan: Plan): Reject | null {
  if (plan.changed > 0) return null;
  return reject("TERRAIN_NO_CHANGE", ...plan.skipped.map((s) => s.code));
}

function commitPlan(root: SaveRoot, ix: number, plan: Plan, kind: string) {
  const { terrain, before } = plan.edit.commit();
  return {
    root: withIsland(root, ix, (i) => ({ ...i, terrain })),
    events: [
      {
        type: "terrain.changed",
        data: { island: ix, kind, chunks: before.map((b) => [b.px, b.pz]), skipped: plan.skipped, removedRamps: plan.removedRamps },
      },
    ],
    inverse: before.length ? [restoreCommand(ix, before)] : [],
  };
}

const restoreCommand = (island: number, chunks: ChunkBefore[]): Command => ({ type: "terrain.restore", payload: { island, chunks } });

const waterTouched = (root: SaveRoot, p: SetLevel) =>
  p.level === LEVEL_WATER || (p.level !== undefined && p.cells.some(([x, z]) => terrainOf(root.islands[p.island]!).level(x, z) === LEVEL_WATER));

function levelTarget(p: SetLevel): (cur: number) => number | "range" {
  if (p.delta !== undefined) {
    const d = p.delta;
    return (cur) => (cur === LEVEL_WATER || cur + d < 0 || cur + d > LEVEL_MAX ? "range" : cur + d);
  }
  const level = p.level!;
  return (cur) => (level === LEVEL_WATER && cur !== 0 && cur !== LEVEL_WATER ? "range" : level);
}

function flattenTarget(root: SaveRoot, p: Flatten): number {
  if (p.level !== undefined) return p.level;
  const t = terrainOf(root.islands[p.island]!);
  return majorityLevel(p.cells.filter(([x, z]) => t.open(x, z)).map(([x, z]) => t.level(x, z)));
}

export const terrainPaint: CommandHandler<Paint> = {
  type: "terrain.paint",
  schema: Paint,
  undoable: true,
  important: false,
  labelKey: "undo.terrain",
  validate(root, p, ctx) {
    if (!root.islands[p.island]) return reject("no_island");
    const table = p.layer === "base" ? PAINT_BASE_IDS : PAINT_OVER_IDS;
    if (p.paint >= table.length || (p.layer === "base" && p.paint < 0)) return reject("unknown_paint", String(p.paint));
    return gate(root, p.island, ctx, TERRAIN_UNLOCK.paint) ?? emptyPlan(planPaint(root, p.island, p.cells, p.layer, p.paint));
  },
  apply(root, p) {
    const res = commitPlan(root, p.island, planPaint(root, p.island, p.cells, p.layer, p.paint), "paint");
    // The paint ID was not in the event; the Island Notebook's Theme page (docs/26 §3.2) reads which ground paint was applied from here.
    const id = (p.layer === "base" ? PAINT_BASE_IDS : PAINT_OVER_IDS)[p.paint] ?? null;
    return { ...res, events: [...res.events, { type: "terrain.paintApplied", data: { island: p.island, layer: p.layer, paint: id } }] };
  },
};

export const terrainSetLevel: CommandHandler<SetLevel> = {
  type: "terrain.setLevel",
  schema: SetLevel,
  undoable: true,
  important: false,
  labelKey: "undo.terrain",
  validate(root, p, ctx) {
    if (!root.islands[p.island]) return reject("no_island");
    const need = waterTouched(root, p) ? TERRAIN_UNLOCK.water : TERRAIN_UNLOCK.height;
    return gate(root, p.island, ctx, need) ?? emptyPlan(planLevels(root, ctx.content, p.island, p.cells, levelTarget(p)));
  },
  apply(root, p, ctx) {
    return commitPlan(root, p.island, planLevels(root, ctx.content, p.island, p.cells, levelTarget(p)), "level");
  },
};

export const terrainFlatten: CommandHandler<Flatten> = {
  type: "terrain.flatten",
  schema: Flatten,
  undoable: true,
  important: false,
  labelKey: "undo.terrain",
  validate(root, p, ctx) {
    if (!root.islands[p.island]) return reject("no_island");
    const level = flattenTarget(root, p);
    return emptyPlan(planLevels(root, ctx.content, p.island, p.cells, () => level));
  },
  apply(root, p, ctx) {
    const level = flattenTarget(root, p);
    return commitPlan(root, p.island, planLevels(root, ctx.content, p.island, p.cells, () => level), "flatten");
  },
};

export const terrainSetRamp: CommandHandler<SetRamp> = {
  type: "terrain.setRamp",
  schema: SetRamp,
  undoable: true,
  important: false,
  labelKey: "undo.terrain",
  validate(root, p, ctx) {
    if (!root.islands[p.island]) return reject("no_island");
    return gate(root, p.island, ctx, TERRAIN_UNLOCK.height) ?? emptyPlan(planRamp(root, ctx.content, p.island, p.cell, p.dir));
  },
  apply(root, p, ctx) {
    return commitPlan(root, p.island, planRamp(root, ctx.content, p.island, p.cell, p.dir), "ramp");
  },
};

/**
 * Raw write-back: used on the undo/redo path. It cannot change the level of a cell under an object
 * (the invariant holds on every path).
 */
export const terrainRestore: CommandHandler<Restore> = {
  type: "terrain.restore",
  schema: Restore,
  undoable: true,
  important: false,
  labelKey: "undo.terrain",
  validate(root, p, ctx) {
    const island = root.islands[p.island];
    if (!island) return reject("no_island");
    const occ = occupancy(root, ctx.content, p.island);
    for (const e of p.chunks) {
      if (e.chunk && (e.chunk.px !== e.px || e.chunk.pz !== e.pz)) return reject("bad_chunk", `${e.px},${e.pz}`);
      const cur = island.terrain.find((c) => c.px === e.px && c.pz === e.pz);
      const a = cur ? decodeChunk(cur).h : null;
      const b = e.chunk ? decodeChunk(e.chunk).h : null;
      for (let i = 0; i < 64; i++) {
        if ((a?.[i] ?? 0) === (b?.[i] ?? 0)) continue;
        if (occ.has(cellKey(e.px * 8 + (i % 8), e.pz * 8 + Math.floor(i / 8)))) return reject("TERRAIN_SPLITS_OBJECT", `${e.px},${e.pz}:${i}`);
      }
    }
    return null;
  },
  apply(root, p) {
    const island = root.islands[p.island]!;
    const before: ChunkBefore[] = p.chunks.map((e) => ({ px: e.px, pz: e.pz, chunk: island.terrain.find((c) => c.px === e.px && c.pz === e.pz) ?? null }));
    const terrain = writeChunks(island.terrain, p.chunks);
    return {
      root: withIsland(root, p.island, (i) => ({ ...i, terrain })),
      events: [{ type: "terrain.changed", data: { island: p.island, kind: "restore", chunks: p.chunks.map((c) => [c.px, c.pz]) } }],
      inverse: [restoreCommand(p.island, before)],
    };
  },
};

export const terrainHandlers = [terrainPaint, terrainSetLevel, terrainFlatten, terrainSetRamp, terrainRestore];

export {
  CHUNK_CELLS,
  decodeChunk,
  encodeChunk,
  groundYU,
  LEVEL_MAX,
  LEVEL_WATER,
  majorityLevel,
  PAINT_BASE_IDS,
  PAINT_BASE_PRIORITY,
  PAINT_OVER_IDS,
  paintBase,
  paintByte,
  paintOver,
  RAMP_E,
  RAMP_N,
  RAMP_NONE,
  RAMP_S,
  RAMP_STEP,
  RAMP_W,
  rampValid,
  TERRAIN_STEP_U,
  terrainLevelAt,
  terrainOf,
  WATER_FLOOR_U,
  WATER_SURFACE_U,
  type ChunkCells,
  type TerrainRead,
} from "../../shared/terrain";
export { decodeHeights, decodePaint, decodeRamps, encodeHeights, encodePaint, encodeRamps, fromBase64, toBase64, TerrainEdit } from "./encode";
export { objectFootprint } from "./occupancy";
export type { TerrainCode } from "./rules";
