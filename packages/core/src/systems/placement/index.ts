import { ColorIx, ContentId, Deg, int, ScaleQ, U, Uid, type Condition, type IslandObjectTuple, type SaveRoot } from "@minik/schema";
import { z } from "zod";
import type { Command, CommandHandler, Ctx, DomainEvent } from "../../commands/types";
import { reject } from "../../commands/types";
import { evalCondition } from "../../conditions";
import { internId } from "../../shared/id-table";
import { capTrash } from "../../shared/trash";
import { CONFIRMABLE, CREATION_REF, spatialOf, validatePlacement } from "./validate";

/**
 * Island placement (docs/15, docs/16, docs/46 §3.7 `placement`). Placement applies the recipe
 * (materials + Coins are spent, derived `economy.spend`); removal refunds 100% (plan §3.8).
 * The first unique placement grants CP (`progression.markUnique`).
 *
 * Reference kinds: content ID (decor), building ID (the building state is written beforehand with `building.build`;
 * a stored building is put back with the same uid) and creation `-<id>` (finished creation;
 * its cost is only the recipes of parts that are not free, plan §4.11 Free Workshop).
 * If there is a ready copy produced by crafting (`inventory.copies`), it is consumed instead of the recipe; the object
 * carries the `FROM_COPY` flag and returns as a copy when stored.
 *
 * `mode: "undo"`: raw operation used on the undo path (derives no spend/refund/CP; those effects
 * are undone by their own inverse commands). The UI never sends this mode.
 */

/** Island object flag bit5: placed from a ready copy (docs/47 §4.2.6 defines bit0..4). */
export const FROM_COPY = 32;

const Vec = z.tuple([U, U, U]);
const Scale3 = z.tuple([ScaleQ, ScaleQ, ScaleQ]);
const Colors = z.tuple([ColorIx, ColorIx, ColorIx]);
const PlaceRef = z.union([ContentId, z.string().regex(/^-[1-9][0-9]{0,9}$/)]);
/** Object attachment (`objectExtra`): today only a print (`print` = drawing uid). */
const Extra = z.object({ print: Uid.optional() });
type Extra = z.infer<typeof Extra>;

const Place = z.object({
  ref: PlaceRef,
  pos: Vec,
  yaw: Deg,
  scale: Scale3.default([4, 4, 4]),
  colors: Colors.optional(),
  island: int().min(0).max(7).default(0),
  mode: z.enum(["normal", "undo"]).default("normal"),
  uid: Uid.optional(),
  /** Undo only: flags and attachment of the removed object. */
  flags: int().min(0).max(255).optional(),
  extra: Extra.optional(),
});
type Place = z.infer<typeof Place>;

const Remove = z.object({
  uids: z.array(Uid).min(1).max(256),
  island: int().min(0).max(7).default(0),
  /** store: keep in inventory (material refund). trash: Recycle Bin. undo: raw. A building is stored in both modes. */
  mode: z.enum(["store", "trash", "undo"]).default("store"),
});
type Remove = z.infer<typeof Remove>;

const Move = z.object({
  /** Absolute target transforms: [uid, x, y, z, yaw]. The inverse command carries the old values. */
  moves: z.array(z.tuple([Uid, U, U, U, Deg])).min(1).max(256),
  island: int().min(0).max(7).default(0),
});
type Move = z.infer<typeof Move>;

const Restore = z.object({ uid: Uid, island: int().min(0).max(7).default(0) });
type Restore = z.infer<typeof Restore>;

const Copies = z.object({ ref: ContentId, n: int().min(-100).max(100).refine((n) => n !== 0) });
type Copies = z.infer<typeof Copies>;

const SetPrint = z.object({ uid: Uid, island: int().min(0).max(7).default(0), drawing: Uid.nullable() });
type SetPrint = z.infer<typeof SetPrint>;

interface RecipeDef {
  inputs: { id: string; n: number }[];
  coin?: number;
}
interface PlaceableDef {
  recipe?: string;
  variantOf?: string;
  unlock?: Condition;
  free?: boolean;
  cpValue?: number;
  defaultColors?: number[];
  levels?: unknown[];
}

const SIKKE = "cur.soft.sikke_01";
const PLACE_EP = 1;

const creationIdOf = (ref: string): number | null => (CREATION_REF.test(ref) ? -Number(ref) : null);
const refOfTuple = (root: SaveRoot, o: IslandObjectTuple): string => (o[1] >= 0 ? root.idTable[o[1]]! : String(o[1]));
const isBuildingRef = (ctx: Ctx, ref: string): boolean => Array.isArray(ctx.content.get<PlaceableDef>(ref)?.levels);
const buildingByUid = (root: SaveRoot, uid: number) => root.buildings.find((b) => b.objectUid === uid);
const onAnyIsland = (root: SaveRoot, uid: number) => root.islands.some((i) => i.objects.some((o) => o[0] === uid));

function buildingStateOf(root: SaveRoot, ref: string) {
  const ix = root.idTable.indexOf(ref);
  return ix < 0 ? undefined : root.buildings.find((b) => b.defIx === ix);
}

/** Sums the material list per ID and converts it to an economy command (fixed order: first appearance). */
function toEconomy(items: Map<string, number>, sign: 1 | -1, reason: string): Command[] {
  const type = sign < 0 ? "economy.spend" : "economy.grant";
  const out: Command[] = [];
  for (const [id, n] of items) if (n > 0) out.push({ type, payload: { id, n, reason } });
  return out;
}

function addRecipe(ctx: Ctx, recipe: string | undefined, acc: Map<string, number>, times = 1): void {
  if (!recipe) return;
  const rcp = ctx.content.get<RecipeDef>(recipe);
  if (!rcp) return;
  for (const i of rcp.inputs) acc.set(i.id, (acc.get(i.id) ?? 0) + i.n * times);
  if (rcp.coin) acc.set(SIKKE, (acc.get(SIKKE) ?? 0) + rcp.coin * times);
}

function costCommands(ctx: Ctx, ref: string, sign: 1 | -1, reason: string): Command[] {
  const def = ctx.content.get<PlaceableDef>(ref);
  if (!def || def.free || !def.recipe) return [];
  const acc = new Map<string, number>();
  addRecipe(ctx, def.recipe, acc);
  return toEconomy(acc, sign, reason);
}

/** Island cost of a creation: modules are inflated and the recipes of non-free parts are summed. */
function creationCost(root: SaveRoot, ctx: Ctx, id: number, sign: 1 | -1, reason: string): Command[] {
  const byId = new Map(root.creations.map((c) => [c.id, c]));
  const acc = new Map<string, number>();
  const walk = (cid: number, depth: number) => {
    const c = byId.get(cid);
    if (!c || depth > 4) return;
    for (const t of c.parts) {
      if (t[1] < 0) walk(-t[1], depth + 1);
      else {
        const def = ctx.content.get<PlaceableDef>(root.idTable[t[1]] ?? "");
        if (def && !def.free) addRecipe(ctx, def.recipe, acc);
      }
    }
  };
  walk(id, 0);
  return toEconomy(acc, sign, reason);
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

function extraOf(island: SaveRoot["islands"][number], uid: number): Extra | undefined {
  const e = island.objectExtra[String(uid)] as { print?: unknown } | undefined;
  return typeof e?.print === "number" ? { print: e.print } : undefined;
}

type ObjectExtra = SaveRoot["islands"][number]["objectExtra"];

function setExtra(objectExtra: ObjectExtra, uid: number, e: Extra | undefined): ObjectExtra {
  const out: ObjectExtra = {};
  for (const [k, v] of Object.entries(objectExtra)) if (k !== String(uid)) out[k] = v;
  if (e && e.print !== undefined) out[String(uid)] = { ...(objectExtra[String(uid)] ?? {}), print: e.print };
  return out;
}

const copiesOf = (root: SaveRoot, ix: number) => root.inventory.copies?.[String(ix)] ?? 0;

export const islandPlaceObject: CommandHandler<Place> = {
  type: "island.placeObject",
  schema: Place,
  undoable: true,
  important: false,
  labelKey: "undo.place",
  validate(root, p, ctx) {
    const island = root.islands[p.island];
    if (!island) return reject("no_island");
    const cid = creationIdOf(p.ref);
    if (cid !== null) {
      const c = root.creations.find((x) => x.id === cid);
      if (!c) return reject("unknown_creation", String(cid));
      if (p.mode === "normal" && (c.state !== "finished" || !c.space)) return reject("creation_not_ready", String(cid));
    }
    if (p.mode === "normal" && isBuildingRef(ctx, p.ref)) {
      // A building is placed only if it is built and not on the island (new build or STORED).
      const st = buildingStateOf(root, p.ref);
      if (!st) return reject("not_built", p.ref);
      if (onAnyIsland(root, st.objectUid)) return reject("already_placed", p.ref);
    }
    const sp = spatialOf(ctx.content, p.ref, undefined, root);
    if (!sp) return reject("unknown_ref", p.ref);
    // Intermediate unlock (docs/24 §3.12): a variant option (color/pattern) cannot be picked until the progress threshold is passed.
    if (p.mode === "normal" && cid === null) {
      const vd = ctx.content.get<PlaceableDef>(p.ref);
      if (vd?.variantOf && vd.unlock && !evalCondition(root, vd.unlock, ctx.content, { island: p.island })) return reject("locked", p.ref);
    }
    if (p.mode === "normal" && island.detail.used + sp.cost > island.detail.cap) return reject("budget_full", String(island.detail.cap));
    if (p.mode === "undo" && (!p.uid || root.islands.some((i) => i.objects.some((o) => o[0] === p.uid)))) return reject("bad_undo_uid");
    const v = validatePlacement(root, ctx.content, { ref: p.ref, transform: { pos: p.pos, yaw: p.yaw, scale: p.scale } }, { islandIx: p.island, fast: true });
    if (!CONFIRMABLE.has(v.status)) return { ok: false, code: v.status, reasons: v.reasons.map((r) => r.code) };
    return null;
  },
  apply(root, p, ctx) {
    const sp = spatialOf(ctx.content, p.ref, undefined, root)!;
    const cid = creationIdOf(p.ref);
    const def = cid === null ? (ctx.content.get<PlaceableDef>(p.ref) ?? {}) : {};
    let r = root;
    let ix: number;
    if (cid !== null) ix = -cid;
    else {
      const it = internId(root, p.ref);
      r = it.root;
      ix = it.ix;
    }
    const building = cid === null && isBuildingRef(ctx, p.ref);
    let uid = p.uid ?? 0;
    if (p.mode === "normal") {
      // A building's uid is fixed in its state: the next uid for a new build, the old one when returning from storage.
      uid = building ? buildingStateOf(r, p.ref)!.objectUid : r.meta.nextUid;
      if (uid >= r.meta.nextUid) r = { ...r, meta: { ...r.meta, nextUid: uid + 1 } };
    }
    const fromCopy = p.mode === "normal" && cid === null && !building && !def.free && !!def.recipe && copiesOf(r, ix) > 0;
    const flags = p.mode === "undo" ? (p.flags ?? 0) : fromCopy ? FROM_COPY : 0;
    const dc = def.defaultColors ?? [];
    const colors = p.colors ?? [dc[0] ?? 0, dc[1] ?? 0, dc[2] ?? 0];
    const tuple: IslandObjectTuple = [uid, ix, p.pos[0], p.pos[1], p.pos[2], p.yaw, 0, p.scale[0], p.scale[1], p.scale[2], colors[0], colors[1], colors[2], flags];
    r = withIsland(r, p.island, (i) => ({
      ...i,
      objects: insertSorted(i.objects, tuple),
      objectExtra: p.extra?.print !== undefined ? setExtra(i.objectExtra, uid, p.extra) : i.objectExtra,
      detail: { ...i.detail, used: i.detail.used + sp.cost },
    }));
    if (p.mode === "undo") r = { ...r, trash: r.trash.filter((t) => t.uid !== uid) };
    const derived: Command[] = [];
    if (p.mode === "normal") {
      if (fromCopy) derived.push({ type: "island.adjustCopies", payload: { ref: p.ref, n: -1 } });
      else if (cid !== null) derived.push(...creationCost(root, ctx, cid, -1, "place"));
      else derived.push(...costCommands(ctx, p.ref, -1, "place"));
      if (def.cpValue && !r.islands[p.island]!.uniqueSeen.includes(ix)) {
        derived.push({ type: "progression.markUnique", payload: { defIx: ix, cp: def.cpValue, island: p.island } });
        // Effort Points (docs/24 §3.8): only for a type placed for the first time; remove-replace and copies give no EP (no exploit).
        derived.push({ type: "gather.effort", payload: { n: PLACE_EP, cat: "place", island: p.island } });
      }
    }
    const events: DomainEvent[] = [{ type: "island.objectPlaced", data: { uid, ref: p.ref, island: p.island } }];
    if (cid !== null && p.mode === "normal") events.push({ type: "creation.placed", data: { creation: cid, uid, island: p.island } });
    return {
      root: r,
      events,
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
    // A building cannot be deleted, it is stored (docs/10 §3): it never goes to the trash.
    return null;
  },
  apply(root, p, ctx) {
    const island = root.islands[p.island]!;
    const remove = new Set(p.uids);
    const removed = island.objects.filter((o) => remove.has(o[0]));
    let costSum = 0;
    const inverse: Command[] = [];
    const derived: Command[] = [];
    const events: DomainEvent[] = [];
    const stored: number[] = [];
    let trash = root.trash;
    for (const o of removed) {
      const ref = refOfTuple(root, o);
      const st = buildingByUid(root, o[0]);
      costSum += spatialOf(ctx.content, ref, st?.level, root)?.cost ?? 0;
      const extra = extraOf(island, o[0]);
      inverse.push({
        type: "island.placeObject",
        payload: {
          ref,
          pos: [o[2], o[3], o[4]],
          yaw: o[5],
          scale: [o[7], o[8], o[9]],
          colors: [o[10], o[11], o[12]],
          island: p.island,
          mode: "undo",
          uid: o[0],
          ...(o[13] ? { flags: o[13] } : {}),
          ...(extra ? { extra } : {}),
        },
      });
      if (p.mode === "undo") continue;
      if (st) {
        // STORED: level and specialization stay in state; the object is put back with the same uid.
        stored.push(o[0]);
        events.push({ type: "building.stored", data: { id: ref, uid: o[0], island: p.island } });
        continue;
      }
      if (p.mode === "store") {
        if (o[13] & FROM_COPY) derived.push({ type: "island.adjustCopies", payload: { ref, n: 1 } });
        else if (o[1] < 0) derived.push(...creationCost(root, ctx, -o[1], 1, "refund"));
        else derived.push(...costCommands(ctx, ref, 1, "refund"));
      }
      if (p.mode === "trash") trash = [...trash, { uid: o[0], at: ctx.now, kind: "islandObject", data: extra ? { ref, tuple: o, extra } : { ref, tuple: o } }];
    }
    let objectExtra = island.objectExtra;
    for (const u of p.uids) if (objectExtra[String(u)] !== undefined) objectExtra = setExtra(objectExtra, u, undefined);
    const r = withIsland({ ...root, trash: capTrash(trash) }, p.island, (i) => ({
      ...i,
      objects: i.objects.filter((o) => !remove.has(o[0])),
      objectExtra,
      detail: { ...i.detail, used: Math.max(0, i.detail.used - costSum) },
    }));
    return {
      root: r,
      events: [{ type: "island.objectsRemoved", data: { uids: p.uids, island: p.island, mode: p.mode, ...(stored.length ? { stored } : {}) } }, ...events],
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
      const ref = refOfTuple(root, o);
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

interface TrashObject {
  ref: string;
  tuple: IslandObjectTuple;
  extra?: Extra;
}

export const trashRestore: CommandHandler<Restore> = {
  type: "trash.restore",
  schema: Restore,
  undoable: true,
  important: false,
  labelKey: "undo.restore",
  validate(root, p, ctx) {
    const e = root.trash.find((t) => t.uid === p.uid);
    if (!e) return reject("not_in_trash");
    if (e.kind !== "islandObject") return reject("wrong_trash_kind", e.kind);
    if (!root.islands[p.island]) return reject("no_island");
    const d = e.data as TrashObject;
    const v = validatePlacement(root, ctx.content, { ref: d.ref, transform: { pos: [d.tuple[2], d.tuple[3], d.tuple[4]], yaw: d.tuple[5], scale: [d.tuple[7], d.tuple[8], d.tuple[9]] } }, { islandIx: p.island, fast: true });
    if (!CONFIRMABLE.has(v.status)) return { ok: false, code: v.status, reasons: v.reasons.map((r) => r.code) };
    return null;
  },
  apply(root, p, ctx) {
    const e = root.trash.find((t) => t.uid === p.uid)!;
    const d = e.data as TrashObject;
    const sp = spatialOf(ctx.content, d.ref, undefined, root);
    const cid = creationIdOf(d.ref);
    let r0 = root;
    let ix: number;
    if (cid !== null) ix = -cid;
    else {
      const it = internId(root, d.ref);
      r0 = it.root;
      ix = it.ix;
    }
    const tuple: IslandObjectTuple = [...d.tuple];
    tuple[1] = ix;
    const r = withIsland({ ...r0, trash: r0.trash.filter((t) => t.uid !== p.uid) }, p.island, (i) => ({
      ...i,
      objects: insertSorted(i.objects, tuple),
      objectExtra: d.extra?.print !== undefined ? setExtra(i.objectExtra, p.uid, d.extra) : i.objectExtra,
      detail: { ...i.detail, used: i.detail.used + (sp?.cost ?? 0) },
    }));
    return {
      root: r,
      events: [{ type: "island.objectPlaced", data: { uid: p.uid, ref: d.ref, island: p.island } }],
      inverse: [{ type: "island.removeObjects", payload: { uids: [p.uid], island: p.island, mode: "trash" } }],
    };
  },
};

/** Ready copy counter (docs/22 §3.1): derived from placement/storing; its inverse command is its own negative. */
export const islandAdjustCopies: CommandHandler<Copies> = {
  type: "island.adjustCopies",
  schema: Copies,
  undoable: true,
  important: false,
  labelKey: "undo.place",
  validate(root, p) {
    if (p.n < 0) {
      const ix = root.idTable.indexOf(p.ref);
      if (ix < 0 || copiesOf(root, ix) < -p.n) return reject("copy_used", p.ref);
    }
    return null;
  },
  apply(root, p) {
    const { root: r, ix } = internId(root, p.ref);
    const copies = { ...(r.inventory.copies ?? {}) };
    const v = (copies[String(ix)] ?? 0) + p.n;
    if (v <= 0) delete copies[String(ix)];
    else copies[String(ix)] = v;
    return {
      root: { ...r, inventory: { ...r.inventory, copies } },
      events: [{ type: "inventory.copiesChanged", data: { id: p.ref, n: p.n } }],
      inverse: [{ type: "island.adjustCopies", payload: { ref: p.ref, n: -p.n } }],
    };
  },
};

/** Drawing Board print on an island object (flag, sign, rug...): `objectExtra[uid].print`. */
export const islandSetPrint: CommandHandler<SetPrint> = {
  type: "island.setPrint",
  schema: SetPrint,
  undoable: true,
  important: false,
  labelKey: "undo.print",
  validate(root, p) {
    const island = root.islands[p.island];
    if (!island) return reject("no_island");
    if (!island.objects.some((o) => o[0] === p.uid)) return reject("unknown_uid", String(p.uid));
    if (p.drawing !== null && !root.drawings.some((d) => d.id === p.drawing)) return reject("unknown_drawing", String(p.drawing));
    return null;
  },
  apply(root, p) {
    const island = root.islands[p.island]!;
    const prev = extraOf(island, p.uid)?.print ?? null;
    const cur = (island.objectExtra[String(p.uid)] ?? {}) as Record<string, unknown>;
    const { print: _old, ...rest } = cur;
    const next = p.drawing === null ? rest : { ...rest, print: p.drawing };
    const objectExtra: ObjectExtra = {};
    for (const [k, v] of Object.entries(island.objectExtra)) if (k !== String(p.uid)) objectExtra[k] = v;
    if (Object.keys(next).length > 0) objectExtra[String(p.uid)] = next;
    return {
      root: withIsland(root, p.island, (i) => ({ ...i, objectExtra })),
      events: [{ type: "island.printSet", data: { uid: p.uid, island: p.island, drawing: p.drawing } }],
      inverse: [{ type: "island.setPrint", payload: { uid: p.uid, island: p.island, drawing: prev } }],
    };
  },
};

const SetColor = z.object({
  uid: Uid,
  island: int().min(0).max(7).default(0),
  /** Color slot (one of the three color fields in the object record); the palette button paints the first. */
  slot: int().min(0).max(2).default(0),
  color: ColorIx,
});
type SetColor = z.infer<typeof SetColor>;

/** Ada nesnesini yeniden renklendirir (palet tonu, tek yuva). Ters komut eski tonu geri yazar. */
export const islandSetColor: CommandHandler<SetColor> = {
  type: "island.setColor",
  schema: SetColor,
  undoable: true,
  important: false,
  labelKey: "undo.recolor",
  validate(root, p) {
    const island = root.islands[p.island];
    if (!island) return reject("no_island");
    if (!island.objects.some((o) => o[0] === p.uid)) return reject("unknown_uid", String(p.uid));
    return null;
  },
  apply(root, p) {
    const island = root.islands[p.island]!;
    const old = island.objects.find((o) => o[0] === p.uid)!;
    const at = 10 + p.slot;
    const prev = old[at] as number;
    const objects = island.objects.map((o) => (o[0] === p.uid ? (o.map((v, k) => (k === at ? p.color : v)) as IslandObjectTuple) : o));
    return {
      root: withIsland(root, p.island, (i) => ({ ...i, objects })),
      events: [{ type: "island.colorSet", data: { uid: p.uid, island: p.island, slot: p.slot, color: p.color } }],
      inverse: [{ type: "island.setColor", payload: { uid: p.uid, island: p.island, slot: p.slot, color: prev } }],
    };
  },
};

const Ref = z.object({ ref: ContentId });
type Ref = z.infer<typeof Ref>;

const FAVORITES_MAX = 60;
const RECENT_MAX = 12;

/** Add/remove favorite (inventory `favorites`, idTable index). Being a preference, it does not go on the undo stack. */
export const inventoryToggleFavorite: CommandHandler<Ref> = {
  type: "inventory.toggleFavorite",
  schema: Ref,
  undoable: false,
  important: false,
  validate(root, p, ctx) {
    if (!ctx.content.get(p.ref)) return reject("unknown_ref", p.ref);
    const ix = root.idTable.indexOf(p.ref);
    if (!(ix >= 0 && root.inventory.favorites.includes(ix)) && root.inventory.favorites.length >= FAVORITES_MAX) return reject("favorites_full");
    return null;
  },
  apply(root, p) {
    const it = internId(root, p.ref);
    const favorites = it.root.inventory.favorites;
    const on = favorites.includes(it.ix);
    const next = on ? favorites.filter((x) => x !== it.ix) : [it.ix, ...favorites];
    return { root: { ...it.root, inventory: { ...it.root.inventory, favorites: next } }, events: [{ type: "inventory.favoriteSet", data: { id: p.ref, on: !on } }], inverse: [] };
  },
};

/** Updates the recently-used shelf (newest first) and clears the object's "new" mark (`seenNew`). */
export const inventoryTouchRecent: CommandHandler<Ref> = {
  type: "inventory.touchRecent",
  schema: Ref,
  undoable: false,
  important: false,
  validate(_root, p, ctx) {
    return ctx.content.get(p.ref) ? null : reject("unknown_ref", p.ref);
  },
  apply(root, p) {
    const it = internId(root, p.ref);
    const inv = it.root.inventory;
    const recent = [it.ix, ...inv.recent.filter((x) => x !== it.ix)].slice(0, RECENT_MAX);
    const seenNew = inv.seenNew.includes(it.ix) ? inv.seenNew : [...inv.seenNew, it.ix];
    return { root: { ...it.root, inventory: { ...inv, recent, seenNew } }, events: [], inverse: [] };
  },
};

const Refs = z.object({ refs: z.array(ContentId).min(1).max(64) });
type Refs = z.infer<typeof Refs>;

/** Clears the "new" dot of an unlocked variant (`seenNew`); does not touch the recently-used shelf. Not undoable. */
export const inventoryMarkSeen: CommandHandler<Refs> = {
  type: "inventory.markSeen",
  schema: Refs,
  undoable: false,
  important: false,
  validate(_root, p, ctx) {
    for (const r of p.refs) if (!ctx.content.get(r)) return reject("unknown_ref", r);
    return null;
  },
  apply(root, p) {
    let cur = root;
    for (const ref of p.refs) {
      const it = internId(cur, ref);
      const inv = it.root.inventory;
      cur = inv.seenNew.includes(it.ix) ? it.root : { ...it.root, inventory: { ...inv, seenNew: [...inv.seenNew, it.ix] } };
    }
    return { root: cur, events: [], inverse: [] };
  },
};

export const placementHandlers = [islandPlaceObject, islandRemoveObjects, islandMoveObjects, trashRestore, islandAdjustCopies, islandSetPrint, islandSetColor, inventoryToggleFavorite, inventoryTouchRecent, inventoryMarkSeen];
export { validatePlacement, spatialOf, buildingLevel, islandIndex, CONFIRMABLE, CREATION_REF, type PlacementStatus, type ValidationResult, type Candidate, type Fix, type Reason } from "./validate";
export { worldShape, footprintCells, type Transform } from "./geometry";
