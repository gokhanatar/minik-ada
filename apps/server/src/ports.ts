/**
 * Server ports: business logic knows nothing about Firebase. The adapters under `functions/` implement these interfaces
 * with the Admin SDK (src/adapters/firestore-db.ts); tests use the in-memory implementation
 * (src/memory.ts). This way most of the Functions logic is tested without the emulator.
 */

export type Doc = Record<string, unknown>;

export type WhereOp = "==" | "<" | "<=" | ">" | ">=" | "in";
export interface Where {
  field: string;
  op: WhereOp;
  value: unknown;
}

export interface Tx {
  get<T = Doc>(path: string): Promise<T | undefined>;
  set(path: string, data: object): void;
  update(path: string, patch: Doc): void;
  delete(path: string): void;
}

export interface Db {
  get<T = Doc>(path: string): Promise<T | undefined>;
  set(path: string, data: object): Promise<void>;
  update(path: string, patch: Doc): Promise<void>;
  delete(path: string): Promise<void>;
  /** `collection` example: `players/p1/friends`. Results are sorted by ID. */
  query<T = Doc>(collection: string, where?: readonly Where[], limit?: number): Promise<Array<{ id: string; data: T }>>;
  /** All subcollections with the same name (e.g. `devices`). The path is returned too. */
  queryGroup<T = Doc>(name: string, where?: readonly Where[], limit?: number): Promise<Array<{ path: string; data: T }>>;
  runTransaction<R>(fn: (tx: Tx) => Promise<R>): Promise<R>;
  /** Deletes a document and all its subcollections (deletion jobs). */
  deleteTree(path: string): Promise<number>;
}

export interface Blobs {
  get(path: string): Promise<Uint8Array | undefined>;
  put(path: string, bytes: Uint8Array, contentType: string): Promise<void>;
  delete(path: string): Promise<void>;
  move(from: string, to: string): Promise<void>;
  /** Paths starting with `prefix` and their write time (ms). */
  list(prefix: string): Promise<Array<{ path: string; updatedAt: number }>>;
}

export interface Clock {
  nowMs(): number;
}

export interface Ids {
  /** Unpredictable, URL-safe ID. */
  random(bytes?: number): string;
}

export interface Logger {
  info(msg: string, data?: Doc): void;
  warn(msg: string, data?: Doc): void;
  error(msg: string, data?: Doc): void;
}

export interface Deps {
  db: Db;
  blobs: Blobs;
  clock: Clock;
  ids: Ids;
  log: Logger;
}

/** Callable Function input: verified identity (App Check included). */
export interface Caller {
  uid: string;
  /** Active profile (custom claim `pid`). */
  playerId: string | null;
  ageBand: string | null;
  moderator: boolean;
  appCheck: boolean;
}

export type Fail = { ok: false; code: string; detail?: string };
export type Ok<T> = { ok: true; value: T };
export type Res<T> = Ok<T> | Fail;
export const ok = <T>(value: T): Ok<T> => ({ ok: true, value });
export const fail = (code: string, detail?: string): Fail => (detail === undefined ? { ok: false, code } : { ok: false, code, detail });

/** Firestore Timestamp / Date / number -> ms. Unknown -> 0. */
export function toMs(v: unknown): number {
  if (typeof v === "number") return v;
  if (v instanceof Date) return v.getTime();
  if (v !== null && typeof v === "object") {
    const o = v as { toMillis?: () => number; seconds?: number; _seconds?: number; nanoseconds?: number; _nanoseconds?: number };
    if (typeof o.toMillis === "function") return o.toMillis();
    const s = o.seconds ?? o._seconds;
    if (typeof s === "number") return s * 1000 + Math.floor((o.nanoseconds ?? o._nanoseconds ?? 0) / 1e6);
  }
  return 0;
}
