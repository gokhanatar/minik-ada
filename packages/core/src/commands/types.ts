import type { SaveRoot, UndoEntry } from "@minik/schema";
import type { ZodType } from "zod";
import type { ContentLookup } from "../ports";
import type { Rng } from "../shared/rng";

/** Command: `domain.action` + a payload containing only integers/text/IDs (docs/46 §3.3). */
export interface Command<T extends string = string, P = unknown> {
  type: T;
  payload: P;
}

export type Origin = "player" | "system" | "replay" | "import" | "debug" | "bot";
export type UndoStack = UndoEntry["stack"];

export interface CommandMeta {
  gestureId: number;
  gameMs: number;
  origin: Origin;
  /** On replay: whether the original transaction was written to the undo stack (from the journal). */
  replayUndo?: boolean;
}

/** Unsaved session branch (docs/46 §3.6). */
export interface Session {
  redo: Record<UndoStack, UndoEntry[]>;
}

export interface State {
  readonly root: SaveRoot;
  readonly session: Session;
}

export interface Limits {
  undoDepth: Record<UndoStack, number>;
  undoPersist: number;
  derivedDepthMax: number;
  derivedCountMax: number;
  batchMax: number;
  ledgerMax: number;
  /** Island Level cap per version (1.0: 25). */
  asCap: number;
}

export const DEFAULT_LIMITS: Limits = {
  undoDepth: { island: 100, editor: 200 },
  undoPersist: 20,
  derivedDepthMax: 4,
  derivedCountMax: 32,
  batchMax: 64,
  ledgerMax: 200,
  asCap: 25,
};

export interface Ctx {
  readonly content: ContentLookup;
  readonly now: number;
  readonly rng: Rng;
  readonly limits: Limits;
  readonly meta: CommandMeta;
}

export interface Reject {
  ok: false;
  code: string;
  reasons: string[];
  fixes?: Command[];
}

export interface DomainEvent<T extends string = string, D = unknown> {
  type: T;
  data: D;
}

export interface Applied {
  root: SaveRoot;
  events: DomainEvent[];
  /** Commands that undo this command's effect; empty for one-way effects. */
  inverse: Command[];
  /** Derived commands applied in order within the same transaction. */
  derived?: Command[];
}

export interface CommandHandler<P = unknown> {
  type: string;
  schema: ZodType<P>;
  /** Whether it goes on the undo stack (docs/46 §3.3 "non-undoable commands"). */
  undoable: boolean;
  /** Which undo stack it goes on. */
  stack?: UndoStack;
  /** Immediate fsync in the journal (docs/39 §3.4). */
  important: boolean;
  /** Label key shown while the undo button is held. */
  labelKey?: string;
  validate(root: SaveRoot, payload: P, ctx: Ctx): Reject | null;
  apply(root: SaveRoot, payload: P, ctx: Ctx): Applied;
}

export const reject = (code: string, ...reasons: string[]): Reject => ({ ok: false, code, reasons });
