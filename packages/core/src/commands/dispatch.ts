import type { SaveRoot, UndoEntry } from "@minik/schema";
import { findNonInteger } from "../shared/invariants";
import { createRng } from "../shared/rng";
import { emptyContent, type ContentLookup } from "../ports";
import type { CommandRegistry } from "./registry";
import { reject, type Command, type CommandMeta, type Ctx, type DomainEvent, type Limits, type Reject, type State, type UndoStack } from "./types";

/**
 * İşlem hattı (docs/46 §3.3): şema -> doğrula -> uygula -> türetilmişler (atomik) ->
 * değişmezler -> seq. Reddedilen komut hiçbir iz bırakmaz (durum referansı değişmez).
 */

export const BATCH = "core.batch";
export const UNDO = "history.undo";
export const REDO = "history.redo";

export interface TxRecord {
  seq: number;
  /** Günlük kaydı türü: 1 komut işlemi, 4 geri al/yinele (docs/39 §3.3). */
  kind: 1 | 4;
  gestureId: number;
  gameMs: number;
  /** Yalnızca kök komut(lar); türetilmişler yeniden oynatmada yeniden üretilir. */
  commands: Command[];
  /** kind=4 için yön: 0 geri al, 1 yinele. */
  dir?: 0 | 1;
  stack?: UndoStack;
  important: boolean;
  /** İşlem geri al yığınına yazıldı mı (yeniden oynatma aynısını üretir). */
  undo: boolean;
  check: TxCheck;
}

/** Yeniden oynatma sonrası karşılaştırılan ucuz özet: [nesne sayısı, para toplamı, cp]. */
export type TxCheck = [number, number, number];

export interface TxOk {
  ok: true;
  state: State;
  events: DomainEvent[];
  record: TxRecord;
}

export type TxResult = TxOk | Reject;

export interface TxOptions {
  checkInvariants: boolean;
  content?: ContentLookup;
}

interface Step {
  ok: true;
  root: SaveRoot;
  events: DomainEvent[];
  inverse: Command[];
  undoable: boolean;
  important: boolean;
  stack: UndoStack | undefined;
  labelKey: string | undefined;
}

export function txCheck(root: SaveRoot): TxCheck {
  let objects = 0;
  let cp = 0;
  for (const island of root.islands) {
    objects += island.objects.length;
    cp += island.cp;
  }
  let money = 0;
  for (const v of Object.values(root.wallet.currencies)) money += v;
  return [objects, money, cp];
}

function applyOne(
  registry: CommandRegistry,
  root: SaveRoot,
  cmd: Command,
  ctx: Ctx,
  depth: number,
  budget: { count: number },
): Step | Reject {
  if (cmd.type === BATCH || cmd.type === UNDO || cmd.type === REDO) {
    return reject("nested_builtin", `${cmd.type} iç içe kullanılamaz`);
  }
  const handler = registry.get(cmd.type);
  if (!handler) return reject("unknown_command", cmd.type);
  const parsed = handler.schema.safeParse(cmd.payload);
  if (!parsed.success) return reject("bad_payload", cmd.type, parsed.error.message);
  const rej = handler.validate(root, parsed.data, ctx);
  if (rej) return rej;
  const applied = handler.apply(root, parsed.data, ctx);
  let r = applied.root;
  const events = [...applied.events];
  const inverses: Command[][] = [applied.inverse];
  let important = handler.important;
  for (const d of applied.derived ?? []) {
    if (depth + 1 > ctx.limits.derivedDepthMax) return reject("derived_depth", d.type);
    if (++budget.count > ctx.limits.derivedCountMax) return reject("derived_count", d.type);
    const res = applyOne(registry, r, d, ctx, depth + 1, budget);
    if (!res.ok) return res;
    r = res.root;
    events.push(...res.events);
    inverses.push(res.inverse);
    important ||= res.important;
  }
  return {
    ok: true,
    root: r,
    events,
    inverse: inverses.reverse().flat(),
    undoable: handler.undoable,
    important,
    stack: handler.stack,
    labelKey: handler.labelKey,
  };
}

function applyMany(registry: CommandRegistry, root: SaveRoot, cmds: Command[], ctx: Ctx, withReactions = true): Step | Reject {
  let r = root;
  const events: DomainEvent[] = [];
  const inverses: Command[][] = [];
  let undoable = true;
  let important = false;
  let stack: UndoStack | undefined;
  let labelKey: string | undefined;
  const budget = { count: 0 };
  for (const c of cmds) {
    // Türetme bütçesi kök komut başınadır: dizi kipindeki 64 yerleştirmenin her biri kendi
    // harcamasını türetir; bütçe tek komuttaki kaçak türetmeyi sınırlar, toplu işin boyunu değil.
    const res = applyOne(registry, r, c, ctx, 0, { count: 0 });
    if (!res.ok) return res;
    r = res.root;
    events.push(...res.events);
    inverses.push(res.inverse);
    undoable &&= res.undoable;
    important ||= res.important;
    stack ??= res.stack;
    labelKey ??= res.labelKey;
  }
  // Tepki kuralları: en çok iki tur (görev ilerlemesi -> sonraki görevin açılması).
  // Geri al/yinele yolunda çalışmaz: tepkilerin etkisi ters komutlarda zaten vardır.
  if (withReactions && registry.reactions.length > 0) {
    let pending: DomainEvent[] = events;
    for (let round = 0; round < 2 && pending.length > 0; round++) {
      const derived: Command[] = [];
      for (const react of registry.reactions) derived.push(...react(r, pending, ctx));
      const produced: DomainEvent[] = [];
      for (const d of derived) {
        if (++budget.count > ctx.limits.derivedCountMax) return reject("derived_count", d.type);
        const res = applyOne(registry, r, d, ctx, 1, budget);
        if (!res.ok) return res;
        r = res.root;
        produced.push(...res.events);
        inverses.push(res.inverse);
        important ||= res.important;
      }
      events.push(...produced);
      pending = produced;
    }
  }
  return { ok: true, root: r, events, inverse: inverses.reverse().flat(), undoable, important, stack, labelKey };
}

const toTuples = (cmds: Command[]): UndoEntry["inverse"] => cmds.map((c) => [c.type, c.payload]);
const fromTuples = (t: UndoEntry["inverse"]): Command[] => t.map(([type, payload]) => ({ type, payload }));

function finish(
  root: SaveRoot,
  session: State["session"],
  rngCounter: number,
  events: DomainEvent[],
  record: Omit<TxRecord, "seq" | "check">,
  opts: TxOptions,
): TxResult {
  const seq = root.meta.seq + 1;
  const committed: SaveRoot = {
    ...root,
    meta: {
      ...root.meta,
      seq,
      // Oynama süresi kayda komutla girer (gameMs kayıtta; yeniden oynatmada aynı sonuç).
      playTimeMs: Math.max(root.meta.playTimeMs, record.gameMs),
      rng: { ...root.meta.rng, counter: rngCounter },
      integrity: { ...root.meta.integrity, commandCount: root.meta.integrity.commandCount + 1 },
    },
  };
  if (opts.checkInvariants) {
    const bad = findNonInteger(committed);
    if (bad) return reject("invariant_violation", `${bad.path}=${String(bad.value)}`);
  }
  return { ok: true, state: { root: committed, session }, events, record: { ...record, seq, check: txCheck(committed) } };
}

/** Kök komut veya `core.batch` (tek jest = tek işlem = tek geri al adımı). */
export function runCommand(
  registry: CommandRegistry,
  state: State,
  cmd: Command,
  meta: CommandMeta,
  limits: Limits,
  opts: TxOptions,
): TxResult {
  const rng = createRng(state.root.meta.rng.seed, state.root.meta.rng.counter);
  const ctx: Ctx = { content: opts.content ?? emptyContent, now: meta.gameMs, rng, limits, meta };

  if (cmd.type === UNDO || cmd.type === REDO) return runHistory(registry, state, cmd, ctx, opts);

  let cmds: Command[];
  if (cmd.type === BATCH) {
    const p = cmd.payload as { commands?: unknown };
    if (!p || !Array.isArray(p.commands) || p.commands.length === 0) return reject("bad_payload", BATCH);
    if (p.commands.length > limits.batchMax) return reject("batch_too_large", String(p.commands.length));
    cmds = p.commands as Command[];
  } else {
    cmds = [cmd];
  }

  const res = applyMany(registry, state.root, cmds, ctx);
  if (!res.ok) return res;

  let root = res.root;
  let session = state.session;
  const wantsUndo = meta.origin === "replay" ? meta.replayUndo === true : true;
  const recordUndo = res.undoable && res.inverse.length > 0 && wantsUndo ? res.stack ?? "island" : undefined;
  if (recordUndo) {
    const entry: UndoEntry = { stack: recordUndo, gestureId: meta.gestureId, labelKey: res.labelKey ?? cmds[0]!.type, inverse: toTuples(res.inverse) };
    root = { ...root, undo: trimStack([...root.undo, entry], recordUndo, limits.undoDepth[recordUndo]) };
    session = { ...session, redo: { ...session.redo, [recordUndo]: [] } };
  }
  return finish(root, session, rng.counter, res.events, { kind: 1, gestureId: meta.gestureId, gameMs: meta.gameMs, commands: [cmd], important: res.important, undo: recordUndo !== undefined }, opts);
}

function trimStack(entries: UndoEntry[], stack: UndoStack, max: number): UndoEntry[] {
  let n = 0;
  for (const e of entries) if (e.stack === stack) n++;
  if (n <= max) return entries;
  let drop = n - max;
  return entries.filter((e) => !(e.stack === stack && drop-- > 0));
}

function runHistory(registry: CommandRegistry, state: State, cmd: Command, ctx: Ctx, opts: TxOptions): TxResult {
  const p = cmd.payload as { stack?: unknown; entry?: UndoEntry };
  const stack: UndoStack = p?.stack === "editor" ? "editor" : "island";
  const isUndo = cmd.type === UNDO;
  const root0 = state.root;

  let entry: UndoEntry | undefined;
  let rootAfterPop = root0;
  let redoAfterPop = state.session.redo[stack];
  if (isUndo) {
    const idx = root0.undo.findLastIndex((e) => e.stack === stack);
    if (idx < 0) return reject("nothing_to_undo", stack);
    entry = root0.undo[idx]!;
    rootAfterPop = { ...root0, undo: root0.undo.filter((_, i) => i !== idx) };
  } else {
    entry = redoAfterPop[redoAfterPop.length - 1];
    if (entry) {
      redoAfterPop = redoAfterPop.slice(0, -1);
    } else if (ctx.meta.origin === "replay" && p?.entry) {
      // Yinele yığını oturumda yaşar; yeniden oynatmada kayıttaki girdi kullanılır.
      entry = p.entry;
    } else {
      return reject("nothing_to_redo", stack);
    }
  }

  // Ters komutlar normal hattan geçer (doğrulama dahil). Geçmezse adım atlanmaz, durur (docs/46 §3.4).
  const res = applyMany(registry, rootAfterPop, fromTuples(entry.inverse), ctx, false);
  if (!res.ok) return { ...res, code: isUndo ? "undo_blocked" : "redo_blocked" };

  const mirrored: UndoEntry = { stack, gestureId: entry.gestureId, labelKey: entry.labelKey, inverse: toTuples(res.inverse) };
  let root = res.root;
  let session = state.session;
  if (isUndo) {
    session = { ...session, redo: { ...session.redo, [stack]: [...redoAfterPop, mirrored] } };
  } else {
    root = { ...root, undo: trimStack([...root.undo, mirrored], stack, ctx.limits.undoDepth[stack]) };
    session = { ...session, redo: { ...session.redo, [stack]: redoAfterPop } };
  }
  return finish(
    root,
    session,
    ctx.rng.counter,
    res.events,
    {
      kind: 4,
      dir: isUndo ? 0 : 1,
      stack,
      gestureId: entry.gestureId,
      gameMs: ctx.now,
      commands: [isUndo ? { type: UNDO, payload: { stack } } : { type: REDO, payload: { stack, entry } }],
      important: res.important,
      undo: false,
    },
    opts,
  );
}
