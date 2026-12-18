import { err, ok, type FileStat, type Storage, type StorageResult } from "@minik/core";

/**
 * In-memory `Storage` + crash model (docs/49 save-kill tests).
 *
 * Durability model (pessimistic):
 *  - `write`/`append` without sync change only the "current" view; lost on a crash.
 *  - sync makes the content durable (including the name of a new file).
 *  - `rename` is atomic in the current view; it needs `syncDir` to be durable, otherwise it reverts on a crash.
 *  - `remove` is durable immediately (worst case: a deletion never comes back).
 *  - `failAfter(n)`: after n operations the process "dies": that call and every later call throws.
 *  - `tornAppends`: on a crash a random prefix of unsynced appended data may remain (a half-written record).
 */

export class ProcessDied extends Error {
  constructor() {
    super("süreç öldü (enjekte edilmiş çökme)");
  }
}

interface FileState {
  current: Uint8Array;
  durable: Uint8Array | null;
}

interface PendingRename {
  from: string;
  to: string;
  fromDurable: Uint8Array | null;
  toDurable: Uint8Array | null;
}

const dirOf = (p: string) => (p.includes("/") ? p.slice(0, p.lastIndexOf("/")) : "");
const baseOf = (p: string) => p.slice(p.lastIndexOf("/") + 1);

export class MemoryStorage implements Storage {
  private files = new Map<string, FileState>();
  private pendingRenames: PendingRename[] = [];
  private ops = 0;
  private limit = Number.POSITIVE_INFINITY;
  private dead = false;
  freeBytes = 10 * 1024 * 1024 * 1024;
  tornAppends = true;
  private tornSeed = 1;

  get isDead(): boolean {
    return this.dead;
  }

  get opCount(): number {
    return this.ops;
  }

  failAfter(n: number): void {
    this.limit = n;
  }

  private tick(): void {
    if (this.dead) throw new ProcessDied();
    if (++this.ops > this.limit) {
      this.dead = true;
      throw new ProcessDied();
    }
  }

  /** The process crashed and restarted: only what is durable remains. */
  crash(): void {
    for (const pr of [...this.pendingRenames].reverse()) {
      const moved = this.files.get(pr.to);
      if (pr.fromDurable) this.files.set(pr.from, { current: pr.fromDurable, durable: pr.fromDurable });
      if (pr.toDurable) this.files.set(pr.to, { current: pr.toDurable, durable: pr.toDurable });
      else if (moved) this.files.delete(pr.to);
    }
    this.pendingRenames = [];
    for (const [path, f] of [...this.files.entries()]) {
      if (f.durable === null) {
        this.files.delete(path);
        continue;
      }
      let kept = f.durable;
      if (this.tornAppends && f.current.length > f.durable.length && startsWith(f.current, f.durable)) {
        this.tornSeed = (this.tornSeed * 1103515245 + 12345) >>> 0;
        const extra = this.tornSeed % (f.current.length - f.durable.length + 1);
        kept = f.current.slice(0, f.durable.length + extra);
      }
      this.files.set(path, { current: kept, durable: kept });
    }
    this.dead = false;
    this.limit = Number.POSITIVE_INFINITY;
    this.ops = 0;
  }

  async write(path: string, bytes: Uint8Array, sync: boolean): StorageResult<void> {
    this.tick();
    if (bytes.length > this.freeBytes) return err({ code: "no_space" });
    const prev = this.files.get(path);
    const copy = bytes.slice();
    this.files.set(path, { current: copy, durable: sync ? copy : prev?.durable ?? null });
    return ok(undefined);
  }

  async append(path: string, bytes: Uint8Array, sync: boolean): StorageResult<void> {
    this.tick();
    const prev = this.files.get(path) ?? { current: new Uint8Array(), durable: null };
    const next = new Uint8Array(prev.current.length + bytes.length);
    next.set(prev.current);
    next.set(bytes, prev.current.length);
    this.files.set(path, { current: next, durable: sync ? next : prev.durable });
    return ok(undefined);
  }

  async read(path: string): StorageResult<Uint8Array> {
    this.tick();
    const f = this.files.get(path);
    return f ? ok(f.current.slice()) : err({ code: "not_found" });
  }

  async rename(from: string, to: string): StorageResult<void> {
    this.tick();
    const f = this.files.get(from);
    if (!f) return err({ code: "not_found" });
    this.pendingRenames.push({ from, to, fromDurable: f.durable, toDurable: this.files.get(to)?.durable ?? null });
    this.files.delete(from);
    this.files.set(to, { current: f.current, durable: f.durable });
    return ok(undefined);
  }

  async remove(path: string): StorageResult<void> {
    this.tick();
    this.files.delete(path);
    this.pendingRenames = this.pendingRenames.filter((p) => p.to !== path);
    return ok(undefined);
  }

  async list(dir: string): StorageResult<string[]> {
    this.tick();
    const out: string[] = [];
    for (const p of this.files.keys()) if (dirOf(p) === dir) out.push(baseOf(p));
    return ok(out.sort());
  }

  async stat(path: string): StorageResult<FileStat> {
    this.tick();
    const f = this.files.get(path);
    return f ? ok({ size: f.current.length }) : err({ code: "not_found" });
  }

  async syncDir(dir: string): StorageResult<void> {
    this.tick();
    this.pendingRenames = this.pendingRenames.filter((p) => dirOf(p.to) !== dir);
    return ok(undefined);
  }

  async freeSpace(): StorageResult<number> {
    this.tick();
    return ok(this.freeBytes);
  }

  /** Test helpers (not counted by the operation counter). */
  peek(path: string): Uint8Array | undefined {
    return this.files.get(path)?.current;
  }
  paths(): string[] {
    return [...this.files.keys()].sort();
  }
  corrupt(path: string, at: number): void {
    const f = this.files.get(path);
    if (!f) return;
    const b = f.current.slice();
    b[at % b.length]! ^= 0x55;
    this.files.set(path, { current: b, durable: b });
  }
}

function startsWith(a: Uint8Array, prefix: Uint8Array): boolean {
  if (prefix.length > a.length) return false;
  for (let i = 0; i < prefix.length; i++) if (a[i] !== prefix[i]) return false;
  return true;
}
