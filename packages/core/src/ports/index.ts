import type { Result } from "../shared/result";

/**
 * Port interfaces (docs/46 §3.8). core only defines them; implementations live in platform/services/testkit.
 * Methods never throw; they return a `Result`.
 */

export type StorageErrorCode = "not_found" | "no_space" | "io" | "unsupported";
export interface StorageError {
  code: StorageErrorCode;
  detail?: string;
}
export type StorageResult<T> = Promise<Result<T, StorageError>>;

export interface FileStat {
  size: number;
}

/** Local file layer (docs/39 §3.4). Paths use `/` separators and are relative to the root. */
export interface Storage {
  /** Rewrites the file from scratch; if `sync` is true it is flushed to durable storage before returning (fsync). */
  write(path: string, bytes: Uint8Array, sync: boolean): StorageResult<void>;
  /** Appends; creates the file if missing. */
  append(path: string, bytes: Uint8Array, sync: boolean): StorageResult<void>;
  read(path: string): StorageResult<Uint8Array>;
  /** Atomic rename within the same directory; overwrites the target if it exists. */
  rename(from: string, to: string): StorageResult<void>;
  remove(path: string): StorageResult<void>;
  /** File names in the directory (names only, not paths). Empty list if the directory does not exist. */
  list(dir: string): StorageResult<string[]>;
  stat(path: string): StorageResult<FileStat>;
  /** Makes directory entries durable (after a rename). */
  syncDir(dir: string): StorageResult<void>;
  freeSpace(): StorageResult<number>;
}

/** Diagnostics log (contains no free text or personal data, docs/39 §4). */
export interface Log {
  event(sys: string, ev: string, data?: Record<string, string | number | boolean>): void;
}

export const nullLog: Log = { event() {} };

/** Wall-clock time only for informational fields (backup name, writtenAt). */
export interface WallClock {
  nowMs(): number;
}

/** Content query (docs/46 §3.3 Ctx.content). ContentDb fits structurally; core does not import the content package. */
export interface ContentLookup {
  get<T = Record<string, unknown>>(id: string): T | undefined;
  rule<T = unknown>(name: string): T | undefined;
  /** IDs with a prefix, sorted (provided by ContentDb; the quest reaction scans all `qst.*` definitions). */
  withPrefix?(prefix: string): string[];
}

export const emptyContent: ContentLookup = { get: () => undefined, rule: () => undefined };
