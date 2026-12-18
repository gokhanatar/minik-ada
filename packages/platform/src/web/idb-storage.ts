import { err, ok, type FileStat, type Storage, type StorageResult } from "@minik/core";

/**
 * `Storage` for the browser development environment (web fake, docs/46 §3.8). A single IndexedDB
 * object store: key = path, value = bytes. Each operation is atomic within its own transaction;
 * `sync` and `syncDir` are no-ops (data is durable once the transaction completes). Not used in production.
 */
export class IdbStorage implements Storage {
  private db: Promise<IDBDatabase>;

  constructor(name = "minik-dev") {
    this.db = new Promise((resolve, reject) => {
      const req = indexedDB.open(name, 1);
      req.onupgradeneeded = () => req.result.createObjectStore("files");
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(req.error);
    });
  }

  private async tx<T>(mode: IDBTransactionMode, fn: (s: IDBObjectStore) => IDBRequest<T> | void): Promise<T | undefined> {
    const db = await this.db;
    return new Promise((resolve, reject) => {
      const t = db.transaction("files", mode);
      const req = fn(t.objectStore("files"));
      let value: T | undefined;
      if (req) req.onsuccess = () => (value = req.result);
      t.oncomplete = () => resolve(value);
      t.onerror = () => reject(t.error);
      t.onabort = () => reject(t.error);
    });
  }

  async write(path: string, bytes: Uint8Array): StorageResult<void> {
    try {
      await this.tx("readwrite", (s) => s.put(bytes.slice(), path));
      return ok(undefined);
    } catch (e) {
      return err({ code: /quota/i.test(String(e)) ? "no_space" : "io", detail: String(e) });
    }
  }

  async append(path: string, bytes: Uint8Array): StorageResult<void> {
    try {
      const db = await this.db;
      await new Promise<void>((resolve, reject) => {
        const t = db.transaction("files", "readwrite");
        const s = t.objectStore("files");
        const g = s.get(path);
        g.onsuccess = () => {
          const prev = (g.result as Uint8Array | undefined) ?? new Uint8Array();
          const next = new Uint8Array(prev.length + bytes.length);
          next.set(prev);
          next.set(bytes, prev.length);
          s.put(next, path);
        };
        t.oncomplete = () => resolve();
        t.onerror = () => reject(t.error);
      });
      return ok(undefined);
    } catch (e) {
      return err({ code: "io", detail: String(e) });
    }
  }

  async read(path: string): StorageResult<Uint8Array> {
    const v = (await this.tx("readonly", (s) => s.get(path))) as Uint8Array | undefined;
    return v ? ok(v) : err({ code: "not_found" });
  }

  async rename(from: string, to: string): StorageResult<void> {
    try {
      const db = await this.db;
      let found = true;
      await new Promise<void>((resolve, reject) => {
        const t = db.transaction("files", "readwrite");
        const s = t.objectStore("files");
        const g = s.get(from);
        g.onsuccess = () => {
          if (g.result === undefined) {
            found = false;
            return;
          }
          s.put(g.result, to);
          s.delete(from);
        };
        t.oncomplete = () => resolve();
        t.onerror = () => reject(t.error);
      });
      return found ? ok(undefined) : err({ code: "not_found" });
    } catch (e) {
      return err({ code: "io", detail: String(e) });
    }
  }

  async remove(path: string): StorageResult<void> {
    await this.tx("readwrite", (s) => s.delete(path));
    return ok(undefined);
  }

  async list(dir: string): StorageResult<string[]> {
    const keys = ((await this.tx("readonly", (s) => s.getAllKeys())) ?? []) as string[];
    const prefix = dir ? `${dir}/` : "";
    return ok(keys.filter((k) => k.startsWith(prefix) && !k.slice(prefix.length).includes("/")).map((k) => k.slice(prefix.length)).sort());
  }

  async stat(path: string): StorageResult<FileStat> {
    const r = await this.read(path);
    return r.ok ? ok({ size: r.value.length }) : r;
  }

  async syncDir(): StorageResult<void> {
    return ok(undefined);
  }

  async freeSpace(): StorageResult<number> {
    const est = await navigator.storage?.estimate?.();
    return ok(est?.quota !== undefined && est.usage !== undefined ? est.quota - est.usage : 1 << 30);
  }
}
