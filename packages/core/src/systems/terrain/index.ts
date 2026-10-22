import { int, TerrainChunk, type SaveRoot } from "@minik/schema";
import { z } from "zod";
import type { Command, CommandHandler, Ctx, Reject } from "../../commands/types";
import { reject } from "../../commands/types";
import { decodeChunk, LEVEL_MAX, LEVEL_WATER, majorityLevel, PAINT_BASE_IDS, PAINT_OVER_IDS, RAMP_W, terrainOf } from "../../shared/terrain";
import { writeChunks, type ChunkBefore } from "./encode";
import { cellKey, occupancy } from "./occupancy";
import { planLevels, planPaint, planRamp, type Plan } from "./rules";

/**
 * Arazi (docs/17): boya, seviye, düzle, rampa. Hepsi bedelsiz (K20), atomik ve geri
 * alınabilir; bir darbe tek komut = tek geri al adımıdır. Ters komut değişen chunk'ların
 * önceki değerlerini aynen geri yazar (`terrain.restore`), böylece undo(do) = kimlik.
 *
 * Araç kapıları (docs/17 §3.6) yalnızca oyuncu kökenli komutta uygulanır: boya AS 9,
 * yükseklik/rampa AS 14, su AS 16 (KT2 vekili). `terrain.flatten` yerleştirmenin "düzle"
 * düzeltmesidir; yükseklik aracı açılmamış olsa da kullanılır.
 */

export const TERRAIN_UNLOCK = { paint: 9, height: 14, water: 16 } as const;
/** Bir darbe en çok 256 hücre (docs/17 §3.6). */
export const STROKE_MAX = 256;

const CellI = int().min(-64).max(63);
const Cells = z.array(z.tuple([CellI, CellI])).min(1).max(STROKE_MAX);
const IslandIx = int().min(0).max(7).default(0);

const Paint = z.object({
  island: IslandIx,
  cells: Cells,
  layer: z.enum(["base", "over"]),
  /** Taban: PAINT_BASE_IDS indeksi; üst: PAINT_OVER_IDS indeksi (0 = sil). */
  paint: int().min(0).max(15),
});
type Paint = z.infer<typeof Paint>;

const SetLevel = z
  .object({
    island: IslandIx,
    cells: Cells,
    /** Mutlak hedef. -1 yalnızca seviye 0 hücreyi suya çevirir (su fırçası, docs/17 §3.5). */
    level: int().min(LEVEL_WATER).max(LEVEL_MAX).optional(),
    /** Yükselt/alçalt: hücre başına en çok 1 seviye; su hücresine ve 0'ın altına etki etmez. */
    delta: z.union([z.literal(1), z.literal(-1)]).optional(),
  })
  .refine((p) => (p.level === undefined) !== (p.delta === undefined), { message: "level xor delta" });
type SetLevel = z.infer<typeof SetLevel>;

const Flatten = z.object({
  island: IslandIx,
  cells: Cells,
  /** Yoksa hücrelerin çoğunluk seviyesi (eşitlikte alçak). */
  level: int().min(0).max(LEVEL_MAX).optional(),
});
type Flatten = z.infer<typeof Flatten>;

const SetRamp = z.object({
  island: IslandIx,
  cell: z.tuple([CellI, CellI]),
  /** 0 kaldır, 1 K, 2 D, 3 G, 4 B (çıkış yönü). */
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

/** Hiç değişen hücre yoksa komut oluşmaz; nedenler atlanan hücrelerin kodlarıdır. */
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
    // Boya kimliği olayda yoktu; Ada Defteri'nin Tema sayfası (docs/26 §3.2) hangi zemin boyasının uygulandığını buradan okur.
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
 * Ham geri yazım: geri al/yinele yolunda kullanılır. Nesne altındaki hücrenin seviyesini
 * değiştiremez (değişmez her yolda korunur).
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
