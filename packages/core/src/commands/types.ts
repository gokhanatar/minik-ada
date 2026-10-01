import type { SaveRoot, UndoEntry } from "@minik/schema";
import type { ZodType } from "zod";
import type { ContentLookup } from "../ports";
import type { Rng } from "../shared/rng";

/** Komut: `alan.eylem` + yalnızca tamsayı/metin/kimlik içeren yük (docs/46 §3.3). */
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
  /** Yeniden oynatmada: özgün işlem geri al yığınına yazılmış mıydı (günlükten). */
  replayUndo?: boolean;
}

/** Kaydedilmeyen oturum dalı (docs/46 §3.6). */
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
  /** Sürüm başına Ada Seviyesi tavanı (1.0: 25). */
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
  /** Bu komutun etkisini geri alan komutlar; tek yönlü etkilerde boş. */
  inverse: Command[];
  /** Aynı işlem içinde sırayla uygulanacak türetilmiş komutlar. */
  derived?: Command[];
}

export interface CommandHandler<P = unknown> {
  type: string;
  schema: ZodType<P>;
  /** Geri al yığınına girer mi (docs/46 §3.3 "geri alınamayan komutlar"). */
  undoable: boolean;
  /** Hangi geri al yığınına girer. */
  stack?: UndoStack;
  /** Günlükte hemen fsync (docs/39 §3.4). */
  important: boolean;
  /** Geri al düğmesine basılı tutunca gösterilecek etiket anahtarı. */
  labelKey?: string;
  validate(root: SaveRoot, payload: P, ctx: Ctx): Reject | null;
  apply(root: SaveRoot, payload: P, ctx: Ctx): Applied;
}

export const reject = (code: string, ...reasons: string[]): Reject => ({ ok: false, code, reasons });
