import type { SaveRoot } from "@minik/schema";
import { runCommand, type TxRecord, type TxResult } from "../commands/dispatch";
import type { CommandRegistry } from "../commands/registry";
import { DEFAULT_LIMITS, type Command, type Limits, type Origin, type Reject, type State } from "../commands/types";
import { EventBus } from "../events/bus";
import { emptyContent, nullLog, type ContentLookup, type Log } from "../ports";
import { deepFreeze } from "../shared/invariants";

export interface StoreOptions {
  limits?: Limits;
  log?: Log;
  /** Game clock source (play time, ms). Not wall-clock time. */
  gameClock?: () => number;
  /** Development/test: invariant check and deep freeze on every transaction. */
  dev?: boolean;
  content?: ContentLookup;
}

export type CommitListener = (record: TxRecord, state: State) => void;

/**
 * State store (docs/46 §3.6): the only write path is `dispatch`. Reads via `getState`/`subscribe`.
 * Every successful transaction produces a `TxRecord`; the save manager writes it to the journal.
 */
export class Store {
  private state: State;
  private readonly limits: Limits;
  private readonly log: Log;
  private readonly gameClock: () => number;
  private readonly dev: boolean;
  readonly content: ContentLookup;
  private readonly commitListeners = new Set<CommitListener>();
  private readonly stateListeners = new Set<(s: State) => void>();
  private gestureSeq = 0;
  readonly events: EventBus;

  constructor(
    private readonly registry: CommandRegistry,
    root: SaveRoot,
    opts: StoreOptions = {},
  ) {
    this.limits = opts.limits ?? DEFAULT_LIMITS;
    this.log = opts.log ?? nullLog;
    this.gameClock = opts.gameClock ?? (() => root.meta.playTimeMs);
    this.dev = opts.dev ?? false;
    this.content = opts.content ?? emptyContent;
    this.events = new EventBus(this.log);
    this.state = this.prepare({ root, session: { redo: { island: [], editor: [] } } });
  }

  private prepare(s: State): State {
    return this.dev ? deepFreeze(s) : s;
  }

  getState(): State {
    return this.state;
  }

  getRoot(): SaveRoot {
    return this.state.root;
  }

  /** New gesture ID; commands in the same gesture carry the same ID. */
  newGesture(): number {
    return ++this.gestureSeq;
  }

  dispatch(cmd: Command, origin: Origin = "player", gestureId?: number): TxResult {
    const gid = gestureId ?? this.newGesture();
    const res = runCommand(this.registry, this.state, cmd, { gestureId: gid, gameMs: this.gameClock(), origin }, this.limits, {
      checkInvariants: this.dev,
      content: this.content,
    });
    if (!res.ok) {
      if (res.code === "invariant_violation") this.log.event("core", "invariant_violation", { type: cmd.type, detail: res.reasons.join(";") });
      return res;
    }
    this.commit(res, origin);
    return res;
  }

  /** Replays a journal record (load roll-forward). Rejects it if the digest does not match. */
  replay(record: TxRecord): TxResult | Reject {
    const cmd = record.kind === 4 ? record.commands[0] : record.commands.length === 1 ? record.commands[0] : undefined;
    if (!cmd) return { ok: false, code: "replay_bad_record", reasons: [String(record.seq)] };
    const res = runCommand(this.registry, this.state, cmd, { gestureId: record.gestureId, gameMs: record.gameMs, origin: "replay", replayUndo: record.undo }, this.limits, {
      checkInvariants: this.dev,
      content: this.content,
    });
    if (!res.ok) return res;
    if (res.record.seq !== record.seq) return { ok: false, code: "replay_seq_gap", reasons: [`${res.record.seq}!=${record.seq}`] };
    const [a, b, c] = res.record.check;
    if (a !== record.check[0] || b !== record.check[1] || c !== record.check[2]) {
      return { ok: false, code: "replay_check_mismatch", reasons: [String(record.seq)] };
    }
    this.commit(res, "replay", false);
    return res;
  }

  private commit(res: Extract<TxResult, { ok: true }>, origin: string, notifyCommit = true): void {
    this.state = this.prepare(res.state);
    if (notifyCommit) for (const fn of this.commitListeners) fn(res.record, this.state);
    for (const fn of this.stateListeners) fn(this.state);
    this.events.emit(res.events, origin);
  }

  onCommit(fn: CommitListener): () => void {
    this.commitListeners.add(fn);
    return () => this.commitListeners.delete(fn);
  }

  subscribe(fn: (s: State) => void): () => void {
    this.stateListeners.add(fn);
    return () => this.stateListeners.delete(fn);
  }

  /**
   * Cloud sync acknowledgment only: writes the sync metadata (`meta.sync`: version vector, last pushed `seq`). Not a command;
   * does not touch content, the undo/redo stacks or session state (the player may have played while the push was in flight).
   */
  setSyncMeta(sync: SaveRoot["meta"]["sync"]): void {
    this.state = this.prepare({ ...this.state, root: { ...this.state.root, meta: { ...this.state.root.meta, sync } } });
    for (const fn of this.stateListeners) fn(this.state);
  }

  /** Load/import only: resets the store to a new root (not a command). */
  reset(root: SaveRoot): void {
    this.state = this.prepare({ root, session: { redo: { island: [], editor: [] } } });
    for (const fn of this.stateListeners) fn(this.state);
  }
}
