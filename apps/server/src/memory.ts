import type { Blobs, Clock, Db, Deps, Doc, Ids, Logger, Tx, Where } from "./ports";

/** In-memory Db/Blobs/clock: for unit tests and local experiments. Does not mimic real Firestore behavior; it implements the contract. */

const clone = <T>(v: T): T => structuredClone(v);

/**
 * Real Firestore REJECTS an `undefined` value (`ignoreUndefinedProperties` off): the in-memory mock blows up the same way so that
 * an "emulator-only" bug (e.g. writing `ok(undefined)` into the `idempotent` cache) is caught in a unit test.
 */
function assertStorable(path: string, v: unknown, at = ""): void {
  if (v === undefined) throw new Error(`firestore_undefined:${path}:${at || "(kok)"}`);
  if (Array.isArray(v)) v.forEach((x, i) => assertStorable(path, x, `${at}[${i}]`));
  else if (v !== null && typeof v === "object" && Object.getPrototypeOf(v) === Object.prototype) for (const [k, x] of Object.entries(v)) assertStorable(path, x, at ? `${at}.${k}` : k);
}

function matches(data: Doc, w: Where): boolean {
  const v = data[w.field];
  switch (w.op) {
    case "==":
      return v === w.value;
    case "<":
      return typeof v === "number" && v < (w.value as number);
    case "<=":
      return typeof v === "number" && v <= (w.value as number);
    case ">":
      return typeof v === "number" && v > (w.value as number);
    case ">=":
      return typeof v === "number" && v >= (w.value as number);
    case "in":
      return Array.isArray(w.value) && w.value.includes(v);
  }
}

export class MemoryDb implements Db {
  readonly docs = new Map<string, Doc>();
  /** For tests: transaction call count. */
  txCount = 0;

  async get<T = Doc>(path: string): Promise<T | undefined> {
    const d = this.docs.get(path);
    return d ? (clone(d) as T) : undefined;
  }
  async set(path: string, data: object): Promise<void> {
    assertStorable(path, data);
    this.docs.set(path, clone(data as Doc));
  }
  async update(path: string, patch: Doc): Promise<void> {
    const d = this.docs.get(path);
    if (!d) throw new Error(`not_found:${path}`);
    assertStorable(path, patch);
    this.docs.set(path, { ...d, ...clone(patch) });
  }
  async delete(path: string): Promise<void> {
    this.docs.delete(path);
  }
  async query<T = Doc>(collection: string, where: readonly Where[] = [], limit = 1000): Promise<Array<{ id: string; data: T }>> {
    const prefix = collection + "/";
    const out: Array<{ id: string; data: T }> = [];
    for (const [p, d] of [...this.docs.entries()].sort((a, b) => (a[0] < b[0] ? -1 : 1))) {
      if (!p.startsWith(prefix)) continue;
      const rest = p.slice(prefix.length);
      if (rest.includes("/")) continue;
      if (!where.every((w) => matches(d, w))) continue;
      out.push({ id: rest, data: clone(d) as T });
      if (out.length >= limit) break;
    }
    return out;
  }
  async queryGroup<T = Doc>(name: string, where: readonly Where[] = [], limit = 1000): Promise<Array<{ path: string; data: T }>> {
    const out: Array<{ path: string; data: T }> = [];
    for (const [p, d] of [...this.docs.entries()].sort((a, b) => (a[0] < b[0] ? -1 : 1))) {
      const parts = p.split("/");
      if (parts.length % 2 !== 0 || parts[parts.length - 2] !== name) continue;
      if (!where.every((w) => matches(d, w))) continue;
      out.push({ path: p, data: clone(d) as T });
      if (out.length >= limit) break;
    }
    return out;
  }
  /** Firestore retries transactions on conflict; here the same result is achieved by running transactions sequentially. */
  private lock: Promise<unknown> = Promise.resolve();
  runTransaction<R>(fn: (tx: Tx) => Promise<R>): Promise<R> {
    const run = this.lock.then(() => this.runTx(fn));
    this.lock = run.catch(() => undefined);
    return run;
  }
  private async runTx<R>(fn: (tx: Tx) => Promise<R>): Promise<R> {
    this.txCount++;
    const writes: Array<() => void> = [];
    // Firestore rule: inside a transaction all reads must happen before writes.
    const tx: Tx = {
      get: async <T = Doc>(path: string) => {
        if (writes.length > 0) throw new Error("tx_read_after_write");
        return this.get<T>(path);
      },
      set: (path, data) => {
        assertStorable(path, data);
        writes.push(() => void this.docs.set(path, clone(data as Doc)));
      },
      update: (path, patch) => {
        assertStorable(path, patch);
        writes.push(() => {
          const d = this.docs.get(path);
          if (!d) throw new Error(`not_found:${path}`);
          this.docs.set(path, { ...d, ...clone(patch) });
        });
      },
      delete: (path) => void writes.push(() => void this.docs.delete(path)),
    };
    const r = await fn(tx);
    for (const w of writes) w();
    return r;
  }
  async deleteTree(path: string): Promise<number> {
    let n = 0;
    for (const p of [...this.docs.keys()]) {
      if (p === path || p.startsWith(path + "/")) {
        this.docs.delete(p);
        n++;
      }
    }
    return n;
  }
}

export class MemoryBlobs implements Blobs {
  readonly files = new Map<string, { bytes: Uint8Array; contentType: string; updatedAt: number }>();
  constructor(private readonly clock: Clock) {}
  async get(path: string): Promise<Uint8Array | undefined> {
    const f = this.files.get(path);
    return f ? f.bytes.slice() : undefined;
  }
  async put(path: string, bytes: Uint8Array, contentType: string): Promise<void> {
    this.files.set(path, { bytes: bytes.slice(), contentType, updatedAt: this.clock.nowMs() });
  }
  async delete(path: string): Promise<void> {
    this.files.delete(path);
  }
  async move(from: string, to: string): Promise<void> {
    const f = this.files.get(from);
    if (!f) throw new Error(`not_found:${from}`);
    this.files.set(to, f);
    this.files.delete(from);
  }
  async list(prefix: string): Promise<Array<{ path: string; updatedAt: number }>> {
    return [...this.files.entries()].filter(([p]) => p.startsWith(prefix)).map(([path, f]) => ({ path, updatedAt: f.updatedAt }));
  }
}

export class ManualClock implements Clock {
  constructor(public now = Date.UTC(2026, 5, 1)) {}
  nowMs(): number {
    return this.now;
  }
  advance(ms: number): void {
    this.now += ms;
  }
}

/** Deterministic ID generator (test). */
export class CountingIds implements Ids {
  private n = 0;
  random(bytes = 8): string {
    this.n++;
    return (this.n.toString(16).padStart(4, "0") + "0".repeat(bytes * 2)).slice(0, bytes * 2);
  }
}

export const silentLog: Logger = { info: () => undefined, warn: () => undefined, error: () => undefined };

export function memoryDeps(clock: ManualClock = new ManualClock()): Deps & { db: MemoryDb; blobs: MemoryBlobs; clock: ManualClock } {
  return { db: new MemoryDb(), blobs: new MemoryBlobs(clock), clock, ids: new CountingIds(), log: silentLog };
}
