import { ColorIx, Drawing, int, Uid, type SaveRoot } from "@minik/schema";
import { z } from "zod";
import type { Applied, Command, CommandHandler, DomainEvent, Reject } from "../../commands/types";
import { reject } from "../../commands/types";
import { blankPixels, BRUSH_SIZES, decodeDrawing, encodeDrawing, floodFill, rasterStroke, SIZE, STAMPS, type Pixels, type Sym } from "./raster";

/**
 * Resim Tahtası (docs/14 §3.8, plan §4.11, docs/47 §4.2.10). Çizim 64x64 palet indeksli veri
 * olarak `drawings` dalında durur. Her vuruş/dolgu/temizle `editor` yığınında geri alınır;
 * ters komut önceki sıkıştırılmış veriyi taşır (birkaç yüz bayt). Tahta kapanınca
 * `drawing.save` (UI'nin tahta içi geri al ile ürettiği son resim) `drawing.saved` yayar.
 *
 * Baskı (`drawing.attach`): yaratım parçasına (`partExtra.drawingId`), yaratım amblemine
 * (türetilmiş `creation.rename`) veya ada nesnesine (türetilmiş `island.setPrint`).
 * Silme çöp kutusuna gider; kullanılan çizim silinmez.
 */

export const DRAWINGS_MAX = 200;
const TRASH_MAX = 200;
/** Yaratım başına farklı çizim (pişirmede tek atlas, docs/14 §3.8). */
export const CREATION_DRAWINGS_MAX = 8;
const EDITOR = "editor" as const;

const Px = int().min(0).max(SIZE - 1);
const Mode = z.enum(["normal", "undo"]).default("normal");
const Color = ColorIx.nullable();

const Create = z.object({ mode: Mode, record: Drawing.optional() });
const Stroke = z.object({
  id: Uid,
  color: Color,
  size: z.union([z.literal(BRUSH_SIZES[0]), z.literal(BRUSH_SIZES[1]), z.literal(BRUSH_SIZES[2])]).default(5),
  points: z.array(z.tuple([Px, Px])).min(1).max(512),
  sym: int().min(0).max(3).default(0),
  stamp: z.object({ shape: int().min(0).max(STAMPS.length - 1), size: int().min(0).max(2).default(1) }).optional(),
});
const Fill = z.object({ id: Uid, x: Px, y: Px, color: Color });
const Clear = z.object({ id: Uid });
const Restore = z.object({ id: Uid, data: z.string().max(4096) });
const Save = z.object({ id: Uid, data: z.string().max(4096).optional() });
const Delete = z.object({ id: Uid, mode: z.enum(["trash", "undo"]).default("trash") });
const Untrash = z.object({ id: Uid });
const Target = z.discriminatedUnion("kind", [
  z.object({ kind: z.literal("part"), creation: Uid, pid: int().min(1).max(65535) }),
  z.object({ kind: z.literal("emblem"), creation: Uid }),
  z.object({ kind: z.literal("object"), uid: Uid, island: int().min(0).max(7).default(0) }),
]);
/** `prev` yalnızca undo: değiştirilen çizim (türetilmiş hedeflerde o an zaten geri alınmıştır). */
const Attach = z.object({ drawing: Uid.nullable(), target: Target, mode: Mode, prev: Uid.nullable().optional() });
type Target = z.infer<typeof Target>;

const ev = (type: string, data: unknown): DomainEvent => ({ type, data });
const cmd = (type: string, payload: unknown): Command => ({ type, payload });

const find = (root: SaveRoot, id: number) => root.drawings.find((d) => d.id === id);

function putData(root: SaveRoot, id: number, data: string): SaveRoot {
  return { ...root, drawings: root.drawings.map((d) => (d.id === id ? { ...d, data } : d)) };
}

function insertDrawing(root: SaveRoot, d: Drawing): SaveRoot {
  const list = [...root.drawings];
  let i = list.length;
  while (i > 0 && list[i - 1]!.id > d.id) i--;
  list.splice(i, 0, d);
  return { ...root, drawings: list };
}

/** Kayıtta bu çizime yapılan gerçek başvurular (usedBy sayacına güvenmeden). */
export function drawingRefs(root: SaveRoot, id: number): number {
  let n = 0;
  for (const c of root.creations) {
    if (c.emblemPaint === id) n++;
    for (const e of Object.values(c.partExtra)) if (e.drawingId === id) n++;
  }
  for (const isl of root.islands) for (const e of Object.values(isl.objectExtra)) if ((e as { print?: unknown }).print === id) n++;
  return n;
}

/** Piksel işlemi iskeleti: doğrula (çizim var, sonuç kodlanabilir), uygula, önceki veriyle ters komut. */
function pixelOp<P extends { id: number }>(
  type: string,
  schema: z.ZodType<P>,
  labelKey: string,
  op: (px: Pixels, p: P) => Pixels,
  events: (p: P) => DomainEvent[] = () => [],
): CommandHandler<P> {
  const memo = new WeakMap<object, { root: SaveRoot; data: string }>();
  const plan = (root: SaveRoot, p: P): string | Reject => {
    const d = find(root, p.id);
    if (!d) return reject("unknown_drawing", String(p.id));
    const px = decodeDrawing(d.data) ?? blankPixels();
    const data = encodeDrawing(op(px, p));
    if (data === null) return reject("too_many_colors");
    return data;
  };
  return {
    type,
    schema,
    undoable: true,
    important: false,
    stack: EDITOR,
    labelKey,
    validate(root, p) {
      const out = plan(root, p);
      if (typeof out !== "string") return out;
      memo.set(p, { root, data: out });
      return null;
    },
    apply(root, p) {
      const m = memo.get(p);
      const data = m && m.root === root ? m.data : (plan(root, p) as string);
      memo.delete(p);
      const old = find(root, p.id)!.data;
      return { root: putData(root, p.id, data), events: [ev("drawing.changed", { drawing: p.id }), ...events(p)], inverse: [cmd("drawing.restore", { id: p.id, data: old })] };
    },
  };
}

export const drawingCreate: CommandHandler<z.infer<typeof Create>> = {
  type: "drawing.create",
  schema: Create,
  undoable: true,
  important: false,
  stack: EDITOR,
  labelKey: "undo.drawing.create",
  validate(root, p) {
    if (root.drawings.length >= DRAWINGS_MAX) return reject("drawings_full");
    if (p.mode === "undo") {
      if (!p.record) return reject("bad_payload", "record");
      if (find(root, p.record.id)) return reject("duplicate_drawing");
    }
    return null;
  },
  apply(root, p, ctx) {
    if (p.mode === "undo") {
      const d = p.record!;
      return { root: insertDrawing(root, d), events: [ev("drawing.created", { drawing: d.id })], inverse: [cmd("drawing.delete", { id: d.id, mode: "undo" })] };
    }
    const id = root.meta.nextUid;
    const d: Drawing = { id, w: 64, h: 64, data: encodeDrawing(blankPixels())!, usedBy: 0, createdAtPlayMs: ctx.now, status: "local_ok" };
    const r = insertDrawing({ ...root, meta: { ...root.meta, nextUid: id + 1 } }, d);
    return { root: r, events: [ev("drawing.created", { drawing: id })], inverse: [cmd("drawing.delete", { id, mode: "undo" })] };
  },
};

export const drawingStroke = pixelOp("drawing.stroke", Stroke, "undo.drawing.stroke", (px, p) =>
  rasterStroke(px, { color: p.color, size: p.size, points: p.points, sym: p.sym as Sym, ...(p.stamp ? { stamp: p.stamp } : {}) }),
);
export const drawingFill = pixelOp("drawing.fill", Fill, "undo.drawing.fill", (px, p) => floodFill(px, p.x, p.y, p.color));
export const drawingClear = pixelOp("drawing.clear", Clear, "undo.drawing.clear", () => blankPixels());

/** Ham veri yazımı (ters komut yolu ve tahta sonucu); veri doğrulanıp kanonik biçime çevrilir. */
function canonData(data: string): string | null {
  const px = decodeDrawing(data);
  return px ? encodeDrawing(px) : null;
}

export const drawingRestore: CommandHandler<z.infer<typeof Restore>> = {
  type: "drawing.restore",
  schema: Restore,
  undoable: true,
  important: false,
  stack: EDITOR,
  labelKey: "undo.drawing.stroke",
  validate(root, p) {
    if (!find(root, p.id)) return reject("unknown_drawing", String(p.id));
    if (canonData(p.data) === null) return reject("bad_drawing");
    return null;
  },
  apply(root, p) {
    const old = find(root, p.id)!.data;
    return { root: putData(root, p.id, canonData(p.data)!), events: [ev("drawing.changed", { drawing: p.id })], inverse: [cmd("drawing.restore", { id: p.id, data: old })] };
  },
};

export const drawingSave: CommandHandler<z.infer<typeof Save>> = {
  type: "drawing.save",
  schema: Save,
  undoable: true,
  important: false,
  stack: EDITOR,
  labelKey: "undo.drawing.save",
  validate(root, p) {
    if (!find(root, p.id)) return reject("unknown_drawing", String(p.id));
    if (p.data !== undefined && canonData(p.data) === null) return reject("bad_drawing");
    return null;
  },
  apply(root, p) {
    const old = find(root, p.id)!.data;
    const data = p.data === undefined ? old : canonData(p.data)!;
    const saved = ev("drawing.saved", { drawing: p.id });
    if (data === old) return { root, events: [saved], inverse: [] };
    return { root: putData(root, p.id, data), events: [ev("drawing.changed", { drawing: p.id }), saved], inverse: [cmd("drawing.restore", { id: p.id, data: old })] };
  },
};

export const drawingDelete: CommandHandler<z.infer<typeof Delete>> = {
  type: "drawing.delete",
  schema: Delete,
  undoable: true,
  important: false,
  stack: EDITOR,
  labelKey: "undo.drawing.delete",
  validate(root, p) {
    if (!find(root, p.id)) return reject("unknown_drawing", String(p.id));
    if (drawingRefs(root, p.id) > 0) return reject("in_use");
    if (p.mode === "trash" && root.trash.length >= TRASH_MAX) return reject("trash_full");
    return null;
  },
  apply(root, p, ctx) {
    const d = find(root, p.id)!;
    let r: SaveRoot = { ...root, drawings: root.drawings.filter((x) => x.id !== p.id) };
    if (p.mode === "trash") {
      r = { ...r, trash: [...r.trash, { uid: d.id, at: ctx.now, kind: "drawing", data: d }] };
      return { root: r, events: [ev("drawing.deleted", { drawing: d.id, mode: "trash" })], inverse: [cmd("drawing.untrash", { id: d.id })] };
    }
    return { root: r, events: [ev("drawing.deleted", { drawing: d.id, mode: "undo" })], inverse: [cmd("drawing.create", { mode: "undo", record: d })] };
  },
};

export const drawingUntrash: CommandHandler<z.infer<typeof Untrash>> = {
  type: "drawing.untrash",
  schema: Untrash,
  undoable: true,
  important: false,
  stack: EDITOR,
  labelKey: "undo.drawing.untrash",
  validate(root, p) {
    const e = root.trash.find((t) => t.uid === p.id && t.kind === "drawing");
    if (!e) return reject("not_in_trash");
    if (!Drawing.safeParse(e.data).success) return reject("bad_trash_entry");
    if (find(root, p.id)) return reject("duplicate_drawing");
    if (root.drawings.length >= DRAWINGS_MAX) return reject("drawings_full");
    return null;
  },
  apply(root, p) {
    const e = root.trash.find((t) => t.uid === p.id && t.kind === "drawing")!;
    const d = Drawing.parse(e.data);
    const r = insertDrawing({ ...root, trash: root.trash.filter((t) => t !== e) }, d);
    return { root: r, events: [ev("drawing.created", { drawing: d.id })], inverse: [cmd("drawing.delete", { id: d.id, mode: "trash" })] };
  },
};

/** Hedefin şu anki çizimi; hedef yoksa ret. */
function currentOf(root: SaveRoot, t: Target): number | null | Reject {
  if (t.kind === "object") {
    const isl = root.islands[t.island];
    if (!isl || !isl.objects.some((o) => o[0] === t.uid)) return reject("unknown_uid", String(t.uid));
    const pr = (isl.objectExtra[String(t.uid)] as { print?: unknown } | undefined)?.print;
    return typeof pr === "number" ? pr : null;
  }
  const c = root.creations.find((x) => x.id === t.creation);
  if (!c) return reject("unknown_creation", String(t.creation));
  if (t.kind === "emblem") return c.emblemPaint ?? null;
  if (!c.parts.some((x) => x[0] === t.pid)) return reject("unknown_pid", String(t.pid));
  return c.partExtra[String(t.pid)]?.drawingId ?? null;
}

function bumpUse(root: SaveRoot, id: number | null, n: number): SaveRoot {
  if (id === null) return root;
  return { ...root, drawings: root.drawings.map((d) => (d.id === id ? { ...d, usedBy: Math.max(0, d.usedBy + n) } : d)) };
}

/**
 * Parça baskısı yaratım dalına doğrudan yazılır: yaratım sisteminde parça çizimi komutu yok ve
 * alan (`partExtra.drawingId`) yalnızca çizime başvurudur. Amblem ve ada nesnesi kendi sahibi
 * sistemin komutuyla (türetilmiş) değişir; `undo` kipi türetmez (onların tersleri ayrı gelir).
 */
export const drawingAttach: CommandHandler<z.infer<typeof Attach>> = {
  type: "drawing.attach",
  schema: Attach,
  undoable: true,
  important: false,
  stack: EDITOR,
  labelKey: "undo.drawing.attach",
  validate(root, p) {
    if (p.drawing !== null && !find(root, p.drawing)) return reject("unknown_drawing", String(p.drawing));
    const cur = currentOf(root, p.target);
    if (cur !== null && typeof cur === "object") return cur;
    if (p.mode === "normal" && cur === p.drawing) return reject("no_change");
    if (p.target.kind === "part" && p.mode === "normal") {
      const t = p.target;
      const c = root.creations.find((x) => x.id === t.creation)!;
      if (c.state !== "draft") return reject("not_draft", String(c.id));
      if (p.drawing !== null) {
        const ids = new Set<number>();
        for (const [k, e] of Object.entries(c.partExtra)) if (k !== String(t.pid) && e.drawingId !== undefined) ids.add(e.drawingId);
        ids.add(p.drawing);
        if (ids.size > CREATION_DRAWINGS_MAX) return reject("too_many_drawings", String(CREATION_DRAWINGS_MAX));
      }
    }
    return null;
  },
  apply(root, p): Applied {
    const t = p.target;
    const prev = p.mode === "undo" && p.prev !== undefined ? p.prev : (currentOf(root, t) as number | null);
    let r = bumpUse(bumpUse(root, prev, -1), p.drawing, 1);
    const derived: Command[] = [];
    if (t.kind === "part") {
      r = {
        ...r,
        creations: r.creations.map((c) => {
          if (c.id !== t.creation) return c;
          const partExtra = { ...c.partExtra };
          const { drawingId: _old, ...rest } = partExtra[String(t.pid)] ?? {};
          const next = p.drawing === null ? rest : { ...rest, drawingId: p.drawing };
          if (Object.keys(next).length > 0) partExtra[String(t.pid)] = next;
          else delete partExtra[String(t.pid)];
          return { ...c, partExtra };
        }),
      };
    } else if (p.mode === "normal") {
      if (t.kind === "emblem") derived.push(cmd("creation.rename", { creation: t.creation, emblemPaint: p.drawing }));
      else derived.push(cmd("island.setPrint", { uid: t.uid, island: t.island, drawing: p.drawing }));
    }
    return {
      root: r,
      events: [ev("drawing.attached", { drawing: p.drawing, target: t.kind })],
      inverse: [cmd("drawing.attach", { drawing: prev, target: t, mode: "undo", prev: p.drawing })],
      derived,
    };
  },
};

export const drawingHandlers = [drawingCreate, drawingStroke, drawingFill, drawingClear, drawingRestore, drawingSave, drawingDelete, drawingUntrash, drawingAttach];
export { blankPixels, BRUSH_SIZES, colorsOf, decodeDrawing, encodeDrawing, floodFill, MAX_COLORS, mirrorPoints, PIXELS, rasterStroke, SIZE as DRAWING_SIZE, STAMP_RADII, STAMPS, type Pixels, type StrokeSpec, type Sym } from "./raster";
