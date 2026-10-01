import { ColorIx, ContentId, Deg, int, ScaleQ, U, Uid, type IslandObjectTuple, type SaveRoot } from "@minik/schema";
import { z } from "zod";
import type { Command, CommandHandler, Ctx } from "../../commands/types";
import { reject } from "../../commands/types";
import { internId } from "../../shared/id-table";
import { CONFIRMABLE, spatialOf, validatePlacement } from "./validate";

/**
 * Ada yerleştirme (docs/15, docs/16, docs/46 §3.7 `placement`). Yerleştirme tarifi uygular
 * (malzeme + Sikke harcanır, türetilmiş `economy.spend`); kaldırma %100 iade eder (plan §3.8).
 * İlk benzersiz yerleştirme CP verir (`progression.markUnique`).
 *
 * `mode: "undo"`: geri al yolunda kullanılan ham işlem (harcama/iade/CP türetmez; o etkiler
 * kendi ters komutlarıyla geri alınır). UI bu kipi göndermez.
 */

const Vec = z.tuple([U, U, U]);
const Scale3 = z.tuple([ScaleQ, ScaleQ, ScaleQ]);
const Colors = z.tuple([ColorIx, ColorIx, ColorIx]);

const Place = z.object({
  ref: ContentId,
  pos: Vec,
  yaw: Deg,
  scale: Scale3.default([4, 4, 4]),
  colors: Colors.optional(),
  island: int().min(0).max(7).default(0),
  mode: z.enum(["normal", "undo"]).default("normal"),
  uid: Uid.optional(),
});
type Place = z.infer<typeof Place>;

const Remove = z.object({
  uids: z.array(Uid).min(1).max(256),
  island: int().min(0).max(7).default(0),
  /** store: envantere sakla (malzeme iadesi). trash: Geri Dönüşüm Kutusu. undo: ham. */
  mode: z.enum(["store", "trash", "undo"]).default("store"),
});
type Remove = z.infer<typeof Remove>;

const Move = z.object({
  /** Mutlak hedef dönüşümler: [uid, x, y, z, yaw]. Ters komut eski değerleri taşır. */
  moves: z.array(z.tuple([Uid, U, U, U, Deg])).min(1).max(256),
  island: int().min(0).max(7).default(0),
});
type Move = z.infer<typeof Move>;

const Restore = z.object({ uid: Uid, island: int().min(0).max(7).default(0) });
type Restore = z.infer<typeof Restore>;

interface RecipeDef {
  inputs: { id: string; n: number }[];
  coin?: number;
}
interface PlaceableDef {
  recipe?: string;
  free?: boolean;
  cpValue?: number;
  defaultColors?: number[];
}

const SIKKE = "cur.soft.sikke_01";

function costCommands(ctx: Ctx, ref: string, sign: 1 | -1, reason: string): Command[] {
  const def = ctx.content.get<PlaceableDef>(ref);
  if (!def || def.free || !def.recipe) return [];
  const rcp = ctx.content.get<RecipeDef>(def.recipe);
  if (!rcp) return [];
  const type = sign < 0 ? "economy.spend" : "economy.grant";
  const out: Command[] = rcp.inputs.map((i) => ({ type, payload: { id: i.id, n: i.n, reason } }));
  if (rcp.coin) out.push({ type, payload: { id: SIKKE, n: rcp.coin, reason } });
  return out;
}

function insertSorted(objects: readonly IslandObjectTuple[], t: IslandObjectTuple): IslandObjectTuple[] {
  const out = [...objects];
  let i = out.length;
  while (i > 0 && out[i - 1]![0] > t[0]) i--;
  out.splice(i, 0, t);
  return out;
}

function withIsland(root: SaveRoot, ix: number, fn: (i: SaveRoot["islands"][number]) => SaveRoot["islands"][number]): SaveRoot {
  return { ...root, islands: root.islands.map((isl, k) => (k === ix ? fn(isl) : isl)) };
}

export const islandPlaceObject: CommandHandler<Place> = {
  type: "island.placeObject",
  schema: Place,
  undoable: true,
  important: false,
  labelKey: "undo.place",
  validate(root, p, ctx) {
    const island = root.islands[p.island];
    if (!island) return reject("no_island");
    const sp = spatialOf(ctx.content, p.ref);
    if (!sp) return reject("unknown_ref", p.ref);
    if (p.mode === "normal" && island.detail.used + sp.cost > island.detail.cap) return reject("budget_full", String(island.detail.cap));
    if (p.mode === "undo" && (!p.uid || island.objects.some((o) => o[0] === p.uid))) return reject("bad_undo_uid");
    const v = validatePlacement(root, ctx.content, { ref: p.ref, transform: { pos: p.pos, yaw: p.yaw, scale: p.scale } }, { islandIx: p.island, fast: true });
    if (!CONFIRMABLE.has(v.status)) return { ok: false, code: v.status, reasons: v.reasons.map((r) => r.code) };
    return null;
  },
  apply(root, p, ctx) {
    const sp = spatialOf(ctx.content, p.ref)!;
    const def = ctx.content.get<PlaceableDef>(p.ref) ?? {};
    const { root: r0, ix } = internId(root, p.ref);
    let r = r0;
    let uid = p.uid ?? 0;
    if (p.mode === "normal") {
      uid = r.meta.nextUid;
      r = { ...r, meta: { ...r.meta, nextUid: uid + 1 } };
    }
    const dc = def.defaultColors ?? [];
    const colors = p.colors ?? [dc[0] ?? 0, dc[1] ?? 0, dc[2] ?? 0];
    const tuple: IslandObjectTuple = [uid, ix, p.pos[0], p.pos[1], p.pos[2], p.yaw, 0, p.scale[0], p.scale[1], p.scale[2], colors[0], colors[1], colors[2], 0];
    r = withIsland(r, p.island, (i) => ({ ...i, objects: insertSorted(i.objects, tuple), detail: { ...i.detail, used: i.detail.used + sp.cost } }));
    if (p.mode === "undo") r = { ...r, trash: r.trash.filter((t) => t.uid !== uid) };
    const derived: Command[] =
      p.mode === "normal"
        ? [
            ...costCommands(ctx, p.ref, -1, "place"),
            ...(def.cpValue && !r.islands[p.island]!.uniqueSeen.includes(ix) ? [{ type: "progression.markUnique", payload: { defIx: ix, cp: def.cpValue, island: p.island } }] : []),
          ]
        : [];
    return {
      root: r,
      events: [{ type: "island.objectPlaced", data: { uid, ref: p.ref, island: p.island } }],
      inverse: [{ type: "island.removeObjects", payload: { uids: [uid], island: p.island, mode: "undo" } }],
      derived,
    };
  },
};

export const islandRemoveObjects: CommandHandler<Remove> = {
  type: "island.removeObjects",
  schema: Remove,
  undoable: true,
  important: false,
  labelKey: "undo.remove",
  validate(root, p) {
    const island = root.islands[p.island];
    if (!island) return reject("no_island");
    const have = new Set(island.objects.map((o) => o[0]));
    if (new Set(p.uids).size !== p.uids.length) return reject("duplicate_uid");
    for (const u of p.uids) if (!have.has(u)) return reject("unknown_uid", String(u));
    if (p.mode === "trash" && root.trash.length + p.uids.length > 200) return reject("trash_full");
    return null;
  },
  apply(root, p, ctx) {
    const island = root.islands[p.island]!;
    const remove = new Set(p.uids);
    const removed = island.objects.filter((o) => remove.has(o[0]));
    let costSum = 0;
    const inverse: Command[] = [];
    const derived: Command[] = [];
    let trash = root.trash;
    for (const o of removed) {
      const ref = root.idTable[o[1]]!;
      costSum += spatialOf(ctx.content, ref)?.cost ?? 0;
      inverse.push({
        type: "island.placeObject",
        payload: { ref, pos: [o[2], o[3], o[4]], yaw: o[5], scale: [o[7], o[8], o[9]], colors: [o[10], o[11], o[12]], island: p.island, mode: "undo", uid: o[0] },
      });
      if (p.mode === "store") derived.push(...costCommands(ctx, ref, 1, "refund"));
      if (p.mode === "trash") trash = [...trash, { uid: o[0], at: ctx.now, kind: "islandObject", data: { ref, tuple: o } }];
    }
    const r = withIsland({ ...root, trash }, p.island, (i) => ({
      ...i,
      objects: i.objects.filter((o) => !remove.has(o[0])),
      detail: { ...i.detail, used: Math.max(0, i.detail.used - costSum) },
    }));
    return {
      root: r,
      events: [{ type: "island.objectsRemoved", data: { uids: p.uids, island: p.island, mode: p.mode } }],
      inverse: inverse.reverse(),
      derived,
    };
  },
};

export const islandMoveObjects: CommandHandler<Move> = {
  type: "island.moveObjects",
  schema: Move,
  undoable: true,
  important: false,
  labelKey: "undo.move",
  validate(root, p, ctx) {
    const island = root.islands[p.island];
    if (!island) return reject("no_island");
    const byUid = new Map(island.objects.map((o) => [o[0], o]));
    const moving = p.moves.map((m) => m[0]);
    for (const [uid, x, y, z, yaw] of p.moves) {
      const o = byUid.get(uid);
      if (!o) return reject("unknown_uid", String(uid));
      const ref = root.idTable[o[1]]!;
      const v = validatePlacement(root, ctx.content, { ref, transform: { pos: [x, y, z], yaw, scale: [o[7], o[8], o[9]] }, movingUids: moving }, { islandIx: p.island, fast: true });
      if (!CONFIRMABLE.has(v.status)) return { ok: false, code: v.status, reasons: v.reasons.map((r) => r.code) };
    }
    return null;
  },
  apply(root, p) {
    const target = new Map(p.moves.map((m) => [m[0], m]));
    const back: Move["moves"] = [];
    const r = withIsland(root, p.island, (i) => ({
      ...i,
      objects: i.objects.map((o) => {
        const m = target.get(o[0]);
        if (!m) return o;
        back.push([o[0], o[2], o[3], o[4], o[5]]);
        const n: IslandObjectTuple = [...o];
        n[2] = m[1];
        n[3] = m[2];
        n[4] = m[3];
        n[5] = m[4];
        return n;
      }),
    }));
    return {
      root: r,
      events: [{ type: "island.objectsMoved", data: { uids: p.moves.map((m) => m[0]), island: p.island } }],
      inverse: [{ type: "island.moveObjects", payload: { moves: back, island: p.island } }],
    };
  },
};

export const trashRestore: CommandHandler<Restore> = {
  type: "trash.restore",
  schema: Restore,
  undoable: true,
  important: false,
  labelKey: "undo.restore",
  validate(root, p, ctx) {
    const e = root.trash.find((t) => t.uid === p.uid);
    if (!e) return reject("not_in_trash");
    const d = e.data as { ref: string; tuple: IslandObjectTuple };
    const v = validatePlacement(root, ctx.content, { ref: d.ref, transform: { pos: [d.tuple[2], d.tuple[3], d.tuple[4]], yaw: d.tuple[5], scale: [d.tuple[7], d.tuple[8], d.tuple[9]] } }, { islandIx: p.island, fast: true });
    if (!CONFIRMABLE.has(v.status)) return { ok: false, code: v.status, reasons: v.reasons.map((r) => r.code) };
    return null;
  },
  apply(root, p, ctx) {
    const e = root.trash.find((t) => t.uid === p.uid)!;
    const d = e.data as { ref: string; tuple: IslandObjectTuple };
    const sp = spatialOf(ctx.content, d.ref);
    const { root: r0, ix } = internId(root, d.ref);
    const tuple: IslandObjectTuple = [...d.tuple];
    tuple[1] = ix;
    const r = withIsland({ ...r0, trash: r0.trash.filter((t) => t.uid !== p.uid) }, p.island, (i) => ({
      ...i,
      objects: insertSorted(i.objects, tuple),
      detail: { ...i.detail, used: i.detail.used + (sp?.cost ?? 0) },
    }));
    return {
      root: r,
      events: [{ type: "island.objectPlaced", data: { uid: p.uid, ref: d.ref, island: p.island } }],
      inverse: [{ type: "island.removeObjects", payload: { uids: [p.uid], island: p.island, mode: "trash" } }],
    };
  },
};

export const placementHandlers = [islandPlaceObject, islandRemoveObjects, islandMoveObjects, trashRestore];
export { validatePlacement, spatialOf, islandIndex, CONFIRMABLE, type PlacementStatus, type ValidationResult, type Candidate, type Fix, type Reason } from "./validate";
export { worldShape, footprintCells, type Transform } from "./geometry";
