import { err, ok, type FileStat, type Storage, type StorageError, type StorageResult } from "@minik/core";
import { registerPlugin } from "@capacitor/core";

/**
 * Native `Storage` (docs/39 §3.4): the stock Filesystem plugin offers no fsync, no atomic rename
 * guarantee and no free-space query, so the thin custom plugin `MinikStorage` is used.
 * Source: packages/platform/native/{ios,android}. Binary data crosses the bridge as base64.
 */

interface MinikStoragePlugin {
  write(o: { path: string; data: string; sync: boolean }): Promise<void>;
  append(o: { path: string; data: string; sync: boolean }): Promise<void>;
  read(o: { path: string }): Promise<{ data: string }>;
  rename(o: { from: string; to: string }): Promise<void>;
  remove(o: { path: string }): Promise<void>;
  list(o: { dir: string }): Promise<{ names: string[] }>;
  stat(o: { path: string }): Promise<{ size: number }>;
  syncDir(o: { dir: string }): Promise<void>;
  freeSpace(): Promise<{ bytes: number }>;
}

const plugin = registerPlugin<MinikStoragePlugin>("MinikStorage");

function toBase64(bytes: Uint8Array): string {
  let s = "";
  const CHUNK = 0x8000;
  for (let i = 0; i < bytes.length; i += CHUNK) s += String.fromCharCode(...bytes.subarray(i, i + CHUNK));
  return btoa(s);
}

function fromBase64(b64: string): Uint8Array {
  const s = atob(b64);
  const out = new Uint8Array(s.length);
  for (let i = 0; i < s.length; i++) out[i] = s.charCodeAt(i);
  return out;
}

function mapError(e: unknown): StorageError {
  const code = (e as { code?: string })?.code ?? "";
  const msg = String((e as { message?: string })?.message ?? e);
  if (code === "NOT_FOUND" || /not.?found|no such file/i.test(msg)) return { code: "not_found" };
  if (code === "NO_SPACE" || /no space|ENOSPC/i.test(msg)) return { code: "no_space" };
  return { code: "io", detail: msg.slice(0, 120) };
}

async function wrap<T>(fn: () => Promise<T>): StorageResult<T> {
  try {
    return ok(await fn());
  } catch (e) {
    return err(mapError(e));
  }
}

export class NativeStorage implements Storage {
  write(path: string, bytes: Uint8Array, sync: boolean): StorageResult<void> {
    return wrap(() => plugin.write({ path, data: toBase64(bytes), sync }));
  }
  append(path: string, bytes: Uint8Array, sync: boolean): StorageResult<void> {
    return wrap(() => plugin.append({ path, data: toBase64(bytes), sync }));
  }
  read(path: string): StorageResult<Uint8Array> {
    return wrap(async () => fromBase64((await plugin.read({ path })).data));
  }
  rename(from: string, to: string): StorageResult<void> {
    return wrap(() => plugin.rename({ from, to }));
  }
  remove(path: string): StorageResult<void> {
    return wrap(() => plugin.remove({ path }));
  }
  list(dir: string): StorageResult<string[]> {
    return wrap(async () => (await plugin.list({ dir })).names);
  }
  stat(path: string): StorageResult<FileStat> {
    return wrap(async () => ({ size: (await plugin.stat({ path })).size }));
  }
  syncDir(dir: string): StorageResult<void> {
    return wrap(() => plugin.syncDir({ dir }));
  }
  freeSpace(): StorageResult<number> {
    return wrap(async () => (await plugin.freeSpace()).bytes);
  }
}

export { fromBase64, toBase64 };
